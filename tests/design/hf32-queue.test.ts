import { describe, expect, it, vi } from 'vitest';
import { isValidElement, type ReactNode } from 'react';
import { PaymentQueuePage } from '@/features/payments/admin/AdminListsPage';
const mocks = vi.hoisted(() => ({ list: vi.fn(), detail: vi.fn() }));
vi.mock('@/lib/supabase/auth', () => ({ requireUser: vi.fn() }));
vi.mock('@/server/actions/payment-list', () => ({ adminPaymentList: mocks.list }));
vi.mock('@/server/actions/payment-admin', () => ({ adminPaymentDetail: mocks.detail }));
vi.mock('@/server/actions/credit', () => ({}));
vi.mock('@/server/payments/admin-read', () => ({}));
vi.mock('@/features/payments/LedgerPanel', () => ({ LedgerPanel: 'mock-ledger' }));
vi.mock('@/features/payments/admin/PaymentReview', () => ({ PaymentReview: 'mock-review' }));
function hasReview(node: ReactNode): boolean {
  if (Array.isArray(node)) return node.some(hasReview);
  return isValidElement<{ children?: ReactNode }>(node) && (node.type === 'mock-review' || hasReview(node.props.children));
}
async function queue(ids: string[], paymentId?: string, gangId = 'g') {
  mocks.list.mockResolvedValue({ success: true, data: { rows: ids.map(id => ({ paymentId: id, sessionTitles: [], amount: '12.00', receivedAmount: null })), counts: { submitted: ids.length }, nextCursor: null } });
  mocks.detail.mockReset().mockImplementation(async id => ({ success: true, data: { id, gangId } }));
  return PaymentQueuePage({ params: Promise.resolve({ gangId: 'g' }), searchParams: Promise.resolve({ paymentId }) });
}
describe('HF32 inline review selection', () => {
  it('loads only the selected visible slip, defaulting to the first', async () => {
    expect(hasReview(await queue(['a','b']))).toBe(true);
    expect(mocks.detail.mock.calls).toEqual([['a']]);
    expect(hasReview(await queue(['a','b'], 'b'))).toBe(true);
    expect(mocks.detail.mock.calls).toEqual([['b']]);
  });
  it('never substitutes a different payment for a stale selection or an empty queue', async () => {
    for (const ids of [[], ['a']]) {
      expect(hasReview(await queue(ids, 'elsewhere'))).toBe(false);
      expect(mocks.detail).not.toHaveBeenCalled();
    }
  });
  it('hides detail on a tenant mismatch', async () => {
    expect(hasReview(await queue(['a'], 'a', 'other'))).toBe(false);
  });
});
