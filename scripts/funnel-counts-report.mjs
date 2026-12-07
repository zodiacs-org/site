#!/usr/bin/env node
/**
 * Prints the five anonymous funnel counts (ZOD-428, migration
 * 20261204090000_funnel_counts_daily.sql) for the last 7 UTC days, or any
 * number of days up to 90: every day, each week, and the rate from each step
 * to the next. Read only: one GET of public.funnel_counts_report_v1 through
 * the Supabase REST API with the service role, the only role that may call
 * it. The database's own UTC date ends the window, so the last day is today
 * and still counting. With --complete-day the script asks for one more day
 * and leaves out the last one, today, so the window ends on yesterday, the
 * last complete UTC day, by the database's clock rather than this machine's.
 *
 *   PUBLIC_SUPABASE_URL=https://<project>.supabase.co \
 *   SUPABASE_SERVICE_ROLE_KEY=... \
 *   node scripts/funnel-counts-report.mjs [--days 1-90] [--complete-day] [--scope production|preview] [--json]
 *
 * The key is read from the environment and only ever sent to that URL; it is
 * never printed, and neither is the URL.
 */
import { pathToFileURL } from 'node:url';
import { serviceRequest } from './guide-feedback-report.mjs';

/** The five steps in the order a visitor meets them, as src/lib/funnel/events.ts lists them (the test holds them equal). */
export const FUNNEL_STEPS = Object.freeze([
  Object.freeze({ event: 'chart_started', label: 'Started' }),
  Object.freeze({ event: 'chart_completed', label: 'Completed' }),
  Object.freeze({ event: 'chart_saved_local', label: 'Saved' }),
  Object.freeze({ event: 'profile_opened_with_save', label: 'Profile' }),
  Object.freeze({ event: 'return_today_d2_d7', label: 'Returned' }),
]);
export const REPORT_RPC = 'funnel_counts_report_v1';
export const REPORT_SCOPES = Object.freeze(['production', 'preview']);
/** The database refuses more: 90 days of five steps is 450 rows, under the REST API's 1,000-row default. */
export const MAX_REPORT_DAYS = 90;
/** --complete-day asks for one more day than it shows, today, so it shows one day fewer than the database allows. */
export const MAX_COMPLETE_DAYS = MAX_REPORT_DAYS - 1;
const REQUEST_TIMEOUT_MS = 20_000;
const DAY_MS = 86_400_000;

export const USAGE = [
  'Usage: node scripts/funnel-counts-report.mjs [--days N] [--complete-day] [--scope production|preview] [--json]',
  '',
  `  --days N        UTC days to show, ending today: 1 to ${MAX_REPORT_DAYS} (default 7)`,
  '  --complete-day  end on yesterday, the last complete UTC day, and leave out',
  `                  today, whose counts are still coming in (--days 1 to ${MAX_COMPLETE_DAYS})`,
  '  --scope S       production (default) or preview',
  '  --json          print the report as JSON',
  '',
  "Today is the database's UTC date, not this machine's.",
  'Reads PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY from the environment.',
].join('\n');

/** An error whose message is ours alone, so it is safe to print. */
export class ReportError extends Error {}

const OPTIONS = ['--days', '--complete-day', '--scope', '--json'];
/** The options that take no value, and the setting each turns on. */
const SWITCHES = Object.freeze({ '--complete-day': 'completeDay', '--json': 'json' });

/** The options, refusing anything else. A value that is not an option name is never repeated in a message. */
export function parseArgs(argv) {
  const options = { days: 7, completeDay: false, scope: 'production', json: false, help: false };
  const seen = new Set();
  for (let index = 0; index < argv.length; index += 1) {
    const argument = String(argv[index]);
    if (argument === '--help' || argument === '-h') {
      options.help = true;
      continue;
    }
    const equals = argument.startsWith('--') ? argument.indexOf('=') : -1;
    const flag = equals > 0 ? argument.slice(0, equals) : argument;
    if (!OPTIONS.includes(flag)) {
      throw new ReportError(/^--?[a-z][a-z-]{0,24}$/u.test(flag) ? `unknown option ${flag}` : 'unexpected argument');
    }
    if (seen.has(flag)) throw new ReportError(`${flag} is given twice`);
    seen.add(flag);
    if (Object.hasOwn(SWITCHES, flag)) {
      if (equals > 0) throw new ReportError(`${flag} takes no value`);
      options[SWITCHES[flag]] = true;
      continue;
    }
    const value = equals > 0 ? argument.slice(equals + 1) : argv[(index += 1)];
    if (flag === '--days') {
      // Checked once every option is read, since --complete-day lowers the most it may be.
      options.days = typeof value === 'string' && /^\d{1,2}$/u.test(value) ? Number(value) : 0;
    } else {
      if (!REPORT_SCOPES.includes(value)) throw new ReportError('--scope takes production or preview');
      options.scope = value;
    }
  }
  const most = options.completeDay ? MAX_COMPLETE_DAYS : MAX_REPORT_DAYS;
  if (options.days < 1 || options.days > most) {
    throw new ReportError(`--days takes a whole number from 1 to ${most}${options.completeDay ? ' with --complete-day' : ''}`);
  }
  return options;
}

const FAILURE_HINTS = Object.freeze({
  400: 'the database refused the scope or the day range.',
  401: 'check SUPABASE_SERVICE_ROLE_KEY.',
  403: 'check SUPABASE_SERVICE_ROLE_KEY.',
  404: 'is the funnel_counts_daily migration applied?',
});

function isDay(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/u.test(value)) return false;
  const time = Date.parse(`${value}T00:00:00.000Z`);
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === value;
}

const nextDay = (day) => new Date(Date.parse(`${day}T00:00:00.000Z`) + DAY_MS).toISOString().slice(0, 10);

/**
 * The rows as one entry per day, oldest first. The database answers every day
 * of the window with each step in order, 0 where nothing was counted; any
 * other answer is refused rather than guessed at.
 */
export function dailyCounts(rows, days) {
  const unexpected = () => new ReportError('Unexpected response from Supabase.');
  if (!Array.isArray(rows) || rows.length !== days * FUNNEL_STEPS.length) throw unexpected();
  const table = [];
  rows.forEach((row, index) => {
    const step = FUNNEL_STEPS[index % FUNNEL_STEPS.length];
    const raw = row?.count;
    const count = typeof raw === 'string' && /^\d{1,15}$/u.test(raw) ? Number(raw) : raw;
    if (!isDay(row?.day_utc) || row.event !== step.event || !Number.isSafeInteger(count) || count < 0) throw unexpected();
    if (index % FUNNEL_STEPS.length === 0) {
      const previous = table.at(-1);
      if (previous && row.day_utc !== nextDay(previous.day)) throw unexpected();
      table.push({ day: row.day_utc, counts: {} });
    } else if (row.day_utc !== table.at(-1).day) {
      throw unexpected();
    }
    table.at(-1).counts[step.event] = count;
  });
  return table;
}

/** Reads the window from the database. Nothing is written, and only our own messages can leave this function. */
export async function fetchReport({ env, fetcher = fetch, scope = 'production', days = 7 }) {
  let request;
  try {
    request = serviceRequest(env);
  } catch (error) {
    throw new ReportError(error instanceof Error ? error.message : 'Supabase is not configured.');
  }
  const query = new URLSearchParams({ report_scope: scope, report_days: String(days) });
  let response;
  try {
    response = await fetcher(`${request.base}/rest/v1/rpc/${REPORT_RPC}?${query}`, {
      method: 'GET',
      headers: request.headers,
      // The key goes to the project URL only, never on to wherever a redirect points.
      redirect: 'error',
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch {
    throw new ReportError('Supabase could not be reached.');
  }
  if (!response.ok) {
    const hint = FAILURE_HINTS[response.status];
    throw new ReportError(`Supabase answered ${response.status}${hint ? `; ${hint}` : '.'}`);
  }
  let rows;
  try {
    rows = await response.json();
  } catch {
    throw new ReportError('Unexpected response from Supabase.');
  }
  return dailyCounts(rows, days);
}

/**
 * Daily rows, weeks of seven days ending on the last day shown (the oldest can be shorter), totals and step to step
 * rates. The table ends on the database's UTC date, today, which is still counting; with completeDay that day is
 * left out, so the report ends on yesterday, the last complete UTC day.
 */
export function buildReport(fetched, { scope, completeDay = false }) {
  const today = fetched.at(-1).day;
  const table = completeDay ? fetched.slice(0, -1) : fetched;
  const sum = (entries) => Object.fromEntries(FUNNEL_STEPS.map(({ event }) => [event, entries.reduce((total, entry) => total + entry.counts[event], 0)]));
  const weeks = [];
  for (let end = table.length; end > 0; end -= 7) {
    const block = table.slice(Math.max(0, end - 7), end);
    weeks.unshift({ from: block[0].day, to: block.at(-1).day, days: block.length, ...sum(block) });
  }
  const totals = sum(table);
  const rates = FUNNEL_STEPS.slice(1).map((step, index) => {
    const before = FUNNEL_STEPS[index];
    const numerator = totals[step.event];
    const denominator = totals[before.event];
    return { from: before.event, to: step.event, numerator, denominator, percent: denominator ? Math.round((numerator / denominator) * 100) : null };
  });
  return {
    scope,
    days: table.length,
    from: table[0].day,
    to: table.at(-1).day,
    completeDay,
    today,
    steps: FUNNEL_STEPS.map(({ event }) => event),
    daily: table.map(({ day, counts }) => ({ day, ...counts })),
    weeks,
    totals,
    rates,
  };
}

/** The report in plain words: a table of days, a table of weeks, then the rates. */
export function formatReport(report) {
  const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;
  const counted = [...report.daily, ...report.weeks, report.totals];
  const widths = FUNNEL_STEPS.map(({ event, label }) => Math.max(label.length, ...counted.map((entry) => String(entry[event]).length)));
  const line = (head, headWidth, entry) => [head.padEnd(headWidth), ...FUNNEL_STEPS.map(({ event }, index) => String(entry[event]).padStart(widths[index]))].join('  ');
  const header = (head, headWidth) => [head.padEnd(headWidth), ...FUNNEL_STEPS.map(({ label }, index) => label.padStart(widths[index]))].join('  ');
  const weekName = (week) => `${week.from === week.to ? week.from : `${week.from} to ${week.to}`}${week.days === 7 ? '' : ` (${plural(week.days, 'day')})`}`;
  const weekWidth = Math.max('Total'.length, ...report.weeks.map((week) => weekName(week).length));
  const label = (event) => FUNNEL_STEPS.find((step) => step.event === event).label;
  const rateNames = report.rates.map((rate) => `${label(rate.from)} to ${label(rate.to).toLowerCase()}`);
  const rateWidth = Math.max(...rateNames.map((name) => name.length));

  const lines = [
    `Funnel counts, ${report.scope}, ${plural(report.days, report.completeDay ? 'complete UTC day' : 'UTC day')}: ${report.from === report.to ? report.from : `${report.from} to ${report.to}`}`,
    '',
    header('Day', 10),
    ...report.daily.map((entry) => line(entry.day, 10, entry)),
    '',
    header('Week', weekWidth),
    ...report.weeks.map((week) => line(weekName(week), weekWidth, week)),
    ...(report.weeks.length > 1 ? [line('Total', weekWidth, report.totals)] : []),
    '',
    `Step to step, over ${report.days === 1 ? 'the day' : `all ${report.days} days`}`,
    ...report.rates.map((rate, index) => `  ${rateNames[index].padEnd(rateWidth)}  ${(rate.percent === null ? 'n/a' : `${rate.percent}%`).padStart(4)}  ${rate.numerator} of ${rate.denominator}`),
    '',
    `Steps: ${FUNNEL_STEPS.map((step) => `${step.label} is ${step.event}`).join(', ')}.`,
    'A browser counts each step at most once a UTC day, so these are daily totals, not people.',
    'Returned counts a browser back on Today 2 to 7 days after its first save, so it trails the saves.',
    report.completeDay
      ? `${report.to} is the last complete UTC day; ${report.today}, today in UTC, is still counting and is left out.`
      : `${report.today} is today in UTC and still counting.`,
  ];
  return lines.join('\n');
}

/** The whole run, for the command line and the tests: the text to print. */
export async function runReport({ argv = [], env = {}, fetcher = fetch } = {}) {
  const options = parseArgs(argv);
  if (options.help) return USAGE;
  // --complete-day asks for one more day, the database's today, which buildReport then leaves out.
  const days = options.completeDay ? options.days + 1 : options.days;
  const table = await fetchReport({ env, fetcher, scope: options.scope, days });
  const report = buildReport(table, options);
  return options.json ? JSON.stringify(report, null, 2) : formatReport(report);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  runReport({ argv: process.argv.slice(2), env: process.env }).then((text) => {
    console.log(text);
  }).catch((error) => {
    // Our own messages only: never echo a request, header, URL, argument value or key.
    console.error(`funnel-counts-report: ${error instanceof ReportError ? error.message : 'failed'}`);
    process.exit(1);
  });
}
