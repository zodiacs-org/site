import { rankTodayContacts } from '../../lib/today/contacts';
import { describe, expect, it } from 'vitest';
import { dailyFocus, focusFor, sceneUrl, scenes, timingFor } from './focus';

describe('mobile daily reading', () => {
  const reading = {
    natal: 'Midheaven',
    transiting: 'Jupiter',
    type: 'trine',
  } as const;
  it('explains the planet, angle and part of the chart independently', () => {
    const easy = focusFor(reading);
    expect(easy.why).toContain('Jupiter');
    expect(easy.why).toContain('Midheaven');
    expect(easy).not.toEqual(focusFor({ ...reading, type: 'square' }));
    expect(easy).not.toEqual(focusFor({ ...reading, natal: 'Mercury' }));
    expect(easy).not.toEqual(focusFor({ ...reading, transiting: 'Saturn' }));
    expect(easy).not.toEqual(focusFor({ ...reading, type: 'sextile' }));
  });
  it('states the threshold only on quiet dates', () => {
    expect(focusFor().why).toContain('3°');
    expect(focusFor({ ...reading, natal: 'unknown' }).why).not.toContain('3°');
  });
  it('avoids claiming exact timing from a noon snapshot', () => {
    expect(JSON.stringify(focusFor(reading))).not.toContain('exact');
  });
  it('requests the same public scenes regardless of the selected planet', () => {
    for (const name of Object.values(scenes))
      expect(sceneUrl(name)).toMatch(/^\/assets\/art\/[a-z-]+-1200\.webp$/);
  });
  const sample = (date: string, angle = 120) => ({
    date,
    contacts: rankTodayContacts([{ body: 'Midheaven', lon: 0 }], [{ body: 'Jupiter', lon: angle }], 3),
  });
  it('distinguishes a new contact, a continuing one and an unknown history', () => {
    const day = sample('2026-12-16');
    expect(dailyFocus(day, sample('2026-12-15', 116)).status).toBe('New alignment');
    expect(dailyFocus(day, sample('2026-12-15', 117)).status).toBe('Still active');
    expect(dailyFocus(day, sample('2026-12-14')).status).toBe('Your chart');
    expect(dailyFocus(sample('2026-12-16', 110)).status).toBe('Quiet day');
  });
  it('checks the whole earlier sky even when a contact rose in rank', () => {
    const day = sample('2026-12-16');
    const earlier = sample('2026-12-15');
    earlier.contacts.unshift(
      ...['Mars', 'Venus', 'Sun'].map((transiting) => ({
        ...earlier.contacts[0],
        transiting,
      })),
    );
    expect(dailyFocus(day, earlier).status).toBe('Still active');
  });
  it('has distinct interpretations for both lunar nodes', () => {
    const titles = ['North Node', 'South Node'].map((natal) => focusFor({ ...reading, natal }).title);
    expect(new Set(titles).size).toBe(2);
    expect(titles).not.toContain(focusFor().title);
  });
  it('gives a continuing theme a second prompt and keeps a preview stable across editions', () => {
    const dates = Array.from({ length: 23 }, (_, i) =>
      sample(new Date(Date.UTC(2026, 11, i + 22)).toISOString().slice(0, 10)),
    );
    expect(dailyFocus(dates[2], dates[1], [dates[0]]).title).not.toBe(dailyFocus(dates[1], dates[0]).title);
    for (let i = 14; i < 23; i++) {
      expect(dailyFocus(dates[i], dates[i - 1], dates.slice(0, i - 1))).toEqual(
        dailyFocus(dates[i], dates[i - 1], dates.slice(i - 14, i - 1)),
      );
    }
  });
});

describe('five-day reading sequence', () => {
  it('keeps the same facts without duplicating a prompt even across two runs', () => {
    const days = Array.from({ length: 44 }, (_, i) => ({
      date: new Date(Date.UTC(2026, 10, i + 1)).toISOString().slice(0, 10),
      contacts: rankTodayContacts([{ body: 'Midheaven', lon: 0 }], [{ body: 'Jupiter', lon: 120 }], 3),
    }));
    const readings = days.map((day, i) => dailyFocus(day, days[i - 1], days.slice(0, Math.max(0, i - 1))));
    for (let i = 14; i <= days.length - 5; i++) {
      const window = readings.slice(i, i + 5);
      expect(new Set(window.map((r) => r.title)).size).toBe(5);
      expect(window.every((r) => r.status === 'Still active' && r.contact?.transiting === 'Jupiter')).toBe(
        true,
      );
    }
  });
});

describe('the date strip and the reading', () => {
  const contacts = rankTodayContacts([{ body: 'Midheaven', lon: 0 }], [{ body: 'Jupiter', lon: 123 }], 3);
  const days = ['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03'].map((date) => ({
    date,
    contacts,
  }));
  it('includes the threshold and contacts outside the featured three', () => {
    const lower = {
      date: days[0].date,
      contacts: [
        ...['Mars', 'Venus', 'Sun'].map((transiting) => ({ ...contacts[0], transiting })),
        ...contacts,
      ],
    };
    expect(timingFor(contacts[0], [lower, ...days.slice(1)])).toEqual({
      ranges: [{ start: 0, end: 4 }],
      label: 'All five days',
    });
    expect(timingFor(contacts[0], days.slice(1, 3))?.label).toBe('Dec 31 to Jan 1');
  });
  it('never bridges a missing day, changed angle or out-of-range contact', () => {
    const split = days.map((d, i) =>
      i === 1
        ? { ...d, contacts: [{ ...contacts[0], orb: 3.001 }] }
        : i === 3
          ? { ...d, contacts: [{ ...contacts[0], type: 'square' as const }] }
          : d,
    );
    expect(timingFor(contacts[0], split)?.ranges).toEqual([
      { start: 0, end: 0 },
      { start: 2, end: 2 },
      { start: 4, end: 4 },
    ]);
    expect(timingFor(contacts[0], [days[0], days[2]])?.ranges.length).toBe(2);
    expect(timingFor(undefined, days)).toBeNull();
  });
  it('keeps chart language personal and recipient copy in the first person', () => {
    for (const natal of [
      'Sun',
      'Moon',
      'Mercury',
      'Venus',
      'Mars',
      'Jupiter',
      'Saturn',
      'Uranus',
      'Neptune',
      'Pluto',
      'Midheaven',
      'Ascendant',
      'North Node',
      'South Node',
    ]) {
      for (const type of ['square', 'opposition', 'sextile', 'trine', 'conjunction'] as const)
        for (const continuing of [true, false]) {
          const r = focusFor({ transiting: 'Moon', natal, type }, continuing);
          expect(r.reason).toContain('your ' + natal);
          expect(r.line).toMatch(/\?$/);
          expect(r.aspect).toContain('my ' + natal);
          expect(r.why).not.toMatch(/feelings (has|takes|comes|meets|competes)/);
          expect(r.takeaway).toMatch(/\b(I|me|my)\b/i);
        }
    }
  });
});
