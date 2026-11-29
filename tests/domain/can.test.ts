/**
 * WO-2.1 DoD — `can()` มี unit test ครบทุก role × action ที่ใช้ใน MVP-0
 * และครอบ feature flag
 *
 * ⚠️ เทสต์นี้เป็น pure unit test ไม่แตะ DB — `domain/` ต้อง test ได้โดยไม่ mock อะไรเลย
 */
import { describe, it, expect } from 'vitest';
import { can, assertCan, allowedActions } from '@/domain/permissions/can';
import { ACTIONS, GANG_ROLES, type Action, type GangRole } from '@/domain/permissions/types';

const ALL_FEATURES = {
  line: true,
  discovery: true,
  guests: true,
  coupons: true,
  statistics: true,
};

/** ตารางคาดหวังแบบเต็ม — role ไหนทำ action ไหนได้บ้าง (features เปิดหมด) */
const EXPECTED: Record<GangRole, Action[]> = {
  member: [
    'gang.view',
    'gang.member.view',
    'session.view',
    'registration.create.self',
    'registration.cancel.self',
    'payment.submit.self',
    'announcement.view',
    'notification.view.self',
    // [WO-3.C] ต้องเปิด features.statistics ด้วยถึงจะได้ (ตารางนี้เทสต์ด้วย ALL_FEATURES)
    'statistics.view',
    // [WO-4.B] ผูกบัญชี LINE ของตัวเอง (ต้องเปิด features.line)
    'line.link.self',
    // [WO-B2 · ADR-012] ออกจากก๊วนเอง — ทุก role
    'gang.leave.self',
    // [WO-B5a · ADR-010]
    'credit.read.self',
    // [gap 6.7, เจ้าของงานอนุมัติ 24 พ.ย. 2026] ตั้งระดับฝีมือของตัวเองในก๊วนนี้ — ทุก role
    'gang.member.skill.self',
  ],
  admin: [
    'gang.view',
    'gang.member.view',
    'session.view',
    'registration.create.self',
    'registration.cancel.self',
    'payment.submit.self',
    'announcement.view',
    'notification.view.self',
    'statistics.view',
    'statistics.view.all',
    'line.link.self',
    'gang.leave.self',
    // [WO-B5a · ADR-010]
    'credit.read.self',
    // [gap 6.7, เจ้าของงานอนุมัติ 24 พ.ย. 2026]
    'gang.member.skill.self',
    'credit.read.other',
    'credit.overpayment.record',
    'credit.topup',
    'credit.payout.record',
    'credit.return_charge',
    'gang.update',
    'gang.member.manage',
    'gang.skill.manage',
    'gang.pricing.manage',
    'gang.finance.view',
    // [WO-3.B] บันทึกรายรับ-รายจ่ายของก๊วน (ข้อมูลการเงิน — แอดมินเท่านั้น)
    'gang.finance.manage',
    // [WO-3.E] อนุมัติคำขอเข้าก๊วน (ต้องเปิด features.discovery ด้วย)
    'gang.join_request.manage',
    // [WO-4.A] ตั้งค่า LINE — ไม่ผูกกับ features.line (ต้องตั้งค่าก่อนถึงจะเปิดได้)
    'gang.line.manage',
    'session.create',
    'session.update',
    'session.transition',
    'session.invite.manage',
    'registration.create.other',
    'registration.create.guest',
    'registration.cancel.other',
    // [WO-B11 · ADR-011]
    'registration.promote.other',
    'registration.checkin',
    'registration.no_show',
    'game.manage',
    'billing.close',
    'payment.verify',
    'announcement.manage',
  ],
  owner: [], // เติมด้านล่าง — owner = admin + โอนความเป็นเจ้าของ (WO-B2)
};
EXPECTED.owner = [...EXPECTED.admin, 'gang.ownership.transfer'];

describe('can() — mapping role → สิทธิ์', () => {
  it('ทุก role ได้สิทธิ์ตรงตามตารางเป๊ะ ไม่มากไม่น้อย', () => {
    for (const role of GANG_ROLES) {
      const actual = allowedActions({ role, features: ALL_FEATURES }).sort();
      const expected = [...EXPECTED[role]].sort();
      expect(actual, `role=${role}`).toEqual(expected);
    }
  });

  it('คนนอกก๊วน (role = null) ทำอะไรไม่ได้เลยสักอย่าง', () => {
    const allowed = ACTIONS.filter((a) => can({ role: null, features: ALL_FEATURES }, a));
    expect(allowed).toEqual([]);
  });

  it('member ทำงานของแอดมินไม่ได้', () => {
    const adminOnly: Action[] = [
      'gang.update',
      'gang.member.manage',
      'session.create',
      'session.transition',
      'registration.checkin',
      'billing.close',
      'payment.verify',
      'game.manage',
    ];
    for (const action of adminOnly) {
      expect(can({ role: 'member', features: ALL_FEATURES }, action), action).toBe(false);
    }
  });

  it('สิทธิ์ของ admin ครอบของ member ทั้งหมด', () => {
    for (const action of EXPECTED.member) {
      expect(can({ role: 'admin', features: ALL_FEATURES }, action), action).toBe(true);
    }
  });

  it('แอดมินองค์กรได้สิทธิ์แอดมินในก๊วน แม้ไม่ได้เป็นสมาชิกก๊วน', () => {
    const ctx = { role: null, orgRole: 'admin' as const, features: ALL_FEATURES };
    expect(can(ctx, 'gang.update')).toBe(true);
    expect(can(ctx, 'session.create')).toBe(true);
    // ตรงกับ is_gang_admin() ใน migration 0010 ที่ยอมรับ organization_members ด้วย
  });

  it('🔴 [WO-B2] โอนความเป็นเจ้าของ = owner เท่านั้น · ออกจากก๊วน = ทุก role ที่เป็นสมาชิก', () => {
    expect(can({ role: 'owner' }, 'gang.ownership.transfer')).toBe(true);
    expect(can({ role: 'admin' }, 'gang.ownership.transfer')).toBe(false);
    expect(can({ role: 'member' }, 'gang.ownership.transfer')).toBe(false);
    // แอดมินองค์กรที่ไม่ได้เป็นเจ้าของก๊วนโอนไม่ได้ (DB ตรวจจาก gang_members.role = owner)
    expect(can({ role: null, orgRole: 'admin' }, 'gang.ownership.transfer')).toBe(false);

    for (const role of GANG_ROLES) {
      expect(can({ role }, 'gang.leave.self'), role).toBe(true);
    }
    expect(can({ role: null }, 'gang.leave.self')).toBe(false);
  });

  it('🔴 [gap 6.7, เจ้าของงานอนุมัติ] ตั้งระดับฝีมือของตัวเอง = ทุก role ที่เป็นสมาชิก ไม่ใช่คนนอก', () => {
    for (const role of GANG_ROLES) {
      expect(can({ role }, 'gang.member.skill.self'), role).toBe(true);
    }
    expect(can({ role: null }, 'gang.member.skill.self')).toBe(false);
    // แอดมินองค์กร (ไม่ได้เป็นสมาชิกก๊วนนี้ตรงๆ) ได้สิทธิ์ระดับแอดมินในก๊วนใดก็ได้ขององค์กรนั้น
    // (เหมือน gang.update/session.create ด้านบน) ⇒ can() ตอบ true ตามตารางสิทธิ์ของ admin ปกติ —
    // แต่ตรวจจริงว่า "มีแถวสมาชิกให้แก้หรือไม่" เป็นหน้าที่ของ set_my_skill_level() DB function
    // (ซึ่งน่าจะ NOT_GANG_MEMBER เพราะ org-admin ไม่มีแถว gang_members ของก๊วนนี้)
    expect(can({ role: null, orgRole: 'admin' }, 'gang.member.skill.self')).toBe(true);
  });
});

describe('can() — feature flag', () => {
  it('🔴 flag ปิด → แม้แต่ owner ก็รับ guest ไม่ได้', () => {
    const off = { ...ALL_FEATURES, guests: false };
    for (const role of GANG_ROLES) {
      expect(can({ role, features: off }, 'registration.create.guest'), role).toBe(false);
      expect(can({ role, features: off }, 'session.invite.manage'), role).toBe(false);
    }
  });

  it('flag เปิด → แอดมินรับ guest ได้ แต่สมาชิกธรรมดายังไม่ได้', () => {
    expect(can({ role: 'admin', features: ALL_FEATURES }, 'registration.create.guest')).toBe(true);
    expect(can({ role: 'member', features: ALL_FEATURES }, 'registration.create.guest')).toBe(false);
  });

  it('ไม่ส่ง features มาเลย → action ที่ต้องใช้ flag ถือว่าปิด (fail-closed)', () => {
    expect(can({ role: 'owner' }, 'registration.create.guest')).toBe(false);
    // แต่ action ที่ไม่ผูกกับ flag ต้องยังทำได้ตามปกติ
    expect(can({ role: 'owner' }, 'session.create')).toBe(true);
  });

  it('🔴 [WO-4.A] ปิด features.line ยังตั้งค่า LINE ได้ (ไม่งั้นเปิดใช้ครั้งแรกไม่ได้เลย)', () => {
    const off = { ...ALL_FEATURES, line: false };
    expect(can({ role: 'admin', features: off }, 'gang.line.manage')).toBe(true);
    // แต่สมาชิกทั่วไปยังทำไม่ได้
    expect(can({ role: 'member', features: off }, 'gang.line.manage')).toBe(false);
  });

  it('🔴 [WO-4.B] ปิด features.line → ผูกบัญชี LINE ไม่ได้ทุก role', () => {
    const off = { ...ALL_FEATURES, line: false };
    for (const role of GANG_ROLES) {
      expect(can({ role, features: off }, 'line.link.self'), role).toBe(false);
    }
    expect(can({ role: 'member', features: ALL_FEATURES }, 'line.link.self')).toBe(true);
  });

  it('🔴 [WO-3.E] ปิด discovery → จัดการคำขอเข้าก๊วนไม่ได้ทุก role', () => {
    const off = { ...ALL_FEATURES, discovery: false };
    for (const role of GANG_ROLES) {
      expect(can({ role, features: off }, 'gang.join_request.manage'), role).toBe(false);
    }
    expect(can({ role: 'admin', features: ALL_FEATURES }, 'gang.join_request.manage')).toBe(true);
    // สมาชิกทั่วไปยังไม่ได้แม้เปิด flag
    expect(can({ role: 'member', features: ALL_FEATURES }, 'gang.join_request.manage')).toBe(false);
  });

  it('flag ปิดไม่กระทบ action ที่ไม่เกี่ยวกับ flag นั้น', () => {
    const noGuests = { ...ALL_FEATURES, guests: false };
    expect(can({ role: 'admin', features: noGuests }, 'session.create')).toBe(true);
    expect(can({ role: 'member', features: noGuests }, 'registration.create.self')).toBe(true);
  });
});

describe('assertCan()', () => {
  it('ผ่านเงียบๆ ถ้ามีสิทธิ์', () => {
    expect(() => assertCan({ role: 'admin', features: ALL_FEATURES }, 'session.create')).not.toThrow();
  });

  it('โยน error ที่มี code = FORBIDDEN ถ้าไม่มีสิทธิ์', () => {
    try {
      assertCan({ role: 'member' }, 'session.create');
      expect.unreachable('ควรโยน error');
    } catch (err) {
      expect((err as { code?: string }).code).toBe('FORBIDDEN');
    }
  });
});
