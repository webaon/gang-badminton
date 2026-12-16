import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const panel = readFileSync('features/announcements/AnnouncementsPanel.tsx', 'utf8');
const domain = readFileSync('domain/announcements/announcement-view.ts', 'utf8');
const page = readFileSync('app/gangs/[gangId]/announcements/page.tsx', 'utf8');

describe('WO-6.8 #37 announcement composer boundaries (hi-fi HG37)', () => {
  it('shows real "ส่งถึง" state, not client-controllable toggles for channels it cannot configure', () => {
    expect(panel).toContain('แจ้งเตือนในแอป');
    expect(panel).toContain('ส่งเข้า LINE OA');
    expect(panel).toContain('lineConnected');
    // ไม่มี toggle/onChange ควบคุมช่องส่งเอง — publish_announcement() ตัดสินใจทั้งหมด
    expect(panel).not.toMatch(/TogRow|Toggle[^C]/);
  });
  it('sources the LINE connection flag from the existing lineStatus() action, no new RPC', () => {
    expect(page).toContain("from '@/server/actions/line'");
    expect(page).toContain('lineStatus(gangId)');
  });
  it('validates attached images against the real announcement-images bucket limits (5MB, jpeg/png/webp)', () => {
    expect(domain).toContain('5 * 1024 * 1024');
    expect(domain).toContain('image/jpeg');
    expect(domain).not.toContain('application/pdf');
  });
  it('is presentational — no domain/billing import, no money formatting, no fabricated pin feature', () => {
    expect(panel).not.toContain('domain/billing');
    expect(panel).not.toMatch(/฿|toLocaleString/);
    expect(panel).not.toContain('ปักหมุด');
  });
  it('reuses AnnouncementFeed for the live preview instead of duplicating the post card markup', () => {
    expect(panel).toContain('<AnnouncementFeed items={[{');
  });
});
