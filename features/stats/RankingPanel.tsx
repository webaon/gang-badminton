'use client';

import { useState } from 'react';
import { Avatar } from '@astryxdesign/core/Avatar';
import { Card } from '@astryxdesign/core/Card';
import { Grid } from '@astryxdesign/core/Grid';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';

import { SimpleTable } from '@/components/ui/SimpleTable';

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

export function RankingPanel({ rows, canSeeAll }: { rows: RankingRow[]; canSeeAll: boolean }) {
  const [metric, setMetric] = useState<MetricKey>('attendance');

  if (rows.length === 0) return null;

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

  return (
    <VStack gap={4}>
      <SegmentedControl label="จัดอันดับตาม" size="lg" layout="fill" value={metric} onChange={(v) => setMetric(v as MetricKey)}>
        {METRICS.map((m) => <SegmentedControlItem key={m.key} value={m.key} label={m.label} />)}
      </SegmentedControl>

      {podium.length >= 3 ? (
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

      <Card padding={4}><VStack gap={3}>
        <SimpleTable
          columns={[
            { key: 'rank', header: '#', widthPx: 40, align: 'end' },
            { key: 'name', header: 'ชื่อ' },
            { key: 'detail', header: 'มาเล่น · เกม · ลูก' },
            { key: 'metric', header: METRICS.find((m) => m.key === metric)?.label ?? '', widthPx: 90, align: 'end' },
          ]}
          rows={sorted.map((row, i) => ({
            id: row.id,
            rank: String(i + 1),
            name: (row.isSelf ? `${row.name} (คุณ)` : row.name) + (row.skillLabel ? ` · มือ ${row.skillLabel}` : ''),
            detail: `${row.attendedCount} ครั้ง · ${row.gamesCount} เกม · ${row.shuttlesUsed} ลูก`,
            metric: metricText(row, metric),
          }))}
        />
      </VStack></Card>
    </VStack>
  );
}
