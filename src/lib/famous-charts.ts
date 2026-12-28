/**
 * The famous people a visitor can pick on the home page, beside Frida Kahlo
 * (src/islands/DemoChart.tsx, src/home/plain-chart.ts). Built with the page:
 * a person's row is worked out here from their published People record, and
 * the page carries only what the picker shows.
 *
 * Each one is on the reviewed list of people who have died
 * (docs/phase5/people-pilot/index-policy.json). A living person's page may be
 * linked only from the places the owner named for that person, and the home
 * page is not one of them, so `famousCharts` refuses a living record.
 *
 * The records give a birth date and no time. So there is no rising sign and
 * there are no life areas, a Moon that changed signs that day is left open,
 * and the page says both.
 */
import { drawnAspects, type FamousChart, type FamousRow, type PlainChart } from './famous-chart-shape';
import { PEOPLE, type PersonRecord } from './people';
import { fullDegree } from './people-degrees';
import { signTagline } from './sign-display';
import { SIGNS, signBySlug } from './signs';

/** Who can be picked, in the order of the buttons, after Frida Kahlo. */
export const FAMOUS_PICKS = [
  { slug: 'bruce-lee', short: 'Bruce Lee', who: 'Martial arts star' },
  { slug: 'marilyn-monroe', short: 'Marilyn', who: 'Film star' },
  { slug: 'freddie-mercury', short: 'Freddie', who: 'Singer' },
  { slug: 'audrey-hepburn', short: 'Audrey', who: 'Film star' },
  { slug: 'albert-einstein', short: 'Einstein', who: 'Physicist' },
  { slug: 'diego-maradona', short: 'Maradona', who: 'Footballer' },
  { slug: 'vincent-van-gogh', short: 'Van Gogh', who: 'Painter' },
] as const;

const OPEN_HUE = 'var(--hair-3)';

const longDate = (date: string) => new Intl.DateTimeFormat('en-US', {
  timeZone: 'UTC', month: 'long', day: 'numeric', year: 'numeric',
}).format(new Date(`${date}T12:00:00Z`));

/** "Physicist, 1879 to 1955", with the years of the published record. */
function lived(person: PersonRecord, who: string): string {
  const years = /(\d{4})\D(\d{4})$/u.exec(person.shortDescription);
  if (!years) throw new Error(`${person.slug} has no years to print`);
  return `${who}, ${years[1]} to ${years[2]}`;
}

function plainChart(person: PersonRecord): PlainChart {
  return {
    input: { timeKnown: false },
    bodies: person.placements.map((placement) => ({
      body: placement.body,
      lon: Number((SIGNS.findIndex((sign) => sign.slug === placement.sign) * 30
        + (fullDegree(person.slug, placement.body) ?? placement.degree)).toFixed(4)),
    })),
    angles: null,
    houses: null,
    aspects: drawnAspects(person.aspectsStableAcrossCivilDay),
    moonSignCandidates: person.moon.uncertain
      ? [person.moon.signAtCivilDayStart, person.moon.signAtCivilDayEnd]
      : [person.moon.sign],
  };
}

function rows(person: PersonRecord, short: string): FamousRow[] {
  const sun = signBySlug(person.sunSign.slug);
  const [from, to] = [person.moon.signAtCivilDayStart, person.moon.signAtCivilDayEnd].map(signBySlug);
  const moon = signBySlug(person.moon.sign);
  return [
    {
      title: `Sun in ${sun.name}`,
      copy: 'Identity, purpose, and the direction to grow into.',
      sign: sun.slug, hue: sun.hue, degree: '', kind: 'Planet',
      note: `${signTagline(sun)} ${short}’s Sun uses this style.`,
    },
    person.moon.uncertain ? {
      title: `Moon in ${from.name} or ${to.name}`,
      copy: 'It changed signs that day, so a date alone cannot say which.',
      sign: null, hue: OPEN_HUE, degree: '', kind: 'Planet',
      note: `The Moon moved from ${from.name} into ${to.name} on ${longDate(person.birthDate.displayedDate)}. Our sources give no birth time, so we leave it open and off the wheel.`,
    } : {
      title: `Moon in ${moon.name}`,
      copy: 'Emotional needs, instinct, and what feels steady.',
      sign: moon.slug, hue: moon.hue, degree: '', kind: 'Planet',
      note: `${signTagline(moon)} ${short}’s Moon uses this style.`,
    },
    {
      title: 'Rising sign left open',
      copy: 'It takes a birth time, and our sources give none.',
      sign: null, hue: OPEN_HUE, degree: '', kind: 'Rising sign',
      note: 'The rising sign changes about every two hours, so a date alone cannot settle it. The areas of life on the wheel need a birth time too.',
    },
  ];
}

export function famousChart(person: PersonRecord, short: string, who: string): FamousChart {
  if (person.living || !person.indexEligibility.eligible) {
    throw new Error(`${person.slug} cannot be offered on the home page`);
  }
  return {
    slug: person.slug,
    name: person.displayName,
    short,
    who: lived(person, who),
    sun: person.sunSign.slug,
    chart: plainChart(person),
    rows: rows(person, short),
    receipt: `${longDate(person.birthDate.displayedDate)} · birth time not in our sources, so this is the sky at noon that day · `,
    source: { href: person.sources.wikidata.entityUrl, label: 'birth date source' },
    page: `/people/${person.slug}/`,
  };
}

export function famousCharts(): FamousChart[] {
  return FAMOUS_PICKS.map(({ slug, short, who }) => {
    const person = PEOPLE.find((record) => record.slug === slug);
    if (!person) throw new Error(`${slug} has no People record`);
    return famousChart(person, short, who);
  });
}
