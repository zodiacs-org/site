import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { publishedLocalesForPath } from '../../lib/locale-expansion/policy.mjs';
import { lunations } from '../../lib/locale-expansion/lunation/catalog';
import { releasedMoonDates } from './moon-dates';

// ZOD-493: each language's Moon phase page lists every dated Moon page the
// publication record releases in that language, so none of them needs
// /today/'s list of the coming month to stay three clicks from the homepage
// (scripts/check-dist.mjs measures the built site without it).
describe('released Moon pages on the Moon phase pages', () => {
  for (const locale of ['es', 'pt', 'fr', 'it'] as const) {
    it(`lists every new and full Moon released in ${locale}, oldest first`, () => {
      const expected = (['new', 'full'] as const).flatMap((kind) => lunations(kind)
        .map((entry) => ({ at: entry.facts.at, english: `/${kind}-moon/${entry.date}/` }))
        .filter(({ english }) => (publishedLocalesForPath(english) as readonly string[]).includes(locale)))
        .sort((left, right) => left.at.localeCompare(right.at))
        .map(({ english }) => `/${locale}${english}`);
      expect(expected.length).toBeGreaterThan(0);
      expect(releasedMoonDates(locale).map(({ path }) => path)).toEqual(expected);
    });

    it(`puts the list on /${locale}/moon-phase/`, () => {
      const page = readFileSync(new URL(`../../pages/${locale}/moon-phase/index.astro`, import.meta.url), 'utf8');
      expect(page).toContain("import LocalizedMoonDates from '../../../components/localized/LocalizedMoonDates.astro';");
      expect(page).toContain(`<LocalizedMoonDates locale="${locale}" />`);
    });
  }

  it('lists nothing in a language whose Moon pages are held', () => {
    expect(releasedMoonDates('ru')).toEqual([]);
  });
});
