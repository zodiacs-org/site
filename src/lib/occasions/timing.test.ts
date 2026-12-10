import { readFileSync } from 'node:fs';
import { afterAll, describe, expect, it } from 'vitest';
import { createLocalTimeModule } from '../../../api/_compute/local-time.mjs';
import { GOOD_DAYS_LAST, findGoodDays } from '../good-days/find';
import { readGoodDaysLink } from '../../islands/GoodDayFinder';
import { OCCASION_TIMING_BASIS, goodDaysAround, needsPlaceLine, occasionTiming, verdictFor, type OccasionTiming } from './timing';

const clock = createLocalTimeModule();
afterAll(() => clock.dispose());
/** The real ephemeris runs for each day: well under a second locally, more on a loaded CI runner. */
const TIMEOUT = 30_000;
/** A December 2026 afternoon, as the live report was made. */
const NOW = new Date('2026-12-10T12:00:00Z');
const words = (timing: OccasionTiming | null) => (timing === null ? [] : Object.values(timing).flatMap((value) => (typeof value === 'string' ? [value] : typeof value === 'object' ? Object.values(value) : [])));

describe('an occasion on a day the good day finder would avoid', { timeout: TIMEOUT }, () => {
  it('says what /good-days/ says for a wedding on Saturday 22 May 2027 in Chicago, in its words', async () => {
    // The live contradiction: the finder lists the day to avoid, and the occasion card said nothing.
    const month = await findGoodDays({ goal: 'wedding', from: '2027-05-01', to: '2027-05-31', zone: 'America/Chicago', today: '2026-12-10' }, clock);
    const listed = month.avoid.find((day) => day.date === '2027-05-22')!;
    expect(listed.reason).toBe('The Moon is void of course for most of the day (from 03:58 to 17:42), when tradition says new beginnings drift.');

    const timing = await occasionTiming({ occasion: 'wedding', date: '2027-05-22', timeZone: 'America/Chicago' }, clock, NOW);
    expect(timing).toEqual({
      kind: 'avoid',
      goal: 'wedding',
      lead: 'A day tradition would avoid for a wedding.',
      reason: listed.reason,
      zone: 'America/Chicago',
      clock: 'Read on the America/Chicago clock.',
      basis: OCCASION_TIMING_BASIS,
      compare: { href: '/good-days/#g=wedding&f=2027-05-08&t=2027-06-05&z=America/Chicago', label: 'Compare the days around it' },
    });
    // The finder's own share link form: it opens on the two weeks either side, in the same zone.
    expect(readGoodDaysLink((timing as Exclude<OccasionTiming, { kind: 'needs-place' }>).compare.href.slice('/good-days/'.length)))
      .toEqual({ goal: 'wedding', from: '2027-05-08', to: '2027-06-05', zone: 'America/Chicago' });
    expect(OCCASION_TIMING_BASIS).toBe('Read by the traditional rules of electional astrology, the old practice of choosing a day from the sky. Reading confidence 55%.');
  });

  it('notes a void-of-course Moon on a day the finder still ranks, in the finder’s verdict and sentence', async () => {
    const timing = await occasionTiming({ occasion: 'home', date: '2027-03-13', timeZone: 'Europe/London' }, clock, NOW);
    expect(timing).toMatchObject({
      kind: 'caution',
      goal: 'move',
      lead: 'A good day for moving home.',
      reason: 'The Moon is void of course from 13:32 to 21:30; tradition would begin outside those hours.',
      compare: { href: '/good-days/#g=move&f=2027-02-27&t=2027-03-27&z=Europe/London' },
    });
    const ranked = await findGoodDays({ goal: 'move', from: '2027-03-13', to: '2027-03-13', zone: 'Europe/London', today: '2026-12-10' }, clock);
    expect(ranked.best[0].factors).toContain((timing as Exclude<OccasionTiming, { kind: 'needs-place' }>).reason);
  });

  it('adds nothing for a day the finder reads as good with no such caution', async () => {
    const month = await findGoodDays({ goal: 'wedding', from: '2027-05-01', to: '2027-05-31', zone: 'America/Chicago', today: '2026-12-10' }, clock);
    const clear = month.best.find((day) => day.voidOfCourse.length === 0)!;
    expect(await occasionTiming({ occasion: 'wedding', date: clear.date, timeZone: 'America/Chicago' }, clock, NOW)).toBeNull();
  });
});

describe('a keepsake is left alone', { timeout: TIMEOUT }, () => {
  it('says nothing about a day that has come or is today on the place’s clock', async () => {
    // The same Chicago wedding, remembered a week later: no note, however tradition read the day.
    expect(await occasionTiming({ occasion: 'wedding', date: '2027-05-22', timeZone: 'America/Chicago' }, clock, new Date('2027-05-29T12:00:00Z'))).toBeNull();
    // On the day itself (still 22 May in Chicago at 04:00 UTC on the 23rd).
    expect(await occasionTiming({ occasion: 'wedding', date: '2027-05-22', timeZone: 'America/Chicago' }, clock, new Date('2027-05-23T04:00:00Z'))).toBeNull();
    // Without a place, a day that has begun anywhere is not asked about either.
    expect(await occasionTiming({ occasion: 'wedding', date: '2027-05-22', timeZone: null }, clock, new Date('2027-05-21T11:00:00Z'))).toBeNull();
  });

  it('reads only a wedding, a new home or a new job, and only inside the finder’s years', async () => {
    for (const occasion of ['anniversary', 'met', 'birthday', 'pet', 'graduation', 'retirement', 'gathering', 'baby', 'coming-of-age']) {
      expect(await occasionTiming({ occasion, date: '2027-05-22', timeZone: 'America/Chicago' }, clock, NOW), occasion).toBeNull();
    }
    expect(await occasionTiming({ occasion: 'wedding', date: '2031-05-22', timeZone: 'America/Chicago' }, clock, NOW)).toBeNull();
    expect(await occasionTiming({ occasion: 'job', date: '2025-05-22', timeZone: 'America/Chicago' }, clock, NOW)).toBeNull();
  });

  it('asks for the place for a planned day with none, since the day has no clock yet', async () => {
    expect(await occasionTiming({ occasion: 'wedding', date: '2027-05-22', timeZone: null }, clock, NOW)).toEqual({
      kind: 'needs-place',
      goal: 'wedding',
      line: 'Choosing a day for a wedding? Add the place, and this page reads the day as tradition would, on that place’s clock.',
    });
    expect(needsPlaceLine('job')).toBe('Choosing a day for starting a new job? Add the place, and this page reads the day as tradition would, on that place’s clock.');
  });
});

describe('the note’s words', { timeout: TIMEOUT }, () => {
  it('turns the finder’s verdicts into whole sentences for the goal', () => {
    expect(verdictFor('A strong day for it', 'wedding')).toBe('A strong day for a wedding.');
    expect(verdictFor('A good day for it', 'move')).toBe('A good day for moving home.');
    expect(verdictFor('A mixed day', 'job')).toBe('A mixed day for starting a new job.');
    expect(verdictFor('A day tradition would avoid for it', 'wedding')).toBe('A day tradition would avoid for a wedding.');
  });

  it('keeps the finder’s window from today, inside its years', () => {
    expect(goodDaysAround('wedding', '2026-12-15', 'UTC', '2026-12-10')).toBe('/good-days/#g=wedding&f=2026-12-10&t=2026-12-29&z=UTC');
    expect(goodDaysAround('job', GOOD_DAYS_LAST, 'Asia/Tokyo', '2030-01-01')).toBe(`/good-days/#g=job&f=2030-12-17&t=${GOOD_DAYS_LAST}&z=Asia/Tokyo`);
  });

  it('has no en or em dashes and names no person, birth date or place name', async () => {
    const timings = await Promise.all([
      occasionTiming({ occasion: 'wedding', date: '2027-05-22', timeZone: 'America/Chicago' }, clock, NOW),
      occasionTiming({ occasion: 'home', date: '2027-03-13', timeZone: 'Europe/London' }, clock, NOW),
      occasionTiming({ occasion: 'job', date: '2027-05-22', timeZone: null }, clock, NOW),
    ]);
    for (const text of timings.flatMap(words)) {
      expect(text, text).not.toMatch(/[–—]/u);
      expect(text, text).not.toMatch(/birth|Chicago,|London,/u);
    }
  });

  it('is loaded by the occasion page only behind a lazy import, with the card, outside the printed card', () => {
    const island = readFileSync(new URL('../../islands/OccasionSky.tsx', import.meta.url), 'utf8');
    expect(island).toContain("const loadTiming = () => import('../lib/occasions/timing');");
    expect(island).toContain("import type { OccasionTiming } from '../lib/occasions/timing';");
    expect(island).not.toMatch(/import \{[^}]*\} from '\.\.\/lib\/occasions\/timing'/u);
    // Set in the same update as the card, so the note never arrives after it and moves the page.
    expect(island).toMatch(/setCard\(result\);\s*setTiming\(note\);/u);
    // After the card's closing foot, so printing (the card alone) leaves it out.
    expect(island.indexOf('data-occasion-timing={timing.kind}')).toBeGreaterThan(island.indexOf('occasion-card__foot'));
    // The finder's link only while the finder is on.
    expect(island).toContain('{goodDays && <p><a href={timing.compare.href}>{timing.compare.label}</a></p>}');
    const page = readFileSync(new URL('../../pages/occasions/index.astro', import.meta.url), 'utf8');
    expect(page).toContain('<OccasionSky client:load goodDays={goodDaysEnabled} />');
    // Shared card links forwarded to guests never run the planning timing check.
    expect(island).toContain('void compute({ ...linked.card, names: \'\' }, false);');
    expect(island).toContain('const reading = checkTiming && goodDayGoalFor(next.occasion)');
    expect(readFileSync(new URL('../../styles/occasions.css', import.meta.url), 'utf8')).toMatch(/@media print \{\s*body \* \{ visibility: hidden; \}\s*\.occasion-card, \.occasion-card \* \{ visibility: visible; \}/u);
  });
});
