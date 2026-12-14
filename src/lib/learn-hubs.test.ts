import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { LEARN_HUB_COPY, LEARN_HUB_SECTIONS } from './learn-hubs';
import { learnLink } from './learn-links';
import { LEARN_TRANSLATION_LOCALES, translatedLearnPaths } from './learn-translations';

/**
 * ZOD-515: the Spanish, Portuguese, French and Italian Learn hubs. Each
 * language has all four, in its own words, and a hub row links to the
 * translated article only where learn-translations.json lists it.
 */
const root = new URL('../../', import.meta.url);

/** Every string a hub prints, with sample arguments for the functions. */
function strings(locale: (typeof LEARN_TRANSLATION_LOCALES)[number]): string[] {
  const copy = LEARN_HUB_COPY[locale];
  return [
    copy.learn, copy.and, copy.englishKey, copy.englishAll, copy.house(7), copy.placementsIntro(120),
    ...Object.values(copy.inText),
    ...LEARN_HUB_SECTIONS.flatMap((section) => {
      const page = copy.sections[section];
      return [page.title, page.description, page.h1, ...Object.values(page.note), ...('intro' in page ? [page.intro] : [])];
    }),
  ];
}

describe('translated Learn hubs (ZOD-515)', () => {
  it('has a route for each of the four hubs in each language, drawn by the shared component', () => {
    for (const locale of LEARN_TRANSLATION_LOCALES) {
      for (const section of LEARN_HUB_SECTIONS) {
        const route = new URL(`src/pages/${locale}/learn/${section}/index.astro`, root);
        expect(existsSync(route), `${locale}/${section}`).toBe(true);
        expect(readFileSync(route, 'utf8')).toContain(`<LocalizedLearnHub locale="${locale}" section="${section}" />`);
      }
      // The catch-all no longer answers the hubs with its "not translated yet" page.
      const fallback = readFileSync(new URL(`src/pages/${locale}/[...slug].astro`, root), 'utf8');
      for (const section of LEARN_HUB_SECTIONS) expect(fallback).not.toContain(`['learn', '${section}']`);
    }
  });

  it('writes every hub in its own words, with no dashes and the site name at the end of each title', () => {
    for (const locale of LEARN_TRANSLATION_LOCALES) {
      for (const text of strings(locale)) {
        expect(text.trim(), locale).not.toBe('');
        expect(text, `${locale}: ${text}`).not.toMatch(/[–—]/u);
      }
      for (const section of LEARN_HUB_SECTIONS) {
        const page = LEARN_HUB_COPY[locale].sections[section];
        expect(page.title).toMatch(/ \| Zodiacs\.org$/u);
        expect(page.description.length, `${locale} ${section}`).toBeLessThanOrEqual(160);
        expect(page.continueTo).not.toContain(section);
      }
    }
    // The hubs' English words never stand in for a translation.
    for (const locale of LEARN_TRANSLATION_LOCALES) {
      expect(LEARN_HUB_COPY[locale].sections.planets.h1).not.toBe('The planets');
    }
  });

  it('sets French punctuation with a narrow no-break space', () => {
    for (const text of strings('fr')) expect(text, text).not.toMatch(/ [;:?!]/u);
    expect(LEARN_HUB_COPY.fr.sections.planets.title).toContain(' :');
  });

  it('links a translated article in its language and any other in English, tagged as English', () => {
    expect(translatedLearnPaths('es', 'planets')).toContain('/learn/planets/sun/');
    expect(learnLink('es', '/learn/planets/sun/', 'Sol')).toEqual({ href: '/es/learn/planets/sun/', attrs: {}, english: false });
    for (const locale of LEARN_TRANSLATION_LOCALES) {
      for (const section of LEARN_HUB_SECTIONS) {
        expect(learnLink(locale, `/learn/${section}/`, 'hub')).toMatchObject({ href: `/${locale}/learn/${section}/`, english: false });
      }
      const listed = translatedLearnPaths(locale);
      const english = ['/learn/placements/pluto-in-leo/', '/learn/aspects/trine/'].find((path) => !listed.includes(path));
      if (!english) continue;
      const link = learnLink(locale, english, 'x');
      expect(link.english).toBe(true);
      expect(link.href).toBe(english);
      expect(link.attrs.hreflang).toBe('en');
      expect(link.attrs['aria-label']).toMatch(/^x\. /u);
    }
    // The Learn index is translated too (ZOD-527): the crumb stays in the reader's language.
    for (const locale of LEARN_TRANSLATION_LOCALES) {
      expect(learnLink(locale, '/learn/', 'crumb')).toEqual({ href: `/${locale}/learn/`, attrs: {}, english: false });
    }
  });
});
