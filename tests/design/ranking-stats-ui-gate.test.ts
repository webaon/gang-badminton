import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (path: string) => readFileSync(path, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');

const loader = read('server/gangs/stats-loader.ts');
const page = read('features/stats/StatsPage.tsx');
const panel = read('features/stats/RankingPanel.tsx');
const route = read('app/gangs/[gangId]/stats/page.tsx');

/**
 * WO-6.8 #39a — hi-fi H39a reskin of the ranking/stats page.
 * Participation ranking (3 metric tabs) is real; the "จ่ายตรงเวลา" chip (★ก) and the
 * whole "ฝีมือ (Elo)" segment are intentionally NOT built — no backing data exists yet
 * (member_statistics has no pay-on-time or Elo/weekly-delta columns, and there is no
 * ranking-formula setting). Guard against ever faking either.
 */
describe('WO-6.8 #39a ranking page (hi-fi H39a) boundaries', () => {
  it('thin route delegates to the feature, which delegates all data+permission logic to the loader', () => {
    expect(route).toContain("from '@/features/stats/StatsPage'");
    expect(page).toContain('await loadGangStats(gangId)');
    expect(page).not.toMatch(/supabaseServer\(|\.from\(/);
  });
  it('the loader is the only place with can()/RLS-scoped queries — same WO-3.C query, no new table', () => {
    expect(loader).toContain("can({ role, features }, 'statistics.view')");
    // [HF-2 follow-up] features must be passed here too — statistics.view.all is FEATURE_GATED
    // on features.statistics same as statistics.view; omitting it made canSeeAll always false.
    expect(loader).toContain("can({ role, features }, 'statistics.view.all')");
    expect(loader).toContain("from('member_statistics')");
  });
  it('never fabricates the dropped "จ่ายตรงเวลา" metric as a real tab, nor builds the unbuilt Elo segment', () => {
    // Mentioning the cut in disclaimer copy (StatsPage's footer note) is fine and wanted —
    // only a real tab/chip label or an Elo rating field would be faking the feature.
    expect(panel).not.toMatch(/label="จ่ายตรงเวลา"|label='จ่ายตรงเวลา'/);
    for (const banned of ['Elo', 'elo_rating', 'weeklyDelta']) {
      expect(panel).not.toContain(banned);
      expect(page).not.toContain(banned);
    }
  });
  it('keeps ranking presentational — no money math, no raw HTML/inline style (Astryx only)', () => {
    for (const source of [page, panel]) {
      expect(source).not.toMatch(/domain\/billing|parseFloat\(|toSatang|fromSatang|style=\{|<div\b|<span\b/);
    }
  });
  it('branches the leaderboard vs self-only card purely on canSeeAll/rows — no client-side permission guessing', () => {
    expect(panel).toContain('canSeeAll');
    expect(panel).not.toMatch(/role\s*===/);
  });
  it('[HF-2 regression guard] the full leaderboard is always a real <table> (SimpleTable), even for a solo gang', () => {
    // Found via the full Playwright run: a podium-only layout has NO rows to show as a
    // table when canSeeAll but rows.length <= 3 (e.g. a lone owner) — table-pages.spec.ts's
    // HF-2 guard caught it. Every canSeeAll row must always land in a real SimpleTable, not
    // just the "rest beyond the podium" — podium stays a decorative extra, never the only UI.
    expect(panel).toContain("import { SimpleTable } from '@/components/ui/SimpleTable';");
    expect(panel).toMatch(/rows=\{sorted\.map\(/);
    expect(panel).not.toContain('<HStack role="group"');
  });
});
