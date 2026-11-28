import { describe, expect, it } from 'vitest';
import birthdayDe440SitemapDates from '../data/birthday-de440-sitemap-dates.json';
import birthdays from '../data/birthdays.json';
import precise from '../data/birthdays-precise.json';
import {
  BIRTHDAY_CUSP_OG_MODIFIED_AT,
  BIRTHDAY_FAMOUS_LINE_MODIFIED_AT,
  PEOPLE_TEMPLATE_MODIFIED_AT,
  de440UpdatedDate,
  lastmodDate,
  latestModifiedAt,
  terminalResearchLastmod,
} from './seo-lastmod';

describe('SEO modification dates', () => {
  it('keeps one source-backed timestamp for schema and sitemap forms', () => {
    const modifiedAt = latestModifiedAt('2026-07-07', BIRTHDAY_CUSP_OG_MODIFIED_AT);
    expect(modifiedAt).toBe('2026-08-23T00:00:00.000Z');
    expect(lastmodDate(modifiedAt)).toBe('2026-08-23');
  });

  it('re-dates the birthday pages whose hero names who shares the date', () => {
    expect(lastmodDate(BIRTHDAY_FAMOUS_LINE_MODIFIED_AT)).toBe('2026-10-19');
    expect(lastmodDate(latestModifiedAt('2026-07-07', BIRTHDAY_CUSP_OG_MODIFIED_AT, BIRTHDAY_FAMOUS_LINE_MODIFIED_AT))).toBe('2026-10-19');
  });

  it('re-dates the birthday pages measured to change when they moved to DE440', () => {
    const { date, paths } = birthdayDe440SitemapDates;
    expect(date).toBe('2026-11-28');
    expect(paths).toEqual([...new Set(paths)].sort());
    const slugs = Object.keys(birthdays.days);
    const page = (slug: string) => `/birthday/${slug}/`;
    for (const path of paths) {
      expect(slugs.map(page)).toContain(path);
      expect(de440UpdatedDate(path)).toBe(date);
    }
    // Every page whose year table prints a cusp minute other than birthdays.json's.
    type Years = Record<string, string>;
    const before = birthdays.days as Record<string, { cusp?: { years: Years } }>;
    const after = precise.days as Record<string, { cusp?: { years: Years } }>;
    const movedMinutes = slugs.filter((slug) => {
      const [was, is] = [before[slug].cusp?.years, after[slug].cusp?.years];
      return Boolean(was && is) && Object.keys(was!).some((year) => was![year] !== is![year]);
    });
    expect(movedMinutes).toHaveLength(28);
    expect(movedMinutes).toContain('january-20');
    for (const slug of movedMinutes) expect(paths).toContain(page(slug));
    // The pages off the cusp whose printed degree moved (scripts/build-birthdays.mjs
    // reports them): an arcminute on each, and the boundary margin on May 30.
    const movedDegrees = ['january-15', 'january-31', 'may-30', 'june-19', 'july-14', 'july-18', 'august-25', 'september-9'];
    for (const slug of movedDegrees) {
      expect(paths).toContain(page(slug));
    }
    // Translated birthday pages do not render the English zodiac dial, so their
    // DE440 date applies only to the 36 dates whose printed cusp minutes or Sun
    // degrees changed, never to dial-only dates such as april-17.
    const { localizedSlugs } = birthdayDe440SitemapDates;
    expect(localizedSlugs).toEqual([...new Set([...movedMinutes, ...movedDegrees])].sort());
    expect(localizedSlugs).not.toContain('april-17');
    expect(paths).toContain('/birthday/april-17/');
    for (const slug of localizedSlugs) expect(paths).toContain(page(slug));
    // A page that did not change keeps its earlier date.
    const unchanged = slugs.filter((slug) => !paths.includes(page(slug)));
    expect(unchanged.length).toBeGreaterThan(0);
    for (const slug of unchanged) expect(de440UpdatedDate(page(slug))).not.toBe(date);
    // The translated birthday pages are noindex, so the sitemap does not list them.
    expect(de440UpdatedDate('/es/birthday/january-20/')).toBeUndefined();
  });

  it('keeps the shared people-template revision source controlled', () => {
    expect(lastmodDate(PEOPLE_TEMPLATE_MODIFIED_AT)).toBe('2026-10-16');
    expect(lastmodDate(latestModifiedAt(
      '2026-08-02T00:00:00.000Z',
      PEOPLE_TEMPLATE_MODIFIED_AT,
    ))).toBe('2026-10-16');
  });

  it('rejects invalid dates instead of emitting fake freshness', () => {
    expect(() => latestModifiedAt('not-a-date')).toThrow(/Invalid modification date/u);
    expect(() => lastmodDate('2026-02-31')).toThrow(/Invalid modification date/u);
  });

  it('does not treat a research generator run as a page modification', () => {
    const empty = { generatedAt: '2026-08-23T07:22:03.220Z', items: [] };
    expect(terminalResearchLastmod(empty)).toBe('2026-08-13');
    expect(terminalResearchLastmod({
      ...empty,
      generatedAt: '2026-09-30T23:59:59.999Z',
    })).toBe('2026-08-13');
  });

  it('advances only for reviewed items that are published and visible', () => {
    const base = {
      generatedAt: '2026-08-23T12:00:00.000Z',
      items: [
        {
          status: 'scheduled' as const,
          publishedAt: '2026-08-22T12:00:00.000Z',
          visibleAt: '2026-08-24T00:00:00.000Z',
        },
        {
          status: 'published' as const,
          publishedAt: '2026-08-20T09:00:00.000Z',
          visibleAt: '2026-08-21T09:00:00.000Z',
        },
      ],
    };
    expect(terminalResearchLastmod(base)).toBe('2026-08-21');
  });
});
