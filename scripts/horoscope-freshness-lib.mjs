import { currentHoroscopeMonth } from '../src/lib/horoscope-month.mjs';

const DAY_MS = 86_400_000;

export const HOROSCOPE_SIGNS = [
  'aries', 'taurus', 'gemini', 'cancer', 'leo', 'virgo',
  'libra', 'scorpio', 'sagittarius', 'capricorn', 'aquarius', 'pisces',
];

function utcDate(value) {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) throw new Error(`invalid clock value: ${String(value)}`);
  return date.toISOString().slice(0, 10);
}

// A pre-staged edition: the Daily Sky workflow may build tomorrow's package the
// evening before, so that its required checks finish before the date begins and
// it can land at 00:00 UTC (the publishing script holds the merge until then).
// Such a package exists only on its publication branch,
// publish/daily-sky-YYYY-MM-DD-<run>-<attempt>. On that branch, in GitHub
// Actions or a Vercel preview, the gates read the clock as the first instant of
// the edition's date, and only when that date is exactly the next UTC day.
// Everywhere else, and always in a production deploy, the clock is the real one,
// so main can never deploy an edition before its date.
const PUBLICATION_BRANCH = /^publish\/daily-sky-(\d{4}-\d{2}-\d{2})-\d+-\d+$/u;

export function prestagedEditionDate(env = process.env) {
  if (env.VERCEL_ENV === 'production') return null;
  const branch = env.GITHUB_ACTIONS === 'true'
    ? (env.GITHUB_HEAD_REF || env.GITHUB_REF_NAME)
    : (env.VERCEL_ENV === 'preview' ? env.VERCEL_GIT_COMMIT_REF : null);
  return PUBLICATION_BRANCH.exec(branch ?? '')?.[1] ?? null;
}

// One day of grace, for an ordinary pull request's own checks and nowhere else.
// From 00:00 UTC until the day's edition lands, main still carries yesterday's
// edition, so a build of main or of anything branched from it is one UTC day
// old. Before this grace every pull request then failed the freshness gates,
// and a fix the late edition needed could not go green without the edition
// (#1326 on 2026-12-02, #1394 on 2026-12-10). Now a pull request check in
// GitHub Actions accepts an edition exactly one day old. Everything else stays
// at the deployment rule, a page labeled as current uses today's UTC edition:
// every Vercel build (production and preview), a push to main, a dispatched
// or scheduled run, a local build, and a pull request from a publication
// branch (publish/...), whose checks run exactly as before, the pre-staged
// clock above included. Two days old fails everywhere.
//
// A pull request in that window is not a safe merge. Main's own checks and
// the production build stay strict, so a merge then leaves main red and the
// live site on its previous deploy until the edition lands, and it moves main
// under a publishing run that is already in flight, which closes its pull
// request unmerged (refuse_moved_base in scripts/publish-through-pr.sh) and
// leaves the day's edition to Dias. So on every such pull request, whatever
// its base, the last step of Site Check's Build & Check, a required check,
// runs the daily gate with --strict (allowedEditionAge below) on main's
// edition as main is when the step runs, and keeps that check red meanwhile;
// the grace gives every other step and check its real result.
const PUBLICATION_BRANCH_PREFIX = 'publish/';

export function pullRequestEditionGraceDays(env = process.env) {
  if (env.VERCEL || env.VERCEL_ENV) return 0;
  if (env.GITHUB_ACTIONS !== 'true' || env.GITHUB_EVENT_NAME !== 'pull_request') return 0;
  const head = env.GITHUB_HEAD_REF ?? '';
  if (!head || head.startsWith(PUBLICATION_BRANCH_PREFIX)) return 0;
  return 1;
}

/**
 * The largest edition age a gate accepts here: its own maximum, or a pull
 * request's one day. `strict` refuses the grace wherever the gate runs:
 * Build & Check's last step, "Today's edition is on main (merge gate)"
 * (.github/workflows/site-check.yml), asks it, so that required check stays
 * red while main's edition is a day old.
 */
export function allowedEditionAge(maxAge = 0, env = process.env, { strict = false } = {}) {
  return strict ? maxAge : Math.max(maxAge, pullRequestEditionGraceDays(env));
}

export function publicationClock(editionDate, now = new Date(), env = process.env) {
  if (!editionDate || prestagedEditionDate(env) !== editionDate) return now;
  const start = new Date(`${editionDate}T00:00:00.000Z`);
  if (Number.isNaN(start.getTime())) return now;
  const today = new Date(`${utcDate(now)}T00:00:00.000Z`);
  return start.getTime() - today.getTime() === DAY_MS ? start : now;
}

export function assertEditionAge(editionDate, now = new Date(), maxAge = 0) {
  if (!Number.isInteger(maxAge) || maxAge < 0 || maxAge > 3) {
    throw new Error(`--max-age must be an integer from 0 to 3, received ${maxAge}`);
  }
  const edition = new Date(`${editionDate}T00:00:00.000Z`);
  if (Number.isNaN(edition.getTime()) || edition.toISOString().slice(0, 10) !== editionDate) {
    throw new Error(`daily facts carry an invalid UTC date: ${editionDate}`);
  }
  const currentDate = utcDate(now);
  const current = new Date(`${currentDate}T00:00:00.000Z`);
  const age = Math.floor((current.getTime() - edition.getTime()) / DAY_MS);
  if (age < 0 || age > maxAge) {
    throw new Error(
      `daily edition ${editionDate} has age ${age}; allowed deployment range is 0-${maxAge} UTC days`,
    );
  }
  return age;
}

function frontmatter(source, sourceName) {
  const block = source.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/u)?.[1];
  if (!block) throw new Error(`${sourceName}: missing YAML frontmatter`);
  return block;
}

function frontmatterValue(block, field, sourceName, required = true) {
  const raw = block.match(new RegExp(`^${field}:\\s*(.+)$`, 'm'))?.[1]?.trim();
  if (!raw) {
    if (!required) return null;
    throw new Error(`${sourceName}: missing ${field} frontmatter`);
  }
  return raw.replace(/^(?:"([^"]*)"|'([^']*)')$/u, '$1$2');
}

export function parseMonthlyHoroscopeEntry(source, sourceName = 'horoscope entry') {
  const block = frontmatter(source, sourceName);
  const draft = frontmatterValue(block, 'draft', sourceName, false);
  if (draft !== null && draft !== 'true' && draft !== 'false') {
    throw new Error(`${sourceName}: draft must be true or false`);
  }
  return {
    sourceName,
    sign: frontmatterValue(block, 'sign', sourceName),
    month: frontmatterValue(block, 'month', sourceName),
    draft: draft === 'true',
  };
}

export function hasCompleteLiveHoroscopeMonth(monthlyEntries, month) {
  const actualSigns = monthlyEntries
    .filter((entry) => !entry.draft && entry.month === month)
    .map((entry) => entry.sign)
    .sort();
  const expectedSigns = [...HOROSCOPE_SIGNS].sort();
  return JSON.stringify(actualSigns) === JSON.stringify(expectedSigns);
}

export function assertHoroscopePackageFreshness({
  now = new Date(),
  maxAge = 0,
  daily,
  publication,
  manifest,
  program,
  transits,
  monthlyEntries,
}) {
  const currentDate = utcDate(now);
  const currentMonth = currentDate.slice(0, 7);
  // At max age 0 every part of the package is dated today. A pull request's
  // day of grace (allowedEditionAge) lets the package be the day before
  // instead, still all of one date; the monthly edition below always follows
  // the real month.
  const packageDate = maxAge === 0 ? currentDate : daily?.date;
  if (maxAge !== 0) assertEditionAge(packageDate, now, maxAge);
  const aligned = [
    ['daily facts', daily?.date],
    ['daily publication', publication?.date],
    ['daily manifest', manifest?.date],
    ['horoscope program', program?.anchorDate],
  ];
  for (const [label, date] of aligned) {
    if (date !== packageDate) {
      throw new Error(maxAge === 0
        ? `${label} date ${String(date)} does not match current UTC date ${currentDate}`
        : `${label} date ${String(date)} does not match daily edition ${packageDate}`);
    }
  }
  if (transits?.month !== currentMonth) {
    throw new Error(
      `transit catalog month ${String(transits?.month)} does not match current UTC month ${currentMonth}`,
    );
  }

  const liveEntries = monthlyEntries.filter((entry) => !entry.draft);
  const latestLiveMonth = currentHoroscopeMonth(liveEntries.map((entry) => entry.month), currentMonth);
  if (latestLiveMonth !== currentMonth) {
    throw new Error(
      `latest live monthly horoscope ${String(latestLiveMonth)} does not match current UTC month ${currentMonth}`,
    );
  }
  const current = liveEntries.filter((entry) => entry.month === currentMonth);
  if (!hasCompleteLiveHoroscopeMonth(liveEntries, currentMonth)) {
    const actualSigns = current.map((entry) => entry.sign).sort();
    throw new Error(
      `monthly horoscope ${currentMonth} must contain exactly the 12 signs; found: ${actualSigns.join(', ')}`,
    );
  }
  return { currentDate, currentMonth, signCount: current.length };
}
