import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const button = readFileSync('features/reports/ExportCsvButton.tsx', 'utf8');
const page = readFileSync('features/reports/ReportsPage.tsx', 'utf8');

describe('WO-6.8 #38 finance report CSV export', () => {
  it('wires the real exportFinanceReportCsv() server action, no new query/RPC', () => {
    expect(button).toContain("from '@/server/actions/finance-report'");
    expect(button).toContain('exportFinanceReportCsv(gangId, { from, to })');
  });
  it('does not touch the CSV content — no money math, just Blob + download', () => {
    expect(button).not.toMatch(/parseFloat\(|toFixed\(|Number\(|\.reduce\(|toSatang|fromSatang|calculateFinanceReport/);
    expect(button).toContain('new Blob([result.data.csv]');
    expect(button).toContain('result.data.filename');
  });
  it('is wired into ReportsPage with the same loader-provided range (no client-side date math)', () => {
    expect(page).toContain('<ExportCsvButton gangId={gangId} from={data.range.from} to={data.range.to} />');
  });
  it('bans "กำไร" anywhere on the page — CLAUDE.md forbids it even in explanatory prose', () => {
    // hi-fi h-gh.jsx:65 labels this KPI "กำไร" — CLAUDE.md says never show that word at
    // all (not just as a Row label), so the page text is rewritten to avoid it entirely.
    expect(page).not.toContain('กำไร');
    expect(page).toContain('เงินสดสุทธิ');
    expect(button).not.toContain('กำไร');
  });
});
