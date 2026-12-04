/**
 * A weekly or monthly horoscope never says the same thing twice in a row.
 * Every catalog month from 2026 to 2030 is rendered for all twelve signs in
 * every written locale, with the monthly writer and with weeks cut from the
 * same catalog for the weekly writer. Within a paragraph no sentence comes
 * twice, and no two sentences open with the same frame (their first three
 * words); a dated fact ("Le 4 décembre, …") carries a number and is exempt,
 * since each names its own event. Across a page no sentence comes twice.
 */
import { describe, expect, it } from 'vitest';
import { SIGN_SLUGS } from '../../signs';
import { solarHouse } from '../../daily';
import { transitsFor } from '../../horoscopes';
import { HOROSCOPE_MODULES } from './modules';
import { monthlyContext } from './engine';
import type { EventFact, ExpansionLocale, PassageFacts, PositionFact } from './types';
import type { HoroscopeSign } from '../../horoscope-program-types';

const LOCALES = Object.keys(HOROSCOPE_MODULES) as ExpansionLocale[];
const MONTHS = Array.from({ length: 60 }, (_, i) => `${2026 + Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, '0')}`);

type Catalog = NonNullable<ReturnType<typeof transitsFor>>;
const catalogs = new Map<string, Catalog>(MONTHS.map((month) => [month, transitsFor(month)!]));
const SIGNS = ['aries', 'taurus', 'gemini', 'cancer', 'leo', 'virgo', 'libra', 'scorpio', 'sagittarius', 'capricorn', 'aquarius', 'pisces'];
/** Every new Moon of the five years: the Moon's sign on any day is near enough from the last one (13.18° a day). */
const newMoons = [...catalogs.values()]
  .flatMap((catalog) => catalog.lunations.filter((entry) => entry.type === 'new'))
  .sort((left, right) => left.at.localeCompare(right.at));
const moonSignAt = (at: string) => {
  const last = [...newMoons].reverse().find((entry) => entry.at <= at) ?? newMoons[0];
  const days = (Date.parse(at) - Date.parse(last.at)) / 86_400_000;
  const longitude = (((SIGNS.indexOf(last.sign) * 30 + last.degree + 13.18 * days) % 360) + 360) % 360;
  return SIGNS[Math.floor(longitude / 30)];
};

const sentences = (text: string) => text.split(/(?<=[.!?])\s+(?=[\p{Lu}«"])/u).map((part) => part.trim()).filter(Boolean);
const frame = (sentence: string) => sentence.toLowerCase().split(/\s+/u).slice(0, 3).join(' ');

/** The repeats a page holds: a sentence twice anywhere, or two undated sentences of one paragraph with the same frame. */
function repeats(paragraphs: string[]): string[] {
  const found: string[] = [];
  const page = new Set<string>();
  for (const paragraph of paragraphs) {
    const frames = new Set<string>();
    for (const sentence of sentences(paragraph)) {
      if (page.has(sentence)) found.push(`sentence twice: ${sentence}`);
      page.add(sentence);
      if (/\d/u.test(sentence)) continue;
      const key = frame(sentence);
      if (frames.has(key)) found.push(`frame twice "${key}": ${paragraph}`);
      frames.add(key);
    }
  }
  return found;
}

/** The Mondays of a month, each with its week's events from the month's catalog. */
function weeks(month: string, reader: HoroscopeSign): Array<{ from: string; through: string; passages: PassageFacts[] }> {
  const events = monthlyContext(reader, catalogs.get(month)! as never).events;
  const out = [];
  for (let day = 1; day <= 28; day += 1) {
    const from = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)) - 1, day));
    if (from.getUTCDay() !== 1) continue;
    const iso = (offset: number) => new Date(from.getTime() + offset * 86_400_000).toISOString().slice(0, 10);
    const moon = (offset: number): PositionFact => {
      const at = `${iso(offset)}T12:00:00.000Z`;
      const sign = moonSignAt(at);
      return { kind: 'position', body: 'Moon', sign, house: solarHouse(sign, reader), at, retrograde: false };
    };
    const [mon, thu, sun] = [moon(0), moon(3), moon(6)];
    const inWeek = events.filter((fact: EventFact) => fact.at >= `${iso(0)}T00:00` && fact.at < `${iso(7)}T00:00`);
    // As the English weekly: the opening, the early week, a dated event, midweek, a second event, the close.
    const parts = [[mon, thu, sun], [mon], ...inWeek.slice(0, 1).map((fact) => [fact]), [thu], ...inWeek.slice(1, 2).map((fact) => [fact]), [sun]];
    const passages: PassageFacts[] = parts.map((facts, index) => ({ index, facts }));
    out.push({ from: iso(0), through: iso(6), passages });
  }
  return out;
}

describe('weekly and monthly horoscopes say nothing twice', () => {
  for (const locale of LOCALES) {
    it(`${locale}: every month and week of 2026 to 2030, all twelve signs`, () => {
      const mod = HOROSCOPE_MODULES[locale]!;
      const problems: string[] = [];
      for (const month of MONTHS) {
        for (const reader of SIGN_SLUGS as unknown as HoroscopeSign[]) {
          const monthly = mod.monthly(monthlyContext(reader, catalogs.get(month)! as never));
          for (const problem of repeats(monthly.map((passage) => passage.text))) problems.push(`${month} ${reader} monthly: ${problem}`);
          for (const week of weeks(month, reader)) {
            const weekly = mod.period({ sign: reader, surface: 'weekly', ...week });
            for (const problem of repeats(weekly.map((passage) => passage.text))) problems.push(`${week.from} ${reader} weekly: ${problem}`);
          }
        }
      }
      expect(problems.slice(0, 12), `${problems.length} repeats`).toEqual([]);
    });
  }
});

/**
 * An aspect's frame names two house themes, which can be of any gender and
 * number ("as viagens", "o prazer"). No frame may carry a participle or an
 * adjective that has to agree with them ("Ficam ligados as viagens …"):
 * every frame of every locale is rendered for every pair of houses.
 */
const AGREEING = /\b(?:(?:ligad|unid|juntad|conectad|relacionad|vinculad)(?:os|as)|(?:collegat|legat|congiunt|unit)[ie]|(?:reli|li|uni|connect)(?:és|ées|is|ies))\b/iu;

describe('aspect frames never agree with the house themes they name', () => {
  for (const locale of LOCALES) {
    it(`${locale}: every frame for every pair of houses`, () => {
      const mod = HOROSCOPE_MODULES[locale]!;
      const problems: string[] = [];
      for (let a = 0; a < 12; a += 1) {
        for (let b = 0; b < 12; b += 1) {
          // Four aspects of one pair in one month use every frame of the page.
          const events: EventFact[] = [1, 2, 3, 4].map((day) => ({
            kind: 'event', eventKind: 'aspect', eventType: 'trine', a: 'Mercury', b: 'Jupiter',
            aSign: SIGNS[a], bSign: SIGNS[b], houses: [a + 1, b + 1], at: `2027-03-0${day}T10:00:00.000Z`,
          }));
          const text = mod.monthly({ sign: 'aries' as HoroscopeSign, month: '2027-03', events }).map((passage) => passage.text).join(' ');
          const hit = AGREEING.exec(text);
          if (hit) problems.push(`${a + 1}/${b + 1}: "${hit[0]}" in ${text}`);
        }
      }
      expect(problems.slice(0, 5), `${problems.length} frames`).toEqual([]);
    });
  }
});
