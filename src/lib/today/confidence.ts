/**
 * The confidence line under a Today reading (FocusDeck). Its number is the
 * site's one rule (src/ai-tools/reading-confidence.ts) for the chart's detail
 * alone: 55 for a date, 70 for a date, time and place. No alignment adds to it
 * here, so the note says what the number counts and leaves closeness to each
 * alignment's own degrees, never claiming the five a close contact adds
 * elsewhere.
 *
 * The two numbers are written here and held to the rule by confidence.test.ts
 * rather than imported: one more importer of the rule's module would move it
 * out of the small shared chunk it sits in, and every page that loads that
 * chunk (Your Day among them) would pay for the split.
 */
import { READING_CONFIDENCE_NOTE } from '../reading-confidence-note';

export const TODAY_CONFIDENCE_NOTE = `${READING_CONFIDENCE_NOTE} Here it counts only how much of your chart is known; how close each alignment is shows in its degrees.`;

/** The value and note a Today reading prints, for a chart with or without its rising sign. */
export function todayConfidence(timed: boolean): { value: number; note: string } {
  return { value: timed ? 70 : 55, note: TODAY_CONFIDENCE_NOTE };
}
