/**
 * The words on the Learn cover's chart wheel, one set per language. English
 * is the published cover (`learn-cover-anatomy`) and is not redrawn; the four
 * released languages get a cover of their own, the same wheel with the same
 * four dots, the labels in that language's words for the four parts of a
 * chart. The words are the ones the language's own pages already use (the
 * Learn index's section names and the breadcrumb labels in
 * src/strings/additions.{locale}.mjs), written lower case as the English
 * labels are. No em or en dashes.
 *
 * scripts/build-wheel-art.ts draws the pictures from this list;
 * src/data/learn-cover-art.test.ts holds the words to those catalogs and the
 * files to the list. It lives in src/data, not src/lib, so the cover's words
 * stay out of the Phase 1 template-source digest (tests/visual/
 * phase1-evidence-contract.mjs hashes src/lib). The English cover is
 * `learn-cover-anatomy` in src/lib/art.ts and is not redrawn.
 */
export const LEARN_COVER_LOCALES = Object.freeze(['es', 'pt', 'fr', 'it']);

/** signs, planets, houses, aspects: the order the English cover reads top to bottom. */
export const LEARN_COVER_WORDS = Object.freeze({
  es: Object.freeze({ signs: 'signos', planets: 'planetas', houses: 'casas', aspects: 'aspectos' }),
  pt: Object.freeze({ signs: 'signos', planets: 'planetas', houses: 'casas', aspects: 'aspectos' }),
  fr: Object.freeze({ signs: 'signes', planets: 'planètes', houses: 'maisons', aspects: 'aspects' }),
  it: Object.freeze({ signs: 'segni', planets: 'pianeti', houses: 'case', aspects: 'aspetti' }),
});

/** The alt text of each language's cover, the words above in the Learn index's sentence. */
export const LEARN_COVER_ALT = Object.freeze({
  es: 'Una rueda de carta natal con sus cuatro partes señaladas: signos, planetas, casas y aspectos',
  pt: 'Uma roda de mapa astral com as quatro partes indicadas: signos, planetas, casas e aspectos',
  fr: 'Une roue de thème astral avec ses quatre parties indiquées : signes, planètes, maisons et aspects',
  it: 'Una ruota del tema natale con le sue quattro parti indicate: segni, pianeti, case e aspetti',
});

const COVER_WIDTHS = Object.freeze([720, 1200]);

/** The cover's name for a page's language: its own in the four languages, the published English one for the rest. */
export function learnCoverName(locale) {
  return LEARN_COVER_LOCALES.includes(locale) ? `learn-cover-anatomy-${locale}` : 'learn-cover-anatomy';
}

/** `/assets/art/{name}-{width}.{format}`, the way artSrc in src/lib/art.ts spells it. */
export function learnCoverSrc(locale, width = 720, format = 'webp') {
  return `/assets/art/${learnCoverName(locale)}-${width}.${format}`;
}

export function learnCoverSrcset(locale, format = 'webp') {
  return COVER_WIDTHS.map((width) => `${learnCoverSrc(locale, width, format)} ${width}w`).join(', ');
}

/** The language's alt text, or undefined for English and any language without a cover (the page keeps its own). */
export function learnCoverAlt(locale) {
  return LEARN_COVER_ALT[locale];
}
