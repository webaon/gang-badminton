import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const strip = (path: string) =>
  readFileSync(path, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');

describe('WO-6.7 /start chooser (hi-fi HB06)', () => {
  const page = () => strip('app/start/page.tsx');

  it('uses Astryx layout, no raw layout tags or hardcoded hex', () => {
    const ui = page();
    expect(ui).not.toMatch(/<(?:div|p|span)\b/);
    expect(ui).not.toMatch(/style=\{|xstyle=|#[0-9a-fA-F]{6}\b/);
    for (const component of ['VStack', 'Heading', 'Text', 'Button', 'Card']) {
      expect(ui).toContain(`@astryxdesign/core/${component}`);
    }
  });

  it('requires auth and links out to /gangs/new and /discover without a join-by-code input', () => {
    const ui = page();
    expect(ui).toContain("requireUser('/start')");
    expect(ui).toContain('href="/gangs/new"');
    expect(ui).toContain('href="/discover"');
    expect(ui).not.toMatch(/joinByCode|เข้าร่วมด้วยรหัส|6.?หลัก/);
  });

  it('never imports or touches integrations-owned discovery feature files', () => {
    const ui = page();
    expect(ui).not.toMatch(/features\/discovery|searchGangs|requestToJoin/);
  });
});
