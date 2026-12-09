import { describe, expect, it } from 'vitest';
import { CHIP_MAX, FRIEND_CHIPS, chipsFromNextStep, firstPerson, horoscopeChips, natalChips, yearScoreChips } from './chips';
import { compatibilityChips } from './compatibility-chips';
import { skyFactNextStep } from '../features/sky-fact';
import { compatibilityNextStep, famousNextStep, natalNextStep } from '../answer-delight';

/**
 * A card's next step as one or two taps (0.7.4): first person, at most 60 characters, no tool name, no dash, no
 * birth detail. Every sentence below is one the tools give today.
 */
const SAFE = (chip: string) => {
  expect(chip.length, chip).toBeLessThanOrEqual(CHIP_MAX);
  expect(chip, chip).not.toMatch(/[–—]/u);
  expect(chip, chip).not.toMatch(/\b(?:get|check|find|open|explain|search|draw)_[a-z_]+\b/u);
  expect(chip, chip).not.toMatch(/\b(?:your|you)\b/iu);
  expect(chip, chip).not.toMatch(/\d{4}-\d{2}-\d{2}/u);
  expect(chip.charAt(0), chip).toBe(chip.charAt(0).toUpperCase());
};

describe('one-tap next steps', () => {
  it("splits a next step that offers what Zodiacs can do into its offers, in the person's own words", () => {
    const offers = { horoscope: true, retrogradesForYou: true };
    expect(chipsFromNextStep(skyFactNextStep('retrograde', offers, 'Mercury', 'false'))).toEqual(['Show what its next retrograde touches in my birth chart', 'List what else changes in the sky this week']);
    expect(chipsFromNextStep(skyFactNextStep('retrograde', offers, 'Mercury', 'true'))).toEqual(['Show what this retrograde touches in my birth chart', 'List what else changes in the sky this week']);
    expect(chipsFromNextStep(skyFactNextStep('retrograde', offers, 'Saturn', 'true'))).toEqual(['List what else changes in the sky this week', 'Put every retrograde in my calendar app']);
    expect(chipsFromNextStep(skyFactNextStep('phase', offers, undefined, 'true'))).toEqual(['Put every new and full Moon in my calendar app', 'List what else changes in the sky this week']);
    expect(chipsFromNextStep(skyFactNextStep('retrograde', offers, 'Sun', 'false'))).toEqual(['List what changes in the sky this week', 'Show where every planet is right now']);
    const people = { a: { famous: false }, b: { famous: false } } as never;
    expect(chipsFromNextStep(compatibilityNextStep(people, { goodDays: true, yearScore: true }))).toEqual(['Find the best days for a trip or a celebration together', "Score either person's year ahead out of 10"]);
    // An offer longer than a chip holds is left out rather than cut.
    expect(chipsFromNextStep(compatibilityNextStep(people, { goodDays: false, yearScore: false }))).toEqual(['Rate the days ahead for a celebration together']);
    expect(chipsFromNextStep(compatibilityNextStep({ a: { famous: true }, b: { famous: false } } as never, { goodDays: false, yearScore: true }))).toEqual(['Find the other famous people who share my Sun and Moon signs', 'Score my year ahead out of 10']);
    expect(chipsFromNextStep(famousNextStep('Frida Kahlo'))).toEqual(["Compare my chart with Frida Kahlo's", 'Find the famous people who share my Sun and Moon signs']);
    // A sentence that describes rather than offers gives no chip from the parser.
    expect(chipsFromNextStep('From here, either chart can be opened in full, planet by planet.')).toEqual([]);
    expect(chipsFromNextStep(undefined)).toEqual([]);
  });

  it('says a clause in the first person', () => {
    expect(firstPerson('score your own year ahead out of 10')).toBe('Score my year ahead out of 10');
    expect(firstPerson('show what you are missing in yours')).toBe('Show what I am missing in mine');
    expect(firstPerson('put it in your calendar yourself')).toBe('Put it in my calendar myself');
  });

  it('gives each card its own short list where its sentence describes', () => {
    expect(FRIEND_CHIPS).toEqual(['Rate the days ahead for a celebration together', 'Which famous people share my Sun or Moon sign?']);
    const offers = { yearScore: true, birthTools: true, placeLookup: true };
    expect(natalChips({ timeKnown: false, placed: false, nextStep: natalNextStep({ timeKnown: false, placed: false, under18: false }, offers) })).toEqual(['Add my birth time and place for the rising sign']);
    expect(natalChips({ timeKnown: true, placed: false, nextStep: natalNextStep({ timeKnown: true, placed: false, under18: false }, offers) })).toEqual(['Add my birthplace for the rising sign and houses']);
    expect(natalChips({ timeKnown: true, placed: true, nextStep: natalNextStep({ timeKnown: true, placed: true, under18: false }, offers) })).toEqual(["Show this week's transits to my chart", 'Score my year ahead out of 10']);
    expect(natalChips({ timeKnown: true, placed: true, nextStep: natalNextStep({ timeKnown: true, placed: true, under18: false }, { ...offers, yearScore: false }) })).toEqual(["Show this week's transits to my chart", "Compare my chart with a friend's"]);
    // Under 18 a birth chart offers no second chart beside it, and neither does its chip.
    expect(natalChips({ timeKnown: true, placed: true, nextStep: natalNextStep({ timeKnown: true, placed: true, under18: true }, { ...offers, yearScore: false }) })).toEqual(["Show this week's transits to my chart"]);
    expect(yearScoreChips('Your strongest stretch runs from March to June 2027: your transits for those weeks show where to aim it.', 'May 2027')).toEqual(['Show my transits for March to June 2027']);
    expect(yearScoreChips('That month is your high point: your transits for those weeks show where to aim it.', 'May 2027')).toEqual(['Show my transits for May 2027']);
    expect(yearScoreChips(undefined, 'May 2027')).toEqual([]);
    expect(horoscopeChips('Today also has a love reading and a career reading, and a birth date turns this into a personal forecast for your week.', false)).toEqual(['Make this a personal forecast for my week', 'Is Mercury retrograde right now?']);
    expect(horoscopeChips('The same birth date can also score your year ahead out of 10.', false)).toEqual(['Score my year ahead out of 10', 'Is Mercury retrograde right now?']);
    // A reading the host says is for someone under 18 offers no personal week, which asks for a birth date.
    expect(horoscopeChips('A birth date turns this into a personal forecast for your week.', true)).toEqual(['Is Mercury retrograde right now?']);
    expect(horoscopeChips(undefined, undefined)).toEqual(['Is Mercury retrograde right now?']);
  });

  it('offers two friends, family members or colleagues their own chips, and a comparison with a famous person its next step\'s', () => {
    const person = (famous: boolean) => ({ famous });
    const offers = { goodDays: false, yearScore: true };
    const together = compatibilityNextStep({ a: person(false), b: person(false) } as never, offers);
    for (const relationship of ['friends', 'family', 'colleagues']) {
      expect(compatibilityChips({ relationship, a: person(false), b: person(false), nextStep: together }), relationship).toEqual(FRIEND_CHIPS);
      // Frida Kahlo as a friend or a relative: nothing to celebrate together and nothing to ask each other.
      for (const [a, b] of [[true, false], [false, true]]) {
        const nextStep = compatibilityNextStep({ a: person(a), b: person(b) } as never, offers);
        const chips = compatibilityChips({ relationship, a: person(a), b: person(b), nextStep });
        expect(chips, `${relationship} ${a} ${b}`).toEqual(['Find the other famous people who share my Sun and Moon signs', 'Score my year ahead out of 10']);
        expect(chips.join(' '), relationship).not.toMatch(/together|each other/u);
      }
      // Two famous people: their next step offers nothing, so neither does a chip.
      expect(compatibilityChips({ relationship, a: person(true), b: person(true), nextStep: compatibilityNextStep({ a: person(true), b: person(true) } as never, offers) })).toEqual([]);
    }
    // Partners, named or not: the next step's offers, as every comparison had before 0.7.4.
    for (const relationship of [undefined, 'partners']) {
      expect(compatibilityChips({ relationship, a: person(false), b: person(false), nextStep: together })).toEqual(chipsFromNextStep(together));
    }
  });

  it('keeps every chip a card can show short, first person and free of dashes, tool names and dates', () => {
    const offers = { horoscope: true, retrogradesForYou: true };
    const all = [
      ...['Mercury', 'Venus', 'Mars', 'Saturn', 'Sun'].flatMap((body) => (['true', 'false', 'depends'] as const).flatMap((answer) => chipsFromNextStep(skyFactNextStep('retrograde', offers, body, answer)))),
      ...(['sign', 'ingress', 'phase'] as const).flatMap((kind) => chipsFromNextStep(skyFactNextStep(kind, offers, 'Sun', 'true'))),
      ...[true, false].flatMap((goodDays) => [true, false].flatMap((yearScore) => chipsFromNextStep(compatibilityNextStep({ a: { famous: false }, b: { famous: false } } as never, { goodDays, yearScore })))),
      ...chipsFromNextStep(famousNextStep('Wilhelmina Featherstonehaugh')),
      ...FRIEND_CHIPS,
      ...natalChips({ timeKnown: true, placed: true, nextStep: 'Year Ahead Score' }),
      ...horoscopeChips('personal forecast for your week score your year ahead', false),
    ];
    expect(all.length).toBeGreaterThan(20);
    for (const chip of all) SAFE(chip);
  });
});
