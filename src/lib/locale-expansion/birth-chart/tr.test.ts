import { describe, expect, it } from 'vitest';
import { copyProblems } from '../copy-rules';
import { TURKISH_CONSUMER_RULES } from '../turkish-rules.mjs';
import { lowerTr } from '../turkish-format';
import { SAMPLE_HOURS_AFTER_FULL_MOON, SAMPLE_PLACEMENTS, SAMPLE_RISING } from '../../sample-chart';
import { TURKISH_BIRTH_CHART_COPY as c, TURKISH_BIRTH_CHART_FAQ, turkishBirthChartStrings } from './tr';

const sun = SAMPLE_PLACEMENTS.find((p) => p.body === 'Sun')!;
const moon = SAMPLE_PLACEMENTS.find((p) => p.body === 'Moon')!;
const sample = {
  sunHouse: sun.house,
  moonSlug: moon.sign.slug,
  moonHouse: moon.house,
  risingSlug: SAMPLE_RISING.sign.slug,
  hoursAfterFullMoon: SAMPLE_HOURS_AFTER_FULL_MOON,
};
const strings = turkishBirthChartStrings(sample);

describe('the held Turkish birth chart page copy', () => {
  it('describes the sample chart it is printed beside', () => {
    // The sun, moon and rising texts were written for this sample; a new sample needs new sentences.
    expect([sun.sign.slug, sun.house, moon.sign.slug, moon.house, SAMPLE_RISING.sign.slug]).toEqual(['libra', 10, 'aries', 4, 'capricorn']);
    expect(c.sunText(sun.house)).toContain('onuncu evde');
    expect(c.moonText(moon.sign.slug, moon.house)).toContain("Ay Koç'ta ve dördüncü evde");
    expect(c.risingText(SAMPLE_RISING.sign.slug)).toContain('Yükseleni Oğlak');
  });

  it('passes the Turkish copy rules: no dash, banned word, English leftover, template leak or bad spacing', () => {
    expect(strings.length).toBeGreaterThan(60);
    expect(strings.flatMap((text) => copyProblems('tr', text).map((problem) => `${problem}: ${text}`))).toEqual([]);
  });

  it('carries none of the wing vocabulary the boundary scanner refuses in Turkish', () => {
    for (const [rule, pattern] of TURKISH_CONSUMER_RULES as unknown as ReadonlyArray<readonly [string, RegExp]>) {
      expect(strings.filter((text) => pattern.test(text)), rule).toEqual([]);
    }
  });

  it('speaks to one reader as "sen", never "siz", and never calls astrology fortune-telling', () => {
    const words = strings.flatMap((text) => lowerTr(text).split(/[^\p{L}']+/u));
    for (const formal of ['siz', 'sizin', 'size', 'sizi', 'haritanız', 'doğum haritanızı']) expect(words, formal).not.toContain(formal);
    expect(words.filter((word) => /^fal(?:ı|a|da|cı)?$/u.test(word))).toEqual([]);
    expect(strings.filter((text) => text.includes('!'))).toEqual([]);
  });

  it('keeps headings in sentence case and every Turkish letter written out', () => {
    for (const heading of [c.heading, c.whatTitle, c.ntTitle, c.trustTitle, c.faqHeading, c.closeTitle, c.positions]) {
      // After the first word, only the celestial bodies and the glossary's house system keep capitals.
      const later = heading.split(/(?<=[.?:])\s+/u)
        .flatMap((sentence) => sentence.split(/\s+/u).slice(1))
        .filter((word) => /^\p{Lu}/u.test(word));
      expect(later.filter((word) => !/^(?:Güneş|Ay|Tüm|Burç)/u.test(word)), heading).toEqual([]);
      expect(heading, heading).not.toMatch(/(?:Dogum|Gunes|Yukselen|Haritani)/u);
    }
    expect(c.heading).toBe('Doğum haritanı ücretsiz çıkar.');
  });

  it('says "Tüm Burç evleri" as the glossary does, and names the English form honestly', () => {
    expect(strings.join(' ')).toContain('Tüm Burç evleri');
    expect(c.formSeam).toBe('Hesaplama formu şimdilik yalnızca İngilizce.');
    expect(strings.filter((text) => /yakında|gelecek|eklenecek/iu.test(text))).toEqual([]);
  });

  it('gives each question an answer and keeps the houses question addressable', () => {
    expect(TURKISH_BIRTH_CHART_FAQ.every(({ q, a }) => q.endsWith('?') && a.length > 40)).toBe(true);
    expect(TURKISH_BIRTH_CHART_FAQ.find((item) => item.id === 'houses')?.q).toBe('Tüm Burç evleri mi, Placidus mu?');
  });
});
