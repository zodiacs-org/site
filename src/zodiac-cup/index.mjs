/**
 * The Zodiac Cup and the thesis graphic on /astrofolio/.
 *
 * Bundled by scripts/build-zodiac-cup.mjs to public/assets/zodiac-cup.js and
 * loaded by loadZodiacCup() in src/app.jsx, which owns the page: the chosen
 * sign, the one market read, the links and the analytics. This bundle only
 * draws, and it never writes to the visitor's device or calls another site.
 */
import { dayAfter, dayBefore, utcDay } from '../../scripts/zodiac-cup-lib.mjs';
import { mountCup } from './cup.mjs';
import { readCup } from './record.mjs';
import { carry, mountRelay } from './relay.mjs';

const FILE = '/assets/data/zodiac-cup.v1.json';

/** The record the page was released with, stamped into the HTML. */
function stamped() {
  try {
    return readCup(JSON.parse(document.getElementById('zodiac-cup-record').textContent));
  } catch {
    return null;
  }
}

/** A tab left open, or a page released without a stamp, reads the file instead. */
async function fetched() {
  try {
    const response = await fetch(FILE, { cache: 'no-cache', signal: AbortSignal.timeout?.(4000) });
    return response.ok ? readCup(await response.json()) : null;
  } catch {
    return null;
  }
}

/** Mounts the Cup into `root`. Resolves to { update, destroy }, or throws when there is no record to show. */
export async function cup(root, page) {
  const built = stamped();
  // Each day is scored and released during the next one, so a record that is
  // one day behind yesterday is still the newest there is.
  const fresh = built && dayAfter(built.scoredTo) >= dayBefore(utcDay(Date.now()));
  const latest = fresh ? null : await fetched();
  const record = latest && (!built || latest.scoredTo >= built.scoredTo) ? latest : built;
  if (!record) throw new Error('There is no Zodiac Cup record to show.');
  return mountCup(root, page, record);
}

export { mountRelay as relay, carry };
