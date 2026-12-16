import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const read = (path: string) => readFileSync(path, 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, '');
it('routes HF33 independently of the slip queue', () => {
  expect(read('app/gangs/[gangId]/payments/outstanding/page.tsx')).toContain("from '@/features/payments/admin/OutstandingPage'");
});
it('shows both unavailable subranges without allocating the combined server balance', () => {
  const page = read('features/payments/admin/OutstandingPage.tsx');
  expect(page).toContain("['8–14 วัน', '15–30 วัน']");
  expect(page).toContain('ไม่มีข้อมูลแยกช่วง');
  expect(page).toContain('summary.aging[bucket].outstanding');
  expect(page).toContain("'8-30': '8–30 วัน'");
  expect(page).not.toMatch(/Number\(|parseFloat\(|toFixed\(|\.reduce\(|\.filter\(/);
});
