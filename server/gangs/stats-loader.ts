import 'server-only';

import { notFound, redirect } from 'next/navigation';
import { requireUser } from '@/lib/supabase/auth';
import { supabaseServer } from '@/lib/supabase/server';
import { can } from '@/domain/permissions/can';
import type { GangFeatures, GangRole } from '@/domain/permissions/types';
import type { RankingRow } from '@/features/stats/RankingPanel';

/**
 * สถิติ/อันดับ — **[WO-3.C, reskin WO-6.8 #39a hi-fi H39a]**
 *
 * 🔴 baseline §ตาราง: `member_statistics` เป็น **แหล่งเดียวสำหรับการแสดงผล**
 *    ⇒ ไม่มี query นับสดเลย · ❌ ห้าม fallback ไปนับเองเมื่อ rollup ยังไม่มา
 *
 * 🔴 ใครเห็นอะไร **RLS เป็นคนตัดสิน** (0031): สมาชิกเห็นแถวของตัวเอง แอดมินเห็นทั้งก๊วน —
 *    query เดิมไม่เปลี่ยนเลยจาก WO-3.C แค่ย้ายมาไว้ loader (ตามแบบ WO-6.6a members/settings-loader)
 *    เพื่อให้ gate อยู่ในสโคปที่ tests/security/permission-context-coverage.test.ts ตรวจเจอ
 */
export async function loadGangStats(gangId: string) {
  const user = await requireUser(`/gangs/${gangId}/stats`);
  const supabase = await supabaseServer();

  const { data: gang } = await supabase
    .from('gangs')
    .select('id, name, features')
    .eq('id', gangId)
    .is('deleted_at', null)
    .maybeSingle();

  if (!gang) notFound();

  const { data: membership } = await supabase
    .from('gang_members')
    .select('role')
    .eq('gang_id', gangId)
    .eq('user_id', user.id)
    .is('deleted_at', null)
    .maybeSingle();

  const role = (membership?.role as GangRole | undefined) ?? null;
  const features = (gang.features ?? {}) as Partial<GangFeatures>;

  // 🔴 ปิด features.statistics = เข้าไม่ได้จริง ไม่ใช่แค่ซ่อนลิงก์ (CLAUDE.md §3)
  if (!can({ role, features }, 'statistics.view')) {
    redirect(`/gangs/${gangId}/sessions`);
  }

  const { data: stats } = await supabase
    .from('member_statistics')
    .select(
      'gang_member_id, attended_count, games_count, shuttles_used, total_paid, attendance_rate, computed_at, gang_members!inner(user_id, profiles!gang_members_user_id_fkey!inner(display_name), gang_skill_levels(label))',
    )
    .eq('gang_id', gangId)
    .order('attended_count', { ascending: false });

  type Row = {
    gang_member_id: string;
    attended_count: number;
    games_count: number;
    shuttles_used: string | number;
    total_paid: string | number;
    attendance_rate: string | number;
    computed_at: string;
    gang_members: { user_id: string; profiles: { display_name: string }; gang_skill_levels: { label: string } | null };
  };

  const dbRows = (stats ?? []) as unknown as Row[];
  const computedAt = dbRows[0]?.computed_at ?? null;
  const canSeeAll = can({ role }, 'statistics.view.all');

  const rows: RankingRow[] = dbRows.map((r) => ({
    id: r.gang_member_id,
    name: r.gang_members.profiles.display_name,
    skillLabel: r.gang_members.gang_skill_levels?.label ?? null,
    attendedCount: r.attended_count,
    gamesCount: r.games_count,
    shuttlesUsed: Number(r.shuttles_used),
    attendanceRate: Number(r.attendance_rate),
    isSelf: r.gang_members.user_id === user.id,
  }));

  return { gangId, gangName: gang.name as string, computedAt, canSeeAll, rows };
}
