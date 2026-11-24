import { readFileSync } from 'node:fs';
import React, { type ReactNode, type ReactElement } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SignUpForm } from '@/features/auth/SignUpForm';

// Pure element-tree harness (same approach as templates-ui-gate.test.ts):
// exercise the real component handlers without DOM/DB.
const harness = vi.hoisted(() => ({
  slots: [] as unknown[],
  cursor: 0,
  push: vi.fn(),
  replace: vi.fn(),
  refresh: vi.fn(),
  signUp: vi.fn(),
  magicLink: vi.fn(),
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
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: harness.push, replace: harness.replace, refresh: harness.refresh }),
}));
vi.mock('@/server/actions/auth', () => ({
  signUpWithPassword: harness.signUp,
  signInWithMagicLink: harness.magicLink,
}));

type Props = {
  children?: ReactNode;
  label?: string;
  variant?: string;
  value?: unknown;
  isDisabled?: boolean;
  isLoading?: boolean;
  title?: string;
  description?: string;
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
  return SignUpForm();
}
function control(tree: ReactNode, label: string) {
  const match = nodes(tree).find((node) => node.props.label === label);
  expect(match, `control ${label}`).toBeDefined();
  return match!.props;
}
function find(tree: ReactNode, pred: (node: ReactElement<Props>) => boolean) {
  return nodes(tree).find(pred);
}
function submit(tree: ReactNode) {
  const form = find(tree, (node) => typeof node.props.onSubmit === 'function')!;
  return form.props.onSubmit!({ preventDefault: vi.fn() });
}

beforeEach(() => {
  harness.slots = [];
  harness.cursor = 0;
  vi.clearAllMocks();
  harness.signUp.mockResolvedValue({ success: true, data: { needsEmailConfirmation: false } });
  harness.magicLink.mockResolvedValue({ success: true, data: { sent: true } });
});

const source = () =>
  readFileSync('features/auth/SignUpForm.tsx', 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/[^\n]*/g, '');

describe('WO-6.7 two-step sign-up (hi-fi HA02/HA05)', () => {
  it('blocks advancing to step 2 with empty email/password, no network call', async () => {
    const tree = render();
    await submit(tree);
    expect(harness.signUp).not.toHaveBeenCalled();
    // still on step 1
    expect(find(render(), (n) => n.props.label === 'ถัดไป')).toBeDefined();
  });

  it('advances to step 2 (display name + optional phone) once step 1 is valid', async () => {
    control(render(), 'อีเมล').onChange!('kan@example.com');
    control(render(), 'รหัสผ่าน').onChange!('somepassword');
    await submit(render());
    const step2 = render();
    expect(control(step2, 'ชื่อที่ใช้แสดง')).toBeDefined();
    expect(control(step2, 'เบอร์โทร').isDisabled).toBeFalsy();
    expect(find(step2, (n) => n.props.label === 'PDPA')).toBeUndefined();
  });

  it('calls signUpWithPassword exactly once with all four fields at the end of step 2', async () => {
    control(render(), 'อีเมล').onChange!('kan@example.com');
    control(render(), 'รหัสผ่าน').onChange!('somepassword');
    await submit(render());
    control(render(), 'ชื่อที่ใช้แสดง').onChange!('กานต์');
    control(render(), 'เบอร์โทร').onChange!('0812345678');
    await submit(render());
    expect(harness.signUp).toHaveBeenCalledExactlyOnceWith(
      'kan@example.com',
      'somepassword',
      'กานต์',
      '0812345678',
    );
  });

  it('routes to the check-email screen when confirmation is needed, otherwise to /profile', async () => {
    harness.signUp.mockResolvedValueOnce({ success: true, data: { needsEmailConfirmation: true } });
    control(render(), 'อีเมล').onChange!('kan@example.com');
    control(render(), 'รหัสผ่าน').onChange!('somepassword');
    await submit(render());
    control(render(), 'ชื่อที่ใช้แสดง').onChange!('กานต์');
    await submit(render());
    expect(harness.push).toHaveBeenCalledExactlyOnceWith(
      '/sign-up/check-email?email=kan%40example.com',
    );
    expect(harness.replace).not.toHaveBeenCalled();

    harness.push.mockClear();
    harness.signUp.mockResolvedValueOnce({ success: true, data: { needsEmailConfirmation: false } });
    await submit(render());
    expect(harness.replace).toHaveBeenCalledExactlyOnceWith('/profile');
    expect(harness.push).not.toHaveBeenCalled();
  });

  it('deduplicates a rapid double-submit before the first request resolves', async () => {
    let finish!: (value: unknown) => void;
    harness.signUp.mockImplementationOnce(() => new Promise((resolve) => { finish = resolve; }));
    control(render(), 'อีเมล').onChange!('kan@example.com');
    control(render(), 'รหัสผ่าน').onChange!('somepassword');
    await submit(render());
    control(render(), 'ชื่อที่ใช้แสดง').onChange!('กานต์');
    const tree = render();
    const first = submit(tree);
    const second = submit(tree);
    expect(harness.signUp).toHaveBeenCalledTimes(1);
    finish({ success: true, data: { needsEmailConfirmation: false } });
    await Promise.all([first, second]);
  });

  it('never recreates a signed-up account after a thrown request (uncertain result, no blind retry loop)', async () => {
    harness.signUp.mockRejectedValueOnce(new Error('private transport detail'));
    control(render(), 'อีเมล').onChange!('kan@example.com');
    control(render(), 'รหัสผ่าน').onChange!('somepassword');
    await submit(render());
    control(render(), 'ชื่อที่ใช้แสดง').onChange!('กานต์');
    await submit(render());
    expect(control(render(), 'สมัครสมาชิก').isLoading).toBe(false);
    expect(harness.push).not.toHaveBeenCalled();
    expect(harness.replace).not.toHaveBeenCalled();
    // retry is allowed again after the failure clears the busy guard
    await submit(render());
    expect(harness.signUp).toHaveBeenCalledTimes(2);
  });

  it('magic-link shortcut calls signInWithMagicLink and routes with the magic flag', async () => {
    control(render(), 'อีเมล').onChange!('kan@example.com');
    await control(render(), 'ส่งลิงก์เข้าอีเมล ไม่ต้องตั้งรหัส').onClick!();
    expect(harness.magicLink).toHaveBeenCalledExactlyOnceWith('kan@example.com');
    expect(harness.push).toHaveBeenCalledExactlyOnceWith(
      '/sign-up/check-email?email=kan%40example.com&magic=1',
    );
  });

  it('refuses the magic-link shortcut without an email, no network call', async () => {
    await control(render(), 'ส่งลิงก์เข้าอีเมล ไม่ต้องตั้งรหัส').onClick!();
    expect(harness.magicLink).not.toHaveBeenCalled();
  });

  it('uses Astryx layout/typography, no raw tags, no PDPA checkbox or avatar upload', () => {
    const ui = source();
    expect(ui).not.toMatch(/<(?:div|p|span)\b/);
    expect(ui).not.toMatch(/style=\{|xstyle=|#[0-9a-fA-F]{6}\b/);
    expect(ui).not.toMatch(/checkbox|avatar|consent|PDPA/i);
    for (const component of ['VStack', 'FormLayout', 'Text', 'TextInput', 'Button', 'Banner']) {
      expect(ui).toContain(`@astryxdesign/core/${component}`);
    }
  });
});
