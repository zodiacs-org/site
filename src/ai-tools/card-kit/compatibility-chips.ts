/**
 * A comparison's next steps (0.7.4), beside the shared chip helpers in ./chips.ts. Only the occasions panel draws a
 * comparison, so this lives in its own file: the features, horoscopes and readings panels, which bundle ./chips.ts,
 * keep their bytes.
 */
import { chipsFromNextStep, FRIEND_CHIPS } from './chips';

/**
 * FRIEND_CHIPS for two friends, family members or colleagues, neither of them famous; for any other comparison, a
 * famous person's included, the offers its next step makes. Nothing is celebrated together with a famous person.
 */
export function compatibilityChips(data: { relationship?: string; a: { famous: boolean }; b: { famous: boolean }; nextStep?: string }): readonly string[] {
  const friends = !!data.relationship && data.relationship !== 'partners';
  return friends && !data.a.famous && !data.b.famous ? FRIEND_CHIPS : chipsFromNextStep(data.nextStep);
}
