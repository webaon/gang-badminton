'use server';
import { headers } from 'next/headers';
import { AppError, runAction } from '@/shared/action';
import { correlationIdFrom, type ApiResponse } from '@/shared/api';
import { moneyFromDb } from '@/lib/supabase/money';
import { calculateFinanceReport, assertReportReconciles, type ReportCharge } from '@/domain/reports/finance';
import { buildFinanceReportCsv } from '@/domain/reports/finance-csv';
import { fromSatang, multiplyQuantityByPrice, sumSatang, toSatang } from '@/domain/billing/money';
import { courtPlusShuttleFromJson } from '@/domain/policies/pricing';
import { ADMIN_READ_PAGE, allById, financeReader, relatedRows } from '@/server/payments/admin-read';
import { financeRange, type FinanceDateRange } from '@/server/payments/report-range';
import { readPeriodCash } from '@/server/payments/report-cash';

type SessionSnapshot = { pricing_plan?: { type?: string; params?: unknown } } | null;
type Charge = {
  id: string; type: string; amount: string | number; created_at: string; session_id: string | null;
  breakdown: { rounding_surplus?: string | number };
  sessions: { title: string; starts_at: string; snapshot: SessionSnapshot } | null;
};
type Game = { id: string; session_id: string; shuttles_used: string | number };
/** [WO-6.8 #38b] แถวต่อนัด — ดูสัญญาที่คุยกับ planner ก่อนเขียน (contract approved) */
export type FinanceSessionRow = {
  sessionId: string;
  title: string;
  startsAt: string;
  headcount: number;
  /** null = นัดนี้เป็น flat_rate (หรือโมเดลอื่นที่ไม่มีค่าสนาม/ค่าลูกแยก) ไม่ใช่ "0 บาทจริง" */
  courtCost: string | null;
  shuttleCost: string | null;
  totalCost: string;
  charged: string;
  /** ยอดที่จัดสรรแล้วสะสมถึงปัจจุบัน (accrual-cohort เดียวกับ report.charged/outstanding — ไม่ใช่
   *  เงินสดที่ verified แค่ในช่วงวันที่เลือกแบบ cashInBySession) — UI label: "เก็บได้แล้ว (ถึงวันนี้)" */
  collected: string;
};
type Allocation = {
  id: string; session_charge_id: string; amount: string | number; source: string;
  payments: { status: string; deleted_at: string | null } | null;
};
type Adjustment = { id: string; session_charge_id: string; amount: string | number; type: string };
type Entry = { id: string; amount: string | number; category: string; note: string | null; occurred_on: string; session_id: string | null };
type Credit = { id: string; type: string; amount: string | number };
function grouped<T>(rows: T[], id: (row: T) => string) {
  const map = new Map<string, T[]>();
  for (const row of rows) { const key = id(row); const list = map.get(key) ?? []; list.push(row); map.set(key, list); }
  return map;
}
const sum = (values: string[]) => fromSatang(sumSatang(values.map(toSatang)));

/** WO-6.5a / owner Q-R1:
 * Accrual cohort = sessions.starts_at (Bangkok); monthly fees = charge.created_at.
 * charged/rounding/actualCost/outstanding/credit use the cohort's COMPLETE verified
 * allocations (all sources, excluding deleted payments) + all adjustments AS OF NOW,
 * not an historical end-of-range balance. outstandingAsOf makes this explicit.
 * Cash is a SEPARATE domain pass: payments.verified_at in [from 00:00, to+1 00:00)
 * Bangkok, creditAllocated a subset of all allocations. Refund cash uses adjustment
 * created_at; overpayment/cash_payout use credit_ledger.created_at; income/expense use
 * occurred_on. cashInBySession is TRANSFER BEFORE refunds; overpayment is separate.
 * Never feed period-only allocations to the cohort balance or debt will be overstated.
 */
export async function financeReport(gangId: string, dates: FinanceDateRange) {
  return runAction(correlationIdFrom(await headers()), async () => {
    const { db } = await financeReader(gangId);
    const range = financeRange(dates);
    const outstandingAsOf = new Date().toISOString();
    const inside = (value: string) => {
      const instant = new Date(value).getTime();
      if (!Number.isFinite(instant)) throw new AppError('INTERNAL_ERROR', 'วันของรายการไม่ถูกต้อง');
      return instant >= new Date(range.startUtc).getTime() && instant < new Date(range.endUtcExclusive).getTime();
    };
    const [allCharges, periodCash, refunds, credit, incomes, expenses] = await Promise.all([
      allById<Charge>((after) => {
        let q = db.from('session_charges').select('id,type,amount,created_at,breakdown,session_id,sessions!session_charges_session_id_fkey(title,starts_at,snapshot)')
          .eq('gang_id', gangId).order('id').limit(ADMIN_READ_PAGE);
        if (after) q = q.gt('id', after);
        return q;
      }),
      readPeriodCash(db, gangId, range),
      allById<Adjustment>((after) => {
        let q = db.from('payment_adjustments').select('id,session_charge_id,amount,type,session_charges!inner(gang_id)')
          .eq('session_charges.gang_id', gangId).eq('type', 'refund')
          .gte('created_at', range.startUtc).lt('created_at', range.endUtcExclusive).order('id').limit(ADMIN_READ_PAGE);
        if (after) q = q.gt('id', after);
        return q;
      }),
      allById<Credit>((after) => {
        let q = db.from('credit_ledger').select('id,type,amount').eq('gang_id', gangId).in('type', ['overpayment', 'cash_payout'])
          .gte('created_at', range.startUtc).lt('created_at', range.endUtcExclusive).order('id').limit(ADMIN_READ_PAGE);
        if (after) q = q.gt('id', after);
        return q;
      }),
      ...(['gang_incomes', 'gang_expenses'] as const).map((table) => allById<Entry>((after) => {
        let q = db.from(table).select('id,amount,category,note,occurred_on,session_id').eq('gang_id', gangId)
          .gte('occurred_on', range.from).lte('occurred_on', range.to).order('id').limit(ADMIN_READ_PAGE);
        if (after) q = q.gt('id', after);
        return q;
      })),
    ]);
    const cohort = allCharges.filter((c) => {
      const date = c.type === 'monthly_fee' ? c.created_at : c.sessions?.starts_at;
      if (!date) throw new AppError('INTERNAL_ERROR', 'ไม่พบวันของนัดสำหรับรายงาน');
      return inside(date);
    });
    const [allocations, adjustments] = await Promise.all([
      relatedRows<Allocation>(db, 'payment_allocations', 'session_charge_id', cohort.map((c) => c.id),
        'id,session_charge_id,amount,source,payments!payment_allocations_payment_id_fkey(status,deleted_at)'),
      relatedRows<Adjustment>(db, 'payment_adjustments', 'session_charge_id', cohort.map((c) => c.id), 'id,session_charge_id,amount,type'),
    ]);
    const allocated = grouped(allocations.filter((a) => a.payments?.status === 'verified' && a.payments.deleted_at === null), (a) => a.session_charge_id);
    const adjusted = grouped(adjustments, (a) => a.session_charge_id);
    const cohortInput: ReportCharge[] = cohort.map((c) => ({
      chargeId: c.id, amount: moneyFromDb(c.amount),
      allocated: (allocated.get(c.id) ?? []).map((a) => moneyFromDb(a.amount)),
      creditAllocated: (allocated.get(c.id) ?? []).filter((a) => a.source === 'credit').map((a) => moneyFromDb(a.amount)),
      adjustments: (adjusted.get(c.id) ?? []).map((a) => moneyFromDb(a.amount)),
      refunds: [], roundingSurplus: moneyFromDb(c.breakdown?.rounding_surplus ?? '0.00'),
    }));
    const cohortReport = calculateFinanceReport({ charges: cohortInput, otherIncomes: [], expenses: [] });
    const sessions = await buildSessionRows(db, cohort, cohortInput);
    const cashAllocations = grouped(periodCash.allocations, (a) => a.session_charge_id);
    const cashRefunds = grouped(refunds, (a) => a.session_charge_id);
    const cashIds = new Set([...cashAllocations.keys(), ...cashRefunds.keys()]);
    const byId = new Map(allCharges.map((c) => [c.id, c]));
    const cashInput: ReportCharge[] = [...cashIds].map((id) => {
      const c = byId.get(id);
      if (!c) throw new AppError('INTERNAL_ERROR', 'ไม่พบหนี้ของรายการเงินสด');
      const paid = cashAllocations.get(id) ?? [];
      return { chargeId: id, amount: moneyFromDb(c.amount), allocated: paid.map((a) => a.amount),
        creditAllocated: paid.filter((a) => a.source === 'credit').map((a) => a.amount),
        adjustments: [], refunds: (cashRefunds.get(id) ?? []).map((a) => moneyFromDb(a.amount)), roundingSurplus: '0.00' };
    });
    const cashReport = calculateFinanceReport({
      charges: cashInput, otherIncomes: incomes.map((i) => moneyFromDb(i.amount)), expenses: expenses.map((e) => moneyFromDb(e.amount)),
      overpayments: credit.filter((c) => c.type === 'overpayment').map((c) => moneyFromDb(c.amount)),
      memberPayouts: credit.filter((c) => c.type === 'cash_payout').map((c) => moneyFromDb(c.amount)),
    });
    const report = { ...cohortReport, collected: cashReport.collected, overpaymentIn: cashReport.overpaymentIn,
      memberPayouts: cashReport.memberPayouts, otherIncome: cashReport.otherIncome, expense: cashReport.expense, netCash: cashReport.netCash };
    const actualCost = fromSatang(toSatang(report.charged) - toSatang(report.roundingSurplus));
    assertReportReconciles(report, actualCost);
    const refunded = fromSatang(-sumSatang(refunds.map((r) => toSatang(moneyFromDb(r.amount)))));
    const allocatedInPeriod = sum(periodCash.allocations.map((a) => a.amount));
    const creditAllocated = sum(periodCash.allocations.filter((a) => a.source === 'credit').map((a) => a.amount));
    const cashIdentity = fromSatang(toSatang(periodCash.transferIn) - toSatang(refunded) + toSatang(report.overpaymentIn)
      + toSatang(report.otherIncome) - toSatang(report.expense) - toSatang(report.memberPayouts));
    if (cashIdentity !== report.netCash) throw new AppError('INTERNAL_ERROR', 'กระแสเงินสดไม่ตรงกับรายงาน');
    const toEntries = (kind: 'income' | 'expense', rows: Entry[]) => rows.map((r) => ({ id: r.id, kind, amount: moneyFromDb(r.amount), category: r.category, note: r.note, occurredOn: r.occurred_on, sessionId: r.session_id }));
    return {
      range, outstandingAsOf, report, actualCost, allocatedInPeriod, creditAllocated,
      transferIn: periodCash.transferIn, refunds: refunded, cashInBySession: periodCash.cashInBySession,
      entries: [...toEntries('income', incomes), ...toEntries('expense', expenses)].sort((a, b) => b.occurredOn.localeCompare(a.occurredOn) || a.id.localeCompare(b.id)),
      sessions,
    };
  });
}

/** [WO-6.8 #38b, planner อนุมัติ] ตารางต่อนัดของ financeReport() — ดึงจาก `cohort`/`cohortInput`
 * ที่ financeReport() โหลดไว้แล้วทั้งหมด (charge rows + allocated-to-date ต่อ charge) ไม่ query
 * `session_charges`/`payment_allocations` ซ้ำ — query ใหม่ตัวเดียวคือ SUM(games.shuttles_used)
 * ต่อนัด (เฉพาะนัดที่เป็น court_plus_shuttle) ผ่าน `relatedRows()` เดิม (keyset-paginate +
 * batch .in() 50 ตัว — กัน PostgREST max_rows=1000 เหมือน F1 fix ของ dashboard.ts)
 *
 * 🔴 ตัด charge ประเภท 'monthly_fee' ออก (ไม่มี session_id ผูกนัดไหนเลย) — เหลือแต่ type='session'
 */
async function buildSessionRows(
  db: Awaited<ReturnType<typeof financeReader>>['db'],
  cohort: readonly Charge[],
  cohortInput: readonly ReportCharge[],
): Promise<FinanceSessionRow[]> {
  const bySession = grouped(
    cohort.filter((c): c is Charge & { session_id: string; sessions: NonNullable<Charge['sessions']> } =>
      c.session_id !== null && c.sessions !== null),
    (c) => c.session_id,
  );
  if (bySession.size === 0) return [];

  const allocatedByChargeId = new Map(cohortInput.map((c) => [c.chargeId, c.allocated]));

  const courtPlusShuttleSessionIds = [...bySession.entries()]
    .filter(([, rows]) => rows[0].sessions.snapshot?.pricing_plan?.type === 'court_plus_shuttle')
    .map(([sessionId]) => sessionId);
  const games = await relatedRows<Game>(db, 'games', 'session_id', courtPlusShuttleSessionIds, 'id,session_id,shuttles_used');
  const shuttlesUsedBySession = new Map(
    [...grouped(games, (g) => g.session_id)].map(([sessionId, rows]) => [
      sessionId,
      fromSatang(sumSatang(rows.map((g) => toSatang(moneyFromDb(g.shuttles_used))))),
    ]),
  );

  const rows: FinanceSessionRow[] = [...bySession.entries()].map(([sessionId, charges]) => {
    const meta = charges[0].sessions;
    const charged = sum(charges.map((c) => moneyFromDb(c.amount)));
    const roundingSurplusSum = sum(charges.map((c) => moneyFromDb(c.breakdown?.rounding_surplus ?? '0.00')));
    const totalCost = fromSatang(toSatang(charged) - toSatang(roundingSurplusSum));
    const collected = sum(charges.flatMap((c) => allocatedByChargeId.get(c.id) ?? []));

    let courtCost: string | null = null;
    let shuttleCost: string | null = null;
    if (meta.snapshot?.pricing_plan?.type === 'court_plus_shuttle') {
      const { courtFeeTotal, shuttlePrice } = courtPlusShuttleFromJson(meta.snapshot.pricing_plan.params);
      courtCost = courtFeeTotal;
      const shuttlesUsedTotal = shuttlesUsedBySession.get(sessionId) ?? '0.00';
      shuttleCost = multiplyQuantityByPrice(shuttlePrice, shuttlesUsedTotal);
    }

    return { sessionId, title: meta.title, startsAt: meta.starts_at, headcount: charges.length, courtCost, shuttleCost, totalCost, charged, collected };
  });

  return rows.sort((a, b) => a.startsAt.localeCompare(b.startsAt) || a.sessionId.localeCompare(b.sessionId));
}

/**
 * [WO-6.8, #38, planner อนุมัติ] ส่งออกรายงานการเงินเป็น CSV — เรียก `financeReport()` ตัวนี้เอง
 * ภายใน (ไม่มี query ใหม่เลย) แล้วส่งต่อให้ `buildFinanceReportCsv()` (pure, `domain/`) serialize
 *
 * 🔴 gate ด้วย `gang.finance.view` อัตโนมัติผ่าน `financeReport()` → `financeReader()` ข้างใน —
 *    ไม่มี permission check ใหม่ที่นี่ เพราะใช้ของเดิมทั้งก้อน (ยิง `financeReport()` ตรงๆ)
 */
export async function exportFinanceReportCsv(
  gangId: string,
  dates: FinanceDateRange,
): Promise<ApiResponse<{ csv: string; filename: string }>> {
  const correlationId = correlationIdFrom(await headers());

  return runAction(correlationId, async () => {
    const res = await financeReport(gangId, dates);
    // 🔴 `res.error` เป็น plain object {code,message} ไม่ใช่ instance ของ AppError — `throw res.error`
    // ตรงๆจะทำให้ toErrorCode() (เช็ค instanceof AppError) จับ .code ไม่ได้ แล้วตกเป็น INTERNAL_ERROR
    // ผิดจากที่ตั้งใจ (เช่น FORBIDDEN ของ member/outsider) ⇒ ต้องห่อเป็น AppError ใหม่เพื่อรักษา code เดิม
    if (!res.success) throw new AppError(res.error.code, res.error.message);
    const data = res.data;

    const csv = buildFinanceReportCsv(
      {
        from: data.range.from,
        to: data.range.to,
        charged: data.report.charged,
        actualCost: data.actualCost,
        collected: data.report.collected,
        outstanding: data.report.outstanding,
        transferIn: data.transferIn,
        refunds: data.refunds,
        overpaymentIn: data.report.overpaymentIn,
        otherIncome: data.report.otherIncome,
        expense: data.report.expense,
        memberPayouts: data.report.memberPayouts,
        netCash: data.report.netCash,
        roundingSurplus: data.report.roundingSurplus,
      },
      data.cashInBySession.map((s) => ({ sessionTitle: s.sessionTitle, sessionDate: s.sessionDate, amount: s.amount })),
      data.entries.map((e) => ({ kind: e.kind, category: e.category, note: e.note, occurredOn: e.occurredOn, amount: e.amount })),
    );

    return { csv, filename: `finance-report-${data.range.from}-${data.range.to}.csv` };
  });
}
