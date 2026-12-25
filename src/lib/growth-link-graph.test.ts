import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';
import { HOME_COPY, type HomeLocale } from '../components/localized/home-copy';
import { eventsPublication } from './events/site-publication';
import { localizePath } from './i18n';
import { publishedLocalesForPath } from './locale-expansion/policy.mjs';

const source = (path: string) => readFile(new URL(path, import.meta.url), 'utf8');

describe('growth link graph', () => {
  it('keeps sign guides linked to horoscope periods and the profile capture', async () => {
    const [guide, horoscopeBand, profileHook, profilePage] = await Promise.all([
      source('../pages/[sign]/index.astro'),
      source('../components/GuideHoroscopeBand.astro'),
      source('../components/GuideProfileHook.astro'),
      source('../pages/profile/index.astro'),
    ]);

    expect(guide).toContain('<GuideHoroscopeBand signName={sign.name} slug={sign.slug} />');
    expect(guide).toContain('<GuideProfileHook signName={sign.name} slug={sign.slug} />');
    expect(horoscopeBand).toContain('href={`/horoscopes/${slug}/`}');
    expect(horoscopeBand).toContain('href={`/horoscopes/${slug}/weekly/`}');
    expect(horoscopeBand).toContain('href={`/horoscopes/${slug}/monthly/`}');
    expect(profileHook).toContain('href={`/profile/?sun=${slug}`}');
    expect(profilePage).toContain('<ProfileSunSignCapture client:load />');
  });

  it('keeps horoscope programs linked back to their full sign guide', async () => {
    const program = await source('../components/HoroscopeProgramPage.astro');
    // The guide card may carry extra attributes (the shared entrance mark), but its link stays exact.
    expect(program).toMatch(/<a class="hz-guide" href=\{`\/\$\{sign\.slug\}\/`\}[^>]*>/);
    expect(program).toContain('Full {sign.name} guide <span class="arr">→</span>');
  });

  it('links published calendar rows while preserving their stable anchor IDs', async () => {
    const [fullMoons, eclipses] = await Promise.all([
      source('../pages/full-moon-calendar/index.astro'),
      source('../pages/eclipses/index.astro'),
    ]);

    expect(fullMoons).toContain('path: publishedEventById.get(id)?.path ?? null');
    expect(fullMoons).toContain('<tr id={f.id}');
    expect(fullMoons).toContain('{f.path ? <a href={f.path}>{fmtDay(f.at)}</a> : fmtDay(f.at)}');

    expect(eclipses).toContain('const anchorId = `${publicationId}-${e.type}`;');
    expect(eclipses).toContain('path: publishedEventById.get(publicationId)?.path ?? null');
    expect(eclipses).toContain('<tr id={e.anchorId}');
    expect(eclipses).toContain('{e.path ? <a href={e.path}>{fmtDay(e.at)}</a> : fmtDay(e.at)}');
  });

  it('keeps each translated full Moon page three clicks from the homepage after its day', async () => {
    // Once the Moon is past, the daily pages stop linking it. What is left is the homepage, the home in that language,
    // its full Moon calendar, and the row that opens the page.
    const translated = eventsPublication.pages
      .filter((page) => page.path.startsWith('/full-moon/'))
      .flatMap((page) => (publishedLocalesForPath(page.path) as HomeLocale[]).map((locale) => [locale, page.path] as const));
    expect(translated.length).toBeGreaterThan(0);
    for (const [locale, path] of translated) {
      expect(localizePath(locale, '/full-moon-calendar/'), locale).toBe(`/${locale}/full-moon-calendar/`);
      expect(HOME_COPY[locale].tools.extra.map((item) => item.path), locale).toContain('/full-moon-calendar/');
      expect(localizePath(locale, path), locale).toBe(`/${locale}${path}`);
    }

    const [home, calendar] = await Promise.all([
      source('../components/localized/LocalizedHome.astro'),
      source('../components/sky/LocalizedFullMoonCalendarPage.astro'),
    ]);
    expect(home).toContain('  ...c.tools.extra,\n].map((item) => ({ ...item, ...route(item.path) }));');
    expect(calendar).toContain('path: eventPath ? localizePath(locale, eventPath) : null');
    expect(calendar).toContain('? <a href={f.path}>{fmtDay(f.at)}</a>');
  });

  it('links chart-story and deep-read Moon placements into the library', async () => {
    const [readingPath, approach, communication] = await Promise.all([
      source('../islands/explorer/ReadingPath.tsx'),
      source('../islands/ApproachRead.tsx'),
      source('../islands/CommunicationRead.tsx'),
    ]);

    expect(readingPath).toContain('href={`/learn/placements/moon-in-${slug}/`}');
    expect(approach).toContain('href={`/learn/placements/moon-in-${slug}/`}');
    expect(communication).toContain('href={`/learn/placements/moon-in-${slug}/`}');
  });

  it('sends the Spanish hero to the localized calculator', async () => {
    // The translated homes share one component; the Spanish copy is its own record.
    const [homepage, home, copy] = await Promise.all([
      source('../pages/es/index.astro'),
      source('../components/localized/LocalizedHome.astro'),
      source('../components/localized/home-copy.ts'),
    ]);
    const spanish = copy.slice(copy.indexOf('  es: {'), copy.indexOf('  pt: {'));
    expect(homepage).toContain('<LocalizedHome locale="es"');
    expect(home).toContain("const birthChart = localizePath(locale, '/birth-chart/');");
    expect(home).toContain('<a class="btn btn--primary" href={birthChart}><span>{c.hero.cta}</span>');
    expect(spanish).toContain("cta: 'Obtén tu carta natal gratis'");
    expect(spanish).not.toContain('por ahora en inglés');
  });
});
