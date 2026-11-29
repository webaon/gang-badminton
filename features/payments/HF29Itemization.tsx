import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack } from '@astryxdesign/core/HStack';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';
import { baht, isZeroAmount } from '@/domain/sessions/close-view';
import { errorText } from '@/lib/i18n/error-text';
import { myChargeBreakdown, type MyBalanceItem } from '@/server/actions/payments';

const lines = { court: 'ค่าคอร์ท', shuttle: 'ค่าลูก', penalty: 'ค่าปรับ', rounding: 'ส่วนต่างจากการปัดเศษ', amount: 'รวมยอดตั้งต้นของนัด' } as const;

export async function HF29Itemization({ items, gangId }: { items: readonly MyBalanceItem[]; gangId?: string }) {
  const session = items.find(i => i.sessionId && !isZeroAmount(i.outstanding)) ?? items.find(i => i.sessionId);
  const result = session?.sessionId ? await myChargeBreakdown(session.sessionId) : null;
  const total = result?.success && result.data?.sessionId === session?.sessionId ? result.data?.total : null;
  return <VStack gap={3}>
    {session && <Card padding={5} variant="blue"><VStack gap={2}>
      <Text>ยอดค้างของนัด · {session.sessionTitle ?? 'นัดเล่น'}</Text>
      <Heading level={2}>{baht(session.outstanding)}</Heading>
      {gangId && !isZeroAmount(session.outstanding) && session.latestPayment?.status !== 'submitted' && <Button variant="primary" size="lg" width="100%" label="ไปหน้าจ่ายเงิน" href={`/gangs/${gangId}/sessions/${session.sessionId}/pay`} />}
    </VStack></Card>}
    <Card padding={4}><VStack gap={2}>
      <Heading level={2}>รายละเอียดค่าใช้จ่าย{session?.sessionTitle ? ` · ${session.sessionTitle}` : ''}</Heading>
      {total ? (Object.keys(lines) as (keyof typeof lines)[]).map(key => <HStack key={key} justify="between" gap={2}>
        <Text>{lines[key]}</Text><Text hasTabularNumbers weight={key === 'amount' ? 'semibold' : undefined}>{baht(total[key])}</Text>
      </HStack>) : <Text type="supporting">{result && !result.success ? errorText(result.error) : session ? 'ไม่มีรายละเอียดแยกยอดสำหรับนัดนี้' : 'ยังไม่มีรายการนัดให้แยกยอด'}</Text>}
    </VStack></Card>
  </VStack>;
}
