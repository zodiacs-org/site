/**
 * A weekly or monthly horoscope never says the same thing twice in a row.
 * Every catalog month from 2026 to 2030 is rendered for all twelve signs in
 * every written locale, with the monthly writer and with weeks cut from the
 * same catalog for the weekly writer. Within a paragraph no sentence comes
 * twice, and no two sentences open with the same frame (their first three
 * words); a dated fact ("Le 4 décembre, …") carries a number and is exempt,
 * since each names its own event. Across a page no sentence comes twice.
 *
 * The tomorrow, love, career and 2027 writers are held to the same rule
 * (ZOD-448): the current English program's passages for every sign, and
 * synthetic days and years cut from the same catalogs in the English
 * readings' shapes. A year's four quarters also open with four different
 * frames (each writer had three for four quarters, so the first and the last
 * quarter opened alike on every page). On the released Spanish and Portuguese
 * pages a year's quarter names each house theme once, and the tomorrow, love
 * and career pages say no long word twice in one sentence.
 */
import { describe, expect, it } from 'vitest';
import { SIGN_SLUGS, signBySlug } from '../../signs';
import { signLabel } from '../labels';
import { solarHouse } from '../../daily';
import { transitsFor } from '../../horoscopes';
import { HOROSCOPE_MODULES } from './modules';
import { monthlyContext, PERIOD_SURFACES, periodContext } from './engine';
import { THEME } from './es';
import { THEME_ITEMS } from './pt';
import type { EventFact, ExpansionLocale, PassageFacts, PeriodSurface, PositionFact } from './types';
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

/**
 * A German date holds a full stop that ends no sentence ("Am 4. Dezember wechselt Mars …"), so the split leaves a
 * day number alone before a German month name. No other written locale puts one of these names after a day's
 * full stop: their dates carry no full stop at all.
 */
const GERMAN_MONTH_AFTER_DAY = '(?!(?<=\\d\\.\\s+)(?:Januar|Februar|März|April|Mai|Juni|Juli|August|September|Oktober|November|Dezember)(?!\\p{L}))';
const SENTENCE_BREAK = new RegExp(`(?<=[.!?])\\s+(?=[\\p{Lu}«"„])${GERMAN_MONTH_AFTER_DAY}`, 'u');
const sentences = (text: string) => text.split(SENTENCE_BREAK).map((part) => part.trim()).filter(Boolean);
/** A sentence's first three words, without punctuation (an elision stays one word, "c’est"): "En el trabajo, Aries…" and "En el trabajo y el dinero…" share one. */
const frame = (sentence: string) => sentence.toLowerCase().replace(/[’']/gu, '').replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/u).filter(Boolean).slice(0, 3).join(' ');
/** A short opening phrase set off by a comma ("No trabalho, …"), or none. */
const leadIn = (sentence: string) => {
  const head = sentence.split(',')[0];
  return head !== sentence && head.split(/\s+/u).length <= 3 ? head.toLowerCase() : null;
};

/**
 * The repeats a page holds: a sentence twice anywhere, or two undated sentences of one paragraph with the same frame.
 * With `leadIns`, two undated sentences anywhere on the page may not open with the same phrase before a comma either
 * ("No trabalho, Câncer rende…" and, a paragraph later, "No trabalho, também entram em jogo…").
 */
function repeats(paragraphs: string[], leadIns = false): string[] {
  const found: string[] = [];
  const page = new Set<string>();
  const heads = new Set<string>();
  for (const paragraph of paragraphs) {
    const frames = new Set<string>();
    for (const sentence of sentences(paragraph)) {
      if (page.has(sentence)) found.push(`sentence twice: ${sentence}`);
      page.add(sentence);
      if (/\d/u.test(sentence)) continue;
      const key = frame(sentence);
      if (frames.has(key)) found.push(`frame twice "${key}": ${paragraph}`);
      frames.add(key);
      const head = leadIns ? leadIn(sentence) : null;
      if (head && heads.has(head)) found.push(`opening twice "${head}": ${sentence}`);
      if (head) heads.add(head);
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

// These tests render years of pages, and a loaded CI runner took 5.07 s on one, past vitest's default 5 s.
const HEAVY_TEST_TIMEOUT_MS = 60_000;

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
    }, HEAVY_TEST_TIMEOUT_MS);
  }
});

// ── Tomorrow, love, career and the year (ZOD-448) ──

const allIngresses = [...catalogs.values()].flatMap((catalog) => catalog.ingresses)
  .sort((left, right) => left.at.localeCompare(right.at));
const allStations = [...catalogs.values()].flatMap((catalog) => catalog.stations)
  .sort((left, right) => left.at.localeCompare(right.at));
/** A planet's sign and direction at noon of a day, from the last ingress and station before it; undefined before its first ingress. */
function planetAt(body: string, day: string, reader: HoroscopeSign): PositionFact | undefined {
  const at = `${day}T12:00:00.000Z`;
  if (body === 'Moon') {
    const sign = moonSignAt(at);
    return { kind: 'position', body, sign, house: solarHouse(sign, reader), at, retrograde: false };
  }
  const ingress = [...allIngresses].reverse().find((entry) => entry.planet === body && entry.at <= at);
  if (!ingress) return undefined;
  const station = [...allStations].reverse().find((entry) => entry.planet === body && entry.at <= at);
  return {
    kind: 'position', body, sign: ingress.sign, house: solarHouse(ingress.sign, reader), at,
    retrograde: station?.type === 'retrograde',
  };
}

const PLANETS = ['Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn'];
/** Every third day of the five years, in the English daily readings' shapes. */
function days(month: string, reader: HoroscopeSign): Array<{ surface: PeriodSurface; day: string; passages: PassageFacts[] }> {
  const out: Array<{ surface: PeriodSurface; day: string; passages: PassageFacts[] }> = [];
  const events = monthlyContext(reader, catalogs.get(month)! as never).events;
  for (let d = 1; d <= 28; d += 3) {
    const day = `${month}-${String(d).padStart(2, '0')}`;
    const moon = planetAt('Moon', day, reader)!;
    const planet = planetAt(PLANETS[d % PLANETS.length], day, reader);
    const venus = planetAt('Venus', day, reader);
    const sun = planetAt('Sun', day, reader);
    const event = events.find((fact) => fact.at.slice(0, 10) === day);
    if (!planet || !venus || !sun) continue;
    const parts = (lists: Array<Array<PositionFact | EventFact>>) => lists.map((facts, index) => ({ index, facts }));
    out.push({ surface: 'tomorrow', day, passages: parts([[moon], [planet], [moon, planet]]) });
    out.push({ surface: 'love', day, passages: parts([[venus], [moon]]) });
    out.push({ surface: 'career', day, passages: parts([[planet, ...(event ? [event] : [])], [sun]]) });
  }
  return out;
}

/** A year in the English 2027 reading's shape: an opening, four quarters, four themes and three dates. */
function year(y: number, reader: HoroscopeSign): PassageFacts[] {
  const events = MONTHS.filter((month) => month.startsWith(`${y}-`))
    .flatMap((month) => monthlyContext(reader, catalogs.get(month)! as never).events)
    .filter((fact) => fact.eventKind === 'station' || fact.eventKind === 'eclipse'
      || (fact.eventKind === 'ingress' && ['Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto'].includes(fact.body ?? '')));
  const quarter = (q: number) => events.filter((fact) => Math.floor((Number(fact.at.slice(5, 7)) - 1) / 3) === q);
  const at = (n: number) => events[((n % events.length) + events.length) % events.length];
  const lists: EventFact[][] = [
    [events[0], at(5), at(-1)],
    quarter(0), quarter(1), quarter(2), quarter(3),
    [at(1), at(4)], [at(2), at(7)], [at(3), at(9)], [at(6), at(-1)],
    [events[0], at(5), at(-1)],
  ];
  return lists.map((facts, index) => ({ index, facts }));
}

/** A year page's four quarters (passages 1 to 4) open with four different frames, not three frames for four quarters. */
function quarterOpenings(texts: string[]): string[] {
  const openings = texts.slice(1, 5).map((text) => frame(sentences(text)[0] ?? ''));
  return new Set(openings).size === openings.length ? [] : [`quarters open alike: ${openings.join(' / ')}`];
}

/** A house theme's last item without its article ("que te da estabilidad"): the part no other line of a page says. */
const themeTail = (item: string) => item.replace(/^(?:el|la|los|las|lo|tu|tus|o|a|os|as)\s+/u, '');
const THEME_TAILS: Partial<Record<ExpansionLocale, string[]>> = {
  es: Object.values(THEME).map((theme) => themeTail(theme.split(/, | y /u).at(-1)!)),
  pt: Object.values(THEME_ITEMS).map((items) => themeTail(items.at(-1)!)),
};

/**
 * The Spanish and Portuguese year pages (released, ZOD-448) name a house theme once in a quarter: the quarter's
 * opening names its own, and a later date in the same house stands alone. Before, a quarter could name one theme
 * four times ("el dinero, lo que posees y lo que te da estabilidad").
 */
function quarterThemes(locale: ExpansionLocale, texts: string[]): string[] {
  const tails = THEME_TAILS[locale] ?? [];
  return texts.slice(1, 5).flatMap((text) => tails
    .filter((tail) => text.split(tail).length > 2)
    .map((tail) => `"${tail}" more than once in a quarter: ${text}`));
}

/**
 * On the Spanish and Portuguese tomorrow, love and career pages (released, ZOD-448) no sentence says one word of
 * five letters or more twice ("El clima emocional se mueve hacia el descanso, el retiro y lo que se mueve por
 * dentro"), the figures that repeat a word on purpose aside ("de igual a igual", "deja que el juego sea juego",
 * one's own money set against "el dinero compartido"). A career page also says how the sign works best ("En el
 * trabajo, Cáncer rinde…") with the only "rinde" or "rende" on the page.
 */
const FIGURES = /\b(\p{L}+) (?:a|para|sea|ser) \1\b|dinero compartido|dinheiro compartilhado|esperar|quais|cuáles|aquele/giu;
function echoes(paragraphs: string[], surface: PeriodSurface): string[] {
  const found: string[] = [];
  const words = (sentence: string) => sentence.replace(FIGURES, ' ').split(/[^\p{L}]+/u)
    .filter((word) => word.length >= 5 && word === word.toLowerCase());
  for (const sentence of paragraphs.flatMap(sentences)) {
    const own = words(sentence);
    const twice = own.find((word, j) => own.indexOf(word) !== j);
    if (twice) found.push(`"${twice}" twice in: ${sentence}`);
  }
  const yields = paragraphs.join(' ').match(/\b(?:rinde|rende)\b/gu) ?? [];
  if (surface === 'career' && yields.length > 1) found.push(`"${yields[0]}" ${yields.length} times: ${paragraphs.join(' ')}`);
  return found;
}

/** The Spanish and Portuguese career pages (released, ZOD-448) also may not open two sentences with one phrase. */
const leadIns = (locale: ExpansionLocale, surface: PeriodSurface) => surface === 'career' && (locale === 'es' || locale === 'pt');

const SURFACES = PERIOD_SURFACES.filter((surface) => surface !== 'weekly');

describe('tomorrow, love, career and 2027 horoscopes say nothing twice', () => {
  for (const locale of LOCALES) {
    it(`${locale}: the current program, every third day of 2026 to 2030 and the years 2027 to 2030, all twelve signs`, () => {
      const mod = HOROSCOPE_MODULES[locale]!;
      const problems: string[] = [];
      for (const reader of SIGN_SLUGS as unknown as HoroscopeSign[]) {
        for (const surface of SURFACES) {
          const ctx = periodContext(reader, surface);
          const texts = mod.period(ctx).map((passage) => passage.text);
          for (const problem of repeats(texts, leadIns(locale, surface))) problems.push(`program ${reader} ${surface}: ${problem}`);
          if (surface === 'yearly-2027') {
            for (const problem of [...quarterOpenings(texts), ...quarterThemes(locale, texts)]) problems.push(`program ${reader} ${surface}: ${problem}`);
          } else if (locale === 'es' || locale === 'pt') {
            for (const problem of echoes(texts, surface)) problems.push(`program ${reader} ${surface}: ${problem}`);
          }
        }
        for (const month of MONTHS) {
          for (const { surface, day, passages } of days(month, reader)) {
            const written = mod.period({ sign: reader, surface, from: day, through: day, passages });
            const texts = written.map((passage) => passage.text);
            for (const problem of repeats(texts, leadIns(locale, surface))) problems.push(`${day} ${reader} ${surface}: ${problem}`);
            if (locale === 'es' || locale === 'pt') for (const problem of echoes(texts, surface)) problems.push(`${day} ${reader} ${surface}: ${problem}`);
          }
        }
        for (const y of [2027, 2028, 2029, 2030]) {
          const written = mod.period({ sign: reader, surface: 'yearly-2027', from: `${y}-01-01`, through: `${y}-12-31`, passages: year(y, reader) });
          const texts = written.map((passage) => passage.text);
          for (const problem of [...repeats(texts), ...quarterOpenings(texts), ...quarterThemes(locale, texts)]) problems.push(`${y} ${reader} year: ${problem}`);
        }
      }
      expect(problems.slice(0, 12), `${problems.length} repeats`).toEqual([]);
    }, HEAVY_TEST_TIMEOUT_MS);
  }
});

/**
 * The French and Italian tomorrow, love, career and 2027 pages, as a native
 * editor read them (ZOD-492), and the German ones, written to the same bar
 * before any review (ZOD-538). Each check is one defect class that review
 * found and fixed, held over the same pages as above: the current program
 * and the synthetic days and years.
 * - "Demain" / "Domani" / "Morgen" opens one sentence of a tomorrow page, not each.
 * - A dated sentence of a 2027 quarter says which part of life it touches.
 * - No two undated sentences of one paragraph share three content words
 *   (a quarter's theme list said again by the meaning after it).
 * - A page's last sentence is not the same for all twelve signs.
 * - A station, ingress or eclipse inside parentheses is lower case
 *   mid-sentence (French).
 * - The 2027 FAQ names the year, and every title stays under 60 characters.
 */
const HELD_LOCALES = ['fr', 'it', 'de'] as const;
const HELD_SURFACES: PeriodSurface[] = ['tomorrow', 'love', 'career', 'yearly-2027'];
const TOMORROW_OPENING = { fr: /^Demain\b/u, it: /^Domani\b/u, de: /^Morgen\b/u };
const SECTOR = {
  fr: /secteur|du côté|cela concerne|ce qui touche/u,
  it: /settore|sul fronte|riguarda|un passaggio che tocca/u,
  de: /Bereich|beim Thema|Das betrifft|mit Blick auf/u,
};
/** "(Éclipse solaire en Verseau)" mid-sentence; "Pleine Lune" and "Nouvelle Lune" keep the capitals the site gives them everywhere. */
const CAPITAL_EVENT = /\((?:Éclipse|Station|Entrée)/u;
/** Words too common to count as content: articles, prepositions and connectives of five letters or more. */
const COMMON = new Set([
  'cette', 'entre', 'avant', 'quand', 'chaque', 'comme', 'aussi', 'encore', 'notre', 'votre', 'leurs',
  'della', 'delle', 'dello', 'degli', 'nella', 'nelle', 'nello', 'negli', 'sulla', 'sulle', 'questo', 'questa', 'quando',
  'prima', 'senza', 'ancora', 'anche', 'tutto', 'tutti', 'tutte', 'quello', 'quella', 'quelli', 'dalla', 'dalle',
  'alla', 'alle', 'allo', 'agli', 'oppure', 'invece', 'perché',
  'einen', 'einer', 'eines', 'einem', 'deine', 'deinen', 'deiner', 'deinem', 'deines', 'diese', 'dieser', 'diesem', 'diesen', 'dieses',
  'nicht', 'nichts', 'damit', 'bevor', 'statt', 'etwas', 'wieder', 'schon', 'immer', 'andere', 'anderen', 'anderer', 'welche', 'welchen',
  'zwischen', 'gerade', 'wirklich', 'einmal', 'werden', 'kannst', 'willst', 'musst', 'während', 'sowie', 'gegen',
]);
const contentWords = (sentence: string) => new Set(sentence.toLowerCase().replace(/[’']/gu, ' ').split(/[^\p{L}]+/u)
  .filter((word) => word.length >= 5 && !COMMON.has(word)));

describe('French, Italian and German tomorrow, love, career and 2027 pages read as edited (ZOD-492, ZOD-538)', () => {
  for (const locale of HELD_LOCALES) {
    it(`${locale}: the current program, every third day of 2026 to 2030 and the years 2027 to 2030, all twelve signs`, () => {
      const mod = HOROSCOPE_MODULES[locale]!;
      const problems: string[] = [];
      const lastSentences = new Map<string, Set<string>>();
      const pages: Array<{ key: string; surface: PeriodSurface; sign: HoroscopeSign; paragraphs: string[] }> = [];
      for (const reader of SIGN_SLUGS as unknown as HoroscopeSign[]) {
        for (const surface of HELD_SURFACES) {
          pages.push({ key: `program ${surface}`, surface, sign: reader, paragraphs: mod.period(periodContext(reader, surface)).map((passage) => passage.text) });
        }
        for (const month of MONTHS) {
          for (const { surface, day, passages } of days(month, reader)) {
            pages.push({ key: `${day} ${surface}`, surface, sign: reader, paragraphs: mod.period({ sign: reader, surface, from: day, through: day, passages }).map((passage) => passage.text) });
          }
        }
        for (const y of [2027, 2028, 2029, 2030]) {
          const passages = year(y, reader);
          pages.push({ key: `${y} year`, surface: 'yearly-2027', sign: reader, paragraphs: mod.period({ sign: reader, surface: 'yearly-2027', from: `${y}-01-01`, through: `${y}-12-31`, passages }).map((passage) => passage.text) });
        }
      }
      for (const page of pages) {
        const where = `${page.key} ${page.sign}`;
        const all = page.paragraphs.flatMap(sentences);
        if (page.surface === 'tomorrow') {
          const openings = all.filter((sentence) => TOMORROW_OPENING[locale].test(sentence)).length;
          if (openings > 1) problems.push(`${where}: ${openings} sentences open with the word for tomorrow`);
        }
        if (page.surface === 'yearly-2027') {
          for (const sentence of page.paragraphs.slice(1, 5).flatMap(sentences)) {
            if (/^(?:Le|Il|L’|Am)\s?\d/u.test(sentence) && !SECTOR[locale].test(sentence)) problems.push(`${where}: a bare date: ${sentence}`);
          }
          const capital = locale === 'fr' ? page.paragraphs.join(' ').match(CAPITAL_EVENT) : null;
          if (capital) problems.push(`${where}: a capitalized sky event mid-sentence "${capital[0]}"`);
        }
        for (const paragraph of page.paragraphs) {
          const undated = sentences(paragraph).filter((sentence) => !/\d/u.test(sentence));
          for (let i = 0; i < undated.length; i += 1) {
            const first = contentWords(undated[i]);
            for (let j = i + 1; j < undated.length; j += 1) {
              const shared = [...contentWords(undated[j])].filter((word) => first.has(word));
              if (shared.length >= 3) problems.push(`${where}: two sentences share ${shared.join(', ')}: ${undated[i]} | ${undated[j]}`);
            }
          }
        }
        if (!lastSentences.has(page.key)) lastSentences.set(page.key, new Set());
        lastSentences.get(page.key)!.add(all.at(-1) ?? '');
      }
      for (const [key, last] of lastSentences) {
        if (last.size === 1) problems.push(`${key}: every sign ends on "${[...last][0]}"`);
      }
      for (const reader of SIGN_SLUGS as unknown as HoroscopeSign[]) {
        const name = signLabel(signBySlug(reader), locale);
        const answers = mod.chrome.faq(name, 'yearly-2027').map((entry) => entry.a).join(' ');
        if (!answers.includes('2027')) problems.push(`${reader}: the 2027 FAQ does not name the year`);
        for (const surface of HELD_SURFACES) {
          const title = mod.chrome.title(name, { surface, from: '2027-09-30', through: surface === 'yearly-2027' ? '2027-12-31' : '2027-09-30' });
          if (title.length >= 60) problems.push(`${reader} ${surface}: title of ${title.length} characters: ${title}`);
        }
      }
      expect(problems.slice(0, 12), `${problems.length} problems`).toEqual([]);
    }, HEAVY_TEST_TIMEOUT_MS);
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
    }, HEAVY_TEST_TIMEOUT_MS);
  }
});

/**
 * The released Spanish and Portuguese tomorrow, love, career and 2027 pages, read again on the edition of
 * 13 December 2026 (ZOD-448), over the current program and the synthetic days and years above:
 * - A page's last sentence is not the same for all twelve signs. The love closers turned with the sign and the
 *   Moon's house, which add up to the same number for every sign when Venus and the Moon share a sign, and the
 *   2027 page ended on the same date instruction for everyone.
 * - A dated sentence of a 2027 quarter says which part of life it touches: in its own words ("en el terreno del
 *   dinero", "no campo dos seus recursos") or in the meaning that follows it.
 */
const PLACED = { es: /terreno|ámbito|en lo que toca/u, pt: /campo|área|mexer? com/u };
const DATED = /^(?:El|Em) \d/u;
function bareDates(locale: 'es' | 'pt', texts: string[]): string[] {
  const tails = THEME_TAILS[locale]!;
  return texts.slice(1, 5).flatMap((text) => {
    const all = sentences(text);
    return all.filter((sentence, i) => DATED.test(sentence) && !PLACED[locale].test(sentence)
      && !(all[i + 1] && !DATED.test(all[i + 1]) && tails.some((tail) => all[i + 1].includes(tail))))
      .map((sentence) => `a bare date: ${sentence}`);
  });
}

describe('Spanish and Portuguese tomorrow, love, career and 2027 pages read as edited (ZOD-448)', () => {
  for (const locale of ['es', 'pt'] as const) {
    it(`${locale}: the current program, every third day of 2026 to 2030 and the years 2027 to 2030, all twelve signs`, () => {
      const mod = HOROSCOPE_MODULES[locale]!;
      const problems: string[] = [];
      const last = new Map<string, Set<string>>();
      const end = (key: string, texts: string[]) => {
        if (!last.has(key)) last.set(key, new Set());
        last.get(key)!.add(texts.flatMap(sentences).at(-1) ?? '');
      };
      for (const reader of SIGN_SLUGS as unknown as HoroscopeSign[]) {
        for (const surface of SURFACES) {
          const texts = mod.period(periodContext(reader, surface)).map((passage) => passage.text);
          end(`program ${surface}`, texts);
          if (surface === 'yearly-2027') for (const problem of bareDates(locale, texts)) problems.push(`program ${reader} 2027: ${problem}`);
        }
        for (const month of MONTHS) {
          for (const { surface, day, passages } of days(month, reader)) {
            end(`${day} ${surface}`, mod.period({ sign: reader, surface, from: day, through: day, passages }).map((passage) => passage.text));
          }
        }
        for (const y of [2027, 2028, 2029, 2030]) {
          const texts = mod.period({ sign: reader, surface: 'yearly-2027', from: `${y}-01-01`, through: `${y}-12-31`, passages: year(y, reader) })
            .map((passage) => passage.text);
          end(`${y} year`, texts);
          for (const problem of bareDates(locale, texts)) problems.push(`${y} ${reader} year: ${problem}`);
        }
      }
      for (const [key, sentencesEnding] of last) {
        if (sentencesEnding.size === 1) problems.push(`${key}: every sign ends on "${[...sentencesEnding][0]}"`);
      }
      expect(problems.slice(0, 12), `${problems.length} problems`).toEqual([]);
    }, HEAVY_TEST_TIMEOUT_MS);
  }
});

/**
 * A tomorrow, love, career or 2027 page never opens a sentence with a word the sentence before it ended on: in
 * Portuguese, with the Moon in the eighth house, "… as dívidas e a confiança íntima. A confiança cresce …" (as in
 * Spanish before ZOD-448 gave it "La cercanía crece"), and on two signs' tomorrow pages "… guiem a próxima escolha.
 * Escolha uma única coisa …"; in French, an opposition after "… : les deux sont concernés." went on "Deux élans …".
 * Besides the current program, every third day of 2026 to 2030 and the years 2027 to 2030, the love, tomorrow and
 * career pages put their two bodies in every pair of houses for every sign. Articles do not count as the opening
 * word, nor do linking words ("… de igual para igual. Para Áries, …"). German is held and checked like the released
 * four; Russian is held and not checked here.
 */
const ARTICLES = new Set([
  'el', 'la', 'los', 'las', 'lo', 'o', 'a', 'os', 'as', 'le', 'les', 'l', 'il', 'i', 'gli', 'un', 'una', 'uno', 'um', 'uma', 'une',
  'der', 'die', 'das', 'den', 'dem', 'des', 'ein', 'eine', 'einen', 'einem', 'einer', 'eines',
]);
const LINKING = new Set([
  'para', 'pour', 'dans', 'como', 'comme', 'come', 'sobre', 'entre', 'avec', 'sans', 'senza', 'sem', 'sin',
  'ohne', 'beim', 'damit', 'statt', 'wenn', 'nach', 'über', 'unter',
]);
const lowerWords = (sentence: string) => sentence.toLowerCase().split(/[^\p{L}]+/u).filter(Boolean);
function boundaryEchoes(paragraphs: string[]): string[] {
  const all = paragraphs.flatMap(sentences);
  return all.slice(1).flatMap((sentence, i) => {
    const head = lowerWords(sentence).find((word) => !ARTICLES.has(word));
    if (!head || head.length < 4 || LINKING.has(head)) return [];
    return lowerWords(all[i]).slice(-3).includes(head) ? [`"${head}" ends one sentence and opens the next: ${all[i]} ${sentence}`] : [];
  });
}

const dayRenders = new Map<string, ReturnType<typeof days>>();
const daysOnce = (month: string, reader: HoroscopeSign) => {
  const key = `${month} ${reader}`;
  if (!dayRenders.has(key)) dayRenders.set(key, days(month, reader));
  return dayRenders.get(key)!;
};
/** Two bodies in every pair of houses: Venus and the Moon (love), the Moon and a planet (tomorrow), a planet and the Sun (career). */
function houseGrid(surface: PeriodSurface, reader: HoroscopeSign): Array<{ where: string; day: string; passages: PassageFacts[] }> {
  const out = [];
  for (const [i, first] of SIGNS.entries()) {
    const day = `2027-03-${String(i + 1).padStart(2, '0')}`;
    for (const [j, second] of SIGNS.entries()) {
      const planet = PLANETS[(i + j) % PLANETS.length];
      const position = (body: string, sign: string): PositionFact => ({
        kind: 'position', body, sign, house: solarHouse(sign, reader), at: `${day}T12:00:00.000Z`, retrograde: false,
      });
      const lists = surface === 'love' ? [[position('Venus', first)], [position('Moon', second)]]
        : surface === 'tomorrow' ? [[position('Moon', first)], [position(planet, second)], [position('Moon', first), position(planet, second)]]
          : [[position(planet, first)], [position('Sun', second)]];
      const names = surface === 'love' ? `Venus in ${first}, Moon in ${second}` : surface === 'tomorrow' ? `Moon in ${first}, ${planet} in ${second}` : `${planet} in ${first}, Sun in ${second}`;
      out.push({ where: names, day, passages: lists.map((facts, index) => ({ index, facts })) });
    }
  }
  return out;
}

describe('tomorrow, love, career and 2027 pages never open a sentence with the word the last one ended on', () => {
  for (const locale of ['es', 'pt', 'fr', 'it', 'de'] as const) {
    for (const surface of ['tomorrow', 'love', 'career', 'yearly-2027'] as const) {
      const spread = surface === 'yearly-2027' ? 'the current program and the years 2027 to 2030'
        : 'two bodies in every pair of houses, the current program and every third day of 2026 to 2030';
      it(`${locale} ${surface}: ${spread}, all twelve signs`, () => {
        const mod = HOROSCOPE_MODULES[locale]!;
        const problems: string[] = [];
        const check = (where: string, texts: string[]) => {
          for (const problem of boundaryEchoes(texts)) problems.push(`${where}: ${problem}`);
        };
        for (const reader of SIGN_SLUGS as unknown as HoroscopeSign[]) {
          check(`program ${reader}`, mod.period(periodContext(reader, surface)).map((passage) => passage.text));
          if (surface === 'yearly-2027') {
            for (const y of [2027, 2028, 2029, 2030]) {
              check(`${y} ${reader}`, mod.period({ sign: reader, surface, from: `${y}-01-01`, through: `${y}-12-31`, passages: year(y, reader) }).map((passage) => passage.text));
            }
            continue;
          }
          for (const month of MONTHS) {
            for (const rendered of daysOnce(month, reader)) {
              if (rendered.surface !== surface) continue;
              const { day, passages } = rendered;
              check(`${day} ${reader}`, mod.period({ sign: reader, surface, from: day, through: day, passages }).map((passage) => passage.text));
            }
          }
          for (const { where, day, passages } of houseGrid(surface, reader)) {
            check(`${reader}, ${where}`, mod.period({ sign: reader, surface, from: day, through: day, passages }).map((passage) => passage.text));
          }
        }
        expect(problems.slice(0, 12), `${problems.length} echoes`).toEqual([]);
      }, HEAVY_TEST_TIMEOUT_MS);
    }
  }
});
