/**
 * Replays the horoscope program over a range of anchor dates, as the daily
 * workflow would build each one, and checks every edition: the renderer's own
 * validator with replay, the independent copy verifier, the assistant window
 * around each date, and, on the dated readings (today, tomorrow, love,
 * career), publishable status, the word floor without filler, no dash, and
 * each house theme named at most once from HOUSE_THEME_ONCE_FROM on. No today
 * reading dated NEW_DAILY_LINES_FROM or later may be the day before's, nor open
 * with its first sentence, and no tomorrow, love or career reading dated
 * MOON_LED_LINES_FROM or later; the count of such repeats is printed for all four.
 *
 * Not a CI gate: it is the proof for a renderer change and the tool for the
 * next clash. It never writes the committed program or window. Each dated
 * sentence must also start with a capital and not repeat its opening verb
 * after a semicolon or ", then", as src/lib/horoscope-program.test.ts asks of
 * its fixtures.
 *
 *   npx vite-node --script scripts/verify-horoscope-range.ts -- \
 *     --from 2026-12-10 --through 2027-12-31 \
 *     [--dump <file>] [--show 2027-05-09:career:gemini,virgo]
 *
 * --dump writes one line per anchor date (JSON Lines, oldest first), so two
 * runs can be compared with cmp or diff. --show prints the passages of the
 * named readings (signs optional, comma separated; repeatable).
 */
import '../src/lib/engine/server-de440.mjs';
import { writeFile } from 'node:fs/promises';
import { HOUSE_THEME, type Daily } from '../src/lib/daily';
import * as renderer from '../src/lib/horoscope-program';
import {
  HOROSCOPE_WORD_BOUNDS,
  buildHoroscopeProgram,
  validateHoroscopeProgramAgainstInput,
  type BuildHoroscopeProgramInput,
  type HoroscopeProgram,
  type HoroscopeProgramEvent,
  type HoroscopeSurface,
} from '../src/lib/horoscope-program';
import { buildHoroscopeWindow, windowProblems } from '../src/ai-tools/horoscope/window';
import { computeDailySnapshot } from './daily-snapshot-lib.mjs';
import {
  HOROSCOPE_REPO_ROOT,
  computeHoroscopeEdition,
  yearlyEvents,
} from './horoscope-program-files';
import { verifyHoroscopeProgramCopy } from './independent-copy-verifier';

const DATED_SURFACES = ['today', 'tomorrow', 'love', 'career'] as const;
const PADDING = /the useful test is to|Let this be the thread to follow|Treat the timing as an invitation|If a theme does not match your circumstances|Bring the symbolism down/u;
const DASH = /[\u2013\u2014]/u;
const ALTERNATE_FRAME = /^First, |; preparing ahead keeps the decision|\. As part of that preparation, /u;
/** The renderer's gate, when it has one; without one every dated reading is held to it. */
const GATE = (renderer as { HOUSE_THEME_ONCE_FROM?: string }).HOUSE_THEME_ONCE_FROM ?? null;
/** From these reading dates on a dated reading must be new; without one in the renderer, repeats are only counted. */
const NEW_LINES = (renderer as { NEW_DAILY_LINES_FROM?: string }).NEW_DAILY_LINES_FROM ?? null;
const MOON_LED_LINES = (renderer as { MOON_LED_LINES_FROM?: string }).MOON_LED_LINES_FROM ?? null;
const newFrom = (surface: (typeof DATED_SURFACES)[number]) => (surface === 'today' ? NEW_LINES : MOON_LED_LINES);

function option(name: string): string | undefined {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

function options(name: string): string[] {
  return process.argv.flatMap((value, index) => (value === name ? [process.argv[index + 1]] : []));
}

function addDays(date: string, amount: number): string {
  const value = new Date(`${date}T00:00:00.000Z`);
  value.setUTCDate(value.getUTCDate() + amount);
  return value.toISOString().slice(0, 10);
}

function isoWeekDates(anchorDate: string): string[] {
  const value = new Date(`${anchorDate}T00:00:00.000Z`);
  const day = value.getUTCDay() || 7;
  const monday = addDays(anchorDate, 1 - day);
  return Array.from({ length: 7 }, (_, index) => addDays(monday, index));
}

function isCalendarDate(value: string | undefined): value is string {
  return Boolean(value && /^\d{4}-\d{2}-\d{2}$/u.test(value) && addDays(value, 0) === value);
}

const from = option('--from');
const through = option('--through');
const dumpPath = option('--dump');
if (!isCalendarDate(from) || !isCalendarDate(through) || from > through) {
  console.error('usage: verify-horoscope-range.ts --from YYYY-MM-DD --through YYYY-MM-DD [--dump file] [--show date:surface[:sign,...]]');
  process.exit(2);
}

const snapshots = new Map<string, Promise<Daily>>();
const snapshot = (date: string): Promise<Daily> => {
  if (!snapshots.has(date)) snapshots.set(date, computeDailySnapshot(date, HOROSCOPE_REPO_ROOT) as Promise<Daily>);
  return snapshots.get(date)!;
};
const catalogs: { 2026: HoroscopeProgramEvent[]; 2027: HoroscopeProgramEvent[] } = {
  2026: await yearlyEvents(2026),
  2027: await yearlyEvents(2027),
};

/** The same input computeHoroscopeEdition builds, from cached snapshots and catalogs. */
async function editionInput(anchorDate: string): Promise<BuildHoroscopeProgramInput> {
  const dates = [...new Set([anchorDate, addDays(anchorDate, 1), ...isoWeekDates(anchorDate)])].sort();
  return {
    anchorDate,
    dailySnapshots: await Promise.all(dates.map(snapshot)),
    yearlyEvents: catalogs[2027],
    yearlyEvents2026: catalogs[2026],
  };
}

const failures: Array<{ date: string; rule: string; detail: string }> = [];
const fail = (date: string, rule: string, detail: string) => failures.push({ date, rule, detail });
/** A reading's first sentence, without the day word or the alternate frame's "First, ". */
const openingLine = (text: string): string => text.split(/(?<=[.!?])\s+/u)[0].replace(/^(?:Today|First), /u, '');

// The cached input must be the one the committed program is built from.
{
  const reference = await computeHoroscopeEdition(from);
  const cached = buildHoroscopeProgram(await editionInput(from));
  if (JSON.stringify(reference.program) !== JSON.stringify(cached)) {
    console.error(`verify-horoscope-range: the cached input for ${from} does not reproduce computeHoroscopeEdition`);
    process.exit(1);
  }
}

const anchors: string[] = [];
for (let date = from; date <= through; date = addDays(date, 1)) anchors.push(date);
const programs = new Map<string, HoroscopeProgram>();
const minimumWords = new Map<HoroscopeSurface, number>();
let repeatedTheme = 0;
let repeatedBeforeGate = 0;
let alternateFrames = 0;
let datedReadings = 0;
const repeats = new Map(DATED_SURFACES.map((surface) => [surface, { whole: 0, opening: 0 }]));

for (const date of [addDays(from, -1), ...anchors, addDays(through, 1)]) {
  const input = await editionInput(date);
  const program = buildHoroscopeProgram(input);
  programs.set(date, program);
  if (date < from || date > through) continue;

  for (const violation of validateHoroscopeProgramAgainstInput(input, program)) {
    fail(date, `validator:${violation.ruleId}`, `${violation.path}: ${violation.message}`);
  }
  for (const violation of verifyHoroscopeProgramCopy(program)) {
    fail(date, `verifier:${violation.ruleId}`, `${violation.path}: ${violation.message}`);
  }
  const dayBefore = programs.get(addDays(date, -1))!;
  for (const entry of program.signs) {
    const before = dayBefore.signs.find(({ sign }) => sign === entry.sign)!.readings;
    for (const [surface, reading] of Object.entries(entry.readings) as Array<[HoroscopeSurface, typeof entry.readings.today]>) {
      if (reading.status === 'publishable') {
        minimumWords.set(surface, Math.min(minimumWords.get(surface) ?? Infinity, reading.wordCount));
      }
    }
    for (const surface of DATED_SURFACES) {
      const reading = entry.readings[surface];
      const path = `${entry.sign}.${surface}`;
      datedReadings += 1;
      if (reading.status !== 'publishable') { fail(date, 'range:STATUS', `${path} is ${reading.status}`); continue; }
      if (reading.wordCount < HOROSCOPE_WORD_BOUNDS[surface].min) {
        fail(date, 'range:WORDS', `${path} has ${reading.wordCount} words`);
      }
      if (PADDING.test(reading.text)) fail(date, 'range:PADDING', `${path} carries a filler sentence`);
      const since = newFrom(surface);
      const mustBeNew = since !== null && reading.period.from >= since;
      if (reading.text === before[surface].text) {
        repeats.get(surface)!.whole += 1;
        if (mustBeNew) fail(date, 'range:SAME-READING', `${path} is the day before's`);
      }
      if (openingLine(reading.text) === openingLine(before[surface].text)) {
        repeats.get(surface)!.opening += 1;
        if (mustBeNew) fail(date, 'range:SAME-OPENING', `${path} opens as the day before did: ${openingLine(reading.text)}`);
      }
      if (DASH.test(reading.text)) fail(date, 'range:DASH', `${path} has an em or en dash`);
      for (const { text } of reading.passages) {
        if (/^[a-z]|[.!?]\s+[a-z]/u.test(text)) fail(date, 'range:CAPITAL', `${path} has a sentence that starts in lower case`);
        for (const sentence of text.split(/(?<=[.!?])\s+/u)) {
          const opening = sentence.match(/^([A-Za-z]+)/u)?.[1]?.toLowerCase();
          const followUps = [...sentence.matchAll(/(?:;|, then)\s+([a-z]+)/gu)].map((match) => match[1]);
          if (opening && followUps.includes(opening)) fail(date, 'range:FOLLOW-UP-VERB', `${path} repeats "${opening}": ${sentence}`);
        }
      }
      if ((surface === 'today' || surface === 'tomorrow') && ALTERNATE_FRAME.test(reading.passages[0]?.text ?? '')) {
        alternateFrames += 1;
      }
      const text = reading.text.toLocaleLowerCase('en');
      const repeated = Object.entries(HOUSE_THEME)
        .filter(([, theme]) => text.split(theme.toLocaleLowerCase('en')).length > 2)
        .map(([house]) => house);
      if (!repeated.length) continue;
      if (GATE && reading.period.from < GATE) { repeatedBeforeGate += 1; continue; }
      repeatedTheme += 1;
      fail(date, 'range:THEME-REPEATED', `${path} names house ${repeated.join(', ')} more than once`);
    }
  }
}

for (const date of anchors) {
  try {
    const window = buildHoroscopeWindow(date, [-1, 0, 1].map((offset) => programs.get(addDays(date, offset))!));
    for (const problem of windowProblems(window)) fail(date, 'window', problem);
  } catch (error) {
    fail(date, 'window', error instanceof Error ? error.message : String(error));
  }
}

if (dumpPath) {
  await writeFile(dumpPath, anchors.map((date) => `${JSON.stringify(programs.get(date))}\n`).join(''));
}

for (const request of options('--show')) {
  const [date, surface, signs] = request.split(':');
  const program = programs.get(date) ?? buildHoroscopeProgram(await editionInput(date));
  const wanted = signs ? signs.split(',') : null;
  for (const entry of program.signs) {
    if (wanted && !wanted.includes(entry.sign)) continue;
    const reading = entry.readings[surface as HoroscopeSurface];
    console.log(`\n${date} ${entry.sign} ${surface} (${reading.wordCount} words)`);
    reading.passages.forEach((item, index) => console.log(`  P${index + 1}: ${item.text}`));
  }
}

const byRule = new Map<string, number>();
for (const item of failures) byRule.set(item.rule, (byRule.get(item.rule) ?? 0) + 1);
const failedDates = [...new Set(failures.map((item) => item.date))];
console.log(`\nverify-horoscope-range: ${from} to ${through}, ${anchors.length} anchor dates, ${datedReadings} dated readings`);
console.log(`  house-theme gate: ${GATE ?? 'none in this renderer (every dated reading checked)'}`);
console.log(`  readings naming a house theme twice: ${repeatedTheme}${GATE ? ` (before the gate, not counted: ${repeatedBeforeGate})` : ''}`);
console.log(`  alternate-frame today/tomorrow readings: ${alternateFrames}`);
console.log(`  a new reading every day, by its own date: ${DATED_SURFACES.map((surface) => `${surface} ${newFrom(surface) ? `from ${newFrom(surface)}` : 'only counted'}`).join(', ')}`);
console.log(`  same reading as the day before, of ${anchors.length * 12} each: ${[...repeats].map(([surface, count]) => `${surface} ${count.whole}`).join(', ')}`);
console.log(`  same first sentence as the day before: ${[...repeats].map(([surface, count]) => `${surface} ${count.opening}`).join(', ')}`);
console.log(`  minimum words: ${[...minimumWords].map(([surface, count]) => `${surface} ${count}`).join(', ')}`);
if (!failures.length) {
  console.log('  OK: no validator, verifier, window, word-floor, filler, dash, sentence-case, follow-up-verb, repeated-theme or day-before failure');
  process.exit(0);
}
const dateList = (dates: string[]) => (dates.length > 12 ? `${dates.slice(0, 12).join(', ')}, ...` : dates.join(', '));
console.log(`  ${failures.length} failure(s) on ${failedDates.length} date(s): ${dateList(failedDates)}`);
for (const [rule, count] of [...byRule].sort()) {
  const ruleFailures = failures.filter((item) => item.rule === rule);
  const dates = [...new Set(ruleFailures.map((item) => item.date))];
  console.log(`\n  ${rule}: ${count} on ${dates.length} date(s): ${dateList(dates)}`);
  for (const item of ruleFailures.slice(0, 8)) console.log(`    ${item.date} ${item.detail}`);
  if (ruleFailures.length > 8) console.log('    ...');
}
process.exit(1);
