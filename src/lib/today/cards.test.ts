import { describe, expect, it, vi } from 'vitest';
import program from '../../data/horoscope-program.json';
import { pageReadingFromProgram } from '../horoscope-page-data';
import type { HoroscopeProgram } from '../horoscope-program';
import { SIGNS } from '../signs';
import { nextTodayStreak } from './state';
import {
  RING_SLOTS,
  SETTLE_TICK_MS,
  TODAY_RECORD_KEY,
  leadAndRest,
  localDayKey,
  localWhen,
  lunationFor,
  lunationRings,
  nearestIndex,
  nextSkyRoom,
  nextSkySentence,
  onSettle,
  readCountSentence,
  readDaysOf,
  settleTick,
  utcWhen,
  withReadDay,
} from './cards.mjs';

// The lunation of the 2026-12-10 edition, from src/data/sky.json.
const MOONS = {
  newMoons: ['2026-11-09T07:02:00.000Z', '2026-12-09T00:51:51.163Z', '2027-01-07T20:24:23.267Z', '2027-02-06T15:56:07.335Z'],
  fullMoons: ['2026-11-24T14:53:33.719Z', '2026-12-24T01:28:14.118Z', '2027-01-22T12:17:23.150Z'],
};

describe('a passage as its lead line and the rest', () => {
  it('splits at the end of the first sentence', () => {
    expect(leadAndRest('Today, choose one change. For Leo, presence is strongest.'))
      .toEqual({ lead: 'Today, choose one change.', rest: 'For Leo, presence is strongest.' });
    expect(leadAndRest('Is it time? Ask once.')).toEqual({ lead: 'Is it time?', rest: 'Ask once.' });
    expect(leadAndRest('Say “yes.” Then wait.')).toEqual({ lead: 'Say “yes.”', rest: 'Then wait.' });
  });

  it('keeps a passage of one sentence whole', () => {
    expect(leadAndRest('  Choose the course that tests the idea.  ')).toEqual({ lead: 'Choose the course that tests the idea.', rest: '' });
    expect(leadAndRest('')).toEqual({ lead: '', rest: '' });
  });

  it('does not split inside a number or before a lower-case word', () => {
    expect(leadAndRest('Allow 1.5 hours. Then stop.')).toEqual({ lead: 'Allow 1.5 hours.', rest: 'Then stop.' });
    expect(leadAndRest('Use the notes, e.g. the list. Then stop.')).toEqual({ lead: 'Use the notes, e.g. the list.', rest: 'Then stop.' });
  });

  it('gives back every published passage word for word', () => {
    for (const sign of SIGNS) {
      for (const section of pageReadingFromProgram(program as unknown as HoroscopeProgram, sign.slug, 'today').sections) {
        const { lead, rest } = leadAndRest(section.body);
        expect(lead.length, `${sign.slug}: ${section.heading}`).toBeGreaterThan(0);
        const gap = section.body.trim().slice(lead.length, section.body.trim().length - rest.length);
        expect(section.body.trim(), `${sign.slug}: ${section.heading}`).toBe(`${lead}${gap}${rest}`);
        expect(gap.trim()).toBe('');
        expect(/[.!?][’”"')\]]*$/u.test(lead), lead).toBe(true);
      }
    }
  });
});

describe('the lunation in local days', () => {
  it('counts the new Moon\'s own date and stops the day before the next new Moon', () => {
    const lunation = lunationFor('2026-12-10', MOONS, 'UTC');
    expect(lunation).toEqual({ newMoon: MOONS.newMoons[1], full: MOONS.fullMoons[1], nextNew: MOONS.newMoons[2] });
    const rings = lunationRings(lunation!, 'UTC');
    expect(rings.first).toBe('2026-12-09');
    expect(rings.days).toHaveLength(29);
    expect(rings.days.at(-1)).toBe('2027-01-06');
    expect(rings.fullIndex).toBe(15);
    expect(rings.labels).toEqual({ newMoon: 'New Moon, Dec 9', full: 'Full, Dec 24', next: 'Jan 7' });
  });

  it('follows the reader\'s time zone across the month and year edges', () => {
    // New York: the new Moon is the evening of Dec 8; the next is Jan 7, so 30 rings.
    const newYork = lunationRings(lunationFor('2026-12-08', MOONS, 'America/New_York')!, 'America/New_York');
    expect(newYork.first).toBe('2026-12-08');
    expect(newYork.days).toHaveLength(30);
    expect(newYork.days.at(-1)).toBe('2027-01-06');
    expect(newYork.fullIndex).toBe(15);
    expect(newYork.labels.newMoon).toBe('New Moon, Dec 8');
    // Tokyo: the next new Moon falls on Jan 8 there.
    const tokyo = lunationRings(lunationFor('2027-01-07', MOONS, 'Asia/Tokyo')!, 'Asia/Tokyo');
    expect(tokyo.first).toBe('2026-12-09');
    expect(tokyo.days.at(-1)).toBe('2027-01-07');
    expect(tokyo.days).toHaveLength(30);
    expect(tokyo.labels).toEqual({ newMoon: 'New Moon, Dec 9', full: 'Full, Dec 24', next: 'Jan 8' });
    // Kiritimati (UTC+14) and Pago Pago (UTC-11) put the same instant on different dates.
    expect(lunationRings(lunationFor('2026-12-10', MOONS, 'Pacific/Kiritimati')!, 'Pacific/Kiritimati').first).toBe('2026-12-09');
    expect(lunationRings(lunationFor('2026-12-10', MOONS, 'Pacific/Pago_Pago')!, 'Pacific/Pago_Pago').first).toBe('2026-12-08');
  });

  it('puts the new Moon\'s date in the new lunation and the day before in the old one', () => {
    expect(lunationFor('2026-12-09', MOONS, 'UTC')?.newMoon).toBe(MOONS.newMoons[1]);
    expect(lunationFor('2026-12-08', MOONS, 'UTC')?.newMoon).toBe(MOONS.newMoons[0]);
    expect(lunationFor('2027-01-07', MOONS, 'UTC')?.newMoon).toBe(MOONS.newMoons[2]);
    expect(lunationFor('2026-10-01', MOONS, 'UTC')).toBeNull();
    expect(lunationFor('2027-03-01', MOONS, 'UTC')).toBeNull();
  });

  it('never needs more ring slots than the row has, in any zone', () => {
    for (const zone of ['UTC', 'America/New_York', 'Asia/Tokyo', 'Pacific/Kiritimati', 'Pacific/Pago_Pago', 'Australia/Lord_Howe']) {
      for (const day of ['2026-11-20', '2026-12-20', '2027-01-20']) {
        const lunation = lunationFor(day, MOONS, zone);
        const rings = lunationRings(lunation!, zone);
        expect(rings.days.length, `${zone} ${day}`).toBeGreaterThanOrEqual(29);
        expect(rings.days.length, `${zone} ${day}`).toBeLessThanOrEqual(RING_SLOTS);
        expect(rings.days).toContain(day);
      }
    }
  });

  it('reads a date on the reader\'s clock', () => {
    expect(localDayKey('2026-12-09T00:51:51Z', 'UTC')).toBe('2026-12-09');
    expect(localDayKey('2026-12-09T00:51:51Z', 'America/Los_Angeles')).toBe('2026-12-08');
    expect(localDayKey('2026-12-31T23:30:00Z', 'Asia/Kolkata')).toBe('2027-01-01');
  });
});

describe('the days read, kept in this browser', () => {
  it('adds a date once and keeps the visit count beside it', () => {
    const old = { version: 1, count: 5, lastOpenedUtcDay: '2026-12-10' };
    const once = withReadDay(old, '2026-12-10', '2026-12-09');
    expect(once).toEqual({ ...old, readLocalDays: ['2026-12-10'] });
    expect(withReadDay(once, '2026-12-10', '2026-12-09')).toEqual(once);
    expect(withReadDay(once, '2026-12-12', '2026-12-09').readLocalDays).toEqual(['2026-12-10', '2026-12-12']);
    // The visit count still reads its own fields, and keeps the dates when it moves on.
    expect(nextTodayStreak(withReadDay(old, '2026-12-10', '2026-12-09'), new Date('2026-12-11T09:00:00Z')))
      .toEqual({ version: 1, count: 6, lastOpenedUtcDay: '2026-12-11', readLocalDays: ['2026-12-10'] });
  });

  it('leaves out the dates of an earlier lunation and never keeps more than one lunation', () => {
    const record = { version: 1, readLocalDays: ['2026-11-20', '2026-12-01', '2026-12-08'] };
    expect(withReadDay(record, '2026-12-10', '2026-12-09').readLocalDays).toEqual(['2026-12-10']);
    const month = Array.from({ length: 40 }, (_, index) => new Date(Date.UTC(2026, 10, 1 + index)).toISOString().slice(0, 10));
    const full = withReadDay({ version: 1, readLocalDays: month }, '2026-12-11');
    expect((full.readLocalDays as string[]).length).toBe(31);
    expect((full.readLocalDays as string[]).at(-1)).toBe('2026-12-11');
  });

  it('starts again from a record it cannot read, and reads none from the older shape', () => {
    for (const broken of [null, 'x', 3, [], ['2026-12-10']]) {
      expect(withReadDay(broken, '2026-12-10', '2026-12-09')).toEqual({ version: 1, readLocalDays: ['2026-12-10'] });
    }
    expect(readDaysOf({ version: 1, count: 3, lastOpenedUtcDay: '2026-12-10' })).toEqual([]);
    expect(readDaysOf({ version: 1, readLocalDays: ['2026-12-10', '2026-12-10', '2026-02-30x', 7, '2026-12-09'] }))
      .toEqual(['2026-12-09', '2026-12-10']);
  });

  it('stores dates only, under the Today record\'s key', () => {
    expect(TODAY_RECORD_KEY).toBe('zodiacs.today.v1');
    const stored = JSON.stringify(withReadDay({ version: 1, count: 1, lastOpenedUtcDay: '2026-12-10' }, '2026-12-10', '2026-12-09'));
    expect(stored).toBe('{"version":1,"count":1,"lastOpenedUtcDay":"2026-12-10","readLocalDays":["2026-12-10"]}');
  });

  it('says how many days were read this Moon, one or many', () => {
    expect(readCountSentence(0)).toBe('Each day you read fills a ring. A missed day stays an empty ring. Nothing resets.');
    expect(readCountSentence(1)).toBe('1 day read this Moon. A missed day stays an empty ring. Nothing resets.');
    expect(readCountSentence(12)).toBe('12 days read this Moon. A missed day stays an empty ring. Nothing resets.');
  });
});

describe('the next event in the sky, on the reader\'s clock', () => {
  const neptune = '2026-12-12T22:18:40.000Z';

  it('states the server\'s sentence in UTC', () => {
    expect(utcWhen(neptune)).toBe('on Saturday, December 12, at 22:18 UTC');
  });

  it('counts from the reader\'s own date', () => {
    const now = Date.parse('2026-12-10T12:00:00Z');
    expect(localWhen(neptune, now, 'Europe/London')).toBe('on Saturday at 22:18, your time');
    expect(localWhen(neptune, now, 'America/New_York')).toBe('on Saturday at 17:18, your time');
    expect(localWhen(neptune, now, 'Asia/Tokyo')).toBe('on Sunday at 07:18, your time');
    expect(localWhen(neptune, Date.parse('2026-12-12T09:00:00Z'), 'Europe/London')).toBe('at 22:18, your time');
    expect(localWhen(neptune, Date.parse('2026-12-11T20:00:00Z'), 'Europe/London')).toBe('tomorrow at 22:18, your time');
    expect(localWhen(neptune, Date.parse('2026-12-01T09:00:00Z'), 'Europe/London')).toBe('on Saturday, December 12, at 22:18, your time');
  });

  it('picks the first event still ahead and never says today', () => {
    const events = [
      { at: '2026-12-10T08:00:00.000Z', text: 'Saturn turns direct' },
      { at: neptune, text: 'Neptune turns direct' },
    ];
    const sentence = nextSkySentence(events, Date.parse('2026-12-10T12:00:00Z'), 'Europe/London');
    expect(sentence).toBe('Neptune turns direct on Saturday at 22:18, your time.');
    expect(nextSkySentence(events, Date.parse('2026-12-13T12:00:00Z'), 'UTC')).toBeNull();
    for (const zone of ['UTC', 'Asia/Tokyo', 'America/Los_Angeles']) {
      for (const hour of [0, 6, 12, 18, 23]) {
        const line = nextSkySentence(events, Date.UTC(2026, 11, 12, hour), zone) ?? '';
        expect(line).not.toMatch(/\btoday\b/iu);
      }
    }
  });

  it('keeps room for the longest line it can come to say', () => {
    const events = [
      { at: '2026-12-10T23:31:00.000Z', text: 'Saturn turns direct' },
      { at: '2026-12-16T05:02:00.000Z', text: 'Venus and the Moon form an exact square' },
      { at: '2027-09-29T23:59:00.000Z', text: 'Mars enters Sagittarius' },
    ];
    const room = nextSkyRoom(events) ?? '';
    expect(room).toBe('Venus and the Moon form an exact square on Wednesday, September 30, at 23:59, your time.');
    for (const zone of ['UTC', 'Pacific/Kiritimati', 'Pacific/Pago_Pago', 'America/New_York', 'Asia/Tokyo']) {
      for (const from of ['2026-11-20', '2026-12-10', '2026-12-15', '2027-09-01']) {
        for (const hour of [0, 9, 18, 23]) {
          const line = nextSkySentence(events, Date.parse(`${from}T${String(hour).padStart(2, '0')}:00:00Z`), zone);
          if (line) expect(line.length).toBeLessThanOrEqual(room.length);
        }
      }
    }
    for (const event of events) expect(`${event.text} ${utcWhen(event.at)}.`.length).toBeLessThanOrEqual(room.length);
    expect(nextSkyRoom([])).toBeNull();
  });
});

describe('where a row comes to rest', () => {
  it('is the stop nearest the scroll position', () => {
    const stops = [0, 76, 152, 228];
    expect(nearestIndex(stops, 0)).toBe(0);
    expect(nearestIndex(stops, 37)).toBe(0);
    expect(nearestIndex(stops, 39)).toBe(1);
    expect(nearestIndex(stops, 151.6)).toBe(2);
    expect(nearestIndex(stops, 900)).toBe(3);
    expect(nearestIndex(stops, -40)).toBe(0);
    expect(nearestIndex([], 10)).toBe(-1);
  });
});

describe('the tick as a card or a sign settles', () => {
  const phone = (options: {
    vibrate?: unknown;
    reduced?: boolean;
    active?: boolean | null;
    matchMedia?: boolean;
  } = {}) => {
    const vibrate = options.vibrate === undefined ? vi.fn(() => true) : options.vibrate;
    const navigator: Record<string, unknown> = { vibrate };
    if (options.active !== null) navigator.userActivation = { hasBeenActive: options.active ?? true };
    const win: Record<string, unknown> = { navigator };
    if (options.matchMedia !== false) {
      win.matchMedia = (query: string) => ({ matches: query.includes('reduce') && options.reduced === true });
    }
    return { win: win as unknown as Window, vibrate };
  };

  it('is one short vibration where the phone can give one', () => {
    const { win, vibrate } = phone();
    expect(settleTick(win)).toBe(true);
    expect(vibrate).toHaveBeenCalledTimes(1);
    expect(vibrate).toHaveBeenCalledWith(SETTLE_TICK_MS);
    expect(SETTLE_TICK_MS).toBeLessThanOrEqual(12);
  });

  it('never comes with reduced motion asked for', () => {
    const { win, vibrate } = phone({ reduced: true });
    expect(settleTick(win)).toBe(false);
    expect(vibrate).not.toHaveBeenCalled();
  });

  it('never comes when the motion preference cannot be read', () => {
    const { win, vibrate } = phone({ matchMedia: false });
    expect(settleTick(win)).toBe(false);
    expect(vibrate).not.toHaveBeenCalled();
  });

  it('waits for the reader to have tapped the page, as the browser requires', () => {
    const before = phone({ active: false });
    expect(settleTick(before.win)).toBe(false);
    expect(before.vibrate).not.toHaveBeenCalled();
    // A browser without the activation record decides for itself.
    const unknown = phone({ active: null });
    expect(settleTick(unknown.win)).toBe(true);
  });

  it('does nothing, quietly, on an iPhone or any browser without the call', () => {
    expect(settleTick(phone({ vibrate: null }).win)).toBe(false);
    expect(settleTick({} as Window)).toBe(false);
    expect(settleTick({ navigator: {} } as unknown as Window)).toBe(false);
  });

  it('does nothing, quietly, when the browser refuses or throws', () => {
    expect(settleTick(phone({ vibrate: vi.fn(() => false) }).win)).toBe(false);
    expect(settleTick(phone({ vibrate: vi.fn(() => { throw new Error('blocked'); }) }).win)).toBe(false);
  });
});

describe('hearing a row come to rest', () => {
  const row = () => {
    const listeners = new Map<string, Array<{ run: () => void; passive: boolean }>>();
    const el = {
      addEventListener(type: string, run: () => void, options?: { passive?: boolean }) {
        listeners.set(type, [...(listeners.get(type) ?? []), { run, passive: options?.passive === true }]);
      },
    };
    const fire = (type: string) => (listeners.get(type) ?? []).forEach((entry) => entry.run());
    return { el: el as unknown as HTMLElement, fire, listeners };
  };

  it('uses the browser\'s own scrollend where there is one', () => {
    const { el, fire, listeners } = row();
    const settled = vi.fn();
    onSettle(el, { onscrollend: null } as unknown as Window, settled);
    expect([...listeners.keys()]).toEqual(['scrollend']);
    fire('scrollend');
    expect(settled).toHaveBeenCalledTimes(1);
  });

  it('otherwise waits for the scrolling to stop and the finger to lift', () => {
    vi.useFakeTimers();
    try {
      const { el, fire, listeners } = row();
      const settled = vi.fn();
      const win = { setTimeout: globalThis.setTimeout, clearTimeout: globalThis.clearTimeout } as unknown as Window;
      onSettle(el, win, settled);
      // Scrolling stays the row's own: every listener is passive.
      for (const entries of listeners.values()) expect(entries.every((entry) => entry.passive)).toBe(true);

      fire('touchstart');
      fire('scroll');
      vi.advanceTimersByTime(100);
      fire('scroll');
      vi.advanceTimersByTime(400);
      // Held still under the finger: not at rest yet.
      expect(settled).not.toHaveBeenCalled();
      fire('touchend');
      fire('scroll');
      vi.advanceTimersByTime(139);
      expect(settled).not.toHaveBeenCalled();
      vi.advanceTimersByTime(1);
      expect(settled).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });
});
