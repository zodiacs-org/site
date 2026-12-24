import { describe, expect, it } from 'vitest';
import { EDITION_MOON_NAME_FROM, editionMoonPhase } from './edition-moon';
import type { Daily } from './daily';

/** The edition of 22 December 2026: the Moon 157.8 degrees past the Sun, 96.3% lit, full on the 24th. */
const edition = (date: string, angle = 157.8) => ({
  date,
  bodies: [{ body: 'Sun', lon: 270.64 }, { body: 'Moon', lon: (270.64 + angle) % 360 }],
  moon: { phase: 'Full Moon', illumination: 0.963 },
}) as unknown as Daily;

describe('the edition names the Moon by how much of it is lit', () => {
  it('does not call it full two days early', () => {
    expect(editionMoonPhase(edition(EDITION_MOON_NAME_FROM))).toBe('Waxing Gibbous');
    expect(editionMoonPhase(edition(EDITION_MOON_NAME_FROM, 170))).toBe('Full Moon');
    expect(editionMoonPhase(edition(EDITION_MOON_NAME_FROM, 200))).toBe('Waning Gibbous');
  });

  it('keeps the name earlier editions were published with', () => {
    expect(editionMoonPhase(edition('2026-12-22'))).toBe('Full Moon');
  });
});
