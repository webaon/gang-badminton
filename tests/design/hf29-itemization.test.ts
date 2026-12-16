import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { HF29Itemization } from '@/features/payments/HF29Itemization';
import { myChargeBreakdown, type MyBalanceItem } from '@/server/actions/payments';

vi.mock('@/server/actions/payments', () => ({ myChargeBreakdown: vi.fn() }));
const session: MyBalanceItem = { kind: 'session', sessionId: 'mine', sessionTitle: 'Evening', date: null,
  chargeIds: ['charge'], amount: '120.00', paid: '20.00', outstanding: '100.00', adjusted: '0.00', credit: '0.00', latestPayment: null };
const monthly: MyBalanceItem = { ...session, kind: 'monthly_fee', sessionId: null };

describe('HF29 itemization', () => {
  it('reads one outstanding session, not a monthly bill or a newer settled session', async () => {
    vi.mocked(myChargeBreakdown).mockResolvedValue({ success: true, data: { sessionId: 'mine', pricingType: 'court_plus_shuttle', rows: [],
      total: { court: '100.00', shuttle: '19.99', penalty: '0.00', rounding: '0.01', amount: '120.00' } } });
    const html = renderToStaticMarkup(await HF29Itemization({ items: [monthly, { ...session, sessionId: 'settled', outstanding: '0.00' }, session] }));
    expect(myChargeBreakdown).toHaveBeenCalledExactlyOnceWith('mine');
    for (const text of ['Evening', 'ค่าคอร์ท', 'ค่าลูก', 'ค่าปรับ', '฿100.00', '฿19.99', '฿0.00', '฿0.01', '฿120.00']) expect(html).toContain(text);
  });

  it('does not load a breakdown for a monthly-only account', async () => {
    vi.mocked(myChargeBreakdown).mockClear();
    const html = renderToStaticMarkup(await HF29Itemization({ items: [monthly] }));
    expect(myChargeBreakdown).not.toHaveBeenCalled();
    expect(html).toContain('ยังไม่มีรายการนัดให้แยกยอด');
    expect(html).not.toContain('฿');
  });

  it('keeps an unavailable breakdown distinct from a zero charge', async () => {
    vi.mocked(myChargeBreakdown).mockResolvedValue({ success: true, data: null });
    const html = renderToStaticMarkup(await HF29Itemization({ items: [session] }));
    expect(html).toContain('ไม่มีรายละเอียดแยกยอดสำหรับนัดนี้');
    expect(html).not.toContain('฿0.00');
  });
});
