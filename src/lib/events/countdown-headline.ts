/**
 * The words of the big countdown on an eclipse's page (EclipseHero.astro),
 * read from what the shared countdown script has already printed. Nothing
 * here imports countdown.ts as code: the two scripts must share no module,
 * or every event page's countdown waits for a file (CountdownScript.astro).
 */
import type { CountdownParts } from './countdown';

export interface CountdownHeadline {
  value: number;
  /** The words under the number: 'days to go', '1' reads 'day to go'. */
  unit: string;
  /** The smaller units still worth printing beside it. */
  rest: readonly ('hours' | 'minutes' | 'seconds')[];
}

/** The one large number of a big countdown: days, then hours on the last day, then minutes, then seconds. */
export function countdownHeadline({ days, hours, minutes, seconds }: Pick<CountdownParts, 'days' | 'hours' | 'minutes' | 'seconds'>): CountdownHeadline {
  const say = (value: number, name: string, rest: CountdownHeadline['rest']): CountdownHeadline =>
    ({ value, unit: `${name}${value === 1 ? '' : 's'} to go`, rest });
  if (days > 0) return say(days, 'day', ['hours', 'minutes', 'seconds']);
  if (hours > 0) return say(hours, 'hour', ['minutes', 'seconds']);
  if (minutes > 0) return say(minutes, 'minute', ['seconds']);
  return say(seconds, 'second', []);
}

/**
 * 'Mon, August 2, 2027 at 6:06 AM (America/New York)' as the moment and the
 * zone on lines of their own. Null while the server's UTC line is still there.
 */
export function splitLocalMoment(text: string): { moment: string; zone: string } | null {
  const [, moment, place] = /^(.*) \(([^)]*)\)$/u.exec(text) ?? [];
  if (moment) return { moment, zone: `Your time, ${place}` };
  return /\bUTC$/u.test(text) ? null : { moment: text, zone: 'Your time' };
}

/** '1 days, 1 hours and 3 minutes to go.' as a person says it. */
export function singularUnits(text: string): string {
  return text.replace(/\b1 (day|hour|minute)s\b/gu, '1 $1');
}
