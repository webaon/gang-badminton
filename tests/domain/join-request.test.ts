import { describe, expect, it } from 'vitest';
import {
  JOIN_REQUEST_STATUS_LABELS,
  joinRequestStatusLabel,
  joinRequestStatusTone,
} from '@/domain/gangs/join-request';

describe('joinRequestStatusLabel / joinRequestStatusTone', () => {
  it('translates every known status to Thai copy', () => {
    expect(joinRequestStatusLabel('pending')).toBe('รอแอดมินอนุมัติ');
    expect(joinRequestStatusLabel('approved')).toBe('อนุมัติแล้ว');
    expect(joinRequestStatusLabel('rejected')).toBe('ถูกปฏิเสธ');
    expect(joinRequestStatusLabel('cancelled')).toBe('ยกเลิกแล้ว');
  });

  it('falls back to the raw status for an unknown value instead of throwing', () => {
    expect(joinRequestStatusLabel('weird')).toBe('weird');
  });

  it('maps status to a Banner tone matching the real state machine', () => {
    expect(joinRequestStatusTone('pending')).toBe('warning');
    expect(joinRequestStatusTone('approved')).toBe('success');
    expect(joinRequestStatusTone('rejected')).toBe('error');
    expect(joinRequestStatusTone('cancelled')).toBe('info');
  });

  it('covers every label actually used by the UI (no silent drift)', () => {
    expect(Object.keys(JOIN_REQUEST_STATUS_LABELS).sort()).toEqual(
      ['approved', 'cancelled', 'pending', 'rejected'],
    );
  });
});
