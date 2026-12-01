'use client';

import type { ISODateString } from '@astryxdesign/core/Calendar';
import { DateInput } from '@astryxdesign/core/DateInput';
import { TextInput } from '@astryxdesign/core/TextInput';
import { VStack } from '@astryxdesign/core/VStack';

// A draft may be partial or malformed. Only complete wall clocks may leave the form.
const timePattern = /^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/;
export function completeWallClock(value: string) {
  return /^\d{4}-\d{2}-\d{2}T/.test(value) && timePattern.test(value.slice(11));
}

type Props = { label: string; timeLabel: string; value: string; onChange: (draft: string) => void; isDisabled: boolean };
export function SessionWallClock({ label, timeLabel, value, onChange, isDisabled }: Props) {
  const separator = value.indexOf('T');
  const date = separator < 0 ? '' : value.slice(0, separator);
  const time = separator < 0 ? '' : value.slice(separator + 1);
  const invalid = time !== '' && !timePattern.test(time);
  return (
    <VStack gap={2} className="grid min-w-0 grid-cols-1 sm:grid-cols-2">
      <DateInput label={label} value={(date || undefined) as ISODateString | undefined} onChange={(day) => onChange(`${day ?? ''}T${time}`)} isRequired isDisabled={isDisabled} width="100%" />
      <TextInput label={timeLabel} placeholder="HH:mm" value={time.replace(/^(\d\d:\d\d):00$/, '$1')} onChange={(raw) => onChange(`${date}T${raw}`)} isDisabled={isDisabled} width="100%" status={invalid ? { type: 'error', message: 'กรอกเวลาแบบ 24 ชั่วโมง เช่น 18:30' } : undefined} />
    </VStack>
  );
}
