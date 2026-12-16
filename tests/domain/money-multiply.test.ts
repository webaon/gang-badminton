/**
 * `multiplyQuantityByPrice()` — [WO-6.8 #38b] unit tests (pure, domain/billing/money.ts)
 *
 * Extracted from the identical inline formula already proven correct in
 * session-billing.ts's court_plus_shuttle path (see tests/domain/court-plus-shuttle.test.ts) —
 * these tests pin the SAME decimal-safe behavior for the new per-session finance report use.
 */
import { describe, expect, it } from 'vitest';
import { multiplyQuantityByPrice } from '@/domain/billing/money';

describe('multiplyQuantityByPrice()', () => {
  it('🔴 จำนวนเต็ม × จำนวนเต็ม', () => {
    expect(multiplyQuantityByPrice('5.00', '10.00')).toBe('50.00');
  });

  it('🔴 ลูกแบ่งครึ่งได้ (quantity มีทศนิยม) — ไม่มี float เพี้ยน', () => {
    // 20.5 ลูก x 5.00 บาท = 102.50 — ถ้าใช้ float ตรงๆ (20.5*5) ก็ได้ 102.5 พอดี แต่เคสนี้พิสูจน์
    // ว่า path จำนวนเต็มสตางค์ (Satang) ก็ให้ผลตรงเป๊ะเหมือนกัน ไม่ใช่ fluke ของ float
    expect(multiplyQuantityByPrice('5.00', '20.5')).toBe('102.50');
  });

  it('🔴 ราคาต่อลูกมีทศนิยม 2 ตำแหน่ง', () => {
    expect(multiplyQuantityByPrice('4.75', '3.00')).toBe('14.25');
  });

  it('🔴 ปัดเศษสตางค์ครึ่งขึ้นเสมอ (Math.round) — เคสที่คูณแล้วไม่ลงตัวสตางค์', () => {
    // 3.33 x 3 = 9.99 พอดี (ไม่มีเศษ) — ทดสอบเคสที่มีเศษจริงแทน
    // 1 x 0.335 ไม่ได้เพราะ quantity เป็น numeric(10,2) ไม่เกิน 2 ตำแหน่ง — ใช้ price มีเศษสตางค์ครึ่งแทน
    // 0.015 บาท/หน่วย x 100 หน่วย = 1.5 สตางค์ → ปัดเป็น 2 สตางค์ (round half up ของ Math.round)
    // แต่ toSatang ปัดเศษ price ที่เกิน 2 ตำแหน่งไม่ได้ (throw) ⇒ ทดสอบด้วยค่าที่คูณกันแล้วลงเศษสตางค์แทน
    // 0.33 x 0.5 = 0.165 สตางค์ (33 * 50 / 100 = 16.5) → Math.round(16.5) = 17 (round half away from zero ของ JS)
    expect(multiplyQuantityByPrice('0.33', '0.50')).toBe('0.17');
  });

  it('🔴 quantity = 0 → ผลลัพธ์ 0.00 (ไม่ throw)', () => {
    expect(multiplyQuantityByPrice('99.00', '0.00')).toBe('0.00');
  });

  it('🔴 price = 0 → ผลลัพธ์ 0.00', () => {
    expect(multiplyQuantityByPrice('0.00', '500.00')).toBe('0.00');
  });

  it('🔴 string ที่ format ผิด (ทศนิยมเกิน 2 ตำแหน่ง) ต้อง throw ไม่ใช่เงียบ', () => {
    expect(() => multiplyQuantityByPrice('5.123', '1.00')).toThrow();
  });

  it('🔴 ตรงกับสูตร inline เดิมใน session-billing.ts สำหรับ Params เดียวกัน (regression pin)', () => {
    // params.courtFeeTotal ไม่เกี่ยว shuttleCost แต่ shuttlePrice x shuttlesUsedTotal คือสูตรเดียวกัน
    // ที่ session-billing.ts ใช้คิดเงินตอนปิดรอบจริง — pin ค่าที่รู้อยู่แล้วว่าถูกจากที่นั่น
    expect(multiplyQuantityByPrice('2.50', '48.00')).toBe('120.00');
  });
});
