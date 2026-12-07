import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it, vi } from 'vitest';
import { FUNNEL_EVENTS } from '../src/lib/funnel/events';
import {
  FUNNEL_STEPS,
  MAX_COMPLETE_DAYS,
  MAX_REPORT_DAYS,
  REPORT_RPC,
  ReportError,
  USAGE,
  buildReport,
  dailyCounts,
  fetchReport,
  formatReport,
  parseArgs,
  runReport,
} from './funnel-counts-report.mjs';

const ENV = { PUBLIC_SUPABASE_URL: 'https://example.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'sb_secret_service-role-test-value-0123' };
const migration = readFileSync(new URL('../supabase/migrations/20261204090000_funnel_counts_daily.sql', import.meta.url), 'utf8').replace(/--.*$/gmu, '');
const sqlSuite = readFileSync(new URL('../supabase/tests/funnel_counts_daily.sql', import.meta.url), 'utf8');
const SCRIPT = fileURLToPath(new URL('./funnel-counts-report.mjs', import.meta.url));

/** What the database answers: every day of the window, oldest first, each step in order, 0 where nothing was counted. */
function rows(lastDay, days, cells = {}) {
  const out = [];
  for (let back = days - 1; back >= 0; back -= 1) {
    const day = new Date(Date.parse(`${lastDay}T00:00:00Z`) - back * 86_400_000).toISOString().slice(0, 10);
    for (const { event } of FUNNEL_STEPS) out.push({ day_utc: day, event, count: cells[`${day} ${event}`] ?? 0 });
  }
  return out;
}

const answer = (body, status = 200) => vi.fn(async (_url, _init) => new Response(JSON.stringify(body), { status }));

/** The report function at one instant: the days asked for, ending on that instant's UTC date, as the SQL answers. */
function databaseAt(instant) {
  return vi.fn(async (url, _init) => {
    const days = Number(new URL(url).searchParams.get('report_days'));
    if (!Number.isInteger(days) || days < 1 || days > MAX_REPORT_DAYS) return new Response(JSON.stringify({ code: '22023' }), { status: 400 });
    return new Response(JSON.stringify(rows(new Date(instant).toISOString().slice(0, 10), days)), { status: 200 });
  });
}

const WEEK = {
  '2026-12-01 chart_started': 12, '2026-12-01 chart_completed': 9, '2026-12-01 chart_saved_local': 4,
  '2026-12-04 chart_started': 40, '2026-12-04 chart_completed': 31, '2026-12-04 chart_saved_local': 11, '2026-12-04 profile_opened_with_save': 6,
  '2026-12-06 return_today_d2_d7': 3, '2026-12-07 chart_started': 8,
};

describe('the funnel counts report', () => {
  it('names the five steps in the order the site sends them, and asks the database only what it answers', () => {
    expect(FUNNEL_STEPS.map(({ event }) => event)).toEqual([...FUNNEL_EVENTS]);
    expect(migration).toContain(`create or replace function public.${REPORT_RPC}(report_scope text, report_days integer)`);
    expect(migration).toContain(`report_days < 1 or report_days > ${MAX_REPORT_DAYS}`);
    expect(migration).toContain("report_scope not in ('preview', 'production')");
    const steps = migration.match(/pg_catalog\.unnest\(array\[([^\]]*)\]\)/u)?.[1] ?? '';
    expect(steps.split(',').map((word) => word.trim().slice(1, -1))).toEqual([...FUNNEL_EVENTS]);
    // Read only: a stable function that writes nothing (its grants are held in src/lib/funnel/count-api.test.ts).
    const report = migration.slice(migration.indexOf(`function public.${REPORT_RPC}(`));
    expect(report).toMatch(/returns table \(day_utc date, event text, count bigint\)\s+language plpgsql\s+stable\s+security invoker\s+set search_path = ''/u);
    expect(report).not.toMatch(/\b(?:insert|update|delete|truncate|merge)\b/iu);
  });

  it('reads --days from 1 to 90, --scope production or preview, --json and --complete-day, and nothing else', () => {
    expect(parseArgs([])).toEqual({ days: 7, completeDay: false, scope: 'production', json: false, help: false });
    expect(parseArgs(['--days', '30', '--scope', 'preview', '--json'])).toEqual({ days: 30, completeDay: false, scope: 'preview', json: true, help: false });
    expect(parseArgs(['--days=1', '--scope=production'])).toMatchObject({ days: 1, scope: 'production' });
    expect(parseArgs(['--days', '90']).days).toBe(90);
    expect(parseArgs(['--help']).help).toBe(true);
    for (const days of ['0', '91', '365', '7.5', '-7', '7d', '', ' 7', '1e1']) {
      expect(() => parseArgs(['--days', days]), days).toThrow(/--days takes a whole number from 1 to 90/u);
    }
    expect(() => parseArgs(['--days'])).toThrow(/--days takes/u);
    expect(() => parseArgs(['--scope', 'Production'])).toThrow(/--scope takes production or preview/u);
    expect(() => parseArgs(['--scope', 'staging'])).toThrow(/--scope takes production or preview/u);
    expect(() => parseArgs(['--scope'])).toThrow(/--scope takes/u);
    expect(() => parseArgs(['--days', '7', '--days', '30'])).toThrow(/--days is given twice/u);
    expect(() => parseArgs(['--json=1'])).toThrow(/--json takes no value/u);
    expect(() => parseArgs(['--weeks', '4'])).toThrow(/unknown option --weeks/u);
    // A stray value, such as a key pasted in the wrong place, is never repeated.
    for (const stray of [ENV.SUPABASE_SERVICE_ROLE_KEY, `--${ENV.SUPABASE_SERVICE_ROLE_KEY}`, 'production']) {
      const failure = (() => { try { parseArgs([stray]); } catch (error) { return error; } })();
      expect(failure).toBeInstanceOf(ReportError);
      expect(failure.message).toBe('unexpected argument');
    }
    const scope = (() => { try { parseArgs(['--scope', ENV.SUPABASE_SERVICE_ROLE_KEY]); } catch (error) { return error; } })();
    expect(scope.message).not.toContain(ENV.SUPABASE_SERVICE_ROLE_KEY);
  });

  it('asks Supabase read only, with one GET for one scope and window, with the service role from the environment', async () => {
    const fetcher = answer(rows('2026-12-07', 7));
    const table = await fetchReport({ env: ENV, fetcher, scope: 'preview', days: 7 });
    expect(table).toHaveLength(7);
    expect(fetcher).toHaveBeenCalledOnce();
    const [url, init] = fetcher.mock.calls[0];
    expect(url).toBe('https://example.supabase.co/rest/v1/rpc/funnel_counts_report_v1?report_scope=preview&report_days=7');
    expect(init.method).toBe('GET');
    expect(init.body).toBeUndefined();
    expect(init.redirect).toBe('error');
    expect(init.signal).toBeInstanceOf(AbortSignal);
    expect(init.headers.apikey).toBe(ENV.SUPABASE_SERVICE_ROLE_KEY);
    expect(init.headers.authorization).toBeUndefined();
    expect(new URL(url).searchParams.toString()).not.toContain(ENV.SUPABASE_SERVICE_ROLE_KEY);
    // A legacy JWT service key also goes as a bearer token, as the other report sends it.
    const legacy = answer(rows('2026-12-07', 1));
    await fetchReport({ env: { ...ENV, SUPABASE_SERVICE_ROLE_KEY: 'eyJhbGciOiJIUzI1NiJ9.legacy-service-key' }, fetcher: legacy, days: 1 });
    expect(legacy.mock.calls[0][1].headers.authorization).toBe('Bearer eyJhbGciOiJIUzI1NiJ9.legacy-service-key');
    expect(legacy.mock.calls[0][0]).toContain('report_scope=production&report_days=1');
  });

  it('refuses to run without a project URL or key, and never puts the key, the URL or a reply in a message', async () => {
    const fail = (env, fetcher) => fetchReport({ env, fetcher, days: 7 }).catch((error) => error);
    expect((await fail({}, answer([]))).message).toMatch(/PUBLIC_SUPABASE_URL/u);
    expect((await fail({ PUBLIC_SUPABASE_URL: ENV.PUBLIC_SUPABASE_URL }, answer([]))).message).toMatch(/SUPABASE_SERVICE_ROLE_KEY/u);
    const failures = [
      [answer({ message: `bad key ${ENV.SUPABASE_SERVICE_ROLE_KEY}` }, 401), /^Supabase answered 401; check SUPABASE_SERVICE_ROLE_KEY\.$/u],
      [answer({ code: 'PGRST202' }, 404), /^Supabase answered 404; is the funnel_counts_daily migration applied\?$/u],
      [answer({ code: '22023' }, 400), /^Supabase answered 400; the database refused the scope or the day range\.$/u],
      [answer({}, 503), /^Supabase answered 503\.$/u],
      [vi.fn(async () => { throw new TypeError(`fetch failed for ${ENV.PUBLIC_SUPABASE_URL} with ${ENV.SUPABASE_SERVICE_ROLE_KEY}`); }), /^Supabase could not be reached\.$/u],
      [vi.fn(async () => new Response('<html>proxy</html>', { status: 200 })), /^Unexpected response from Supabase\.$/u],
      [answer(rows('2026-12-07', 6)), /^Unexpected response from Supabase\.$/u],
    ];
    for (const [fetcher, message] of failures) {
      const failure = await fail(ENV, fetcher);
      expect(failure).toBeInstanceOf(ReportError);
      expect(failure.message).toMatch(message);
      expect(failure.message).not.toContain(ENV.SUPABASE_SERVICE_ROLE_KEY);
      expect(failure.message).not.toContain('example.supabase.co');
    }
  });

  it('takes the answer only when it holds every day of the window with each step in order', () => {
    const good = rows('2026-12-07', 2, { '2026-12-07 chart_started': 5 });
    expect(dailyCounts(good, 2)).toEqual([
      { day: '2026-12-06', counts: { chart_started: 0, chart_completed: 0, chart_saved_local: 0, profile_opened_with_save: 0, return_today_d2_d7: 0 } },
      { day: '2026-12-07', counts: { chart_started: 5, chart_completed: 0, chart_saved_local: 0, profile_opened_with_save: 0, return_today_d2_d7: 0 } },
    ]);
    // A bigint the REST API sends as a string still reads as a count.
    expect(dailyCounts(good.map((row) => ({ ...row, count: String(row.count) })), 2)[1].counts.chart_started).toBe(5);
    const broken = [
      null, {}, good.slice(1), [...good, good[0]], [...good.slice(5), ...good.slice(0, 5)],
      good.map((row, index) => (index === 1 ? { ...row, event: 'chart_saved_local' } : row)),
      good.map((row, index) => (index === 1 ? { ...row, event: 'chart_viewed' } : row)),
      good.map((row, index) => (index === 6 ? { ...row, day_utc: '2026-12-06' } : row)),
      good.map((row, index) => (index === 0 ? { ...row, count: -1 } : row)),
      good.map((row, index) => (index === 0 ? { ...row, count: 1.5 } : row)),
      good.map((row, index) => (index === 0 ? { ...row, count: 'many' } : row)),
      good.map((row, index) => (index === 0 ? { ...row, count: null } : row)),
      good.map((row) => ({ ...row, day_utc: row.day_utc === '2026-12-06' ? '2026-12-05' : row.day_utc })),
      good.map((row) => ({ ...row, day_utc: row.day_utc === '2026-12-06' ? '2026-02-30' : row.day_utc })),
    ];
    for (const answerRows of broken) expect(() => dailyCounts(answerRows, 2), JSON.stringify(answerRows)?.slice(0, 80)).toThrow(/Unexpected response from Supabase/u);
  });

  it('prints every day, the week and the rate from each step to the next, in plain words', async () => {
    const text = await runReport({ argv: [], env: ENV, fetcher: answer(rows('2026-12-07', 7, WEEK)) });
    const lines = text.split('\n');
    expect(lines[0]).toBe('Funnel counts, production, 7 UTC days: 2026-12-01 to 2026-12-07');
    expect(lines[2]).toBe('Day         Started  Completed  Saved  Profile  Returned');
    expect(lines.filter((line) => /^\d{4}-\d{2}-\d{2} {2,}\d/u.test(line))).toHaveLength(7);
    expect(text).toContain('2026-12-01       12          9      4        0         0');
    expect(text).toContain('2026-12-02        0          0      0        0         0');
    expect(text).toContain('2026-12-04       40         31     11        6         0');
    expect(text).toContain('2026-12-07        8          0      0        0         0');
    expect(text).toContain('Week                      Started  Completed  Saved  Profile  Returned');
    expect(text).toContain('2026-12-01 to 2026-12-07       60         40     15        6         3');
    expect(text).not.toContain('Total');
    expect(text).toContain('Step to step, over all 7 days');
    expect(text).toContain('  Started to completed   67%  40 of 60');
    expect(text).toContain('  Completed to saved     38%  15 of 40');
    expect(text).toContain('  Saved to profile       40%  6 of 15');
    expect(text).toContain('  Profile to returned    50%  3 of 6');
    expect(text).toContain('Steps: Started is chart_started, Completed is chart_completed, Saved is chart_saved_local, Profile is profile_opened_with_save, Returned is return_today_d2_d7.');
    expect(text).toContain('so these are daily totals, not people');
    expect(text).toContain('2026-12-07 is today in UTC and still counting.');
    expect(`${text}\n${USAGE}`).not.toMatch(/[–—]/u);
  });

  it('splits a longer window into weeks ending today, the oldest possibly shorter, with a total', async () => {
    const text = await runReport({ argv: ['--days', '10', '--scope', 'preview'], env: ENV, fetcher: answer(rows('2026-12-07', 10, { ...WEEK, '2026-11-28 chart_started': 2 })) });
    expect(text.split('\n')[0]).toBe('Funnel counts, preview, 10 UTC days: 2026-11-28 to 2026-12-07');
    expect(text).toContain('2026-11-28 to 2026-11-30 (3 days)        2          0      0        0         0');
    expect(text).toContain('2026-12-01 to 2026-12-07                60         40     15        6         3');
    expect(text).toContain('Total                                   62         40     15        6         3');
    expect(text).toContain('  Started to completed   65%  40 of 62');
    const single = await runReport({ argv: ['--days=1'], env: ENV, fetcher: answer(rows('2026-12-07', 1)) });
    expect(single).toContain('Funnel counts, production, 1 UTC day: 2026-12-07');
    expect(single).toContain('2026-12-07 (1 day)');
    expect(single).toContain('Step to step, over the day');
    expect(single).toContain('  Started to completed   n/a  0 of 0');
  });

  it('prints JSON with the exact step names when --json is given', async () => {
    const text = await runReport({ argv: ['--json', '--days', '8'], env: ENV, fetcher: answer(rows('2026-12-07', 8, WEEK)) });
    const report = JSON.parse(text);
    expect(report).toMatchObject({ scope: 'production', days: 8, from: '2026-11-30', to: '2026-12-07', completeDay: false, today: '2026-12-07', steps: [...FUNNEL_EVENTS] });
    expect(report.daily).toHaveLength(8);
    expect(report.daily[1]).toEqual({ day: '2026-12-01', chart_started: 12, chart_completed: 9, chart_saved_local: 4, profile_opened_with_save: 0, return_today_d2_d7: 0 });
    expect(report.weeks).toEqual([
      { from: '2026-11-30', to: '2026-11-30', days: 1, chart_started: 0, chart_completed: 0, chart_saved_local: 0, profile_opened_with_save: 0, return_today_d2_d7: 0 },
      { from: '2026-12-01', to: '2026-12-07', days: 7, chart_started: 60, chart_completed: 40, chart_saved_local: 15, profile_opened_with_save: 6, return_today_d2_d7: 3 },
    ]);
    expect(report.totals).toEqual({ chart_started: 60, chart_completed: 40, chart_saved_local: 15, profile_opened_with_save: 6, return_today_d2_d7: 3 });
    expect(report.rates).toEqual([
      { from: 'chart_started', to: 'chart_completed', numerator: 40, denominator: 60, percent: 67 },
      { from: 'chart_completed', to: 'chart_saved_local', numerator: 15, denominator: 40, percent: 38 },
      { from: 'chart_saved_local', to: 'profile_opened_with_save', numerator: 6, denominator: 15, percent: 40 },
      { from: 'profile_opened_with_save', to: 'return_today_d2_d7', numerator: 3, denominator: 6, percent: 50 },
    ]);
    expect(text).not.toContain(ENV.SUPABASE_SERVICE_ROLE_KEY);
    expect(text).not.toContain('example.supabase.co');
  });

  it('prints its usage for --help without asking Supabase', async () => {
    const fetcher = vi.fn();
    expect(await runReport({ argv: ['--help'], env: {}, fetcher })).toBe(USAGE);
    expect(fetcher).not.toHaveBeenCalled();
    expect(formatReport(buildReport(dailyCounts(rows('2026-12-07', 7), 7), { scope: 'production' }))).toContain('  Started to completed   n/a  0 of 0');
  });
});

describe('the funnel counts report with --complete-day', () => {
  const COMPLETE_WEEK = ['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06'];

  it('reads --complete-day as a switch and takes --days from 1 to 89 with it, one fewer than the database allows', () => {
    expect(MAX_COMPLETE_DAYS).toBe(MAX_REPORT_DAYS - 1);
    expect(parseArgs(['--complete-day'])).toEqual({ days: 7, completeDay: true, scope: 'production', json: false, help: false });
    expect(parseArgs(['--days', '30', '--complete-day', '--scope', 'preview', '--json'])).toEqual({ days: 30, completeDay: true, scope: 'preview', json: true, help: false });
    expect(parseArgs(['--complete-day', '--days=1']).days).toBe(1);
    expect(parseArgs(['--complete-day', '--days', '89']).days).toBe(89);
    expect(parseArgs(['--days', '90']).days).toBe(90);
    // Checked once every option is read, so the order does not matter.
    for (const argv of [['--complete-day', '--days', '90'], ['--days=90', '--complete-day'], ['--days', '0', '--complete-day'], ['--complete-day', '--days', '7.5'], ['--complete-day', '--days']]) {
      expect(() => parseArgs(argv), argv.join(' ')).toThrow(/^--days takes a whole number from 1 to 89 with --complete-day$/u);
    }
    expect(() => parseArgs(['--complete-day=yes'])).toThrow(/^--complete-day takes no value$/u);
    expect(() => parseArgs(['--complete-day', '--complete-day'])).toThrow(/^--complete-day is given twice$/u);
  });

  it('refuses --until with or without --complete-day, since the database ends every window on its own UTC date', async () => {
    for (const argv of [['--until', '2026-12-06'], ['--until=2026-12-06'], ['--complete-day', '--until', '2026-12-06'], ['--until=2026-12-06', '--complete-day', '--days', '7']]) {
      expect(() => parseArgs(argv), argv.join(' ')).toThrow(/^unknown option --until$/u);
      const fetcher = vi.fn();
      await expect(runReport({ argv, env: ENV, fetcher }), argv.join(' ')).rejects.toThrow(/^unknown option --until$/u);
      expect(fetcher).not.toHaveBeenCalled();
    }
    // The function takes a scope and a number of days, and ends on the database's own UTC date: no end date passes through.
    expect(migration).toContain(`function public.${REPORT_RPC}(report_scope text, report_days integer)`);
    expect(migration).toContain("last_day constant date := (pg_catalog.now() at time zone 'UTC')::date;");
    expect(USAGE).not.toContain('--until');
  });

  it('asks for one more day and leaves out the database today, naming the exact complete window', async () => {
    const fetcher = answer(rows('2026-12-07', 8, WEEK));
    const text = await runReport({ argv: ['--complete-day'], env: ENV, fetcher });
    expect(fetcher).toHaveBeenCalledOnce();
    const [url, init] = fetcher.mock.calls[0];
    expect(url).toBe('https://example.supabase.co/rest/v1/rpc/funnel_counts_report_v1?report_scope=production&report_days=8');
    expect(init.method).toBe('GET');
    const lines = text.split('\n');
    expect(lines[0]).toBe('Funnel counts, production, 7 complete UTC days: 2026-11-30 to 2026-12-06');
    expect(lines.filter((line) => /^\d{4}-\d{2}-\d{2} {2,}\d/u.test(line)).map((line) => line.slice(0, 10))).toEqual(COMPLETE_WEEK);
    // Today's 8 starts are still coming in, so no row, week, total or rate holds them.
    expect(text).not.toMatch(/^2026-12-07/mu);
    expect(text).toContain('2026-11-30 to 2026-12-06       52         40     15        6         3');
    expect(text).not.toContain('Total');
    expect(text).toContain('Step to step, over all 7 days');
    expect(text).toContain('  Started to completed   77%  40 of 52');
    expect(lines.at(-1)).toBe('2026-12-06 is the last complete UTC day; 2026-12-07, today in UTC, is still counting and is left out.');
    expect(text).not.toContain('is today in UTC and still counting');
    expect(text).not.toMatch(/[–—]/u);
  });

  it('combines with --days and --scope, up to the 90 days the database answers', async () => {
    const ten = answer(rows('2026-12-07', 11, { ...WEEK, '2026-11-27 chart_started': 2 }));
    const text = await runReport({ argv: ['--days', '10', '--scope', 'preview', '--complete-day'], env: ENV, fetcher: ten });
    expect(ten.mock.calls[0][0]).toMatch(/\?report_scope=preview&report_days=11$/u);
    expect(text.split('\n')[0]).toBe('Funnel counts, preview, 10 complete UTC days: 2026-11-27 to 2026-12-06');
    expect(text).toContain('2026-11-27 to 2026-11-29 (3 days)        2          0      0        0         0');
    expect(text).toContain('2026-11-30 to 2026-12-06                52         40     15        6         3');
    expect(text).toContain('Total                                   54         40     15        6         3');
    const one = answer(rows('2026-12-07', 2, { '2026-12-06 chart_started': 4, '2026-12-07 chart_started': 9 }));
    const single = await runReport({ argv: ['--complete-day', '--days=1'], env: ENV, fetcher: one });
    expect(one.mock.calls[0][0]).toMatch(/&report_days=2$/u);
    expect(single).toContain('Funnel counts, production, 1 complete UTC day: 2026-12-06');
    expect(single).toContain('2026-12-06 (1 day)        4          0      0        0         0');
    expect(single).toContain('Step to step, over the day');
    expect(single).toContain('  Started to completed    0%  0 of 4');
    const most = answer(rows('2026-12-07', MAX_REPORT_DAYS));
    const longest = JSON.parse(await runReport({ argv: ['--complete-day', '--days', String(MAX_COMPLETE_DAYS), '--json'], env: ENV, fetcher: most }));
    expect(most.mock.calls[0][0]).toMatch(new RegExp(`&report_days=${MAX_REPORT_DAYS}$`, 'u'));
    expect(longest).toMatchObject({ days: MAX_COMPLETE_DAYS, from: '2026-09-09', to: '2026-12-06', completeDay: true, today: '2026-12-07' });
    // The longest window it asks for, 90 days with today, is one the SQL suite runs against the function.
    expect(sqlSuite).toContain(`select pg_temp.assert_funnel_report('production', ${MAX_REPORT_DAYS}, array[`);
    // An answer without the extra day is refused, never shown as complete days.
    const short = await runReport({ argv: ['--complete-day'], env: ENV, fetcher: answer(rows('2026-12-07', 7)) }).catch((error) => error);
    expect(short).toBeInstanceOf(ReportError);
    expect(short.message).toBe('Unexpected response from Supabase.');
  });

  it('prints JSON that marks the days complete and names the day left out', async () => {
    const text = await runReport({ argv: ['--json', '--complete-day', '--days', '7'], env: ENV, fetcher: answer(rows('2026-12-07', 8, WEEK)) });
    const report = JSON.parse(text);
    expect(report).toMatchObject({ scope: 'production', days: 7, from: '2026-11-30', to: '2026-12-06', completeDay: true, today: '2026-12-07', steps: [...FUNNEL_EVENTS] });
    expect(report.daily.map(({ day }) => day)).toEqual(COMPLETE_WEEK);
    expect(report.weeks).toEqual([
      { from: '2026-11-30', to: '2026-12-06', days: 7, chart_started: 52, chart_completed: 40, chart_saved_local: 15, profile_opened_with_save: 6, return_today_d2_d7: 3 },
    ]);
    expect(report.totals).toEqual({ chart_started: 52, chart_completed: 40, chart_saved_local: 15, profile_opened_with_save: 6, return_today_d2_d7: 3 });
    expect(report.rates[0]).toEqual({ from: 'chart_started', to: 'chart_completed', numerator: 40, denominator: 52, percent: 77 });
    expect(text).not.toContain(ENV.SUPABASE_SERVICE_ROLE_KEY);
    expect(text).not.toContain('example.supabase.co');
  });

  it('ends on the day before the database UTC date on either side of midnight, whatever the clock of this machine says', async () => {
    // A machine clock months away: the window follows the database alone.
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2027-03-01T12:00:00.000Z') });
    try {
      const window = async (instant, argv = ['--complete-day']) => JSON.parse(await runReport({ argv: [...argv, '--json'], env: ENV, fetcher: databaseAt(instant) }));
      expect(await window('2026-12-06T23:59:59.999Z')).toMatchObject({ days: 7, from: '2026-11-29', to: '2026-12-05', completeDay: true, today: '2026-12-06' });
      expect(await window('2026-12-07T00:00:00.000Z')).toMatchObject({ days: 7, from: '2026-11-30', to: '2026-12-06', completeDay: true, today: '2026-12-07' });
      expect(await window('2026-12-07T23:59:59.999Z')).toMatchObject({ days: 7, from: '2026-11-30', to: '2026-12-06', completeDay: true, today: '2026-12-07' });
      // Without it the same instants end on the database's today, still counting.
      expect(await window('2026-12-06T23:59:59.999Z', [])).toMatchObject({ days: 7, from: '2026-11-30', to: '2026-12-06', completeDay: false, today: '2026-12-06' });
      expect(await window('2026-12-07T00:00:00.000Z', [])).toMatchObject({ days: 7, from: '2026-12-01', to: '2026-12-07', completeDay: false, today: '2026-12-07' });
      // Across a new year and a leap day.
      expect(await window('2027-01-01T00:00:00.000Z', ['--complete-day', '--days', '1'])).toMatchObject({ days: 1, from: '2026-12-31', to: '2026-12-31', today: '2027-01-01' });
      expect(await window('2028-03-01T00:00:00.000Z', ['--complete-day', '--days', '2'])).toMatchObject({ days: 2, from: '2028-02-28', to: '2028-02-29', today: '2028-03-01' });
    } finally {
      vi.useRealTimers();
    }
  });

  it('is described by --help and runs from the command line', () => {
    expect(USAGE).toContain('  --complete-day  end on yesterday, the last complete UTC day, and leave out');
    expect(USAGE).toContain(`today, whose counts are still coming in (--days 1 to ${MAX_COMPLETE_DAYS})`);
    expect(USAGE).toContain("Today is the database's UTC date, not this machine's.");
    expect(USAGE).not.toMatch(/[–—]/u);
    // The real command, with no Supabase settings in its environment, so it can reach nothing.
    const run = (...argv) => spawnSync(process.execPath, [SCRIPT, ...argv], { encoding: 'utf8', env: { PATH: process.env.PATH ?? '' }, timeout: 30_000 });
    const help = run('--complete-day', '--help');
    expect([help.status, help.stdout, help.stderr]).toEqual([0, `${USAGE}\n`, '']);
    for (const [argv, message] of [
      [['--complete-day', '--days', '90'], '--days takes a whole number from 1 to 89 with --complete-day'],
      [['--complete-day', '--until', '2026-12-06'], 'unknown option --until'],
      [['--complete-day', '--complete-day'], '--complete-day is given twice'],
      [['--complete-day', '--days', '7'], 'Set PUBLIC_SUPABASE_URL to the project URL (https://<project>.supabase.co).'],
    ]) {
      const result = run(...argv);
      expect([result.status, result.stdout, result.stderr], argv.join(' ')).toEqual([1, '', `funnel-counts-report: ${message}\n`]);
    }
  });
});
