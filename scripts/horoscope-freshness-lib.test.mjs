import { spawnSync } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  HOROSCOPE_SIGNS,
  allowedEditionAge,
  assertEditionAge,
  assertHoroscopePackageFreshness,
  parseMonthlyHoroscopeEntry,
  prestagedEditionDate,
  publicationClock,
  pullRequestEditionGraceDays,
} from './horoscope-freshness-lib.mjs';

const now = new Date('2026-08-01T23:59:59.999Z');
const monthlyEntries = HOROSCOPE_SIGNS.map((sign) => ({
  sourceName: `${sign}.mdx`, sign, month: '2026-08', draft: false,
}));
const freshPackage = {
  now,
  daily: { date: '2026-08-01' },
  publication: { date: '2026-08-01' },
  manifest: { date: '2026-08-01' },
  program: { anchorDate: '2026-08-01' },
  transits: { month: '2026-08' },
  monthlyEntries,
};

describe('horoscope freshness gate', () => {
  it('accepts only the exact UTC day when the current-edition gate uses max age zero', () => {
    expect(assertEditionAge('2026-08-01', now, 0)).toBe(0);
    expect(() => assertEditionAge('2026-07-31', now, 0)).toThrow(
      'daily edition 2026-07-31 has age 1; allowed deployment range is 0-0 UTC days',
    );
    expect(() => assertEditionAge('2026-08-02', now, 0)).toThrow(/has age -1/u);
  });

  it('requires aligned daily artifacts and one complete current monthly edition', () => {
    expect(assertHoroscopePackageFreshness(freshPackage)).toEqual({
      currentDate: '2026-08-01', currentMonth: '2026-08', signCount: 12,
    });
    expect(() => assertHoroscopePackageFreshness({
      ...freshPackage,
      publication: { date: '2026-07-31' },
    })).toThrow('daily publication date 2026-07-31 does not match current UTC date 2026-08-01');
    expect(() => assertHoroscopePackageFreshness({
      ...freshPackage,
      monthlyEntries: monthlyEntries.slice(1),
    })).toThrow('monthly horoscope 2026-08 must contain exactly the 12 signs');
    // Next month may be prepared ahead of time; it stays inert until its
    // first day and never displaces the current edition.
    expect(assertHoroscopePackageFreshness({
      ...freshPackage,
      monthlyEntries: [
        ...monthlyEntries,
        ...HOROSCOPE_SIGNS.map((sign) => ({
          sourceName: `future-${sign}.mdx`, sign, month: '2026-09', draft: false,
        })),
      ],
    })).toEqual({ currentDate: '2026-08-01', currentMonth: '2026-08', signCount: 12 });
    expect(() => assertHoroscopePackageFreshness({
      ...freshPackage,
      monthlyEntries: monthlyEntries.map((entry) => ({ ...entry, month: '2026-09' })),
    })).toThrow('latest live monthly horoscope undefined does not match current UTC month 2026-08');
    expect(() => assertHoroscopePackageFreshness({
      ...freshPackage,
      monthlyEntries: monthlyEntries.map((entry) => ({ ...entry, month: '2026-07' })),
    })).toThrow('latest live monthly horoscope 2026-07 does not match current UTC month 2026-08');
  });

  it("reads a pre-staged edition as of its own date, on its publication branch only", () => {
    // The evening before: tomorrow's package sits on its publication branch
    // while its required checks run; the merge is held until 00:00 UTC.
    const evening = new Date('2026-08-01T22:45:00.000Z');
    const dispatched = { GITHUB_ACTIONS: 'true', GITHUB_REF_NAME: 'publish/daily-sky-2026-08-02-46230693335-1' };
    const pullRequest = { GITHUB_ACTIONS: 'true', GITHUB_HEAD_REF: 'publish/daily-sky-2026-08-02-46230693335-1', GITHUB_REF_NAME: '1272/merge' };
    const preview = { VERCEL_ENV: 'preview', VERCEL_GIT_COMMIT_REF: 'publish/daily-sky-2026-08-02-46230693335-1' };
    for (const env of [dispatched, pullRequest, preview]) {
      expect(prestagedEditionDate(env)).toBe('2026-08-02');
      const clock = publicationClock('2026-08-02', evening, env);
      expect(clock.toISOString()).toBe('2026-08-02T00:00:00.000Z');
      expect(assertEditionAge('2026-08-02', clock, 0)).toBe(0);
    }

    // Anywhere else the clock is the real one, and tomorrow's edition is refused.
    const elsewhere = [
      {},
      { GITHUB_ACTIONS: 'true', GITHUB_REF_NAME: 'main' },
      { GITHUB_ACTIONS: 'true', GITHUB_HEAD_REF: 'claude/some-change', GITHUB_REF_NAME: '9/merge' },
      { GITHUB_ACTIONS: 'true', GITHUB_REF_NAME: 'publish/pulse-refresh-2026-08-02-1-1' },
      { GITHUB_REF_NAME: 'publish/daily-sky-2026-08-02-46230693335-1' },
      // A production deploy never reads an edition ahead of its date, whatever the branch.
      { VERCEL_ENV: 'production', VERCEL_GIT_COMMIT_REF: 'publish/daily-sky-2026-08-02-46230693335-1' },
      { VERCEL_ENV: 'production', GITHUB_ACTIONS: 'true', GITHUB_REF_NAME: 'publish/daily-sky-2026-08-02-46230693335-1' },
    ];
    for (const env of elsewhere) {
      expect(publicationClock('2026-08-02', evening, env)).toBe(evening);
      expect(() => assertEditionAge('2026-08-02', publicationClock('2026-08-02', evening, env), 0)).toThrow(/has age -1/u);
    }

    // The branch must carry the very edition it names, and only one day ahead.
    expect(publicationClock('2026-08-03', evening, dispatched)).toBe(evening);
    const twoDaysEarly = new Date('2026-07-31T23:00:00.000Z');
    expect(publicationClock('2026-08-02', twoDaysEarly, dispatched)).toBe(twoDaysEarly);
    // On and after its date the same branch reads the real clock again.
    const landed = new Date('2026-08-02T00:00:20.000Z');
    expect(publicationClock('2026-08-02', landed, dispatched)).toBe(landed);
    const stale = new Date('2026-08-03T00:10:00.000Z');
    expect(() => assertEditionAge('2026-08-02', publicationClock('2026-08-02', stale, dispatched), 0)).toThrow(/has age 1/u);

    // The whole package is aligned to the same instant, across a month's end too.
    const monthEnd = new Date('2026-08-31T22:45:00.000Z');
    const september = { GITHUB_ACTIONS: 'true', GITHUB_REF_NAME: 'publish/daily-sky-2026-09-01-46230693335-2' };
    expect(assertHoroscopePackageFreshness({
      now: publicationClock('2026-09-01', monthEnd, september),
      daily: { date: '2026-09-01' },
      publication: { date: '2026-09-01' },
      manifest: { date: '2026-09-01' },
      program: { anchorDate: '2026-09-01' },
      transits: { month: '2026-09' },
      monthlyEntries: monthlyEntries.map((entry) => ({ ...entry, month: '2026-09' })),
    })).toEqual({ currentDate: '2026-09-01', currentMonth: '2026-09', signCount: 12 });
  });

});

// The environments the gates meet, as GitHub Actions and Vercel set them.
// GitHub sets GITHUB_* itself and a workflow cannot override them.
const pullRequest = {
  GITHUB_ACTIONS: 'true',
  GITHUB_EVENT_NAME: 'pull_request',
  GITHUB_HEAD_REF: 'claude/late-edition-fix',
  GITHUB_BASE_REF: 'main',
  GITHUB_REF_NAME: '1395/merge',
};
const graced = {
  'an ordinary pull request': pullRequest,
  'a stacked pull request': { ...pullRequest, GITHUB_HEAD_REF: 'claude/packet-2', GITHUB_BASE_REF: 'claude/packet-1' },
  'a hand-made recovery that carries an edition': { ...pullRequest, GITHUB_HEAD_REF: 'claude/daily-sky-2026-12-10-fixes-179686987313410' },
};
const publicationPullRequest = { ...pullRequest, GITHUB_HEAD_REF: 'publish/daily-sky-2026-08-02-46230693335-1' };
const strict = {
  'a local build': {},
  'a push to main': { GITHUB_ACTIONS: 'true', GITHUB_EVENT_NAME: 'push', GITHUB_REF_NAME: 'main' },
  'Site Check dispatched on main after a publication': { GITHUB_ACTIONS: 'true', GITHUB_EVENT_NAME: 'workflow_dispatch', GITHUB_REF_NAME: 'main' },
  'Site Check dispatched on a publication branch': { GITHUB_ACTIONS: 'true', GITHUB_EVENT_NAME: 'workflow_dispatch', GITHUB_REF_NAME: 'publish/daily-sky-2026-08-02-46230693335-1' },
  'a scheduled run': { GITHUB_ACTIONS: 'true', GITHUB_EVENT_NAME: 'schedule', GITHUB_REF_NAME: 'main' },
  "the Daily Sky run's own pull request": publicationPullRequest,
  "another publishing run's pull request": { ...pullRequest, GITHUB_HEAD_REF: 'publish/pulse-refresh-2026-08-02-1-1' },
  'a pull request event outside GitHub Actions': { GITHUB_EVENT_NAME: 'pull_request', GITHUB_HEAD_REF: 'claude/x' },
  'a pull_request_target run': { ...pullRequest, GITHUB_EVENT_NAME: 'pull_request_target' },
  'a pull request run with no head branch': { ...pullRequest, GITHUB_HEAD_REF: '' },
  'the production deploy': { VERCEL: '1', VERCEL_ENV: 'production', VERCEL_GIT_COMMIT_REF: 'main' },
  'a production deploy carrying pull request variables': { ...pullRequest, VERCEL: '1', VERCEL_ENV: 'production' },
  'a Vercel preview': { VERCEL: '1', VERCEL_ENV: 'preview', VERCEL_GIT_COMMIT_REF: 'claude/late-edition-fix' },
  'a Vercel preview carrying pull request variables': { ...pullRequest, VERCEL: '1', VERCEL_ENV: 'preview' },
  'any build Vercel marks as its own': { ...pullRequest, VERCEL: '1' },
  'a build that names a Vercel environment': { ...pullRequest, VERCEL_ENV: 'development' },
};

describe("a pull request's day of grace while the edition is late", () => {
  // 40 minutes after midnight: main still carries yesterday's edition.
  const afterMidnight = new Date('2026-08-02T00:40:00.000Z');

  it("gives an ordinary pull request's own checks one day, and nothing else any", () => {
    for (const [name, env] of Object.entries(graced)) {
      expect(pullRequestEditionGraceDays(env), name).toBe(1);
      expect(allowedEditionAge(0, env), name).toBe(1);
    }
    for (const [name, env] of Object.entries(strict)) {
      expect(pullRequestEditionGraceDays(env), name).toBe(0);
      expect(allowedEditionAge(0, env), name).toBe(0);
    }
    // A gate's own larger maximum is kept, never lowered.
    expect(allowedEditionAge(3, pullRequest)).toBe(3);
    expect(allowedEditionAge(3, strict['the production deploy'])).toBe(3);
  });

  it('gives no grace to a strict gate, even on an ordinary pull request (the merge gate)', () => {
    for (const [name, env] of Object.entries({ ...graced, ...strict })) {
      expect(allowedEditionAge(0, env, { strict: true }), name).toBe(0);
      expect(allowedEditionAge(3, env, { strict: true }), name).toBe(3);
    }
    const now = publicationClock('2026-08-01', afterMidnight, pullRequest);
    expect(() => assertEditionAge('2026-08-01', now, allowedEditionAge(0, pullRequest, { strict: true }))).toThrow(
      'daily edition 2026-08-01 has age 1; allowed deployment range is 0-0 UTC days',
    );
    expect(assertEditionAge('2026-08-02', now, allowedEditionAge(0, pullRequest, { strict: true }))).toBe(0);
  });

  it('accepts a one-day-old edition only there, and never one two days old', () => {
    for (const [name, env] of Object.entries(graced)) {
      const now = publicationClock('2026-08-01', afterMidnight, env);
      expect(now, name).toBe(afterMidnight);
      expect(assertEditionAge('2026-08-01', now, allowedEditionAge(0, env)), name).toBe(1);
      expect(assertEditionAge('2026-08-02', now, allowedEditionAge(0, env)), name).toBe(0);
      expect(() => assertEditionAge('2026-07-31', now, allowedEditionAge(0, env)), name).toThrow(
        'daily edition 2026-07-31 has age 2; allowed deployment range is 0-1 UTC days',
      );
      expect(() => assertEditionAge('2026-08-03', now, allowedEditionAge(0, env)), name).toThrow(/has age -1/u);
    }
    for (const [name, env] of Object.entries(strict)) {
      const now = publicationClock('2026-08-01', afterMidnight, env);
      expect(() => assertEditionAge('2026-08-01', now, allowedEditionAge(0, env)), name).toThrow(
        'daily edition 2026-08-01 has age 1; allowed deployment range is 0-0 UTC days',
      );
    }
  });

  it('leaves the publication branch exactly as before', () => {
    expect(pullRequestEditionGraceDays(publicationPullRequest)).toBe(0);
    // The evening before, its pre-staged edition is still read as of its own date.
    const evening = new Date('2026-08-01T22:45:00.000Z');
    const clock = publicationClock('2026-08-02', evening, publicationPullRequest);
    expect(clock.toISOString()).toBe('2026-08-02T00:00:00.000Z');
    expect(assertEditionAge('2026-08-02', clock, allowedEditionAge(0, publicationPullRequest))).toBe(0);
    // A day late, its own checks still refuse it.
    const stale = new Date('2026-08-03T00:10:00.000Z');
    expect(() => assertEditionAge(
      '2026-08-02',
      publicationClock('2026-08-02', stale, publicationPullRequest),
      allowedEditionAge(0, publicationPullRequest),
    )).toThrow('daily edition 2026-08-02 has age 1; allowed deployment range is 0-0 UTC days');
    // The grace never reads an edition ahead of its date: an ordinary pull
    // request keeps the real clock and still refuses tomorrow's edition.
    expect(publicationClock('2026-08-02', evening, pullRequest)).toBe(evening);
    expect(() => assertEditionAge('2026-08-02', evening, allowedEditionAge(0, pullRequest))).toThrow(/has age -1/u);
  });

  it("lets the package be yesterday's there, all of one date, with the month still the real one", () => {
    const yesterday = {
      now: afterMidnight,
      daily: { date: '2026-08-01' },
      publication: { date: '2026-08-01' },
      manifest: { date: '2026-08-01' },
      program: { anchorDate: '2026-08-01' },
      transits: { month: '2026-08' },
      monthlyEntries,
    };
    expect(assertHoroscopePackageFreshness({ ...yesterday, maxAge: allowedEditionAge(0, pullRequest) })).toEqual({
      currentDate: '2026-08-02', currentMonth: '2026-08', signCount: 12,
    });
    for (const [name, env] of Object.entries(strict)) {
      expect(() => assertHoroscopePackageFreshness({ ...yesterday, maxAge: allowedEditionAge(0, env) }), name).toThrow(
        'daily facts date 2026-08-01 does not match current UTC date 2026-08-02',
      );
    }
    const graceAge = allowedEditionAge(0, pullRequest);
    expect(() => assertHoroscopePackageFreshness({
      ...yesterday, maxAge: graceAge, publication: { date: '2026-08-02' },
    })).toThrow('daily publication date 2026-08-02 does not match daily edition 2026-08-01');
    expect(() => assertHoroscopePackageFreshness({
      ...yesterday, maxAge: graceAge, program: { anchorDate: '2026-07-31' },
    })).toThrow('horoscope program date 2026-07-31 does not match daily edition 2026-08-01');
    expect(() => assertHoroscopePackageFreshness({
      ...yesterday,
      maxAge: graceAge,
      daily: { date: '2026-07-31' },
      publication: { date: '2026-07-31' },
      manifest: { date: '2026-07-31' },
      program: { anchorDate: '2026-07-31' },
    })).toThrow('daily edition 2026-07-31 has age 2; allowed deployment range is 0-1 UTC days');
    expect(() => assertHoroscopePackageFreshness({ ...yesterday, maxAge: graceAge, daily: undefined }))
      .toThrow('daily facts carry an invalid UTC date: undefined');
    // Today's package passes there as it does everywhere.
    expect(assertHoroscopePackageFreshness({ ...freshPackage, maxAge: graceAge })).toEqual({
      currentDate: '2026-08-01', currentMonth: '2026-08', signCount: 12,
    });

    // Across a month's end the monthly edition follows the real month.
    const septemberMidnight = new Date('2026-09-01T00:40:00.000Z');
    const august31 = {
      now: septemberMidnight,
      maxAge: graceAge,
      daily: { date: '2026-08-31' },
      publication: { date: '2026-08-31' },
      manifest: { date: '2026-08-31' },
      program: { anchorDate: '2026-08-31' },
      transits: { month: '2026-09' },
    };
    const september = monthlyEntries.map((entry) => ({ ...entry, month: '2026-09' }));
    expect(assertHoroscopePackageFreshness({ ...august31, monthlyEntries: [...monthlyEntries, ...september] })).toEqual({
      currentDate: '2026-09-01', currentMonth: '2026-09', signCount: 12,
    });
    expect(() => assertHoroscopePackageFreshness({ ...august31, monthlyEntries }))
      .toThrow('latest live monthly horoscope 2026-08 does not match current UTC month 2026-09');
  });

  it("holds the build's two gates to the environment they run in", async () => {
    // The scripts npm's prebuild runs, on the committed edition, with the
    // clock pinned to 00:40 UTC the day after it, then two days after it.
    const script = (name) => fileURLToPath(new URL(`./${name}`, import.meta.url));
    const frozenClock = script('frozen-clock.mjs');
    const { date } = JSON.parse(await readFile(new URL('../src/data/daily.json', import.meta.url), 'utf8'));
    const dayAfter = (days) => new Date(Date.parse(`${date}T00:40:00.000Z`) + days * 86_400_000).toISOString();
    const run = (name, env, at, ...flags) => spawnSync(process.execPath, ['--import', frozenClock, script(name), '--max-age', '0', ...flags], {
      encoding: 'utf8',
      // Only what each case names: never the variables of the job running this test.
      env: { PATH: process.env.PATH, ZODIACS_FROZEN_CLOCK: at, ...env },
    });
    const next = dayAfter(1);
    const nextDate = next.slice(0, 10);

    const daily = run('verify-daily-freshness.mjs', pullRequest, next);
    expect(daily.status, daily.stderr).toBe(0);
    expect(daily.stdout).toContain(`verify-daily-freshness: PASS (pull request grace): ${date} is 1 UTC day(s) old.`);
    expect(daily.stdout).toContain('::warning title=Daily edition is a day old::');
    expect(daily.stdout).toContain('Do not merge into main until the day\'s edition has landed there: on a pull request into main, the last step of Build & Check, "Today\'s edition is on main (merge gate)", keeps that required check red until then.');
    const twoDays = run('verify-daily-freshness.mjs', pullRequest, dayAfter(2));
    expect(twoDays.status).toBe(1);
    expect(twoDays.stderr).toContain(`daily edition ${date} has age 2; allowed deployment range is 0-1 UTC days`);
    // --strict, as the merge gate runs it on an ordinary pull request: red
    // while the edition is a day old, green on the day.
    for (const [name, env] of Object.entries(graced)) {
      const gate = run('verify-daily-freshness.mjs', env, next, '--strict');
      expect(gate.status, name).toBe(1);
      expect(gate.stderr, name).toContain(`daily edition ${date} has age 1; allowed deployment range is 0-0 UTC days`);
      expect(gate.stdout, name).not.toContain('::warning');
      const onTheDay = run('verify-daily-freshness.mjs', env, dayAfter(0), '--strict');
      expect(onTheDay.status, name).toBe(0);
      expect(onTheDay.stdout.trim(), name).toBe(`verify-daily-freshness: PASS — ${date} is 0 UTC day(s) old`);
    }
    // --daily reads another daily.json, as the merge gate reads main's, and
    // never this checkout's.
    const dir = await mkdtemp(join(tmpdir(), 'daily-freshness-'));
    try {
      const mainDaily = join(dir, 'main-daily.json');
      await writeFile(mainDaily, JSON.stringify({ date: nextDate }));
      const landed = run('verify-daily-freshness.mjs', pullRequest, next, '--strict', '--daily', mainDaily);
      expect(landed.status, landed.stderr).toBe(0);
      expect(landed.stdout.trim()).toBe(`verify-daily-freshness: PASS — ${nextDate} is 0 UTC day(s) old`);
      await writeFile(mainDaily, JSON.stringify({ date }));
      const late = run('verify-daily-freshness.mjs', pullRequest, next, '--strict', '--daily', mainDaily);
      expect(late.status).toBe(1);
      expect(late.stderr).toContain(`daily edition ${date} has age 1; allowed deployment range is 0-0 UTC days`);
      const missing = run('verify-daily-freshness.mjs', pullRequest, next, '--strict', '--daily', join(dir, 'none.json'));
      expect(missing.status).toBe(1);
      expect(missing.stderr).toContain('ENOENT');
      const empty = run('verify-daily-freshness.mjs', pullRequest, next, '--strict', '--daily');
      expect(empty.status).toBe(1);
      expect(empty.stderr).toContain('--daily needs the path of a daily.json');
    } finally {
      await rm(dir, { recursive: true, force: true });
    }

    const sameDay = run('verify-daily-freshness.mjs', strict['the production deploy'], dayAfter(0));
    expect(sameDay.status, sameDay.stderr).toBe(0);
    expect(sameDay.stdout.trim()).toBe(`verify-daily-freshness: PASS — ${date} is 0 UTC day(s) old`);

    const horoscopes = run('verify-horoscope-freshness.mjs', pullRequest, next);
    expect(horoscopes.stderr).not.toMatch(/does not match (?:current UTC date|daily edition)/u);
    // On the first of a month this gate also wants that month's twelve
    // monthly horoscopes live, as it does on main: that part is not graced.
    if (nextDate.slice(0, 7) === date.slice(0, 7)) {
      expect(horoscopes.status, horoscopes.stderr).toBe(0);
      expect(horoscopes.stdout).toContain(`verify-horoscope-freshness: PASS — daily ${date} (pull request grace: the UTC date is ${nextDate}); `);
    }

    for (const name of ['a push to main', 'the production deploy', 'a Vercel preview', "the Daily Sky run's own pull request", 'a local build']) {
      const dailyGate = run('verify-daily-freshness.mjs', strict[name], next);
      expect(dailyGate.status, name).toBe(1);
      expect(dailyGate.stderr, name).toContain(`daily edition ${date} has age 1; allowed deployment range is 0-0 UTC days`);
      expect(dailyGate.stdout, name).not.toContain('::warning');
      const packageGate = run('verify-horoscope-freshness.mjs', strict[name], next);
      expect(packageGate.status, name).toBe(1);
      expect(packageGate.stderr, name).toContain(`daily facts date ${date} does not match current UTC date ${nextDate}`);
    }
  });
});

describe('horoscope freshness entries', () => {
  it('parses explicit and implicit live monthly frontmatter', () => {
    expect(parseMonthlyHoroscopeEntry([
      '---',
      'sign: aries',
      'month: "2026-08"',
      'draft: false',
      '---',
      '',
      'Reading.',
    ].join('\n'), 'aries.mdx')).toEqual({
      sourceName: 'aries.mdx', sign: 'aries', month: '2026-08', draft: false,
    });
    expect(parseMonthlyHoroscopeEntry([
      '---',
      'sign: taurus',
      "month: '2026-07'",
      '---',
      '',
      'Reading.',
    ].join('\n'), 'taurus.mdx').draft).toBe(false);
  });

  it('pins the build command to zero-day freshness and the complete package gate', async () => {
    const pkg = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'));
    expect(pkg.scripts['editorial:daily:freshness']).toBe(
      'node scripts/verify-daily-freshness.mjs --max-age 0',
    );
    expect(pkg.scripts.prebuild).toContain('npm run editorial:horoscopes:freshness');
  });
});
