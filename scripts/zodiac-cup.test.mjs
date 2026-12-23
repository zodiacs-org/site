/**
 * Zodiac Cup contracts: how a day is scored, how a month is crowned, that a
 * scored day never changes, and that a run which cannot read all twelve signs
 * leaves the file alone. Wallet and token counts are shown beside the points and
 * never change them. No test reaches the network.
 */
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';
import { EXCHANGE_POOLS } from '../src/exchange/pools.mjs';
import { ATTEMPTS, CROWD_ATTEMPTS, closesFrom, closesUrl, crowdFrom, crowdUrl, formatCup, updateZodiacCup } from './update-zodiac-cup.mjs';
import {
  CUP_SIGNS, POINTS_PER_DAY, addDay, cupProblems, dayAfter, daysInMonth, isFinal, openCup, scoreDay, standings, totalsOf, utcDay,
} from './zodiac-cup-lib.mjs';

const repo = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const FILE = 'public/assets/data/zodiac-cup.v1.json';
const stored = JSON.parse(await readFile(join(repo, FILE), 'utf8'));
const registry = await readFile(join(repo, 'public/registry/zodiacs.registry.json'), 'utf8');
const mints = Object.fromEntries(JSON.parse(registry).assets.map((asset) => [asset.native.address, asset.sign]));
const flat = Array(12).fill(1);

/** An invented market: each sign's price wanders on its own fixed path. */
const price = (i, day) => 1 + 0.4 * Math.sin((Date.parse(day) / 86_400_000) * (0.7 + i * 0.13) + i);
const prices = (day) => CUP_SIGNS.map((_, i) => price(i, day));
function play(cup, until) {
  let next = cup;
  while (next.scoredTo < until) next = addDay(next, dayAfter(next.scoredTo), prices(dayAfter(next.scoredTo)));
  return next;
}
const opened = () => openCup({ month: '2027-01', opening: prices('2026-12-31'), firstOfficialMonth: '2027-01' });

const folders = [];
afterEach(async () => { await Promise.all(folders.splice(0).map((folder) => rm(folder, { recursive: true, force: true }))); });
async function site(cup) {
  const root = await mkdtemp(join(tmpdir(), 'zodiac-cup-'));
  folders.push(root);
  await mkdir(join(root, 'public/assets/data'), { recursive: true });
  await mkdir(join(root, 'public/registry'), { recursive: true });
  await writeFile(join(root, 'public/registry/zodiacs.registry.json'), registry);
  if (cup) await writeFile(join(root, FILE), `${formatCup(cup)}\n`);
  return { root, read: () => readFile(join(root, FILE), 'utf8') };
}
const counted = Object.keys(mints).map((id, i) => ({ id, holderCount: 2000 + i, circSupply: 999_000_000.6 + i }));
const crowd = { holders: CUP_SIGNS.map((sign) => counted.find(({ id }) => mints[id] === sign).holderCount), supply: CUP_SIGNS.map((sign) => Math.round(counted.find(({ id }) => mints[id] === sign).circSupply)) };
/**
 * A GeckoTerminal that answers from the invented market. `broken(sign, call)`
 * may return a status or a day to leave out. `jupiter` is what Jupiter says.
 */
function source(broken = () => null, jupiter = () => ({ ok: true, status: 200, json: async () => counted })) {
  const calls = [];
  const asked = [];
  const fetchImpl = async (address) => {
    const url = new URL(address);
    if (url.hostname === 'lite-api.jup.ag') {
      asked.push(url.href);
      return jupiter(asked.length);
    }
    const mint = url.searchParams.get('token');
    const sign = mints[mint];
    calls.push(sign);
    const fault = broken(sign, calls.filter((other) => other === sign).length);
    if (typeof fault === 'number') return { ok: false, status: fault };
    if (fault instanceof Error) throw fault;
    const before = Number(url.searchParams.get('before_timestamp')) * 1000;
    const list = Array.from({ length: Number(url.searchParams.get('limit')) }, (_, k) => before - k * 86_400_000)
      .filter((time) => utcDay(time) !== fault)
      .map((time) => { const close = price(CUP_SIGNS.indexOf(sign), utcDay(time)); return [time / 1000, close, close, close, close, 5]; });
    return { ok: true, status: 200, json: async () => ({ meta: { base: { address: mint } }, data: { attributes: { ohlcv_list: list } } }) };
  };
  return { asked, calls, fetchImpl };
}
/** The record without the counts beside it. */
const points = (text) => { const { crowd: _, ...rest } = JSON.parse(text); return rest; };
const run = (root, now, fetchImpl, extra = {}) => {
  const lines = [];
  let time = Date.parse(now);
  const slept = [];
  return updateZodiacCup({
    root, fetchImpl, clock: () => time, log: (line) => lines.push(line),
    sleep: async (ms) => { slept.push(ms); time += ms; }, ...extra,
  }).then((result) => ({ ...result, lines, slept }));
};

describe('scoring a day', () => {
  it('gives the biggest rise 12, the biggest fall 1, and always hands out 78', () => {
    const points = scoreDay(flat, [1.05, 1.01, 0.99, 1.02, 1.03, 1.04, 1.06, 0.98, 0.97, 0.96, 0.95, 0.94]);
    expect(points).toEqual([11, 7, 6, 8, 9, 10, 12, 5, 4, 3, 2, 1]);
    expect(points.reduce((a, b) => a + b)).toBe(POINTS_PER_DAY);
  });

  it('shares the points of the places a tie covers', () => {
    expect(scoreDay(flat, flat)).toEqual(Array(12).fill(6.5));
    // Two signs level at the top share 12 and 11; the ten nobody traded share the rest.
    expect(scoreDay(flat, [1.1, 1.1, ...Array(10).fill(1)])).toEqual([11.5, 11.5, ...Array(10).fill(5.5)]);
  });

  it('looks at the move, not at the size of the price', () => {
    const before = CUP_SIGNS.map((_, i) => 10 ** -i);
    const after = before.map((value, i) => value * (1 + (i + 1) / 100));
    expect(scoreDay(before, after)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  });
});

describe('ranking a month', () => {
  // One day's points from who finished where: each place holds the signs that share it.
  const day = (places) => {
    const points = Array(12).fill(0);
    let rest = CUP_SIGNS.map((_, i) => i).filter((i) => !Object.values(places).flat().includes(i));
    for (let place = 1; place <= 12;) {
      const here = places[place] ?? [rest.shift()];
      for (const i of here) points[i] = 13 - place - (here.length - 1) / 2;
      place += here.length;
    }
    expect(points.reduce((a, b) => a + b)).toBe(78);
    return points;
  };
  /** The order of the first two signs, which must be level on points. */
  const duel = (...days) => {
    const rows = days.map(day);
    const totals = totalsOf(rows);
    expect(totals[0]).toBe(totals[1]);
    return standings(rows).filter((i) => i < 2);
  };

  it('settles level points on days won, then on second places, then on the last day', () => {
    expect(duel({ 1: [0], 4: [1] }, { 7: [0], 4: [1] })).toEqual([0, 1]);
    expect(duel({ 1: [0], 2: [1] }, { 10: [0], 1: [1] }, { 4: [0], 12: [1] })).toEqual([1, 0]);
    expect(duel({ 1: [0], 3: [1] }, { 3: [0], 1: [1] })).toEqual([1, 0]);
  });

  it('counts a shared first place as a day won', () => {
    // 12 + 10 + 10 against 9 + 11.5 + 11.5: one day won against two shared ones.
    expect(duel({ 1: [0], 4: [1] }, { 1: [1, 2], 3: [0] }, { 1: [1, 2], 3: [0] })).toEqual([1, 0]);
  });

  it('crowns on the last day, keeps the finished table up, and starts level the day after', () => {
    const january = play(opened(), '2027-01-31');
    expect(isFinal(january)).toBe(true);
    expect(january.past).toHaveLength(1);
    expect(january.past[0]).toMatchObject({ month: '2027-01', totals: totalsOf(january.days.map((day) => day.points)) });
    expect(january.past[0].winner).toBe(CUP_SIGNS[standings(january.days.map((day) => day.points))[0]]);

    const february = play(january, '2027-02-01');
    expect(february).toMatchObject({ month: '2027-02', scoredTo: '2027-02-01', opening: january.days.at(-1).closes });
    expect(february.days).toHaveLength(1);
    expect(february.past).toEqual(january.past);
    expect(cupProblems(february)).toEqual([]);
  });

  it('runs through two years, leap day included, with every month crowned once', () => {
    let cup = play(opened(), '2028-12-31');
    expect(cup.past.map((past) => past.month)).toHaveLength(24);
    expect(new Set(cup.past.map((past) => past.month)).size).toBe(24);
    expect(daysInMonth('2028-02')).toBe(29);
    expect(cupProblems(cup)).toEqual([]);
    for (const past of cup.past) expect(past.totals.reduce((a, b) => a + b)).toBe(78 * daysInMonth(past.month));
    cup = play(cup, '2029-01-15');
    expect(cupProblems(cup)).toEqual([]);
  });

  it('takes days in order only, and leaves the record it was given alone', () => {
    const cup = play(opened(), '2027-01-05');
    const before = JSON.stringify(cup);
    expect(() => addDay(cup, '2027-01-07', flat)).toThrow('2027-01-06');
    expect(() => addDay(cup, '2027-01-05', flat)).toThrow('2027-01-06');
    expect(() => addDay(cup, '2027-01-06', [...flat.slice(1), 0])).toThrow('all twelve');
    addDay(cup, '2027-01-06', flat);
    expect(JSON.stringify(cup)).toBe(before);
  });
});

describe('checking a record', () => {
  it('passes the file the site serves, whose every point follows from its prices', () => {
    expect(cupProblems(stored)).toEqual([]);
    expect(stored.past.slice(0, 5).map((past) => past.winner)).toEqual(['aries', 'gemini', 'gemini', 'gemini', 'aquarius']);
  });

  it('catches a changed point, price, winner, total, date or sign', () => {
    const cup = play(opened(), '2027-03-10');
    const harm = (change) => { const copy = structuredClone(cup); change(copy); return cupProblems(copy); };
    expect(cupProblems(cup)).toEqual([]);
    expect(harm((c) => { c.days[3].points.reverse(); })).toHaveLength(1);
    expect(harm((c) => { c.days[3].closes[2] *= 3; })).toHaveLength(1);
    expect(harm((c) => { c.days.splice(4, 1); })).toHaveLength(1);
    expect(harm((c) => { c.past[1].winner = CUP_SIGNS.find((sign) => sign !== c.past[1].winner); })).toHaveLength(1);
    expect(harm((c) => { c.past[0].totals[0] += 1; })).toHaveLength(1);
    expect(harm((c) => { c.past.pop(); })).toHaveLength(1);
    expect(harm((c) => { c.scoredTo = '2027-03-11'; })).toHaveLength(1);
    expect(harm((c) => { c.signs.reverse(); })).toHaveLength(1);
    for (const junk of [null, [], 'x', {}, { schema: 'zodiacs.zodiac-cup.v2' }]) expect(cupProblems(junk)).toHaveLength(1);
  });
});

describe('the daily run', () => {
  it('adds yesterday once, and a second run on the same day writes nothing', async () => {
    const { root, read } = await site(play(opened(), '2027-01-14'));
    const { calls, fetchImpl } = source();
    const first = await run(root, '2027-01-16T00:40:00Z', fetchImpl);
    expect(first.added).toEqual(['2027-01-15']);
    expect(calls).toEqual([...CUP_SIGNS]);
    const after = await read();
    expect(points(after)).toEqual(play(opened(), '2027-01-15'));
    const second = await run(root, '2027-01-16T07:00:00Z', fetchImpl);
    expect(second).toMatchObject({ added: [], changed: false });
    expect(calls).toHaveLength(12);
    expect(await read()).toBe(after);
  });

  it('catches up missed days across a month end, ending where daily runs would have', async () => {
    const { root, read } = await site(play(opened(), '2027-01-28'));
    const result = await run(root, '2027-02-04T05:00:00Z', source().fetchImpl);
    expect(result.added).toHaveLength(6);
    expect(points(await read())).toEqual(play(opened(), '2027-02-03'));
    expect(result.lines.some((line) => line.includes('takes the trophy'))).toBe(true);
  });

  it('never changes a scored day, even when the source later reports another price for it', async () => {
    const cup = play(opened(), '2027-01-14');
    cup.days[13] = { ...cup.days[13], closes: cup.days[13].closes.map((close, i) => close * (1 + i / 1e4)) };
    cup.days[13].points = scoreDay(cup.days[12].closes, cup.days[13].closes);
    const { root, read } = await site(cup);
    await run(root, '2027-01-16T00:40:00Z', source().fetchImpl);
    const next = JSON.parse(await read());
    expect(next.days.slice(0, 14)).toEqual(cup.days);
    expect(next.days[14].points).toEqual(scoreDay(cup.days[13].closes, next.days[14].closes));
  });

  it('waits a few minutes after midnight for the last trades', async () => {
    const { root } = await site(play(opened(), '2027-01-14'));
    const result = await run(root, '2027-01-16T00:01:00Z', source().fetchImpl);
    expect(result.slept[0]).toBe(2 * 60_000);
    expect(result.added).toEqual(['2027-01-15']);
  });

  it('stops before a day one sign has no answer for, keeping the days before it', async () => {
    const { root, read } = await site(play(opened(), '2027-01-12'));
    const result = await run(root, '2027-01-16T03:00:00Z', source((sign) => (sign === 'leo' ? '2027-01-14' : null)).fetchImpl);
    expect(result.added).toEqual(['2027-01-13']);
    expect(JSON.parse(await read()).scoredTo).toBe('2027-01-13');
    expect(result.lines.join('\n')).toContain('no price yet for leo');
  });

  it('waits and asks again when it is told to slow down', async () => {
    const { root } = await site(play(opened(), '2027-01-14'));
    const { calls, fetchImpl } = source((sign, call) => (sign === 'virgo' && call < 3 ? 429 : null));
    const result = await run(root, '2027-01-16T03:00:00Z', fetchImpl);
    expect(result.added).toEqual(['2027-01-15']);
    expect(calls.filter((sign) => sign === 'virgo')).toHaveLength(3);
  });

  it('leaves the file as it was when a sign cannot be read, or the record is damaged', async () => {
    const cup = play(opened(), '2027-01-14');
    const { root, read } = await site(cup);
    const before = await read();
    const { calls, fetchImpl } = source((sign) => (sign === 'pisces' ? new Error('no connection') : null));
    await expect(run(root, '2027-01-16T03:00:00Z', fetchImpl)).rejects.toThrow('No readable prices for pisces');
    expect(calls.filter((sign) => sign === 'pisces')).toHaveLength(ATTEMPTS);
    expect(await read()).toBe(before);

    cup.days[2].points.reverse();
    const damaged = await site(cup);
    const text = await damaged.read();
    await expect(run(damaged.root, '2027-01-16T03:00:00Z', source().fetchImpl)).rejects.toThrow('nothing was added');
    expect(await damaged.read()).toBe(text);
  });

  it('starts a first file from the price record, but never over an existing one', async () => {
    const empty = await site(null);
    await run(empty.root, '2027-02-03T03:00:00Z', source().fetchImpl, { start: '2027-01', official: '2027-02' });
    expect(points(await empty.read())).toEqual({ ...play(opened(), '2027-02-02'), firstOfficialMonth: '2027-02' });
    await expect(run(empty.root, '2027-02-04T03:00:00Z', source().fetchImpl, { start: '2027-01' })).rejects.toThrow('already started');
  });

  it('asks for the pair of record, in dollars, finished days only, and carries nothing else', () => {
    const url = new URL(closesUrl({ pool: EXCHANGE_POOLS.aries, mint: 'MINT', before: 1_800_000_000, days: 4 }));
    expect(url.origin + url.pathname).toBe(`https://api.geckoterminal.com/api/v2/networks/solana/pools/${EXCHANGE_POOLS.aries}/ohlcv/day`);
    expect(Object.fromEntries(url.searchParams)).toEqual({
      aggregate: '1', limit: '4', currency: 'usd', token: 'MINT', before_timestamp: '1800000000', include_empty_intervals: 'true',
    });
    expect(() => closesFrom({ meta: { base: { address: 'OTHER' } }, data: { attributes: { ohlcv_list: [] } } }, 'MINT')).toThrow('another token');
  });
});

describe('counting the crowd', () => {
  it('reads all twelve in one request that names only the public token addresses', async () => {
    const { root, read } = await site(play(opened(), '2027-01-14'));
    const { asked, fetchImpl } = source();
    await run(root, '2027-01-16T03:00:00Z', fetchImpl);
    const assets = CUP_SIGNS.map((sign) => ({ mint: Object.keys(mints).find((mint) => mints[mint] === sign) }));
    expect(asked).toEqual([crowdUrl(assets)]);
    expect(new URL(asked[0]).searchParams.get('query').split(',')).toEqual(assets.map(({ mint }) => mint));
    expect(JSON.parse(await read()).crowd).toEqual({ readAt: expect.stringMatching(/^2027-01-16T03:0\d:/u), ...crowd });
    expect(cupProblems(JSON.parse(await read()))).toEqual([]);
  });

  it('never holds back the points: a refusal or a gap keeps the last count and its date', async () => {
    const before = { ...play(opened(), '2027-01-14'), crowd: { readAt: '2027-01-15T01:00:00.000Z', ...crowd } };
    const answers = [
      () => ({ ok: false, status: 429 }),
      () => { throw new Error('no connection'); },
      () => ({ ok: true, status: 200, json: async () => counted.slice(1) }),
      () => ({ ok: true, status: 200, json: async () => ({ error: 'later' }) }),
    ];
    for (const answer of answers) {
      const { root, read } = await site(before);
      const { asked, fetchImpl } = source(undefined, answer);
      const result = await run(root, '2027-01-16T03:00:00Z', fetchImpl);
      expect(result.added).toEqual(['2027-01-15']);
      expect(asked).toHaveLength(CROWD_ATTEMPTS);
      expect(JSON.parse(await read()).crowd).toEqual(before.crowd);
      expect(result.lines.join('\n')).toContain('no wallet counts');
    }
  });

  it('takes a whole read or none', () => {
    const assets = CUP_SIGNS.map((sign) => ({ mint: Object.keys(mints).find((mint) => mints[mint] === sign) }));
    expect(crowdFrom(counted, assets)).toEqual(crowd);
    for (const bad of [{ holderCount: 0 }, { holderCount: null }, { circSupply: undefined }, { circSupply: 'many' }]) {
      expect(crowdFrom([{ ...counted[0], ...bad }, ...counted.slice(1)], assets)).toBeNull();
    }
    expect(crowdFrom(null, assets)).toBeNull();
  });
});

describe('publication', () => {
  it('travels with the daily edition, never blocks it, and needs no key', async () => {
    const read = (name) => readFile(join(repo, '.github/workflows', name), 'utf8');
    const [daily, snapshot] = await Promise.all([read('daily-horoscopes.yml'), read('registry-market-snapshot.yml')]);
    for (const [name, workflow] of Object.entries({ daily, snapshot })) {
      const step = workflow.slice(workflow.indexOf('- name: Score the Zodiac Cup (best effort)'), workflow.indexOf('- name: Commit if'));
      expect(step, name).toContain('continue-on-error: true');
      expect(step, name).toContain('timeout-minutes: 6');
      expect(step, name).toContain('node scripts/update-zodiac-cup.mjs');
      expect(workflow, name).toContain(FILE);
      expect(workflow, name).toContain(`git checkout -- ${FILE}`);
    }
  });

  it('is served without a stale copy in between', async () => {
    const { headers } = JSON.parse(await readFile(join(repo, 'vercel.json'), 'utf8'));
    expect(headers.find((entry) => entry.source === `/${FILE.slice('public/'.length)}`)?.headers)
      .toEqual([{ key: 'Cache-Control', value: 'public, max-age=0, must-revalidate' }]);
  });
});
