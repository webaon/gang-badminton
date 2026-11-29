'use client';

import { actionError } from '@/lib/i18n/error-text';
import { useRouter } from 'next/navigation';
import { useRef, useState, type FormEvent } from 'react';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { DateTimeInput, type ISODateTimeString } from '@astryxdesign/core/DateTimeInput';
import { Heading } from '@astryxdesign/core/Heading';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';
import { Switch } from '@astryxdesign/core/Switch';
import { TextInput } from '@astryxdesign/core/TextInput';

import { createSession, transitionSession } from '@/server/actions/sessions';

/**
 * ⚠️ เวลาที่กรอกคือ **เวลาของก๊วน** ไม่ใช่เวลาของเครื่องผู้ใช้
 *    server แปลงเป็น instant จริงด้วย `gangs.timezone` (domain/time/timezone.ts)
 *    ⇒ ห้ามแปลงเป็น ISO ที่ฝั่ง client เพราะจะได้ timezone ของเบราว์เซอร์
 */
export function CreateSessionForm({ gangId, timezone, canOpen = false }: { gangId: string; timezone: string; canOpen?: boolean }) {
  const router = useRouter();

  const [title, setTitle] = useState('');
  const [venue, setVenue] = useState('');
  const [startsAtLocal, setStartsAtLocal] = useState('');
  const [endsAtLocal, setEndsAtLocal] = useState('');
  const [courtCount, setCourtCount] = useState('2');
  const [maxPlayers, setMaxPlayers] = useState('8');
  const [allowGuests, setAllowGuests] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [opened, setOpened] = useState(false);
  const [uncertain, setUncertain] = useState(false);
  const busy = useRef(false);
  const createdId = useRef<string | null>(null);
  const stopped = useRef(false);
  const openedRef = useRef(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (busy.current || createdId.current || stopped.current) return;
    busy.current = true;
    setPending(true);
    setError(null);

    try {
      const result = await createSession(gangId, {
        title,
        venue: venue || null,
        startsAtLocal,
        endsAtLocal,
        courtCount: Number(courtCount),
        maxPlayers: Number(maxPlayers),
        allowGuests,
      });

      if (result.success) {
        createdId.current = result.data.sessionId;
        setSessionId(result.data.sessionId);
        router.refresh();
      } else {
        setError(actionError(result.error));
      }
    } catch {
      stopped.current = true;
      setUncertain(true);
      setError('ยังยืนยันผลการสร้างนัดไม่ได้ โปรดตรวจรายการนัดก่อนสร้างใหม่');
    } finally {
      busy.current = false;
      setPending(false);
    }
  }

  async function openDraft() {
    if (!canOpen || !createdId.current || busy.current || stopped.current || openedRef.current) return;
    busy.current = true;
    setPending(true);
    setError(null);
    try {
      const result = await transitionSession(createdId.current, 'open');
      if (result.success) {
        openedRef.current = true;
        setOpened(true);
        router.refresh();
      } else setError(actionError(result.error));
    } catch {
      stopped.current = true;
      setUncertain(true);
      setError('ยังยืนยันผลการเปิดรับไม่ได้ โปรดตรวจสถานะที่หน้านัด');
    } finally {
      busy.current = false;
      setPending(false);
    }
  }

  const disabled = pending || uncertain;
  if (sessionId) return (
    <VStack gap={4} className="min-w-0 [&_button]:min-h-11 [&_a]:min-h-11" aria-live="polite">
      <Banner status="success" title={opened ? 'เปิดรับสมัครแล้ว' : 'สร้างนัดแล้ว (ยังไม่เปิดรับ)'} />
      {error ? <Banner status="error" title={error} /> : null}
      {canOpen && !opened ? <Button label="เปิดรับสมัคร" variant="primary" onClick={openDraft} isLoading={pending} isDisabled={disabled} /> : null}
      <Button href={`/gangs/${gangId}/sessions/${sessionId}`} label="ดูนัด" variant="secondary" />
    </VStack>
  );

  return (
    <form onSubmit={onSubmit} noValidate aria-labelledby="create-session-title" className="min-w-0">
      <VStack gap={4} className="min-w-0 [&_input]:min-h-11 [&_button]:min-h-11 [&_button]:min-w-11 [&_a]:min-h-11">
        <Heading level={2} id="create-session-title">สร้างนัด</Heading>
        <Text color="secondary">บันทึกเป็นร่างก่อน เปิดรับสมัครได้ในขั้นถัดไปตามสิทธิ์ของคุณ</Text>
        <TextInput label="ชื่อนัด" value={title} onChange={setTitle} isRequired isDisabled={disabled} width="100%" />
        <TextInput label="สนาม" value={venue} onChange={setVenue} isOptional isDisabled={disabled} width="100%" />
        <VStack gap={3} className="min-w-0">
          <DateTimeInput label={`เริ่ม (${timezone})`} timeLabel="เวลาเริ่ม" value={(startsAtLocal || undefined) as ISODateTimeString | undefined} onChange={(value) => setStartsAtLocal(value ?? '')} hourFormat="24h" placeholder="เลือกวันที่เริ่ม" timePlaceholder="เวลาเริ่ม" isRequired isDisabled={disabled} width="100%" className="min-w-0 [&>*]:min-w-0" />
          <DateTimeInput label={`จบ (${timezone})`} timeLabel="เวลาจบ" value={(endsAtLocal || undefined) as ISODateTimeString | undefined} onChange={(value) => setEndsAtLocal(value ?? '')} hourFormat="24h" placeholder="เลือกวันที่จบ" timePlaceholder="เวลาจบ" isRequired isDisabled={disabled} width="100%" className="min-w-0 [&>*]:min-w-0" />
        </VStack>
        <VStack gap={3} className="grid min-w-0 grid-cols-1 sm:grid-cols-2">
          <TextInput label="จำนวนคอร์ท" value={courtCount} onChange={setCourtCount} isDisabled={disabled} width="100%" className="min-w-0" />
          <TextInput label="รับสูงสุด (คน)" value={maxPlayers} onChange={setMaxPlayers} isDisabled={disabled} width="100%" className="min-w-0" />
        </VStack>
        <Switch label="ให้ guest ลงชื่อได้" value={allowGuests} onChange={setAllowGuests} isDisabled={disabled} className="min-w-0 [&_label]:min-h-11 [&_input]:min-w-11" />
        {error ? <Banner status="error" title={error} /> : null}
        <Button type="submit" variant="primary" label="สร้างนัด (ยังไม่เปิดรับ)" isLoading={pending} isDisabled={disabled} />
        {uncertain ? <Button href={`/gangs/${gangId}/sessions`} variant="secondary" label="ตรวจรายการนัด" /> : null}
      </VStack>
    </form>
  );
}
