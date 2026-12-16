import { describe, expect, it } from 'vitest';
import {
  isoDateToUsFormat,
  localDateTime,
  splitForDateTimeInput,
} from '@/e2e-browser/date-time';

describe('isoDateToUsFormat', () => {
  it('reorders YYYY-MM-DD into MM/DD/YYYY', () => {
    expect(isoDateToUsFormat('2026-03-15')).toBe('03/15/2026');
    expect(isoDateToUsFormat('2026-01-01')).toBe('01/01/2026');
  });
});

describe('splitForDateTimeInput', () => {
  it('splits a wallclock string into the date-combobox and 24h time fields', () => {
    expect(splitForDateTimeInput('2026-03-15T14:30')).toEqual({
      date: '03/15/2026',
      time: '14:30',
    });
  });

  it('keeps the time segment unconverted (already HH:mm for hourFormat="24h")', () => {
    expect(splitForDateTimeInput('2026-12-31T00:05')).toEqual({
      date: '12/31/2026',
      time: '00:05',
    });
  });
});

describe('localDateTime + splitForDateTimeInput together (fillSessionTimes logic, TZ-independent)', () => {
  // Fixed instant: 2026-06-15T10:00:00Z = 2026-06-15 17:00 Asia/Bangkok (UTC+7)
  const fixedNow = new Date('2026-06-15T10:00:00Z').getTime();

  it('produces the Bangkok wallclock regardless of the Node process TZ', () => {
    const wallClock = localDateTime(2, fixedNow); // +2h -> 19:00 Bangkok, same day
    expect(wallClock).toBe('2026-06-15T19:00');
    expect(splitForDateTimeInput(wallClock)).toEqual({ date: '06/15/2026', time: '19:00' });
  });

  it('rolls over to the next Bangkok calendar day when the offset crosses midnight', () => {
    const wallClock = localDateTime(10, fixedNow); // 17:00 + 10h -> 03:00 next day Bangkok
    expect(wallClock).toBe('2026-06-16T03:00');
    expect(splitForDateTimeInput(wallClock)).toEqual({ date: '06/16/2026', time: '03:00' });
  });

  it('matches whatever TZ this test process runs under (process.env.TZ is irrelevant)', () => {
    // localDateTime hardcodes timeZone: 'Asia/Bangkok' in its Intl call, so running
    // this file under `TZ=UTC vitest run` or the default TZ must give the same result.
    const before = process.env.TZ;
    try {
      process.env.TZ = 'UTC';
      expect(localDateTime(2, fixedNow)).toBe('2026-06-15T19:00');
    } finally {
      if (before === undefined) delete process.env.TZ;
      else process.env.TZ = before;
    }
    expect(localDateTime(2, fixedNow)).toBe('2026-06-15T19:00');
  });
});
