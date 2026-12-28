/**
 * The famous people whose charts a visitor can pick on the home page
 * (src/islands/FamousCharts.tsx, src/home/plain-chart.ts). Built with the
 * page: each chart is worked out here from a sourced birth date, and the page
 * carries only what the picker shows.
 *
 * Nobody here has a sourced birth time. So there is no rising sign and there
 * are no life areas, a Moon that changed signs that day is left open, and the
 * page says both.
 *
 * Seven of the eight are living. The owner approved each by name for this row
 * and for nothing else (docs/PHASE5-PEOPLE-HOME-PICKER-DECISION-2026-12-28.md),
 * and `famousChart` refuses anyone living who is not on that list. The words
 * say what astrology says of everyone with a sign, never what one person is
 * like, and nothing here links to a living person's page.
 */
import { chartWordsModel } from './chart-words/model';
import { findAspects } from './engine/aspects';
import { computeBodies } from './engine/full';
import type { Chart } from './engine/types';
import { PEOPLE } from './people';
import { signTagline } from './sign-display';
import { signForLongitude, type Sign } from './signs';

/** What the chart reader reads of a chart, and no more: the page carries it for everyone in the row. */
type PlainChart = Pick<Chart, 'angles' | 'houses' | 'moonSignCandidates'> & {
  input: { timeKnown: boolean };
  bodies: readonly { body: string; lon: number }[];
  aspects: readonly Pick<Chart['aspects'][number], 'a' | 'b' | 'type' | 'orb'>[];
};

/** One of the three rows beside the chart, and the note it opens. */
interface FamousRow {
  title: string;
  copy: string;
  /** The sign whose disc stands beside it, or null where the date alone leaves it open. */
  sign: string | null;
  hue: string;
  note: string;
}

export interface FamousChart {
  slug: string;
  name: string;
  /** The name on the button. */
  short: string;
  /** One true line about them: their work and their years. */
  who: string;
  /** Their Sun sign, whose disc the button wears. */
  sun: string;
  chart: PlainChart;
  rows: readonly FamousRow[];
  /** The line under the rows, up to its link to `source`. */
  receipt: string;
  source: string;
}

/** The part of a People record (src/data/people.json) that the row needs. */
export interface Sourced {
  slug: string;
  displayName: string;
  shortDescription: string;
  living: boolean;
  birthDate: { displayedDate: string };
  /** Noon at the birthplace, and the two ends of that day there. */
  computation: { utcInstant: string; civilDayStartUtc: string; civilDayEndUtc: string };
  sources: { wikidata: { entityUrl: string } };
}

/** He has no People record. Wikidata Q317521, read 28 December 2026: born 28 June 1971 (7 references) in Pretoria, UTC+2. */
export const ELON_MUSK: Sourced = {
  slug: 'elon-musk',
  displayName: 'Elon Musk',
  shortDescription: 'Businessman · born 1971',
  living: true,
  birthDate: { displayedDate: '1971-06-28' },
  computation: {
    utcInstant: '1971-06-28T10:00:00.000Z',
    civilDayStartUtc: '1971-06-27T22:00:00.000Z',
    civilDayEndUtc: '1971-06-28T22:00:00.000Z',
  },
  sources: { wikidata: { entityUrl: 'https://www.wikidata.org/wiki/Q317521' } },
};

/** The living people the owner approved for this row. famous-charts.test.ts holds the list to the decision record. */
export const APPROVED_LIVING: readonly string[] = [
  'timothee-chalamet', 'taylor-swift', 'elon-musk', 'zendaya', 'erling-haaland', 'harry-styles', 'sabrina-carpenter',
];

/** Who can be picked, in the order of the buttons. The page opens on the first, whose Sun and Moon signs the date settles. */
export const FAMOUS_PICKS = [
  { slug: 'timothee-chalamet', short: 'Timothée', who: 'Actor' },
  { slug: 'taylor-swift', short: 'Taylor Swift', who: 'Singer' },
  { slug: 'elon-musk', short: 'Elon Musk', who: 'Founder of SpaceX' },
  { slug: 'zendaya', short: 'Zendaya', who: 'Actor' },
  { slug: 'erling-haaland', short: 'Haaland', who: 'Footballer' },
  { slug: 'harry-styles', short: 'Harry Styles', who: 'Singer' },
  { slug: 'sabrina-carpenter', short: 'Sabrina', who: 'Singer' },
  { slug: 'albert-einstein', short: 'Einstein', who: 'Physicist' },
] as const;

const longDate = (date: string) => new Intl.DateTimeFormat('en-US', {
  timeZone: 'UTC', month: 'long', day: 'numeric', year: 'numeric',
}).format(new Date(`${date}T12:00:00Z`));

/** "Actor, born 1995", or "Physicist, 1879 to 1955", with the years of the record. */
function lived(person: Sourced, who: string): string {
  const born = person.birthDate.displayedDate.slice(0, 4);
  if (person.living) return `${who}, born ${born}`;
  const died = /(\d{4})$/u.exec(person.shortDescription);
  if (!died) throw new Error(`${person.slug} has no years to print`);
  return `${who}, ${born} to ${died[1]}`;
}

/** The sky at noon that day where they were born, with what holds from the first minute of the day to the last. */
export function daySky({ utcInstant, civilDayStartUtc, civilDayEndUtc }: Sourced['computation']) {
  const [noon, start, end] = [utcInstant, civilDayStartUtc, civilDayEndUtc].map((at) => computeBodies(new Date(at))
    .filter(({ body }) => !body.includes('Node')));
  const key = ({ a, b, type }: PlainChart['aspects'][number]) => `${a} ${type} ${b}`;
  const ends = [start, end].map((bodies) => new Set(findAspects(bodies).map(key)));
  const moons = [start, end].map((bodies) => signForLongitude(bodies.find(({ body }) => body === 'Moon')!.lon));
  return {
    bodies: noon,
    /** The Moon's sign as the day began and as it ended. */
    moons,
    aspects: findAspects(noon).filter((aspect) => ends.every((held) => held.has(key(aspect)))),
  };
}

const everyone = (symbol: string, sign: Sign) => {
  const line = signTagline(sign);
  return `Astrology says this of everyone with the ${symbol} in ${sign.name}: ${line.charAt(0).toLowerCase()}${line.slice(1)}`;
};

function rows(person: Sourced, sun: Sign, [from, to]: readonly Sign[]): FamousRow[] {
  const open = { sign: null, hue: 'var(--hair-3)' };
  return [
    {
      title: `Sun in ${sun.name}`,
      copy: 'Identity, purpose, and the direction to grow into.',
      sign: sun.slug, hue: sun.hue,
      note: everyone('Sun', sun),
    },
    from.slug === to.slug ? {
      title: `Moon in ${from.name}`,
      copy: 'Emotional needs, instinct, and what feels steady.',
      sign: from.slug, hue: from.hue,
      note: everyone('Moon', from),
    } : {
      ...open,
      title: `Moon in ${from.name} or ${to.name}`,
      copy: 'It changed signs that day, so a date alone cannot say which.',
      note: `The Moon moved from ${from.name} into ${to.name} on ${longDate(person.birthDate.displayedDate)}. Our sources give no birth time, so we leave it open and off the wheel.`,
    },
    {
      ...open,
      title: 'Rising sign left open',
      copy: 'It takes a birth time, and our sources give none.',
      note: 'The rising sign changes about every two hours, so a date alone cannot settle it. The areas of life on the wheel need a birth time too.',
    },
  ];
}

export function famousChart(person: Sourced, short: string, who: string): FamousChart {
  if (person.living && !APPROVED_LIVING.includes(person.slug)) {
    throw new Error(`${person.slug} is living and not approved for the home page`);
  }
  const { bodies, moons, aspects } = daySky(person.computation);
  const sun = signForLongitude(bodies.find(({ body }) => body === 'Sun')!.lon);
  const chart: PlainChart = {
    input: { timeKnown: false },
    bodies: bodies.map(({ body, lon }) => ({ body, lon: Number(lon.toFixed(4)) })),
    angles: null,
    houses: null,
    // Only those the wheel draws (chart-words/model.ts).
    aspects: aspects.filter(({ type, orb }) => type !== 'conjunction' && orb < 6)
      .map(({ a, b, type, orb }) => ({ a, b, type, orb: Number(orb.toFixed(2)) })),
    moonSignCandidates: [...new Set(moons.map(({ slug }) => slug))],
  };
  // The rows say why the Moon or the rising sign is open. A planet on the edge of a sign is left off the wheel too.
  const edge = chartWordsModel(chart as unknown as Chart, { subject: 'famous' }).missing.filter((id) => id !== 'Moon' && id !== 'Rising');
  const without = edge.length ? `, without ${edge.join(' and ')}, too close to the edge of a sign to place` : '';
  return {
    slug: person.slug,
    name: person.displayName,
    short,
    who: lived(person, who),
    sun: sun.slug,
    chart,
    rows: rows(person, sun, moons),
    receipt: `${longDate(person.birthDate.displayedDate)} · birth time not in our sources, so this is the sky at noon that day${without} · `,
    source: person.sources.wikidata.entityUrl,
  };
}

export function famousCharts(): FamousChart[] {
  return FAMOUS_PICKS.map(({ slug, short, who }) => {
    const person: Sourced | undefined = slug === ELON_MUSK.slug ? ELON_MUSK : PEOPLE.find((record) => record.slug === slug);
    if (!person) throw new Error(`${slug} has no People record`);
    return famousChart(person, short, who);
  });
}
