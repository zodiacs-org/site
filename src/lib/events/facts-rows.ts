/**
 * The two facts-band rows that were wrong or awkward on live event pages
 * (ZOD-567), kept here so a unit test can read what the page prints.
 */
import { signNameFor } from './format';
import type { EventFacts } from './types';

/**
 * Where a retrograde cycle runs. `facts.signs` holds the signs in the order the
 * planet crosses them going backward (Mars: Virgo, then Leo), so the row reads
 * "Crosses back from Virgo into Leo".
 */
export function retrogradeSignsRow(
  signs: readonly string[],
  signName: (slug: string) => string = signNameFor,
): { label: string; value: string; sign: string } {
  return signs.length === 1
    ? { label: 'Entirely within', value: signName(signs[0]), sign: signs[0] }
    // The swatch stays on the sign the retrograde starts in, as the page has always shown.
    : { label: 'Crosses back from', value: signs.map(signName).join(' into '), sign: signs[0] };
}

/**
 * How much of the Sun or Moon is covered at maximum. A penumbral lunar eclipse
 * never enters the umbra, so its coverage is zero: that is no figure worth a
 * row, and "0% at most" reads as a mistake. Returns null when there is nothing
 * to say.
 */
export function eclipseCoverageRow(
  facts: Pick<EventFacts, 'family' | 'obscuration'>,
): { label: string; value: string } | null {
  if (facts.family !== 'eclipse' || facts.obscuration === undefined) return null;
  const percent = Math.round(facts.obscuration * 100);
  if (percent <= 0) return null;
  return { label: 'Sun or Moon covered', value: `${percent}% at most` };
}

/** The evidence disclosure's raw figure, left out under the same rule. */
export function eclipseObscurationEvidence(
  facts: Pick<EventFacts, 'obscuration'>,
): { label: string; value: string } | null {
  if (facts.obscuration === undefined || facts.obscuration <= 0) return null;
  return { label: 'Maximum obscuration', value: facts.obscuration.toFixed(3) };
}

/**
 * The day these two fixes went live. An event page that changed prints it as
 * "Updated" and the sitemap dates it the same (src/pages/sitemap.xml.ts).
 * Dated here, not in events-publication.json, whose bytes the developer plugin
 * bundles.
 */
export const EVENT_FACTS_ROWS_UPDATED = '2026-12-14';

/** Pages whose facts band changed: a two-sign retrograde, a penumbral lunar eclipse. */
export function eventFactsRowsChanged(
  facts: Pick<EventFacts, 'family' | 'signs' | 'eclipseKind'>,
): boolean {
  return (facts.family === 'retrograde' && facts.signs.length > 1)
    || (facts.family === 'eclipse' && facts.eclipseKind === 'penumbral');
}
