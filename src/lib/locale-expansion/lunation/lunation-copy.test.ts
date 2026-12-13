/**
 * The full and new Moon pages in Spanish, Portuguese, French and Italian,
 * rendered for every date the English publishes (62 of each, 2026 to 2030):
 * the defects the 13 December 2026 review found, held so they cannot return.
 *
 * - No sentence twice on a page, and no word said twice in the prose a reader
 *   reads from the top (the lead, the eclipse note and the reading), beyond
 *   the page's own name ("Luna nueva en Capricornio") and the Sun and Moon.
 * - The new Moon pages of two signs read differently, and the full Moon pages
 *   stay under the shingle similarity the horoscope program allows (0.75).
 * - An eclipse names its kind, in the word order of the language.
 * - French puts a narrow no-break space (U+202F) before : ; ? ! and %, as the
 *   released French horoscopes and daily page do.
 * - Italian writes the first of the month "1°" in every date the page prints.
 * - A local time states only an offset the instant has in that zone.
 * - A page whose date has passed still reads true: no future tense.
 * - Russian is out of scope here (held, and left as it is).
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SIGN_SLUGS, signBySlug, signName } from '../../signs';
import { solarHouse } from '../../daily';
import { horoscopeShingleJaccard } from '../../horoscope-program';
import { lunationCopy } from './modules';
import { lunations } from './catalog';
import type { LunationCopy, LunationFacts, LunationKind } from './types';

const LOCALES = ['es', 'pt', 'fr', 'it'] as const;
type Locale = (typeof LOCALES)[number];
const KINDS: LunationKind[] = ['full', 'new'];
const ALL = KINDS.flatMap((kind) => lunations(kind).map((entry) => ({ kind, ...entry })));

const sentences = (text: string) => text.split(/(?<=[.!?])\s+(?=[\p{Lu}¿«"])/u).map((part) => part.trim()).filter(Boolean);
const words = (text: string) => text.toLowerCase().match(/\p{L}+/gu) ?? [];

/** Every sentence the page prints from the copy, in reading order. */
function pageTexts(copy: LunationCopy, facts: LunationFacts): string[] {
  return [
    copy.lead(facts), copy.eclipseNote(facts), ...copy.meaning(facts), copy.signNotesIntro,
    ...SIGN_SLUGS.map((sun) => copy.signNote(sun, solarHouse(facts.sign, sun), facts)),
    copy.confidenceNote, copy.method, ...copy.faq(facts).flatMap(({ q, a }) => [q, a]),
  ].filter(Boolean);
}

/** The words a page may repeat: its own name, and the Sun and the Moon. */
const SKY: Record<Locale, string[]> = {
  es: ['sol', 'luna'], pt: ['sol', 'lua'], fr: ['soleil', 'lune'], it: ['sole', 'luna'],
};

describe('a Moon page says nothing twice', () => {
  for (const locale of LOCALES) {
    it(`${locale}: every full and new Moon, 2026 to 2030`, () => {
      const copy = lunationCopy(locale);
      const problems: string[] = [];
      for (const { kind, date, facts } of ALL) {
        const seen = new Set<string>();
        for (const sentence of pageTexts(copy, facts).flatMap(sentences)) {
          if (seen.has(sentence)) problems.push(`${kind} ${date}: sentence twice: ${sentence}`);
          seen.add(sentence);
        }
        const allowed = new Set([...words(copy.h1(facts)), ...SKY[locale]]);
        const counts = new Map<string, number>();
        const prose = [copy.lead(facts), copy.eclipseNote(facts), ...copy.meaning(facts)].join(' ');
        for (const word of words(prose)) if (word.length >= 5 && !allowed.has(word)) counts.set(word, (counts.get(word) ?? 0) + 1);
        const twice = [...counts].filter(([, n]) => n > 1).map(([word]) => word);
        if (twice.length) problems.push(`${kind} ${date}: "${twice.join('", "')}" twice in: ${prose}`);
      }
      expect(problems.slice(0, 8), `${problems.length} repeats`).toEqual([]);
    });
  }
});

describe('Moon pages for different signs read differently', () => {
  for (const locale of LOCALES) {
    it(`${locale}: the reading of any two signs`, () => {
      const copy = lunationCopy(locale);
      for (const kind of KINDS) {
        const bySign = new Map<string, string>();
        for (const { facts } of lunations(kind)) {
          if (!facts.eclipse && !bySign.has(facts.sign)) bySign.set(facts.sign, copy.meaning(facts).join(' '));
        }
        expect(bySign.size, `${kind}: one plain page per sign`).toBe(12);
        const readings = [...bySign];
        // The new Moon names a first step of its own in each sign; the full Moon names the sign's themes.
        const limit = kind === 'new' ? 0.5 : 0.75;
        for (let a = 0; a < readings.length; a += 1) {
          for (let b = a + 1; b < readings.length; b += 1) {
            const similarity = horoscopeShingleJaccard(readings[a][1], readings[b][1]);
            expect(similarity, `${kind} ${readings[a][0]} and ${readings[b][0]}`).toBeLessThan(limit);
          }
        }
      }
    });
  }
});

/** How each language names the kind of eclipse, and in which order it puts the words. */
const ECLIPSE_NAMES: Record<Locale, Record<string, RegExp>> = {
  es: {
    'solar:total': /un eclipse total de Sol/u, 'solar:annular': /un eclipse anular de Sol/u, 'solar:partial': /un eclipse parcial de Sol/u,
    'lunar:total': /un eclipse total de Luna/u, 'lunar:partial': /un eclipse parcial de Luna/u, 'lunar:penumbral': /un eclipse penumbral de Luna/u,
  },
  pt: {
    'solar:total': /um eclipse solar total/u, 'solar:annular': /um eclipse solar anular/u, 'solar:partial': /um eclipse solar parcial/u,
    'lunar:total': /um eclipse lunar total/u, 'lunar:partial': /um eclipse lunar parcial/u, 'lunar:penumbral': /um eclipse lunar penumbral/u,
  },
  fr: {
    'solar:total': /une éclipse totale de Soleil/u, 'solar:annular': /une éclipse annulaire de Soleil/u, 'solar:partial': /une éclipse partielle de Soleil/u,
    'lunar:total': /une éclipse totale de Lune/u, 'lunar:partial': /une éclipse partielle de Lune/u, 'lunar:penumbral': /une éclipse pénombrale de Lune/u,
  },
  it: {
    'solar:total': /un’eclissi totale di Sole/u, 'solar:annular': /un’eclissi anulare di Sole/u, 'solar:partial': /un’eclissi parziale di Sole/u,
    'lunar:total': /un’eclissi totale di Luna/u, 'lunar:partial': /un’eclissi parziale di Luna/u, 'lunar:penumbral': /un’eclissi penombrale di Luna/u,
  },
};

describe('an eclipse page names the kind of eclipse', () => {
  const eclipses = ALL.filter(({ facts }) => facts.eclipse);
  it('the catalog has each kind the names cover', () => {
    const kinds = new Set(eclipses.map(({ facts }) => `${facts.eclipse!.type}:${facts.eclipse!.kind}`));
    expect([...kinds].sort()).toEqual(Object.keys(ECLIPSE_NAMES.es).sort());
  });
  for (const locale of LOCALES) {
    it(`${locale}: every eclipse from 2026 to 2030`, () => {
      const copy = lunationCopy(locale);
      for (const { date, facts } of eclipses) {
        const note = copy.eclipseNote(facts);
        expect(note, `${date}`).toMatch(ECLIPSE_NAMES[locale][`${facts.eclipse!.type}:${facts.eclipse!.kind}`]);
        // A solar eclipse falls only at a new Moon and a lunar one only at a full Moon.
        expect(facts.kind, date).toBe(facts.eclipse!.type === 'solar' ? 'new' : 'full');
      }
    });
  }
});

describe('French Moon pages set the narrow no-break space', () => {
  it('before : ; ? ! and %, everywhere but between the digits of a time', () => {
    const copy = lunationCopy('fr');
    const problems: string[] = [];
    for (const { date, facts } of ALL) {
      const texts = [copy.title(facts), copy.description(facts), copy.confidence(40), copy.crumbsRoot, ...pageTexts(copy, facts)];
      for (const text of texts) {
        for (const match of text.matchAll(/(.)([:;?!%])/gu)) {
          if (match[2] === ':' && /\d/u.test(match[1]) && /\d/u.test(text[match.index! + 2] ?? '')) continue;
          if (match[1] !== ' ') problems.push(`${date}: "${match[1]}${match[2]}" in ${text}`);
        }
      }
    }
    expect(problems.slice(0, 8), `${problems.length} spaces`).toEqual([]);
  });
});

describe('Italian writes the first of the month as 1°', () => {
  const firsts = ALL.filter(({ date }) => date.endsWith('-01'));
  it('the catalog has Moons on the first of a month', () => {
    expect(firsts.map(({ kind, date }) => `${kind} ${date}`)).toEqual(['full 2026-02-01', 'full 2026-05-01', 'new 2030-06-01']);
  });
  it('in the day the page prints and in every sentence with a date', () => {
    const copy = lunationCopy('it');
    for (const { date, facts } of firsts) {
      expect(copy.day!(facts.at), date).toMatch(/^1° \p{L}+ \d{4}$/u);
      for (const text of [copy.title(facts), copy.description(facts), copy.lead(facts), ...copy.faq(facts).flatMap(({ q, a }) => [q, a])]) {
        expect(text, date).not.toMatch(/(?:^|\s)1 (?:gennaio|febbraio|marzo|aprile|maggio|giugno|luglio|agosto|settembre|ottobre|novembre|dicembre)/u);
      }
    }
  });
  it('the page prints its dates through the copy, not around it', () => {
    const source = readFileSync(new URL('../../../components/localized/LocalizedLunationPage.astro', import.meta.url), 'utf8');
    expect(source).not.toMatch(/dayMonthYear\(locale, (?:facts|item)/u);
    expect(source).toMatch(/c\.day \? c\.day\(at\)/u);
  });
});

/** The UTC offset of a zone at an instant, in hours. */
function offsetHours(at: string, timeZone: string): number {
  const name = new Intl.DateTimeFormat('en-US', { timeZone, timeZoneName: 'shortOffset' })
    .formatToParts(new Date(at)).find((part) => part.type === 'timeZoneName')?.value ?? 'GMT';
  const match = /GMT([+-]\d+)(?::(\d+))?/u.exec(name);
  return match ? Number(match[1]) + Math.sign(Number(match[1])) * Number(match[2] ?? 0) / 60 : 0;
}

describe('a local time states only the offset the zone has at that instant', () => {
  it('Portuguese: Brasília is three hours behind UTC and Portugal at UTC or one hour ahead, on every date', () => {
    const copy = lunationCopy('pt');
    for (const { date, facts } of ALL) {
      expect(copy.faq(facts)[0].a, date).toMatch(/três horas a menos que o UTC/u);
      expect(offsetHours(facts.at, 'America/Sao_Paulo'), `${date} São Paulo`).toBe(-3);
      expect([0, 1], `${date} Lisbon`).toContain(offsetHours(facts.at, 'Europe/Lisbon'));
    }
  });
  it('Spanish, French and Italian name the offset the instant has', () => {
    const SPANISH_HOURS = ['', 'una', 'dos', 'tres', 'cuatro', 'cinco', 'seis'];
    const FRENCH_HOURS = ['', 'une', 'deux', 'trois', 'quatre', 'cinq', 'six'];
    for (const { date, facts } of ALL) {
      const es = lunationCopy('es').faq(facts)[0].a;
      expect(es, date).toContain(`España peninsular, que en esa fecha va ${SPANISH_HOURS[offsetHours(facts.at, 'Europe/Madrid')]} hora`);
      expect(es, date).toContain(`Ciudad de México, que va ${SPANISH_HOURS[-offsetHours(facts.at, 'America/Mexico_City')]} horas por detrás`);
      const fr = lunationCopy('fr').faq(facts)[0].a;
      expect(fr, date).toContain(`à cette date ${FRENCH_HOURS[offsetHours(facts.at, 'Europe/Paris')]} heure`);
      expect(fr, date).toContain(`Québec, qui a ${FRENCH_HOURS[-offsetHours(facts.at, 'America/Toronto')]} heures de retard`);
      expect(lunationCopy('it').faq(facts)[0].a, date).toContain(`(UTC+${offsetHours(facts.at, 'Europe/Rome')}); d’`);
    }
  });
});

/** Future forms that would make a page false once its date has passed. */
const whole = (forms: string) => new RegExp(`(?<!\\p{L})(?:${forms})(?!\\p{L})`, 'iu');
const FUTURE: Record<Locale, RegExp> = {
  es: whole('será|serán|habrá|llegará|ocurrirá|tendrá lugar'),
  pt: whole('será|serão|haverá|chegará|acontecerá|ocorrerá'),
  fr: whole('sera|seront|aura lieu|arrivera|se produira'),
  it: whole('sarà|saranno|arriverà|avverrà'),
};

describe('a Moon page reads true after its date', () => {
  it('the check finds a future form', () => {
    expect('La Luna nueva será visible.').toMatch(FUTURE.es);
    expect('Elle sera exacte.').toMatch(FUTURE.fr);
    expect('Sarà esatta.').toMatch(FUTURE.it);
    expect('Ela será exata.').toMatch(FUTURE.pt);
    expect('Elle serait exacte.').not.toMatch(FUTURE.fr);
  });
  // The English pages state each lunation in the present ("On December 9 the
  // Moon passes between Earth and the Sun"), which stays true once it has
  // passed; the localized pages do the same.
  for (const locale of LOCALES) {
    it(`${locale}: no future tense about the Moon, on any date`, () => {
      const copy = lunationCopy(locale);
      for (const { date, facts } of ALL) {
        for (const text of [copy.title(facts), copy.description(facts), ...pageTexts(copy, facts)]) {
          expect(text, date).not.toMatch(FUTURE[locale]);
        }
      }
    });
  }
});

describe('the hour takes the article of its number', () => {
  // Spanish: "a la 01:28", "a las 00:51" (las cero horas). Brazilian
  // Portuguese: "à 01:28" and "à 00:51" (a zero hora), "às" from 02:00.
  it('Spanish and Portuguese, on every date', () => {
    for (const { date, facts } of ALL) {
      const hour = facts.at.slice(11, 13);
      const es = lunationCopy('es').lead(facts);
      const pt = lunationCopy('pt').lead(facts);
      expect(es, date).toContain(`${hour === '01' ? 'a la' : 'a las'} ${hour}:`);
      expect(pt, date).toContain(`${hour === '00' || hour === '01' ? 'à' : 'às'} ${hour}:`);
    }
  });
});

describe('Moon page descriptions fit a search result', () => {
  for (const locale of LOCALES) {
    it(`${locale}: 160 characters or fewer`, () => {
      const copy = lunationCopy(locale);
      for (const { date, facts } of ALL) expect(copy.description(facts).length, date).toBeLessThanOrEqual(160);
    });
  }
});

describe('the new Moon reading names each sign', () => {
  it('in every locale, with the sign written as the page writes it', () => {
    for (const locale of LOCALES) {
      const copy = lunationCopy(locale);
      for (const { facts } of lunations('new')) {
        expect(copy.meaning(facts)[0]).toContain(signName(signBySlug(facts.sign), locale));
      }
    }
  });
});
