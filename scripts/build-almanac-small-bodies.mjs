/*
 * The Almanac's monthly small bodies data: Chiron, Ceres, Pallas, Juno and
 * Vesta, and the two Black Moon Liliths, for one calendar month (UTC).
 *
 *   node scripts/build-almanac-small-bodies.mjs --month 2026-12
 *       →  src/data/almanac-small-bodies-2026-12.json
 *   node scripts/build-almanac-small-bodies.mjs --check
 *       (rebuilds every month already committed and fails when one is stale)
 *
 * What it reads, all from @zodiacs/engine 3.0.0 on its shipped DE440 pack
 * (src/lib/engine/server-de440.mjs):
 *
 *   - the five minor bodies from @zodiacs/engine/minor-bodies, new in 3.0.0:
 *     apparent geocentric places on the true ecliptic and equinox of date,
 *     from tables fitted to NASA JPL Horizons;
 *   - "Black Moon Lilith", the mean lunar apogee, and "True Black Moon
 *     Lilith", the osculating lunar apogee new in 3.0.0, from
 *     @zodiacs/engine/calc.
 *
 * What it works out itself: the engine's station and crossing searches cover
 * the Sun, the Moon and the planets, not these points, so the stations (the
 * longitude speed changing sign) and the sign changes here are found by a
 * scan of the engine's positions, daily for the slow points and every six
 * hours for True Black Moon Lilith, then narrowed by bisection to under a
 * second. Times are written to the whole minute, rounded down, and
 * longitudes to four decimals of a degree, so a rebuild is byte-identical.
 * Sampling can miss two events inside one step; none of these points turns
 * that fast.
 *
 * Each body also carries its next event after the month, searched up to 550
 * days ahead, for the article's "come back" line. The file carries no
 * generation timestamp, so `--check` holds.
 */
import '../src/lib/engine/server-de440.mjs';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { ENGINE_VERSION, defaultEphemeris } from '@zodiacs/engine';
import { calc } from '@zodiacs/engine/calc';
import { MINOR_BODY_NAMES, minorBodyPositions } from '@zodiacs/engine/minor-bodies';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dataDir = resolve(root, 'src/data');
const FILE = /^almanac-small-bodies-(\d{4}-\d{2})\.json$/u;
const check = process.argv.includes('--check');
const monthArg = process.argv.indexOf('--month');
const month = monthArg === -1 ? null : process.argv[monthArg + 1];

const SIGN_SLUGS = [
  'aries', 'taurus', 'gemini', 'cancer', 'leo', 'virgo',
  'libra', 'scorpio', 'sagittarius', 'capricorn', 'aquarius', 'pisces',
];
const MEAN_LILITH = 'Black Moon Lilith';
const TRUE_LILITH = 'True Black Moon Lilith';
const BODIES = [...MINOR_BODY_NAMES, MEAN_LILITH, TRUE_LILITH];
const DAY = 86_400_000;
const MINUTE = 60_000;
const LOOKAHEAD_DAYS = 550;

const backend = defaultEphemeris();
if (backend.name !== 'de440' || !backend.de440.opened) {
  throw new Error('The engine must open its DE440 pack to build the small bodies table.');
}
if (!ENGINE_VERSION.startsWith('3.')) {
  throw new Error(`The small bodies table needs @zodiacs/engine 3.x; found ${ENGINE_VERSION}.`);
}

const round4 = (value) => Math.round(value * 10_000) / 10_000;
const wrap = (degrees) => ((degrees % 360) + 360) % 360;
/** The signed shorter way from b to a, in degrees. */
const signedGap = (a, b) => ((a - b + 540) % 360) - 180;

/** One point's longitude and daily speed at an instant (ms since the epoch). */
function place(body, ms) {
  const iso = new Date(ms).toISOString();
  if (body === MEAN_LILITH || body === TRUE_LILITH) {
    const result = calc({ body, time: iso });
    if (result.status !== 'ok') throw new Error(`${body} at ${iso}: ${result.status}`);
    return { lon: result.lon, speed: result.speeds.lon };
  }
  const [position] = minorBodyPositions(iso, [body]);
  if (position.flags.length) throw new Error(`${body} at ${iso} left the DE440 pack: ${position.flags.join(', ')}`);
  return { lon: position.lon, speed: position.speed };
}

/** The instant in (lo, hi] where f changes sign, to under a second. */
function bisect(f, lo, hi) {
  const negative = f(lo) < 0;
  let a = lo;
  let b = hi;
  while (b - a > 500) {
    const mid = (a + b) / 2;
    if ((f(mid) < 0) === negative) a = mid; else b = mid;
  }
  return b;
}

const toMinute = (ms) => new Date(Math.floor(ms / MINUTE) * MINUTE).toISOString().replace(':00.000Z', 'Z');

function snapshot(body, ms) {
  const { lon, speed } = place(body, ms);
  return {
    lon: round4(lon),
    sign: SIGN_SLUGS[Math.floor(wrap(lon) / 30)],
    degree: round4(wrap(lon) % 30),
    retrograde: speed < 0,
  };
}

/** Stations and sign changes of one point in (from, to], in order. */
function eventsBetween(body, from, to) {
  const step = body === TRUE_LILITH ? DAY / 4 : DAY;
  const found = [];
  let before = place(body, from);
  let beforeAt = from;
  for (let t = from + step; t <= to; t += step) {
    const now = place(body, t);
    if ((before.speed < 0) !== (now.speed < 0)) {
      const at = bisect((ms) => place(body, ms).speed, beforeAt, t);
      const there = place(body, at);
      found.push({
        at,
        kind: 'station',
        direction: now.speed < 0 ? 'retrograde' : 'direct',
        lon: round4(there.lon),
        sign: SIGN_SLUGS[Math.floor(wrap(there.lon) / 30)],
        degree: round4(wrap(there.lon) % 30),
      });
    }
    const signBefore = Math.floor(wrap(before.lon) / 30);
    const signNow = Math.floor(wrap(now.lon) / 30);
    if (signBefore !== signNow) {
      // The boundary crossed: the start of the later sign going forward, of the earlier one going back.
      const forward = signedGap(now.lon, before.lon) > 0;
      const boundary = (forward ? signNow : signBefore) * 30;
      const at = bisect((ms) => signedGap(place(body, ms).lon, boundary), beforeAt, t);
      found.push({
        at,
        kind: 'sign',
        from: SIGN_SLUGS[signBefore],
        to: SIGN_SLUGS[signNow],
        retrograde: !forward,
      });
    }
    before = now;
    beforeAt = t;
  }
  return found
    .sort((a, b) => a.at - b.at)
    .map((event) => ({ ...event, at: toMinute(event.at) }));
}

function build(monthSlug) {
  const match = /^(\d{4})-(\d{2})$/u.exec(monthSlug ?? '');
  if (!match) throw new Error('Pass --month YYYY-MM.');
  const year = Number(match[1]);
  const monthIndex = Number(match[2]) - 1;
  if (monthIndex < 0 || monthIndex > 11) throw new Error('Pass --month YYYY-MM.');
  const from = Date.UTC(year, monthIndex, 1);
  const to = Date.UTC(year, monthIndex + 1, 1);
  const days = Math.round((to - from) / DAY);

  const [sample] = minorBodyPositions(new Date(from).toISOString(), [MINOR_BODY_NAMES[0]]);
  const bodies = BODIES.map((body) => {
    const next = eventsBetween(body, to, to + LOOKAHEAD_DAYS * DAY)[0] ?? null;
    return {
      body,
      start: snapshot(body, from),
      end: snapshot(body, to),
      events: eventsBetween(body, from, to),
      next,
    };
  });

  // Both Liliths at 00:00 UTC on each day of the month and on the first of the next.
  const lilith = [];
  let widest = 0;
  for (let d = 0; d <= days; d += 1) {
    const ms = from + d * DAY;
    const real = place(TRUE_LILITH, ms).lon;
    const mean = place(MEAN_LILITH, ms).lon;
    widest = Math.max(widest, Math.abs(signedGap(real, mean)));
    lilith.push({ date: new Date(ms).toISOString().slice(0, 10), true: round4(real), mean: round4(mean) });
  }
  // Where the two share a longitude: the true one passing the mean one.
  const meetings = [];
  const gapAt = (ms) => signedGap(place(TRUE_LILITH, ms).lon, place(MEAN_LILITH, ms).lon);
  for (let t = from; t < to; t += DAY / 4) {
    if ((gapAt(t) < 0) !== (gapAt(t + DAY / 4) < 0)) meetings.push(toMinute(bisect(gapAt, t, t + DAY / 4)));
  }

  return {
    month: monthSlug,
    from: new Date(from).toISOString(),
    to: new Date(to).toISOString(),
    engine: ENGINE_VERSION,
    ephemeris: sample.ephemeris.name,
    zodiac: 'tropical',
    frame: 'apparent geocentric, true ecliptic and equinox of date',
    bodies,
    lilith: {
      days: lilith,
      meetings,
      widestGapDegrees: Math.round(widest * 10) / 10,
    },
  };
}

const text = (payload) => `${JSON.stringify(payload, null, 2)}\n`;
const fileFor = (monthSlug) => resolve(dataDir, `almanac-small-bodies-${monthSlug}.json`);

if (check) {
  const months = (await readdir(dataDir)).map((name) => FILE.exec(name)?.[1]).filter(Boolean).sort();
  if (!months.length) throw new Error('build-almanac-small-bodies: no month is committed.');
  for (const monthSlug of months) {
    const committed = await readFile(fileFor(monthSlug), 'utf8');
    if (committed !== text(build(monthSlug))) {
      console.error(`build-almanac-small-bodies: ${monthSlug} is stale; run node scripts/build-almanac-small-bodies.mjs --month ${monthSlug}`);
      process.exit(1);
    }
  }
  console.log(`build-almanac-small-bodies: ${months.length} month(s) up to date`);
} else {
  const payload = build(month);
  await mkdir(dataDir, { recursive: true });
  await writeFile(fileFor(month), text(payload));
  console.log(`build-almanac-small-bodies: ${payload.bodies.length} points → src/data/almanac-small-bodies-${month}.json`);
}
