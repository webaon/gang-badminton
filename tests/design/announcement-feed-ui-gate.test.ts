import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const feed = readFileSync('features/announcements/AnnouncementFeed.tsx', 'utf8');
const panel = readFileSync('features/announcements/AnnouncementsPanel.tsx', 'utf8');

describe('WO-6.8 #36 announcement feed boundaries', () => {
  it('shows author, time and image count — no like/comment/read engagement features', () => {
    const body = feed.slice(feed.indexOf('export function AnnouncementFeed'));
    expect(feed).toContain('Avatar');
    expect(feed).toContain('แนบรูป');
    expect(body).not.toMatch(/ถูกใจ|like|comment|ความเห็น|อ่านแล้ว/);
  });
  it('labels every announcement author as admin without an extra role query', () => {
    expect(feed).toContain('· แอดมิน');
    expect(feed).not.toContain('gang_members');
  });
  it('is presentational — no domain/billing import, no money formatting', () => {
    expect(feed).not.toContain('domain/billing');
    expect(feed).not.toMatch(/฿|toLocaleString/);
  });
  it('admin management is reused via a renderActions slot, not duplicated markup', () => {
    expect(panel).toContain('AnnouncementFeed');
    expect(panel).toContain('renderActions');
    expect(panel).not.toContain('<ul');
  });
});
