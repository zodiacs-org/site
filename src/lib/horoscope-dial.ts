import type { HoroscopeProgram, HoroscopeSign } from './horoscope-program';
import { SIGNS, signBySlug } from './signs';

/**
 * What the dial on /horoscopes/ says about a sign: the part of life the sign's
 * own passage of the day starts from, in everyday words, and that passage's
 * first sentence. Nothing here is written for the dial; it is the published
 * reading.
 */
export interface DialReading {
  /** "travel and big ideas", or null when the passage records no starting place. */
  topic: string | null;
  /** The passage's first sentence, without "Today,": the line above it has just said so. */
  line: string;
  /** Where the topic comes from, in one sentence. */
  why: string | null;
}

/** The twelve places a reading can start from, the way a person would say them. */
export const DIAL_TOPICS: Readonly<Record<number, string>> = {
  1: 'you',
  2: 'money',
  3: 'messages and errands',
  4: 'home and family',
  5: 'fun and creativity',
  6: 'work and routine',
  7: 'your relationships',
  8: 'trust and shared money',
  9: 'travel and big ideas',
  10: 'career',
  11: 'friends and plans',
  12: 'rest',
};

const NTH = ['', '', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth', 'eleventh', 'twelfth'];

function firstSentence(text: string): string {
  const [first] = new Intl.Segmenter('en', { granularity: 'sentence' }).segment(text);
  const bare = (first?.segment ?? text).trim().replace(/^(?:Today|First), /u, '');
  return bare.charAt(0).toUpperCase() + bare.slice(1);
}

/**
 * Which of a day's passages is the sign's own. A reading that opens with the
 * day's sky names the sign first and says the same words to all twelve; the
 * passage after it, the one the sign's page heads "Where to focus", starts
 * from the Moon's place counted from the sign. A reading without that opening
 * starts from the Moon's place itself.
 */
export function ownPassageIndex(texts: readonly string[], signName: string): number {
  return texts.length > 1 && texts[0]!.startsWith(`${signName}, `) ? 1 : 0;
}

export function dialReading(program: HoroscopeProgram, sign: HoroscopeSign): DialReading {
  const passages = program.signs.find((entry) => entry.sign === sign)?.readings.today.passages ?? [];
  const own = passages[ownPassageIndex(passages.map((passage) => passage.text), signBySlug(sign).name)];
  if (!own) throw new Error(`Horoscope program has no reading for ${sign}`);
  const line = firstSentence(own.text);
  const receipts = new Map(program.evidence.map((receipt) => [receipt.id, receipt]));
  const from = own.evidenceRefs
    .map((id) => receipts.get(id))
    .find((receipt) => receipt?.kind === 'solar-house');
  const topic = DIAL_TOPICS[from?.house ?? 0];
  if (!topic || !from?.body || !from.sign || !from.house) return { topic: null, line, why: null };
  const body = from.body === 'Moon' || from.body === 'Sun' ? `the ${from.body}` : from.body;
  const place = from.house === 1 ? 'your own sign' : `the ${NTH[from.house]} sign counting from yours`;
  return {
    topic,
    line,
    why: `Why ${topic}? Today’s focus starts from ${body} in ${signBySlug(from.sign as HoroscopeSign).name}, ${place}.`,
  };
}

/**
 * The dial before its script runs, so the first paint is already right: the
 * sign remembered on this device, which the page's head names on <html>, or
 * else the sign of the season. The dial's own rules place the discs and the
 * rolling word from `--at`.
 */
export function dialStartCss(season: HoroscopeSign): string {
  const open = (root: string, slug: string) => `:root${root} .horo-dial:not([data-live]) [data-sign="${slug}"]`;
  return [
    '@media screen{',
    `.horo-dial{--at:${SIGNS.findIndex((sign) => sign.slug === season)}}`,
    ...SIGNS.map((sign, index) => `:root[data-your-sign="${sign.slug}"] .horo-dial{--at:${index}}`),
    `${[open(':not([data-your-sign])', season), ...SIGNS.map((sign) => open(`[data-your-sign="${sign.slug}"]`, sign.slug))].join(',')}{visibility:visible}`,
    ...SIGNS.map((sign) => `:root[data-your-sign="${sign.slug}"] .horo-picker a[data-name="${sign.name}"]{border-color:var(--sign);color:var(--sign)}`),
    '}',
  ].join('');
}

/** The dial snaps to one sign every 64px. */
export const DIAL_STEP = 64;

/** A disc `offset` pixels from the middle: lower, smaller and fainter the further out it is. */
export function discAt(offset: number): { y: number; scale: number; opacity: number } {
  const away = Math.abs(offset);
  return {
    y: Math.min(31, 0.0042 * offset * offset),
    scale: 1.2 - Math.min(0.5, away / 330),
    opacity: 1 - Math.min(0.62, away / 300),
  };
}

/**
 * On a wide screen all twelve discs stand in one row and stay there. The one
 * in use stands up out of it, and the two on either side lean towards it.
 * `away` is the distance from it in discs. The dial's own rules say the same.
 */
export function rowAt(away: number): { y: number; scale: number; opacity: number } {
  const near = Math.max(0, 1 - Math.abs(away) / 2.2);
  const part = near * near * (3 - 2 * near);
  return { y: -15 * part, scale: 1 + 0.52 * part, opacity: 0.84 + 0.16 * part };
}

/**
 * How much of painting `index` shows with the dial at `at`, in signs. The one
 * underneath stays whole while the next comes up over it, so the picture never
 * dips to black between two signs.
 */
export function paintingAt(index: number, at: number): number {
  const under = Math.floor(at);
  const past = at - under;
  if (index === under) return 1;
  return index === under + 1 ? past * past * (3 - 2 * past) : 0;
}
