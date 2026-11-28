import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const strip = (path: string) =>
  readFileSync(path, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');

describe('WO-6.7 landing hero (hi-fi 01)', () => {
  const hero = () => strip('features/landing/LandingHero.tsx');

  it('uses Astryx layout/typography and the forced dark theme region, no raw layout tags', () => {
    const ui = hero();
    expect(ui).not.toMatch(/<(?:p|span)\b/);
    // One raw <div> is allowed: a purely decorative, content-free background
    // circle (hi-fi HA01's blurred corner shape) — not a real component, so
    // Tailwind leftover-layout is the right tool; must carry no text/children.
    const divs = ui.match(/<div\b[^>]*\/>/g) ?? [];
    expect(divs).toHaveLength(1);
    expect(divs[0]).toMatch(/aria-hidden/);
    expect(ui.replace(divs[0] ?? '', '')).not.toMatch(/<div\b/);
    expect(ui).not.toMatch(/style=\{|xstyle=|#[0-9a-fA-F]{6}\b/);
    for (const component of ['VStack', 'HStack', 'Heading', 'Text', 'Icon', 'Button', 'Link']) {
      expect(ui).toContain(`@astryxdesign/core/${component}`);
    }
    expect(ui).toContain('DarkThemeRegion');
  });

  it('exposes the three onboarding CTAs with no query/mutation/local state', () => {
    const ui = hero();
    // 'use client' is required here (not state leakage): NAV_ICONS carries
    // function-component icons into Astryx's client-only <Icon>, which Next.js
    // cannot serialize across the Server->Client boundary from a bare Server
    // Component — see fix commit 0821775 (build failure on `next build`).
    expect(ui).not.toMatch(/supabase|\.from\(|\.rpc\(|useState|useEffect/);
    expect(ui).toContain('href="/sign-up"');
    expect(ui).toContain('href="/sign-in"');
    expect(ui).toContain('href="/discover"');
  });

  it('shows the Gang Badminton wordmark, not BadGame (hi-fi image still says BadGame)', () => {
    const ui = hero();
    expect(ui).toContain('Gang Badminton');
    expect(ui).not.toMatch(/BadGame/);
  });

  it('reuses NAV_ICONS for highlight #1 and the two newly-approved icons for #2/#3', () => {
    const ui = hero();
    expect(ui).toContain("from '@/components/ui/NavIcons'");
    expect(ui).toMatch(/NAV_ICONS\.users/);
    expect(ui).toMatch(/LIGHTBULB_ICON/);
    expect(ui).toMatch(/RECEIPT_ICON/);
  });

  it('CTA hierarchy matches HA01: signup = inverse-filled (AA-verified), login = outline', () => {
    const ui = hero();
    expect(ui).toMatch(/href="\/sign-up"[^/]*variant="inverse"/);
    expect(ui).toMatch(/href="\/sign-in"[^/]*variant="secondary"/);
  });

  it('wires the hero into the static landing page without a dynamic opt-in', () => {
    const page = strip('app/page.tsx');
    expect(page).toContain('LandingHero');
    expect(page).not.toMatch(/dynamic\s*=\s*['"]force-dynamic['"]/);
    expect(page).not.toMatch(/cookies\(\)|headers\(\)|supabaseServer\(/);
  });

  it('matches hi-fi HA01: hero-only page, no stats/feature-grid/empty-state cards, no "กำไร"', () => {
    const page = strip('app/page.tsx');
    expect(page).not.toMatch(/กำไร/);
    expect(page).not.toMatch(/ระบบทำอะไรให้บ้าง/);
    expect(page).not.toMatch(/ยังไม่มีก๊วน/);
    expect(page).not.toMatch(/platformHighlights|30 วันที่ผ่านมา/);
    expect(page).not.toMatch(/<Card\b/);
  });

  it('keeps the dark-region wrapper generic (client-only Theme nesting, no feature coupling)', () => {
    const wrapper = strip('components/ui/DarkThemeRegion.tsx');
    expect(wrapper).toContain("'use client'");
    expect(wrapper).toContain('mode="dark"');
    expect(wrapper).not.toMatch(/supabase|\.from\(|\.rpc\(/);
  });
});
