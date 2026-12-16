import { Avatar } from '@astryxdesign/core/Avatar';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Grid } from '@astryxdesign/core/Grid';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack } from '@astryxdesign/core/HStack';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';

import { loadMyStats } from '@/server/gangs/me-loader';

/**
 * สถิติของฉัน — **[WO-6.8 #41, hi-fi HH41]** — ตัวแสดงผลบาง ๆ, ตรรกะ/permission ทั้งหมดอยู่ที่ loadMyStats()
 *
 * แท็บ "ฉัน" ใน gang shell (domain/navigation/gang-menu.ts) ชี้มาที่หน้านี้แล้ว (ไม่ใช่ /profile)
 * ลิงก์ "ตั้งค่าบัญชี" ด้านล่างพาไปหน้าบัญชีแบบ global ที่ frontend ดูแลอยู่ — ไม่แตะ features/profile/* เลย
 */
export default async function MyStatsPage({ params }: { params: Promise<{ gangId: string }> }) {
  const { gangId } = await params;
  const { gangName, displayName, roleLabel, skillLabel, statsEnabled, stats } = await loadMyStats(gangId);

  return (
    <VStack as="main" gap={4} padding={4} className="mx-auto w-full max-w-2xl">
      <Card padding={5}><VStack gap={4}>
        <HStack gap={3} align="center">
          <Avatar name={displayName} size="lg" />
          <VStack gap={0} className="min-w-0">
            <Heading level={1}>{displayName}</Heading>
            <Text color="secondary" size="sm">
              {gangName}{skillLabel ? ` · มือ ${skillLabel}` : ''}
            </Text>
          </VStack>
        </HStack>

        {!statsEnabled ? (
          <Banner status="info" title="ก๊วนนี้ปิดสถิติไว้" description="แอดมินเปิดได้ในหน้าตั้งค่าก๊วน" />
        ) : !stats ? (
          <Banner status="info" title="ยังไม่มีข้อมูลสถิติ" description="ระบบคำนวณให้ทุกคืน" />
        ) : (
          <Grid columns={{ minWidth: 100, max: 4 }} gap={3}>
            <Card padding={3}><VStack gap={1}><Text color="secondary" size="sm">นัดที่มา</Text><Text size="lg" weight="semibold" hasTabularNumbers>{stats.attendedCount}</Text></VStack></Card>
            <Card padding={3}><VStack gap={1}><Text color="secondary" size="sm">เกม</Text><Text size="lg" weight="semibold" hasTabularNumbers>{stats.gamesCount}</Text></VStack></Card>
            <Card padding={3}><VStack gap={1}><Text color="secondary" size="sm">ลูก</Text><Text size="lg" weight="semibold" hasTabularNumbers>{stats.shuttlesUsed}</Text></VStack></Card>
            <Card padding={3}><VStack gap={1}><Text color="secondary" size="sm">จ่ายรวม</Text><Text size="lg" weight="semibold" hasTabularNumbers>฿{stats.totalPaid}</Text></VStack></Card>
          </Grid>
        )}
      </VStack></Card>

      <Card padding={4}>
        <VStack gap={2}>
          <Button variant="ghost" label={`ก๊วนของฉัน · ${roleLabel}`} href="/gangs" />
          <Button variant="ghost" label="ตั้งค่าบัญชี" href="/profile" />
        </VStack>
      </Card>

      <Text type="supporting" size="sm">
        hi-fi HH41 มี &quot;มาเล่น 12 สัปดาห์ล่าสุด&quot;, &quot;คู่หูที่เล่นด้วยบ่อย&quot; และเลข &quot;อันดับ&quot; ข้างระดับฝีมือ
        — ทั้งหมดต้องมี rollup/คอลัมน์ใหม่ที่ยังไม่มี จึงยังไม่แสดงที่นี่ (ไม่ใช่การ์ด/ตัวเลขหลอก)
      </Text>
    </VStack>
  );
}
