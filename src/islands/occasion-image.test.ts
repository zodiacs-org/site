import { describe, expect, it } from 'vitest';
import { occasionCard } from '../lib/occasions/card';
import { SITE_CLOCK } from '../lib/occasions/site-clock';
import { imageFacts } from './occasion-image';

describe('occasion picture', () => {
  it('uses the selected date at noon, even when the Moon changes sign', async () => {
    const facts = imageFacts(await occasionCard({
      occasion: 'met', date: '2023-09-29', time: null, timeZone: null, place: null,
    }, SITE_CLOCK));
    expect(facts.title).toBe('The day we met');
    expect(facts.date).toBe('29 September 2023');
    expect(facts.basis).toContain('Noon UTC · Moon changes sign');
    expect(facts.moon.phase).toBe('Full Moon');
    expect(facts.pair.map(p => p.sign)).toEqual(['libra', 'aries']);
  });
  it('keeps local date and time without embedding place, coordinates or zone', async () => {
    const facts = imageFacts(await occasionCard({
      occasion: 'home', date: '2026-12-13', time: '02:00', timeZone: 'Asia/Bangkok',
      place: { name: 'Fixture City', lat: 13.7563, lon: 100.5018 },
    }, SITE_CLOCK));
    expect(facts.basis).toBe('02:00 local time');
    expect(facts.date).toBe('13 December 2026');
    expect(JSON.stringify(facts)).not.toMatch(/Fixture|Bangkok|13\.7563|100\.5018/);
  });
});
