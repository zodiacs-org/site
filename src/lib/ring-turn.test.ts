import { describe, expect, it } from 'vitest';
import { TILTED_RING_DOTS, TILTED_RING_SIGNS, tiltedRingDots } from './brand-lockup.mjs';
import { ringFront } from './ring-front';
import { ringTurnAngle, ringTurnDuration, ringTurnEase, ringTurnFrame } from './ring-turn';

const close = (a: readonly { cx: number; cy: number; r: number; fill: string; opacity: number }[],
  b: readonly { cx: number; cy: number; r: number; fill: string; opacity: number }[]) => {
  expect(a).toHaveLength(b.length);
  // Two dots at the same depth may paint in either order; compare place by place.
  const byPlace = <T extends { cx: number; cy: number }>(dots: readonly T[]) =>
    [...dots].sort((p, q) => (Math.round(p.cy * 10) - Math.round(q.cy * 10)) || (p.cx - q.cx));
  const other = byPlace(b);
  byPlace(a).forEach((dot, index) => {
    const twin = other[index];
    expect(dot.fill).toBe(twin.fill);
    expect(Math.abs(dot.cx - twin.cx)).toBeLessThan(0.01);
    expect(Math.abs(dot.cy - twin.cy)).toBeLessThan(0.01);
    expect(Math.abs(dot.r - twin.r)).toBeLessThan(0.01);
    expect(Math.abs(dot.opacity - twin.opacity)).toBeLessThan(0.01);
  });
};

describe('the brand ring turning to a Sun sign', () => {
  it('starts from the brand\'s own ring, Libra in front', () => {
    close(ringTurnFrame(0), TILTED_RING_DOTS);
  });

  it.each(TILTED_RING_SIGNS)('lands on the ring the lockup draws for %s', (sign) => {
    const angle = ringTurnAngle(sign) ?? 0;
    close(ringTurnFrame(angle), tiltedRingDots(sign));
    expect(ringTurnFrame(angle).at(-1)!.sign).toBe(sign);
  });

  it('turns the shorter way round, a half turn at most', () => {
    expect(ringTurnAngle('scorpio')).toBeCloseTo(-Math.PI / 6);
    expect(ringTurnAngle('leo')).toBeCloseTo(Math.PI / 3);
    expect(ringTurnAngle('aries')).toBeCloseTo(Math.PI);
    for (const sign of TILTED_RING_SIGNS) expect(Math.abs(ringTurnAngle(sign) ?? 0)).toBeLessThanOrEqual(Math.PI);
  });

  it('does not turn for Libra, an unknown sign or no sign', () => {
    expect(ringTurnAngle('libra')).toBeNull();
    expect(ringTurnAngle('ophiuchus')).toBeNull();
    expect(ringTurnAngle(null)).toBeNull();
    expect(ringTurnAngle(undefined)).toBeNull();
  });

  it('turns to the Sun sign a chart settles, and not at all when it does not', () => {
    const chart = (sun: number) => [{ body: 'Moon', lon: 200 }, { body: 'Sun', lon: sun }];
    // A birth time: the Sun's sign is settled, here Leo and then Capricorn.
    expect(ringTurnFrame(ringTurnAngle(ringFront(chart(135), true))!).at(-1)!.sign).toBe('leo');
    expect(ringTurnFrame(ringTurnAngle(ringFront(chart(275), true))!).at(-1)!.sign).toBe('capricorn');
    // No birth time, the Sun well inside Leo: still settled.
    expect(ringTurnAngle(ringFront(chart(135), false))).toBeCloseTo(Math.PI / 3);
    // No birth time, the Sun half a degree from Virgo: the ring keeps Libra in front.
    expect(ringFront(chart(149.5), false)).toBeNull();
    expect(ringTurnAngle(ringFront(chart(149.5), false))).toBeNull();
  });

  it('lists every frame back to front, so nearer dots paint over farther ones', () => {
    for (let turned = -Math.PI; turned <= Math.PI; turned += 0.05) {
      const frame = ringTurnFrame(turned);
      expect(new Set(frame.map((dot) => dot.sign)).size).toBe(12);
      for (let i = 1; i < frame.length; i += 1) expect(frame[i].cy).toBeGreaterThanOrEqual(frame[i - 1].cy - 1e-9);
    }
  });

  it('stays well under a second, eased as docs/MOTION.md prescribes', () => {
    expect(ringTurnDuration(Math.PI / 6)).toBe(480);
    expect(ringTurnDuration(Math.PI)).toBe(780);
    expect(ringTurnEase(0)).toBe(0);
    expect(ringTurnEase(1)).toBe(1);
    // cubic-bezier(.23, 1, .32, 1) is past halfway by a fifth of the time and never overshoots.
    expect(ringTurnEase(0.2)).toBeGreaterThan(0.5);
    let last = 0;
    for (let time = 0; time <= 1; time += 0.01) {
      const value = ringTurnEase(time);
      expect(value).toBeGreaterThanOrEqual(last - 1e-9);
      expect(value).toBeLessThanOrEqual(1);
      last = value;
    }
  });
});
