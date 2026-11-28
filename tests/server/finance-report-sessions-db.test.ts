/**
 * WO-6.8 #38b — REAL DB test for the per-session finance report rows (`financeReport().sessions`)
 *
 * Mock boundary: same convention as other tests/server/*-db.test.ts this round (service-role
 * client bypasses RLS here — proving the ACTION's own math/grouping, not RLS; RLS/gate itself is
 * proven by the plain-member FORBIDDEN case below, same as finance-report-csv-db.test.ts already did).
 *
 * DoD per planner (WO-6.8 #38b contract, approved):
 * (ก) 1 court_plus_shuttle session: court/shuttle/total match snapshot + games.shuttles_used
 * (ข) 1 flat_rate session: courtCost/shuttleCost both null (not 0.00)
 * (ค) 1 unclosed/unbilled session: does not appear in `sessions[]` at all
 * (ง) plain member: FORBIDDEN (same code financeReport() itself gives)
 * (จ) sum(sessions[].charged) === report.charged
 * (ฉ) regression: >1000 `games` rows for one session — relatedRows()'s keyset pagination must
 *     sum ALL of them, not silently cap at PostgREST's max_rows=1000
 * (ช) sessions sorted by startsAt
 */
import { afterAll, describe, expect, it, vi } from 'vitest';
import { pool, serviceClient } from '../helpers/db';

const h = vi.hoisted(() => ({ userId: '' }));
vi.mock('@/lib/supabase/auth', () => ({ requireUser: async () => ({ id: h.userId }) }));
vi.mock('@/lib/supabase/server', () => ({ supabaseServer: async () => serviceClient() }));
vi.mock('next/headers', () => ({ headers: async () => new Headers() }));

import { financeReport } from '@/server/actions/finance-report';

afterAll(async () => {
  await pool.end();
});

async function newUser(): Promise<string> {
  const {
    rows: [row],
  } = await pool.query<{ id: string }>(
    `insert into auth.users (id, email) values (gen_random_uuid(), $1) returning id`,
    [`fin-sess-${crypto.randomUUID()}@example.com`],
  );
  return row.id;
}

async function newRegistration(sessionId: string, guestName: string): Promise<string> {
  const {
    rows: [row],
  } = await pool.query<{ id: string }>(
    `insert into public.session_registrations (session_id, guest_name, status)
     values ($1, $2, 'checked_in') returning id`,
    [sessionId, guestName],
  );
  return row.id;
}

async function newCharge(gangId: string, sessionId: string, registrationId: string, amount: string): Promise<string> {
  const {
    rows: [row],
  } = await pool.query<{ id: string }>(
    `insert into public.session_charges (gang_id, type, session_id, registration_id, amount, breakdown)
     values ($1, 'session', $2, $3, $4, '{}'::jsonb) returning id`,
    [gangId, sessionId, registrationId, amount],
  );
  return row.id;
}

async function verifiedPaymentFor(gangId: string, chargeId: string, amount: string): Promise<void> {
  const {
    rows: [payment],
  } = await pool.query<{ id: string }>(
    `insert into public.payments (gang_id, amount, status, verified_at) values ($1, $2, 'verified', now()) returning id`,
    [gangId, amount],
  );
  await pool.query(
    `insert into public.payment_allocations (payment_id, session_charge_id, amount) values ($1, $2, $3)`,
    [payment.id, chargeId, amount],
  );
}

async function setup() {
  const owner = await newUser();
  const {
    rows: [gang],
  } = await pool.query<{ id: string }>(`select id from public.create_gang($1, $2)`, [owner, `ก๊วน-fin-sess-${crypto.randomUUID()}`]);
  const gangId = gang.id;
  const member = await newUser();
  await pool.query(`insert into public.gang_members (gang_id, user_id, role) values ($1, $2, 'member')`, [gangId, member]);

  const from = '2026-10-01';
  const to = '2026-10-31';

  // --- Session A: court_plus_shuttle, ปิดรอบแล้ว ---------------------------------------------
  const snapshotA = { pricing_plan: { type: 'court_plus_shuttle', params: { court_fee_total: '480.00', shuttle_price: '1.00' } } };
  const {
    rows: [sessionA],
  } = await pool.query<{ id: string }>(
    `insert into public.sessions (gang_id, title, starts_at, ends_at, max_players, status, snapshot)
     values ($1, 'นัดคอร์ท+ลูก', '2026-10-05T12:00:00Z', '2026-10-05T14:00:00Z', 8, 'settled', $2::jsonb) returning id`,
    [gangId, JSON.stringify(snapshotA)],
  );
  const regA1 = await newRegistration(sessionA.id, 'เอ-1');
  const regA2 = await newRegistration(sessionA.id, 'เอ-2');
  const chargeA1 = await newCharge(gangId, sessionA.id, regA1, '300.00');
  await newCharge(gangId, sessionA.id, regA2, '300.00'); // charge A2 ไม่จ่าย — proof ว่า collected ไม่เท่า charged ทุกกรณี
  await verifiedPaymentFor(gangId, chargeA1, '300.00');

  // 🔴 regression (ฉ): เกิน PostgREST max_rows=1000 — ต้อง sum ครบ 1001 แถว ไม่ตกม่านที่ 1000
  const p1 = await newRegistration(sessionA.id, 'p1');
  const p2 = await newRegistration(sessionA.id, 'p2');
  const p3 = await newRegistration(sessionA.id, 'p3');
  const p4 = await newRegistration(sessionA.id, 'p4');
  await pool.query(
    `insert into public.games (session_id, court_no, player1_registration_id, player2_registration_id,
                                player3_registration_id, player4_registration_id, shuttles_used)
     select $1, 1, $2, $3, $4, $5, 1.00
       from generate_series(1, 1001)`,
    [sessionA.id, p1, p2, p3, p4],
  );

  // --- Session B: flat_rate, ปิดรอบแล้ว -------------------------------------------------------
  const snapshotB = { pricing_plan: { type: 'flat_rate', params: { amount_per_person: '150.00' } } };
  const {
    rows: [sessionB],
  } = await pool.query<{ id: string }>(
    `insert into public.sessions (gang_id, title, starts_at, ends_at, max_players, status, snapshot)
     values ($1, 'นัด flat rate', '2026-10-10T12:00:00Z', '2026-10-10T14:00:00Z', 8, 'settled', $2::jsonb) returning id`,
    [gangId, JSON.stringify(snapshotB)],
  );
  const regB1 = await newRegistration(sessionB.id, 'บี-1');
  await newCharge(gangId, sessionB.id, regB1, '150.00');

  // --- Session C: ยังไม่ปิดรอบ (open) — ไม่มี session_charges เลย ----------------------------
  const snapshotC = { pricing_plan: { type: 'flat_rate', params: { amount_per_person: '150.00' } } };
  await pool.query(
    `insert into public.sessions (gang_id, title, starts_at, ends_at, max_players, status, snapshot)
     values ($1, 'นัดยังไม่ปิดรอบ', '2026-10-15T12:00:00Z', '2026-10-15T14:00:00Z', 8, 'open', $2::jsonb) returning id`,
    [gangId, JSON.stringify(snapshotC)],
  );

  return { gangId, owner, member, from, to, sessionAId: sessionA.id, sessionBId: sessionB.id };
}

type World = Awaited<ReturnType<typeof setup>>;
let wp: Promise<World> | undefined;
const world = () => (wp ??= setup());

function unwrap<T>(res: { success: true; data: T } | { success: false; error: unknown }): T {
  if (!res.success) throw res.error;
  return res.data;
}

describe('financeReport().sessions — real DB', () => {
  it('🔴 (ก)(ข)(ค)(จ)(ช) owner เห็นตารางต่อนัดครบ ถูกต้องตาม contract', async () => {
    const w = await world();
    h.userId = w.owner;

    const res = await financeReport(w.gangId, { from: w.from, to: w.to });
    const data = unwrap(res);

    // (ค) นัดที่ยังไม่ปิดรอบไม่โผล่เลย ⇒ เหลือแค่ 2 นัด (A, B)
    expect(data.sessions).toHaveLength(2);

    // (ช) เรียงตาม startsAt
    expect(data.sessions.map((s) => s.sessionId)).toEqual([w.sessionAId, w.sessionBId]);

    const sessionA = data.sessions.find((s) => s.sessionId === w.sessionAId)!;
    const sessionB = data.sessions.find((s) => s.sessionId === w.sessionBId)!;

    // (ก) court_plus_shuttle — courtCost ตรง snapshot เป๊ะ, shuttleCost = 1.00 x 1001.00 (1001 เกม)
    expect(sessionA.title).toBe('นัดคอร์ท+ลูก');
    expect(sessionA.headcount).toBe(2); // แค่ 2 charge (คนที่ลงเกมอีก 4 คนไม่ได้ถูกเก็บเงินในเทสต์นี้)
    expect(sessionA.courtCost).toBe('480.00');
    expect(sessionA.shuttleCost).toBe('1001.00'); // 🔴 พิสูจน์ pagination เกิน 1000 แถว games ไม่ถูกตัด
    expect(sessionA.charged).toBe('600.00');
    expect(sessionA.totalCost).toBe('600.00'); // charged - roundingSurplus(0) = 600.00
    expect(sessionA.collected).toBe('300.00'); // จ่ายแค่ charge A1

    // (ข) flat_rate — courtCost/shuttleCost ต้องเป็น null เป๊ะ ไม่ใช่ '0.00'
    expect(sessionB.title).toBe('นัด flat rate');
    expect(sessionB.courtCost).toBeNull();
    expect(sessionB.shuttleCost).toBeNull();
    expect(sessionB.charged).toBe('150.00');
    expect(sessionB.totalCost).toBe('150.00');
    expect(sessionB.collected).toBe('0.00');

    // (จ) ผลรวม charged ของทุก session = charged ระดับก๊วน (ไม่มี monthly_fee ใน fixture นี้)
    const sumSessionsCharged = (Number(sessionA.charged) + Number(sessionB.charged)).toFixed(2);
    expect(sumSessionsCharged).toBe(data.report.charged);
  });

  it('🔴 (ง) สมาชิกทั่วไป (ไม่มี gang.finance.view): ถูกปฏิเสธด้วย code เดียวกับที่ financeReport() เดิมให้', async () => {
    const w = await world();
    h.userId = w.member;

    const res = await financeReport(w.gangId, { from: w.from, to: w.to });
    expect(res.success).toBe(false);
    if (!res.success) expect(res.error.code).toBe('FORBIDDEN');
  });
});
