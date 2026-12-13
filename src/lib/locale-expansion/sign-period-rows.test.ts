import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import publication from '../../data/locale-expansion-publication.json';
import { COPY_FOR_HOROSCOPE } from '../../components/localized/today-copy-registry';
import { ENGLISH_ONLY_COPY, availableLocalesForPath, localizePath } from '../i18n';
import type { ToolsHoroscopeLocale } from './english-only-horoscopes';
import { horoscopeModule } from './horoscope/modules';
import { HOROSCOPE_PERIODS, enabledLocalesForPath, expansionState } from './policy.mjs';
import { periodKicker, signPeriodRows } from './sign-period-rows';

const LOCALES: ToolsHoroscopeLocale[] = ['es', 'pt', 'fr', 'it'];
const read = (path: string) => readFileSync(path, 'utf8');
// The row every translated sign page carried until 2026-12-13: tomorrow, the week and the month, "for now in English".
const OLD = /Mañana, semana y mes|Amanhã, semana e mês|Demain, semaine et mois|Domani, settimana e mese/u;

/** What the language would have under another record: the base route policy plus what that record builds. */
function builtUnder(record: typeof publication, locale: ToolsHoroscopeLocale) {
  const state = expansionState(record, {});
  const base = (path: string) => localizePath(locale, path) !== path && !enabledLocalesForPath(path).includes(locale);
  return (path: string) => base(path) || enabledLocalesForPath(path, state).includes(locale);
}

describe('the translated sign pages’ longer readings', () => {
  it('follow the English sign page’s order, which also lists 2026', () => {
    expect(signPeriodRows('es', 'aries').map((row) => row.key)).toEqual(HOROSCOPE_PERIODS);
    const english = read('src/components/HoroscopeProgramPage.astro');
    const rows = english.slice(english.indexOf('const moreRows'), english.indexOf('const switchKeys'));
    const order = ['tomorrow', 'weekly', 'monthly', 'love', 'career', 'year2026', 'year'].map((key) => rows.indexOf(`key: '${key}'`));
    expect(order.every((at, index) => at > 0 && (index === 0 || at > order[index - 1]))).toBe(true);
  });

  it('link this language’s page where the record has released it, and the English page with the cue where it has not', () => {
    for (const locale of LOCALES) {
      const labels = horoscopeModule(locale).chrome.periodLabel;
      for (const row of signPeriodRows(locale, 'leo')) {
        const english = `/horoscopes/leo/${row.key}/`;
        const published = availableLocalesForPath(english)?.includes(locale) ?? false;
        expect(row.english, `${locale} ${row.key}`).toBe(!published);
        expect(row.label).toBe(labels[row.key === '2027' ? 'yearly-2027' : row.key]);
        if (row.english) {
          expect(row.href).toBe(english);
          expect(row.note).toBe(ENGLISH_ONLY_COPY[locale].aria);
          expect(row.teaser).toBe('');
        } else {
          expect(row.href).toBe(localizePath(locale, english));
          expect(row.href).toBe(`/${locale}${english}`);
          expect(row.teaser.length, `${locale} ${row.key}`).toBeGreaterThan(40);
          expect(row.teaser.length).toBeLessThanOrEqual(133);
          // A year page's date line is its label, which the row already shows.
          expect(row.note === '', `${locale} ${row.key}`).toBe(row.key === '2027');
        }
      }
    }
  });

  it('are all this language’s pages once the next batch releases the French and Italian ones', () => {
    const record = JSON.parse(JSON.stringify(publication)) as typeof publication;
    const entries = record.entries as unknown as { [locale: string]: { [family: string]: object } };
    const released = { released: true, reviewType: 'ai', reviewer: 'AI review', reviewedAt: '2026-12-13' };
    for (const locale of ['fr', 'it']) for (const period of HOROSCOPE_PERIODS) entries[locale][`horoscope-${period}`] = released;
    for (const locale of LOCALES) {
      const rows = signPeriodRows(locale, 'aries', builtUnder(record, locale));
      expect(rows.filter((row) => row.english).map((row) => row.key), locale).toEqual([]);
      expect(rows.every((row) => row.href.startsWith(`/${locale}/horoscopes/aries/`) && row.teaser !== '')).toBe(true);
    }
  });

  it('come from the record on the page, with no row that calls them English by hand', () => {
    const page = read('src/components/localized/LocalizedHoroscope.astro');
    expect(page).toContain("const periodRows = locale === 'ru' ? [] : signPeriodRows(locale, sign.slug as HoroscopeSign);");
    expect(page).toContain('{periodRows.map((row) => (');
    expect(page).toMatch(/\{locale === 'ru' && \(\s*<a href=\{`\/horoscopes\/\$\{sign\.slug\}\/`\}/u);
    for (const locale of LOCALES) {
      expect(COPY_FOR_HOROSCOPE[locale].moreLonger, locale).toBeUndefined();
      expect(COPY_FOR_HOROSCOPE[locale].moreLongerText, locale).toBeUndefined();
    }
    for (const file of ['src/components/localized/horoscope-copy.ts', 'src/lib/locale-expansion/daily-copy/fr.ts', 'src/lib/locale-expansion/daily-copy/it.ts']) {
      expect(read(file), file).not.toMatch(OLD);
    }
  });

  it('print the period page’s own date line', () => {
    expect(periodKicker('es', { surface: 'weekly', from: '2026-12-14', through: '2026-12-20' }, 'Semana')).toBe('14 de diciembre de 2026 · 20 de diciembre de 2026');
    expect(periodKicker('fr', { surface: 'tomorrow', from: '2026-12-14', through: '2026-12-14' }, 'Demain')).toBe('14 décembre 2026');
    expect(periodKicker('it', { surface: 'love', from: '2027-02-01', through: '2027-02-07' }, 'Amore')).toBe('1° febbraio 2027 · 7 febbraio 2027');
    expect(periodKicker('pt', { surface: 'monthly', from: '2026-12-01', through: '2026-12-28', month: '2026-12' }, 'Mês')).toMatch(/^Dezembro de 2026$/u);
    expect(periodKicker('es', { surface: 'yearly-2027', from: '2027-01-01', through: '2027-12-31' }, '2027')).toBe('2027');
    const period = read('src/components/localized/LocalizedHoroscopePeriod.astro');
    expect(period).toContain('const kicker = periodKicker(locale, chromeCtx, c.periodLabel[currentKey]);');
  });
});
