'use client';

import { useState } from 'react';
import { Avatar } from '@astryxdesign/core/Avatar';
import { Badge } from '@astryxdesign/core/Badge';
import { Card } from '@astryxdesign/core/Card';
import { Grid } from '@astryxdesign/core/Grid';
import { HStack } from '@astryxdesign/core/HStack';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';

export type RankingRow = {
  id: string;
  name: string;
  skillLabel: string | null;
  attendedCount: number;
  gamesCount: number;
  shuttlesUsed: number;
  attendanceRate: number;
  isSelf: boolean;
};

type MetricKey = 'attendance' | 'games' | 'shuttles';

/** hi-fi H39a เหลือ 3 แถบ — ตัด "จ่ายตรงเวลา" ตามคำตัดสิน ★ก (ยังไม่มี metric ใน member_statistics) */
const METRICS: { key: MetricKey; label: string }[] = [
  { key: 'attendance', label: 'มาบ่อย' },
  { key: 'games', label: 'เกมเยอะ' },
  { key: 'shuttles', label: 'ลูกเยอะ' },
];

function metricValue(row: RankingRow, metric: MetricKey): number {
  if (metric === 'attendance') return row.attendanceRate;
  if (metric === 'games') return row.gamesCount;
  return row.shuttlesUsed;
}

function metricText(row: RankingRow, metric: MetricKey): string {
  if (metric === 'attendance') return `${row.attendanceRate}%`;
  if (metric === 'games') return `${row.gamesCount} เกม`;
  return `${row.shuttlesUsed} ลูก`;
}

function RankRow({ rank, row, metric }: { rank: number; row: RankingRow; metric: MetricKey }) {
  return (
    <HStack role="group" aria-label={row.name} gap={3} align="center" justify="between" wrap="wrap">
      <HStack gap={3} align="center" className="min-w-0">
        <Text color="secondary" hasTabularNumbers className="w-5 shrink-0 text-right">{rank}</Text>
        <Avatar name={row.name} size="sm" />
        <VStack gap={0} className="min-w-0">
          <HStack gap={2} align="center">
            <Text weight="semibold" className="truncate">{row.isSelf ? `${row.name} (คุณ)` : row.name}</Text>
            {row.skillLabel ? <Badge variant="neutral" label={row.skillLabel} /> : null}
          </HStack>
          <Text color="secondary" size="sm">
            {row.attendedCount} ครั้ง · {row.gamesCount} เกม · {row.shuttlesUsed} ลูก
          </Text>
        </VStack>
      </HStack>
      <Text hasTabularNumbers weight="semibold" size="lg">{metricText(row, metric)}</Text>
    </HStack>
  );
}

/**
 * อันดับการมีส่วนร่วม — **[WO-6.8, #39a, hi-fi H39a]**
 *
 * 🔴 แถว `rows` มาจาก query ที่ RLS กรองมาแล้ว (0031) — สมาชิกทั่วไปได้แค่แถวตัวเอง
 *    แอดมิน/โอเนอร์ (`statistics.view.all`) ได้ทั้งก๊วน หน้านี้ "เรนเดอร์ตามที่ได้มา" เท่านั้น
 *    ไม่มี toggle/คำขอข้อมูลเพิ่มจากฝั่ง client — การมองเห็นข้ามคนเป็นเรื่อง RLS ตัดสิน
 *
 * ⚠️ hi-fi H39a ยังมี segment "ฝีมือ (Elo)" — **ไม่ทำที่นี่**: ไม่มีคอลัมน์ Elo/เดลต้ารายสัปดาห์
 *    ใน `member_statistics` และไม่มีสูตรจัดอันดับให้เลือกเลย (ของ HH50 เป็นหน้าตั้งค่าคนละหน้า
 *    ที่ยังไม่มี backend) — รายงาน gap นี้แยกไว้ ไม่ทำปุ่มหลอก
 */
export function RankingPanel({ rows, canSeeAll }: { rows: RankingRow[]; canSeeAll: boolean }) {
  const [metric, setMetric] = useState<MetricKey>('attendance');

  if (rows.length === 0) return null;

  // สมาชิกทั่วไป: RLS ให้แค่แถวตัวเอง ⇒ ไม่มีข้อมูลพอจะทำ Podium/ranking จริง
  // แสดงสถิติส่วนตัวตรงไปตรงมา ไม่ปลอมเป็น "อันดับ 1 ของ 1 คน"
  if (!canSeeAll) {
    const self = rows[0];
    return (
      <Grid columns={{ minWidth: 150, max: 4 }} gap={3}>
        <Card padding={4}><VStack gap={1}><Text color="secondary" size="sm">มาเล่น</Text><Text size="xl" weight="semibold" hasTabularNumbers>{self.attendedCount} ครั้ง</Text><Text color="secondary" size="sm">{self.attendanceRate}%</Text></VStack></Card>
        <Card padding={4}><VStack gap={1}><Text color="secondary" size="sm">เกม</Text><Text size="xl" weight="semibold" hasTabularNumbers>{self.gamesCount} เกม</Text></VStack></Card>
        <Card padding={4}><VStack gap={1}><Text color="secondary" size="sm">ลูกที่ใช้</Text><Text size="xl" weight="semibold" hasTabularNumbers>{self.shuttlesUsed} ลูก</Text></VStack></Card>
      </Grid>
    );
  }

  const sorted = [...rows].sort((a, b) => metricValue(b, metric) - metricValue(a, metric));
  const podium = sorted.slice(0, 3);
  const rest = sorted.slice(3);

  return (
    <VStack gap={4}>
      <SegmentedControl label="จัดอันดับตาม" size="lg" layout="fill" value={metric} onChange={(v) => setMetric(v as MetricKey)}>
        {METRICS.map((m) => <SegmentedControlItem key={m.key} value={m.key} label={m.label} />)}
      </SegmentedControl>

      {podium.length > 0 ? (
        <Grid columns={{ minWidth: 100, max: 3 }} gap={3}>
          {podium.map((row, i) => (
            <Card key={row.id} padding={4} variant={i === 0 ? 'muted' : undefined}>
              <VStack gap={2} align="center">
                <Avatar name={row.name} size={i === 0 ? 'lg' : 'md'} />
                <Text weight="semibold" className="truncate">{row.isSelf ? `${row.name} (คุณ)` : row.name}</Text>
                <Text hasTabularNumbers weight="semibold" size="xl">{metricText(row, metric)}</Text>
              </VStack>
            </Card>
          ))}
        </Grid>
      ) : null}

      {rest.length > 0 ? (
        <Card padding={4}><VStack gap={3}>
          {rest.map((row, i) => <RankRow key={row.id} rank={i + 4} row={row} metric={metric} />)}
        </VStack></Card>
      ) : null}
    </VStack>
  );
}
