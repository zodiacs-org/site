import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import publication from '../../data/locale-expansion-publication.json';
import { COPY_FOR_HOROSCOPE, COPY_FOR_HUB } from '../../components/localized/today-copy-registry';
import { availableLocalesForPath, localizePath } from '../i18n';
import {
  TOOLS_HOROSCOPE_KEYS, andBefore, englishOnlyHoroscopes, englishOnlyHoroscopesLine, englishOnlyHoroscopesParts,
  horoscopePaths, joinWithAnd, type ToolsHoroscopeKey, type ToolsHoroscopeLocale,
} from './english-only-horoscopes';
import { HOROSCOPE_PERIODS, enabledLocalesForPath, expansionState } from './policy.mjs';
import { horoscopeModule } from './horoscope/modules';

const LOCALES: ToolsHoroscopeLocale[] = ['es', 'pt', 'fr', 'it'];
const page = (locale: ToolsHoroscopeLocale) => readFileSync(`src/pages/${locale}/tools/index.astro`, 'utf8');
type Record = typeof publication;
const clone = (): Record => JSON.parse(JSON.stringify(publication));

/** The readings a language publishes, read from the record and the base route policy (published pages only). */
const publishedKeys = (locale: ToolsHoroscopeLocale) => TOOLS_HOROSCOPE_KEYS
  .filter((key) => horoscopePaths(key).every((path) => availableLocalesForPath(path)?.includes(locale)));

/**
 * What the language would have under another record: the base route policy
 * (the Spanish and Portuguese daily pages, which the record does not hold)
 * plus what that record builds.
 */
function builtUnder(record: Record, locale: ToolsHoroscopeLocale) {
  const state = expansionState(record, {});
  const base = (path: string) => localizePath(locale, path) !== path && !enabledLocalesForPath(path).includes(locale);
  return (path: string) => base(path) || enabledLocalesForPath(path, state).includes(locale);
}

/** A copy of the record with these families released (or held) in these languages. */
function withFamilies(locales: ToolsHoroscopeLocale[], families: string[], entry: object): Record {
  const record = clone();
  const entries = record.entries as unknown as { [locale: string]: { [family: string]: object } };
  for (const locale of locales) for (const family of families) entries[locale][family] = entry;
  return record;
}
const released = { released: true, reviewType: 'ai', reviewer: 'AI review', reviewedAt: '2026-12-13' };

describe('the Tools pages’ English-only horoscope line', () => {
  it('covers the daily edition and every period the record knows, each with its switch label', () => {
    expect(TOOLS_HOROSCOPE_KEYS).toEqual(['today', ...HOROSCOPE_PERIODS]);
    for (const locale of LOCALES) {
      const labels = horoscopeModule(locale).chrome.periodLabel;
      for (const key of TOOLS_HOROSCOPE_KEYS) {
        expect(labels[key === '2027' ? 'yearly-2027' : key], `${locale} ${key}`).toBeTruthy();
      }
    }
  });

  it('names as English only exactly the readings the record has not released in the language', () => {
    for (const locale of LOCALES) {
      const published = publishedKeys(locale);
      const english = englishOnlyHoroscopes(locale);
      // Nothing released is called English, and nothing held is left out.
      for (const key of english) expect(published, `${locale} calls ${key} English only`).not.toContain(key);
      expect([...published, ...english].sort()).toEqual([...TOOLS_HOROSCOPE_KEYS].sort());
      expect(englishOnlyHoroscopesLine(locale) === '').toBe(english.length === 0);
    }
  });

  it('prints the line only from the record, and the section only while the line has something in it', () => {
    for (const locale of LOCALES) {
      const source = page(locale);
      expect(source).toContain(`const englishHoroscopes = englishOnlyHoroscopesLine('${locale}');`);
      const start = source.indexOf('{englishHoroscopes && (');
      expect(start, locale).toBeGreaterThan(0);
      const section = source.slice(start, source.indexOf(')}', start));
      expect(section).toContain('{englishHoroscopes}');
      expect(section).toContain('href="/horoscopes/" hreflang="en" title={englishOnly.aria}');
      // No reading is named by hand, in the section or anywhere else the page
      // prints, so none can stay English after its release.
      for (const label of Object.values(horoscopeModule(locale).chrome.periodLabel)) {
        if (/^\d+$/u.test(label)) continue;
        expect(section.toLocaleLowerCase(locale), `${locale} names "${label}" by hand`).not.toContain(label.toLocaleLowerCase(locale));
      }
      const template = source.slice(source.indexOf('\n---', 3) + 4).toLocaleLowerCase(locale);
      expect(template).not.toMatch(/semanal|mensual|semanais|mensais|de la semaine et du mois|della settimana e del mese/u);
      expect(template).not.toMatch(/edici[oó]n (?:en )?ingl[eé]s|edição em inglês|édition anglaise|edizione inglese/u);
    }
  });

  it('takes the shape of the sign pages’ period note, in the same words', () => {
    for (const locale of LOCALES) {
      expect(englishOnlyHoroscopesLine(locale, ['weekly', 'monthly'])).toBe(COPY_FOR_HOROSCOPE[locale].periodsNote);
    }
    expect(englishOnlyHoroscopesLine('fr', ['tomorrow', 'love', 'career', '2027'])).toBe('Demain, amour, travail et 2027, pour l’instant en anglais');
    expect(englishOnlyHoroscopesLine('it', ['tomorrow', 'love', 'career', '2027'])).toBe('Domani, amore, lavoro e 2027, per ora in inglese');
    expect(englishOnlyHoroscopesLine('es', ['love'])).toBe('Amor, por ahora en inglés');
    expect(englishOnlyHoroscopesLine('pt', [])).toBe('');
  });

  it('is empty in all four languages since batch 7 released the French and Italian longer readings', () => {
    for (const locale of LOCALES) {
      expect(englishOnlyHoroscopes(locale), locale).toEqual([]);
      expect(englishOnlyHoroscopesLine(locale), locale).toBe('');
    }
    // The record as it stood before batch 7 named exactly those four in French and Italian.
    const before = withFamilies(['fr', 'it'], ['horoscope-tomorrow', 'horoscope-love', 'horoscope-career', 'horoscope-2027'], { released: false });
    expect(englishOnlyHoroscopes('fr', builtUnder(before, 'fr'))).toEqual(['tomorrow', 'love', 'career', '2027']);
    expect(englishOnlyHoroscopes('it', builtUnder(before, 'it'))).toEqual(['tomorrow', 'love', 'career', '2027']);
  });

  it('names a reading again when the record holds it, or releases it for only some signs', () => {
    const held = withFamilies(['es'], ['horoscope-weekly'], { released: false });
    expect(englishOnlyHoroscopes('es', builtUnder(held, 'es'))).toEqual(['weekly']);
    expect(englishOnlyHoroscopesLine('es', englishOnlyHoroscopes('es', builtUnder(held, 'es')))).toBe('Semana, por ahora en inglés');
    const partly = withFamilies(['pt'], ['horoscope-love'], { ...released, paths: ['/horoscopes/aries/love/'] });
    expect(englishOnlyHoroscopes('pt', builtUnder(partly, 'pt'))).toEqual(['love']);
    const daily = withFamilies(['it'], ['horoscope-daily'], { released: false });
    expect(englishOnlyHoroscopes('it', builtUnder(daily, 'it'))[0]).toBe('today' satisfies ToolsHoroscopeKey);
  });
});

describe('the horoscope hubs’ note on the longer readings', () => {
  const hub = readFileSync('src/components/localized/LocalizedHoroscopeHub.astro', 'utf8');
  // The sentence each hub carried until 2026-12-13, which called tomorrow, the week and the month English only.
  const OLD = /lecturas de mañana, de la semana y del mes|leituras de amanhã, da semana e do mês|lectures de demain, de la semaine et du mois|letture di domani, della settimana e del mese/u;

  it('names the readings from the record, linked to the English hub, and keeps Russian’s own sentence apart', () => {
    expect(hub).toContain("const englishLonger = locale === 'ru' ? null : englishOnlyHoroscopesParts(locale);");
    expect(hub).toContain('<a href="/horoscopes/" hreflang="en" title={cue?.aria}>{englishLonger.list}</a>, {englishLonger.cue}.');
    expect(hub.match(/\{c\.noteLonger\}/gu)).toHaveLength(1);
    expect(hub).toMatch(/locale === 'ru'\s*\?\s*<Fragment>\{c\.noteLonger\}/u);
  });

  it('keeps no sentence that calls the longer readings English by hand', () => {
    for (const locale of LOCALES) {
      const copy = COPY_FOR_HUB[locale];
      expect(copy.noteLonger, locale).toBeUndefined();
      expect(copy.noteEnglish, locale).toBeUndefined();
      for (const value of Object.values(copy)) {
        if (typeof value === 'string') expect(value, locale).not.toMatch(OLD);
      }
    }
    for (const file of ['src/components/localized/hub-copy.ts', 'src/lib/locale-expansion/daily-copy/fr.ts', 'src/lib/locale-expansion/daily-copy/it.ts']) {
      expect(readFileSync(file, 'utf8'), file).not.toMatch(OLD);
    }
  });

  it('says nothing of them where nothing is English only, and lists them in the period switch’s words otherwise', () => {
    for (const locale of LOCALES) {
      const parts = englishOnlyHoroscopesParts(locale);
      expect(parts === null, locale).toBe(englishOnlyHoroscopes(locale).length === 0);
      if (parts) expect(`${parts.list}, ${parts.cue}`).toBe(englishOnlyHoroscopesLine(locale));
    }
    expect(englishOnlyHoroscopesParts('fr', ['tomorrow', 'love', 'career', '2027'])).toEqual({ list: 'Demain, amour, travail et 2027', cue: 'pour l’instant en anglais' });
    expect(englishOnlyHoroscopesParts('it', ['tomorrow', 'love', 'career', '2027'])).toEqual({ list: 'Domani, amore, lavoro e 2027', cue: 'per ora in inglese' });
  });

  it('has no sentence about them in any of the four hubs since batch 7', () => {
    for (const locale of LOCALES) expect(englishOnlyHoroscopesParts(locale), locale).toBeNull();
  });
});

describe('the word for “and” in those lists', () => {
  it('follows Spanish and Italian spelling before the last word', () => {
    // Spanish "y" is "e" before the sound /i/, but not where it opens a diphthong.
    expect(joinWithAnd('es', ['Semana', 'invierno'])).toBe('Semana e invierno');
    expect(joinWithAnd('es', ['Padres', 'hijos'])).toBe('Padres e hijos');
    expect(joinWithAnd('es', ['Mañana', 'amor', 'Ídolos'])).toBe('Mañana, amor e Ídolos');
    expect(joinWithAnd('es', ['Agua', 'hielo'])).toBe('Agua y hielo');
    expect(joinWithAnd('es', ['Mañana', 'amor', 'trabajo', '2027'])).toBe('Mañana, amor, trabajo y 2027');
    // Italian "e" is "ed" before a word that starts with "e".
    expect(joinWithAnd('it', ['Amore', 'estate'])).toBe('Amore ed estate');
    expect(joinWithAnd('it', ['Domani', 'amore'])).toBe('Domani e amore');
    // Portuguese and French do not change.
    expect(joinWithAnd('pt', ['Amor', 'inverno'])).toBe('Amor e inverno');
    expect(joinWithAnd('fr', ['Amour', 'été'])).toBe('Amour et été');
    expect(joinWithAnd('fr', ['Demain'])).toBe('Demain');
  });

  it('is used for every label the lists can end on, so a label renamed to start that way is still joined right', () => {
    for (const locale of LOCALES) {
      const label = horoscopeModule(locale).chrome.periodLabel;
      for (const key of TOOLS_HOROSCOPE_KEYS.filter((each) => each !== 'today')) {
        const word = label[key === '2027' ? 'yearly-2027' : key].toLocaleLowerCase(locale);
        expect(englishOnlyHoroscopesParts(locale, ['today', key])?.list).toBe(`${label.today} ${andBefore(locale, word)} ${word}`);
      }
    }
  });
});
