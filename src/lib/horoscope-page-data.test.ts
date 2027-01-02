import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import programData from '../data/horoscope-program.json';
import {
  alsoInSkyEvents,
  evidenceMap,
  horoscopeHubTeaser,
  moonPhaseNote,
  pageReadingFromProgram,
  type HoroscopeSkyPlanet,
} from './horoscope-page-data';
import type { HoroscopeEvidenceReceipt, HoroscopeProgram } from './horoscope-program';
import { moonPhaseLabel } from './i18n/astrology';
import { eventsOnUtcDay, refineDailyEvents } from './nasa-instants';
import type { TransitCatalog } from './today-sky';

const program = programData as HoroscopeProgram;
const transitCatalogs = Object.values(import.meta.glob<{ default: TransitCatalog }>('../data/transits-*.json', { eager: true }))
  .map((module) => module.default);
const zodiacNamePattern = new RegExp(
  `\\b(?:${program.signs.map(({ sign }) => sign).join('|')})\\b`,
  'gu',
);

function normalizedTeaserTokens(value: string): string[] {
  return value
    .normalize('NFKD')
    .replace(/\p{Mark}+/gu, '')
    .toLowerCase()
    // Replacing rather than deleting sign names exposes boilerplate whose
    // only apparent difference is the interpolated sign.
    .replace(zodiacNamePattern, ' zodiac-sign ')
    .replace(/[^a-z0-9-]+/gu, ' ')
    .trim()
    .split(/\s+/u)
    .filter(Boolean);
}

function shingles(tokens: readonly string[], width = 3): Set<string> {
  const values = new Set<string>();
  for (let index = 0; index <= tokens.length - width; index += 1) {
    values.add(tokens.slice(index, index + width).join(' '));
  }
  return values;
}

function shingleSimilarity(left: string, right: string): number {
  const a = shingles(normalizedTeaserTokens(left));
  const b = shingles(normalizedTeaserTokens(right));
  const intersection = [...a].filter((value) => b.has(value)).length;
  const union = new Set([...a, ...b]).size;
  return union === 0 ? 1 : intersection / union;
}

// The receipts as the page cites them: planet events at NASA's instant, in passage citation order.
function directEvidence(surface: 'today' | 'tomorrow') {
  const reading = program.signs.find(({ sign }) => sign === 'aries')?.readings[surface];
  const cited = evidenceMap(program);
  const seen = new Set<string>();
  return (reading?.passages.flatMap((passage) => passage.evidenceRefs) ?? [])
    .filter((id) => {
      if (seen.has(id)) return false;
      seen.add(id);
      return true;
    })
    .map((id) => cited.get(id))
    .filter((receipt): receipt is HoroscopeEvidenceReceipt => Boolean(receipt));
}

// A fixed edition, 13 November 2026, whose Aries reading cites the noon Moon
// and one dated planet event, so the strip does not depend on today's data.
const FIXED_MOON: HoroscopeEvidenceReceipt = {
  id: 'fixture:2026-11-13:position:moon',
  kind: 'body-position',
  sourceId: 'fixture',
  label: 'Moon 7.7° Capricorn at 12:00 UTC',
  at: '2026-11-13T12:00:00.000Z',
  body: 'Moon',
  sign: 'capricorn',
  degree: 7.7,
  moonPhase: 'Waxing Crescent',
};

function fixedEdition(
  event: HoroscopeEvidenceReceipt,
  { moon = FIXED_MOON, date = '2026-11-13' }: { moon?: HoroscopeEvidenceReceipt; date?: string } = {},
): HoroscopeProgram {
  return {
    ...program,
    anchorDate: date,
    evidence: [moon, event],
    signs: program.signs.map((entry) => {
      if (entry.sign !== 'aries') return entry;
      const today = entry.readings.today;
      return {
        ...entry,
        readings: {
          ...entry.readings,
          today: {
            ...today,
            status: 'publishable',
            period: { from: date, through: date, utcBasis: true },
            passages: [
              { text: 'Fixture passage on the Moon.', evidenceRefs: [moon.id] },
              { text: 'Fixture passage on the event.', evidenceRefs: [event.id] },
            ],
          },
        },
      };
    }),
  };
}

describe('horoscope page sky strip', () => {
  it('does not inject a generic page-layer action after the evidence-backed reading', () => {
    for (const { sign } of program.signs) {
      for (const surface of ['today', 'tomorrow', 'weekly', 'love', 'career', 'year'] as const) {
        const reading = pageReadingFromProgram(program, sign, surface);
        expect('action' in reading, `${sign}/${surface} includes an uncited page-layer action`).toBe(false);
        expect(reading.sections.every((section) => section.body.length > 0)).toBe(true);
      }
    }
  });

  it.each(['today', 'tomorrow', 'weekly', 'love', 'career', 'year'] as const)(
    'derives concise %s markers from the reading evidence',
    (surface) => {
      const reading = pageReadingFromProgram(program, 'aries', surface);

      expect(reading.skyStrip.label).toBeTruthy();
      expect(reading.skyStrip.markers.length).toBeGreaterThanOrEqual(1);
      expect(reading.skyStrip.markers.length).toBeLessThanOrEqual(2);
      for (const marker of reading.skyStrip.markers) {
        expect(marker.value).toBeTruthy();
        expect(marker.datetime).toMatch(/^\d{4}-\d{2}-\d{2}T/);
      }
    },
  );

  it('pairs the current Moon with an exact event or the next cited position', () => {
    const reading = pageReadingFromProgram(program, 'aries', 'today');
    const receipts = directEvidence('today');
    const moon = receipts.find((receipt) => receipt.kind === 'body-position' && receipt.body === 'Moon');
    const event = receipts.find((receipt) => receipt.kind === 'sky-event');

    expect(reading.skyStrip.markers[0]).toMatchObject({ label: 'Moon' });
    expect(moon?.moonPhase).toBeTruthy();
    expect(reading.skyStrip.markers[0].value).toContain(moon?.moonPhase);
    expect(reading.skyStrip.markers[0].value).not.toMatch(/^Moon\b/);
    if (event) {
      expect(reading.skyStrip.markers[1]).toMatchObject({
        label: 'Exact',
        value: event.label,
        datetime: event.at,
      });
    } else {
      const nextPosition = receipts.find((receipt) => (
        receipt.kind === 'body-position' && receipt.id !== moon?.id
      ));
      expect(nextPosition).toBeTruthy();
      expect(reading.skyStrip.markers[1]).toMatchObject({
        label: nextPosition?.body,
        datetime: nextPosition?.at,
      });
      expect(reading.skyStrip.markers.some(({ label }) => label === 'Exact')).toBe(false);
    }
  });

  it.each([
    {
      name: 'Mercury’s station on 13 November 2026 (same minute)',
      event: {
        id: 'fact:2026-11-13:event:station:2026-11-13T15:53:06.309Z:mercury-direct',
        kind: 'sky-event',
        sourceId: 'src/data/transits-2026-11.json',
        label: 'Mercury stations direct in Scorpio at 5.0° on November 13, 2026 at 15:53 UTC',
        at: '2026-11-13T15:53:06.309Z',
        body: 'Mercury',
        eventKind: 'station',
        eventType: 'direct',
        sign: 'scorpio',
        degree: 5.033887262793883,
      },
      nasa: '2026-11-13T15:53:52.000Z',
      printed: 'Mercury stations direct in Scorpio at 5.0° on November 13, 2026 at 15:53 UTC',
    },
    {
      name: 'Neptune’s entry into Aries on 26 January 2026 (NASA moves the time)',
      event: {
        id: 'fact:2026:event:ingress:2026-01-26T14:30:44.561Z:neptune-aries',
        kind: 'sky-event',
        sourceId: 'src/data/ingresses.json',
        label: 'Neptune enters Aries on January 26, 2026 at 14:30 UTC',
        at: '2026-01-26T14:30:44.561Z',
        body: 'Neptune',
        eventKind: 'ingress',
        sign: 'aries',
        degree: 0,
      },
      nasa: '2026-01-26T17:35:23.000Z',
      printed: 'Neptune enters Aries on January 26, 2026 at 17:35 UTC',
    },
  ] satisfies { name: string; event: HoroscopeEvidenceReceipt; nasa: string; printed: string }[])(
    'gives the strip and the cited receipt NASA’s instant for $name',
    ({ event, nasa, printed }) => {
      const edition = fixedEdition(event);
      const reading = pageReadingFromProgram(edition, 'aries', 'today');
      const cited = evidenceMap(edition).get(event.id);

      // The receipt the page cites carries NASA's instant and prints its minute;
      // its id still names the engine instant the program committed.
      expect(cited).toMatchObject({ id: event.id, at: nasa, label: printed });
      expect(reading.skyStrip.markers[1]).toEqual({ label: 'Exact', value: printed, datetime: nasa });
      expect(reading.skyStrip.markers[1].datetime).toBe(cited?.at);
      expect(reading.sections[1].receipt).toBe(printed);
      expect(reading.sky?.find((row) => row.id === event.id)?.at).toBe(nasa);
    },
  );

  it('puts a day’s planet events at the same NASA instant as the sky rows', () => {
    const [mercury, newMoon] = refineDailyEvents([
      { kind: 'station', planet: 'Mercury', at: '2026-11-13T15:53:06.309Z', type: 'direct', sign: 'scorpio' },
      { kind: 'lunation', at: '2026-11-09T07:02:05.269Z', type: 'new', sign: 'scorpio' },
    ]);
    expect(mercury.at).toBe('2026-11-13T15:53:52.000Z');
    expect(newMoon.at).toBe('2026-11-09T07:02:05.269Z');
  });

  it('lists an event on the UTC day of NASA’s instant when NASA moves it across midnight', () => {
    // Neptune sextile Pluto: the engine dates it 24 July 2026 at 23:09:38 UTC,
    // NASA 25 July at 05:28:07 UTC, so it belongs to 25 July's edition.
    const sextile = (event: { kind: string; a?: string; b?: string; type?: string }) => (
      event.kind === 'aspect' && event.a === 'Neptune' && event.b === 'Pluto' && event.type === 'sextile'
    );
    expect(eventsOnUtcDay(transitCatalogs, '2026-07-24').filter(sextile)).toEqual([]);
    expect(eventsOnUtcDay(transitCatalogs, '2026-07-25').filter(sextile))
      .toMatchObject([{ at: '2026-07-25T05:28:07.000Z', aSign: 'aries', bSign: 'aquarius' }]);
    expect(alsoInSkyEvents(transitCatalogs, '2026-07-24', [])).not.toContain('Neptune sextile Pluto, exact at 05:28 UTC');
    expect(alsoInSkyEvents(transitCatalogs, '2026-07-25', [])).toContain('Neptune sextile Pluto, exact at 05:28 UTC');
  });

  it('leaves out of “Also in this sky” the events the sky rows show, and keeps the rest', () => {
    // 16 October 2026: Pluto stations direct (NASA 02:39:22 UTC) and Mars
    // trines Saturn (NASA 08:32:24 UTC, the engine says 08:26).
    expect(alsoInSkyEvents(transitCatalogs, '2026-10-16', [])).toEqual([
      'Pluto stations direct at 02:39 UTC',
      'Mars trine Saturn, exact at 08:32 UTC',
    ]);
    // The reading cites Pluto's station, so its sky row is at NASA's instant.
    expect(alsoInSkyEvents(transitCatalogs, '2026-10-16', ['2026-10-16T02:39:22.000Z'])).toEqual([
      'Mars trine Saturn, exact at 08:32 UTC',
    ]);
    // The engine's instant is not a row the page prints, so it removes nothing.
    expect(alsoInSkyEvents(transitCatalogs, '2026-10-16', ['2026-10-16T02:39:20.905Z'])).toHaveLength(2);
  });

  it('uses tomorrow’s own Moon phase without repeating the marker label', () => {
    const reading = pageReadingFromProgram(program, 'aries', 'tomorrow');
    const moon = directEvidence('tomorrow')
      .find((receipt) => receipt.kind === 'body-position' && receipt.body === 'Moon');

    expect(reading.skyStrip.markers[0]).toMatchObject({ label: 'Moon' });
    expect(moon?.moonPhase).toBeTruthy();
    expect(reading.skyStrip.markers[0].value).toContain(moon?.moonPhase);
    expect(reading.skyStrip.markers[0].value).not.toMatch(/^Moon\b/);
  });

  it('names the cited planet behind every daily section without touching the passage', () => {
    for (const { sign, readings } of program.signs) {
      const reading = pageReadingFromProgram(program, sign, 'today');
      expect(reading.sections.map((section) => section.body)).toEqual(readings.today.passages.map((passage) => passage.text));
      for (const [index, section] of reading.sections.entries()) {
        const refs = readings.today.passages[index].evidenceRefs;
        expect(section.planet, `${sign} section ${index}`).toBeTruthy();
        expect(refs).toContain(section.planet?.id);
        expect(section.planet?.title).toMatch(/^[A-Z][a-z]+ (?:in [A-Z][a-z]+|[a-z]+ [A-Z][a-z]+)$/u);
      }
      expect(reading.sky?.length).toBeGreaterThanOrEqual(1);
      expect(reading.sky?.length).toBeLessThanOrEqual(4);
      expect(new Set(reading.sky?.map((planet) => planet.id)).size).toBe(reading.sky?.length);
    }
  });

  it('reads the Moon row with the edition phase and the solar house it maps to', () => {
    const reading = pageReadingFromProgram(program, 'aries', 'today');
    const moon = directEvidence('today').find((receipt) => receipt.kind === 'body-position' && receipt.body === 'Moon');
    const house = directEvidence('today').find((receipt) => (
      receipt.kind === 'solar-house' && receipt.body === 'Moon' && receipt.sunSign === 'aries'
    ));
    const row = reading.sky?.find((planet) => planet.id === moon?.id);
    expect(row).toMatchObject({ body: 'Moon', sign: moon?.sign, detail: moon?.moonPhase, house: house?.house });
    expect(row?.value).toMatch(/^\d{1,2}°\d{2}′$/u);
  });

  // Editions by hand, one paragraph for each list of planets, so these hold whichever day is committed.
  const position = (body: string, sign: string, degree: number): HoroscopeEvidenceReceipt => ({
    id: `fixture:2027-01-02:position:${body.toLowerCase()}`,
    kind: 'body-position',
    sourceId: 'fixture',
    label: `${body} at 12:00 UTC`,
    at: '2027-01-02T12:00:00.000Z',
    body,
    sign,
    degree,
  });
  const readingCiting = (surface: 'love' | 'career', paragraphs: HoroscopeEvidenceReceipt[][]) => pageReadingFromProgram({
    ...program,
    anchorDate: '2027-01-02',
    evidence: paragraphs.flat(),
    signs: program.signs.map((entry) => (entry.sign === 'aries' ? {
      ...entry,
      readings: {
        ...entry.readings,
        [surface]: {
          ...entry.readings[surface],
          status: 'publishable',
          period: { from: '2027-01-02', through: '2027-01-02', utcBasis: true },
          passages: paragraphs.map((receipts, index) => ({ text: `Fixture passage ${index + 1}.`, evidenceRefs: receipts.map(({ id }) => id) })),
        },
      },
    } : entry)),
  }, 'aries', surface);
  const [moon, venus, sun, mars] = [position('Moon', 'libra', 20), position('Venus', 'scorpio', 26), position('Sun', 'capricorn', 11.5), position('Mars', 'virgo', 9)];

  it('heads the love reading’s second paragraph by the planet it is about', () => {
    expect(readingCiting('love', [[moon], [venus]]).sections.map(({ heading }) => heading)).toEqual(['How to connect', 'What helps over time']);
    // An edition dated before MOON_LED_LINES_FROM has Venus first and the Moon second.
    expect(readingCiting('love', [[venus], [moon]]).sections.map(({ heading }) => heading)).toEqual(['How to connect', 'What you need emotionally']);
  });

  it('lists every planet a career reading draws on, the work planet cited beside the Sun included', () => {
    const planets = (paragraphs: HoroscopeEvidenceReceipt[][]) => readingCiting('career', paragraphs).sky?.map(({ title }) => title);
    expect(planets([[moon], [sun, mars]])).toEqual(['Moon in Libra', 'Sun in Capricorn', 'Mars in Virgo']);
    expect(planets([[mars], [sun]])).toEqual(['Mars in Virgo', 'Sun in Capricorn']);
    expect(readingCiting('career', [[moon], [sun, mars]]).sections.map(({ planet }) => planet?.body)).toEqual(['Moon', 'Sun']);
  });

  it('keeps weekly publication metadata stable until the next Monday edition', () => {
    const reading = pageReadingFromProgram(program, 'aries', 'weekly');
    const weekFrom = program.signs[0].readings.weekly.period.from;

    expect(reading.datePublished).toBe(`${weekFrom}T00:00:00.000Z`);
    expect(reading.dateModified).toBe(reading.datePublished);
  });

  it('keeps the yearly renderer’s editorial chapter headings', () => {
    const reading = pageReadingFromProgram(program, 'capricorn', 'year');

    expect(reading.sections[0].heading).toBe('The shape of Capricorn’s 2027');
    expect(reading.sections.map((section) => section.heading)).toContain('Love, friendship, and clear terms');
    expect(reading.sections.at(-1)?.heading).toBe('A three-date plan for the year');
  });

  it('keeps all twelve rendered hub teasers distinct after truncation', () => {
    const teasers = program.signs.map(({ sign }) => {
      const reading = pageReadingFromProgram(program, sign, 'today');
      return {
        sign,
        text: horoscopeHubTeaser(reading.sections[0]?.body ?? reading.intro),
      };
    });

    expect(teasers).toHaveLength(12);
    expect(new Set(teasers.map(({ text }) => text))).toHaveLength(12);
    expect(teasers.every(({ text }) => text.length <= 177)).toBe(true);

    // On sky-first days (SKY_FIRST_FROM), all twelve signs intentionally open
    // section 0 with the same sky-event sentence before branching into each
    // sign's houses; the Moon-led sign opening sits in section 1.
    const openingClauses = program.signs.map(({ sign }) => {
      const body = pageReadingFromProgram(program, sign, 'today').sections[0]?.body ?? '';
      return body.split(/(?<=[.!?])\s+/u, 1)[0].replace(new RegExp(`^${sign},\\s+`, 'iu'), '');
    });
    const skyFirstDay = new Set(openingClauses).size === 1;
    const distinctTeasers = skyFirstDay
      ? program.signs.map(({ sign }) => {
          const reading = pageReadingFromProgram(program, sign, 'today');
          return {
            sign,
            text: horoscopeHubTeaser(reading.sections[1]?.body ?? reading.intro),
          };
        })
      : teasers;

    for (let left = 0; left < distinctTeasers.length; left += 1) {
      for (let right = left + 1; right < distinctTeasers.length; right += 1) {
        const a = distinctTeasers[left];
        const b = distinctTeasers[right];
        const similarity = shingleSimilarity(a.text, b.text);
        expect(
          similarity,
          `${a.sign}/${b.sign} rendered teasers are ${similarity.toFixed(3)} similar`,
        ).toBeLessThan(0.28);
      }
    }
  });
});

// The two kinds of day the line once read "New Moon Moon" and "Full Moon
// Moon" on: the Moon's noon position and the exact lunation, as that day's
// edition cites them. 9 December 2026 is the published edition's own pair;
// 24 December 2026 is the full Moon of src/data/transits-2026-12.json with
// the engine's noon Moon.
const LUNATION_DAYS = [
  {
    phase: 'New Moon',
    date: '2026-12-09',
    moon: {
      id: 'fact:2026-12-09:body:moon:1200z',
      kind: 'body-position',
      sourceId: 'daily-snapshot:2026-12-09:1200z',
      label: 'Moon 22.5° Sagittarius at 12:00 UTC',
      at: '2026-12-09T12:00:00.000Z',
      body: 'Moon',
      sign: 'sagittarius',
      degree: 22.490998809906387,
      moonPhase: 'New Moon',
    },
    lunation: {
      id: 'fact:2026-12-09:event:lunation:2026-12-09T00:51:51.163Z:moon-new',
      kind: 'sky-event',
      sourceId: 'src/data/transits-2026-12.json',
      label: 'New Moon in Sagittarius at 16.9° on December 9, 2026 at 00:51 UTC',
      at: '2026-12-09T00:51:51.163Z',
      body: 'Moon',
      eventKind: 'lunation',
      eventType: 'new',
      sign: 'sagittarius',
      degree: 16.946577884997055,
    },
  },
  {
    phase: 'Full Moon',
    date: '2026-12-24',
    moon: {
      id: 'fact:2026-12-24:body:moon:1200z',
      kind: 'body-position',
      sourceId: 'daily-snapshot:2026-12-24:1200z',
      label: 'Moon 9.0° Cancer at 12:00 UTC',
      at: '2026-12-24T12:00:00.000Z',
      body: 'Moon',
      sign: 'cancer',
      degree: 8.953627296178126,
      moonPhase: 'Full Moon',
    },
    lunation: {
      id: 'fact:2026-12-24:event:lunation:2026-12-24T01:28:14.118Z:moon-full',
      kind: 'sky-event',
      sourceId: 'src/data/transits-2026-12.json',
      label: 'Full Moon in Cancer at 2.2° on December 24, 2026 at 01:28 UTC',
      at: '2026-12-24T01:28:14.118Z',
      body: 'Moon',
      eventKind: 'lunation',
      eventType: 'full',
      sign: 'cancer',
      degree: 2.2328119961615585,
    },
  },
] satisfies { phase: string; date: string; moon: HoroscopeEvidenceReceipt; lunation: HoroscopeEvidenceReceipt }[];

// The eight phase names the daily snapshot gives the Moon, and the line each prints.
const PHASE_NOTES = [
  ['New Moon', 'New Moon'],
  ['Waxing Crescent', 'Waxing Crescent Moon'],
  ['First Quarter', 'First Quarter Moon'],
  ['Waxing Gibbous', 'Waxing Gibbous Moon'],
  ['Full Moon', 'Full Moon'],
  ['Waning Gibbous', 'Waning Gibbous Moon'],
  ['Last Quarter', 'Last Quarter Moon'],
  ['Waning Crescent', 'Waning Crescent Moon'],
] as const;

function skyRow(body: string, detail: string): HoroscopeSkyPlanet {
  return {
    id: `fixture:${body.toLowerCase()}`,
    body,
    sign: 'capricorn',
    title: `${body} in Capricorn`,
    detail,
    value: '7°42′',
    date: 'Nov 13',
    at: '2026-11-13T12:00:00.000Z',
  };
}

describe('the Moon phase beside a day reading’s label', () => {
  it.each(LUNATION_DAYS)('reads "$phase" once on $date, the day of the exact lunation', ({ phase, date, moon, lunation }) => {
    const reading = pageReadingFromProgram(fixedEdition(lunation, { moon, date }), 'aries', 'today');
    const moonRows = reading.sky?.filter((row) => row.body === 'Moon') ?? [];

    // The noon position holds the phase name; the lunation's row holds its dated sentence.
    expect(moonRows.map((row) => row.detail)).toEqual([phase, lunation.label]);
    expect(moonPhaseNote(reading.sky)).toBe(phase);
    // The lunation's row is never the one the line prints, whichever passage comes first.
    expect(moonPhaseNote([...moonRows].reverse())).toBe(phase);
    expect(moonPhaseNote(moonRows.slice(1))).toBeUndefined();
  });

  it.each(PHASE_NOTES)('prints %s as "%s", with the word Moon in it once', (phase, printed) => {
    expect(moonPhaseNote([skyRow('Mercury', 'Moving direct'), skyRow('Moon', phase)])).toBe(printed);
    expect(printed.match(/\bmoon\b/giu)).toHaveLength(1);
    // The name is one the site's phase catalog knows, so the list here is the snapshot's own.
    expect(moonPhaseLabel('es', phase)).not.toBe(phase);
  });

  it('prints nothing when the reading cites no Moon position', () => {
    expect(moonPhaseNote(undefined)).toBeUndefined();
    expect(moonPhaseNote([])).toBeUndefined();
    expect(moonPhaseNote([skyRow('Mercury', 'New Moon'), skyRow('Moon', 'Exact Dec 9, 00:51 UTC')])).toBeUndefined();
  });

  it('labels the Moon position on every day page of the committed edition', () => {
    const cited = evidenceMap(program);
    for (const { sign } of program.signs) {
      for (const surface of ['today', 'tomorrow', 'love', 'career'] as const) {
        const reading = pageReadingFromProgram(program, sign, surface);
        const phase = reading.sky
          ?.map((row) => cited.get(row.id))
          .find((receipt) => receipt?.kind === 'body-position' && receipt.body === 'Moon')
          ?.moonPhase;
        const note = moonPhaseNote(reading.sky);
        if (phase) {
          expect(note, `${sign}/${surface}`).toBe(/\bmoon$/iu.test(phase) ? phase : `${phase} Moon`);
          expect(note?.match(/\bmoon\b/giu), `${sign}/${surface}`).toHaveLength(1);
        } else {
          expect(note, `${sign}/${surface}`).toBeUndefined();
        }
      }
    }
  });

  it('is printed by the page as it stands, without the word added again', () => {
    const page = readFileSync(new URL('../components/HoroscopeProgramPage.astro', import.meta.url), 'utf8');
    expect(page).toContain('const moonPhase = daySpan ? moonPhaseNote(reading.sky) : undefined;');
    expect(page).toContain('<span>{moonPhase}</span>');
    expect(page).not.toMatch(/\{moonPhase\}\s*Moon/u);
  });
});
