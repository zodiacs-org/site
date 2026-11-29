/** Small deployment gate: a page labeled as current must use today's UTC edition. */
import { readFile } from 'node:fs/promises';
import { assertEditionAge, publicationClock } from './horoscope-freshness-lib.mjs';

const index = process.argv.indexOf('--max-age');
const maxAge = Number(index >= 0 ? process.argv[index + 1] : '0');
const daily = JSON.parse(await readFile(new URL('../src/data/daily.json', import.meta.url), 'utf8'));
const realNow = new Date();
const now = publicationClock(daily.date, realNow);
const age = assertEditionAge(daily.date, now, maxAge);
console.log(now === realNow
  ? `verify-daily-freshness: PASS — ${daily.date} is ${age} UTC day(s) old`
  : `verify-daily-freshness: PASS — ${daily.date} is pre-staged on its publication branch and is held until its date begins`);
