import { describe, expect, it } from 'vitest';
import { capitalizeTr, compareTr, lowerTr, sortTr, upperTr } from './turkish-case';

describe('Turkish letter case', () => {
  it('keeps the dotted and dotless i apart when upper-casing', () => {
    expect(upperTr('terazi')).toBe('TERAZİ');
    expect(upperTr('balık')).toBe('BALIK');
    expect(upperTr('ışık iyi')).toBe('IŞIK İYİ');
    expect(upperTr('Güneş ve Ay')).toBe('GÜNEŞ VE AY');
  });

  it('keeps the dotted and dotless i apart when lower-casing', () => {
    expect(lowerTr('BALIK')).toBe('balık');
    expect(lowerTr('TERAZİ')).toBe('terazi');
    expect(lowerTr('İkizler')).toBe('ikizler');
    expect(lowerTr('IŞIK İYİ')).toBe('ışık iyi');
  });

  it('shows why the default casing is not used for Turkish', () => {
    expect('terazi'.toUpperCase()).toBe('TERAZI');
    expect('BALIK'.toLowerCase()).toBe('balik');
    expect('İkizler'.toLowerCase()).not.toBe('ikizler');
    expect('İkizler'.toLowerCase()).toContain('̇');
    expect(lowerTr('İkizler')).not.toContain('̇');
  });

  it('round-trips every sign name through both directions', () => {
    for (const sign of ['Koç', 'Boğa', 'İkizler', 'Yengeç', 'Aslan', 'Başak', 'Terazi', 'Akrep', 'Yay', 'Oğlak', 'Kova', 'Balık']) {
      expect(lowerTr(upperTr(sign))).toBe(lowerTr(sign));
      expect(upperTr(lowerTr(sign))).toBe(upperTr(sign));
    }
  });

  it('capitalizes only the first letter', () => {
    expect(capitalizeTr('ışık')).toBe('Işık');
    expect(capitalizeTr('izle')).toBe('İzle');
    expect(capitalizeTr('terazi burcu')).toBe('Terazi burcu');
    expect(capitalizeTr('')).toBe('');
  });

  it('sorts in Turkish order', () => {
    expect(sortTr(['Zeytin', 'Çorum', 'Cadde', 'Işık', 'İzmir', 'Şile', 'Sivas', 'Ödemiş', 'Orhan'])).toEqual(
      ['Cadde', 'Çorum', 'Işık', 'İzmir', 'Orhan', 'Ödemiş', 'Sivas', 'Şile', 'Zeytin'],
    );
    expect(compareTr('ılık', 'ilik')).toBeLessThan(0);
    expect(sortTr(['Koç', 'Kova', 'Boğa', 'Balık']).join(' ')).toBe('Balık Boğa Koç Kova');
  });
});
