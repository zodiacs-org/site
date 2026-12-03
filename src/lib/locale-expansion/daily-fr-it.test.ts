import { describe, expect, it } from 'vitest';
import dailyData from '../../data/daily.json';
import type { Daily, DailyEvent, DailyReading } from '../daily';
import { datedEditionTextIn } from '../edition-freshness';
import { dailyReadingForLocale } from '../i18n/daily-reading';
import { SIGNS } from '../signs';
import { copyProblems } from './copy-rules';
import { dailyReadingFr, dailyReadingIt } from './daily-fr-it';
import { dailyReadingFor } from './daily-reading';
import { fr as frDaily } from './daily-copy/fr';
import { TODAY } from '../../components/localized/today-copy';

const daily = dailyData as Daily;
const PLANETS = ['Sun', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto'];
const READERS = { fr: dailyReadingFr, it: dailyReadingIt } as const;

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

describe('French and Italian daily readings', () => {
  it('leave the live Spanish and Portuguese readings to the shared module, unchanged', () => {
    for (const edition of editions()) {
      for (const sign of SIGNS) {
        for (const locale of ['es', 'pt'] as const) {
          expect(dailyReadingFor(sign.slug, edition, locale)).toEqual(dailyReadingForLocale(sign.slug, edition, locale));
        }
      }
    }
  });

  it('are the ones the daily pages render', () => {
    for (const sign of SIGNS) {
      expect(dailyReadingFor(sign.slug, daily, 'fr')).toEqual(dailyReadingFr(sign.slug, daily));
      expect(dailyReadingFor(sign.slug, daily, 'it')).toEqual(dailyReadingIt(sign.slug, daily));
    }
  });

  for (const [locale, read] of Object.entries(READERS) as Array<[keyof typeof READERS, typeof dailyReadingFr]>) {
    it(`${locale} keeps the selection and receipts of every other locale`, () => {
      for (const edition of editions()) {
        for (const sign of SIGNS) {
          expect(shape(read(sign.slug, edition))).toEqual(shape(dailyReadingForLocale(sign.slug, edition, 'es')));
        }
      }
    });

    it(`${locale} passes the copy rules, writes a decimal comma and dates every relative day`, () => {
      const seen = new Set<string>();
      for (const edition of editions()) {
        for (const sign of SIGNS) {
          const reading = read(sign.slug, edition);
          for (const line of reading.lines) {
            expect(line.receipt).not.toMatch(/\d\.\d/u);
            // The Sun and the Moon take their article in a sentence: "le Soleil", "la Luna".
            expect(line.text, line.text).not.toMatch(/(?:^|[.:] )(?:Soleil|Lune|Sole|Luna) /u);
            for (const text of [line.text, line.receipt ?? '']) {
              if (seen.has(text)) continue;
              seen.add(text);
              expect(copyProblems(locale, text), text).toEqual([]);
              if (locale === 'fr') expect(text, text).not.toMatch(/ [:;?!]/u);
              const dated = datedEditionTextIn(locale, text, edition.date);
              expect(dated, text).not.toMatch(locale === 'fr' ? /aujourd’hui/u : /\boggi\b/u);
            }
          }
        }
      }
      expect(seen.size).toBeGreaterThan(200);
    });
  }

  it('gives the French page copy a narrow no-break space before a colon or question mark', () => {
    expect(frDaily.horoscope.faqTitle('Bélier')).toBe('Horoscope quotidien du Bélier : questions');
    expect(frDaily.horoscope.faq('Bélier')[0].q).toBe('Que couvre la lecture quotidienne du Bélier ?');
    expect(frDaily.today.rxNone).toEqual(['Aucune planète n’est rétrograde ', TODAY, '.']);
  });

  it('agrees with Vénus and Venere at a station', () => {
    const station = (type: string): Daily => ({ ...daily, events: [{ kind: 'station', at: `${daily.date}T09:41:00.000Z`, planet: 'Venus', type, sign: 'scorpio', degree: 7.96 }] });
    expect(dailyReadingFr('aries', station('direct')).headline).toMatch(/^Vénus reprend un mouvement direct dans ta huitième maison/u);
    expect(dailyReadingIt('aries', station('retrograde')).headline).toMatch(/^Venere diventa retrograda nell?a tua ottava casa/u);
  });
});
