import { describe, expect, it } from 'vitest';
import { readingReason } from './reading-reason';

const moon = { body: 'Moon', sign: 'aquarius', lon: 309.75, degree: 9.75, retrograde: false };

describe('why this Sun-sign reading', () => {
  it('uses the sign named in the text and the matching edition degree', () => {
    const reason = readingReason('leo', moon, [moon]);
    expect(reason?.place).toBe('Opposite signs');
    expect(reason?.reason).toContain('partners');
    expect(reason?.exact).toContain('9°45′ Aquarius');
    expect(reason?.exact).toContain('seventh house');
    expect(reason?.exact).not.toContain('birth');
  });
  it('counts whole signs across Aries and distinguishes the starting sign', () => {
    expect(readingReason('aquarius', moon, [])?.place).toBe('Same sign');
    expect(readingReason('libra', moon, [])?.place).toBe('fifth sign');
    expect(readingReason('pisces', moon, [])?.place).toBe('twelfth sign');
  });
  it('never infers a degree for a different date, sign or planet', () => {
    expect(readingReason('leo', undefined, [moon])).toBeNull();
    expect(readingReason('leo', { body: 'Venus' }, [moon])).toBeNull();
    for (const change of [{ sign: 'libra' }, { body: 'Sun' }, { lon: NaN }]) {
      expect(readingReason('leo', moon, [{ ...moon, ...change }])?.exact).toBeNull();
    }
  });
});
