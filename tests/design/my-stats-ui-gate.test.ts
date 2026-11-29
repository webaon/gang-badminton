import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (path: string) => readFileSync(path, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');

const loader = read('server/gangs/me-loader.ts');
const page = read('features/stats/MyStatsPage.tsx');
const route = read('app/gangs/[gangId]/me/page.tsx');

/**
 * WO-6.8 #41 — hi-fi HH41 "สถิติของฉัน" reskin, buildable slice only.
 * "มาเล่น 12 สัปดาห์ล่าสุด" + "คู่หูที่เล่นด้วยบ่อย" are BACKLOG'd (★ก, need new rollups).
 * The self-rank number next to skill level has no backing column/RPC — never faked.
 * "จ่ายรวม" (total_paid) is a server string via moneyFromDb(), no client math.
 */
describe('WO-6.8 #41 my-stats page (hi-fi HH41) boundaries', () => {
  it('thin route delegates to the feature, which delegates all data+permission logic to the loader', () => {
    expect(route).toContain("from '@/features/stats/MyStatsPage'");
    expect(page).toContain('await loadMyStats(gangId)');
    expect(page).not.toMatch(/supabaseServer\(|\.from\(/);
  });
  it('totalPaid is a server-formatted string only — no client-side money math', () => {
    expect(loader).toContain('moneyFromDb(stats.total_paid)');
    expect(page).not.toMatch(/parseFloat\(|toFixed\(|toSatang|fromSatang|domain\/billing/);
  });
  it('never builds the dropped 12-week chart, frequent-partners list, or a self-rank number as a real section', () => {
    // Mentioning the omission in the disclaimer footer (as `title="..."` prop values) is fine
    // and wanted — only a real Heading/section/field with these would be building the feature.
    for (const banned of ['<Heading level={2}>มาเล่น 12', '<Heading level={2}>คู่หูที่เล่นด้วยบ่อย', 'partnerGames', 'weeklyAttendance', 'selfRank']) {
      expect(page).not.toContain(banned);
    }
  });
  it('stays Astryx-only — no raw HTML/inline style', () => {
    expect(page).not.toMatch(/style=\{|<div\b|<span\b/);
  });
});
