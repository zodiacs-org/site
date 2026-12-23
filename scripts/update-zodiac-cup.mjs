/**
 * Scores every finished UTC day the Zodiac Cup is missing.
 *
 * Reads each sign's daily closes from GeckoTerminal (public, no key), from the
 * same Solana pair of record the Exchange charts use, and adds the days to
 * public/assets/data/zodiac-cup.v1.json, oldest first. A normal run adds one
 * day; after days that could not publish it adds them all. A month's last day
 * also crowns the winner. Nothing already in the file is ever changed, and a
 * second run on the same day writes nothing.
 *
 * It scores a day only when the source answers for all twelve signs. A day
 * nobody traded arrives as a candle with no volume, so a missing candle means
 * missing data, not a quiet market: the run stops there and the next one
 * resumes. On any failure the file is left exactly as it was.
 *
 * With a new day it also reads how many wallets hold each sign and how many
 * tokens there are, in one request to Jupiter (public, no key). Both are only
 * shown, never scored, so a read that fails or is incomplete keeps the last
 * ones and their date.
 *
 *   node scripts/update-zodiac-cup.mjs            # live
 *   node scripts/update-zodiac-cup.mjs --check    # only verify the file
 *   node scripts/update-zodiac-cup.mjs --start 2026-07 --official 2027-01
 *                                                 # first file, from the price record
 */
import { readFile, rename, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { EXCHANGE_POOLS } from '../src/exchange/pools.mjs';
import { canonicalSolanaAssets } from './registry-market-snapshot-lib.mjs';
import { CUP_SIGNS, addDay, cupProblems, dayAfter, dayBefore, isFinal, openCup, standings, totalsOf, utcDay } from './zodiac-cup-lib.mjs';

const GECKO = 'https://api.geckoterminal.com/api/v2/networks/solana/pools';
const JUPITER = 'https://lite-api.jup.ag/tokens/v2/search';
const DAY_MS = 86_400_000;
/** Trades of a day's last minutes need a moment to be indexed. */
export const SETTLE_MS = 3 * 60_000;
/** The free allowance is counted per address; go gently, and wait when told to. */
export const PACE_MS = 2_500;
export const RETRY_MS = 15_000;
export const ATTEMPTS = 6;
/** The wallet counts are an extra: a few tries, then the last ones stay. */
export const CROWD_ATTEMPTS = 3;
/** GeckoTerminal serves about six months of daily closes without a key. */
export const LONGEST_GAP = 178;

const wait = (ms) => new Promise((done) => { setTimeout(done, ms); });

export function closesUrl({ pool, mint, before, days }) {
  const url = new URL(`${GECKO}/${encodeURIComponent(pool)}/ohlcv/day`);
  url.searchParams.set('aggregate', '1');
  url.searchParams.set('limit', String(days));
  url.searchParams.set('currency', 'usd');
  url.searchParams.set('token', mint);
  url.searchParams.set('before_timestamp', String(before));
  url.searchParams.set('include_empty_intervals', 'true');
  return url.toString();
}

/** One sign's answer as a map of UTC day to closing price. */
export function closesFrom(payload, mint) {
  const { base, quote } = payload?.meta ?? {};
  if (base?.address !== mint && quote?.address !== mint) throw new Error('the answer is for another token');
  const list = payload?.data?.attributes?.ohlcv_list;
  if (!Array.isArray(list)) throw new Error('the answer has no daily prices');
  const closes = new Map();
  for (const row of list) {
    const time = Number(row?.[0]) * 1000;
    const close = Number(row?.[4]);
    if (Number.isFinite(time) && time % DAY_MS === 0 && Number.isFinite(close) && close > 0) closes.set(utcDay(time), close);
  }
  return closes;
}

async function readCloses({ asset, before, days, fetchImpl, sleep, log }) {
  const url = closesUrl({ pool: EXCHANGE_POOLS[asset.sign], mint: asset.mint, before, days });
  let why = '';
  for (let attempt = 1; attempt <= ATTEMPTS; attempt += 1) {
    try {
      const response = await fetchImpl(url, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(15_000) });
      if (response.ok) return closesFrom(await response.json(), asset.mint);
      why = `it answered ${response.status}`;
    } catch (error) {
      why = error.message;
    }
    log(`${asset.sign}: ${why}${attempt < ATTEMPTS ? ', trying again' : ''}`);
    if (attempt < ATTEMPTS) await sleep(RETRY_MS);
  }
  throw new Error(`No readable prices for ${asset.sign} (${why}); nothing was scored.`);
}

export const crowdUrl = (assets) => `${JUPITER}?query=${assets.map((asset) => encodeURIComponent(asset.mint)).join(',')}`;

/** Wallets and whole tokens for the twelve, in sign order, or null unless every one is there. */
export function crowdFrom(payload, assets) {
  if (!Array.isArray(payload)) return null;
  const tokens = new Map(payload.map((token) => [token?.id, token]));
  const holders = assets.map((asset) => tokens.get(asset.mint)?.holderCount);
  const supply = assets.map((asset) => Math.round(tokens.get(asset.mint)?.circSupply));
  return [...holders, ...supply].every((count) => Number.isInteger(count) && count > 0) ? { holders, supply } : null;
}

async function readCrowd({ assets, clock, fetchImpl, sleep, log }) {
  let why = '';
  for (let attempt = 1; attempt <= CROWD_ATTEMPTS; attempt += 1) {
    if (attempt > 1) await sleep(RETRY_MS);
    try {
      const response = await fetchImpl(crowdUrl(assets), { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(15_000) });
      const crowd = response.ok ? crowdFrom(await response.json(), assets) : null;
      if (crowd) return { readAt: new Date(clock()).toISOString(), ...crowd };
      why = response.ok ? 'the answer was incomplete' : `it answered ${response.status}`;
    } catch (error) {
      why = error.message;
    }
  }
  log(`no wallet counts (${why}); the last ones stay`);
  return null;
}

/** Checks the new record, then swaps it in whole. */
async function save(path, cup) {
  const problems = cupProblems(cup);
  if (problems.length) throw new Error(`The new record failed its own check, so nothing was written: ${problems.join('; ')}.`);
  await writeFile(`${path}.new`, `${formatCup(cup)}\n`);
  await rename(`${path}.new`, path);
}

export async function updateZodiacCup({
  root = fileURLToPath(new URL('../', import.meta.url)),
  clock = () => Date.now(),
  fetchImpl = globalThis.fetch,
  sleep = wait,
  log = (line) => console.log(`zodiac-cup: ${line}`),
  start = null,
  official = null,
} = {}) {
  const path = resolve(root, 'public/assets/data/zodiac-cup.v1.json');
  const assets = canonicalSolanaAssets(JSON.parse(await readFile(resolve(root, 'public/registry/zodiacs.registry.json'), 'utf8')));
  const inOrder = CUP_SIGNS.map((sign) => assets.find((asset) => asset.sign === sign));

  let cup = null;
  try {
    cup = JSON.parse(await readFile(path, 'utf8'));
  } catch (error) {
    if (error.code !== 'ENOENT' || !start) throw error;
  }
  if (cup && start) throw new Error('The cup has already started; its file is only ever added to.');
  if (cup) {
    const problems = cupProblems(cup);
    if (problems.length) throw new Error(`The stored record is not usable, so nothing was added: ${problems.join('; ')}.`);
  }

  // A run in a day's first minutes waits for the last trades to be indexed.
  const sinceMidnight = clock() % DAY_MS;
  let scoredTo = cup?.scoredTo ?? dayBefore(`${start}-01`);
  if (sinceMidnight < SETTLE_MS && dayBefore(utcDay(clock())) > scoredTo) await sleep(SETTLE_MS - sinceMidnight);
  const today = utcDay(clock());
  const gap = Math.round((Date.parse(today) - Date.parse(scoredTo)) / DAY_MS) - 1;
  if (gap <= 0) {
    log(`up to date, scored to ${scoredTo}`);
    const crowd = cup.crowd ? null : await readCrowd({ assets: inOrder, clock, fetchImpl, sleep, log });
    if (!crowd) return { cup, added: [], changed: false };
    cup = withCrowd(cup, crowd);
    await save(path, cup);
    return { cup, added: [], changed: true };
  }
  if (gap > LONGEST_GAP) throw new Error(`${gap} days are missing, more than the ${LONGEST_GAP} the source keeps.`);

  const closes = [];
  for (const [i, asset] of inOrder.entries()) {
    if (i) await sleep(PACE_MS);
    closes.push(await readCloses({ asset, before: Date.parse(today) / 1000, days: gap + 3, fetchImpl, sleep, log }));
  }
  const on = (day) => closes.map((sign) => sign.get(day));
  if (!cup) cup = openCup({ month: start, opening: on(scoredTo), firstOfficialMonth: official ?? start });

  const added = [];
  for (let day = dayAfter(scoredTo); day < today; day = dayAfter(day)) {
    const missing = CUP_SIGNS.filter((_, i) => !closes[i].has(day));
    if (missing.length) {
      log(`stopped before ${day}, no price yet for ${missing.join(', ')}; the next run resumes here`);
      break;
    }
    cup = addDay(cup, day, on(day));
    scoredTo = day;
    added.push(day);
    const { points } = cup.days.at(-1);
    log(`${day} won by ${CUP_SIGNS.filter((_, i) => points[i] === Math.max(...points)).join(' and ')}`);
    if (isFinal(cup)) log(`${cup.month} is over, and ${cup.past.at(-1).winner} takes the trophy`);
  }
  if (!added.length) return { cup, added, changed: false };

  const crowd = await readCrowd({ assets: inOrder, clock, fetchImpl, sleep, log });
  if (crowd) cup = withCrowd(cup, crowd);
  await save(path, cup);
  const rows = cup.days.map((day) => day.points);
  const [first, second] = standings(rows);
  const totals = totalsOf(rows);
  log(`scored to ${scoredTo}: ${CUP_SIGNS[first]} ${totals[first]}, ${CUP_SIGNS[second]} ${totals[second]}`);
  return { cup, added, changed: true };
}

/** The count sits above the days, so the file still ends with the record itself. */
const withCrowd = ({ days, past, ...rest }, crowd) => ({ ...rest, crowd, days, past });

/** One line for each day and month, so a daily change reads as one added line. */
export function formatCup(cup) {
  const rows = (list) => `[\n${list.map((row) => `    ${JSON.stringify(row)}`).join(',\n')}\n  ]`;
  const lines = Object.entries(cup).map(([key, value]) =>
    `  ${JSON.stringify(key)}: ${(key === 'days' || key === 'past') && value.length ? rows(value) : JSON.stringify(value)}`);
  return `{\n${lines.join(',\n')}\n}`;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const flag = (name) => (process.argv.includes(name) ? process.argv[process.argv.indexOf(name) + 1] : null);
  if (process.argv.includes('--check')) {
    const problems = cupProblems(JSON.parse(await readFile(new URL('../public/assets/data/zodiac-cup.v1.json', import.meta.url), 'utf8')));
    if (problems.length) throw new Error(problems.join('; '));
    console.log('zodiac-cup: the record follows from its own prices');
  } else {
    await updateZodiacCup({ start: flag('--start'), official: flag('--official') });
  }
}
