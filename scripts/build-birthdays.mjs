/*
 * Precomputes the per-date facts behind the 366 /birthday/ pages.
 *
 *   node scripts/build-birthdays.mjs                 →  src/data/birthdays-precise.json
 *   node scripts/build-birthdays.mjs --check         (fails when either file is stale; writes nothing)
 *   node scripts/build-birthdays.mjs --write-frozen  (also rewrites src/data/birthdays.json)
 *
 * src/data/birthdays.json: for every calendar date, the sun sign (checked
 * across 1940 to 2030 at that date's noon UTC) and the sun's degree span
 * across those years. Dates that ever contain a sign ingress get a per-year
 * cusp table instead of a flat sign: for each year the day is either wholly
 * one sign or splits at the ingress minute, and the table records which
 * ("a", "b", or the "HH:MM" UTC ingress time that day). Feb 29 is computed
 * from leap years only. The template renders these receipts; prose lives in
 * src/content/birthdays/.
 *
 * birthdays.json is frozen. The AI tools and the published developer plugin
 * bundle it byte for byte, so the first pass recomputes it on astronomy-engine,
 * as it always has, and fails when the result differs from the committed
 * file. Only --write-frozen rewrites it, which is a release decision; a
 * rewrite keeps the previous date when the facts are unchanged.
 *
 * src/data/birthdays-precise.json is read by the website's birthday pages
 * only (src/lib/birthday-degrees.ts): the same three noon-UTC longitudes
 * (lonMin, lonMax, now.lon) to six decimals, and the cusp dates' year
 * tables, computed on the engine's DE440 pack like sun-ingresses.json. The
 * engine is loaded after the frozen pass, so that pass runs on
 * astronomy-engine alone. Each ingress is bisected inside its UTC day to
 * sub-millisecond precision (27 steps, under 0.7 ms), so a crossing near a
 * minute boundary lands in the right minute and still agrees with
 * sun-ingresses.json on every shared year. The DE440 pass fails unless it agrees
 * with the frozen file: the same cusp dates and sign pairs, the same noon
 * Moon signs, every longitude within 0.0061° of its 0.01° copy and every
 * ingress within two minutes of the frozen one. It also fails unless each of
 * the 1,098 stored longitudes prints, through the site's formatLongitude, the
 * sign, degree and arcminute of the longitude it was rounded from. Nothing is
 * written until both passes hold, so --write-frozen never leaves the two files
 * out of step. The file carries no timestamp, so a rebuild is byte-identical
 * and --check holds.
 */
import { deltaT } from './lib/deltat-install.mjs';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import {
  MakeTime, GeoVector, RotateVector, Rotation_EQJ_ECT, EclipticGeoMoon, SetDeltaTFunction,
} from 'astronomy-engine';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = resolve(root, 'src/data/birthdays.json');
const outPrecise = resolve(root, 'src/data/birthdays-precise.json');
const CHECK = process.argv.includes('--check');
const WRITE_FROZEN = process.argv.includes('--write-frozen');
if (CHECK && WRITE_FROZEN) {
  console.error('build-birthdays: --check writes nothing, so it cannot take --write-frozen');
  process.exit(1);
}
await mkdir(dirname(out), { recursive: true });

const YEAR_FROM = 1940;
const YEAR_TO = 2030;
// Frozen birthdays.json receipt year (AI bundle release decision; update only with --write-frozen).
const FROZEN_NOW_YEAR = 2026;
// Website "This year" receipt year for birthdays-precise.json; refresh yearly with sky.json without cutting an AI bundle release.
const SITE_NOW_YEAR = 2026;
// Pinned release metadata for the frozen src/data/birthdays.json bundled into
// the AI tools and published developer plugin; update only with --write-frozen.
const FROZEN_GENERATED = '2026-10-07';
const FROZEN_SHA256 = '65c095a55b061fd07b2d5d8860506974399046028c2da051ff706e3255e7b954';
// Pinned zodiacs-deltat/1 table from the release that produced the frozen
// birthdays.json so routine engine clock updates do not break the frozen drift
// gate; --write-frozen switches the frozen pass to the currently installed
// engine's deltaT.
const FROZEN_DELTAT = Object.freeze({
  version: '2026-09-24',
  digest: '6371988c510a1c6c',
  from: 1941,
  observedTo: 61307,
  predictedTo: 61680,
  knots: Object.freeze([
    2482, 48, 47, 50, 49, 51, 50, 48, 45, 45,
    42, 40, 39, 36, 35, 28, 33, 49, 50, 48,
    43, 42, 47, 56, 71, 80, 89, 87, 90, 98,
    99, 106, 114, 111, 100, 98, 106, 101, 106, 95,
    84, 79, 79, 83, 55, 53, 45, 50, 48, 56,
    71, 74, 81, 86, 81, 84, 66, 68, 50, 36,
    26, 21, 17, 10, 12, 16, 30, 31, 32, 29,
    25, 28, 31, 37, 36, 46, 49, 38, 25, 14,
    0, -7, -9, -2, -4, -3, 9, 10, 7, 1, -5,
  ]),
  seg1935: Object.freeze({ y0: 24.16, y1: 24.43, m0: -0.0004394198823364434, m1: 0.16574985497058423 }),
  seg1940: Object.freeze({ y0: 24.43, y1: 27.05, m0: 0.16574985497058423, m1: -0.09856 }),
});

const frozenDeltaT = (() => {
  const yearOfMjd = (mjd) => 2000 + (mjd - 51544.5) / 365.25;
  const longTerm = (yr) => {
    const t = (yr - 1825) / 100;
    return 36.525 * (0.89 * t * t + (30 / Math.PI) * Math.cos((Math.PI * t) / 7.5));
  };
  const longTermRate = (yr) => {
    const t = (yr - 1825) / 100;
    return 0.36525 * (1.78 * t - 4 * Math.sin((Math.PI * t) / 7.5));
  };
  const obs = yearOfMjd(FROZEN_DELTAT.observedTo);
  const pred = yearOfMjd(FROZEN_DELTAT.predictedTo);
  const kv = [];
  let total = 0;
  for (const step of FROZEN_DELTAT.knots) kv.push((total += step) / 100);
  const years = kv.length - 5;
  const kx = [];
  for (let i = 0; i < years; i += 1) kx.push(FROZEN_DELTAT.from + i);
  for (let k = 0; k < 5; k += 1) kx.push(obs + (k * (pred - obs)) / 4);
  const slope = (kv[years + 4] - kv[years]) / (pred - obs);
  const last = kx.length - 1;
  return (ut) => {
    const t = 2000 + ut / 365.25;
    if (t < 1935) throw new RangeError(`frozenDeltaT out of 1935..2030 range: ${t}`);
    if (t < 1941) {
      const x0 = t < 1940 ? 1935 : 1940;
      const h = 5;
      const a = x0 + h - t;
      const b = t - x0;
      const { y0, y1, m0, m1 } = t < 1940 ? FROZEN_DELTAT.seg1935 : FROZEN_DELTAT.seg1940;
      return (m0 * a ** 3 + m1 * b ** 3) / (6 * h) + (y0 / h - (m0 * h) / 6) * a + (y1 / h - (m1 * h) / 6) * b;
    }
    if (t <= kx[last]) {
      const i = t < obs ? Math.floor(t - 1941) : last - 4 + Math.min(3, Math.floor((4 * (t - obs)) / (pred - obs)));
      return kv[i] + ((t - kx[i]) * (kv[i + 1] - kv[i])) / (kx[i + 1] - kx[i]);
    }
    const g = t - pred;
    return kv[last] + slope * 15 * (1 - Math.exp(-g / 15)) + longTerm(t) - longTerm(pred) - longTermRate(pred) * g;
  };
})();

if (!WRITE_FROZEN) SetDeltaTFunction(frozenDeltaT);

// Mirrors src/lib/signs.ts SIGN_SLUGS order (scripts can't import the TS
// module; keep in sync by hand).
const SIGN_SLUGS = [
  'aries', 'taurus', 'gemini', 'cancer', 'leo', 'virgo',
  'libra', 'scorpio', 'sagittarius', 'capricorn', 'aquarius', 'pisces',
];

const MONTHS = [
  'january', 'february', 'march', 'april', 'may', 'june',
  'july', 'august', 'september', 'october', 'november', 'december',
];
const DAYS_IN_MONTH = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

function lonAt(body, date) {
  const t = MakeTime(date);
  if (body === 'Moon') {
    const lon = EclipticGeoMoon(t).lon;
    return ((lon % 360) + 360) % 360;
  }
  const vec = GeoVector(body, t, true);
  const ecl = RotateVector(Rotation_EQJ_ECT(t), vec);
  const lon = (Math.atan2(ecl.y, ecl.x) * 180) / Math.PI;
  return ((lon % 360) + 360) % 360;
}

const signAt = (date) => SIGN_SLUGS[Math.floor(lonAt('Sun', date) / 30) % 12];
const isLeap = (y) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
const utc = (y, m, d, hh = 0, mm = 0) => new Date(Date.UTC(y, m - 1, d, hh, mm));

function yearsFor(month, day) {
  const all = [];
  for (let y = YEAR_FROM; y <= YEAR_TO; y++) {
    if (month === 2 && day === 29 && !isLeap(y)) continue;
    all.push(y);
  }
  return all;
}

// Bisect the ingress instant within one UTC day; returns "HH:MM". The
// instant itself is kept by (year, destination sign) so DE440 is checked
// against astronomy-engine on exact instants, even across a midnight boundary.
const frozenIngress = new Map(); // "y:sign" -> ms
function ingressTime(y, m, d, destSign) {
  let lo = utc(y, m, d).getTime();
  let hi = lo + 86400_000;
  const startSign = signAt(new Date(lo));
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    if (signAt(new Date(mid)) === startSign) lo = mid; else hi = mid;
  }
  frozenIngress.set(`${y}:${destSign}`, hi);
  const at = new Date(hi);
  const hh = String(at.getUTCHours()).padStart(2, '0');
  const mm = String(at.getUTCMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

// ---- pass 1: which calendar dates ever contain an ingress? -----------------
// The sun ingress near each boundary drifts across a ~3-day window over the
// leap cycle; sweep every date's day-start/day-end signs per year.
console.log('scanning boundary windows…');
const cuspDates = new Map(); // "m-d" -> { a, b, years: {} }
for (let m = 1; m <= 12; m++) {
  for (let d = 1; d <= DAYS_IN_MONTH[m - 1]; d++) {
    // Cheap prefilter: only dates within ±3 days of a multiple-of-30 sun
    // longitude (checked at noon in one year) can straddle an ingress.
    const probe = lonAt('Sun', utc(2000, m, d, 12));
    const distToBoundary = Math.min(probe % 30, 30 - (probe % 30));
    if (distToBoundary > 4) continue;

    const years = yearsFor(m, d);
    const table = {};
    let a = null;
    let b = null;
    let varies = false;
    for (const y of years) {
      const s0 = signAt(utc(y, m, d));
      const s1 = signAt(new Date(utc(y, m, d).getTime() + 86400_000 - 1000));
      if (s0 === s1) {
        table[y] = s0;
      } else {
        a = s0;
        b = s1;
        table[y] = ingressTime(y, m, d, s1);
        varies = true;
      }
    }
    const flat = new Set(Object.values(table).filter((v) => !v.includes(':')));
    if (!varies && flat.size <= 1) continue; // one sign every year — not a cusp date
    // Fill a/b if the split rows never fired but years disagree wholesale.
    if (a === null) {
      const seen = [...flat];
      const ia = SIGN_SLUGS.indexOf(seen[0]);
      const ib = SIGN_SLUGS.indexOf(seen[1]);
      [a, b] = (ib === (ia + 1) % 12) ? [seen[0], seen[1]] : [seen[1], seen[0]];
    }
    const years2 = {};
    for (const [y, v] of Object.entries(table)) {
      years2[y] = v === a ? 'a' : v === b ? 'b' : v;
    }
    cuspDates.set(`${m}-${d}`, { a, b, years: years2 });
  }
}
console.log(`  ${cuspDates.size} cusp dates found`);

// ---- pass 2: per-date facts -------------------------------------------------
const effectiveNowYear = (refYear, m, d, years) => (
  m === 2 && d === 29 && !isLeap(refYear)
    ? [...years].reverse().find((y) => y <= refYear + 2)
    : refYear
);

console.log('computing per-date facts…');
const days = {};
// The same longitudes to four decimals on astronomy-engine, and every noon
// sample, kept only for the report's comparison with DE440.
const precise = {};
const noonLon = new Map(); // "slug:year" -> degrees
const round4 = (v) => Math.round(v * 10_000) / 10_000;
for (let m = 1; m <= 12; m++) {
  for (let d = 1; d <= DAYS_IN_MONTH[m - 1]; d++) {
    const slug = `${MONTHS[m - 1]}-${d}`;
    const years = yearsFor(m, d);

    // Degree span across years at noon UTC, unwrapped around the first value
    // so the 0° Aries wrap can't produce a bogus [0, 360] span.
    const ref = lonAt('Sun', utc(years[0], m, d, 12));
    noonLon.set(`${slug}:${years[0]}`, ref);
    let lonMin = ref;
    let lonMax = ref;
    for (const y of years.slice(1)) {
      let lon = lonAt('Sun', utc(y, m, d, 12));
      noonLon.set(`${slug}:${y}`, lon);
      while (lon - ref > 180) lon -= 360;
      while (ref - lon > 180) lon += 360;
      lonMin = Math.min(lonMin, lon);
      lonMax = Math.max(lonMax, lon);
    }

    const entry = {
      month: m,
      day: d,
      lonMin: Math.round(lonMin * 100) / 100,
      lonMax: Math.round(lonMax * 100) / 100,
      now: null,
    };

    // "This year" receipt (Feb 29 uses the nearest leap year).
    const nowYear = effectiveNowYear(FROZEN_NOW_YEAR, m, d, years);
    const nowNoon = utc(nowYear, m, d, 12);
    const nowLon = lonAt('Sun', nowNoon);
    const siteNowYearAe = effectiveNowYear(SITE_NOW_YEAR, m, d, years);
    const siteNowLonAe = siteNowYearAe === nowYear ? nowLon : lonAt('Sun', utc(siteNowYearAe, m, d, 12));
    precise[slug] = {
      lonMin: round4(lonMin),
      lonMax: round4(lonMax),
      nowLon: round4(nowLon),
      siteNowLon: round4(siteNowLonAe),
    };
    entry.now = {
      year: nowYear,
      lon: Math.round(nowLon * 100) / 100,
      moonSign: SIGN_SLUGS[Math.floor(lonAt('Moon', nowNoon) / 30) % 12],
    };

    const cusp = cuspDates.get(`${m}-${d}`);
    if (cusp) {
      entry.cusp = cusp;
    } else {
      const sign = signAt(utc(2000, m, d, 12));
      // Safety: the flat sign must hold at both ends of the range.
      const early = signAt(utc(years[0], m, d, 12));
      const late = signAt(utc(years[years.length - 1], m, d, 12));
      if (early !== sign || late !== sign) {
        throw new Error(`${slug}: sign varies (${early}/${sign}/${late}) but not flagged as cusp`);
      }
      entry.sign = sign;
    }

    days[slug] = entry;
  }
}

// ---- self-validation --------------------------------------------------------
const problems = [];
const count = Object.keys(days).length;
if (count !== 366) problems.push(`expected 366 dates, got ${count}`);
if (days['july-7']?.sign !== 'cancer') problems.push('anchor: july-7 should be cancer');
if (days['february-29']?.sign !== 'pisces') problems.push('anchor: february-29 should be pisces');
if (!days['march-20']?.cusp && !days['march-21']?.cusp) problems.push('anchor: march 20/21 should carry a cusp table');
const cuspCount = Object.values(days).filter((e) => e.cusp).length;
if (cuspCount < 12 || cuspCount > 48) problems.push(`implausible cusp-date count ${cuspCount}`);
for (const [slug, e] of Object.entries(days)) {
  const span = e.lonMax - e.lonMin;
  if (span < 0 || span > 2.5) problems.push(`${slug}: degree span ${span.toFixed(2)} out of range`);
  if (e.cusp) {
    const ia = SIGN_SLUGS.indexOf(e.cusp.a);
    const ib = SIGN_SLUGS.indexOf(e.cusp.b);
    if (ib !== (ia + 1) % 12) problems.push(`${slug}: cusp pair ${e.cusp.a}/${e.cusp.b} not adjacent`);
    for (const v of Object.values(e.cusp.years)) {
      if (v !== 'a' && v !== 'b' && !/^\d{2}:\d{2}$/.test(v)) problems.push(`${slug}: bad cusp year value ${v}`);
    }
  } else if (!SIGN_SLUGS.includes(e.sign)) {
    problems.push(`${slug}: bad sign ${e.sign}`);
  }
  if (!SIGN_SLUGS.includes(e.now.moonSign)) problems.push(`${slug}: bad moon sign`);
}
if (problems.length) {
  console.error('✗ validation failed:');
  for (const p of problems) console.error('  -', p);
  process.exit(1);
}

for (const [slug, p] of Object.entries(precise)) {
  const e = days[slug];
  // The four-decimal values must round to the published ones.
  for (const [a, b] of [[p.lonMin, e.lonMin], [p.lonMax, e.lonMax], [p.nowLon, e.now.lon]]) {
    if (Math.abs(a - b) > 0.0051) problems.push(`${slug}: precise ${a} does not round to ${b}`);
  }
}
if (problems.length) {
  console.error('✗ validation failed:');
  for (const p of problems) console.error('  -', p);
  process.exit(1);
}

// ---- the frozen file ----------------------------------------------------------
// The recomputed facts must be the committed file byte for byte. Only
// --write-frozen rewrites it, keeping the previous date when the facts are
// unchanged, and only at the end, once the DE440 pass has held too.
const frozenText = (generated) => `${JSON.stringify({
  generated,
  yearRange: [YEAR_FROM, YEAR_TO],
  nowYear: FROZEN_NOW_YEAR,
  days,
}, null, 1)}\n`;
const committedText = await readFile(out, 'utf8').catch(() => '');
const committedSha = createHash('sha256').update(committedText).digest('hex');
let committed = null;
try { committed = JSON.parse(committedText); } catch { /* first run */ }
let pendingFrozenText = null; // what --write-frozen writes once every check holds
let pendingFrozenGenerated = null;
if (committed && committedText === frozenText(FROZEN_GENERATED) && committedSha === FROZEN_SHA256) {
  console.log(`✓ src/data/birthdays.json holds: ${count} dates, ${cuspCount} with per-year cusp tables`);
} else if (WRITE_FROZEN) {
  const sameFacts = committed
    && JSON.stringify(committed.days) === JSON.stringify(days)
    && committed.nowYear === FROZEN_NOW_YEAR
    && JSON.stringify(committed.yearRange) === JSON.stringify([YEAR_FROM, YEAR_TO]);
  const preservedGenerated = typeof committed?.generated === 'string' && /^\d{4}-\d{2}-\d{2}$/u.test(committed.generated)
    ? committed.generated
    : FROZEN_GENERATED;
  pendingFrozenGenerated = sameFacts ? preservedGenerated : new Date().toISOString().slice(0, 10);
  pendingFrozenText = frozenText(pendingFrozenGenerated);
  console.log('  src/data/birthdays.json differs from the recomputed file; --write-frozen rewrites it if the DE440 pass holds');
} else {
  const changed = Object.keys(days).filter((slug) => JSON.stringify(committed?.days?.[slug]) !== JSON.stringify(days[slug]));
  console.error('birthdays.json is bundled byte for byte into the AI tools; rebuilding it is a release decision');
  console.error(`  src/data/birthdays.json differs from the recomputed file (${changed.length > 0 ? `${changed.length} dates, first ${changed.slice(0, 5).join(', ')}` : 'header or layout'}); --write-frozen rewrites it once that release is decided`);
  process.exit(1);
}

// ---- DE440: the website's precise file ------------------------------------------
// Restore the installed engine's live clock and load DE440 only now, so the
// frozen pass above ran on astronomy-engine with the pinned release clock alone.
SetDeltaTFunction(deltaT);
await import('../src/lib/engine/server-de440.mjs');
const { defaultEphemeris, setDefaultEphemeris } = await import('@zodiacs/engine');
const { bodyLongitude } = await import('@zodiacs/engine/internal');
const backend = defaultEphemeris();
if (backend.name !== 'de440' || !backend.de440.opened) {
  throw new Error('The engine must open its default DE440 pack to build birthdays-precise.json.');
}
const engineVersion = JSON.parse(await readFile(resolve(root, 'node_modules/@zodiacs/engine/package.json'), 'utf8')).version;

const DAY = 86400_000;
const signIndexAt = (date) => Math.floor(bodyLongitude('Sun', date) / 30);
const hhmm = (at) => `${String(at.getUTCHours()).padStart(2, '0')}:${String(at.getUTCMinutes()).padStart(2, '0')}`;

/** The Sun's sign entry inside one UTC day, bisected to sub-millisecond precision (< 0.7 ms). */
function ingressOnDay(start, prev) {
  let lo = start.getTime();
  let hi = lo + DAY;
  for (let i = 0; i < 27; i += 1) {
    const mid = (lo + hi) / 2;
    if (signIndexAt(new Date(mid)) !== prev) hi = mid; else lo = mid;
  }
  return new Date(hi);
}

// Pass 1 on DE440: the dates that ever contain an ingress, and its minute.
const de440Ingress = new Map(); // "y:sign" -> ms
const de440Cusps = new Map(); // "m-d" -> { a, b, years }
for (let m = 1; m <= 12; m++) {
  for (let d = 1; d <= DAYS_IN_MONTH[m - 1]; d++) {
    const probe = bodyLongitude('Sun', utc(2000, m, d, 12));
    if (Math.min(probe % 30, 30 - (probe % 30)) > 4) continue;
    const table = {};
    let a = null;
    let b = null;
    let varies = false;
    for (const y of yearsFor(m, d)) {
      const start = utc(y, m, d);
      const s0 = signIndexAt(start);
      const s1 = signIndexAt(new Date(start.getTime() + DAY));
      if (s0 === s1) {
        table[y] = SIGN_SLUGS[s0 % 12];
        continue;
      }
      const at = ingressOnDay(start, s0);
      // sun-ingresses.json would date an ingress this close to midnight to the next day.
      if (at.getTime() >= start.getTime() + DAY) throw new Error(`${y}-${m}-${d}: the ingress is within 0.02 s of midnight`);
      a = SIGN_SLUGS[s0 % 12];
      b = SIGN_SLUGS[s1 % 12];
      table[y] = hhmm(at);
      de440Ingress.set(`${y}:${b}`, at.getTime());
      varies = true;
    }
    const flat = new Set(Object.values(table).filter((v) => !v.includes(':')));
    if (!varies && flat.size <= 1) continue;
    if (a === null) {
      const seen = [...flat];
      const ia = SIGN_SLUGS.indexOf(seen[0]);
      const ib = SIGN_SLUGS.indexOf(seen[1]);
      [a, b] = (ib === (ia + 1) % 12) ? [seen[0], seen[1]] : [seen[1], seen[0]];
    }
    const years = {};
    for (const [y, v] of Object.entries(table)) years[y] = v === a ? 'a' : v === b ? 'b' : v;
    de440Cusps.set(`${m}-${d}`, { a, b, years });
  }
}

// Pass 2 on DE440: the three longitudes, and the noon Moon's sign as a check.
// Stored to six decimals, as people-degrees.json is; the computed values are
// kept to check what the stored ones print.
const wrap180 = (v) => ((v % 360) + 540) % 360 - 180;
const round6 = (v) => Math.round(v * 1_000_000) / 1_000_000;
const preciseDays = {};
const computed = new Map(); // slug -> { lonMin, lonMax, nowLon } before rounding
let noonGap = 0; // largest noon Sun difference from astronomy-engine, degrees
for (let m = 1; m <= 12; m++) {
  for (let d = 1; d <= DAYS_IN_MONTH[m - 1]; d++) {
    const slug = `${MONTHS[m - 1]}-${d}`;
    const years = yearsFor(m, d);
    const ref = bodyLongitude('Sun', utc(years[0], m, d, 12));
    let lonMin = ref;
    let lonMax = ref;
    for (const y of years) {
      let lon = bodyLongitude('Sun', utc(y, m, d, 12));
      noonGap = Math.max(noonGap, Math.abs(wrap180(lon - noonLon.get(`${slug}:${y}`))));
      while (lon - ref > 180) lon -= 360;
      while (ref - lon > 180) lon += 360;
      lonMin = Math.min(lonMin, lon);
      lonMax = Math.max(lonMax, lon);
    }
    const siteNowYear = effectiveNowYear(SITE_NOW_YEAR, m, d, years);
    const nowNoon = utc(siteNowYear, m, d, 12);
    const nowLon = bodyLongitude('Sun', nowNoon);
    const moonSign = SIGN_SLUGS[Math.floor(bodyLongitude('Moon', nowNoon) / 30) % 12];
    computed.set(slug, { lonMin, lonMax, nowLon, siteNowYear });
    const entry = {
      lonMin: round6(lonMin),
      lonMax: round6(lonMax),
      nowLon: round6(nowLon),
      nowMoon: moonSign,
      ...(siteNowYear !== SITE_NOW_YEAR ? { nowYear: siteNowYear } : {}),
    };
    const cusp = de440Cusps.get(`${m}-${d}`);
    if (cusp) entry.cusp = cusp;
    preciseDays[slug] = entry;
    if (siteNowYear === days[slug].now.year && moonSign !== days[slug].now.moonSign) {
      problems.push(`${slug}: the noon Moon is in ${moonSign} on DE440, ${days[slug].now.moonSign} in birthdays.json`);
    }
  }
}

// ---- DE440 against the frozen file ------------------------------------------------
// Where the ingress sits in the UTC day, in minutes: a whole day of the first
// sign puts it at the day's end or later, a whole day of the second at its start
// or earlier.
const minuteOfDay = (v) => (v === 'a' ? 1440 : v === 'b' ? 0 : Number(v.slice(0, 2)) * 60 + Number(v.slice(3)));
const frozenCuspDates = Object.keys(days).filter((slug) => days[slug].cusp);
const de440CuspDates = Object.keys(preciseDays).filter((slug) => preciseDays[slug].cusp);
if (de440CuspDates.join() !== frozenCuspDates.join()) {
  problems.push(`cusp dates differ: DE440 ${de440CuspDates.join(', ')}; birthdays.json ${frozenCuspDates.join(', ')}`);
}
const moved = []; // split years whose minute moved
const flips = []; // years that turned from a whole day to a split one, or back
let splitYears = 0;
const MAX_INGRESS_GAP_MS = 120_000;
let ingressGap = 0; // ms
for (const key of new Set([...frozenIngress.keys(), ...de440Ingress.keys()])) {
  const frozenMs = frozenIngress.get(key);
  const deMs = de440Ingress.get(key);
  if (frozenMs === undefined || deMs === undefined) {
    problems.push(`ingress ${key}: present in only one ephemeris pass`);
    continue;
  }
  const gapMs = Math.abs(deMs - frozenMs);
  ingressGap = Math.max(ingressGap, gapMs);
  if (gapMs > MAX_INGRESS_GAP_MS) {
    problems.push(`ingress ${key}: DE440 is ${(gapMs / 1000).toFixed(1)} s from astronomy-engine (limit ${MAX_INGRESS_GAP_MS / 1000} s)`);
  }
}
// Independently verify @zodiacs/engine's browser calculator backend ('astronomy-engine')
// stays strictly within MAX_INGRESS_GAP_MS (2 minutes) of DE440 on every 1940-2030 Sun crossing.
let browserIngressGap = 0; // ms
setDefaultEphemeris('astronomy-engine');
try {
  for (const [key, deMs] of de440Ingress) {
    const destSign = key.split(':')[1];
    const destIdx = SIGN_SLUGS.indexOf(destSign);
    const prevIdx = (destIdx + 11) % 12;
    let lo = deMs - MAX_INGRESS_GAP_MS;
    let hi = deMs + MAX_INGRESS_GAP_MS;
    if (signIndexAt(new Date(lo)) !== prevIdx || signIndexAt(new Date(hi)) !== destIdx) {
      problems.push(`ingress ${key}: browser engine backend crosses more than ${MAX_INGRESS_GAP_MS / 1000} s from DE440`);
      continue;
    }
    for (let i = 0; i < 18; i += 1) {
      const mid = (lo + hi) / 2;
      if (signIndexAt(new Date(mid)) !== prevIdx) hi = mid; else lo = mid;
    }
    browserIngressGap = Math.max(browserIngressGap, Math.abs(hi - deMs));
  }
} finally {
  setDefaultEphemeris('de440');
}
for (const [slug, p] of Object.entries(preciseDays)) {
  const e = days[slug];
  const pairs = [['lonMin', p.lonMin, e.lonMin], ['lonMax', p.lonMax, e.lonMax]];
  if ((p.nowYear ?? SITE_NOW_YEAR) === e.now.year) pairs.push(['now.lon', p.nowLon, e.now.lon]);
  for (const [name, a, b] of pairs) {
    if (Math.abs(wrap180(a - b)) > 0.0061) problems.push(`${slug}: ${name} ${a} on DE440 is more than 0.0061° from ${b}`);
  }
  if (!p.cusp || !e.cusp) continue;
  if (p.cusp.a !== e.cusp.a || p.cusp.b !== e.cusp.b) {
    problems.push(`${slug}: DE440 pairs ${p.cusp.a} with ${p.cusp.b}, birthdays.json ${e.cusp.a} with ${e.cusp.b}`);
  }
  const ia = SIGN_SLUGS.indexOf(p.cusp.a);
  if (SIGN_SLUGS.indexOf(p.cusp.b) !== (ia + 1) % 12) problems.push(`${slug}: cusp pair ${p.cusp.a}/${p.cusp.b} not adjacent`);
  for (const year of new Set([...Object.keys(e.cusp.years), ...Object.keys(p.cusp.years)])) {
    const before = e.cusp.years[year];
    const after = p.cusp.years[year];
    if (after === undefined || before === undefined) {
      problems.push(`${slug} ${year}: only one table has this year`);
      continue;
    }
    if (after !== 'a' && after !== 'b' && !/^\d{2}:\d{2}$/.test(after)) problems.push(`${slug}: bad cusp year value ${after}`);
    if (after.includes(':')) splitYears += 1;
    if (after === before) continue;
    if (before.includes(':') && after.includes(':')) moved.push({ slug, year, before, after });
    else flips.push(`${slug} ${year} ${before} to ${after}`);
  }
}
if (problems.length) {
  console.error('✗ DE440 disagrees with birthdays.json:');
  for (const p of problems) console.error('  -', p);
  process.exit(1);
}

// ---- the stored longitudes print the computed ones ------------------------------
// The pages print a longitude through formatLongitude (src/lib/signs.ts): the
// sign, degree and truncated arcminute of ((lon % 360) + 360) % 360, which can
// move a stored value by its last bits. May 30's 68.200007°, kept to four
// decimals as 68.2, printed 8°11′ for 8°12′. Each stored value must print
// what the longitude it was rounded from prints, read without that sum when
// it already lies in [0, 360).
const norm = (lon) => ((lon % 360) + 360) % 360;
const printedAt = (n) => {
  const inSign = n % 30;
  const deg = Math.floor(inSign);
  return `${deg}°${String(Math.floor((inSign - deg) * 60)).padStart(2, '0')}′ ${SIGN_SLUGS[Math.floor(n / 30)]}`;
};
const shown = (lon) => printedAt(norm(lon));
const shownExactly = (lon) => printedAt(lon >= 0 && lon < 360 ? lon : norm(lon));
let printedChecks = 0;
for (const [slug, p] of Object.entries(preciseDays)) {
  const c = computed.get(slug);
  for (const [name, stored, exact] of [['lonMin', p.lonMin, c.lonMin], ['lonMax', p.lonMax, c.lonMax], ['now.lon', p.nowLon, c.nowLon]]) {
    printedChecks += 1;
    if (shown(stored) !== shownExactly(exact)) {
      problems.push(`${slug} ${name}: the stored ${stored} prints ${shown(stored)}, the computed ${exact} ${shownExactly(exact)}`);
    }
  }
}
if (printedChecks !== count * 3) problems.push(`checked ${printedChecks} stored longitudes, not ${count * 3}`);
if (problems.length) {
  console.error('✗ a stored longitude prints another arcminute than the computed one:');
  for (const p of problems) console.error('  -', p);
  process.exit(1);
}

// What the pages print differently than they did from astronomy-engine's four
// decimals: the arcminute, the boundary margin and the decan.
const margin = (lo, hi) => Math.floor(Math.min(norm(lo) % 30, 30 - (norm(hi) % 30)) * 10 + 1e-9) / 10;
const decans = (lo, hi, sign) => {
  const start = SIGN_SLUGS.indexOf(sign) * 30;
  const decan = (lon) => Math.min(3, Math.max(1, Math.floor((norm(lon) - start) / 10) + 1));
  return `${decan(lo)}-${decan(hi)}`;
};
const arcminutes = [];
const margins = [];
const decanMoves = [];
for (const [slug, p] of Object.entries(preciseDays)) {
  const before = precise[slug];
  for (const [name, a, b] of [['lonMin', p.lonMin, before.lonMin], ['lonMax', p.lonMax, before.lonMax], ['now.lon', p.nowLon, before.siteNowLon]]) {
    if (shown(a) !== shown(b)) arcminutes.push(`${slug} ${name}`);
  }
  const sign = days[slug].sign;
  if (!sign) continue;
  if (margin(p.lonMin, p.lonMax) !== margin(before.lonMin, before.lonMax)) margins.push(slug);
  if (decans(p.lonMin, p.lonMax, sign) !== decans(before.lonMin, before.lonMax, sign)) decanMoves.push(slug);
}
const list = (items) => (items.length > 0 ? `${items.length} (${items.join(', ')})` : 'none');
console.log(`✓ the ${printedChecks} stored longitudes print the sign, degree and arcminute computed on DE440`);
console.log(`DE440 (engine ${engineVersion}) against astronomy-engine, which birthdays.json keeps:`);
console.log(`  cusp minutes moved: ${moved.length} of ${splitYears} split years, on ${new Set(moved.map(({ slug }) => slug)).size} of ${de440CuspDates.length} cusp dates, none by more than ${Math.max(0, ...moved.map(({ before, after }) => Math.abs(minuteOfDay(after) - minuteOfDay(before))))} min`);
console.log(`  whole or split day flips: ${list(flips)}`);
console.log(`  largest gaps: ingress ${(ingressGap / 1000).toFixed(1)} s (frozen), ${(browserIngressGap / 1000).toFixed(1)} s (browser engine), noon Sun ${(noonGap * 3600).toFixed(2)}″`);
console.log(`  printed differently: arcminutes ${list(arcminutes)}; boundary margins ${list(margins)}; decans ${list(decanMoves)}`);

const preciseText = `${JSON.stringify({
  note: 'Noon-UTC Sun longitudes to six decimals, site now-year Moon signs, and the cusp dates\' year tables, for the website birthday pages, computed on the DE440 pack of @zodiacs/engine. birthdays.json keeps the astronomy-engine values, longitudes to 0.01, for the AI tools and the published developer plugin, which bundle it byte for byte.',
  ephemeris: backend.name,
  engine: engineVersion,
  yearRange: [YEAR_FROM, YEAR_TO],
  nowYear: SITE_NOW_YEAR,
  days: preciseDays,
}, null, 1)}\n`;
if (CHECK) {
  if (await readFile(outPrecise, 'utf8').catch(() => '') !== preciseText) {
    console.error('✗ src/data/birthdays-precise.json is stale; run node scripts/build-birthdays.mjs');
    process.exit(1);
  }
  console.log('✓ src/data/birthdays-precise.json up to date');
} else {
  // Every check above held, so the two files are written together.
  if (pendingFrozenText !== null) {
    await writeFile(out, pendingFrozenText);
    const rewrittenSha = createHash('sha256').update(pendingFrozenText).digest('hex');
    const { DELTA_T_TABLE } = await import('@zodiacs/engine/deltat');
    console.log(`✓ src/data/birthdays.json rewritten: ${count} dates, ${cuspCount} with per-year cusp tables`);
    console.log(`  update FROZEN_GENERATED = '${pendingFrozenGenerated}', FROZEN_SHA256 = '${rewrittenSha}'${DELTA_T_TABLE.digest !== FROZEN_DELTAT.digest ? `, and FROZEN_DELTAT (${DELTA_T_TABLE.version}, ${DELTA_T_TABLE.digest})` : ''} in scripts/build-birthdays.mjs in the same release so --check holds`);
  }
  await writeFile(outPrecise, preciseText);
  console.log(`✓ src/data/birthdays-precise.json: ${count} dates on DE440, ${de440CuspDates.length} with per-year cusp tables`);
}
