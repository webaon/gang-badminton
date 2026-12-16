import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { GangRole } from '@/domain/permissions/types';

/**
 * [WO-6.8 #39a follow-up, planner review on a6acd1d] regression for both the
 * "no rollup yet" zero-fill AND the keyset-pagination fix: a single-shot
 * `.select()` on member_statistics/gang_members is capped by PostgREST at
 * 1000 rows by default — this mock actually PAGES (honors `.limit()` +
 * `.gt(cursor)`), so a test with >1000 rows is RED against the pre-paging
 * code (which never called `.limit()`/`.gt()` and would have silently
 * returned only the mock's single unsliced page) and GREEN against the
 * paged loader. Cursor = `gang_member_id` for stats, `id` for members —
 * both ascending, matching server/gangs/stats-loader.ts exactly.
 */
const PAGE_SIZE = 500;

const h = vi.hoisted(() => ({
  role: 'owner' as GangRole | null,
  gangVisible: true,
  features: { statistics: true } as Record<string, boolean>,
  statsRows: [] as { gang_member_id: string; attended_count: number; games_count: number; shuttles_used: string; total_paid: string; attendance_rate: string; computed_at: string; gang_members: { user_id: string; profiles: { display_name: string }; gang_skill_levels: null } }[],
  memberRows: [] as { id: string; user_id: string; profiles: { display_name: string }; gang_skill_levels: null }[],
  failTable: '' as '' | 'gangs' | 'membership' | 'stats' | 'members',
  calls: [] as { table: string; op: string; args: unknown[] }[],
  requireUser: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  notFound: () => { throw new Error('NOT_FOUND'); },
  redirect: (to: string) => { throw new Error(`REDIRECT:${to}`); },
}));
vi.mock('@/lib/supabase/auth', () => ({
  requireUser: (...args: unknown[]) => { h.requireUser(...args); return { id: 'actor' }; },
}));
vi.mock('@/lib/supabase/server', () => ({
  supabaseServer: () => ({
    from(table: string) {
      const record = (op: string, args: unknown[]) => { h.calls.push({ table, op, args }); return builder; };
      let selectArg = '';
      let localEqUserId = false;
      let gtCursor: string | null = null;
      let limitN: number | null = null;
      const builder = {
        select: (...args: unknown[]) => { selectArg = String(args[0] ?? ''); return record('select', args); },
        eq: (...args: unknown[]) => { if (args[0] === 'user_id') localEqUserId = true; return record('eq', args); },
        is: (...args: unknown[]) => record('is', args),
        order: (...args: unknown[]) => record('order', args),
        gt: (...args: unknown[]) => { gtCursor = String(args[1]); return record('gt', args); },
        limit: (n: number) => { limitN = n; return record('limit', [n]); },
        maybeSingle: () => {
          if (table === 'gangs') {
            if (h.failTable === 'gangs') return Promise.resolve({ data: null, error: new Error('gangs read failed') });
            return Promise.resolve({
              data: h.gangVisible ? { id: 'gang', name: 'ก๊วนทดสอบ', features: h.features } : null,
              error: null,
            });
          }
          if (h.failTable === 'membership') return Promise.resolve({ data: null, error: new Error('membership read failed') });
          return Promise.resolve({ data: h.role ? { role: h.role } : null, error: null });
        },
        then: (resolve: (v: { data: unknown; error: unknown }) => unknown) => {
          if (table === 'member_statistics') {
            if (h.failTable === 'stats') return Promise.resolve({ data: null, error: new Error('stats read failed') }).then(resolve);
            const sorted = [...h.statsRows].sort((a, b) => a.gang_member_id.localeCompare(b.gang_member_id));
            const afterCursor = gtCursor ? sorted.filter((r) => r.gang_member_id > gtCursor!) : sorted;
            const page = limitN != null ? afterCursor.slice(0, limitN) : afterCursor;
            return Promise.resolve({ data: page, error: null }).then(resolve);
          }
          if (table === 'gang_members' && selectArg.includes('profiles!gang_members_user_id_fkey')) {
            if (h.failTable === 'members') return Promise.resolve({ data: null, error: new Error('members read failed') }).then(resolve);
            let pool = localEqUserId ? h.memberRows.filter((m) => m.user_id === 'actor') : h.memberRows;
            pool = [...pool].sort((a, b) => a.id.localeCompare(b.id));
            const afterCursor = gtCursor ? pool.filter((m) => m.id > gtCursor!) : pool;
            const page = limitN != null ? afterCursor.slice(0, limitN) : afterCursor;
            return Promise.resolve({ data: page, error: null }).then(resolve);
          }
          return Promise.resolve({ data: [], error: null }).then(resolve);
        },
      };
      return builder;
    },
  }),
}));

import { loadGangStats } from '@/server/gangs/stats-loader';

function member(id: string, userId = `u-${id}`) {
  return { id, user_id: userId, profiles: { display_name: `สมาชิก ${id}` }, gang_skill_levels: null };
}
function stat(memberId: string, userId: string, attended = 5) {
  return {
    gang_member_id: memberId, attended_count: attended, games_count: attended * 2, shuttles_used: '3', total_paid: '0',
    attendance_rate: '0.8', computed_at: '2026-01-01',
    gang_members: { user_id: userId, profiles: { display_name: `สมาชิก ${memberId}` }, gang_skill_levels: null },
  };
}
function padded(i: number) { return String(i).padStart(5, '0'); }

beforeEach(() => {
  h.role = 'owner'; h.gangVisible = true; h.features = { statistics: true }; h.statsRows = []; h.memberRows = []; h.failTable = ''; h.calls = [];
  h.requireUser.mockClear();
});

describe('WO-6.8 #39a loadGangStats — no-rollup zero row + scope + fail-loud', () => {
  it.each(['owner', 'admin'] as const)('%s with zero member_statistics rows sees every active member zero-filled (HF-2 regression)', async (role) => {
    h.role = role;
    h.memberRows = [member('m-owner', 'actor'), member('m-other', 'other')];
    const result = await loadGangStats('gang');
    expect(result.canSeeAll).toBe(true);
    expect(result.rows.map((r) => r.id).sort()).toEqual(['m-other', 'm-owner']);
    expect(result.rows.every((r) => r.attendedCount === 0 && r.gamesCount === 0 && r.shuttlesUsed === 0 && r.attendanceRate === 0)).toBe(true);
    const self = result.rows.find((r) => r.id === 'm-owner');
    expect(self).toMatchObject({ name: 'สมาชิก m-owner', isSelf: true });
  });

  it('rollup values win over the zero default when a stats row exists for that member', async () => {
    h.memberRows = [member('m-owner', 'actor')];
    h.statsRows = [stat('m-owner', 'actor', 5)];
    const result = await loadGangStats('gang');
    expect(result.rows[0]).toMatchObject({ attendedCount: 5, gamesCount: 10, shuttlesUsed: 3, attendanceRate: 0.8 });
    expect(result.computedAt).toBe('2026-01-01');
  });

  it('non-admin member never receives other members in rows, even unrendered (scope)', async () => {
    h.role = 'member';
    h.memberRows = [member('m-owner', 'actor'), member('m-other', 'other')];
    const result = await loadGangStats('gang');
    expect(result.canSeeAll).toBe(false);
    expect(result.rows).toHaveLength(1);
    expect(result.rows[0].id).toBe('m-owner');
    expect(result.rows.some((r) => r.id === 'm-other')).toBe(false);
    // scope is enforced in the query itself (eq user_id), not filtered after fetch
    expect(h.calls.some((c) => c.table === 'gang_members' && c.op === 'eq' && c.args[0] === 'user_id' && c.args[1] === 'actor')).toBe(true);
  });

  it.each(['membership', 'stats', 'members'] as const)('fails loud on %s query error instead of rendering empty', async (which) => {
    h.failTable = which;
    await expect(loadGangStats('gang')).rejects.toThrow(`${which} read failed`);
  });

  it('outsider with no membership row is redirected before any stats/member read', async () => {
    h.role = null;
    await expect(loadGangStats('gang')).rejects.toThrow('REDIRECT:/gangs/gang/sessions');
    expect(h.calls.some((c) => c.table === 'member_statistics')).toBe(false);
  });

  it('features.statistics OFF redirects before reading member_statistics or the active-member list (flag OFF reads no dataset)', async () => {
    h.features = {};
    h.memberRows = [member('m-owner', 'actor')];
    await expect(loadGangStats('gang')).rejects.toThrow('REDIRECT:/gangs/gang/sessions');
    expect(h.calls.some((c) => c.table === 'member_statistics')).toBe(false);
    expect(h.calls.some((c) => c.table === 'gang_members' && c.op === 'select' && String(c.args[0]).includes('profiles!gang_members_user_id_fkey'))).toBe(false);
  });

  describe('keyset pagination beyond PostgREST\'s 1000-row single-shot cap', () => {
    it('admin with 1200 active members gets all 1200, not just one 500-row page (RED on unpaged code)', async () => {
      h.role = 'admin';
      h.memberRows = Array.from({ length: 1200 }, (_, i) => member(`m-${padded(i)}`));
      const result = await loadGangStats('gang');
      expect(result.rows).toHaveLength(1200);
      expect(new Set(result.rows.map((r) => r.id)).size).toBe(1200); // no duplicate/skipped ids across page boundaries
      const limitCalls = h.calls.filter((c) => c.table === 'gang_members' && c.op === 'limit');
      expect(limitCalls.every((c) => (c.args[0] as number) <= PAGE_SIZE)).toBe(true);
      const pagesIssued = h.calls.filter((c) => c.table === 'gang_members' && c.op === 'select' && String(c.args[0]).includes('profiles!')).length;
      expect(pagesIssued).toBeGreaterThanOrEqual(3); // 500 + 500 + 200
    });

    it('a rollup row placed exactly at the old 1000-row cap boundary is still found, not read as 0', async () => {
      h.role = 'admin';
      h.memberRows = Array.from({ length: 1200 }, (_, i) => member(`m-${padded(i)}`));
      // member #1000 (0-indexed 999) sits right where a single unpaged 1000-row
      // fetch would have cut off — give it a real rollup row to prove paging
      // actually reaches past that boundary instead of silently truncating.
      const boundaryId = `m-${padded(999)}`;
      h.statsRows = [stat(boundaryId, `u-${boundaryId}`, 42)];
      const result = await loadGangStats('gang');
      const boundaryRow = result.rows.find((r) => r.id === boundaryId);
      expect(boundaryRow).toBeDefined();
      expect(boundaryRow).toMatchObject({ attendedCount: 42, gamesCount: 84 });
    });

    it('1200 member_statistics rows (admin) are all merged in, not capped at one page', async () => {
      h.role = 'admin';
      h.memberRows = Array.from({ length: 1200 }, (_, i) => member(`m-${padded(i)}`));
      h.statsRows = Array.from({ length: 1200 }, (_, i) => stat(`m-${padded(i)}`, `u-m-${padded(i)}`, i));
      const result = await loadGangStats('gang');
      expect(result.rows).toHaveLength(1200);
      expect(result.rows.find((r) => r.id === 'm-01199')?.attendedCount).toBe(1199);
      const limitCalls = h.calls.filter((c) => c.table === 'member_statistics' && c.op === 'limit');
      expect(limitCalls.every((c) => (c.args[0] as number) <= PAGE_SIZE)).toBe(true);
    });

    it('does not truncate rows by any max-rows cutoff beyond paging through everything', async () => {
      h.role = 'admin';
      h.memberRows = Array.from({ length: 50 }, (_, i) => member(`m-${padded(i)}`));
      const result = await loadGangStats('gang');
      expect(result.rows).toHaveLength(50); // small set, still all returned — no artificial cap
    });
  });
});
