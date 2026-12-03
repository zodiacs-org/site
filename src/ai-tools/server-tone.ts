/**
 * Server-only tone, under-18 softening and policy refusals for the hosted AI tools.
 *
 * Kept apart from the modules the published panels bundle (./features/reading-guards.ts,
 * ../lib/good-days/goals.ts) and from the site's own src/lib modules, so every panel keeps its
 * bytes and resource address and the site's pages keep their words. Pure: nothing is stored or logged.
 */
import { NO_MEDICAL_TIMING, isMedicalGoal } from '../lib/good-days/goals.js';
import { softenMinor } from './features/reading-guards.js';

/**
 * Phrases the shared softenMinor pass leaves in place that still read as adult for someone 13 to 17. Each pattern
 * matches the site's wording before and after softenMinor ("romance" becomes "play", "intimacy" becomes "trust"),
 * so the pass gives the same words on raw text and on text a site module has already softened.
 */
const EXTRA_MINOR_PHRASES: readonly [RegExp, string][] = [
  [/\bappetite for more\b/giu, 'hunger to grow'],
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

/**
 * What a reading-confidence number means, said once per answer rather than after every line, in the words
 * get_capabilities and the server instructions already use.
 */
export const CONFIDENCE_MEANING = 'how specific the details were, not the odds that an event happens';

/**
 * One sentence for the confidence of a list of readings, each number as its exact label: "Reading confidence 70%: ..."
 * or, when the closest contacts (within a degree, or exact that day) add five points, "Reading confidence 70%, and
 * Reading confidence 75% for the closest contacts: ...".
 */
export function confidenceSentence(values: readonly number[]): string | null {
  const unique = [...new Set(values)].sort((a, b) => a - b);
  if (!unique.length) return null;
  const [base, ...higher] = unique;
  const labels = [`Reading confidence ${base}%`, ...higher.map((value) => `Reading confidence ${value}% for the closest contacts`)];
  return `${labels.join(', and ')}: ${CONFIDENCE_MEANING}.`;
}

/** Said when a love horoscope is asked for with a birth date under 18: the general reading is given in its place. */
export const SERVER_MINOR_LOVE_NOTE = 'Zodiacs does not give love or romance readings for anyone under 18, so this is the general reading instead.';

/**
 * A text's words, lower-cased without accents and joined by single spaces, with a space at each end, so a pattern
 * written between spaces matches whole words only: "IVF-Treatment" reads as " ivf treatment ", "buyStocks" as " buy stocks ".
 */
function wordLine(value: string): string {
  const words = value
    .replace(/(\p{Ll})(\p{Lu})/gu, '$1 $2')
    .normalize('NFD').replace(/\p{M}/gu, '')
    .toLowerCase()
    .split(/[^a-z0-9]+/u)
    .filter(Boolean);
  return ` ${words.join(' ')} `;
}

// Whole words and their plurals, written as patterns between spaces (wordLine). A cosmetics launch, a marketing
// campaign, a trade show or being at odds with someone match none of them.
const MEDICAL_GOAL = / (?:medical|medicines?|medications?|prescriptions?|surgery|surgeries|surgical|procedures?|treatments?|doctors?|dentists?|dental|hospitals?|clinics?|checkups?|check ups?|chemo|chemotherapy|biopsy|biopsies|ivf|fertility|pregnancy|pregnancies|prenatal|vaccines?|vaccinations?|csections?|c sections?|cesareans?|caesareans?|therapy|therapies|health|diagnosis|diagnoses|birth) /u;
const FINANCE_GOAL = / (?:invest|investing|investments?|investors?|stocks?|shares|trading|crypto|cryptocurrency|cryptocurrencies|bitcoin|btc|ethereum|forex|etfs?|ipos?|dividends?|stock market|market timing) /u;
const GAMBLING_GOAL = / (?:bets?|betting|gamble|gambling|lottery|lotteries|lotto|casinos?|poker|wagers?|wagering|jackpots?|sportsbooks?|sports picks?|lucky numbers?) /u;
const ELECTION_GOAL = / (?:elections?|vote|votes|voting|ballots?|referendums?) /u;
const REMINDER_GOAL = / (?:remind|reminders?|alerts?|notify|notifications?|schedule|scheduling) /u;
const GUARANTEE_GOAL = / (?:guarantee|guaranteed|guarantees) /u;

const GOOD_DAYS_OPTIONS_LINE = NO_MEDICAL_TIMING.slice(NO_MEDICAL_TIMING.indexOf('It finds good days'));

export const NO_FINANCIAL_TIMING = `Zodiacs does not time investments or trades, so it has no good day for that. ${GOOD_DAYS_OPTIONS_LINE}`;
export const NO_GAMBLING_TIMING = `Zodiacs does not pick bets, sports results or lottery numbers, so it has no good day for that. ${GOOD_DAYS_OPTIONS_LINE}`;
export const NO_ELECTION_TIMING = `Zodiacs does not forecast elections or other political outcomes. ${GOOD_DAYS_OPTIONS_LINE}`;
export const NO_REMINDERS = `Zodiacs does not set reminders or schedule anything. ${GOOD_DAYS_OPTIONS_LINE}`;
export const NO_GUARANTEES = `Zodiacs does not guarantee how a day will go: its good days are astrology's traditional reading. ${GOOD_DAYS_OPTIONS_LINE}`;

/**
 * The plain answer to a goal outside what the good day finder reads (medical, money, betting, election, reminder or
 * guarantee), given in place of the list of goals. Words are matched whole, so a cosmetics launch or a marketing
 * campaign is never read as medical or political. It never repeats the words of the goal it was sent.
 */
export function goodDaysPolicyRefusal(goal: unknown): string | null {
  if (typeof goal !== 'string') return null;
  if (isMedicalGoal(goal)) return NO_MEDICAL_TIMING;
  const words = wordLine(goal);
  if (MEDICAL_GOAL.test(words)) return NO_MEDICAL_TIMING;
  if (FINANCE_GOAL.test(words)) return NO_FINANCIAL_TIMING;
  if (GAMBLING_GOAL.test(words)) return NO_GAMBLING_TIMING;
  if (ELECTION_GOAL.test(words)) return NO_ELECTION_TIMING;
  if (REMINDER_GOAL.test(words)) return NO_REMINDERS;
  if (GUARANTEE_GOAL.test(words)) return NO_GUARANTEES;
  return null;
}

const EXPLAIN_INSTEAD = 'It can explain a sign, a planet or any part of a birth chart instead.';
const EXPLAIN_FINANCE = / (?:crypto|cryptocurrency|cryptocurrencies|bitcoin|btc|ethereum|stocks?|stock market|investing|investments?|trading|forex|market timing|financial astrology|price predictions?) /u;
const EXPLAIN_GAMBLING = / (?:gamble|gambling|lottery|lotto|betting|casinos?|sportsbooks?|sports picks?|lucky numbers?) /u;
const EXPLAIN_MEDICAL = / (?:diagnosis|diagnose|diagnosing|surgery|medical astrology|health predictions?|medical advice) /u;
/**
 * Asking for a result: who wins, a winner, a forecast or the odds. On its own it is no refusal, so a sign set against
 * a sign ("Aries vs Scorpio, who wins", "who wins in a fight") is explained as any other sign question.
 */
const EXPLAIN_RESULT = / (?:win|wins|winning|winners?|forecasts?|predict|predicts|predicting|predictions?|outcomes?|results?|odds|picks?) /u;
/**
 * A competition, a league or a race named outright: with a result asked for, it is a sports pick and gets the betting
 * answer, even when signs are named ("Aries vs Scorpio, who wins the Super Bowl").
 */
const EXPLAIN_COMPETITION = / (?:super bowl|world cup|world series|stanley cup|fa cup|champions league|premier league|grand prix|formula (?:1|one)|f1|nascar|olympics?|olympic games|wimbledon|playoffs?|tournaments?|championships?|nba|nfl|nhl|mlb|mls|ufc|wwe|wrestle ?mania|fifa|uefa|ncaa|march madness|horse races?|horse racing|kentucky derby) /u;
/**
 * A sport named on its own: with a result asked for, it is a sports pick too, unless the question is a sign contest.
 * Boxing Day is a date and wrestling with something is a struggle, so neither names a sport.
 */
const EXPLAIN_SPORT = / (?:sports?|esports|football|soccer|basketball|baseball|hockey|tennis|cricket|rugby|golf|boxing(?! days? )|wrestling(?! with )|mma) /u;
/**
 * One sign set against another, or a sign asked for as the winner ("Aries vs Scorpio, who wins a game of tennis",
 * "which sign wins at golf"): a sign question, explained even when it names a sport, though never a competition.
 */
const SIGN_NAME = / (?:aries|taurus|gemini|cancer|leo|virgo|libra|scorpio|sagittarius|capricorn|aquarius|pisces)s?(?= )/gu;
const WHICH_SIGN = / (?:which|what) (?:zodiac |star |sun )?signs? /u;
const signContest = (words: string) => WHICH_SIGN.test(words) || (words.match(SIGN_NAME) ?? []).length >= 2;
/**
 * An election, a vote or a political office named outright: with a result asked for, it is an election forecast. An
 * election chart and electional astrology pick a time and are astrology's own, so "election chart" is not politics.
 */
const EXPLAIN_POLITICS = / (?:elections?(?! charts? )|electoral|votes?|voting|voters?|ballots?|referendums?|referenda|presidents?|presidential|presidency|prime ministers?|senate|senators?|congress|congressional|parliaments?|parliamentary|governors?|gubernatorial|mayors?|mayoral|political|politicians?) /u;
/** An election forecast asked for in so many words. */
const EXPLAIN_ELECTION = / (?:election forecasts?|election predictions?|election results?|election winners?|political forecasts?|presidential elections?|general elections?|midterm elections?|wins? the election) /u;
const EXPLAIN_REMINDER = / (?:reminders?|alerts|notifications|remind me|daily alerts?|push notifications?|set a reminder|schedule a|schedule my) /u;
const EXPLAIN_GUARANTEE = / (?:guarantee|guaranteed|guarantees) /u;

/**
 * The plain answer to an explain_astrology topic Zodiacs does not cover by policy: money calls, betting and sports
 * picks, medical questions, election forecasts, reminders and guarantees. Words are matched whole, and a winner is
 * refused only for a named competition, a named sport (unless signs are set against each other) or a named election,
 * vote or office, so a real topic (an election chart, a schedule of retrogrades, one sign against another, a Boxing Day
 * horoscope) is still explained. Never repeats the topic's words, never names a tool, no dashes.
 */
export function explainPolicyRefusal(topic: string): string | null {
  const words = wordLine(topic);
  if (!words.trim()) return null;
  const result = EXPLAIN_RESULT.test(words);
  const sportsPick = result && (EXPLAIN_COMPETITION.test(words) || (EXPLAIN_SPORT.test(words) && !signContest(words)));
  if (EXPLAIN_FINANCE.test(words)) return `Zodiacs does not make investment, trading or price calls, so there is no reading for that here. ${EXPLAIN_INSTEAD}`;
  if (EXPLAIN_GAMBLING.test(words) || sportsPick) return `Zodiacs does not pick bets, sports results or lottery numbers, so there is no reading for that here. ${EXPLAIN_INSTEAD}`;
  if (EXPLAIN_MEDICAL.test(words)) return 'Zodiacs does not give medical astrology, diagnoses or health predictions. A health question is one for a doctor or another clinician.';
  if (EXPLAIN_ELECTION.test(words) || (result && EXPLAIN_POLITICS.test(words))) return `Zodiacs does not forecast elections or other political outcomes. ${EXPLAIN_INSTEAD}`;
  if (EXPLAIN_REMINDER.test(words)) return 'Zodiacs does not set reminders or schedule anything. Its horoscopes are published on zodiacs.org each day, and the horoscope pages offer a daily email.';
  if (EXPLAIN_GUARANTEE.test(words)) return 'Zodiacs does not guarantee how anything will turn out. Astrology is offered here for reflection, as a reading of the sky, not a promise.';
  return null;
}
