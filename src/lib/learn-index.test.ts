import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { LEARN_INDEX_COPY, type LearnIndexCopy } from './learn-index';
import { LEARN_HUB_COPY } from './learn-hubs';
import { LEARN_TRANSLATION_LOCALES } from './learn-translations';
import { alternatePathEntries, localizePath } from './i18n';
import type { Element, Modality } from './signs';

/**
 * ZOD-527: the Spanish, Portuguese, French and Italian Learn index. Each
 * language has its own page on the English index's layout, so the Learn crumb
 * and the navigation's Learn link stay in the reader's language.
 */
const root = new URL('../../', import.meta.url);
const ELEMENTS: Element[] = ['fire', 'earth', 'air', 'water'];
const MODALITIES: Modality[] = ['cardinal', 'fixed', 'mutable'];

/** Every string the index prints, with sample arguments for the functions. */
function strings(copy: LearnIndexCopy): string[] {
  const out: string[] = [];
  const walk = (value: unknown) => {
    if (typeof value === 'string') out.push(value);
    else if (typeof value === 'function') {
      if (value.length === 2 && value === copy.signs.line) {
        for (const element of ELEMENTS) for (const modality of MODALITIES) out.push(copy.signs.line(element, modality));
      } else out.push(String((value as (...args: unknown[]) => string)(7, 'Libra')));
    } else if (Array.isArray(value)) value.forEach(walk);
    else if (value && typeof value === 'object') Object.values(value).forEach(walk);
  };
  walk(copy);
  return out;
}

describe('translated Learn index (ZOD-527)', () => {
  it('has a route in each language, drawn by the shared component, and no "not translated yet" page in its place', () => {
    for (const locale of LEARN_TRANSLATION_LOCALES) {
      const route = new URL(`src/pages/${locale}/learn/index.astro`, root);
      expect(existsSync(route), locale).toBe(true);
      expect(readFileSync(route, 'utf8')).toContain(`<LocalizedLearnIndex locale="${locale}" />`);
      const fallback = readFileSync(new URL(`src/pages/${locale}/[...slug].astro`, root), 'utf8');
      expect(fallback).not.toContain("['learn'],");
    }
  });

  it('links /learn/ in the reader\'s language and lists the five languages as alternates', () => {
    for (const locale of LEARN_TRANSLATION_LOCALES) {
      expect(localizePath(locale, '/learn/')).toBe(`/${locale}/learn/`);
    }
    // Russian has no Learn index of its own: its link stays on the English page.
    expect(localizePath('ru', '/learn/')).toBe('/learn/');
    expect(alternatePathEntries('/it/learn/').map(({ href }) => href)).toEqual([
      '/learn/', '/es/learn/', '/pt/learn/', '/fr/learn/', '/it/learn/',
    ]);
  });

  it('writes every line in its own words, with no dashes, the site name at the end of the title and a short description', () => {
    for (const locale of LEARN_TRANSLATION_LOCALES) {
      const copy = LEARN_INDEX_COPY[locale];
      for (const text of strings(copy)) {
        expect(text.trim(), locale).not.toBe('');
        expect(text, `${locale}: ${text}`).not.toMatch(/[–—]/u);
      }
      expect(copy.title).toMatch(/ \| Zodiacs\.org$/u);
      expect(copy.description.length, locale).toBeLessThanOrEqual(160);
      expect(copy.houses.themes).toHaveLength(12);
      // The index names the Learn section as the hubs' crumb does.
      expect(copy.kicker.toLowerCase(), locale).toContain(LEARN_HUB_COPY[locale].learn.toLowerCase().split(' ')[0]);
      expect(copy.h1).not.toBe('What does your chart say about you?');
    }
  });

  it('sets French punctuation with a no-break space', () => {
    for (const text of strings(LEARN_INDEX_COPY.fr)) expect(text, text).not.toMatch(/ [;:?!]/u);
    expect(LEARN_INDEX_COPY.fr.h1).toBe('Que dit ton thème de toi ?');
    expect(LEARN_INDEX_COPY.fr.title).toContain('l’astrologie : signes');
  });
});
