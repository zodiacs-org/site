import { describe, expect, it } from 'vitest';
import { boundaryNote } from './boundary';
import { NOT_REALLY, REPLY_MS, notReally } from './reader';
import { showsHeaderCollectionChip } from '../trust-boundary';
import { BEGINNER_ASPECTS, personalThread, plainAspect } from '../../islands/explorer/tour/personal';

describe('newcomer words', () => {
  it('names the planets a date without a time leaves out, once, in plain words', () => {
    expect(boundaryNote([])).toBeNull();
    expect(boundaryNote(['Mars'])).toBe('Mars was near a sign boundary on your birth date, so it is left out of the simple cards until you add a birth time.');
    expect(boundaryNote(['Venus', 'Mars'], 'other')).toBe('Venus and Mars were near a sign boundary on that birth date, so they are left out of the simple cards until you add a birth time.');
    expect(boundaryNote(['Mercury'], 'famous')).toContain('since no birth time is known');
    // A planet this close to a boundary may never cross it that day, so the note never says it changed sign.
    for (const subject of ['self', 'other', 'famous'] as const) {
      expect(boundaryNote(['Sun', 'Mercury', 'Mars'], subject)).not.toMatch(/chang/iu);
    }
  });

  it('answers "Not really" calmly, in turn, about the chart and not the reader', () => {
    expect(REPLY_MS).toBeGreaterThanOrEqual(2000);
    expect(notReally(0, 'self')).toContain('your chart');
    expect(notReally(0, 'other')).toContain('their chart');
    expect(notReally(0, 'famous')).toContain('this chart');
    expect(notReally(NOT_REALLY.length, 'self')).toBe(notReally(0, 'self'));
    for (const line of NOT_REALLY) expect(line).not.toMatch(/[\u2013\u2014]/u);
  });

  it('keeps the Registry chip in the phone bar only on the wing', () => {
    for (const path of ['/', '/today/', '/birth-chart/', '/es/horoscopos/', '/people/']) expect(showsHeaderCollectionChip(path)).toBe(false);
    for (const path of ['/astrofolio/', '/registry/aries/', '/terminal/', '/sdk/', '/thesis/', '/developers/', '/fomo/', '/es/astrofolio/']) {
      expect(showsHeaderCollectionChip(path)).toBe(true);
    }
    expect(showsHeaderCollectionChip('/registryish/')).toBe(false);
  });

  it('threads one true thing about the chart through the tour', () => {
    const bodies = [{ body: 'Sun', lon: 130, house: 10 }, { body: 'Moon', lon: 250, house: null }];
    expect(personalThread('zodiac', { bodies, asc: null, uncertainMoon: false })).toBe('Your Sun sits in Leo. That is the sign people mean when they ask for yours.');
    expect(personalThread('horizon', { bodies, asc: 215, uncertainMoon: false })).toContain('Your Rising sign is Scorpio');
    expect(personalThread('horizon', { bodies, asc: null, uncertainMoon: false })).toBeNull();
    expect(personalThread('planets', { bodies, asc: null, uncertainMoon: false })).toBe('Your Moon is in Sagittarius, a free sign: that is how your feelings tend to move.');
    // An unsettled Moon says nothing rather than guess.
    expect(personalThread('planets', { bodies, asc: null, uncertainMoon: true })).toBeNull();
    expect(personalThread('houses', { bodies, asc: null, uncertainMoon: false })).toContain('10th house, the area of career and reputation');
    expect(personalThread('aspects', { bodies, asc: null, uncertainMoon: false, loudest: { a: 'Sun', b: 'Pluto', type: 'square' } })).toBe('Your loudest pattern: Sun and Pluto pulling against each other.');
    // A Sun the birth date leaves near a sign boundary is given no sign, and no house either.
    expect(personalThread('zodiac', { bodies, asc: null, uncertainMoon: false, uncertainSun: true })).toBe('Your Sun was near a sign boundary on your birth date, so a birth time is needed to be sure of its sign.');
    expect(personalThread('zodiac', { bodies, asc: null, uncertainMoon: false, uncertainSun: true })).not.toContain('Leo');
    expect(personalThread('houses', { bodies, asc: null, uncertainMoon: false, uncertainSun: true })).toBeNull();
    expect(plainAspect('Venus', 'trine', 'Mars')).toBe('Venus and Mars in easy flow with each other');
  });

  it('speaks of somebody else’s chart as theirs, all through the tour', () => {
    const bodies = [{ body: 'Sun', lon: 130, house: 2 }, { body: 'Moon', lon: 250, house: null }];
    const other = { bodies, asc: 215, uncertainMoon: false, subject: 'other' as const };
    expect(personalThread('zodiac', other)).toBe('Their Sun sits in Leo. That is the sign people mean when they ask for theirs.');
    expect(personalThread('horizon', other)).toBe('Their Rising sign is Scorpio: the sign coming up in the east as they were born, and how people first meet them.');
    expect(personalThread('planets', other)).toBe('Their Moon is in Sagittarius, a free sign: that is how their feelings tend to move.');
    expect(personalThread('houses', other)).toBe('Their Sun is in the 2nd house, the area of money and what they value. That is where they most like to shine.');
    expect(personalThread('aspects', { ...other, loudest: { a: 'Sun', b: 'Pluto', type: 'square' } })).toBe('Their loudest pattern: Sun and Pluto pulling against each other.');
    expect(personalThread('zodiac', { ...other, uncertainSun: true })).toBe('Their Sun was near a sign boundary on their birth date, so a birth time is needed to be sure of its sign.');
    for (const chapter of ['zodiac', 'horizon', 'planets', 'houses']) expect(personalThread(chapter, other)).not.toMatch(/\byou(r|rs|rself)?\b/iu);
    const first = [{ body: 'Sun', lon: 130, house: 1 }];
    expect(personalThread('houses', { bodies: first, asc: 100, uncertainMoon: false, subject: 'other' })).toContain('the area of themselves and first impressions');
  });

  it('reads the tenth house as school and goals for someone under 18', () => {
    const bodies = [{ body: 'Sun', lon: 130, house: 10 }];
    expect(personalThread('houses', { bodies, asc: 40, uncertainMoon: false, young: true })).toBe('Your Sun is in the 10th house, the area of school and goals. That is where you most like to shine.');
    expect(personalThread('houses', { bodies, asc: 40, uncertainMoon: false, young: true })).not.toMatch(/career|job|reputation/u);
    expect(personalThread('houses', { bodies, asc: 40, uncertainMoon: false, young: false })).toContain('career and reputation');
    expect(Object.values(BEGINNER_ASPECTS).map((row) => row.chip)).toEqual(['Close pair', 'Easy step', 'In sync', 'Push and pull', 'Face to face']);
  });
});
