'use client';

import { useRef, useState } from 'react';
import { AlertDialog } from '@astryxdesign/core/AlertDialog';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';

import { baht } from '@/domain/sessions/close-view';
import { leaveNotice } from '@/domain/gangs/leave-notice';
import { errorText } from '@/lib/i18n/error-text';
import { leaveGang, type LeaveGangResult } from '@/server/actions/members';

export function LeaveGangButton({ gangId, timezone = 'Asia/Bangkok' }: {
  gangId: string;
  timezone?: string;
}) {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [summary, setSummary] = useState<LeaveGangResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [uncertain, setUncertain] = useState(false);
  const inFlight = useRef(false);
  const completed = useRef(false);

  async function confirmLeave() {
    if (!confirmOpen || inFlight.current || completed.current || uncertain) return;
    inFlight.current = true;
    setPending(true);
    setError(null);
    try {
      const result = await leaveGang(gangId);
      if (result.success) {
        completed.current = true;
        setSummary(result.data);
      } else {
        setError(leaveNotice(result.error, errorText({ code: result.error.code }), timezone));
      }
    } catch {
      setUncertain(true);
      setError('การเชื่อมต่อขัดข้อง ไม่สามารถยืนยันผลการออกจากก๊วนได้ กรุณาติดต่อแอดมินเพื่อตรวจสอบก่อนลองใหม่');
    } finally {
      inFlight.current = false;
      setPending(false);
      setConfirmOpen(false);
    }
  }

  // Preserve the receipt locally: RLS blocks rereading these debts after leaving.
  // Only the explicit link leaves this summary; never refresh on success.
  if (summary) {
    return (
      <VStack gap={3}>
        <Banner status="success" title="ออกจากก๊วนแล้ว" description="โปรดเก็บสรุปนี้ไว้ หลังออกจากก๊วนคุณจะไม่สามารถเปิดดูรายการหนี้ของก๊วนนี้ได้" />
        <Text hasTabularNumbers>ยกเลิกการลงชื่อแล้ว: {summary.cancelledRegistrations} รายการ</Text>
        <Text hasTabularNumbers>รายการหนี้ค้าง: {summary.outstandingCharges} รายการ</Text>
        <Text hasTabularNumbers>ยอดค้างหลังหักเครดิต: {baht(summary.outstandingAmount)}</Text>
        <Text hasTabularNumbers>เครดิตที่ใช้ชำระหนี้ตอนออก: {baht(summary.creditApplied)}</Text>
        <Text hasTabularNumbers>เครดิตคงเหลือ: {baht(summary.creditBalance)}</Text>
        <Text color="secondary">หากมียอดค้าง กรุณาติดต่อแอดมินเพื่อชำระ หากมีเครดิตคงเหลือ ให้ติดต่อแอดมินเพื่อรับเงินคืน</Text>
        <Button label="กลับไปหน้าก๊วน" href="/gangs" variant="secondary" />
      </VStack>
    );
  }

  return (
    <VStack gap={3}>
      {error ? <Banner status="error" title={error} /> : null}
      <Button label="ออกจากก๊วน" variant="secondary" isDisabled={pending || uncertain} onClick={() => setConfirmOpen(true)} />
      <AlertDialog
        isOpen={confirmOpen}
        onOpenChange={(open) => { if (!inFlight.current) setConfirmOpen(open); }}
        title="ออกจากก๊วนนี้?"
        description="การลงชื่อในนัดอนาคตที่ยกเลิกได้จะถูกยกเลิกตามกติกาของก๊วน ยอดค้างยังต้องชำระ เครดิตคงเหลือให้ติดต่อแอดมินเพื่อรับคืน ผลสรุปจะแสดงหลังออกจากก๊วน"
        actionLabel="ยืนยันออกจากก๊วน"
        cancelLabel="ยังไม่ออก"
        actionVariant="destructive"
        onAction={confirmLeave}
        isActionLoading={pending}
      />
    </VStack>
  );
}
