import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LeaveGangButton } from '@/features/gangs/LeaveGangButton';
import { LEAVE_GANG_REASONS } from '@/domain/gangs/leave-gang-error';
import { leaveNotice } from '@/domain/gangs/leave-notice';
import { errorText } from '@/lib/i18n/error-text';

// Pure shallow harness: no DOM, server imports, credentials or framework runtime.
const hooks = vi.hoisted(() => ({ slots: [] as unknown[], cursor: 0 }));
const action = vi.hoisted(() => vi.fn());
vi.mock('@/server/actions/members', () => ({ leaveGang: action }));
vi.mock('@astryxdesign/core/AlertDialog', () => ({ AlertDialog: 'AlertDialog' }));
vi.mock('@astryxdesign/core/Banner', () => ({ Banner: 'Banner' }));
vi.mock('@astryxdesign/core/Button', () => ({ Button: 'Button' }));
vi.mock('@astryxdesign/core/VStack', () => ({ VStack: 'VStack' }));
vi.mock('@astryxdesign/core/Text', () => ({ Text: 'Text' }));
vi.mock('react', async importOriginal => ({
  ...await importOriginal<typeof import('react')>(),
  useState(initial: unknown) {
    const slot = hooks.cursor++;
    if (!(slot in hooks.slots)) hooks.slots[slot] = initial;
    return [hooks.slots[slot], (value: unknown) => { hooks.slots[slot] = value; }];
  },
  useRef(initial: unknown) {
    const slot = hooks.cursor++;
    if (!(slot in hooks.slots)) hooks.slots[slot] = { current: initial };
    return hooks.slots[slot];
  },
}));

type Node = React.ReactElement<Record<string, unknown>>;
function nodes(value: unknown): Node[] {
  if (Array.isArray(value)) return value.flatMap(nodes);
  if (!React.isValidElement<Record<string, unknown>>(value)) return [];
  return [value, ...nodes(value.props.children)];
}
function render(timezone?: string) {
  hooks.cursor = 0;
  return nodes(LeaveGangButton({ gangId: 'gang-123', timezone }));
}
function get(tree: Node[], type: string, label?: string): Record<string, unknown> {
  const node = tree.find(n => n.type === type && (label === undefined || n.props.label === label));
  expect(node, `${type} ${label ?? ''}`).toBeDefined();
  return node!.props;
}
const click = (props: Record<string, unknown>, key = 'onClick') => (props[key] as () => unknown)();
const read = (path: string) => readFileSync(fileURLToPath(new URL(`../../${path}`, import.meta.url)), 'utf8');
const source = () => read('features/gangs/LeaveGangButton.tsx').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');

beforeEach(() => {
  hooks.slots = [];
  hooks.cursor = 0;
  action.mockReset();
  vi.stubGlobal('React', React);
});

afterEach(() => vi.unstubAllGlobals());

describe('LeaveGangButton — mocked UI contract', () => {
  it('uses Astryx only and has no refresh, transfer, queries, money math or raw error logs', () => {
    const text = source();
    expect(text).toContain("'use client'");
    expect(text).toContain("@astryxdesign/core/AlertDialog");
    expect(text).toContain('leaveGang(gangId)');
    expect(text).toContain('errorText({ code: result.error.code })');
    expect(text).toMatch(/try\s*\{/);
    expect(text).toMatch(/catch\s*\{/);
    expect(text).toMatch(/finally\s*\{/);
    expect(text).not.toMatch(/<div\b|<span\b|style=\{|xstyle=|stylex\.create/);
    expect(text).not.toMatch(/router|\.refresh\(|\.push\(|\.replace\(|location\.|useEffect|setTimeout/);
    expect(text).not.toMatch(/transferGangOwnership|preview|supabase|\.from\(|\.rpc\(/i);
    expect(text).not.toMatch(/\.message\b|console\.|JSON\.stringify|role\s*===|Date\.now/);
    expect(text).not.toMatch(/\bNumber\(|parseFloat\(|parseInt\(|\.toFixed\(|\.reduce\(/);
    expect(text).not.toMatch(/from\s+['"][^'"]*(?:domain\/billing|@radix|@mui|@chakra)/);
    for (const field of ['outstandingAmount', 'creditApplied', 'creditBalance']) {
      expect(text).toContain(`baht(summary.${field})`);
    }
    const domain = read('domain/gangs/leave-notice.ts').replace(/\/\*[\s\S]*?\*\//g, '');
    expect(domain).not.toMatch(/from\s+['"](?:next|react|@supabase|@\/server|@\/lib)/);
    expect(domain).not.toMatch(/Date\.now|setHours|setTime|cutoff_hours|\.message|\.role/);
  });

  it('does not submit while confirmation is closed', async () => {
    await click(get(render(), 'AlertDialog'), 'onAction');
    expect(action).not.toHaveBeenCalled();
  });

  it('preserves zero summaries instead of hiding them as falsy values', async () => {
    action.mockResolvedValue({ success: true, data: {
      memberId: 'member-123', cancelledRegistrations: 0, outstandingCharges: 0,
      outstandingAmount: '0.00', creditApplied: '0.00', creditBalance: '0.00',
    } });
    click(get(render(), 'Button', 'ออกจากก๊วน'));
    await click(get(render(), 'AlertDialog'), 'onAction');
    const rows = render().filter(node => node.type === 'Text').map(node => node.props.children);
    expect(rows).toContainEqual(['ยกเลิกการลงชื่อแล้ว: ', 0, ' รายการ']);
    expect(rows).toContainEqual(['รายการหนี้ค้าง: ', 0, ' รายการ']);
    expect(rows).toContainEqual(['ยอดค้างหลังหักเครดิต: ', '฿0.00']);
    expect(rows).toContainEqual(['เครดิตที่ใช้ชำระหนี้ตอนออก: ', '฿0.00']);
    expect(rows).toContainEqual(['เครดิตคงเหลือ: ', '฿0.00']);
  });

  it('allows a fresh confirmed retry after a returned RETRY and clears the previous error', async () => {
    action.mockResolvedValueOnce({ success: false, error: { code: 'NOT_FOUND', reason: 'RETRY' } });
    click(get(render(), 'Button', 'ออกจากก๊วน'));
    await click(get(render(), 'AlertDialog'), 'onAction');
    expect(get(render(), 'Banner').title).toContain('ลองออกจากก๊วนอีกครั้ง');
    action.mockResolvedValueOnce({ success: true, data: {
      memberId: 'member-123', cancelledRegistrations: 1, outstandingCharges: 0,
      outstandingAmount: '0.00', creditApplied: '0.00', creditBalance: '0.00',
    } });
    click(get(render(), 'Button', 'ออกจากก๊วน'));
    await click(get(render(), 'AlertDialog'), 'onAction');
    expect(get(render(), 'Banner').status).toBe('success');
    expect(action).toHaveBeenCalledTimes(2);
  });

  it.each(LEAVE_GANG_REASONS)('shows reason %s from the action and clears pending', async reason => {
    const error = { code: 'VALIDATION_ERROR', message: 'รายละเอียดลับ SECRET', reason,
      reasonMeta: { startsAt: '2026-11-22T12:00:00Z', cutoffAt: 'invalid', secret: 'SECRET' } };
    action.mockResolvedValue({ success: false, error });
    click(get(render('UTC'), 'Button', 'ออกจากก๊วน'));
    await click(get(render('UTC'), 'AlertDialog'), 'onAction');
    const tree = render('UTC');
    expect(get(tree, 'Banner').title).toBe(leaveNotice(error, errorText({ code: error.code }), 'UTC'));
    expect(JSON.stringify(tree)).not.toContain('SECRET');
    expect(get(tree, 'AlertDialog').isOpen).toBe(false);
    expect(get(tree, 'Button', 'ออกจากก๊วน').isDisabled).toBe(false);
  });

  it.each(['VALIDATION_ERROR', 'FORBIDDEN', 'UNAUTHENTICATED', 'INTERNAL_ERROR'])('falls back to translated code %s without inspecting message', async code => {
    action.mockResolvedValue({ success: false, error: { code, message: 'เจ้าของก๊วนคนสุดท้าย SECRET' } });
    click(get(render(), 'Button', 'ออกจากก๊วน'));
    await click(get(render(), 'AlertDialog'), 'onAction');
    expect(get(render(), 'Banner').title).toBe(errorText({ code }));
    expect(JSON.stringify(render())).not.toContain('SECRET');
  });

  it('handles a thrown network error generically, clears loading, and never exposes the exception', async () => {
    action.mockRejectedValue(new Error('SECRET network internals'));
    click(get(render(), 'Button', 'ออกจากก๊วน'));
    await expect(Promise.resolve(click(get(render(), 'AlertDialog'), 'onAction'))).resolves.toBeUndefined();
    const tree = render();
    expect(get(tree, 'Banner').title).toContain('การเชื่อมต่อขัดข้อง');
    expect(get(tree, 'Banner').title).toContain('ไม่สามารถยืนยันผล');
    expect(JSON.stringify(tree)).not.toContain('SECRET');
    expect(get(tree, 'AlertDialog').isActionLoading).toBe(false);
    expect(get(tree, 'Button', 'ออกจากก๊วน').isDisabled).toBe(true);
    expect(get(tree, 'AlertDialog').isOpen).toBe(false);
  });

  it('submits once and preserves every returned summary value until explicit navigation', async () => {
    const summary = {
      memberId: 'member-123', cancelledRegistrations: 3, outstandingCharges: 2,
      outstandingAmount: '12345678901234567890.12', creditApplied: '1500.05', creditBalance: '9.90',
    };
    let resolve!: (result: { success: true; data: typeof summary }) => void;
    action.mockReturnValue(new Promise(done => { resolve = done; }));
    click(get(render(), 'Button', 'ออกจากก๊วน'));
    const dialog = get(render(), 'AlertDialog');
    const pending = click(dialog, 'onAction');
    click(dialog, 'onAction');
    expect(action).toHaveBeenCalledExactlyOnceWith('gang-123');
    const loading = get(render(), 'AlertDialog');
    expect(loading.isActionLoading).toBe(true);
    (loading.onOpenChange as (open: boolean) => void)(false);
    expect(get(render(), 'AlertDialog').isOpen).toBe(true);
    resolve({ success: true, data: summary });
    await pending;
    const tree = render();
    const text = JSON.stringify(tree.map(node => node.props));
    expect(text).toContain('ออกจากก๊วนแล้ว');
    expect(text).toContain('฿12,345,678,901,234,567,890.12');
    expect(text).toContain('฿1,500.05');
    expect(text).toContain('฿9.90');
    expect(text).toContain('รายการหนี้ค้าง:');
    expect(text).toContain('ยกเลิกการลงชื่อแล้ว:');
    expect(text).toContain('2');
    expect(text).toContain('3');
    expect(text).toContain('ติดต่อแอดมิน');
    expect(get(tree, 'Button', 'กลับไปหน้าก๊วน').href).toBe('/gangs');
    expect(tree.some(node => node.props.label === 'ออกจากก๊วน')).toBe(false);
    expect(JSON.stringify(render().map(node => node.props))).toBe(text);
    await click(dialog, 'onAction');
    expect(action).toHaveBeenCalledTimes(1);
  });

  it('asks for Thai Astryx confirmation, with no pre-exit numeric preview or mutation on open/cancel', () => {
    let tree = render();
    expect(action).not.toHaveBeenCalled();
    expect(get(tree, 'AlertDialog').isOpen).toBe(false);
    click(get(tree, 'Button', 'ออกจากก๊วน'));
    tree = render();
    const dialog = get(tree, 'AlertDialog');
    expect(dialog.isOpen).toBe(true);
    expect(dialog.title).toBe('ออกจากก๊วนนี้?');
    expect(dialog.actionLabel).toBe('ยืนยันออกจากก๊วน');
    expect(dialog.cancelLabel).toBe('ยังไม่ออก');
    expect(dialog.description).toContain('ยอดค้าง');
    expect(dialog.description).not.toMatch(/[0-9฿]/);
    (dialog.onOpenChange as (open: boolean) => void)(false);
    expect(get(render(), 'AlertDialog').isOpen).toBe(false);
    expect(action).not.toHaveBeenCalled();
  });
});
