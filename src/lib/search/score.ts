/**
 * Search ranking over /search-index.json entries — pure functions, no DOM.
 * Kept apart from the dialog so the ranking is unit-testable and the
 * dialog module stays presentational.
 */
export interface SearchEntry {
  path: string;
  title: string;
  description: string;
  kind: string;
  keywords?: string[];
}

/** Mild preference for destinations over reference when scores tie. */
const KIND_BOOST: Record<string, number> = {
  tool: 1.5,
  sign: 1.5,
  learn: 1,
  term: 1,
  pairing: 0.5,
  horoscope: 0.5,
  page: 0,
  astrofolio: 1,
  terminal: 1,
  registry: 1,
};

const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const wordBoundary = (haystack: string, needle: string) =>
  new RegExp(`(?:^|[^a-z0-9])${escapeRegExp(needle)}`).test(haystack);

/** Where `word` stands as a whole word: 'start', 'inside', or null. */
const wholeWord = (haystack: string, word: string): 'start' | 'inside' | null => {
  const found = new RegExp(`(^|[^a-z0-9])${escapeRegExp(word)}(?![a-z0-9])`).exec(haystack);
  if (!found) return null;
  return found.index === 0 && found[1] === '' ? 'start' : 'inside';
};

// Curated singulars cover the demonstrated search variants without stemming
// proper names such as Pisces or Uranus. Both search interfaces use this path.
const QUERY_SINGULARS = new Map([
  ['charts', 'chart'],
  ['trines', 'trine'],
  ['eclipses', 'eclipse'],
]);

/**
 * Words that carry a question rather than its subject: "what does rising
 * mean", "am i compatible". They are dropped while another word is left to
 * search for; a query made of them alone, or leaving less than two
 * characters, is searched as typed. A dropped word still counts for a title
 * that holds it ("sun in aries", "the first house"), but no longer decides
 * whether a page matches.
 */
export const QUERY_STOP_WORDS: ReadonlySet<string> = new Set([
  'what', 'does', 'mean', 'is', 'my', 'am', 'i', 'are', 'we', 'how', 'do', 'to',
  'a', 'the', 'for', 'about', 'with', 'of', 'in', 'can', 'tell', 'me',
]);

/** A question mark or comma typed against a word is not part of it; a word of punctuation alone stays. */
const trimPunctuation = (token: string) => token.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '') || token;

/** The typed words, lowercased, with the curated singulars, stop words kept. */
function queryWords(query: string): string[] {
  return query.trim().toLowerCase().split(/\s+/).filter(Boolean).map((token) => {
    const word = trimPunctuation(token);
    return QUERY_SINGULARS.get(word) ?? word;
  });
}

export function normalizeSearchQuery(query: string): string {
  const words = queryWords(query);
  const meaningful = words.filter((word) => !QUERY_STOP_WORDS.has(word)).join(' ');
  return meaningful.length >= 2 ? meaningful : words.join(' ');
}

/**
 * A few plain questions newcomers type, each sent to the pages that answer
 * it. An intent applies only when every word left after the stop words
 * belongs to it, so a narrower search ("leo rising", "love horoscope") keeps
 * its own ranking. Paths are real index entries, shown first in this order
 * when the index holds them; the usual ranking follows.
 */
export interface SearchIntent {
  /** Every one of these words must be typed. */
  all?: readonly string[];
  /** At least one of these words must be typed. */
  any?: readonly string[];
  /** Other words the query may hold without leaving the intent. */
  also?: readonly string[];
  first: readonly string[];
}

const INTENT_SIGNS = [
  'aries', 'taurus', 'gemini', 'cancer', 'leo', 'virgo',
  'libra', 'scorpio', 'sagittarius', 'capricorn', 'aquarius', 'pisces',
] as const;

export const SEARCH_INTENTS: readonly SearchIntent[] = [
  {
    // "what does rising mean", "rising sign", "what is my rising"
    any: ['rising'],
    also: ['sign', 'signs', 'meaning'],
    first: ['/rising-sign/', '/learn/glossary/#rising-sign'],
  },
  {
    // "love", "relationship", "am i compatible", "are we compatible"
    any: ['love', 'relationship', 'relationships', 'compatible'],
    also: ['compatibility'],
    first: ['/compatibility/', ...INTENT_SIGNS.map((sign) => `/horoscopes/${sign}/love/`)],
  },
  {
    // "birth time", "no birth time", "don't know my birth time": the birth
    // chart page's "No birth time?" section, then the no-time chart term
    all: ['birth', 'time'],
    also: ['no', 'not', 'unknown', 'without', 'missing', 'exact', 'need', 'matter', 'if', 'know', "don't", 'don’t', 'dont'],
    first: ['/birth-chart/', '/learn/glossary/#no-time-chart'],
  },
  {
    // "life path", "what is my life path number": the calculator, then the
    // meaning pages ("life path 7" keeps its own page first)
    all: ['life', 'path'],
    also: ['number', 'numbers', 'numerology', 'calculator', 'meaning'],
    first: ['/numerology/'],
  },
];

/** The paths a query's intent puts first, or none. Takes normalized tokens. */
export function intentPaths(tokens: readonly string[]): readonly string[] {
  for (const intent of SEARCH_INTENTS) {
    const known = new Set([...(intent.all ?? []), ...(intent.any ?? []), ...(intent.also ?? [])]);
    if (!tokens.every((token) => known.has(token))) continue;
    if (intent.all && !intent.all.every((word) => tokens.includes(word))) continue;
    if (intent.any && !intent.any.some((word) => tokens.includes(word))) continue;
    return intent.first;
  }
  return [];
}

/**
 * The developer guides rank below consumer pages unless the query names
 * something only a developer looks for. The penalty is less than one title
 * word, so a consumer page that matches as well comes first while a guide
 * whose title matches better still leads, and no guide drops out.
 */
const DEVELOPER_PATH = /^\/developers\//;
const DEVELOPER_WORDS = new Set([
  'api', 'apis', 'developer', 'developers', 'sdk', 'mcp', 'npm', 'engine',
  'code', 'json', 'http', 'typescript', 'javascript', 'python', 'library',
]);
const DEVELOPER_PENALTY = 2;
const DEVELOPER_FLOOR = 0.1;

/**
 * Score one entry against pre-lowercased query tokens. 0 = not a match.
 * Every token must hit the title or the description; titles dominate.
 * `dropped` are the stop words normalizeSearchQuery() left out: each adds
 * to a title that holds it as a whole word and is never required.
 */
export function scoreEntry(entry: SearchEntry, tokens: string[], dropped: readonly string[] = []): number {
  const title = entry.title.toLowerCase();
  const description = entry.description.toLowerCase();
  const keywords = entry.keywords?.join(' ').toLowerCase() ?? '';
  const path = entry.path.toLowerCase();
  let score = 0;
  for (const token of tokens) {
    if (title === token) score += 8;
    else if (title.startsWith(token)) score += 5;
    else if (wordBoundary(title, token)) score += 3;
    else if (title.includes(token)) score += 2;
    else if (wordBoundary(description, token)) score += 1;
    else if (description.includes(token)) score += 0.5;
    else if (wordBoundary(keywords, token)) score += 0.25;
    else return 0;
    // Once the copy has established relevance, prefer the route whose slug
    // names the requested concept over pages that merely mention it.
    if (wordBoundary(path, token)) score += 0.5;
  }
  for (const word of dropped) {
    const at = wholeWord(title, word);
    if (!at) continue;
    score += at === 'start' ? 5 : 3;
    if (wholeWord(path, word)) score += 0.5;
  }
  score += KIND_BOOST[entry.kind] ?? 0;
  if (DEVELOPER_PATH.test(path) && !tokens.some((token) => DEVELOPER_WORDS.has(token))) {
    score = Math.max(score - DEVELOPER_PENALTY, DEVELOPER_FLOOR);
  }
  return score;
}

/** Rank the index for a query; empty below two characters. */
export function searchIndex(entries: SearchEntry[], query: string, limit = 10): SearchEntry[] {
  const trimmed = normalizeSearchQuery(query);
  if (trimmed.length < 2) return [];
  const tokens = trimmed.split(/\s+/).filter(Boolean);
  if (!tokens.length) return [];
  const kept = new Set(tokens);
  const dropped = queryWords(query).filter((word) => !kept.has(word));
  const byPath = new Map(entries.map((entry) => [entry.path, entry]));
  const first = intentPaths(tokens)
    .map((path) => byPath.get(path))
    .filter((entry): entry is SearchEntry => entry !== undefined);
  const shownFirst = new Set(first.map((entry) => entry.path));
  const ranked = entries
    .filter((entry) => !shownFirst.has(entry.path))
    .map((entry) => ({ entry, score: scoreEntry(entry, tokens, dropped) }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score
      || a.entry.path.length - b.entry.path.length
      || a.entry.path.localeCompare(b.entry.path))
    .map((x) => x.entry);
  return [...first, ...ranked].slice(0, limit);
}
