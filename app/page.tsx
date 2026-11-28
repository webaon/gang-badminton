import { Card } from '@astryxdesign/core/Card';
import { Heading } from '@astryxdesign/core/Heading';
import { Text } from '@astryxdesign/core/Text';
import { HStack } from '@astryxdesign/core/Stack';
import { VStack } from '@astryxdesign/core/VStack';

import { platformHighlights } from '@/server/landing/metrics';
import { hasHighlights } from '@/domain/reports/platform';
import { LandingHero } from '@/features/landing/LandingHero';

/**
 * หน้าแรก — **[WO-3.F]**
 *
 * 🔴 **static/ISR ห้ามเป็น `force-dynamic`** (DoD ของใบนี้ — ตรวจได้จากผลลัพธ์ `npm run build`)
 *    ⇒ ห้ามเรียก `cookies()` / `headers()` / `supabaseServer()` ในไฟล์นี้เด็ดขาด
 *      แตะอย่างใดอย่างหนึ่งเมื่อไหร่ Next จะสลับหน้านี้เป็น dynamic ให้เงียบๆ
 *
 * 🔴 ตัวเลขมาจาก `daily_metrics` (rollup) เท่านั้น — ไม่ query ตารางธุรกรรมสด
 *    และ **ไม่มีข้อมูลของก๊วนใดก๊วนหนึ่งบนหน้านี้เลย** (ไม่มีชื่อก๊วน ไม่มีรายชื่อคน)
 *    คนที่อยากเห็นก๊วนต้องไปหน้า `/discover` ซึ่งกรอง `is_public` + `features.discovery` ให้แล้ว
 */
export const revalidate = 3600;

export const metadata = {
  title: 'Gang Badminton — จัดก๊วนแบดให้จบในที่เดียว',
  description:
    'เปิดนัด ลงชื่อ คิวรอ เช็คอิน จัดคู่ และเก็บเงินค่าสนาม/ค่าลูก ครบในระบบเดียว',
};

export default async function LandingPage() {
  const highlights = await platformHighlights();
  const showNumbers = highlights !== null && hasHighlights(highlights);

  return (
    <main className="mx-auto max-w-3xl p-6">
      <VStack gap={6}>
        <LandingHero />

        {showNumbers ? (
          <Card padding={4} variant="muted">
            <VStack gap={2}>
              <Text>30 วันที่ผ่านมาบนระบบ</Text>

              <HStack gap={6} wrap="wrap">
                <Stat label="นัดที่จัด" value={highlights.sessionsHeld} />
                <Stat label="เกมที่ลง" value={highlights.gamesPlayed} />
                <Stat label="สมาชิกใหม่" value={highlights.newMembers} />
              </HStack>

              {/*
                บอกวันล่าสุดที่มีข้อมูลเสมอ — rollup รันรายคืน ตัวเลขจึงตามหลังของจริงได้
                ถ้าไม่บอก คนอ่านจะเข้าใจว่าเป็นตัวเลข ณ วินาทีนี้
              */}
              <Text>ข้อมูลถึงวันที่ {highlights.latestDate} (สรุปรายคืน)</Text>
            </VStack>
          </Card>
        ) : null}
      </VStack>
    </main>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <VStack gap={0.5}>
      <Heading level={3}>{value.toLocaleString('th-TH')}</Heading>
      <Text>{label}</Text>
    </VStack>
  );
}
