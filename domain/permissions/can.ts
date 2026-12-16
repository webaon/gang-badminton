/**
 * `can(ctx, action)` — 🔴 **แหล่งเดียว** ของ mapping role → สิทธิ์ (CLAUDE.md §3)
 *
 * ❌ ห้าม `if (role === 'admin')` กระจายตามไฟล์ ถ้าเจอที่ไหนให้ย้ายมาที่นี่
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * 🔴 `can()` ไม่ใช่ชั้นความปลอดภัย — เป็นชั้น "ตอบให้ถูก"
 *
 * กำแพงจริงคือ RLS + EXECUTE grant ในฐานข้อมูล (WO-1.4) ซึ่งบังคับอยู่แล้ว
 * ต่อให้ `can()` พลาด `can()` มีไว้เพื่อ:
 *   1. ซ่อน/ปิดปุ่มใน UI ให้ตรงกับความจริง
 *   2. ตอบ `FORBIDDEN` ตั้งแต่ต้นทางแทนที่จะปล่อยให้ไปเจอ 0 แถวจาก RLS
 *      แล้วต้องเดาว่า "ไม่มีข้อมูล" หรือ "ไม่มีสิทธิ์"
 *
 * ⇒ **ห้ามใช้ `can()` แทน RLS** และห้ามผ่อน RLS เพราะ "เช็คที่ can() แล้ว"
 */
import type { Action, Feature, PermissionContext } from './types';
import { ACTIONS } from './types';
import { isDelegableAction } from './delegable';

/**
 * สิทธิ์ของแต่ละ role — ประกาศเป็น `readonly Action[]` ต่อ role
 *
 * `member` = ฐาน · `admin` = member + งานจัดการ · `owner` = admin + ทุกอย่าง
 * เขียนแบบสะสมเพื่อไม่ให้ลืมว่า owner ต้องทำสิ่งที่ admin ทำได้
 */
const MEMBER: readonly Action[] = [
  'gang.view',
  'gang.member.view',
  'session.view',
  'registration.create.self',
  'registration.cancel.self',
  'payment.submit.self',
  'announcement.view',
  'notification.view.self',
  // [WO-3.C] ดูสถิติ — RLS เป็นคนตัดสินว่าเห็นของใครบ้าง (ตัวเอง / ทั้งก๊วนถ้าเป็นแอดมิน)
  'statistics.view',
  // [WO-4.B] ผูก/เลิกผูกบัญชี LINE **ของตัวเอง** — ผูกกับ features.line
  'line.link.self',
  // [WO-B2 · ADR-012] ออกจากก๊วนเอง — DB function `leave_gang()` ตรวจซ้ำ (owner คนสุดท้ายออกไม่ได้)
  'gang.leave.self',
  // [WO-B5a · ADR-010] ดูเครดิตของตัวเอง
  'credit.read.self',
  // [gap 6.7, planner อนุมัติ] ตั้งระดับฝีมือของตัวเองในก๊วนนี้ — ทุก role (ไม่ delegate เพราะเป็นของทุกคนอยู่แล้ว
  // เหมือน gang.leave.self ไม่อยู่ใน DELEGABLE_ACTIONS/NEVER_DELEGABLE_ACTIONS เลย)
  'gang.member.skill.self',
];

const ADMIN: readonly Action[] = [
  ...MEMBER,
  // [WO-B5a · ADR-010] เครดิตสมาชิก — RLS กรองแถวซ้ำอีกชั้น · บันทึกโอนเกิน DB ตรวจแอดมินซ้ำ
  'credit.read.other',
  'credit.overpayment.record',
  // [WO-B5b · ADR-010] เติมเครดิต (ให้เครดิต ไม่ใช่เงินสดเข้า) / จ่ายคืนเงินสด / ย้ายยอดต้องคืนของ charge เข้าเครดิต — แอดมิน+โอเนอร์ · DB ตรวจแอดมินซ้ำ
  'credit.topup',
  'credit.payout.record',
  'credit.return_charge',
  'gang.update',
  'gang.member.manage',
  'gang.skill.manage',
  'gang.pricing.manage',
  'gang.finance.view',
  'gang.finance.manage',
  'statistics.view.all',
  'session.create',
  'session.update',
  'session.transition',
  'session.invite.manage',
  'registration.create.other',
  'registration.create.guest',
  'registration.cancel.other',
  // [WO-B11 · ADR-011] เลือกเลื่อนคนจาก waitlist เอง — ใช้ผ่าน promote_waitlist(p_registration_id)
  'registration.promote.other',
  'registration.checkin',
  'registration.no_show',
  'game.manage',
  'billing.close',
  'payment.verify',
  'announcement.manage',
  // [WO-3.E] อนุมัติ/ปฏิเสธคำขอเข้าก๊วน — ผูกกับ features.discovery
  'gang.join_request.manage',
  // [WO-4.A] ตั้งค่า LINE ของก๊วน
  // ⚠️ **จงใจไม่ผูกกับ `features.line`** — ต้องตั้ง credentials ให้ครบก่อนถึงจะเปิด flag ได้
  //    ถ้า gate ด้วย flag ตัวมันเอง จะกลายเป็นวงกลมที่ไม่มีใครเปิดได้เลย
  'gang.line.manage',
];

// owner = admin + โอนความเป็นเจ้าของ (WO-B2 · ADR-012) — สิทธิ์เดียวที่ owner มีเหนือ admin
// ยังไม่มี: ลบก๊วน
const OWNER: readonly Action[] = [...ADMIN, 'gang.ownership.transfer'];

const ROLE_ACTIONS = {
  member: new Set<Action>(MEMBER),
  admin: new Set<Action>(ADMIN),
  owner: new Set<Action>(OWNER),
} as const;

/**
 * action ที่ต้องเปิด feature flag ก่อนถึงจะทำได้
 *
 * 🔴 ต้องตรงกับที่ DB function ตรวจ — `register_to_session()` ตรวจ `features.guests`
 *    ก่อนรับ guest อยู่แล้ว ถ้าที่นี่ไม่ตรวจด้วย UI จะโชว์ปุ่มที่กดแล้ว error เสมอ
 */
const FEATURE_GATED: Partial<Record<Action, Feature>> = {
  'registration.create.guest': 'guests',
  'session.invite.manage': 'guests',
  // [WO-3.C] ก๊วนที่ปิดสถิติ = ปิดจริงทั้งหน้าและ action ไม่ใช่แค่ซ่อนลิงก์
  'statistics.view': 'statistics',
  'statistics.view.all': 'statistics',
  // [WO-3.E] ก๊วนที่ปิด discovery ไม่มีคำขอเข้าก๊วนให้จัดการตั้งแต่ต้น
  //          (`request_to_join_gang()` ตอบ FEATURE_DISABLED อยู่แล้ว — สองที่ต้องตรงกัน)
  'gang.join_request.manage': 'discovery',
  // [WO-4.B] ก๊วนที่ยังไม่เปิด LINE ไม่มีอะไรให้ผูก — `link_line_account()` ตรวจซ้ำใน DB ด้วย
  'line.link.self': 'line',
};

/**
 * ตัดสินว่าทำได้หรือไม่
 *
 * ลำดับการตรวจ: feature flag ก่อน แล้วค่อย role
 * — flag ปิดแล้วต่อให้เป็น owner ก็ทำไม่ได้ เพราะก๊วนเลือกปิดฟีเจอร์นั้นเอง
 */
export function can(ctx: PermissionContext, action: Action): boolean {
  const requiredFeature = FEATURE_GATED[action];
  if (requiredFeature && ctx.features?.[requiredFeature] !== true) {
    return false;
  }

  // แอดมินขององค์กรที่เป็นเจ้าของก๊วน = แอดมินในก๊วนนั้น
  // (ตรงกับ is_gang_admin() ใน migration 0010 — ถ้าสองที่ไม่ตรงกันจะเกิดเคส
  //  "UI ให้กดได้แต่ DB ปฏิเสธ" หรือแย่กว่านั้นคือ "UI ซ่อนแต่ DB ยอม")
  const effectiveRole = ctx.role ?? (ctx.orgRole ? 'admin' : null);
  if (!effectiveRole) return false;

  if (ROLE_ACTIONS[effectiveRole].has(action)) return true;

  // [ADR-015] ชุดสิทธิ์ซ้อนบน role — เฉพาะสมาชิกทั่วไป (admin/owner มีครบอยู่แล้ว · role=null ไม่เกี่ยว)
  //   และเฉพาะ action ที่ delegate ได้ ⇒ ใส่ action อื่นมาใน extra ก็ไม่มีผล (ตรงกับ has_gang_permission ใน DB)
  return effectiveRole === 'member' && isDelegableAction(action) && (ctx.extra?.includes(action) ?? false);
}

/** เวอร์ชันที่โยน error — ใช้ใน server action ที่อยากให้จบเลยถ้าไม่มีสิทธิ์ */
export function assertCan(ctx: PermissionContext, action: Action): void {
  if (!can(ctx, action)) {
    const err = new Error(`FORBIDDEN: ${action}`);
    (err as Error & { code?: string }).code = 'FORBIDDEN';
    throw err;
  }
}

/** ทุก action ที่ role นี้ทำได้ — ใช้ส่งไปให้ UI ตัดสินใจซ่อน/แสดงทีเดียว */
export function allowedActions(ctx: PermissionContext): Action[] {
  return ACTIONS.filter((a) => can(ctx, a));
}

/**
 * [WO-6.5c, planner G1 — 31 ต.ค. 2026] composite สำหรับ widget ที่รวมยอดจากหลายตารางที่มี RLS
 * คนละสิทธิ์พร้อมกันในเลขเดียว — `credit_balances` (0051:256-264) ต้อง `credit.read.other`,
 * allocations/payments ต้อง `payment.verify`, `session_charges` ต้อง `gang.finance.view`
 * ถ้าขาดอย่างใดอย่างหนึ่ง RLS กรองแถวออกเงียบๆ (ไม่ throw) ⇒ เลขที่ได้จะไม่ครบแบบไม่มีใครรู้ตัว
 * ⇒ ต้องมีสิทธิ์ครบทั้ง 3 เท่านั้นถึงจะคืนเลข ไม่งั้นคืน null ทั้งหมด (ไม่ใช่สิทธิ์ใหม่ — รวม `can()`
 * ที่มีอยู่แล้ว 3 ตัว, treasurer/admin preset มีครบอยู่แล้วจึงไม่ได้รับผลกระทบ)
 */
export function canSeeGangMoney(ctx: PermissionContext): boolean {
  return can(ctx, 'gang.finance.view') && can(ctx, 'payment.verify') && can(ctx, 'credit.read.other');
}
