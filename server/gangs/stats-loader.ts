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
/** [WO-6.8 #39a follow-up, planner review on a6acd1d] PostgREST caps an unbounded
 *  `.select()` at 1000 rows by default — a single-shot query silently truncates a
 *  gang past that size instead of failing loud, and a rollup row that happened to
 *  sit past row 1000 would read as "no stats yet" (0) even though it exists. Page
 *  through with a keyset cursor (not offset — offset reshuffles under concurrent
 *  writes) at ≤500 rows/page until a short page ends it. */
const PAGE_SIZE = 500;

async function fetchAllKeyset<T>(
  fetchPage: (cursor: string | null) => Promise<{ data: T[] | null; error: unknown }>,
  cursorOf: (row: T) => string,
): Promise<T[]> {
  const all: T[] = [];
  let cursor: string | null = null;
  for (;;) {
    const { data, error } = await fetchPage(cursor);
    if (error) throw error;
    const batch = data ?? [];
    all.push(...batch);
    if (batch.length < PAGE_SIZE) break;
    cursor = cursorOf(batch[batch.length - 1]);
  }
  return all;
}

export async function loadGangStats(gangId: string) {
  const user = await requireUser(`/gangs/${gangId}/stats`);
  const supabase = await supabaseServer();

  const { data: gang, error: gangError } = await supabase
    .from('gangs')
    .select('id, name, features')
    .eq('id', gangId)
    .is('deleted_at', null)
    .maybeSingle();
  if (gangError) throw gangError;

  if (!gang) notFound();

  const { data: membership, error: membershipError } = await supabase
    .from('gang_members')
    .select('role')
    .eq('gang_id', gangId)
    .eq('user_id', user.id)
    .is('deleted_at', null)
    .maybeSingle();
  if (membershipError) throw membershipError;

  const role = (membership?.role as GangRole | undefined) ?? null;
  const features = (gang.features ?? {}) as Partial<GangFeatures>;

  // 🔴 ปิด features.statistics = เข้าไม่ได้จริง ไม่ใช่แค่ซ่อนลิงก์ (CLAUDE.md §3)
  //    redirect() ก็ throw จริง ⇒ ไม่มี query member_statistics/gang_members (active list)
  //    ไหนๆเลยเมื่อฟีเจอร์ปิด — ยืนยันซ้ำด้วย regression test ด้านล่าง
  if (!can({ role, features }, 'statistics.view')) {
    redirect(`/gangs/${gangId}/sessions`);
  }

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

  const dbRows = await fetchAllKeyset<Row>(
    async (cursor) => {
      let q = supabase
        .from('member_statistics')
        .select(
          'gang_member_id, attended_count, games_count, shuttles_used, total_paid, attendance_rate, computed_at, gang_members!inner(user_id, profiles!gang_members_user_id_fkey!inner(display_name), gang_skill_levels(label))',
        )
        .eq('gang_id', gangId)
        .order('gang_member_id', { ascending: true })
        .limit(PAGE_SIZE);
      if (cursor) q = q.gt('gang_member_id', cursor);
      const { data, error } = await q;
      return { data: data as unknown as Row[] | null, error };
    },
    (row) => row.gang_member_id,
  );

  const computedAt = dbRows[0]?.computed_at ?? null;
  // 🔴 [bug uncovered by this fix's regression test] `can()` ต้องได้ `features` เสมอเมื่อ action
  //    ถูก FEATURE_GATED (statistics.view.all ก็ gate ด้วย features.statistics เหมือน statistics.view) —
  //    เดิม `can({ role }, ...)` ไม่ส่ง features เลย ⇒ `ctx.features?.statistics !== true` เป็น true
  //    เสมอ ⇒ canSeeAll เป็น false ตลอดไม่ว่า role ไหน ⇒ owner/admin ไม่เคยเห็นตารางเต็มตามโค้ดนี้
  //    (ยังไม่ยืนยัน deployed SHA จริง — แค่ยืนยันพฤติกรรม `can()` ใน source ด้วย probe ตรงๆ)
  const canSeeAll = can({ role, features }, 'statistics.view.all');

  // 🔴 [e565ecf follow-up, planner] ก่อนหน้านี้ตารางมีแต่แถวที่ rollup คำนวณแล้ว ⇒ ก๊วนใหม่ที่ยัง
  //    ไม่กด "คำนวณสถิติใหม่" เลย (เช่น owner คนเดียว ไม่มีนัด) จะไม่มีแถวเลย ⇒ ไม่มี <table> ขึ้นมา
  //    (table-pages.spec.ts HF-2 จับได้ — ก่อน a69921b หน้านี้โชว์สมาชิกทุกคนด้วยเลข 0 เสมอ)
  //    แก้โดย query สมาชิก active คู่กัน แล้ว merge: มี stats row ใช้ค่าจริง ไม่มีก็เป็น 0 — ไม่ใช่
  //    fallback ไปนับเองจากตาราง raw (ยังห้ามตามกฎเดิม), 0 ที่นี่คือ "ยังไม่มีรอบคำนวณ" ไม่ใช่เลขที่คำนวณสด
  //
  // 🔴 ขอบเขตการมองเห็นเหมือนเดิม: สมาชิกทั่วไป (!canSeeAll) ต้องเห็นแค่แถวตัวเอง — ถ้า query
  //    gang_members แบบไม่กรอง จะหลุดชื่อสมาชิกคนอื่นไปอยู่ใน props ของ client component (แม้ UI
  //    จะไม่โชว์ก็ตาม) ⇒ กรอง user_id = self เมื่อ !canSeeAll เอง ไม่รอ RLS ของ gang_members
  //    (ต่าง policy จาก member_statistics 0031 — gang_members ปกติสมาชิกเห็นกันทั้งก๊วนได้)
  //    กรอง self ก่อนดึง (ใน query เลย ไม่ใช่กรองทีหลัง) ⇒ สมาชิกทั่วไปไม่เคยได้แถวคนอื่นแม้แต่หน้าแรก
  type MemberRow = { id: string; user_id: string; profiles: { display_name: string }; gang_skill_levels: { label: string } | null };

  const activeMembers = await fetchAllKeyset<MemberRow>(
    async (cursor) => {
      let q = supabase
        .from('gang_members')
        .select('id, user_id, profiles!gang_members_user_id_fkey!inner(display_name), gang_skill_levels(label)')
        .eq('gang_id', gangId)
        .is('deleted_at', null)
        .order('id', { ascending: true })
        .limit(PAGE_SIZE);
      if (!canSeeAll) q = q.eq('user_id', user.id);
      if (cursor) q = q.gt('id', cursor);
      const { data, error } = await q;
      return { data: data as unknown as MemberRow[] | null, error };
    },
    (row) => row.id,
  );

  const statsByMemberId = new Map(dbRows.map((r) => [r.gang_member_id, r]));

  const rows: RankingRow[] = activeMembers.map((m) => {
    const stat = statsByMemberId.get(m.id);
    return {
      id: m.id,
      name: m.profiles.display_name,
      skillLabel: m.gang_skill_levels?.label ?? null,
      attendedCount: stat?.attended_count ?? 0,
      gamesCount: stat?.games_count ?? 0,
      shuttlesUsed: stat ? Number(stat.shuttles_used) : 0,
      attendanceRate: stat ? Number(stat.attendance_rate) : 0,
      isSelf: m.user_id === user.id,
    };
  });

  return { gangId, gangName: gang.name as string, computedAt, canSeeAll, rows };
}
