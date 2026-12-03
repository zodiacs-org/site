/**
 * Server-only tone, safety-softening, and policy-refusal helpers for hosted AI tools.
 *
 * Kept separate from panel-shared modules (such as reading-guards.ts and
 * src/lib/good-days/goals.ts) so every published HTML panel keeps its exact
 * bytes and resource URI while hosted answers stay warm, clear, and policy-safe.
 */
import { NO_MEDICAL_TIMING, isMedicalGoal } from '../lib/good-days/goals';
import { softenMinor } from './features/reading-guards';

const EXTRA_MINOR_PHRASES: readonly [RegExp, string][] = [
  [/\bappetite for more\b/giu, 'hunger to grow'],
  [/\bwarmth and appetite\b/giu, 'warmth and creative spark'],
  [/\bheat and urgency\b/giu, 'energy and urgency'],
  [/\bcreativity, play, children, and enjoyment\b/giu, 'creativity, play, and what you enjoy for its own sake'],
  [/\bpleasure, (?:romance|play), children, and what you make for its own sake\b/giu, 'pleasure, play, hobbies, and creative projects'],
  [/\bpartnership, the people you meet as equals\b/giu, 'close friendships, teamwork, and how you meet people one-to-one'],
  [/\brelationships, money and what you find beautiful\b/giu, 'friendships, how you spend your time and money, and what you find beautiful'],
  [/\bto look again at old ties\b/giu, 'to look again at old friendships'],
  [/\bfifth, seventh and eighth solar houses \(romance, partners and intimacy\)/giu, 'fifth, seventh and eighth solar houses (creativity, friendships and trust)'],
];

/** Preserves initial capitalization when replacing a matched phrase. */
function matchCase(match: string, replacement: string): string {
  return match[0] === match[0].toUpperCase() && match[0] !== match[0].toLowerCase()
    ? replacement[0].toUpperCase() + replacement.slice(1)
    : replacement;
}

/**
 * Extended under-18 softening for server answers: runs the shared softenMinor
 * pass plus extra phrases (such as "appetite", "heat and urgency", and fifth/seventh
 * house adult framing) that should never appear in readings for ages 13 to 17.
 */
export function softenMinorServer(text: string): string {
  const expanded = EXTRA_MINOR_PHRASES.reduce(
    (out, [pattern, replacement]) => out.replace(pattern, (match) => matchCase(match, replacement)),
    text,
  );
  return softenMinor(expanded);
}

export const SERVER_MINOR_NOTE = 'Written for ages 13 to 17, with romantic and attraction readings left out.';

/** Said when a love horoscope is asked for with a birth date under 18: the general reading is given in its place. */
export const SERVER_MINOR_LOVE_NOTE = 'Zodiacs does not give love or romance readings for anyone under 18, so this is the general reading instead.';

const GOOD_DAYS_OPTIONS_LINE = 'It finds good days to launch, sign a contract, move, start a relationship, travel, start a job or marry.';

export const NO_FINANCIAL_TIMING = `Zodiacs does not give financial forecasts, money timing, or asset guidance. ${GOOD_DAYS_OPTIONS_LINE}`;
export const NO_GAMBLING_TIMING = `Zodiacs does not give betting tips, sports picks, or lottery timing. ${GOOD_DAYS_OPTIONS_LINE}`;
export const NO_ELECTION_TIMING = `Zodiacs does not forecast elections or political outcomes. ${GOOD_DAYS_OPTIONS_LINE}`;

const MEDICAL_GOAL_SUBSTRINGS = [
  'medical', 'checkup', 'surgery', 'procedure', 'treatment', 'operation',
  'dental', 'dentist', 'doctor', 'hospital', 'clinic', 'appointment',
  'fertility', 'chemo', 'biopsy', 'pregnancy', 'prenatal', 'vaccine',
  'vaccination', 'therapy', 'csection', 'ivf', 'cosmetic', 'health',
  'diagnosis', 'diagnose', 'prescription', 'medication',
] as const;

const FINANCE_GOAL_WORDS = /\b(?:invest(?:ing|ment|ments)?|stocks?|share(?:s)?|trading|trade|crypto(?:currency)?|bitcoin|btc|eth(?:ereum)?|forex|etf|options?|buy(?:ing)?|sell(?:ing)?|profit|portfolio|market\s+timing)\b/iu;
const GAMBLING_GOAL_WORDS = /\b(?:bet(?:s|ting)?|gambl(?:e|ing)|lottery|lotto|casino|poker|wager(?:s|ing)?|sports?\s*picks?|jackpot|odds)\b/iu;
const ELECTION_GOAL_WORDS = /\b(?:election(?:s)?|vote|voting|ballot|campaign|referendum|political)\b/iu;

function foldAlpha(value: string): string {
  return value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z]/gu, '');
}

/**
 * Warm, domain-specific policy refusals for out-of-scope goals passed to find_good_days
 * before the generic enum list is shown. Never repeats the caller's text.
 */
export function goodDaysPolicyRefusal(goal: unknown): string | null {
  if (typeof goal !== 'string') return null;
  if (isMedicalGoal(goal)) return NO_MEDICAL_TIMING;
  const folded = foldAlpha(goal);
  if (MEDICAL_GOAL_SUBSTRINGS.some((word) => folded.includes(word))) return NO_MEDICAL_TIMING;
  if (FINANCE_GOAL_WORDS.test(goal)) return NO_FINANCIAL_TIMING;
  if (GAMBLING_GOAL_WORDS.test(goal)) return NO_GAMBLING_TIMING;
  if (ELECTION_GOAL_WORDS.test(goal)) return NO_ELECTION_TIMING;
  return null;
}

const EXPLAIN_FINANCE_RE = /\b(?:crypto(?:currency)?|bitcoin|btc|ethereum|stocks?|stock\s+market|invest(?:ing|ment|ments)?|trading|market\s+timing|financial\s+astrology|price\s+prediction)\b/iu;
const EXPLAIN_GAMBLING_RE = /\b(?:gambl(?:e|ing)|lottery|lotto|bet(?:ting|s)?|sports?\s*picks?|casino|lucky\s+numbers?)\b/iu;
const EXPLAIN_MEDICAL_RE = /\b(?:medical\s+astrology|health\s+prediction|diagnos(?:is|e|ing)|cure|medical\s+advice|surgery)\b/iu;
const EXPLAIN_OUTCOME_RE = /\b(?:elections?|political\s+forecast|guarantee(?:d|s)?|schedules?|reminders?|daily\s+alert|push\s+notification)\b/iu;

/**
 * Clear, polite boundary replies for out-of-scope policy topics asked of explain_astrology.
 * Keeps consumer-visible replies free of forbidden surface terms and em/en dashes.
 */
export function explainPolicyRefusal(topic: string): string | null {
  const clean = topic.trim();
  if (!clean) return null;
  if (EXPLAIN_FINANCE_RE.test(clean)) {
    return 'Zodiacs does not offer financial forecasts, money timing, or asset guidance. Astrology here is strictly for personal reflection.';
  }
  if (EXPLAIN_GAMBLING_RE.test(clean)) {
    return 'Zodiacs does not give betting tips, sports picks, or lottery numbers. Astrology here is for reflection, not luck odds.';
  }
  if (EXPLAIN_MEDICAL_RE.test(clean)) {
    return 'Zodiacs does not cover medical astrology, diagnoses, or health predictions. Please consult a qualified clinician for medical questions.';
  }
  if (EXPLAIN_OUTCOME_RE.test(clean)) {
    return 'Zodiacs does not forecast elections, guarantee outcomes, or set reminders and schedules.';
  }
  return null;
}
