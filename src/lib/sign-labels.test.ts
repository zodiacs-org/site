import { describe, expect, it } from 'vitest';
import * as published from './signs';
import { SIGNS } from './signs';
import { elementLabel, formatLongitude, modalityLabel, signDates, signEssence, signName } from './sign-labels';

describe('sign labels (German held preview, ZOD-519)', () => {
  it('answers German itself', () => {
    expect(SIGNS.map((sign) => signName(sign, 'de'))).toEqual([
      'Widder', 'Stier', 'Zwillinge', 'Krebs', 'Löwe', 'Jungfrau', 'Waage', 'Skorpion', 'Schütze', 'Steinbock', 'Wassermann', 'Fische',
    ]);
    expect(signDates('leo', 'de')).toBe('23. Juli bis 22. August');
    expect(signEssence('aries', 'de')).toMatch(/\.$/u);
    expect(elementLabel('water', 'de')).toBe('Wasser');
    expect(modalityLabel('mutable', 'de')).toBe('Veränderlich');
    expect(formatLongitude(123.456, 'de')).toBe('3°27′ Löwe');
    for (const sign of SIGNS) expect(`${signDates(sign, 'de')} ${signEssence(sign, 'de')}`).not.toMatch(/[–—]/u);
  });

  it('hands every published locale to signs.ts unchanged', () => {
    for (const locale of ['en', 'es', 'pt', 'fr', 'it', 'ru'] as const) {
      for (const sign of SIGNS) {
        expect(signName(sign, locale)).toBe(published.signName(sign, locale));
        expect(signDates(sign, locale)).toBe(published.signDates(sign, locale));
        expect(signEssence(sign, locale)).toBe(published.signEssence(sign, locale));
      }
      expect(elementLabel('fire', locale)).toBe(published.elementLabel('fire', locale));
      expect(modalityLabel('fixed', locale)).toBe(published.modalityLabel('fixed', locale));
      expect(formatLongitude(200.5, locale)).toBe(published.formatLongitude(200.5, locale));
    }
  });
});
