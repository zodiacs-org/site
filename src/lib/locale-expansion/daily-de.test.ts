import { describe, expect, it } from 'vitest';
import dailyData from '../../data/daily.json';
import type { Daily, DailyEvent, DailyReading } from '../daily';
import { datedEditionTextIn, datedEditionTitleIn, editionDateLabel } from '../edition-freshness';
import { dailyReadingForLocale } from '../i18n/daily-reading';
import { SIGNS } from '../signs';
import { copyProblems } from './copy-rules';
import { dailyReadingDe } from './daily-de';
import { dailyReadingFor } from './daily-reading';
import { de as deDaily } from './daily-copy/de';
import { signLabelDe } from './de-terms';
import { TODAY } from '../../components/localized/today-copy';

const daily = dailyData as Daily;
const PLANETS = ['Sun', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto'];

/** One edition per event kind and variant, so every template the pages can print is rendered. */
function editions(): Daily[] {
  const at = `${daily.date}T09:41:00.000Z`;
  const events: DailyEvent[] = [
    ...PLANETS.flatMap((planet) => SIGNS.map((sign) => ({ kind: 'ingress' as const, at, planet, sign: sign.slug }))),
    ...['new', 'full'].flatMap((type) => SIGNS.map((sign) => ({ kind: 'lunation' as const, at, type, sign: sign.slug, degree: 12.34 }))),
    ...['retrograde', 'direct'].flatMap((type) => PLANETS.filter((planet) => planet !== 'Sun')
      .map((planet) => ({ kind: 'station' as const, at, planet, type, sign: 'scorpio', degree: 7.96 }))),
    ...['conjunction', 'sextile', 'square', 'trine', 'opposition'].flatMap((type) => [
      { kind: 'aspect' as const, at, a: 'Sun', b: 'Moon', type, orb: 0 as const },
      { kind: 'aspect' as const, at, a: 'Venus', b: 'Mars', type, orb: 0 as const },
    ]),
  ];
  return [daily, ...events.map((event) => ({ ...daily, events: [event] }))];
}

const shape = (reading: DailyReading) => reading.lines.map(({ house, body, hue, templateId, scope, evidenceRefs }) => ({
  house: house ?? null, body: body ?? null, hue: hue ?? null, templateId, scope: scope ?? null, evidenceRefs: evidenceRefs ?? null,
}));

describe('German daily readings (held)', () => {
  it('are the ones the daily pages render', () => {
    for (const sign of SIGNS) expect(dailyReadingFor(sign.slug, daily, 'de')).toEqual(dailyReadingDe(sign.slug, daily));
  });

  it('keep the selection and receipts of every other locale', () => {
    for (const edition of editions()) {
      for (const sign of SIGNS) {
        expect(shape(dailyReadingDe(sign.slug, edition))).toEqual(shape(dailyReadingForLocale(sign.slug, edition, 'es')));
      }
    }
  });

  it('pass the copy rules, write a decimal comma and "Uhr", and date every "heute"', () => {
    const seen = new Set<string>();
    for (const edition of editions()) {
      for (const sign of SIGNS) {
        const reading = dailyReadingDe(sign.slug, edition);
        expect(reading.headline).toBe(reading.lines[0]?.text ?? 'Ein ruhiger Himmel heute.');
        for (const line of reading.lines) {
          expect(line.receipt).not.toMatch(/\d\.\d/u);
          // The Sun and the Moon take their article in a sentence: "Die Sonne", "Der Mond".
          expect(line.text, line.text).not.toMatch(/(?:^|[.:] )(?:Sonne|Mond) /u);
          // A house is an ordinal word in a sentence: a figure and a full stop would read as its end.
          expect(line.text, line.text).not.toMatch(/\d\. Haus/u);
          expect(line.text, line.text).not.toMatch(/!/u);
          for (const text of [line.text, line.receipt ?? '']) {
            if (seen.has(text)) continue;
            seen.add(text);
            expect(copyProblems('de', text), text).toEqual([]);
            // A clock time is followed by "Uhr", and a degree sign follows its figure without a space.
            expect(text, text).not.toMatch(/\d{2}:\d{2}(?! Uhr)/u);
            expect(text, text).not.toMatch(/\d °/u);
            const dated = datedEditionTextIn('de', text, edition.date);
            expect(dated, text).not.toMatch(/heut/iu);
            expect(copyProblems('de', dated), dated).toEqual([]);
          }
        }
      }
    }
    expect(seen.size).toBeGreaterThan(200);
  });

  it('names a station and an ingress with the glossary’s words', () => {
    const at = `${daily.date}T09:41:00.000Z`;
    const one = (event: DailyEvent): Daily => ({ ...daily, events: [event] });
    const station = (type: string) => one({ kind: 'station', at, planet: 'Venus', type, sign: 'scorpio', degree: 7.96 });
    expect(dailyReadingDe('aries', station('retrograde')).headline).toMatch(/^Venus wird in deinem achten Haus rückläufig: /u);
    expect(dailyReadingDe('aries', station('direct')).headline).toMatch(/^Venus wird in deinem achten Haus wieder direktläufig: /u);
    expect(dailyReadingDe('aries', station('retrograde')).lines[0].receipt)
      .toBe('Venus: Stillstand, wird rückläufig, 8,0° Skorpion · 09:41 Uhr UTC');
    const ingress = dailyReadingDe('aries', one({ kind: 'ingress', at, planet: 'Sun', sign: 'gemini' }));
    expect(ingress.headline).toMatch(/^Die Sonne wechselt heute in dein drittes Haus /u);
    expect(ingress.lines[0].receipt).toBe('Sonne → 0° Zwillinge · 09:41 Uhr UTC');
    const full = dailyReadingDe('aries', one({ kind: 'lunation', at, type: 'full', sign: 'libra', degree: 12.34 }));
    expect(full.headline).toMatch(/^Der Vollmond in deinem siebten Haus bringt etwas zum Abschluss: /u);
    expect(full.lines[0].receipt).toBe('Vollmond 12,3° Waage · 09:41 Uhr UTC');
    const aspect = dailyReadingDe('aries', one({ kind: 'aspect', at, a: 'Sun', b: 'Moon', type: 'square', orb: 0 }));
    expect(aspect.headline).toMatch(/^Die Sonne steht im Quadrat zum Mond: Der Aspekt wird heute exakt\./u);
    expect(aspect.lines[0].receipt).toBe('Sonne Quadrat Mond · exakt um 09:41 Uhr UTC');
  });
});

describe('German daily page copy (held)', () => {
  const date = editionDateLabel(daily.date, 'de');

  it('says "Sternzeichen" with Krebs, Jungfrau and Waage in every title, heading and description', () => {
    for (const sign of SIGNS) {
      const name = signLabelDe(sign);
      const c = deDaily.horoscope;
      const texts = [c.title(name, date), c.description(name, date, c.notes(4)), c.h1(name), c.faqTitle(name), ...c.faq(name).flatMap(({ q, a }) => [q, a])];
      for (const text of texts) {
        expect(copyProblems('de', text), text).toEqual([]);
        // The three everyday words never stand bare.
        expect(text, text).not.toMatch(/(?<!Sternzeichen |Sternzeichens )\b(?:Krebs|Jungfrau|Waage)\b/u);
        expect(text, text).not.toMatch(/!/u);
      }
      expect(c.title(name, date)).toContain(`Horoskop ${name} heute`);
    }
    expect(deDaily.horoscope.h1('Sternzeichen Krebs')).toBe('Sternzeichen Krebs heute');
    expect(deDaily.horoscope.h1('Löwe')).toBe('Löwe heute');
  });

  it('opens the day’s sentence with the day and puts the verb second', () => {
    const c = deDaily.today;
    expect(c.dayFirst).toBe(true);
    const at = `${daily.date}T09:41:00.000Z`;
    expect(c.dayEvent({ kind: 'ingress', at, planet: 'Mars', sign: 'taurus' })).toBe('wechselt Mars in den Stier');
    expect(c.dayEvent({ kind: 'ingress', at, planet: 'Sun', sign: 'cancer' })).toBe('wechselt die Sonne ins Sternzeichen Krebs');
    expect(c.dayEvent({ kind: 'lunation', at, type: 'full', sign: 'gemini', degree: 2.3 })).toBe('ist Vollmond in den Zwillingen');
    expect(c.dayEvent({ kind: 'station', at, planet: 'Mercury', type: 'retrograde', sign: 'leo', degree: 3 })).toBe('wird Merkur rückläufig');
    expect(c.rxNone).toEqual(['Kein Planet ist ', TODAY, ' rückläufig.']);
  });

  it('dates the page’s own words once the edition is no longer current', () => {
    const c = deDaily;
    expect(datedEditionTextIn('de', c.today.h1, daily.date)).toBe(`Der Himmel am ${date}`);
    expect(datedEditionTextIn('de', c.horoscope.h1('Sternzeichen Krebs'), daily.date)).toBe(`Sternzeichen Krebs, ${date}`);
    expect(datedEditionTextIn('de', c.horoscope.h1('Löwe'), daily.date)).toBe(`Löwe, ${date}`);
    expect(datedEditionTextIn('de', c.hub.read, daily.date)).toBe(`Ausgabe vom ${date} lesen →`);
    expect(datedEditionTextIn('de', 'Der Mond zieht heute durch dein drittes Haus.', daily.date)).toBe(`Der Mond zieht am ${date} durch dein drittes Haus.`);
    expect(datedEditionTextIn('de', 'Heute wechselt Mars in den Stier.', daily.date)).toBe(`Am ${date} wechselt Mars in den Stier.`);
    expect(datedEditionTitleIn('de', c.horoscope.title('Widder', date))).toBe(`Horoskop Widder vom ${date} | Zodiacs.org`);
    expect(datedEditionTitleIn('de', c.today.title(date))).toBe(`Der Himmel vom ${date} | Zodiacs.org`);
    expect(datedEditionTitleIn('de', c.hub.title(date))).toBe(`Horoskope vom ${date} | Zodiacs.org`);
  });
});
