import { Button } from '@astryxdesign/core/Button';
import { Heading } from '@astryxdesign/core/Heading';
import { VStack } from '@astryxdesign/core/VStack';

import { StatePanel } from '@/components/ui/StatePanel';
import { requireUser } from '@/lib/supabase/auth';
import { supabaseServer } from '@/lib/supabase/server';
import { NotificationList, type NotificationRow } from '@/features/notifications/NotificationList';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'การแจ้งเตือน · Gang Badminton' };

export default async function NotificationsPage() {
  const user = await requireUser('/notifications');
  const supabase = await supabaseServer();

  /**
   * แสดงทุกสถานะยกเว้น `failed`
   *
   * สำหรับ `in_app` แถวในตารางคือตัวข้อความเอง ⇒ ผู้ใช้ควรเห็นตั้งแต่เข้าคิว
   * ไม่ต้องรอ worker (worker มีไว้เพื่อให้ channel อื่นอย่าง LINE เดินเส้นทางเดียวกัน)
   */
  const { data, error } = await supabase
    .from('notifications')
    .select('id, event_type, payload, created_at, read_at, status')
    .eq('recipient_id', user.id)
    .eq('channel', 'in_app')
    .neq('status', 'failed')
    .order('created_at', { ascending: false })
    .limit(50);

  // ตัวเลข unread ที่โชว์บน tab/ปุ่ม "อ่านทั้งหมด" ต้องเป็นจำนวนจริงทั้งหมด ไม่ใช่แค่ใน 50 แถวที่โหลดมา
  // (เดิมไม่มี query แบบนี้อยู่ก่อน — ขออนุมัติ planner แล้วก่อนเพิ่ม: ตาราง/RLS เดิม ไม่มี migration/RPC ใหม่)
  const { count: totalUnread } = await supabase
    .from('notifications')
    .select('id', { count: 'exact', head: true })
    .eq('recipient_id', user.id)
    .eq('channel', 'in_app')
    .neq('status', 'failed')
    .is('read_at', null);

  type Row = {
    id: string;
    event_type: string;
    payload: { session_title?: string } | null;
    created_at: string;
    read_at: string | null;
  };

  const items: NotificationRow[] = ((data ?? []) as unknown as Row[]).map((n) => ({
    id: n.id,
    eventType: n.event_type,
    sessionTitle: n.payload?.session_title ?? null,
    createdAt: n.created_at,
    readAt: n.read_at,
  }));

  return (
    <VStack as="main" gap={4} padding={4} className="mx-auto w-full max-w-2xl">
      <Button label="กลับหน้าก๊วนของฉัน" href="/gangs" variant="ghost" className="min-h-11 self-start" />
      <Heading level={1}>การแจ้งเตือน</Heading>
      {error ? <StatePanel tone="error" title="โหลดการแจ้งเตือนไม่สำเร็จ"
        description="กรุณาลองโหลดหน้าอีกครั้ง" fullPage={false} headingLevel={2}
        actions={[{ label: 'ลองใหม่', href: '/notifications' }]} /> : <NotificationList items={items} totalUnread={totalUnread ?? 0} />}
    </VStack>
  );
}
