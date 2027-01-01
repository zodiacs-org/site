import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { dateOn, shiftDate } from '../personal-day/clock';

/*
 * Today's "See every contact ranked for <day>" link hands the day it names to
 * Your Day through this tab's sessionStorage. Today's edition is dated in UTC;
 * Your Day, with nothing handed to it, opens on this device's own date. East
 * of UTC late in the day, or west of it early, the two differ, so the link
 * hands over the edition's own date as well as any other day chosen.
 */
const brief = readFileSync(new URL('../../islands/today/TodayBrief.tsx', import.meta.url), 'utf8');
const yourDay = readFileSync(new URL('../../islands/YourDay.tsx', import.meta.url), 'utf8');
const KEY = 'zodiacs.your-day.selected.v1';

// Your Day's own rule for the day it opens on (YourDay.tsx), held to its source below.
const opensOn = (today: string, remembered: string | null) => {
  const min = shiftDate(today, -366);
  const max = shiftDate(today, 366);
  return remembered && remembered >= min && remembered <= max ? remembered : today;
};

describe('the Today to Your Day link', () => {
  it('always hands over the day it names, the edition’s own date included', () => {
    const link = brief.slice(brief.indexOf('data-your-chart-today'), brief.indexOf('See every contact ranked for'));
    expect(link).toContain(`try { sessionStorage.setItem('${KEY}', activeDate); } catch`);
    expect(link).not.toContain('removeItem');
    expect(link).not.toContain('activeDate === editionDate');
    expect(brief).toContain('See every contact ranked for {activeDateLabel} →');
  });

  it('opens Your Day on the edition’s date where this device’s date is already the next day or still the one before', () => {
    const edition = '2027-01-01';
    for (const [instant, zone, device] of [
      ['2027-01-01T12:00:00Z', 'Pacific/Kiritimati', '2027-01-02'],
      ['2027-01-01T20:00:00Z', 'Asia/Tokyo', '2027-01-02'],
      ['2027-01-01T03:00:00Z', 'America/Los_Angeles', '2026-12-31'],
    ] as const) {
      const today = dateOn(new Date(instant), zone);
      expect(today, zone).toBe(device);
      // Before: nothing was handed over for the edition's date, so Your Day read the device's.
      expect(opensOn(today, null), zone).toBe(device);
      // Now the link's own day arrives.
      expect(opensOn(today, edition), zone).toBe(edition);
    }
  });

  it('matches Your Day’s own rule for a handed-over day', () => {
    expect(yourDay).toContain(`const SELECTED_DAY_KEY = '${KEY}';`);
    expect(yourDay).toContain('const MAX_DAYS = 366;');
    expect(yourDay).toContain('const min = shiftDate(now.today, -MAX_DAYS);');
    expect(yourDay).toContain('const max = shiftDate(now.today, MAX_DAYS);');
    expect(yourDay).toContain('const restored = remembered && remembered >= min && remembered <= max ? remembered : now.today;');
  });
});
