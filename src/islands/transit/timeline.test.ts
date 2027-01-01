import { describe, expect, it } from 'vitest';
import type { TransitContact } from '../../lib/engine/transit-scan';
import { DAY_MS, NEXT_UP_ROWS, contactKey, listedAt, nextUpAt } from './timeline';

const now = Date.parse('2027-01-01T00:00:00Z');
const at = (days: number) => new Date(now + days * DAY_MS).toISOString();
const events = [5, 12, 40, 41, 90, 130].map((days, i) => ({
  exactUtc: at(days), transitBody: 'Jupiter', aspect: 'trine', natalPoint: i % 2 ? 'Sun' : 'Moon',
}) as TransitContact);

describe('the next rows under the transit ring', () => {
  it('read from where a glide is going, so they change once when it starts and never during it', () => {
    // A glide from today to day 60: every frame between has its own offset.
    const frames = [0, 3, 11, 25, 39, 52, 60].map((offset) => nextUpAt(events, listedAt(now, offset, 60)).map(contactKey));
    for (const frame of frames) expect(frame).toEqual(frames[0]);
    expect(frames[0]).toEqual(events.slice(4).map(contactKey));
    // With no glide running they follow the ring's own instant, as a drag does.
    expect(nextUpAt(events, listedAt(now, 11, null)).map((event) => event.exactUtc)).toEqual([at(12), at(40), at(41)]);
    expect(nextUpAt(events, listedAt(now, 3, null))).toHaveLength(NEXT_UP_ROWS);
  });

  it('lists three at most and nothing before the scan has finished', () => {
    expect(NEXT_UP_ROWS).toBe(3);
    expect(nextUpAt(null, new Date(now))).toEqual([]);
    expect(nextUpAt(events, listedAt(now, 200, null))).toEqual([]);
  });

  it('keys a contact by its instant and its three parts', () => {
    expect(contactKey(events[0])).toBe(`${at(5)}-Jupiter-trine-Moon`);
    expect(new Set(events.map(contactKey)).size).toBe(events.length);
  });
});
