/*
 * How often the birth date alone settles the Moon sign (ZOD-501).
 *
 * The question "Do I need my birth time to know my Moon sign?" is answered on
 * every Moon placement page, the Moon's own Learn page, the Moon sign
 * calculator in every language and the birth chart guide. They once gave five
 * different figures (two in three, two in five, a third, just over half, one
 * day in three), and most said the Moon changes sign every two and a half
 * days. This test computes the figure once and holds every page to one
 * wording, in every language the site writes.
 *
 * What is counted. A date settles the Moon sign when the Moon stays in one
 * sign for the whole of that day, from 00:00 to the next 00:00. A date on
 * which the Moon enters a new sign at any moment is a change day: there the
 * birth time decides. Days here are UTC days, 1 January 1900 to 31 December
 * 2100 (73,414 days), and 1 January 1950 to 31 December 2030 (29,585 days)
 * for the birthdays of most living readers. The Moon's apparent geocentric
 * longitude comes from the engine on JPL DE440, as the site's server and
 * data scripts read it (src/lib/engine/server-de440.mjs, loaded for every
 * test by vitest.config.mts).
 *
 * How it is counted. The Moon never moves backwards and covers between about
 * 11.8 and 15.4 degrees a day, so a sign of 30 degrees takes it between about
 * 1.95 and 2.55 days, and no day can hold two sign changes. The sign read at
 * each midnight therefore either stays or moves on by one, and a day is a
 * change day exactly when its two midnights read different signs. The test
 * checks the "by one" on every day it reads, so a sampling slip fails here
 * rather than going uncounted.
 *
 * What it came to (engine 3.0.0 on DE440, 14 December 2026): 32,244 change
 * days in 73,414 (1900 to 2100) and 12,994 in 29,585 (1950 to 2030). The date
 * alone settles the Moon sign on 56.1% of dates in both spans, and 43.9% are
 * change days. The Moon changes sign on average every 2.277 days (54.6
 * hours). The long-run share also follows from a published constant without
 * the engine: the Moon makes twelve sign changes in each tropical month of
 * 27.321582 days, so 1 - 12 / 27.321582 = 0.5608 of days hold none.
 *
 * Does the time zone matter? Not to the share. Every sign change falls in
 * exactly one local day of any zone, and no local day, not even a 25-hour
 * day when clocks go back, can hold two. So over a long span every zone has
 * as many change days as there are sign changes, give or take one at each
 * end of the span. The zone decides which dates are change days, never how
 * many. The test counts three fixed offsets, UTC-12, UTC+5:30 and UTC+14, to
 * show it.
 *
 * The wording. 56.1% is "a little over half" and 43.9% is "a little under
 * half". Both lean the careful way: a reader who hears them pictures a share
 * a little nearer even than the true one, so the date is never made to sound
 * more decisive than it is. The reason given beside them is that the Moon
 * changes sign "about every two and a quarter days": 2.277 on average, 2.270
 * at the median. "Two and a half days" is the long end of the range (only
 * about one stay in six is that long) and was where "two in five" came from.
 * A stay of 2.277 days makes 13.4 sign changes in a mean calendar month of
 * 30.44 days, and each stay ends in one void-of-course period, so the
 * void-of-course page's "about thirteen voids a month" follows from it (the
 * engine's own windows, 2021 to 2030 on DE440, came to 13.37 a month).
 *
 * A week. The baby zodiac pages say how many Moon signs a due week holds. A
 * run of seven days holds one sign more than it has change days, and of the
 * 29,579 runs of seven UTC days that lie inside 1950 to 2030, 23,757
 * (80.3%) hold four signs, 4,014 (13.6%) five and 1,808 (6.1%) three, never
 * two or six. So a due week "usually spans four Moon signs, sometimes three
 * or five", in every language.
 *
 * The scan. Every passage of source under src/ (src/ai-tools/ and tests
 * aside) is read in English, Spanish, Portuguese, French, Italian and
 * Russian. Where it speaks of the Moon changing sign and puts a share on it,
 * the share must be one of its language's approved phrases, and any interval
 * it gives must be the approved one. Wherever it names the Moon and a sign
 * and gives the Moon's stay as a fraction of days ("two and a half days",
 * "2.5 days", "60 hours"), the stay must be the approved one, unless it is
 * plainly a limit ("at most about two and a half days"). Ranges that hold the
 * true stay, such as "every two or three days", are left alone. Every
 * sentence that puts a number of Moon signs on a week must give the approved
 * count. A language with translated Learn pages and no approved wording here
 * fails on its Moon pages until the wording is added.
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { defaultEphemeris } from '@zodiacs/engine';
import { bodyLongitude } from '@zodiacs/engine/internal';
import { describe, expect, it } from 'vitest';

const ROOT = resolve(import.meta.dirname, '..');
const HOUR = 3_600_000;
const DAY = 24 * HOUR;

/** The mean tropical month, the Moon's return to the same tropical longitude, in days (27 d 7 h 43 min 4.7 s). */
const TROPICAL_MONTH = 27.321582;
/** The mean Gregorian calendar month, in days (365.2425 / 12). */
const CALENDAR_MONTH = 30.436875;

const signAt = (t: number) => Math.floor(bodyLongitude('Moon', new Date(t)) / 30);

interface Count {
  days: number;
  changeDays: number;
}

/** Each local day 1 January `from` to 31 December `to` at a fixed offset from UTC: 1 when it holds a Moon sign change, else 0. */
function changeSteps(from: number, to: number, offsetHours = 0): number[] {
  const start = Date.UTC(from, 0, 1) - offsetHours * HOUR;
  const end = Date.UTC(to + 1, 0, 1) - offsetHours * HOUR;
  let sign = signAt(start);
  const steps: number[] = [];
  for (let midnight = start; midnight < end; midnight += DAY) {
    const next = signAt(midnight + DAY);
    const step = (next - sign + 12) % 12;
    if (step > 1) throw new Error(`The Moon passed ${step} signs in the day from ${new Date(midnight).toISOString()}.`);
    steps.push(step);
    sign = next;
  }
  return steps;
}

const tally = (steps: number[]): Count => ({ days: steps.length, changeDays: steps.reduce((sum, step) => sum + step, 0) });
const countChangeDays = (from: number, to: number, offsetHours = 0) => tally(changeSteps(from, to, offsetHours));

/** How many runs of seven days hold each number of Moon signs: one more than their change days. */
function weekSigns(steps: number[]): Map<number, number> {
  const runs = new Map<number, number>();
  for (let first = 0; first + 7 <= steps.length; first += 1) {
    let signs = 1;
    for (let day = first; day < first + 7; day += 1) signs += steps[day];
    runs.set(signs, (runs.get(signs) ?? 0) + 1);
  }
  return runs;
}

const settledShare = ({ days, changeDays }: Count) => 1 - changeDays / days;
const meanInterval = ({ days, changeDays }: Count) => days / changeDays;

/** What each wording means, as a range. */
const SETTLED_RANGE = [0.5, 0.6] as const; // "a little over half"
const CHANGE_RANGE = [0.4, 0.5] as const; // "a little under half"
const INTERVAL_RANGE = [2.2, 2.35] as const; // "about two and a quarter days"
const WEEK_USUAL_RANGE = [0.75, 0.85] as const; // a week "usually" holds four signs
const WEEK_SOMETIMES_RANGE = [0.02, 0.2] as const; // and "sometimes" three or five

describe('how often the birth date alone settles the Moon sign', () => {
  it('computes on the DE440 pack', () => {
    expect(defaultEphemeris().name).toBe('de440');
  });

  const long = countChangeDays(1900, 2100);
  const livingSteps = changeSteps(1950, 2030);
  const living = tally(livingSteps);

  it('counts every UTC day of both spans', () => {
    expect(long.days).toBe(73_414);
    expect(living.days).toBe(29_585);
  });

  it('settles a little over half of all dates, 1900 to 2100 and 1950 to 2030', () => {
    for (const count of [long, living]) {
      expect(settledShare(count)).toBeGreaterThan(SETTLED_RANGE[0]);
      expect(settledShare(count)).toBeLessThan(SETTLED_RANGE[1]);
      expect(1 - settledShare(count)).toBeGreaterThan(CHANGE_RANGE[0]);
      expect(1 - settledShare(count)).toBeLessThan(CHANGE_RANGE[1]);
    }
    // The two spans agree to a tenth of a percentage point.
    expect(Math.abs(settledShare(long) - settledShare(living))).toBeLessThan(0.001);
  });

  it('agrees with twelve sign changes per tropical month', () => {
    expect(Math.abs(settledShare(long) - (1 - 12 / TROPICAL_MONTH))).toBeLessThan(0.001);
  });

  it('has the Moon change sign about every two and a quarter days', () => {
    for (const count of [long, living]) {
      expect(meanInterval(count)).toBeGreaterThan(INTERVAL_RANGE[0]);
      expect(meanInterval(count)).toBeLessThan(INTERVAL_RANGE[1]);
    }
  });

  it('makes about thirteen sign changes, and so thirteen voids of course, in a calendar month', () => {
    for (const count of [long, living]) expect(Math.round(CALENDAR_MONTH / meanInterval(count))).toBe(13);
  });

  it('has a week usually hold four Moon signs, sometimes three or five, 1950 to 2030', () => {
    const weeks = weekSigns(livingSteps);
    const runs = [...weeks.values()].reduce((sum, count) => sum + count, 0);
    expect(runs).toBe(29_579);
    expect([...weeks.keys()].sort()).toEqual([3, 4, 5]);
    const share = (signs: number) => (weeks.get(signs) ?? 0) / runs;
    expect(share(4)).toBeGreaterThan(WEEK_USUAL_RANGE[0]);
    expect(share(4)).toBeLessThan(WEEK_USUAL_RANGE[1]);
    for (const signs of [3, 5]) {
      expect(share(signs)).toBeGreaterThan(WEEK_SOMETIMES_RANGE[0]);
      expect(share(signs)).toBeLessThan(WEEK_SOMETIMES_RANGE[1]);
    }
  });

  it('gives every time zone the same number of change days, give or take one at each end', () => {
    for (const offset of [-12, 5.5, 14]) {
      const local = countChangeDays(1950, 2030, offset);
      expect(local.days).toBe(living.days);
      expect(Math.abs(local.changeDays - living.changeDays)).toBeLessThanOrEqual(2);
    }
  });
});

// The scan of the pages.

/**
 * `\b` that knows the letters of the lower-case text these languages are read in, so that a word such as "días",
 * "metà" or "суток" has edges.
 */
const LETTER = '[0-9a-zß-öø-ÿа-яё]';
const EDGE = `(?:(?<!${LETTER})(?=${LETTER})|(?<=${LETTER})(?!${LETTER}))`;
const re = (source: string, flags = 'gu') => new RegExp(source.replaceAll(String.raw`\b`, EDGE), flags);
/** English words are all ASCII, and the plain `\b` is much the quicker. */
const ascii = (source: string, flags = 'gu') => new RegExp(source, flags);

interface Wording {
  /** A file or passage is read in this language only when this matches, in lower case: a cheap first look. */
  keys: RegExp;
  /** A passage is about the Moon changing sign when it matches. */
  context: RegExp;
  /** Every way of putting a share on it; each match must be one of `approved`. */
  shares: RegExp[];
  /** The approved shares; the first is the one every birth time answer gives. */
  approved: string[];
  /** A passage names the Moon and a sign when both match. */
  names: [RegExp, RegExp];
  /** Every way of giving an interval in days or hours; each match in a passage with a share must be in `interval`. */
  intervals: RegExp;
  /** The ways of giving the Moon's stay in a sign; each match in a passage naming the Moon and a sign must be in `interval`. */
  paces: RegExp;
  /** The approved ways of giving the stay; the first is the one every birth time answer gives. */
  interval: string[];
  /** Words just before a stay that make it a limit ("at most about"), which may be longer than the average. */
  bound: RegExp;
  /** The birth time question. */
  birthTime: RegExp;
  /** A number of Moon signs put on a week: `counts` in a sentence that `week` matches must be in `weekCount`. */
  week: { key: RegExp; gate: RegExp; counts: RegExp; approved: string[] };
}

const LANGUAGES = ['en', 'es', 'pt', 'fr', 'it', 'ru'] as const;
type Language = typeof LANGUAGES[number];

const WORDING: Record<Language, Wording> = {
  en: {
    keys: /moon|sign\s+change|(?:switch|boundary|changeover|crossover|transition|change)\s+day/u,
    context: ascii(String.raw`\bmoon\b[^.]{0,120}?\b(?:changes?|changing|moves?|enters?|switch(?:es)?|spends?|visits?)\b[^.]{0,100}?\bsigns?\b|\b(?:switch|boundary|changeover|crossover|transition|change) days?\b|\bsign changes?\b`, 'u'),
    shares: [
      ascii(String.raw`\b(?:one|two|three|four)(?:\s+[a-z]+){0,2}\s+(?:in|out of)\s+(?:two|three|four|five|ten)\b`),
      ascii(String.raw`\b(?:one|two|three|four)-in-(?:two|three|four|five|ten)\b`),
      ascii(String.raw`\b(?:a|one|the remaining|the other|remaining)\s+third\b`),
      ascii(String.raw`\btwo[- ]thirds\b`),
      ascii(String.raw`\b(?:(?:just|a little|slightly|well|nearly|almost|about|roughly|around)\s+)?(?:over|under|more than|less than)\s+half\b`),
      ascii(String.raw`\b(?:about|roughly|around|nearly|almost)\s+half\b`),
      ascii(String.raw`\b(?:most|the majority)(?:\s+of)?(?:\s+the)?\s+(?:birthdays|birth dates|dates|days|people|time)\b`),
      ascii(String.raw`\bfor most\b`),
      // A frequency word counts when it is about the date: "usually not", "usually the date is enough".
      ascii(String.raw`\b(?:usually|mostly|generally|almost always|nearly always)\b(?=[^.]{0,40}\b(?:dates?|birthdays?|enough|settles?|decides?|answers?|not|no)\b)`),
      ascii(String.raw`\b\d{1,3}(?:\.\d+)?\s?(?:%|percent|per cent)`),
    ],
    approved: ['a little over half', 'a little under half'],
    names: [ascii(String.raw`\bmoon\b`, 'u'), ascii(String.raw`\bsigns?\b`, 'u')],
    intervals: ascii(String.raw`\b(?:two and a (?:half|quarter)|two or three|two to three|a couple of|\d+(?:\.\d+)?|two|three)\s+days\b|\b\d+(?:\.\d+)?\s+hours\b`),
    paces: ascii(String.raw`\btwo and a (?:half|quarter) days\b|\btwo days and a half\b|\b[23]\.\d+ days\b|\b[4-6]\d hours\b`),
    interval: ['two and a quarter days', '2.3 days'],
    bound: ascii(String.raw`\b(?:at most|up to|as long as|no more than|at the longest|between)\s+(?:about\s+|roughly\s+)?$`, 'u'),
    birthTime: /birth time/u,
    week: {
      key: /moon\s+signs/u,
      gate: ascii(String.raw`\bweeks?\b`, 'u'),
      counts: ascii(String.raw`\b(?:one|two|three|four|five|six|\d)(?:(?:\s+(?:or|to)\s+|-)(?:two|three|four|five|six|\d))?\s+(?:possible\s+)?moon signs\b(?:,\s+sometimes three or five)?`),
      approved: ['four moon signs, sometimes three or five', 'four possible moon signs, sometimes three or five'],
    },
  },
  es: {
    keys: /\bluna|de\s+cambio|de\s+transic|de\s+signo/u,
    context: re(String.raw`\bluna\b[^.]{0,120}?\b(?:cambia|cambiar|pasa|avanza|entra|permanece)\b[^.]{0,100}?\bsignos?\b|\bd[ií]as? de (?:cambio|transici[oó]n)\b|\bcambi(?:a|an|o|os) de signo\b`, 'u'),
    shares: [
      re(String.raw`\b(?:uno|una|unos|unas|dos|tres|cuatro)(?:\s+\p{L}+){0,2}\s+de cada\s+(?:dos|tres|cuatro|cinco|diez)\b`),
      re(String.raw`\b(?:un|el)\s+tercio\b`),
      re(String.raw`\bdos tercios\b`),
      re(String.raw`(?:\b(?:algo|un poco|poco|apenas|casi|justo)\s+)?\b(?:más|menos)\s+de la mitad\b`),
      re(String.raw`\b(?:cerca de|alrededor de|aproximadamente)\s+la mitad\b`),
      re(String.raw`\bla mayor(?:ía| parte)\b`),
      // A frequency word counts when it is about the date, as in English.
      re(String.raw`\b(?:por lo general|normalmente|casi siempre)\b(?=[^.]{0,40}\b(?:fechas?|cumpleaños|basta|bastan|decide|no)\b)`),
      re(String.raw`\b\d{1,3}(?:,\d+)?\s?(?:%|por ciento)`),
    ],
    approved: ['algo más de la mitad', 'algo menos de la mitad'],
    names: [re(String.raw`\bluna\b`, 'u'), re(String.raw`\bsignos?\b`, 'u')],
    intervals: re(String.raw`\bdos días y (?:medio|cuarto)\b|\b(?:dos o tres|dos a tres|\d+(?:,\d+)?|dos|tres)\s+(?:días|horas)\b`),
    paces: re(String.raw`\bdos días y (?:medio|cuarto)\b|\b[23],\d+ días\b|\b[4-6]\d horas\b`),
    interval: ['dos días y cuarto', '2,3 días'],
    bound: re(String.raw`\b(?:como máximo|como mucho|a lo sumo|hasta|entre)\s+(?:unos\s+)?$`, 'u'),
    birthTime: /hora de nacimiento/u,
    week: {
      key: /signos\s+lunares/u,
      gate: re(String.raw`\bsemanas?\b`, 'u'),
      counts: re(String.raw`\b(?:uno|dos|tres|cuatro|cinco|seis|\d)(?:\s+(?:o|a|y)\s+(?:dos|tres|cuatro|cinco|seis|\d))?\s+signos lunares\b(?:,\s+a veces tres o cinco)?`),
      approved: ['cuatro signos lunares, a veces tres o cinco'],
    },
  },
  pt: {
    keys: /\blua\b|de\s+mudança|de\s+transição|de\s+signo/u,
    context: re(String.raw`\blua\b[^.]{0,120}?\b(?:muda|mudar|passa|avança|entra|permanece)\b[^.]{0,100}?\bsignos?\b|\bdias? de (?:mudança|transição)\b|\bmuda(?:nças?)? de signo\b`, 'u'),
    shares: [
      re(String.raw`\b(?:um|uma|dois|duas|três)(?:\s+\p{L}+){0,2}\s+(?:em|de) cada\s+(?:dois|duas|três|quatro|cinco|dez)\b`),
      re(String.raw`\bum terço\b`),
      re(String.raw`\bdois terços\b`),
      re(String.raw`(?:\b(?:um pouco|pouco|apenas|quase)\s+)?\b(?:mais|menos) da metade\b`),
      re(String.raw`\b(?:cerca|perto) da metade\b`),
      re(String.raw`\ba maior parte\b|\ba maioria\b`),
      re(String.raw`\b(?:em geral|geralmente|normalmente|quase sempre)\b(?=[^.]{0,40}\b(?:datas?|aniversários?|basta|decide|não)\b)`),
      re(String.raw`\b\d{1,3}(?:,\d+)?\s?(?:%|por cento)`),
    ],
    approved: ['pouco mais da metade', 'pouco menos da metade'],
    names: [re(String.raw`\blua\b`, 'u'), re(String.raw`\bsignos?\b`, 'u')],
    intervals: re(String.raw`\bdois dias e (?:meio|um quarto)\b|\b(?:dois ou três|dois a três|\d+(?:,\d+)?|dois|três)\s+(?:dias|horas)\b`),
    paces: re(String.raw`\bdois dias e (?:meio|um quarto)\b|\b[23],\d+ dias\b|\b[4-6]\d horas\b`),
    interval: ['dois dias e um quarto', '2,3 dias'],
    bound: re(String.raw`\b(?:no máximo|até|entre)\s+(?:cerca de\s+)?$`, 'u'),
    birthTime: /hora de nascimento/u,
    week: {
      key: /signos\s+lunares/u,
      gate: re(String.raw`\bsemanas?\b`, 'u'),
      counts: re(String.raw`\b(?:um|dois|três|quatro|cinco|seis|\d)(?:\s+(?:ou|a|e)\s+(?:dois|três|quatro|cinco|seis|\d))?\s+signos lunares\b(?:,\s+às vezes três ou cinco)?`),
      approved: ['quatro signos lunares, às vezes três ou cinco'],
    },
  },
  fr: {
    keys: /\blune\b|de\s+transition|de\s+changement|de\s+signe/u,
    context: re(String.raw`\blune\b[^.]{0,120}?\b(?:change|changer|passe|entre|reste|avance)\b[^.]{0,100}?\bsignes?\b|\bjours? de (?:transition|changement)\b|\bchange(?:ments?)? de signe\b`, 'u'),
    shares: [
      re(String.raw`\b(?:un|une|deux|trois)(?:\s+\p{L}+){0,2}\s+sur\s+(?:deux|trois|quatre|cinq|dix)\b`),
      re(String.raw`\bun tiers\b`),
      re(String.raw`\bdeux tiers\b`),
      re(String.raw`(?:\b(?:un peu|légèrement|à peine|presque)\s+)?\b(?:plus|moins) de la moitié\b`),
      re(String.raw`\b(?:à peu près|environ) la moitié\b`),
      re(String.raw`\bla plupart\b`),
      re(String.raw`\b(?:en général|généralement|normalement|presque toujours|le plus souvent)\b(?=[^.]{0,40}\b(?:dates?|anniversaires?|suffit|tranche|non|pas)\b)`),
      re(String.raw`\b\d{1,3}(?:,\d+)?\s?(?:%|pour cent)`),
    ],
    approved: ['un peu plus de la moitié', 'un peu moins de la moitié'],
    names: [re(String.raw`\blune\b`, 'u'), re(String.raw`\bsignes?\b`, 'u')],
    intervals: re(String.raw`\bdeux jours et (?:demi|quart)\b|\b(?:deux ou trois|deux à trois|\d+(?:,\d+)?|deux|trois)\s+(?:jours|heures)\b`),
    paces: re(String.raw`\bdeux jours et (?:demi|quart)\b|\b[23],\d+ jours\b|\b[4-6]\d heures\b`),
    interval: ['deux jours et quart', '2,3 jours'],
    bound: re(String.raw`\b(?:au plus|au maximum|jusqu'à|entre)\s+(?:environ\s+)?$`, 'u'),
    birthTime: /heure de naissance/u,
    week: {
      key: /signes\s+lunaires/u,
      gate: re(String.raw`\bsemaines?\b`, 'u'),
      counts: re(String.raw`\b(?:un|deux|trois|quatre|cinq|six|\d)(?:\s+(?:ou|à|et)\s+(?:deux|trois|quatre|cinq|six|\d))?\s+signes lunaires\b(?:,\s+parfois trois ou cinq)?`),
      approved: ['quatre signes lunaires, parfois trois ou cinq'],
    },
  },
  it: {
    keys: /\bluna|di\s+transizione|di\s+cambio|\bsegn[oi]\b/u,
    context: re(String.raw`\bluna\b[^.]{0,120}?\b(?:cambia|cambiare|passa|entra|resta|avanza)\b[^.]{0,100}?\bsegn[oi]\b|\bgiorn[oi] di (?:transizione|cambio)\b|\bcambi(?:a|o) (?:di )?segno\b`, 'u'),
    shares: [
      re(String.raw`\b(?:uno|una|due|tre)(?:\s+\p{L}+){0,2}\s+su\s+(?:due|tre|quattro|cinque|dieci)\b`),
      re(String.raw`\bun terzo\b`),
      re(String.raw`\bdue terzi\b`),
      re(String.raw`(?:\b(?:un po'|poco|appena|quasi)\s+)?\b(?:più|meno) della metà\b`),
      re(String.raw`\bcirca la metà\b`),
      re(String.raw`\bla maggior parte\b`),
      re(String.raw`\b(?:in genere|generalmente|di solito|normalmente|quasi sempre|per lo più)\b(?=[^.]{0,40}\b(?:date|data|compleanni|basta|decide|no|non)\b)`),
      re(String.raw`\b\d{1,3}(?:,\d+)?\s?(?:%|per cento)`),
    ],
    approved: ['poco più della metà', 'poco meno della metà'],
    names: [re(String.raw`\bluna\b`, 'u'), re(String.raw`\bsegn[oi]\b`, 'u')],
    intervals: re(String.raw`\bdue giorni e (?:mezzo|un quarto)\b|\b(?:due o tre|due a tre|\d+(?:,\d+)?|due|tre)\s+(?:giorni|ore)\b`),
    paces: re(String.raw`\bdue giorni e (?:mezzo|un quarto)\b|\b[23],\d+ giorni\b|\b[4-6]\d ore\b`),
    interval: ['due giorni e un quarto', '2,3 giorni'],
    bound: re(String.raw`\b(?:al massimo|fino a|tra|fra)\s+(?:circa\s+)?$`, 'u'),
    birthTime: /ora di nascita/u,
    week: {
      key: /segni\s+lunari/u,
      gate: re(String.raw`\bsettiman[ae]\b`, 'u'),
      counts: re(String.raw`\b(?:uno|due|tre|quattro|cinque|sei|\d)(?:\s+(?:o|a|e)\s+(?:due|tre|quattro|cinque|sei|\d))?\s+segni lunari\b(?:,\s+a volte tre o cinque)?`),
      approved: ['quattro segni lunari, a volte tre o cinque'],
    },
  },
  ru: {
    keys: /лун|перехода|знака/u,
    context: re(String.raw`\bлун\p{L}*\b[^.]{0,120}?\b(?:меняет|сменил\p{L}*|сменит|переходит|проходит|проводит|входит)\b[^.]{0,100}?\bзнак\p{L}*|\bд(?:ень|ни|ня|ней) перехода\b|\bсмен\p{L}* знака\b`, 'u'),
    shares: [
      re(String.raw`\b(?:один|одна|одно|два|две|три)(?:\s+\p{L}+){0,2}\s+из\s+(?:двух|трёх|трех|четырёх|пяти|десяти)\b`),
      re(String.raw`\b(?:две трети|треть|трети|третью)\b`),
      re(String.raw`(?:\b(?:чуть|немного|слегка|почти)\s+)?\b(?:больше|меньше)(?:\s+чем)?(?:\s+в)?\s+половин\p{L}*`),
      re(String.raw`\b(?:около|примерно|почти)\s+(?:в\s+)?половин\p{L}*`),
      re(String.raw`\bбольшинств\p{L}*`),
      re(String.raw`\b(?:обычно|как правило|чаще всего|почти всегда)\b(?=[^.]{0,40}\b(?:дат\p{L}*|рождения|хватает|достаточно|решает|нет|не)\b)`),
      re(String.raw`\b\d{1,3}(?:,\d+)?\s?(?:%|процент\p{L}*)`),
    ],
    approved: ['чуть больше чем в половине', 'чуть больше половины', 'чуть меньше половины', 'чуть меньше чем в половине'],
    names: [re(String.raw`\bлун\p{L}*`, 'u'), re(String.raw`\bзнак\p{L}*`, 'u')],
    intervals: re(String.raw`\bдв(?:а|ух|ое) с (?:половиной|четвертью) (?:дня|дней|суток)\b|\b(?:два или три|двое или трое|\d+(?:,\d+)?|два|двое|три|трое)\s+(?:дня|дней|суток|час\p{L}*)`),
    paces: re(String.raw`\bдв(?:а|ух|ое) с (?:половиной|четвертью) (?:дня|дней|суток)\b|\b[23],\d+ (?:дня|дней|суток)\b|\b[4-6]\d час\p{L}*`),
    interval: ['двух с четвертью суток', 'два с четвертью дня'],
    bound: re(String.raw`\b(?:не более|не больше|максимум|самое большее|до)\s+(?:примерно\s+|около\s+)?$`, 'u'),
    birthTime: /время рождения/u,
    week: {
      key: /лунн\S*\s+знак/u,
      gate: re(String.raw`\bнедел\p{L}*`, 'u'),
      counts: re(String.raw`\b(?:один|одна|два|две|три|четыре|пять|шесть|\d)(?:(?:\s+или\s+|-)(?:два|три|четыре|пять|шесть|\d))?\s+лунн\p{L}*\s+знак\p{L}*(?:,\s+иногда три или пять)?`),
      approved: ['четыре лунных знака, иногда три или пять'],
    },
  },
};

const SCANNED = /\.(?:astro|ts|tsx|mjs|js|md|mdx|json)$/u;
const SKIPPED = /(?:^|\/)(?:node_modules|ai-tools)(?:\/|$)|\.(?:test|spec)\.[a-z]+$/u;

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    const rel = relative(ROOT, path).replace(/\\/gu, '/');
    if (SKIPPED.test(rel)) return [];
    if (statSync(path).isDirectory()) return files(path);
    return SCANNED.test(name) ? [rel] : [];
  });
}

/** Every string in a JSON value, with its JSON pointer. */
function strings(value: unknown, pointer = ''): { line: string; text: string }[] {
  if (typeof value === 'string') return [{ line: pointer || '/', text: value }];
  if (Array.isArray(value)) return value.flatMap((item, index) => strings(item, `${pointer}/${index}`));
  if (value && typeof value === 'object') return Object.entries(value).flatMap(([key, item]) => strings(item, `${pointer}/${key}`));
  return [];
}

/**
 * A file's passages: each frontmatter line and each paragraph of a Markdown file, each string of a JSON file, each
 * line of anything else.
 */
function passages(rel: string, text: string): { line: number | string; text: string }[] {
  if (rel.endsWith('.json')) return strings(JSON.parse(text));
  const lines = text.split('\n');
  if (!/\.mdx?$/u.test(rel)) return lines.map((line, index) => ({ line: index + 1, text: line }));
  const out: { line: number | string; text: string }[] = [];
  let index = 0;
  if (lines[0] === '---') {
    for (index = 1; index < lines.length && lines[index] !== '---'; index += 1) out.push({ line: index + 1, text: lines[index] });
    index += 1;
  }
  let start = -1;
  for (; index <= lines.length; index += 1) {
    const blank = index === lines.length || lines[index].trim() === '';
    if (blank && start >= 0) {
      out.push({ line: start + 1, text: lines.slice(start, index).join(' ') });
      start = -1;
    } else if (!blank && start < 0) {
      start = index;
    }
  }
  return out;
}

const normalize = (text: string) => text.toLowerCase().replace(/[‘’]/g, "'").replace(/\s+/g, ' ');

interface Finding {
  where: string;
  found: string;
}

/** Each passage of a file, read for every language: shares where the Moon changes sign, and the Moon's stay wherever the Moon and a sign are named. */
function scan(rel: string, languages: readonly Language[] = LANGUAGES): Finding[] {
  const findings: Finding[] = [];
  const source = readFileSync(resolve(ROOT, rel), 'utf8');
  const lowerSource = source.toLowerCase();
  // A week's Moon signs, sentence by sentence over the whole file, so that a sentence broken across lines, in a
  // comment too, still counts.
  const prose = source.replace(/^[ \t]*(?:\/\/+|\*(?![*/])|#+)[ \t]?/gm, '');
  for (const language of languages) {
    const { week } = WORDING[language];
    if (!week.key.test(lowerSource)) continue;
    for (const sentence of normalize(prose).split(/(?<=[.!?])\s+/)) {
      if (!week.gate.test(sentence)) continue;
      for (const match of sentence.matchAll(week.counts)) {
        if (!week.approved.includes(match[0])) findings.push({ where: `${rel} (${language} week)`, found: match[0] });
      }
    }
  }
  // Most files and most passages hold none of a language's keys; read each only in the languages that may apply.
  const read = languages.filter((language) => WORDING[language].keys.test(lowerSource));
  if (read.length === 0) return findings;
  for (const passage of passages(rel, source)) {
    const lower = passage.text.toLowerCase();
    const here = read.filter((language) => WORDING[language].keys.test(lower));
    if (here.length === 0) continue;
    const text = normalize(passage.text);
    const where = `${rel}:${passage.line}`;
    for (const language of here) {
      const wording = WORDING[language];
      if (wording.names.every((name) => name.test(text))) {
        for (const match of text.matchAll(wording.paces)) {
          if (wording.interval.includes(match[0])) continue;
          if (wording.bound.test(text.slice(Math.max(0, match.index - 30), match.index))) continue;
          findings.push({ where, found: match[0] });
        }
      }
      if (!wording.context.test(text)) continue;
      const shares = wording.shares.flatMap((pattern) => [...text.matchAll(pattern)].map((match) => match[0].trim()));
      if (shares.length === 0) continue;
      for (const found of shares) {
        if (!wording.approved.includes(found)) findings.push({ where, found });
      }
      for (const match of text.matchAll(wording.intervals)) {
        if (!wording.interval.includes(match[0])) findings.push({ where, found: match[0] });
      }
    }
  }
  return [...new Map(findings.map((finding) => [`${finding.where} ${finding.found}`, finding])).values()];
}

const learnI18n = resolve(ROOT, 'src/content/learn-i18n');
const LOCALES = readdirSync(learnI18n).filter((name) => statSync(join(learnI18n, name)).isDirectory());
const translatedLearn = (locale: string) => files(join(learnI18n, locale));
const isMoonPage = (rel: string) => /\/(?:placements\/moon-in-[a-z]+|planets\/moon)\.mdx$/u.test(rel);
const wordingFor = (locale: string) => (LANGUAGES as readonly string[]).includes(locale) ? WORDING[locale as Language] : undefined;

/** The answer to a FAQ question in a page's source, its quotes and escapes undone. */
function answer(rel: string, question: RegExp): string | undefined {
  const source = readFileSync(resolve(ROOT, rel), 'utf8');
  for (const match of source.matchAll(/^\s+-?\s*q: (["'])((?:\\.|(?!\1).)*)\1,?\n\s+a: (["'])((?:\\.|(?!\3).)*)\3/gmu)) {
    if (question.test(match[2])) return match[4].replace(/\\(.)/gu, '$1');
  }
  return undefined;
}

describe('the pages say it one way', () => {
  it('uses the approved wording, in every language, wherever source under src/ puts a share or a stay on the Moon in a sign', () => {
    const source = files(resolve(ROOT, 'src'));
    expect(source.length).toBeGreaterThan(1000);
    expect(source.flatMap((rel) => scan(rel))).toEqual([]);
  });

  it('has approved wording for every language with translated Learn pages', () => {
    const findings = LOCALES.filter((locale) => !wordingFor(locale)).flatMap((locale) => translatedLearn(locale)
      .filter(isMoonPage)
      .map((rel) => ({ where: rel, found: `no approved wording for "${locale}" in this test yet` })));
    expect(findings).toEqual([]);
  });

  it('answers the birth time question with the figure on every Moon placement page', () => {
    const pages = [
      ...files(resolve(ROOT, 'src/content/learn/placements')).map((rel) => ({ rel, wording: WORDING.en })),
      ...LOCALES.flatMap((locale) => translatedLearn(locale).map((rel) => ({ rel, wording: wordingFor(locale) }))),
    ].filter(({ rel }) => /\/placements\/moon-in-[a-z]+\.mdx$/u.test(rel));
    expect(pages.filter(({ rel }) => rel.startsWith('src/content/learn/'))).toHaveLength(12);
    for (const { rel, wording } of pages) {
      expect(wording, `${rel}: no approved wording for its language in this test`).toBeDefined();
      const given = answer(rel, wording!.birthTime);
      expect(given, `${rel}: the birth time question`).toBeDefined();
      expect(normalize(given!), rel).toContain(wording!.approved[0]);
      expect(normalize(given!), rel).toContain(wording!.interval[0]);
    }
  });

  it('answers the birth time question with the figure on the Moon sign calculator in every language', () => {
    for (const language of LANGUAGES) {
      const rel = language === 'en' ? 'src/pages/moon-sign/index.astro' : `src/pages/${language}/moon-sign/index.astro`;
      const given = answer(rel, WORDING[language].birthTime);
      expect(given, `${rel}: the birth time question`).toBeDefined();
      expect(normalize(given!), rel).toContain(WORDING[language].approved[0]);
      expect(normalize(given!), rel).toContain(WORDING[language].interval[0]);
    }
  });

  it('gives the due week its four Moon signs on every baby zodiac page and in every catalog', () => {
    for (const language of LANGUAGES) {
      const page = language === 'en' ? 'src/pages/baby-zodiac/index.astro' : `src/pages/${language}/baby-zodiac/index.astro`;
      for (const rel of [page, `src/lib/i18n/ui/${language}.ts`]) {
        expect(normalize(readFileSync(resolve(ROOT, rel), 'utf8')), rel).toContain(WORDING[language].week.approved[0]);
      }
    }
  });

  it('gives the void-of-course page the same stay, and the thirteen voids a month it makes', () => {
    const given = answer('src/pages/void-of-course-moon/index.astro', /How long does the void-of-course Moon last/u);
    expect(normalize(given!)).toContain(`every ${WORDING.en.interval[0]}, so there are about thirteen voids a month`);
  });
});
