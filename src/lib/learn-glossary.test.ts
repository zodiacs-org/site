import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { GLOSSARY } from '../data/glossary';
import { planetLabel } from './i18n/astrology';
import { localizePath } from './i18n';
import { SIGNS, signName } from './signs';
import { GLOSSARY_PAGE_COPY, GLOSSARY_TRANSLATIONS, type GlossaryPageCopy, type LocalizedGlossaryTerm } from './learn-glossary';
import { LEARN_TRANSLATION_LOCALES, learnGlossaryLocales, learnHubLocales, type LearnTranslationLocale } from './learn-translations';

/**
 * ZOD-546: the astrology glossary in Spanish, Portuguese, French and Italian.
 * Every English term has its words in each language under the same slug, so
 * every anchor (#orb, #placement, #retrograde) works the same way in each,
 * and a language's glossary goes live with its Learn hubs.
 */
const root = new URL('../../', import.meta.url);

/** Every string a term prints or searches. */
const termStrings = (t: LocalizedGlossaryTerm) => [t.term, t.plainDefinition, t.definition, t.receipt, t.linkLabel, ...(t.aliases ?? [])]
  .filter((s): s is string => Boolean(s));
/** Every string the page itself prints, with a sample count. */
const pageStrings = (copy: GlossaryPageCopy) => [
  copy.title(145), copy.description, copy.headline, copy.crumb, copy.termSetName, copy.lede.lead, copy.lede.or, copy.lede.after,
  copy.countLine(145), copy.finderHeading, copy.shown, copy.searchLabel, copy.placeholder, copy.filterLabel, copy.allTopics,
  copy.moreTopics, copy.clear, copy.starterHeading, copy.starterNote, copy.azHeading, copy.jump, copy.empty, copy.precise,
  copy.related, ...Object.values(copy.categories),
];
const allStrings = (locale: LearnTranslationLocale) => [
  ...pageStrings(GLOSSARY_PAGE_COPY[locale]),
  ...Object.values(GLOSSARY_TRANSLATIONS[locale]).flatMap(termStrings),
];
/** Numbers as digits, with a decimal comma read as a point. */
const numbers = (text: string) => new Set([...text.matchAll(/\d+(?:[.,]\d+)?/gu)].map((m) => m[0].replace(',', '.')));

const SIGN_SLUG = new Set(SIGNS.map((sign) => sign.slug));
const PLANETS = ['Sun', 'Moon', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto'];

describe('translated glossary (ZOD-546)', () => {
  it('goes live with the Learn hubs, at a language’s first published Learn article', () => {
    expect(learnGlossaryLocales()).toEqual(learnHubLocales());
    expect(learnGlossaryLocales()).toEqual(['es']);
    for (const locale of LEARN_TRANSLATION_LOCALES) {
      const route = readFileSync(new URL(`src/pages/${locale}/learn/glossary/[...glossary].astro`, root), 'utf8');
      expect(route).toContain(`learnGlossaryLocales().includes('${locale}') ? [{ params: { glossary: undefined } }] : []`);
      expect(route).toContain(`<LocalizedGlossary locale="${locale}" />`);
      expect(localizePath(locale, '/learn/glossary/')).toBe(learnGlossaryLocales().includes(locale) ? `/${locale}/learn/glossary/` : '/learn/glossary/');
    }
  });

  it('gives every English term its words in each language, under the same slug', () => {
    const slugs = GLOSSARY.map((entry) => entry.slug).sort();
    for (const locale of LEARN_TRANSLATION_LOCALES) {
      const words = GLOSSARY_TRANSLATIONS[locale];
      expect(Object.keys(words).sort(), locale).toEqual(slugs);
      for (const entry of GLOSSARY) {
        const t = words[entry.slug];
        const at = `${locale} #${entry.slug}`;
        expect(t.term.trim(), at).not.toBe('');
        expect(t.definition.trim(), at).not.toBe('');
        // A plain line, a receipt and a link label exactly where the English has them.
        expect(Boolean(t.plainDefinition), `${at} plainDefinition`).toBe(Boolean(entry.plainDefinition));
        expect(Boolean(t.receipt), `${at} receipt`).toBe(Boolean(entry.receipt));
        expect(Boolean(t.linkLabel), `${at} linkLabel`).toBe(Boolean(entry.link));
        // Every number the English states, the translation states.
        const english = numbers([entry.plainDefinition, entry.definition, entry.receipt].filter(Boolean).join(' '));
        const own = numbers([t.plainDefinition, t.definition, t.receipt].filter(Boolean).join(' '));
        for (const n of english) expect(own.has(n), `${at}: ${n}`).toBe(true);
      }
      // The ten bodies and twelve signs carry the site's own names for them.
      for (const planet of PLANETS) expect(words[planet.toLowerCase()].term, `${locale} ${planet}`).toBe(planetLabel(locale, planet));
      for (const slug of SIGN_SLUG) {
        const sign = SIGNS.find((s) => s.slug === slug)!;
        expect(words[slug].term, `${locale} ${slug}`).toBe(signName(sign, locale));
      }
      // Each term name is used once, so the A to Z reference never shows two alike.
      const names = Object.values(words).map((t) => t.term.toLocaleLowerCase(locale));
      expect(new Set(names).size, locale).toBe(names.length);
    }
  });

  it('writes no dashes, no market or betting words, and keeps each language’s register', () => {
    const banned = /\b(?:tokens?|crypto\w*|cripto\w*|nft|blockchain|bitcoin|invest\w*|invers\w*)\b/iu;
    const register: Record<LearnTranslationLocale, RegExp[]> = {
      es: [/\busted(?:es)?\b/iu, /\bvosotros\b/iu, /\bapuesta/iu, /\bgarantiz/iu],
      pt: [/\btu\b/iu, /\bteus?\b/iu, /\btuas?\b/iu, /\bcontigo\b/iu, /\baposta/iu, /\bgarant/iu],
      fr: [/\bvous\b/iu, /\bvotre\b/iu, /\bvos\b/iu, /\bparis?\b/u, /\bgaranti/iu],
      it: [/\bvostr/iu, /\bscommess/iu, /\bgarantisc/iu],
    };
    for (const locale of LEARN_TRANSLATION_LOCALES) {
      for (const text of allStrings(locale)) {
        expect(text, `${locale}: ${text}`).not.toMatch(/[–—]/u);
        expect(text, `${locale}: ${text}`).not.toMatch(banned);
        for (const re of register[locale]) expect(text, `${locale}: ${text}`).not.toMatch(re);
      }
      const page = GLOSSARY_PAGE_COPY[locale];
      expect(page.title(145)).toMatch(/ \| Zodiacs\.org$/u);
      expect(page.description.length, locale).toBeLessThanOrEqual(160);
    }
  });

  it('sets French punctuation with a narrow no-break space', () => {
    for (const text of allStrings('fr')) {
      for (const m of text.matchAll(/[;:?!»%]/gu)) {
        // A colon between digits (14:32) takes none.
        if (m[0] === ':' && /\d/u.test(text[m.index - 1] ?? '') && /\d/u.test(text[m.index + 1] ?? '')) continue;
        expect(text[m.index - 1], `“${m[0]}” in ${text}`).toBe(' ');
      }
      for (const m of text.matchAll(/«/gu)) expect(text[m.index + 1], text).toBe(' ');
    }
    expect(GLOSSARY_PAGE_COPY.fr.title(145)).toContain(' :');
  });

  it('names the orb as each language’s astrologers do', () => {
    // Italian: orbe, never orbita, for an aspect's allowance.
    expect(GLOSSARY_TRANSLATIONS.it.orb.term).toMatch(/^Orbe\b/u);
    for (const text of termStrings(GLOSSARY_TRANSLATIONS.it.orb)) expect(text).not.toMatch(/\borbit[ae]\b/iu);
    // Portuguese: o orbe, os orbes, masculine.
    expect(GLOSSARY_TRANSLATIONS.pt.orb.term).toMatch(/^Orbe\b/u);
    for (const text of allStrings('pt')) {
      expect(text, text).not.toMatch(/\b(?:as|a|da|na|uma|das|nas|pela|pelas|essa|esta) orbes?\b/iu);
      expect(text, text).not.toMatch(/\borbes? (?:estreitas?|amplas|largas?|apertadas?|pequenas|exatas?)\b/iu);
    }
    expect(GLOSSARY_TRANSLATIONS.es.orb.term).toMatch(/^Orbe\b/u);
    expect(GLOSSARY_TRANSLATIONS.fr.orb.term).toMatch(/^Orbe\b/u);
  });

  it('starts every term with a letter from A to Z, so each files under the reference', () => {
    const fold = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '');
    for (const locale of LEARN_TRANSLATION_LOCALES) {
      for (const t of Object.values(GLOSSARY_TRANSLATIONS[locale])) expect(fold(t.term), `${locale}: ${t.term}`).toMatch(/^[A-Za-z]/u);
    }
  });
});
