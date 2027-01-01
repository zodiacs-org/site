/**
 * Birth dates without a birth time on which a planet sat near a sign
 * boundary (the 2 January 2027 audit, P1-1 to P1-3). The birth chart's first
 * screen names no sign for such a planet (chart-reveal.ts, boundary.ts); the
 * guided tour, the "How to approach you" guide and its image must not name
 * one either, and the image must never name a sign the page left out.
 */
import { h } from 'preact';
import { render } from 'preact-render-to-string';
import { beforeAll, describe, expect, it } from 'vitest';
import { moonSignCandidates } from '@zodiacs/engine/techniques';
import { computeChart } from '../engine/full';
import type { Chart } from '../engine/types';
import { prepareLocalTime, resolveLocalToUtc } from '../time/localToUtc';
import { settledSignIndex, settledSignIndexWithin } from '../profile/settled-signs';
import { placementCards } from '../chart-reveal';
import { approachRead } from '../approach';
import { approachCardContent, imageChart } from '../share-card';
import { buildSceneModel } from '../scene/build';
import { deriveChapters, deriveFirstReading, flattenStops } from '../scene/chapters';
import { SIGNS } from '../signs';
import { boundaryNote, boundaryOmitted } from './boundary';
import ChartTour, { type ChartTourProps } from '../../islands/explorer/tour/ChartTour';
import ApproachRead from '../../islands/ApproachRead';

const NEW_YORK = { zone: 'America/New_York', latitude: 40.7128, longitude: -74.006 };
const LONDON = { zone: 'Europe/London', latitude: 51.5074, longitude: -0.1278 };

/** A chart without a birth time, as the calculator makes one: noon where the person was born, with the Moon's verified signs. */
async function untimed(date: string, at: typeof NEW_YORK): Promise<Chart> {
  await prepareLocalTime(date, at.zone);
  const chart = computeChart({
    utc: resolveLocalToUtc(date, '12:00', at.zone, { longitude: at.longitude }).utc,
    timeKnown: false, houseSystem: 'whole', latitude: at.latitude, longitude: at.longitude,
  });
  chart.moonSignCandidates = [...moonSignCandidates(date, { timeZone: at.zone }).signs];
  return chart;
}

const lonOf = (chart: Chart, body: string) => chart.bodies.find((row) => row.body === body)!.lon;
const signOf = (lon: number) => SIGNS[Math.floor((((lon % 360) + 360) % 360) / 30)];
const text = (markup: string) => markup.replace(/<[^>]*>/gu, ' ').replace(/\s+/gu, ' ').trim();

function tour(chart: Chart, variant: ChartTourProps['variant'], initialStep = 0, extra: Partial<ChartTourProps> = {}) {
  return text(render(h(ChartTour, {
    scene: buildSceneModel(chart), chart, locale: 'en', variant, initialStep, selection: null,
    loadEngine: () => import('../engine/full'), buildScene: buildSceneModel, renderInspector: () => null,
    topAspects: (aspects) => aspects, readAspect: () => 'An aspect reading.', readHouse: () => 'A house reading.',
    onSelect: () => {}, onAnnounce: () => {}, onVisual: () => {}, onEnsure: () => {}, onTrack: () => {},
    onSave: () => {}, shareLabel: 'Share', shareStatusLabel: 'Share', shareDisabled: true,
    onShare: () => {}, onExit: () => {}, returnFocus: () => {},
    ...extra,
  })));
}
/** The stop of the full tour that is this chapter (and sub-step). */
function stopOf(chart: Chart, chapter: string, sub = 0): number {
  const chapters = deriveChapters(buildSceneModel(chart));
  return flattenStops(chapters).findIndex((stop) => chapters[stop.chapter].id === chapter && stop.sub === sub);
}
function quickStopOf(chart: Chart, chapter: string): number {
  const chapters = deriveFirstReading(buildSceneModel(chart));
  return flattenStops(chapters).findIndex((stop) => chapters[stop.chapter].id === chapter);
}

beforeAll(() => prepareLocalTime('1990-01-20', NEW_YORK.zone));

describe('a Sun near a sign boundary on a date without a birth time (P1-1)', () => {
  for (const [date, at] of [['1990-01-20', NEW_YORK], ['1990-03-20', LONDON]] as const) {
    it(`names no Sun sign in the guided tour for ${date} in ${at.zone}, as the first screen names none`, async () => {
      const chart = await untimed(date, at);
      const sun = lonOf(chart, 'Sun');
      // The first screen's rule: the Sun waits for a birth time.
      expect(settledSignIndex('Sun', sun, false)).toBeNull();
      expect(placementCards(chart, () => 'line')[0]).toEqual({ kind: 'sun', state: 'needs-time' });
      const reference = signOf(sun).name;

      const zodiac = tour(chart, 'full', stopOf(chart, 'zodiac'));
      expect(zodiac).toContain('Your Sun was near a sign boundary on your birth date, so a birth time is needed to be sure of its sign.');
      expect(zodiac).not.toContain(`Your Sun sits in ${reference}`);

      const bigThree = tour(chart, 'full', stopOf(chart, 'big-three', 0));
      expect(bigThree).toContain('Sun · Needs a birth time');
      expect(bigThree).toContain('The Sun was near a sign boundary on this birth date, so its sign needs a birth time to be sure.');
      expect(bigThree).not.toContain(reference);
      expect(bigThree).not.toMatch(/\d+°\d{2}′/u);
      // Without a birth time the chapter has the Sun and the Moon, and says so.
      expect(bigThree).toContain('The rising sign needs a birth time, so read the Sun and Moon first');
      expect(bigThree).not.toContain('Read these three first');

      const first = tour(chart, 'quick', quickStopOf(chart, 'first-big-three'));
      expect(first).toMatch(/What drives you Needs a birth time Sun/u);
      expect(first).not.toContain(reference);
      const sunStep = tour(chart, 'quick', quickStopOf(chart, 'first-sun'));
      expect(sunStep).toContain('The Sun was near a sign boundary on this birth date');
      expect(sunStep).toContain('Sun · Needs a birth time');
      expect(sunStep).not.toContain(reference);
      expect(sunStep).not.toContain('the Sun by sign is still reliable');
      const next = render(h(ChartTour, {
        scene: buildSceneModel(chart), chart, locale: 'en', variant: 'quick', initialStep: quickStopOf(chart, 'first-next'), selection: null,
        loadEngine: () => import('../engine/full'), buildScene: buildSceneModel, renderInspector: () => null,
        topAspects: (aspects) => aspects, readAspect: () => '', readHouse: () => '',
        onSelect: () => {}, onAnnounce: () => {}, onVisual: () => {}, onEnsure: () => {}, onTrack: () => {},
        onSave: () => {}, shareLabel: 'Share', shareStatusLabel: 'Share', shareDisabled: true,
        onShare: () => {}, onExit: () => {}, returnFocus: () => {},
      }));
      // The horoscope link leads to every sign's horoscopes, not to one guessed sign's.
      expect(next).toContain('href="/horoscopes/"');
      expect(next).not.toContain(`/horoscopes/${signOf(sun).slug}/`);
    });
  }

  it('still names a settled Sun, with its degree printed once', async () => {
    const chart = await untimed('1990-01-10', NEW_YORK);
    const sun = signOf(lonOf(chart, 'Sun')).name;
    const bigThree = tour(chart, 'full', stopOf(chart, 'big-three', 0));
    expect(bigThree).toMatch(new RegExp(`Sun · \\d+°\\d{2}′ ${sun} `, 'u'));
    expect(bigThree).not.toContain(`${sun} · ${sun}`);
    expect(tour(chart, 'full', stopOf(chart, 'zodiac'))).toContain(`Your Sun sits in ${sun}.`);
    const sunStep = tour(chart, 'quick', quickStopOf(chart, 'first-sun'));
    expect(sunStep).toMatch(new RegExp(`Sun · \\d+°\\d{2}′ ${sun}$|Sun · \\d+°\\d{2}′ ${sun} `, 'u'));
    expect(sunStep).not.toContain(`${sun} · ${sun}`);
  });

  it('speaks of somebody else’s chart as theirs in the tour', async () => {
    const chart = await untimed('1990-01-20', NEW_YORK);
    expect(tour(chart, 'full', stopOf(chart, 'zodiac'), { subject: 'other' }))
      .toContain('Their Sun was near a sign boundary on their birth date');
  });
});

describe('the boundary note says what was measured (P1-2)', () => {
  it('says "near a sign boundary" for Mars on 28 January 1990 in New York, which stayed in Sagittarius all that day', async () => {
    const chart = await untimed('1990-01-28', NEW_YORK);
    expect(boundaryOmitted(chart)).toEqual(['Mars']);
    // Midnight to midnight in New York, Mars never reached 270°.
    for (const hour of [0, 12, 23]) {
      const utc = resolveLocalToUtc('1990-01-28', `${String(hour).padStart(2, '0')}:59`, NEW_YORK.zone, { longitude: NEW_YORK.longitude }).utc;
      expect(lonOf(computeChart({ utc, timeKnown: true, houseSystem: 'whole', latitude: NEW_YORK.latitude, longitude: NEW_YORK.longitude }), 'Mars')).toBeLessThan(270);
    }
    expect(boundaryNote(boundaryOmitted(chart))).toBe('Mars was near a sign boundary on your birth date, so it is left out of the simple cards until you add a birth time.');
  });
});

describe('"How to approach you" leaves out what the cards leave out (P1-3)', () => {
  const cases = [
    { date: '1990-01-29', at: NEW_YORK, body: 'Mars' as const },
    { date: '1990-02-11', at: NEW_YORK, body: 'Mercury' as const },
    { date: '1990-03-20', at: LONDON, body: 'Mercury' as const },
  ];
  for (const { date, at, body } of cases) {
    it(`gives no ${body} cue on ${date} in ${at.zone}, on the page or on its image`, async () => {
      const chart = await untimed(date, at);
      expect(boundaryOmitted(chart)).toContain(body);
      const page = approachRead(chart, { timeKnown: false });
      expect(page.unsettled).toContain(body);
      expect(body === 'Mars' ? page.avoid : page.mercury).toBeNull();
      // Read as if it had a birth time, the same chart would name a sign.
      expect(body === 'Mars' ? approachRead(chart).avoid : approachRead(chart).mercury).not.toBeNull();

      const image = await imageChart(chart, date);
      const card = approachCardContent(image);
      const named = [...card.rows.filter((row) => row.body === body), ...(card.avoid && body === 'Mars' ? [card.avoid] : [])];
      expect(named).toHaveLength(1);
      expect(named[0]).toMatchObject({ slug: '', sign: 'Needs a birth time', reading: '' });
      const page0 = render(h(ApproachRead, { chart, prepareImage: false, birthDate: date }));
      expect(page0).toContain(`data-approach-open="${body}"`);
      expect(text(page0)).toContain(`${body} was near a sign boundary on your birth date, so this cue needs a birth time.`);
      for (const sign of [signOf(lonOf(chart, body)).name, signOf(lonOf(image, body)).name]) {
        expect(text(page0)).not.toMatch(new RegExp(`${body} ${body === 'Mars' ? 'What to avoid under pressure' : 'How to say it'} ${sign}`, 'u'));
      }
    });
  }

  it('on 29 January 1990 in New York no longer says Capricorn on the page and Sagittarius on the image', async () => {
    const chart = await untimed('1990-01-29', NEW_YORK);
    const image = await imageChart(chart, '1990-01-29');
    // The two reference moments put Mars on either side of 270°.
    expect(signOf(lonOf(chart, 'Mars')).slug).toBe('capricorn');
    expect(signOf(lonOf(image, 'Mars')).slug).toBe('sagittarius');
    expect(approachRead(chart, { timeKnown: false }).avoid).toBeNull();
    // Mercury sits well inside Capricorn that day; Mars is the one left open, on both.
    expect(approachCardContent(image).avoid).toMatchObject({ body: 'Mars', sign: 'Needs a birth time', slug: '', reading: '' });
    expect(JSON.stringify(approachCardContent(image).avoid)).not.toMatch(/Sagittarius|Capricorn/u);
  });

  it('never lets the image at 12:00 UTC name a sign the page left out, or a different one', async () => {
    // Noon in these places is hours from 12:00 UTC, the farthest at UTC+14.
    const places = [
      { zone: 'Pacific/Kiritimati', longitude: -157.4 },
      { zone: 'Asia/Tokyo', longitude: 139.7 },
      { zone: 'America/Los_Angeles', longitude: -118.2 },
    ];
    let wouldHaveLeaked = 0;
    for (const at of places) {
      for (let day = 0; day < 365; day += 1) {
        const date = new Date(Date.UTC(1995, 0, 1) + day * 86_400_000).toISOString().slice(0, 10);
        await prepareLocalTime(date, at.zone);
        const page = computeChart({ utc: resolveLocalToUtc(date, '12:00', at.zone, { longitude: at.longitude }).utc, timeKnown: false, houseSystem: 'whole' });
        const drawn = computeChart({ utc: new Date(`${date}T12:00:00Z`), timeKnown: false, houseSystem: 'whole' });
        for (const body of ['Mercury', 'Mars'] as const) {
          const onPage = settledSignIndex(body, lonOf(page, body), false);
          const onImage = settledSignIndexWithin(body, lonOf(drawn, body), 14);
          if (onPage === null) expect(onImage, `${body} ${date} ${at.zone}`).toBeNull();
          if (onImage !== null) expect(onPage, `${body} ${date} ${at.zone}`).toBe(onImage);
          // The page's own rule at the image's moment would have named one.
          if (onPage === null && settledSignIndex(body, lonOf(drawn, body), false) !== null) wouldHaveLeaked += 1;
        }
      }
    }
    expect(wouldHaveLeaked).toBeGreaterThan(0);
  }, 60_000);

  it('says once that the Moon needs a birth time on the image', async () => {
    const chart = await untimed('1990-01-20', NEW_YORK);
    const card = approachCardContent(await imageChart(chart, '1990-01-20'));
    const moon = card.rows.find((row) => row.body === 'Moon')!;
    expect(moon.sign).toBe('Needs a birth time');
    expect(moon.reading).toBe('');
    // Both signs of a date the Moon changed sign on still say what a birth time would settle.
    const pair = approachCardContent({ ...chart, moonSignCandidates: ['aquarius', 'pisces'] });
    expect(pair.rows.find((row) => row.body === 'Moon')).toMatchObject({ sign: 'Aquarius / Pisces', reading: 'Needs a birth time' });
  });
});
