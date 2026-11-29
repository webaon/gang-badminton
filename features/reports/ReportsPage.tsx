import { notFound, redirect } from 'next/navigation';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Grid, GridSpan } from '@astryxdesign/core/Grid';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack } from '@astryxdesign/core/HStack';
import { ProgressBar } from '@astryxdesign/core/ProgressBar';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';
import { requireUser } from '@/lib/supabase/auth';
import { supabaseServer } from '@/lib/supabase/server';
import { can } from '@/domain/permissions/can';
import type { GangRole } from '@/domain/permissions/types';
import { utcToZonedWallClock } from '@/domain/time/timezone';
import { baht } from '@/domain/sessions/close-view';
import { actionError } from '@/lib/i18n/error-text';
import { StatePanel } from '@/components/ui/StatePanel';
import { SimpleTable } from '@/components/ui/SimpleTable';
import { financeReport, type FinanceSessionRow } from '@/server/actions/finance-report';
import { ExportCsvButton } from './ExportCsvButton';
import { FinanceEntries } from './FinanceEntries';
import { ReportRange } from './ReportRange';

function Row({ label, amount }: { label: string; amount: string }) {
  return <HStack role="group" aria-label={label} justify="between" gap={3} wrap="wrap"><Text>{label}</Text><Text hasTabularNumbers weight="semibold">{baht(amount)}</Text></HStack>;
}

function Metric({ title, amount, tone }: { title: string; amount: string; tone?: 'accent' }) {
  return (
    <Card padding={4} variant={tone === 'accent' ? 'muted' : undefined}>
      <VStack gap={1} className="min-w-0">
        <Text color="secondary" size="sm">{title}</Text>
        <Text size="xl" weight="semibold" hasTabularNumbers className="break-words">{baht(amount)}</Text>
      </VStack>
    </Card>
  );
}

/** แปลง string เงินเป็นตัวเลขไว้ "วัดความยาวแท่ง" เท่านั้น (layout) — ไม่ใช่คำนวณเงินใหม่
 *  ตัวเลขที่แสดงเป็น text ยัง baht(amount) ของ server string เดิมเสมอ ไม่แตะเลขที่ parse มา */
function barScale(amount: string): number {
  const n = Number.parseFloat(amount);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

/** hi-fi HG38 "รายรับ vs ต้นทุนต่อนัด" — 2 แท่งต่อนัด (รายรับ/ต้นทุนรวม) scale ร่วมกันทั้งชุด
 *  [WO-6.8 #38, planner อนุมัติ] ใช้ sessions[] จาก financeReport() (#38b, 7b409ff) ตรงๆ */
function SessionBars({ sessions }: { sessions: readonly FinanceSessionRow[] }) {
  const max = Math.max(1, ...sessions.flatMap((s) => [barScale(s.charged), barScale(s.totalCost)]));
  return (
    <VStack gap={4}>
      {sessions.map((s) => (
        <VStack key={s.sessionId} gap={1}>
          <Text weight="semibold" size="sm">{s.title}</Text>
          <ProgressBar value={barScale(s.charged)} max={max} label={`${s.title} รายรับ`} isLabelHidden
            hasValueLabel formatValueLabel={() => `รายรับ ${baht(s.charged)}`} variant="accent" />
          <ProgressBar value={barScale(s.totalCost)} max={max} label={`${s.title} ต้นทุนรวม`} isLabelHidden
            hasValueLabel formatValueLabel={() => `ต้นทุนรวม ${baht(s.totalCost)}`} variant="neutral" />
        </VStack>
      ))}
    </VStack>
  );
}

export async function ReportsPage({ params, searchParams }: {
  params: Promise<{ gangId: string }>;
  searchParams: Promise<{ from?: string; to?: string }>;
}) {
  const { gangId } = await params;
  const user = await requireUser(`/gangs/${gangId}/reports`);
  const db = await supabaseServer();
  const { data: gang, error: gangError } = await db.from('gangs').select('id,name').eq('id', gangId).is('deleted_at', null).maybeSingle();
  if (gangError) throw gangError;
  if (!gang) notFound();
  const { data: membership, error: memberError } = await db.from('gang_members').select('role').eq('gang_id', gangId).eq('user_id', user.id).is('deleted_at', null).maybeSingle();
  if (memberError) throw memberError;
  const ctx = { role: (membership?.role as GangRole | undefined) ?? null };
  if (!can(ctx, 'gang.finance.view')) redirect(`/gangs/${gangId}/sessions`);
  const today = utcToZonedWallClock(new Date(), 'Asia/Bangkok').slice(0, 10);
  const query = await searchParams;
  const from = typeof query.from === 'string' ? query.from : `${today.slice(0, 7)}-01`;
  const to = typeof query.to === 'string' ? query.to : today;
  const result = await financeReport(gangId, { from, to });
  if (!result.success) return <StatePanel fullPage={false} tone="error" title="โหลดรายงานไม่ได้" description={actionError(result.error)}
    actions={[{ label: 'ดูรายงานเดือนนี้', href: `/gangs/${gangId}/reports` }, { label: 'กลับหน้านัด', href: `/gangs/${gangId}/sessions` }]} />;
  const data = result.data;
  const { report } = data;
  const asOf = utcToZonedWallClock(new Date(data.outstandingAsOf), data.range.timeZone).replace('T', ' ');
  return <VStack gap={4} className="mx-auto w-full max-w-5xl p-4">
    <Heading level={1}>รายงานการเงิน · {gang.name}</Heading>
    <Card padding={4} variant="muted"><VStack gap={2}>
      <Text>ช่วง {data.range.from} ถึง {data.range.to} · เวลาไทย</Text>
      <ReportRange key={`${data.range.from}:${data.range.to}`} gangId={gangId} from={data.range.from} to={data.range.to} />
      <Text type="supporting" size="sm">เงินโอนนับตามวันที่ยืนยันสลิป ส่วนโอนเกินและเงินคืนสมาชิกนับตามวันที่บันทึกรายการ</Text>
      <ExportCsvButton gangId={gangId} from={data.range.from} to={data.range.to} />
    </VStack></Card>

    <Grid columns={{ minWidth: 150, max: 5 }} gap={3}>
      <Metric title="รายรับ" amount={report.charged} />
      <Metric title="รายจ่าย" amount={report.expense} />
      <Metric title="เงินสดสุทธิ" amount={report.netCash} tone="accent" />
      <Metric title="เศษจากปัดขึ้น" amount={report.roundingSurplus} />
      <Metric title="ค้างเก็บ" amount={report.outstanding} />
    </Grid>

    <Grid columns={3} gap={4}>
      <GridSpan columns={2}>
        <VStack gap={4}>
          {data.sessions.length > 0 ? <Card padding={4}><VStack gap={3}>
            <Heading level={2}>รายรับ vs ต้นทุนต่อนัด</Heading>
            <Text type="supporting" size="sm">ต้นทุนรวม = ค่าสนาม + ค่าลูก (นัดที่ไม่ใช่โมเดลค่าสนาม+ค่าลูกจะไม่มีค่าแยก แต่ยังมีต้นทุนรวม)</Text>
            <SessionBars sessions={data.sessions} />
          </VStack></Card> : null}

          {data.sessions.length > 0 ? <Card padding={4}><VStack gap={3}>
            <Heading level={2}>ตารางต่อนัด</Heading>
            <Text type="supporting" size="sm">ค่าสนาม/ค่าลูกเป็น &quot;-&quot; เมื่อนัดนั้นไม่ใช่โมเดลค่าสนาม+ค่าลูก ไม่ใช่ &quot;0 บาทจริง&quot;</Text>
            <SimpleTable
              columns={[
                { key: 'title', header: 'นัด' },
                { key: 'headcount', header: 'คน', widthPx: 60, align: 'end' },
                { key: 'charged', header: 'รายรับ', widthPx: 100, align: 'end' },
                { key: 'courtCost', header: 'ค่าสนาม', widthPx: 100, align: 'end' },
                { key: 'shuttleCost', header: 'ค่าลูก', widthPx: 100, align: 'end' },
                { key: 'collected', header: 'เก็บได้แล้ว (ถึงวันนี้)', widthPx: 140, align: 'end' },
              ]}
              rows={data.sessions.map((s) => ({
                id: s.sessionId,
                title: s.title,
                headcount: String(s.headcount),
                charged: baht(s.charged),
                courtCost: s.courtCost === null ? '-' : baht(s.courtCost),
                shuttleCost: s.shuttleCost === null ? '-' : baht(s.shuttleCost),
                collected: baht(s.collected),
              }))}
            /></VStack></Card> : null}

          <Card padding={4}><VStack gap={3}>
            <Heading level={2}>เงินเข้าต่อนัด</Heading>
            <Text type="supporting" size="sm">เฉพาะเงินโอนก่อนหักคืนเงิน ไม่รวมโอนเกินเข้าเครดิต ใบจ่ายรวมหลายนัดแยกตามรายการที่ชำระ</Text>
            {data.cashInBySession.length === 0 ? <Text>ไม่มีเงินโอนรับชำระในช่วงนี้</Text> : <SimpleTable
              columns={[{ key: 'title', header: 'นัด / รายการ' }, { key: 'amount', header: 'เงินโอนเข้า', widthPx: 125, align: 'end' }]}
              rows={data.cashInBySession.map((s) => ({ id: s.sessionId ?? 'monthly', title: s.sessionTitle ?? 'ค่าสมาชิกรายเดือน', amount: baht(s.amount) }))} />}
            <Text type="supporting" size="sm">ยอดค้าง ณ {asOf} (เวลาไทย) ไม่ใช่ยอดคงเหลือย้อนหลัง ณ วันสิ้นสุดช่วง</Text>
          </VStack></Card>
        </VStack>
      </GridSpan>
      <VStack gap={4}>
        <Card padding={4}><VStack gap={3}>
          <Heading level={2}>รายรับอื่น / รายจ่าย</Heading>
          <Text type="supporting" size="sm">บันทึกเงินนอกบิลเท่านั้น ไม่บันทึกยอดผู้เล่นซ้ำ</Text>
          {can(ctx, 'gang.finance.manage') ? <FinanceEntries gangId={gangId} today={today}
            entries={data.entries.map((e) => ({ ...e, sessionTitle: null }))} /> : <>
            <Text>ดูได้อย่างเดียว</Text>
            {data.entries.map((entry) => <Row key={`${entry.kind}:${entry.id}`} label={`${entry.occurredOn} · ${entry.category}`} amount={entry.amount} />)}
          </>}
        </VStack></Card>
        <Banner status="success" title="ยอดลงตัว"
          description={`รายรับ ${baht(report.charged)} หัก ต้นทุนจริง ${baht(data.actualCost)} เท่ากับ เศษ ${baht(report.roundingSurplus)} ตรงตามนโยบาย`} />
      </VStack>
    </Grid>

    <Card padding={4}><VStack gap={3}>
      <Heading level={2}>รายละเอียดกระแสเงินสด</Heading>
      <Text type="supporting" size="sm">
        เงินสดสุทธิ = เงินเข้าจริง หัก เงินออกจริง ในช่วงที่เลือก รวมเงินโอนเกินที่ก๊วนยังติดสมาชิกอยู่ด้วย
      </Text>
      <Row label="เงินโอนรับชำระก่อนคืนเงิน" amount={data.transferIn} />
      <Row label="คืนเงินจากรายการหนี้" amount={data.refunds} />
      <Row label="เก็บได้จริง (หักคืนเงินแล้ว)" amount={report.collected} />
      <Row label="โอนเกินเข้าเครดิต" amount={report.overpaymentIn} />
      <Row label="เงินคืนสมาชิก" amount={report.memberPayouts} />
      <Row label="ชำระด้วยเครดิต (ไม่ใช่เงินสดเข้า)" amount={data.creditAllocated} />
      <Row label="ต้องคืนผู้เล่น" amount={report.credit.replace(/^-/, '')} />
      <Row label="ต้นทุนจริงของช่วงนี้" amount={data.actualCost} />
    </VStack></Card>

    <Button variant="ghost" label="ดูยอดค้างจ่ายรายคน" href={`/gangs/${gangId}/payments/outstanding`} />
  </VStack>;
}
