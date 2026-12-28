/**
 * What the home page carries for each famous person in its row of names. By
 * itself, so that the sample chart on the translated homes (DemoChart.tsx)
 * and the page's own script (home/plain-chart.ts) load no People records.
 */
import type { Chart } from './engine/types';

/** What the chart reader reads of a chart, and no more: the page carries it for everyone in the row. */
export type PlainChart = Pick<Chart, 'angles' | 'houses' | 'moonSignCandidates'> & {
  input: { timeKnown: boolean };
  bodies: readonly { body: string; lon: number }[];
  aspects: readonly Pick<Chart['aspects'][number], 'a' | 'b' | 'type' | 'orb'>[];
};

/** The aspects that the wheel draws (chart-words/model.ts). */
export const drawnAspects = (aspects: Iterable<PlainChart['aspects'][number]>): PlainChart['aspects'] => (
  [...aspects].filter(({ a, b, type, orb }) => type !== 'conjunction' && orb < 6 && !`${a}${b}`.includes('Node'))
    .map(({ a, b, type, orb }) => ({ a, b, type, orb: Number(orb.toFixed(2)) })));

/** One of the three rows beside the chart, and the note it opens. */
export interface FamousRow {
  title: string;
  copy: string;
  /** The sign whose disc stands beside it, or null where the date alone leaves it open. */
  sign: string | null;
  hue: string;
  degree: string;
  kind: string;
  note: string;
}

export interface FamousChart {
  slug: string;
  name: string;
  /** The name on the picker's button. */
  short: string;
  /** One true line about them. */
  who: string;
  /** Their Sun sign, whose disc the button wears. */
  sun: string;
  chart: PlainChart;
  rows: readonly FamousRow[];
  /** The line under the rows, up to its link. */
  receipt: string;
  source: { href: string; label: string };
  /** Their own page, with the full wheel; null for Frida Kahlo, whose full wheel is in the frame. */
  page: string | null;
}
