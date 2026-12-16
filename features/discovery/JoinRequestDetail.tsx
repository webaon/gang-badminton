'use client';

import { actionError } from '@/lib/i18n/error-text';
import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Heading } from '@astryxdesign/core/Heading';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';

import { joinRequestStatusLabel, joinRequestStatusTone } from '@/domain/gangs/join-request';
import { cancelJoinRequest } from '@/server/actions/discovery';

/**
 * รายละเอียดคำขอเข้าก๊วนของตัวเอง — hi-fi HB08
 *
 * มีปุ่มยกเลิกเฉพาะตอน `pending` เท่านั้น (ใบที่แอดมินตัดสินไปแล้วยกเลิกไม่ได้ ⇒ server
 * ตอบ `INVALID_TRANSITION` ถ้าเผลอกด แต่ UI ไม่เสนอปุ่มให้กดตั้งแต่ต้น)
 */
export function JoinRequestDetail({
  requestId,
  gangName,
  area,
  status,
  message,
  createdAt,
}: {
  requestId: string;
  gangName: string;
  area: string | null;
  status: string;
  message: string | null;
  createdAt: string;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const busy = useRef(false);

  async function onCancel() {
    if (busy.current || status !== 'pending') return;
    busy.current = true;
    setPending(true);
    setError(null);

    try {
      const result = await cancelJoinRequest(requestId);
      if (result.success) router.refresh();
      else setError(actionError(result.error));
    } catch {
      setError('การเชื่อมต่อขัดข้อง ลองใหม่อีกครั้ง');
    } finally {
      busy.current = false;
      setPending(false);
    }
  }

  return (
    <VStack as="main" gap={4} className="mx-auto w-full max-w-md p-4">
      <Button variant="ghost" label="กลับไปค้นหาก๊วน" href="/discover" />

      <Card padding={5}>
        <VStack gap={3}>
          <VStack gap={0.5}>
            <Heading level={1}>{gangName}</Heading>
            {area ? <Text type="supporting">{area}</Text> : null}
          </VStack>

          <Banner
            status={joinRequestStatusTone(status)}
            title={joinRequestStatusLabel(status)}
            description={`ส่งเมื่อ ${new Date(createdAt).toLocaleString('th-TH', { dateStyle: 'medium', timeStyle: 'short' })}`}
          />

          {message ? (
            <VStack gap={1}>
              <Text type="supporting" size="sm">
                ข้อความถึงแอดมิน
              </Text>
              <Text className="whitespace-pre-wrap">{message}</Text>
            </VStack>
          ) : null}

          {error ? <Banner status="error" title={error} /> : null}

          {status === 'pending' ? (
            <Button
              variant="ghost"
              label="ยกเลิกคำขอ"
              isDisabled={pending}
              isLoading={pending}
              onClick={onCancel}
              className="text-[var(--danger-ink,var(--color-text-red))]"
            />
          ) : null}
        </VStack>
      </Card>
    </VStack>
  );
}
