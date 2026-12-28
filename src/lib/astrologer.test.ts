import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ASTROLOGER, ASTROLOGER_LETTERS, astrologerProblems, letterFor, type Astrologer } from './astrologer';

// A made-up person for the test only: nothing here reaches a page.
const person: Astrologer = {
  name: 'Test Person', credential: 'Test credential', url: 'https://example.com/', agreedOn: '2027-01-04',
};
const letter = { weekOf: '2027-01-11', title: 'A quiet week', paragraphs: ['One plain paragraph.'] };

describe('the human astrologer', () => {
  it('has nothing wrong with what is committed', () => {
    expect(astrologerProblems(ASTROLOGER, ASTROLOGER_LETTERS)).toEqual([]);
    // /about/ says no human staff writes here, until someone does.
    const about = readFileSync(new URL('../pages/about/index.astro', import.meta.url), 'utf8');
    const named = (ASTROLOGER as Astrologer | null)?.name;
    expect(about).toContain(named ?? 'without a traditional human editorial staff');
  });

  it('shows a letter from its Monday through its Sunday', () => {
    expect(letterFor('2027-01-10', person, [letter])).toBeNull();
    expect(letterFor('2027-01-11', person, [letter])).toEqual({ person, letter });
    expect(letterFor('2027-01-17', person, [letter])).toEqual({ person, letter });
    expect(letterFor('2027-01-18', person, [letter])).toBeNull();
  });

  it('never shows a letter nobody signed, or one that is not ready', () => {
    expect(letterFor('2027-01-11', null, [letter])).toBeNull();
    expect(astrologerProblems(null, [letter])).toEqual(['a letter needs a real astrologer to sign it']);
    for (const broken of [
      { ...letter, weekOf: '2027-01-12' }, { ...letter, paragraphs: [] }, { ...letter, title: 'A week \u2014 quiet' },
    ]) expect(letterFor('2027-01-13', person, [broken]), JSON.stringify(broken)).toBeNull();
    for (const field of ['name', 'credential', 'url', 'agreedOn'] as const) {
      expect(letterFor('2027-01-11', { ...person, [field]: '' }, [letter]), field).toBeNull();
    }
  });
});
