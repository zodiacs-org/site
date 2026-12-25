import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  ART_CARDS,
  ART_CARD_DIR,
  ART_CARD_DISC,
  CHART_TWINS_ART_CARD,
  CHART_TWINS_ART_CARD_ALT,
  CHART_TWINS_ART_CARD_ART,
  CHART_TWINS_ART_CARD_COPY,
  CHART_TWINS_ART_CARD_DISCS,
  CHART_TWINS_ART_CARD_LOCALES,
  REPLACED_CHART_TWINS_ART_CARDS,
  chartTwinsArtCard,
  chartTwinsArtCardCopy,
  HOME_ART_CARD,
  HOME_ART_CARD_ALT,
  HOME_ART_CARD_COPY,
  HOME_ART_CARD_CROP,
  HOME_ART_CARD_DIM,
  HOME_ART_CARD_DIM_FALLOFF,
  HOME_ART_CARD_DIMMED,
  HOME_ART_CARD_DISCS,
  HOME_ART_CARD_FADE,
  HOME_ART_CARD_POSTER,
  HOME_ART_CARD_SCRIM,
  HOME_ART_CARD_TEXT_SHADE,
  LOCALIZED_HOME_ART_CARD_STAMP,
  REPLACED_HOME_ART_CARDS,
  REPLACED_LOCALIZED_HOME_ART_CARDS,
  SIGN_ART_CARD_ART,
  SIGN_ART_CARD_SHADE,
  THESIS_ART_CARD,
  THESIS_ART_CARD_ALT,
  THESIS_ART_CARD_ART,
  THESIS_ART_CARD_COPY,
  THESIS_ART_CARD_DISCS,
  horoscopeArtCard,
  horoscopeArtCardCopy,
  signArtCard,
  signArtCardCopy,
} from './og-art-cards.mjs';
import {
  ART_CARD_LOCALES,
  HOROSCOPE_ART_CARD_LOCALES,
  LOCALIZED_ART_CARDS,
  LOCALIZED_ART_CARDS_MAX_TOTAL_BYTES,
  homeArtCard,
  localizedHomeArtCardCopy,
  localizedHoroscopeArtCard,
  localizedHoroscopeArtCardCopy,
  localizedSignArtCardCopy,
  REPLACED_LOCALIZED_SIGN_PAINTING_ART_CARDS,
  REPLACED_PAIR_ART_CARDS,
  REPLACED_SIGN_PAINTING_ART_CARDS,
  SIGN_PAINTING_ART_CARD_DIR,
  SIGN_PAINTING_ART_CARDS,
  SIGN_PAINTING_ART_CARDS_MAX_TOTAL_BYTES,
  SIGN_PAINTING_CARD_STAMP,
  SIGN_PAINTING_REDRAWN,
} from './og-art-cards.mjs';
import { ART_CARD_COPY_LOCALES, CHART_TWINS_COPY_LOCALES, captionLead, renderLocalizedArtCardCopyModule } from './og-art-cards-copy';
import { additionText } from '../strings/additions';
import { ruOgImageForPath } from '../strings/seo.ru.mjs';
import { HOME_COPY } from '../components/localized/home-copy';
import { LOCALIZED_HOROSCOPE_COPY } from '../components/localized/horoscope-copy';
import { spanishGuideFor } from '../data/es-guides';
import { frenchGuideFor } from '../data/fr-guides';
import { italianGuideFor } from '../data/it-guides';
import { portugueseGuideFor } from '../data/pt-guides';
import { signDateRange as localSignDateRange } from './sign-display';
import { signName } from './signs';
import { HOROSCOPE_OG_SURFACES } from '../strings/seo.en.mjs';
import { guideFacts, signOrdinal } from './guide-facts';
import { signTagline } from './sign-display';
import { SIGNS } from './signs';
import { loadFilmScript } from '../../scripts/build-thesis-film.mjs';
import {
  ART_CARDS_MAX_TOTAL_BYTES,
  ART_CARD_MAX_BYTES,
  ART_PAGE_CARD_KEYS,
  ART_PAGE_CARD_PLUGIN_LOGO,
  ART_PAGE_CARD_QUALITY,
  ART_PAGE_CARDS,
  ART_PAGE_PAINTINGS,
  BIRTHDAY_ART_CARD_DIR,
  BIRTHDAY_ART_CARDS,
  BIRTHDAY_ART_CARDS_MAX_TOTAL_BYTES,
  BIRTHDAY_CUSP_DATES,
  CHINESE_ZODIAC_ART_CARD_ANIMALS,
  CHINESE_ZODIAC_ART_CARD_DIR,
  CHINESE_ZODIAC_ART_CARD_KICKER,
  CHINESE_ZODIAC_ART_CARDS,
  CHINESE_ZODIAC_ART_CARDS_MAX_TOTAL_BYTES,
  PAIR_ART_CARD_DIR,
  PAIR_ART_CARDS,
  PAIR_ART_CARDS_MAX_TOTAL_BYTES,
  PAIR_SLUGS,
  SIGN_PAINTING_PAIR_ART_CARD_DIR,
  VESPRO_PAIR_ART_CARDS,
  SIGN_PAINTING_PAIR_ART_CARDS_MAX_TOTAL_BYTES,
  REDRAWN_ART_CARD_STAMP,
  RESTAMPED_ART_PAGE_CARDS,
  REDRAWN_ART_PAGE_CARD_KEYS,
  REPLACED_ART_PAGE_CARDS,
  REPLACED_BIRTHDAY_ART_CARDS,
  BIRTHDAY_ART_CARD_ART,
  artPageCard,
  artPageCardAlt,
  artPageCardSpec,
  birthdayArtCard,
  birthdayArtCardCopy,
  chineseZodiacArtCard,
  chineseZodiacArtCardCopy,
  pairArtCard,
  pairArtCardCopy,
  pairArtLeftToRight,
} from './og-art-cards.mjs';
import { OG_EN, ogImageForPath } from '../strings/seo.en.mjs';
import { CHINESE_ZODIAC_ANIMALS, CHINESE_ZODIAC_COPY, chineseZodiacText } from '../data/chinese-zodiac';
import { RETURN_EN } from './return-visits/copy';
import birthdays from '../data/birthdays.json';
import { ALMANAC_WORDS } from './yearbook/copy';
import { MIDNIGHT } from './yearbook/cover-layout';
import { OG_YEARBOOK_LOCALES } from '../strings/og-yearbook.mjs';
import { ALMANAC_PATH, MONTH_SEASON_SIGNS } from './yearbook/edition';

const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');
const DASHES = /[‒-―−]/u;
/** A single page card's date in its name: a later redraw's, the 2026-11-28 redraw's, or none. */
const pageCardStamp = (key: string) =>
  (RESTAMPED_ART_PAGE_CARDS as Readonly<Record<string, string>>)[key] ?? (REDRAWN_ART_PAGE_CARD_KEYS.includes(key) ? '20261128' : '');

describe('the art share cards (owner-chosen 2026-10-19)', () => {
  it('prints on each sign card what its guide prints at the top of the page', () => {
    SIGNS.forEach((sign, index) => {
      const copy = signArtCardCopy(sign.slug);
      expect(copy.kicker, sign.slug).toBe(`The ${signOrdinal(index)} sign of the zodiac`);
      expect(copy.name, sign.slug).toBe(sign.name);
      expect(copy.line, sign.slug).toBe(signTagline(sign));
      const { longRange } = guideFacts(sign, { name: 'star', note: 'note' });
      expect(copy.sub, sign.slug).toBe(`The Sun sign for birthdays from ${longRange}.`);
      for (const words of Object.values(copy)) expect(words, sign.slug).not.toMatch(DASHES);
    });
    expect(() => signArtCardCopy('ophiuchus')).toThrow(/unknown sign/u);
  });

  it('carries each horoscope card\'s kicker and line, with the sign card\'s name and birthday sentence', () => {
    expect(HOROSCOPE_OG_SURFACES.map((surface) => surface.key)).toEqual(['today', 'tomorrow', 'weekly', 'monthly', 'love', 'career', 'year']);
    SIGNS.forEach((sign) => {
      // The year's card names the sign's biggest moment instead (year-moment-2027.test.ts).
      for (const surface of HOROSCOPE_OG_SURFACES.filter(({ key }) => key !== 'year')) {
        const copy = horoscopeArtCardCopy(sign.slug, surface.key);
        const signCopy = signArtCardCopy(sign.slug);
        expect(copy).toEqual({ kicker: surface.kicker, name: sign.name, line: surface.subtitle, sub: signCopy.sub });
        for (const words of Object.values(copy)) expect(words, `${sign.slug} ${surface.key}`).not.toMatch(DASHES);
      }
    });
    expect(() => horoscopeArtCardCopy('aries', 'decade')).toThrow(/unknown horoscope/u);
  });

  it('takes the homepage headline from the hero, and cuts the poster inside its frame', () => {
    const home = read('src/pages/index.astro');
    expect(home).toContain(`<h1 class="hero__title">${HOME_ART_CARD_COPY.title}</h1>`);
    expect(home).toContain(`<p class="hero__sub">${HOME_ART_CARD_COPY.subtitle} `);
    for (const words of [HOME_ART_CARD_COPY.title, HOME_ART_CARD_COPY.subtitle, HOME_ART_CARD_ALT]) {
      expect(words).not.toMatch(DASHES);
    }
    const { x, y, width, height } = HOME_ART_CARD_CROP;
    expect(width / height).toBeCloseTo(1200 / 630, 6);
    // The poster's whole width at three quarters, nudged right: the picture fills the card's top,
    // right and bottom edges, the Sun medallion whole at the top, and its left edge fades in from
    // the void rather than ending in a line.
    expect(HOME_ART_CARD_CROP).toEqual({ x: -72, y: 0, width: 1600, height: 840 });
    expect(y).toBeGreaterThanOrEqual(0);
    expect(x + width).toBeLessThanOrEqual(1600);
    expect(y + height).toBeLessThanOrEqual(900);
    expect(HOME_ART_CARD_FADE).toBeGreaterThan(0);
    const generator = read('scripts/build-og-void.mjs');
    expect(generator).toContain('linear-gradient(90deg, transparent ${left}px, #000 ${left + HOME_ART_CARD_FADE}px)');
    // Every disc from Cancer to Scorpio is on the card, whole.
    const scale = 1200 / width;
    for (const sign of ['cancer', 'leo', 'virgo', 'libra', 'scorpio']) {
      const [px, py, pr] = HOME_ART_CARD_DISCS[sign as keyof typeof HOME_ART_CARD_DISCS];
      expect((px - pr - x) * scale, sign).toBeGreaterThanOrEqual(0);
      expect((px + pr - x) * scale, sign).toBeLessThanOrEqual(1200);
      expect((py - pr - y) * scale, sign).toBeGreaterThanOrEqual(0);
    }
    // The discs that come near each card's words are dimmed where they sit, under a round shade
    // that eases out past their rim; Leo to Scorpio stay clear of the words and keep their light.
    expect(Object.keys(HOME_ART_CARD_DIMMED).sort()).toEqual(['en', ...ART_CARD_LOCALES].sort());
    for (const [locale, signs] of Object.entries(HOME_ART_CARD_DIMMED)) {
      for (const sign of signs) expect(Object.keys(HOME_ART_CARD_DISCS), `${locale} ${sign}`).toContain(sign);
      for (const sign of ['leo', 'virgo', 'libra', 'scorpio']) expect(signs, locale).not.toContain(sign);
      expect(signs, locale).toContain('gemini');
    }
    expect(HOME_ART_CARD_DIM).toBeGreaterThanOrEqual(0.75);
    expect(HOME_ART_CARD_DIM).toBeLessThan(1);
    expect(HOME_ART_CARD_DIM_FALLOFF[0]).toEqual([1, 1]);
    expect(HOME_ART_CARD_DIM_FALLOFF.at(-1)?.[1]).toBe(0);
    expect(generator).toContain('HOME_ART_CARD_DIMMED[locale].map((sign) => {');
    expect(generator).toContain('{ localized: true, locale })');
    // The words' column is shaded further under the hero's scrim, easing out before the discs.
    expect(generator).toContain("[...HOME_ART_CARD_SCRIM, HOME_ART_CARD_TEXT_SHADE].join(', ')");
    expect(HOME_ART_CARD_TEXT_SHADE).toMatch(/^linear-gradient\(90deg, /u);
    // All five homepage cards are cut from the poster the homepage shows.
    expect(HOME_ART_CARD_POSTER).toBe('public/assets/hero/zodiacs-hero-poster-v6.jpg');
    expect(home).toContain(HOME_ART_CARD_POSTER.replace(/^public/u, '').replace(/\.jpg$/u, '.avif'));
  });

  it('lays the art and its shade the way the two heroes do', () => {
    const home = read('src/pages/index.astro');
    for (const layer of HOME_ART_CARD_SCRIM) expect(home).toContain(layer);
    const guide = read('src/components/SignGuideHero.astro');
    expect(guide).toContain(`width: ${SIGN_ART_CARD_ART.width};`);
    expect(guide).toContain(`object-position: ${SIGN_ART_CARD_ART.position};`);
    expect(guide).toContain(`filter: ${SIGN_ART_CARD_ART.filter};`);
    expect(guide).toContain(`mask-image: ${SIGN_ART_CARD_ART.mask};`);
    for (const layer of SIGN_ART_CARD_SHADE) expect(guide).toContain(layer);
  });

  it('names its JPEGs in a folder of their own, the homepage card dated for its immutable cache', () => {
    expect(ART_CARD_DIR).toBe('/assets/og/v8');
    expect(HOME_ART_CARD).toBe('/assets/og/v8/home-20261210.jpg');
    // The 2026-10-19 card, with the earlier headline, and the 2026-12-07 card, on
    // the earlier poster, stay published for links already shared.
    expect(REPLACED_HOME_ART_CARDS).toEqual(['/assets/og/v8/home-20261019.jpg', '/assets/og/v8/home-20261207.jpg', '/assets/og/v8/home-20261214.jpg']);
    for (const card of REPLACED_HOME_ART_CARDS) {
      expect(readFileSync(new URL(`../../public${card}`, import.meta.url)).length, card).toBeGreaterThan(0);
      expect(ART_CARDS).not.toContain(card);
    }
    // The sign guide and horoscope cards are drawn on the 2026-12-09 sign paintings, in v10.
    expect(signArtCard('aries')).toBe('/assets/og/v10/sign/aries.jpg');
    expect(() => signArtCard('ophiuchus')).toThrow(/unknown sign/u);
    expect(horoscopeArtCard('aries', 'today')).toBe('/assets/og/v10/horoscope/aries.jpg');
    expect(horoscopeArtCard('sagittarius', 'love')).toBe('/assets/og/v10/horoscope/sagittarius-love.jpg');
    // The 2027 cards were drawn again on 2026-12-23, each naming its sign's biggest moment, in a folder of their own.
    expect(horoscopeArtCard('sagittarius', 'year')).toBe('/assets/og/v12/horoscope/sagittarius-2027.jpg');
    expect(() => horoscopeArtCard('ophiuchus', 'today')).toThrow(/unknown sign/u);
    expect(ART_CARDS).toEqual([
      HOME_ART_CARD,
      '/assets/og/v8/tool/chart-twins-20261203.jpg',
      '/assets/og/v8/thesis.jpg',
      ...ART_PAGE_CARD_KEYS.map((key) => `/assets/og/v8/tool/${key}${pageCardStamp(key) ? `-${pageCardStamp(key)}` : ''}.jpg`),
    ]);
    expect(ART_CARDS).toHaveLength(3 + 30);
    // The sign's disc is drawn large, from the 400px tier of the canonical icons (owner's call, 2026-10-19).
    expect(ART_CARD_DISC).toBeGreaterThanOrEqual(128);
    expect(read('scripts/build-og-void.mjs')).toContain('public/assets/zodiac-icons/400/${s.slug}.webp');
    const config = JSON.parse(read('vercel.json')) as { headers: { source: string; headers: { key: string; value: string }[] }[] };
    for (const card of [HOME_ART_CARD, ...REPLACED_HOME_ART_CARDS, ...ART_CARD_LOCALES.map((locale) => homeArtCard(locale))]) {
      const rule = config.headers.find((entry) => entry.source === card);
      expect(rule?.headers.find((header) => header.key === 'Cache-Control')?.value, card).toBe('public, max-age=31536000, immutable');
    }
    expect(read('scripts/build-og-void.mjs')).toContain("process.argv.includes('--only-home-art-card')");
  });

  it('is what the homepage, the fallback and every page with a sign or horoscope card link', () => {
    expect(read('src/pages/index.astro')).toContain('image={HOME_ART_CARD}');
    expect(read('src/components/SEO.astro')).toContain(': explicitImage ?? catalogImage ?? (ART_CARD_LOCALES.includes(locale) ? homeArtCard(locale) : HOME_ART_CARD);');
    for (const page of [
      'src/pages/[sign]/index.astro',
      'src/pages/es/[sign]/index.astro',
      'src/pages/fr/[sign]/index.astro',
      'src/pages/it/[sign]/index.astro',
      'src/pages/pt/[sign]/index.astro',
      'src/pages/birthday/[slug].astro',
      'src/components/programmatic/LocalizedBirthdayPage.astro',
    ]) {
      const source = read(page);
      expect(source, page).toContain('signArtCard(');
      expect(source, page).not.toContain('/assets/og/v2/sign/');
    }
    const horoscopes = read('src/components/HoroscopeProgramPage.astro');
    // The 2026 yearly pages have no card of their own and share the sign guide's.
    expect(horoscopes).toContain("const ogImage = surface === 'year2026' ? signArtCard(sign.slug) : horoscopeArtCard(sign.slug, surface);");
    expect(horoscopes).not.toContain('/assets/og/v2/horoscope/');
  });
});

describe('the chart twins art card (owner-chosen 2026-11-26, redrawn on two chart wheels 2026-12-03)', () => {
  it('draws two chart wheels of the same size, unfiltered, with the Sun in Leo\'s hue and the Moon in Cancer\'s', () => {
    expect(CHART_TWINS_ART_CARD).toBe('/assets/og/v8/tool/chart-twins-20261203.jpg');
    expect(CHART_TWINS_ART_CARD_ART.src).toBe('public/assets/art/chart-twins-wheels-1200.webp');
    expect(readFileSync(new URL(`../../${CHART_TWINS_ART_CARD_ART.src}`, import.meta.url)).length).toBeGreaterThan(0);
    expect(CHART_TWINS_ART_CARD_ART.filter).toBe('none');
    const wheels = read('scripts/build-wheel-art.ts');
    expect(wheels).toContain("output: 'public/assets/art/chart-twins-wheels-1200.webp'");
    expect(CHART_TWINS_ART_CARD_ART.width / CHART_TWINS_ART_CARD_ART.height).toBeCloseTo(1200 / 800, 6);
    expect(CHART_TWINS_ART_CARD_DISCS.sun).toBe(SIGNS.find((sign) => sign.slug === 'leo')?.hue);
    expect(CHART_TWINS_ART_CARD_DISCS.moon).toBe(SIGNS.find((sign) => sign.slug === 'cancer')?.hue);
  });

  it('carries the approved words, with no dashes and without "verified"', () => {
    expect(CHART_TWINS_ART_CARD_COPY).toEqual({
      kicker: 'Matched by Sun and Moon',
      title: 'Your chart twins',
      line: 'Public figures who share your Sun and Moon signs.',
    });
    for (const words of [...Object.values(CHART_TWINS_ART_CARD_COPY), CHART_TWINS_ART_CARD_ALT]) {
      expect(words).not.toMatch(DASHES);
      expect(words).not.toMatch(/verified/iu);
    }
  });

  it('is what every chart twins page links, the Russian one through its catalogue, with the v2 cards kept', () => {
    const page = read('src/components/sharing/SharingToolPage.astro');
    expect(page).toContain("const cardImage = kind === 'twins' ? chartTwinsArtCard(locale) : (");
    expect(page).toContain("const cardAlt = kind === 'twins' ? chartTwinsArtCardCopy(locale).alt : kind === 'group' && locale === 'en' ? artPageCardAlt('group-charts') : kind === 'invite' && locale === 'en' ? artPageCardAlt('compatibility') : s(locale, titleKey);");
    expect(page).toContain("image={locale === 'ru' ? ruOgImageForPath(route) ?? '/assets/og/v2/ru/share.png' : cardImage}");
    expect(ruOgImageForPath('/ru/chart-twins/')).toBe(chartTwinsArtCard('ru'));
    expect(chartTwinsArtCard()).toBe(CHART_TWINS_ART_CARD);
    expect(chartTwinsArtCardCopy()).toEqual({ ...CHART_TWINS_ART_CARD_COPY, alt: CHART_TWINS_ART_CARD_ALT });
    // The v2 cards and the cameo cards of 2026-11-26 stay published for links already shared.
    expect([...REPLACED_CHART_TWINS_ART_CARDS]).toEqual([
      '/assets/og/v8/tool/chart-twins.jpg',
      ...['es', 'fr', 'it', 'pt', 'ru'].map((locale) => `/assets/og/v8/${locale}/tool/chart-twins.jpg`),
    ]);
    for (const kept of ['public/assets/og/v2/tool/chart-twins.png', 'public/assets/og/v2/ru/tool/chart-twins.png', ...REPLACED_CHART_TWINS_ART_CARDS.map((card) => `public${card}`)]) {
      expect(readFileSync(new URL(`../../${kept}`, import.meta.url)).length, kept).toBeGreaterThan(0);
    }
    const generator = read('scripts/build-og-void.mjs');
    expect(generator).toContain("process.argv.includes('--only-chart-twins-card')");
    expect(generator).toContain("process.argv.includes('--only-localized-chart-twins-cards')");
  });
});

describe('the thesis art card (owner-chosen 2026-11-27)', () => {
  it('draws the page\'s own painting with the twelve canonical sign discs in a row', () => {
    expect(THESIS_ART_CARD).toBe('/assets/og/v8/thesis.jpg');
    expect(THESIS_ART_CARD_ART.src).toBe('public/assets/art/zodiac-clock-1280.jpg');
    expect(read('public/thesis/index.html')).toContain('/assets/art/zodiac-clock-');
    expect(readFileSync(new URL(`../../${THESIS_ART_CARD_ART.src}`, import.meta.url)).length).toBeGreaterThan(0);
    expect(THESIS_ART_CARD_ART.width / THESIS_ART_CARD_ART.height).toBeCloseTo(1280 / 720, 2);
    // One row of twelve discs, as wide as the kicker and short of the clock.
    const { size, gap } = THESIS_ART_CARD_DISCS;
    expect(size).toBeGreaterThanOrEqual(30);
    expect(size).toBeLessThanOrEqual(36);
    expect(88 + 12 * size + 11 * gap).toBeLessThanOrEqual(THESIS_ART_CARD_ART.left + 80);
    const generator = read('scripts/build-og-void.mjs');
    expect(generator).toContain("process.argv.includes('--only-thesis-art-card')");
    expect(generator).toContain('const discs = SIGNS.map((s) => `<img src="${DISCS[s.slug]}"');
    expect(generator).toContain('[THESIS_ART_CARD, artThesisCard()]');
  });

  it('prints the thesis film\'s first two sentences word for word', async () => {
    const script = await loadFilmScript();
    const [opening] = script.scenes;
    expect(opening.lines).toEqual([THESIS_ART_CARD_COPY.kicker]);
    expect(opening.then).toEqual([THESIS_ART_CARD_COPY.line]);
    expect(THESIS_ART_CARD_COPY.title).toBe('Why Zodiacs Matter');
    for (const words of [...Object.values(THESIS_ART_CARD_COPY), THESIS_ART_CARD_ALT]) {
      expect(words).not.toMatch(DASHES);
      expect(words).not.toMatch(/N\u00ba|\bNo\. ?\d/u);
    }
  });

  it('is what the thesis page shares, with the one alt text in both places', () => {
    const page = read('public/thesis/index.html');
    const url = `https://zodiacs.org${THESIS_ART_CARD}`;
    expect(page).toContain(`<meta property="og:image" content="${url}" />`);
    expect(page).toContain('<meta property="og:image:type" content="image/jpeg" />');
    expect(page).toContain(`<meta name="twitter:image" content="${url}" />`);
    expect(page).toContain(`"image": "${url}",`);
    expect(page).toContain(`<meta property="og:image:alt" content="${THESIS_ART_CARD_ALT}" />`);
    expect(page).toContain(`<meta name="twitter:image:alt" content="${THESIS_ART_CARD_ALT}" />`);
    // The v2 card stays published for links already shared.
    expect(readFileSync(new URL('../../public/assets/og/v2/thesis.png', import.meta.url)).subarray(1, 4).toString('ascii')).toBe('PNG');
  });
});

describe('the chart twins art card in Spanish, French, Italian, Portuguese and Russian (2026-11-26)', () => {
  const verified = /verif|vérifi|провер/iu;

  it('keeps each card in its locale\'s folder, the Russian one beside the other art cards', () => {
    expect([...CHART_TWINS_ART_CARD_LOCALES]).toEqual([...CHART_TWINS_COPY_LOCALES]);
    expect([...CHART_TWINS_ART_CARD_LOCALES]).toEqual(['es', 'fr', 'it', 'pt', 'ru']);
    for (const locale of CHART_TWINS_ART_CARD_LOCALES) {
      expect(chartTwinsArtCard(locale)).toBe(`${ART_CARD_DIR}/${locale}/tool/chart-twins-20261203.jpg`);
      expect(LOCALIZED_ART_CARDS).toContain(chartTwinsArtCard(locale));
    }
    expect(() => chartTwinsArtCard('ar')).toThrow(/no chart twins card/u);
  });

  it('takes the four art card locales\' words from their chart twins card copy, without the word for "verified"', () => {
    for (const locale of ['es', 'fr', 'it', 'pt'] as const) {
      const copy = chartTwinsArtCardCopy(locale);
      expect(copy.title, locale).toBe(additionText(locale, 'og.tools.chart-twins.title'));
      const sub = additionText(locale, 'og.tools.chart-twins.sub');
      expect(sub, locale).toMatch(verified);
      expect(copy.line, locale).toBe(sub.replace(/ (?:verificados|vérifiés|verificati)\.$/u, '.'));
    }
  });

  it('carries the reviewed words in each language, with no dashes and no word for "verified"', () => {
    const words = Object.fromEntries(CHART_TWINS_ART_CARD_LOCALES.map((locale) => {
      const { kicker, title, line } = chartTwinsArtCardCopy(locale);
      return [locale, { kicker, title, line }];
    }));
    expect(words).toEqual({
      es: { kicker: 'Coinciden Sol y Luna', title: 'Tus gemelos astrales', line: 'Figuras públicas que comparten tus signos solar y lunar.' },
      fr: { kicker: 'Soleil et Lune en commun', title: 'Tes jumeaux astrologiques', line: 'Des personnalités publiques qui partagent tes signes solaire et lunaire.' },
      it: { kicker: 'Sole e Luna in comune', title: 'I tuoi gemelli astrologici', line: 'Personaggi pubblici che condividono i tuoi segni solare e lunare.' },
      pt: { kicker: 'Sol e Lua em comum', title: 'Seus gêmeos astrais', line: 'Figuras públicas que compartilham seus signos solar e lunar.' },
      ru: { kicker: 'Совпадение по Солнцу и Луне', title: 'Звёздные близнецы', line: 'Известные люди с вашими знаками Солнца и Луны.' },
    });
    for (const locale of CHART_TWINS_ART_CARD_LOCALES) {
      const copy = chartTwinsArtCardCopy(locale);
      // The alt text names the headline and the line, in the page's language, then the painting.
      expect(copy.alt.startsWith(copy.title), locale).toBe(true);
      expect(copy.alt, locale).toMatch(/\.$/u);
      for (const value of Object.values(copy)) {
        expect(value, locale).not.toMatch(DASHES);
        expect(value, locale).not.toMatch(verified);
      }
    }
    expect(chartTwinsArtCardCopy('ru').alt).toMatch(/^[\p{Script=Cyrillic}\s.,:]+$/u);
  });
});

describe('the Spanish, French, Italian and Portuguese art cards', () => {
  const guides = { es: spanishGuideFor, fr: frenchGuideFor, it: italianGuideFor, pt: portugueseGuideFor } as const;
  const upper = (value: string, locale: string) => value.replace(/^\p{L}/u, (letter) => letter.toLocaleUpperCase(locale));

  it('carries the words og-art-cards-copy.ts reads from the pages (regenerate with build-og-art-card-copy.ts)', () => {
    expect(read('src/lib/og-art-cards.locales.mjs')).toBe(renderLocalizedArtCardCopyModule());
  });

  it('prints on each card what its localized page prints at the top', () => {
    expect([...ART_CARD_LOCALES]).toEqual([...ART_CARD_COPY_LOCALES]);
    for (const locale of ART_CARD_COPY_LOCALES) {
      const hero = HOME_COPY[locale].hero;
      const home = localizedHomeArtCardCopy(locale);
      expect(home.title, locale).toBe(hero.title);
      expect(home.subtitle, locale).toBe(captionLead(hero.sub));
      expect(hero.sub.startsWith(home.subtitle.replace(/\.$/u, '')), locale).toBe(true);
      for (const sign of SIGNS) {
        const copy = localizedSignArtCardCopy(sign.slug, locale);
        const intro = guides[locale](sign).intro[0];
        expect(copy.name, `${locale} ${sign.slug}`).toBe(signName(sign, locale));
        // The first sentence of the hero's line, word for word.
        expect(intro.startsWith(copy.line), `${locale} ${sign.slug}`).toBe(true);
        expect(copy.line, `${locale} ${sign.slug}`).toMatch(/[.!?]$/u);
        expect(copy.sub, `${locale} ${sign.slug}`).toBe(upper(localSignDateRange(sign, locale), locale));
        for (const words of Object.values(copy)) expect(words, `${locale} ${sign.slug}`).not.toMatch(DASHES);
      }
    }
    expect([...HOROSCOPE_ART_CARD_LOCALES]).toEqual(['es', 'pt']);
    for (const locale of HOROSCOPE_ART_CARD_LOCALES as readonly ('es' | 'pt')[]) {
      const page = LOCALIZED_HOROSCOPE_COPY[locale];
      for (const sign of SIGNS) {
        const copy = localizedHoroscopeArtCardCopy(sign.slug, locale);
        expect(copy.kicker).toBe(page.crumbs);
        expect(copy.name).toBe(page.h1(signName(sign, locale)));
        expect(copy.sub).toBe(upper(localSignDateRange(sign, locale), locale));
      }
    }
    expect(() => localizedHoroscopeArtCard('aries', 'fr')).toThrow(/no horoscope cards/u);
    expect(() => homeArtCard('ru')).toThrow(/no art cards/u);
  });

  it("keeps each locale's cards in its own folder, under their own ceiling", () => {
    // Each locale's homepage, sign guides and chart twins card, and the Russian chart twins card; the Spanish and Portuguese horoscopes are in v10.
    expect(LOCALIZED_ART_CARDS).toHaveLength(4 * (1 + 12 + 1) + 1);
    expect(new Set(LOCALIZED_ART_CARDS).size).toBe(LOCALIZED_ART_CARDS.length);
    expect(homeArtCard('en')).toBe(HOME_ART_CARD);
    // The homepage cards on the v6 poster under dated names; those on the earlier poster stay published, counted here.
    expect(LOCALIZED_HOME_ART_CARD_STAMP).toBe('20261210');
    expect(homeArtCard('es')).toBe(`${ART_CARD_DIR}/es/home-20261210.jpg`);
    expect(REPLACED_LOCALIZED_HOME_ART_CARDS).toEqual(ART_CARD_LOCALES.flatMap((locale) => [`${ART_CARD_DIR}/${locale}/home.jpg`, `${ART_CARD_DIR}/${locale}/home-20261214.jpg`]));
    for (const path of REPLACED_LOCALIZED_HOME_ART_CARDS) {
      expect(LOCALIZED_ART_CARDS, path).not.toContain(path);
      expect(readFileSync(new URL(`../../public${path}`, import.meta.url)).subarray(0, 2).toString('hex'), path).toBe('ffd8');
    }
    expect(read('scripts/build-og-void.mjs')).toContain('...REPLACED_LOCALIZED_HOME_ART_CARDS,');
    expect(read('scripts/verify-og-cards.mjs')).toContain('...REPLACED_LOCALIZED_HOME_ART_CARDS,');
    expect(signArtCard('aries', 'fr')).toBe(`${ART_CARD_DIR}/fr/sign/aries-20261214.jpg`);
    expect(localizedHoroscopeArtCard('leo', 'pt')).toBe('/assets/og/v10/pt/horoscope/leo.jpg');
    for (const path of LOCALIZED_ART_CARDS) expect(ART_CARDS, path).not.toContain(path);
    expect(LOCALIZED_ART_CARDS_MAX_TOTAL_BYTES).toBeLessThanOrEqual(12 * 1024 * 1024);
  });

  it('draws the sign and horoscope cards again on the 2026-12-09 paintings, beside the cards on the earlier ones', () => {
    expect(SIGN_PAINTING_CARD_STAMP).toBe('20261214');
    // Every family on the sign paintings; the pairs followed on 2026-12-10 in a layout of their own, since their mirrored layout did not suit the new paintings.
    expect(SIGN_PAINTING_REDRAWN).toEqual({ sign: true, horoscope: true, localizedSign: true, localizedHoroscope: true, pair: true });
    // The localized sign guide cards beside their earlier cards in v8, under dated names (published 2026-12-09).
    expect(ART_CARD_LOCALES.flatMap((locale) => SIGNS.map((sign) => signArtCard(sign.slug, locale)))).toEqual(
      ART_CARD_LOCALES.flatMap((locale) => SIGNS.map((sign) => `${ART_CARD_DIR}/${locale}/sign/${sign.slug}-20261214.jpg`)),
    );
    // The English sign guide and horoscope cards and the Spanish and Portuguese horoscope cards in a folder of their own (owner-approved 2026-12-09).
    expect(SIGN_PAINTING_ART_CARD_DIR).toBe('/assets/og/v10');
    expect(SIGN_PAINTING_ART_CARDS).toEqual([
      ...SIGNS.map((sign) => `/assets/og/v10/sign/${sign.slug}.jpg`),
      ...SIGNS.flatMap((sign) => HOROSCOPE_OG_SURFACES.map((surface) => `/assets/og/v10/horoscope/${sign.slug}${surface.suffix ? `-${surface.suffix}` : ''}.jpg`)),
      ...['es', 'pt'].flatMap((locale) => SIGNS.map((sign) => `/assets/og/v10/${locale}/horoscope/${sign.slug}.jpg`)),
    ]);
    expect(HOROSCOPE_ART_CARD_LOCALES).toEqual(['es', 'pt']);
    for (const path of SIGN_PAINTING_ART_CARDS) {
      expect(ART_CARDS, path).not.toContain(path);
      expect(LOCALIZED_ART_CARDS, path).not.toContain(path);
      expect(readFileSync(new URL(`../../public${path}`, import.meta.url)).subarray(0, 2).toString('hex'), path).toBe('ffd8');
    }
    // Their own ceiling: what they weighed when drawn, 10.16 MiB, rounded up to the next 2 MiB.
    expect(SIGN_PAINTING_ART_CARDS_MAX_TOTAL_BYTES).toBe(12 * 1024 * 1024);
    // The cards on the earlier paintings stay published byte for byte in v8 for links already shared, each under its folder's ceiling.
    expect(REPLACED_SIGN_PAINTING_ART_CARDS).toEqual([
      ...SIGNS.map((sign) => `${ART_CARD_DIR}/sign/${sign.slug}.jpg`),
      ...SIGNS.flatMap((sign) => HOROSCOPE_OG_SURFACES.map((surface) => `${ART_CARD_DIR}/horoscope/${sign.slug}${surface.suffix ? `-${surface.suffix}` : ''}.jpg`)),
    ]);
    expect(REPLACED_LOCALIZED_SIGN_PAINTING_ART_CARDS).toEqual(ART_CARD_LOCALES.flatMap((locale) => [
      ...SIGNS.map((sign) => `${ART_CARD_DIR}/${locale}/sign/${sign.slug}.jpg`),
      ...(['es', 'pt'].includes(locale) ? SIGNS.map((sign) => `${ART_CARD_DIR}/${locale}/horoscope/${sign.slug}.jpg`) : []),
    ]));
    for (const path of [...REPLACED_SIGN_PAINTING_ART_CARDS, ...REPLACED_LOCALIZED_SIGN_PAINTING_ART_CARDS]) {
      expect(ART_CARDS, path).not.toContain(path);
      expect(LOCALIZED_ART_CARDS, path).not.toContain(path);
      expect(readFileSync(new URL(`../../public${path}`, import.meta.url)).subarray(0, 2).toString('hex'), path).toBe('ffd8');
    }
    // The 78 pair cards on the earlier paintings stay published byte for byte in v8 (2026-12-10).
    expect(REPLACED_PAIR_ART_CARDS).toEqual(PAIR_SLUGS.map((slug) => `/assets/og/v8/pair/${slug}.jpg`));
    for (const path of REPLACED_PAIR_ART_CARDS) {
      expect(PAIR_ART_CARDS, path).not.toContain(path);
      expect(readFileSync(new URL(`../../public${path}`, import.meta.url)).subarray(0, 2).toString('hex'), path).toBe('ffd8');
    }
    expect(read('scripts/build-og-void.mjs')).toContain("process.argv.includes('--only-v10-art-cards')");
    // The season pages take the sign card in every language through signArtCard.
    expect(read('src/components/seasons/SeasonPage.astro')).toContain('image={signArtCard(slug, locale)}');
    expect(read('src/components/seasons/SeasonsHubPage.astro')).toContain('const image = current ? signArtCard(current.sign, locale) : undefined;');
  });

  it('is what the localized guides, birthdays, horoscopes and the localized fallback link', () => {
    for (const locale of ART_CARD_LOCALES) {
      const page = read(`src/pages/${locale}/[sign]/index.astro`);
      expect(page.split(`signArtCard(sign.slug, '${locale}')`).length - 1, locale).toBe(2);
    }
    expect(read('src/components/programmatic/LocalizedBirthdayPage.astro')).toContain('const ogImage = signArtCard(heroSign!.slug, locale);');
    // es and pt have horoscope cards; the held fr and it daily editions (locale expansion) use their sign guide card.
    expect(read('src/components/localized/LocalizedHoroscope.astro')).toContain("image={locale === 'es' || locale === 'pt' ? localizedHoroscopeArtCard(sign.slug, locale) : localizedSignArtCard(sign.slug, locale === 'ru' ? 'en' : locale)}");
  });
});

describe('the art page cards (owner-delegated decisions, 2026-11-27)', () => {
  // No accuracy words, no new claims, no token or market words, no dashes.
  const BANNED = /\b(?:verified|accurate|accuracy|precise|precisely|exact|exactly|token|tokens|crypto|market|markets|buy|price|invest\w*)\b/iu;
  const words = (...values: string[]) => {
    for (const value of values) {
      expect(value).not.toMatch(DASHES);
      expect(value).not.toMatch(BANNED);
    }
  };
  const tool = (key: string) => {
    const entry = OG_EN.tools.find((candidate) => candidate.key === key);
    if (!entry) throw new Error(`no OG_EN tool ${key}`);
    return entry;
  };
  const deDash = (value: string) => value.replace(' — ', ', ');

  it('draws the thirty single page cards in the English folder, each from its page\'s own painting', () => {
    expect([...ART_PAGE_CARD_KEYS]).toEqual(['birth-chart', 'today', 'rising-sign', 'big-three', 'birthday', 'tools', 'learn', 'sky-calendar', 'saturn-return', 'compatibility-invite', 'baby-zodiac', 'mercury-retrograde', 'transits', 'moon-sign', 'compatibility', 'horoscopes', 'numerology', 'moon-phase', 'full-moon-calendar', 'retrogrades', 'eclipses', 'solar-return', 'lunar-return', 'your-sky-wrapped', 'how-to-read-a-birth-chart', 'occasions', 'chart-of-the-day', 'group-charts', 'people', 'chatgpt']);
    expect([...ART_PAGE_CARDS]).toEqual(ART_PAGE_CARD_KEYS.map((key) => `${ART_CARD_DIR}/tool/${key}${pageCardStamp(key) ? `-${pageCardStamp(key)}` : ''}.jpg`));
    for (const card of ART_PAGE_CARDS) expect(ART_CARDS).toContain(card);
    for (const painting of Object.values(ART_PAGE_PAINTINGS)) expect(readFileSync(new URL(`../../${painting.src}`, import.meta.url)).length, painting.src).toBeGreaterThan(0);
    for (const key of ART_PAGE_CARD_KEYS) {
      const spec = artPageCardSpec(key);
      expect(spec.title.length, key).toBe(2);
      words(spec.kicker, ...spec.title, spec.line, spec.alt);
      expect(spec.alt.length, key).toBeGreaterThan(60);
      expect(artPageCardAlt(key)).toBe(spec.alt);
      for (const route of spec.routes) expect(route, key).toMatch(/^\/[a-z0-9/-]*\/$/u);
    }
    expect(() => artPageCard('astrologer-kit')).toThrow(/no art page card/u);
    expect(ART_CARDS_MAX_TOTAL_BYTES).toBe(12 * 1024 * 1024);
    expect(ART_CARD_MAX_BYTES).toBe(300 * 1024);
  });

  it('takes each single card\'s words from its page and its v2 card', () => {
    const page = (path: string) => read(path);
    const spec = artPageCardSpec;
    // The birth chart: the v2 card's kicker and title, the hero's lede.
    expect(spec('birth-chart').kicker).toBe(tool('birth-chart').kicker);
    expect(spec('birth-chart').title.join(' ')).toBe(tool('birth-chart').title);
    expect(page('src/pages/birth-chart/index.astro')).toContain(`<p class="bc-lede">${spec('birth-chart').line.replace(/\.$/u, '')}, and what each one means.</p>`);
    // Today: the hero's headline.
    expect(page('src/pages/today/index.astro')).toContain(`<EditionText current="${spec('today').title.join(' ')}"`);
    expect(page('src/pages/today/index.astro')).toContain('Planets, Moon Phase and Retrogrades');
    // The rising sign: the v2 card's words, the dash written as a comma.
    expect(spec('rising-sign').kicker).toBe(tool('rising-sign').kicker);
    expect(spec('rising-sign').title.join(' ')).toBe(tool('rising-sign').title);
    expect(spec('rising-sign').line).toBe(deDash(tool('rising-sign').sub));
    // The big three: the v2 title, the tools catalogue's Sun, Moon and Rising.
    expect(spec('big-three').title.join(' ')).toBe(tool('big-three').title);
    expect(read('src/lib/nav-tools.ts')).toContain(`'${spec('big-three').kicker}, as a card to share.'`);
    expect(tool('big-three').sub.startsWith(spec('big-three').line.replace(' a card to share.', ''))).toBe(true);
    // The birthday hub: the v2 kicker, the hero's headline.
    expect(spec('birthday').kicker).toBe(tool('birthday').kicker);
    expect(spec('birthday').title.join(' ')).toBe(tool('birthday').title);
    expect(page('src/pages/birthday/index.astro')).toContain(`<h1 class="display">${spec('birthday').title.join(' ')}.</h1>`);
    // The tools hub: its kicker, headline and its lede without the count, which a launch flag changes.
    const tools = page('src/pages/tools/index.astro');
    expect(tools).toContain(`<span class="kicker">${spec('tools').kicker}</span>`);
    expect(tools).toContain(`<h1 class="tools-hub__title">${spec('tools').title.join(' ')}</h1>`);
    expect(tools).toContain('{countTitle} tools, sorted by what you want to know. New here? Start with your birth chart.');
    expect(spec('tools').line).toBe('Sorted by what you want to know. New here? Start with your birth chart.');
    expect(spec('tools').line).not.toMatch(/\d|twenty/i);
    // Learn: the hero's kicker, headline and the first sentence of its lede.
    const learn = page('src/pages/learn/index.astro');
    expect(learn).toContain(`<span class="kicker">${spec('learn').kicker}</span>`);
    expect(learn).toContain(`<h1 class="display">${spec('learn').title.join(' ')}</h1>`);
    expect(learn).toContain(`<p class="klede">${spec('learn').line} `);
    // The sky calendar: the page's headline and the v2 kicker.
    expect(RETURN_EN.calendarTitle).toBe(spec('sky-calendar').title.join(' '));
    expect(spec('sky-calendar').kicker).toBe(tool('sky-calendar').kicker);
    expect(tool('sky-calendar').sub.startsWith(spec('sky-calendar').line.replace(' in your calendar.', ''))).toBe(true);
    // The Saturn return: the v2 kicker and title.
    expect(spec('saturn-return').kicker).toBe(tool('saturn-return').kicker);
    expect(spec('saturn-return').title.join(' ')).toBe(tool('saturn-return').title);
    // The invitation: the page's title and description, the v2 card's line.
    const invite = page('src/pages/c/index.astro');
    expect(invite).toContain(`title="${spec('compatibility-invite').title.join(' ')} | Zodiacs.org"`);
    expect(invite).toContain(`description="${spec('compatibility-invite').kicker}. `);
    expect(read('scripts/build-og-void.mjs')).toContain(spec('compatibility-invite').line);
    // The baby zodiac: the v2 kicker and title, the start of its line.
    expect(spec('baby-zodiac').kicker).toBe(tool('baby-zodiac').kicker);
    expect(spec('baby-zodiac').title.join(' ')).toBe(tool('baby-zodiac').title);
    expect(tool('baby-zodiac').sub.startsWith(spec('baby-zodiac').line.replace(', and the week’s possible Moons.', ''))).toBe(true);
    // Mercury retrograde: the v2 card's words, its line cut before "and the themes to watch".
    expect(spec('mercury-retrograde').kicker).toBe(tool('mercury-retrograde').kicker);
    expect(spec('mercury-retrograde').title.join(' ')).toBe(tool('mercury-retrograde').title);
    expect(tool('mercury-retrograde').sub).toBe(`${spec('mercury-retrograde').line.replace(/\.$/u, '')} and the themes to watch.`);
    // Transits: the v2 kicker and the hero's headline.
    expect(spec('transits').kicker).toBe(tool('transits').kicker);
    expect(page('src/pages/transits/index.astro')).toContain(`<h1 class="display">${spec('transits').title.join(' ')}</h1>`);
    // The moon sign: the v2 card's kicker and title, the line from the page's description.
    expect(spec('moon-sign').kicker).toBe(tool('moon-sign').kicker);
    expect(spec('moon-sign').title.join(' ')).toBe(tool('moon-sign').title);
    expect(page('src/pages/moon-sign/index.astro')).toContain(`description="Find your moon sign free, in seconds: ${spec('moon-sign').line.charAt(0).toLowerCase()}${spec('moon-sign').line.slice(1)} No signup."`);
    // The compatibility hub and the horoscopes hub: the v2 card's words, the dash written as a comma.
    for (const key of ['compatibility', 'horoscopes']) {
      expect(spec(key).kicker, key).toBe(tool(key).kicker);
      expect(spec(key).title.join(' '), key).toBe(tool(key).title);
      expect(spec(key).line, key).toBe(tool(key).sub.replace(' — ', ', '));
    }
    // Numerology (no v2 card): the hero's kicker, headline and first sentence.
    const numerology = page('src/pages/numerology/index.astro');
    expect(numerology).toContain(`<em class="kicker">${spec('numerology').kicker}</em>`);
    expect(numerology).toContain(`<h1 class="display">${spec('numerology').title.join(' ')}.</h1>`);
    expect(numerology).toContain(`${spec('numerology').line} Nothing you type leaves the browser.`);
    // Numerology is not astrology: its card's alt text says so (AGENTS.md, product rules).
    expect(spec('numerology').alt).toContain('Numerology is a separate tradition from astrology.');
    // The third round (2026-11-28): the v2 card's words, the dash written as a comma.
    for (const key of ['moon-phase', 'retrogrades', 'solar-return', 'your-sky-wrapped', 'how-to-read-a-birth-chart', 'chart-of-the-day']) {
      expect(spec(key).kicker, key).toBe(tool(key).kicker);
      expect(spec(key).title.join(' '), key).toBe(tool(key).title);
      expect(spec(key).line, key).toBe(deDash(tool(key).sub));
    }
    // The eclipse and full moon calendars: the v2 card's words without "exact" (no accuracy words on the art cards).
    for (const key of ['eclipses', 'full-moon-calendar']) {
      expect(spec(key).kicker, key).toBe(tool(key).kicker);
      expect(spec(key).title.join(' '), key).toBe(tool(key).title);
    }
    expect(tool('eclipses').sub).toBe(spec('eclipses').line.replace('with peak', 'with exact peak'));
    expect(tool('full-moon-calendar').sub).toBe(`Exact instants t${spec('full-moon-calendar').line.slice(1)}`);
    expect(page('src/pages/eclipses/index.astro')).toContain('its peak time in UTC and its Zodiac sign.');
    // Group charts: the v2 card's kicker and title, its line cut before the roles are named.
    expect(spec('group-charts').kicker).toBe(tool('group-charts').kicker);
    expect(spec('group-charts').title.join(' ')).toBe(tool('group-charts').title);
    expect(tool('group-charts').sub.startsWith(`${spec('group-charts').line.replace(/\.$/u, '')}: `)).toBe(true);
    // The lunar return (no v2 card): the hero's headline and first sentence; a free calculator, as its WebApplication offer says.
    const lunar = page('src/pages/lunar-return/index.astro');
    expect(lunar).toContain(`<h1 class="display">${spec('lunar-return').title.join(' ')}</h1><p>${spec('lunar-return').line} `);
    expect(lunar).toContain("name: 'Lunar Return Calculator'");
    expect(lunar).toContain("price: '0'");
    expect(spec('lunar-return').kicker).toBe('Free calculator');
    // Occasions (no v2 card): the page title's sky cards as the kicker, the hero's headline and first sentence.
    const occasions = page('src/pages/occasions/index.astro');
    expect(occasions).toContain('title="The Sky on Your Day: Wedding & Birthday Sky Cards | Zodiacs.org"');
    expect(spec('occasions').kicker).toBe('Wedding and birthday sky cards');
    expect(occasions).toContain(`<h1 class="display">${spec('occasions').title.join(' ')}</h1>`);
    expect(occasions.replace(/\s+/gu, ' ')).toContain(`<p> ${spec('occasions').line} `);
    // The People hub (its current card was the site's fallback): the hub's kicker, the page title's
    // "sourced birth charts" as the headline, the first sentence of its lede.
    const people = page('src/pages/people/index.astro');
    expect(people).toContain(`<h1 class="display">${spec('people').kicker}</h1>`);
    expect(people).toContain(`title="${spec('people').kicker}: ${spec('people').title.join(' ').toLowerCase()} | Zodiacs.org"`);
    expect(people.replace(/\s+/gu, ' ')).toContain(`<p class="people-page__lede"> ${spec('people').line} `);
    expect(spec('people').alt).toContain('faces hidden');
    // The cards and their alt text name no one.
    for (const key of ['chart-of-the-day', 'group-charts', 'people']) {
      expect(spec(key).alt, key).not.toMatch(/Kahlo|Curie|Lennon|Woolf|Einstein|Eames/u);
    }
    // Zodiacs in ChatGPT (owner-directed, 2026-12-08): the page's status as the kicker, and a line
    // naming what the listing's three starters ask, read as plain words.
    const chatgpt = page('src/pages/apps/chatgpt/index.astro');
    expect(chatgpt).toContain(`<div><dt>Status</dt><dd>${spec('chatgpt').kicker}</dd></div>`);
    expect(spec('chatgpt').title).toEqual(['What’s really in', 'your birth sky?']);
    expect(spec('chatgpt').line).toBe('Check Mercury retrograde, find famous chart twins, or compare two charts. Calculated live, no account.');
    for (const starter of ['Is Mercury retrograde right now?', 'Which famous people share my Sun or Moon sign?', 'Can my friend and I compare our charts and find something to talk about?']) expect(chatgpt, starter).toContain(`'${starter}'`);
    expect(spec('chatgpt').alt.startsWith(`${spec('chatgpt').kicker}: what’s really in your birth sky? ${spec('chatgpt').line} `)).toBe(true);
  });

  it('draws the Zodiacs in ChatGPT card on the sky fact card\'s Mercury, with the plugin\'s own picture above the kicker (owner, 2026-12-08)', () => {
    const spec = artPageCardSpec('chatgpt');
    expect(spec.card).toBe('/assets/og/v8/tool/chatgpt.jpg');
    expect(spec.routes).toEqual(['/apps/chatgpt/']);
    expect(spec.accent).toEqual({ kind: 'pluginLogo' });
    expect(spec.art.src).toBe('public/assets/card-art/photo/mercury-retrograde-1200.webp');
    expect(spec.art.filter).toBe('none');
    // The loop's centre lands at the upper right, and the horizon fades in clear of the headline's measure.
    expect(spec.art.cx).toBeGreaterThan(spec.fit + 88 + 200);
    expect(spec.art.fade[0]).toBeGreaterThanOrEqual(spec.fit + 88);
    // The listing's logo, byte for byte: what plugin.json declares and what the plugin avatar publishes.
    const plugin = JSON.parse(read('plugins/zodiacs-sky/plugin.json')) as { extensions: { 'com.openai': { interface: { logo: string } } } };
    expect(ART_PAGE_CARD_PLUGIN_LOGO.src).toBe(`plugins/zodiacs-sky/${plugin.extensions['com.openai'].interface.logo.replace(/^\.\//u, '')}`);
    expect(readFileSync(new URL(`../../${ART_PAGE_CARD_PLUGIN_LOGO.src}`, import.meta.url)).equals(readFileSync(new URL('../../public/assets/ai/brand/zodiacs-avatar-v3.png', import.meta.url)))).toBe(true);
    expect(ART_PAGE_CARD_PLUGIN_LOGO.size).toBeGreaterThanOrEqual(96);
    expect(spec.alt).toContain('the twelve zodiac signs in pastel circles');
    expect(spec.alt).toContain('Mercury’s cratered, sunlit horizon under the golden loop of its retrograde path');
    const generator = read('scripts/build-og-void.mjs');
    expect(generator).toContain("case 'pluginLogo': return `<img src=\"${PLUGIN_LOGO}\"");
    expect(generator).toContain("const PLUGIN_LOGO = await b64(ART_PAGE_CARD_PLUGIN_LOGO.src, 'image/png');");
    // Drawn alone, so every published card keeps its bytes.
    expect(generator).toContain("process.argv.find((arg) => arg.startsWith('--only-art-page-cards='))");
  });

  it('redraws the thirteen first-round cards on new art under new dated names, keeping the cards they replace (owner, 2026-11-28)', () => {
    expect([...REDRAWN_ART_PAGE_CARD_KEYS]).toEqual(['birth-chart', 'today', 'rising-sign', 'big-three', 'birthday', 'tools', 'learn', 'sky-calendar', 'saturn-return', 'compatibility-invite', 'baby-zodiac', 'mercury-retrograde', 'transits']);
    expect(REDRAWN_ART_CARD_STAMP).toBe('20261128');
    for (const key of REDRAWN_ART_PAGE_CARD_KEYS) {
      expect(artPageCard(key), key).toBe(`/assets/og/v8/tool/${key}-${pageCardStamp(key)}.jpg`);
      expect(artPageCardSpec(key).accent, key).toEqual({ kind: 'signDiscs' });
      expect(artPageCardSpec(key).art.filter, key).toBe('none');
      expect(artPageCardSpec(key).alt, key).toMatch(/ The twelve sign discs in a row beside [^.]+\.$/u);
      expect(artPageCardSpec(key).alt, key).not.toMatch(/painting|brass|gilded/u);
    }
    // The learn card was redrawn again on 2026-11-30, and the Mercury retrograde card on the owner's picture on
    // 2026-12-08; the 2026-11-28 cards of both stay published too.
    expect(RESTAMPED_ART_PAGE_CARDS).toEqual({ learn: '20261130', 'mercury-retrograde': '20261208' });
    expect(artPageCard('mercury-retrograde')).toBe('/assets/og/v8/tool/mercury-retrograde-20261208.jpg');
    expect(REPLACED_ART_PAGE_CARDS).toEqual([
      ...REDRAWN_ART_PAGE_CARD_KEYS.map((key) => `/assets/og/v8/tool/${key}.jpg`),
      '/assets/og/v8/tool/learn-20261128.jpg',
      '/assets/og/v8/tool/mercury-retrograde-20261128.jpg',
    ]);
    for (const kept of REPLACED_ART_PAGE_CARDS) {
      expect(readFileSync(new URL(`../../public${kept}`, import.meta.url)).length, kept).toBeGreaterThan(0);
      expect(ART_CARDS, kept).not.toContain(kept);
    }
    // The invitation card keeps its ledgered privacy sentence word for word.
    expect(artPageCardAlt('compatibility-invite').startsWith('An invitation to a private compatibility reading: their side is entered, yours stays in your browser. ')).toBe(true);
    // The birth chart card's wheel: the developer demo's published preset chart, never a person, with a fixed sky.
    expect(artPageCardSpec('birth-chart').art.src).toBe('public/assets/art/birth-chart-wheel-1200.webp');
    const wheels = read('scripts/build-wheel-art.ts');
    expect(wheels).toContain("import developerDemo from '../src/data/developer-demo.json';");
    expect(wheels).toContain("const BIRTH_CHART_SKY = new Date('2026-11-28T12:00:00Z');");
    expect(wheels).toContain("output: 'public/assets/art/birth-chart-wheel-1200.webp'");
    // The learn card's wheel with its four labels (owner-approved, 2026-11-29), each dot found in the drawn wheel.
    expect(artPageCardSpec('learn').art.src).toBe('public/assets/art/learn-chart-anatomy-1200.webp');
    expect(wheels).toContain("output: 'public/assets/art/learn-chart-anatomy-1200.webp'");
    for (const word of ['signs', 'planets', 'houses', 'aspects']) expect(wheels).toContain(`{ word: '${word}', target: `);
    expect(read('src/pages/developers/demo/index.astro').length).toBeGreaterThan(0);
    // The Mercury retrograde card's picture: the owner's, with its own sky continued above it, as the page's hero shows it.
    expect(artPageCardSpec('mercury-retrograde').art.src).toBe('public/assets/art/mercury-retrograde-1200.webp');
    expect(readFileSync(new URL('../../public/assets/art/mercury-retrograde-1200.webp', import.meta.url)).length).toBeGreaterThan(0);
    expect(read('scripts/build-mercury-retrograde-master.mjs')).toContain("output: 'public/assets/art/mercury-retrograde-1200.webp'");
  });

  it('carries the thesis card\'s row of the twelve sign discs on the 2026-11-28 cards, over their own art', () => {
    for (const key of ['moon-sign', 'compatibility', 'horoscopes', 'moon-phase', 'full-moon-calendar', 'retrogrades', 'eclipses', 'solar-return', 'lunar-return', 'your-sky-wrapped', 'how-to-read-a-birth-chart', 'occasions', 'chart-of-the-day', 'group-charts', 'people']) {
      expect(artPageCardSpec(key).accent, key).toEqual({ kind: 'signDiscs' });
      expect(artPageCardSpec(key).art.filter, key).toBe('none');
    }
    const generator = read('scripts/build-og-void.mjs');
    expect(generator).toContain("case 'signDiscs': return signDiscRow(SIGNS.map((s) => s.slug), THESIS_ART_CARD_DISCS.size, THESIS_ART_CARD_DISCS.gap);");
    expect(artPageCardSpec('compatibility').art.src).toBe('public/assets/art/compatibility-wheels-1200.webp');
    expect(artPageCardSpec('chart-of-the-day').art.src).toBe('public/assets/art/chart-of-the-day-wheel-1200.webp');
    expect(artPageCardSpec('group-charts').art.src).toBe('public/assets/art/group-charts-wheels-1200.webp');
    const wheels = read('scripts/build-wheel-art.ts');
    expect(wheels).toContain("import Wheel from '../src/lib/wheel/Wheel';");
    for (const art of ['compatibility', 'chart-of-the-day', 'group-charts']) expect(wheels).toContain(`output: '${artPageCardSpec(art).art.src}'`);
  });

  it('is what each of those pages links, and the English catalogue for the pages that read it', () => {
    const tools = OG_EN.tools as readonly { key: string; path: string; artCard?: string }[];
    for (const entry of tools) {
      if (ART_PAGE_CARD_KEYS.includes(entry.key)) {
        expect(entry.artCard, entry.key).toBe(artPageCard(entry.key));
        expect(ogImageForPath(entry.path), entry.key).toBe(artPageCard(entry.key));
      } else {
        expect(entry.artCard, entry.key).toBeUndefined();
        expect(ogImageForPath(entry.path), entry.key).toBe(`/assets/og/v2/tool/${entry.key}.png`);
      }
    }
    for (const [file, key] of [
      ['src/pages/birth-chart/index.astro', 'birth-chart'],
      ['src/pages/birth-chart/someone-else/index.astro', 'birth-chart'],
      ['src/pages/birth-chart/three-dimensions/index.astro', 'birth-chart'],
      ['src/pages/today/index.astro', 'today'],
      ['src/pages/rising-sign/index.astro', 'rising-sign'],
      ['src/pages/big-three/index.astro', 'big-three'],
      ['src/pages/birthday/index.astro', 'birthday'],
      ['src/pages/tools/index.astro', 'tools'],
      ['src/pages/learn/index.astro', 'learn'],
      ['src/pages/saturn-return/index.astro', 'saturn-return'],
      ['src/pages/c/index.astro', 'compatibility-invite'],
      ['src/pages/baby-zodiac/index.astro', 'baby-zodiac'],
      ['src/pages/mercury-retrograde/index.astro', 'mercury-retrograde'],
      ['src/pages/mercury-retrograde/2027/index.astro', 'mercury-retrograde'],
      ['src/pages/transits/index.astro', 'transits'],
      ['src/pages/moon-sign/index.astro', 'moon-sign'],
      ['src/pages/compatibility/index.astro', 'compatibility'],
      ['src/pages/horoscopes/index.astro', 'horoscopes'],
      ['src/pages/numerology/index.astro', 'numerology'],
      ['src/pages/moon-phase/index.astro', 'moon-phase'],
      ['src/pages/full-moon-calendar/index.astro', 'full-moon-calendar'],
      ['src/pages/full-moon-calendar/2027/index.astro', 'full-moon-calendar'],
      ['src/pages/retrogrades/index.astro', 'retrogrades'],
      ['src/pages/eclipses/index.astro', 'eclipses'],
      ['src/pages/eclipses/2027/index.astro', 'eclipses'],
      ['src/pages/solar-return/index.astro', 'solar-return'],
      ['src/pages/lunar-return/index.astro', 'lunar-return'],
      ['src/pages/learn/how-to-read-a-birth-chart.astro', 'how-to-read-a-birth-chart'],
      ['src/pages/occasions/index.astro', 'occasions'],
      ['src/pages/people/index.astro', 'people'],
      ['src/pages/apps/chatgpt/index.astro', 'chatgpt'],
    ] as const) {
      const source = read(file);
      expect(source, file).toContain(`image={artPageCard('${key}')}`);
      expect(source, file).toContain(`imageAlt={artPageCardAlt('${key}')}`);
    }
    // The Spanish, French, Italian and Portuguese pages that showed the English v2 card show the English art card.
    for (const locale of ['es', 'fr', 'it', 'pt']) {
      for (const key of ['birth-chart', 'tools', 'baby-zodiac', 'saturn-return', 'transits', 'rising-sign', 'moon-sign', 'compatibility']) {
        expect(read(`src/pages/${locale}/${key}/index.astro`), `${locale} ${key}`).toContain(`image={artPageCard('${key}')}`);
      }
    }
    expect(read('src/components/sky/LocalizedMercuryRetrogradePage.astro')).toContain("image={artPageCard('mercury-retrograde')}");
    expect(read('src/components/localized/LocalizedHoroscopeHub.astro')).toContain("image={artPageCard('horoscopes')}");
    for (const locale of ['es', 'fr', 'it', 'pt']) expect(read(`src/pages/${locale}/moon-phase/index.astro`), locale).toContain("image={artPageCard('moon-phase')}");
    for (const [component, key] of [['LocalizedEclipsesPage', 'eclipses'], ['LocalizedFullMoonCalendarPage', 'full-moon-calendar'], ['LocalizedRetrogradesPage', 'retrogrades']]) {
      expect(read(`src/components/sky/${component}.astro`), component).toContain(`image={artPageCard('${key}')}`);
    }
    expect(read('src/components/return-visits/ChartOfDayPage.astro')).toContain(": artPageCard('chart-of-the-day')} imageAlt={locale === 'en' ? artPageCardAlt('chart-of-the-day') : s(locale, 'dayTitle')}");
    expect(read('src/components/sharing/SharingToolPage.astro')).toContain("group: artPageCard('group-charts')");
    expect(read('src/components/return-visits/ReturnToolPage.astro')).toContain("kind === 'wrapped' ? artPageCard('your-sky-wrapped')");
    // Each person's page keeps its own card.
    expect(read('src/pages/people/[slug].astro')).toContain('const image = `/assets/og/v2/people/${person.slug}.png${identityCardRevision}`;');
    // The Russian moon phase page keeps the card it has.
    expect(read('src/pages/ru/moon-phase/index.astro')).not.toContain('artPageCard');
    // The Russian pages keep their own cards.
    for (const key of ['moon-sign', 'compatibility']) expect(read(`src/pages/ru/${key}/index.astro`), key).not.toContain('artPageCard');
    expect(read('src/components/sharing/SharingToolPage.astro')).toContain("big: artPageCard('big-three')");
    expect(read('src/components/return-visits/ReturnToolPage.astro')).toContain("const cardImage = kind === 'calendar' ? artPageCard('sky-calendar')");
    // The pages that borrowed the learn and transits cards keep them for now.
    for (const kept of ['src/pages/learn/glossary/index.astro', 'src/pages/learn/placements/index.astro', 'src/pages/your-day/index.astro', 'src/pages/retrogrades/for-you/index.astro', 'src/components/moon-journal/MoonJournalPage.astro']) {
      expect(read(kept), kept).toMatch(/image="\/assets\/og\/v2\/tool\/(?:learn|transits|retrogrades|moon-phase)\.png"/u);
    }
    // The v2 cards stay published for links already shared.
    for (const key of ['birth-chart', 'today', 'rising-sign', 'big-three', 'birthday', 'tools', 'learn', 'sky-calendar', 'saturn-return', 'compatibility-invite', 'baby-zodiac', 'mercury-retrograde', 'transits', 'moon-sign', 'compatibility', 'horoscopes', 'moon-phase', 'full-moon-calendar', 'retrogrades', 'eclipses', 'solar-return', 'your-sky-wrapped', 'how-to-read-a-birth-chart', 'chart-of-the-day', 'group-charts']) {
      expect(readFileSync(new URL(`../../public/assets/og/v2/tool/${key}.png`, import.meta.url)).subarray(1, 4).toString('ascii'), key).toBe('PNG');
    }
  });

  it('draws the 78 sign pairs in a folder of their own, under its own ceiling', () => {
    expect(PAIR_SLUGS).toHaveLength(78);
    const published = readdirSync(new URL('../../public/assets/og/v2/pair/', import.meta.url)).filter((file) => file.endsWith('.png')).map((file) => file.replace(/\.png$/u, '')).sort();
    expect([...PAIR_SLUGS].sort()).toEqual(published);
    expect(SIGN_PAINTING_PAIR_ART_CARD_DIR).toBe('/assets/og/v10/pair');
    expect(VESPRO_PAIR_ART_CARDS).toEqual(PAIR_SLUGS.map((slug) => `/assets/og/v10/pair/${slug}.jpg`));
    expect(PAIR_ART_CARDS).toEqual(PAIR_SLUGS.map((slug) => `/assets/og/v11/pair/${slug}.jpg`));
    expect(pairArtCard('aries-leo')).toBe('/assets/og/v11/pair/aries-leo.jpg');
    for (const path of PAIR_ART_CARDS) {
      expect(SIGN_PAINTING_ART_CARDS, path).not.toContain(path);
      expect(readFileSync(new URL(`../../public${path}`, import.meta.url)).subarray(0, 2).toString('hex'), path).toBe('ffd8');
    }
    // What the 78 weighed when drawn, 5.14 MiB, rounded up to the next 2 MiB.
    expect(SIGN_PAINTING_PAIR_ART_CARDS_MAX_TOTAL_BYTES).toBe(6 * 1024 * 1024);
    // The v8 folder keeps the cards on the earlier paintings under its own ceiling.
    expect(PAIR_ART_CARD_DIR).toBe('/assets/og/v8/pair');
    expect(PAIR_ART_CARDS_MAX_TOTAL_BYTES).toBe(10 * 1024 * 1024);
    expect(() => pairArtCard('leo-aries')).toThrow(/unknown pair/u);
    expect(pairArtCardCopy('aries-leo')).toMatchObject({ kicker: 'Compatibility, fire with fire', title: ['Aries', 'and Leo'], line: 'What works, what strains, what makes it last.' });
    expect(pairArtCardCopy('cancer-capricorn').kicker).toBe('Compatibility, water with earth');
    expect(pairArtCardCopy('aries-leo').alt).toContain('Overlapping rings frame the Aries and Leo symbols.');
    expect(pairArtCardCopy('cancer-cancer').alt).toContain('A single Cancer symbol sits inside concentric rings.');
    // Keep the original reading order across the Pisces to Aries boundary.
    expect(pairArtLeftToRight('aries-leo')).toEqual(['aries', 'leo']);
    expect(pairArtLeftToRight('aries-libra')).toEqual(['aries', 'libra']);
    expect(pairArtLeftToRight('aries-pisces')).toEqual(['pisces', 'aries']);
    expect(pairArtLeftToRight('gemini-aquarius')).toEqual(['aquarius', 'gemini']);
    expect(pairArtLeftToRight('cancer-cancer')).toEqual(['cancer', 'cancer']);
    expect(pairArtCardCopy('aries-pisces')).toMatchObject({ a: 'aries', b: 'pisces', kicker: 'Compatibility, fire with water', title: ['Aries', 'and Pisces'] });
    expect(pairArtCardCopy('aries-pisces').alt).toContain('the Pisces and Aries symbols.');
    expect(pairArtCardCopy('gemini-aquarius').alt).toContain('the Aquarius and Gemini symbols.');
    for (const slug of PAIR_SLUGS) {
      const copy = pairArtCardCopy(slug);
      words(copy.kicker, ...copy.title, copy.line, copy.alt);
      expect(copy.alt.startsWith(`${copy.title[0]} ${copy.title[1]} compatibility, `), slug).toBe(true);
      expect(copy.alt, slug).not.toMatch(/figure holding/u);
    }
    const english = read('src/pages/compatibility/[pair]/index.astro');
    expect(english).toContain('image={pairArtCard(facts.slug)}');
    expect(english).toContain('imageAlt={pairArtCardCopy(facts.slug).alt}');
    expect(english).toContain('image: `https://zodiacs.org${pairArtCard(facts.slug)}`,');
    const localized = read('src/components/compat/LocalizedPairPage.astro');
    expect(localized).toContain('image={pairArtCard(facts.slug)}');
    expect(localized).not.toContain('/assets/og/v2/pair/');
  });

  it('draws one card for each cusp birthday, the dates the birthday data marks as cusps', () => {
    const data = birthdays as { days: Record<string, { cusp?: { a: string; b: string } }> };
    const cusps = Object.entries(data.days).filter(([, day]) => day.cusp).map(([slug, day]) => ({ slug, a: day.cusp!.a, b: day.cusp!.b }));
    expect(BIRTHDAY_CUSP_DATES.map((date) => ({ ...date }))).toEqual(cusps);
    expect(BIRTHDAY_ART_CARDS).toHaveLength(29);
    expect(BIRTHDAY_ART_CARDS).toEqual(BIRTHDAY_CUSP_DATES.map((date) => `${BIRTHDAY_ART_CARD_DIR}/${date.slug}-20261128.jpg`));
    // Redrawn on the birthday hub's candles (2026-11-28); the sundial cards stay published for links already shared.
    expect(BIRTHDAY_ART_CARD_ART.src).toBe('public/assets/art/birthday-candles-1200.webp');
    expect(REPLACED_BIRTHDAY_ART_CARDS).toEqual(BIRTHDAY_CUSP_DATES.map((date) => `${BIRTHDAY_ART_CARD_DIR}/${date.slug}.jpg`));
    for (const kept of REPLACED_BIRTHDAY_ART_CARDS) expect(readFileSync(new URL(`../../public${kept}`, import.meta.url)).length, kept).toBeGreaterThan(0);
    expect(BIRTHDAY_ART_CARD_DIR).toBe('/assets/og/v8/birthday');
    expect(BIRTHDAY_ART_CARDS_MAX_TOTAL_BYTES).toBe(4 * 1024 * 1024);
    expect(() => birthdayArtCard('march-22')).toThrow(/not a cusp date/u);
    expect(birthdayArtCardCopy('march-21')).toMatchObject({ kicker: 'Pisces or Aries, by year', title: ['Born on', 'March 21'] });
    const page = read('src/pages/birthday/[slug].astro');
    // The kicker is the page's own fact line, the headline its h1.
    expect(page).toContain('`${cusp.a.name} or ${cusp.b.name}, by year`');
    expect(page).toContain('<h1 class="display bday-title">Born on <em>{label}</em></h1>');
    expect(page).toContain('? birthdayArtCard(slug)');
    expect(page).toContain('imageAlt={cusp ? birthdayArtCardCopy(slug).alt');
    expect(page).not.toContain('/assets/og/v2/tool/birthday.png');
    for (const date of BIRTHDAY_CUSP_DATES) {
      const copy = birthdayArtCardCopy(date.slug);
      words(copy.kicker, ...copy.title, copy.line, copy.alt);
    }
  });

  it('draws the twelve Chinese zodiac animals in the guide\'s own words, each on its own painting', () => {
    expect(CHINESE_ZODIAC_ART_CARD_ANIMALS.map((animal) => animal.slug)).toEqual(CHINESE_ZODIAC_ANIMALS.map((animal) => animal.slug));
    expect(CHINESE_ZODIAC_ART_CARD_KICKER).toBe(CHINESE_ZODIAC_COPY.animalKicker);
    for (const animal of CHINESE_ZODIAC_ANIMALS) {
      const copy = chineseZodiacArtCardCopy(animal.slug);
      expect(copy.title.join(' ')).toBe(chineseZodiacText('yearOf', { animal: animal.name }));
      expect(copy.line).toBe(animal.association);
      words(copy.kicker, ...copy.title, copy.line, copy.alt);
      const art = CHINESE_ZODIAC_ART_CARD_ANIMALS.find((entry) => entry.slug === animal.slug)!.art;
      expect(readFileSync(new URL(`../../${art.src}`, import.meta.url)).length, animal.slug).toBeGreaterThan(0);
      // The painting fades in at or past its own left edge, so the edge never shows.
      expect(art.fade[0], animal.slug).toBeGreaterThanOrEqual(Math.max(500, art.cx - art.fx * art.scale));
    }
    expect(CHINESE_ZODIAC_ART_CARDS).toEqual(CHINESE_ZODIAC_ANIMALS.map((animal) => `${CHINESE_ZODIAC_ART_CARD_DIR}/${animal.slug}.jpg`));
    expect(CHINESE_ZODIAC_ART_CARD_DIR).toBe('/assets/og/v8/learn/chinese-zodiac');
    expect(CHINESE_ZODIAC_ART_CARDS_MAX_TOTAL_BYTES).toBe(2 * 1024 * 1024);
    expect(chineseZodiacArtCard('dragon')).toBe('/assets/og/v8/learn/chinese-zodiac/dragon.jpg');
    const page = read('src/pages/learn/chinese-zodiac/[animal]/index.astro');
    expect(page).toContain('image={chineseZodiacArtCard(animal.slug)} imageAlt={chineseZodiacArtCardCopy(animal.slug).alt}');
  });

  it('has a narrow flag per family, each drawn with the rest by --only-art-cards', () => {
    const generator = read('scripts/build-og-void.mjs');
    for (const flag of ['--only-art-page-cards', '--only-pair-art-cards', '--only-birthday-art-cards', '--only-chinese-zodiac-art-cards']) {
      expect(generator).toContain(`flag: '${flag}'`);
    }
    expect(generator).toContain('for (const name of Object.keys(ART_PAGE_FAMILIES)) pageCards += (await renderArtPageFamily(name)).count;');
    expect(Object.values(ART_PAGE_CARD_QUALITY).every((quality) => quality >= 78 && quality <= 90)).toBe(true);
  });
});

describe('the 2027 almanac’s own card (2026-12-07)', () => {
  /** A JPEG's size from its start-of-frame segment. */
  function jpegSize(bytes: Buffer): { width: number; height: number } {
    expect([bytes[0], bytes[1]]).toEqual([0xff, 0xd8]);
    for (let at = 2; at + 9 < bytes.length;) {
      expect(bytes[at]).toBe(0xff);
      const marker = bytes[at + 1];
      if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
        return { height: bytes.readUInt16BE(at + 5), width: bytes.readUInt16BE(at + 7) };
      }
      at += 2 + bytes.readUInt16BE(at + 2);
    }
    throw new Error('no frame header');
  }

  it('sits in a folder of its own, so the v8 family and its ceiling stay as published', () => {
    const card = OG_EN.yearbook;
    expect(card.path).toBe(ALMANAC_PATH);
    expect(card.image).toBe('/assets/og/yearbook/v3/2027.jpg');
    // The earlier cards stay published, as they were, for links already shared.
    for (const kept of ['v1', 'v2']) expect(existsSync(new URL(`../../public/assets/og/yearbook/${kept}/2027.jpg`, import.meta.url))).toBe(true);
    expect(card.image.startsWith(`${ART_CARD_DIR}/`)).toBe(false);
    expect(ART_CARDS).not.toContain(card.image);
    for (const { image } of [card, ...Object.values(OG_YEARBOOK_LOCALES)]) {
      const bytes = readFileSync(new URL(`../../public${image}`, import.meta.url));
      expect(jpegSize(bytes)).toEqual({ width: 1200, height: 630 });
      expect(bytes.length).toBeLessThan(ART_CARD_MAX_BYTES);
    }
    expect(read('scripts/verify-og-cards.mjs')).toContain('for (const yearbookCard of [OG_EN.yearbook, ...Object.values(OG_YEARBOOK_LOCALES)]');
  });

  it('carries the page’s headline, and draws the page’s mark with the months in their sign hues', () => {
    expect(OG_EN.yearbook.title).toBe(ALMANAC_WORDS.heroTitle);
    expect(`${OG_EN.yearbook.line} ${OG_EN.yearbook.alt}`).not.toMatch(DASHES);
    const generator = read('scripts/build-og-void.mjs');
    expect(generator).toContain("if (process.argv.includes('--only-yearbook-card')) {");
    expect(generator).toContain(`const YEARBOOK_SEASON_SIGNS = [${MONTH_SEASON_SIGNS.map((sign) => `'${sign}'`).join(', ')}];`);
    // The ecliptic at the obliquity the page's mark uses.
    expect(read('src/components/yearbook/AlmanacEmblem.tsx')).toContain('const OBLIQUITY = 23.44;');
    expect(generator).toContain('transform="rotate(-23.44 ${centre} ${centre})"');
    // The brand's lockup signs the card in the shared frame: no address is drawn on it, since the link carries one.
    const card = generator.slice(generator.indexOf('function yearbookCard('), generator.indexOf("const LOTS = ['I'"));
    expect(card).toContain("return shell(body, 'zodiacs.org', { rule: 'rgba(198, 204, 218, 0.14)' });");
    expect(card).not.toContain('copy.path');
    // The cover's own midnight sky (the approved exception to the plain void), stop for stop.
    const stops = MIDNIGHT.map(([at, color]) => `[${at}, '${color}']`).join(', ');
    expect(generator).toContain(`const YEARBOOK_MIDNIGHT = [${stops}];`);
    expect(card).toContain('${yearbookSky()}');
    // The twelve sign discs, as on Your 2027 sky's card: inks by name, hues from the sign table, no colour of its own.
    expect(card).toContain('ART.icons[slug]');
    expect(card).not.toMatch(/#[0-9a-f]{6}\b/iu);
  });

  it('is what the almanac page shares', () => {
    expect(read('src/pages/2027-yearbook/index.astro')).toContain('image={OG_EN.yearbook.image} imageAlt={OG_EN.yearbook.alt}');
    for (const [locale, card] of Object.entries(OG_YEARBOOK_LOCALES)) {
      expect(card.path).toBe(`/${locale}${ALMANAC_PATH}`);
      expect(read(`src/pages/${locale}/2027-yearbook/index.astro`)).toContain(`<AlmanacPage locale="${locale}" image={OG_YEARBOOK_LOCALES.${locale}.image} imageAlt={OG_YEARBOOK_LOCALES.${locale}.alt} />`);
    }
  });
});
