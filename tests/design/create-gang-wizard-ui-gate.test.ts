import { readFileSync } from 'node:fs';
import React, { type ReactNode, type ReactElement } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CreateGangWizard } from '@/features/gangs/CreateGangWizard';

const harness = vi.hoisted(() => ({
  slots: [] as unknown[],
  cursor: 0,
  push: vi.fn(),
  createGang: vi.fn(),
  addSkillLevel: vi.fn(),
  upsertPricingPlan: vi.fn(),
}));
vi.mock('react', async (original) => ({
  ...(await original<typeof import('react')>()),
  useState: (initial: unknown) => {
    const i = harness.cursor++;
    if (!(i in harness.slots)) harness.slots[i] = typeof initial === 'function' ? (initial as () => unknown)() : initial;
    return [
      harness.slots[i],
      (next: unknown) => {
        harness.slots[i] = typeof next === 'function' ? (next as (prev: unknown) => unknown)(harness.slots[i]) : next;
      },
    ];
  },
  useRef: (initial: unknown) => {
    const i = harness.cursor++;
    if (!(i in harness.slots)) harness.slots[i] = { current: initial };
    return harness.slots[i];
  },
}));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: harness.push }) }));
vi.mock('@/server/actions/gangs', () => ({ createGang: harness.createGang }));
vi.mock('@/server/actions/gang-config', () => ({
  addSkillLevel: harness.addSkillLevel,
  upsertPricingPlan: harness.upsertPricingPlan,
}));

type Props = {
  children?: ReactNode;
  label?: string;
  value?: unknown;
  isDisabled?: boolean;
  isLoading?: boolean;
  title?: string;
  onClick?: () => Promise<unknown> | void;
  onChange?: (value: string) => void;
  onSubmit?: (event: { preventDefault: () => void }) => Promise<void> | void;
};
function nodes(tree: ReactNode): ReactElement<Props>[] {
  if (Array.isArray(tree)) return tree.flatMap(nodes);
  if (!React.isValidElement<Props>(tree)) return [];
  return [tree, ...nodes(tree.props.children)];
}
function render() {
  harness.cursor = 0;
  return CreateGangWizard();
}
function control(tree: ReactNode, label: string) {
  const match = nodes(tree).find((node) => node.props.label === label);
  expect(match, `control ${label}`).toBeDefined();
  return match!.props;
}
function find(tree: ReactNode, pred: (node: ReactElement<Props>) => boolean) {
  return nodes(tree).find(pred);
}
function text(tree: ReactNode): string {
  if (Array.isArray(tree)) return tree.map(text).join('');
  if (React.isValidElement<Props>(tree)) return text(tree.props.children);
  return typeof tree === 'string' || typeof tree === 'number' ? String(tree) : '';
}
function submit(tree: ReactNode) {
  const form = find(tree, (node) => typeof node.props.onSubmit === 'function')!;
  return form.props.onSubmit!({ preventDefault: vi.fn() });
}

beforeEach(() => {
  harness.slots = [];
  harness.cursor = 0;
  vi.clearAllMocks();
  harness.createGang.mockResolvedValue({ success: true, data: { gangId: 'g1' } });
  harness.addSkillLevel.mockResolvedValue({ success: true, data: { id: 'sk1' } });
  harness.upsertPricingPlan.mockResolvedValue({ success: true, data: { id: 'pp1' } });
});

async function toStep2() {
  control(render(), 'ชื่อก๊วน').onChange!('แบดบางกะปิ');
  await submit(render());
}
async function toStep3ViaSkip() {
  await toStep2();
  control(render(), 'ข้ามไปก่อน').onClick!();
}

const source = () =>
  readFileSync('features/gangs/CreateGangWizard.tsx', 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/[^\n]*/g, '');

describe('WO-6.7 create-gang 3-step wizard (hi-fi HB07)', () => {
  it('step 1 calls createGang exactly once and advances to step 2 on success', async () => {
    await toStep2();
    expect(harness.createGang).toHaveBeenCalledExactlyOnceWith({ name: 'แบดบางกะปิ', area: undefined });
    expect(control(render(), 'เพิ่มระดับ')).toBeDefined();
  });

  it('never recreates the gang after a thrown step-1 request (uncertain, no duplicate retry)', async () => {
    harness.createGang.mockRejectedValueOnce(new Error('private transport detail'));
    control(render(), 'ชื่อก๊วน').onChange!('แบดบางกะปิ');
    await submit(render());
    expect(control(render(), 'ถัดไป').isDisabled).toBe(true);
    await submit(render());
    expect(harness.createGang).toHaveBeenCalledTimes(1);
  });

  it('step 2 adds a skill level with an incrementing rank, step is optional (skip works)', async () => {
    await toStep2();
    control(render(), 'ชื่อระดับ').onChange!('มือใหม่');
    await control(render(), 'เพิ่มระดับ').onClick!();
    expect(harness.addSkillLevel).toHaveBeenCalledExactlyOnceWith('g1', 'มือใหม่', 1);
    const tree = render();
    expect(text(tree)).toContain('มือใหม่');
  });

  it('step 2 skip and step 3 skip both navigate to the gang settings page, no pricing call on skip', async () => {
    await toStep3ViaSkip();
    expect(control(render(), 'ราคาต่อคน (บาท)')).toBeDefined();
    control(render(), 'ข้ามไปก่อน').onClick!();
    expect(harness.push).toHaveBeenCalledExactlyOnceWith('/gangs/g1/settings');
    expect(harness.upsertPricingPlan).not.toHaveBeenCalled();
  });

  it('step 3 submit calls upsertPricingPlan with the gang id and flat_rate type, then navigates to settings', async () => {
    await toStep3ViaSkip();
    control(render(), 'ราคาต่อคน (บาท)').onChange!('150');
    await submit(render());
    expect(harness.upsertPricingPlan).toHaveBeenCalledExactlyOnceWith('g1', {
      name: 'ราคาหลัก',
      type: 'flat_rate',
      flatRate: { amountPerPerson: '150' },
    });
    expect(harness.push).toHaveBeenCalledExactlyOnceWith('/gangs/g1/settings');
  });

  it('mentions PromptPay only as informational copy, never as an input field', () => {
    const ui = source();
    expect(ui).toContain('ตั้งค่า PromptPay');
    expect(ui).not.toMatch(/label="[^"]*(?:promptpay|PromptPay|พร้อมเพย์)[^"]*"/i);
    expect(ui).not.toMatch(/updateGangSettings|loadGangSettings/);
  });

  it('uses Astryx layout/typography, no raw tags, no money math/role checks', () => {
    const ui = source();
    expect(ui).not.toMatch(/<(?:div|p|span)\b/);
    expect(ui).not.toMatch(/style=\{|xstyle=|#[0-9a-fA-F]{6}\b/);
    expect(ui).not.toMatch(/role\s*===|Number\(amountPerPerson\)|parseFloat/);
    for (const component of ['VStack', 'FormLayout', 'Text', 'TextInput', 'Button', 'Banner']) {
      expect(ui).toContain(`@astryxdesign/core/${component}`);
    }
  });
});
