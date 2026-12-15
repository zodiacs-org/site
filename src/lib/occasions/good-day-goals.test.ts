import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { GOOD_DAY_GOALS } from '../good-days/goals';
import { OCCASION_KINDS } from './kinds';
import { readOccasionLink } from './links';
import { OCCASION_GOOD_DAY_GOALS, goodDayGoalFor, occasionCardForDay, occasionForGoal } from './good-day-goals';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
const code = (text: string) => text.replace(/\/\*[\s\S]*?\*\//gu, '').replace(/^\s*\/\/.*$/gmu, '');

describe('the occasions the good day finder also reads', () => {
  it('pairs a wedding, a new home and a new job with the finder’s goals, and nothing else', () => {
    expect(OCCASION_GOOD_DAY_GOALS).toEqual({ wedding: 'wedding', home: 'move', job: 'job' });
    for (const occasion of OCCASION_KINDS) expect(goodDayGoalFor(occasion), occasion).toBe(OCCASION_GOOD_DAY_GOALS[occasion] ?? null);
    expect(goodDayGoalFor('birthday')).toBeNull();
    expect(goodDayGoalFor('__proto__')).toBeNull();
    expect(GOOD_DAY_GOALS.map(occasionForGoal)).toEqual([null, null, 'home', null, null, 'job', 'wedding']);
  });
});

describe('a finder day’s card link', () => {
  it('carries the occasion and the day after the #, and nothing else', () => {
    expect(occasionCardForDay('wedding', '2027-05-12')).toBe('/occasions/#o=wedding&d=2027-05-12');
    expect(occasionCardForDay('move', '2027-03-13')).toBe('/occasions/#o=home&d=2027-03-13');
    expect(occasionCardForDay('job', '2027-09-06')).toBe('/occasions/#o=job&d=2027-09-06');
    for (const goal of ['launch', 'contract', 'relationship', 'travel'] as const) expect(occasionCardForDay(goal, '2027-05-12'), goal).toBeNull();
    const link = new URL(occasionCardForDay('wedding', '2027-05-12')!, 'https://zodiacs.org');
    expect([...new URLSearchParams(link.hash.slice(1)).keys()]).toEqual(['o', 'd']);
  });

  it('opens that card on the occasion page as it is, with no place, time or zone to add', () => {
    const where = new URL(occasionCardForDay('wedding', '2027-05-12')!, 'https://zodiacs.org');
    expect(readOccasionLink({ pathname: where.pathname, search: where.search, hash: where.hash })).toEqual({
      card: { occasion: 'wedding', date: '2027-05-12', time: '', city: null },
      hidden: false,
      replaceWith: null,
    });
  });

  it('is engine-free, so both islands load it up front', () => {
    expect(code(read('./good-day-goals.ts'))).not.toMatch(/@zodiacs\/engine|astronomy-engine|good-days\/find|from '\.\/(?:card|sky|timing)'/u);
  });

  it('is offered on each of the finder’s best days, opening in a new tab so the results stay, with no birth detail', () => {
    const island = code(read('../../islands/GoodDayFinder.tsx'));
    expect(island).toContain("import { occasionCardForDay } from '../lib/occasions/good-day-goals';");
    const tile = island.slice(island.indexOf('{result.best.map((day, index) => ('), island.indexOf('</ol>'));
    expect(tile).toContain('{occasionCardForDay(result.goal, day.date) && (');
    expect(tile).toContain('<a href={occasionCardForDay(result.goal, day.date)!} target="_blank" rel="noopener noreferrer">See this day’s sky card</a>');
    // Built from the result's goal and the day alone.
    expect(tile.match(/occasionCardForDay\(([^)]*)\)/gu)).toEqual(['occasionCardForDay(result.goal, day.date)', 'occasionCardForDay(result.goal, day.date)']);
    expect(island).not.toMatch(/occasionCardForDay\([^)]*birth/u);
  });
});
