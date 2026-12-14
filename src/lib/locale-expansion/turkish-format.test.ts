import { describe, expect, it } from 'vitest';
import glossary from '../../../docs/i18n/staging/tr/glossary.json';
import { SIGN_SLUGS as SIGN_SLUG_LIST } from '../signs';
import {
  TURKISH_ASPECTS,
  type TurkishSignSlug,
  TURKISH_BODIES,
  TURKISH_SIGNS,
  aspectNameTr,
  assertNoDashTr,
  bodyInSignTr,
  bodyNameTr,
  capitalizeTr,
  compareTr,
  formatCoordinatesTr,
  formatDateRangeTr,
  formatDateTr,
  formatDayMonthTr,
  formatDegreesTr,
  formatFullDateTr,
  formatListTr,
  formatNumberTr,
  formatPercentTr,
  formatSignDegreeTr,
  formatTableDateTr,
  formatTimeTr,
  houseOrdinalTr,
  houseShortTr,
  lowerTr,
  readingConfidenceTextTr,
  signBurcuTr,
  signGuideLinkTr,
  signInTr,
  signNameTr,
  sortTr,
  upperTr,
} from './turkish-format';
import { readingConfidence, readingConfidenceText } from '../../ai-tools/reading-confidence';

const SIGN_SLUGS = SIGN_SLUG_LIST as readonly TurkishSignSlug[];
const DASH = /[\u2012-\u2015\u2212]/u;
const COMBINING_DOT = '̇';

describe('Turkish casing (dotted İ/i and dotless I/ı)', () => {
  it('upper-cases dotted i to İ and dotless ı to I', () => {
    expect(upperTr('i')).toBe('İ');
    expect(upperTr('ı')).toBe('I');
    expect(upperTr('terazi')).toBe('TERAZİ');
    expect(upperTr('balık')).toBe('BALIK');
    expect(upperTr('ikizler')).toBe('İKİZLER');
    expect(upperTr('yükselen burç')).toBe('YÜKSELEN BURÇ');
    expect(upperTr('doğum haritası')).toBe('DOĞUM HARİTASI');
  });

  it('lower-cases İ to i and I to ı, with no stray combining dot', () => {
    expect(lowerTr('İ')).toBe('i');
    expect(lowerTr('I')).toBe('ı');
    expect(lowerTr('İKİZLER')).toBe('ikizler');
    expect(lowerTr('BALIK')).toBe('balık');
    expect(lowerTr('İkizler')).toBe('ikizler');
    expect(lowerTr('İkizler')).not.toContain(COMBINING_DOT);
    expect(lowerTr('DOĞUM HARİTASI')).toBe('doğum haritası');
  });

  it('fixes exactly what the default casing breaks', () => {
    // The default, English casing: each of these is the bug the helpers exist for.
    expect('terazi'.toUpperCase()).toBe('TERAZI');
    expect('BALIK'.toLowerCase()).toBe('balik');
    expect('İkizler'.toLowerCase()).toBe(`i${COMBINING_DOT}kizler`);
    expect(upperTr('terazi')).not.toBe('terazi'.toUpperCase());
    expect(lowerTr('BALIK')).not.toBe('BALIK'.toLowerCase());
    expect(lowerTr('İkizler')).not.toBe('İkizler'.toLowerCase());
  });

  it('round-trips every sign name, planet name and aspect through upper and lower case', () => {
    const words = [
      ...SIGN_SLUGS.map((slug) => signNameTr(slug)),
      ...Object.values(TURKISH_BODIES),
      ...Object.values(TURKISH_ASPECTS),
    ];
    for (const word of words) {
      const lower = lowerTr(word);
      expect(lowerTr(upperTr(word)), word).toBe(lower);
      // Every name starts with a capital, so capitalizing its lower case restores that first letter exactly.
      expect(capitalizeTr(lower)[0], word).toBe(word[0]);
      expect(lower, word).not.toContain(COMBINING_DOT);
      expect(upperTr(word), word).toBe(upperTr(lower));
    }
  });

  it('capitalizes the first letter only, by Turkish rules', () => {
    expect(capitalizeTr('ikizler')).toBe('İkizler');
    expect(capitalizeTr('ışık')).toBe('Işık');
    expect(capitalizeTr('izle')).toBe('İzle');
    expect(capitalizeTr('şimdi')).toBe('Şimdi');
    expect(capitalizeTr('')).toBe('');
    expect(capitalizeTr('İkizler')).toBe('İkizler');
  });

  it('upper-cases every sign name to the form a Turkish reader writes', () => {
    expect(SIGN_SLUGS.map((slug) => upperTr(signNameTr(slug)))).toEqual([
      'KOÇ', 'BOĞA', 'İKİZLER', 'YENGEÇ', 'ASLAN', 'BAŞAK', 'TERAZİ', 'AKREP', 'YAY', 'OĞLAK', 'KOVA', 'BALIK',
    ]);
  });

  it('sorts in Turkish order: ı before i, and ç, ğ, ö, ş, ü after their base letters', () => {
    expect(compareTr('ı', 'i')).toBeLessThan(0);
    expect(sortTr(['ilk', 'ışık', 'iz', 'ılık'])).toEqual(['ılık', 'ışık', 'ilk', 'iz']);
    expect(sortTr(['cam', 'çay', 'dal'])).toEqual(['cam', 'çay', 'dal']);
    expect(sortTr(['sel', 'şal', 'tel'])).toEqual(['sel', 'şal', 'tel']);
    expect(sortTr(['ot', 'öykü', 'pul'])).toEqual(['ot', 'öykü', 'pul']);
    expect(sortTr(['un', 'üzüm', 'var'])).toEqual(['un', 'üzüm', 'var']);
    expect(sortTr(['gaz', 'ğ', 'hal'])).toEqual(['gaz', 'ğ', 'hal']);
    expect(sortTr(SIGN_SLUGS.map((slug) => signNameTr(slug)))).toEqual([
      'Akrep', 'Aslan', 'Balık', 'Başak', 'Boğa', 'İkizler', 'Koç', 'Kova', 'Oğlak', 'Terazi', 'Yay', 'Yengeç',
    ]);
  });

  it('shows why a Turkish pattern spells [ıI] and [iİ] instead of relying on /iu', () => {
    // Unicode simple case folding does not pair I with ı or İ with i.
    expect(/yatırım/iu.test('YATIRIM')).toBe(false);
    expect(/piyasa/iu.test('PİYASA')).toBe(false);
    expect(/yat[ıI]r[ıI]m/iu.test('YATIRIM')).toBe(true);
    expect(/p[iİ]yasa/iu.test('PİYASA')).toBe(true);
    // Lower-casing with the Turkish helper first is the other safe route.
    expect(/yatırım/u.test(lowerTr('YATIRIM'))).toBe(true);
    expect(/piyasa/u.test(lowerTr('PİYASA'))).toBe(true);
  });
});

describe('Turkish dates and times', () => {
  const sample = new Date('1995-10-08T19:00:00Z');
  const chicago = { timeZone: 'America/Chicago' };

  it('writes long, full, day-month and table dates from Intl tr-TR', () => {
    expect(formatDateTr(sample, chicago)).toBe('8 Ekim 1995');
    expect(formatFullDateTr(sample, chicago)).toBe('8 Ekim 1995 Pazar');
    expect(formatDayMonthTr(sample, chicago)).toBe('8 Ekim');
    expect(formatTableDateTr(sample, chicago)).toBe('08.10.1995');
  });

  it('reads the wall date in the zone it is given, UTC by default', () => {
    const lateUtc = new Date('2026-12-14T23:30:00Z');
    expect(formatDateTr(lateUtc)).toBe('14 Aralık 2026');
    expect(formatDateTr(lateUtc, { timeZone: 'Europe/Istanbul' })).toBe('15 Aralık 2026');
    expect(formatFullDateTr(new Date('2026-12-14T12:00:00Z'))).toBe('14 Aralık 2026 Pazartesi');
  });

  it('uses a 24-hour clock with two-digit hours', () => {
    expect(formatTimeTr(sample, chicago)).toBe('14:00');
    expect(formatTimeTr(new Date('2026-01-01T09:05:00Z'))).toBe('09:05');
    expect(formatTimeTr(new Date('2026-01-01T00:00:00Z'))).toBe('00:00');
    expect(formatTimeTr(new Date('2026-01-01T23:59:00Z'))).not.toMatch(/AM|PM|ÖÖ|ÖS/u);
  });

  it('writes ranges in words, never through formatRange and its en dash', () => {
    const start = new Date('2026-03-21T12:00:00Z');
    const end = new Date('2026-04-19T12:00:00Z');
    expect(formatDateRangeTr(start, end)).toBe('21 Mart ile 19 Nisan arası');
    // What the rule protects against: Intl puts an en dash between thin spaces.
    expect(new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'long' }).formatRange(start, end)).toMatch(DASH);
  });

  it('names every month and weekday in Turkish', () => {
    const months = Array.from({ length: 12 }, (_, month) => formatDateTr(new Date(Date.UTC(2026, month, 15))).split(' ')[1]);
    expect(months).toEqual(['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık']);
    const days = Array.from({ length: 7 }, (_, day) => formatFullDateTr(new Date(Date.UTC(2026, 11, 14 + day))).split(' ').at(-1));
    expect(days).toEqual(['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar']);
  });
});

describe('Turkish numbers, degrees and percentages', () => {
  it('uses a decimal comma and a thousands full stop', () => {
    expect(formatNumberTr(1.25, 1)).toBe('1,3');
    expect(formatNumberTr(0.4, 1)).toBe('0,4');
    expect(formatNumberTr(1234)).toBe('1.234');
    expect(formatNumberTr(1234.5, 1)).toBe('1.234,5');
    expect(() => formatNumberTr(Number.NaN)).toThrow();
  });

  it('writes orbs with no space before the degree sign', () => {
    expect(formatDegreesTr(1.2)).toBe('1,2°');
    expect(formatDegreesTr(0.04)).toBe('0,0°');
    expect(formatDegreesTr(3, 0)).toBe('3°');
    expect(formatDegreesTr(1.2)).not.toBe(`${(1.2).toFixed(1)}°`);
  });

  it('writes a position within its sign as degrees and minutes, truncated', () => {
    expect(formatSignDegreeTr(195.0236)).toBe('15° 01′');
    expect(formatSignDegreeTr(0)).toBe('0° 00′');
    expect(formatSignDegreeTr(29.9999)).toBe('29° 59′');
    expect(formatSignDegreeTr(359.5)).toBe('29° 30′');
    expect(formatSignDegreeTr(-0.5)).toBe('29° 30′');
    expect(formatSignDegreeTr(45.999999)).toBe('15° 59′');
  });

  it('writes coordinates with Turkish compass letters', () => {
    expect(formatCoordinatesTr(41.8781, -87.6298)).toBe('41,88° K, 87,63° B');
    expect(formatCoordinatesTr(-33.8688, 151.2093)).toBe('33,87° G, 151,21° D');
  });

  it('puts the percent sign before the number with no space', () => {
    expect(formatPercentTr(72)).toBe('%72');
    expect(formatPercentTr(0)).toBe('%0');
    expect(formatPercentTr(100)).toBe('%100');
    expect(formatPercentTr(55)).not.toMatch(/\s/u);
    expect(() => formatPercentTr(Number.POSITIVE_INFINITY)).toThrow();
  });

  it('writes the reading confidence label as "Yorum netliği %NN" for every value the rule gives', () => {
    for (const detail of ['sign', 'date', 'timed-place'] as const) {
      for (const tight of [false, true]) {
        const value = readingConfidence(detail, tight);
        expect(readingConfidenceTextTr(value)).toBe(`Yorum netliği %${value}`);
        // The English label stays as it is: the Turkish one moves the sign, not the number.
        expect(readingConfidenceText(value)).toBe(`Reading confidence ${value}%`);
      }
    }
    expect(glossary.terms['Reading confidence NN%']).toBe('Yorum netliği %NN');
    expect(() => readingConfidenceTextTr(70.5)).toThrow();
    expect(() => readingConfidenceTextTr(101)).toThrow();
  });

  it('joins lists with "ve" and no comma before it', () => {
    expect(formatListTr(['Ayşe', 'Mehmet', 'Zeynep'])).toBe('Ayşe, Mehmet ve Zeynep');
    expect(formatListTr(['Güneş', 'Ay'])).toBe('Güneş ve Ay');
  });
});

describe('Turkish houses, signs, planets and aspects', () => {
  it('writes house ordinals as the glossary does', () => {
    for (let house = 1; house <= 12; house += 1) {
      const entry = (glossary.houses as Record<string, { ordinal: string; short: string }>)[String(house)];
      expect(houseShortTr(house)).toBe(entry.short);
      expect(houseOrdinalTr(house)).toBe(entry.ordinal);
    }
    expect(() => houseShortTr(0)).toThrow();
    expect(() => houseOrdinalTr(13)).toThrow();
  });

  it('holds every sign and its cases to the glossary', () => {
    for (const slug of SIGN_SLUGS) {
      const entry = (glossary.signs as Record<string, { target: string; cases: Record<string, string> }>)[slug];
      const forms = TURKISH_SIGNS[slug];
      expect(forms.name, slug).toBe(entry.target);
      expect(forms.locative, slug).toBe(entry.cases.locative);
      expect(forms.dative, slug).toBe(entry.cases.dative);
      expect(forms.genitive, slug).toBe(entry.cases.genitive);
      expect(forms.burcu, slug).toBe(entry.cases.possessiveCompound);
      expect(forms.inBurcu, slug).toBe(entry.cases.inSignWithBurc);
    }
    expect(Object.keys(TURKISH_SIGNS)).toEqual([...SIGN_SLUGS]);
  });

  it('follows vowel harmony and the voiceless consonants in the locative', () => {
    // Fıstıkçı Şahap: after f, s, t, k, ç, ş, h, p the ending is -ta or -te.
    for (const slug of SIGN_SLUGS) {
      const { name, locative } = TURKISH_SIGNS[slug];
      const last = lowerTr(name).at(-1)!;
      const vowel = [...lowerTr(name)].reverse().find((letter) => 'aeıioöuü'.includes(letter))!;
      const consonant = 'fstkçşhp'.includes(last) ? 't' : 'd';
      const harmony = 'aıou'.includes(vowel) ? 'a' : 'e';
      expect(locative, slug).toBe(`${name}'${consonant}${harmony}`);
    }
  });

  it('writes a body in a sign and the sign-guide link in Turkish word order', () => {
    expect(bodyInSignTr('Mars', 'aries')).toBe("Mars Koç'ta");
    expect(bodyInSignTr('Moon', 'cancer')).toBe("Ay Yengeç'te");
    expect(bodyInSignTr('Venus', 'gemini')).toBe("Venüs İkizler'de");
    expect(signInTr('pisces')).toBe("Balık'ta");
    expect(signBurcuTr('libra')).toBe('Terazi burcu');
    expect(signGuideLinkTr('aries')).toBe('Koç burcunu oku');
    expect(signGuideLinkTr('pisces')).toBe('Balık burcunu oku');
    expect(() => signNameTr('ophiuchus')).toThrow();
  });

  it('names the planets and aspects as the glossary does', () => {
    for (const [body, name] of Object.entries(glossary.planets)) expect(bodyNameTr(body)).toBe(name);
    for (const [type, name] of Object.entries(glossary.aspects)) expect(aspectNameTr(type)).toBe(name);
    expect(bodyNameTr('Pluto')).toBe('Plüton');
    expect(() => bodyNameTr('Chiron')).toThrow();
    expect(() => aspectNameTr('quincunx')).toThrow();
  });
});

describe('Turkish output carries no dashes', () => {
  it('refuses a dash wherever one slips in', () => {
    expect(() => assertNoDashTr('21 Mart \u2013 19 Nisan')).toThrow();
    expect(() => assertNoDashTr('Güneş \u2014 Ay')).toThrow();
    expect(assertNoDashTr('21 Mart ile 19 Nisan arası')).toBe('21 Mart ile 19 Nisan arası');
  });

  it('prints no dash in any formatter output across a year of dates and every value', () => {
    const outputs: string[] = [];
    for (let day = 0; day < 366; day += 1) {
      const date = new Date(Date.UTC(2028, 0, 1 + day, 12));
      outputs.push(formatDateTr(date), formatFullDateTr(date), formatTableDateTr(date), formatTimeTr(date));
      outputs.push(formatDateRangeTr(date, new Date(date.getTime() + 29 * 86_400_000)));
    }
    for (let value = 0; value <= 100; value += 1) outputs.push(formatPercentTr(value), readingConfidenceTextTr(value));
    for (let lon = 0; lon < 360; lon += 7.3) outputs.push(formatSignDegreeTr(lon), formatDegreesTr(lon));
    for (const slug of SIGN_SLUGS) outputs.push(...Object.values(TURKISH_SIGNS[slug]), signGuideLinkTr(slug));
    for (let house = 1; house <= 12; house += 1) outputs.push(houseShortTr(house), houseOrdinalTr(house));
    outputs.push(...Object.values(TURKISH_BODIES), ...Object.values(TURKISH_ASPECTS), formatCoordinatesTr(41.88, -87.63));
    expect(outputs.filter((text) => DASH.test(text))).toEqual([]);
  });
});
