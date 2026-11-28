import React, { type ReactElement, type ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NotificationList, type NotificationRow } from '@/features/notifications/NotificationList';
import NotificationsPage from '@/app/notifications/page';
import { StatePanel } from '@/components/ui/StatePanel';
import { actionError } from '@/lib/i18n/error-text';

// Exercise real component element trees and handlers; only hook/action/query seams are replaced.
const h = vi.hoisted(() => ({
  slots: [] as unknown[], cursor: 0, refresh: vi.fn(), one: vi.fn(), all: vi.fn(),
  auth: vi.fn(), server: vi.fn(), from: vi.fn(), select: vi.fn(), eq: vi.fn(),
  neq: vi.fn(), order: vi.fn(), limit: vi.fn(), is: vi.fn(),
}));
vi.mock('react', async (original) => ({
  ...await original<typeof import('react')>(),
  useState: (initial: unknown) => {
    const i = h.cursor++;
    if (!(i in h.slots)) h.slots[i] = initial;
    return [h.slots[i], (next: unknown) => {
      h.slots[i] = typeof next === 'function' ? next(h.slots[i]) : next;
    }];
  },
  useRef: (initial: unknown) => {
    const i = h.cursor++;
    if (!(i in h.slots)) h.slots[i] = { current: initial };
    return h.slots[i];
  },
}));
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: h.refresh }) }));
vi.mock('@/server/actions/notifications', () => ({ markNotificationRead: h.one, markAllRead: h.all }));
vi.mock('@/lib/supabase/auth', () => ({ requireUser: h.auth }));
vi.mock('@/lib/supabase/server', () => ({ supabaseServer: h.server }));

type Props = {
  children?: ReactNode; label?: string; title?: string; value?: string; as?: string;
  isDisabled?: boolean; 'aria-busy'?: boolean; items?: NotificationRow[]; totalUnread?: number;
  tone?: string; actions?: { label: string; href?: string }[];
  onClick?: () => Promise<unknown> | void; onChange?: (value: string) => void;
};
function nodes(tree: ReactNode): ReactElement<Props>[] {
  if (Array.isArray(tree)) return tree.flatMap(nodes);
  if (!React.isValidElement<Props>(tree)) return [];
  return [tree, ...nodes(tree.props.children)];
}
function text(tree: ReactNode): string {
  if (Array.isArray(tree)) return tree.map(text).join('');
  if (React.isValidElement<Props>(tree)) return text(tree.props.children);
  return typeof tree === 'string' || typeof tree === 'number' ? String(tree) : '';
}
function control(tree: ReactNode, label: string) {
  const found = nodes(tree).find((n) => n.props.label === label);
  expect(found, label).toBeDefined();
  return found!.props;
}
const rows: NotificationRow[] = [
  ['opened', 'session.opened', null], ['due', 'payment.due', null],
  ['overdue', 'payment.overdue', '2026-01-02T00:00:00Z'],
  ['promoted', 'waitlist.promoted', null], ['reminder', 'session.reminder', '2026-01-02T00:00:00Z'],
  ['announcement', 'announcement.published', null], ['unknown', 'private.unknown_event', null],
].map(([id, eventType, readAt]) => ({
  id: id!, eventType: eventType!, readAt, sessionTitle: `title-${id}`, createdAt: '2026-01-01T00:00:00Z',
}));
function render(items = rows, totalUnread = items.filter((r) => r.readAt === null).length) {
  h.cursor = 0; return NotificationList({ items, totalUnread });
}
function ids(tree: ReactNode) { return nodes(tree).filter((n) => n.props.as === 'li').map((n) => n.key); }
function banners(tree: ReactNode) { return nodes(tree).filter((n) => n.props.title).map((n) => n.props.title); }
function execute(tree: ReactNode, kind: 'one' | 'all') {
  return control(tree, kind === 'one' ? 'อ่านแล้ว' : 'อ่านทั้งหมด').onClick!();
}
beforeEach(() => {
  vi.resetAllMocks(); h.slots = []; h.cursor = 0;
  h.one.mockResolvedValue({ success: true }); h.all.mockResolvedValue({ success: true });
  h.auth.mockResolvedValue({ id: 'viewer-exact-id' });
  const query = { select: h.select, eq: h.eq, neq: h.neq, order: h.order, limit: h.limit, is: h.is };
  for (const fn of [h.from, h.select, h.eq, h.neq, h.order]) fn.mockReturnValue(query);
  h.server.mockResolvedValue({ from: h.from }); h.limit.mockResolvedValue({ data: [], error: null });
  h.is.mockResolvedValue({ count: 0, error: null });
});

describe('WO-6.8 #35 offline notification behavior', () => {
  it('offers four filters, preserves exact membership and labels the bounded unread count', () => {
    const tree = render();
    expect(nodes(tree).filter((n) => n.props.value && n.props.label !== 'กรองการแจ้งเตือน')
      .map((n) => [n.props.value, n.props.label])).toEqual([
      ['all', 'ทั้งหมด'], ['unread', 'ยังไม่อ่าน 5'], ['money', 'เงิน'], ['session', 'นัด'],
    ]);
    const expected = {
      all: rows.map((r) => r.id), unread: ['opened', 'due', 'promoted', 'announcement', 'unknown'],
      money: ['due', 'overdue'], session: ['opened', 'promoted', 'reminder'],
    };
    for (const [filter, members] of Object.entries(expected)) {
      control(render(), 'กรองการแจ้งเตือน').onChange!(filter);
      expect(ids(render())).toEqual(members);
      expect(text(render())).toContain('แสดง 50 รายการล่าสุด · ยังไม่อ่านในรายการนี้ 5');
    }
  });
  it('distinguishes empty data from an empty filter and resets to all', () => {
    expect(text(render([]))).toContain('ยังไม่มีการแจ้งเตือน');
    expect(nodes(render([])).some((n) => n.props.label === 'อ่านทั้งหมด')).toBe(false);
    const items = [rows[5]];
    control(render(items), 'กรองการแจ้งเตือน').onChange!('money');
    expect(text(render(items))).toContain('ไม่มีการแจ้งเตือนในหมวดนี้');
    control(render(items), 'ดูทั้งหมด').onClick!();
    expect(ids(render(items))).toEqual(['announcement']);
  });
  it('renders safe fallback text rather than raw unknown event types', () => {
    const tree = render();
    expect(text(tree)).toContain('การแจ้งเตือนจากก๊วน');
    expect(text(tree)).not.toContain('private.unknown_event');
    expect(text(tree)).toContain('เปิดรับสมัครนัดใหม่');
    expect(nodes(tree).filter((n) => n.props.label === 'อ่านแล้ว')).toHaveLength(5);
  });
  it('marks the clicked exact ID, not the first item, and refreshes only after success', async () => {
    const target = nodes(render()).find((n) => n.key === 'due')!;
    await control(target, 'อ่านแล้ว').onClick!();
    expect(h.one).toHaveBeenCalledExactlyOnceWith('due');
    expect(h.all).not.toHaveBeenCalled(); expect(h.refresh).toHaveBeenCalledTimes(1);
  });
  it('marks all with no client identity or filtered ID payload', async () => {
    control(render(), 'กรองการแจ้งเตือน').onChange!('money');
    await execute(render(), 'all');
    expect(h.all).toHaveBeenCalledExactlyOnceWith();
    expect(h.one).not.toHaveBeenCalled(); expect(h.refresh).toHaveBeenCalledTimes(1);
  });
  it.each(['one', 'all'] as const)('maps %s failures safely, releases pending and permits retry', async (kind) => {
    const error = { code: 'INTERNAL_ERROR', message: 'private SQL detail' };
    h[kind].mockResolvedValueOnce({ success: false, error });
    await execute(render(), kind);
    expect(banners(render())).toEqual([actionError(error)]);
    expect(banners(render()).join('')).not.toContain(error.message);
    expect(h.refresh).not.toHaveBeenCalled();
    expect(render().props['aria-busy']).toBe(false);
    await execute(render(), kind);
    expect(h.refresh).toHaveBeenCalledTimes(1); expect(banners(render())).toEqual([]);
  });
  it.each(['one', 'all'] as const)('recovers from %s network rejection without exposing transport details', async (kind) => {
    h[kind].mockRejectedValueOnce(new Error('private network detail'));
    await execute(render(), kind);
    expect(banners(render())).toEqual(['เชื่อมต่อไม่สำเร็จ กรุณาลองอีกครั้ง']);
    expect(h.refresh).not.toHaveBeenCalled();
    expect(control(render(), 'อ่านทั้งหมด').isDisabled).toBe(false);
    await execute(render(), kind);
    expect(h[kind]).toHaveBeenCalledTimes(2); expect(h.refresh).toHaveBeenCalledTimes(1);
  });
  it.each(['one', 'all'] as const)('deduplicates %s and cross-action clicks before rerender while pending', async (kind) => {
    let finish!: (result: { success: boolean }) => void;
    h[kind].mockImplementationOnce(() => new Promise((resolve) => { finish = resolve; }));
    const tree = render();
    const first = execute(tree, kind);
    await execute(tree, kind); await execute(tree, kind === 'one' ? 'all' : 'one');
    expect(h[kind]).toHaveBeenCalledTimes(1);
    expect(h[kind === 'one' ? 'all' : 'one']).not.toHaveBeenCalled();
    expect(h.refresh).not.toHaveBeenCalled(); expect(render().props['aria-busy']).toBe(true);
    for (const n of nodes(render()).filter((n) => ['อ่านแล้ว', 'อ่านทั้งหมด'].includes(n.props.label ?? ''))) {
      expect(n.props.isDisabled).toBe(true);
    }
    finish({ success: true }); await first;
    expect(render().props['aria-busy']).toBe(false); expect(h.refresh).toHaveBeenCalledTimes(1);
  });
});

describe('notification server page query boundary', () => {
  it('keeps the authenticated in-app nonfailed latest-50 query and true empty list', async () => {
    const tree = await NotificationsPage();
    expect(h.auth).toHaveBeenCalledExactlyOnceWith('/notifications');
    expect(h.from).toHaveBeenCalledTimes(2);
    expect(h.from).toHaveBeenNthCalledWith(1, 'notifications');
    expect(h.from).toHaveBeenNthCalledWith(2, 'notifications');
    expect(h.select).toHaveBeenNthCalledWith(1, 'id, event_type, payload, created_at, read_at, status');
    expect(h.select).toHaveBeenNthCalledWith(2, 'id', { count: 'exact', head: true });
    expect(h.eq.mock.calls).toEqual([
      ['recipient_id', 'viewer-exact-id'], ['channel', 'in_app'],
      ['recipient_id', 'viewer-exact-id'], ['channel', 'in_app'],
    ]);
    expect(h.neq).toHaveBeenCalledTimes(2);
    expect(h.neq).toHaveBeenNthCalledWith(1, 'status', 'failed');
    expect(h.neq).toHaveBeenNthCalledWith(2, 'status', 'failed');
    expect(h.order).toHaveBeenCalledExactlyOnceWith('created_at', { ascending: false });
    expect(h.limit).toHaveBeenCalledExactlyOnceWith(50);
    expect(h.is).toHaveBeenCalledExactlyOnceWith('read_at', null);
    const list = nodes(tree).find((n) => n.type === NotificationList);
    expect(list?.props.items).toEqual([]);
    expect(list?.props.totalUnread).toBe(0);
    expect(nodes(tree).some((n) => n.type === StatePanel)).toBe(false);
    expect(text(render(list!.props.items!, list!.props.totalUnread!))).toContain('ยังไม่มีการแจ้งเตือน');
  });
  it('maps successful query rows without changing identity or read status', async () => {
    h.limit.mockResolvedValueOnce({ data: [{ id: 'exact-row', event_type: 'payment.due',
      payload: { session_title: 'รอบเย็น' }, created_at: rows[0].createdAt, read_at: null }], error: null });
    const list = nodes(await NotificationsPage()).find((n) => n.type === NotificationList);
    expect(list?.props.items).toEqual([{ id: 'exact-row', eventType: 'payment.due',
      sessionTitle: 'รอบเย็น', createdAt: rows[0].createdAt, readAt: null }]);
  });
  it('sources the displayed unread count from the dedicated count query, not from the capped 50-row list', async () => {
    // 1 row loaded is unread, but the true total-unread count query says 12 — the UI must show 12, not 1.
    h.limit.mockResolvedValueOnce({ data: [{ id: 'exact-row', event_type: 'payment.due',
      payload: { session_title: 'รอบเย็น' }, created_at: rows[0].createdAt, read_at: null }], error: null });
    h.is.mockResolvedValueOnce({ count: 12, error: null });
    const tree = await NotificationsPage();
    const list = nodes(tree).find((n) => n.type === NotificationList);
    expect(list?.props.items).toHaveLength(1);
    expect(list?.props.totalUnread).toBe(12);
    const rendered = render(list!.props.items!, list!.props.totalUnread!);
    expect(control(rendered, 'กรองการแจ้งเตือน')).toBeDefined();
    const tab = nodes(rendered).find((n) => n.props.value === 'unread');
    expect(tab?.props.label).toBe('ยังไม่อ่าน 12');
    expect(text(rendered)).toContain('ยังไม่อ่านในรายการนี้ 1');
  });
  it.each([null, []])('does not masquerade query error with data %j as an empty inbox', async (data) => {
    h.limit.mockResolvedValueOnce({ data, error: { code: 'XX000', message: 'private database detail' } });
    const tree = await NotificationsPage();
    expect(nodes(tree).filter((n) => n.type === NotificationList)).toHaveLength(0);
    const panels = nodes(tree).filter((n) => n.type === StatePanel);
    expect(panels).toHaveLength(1);
    expect(panels[0].props).toMatchObject({ tone: 'error', title: 'โหลดการแจ้งเตือนไม่สำเร็จ' });
    expect(panels[0].props.actions).toEqual(expect.arrayContaining([
      expect.objectContaining({ label: 'ลองใหม่', href: '/notifications' }),
    ]));
    expect(JSON.stringify(tree)).not.toContain('private database detail');
    expect(text(tree)).not.toContain('ยังไม่มีการแจ้งเตือน');
  });
});
