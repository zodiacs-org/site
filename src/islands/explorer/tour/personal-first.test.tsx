/**
 * The full guided tour opens every chapter on the person: one true thing
 * about this chart, then one plain sentence on why the chapter matters
 * (personal.ts). A beginner finds the lines on how the wheel is drawn under
 * "How this works", closed until opened; the deeper levels read them in place.
 */
import { h } from 'preact';
import { render } from 'preact-render-to-string';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { moonSignCandidates } from '@zodiacs/engine/techniques';
import { computeChart } from '../../../lib/engine/full';
import type { Aspect, Chart } from '../../../lib/engine/types';
import { topAspects } from '../../../lib/natal';
import { buildSceneModel } from '../../../lib/scene/build';
import { deriveChapters, flattenStops } from '../../../lib/scene/chapters';
import { prepareLocalTime, resolveLocalToUtc } from '../../../lib/time/localToUtc';
import { aspectLine, houseLine } from '../young-readings';
import ChartTour, { type ChartTourProps } from './ChartTour';
import { tourText } from './copy';
import { HOW_THIS_WORKS, chapterWhy } from './personal';

const LONDON = { zone: 'Europe/London', latitude: 51.5074, longitude: -0.1278 };
let timed: Chart;
let untimed: Chart;

beforeAll(async () => {
  // Noon in London in June, with the time: a Gemini Sun in the tenth house, a Pisces Moon, Virgo rising.
  await prepareLocalTime('1990-06-15', LONDON.zone);
  timed = computeChart({
    utc: resolveLocalToUtc('1990-06-15', '12:00', LONDON.zone, { longitude: LONDON.longitude }).utc,
    timeKnown: true, houseSystem: 'whole', latitude: LONDON.latitude, longitude: LONDON.longitude,
  });
  // New Year's Day 1990 in London, no time: the Moon could be in Aquarius or Pisces.
  await prepareLocalTime('1990-01-01', LONDON.zone);
  untimed = computeChart({
    utc: resolveLocalToUtc('1990-01-01', '12:00', LONDON.zone, { longitude: LONDON.longitude }).utc,
    timeKnown: false, houseSystem: 'whole', latitude: LONDON.latitude, longitude: LONDON.longitude,
  });
  untimed.moonSignCandidates = [...moonSignCandidates('1990-01-01', { timeZone: LONDON.zone }).signs];
});

afterEach(() => vi.unstubAllGlobals());

const text = (markup: string) => markup
  .replace(/<[^>]*>/gu, ' ')
  .replace(/&#39;/gu, "'")
  .replace(/&quot;/gu, '"')
  .replace(/&amp;/gu, '&')
  .replace(/\s+/gu, ' ')
  .trim();

interface Options {
  sub?: string;
  subject?: 'self' | 'other';
  young?: boolean;
  /** Open the tour at the "I'm new to it" level (docs/LEVELS.md). */
  beginner?: boolean;
  locale?: ChartTourProps['locale'];
  /** Put this aspect first, as if it were the chart's loudest. */
  loudest?: Aspect;
}

function tour(chart: Chart, chapter: string, options: Options = {}) {
  const scene = buildSceneModel(chart);
  const chapters = deriveChapters(scene);
  const initialStep = flattenStops(chapters).findIndex((stop) => chapters[stop.chapter].id === chapter
    && (options.sub === undefined || chapters[stop.chapter].subs[stop.sub]?.id === options.sub));
  expect(initialStep, chapter).toBeGreaterThanOrEqual(0);
  vi.unstubAllGlobals();
  if (options.beginner) vi.stubGlobal('document', { documentElement: { dataset: { level: 'beginner' } } });
  const asked: unknown[][] = [];
  const props: ChartTourProps = {
    scene, chart, locale: options.locale ?? 'en', variant: 'full', initialStep, selection: null,
    subject: options.subject, young: options.young,
    loadEngine: () => import('../../../lib/engine/full'), buildScene: buildSceneModel, renderInspector: () => null,
    topAspects: options.loudest ? (aspects, n) => [options.loudest!, ...topAspects(aspects, n)] : topAspects,
    readAspect: (...args) => { asked.push(args); return aspectLine(...args); },
    readHouse: houseLine,
    onSelect: () => {}, onAnnounce: () => {}, onVisual: () => {}, onEnsure: () => {}, onTrack: () => {},
    onSave: () => {}, shareLabel: 'Share', shareStatusLabel: 'Share', shareDisabled: true,
    onShare: () => {}, onExit: () => {}, returnFocus: () => {},
  };
  const markup = render(h(ChartTour, props));
  const fold = /<details class="insp__exact tour__how"[^>]*>[\s\S]*?<\/details>/u.exec(markup)?.[0] ?? null;
  const outside = fold ? markup.replace(fold, '') : markup;
  return {
    markup,
    shown: text(markup),
    asked,
    fold,
    /** The chapter's paragraphs outside "How this works", in order. */
    lines: [...outside.matchAll(/<p class="insp__read">([\s\S]*?)<\/p>/gu)].map((match) => text(match[1])),
    /** The sentences the tour says about this person: its opening, the aspect's meaning and the why. */
    personal: [...markup.matchAll(/<(?:span|strong)[^>]*data-tour-(?:portrait|thread|meaning|why)[^>]*>([\s\S]*?)<\/(?:span|strong)>/gu)]
      .map((match) => text(match[1])),
  };
}

const SECOND_PERSON = /\byou(?:r|rs|rself)?\b/iu;

describe('every chapter opens on the person, then says why it matters', () => {
  it('leads each chapter of a timed chart with one true thing about it, then one plain reason', () => {
    const expected: Record<string, string> = {
      sky: 'A curious Gemini with a dreamy Pisces heart and a precise Virgo front.',
      zodiac: 'Your Sun sits in Gemini. That is the sign people mean when they ask for yours.',
      horizon: 'Your Rising sign is Virgo: the sign coming up in the east as you were born, and how people first meet you.',
      planets: 'Your Moon is in Pisces, a dreamy sign: that is how your feelings tend to move.',
      houses: 'Your Sun is in the 10th house, the area of career and reputation. That is where you most like to shine.',
      whole: 'Four of your ten planets are in earth signs, more than in any other element.',
    };
    for (const [chapter, opening] of Object.entries(expected)) {
      const { lines } = tour(timed, chapter);
      expect(lines[0], chapter).toBe(opening);
      expect(lines[1], chapter).toBe(chapterWhy(chapter));
    }
    const aspects = tour(timed, 'aspects');
    expect(aspects.lines[0]).toMatch(/^Your loudest pattern: \w+ and \w+ [a-z ]+\.$/u);
    expect(aspects.lines[2]).toBe(chapterWhy('aspects'));
    // The chapter's own lines follow, in the order they always had.
    expect(tour(timed, 'sky').lines.slice(2)).toEqual([tourText('en', 'skyBody1'), tourText('en', 'skyBody2')]);
    expect(tour(timed, 'houses').lines.slice(2)).toEqual([tourText('en', 'housesBody1'), tourText('en', 'housesBody2')]);
  });

  it('says why in one plain sentence, with no dashes, and the big three say it in their own line after the placement', () => {
    for (const chapter of ['sky', 'zodiac', 'horizon', 'no-houses', 'planets', 'houses', 'aspects', 'whole']) {
      for (const subject of ['self', 'other'] as const) {
        const why = chapterWhy(chapter, subject)!;
        expect(why, chapter).toMatch(/^[A-Z][^.!?]*\.$/u);
        expect(why, chapter).not.toMatch(/[\u2013\u2014]/u);
        if (subject === 'other') expect(why, chapter).not.toMatch(SECOND_PERSON);
      }
    }
    expect(chapterWhy('big-three')).toBeNull();
    const sun = tour(timed, 'big-three', { sub: 'sun' }).lines;
    expect(sun[0]).toMatch(/^Sun · \d+°\d{2}′ Gemini /u);
    expect(sun[1]).toBe(tourText('en', 'big-threeBody1'));
  });

  it('keeps to what the birth date settles when there is no birth time', () => {
    const untimedTour = (chapter: string) => tour(untimed, chapter);
    expect(untimedTour('sky').lines[0]).toBe('A serious Capricorn at the core. Add a birth time to settle your Moon and Rising.');
    expect(untimedTour('no-houses').lines.slice(0, 2)).toEqual([
      'Without a birth time, your chart has no Rising sign and no houses yet.',
      chapterWhy('no-houses'),
    ]);
    // The Moon could be in Aquarius or Pisces, so the planets chapter opens on a planet the date does settle.
    const planets = untimedTour('planets').lines;
    expect(planets[0]).toBe('Your Mercury is in Capricorn, a serious sign: that is how your mind tends to work.');
    expect(planets.join(' ')).not.toMatch(/Your Moon is in/u);
    expect(untimedTour('whole').lines[0])
      .toBe('Of the nine planets whose signs your birth date settles, five are in earth signs, more than in any other element.');
    const chapters = deriveChapters(buildSceneModel(untimed)).map((row) => row.id);
    expect(chapters).not.toContain('horizon');
    // No Rising sign, no house, and never a sign for the Moon, which the date leaves between Aquarius and Pisces.
    for (const chapter of chapters) {
      expect(untimedTour(chapter).personal.join(' '), chapter).not.toMatch(/Rising sign is|\d+(?:st|nd|rd|th) house|Aquarius|Pisces/u);
    }
  });

  it('speaks of somebody else’s chart as theirs in every line it adds', () => {
    for (const chart of [timed, untimed]) {
      for (const chapter of deriveChapters(buildSceneModel(chart)).map((row) => row.id)) {
        const { personal } = tour(chart, chapter, { subject: 'other' });
        if (chapter === 'big-three') continue;
        expect(personal.length, chapter).toBeGreaterThanOrEqual(2);
        for (const line of personal) expect(line, `${chapter}: ${line}`).not.toMatch(SECOND_PERSON);
      }
    }
    expect(tour(timed, 'zodiac', { subject: 'other' }).lines[0]).toBe('Their Sun sits in Gemini. That is the sign people mean when they ask for theirs.');
    expect(tour(untimed, 'sky', { subject: 'other' }).lines[0]).toBe('A serious Capricorn at the core. Add a birth time to settle their Moon and Rising.');
    expect(tour(untimed, 'whole', { subject: 'other' }).lines[0]).toMatch(/^Of the nine planets whose signs their birth date settles, /u);
  });

  it('adds nothing in the languages its readings are not written in yet', () => {
    const { personal, fold, lines } = tour(timed, 'zodiac', { locale: 'es', beginner: true });
    expect(personal).toEqual([]);
    expect(fold).toBeNull();
    expect(lines[0]).toBe(tourText('es', 'zodiacBody1'));
  });
});

describe('chapter 7 says what the loudest pattern means', () => {
  it('reads it through the chart’s own aspect reading, after naming it', () => {
    const { lines, asked } = tour(timed, 'aspects');
    expect(asked).toHaveLength(1);
    const [a, type, b, young] = asked[0] as [string, string, string, boolean];
    expect(young).toBe(false);
    expect(lines[0]).toContain(`${a} and ${b}`);
    expect(lines[1]).toBe(aspectLine(a, type, b));
    expect(lines[2]).toBe(chapterWhy('aspects'));
  });

  it('tells the reading the birth date is under 18: Venus with Mars is taste and drive, never wanting and pursuing', () => {
    const pair: Aspect = { a: 'Venus', b: 'Mars', type: 'conjunction', orb: 0.2, applying: true };
    const young = tour(timed, 'aspects', { young: true, loudest: pair });
    expect(young.asked).toEqual([['Venus', 'conjunction', 'Mars', true]]);
    expect(young.lines[1]).toBe('Your Venus is fused to your Mars. What you enjoy and what you go after move together, so your taste gives your drive a direction.');
    expect(young.shown).not.toMatch(/Wanting and pursuing|charm|appetite/u);
    expect(tour(timed, 'aspects', { loudest: pair }).lines[1]).toContain('Wanting and pursuing fire together');
  });

  it('reads somebody else’s loudest pattern as theirs, without the advice meant for the reader', () => {
    const push: Aspect = { a: 'Sun', b: 'Mars', type: 'sextile', orb: 0.2, applying: true };
    const other = tour(timed, 'aspects', { subject: 'other', loudest: push });
    expect(other.lines.slice(0, 3)).toEqual([
      'Their loudest pattern: Sun and Mars in easy step with each other.',
      'Their Sun has an open line to their Mars. A clear purpose can give them the push to begin.',
      chapterWhy('aspects', 'other'),
    ]);
    expect(other.shown).not.toContain('Choose a first step');
    const youngOther = tour(timed, 'aspects', {
      subject: 'other', young: true, loudest: { a: 'Venus', b: 'Mars', type: 'conjunction', orb: 0.2, applying: true },
    });
    expect(youngOther.lines[1]).toBe('Their Venus is fused to their Mars. What they enjoy and what they go after move together, so their taste gives their drive a direction.');
  });
});

describe('"How this works" for a beginner', () => {
  const opening = (fold: string) => /^<details[^>]*>/u.exec(fold)![0];

  it('folds the lines on how the wheel is drawn, closed, with the zodiac’s turn to 0° Aries', () => {
    const zodiac = tour(timed, 'zodiac', { beginner: true });
    expect(zodiac.fold).not.toBeNull();
    expect(opening(zodiac.fold!)).not.toMatch(/\bopen\b/u);
    expect(zodiac.fold).toContain(`<summary>${HOW_THIS_WORKS}</summary>`);
    expect(text(zodiac.fold!)).toContain("The outer ring is the zodiac: twelve equal 30° segments of the Sun's yearly path.");
    expect(zodiac.fold).toContain('data-tour-rotate');
    expect(text(zodiac.fold!)).toContain('Put 0° Aries on the left');
    // Outside it, only the person and the reason.
    expect(zodiac.lines).toEqual([
      'Your Sun sits in Gemini. That is the sign people mean when they ask for yours.',
      chapterWhy('zodiac'),
    ]);
    expect(text(zodiac.markup.replace(zodiac.fold!, ''))).not.toMatch(/30°|0° Aries/u);
  });

  it('folds the houses’ systems and their comparison, and the aspects’ chords below their chips', () => {
    const houses = tour(timed, 'houses', { beginner: true });
    expect(text(houses.fold!)).toContain('Placidus divides by exact horizon math');
    expect(houses.fold).toContain('data-house-preview');
    expect(houses.lines).toHaveLength(2);
    const aspects = tour(timed, 'aspects', { beginner: true });
    expect(text(aspects.fold!)).toContain(tourText('en', 'aspectsBody1'));
    const outside = aspects.markup.replace(aspects.fold!, '');
    expect(outside).toContain('<ul class="tour__loudest">');
    expect(aspects.markup.indexOf('<ul class="tour__loudest">')).toBeLessThan(aspects.markup.indexOf('<details'));
    const horizon = tour(timed, 'horizon', { beginner: true });
    expect(text(horizon.fold!)).toContain(tourText('en', 'horizonBody1'));
    expect(text(horizon.fold!)).toContain(tourText('en', 'horizonBody2'));
  });

  it('leaves the first chapter’s lines, the big three and the last chapter as they are', () => {
    for (const [chapter, sub] of [['sky', undefined], ['big-three', 'sun'], ['whole', undefined]] as const) {
      expect(tour(timed, chapter, { beginner: true, sub }).fold, chapter).toBeNull();
    }
    expect(tour(timed, 'sky', { beginner: true }).lines.slice(2)).toEqual([tourText('en', 'skyBody1'), tourText('en', 'skyBody2')]);
  });

  it('keeps every line in place, with its controls, at the deeper levels', () => {
    const zodiac = tour(timed, 'zodiac');
    expect(zodiac.fold).toBeNull();
    expect(zodiac.markup).not.toContain('data-tour-how');
    expect(zodiac.lines.slice(2)).toEqual([tourText('en', 'zodiacBody1'), tourText('en', 'zodiacBody2')]);
    expect(zodiac.markup).toContain('data-tour-rotate');
    expect(tour(timed, 'houses').markup).toContain('data-house-preview');
  });

  it('is drawn with the chapter and opens only when the reader opens it, then stays as they left it', async () => {
    const tourSource = await (await import('node:fs/promises')).readFile(new URL('./ChartTour.tsx', import.meta.url), 'utf8');
    expect(tourSource).toContain('const [howOpen, setHowOpen] = useState(false);');
    expect(tourSource).toContain('open={howOpen}');
    expect(tourSource).toContain('onToggle={(event) => setHowOpen((event.currentTarget as HTMLDetailsElement).open)}');
    // The level is read before the first paint, so a beginner's chapter is drawn folded from the start.
    expect(tourSource).toContain('const [beginner, setBeginner] = useState(readLevel);');
  });
});

describe('the last chapter', () => {
  it('ends on today’s sky, on the Today page', () => {
    const { markup } = tour(timed, 'whole');
    expect(markup).toMatch(/<a class="btn btn--ghost tour__step" href="\/today\/" data-tour-finale-today[^>]*>See today(?:'|&#39;)s sky<\/a>/u);
    expect(text(markup)).not.toMatch(/tomorrow/iu);
  });

  it('closes warmly, with no claim about the share link or a server, in every language', () => {
    expect(tourText('en', 'wholeBody2')).toBe('Save it and your profile page computes its year ahead, still on this device. Take your time with it: a chart is meant to be read more than once.');
    for (const locale of ['en', 'es', 'pt', 'fr', 'it', 'ru'] as const) {
      expect(tourText(locale, 'wholeBody2'), locale).not.toMatch(/server|servidor|serveur|сервер|link|enlace|lien|ссылк/iu);
      expect(tourText(locale, 'wholeBody2'), locale).not.toMatch(/[\u2013\u2014]/u);
    }
  });

  it('calls what a planet’s disc opens its details, not a receipt', () => {
    expect(tourText('en', 'planetsBody2')).toBe('Tap any disc for its details: position, speed, house, aspects. Rx means retrograde: apparent backward motion, common and ordinary.');
  });
});
