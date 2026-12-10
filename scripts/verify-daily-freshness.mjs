/** Small deployment gate: a page labeled as current must use today's UTC edition. */
import { readFile } from 'node:fs/promises';
import { allowedEditionAge, assertEditionAge, publicationClock } from './horoscope-freshness-lib.mjs';

const index = process.argv.indexOf('--max-age');
const requestedMaxAge = Number(index >= 0 ? process.argv[index + 1] : '0');
// An ordinary pull request's own checks accept a one-day-old edition, and
// nothing else does (pullRequestEditionGraceDays in horoscope-freshness-lib.mjs).
// --strict refuses that grace even there: the pull request merge gate
// (.github/workflows/edition-merge-gate.yml) runs this with it on main's edition.
const strict = process.argv.includes('--strict');
const maxAge = allowedEditionAge(requestedMaxAge, process.env, { strict });
const daily = JSON.parse(await readFile(new URL('../src/data/daily.json', import.meta.url), 'utf8'));
const realNow = new Date();
const now = publicationClock(daily.date, realNow);
const age = assertEditionAge(daily.date, now, maxAge);
if (age > requestedMaxAge) {
  const note = `The daily edition on this pull request's base is ${daily.date}, ${age} UTC day old. `
    + 'This pull request check accepts it, so its result is real; main\'s own checks and the production build do not. '
    + 'Do not merge into main until the day\'s edition has landed there: the check "Today\'s edition is on main (merge gate)" stays red until then.';
  if (process.env.GITHUB_ACTIONS === 'true') console.log(`::warning title=Daily edition is a day old::${note}`);
  console.log(`verify-daily-freshness: PASS (pull request grace): ${daily.date} is ${age} UTC day(s) old. ${note}`);
} else {
  console.log(now === realNow
    ? `verify-daily-freshness: PASS — ${daily.date} is ${age} UTC day(s) old`
    : `verify-daily-freshness: PASS: ${daily.date} is pre-staged on its publication branch and is held until its date begins`);
}
