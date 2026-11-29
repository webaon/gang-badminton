import 'server-only';

import { notFound } from 'next/navigation';
import { requireUser } from '@/lib/supabase/auth';
import { supabaseServer } from '@/lib/supabase/server';
import { can } from '@/domain/permissions/can';
import type { GangFeatures, GangRole } from '@/domain/permissions/types';
import { moneyFromDb } from '@/lib/supabase/money';

/**
 * สถิติของฉัน — **[WO-6.8 #41, hi-fi HH41 — เฉพาะส่วนที่มีข้อมูลรองรับ]**
 *
 * 🔴 baseline §ตาราง: `member_statistics` เป็น **แหล่งเดียวสำหรับการแสดงผล** — query เดิมจาก
 *    WO-3.C (เฉพาะแถวของตัวเอง, RLS 0031 อนุญาตทุกสมาชิกให้เห็นแถวตัวเองเสมอ)
 *
 * ⚠️ ตัดออกจาก hi-fi HH41 โดยเจตนา (ไม่ได้ทำปุ่ม/การ์ดหลอก):
 *   - "มาเล่น 12 สัปดาห์ล่าสุด" (ต้องมี rollup per-week ที่ยังไม่มี — BACKLOG #41 ★ก)
 *   - "คู่หูที่เล่นด้วยบ่อย" (ต้องมี rollup per-pair ที่ยังไม่มี — BACKLOG #41 ★ก)
 *   - "อันดับ N" ข้าง skill level — ไม่มีคอลัมน์/RPC คำนวณอันดับของตัวเองใน member_statistics
 *     เลย (ไม่ใช่ gap ที่เคย track มาก่อน — รายงานแยกต่างหาก ไม่เดาเลขขึ้นมาเอง)
 *
 * "จ่ายรวม" คือ `total_paid` ของตัวเอง ผ่าน `moneyFromDb()` (format string เท่านั้น ไม่มี
 * การคำนวณใน UI) — ตามที่ planner สั่งย้ายมาจากหน้าอันดับ (#39a) ตามกฎ CLAUDE.md
 */
export async function loadMyStats(gangId: string) {
  const user = await requireUser(`/gangs/${gangId}/me`);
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
    .select('id, role, profiles!gang_members_user_id_fkey!inner(display_name), gang_skill_levels(label)')
    .eq('gang_id', gangId)
    .eq('user_id', user.id)
    .is('deleted_at', null)
    .maybeSingle();

  if (!membership) notFound();

  type Membership = { id: string; role: GangRole; profiles: { display_name: string }; gang_skill_levels: { label: string } | null };
  const m = membership as unknown as Membership;
  const role = m.role;
  const features = (gang.features ?? {}) as Partial<GangFeatures>;
  const roleLabel = role === 'owner' ? 'เจ้าของก๊วน' : role === 'admin' ? 'แอดมิน' : 'สมาชิก';
  const skillLabel = m.gang_skill_levels?.label ?? null;

  // 🔴 ปิด features.statistics = เข้าไม่ได้จริง ไม่ใช่แค่ซ่อนลิงก์ (CLAUDE.md §3)
  const statsEnabled = can({ role, features }, 'statistics.view');

  const { data: stats } = statsEnabled
    ? await supabase
      .from('member_statistics')
      .select('attended_count, games_count, shuttles_used, total_paid')
      .eq('gang_id', gangId)
      .eq('gang_member_id', m.id)
      .maybeSingle()
    : { data: null };

  return {
    gangId,
    gangName: gang.name as string,
    displayName: m.profiles.display_name,
    roleLabel,
    skillLabel,
    statsEnabled,
    stats: stats ? {
      attendedCount: stats.attended_count as number,
      gamesCount: stats.games_count as number,
      shuttlesUsed: Number(stats.shuttles_used),
      totalPaid: moneyFromDb(stats.total_paid),
    } : null,
  };
}
