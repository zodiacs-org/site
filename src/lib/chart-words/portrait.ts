/**
 * A chart said in one sentence (manners.ts), from a computed chart: the Sun,
 * Moon and Rising signs with a birth time, and otherwise the Sun and a Moon
 * that stayed in one sign all day. English only. Shared by the birth chart's
 * first screen (ChartReveal.tsx) and the guided tour's first chapter.
 */
import { placementCards, type PlacementCard } from '../chart-reveal';
import type { Chart } from '../engine/types';
import { SIGNS } from '../signs';
import { signature, untimedPortrait } from './manners';

const NAMES = SIGNS.map((sign) => sign.name);
const indexOf = (slug: string) => SIGNS.findIndex((sign) => sign.slug === slug);

export function portraitOf(cards: readonly PlacementCard[], subject: 'self' | 'other' = 'self'): string | null {
  const [sun, moon, rising] = cards;
  const sign = (card: PlacementCard) => (card.state === 'sign' ? indexOf(card.slug) : null);
  const [s, m, r] = [sign(sun), sign(moon), sign(rising)];
  if (s !== null && m !== null && r !== null) return signature(NAMES, s, m, r);
  return untimedPortrait(NAMES, s, m, subject);
}

export function chartPortrait(chart: Chart, subject: 'self' | 'other' = 'self'): string | null {
  return portraitOf(placementCards(chart, () => ''), subject);
}
