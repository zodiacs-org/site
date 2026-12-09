/**
 * A card's next step as one or two taps (0.7.4). The answer's nextStep stays the one sentence it is; a card turns it
 * into short questions in the person's own words, each sent to the chat as their own message (./follow-up.ts). A
 * sentence that offers what Zodiacs can do ("From here, Zodiacs can ... or ...") is split into its offers and said in
 * the first person; a card whose sentence describes rather than offers has its own short table below. Every chip is
 * at most 60 characters, names no tool, carries no birth detail and no dash.
 */

/** The longest chip a card shows, as the plugin gate measures labels. */
export const CHIP_MAX = 60;

/** "show what your chart says" said by the person: "Show what my chart says". */
export function firstPerson(clause: string): string {
  const said = clause
    .replace(/\byour own\b/gu, 'my')
    .replace(/\byours\b/gu, 'mine')
    .replace(/\byourself\b/gu, 'myself')
    .replace(/\byour\b/gu, 'my')
    .replace(/\byou are\b/gu, 'I am')
    .replace(/\byou\b/gu, 'I');
  return said.charAt(0).toUpperCase() + said.slice(1);
}

const OFFER = /^(?:From here, Zodiacs can |With your own birth date, Zodiacs can )/u;

/** The offers in a next step that says what Zodiacs can do, at most two, in the person's words; none for any other sentence. */
export function chipsFromNextStep(nextStep: string | undefined): string[] {
  if (!nextStep || !OFFER.test(nextStep)) return [];
  const body = nextStep.replace(OFFER, '').replace(/\.$/u, '');
  const parts = body.includes(', or ') ? body.split(/, or /u) : body.split(/ or (?=[a-z])/u);
  return parts.slice(0, 2)
    .map((part) => firstPerson(part.replace(/, from (?:my|your) birth date$/u, '').trim()))
    .filter((chip) => chip.length > 0 && chip.length <= CHIP_MAX);
}

/** Two friends, family members or colleagues compared: what they can do together next, and the starter question about famous twins. */
export const FRIEND_CHIPS = ['Rate the days ahead for a celebration together', 'Which famous people share my Sun or Moon sign?'] as const;

/** A birth chart: what a birth time or place would add, else this week's transits and the year ahead or a second chart, as its next step offers. */
export function natalChips(data: { timeKnown: boolean; placed: boolean; nextStep?: string }): string[] {
  if (!data.timeKnown) return ['Add my birth time and place for the rising sign'];
  if (!data.placed) return ['Add my birthplace for the rising sign and houses'];
  const step = data.nextStep ?? '';
  const second = /\bYear Ahead Score\b/u.test(step) ? 'Score my year ahead out of 10'
    : /\ba second birth date\b/u.test(step) ? "Compare my chart with a friend's" : null;
  return ["Show this week's transits to my chart", ...(second ? [second] : [])];
}

/** A person's own year: its strongest stretch, read through their transits. */
export function yearScoreChips(nextStep: string | undefined, best: string | null | undefined): string[] {
  if (!nextStep) return [];
  const stretch = /runs from (.+?) to (.+?):/u.exec(nextStep);
  const chip = stretch ? `Show my transits for ${stretch[1]} to ${stretch[2]}` : /^That month is your high point\b/u.test(nextStep) && best ? `Show my transits for ${best}` : null;
  return chip && chip.length <= CHIP_MAX ? [chip] : [];
}

/** The starter question every horoscope can offer. */
const MERCURY = 'Is Mercury retrograde right now?';

/**
 * A day's horoscope: a personal forecast for the week or the year ahead, as its next step offers them, then the
 * Mercury question, two at most. The personal week asks for a birth date, so it is not offered for a reading the host
 * has said is for someone under 18.
 */
export function horoscopeChips(nextStep: string | undefined, minor: boolean | undefined): string[] {
  const step = nextStep ?? '';
  const chips = [
    ...(/personal forecast for your week/u.test(step) && minor !== true ? ['Make this a personal forecast for my week'] : []),
    ...(/score your year ahead/u.test(step) ? ['Score my year ahead out of 10'] : []),
  ];
  return [...chips, MERCURY].slice(0, 2);
}
