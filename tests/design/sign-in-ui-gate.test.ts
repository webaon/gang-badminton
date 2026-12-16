import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const strip = (path: string) =>
  readFileSync(path, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');

describe('WO-6.7b sign-in (hi-fi HA04)', () => {
  const form = () => strip('features/auth/SignInForm.tsx');
  const card = () => strip('features/auth/AuthCard.tsx');
  const page = () => strip('app/sign-in/page.tsx');

  it('uses Astryx layout/typography, no raw tags/hex/inline style', () => {
    const ui = form();
    expect(ui).not.toMatch(/<(?:div|p|span|h1)\b/);
    expect(ui).not.toMatch(/style=\{|xstyle=|#[0-9a-fA-F]{6}\b/);
    for (const component of ['VStack', 'Text', 'FormLayout', 'TextInput', 'Button', 'Banner']) {
      expect(ui).toContain(`@astryxdesign/core/${component}`);
    }
  });

  it('shows the HA04 welcome subtitle and both real CTAs (password + magic link)', () => {
    const ui = form();
    expect(ui).toContain('ยินดีต้อนรับกลับ');
    expect(ui).toMatch(/label="เข้าสู่ระบบ"/);
    expect(ui).toMatch(/label="ส่งลิงก์เข้าอีเมลแทน"/);
  });

  it('never shows a "ลืมรหัสผ่าน" (forgot password) link — no reset-password action exists', () => {
    const ui = form();
    expect(ui).not.toMatch(/ลืมรหัสผ่าน/);
    // กันไม่ให้มีการเพิ่ม backend ใหม่แอบแฝงมาด้วย (reset/forgot password)
    expect(ui).not.toMatch(/resetPassword|forgotPassword|recoverPassword/);
  });

  it('LINE sign-in stays optional/conditional — never a default promise', () => {
    const ui = form();
    expect(ui).toMatch(/lineEnabled\s*\?/);
    expect(ui).toContain('startLineSignIn');
  });

  it('AuthCard uses Astryx Heading, not a raw <h1>, and is shared (no feature coupling)', () => {
    const ui = card();
    expect(ui).not.toMatch(/<h1\b/);
    expect(ui).toContain('@astryxdesign/core/Heading');
    expect(ui).not.toMatch(/supabase|\.from\(|\.rpc\(/);
  });

  it('bottom link matches hi-fi copy "สมัครฟรี" (not a generic "สมัครสมาชิก")', () => {
    expect(page()).toContain('สมัครฟรี');
  });
});
