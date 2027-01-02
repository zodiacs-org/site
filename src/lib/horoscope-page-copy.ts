import { ownPassageIndex } from './horoscope-dial';
import type { HoroscopePageSurface } from './horoscope-page-data';
import type { Modality } from './signs';

/** The plain word a sign's horoscope pages put after its modality: "Cardinal (starter)". */
export const MODALITY_GLOSS: Readonly<Record<Modality, string>> = {
  cardinal: 'starter',
  fixed: 'steady',
  mutable: 'adaptable',
};

/** The first sentence of a published passage, exactly as published. */
export function publishedSentence(text: string): string {
  const [first] = new Intl.Segmenter('en', { granularity: 'sentence' }).segment(text);
  return (first?.segment ?? '').trim();
}

/**
 * What a horoscope page sends when someone shares it: the sign, the date the
 * page itself shows, one sentence of the reading exactly as published, and
 * which reading the link opens. The link itself follows.
 *
 * On the daily page the sentence is the sign's own: the opening that names
 * the day's sky says the same words to all twelve signs.
 */
export function horoscopeShareText({ sign, surface, when, title, passages }: {
  /** "Aries" */
  sign: string;
  surface: HoroscopePageSurface;
  /** The page's own date line: "Saturday, January 2, 2027", "January 2027" or "2027". */
  when: string;
  /** The reading's title as the page names it: "weekly horoscope". */
  title: string;
  /** The reading's passages, in page order. */
  passages: readonly string[];
}): string {
  const own = surface === 'today' ? ownPassageIndex(passages, sign) : 0;
  const sentence = publishedSentence(passages[own] ?? '');
  // A sentence still in its source markup would not read as the page shows it.
  const quote = sentence && !/[*_[\]`<>#|]/u.test(sentence) ? `${sentence} ` : '';
  const link = surface === 'year' || surface === 'year2026'
    ? `Read the ${sign} ${title}`
    : `Read the latest ${sign} ${surface === 'today' ? 'horoscope' : title}`;
  return `${sign} · ${when}: ${quote}${link}:`;
}
