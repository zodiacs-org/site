/*
 * How often the birth date alone settles the Moon sign (ZOD-501).
 *
 * The question "Do I need my birth time to know my Moon sign?" is answered on
 * every Moon placement page, the Moon's own Learn page, the Moon sign
 * calculator and the birth chart guide. They once gave five different figures
 * (two in three, two in five, a third, just over half, one day in three).
 * This test computes the figure once and holds every page to one wording.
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
 *
 * The scan. Any passage of English source under src/ (src/ai-tools/ and
 * tests aside), and of the translated Learn pages, that speaks of the Moon
 * changing sign and puts a share on it must use the approved phrases of its
 * language, and if it gives the interval, the approved interval. A Moon
 * placement or Moon planet page in a language with no approved wording here
 * fails until the wording is added. The translated calculator pages
 * (src/pages/{es,fr,it,pt,ru}/moon-sign/) are outside the scan for now.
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

const signAt = (t: number) => Math.floor(bodyLongitude('Moon', new Date(t)) / 30);

interface Count {
  days: number;
  changeDays: number;
}

/** Local days 1 January `from` to 31 December `to` at a fixed offset from UTC, and how many hold a Moon sign change. */
function countChangeDays(from: number, to: number, offsetHours = 0): Count {
  const start = Date.UTC(from, 0, 1) - offsetHours * HOUR;
  const end = Date.UTC(to + 1, 0, 1) - offsetHours * HOUR;
  let sign = signAt(start);
  let days = 0;
  let changeDays = 0;
  for (let midnight = start; midnight < end; midnight += DAY) {
    const next = signAt(midnight + DAY);
    const step = (next - sign + 12) % 12;
    if (step > 1) throw new Error(`The Moon passed ${step} signs in the day from ${new Date(midnight).toISOString()}.`);
    days += 1;
    changeDays += step;
    sign = next;
  }
  return { days, changeDays };
}

const settledShare = ({ days, changeDays }: Count) => 1 - changeDays / days;
const meanInterval = ({ days, changeDays }: Count) => days / changeDays;

/** What each wording means, as a range. */
const SETTLED_RANGE = [0.5, 0.6] as const; // "a little over half"
const CHANGE_RANGE = [0.4, 0.5] as const; // "a little under half"
const INTERVAL_RANGE = [2.2, 2.35] as const; // "about two and a quarter days"

describe('how often the birth date alone settles the Moon sign', () => {
  it('computes on the DE440 pack', () => {
    expect(defaultEphemeris().name).toBe('de440');
  });

  const long = countChangeDays(1900, 2100);
  const living = countChangeDays(1950, 2030);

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

  it('gives every time zone the same number of change days, give or take one at each end', () => {
    for (const offset of [-12, 5.5, 14]) {
      const local = countChangeDays(1950, 2030, offset);
      expect(local.days).toBe(living.days);
      expect(Math.abs(local.changeDays - living.changeDays)).toBeLessThanOrEqual(2);
    }
  });
});

// The scan of the pages.

interface Wording {
  /** A passage is about the Moon changing sign when it matches. */
  context: RegExp;
  /** Every way of putting a share on it; each match must be one of `approved`. */
  shares: RegExp[];
  approved: string[];
  /** Every way of giving the Moon's interval; each match in a passage with a share must be `interval`. */
  intervals: RegExp;
  interval: string;
}

const WORDING: Record<'en' | 'es', Wording> = {
  en: {
    context: /\bmoon\b[^.]{0,120}?\b(?:changes?|changing|moves?|enters?|switch(?:es)?|spends?|visits?)\b[^.]{0,100}?\bsigns?\b|\b(?:switch|boundary|changeover|crossover|transition|change) days?\b|\bsign changes?\b/u,
    shares: [
      /\b(?:one|two|three|four)(?:\s+[a-z]+){0,2}\s+(?:in|out of)\s+(?:two|three|four|five|ten)\b/gu,
      /\b(?:one|two|three|four)-in-(?:two|three|four|five|ten)\b/gu,
      /\b(?:a|one|the remaining|the other|remaining)\s+third\b/gu,
      /\btwo[- ]thirds\b/gu,
      /\b(?:(?:just|a little|slightly|well|nearly|almost|about|roughly|around)\s+)?(?:over|under|more than|less than)\s+half\b/gu,
      /\b(?:about|roughly|around|nearly|almost)\s+half\b/gu,
      /\b(?:most|the majority)(?:\s+of)?(?:\s+the)?\s+(?:birthdays|birth dates|dates|days|people|time)\b/gu,
      /\bfor most\b/gu,
      // A frequency word counts when it is about the date: "usually not", "usually the date is enough".
      /\b(?:usually|mostly|generally|almost always|nearly always)\b(?=[^.]{0,40}\b(?:dates?|birthdays?|enough|settles?|decides?|answers?|not|no)\b)/gu,
      /\b\d{1,3}(?:\.\d+)?\s?(?:%|percent|per cent)/gu,
    ],
    approved: ['a little over half', 'a little under half'],
    intervals: /\b(?:two and a (?:half|quarter)|two or three|two to three|a couple of|\d+(?:\.\d+)?|two|three)\s+days\b|\b\d+(?:\.\d+)?\s+hours\b/gu,
    interval: 'two and a quarter days',
  },
  es: {
    context: /\bluna\b[^.]{0,120}?\b(?:cambia|cambiar|pasa|avanza|entra)\b[^.]{0,100}?\bsignos?\b|\bd[ií]as? de (?:cambio|transici[oó]n)\b|\bcambios? de signo\b/u,
    shares: [
      /\b(?:uno|una|unos|unas|dos|tres|cuatro)(?:\s+[a-záéíóúñ]+){0,2}\s+de cada\s+(?:dos|tres|cuatro|cinco|diez)\b/gu,
      /\b(?:un|el)\s+tercio\b/gu,
      /\bdos tercios\b/gu,
      /(?:\b(?:algo|un poco|poco|apenas|casi|justo)\s+)?\b(?:más|menos)\s+de la mitad\b/gu,
      /\b(?:cerca de|alrededor de|aproximadamente)\s+la mitad\b/gu,
      /\bla mayor(?:ía| parte)\b/gu,
      /\b(?:por lo general|normalmente|casi siempre)\b/gu,
      /\b\d{1,3}(?:,\d+)?\s?(?:%|por ciento)/gu,
    ],
    approved: ['algo más de la mitad', 'algo menos de la mitad'],
    intervals: /\bdos días y (?:medio|cuarto)\b|\b(?:dos o tres|dos a tres|\d+(?:,\d+)?|dos|tres)\s+(?:días|horas)\b/gu,
    interval: 'dos días y cuarto',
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

/** A file's passages: each frontmatter line and each paragraph of a Markdown file, each line of anything else. */
function passages(rel: string, text: string): { line: number; text: string }[] {
  const lines = text.split('\n');
  if (!/\.mdx?$/u.test(rel)) return lines.map((line, index) => ({ line: index + 1, text: line }));
  const out: { line: number; text: string }[] = [];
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

const normalize = (text: string) => text.toLowerCase().replace(/[‘’]/gu, "'").replace(/\s+/gu, ' ');

interface Finding {
  where: string;
  found: string;
}

function scan(rel: string, wording: Wording): Finding[] {
  const findings: Finding[] = [];
  for (const passage of passages(rel, readFileSync(resolve(ROOT, rel), 'utf8'))) {
    const text = normalize(passage.text);
    if (!wording.context.test(text)) continue;
    const shares = wording.shares.flatMap((pattern) => [...text.matchAll(pattern)].map((match) => match[0].trim()));
    if (shares.length === 0) continue;
    const where = `${rel}:${passage.line}`;
    for (const found of shares) {
      if (!wording.approved.includes(found)) findings.push({ where, found });
    }
    for (const match of text.matchAll(wording.intervals)) {
      if (match[0] !== wording.interval) findings.push({ where, found: match[0] });
    }
  }
  return findings;
}

const learnI18n = resolve(ROOT, 'src/content/learn-i18n');
const LOCALES = readdirSync(learnI18n).filter((name) => statSync(join(learnI18n, name)).isDirectory());
const translatedLearn = (locale: string) => files(join(learnI18n, locale));
const isMoonPage = (rel: string) => /\/(?:placements\/moon-in-[a-z]+|planets\/moon)\.mdx$/u.test(rel);

describe('the pages say it one way', () => {
  it('uses the approved wording wherever English source puts a share on the Moon changing sign', () => {
    const english = files(resolve(ROOT, 'src')).filter((rel) => !rel.startsWith('src/content/learn-i18n/'));
    expect(english.length).toBeGreaterThan(1000);
    expect(english.flatMap((rel) => scan(rel, WORDING.en))).toEqual([]);
  });

  it('uses the approved wording on the translated Learn pages', () => {
    const findings = LOCALES.flatMap((locale) => {
      const wording = WORDING[locale as keyof typeof WORDING];
      if (wording) return translatedLearn(locale).flatMap((rel) => scan(rel, wording));
      return translatedLearn(locale).filter(isMoonPage).map((rel) => ({ where: rel, found: `no approved wording for "${locale}" in this test yet` }));
    });
    expect(findings).toEqual([]);
  });

  it('answers the birth time question with the figure on every Moon placement page', () => {
    const pages = [
      ...files(resolve(ROOT, 'src/content/learn/placements')).map((rel) => ({ rel, wording: WORDING.en })),
      ...LOCALES.flatMap((locale) => translatedLearn(locale).map((rel) => ({ rel, wording: WORDING[locale as keyof typeof WORDING] }))),
    ].filter(({ rel }) => /\/placements\/moon-in-[a-z]+\.mdx$/u.test(rel));
    expect(pages.filter(({ rel }) => rel.startsWith('src/content/learn/'))).toHaveLength(12);
    for (const { rel, wording } of pages) {
      expect(wording, `${rel}: no approved wording for its language in this test`).toBeDefined();
      const answer = readFileSync(resolve(ROOT, rel), 'utf8').match(/^\s+- q: "[^"]*(?:birth time|hora de nacimiento)[^"]*"\n\s+a: "([^"]+)"/mu)?.[1];
      expect(answer, `${rel}: the birth time question`).toBeDefined();
      expect(normalize(answer!), rel).toContain(wording!.approved[0]);
      expect(normalize(answer!), rel).toContain(wording!.interval);
    }
  });
});
