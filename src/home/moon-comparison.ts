import { signForLongitude } from '../lib/signs';

export interface Point { body: string; lon: number }

export interface NoonPair {
  sky?: Point[][];
  date: string;
  from: number;
  to: number;
}

export const distance = (a: number, b: number) => Math.abs(((a - b + 540) % 360) - 180);

/** Public edition data, independent of whether this browser has visited before. */
export function readPair(raw: string | null): NoonPair | null {
  if (!raw) return null;
  try {
    const { date, from, to, sky } = JSON.parse(raw);
    const valid = (n: number) => Number.isFinite(n) && n >= 0 && n < 360;
    if (typeof date !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(date)
      || new Date(date).toISOString().slice(0, 10) !== date || !valid(from) || !valid(to)) return null;
    const step = (to - from + 360) % 360;
    if (!(step > 0 && step < 20)) return null;
    const pair: NoonPair = { date, from, to };
    if (Array.isArray(sky) && sky.length === 2 && sky.every(day =>
      Array.isArray(day) && day.every(p => typeof p?.body === 'string' && valid(p.lon)))) pair.sky = sky;
    return pair;
  } catch {
    return null;
  }
}

export function moonChange({ date, from, to }: NoonPair, sun: number | null) {
  const noon = Date.parse(date + 'T12:00:00Z');
  const labels = [noon - 86400000, noon].map(ms => new Date(ms).toLocaleDateString(
    'en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' },
  ));
  const [start, end] = [from, to].map(lon => signForLongitude(lon));
  const delta = distance(from, to);
  const headline = start.slug === end.slug
    ? 'The Moon moved ' + delta.toFixed(1) + '° through ' + end.name
    : 'The Moon moved into ' + end.name;
  const offset = sun === null ? null : (sun - from + 540) % 360 - 180;
  // Display only the small segment around the two readings. Never clamp a
  // distant Sun onto this arc or suggest it lies on the Moon’s path.
  const marker = offset !== null && offset >= -delta * 0.22 && offset <= delta * 1.22
    ? offset / delta : null;
  return { labels, headline, delta, marker };
}
