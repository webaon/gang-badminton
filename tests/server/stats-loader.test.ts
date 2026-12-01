import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { GangRole } from '@/domain/permissions/types';

/**
 * [WO-6.8 #39a follow-up, planner] regression for the "no rollup yet" fix:
 * an owner with zero computed member_statistics rows must still get a
 * zero-filled row (no silent empty table — table-pages.spec.ts HF-2), while
 * the self-only visibility scope for non-admins and fail-loud query errors
 * stay intact. Dedicated mock (not the shared gang-settings-loaders one)
 * because this loader queries `gang_members` twice for different purposes
 * (role lookup vs. active-member list) — distinguished here by the select
 * string, matching the exact call shape of server/gangs/stats-loader.ts.
 */
const h = vi.hoisted(() => ({
  role: 'owner' as GangRole | null,
  gangVisible: true,
  statsRows: [] as Record<string, unknown>[],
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
      const builder = {
        select: (...args: unknown[]) => { selectArg = String(args[0] ?? ''); return record('select', args); },
        eq: (...args: unknown[]) => { if (args[0] === 'user_id') localEqUserId = true; return record('eq', args); },
        is: (...args: unknown[]) => record('is', args),
        order: (...args: unknown[]) => record('order', args),
        maybeSingle: () => {
          if (table === 'gangs') {
            if (h.failTable === 'gangs') return Promise.resolve({ data: null, error: new Error('gangs read failed') });
            return Promise.resolve({
              data: h.gangVisible ? { id: 'gang', name: 'ก๊วนทดสอบ', features: { statistics: true } } : null,
              error: null,
            });
          }
          // gang_members role-lookup query (select('role'))
          if (h.failTable === 'membership') return Promise.resolve({ data: null, error: new Error('membership read failed') });
          return Promise.resolve({ data: h.role ? { role: h.role } : null, error: null });
        },
        then: (resolve: (v: { data: unknown; error: unknown }) => unknown) => {
          if (table === 'member_statistics') {
            if (h.failTable === 'stats') return Promise.resolve({ data: null, error: new Error('stats read failed') }).then(resolve);
            return Promise.resolve({ data: h.statsRows, error: null }).then(resolve);
          }
          // gang_members active-member-list query (select('id, user_id, profiles!...'))
          if (table === 'gang_members' && selectArg.includes('profiles!gang_members_user_id_fkey')) {
            if (h.failTable === 'members') return Promise.resolve({ data: null, error: new Error('members read failed') }).then(resolve);
            const all = [
              { id: 'm-owner', user_id: 'actor', profiles: { display_name: 'เจ้าของก๊วน' }, gang_skill_levels: null },
              { id: 'm-other', user_id: 'other', profiles: { display_name: 'สมาชิกอื่น' }, gang_skill_levels: null },
            ];
            return Promise.resolve({ data: localEqUserId ? all.filter(m => m.user_id === 'actor') : all, error: null }).then(resolve);
          }
          return Promise.resolve({ data: [], error: null }).then(resolve);
        },
      };
      return builder;
    },
  }),
}));

import { loadGangStats } from '@/server/gangs/stats-loader';

beforeEach(() => {
  h.role = 'owner'; h.gangVisible = true; h.statsRows = []; h.failTable = ''; h.calls = [];
  h.requireUser.mockClear();
});

describe('WO-6.8 #39a loadGangStats — no-rollup zero row + scope + fail-loud', () => {
  it.each(['owner', 'admin'] as const)('%s with zero member_statistics rows sees every active member zero-filled (HF-2 regression)', async (role) => {
    h.role = role;
    h.statsRows = [];
    const result = await loadGangStats('gang');
    expect(result.canSeeAll).toBe(true);
    expect(result.rows.map(r => r.id).sort()).toEqual(['m-other', 'm-owner']);
    expect(result.rows.every(r => r.attendedCount === 0 && r.gamesCount === 0 && r.shuttlesUsed === 0 && r.attendanceRate === 0)).toBe(true);
    const self = result.rows.find(r => r.id === 'm-owner');
    expect(self).toMatchObject({ name: 'เจ้าของก๊วน', isSelf: true });
  });

  it('rollup values win over the zero default when a stats row exists for that member', async () => {
    h.statsRows = [{
      gang_member_id: 'm-owner', attended_count: 5, games_count: 12, shuttles_used: '3', total_paid: '0',
      attendance_rate: '0.8', computed_at: '2026-01-01',
      gang_members: { user_id: 'actor', profiles: { display_name: 'เจ้าของก๊วน' }, gang_skill_levels: null },
    }];
    const result = await loadGangStats('gang');
    expect(result.rows[0]).toMatchObject({ attendedCount: 5, gamesCount: 12, shuttlesUsed: 3, attendanceRate: 0.8 });
    expect(result.computedAt).toBe('2026-01-01');
  });

  it('non-admin member never receives other members in rows, even unrendered (scope)', async () => {
    h.role = 'member';
    const result = await loadGangStats('gang');
    expect(result.canSeeAll).toBe(false);
    expect(result.rows).toHaveLength(1);
    expect(result.rows[0].id).toBe('m-owner');
    expect(result.rows.some(r => r.id === 'm-other')).toBe(false);
  });

  it('does not truncate rows by any max-rows cutoff for an admin with many active members', async () => {
    h.role = 'admin';
    const result = await loadGangStats('gang');
    expect(result.rows).toHaveLength(2); // full active-member set from the mock, nothing dropped
  });

  it.each(['membership', 'stats', 'members'] as const)('fails loud on %s query error instead of rendering empty', async (which) => {
    h.failTable = which;
    await expect(loadGangStats('gang')).rejects.toThrow(`${which} read failed`);
  });

  it('outsider with no membership row is redirected before any stats/member read', async () => {
    h.role = null;
    await expect(loadGangStats('gang')).rejects.toThrow('REDIRECT:/gangs/gang/sessions');
    expect(h.calls.some(c => c.table === 'member_statistics')).toBe(false);
  });
});
