import { describe, expect, it } from 'vitest';
import { SIGNS } from '../signs';
import {
  MANNERS, PLACES, READINGS, RISING, YOUNG_PLACES, YOUNG_VENUS,
  cardLine, everyoneLine, labelFor, placeWord, signature, soundsLike, untimedPortrait, voice, type PlacedSymbol, type SymbolId,
} from './copy';

const IDS = [...Object.keys(READINGS), 'Rising'] as SymbolId[];
const HOUSES = [null, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] as const;
const plain = (line: string) => line.replace(/[*_]/gu, '');

/** Every card the reader can show: each symbol, sign and place, for anyone's chart, at any age. */
const every = IDS.flatMap((id) => SIGNS.flatMap((_, sign) => HOUSES.flatMap((house) =>
  (['self', 'other'] as const).flatMap((subject) => [false, true].map((young) => ({
    id, house, subject, young,
    line: voice(cardLine(id, sign, house, young), subject),
    name: `${id} in sign ${sign}, place ${house}, ${subject}${young ? ', under 18' : ''}`,
  }))))));

describe('chart words: every card there can be', () => {
  it('has twelve places and twelve signs for every symbol, and no two the same', () => {
    expect(new Set(PLACES).size).toBe(12);
    expect(new Set(MANNERS).size).toBe(12);
    for (const [id, reading] of [...Object.entries(READINGS), ['Venus under 18', YOUNG_VENUS] as const]) {
      expect(new Set(reading.lead).size, id).toBe(12);
      expect(new Set(reading.say).size, id).toBe(12);
    }
    expect(new Set(RISING.say).size).toBe(12);
  });

  it('is one to three whole sentences that fit a card', () => {
    for (const { line, name } of every) {
      const text = plain(line);
      expect(text, name).toMatch(/^[A-Z].*\.$/u);
      expect(text, name).not.toMatch(/undefined|null|[{}]|\s{2}|\s[,.]|\.[A-Za-z]/u);
      expect(text.match(/\./gu)!.length, name).toBeLessThanOrEqual(3);
      // Every one was set in the real card at 320 by 568, the smallest phone, where this length
      // takes four lines. tests/consumer-experience-drive.mjs checks each card of its two charts.
      expect(text.length, name).toBeLessThanOrEqual(120);
    }
  });

  it('says which words came from the place and which from the sign', () => {
    for (const { id, house, line, name } of every) {
      expect(line.match(/_/gu), name).toHaveLength(2);
      expect(line, name).toMatch(/_[^_*]+_/u);
      expect(line.match(/\*/gu)?.length ?? 0, name).toBe(house || id === 'Rising' ? 2 : 0);
    }
  });

  it('follows the house rules: no dashes, curly quotes, and none of the banned tells', () => {
    for (const { line, name } of every) {
      expect(line, name).not.toMatch(/[\u2013\u2014'"]/u);
      expect(line, name).not.toMatch(/done properly|computed properly|shows? (?:its|their) work|like a human|no mush|not vibes|speaks human|in plain language|cheat/iu);
    }
  });

  it('never speaks to the reader about someone else’s chart', () => {
    for (const { line, name } of every.filter((card) => card.subject === 'other')) {
      expect(plain(line), name).not.toMatch(/\b(?:you|your|yours|yourself|you’re|you’ve)\b/iu);
    }
  });
});

describe('chart words: a famous person’s chart', () => {
  const cards = (Object.keys(READINGS) as PlacedSymbol[]).flatMap((id) => SIGNS.map((_, sign) => ({ id, line: everyoneLine(id, sign), name: `${id} in sign ${sign}` })));

  it('speaks of everyone with the symbol in that sign, and of nobody else', () => {
    for (const { id, line, name } of cards) {
      expect(line, name).toContain(`this ${id}`);
      expect(plain(line), name).toMatch(/\bpeople\b/iu);
      expect(plain(line), name).not.toMatch(/\b(?:you|your|yours|yourself|you’re|you’ve|he|she|him|his|her)\b/iu);
    }
    for (const { everyone } of Object.values(READINGS)) expect(everyone.label).not.toMatch(/\b(?:you|your|they|their)\b/iu);
  });

  it('is whole sentences that fit a card, with the sign’s words marked', () => {
    for (const { line, name } of cards) {
      expect(plain(line), name).toMatch(/^[A-Z].*\.$/u);
      expect(plain(line), name).not.toMatch(/undefined|[{}]|\s{2}|\s[,.]|\.[A-Za-z]|[\u2013\u2014'"]/u);
      expect(plain(line).length, name).toBeLessThanOrEqual(120);
      expect(line.match(/_/gu), name).toHaveLength(2);
      expect(line, name).not.toContain('*');
    }
  });
});

describe('chart words: under 18', () => {
  const ROMANCE = /love|attract|romant|relationship|partner|couple|fall for|kiss|marr/iu;

  it('reads nothing as romance, on the cards or on the wheel', () => {
    for (const { line, name } of every.filter((card) => card.young)) expect(line, name).not.toMatch(ROMANCE);
    for (const id of IDS) expect(labelFor(id, true)).not.toMatch(ROMANCE);
    for (let house = 1; house <= 12; house += 1) expect(placeWord(house, true)).not.toMatch(ROMANCE);
    // The pattern would catch it: the same cards for an adult do speak of love.
    expect(every.some((card) => !card.young && ROMANCE.test(card.line))).toBe(true);
  });

  it('speaks of school instead of a job in the tenth place', () => {
    expect(placeWord(10)).toBe('career');
    expect(placeWord(10, true)).toBe('school');
    for (const { line, name } of every.filter((card) => card.young && card.house === 10 && !['Venus', 'Rising'].includes(card.id))) {
      expect(line, name).toMatch(/school|class/u);
      expect(line, name).not.toMatch(/at work|meeting|job/u);
    }
    // Neptune's dream in the tenth place is a school year under 18, and a job only for an adult.
    expect(cardLine('Neptune', 0, 10, true)).toContain('*the perfect school year*');
    expect(cardLine('Neptune', 0, 10)).toContain('*the perfect job*');
  });

  it('changes only those two places', () => {
    expect(Object.keys(YOUNG_PLACES)).toEqual(['7', '10']);
    for (const [id, reading] of Object.entries(READINGS)) {
      for (const house of Object.keys(reading.young ?? {})) expect(['7', '10'], id).toContain(house);
    }
  });
});

describe('chart words: the lines around the cards', () => {
  it('turns you into they, them and their, and nothing else', () => {
    expect(voice('You keep *your* word, and it shows {you} be yourself.', 'other')).toBe('They keep *their* word, and it shows them be themselves.');
    expect(voice('You’re _you_, and {you} too.', 'self')).toBe('You’re _you_, and you too.');
    expect(voice('Young people, youth and bayou.', 'other')).toBe('Young people, youth and bayou.');
  });

  it('puts the right article in front of every sign', () => {
    const names = SIGNS.map((sign) => sign.name);
    expect(signature(names, 6, 0, 9)).toBe('A fair Libra with a bold Aries heart and a serious Capricorn front.');
    // A sign that comes back is said once.
    expect(signature(names, 10, 7, 10)).toBe('An original Aquarius inside and out, with an intense Scorpio heart.');
    expect(signature(names, 2, 4, 4)).toBe('A curious Gemini with a warm Leo heart, and that same Leo warmth up front.');
    expect(signature(names, 4, 4, 0)).toBe('A warm Leo, heart included, with a bold Aries front.');
    expect(signature(names, 4, 4, 4)).toBe('A warm Leo through and through: at heart and up front.');
    for (let sun = 0; sun < 12; sun += 1) for (let moon = 0; moon < 12; moon += 1) for (const rising of [moon, (moon + 3) % 12]) {
      const line = signature(names, sun, moon, rising);
      expect(line).not.toMatch(/[\u2013\u2014]/u);
      // No sign's manner word is said twice.
      for (const word of MANNERS) expect(line.split(new RegExp(`\\b${word}\\b`, 'u')).length - 1).toBeLessThanOrEqual(1);
    }
  });

  it('gives an untimed chart an honest portrait of the Sun and a settled Moon', () => {
    const names = ['Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo', 'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces'];
    expect(untimedPortrait(names, 7, 5)).toBe('An intense Scorpio with a precise Virgo heart. Add a birth time for your Rising sign.');
    expect(untimedPortrait(names, 7, null)).toBe('An intense Scorpio at the core. Add a birth time to settle your Moon and Rising.');
    expect(untimedPortrait(names, 7, 7, 'other')).toBe('An intense Scorpio, heart included. Add a birth time for their Rising sign.');
    expect(untimedPortrait(names, null, 5)).toBeNull();
  });

  it('counts what sounds like the reader', () => {
    expect(soundsLike(9, 11, 'self')).toBe('9 of 11 sound like you');
    expect(soundsLike(1, 11, 'self')).toBe('1 of 11 sounds like you');
    expect(soundsLike(11, 11, 'other')).toBe('All 11 sound like them');
    expect(soundsLike(0, 11, 'self')).toBe('None sound like you');
    expect(soundsLike(7, 10, 'famous')).toBe('7 of 10 sound like you');
  });
});
