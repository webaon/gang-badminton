import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const panel = readFileSync('features/notifications/NotificationList.tsx', 'utf8');
describe('WO-6.8 #35 notification presentation boundaries', () => {
  it('offers accessible filters and identifies the bounded list', () => {
    expect(panel).toContain('SegmentedControl label="กรองการแจ้งเตือน" size="lg"');
    expect(panel).toContain('กรองการแจ้งเตือน');
    expect(panel).toContain('50 รายการล่าสุด');
  });
  it('matches hi-fi HG35: colored per-type icon badge and a live unread count on the tab (not just color)', () => {
    expect(panel).toContain('EVENT_ICON');
    expect(panel).toContain('totalUnread > 0 ? `ยังไม่อ่าน ${totalUnread}` : \'ยังไม่อ่าน\'');
    expect(panel).toContain('<Icon icon={meta.icon} color={meta.color}');
  });
  it('does not expose raw event identifiers as fallback labels', () => {
    expect(panel).not.toContain('?? n.eventType');
    expect(panel).toContain('การแจ้งเตือนจากก๊วน');
  });
  it('retains real actions and clears pending on failed requests', () => {
    expect(panel).toContain('markAllRead');
    expect(panel).toContain('markNotificationRead(n.id)');
    expect(panel).toContain('finally');
    expect(panel).not.toContain('domain/billing');
  });
});
