/**
 * What the chart reader shows, worked out from a computed chart.
 * Pure: no ephemeris, no DOM, nothing stored. It adds no position of its own;
 * it says which symbols the chart settles, in which sign and place, in which
 * order they are read, and with which words (copy.ts).
 *
 * Certainty follows the rest of the result. Without a birth time there is no
 * Rising sign and no places, a symbol whose sign that day leaves open is left
 * out, and a Moon with one verified sign sits in the middle of it without a
 * degree (settled-signs.ts, moon-certainty.ts).
 */
import { readableAspects } from '../chart-reveal';
import { houseOf } from '../engine/houses';
import type { Chart } from '../engine/types';
import { moonCandidates, moonDegreeUnsettled } from '../moon-certainty';
import { normalizeLongitude, settledSignIndex, signIndexOf } from '../profile/settled-signs';
import { SIGNS, formatLongitude } from '../signs';
import {
  MANNERS, READINGS, cardLine, everyoneLine, labelFor, placeWord, signature, voice, type PlacedSymbol, type SymbolId,
} from './copy';

/** How the wheel divides into places: by sign, by its own cusps, or not at all. */
export type Places = 'whole' | 'placidus' | 'none';
/** Whose chart it is: the reader's, somebody else's, or a famous person's, whose cards speak of everyone with that sign (copy.ts). */
export type Subject = 'self' | 'other' | 'famous';

export interface ReadSymbol {
  id: SymbolId;
  /** Its place in the reading, from 0. */
  n: number;
  /** The question it answers: "Who you are". */
  label: string;
  /** 0 Aries to 11 Pisces. */
  sign: number;
  signName: string;
  hue: string;
  /** 1 to 12, or null when the chart has no places. */
  house: number | null;
  /** Where it is drawn; the middle of its sign when its degree is not settled. */
  lon: number;
  /** "15°01′", or null when only the sign is settled. */
  degree: string | null;
  where: string | null;
  how: string;
  /** What the card says, still carrying its marks (copy.ts). */
  line: string;
  /** The made-up sentence beside it in the test: the same symbol in another sign and place. */
  decoy: string;
}

export interface PlaceWord {
  house: number;
  word: string;
  /** Where its word and number stand, and how much of the circle it has. */
  mid: number;
  span: number;
}

export interface ChartWordsModel {
  subject: Subject;
  young: boolean;
  places: Places;
  /** The longitude at the wheel's left: the Ascendant, or 0° Aries. */
  left: number;
  symbols: readonly ReadSymbol[];
  placeWords: readonly PlaceWord[];
  /** Cusp longitudes, first to twelfth; empty without places. */
  cusps: readonly number[];
  aspects: readonly { a: number; b: number; easy: boolean }[];
  /** What only a birth time would add. */
  missing: readonly SymbolId[];
  /**
   * Planets other than the Moon left out because they were near a sign
   * boundary on the birth date (boundary.ts); the reader says so in one line.
   */
  boundaryOmitted: readonly SymbolId[];
  /** One line for the Sun, Moon and Rising signs, when the chart has all three. */
  signature: string | null;
}

const PLANETS: readonly PlacedSymbol[] = [
  'Sun', 'Moon', 'Venus', 'Mercury', 'Mars', 'Pluto', 'Jupiter', 'Uranus', 'Neptune', 'Saturn',
];
/** Read first, in the order the result lists them, then love; everything else follows the wheel round. */
const FIRST: readonly SymbolId[] = ['Sun', 'Moon', 'Rising', 'Venus'];
const mod = (value: number, by: number) => ((value % by) + by) % by;
/** The degree as the result prints it, without the sign's name. */
const degreeOf = (lon: number) => formatLongitude(lon).replace(/\s.*$/u, '');

interface Placed { id: SymbolId; sign: number; house: number | null; lon: number; degree: string | null }

function placed(chart: Chart, cusps: readonly number[]): { symbols: Placed[]; missing: SymbolId[] } {
  const symbols: Placed[] = [];
  const missing: SymbolId[] = [];
  const houseAt = (lon: number) => (cusps.length ? houseOf(lon, [...cusps]) : null);
  for (const id of PLANETS) {
    const body = chart.bodies.find((row) => row.body === id);
    if (!body) continue;
    if (id === 'Moon' && moonDegreeUnsettled(chart)) {
      const candidates = moonCandidates(chart);
      const sign = candidates.length === 1 ? SIGNS.findIndex((row) => row.slug === candidates[0]) : -1;
      if (sign < 0) missing.push(id);
      else symbols.push({ id, sign, house: null, lon: sign * 30 + 15, degree: null });
      continue;
    }
    const sign = settledSignIndex(id, body.lon, chart.input.timeKnown);
    if (sign === null) { missing.push(id); continue; }
    const lon = normalizeLongitude(body.lon);
    symbols.push({ id, sign, house: houseAt(lon), lon, degree: degreeOf(lon) });
  }
  if (chart.angles) {
    const lon = normalizeLongitude(chart.angles.asc);
    symbols.push({ id: 'Rising', sign: signIndexOf(lon), house: cusps.length ? 1 : null, lon, degree: degreeOf(lon) });
  } else missing.push('Rising');
  return { symbols, missing };
}

/**
 * The order the cards come in. After the first few, the next card is always
 * the next symbol round the wheel, so the wheel turns a little at a time and
 * always the same way.
 */
export function readingOrder<T extends { id: SymbolId; sign: number; lon: number }>(symbols: readonly T[]): T[] {
  const first = FIRST.flatMap((id) => symbols.filter((symbol) => symbol.id === id));
  const from = first.at(-1)?.sign ?? 0;
  const rest = symbols.filter((symbol) => !FIRST.includes(symbol.id))
    .sort((a, b) => mod(a.sign - from, 12) - mod(b.sign - from, 12) || a.lon - b.lon);
  return [...first, ...rest];
}

/** Another sign and another place for the same symbol, the same ones every time a chart is opened. */
function decoyFor(symbol: Placed, n: number): Pick<Placed, 'id' | 'sign' | 'house'> {
  const sign = mod(symbol.sign + [6, 4, 7, 5, 8][n % 5], 12);
  const house = symbol.house === null ? null : mod(symbol.house - 1 + [5, 8, 3, 7, 4][(n + 2) % 5], 12) + 1;
  return { id: symbol.id, sign, house };
}

export function chartWordsModel(
  chart: Chart,
  { subject = 'self', young = false }: { subject?: Subject; young?: boolean } = {},
): ChartWordsModel {
  const famous = subject === 'famous';
  if (famous && (young || chart.angles)) throw new Error('A famous person’s chart is an adult’s, by birth date alone');
  const person = subject === 'self' ? 'self' : 'other';
  const words = ({ id, sign, house }: Pick<Placed, 'id' | 'sign' | 'house'>) => (
    famous ? everyoneLine(id as PlacedSymbol, sign) : voice(cardLine(id, sign, house, young), person));
  const places: Places = chart.angles && chart.houses ? chart.houses.system : 'none';
  const cusps = places === 'none' ? [] : chart.houses!.cusps.map(normalizeLongitude);
  const { symbols: found, missing } = placed(chart, cusps);
  const symbols = readingOrder(found).map((symbol, n): ReadSymbol => ({
    ...symbol,
    n,
    label: famous ? READINGS[symbol.id as PlacedSymbol].everyone.label : voice(labelFor(symbol.id, young), person),
    signName: SIGNS[symbol.sign].name,
    hue: SIGNS[symbol.sign].hue,
    where: symbol.house === null ? null : voice(placeWord(symbol.house, young), person),
    how: MANNERS[symbol.sign],
    line: words(symbol),
    decoy: words(decoyFor(symbol, n)),
  }));
  const at = new Map(symbols.map((symbol) => [symbol.id as string, symbol]));
  const [sun, moon, rising] = (['Sun', 'Moon', 'Rising'] as const).map((id) => at.get(id));
  return {
    subject,
    young,
    places,
    left: chart.angles ? normalizeLongitude(chart.angles.asc) : 0,
    symbols,
    placeWords: cusps.map((start, index) => {
      const span = mod(cusps[(index + 1) % 12] - start, 360);
      return { house: index + 1, word: voice(placeWord(index + 1, young), person), mid: mod(start + span / 2, 360), span };
    }),
    cusps,
    aspects: readableAspects(chart).flatMap((aspect) => {
      const a = at.get(aspect.a);
      const b = at.get(aspect.b);
      return a && b && aspect.type !== 'conjunction' && aspect.orb < 6
        ? [{ a: a.lon, b: b.lon, easy: aspect.type === 'sextile' || aspect.type === 'trine' }]
        : [];
    }),
    missing,
    boundaryOmitted: missing.filter((id) => id !== 'Rising' && id !== 'Moon'),
    signature: sun && moon && rising
      ? signature(SIGNS.map((row) => row.name), sun.sign, moon.sign, rising.sign)
      : null,
  };
}
