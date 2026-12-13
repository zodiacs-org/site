import { describe, expect, it } from 'vitest';
import { computeChart } from './engine/full';
import type { Aspect, BodyName, BodyPosition, Chart } from './engine/types';
import { bigThree, MOON, RISING, SUN } from './interpretations';
import { natalAspectLine, topAspects } from './natal';
import { formatLongitude, signForLongitude } from './signs';
import { firstSentence, placementCards, readableAspects, revealCards, standoutAspect } from './chart-reveal';

function body(name: BodyName, lon: number): BodyPosition {
  return { body: name, lon, lat: 0, speed: 1, retrograde: false };
}

function aspect(a: BodyName, b: BodyName, type: Aspect['type'], orb: number): Aspect {
  return { a, b, type, orb, applying: false };
}

/** A chart with only what the cards read; timed unless `timeKnown` is false. */
function chart(options: {
  bodies?: BodyPosition[];
  aspects?: Aspect[];
  asc?: number | null;
  timeKnown?: boolean;
  moonSignCandidates?: string[];
} = {}): Chart {
  const timeKnown = options.timeKnown ?? true;
  const asc = options.asc === undefined ? (timeKnown ? 100 : null) : options.asc;
  return {
    input: { utc: new Date('1990-08-01T12:00:00Z'), latitude: 0, longitude: 0, houseSystem: 'whole', timeKnown },
    bodies: options.bodies ?? [body('Sun', 130), body('Moon', 200)],
    angles: asc === null ? null : { asc, dsc: (asc + 180) % 360, mc: (asc + 90) % 360, ic: (asc + 270) % 360 },
    houses: null,
    aspects: options.aspects ?? [],
    flags: timeKnown ? [] : ['no-time'],
    engineVersion: 'test',
    ...(options.moonSignCandidates ? { moonSignCandidates: options.moonSignCandidates } : {}),
  } as unknown as Chart;
}

const kahlo = computeChart({
  utc: new Date('1907-07-06T15:06:36.000Z'),
  latitude: 19.35,
  longitude: -99.16,
  houseSystem: 'whole',
  timeKnown: true,
  flags: ['lmt'],
});

describe('chart reveal: the one line from each reading', () => {
  it('takes the first sentence of every big-three reading, whole and unchanged', () => {
    for (const table of [SUN, MOON, RISING]) {
      for (const [slug, text] of Object.entries(table)) {
        const line = firstSentence(text);
        expect(text.startsWith(line), slug).toBe(true);
        expect(line, slug).toMatch(/[.!?]$/u);
        // One sentence: the reading's own second sentence never rides along.
        expect(line.length, slug).toBeLessThan(text.length);
        expect(line, slug).not.toMatch(/[.!?]\s+[A-Z]/u);
        // Card copy follows the house rules: no dashes, no markdown emphasis.
        expect(line, slug).not.toMatch(/[\u2013\u2014*]/u);
      }
    }
  });

  it('keeps a sentence that has no full stop after it as it is', () => {
    expect(firstSentence('One sentence only.')).toBe('One sentence only.');
    expect(firstSentence('No stop at all')).toBe('No stop at all');
  });
});

describe('chart reveal: Sun, Moon and Rising', () => {
  it('shows a timed chart as the result’s three cards do', () => {
    const [sun, moon, rising] = placementCards(kahlo, bigThree);
    for (const [card, name] of [[sun, 'Sun'], [moon, 'Moon']] as const) {
      const lon = kahlo.bodies.find((b) => b.body === name)!.lon;
      const slug = signForLongitude(lon).slug;
      expect(card).toEqual({
        kind: name.toLowerCase(), state: 'sign', slug, degree: formatLongitude(lon),
        line: firstSentence(bigThree(name.toLowerCase() as 'sun' | 'moon', slug)),
      });
    }
    const asc = kahlo.angles!.asc;
    expect(rising).toEqual({
      kind: 'rising', state: 'sign', slug: signForLongitude(asc).slug, degree: formatLongitude(asc),
      line: firstSentence(bigThree('rising', signForLongitude(asc).slug)),
    });
  });

  it('never guesses a rising sign without a birth time', () => {
    const [, , rising] = placementCards(chart({ timeKnown: false, moonSignCandidates: ['libra'] }), bigThree);
    expect(rising).toEqual({ kind: 'rising', state: 'needs-time' });
  });

  it('gives the Moon’s sign alone, without the reference degree, when there is no birth time', () => {
    const [, moon] = placementCards(chart({ timeKnown: false, moonSignCandidates: ['libra'] }), bigThree);
    expect(moon).toMatchObject({ kind: 'moon', state: 'sign', slug: 'libra', degree: null });
  });

  it('names both signs of a date the Moon changed sign on, and only those', () => {
    const [, moon] = placementCards(chart({ timeKnown: false, moonSignCandidates: ['virgo', 'libra'] }), bigThree);
    expect(moon).toEqual({ kind: 'moon', state: 'either', candidates: ['virgo', 'libra'] });
  });

  it('asks for a birth time when the Moon’s sign could not be verified', () => {
    const [, moon] = placementCards(chart({ timeKnown: false, moonSignCandidates: [] }), bigThree);
    expect(moon).toEqual({ kind: 'moon', state: 'needs-time' });
  });

  it('asks for a birth time for a Sun within a day of a sign change without one', () => {
    const [sun] = placementCards(chart({
      timeKnown: false, moonSignCandidates: ['libra'], bodies: [body('Sun', 119.8), body('Moon', 200)],
    }), bigThree);
    expect(sun).toEqual({ kind: 'sun', state: 'needs-time' });
  });
});

describe('chart reveal: one thing that stands out', () => {
  it('is the first aspect of the full result’s reading, in its words', () => {
    const cards = revealCards(kahlo, bigThree);
    const reading = topAspects(kahlo.aspects.filter((a) => !a.a.includes('Node') && !a.b.includes('Node')), 4);
    expect(cards.standout).not.toBeNull();
    expect(cards.standout!.aspect).toEqual(reading[0]);
    expect(cards.standout!.line).toBe(natalAspectLine(reading[0].a, reading[0].type, reading[0].b));
    expect(cards.count).toBe(5);
  });

  it('takes the smallest orb, with a Sun or Moon contact counted 1.5 degrees tighter', () => {
    const marsSaturn = aspect('Mars', 'Saturn', 'square', 0.4);
    const sunJupiter = aspect('Sun', 'Jupiter', 'trine', 1.8);
    expect(standoutAspect(chart({ aspects: [marsSaturn, sunJupiter] }))).toEqual(sunJupiter);
    const sunJupiterWider = aspect('Sun', 'Jupiter', 'trine', 2.1);
    expect(standoutAspect(chart({ aspects: [sunJupiterWider, marsSaturn] }))).toEqual(marsSaturn);
  });

  it('leaves the lunar nodes out', () => {
    const node = aspect('Sun', 'North Node', 'conjunction', 0.1);
    const venusMars = aspect('Venus', 'Mars', 'sextile', 3);
    expect(standoutAspect(chart({ aspects: [node, venusMars] }))).toEqual(venusMars);
  });

  it('leaves the Moon’s aspects out without a birth time, as the reading does', () => {
    const moonSun = aspect('Sun', 'Moon', 'square', 0.2);
    const venusMars = aspect('Venus', 'Mars', 'sextile', 3);
    const untimed = chart({ timeKnown: false, moonSignCandidates: ['libra'], aspects: [moonSun, venusMars] });
    expect(readableAspects(untimed)).toEqual([venusMars]);
    expect(standoutAspect(untimed)).toEqual(venusMars);
    expect(standoutAspect(chart({ aspects: [moonSun, venusMars] }))).toEqual(moonSun);
  });

  it('shows four cards for a chart with no aspect to name', () => {
    const cards = revealCards(chart({ aspects: [] }), bigThree);
    expect(cards.standout).toBeNull();
    expect(cards.count).toBe(4);
  });

  it('words every standout with the reading’s own sentence, never a dash', () => {
    const planets: BodyName[] = ['Sun', 'Moon', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto'];
    for (const a of planets) {
      for (const b of planets) {
        if (a === b) continue;
        for (const type of ['conjunction', 'sextile', 'square', 'trine', 'opposition'] as const) {
          const line = revealCards(chart({ aspects: [aspect(a, b, type, 1)] }), bigThree).standout!.line;
          expect(line).toBe(natalAspectLine(a, type, b));
          expect(line, `${a} ${type} ${b}`).not.toMatch(/[\u2013\u2014]/u);
        }
      }
    }
  });
});
