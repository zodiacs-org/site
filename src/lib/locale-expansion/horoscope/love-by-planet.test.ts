/**
 * A translated love reading says of each planet what was worked out for that planet, whichever of
 * the two opens the page. Venus did before MOON_LED_LINES_FROM and the Moon does since; the
 * sentence on the emotional climate is about the Moon's house, so it moves with the Moon.
 */
import { describe, expect, it } from 'vitest';
import { SIGN_SLUGS } from '../../signs';
import { solarHouse } from '../../daily';
import { HOROSCOPE_MODULES } from './modules';
import type { ExpansionLocale, PositionFact } from './types';
import type { HoroscopeSign } from '../../horoscope-program-types';

const CLIMATE: Record<ExpansionLocale, string> = {
  es: 'El clima emocional', fr: 'Le climat affectif', it: 'Il clima affettivo', pt: 'O clima afetivo', ru: 'Чувства сейчас тянутся',
};
const SIGNS = SIGN_SLUGS as unknown as HoroscopeSign[];
const DAY = '2027-01-01';

describe('translated love readings', () => {
  for (const locale of Object.keys(HOROSCOPE_MODULES) as ExpansionLocale[]) {
    it(`${locale}: the same two paragraphs in either order, the emotional climate always with the Moon`, () => {
      const write = (reader: HoroscopeSign, ...facts: PositionFact[]) => HOROSCOPE_MODULES[locale]!.period({
        sign: reader, surface: 'love', from: DAY, through: DAY, passages: facts.map((fact, index) => ({ index, facts: [fact] })),
      }).map(({ text }) => text);
      for (const reader of SIGNS) for (const moonSign of SIGNS) for (const venusSign of SIGNS) {
        const at = (body: string, sign: HoroscopeSign): PositionFact => (
          { kind: 'position', body, sign, house: solarHouse(sign, reader), at: `${DAY}T12:00:00.000Z`, retrograde: false }
        );
        const [moon, venus] = [at('Moon', moonSign), at('Venus', venusSign)];
        const where = `${reader}, Moon in ${moonSign}, Venus in ${venusSign}`;
        const [aboutVenus, aboutMoon] = write(reader, venus, moon);
        expect(aboutMoon, where).toContain(CLIMATE[locale]);
        // Venus never gives way to the Moon: its paragraph reads the same wherever the Moon is.
        expect(aboutVenus, where).toBe(write(reader, venus)[0]);
        expect(aboutVenus, where).not.toContain(CLIMATE[locale]);
        expect(write(reader, moon, venus), where).toEqual([aboutMoon, aboutVenus]);
      }
    });
  }
});
