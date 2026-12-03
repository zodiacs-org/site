import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PEOPLE } from './people';
import { fullDegree } from './people-degrees';
import { SIGNS } from './signs';
import { PEOPLE_WITH_PUBLISHED_TIME_RECORD, personOpenSigns, personSheetChart, personSheetOffered, personSheetOptions } from './people-chart-sheet';
import { chartSheetContent } from './share-card';

const DASHES = /[–—]/u;

function openFacts(person: (typeof PEOPLE)[number]): string[] {
  return person.copy.blocks.flatMap((block) => block.facts).filter((fact) => fact.startsWith('sign-uncertain:'));
}

describe('People chart image (ZOD-399)', () => {
  it('draws every published person from the page record, never a new calculation', () => {
    for (const person of PEOPLE) {
      const chart = personSheetChart(person);
      expect(chart.bodies.map((body) => body.body)).toEqual(person.placements.map((placement) => placement.body));
      chart.bodies.forEach((body, index) => {
        // The full degree the page prints from, in the record's own sign.
        const placement = person.placements[index];
        const degree = fullDegree(person.slug, placement.body);
        expect(degree).not.toBeNull();
        expect(Math.floor(body.lon / 30)).toBe(SIGNS.findIndex((sign) => sign.slug === placement.sign));
        expect(body.lon).toBeCloseTo(Math.floor(body.lon / 30) * 30 + degree!, 9);
        expect(Math.abs(body.lon - placement.longitude)).toBeLessThan(0.006);
        expect(body.retrograde).toBe(placement.retrograde && placement.retrogradeStableAcrossDay !== false);
      });
      const stable = person.aspectsStableAcrossCivilDay
        .filter((aspect) => !person.moon.uncertain || (aspect.a !== 'Moon' && aspect.b !== 'Moon'));
      expect(chart.aspects).toHaveLength(stable.length);
      expect(chart.input.utc.toISOString()).toBe(new Date(person.computation.utcInstant).toISOString());
      expect(chart.input.timeKnown).toBe(false);
      expect(chart.angles).toBeNull();
      expect(chart.houses).toBeNull();
    }
  });

  it('names the person and the public birth date and place, with no birth time', () => {
    for (const person of PEOPLE) {
      const options = personSheetOptions(person);
      expect(options.title).toBe(person.displayName);
      expect(options.hideBirthDetails).toBe(false);
      expect(options.birthDetails?.date).toBe(person.birthDate.displayedDate);
      expect(options.birthDetails?.city).toBe(person.birthPlace.entityLabel.replace(/\s*[\u2013\u2014]\s*/gu, '-'));
      expect(options.birthDetails?.timeKnown).toBe(false);
    }
  });

  it('leaves open exactly the signs the page leaves open', () => {
    let moons = 0;
    let others = 0;
    for (const person of PEOPLE) {
      const open = personOpenSigns(person);
      const moon = open.filter((sign) => sign.body === 'Moon');
      expect(moon.length).toBe(person.moon.uncertain ? 1 : 0);
      expect(open.length - moon.length).toBe(openFacts(person).length);
      moons += moon.length;
      others += open.length - moon.length;

      const content = chartSheetContent(personSheetChart(person), personSheetOptions(person));
      for (const sign of open.filter((candidate) => candidate.body !== 'Moon')) {
        const row = content.rows.find((candidate) => candidate.body === sign.body);
        expect(row?.text).toMatch(/^[A-Z][a-z]+ \/ [A-Z][a-z]+$/u);
      }
      const directionOpen = person.placements.some((placement) => placement.retrogradeStableAcrossDay === false);
      if (open.length === 0 && !directionOpen) {
        expect(content.moonNote).toBeNull();
      } else {
        expect(content.moonNote).toMatch(/Needs a birth time$/u);
        for (const sign of open.filter((candidate) => candidate.body !== 'Moon')) {
          expect(content.moonNote).toContain(`${sign.body}: `);
        }
      }
      const words = [content.title, ...content.provenance, content.moonNote ?? '', content.engine].join('\n');
      expect(words).not.toMatch(DASHES);
      expect(words).toContain(person.displayName.replace(/\s*[\u2013\u2014]\s*/gu, '-'));
    }
    // The record itself: 218 unsettled Moons and 50 people with another open sign today.
    expect(moons).toBeGreaterThan(0);
    expect(others).toBeGreaterThan(0);
  });

  it("prints Antoni Gaudi's Sun at the arcminute of its full degree", () => {
    const gaudi = PEOPLE.find((person) => person.displayName.startsWith('Antoni Gaud'));
    expect(gaudi).toBeDefined();
    const content = chartSheetContent(personSheetChart(gaudi!), personSheetOptions(gaudi!));
    expect(content.rows.find((row) => row.body === 'Sun')?.text).toMatch(/04°00′$/u);
  });

  it('is not offered where the page qualifies the date, the place, the coordinates or the time', () => {
    const withheld = PEOPLE.filter((person) => !personSheetOffered(person)).map((person) => person.slug).sort();
    expect(withheld).toEqual([
      'ayrton-senna', 'bessie-smith', 'chabuca-granda', 'david-alfaro-siqueiros', 'edith-clarke',
      'frida-kahlo', 'misuzu-kaneko', 'ranjitsinhji', 'roberto-clemente', 'rufino-tamayo', 'sri-aurobindo',
    ]);
    const page = readFileSync(new URL('../pages/people/[slug].astro', import.meta.url), 'utf8');
    expect(page).toContain('const offersChartImage = personSheetOffered(person);');
    expect(page).toContain('{offersChartImage && (');
    // The page's published-time record and the image's list name the same people.
    const pageSlugs = [...page.matchAll(/const publishedTimeRecord = person\.slug === '([a-z-]+)'/gu)].map((match) => match[1]);
    expect(pageSlugs).toEqual([...PEOPLE_WITH_PUBLISHED_TIME_RECORD]);
  });

  it('measures each orb between the full-degree positions the image prints', () => {
    for (const person of PEOPLE) {
      const chart = personSheetChart(person);
      for (const aspect of chart.aspects) {
        const stored = person.aspectsStableAcrossCivilDay.find((candidate) => candidate.a === aspect.a && candidate.b === aspect.b);
        expect(stored).toBeDefined();
        expect(Math.abs(aspect.orb - stored!.orb)).toBeLessThanOrEqual(0.0051);
      }
    }
    const salam = PEOPLE.find((person) => person.slug === 'abdus-salam')!;
    const content = chartSheetContent(personSheetChart(salam), personSheetOptions(salam));
    const sunJupiter = content.cells.find((cell) => [cell.row, cell.column].sort().join('|') === 'Jupiter|Sun');
    expect(sunJupiter?.orb).toMatch(/^3°09′/u);
  });

  it('states nothing the day leaves open: direction, applying or separating, or the open Moon\'s orbs', () => {
    let openDirections = 0;
    for (const person of PEOPLE) {
      const content = chartSheetContent(personSheetChart(person), personSheetOptions(person));
      for (const placement of person.placements.filter((candidate) => candidate.retrogradeStableAcrossDay === false)) {
        openDirections += 1;
        expect(content.rows.find((row) => row.body === placement.body)?.retrograde).toBe(false);
        expect(content.moonNote).toContain(`${placement.body}: direction open`);
      }
      for (const cell of content.cells) expect(cell.orb).toMatch(/^\d+°\d{2}′$/u);
      expect(content.legend).toBe('Orb · only aspects that hold all day');
      expect(content.settings).not.toContain('Node');
      if (person.moon.uncertain) {
        expect(content.cells.some((cell) => cell.row === 'Moon' || cell.column === 'Moon')).toBe(false);
        expect(content.aspectScope).toContain('Moon, nodes & angles excluded');
      }
    }
    expect(openDirections).toBeGreaterThan(0);
    const faraday = PEOPLE.find((person) => person.slug === 'michael-faraday')!;
    const content = chartSheetContent(personSheetChart(faraday), personSheetOptions(faraday));
    expect(content.rows.find((row) => row.body === 'Mercury')?.retrograde).toBe(false);
    expect(content.moonNote).toContain('Mercury: direction open');
  });

  it('prints Ada Lovelace as her page does', () => {
    const ada = PEOPLE.find((person) => person.slug === 'ada-lovelace');
    expect(ada).toBeDefined();
    const content = chartSheetContent(personSheetChart(ada!), personSheetOptions(ada!));
    expect(content.title).toBe('Ada Lovelace');
    expect(content.provenance.join(' ')).toContain('1815-12-10');
    expect(content.provenance.join(' ')).toContain('Birth time unknown');
    expect(content.provenance.join(' ')).toContain('London');
    expect(content.moonNote).toBe('Moon: Pisces / Aries · Mercury: Scorpio / Sagittarius · Needs a birth time');
    expect(content.rows.find((row) => row.body === 'Mercury')?.text).toBe('Scorpio / Sagittarius');
  });

  it('is on every person page, which carries the catalog the image needs', () => {
    const page = readFileSync(new URL('../pages/people/[slug].astro', import.meta.url), 'utf8');
    expect(page).toContain('<PersonChartImage');
    // Only a page that offers the image carries the catalog its labels read.
    expect(page).toContain('clientUi={offersChartImage}');
    // Without JavaScript the button is hidden: plain CSS text, which Astro keeps as written.
    expect(page).toContain('<noscript><style is:inline>.person-image { display: none; }</style></noscript>');
  });

  it('draws chart images with the pastel sign discs, never the sign characters a platform turns into emoji', () => {
    const source = readFileSync(new URL('./share-card.ts', import.meta.url), 'utf8');
    const wheel = source.slice(source.indexOf('async function wheelSvgString'), source.indexOf('function loadSvg'));
    expect(wheel).toContain('await discDataUrls()');
    expect(wheel).toContain("img.setAttribute('href', disc)");
    expect(wheel).toContain('${sign.glyph}\\uFE0E');
  });
});
