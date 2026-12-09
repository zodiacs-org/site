/**
 * What a sky fact check says once calculated (0.7.3): the fact in one plain line, for a retrograde check when the
 * planet next turns and in which sign, one next step, and the page links that fit the kind of check. The card in
 * the features panel (../features-panel/views.tsx) reads the same words, so this module stays free of the engine:
 * the station search that finds the next turn is injected by the tool (./sky-fact-station.ts), and nothing here
 * is stored or logged. The calculation itself, the compute API's SkyFactResult, is unchanged.
 */
import { roundToMinute } from '../minute';
import { signDegree } from '../card-kit/words';
import { namesEvent, type SkyAlert } from '../sky-alert-words';
import type { RetrogradePlanet } from '../../lib/retrograde-for-you/reading';

export type SkyFactKind = 'sign' | 'retrograde' | 'ingress' | 'phase';
export type SkyFactAnswer = 'true' | 'false' | 'depends';
export type SkyFactPhase = 'new' | 'first-quarter' | 'full' | 'last-quarter';

export interface SkyFactBodyState { lon: number; sign: string; degree: number; speed: number; retrograde: boolean }
/** The body at the instant checked (a sign or retrograde check with instant). */
export type SkyFactInstantFacts = SkyFactBodyState & { flags: string[] };
/** A sign on a day: the sign changes inside it. */
export interface SkyFactSignDayFacts { atStart: SkyFactBodyState; atEnd: SkyFactBodyState; changes: { at: string; into: string; retrograde: boolean }[]; flags: string[] }
/** Retrograde on a day: the stations inside it. */
export interface SkyFactRetrogradeDayFacts { atStart: SkyFactBodyState; atEnd: SkyFactBodyState; stations: { at: string; type: 'retrograde' | 'direct' }[]; flags: string[] }
/** An ingress on a day. */
export interface SkyFactIngressFacts { ingresses: { at: string; retrograde: boolean }[]; flags: string[] }
/** A phase on a day. */
export interface SkyFactPhaseFacts { lunations: { at: string; lon: number; sign: string; degree: number }[]; flags: string[] }

/** The compute API's SkyFactResult for the four kinds the tool checks. */
export interface SkyFactResult {
  answer: SkyFactAnswer;
  basis: 'instant' | 'local-day' | 'any-zone-day';
  fact: { kind: SkyFactKind; body?: string; sign?: string; phase?: SkyFactPhase; instant?: string | null; date?: string | null; zone: string | null };
  instant: string | null;
  window: { from: string; to: string } | null;
  facts: SkyFactInstantFacts | SkyFactSignDayFacts | SkyFactRetrogradeDayFacts | SkyFactIngressFacts | SkyFactPhaseFacts;
}

/** The tool's answer, as the card reads it: the calculation with its receipt, and the lines 0.7.3 adds. */
export interface SkyFactData {
  answer: SkyFactAnswer;
  calculation: {
    result: SkyFactResult;
    receipt: { engine: { name: string; version: string; ephemeris: { name: string } } };
    cite: { url: string; receipt: string; engine: string; version: string };
  };
  interpretation: string;
  headline?: string;
  nextChange?: string;
  nextStep?: string;
  /** 0.7.4: the one major sky event of the 48 hours after the moment checked. */
  skyAlert?: string;
}

/** The planet's next turn after the moment checked, from the engine's station search. */
export interface SkyFactStation { at: Date; type: 'retrograde' | 'direct'; sign: string }

export const isInstantFacts = (facts: SkyFactResult['facts']): facts is SkyFactInstantFacts => 'lon' in facts;
export const isSignDayFacts = (facts: SkyFactResult['facts']): facts is SkyFactSignDayFacts => 'changes' in facts;
export const isRetrogradeDayFacts = (facts: SkyFactResult['facts']): facts is SkyFactRetrogradeDayFacts => 'stations' in facts;
export const isIngressFacts = (facts: SkyFactResult['facts']): facts is SkyFactIngressFacts => 'ingresses' in facts;
export const isPhaseFacts = (facts: SkyFactResult['facts']): facts is SkyFactPhaseFacts => 'lunations' in facts;

/** The sign the check settles on, for the card's disc and hue: the body's sign when it holds through the moment or the day, else null. */
export function settledSign(result: SkyFactResult): string | null {
  const { facts } = result;
  if (isInstantFacts(facts)) return facts.sign;
  if (isSignDayFacts(facts) || isRetrogradeDayFacts(facts)) return facts.atStart.sign === facts.atEnd.sign ? facts.atStart.sign : null;
  if (isIngressFacts(facts)) return result.answer === 'false' ? null : result.fact.sign ?? null;
  if (isPhaseFacts(facts)) return facts.lunations[0]?.sign ?? null;
  return null;
}

export const signName = (slug: string) => slug.charAt(0).toUpperCase() + slug.slice(1);
/** "the Sun", "the Moon", "Mercury". */
export const bodyName = (body: string) => (body === 'Sun' || body === 'Moon' ? `the ${body}` : body);
const capital = (text: string) => text.replace(/^./u, (c) => c.toUpperCase());
/** "full Moon", "first quarter Moon". */
export const phaseName = (phase: string) => `${phase.replace('-', ' ')} Moon`;

/** UTC under any of its names, Etc/GMT+0 and GMT0 among them. */
const UTC_ZONE = /^(?:etc\/)?(?:utc|uct|gmt|gmt0|gmt[+-]0|greenwich|universal|zulu)$/iu;
/** The tzdb's fixed offsets, signed the POSIX way round: Etc/GMT-7 is seven hours ahead of UTC. */
const FIXED_OFFSET_ZONE = /^etc\/gmt([+-])(\d{1,2})$/iu;
export const isUtcZone = (zone: string | null | undefined): boolean => !zone || UTC_ZONE.test(zone);

/**
 * How a clock is named after a time: "Bangkok time", "UTC+07:00" for Etc/GMT-7, or "local time" for a zone with no
 * place in its name. The card's date line (../features-panel/views.tsx) names the clock with this too, so the two never differ.
 */
export function clockName(zone: string): string {
  if (isUtcZone(zone)) return 'UTC';
  const fixed = FIXED_OFFSET_ZONE.exec(zone);
  if (fixed) return Number(fixed[2]) === 0 ? 'UTC' : `UTC${fixed[1] === '+' ? '-' : '+'}${fixed[2].padStart(2, '0')}:00`;
  return /^[A-Za-z]+\/[A-Za-z]/u.test(zone) && !zone.startsWith('Etc/') ? `${(zone.split('/').pop() ?? zone).replaceAll('_', ' ')} time` : 'local time';
}

function clockParts(at: Date, zone: string) {
  const part = (options: Intl.DateTimeFormatOptions) => Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: zone, ...options }).formatToParts(at).map((entry) => [entry.type, entry.value]));
  const date = part({ year: 'numeric', month: '2-digit', day: '2-digit' });
  const words = part({ day: 'numeric', month: 'long', year: 'numeric' });
  const time = part({ hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  return { date: `${date.year}-${date.month}-${date.day}`, day: words.day, month: words.month, year: words.year, time: `${time.hour}:${time.minute}` };
}

/**
 * When something happens, as a phrase: "at 10:40 Bangkok time on 9 February 2027 (03:40 UTC)", with the UTC date
 * named when it differs, or "at 03:40 UTC on 9 February 2027" with no zone. To the nearest minute, as every tool
 * shows a sky event (../minute.ts). Never an ISO date or a zone id.
 */
export function whenOn(at: string | Date, zone: string | null | undefined): string {
  const instant = roundToMinute(at);
  const utc = clockParts(instant, 'UTC');
  if (isUtcZone(zone)) return `at ${utc.time} UTC on ${utc.day} ${utc.month} ${utc.year}`;
  let local: ReturnType<typeof clockParts>;
  try { local = clockParts(instant, zone!); } catch { return `at ${utc.time} UTC on ${utc.day} ${utc.month} ${utc.year}`; }
  const beside = utc.date === local.date ? `${utc.time} UTC` : `${utc.time} UTC on ${utc.day} ${utc.month}`;
  return `at ${local.time} ${clockName(zone!)} on ${local.day} ${local.month} ${local.year} (${beside})`;
}

/** "1.9° Sagittarius". */
export const placeOf = (state: { degree: number; sign: string }) => `${signDegree(state.degree)}° ${signName(state.sign)}`;

const NEVER_RETROGRADE = new Set(['Sun', 'Moon']);

/** Whether the answer looks for when the planet next turns: a retrograde check of a planet, never of the Sun or the Moon. The hosted tool counts that search before it runs. */
export const searchesNextTurn = (fact: SkyFactResult['fact']): fact is SkyFactResult['fact'] & { body: string } =>
  fact.kind === 'retrograde' && !!fact.body && !NEVER_RETROGRADE.has(fact.body);

/**
 * What a "depends" leaves open: a day read on the person's own clock, only the time of day; a day read in every time
 * zone, the zone. Only a sign or a retrograde check can depend on a day read on one clock: a sign change or a Moon
 * phase either falls inside that day or does not.
 */
const leftOpen = (result: Pick<SkyFactResult, 'basis'>) => (result.basis === 'local-day' ? 'the time of day' : 'the time zone');

/**
 * The fact in one plain line, from the answer's own numbers; the card's verdict and the assistant's first line. A
 * check read with no zone names its times on `displayZone`, the clock the assistant shares, with UTC beside them.
 */
export function skyFactHeadline(result: SkyFactResult, displayZone?: string): string {
  const { fact, facts, answer } = result;
  const zone = result.fact.zone ?? displayZone ?? null;
  const open = leftOpen(result);
  switch (fact.kind) {
    case 'retrograde': {
      const body = fact.body ?? 'The planet';
      if (NEVER_RETROGRADE.has(body)) return `${capital(bodyName(body))} is never retrograde: it always moves forward through the signs.`;
      if (isInstantFacts(facts)) {
        return facts.retrograde
          ? `${body} is retrograde in ${signName(facts.sign)}, at ${signDegree(facts.degree)}°.`
          : `${body} is moving direct in ${signName(facts.sign)}, at ${signDegree(facts.degree)}°.`;
      }
      if (isRetrogradeDayFacts(facts)) {
        if (facts.stations.length > 0) {
          const station = facts.stations[0];
          return `${body} turns ${station.type} ${whenOn(station.at, zone)}, so whether it is retrograde on this date depends on ${open}.`;
        }
        const where = facts.atStart.sign === facts.atEnd.sign ? `, in ${signName(facts.atStart.sign)}` : `, moving from ${signName(facts.atStart.sign)} into ${signName(facts.atEnd.sign)}`;
        return facts.atStart.retrograde ? `${body} is retrograde through the whole day${where}.` : `${body} is moving direct through the whole day${where}.`;
      }
      return answer === 'true' ? `${body} is retrograde.` : `${body} is moving direct.`;
    }
    case 'sign': {
      const body = capital(bodyName(fact.body ?? 'The body'));
      const asked = signName(fact.sign ?? '');
      if (isInstantFacts(facts)) {
        return facts.sign === fact.sign
          ? `${body} is in ${asked}, at ${signDegree(facts.degree)}°.`
          : `${body} is in ${signName(facts.sign)}, at ${signDegree(facts.degree)}°, not ${asked}.`;
      }
      if (isSignDayFacts(facts)) {
        if (facts.changes.length > 0) {
          const into = facts.changes.find((change) => change.into === fact.sign);
          const change = into ?? facts.changes[0];
          const moves = into ? `${change.retrograde ? 'moves back into' : 'enters'} ${asked}` : `leaves ${asked} for ${signName(change.into)}`;
          return `${body} ${moves} ${whenOn(change.at, zone)}, so whether it is in ${asked} on this date depends on ${open}.`;
        }
        if (facts.atStart.sign === fact.sign) return `${body} is in ${asked} all day.`;
        return facts.atStart.sign === facts.atEnd.sign
          ? `${body} is in ${signName(facts.atStart.sign)} all day, not ${asked}.`
          : `${body} is not in ${asked} on this date: it moves from ${signName(facts.atStart.sign)} into ${signName(facts.atEnd.sign)}.`;
      }
      return answer === 'true' ? `${body} is in ${asked}.` : `${body} is not in ${asked}.`;
    }
    case 'ingress': {
      const body = capital(bodyName(fact.body ?? 'The body'));
      const asked = signName(fact.sign ?? '');
      const first = isIngressFacts(facts) ? facts.ingresses[0] : undefined;
      if (!first) return `${body} does not enter ${asked} on this date.`;
      const moves = `${body} ${first.retrograde ? 'moves back into' : 'enters'} ${asked} ${whenOn(first.at, zone)}`;
      return answer === 'depends' ? `${moves}, so whether that falls on this date depends on ${open}.` : `${moves}.`;
    }
    case 'phase': {
      const phase = phaseName(fact.phase ?? 'full');
      const first = isPhaseFacts(facts) ? facts.lunations[0] : undefined;
      if (!first) return `There is no ${phase} on this date.`;
      const falls = `The ${phase} falls ${whenOn(first.at, zone)}`;
      return answer === 'depends' ? `${falls}, so whether it falls on this date depends on ${open}.` : `${falls}, at ${placeOf(first)}.`;
    }
  }
}

/** The moment a retrograde check's next turn is searched from: the instant checked, or the end of the day read. */
export function nextChangeFrom(result: SkyFactResult): Date | null {
  if (result.instant) return new Date(result.instant);
  if (result.window) return new Date(result.window.to);
  return null;
}

/** When the planet next turns, and in which sign: "Its next retrograde begins at 03:40 UTC on 9 February 2027, in Pisces." */
export function nextChangeSentence(result: SkyFactResult, station: SkyFactStation, displayZone?: string): string {
  const when = whenOn(station.at, result.fact.zone ?? displayZone ?? null);
  return station.type === 'retrograde'
    ? `Its next retrograde begins ${when}, in ${signName(station.sign)}.`
    : `It turns direct ${when}, in ${signName(station.sign)}.`;
}

/** What this server offers, for the next step: only what it can do is offered. */
export interface SkyFactOffers { horoscope: boolean; retrogradesForYou?: boolean }

/**
 * The planets retrogrades for you reads, RETROGRADE_PLANETS in ../../lib/retrograde-for-you/reading.ts: the type holds
 * this list to that one, and a type import leaves the card's bundle without that module.
 */
const READ_FOR_YOU: Readonly<Record<RetrogradePlanet, true>> = { Mercury: true, Venus: true, Mars: true };
export const readsRetrogradeForYou = (body: string | undefined): boolean => !!body && Object.hasOwn(READ_FOR_YOU, body);

/** The personal step by the answer: the retrograde under way, the next one while the planet moves direct, or the one it turns into or out of on the day read. */
const FOR_YOU_STEP: Readonly<Record<SkyFactAnswer, string>> = {
  true: 'show what this retrograde touches in your own birth chart, from your birth date',
  false: 'show what its next retrograde touches in your own birth chart, from your birth date',
  depends: 'show what its retrograde touches in your own birth chart, from your birth date',
};

/**
 * One next step drawn from the kind of check and its answer, naming no tool and giving the assistant no orders. A
 * retrograde check of the Sun or the Moon, which never turn, takes a sign check's; one of Mercury, Venus or Mars can
 * offer the person's own chart where retrogrades for you is offered, and any other planet goes on to the sky's calendar.
 */
export function skyFactNextStep(kind: SkyFactKind, offers: SkyFactOffers, body?: string, answer: SkyFactAnswer = 'depends'): string {
  const options: Record<SkyFactKind, (string | false)[]> = {
    retrograde: body && NEVER_RETROGRADE.has(body)
      ? ['list what changes in the sky this week', 'show where every planet is right now']
      : [!!offers.retrogradesForYou && readsRetrogradeForYou(body) && FOR_YOU_STEP[answer], 'list what else changes in the sky this week', 'put every retrograde in your calendar app'],
    sign: [offers.horoscope && 'read the horoscope published for your sign', 'list what changes in the sky this week', 'show where every planet is right now'],
    ingress: ['list what else changes in the sky over the next weeks', offers.horoscope && 'read the horoscope published for your sign', 'show where every planet is right now'],
    phase: ['put every new and full Moon in your calendar app', 'list what else changes in the sky this week'],
  };
  const [first, second] = options[kind].filter((option): option is string => !!option);
  return `From here, Zodiacs can ${first}, or ${second}.`;
}

export interface SkyFactLink { title: string; url: string }
/** The page links that fit the check: retrogrades lead to the retrogrades guide, a phase to the lunar calendar, a sign or an ingress to the sky calendar. */
export function skyFactLinks(kind: SkyFactKind, origin: string, calendarLink: SkyFactLink, methodLink: SkyFactLink): SkyFactLink[] {
  switch (kind) {
    case 'retrograde': return [{ title: 'Explore retrogrades', url: `${origin}/retrogrades/` }, calendarLink, methodLink];
    case 'phase': return [{ title: 'Explore the lunar calendar', url: `${origin}/full-moon-calendar/` }, calendarLink, methodLink];
    default: return [calendarLink, methodLink];
  }
}

/**
 * The lines the answer adds: the headline for every kind, the next turn for a retrograde check when the search
 * finds one inside the engine's span, and the next step. The search is handed in so the card's bundle never carries it.
 * `displayZone` is the clock the assistant shares with the call: a check read with no zone of its own states its times
 * there, with UTC beside them. It changes these lines only; the calculation keeps its UTC instants, and nothing is stored.
 */
export function skyFactExtras(result: SkyFactResult, options: { offers: SkyFactOffers; nextStation?: (body: string, after: Date) => SkyFactStation | null; displayZone?: string }): { headline: string; nextChange?: string; nextStep: string } {
  const headline = skyFactHeadline(result, options.displayZone);
  let nextChange: string | undefined;
  const body = result.fact.body;
  if (searchesNextTurn(result.fact) && options.nextStation) {
    const from = nextChangeFrom(result);
    try {
      const station = from ? options.nextStation(result.fact.body, from) : null;
      if (station) nextChange = nextChangeSentence(result, station, options.displayZone);
    } catch { /* the answer stands without it */ }
  }
  return { headline, ...(nextChange ? { nextChange } : {}), nextStep: skyFactNextStep(result.fact.kind, options.offers, body, result.answer) };
}

/**
 * The sky alert a check carries (0.7.4): the one major sky event of the 48 hours after the moment checked, unless the
 * answer already says it. A station of the planet checked is left out here as already said in nextChange; an answer
 * with no nextChange (a sign check, or a turn search that did not run) has not said it, and check_sky_fact (../tools.ts)
 * names that station itself. A new or full Moon that is the phase checked is the answer itself, and an event its own
 * lines name is not said twice. Always the whole sentence, never the timing form a horoscope gives a Moon it mentions.
 * The feature cards' panel bundles this file, and a change to its code renames the panel's minified names, so the
 * nextChange rule sits in the caller.
 */
export function skyFactAlertLine(result: SkyFactResult, alert: SkyAlert | null, said: (string | undefined)[]): string | null {
  if (!alert) return null;
  const at = Date.parse(alert.at);
  const sameTurn = alert.kind === 'station' && alert.body === result.fact.body;
  const sameMoon = (alert.kind === 'full-moon' || alert.kind === 'new-moon') && isPhaseFacts(result.facts)
    && result.facts.lunations.some((lunation) => Math.abs(Date.parse(lunation.at) - at) < 60_000);
  if (sameTurn || sameMoon) return null;
  return namesEvent(said.filter((text): text is string => !!text), alert) ? null : alert.sentence;
}
