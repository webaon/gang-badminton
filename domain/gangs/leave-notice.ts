import type { LeaveGangFailureReason } from './leave-gang-error';
import { formatInTimeZone } from '@/domain/time/timezone';

const REASON_TEXT: Record<LeaveGangFailureReason, string> = {
  OWNER_MUST_TRANSFER: 'คุณเป็นเจ้าของก๊วนคนสุดท้าย ต้องโอนความเป็นเจ้าของก่อนออกจากก๊วน',
  HAS_LATE_CANCEL_REGISTRATION: 'ออกจากก๊วนไม่ได้ เพราะมีนัดที่เลยกำหนดยกเลิกแล้ว กรุณารอให้นัดผ่านไปหรือติดต่อแอดมินให้ยกเลิกการลงชื่อ',
  NOT_A_MEMBER: 'คุณไม่ได้เป็นสมาชิกของก๊วนนี้แล้ว',
  GANG_NOT_FOUND: 'ไม่พบก๊วนนี้',
  RETRY: 'ข้อมูลการลงชื่อมีการเปลี่ยนแปลง กรุณาลองออกจากก๊วนอีกครั้ง',
  MISSING_REQUIRED_FIELDS: 'ข้อมูลสำหรับออกจากก๊วนไม่ครบ กรุณาเปิดหน้าก๊วนใหม่แล้วลองอีกครั้ง',
};

/** Validate an explicit instant, including calendar rollovers, before display only. */
function displayTime(value: unknown, timezone: string): string | null {
  if (typeof value !== 'string') return null;
  const match = /^(\d{4}-\d{2}-\d{2})T([01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,6})?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/.exec(value);
  if (!match) return null;
  const calendarDay = new Date(`${match[1]}T00:00:00Z`);
  const instant = new Date(value);
  if (Number.isNaN(calendarDay.getTime()) || Number.isNaN(instant.getTime())) return null;
  if (calendarDay.toISOString().slice(0, 10) !== match[1]) return null;
  try {
    return formatInTimeZone(instant, timezone);
  } catch {
    return null;
  }
}

/** Presentation only: no eligibility/cutoff calculation, message inspection or role inference. */
export function leaveNotice(
  error: { reason?: string; reasonMeta?: Record<string, unknown> },
  fallback: string,
  timezone = 'Asia/Bangkok',
): string {
  const text = error.reason && Object.hasOwn(REASON_TEXT, error.reason)
    ? REASON_TEXT[error.reason as LeaveGangFailureReason]
    : fallback;
  if (error.reason !== 'HAS_LATE_CANCEL_REGISTRATION') return text;
  const startsAt = displayTime(error.reasonMeta?.startsAt, timezone);
  const cutoffAt = displayTime(error.reasonMeta?.cutoffAt, timezone);
  return [text, startsAt && `เวลาเริ่มนัด: ${startsAt}`, cutoffAt && `กำหนดยกเลิก: ${cutoffAt}`]
    .filter(Boolean).join(' · ');
}
