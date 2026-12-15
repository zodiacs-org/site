import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { LEARN_HUB_COPY, LEARN_HUB_SECTIONS } from './learn-hubs';
import { learnLink } from './learn-links';
import { LEARN_HUB_FIRST_PUBLISHED } from './editorial-metadata.mjs';
import { LEARN_TRANSLATION_LOCALES, learnHubLocales, learnHubSections, translatedLearnPaths } from './learn-translations';

/**
 * ZOD-515: the Spanish, Portuguese, French and Italian Learn hubs. Each
 * language has all four, in its own words, and a hub row links to the
 * translated article only where learn-translations.json lists it. Each hub
 * goes live in a language with the first published article of its own
 * section, so no live hub lists only English pages; until then the catch-all
 * answers its address and every link goes to the English hub.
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
  it('goes live in a language with the first published article of its own section', () => {
    // Spanish has published planets, houses and placements, and no aspect yet; Portuguese, French and Italian
    // have drafts only.
    for (const locale of LEARN_TRANSLATION_LOCALES) {
      expect(learnHubSections(locale)).toEqual(LEARN_HUB_SECTIONS.filter((section) => translatedLearnPaths(locale, section).length > 0));
    }
    expect(learnHubSections('es')).toEqual(['planets', 'houses', 'placements']);
    expect(learnHubLocales()).toEqual(['es']);
    expect(learnHubLocales('aspects')).toEqual([]);
    for (const locale of LEARN_TRANSLATION_LOCALES) {
      const route = readFileSync(new URL(`src/pages/${locale}/learn/[section]/index.astro`, root), 'utf8');
      expect(route).toContain(`return learnHubSections('${locale}').map((section) => ({ params: { section } }));`);
      expect(route).toContain(`<LocalizedLearnHub locale="${locale}" section={section} />`);
      for (const section of LEARN_HUB_SECTIONS) expect(existsSync(new URL(`src/pages/${locale}/learn/${section}/index.astro`, root))).toBe(false);
      // Until then the catch-all answers the hub's address with its "not translated yet" page.
      const fallback = readFileSync(new URL(`src/pages/${locale}/[...slug].astro`, root), 'utf8');
      expect(fallback).toContain(`...(learnHubLocales().includes('${locale}') ? [] : [['learn']]),`);
      expect(fallback).toContain(`...LEARN_TRANSLATION_SECTIONS.filter((section) => !learnHubSections('${locale}').includes(section)).map((section) => ['learn', section]),`);
    }
  });

  it(`dates each live hub, and each live Learn index, from its first publication`, () => {
    for (const locale of LEARN_TRANSLATION_LOCALES) {
      if (learnHubLocales().includes(locale)) {
        expect(LEARN_HUB_FIRST_PUBLISHED, `${locale}: record the Learn index's first-publication date`).toHaveProperty([locale, 'index']);
      }
      for (const section of learnHubSections(locale)) {
        expect(LEARN_HUB_FIRST_PUBLISHED, `${locale} ${section}: record the hub's first-publication date`).toHaveProperty([locale, section]);
      }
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
        const live = learnHubSections(locale).includes(section);
        // A hub not yet live in this language links to the English hub, tagged as English.
        expect(learnLink(locale, `/learn/${section}/`, 'hub')).toMatchObject(
          live ? { href: `/${locale}/learn/${section}/`, english: false } : { href: `/learn/${section}/`, english: true },
        );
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
    // The Learn index goes live with the hubs (ZOD-527): the crumb stays in the reader's language once it is.
    for (const locale of LEARN_TRANSLATION_LOCALES) {
      expect(learnLink(locale, '/learn/', 'crumb')).toMatchObject(learnHubLocales().includes(locale)
        ? { href: `/${locale}/learn/`, attrs: {}, english: false }
        : { href: '/learn/', english: true });
    }
  });
});
