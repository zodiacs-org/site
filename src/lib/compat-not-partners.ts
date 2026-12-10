/**
 * The words a comparison gives two people who are not a couple: friends,
 * family or colleagues, and any pair where either birth date is under 18.
 * They are get_compatibility's (src/ai-tools/features/friendship-words.ts):
 * how the two Suns get along, a plainer line for each contact (Venus is
 * warmth, an opposition swings between rapport and tension), and one
 * question for the two to ask each other, the same question friendQuestion
 * gives (src/ai-tools/answer-delight.ts; compat-not-partners.test.ts holds
 * the two equal). Nothing here speaks of attraction, desire, romance or how
 * long a couple will last. The page reads it through
 * src/islands/synastry/NotPartnersRead.tsx, loaded only when it is needed.
 */
import { pairFacts } from './compat';
import { contactLine } from './contact-line';
import { settledSignIndex } from './profile/settled-signs';
import { SIGNS } from './signs';
import { friendshipContactLine, notPartnersPattern, type NotPartners } from '../ai-tools/features/friendship-words';

export type { NotPartners };

/** By the two Suns' elements, sorted and joined with "+", as friendQuestion keys them. */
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
const COLLEAGUE_QUESTIONS: Readonly<Record<string, string>> = {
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
const FAMILY_OR_COLLEAGUES_QUESTION_UNSETTLED = 'What does the other do well that you have never told them?';

/** One question for the two to ask each other, from their two Sun signs (slugs); a general one when either is unsettled. */
export function notPartnersQuestion(relationship: NotPartners, sunA: string | null, sunB: string | null): string {
  const element = (slug: string | null) => (slug ? SIGNS.find((sign) => sign.slug === slug)?.element ?? null : null);
  const a = element(sunA);
  const b = element(sunB);
  const questions = relationship === 'colleagues' ? COLLEAGUE_QUESTIONS : FRIEND_QUESTIONS;
  const unsettled = relationship === 'friends' ? FRIEND_QUESTION_UNSETTLED : FAMILY_OR_COLLEAGUES_QUESTION_UNSETTLED;
  return (a && b && questions[[a, b].sort().join('+')]) || unsettled;
}

/** A contact between the two charts in the plainer words get_compatibility gives friends, family or colleagues. */
export function notPartnersContactLine(aLabel: string, aBody: string, bLabel: string, bBody: string, type: string): string {
  return friendshipContactLine(contactLine(aLabel, aBody, bLabel, bBody, type));
}

export interface InteractionPerson {
  label: string;
  bodies: readonly { body: string; lon: number }[];
  timeKnown: boolean;
}

/** The Sun sign this side's chart settles, as a slug, or null (an untimed chart near a cusp). */
export function settledSun(person: InteractionPerson): string | null {
  const sun = person.bodies.find((body) => body.body === 'Sun');
  const index = sun ? settledSignIndex('Sun', sun.lon, person.timeKnown) : null;
  return index === null ? null : SIGNS[index].slug;
}

/** How the two Suns get along, as get_compatibility words it for two people who are not a couple; null without both Sun signs. */
export function interactionLines(relationship: NotPartners, sunA: string | null, sunB: string | null): string[] | null {
  if (!sunA || !sunB) return null;
  const pattern = notPartnersPattern(pairFacts(sunA, sunB), relationship);
  return [pattern.element.note, pattern.polarity, pattern.modality.note];
}
