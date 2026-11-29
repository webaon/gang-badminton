import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const strip = (path: string) =>
  readFileSync(path, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');

describe('WO-6.7b /profile (hi-fi HA05 fields reused + HM56b gap)', () => {
  const page = () => strip('app/profile/page.tsx');
  const form = () => strip('features/profile/ProfileForm.tsx');

  it('uses Astryx layout/typography, no raw h1/div-only wrappers', () => {
    const ui = page();
    expect(ui).not.toMatch(/<h1\b/);
    expect(ui).not.toMatch(/style=\{|xstyle=|#[0-9a-fA-F]{6}\b/);
    for (const component of ['Card', 'Heading', 'HStack', 'VStack', 'Button']) {
      expect(ui).toContain(`@astryxdesign/core/${component}`);
    }
  });

  it('ProfileForm keeps the real HA05-pattern fields (nickname/phone), no raw spacing divs', () => {
    const ui = form();
    expect(ui).toMatch(/label="ชื่อที่ใช้แสดง"/);
    expect(ui).toMatch(/label="เบอร์โทร"/);
    expect(ui).not.toMatch(/<div\b/);
    expect(ui).toContain('@astryxdesign/core/VStack');
  });

  it('never renders avatar upload, PDPA consent, data-export, or delete-account UI — no backend exists for any of them', () => {
    // HM56b (ข้อมูลส่วนตัว + ลบบัญชี) ทั้งหน้าไม่มี backend จริงเลยสักช่อง — grep แล้ว:
    // ไม่มี deleteAccount / dataExport / consent action ที่ไหนในโค้ด ⇒ ไม่พอร์ตมาแม้แต่ส่วนเดียว
    const ui = page() + form();
    expect(ui).not.toMatch(/avatar|รูปโปรไฟล์/i);
    expect(ui).not.toMatch(/ยอมรับ.*(ข้อกำหนด|นโยบาย|PDPA)|consent/i);
    expect(ui).not.toMatch(/ขอสำเนาข้อมูล|ขอลบบัญชี|deleteAccount|dataExport/);
  });
});
