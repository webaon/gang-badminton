'use client';

import { useRef, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { DateTimeInput, type ISODateTimeString } from '@astryxdesign/core/DateTimeInput';
import { Heading } from '@astryxdesign/core/Heading';
import { Switch } from '@astryxdesign/core/Switch';
import { Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { VStack } from '@astryxdesign/core/VStack';
import { actionError } from '@/lib/i18n/error-text';
import { updateSession, type UpdateSessionInput } from '@/server/actions/sessions';

export type EditSessionFormProps = {
  gangId: string; sessionId: string; timezone: string;
  status: string; canEdit: boolean; initial: UpdateSessionInput;
};

export function EditSessionForm({ gangId, sessionId, timezone, initial, status, canEdit }: EditSessionFormProps) {
  const router = useRouter();
  const [title, setTitle] = useState(initial.title);
  const [venue, setVenue] = useState(initial.venue ?? '');
  const [startsAtLocal, setStartsAtLocal] = useState(initial.startsAtLocal);
  const [endsAtLocal, setEndsAtLocal] = useState(initial.endsAtLocal);
  const [courtCount, setCourtCount] = useState(String(initial.courtCount));
  const [maxPlayers, setMaxPlayers] = useState(String(initial.maxPlayers));
  const [allowGuests, setAllowGuests] = useState(initial.allowGuests);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, setPending] = useState(false);
  const busy = useRef(false);
  const editable = canEdit && (status === 'draft' || status === 'open');
  const disabled = pending || !editable;

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!editable || busy.current) return;
    busy.current = true;
    setPending(true);
    setError(null);
    setSaved(false);
    try {
      const result = await updateSession(sessionId, {
        title, venue: venue || null, startsAtLocal, endsAtLocal,
        courtCount: Number(courtCount), maxPlayers: Number(maxPlayers), allowGuests,
      });
      if (result.success) { setSaved(true); router.refresh(); }
      else setError(actionError(result.error));
    } catch {
      setError(actionError(undefined));
    } finally {
      busy.current = false;
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate aria-labelledby="edit-session-title" className="min-w-0">
      <VStack gap={4} className="min-w-0 [&_input]:min-h-11 [&_button]:min-h-11 [&_button]:min-w-11 [&_a]:min-h-11">
        <Heading level={2} id="edit-session-title">แก้ไขนัด</Heading>
        <Text color="secondary">แก้ไขได้เฉพาะนัดร่างหรือเปิดรับสมัคร ข้อมูลราคาและกติกาที่บันทึกตอนสร้างนัด (snapshot) ไม่เปลี่ยนตามการแก้ไขนี้ หากต้องการใช้ราคาใหม่ต้องสร้างนัดใหม่</Text>
        {!editable ? <Banner status="info" title="นัดนี้แก้ไขไม่ได้แล้ว" /> : null}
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
        {saved ? <Banner status="success" title="บันทึกนัดแล้ว" /> : null}
        {editable ? <Button type="submit" variant="primary" label="บันทึกการแก้ไข" isLoading={pending} isDisabled={disabled} /> : null}
        <Button href={`/gangs/${gangId}/sessions/${sessionId}`} variant="secondary" label="กลับไปหน้านัด" />
      </VStack>
    </form>
  );
}
