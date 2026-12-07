import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { createLocalTimeModule } from '../../../api/_compute/local-time.mjs';
import { personalDay } from '../../ai-tools/personal/personal-day';
import { birthDayEnds, forbiddenClaim, type PersonalToolContext } from '../../ai-tools/personal/shared';
import { computeYourDay } from '../../islands/your-day/compute';
import { MINOR_NOTE } from '../../ai-tools/features/reading-guards';
import { MINOR_LEFT_OUT_HOUSES, UNTIMED_LIMIT, castDayNatal, localDayBounds, minorLeftOut, readPersonalDay, refineCrossingTimeNearBoundary, settledSunSign, type DayClock } from './day';
import { prepareLocalTime, resolveLocalToUtc } from '../time/localToUtc';
import { NATAL_HOUSE_THEME } from '../natal';
import { softenHealth, softenMinor } from '../../ai-tools/features/reading-guards';
import { transitLine } from '../transits';
import { MAJOR_ASPECT_ORDER, TRANSIT_BODY_ORDER } from '../engine/transit-scan-shared';
import { orbOf, pointName } from './score';
import { clockTime, dateOn } from './clock';
import { bodyLongitude } from '../engine/full.js';
import { REPEATED_BIRTH_TIME, SKIPPED_BIRTH_DATE, SKIPPED_BIRTH_TIME, SkippedBirthDateError, SkippedBirthTimeError } from '../vedic-signs/clock';
import { executeAiTool } from '../../ai-tools/tools';
import { parseYourDayShare, yourDayQuery, yourDayShareUrl, YOUR_DAY_SHARE_KEYS } from './share';

const NOW = new Date('2026-11-09T09:00:00Z');
const SECOND_MS = 1_000;
const HOUR_MS = 3_600_000;

describe('the personal day near geographic poles', () => {
  it.each([90, -90, 89.999, -89.999, 89.99, -89.99])('keeps only defined angles and Moon houses at latitude %s', async (latitude) => {
    const birth = { birthDate: '1990-01-01', time: '12:11', latitude, longitude: 45 };
    const date = '2026-11-09';
    const page = await computeYourDay({ ...birth, birthZone: 'UTC', zone: 'UTC', now: NOW, today: date, date });
    const { data: tool } = await personalDay({ ...birth, zone: 'UTC', currentZone: 'UTC', date }, context);
    const atPole = Math.abs(latitude) > 89.99;
    for (const reading of [page, tool]) {
      expect(reading.points.includes('ASC')).toBe(!atPole);
      expect(reading.points.includes('MC')).toBe(!atPole);
      expect(reading.moon.house !== null).toBe(!atPole);
      expect(reading.limits.some((line) => line.includes('geographic pole'))).toBe(atPole);
      if (atPole) expect(reading.contacts.some(({ point }) => point === 'ASC' || point === 'MC')).toBe(false);
    }
  });
});

/** The ticket's appetite check, with the longing, heat and pleasure a review found too. */
const MINOR_CHECK = /loving|appetite|longing|heat|pleasure|romant|attract/iu;
const context: PersonalToolContext = { now: NOW, localTime: createLocalTimeModule(), resolveZone: async (name) => name, origin: 'https://zodiacs.org', pageOn: true };
const ADULT = { birthDate: '1990-05-03', time: '08:30', zone: 'Europe/Madrid', latitude: 40.42, longitude: -3.7 };

/**
 * A clock that changes once, at `change`, from `before` to `after` minutes east, resolved as the site's resolver
 * resolves: a wall time it showed twice at the pass asked for, one it skipped moved forward by the jump. `calls`
 * collects the pass asked for on each call.
 */
function steppedClock(change: string, before: number, after: number, calls: unknown[] = []): DayClock {
  const at = Date.parse(change);
  return {
    prepareLocalTime: async () => {},
    resolveLocalToUtc: (date, time, _zone, options) => {
      calls.push(options?.fold ?? 'earlier');
      const wall = Date.parse(`${date}T${time}:00Z`);
      const passes = [wall - before * 60_000, wall - after * 60_000].filter((utc, index) => (index === 0 ? utc < at : utc >= at));
      // A skipped or repeated wall time carries the change behind it, as the engine's does.
      const transition = { at: new Date(at).toISOString(), offsetBeforeMinutes: before, offsetAfterMinutes: after };
      if (passes.length === 0) return { utc: new Date(wall - before * 60_000), offsetMinutes: after, flags: ['dst-gap'], transition };
      const utc = options?.fold === 'later' ? Math.max(...passes) : Math.min(...passes);
      return { utc: new Date(utc), offsetMinutes: utc < at ? before : after, flags: passes.length > 1 ? ['dst-fold'] : [], ...(passes.length > 1 ? { transition } : {}) };
    },
  };
}

describe('the /your-day/ page and get_personal_day', () => {
  it('give the same ranked list, Moon and theme for a fixed chart and day', async () => {
    for (const [date, zone] of [['2026-11-09', 'Europe/Madrid'], ['2026-11-12', 'Asia/Bangkok'], ['2027-02-01', 'America/New_York']] as const) {
      const tool = (await personalDay({ ...ADULT, currentZone: zone, date }, context)).data;
      const page = await computeYourDay({ birthDate: ADULT.birthDate, time: ADULT.time, birthZone: ADULT.zone, latitude: ADULT.latitude, longitude: ADULT.longitude, date, zone, today: '2026-11-09', now: new Date('2026-11-09T12:00:00Z') });
      expect(page.contacts.length).toBeGreaterThan(0);
      expect(page.contacts).toEqual(tool.contacts);
      expect(page.moon).toEqual(tool.moon);
      expect(page.theme).toBe(tool.theme);
      expect(page.points).toEqual(tool.points);
      expect(page.middayUtc).toBe(tool.middayUtc);
      expect(page.limits).toEqual(tool.limits);
    }
  });

  it('agree without a birth time too, and say "today" only for today', async () => {
    const tool = (await personalDay({ birthDate: ADULT.birthDate, zone: ADULT.zone, latitude: ADULT.latitude, longitude: ADULT.longitude, currentZone: 'Europe/London', date: '2026-11-10' }, context)).data;
    const page = await computeYourDay({ birthDate: ADULT.birthDate, birthZone: ADULT.zone, latitude: ADULT.latitude, longitude: ADULT.longitude, date: '2026-11-10', zone: 'Europe/London', today: '2026-11-09', now: new Date('2026-11-09T12:00:00Z') });
    expect(page.contacts).toEqual(tool.contacts);
    expect(page.theme).toBe(tool.theme);
    expect(page.limits).toEqual(tool.limits);
    expect(page.points).not.toContain('Moon');
    expect(page.theme).toMatch(/^The strongest contact on Tue 10 Nov 2026 is /u);
    const today = await computeYourDay({ birthDate: ADULT.birthDate, birthZone: ADULT.zone, latitude: ADULT.latitude, longitude: ADULT.longitude, date: '2026-11-09', zone: 'Europe/London', today: '2026-11-09', now: new Date('2026-11-09T12:00:00Z') });
    expect(today.theme).toMatch(/^Today's strongest contact is /u);
  });

  it('shares only the sky date and Sun sign, and nothing else about the birth', async () => {
    const tool = (await personalDay({ ...ADULT, currentZone: 'Europe/Madrid', date: '2026-11-09' }, context)).data;
    expect(tool.pageUrl).toBe('https://zodiacs.org/your-day/');
    expect(tool.shareUrl).toBe('https://zodiacs.org/share/your-day/?day=2026-11-09&s=taurus');
    const url = new URL(tool.shareUrl!);
    expect([...url.searchParams.keys()].every((key) => YOUR_DAY_SHARE_KEYS.includes(key))).toBe(true);
    expect(decodeURIComponent(url.href)).not.toMatch(/1990|05-03|08:30|40\.42|3\.7|Madrid/u);
    expect(parseYourDayShare(url.searchParams)).toEqual({ date: '2026-11-09', sun: 'taurus', ref: null });
  });
});

describe('a birth date the clock repeated or skipped, on the /your-day/ page and get_personal_day', () => {
  const PLACE = { birthZone: 'Pacific/Apia', latitude: -13.83, longitude: -171.76, date: '2026-11-09', zone: 'Europe/Madrid', today: '2026-11-09', now: new Date('2026-11-09T12:00:00Z') };

  it('refuses a date the clock never showed (Apia, 30 December 2011) before anything is worked out, timed or not', async () => {
    for (const time of [undefined, '12:00']) await expect(computeYourDay({ ...PLACE, birthDate: '2011-12-30', time })).rejects.toThrow(RangeError);
    expect((await computeYourDay({ ...PLACE, birthDate: '2011-12-31' })).contacts.length).toBeGreaterThan(0);
  });

  it('reads the Sun over every pass of a date the clock showed twice before settling it', async () => {
    // Apia lived 4 July 1892 twice; the page and the tool read both passes and agree.
    const page = await computeYourDay({ ...PLACE, birthDate: '1892-07-04' });
    const tool = (await personalDay({ birthDate: '1892-07-04', zone: 'Pacific/Apia', latitude: -13.83, longitude: -171.76, currentZone: 'Europe/Madrid', date: '2026-11-09' }, context)).data;
    expect(page.sunSign).toBe('cancer');
    expect(tool.shareUrl).toBe('https://zodiacs.org/share/your-day/?day=2026-11-09&s=cancer');
    // A clock that turned back from 00:00 on 22 December to 00:00 on the 21st, so it showed the 21st twice, with the
    // Sun entering Capricorn (2026-12-21T20:50:14Z) during the second pass: the first pass alone would settle
    // Sagittarius; the whole date leaves it open.
    const D = '2026-12-21';
    const natal = { bodies: [{ body: 'Sun', lon: 269 }], timeKnown: false };
    const calls: unknown[] = [];
    const repeating = steppedClock('2026-12-21T14:00:00Z', 600, -840, calls);
    expect(await settledSunSign(natal, { birthDate: D, zone: 'Etc/Repeating' }, repeating)).toBeNull();
    expect(calls).toContain('later');
    // The same date on a clock that kept UTC+10 settles Sagittarius.
    expect(await settledSunSign(natal, { birthDate: D, zone: 'Etc/Steady' }, steppedClock('2026-12-21T14:00:00Z', 600, 600))).toBe('sagittarius');
  });

  it('end a birth date where the clock jumped out of it, not partway into the next date', async () => {
    // St. John's went from 23:00 on 2 May 1920 straight to 00:00 on 3 May: the page and the tool read the date to
    // 02:30:51 UTC, not to its skipped 23:59 read forward by the jump (03:30:51 UTC).
    const page = await computeYourDay({ ...PLACE, birthZone: 'America/St_Johns', latitude: 47.56, longitude: -52.71, birthDate: '1920-05-02' });
    const tool = (await personalDay({ birthDate: '1920-05-02', zone: 'America/St_Johns', latitude: 47.56, longitude: -52.71, currentZone: 'Europe/Madrid', date: '2026-11-09' }, context)).data;
    expect(page.sunSign).toBe('taurus');
    expect(tool.shareUrl).toBe('https://zodiacs.org/share/your-day/?day=2026-11-09&s=taurus');
    const ends = await birthDayEnds({ birthDate: '1920-05-02', zone: 'America/St_Johns' }, context.localTime);
    expect(ends.map((end) => end.toISOString())).toEqual(['1920-05-02T03:30:52.000Z', '1920-05-03T02:30:51.999Z']);
    // The same jump with the Sun entering Capricorn (2026-12-21T20:50:14Z) in the hour after it: 23:00 on the 21st
    // became 00:00 on the 22nd at 20:30 UTC, so the whole date is Sagittarius. Read to its skipped 23:59, it was not.
    const natal = { bodies: [{ body: 'Sun', lon: 269 }], timeKnown: false };
    expect(await settledSunSign(natal, { birthDate: '2026-12-21', zone: 'Etc/Jump' }, steppedClock('2026-12-21T20:30:00Z', 150, 210))).toBe('sagittarius');
  });

  it('start a birth date where the clock jumped into it, when its 00:00 was skipped partway through the jump', async () => {
    // As Toronto went from 23:30 on 30 March 1919 to 00:30 on 31 March: here 23:30 on 21 December became 00:30 on
    // the 22nd at 20:30 UTC, before the Sun entered Capricorn at 20:50:14 UTC, so the 22nd began in Sagittarius.
    // Read from its skipped 00:00 moved forward by the jump (21:00 UTC), it would settle Capricorn.
    const natal = { bodies: [{ body: 'Sun', lon: 271 }], timeKnown: false };
    expect(await settledSunSign(natal, { birthDate: '2026-12-22', zone: 'Etc/Jump' }, steppedClock('2026-12-21T20:30:00Z', 180, 240))).toBeNull();
    const ends = await birthDayEnds({ birthDate: '1919-03-31', zone: 'America/Toronto' }, context.localTime);
    expect(ends[0].toISOString()).toBe('1919-03-31T04:30:00.000Z');
  });

  it('start and end a birth date at a clock change within a minute, to the second', async () => {
    // Accra left local mean time at 00:00:52 UTC on 2 November 1915: at 0.25 degrees west the birthplace clock went
    // from 23:59:52 on 1 November to 00:00:52 on 2 November, so the 2nd starts and the 1st ends there, not at 00:01.
    const accra = async (birthDate: string) => (await birthDayEnds({ birthDate, zone: 'Africa/Accra', latitude: 5.55, longitude: -0.25 }, context.localTime)).map((end) => end.toISOString());
    expect(await accra('1915-11-02')).toEqual(['1915-11-02T00:00:52.000Z', '1915-11-02T23:59:59.999Z']);
    expect(await accra('1915-11-01')).toEqual(['1915-11-01T00:01:00.000Z', '1915-11-02T00:00:51.999Z']);
    // The same kind of change four seconds before the Sun entered Capricorn (20:50:14 UTC): at 20:50:10 UTC 23:59:50
    // on 21 December became 00:00:50 on the 22nd. The 21st is Sagittarius to its end and the 22nd begins in it; read
    // to whole minutes, both ends fall after the ingress.
    const clock = steppedClock('2026-12-21T20:50:10Z', 189 + 40 / 60, 190 + 40 / 60);
    expect(await settledSunSign({ bodies: [{ body: 'Sun', lon: 269 }], timeKnown: false }, { birthDate: '2026-12-21', zone: 'Etc/Jump' }, clock)).toBe('sagittarius');
    expect(await settledSunSign({ bodies: [{ body: 'Sun', lon: 271 }], timeKnown: false }, { birthDate: '2026-12-22', zone: 'Etc/Jump' }, clock)).toBeNull();
  });

  it('read a birth date given without a zone from 00:00 at UTC+16 to the last millisecond at UTC-16', async () => {
    const ends = await birthDayEnds({ birthDate: '2026-11-09' }, context.localTime);
    expect(ends.map((end) => end.toISOString())).toEqual(['2026-11-08T08:00:00.000Z', '2026-11-10T15:59:59.999Z']);
  });
});

describe('the reading guards on the /your-day/ page and get_personal_day', () => {
  const minorBirthDate = '2009-05-09';

  async function pageAndTool(birthDate: string, date: string, today: string, now = NOW) {
    const { zone, time, latitude, longitude } = ADULT;
    const birth = { birthDate, time, latitude, longitude };
    const page = await computeYourDay({ ...birth, birthZone: zone, date, zone, today, now });
    const { data: tool } = await personalDay({ ...birth, zone, currentZone: zone, date }, { ...context, now });
    return { page, tool };
  }

  it.each([
    { when: 'just before', now: '2027-05-09T11:59:59.999Z', today: '2027-05-09', under18: true },
    { when: 'at', now: '2027-05-09T12:00:00Z', today: '2027-05-09', under18: false },
  ])('apply the correct guards $when midnight at UTC-12 on the 18th birthday', async ({ now, today, under18 }) => {
    // The same future chart has a ranked Pluto contact to natal Venus when read as an adult.
    const { page, tool } = await pageAndTool(minorBirthDate, '2027-06-09', today, new Date(now));
    for (const reading of [page, tool]) {
      expect(reading.under18).toBe(under18);
      expect(reading.limits.includes(MINOR_NOTE)).toBe(under18);
      expect(reading.contacts.some(({ planet, point }) => planet === 'Pluto' && point === 'Venus')).toBe(!under18);
    }
    expect(page.contacts).toEqual(tool.contacts);
    expect(page.limits).toEqual(tool.limits);
  });

  it.each([
    { age: 'an adult', birthDate: ADULT.birthDate },
    { age: 'a minor', birthDate: minorBirthDate },
  ])('give the softened sixth-house line to $age', async ({ birthDate }) => {
    const { page, tool } = await pageAndTool(birthDate, '2026-11-09', '2026-11-09');
    expect(page.moon).toEqual(tool.moon);
    const line = 'The Moon is passing through your sixth house: routines, craft, and the shape of the day.';
    for (const reading of [page, tool]) {
      expect(reading.moon.house).toEqual({ number: 6, line });
      expect(reading.moon.line).toContain(line);
      expect(/health/iu.test(JSON.stringify(reading))).toBe(false);
    }
  });

  it('take the age on today, not on the day read, and leave the natal Venus out for someone under 18', async () => {
    // Born 17 years and 6 months before today (2026-11-09), reading a day 7 months ahead, when they are 18.
    const minor = { birthDate: '2009-05-09', time: '08:30', zone: 'Europe/Madrid', latitude: 40.42, longitude: -3.7 };
    for (const date of ['2027-06-09', '2027-06-01', '2027-06-17']) {
      const tool = (await personalDay({ ...minor, currentZone: 'Europe/Madrid', date }, context)).data;
      const page = await computeYourDay({ birthDate: minor.birthDate, time: minor.time, birthZone: minor.zone, latitude: minor.latitude, longitude: minor.longitude, date, zone: 'Europe/Madrid', today: '2026-11-09', now: new Date('2026-11-09T12:00:00Z') });
      for (const reading of [tool, page]) {
        expect(reading.under18).toBe(true);
        expect(reading.limits).toContain(MINOR_NOTE);
        expect(reading.contacts.some(({ point }) => point === 'Venus')).toBe(false);
        expect(reading.contacts.some((contact) => minorLeftOut(contact.planet, contact.point))).toBe(false);
        expect(JSON.stringify({ ...reading, limits: [] })).not.toMatch(MINOR_CHECK);
      }
      expect(page.contacts).toEqual(tool.contacts);
      expect(page.limits).toEqual(tool.limits);
    }
    // The same day read for an adult still lists the natal Venus when it is touched.
    const adult = await computeYourDay({ birthDate: '1990-05-03', time: '08:30', birthZone: 'Europe/Madrid', latitude: 40.42, longitude: -3.7, date: '2027-06-09', zone: 'Europe/Madrid', today: '2026-11-09', now: new Date('2026-11-09T12:00:00Z') });
    expect(adult.under18).toBe(false);
  }, 60_000);

  it('keep someone born on 1 March under 18 on 29 February of the year they turn 18', async () => {
    const leapDay = new Date('2028-02-29T12:00:00Z');
    const born = { birthDate: '2010-03-01', time: '08:30', zone: 'UTC', latitude: 40.42, longitude: -3.7 };
    const tool = (await personalDay({ ...born, currentZone: 'UTC' }, { ...context, now: leapDay })).data;
    const page = await computeYourDay({ birthDate: born.birthDate, time: born.time, birthZone: born.zone, latitude: born.latitude, longitude: born.longitude, date: '2028-02-29', zone: 'UTC', today: '2028-02-29', now: new Date('2028-02-29T12:00:00Z') });
    for (const reading of [tool, page]) {
      expect(reading.under18).toBe(true);
      expect(reading.limits).toContain(MINOR_NOTE);
    }
    // The next day, 1 March, they are 18.
    const birthday = await computeYourDay({ birthDate: born.birthDate, time: born.time, birthZone: born.zone, latitude: born.latitude, longitude: born.longitude, date: '2028-03-01', zone: 'UTC', today: '2028-03-01', now: new Date('2028-03-01T12:00:00Z') });
    expect(birthday.under18).toBe(false);
  });

  describe('take the age on the calendar date at UTC-12, whatever clock the day is read on', () => {
    // Born 10 November 2008 in Madrid. At 2026-11-10T02:00Z it is already the 10th in Kiritimati (UTC+14) and Madrid,
    // but still the 9th in Los Angeles and at UTC-12: they may live where they are 17, so the care holds everywhere.
    const born = { birthDate: '2008-11-10', time: '08:30', zone: 'Europe/Madrid', latitude: 40.42, longitude: -3.7 };
    const EARLY = new Date('2026-11-10T02:00:00Z');
    const LATE = new Date('2026-11-10T12:00:00Z');
    const tool = async (now: Date, currentZone: string) => (await personalDay({ ...born, currentZone, date: '2026-11-10' }, { ...context, now })).data;
    const page = (now: Date, zone: string, today: string) => computeYourDay({ birthDate: born.birthDate, time: born.time, birthZone: born.zone, latitude: born.latitude, longitude: born.longitude, date: '2026-11-10', zone, today, now });

    it('in get_personal_day, from Los Angeles and from Kiritimati alike', async () => {
      const losAngeles = await tool(EARLY, 'America/Los_Angeles');
      const kiritimati = await tool(EARLY, 'Pacific/Kiritimati');
      for (const reading of [losAngeles, kiritimati]) {
        expect(reading.under18).toBe(true);
        expect(reading.limits).toContain(MINOR_NOTE);
        expect(reading.contacts.some((contact) => minorLeftOut(contact.planet, contact.point))).toBe(false);
      }
      expect((await tool(new Date('2026-11-10T11:59:59Z'), 'Pacific/Kiritimati')).under18).toBe(true);
      expect((await tool(LATE, 'Pacific/Kiritimati')).under18).toBe(false);
      expect((await tool(LATE, 'America/Los_Angeles')).under18).toBe(false);
    }, 60_000);

    it('on the page, on a device in any zone', async () => {
      for (const [zone, today] of [['Pacific/Kiritimati', '2026-11-10'], ['Europe/Madrid', '2026-11-10'], ['America/Los_Angeles', '2026-11-09'], ['UTC', '2026-11-10']] as const) {
        const early = await page(EARLY, zone, today);
        expect(early.under18, zone).toBe(true);
        expect(early.contacts.some((contact) => minorLeftOut(contact.planet, contact.point)), zone).toBe(false);
        expect((await page(LATE, zone, today)).under18, zone).toBe(false);
      }
    }, 60_000);
  });

  it('read a day whose midnight the clock jumped over from the jump, on both resolvers', async () => {
    // Toronto, 31 March 1919: the clocks went from 23:30 EST on the 30th to 00:30 EDT on the 31st (04:30 UTC). The
    // resolver moves the skipped 00:00 to 00:30 EDT (05:00 UTC); the civil day began half an hour before that.
    const site: DayClock = { prepareLocalTime, resolveLocalToUtc };
    const natal = castDayNatal({ birthDate: '1900-01-01', zone: 'America/Toronto' }, context.localTime);
    for (const clock of [context.localTime, site]) {
      const bounds = await localDayBounds('1919-03-31', 'America/Toronto', clock);
      expect(bounds!.map((at) => at.toISOString())).toEqual(['1919-03-31T04:30:00.000Z', '1919-04-01T04:00:00.000Z']);
      const day = await readPersonalDay(natal, { birthDate: '1900-01-01', date: '1919-03-31', zone: 'America/Toronto', now: new Date('1919-03-31T12:00:00Z') }, clock);
      expect(day.middayUtc).toBe('1919-03-31T16:15:00.000Z');
    }
    // An ordinary day keeps its two midnights, and a day the clock skipped (Apia, 30 December 2011) is refused.
    expect((await localDayBounds('2026-11-09', 'Europe/Madrid', site))!.map((at) => at.toISOString())).toEqual(['2026-11-08T23:00:00.000Z', '2026-11-09T23:00:00.000Z']);
    expect(await localDayBounds('2011-12-30', 'Pacific/Apia', site)).toBeNull();
    await expect(readPersonalDay(natal, { birthDate: '1900-01-01', date: '2011-12-30', zone: 'Pacific/Apia', now: NOW }, site)).rejects.toThrow(RangeError);
  });

  it('refuse a birth time the clock skipped and say which pass a repeated one used, before any exact time', async () => {
    const site: DayClock = { prepareLocalTime, resolveLocalToUtc };
    const ON = { occasions: true, coverage: true, personal: true, now: () => NOW };
    const MADRID = { zone: 'Europe/Madrid', latitude: 40.42, longitude: -3.7 };
    // Madrid, 25 Mar 1990: the clocks went from 02:00 straight to 03:00, so 02:30 never showed; read forward it is 03:30.
    await prepareLocalTime('1990-03-25', MADRID.zone);
    for (const time of ['02:00', '02:30', '02:59']) {
      expect(() => castDayNatal({ birthDate: '1990-03-25', time, ...MADRID }, site), time).toThrow(SkippedBirthTimeError);
      const args = { birthDate: '1990-03-25', time, ...MADRID, currentZone: 'Europe/Madrid', date: '2026-11-09' };
      await expect(personalDay(args, context), time).rejects.toThrow(SkippedBirthTimeError);
      // The hosted tool reads it on the new clock, as every hosted tool reads a skipped time, and says so first.
      const read = await executeAiTool('get_personal_day', args, ON);
      if (!read.ok) throw new Error(JSON.stringify(read));
      expect((read.data as { limits: string[] }).limits[0], time).toMatch(/^The birth time given did not exist on the birthplace clock, because the clocks jumped forward past it that day\. /u);
      expect((read.data as { limits: string[] }).limits[0]).not.toMatch(/1990|03-25|02:|Madrid|40\.42|3\.7/iu);
    }
    // Madrid, 30 Sep 1990: the clocks went back from 03:00 to 02:00, so 02:30 showed twice: read at the first pass, said first.
    await prepareLocalTime('1990-09-30', MADRID.zone);
    const repeated = { birthDate: '1990-09-30', time: '02:30', ...MADRID };
    const tool = (await personalDay({ ...repeated, currentZone: 'Europe/Madrid', date: '2026-11-09' }, context)).data;
    const page = await computeYourDay({ birthDate: repeated.birthDate, time: repeated.time, birthZone: MADRID.zone, latitude: MADRID.latitude, longitude: MADRID.longitude, date: '2026-11-09', zone: 'Europe/Madrid', today: '2026-11-09', now: NOW });
    expect(tool.limits[0]).toBe(REPEATED_BIRTH_TIME);
    expect(page.limits).toEqual(tool.limits);
    expect(page.contacts).toEqual(tool.contacts);
    // The minutes either side, and the same dates without a birth time, carry no clock sentence.
    for (const birth of [{ birthDate: '1990-03-25', time: '01:59' }, { birthDate: '1990-03-25', time: '03:00' }, { birthDate: '1990-09-30', time: '03:10' }, { birthDate: '1990-03-25' }, { birthDate: '1990-09-30' }]) {
      const read = (await personalDay({ ...birth, ...MADRID, currentZone: 'Europe/Madrid', date: '2026-11-09' }, context)).data;
      expect(read.limits, JSON.stringify(birth)).not.toContain(REPEATED_BIRTH_TIME);
      expect(read.limits).not.toContain(SKIPPED_BIRTH_TIME);
    }
  });

  it('refuse a birth date the birthplace clock skipped whole, on the page and in the tool', async () => {
    // Kwajalein went from 23:59:59 on 20 August 1993 (UTC-12) to 00:00 on 22 August (UTC+12): the 21st never showed.
    const site: DayClock = { prepareLocalTime, resolveLocalToUtc };
    const ON = { occasions: true, coverage: true, personal: true, now: () => NOW };
    const KWAJALEIN = { zone: 'Pacific/Kwajalein', latitude: 9.19, longitude: 167.42 };
    await prepareLocalTime('1993-08-21', KWAJALEIN.zone);
    expect(() => castDayNatal({ birthDate: '1993-08-21', ...KWAJALEIN }, site)).toThrow(SkippedBirthDateError);
    for (const placed of [{ latitude: KWAJALEIN.latitude, longitude: KWAJALEIN.longitude }, {}]) {
      const args = { birthDate: '1993-08-21', zone: KWAJALEIN.zone, ...placed, currentZone: 'UTC', date: '2026-11-09' };
      await expect(personalDay(args, context)).rejects.toThrow(SkippedBirthDateError);
      const refused = await executeAiTool('get_personal_day', args, ON);
      expect(refused, JSON.stringify(placed)).toMatchObject({ ok: false, error: { code: 'invalid-request', message: SKIPPED_BIRTH_DATE } });
      expect(JSON.stringify(refused)).not.toMatch(/1993|08-21|Kwajalein|9\.19|167/u);
    }
    // The days either side showed.
    for (const birthDate of ['1993-08-20', '1993-08-22']) {
      await prepareLocalTime(birthDate, KWAJALEIN.zone);
      expect(() => castDayNatal({ birthDate, ...KWAJALEIN }, site)).not.toThrow();
      expect((await personalDay({ birthDate, ...KWAJALEIN, currentZone: 'UTC', date: '2026-11-09' }, context)).data.date).toBe('2026-11-09');
    }
  });

  it('give a contact in the stretch two neighbouring dates share to the date the clock showed at its exact moment', async () => {
    // Goose Bay, 25 October 1987: at 00:01 (UTC-3, 03:01 UTC) the clocks went back to 23:01 on the 24th (UTC-4). The
    // 24th's span runs to 03:59:59 UTC and the 25th's starts at 03:00 UTC: the hour between is in both. The clock
    // showed the 25th from 03:00:00 to 03:00:59 UTC and the 24th again from 03:01 UTC.
    const site: DayClock = { prepareLocalTime, resolveLocalToUtc };
    const ZONE = 'America/Goose_Bay';
    const base = castDayNatal({ birthDate: '1960-01-01', time: '12:00', zone: 'UTC' }, site);
    const read = async (exactAt: string, date: string) => {
      // A natal Moon the moving Moon reaches exactly at `exactAt`.
      const natal = { ...base, bodies: base.bodies.map((row) => (row.body === 'Moon' ? { ...row, lon: bodyLongitude('Moon', new Date(exactAt)) } : row)) };
      const day = await readPersonalDay(natal, { birthDate: '1960-01-01', date, zone: ZONE, now: NOW }, site);
      // Every exact time a reading gives is on its own date.
      for (const contact of day.contacts) if (contact.exactAt) expect(dateOn(new Date(contact.exactAt), ZONE), `${date} ${contact.title}`).toBe(date);
      return day.contacts.find((contact) => contact.planet === 'Moon' && contact.point === 'Moon' && contact.aspect === 'conjunction');
    };
    const near = (at: string | null | undefined, want: string) => at !== null && at !== undefined && Math.abs(Date.parse(at) - Date.parse(want)) < 60_000;
    // 03:30 UTC is 23:30 on the 24th, the second time round: the 24th's contact, exact then, and not the 25th's.
    expect(near((await read('1987-10-25T03:30:00Z', '1987-10-24'))?.exactAt, '1987-10-25T03:30:00Z')).toBe(true);
    expect(near((await read('1987-10-25T03:30:00Z', '1987-10-25'))?.exactAt, '1987-10-25T03:30:00Z')).toBe(false);
    // 03:00:20 UTC is 00:00:20 on the 25th: the 25th's contact, and not the 24th's.
    expect(near((await read('1987-10-25T03:00:20Z', '1987-10-25'))?.exactAt, '1987-10-25T03:00:20Z')).toBe(true);
    expect(near((await read('1987-10-25T03:00:20Z', '1987-10-24'))?.exactAt, '1987-10-25T03:00:20Z')).toBe(false);
  });

  it('leave out every contact and house line a minor could see that the check catches', () => {
    let kept = 0;
    for (const mover of TRANSIT_BODY_ORDER) for (const point of [...TRANSIT_BODY_ORDER, 'ASC', 'MC'] as const) for (const aspect of MAJOR_ASPECT_ORDER) {
      if (minorLeftOut(mover, point)) continue;
      kept += 1;
      expect(softenHealth(softenMinor(transitLine(mover, aspect, pointName(point)))), `${mover} ${aspect} ${point}`).not.toMatch(MINOR_CHECK);
    }
    expect(kept).toBeGreaterThan(250);
    for (let house = 1; house <= 12; house += 1) {
      if (MINOR_LEFT_OUT_HOUSES.includes(house)) continue;
      expect(softenHealth(softenMinor(NATAL_HOUSE_THEME[house])), `house ${house}`).not.toMatch(MINOR_CHECK);
    }
  });

  it('leave the Moon\'s fifth-house line out for a minor, on the page and in the tool', async () => {
    const minor = { birthDate: '2010-05-03', time: '08:30', zone: 'Europe/Madrid', latitude: 40.42, longitude: -3.7 };
    let fifth = 0;
    for (let day = 1; day <= 30; day += 1) {
      const date = `2026-11-${String(day).padStart(2, '0')}`;
      const adult = await computeYourDay({ birthDate: '1990-05-03', time: minor.time, birthZone: minor.zone, latitude: minor.latitude, longitude: minor.longitude, date, zone: 'Europe/Madrid', today: '2026-11-09', now: new Date('2026-11-09T12:00:00Z') });
      const page = await computeYourDay({ birthDate: minor.birthDate, time: minor.time, birthZone: minor.zone, latitude: minor.latitude, longitude: minor.longitude, date, zone: 'Europe/Madrid', today: '2026-11-09', now: new Date('2026-11-09T12:00:00Z') });
      const tool = (await personalDay({ ...minor, currentZone: 'Europe/Madrid', date }, context)).data;
      expect(page.moon).toEqual(tool.moon);
      expect(page.moon.line).not.toMatch(MINOR_CHECK);
      if (adult.moon.house?.number === 5) { fifth += 1; expect(page.moon.house).toBeNull(); }
    }
    expect(fifth).toBeGreaterThan(0);
  }, 60_000);

  it('never read the sixth house as health', async () => {
    let sixth = 0;
    for (let day = 1; day <= 30; day += 1) {
      const date = `2026-11-${String(day).padStart(2, '0')}`;
      const page = await computeYourDay({ birthDate: ADULT.birthDate, time: ADULT.time, birthZone: ADULT.zone, latitude: ADULT.latitude, longitude: ADULT.longitude, date, zone: 'Europe/Madrid', today: '2026-11-09', now: new Date('2026-11-09T12:00:00Z') });
      if (page.moon.house?.number !== 6) continue;
      sixth += 1;
      const tool = (await personalDay({ ...ADULT, currentZone: 'Europe/Madrid', date }, context)).data;
      expect(page.moon).toEqual(tool.moon);
      expect(page.moon.house.line).toBe('The Moon is passing through your sixth house: routines, craft, and the shape of the day.');
      expect(JSON.stringify(page)).not.toMatch(/health/iu);
      expect(JSON.stringify(tool)).not.toMatch(/health/iu);
    }
    expect(sixth).toBeGreaterThan(0);
  }, 60_000);
});

describe('applying, separating and exact times on the /your-day/ page and get_personal_day', () => {
  const site: DayClock = { prepareLocalTime, resolveLocalToUtc };
  const MINUTE = 60_000;

  it('read applying or separating from the way the orb is moving at midday, even when it is exact within the hour after', async () => {
    // A date-only chart, read on 24 November 2026 on UTC: midday is 12:00 UTC.
    await prepareLocalTime('1990-05-03', 'UTC');
    const base = castDayNatal({ birthDate: '1990-05-03', zone: 'UTC' }, site);
    const midday = Date.parse('2026-11-24T12:00:00Z');
    const moonAt = (offset: number) => bodyLongitude('Moon', new Date(midday + offset));
    const read = async (minutes: number) => {
      // A natal Venus the moving Moon trines exactly `minutes` after midday.
      const venus = (moonAt(minutes * MINUTE) + 120) % 360;
      const natal = { ...base, bodies: base.bodies.map((row) => (row.body === 'Venus' ? { ...row, lon: venus } : row)) };
      const day = await readPersonalDay(natal, { birthDate: '1990-05-03', date: '2026-11-24', zone: 'UTC', now: NOW }, site);
      expect(day.middayUtc).toBe('2026-11-24T12:00:00.000Z');
      const contact = day.contacts.find((entry) => entry.planet === 'Moon' && entry.point === 'Venus' && entry.aspect === 'trine');
      expect(contact, `${minutes} minutes`).toBeDefined();
      // Without a birth time no exact moment is given, so the direction alone says which.
      expect(contact!.exactAt).toBeNull();
      return { applying: contact!.applying, orb: (offset: number) => orbOf(moonAt(offset), venus, 'trine') };
    };

    // Exact 20 minutes after midday: the orb is closing at midday, and an hour later it is past exact and wider than
    // at midday, which is what read it as separating before.
    const crossing = await read(20);
    expect(crossing.orb(SECOND_MS)).toBeLessThan(crossing.orb(0));
    expect(crossing.orb(HOUR_MS)).toBeGreaterThan(crossing.orb(0));
    expect(crossing.applying).toBe(true);
    // Exact 40 minutes after midday, and 3 hours after: closing at midday.
    expect((await read(40)).applying).toBe(true);
    expect((await read(180)).applying).toBe(true);
    // Exact 20 minutes and 3 hours before midday: past exact and opening at midday.
    expect((await read(-20)).applying).toBe(false);
    expect((await read(-180)).applying).toBe(false);
  });

  it('give a time the clock showed twice with its UTC offset, and every other time as HH:MM', () => {
    // New York turned its clocks back from 02:00 (UTC-4) to 01:00 (UTC-5) on 1 November 2026: 01:03 came round twice.
    expect(clockTime(new Date('2026-11-01T05:03:00Z'), 'America/New_York')).toBe('01:03 (UTC-4)');
    expect(clockTime(new Date('2026-11-01T06:03:00Z'), 'America/New_York')).toBe('01:03 (UTC-5)');
    expect(clockTime(new Date('2026-11-01T04:59:00Z'), 'America/New_York')).toBe('00:59');
    expect(clockTime(new Date('2026-11-01T07:00:00Z'), 'America/New_York')).toBe('02:00');
    // The spring change skips an hour and repeats none.
    expect(clockTime(new Date('2026-03-08T07:30:00Z'), 'America/New_York')).toBe('03:30');
    // London, 25 October 2026, and Lord Howe's half-hour change on 5 April 2026.
    expect(clockTime(new Date('2026-10-25T00:30:00Z'), 'Europe/London')).toBe('01:30 (UTC+1)');
    expect(clockTime(new Date('2026-10-25T01:30:00Z'), 'Europe/London')).toBe('01:30 (UTC+0)');
    expect(clockTime(new Date('2026-04-04T14:45:00Z'), 'Australia/Lord_Howe')).toBe('01:45 (UTC+11)');
    expect(clockTime(new Date('2026-04-04T15:15:00Z'), 'Australia/Lord_Howe')).toBe('01:45 (UTC+10:30)');
    expect(clockTime(new Date('2026-11-24T12:00:00Z'), 'UTC')).toBe('12:00');
  });

  it('give an exact moment in the repeated hour with the offset, on both passes of 01:03 in New York', async () => {
    await prepareLocalTime('1960-01-01', 'UTC');
    const base = castDayNatal({ birthDate: '1960-01-01', time: '12:00', zone: 'UTC' }, site);
    const exactLocal = async (exactAt: string) => {
      // A natal Moon the moving Moon reaches exactly at `exactAt`.
      const natal = { ...base, bodies: base.bodies.map((row) => (row.body === 'Moon' ? { ...row, lon: bodyLongitude('Moon', new Date(exactAt)) } : row)) };
      const day = await readPersonalDay(natal, { birthDate: '1960-01-01', date: '2026-11-01', zone: 'America/New_York', now: NOW }, site);
      const contact = day.contacts.find((entry) => entry.planet === 'Moon' && entry.point === 'Moon' && entry.aspect === 'conjunction');
      expect(Math.abs(Date.parse(contact!.exactAt!) - Date.parse(exactAt))).toBeLessThan(MINUTE / 4);
      return { local: contact!.exactLocal };
    };
    const first = await exactLocal('2026-11-01T05:03:30Z');
    expect(first.local).toBe('01:03 (UTC-4)');
    expect((await exactLocal('2026-11-01T06:03:30Z')).local).toBe('01:03 (UTC-5)');
    expect((await exactLocal('2026-11-01T17:03:30Z')).local).toBe('12:03');
  });

  it('include seconds when a stationing planet crosses the same natal point twice inside one minute', async () => {
    await prepareLocalTime('1990-11-13', 'UTC');
    const base = castDayNatal({ birthDate: '1990-11-13', time: '15:08', zone: 'UTC' }, site);
    // Find Mercury's retrograde station peak on 2026-10-24 in the active ephemeris, then step 5 seconds off peak so both passes land inside one minute.
    let lo = Date.parse('2026-10-24T06:00:00Z');
    let hi = Date.parse('2026-10-24T08:00:00Z');
    for (let step = 0; step < 56; step += 1) {
      const m1 = lo + (hi - lo) / 3;
      const m2 = hi - (hi - lo) / 3;
      if (bodyLongitude('Mercury', new Date(m1)) < bodyLongitude('Mercury', new Date(m2))) lo = m1;
      else hi = m2;
    }
    const peakMs = (lo + hi) / 2;
    const target = bodyLongitude('Mercury', new Date(peakMs + 5_000));
    const natal = { ...base, bodies: base.bodies.map((row) => (row.body === 'Sun' ? { ...row, lon: target } : row)) };
    const day = await readPersonalDay(natal, { birthDate: '1990-11-13', date: '2026-10-24', zone: 'UTC', now: new Date('2026-10-24T12:00:00Z') }, site);
    const contact = day.contacts.find((entry) => entry.planet === 'Mercury' && entry.aspect === 'conjunction' && entry.point === 'Sun');
    expect(contact?.exactPasses?.length).toBe(2);
    const [first, second] = contact!.exactPasses!;
    expect(first.local).toMatch(/^\d{2}:\d{2}:\d{2}$/u);
    expect(second.local).toMatch(/^\d{2}:\d{2}:\d{2}$/u);
    expect(first.local.slice(0, 5)).toBe(second.local.slice(0, 5));
    expect(first.local).not.toBe(second.local);
    expect(contact?.exactLocal).toBe(`${first.local} and ${second.local}`);

    // If two passes near a station land inside the exact same second, preserve both instants and avoid repeating the same timestamp.
    const sameSecondTarget = bodyLongitude('Mercury', new Date(peakMs + 350));
    const sameSecondNatal = { ...base, bodies: base.bodies.map((row) => (row.body === 'Sun' ? { ...row, lon: sameSecondTarget } : row)) };
    const sameSecondDay = await readPersonalDay(sameSecondNatal, { birthDate: '1990-11-13', date: '2026-10-24', zone: 'UTC', now: new Date('2026-10-24T12:00:00Z') }, site);
    const sameSecondContact = sameSecondDay.contacts.find((entry) => entry.planet === 'Mercury' && entry.aspect === 'conjunction' && entry.point === 'Sun');
    expect(sameSecondContact?.exactPasses?.length).toBe(2);
    const [passA, passB] = sameSecondContact!.exactPasses!;
    expect(passA.at).not.toBe(passB.at);
    expect(passA.local).toMatch(/^\d{2}:\d{2}:\d{2}$/u);
    expect(passB.local).toBe(passA.local);
    expect(sameSecondContact?.exactLocal).toBe(`${passA.local} (twice within the same second)`);

    // When local noon falls between two close station passes (within a minute), applying follows the local slope at noon instead of stepping across both passes.
    const wideTarget = bodyLongitude('Mercury', new Date(peakMs + 20_000));
    const wideNatal = { ...base, bodies: base.bodies.map((row) => (row.body === 'Sun' ? { ...row, lon: wideTarget } : row)) };
    const clockWithMidday = (middayMs: number): DayClock => {
      const dayStartMs = middayMs - 12 * HOUR_MS;
      const offsetMinutes = (Date.parse('2026-10-24T00:00:00Z') - dayStartMs) / 60_000;
      return {
        prepareLocalTime: async () => {},
        resolveLocalToUtc: (dayDate) => ({
          utc: new Date(Date.parse(`${dayDate}T00:00:00Z`) - offsetMinutes * 60_000),
          offsetMinutes,
          flags: [],
        }),
      };
    };
    const afterStation = await readPersonalDay(wideNatal, { birthDate: '1990-11-13', date: '2026-10-24', zone: 'UTC', now: new Date('2026-10-24T12:00:00Z') }, clockWithMidday(peakMs + 5_000));
    const applyingContact = afterStation.contacts.find((entry) => entry.planet === 'Mercury' && entry.aspect === 'conjunction' && entry.point === 'Sun');
    expect(applyingContact?.exactPasses?.length).toBe(2);
    expect(applyingContact?.applying).toBe(true);

    const beforeStation = await readPersonalDay(wideNatal, { birthDate: '1990-11-13', date: '2026-10-24', zone: 'UTC', now: new Date('2026-10-24T12:00:00Z') }, clockWithMidday(peakMs - 5_000));
    const separatingContact = beforeStation.contacts.find((entry) => entry.planet === 'Mercury' && entry.aspect === 'conjunction' && entry.point === 'Sun');
    expect(separatingContact?.exactPasses?.length).toBe(2);
    expect(separatingContact?.applying).toBe(false);

    // Even 200 ms on either side of the station (less than a 1 s forward step), applying reflects the true local slope without crossing the turn.
    const justBeforeStation = await readPersonalDay(wideNatal, { birthDate: '1990-11-13', date: '2026-10-24', zone: 'UTC', now: new Date('2026-10-24T12:00:00Z') }, clockWithMidday(peakMs - 200));
    const justBeforeContact = justBeforeStation.contacts.find((entry) => entry.planet === 'Mercury' && entry.aspect === 'conjunction' && entry.point === 'Sun');
    expect(justBeforeContact?.exactPasses?.length).toBe(2);
    expect(justBeforeContact?.applying).toBe(false);

    const justAfterStation = await readPersonalDay(wideNatal, { birthDate: '1990-11-13', date: '2026-10-24', zone: 'UTC', now: new Date('2026-10-24T12:00:00Z') }, clockWithMidday(peakMs + 200));
    const justAfterContact = justAfterStation.contacts.find((entry) => entry.planet === 'Mercury' && entry.aspect === 'conjunction' && entry.point === 'Sun');
    expect(justAfterContact?.exactPasses?.length).toBe(2);
    expect(justAfterContact?.applying).toBe(true);

    // When a slow planet is within 1e-8 deg of exact at local midnight and crosses 0.6s later without reversing,
    // drop the scanner's synthetic midnight hit and report only the single real crossing.
    const saturnCrossMs = Date.parse('2026-07-26T00:00:00.601Z');
    const saturnTarget = bodyLongitude('Saturn', new Date(saturnCrossMs));
    const saturnNatal = { ...base, bodies: base.bodies.map((row) => (row.body === 'Sun' ? { ...row, lon: saturnTarget } : row)) };
    const saturnDay = await readPersonalDay(saturnNatal, { birthDate: '1990-11-13', date: '2026-07-26', zone: 'UTC', now: new Date('2026-07-26T12:00:00Z') }, site);
    const saturnContact = saturnDay.contacts.find((entry) => entry.planet === 'Saturn' && entry.aspect === 'conjunction' && entry.point === 'Sun');
    expect(saturnContact?.exactPasses).toBeUndefined();
    expect(saturnContact?.exactAt).not.toBe('2026-07-26T00:00:00.000Z');
    expect(Math.abs(Date.parse(saturnContact!.exactAt!) - saturnCrossMs)).toBeLessThan(50);
    expect(saturnContact?.exactLocal).toBe('00:00');

    // When a stationing outer planet crosses 1 minute BEFORE local midnight (previous day) and returns 20 minutes after
    // midnight, the next day must report ONLY the return pass — never a synthetic midnight hit for the previous day's pass.
    // Etc/GMT+9 is UTC-09:00, so 2027-09-14 23:59 local is 2027-09-15T08:59:00Z.
    const uranusPrevDayUtc = new Date('2027-09-15T08:59:00.000Z');
    const uranusTarget = bodyLongitude('Uranus', uranusPrevDayUtc);
    const uranusNatal = { ...base, bodies: base.bodies.map((row) => (row.body === 'Sun' ? { ...row, lon: uranusTarget } : row)) };
    const uranusSep15 = await readPersonalDay(uranusNatal, { birthDate: '1990-11-13', date: '2027-09-15', zone: 'Etc/GMT+9', now: new Date('2027-09-15T12:00:00Z') }, site);
    const uranusContact = uranusSep15.contacts.find((entry) => entry.planet === 'Uranus' && entry.aspect === 'conjunction' && entry.point === 'Sun');
    expect(uranusContact?.exactPasses).toBeUndefined();
    expect(uranusContact?.exactLocal).not.toBe('00:00');
    expect(uranusContact?.exactLocal).toMatch(/^00:(?:1\d|2\d)$/u);
    const uranusSep14 = await readPersonalDay(uranusNatal, { birthDate: '1990-11-13', date: '2027-09-14', zone: 'Etc/GMT+9', now: new Date('2027-09-14T12:00:00Z') }, site);
    const uranusPrevContact = uranusSep14.contacts.find((entry) => entry.planet === 'Uranus' && entry.aspect === 'conjunction' && entry.point === 'Sun');
    expect(uranusPrevContact?.exactPasses).toBeUndefined();
    expect(uranusPrevContact?.exactLocal).toBe('23:59');

    // A genuine crossing landing right on local midnight is preserved on the new day and excluded from the previous day.
    const exactMidnightMs = Date.parse('2026-11-09T00:00:00.000Z');
    const midnightTarget = bodyLongitude('Mars', new Date(exactMidnightMs));
    const midnightNatal = { ...base, bodies: base.bodies.map((row) => (row.body === 'Sun' ? { ...row, lon: midnightTarget } : row)) };
    const midnightPrev = await readPersonalDay(midnightNatal, { birthDate: '1990-11-13', date: '2026-11-08', zone: 'UTC', now: new Date('2026-11-08T12:00:00Z') }, site);
    const midnightDay = await readPersonalDay(midnightNatal, { birthDate: '1990-11-13', date: '2026-11-09', zone: 'UTC', now: new Date('2026-11-09T12:00:00Z') }, site);
    expect(midnightPrev.contacts.find((entry) => entry.planet === 'Mars' && entry.aspect === 'conjunction' && entry.point === 'Sun')?.exactAt ?? null).toBeNull();
    const midnightContact = midnightDay.contacts.find((entry) => entry.planet === 'Mars' && entry.aspect === 'conjunction' && entry.point === 'Sun');
    expect(midnightContact?.exactPasses).toBeUndefined();
    expect(midnightContact?.exactLocal).toBe('00:00');
    expect(midnightContact?.exactAt).toBe('2026-11-09T00:00:00.000Z');

    // Crossings milliseconds before or after midnight must be assigned to exactly one adjacent day (never both, never neither).
    const beforeMidnightMs = Date.parse('2026-11-08T23:59:59.997Z');
    const beforeMidnightNatal = { ...base, bodies: base.bodies.map((row) => (row.body === 'Sun' ? { ...row, lon: bodyLongitude('Sun', new Date(beforeMidnightMs)) } : row)) };
    const nov8Before = await readPersonalDay(beforeMidnightNatal, { birthDate: '1990-11-13', date: '2026-11-08', zone: 'UTC', now: new Date('2026-11-08T12:00:00Z') }, site);
    const nov9Before = await readPersonalDay(beforeMidnightNatal, { birthDate: '1990-11-13', date: '2026-11-09', zone: 'UTC', now: new Date('2026-11-09T12:00:00Z') }, site);
    const nov8BeforeHit = nov8Before.contacts.find((entry) => entry.planet === 'Sun' && entry.aspect === 'conjunction' && entry.point === 'Sun');
    const nov9BeforeHit = nov9Before.contacts.find((entry) => entry.planet === 'Sun' && entry.aspect === 'conjunction' && entry.point === 'Sun');
    expect(nov8BeforeHit?.exactAt).toBe('2026-11-08T23:59:59.997Z');
    expect(nov8BeforeHit?.exactLocal).toBe('23:59');
    expect(nov9BeforeHit?.exactAt ?? null).toBeNull();

    const afterMidnightMs = Date.parse('2026-11-09T00:00:00.003Z');
    const afterMidnightNatal = { ...base, bodies: base.bodies.map((row) => (row.body === 'Sun' ? { ...row, lon: bodyLongitude('Sun', new Date(afterMidnightMs)) } : row)) };
    const nov8After = await readPersonalDay(afterMidnightNatal, { birthDate: '1990-11-13', date: '2026-11-08', zone: 'UTC', now: new Date('2026-11-08T12:00:00Z') }, site);
    const nov9After = await readPersonalDay(afterMidnightNatal, { birthDate: '1990-11-13', date: '2026-11-09', zone: 'UTC', now: new Date('2026-11-09T12:00:00Z') }, site);
    const nov8AfterHit = nov8After.contacts.find((entry) => entry.planet === 'Sun' && entry.aspect === 'conjunction' && entry.point === 'Sun');
    const nov9AfterHit = nov9After.contacts.find((entry) => entry.planet === 'Sun' && entry.aspect === 'conjunction' && entry.point === 'Sun');
    expect(nov8AfterHit?.exactAt ?? null).toBeNull();
    expect(nov9AfterHit?.exactAt).toBe('2026-11-09T00:00:00.003Z');
    expect(nov9AfterHit?.exactLocal).toBe('00:00');

    // A sub-millisecond crossing between 23:59:59.999Z and 00:00:00.000Z still belongs solely to the earlier day.
    const subMsTarget = (bodyLongitude('Sun', new Date(exactMidnightMs - 1)) + bodyLongitude('Sun', new Date(exactMidnightMs))) / 2;
    const subMsNatal = { ...base, bodies: base.bodies.map((row) => (row.body === 'Sun' ? { ...row, lon: subMsTarget } : row)) };
    const nov8SubMs = await readPersonalDay(subMsNatal, { birthDate: '1990-11-13', date: '2026-11-08', zone: 'UTC', now: new Date('2026-11-08T12:00:00Z') }, site);
    const nov9SubMs = await readPersonalDay(subMsNatal, { birthDate: '1990-11-13', date: '2026-11-09', zone: 'UTC', now: new Date('2026-11-09T12:00:00Z') }, site);
    expect(nov8SubMs.contacts.find((entry) => entry.planet === 'Sun' && entry.aspect === 'conjunction' && entry.point === 'Sun')?.exactAt).toBe('2026-11-08T23:59:59.999Z');
    expect(nov9SubMs.contacts.find((entry) => entry.planet === 'Sun' && entry.aspect === 'conjunction' && entry.point === 'Sun')?.exactAt ?? null).toBeNull();

    // Asymmetric multi-pass crossings straddling midnight (e.g. -30 ms and +170 ms) and same-side pairs (+10 ms and +170 ms)
    // must each refine to their own root instead of collapsing both passes onto the closer one.
    const boundary = exactMidnightMs;
    const straddlingError = (ms: number) => (ms - (boundary - 30)) * (ms - (boundary + 170));
    expect(refineCrossingTimeNearBoundary(straddlingError, boundary - 27, boundary)).toBe(boundary - 30);
    expect(refineCrossingTimeNearBoundary(straddlingError, boundary + 173, boundary)).toBe(boundary + 170);

    const sameSideError = (ms: number) => (ms - (boundary + 10)) * (ms - (boundary + 170));
    expect(refineCrossingTimeNearBoundary(sameSideError, boundary + 13, boundary)).toBe(boundary + 10);
    expect(refineCrossingTimeNearBoundary(sameSideError, boundary + 172, boundary)).toBe(boundary + 172);
  });

  it('still computes Your Day when an unrelated historical zone shard fails, and fails without retrying when the needed shard fails', async () => {
    const requested: string[] = [];
    const preload = async (date: string, zone: string) => {
      requested.push(`${date}:${zone}`);
      if (zone === 'Asia/Taipei') throw new Error('simulated shard outage');
      await prepareLocalTime(date, zone);
    };
    const modern = await computeYourDay({
      birthDate: '1990-05-03', time: '08:30', birthZone: 'Europe/Madrid', latitude: 40.42, longitude: -3.7,
      date: '2026-11-09', zone: 'Europe/Madrid', today: '2026-11-09', now: NOW,
    }, preload);
    expect(modern.date).toBe('2026-11-09');
    expect(requested).toHaveLength(17);
    expect(requested.some((entry) => entry.startsWith('1990-05-03:'))).toBe(false);
    expect(requested.some((entry) => entry.includes('Europe/Madrid'))).toBe(false);

    // Pre-1970 birth in a fixed-offset zone (UTC) still succeeds even when every historical shard fails (including Europe/Rome).
    requested.length = 0;
    const allShardsDown = async (date: string, zone: string) => {
      requested.push(`${date}:${zone}`);
      if (date === '1900-01-01') throw new Error('simulated shard outage');
      await prepareLocalTime(date, zone);
    };
    const historicalUtc = await computeYourDay({
      birthDate: '1965-05-03', time: '08:30', birthZone: 'UTC', latitude: 51.5, longitude: 0,
      date: '2026-11-09', zone: 'UTC', today: '2026-11-09', now: NOW,
    }, allShardsDown);
    expect(historicalUtc.date).toBe('2026-11-09');
    expect(requested).toHaveLength(17);
    expect(requested.some((entry) => entry.startsWith('1965-05-03:'))).toBe(false);

    // Pre-1970 birth whose own shard (Asia/Taipei, bucket 0) failed rejects with that error without retrying.
    requested.length = 0;
    await expect(computeYourDay({
      birthDate: '1965-05-03', time: '08:30', birthZone: 'Asia/Taipei', latitude: 25.03, longitude: 121.56,
      date: '2026-11-09', zone: 'UTC', today: '2026-11-09', now: NOW,
    }, preload)).rejects.toThrow('simulated shard outage');
    expect(requested).toHaveLength(17);
    expect(requested.some((entry) => entry.startsWith('1965-05-03:'))).toBe(false);
  });
});

describe('the your-day share link', () => {
  const ok = { day: '2026-11-09', s: 'taurus' };
  it('reads only its own keys (day, s, optional ref), each once, from fixed vocabularies', () => {
    expect(parseYourDayShare(new URLSearchParams(ok))).toEqual({ date: '2026-11-09', sun: 'taurus', ref: null });
    expect(parseYourDayShare(new URLSearchParams({ ...ok, ref: 'chatgpt' }))?.ref).toBe('chatgpt');
    for (const bad of [
      { ...ok, day: '2026-02-30' }, { ...ok, day: '1990-5-3' }, { ...ok, s: 'ophiuchus' }, { ...ok, s: 'Taurus' },
      { ...ok, p: 'mars', a: 'square', n: 'asc', c: '75' }, { ...ok, m: 'leo' }, { ...ok, r: 'libra' },
      { ...ok, ref: 'x' }, { ...ok, t: '08:30' }, { ...ok, lat: '40' },
    ]) expect(parseYourDayShare(new URLSearchParams(bad)), JSON.stringify(bad)).toBeNull();
    expect(parseYourDayShare(new URLSearchParams({ day: '2026-11-09' }))).toBeNull();
    expect(parseYourDayShare(new URLSearchParams('day=2026-11-09&day=2026-11-10&s=taurus'))).toBeNull();
  });

  it('round-trips and refuses values outside the vocabularies', () => {
    const share = parseYourDayShare(new URLSearchParams(ok))!;
    expect(parseYourDayShare(new URLSearchParams(yourDayQuery(share)))).toEqual(share);
    expect(yourDayShareUrl('https://zodiacs.org', { date: '2026-11-09', sun: 'ophiuchus' })).toBeNull();
    expect(yourDayShareUrl('https://zodiacs.org', { date: '2026-11-09', sun: null })).toBeNull();
    expect(yourDayShareUrl('https://zodiacs.org', { date: '2026-05-03', sun: 'taurus' })).toBe('https://zodiacs.org/share/your-day/?day=2026-05-03&s=taurus');
  });
});

describe('the /your-day/ page copy', () => {
  it('passes the copy rule and has no dashes', () => {
    const text = ['src/pages/your-day/index.astro', 'src/islands/YourDay.tsx'].map((path) => readFileSync(path, 'utf8')).join('\n');
    expect(text).toContain(UNTIMED_LIMIT);
    expect(forbiddenClaim(text.replace(/<style[\s\S]*?<\/style>/gu, ''))).toBeNull();
    expect(text).not.toMatch(/crypto|token|blockchain|market|invest|stock/iu);
  });
});
