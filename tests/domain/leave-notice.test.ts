import { describe, expect, it } from 'vitest';
import { leaveNotice } from '@/domain/gangs/leave-notice';
import { LEAVE_GANG_REASONS } from '@/domain/gangs/leave-gang-error';

const messages = {
  OWNER_MUST_TRANSFER: 'คุณเป็นเจ้าของก๊วนคนสุดท้าย ต้องโอนความเป็นเจ้าของก่อนออกจากก๊วน',
  HAS_LATE_CANCEL_REGISTRATION: 'ออกจากก๊วนไม่ได้ เพราะมีนัดที่เลยกำหนดยกเลิกแล้ว กรุณารอให้นัดผ่านไปหรือติดต่อแอดมินให้ยกเลิกการลงชื่อ',
  NOT_A_MEMBER: 'คุณไม่ได้เป็นสมาชิกของก๊วนนี้แล้ว',
  GANG_NOT_FOUND: 'ไม่พบก๊วนนี้',
  RETRY: 'ข้อมูลการลงชื่อมีการเปลี่ยนแปลง กรุณาลองออกจากก๊วนอีกครั้ง',
  MISSING_REQUIRED_FIELDS: 'ข้อมูลสำหรับออกจากก๊วนไม่ครบ กรุณาเปิดหน้าก๊วนใหม่แล้วลองอีกครั้ง',
};

describe('leaveNotice — server reason only', () => {
  it.each([undefined, 'unknown', '__proto__', 'constructor'])('uses fallback for reason %s, never message/role', reason => {
    const error = { reason, code: 'VALIDATION_ERROR', message: messages.OWNER_MUST_TRANSFER, role: 'owner' };
    expect(leaveNotice(error, 'ข้อความแปลจาก code')).toBe('ข้อความแปลจาก code');
  });

  it('shows only valid server timestamps in the supplied timezone, without judging their order', () => {
    const result = leaveNotice({ reason: 'HAS_LATE_CANCEL_REGISTRATION', reasonMeta: {
      startsAt: '2026-11-22T12:00:00+00:00', cutoffAt: '2026-11-23T12:00:00.123456+00:00',
      sessionId: 'PRIVATE', title: 'PRIVATE',
    } }, 'fallback', 'Asia/Bangkok');
    expect(result).toContain('เวลาเริ่มนัด:');
    expect(result).toContain('กำหนดยกเลิก:');
    expect(result).toContain('19:00');
    expect(result).not.toContain('PRIVATE');
    expect(leaveNotice({ reason: 'HAS_LATE_CANCEL_REGISTRATION', reasonMeta: {
      startsAt: '2026-11-22T12:00:00Z',
    } }, 'fallback', 'UTC')).toContain('12:00');
  });

  it.each([undefined, null, 0, {}, '', 'secret', '2026-11-22', '2026-11-22T12:00:00',
    '2026-02-30T12:00:00Z', '2026-13-01T12:00:00Z', '2026-11-22T25:00:00Z',
    '2026-11-22T12:00:00Z<script>'])('omits unsafe timestamp %j without throwing', value => {
    expect(leaveNotice({ reason: 'HAS_LATE_CANCEL_REGISTRATION', reasonMeta: {
      startsAt: value, cutoffAt: value,
    } }, 'fallback')).toBe(messages.HAS_LATE_CANCEL_REGISTRATION);
  });

  it('ignores metadata on other reasons and omits time metadata for an invalid timezone', () => {
    const reasonMeta = { startsAt: '2026-11-22T12:00:00Z', cutoffAt: '2026-11-22T10:00:00Z' };
    expect(leaveNotice({ reason: 'OWNER_MUST_TRANSFER', reasonMeta }, 'fallback')).toBe(messages.OWNER_MUST_TRANSFER);
    expect(leaveNotice({ reason: 'HAS_LATE_CANCEL_REGISTRATION', reasonMeta }, 'fallback', 'invalid/zone'))
      .toBe(messages.HAS_LATE_CANCEL_REGISTRATION);
  });
  it.each(LEAVE_GANG_REASONS)('translates %s without guessing from the shared error code', reason => {
    expect(leaveNotice({ reason }, 'ข้อความกลาง')).toBe(messages[reason]);
  });
});
