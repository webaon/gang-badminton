import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const strip = (path: string) =>
  readFileSync(path, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');

describe('WO-6.7b /gangs — my gang list (hi-fi #59 row pattern)', () => {
  const page = () => strip('app/gangs/page.tsx');

  it('uses Astryx layout/typography, no raw h1/h2/ul li tags', () => {
    const ui = page();
    expect(ui).not.toMatch(/<h[12]\b/);
    expect(ui).not.toMatch(/<(?:ul|li)\b/);
    expect(ui).not.toMatch(/style=\{|xstyle=|#[0-9a-fA-F]{6}\b/);
    for (const component of ['Card', 'Heading', 'HStack', 'Text', 'VStack']) {
      expect(ui).toContain(`@astryxdesign/core/${component}`);
    }
  });

  it('each row shows name + translated role, no computed stats that need a new query', () => {
    const ui = page();
    expect(ui).toContain('ROLE_LABELS');
    expect(ui).toContain('เจ้าของก๊วน');
    // #59 hi-fi shows member count / next-session / outstanding-balance per gang — none of
    // those are in the existing gang_members+gangs query, so none of them render (no new
    // backend per this WO). Only name/area/role, which the page already fetched before.
    expect(ui).not.toMatch(/สมาชิก\s*\d|นัดถัดไป|ค้าง\s*฿/);
  });

  it('keeps createGang() e2e helper working: same field labels + button on this page', () => {
    const ui = page();
    expect(ui).toContain('<CreateGangForm');
    // helpers.ts createGang() fills 'ชื่อก๊วน' + clicks 'สร้างก๊วน' directly on /gangs —
    // that markup lives inside CreateGangForm itself (untouched), just confirming it's
    // still mounted directly on this page, not moved behind a link/second page.
  });

  it('discovery entry point (WO-3.E) still present, untouched', () => {
    expect(page()).toContain('href="/discover"');
  });
});
