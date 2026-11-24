export type JoinRequestStatus = 'pending' | 'approved' | 'rejected' | 'cancelled';

/** ป้ายสถานะคำขอเข้าก๊วน — ใช้ร่วมกันระหว่างลิสต์และหน้ารายละเอียด (hi-fi HB08) */
export const JOIN_REQUEST_STATUS_LABELS: Record<string, string> = {
  pending: 'รอแอดมินอนุมัติ',
  approved: 'อนุมัติแล้ว',
  rejected: 'ถูกปฏิเสธ',
  cancelled: 'ยกเลิกแล้ว',
};

export function joinRequestStatusLabel(status: string): string {
  return JOIN_REQUEST_STATUS_LABELS[status] ?? status;
}

/** โทน Banner ตามสถานะ — pending=warning, approved=success, rejected/cancelled=error/neutral */
export function joinRequestStatusTone(status: string): 'warning' | 'success' | 'error' | 'info' {
  if (status === 'pending') return 'warning';
  if (status === 'approved') return 'success';
  if (status === 'rejected') return 'error';
  return 'info';
}
