/**
 * A person's own Year Ahead Score in one line (0.7.2, ZOD-441), in its two parts: the score with its label, and the
 * month to lean into and the one to pace. The answer's headline joins them (./answer-delight.ts); the Year Ahead card
 * shows the second part under its score ring, so the score is never said twice on the card. Pure and small, so the
 * card can share it.
 */
export interface YearHeadlineInput {
  score: number | null;
  label: string | null;
  best: { month: string; name: string } | null;
  hardest: { month: string; name: string } | null;
}

const lowerFirst = (text: string) => `${text.charAt(0).toLowerCase()}${text.slice(1)}`;

/** "Your year ahead scores 7.3 out of 10, a strong year" and "lean into March and pace yourself through August", or null without a score. */
export function yearHeadlineParts(data: YearHeadlineInput): { score: string; months: string | null } | null {
  if (data.score === null) return null;
  return {
    score: `Your year ahead scores ${data.score.toFixed(1)} out of 10${data.label ? `, ${lowerFirst(data.label)}` : ''}`,
    months: data.best && data.hardest && data.best.month !== data.hardest.month ? `lean into ${data.best.name} and pace yourself through ${data.hardest.name}` : null,
  };
}
