/**
 * The words two people who are not a couple read about their signs and charts: the Sun-sign friendship lines that
 * explain_astrology gives for two signs as friends (./explain.ts), and, since 0.7.4, the same lines, their wording
 * about a famous person, and a contact's plainer wording for get_compatibility's friends, family or colleagues
 * (./compatibility.ts). Nothing here speaks of
 * attraction, romance or a way of loving, so either person could read it, whoever the two are.
 */

/** How two people who are not partners know each other (0.7.4). */
export type NotPartners = 'friends' | 'family' | 'colleagues';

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

/** How outgoing (day) and private (night) signs get along as friends, as FRIENDSHIP_ELEMENTS says it for elements. */
export const FRIENDSHIP_POLARITY: Record<string, string> = {
  'day+day': 'Both outgoing: active, sociable friends who are rarely still.',
  'night+night': 'Both private: a quiet, loyal friendship that grows with time.',
  'day+night': 'One outgoing, one private: you balance each other, as one talks it out and the other thinks it through.',
};

/**
 * The friendship lines that call the two friends, as family or colleagues read them (0.7.4), so a mother or a manager
 * is never a trusted friend. Every other line is the friendship line, word for word.
 */
export const FAMILY_OR_COLLEAGUES_LINES: Record<string, string> = {
  'earth+earth': 'Solid ground. Reliable and loyal: you can count on each other, though your plans can settle into a routine.',
  'earth+water': 'Listener and anchor. One listens closely and the other keeps things steady, and your trust in each other grows over time.',
  'day+day': 'Both outgoing: active, sociable and rarely still.',
  'night+night': 'Both private: quiet and loyal, and closer with time.',
};

/**
 * The element and polarity lines when either of the two is a famous person Zodiacs publishes (0.7.4), for friends,
 * family or colleagues alike: the reader and a famous person share no "each other", so these say what the two signs
 * bring, never "you" or "your". Each keeps the opening that is its label.
 */
export const FAMOUS_PAIR_LINES: Record<string, string> = {
  'fire+fire': 'Full speed. Bold plans and high energy, with disagreements that pass quickly.',
  'earth+fire': 'Quick and careful. One rushes ahead and the other checks the plan.',
  'air+fire': 'Big plans. Lively talk and big ideas: one asks the questions and the other gets things moving.',
  'fire+water': 'Bold and gentle. One acts fast and the other feels deeply, and each has what the other lacks.',
  'earth+earth': 'Solid ground. Reliable and loyal, with plans that can settle into a routine.',
  'air+earth': 'Dreamer and planner. One brings the ideas and the other makes them practical.',
  'earth+water': 'Listener and anchor. One listens closely and the other keeps things steady.',
  'air+air': 'Endless talk. The conversation never runs out and both give space, though deeper worries can go unsaid.',
  'air+water': 'Head and heart. One wants to talk things through and the other wants to feel them out.',
  'water+water': 'Kindred spirits. Both pick up on moods quickly, so small kindnesses go a long way.',
  'day+day': 'Both outgoing: active, sociable energy that is rarely still.',
  'night+night': 'Both private: quiet, steady energy.',
  'day+night': 'One outgoing, one private: one talks it out and the other thinks it through.',
  // The two modality lines that say "you"; the others read as they are.
  'cardinal+fixed': 'One starts, one sustains: a productive team once the direction is agreed.',
  'fixed+mutable': 'Stability meets flexibility: a good balance.',
};

/**
 * The Sun-sign pattern of a comparison of two people who are not partners (0.7.4), in place of the pair page's words
 * about couples: the element line, whose opening ("Quick and careful") is its label, the polarity line, and the
 * modality line, whose partnership is a friendship for friends and a team for family or colleagues. Friends read
 * explain_astrology's friendship words; family or colleagues read the same words without being called friends; with a
 * famous person both read FAMOUS_PAIR_LINES.
 */
export function notPartnersPattern(
  facts: {
    a: { element: string; polarity: string; modality: string };
    b: { element: string; polarity: string; modality: string };
    modality: { label: string; note: string };
  },
  relationship: NotPartners,
  famous = false,
): { element: { label: string; note: string }; modality: { label: string; note: string }; polarity: string } {
  const key = (a: string, b: string) => [a, b].sort().join('+');
  const words = (line: string, pair: string) => (famous ? FAMOUS_PAIR_LINES[pair] ?? line : relationship === 'friends' ? line : FAMILY_OR_COLLEAGUES_LINES[pair] ?? line);
  const elements = key(facts.a.element, facts.b.element);
  const polarities = key(facts.a.polarity, facts.b.polarity);
  const modalities = key(facts.a.modality, facts.b.modality);
  const note = words(FRIENDSHIP_ELEMENTS[elements], elements);
  const modality = famous ? FAMOUS_PAIR_LINES[modalities] ?? facts.modality.note : facts.modality.note;
  return {
    element: { label: note.slice(0, note.indexOf('.')), note },
    modality: { ...facts.modality, note: modality.replace(/\bpartnership\b/gu, relationship === 'friends' ? 'friendship' : 'team') },
    polarity: words(FRIENDSHIP_POLARITY[polarities], polarities),
  };
}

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
