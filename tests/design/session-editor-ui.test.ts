import { readFileSync } from 'node:fs';
import React, { type ReactNode, type ReactElement } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CreateSessionForm } from '@/features/sessions/CreateSessionForm';
import { actionError } from '@/lib/i18n/error-text';

// Pure element-tree harness: real UI handlers, mocked hooks/Astryx/transport; no DB or DOM.
const h = vi.hoisted(() => ({ slots: [] as unknown[], cursor: 0,
  create: vi.fn(), update: vi.fn(), transition: vi.fn(), refresh: vi.fn(), load: vi.fn() }));
vi.mock('react', async (original) => ({
  ...await original<typeof import('react')>(),
  useState: (initial: unknown) => {
    const i = h.cursor++;
    if (!(i in h.slots)) h.slots[i] = typeof initial === 'function' ? initial() : initial;
    return [h.slots[i], (next: unknown) => { h.slots[i] = typeof next === 'function' ? next(h.slots[i]) : next; }];
  },
  useRef: (initial: unknown) => {
    const i = h.cursor++;
    if (!(i in h.slots)) h.slots[i] = { current: initial };
    return h.slots[i];
  },
}));
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: h.refresh }) }));
vi.mock('@/server/actions/sessions', () => ({ createSession: h.create, updateSession: h.update, transitionSession: h.transition }));
vi.mock('@/server/sessions/edit-loader', () => ({ loadSessionEdit: h.load }));
vi.mock('@astryxdesign/core/Button', () => ({ Button: 'mock-button' }));
vi.mock('@astryxdesign/core/TextInput', () => ({ TextInput: 'mock-input' }));
vi.mock('@/features/sessions/SessionWallClock', async (original) => ({ ...await original<typeof import('@/features/sessions/SessionWallClock')>(), SessionWallClock: 'mock-datetime' }));
vi.mock('@astryxdesign/core/DateInput', () => ({ DateInput: 'mock-date' }));
vi.mock('@astryxdesign/core/Switch', () => ({ Switch: 'mock-switch' }));
vi.mock('@astryxdesign/core/FormLayout', () => ({ FormLayout: 'mock-layout' }));
vi.mock('@astryxdesign/core/Banner', () => ({ Banner: 'mock-banner' }));
vi.mock('@astryxdesign/core/VStack', () => ({ VStack: 'mock-vstack' }));
vi.mock('@astryxdesign/core/HStack', () => ({ HStack: 'mock-hstack' }));
vi.mock('@astryxdesign/core/Text', () => ({ Text: 'mock-text' }));
vi.mock('@astryxdesign/core/Heading', () => ({ Heading: 'mock-heading' }));
type Props = { children?: ReactNode; label?: string; title?: string; value?: unknown; href?: string;
  variant?: string; isDisabled?: boolean; isLoading?: boolean; className?: string; type?: string;
  onChange?: (value: string | boolean | undefined) => void; onClick?: () => Promise<void>;
  onSubmit?: (event: { preventDefault: () => void }) => Promise<void> };
function nodes(tree: ReactNode): ReactElement<Props>[] {
  if (Array.isArray(tree)) return tree.flatMap(nodes);
  return React.isValidElement<Props>(tree) ? [tree, ...nodes(tree.props.children)] : [];
}
function control(tree: ReactNode, label: string) {
  const node = nodes(tree).find((n) => n.props.label === label);
  expect(node, label).toBeDefined();
  return node!.props;
}
function submit(tree: ReactNode) {
  return nodes(tree).find((n) => n.props.onSubmit)!.props.onSubmit!({ preventDefault: vi.fn() });
}
function create(canOpen?: boolean) {
  h.cursor = 0;
  return CreateSessionForm({ ...{ gangId: 'g1', timezone: 'Asia/Bangkok', canOpen } });
}
function fillValidCreateTimes() {
  control(create(), 'เริ่ม (Asia/Bangkok)').onChange!('2027-01-31T23:40');
  control(create(), 'จบ (Asia/Bangkok)').onChange!('2027-02-01T00:20');
}
const source = (file: string) => readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
beforeEach(() => {
  h.slots = []; h.cursor = 0; vi.clearAllMocks();
  h.create.mockReset().mockResolvedValue({ success: true, data: { sessionId: 's1' } });
  h.transition.mockReset().mockResolvedValue({ success: true, data: { status: 'open' } });
  h.update.mockReset().mockResolvedValue({ success: true, data: { id: 's1' } });
});
const initial = { title: 'นัดจริง', venue: null, startsAtLocal: '2026-12-02T18:45:00', endsAtLocal: '2026-12-02T22:15:00', courtCount: 7, maxPlayers: 31, allowGuests: false };
async function edit(status = 'draft', canEdit = true) {
  const { EditSessionForm } = await import('@/features/sessions/EditSessionForm');
  h.cursor = 0;
  return EditSessionForm({ gangId: 'g1', sessionId: 's1', timezone: 'Asia/Bangkok', status, canEdit, initial });
}
describe('session editor UI (pure/mocked)', () => {
  it('propagates loader denial/read failure instead of rendering guessed values', async () => {
    const { EditSessionPage } = await import('@/features/sessions/EditSessionPage');
    const failure = new Error('loader denied or unavailable');
    h.load.mockRejectedValueOnce(failure);
    await expect(EditSessionPage({ gangId: 'g1', sessionId: 's1' })).rejects.toBe(failure);
    expect(h.update).not.toHaveBeenCalled();
  });
  it('sends changed edit fields and wallclock strings only, and rejects cleared dates', async () => {
    for (const [label, value] of [['ชื่อนัด', 'แก้แล้ว'], ['สนาม', 'สนาม B'], ['จำนวนคอร์ท', '5'], ['รับสูงสุด (คน)', '20'], ['เริ่ม (Asia/Bangkok)', '2026-12-05T19:00'], ['จบ (Asia/Bangkok)', '2026-12-05T22:00']] as const) control(await edit(), label).onChange!(value);
    control(await edit(), 'ให้ guest ลงชื่อได้').onChange!(true);
    await submit(await edit());
    expect(h.update).toHaveBeenCalledExactlyOnceWith('s1', { title: 'แก้แล้ว', venue: 'สนาม B', courtCount: 5, maxPlayers: 20, startsAtLocal: '2026-12-05T19:00', endsAtLocal: '2026-12-05T22:00', allowGuests: true });
    control(await edit(), 'เริ่ม (Asia/Bangkok)').onChange!('');
    await submit(await edit());
    expect(h.update).toHaveBeenCalledTimes(1);
  });
  it('keeps all owned UI free of unsupported mutations, money arithmetic and raw layout', () => {
    for (const file of ['CreateSessionForm', 'EditSessionForm', 'EditSessionPage']) {
      const ui = source(`features/sessions/${file}.tsx`);
      expect(ui).not.toMatch(/<(?:div|span|input)\b|style=\{|xstyle=|#[0-9a-fA-F]{6}\b|toFixed\(|toISOString\(|new Date\(|\.reduce\(|role\s*===|supabase|\.rpc\(|\.from\(/);
      expect(ui).not.toMatch(/แจ้งทุกคน|มัดจำ|ทำซ้ำนัดล่าสุด|pricingPlanId|courtIds|waitlistLimit/);
    }
    expect(source('features/sessions/EditSessionForm.tsx')).not.toMatch(/createSession\(|transitionSession\(/);
    for (const file of ['CreateSessionForm', 'EditSessionForm']) {
      const ui = source(`features/sessions/${file}.tsx`);
      expect(ui).toContain('[&_input]:min-h-11');
      expect(ui).toContain('[&_button]:min-h-11');
      expect(ui).toContain('grid-cols-1 sm:grid-cols-2');
    }
  });
  it('loads the authenticated edit contract through a thin dynamic route', async () => {
    const route = await import('@/app/gangs/[gangId]/sessions/[sessionId]/edit/page');
    expect(route.dynamic).toBe('force-dynamic');
    const data = { gangId: 'g1', sessionId: 's1', gangName: 'ก๊วนจริง', timezone: 'Asia/Bangkok', status: 'open', canEdit: true, initial };
    h.load.mockResolvedValueOnce(data);
    const entry = await route.default({ params: Promise.resolve({ gangId: 'g1', sessionId: 's1' }) });
    const page = typeof entry.type === 'function' ? await entry.type(entry.props) : entry;
    expect(h.load).toHaveBeenCalledExactlyOnceWith('g1', 's1');
    const { EditSessionForm } = await import('@/features/sessions/EditSessionForm');
    const form = nodes(page).find((n) => n.type === EditSessionForm);
    expect(form?.props).toMatchObject({ gangId: 'g1', sessionId: 's1', timezone: data.timezone, status: 'open', canEdit: true, initial });
    const ui = source('features/sessions/EditSessionPage.tsx');
    expect(ui).not.toMatch(/supabase|\.from\(|can\(/);
  });
  it.each(['in_play', 'billing', 'settled', 'archived', 'cancelled'])('makes %s read-only even if canEdit is accidentally true', async (status) => {
    const tree = await edit(status);
    expect(nodes(tree).some((n) => n.props.label === 'บันทึกการแก้ไข')).toBe(false);
    expect(nodes(tree).some((n) => n.props.title === 'นัดนี้แก้ไขไม่ได้แล้ว')).toBe(true);
    for (const node of nodes(tree).filter((n) => ['mock-input', 'mock-datetime', 'mock-switch'].includes(String(n.type)))) expect(node.props.isDisabled).toBe(true);
    await submit(tree);
    expect(h.update).not.toHaveBeenCalled();
  });
  it('honors a denied canEdit and explains that snapshot remains unchanged', async () => {
    const tree = await edit('draft', false);
    expect(nodes(tree).some((n) => n.props.label === 'บันทึกการแก้ไข')).toBe(false);
    await submit(tree);
    expect(h.update).not.toHaveBeenCalled();
    expect(source('features/sessions/EditSessionForm.tsx')).toContain('snapshot');
    expect(source('features/sessions/EditSessionForm.tsx')).toContain('ไม่เปลี่ยน');
  });
  it('deduplicates updates before rerender and preserves changed values after validation failure', async () => {
    let finish!: (value: unknown) => void;
    h.update.mockImplementationOnce(() => new Promise((resolve) => { finish = resolve; }));
    control(await edit('open'), 'ชื่อนัด').onChange!('ใหม่');
    const tree = await edit('open');
    const first = submit(tree); const second = submit(tree);
    expect(h.update).toHaveBeenCalledTimes(1);
    expect(control(await edit('open'), 'บันทึกการแก้ไข').isLoading).toBe(true);
    finish({ success: false, error: { code: 'VALIDATION_ERROR', message: 'เวลาจบต้องหลังเวลาเริ่ม' } });
    await Promise.all([first, second]);
    expect(control(await edit('open'), 'ชื่อนัด').value).toBe('ใหม่');
    expect(control(await edit('open'), 'บันทึกการแก้ไข').isLoading).toBe(false);
    expect(nodes(await edit('open')).some((n) => n.props.title === 'เวลาจบต้องหลังเวลาเริ่ม')).toBe(true);
    await submit(await edit('open'));
    expect(h.update).toHaveBeenLastCalledWith('s1', { ...initial, title: 'ใหม่' });
  });
  it('keeps edit values and releases loading after thrown update, displaying translated error', async () => {
    h.update.mockRejectedValueOnce(new Error('private'));
    const tree = await edit();
    await submit(tree);
    expect(control(await edit(), 'จำนวนคอร์ท').value).toBe('7');
    expect(control(await edit(), 'บันทึกการแก้ไข').isLoading).toBe(false);
    expect(nodes(await edit()).some((n) => n.props.title === actionError(undefined))).toBe(true);
    expect(h.refresh).not.toHaveBeenCalled();
  });
  it('edits the loader values exactly without rebuilding snapshot or creating another session', async () => {
    const tree = await edit();
    expect(control(tree, 'จำนวนคอร์ท').value).toBe('7');
    expect(control(tree, 'รับสูงสุด (คน)').value).toBe('31');
    expect(control(tree, 'ให้ guest ลงชื่อได้').value).toBe(false);
    expect(control(tree, 'เริ่ม (Asia/Bangkok)').value).toBe(initial.startsAtLocal);
    await submit(tree);
    expect(h.update).toHaveBeenCalledExactlyOnceWith('s1', initial);
    expect(h.create).not.toHaveBeenCalled();
    expect(h.transition).not.toHaveBeenCalled();
    expect(h.refresh).toHaveBeenCalledTimes(1);
  });
  it('uses Astryx wallclock inputs, supported fields only, and touch-sized responsive layout', async () => {
    const tree = create();
    expect(nodes(tree).filter((n) => String(n.type) === 'mock-datetime')).toHaveLength(2);
    const fields = nodes(tree).filter((n) => ['mock-input', 'mock-datetime', 'mock-switch'].includes(String(n.type)));
    expect(fields.map((n) => n.props.label)).toEqual(['ชื่อนัด', 'สนาม', 'เริ่ม (Asia/Bangkok)', 'จบ (Asia/Bangkok)', 'จำนวนคอร์ท', 'รับสูงสุด (คน)', 'ให้ guest ลงชื่อได้']);
    for (const [label, value] of [['ชื่อนัด', 'เย็น'], ['สนาม', 'B'], ['เริ่ม (Asia/Bangkok)', '2026-12-01T19:30'], ['จบ (Asia/Bangkok)', '2026-12-01T22:15'], ['จำนวนคอร์ท', '7'], ['รับสูงสุด (คน)', '28']] as const) control(create(), label).onChange!(value);
    control(create(), 'ให้ guest ลงชื่อได้').onChange!(false);
    await submit(create());
    expect(h.create).toHaveBeenCalledExactlyOnceWith('g1', { title: 'เย็น', venue: 'B', startsAtLocal: '2026-12-01T19:30', endsAtLocal: '2026-12-01T22:15', courtCount: 7, maxPlayers: 28, allowGuests: false });
    const ui = source('features/sessions/CreateSessionForm.tsx');
    expect(ui).not.toMatch(/<(?:div|span|input)\b|style=\{|xstyle=|new Date|toISOString|\.from\(|\.rpc\(/);
    expect(ui).toContain('min-w-0');
    expect(ui).toContain('grid-cols-1 sm:grid-cols-2');
    expect(ui).toContain('[&_input]:min-h-11');
    expect(ui).toContain('[&_button]:min-h-11');
  });
  it.each(['2027-02-01T', '2027-02-01T99:99', 'T23:40'])('rejects incomplete create/edit draft %s without mutation', async (draft) => {
    for (const label of ['เริ่ม (Asia/Bangkok)', 'จบ (Asia/Bangkok)']) control(create(), label).onChange!(draft);
    expect(control(create(), 'สร้างนัด (ยังไม่เปิดรับ)').isDisabled).toBe(true);
    await submit(create()); expect(h.create).not.toHaveBeenCalled();
    h.slots = [];
    control(await edit(), 'จบ (Asia/Bangkok)').onChange!(draft);
    expect(control(await edit(), 'บันทึกการแก้ไข').isDisabled).toBe(true);
    await submit(await edit()); expect(h.update).not.toHaveBeenCalled();
  });
  it('blocks repeated creates synchronously, including a stale handler after success', async () => {
    fillValidCreateTimes();
    let finish!: (value: unknown) => void;
    h.create.mockImplementationOnce(() => new Promise((resolve) => { finish = resolve; }));
    const tree = create(true);
    const first = submit(tree); const second = submit(tree);
    expect(h.create).toHaveBeenCalledTimes(1);
    expect(control(create(true), 'สร้างนัด (ยังไม่เปิดรับ)').isLoading).toBe(true);
    finish({ success: true, data: { sessionId: 's1' } });
    await Promise.all([first, second]);
    await submit(tree);
    expect(h.create).toHaveBeenCalledTimes(1);
  });
  it('locks an uncertain transport result and points to the sessions list without clearing edits', async () => {
    fillValidCreateTimes();
    h.create.mockRejectedValueOnce(new Error('private transport detail'));
    control(create(), 'ชื่อนัด').onChange!('เก็บชื่อไว้');
    const tree = create();
    await submit(tree);
    expect(control(create(), 'ชื่อนัด').value).toBe('เก็บชื่อไว้');
    expect(control(create(), 'สร้างนัด (ยังไม่เปิดรับ)').isLoading).toBe(false);
    expect(control(create(), 'สร้างนัด (ยังไม่เปิดรับ)').isDisabled).toBe(true);
    expect(nodes(create()).some((n) => n.props.title?.includes('ยังยืนยันผลการสร้างนัดไม่ได้'))).toBe(true);
    expect(nodes(create()).some((n) => n.props.href === '/gangs/g1/sessions')).toBe(true);
    await submit(tree);
    expect(h.create).toHaveBeenCalledTimes(1);
  });
  it('retains validation errors and allows a corrected create, with open denied by default', async () => {
    fillValidCreateTimes();
    h.create.mockResolvedValueOnce({ success: false, error: { code: 'VALIDATION_ERROR', message: 'เวลาจบต้องหลังเวลาเริ่ม' } });
    control(create(), 'ชื่อนัด').onChange!('เดิม');
    await submit(create());
    expect(control(create(), 'ชื่อนัด').value).toBe('เดิม');
    expect(nodes(create()).some((n) => n.props.title === 'เวลาจบต้องหลังเวลาเริ่ม')).toBe(true);
    await submit(create());
    expect(h.create).toHaveBeenCalledTimes(2);
    expect(nodes(create()).some((n) => n.props.label === 'เปิดรับสมัคร')).toBe(false);
  });
  it('retries only opening the retained draft after a returned open failure', async () => {
    fillValidCreateTimes();
    h.transition.mockResolvedValueOnce({ success: false, error: { code: 'FORBIDDEN', message: 'private' } });
    await submit(create(true));
    await control(create(true), 'เปิดรับสมัคร').onClick!();
    expect(nodes(create(true)).some((n) => n.props.title === actionError({ code: 'FORBIDDEN' }))).toBe(true);
    await control(create(true), 'เปิดรับสมัคร').onClick!();
    expect(h.create).toHaveBeenCalledTimes(1);
    expect(h.transition.mock.calls).toEqual([['s1', 'open'], ['s1', 'open']]);
  });
  it('locks uncertain opening and deduplicates rapid opening before rerender', async () => {
    fillValidCreateTimes();
    let reject!: (reason: Error) => void;
    h.transition.mockImplementationOnce(() => new Promise((_, fail) => { reject = fail; }));
    await submit(create(true));
    const open = control(create(true), 'เปิดรับสมัคร').onClick!;
    const first = open(); const second = open();
    expect(h.transition).toHaveBeenCalledTimes(1);
    reject(new Error('private'));
    await Promise.all([first, second]);
    expect(control(create(true), 'เปิดรับสมัคร').isLoading).toBe(false);
    expect(control(create(true), 'เปิดรับสมัคร').isDisabled).toBe(true);
    await open();
    expect(h.transition).toHaveBeenCalledTimes(1);
    expect(h.create).toHaveBeenCalledTimes(1);
  });
  it('retains the created draft and opens only through an explicit second action', async () => {
    fillValidCreateTimes();
    control(create(true), 'ชื่อนัด').onChange!('นัดเย็น');
    await submit(create(true));
    expect(h.create).toHaveBeenCalledTimes(1);
    expect(h.transition).not.toHaveBeenCalled();
    expect(nodes(create(true)).some((n) => n.props.href === '/gangs/g1/sessions/s1')).toBe(true);
    await control(create(true), 'เปิดรับสมัคร').onClick!();
    expect(h.transition).toHaveBeenCalledExactlyOnceWith('s1', 'open');
    expect(h.create).toHaveBeenCalledTimes(1);
  });
});
