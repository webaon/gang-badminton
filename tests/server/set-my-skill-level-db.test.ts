/**
 * gap 6.7 (เจ้าของงานอนุมัติ Wave A, 24 พ.ย. 2026) DoD — set_my_skill_level()
 *
 * ครอบคลุม (ตามเงื่อนไขที่ planner อนุมัติ):
 *   1. สมาชิกตั้งของตัวเองได้ (ทุก role)
 *   2. skill_level ของก๊วนอื่นถูกปฏิเสธ (VALIDATION_ERROR — กัน cross-gang)
 *   3. คนที่ไม่ใช่สมาชิก หรือออกจากก๊วนไปแล้ว (deleted_at) ถูกปฏิเสธ (NOT_GANG_MEMBER)
 *   4. role / is_monthly_member ไม่ถูกแตะเลย (UPDATE เฉพาะ skill_level_id จริง)
 *   5. authenticated/anon เรียก RPC ตรงไม่ได้ (REVOKE EXECUTE — pattern เดียวกับ leave_gang/credit_topup)
 *   6. ส่ง null ได้ (= ล้างค่า/ไม่ระบุ)
 */
import { describe, it, expect, afterAll } from 'vitest';
import { pool, asRole } from '../helpers/db';

afterAll(async () => {
  await pool.end();
});

async function newUser(): Promise<string> {
  const {
    rows: [row],
  } = await pool.query<{ id: string }>(
    `insert into auth.users (id, email) values (gen_random_uuid(), $1) returning id`,
    [`skill-${crypto.randomUUID()}@example.com`],
  );
  return row.id;
}

type Gang = { gangId: string; owner: string };

async function newGang(): Promise<Gang> {
  const owner = await newUser();
  const {
    rows: [gang],
  } = await pool.query<{ id: string }>(`select id from public.create_gang($1, $2)`, [
    owner,
    `ก๊วน-skill-${crypto.randomUUID()}`,
  ]);
  return { gangId: gang.id, owner };
}

async function addMember(gangId: string, role: 'owner' | 'admin' | 'member' = 'member'): Promise<{ userId: string; memberId: string }> {
  const userId = await newUser();
  const {
    rows: [m],
  } = await pool.query<{ id: string }>(
    `insert into public.gang_members (gang_id, user_id, role) values ($1, $2, $3) returning id`,
    [gangId, userId, role],
  );
  return { userId, memberId: m.id };
}

async function addSkillLevel(gangId: string, label: string, rank: number): Promise<string> {
  const {
    rows: [row],
  } = await pool.query<{ id: string }>(
    `insert into public.gang_skill_levels (gang_id, label, rank) values ($1, $2, $3) returning id`,
    [gangId, label, rank],
  );
  return row.id;
}

async function memberRow(gangId: string, userId: string) {
  const { rows } = await pool.query<{
    id: string;
    role: string;
    skill_level_id: string | null;
    is_monthly_member: boolean;
    deleted_at: string | null;
  }>(
    `select id, role, skill_level_id, is_monthly_member, deleted_at
       from public.gang_members where gang_id = $1 and user_id = $2`,
    [gangId, userId],
  );
  return rows[0];
}

const setSkill = (gangId: string, skillLevelId: string | null, actorId: string) =>
  pool.query<{ skill_level_id: string | null }>(`select skill_level_id from public.set_my_skill_level($1, $2, $3)`, [
    gangId,
    skillLevelId,
    actorId,
  ]);

describe('gap 6.7 — set_my_skill_level()', () => {
  it('🔴 สมาชิกทุก role ตั้งของตัวเองได้ (ไม่เกี่ยวกับ role)', async () => {
    const g = await newGang();
    for (const [rank, role] of (['owner', 'admin', 'member'] as const).entries()) {
      const m = role === 'owner' ? { userId: g.owner, memberId: '' } : await addMember(g.gangId, role);
      const sl = await addSkillLevel(g.gangId, `ระดับ-${role}`, rank + 1);
      const { rows } = await setSkill(g.gangId, sl, m.userId);
      expect(rows[0].skill_level_id, role).toBe(sl);
      const after = await memberRow(g.gangId, m.userId);
      expect(after.skill_level_id, role).toBe(sl);
      expect(after.role, `${role}: role ไม่เปลี่ยน`).toBe(role);
    }
  });

  it('🔴 skill_level ของก๊วนอื่นถูกปฏิเสธ (cross-gang) — VALIDATION_ERROR', async () => {
    const g1 = await newGang();
    const g2 = await newGang();
    const m = await addMember(g1.gangId);
    const slOfOtherGang = await addSkillLevel(g2.gangId, 'ของก๊วนอื่น', 1);
    await expect(setSkill(g1.gangId, slOfOtherGang, m.userId)).rejects.toThrow(/VALIDATION_ERROR/);
    expect((await memberRow(g1.gangId, m.userId)).skill_level_id).toBeNull();
  });

  it('🔴 skill_level ที่ถูกลบไปแล้ว (hard delete) ถูกปฏิเสธเหมือนไม่มีอยู่จริง — VALIDATION_ERROR', async () => {
    const g = await newGang();
    const m = await addMember(g.gangId);
    const sl = await addSkillLevel(g.gangId, 'จะถูกลบ', 1);
    await pool.query(`delete from public.gang_skill_levels where id = $1`, [sl]);
    await expect(setSkill(g.gangId, sl, m.userId)).rejects.toThrow(/VALIDATION_ERROR/);
  });

  it('🔴 คนที่ไม่ใช่สมาชิกก๊วนนี้เลยถูกปฏิเสธ — NOT_GANG_MEMBER', async () => {
    const g = await newGang();
    const outsider = await newUser();
    const sl = await addSkillLevel(g.gangId, 'ระดับ', 1);
    await expect(setSkill(g.gangId, sl, outsider)).rejects.toThrow(/NOT_GANG_MEMBER/);
  });

  it('🔴 สมาชิกที่ออกจากก๊วนไปแล้ว (deleted_at) ถูกปฏิเสธ — NOT_GANG_MEMBER', async () => {
    const g = await newGang();
    const m = await addMember(g.gangId);
    await pool.query(`update public.gang_members set deleted_at = now() where id = $1`, [m.memberId]);
    const sl = await addSkillLevel(g.gangId, 'ระดับ', 1);
    await expect(setSkill(g.gangId, sl, m.userId)).rejects.toThrow(/NOT_GANG_MEMBER/);
  });

  it('🔴 UPDATE เฉพาะ skill_level_id เท่านั้น — role/is_monthly_member ไม่เปลี่ยนแม้จะเป็น is_monthly_member=true มาก่อน', async () => {
    const g = await newGang();
    const m = await addMember(g.gangId, 'admin');
    await pool.query(
      `update public.gang_members set is_monthly_member = true, monthly_member_since = current_date where id = $1`,
      [m.memberId],
    );
    const sl = await addSkillLevel(g.gangId, 'ระดับ', 1);
    await setSkill(g.gangId, sl, m.userId);
    const after = await memberRow(g.gangId, m.userId);
    expect(after.role).toBe('admin');
    expect(after.is_monthly_member).toBe(true);
    expect(after.skill_level_id).toBe(sl);
  });

  it('🔴 ส่ง null ได้ = ล้างค่า/ไม่ระบุระดับฝีมือ', async () => {
    const g = await newGang();
    const m = await addMember(g.gangId);
    const sl = await addSkillLevel(g.gangId, 'ระดับ', 1);
    await setSkill(g.gangId, sl, m.userId);
    expect((await memberRow(g.gangId, m.userId)).skill_level_id).toBe(sl);
    await setSkill(g.gangId, null, m.userId);
    expect((await memberRow(g.gangId, m.userId)).skill_level_id).toBeNull();
  });

  it('🔴 authenticated/anon เรียก RPC ตรงไม่ได้ (REVOKE EXECUTE — เหมือน leave_gang/credit_topup ทุกตัว)', async () => {
    const g = await newGang();
    const m = await addMember(g.gangId);
    const sl = await addSkillLevel(g.gangId, 'ระดับ', 1);
    for (const role of ['authenticated', 'anon'] as const) {
      await asRole(role, role === 'authenticated' ? m.userId : null, async (c) => {
        await expect(
          c.query(`select public.set_my_skill_level($1, $2, $3)`, [g.gangId, sl, m.userId]),
        ).rejects.toMatchObject({ code: '42501' });
      });
    }
  });

  it('🔴 บันทึก event_logs event_type = member.skill_level_set (whitelist ใน timeline.ts ครอบแล้ว)', async () => {
    const g = await newGang();
    const m = await addMember(g.gangId);
    const sl = await addSkillLevel(g.gangId, 'ระดับ', 1);
    await setSkill(g.gangId, sl, m.userId);
    const { rows } = await pool.query<{ event_type: string }>(
      `select event_type from public.event_logs where gang_id = $1 and event_type = 'member.skill_level_set'`,
      [g.gangId],
    );
    expect(rows.length).toBe(1);
  });
});
