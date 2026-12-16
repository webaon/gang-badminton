import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Heading } from '@astryxdesign/core/Heading';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';

import { loadGangStats } from '@/server/gangs/stats-loader';
import { RankingPanel } from './RankingPanel';

export default async function StatsPage({ params }: { params: Promise<{ gangId: string }> }) {
  const { gangId } = await params;
  const { gangName, computedAt, canSeeAll, rows } = await loadGangStats(gangId);

  return (
    <VStack as="main" gap={4} padding={4} className="mx-auto w-full max-w-4xl">
      <VStack gap={1}>
        <Heading level={1}>อันดับก๊วน · {gangName}</Heading>
        <Text color="secondary" size="sm">
          {computedAt ? `อัปเดตล่าสุด ${new Date(computedAt).toLocaleString('th-TH')}` : 'ยังไม่มีข้อมูลสถิติ'}
          {canSeeAll ? '' : ' · เห็นเฉพาะสถิติของตัวเอง'}
        </Text>
      </VStack>

      {rows.length === 0 ? (
        <Banner
          status="info"
          title="ยังไม่มีข้อมูลสถิติ"
          description="ระบบคำนวณให้ทุกคืน — หรือกด “คำนวณสถิติใหม่” ในหน้าตั้งค่าก๊วนเพื่อดูเลยตอนนี้"
        />
      ) : (
        <RankingPanel rows={rows} canSeeAll={canSeeAll} />
      )}

      <Text type="supporting" size="sm">
        “มาเล่น” คิดจากนัดที่ได้ที่ ไม่ใช่นัดทั้งหมดของก๊วน · ตัดแถบ “จ่ายตรงเวลา” ของ hi-fi ออกไว้ (ต้องเพิ่ม metric ใหม่ — BACKLOG #39a)
      </Text>
      <Button variant="ghost" label="สถิติของฉัน" href={`/gangs/${gangId}/me`} />
    </VStack>
  );
}
