import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const strip = (path: string) =>
  readFileSync(path, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');

describe('WO-6.7 welcome-to-gang (hi-fi HB09)', () => {
  const page = () => strip('features/gangs/WelcomeToGangPage.tsx');

  it('uses Astryx layout/typography and reuses the existing SessionListCard, no raw tags', () => {
    const ui = page();
    expect(ui).not.toMatch(/<(?:div|p|span)\b/);
    expect(ui).not.toMatch(/style=\{|xstyle=|#[0-9a-fA-F]{6}\b/);
    expect(ui).toContain("from '@/features/sessions/SessionListCard'");
    expect(ui).toContain("from '@/domain/sessions/member-view'");
  });

  it('never touches integrations-owned discovery feature files', () => {
    const ui = page();
    expect(ui).not.toMatch(/features\/discovery|join_requests|requestToJoin|cancelJoinRequest/);
  });

  it('cuts the two backend-less quick actions, replacing them with real existing routes', () => {
    const ui = page();
    expect(ui).not.toMatch(/ชวนเพื่อนเข้าก๊วน|ตั้งระดับฝีมือในก๊วนนี้|skill_level_id\s*[:=]/);
    expect(ui).toContain('href={`/gangs/${gangId}/sessions`}');
  });

  it('checks gang + own membership via RLS-scoped reads before rendering, no new RPC/table', () => {
    const ui = page();
    expect(ui).toContain("eq('user_id', user.id)");
    expect(ui).toContain('notFound()');
    expect(ui).not.toMatch(/\.rpc\(/);
  });

  it('never computes money/eligibility client-side (only reuses established session-card domain helpers)', () => {
    const ui = page();
    expect(ui).not.toMatch(/role\s*===|amountPerPerson|baht\(/);
  });

  it('thin route delegates to the feature component with no extra logic', () => {
    const route = strip('app/gangs/[gangId]/welcome/page.tsx');
    expect(route).toContain('WelcomeToGangPage');
    expect(route).toContain("dynamic = 'force-dynamic'");
  });
});
