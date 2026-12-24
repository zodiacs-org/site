/**
 * The good day finder's sentences, in the almanac's other languages (ZOD-537).
 *
 * The finder (src/lib/good-days/find.ts and personal.ts) writes each focus
 * day's and reset day's reason, each period line and each note in English,
 * from a small, fixed set of sentence shapes. The almanac's English edition
 * prints them as written. Every other edition reads each sentence back into
 * its parts here (which Moon, which sign, which clock time) and says it again
 * in its own language, from that language's own templates
 * (./copy-{es,pt,fr,it,de}.ts), so nothing is translated word by word.
 *
 * ENGLISH_DAYS writes the finder's own English again from the parts. The
 * tests run every sentence the finder gives across the year through
 * parse-then-English and hold the result equal to the original, so a
 * sentence the finder gains or changes fails a test before it can reach a
 * page in the wrong language. A sentence this module cannot read is never
 * shown in English on another language's page: a day's reason falls back to
 * that language's one plain line, and a period line or note is left out.
 *
 * Only the "launch" goal's shapes are read, the one the almanac asks for
 * (./compute.ts). Engine-free, storage-free and pure.
 */

/** A clock time on the day read, or with its own day named: "14:10", "Mon 11 Jan, 22:05". */
export interface DayClock {
  /** "14:10", on a 24 hour clock. */
  time: string;
  /** The day it falls on when that is not the day being read. */
  day: { weekday: number; date: number; month: number } | null;
}

/** The Moon's signs through a day, each but the last with the time it leaves. */
export type MoonCourse = { sign: string; until: DayClock | null }[];

export type DayAspect = 'conjunction' | 'sextile' | 'square' | 'trine' | 'opposition';

export interface DayEclipse {
  kind: string;
  type: 'solar' | 'lunar';
  sign: string;
}

/** When the Moon holds the sign a personal line names, on a day it changes sign. */
export interface MoonWhen {
  sign: string;
  from: DayClock | null;
  until: DayClock | null;
}

/** A support, as a clause of a focus day's reason. */
export type DayClause =
  | { kind: 'waxing'; lit: number }
  | { kind: 'moon-in'; course: MoonCourse }
  | { kind: 'direct'; planet: string }
  | { kind: 'moon-aspect'; aspect: DayAspect; body: string; at: DayClock }
  | { kind: 'in-step'; moon: MoonWhen | null; sun: string }
  | { kind: 'natal'; planet: string; aspect: DayAspect; point: string };

/** A caution, as a sentence of its own. */
export type DayCaution =
  | { kind: 'dark' }
  | { kind: 'waning'; lit: number }
  | { kind: 'moon-signs'; course: MoonCourse; rated: { sign: string; good: boolean }[]; tail: boolean }
  | { kind: 'eclipse-today'; eclipse: DayEclipse }
  | { kind: 'eclipse-near'; eclipse: DayEclipse; gap: number; away: boolean }
  | { kind: 'station'; planet: string; turns: 'retrograde' | 'direct' }
  | { kind: 'retrograde'; planet: RetrogradePlanet }
  | { kind: 'void-most'; from: DayClock; to: DayClock }
  | { kind: 'void-part'; from: DayClock; to: DayClock }
  | { kind: 'moon-hard'; aspect: DayAspect; body: string; at: DayClock }
  | { kind: 'out-of-step'; moon: MoonWhen; sun: string }
  | { kind: 'natal-pressure'; planet: string; aspect: DayAspect; point: string; exact: string | null }
  | { kind: 'nothing' };

export type RetrogradePlanet = 'Mercury' | 'Venus' | 'Mars';

/** A focus day's reason: up to two supports, then the caution that holds the day back, if one does. */
export interface FocusReason {
  supports: DayClause[];
  but: DayCaution | null;
}

export type DayPeriod =
  | { kind: 'retrograde'; planet: RetrogradePlanet; from: string; before: boolean; to: string; after: boolean }
  | { kind: 'eclipse'; eclipse: DayEclipse; date: string };

export const DAY_MESSAGE_KEYS = ['no-time', 'sun-changed', 'untimed-dropped', 'none-clear', 'all-avoid', 'others-avoid', 'utc'] as const;
export type DayMessageKey = (typeof DAY_MESSAGE_KEYS)[number];

/** One language's way of saying each of the finder's sentences. */
export interface DayTemplates {
  /** A focus day with no support either way. */
  quietest: string;
  /** One or two supports as a sentence, with its capital and full stop. */
  supports: (clauses: readonly string[]) => string;
  /** A caution carried on after the supports: "But the Moon is void of course ...". */
  but: (caution: string) => string;
  waxing: (lit: number) => string;
  moonIn: (course: MoonCourse) => string;
  direct: (planet: string) => string;
  moonAspect: (aspect: DayAspect, body: string, at: DayClock) => string;
  inStep: (moon: MoonWhen | null, sun: string) => string;
  natal: (planet: string, aspect: DayAspect, point: string) => string;
  dark: string;
  waning: (lit: number) => string;
  moonSigns: (course: MoonCourse, rated: readonly { sign: string; good: boolean }[], tail: boolean) => string;
  eclipseToday: (eclipse: DayEclipse) => string;
  eclipseNear: (eclipse: DayEclipse, gap: number, away: boolean) => string;
  station: (planet: string, turns: 'retrograde' | 'direct') => string;
  retrograde: Record<RetrogradePlanet, string>;
  voidMost: (from: DayClock, to: DayClock) => string;
  voidPart: (from: DayClock, to: DayClock) => string;
  moonHard: (aspect: DayAspect, body: string, at: DayClock) => string;
  outOfStep: (moon: MoonWhen, sun: string) => string;
  natalPressure: (planet: string, aspect: DayAspect, point: string, exact: string | null) => string;
  /** A reset day with no caution of its own. */
  nothing: string;
  /** A retrograde's span inside the month; the planet's own line follows it. */
  retrogradePeriod: (planet: RetrogradePlanet, from: string, before: boolean, to: string, after: boolean) => string;
  eclipsePeriod: (eclipse: DayEclipse, date: string) => string;
  messages: Record<DayMessageKey, string>;
  /** Said for a reason this module cannot read, so no other language's page shows the finder's English. */
  fallback: { focus: string; reset: string };
}

const SIGNS = ['Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo', 'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces'];
const SLUG: Readonly<Record<string, string>> = Object.fromEntries(SIGNS.map((name) => [name, name.toLowerCase()]));
const NAME: Readonly<Record<string, string>> = Object.fromEntries(SIGNS.map((name) => [name.toLowerCase(), name]));
const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const VERB: Readonly<Record<DayAspect, string>> = { conjunction: 'meets', sextile: 'sextiles', square: 'squares', trine: 'trines', opposition: 'opposes' };
const ASPECT: Readonly<Record<string, DayAspect>> = Object.fromEntries(Object.entries(VERB).map(([aspect, verb]) => [verb, aspect as DayAspect]));

const SIGN = `(${SIGNS.join('|')})`;
const CLOCK = String.raw`(?:(?:${WEEKDAYS.join('|')}) \d{1,2} (?:${MONTHS_SHORT.join('|')}), )?\d{2}:\d{2}`;
const VERBS = `(${Object.values(VERB).join('|')})`;
const WHY_GOOD = 'a sign tradition reads as bold and lasting for a start';
const WHY_POOR = 'a sign tradition sets aside for a launch';

const cap = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
/** As the finder lowers a sentence carried on after "But": a leading "The", "A" or "An" only. */
const lowerFirst = (text: string) => (/^(?:The|An?) /u.test(text) ? text.charAt(0).toLowerCase() + text.slice(1) : text);
const raiseFirst = (text: string) => (/^(?:the|an?) /u.test(text) ? cap(text) : text);

function parseClock(text: string): DayClock | null {
  const match = new RegExp(String.raw`^(?:(${WEEKDAYS.join('|')}) (\d{1,2}) (${MONTHS_SHORT.join('|')}), )?(\d{2}:\d{2})$`, 'u').exec(text);
  if (!match) return null;
  return {
    time: match[4],
    day: match[1] ? { weekday: WEEKDAYS.indexOf(match[1]), date: Number(match[2]), month: MONTHS_SHORT.indexOf(match[3]) } : null,
  };
}

function parseCourse(text: string): MoonCourse | null {
  const parts = text.split(', then in ');
  const course: MoonCourse = [];
  for (const [index, part] of parts.entries()) {
    const match = new RegExp(`^${SIGN}(?: until (${CLOCK}))?$`, 'u').exec(part);
    if (!match) return null;
    const until = match[2] ? parseClock(match[2]) : null;
    // Every sign but the last says when the Moon leaves it; the last never does.
    if ((index < parts.length - 1) !== (until !== null)) return null;
    course.push({ sign: SLUG[match[1]], until });
  }
  return course.length ? course : null;
}

/** "the Moon in Leo from 12:18," and its kin: the sign, and when the Moon holds it. */
function parseWhen(sign: string, from: string | undefined, until: string | undefined): MoonWhen {
  return { sign: SLUG[sign], from: from ? parseClock(from) : null, until: until ? parseClock(until) : null };
}

export function parseDayClause(text: string): DayClause | null {
  const clause = /^(?:The|An?) /u.test(text) ? text.charAt(0).toLowerCase() + text.slice(1) : text;
  let match = /^a waxing Moon \((\d+)% lit\)$/u.exec(clause);
  if (match) return { kind: 'waxing', lit: Number(match[1]) };
  match = new RegExp(`^the Moon(?: in ${SIGN}(?: from (${CLOCK}))?(?: until (${CLOCK}))?,)? in step with your ${SIGN} Sun$`, 'u').exec(clause);
  if (match) {
    if (match[1] && !match[2] && !match[3]) return null;
    return { kind: 'in-step', moon: match[1] ? parseWhen(match[1], match[2], match[3]) : null, sun: SLUG[match[4]] };
  }
  match = new RegExp(`^the Moon ${VERBS} (the Sun|Mercury|Venus|Jupiter|Mars|Saturn) at (${CLOCK})$`, 'u').exec(clause);
  if (match) return { kind: 'moon-aspect', aspect: ASPECT[match[1]], body: match[2] === 'the Sun' ? 'Sun' : match[2], at: parseClock(match[3])! };
  match = /^the Moon in (.+)$/u.exec(clause);
  if (match) {
    const course = parseCourse(match[1]);
    return course ? { kind: 'moon-in', course } : null;
  }
  match = /^(Mercury|Venus|Mars) direct$/u.exec(clause);
  if (match) return { kind: 'direct', planet: match[1] };
  match = new RegExp(`^(Venus|Jupiter|Mars|Saturn) ${VERBS} your natal (Sun|Venus|Moon)$`, 'u').exec(clause);
  if (match) return { kind: 'natal', planet: match[1], aspect: ASPECT[match[2]], point: match[3] };
  return null;
}

function parseEclipse(article: string, kind: string, type: string, sign: string): DayEclipse | null {
  // The finder writes "an" before an annular eclipse and "a" before every other kind.
  if ((article.toLowerCase() === 'an') !== (kind === 'annular')) return null;
  return { kind, type: type as 'solar' | 'lunar', sign: SLUG[sign] };
}

function parseMoonSigns(body: string): DayCaution | null {
  const why = (text: string) => (text === WHY_GOOD ? true : text === WHY_POOR ? false : null);
  const listAt = body.indexOf(': ');
  if (listAt !== -1) {
    const course = parseCourse(body.slice(0, listAt));
    if (!course || course.length < 2) return null;
    const rated: { sign: string; good: boolean }[] = [];
    for (const part of body.slice(listAt + 2).split(', and ')) {
      const match = new RegExp(`^${SIGN} is (.+)$`, 'u').exec(part);
      const good = match ? why(match[2]) : null;
      if (!match || good === null) return null;
      rated.push({ sign: SLUG[match[1]], good });
    }
    return rated.length ? { kind: 'moon-signs', course, rated, tail: false } : null;
  }
  for (const [text, good] of [[WHY_POOR, false], [WHY_GOOD, true]] as const) {
    if (!body.endsWith(`, ${text}`)) continue;
    const course = parseCourse(body.slice(0, -text.length - 2));
    if (!course) return null;
    return { kind: 'moon-signs', course, rated: [{ sign: course.at(-1)!.sign, good }], tail: true };
  }
  return null;
}

export function parseDayCaution(text: string): DayCaution | null {
  if (text === ENGLISH_DAYS.dark) return { kind: 'dark' };
  if (text === ENGLISH_DAYS.nothing) return { kind: 'nothing' };
  for (const planet of ['Mercury', 'Venus', 'Mars'] as const) if (text === ENGLISH_DAYS.retrograde[planet]) return { kind: 'retrograde', planet };
  let match = /^The Moon is waning \((\d+)% lit\): tradition saves it for finishing rather than starting\.$/u.exec(text);
  if (match) return { kind: 'waning', lit: Number(match[1]) };
  match = new RegExp(`^(An?) ([a-z]+) (solar|lunar) eclipse in ${SIGN} falls today: tradition keeps important beginnings away from eclipses\\.$`, 'u').exec(text);
  if (match) {
    const eclipse = parseEclipse(match[1], match[2], match[3], match[4]);
    return eclipse ? { kind: 'eclipse-today', eclipse } : null;
  }
  match = new RegExp(`^(An?) ([a-z]+) (solar|lunar) eclipse in ${SIGN} is (\\d+) (days?) (away|ago): tradition keeps important beginnings clear of the days around it\\.$`, 'u').exec(text);
  if (match) {
    const eclipse = parseEclipse(match[1], match[2], match[3], match[4]);
    const gap = Number(match[5]);
    if (!eclipse || (gap === 1) !== (match[6] === 'day')) return null;
    return { kind: 'eclipse-near', eclipse, gap, away: match[7] === 'away' };
  }
  match = /^(Mercury|Venus|Mars) stands still today and turns (retrograde|direct): tradition keeps important beginnings away from a station day\.$/u.exec(text);
  if (match) return { kind: 'station', planet: match[1], turns: match[2] as 'retrograde' | 'direct' };
  match = new RegExp(`^The Moon is void of course for most of the day \\(from (${CLOCK}) to (${CLOCK})\\), when tradition says new beginnings drift\\.$`, 'u').exec(text);
  if (match) return { kind: 'void-most', from: parseClock(match[1])!, to: parseClock(match[2])! };
  match = new RegExp(`^The Moon is void of course from (${CLOCK}) to (${CLOCK}); tradition would begin outside those hours\\.$`, 'u').exec(text);
  if (match) return { kind: 'void-part', from: parseClock(match[1])!, to: parseClock(match[2])! };
  match = new RegExp(`^The Moon ${VERBS} (Mars|Saturn) at (${CLOCK}), a contact tradition reads as friction\\.$`, 'u').exec(text);
  if (match) return { kind: 'moon-hard', aspect: ASPECT[match[1]], body: match[2], at: parseClock(match[3])! };
  match = new RegExp(`^The Moon is in ${SIGN}(?: from (${CLOCK}))?(?: until (${CLOCK}))?, square or opposite your ${SIGN} Sun by sign: a day tradition reads as a little out of step with you\\.$`, 'u').exec(text);
  if (match) return { kind: 'out-of-step', moon: parseWhen(match[1], match[2], match[3]), sun: SLUG[match[4]] };
  match = new RegExp(`^(Venus|Jupiter|Mars|Saturn) ${VERBS} your natal (Sun|Venus|Moon) today(?: \\(exact at (\\d{2}:\\d{2})\\))?, a contact tradition reads as pressure in your own chart\\.$`, 'u').exec(text);
  if (match) return { kind: 'natal-pressure', planet: match[1], aspect: ASPECT[match[2]], point: match[3], exact: match[4] ?? null };
  match = /^The Moon is in (.+)\.$/u.exec(text);
  if (match) return parseMoonSigns(match[1]);
  return null;
}

/** A focus day's reason, read into its supports and its caution; null for a sentence this module does not know. */
export function parseFocusReason(reason: string): FocusReason | null {
  const cut = reason.indexOf('. But ');
  const lead = cut === -1 ? reason : reason.slice(0, cut + 1);
  let but: DayCaution | null = null;
  if (cut !== -1) {
    but = parseDayCaution(raiseFirst(reason.slice(cut + 6)));
    if (!but) return null;
  }
  if (lead === ENGLISH_DAYS.quietest) return { supports: [], but };
  if (!lead.endsWith('.')) return null;
  const supports: DayClause[] = [];
  for (const part of lead.slice(0, -1).split(', and ')) {
    const clause = parseDayClause(part);
    if (!clause) return null;
    supports.push(clause);
  }
  return supports.length >= 1 && supports.length <= 2 ? { supports, but } : null;
}

/** "12 January 2027" as 2027-01-12. */
function parseLongDay(text: string): string | null {
  const match = new RegExp(`^(\\d{1,2}) (${MONTHS_LONG.join('|')}) (\\d{4})$`, 'u').exec(text);
  if (!match) return null;
  return `${match[3]}-${String(MONTHS_LONG.indexOf(match[2]) + 1).padStart(2, '0')}-${match[1].padStart(2, '0')}`;
}

export function parseDayPeriod(line: string): DayPeriod | null {
  let match = /^(Mercury|Venus|Mars) is retrograde from (\d{1,2} [A-Z][a-z]+ \d{4})( \(it began before this window\))? to (\d{1,2} [A-Z][a-z]+ \d{4})( \(it carries on after this window\))?\. (.+)$/u.exec(line);
  if (match) {
    const planet = match[1] as RetrogradePlanet;
    const from = parseLongDay(match[2]);
    const to = parseLongDay(match[4]);
    if (!from || !to || match[6] !== ENGLISH_DAYS.retrograde[planet]) return null;
    return { kind: 'retrograde', planet, from, before: Boolean(match[3]), to, after: Boolean(match[5]) };
  }
  match = new RegExp(`^([A-Z][a-z]+) (solar|lunar) eclipse in ${SIGN} on (\\d{1,2} [A-Z][a-z]+ \\d{4}): tradition keeps the day itself and the day either side clear for beginnings\\.$`, 'u').exec(line);
  if (match) {
    const date = parseLongDay(match[4]);
    if (!date) return null;
    return { kind: 'eclipse', eclipse: { kind: match[1].toLowerCase(), type: match[2] as 'solar' | 'lunar', sign: SLUG[match[3]] }, date };
  }
  return null;
}

const clock = (at: DayClock) => (at.day ? `${WEEKDAYS[at.day.weekday]} ${at.day.date} ${MONTHS_SHORT[at.day.month]}, ${at.time}` : at.time);
const longDay = (date: string) => `${Number(date.slice(8, 10))} ${MONTHS_LONG[Number(date.slice(5, 7)) - 1]} ${date.slice(0, 4)}`;
const courseWords = (course: MoonCourse) => course.map((part) => `${NAME[part.sign]}${part.until ? ` until ${clock(part.until)}` : ''}`).join(', then in ');
const whenWords = (moon: MoonWhen) => [moon.from ? `from ${clock(moon.from)}` : '', moon.until ? `until ${clock(moon.until)}` : ''].filter(Boolean).join(' ');
const eclipseWords = (eclipse: DayEclipse) => `${eclipse.kind === 'annular' ? 'an' : 'a'} ${eclipse.kind} ${eclipse.type} eclipse in ${NAME[eclipse.sign]}`;
const bodyWords = (body: string) => (body === 'Sun' ? 'the Sun' : body);

/** The finder's own English, written again from the parts: what the tests hold every parsed sentence to. */
export const ENGLISH_DAYS: DayTemplates = {
  quietest: 'No strong contacts either way; the quietest day the window offers.',
  supports: (clauses) => (clauses.length === 1 ? `${cap(clauses[0])}.` : `${cap(clauses[0])}, and ${clauses[1]}.`),
  but: (caution) => `But ${lowerFirst(caution)}`,
  waxing: (lit) => `a waxing Moon (${lit}% lit)`,
  moonIn: (course) => `the Moon in ${courseWords(course)}`,
  direct: (planet) => `${planet} direct`,
  moonAspect: (aspect, body, at) => `the Moon ${VERB[aspect]} ${bodyWords(body)} at ${clock(at)}`,
  inStep: (moon, sun) => `the Moon${moon ? ` in ${NAME[moon.sign]} ${whenWords(moon)},` : ''} in step with your ${NAME[sun]} Sun`,
  natal: (planet, aspect, point) => `${planet} ${VERB[aspect]} your natal ${point}`,
  dark: 'The Moon is dark, around the new Moon: tradition waits for the first crescent before a beginning.',
  waning: (lit) => `The Moon is waning (${lit}% lit): tradition saves it for finishing rather than starting.`,
  moonSigns: (course, rated, tail) => {
    const why = (good: boolean) => (good ? WHY_GOOD : WHY_POOR);
    const words = tail ? `, ${why(rated[0].good)}` : `: ${rated.map((entry) => `${NAME[entry.sign]} is ${why(entry.good)}`).join(', and ')}`;
    return `The Moon is in ${courseWords(course)}${words}.`;
  },
  eclipseToday: (eclipse) => `${cap(eclipseWords(eclipse))} falls today: tradition keeps important beginnings away from eclipses.`,
  eclipseNear: (eclipse, gap, away) => `${cap(eclipseWords(eclipse))} is ${gap} ${gap === 1 ? 'day' : 'days'} ${away ? 'away' : 'ago'}: tradition keeps important beginnings clear of the days around it.`,
  station: (planet, turns) => `${planet} stands still today and turns ${turns}: tradition keeps important beginnings away from a station day.`,
  retrograde: {
    Mercury: 'Mercury is retrograde, which tradition reads as delays and second thoughts in plans, messages and paperwork.',
    Venus: 'Venus is retrograde, astrology’s traditional caution against new commitments of the heart.',
    Mars: 'Mars is retrograde, which tradition reads as a time to hold back on decisive moves.',
  },
  voidMost: (from, to) => `The Moon is void of course for most of the day (from ${clock(from)} to ${clock(to)}), when tradition says new beginnings drift.`,
  voidPart: (from, to) => `The Moon is void of course from ${clock(from)} to ${clock(to)}; tradition would begin outside those hours.`,
  moonHard: (aspect, body, at) => `The Moon ${VERB[aspect]} ${bodyWords(body)} at ${clock(at)}, a contact tradition reads as friction.`,
  outOfStep: (moon, sun) => {
    const when = whenWords(moon);
    return `The Moon is in ${NAME[moon.sign]}${when ? ` ${when}` : ''}, square or opposite your ${NAME[sun]} Sun by sign: a day tradition reads as a little out of step with you.`;
  },
  natalPressure: (planet, aspect, point, exact) => `${planet} ${VERB[aspect]} your natal ${point} today${exact ? ` (exact at ${exact})` : ''}, a contact tradition reads as pressure in your own chart.`,
  nothing: 'Nothing in particular counts for it.',
  retrogradePeriod: (planet, from, before, to, after) => `${planet} is retrograde from ${longDay(from)}${before ? ' (it began before this window)' : ''} to ${longDay(to)}${after ? ' (it carries on after this window)' : ''}.`,
  eclipsePeriod: (eclipse, date) => `${cap(eclipse.kind)} ${eclipse.type} eclipse in ${NAME[eclipse.sign]} on ${longDay(date)}: tradition keeps the day itself and the day either side clear for beginnings.`,
  messages: {
    'no-time': 'No birth time was given, so the natal Moon is left out of the personal reading.',
    'sun-changed': 'The Sun changed sign on the day of birth, so without a birth time the personal reading leaves out your Sun sign.',
    'untimed-dropped': 'No birth time was given, so contacts from Venus, Mars, Jupiter and Saturn are counted only on the rare days a birth date alone can date them; most, often all, are left out.',
    'none-clear': 'No day in this window reads as clearly good for it; these are the best the window offers. A wider window may hold better days.',
    'all-avoid': 'Every day in this window falls on a day tradition would avoid. A wider window may hold better days.',
    'others-avoid': 'Every other day in the window falls on a day tradition would avoid.',
    utc: 'Days and times are in UTC because no time zone was given.',
  },
  fallback: {
    focus: 'A day tradition reads as clear for a start.',
    reset: 'A day tradition keeps clear of new starts.',
  },
};

/** Which of the finder's notes a sentence is, or null for one this module does not know. */
export function dayMessageKey(message: string): DayMessageKey | null {
  return DAY_MESSAGE_KEYS.find((key) => ENGLISH_DAYS.messages[key] === message) ?? null;
}

export function writeDayClause(clause: DayClause, T: DayTemplates): string {
  switch (clause.kind) {
    case 'waxing': return T.waxing(clause.lit);
    case 'moon-in': return T.moonIn(clause.course);
    case 'direct': return T.direct(clause.planet);
    case 'moon-aspect': return T.moonAspect(clause.aspect, clause.body, clause.at);
    case 'in-step': return T.inStep(clause.moon, clause.sun);
    case 'natal': return T.natal(clause.planet, clause.aspect, clause.point);
  }
}

export function writeDayCaution(caution: DayCaution, T: DayTemplates): string {
  switch (caution.kind) {
    case 'dark': return T.dark;
    case 'waning': return T.waning(caution.lit);
    case 'moon-signs': return T.moonSigns(caution.course, caution.rated, caution.tail);
    case 'eclipse-today': return T.eclipseToday(caution.eclipse);
    case 'eclipse-near': return T.eclipseNear(caution.eclipse, caution.gap, caution.away);
    case 'station': return T.station(caution.planet, caution.turns);
    case 'retrograde': return T.retrograde[caution.planet];
    case 'void-most': return T.voidMost(caution.from, caution.to);
    case 'void-part': return T.voidPart(caution.from, caution.to);
    case 'moon-hard': return T.moonHard(caution.aspect, caution.body, caution.at);
    case 'out-of-step': return T.outOfStep(caution.moon, caution.sun);
    case 'natal-pressure': return T.natalPressure(caution.planet, caution.aspect, caution.point, caution.exact);
    case 'nothing': return T.nothing;
  }
}

export function writeFocusReason(reason: FocusReason, T: DayTemplates): string {
  const lead = reason.supports.length ? T.supports(reason.supports.map((clause) => writeDayClause(clause, T))) : T.quietest;
  return reason.but ? `${lead} ${T.but(writeDayCaution(reason.but, T))}` : lead;
}

export function writeDayPeriod(period: DayPeriod, T: DayTemplates): string {
  if (period.kind === 'eclipse') return T.eclipsePeriod(period.eclipse, period.date);
  return `${T.retrogradePeriod(period.planet, period.from, period.before, period.to, period.after)} ${T.retrograde[period.planet]}`;
}

/** What a language's words hand the composer: the finder's sentences, said again in that language. */
export interface DayLanguage {
  /** A focus or reset day's reason. A sentence this module cannot read becomes the language's one plain line. */
  dayReason: (reason: string, kind: 'focus' | 'reset') => string;
  /** A period line, or '' for one this module cannot read. */
  dayPeriod: (line: string) => string;
  /** One of the finder's notes, or '' for one this module does not know. */
  dayMessage: (message: string) => string;
}

export function dayLanguage(T: DayTemplates): DayLanguage {
  return {
    dayReason: (reason, kind) => {
      if (kind === 'focus') {
        const parsed = parseFocusReason(reason);
        return parsed ? writeFocusReason(parsed, T) : T.fallback.focus;
      }
      const caution = parseDayCaution(reason);
      return caution ? writeDayCaution(caution, T) : T.fallback.reset;
    },
    dayPeriod: (line) => {
      const period = parseDayPeriod(line);
      return period ? writeDayPeriod(period, T) : '';
    },
    dayMessage: (message) => {
      const key = dayMessageKey(message);
      return key ? T.messages[key] : '';
    },
  };
}
