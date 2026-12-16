/**
 * Today on a phone: what differs from the edition before (ZOD-473).
 *
 * Two dated editions are compared while the page is built: the sky each one
 * records for noon UTC, and the three passages each one prints for a sign.
 * Nothing here knows whether anyone read the earlier edition. Every sentence
 * names dates and never a visit, so none can say that a reader missed a day,
 * and none calls a part "new". That word belongs to one label, `jump.label`,
 * which the page shows only while the edition is the current one and this
 * browser's own record says it last opened Today on the earlier edition's
 * date (src/lib/today/cards.mjs reads that record and writes nothing).
 *
 * Pure functions with no imports: the page calls them while it is built and
 * the tests call the same ones.
 */

/** What an edition records for noon UTC on its date. */
export interface EditionSky {
  /** The edition's UTC date, YYYY-MM-DD. */
  date: string;
  /** The Moon's lit fraction, 0 to 1, as the edition publishes it (three decimals). */
  illumination: number;
  /** Each body's sign and direction. */
  bodies: ReadonlyArray<{ body: string; sign: string; retrograde: boolean }>;
}

export interface MeasuredChange {
  /** One row for each edition, the earlier first: its date and where the Moon stood. */
  rows: Array<{ date: string; label: string; fact: string }>;
  /** A planet that changed sign or direction between the two noons, one sentence each. */
  moves: string[];
}

export interface ReadingChange {
  /** One flag for each part: its words differ from the edition before. */
  changed: boolean[];
  /** The first part that differs, counted from 1, or null when every part reads the same. */
  firstChanged: number | null;
  /** Which parts differ and which read the same, in one or two sentences. */
  line: string;
  /**
   * The jump, only when the first part reads the same and a later one
   * differs: a reader is already on anything that changed in part 1.
   * `label` is the returning reader's ("New in part 3"); `plain` says the
   * same without the word ("Go to part 3").
   */
  jump: { part: number; label: string; plain: string } | null;
}

export interface WhatChanged {
  /** The earlier edition's date, YYYY-MM-DD. */
  priorDate: string;
  /** "Since Dec 12", for the edition while it is the current one. */
  since: string;
  /** "Dec 12 to Dec 13", for the edition shown after its day. */
  span: string;
  /** "December 12" */
  priorLabel: string;
  measured: MeasuredChange;
  /** Null when the earlier edition's passages are not at hand: the dates' sky is compared alone. */
  reading: ReadingChange | null;
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAY_KEY = /^\d{4}-\d{2}-\d{2}$/u;
const DAY_MS = 86_400_000;
const PART_COUNT_WORDS = ['', 'one', 'two', 'three', 'four', 'five'];

const cap = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);

/** The UTC date before `date` (YYYY-MM-DD), or null when it is not a date. */
export function priorEditionDate(date: string): string | null {
  if (!DAY_KEY.test(date)) return null;
  const at = Date.parse(`${date}T00:00:00.000Z`);
  if (!Number.isFinite(at) || new Date(at).toISOString().slice(0, 10) !== date) return null;
  return new Date(at - DAY_MS).toISOString().slice(0, 10);
}

/** "December 12", from YYYY-MM-DD. */
export function longDay(date: string): string {
  return `${MONTHS[Number(date.slice(5, 7)) - 1]} ${Number(date.slice(8, 10))}`;
}

/** "Dec 12", from YYYY-MM-DD. */
export function shortDay(date: string): string {
  return `${MONTHS[Number(date.slice(5, 7)) - 1].slice(0, 3)} ${Number(date.slice(8, 10))}`;
}

/** "Dec 12 to 13", or "Nov 30 to Dec 1" across a month's end. */
export function daySpan(from: string, to: string): string {
  const end = from.slice(0, 7) === to.slice(0, 7) ? String(Number(to.slice(8, 10))) : shortDay(to);
  return `${shortDay(from)} to ${end}`;
}

/**
 * The Moon's lit fraction from the two lights' ecliptic longitudes, to the
 * three decimals an edition publishes (scripts/daily-snapshot-lib.mjs): half
 * of one less the cosine of the angle between them.
 */
export function litFraction(sunLon: number, moonLon: number): number {
  const lit = (1 - Math.cos(((moonLon - sunLon) * Math.PI) / 180)) / 2;
  return Math.round(lit * 1000) / 1000;
}

/** A lit fraction as the page prints it here: one decimal, "10.3%". */
export function litPercent(illumination: number): string {
  const bounded = Math.min(1, Math.max(0, Number.isFinite(illumination) ? illumination : 0));
  return `${(Math.round(bounded * 1000) / 10).toFixed(1)}%`;
}

const named = (body: string) => (body === 'Sun' || body === 'Moon' ? `The ${body}` : body);

function listWords(items: string[]): string {
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`;
}

/**
 * The sky's change between two editions' noons: the Moon's lit share and
 * sign, and any other body that changed sign or direction. Every value is a
 * position calculated for noon UTC on a named date.
 */
export function measuredChange(prior: EditionSky, current: EditionSky): MeasuredChange {
  const from = litPercent(prior.illumination);
  const to = litPercent(current.illumination);
  const signOf = (sky: EditionSky, body: string) => sky.bodies.find((entry) => entry.body === body)?.sign ?? null;
  const moonRow = (sky: EditionSky, lit: string) => {
    const sign = signOf(sky, 'Moon');
    return {
      date: sky.date,
      label: shortDay(sky.date),
      fact: sign ? `Moon ${lit} lit, in ${cap(sign)}` : `Moon ${lit} lit`,
    };
  };
  const moves: string[] = [];
  for (const body of current.bodies) {
    if (body.body === 'Moon') continue;
    const before = prior.bodies.find((entry) => entry.body === body.body);
    if (!before) continue;
    if (before.sign !== body.sign) moves.push(`${named(body.body)} moved from ${cap(before.sign)} into ${cap(body.sign)}.`);
    if (before.retrograde !== body.retrograde) moves.push(`${named(body.body)} turned ${body.retrograde ? 'retrograde' : 'direct'}.`);
  }
  return { rows: [moonRow(prior, from), moonRow(current, to)], moves };
}

const partList = (parts: number[]) => `${parts.length === 1 ? 'Part' : 'Parts'} ${listWords(parts.map(String))}`;

/**
 * Which of a reading's parts differ from the edition before. The words are
 * compared whole, part by part; a part that the earlier edition lacks counts
 * as differing. Null when there is nothing to compare with.
 */
export function readingChange(
  priorPassages: readonly string[] | null | undefined,
  current: ReadonlyArray<{ body: string }>,
  priorDate: string,
): ReadingChange | null {
  if (!Array.isArray(priorPassages) || priorPassages.length === 0 || current.length === 0) return null;
  const trimmed = (text: unknown) => String(text ?? '').trim();
  const changed = current.map((section, index) => trimmed(section.body) !== trimmed(priorPassages[index]));
  const differing = changed.flatMap((flag, index) => (flag ? [index + 1] : []));
  const same = changed.flatMap((flag, index) => (flag ? [] : [index + 1]));
  const on = longDay(priorDate);
  const all = PART_COUNT_WORDS[current.length] ?? String(current.length);
  const line = differing.length === 0
    ? `All ${all} parts read as they did on ${on}.`
    : same.length === 0
      ? `All ${all} parts changed.`
      : `${partList(differing)} changed. ${partList(same)} ${same.length === 1 ? 'reads' : 'read'} as ${same.length === 1 ? 'it' : 'they'} did on ${on}.`;
  const firstChanged = differing[0] ?? null;
  return {
    changed,
    firstChanged,
    line,
    jump: firstChanged !== null && firstChanged > 1
      ? {
        part: firstChanged,
        label: `New in ${differing.length === 1 ? 'part' : 'parts'} ${listWords(differing.map(String))}`,
        plain: `Go to part ${firstChanged}`,
      }
      : null,
  };
}

/**
 * One sign's comparison with the edition before, or null when the two
 * editions are not a day apart (there is then no "edition before" to name).
 */
export function whatChanged(input: {
  prior: EditionSky;
  current: EditionSky;
  priorPassages: readonly string[] | null | undefined;
  sections: ReadonlyArray<{ body: string }>;
}): WhatChanged | null {
  const { prior, current, priorPassages, sections } = input;
  if (priorEditionDate(current.date) !== prior.date) return null;
  return {
    priorDate: prior.date,
    since: `Since ${shortDay(prior.date)}`,
    span: daySpan(prior.date, current.date),
    priorLabel: longDay(prior.date),
    measured: measuredChange(prior, current),
    reading: readingChange(priorPassages, sections, prior.date),
  };
}
