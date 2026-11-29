/*
 * Mars's path against the sky through its 2027 retrograde, for the loop
 * plate on the retrogrades hub (src/components/sky/RetrogradeLoopPlate.astro,
 * geometry in src/lib/retrograde-loop.ts):
 *
 *   node scripts/build-retrograde-loop.mjs           →  src/data/retrograde-loop.json
 *   node scripts/build-retrograde-loop.mjs --check   (fails when the file is stale)
 *
 * The window is sky.json's Mars retrograde that stations on 2027-01-10, the
 * next Mars retrograde after the plate was drawn (2026-11-28). Mars has the
 * widest loop of the planets the hub lists: its retrograde runs about 20
 * degrees, and it moves several degrees north of the ecliptic and back
 * while it does, so the path opens into a loop instead of running back over
 * itself. The span drawn is the window's shadow as sky.json records it, from
 * the day Mars first reaches the degree it later stations direct at to the
 * day it passes its retrograde station degree for the last time.
 *
 * Positions are geocentric, apparent, on the ecliptic of date, sampled daily
 * at 00:00 UTC, with the two stations (sky.json's instants) and the shadow's
 * ends as samples of their own:
 *   - longitude: the engine's bodyLongitude on its DE440 pack, the same call
 *     sky.json's stations and the hub table's station degrees come from;
 *   - latitude: astronomy-engine, Ecliptic(GeoVector(body, date, true)),
 *     the true ecliptic of date (the engine computes no latitude).
 *
 * Refuses to write unless the sampled path turns exactly at sky.json's two
 * stations, on the UTC days NASA's table (src/data/nasa-event-instants.json)
 * gives for them. No timestamp, so a rebuild is byte-identical and
 * `--check` holds. Rerun it whenever sky.json is rebuilt.
 */
import './lib/deltat-install.mjs';
import '../src/lib/engine/server-de440.mjs';
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import * as Astronomy from 'astronomy-engine';
import { defaultEphemeris } from '@zodiacs/engine';
import { bodyLongitude } from '@zodiacs/engine/internal';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = resolve(root, 'src/data/retrograde-loop.json');
const check = process.argv.includes('--check');

const PLANET = 'Mars';
/** The UTC day the chosen window stations retrograde (sky.json's `from`). */
const STATION_DAY = '2027-01-10';
const DAY = 86_400_000;

const backend = defaultEphemeris();
if (backend.name !== 'de440' || !backend.de440.opened) {
  throw new Error('The engine must open its default DE440 pack to build the retrograde loop.');
}

const sky = JSON.parse(await readFile(resolve(root, 'src/data/sky.json'), 'utf8'));
const nasa = JSON.parse(await readFile(resolve(root, 'src/data/nasa-event-instants.json'), 'utf8'));
const window = sky.retrogrades.find((r) => r.planet === PLANET && r.from.startsWith(STATION_DAY));
if (!window || !window.to || !window.preShadowStart || !window.postShadowEnd) {
  throw new Error(`build-retrograde-loop: sky.json has no closed ${PLANET} retrograde stationing on ${STATION_DAY}`);
}

const round = (v, places) => Number(v.toFixed(places));
function sample(t) {
  const date = new Date(t);
  const lat = Astronomy.Ecliptic(Astronomy.GeoVector(PLANET, date, true)).elat;
  return [date.toISOString(), round(bodyLongitude(PLANET, date), 5), round(lat, 5)];
}

const from = Date.parse(window.preShadowStart);
const to = Date.parse(window.postShadowEnd);
const rx = Date.parse(window.from);
const direct = Date.parse(window.to);
const times = new Set([from, to, rx, direct]);
for (let t = Math.ceil(from / DAY) * DAY; t < to; t += DAY) times.add(t);
const samples = [...times].sort((a, b) => a - b).map(sample);

// Refuse to write a path that does not turn where the site says it does.
const problems = [];
const turns = [];
for (let i = 1; i < samples.length - 1; i += 1) {
  const a = samples[i][1] - samples[i - 1][1];
  const b = samples[i + 1][1] - samples[i][1];
  if (a * b < 0) turns.push(samples[i][0]);
}
if (turns.join() !== [window.from, window.to].join()) {
  problems.push(`the path turns at ${turns.join(', ') || 'no sample'}, not at sky.json's stations ${window.from} and ${window.to}`);
}
for (const [type, at] of [['retrograde', window.from], ['direct', window.to]]) {
  const row = nasa.stations.find((s) => s.body === PLANET && s.type === type && Math.abs(Date.parse(s.nasa) - Date.parse(at)) < 2 * DAY);
  if (!row) problems.push(`NASA's table has no ${PLANET} ${type} station near ${at}`);
  else if (row.nasa.slice(0, 10) !== at.slice(0, 10)) problems.push(`NASA dates the ${type} station ${row.nasa}, sky.json ${at}`);
}
for (let i = 1; i < samples.length; i += 1) {
  if (Date.parse(samples[i][0]) - Date.parse(samples[i - 1][0]) > DAY) problems.push(`gap before ${samples[i][0]}`);
  if (Math.abs(samples[i][1] - samples[i - 1][1]) > 1.5) problems.push(`jump before ${samples[i][0]}`);
}
if (problems.length) {
  console.error(`build-retrograde-loop: validation failed:\n  ${problems.join('\n  ')}`);
  process.exit(1);
}

const payload = {
  source: 'scripts/build-retrograde-loop.mjs',
  planet: PLANET,
  frame: 'geocentric apparent ecliptic of date; longitude from the engine (DE440), latitude from astronomy-engine',
  stations: { retrograde: window.from, direct: window.to },
  span: { from: window.preShadowStart, to: window.postShadowEnd },
  columns: ['utc', 'longitude', 'latitude'],
  samples,
};
// One sample per line keeps the file small and its diffs readable.
const text = `${JSON.stringify(payload, null, 2).replace(/\[\n\s+("[^"]+"),\n\s+(-?[\d.]+),\n\s+(-?[\d.]+)\n\s+\]/gu, '[$1, $2, $3]')}\n`;

if (check) {
  const committed = await readFile(out, 'utf8').catch(() => '');
  if (committed !== text) {
    console.error('build-retrograde-loop: src/data/retrograde-loop.json is stale; run node scripts/build-retrograde-loop.mjs');
    process.exit(1);
  }
  console.log(`build-retrograde-loop: ${samples.length} samples up to date`);
} else {
  await writeFile(out, text);
  console.log(`build-retrograde-loop: ${samples.length} samples → src/data/retrograde-loop.json`);
}
