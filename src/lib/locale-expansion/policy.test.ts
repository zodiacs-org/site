import { describe, expect, it } from 'vitest';
import publication from '../../data/locale-expansion-publication.json';
import {
  EXPANSION_FAMILY_IDS,
  EXPANSION_ROUTES,
  enabledLocalesForPath,
  expansionState,
  familyForPath,
  isHeldPreview,
  localeExpansionRoutes,
  publishedLocalesForPath,
} from './policy.mjs';

const record = (entry: Record<string, unknown>) => ({ updated: '2026-11-08', entries: { es: { 'horoscope-weekly': entry } } }) as never;

describe('locale expansion publication record', () => {
  it('is committed with exactly the released batches published (ZOD-390, ZOD-418, ZOD-419, ZOD-433, ZOD-447, ZOD-448, ZOD-492, ZOD-493) and every other family held', () => {
    // Batch 1: the full Moon of 2026-12-24 in four languages. Batch 2: zodiac dates in four languages
    // and fr/it Today, AI reviewed on 2026-12-01. Batch 3: the fr/it daily horoscopes, AI reviewed on 2026-12-03.
    // Batch 4: the es/pt weekly and monthly horoscopes, AI reviewed on 2026-12-03 (the love family and the other periods stay held).
    // Batch 5: the fr/it weekly and monthly horoscopes, AI reviewed on 2026-12-04.
    // Batch 6: the es/pt tomorrow, love, career and 2027 horoscopes, AI reviewed on 2026-12-04.
    // Batch 7: the fr/it tomorrow, love, career and 2027 horoscopes, AI reviewed on 2026-12-13.
    // Batch 8: the new Moon of 2027-01-07 and the full Moon of 2027-01-22 in four languages, AI reviewed on 2026-12-14
    // (the review also covered the 2026-12-24 full Moon's copy, so the full-moon entry carries the new date).
    const batch3 = ['fr/horoscope-daily', 'it/horoscope-daily',
      'es/horoscope-weekly', 'pt/horoscope-weekly', 'es/horoscope-monthly', 'pt/horoscope-monthly'];
    const batch5 = ['fr/horoscope-weekly', 'it/horoscope-weekly', 'fr/horoscope-monthly', 'it/horoscope-monthly'];
    const batch6 = ['es', 'pt'].flatMap((locale) => ['horoscope-tomorrow', 'horoscope-love', 'horoscope-career', 'horoscope-2027']
      .map((family) => `${locale}/${family}`));
    const batch7 = ['fr', 'it'].flatMap((locale) => ['horoscope-tomorrow', 'horoscope-love', 'horoscope-career', 'horoscope-2027']
      .map((family) => `${locale}/${family}`));
    const batch8 = ['es', 'pt', 'fr', 'it'].flatMap((locale) => ['full-moon', 'new-moon'].map((family) => `${locale}/${family}`));
    const batch = ['es/zodiac-dates', 'pt/zodiac-dates', 'fr/zodiac-dates', 'it/zodiac-dates', 'fr/today', 'it/today',
      ...batch3, ...batch5, ...batch6, ...batch7, ...batch8];
    const state = expansionState(publication, {});
    expect(state.rows.length).toBeGreaterThan(0);
    expect(state.rows.filter((row) => row.published).map((row) => `${row.locale}/${row.family}`).sort()).toEqual([...batch].sort());
    expect(state.rows.every((row) => row.published === row.enabled)).toBe(true);
    for (const [locale, families] of Object.entries(publication.entries)) {
      for (const [family, entry] of Object.entries(families) as Array<[string, Record<string, unknown>]>) {
        expect(EXPANSION_FAMILY_IDS).toContain(family);
        if (!batch.includes(`${locale}/${family}`)) {
          expect(entry.released).toBe(false);
          continue;
        }
        const reviewedAt = batch8.includes(`${locale}/${family}`) ? '2026-12-14'
          : batch7.includes(`${locale}/${family}`) ? '2026-12-13'
          : [...batch5, ...batch6].includes(`${locale}/${family}`) ? '2026-12-04'
          : batch3.includes(`${locale}/${family}`) ? '2026-12-03' : '2026-12-01';
        expect(entry).toMatchObject({ released: true, reviewType: 'ai', reviewer: 'AI review', reviewedAt });
        if (family === 'full-moon') expect(entry.paths).toEqual(['/full-moon/2026-12-24/', '/full-moon/2027-01-22/']);
        else if (family === 'new-moon') expect(entry.paths).toEqual(['/new-moon/2027-01-07/']);
        else expect(entry.paths).toBeUndefined();
      }
    }
    const pages = ['es', 'pt', 'fr', 'it'].flatMap((locale) => [
      ...(['/learn/zodiac-dates/', '/full-moon/2026-12-24/', '/full-moon/2027-01-22/', '/new-moon/2027-01-07/', '/today/',
        '/full-moon/2026-11-24/', '/new-moon/2026-12-09/', '/new-moon/2027-02-06/', '/full-moon/2027-02-20/']
        .filter((path) => publishedLocalesForPath(path, state).includes(locale))
        .map((path) => `/${locale}${path}`)),
    ]);
    expect(pages).toHaveLength(18);
    expect(pages.filter((page) => /full-moon\/2026-11-24|new-moon\/2026-12-09|new-moon\/2027-02-06|full-moon\/2027-02-20/.test(page))).toEqual([]);
  });

  it('refuses a release without a reviewer and a review date', () => {
    expect(() => expansionState(record({ released: true, reviewer: null, reviewedAt: null }), {})).toThrow(/reviewer/);
  });

  it('refuses a release whose review date is not a plain YYYY-MM-DD day', () => {
    for (const reviewedAt of ['04/01/2028', '2027-12-31T23:00:00-05:00', '2027-1-5', ' 2027-01-05', 20270105]) {
      expect(() => expansionState(record({ released: true, reviewer: 'R', reviewedAt }), {}), String(reviewedAt)).toThrow(/YYYY-MM-DD/);
    }
    expect(publishedLocalesForPath('/horoscopes/leo/weekly/', expansionState(record({ released: true, reviewer: 'R', reviewedAt: '2027-01-05' }), {}))).toEqual(['es']);
    // A held entry may carry any draft value.
    expect(() => expansionState(record({ released: false, reviewer: null, reviewedAt: '04/01/2028' }), {})).not.toThrow();
  });

  it('accepts an AI review record, keeps the native default and refuses any other review type', () => {
    const ai = { released: true, reviewType: 'ai', reviewer: 'AI review', reviewedAt: '2026-12-01' };
    expect(publishedLocalesForPath('/horoscopes/leo/weekly/', expansionState(record(ai), {}))).toEqual(['es']);
    // No reviewType is a native read, as before the field existed.
    expect(publishedLocalesForPath('/horoscopes/leo/weekly/', expansionState(record({ released: true, reviewer: 'R', reviewedAt: '2026-12-01' }), {}))).toEqual(['es']);
    expect(publishedLocalesForPath('/horoscopes/leo/weekly/', expansionState(record({ released: true, reviewType: 'native', reviewer: 'R', reviewedAt: '2026-12-01' }), {}))).toEqual(['es']);
    // An AI review names the review, and still needs its date.
    expect(() => expansionState(record({ ...ai, reviewer: 'R' }), {})).toThrow(/AI review/);
    // Nothing can ride behind "AI review", so no model name can: the reviewer is exactly "AI review".
    for (const reviewer of ['AI review by X-5', 'AI reviewer', 'AI review 2', 'AI review, independent pass', 'AI review, pass 2', 'AI review,', 'AI review, ', ' AI review']) {
      expect(() => expansionState(record({ ...ai, reviewer }), {}), reviewer).toThrow(/AI review/);
    }
    expect(() => expansionState(record({ ...ai, reviewedAt: null }), {})).toThrow(/reviewer and review date/);
    for (const reviewType of ['machine', '', null, 'AI']) {
      expect(() => expansionState(record({ ...ai, reviewType }), {}), String(reviewType)).toThrow(/unknown reviewType/);
      expect(() => expansionState(record({ released: false, reviewType }), {}), String(reviewType)).toThrow(/unknown reviewType/);
    }
    // The year guard still fires for an AI reviewed yearly family.
    const yearly = { updated: '2026-11-08', entries: { es: { 'horoscope-2027': { ...ai, reviewedAt: '2028-01-04' } } } } as never;
    expect(() => expansionState(yearly, {})).toThrow('locale expansion: horoscope-2027 is for a year that ended before its review date');
  });

  it('refuses a yearly family reviewed after its year ended, and only yearly families', () => {
    const yearly = (reviewedAt: string) => ({ updated: '2026-11-08', entries: { es: { 'horoscope-2027': { released: true, reviewer: 'R', reviewedAt } } } }) as never;
    expect(() => expansionState(yearly('2028-01-04'), {})).toThrow('locale expansion: horoscope-2027 is for a year that ended before its review date');
    expect(publishedLocalesForPath('/horoscopes/leo/2027/', expansionState(yearly('2027-12-31'), {}))).toEqual(['es']);
    expect(publishedLocalesForPath('/horoscopes/leo/2027/', expansionState(yearly('2026-11-20'), {}))).toEqual(['es']);
    // A held yearly entry is never refused, and a non-yearly family reviewed in any year is unaffected.
    expect(() => expansionState({ updated: '2026-11-08', entries: { es: { 'horoscope-2027': { released: false, reviewer: 'R', reviewedAt: '2030-01-01' } } } } as never, {})).not.toThrow();
    expect(publishedLocalesForPath('/horoscopes/leo/weekly/', expansionState(record({ released: true, reviewer: 'R', reviewedAt: '2031-02-01' }), {}))).toEqual(['es']);
  });

  it('has no 2026 yearly family in the expansion, under the preview flag too', () => {
    expect(EXPANSION_FAMILY_IDS).not.toContain('horoscope-2026');
    expect(familyForPath('/horoscopes/leo/2026/')).toBeUndefined();
    for (const families of Object.values(publication.entries)) expect(Object.keys(families)).not.toContain('horoscope-2026');
    const preview = expansionState(publication, { PUBLIC_LOCALE_EXPANSION_PREVIEW: '1' });
    expect(enabledLocalesForPath('/horoscopes/leo/2026/', preview)).toEqual([]);
    expect(enabledLocalesForPath('/horoscopes/leo/2027/', preview)).toEqual(['es', 'pt', 'fr', 'it', 'ru']);
  });

  it('publishes a reviewed family, and the preview flag only builds held ones', () => {
    const released = expansionState(record({ released: true, reviewer: 'Dias Malayev', reviewedAt: '2026-11-20' }), {});
    expect(publishedLocalesForPath('/horoscopes/leo/weekly/', released)).toEqual(['es']);
    expect(isHeldPreview('es', '/horoscopes/leo/weekly/', released)).toBe(false);

    const preview = expansionState(record({ released: false }), { PUBLIC_LOCALE_EXPANSION_PREVIEW: '1' });
    expect(publishedLocalesForPath('/horoscopes/leo/weekly/', preview)).toEqual([]);
    expect(enabledLocalesForPath('/horoscopes/leo/weekly/', preview)).toEqual(['es']);
    expect(isHeldPreview('es', '/horoscopes/leo/weekly/', preview)).toBe(true);

    const onlyPt = expansionState(record({ released: false }), { PUBLIC_LOCALE_EXPANSION_PREVIEW: 'pt' });
    expect(enabledLocalesForPath('/horoscopes/leo/weekly/', onlyPt)).toEqual([]);
    const onlyEs = expansionState(record({ released: false }), { PUBLIC_LOCALE_EXPANSION_PREVIEW: 'es,pt' });
    expect(enabledLocalesForPath('/horoscopes/leo/weekly/', onlyEs)).toEqual(['es']);
  });

  it('releases part of a family when the entry lists its paths', () => {
    const state = expansionState(record({ released: true, reviewer: 'R', reviewedAt: '2026-11-20', paths: ['/horoscopes/leo/weekly/'] }), {});
    expect(publishedLocalesForPath('/horoscopes/leo/weekly/', state)).toEqual(['es']);
    expect(publishedLocalesForPath('/horoscopes/virgo/weekly/', state)).toEqual([]);
    expect(enabledLocalesForPath('/horoscopes/virgo/weekly/', state)).toEqual([]);
    expect(isHeldPreview('es', '/horoscopes/leo/weekly/', state)).toBe(false);
    expect(() => expansionState(record({ released: true, reviewer: 'R', reviewedAt: '2026-11-20', paths: ['/today/'] }), {})).toThrow(/outside its family/);
  });

  it('maps every expansion path to one family and leaves other paths alone', () => {
    expect(familyForPath('/horoscopes/')).toBe('horoscope-daily');
    expect(familyForPath('/horoscopes/pisces/')).toBe('horoscope-daily');
    expect(familyForPath('/horoscopes/pisces/2027/')).toBe('horoscope-2027');
    expect(familyForPath('/today/')).toBe('today');
    expect(familyForPath('/full-moon/2026-11-24/')).toBe('full-moon');
    expect(familyForPath('/new-moon/2026-12-09/')).toBe('new-moon');
    expect(familyForPath('/learn/zodiac-dates/')).toBe('zodiac-dates');
    expect(familyForPath('/full-moon-calendar/')).toBeUndefined();
    expect(familyForPath('/compatibility/aries-leo/')).toBe('compatibility-pair');
    expect(familyForPath('/rising-sign/leo/')).toBe('rising-profile');
    expect(familyForPath('/leo/')).toBe('sign-guide');
    expect(familyForPath('/compatibility/')).toBeUndefined();
  });

  it('injects exactly the released batch’s routes, and none while every family is held', () => {
    const injected: unknown[] = [];
    localeExpansionRoutes(expansionState(publication, {})).hooks['astro:config:setup']({ injectRoute: (route: unknown) => injected.push(route) });
    // The committed record releases the ZOD-390, ZOD-418, ZOD-419, ZOD-433, ZOD-447, ZOD-448, ZOD-492 and ZOD-493
    // batches: one route per locale and family (the daily horoscopes have two, the hub and the sign pages; the weekly,
    // monthly, tomorrow, love, career and 2027 horoscopes share the period route, whose paths list only the released
    // periods; the Moon routes build only the dates their entries list).
    const route = (locale: string, pattern: string, file: string) => ({ pattern: `/${locale}${pattern}`, entrypoint: `./src/locale-pages/${locale}/${file}.astro` });
    expect(injected).toHaveLength(22);
    expect(injected).toEqual(expect.arrayContaining([
      ...['es', 'pt', 'fr', 'it'].flatMap((locale) => [
        route(locale, '/full-moon/[date]/', 'full-moon'),
        route(locale, '/new-moon/[date]/', 'new-moon'),
        route(locale, '/learn/zodiac-dates/', 'zodiac-dates'),
      ]),
      route('fr', '/today/', 'today'),
      route('it', '/today/', 'today'),
      ...['fr', 'it'].flatMap((locale) => [
        route(locale, '/horoscopes/', 'horoscope-hub'),
        route(locale, '/horoscopes/[sign]/', 'horoscope-daily'),
      ]),
      ...['es', 'pt', 'fr', 'it'].map((locale) => route(locale, '/horoscopes/[sign]/[period]/', 'horoscope-period')),
    ]));
    // A record with every family held injects nothing.
    const allHeld = {
      ...publication,
      entries: Object.fromEntries(Object.entries(publication.entries).map(([locale, families]) => [locale,
        Object.fromEntries(Object.keys(families).map((family) => [family, { released: false, reviewer: null, reviewedAt: null }]))])),
    } as never;
    const none: unknown[] = [];
    localeExpansionRoutes(expansionState(allHeld, {})).hooks['astro:config:setup']({ injectRoute: (route: unknown) => none.push(route) });
    expect(none).toEqual([]);
    const all: unknown[] = [];
    localeExpansionRoutes(expansionState(publication, { PUBLIC_LOCALE_EXPANSION_PREVIEW: '1' })).hooks['astro:config:setup']({ injectRoute: (route: unknown) => all.push(route) });
    // es and pt already publish the daily family and have no rising or pair entries: 4 routes each.
    // fr and it get the 7 period, daily, Moon and dates routes; ru gets all 9.
    expect(all).toHaveLength(4 + 4 + 7 + 7 + EXPANSION_ROUTES.length);
    expect(all).toContainEqual({ pattern: '/it/horoscopes/[sign]/', entrypoint: './src/locale-pages/it/horoscope-daily.astro' });
  });
});
