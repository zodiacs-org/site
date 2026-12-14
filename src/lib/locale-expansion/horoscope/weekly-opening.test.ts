/**
 * The weekly opening rests on the Moon's noon-UTC positions, not on its sign
 * ingresses: a snapshot on Thursday says where the Moon is by Thursday, never
 * the day it entered or arrives. So no locale may name the day of the last
 * snapshot, and a weekday it names for the middle snapshot comes with "already"
 * ("hacia el jueves ya está en Libra"), as the English says "by Thursday".
 */
import { describe, expect, it } from 'vitest';
import { SIGN_SLUGS } from '../../signs';
import { HOROSCOPE_MODULES, horoscopeModule } from './modules';
import { weekday } from './format';
import type { ExpansionLocale, PassageFacts, PositionFact } from './types';
import type { HoroscopeSign } from '../../horoscope-program-types';

const LOCALES = Object.keys(HOROSCOPE_MODULES) as ExpansionLocale[];
const ALREADY: Record<ExpansionLocale, RegExp> = { es: / ya está /u, pt: / já está /u, fr: / déjà /u, it: / già /u, ru: / уже /u, de: / schon /u };
const RU_DAYS = ['воскресень', 'понедельник', 'вторник', 'сред', 'четверг', 'пятниц', 'суббот'];
const SIGNS = ['aries', 'taurus', 'gemini', 'cancer', 'leo', 'virgo', 'libra', 'scorpio', 'sagittarius', 'capricorn', 'aquarius', 'pisces'];

const moon = (sign: string, reader: string, day: string): PositionFact => ({
  kind: 'position', body: 'Moon', sign, at: `${day}T12:00:00.000Z`, retrograde: false,
  house: ((SIGNS.indexOf(sign) - SIGNS.indexOf(reader) + 12) % 12) + 1,
});

/** The day names a locale may print for a date, lower case. */
const dayNames = (locale: ExpansionLocale, day: string) => (locale === 'ru'
  ? [RU_DAYS[new Date(`${day}T12:00:00Z`).getUTCDay()]]
  : [weekday(locale, `${day}T12:00:00Z`).toLowerCase()]);

describe('the weekly opening never dates a Moon ingress from a noon snapshot', () => {
  // Monday 30 November to Sunday 6 December 2026: Leo, Libra by Thursday, Scorpio at the end.
  for (const locale of LOCALES) {
    for (const reader of SIGN_SLUGS) {
      it(`${locale} ${reader}`, () => {
        const passages: PassageFacts[] = [
          { index: 0, facts: [moon('leo', reader, '2026-11-30'), moon('libra', reader, '2026-12-03'), moon('scorpio', reader, '2026-12-06')] },
          { index: 1, facts: [moon('leo', reader, '2026-11-30')] },
        ];
        const [opening] = horoscopeModule(locale).period({
          sign: reader as HoroscopeSign, surface: 'weekly', from: '2026-11-30', through: '2026-12-06', passages,
        });
        const text = opening.text.toLowerCase();
        for (const name of dayNames(locale, '2026-12-06')) expect(text, opening.text).not.toContain(name);
        for (const name of dayNames(locale, '2026-12-03')) {
          expect(text, opening.text).toContain(name);
          expect(opening.text).toMatch(ALREADY[locale]);
        }
        // Without a middle snapshot, no weekday at all.
        const [short] = horoscopeModule(locale).period({
          sign: reader as HoroscopeSign, surface: 'weekly', from: '2026-11-30', through: '2026-12-06',
          passages: [{ index: 0, facts: [passages[0].facts[0], passages[0].facts[2]] }, passages[1]],
        });
        for (const day of ['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06']) {
          for (const name of dayNames(locale, day)) expect(short.text.toLowerCase(), short.text).not.toContain(name);
        }
      });
    }
  }
});
