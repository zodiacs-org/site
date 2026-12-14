import { describe, expect, it } from 'vitest';
import glossary from '../../../docs/i18n/staging/de/glossary.json';
import { ENGLISH_ONLY_COPY } from '../i18n/english-only';
import { SIGNS } from '../signs';
import { copyProblems } from './copy-rules';
import {
  ASPECT_DE,
  DATIVE_SIGN_DE,
  ELEMENT_DE,
  EVERYDAY_WORD_SIGNS,
  FOR_SIGN_DE,
  HOUSE_AREA_DE,
  HOUSE_ORDINAL_DATIVE_DE,
  HOUSE_ORDINAL_NEUTER_DE,
  HOUSE_THEME_DE,
  IN_SIGN_DE,
  INTO_SIGN_DE,
  MODALITY_DE,
  MOON_PHASE_DE,
  OF_BODY_DE,
  OF_SIGN_DE,
  PLANET_DE,
  SIGN_ART_ALT_DE,
  SIGN_ESSENCE_DE,
  SIGN_NAME_DE,
  aspectClauseDe,
  aspectShorthandDe,
  aspectStatementDe,
  bodySubjectDe,
  clockDe,
  degreeMinutesDe,
  fromSignDe,
  outOfSignDe,
  signDatesDe,
  signLabelDe,
  slugFromNameDe,
  toBodyDe,
  withSternzeichen,
} from './de-terms';
import {
  aspectLabel, elementLabel, modalityLabel, moonPhaseLabel, planetLabel, rangeWords, signDateRange, signEssence, signLabel, signName,
} from './labels';
import { signDateRange as publishedSignDateRange } from '../sign-display';
import { signName as publishedSignName } from '../signs';

type GlossarySign = {
  target: string; inSign: string; element: string; modality: string; sternzeichenFirst: string;
  cases: { nominativ: string; genitiv: string; dativ: string; akkusativ: string };
};
const signs = glossary.signs as Record<string, GlossarySign>;
/** "im Krebs" → "im Sternzeichen Krebs": the three everyday words always carry "Sternzeichen". */
const required = (slug: string) => signs[slug].sternzeichenFirst === 'required';

describe('German terms of the locale expansion', () => {
  it('names the twelve signs as the glossary does and marks the three everyday words', () => {
    expect(Object.keys(SIGN_NAME_DE)).toEqual(SIGNS.map((sign) => sign.slug));
    for (const sign of SIGNS) {
      expect(SIGN_NAME_DE[sign.slug]).toBe(signs[sign.slug].target);
      expect(EVERYDAY_WORD_SIGNS.has(sign.slug)).toBe(required(sign.slug));
      expect(ELEMENT_DE[sign.element]).toBe(signs[sign.slug].element);
      expect(MODALITY_DE[sign.modality].toLowerCase()).toBe(signs[sign.slug].modality);
      expect(slugFromNameDe(SIGN_NAME_DE[sign.slug])).toBe(sign.slug);
      expect(slugFromNameDe(`Sternzeichen ${SIGN_NAME_DE[sign.slug]}`)).toBe(sign.slug);
    }
    expect([...EVERYDAY_WORD_SIGNS].sort()).toEqual(['cancer', 'libra', 'virgo']);
    expect(slugFromNameDe('Leo')).toBeUndefined();
  });

  it('declines each sign as the glossary does, weak nouns included', () => {
    for (const sign of SIGNS) {
      const { cases, inSign, target } = signs[sign.slug];
      if (required(sign.slug)) {
        expect(IN_SIGN_DE[sign.slug]).toBe(`im Sternzeichen ${target}`);
        expect(INTO_SIGN_DE[sign.slug]).toBe(`ins Sternzeichen ${target}`);
        expect(FOR_SIGN_DE[sign.slug]).toBe(`das Sternzeichen ${target}`);
        expect(OF_SIGN_DE[sign.slug]).toBe(`des Sternzeichens ${target}`);
        expect(DATIVE_SIGN_DE[sign.slug]).toBe(`dem Sternzeichen ${target}`);
        expect(signLabelDe(sign)).toBe(`Sternzeichen ${target}`);
        continue;
      }
      expect(IN_SIGN_DE[sign.slug]).toBe(inSign);
      expect(INTO_SIGN_DE[sign.slug]).toBe(`in ${cases.akkusativ}`);
      expect(FOR_SIGN_DE[sign.slug]).toBe(cases.akkusativ);
      // The glossary adds a second form to two of them: "des Stiers (auch: des Stieres)".
      expect(OF_SIGN_DE[sign.slug]).toBe(cases.genitiv.replace(/ \(.*$/u, ''));
      expect(DATIVE_SIGN_DE[sign.slug]).toBe(cases.dativ);
      expect(signLabelDe(sign)).toBe(target);
    }
    expect(IN_SIGN_DE.leo).toBe('im Löwen');
    expect(IN_SIGN_DE.sagittarius).toBe('im Schützen');
    expect(IN_SIGN_DE.aquarius).toBe('im Wassermann');
    expect(fromSignDe('leo')).toBe('vom Löwen');
    expect(fromSignDe('gemini')).toBe('von den Zwillingen');
    expect(fromSignDe('cancer')).toBe('vom Sternzeichen Krebs');
    expect(outOfSignDe('pisces')).toBe('aus den Fischen');
    expect(withSternzeichen('Widder')).toBe('Sternzeichen Widder');
    expect(withSternzeichen('Sternzeichen Krebs')).toBe('Sternzeichen Krebs');
  });

  it('names planets, aspects, Moon phases and houses as the glossary does', () => {
    expect(PLANET_DE).toEqual(glossary.planets);
    expect(ASPECT_DE).toEqual(glossary.aspects);
    expect(MOON_PHASE_DE).toEqual(glossary.moonPhases);
    const details = glossary.planetDetails as Record<string, { article: string; genitiv: string }>;
    for (const [body, { article, genitiv }] of Object.entries(details)) {
      expect(OF_BODY_DE[body]).toBe(genitiv);
      // The Sun, the Moon and the nodes take their article in a sentence; a planet stands without one.
      const articled = body === 'Sun' || body === 'Moon' || body.endsWith('Node');
      expect(bodySubjectDe(body)).toBe(articled ? article : PLANET_DE[body]);
    }
    const houses = glossary.houses as Record<string, { ordinal: string; theme: string }>;
    for (let house = 1; house <= 12; house += 1) {
      expect(HOUSE_THEME_DE[house]).toBe(houses[house].theme);
      expect(`${HOUSE_ORDINAL_NEUTER_DE[house]} Haus`).toBe(houses[house].ordinal);
      expect(HOUSE_ORDINAL_DATIVE_DE[house]).toBe(HOUSE_ORDINAL_NEUTER_DE[house].replace(/es$/u, 'en'));
      expect(HOUSE_AREA_DE[house]).toBeTruthy();
    }
  });

  it('writes an aspect with the glossary’s phrase, in a statement, after a date and as shorthand', () => {
    const phrases = glossary.aspectDetails as Record<string, { phrase: string }>;
    for (const [type, { phrase }] of Object.entries(phrases)) {
      // "steht im Quadrat zu" → "Saturn steht im Quadrat zum Mond" and, verb first, "steht Saturn im Quadrat zum Mond".
      const [verb, ...rest] = phrase.replace(/ zu$/u, '').split(' ');
      expect(aspectStatementDe('Saturn', type, 'Moon')).toBe(`Saturn ${verb} ${rest.join(' ')} zum Mond`);
      expect(aspectClauseDe('Saturn', type, 'Moon')).toBe(`${verb} Saturn ${rest.join(' ')} zum Mond`);
      expect(aspectStatementDe('Sun', type, 'Venus')).toBe(`die Sonne ${verb} ${rest.join(' ')} zu Venus`);
    }
    expect(toBodyDe('Sun')).toBe('zur Sonne');
    expect(aspectShorthandDe('Saturn', 'square', 'Moon')).toBe('Saturn Quadrat Mond');
    expect(aspectShorthandDe('Sun', 'opposition', 'Moon')).toBe('Sonne Opposition Mond');
  });

  it('prints degrees, times and date ranges the German way', () => {
    expect(degreeMinutesDe(15.5341)).toBe('15° 32′');
    expect(degreeMinutesDe(2.32)).toBe('2° 19′');
    expect(clockDe('2026-12-14T07:02:11.000Z')).toBe('07:02 Uhr UTC');
    expect(signDatesDe('aries')).toBe('21. März bis 19. April');
    expect(signDatesDe('capricorn')).toBe('22. Dezember bis 19. Januar');
  });

  it('passes the German copy rules in every string it holds', () => {
    const strings = [
      ...[SIGN_NAME_DE, IN_SIGN_DE, INTO_SIGN_DE, FOR_SIGN_DE, OF_SIGN_DE, DATIVE_SIGN_DE, SIGN_ART_ALT_DE, SIGN_ESSENCE_DE, ELEMENT_DE,
        MODALITY_DE, PLANET_DE, OF_BODY_DE, ASPECT_DE, MOON_PHASE_DE, HOUSE_THEME_DE, HOUSE_AREA_DE].flatMap((table) => Object.values(table)),
      ...SIGNS.map((sign) => signDatesDe(sign)),
    ];
    expect(strings.length).toBeGreaterThan(150);
    for (const text of strings) {
      expect(copyProblems('de', text), text).toEqual([]);
      expect(text, text).not.toMatch(/!/u);
    }
    // Each painting's alt text and each essence is its own sentence.
    expect(new Set(Object.values(SIGN_ART_ALT_DE)).size).toBe(12);
    expect(new Set(Object.values(SIGN_ESSENCE_DE)).size).toBe(12);
    // The crab, the young woman and the scale are named as what the painting shows, never by the bare sign word.
    for (const slug of EVERYDAY_WORD_SIGNS) expect(SIGN_ART_ALT_DE[slug]).not.toMatch(new RegExp(`(^|\\s)${SIGN_NAME_DE[slug]}(\\s|$)`, 'u'));
  });

  it('keeps the English seam wording of the glossary', () => {
    expect(ENGLISH_ONLY_COPY.de.suffix).toBe(glossary.englishSeam.suffix);
  });
});

describe('labels of the expansion pages', () => {
  it('answer in German from these terms', () => {
    expect(signLabel('cancer', 'de')).toBe('Sternzeichen Krebs');
    expect(signLabel('leo', 'de')).toBe('Löwe');
    expect(signName('cancer', 'de')).toBe('Krebs');
    expect(signDateRange('leo', 'de')).toBe('23. Juli bis 22. August');
    expect(signEssence('aries', 'de')).toBe(SIGN_ESSENCE_DE.aries);
    expect(elementLabel('fire', 'de')).toBe('Feuer');
    expect(modalityLabel('mutable', 'de')).toBe('Veränderlich');
    expect(planetLabel('de', 'Neptune')).toBe('Neptun');
    expect(aspectLabel('de', 'square')).toBe('Quadrat');
    expect(moonPhaseLabel('de', 'Full Moon')).toBe('Vollmond');
    expect(rangeWords('de', '21. März', '19. April')).toBe('21. März bis 19. April');
  });

  it('leave every published locale to the published functions', () => {
    for (const locale of ['es', 'pt', 'fr', 'it', 'ru'] as const) {
      for (const sign of SIGNS) {
        expect(signLabel(sign, locale)).toBe(publishedSignName(sign, locale));
        expect(signName(sign, locale)).toBe(publishedSignName(sign, locale));
        expect(signDateRange(sign, locale)).toBe(publishedSignDateRange(sign, locale));
      }
    }
  });
});
