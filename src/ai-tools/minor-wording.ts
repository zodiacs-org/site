import { softenMinor } from './features/reading-guards.js';

/**
 * Phrases the shared softenMinor pass leaves in place that still read as adult for someone 13 to 17. Each pattern
 * matches the site's wording before and after softenMinor ("romance" becomes "play", "intimacy" becomes "trust"),
 * so the pass gives the same words on raw text and on text a site module has already softened.
 */
const EXTRA_MINOR_PHRASES: readonly [RegExp, string][] = [
  [/\bappetite for more\b/giu, 'hunger to grow'],
  // The hosted transit lines' own words for natal Jupiter (../transit-words.ts), said the same way under 18.
  [/\bsense of growth and reach\b/giu, 'hunger to grow'],
  [/\bwarmth and appetite\b/giu, 'warmth and creative spark'],
  [/\bheat and urgency\b/giu, 'energy and urgency'],
  [/\bcreativity, (?:romance|play), children, and enjoyment\b/giu, 'creativity, play, and what you enjoy for its own sake'],
  [/\bpleasure, (?:romance|play), children, and what you make for its own sake\b/giu, 'pleasure, play, hobbies, and what you make for its own sake'],
  [/\bpartnership, the people you meet as equals\b/giu, 'close friendships, teamwork, and the people you meet one to one'],
  [/\bpartners and one-to-one relationships\b/giu, 'close friends and one-to-one connections'],
  [/\bshared finances, debts, (?:intimacy|trust), and trust\b/giu, 'shared finances, debts, and trust'],
  [/\brelationships, money and what you find beautiful\b/giu, 'friendships, money and what you find beautiful'],
  [/\bto look again at old ties\b/giu, 'to look again at old friendships'],
  [/\bfifth, seventh and eighth solar houses \((?:romance|play), partners and (?:intimacy|trust)\)/giu, 'fifth, seventh and eighth solar houses (creativity, friendships and trust)'],
  [/\bwhich makes partners both the spark and the sparring ring\b/giu, 'which makes close friends both the spark and the sparring ring'],
  [/\bcommitments to partners\b/giu, 'commitments to friends and teammates'],
  [/\bA partnership year\. One relationship, personal or professional, becomes the plot\./gu, 'A year of close ties. One friendship or working tie becomes the plot.'],
  [/\byour values and relationships\b/giu, 'your values and friendships'],
];

/**
 * softenMinor writes these words in place of adult ones, and where the original already had one of them nearby
 * ("intimacy, and trust", "romance, play, or") the result doubles it. Only these words are folded, so phrases such as
 * "more and more" are never touched.
 */
const SOFT_WORD = '(play|trust|personal|interest|close|private|pull)';
const DOUBLED: readonly [RegExp, string][] = [
  // "debts, trust, and trust" reads "debts, and trust".
  [new RegExp(`\\b([\\p{L}]+), ${SOFT_WORD}, and \\2\\b`, 'giu'), '$1, and $2'],
  // "play, play, or creative work" and "trust, trust and shared" read "play or creative work", "trust and shared".
  [new RegExp(`\\b${SOFT_WORD}, \\1,? (and|or) `, 'giu'), '$1 $2 '],
  // "creativity, play and play" reads "creativity and play".
  [new RegExp(`, ${SOFT_WORD} and \\1\\b`, 'giu'), ' and $1'],
  // "play, play, children", "personal, personal)" and "play and play," read with the word once.
  [new RegExp(`\\b${SOFT_WORD}(?:,| and) \\1\\b`, 'giu'), '$1'],
];

/** Keeps a capital where the matched phrase had one. */
function matchCase(match: string, replacement: string): string {
  return match[0] === match[0].toUpperCase() && match[0] !== match[0].toLowerCase()
    ? replacement[0].toUpperCase() + replacement.slice(1)
    : replacement;
}

/**
 * Under-18 softening for the hosted answers: the extra phrases above, then the shared softenMinor pass. Safe to run
 * on text that softenMinor has already seen, and running it twice gives the same text as running it once.
 */
export function softenMinorServer(text: string): string {
  const expanded = EXTRA_MINOR_PHRASES.reduce(
    (out, [pattern, replacement]) => out.replace(pattern, (match) => matchCase(match, replacement)),
    text,
  );
  return DOUBLED.reduce((out, [pattern, replacement]) => out.replace(pattern, replacement), softenMinor(expanded));
}
