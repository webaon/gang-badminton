import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const strip = (path: string) =>
  readFileSync(path, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');

describe('WO-6.7b /gangs/[id]/payments/credits (hi-fi HM57 — "เครดิตของฉัน")', () => {
  const myCredit = () => strip('features/payments/MyCreditPage.tsx');
  const router = () => strip('features/payments/admin/CreditWalletPage.tsx');

  it('uses Astryx layout/typography, no raw tags/hex/inline style', () => {
    const ui = myCredit();
    expect(ui).not.toMatch(/<(?:div|p|span|h1|h2)\b/);
    expect(ui).not.toMatch(/style=\{|xstyle=|#[0-9a-fA-F]{6}\b/);
    for (const component of ['Card', 'Heading', 'HStack', 'Text', 'VStack', 'Banner', 'Button']) {
      expect(ui).toContain(`@astryxdesign/core/${component}`);
    }
  });

  it('reads credit via the existing self-service action, no new query/RPC', () => {
    const ui = myCredit();
    expect(ui).toContain("from '@/server/actions/credit'");
    expect(ui).toContain('getMyCredit(gangId)');
    expect(ui).not.toMatch(/supabaseServer|supabaseAdmin|\.from\(['"]credit_/);
  });

  it('never shows an auto-apply-credit toggle — that is unconditional DB-trigger behavior, not a setting', () => {
    const ui = myCredit();
    expect(ui).not.toMatch(/TogRow|CheckboxInput|<input/);
    expect(ui).not.toMatch(/ใช้เครดิตอัตโนมัติตอนจ่าย/);
  });

  it('CreditWalletPage routes plain members (credit.read.self only) to MyCreditPage instead of redirecting them away', () => {
    const ui = router();
    expect(ui).toContain('MyCreditPage');
    expect(ui).toMatch(/credit\.read\.self/);
    // admin path (credit.read.other) is untouched — still gets the full CreditWallet tool
    expect(ui).toContain('<CreditWallet');
  });
});
