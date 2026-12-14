import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { signDates } from '../src/lib/signs';
import { signDateRange } from '../src/lib/sign-display';

const read = (path: string) => readFileSync(resolve(path), 'utf8');

describe('localized discovery surfaces', () => {
  it('gives localized Tools pages the shared larger H1 and second-level tool headings', () => {
    const heading = read('src/components/ToolsPageHeading.astro');
    const existingStyle = read('src/styles/base.css').match(/\.section-head h2\s*\{([^}]+)\}/u)?.[1];
    const headingStyle = heading.match(/\bh1\s*\{([^}]+)\}/u)?.[1];
    expect(heading).toContain('<h1><slot /></h1>');
    expect(headingStyle).toContain('font-size: clamp(36px, 5vw, 56px)');
    expect(headingStyle).toContain('font-family: var(--font-serif)');
    expect(headingStyle).not.toBe(existingStyle);
    for (const locale of ['es', 'pt', 'fr', 'it', 'ru']) {
      const page = read(`src/pages/${locale}/tools/index.astro`);
      expect(page.match(/<ToolsPageHeading>/gu)).toHaveLength(1);
      expect(page).toContain('<h2>{tool.title}</h2>');
      expect(page).not.toContain('<h3>');
    }
  });

  it('uses localized sign dates on both daily horoscope surfaces', () => {
    // The es and pt routes are thin; the shared localized components render them.
    const surfaces = [
      { route: 'index.astro', component: 'src/components/localized/LocalizedHoroscopeHub.astro', tag: '<LocalizedHoroscopeHub ' },
      { route: '[sign]/index.astro', component: 'src/components/localized/LocalizedHoroscope.astro', tag: '<LocalizedHoroscope ' },
    ];
    for (const { route, component, tag } of surfaces) {
      for (const locale of ['es', 'pt'] as const) {
        const page = read(`src/pages/${locale}/horoscopes/${route}`);
        expect(page).toContain(`${tag}locale="${locale}"`);
      }
      const source = read(component);
      expect(source).toContain('{signDateRange(sign, locale)}');
      expect(source).not.toContain('{sign.dates}');
    }
    expect(signDates('aries', 'es')).toBe('21 mar – 19 abr');
    expect(signDates('capricorn', 'es')).toBe('22 dic – 19 ene');
    expect(signDates('sagittarius', 'pt')).toBe('22 nov – 21 dez');
    expect(signDates('aquarius', 'pt')).toBe('20 jan – 18 fev');
    expect(signDateRange('aries', 'es')).toBe('del 21 mar al 19 abr');
    expect(signDateRange('capricorn', 'es')).toBe('del 22 dic al 19 ene');
    expect(signDateRange('sagittarius', 'pt')).toBe('de 22 nov a 21 dez');
    expect(signDateRange('aquarius', 'pt')).toBe('de 20 jan a 18 fev');
  });

  it('labels the localized Today card for its sign edition, not saved-chart personalization', () => {
    for (const locale of ['es', 'pt', 'fr', 'it']) {
      const page = read(`src/pages/${locale}/tools/index.astro`);
      const today = page.split('\n').find((line) => line.includes("href: '/today/'"));
      expect(today).toBeTruthy();
      expect(today).not.toContain('englishOnly: true');
      expect(today).not.toMatch(/ingl[eéê]s|anglais/u);
      expect(today).toMatch(/doce signos solares|doze signos solares|douze signes solaires|dodici segni solari/u);
    }
  });

  it('lists the horoscopes hub among the Tools page’s tools, as the English Tools page does, in the navigation’s words', () => {
    // The English hub lists Horoscopes in "The sky now", after Moon phase (src/lib/nav-tools.ts). Each translated page
    // lists it after its Moon phase card, titled with the navigation label and described with the navigation's own
    // description of the horoscopes (src/components/SiteNav.astro), linking the language's hub.
    const catalogue = read('src/lib/nav-tools.ts');
    expect(catalogue).toMatch(/href: '\/horoscopes\/',\s*hub: \{ order: 16, title: 'Horoscopes', promise: 'A reading for every sign, every morning\.', group: 'sky' \}/u);
    const nav = read('src/components/SiteNav.astro');
    for (const locale of ['es', 'pt', 'fr', 'it']) {
      const description = nav.match(new RegExp(`\\n  ${locale}: \\{ today: '[^']*', horoscope: '([^']*)'`, 'u'))?.[1];
      expect(description, locale).toBeTruthy();
      const page = read(`src/pages/${locale}/tools/index.astro`);
      const lines = page.split('\n');
      const at = lines.findIndex((line) => line.includes("href: '/horoscopes/'"));
      expect(lines[at], locale).toBe(`  { href: '/horoscopes/', title: t('${locale}', 'navHoroscopes'), promise: '${description}.' },`);
      expect(lines[at - 1], locale).toContain("href: '/moon-phase/'");
      // The list links each card through localizePath: the language's own hub, released in all four.
      expect(page).toContain(`localizePath('${locale}', tool.href)`);
    }
  });

  it('describes the daily sign hub honestly instead of promising a direct monthly reading', () => {
    // es, pt, fr and it name only the readings still English in their language, from the
    // release record (src/lib/locale-expansion/english-only-horoscopes.test.ts); Russian has
    // no daily edition yet, so its row is the whole English hub.
    const links = {
      es: { action: 'elegir signo' },
      pt: { action: 'escolher signo' },
      fr: { action: 'choisir un signe' },
      it: { action: 'scegliere un segno' },
      ru: { action: 'выбрать знак (пока по-английски)', daily: 'Сегодняшнее небо', longer: 'прогнозы на неделю и месяц' },
    };
    for (const [locale, expected] of Object.entries(links)) {
      const page = read(`src/pages/${locale}/tools/index.astro`);
      const entry = page.split('\n').find((line) => line.includes('href="/horoscopes/"'));
      expect(entry).toContain('hreflang="en"');
      if ('daily' in expected) {
        expect(entry).toContain(expected.daily);
        expect(entry).toContain(expected.longer);
      } else {
        expect(entry).toContain('{englishHoroscopes}');
      }
      expect(entry).toContain(`>${expected.action}</a>`);
      expect(entry).toContain(locale === 'ru'
        ? 'title="Материал пока доступен по-английски"'
        : 'title={englishOnly.aria}');
    }
    const hub = read('src/pages/horoscopes/index.astro');
    expect(hub).toContain('href={`/horoscopes/${sign.slug}/`}');
  });

  it('takes French and Italian forecast CTAs to the available edition with a visible language cue', () => {
    // The translated homes share one component: the hero's forecast link is
    // the locale's own edition where one exists, else English, announced.
    const home = read('src/components/localized/LocalizedHome.astro');
    expect(home).toContain('const href = localizePath(locale, path);');
    expect(home).toContain("const horoscopes = route('/horoscopes/');");
    expect(home).toContain('<a class="btn btn--ghost lhero__ghost" href={horoscopes.href} hreflang="en" title={cue.aria}><span>{c.hero.horoscope}{cue.suffix}</span></a>');
    expect(home).toMatch(/\/horoscopes\/\$\{sign\.slug\}\/`\)/u);
    expect(home).not.toMatch(/href="\/(?:fr|it)\/horoscopes\//u);
    for (const locale of ['fr', 'it']) {
      expect(read(`src/pages/${locale}/index.astro`)).toContain(`<LocalizedHome locale="${locale}"`);
    }
  });

  it('keeps the tour’s monthly forecast destination and English cue consistent', () => {
    const tour = read('src/islands/explorer/tour/ChartTour.tsx');
    expect(tour).toContain('`/horoscopes/${sunSign.slug}/monthly/`');
    expect(tour).toContain("hreflang={englishOnly ? 'en' : undefined}");
    expect(tour).toContain("{englishOnly && <small>{tourText(locale, 'quickHoroscopeEnglishNote')}</small>}");
  });
});
