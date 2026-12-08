/**
 * The words of the 2027 almanac (src/pages/2027-yearbook/, the
 * Yearbook2027 island). English only. Engine-free and storage-free.
 *
 * House rules for this copy: plain, calm and specific, in the register of
 * src/lib/interpretations.ts; no em or en dashes; no health, money, betting
 * or guarantees; nothing about tokens or markets. The technical workings sit
 * one tap behind each plain takeaway ("The sky behind January").
 *
 * Two sets: ALMANAC_WORDS may appear in any build; CHECKOUT_WORDS appear
 * only while the checkout is switched on (PUBLIC_YEARBOOK_CHECKOUT_ENABLED=1).
 * With it off, as every build is until the owner switches it on, the page is
 * the January edition, complete on its own: no price, no payment and nothing
 * framed as locked or as a preview (docs/positioning/site.md).
 */
import type { DriverTone } from '../year-score/reading';
import type { ScorePoint, SlowPlanet } from '../year-score/core';

export type MonthCharacter = 'focus' | 'balanced' | 'reset';

const cap = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** "a", "a and b", "a, b and c". */
export function list(items: readonly string[]): string {
  return items.length <= 1 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`;
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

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

/** As Your 2027 sky says it (src/lib/year-sky/copy.ts, unknownTime), kept here so the island does not load that copy up front. */
const UNKNOWN_TIME = 'Without a birth time the chart is set for noon on the birth date, so dates can be a day out, and the Moon, rising degree and houses are left out.';

const FORECAST_FAQ = {
  q: 'Is this a forecast of events?',
  a: 'No. It reads the year the way astrology reads timing: which days the tradition counts as good for starting things, and which weeks it reads as better for slowing down. It never names a diagnosis, a price or a single event, and practical things come first.',
};

/** Words any build may show. */
export const ALMANAC_WORDS = {
  pageTitle: 'Your 2027 Almanac: Personal Timing and Calendar',
  pageDescription: 'Your 2027 almanac, from your birth chart: January’s focus days, turning points and reset days, with a calendar file and a print edition, calculated in your browser.',
  kicker: 'The 2027 almanac',
  heroTitle: 'Your 2027 almanac',
  heroLede: 'A personal timing calendar for January 2027: the days to start things, the turning points that land on your chart and the days to slow down and reset. Read from your own birth chart and calculated in your browser, for your calendar app or for paper.',
  /** The hero's one link, down to the chart chooser. */
  heroLink: 'Your January 2027, free and calculated in your browser',
  noscript: 'The almanac is worked out in the page and needs JavaScript. The twelve chapters below work without it.',

  // ── Whose year ───────────────────────────────────────────────────────
  chooserTitle: 'Whose year?',
  chooserSaved: 'Saved chart',
  savedLede: (name: string | null) => (name ? `From your saved chart, ${name}.` : 'Pick one of your saved charts.'),
  enterOther: 'Enter other birth details',
  useSaved: 'Use a saved chart',
  enterLede: 'Enter a birth date, and the time and place if you know them, to open the year for that chart.',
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
  yearScoreLabel: 'Year score',
  outOfTen: 'of 10',
  yearScoreNote: 'How the slow planets meet your chart across 2027. Five is an ordinary year.',
  unknownTime: UNKNOWN_TIME,
  briefTitle: 'The year in brief',
  allYearTitle: 'All year long',
  paceTitle: 'Pace by month',
  paceLede: 'Each month from 0 to 10. Above 6.5 more of the sky helps than presses; under 3.5 more presses than helps.',
  dedicationLabel: 'A line for the printed cover',
  dedicationHelp: 'Optional, for a printed gift. It goes on the cover only.',
  dedicationPlaceholder: 'For Sam',
  januaryLabel: 'January edition',
  fullLabel: 'Full edition',

  // ── Calendar and print ───────────────────────────────────────────────
  calendarButton: (full: boolean) => (full ? 'Add 2027 to my calendar' : 'Add January to my calendar'),
  printButton: 'Print or save as PDF',
  /** As the file is written (src/lib/yearbook/calendar.ts): the month notes on the 1st carry no reminder. */
  calendarNote: (filename: string) => `The file is called ${filename}. Most calendar apps import it with a double tap or from their import menu. Focus days, reset days and turning points each have a reminder the day before.`,
  calendarDone: 'Calendar file saved. Open it to add the events to your calendar app.',
  toolsWaiting: 'The calendar file and the print edition are ready once every month’s days are worked out.',
  printNote: 'The print edition is set for white paper: the cover, then each month on a page of its own.',
  fileNote: 'Neither the calendar file nor the print edition carries a birth date, time or place, and the cover line is printed only if you write one.',

  // ── A month ──────────────────────────────────────────────────────────
  monthTitle: (name: string) => `${name} 2027`,
  character: { focus: 'A focus month', balanced: 'An even month', reset: 'A reset month' } as Record<MonthCharacter, string>,
  pace: (score: string) => `Pace ${score} of 10`,
  turnsTitle: 'Turning points',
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

  // ── The rest of the year ─────────────────────────────────────────────
  appendixTitle: 'The rest of 2027',
  appendixLede: 'The dates everyone shares from February to December, on your own clock.',
  chaptersLede: 'Your January holds your pace, the turning points that land on your chart, your focus and reset days and a question for the month. Under each month are the dates everyone shares, by UTC day; inside your almanac they move to your own clock.',
  chapterOpen: 'Yours: open it above',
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
    { q: 'What if I do not know my birth time?', a: `Open it with the birth date alone. ${UNKNOWN_TIME}` },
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
};

/**
 * Words only a build with the checkout switched on shows: the full year's
 * price and offer, the page's words for it, codes and the gift card. The
 * island reaches them only behind CHECKOUT_ENABLED, the page only through
 * almanacPage(true) (src/lib/yearbook/page.ts).
 */
export const CHECKOUT_WORDS = {
  pageDescription: 'A personal timing almanac for 2027: focus days, turning points and reset weeks from your own birth chart, as a calendar file and a print edition. January is free.',
  heroLede: 'A personal timing calendar for 2027: the days to start things, the turning points that land on your chart, and the weeks to slow down and reset. Read from your own birth chart, month by month, for your calendar app or for paper.',
  offerFree: 'January 2027 is free and ready now',
  offerFull: 'The full year is $12, once: for you, or as a gift for a partner or friend',
  chaptersLede: 'Each month of the almanac holds your pace, the turning points that land on your chart, your focus and reset days and a question for the month. Under each month are the dates everyone shares, by UTC day; inside your almanac they move to your own clock.',
  chapterFree: 'Free: open it above',
  chapterLocked: 'In the full almanac',
  appendixLede: 'The full almanac opens a spread like January’s for each of these months. These are the dates everyone shares.',
  faq: [
    {
      q: 'What is in the free January?',
      a: 'Your January in full: the month’s pace, the turning points that land on your chart, three focus days, the reset days, a question for the month, a calendar file and a print edition.',
    },
    {
      q: 'What does the full almanac add?',
      a: 'The other eleven months, each with the same spread, the complete print edition and the whole year in one calendar file. It is $12 once, with no subscription and no account.',
    },
    {
      q: 'How does the gift work?',
      a: 'Choose Give it as a gift at checkout and you get a code to pass on. Whoever has the code opens the full almanac from their own chart, on their own phone or computer, so you never need their birth details. The code also opens it for you, if you want to read a chart you know.',
    },
    FORECAST_FAQ,
  ],
  yearScoreSection: {
    title: 'Your 2027, month by month',
    text: 'reads each month of 2027 with this score and adds the turning points that land on your chart, your focus and reset days, and a calendar file. January is free.',
  },

  // ── The full year ────────────────────────────────────────────────────
  openUnlocked: 'Open the full almanac',
  offerTitle: 'The full 12-month almanac',
  offerPrice: '$12, once, for yourself or as a gift',
  offerBody: 'All twelve month spreads, the complete print edition and the whole year in one calendar file: focus days, turning points and reset days from January to December.',
  offerSelf: 'Unlock for myself',
  offerGift: 'Give it as a gift',
  offerGiftNote: 'A gift comes with a code to pass on. Whoever has it opens the full almanac from their own chart, on their own phone or computer, so you never need their birth details.',
  offerPaymentNote: 'Payment is taken on Stripe’s checkout page. There is no subscription and no account.',
  codeLabel: 'Have a code?',
  codeButton: 'Open with code',
  codePlaceholder: 'Z27G-XXXX-XXXX-XXXX-XXXX',
  codeInvalid: 'That code does not open the almanac. Check it and try again.',
  codeUnavailable: 'The code could not be checked just now. Try again in a minute.',
  checkoutError: 'Checkout could not open just now. Try again in a minute.',
  verifyWorking: 'Confirming your payment…',
  verifyError: 'The payment could not be confirmed just now. Try again in a minute.',
  verifyRetry: 'Try again',
  verifyRefused: 'No completed payment was found for this checkout. If you paid, email admin@zodiacs.org with the day you paid and the email address you gave at checkout.',
  unlockedTitle: 'The full year is open',
  unlockedBody: 'All twelve months are unlocked here. Open your almanac above to read them, print them or add them to your calendar.',
  codeSelf: (code: string) => `Your code is ${code}. Keep it to open the almanac on another phone or computer.`,
  codeGift: (code: string) => `The gift code is ${code}. Pass it on with a link to this page: it opens the full almanac for whoever has it.`,
  copyCode: 'Copy the code',
  copied: 'Copied.',

  // ── The gift card ────────────────────────────────────────────────────
  giftPreview: 'Preview the gift card',
  giftMake: 'Make the gift card',
  giftTitleSample: 'The gift card, as a sample',
  giftTitleReal: 'Your gift card',
  giftSampleNote: 'This is how the printed card looks. The real card carries the gift code you get at checkout, and its QR code opens this page with that code filled in.',
  giftRealNote: 'Add a line or two if you like, then print the card or save it as a PDF to send.',
  giftToLabel: 'For',
  giftFromLabel: 'From',
  giftNoteLabel: 'A short note',
  giftToPlaceholder: 'Sam',
  giftFromPlaceholder: 'Alex',
  giftNotePlaceholder: 'For the year ahead.',
  giftFieldsHelp: 'Printed on the card only. Your words are not saved, not sent and not put in the QR code.',
  giftKicker: 'A gift for 2027',
  giftCardTitle: 'Your 2027 almanac',
  giftCardLede: 'A personal timing calendar for the year, read from your own birth chart: focus days, turning points and reset weeks, month by month.',
  giftTo: (name: string) => `For ${name}`,
  giftFrom: (name: string) => `From ${name}`,
  giftScan: 'Scan the QR code with your phone’s camera, or go to the page below and enter this gift code:',
  giftSampleScan: 'On a real card the QR code opens the almanac with its gift code filled in. This one opens the page.',
  giftFine: 'The code opens all twelve months for whoever holds it. Your birth details stay on the phone or computer you type them into.',
  giftSampleFine: 'A sample: its code opens nothing. A real gift code opens all twelve months for whoever holds it.',
  giftSampleStamp: 'Sample card',
  giftQrLabel: (sample: boolean) => (sample ? 'QR code that opens the almanac’s page' : 'QR code that opens the almanac with this gift code'),
  giftQrFailed: 'The QR code could not be drawn just now. The code and the address on the card still work.',
  giftPrint: 'Print gift card',
  giftClose: 'Close',
  giftPrintNote: 'The card prints alone, on one page, in dark ink on white paper.',
  giftCodeReady: 'The gift code from your card is filled in below. Choose Open with code to open the full almanac.',
};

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
export function leadSentence(lead: { planet: SlowPlanet; aspect: string; point: ScorePoint; tone: DriverTone } | null): string {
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
