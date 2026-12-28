#!/usr/bin/env node
/**
 * ZOD-565 staging tool: writes yearbook-2027/chapters-2027.{json,md}, the twelve
 * Russian chapters of the 2027 almanac, from the committed sky data, and holds
 * them to it.
 *
 *   node docs/i18n/staging/ru/build-chapters.mjs          write the files
 *   node docs/i18n/staging/ru/build-chapters.mjs --check  fail on any drift
 *
 * Inputs (read only): src/data/sky.json (retrograde stations), eclipses.json,
 * ingresses.json (slow planet sign changes) and sun-ingresses.json (the Sun's
 * season for each month), plus the Russian templates in
 * yearbook-2027/ics-print-labels.json and almanac-words.json. Every chapter
 * line is also compared with the English chapters (en-chapters-2027.snapshot.json),
 * date by date, so no event is added, dropped or moved. Plain node, no network,
 * nothing under src/ is imported or written.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..', '..', '..', '..');
const read = (path) => JSON.parse(readFileSync(path, 'utf8'));
const data = (name) => read(join(root, 'src', 'data', name));
const dir = join(here, 'yearbook-2027');

const YEAR = 2027;
const words = read(join(dir, 'almanac-words.json'));
const labels = read(join(dir, 'ics-print-labels.json'));
const snapshot = read(join(dir, 'en-chapters-2027.snapshot.json'));
const { signs, months } = words.forms;
const shared = labels.sharedSky;

const sky = data('sky.json');
const ingresses = data('ingresses.json');
const eclipses = data('eclipses.json');
const sun = data('sun-ingresses.json');

const inYear = (iso) => iso.startsWith(`${YEAR}-`);
const dayOf = (iso) => iso.slice(0, 10);
const ruDate = (day) => `${Number(day.slice(8, 10))} ${months[Number(day.slice(5, 7)) - 1].gen}`;
const planet = (name) => labels.planets[name];

// The month's season sign, as src/lib/yearbook/edition.ts names it (read, not copied).
const edition = readFileSync(join(root, 'src', 'lib', 'yearbook', 'edition.ts'), 'utf8');
const seasonSigns = [...edition.match(/MONTH_SEASON_SIGNS = \[([\s\S]*?)\] as const/)[1].matchAll(/'([a-z]+)'/g)].map((m) => m[1]);
if (seasonSigns.length !== 12) throw new Error('MONTH_SEASON_SIGNS must hold twelve signs');

const lines = Array.from({ length: 12 }, () => []);
const push = (day, kind, key, title, en) => {
  const month = day === null ? 0 : Number(day.slice(5, 7)) - 1;
  lines[month].push({ date: day, when: day === null ? shared.retrograde.underWay : ruDate(day), kind, key, title, en });
};

for (const e of eclipses.eclipses.filter((x) => inYear(x.peak))) {
  const title = shared.eclipse.title.replace('{kind}', shared.eclipse.kind[e.kind]).replace('{type}', shared.eclipse.type[e.type]);
  push(dayOf(e.peak), 'eclipse', `eclipse-${e.peak}`, title, `${e.kind[0].toUpperCase()}${e.kind.slice(1)} ${e.type} eclipse`);
}

for (const r of sky.retrogrades.filter((x) => x.to >= `${YEAR}-01-01` && x.from < `${YEAR + 1}-01-01`)) {
  const id = `retrograde-${r.planet}-${r.from}`;
  const name = planet(r.planet);
  if (!inYear(r.from)) push(null, 'retrograde', `${id}|under-way`, shared.retrograde.underWayLine.replace('{planet:gen}', labels.planetsGen[r.planet]), `${r.planet} retrograde`);
  if (inYear(r.from)) push(dayOf(r.from), 'station', `${id}|${r.from}`, shared.retrograde.stationLine.replace('{planet}', name).replace('{label}', shared.retrograde.stationRetrograde), `${r.planet} turns retrograde`);
  if (inYear(r.to)) push(dayOf(r.to), 'station', `${id}|${r.to}`, shared.retrograde.stationLine.replace('{planet}', name).replace('{label}', shared.retrograde.stationDirect), `${r.planet} turns direct`);
}

const SLOW = ['Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto'];
for (const w of ingresses.windows.filter((x) => SLOW.includes(x.planet) && inYear(x.from))) {
  const title = shared.ingress.title.replace('{planet}', planet(w.planet)).replace('{sign:gen}', signs[w.sign].gen);
  push(dayOf(w.from), 'ingress', `ingress-${w.planet}-${w.from}`, title, `${w.planet} enters ${w.sign[0].toUpperCase()}${w.sign.slice(1)}`);
}

for (const month of lines) month.sort((a, b) => (a.date ?? '').localeCompare(b.date ?? '') || a.key.localeCompare(b.key));

// The Sun's season: the sign it holds longest in each month, and where it changes.
const monthStart = (m) => Date.UTC(YEAR, m, 1);
const seasonOf = (m) => {
  const from = monthStart(m);
  const to = monthStart(m + 1);
  let best = null;
  for (const w of sun.windows) {
    const overlap = Math.min(to, Date.parse(w.to)) - Math.max(from, Date.parse(w.from));
    if (overlap > 0 && (!best || overlap > best.overlap)) best = { sign: w.sign, overlap };
  }
  const change = sun.windows.find((w) => inYear(w.from) && Number(w.from.slice(5, 7)) === m + 1);
  return { sign: best.sign, enters: change ? { sign: change.sign, day: dayOf(change.from), at: change.from } : null };
};

const problems = [];
const chapters = lines.map((month, index) => {
  const season = seasonOf(index);
  if (season.sign !== seasonSigns[index]) problems.push(`month ${index + 1}: the Sun holds ${season.sign} longest, edition.ts says ${seasonSigns[index]}`);
  const key = `${YEAR}-${String(index + 1).padStart(2, '0')}`;
  return {
    index,
    key,
    name: months[index].nom,
    season: { sign: season.sign, label: words.season.replace('{sign:gen}', signs[season.sign].gen) },
    sunEnters: season.enters && {
      sign: season.enters.sign,
      day: season.enters.day,
      text: `Солнце входит в знак ${signs[season.enters.sign].gen}: ${ruDate(season.enters.day)} (UTC).`,
    },
    quiet: month.length === 0 ? words.chapterQuiet : null,
    lines: month.map(({ date, when, title }) => ({ date, when, title })),
  };
});

// Hold the Russian lines to the English chapters, line for line.
const english = snapshot.lines.map((l) => `${l.month}|${l.date ?? 'under-way'}|${l.title}`);
const russian = lines.flatMap((month, i) => month.map((l) => `${i + 1}|${l.date ?? 'under-way'}|${l.en}`));
if (JSON.stringify(english) !== JSON.stringify(russian)) {
  problems.push(`chapters differ from the English twin:\n  en: ${english.join('\n      ')}\n  ru: ${russian.join('\n      ')}`);
}
if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(1);
}

const header = {
  draft: true,
  locale: 'ru',
  ticket: 'ZOD-565',
  route: '/ru/2027-yearbook/#chapters',
  year: YEAR,
  verifiedAgainst: ['src/data/sky.json', 'src/data/eclipses.json', 'src/data/ingresses.json', 'src/data/sun-ingresses.json', 'src/lib/yearbook/edition.ts (MONTH_SEASON_SIGNS)'],
  dates: 'UTC days, as the page prints them before a reader\'s own clock is known',
};
const json = `${JSON.stringify({ _meta: header, chapters }, null, 2)}\n`;

const md = [
  '---',
  'draft: true',
  "locale: 'ru'",
  'ticket: ZOD-565',
  'route: /ru/2027-yearbook/#chapters',
  `title: «Двенадцать глав»`,
  '---',
  '',
  '# Двенадцать глав',
  '',
  words.chaptersLede,
  '',
  `Ключ к меткам: ${words.ribbonKey.solar}; ${words.ribbonKey.lunar}; ${words.ribbonKey.mercury}.`,
  '',
  ...chapters.flatMap((c) => [
    `## ${c.index + 1}. ${c.name}, ${c.season.label[0].toLowerCase()}${c.season.label.slice(1)}`,
    '',
    ...(c.sunEnters ? [c.sunEnters.text, ''] : []),
    ...(c.quiet ? [c.quiet] : c.lines.map((l) => (l.date === null ? `- ${l.when} ${l.title}` : `- ${l.when}: ${l.title}`))),
    '',
  ]),
].join('\n');

const outputs = [[join(dir, 'chapters-2027.json'), json], [join(dir, 'chapters-2027.md'), md]];
if (process.argv.includes('--check')) {
  const stale = outputs.filter(([path, text]) => { try { return readFileSync(path, 'utf8') !== text; } catch { return true; } });
  if (stale.length) { console.error(`stale: ${stale.map(([p]) => p).join(', ')}`); process.exit(1); }
  console.log('chapters: up to date, 12 chapters, held to the English twin and the sky data');
} else {
  for (const [path, text] of outputs) writeFileSync(path, text);
  console.log(`chapters written: ${lines.flat().length} lines in 12 chapters`);
}
