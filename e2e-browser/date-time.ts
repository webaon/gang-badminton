/** Test fixtures submit gang wall time, not the Node runner's local time.
 * Fixture gangs use Asia/Bangkok; keep CI (UTC) and local runs equivalent.
 * `now` makes calendar-boundary regression tests deterministic.
 */
export function localDateTime(hoursFromNow: number, now = Date.now()): string {
  const at = new Date(now + hoursFromNow * 60 * 60 * 1000);
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Bangkok',
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(at).map(({ type, value }) => [type, value]));
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
}

import type { Page } from '@playwright/test';

/** `YYYY-MM-DD` → `MM/DD/YYYY` — the typed-text format Astryx `DateTimeInput`'s
 * date combobox parses (verified against its own unit tests; the i18n locale
 * only changes placeholders/display, not the typed-input parser). */
export function isoDateToUsFormat(yyyyMmDd: string): string {
  const [y, m, d] = yyyyMmDd.split('-');
  return `${m}/${d}/${y}`;
}

export type WallClockFields = { date: string; time: string };

/** Split a `localDateTime()` wallclock string into DateTimeInput's two typed
 * fields: the date combobox (`MM/DD/YYYY`) and the 24h time field (`HH:mm`,
 * already in that shape — no conversion needed for `hourFormat="24h"`). */
export function splitForDateTimeInput(wallClock: string): WallClockFields {
  const [datePart, timePart] = wallClock.split('T');
  return { date: isoDateToUsFormat(datePart), time: timePart };
}

/** Fill both Astryx `DateTimeInput` fields (date combobox + time text input)
 * for a session's start/end — CreateSessionForm/EditSessionForm's labels
 * `เริ่ม (<timezone>)` / `จบ (<timezone>)` (date) and `เวลาเริ่ม` / `เวลาจบ`
 * (time, explicit `timeLabel`). The date must be filled before its own time
 * field — DateTimeInput ignores a typed time while no date is set yet. */
export async function fillSessionTimes(
  page: Page,
  startHoursFromNow: number,
  endHoursFromNow: number,
  now = Date.now(),
): Promise<void> {
  const start = splitForDateTimeInput(localDateTime(startHoursFromNow, now));
  const end = splitForDateTimeInput(localDateTime(endHoursFromNow, now));

  for (const [name, timeLabel, fields] of [
    [/^เริ่ม \(Asia\/Bangkok\)/, 'เวลาเริ่ม', start],
    [/^จบ \(Asia\/Bangkok\)/, 'เวลาจบ', end],
  ] as const) {
    const date = page.getByRole('combobox', { name });
    const time = page.getByLabel(timeLabel, { exact: true });
    await date.fill(fields.date);
    await date.blur();
    await time.fill(fields.time);
    await time.blur();
  }
}
