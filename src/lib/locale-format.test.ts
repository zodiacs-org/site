import { describe, expect, it } from 'vitest';
import { dayOfMonth, labelColon, labelled, oneDecimal, sentenceStart, withFrenchFirstDay } from './locale-format';
import { formatDate } from './i18n/dates';
import { dailyReadingForLocale } from './i18n/daily-reading';
import { t } from './i18n';
import daily from '../data/daily.json';

describe('locale formats on the translated Today pages (ZOD-418)', () => {
  it('sets a narrow no-break space before a French colon, and none elsewhere', () => {
    expect(labelColon('fr')).toBe(' :');
    expect(labelled('fr', 'Maître', 'Jupiter')).toBe('Maître : Jupiter');
    for (const locale of ['en', 'es', 'pt', 'it'] as const) expect(labelColon(locale)).toBe(':');
    expect(labelled('it', 'Governatore', 'Giove')).toBe('Governatore: Giove');
  });

  it('writes a degree with the same digits and the locale decimal separator', () => {
    expect(oneDecimal('fr', 8.6)).toBe('8,6');
    expect(oneDecimal('it', 8.6)).toBe('8,6');
    expect(oneDecimal('pt', 8.6)).toBe('8,6');
    // Latin American Spanish (es-419, the site's Spanish) and English write a point.
    expect(oneDecimal('es', 8.6)).toBe('8.6');
    expect(oneDecimal('en', 8.6)).toBe('8.6');
    for (const value of [0, 0.05, 2.75, 11.349, 29.96]) {
      expect(oneDecimal('fr', value)).toBe(value.toFixed(1).replace('.', ','));
    }
  });

  it('prints the receipts of a localized reading with that decimal separator', () => {
    const sign = 'aries';
    for (const [locale, pattern] of [['fr', /\d,\d°/u], ['it', /\d,\d°/u], ['pt', /\d,\d°/u], ['es', /\d\.\d°/u]] as const) {
      const receipts = dailyReadingForLocale(sign, daily as never, locale).lines.map((line) => line.receipt).filter((receipt) => /°/u.test(receipt) && !/ 0° /u.test(receipt));
      expect(receipts.length, locale).toBeGreaterThan(0);
      for (const receipt of receipts) expect(receipt, `${locale}: ${receipt}`).toMatch(pattern);
    }
  });

  it('writes the first of the month as "1er" in French only', () => {
    const first = '2027-04-01T12:00:00Z';
    expect(withFrenchFirstDay('fr', formatDate('fr', first, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }))).toBe('1er avr. 2027');
    expect(withFrenchFirstDay('fr', formatDate('fr', first, { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }))).toBe('jeudi 1er avril');
    expect(withFrenchFirstDay('fr', 'du 10 janv. 2027 au 1 avr. 2027')).toBe('du 10 janv. 2027 au 1er avr. 2027');
    expect(withFrenchFirstDay('fr', '11 avril')).toBe('11 avril');
    expect(withFrenchFirstDay('fr', '21 avril')).toBe('21 avril');
    expect(withFrenchFirstDay('it', '1 aprile')).toBe('1 aprile');
    expect(dayOfMonth('fr', 1)).toBe('1er');
    expect(dayOfMonth('fr', 21)).toBe('21');
    expect(dayOfMonth('it', 1)).toBe('1');
  });

  it('prints the edition date in prose in the long form, not as an ISO date', () => {
    const long = (locale: 'fr' | 'it') => withFrenchFirstDay(locale, formatDate(locale, '2026-12-03T12:00:00Z', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }));
    expect(long('fr')).toBe('3 décembre 2026');
    expect(long('it')).toBe('3 dicembre 2026');
    expect(withFrenchFirstDay('fr', formatDate('fr', '2026-12-01T12:00:00Z', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }))).toBe('1er décembre 2026');
  });

  it('starts the solar-house note with a capital letter', () => {
    expect(sentenceStart('fr', t('fr', 'todaySolarNote'))).toMatch(/^Lu à partir des/u);
    expect(sentenceStart('it', t('it', 'todaySolarNote'))).toMatch(/^Letto dalle/u);
    expect(sentenceStart('es', t('es', 'todaySolarNote'))).toBe(t('es', 'todaySolarNote'));
  });

  it('gives the Italian ticker a full clock time', () => {
    expect(t('it', 'skyAsOf')).toBe('{date} · 12:00 UTC');
  });
});
