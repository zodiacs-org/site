import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';
import {
  HOROSCOPE_SIGNS,
  assertEditionAge,
  assertHoroscopePackageFreshness,
  parseMonthlyHoroscopeEntry,
  prestagedEditionDate,
  publicationClock,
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
