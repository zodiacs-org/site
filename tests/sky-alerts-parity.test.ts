import { createHash, type Hash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { skyAlert, skyAlertEvents, type SkyAlertEvent } from '../src/ai-tools/sky-alerts';
import eclipses from '../src/data/eclipses.json';
import { computeEvents } from '../src/lib/compute-api/endpoints';
import { parseEventsRequest } from '../src/lib/compute-api/validate';

const DAY = 86_400_000;
const STATIONS = ['Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn'];
const OUTER = ['Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto'];
const INNER = ['Sun', 'Venus', 'Mars'];

// The original search always used the reading's own UTC midnight and the full 72-hour window.
// Changing that bracket can change the final millisecond even when both windows contain the event.
function referenceDay(start: number): SkyAlertEvent[] {
  const from = new Date(start).toISOString();
  const to = new Date(start + 3 * DAY).toISOString();
  const bodies = ['Sun', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto'];
  const events = computeEvents(parseEventsRequest({ from, to, bodies })).result.events;
  const rows: SkyAlertEvent[] = [];
  for (const event of events) {
    const { at, sign } = event;
    if (event.kind === 'lunation') {
      rows.push({ kind: event.type === 'full' ? 'full-moon' : 'new-moon', at, sign, body: null, type: null, backward: false, rank: 1 });
    } else if (event.kind === 'station' && STATIONS.includes(event.body)) {
      rows.push({ kind: 'station', at, sign, body: event.body, type: event.type, backward: false, rank: 2 });
    } else if (event.kind === 'ingress' && (OUTER.includes(event.body) || INNER.includes(event.body))) {
      rows.push({ kind: 'ingress', at, sign, body: event.body, type: null, backward: event.retrograde, rank: OUTER.includes(event.body) ? 3 : 4 });
    }
  }
  for (const eclipse of eclipses.eclipses) {
    const at = new Date(eclipse.peak).toISOString();
    if (at >= from && at < to) {
      rows.push({ kind: eclipse.type === 'solar' ? 'solar-eclipse' : 'lunar-eclipse', at, sign: eclipse.sign, body: null, type: eclipse.kind, backward: false, rank: 0 });
    }
  }
  return rows.sort((a, b) => a.rank - b.rank || a.at.localeCompare(b.at));
}

function compareDay(start: number, rendered: Hash) {
  const rows = referenceDay(start);
  function check(fromMs: number, nowMs: number, zone = 'UTC', live = true) {
    const from = new Date(fromMs);
    const now = new Date(nowMs);
    const expected = rows.filter(({ at }) => Date.parse(at) >= Math.max(fromMs, nowMs) && Date.parse(at) < fromMs + 2 * DAY);
    expect(JSON.stringify(skyAlertEvents(from, now)), `${from.toISOString()} at ${now.toISOString()}`).toBe(JSON.stringify(expected));
    const alert = skyAlert({ from, now, zone, live, sign: live ? undefined : expected[0]?.sign });
    rendered.update(JSON.stringify(alert) + '\n');
  }

  check(start, start);
  check(start + DAY - 1, start - 7 * DAY, 'Asia/Bangkok', false);
  check(start + DAY / 2, start + 3 * DAY / 4, 'America/Los_Angeles');
  for (const { at } of rows) {
    const instant = Date.parse(at);
    for (const delta of [-1, 0, 1]) {
      // The reading's start and end can straddle an event, as can "now" inside its 48 hours.
      const edge = instant + delta;
      for (const from of [edge, edge - 2 * DAY]) {
        if (from >= start && from < start + DAY) check(from, from);
      }
      if (edge >= start && edge < start + 2 * DAY) check(start, edge);
    }
  }
}

// SHA-256 of each complete skyAlert() JSON value (or null), one per line, from the
// pre-optimization implementation at 1f8e744de (the 0.7.2 wording: each event to the
// nearest minute, and a Moon's timing with its sign and the hours to go). Includes
// title, sentence and Moon timing.
const quarters = [
  [2026, 1, '912e2aea72fa616e5503038ffb629613e6bba0aed786a01c0c6fed7e9f9e0149'],
  [2026, 2, '14200c75f0d47f619d80e9c895ef9a5a1c7aa14c80ff0c9292006520ea40d77e'],
  [2026, 3, 'c5c452012abdfdc64bdf93dda809416f8016c088181e0e2bba95048d069ff836'],
  [2026, 4, '8b735e80822411ef77e8ec83d4d2a5ba9ddfc1f2cfbe62666561b155f35b0282'],
  [2027, 1, 'a840f6be17ce0cc93654d1cfb5f7b79afa55edbc852db08e29539b605636e519'],
  [2027, 2, 'f2f9100f9b6af979ee9c61243e3943323b3de145029ec95c717a263a6ca0f8e0'],
  [2027, 3, 'bc4f72e5fc736466ace41235232a495b9aa05ffcf38490f28312837e19c4efcf'],
  [2027, 4, '83c7b81bfa4457a0930822a1324468ebbc6f5eb2bf3a7d11b61550f91eaaa553'],
] as const;

describe('48-hour alert parity with the compute API and the original rendered alerts', () => {
  it.each(quarters)('matches every UTC date in %i Q%i', (year, quarter, expected) => {
    const month = (quarter - 1) * 3;
    const rendered = createHash('sha256');
    for (let start = Date.UTC(year, month, 1); start < Date.UTC(year, month + 3, 1); start += DAY) compareDay(start, rendered);
    expect(rendered.digest('hex')).toBe(expected);
  }, 30_000);

  it('matches leap days, a non-leap century and the ends of the accepted 72-hour searches', () => {
    const rendered = createHash('sha256');
    for (const day of ['1800-01-01', '1900-02-28', '2000-02-29', '2024-02-29', '2028-02-29', '2199-12-28']) {
      compareDay(Date.parse(day + 'T00:00:00Z'), rendered);
    }
    expect(rendered.digest('hex')).toBe('5c6149c87a8e4d41946ecdad1e084805324ba69104467aff371fabea9fa62fdc');
  });

  it('omits alerts when either end of the 72-hour search is out of range or the date is invalid', () => {
    for (const day of ['1799-12-31', '2199-12-29', '2199-12-31', '2200-01-01', 'invalid']) {
      const from = new Date(day);
      expect(skyAlertEvents(from, from)).toEqual([]);
      expect(skyAlert({ from, now: from, zone: 'UTC', live: true })).toBeNull();
    }
  });
});
