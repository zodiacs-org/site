/**
 * What the hosted answers add once the calculation is done (ZOD-439): a first line worth sending a friend, the one
 * major sky event of the next 48 hours (./sky-alerts.ts), one real reason to keep talking, and a welcome for someone
 * who opens with "hi" or "what can you do?".
 *
 * Since 0.7.2 (ZOD-441) each has its own optional field, so it is said once and a card can show it in its own place:
 * headline (a birth chart, a comparison, a person's own year, a good day), skyAlert (a day's horoscope, Your Day,
 * retrogrades for you, personal transits) and nextStep (a birth chart, a comparison, a year, a famous chart, a
 * horoscope). The fields they rode in before (a Sun reading, a score's headline, a summary, a message, notes, limits)
 * are back to the feature's own words. Each line is built from the answer's own numbers and signs, offers only what
 * this server offers, never offers a romance or compatibility reading for anyone under 18, names no tool and gives the
 * assistant no orders. A named public figure's Year Ahead Score keeps its neutral words (ZOD-12). The calculations,
 * the site's pages and the feature functions' own results are unchanged. Pure: nothing is stored or logged.
 */
import { GOAL_RULES } from '../lib/good-days/goals.js';
import { SIGNS } from '../lib/signs.js';
import { EXPLAIN_NOTE, EXPLAIN_TOPICS, EXPLAIN_TOPICS_SKY_EVENTS, type ExplainData } from './features/explain.js';
import { softenHealth } from './features/reading-guards.js';
import { dateInZone, dayLabel } from './horoscope/reading.js';
import type { HoroscopeWindow } from './horoscope/window.js';
import { softenMinorServer } from './server-tone.js';
import { alertLine, skyAlert, type SkyAlert } from './sky-alerts.js';
import { yearHeadlineParts } from './year-headline.js';
import type { CompatibilityData } from './features/compatibility.js';
import type { FamousChartData } from './features/people.js';
import type { GoodDaysData } from './features/good-days.js';
import type { NatalChartData } from './features/natal-chart.js';
import type { PersonalTransitsData } from './features/personal-transits.js';
import type { YearScoreData } from './features/year-score.js';
import type { PersonalDayData } from './personal/personal-day.js';
import type { RetrogradeForMeData } from './personal/retrograde-for-me.js';

/** What this server offers, so a next step never points at something switched off. */
export interface DelightOffers {
  /** get_horoscope is offered: the daily window is supplied. */
  horoscope: boolean;
  /** The occasion switch: compatibility, chart twins and the personal week in a horoscope take birth dates. */
  birthTools: boolean;
  /** The Year Ahead Score is offered. */
  yearScore: boolean;
  /** The good day finder is offered. */
  goodDays: boolean;
  /** A town or city name can be looked up for a chart's birthplace. */
  placeLookup: boolean;
  /** The sky events switch: the explainer takes its wider list of topics. */
  skyEvents: boolean;
  /** Retrogrades for you is offered (0.7.3): a retrograde check's next step can offer the person's own chart. */
  retrogradesForYou?: boolean;
}

export interface DelightContext {
  offers: DelightOffers;
  /** The moment of the call. */
  now: Date;
  /** The site the answer's page links go to. */
  origin: string;
  /** The start of a day on a clock (00:00 there), for a reading of a day still to come. */
  startOfDay: (date: string, zone: string) => Promise<Date>;
}

type Link = { title: string; url: string };

const signName = (slug: string) => SIGNS.find((sign) => sign.slug === slug)?.name ?? slug;
const lowerFirst = (text: string) => `${text.charAt(0).toLowerCase()}${text.slice(1)}`;
const listAnd = (items: readonly string[]) => (items.length < 3 ? items.join(' and ') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`);
const listOr = (items: readonly string[]) => (items.length < 3 ? items.join(' or ') : `${items.slice(0, -1).join(', ')} or ${items.at(-1)}`);
/** Under 18 nothing reads as romance, and the sixth house never reads as health (./features/reading-guards.ts). */
const guarded = (text: string, minor: boolean) => softenHealth(minor ? softenMinorServer(text) : text);

// ── Hi, help and what Zodiacs can do ─────────────────────────────────

/** A starter prompt: what a first-time reader can say, with the name and title an MCP prompt list gives it. */
export interface StarterPrompt { name: string; title: string; description: string; text: string }

const STARTERS = {
  mercury: { name: 'mercury-retrograde', title: 'Is Mercury retrograde?', description: 'A yes or no on whether Mercury is retrograde at this moment.', text: 'Is Mercury retrograde right now?' },
  twins: { name: 'famous-sign-twins', title: 'Famous people with your signs', description: 'The famous people Zodiacs publishes whose Sun or Moon sign matches yours, from your birth date.', text: 'Which famous people share my Sun or Moon sign?' },
  compare: { name: 'compare-two-charts', title: 'Compare two charts', description: "Two adults' birth charts compared: a score out of 100 and the closest contacts between them, with what each means.", text: 'Can my friend and I compare our charts and find something to talk about?' },
  horoscope: { name: 'todays-horoscope', title: "Today's horoscope", description: "Today's horoscope for your Sun sign, picked from the twelve.", text: "Show today's horoscope for my sign" },
  moon: { name: 'moon-right-now', title: 'The Moon right now', description: "Where the Moon is now, its sign and its phase.", text: 'Where is the Moon right now?' },
  chart: { name: 'birth-chart', title: 'Your birth chart', description: 'Your birth chart from your birthday, with a birth time and place if you know them.', text: 'Build my birth chart from my birthday' },
} as const satisfies Record<string, StarterPrompt>;

/**
 * The three starters this server answers, in order. With the birth date tools offered they are the plugin listing's
 * defaultPrompt (ZOD-449): a sky fact, famous people who share a sign, and two adults' charts compared. Without them,
 * the sky fact, today's horoscope (or the Moon, with no horoscopes) and a birth chart, all of which this server answers.
 */
export function starterPromptEntries(offers: Pick<DelightOffers, 'horoscope' | 'birthTools'>): [StarterPrompt, StarterPrompt, StarterPrompt] {
  return offers.birthTools
    ? [STARTERS.mercury, STARTERS.twins, STARTERS.compare]
    : [STARTERS.mercury, offers.horoscope ? STARTERS.horoscope : STARTERS.moon, STARTERS.chart];
}

/** The three things a first-time reader can say, each one this server answers. */
export function starterPrompts(offers: Pick<DelightOffers, 'horoscope' | 'birthTools'>): [string, string, string] {
  const [first, second, third] = starterPromptEntries(offers);
  return [first.text, second.text, third.text];
}

/** Two lines of welcome: what a reader can ask first, each one this server answers, and how it answers. */
export function welcomeLines(offers: Pick<DelightOffers, 'horoscope' | 'birthTools'>): string {
  const asks = [
    'check whether Mercury is retrograde right now',
    ...(offers.birthTools ? ['find famous people who share your Sun or Moon sign', "compare two adults' birth charts"] : ['see what changes in the sky this week', 'explore your own birth chart']),
    ...(offers.horoscope ? ['read the horoscope published for your sign'] : []),
  ];
  const first = listOr(asks);
  return `Welcome to Zodiacs. ${first.charAt(0).toUpperCase()}${first.slice(1)}. Ask in plain words, and every answer keeps what was calculated apart from what astrology reads into it.`;
}

/** The years the sky is worked out for, in get_capabilities' coverage after the welcome rather than in its first sentence. */
export const WELCOME_YEARS = 'Zodiacs works out the sky for any date from 1800 to 2199.';

/** The starter prompts as a sentence a reader can copy from. */
export function starterGuide(offers: Pick<DelightOffers, 'horoscope' | 'birthTools'>): string {
  const [first, second, third] = starterPrompts(offers);
  return `Three easy ways to start: "${first}", "${second}" or "${third}".`;
}

/**
 * A topic that is a greeting or a request for help as a whole ("hi", "Hello!", "what can you do?", "where do I
 * start", "what's this?"), never one that only begins with such a word: "hiatus", "help with my Saturn return" and
 * "start of Aries" are astrology questions and are explained as before. The apostrophe is dropped before matching, so
 * "what's" is matched as "whats" (or "what s", for an apostrophe that becomes a space).
 */
const GREETING = /^(?:(?:hi|hello|hey|hiya|heya|howdy|greetings|good (?:morning|afternoon|evening|day))(?: there| zodiacs| everyone| all)?|(?:zodiacs )?help(?: me| please| zodiacs)?|i need help|can you help(?: me)?|what can (?:you|zodiacs|i) do|what can i ask(?: you| zodiacs)?|what do you do|what does zodiacs do|what(?: is| ?s) (?:this|zodiacs)|how does (?:this|zodiacs|it) work|how do i (?:start|begin|use (?:this|zodiacs|it))|where (?:do|should|can) i (?:start|begin)|where to (?:start|begin)|get(?:ting)? started|start(?: here)?|begin|menu)$/u;

export function isGreeting(topic: string): boolean {
  const words = topic.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/['’]/gu, '').replace(/[^a-z0-9]+/gu, ' ').trim();
  return GREETING.test(words);
}

/** The explainer's answer to a greeting: the welcome, three easy things to ask, and three first topics to read. */
export function welcomeExplainer(query: string, offers: DelightOffers, origin: string): { data: ExplainData; links: Link[] } {
  const keys = offers.skyEvents ? EXPLAIN_TOPICS_SKY_EVENTS : EXPLAIN_TOPICS;
  const learn = { title: 'Learn astrology on Zodiacs', url: `${origin}/learn/` };
  return {
    data: {
      found: true, query, topic: null, title: 'Welcome to Zodiacs',
      paragraphs: [welcomeLines(offers), starterGuide(offers), 'Or name a sign, a planet or any part of a birth chart, and it is explained here in plain words.'],
      terms: [], pages: [learn], related: ['big-three', 'rising-sign', 'retrogrades'].filter((key) => keys.includes(key)), topics: [], message: null, note: EXPLAIN_NOTE,
    },
    links: [learn, ...(offers.horoscope ? [{ title: 'Horoscopes on Zodiacs', url: `${origin}/horoscopes/` }] : [])],
  };
}

/** get_capabilities' coverage with the welcome, the starter prompts and the years first, every statement after them unchanged. */
export function withWelcome<T extends object>(coverage: T, offers: DelightOffers): T & { welcome: string; starterGuide: string; years: string } {
  return { welcome: welcomeLines(offers), starterGuide: starterGuide(offers), years: WELCOME_YEARS, ...coverage };
}

// ── The 48-hour sky alert ────────────────────────────────────────────

/**
 * The alert for a reading of `date` on a clock (null: the reading is of now). A reading of a day already gone gets
 * none; today's looks 48 hours on from the moment of the call, and a later day's from its own midnight. A Sun-sign
 * reading passes its `sign`, so an event in that sign is said to be in "your sign".
 */
export async function readingAlert(date: string | null, zone: string, context: Pick<DelightContext, 'now' | 'startOfDay'>, sign?: string): Promise<SkyAlert | null> {
  const today = dateInZone(context.now, zone);
  if (date !== null && date < today) return null;
  const live = date === null || date === today;
  try {
    return skyAlert({ from: live ? context.now : await context.startOfDay(date!, zone), now: context.now, zone, live, sign });
  } catch {
    // The alert is an extra: a clock that cannot place the day leaves the answer as it was.
    return null;
  }
}

// ── Horoscopes ───────────────────────────────────────────────────────

type DailyFocus = 'general' | 'love' | 'career';
const SURFACE: Readonly<Record<DailyFocus, 'today' | 'love' | 'career'>> = { general: 'today', love: 'love', career: 'career' };

function publishedOn(window: HoroscopeWindow, sign: string, date: string, focus: DailyFocus): boolean {
  const readings = window.editions.find((edition) => edition.anchorDate === date)?.signs[sign as keyof HoroscopeWindow['editions'][number]['signs']];
  return readings?.[SURFACE[focus]]?.status === 'publishable';
}

/**
 * One next step after a horoscope: the same day's other readings that can be opened (never love under 18), and what a
 * birth date adds where the birth-date tools are offered (the personal week, or with one given the Year Ahead Score).
 * It never speaks of the next day, which the day's own look ahead covers.
 */
export function horoscopeNextStep(options: { window: HoroscopeWindow; sign: string; date: string; today: boolean; period: 'day' | 'week'; focus: DailyFocus; minor: boolean; birthDateGiven: boolean; offers: Pick<DelightOffers, 'birthTools' | 'yearScore'> }): string | null {
  const { window, sign, date, focus, minor, offers } = options;
  const tail = offers.birthTools && !options.birthDateGiven
    ? 'a birth date turns this into a personal forecast for your week'
    : offers.birthTools && offers.yearScore ? 'the same birth date can also score your year ahead out of 10' : null;
  const others = options.period === 'week' ? [] : (minor ? ['career'] : ['love', 'career']).filter((other) => other !== focus && publishedOn(window, sign, date, other as DailyFocus));
  const day = options.today ? 'Today' : 'The same day';
  const lead = others.length === 2
    ? `${day} also has a love reading and a career reading`
    : others.length === 1
      ? `${day}'s ${others[0]} reading looks at ${others[0] === 'love' ? 'relationships' : 'work'} under the same sky`
      : minor && options.period === 'day' ? "The week's reading shows the bigger picture" : null;
  if (!lead) return tail ? `${tail.charAt(0).toUpperCase()}${tail.slice(1)}.` : null;
  return `${lead}${tail ? `, and ${tail}` : ''}.`;
}

/**
 * What a day's horoscope adds after its own message, each in its own field: the 48-hour sky alert, in "your sign" when
 * the event is in the reading's sign (none for a day already gone, none the reading already names, and only the sign and
 * time of a new or full Moon the reading already mentions), and one next step. Under 18 both are softened like the
 * reading.
 */
export async function horoscopeExtras(options: {
  window: HoroscopeWindow;
  answer: { status: string; sign?: string; period: 'day' | 'week'; focus: DailyFocus; date: string; zone: string; reading?: { paragraphs: { text: string }[] }; why?: { facts: { text: string }[] } };
  said: readonly string[];
  minor: boolean;
  birthDateGiven: boolean;
}, context: DelightContext): Promise<{ skyAlert?: string; nextStep?: string }> {
  const { answer, minor } = options;
  if (answer.status !== 'available' || !answer.sign) return {};
  let skyAlert: string | null = null;
  if (answer.period === 'day') {
    const alert = await readingAlert(answer.date, answer.zone, context, answer.sign);
    skyAlert = alertLine(alert, [...(answer.reading?.paragraphs.map((paragraph) => paragraph.text) ?? []), ...(answer.why?.facts.map((fact) => fact.text) ?? []), ...options.said]);
  }
  const today = dateInZone(context.now, answer.zone) === answer.date;
  const next = horoscopeNextStep({ window: options.window, sign: answer.sign, date: answer.date, today, period: answer.period, focus: answer.focus, minor, birthDateGiven: options.birthDateGiven, offers: context.offers });
  return { ...(skyAlert ? { skyAlert: guarded(skyAlert, minor) } : {}), ...(next ? { nextStep: guarded(next, minor) } : {}) };
}

// ── Birth chart ──────────────────────────────────────────────────────

/**
 * How each rising sign comes across, each Sun sign runs, and each Moon sign feels: short, for one line. The line comes
 * just before the Sun's own reading (src/lib/interpretations.ts), so none of these repeats that reading's words.
 */
export const RISING_WAY: Readonly<Record<string, string>> = {
  aries: 'come across bold', taurus: 'come across calm', gemini: 'come across quick', cancer: 'come across approachable', leo: 'come across bright', virgo: 'come across composed',
  libra: 'come across easygoing', scorpio: 'come across private', sagittarius: 'come across open', capricorn: 'come across capable', aquarius: 'come across original', pisces: 'come across gentle',
};
export const SUN_WAY: Readonly<Record<string, string>> = {
  aries: 'move first', taurus: 'stay the course', gemini: 'chase new ideas', cancer: 'look after everyone close', leo: 'light up a room', virgo: 'make things work better',
  libra: 'weigh every side', scorpio: 'read between the lines', sagittarius: 'go looking for adventure', capricorn: 'climb steadily', aquarius: 'go your own way', pisces: 'follow your intuition',
};
export const MOON_WAY: Readonly<Record<string, string>> = {
  aries: 'act on feelings quickly', taurus: 'need steady ground', gemini: 'name feelings to settle them', cancer: 'keep home close', leo: 'glow when appreciated', virgo: 'calm yourself with order',
  libra: 'need things to be fair', scorpio: 'feel more than you show', sagittarius: 'need room to roam', capricorn: 'keep feelings private', aquarius: 'watch feelings from a step back', pisces: 'need quiet to recharge',
};

/** The element most of the counted planets are in, when one leads with four or more; null otherwise. */
function leadingElement(elements: Readonly<Record<string, number>>): string | null {
  const ranked = Object.entries(elements).sort((a, b) => b[1] - a[1]);
  return ranked[0] && ranked[0][1] >= 4 && (!ranked[1] || ranked[1][1] < ranked[0][1]) ? ranked[0][0] : null;
}

/**
 * A birth chart's first line, from the signs it settles: the big three with a birth time and place, the Sun and the
 * Moon (and the element that leads, when one does) without them, and on a day the Moon or the Sun changed sign, the
 * signs it could be with the birth time left to decide. Nothing is said that the chart does not settle.
 */
export function natalHeadline(data: Pick<NatalChartData, 'sun' | 'moon' | 'rising' | 'balance'>): string {
  const [sun, moon, rising] = [data.sun.sign, data.moon.sign, data.rising.sign];
  if (sun && moon && rising) return `${signName(sun)} Sun, ${signName(moon)} Moon, ${signName(rising)} rising: you ${RISING_WAY[rising]}, ${SUN_WAY[sun]}, and ${MOON_WAY[moon]}.`;
  if (sun && moon) {
    const element = leadingElement(data.balance.elements);
    return `${signName(sun)} Sun, ${signName(moon)} Moon: you ${SUN_WAY[sun]} and ${MOON_WAY[moon]}${element ? `, in a chart led by ${element}` : ''}.`;
  }
  if (sun) return `${signName(sun)} Sun, Moon in ${listOr(data.moon.possibleSigns.map(signName))}: you ${SUN_WAY[sun]}, and the birth time decides which Moon you have.`;
  const cusp = listAnd(data.sun.possibleSigns.map(signName));
  return moon
    ? `${cusp} cusp, ${signName(moon)} Moon: the birth time decides your Sun sign, and you ${MOON_WAY[moon]} either way.`
    : `Born on the ${cusp} cusp: the birth time decides both your Sun sign and your Moon sign.`;
}

/**
 * The step after a birth chart, said as what the chart cannot say yet: what a birth time, or a birthplace, adds when
 * it is missing; with both, that it shows the sky at birth and not the sky now, which this week's transits, the Year
 * Ahead Score where it is offered and, for an adult, a second birth date read against it.
 */
export function natalNextStep(data: Pick<NatalChartData, 'timeKnown' | 'placed' | 'under18'>, offers: Pick<DelightOffers, 'yearScore' | 'birthTools' | 'placeLookup'>): string {
  const gives = 'the rising sign and all twelve houses: how you come across, and where each planet does its work.';
  if (!data.timeKnown) return `A birth time and a birthplace add ${gives}`;
  if (!data.placed) return `A birthplace${offers.placeLookup ? ' (a town or city name is enough)' : ''} adds ${gives}`;
  const reads = [
    "this week's transits show when the moving planets line up with the planets in your chart",
    ...(offers.yearScore ? ['the Year Ahead Score rates the next twelve months out of 10'] : []),
    ...(data.under18 || !offers.birthTools ? [] : ['a second birth date sets it beside another chart']),
  ];
  const joined = reads.length < 3 ? reads.join(' and ') : `${reads.slice(0, -1).join(', ')}, and ${reads.at(-1)}`;
  return `A birth chart shows the sky at birth, not the sky now: ${joined}.`;
}

/** The chart with its first line and its next step in their own fields; the Sun's reading and what it cannot say are as worked out. */
export function withNatalDelight<T extends NatalChartData>(data: T, offers: DelightOffers): T {
  return { ...data, headline: guarded(natalHeadline(data), data.under18), nextStep: guarded(natalNextStep(data, offers), data.under18) };
}

// ── Compatibility ────────────────────────────────────────────────────

const ASPECT_WORD: Readonly<Record<string, string>> = { conjunction: 'conjunct', sextile: 'sextile', square: 'square', trine: 'trine', opposition: 'opposite' };
const DEFAULT_LABEL = /^Person [AB]$/u;
const PERSONAL = new Set(['Sun', 'Moon', 'Mercury', 'Venus', 'Mars']);
const HEADLINE_MAX = 140;

/**
 * A comparison's first line: the two Sun signs and how their elements meet, in the pair page's own words, and the
 * closest contact between the two charts, with how near exact it is. Names are used only when both people have one.
 * For friends, family or colleagues (0.7.4) the elements meet in the friendship line's own words, its opening
 * ("Quick and careful"), as the comparison gives it (./features/friendship-words.ts).
 */
export function compatibilityHeadline(data: Pick<CompatibilityData, 'a' | 'b' | 'signPair' | 'contacts' | 'relationship'>): string | null {
  const pair = data.a.sun && data.b.sun && data.signPair
    ? (data.a.sun === data.b.sun ? `Two ${signName(data.a.sun)} Suns` : `${signName(data.a.sun)} and ${signName(data.b.sun)}`)
    : null;
  const friendship = !!data.relationship && data.relationship !== 'partners';
  const chemistry = pair && data.signPair ? lowerFirst(data.signPair.element.note.split(friendship ? '.' : ':')[0].trim()) : null;
  // The closest contact that touches the Sun, the Moon or a personal planet in either chart; a link between two slow
  // planets says more about when two people were born than about the two of them.
  const byOrb = [...data.contacts].sort((a, b) => a.orb - b.orb);
  const closest = byOrb.find((contact) => PERSONAL.has(contact.aBody) || PERSONAL.has(contact.bBody)) ?? byOrb.find((contact) => !contact.generational) ?? byOrb[0];
  const named = !DEFAULT_LABEL.test(data.a.label) && !DEFAULT_LABEL.test(data.b.label) && data.a.label !== data.b.label;
  const contact = (withNames: boolean) => closest
    ? `${withNames ? `${data.a.label}'s ` : ''}${closest.aBody} ${ASPECT_WORD[closest.aspect]} ${withNames ? `${data.b.label}'s ` : ''}${closest.bBody}${closest.orb <= 0.1 ? ', almost exact' : closest.orb < 1 ? ', within a degree' : ''}`
    : null;
  const line = (withNames: boolean) => {
    const link = contact(withNames);
    if (pair && chemistry) return link ? `${pair}: ${chemistry}, and the closest link between them is ${link}.` : `${pair}: ${chemistry}.`;
    return link ? `The closest link between these two charts is ${link}.` : null;
  };
  const full = line(named);
  return full && full.length > HEADLINE_MAX && named ? line(false) : full;
}

/** The step after a comparison of two adults (there is no comparison otherwise): days together, a year ahead, or chart twins. */
export function compatibilityNextStep(data: Pick<CompatibilityData, 'a' | 'b'>, offers: Pick<DelightOffers, 'goodDays' | 'yearScore'>): string {
  const famous = [data.a, data.b].filter((person) => person.famous).length;
  if (famous === 2) return 'From here, either chart can be opened in full, planet by planet.';
  if (famous === 1) return `From here, Zodiacs can find the other famous people who share your Sun and Moon signs${offers.yearScore ? ', or score your own year ahead out of 10' : ''}.`;
  const days = offers.goodDays ? 'find the best days for a trip or a celebration together' : 'rate the days ahead for a celebration together';
  const more = offers.yearScore ? "score either person's year ahead out of 10" : "show which famous people share either chart's Sun and Moon signs";
  return `From here, Zodiacs can ${days}, or ${more}.`;
}

/**
 * One question for two friends, family members or colleagues to ask each other (0.7.4), by how the elements of their
 * two Suns meet, keyed as the Sun-sign friendship lines are (./features/explain.ts). Plain and kind, nothing about
 * romance, so it reads the same whoever the two are. A Sun that changes sign on the birth date gets the general one.
 */
const FRIEND_QUESTIONS: Readonly<Record<string, string>> = {
  'fire+fire': 'Who starts the plan, and who finishes it?',
  'earth+fire': 'When one of you wants to move fast, what does the other need first?',
  'air+fire': 'Which idea of yours would the other turn into an adventure?',
  'fire+water': 'What does each of you need after a hard day?',
  'earth+earth': 'Which routine would you never give up, and which would you trade?',
  'air+earth': 'What plan have you talked about for years and never started?',
  'earth+water': 'What do you count on each other for without saying so?',
  'air+air': 'What is the one thing you have never said to each other?',
  'air+water': 'Do you want advice right now, or company?',
  'water+water': 'Which small kindness from the other do you remember best?',
};
/**
 * The same for colleagues, by the same pairs of elements, about the work the two share: two people who work together
 * are not asked what they have never said to each other, or what they need after a hard day.
 */
export const COLLEAGUE_QUESTIONS: Readonly<Record<string, string>> = {
  'fire+fire': 'On a shared project, who gets it started and who gets it finished?',
  'earth+fire': 'Before a deadline, who speeds up and who double-checks?',
  'air+fire': 'Which idea from the other would you most like to try first?',
  'fire+water': 'When plans change, do you want a quick heads-up or time to think it over?',
  'earth+earth': 'Which work habit would you never give up, and which would you happily drop?',
  'air+earth': 'Which idea has sat on the list for ages, and what would it take to start it?',
  'earth+water': 'What do you count on the other to handle without asking?',
  'air+air': 'Which meeting could have been a two-line message?',
  'air+water': 'When a problem comes up, do you want a fix right away or a minute to think?',
  'water+water': 'Which small kindness from the other made your week easier?',
};
const FRIEND_QUESTION_UNSETTLED = 'What first made you friends?';
/** The same for family or colleagues, who are not asked what made them friends. */
const FAMILY_OR_COLLEAGUES_QUESTION_UNSETTLED = 'What does the other do well that you have never told them?';
const elementOf = (slug: string | null) => (slug ? SIGNS.find((sign) => sign.slug === slug)?.element ?? null : null);

/** The question for two people who are not partners, from their two Suns' elements: colleagues get their own. */
export function friendQuestion(data: Pick<CompatibilityData, 'a' | 'b' | 'relationship'>): string {
  const a = elementOf(data.a.sun);
  const b = elementOf(data.b.sun);
  const unsettled = data.relationship === 'family' || data.relationship === 'colleagues' ? FAMILY_OR_COLLEAGUES_QUESTION_UNSETTLED : FRIEND_QUESTION_UNSETTLED;
  const questions = data.relationship === 'colleagues' ? COLLEAGUE_QUESTIONS : FRIEND_QUESTIONS;
  return (a && b && questions[[a, b].sort().join('+')]) || unsettled;
}

/**
 * The comparison with its first line and its next step in their own fields, and, for friends, family or colleagues,
 * one question for the two to ask each other; the score's own headline and the notes are as worked out. A comparison
 * with a famous person carries no question, since the two cannot ask each other anything (0.7.4).
 */
export function withCompatibilityDelight<T extends CompatibilityData>(data: T, offers: DelightOffers): T {
  const headline = compatibilityHeadline(data);
  const question = data.relationship && data.relationship !== 'partners' && !data.a.famous && !data.b.famous ? friendQuestion(data) : null;
  return { ...data, ...(headline ? { headline } : {}), nextStep: compatibilityNextStep(data, offers), ...(question ? { question } : {}) };
}

// ── Year Ahead Score ─────────────────────────────────────────────────

const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const monthName = (month: string) => `${MONTH_NAMES[Number(month.slice(5, 7)) - 1]} ${month.slice(0, 4)}`;
const isSelf = (data: YearScoreData) => data.status === 'found' && data.subject?.kind === 'self' && data.score !== null;

/** A person's own year in one line: the score out of 10, the year's label, the month to lean into and the one to pace (./year-headline.ts). */
export function yearScoreHeadline(data: YearScoreData): string | null {
  const parts = isSelf(data) ? yearHeadlineParts(data) : null;
  if (!parts) return null;
  return parts.months ? `${parts.score}: ${parts.months}.` : `${parts.score}.`;
}

/** The run of strong months around the best one: each within a point and a half of it and at least 6.5. */
export function strongestStretch(months: readonly { month: string; score: number }[], best: string): string[] {
  const at = months.findIndex((row) => row.month === best);
  if (at === -1) return [best];
  const floor = Math.max(6.5, months[at].score - 1.5);
  let [start, end] = [at, at];
  while (start > 0 && months[start - 1].score >= floor) start -= 1;
  while (end < months.length - 1 && months[end + 1].score >= floor) end += 1;
  return months.slice(start, end + 1).map((row) => row.month);
}

/** The step after a person's own year: its strongest stretch, read through their transits and, where offered, good days. */
export function yearScoreNextStep(data: YearScoreData, offers: Pick<DelightOffers, 'goodDays'>): string | null {
  if (!isSelf(data) || !data.best) return null;
  const stretch = strongestStretch(data.months, data.best.month);
  const [opens, closes] = [stretch[0], stretch.at(-1)!];
  const span = stretch.length > 1
    ? `Your strongest stretch runs from ${opens.slice(0, 4) === closes.slice(0, 4) ? MONTH_NAMES[Number(opens.slice(5, 7)) - 1] : monthName(opens)} to ${monthName(closes)}`
    : 'That month is your high point';
  const look = offers.goodDays ? 'your transits for those weeks, and the best days in them to launch, travel or move, show where to aim it' : 'your transits for those weeks show where to aim it';
  return `${span}: ${look}.`;
}

/**
 * A person's own year gets its headline, which names the month to lean into and the one to pace, so the summary's
 * sentence naming them (src/ai-tools/features/year-score.ts) gives way to it and the two are never both said; the next
 * step has its own field. A named figure's answer is returned as it is (ZOD-12).
 */
export function withYearScoreDelight<T extends YearScoreData>(data: T, offers: DelightOffers): T {
  const headline = yearScoreHeadline(data);
  if (!headline) return data;
  const step = yearScoreNextStep(data, offers);
  const months = data.best && data.hardest ? ` ${data.best.name} is the year's strongest month and ${data.hardest.name} its most demanding, so lean into the first and pace yourself through the second.` : null;
  const minor = data.under18;
  const summary = data.summary ? (months ? data.summary.replace(months, '') : data.summary) : null;
  return {
    ...data,
    summary: summary === null ? null : guarded(summary, minor),
    headline: guarded(headline, minor),
    ...(step ? { nextStep: guarded(step, minor) } : {}),
  };
}

// ── Good days ────────────────────────────────────────────────────────

const CLEAR_GOOD = new Set(['A strong day for it', 'A good day for it']);
const ARTICLE_LEAD = /^(?:A|An|The) /u;

/**
 * The best day in one line, only when it is a clearly good day: the day, the goal, its score and its own first
 * reason. With no day, or only mixed ones, there is no line.
 */
export function goodDaysHeadline(data: Pick<GoodDaysData, 'best' | 'goal' | 'goalLabel' | 'zone'>, now: Date): string | null {
  const top = data.best[0];
  if (!top || !CLEAR_GOOD.has(top.verdict)) return null;
  const year = top.date.slice(0, 4) === dateInZone(now, data.zone).slice(0, 4) ? '' : ` ${top.date.slice(0, 4)}`;
  const day = `${dayLabel(top.date)}${year}`;
  const forWhat = GOAL_RULES[data.goal]?.forWhat ?? `for ${data.goalLabel.toLowerCase()}`;
  const first = top.reason.split(/\.\s/u)[0].replace(/\.$/u, '');
  const reason = ARTICLE_LEAD.test(first) ? lowerFirst(first) : first;
  const whole = `${day} stands out ${forWhat}, at ${top.score} out of 100: ${reason}.`;
  return whole.length <= HEADLINE_MAX ? whole : `${day} stands out ${forWhat}, at ${top.score} out of 100.`;
}

export function withGoodDaysDelight<T extends GoodDaysData>(data: T, now: Date): T {
  const headline = goodDaysHeadline(data, now);
  return headline ? { ...data, headline } : data;
}

// ── A famous chart ───────────────────────────────────────────────────

/** The step after a famous chart: the reader's own chart beside it, or the famous people who share their signs. */
export function famousNextStep(name: string): string {
  return `With your own birth date, Zodiacs can compare your chart with ${name}'s or find the famous people who share your Sun and Moon signs.`;
}

export function withFamousDelight(data: FamousChartData): FamousChartData {
  return data.found ? { ...data, nextStep: famousNextStep(data.person.name) } : data;
}

// ── Personal readings: the sky alert ─────────────────────────────────

export async function withDayAlert(data: PersonalDayData, context: DelightContext): Promise<PersonalDayData> {
  const sentence = alertLine(await readingAlert(data.date, data.zone, context), [data.theme, data.moon.line, ...data.contacts.map((contact) => contact.line)]);
  return sentence ? { ...data, skyAlert: guarded(sentence, data.under18) } : data;
}

export async function withRetrogradeAlert(data: RetrogradeForMeData, context: DelightContext): Promise<RetrogradeForMeData> {
  const alert = await readingAlert(null, data.timeZone, context);
  // A station of a planet this answer follows is already in its loop, with its date and degree.
  const followed = alert?.kind === 'station' && data.periods.some((period) => period.planet === alert.body
    && [period.stationRetrograde.utc, period.stationDirect.utc].some((utc) => Math.abs(Date.parse(utc) - Date.parse(alert.at)) < 86_400_000));
  const sentence = followed ? null : alertLine(alert, [data.summary, ...data.periods.map((period) => period.reading)]);
  return sentence ? { ...data, skyAlert: sentence } : data;
}

export async function withTransitsAlert(data: PersonalTransitsData, context: DelightContext): Promise<PersonalTransitsData> {
  const sentence = alertLine(await readingAlert(data.from, data.zone, context), [...data.contacts.map((contact) => contact.line), ...data.highlights.map((highlight) => highlight.line)]);
  return sentence ? { ...data, skyAlert: guarded(sentence, data.under18) } : data;
}

// ── One entry for executeAiTool ──────────────────────────────────────

/**
 * The answer as the hosted tools give it, once calculated: each tool's additions above, and the explainer's welcome
 * in place of "no explainer for that topic" when the topic is a greeting. Every other tool's answer comes back as it
 * was. A get_horoscope answer gets its extras where its message is put together (horoscopeExtras).
 */
export async function delightAnswer(tool: string, data: unknown, links: Link[], context: DelightContext): Promise<{ data: unknown; links: Link[] }> {
  switch (tool) {
    case 'get_natal_chart': return { data: withNatalDelight(data as NatalChartData, context.offers), links };
    case 'get_compatibility': return { data: 'score' in (data as object) ? withCompatibilityDelight(data as CompatibilityData, context.offers) : data, links };
    case 'get_year_score': return { data: withYearScoreDelight(data as YearScoreData, context.offers), links };
    case 'find_good_days': return { data: withGoodDaysDelight(data as GoodDaysData, context.now), links };
    case 'get_famous_chart': return { data: withFamousDelight(data as FamousChartData), links };
    case 'get_personal_day': return { data: await withDayAlert(data as PersonalDayData, context), links };
    case 'get_retrograde_for_me': return { data: await withRetrogradeAlert(data as RetrogradeForMeData, context), links };
    case 'get_personal_transits': return { data: await withTransitsAlert(data as PersonalTransitsData, context), links };
    case 'explain_astrology': {
      const explained = data as ExplainData;
      return isGreeting(explained.query) ? welcomeExplainer(explained.query, context.offers, context.origin) : { data, links };
    }
    default: return { data, links };
  }
}
