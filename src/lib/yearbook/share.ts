/**
 * The 2027 almanac's cover card link (ZOD-429): the island makes it
 * (src/islands/Yearbook2027.tsx), the share page, its preview image and its
 * story picture read it (src/server/result-preview.ts), and the story card a
 * visitor draws on their own device (./cover-card.ts) is drawn from the same
 * values. As with the
 * site's other share links (src/lib/share-results.ts), the query carries only
 * what the picture shows:
 *
 * - s: the Sun sign, required, and only one the chart settles;
 * - m: the Moon sign, only when the chart settles it (a known birth time), as
 *   the big three's link carries it;
 * - r: the rising sign, only with the Moon, when the birth time and place are
 *   known;
 * - v: the year score as the cover prints it, 0.0 to 10.0;
 * - p: the month paces, each rounded to a whole number from 0 to 10: all
 *   twelve, comma separated, in either edition (p=7,8,6,5,6,7,8,9,7,3,6,7);
 *   a link made before every edition held the twelve may carry January's
 *   alone (p=7), which still reads. Whole numbers keep the link short and say
 *   no more than the plate's rays show;
 * - c: the reading's confidence, as the cover's basis prints it: 55 for a
 *   birth date, 70 for a date with a birth time and place
 *   (src/ai-tools/reading-confidence.ts). The share page and every picture
 *   print it as "Reading confidence NN%" beside the reading's basis, never
 *   beside the score or the tier. A rising sign takes a birth time and place,
 *   so it comes only with 70;
 * - ref: one of the listed arrival words (readShareRef).
 *
 * Never a birth date, time, place, coordinates, a name, the printed cover's
 * line or a gift code. Every value is checked against a fixed vocabulary or
 * pattern, each key once; a query with anything else is not a share. Pure: no
 * network, storage or logging. Every value import names its file, so the
 * share function loads this module as it is.
 */
import { DAY_CONFIDENCES, readingConfidence, readingConfidenceText } from '../../ai-tools/reading-confidence.js';
import { readShareRef, SHARE_SIGNS, type ShareRef, type ShareSign } from '../share-results.js';
import { scoreTier } from '../year-score/tier.js';
import { almanacWords } from './copy.js';
import type { AlmanacLocale } from './edition.js';

export const YEARBOOK_COVER_SHARE_PATH = '/share/2027-almanac/';
export const YEARBOOK_COVER_SHARE_IMAGE_PATH = '/api/og/almanac-cover';
/** The same cover as a 1080 x 1920 picture to save for a story, drawn on the server from the same query. */
export const YEARBOOK_COVER_SHARE_STORY_PATH = '/api/og/almanac-cover-story';
export const YEARBOOK_COVER_SHARE_KEYS: readonly string[] = Object.freeze(['s', 'm', 'r', 'v', 'p', 'c', 'ref']);

/** How many paces a link carries: January's alone, or the whole year's. */
export const YEARBOOK_COVER_PACE_COUNTS: readonly number[] = Object.freeze([1, 12]);

/**
 * What the cover card shows: the signs as far as the chart settles them, the
 * year score, the paces the edition holds and the reading's confidence.
 * Nothing else reaches the card.
 */
export interface YearbookCover {
  /** Null for a chart without a birth time born too near a sign's edge to settle its Sun. */
  sun: ShareSign | null;
  moon: ShareSign | null;
  rising: ShareSign | null;
  /** One decimal, as the cover prints it. */
  score: number;
  /** Whole numbers 0 to 10: January's alone, or all twelve months in order. */
  paces: readonly number[];
  /** One of DAY_CONFIDENCES: 55 for a birth date, 70 with a birth time and place. */
  confidence: number;
}

/** The cover as a link carries it: always with a Sun sign. */
export interface YearbookCoverShare extends YearbookCover {
  sun: ShareSign;
  ref: ShareRef | null;
}

const SCORE_RE = /^(?:10\.0|\d\.\d)$/u;
const PACE = '(?:10|\\d)';
const PACES_RE = new RegExp(`^(?:${PACE}|(?:${PACE},){11}${PACE})$`, 'u');
/** A whole number with no leading zero; it must then be one of DAY_CONFIDENCES. */
const CONFIDENCE_RE = /^[1-9]\d*$/u;
/** A rising sign takes a birth time and place, which read at this confidence (70). */
const TIMED_PLACE = readingConfidence('timed-place');

const isSign = (value: unknown): value is ShareSign => typeof value === 'string' && (SHARE_SIGNS as readonly string[]).includes(value);
const isPace = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);
/** A month's pace as the link and the card carry it: the nearest whole number, held between 0 and 10. */
export const wholePace = (pace: number): number => Math.min(10, Math.max(0, Math.round(pace)));

/**
 * The cover card for an almanac: its signs (a Moon only when the chart settles
 * it, a rising sign only with the Moon), its year score as the cover prints it,
 * the paces the edition holds, given as the island holds them (each month's
 * pace, or null for a month the edition does not hold), and the reading's
 * confidence. Null without a score in range, January's pace or a confidence
 * from DAY_CONFIDENCES, or for a settled rising sign read below 70.
 */
export function yearbookCover(source: {
  signs: { sun: string | null; moon: string | null; rising: string | null };
  score: number;
  confidence: number;
  paces: readonly (number | null)[];
}): YearbookCover | null {
  if (!Number.isFinite(source.score) || source.score < 0 || source.score > 10) return null;
  if (!DAY_CONFIDENCES.includes(source.confidence)) return null;
  const january = source.paces[0];
  if (!isPace(january)) return null;
  const sun = isSign(source.signs.sun) ? source.signs.sun : null;
  const moon = sun && isSign(source.signs.moon) ? source.signs.moon : null;
  const rising = moon && isSign(source.signs.rising) ? source.signs.rising : null;
  if (rising && source.confidence !== TIMED_PLACE) return null;
  const year = source.paces.length === 12 && source.paces.every(isPace);
  return {
    sun,
    moon,
    rising,
    score: Number(source.score.toFixed(1)),
    paces: year ? (source.paces as number[]).map(wholePace) : [wholePace(january)],
    confidence: source.confidence,
  };
}

/** The link's query, its keys in their fixed order and the paces comma separated: s=leo&m=scorpio&r=libra&v=6.6&p=7&c=70. */
export function yearbookCoverQuery(share: YearbookCoverShare, withRef = false): string {
  const parts = [`s=${share.sun}`];
  if (share.moon) parts.push(`m=${share.moon}`);
  if (share.moon && share.rising) parts.push(`r=${share.rising}`);
  parts.push(`v=${share.score.toFixed(1)}`, `p=${share.paces.join(',')}`, `c=${share.confidence}`);
  if (withRef && share.ref) parts.push(`ref=${share.ref}`);
  return parts.join('&');
}

/** The cover as a link, or null when the chart does not settle the Sun's sign (the card is still drawn; its page is the almanac's). */
export function yearbookCoverShare(cover: YearbookCover | null): YearbookCoverShare | null {
  if (!cover || !cover.sun) return null;
  return { ...cover, sun: cover.sun, ref: null };
}

/** The cover card's share page, or null without a settled Sun sign. */
export function yearbookCoverShareUrl(origin: string, cover: YearbookCover | null): string | null {
  const share = yearbookCoverShare(cover);
  return share ? `${origin}${YEARBOOK_COVER_SHARE_PATH}?${yearbookCoverQuery(share)}` : null;
}

/** Each key once, only these keys, every value from its vocabulary or pattern; anything else is not a share. */
export function parseYearbookCoverShare(params: URLSearchParams): YearbookCoverShare | null {
  const fields = new Map<string, string>();
  for (const [key, value] of params) {
    if (!YEARBOOK_COVER_SHARE_KEYS.includes(key) || fields.has(key)) return null;
    fields.set(key, value);
  }
  const ref = readShareRef(fields.get('ref'));
  if (ref === undefined) return null;
  const [sun, moon, rising, score, paces, written] = ['s', 'm', 'r', 'v', 'p', 'c'].map((key) => fields.get(key));
  if (!isSign(sun) || score === undefined || !SCORE_RE.test(score) || paces === undefined || !PACES_RE.test(paces)) return null;
  if (written === undefined || !CONFIDENCE_RE.test(written) || !DAY_CONFIDENCES.includes(Number(written))) return null;
  const confidence = Number(written);
  if ((moon !== undefined && !isSign(moon)) || (rising !== undefined && !isSign(rising))) return null;
  // A known rising sign takes a birth time and a place: the time settles the Moon, and the two read at 70.
  if (rising !== undefined && (moon === undefined || confidence !== TIMED_PLACE)) return null;
  return { sun, moon: moon ?? null, rising: rising ?? null, score: Number(score), paces: paces.split(',').map(Number), confidence, ref };
}

/**
 * The share page's own address for a query as it arrived: the share's keys,
 * each once, in their fixed order, or nothing when the query is not a share.
 * Every other key (a birth date, a place, a name, an app's tracking key) is
 * left out, and nothing is read from it, echoed or logged.
 */
export function yearbookCoverCleanQuery(params: URLSearchParams): string {
  const kept = new URLSearchParams();
  for (const key of YEARBOOK_COVER_SHARE_KEYS) {
    const values = params.getAll(key);
    if (values.length > 1) return '';
    if (values.length === 1) kept.set(key, values[0]);
  }
  const share = parseYearbookCoverShare(kept);
  return share ? yearbookCoverQuery(share, true) : '';
}

/** "Sun in Leo · Moon in Scorpio · Libra rising", as the cover prints it; empty without a settled Sun. */
export function yearbookCoverSignsLine(cover: Pick<YearbookCover, 'sun' | 'moon' | 'rising'>, locale: AlmanacLocale = 'en'): string {
  return almanacWords(locale).coverSigns({ sun: cover.sun, moon: cover.sun ? cover.moon : null, rising: cover.sun && cover.moon ? cover.rising : null });
}

/**
 * "Slow planets across 2027 · Reading confidence 70%": the card's basis, with
 * the reading's confidence label from the one rule, printed apart from the
 * score and the tier.
 */
export function yearbookCoverBasis(confidence: number, locale: AlmanacLocale = 'en'): string {
  const W = almanacWords(locale);
  // English prints the one rule's own label; every other language its approved label for the same number.
  return W.shareBasis(locale === 'en' ? readingConfidenceText(confidence) : W.confidence(confidence));
}

/** "My 2027 almanac: 6.6 of 10, a supportive year", the words shared with the link. */
export function yearbookCoverShareText(cover: Pick<YearbookCover, 'score'>, locale: AlmanacLocale = 'en'): string {
  const W = almanacWords(locale);
  const tier = scoreTier(cover.score);
  if (locale !== 'en') return W.shareText(W.decimal(cover.score.toFixed(1)), W.tierInline[tier.key]);
  return W.shareText(cover.score.toFixed(1), `${tier.label.charAt(0).toLowerCase()}${tier.label.slice(1)}`);
}
