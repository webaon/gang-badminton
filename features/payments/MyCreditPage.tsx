import { Banner } from '@astryxdesign/core/Banner';
import { Card } from '@astryxdesign/core/Card';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack } from '@astryxdesign/core/HStack';
import { Button } from '@astryxdesign/core/Button';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';

import { StatePanel } from '@/components/ui/StatePanel';
import { baht } from '@/domain/sessions/close-view';
import { utcToZonedWallClock } from '@/domain/time/timezone';
import { actionError } from '@/lib/i18n/error-text';
import { getMyCredit, type CreditEntry } from '@/server/actions/credit';

const ENTRY_LABEL: Record<CreditEntry['type'], string> = {
  overpayment: 'โอนเกินเข้าเครดิต',
  applied: 'ใช้เครดิตชำระหนี้',
  admin_topup: 'เติมเครดิต',
  cash_payout: 'จ่ายคืนเงินสด',
  charge_return: 'คืนจากรายการหนี้เข้าเครดิต',
};

/**
 * เครดิตของฉัน — hi-fi HM57 **[WO-6.7b]**
 *
 * ทุกคนที่เป็นสมาชิกก๊วนมีสิทธิ์ `credit.read.self` อยู่แล้ว (ADR-010) — หน้านี้แค่เป็น
 * consumer ตัวแรกของ `getMyCredit()` ที่เขียนไว้นานแล้วแต่ยังไม่มีหน้าเรียกใช้
 *
 * ตัด toggle "ใช้เครดิตอัตโนมัติตอนจ่าย" ของ hi-fi ออก เพราะไม่ใช่ setting จริง —
 * การหักเครดิตเกิดอัตโนมัติผ่าน DB trigger (`apply_credit()`) ไม่มีช่องปิด/เปิดให้เลือก
 * (ดูคอมเมนต์ใน server/actions/credit.ts) แสดงเป็นข้อความอธิบายแทนปุ่มที่กดไม่ได้จริง
 */
export async function MyCreditPage({ gangId }: { gangId: string }) {
  const result = await getMyCredit(gangId);

  if (!result.success) {
    return (
      <StatePanel
        fullPage={false}
        tone="error"
        title="โหลดเครดิตของฉันไม่ได้"
        description={actionError(result.error)}
        actions={[{ label: 'กลับหน้ายอดของฉัน', href: `/gangs/${gangId}/my-payments` }]}
      />
    );
  }

  const { balance, entries } = result.data;

  return (
    <VStack gap={6} className="mx-auto w-full max-w-2xl p-4">
      <Heading level={1}>เครดิตของฉัน</Heading>

      <Card padding={5} variant="blue">
        <VStack gap={2}>
          <Text type="supporting" size="sm">
            เครดิตคงเหลือ
          </Text>
          <Text size="2xl" weight="semibold" hasTabularNumbers>
            {baht(balance)}
          </Text>
          <Text type="supporting" size="sm">
            ใช้ได้เฉพาะก๊วนนี้ · ไม่มีวันหมดอายุ
          </Text>
        </VStack>
      </Card>

      <Banner
        status="info"
        title="หักให้อัตโนมัติเสมอ"
        description="มีรายการค้างจ่ายใหม่เมื่อไร ระบบหักเครดิตให้ก่อนส่วนที่เหลือจึงจ่ายผ่าน PromptPay"
      />

      <VStack gap={3}>
        <Heading level={2}>ความเคลื่อนไหว</Heading>
        <Text type="supporting" size="sm">
          สูงสุด 50 รายการ เรียงล่าสุดก่อน · เครื่องหมาย + คือเข้า − คือออก
        </Text>

        {entries.length === 0 ? <Text>ยังไม่มีรายการเครดิต</Text> : null}

        {entries.map((entry) => (
          <VStack key={entry.id} gap={1} paddingBlock={2} className="border-b border-border">
            <HStack gap={2} justify="between" wrap="wrap">
              <Text weight="semibold">{ENTRY_LABEL[entry.type]}</Text>
              <Text hasTabularNumbers>
                {entry.amount.startsWith('-') ? baht(entry.amount) : `+${baht(entry.amount)}`}
              </Text>
            </HStack>
            <Text type="supporting" size="sm">
              {utcToZonedWallClock(new Date(entry.createdAt), 'Asia/Bangkok').replace('T', ' ')}
            </Text>
          </VStack>
        ))}
      </VStack>

      <Button variant="ghost" label="กลับหน้ายอดของฉัน" href={`/gangs/${gangId}/my-payments`} />
    </VStack>
  );
}
