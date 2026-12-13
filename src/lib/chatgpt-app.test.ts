import { spawnSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { CHATGPT_APP_URL, CHATGPT_LINK_PAGES, CHATGPT_NEW_TAB } from './chatgpt-app.mjs';
import windowData from '../data/horoscope-window.json';
import {
  SHARE_CHATGPT_LINK,
  handleChartTwinsLinkRequest,
  handleCompatibilityLinkRequest,
  handleHoroscopeLinkRequest,
  handleOccasionLinkRequest,
  handleRetrogradeForYouLinkRequest,
  handleYearScoreLinkRequest,
} from '../server/result-preview';

/**
 * The links into the Zodiacs app in ChatGPT (2026-12-08): one quiet link on five tool and sky pages, the four
 * translated Mercury retrograde hubs and the Spanish and Portuguese birth chart, compatibility and horoscopes hubs
 * included, and one line under every share page's buttons. Each goes to the live listing and nowhere else, opens it
 * in a new tab and sends no referrer. scripts/check-dist.mjs holds the built pages to the same address and words.
 */

const repo = fileURLToPath(new URL('../../', import.meta.url));
const read = (path: string) => readFile(`${repo}${path}`, 'utf8');

const LIVE = 'https://chatgpt.com/plugins/plugin_asdk_app_6ad073182c5c8191ac05ef000b65058c';
// The draft listing's id, retired when the app was published. Built from two halves so this file never holds it.
const RETIRED_ID = ['plugin_asdk_app_', '6ac51614dd288191b38dd3b9c0cf191e'].join('');

/** Each English page's source, and the part of the page's own answer the link follows. */
const PAGE_SOURCES: Record<string, { file: string; after: string }> = {
  '/mercury-retrograde/': { file: 'src/pages/mercury-retrograde/index.astro', after: '<h2>What is actually happening up there</h2>' },
  '/full-moon-calendar/': { file: 'src/pages/full-moon-calendar/index.astro', after: '<h2>What a full moon is</h2>' },
  '/birth-chart/': { file: 'src/pages/birth-chart/index.astro', after: '<div class="grid-4 bc-nextgrid">' },
  '/compatibility/': { file: 'src/pages/compatibility/index.astro', after: '<details class="compat-library">' },
  '/horoscopes/': { file: 'src/pages/horoscopes/index.astro', after: '<div class="horo-grid">' },
};
const LOCALIZED_MERCURY = 'src/components/sky/LocalizedMercuryRetrogradePage.astro';
const LOCALES = ['es', 'pt', 'fr', 'it'] as const;
/** The Spanish and Portuguese hubs that carry the link, beside the translated Mercury retrograde hubs. */
const HUB_LOCALES = ['es', 'pt'] as const;
const HUB_PATHS = ['birth-chart', 'compatibility', 'horoscopes'] as const;
const label = (path: string) => CHATGPT_LINK_PAGES[path as keyof typeof CHATGPT_LINK_PAGES];

const SHARE_ANCHOR = `<a href="${LIVE}" target="_blank" rel="noopener noreferrer">Try Zodiacs in ChatGPT<span class="vh">, opens in a new tab</span> <span aria-hidden="true">↗</span></a>`;

describe('the Zodiacs app link address', () => {
  it('is the live listing the claims ledger records', async () => {
    expect(CHATGPT_APP_URL).toBe(LIVE);
    const ledger = JSON.parse(await read('docs/claims/ledger.json')) as { claims: { id: string; statement: string; evidence: { kind: string; url?: string }[] }[] };
    const live = ledger.claims.find((claim) => claim.id === 'product.ai-chatgpt-listing-live');
    expect(live?.statement).toContain(LIVE);
    expect(live?.evidence.find((item) => item.kind === 'external')?.url).toBe(LIVE);
  });

  it('never names the retired draft listing in anything the site, its server or its plugins ship', () => {
    // Tracked and new files alike; docs/ keeps the dated records that name the draft, as they were written.
    const search = spawnSync('git', ['grep', '--untracked', '-l', '-F', RETIRED_ID, '--', '.', ':(exclude)docs/'], { cwd: repo, encoding: 'utf8' });
    expect(search.status, search.stderr).toBe(1);
    expect(search.stdout).toBe('');
  }, 30_000); // A search of the whole tree can take seconds on a cold checkout.
});

describe('the link on the tool and sky pages', () => {
  it('opens the live listing in a new tab, with no referrer, and says so to a screen reader', async () => {
    const component = await read('src/components/ChatGptLink.astro');
    expect(component).toContain("import { CHATGPT_APP_URL, CHATGPT_NEW_TAB } from '../lib/chatgpt-app.mjs';");
    expect(component).toContain('<a class="textlink" href={CHATGPT_APP_URL} target="_blank" rel="noopener noreferrer">');
    expect(component).toContain('<span class="sr-only">, {CHATGPT_NEW_TAB[locale]}</span>');
    expect(component).toContain('<span class="arr" aria-hidden="true">↗</span>');
    expect(component).not.toMatch(/href="https?:/u);
    expect(Object.keys(CHATGPT_NEW_TAB).sort()).toEqual(['en', 'es', 'fr', 'it', 'pt']);
  });

  it('sits once on each English page, below the page’s own answer, with that page’s words', async () => {
    expect(Object.keys(PAGE_SOURCES).sort()).toEqual(Object.keys(CHATGPT_LINK_PAGES).filter((path) => !/^\/(?:es|pt|fr|it)\//u.test(path)).sort());
    for (const [path, { file, after }] of Object.entries(PAGE_SOURCES)) {
      const source = await read(file);
      const tag = `<ChatGptLink label="${CHATGPT_LINK_PAGES[path as keyof typeof CHATGPT_LINK_PAGES]}" />`;
      expect(source.split(tag).length - 1, path).toBe(1);
      expect(source.match(/<ChatGptLink\b/gu)?.length, path).toBe(1);
      // Below the fold: after the headline and after the page's own answer, never in the hero.
      expect(source.indexOf(after), path).toBeGreaterThan(source.indexOf('<h1'));
      expect(source.indexOf(tag), path).toBeGreaterThan(source.indexOf(after));
    }
  });

  it('sits on the translated Mercury retrograde hubs in each language, with the screen reader words in it', async () => {
    const source = await read(LOCALIZED_MERCURY);
    expect(source).toContain('<ChatGptLink label={c.chatgpt} locale={locale} />');
    for (const locale of LOCALES) {
      const label = CHATGPT_LINK_PAGES[`/${locale}/mercury-retrograde/`];
      expect(source, locale).toContain(`    chatgpt: '${label}',`);
    }
    for (const locale of LOCALES) {
      const page = await read(`src/pages/${locale}/mercury-retrograde/index.astro`);
      expect(page, locale).toContain(`<LocalizedMercuryRetrogradePage locale="${locale}" />`);
    }
  });

  it('sits on the Spanish and Portuguese birth chart, compatibility and horoscopes hubs, and on no other translation of them', async () => {
    expect(Object.keys(CHATGPT_LINK_PAGES).filter((path) => /^\/(?:es|pt|fr|it)\//u.test(path)).sort()).toEqual([
      ...LOCALES.map((locale) => `/${locale}/mercury-retrograde/`),
      ...HUB_LOCALES.flatMap((locale) => HUB_PATHS.map((hub) => `/${locale}/${hub}/`)),
    ].sort());

    // The birth chart pages render LocalizedBirthChart, which places the link under its next-step cards for the
    // locales whose copy has words for it: Spanish and Portuguese, not French, Italian or Russian.
    const chart = await read('src/components/localized/LocalizedBirthChart.astro');
    const chartTag = "{c.chatgpt && locale !== 'ru' && <ChatGptLink label={c.chatgpt} locale={locale} />}";
    expect(chart.split(chartTag).length - 1).toBe(1);
    expect(chart.indexOf(chartTag)).toBeGreaterThan(chart.indexOf('<div class="grid-4 bc-nextgrid">'));
    expect(chart.match(/^ {4}chatgpt: '/gmu)?.length).toBe(HUB_LOCALES.length);
    for (const locale of HUB_LOCALES) {
      expect(chart, locale).toContain(`    chatgpt: '${label(`/${locale}/birth-chart/`)}',`);
      expect(await read(`src/pages/${locale}/birth-chart/index.astro`), locale).toContain(`<LocalizedBirthChart locale="${locale}" `);
    }

    // The horoscopes hubs render LocalizedHoroscopeHub, which places it under the Guide prompts; its Spanish and
    // Portuguese words live in hub-copy.ts, and the French, Italian and Russian daily copy has none.
    const hub = await read('src/components/localized/LocalizedHoroscopeHub.astro');
    const hubTag = "{c.chatgpt && locale !== 'ru' && <ChatGptLink label={c.chatgpt} locale={locale} />}";
    expect(hub.split(hubTag).length - 1).toBe(1);
    expect(hub.indexOf(hubTag)).toBeGreaterThan(hub.indexOf('<div class="hhl-ask">'));
    const hubCopy = await read('src/components/localized/hub-copy.ts');
    expect(hubCopy.match(/^ {4}chatgpt: '/gmu)?.length).toBe(HUB_LOCALES.length);
    for (const locale of HUB_LOCALES) {
      expect(hubCopy, locale).toContain(`    chatgpt: '${label(`/${locale}/horoscopes/`)}',`);
      expect(await read(`src/pages/${locale}/horoscopes/index.astro`), locale).toContain(`<LocalizedHoroscopeHub locale="${locale}" />`);
    }
    for (const locale of ['fr', 'it', 'ru']) {
      expect(await read(`src/lib/locale-expansion/daily-copy/${locale}.ts`), locale).not.toMatch(/\bchatgpt\s*:/u);
    }

    // The compatibility pages hold their own markup: the link follows the 78 pairings, as on the English page.
    for (const locale of HUB_LOCALES) {
      const source = await read(`src/pages/${locale}/compatibility/index.astro`);
      const tag = `<ChatGptLink label="${label(`/${locale}/compatibility/`)}" locale="${locale}" />`;
      expect(source.split(tag).length - 1, locale).toBe(1);
      expect(source.match(/<ChatGptLink\b/gu)?.length, locale).toBe(1);
      expect(source.indexOf('<div class="compat-index">'), locale).toBeGreaterThan(source.indexOf('<h1'));
      expect(source.indexOf(tag), locale).toBeGreaterThan(source.indexOf('<div class="compat-index">'));
    }
  });

  it('keeps every label plain: no dashes, and each one names ChatGPT', () => {
    for (const [path, label] of Object.entries(CHATGPT_LINK_PAGES)) {
      expect(label, path).not.toMatch(/[–—]|->/u);
      expect(label, path).toMatch(/ChatGPT$/u);
    }
    for (const words of Object.values(CHATGPT_NEW_TAB)) expect(words).not.toMatch(/[–—]/u);
  });
});

describe('the line under a share page’s buttons', () => {
  const pages: [string, (request: Request) => Promise<Response>, string][] = [
    ['compatibility', handleCompatibilityLinkRequest, '/share/compatibility/?as=leo&bs=libra&score=78&attraction=82&communication=71&stability=80&v=strong'],
    ['retrograde for you', handleRetrogradeForYouLinkRequest, '/share/retrograde-for-you/?p=mercury&s=2026-10-24&sun=taurus'],
    ['chart twins', handleChartTwinsLinkRequest, '/share/chart-twins/?s=taurus&m=leo'],
    ['horoscope', handleHoroscopeLinkRequest, '/share/horoscope/?s=leo'],
    ['year score', handleYearScoreLinkRequest, '/share/year-score/?s=taurus&v=6.4'],
    ['occasion', handleOccasionLinkRequest, '/share/occasion/?o=wedding&d=2027-06-12&sun=gemini&moon=libra&score=84&v=excellent'],
  ];

  it('is the live listing alone, in a new tab with no referrer', () => {
    expect(SHARE_CHATGPT_LINK).toBe(`<p class="also">${SHARE_ANCHOR}</p>`);
  });

  for (const [name, handle, path] of pages) {
    it(`follows the buttons on the ${name} page, shared and plain, and carries nothing of the share`, async () => {
      for (const address of [`https://zodiacs.org${path}&ref=chatgpt`, `https://zodiacs.org${path.split('?')[0]}`]) {
        const response = await handle(new Request(address));
        expect(response.status, address).toBe(200);
        const html = await response.text();
        expect(html.split(SHARE_ANCHOR).length - 1, address).toBe(1);
        // After the page's own action and any second link, before the story picture and the closing note.
        const at = html.indexOf(SHARE_ANCHOR);
        expect(html.indexOf('<a class="cta"'), address).toBeLessThan(at);
        const more = html.indexOf('<a class="more"');
        if (more >= 0) expect(more, address).toBeLessThan(at);
        const story = html.indexOf('<p class="story">');
        if (story >= 0) expect(story, address).toBeGreaterThan(at);
        expect(html.indexOf('<p class="note">'), address).toBeGreaterThan(at);
        // The only address off the site is the listing's, and it never takes the page's query or ref word.
        const external = [...html.matchAll(/<a\b[^>]*\bhref="(https?:[^"]+)"/gu)].map((match) => match[1]);
        expect(external, address).toEqual([LIVE]);
        expect(html, address).not.toContain(RETIRED_ID);
        expect(html, address).not.toMatch(/[–—]/u);
      }
    });
  }

  it('follows the twelve signs on the friend’s landing of a sent day (Send today’s card), and carries nothing of it', async () => {
    const day = (windowData as { generatedFor: string }).generatedFor;
    const address = `https://zodiacs.org/share/horoscope/?s=leo&d=${day}&ref=chatgpt`;
    const response = await handleHoroscopeLinkRequest(new Request(address));
    expect(response.status).toBe(200);
    const html = await response.text();
    expect(html).toContain('<h2 id="yours">');
    expect(html.split(SHARE_ANCHOR).length - 1).toBe(1);
    const at = html.indexOf(SHARE_ANCHOR);
    expect(html.indexOf('<h2 id="yours">')).toBeLessThan(at);
    expect(html.indexOf('<p class="note">')).toBeGreaterThan(at);
    const external = [...html.matchAll(/<a\b[^>]*\bhref="(https?:[^"]+)"/gu)].map((match) => match[1]);
    expect(external).toEqual([LIVE]);
    expect(html).not.toContain(RETIRED_ID);
    expect(html).not.toMatch(/[–—]/u);
  });
});
