import { describe, expect, it } from 'vitest';
import { HOUSE_SHORT_NAMES, verifyHoroscopeProgramCopy } from '../../scripts/independent-copy-verifier';
import dailyData from '../data/daily.json';
import { HOUSE_THEME, solarHouse, type Daily } from './daily';
import {
  HOROSCOPE_DISTINCTNESS_LIMITS,
  HOROSCOPE_WORD_BOUNDS,
  HOUSE_THEME_ONCE_FROM,
  HoroscopeProgramInputError,
  MOON_LED_LINES_FROM,
  NEW_DAILY_LINES_FROM,
  SKY_FIRST_FROM,
  buildHoroscopeProgram,
  horoscopeShingleJaccard,
  validateHoroscopeProgram,
  validateHoroscopeProgramAgainstInput,
  validateHoroscopeProgramInput,
  type BuildHoroscopeProgramInput,
  type HoroscopeProgram,
  type HoroscopeProgramEvent,
  type HoroscopeReading,
  type HoroscopeSurface,
} from './horoscope-program';
import { SIGN_SLUGS } from './signs';

const sourceDaily = dailyData as Daily;
const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

function fixtureDay(date: string, dayIndex: number): Daily {
  const daily = clone(sourceDaily);
  daily.date = date;
  daily.snapshotAt = `${date}T12:00:00.000Z`;
  daily.eventsCoverage = 'complete';
  daily.eventsSource = `src/data/transits-${date.slice(0, 7)}.json`;
  daily.events = date === sourceDaily.date ? clone(sourceDaily.events) : [];
  // The unit fixture varies the Moon to exercise solar-house mapping. This
  // module consumes facts; upstream astronomy tests own physical correctness.
  const moon = daily.bodies.find((body) => body.body === 'Moon');
  if (moon) {
    const sign = SIGN_SLUGS[dayIndex % SIGN_SLUGS.length];
    moon.sign = sign;
    moon.degree = 3.25 + dayIndex / 10;
    moon.lon = SIGN_SLUGS.indexOf(sign) * 30 + moon.degree;
  }
  return daily;
}

/** Normalized catalog fixture; upstream event-catalog tests own astronomy. */
const yearlyEvents: HoroscopeProgramEvent[] = [
  { kind: 'eclipse', type: 'solar', sign: 'aquarius', degree: 17.6, at: '2027-02-06T15:59:00.000Z', sourceId: 'fixture:2027-events' },
  { kind: 'eclipse', type: 'lunar', sign: 'virgo', degree: 2.1, at: '2027-02-20T23:12:00.000Z', sourceId: 'fixture:2027-events' },
  { kind: 'station', planet: 'Mercury', type: 'retrograde', sign: 'pisces', degree: 11.2, at: '2027-03-10T09:00:00.000Z', sourceId: 'fixture:2027-events' },
  { kind: 'station', planet: 'Mercury', type: 'direct', retrograde: false, sign: 'aquarius', degree: 27.1, at: '2027-04-01T09:00:00.000Z', sourceId: 'fixture:2027-events' },
  { kind: 'ingress', planet: 'Jupiter', sign: 'virgo', at: '2027-07-26T03:00:00.000Z', sourceId: 'fixture:2027-events' },
  { kind: 'station', planet: 'Saturn', type: 'retrograde', sign: 'aries', degree: 27.4, at: '2027-08-09T12:00:00.000Z', sourceId: 'fixture:2027-events' },
  { kind: 'eclipse', type: 'solar', sign: 'leo', degree: 9.8, at: '2027-08-02T10:07:00.000Z', sourceId: 'fixture:2027-events' },
  { kind: 'eclipse', type: 'lunar', sign: 'aquarius', degree: 24.2, at: '2027-08-17T07:28:00.000Z', sourceId: 'fixture:2027-events' },
  {
    kind: 'aspect',
    a: 'Jupiter',
    b: 'Saturn',
    type: 'trine',
    orb: 0,
    aSign: 'virgo',
    aDegree: 18.1,
    bSign: 'taurus',
    bDegree: 18.1,
    at: '2027-11-13T16:00:00.000Z',
    sourceId: 'fixture:2027-events',
  },
];

/** 2026 catalog fixture: a year that opens on an ingress and ends on a station whose direct boundary is in 2027. */
const yearlyEvents2026: HoroscopeProgramEvent[] = [
  { kind: 'ingress', planet: 'Neptune', sign: 'aries', at: '2026-01-26T14:30:00.000Z', sourceId: 'fixture:2026-events' },
  { kind: 'station', planet: 'Uranus', type: 'direct', retrograde: false, sign: 'taurus', at: '2026-02-04T02:32:00.000Z', sourceId: 'fixture:2026-events' },
  { kind: 'ingress', planet: 'Saturn', sign: 'aries', at: '2026-02-14T00:39:00.000Z', sourceId: 'fixture:2026-events' },
  { kind: 'eclipse', type: 'solar', sign: 'aquarius', degree: 28.8, at: '2026-02-17T12:12:00.000Z', sourceId: 'fixture:2026-events' },
  { kind: 'eclipse', type: 'lunar', sign: 'virgo', degree: 12.9, at: '2026-03-03T11:34:00.000Z', sourceId: 'fixture:2026-events' },
  { kind: 'ingress', planet: 'Jupiter', sign: 'leo', at: '2026-06-30T05:56:00.000Z', sourceId: 'fixture:2026-events' },
  { kind: 'eclipse', type: 'solar', sign: 'leo', degree: 20, at: '2026-08-12T17:46:00.000Z', sourceId: 'fixture:2026-events' },
  { kind: 'station', planet: 'Venus', type: 'retrograde', retrograde: true, sign: 'scorpio', at: '2026-10-03T07:10:00.000Z', sourceId: 'fixture:2026-events' },
  { kind: 'station', planet: 'Venus', type: 'direct', retrograde: false, sign: 'libra', at: '2026-11-14T00:21:00.000Z', sourceId: 'fixture:2026-events' },
  { kind: 'station', planet: 'Jupiter', type: 'retrograde', retrograde: true, sign: 'leo', at: '2026-12-13T00:57:00.000Z', sourceId: 'fixture:2026-events' },
  { kind: 'station', planet: 'Jupiter', type: 'direct', retrograde: false, sign: 'leo', at: '2027-04-13T02:08:00.000Z', sourceId: 'fixture:2026-events' },
];

const dates = [
  '2026-07-13', '2026-07-14', '2026-07-15', '2026-07-16',
  '2026-07-17', '2026-07-18', '2026-07-19', '2026-07-20',
];
const input: BuildHoroscopeProgramInput = {
  anchorDate: '2026-07-19',
  dailySnapshots: dates.map(fixtureDay),
  yearlyEvents,
  yearlyEvents2026,
};

describe('horoscope program domain', () => {
  it('builds one deterministic, serializable seven-surface program for all signs', () => {
    const first = buildHoroscopeProgram(input);
    const second = buildHoroscopeProgram(input);
    expect(first).toEqual(second);
    expect(JSON.parse(JSON.stringify(first))).toEqual(first);
    expect(first.signs.map((entry) => entry.sign)).toEqual(SIGN_SLUGS);
    expect(first.coverage).toEqual({
      today: 'complete',
      tomorrow: 'complete',
      isoWeek: 'complete',
      yearly2026: 'complete',
      yearly2027: 'complete',
    });
    for (const entry of first.signs) {
      expect(Object.keys(entry.readings).sort()).toEqual([
        'career', 'love', 'today', 'tomorrow', 'weekly', 'yearly-2026', 'yearly-2027',
      ]);
    }
    expect(validateHoroscopeProgramAgainstInput(input, first)).toEqual([]);
    expect(verifyHoroscopeProgramCopy(first).filter(({ path }) => (
      path.includes('.readings.today.') || path.includes('.readings.tomorrow.')
    ))).toEqual([]);
  });

  it('enforces the master-brief word bounds and voice rules on every surface', () => {
    const program = buildHoroscopeProgram(input);
    const banned = /\b(?:delve|unlock|embark|tapestry|vibrant|elevate|empower|harness)\b|in today[’']s world/iu;
    const backstage = /\b(?:deterministic|noon[- ]UTC snapshot|verified position|source receipts?|proportionate to the evidence|supplied (?:day|week|position|snapshot)|event catalog|solar-house method)\b/iu;
    for (const entry of program.signs) for (const [surface, item] of Object.entries(entry.readings)) {
      const bounds = HOROSCOPE_WORD_BOUNDS[surface as HoroscopeSurface];
      expect(item.status).toBe('publishable');
      expect(item.wordCount, `${entry.sign}/${surface}`).toBeGreaterThanOrEqual(bounds.min);
      expect(item.wordCount, `${entry.sign}/${surface}`).toBeLessThanOrEqual(bounds.max);
      expect(item.text).not.toMatch(banned);
      expect(item.text).not.toMatch(backstage);
      expect(item.text).not.toContain('!');
    }
  });

  it('keeps love actions distinct when Venus and the Moon share a sign', () => {
    const sameSignInput = clone(input);
    const anchor = sameSignInput.dailySnapshots.find(({ date }) => date === sameSignInput.anchorDate)!;
    const moon = anchor.bodies.find(({ body }) => body === 'Moon')!;
    const venus = anchor.bodies.find(({ body }) => body === 'Venus')!;
    // Plant the condition explicitly; the real daily Venus sign changes.
    venus.sign = moon.sign;
    venus.lon = SIGN_SLUGS.indexOf(venus.sign) * 30 + venus.degree;
    expect(moon.sign).toBe(venus.sign);

    const failures = verifyHoroscopeProgramCopy(buildHoroscopeProgram(sameSignInput))
      .filter(({ path }) => path.includes('.readings.love.'));
    expect(failures).toEqual([]);
  });

  it('re-frames only the later sign when two tomorrow readings would exceed the distinctness limit', () => {
    // The sky of 2026-10-09: Mars in Leo (Gemini) and retrograde Venus in
    // Scorpio (Virgo) both fall in the third solar house on a quiet day. With
    // the shared sentence frames the pair measured 0.402 against 0.4. The
    // waxing crescent keeps the phase three words long, as "new moon Moon" was
    // before the phase label stopped doubling the noun.
    const collision = clone(input);
    const tomorrow = collision.dailySnapshots.find(({ date }) => date === '2026-07-20')!;
    const place = (name: string, sign: string, retrograde: boolean) => {
      const placed = tomorrow.bodies.find(({ body }) => body === name)!;
      placed.sign = sign;
      placed.retrograde = retrograde;
      placed.lon = SIGN_SLUGS.indexOf(sign) * 30 + placed.degree;
    };
    place('Moon', 'libra', false);
    place('Mercury', 'scorpio', false);
    place('Venus', 'scorpio', true);
    place('Mars', 'leo', false);
    place('Saturn', 'aries', true);
    tomorrow.moon.phase = 'Waxing Crescent';
    tomorrow.events = [];

    const program = buildHoroscopeProgram(collision);
    const reading = (sign: string) => program.signs.find((entry) => entry.sign === sign)!.readings.tomorrow;
    const sharedFrame = 'using the lead time to prepare the conditions around the decision before tomorrow begins';
    expect(reading('gemini').text).toContain(sharedFrame);
    expect(reading('virgo').text).not.toContain(sharedFrame);
    // Only the frames change: the house advice and the cited facts stay.
    expect(reading('virgo').text).toContain('Name who needs the message, what they need to know, and when they need it.');
    expect(reading('virgo').text).toContain('Venus retrograde in Scorpio adds messages, errands, siblings, and your local community');
    expect(reading('virgo').text).toContain('the waxing crescent Moon brings your money, possessions, and priorities');
    const cited = new Set(reading('virgo').passages.flatMap((item) => item.evidenceRefs));
    expect(program.evidence
      .filter((receipt) => cited.has(receipt.id))
      .map((receipt) => [receipt.kind, receipt.body, receipt.sunSign ?? '-', receipt.house ?? '-'].join(':'))
      .sort()).toEqual([
      'body-position:Moon:-:-',
      'body-position:Venus:-:-',
      'solar-house:Moon:virgo:2',
      'solar-house:Venus:virgo:3',
    ]);
    expect(horoscopeShingleJaccard(reading('gemini').text, reading('virgo').text))
      .toBeLessThanOrEqual(HOROSCOPE_DISTINCTNESS_LIMITS.tomorrow);
    // Every sign that was already distinct keeps the original frames.
    expect(program.signs
      .filter((entry) => !entry.readings.tomorrow.text.includes(sharedFrame))
      .map((entry) => entry.sign)).toEqual(['virgo']);

    expect(validateHoroscopeProgramAgainstInput(collision, program)).toEqual([]);
    expect(verifyHoroscopeProgramCopy(program).filter(({ path }) => (
      /\.readings\.(?:today|tomorrow)(?:\.|$)/u.test(path)
    ))).toEqual([]);
  });

  it('starts every sentence with a capital and never writes "moon Moon"', () => {
    const newMoonDay = clone(input);
    for (const snapshot of newMoonDay.dailySnapshots) snapshot.moon.phase = 'New Moon';
    for (const program of [buildHoroscopeProgram(input), buildHoroscopeProgram(newMoonDay)]) {
      for (const entry of program.signs) {
        for (const reading of Object.values(entry.readings)) {
          for (const { text } of reading.passages) {
            expect(text).not.toMatch(/\bmoon Moon\b/iu);
            expect(text).not.toMatch(/^[a-z]|[.!?]\s+[a-z]/u);
          }
        }
      }
    }
  });

  it('never repeats a passage\'s opening verb in its follow-up clause', () => {
    const newMoonDay = clone(input);
    for (const snapshot of newMoonDay.dailySnapshots) snapshot.moon.phase = 'New Moon';
    for (const program of [buildHoroscopeProgram(input), buildHoroscopeProgram(newMoonDay)]) {
      for (const entry of program.signs) {
        for (const reading of Object.values(entry.readings)) {
          for (const { text } of reading.passages) {
            for (const sentence of text.split(/(?<=[.!?])\s+/u)) {
              const opening = sentence.match(/^([A-Za-z]+)/u)?.[1]?.toLowerCase();
              const followUps = [...sentence.matchAll(/(?:;|, then)\s+([a-z]+)/gu)].map((match) => match[1]);
              if (opening) expect(followUps, sentence).not.toContain(opening);
            }
          }
        }
      }
    }
  });

  it('links every publishable passage to serializable source or derived evidence', () => {
    const program = buildHoroscopeProgram(input);
    const evidence = new Map(program.evidence.map((receipt) => [receipt.id, receipt]));
    expect(evidence.size).toBeGreaterThan(100);
    for (const entry of program.signs) for (const item of Object.values(entry.readings)) {
      for (const itemPassage of item.passages) {
        expect(itemPassage.evidenceRefs.length, `${entry.sign}/${item.surface}`).toBeGreaterThan(0);
        expect(itemPassage.evidenceRefs.every((id) => evidence.has(id))).toBe(true);
      }
    }
    const derived = program.evidence.filter((receipt) => receipt.kind === 'solar-house');
    expect(derived.length).toBeGreaterThan(0);
    expect(derived.every((receipt) => receipt.sourceFactId && evidence.has(receipt.sourceFactId))).toBe(true);
  });

  it('builds each 2027 edition to long-form depth from the supplied event catalog', () => {
    const program = buildHoroscopeProgram(input);
    const catalogReceipts = program.evidence.filter((receipt) => (
      receipt.kind === 'sky-event' && receipt.sourceId === 'fixture:2027-events'
    ));
    expect(catalogReceipts).toHaveLength(yearlyEvents.length);
    expect(new Set(catalogReceipts.map((receipt) => receipt.at)))
      .toEqual(new Set(yearlyEvents.map((event) => event.at)));
    expect(catalogReceipts.find((receipt) => receipt.eventKind === 'aspect')?.orb).toBe(0);
    const catalogIds = new Set(catalogReceipts.map((receipt) => receipt.id));
    for (const entry of program.signs) {
      const yearly = entry.readings['yearly-2027'];
      expect(yearly.wordCount).toBeGreaterThanOrEqual(1_200);
      expect(yearly.wordCount).toBeLessThanOrEqual(1_800);
      expect(yearly.text).toContain('Jupiter entering Virgo');
      expect(yearly.text).toContain('solar eclipse in Aquarius');
      expect(yearly.text).toContain('Saturn stations retrograde');
      expect(yearly.text).not.toMatch(/brings .+ into focus around|A station marks a change of pace|Stations can concentrate attention/iu);
      expect(yearly.text).not.toMatch(/\bwhat .+? has taught you\b/iu);

      const headings = yearly.passages.map((item) => item.heading);
      expect(yearly.passages.length).toBeGreaterThanOrEqual(8);
      expect(headings.every(Boolean)).toBe(true);
      expect(new Set(headings).size).toBe(headings.length);
      expect(headings[0]).toBe(`The shape of ${entry.sign.charAt(0).toUpperCase()}${entry.sign.slice(1)}’s 2027`);
      expect(headings).toContain('Love, friendship, and clear terms');
      expect(headings).toContain('Work, money, and sustainable authority');
      expect(headings.at(-1)).toBe('A three-date plan for the year');

      for (const heading of [
        'Love, friendship, and clear terms',
        'Work, money, and sustainable authority',
        'Home, rest, and the private load',
        'Your own direction',
      ]) {
        const theme = yearly.passages.find((item) => item.heading === heading)?.text ?? '';
        const checkpoints = [...theme.matchAll(/\b(?:January|February|March|April|May|June|July|August|September|October|November|December) \d{1,2}\b/gu)]
          .map((match) => Date.parse(`${match[0]}, 2027 UTC`));
        expect(checkpoints, `${entry.sign}/${heading}`).toHaveLength(2);
        expect(checkpoints, `${entry.sign}/${heading} runs backward`).toEqual([...checkpoints].sort((a, b) => a - b));
      }

      const citedCatalogIds = new Set(yearly.passages.flatMap((item) => item.evidenceRefs));
      expect([...catalogIds].every((id) => citedCatalogIds.has(id))).toBe(true);
    }
  });

  it('builds the 2026 edition from its own catalog, without touching the 2027 edition', () => {
    const program = buildHoroscopeProgram(input);
    const without2026 = buildHoroscopeProgram({ ...input, yearlyEvents2026: undefined });
    const catalogIds = new Set(program.evidence
      .filter((receipt) => receipt.kind === 'sky-event' && receipt.sourceId === 'fixture:2026-events')
      .map((receipt) => receipt.id));
    expect(catalogIds.size).toBe(yearlyEvents2026.length);
    expect([...catalogIds].every((id) => id.startsWith('fact:2026:event:'))).toBe(true);
    expect(without2026.coverage.yearly2026).toBe('insufficient');
    for (const entry of program.signs) {
      const name = `${entry.sign.charAt(0).toUpperCase()}${entry.sign.slice(1)}`;
      const yearly = entry.readings['yearly-2026'];
      expect(yearly.status).toBe('publishable');
      expect(yearly.title).toBe(`${name} 2026 horoscope`);
      expect(yearly.period).toEqual({ from: '2026-01-01', through: '2026-12-31', utcBasis: true });
      expect(yearly.wordCount).toBeGreaterThanOrEqual(1_200);
      expect(yearly.wordCount).toBeLessThanOrEqual(1_800);
      expect(yearly.text).not.toMatch(/2027 (?:asks|favors|does|will)|Your 2027|in 2027\b/u);
      expect(yearly.text).not.toContain('Put three events in your calendar now');
      const headings = yearly.passages.map((item) => item.heading);
      expect(headings[0]).toBe(`The shape of ${name}’s 2026`);
      expect(headings.at(-1)).toBe('Three dates to review the year by');
      // The year opens on an ingress: the opening and the review name three different dates.
      expect(yearly.passages[0].text).toContain('Neptune entering Aries on January 26');
      expect(yearly.passages[0].text).toContain('Jupiter entering Leo on June 30 changes the longer-range emphasis');
      expect(yearly.passages.at(-1)?.text.match(/Neptune entering Aries/gu)).toHaveLength(1);
      const cited = new Set(yearly.passages.flatMap((item) => item.evidenceRefs));
      expect([...catalogIds].filter((id) => id.startsWith('fact:2026:event:') && id.includes(':2026-')).every((id) => cited.has(id))).toBe(true);
      expect(entry.readings['yearly-2027']).toEqual(without2026.signs.find(({ sign }) => sign === entry.sign)?.readings['yearly-2027']);
    }
  });

  it('deduplicates repeated house areas in the yearly opening comparison', () => {
    const collision = buildHoroscopeProgram({
      ...input,
      yearlyEvents: [
        {
          kind: 'eclipse',
          type: 'solar',
          sign: 'virgo',
          degree: 9,
          at: '2027-01-06T12:00:00.000Z',
          sourceId: 'fixture:repeated-opening-house',
        },
        ...yearlyEvents,
      ],
    });
    const opening = collision.signs.find(({ sign }) => sign === 'aries')
      ?.readings['yearly-2027'].passages[0].text ?? '';

    expect(opening).toContain('compare routines and workload with what is actually happening');
    expect(opening).not.toContain('routines and workload, routines and workload');
  });

  it('does not treat 2027 daily events as missing yearly-catalog coverage', () => {
    const program = clone(buildHoroscopeProgram(input)) as HoroscopeProgram;
    program.evidence.push({
      id: 'fact:2027-01-02:event:ingress:2027-01-02T03:00:00.000Z:venus-aquarius',
      kind: 'sky-event',
      sourceId: 'src/data/transits-2027-01.json',
      label: 'Venus enters Aquarius',
      at: '2027-01-02T03:00:00.000Z',
      body: 'Venus',
      eventKind: 'ingress',
      eventType: 'aquarius',
      sign: 'aquarius',
    });

    expect(validateHoroscopeProgram(program).map((failure) => failure.ruleId))
      .not.toContain('EVIDENCE-YEAR-COVERAGE');
  });

  it('keeps all twelve readings pairwise distinct, including the long 2027 edition', () => {
    const program = buildHoroscopeProgram(input);
    const surfaces = Object.keys(program.signs[0].readings) as HoroscopeSurface[];
    for (const surface of surfaces) {
      for (let left = 0; left < program.signs.length; left += 1) {
        for (let right = left + 1; right < program.signs.length; right += 1) {
          const score = horoscopeShingleJaccard(
            program.signs[left].readings[surface].text,
            program.signs[right].readings[surface].text,
          );
          expect(score, `${surface}: ${program.signs[left].sign}/${program.signs[right].sign}`)
            .toBeLessThanOrEqual(HOROSCOPE_DISTINCTNESS_LIMITS[surface]);
        }
      }
    }
  });

  it('holds unsupported periods instead of manufacturing filler', () => {
    const partialInput: BuildHoroscopeProgramInput = {
      anchorDate: input.anchorDate,
      dailySnapshots: [fixtureDay(input.anchorDate, 6)],
      yearlyEvents: [],
    };
    const program = buildHoroscopeProgram(partialInput);
    expect(program.coverage).toEqual({
      today: 'complete',
      tomorrow: 'unavailable',
      isoWeek: 'partial',
      yearly2026: 'insufficient',
      yearly2027: 'insufficient',
    });
    for (const entry of program.signs) {
      expect(entry.readings.today.status).toBe('publishable');
      expect(entry.readings.tomorrow.status).toBe('insufficient-evidence');
      expect(entry.readings.weekly.status).toBe('insufficient-evidence');
      expect(entry.readings['yearly-2027'].status).toBe('insufficient-evidence');
      expect(entry.readings['yearly-2027'].text).toContain('does not replace missing sky data');
      expect(entry.readings['yearly-2027'].passages[0].evidenceRefs).toEqual([]);
      expect(entry.readings['yearly-2026'].status).toBe('insufficient-evidence');
      expect(entry.readings['yearly-2026'].text).toMatch(/^[A-Z][a-z]+ 2026 is being held because the 2026 catalog/u);
    }
    expect(validateHoroscopeProgram(program)).toEqual([]);
  });

  it('holds the yearly edition when station coverage has no direct boundary', () => {
    const missingDirect: BuildHoroscopeProgramInput = {
      ...input,
      yearlyEvents: yearlyEvents.filter((event) => !(event.kind === 'station' && event.type === 'direct')),
    };
    const program = buildHoroscopeProgram(missingDirect);
    expect(program.coverage.yearly2027).toBe('insufficient');
    expect(program.signs.every((entry) => (
      entry.readings['yearly-2027'].status === 'insufficient-evidence'
    ))).toBe(true);
  });

  it('changes the weekly edition at the Sunday-to-Monday UTC boundary', () => {
    const rolloverDates = Array.from({ length: 14 }, (_, index) => {
      const date = new Date('2026-07-13T00:00:00.000Z');
      date.setUTCDate(date.getUTCDate() + index);
      return date.toISOString().slice(0, 10);
    });
    const rolloverSnapshots = rolloverDates.map(fixtureDay);
    const sunday = buildHoroscopeProgram({
      anchorDate: '2026-07-19',
      dailySnapshots: rolloverSnapshots,
      yearlyEvents,
    });
    const monday = buildHoroscopeProgram({
      anchorDate: '2026-07-20',
      dailySnapshots: rolloverSnapshots,
      yearlyEvents,
    });

    expect(sunday.signs[0].readings.weekly.period).toMatchObject({
      from: '2026-07-13',
      through: '2026-07-19',
    });
    expect(monday.signs[0].readings.weekly.period).toMatchObject({
      from: '2026-07-20',
      through: '2026-07-26',
    });
  });

  it('fails closed on invalid facts, malformed yearly events, and output tampering', () => {
    const malformed = clone(input);
    malformed.dailySnapshots[0].bodies[0].sign = 'ophiuchus';
    malformed.yearlyEvents![0].at = '2028-02-06T15:59:00.000Z';
    const inputFailures = validateHoroscopeProgramInput(malformed).map((failure) => failure.ruleId);
    expect(inputFailures).toContain('INPUT-FACT-SIGN');
    expect(inputFailures).toContain('INPUT-EVENT-INSTANT');
    expect(() => buildHoroscopeProgram(malformed)).toThrow(HoroscopeProgramInputError);

    // A 2026 event that is not a station may not borrow an adjacent year.
    const wrongYear = clone(input);
    wrongYear.yearlyEvents2026![3].at = '2027-02-06T15:59:00.000Z';
    expect(validateHoroscopeProgramInput(wrongYear)).toContainEqual(expect.objectContaining({
      ruleId: 'INPUT-EVENT-INSTANT',
      path: 'input.yearlyEvents2026[3].at',
    }));

    const missingExactOrb = clone(input) as any;
    delete missingExactOrb.yearlyEvents.find((event: HoroscopeProgramEvent) => event.kind === 'aspect').orb;
    expect(validateHoroscopeProgramInput(missingExactOrb).map((failure) => failure.ruleId))
      .toContain('INPUT-EVENT-ASPECT-ORB');

    const approximateAspect = clone(input) as any;
    approximateAspect.yearlyEvents.find((event: HoroscopeProgramEvent) => event.kind === 'aspect').orb = 0.5;
    expect(validateHoroscopeProgramInput(approximateAspect).map((failure) => failure.ruleId))
      .toContain('INPUT-EVENT-ASPECT-ORB');

    const program = clone(buildHoroscopeProgram(input)) as HoroscopeProgram;
    program.signs[1].readings.today.text = program.signs[0].readings.today.text;
    program.signs[1].readings.today.wordCount = program.signs[0].readings.today.wordCount;
    program.signs[1].readings.today.passages = clone(program.signs[0].readings.today.passages);
    const failures = validateHoroscopeProgram(program).map((failure) => failure.ruleId);
    expect(failures).toContain('DIST-SIMILARITY');
  });
});

const DATED_SURFACES = ['today', 'tomorrow', 'love', 'career'] as const;
const FILLER = /the useful test is to|Let this be the thread to follow|Treat the timing as an invitation|If a theme does not match your circumstances|Bring the symbolism down/u;
type Sky = Record<string, readonly [sign: string, degree: number]>;

/** Pin a body; the fact validator checks only that its longitude, sign and degree agree. */
function place(daily: Daily, name: string, sign: string, degree: number, retrograde = false): void {
  const placed = daily.bodies.find(({ body }) => body === name)!;
  placed.sign = sign;
  placed.degree = degree;
  placed.lon = SIGN_SLUGS.indexOf(sign) * 30 + degree;
  placed.retrograde = retrograde;
}

/**
 * A quiet fixture day under a pinned sky, so these cases hold whatever the committed daily
 * snapshot says: fixtureDay's Moon, the given bodies, a fixed phase, and no exact event.
 */
function pinnedDay(date: string, dayIndex: number, sky: Sky): Daily {
  const daily = fixtureDay(date, dayIndex);
  daily.events = [];
  daily.moon = { phase: 'Waxing Gibbous', illumination: 0.7 };
  for (const [name, [sign, degree]] of Object.entries(sky)) place(daily, name, sign, degree);
  return daily;
}

function daysFrom(first: string, count: number): string[] {
  return Array.from({ length: count }, (_, index) => {
    const date = new Date(`${first}T00:00:00.000Z`);
    date.setUTCDate(date.getUTCDate() + index);
    return date.toISOString().slice(0, 10);
  });
}

function pinnedInput(firstDate: string, anchorDate: string, sky: Sky): BuildHoroscopeProgramInput {
  return {
    anchorDate,
    dailySnapshots: daysFrom(firstDate, 8).map((date, index) => pinnedDay(date, index, sky)),
    yearlyEvents,
    yearlyEvents2026,
  };
}

const anchorOf = (fixture: BuildHoroscopeProgramInput): Daily => (
  fixture.dailySnapshots.find(({ date }) => date === fixture.anchorDate)!
);
const readingOf = (program: HoroscopeProgram, sign: string, surface: HoroscopeSurface) => (
  program.signs.find((entry) => entry.sign === sign)!.readings[surface]
);

// Mid-December 2026 under a pinned sky. On the anchor, 2026-12-20, fixtureDay puts the Moon in
// Libra, so Mars there gives Gemini, Libra and Aquarius one area; on 12-21 it is in Scorpio.
const GATED_SKY: Sky = {
  Sun: ['sagittarius', 28.2],
  Mercury: ['capricorn', 2.4],
  Venus: ['aquarius', 8.1],
  Mars: ['libra', 27.9],
  Saturn: ['aries', 27.9],
};
const gatedQuiet = pinnedInput('2026-12-14', '2026-12-20', GATED_SKY);
// The Moon joins Mercury in Sagittarius, so Aries, Leo and Sagittarius read one area today,
// and the Sun there shares the Mercury signs' career area.
const gatedSameArea = clone(gatedQuiet);
place(anchorOf(gatedSameArea), 'Moon', 'sagittarius', 12.5);
place(anchorOf(gatedSameArea), 'Mercury', 'sagittarius', 20.1);
// An exact opposition from the Moon's sign: every sign has already named the first house.
const gatedKnownEvent = clone(gatedQuiet);
anchorOf(gatedKnownEvent).events = [{
  kind: 'aspect', a: 'Mars', b: 'Saturn', type: 'opposition', orb: 0, at: '2026-12-20T09:30:00.000Z',
  aSign: 'libra', aDegree: 27.9, bSign: 'aries', bDegree: 27.9,
}];
// An ingress into a sign only the Mercury signs have named: the other nine meet a new area.
const gatedFreshEvent = clone(gatedQuiet);
anchorOf(gatedFreshEvent).events = [{
  kind: 'ingress', planet: 'Mercury', sign: 'capricorn', retrograde: false, at: '2026-12-20T06:12:00.000Z',
}];
const gatedFixtures = { gatedQuiet, gatedSameArea, gatedKnownEvent, gatedFreshEvent };

describe('dated readings name each house theme once from HOUSE_THEME_ONCE_FROM', () => {
  const programs = Object.entries(gatedFixtures).map(([name, fixture]) => ({
    name, fixture, program: buildHoroscopeProgram(fixture),
  }));

  it('names each theme at most once in every dated reading', () => {
    for (const { name, program } of programs) {
      for (const entry of program.signs) for (const surface of DATED_SURFACES) {
        const text = entry.readings[surface].text.toLocaleLowerCase('en');
        for (const theme of Object.values(HOUSE_THEME)) {
          expect(text.split(theme).length - 1, `${name} ${entry.sign}/${surface}: ${theme}`).toBeLessThanOrEqual(1);
        }
      }
    }
  });

  it('reaches every word floor without filler', () => {
    for (const { name, program } of programs) {
      for (const entry of program.signs) for (const surface of DATED_SURFACES) {
        const reading = entry.readings[surface];
        expect(reading.wordCount, `${name} ${entry.sign}/${surface}`).toBeGreaterThanOrEqual(HOROSCOPE_WORD_BOUNDS[surface].min);
        expect(reading.text, `${name} ${entry.sign}/${surface}`).not.toMatch(FILLER);
        expect(reading.text).not.toMatch(/[\u2013\u2014]/u);
      }
    }
  });

  it('passes the independent verifier and the replay validator', () => {
    for (const { name, fixture, program } of programs) {
      // The unit fixture's small yearly catalog is not held to the yearly theme rule here; the
      // range proof (scripts/verify-horoscope-range.ts) runs the real catalogs through it.
      expect(verifyHoroscopeProgramCopy(program).filter(({ path }) => !/\.readings\.yearly-/u.test(path)), name).toEqual([]);
      expect(validateHoroscopeProgramAgainstInput(fixture, program), name).toEqual([]);
    }
  });

  it('refers back with the closed phrases and the short house names', () => {
    const [quiet, sameArea, knownEvent, freshEvent] = programs.map(({ program }) => program);
    const ariesSameArea = readingOf(sameArea, 'aries', 'today');
    // The Moon in Sagittarius is Aries' ninth house.
    expect(ariesSameArea.passages[1].text).toMatch(/brings attention to the same area, which gives the day one clear center\.$/u);
    expect(ariesSameArea.passages[2].text).toMatch(/^Keep that one area at the center of the choice: once the practical question is chosen/u);

    const moonHouse = solarHouse('libra', 'aries');
    expect(moonHouse).not.toBe(solarHouse('capricorn', 'aries'));
    expect(readingOf(quiet, 'aries', 'today').passages[2].text)
      .toMatch(new RegExp(`^Keep both areas in one plan, starting with ${HOUSE_SHORT_NAMES[moonHouse]}: `, 'u'));

    for (const entry of knownEvent.signs) {
      expect(entry.readings.today.passages[2].text, entry.sign).toMatch(/already in play|rather than adding a new area/u);
    }
    // Mercury's signs named Capricorn's house already; the rest close on the event house's next step.
    for (const entry of freshEvent.signs) {
      const close = entry.readings.today.passages[2].text;
      if (['aries', 'leo', 'sagittarius'].includes(entry.sign)) {
        expect(close, entry.sign).toContain('Mercury entering Capricorn keeps');
        expect(close, entry.sign).toContain('in play rather than adding a new area.');
      } else {
        expect(close, entry.sign).toContain(`${HOUSE_THEME[solarHouse('capricorn', entry.sign)]} into focus.`);
        expect(close, entry.sign).toMatch(/into focus\. (?:After|Once) [^.]+\.$/u);
      }
    }
  });

  it('starts every sentence with a capital and never repeats an opening verb after it', () => {
    for (const { name, program } of programs) {
      for (const entry of program.signs) for (const surface of DATED_SURFACES) {
        for (const { text } of entry.readings[surface].passages) {
          expect(text, `${name} ${entry.sign}/${surface}`).not.toMatch(/^[a-z]|[.!?]\s+[a-z]/u);
          for (const sentence of text.split(/(?<=[.!?])\s+/u)) {
            const opening = sentence.match(/^([A-Za-z]+)/u)?.[1]?.toLowerCase();
            const followUps = [...sentence.matchAll(/(?:;|, then)\s+([a-z]+)/gu)].map((match) => match[1]);
            if (opening) expect(followUps, sentence).not.toContain(opening);
          }
        }
      }
    }
  });

  it('keeps the one shared back-reference sentence at the three-sign cap', () => {
    const program = programs[1].program;
    const sentence = 'In this reading, Mercury in Sagittarius brings attention to the same area, which gives the day one clear center.';
    expect(program.signs.filter((entry) => entry.readings.today.text.includes(sentence)).map((entry) => entry.sign))
      .toEqual(['aries', 'leo', 'sagittarius']);
    expect(verifyHoroscopeProgramCopy(program).map((failure) => failure.ruleId)).not.toContain('COPY-DIST-SENTENCE-REUSE');
  });

  it('changes only readings dated on or after the gate', () => {
    expect(HOUSE_THEME_ONCE_FROM).toBe('2026-12-10');
    const boundary = buildHoroscopeProgram(pinnedInput('2026-12-07', '2026-12-09', GATED_SKY));
    const backReference = /already in play|the same area|both areas|that one area/u;
    for (const entry of boundary.signs) {
      const today = entry.readings.today.passages[2].text;
      const tomorrow = entry.readings.tomorrow.passages[2].text;
      expect(today, entry.sign).not.toMatch(backReference);
      expect(Object.values(HOUSE_THEME).some((theme) => today.includes(theme)), entry.sign).toBe(true);
      expect(tomorrow, entry.sign).toMatch(/both areas|that one area/u);
    }
    expect(readingOf(boundary, 'aries', 'today').passages[2].text).toMatch(/^(?:Connect|Hold) /u);
    expect(readingOf(boundary, 'aries', 'tomorrow').passages[2].text).toMatch(/^Keep (?:both areas|that one area)/u);

    const published = buildHoroscopeProgram(input);
    for (const entry of published.signs) for (const surface of DATED_SURFACES) {
      expect(entry.readings[surface].text, `${entry.sign}/${surface}`).not.toMatch(backReference);
    }
  });

  it('keeps the Sun\'s career action to its own sentence (the 2027-05-09 to 05-14 sky)', () => {
    // Mercury in Gemini, Saturn in Aries and Mars in Leo put four houses in three primary slots
    // each, and the Sun in Taurus adds a fourth sign to each through the Sun's paragraph.
    const MAY_SKY: Sky = {
      Sun: ['taurus', 18.5],
      Mercury: ['gemini', 4.9],
      Venus: ['aries', 26.0],
      Mars: ['leo', 29.5],
      Saturn: ['aries', 27.0],
    };
    // On its own dates the career reading is Moon-led; dated in December it still opens on the work planet.
    const december = buildHoroscopeProgram(pinnedInput('2026-12-14', '2026-12-20', MAY_SKY));
    const may = buildHoroscopeProgram(pinnedInput('2027-05-03', '2027-05-09', MAY_SKY));
    expect(readingOf(december, 'gemini', 'career').passages[1].text).toMatch(
      /^Finish background work and protect concentration from unnecessary display; the Sun in Taurus widens the frame to rest, privacy, and unfinished matters\. /u,
    );
    for (const program of [december, may]) {
      const failures = verifyHoroscopeProgramCopy(program);
      expect(failures.map((failure) => failure.ruleId)).not.toContain('COPY-DIST-SENTENCE-REUSE');
      expect(failures.filter((failure) => failure.path.includes('.readings.career'))).toEqual([]);
      const signsBySentence = new Map<string, Set<string>>();
      for (const entry of program.signs) {
        for (const sentence of entry.readings.career.text.split(/(?<=[.!?])\s+/u)) {
          if (sentence.split(/\s+/u).length < 6) continue;
          signsBySentence.set(sentence, (signsBySentence.get(sentence) ?? new Set()).add(entry.sign));
        }
      }
      for (const [sentence, signs] of signsBySentence) expect(signs.size, sentence).toBeLessThanOrEqual(3);
    }

    // The same sky before the gate keeps the published words, and with them the collision.
    const july = buildHoroscopeProgram(pinnedInput('2026-07-13', '2026-07-19', MAY_SKY));
    expect(verifyHoroscopeProgramCopy(july).map((failure) => failure.ruleId)).toContain('COPY-DIST-SENTENCE-REUSE');
  });
});

const QUIET_SKY: Sky = {
  Sun: ['capricorn', 5],
  Mercury: ['capricorn', 12],
  Venus: ['sagittarius', 20],
  Mars: ['virgo', 10],
  Saturn: ['aries', 8],
};

/** Quiet editions on consecutive days: the Moon moves at one speed and nothing else in the sky does. */
function quietEditions(firstDate: string, count: number, moonStart: number, speed: number): HoroscopeProgram[] {
  return daysFrom(firstDate, count).map((anchorDate, index) => {
    const daily = pinnedDay(anchorDate, 0, QUIET_SKY);
    const lon = (moonStart + index * speed) % 360;
    place(daily, 'Moon', SIGN_SLUGS[Math.floor(lon / 30)], lon % 30);
    return buildHoroscopeProgram({ anchorDate, dailySnapshots: [daily] });
  });
}

const sentencesOf = (text: string): string[] => text.split(/(?<=[.!?])\s+/u);
const LONG_DASH = /[\u2013\u2014]/u;
/** A reading's first sentence as the phone dial shows it: without "Today, " or the alternate frame's "First, ". */
const openingLine = (text: string): string => sentencesOf(text)[0].replace(/^(?:Today|First), /u, '');

describe('a today reading says something new every day from NEW_DAILY_LINES_FROM', () => {
  // From one noon to the next the Moon covers 11.7 to 15.4 degrees. These starts and speeds meet
  // every kind of stay in a sign: three days, or two that skip the first, middle or last third.
  const runs = [11.7, 13.2, 15.4].flatMap((speed) => [0, 9.9, 14.9, 19.9].map((start) => ({
    label: `Moon from ${start}° Aries at ${speed}° a day`,
    programs: quietEditions(NEW_DAILY_LINES_FROM, 7, start, speed),
  })));

  it('changes every paragraph from the day before, even when only the Moon has moved', () => {
    for (const { label, programs } of runs) {
      programs.slice(1).forEach((program, index) => {
        for (const sign of SIGN_SLUGS) {
          const now = readingOf(program, sign, 'today');
          const before = readingOf(programs[index], sign, 'today');
          const where = `${program.anchorDate} ${sign}, ${label}`;
          expect(openingLine(now.text), where).not.toBe(openingLine(before.text));
          now.passages.forEach((passage, part) => {
            expect(passage.text, `${where}, paragraph ${part + 1}`).not.toBe(before.passages[part].text);
          });
          // The sign's own line and the Moon's turn too: nothing in the first paragraph stays.
          const earlier = new Set(sentencesOf(before.passages[0].text));
          expect(sentencesOf(now.passages[0].text).filter((sentence) => earlier.has(sentence)), where).toEqual([]);
        }
      });
    }
  });

  it('has three openings for each house and three lines for each sign, the openings short enough for two lines on a phone', () => {
    const readings = runs.flatMap(({ programs }) => programs.flatMap((program) => (
      SIGN_SLUGS.map((sign) => readingOf(program, sign, 'today').text)
    )));
    const openings = new Set(readings.map(openingLine));
    const signLines = new Set(readings.map((text) => sentencesOf(text)[1].replace(/^For \w+, /u, '')));
    expect(openings.size).toBe(36);
    expect(signLines.size).toBe(36);
    for (const opening of openings) expect(opening.length, opening).toBeLessThanOrEqual(70);
    for (const line of [...openings, ...signLines]) expect(line).not.toMatch(LONG_DASH);
  });

  it('passes the validator and the independent verifier every day, without filler', () => {
    // One speed is enough here: scripts/verify-horoscope-range.ts holds real skies to the same rules.
    for (const { label, programs } of runs.slice(4, 8)) for (const program of programs) {
      const where = `${program.anchorDate}, ${label}`;
      expect(validateHoroscopeProgram(program), where).toEqual([]);
      expect(verifyHoroscopeProgramCopy(program), where).toEqual([]);
      for (const sign of SIGN_SLUGS) expect(readingOf(program, sign, 'today').text, where).not.toMatch(FILLER);
    }
  }, 30_000);

  it('opens the second paragraph with an action the independent verifier would refuse to read twice', () => {
    // With every second body in one sign, the twelve signs read it in all twelve houses.
    const sky: Sky = { ...QUIET_SKY, Mercury: ['virgo', 10], Venus: ['virgo', 10], Mars: ['virgo', 10], Saturn: ['virgo', 10] };
    const actions = new Set<string>();
    for (const degree of [15, 25]) {
      const fixture = pinnedInput(NEW_DAILY_LINES_FROM, NEW_DAILY_LINES_FROM, sky);
      place(anchorOf(fixture), 'Moon', 'leo', degree);
      const tampered = buildHoroscopeProgram(fixture);
      for (const sign of SIGN_SLUGS) {
        const reading = readingOf(tampered, sign, 'today');
        const [action] = sentencesOf(reading.passages[1].text);
        actions.add(action);
        reading.passages[2].text = `${action} ${reading.passages[2].text}`;
        reading.text = reading.passages.map(({ text }) => text).join('\n\n');
      }
      const refused = verifyHoroscopeProgramCopy(tampered).filter(({ ruleId }) => ruleId === 'COPY-DIST-INTRA-ACTION');
      expect(new Set(refused.map(({ path }) => path)).size, refused.map(({ path }) => path).join(' ')).toBe(12);
    }
    expect(actions.size).toBe(24);
    for (const action of actions) expect(action).not.toMatch(LONG_DASH);
  });

  it('takes the second paragraph from the second planet\'s area, not from the Moon\'s', () => {
    const secondParagraphs = (moonSign: string, secondSign: string, degree: number) => {
      const fixture = pinnedInput(NEW_DAILY_LINES_FROM, NEW_DAILY_LINES_FROM, {
        ...QUIET_SKY, Mercury: [secondSign, 10], Venus: [secondSign, 10], Mars: [secondSign, 10], Saturn: [secondSign, 10],
      });
      place(anchorOf(fixture), 'Moon', moonSign, degree);
      const program = buildHoroscopeProgram(fixture);
      return SIGN_SLUGS.map((sign) => readingOf(program, sign, 'today').passages[1].text);
    };
    for (const degree of [5, 15, 25]) {
      const paragraphs = secondParagraphs('leo', 'virgo', degree);
      expect(secondParagraphs('pisces', 'virgo', degree), `the Moon moved, ${degree}°`).toEqual(paragraphs);
      secondParagraphs('leo', 'libra', degree).forEach((text, index) => {
        expect(sentencesOf(text)[0], `${SIGN_SLUGS[index]}, the second planet moved, ${degree}°`)
          .not.toBe(sentencesOf(paragraphs[index])[0]);
      });
    }
  });

  it('says where the Moon is in its stay', () => {
    const agendaAt = (degree: number) => {
      const [program] = quietEditions(NEW_DAILY_LINES_FROM, 1, SIGN_SLUGS.indexOf('leo') * 30 + degree, 0);
      return sentencesOf(readingOf(program, 'aries', 'today').passages[0].text)[2];
    };
    const theme = HOUSE_THEME[solarHouse('leo', 'aries')];
    for (const degree of [0, 9.99]) expect(agendaAt(degree)).toBe(`The waxing gibbous Moon has just brought ${theme} onto the day’s agenda.`);
    for (const degree of [10, 19.99]) expect(agendaAt(degree)).toBe(`The waxing gibbous Moon puts ${theme} on the day’s agenda.`);
    for (const degree of [20, 29.99]) expect(agendaAt(degree)).toBe(`The waxing gibbous Moon spends one last day on ${theme}.`);
  });

  it('follows up on the second paragraph only when that paragraph opened with the decision', () => {
    // Saturn is in Aries, Cancer's tenth house, and so is the Moon, or the day's exact event.
    const decision = 'Choose the finished work, standard, or responsibility you are prepared to make visible.';
    const steps = [
      'Say in one sentence what you want to work on next, to someone who can make it happen.',
      'Give credit by name for one thing you did not do alone, where others can hear it.',
    ];
    const followUp = /after closing the visible gap, ask whether the result is ready/iu;
    for (const [degree, action] of [[5, decision], [15, steps[0]], [25, steps[1]]] as const) {
      const followsUp = action === decision;
      const fixtures = ['aries', 'leo'].map((moonSign) => {
        const fixture = pinnedInput(NEW_DAILY_LINES_FROM, NEW_DAILY_LINES_FROM, QUIET_SKY);
        place(anchorOf(fixture), 'Moon', moonSign, degree);
        return fixture;
      });
      anchorOf(fixtures[1]).events = [{
        kind: 'ingress', planet: 'Mars', sign: 'aries', retrograde: false, at: `${NEW_DAILY_LINES_FROM}T06:00:00.000Z`,
      }];
      for (const fixture of fixtures) {
        const { passages } = readingOf(buildHoroscopeProgram(fixture), 'cancer', 'today');
        expect(sentencesOf(passages[1].text)[0]).toBe(action);
        expect(followUp.test(passages[2].text), passages[2].text).toBe(followsUp);
      }
    }
  });

  it('leaves tomorrow, love and career, and the close of a day with an exact event, wherever the Moon is in its sign', () => {
    // One sky on two dates a week apart, either side of NEW_DAILY_LINES_FROM. Mars enters Taurus while
    // the Moon is in Leo, so a close that followed the Moon instead of the event would differ.
    const weekBefore = new Date(Date.parse(`${NEW_DAILY_LINES_FROM}T00:00:00.000Z`) - 7 * 86_400_000).toISOString().slice(0, 10);
    for (const degree of [5, 15, 25]) {
      const [before, after] = [weekBefore, NEW_DAILY_LINES_FROM].map((date) => {
        const fixture = pinnedInput(date, date, QUIET_SKY);
        for (const daily of fixture.dailySnapshots) place(daily, 'Moon', 'leo', degree);
        anchorOf(fixture).events = [{
          kind: 'ingress', planet: 'Mars', sign: 'taurus', retrograde: false, at: `${date}T06:00:00.000Z`,
        }];
        return buildHoroscopeProgram(fixture);
      });
      for (const sign of SIGN_SLUGS) {
        for (const surface of ['tomorrow', 'love', 'career'] as const) {
          expect(readingOf(after, sign, surface).text, `${surface}, ${sign}, ${degree}°`).toBe(readingOf(before, sign, surface).text);
        }
        expect(readingOf(after, sign, 'today').passages[2].text, `${sign}, ${degree}°`)
          .toBe(readingOf(before, sign, 'today').passages[2].text);
      }
    }
  });

  it('keeps the earlier words for every reading dated before it, and for tomorrow, love and career', () => {
    const [date] = daysFrom(NEW_DAILY_LINES_FROM, 1);
    const dayBefore = new Date(Date.parse(`${date}T00:00:00.000Z`) - 86_400_000).toISOString().slice(0, 10);
    const fixture = pinnedInput(dayBefore, dayBefore, QUIET_SKY);
    for (const { date: day } of fixture.dailySnapshots) {
      place(fixture.dailySnapshots.find((daily) => daily.date === day)!, 'Moon', 'aries', day === dayBefore ? 8 : 22);
    }
    const earlier = buildHoroscopeProgram(fixture);
    expect(readingOf(earlier, 'aries', 'today').passages[0].text).toBe(
      'Today, make your own position visible before reacting to the room. For Aries, a clean first move matters more than a dramatic sprint. '
      + `The waxing gibbous Moon puts ${HOUSE_THEME[1]} on the day’s agenda.`,
    );
    const first = buildHoroscopeProgram({ ...fixture, anchorDate: date });
    expect(openingLine(readingOf(first, 'aries', 'today').text)).toBe('let one small choice be entirely your own.');
    // The same day seen from the day before: a tomorrow reading does not turn.
    const tomorrow = readingOf(earlier, 'aries', 'tomorrow');
    expect(tomorrow.period.from).toBe(date);
    expect(tomorrow.passages[2].text).toContain('write down the first move tonight so tomorrow begins with your own position');
    for (const surface of ['love', 'career'] as const) {
      expect(readingOf(first, 'aries', surface).text, surface).toBe(readingOf(earlier, 'aries', surface).text);
    }
  });
});

describe('tomorrow, love and career say something new every day from MOON_LED_LINES_FROM', () => {
  const surfaces = ['tomorrow', 'love', 'career'] as const;
  // Four weeks in which only the Moon moves, 13.2 degrees a day. It meets every planet's sign on the way, so the
  // days it shares Venus's, the Sun's or the work planet's area are in here, and none of them can hide behind a
  // planet that has moved on.
  const thirds: number[] = [];
  const month = (() => {
    const days = daysFrom(MOON_LED_LINES_FROM, 29).map((date, index) => {
      const daily = pinnedDay(date, 0, QUIET_SKY);
      const lon = (index * 13.2) % 360;
      thirds.push(Math.floor((lon % 30) / 10));
      place(daily, 'Moon', SIGN_SLUGS[Math.floor(lon / 30)], lon % 30);
      return daily;
    });
    return days.slice(0, -1).map((daily, index) => buildHoroscopeProgram({ anchorDate: daily.date, dailySnapshots: [daily, days[index + 1]] }));
  })();
  const everyDay = (check: (now: HoroscopeReading, before: HoroscopeReading, surface: typeof surfaces[number], where: string) => void) => {
    month.slice(1).forEach((program, index) => {
      for (const sign of SIGN_SLUGS) for (const surface of surfaces) {
        const now = readingOf(program, sign, surface);
        check(now, readingOf(month[index], sign, surface), surface, `${now.period.from} ${sign} ${surface}`);
      }
    });
  };

  it('changes every paragraph from the day before, even when only the Moon has moved', () => {
    // All six ways to go from one third of a sign to another: none of them brings a line back.
    expect(new Set(thirds.slice(1).map((third, index) => `${thirds[index]}${third}`)).size).toBe(6);
    everyDay((now, before, _surface, where) => {
      expect(openingLine(now.text), where).not.toBe(openingLine(before.text));
      now.passages.forEach((passage, part) => {
        expect(passage.text, `${where}, paragraph ${part + 1}`).not.toBe(before.passages[part].text);
      });
    });
  });

  it('repeats no sentence of the day before in love and career, nor in the first two paragraphs of tomorrow', () => {
    everyDay((now, before, surface, where) => {
      const earlier = new Set(sentencesOf(before.text));
      const paragraphs = surface === 'tomorrow' ? now.passages.slice(0, 2) : now.passages;
      expect(paragraphs.flatMap(({ text }) => sentencesOf(text)).filter((sentence) => earlier.has(sentence)), where).toEqual([]);
    });
  });

  it('has three openings for each house and three lines for each sign', () => {
    for (const surface of surfaces) {
      const texts = month.flatMap((program) => SIGN_SLUGS.map((sign) => readingOf(program, sign, surface).text));
      const openings = new Set(texts.map(openingLine));
      const signLines = new Set(texts.map((text) => sentencesOf(text)[1].replace(/^For \w+, /u, '')));
      expect(openings.size, surface).toBe(36);
      expect(signLines.size, surface).toBe(36);
    }
  });

  it('gives tomorrow another line for the sign than the today page beside it and the one the next morning', () => {
    const signLine = (program: HoroscopeProgram, sign: string, surface: HoroscopeSurface) => (
      sentencesOf(readingOf(program, sign, surface).text).find((sentence) => /^For [A-Z][a-z]+, /u.test(sentence))
    );
    month.slice(1).forEach((nextMorning, index) => {
      for (const sign of SIGN_SLUGS) {
        const tomorrow = signLine(month[index], sign, 'tomorrow');
        expect(readingOf(nextMorning, sign, 'today').period.from).toBe(readingOf(month[index], sign, 'tomorrow').period.from);
        expect(tomorrow, `${month[index].anchorDate} ${sign}`).toBeTruthy();
        expect(signLine(month[index], sign, 'today'), `${month[index].anchorDate} ${sign}, the same morning`).not.toBe(tomorrow);
        expect(signLine(nextMorning, sign, 'today'), `${nextMorning.anchorDate} ${sign}, the next morning`).not.toBe(tomorrow);
      }
    });
  });

  it('writes the new Moon and the full Moon with a capital in every line that turns, today included, and leaves the earlier ones', () => {
    const from = { today: NEW_DAILY_LINES_FROM, tomorrow: MOON_LED_LINES_FROM, love: MOON_LED_LINES_FROM, career: MOON_LED_LINES_FROM };
    const limits = { ...HOROSCOPE_DISTINCTNESS_LIMITS };
    const spare = new Set<string>();
    try {
      // The second limit is so low that some signs take the spare wording: "First, ...", or the earlier "Tomorrow, the ...".
      for (const limit of [limits.today, 0.15]) for (const phase of ['new', 'full']) for (const degree of [5, 15, 25]) {
        Object.assign(HOROSCOPE_DISTINCTNESS_LIMITS, { today: limit, tomorrow: limit });
        for (const anchor of ['2026-12-25', NEW_DAILY_LINES_FROM, MOON_LED_LINES_FROM]) {
          const fixture = pinnedInput(anchor, anchor, QUIET_SKY);
          for (const daily of fixture.dailySnapshots) {
            place(daily, 'Moon', 'leo', degree);
            // Both names of the phase: the engine's, and the one editionMoonPhase reads from the two positions.
            place(daily, 'Sun', phase === 'new' ? 'leo' : 'aquarius', degree);
            daily.moon.phase = phase === 'new' ? 'New Moon' : 'Full Moon';
          }
          const program = buildHoroscopeProgram(fixture);
          for (const sign of SIGN_SLUGS) for (const surface of ['today', ...surfaces] as const) {
            const { text, period } = readingOf(program, sign, surface);
            const turns = period.from >= from[surface];
            if (/^First, |[.] Tomorrow, the /u.test(text)) spare.add(`${surface} ${turns}`);
            // The earlier love and career lines do not name the phase.
            const written = turns ? [`${phase} Moon`] : surface === 'today' || surface === 'tomorrow' ? [`${phase} moon`] : [];
            expect([...new Set(text.match(/\b(?:new|full) moon\b/giu))], `${period.from} ${sign} ${surface}, ${degree}°`).toEqual(written);
          }
        }
      }
    } finally {
      Object.assign(HOROSCOPE_DISTINCTNESS_LIMITS, limits);
    }
    expect([...spare].sort()).toEqual(['today false', 'today true', 'tomorrow false', 'tomorrow true']);
  });

  it('passes the validator and the independent verifier every day, without filler or a long dash', () => {
    for (const program of month) {
      expect(validateHoroscopeProgram(program), program.anchorDate).toEqual([]);
      expect(verifyHoroscopeProgramCopy(program), program.anchorDate).toEqual([]);
      for (const sign of SIGN_SLUGS) for (const surface of surfaces) {
        const { text } = readingOf(program, sign, surface);
        expect(text, `${program.anchorDate} ${sign} ${surface}`).not.toMatch(FILLER);
        expect(text, `${program.anchorDate} ${sign} ${surface}`).not.toMatch(LONG_DASH);
      }
    }
  }, 60_000);

  it('leads love and career with the Moon, and says where it is in its stay', () => {
    const at = (degree: number) => {
      const fixture = pinnedInput(MOON_LED_LINES_FROM, MOON_LED_LINES_FROM, QUIET_SKY);
      for (const daily of fixture.dailySnapshots) place(daily, 'Moon', 'leo', degree);
      const program = buildHoroscopeProgram(fixture);
      return surfaces.map((surface) => {
        const { passages } = readingOf(program, 'aries', surface);
        return { surface, line: sentencesOf(passages[0].text).at(-1), refs: passages.map(({ evidenceRefs }) => evidenceRefs.filter((ref) => ref.startsWith('fact:'))) };
      });
    };
    // The Moon in Leo with the Sun in early Capricorn is past full, whatever name the fixture carries.
    const theme = HOUSE_THEME[solarHouse('leo', 'aries')];
    const lines: Array<[degrees: number[], tomorrow: string, love: string, career: string]> = [
      [[0, 9.99], `By tomorrow the waning gibbous Moon has moved on, and the day turns to ${theme}.`,
        `The waning gibbous Moon has just turned the emotional weather toward ${theme}.`,
        `The waning gibbous Moon has just turned to ${theme}.`],
      [[10, 19.99], `Tomorrow the waning gibbous Moon brings ${theme} to the front of the day.`,
        `The waning gibbous Moon keeps the emotional weather turned toward ${theme}.`,
        `The waning gibbous Moon stays with ${theme} all day.`],
      [[20, 29.99], `Tomorrow is the last day the waning gibbous Moon spends on ${theme}.`,
        `The emotional weather has one more day over ${theme} before the waning gibbous Moon changes sign.`,
        `The waning gibbous Moon gives its last day here to ${theme}.`],
    ];
    const cited = (body: string) => `fact:${MOON_LED_LINES_FROM}:body:${body}:1200z`;
    for (const [degrees, ...expected] of lines) for (const degree of degrees) {
      const readings = at(degree);
      expect(readings.map(({ line }) => line), `${degree}°`).toEqual(expected);
      expect(readings.find(({ surface }) => surface === 'love')!.refs).toEqual([[cited('moon')], [cited('venus')]]);
      expect(readings.find(({ surface }) => surface === 'career')!.refs).toEqual([[cited('moon')], [cited('sun'), cited('mercury')]]);
    }
  });

  it('takes the advice of the second paragraph from the planet it is about, not from the Moon or another', () => {
    // Tomorrow follows a planet of its own for each sign, love follows Venus, and career the Sun.
    const leading = { tomorrow: ['Mercury', 'Venus', 'Mars', 'Saturn'], love: ['Venus'], career: ['Sun'] };
    const advice = (surface: typeof surfaces[number], degree: number, moonSign: string, leadingSign: string, othersSign: string) => {
      const at = (names: string[], sign: string): Sky => Object.fromEntries(names.map((name) => [name, [sign, 10]]));
      const all = Object.keys(QUIET_SKY);
      const fixture = pinnedInput(MOON_LED_LINES_FROM, MOON_LED_LINES_FROM, { ...at(all, othersSign), ...at(leading[surface], leadingSign) });
      for (const daily of fixture.dailySnapshots) place(daily, 'Moon', moonSign, degree);
      const program = buildHoroscopeProgram(fixture);
      return SIGN_SLUGS.map((sign) => readingOf(program, sign, surface).passages[1].text.split(/[.;]/u)[0]);
    };
    for (const surface of surfaces) for (const degree of [5, 15, 25]) {
      const lines = advice(surface, degree, 'leo', 'virgo', 'gemini');
      expect(advice(surface, degree, 'pisces', 'virgo', 'gemini'), `${surface}, the Moon moved, ${degree}°`).toEqual(lines);
      expect(advice(surface, degree, 'leo', 'virgo', 'aries'), `${surface}, the other planets moved, ${degree}°`).toEqual(lines);
      advice(surface, degree, 'leo', 'libra', 'gemini').forEach((line, index) => {
        expect(line, `${SIGN_SLUGS[index]} ${surface}, its own planet moved, ${degree}°`).not.toBe(lines[index]);
      });
    }
  });

  it('keeps the earlier words for every reading dated before it', () => {
    const [first, second] = [-2, -1].map((offset) => new Date(Date.parse(`${MOON_LED_LINES_FROM}T00:00:00.000Z`) + offset * 86_400_000).toISOString().slice(0, 10));
    // The same sky on every day, so only the date decides.
    const editions = [first, second, MOON_LED_LINES_FROM].map((date) => {
      const fixture = pinnedInput(date, date, QUIET_SKY);
      for (const daily of fixture.dailySnapshots) place(daily, 'Moon', 'aries', 25);
      return buildHoroscopeProgram(fixture);
    });
    const theme = HOUSE_THEME[1];
    const [twoBefore, dayBefore, start] = editions.map((program) => surfaces.map((surface) => readingOf(program, 'aries', surface)));
    expect(twoBefore[0].period.from).toBe(second);
    expect(twoBefore[0].passages[0].text).toContain(`As the waxing gibbous Moon develops, tomorrow’s foreground shifts toward ${theme}.`);
    // Love opened on Venus and career on the work planet; the day after, both open on the Moon.
    expect(dayBefore[1].passages[0].text).toContain('Venus brings');
    expect(dayBefore[1].text).toBe(twoBefore[1].text);
    expect(dayBefore[2].text).toBe(twoBefore[2].text);
    // The tomorrow reading of that edition is dated MOON_LED_LINES_FROM, so it is new already.
    expect(dayBefore[0].period.from).toBe(MOON_LED_LINES_FROM);
    expect(sentencesOf(dayBefore[0].passages[0].text)[2]).toBe(`Tomorrow is the last day the waxing gibbous Moon spends on ${theme}.`);
    for (const reading of start.slice(1)) expect(reading.passages[0].text).toContain(theme);
  });
});

describe('a today reading opens with the day\u2019s biggest sky event from SKY_FIRST_FROM', () => {
  // The sky of 22 and 23 December 2026: the Sun in Capricorn square Neptune in Aries, exact on the second day.
  const sky: Sky = { ...QUIET_SKY, Sun: ['capricorn', 1], Neptune: ['aries', 2] };
  const square = (date: string) => ({
    kind: 'aspect' as const, a: 'Sun', b: 'Neptune', type: 'square', aSign: 'capricorn', aDegree: 1.6, bSign: 'aries', bDegree: 1.6, orb: 0 as const, at: `${date}T11:37:00.000Z`,
  });
  const edition = (date: string, eventOn: 'today' | 'tomorrow' | 'none') => {
    const fixture = pinnedInput(date, date, sky);
    const [today, tomorrow] = [0, 1].map((offset) => fixture.dailySnapshots.find((daily) => (
      Date.parse(`${daily.date}T00:00:00.000Z`) === Date.parse(`${date}T00:00:00.000Z`) + offset * 86_400_000
    ))!);
    for (const daily of [today, tomorrow]) { place(daily, 'Moon', 'gemini', 8); daily.events = []; }
    if (eventOn === 'today') today.events = [square(today.date)];
    if (eventOn === 'tomorrow') tomorrow.events = [square(tomorrow.date)];
    return buildHoroscopeProgram(fixture);
  };

  it('says it plainly, by name, then names the event and both areas it touches', () => {
    expect(readingOf(edition(SKY_FIRST_FROM, 'today'), 'aries', 'today').passages[0].text).toBe(
      'Aries, not everything is clear today, so check before you act. Behind it: Sun square Neptune, exact today, '
      + `with ${HOUSE_THEME[10]} on one side and ${HOUSE_THEME[1]} on the other.`,
    );
  });

  it('says it the day before too, from that day\u2019s own positions', () => {
    const program = edition(SKY_FIRST_FROM, 'tomorrow');
    const [first] = readingOf(program, 'aries', 'today').passages;
    expect(first.text).toContain('the fog thickens into tomorrow, so get the facts now. Behind it: the Sun and Neptune at odds, exact tomorrow');
    const cited = program.evidence.filter(({ id }) => first.evidenceRefs.includes(id));
    expect(cited.filter(({ kind }) => kind === 'body-position').map(({ body }) => body).sort()).toEqual(['Neptune', 'Sun']);
    expect(cited.every((receipt) => receipt.at.startsWith(SKY_FIRST_FROM))).toBe(true);
  });

  it('passes the validator and the independent verifier, with a different first line for every sign and day', () => {
    const programs = (['today', 'tomorrow', 'none'] as const).map((when) => edition(SKY_FIRST_FROM, when));
    const openings = new Set<string>();
    for (const program of programs) {
      expect(validateHoroscopeProgram(program)).toEqual([]);
      // The fixture's yearly catalog is a stub, so only the readings of a day are held to the verifier.
      expect(verifyHoroscopeProgramCopy(program).filter(({ path }) => !path.includes('yearly'))).toEqual([]);
      for (const sign of SIGN_SLUGS) {
        const { text } = readingOf(program, sign, 'today');
        expect(text).not.toMatch(FILLER);
        expect(text).not.toMatch(LONG_DASH);
        openings.add(sentencesOf(text)[0]);
      }
    }
    expect(openings.size).toBe(36);
  });

  it('gives the Moon one phase name in all four dated readings, whatever the engine calls it', () => {
    const fixture = pinnedInput(SKY_FIRST_FROM, SKY_FIRST_FROM, sky);
    for (const daily of fixture.dailySnapshots) {
      place(daily, 'Moon', 'gemini', 8);
      daily.moon.phase = 'Full Moon';
    }
    const [today] = fixture.dailySnapshots;
    today.events = [square(today.date)];
    const program = buildHoroscopeProgram(fixture);
    for (const sign of SIGN_SLUGS) for (const surface of ['today', 'tomorrow', 'love', 'career'] as const) {
      const { text } = readingOf(program, sign, surface);
      expect(text, `${sign} ${surface}`).not.toMatch(/full Moon/iu);
      expect(text, `${sign} ${surface}`).toContain('waxing gibbous Moon');
    }
  });

  it('keeps the Moon in front on a quiet day, and the published words before the date', () => {
    expect(readingOf(edition(SKY_FIRST_FROM, 'none'), 'aries', 'today').text).toMatch(/^Today, /u);
    expect(readingOf(edition('2026-12-31', 'today'), 'aries', 'today').text).toMatch(/^Today, /u);
  });
});
