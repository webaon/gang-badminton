'use client';

import { actionError } from '@/lib/i18n/error-text';
import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { Card } from '@astryxdesign/core/Card';
import { Icon, type IconName } from '@astryxdesign/core/Icon';
import { Text } from '@astryxdesign/core/Text';
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { Badge } from '@astryxdesign/core/Badge';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';

import { markAllRead, markNotificationRead } from '@/server/actions/notifications';

export type NotificationRow = {
  id: string;
  eventType: string;
  sessionTitle: string | null;
  createdAt: string;
  readAt: string | null;
};

const EVENT_LABELS: Record<string, string> = {
  'session.opened': 'เปิดรับสมัครนัดใหม่',
  'waitlist.promoted': 'คิวถึงคุณแล้ว — ได้ที่เล่น',
  'payment.due': 'มียอดที่ต้องจ่าย',
  // [WO-2.5-G] งานเตือน
  'session.reminder': 'ใกล้ถึงเวลานัดแล้ว',
  'payment.overdue': 'ยังมียอดค้างจ่าย',
  // [WO-3.D] ประกาศของก๊วน
  'announcement.published': 'ประกาศใหม่จากก๊วน',
  // [WO-3.E] คำขอเข้าก๊วน
  'gang.join_requested': 'มีคนขอเข้าก๊วน',
  'gang.join_decided': 'ผลคำขอเข้าก๊วนของคุณ',
};

// hi-fi HG35: แต่ละแถวมีไอคอนวงกลมสีตามประเภท (ไม่ใช่สีเดียวทั้งหมด)
const EVENT_ICON: Record<string, { icon: IconName; color: 'accent' | 'warning' | 'success' | 'secondary'; circle: string }> = {
  'session.opened': { icon: 'calendar', color: 'accent', circle: 'bg-accent-muted' },
  'session.reminder': { icon: 'clock', color: 'secondary', circle: 'bg-muted' },
  'waitlist.promoted': { icon: 'arrowUp', color: 'accent', circle: 'bg-accent-muted' },
  'payment.due': { icon: 'warning', color: 'warning', circle: 'bg-warning-muted' },
  'payment.overdue': { icon: 'warning', color: 'warning', circle: 'bg-warning-muted' },
  'announcement.published': { icon: 'info', color: 'secondary', circle: 'bg-muted' },
  'gang.join_requested': { icon: 'info', color: 'secondary', circle: 'bg-muted' },
  'gang.join_decided': { icon: 'success', color: 'success', circle: 'bg-success-muted' },
};
const DEFAULT_ICON = { icon: 'info' as IconName, color: 'secondary' as const, circle: 'bg-muted' };

export function NotificationList({ items, totalUnread }: { items: NotificationRow[]; totalUnread: number }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const [filter, setFilter] = useState('all');
  const busy = useRef(false);
  const localUnread = items.filter((n) => n.readAt === null).length;
  const visible = items.filter((n) => filter === 'all' ||
    (filter === 'unread' && n.readAt === null) ||
    (filter === 'money' && n.eventType.startsWith('payment.')) ||
    (filter === 'session' && (n.eventType.startsWith('session.') || n.eventType === 'waitlist.promoted')));

  async function run(fn: () => Promise<{ success: boolean; error?: { message: string } }>) {
    if (busy.current) return;
    busy.current = true;
    setPending(true);
    setError(null);
    try {
      const result = await fn();
      if (result.success) router.refresh();
      else setError(actionError(result.error));
    } catch {
      setError('เชื่อมต่อไม่สำเร็จ กรุณาลองอีกครั้ง');
    } finally {
      busy.current = false;
      setPending(false);
    }
  }

  return (
    <VStack gap={4} aria-busy={pending}>
      <HStack justify="between" gap={3} wrap="wrap" align="center">
        <Text color="secondary" size="sm">แสดง 50 รายการล่าสุด · ยังไม่อ่านในรายการนี้ {localUnread}</Text>
        {totalUnread > 0 ? <Button label="อ่านทั้งหมด" variant="secondary" className="min-h-11"
          isDisabled={pending} onClick={() => run(markAllRead)}><Text>อ่านทั้งหมด</Text></Button> : null}
      </HStack>
      <SegmentedControl label="กรองการแจ้งเตือน" size="lg" layout="fill" value={filter} onChange={setFilter}>
        <SegmentedControlItem value="all" label="ทั้งหมด" />
        <SegmentedControlItem value="unread" label={totalUnread > 0 ? `ยังไม่อ่าน ${totalUnread}` : 'ยังไม่อ่าน'} />
        <SegmentedControlItem value="money" label="เงิน" />
        <SegmentedControlItem value="session" label="นัด" />
      </SegmentedControl>
      {error ? <Banner status="error" title={error} /> : null}
      {visible.length === 0 ? <Card padding={6}><VStack gap={3}>
        <Text weight="semibold">{items.length === 0 ? 'ยังไม่มีการแจ้งเตือน' : 'ไม่มีการแจ้งเตือนในหมวดนี้'}</Text>
        <Text color="secondary">ข่าวสารและความเคลื่อนไหวของก๊วนจะแสดงที่นี่</Text>
        {filter !== 'all' ? <Button label="ดูทั้งหมด" variant="secondary" className="min-h-11" onClick={() => setFilter('all')}><Text>ดูทั้งหมด</Text></Button> : null}
      </VStack></Card> : <Card padding={4}><VStack as="ul" gap={0} className="m-0 list-none p-0">
        {visible.map((n) => {
          const meta = EVENT_ICON[n.eventType] ?? DEFAULT_ICON;
          return <HStack as="li" key={n.id} align="start" gap={3} className="border-b border-divider py-4 last:border-b-0">
          <VStack className={`size-9 shrink-0 items-center justify-center rounded-md ${meta.circle}`}>
            <Icon icon={meta.icon} color={meta.color} size="sm" />
          </VStack>
          <VStack gap={1} className="min-w-0 flex-1">
            <Text weight={n.readAt === null ? 'semibold' : undefined}>{EVENT_LABELS[n.eventType] ?? 'การแจ้งเตือนจากก๊วน'}</Text>
            {n.sessionTitle ? <Text color="secondary" size="sm" className="break-words">{n.sessionTitle}</Text> : null}
            <Text color="secondary" size="sm"><time dateTime={n.createdAt}>{new Intl.DateTimeFormat('th-TH', {
              timeZone: 'Asia/Bangkok', dateStyle: 'medium', timeStyle: 'short',
            }).format(new Date(n.createdAt))}</time></Text>
          </VStack>
          {n.readAt === null ? <VStack gap={2} className="shrink-0"><Badge label="ใหม่" />
            <Button variant="ghost" label="อ่านแล้ว" className="min-h-11" isDisabled={pending}
              onClick={() => run(() => markNotificationRead(n.id))}><Text>อ่านแล้ว</Text></Button>
          </VStack> : null}
        </HStack>;
        })}
      </VStack></Card>}
    </VStack>
  );
}
