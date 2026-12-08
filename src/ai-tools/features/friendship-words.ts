/**
 * The words two people who are not a couple read about their signs and charts: the Sun-sign friendship lines that
 * explain_astrology gives for two signs as friends (./explain.ts), and, since 0.7.4, the same lines and a contact's
 * plainer wording for get_compatibility's friends, family or colleagues (./compatibility.ts). Nothing here speaks of
 * attraction, romance or a way of loving, so either person could read it, whoever the two are.
 */

/**
 * How two Sun signs' elements get along as friends, by element pair. The pair pages' taglines (compat.ts) are
 * written about couples, and a friendship reading is also the one given for anyone under 18, so it never uses
 * them: these lines are about energy, pace, plans and how the two talk.
 */
export const FRIENDSHIP_ELEMENTS: Record<string, string> = {
  'fire+fire': 'Full speed. You both bring lots of energy and bold plans, and your quick quarrels are soon forgotten.',
  'earth+fire': 'Quick and careful. One rushes ahead and the other checks the plan: together you get a lot done, though you may disagree about pace.',
  'air+fire': 'Big plans. Lively talk and big ideas: one asks the questions, the other gets things moving, and there is rarely a dull day.',
  'fire+water': 'Bold and gentle. One acts fast and the other feels deeply: you can learn a lot from each other if you are patient with each other’s moods.',
  'earth+earth': 'Steady friends. Reliable and loyal: you can count on each other, though your plans can settle into a routine.',
  'air+earth': 'Dreamer and planner. One brings the ideas and the other makes them practical: you balance each other, though one may find the other too dreamy or too careful.',
  'earth+water': 'Trusted friends. One listens closely and the other keeps things steady, and your trust in each other grows over time.',
  'air+air': 'Endless talk. The conversation never runs out and you both give each other space, though deeper worries can go unsaid.',
  'air+water': 'Head and heart. One wants to talk things through and the other wants to feel them out: with patience, you understand each other well.',
  'water+water': 'Kindred spirits. You understand each other quickly and notice each other’s moods, so small kindnesses go a long way.',
};

/** The friendship line for two elements, in either order. */
export const friendshipElementLine = (a: string, b: string): string => FRIENDSHIP_ELEMENTS[[a, b].sort().join('+')];

/**
 * A contact line between two charts (src/lib/contact-line.ts) as friends, family or colleagues read it (0.7.4): Venus
 * is the person's warmth rather than their way of loving, and an opposition's pull swings between rapport and tension
 * rather than attraction and tension. Every other word is the line's own.
 */
export function friendshipContactLine(line: string): string {
  return line
    .replace(/’s way of loving\b/gu, '’s warmth')
    .replace(/\bA strong pull that swings between attraction and tension\b/gu, 'A strong pull that swings between rapport and tension');
}
