'use client';

import { Card } from '@astryxdesign/core/Card';
import { Heading } from '@astryxdesign/core/Heading';
import { ProgressBar } from '@astryxdesign/core/ProgressBar';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';

import { baht } from '@/domain/sessions/close-view';
import type { FinanceSessionRow } from '@/server/actions/finance-report';

/** แปลง string เงินเป็นตัวเลขไว้ "วัดความยาวแท่ง" เท่านั้น (layout) — ไม่ใช่คำนวณเงินใหม่
 *  ตัวเลขที่แสดงเป็น text ยัง baht(amount) ของ server string เดิมเสมอ ไม่แตะเลขที่ parse มา */
function barScale(amount: string): number {
  const n = Number.parseFloat(amount);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

/**
 * hi-fi HG38 "รายรับ vs ต้นทุนต่อนัด" — 2 แท่งต่อนัด (รายรับ/ต้นทุนรวม) scale ร่วมกันทั้งชุด
 * [WO-6.8 #38, planner อนุมัติ] ใช้ sessions[] จาก financeReport() (#38b, 7b409ff) ตรงๆ
 *
 * 🔴 ต้องเป็น 'use client': Astryx `ProgressBar.formatValueLabel` รับ callback function —
 *    Server Component ส่ง function เป็น prop ข้าม RSC boundary ไม่ได้เลย (ไม่ใช่ Server Action)
 *    ⇒ ให้ ReportsPage (server) ส่งแค่ sessions[] (ข้อมูล ไม่ใช่ function) ข้ามมา แล้วสร้าง
 *    closure ที่นี่ฝั่ง client เอง — แก้บั๊ก production crash ที่ QA/Playwright full-suite เจอ
 */
export function SessionBars({ sessions }: { sessions: readonly FinanceSessionRow[] }) {
  const max = Math.max(1, ...sessions.flatMap((s) => [barScale(s.charged), barScale(s.totalCost)]));
  return (
    <Card padding={4}><VStack gap={3}>
      <Heading level={2}>รายรับ vs ต้นทุนต่อนัด</Heading>
      <Text type="supporting" size="sm">ต้นทุนรวม = ค่าสนาม + ค่าลูก (นัดที่ไม่ใช่โมเดลค่าสนาม+ค่าลูกจะไม่มีค่าแยก แต่ยังมีต้นทุนรวม)</Text>
      <VStack gap={4}>
        {sessions.map((s) => (
          <VStack key={s.sessionId} gap={1}>
            <Text weight="semibold" size="sm">{s.title}</Text>
            <ProgressBar value={barScale(s.charged)} max={max} label={`${s.title} รายรับ`} isLabelHidden
              hasValueLabel formatValueLabel={() => `รายรับ ${baht(s.charged)}`} variant="accent" />
            <ProgressBar value={barScale(s.totalCost)} max={max} label={`${s.title} ต้นทุนรวม`} isLabelHidden
              hasValueLabel formatValueLabel={() => `ต้นทุนรวม ${baht(s.totalCost)}`} variant="neutral" />
          </VStack>
        ))}
      </VStack>
    </VStack></Card>
  );
}
