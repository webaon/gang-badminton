import { readFileSync } from 'node:fs';
import { describe, expect, it, vi, beforeEach } from 'vitest';

const strip = (path: string) =>
  readFileSync(path, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');

describe('WO-6.7 join-request detail (hi-fi HB08)', () => {
  it('uses Astryx layout/typography, no raw layout tags or hardcoded hex', () => {
    const ui = strip('features/discovery/JoinRequestDetail.tsx');
    expect(ui).not.toMatch(/<(?:div|p|span)\b/);
    expect(ui).not.toMatch(/#[0-9a-fA-F]{6}\b/);
    for (const component of ['VStack', 'Card', 'Heading', 'Text', 'Banner', 'Button']) {
      expect(ui).toContain(`@astryxdesign/core/${component}`);
    }
  });

  it('only offers cancel while pending and never fakes a decision reason', () => {
    const ui = strip('features/discovery/JoinRequestDetail.tsx');
    expect(ui).toContain("status === 'pending'");
    expect(ui).not.toMatch(/role\s*===|supabase|\.rpc\(/);
  });

  it('the thin page reuses existing join_requests RLS, no new table/RPC', () => {
    const page = strip('features/discovery/JoinRequestDetailPage.tsx');
    expect(page).toContain("from('join_requests')");
    expect(page).toContain(".eq('user_id', user.id)");
    expect(page).not.toMatch(/\.rpc\(/);
    expect(page).toContain('notFound()');
  });
});

describe('DiscoverPanel pending-request list links to the detail page', () => {
  beforeEach(() => {
    vi.resetModules();
  });

  it('routes each request to /discover/requests/[id] instead of cancelling inline', async () => {
    const source = strip('features/discovery/DiscoverPanel.tsx');
    expect(source).toContain('/discover/requests/${request.id}');
    expect(source).not.toContain('cancelJoinRequest');
  });
});
