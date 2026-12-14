import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import publication from '../../data/locale-expansion-publication.json';
import programData from '../../data/horoscope-program.json';
import { COPY_FOR_HOROSCOPE } from '../../components/localized/today-copy-registry';
import { horoscopeHubTeaser, pageReadingFromProgram } from '../horoscope-page-data';
import { transitsFor } from '../horoscopes';
import type { HoroscopeProgram } from '../horoscope-program';
import type { HoroscopeSign } from '../horoscope-program-types';
import { ENGLISH_ONLY_COPY, availableLocalesForPath, localizePath } from '../i18n';
import { SIGN_SLUGS } from '../signs';
import type { ToolsHoroscopeLocale } from './english-only-horoscopes';
import { localizedMonthlyReading, localizedPeriodReading } from './horoscope/engine';
import { expansionMonth } from './horoscope/month';
import { horoscopeModule } from './horoscope/modules';
import { HOROSCOPE_PERIODS, enabledLocalesForPath, expansionState } from './policy.mjs';
import { POINTS_BACK, periodKicker, rowTeaser, signPeriodRows, signSwitchNote } from './sign-period-rows';

const LOCALES: ToolsHoroscopeLocale[] = ['es', 'pt', 'fr', 'it'];
const read = (path: string) => readFileSync(path, 'utf8');
// The row every translated sign page carried until 2026-12-13: tomorrow, the week and the month, "for now in English".
const OLD = /Mañana, semana y mes|Amanhã, semana e mês|Demain, semaine et mois|Domani, settimana e mese/u;

const SIGNS = SIGN_SLUGS as HoroscopeSign[];
type Period = 'tomorrow' | 'weekly' | 'monthly' | 'love' | 'career' | '2027';
const PERIODS = HOROSCOPE_PERIODS as readonly Period[];
const sentencesOf = (text: string) => text.split(/(?<=[.!?…])\s+/u).map((sentence) => sentence.trim()).filter(Boolean);

/** The sentences all twelve openings print word for word. */
function sharedByAll(openings: string[]): string[] {
  const sets = openings.map((opening) => new Set(sentencesOf(opening)));
  return [...sets[0]].filter((sentence) => sets.every((set) => set.has(sentence)));
}

/** The shared sentences a teaser shows, whole or cut short ("La primera fecha…"). */
function sharedShown(teaser: string, shared: string[]): string[] {
  return sentencesOf(teaser).filter((part) => {
    const cut = part.endsWith('…') ? part.slice(0, -1).trimEnd() : part;
    return shared.some((sentence) => sentence === part || (cut.length > 0 && part !== cut && sentence.startsWith(cut)));
  });
}

/** The opening each language's period page prints, for each sign, as the composers write it. */
function localOpenings(locale: ToolsHoroscopeLocale, key: Period): string[] {
  const mod = horoscopeModule(locale);
  const surface = key === '2027' ? 'yearly-2027' : key;
  return SIGNS.map((sign) => (surface === 'monthly'
    ? localizedMonthlyReading(mod, sign, expansionMonth().transits).passages[0]?.text
    : localizedPeriodReading(mod, sign, surface).passages[0]?.text) ?? '');
}

/** The English sign page's own teaser source for the row (HoroscopeProgramPage.astro). */
function englishOpenings(key: Period): string[] {
  return SIGNS.map((sign) => {
    if (key === 'monthly') {
      const body = read(`src/content/horoscopes/${expansionMonth().month}-${sign}.mdx`).replace(/^---[\s\S]*?\n---\n/u, '');
      return body.split(/\n\s*\n/u).map((paragraph) => paragraph.replace(/\s+/gu, ' ').trim())
        .find((paragraph) => paragraph.length > 0 && !paragraph.startsWith('import ') && !paragraph.startsWith('<')) ?? '';
    }
    const reading = pageReadingFromProgram(programData as HoroscopeProgram, sign, key === '2027' ? 'year' : key);
    return reading.sections[0]?.body ?? reading.intro;
  });
}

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

  it('are all this language’s pages in all four languages since batch 7, and go back to English where a family is held', () => {
    for (const locale of LOCALES) {
      const rows = signPeriodRows(locale, 'aries');
      expect(rows.filter((row) => row.english).map((row) => row.key), locale).toEqual([]);
      expect(rows.every((row) => row.href.startsWith(`/${locale}/horoscopes/aries/`) && row.teaser !== '')).toBe(true);
    }
    const record = JSON.parse(JSON.stringify(publication)) as typeof publication;
    const entries = record.entries as unknown as { [locale: string]: { [family: string]: object } };
    entries.it['horoscope-love'] = { released: false };
    const rows = signPeriodRows('it', 'aries', builtUnder(record, 'it'));
    expect(rows.filter((row) => row.english).map((row) => row.href)).toEqual(['/horoscopes/aries/love/']);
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

  it('never open a teaser with the date line the row already shows', () => {
    for (const locale of LOCALES) {
      for (const sign of SIGNS) {
        for (const row of signPeriodRows(locale, sign)) {
          if (row.english || !row.note) continue;
          expect(row.teaser.toLocaleLowerCase(locale).startsWith(row.note.toLocaleLowerCase(locale)), `${locale} ${sign} ${row.key}: ${row.teaser}`).toBe(false);
        }
      }
      // The month's own line ("Diciembre de 2026 para Leo.") was the monthly teaser's first sentence until ZOD-496.
      const monthly = signPeriodRows(locale, 'leo').find((row) => row.key === 'monthly')!;
      expect(monthly.note).not.toBe('');
      expect(monthly.teaser).not.toContain(monthly.note);
    }
  });

  it('show nothing all twelve signs’ pages print word for word, as the English rows show nothing all twelve share', () => {
    for (const key of PERIODS) {
      const english = englishOpenings(key);
      expect(english.every((opening) => opening.length > 40), `en ${key}`).toBe(true);
      const englishShared = sharedByAll(english);
      for (const opening of english) {
        expect(sharedShown(horoscopeHubTeaser(opening, 132), englishShared), `en ${key}`).toEqual([]);
      }
      for (const locale of LOCALES) {
        const shared = sharedByAll(localOpenings(locale, key));
        for (const sign of SIGNS) {
          const row = signPeriodRows(locale, sign).find((entry) => entry.key === key)!;
          expect(row.english).toBe(false);
          expect(sharedShown(row.teaser, shared), `${locale} ${sign} ${key}: ${row.teaser}`).toEqual([]);
          expect(row.teaser.length, `${locale} ${sign} ${key}`).toBeGreaterThan(40);
        }
      }
    }
    // What the rows leave out: the monthly reading's note on how houses are counted and the 2027 reading's first date.
    expect(sharedByAll(localOpenings('es', 'monthly'))).toContain('Las casas se cuentan desde tu signo solar, que ocupa la casa 1.');
    expect(sharedByAll(localOpenings('fr', '2027'))).toEqual([expect.stringMatching(/^La première date à noter est le 10 janvier\s: Mars devient rétrograde en Vierge\.$/u)]);
    for (const key of ['tomorrow', 'weekly', 'love', 'career'] as const) {
      for (const locale of LOCALES) expect(sharedByAll(localOpenings(locale, key)), `${locale} ${key}`).toEqual([]);
    }
  });

  it('open the month on its theme in every language, for every month of 2026 to 2030, never on words pointing back at the note left out', () => {
    // The month's theme as the opening says it, after the note on how houses are counted. Portuguese opens it with
    // "Por essa contagem," (by that count), which only points back at that note; the teaser keeps the theme without it.
    const THEME: Record<ToolsHoroscopeLocale, { find: RegExp; shown: (match: RegExpMatchArray) => string }> = {
      es: { find: /\. (El mes gira en torno [^.]*\.)/u, shown: (match) => match[1] },
      pt: { find: /\. Por essa contagem, o (mês gira em torno [^.]*\.)/u, shown: (match) => `O ${match[1]}` },
      fr: { find: /\. (Le mois tourne autour [^.]*\.)/u, shown: (match) => match[1] },
      it: { find: /\. (Il mese ruota intorno [^.]*\.)/u, shown: (match) => match[1] },
    };
    const backs = Object.values(POINTS_BACK);
    expect(backs.length).toBeGreaterThan(0);
    let checked = 0;
    for (let year = 2026; year <= 2030; year += 1) {
      for (let index = 1; index <= 12; index += 1) {
        const month = `${year}-${String(index).padStart(2, '0')}`;
        const transits = transitsFor(month);
        expect(transits, month).not.toBeNull();
        for (const locale of LOCALES) {
          const mod = horoscopeModule(locale);
          const openings = SIGNS.map((sign) => localizedMonthlyReading(mod, sign, transits!).passages[0]?.text ?? '');
          const shared = new Set(sharedByAll(openings));
          const note = periodKicker(locale, { surface: 'monthly', from: `${month}-01`, through: `${month}-28`, month }, mod.chrome.periodLabel.monthly);
          SIGNS.forEach((sign, at) => {
            const teaser = rowTeaser(locale, openings[at], note, shared);
            const match = openings[at].match(THEME[locale].find);
            expect(match, `${locale} ${month} ${sign}: ${openings[at]}`).not.toBeNull();
            const theme = THEME[locale].shown(match!);
            const cut = teaser.replace(/…$/u, '');
            expect(teaser.startsWith(theme) || (teaser.endsWith('…') && theme.startsWith(cut)), `${locale} ${month} ${sign}: ${teaser}`).toBe(true);
            for (const back of backs) expect(teaser, `${locale} ${month} ${sign}`).not.toMatch(back);
            checked += 1;
          });
        }
      }
    }
    expect(checked).toBe(5 * 12 * LOCALES.length * SIGNS.length);
    // No row on today's pages, in any language, opens with them either.
    for (const locale of LOCALES) {
      for (const sign of SIGNS) {
        for (const row of signPeriodRows(locale, sign)) {
          for (const back of backs) expect(row.teaser, `${locale} ${sign} ${row.key}`).not.toMatch(back);
          expect(row.teaser.charAt(0), `${locale} ${sign} ${row.key}: ${row.teaser}`).toBe(row.teaser.charAt(0).toLocaleUpperCase(locale));
        }
      }
    }
  });

  it('name beside the period switch exactly the periods the record holds in English', () => {
    const MONTH_ONLY: Record<ToolsHoroscopeLocale, string> = {
      es: 'Mes, por ahora en inglés',
      pt: 'Mês, por enquanto em inglês',
      fr: 'Mois, pour l’instant en anglais',
      it: 'Mese, per ora in inglese',
    };
    for (const locale of LOCALES) {
      // Batch 7 released both: no note.
      expect(signSwitchNote(locale, 'leo'), locale).toBe('');
      const record = JSON.parse(JSON.stringify(publication)) as typeof publication;
      const entries = record.entries as unknown as { [locale: string]: { [family: string]: object } };
      entries[locale]['horoscope-monthly'] = { released: false };
      // The month alone held: the note names the month, not "week and month".
      expect(signSwitchNote(locale, 'leo', builtUnder(record, locale)), locale).toBe(MONTH_ONLY[locale]);
      entries[locale]['horoscope-weekly'] = { released: false };
      expect(signSwitchNote(locale, 'leo', builtUnder(record, locale)), locale).toBe(COPY_FOR_HOROSCOPE[locale].periodsNote);
    }
    const page = read('src/components/localized/LocalizedHoroscope.astro');
    expect(page).toContain(': signSwitchNote(locale, sign.slug as HoroscopeSign);');
    expect(page).toContain('{switchNote && <span class="hzl-periods__note">{switchNote}</span>}');
    expect(page).not.toContain('<span class="hzl-periods__note">{c.periodsNote}</span>');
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
