/**
 * The Zodiac Cup on /astrofolio/: the regions of the committed page, the
 * record the script reads from it, and the pictures and films both point at.
 * The table without JavaScript and the live one are worked out by the same
 * code (src/zodiac-cup/record.mjs), so these cases hold both.
 */
import { readFile, readdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { build } from 'esbuild';
import {
  RISK, RULE, countedTo, cupYear, formatPoints, readCup,
} from '../src/zodiac-cup/record.mjs';
import { boast, stake } from '../src/zodiac-cup/boast.mjs';
import { MEDIA, SIGNS } from '../src/zodiac-cup/signs.mjs';
import { CUP_SIGNS, addDay, dayAfter, openCup } from './zodiac-cup-lib.mjs';
import {
  CUP_RECORD_REGION, CUP_REGION, recordIn, regionOf, renderCupRecord, renderStaticCup, stampZodiacCup,
} from './zodiac-cup-page.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (path) => readFile(resolve(root, path), 'utf8');
const [html, registry, record] = await Promise.all([
  read('public/astrofolio/index.html'),
  read('public/registry/zodiacs.registry.json').then(JSON.parse),
  read('public/assets/data/zodiac-cup.v1.json').then(JSON.parse),
]);
const committed = recordIn(html);
const text = (value) => value.replace(/<[^>]+>/gu, ' ').replace(/\s+/gu, ' ').trim();

describe('what a sign can be proud of', () => {
  it('counts a shared first place as a day won, as the countback does', () => {
    // Capricorn shares first on every day with Pisces, then Aquarius, then Pisces. Nobody else wins twice as often.
    const top = (partner) => CUP_SIGNS.map((sign, i) => (sign === 'capricorn' || sign === partner ? 11.5 : 1 + (i % 10)));
    const daily = [top('pisces'), top('aquarius'), top('pisces')];
    const cup = { daily, total: Array(12).fill(20), month: 'January', final: false, order: CUP_SIGNS.map((_, i) => i), crowd: null };
    cup.total[0] = 30; cup.total[1] = 29; cup.total[2] = 28;
    expect(boast(cup, CUP_SIGNS.indexOf('capricorn'))).toBe('More days won than anyone in January: 3.');
  });
});

describe('where the race stands', () => {
  // An invented cup from 1 November. Never the live record: the daily job adds to that, and a test that expects a date would fail once it is past.
  const opened = openCup({ month: '2026-11', opening: Array(12).fill(1), firstOfficialMonth: '2027-01' });
  const played = (date) => {
    let cup = opened;
    while (cup.scoredTo < date) {
      const day = dayAfter(cup.scoredTo);
      const last = cup.days.at(-1)?.closes ?? cup.opening;
      cup = addDay(cup, day, last.map((price, i) => price * (1 + ((i * 5 + Number(day.slice(8))) % 12) / 1000)));
    }
    return readCup(cup);
  };
  const at = (time) => Date.parse(time);

  it('says how many days are still to be scored, never how many are left on the calendar', () => {
    const cup = played('2026-12-28');
    const said = stake(cup, at('2026-12-29T05:00:00Z'));
    expect(said).toMatch(/^After 28 December, .+, with 3 days still to be scored\.$/u);
    // A late or missed run changes nothing: the sentence is about the table it sits under.
    expect(stake(cup, at('2026-12-31T23:59:59Z'))).toBe(said);
  });

  it('never speaks of a race in a month that is over', () => {
    const newYear = at('2027-01-01T00:00:00Z');
    expect(stake(played('2026-12-30'), newYear - 1)).toMatch(/, with 1 day still to be scored\.$/u);
    expect(stake(played('2026-12-30'), newYear)).toBe('The last day of December is still being counted.');
    expect(stake(played('2026-12-29'), at('2027-01-01T06:00:00Z'))).toBe('The last days of December are still being counted.');
    expect(stake(played('2026-12-31'), at('2027-01-01T09:00:00Z'))).toMatch(/ January starts with every sign on zero\.$/u);
    expect(stake(played('2027-01-30'), at('2027-02-01T05:00:00Z'))).toBe('The last day of January is still being counted.');
    expect(stake(played('2027-01-01'), at('2027-01-02T05:00:00Z'))).toMatch(/^After 1 January, .+, with 30 days still to be scored\.$/u);
  });

  it('says nobody can catch the leader only when nobody can', () => {
    const cup = { ...played('2026-12-29'), order: CUP_SIGNS.map((_, i) => i) };
    const gap = (points) => ({ ...cup, total: [100 + points, 100, ...Array(10).fill(0)] });
    const now = at('2026-12-30T05:00:00Z');
    expect(stake(gap(22), now)).toBe('After 29 December, Taurus is 22 points behind Aries, with 2 days still to be scored.');
    expect(stake(gap(22.5), now)).toBe('After 29 December, nobody can catch Aries, with 2 days still to be scored.');
    expect(stake(gap(0.5), now)).toBe('After 29 December, Taurus is only half a point behind Aries, with 2 days still to be scored.');
    expect(stake(gap(0), now)).toBe('After 29 December, nothing separates them, with 2 days still to be scored.');
  });
});

describe('the risk line', () => {
  it('stands beside the buy buttons when the stadium cannot load', async () => {
    const app = await read('src/app.jsx');
    const plain = app.slice(app.indexOf('function CampaignCupPlain'), app.indexOf('function CampaignCup('));
    expect(plain).toContain('<FomoBuyButton');
    expect(plain).toContain(RISK);
  });
});

describe('the Cup without JavaScript', () => {
  it('is exactly what the renderer writes for the record the page carries', () => {
    expect(stampZodiacCup(html, { record: committed, registry, season: 'leo' })).toBe(html);
  });

  it('lists the twelve signs once, in order of points, each with a price-free way to buy, read and check', () => {
    const cup = readCup(committed);
    const region = regionOf(html, CUP_REGION);
    const rows = region.match(/<li class="cup-static__row[\s\S]*?<\/li>/gu);
    expect(rows.map((row) => row.match(/data-static-sign="([a-z]+)"/u)[1])).toEqual(cup.order.map((i) => CUP_SIGNS[i]));
    let last = Infinity;
    for (const [at, row] of rows.entries()) {
      const { slug, name } = SIGNS[cup.order[at]];
      const { address } = registry.assets.find((item) => item.sign === slug).representations.find((item) => item.chain === 'solana');
      expect(row).toContain(`href="https://fomo.family/coin?address=${address}&amp;chainId=1399811149" rel="external nofollow" data-fomo-buy="${slug}">Buy ${name} with Fomo</a>`);
      expect(row).toContain(`/assets/zodiac-icons/48/${slug}.webp`);
      expect(row).toContain(`${formatPoints(cup.total[cup.order[at]])} points`);
      expect(cup.total[cup.order[at]]).toBeLessThanOrEqual(last);
      last = cup.total[cup.order[at]];
    }
    expect(text(region)).toContain(RULE);
    expect(text(region)).toContain(countedTo(cup));
    expect(text(region)).toContain(RISK);
    expect(text(region)).toContain('A place in the table says nothing about what a price will do next.');
    expect(region).not.toMatch(/[–—]/u);
  });

  it('carries on without a wallet count and refuses a record that does not add up', () => {
    const { crowd: _, ...uncounted } = committed;
    const without = renderStaticCup(uncounted, registry, 'leo');
    expect(without).not.toContain('wallets fill the stands');
    expect(without).toContain('<p>One trophy a month.</p>');
    const altered = structuredClone(committed);
    altered.days[0].points[0] += 1;
    expect(readCup(altered)).toBeNull();
    expect(() => renderStaticCup(altered, registry, 'leo')).toThrow('does not follow');
    expect(() => regionOf('<h1>Terminal</h1>', CUP_REGION)).toThrow('no zodiac-cup region');
  });
});

describe('the record on the page', () => {
  it('is data, never markup', () => {
    const hostile = renderCupRecord({ note: '</script><script>alert(1)</script>' });
    expect(hostile.match(/<\/script>/gu)).toHaveLength(1);
    expect(JSON.parse(hostile.match(/>([\s\S]*)<\/script>$/u)[1])).toEqual({ note: '</script><script>alert(1)</script>' });
    expect(regionOf(html, CUP_RECORD_REGION)).toContain('<script type="application/json" id="zodiac-cup-record">');
  });

  it('gives every sign a last recorded price, and a crowd only when the whole read is there', () => {
    const cup = readCup(record);
    expect(cup.closes).toHaveLength(12);
    expect(cup.closes.every((close) => close > 0)).toBe(true);
    expect(cup.crowd.all).toBe(record.crowd.holders.reduce((sum, n) => sum + n, 0));
    for (const crowd of [undefined, { ...record.crowd, holders: record.crowd.holders.slice(1) }, { ...record.crowd, supply: undefined }, { ...record.crowd, readAt: 'soon' }]) {
      expect(readCup({ ...record, crowd })?.crowd ?? null).toBeNull();
    }
  });

  it('runs the cup year from July to June', () => {
    expect(cupYear('2026-12')[0]).toBe('2026-07');
    expect(cupYear('2027-06')).toEqual(cupYear('2026-07'));
    expect(cupYear('2027-07')[0]).toBe('2027-07');
  });
});

describe('the Cup as shipped', () => {
  it('is the bundle of its source', async () => {
    const shared = { minify: true, charset: 'utf8', legalComments: 'none', target: ['es2021', 'chrome100', 'firefox100', 'safari15'], bundle: true, write: false };
    const [script, styles] = await Promise.all([
      build({ ...shared, entryPoints: [resolve(root, 'src/zodiac-cup/index.mjs')], format: 'esm' }),
      build({ ...shared, entryPoints: [resolve(root, 'src/zodiac-cup/styles.css')], external: ['/assets/*', '/fonts/*'] }),
    ]);
    const withoutBanner = (file) => file.slice(file.indexOf('\n') + 1);
    expect(withoutBanner(await read('public/assets/zodiac-cup.js'))).toBe(script.outputFiles[0].text);
    expect(withoutBanner(await read('public/assets/zodiac-cup.css'))).toBe(styles.outputFiles[0].text);
  });

  it('has a film and a still of its own for every sign, wide and tall, and nothing left over', async () => {
    const dir = resolve(root, `public${MEDIA}film`);
    const expected = CUP_SIGNS.flatMap((sign) => ['.mp4', '.webp', '-tall.mp4', '-tall.webp', '-stand.webp'].map((end) => sign + end));
    expect((await readdir(dir)).sort()).toEqual(expected.sort());
  });

  it('is cached for a year under its version, while the script and styles are always checked', async () => {
    const { headers } = JSON.parse(await read('vercel.json'));
    const cacheOf = (source) => headers.find((entry) => entry.source === source)?.headers.find(({ key }) => key === 'Cache-Control')?.value;
    expect(MEDIA).toBe('/assets/zodiac-cup/v1/');
    expect(cacheOf('/assets/zodiac-cup/v1/(.*)')).toBe('public, max-age=31536000, immutable');
    for (const file of ['js', 'css']) expect(cacheOf(`/assets/zodiac-cup.${file}`)).toBe('public, max-age=0, must-revalidate');
  });
});
