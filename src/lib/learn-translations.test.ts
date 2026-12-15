import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import raw from '../data/learn-translations.json';
import {
  LEARN_TRANSLATION_LOCALES,
  LEARN_TRANSLATION_PATH,
  LEARN_TRANSLATION_SECTIONS,
  learnTranslations,
  translatedLearnPaths,
} from './learn-translations';

/**
 * ZOD-506: src/data/learn-translations.json is the release record of the
 * translated Learn articles. The routes under
 * src/pages/{locale}/learn/{section}/[slug].astro assert at build time that it
 * matches the published files; this holds the same contract without a build,
 * so a batch that lists a page without its file (or ships a file without
 * listing it) fails in the unit tests too.
 */
const root = new URL('../../', import.meta.url);
const at = (path: string) => new URL(path, root);
const isDraft = (file: URL) => /^draft:\s*true\s*$/mu.test(readFileSync(file, 'utf8').split(/^---\s*$/mu)[1] ?? '');

describe('translated Learn articles (learn-translations.json)', () => {
  it('lists es, pt, fr and it, in that order', () => {
    expect(Object.keys(raw)).toEqual([...LEARN_TRANSLATION_LOCALES]);
    for (const locale of LEARN_TRANSLATION_LOCALES) expect(Array.isArray(learnTranslations[locale]), locale).toBe(true);
  });

  it('lists only translatable English articles, each once per locale', () => {
    for (const locale of LEARN_TRANSLATION_LOCALES) {
      const paths = learnTranslations[locale];
      expect(new Set(paths).size, locale).toBe(paths.length);
      for (const path of paths) {
        expect(path, `${locale} ${path}`).toMatch(LEARN_TRANSLATION_PATH);
        expect(existsSync(at(`src/content/learn${path.slice('/learn'.length, -1)}.mdx`)), `English ${path}`).toBe(true);
      }
    }
  });

  it('pairs every listed path with a published translation, and every published translation with the list', () => {
    for (const locale of LEARN_TRANSLATION_LOCALES) {
      const published: string[] = [];
      for (const section of LEARN_TRANSLATION_SECTIONS) {
        const dir = at(`src/content/learn-i18n/${locale}/${section}/`);
        if (!existsSync(dir)) continue;
        for (const name of readdirSync(dir).filter((file) => file.endsWith('.mdx'))) {
          if (!isDraft(new URL(name, dir))) published.push(`/learn/${section}/${name.slice(0, -'.mdx'.length)}/`);
        }
      }
      expect([...translatedLearnPaths(locale)].sort(), locale).toEqual(published.sort());
    }
  });

  it('has a route for every locale and section', () => {
    for (const locale of LEARN_TRANSLATION_LOCALES) {
      for (const section of LEARN_TRANSLATION_SECTIONS) {
        const route = at(`src/pages/${locale}/learn/${section}/[slug].astro`);
        expect(existsSync(route), `${locale}/${section}`).toBe(true);
        const source = readFileSync(route, 'utf8');
        expect(source).toContain(`translatedLearnPaths('${locale}', '${section}')`);
        expect(source).toContain(`e.data.locale === '${locale}'`);
      }
    }
  });

  it('filters by section', () => {
    expect(translatedLearnPaths('es', 'planets')).toContain('/learn/planets/sun/');
    expect(translatedLearnPaths('es', 'planets').every((path) => path.startsWith('/learn/planets/'))).toBe(true);
  });
});
