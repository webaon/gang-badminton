import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Heading } from '@astryxdesign/core/Heading';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';

import { requireUser } from '@/lib/supabase/auth';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'เริ่มต้นที่ไหน · Gang Badminton' };

/**
 * เริ่มต้นที่ไหน? — hi-fi HB06 **[WO-6.7]**
 *
 * ตัด join-by-code ออก (ไม่มี action ค้นด้วยโค้ดสั้น — มีแต่ลิงก์เชิญแบบ token และ
 * discovery search) ตามที่ planner ตัดสิน: ใช้ลิงก์ `/discover` เดิมแทน ไม่แก้ไฟล์
 * ของหน้านั้นเลย (เป็นเขตของ integrations #42)
 */
export default async function StartPage() {
  await requireUser('/start');

  return (
    <VStack as="main" gap={5} className="mx-auto w-full max-w-md p-4">
      <Heading level={1}>เริ่มต้นที่ไหน?</Heading>

      <Button
        href="/gangs/new"
        variant="primary"
        size="lg"
        width="100%"
        label="สร้างก๊วนใหม่"
      />
      <Text type="supporting" size="sm">
        เป็นหัวหน้าก๊วน ตั้งราคา จัดสนาม เก็บเงิน
      </Text>

      <Card padding={4} variant="muted">
        <VStack gap={2}>
          <Text weight="semibold">มีคนชวนคุณมาไหม?</Text>
          <Text type="supporting" size="sm">
            ขอลิงก์เชิญจากแอดมินของก๊วนที่ชวนคุณมา แล้วเปิดลิงก์นั้นเพื่อลงชื่อเข้าร่วม
          </Text>
        </VStack>
      </Card>

      <VStack gap={2}>
        <Text weight="semibold">ก๊วนแถวคุณ</Text>
        <Button href="/discover" variant="secondary" width="100%" label="ค้นหาก๊วน" />
      </VStack>
    </VStack>
  );
}
