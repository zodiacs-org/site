/**
 * The words of the 2027 almanac (src/pages/2027-yearbook/, the
 * Yearbook2027 island), one object per language. English lives here and is
 * the shape every other language fills (AlmanacWords); Spanish, Brazilian
 * Portuguese, French, Italian and German live in ./copy-{es,pt,fr,it,de}.ts
 * and register themselves with defineAlmanacWords when imported, so a page
 * and its island carry only the language they show. almanacWords(locale)
 * hands back a language's words and refuses one that was never imported,
 * rather than let English stand in on another language's page.
 * Engine-free and storage-free, and free of imports that run: the share
 * function loads this file as it is (./share.ts).
 *
 * House rules for this copy: plain, calm and specific, in the register of
 * src/lib/interpretations.ts; no em or en dashes; no health, money, betting
 * or guarantees; nothing about tokens or markets. The technical workings sit
 * one tap behind each plain takeaway ("The sky behind January").
 *
 * Two sets: ALMANAC_WORDS may appear in any build; CHECKOUT_WORDS
 * (./copy-checkout.ts) appear only while the checkout is switched on
 * (PUBLIC_YEARBOOK_CHECKOUT_ENABLED=1). With it off, as every build is until
 * the owner switches it on, the page is the January edition, complete on its
 * own: no price, no payment and nothing framed as locked or as a preview
 * (docs/positioning/site.md).
 */
import type { DriverTone } from '../year-score/reading';
import type { ScoreTier } from '../year-score/tier';
import type { ScorePoint, SlowPlanet } from '../year-score/core';
import type { DayTemplates } from './day-words';
import type { AlmanacLocale } from './edition';

export type MonthCharacter = 'focus' | 'balanced' | 'reset';

const cap = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

const NUMBER_WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
/** "five" for 5, as a sentence counts things; digits from 13 on. */
export function numberWord(count: number): string {
  return NUMBER_WORDS[count] ?? String(count);
}

/** "a", "a and b", "a, b and c". */
export function list(items: readonly string[]): string {
  return items.length <= 1 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`;
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/** The month's strongest slow-planet contact, as the sentences about it take it. */
/** The share panel's words on a translated page (src/components/yearbook/CoverShare.tsx). */
export interface AlmanacShareWords {
  /** Under the preview before a card is made: where it is made and what it leaves out. */
  note: string;
  make: string;
  making: string;
  share: string;
  save: string;
  copyLink: string;
  preparing: string;
  ready: string;
  failed: string;
  shared: string;
  saved: string;
  notShared: string;
  linkShared: string;
  linkCopied: string;
  /** Said when the link can be neither shared nor copied. */
  linkIs: (url: string) => string;
}

export interface AlmanacLead {
  planet: SlowPlanet;
  aspect: string;
  point: ScorePoint;
  tone: DriverTone;
}

/** A run of words on the page with links in it: plain text, or the words of a link to one of the site's three calculations. */
export type AlmanacLinkedText = readonly (string | { to: 'year-score' | 'year-sky' | 'good-days'; text: string })[];

/** "January 12" for 2027-01-12. */
export function dayName(date: string): string {
  return `${MONTHS[Number(date.slice(5, 7)) - 1]} ${Number(date.slice(8, 10))}`;
}

/** "Tuesday, January 12" for 2027-01-12. */
export function weekdayName(date: string): string {
  return `${WEEKDAYS[new Date(`${date}T12:00:00Z`).getUTCDay()]}, ${dayName(date)}`;
}

/** "January 6, 12 and 25": days of one month, in order. */
export function dayList(dates: readonly string[]): string {
  const sorted = [...dates].sort();
  if (!sorted.length) return '';
  const days = sorted.map((date) => String(Number(date.slice(8, 10))));
  return `${MONTHS[Number(sorted[0].slice(5, 7)) - 1]} ${list(days)}`;
}

/** A month's character, from its pace on the Year Ahead Score's own cut points (src/lib/year-score/tier.ts). */
export function monthCharacter(score: number): MonthCharacter {
  if (score >= 6.5) return 'focus';
  if (score < 3.5) return 'reset';
  return 'balanced';
}

const POINT_WORDS: Record<ScorePoint, string> = {
  Sun: 'sense of direction',
  Moon: 'home life and moods',
  Mercury: 'plans and conversations',
  Venus: 'closeness and what you value',
  Mars: 'energy and drive',
};

const LEAD_VERB: Record<DriverTone, Record<string, string>> = {
  support: { conjunction: 'meets', sextile: 'supports', trine: 'supports', square: 'meets', opposition: 'meets' },
  mixed: { conjunction: 'stretches', sextile: 'stretches', trine: 'stretches', square: 'stretches', opposition: 'stretches' },
  pressure: { conjunction: 'presses on', sextile: 'presses on', trine: 'presses on', square: 'presses on', opposition: 'pulls against' },
};

const LEAD_PHRASE: Record<SlowPlanet, Record<DriverTone, string>> = {
  Jupiter: { support: 'room to grow, and help that comes easily', mixed: 'growth that asks for restraint', pressure: 'growth that asks for restraint' },
  Saturn: { support: 'steady work that holds', mixed: 'steady work that holds', pressure: 'a stretch that rewards patience and follow through' },
  Uranus: { support: 'openings for changes you choose', mixed: 'change that keeps plans flexible', pressure: 'change that asks you to keep plans flexible' },
  Neptune: { support: 'a softer, more imaginative stretch', mixed: 'details that want a second check', pressure: 'details that want a second check before you commit' },
  Pluto: { support: 'steady change from the ground up', mixed: 'deep change that takes its time', pressure: 'a time to let go of what no longer fits' },
};

const REFLECTION: Record<ScorePoint | 'none', Record<DriverTone, string>> = {
  Sun: {
    support: 'What would you put your name to this month if you trusted the timing?',
    mixed: 'Where would a smaller step serve you better than a big one?',
    pressure: 'Which one commitment deserves your steady effort, and what can wait?',
  },
  Moon: {
    support: 'What makes home feel easy right now, and how can you keep more of it?',
    mixed: 'What does a good evening at home look like this month?',
    pressure: 'Where do you need more rest, and what would make room for it?',
  },
  Mercury: {
    support: 'Which conversation or plan is ready to move?',
    mixed: 'Which plan needs one more conversation before it moves?',
    pressure: 'What needs a second read before you send it?',
  },
  Venus: {
    support: 'Who or what do you want to give more of your time to?',
    mixed: 'What do you enjoy that you have been putting off?',
    pressure: 'What do you value enough to protect when time is short?',
  },
  Mars: {
    support: 'Where will your energy do the most good this month?',
    mixed: 'Where is a steady pace better than a sprint?',
    pressure: 'Where can you pace your effort instead of pushing?',
  },
  none: {
    support: 'What small habit would make this month feel steady?',
    mixed: 'What deserves a start this month, and what deserves a finish?',
    pressure: 'What could you set down this month to make room?',
  },
};

const CHARACTER_TONE: Record<MonthCharacter, DriverTone> = { focus: 'support', balanced: 'mixed', reset: 'pressure' };

/** The Year Ahead Score's word for each aspect in a contact's name (src/lib/year-score/reading.ts). */
const DRIVER_ASPECT: Record<string, string> = { conjunction: 'conjunct', sextile: 'sextile', square: 'square', trine: 'trine', opposition: 'opposite' };

/** As Your 2027 sky says it (src/lib/year-sky/copy.ts, unknownTime), kept here so the island does not load that copy up front. */
const UNKNOWN_TIME = 'Without a birth time the chart is set for noon on the birth date, so dates can be a day out, and the Moon, rising degree and houses are left out.';

/** The one question both builds ask the same way (./copy-checkout.ts asks it too). */
export const FORECAST_FAQ = {
  q: 'Is this a forecast of events?',
  a: 'No. It reads the year the way astrology reads timing: which days the tradition counts as good for starting things, and which weeks it reads as better for slowing down. It never names a diagnosis, a price or a single event, and practical things come first.',
};

/** Words any build may show. */
export const ALMANAC_WORDS = {
  pageTitle: 'Your 2027 Almanac: Personal Timing and Calendar',
  pageDescription: 'Your 2027 almanac, from your birth chart: January’s focus days, turning points and reset days, with a calendar file and a print edition, calculated in your browser.',
  kicker: 'The 2027 almanac',
  heroTitle: 'Your 2027 almanac',
  heroLede: 'A personal timing calendar for January 2027: your days to start things, your days to rest and the turning points in between. Read from your birth chart and calculated in your browser.',
  /** The hero's one button: down to the chart chooser, which it opens. */
  heroCta: 'Open your free January 2027',
  noscript: 'The almanac is worked out in the page and needs JavaScript. The twelve chapters below work without it.',

  // ── Whose year ───────────────────────────────────────────────────────
  chooserTitle: 'Whose year shall we open?',
  chooserSaved: 'Saved chart',
  savedLede: (name: string | null) => (name ? `From your saved chart, ${name}.` : 'Pick one of your saved charts.'),
  enterOther: 'Enter other birth details',
  useSaved: 'Use a saved chart',
  enterLede: 'You need a birth date and a birthplace. Add the birth time too if you know it.',
  enterButton: 'Enter birth details',
  open: 'Open January',
  openFull: 'Open my 2027',
  working: 'Working out the year…',
  cancel: 'Cancel',
  error: 'The almanac could not be worked out. Check the details and try again.',
  savedRemoved: 'That saved chart changed while the year was being read. Try again.',
  saveHint: 'Saving a chart lets you come back without typing again.',
  saveChart: 'Save a chart',
  privacy: 'Your almanac is worked out on this device. Your birth details are not sent, stored or put in any link.',

  // ── The cover ────────────────────────────────────────────────────────
  coverTitle: 'Your 2027',
  coverSigns: (signs: { sun: string | null; moon: string | null; rising: string | null }) => [
    signs.sun ? `Sun in ${cap(signs.sun)}` : '',
    signs.moon ? `Moon in ${cap(signs.moon)}` : '',
    signs.rising ? `${cap(signs.rising)} rising` : '',
  ].filter(Boolean).join(' · '),
  /** The three placements, each beside its sign's disc on the cover and on the story card. */
  coverPlacements: { sun: 'Sun', moon: 'Moon', rising: 'Rising' },
  /** The story card's caption over the year's eclipses. Mercury's caption is ribbonKey.mercury. */
  coverEclipses: 'Eclipses',
  yearScoreLabel: 'Year score',
  outOfTen: 'of 10',
  /**
   * The cover's summary for each tier, in the almanac's own words: the Year
   * Ahead Score's (src/lib/year-score/tier.ts) points at "the months below",
   * which the cover has no need of. True of either edition.
   */
  coverTier: {
    open: 'The slow planets mostly help your chart across 2027. Tradition reads a year like this as a good window to start things and build.',
    supportive: 'More of the slow planets’ weather helps your chart than presses on it across 2027. A good year to build on what already works.',
    balanced: 'Support and pressure arrive in about equal measure across 2027, each leading in its own months.',
    pressure: 'The slow planets ask more of your chart than they give across 2027. Astrology reads this as a year for patience and follow through: steady work, simple plans and rest taken seriously.',
    'heavy-pressure': 'The slow planets press hard on your chart across 2027. Tradition reads this as a demanding year: keep commitments clear and let patient work do the building.',
  } as Record<ScoreTier['key'], string>,
  yearScoreNote: 'Scored from 0 to 10, where 5 is an ordinary year.',
  /** The cover's basis, with the reading's confidence beside it rather than beside the score or the tier. */
  coverBasis: (confidence: number, timeKnown: boolean) => `Read from the slow planets’ contacts to your Sun, ${timeKnown ? 'Moon, ' : ''}Mercury, Venus and Mars across 2027. Reading confidence ${confidence}%.`,
  unknownTime: UNKNOWN_TIME,
  briefTitle: 'The year in brief',
  allYearTitle: 'All year long',
  paceTitle: 'Pace by month',
  paceLede: 'Each month from 0 to 10. Above 6.5 more of the sky helps than presses; under 3.5 more presses than helps.',
  /** The January edition's ribbon: every month's pace, January's page below it, and the dates the other months share. */
  paceLedeJanuary: 'Each month from 0 to 10, where 5 is an ordinary month, with the eclipses and Mercury’s retrogrades of 2027. January’s page is below; choose another month for the dates everyone shares in it.',
  ribbonLabel: 'Pace by month across 2027, with the year’s eclipses and Mercury’s retrogrades',
  ribbonMonths: 'The months of 2027',
  ribbonMonth: (name: string, score: string, character: string) => `${name}: pace ${score} of 10, ${character}`,
  ribbonShared: (name: string) => `${name}: the dates everyone shares`,
  /** The ribbon's bars and marks, as its key names them: a bar's style says the month's character, never its season's hue. */
  ribbonKey: {
    focus: 'Focus month',
    even: 'Even month',
    reset: 'Reset month',
    solar: 'Solar eclipse',
    lunar: 'Lunar eclipse',
    mercury: 'Mercury retrograde',
  },
  /** "Capricorn season": the sign the Sun holds for most of the month. */
  season: (sign: string) => `${cap(sign)} season`,
  /** The cover line sits behind this, closed, so the tools stay short for anyone not printing a gift. */
  dedicationToggle: 'Add a gift line to the printed cover (optional)',
  dedicationLabel: 'A line for the printed cover',
  dedicationHelp: 'Optional, for a printed gift. It goes on the cover only.',
  dedicationPlaceholder: 'For Sam',
  januaryLabel: 'January edition',
  fullLabel: 'Full edition',
  /** The shortcuts under the cover, so nobody scrolls past twelve months to export or share. */
  jumpLabel: 'Shortcuts',
  jumpCalendar: 'Add to calendar',
  jumpPrint: 'Print / PDF',
  jumpShare: 'Share cover',

  // ── Calendar and print ───────────────────────────────────────────────
  toolsTitle: 'Calendar and print',
  calendarButton: (full: boolean): string => (full ? 'Add 2027 to my calendar' : 'Add January to my calendar'),
  printButton: 'Print or save as PDF',
  /** As the file is written (src/lib/yearbook/calendar.ts): the month notes on the 1st carry no reminder. */
  calendarNote: (filename: string) => `The file is called ${filename}. Most calendar apps import it with a double tap or from their import menu. Focus days, reset days and turning points each have a reminder the day before.`,
  calendarDone: 'Calendar file saved. Open it to add the events to your calendar app.',
  /** Both follow the edition in hand: the January edition holds January alone. */
  toolsWaiting: (full: boolean): string => (full
    ? 'The calendar file and the print edition are ready once every month’s days are worked out.'
    : 'The calendar file and the print edition are ready once January’s days are worked out.'),
  printNote: (full: boolean): string => (full
    ? 'The print edition is set for white paper: the cover, then each month on a page of its own.'
    : 'The print edition is set for white paper: the cover, then January on a page of its own, then the dates the rest of the year shares.'),
  fileNote: 'Neither the calendar file nor the print edition carries a birth date, time or place, and the cover line is printed only if you write one.',

  // ── The cover card to share (./share.ts, ./cover-card.ts) ────────────
  shareTitle: 'Share your 2027 cover',
  shareLede: 'A cover card of your 2027 score, sky emblem and signs, ready to post or send. It shows no name, dedication or birth details.',
  /** The words shared with the link: "My 2027 almanac: 6.6 of 10, a supportive year". */
  shareText: (score: string, tier: string) => `My 2027 almanac: ${score} of 10, ${tier}`,
  /** The link preview's running head, drawn in capitals, and its title: the sender's own year. */
  shareImageKicker: '2027 almanac',
  shareImageTitle: 'My 2027',
  /** The card's basis, with the reading's confidence label beside it and apart from the score and the tier: "Slow planets across 2027 · Reading confidence 70%". */
  shareBasis: (confidence: string) => `Slow planets across 2027 · ${confidence}`,

  // ── A month ──────────────────────────────────────────────────────────
  monthTitle: (name: string) => `${name} 2027`,
  character: { focus: 'A focus month', balanced: 'An even month', reset: 'A reset month' } as Record<MonthCharacter, string>,
  pace: (score: string) => `Pace ${score} of 10`,
  turnsTitle: 'Turning points',
  /** The key under a month's rhythm strip: the strip's own marks, named. */
  stripKey: { focus: 'Focus day', reset: 'Reset day', turn: 'Turning point' },
  turnsEmpty: 'Nothing large lands on your chart this month. The shared sky still applies.',
  sharedTag: 'Shared sky',
  focusTitle: 'Focus days',
  focusLede: 'The clearest days to start things or push them forward, by the traditional rules for choosing a day.',
  focusEmpty: 'No day this month reads clearly well for a start; tradition would wait for a better window.',
  resetTitle: 'Reset days',
  resetLede: 'Days tradition keeps clear of new starts. Good for review, rest and finishing.',
  resetEmpty: 'No day this month stands out as one to keep clear.',
  daysPending: 'Working out this month’s days…',
  fillingMonth: (name: string, done: number) => `Working out ${name}: ${done} of 12 months ready.`,
  daysFailed: 'The focus and reset days could not be worked out for this month. The rest of the month stands.',
  reflectionTitle: 'A question for the month',
  mechanicsTitle: (name: string) => `The sky behind ${name}`,
  underWay: 'Under way as the year opens',
  /** A shared date with a label of its own, such as a station: "Mercury turns retrograde". `title` is the moment's own. */
  sharedTitle: (body: string, label: string, _title: string) => `${body} ${label}`,
  /** The print edition's running head, over each month's page. */
  runningHead: 'Your 2027 almanac',

  // ── The Meridian Plate (the hero's instrument) ───────────────────────
  plateMonths: 'The twelve months of 2027',
  plateRest: (eclipses: number, loops: number) => `The sky of 2027: ${numberWord(eclipses)} eclipses and ${numberWord(loops)} Mercury retrogrades. Choose a month to see its dates.`,

  // ── The example January in the hero ──────────────────────────────────
  specimenChip: 'An example',
  specimenLabel: 'An example January 2027 from the almanac',
  /** The example's three groups, one plain line each: what the days are for. */
  specimenFocus: 'Good for new starts.',
  specimenReset: 'Good for rest and review.',
  specimenTurn: 'Turning point',
  /** The example's basis: its chart, then how much birth detail its reading used. */
  specimenBasis: (signs: string, confidence: number) => `${signs}. Reading confidence ${confidence}%.`,

  // ── The rest of the year ─────────────────────────────────────────────
  appendixTitle: 'The rest of 2027',
  appendixLede: 'The dates everyone shares from February to December, on your own clock.',
  chaptersLede: 'The dates everyone shares in 2027, month by month and by UTC day. Inside your almanac they move to your own clock.',
  /** What the reader's own January adds to the dates everyone shares, on January's card. */
  chapterJanuary: 'In your almanac, January also holds your pace, your focus and reset days, the turning points that land on your chart and a question for the month.',
  chapterOpen: 'Open your January',
  chapterQuiet: 'A quiet month in the shared sky.',

  // ── The page's questions, and the Year Ahead Score page's link ───────
  faq: [
    {
      q: 'What is in your January 2027?',
      a: 'Your January in full: the month’s pace, the turning points that land on your chart, three focus days, the reset days, a question for the month, a calendar file and a print edition.',
    },
    {
      q: 'Do my birth details leave this device?',
      a: 'No. Your almanac is worked out on this device, from a chart saved in this browser or the details you type. Your birth details are not sent, stored or put in any link.',
    },
    { q: 'What if I do not know my birth time?', a: `Leave the time out: a birth date and a birthplace are enough. ${UNKNOWN_TIME}` },
    {
      q: 'Can I print it or add it to my calendar?',
      a: 'Yes. Print it or save it as a PDF from your browser, set for white paper: the cover, then January on a page of its own, then the dates the rest of the year shares. The calendar file puts January’s pace, focus days, reset days and turning points in your calendar app. Neither carries a birth date, time or place.',
    },
    FORECAST_FAQ,
  ],
  yearScoreSection: {
    title: 'Your January 2027',
    text: 'reads your January 2027 with this score and adds the turning points that land on your chart, your focus and reset days, a calendar file and a print edition, calculated in your browser.',
  },

  // ── The calendar file ────────────────────────────────────────────────
  calendarName: 'Zodiacs.org · My 2027 almanac',
  monthEvent: (name: string, score: string) => `${name}: pace ${score} of 10`,
  focusEvent: 'Focus day',
  resetEvent: 'Reset day',
  calendarForecast: 'Dates are computed; what they mean is astrology’s forecast, not a guarantee.',
  calendarMore: (url: string) => `More: ${url}`,

  // ── The sky behind the month ─────────────────────────────────────────
  mechanicsPace: (score: string, support: string, pressure: string) => `Pace ${score} of 10, from the slow planets’ daily contacts to your Sun, Moon, Mercury, Venus and Mars: average support ${support}, average pressure ${pressure}. An ordinary month scores about 5.`,
  mechanicsLead: (title: string, span: { from: string; to: string; peak: string } | null) => (span
    ? `Strongest contact: ${title}, in orb from ${span.from} to ${span.to} and closest on ${span.peak}.`
    : `Strongest contact: ${title}.`),
  mechanicsNoLead: 'No slow planet comes within orb of your Sun, Moon, Mercury, Venus or Mars this month.',
  mechanicsPersonal: 'Your chart adds the Moon’s sign against your Sun sign, and the exact contacts of Venus, Mars, Jupiter and Saturn to your Sun and Venus, and to your Moon when the birth time is known.',
  mechanicsZone: (zone: string) => `Days are counted on your own clock, in the ${zone} time zone.`,
  mechanicsTurns: 'Slow planets stay close for weeks on either side of an exact date, so read each turning point as a season with a peak.',

  // ── The language itself ──────────────────────────────────────────────
  locale: 'en' as AlmanacLocale,
  monthNames: MONTHS as readonly string[],
  /** "Jan": the ribbon's axis, the lens lines and the plate's cursor. */
  monthShort: MONTHS.map((month) => month.slice(0, 3)) as readonly string[],
  /** "J": the plate's bezel and the cover card's strip. */
  monthInitials: MONTHS.map((month) => month.charAt(0)) as readonly string[],
  dayName,
  weekdayName,
  dayList,
  list,
  /** "Jan 10": a lens line's day, before its title. */
  shortDay: (date: string) => `${MONTHS[Number(date.slice(5, 7)) - 1].slice(0, 3)} ${Number(date.slice(8, 10))}`,
  /** "6 Feb": the date under the plate's cursor, as a pattern the plate fills from the short months. */
  cursorPattern: '{day} {month}',
  /** "6.4" as the language writes a decimal. */
  decimal: (value: string) => value,
  signName: (sign: string) => cap(sign),

  // ── The reading's own sentences ──────────────────────────────────────
  characterSentence,
  leadSentence,
  daysSentence,
  reflection,
  /** The strongest contact, as the Year Ahead Score names it (src/lib/year-score/reading.ts, driverTitle): "Saturn square your Sun". */
  driverTitle: (lead: Pick<AlmanacLead, 'planet' | 'aspect' | 'point'>) => `${lead.planet} ${DRIVER_ASPECT[lead.aspect] ?? lead.aspect} your ${lead.point}`,
  /** The year's tier, as the Year Ahead Score names it (src/lib/year-score/tier.ts); yearbook.test.ts holds the two equal. */
  tierLabel: {
    open: 'A wide open year',
    supportive: 'A supportive year',
    balanced: 'A balanced year',
    pressure: 'A year of steady pressure',
    'heavy-pressure': 'A year of heavy pressure',
  } as Record<ScoreTier['key'], string>,
  /** The tier inside a sentence: "My 2027 almanac: 6.6 of 10, a supportive year". */
  tierInline: {
    open: 'a wide open year',
    supportive: 'a supportive year',
    balanced: 'a balanced year',
    pressure: 'a year of steady pressure',
    'heavy-pressure': 'a year of heavy pressure',
  } as Record<ScoreTier['key'], string>,
  /** A month's character inside the ribbon's spoken label: "January: pace 6.4 of 10, a focus month". */
  characterInline: { focus: 'a focus month', balanced: 'an even month', reset: 'a reset month' } as Record<MonthCharacter, string>,
  /** "Reading confidence 70%", exactly as src/ai-tools/reading-confidence.ts writes it. */
  confidence: (value: number) => `Reading confidence ${value}%`,
  /** What the label means (src/lib/reading-confidence-note.ts, CONTACT_CONFIDENCE_NOTE; held equal by yearbook.test.ts). */
  confidenceNote: 'Reading confidence says how much birth detail the reading used: 40% for a Sun sign alone, 55% for a date alone, 70% for a date, time and place. It is not the chance that anything happens. A contact within one degree adds five.',
  confidenceQuestion: 'What does reading confidence mean?',

  // ── The good day finder's sentences ──────────────────────────────────
  /** The finder's word for a focus day with a caution (GOOD_DAY_VERDICTS.mixed in src/lib/good-days/find.ts). */
  focusCaution: 'A mixed day',
  /** src/lib/good-days/goals.ts, GOOD_DAYS_NOTE. */
  goodDaysNote: 'Days read by the traditional rules of electional astrology: the Moon, the void-of-course Moon, retrogrades, eclipses and the Moon\'s aspects that day.',
  /**
   * A day's reason, a period line and a note, as the finder writes them.
   * English prints them as they are; every other language says them again
   * from its own templates (./day-words.ts), which `days` holds.
   */
  dayReason: (reason: string, _kind: 'focus' | 'reset') => reason,
  dayPeriod: (line: string) => line,
  dayMessage: (message: string) => message,
  days: null as DayTemplates | null,
  /**
   * Romantic wording a reading for someone under 18 leaves out, as [found,
   * said instead] pairs for this language. English is softened by the site's
   * own rule (src/lib/reading-guards.ts) in ./guards.ts, so its list is empty.
   */
  minorRules: [] as readonly (readonly [string, string])[],
  /** A staged language whose turning points still arrive in English is softened by the English rule too. */
  minorRulesAlsoEnglish: false as boolean,

  // ── The page around the almanac ──────────────────────────────────────
  chaptersTitle: 'The twelve chapters',
  methodTitle: 'How the almanac is made',
  methodLede: 'Three calculations the site already publishes, read against one chart. Each month opens with a plain takeaway, and the planets behind it sit one tap further in.',
  /** The three calculations, one card each: what it gives the almanac, then the page it comes from (linked while that page is live). */
  methodSteps: [
    {
      title: 'Each month’s pace',
      text: 'From 0 to 10, how much of the sky helps your chart that month and how much presses on it.',
      from: ['From ', { to: 'year-score', text: 'the Year Ahead Score' }],
    },
    {
      title: 'Your turning points',
      text: 'The dates when the year’s slower planets reach the places in your own birth chart.',
      from: ['From ', { to: 'year-sky', text: 'Your 2027 sky' }],
    },
    {
      title: 'Focus and reset days',
      text: 'The days tradition favors for a start, and the days it keeps for finishing and rest.',
      from: ['From ', { to: 'good-days', text: 'the good day finder' }],
    },
  ] as readonly { title: string; text: string; from: AlmanacLinkedText }[],
  methodMoreTitle: 'Where the dates come from',
  /**
   * "Where the dates come from", line by line. English's three lines are
   * written on its own page (src/pages/2027-yearbook/index.astro, the
   * template's `method-more` slot), where the claims ledger lists them
   * (docs/claims/ledger.json); every other language's are here.
   */
  methodMore: [] as readonly string[],
  /** The heading over the page's questions. English's is the site's own (src/components/Faq.astro). */
  faqTitle: 'Questions, answered',
  moreTitle: 'More on 2027',
  moreLinks: {
    yearSky: 'Your 2027 sky: the big moments of the year for your chart',
    yearScore: 'Year Ahead Score for the next twelve months',
    goodDays: 'The good day finder',
    eclipses: 'The eclipses of 2027',
    mercury: 'Mercury retrograde in 2027',
    transits: 'Transit tracker, day by day',
  },
  /** The browser tab's name while the almanac prints, which a saved PDF takes as its file name. */
  printTitle: 'Zodiacs.org 2027 Almanac',
  printGiftTitle: 'Zodiacs.org 2027 Almanac gift card',

  // ── The cover card's own buttons and notes ───────────────────────────
  /**
   * The share panel's words. The English page draws the site's own share
   * panel (src/components/StoryCardShare.tsx), which says these itself, so
   * English has none here; every other language's page draws the almanac's
   * panel (CoverShare.tsx) from its own.
   */
  shareCard: null as AlmanacShareWords | null,
};

/** The shape every language's words fill: English's own. */
export type AlmanacWords = typeof ALMANAC_WORDS;

const REGISTRY = new Map<AlmanacLocale, AlmanacWords>([['en', ALMANAC_WORDS]]);

/** Registers a language's words; ./copy-{es,pt,fr,it,de}.ts call it as they load. */
export function defineAlmanacWords(words: AlmanacWords): AlmanacWords {
  REGISTRY.set(words.locale, words);
  return words;
}

/**
 * A language's words. English is always here; another language's are here
 * once its module has been imported, and asking for one that was not is an
 * error, so a page can never show English in its place without anyone
 * noticing.
 */
export function almanacWords(locale: AlmanacLocale = 'en'): AlmanacWords {
  const words = REGISTRY.get(locale);
  if (!words) throw new RangeError(`The almanac’s ${locale} words are not loaded. Import src/lib/yearbook/copy-${locale}.ts first.`);
  return words;
}

/** Whether a language's words have been loaded. */
export function almanacWordsLoaded(locale: AlmanacLocale): boolean {
  return REGISTRY.has(locale);
}

/**
 * The month's opening sentence. A month no slow planet touches is called
 * quiet, whatever its pace, so the sentence never claims support or pressure
 * the score did not find.
 */
export function characterSentence(month: string, character: MonthCharacter, quiet = false): string {
  if (quiet) return `${month} is quiet in the slow planets: none of them touches your Sun, Moon, Mercury, Venus or Mars.`;
  if (character === 'focus') return `${month} leans supportive: more of the slow planets’ weather helps than presses.`;
  if (character === 'reset') return `${month} asks for a slower pace: more of the slow planets’ weather presses than helps.`;
  return `${month} is an even month: the slow planets neither help nor press for long.`;
}

/** The month's strongest slow-planet contact in plain words; empty for a quiet month, which its opening already says. */
export function leadSentence(lead: AlmanacLead | null): string {
  if (!lead) return '';
  const verb = LEAD_VERB[lead.tone][lead.aspect] ?? 'meets';
  return `${lead.planet} ${verb} your ${POINT_WORDS[lead.point]}: ${LEAD_PHRASE[lead.planet][lead.tone]}.`;
}

/** Where the month's focus and reset days are. */
export function daysSentence(focus: readonly string[], reset: readonly string[]): string {
  if (focus.length && reset.length) return `Your clearest days to start things are ${dayList(focus)}; keep ${dayList(reset)} for review and rest.`;
  if (focus.length) return `Your clearest days to start things are ${dayList(focus)}.`;
  if (reset.length) return `Keep ${dayList(reset)} for review and rest.`;
  return '';
}

/** One question for the month, from its strongest contact's point, or from its character when no slow planet is close. */
export function reflection(lead: { point: ScorePoint; tone: DriverTone } | null, character: MonthCharacter): string {
  return lead ? REFLECTION[lead.point][lead.tone] : REFLECTION.none[CHARACTER_TONE[character]];
}
