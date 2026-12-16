-- =============================================================================
-- 20260818000054 — gap 6.7 (เจ้าของงานอนุมัติ Wave A, 24 พ.ย. 2026): set_my_skill_level
-- =============================================================================
-- สมาชิกตั้งระดับฝีมือของตัวเองในก๊วนนี้ (hi-fi HA05/HB09) — Action ใหม่
-- `gang.member.skill.self` (ทุก role, เหมือน `gang.leave.self`) — assertCan() ที่ TS เช็คก่อนเรียก
-- RPC เสมอ แล้วฟังก์ชันนี้ตรวจซ้ำอีกชั้นด้วย `p_actor_id` ที่ TS ส่งมา (ไม่ใช่ auth.uid()) — ตาม
-- pattern เดียวกับ `leave_gang()`/`credit_topup()` **ทุกอย่าง** ตามที่ planner สั่ง: SECURITY DEFINER,
-- `set search_path = ''`, รับ `p_actor_id` explicit, REVOKE จาก public/anon/authenticated แล้ว
-- GRANT ให้ service_role อย่างเดียว (เรียกตรงจาก client ไม่ได้เลย)
--
-- 🔴 เหตุผลที่ต้องเป็น DB function ไม่ใช่เปิด RLS policy ใหม่ให้สมาชิกแก้แถวตัวเอง:
--    `gang_members` มี policy UPDATE แค่ตัวเดียว (`gang_members_update_admin`, แอดมินเท่านั้น —
--    migration 0010) ไม่มี policy ให้สมาชิกแก้แถวตัวเองเลย ถ้าเปิด policy "แก้แถวตัวเองได้" แบบ
--    ตรงไปตรงมา (row-level เท่านั้น ไม่มี column-level ใน Postgres RLS) สมาชิกจะแก้ `role`/
--    `is_monthly_member` ของตัวเองได้ด้วย = ยกตัวเองเป็น owner ได้ ⇒ ใช้ SECURITY DEFINER UPDATE
--    เฉพาะคอลัมน์ `skill_level_id` เท่านั้น **ไม่แตะ policy เดิมของ gang_members เลย**
--
-- ROLLBACK: drop function public.set_my_skill_level(uuid, uuid, uuid, text);
-- =============================================================================

create or replace function public.set_my_skill_level(
  p_gang_id        uuid,
  p_skill_level_id uuid,
  p_actor_id       uuid,
  p_correlation_id text default null
)
returns public.gang_members
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_member public.gang_members;
begin
  if p_gang_id is null or p_actor_id is null then
    raise exception using
      errcode = 'P0001', message = 'VALIDATION_ERROR',
      detail  = json_build_object('reason', 'ต้องระบุก๊วนและผู้ใช้')::text;
  end if;

  -- 🔴 lock แถวตัวเองก่อนแก้ (FOR UPDATE) — กันแก้ซ้อนกับ action อื่นที่ล็อกแถวนี้เหมือนกัน
  --    (เช่น leave_gang ที่ lock ทั้งก๊วนเรียง id, transfer_gang_ownership) — ต้องเป็นสมาชิก active
  select * into v_member
    from public.gang_members
   where gang_id    = p_gang_id
     and user_id    = p_actor_id
     and deleted_at is null
     for update;

  if not found then
    raise exception using
      errcode = 'P0001', message = 'NOT_GANG_MEMBER',
      detail  = json_build_object('gang_id', p_gang_id)::text;
  end if;

  -- skill_level ต้องเป็นของก๊วนเดียวกันเท่านั้น (กัน cross-gang) — ส่ง null ได้ = ไม่ระบุ/ล้างค่า
  -- gang_skill_levels ไม่มี soft-delete (removeSkillLevel() hard DELETE จริง) ⇒ exists check พอ
  if p_skill_level_id is not null then
    if not exists (
      select 1 from public.gang_skill_levels
       where id      = p_skill_level_id
         and gang_id = p_gang_id
    ) then
      raise exception using
        errcode = 'P0001', message = 'VALIDATION_ERROR',
        detail  = json_build_object(
          'field',  'skill_level_id',
          'reason', 'ระดับฝีมือนี้ไม่ใช่ของก๊วนนี้ หรือถูกลบไปแล้ว'
        )::text;
    end if;
  end if;

  -- UPDATE เฉพาะ skill_level_id เท่านั้น — role/is_monthly_member/gang_id ฯลฯ ไม่ถูกแตะเลย
  update public.gang_members
     set skill_level_id = p_skill_level_id,
         updated_by      = p_actor_id
   where id = v_member.id
  returning * into v_member;

  insert into public.event_logs
    (gang_id, event_type, aggregate_type, aggregate_id, actor_id, payload)
  values
    (p_gang_id, 'member.skill_level_set', 'member', v_member.id, p_actor_id,
     jsonb_build_object('correlation_id', p_correlation_id, 'skill_level_id', p_skill_level_id));

  return v_member;
end;
$$;

comment on function public.set_my_skill_level(uuid, uuid, uuid, text) is
  '[gap 6.7, เจ้าของงานอนุมัติ 24 พ.ย. 2026] สมาชิกตั้งระดับฝีมือของตัวเองในก๊วนนี้ — lock แถวตัวเอง FOR UPDATE · ต้องเป็นสมาชิก active (deleted_at is null) · skill_level ต้องเป็นของก๊วนเดียวกัน (null ได้) · UPDATE เฉพาะ skill_level_id เท่านั้น · ไม่แตะ RLS policy เดิมของ gang_members เลย · pattern เดียวกับ leave_gang()/credit_topup() ทุกอย่าง';

revoke execute on function public.set_my_skill_level(uuid, uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.set_my_skill_level(uuid, uuid, uuid, text) to service_role;
