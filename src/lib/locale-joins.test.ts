import { describe, expect, it } from 'vitest';
import { fixedDecimal, germanEnglishSeam, natalPointLabel, signGuideLinkLabel } from './locale-joins';

describe('locale joins (German hooks, COPY-DECK §10, ZOD-519)', () => {
  it('prints German decimals with a comma and every other locale as before', () => {
    expect(fixedDecimal('de', 1.25, 1)).toBe('1,3');
    expect(fixedDecimal('de', 0.04, 1)).toBe('0,0');
    expect(fixedDecimal('de', -0.04, 1)).toBe('0,0');
    expect(fixedDecimal('de', 12345.678, 2)).toBe('12345,68');
    expect(fixedDecimal('en', 1.25, 1)).toBe((1.25).toFixed(1));
    expect(fixedDecimal('es', 41.88, 2)).toBe('41.88');
  });

  it('joins the natal prefix with a hyphen in German', () => {
    expect(natalPointLabel('de', 'Moon')).toBe('Radix-Mond');
    expect(natalPointLabel('de', 'Sun')).toBe('Radix-Sonne');
    expect(natalPointLabel('de', 'North Node')).not.toMatch(/Radix (?!-)/u);
    expect(natalPointLabel('es', 'Moon')).not.toContain('-');
  });

  it('never prints "Lesen Widder" on a German sign guide link', () => {
    expect(signGuideLinkLabel('de', 'Widder')).toBe('Mehr über das Sternzeichen Widder');
    expect(signGuideLinkLabel('de', 'Krebs')).not.toMatch(/^Lesen /u);
  });

  it('marks English destinations only on German pages', () => {
    expect(germanEnglishSeam('de')).toEqual({ suffix: ' (auf Englisch)', title: 'Inhalt derzeit nur auf Englisch' });
    expect(germanEnglishSeam('es')).toBeUndefined();
    expect(germanEnglishSeam('en')).toBeUndefined();
  });
});
