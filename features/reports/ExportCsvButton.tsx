'use client';

import { useState } from 'react';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';

import { actionError } from '@/lib/i18n/error-text';
import { exportFinanceReportCsv } from '@/server/actions/finance-report';

/**
 * ปุ่มส่งออก CSV — **[WO-6.8, #38]**
 *
 * 🔴 ไม่คำนวณเงินที่นี่เลย — เรียก `exportFinanceReportCsv()` (server action เดิม) แล้วได้
 *    สตริง CSV ที่ห่อ BOM/CRLF/escape ไว้ครบจาก `domain/reports/finance-csv.ts` แล้ว
 *    ฝั่งนี้แค่สร้าง Blob จาก string ตรง ๆ ไปกดดาวน์โหลด ไม่แก้เนื้อหาไฟล์แม้แต่ไบต์เดียว
 */
export function ExportCsvButton({
  gangId,
  from,
  to,
}: {
  gangId: string;
  from: string;
  to: string;
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onClick() {
    setPending(true);
    setError(null);

    const result = await exportFinanceReportCsv(gangId, { from, to });
    if (!result.success) {
      setError(actionError(result.error));
      setPending(false);
      return;
    }

    const blob = new Blob([result.data.csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = result.data.filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    setPending(false);
  }

  return (
    <div className="flex flex-col gap-2">
      <Button variant="secondary" label="ส่งออก CSV" isLoading={pending} onClick={onClick} />
      {error ? <Banner status="error" title={error} /> : null}
    </div>
  );
}
