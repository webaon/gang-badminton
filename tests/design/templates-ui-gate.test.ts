import { readFileSync } from 'node:fs';
import React, { type ReactNode, type ReactElement } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { TemplatesPanel, type TemplateRow } from '@/features/sessions/TemplatesPanel';
import { DAY_LABELS } from '@/domain/sessions/recurrence';
import { actionError } from '@/lib/i18n/error-text';

// Pure element-tree harness: exercise the real panel handlers without DOM/DB.
// Astryx and React's hook storage are seams, not substitutes for action logic.
const harness = vi.hoisted(() => ({
  slots: [] as unknown[], cursor: 0,
  refresh: vi.fn(), create: vi.fn(), update: vi.fn(), active: vi.fn(), generate: vi.fn()
}));
vi.mock('react', async (original) => ({
  ...await original<typeof import('react')>(),
  useState: (initial: unknown) => {
    const i = harness.cursor++;
    if (!(i in harness.slots)) harness.slots[i] = initial;
    return [harness.slots[i], (next: unknown) => {
      harness.slots[i] = typeof next === 'function' ? next(harness.slots[i]) : next;
    }];
  },
  useRef: (initial: unknown) => {
    const i = harness.cursor++;
    if (!(i in harness.slots)) harness.slots[i] = { current: initial };
    return harness.slots[i];
  },
}));
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: harness.refresh }) }));
vi.mock('@/server/actions/templates', () => ({
  createTemplate: harness.create,
  updateTemplate: harness.update, setTemplateActive: harness.active, generateNow: harness.generate
}));
vi.mock('@astryxdesign/core/Button', () => ({ Button: 'mock-button' }));
vi.mock('@astryxdesign/core/TextInput', () => ({ TextInput: 'mock-input' }));
vi.mock('@astryxdesign/core/CheckboxInput', () => ({ CheckboxInput: 'mock-checkbox' }));
vi.mock('@astryxdesign/core/Card', () => ({ Card: 'mock-card' }));
vi.mock('@astryxdesign/core/Badge', () => ({ Badge: 'mock-badge' }));
vi.mock('@astryxdesign/core/Banner', () => ({ Banner: 'mock-banner' }));
vi.mock('@astryxdesign/core/VStack', () => ({ VStack: 'mock-vstack' }));
vi.mock('@astryxdesign/core/HStack', () => ({ HStack: 'mock-hstack' }));
vi.mock('@astryxdesign/core/Text', () => ({ Text: 'mock-text' }));
vi.mock('@astryxdesign/core/Heading', () => ({ Heading: 'mock-heading' }));

type Props = {
  children?: ReactNode; label?: string; variant?: string; size?: string;
  value?: unknown; isDisabled?: boolean; isLoading?: boolean; title?: string;
  className?: string; as?: string;
  onClick?: () => Promise<unknown> | void;
  onChange?: (value: string | boolean) => void;
  onSubmit?: (event: { preventDefault: () => void }) => Promise<void>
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
const row: TemplateRow = {
  id: 't1', name: 'ซ้อมประจำ', venue: 'สนาม A', courtCount: 2,
  maxPlayers: 16, allowGuests: true, isActive: true,
  recurrence: { days: [2, 4], startTime: '19:00', endTime: '21:00' }, upcoming: 3
};
function render(templates: TemplateRow[] = [row]) {
  harness.cursor = 0;
  return TemplatesPanel({ gangId: 'g1', templates });
}
function control(tree: ReactNode, label: string) {
  const match = nodes(tree).find((node) => node.props.label === label);
  expect(match, `control ${label}`).toBeDefined();
  return match!.props;
}
function submit(tree: ReactNode) {
  return nodes(tree).find((node) => node.props.onSubmit)!.props.onSubmit!({ preventDefault: vi.fn() });
}
beforeEach(() => {
  harness.slots = [];
  harness.cursor = 0;
  vi.clearAllMocks();
  for (const fn of [harness.create, harness.update, harness.active]) fn.mockReset().mockResolvedValue({ success: true, data: { id: 't1' } });
  harness.generate.mockReset().mockResolvedValue({ success: true, data: { created: 2, skipped: 0 } });
});

const source = () => readFileSync('features/sessions/TemplatesPanel.tsx', 'utf8')
  .replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');

describe('WO-6.6b recurring template UI', () => {
  it('creates a weekly template with only the existing input contract', async () => {
    control(render([]), 'เพิ่มตารางประจำ').onClick!();
    for (const [label, value] of [
      ['ชื่อตาราง', 'รอบเย็น'], ['เวลาเริ่ม', '20:00'], ['เวลาจบ', '22:00'],
      ['สถานที่', 'สนาม B'], ['จำนวนคอร์ท', '3'], ['รับกี่คน', '20'],
    ]) control(render([]), label).onChange!(value);
    control(render([]), DAY_LABELS[4]).onChange!(true);
    control(render([]), DAY_LABELS[2]).onChange!(true);
    control(render([]), DAY_LABELS[0]).onChange!(true);
    control(render([]), DAY_LABELS[0]).onChange!(false);
    control(render([]), 'ให้แขกลงชื่อได้').onChange!(false);
    await submit(render([]));
    expect(harness.create).toHaveBeenCalledExactlyOnceWith('g1', {
      name: 'รอบเย็น', recurrence: { days: [2, 4], startTime: '20:00', endTime: '22:00' },
      venue: 'สนาม B', courtCount: 3, maxPlayers: 20, allowGuests: false, isActive: true,
    });
    expect(harness.update).not.toHaveBeenCalled();
    expect(control(render([]), 'เพิ่มตารางประจำ')).toBeDefined();
  });

  it('updates the exact template without reactivating a paused template', async () => {
    const paused = [{ ...row, isActive: false }];
    control(render(paused), 'แก้ไข').onClick!();
    await submit(render(paused));
    expect(harness.update).toHaveBeenCalledExactlyOnceWith('g1', 't1', {
      name: row.name, recurrence: row.recurrence, venue: row.venue,
      courtCount: 2, maxPlayers: 16, allowGuests: true, isActive: false,
    });
    expect(harness.create).not.toHaveBeenCalled();
  });

  it('keeps the activation contract and disables generation for a paused template', async () => {
    await control(render(), 'ปิดตาราง').onClick!();
    expect(harness.active).toHaveBeenLastCalledWith('g1', 't1', false);
    const paused = render([{ ...row, isActive: false }]);
    expect(control(paused, 'สร้างล่วงหน้าเลย').isDisabled).toBe(true);
    await control(paused, 'เปิดตาราง').onClick!();
    expect(harness.active).toHaveBeenLastCalledWith('g1', 't1', true);
  });

  it.each([0, 2])('uses only the server result for generated count %s', async (created) => {
    harness.generate.mockResolvedValueOnce({ success: true, data: { created, skipped: 5 } });
    await control(render(), 'สร้างล่วงหน้าเลย').onClick!();
    expect(harness.generate).toHaveBeenCalledExactlyOnceWith('g1', 't1');
    expect(nodes(render()).some((node) => node.props.title === (created === 0
      ? 'สร้างครบแล้ว — ไม่มีรอบใหม่ที่ต้องสร้าง' : 'สร้างนัดใหม่ 2 นัด'))).toBe(true);
  });

  it('retains server validation detail and editor values after a returned failure', async () => {
    harness.update.mockResolvedValueOnce({
      success: false,
      error: { code: 'VALIDATION_ERROR', message: 'ต้องระบุชื่อตาราง' }
    });
    control(render(), 'แก้ไข').onClick!();
    await submit(render());
    expect(control(render(), 'ชื่อตาราง').value).toBe(row.name);
    expect(control(render(), 'บันทึก').isLoading).toBe(false);
    expect(nodes(render()).some((node) => node.props.title === 'ต้องระบุชื่อตาราง')).toBe(true);
    expect(harness.refresh).not.toHaveBeenCalled();
    await submit(render());
    expect(harness.refresh).toHaveBeenCalledTimes(1);
  });

  it('does not expose deferred controls or add queries/permission logic', () => {
    control(render([]), 'เพิ่มตารางประจำ').onClick!();
    const fields = nodes(render([])).filter((node) => ['mock-input', 'mock-checkbox'].includes(String(node.type))).map((node) => node.props.label);
    expect(fields).toEqual(['ชื่อตาราง', ...DAY_LABELS, 'เวลาเริ่ม', 'เวลาจบ', 'สถานที่', 'จำนวนคอร์ท', 'รับกี่คน', 'ให้แขกลงชื่อได้']);
    expect(source()).not.toMatch(/supabase|\.from\(|\.rpc\(|role\s*===|loadGangPermissionContext|skipOccurrence|unskip|<Table\b|frequency:|until:|horizon:/);
    expect(text(render([]))).not.toMatch(/ทุก 2 สัปดาห์|กำหนดเอง|เพิ่มวันข้าม|ยกเลิกการข้าม|จะสร้าง \d+ นัด/);
  });
  it('shows a focused named editor instead of competing list actions', () => {
    expect(nodes(render()).filter((node) => String(node.type) === 'mock-card')).toHaveLength(0);
    control(render(), 'แก้ไข').onClick!();
    const editor = render();
    expect(nodes(editor).some((node) => node.props.label === 'สร้างล่วงหน้าเลย')).toBe(false);
    const form = nodes(editor).find((node) => node.props.onSubmit)!;
    expect(text(form)).toContain('แก้ไขตารางประจำ');
    expect(source()).toContain('aria-labelledby="template-editor-title"');
    control(editor, 'ยกเลิก').onClick!();
    expect(control(render(), 'สร้างล่วงหน้าเลย')).toBeDefined();
  });
  it('uses touch-sized controls and responsive field columns', () => {
    control(render(), 'แก้ไข').onClick!();
    const tree = render();
    for (const node of nodes(tree).filter((node) => ['mock-button', 'mock-input', 'mock-checkbox'].includes(String(node.type)))) {
      expect(node.props.size, node.props.label).not.toBe('sm');
      if (String(node.type) === 'mock-checkbox') {
        expect(node.props.className).toContain('[&_label]:min-h-11');
        expect(node.props.className).toContain('[&_input]:min-h-11');
        expect(node.props.className).toContain('[&_input]:min-w-11');
      }
    }
    expect(source()).toContain('grid-cols-1 sm:grid-cols-2');
    expect(source()).toContain('[&_button]:min-h-11');
  });
  it.each(['create', 'update', 'active', 'generate'] as const)('deduplicates rapid %s requests before rerender and locks controls while pending', async (kind) => {
    let finish!: (value: unknown) => void;
    harness[kind].mockImplementationOnce(() => new Promise((resolve) => { finish = resolve; }));
    if (kind === 'create' || kind === 'update') {
      control(render(), kind === 'create' ? 'เพิ่มตารางประจำ' : 'แก้ไข').onClick!();
    }
    const tree = render();
    const execute = () => kind === 'create' || kind === 'update' ? submit(tree)
      : control(tree, kind === 'active' ? 'ปิดตาราง' : 'สร้างล่วงหน้าเลย').onClick!();
    const first = execute();
    const second = execute();
    expect(harness[kind]).toHaveBeenCalledTimes(1);
    for (const node of nodes(render()).filter((node) => ['mock-button', 'mock-input', 'mock-checkbox'].includes(String(node.type)))) {
      expect(node.props.isDisabled || node.props.isLoading, node.props.label).toBe(true);
    }
    finish({ success: true, data: { id: 't1', created: 2, skipped: 0 } });
    await Promise.all([first, second]);
    expect(harness.refresh).toHaveBeenCalledTimes(1);
  });
  it.each(['create', 'update', 'active', 'generate'] as const)('recovers after a thrown %s request, keeps edits, and allows retry', async (kind) => {
    harness[kind].mockRejectedValueOnce(new Error('private transport detail'));
    if (kind === 'create' || kind === 'update') {
      control(render(), kind === 'create' ? 'เพิ่มตารางประจำ' : 'แก้ไข').onClick!();
    }
    const execute = () => kind === 'create' || kind === 'update' ? submit(render())
      : control(render(), kind === 'active' ? 'ปิดตาราง' : 'สร้างล่วงหน้าเลย').onClick!();
    await execute();
    expect(nodes(render()).some((node) => node.props.title === actionError(undefined))).toBe(true);
    expect(harness.refresh).not.toHaveBeenCalled();
    if (kind === 'create' || kind === 'update') {
      expect(control(render(), 'บันทึก').isLoading).toBe(false);
      expect(control(render(), 'ชื่อตาราง').value).toBe(kind === 'update' ? row.name : '');
    }
    await execute();
    expect(harness[kind]).toHaveBeenCalledTimes(2);
    expect(harness.refresh).toHaveBeenCalledTimes(1);
  });
  it('describes fixed weekly draft generation and future records without inventing playable counts', () => {
    const content = text(render());
    expect(content).toContain('ทุกสัปดาห์');
    expect(content).toContain('14 วัน');
    expect(content).toContain('ร่าง');
    expect(content).toContain('รายการล่วงหน้า 3 รายการ');
    expect(content).toContain('รวมรายการที่ยกเลิกแล้ว');
    expect(content).toContain('ปิดตารางจะหยุดสร้างรอบใหม่');
    expect(content).not.toContain('สร้างล่วงหน้าแล้ว 3 นัด');
  });
  it('has one primary action in list and editor states, even with multiple templates', () => {
    const rows = [row, { ...row, id: 't2', isActive: false }];
    const primary = (tree: ReactNode) => nodes(tree).filter((node) => node.props.variant === 'primary').map((node) => node.props.label);
    expect(primary(render(rows))).toEqual(['เพิ่มตารางประจำ']);
    control(render(rows), 'แก้ไข').onClick!();
    expect(primary(render(rows))).toEqual(['บันทึก']);
  });
  it('uses Astryx layout and typography instead of raw layout/text tags', () => {
    const ui = source();
    expect(ui).not.toMatch(/<(?:div|p|span)\b/);
    for (const component of ['VStack', 'HStack', 'Text']) {
      expect(ui).toContain(`@astryxdesign/core/${component}`);
    }
    expect(ui).not.toMatch(/style=\{|xstyle=|#[0-9a-fA-F]{6}\b/);
  });
});
