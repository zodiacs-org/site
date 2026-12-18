/** The two story renderers share one set of coordinates and only the public cover data. */
import { MONTH_SEASON_SIGNS, type AlmanacLocale } from './edition.js';
import { almanacWords } from './copy.js';
import { PLATE, horizonLean, plateEclipses, plateLoops, platePaces, plateRays, type PlateEclipse, type PlateLoop, type PlateRay, type PlateSkyMarks } from './emblem.js';
import { plateAngle, splinePath } from './sky-marks.js';
import { yearbookCoverBasis, type YearbookCover } from './share.js';
import { scoreTier } from '../year-score/tier.js';
import { SHARE_SIGNS, type ShareSign } from '../share-results.js';

export const YEARBOOK_COVER_FILENAME = 'zodiacs-2027-almanac-cover.png';
export const COVER_PLATE = Object.freeze({ size: 600, left: 240, top: 490 });
export const COVER_STRIP = Object.freeze({ left: 90, width: 900, top: 1366, bottom: 1478 });
const COLUMN = COVER_STRIP.width / 12;
export const COVER_LINES = Object.freeze({
  kicker: 286, title: 402, signs: 480, score: 1180, tier: 1264,
  eclipses: 1328, mercury: 1500, initials: 1550, basis: 1604, lockup: 1796,
});
export const IVORY = '#FFF8EF';
export const SOFT = '#D9E3F4';
export const QUIET = '#AEBAD2';
export const MIDNIGHT = [
  [0, '#060916'], [0.22, '#0E1832'], [0.42, '#213659'],
  [0.62, '#14203D'], [0.80, '#0B1122'], [1, '#060812'],
] as const;
export const SPARKS = [
  [118, 196, 22, 1], [948, 232, 13, 0.9], [902, 596, 11, 0.8],
  [128, 1070, 16, 0.9], [968, 1168, 10, 0.8], [206, 1790, 14, 0.8], [884, 1812, 20, 0.9],
] as const;
export const RAY_STROKES = [[8.4, 0.1], [5.4, 0.18], [3, 1]] as const;
export const LOOP_STROKES = [[4.2, 0.16], [1.6, 1]] as const;

export function mixInk(a: string, b: string, fraction: number): string {
  return '#' + [1, 3, 5].map((i) => {
    const channel = (hex: string) => Number.parseInt(hex.slice(i, i + 2), 16);
    return Math.round(channel(a) * (1 - fraction) + channel(b) * fraction).toString(16).padStart(2, '0');
  }).join('');
}

export function bezelTick(index: number) {
  const major = index % 12 === 0;
  const angle = plateAngle(index / 12);
  const x = (r: number) => PLATE.center + r * Math.cos(angle);
  const y = (r: number) => PLATE.center + r * Math.sin(angle);
  const outer = major ? 89.5 : 86.2;
  return { major, x1: x(PLATE.ring), y1: y(PLATE.ring), x2: x(outer), y2: y(outer) };
}

/** A month the edition does not hold keeps its ray, faint. */
export const UNSHOWN_RAY_ALPHA = 0.35;

export interface CoverStripMonth {
  index: number;
  /** "J" for January. */
  initial: string;
  sign: string;
  x: number;
  /** The month's pace as the link carries it, or null for a month the edition does not hold. */
  pace: number | null;
  y: number | null;
}

export interface CoverCardModel {
  kicker: string;
  title: string;
  signs: { label: string; slug: ShareSign }[];
  scoreLabel: string;
  score: string;
  outOf: string;
  tier: string;
  /** "Slow planets across 2027 · Reading confidence 70%", under the cadence and apart from the score and the tier. */
  basis: string;
  filename: string;
  /** The Sun sign the lockup's ring brings to the front, or null for the brand's own ring. */
  front: ShareSign | null;
  /** The ground's star field: the same for the same cover. */
  seed: number;
  /** The plate: the horizon's lean in degrees, the twelve rays, the eclipses and Mercury's loops. */
  lean: number;
  rays: PlateRay[];
  eclipses: PlateEclipse[];
  loops: PlateLoop[];
  strip: {
    months: CoverStripMonth[];
    /** The line through the months the edition holds: a spline for the year, January's own level for the January edition. */
    path: string | null;
    eclipses: { x: number; type: 'solar' | 'lunar'; sign: string }[];
    loops: { x1: number; x2: number }[];
  };
}

const isSign = (value: unknown): value is ShareSign => typeof value === 'string' && (SHARE_SIGNS as readonly string[]).includes(value);
export const stripY = (pace: number) => COVER_STRIP.bottom - (Math.max(0, Math.min(10, pace)) / 10) * (COVER_STRIP.bottom - COVER_STRIP.top);
const stripX = (index: number) => COVER_STRIP.left + (index + 0.5) * COLUMN;
export const stripAt = (position: number) => COVER_STRIP.left + Math.min(Math.max(position, 0), 12) * COLUMN;

/**
 * What the card draws, worked out apart from the drawing so a test can read
 * it. It reads the cover's signs, score, paces and reading confidence, and
 * nothing else from it. Its words are the language asked for; the server's
 * pictures ask for none and stay English.
 */
export function yearbookCoverCardModel(cover: YearbookCover, marks: PlateSkyMarks | null, locale: AlmanacLocale = 'en'): CoverCardModel {
  const W = almanacWords(locale);
  const sun = isSign(cover.sun) ? cover.sun : null;
  const moon = sun && isSign(cover.moon) ? cover.moon : null;
  const rising = moon && isSign(cover.rising) ? cover.rising : null;
  const score = Math.max(0, Math.min(10, Number.isFinite(cover.score) ? cover.score : 0));
  const paces = platePaces(cover.paces.length === 12 ? cover.paces : cover.paces.slice(0, 1));
  const months: CoverStripMonth[] = MONTH_SEASON_SIGNS.map((sign, index) => {
    const pace = paces[index];
    return { index, initial: W.monthInitials[index], sign, x: stripX(index), pace, y: pace === null ? null : stripY(pace) };
  });
  const held = months.filter((month) => month.pace !== null);
  const path = held.length === 12
    ? splinePath(held.map((month) => [month.x, month.y!] as const))
    : held.length === 1
      ? `M${stripX(0) - COLUMN / 2 + 8} ${held[0].y}L${stripX(0) + COLUMN / 2 - 8} ${held[0].y}`
      : null;
  return {
    kicker: W.kicker,
    title: W.shareImageTitle,
    signs: [
      ...(sun ? [{ label: W.coverPlacements.sun, slug: sun }] : []),
      ...(moon ? [{ label: W.coverPlacements.moon, slug: moon }] : []),
      ...(rising ? [{ label: W.coverPlacements.rising, slug: rising }] : []),
    ],
    scoreLabel: W.yearScoreLabel,
    score: W.decimal(score.toFixed(1)),
    outOf: W.outOfTen,
    // English keeps the Year Ahead Score's own name for the tier; every other language says it in its own words.
    tier: locale === 'en' ? scoreTier(score).label : W.tierLabel[scoreTier(score).key],
    basis: yearbookCoverBasis(cover.confidence, locale),
    filename: YEARBOOK_COVER_FILENAME,
    front: sun,
    seed: 2027 + (sun ? SHARE_SIGNS.indexOf(sun) + 1 : 0) * 7919 + Math.round(score * 10),
    lean: horizonLean(score),
    rays: plateRays(paces),
    eclipses: plateEclipses(marks),
    loops: plateLoops(marks),
    strip: {
      months,
      path,
      eclipses: (marks?.eclipses ?? []).map((eclipse) => ({ x: stripAt(eclipse.position), type: eclipse.type, sign: eclipse.sign })),
      loops: (marks?.loops ?? []).map((loop) => ({ x1: stripAt(loop.start), x2: stripAt(loop.end) })),
    },
  };
}
