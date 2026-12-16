import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const strip = (path: string) =>
  readFileSync(path, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');

describe('WO-6.7 check-email screen (hi-fi HA03)', () => {
  it('uses Astryx layout, no raw tags, no fake countdown copy', () => {
    const ui = strip('features/auth/CheckEmailPage.tsx');
    expect(ui).not.toMatch(/<(?:div|p|span)\b/);
    expect(ui).not.toMatch(/style=\{|xstyle=|#[0-9a-fA-F]{6}\b/);
    expect(ui).not.toMatch(/\d\d:\d\d|setInterval|countdown/i);
    for (const component of ['VStack', 'Button', 'Text', 'Banner', 'Icon']) {
      expect(ui).toContain(`@astryxdesign/core/${component}`);
    }
  });

  it('only offers a real resend action (magic link) and never a fake one', () => {
    const ui = strip('features/auth/CheckEmailPage.tsx');
    expect(ui).toContain('isMagicLink');
    expect(ui).toContain('signInWithMagicLink');
    expect(ui).toMatch(/isMagicLink\s*\?[\s\S]*?ส่งลิงก์อีกครั้ง/);
  });

  it('thin route reads searchParams only, no auth/DB/cookies', () => {
    const page = strip('app/sign-up/check-email/page.tsx');
    expect(page).not.toMatch(/cookies\(\)|headers\(\)|supabaseServer\(|requireUser\(/);
    expect(page).toContain('searchParams');
  });
});
