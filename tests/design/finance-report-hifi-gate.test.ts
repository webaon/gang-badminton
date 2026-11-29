import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const page = readFileSync('features/reports/ReportsPage.tsx', 'utf8');
const sessionBars = readFileSync('features/reports/SessionBars.tsx', 'utf8');

/**
 * WO-6.8 #38 reskin — structural fidelity to hi-fi HG38 (h-gh.jsx:59-89):
 * KPI strip (5 cards) first, then a 2-column area (left: income-vs-cost bar chart +
 * per-session table + cash-received table; right: other-income/expense + reconciliation
 * banner). The chart/table use financeReport().sessions[] (#38b, 7b409ff) — real
 * per-session headcount/courtCost/shuttleCost/charged/collected, courtCost/shuttleCost
 * null rendered as "-" (flat_rate/other plans with no separate split, not "0 THB").
 *
 * No per-session profit/net column: hi-fi's "profit" column there would require
 * client-side charged-minus-totalCost subtraction, which CLAUDE.md forbids — omitted
 * rather than computed in the UI (both raw figures are still visible side by side).
 *
 * SessionBars is its own 'use client' component (features/reports/SessionBars.tsx):
 * Astryx ProgressBar.formatValueLabel takes a callback, and a Server Component (which
 * ReportsPage is) cannot pass a function prop across the RSC boundary to a Client
 * Component — that crashed /reports in production (found via the full Playwright run).
 * ReportsPage only passes serializable sessions[] data across; the closure is built
 * client-side inside SessionBars.
 */
describe('WO-6.8 #38 hi-fi HG38 structural fidelity', () => {
  it('shows a 5-card KPI strip first, using only existing financeReport() fields', () => {
    expect(page).toMatch(/<Grid columns=\{\{ minWidth: 150, max: 5 \}\}/);
    for (const field of ['report.charged', 'report.expense', 'report.netCash', 'report.roundingSurplus', 'report.outstanding']) {
      expect(page).toContain(`amount={${field}}`);
    }
  });
  it('lays out a 2-column area (left span=2: chart+tables, right: entries+banner) like hi-fi', () => {
    expect(page).toContain('<Grid columns={3} gap={4}>');
    expect(page).toContain('<GridSpan columns={2}>');
  });
  it('renders the hi-fi "ยอดลงตัว" reconciliation banner from existing strings only, no new math', () => {
    expect(page).toContain('title="ยอดลงตัว"');
    expect(page).not.toMatch(/\.toFixed\(|\.reduce\(|toSatang|fromSatang/);
  });
  it('per-session table uses real sessions[] fields; null court/shuttle cost renders as a dash', () => {
    expect(page).toContain('data.sessions');
    expect(page).toContain("s.courtCost === null ? '-' : baht(s.courtCost)");
    expect(page).toContain("s.shuttleCost === null ? '-' : baht(s.shuttleCost)");
    expect(page).toContain("header: 'เก็บได้แล้ว (ถึงวันนี้)'");
  });
  it('SessionBars is a client component (RSC boundary safe) and only parses money to size the bar', () => {
    expect(sessionBars).toMatch(/^'use client';/);
    expect(sessionBars).toContain('function barScale(amount: string): number {');
    expect(sessionBars).toMatch(/formatValueLabel=\{\(\) => `รายรับ \$\{baht\(s\.charged\)\}`\}/);
    expect(sessionBars).toMatch(/formatValueLabel=\{\(\) => `ต้นทุนรวม \$\{baht\(s\.totalCost\)\}`\}/);
  });
  it('ReportsPage never passes a function prop to SessionBars — only the sessions[] data', () => {
    expect(page).toMatch(/<SessionBars sessions=\{data\.sessions\} \/>/);
    expect(page).not.toContain('formatValueLabel');
    expect(page).not.toContain('ProgressBar');
  });
  it('never computes a per-session profit/net by subtracting charged and totalCost in the UI', () => {
    expect(page).not.toMatch(/charged\s*-\s*.*totalCost|totalCost\s*-\s*.*charged/);
    expect(sessionBars).not.toMatch(/charged\s*-\s*.*totalCost|totalCost\s*-\s*.*charged/);
  });
});
