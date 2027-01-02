/**
 * The planets a chart with no birth time leaves out of the plain words
 * because they were near a sign boundary on the birth date, close enough that
 * the birth time could decide their sign (settled-signs.ts). A planet that
 * close may not cross the boundary that day at all, so the note says "near",
 * never "changing". The Moon and the Rising sign have notices of their own,
 * so they are not named here.
 * Light on purpose: the birth chart's first screen reads it without the
 * reader's cards.
 */
import type { Chart } from '../engine/types';
import { settledSignIndex } from '../profile/settled-signs';

/** The planets the plain words read, in the order the model reads them (model.ts). */
export const PLAIN_PLANETS = ['Sun', 'Moon', 'Venus', 'Mercury', 'Mars', 'Pluto', 'Jupiter', 'Uranus', 'Neptune', 'Saturn'] as const;

export function boundaryOmitted(chart: Chart): string[] {
  if (chart.input.timeKnown) return [];
  return PLAIN_PLANETS.filter((id) => {
    if (id === 'Moon') return false;
    const body = chart.bodies.find((row) => row.body === id);
    return Boolean(body) && settledSignIndex(id, body!.lon, false) === null;
  });
}

const listed = (ids: readonly string[]) => (ids.length === 1 ? ids[0] : `${ids.slice(0, -1).join(', ')} and ${ids.at(-1)}`);

/** "Mars was near a sign boundary on your birth date, so it is left out of the simple cards until you add a birth time." */
export function boundaryNote(ids: readonly string[], subject: 'self' | 'other' | 'famous' = 'self'): string | null {
  if (!ids.length) return null;
  const names = listed(ids);
  const one = ids.length === 1;
  const date = subject === 'self' ? 'your birth date' : 'that birth date';
  const until = subject === 'famous' ? 'since no birth time is known' : 'until you add a birth time';
  return `${names} ${one ? 'was' : 'were'} near a sign boundary on ${date}, so ${one ? 'it is' : 'they are'} left out of the simple cards ${until}.`;
}

/**
 * The same in one line, for the reader's whole chart (reader.ts), where the
 * wheel has no symbol for them: "Mars was near a sign boundary, so it waits
 * for a birth time."
 */
export function boundaryLine(ids: readonly string[], subject: 'self' | 'other' | 'famous' = 'self'): string | null {
  if (!ids.length) return null;
  const one = ids.length === 1;
  const then = subject === 'famous' ? `${one ? 'it is' : 'they are'} left out` : `${one ? 'it waits' : 'they wait'} for a birth time`;
  return `${listed(ids)} ${one ? 'was' : 'were'} near a sign boundary, so ${then}.`;
}
