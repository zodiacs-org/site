/*
 * Generates the new wing's Open Graph share cards in the Cosmic Void
 * system — 1200×630 PNGs under public/assets/og/v2/:
 *
 *   share.png              site-wide default
 *   fomo.png               /fomo/, Astrofolio on the Fomo app
 *   sign/{slug}.png        the 12 sign guides
 *   registry/{slug}.png    the 12 Registry lots (Nº / Lot convention)
 *   registry.png           Registry landing page
 *   thesis.png             Registry thesis
 *   disclosure.png         Registry disclosure
 *   tool/{key}.png         calculators + hubs
 *   pair/{a}-{b}.png       all 78 compatibility pairings
 *   horoscope/{slug}[-{surface}].png  unique daily-through-yearly cards
 *   placements/{planet}.png  one per planet, shared by its 12 placement pages
 *   rising/{slug}.png      the 12 rising-sign profiles
 *   almanac/{slug}.png     the Almanac hub + published articles
 *   ru/{...}.png           the bounded 31-route Russian release set
 *
 * The legacy gilt cards at assets/og/*.png stay byte-identical — the
 * frozen originals remain available. This script never touches those files
 * or any HTML owned by the wing generators.
 *
 *   npm run data:og
 *   npm run data:og -- --only-horoscopes  # refresh the horoscope family
 *   npm run data:og -- --only-homepage    # refresh the cache-busted homepage card
 *   npm run data:og -- --only-wing        # refresh the shared Astrofolio / Terminal card
 *   npm run data:og -- --only-sharing-ru # refresh the four Russian sharing cards
 *   npm run data:og -- --only-fomo        # refresh the /fomo/ card
 *   npm run data:og -- --only-registry    # the Registry's v4 lot and hub cards (build-registry-og.mjs)
 *   npm run data:og -- --only-terminal-card # Terminal's v7 card
 *   npm run data:og -- --only-art-cards   # every English art card (v8, JPEG): homepage, signs, horoscopes, twins, thesis and the art page families
 *   npm run data:og -- --only-home-art-card # the homepage art card alone (v8, JPEG), and the manifest's fallback line
 *   npm run data:og -- --only-chart-twins-card # the chart twins art card alone (v8, JPEG)
 *   npm run data:og -- --only-thesis-art-card # the thesis art card alone (v8, JPEG)
 *   npm run data:og -- --only-art-page-cards # the single page art cards alone (v8/tool, JPEG)
 *   npm run data:og -- --only-art-page-cards=chatgpt # named single page art cards alone, so the published ones keep their bytes
 *   npm run data:og -- --only-pair-art-cards # the 78 sign pair art cards alone (v11/pair, JPEG)
 *   npm run data:og -- --only-year-moment-cards # the twelve 2027 horoscope cards, each naming the sign's biggest moment of the year (v12, JPEG)
 *   npm run data:og -- --only-v10-art-cards # the English sign guide and horoscope cards and the es and pt horoscope cards on the Vespro paintings alone (v10, JPEG)
 *   npm run data:og -- --only-birthday-art-cards # the 29 cusp birthday art cards alone (v8/birthday, JPEG)
 *   npm run data:og -- --only-chinese-zodiac-art-cards # the 12 Chinese zodiac animal art cards alone (v8/learn/chinese-zodiac, JPEG)
 *   npm run data:og -- --only-localized-art-cards   # the same cards in Spanish, French, Italian and Portuguese, with the Russian chart twins card
 *   npm run data:og -- --only-localized-chart-twins-cards # the chart twins card alone in es, fr, it, pt and ru (v8, JPEG)
 *   npm run data:og -- --only-localized-home-art-cards # the es, fr, it and pt homepage art cards alone, on the v6 hero poster (v8, JPEG)
 *   npm run data:og -- --only-year-sky-card # Your 2027 sky's card (year-sky/v1, JPEG)
 *   npm run data:og -- --only-good-days-card # the good day finder's card (good-days/v1, JPEG)
 *   npm run data:og -- --only-yearbook-card # the 2027 almanac's cards, English and translated (yearbook/v3, JPEG)
 *   npm run data:og -- --only-events      # the events hub card, and a card for each published event page that has none
 *   npm run data:og -- --review-people-identities # reviewed identity cards, artifacts only
 *
 * Deterministic and offline: fonts and disc art are inlined as data:
 * URIs; Chromium comes from playwright-core (PLAYWRIGHT_MODULE and
 * CHROMIUM_PATH override module and binary).
 */
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, resolve } from 'node:path';
import { createRequire } from 'node:module';
import sharp from 'sharp';
import { tiltedRingSvg } from '../src/lib/brand-lockup.mjs';
import {
  fileSha256, peopleIdentityReviewOptions, peopleFactReviewOptions, productionOgHashes, reviewedPeople, reviewedFactPeople,
} from './people-identity-og-review.mjs';
import { readEventsPublication } from './lib/events-publications.mjs';
import { pairOrbits } from '../src/lib/pair-orbits.mjs';
import { OG_YEARBOOK_LOCALES } from '../src/strings/og-yearbook.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
// Parse before any output directory or browser is created. Review mode never
// writes production cards or manifests, including the separate wing family.
const peopleFactReview = peopleFactReviewOptions(process.argv.slice(2), root);
const peopleIdentityReview = peopleFactReview ?? peopleIdentityReviewOptions(process.argv.slice(2), root);
const OUT = peopleIdentityReview?.output ?? resolve(root, 'public/assets/og/v2');
// Cache-busted: the file is served immutable, so a new design takes a new name.
// The 2026-08-09 card stays published, unchanged, for links already shared,
// and so does this one since the homepage art card (src/lib/og-art-cards.mjs)
// took its place on 2026-10-19.
const HOMEPAGE_CARD = 'share-pastel-wheel-20261019.png';
// Terminal's card with the lockup; /assets/og/v6/terminal.png stays published.
const TERMINAL_CARD = '/assets/og/v7/terminal.png';
// Import-free, test-pinned projection of the canonical sign table. The live
// signs module now has runtime imports, while this generator must stay plain
// Node, deterministic, and offline.
const {
  OG_SIGNS: SIGNS,
  OG_ELEMENT_LABEL: ELEMENT_LABEL,
  OG_MODALITY_LABEL: MODALITY_LABEL,
} = await import(pathToFileURL(resolve(root, 'src/strings/seo.signs.mjs')).href);
const { HOROSCOPE_OG_SURFACES, OG_EN } = await import(
  pathToFileURL(resolve(root, 'src/strings/seo.en.mjs')).href
);
// The homepage and sign guide art cards (2026-10-19): their addresses, words
// and the heroes' art and shade, shared with the pages and the verifier.
const {
  ART_CARD_DISC,
  ART_CARD_MAX_BYTES,
  CHART_TWINS_ART_CARD,
  CHART_TWINS_ART_CARD_ART,
  CHART_TWINS_ART_CARD_COPY,
  CHART_TWINS_ART_CARD_DISCS,
  CHART_TWINS_ART_CARD_SHADE,
  CHART_TWINS_ART_CARD_LOCALES,
  chartTwinsArtCard,
  chartTwinsArtCardCopy,
  HOME_ART_CARD,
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
  SIGN_ART_CARD_ART,
  SIGN_ART_CARD_SHADE,
  THESIS_ART_CARD,
  THESIS_ART_CARD_ART,
  THESIS_ART_CARD_COPY,
  THESIS_ART_CARD_DISCS,
  THESIS_ART_CARD_SHADE,
  horoscopeArtCard,
  horoscopeArtCardCopy,
  signArtCard,
  signArtCardCopy,
  ART_CARD_LOCALES,
  HOROSCOPE_ART_CARD_LOCALES,
  LOCALIZED_ART_CARDS_MAX_TOTAL_BYTES,
  homeArtCard,
  localizedHomeArtCardCopy,
  localizedHoroscopeArtCard,
  localizedHoroscopeArtCardCopy,
  localizedSignArtCardCopy,
  ART_CARDS,
  ART_CARDS_MAX_TOTAL_BYTES,
  ART_PAGE_CARD_ACCENT,
  ART_PAGE_CARD_KEYS,
  ART_PAGE_CARD_PLUGIN_LOGO,
  ART_PAGE_CARD_QUALITY,
  REPLACED_ART_PAGE_CARDS,
  REPLACED_BIRTHDAY_ART_CARDS,
  REPLACED_CHART_TWINS_ART_CARD,
  REPLACED_HOME_ART_CARDS,
  REPLACED_LOCALIZED_HOME_ART_CARDS,
  ART_PAGE_CARD_SHADE,
  artPageCardSpec,
  BIRTHDAY_ART_CARD_ART,
  BIRTHDAY_ART_CARDS_MAX_TOTAL_BYTES,
  BIRTHDAY_CUSP_DATES,
  birthdayArtCard,
  birthdayArtCardCopy,
  CHINESE_ZODIAC_ART_CARD_ANIMALS,
  CHINESE_ZODIAC_ART_CARDS_MAX_TOTAL_BYTES,
  chineseZodiacArtCard,
  chineseZodiacArtCardCopy,
  pairArtLeftToRight,
  PAIR_ART_CARDS,
  PAIR_SLUGS,
  pairArtCard,
  pairArtCardCopy,
  ORBIT_PAIR_MAX_TOTAL_BYTES,
  LOCALIZED_ART_CARDS,
  REPLACED_LOCALIZED_CHART_TWINS_ART_CARDS,
  REPLACED_LOCALIZED_SIGN_PAINTING_ART_CARDS,
  REPLACED_SIGN_PAINTING_ART_CARDS,
  REPLACED_YEAR_ART_CARDS,
  SIGN_PAINTING_ART_CARDS,
  SIGN_PAINTING_ART_CARDS_MAX_TOTAL_BYTES,
  SIGN_PAINTING_REDRAWN,
  YEAR_MOMENT_ART_CARDS,
  YEAR_MOMENT_ART_CARDS_MAX_TOTAL_BYTES,
  yearMomentArtCard,
  yearMomentCardCopy,
} = await import(pathToFileURL(resolve(root, 'src/lib/og-art-cards.mjs')).href);
const WING_OUT = resolve(root, 'public/assets/og/v5');
// The immutable v5 card is retained as historical output. Astrofolio and
// Terminal now have distinct v6-era identities built by the dedicated
// Astrofolio identity generator.
const WING_CARD = 'the-twelve.png';
const LEGACY_REGISTRY_CARD_COPY = Object.freeze({
  kicker: 'The Official Registry',
  title: 'Twelve signs. One register.',
  subtitle: 'A read-only catalogue of the twelve official Zodiac records.',
  data: 'Nº 01–12 / 12 · read-only by design',
});
const {
  RU_OG_COPY_DIGEST_INPUT,
  RU_OG_REQUIRED_CARDS,
  RU_OG_ROUTE_CARDS,
  RU_OG_ROUTES,
} = await import(pathToFileURL(resolve(root, 'src/strings/seo.ru.mjs')).href);
const EVENTS_PUBLICATION = await readEventsPublication(root);
// The planets' ingress, station and aspect times as the event pages print
// them: NASA JPL Horizons' (src/lib/nasa-instants.ts), keyed by the engine
// instant a page's anchor keeps.
const NASA_EVENTS = JSON.parse(await readFile(resolve(root, 'src/data/nasa-event-instants.json'), 'utf8'));
const NASA_BY_ENGINE = new Map();
for (const row of NASA_EVENTS.ingresses) for (const at of row.engine) NASA_BY_ENGINE.set(`ingress|${row.body}|${at}`, row.nasa);
for (const row of NASA_EVENTS.stations) for (const at of row.engine) NASA_BY_ENGINE.set(`retrograde|${row.body}|${at}`, row.nasa);
for (const row of NASA_EVENTS.aspects) for (const at of row.engine) NASA_BY_ENGINE.set(`aspect|${row.a}|${row.b}|${row.type}|${at}`, row.nasa);
/** The instant an event page prints: NASA's for a planet's ingress, station or aspect, else the anchor. */
function printedInstant(event) {
  const [a, b] = event.bodies ?? [];
  const key = event.family === 'aspect' ? `aspect|${a}|${b}|${event.subtype}|${event.anchor}` : `${event.family}|${a}|${event.anchor}`;
  return NASA_BY_ENGINE.get(key) ?? event.anchor;
}
const peopleSource = await readFile(resolve(root, 'src/data/people.json'), 'utf8');
const PEOPLE_PILOT = JSON.parse(peopleSource).people;
const identityReviewPeople = peopleFactReview ? reviewedFactPeople(PEOPLE_PILOT)
  : peopleIdentityReview ? reviewedPeople(PEOPLE_PILOT) : null;
const productionOgBefore = peopleIdentityReview ? await productionOgHashes(root) : null;
const identityReviewSources = {};
if (peopleIdentityReview) {
  const sourcePaths = [
    'src/data/people.json', 'scripts/build-og-void.mjs', 'package-lock.json',
    'scripts/people-identity-og-review.mjs', 'tests/visual/browser.mjs',
    'docs/phase5/people-pilot/tools/principal-identities.mjs', 'src/strings/seo.signs.mjs',
    'docs/phase5/people-pilot/source-reviews.json', 'docs/phase5/people-pilot/tools/source-reviews.mjs',
    'public/fonts/eb-garamond-latin-500-normal.woff2',
    'public/fonts/eb-garamond-latin-400-italic.woff2',
    'public/fonts/instrument-sans-latin-wght-normal.woff2',
    'public/fonts/jetbrains-mono-latin-wght-normal.woff2',
    ...new Set(identityReviewPeople.map((person) => `public/assets/zodiac-icons/128/${person.sunSign.slug}.webp`)),
  ];
  for (const path of sourcePaths) identityReviewSources[path] = await fileSha256(resolve(root, path));
  if (identityReviewSources['src/data/people.json'] !== createHash('sha256').update(peopleSource).digest('hex')) {
    throw new Error('People data changed while preparing the review');
  }
}

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? 'playwright-core');
const executablePath =
  process.env.CHROMIUM_PATH ?? (existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : undefined);

// ── Inlined assets ────────────────────────────────────────────────────
const b64 = async (path, mime) =>
  `data:${mime};base64,${(await readFile(resolve(root, path))).toString('base64')}`;

const FONTS = {
  serif500: await b64('public/fonts/eb-garamond-latin-500-normal.woff2', 'font/woff2'),
  serif400: await b64('public/fonts/eb-garamond-latin-400-normal.woff2', 'font/woff2'),
  serifItalic: await b64('public/fonts/eb-garamond-latin-400-italic.woff2', 'font/woff2'),
  sans: await b64('public/fonts/instrument-sans-latin-wght-normal.woff2', 'font/woff2'),
  mono: await b64('public/fonts/jetbrains-mono-latin-wght-normal.woff2', 'font/woff2'),
  ruSerif: await b64('public/fonts/eb-garamond-cyrillic-500-normal.woff2', 'font/woff2'),
  ruSansA: await b64('public/fonts/golos-text-cyr-a.woff2', 'font/woff2'),
  ruSansB: await b64('public/fonts/golos-text-cyr-b.woff2', 'font/woff2'),
  ruMono: await b64('public/fonts/jetbrains-mono-cyrillic-400-500.woff2', 'font/woff2'),
};

const DISCS = {};
for (const s of SIGNS) {
  // The public 128px WebP tier is the canonical art primitive for every new
  // surface. It is deliberately scaled by the card rather than substituted
  // with a glyph, emoji, hue-only dot, or SDK packaging asset.
  DISCS[s.slug] = await b64(`public/assets/zodiac-icons/128/${s.slug}.webp`, 'image/webp');
}

// The Zodiacs plugin's picture, as published (DESIGN.md, "Brand Lockup"); the
// Zodiacs in ChatGPT card shows it as the listing does, never redrawn.
const PLUGIN_LOGO = await b64(ART_PAGE_CARD_PLUGIN_LOGO.src, 'image/png');

// Fomo's own app icon, as published (docs/VENUE-MARKS.md); it identifies the
// app the /fomo/ card is about and is never redrawn or recoloured.
const FOMO_ICON = await b64('public/assets/venues/fomo-official.svg', 'image/svg+xml');
// fomo's eyes alone (the icon's glyph with the tile keyed away), and the two
// store badges as the page shows them.
const FOMO_EYES = await b64('public/assets/fomo/fomo-eyes.png', 'image/png');
const APP_STORE_BADGE = await b64('public/assets/badges/app-store-en.svg', 'image/svg+xml');
const GOOGLE_PLAY_BADGE = await b64('public/assets/badges/google-play-en.png', 'image/png');
// The owner's phone render of Fomo's Verified list, keyed to transparency, used as delivered.
const FOMO_PHONE = await b64('public/assets/fomo/fomo-verified.png', 'image/png');
// The twelve zodiac emoji tiles (Twemoji glyphs, CC-BY 4.0, on the site's own
// gradient tile; see docs/VENUE-MARKS.md), the same files the page's headline
// uses, so the card and the page match.
const TWEMOJI_CODEPOINTS = { aries: '2648', taurus: '2649', gemini: '264a', cancer: '264b', leo: '264c', virgo: '264d', libra: '264e', scorpio: '264f', sagittarius: '2650', capricorn: '2651', aquarius: '2652', pisces: '2653' };
const TWEMOJI = {};
for (const [slug, cp] of Object.entries(TWEMOJI_CODEPOINTS)) TWEMOJI[slug] = await b64(`public/assets/emoji/zodiac/${cp}.svg`, 'image/svg+xml');

// ── Shared chrome ─────────────────────────────────────────────────────
const INK = '#EEF1F7';
const INK2 = '#C6CCDA';
const MUTED = '#8E96AB';
const VOID = '#060709';
const VOID_1 = '#0A0C11';
const HAIR = 'rgba(198, 204, 218, 0.10)';

// ── The brand lockup (DESIGN.md, "Brand Lockup") ───────────────────────
// Every card signs off with the tilted ring and ZODIACS · ORG at 20px in the
// footer row, then the rest of the card's address or line in the data face.
// The lockup's Latin capitals have their own family, so the Russian frame
// draws them in EB Garamond too.
const LOCKUP_FACES = `
  @font-face { font-family: 'EB Garamond Lockup'; font-weight: 400; src: url(${FONTS.serif400}) format('woff2'); }
  @font-face { font-family: 'EB Garamond Lockup'; font-weight: 500; src: url(${FONTS.serif500}) format('woff2'); }`;
const LOCKUP_CSS = `
  .lockup { display: inline-flex; align-items: center; gap: 15px; flex: none; white-space: nowrap; direction: ltr; }
  .lockup svg { display: block; flex: none; overflow: visible; }
  .lockup-name { font-family: 'EB Garamond Lockup', serif; font-weight: 400; font-size: 20px; letter-spacing: 0.2em; line-height: 1; color: ${INK}; }
  .lockup-sep { margin: 0 0.2em; color: ${MUTED}; }
  .lockup-tld { font-weight: 500; color: ${INK2}; }`;
const LOCKUP_HTML = `<span class="lockup">${tiltedRingSvg({ width: 53, className: 'lockup-ring' })}<span class="lockup-name">ZODIACS<span class="lockup-sep">·</span><span class="lockup-tld">ORG</span></span></span>`;

/** A footer line without its leading domain: the path, or the line after its separator. */
function footerRest(footer) {
  return footer.replace(/^zodiacs\.org/u, '').replace(/^\s*(?:—|·)\s*/u, '').trim();
}

/** The footer row: the lockup, then the rest of the line (pre-escaped HTML). */
function lockupFooter(footer, className = 'footer') {
  const rest = footerRest(footer);
  return `<div class="${className}">${LOCKUP_HTML}${rest ? `<span class="footer-rest">${rest}</span>` : ''}</div>`;
}

/**
 * The English frame. `legacyFooter` keeps the earlier address-only footer on
 * the Registry cards whose bytes are pinned: the legacy registry.png and the
 * twelve lot plates the immutable Registry v3 family is built from.
 */
function shell(body, footer, { centered = false, legacyFooter = false, rule = HAIR } = {}) {
  return `<!doctype html>
<html><head><meta charset="utf-8"><style>${legacyFooter ? '' : LOCKUP_FACES}
  @font-face { font-family: 'EB Garamond'; font-weight: 500; src: url(${FONTS.serif500}) format('woff2'); }
  @font-face { font-family: 'EB Garamond'; font-weight: 400; font-style: italic; src: url(${FONTS.serifItalic}) format('woff2'); }
  @font-face { font-family: 'Instrument Sans'; font-weight: 100 900; src: url(${FONTS.sans}) format('woff2'); }
  @font-face { font-family: 'JetBrains Mono'; font-weight: 100 800; src: url(${FONTS.mono}) format('woff2'); }
  * { margin: 0; padding: 0; box-sizing: border-box; }
  html, body { width: 1200px; height: 630px; }
  body {
    background: ${VOID};
    font-family: 'Instrument Sans', sans-serif;
    color: ${INK};
    position: relative;
    overflow: hidden;
  }
  .stage {
    position: absolute;
    inset: 0 88px 96px;
    display: flex;
    align-items: center;
    ${centered ? 'justify-content: center; text-align: center;' : 'justify-content: space-between;'}
    gap: 48px;
  }
  .rule { position: absolute; left: 88px; right: 88px; bottom: 84px; height: 1px; background: ${rule}; }
  .footer {
    position: absolute;
    left: 88px;
    right: 88px;
    bottom: ${legacyFooter ? 40 : 34}px;
    font-family: 'JetBrains Mono', monospace;
    font-size: 19px;
    letter-spacing: 0.06em;
    color: ${MUTED};
    ${legacyFooter ? (centered ? 'text-align: center;' : '') : `display: flex; align-items: center; justify-content: ${centered ? 'center' : 'space-between'}; gap: 28px;`}
  }
  .footer-rest { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }${legacyFooter ? '' : LOCKUP_CSS}
  .kicker {
    font-family: 'EB Garamond', serif;
    font-style: italic;
    font-weight: 400;
    font-size: 30px;
    color: ${INK2};
    display: block;
    margin-bottom: 14px;
  }
  .display {
    font-family: 'EB Garamond', serif;
    font-weight: 500;
    line-height: 1.04;
    letter-spacing: -0.005em;
    font-variant-numeric: oldstyle-figures;
  }
  .sub { font-size: 28px; color: ${INK2}; line-height: 1.45; margin-top: 18px; }
  .data {
    font-family: 'JetBrains Mono', monospace;
    font-size: 20px;
    letter-spacing: 0.04em;
    color: ${MUTED};
    margin-top: 22px;
  }
  .disc { border-radius: 50%; display: block; }
  .left { max-width: 660px; }
</style></head>
<body>
  ${body}
  <div class="rule"></div>
  ${legacyFooter ? `<div class="footer">${footer}</div>` : lockupFooter(footer)}
</body></html>`;
}

/** The twelve canonical sign icons as the sign-less wheel mark. */
function wheelMark(diameter, dot) {
  const r = (diameter - dot) / 2;
  const c = diameter / 2;
  const dots = SIGNS.map((s, i) => {
    const a = (i / 12) * 2 * Math.PI - Math.PI / 2;
    const x = c + r * Math.cos(a) - dot / 2;
    const y = c + r * Math.sin(a) - dot / 2;
    return `<img src="${DISCS[s.slug]}" width="${dot}" height="${dot}" alt=""
      style="position:absolute;left:${x.toFixed(1)}px;top:${y.toFixed(1)}px;width:${dot}px;height:${dot}px;border-radius:50%;display:block" />`;
  }).join('');
  return `<span style="position:relative;display:block;width:${diameter}px;height:${diameter}px">${dots}</span>`;
}

function russianShell(body, footer) {
  return `<!doctype html>
<html lang="ru"><head><meta charset="utf-8"><style>${LOCKUP_FACES}
  @font-face { font-family: 'EB Garamond Cyrillic'; font-weight: 400 500; src: url(${FONTS.ruSerif}) format('woff2'); }
  @font-face { font-family: 'Golos Text'; font-weight: 400 600; src: url(${FONTS.ruSansB}) format('woff2'); }
  @font-face { font-family: 'Golos Text'; font-weight: 400 600; src: url(${FONTS.ruSansA}) format('woff2'); unicode-range: U+0400-04FF; }
  @font-face { font-family: 'JetBrains Mono Cyrillic'; font-weight: 400 500; src: url(${FONTS.ruMono}) format('woff2'); }
  * { margin: 0; padding: 0; box-sizing: border-box; }
  html, body { width: 1200px; height: 630px; }
  body {
    background: ${VOID};
    color: ${INK};
    font-family: 'Golos Text', sans-serif;
    position: relative;
    overflow: hidden;
  }
  .stage {
    position: absolute;
    inset: 0 78px 96px 88px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 44px;
  }
  .left { max-width: 710px; }
  .display {
    font-family: 'EB Garamond Cyrillic', serif;
    font-weight: 500;
    line-height: 1.02;
    letter-spacing: -0.005em;
  }
  .sub {
    max-width: 700px;
    margin-top: 22px;
    color: ${INK2};
    font-size: 24px;
    line-height: 1.42;
  }
  .disc { display: block; border-radius: 50%; }
  .rule { position: absolute; left: 88px; right: 88px; bottom: 84px; height: 1px; background: ${HAIR}; }
  .footer {
    position: absolute;
    left: 88px;
    right: 88px;
    bottom: 34px;
    color: ${MUTED};
    font-family: 'JetBrains Mono Cyrillic', monospace;
    font-size: 18px;
    letter-spacing: 0.04em;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 28px;
  }
  .footer-rest { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }${LOCKUP_CSS}
</style></head><body>
  ${body}
  <div class="rule"></div>
  ${lockupFooter(footer)}
</body></html>`;
}

function russianTitleSize(title) {
  if (title.length > 62) return 49;
  if (title.length > 50) return 54;
  if (title.length > 38) return 60;
  if (title.length > 28) return 66;
  return 76;
}

function russianCard(entry) {
  const title = escapeHtml(entry.title);
  const description = escapeHtml(entry.description);
  const sign = entry.kind === 'sign'
    ? SIGNS.find((candidate) => candidate.slug === entry.slug)
    : null;
  const accent = sign
    ? `<img class="disc" src="${DISCS[sign.slug]}" width="310" height="310"
         style="box-shadow:0 32px 90px ${sign.hue}40" />`
    : wheelMark(258, 23);
  const body = `
  <div class="stage">
    <div class="left">
      <div class="display" style="font-size:${russianTitleSize(entry.title)}px">${title}</div>
      ${sharingRussianCards.has(entry.card) ? '' : `<div class="sub">${description}</div>`}
    </div>
    ${accent}
  </div>`;
  return russianShell(body, `zodiacs.org${escapeHtml(entry.publicPath)}`);
}

const nameSize = (name) => (name.length >= 10 ? 104 : name.length >= 8 ? 118 : 132);
const signName = (sign) => OG_EN.signNames[sign.slug] ?? sign.name;
const format = (template, values) => Object.entries(values).reduce(
  (copy, [name, value]) => copy.replaceAll(`{${name}}`, String(value)),
  template,
);
const escapeHtml = (value) => String(value)
  .replaceAll('&', '&amp;')
  .replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;');

// ── Card renderers ────────────────────────────────────────────────────
function shareCard() {
  const body = `
  <div class="stage">
    <div class="left" style="max-width: 596px;">
      <div class="display" style="font-size: 67px; max-width: 580px;">${OG_EN.share.title}</div>
      <div class="sub" style="font-size: 25px; color: ${MUTED}; max-width: 596px; text-wrap: balance;">${OG_EN.share.subtitle}</div>
    </div>
    ${wheelMark(380, 70)}
  </div>`;
  return shell(body, OG_EN.site);
}

/** /fomo/ — Astrofolio on the Fomo app: the owner's phone render beside the
 *  headline. Wing register on purpose; emitted alone via --only-fomo. */
function fomoCard() {
  const body = `
  <div class="stage">
    <div class="left" style="max-width: 530px; flex: none;">
      <span class="kicker">Astrology in a trading app</span>
      <div class="display" style="font-size: 62px; max-width: 530px;">Trade your zodiac<span style="display:flex;gap:5px;margin:14px 0 12px">${SIGNS.map((s) => `<img src="${TWEMOJI[s.slug]}" width="38" height="38" alt="" style="display:block;width:38px;height:38px" />`).join('')}</span>on the fomo<img src="${FOMO_EYES}" width="512" height="326" alt="" style="display:inline-block;height:0.62em;width:auto;vertical-align:-0.04em;margin-left:0.2em" /> app</div>
      <div class="sub" style="max-width: 530px;">Buy your sign in a few taps and see what your friends are trading. It’s free.</div>
      <div style="display:flex;align-items:center;gap:14px;margin-top:26px">
        <img src="${APP_STORE_BADGE}" alt="" style="display:block;height:54px;width:auto" />
        <img src="${GOOGLE_PLAY_BADGE}" alt="" style="display:block;height:80px;width:auto;margin:-13px" />
      </div>
    </div>
  </div>
  <img src="${FOMO_PHONE}" alt=""
    style="position:absolute;right:36px;top:60px;z-index:2;height:640px;width:auto;filter:drop-shadow(0 34px 70px rgba(0,0,0,.6))" />`;
  return shell(body, 'zodiacs.org/fomo/');
}

/** The thesis page's own card — reference-document register, no consumer
 *  copy. Emitted alone via --only-thesis so the other cards stay put. */
function thesisCard() {
  const body = `
  <div class="stage" style="flex-direction: column; justify-content: center; gap: 40px;">
    ${wheelMark(160, 15)}
    <div>
      <span class="kicker">${OG_EN.thesis.kicker}</span>
      <div class="display" style="font-size: 76px; max-width: 980px;">${OG_EN.thesis.title}</div>
    </div>
  </div>`;
  return shell(body, OG_EN.thesis.footer, { centered: true });
}

function signCard(s) {
  const title = signName(s);
  const body = `
  <div class="stage">
    <div class="left">
      <span class="kicker">${OG_EN.signGuide.kicker}</span>
      <div class="display" style="font-size: ${nameSize(title)}px;">${title}</div>
      <div class="sub" style="max-width: 620px;">${s.essence}</div>
      <div class="data">${s.dates} · ${ELEMENT_LABEL[s.element]} · ${MODALITY_LABEL[s.modality]}</div>
    </div>
    <img class="disc" src="${DISCS[s.slug]}" width="360" height="360"
         style="box-shadow: 0 30px 90px ${s.hue}40;" />
  </div>`;
  return shell(body, `zodiacs.org/${s.slug}/`);
}

// ── The art cards (owner-chosen 2026-10-19, src/lib/og-art-cards.mjs) ──
// Laid out the way each page opens: the hero film's poster or the sign's art
// panel behind the words, in the heroes' own shade, with the names and the
// homepage headline in the display serif and the lockup in the footer row.
// The art arrives as data: URIs read by the --only-art-cards run alone.
const ART = { poster: null, signs: {}, icons: {}, twins: null, clock: null };

/**
 * The homepage: the v6 poster at its cut (HOME_ART_CARD_POSTER,
 * HOME_ART_CARD_CROP), the hero's scrim, its headline bottom left. Where the
 * cut starts left of or above the poster, the picture's edge fades in from
 * the void. The sign discs that come near the words on this card
 * (HOME_ART_CARD_DIMMED) are dimmed where they sit, under a soft round shade
 * that eases out past their rim. A localized homepage's headline steps down
 * until it takes three lines at most (`data-fit-height`).
 */
function artHomeCard(copy = HOME_ART_CARD_COPY, footer = OG_EN.site, { localized = false, locale = 'en' } = {}) {
  const { x, y, width } = HOME_ART_CARD_CROP;
  const scale = 1200 / width;
  const left = Math.max(0, -x * scale);
  const top = Math.max(0, -y * scale);
  const masks = [
    ...(left > 0 ? [`linear-gradient(90deg, transparent ${left}px, #000 ${left + HOME_ART_CARD_FADE}px)`] : []),
    ...(top > 0 ? [`linear-gradient(180deg, transparent ${top}px, #000 ${top + HOME_ART_CARD_FADE}px)`] : []),
  ];
  const mask = masks.length
    ? ` -webkit-mask-image: ${masks.join(', ')}; mask-image: ${masks.join(', ')};${masks.length > 1 ? ' -webkit-mask-composite: source-in; mask-composite: intersect;' : ''}`
    : '';
  const shade = (share) => `rgba(6, 7, 9, ${+(HOME_ART_CARD_DIM * share).toFixed(3)})`;
  const dims = HOME_ART_CARD_DIMMED[locale].map((sign) => {
    const [px, py, pr] = HOME_ART_CARD_DISCS[sign];
    const r = pr * scale;
    const stops = HOME_ART_CARD_DIM_FALLOFF.map(([at, share]) => `${shade(share)} ${+(r * at).toFixed(1)}px`);
    return `radial-gradient(circle at ${+((px - x) * scale).toFixed(1)}px ${+((py - y) * scale).toFixed(1)}px, ${stops.join(', ')})`;
  });
  const body = `
  <div style="position: absolute; inset: 0; background-image: url(${ART.poster}); background-repeat: no-repeat;
    background-size: ${1600 * scale}px ${900 * scale}px; background-position: ${-x * scale}px ${-y * scale}px;${mask}"></div>${dims.length ? `
  <div style="position: absolute; inset: 0; background: ${dims.join(', ')};"></div>` : ''}
  <div style="position: absolute; inset: 0; background: ${[...HOME_ART_CARD_SCRIM, HOME_ART_CARD_TEXT_SHADE].join(', ')};"></div>
  <div style="position: absolute; left: 88px; bottom: 120px; z-index: 2;">
    <div class="display"${localized ? ' data-fit-height="288"' : ''} style="font-size: 96px; line-height: 1; max-width: 520px; text-wrap: balance; text-shadow: 0 2px 28px rgba(6, 7, 9, 0.55);">${escapeHtml(copy.title)}</div>
    <div class="sub" style="margin-top: 22px; font-size: 25px; line-height: 1.42; max-width: 30ch; text-shadow: 0 1px 18px rgba(6, 7, 9, 0.6);">${escapeHtml(copy.subtitle)}</div>
  </div>`;
  return shell(body, footer);
}

/**
 * A sign's card, for its guide or one of its horoscopes: the art panel on the
 * right in the guide hero's shade; on the left the sign's pastel disc, large
 * so it reads when the card is shown small (owner's call, 2026-10-19), then
 * the kicker, the name, the line and the birthday sentence.
 */
function artSignLayout(s, copy, footer, { localized = false } = {}) {
  // The localized heroes carry no kicker, and their lines run longer than the
  // English taglines: the line takes the column's width and steps down until
  // the column fits (`data-fit-column`). The English cards draw as before.
  const kicker = copy.kicker ? `
    <span class="kicker" style="margin: 18px 0 0;">${escapeHtml(copy.kicker)}</span>` : '';
  const line = copy.line ? `
    <div${localized ? ' data-shrink' : ''} style="margin-top: 20px; font-size: ${localized ? 28 : 30}px; line-height: 1.3; letter-spacing: -0.01em; max-width: ${localized ? '100%' : '24ch'}; text-wrap: balance;">${escapeHtml(copy.line)}</div>` : '';
  const body = `
  <img src="${ART.signs[s.slug]}" width="1200" height="800" alt=""
    style="position: absolute; top: 0; right: 0; width: ${SIGN_ART_CARD_ART.width}; height: 100%; object-fit: cover; object-position: ${SIGN_ART_CARD_ART.position};
      filter: ${SIGN_ART_CARD_ART.filter}; -webkit-mask-image: ${SIGN_ART_CARD_ART.mask}; mask-image: ${SIGN_ART_CARD_ART.mask};" />
  <div style="position: absolute; inset: 0; background: ${SIGN_ART_CARD_SHADE.join(', ')};"></div>
  <div${localized ? ' data-fit-column' : ''} style="position: absolute; left: 88px; top: 16px; bottom: 96px; z-index: 2; width: 520px; display: flex; flex-direction: column; justify-content: center;">
    <img src="${ART.icons[s.slug]}" width="${ART_CARD_DISC}" height="${ART_CARD_DISC}" alt=""
      style="display: block; width: ${ART_CARD_DISC}px; height: ${ART_CARD_DISC}px; flex: none;" />${kicker}
    <div class="display" data-fit="440" style="margin-top: ${copy.kicker ? 2 : 18}px; font-size: 112px; line-height: 0.98; white-space: nowrap; width: max-content;">${escapeHtml(copy.name)}</div>${line}
    <div style="margin-top: ${copy.line ? 10 : 20}px; font-size: 21px; line-height: 1.45; color: ${INK2}; max-width: 27ch; text-wrap: balance;">${escapeHtml(copy.sub)}</div>
  </div>`;
  return shell(body, footer);
}

/** A sign guide's card. */
function artSignCard(s) {
  return artSignLayout(s, signArtCardCopy(s.slug), `zodiacs.org/${s.slug}/`);
}

/** One of a sign's horoscope pages, in the sign card's layout. */
function artHoroscopeCard(s, surface) {
  if (surface.key === 'year') return artYearMomentCard(s);
  const route = surface.suffix ? `${s.slug}/${surface.suffix}/` : `${s.slug}/`;
  return artSignLayout(s, horoscopeArtCardCopy(s.slug, surface.key), `zodiacs.org/horoscopes/${route}`);
}

/**
 * A sign's 2027 horoscope: the sign card's art, disc and name, with the name a
 * step smaller to make room for the date of the sign's biggest moment of the
 * year, which is the largest line under it and takes the sign's own hue. The
 * date is a UTC day and says so.
 */
function artYearMomentCard(s) {
  const copy = yearMomentCardCopy(s.slug);
  const body = `
  <img src="${ART.signs[s.slug]}" width="1200" height="800" alt=""
    style="position: absolute; top: 0; right: 0; width: ${SIGN_ART_CARD_ART.width}; height: 100%; object-fit: cover; object-position: ${SIGN_ART_CARD_ART.position};
      filter: ${SIGN_ART_CARD_ART.filter}; -webkit-mask-image: ${SIGN_ART_CARD_ART.mask}; mask-image: ${SIGN_ART_CARD_ART.mask};" />
  <div style="position: absolute; inset: 0; background: ${SIGN_ART_CARD_SHADE.join(', ')};"></div>
  <div style="position: absolute; left: 88px; top: 16px; bottom: 96px; z-index: 2; width: 520px; display: flex; flex-direction: column; justify-content: center;">
    <div style="display: flex; align-items: center; gap: 24px;">
      <img src="${ART.icons[s.slug]}" width="104" height="104" alt="" style="display: block; width: 104px; height: 104px; flex: none;" />
      <div class="display" data-fit="370" style="font-size: 92px; line-height: 0.98; white-space: nowrap; width: max-content;">${escapeHtml(copy.name)}</div>
    </div>
    <span class="kicker" style="margin: 34px 0 0;">${escapeHtml(copy.kicker)}</span>
    <div style="display: flex; align-items: baseline; gap: 14px; margin-top: 2px;">
      <div class="display" style="font-size: 78px; line-height: 1.02; white-space: nowrap; color: ${s.hue}; font-variant-numeric: lining-nums;">${escapeHtml(copy.date)}</div>
      <span style="font-family: 'JetBrains Mono', monospace; font-size: 19px; letter-spacing: 0.06em; color: ${MUTED};">UTC</span>
    </div>
    <div style="margin-top: 16px; font-size: 30px; line-height: 1.3; letter-spacing: -0.01em; max-width: 420px; text-wrap: balance;">${escapeHtml(copy.line)}</div>
    <div style="margin-top: 12px; font-size: 22px; line-height: 1.42; color: ${INK2}; max-width: 30ch; text-wrap: balance;">${escapeHtml(copy.sub)}</div>
  </div>`;
  return shell(body, `zodiacs.org/horoscopes/${s.slug}/2027/`);
}

/** A localized sign guide's card, in its guide's words. */
function localizedSignCard(s, locale) {
  return artSignLayout(s, localizedSignArtCardCopy(s.slug, locale), `zodiacs.org/${locale}/${s.slug}/`, { localized: true });
}

/** A localized daily horoscope's card. */
function localizedHoroscopeCard(s, locale) {
  return artSignLayout(s, localizedHoroscopeArtCardCopy(s.slug, locale), `zodiacs.org/${locale}/horoscopes/${s.slug}/`, { localized: true });
}

/**
 * The chart twins page's card (owner-chosen 2026-11-26): the page's painting
 * of the twin cameos on the right, fading in from the left and up from the
 * bottom under the sign cards' kind of shade; on the left a small Sun disc in
 * Leo's hue and a Moon disc in Cancer's, the kicker, the headline on two
 * lines and the line, with the lockup in the footer row.
 */
function artChartTwinsCard(copy = CHART_TWINS_ART_CARD_COPY) {
  const art = CHART_TWINS_ART_CARD_ART;
  const { size, sun, moon } = CHART_TWINS_ART_CARD_DISCS;
  const sunDisc = `<svg width="${size}" height="${size}" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="46" fill="${sun}"/><circle cx="50" cy="50" r="30" fill="none" stroke="${VOID}" stroke-width="5"/><circle cx="50" cy="50" r="6" fill="${VOID}"/></svg>`;
  const moonDisc = `<svg width="${size}" height="${size}" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="46" fill="${moon}"/><path d="M57 24 A27 27 0 1 0 57 76 A20 27 0 1 1 57 24 Z" fill="${VOID}"/></svg>`;
  const [first, ...rest] = copy.title.split(' ');
  const last = rest.pop();
  const title = `${escapeHtml([first, ...rest].join(' '))}<br>${escapeHtml(last ?? '')}`;
  const body = `
  <img src="${ART.twins}" width="1200" height="800" alt=""
    style="position: absolute; top: ${art.top}px; left: ${art.left}px; width: ${art.width}px; height: ${art.height}px; filter: ${art.filter};
      -webkit-mask-image: ${art.mask}; -webkit-mask-composite: source-in; mask-image: ${art.mask}; mask-composite: intersect;" />
  <div style="position: absolute; inset: 0; background: ${CHART_TWINS_ART_CARD_SHADE.join(', ')};"></div>
  <div style="position: absolute; left: 88px; top: 16px; bottom: 96px; width: 520px; z-index: 2; display: flex; flex-direction: column; justify-content: center;">
    <div style="display: flex; align-items: center; gap: 14px;">${sunDisc}${moonDisc}</div>
    <span class="kicker" style="margin: 22px 0 0;">${escapeHtml(copy.kicker)}</span>
    <div class="display" style="font-size: 104px; margin-top: 6px; line-height: 0.96;">${title}</div>
    <div class="sub" style="margin-top: 22px; font-size: 25px; line-height: 1.4; max-width: 21ch; text-wrap: balance;">${escapeHtml(copy.line)}</div>
  </div>`;
  return shell(body, 'zodiacs.org/chart-twins/');
}

/**
 * The thesis's card (owner-chosen 2026-11-27): the page's painting of the old
 * astronomical clock on the right, fading in from the left under its shade;
 * on the left the twelve sign discs in a row, Aries to Pisces, the film's
 * first sentence as the kicker, the headline on two lines and the film's
 * second sentence as the line, with the lockup in the footer row.
 */
function artThesisCard(copy = THESIS_ART_CARD_COPY) {
  const art = THESIS_ART_CARD_ART;
  const { size, gap } = THESIS_ART_CARD_DISCS;
  const discs = SIGNS.map((s) => `<img src="${DISCS[s.slug]}" width="${size}" height="${size}" alt="" class="disc" style="width: ${size}px; height: ${size}px;" />`).join('');
  const words = copy.title.split(' ');
  const last = words.pop();
  const title = `${escapeHtml(words.join(' '))}<br>${escapeHtml(last ?? '')}`;
  const body = `
  <img src="${ART.clock}" width="1280" height="720" alt=""
    style="position: absolute; top: ${art.top}px; left: ${art.left}px; width: ${art.width}px; height: ${art.height}px; filter: ${art.filter};
      -webkit-mask-image: ${art.mask}; mask-image: ${art.mask};" />
  <div style="position: absolute; inset: 0; background: ${THESIS_ART_CARD_SHADE.join(', ')};"></div>
  <div style="position: absolute; left: 88px; top: 10px; bottom: 96px; width: 560px; z-index: 2; display: flex; flex-direction: column; justify-content: center;">
    <div style="display: flex; align-items: center; gap: ${gap}px;">${discs}</div>
    <span class="kicker" style="margin: 24px 0 0;">${escapeHtml(copy.kicker)}</span>
    <div class="display" style="font-size: 108px; margin-top: 10px; line-height: 0.95;">${title}</div>
    <div class="sub" style="margin-top: 24px; font-size: 26px; line-height: 1.4; max-width: 22ch; text-wrap: balance;">${escapeHtml(copy.line)}</div>
  </div>`;
  return shell(body, 'zodiacs.org/thesis/');
}

/**
 * The chart twins card in another language (2026-11-26), in the English
 * card's layout and words from og-art-cards.locales.mjs, with the localized
 * route in the footer. A headline line longer than the column steps the
 * headline down (`data-fit`), and the line steps down until the column fits
 * (`data-fit-column`). The Russian card sets its words in the Russian cards'
 * faces (EB Garamond Cyrillic and Golos Text, with the Latin faces for the
 * punctuation the Cyrillic subsets leave out) in the Russian frame. The
 * English card above draws as published.
 */
function localizedChartTwinsCard(locale) {
  const copy = chartTwinsArtCardCopy(locale);
  const art = CHART_TWINS_ART_CARD_ART;
  const { size, sun, moon } = CHART_TWINS_ART_CARD_DISCS;
  const sunDisc = `<svg width="${size}" height="${size}" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="46" fill="${sun}"/><circle cx="50" cy="50" r="30" fill="none" stroke="${VOID}" stroke-width="5"/><circle cx="50" cy="50" r="6" fill="${VOID}"/></svg>`;
  const moonDisc = `<svg width="${size}" height="${size}" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="46" fill="${moon}"/><path d="M57 24 A27 27 0 1 0 57 76 A20 27 0 1 1 57 24 Z" fill="${VOID}"/></svg>`;
  const words = copy.title.split(' ');
  const last = words.pop();
  const title = `${escapeHtml(words.join(' '))}<br>${escapeHtml(last ?? '')}`;
  const russian = locale === 'ru';
  const faces = russian ? `<style>
    @font-face { font-family: 'Instrument Sans'; font-weight: 100 900; src: url(${FONTS.sans}) format('woff2'); }
    @font-face { font-family: 'JetBrains Mono'; font-weight: 100 800; src: url(${FONTS.mono}) format('woff2'); }
    .footer { font-family: 'JetBrains Mono Cyrillic', 'JetBrains Mono', monospace; }
    .twins-kicker { font-family: 'EB Garamond Cyrillic', 'EB Garamond Lockup', serif; font-weight: 500; font-size: 30px; color: ${INK2}; }
    .twins-title { font-family: 'EB Garamond Cyrillic', 'EB Garamond Lockup', serif; font-weight: 500; letter-spacing: -0.005em; }
    .twins-line { font-family: 'Golos Text', 'Instrument Sans', sans-serif; color: ${INK2}; }
  </style>` : '';
  const kicker = russian ? 'twins-kicker' : 'kicker';
  const display = russian ? 'twins-title' : 'display';
  const line = russian ? 'twins-line' : 'sub';
  const body = `${faces}
  <img src="${ART.twins}" width="1200" height="800" alt=""
    style="position: absolute; top: ${art.top}px; left: ${art.left}px; width: ${art.width}px; height: ${art.height}px; filter: ${art.filter};
      -webkit-mask-image: ${art.mask}; -webkit-mask-composite: source-in; mask-image: ${art.mask}; mask-composite: intersect;" />
  <div style="position: absolute; inset: 0; background: ${CHART_TWINS_ART_CARD_SHADE.join(', ')};"></div>
  <div data-fit-column style="position: absolute; left: 88px; top: 16px; bottom: 96px; width: 520px; z-index: 2; display: flex; flex-direction: column; justify-content: center;">
    <div style="display: flex; align-items: center; gap: 14px; flex: none;">${sunDisc}${moonDisc}</div>
    <span class="${kicker}" style="display: block; margin: 22px 0 0;">${escapeHtml(copy.kicker)}</span>
    <div class="${display}" data-fit="${CHART_TWINS_TITLE_MEASURE}" style="font-size: 104px; margin-top: 6px; line-height: 0.96; white-space: nowrap; width: max-content;">${title}</div>
    <div class="${line}" data-shrink style="margin-top: 22px; font-size: 25px; line-height: 1.4; max-width: 400px; text-wrap: balance;">${escapeHtml(copy.line)}</div>
  </div>`;
  const footer = `zodiacs.org${chartTwinsRoute(locale)}`;
  return russian ? russianShell(body, footer) : shell(body, footer);
}

/**
 * The widest a localized headline line may run, in px: as far as the English
 * card's "Your chart" reaches, short of the first cameo's frame.
 */
const CHART_TWINS_TITLE_MEASURE = 430;

/** A chart twins page's address: /chart-twins/, or /es/chart-twins/. */
const chartTwinsRoute = (locale) => (locale === 'en' ? '/chart-twins/' : `/${locale}/chart-twins/`);

/**
 * Steps a long name down until it fits its measure (`data-fit`, px), a
 * localized headline until it fits its height (`data-fit-height`, px), and a
 * localized card's line (`data-shrink`) until its column fits, once the fonts
 * are in.
 */
function fitArtNames() {
  for (const name of document.querySelectorAll('[data-fit]')) {
    const room = Number(name.dataset.fit);
    const size = Number.parseFloat(getComputedStyle(name).fontSize);
    if (name.scrollWidth > room) name.style.fontSize = `${Math.floor((size * room) / name.scrollWidth)}px`;
  }
  for (const block of document.querySelectorAll('[data-fit-height]')) {
    const room = Number(block.dataset.fitHeight);
    let size = Number.parseFloat(getComputedStyle(block).fontSize);
    while (block.getBoundingClientRect().height > room + 0.5 && size > 60) {
      size -= 2;
      block.style.fontSize = `${size}px`;
    }
  }
  for (const column of document.querySelectorAll('[data-fit-column]')) {
    const line = column.querySelector('[data-shrink]');
    if (!line) continue;
    let size = Number.parseFloat(getComputedStyle(line).fontSize);
    while (column.scrollHeight > column.clientHeight + 0.5 && size > 22) {
      size -= 1;
      line.style.fontSize = `${size}px`;
    }
  }
}

// ── The art page cards (owner-delegated decisions, 2026-11-27) ─────────
// One layout (artPageLayout) for the tool, hub and guide pages that open on a
// painting of their own, the 78 sign pairs, the 29 cusp birthdays and the 12
// Chinese zodiac animals; the data (art, accent, words, alt text) lives in
// src/lib/og-art-cards.mjs. The paintings arrive as data: URIs, read by the
// runs that draw these families alone (loadPaintings).
const PAINTINGS = {};
const HUE = Object.fromEntries(SIGNS.map((s) => [s.slug, s.hue]));

/** Reads each painting once, as a data: URI. */
async function loadPaintings(sources) {
  for (const src of sources) {
    if (PAINTINGS[src]) continue;
    const mime = src.endsWith('.webp') ? 'image/webp' : 'image/jpeg';
    PAINTINGS[src] = await b64(src, mime);
  }
}

/**
 * A painting placed so its point (fx, fy) lands on the card's (cx, cy) at
 * `scale`, inside a layer that fades in from the left (fade[0] to fade[1]
 * px) and out above the footer row, so the page's path stays legible.
 */
function paintingLayer(art) {
  const width = art.width * art.scale;
  const height = art.height * art.scale;
  const left = art.cx - art.fx * art.scale;
  const top = art.cy - art.fy * art.scale;
  const mask = `linear-gradient(90deg, transparent 0, transparent ${art.fade[0]}px, #000 ${art.fade[1]}px), linear-gradient(0deg, transparent 0, transparent 40px, #000 150px)`;
  return `<div style="position: absolute; inset: 0; -webkit-mask-image: ${mask}; -webkit-mask-composite: source-in; mask-image: ${mask}; mask-composite: intersect;">
    <img src="${PAINTINGS[art.src]}" alt="" style="position: absolute; left: ${left.toFixed(1)}px; top: ${top.toFixed(1)}px; width: ${width.toFixed(1)}px; height: ${height.toFixed(1)}px; filter: ${art.filter};" />
  </div>`;
}

const shadeLayer = (extra = [], shade = ART_PAGE_CARD_SHADE) => `<div style="position: absolute; inset: 0; background: ${[...extra, ...shade].join(', ')};"></div>`;

/** The marks above the kicker, drawn in the sign hues or from the canonical sign discs. */
function ringOf12(size) {
  const c = size / 2;
  return SIGNS.map((s, i) => {
    const a = -Math.PI / 2 + (i * Math.PI) / 6;
    return `<circle cx="${(c + c * 0.8 * Math.cos(a)).toFixed(2)}" cy="${(c + c * 0.8 * Math.sin(a)).toFixed(2)}" r="${(size * 0.085).toFixed(2)}" fill="${s.hue}"/>`;
  }).join('');
}
const svgDisc = (size, hue, inner) => `<svg width="${size}" height="${size}" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="46" fill="${hue}"/>${inner}</svg>`;
const ACCENT_MARKS = {
  wheel: (size = 64) => `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" aria-hidden="true">${ringOf12(size)}</svg>`,
  twoWheels: (size = 64) => `<svg width="${size * 1.62}" height="${size}" viewBox="0 0 ${size * 1.62} ${size}" aria-hidden="true">${ringOf12(size)}<g transform="translate(${size * 0.62} 0)">${ringOf12(size)}</g></svg>`,
  sun: (size = 64, hue = HUE.leo) => svgDisc(size, hue, `<circle cx="50" cy="50" r="30" fill="none" stroke="${VOID}" stroke-width="5"/><circle cx="50" cy="50" r="6" fill="${VOID}"/>`),
  moon: (size = 64, hue = HUE.cancer) => svgDisc(size, hue, `<path d="M57 24 A27 27 0 1 0 57 76 A20 27 0 1 1 57 24 Z" fill="${VOID}"/>`),
  rising: (size = 64, hue = HUE.libra) => svgDisc(size, hue, `<path d="M33 62 A17 17 0 0 1 67 62" fill="none" stroke="${VOID}" stroke-width="5"/><line x1="20" y1="64" x2="80" y2="64" stroke="${VOID}" stroke-width="5" stroke-linecap="round"/><line x1="50" y1="26" x2="50" y2="36" stroke="${VOID}" stroke-width="5" stroke-linecap="round"/>`),
  saturn: (size = 64, hue = HUE.capricorn) => svgDisc(size, hue, `<circle cx="50" cy="50" r="15" fill="${VOID}"/><ellipse cx="50" cy="50" rx="31" ry="10" fill="none" stroke="${VOID}" stroke-width="5" transform="rotate(-20 50 50)"/>`),
};

/** Eight phases, new to new, the lit part in Cancer's hue (the Moon's sign). */
function phaseRow(size = 34, gap = 10) {
  const lit = HUE.cancer;
  const fractions = [0, 0.25, 0.5, 0.75, 1, 0.75, 0.5, 0.25];
  return `<div style="display: flex; gap: ${gap}px;">${fractions.map((f, i) => {
    const r = 46;
    const wx = Math.abs(1 - 2 * f) * r;
    const waxing = i < 5;
    let lit_ = '';
    if (f === 1) lit_ = `<circle cx="50" cy="50" r="${r}" fill="${lit}"/>`;
    else if (f > 0) {
      const sweepOuter = waxing ? 1 : 0;
      const sweepInner = f < 0.5 ? (waxing ? 0 : 1) : (waxing ? 1 : 0);
      lit_ = `<path d="M50 4 A${r} ${r} 0 0 ${sweepOuter} 50 96 A${wx} ${r} 0 0 ${sweepInner} 50 4 Z" fill="${lit}"/>`;
    }
    return `<svg width="${size}" height="${size}" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="46" fill="none" stroke="rgba(198,204,218,0.42)" stroke-width="4"/>${lit_}</svg>`;
  }).join('')}</div>`;
}

/** A planet's path along the ecliptic with its retrograde loop. */
const retroLoop = (hue) => `<svg width="168" height="60" viewBox="0 0 168 60" fill="none" aria-hidden="true">
    <path d="M4 44 C 40 40, 66 34, 92 26 C 118 18, 120 46, 100 44 C 82 42, 96 22, 124 20 C 140 19, 152 18, 164 16" stroke="${hue}" stroke-width="3.2" stroke-linecap="round"/>
    <circle cx="164" cy="16" r="7" fill="${hue}"/></svg>`;

/** Canonical sign discs in a row (the icons' 128px tier). */
const signDiscRow = (slugs, size, gap) => `<div style="display: flex; gap: ${gap}px;">${slugs.map((slug) => `<img src="${DISCS[slug]}" width="${size}" height="${size}" alt="" class="disc" style="width: ${size}px; height: ${size}px;" />`).join('')}</div>`;

function accentMark(accent) {
  if (!accent) return '';
  switch (accent.kind) {
    case 'wheel': return ACCENT_MARKS.wheel();
    case 'twoWheels': return ACCENT_MARKS.twoWheels();
    case 'sun': return ACCENT_MARKS.sun();
    case 'rising': return ACCENT_MARKS.rising();
    case 'saturn': return ACCENT_MARKS.saturn();
    case 'bigThree': return ACCENT_MARKS.sun() + ACCENT_MARKS.moon() + ACCENT_MARKS.rising();
    case 'phases': return phaseRow(accent.size, accent.gap);
    case 'retrograde': return retroLoop(HUE[accent.sign]);
    case 'signDiscs': return signDiscRow(SIGNS.map((s) => s.slug), THESIS_ART_CARD_DISCS.size, THESIS_ART_CARD_DISCS.gap);
    case 'pair': return signDiscRow(accent.signs, ART_PAGE_CARD_ACCENT, 14);
    case 'pluginLogo': return `<img src="${PLUGIN_LOGO}" width="${ART_PAGE_CARD_PLUGIN_LOGO.size}" height="${ART_PAGE_CARD_PLUGIN_LOGO.size}" alt="" style="display: block; width: ${ART_PAGE_CARD_PLUGIN_LOGO.size}px; height: ${ART_PAGE_CARD_PLUGIN_LOGO.size}px;" />`;
    default: throw new Error(`accentMark: unknown accent ${accent.kind}`);
  }
}

/**
 * The one layout: the art behind, then on the left the accent, the kicker, the
 * headline (its lines in `title`, stepped down by fitArtPageCard until its
 * widest line fits `fit` px) and the line, with the lockup in the footer row.
 */
function artPageLayout({ art, accent, kicker, title, line, size = 104, fit = 500, lineCh = 23, route }) {
  const mark = accent ? `<div style="display: flex; align-items: center; gap: 14px; flex: none;">${accentMark(accent)}</div>` : '';
  const body = `${art}
  <div data-art-column style="position: absolute; left: 88px; top: 14px; bottom: 96px; width: 540px; z-index: 2; display: flex; flex-direction: column; justify-content: center;">
    ${mark}
    <span class="kicker" style="margin: ${accent ? 22 : 0}px 0 0;">${escapeHtml(kicker)}</span>
    <div class="display" data-fit-width="${fit}" style="font-size: ${size}px; margin-top: 6px; line-height: 0.96; white-space: nowrap; width: max-content; font-variant-numeric: lining-nums;">${title.map(escapeHtml).join('<br>')}</div>
    <div class="sub" style="margin-top: 22px; font-size: 25px; line-height: 1.4; max-width: ${lineCh}ch; text-wrap: balance;">${escapeHtml(line)}</div>
  </div>`;
  return shell(body, `zodiacs.org${route}`);
}

/** A single page's card. */
function artPageCard(key) {
  const spec = artPageCardSpec(key);
  return artPageLayout({ ...spec, art: `${paintingLayer(spec.art)}${shadeLayer()}`, route: spec.routes[0] });
}

/** The same orbit illustration as the page, with the established zodiac order for the card. */
function pairArtPageCard(slug) {
  const copy = pairArtCardCopy(slug);
  const [left, right] = pairArtLeftToRight(slug);
  const hue = (key) => SIGNS.find((sign) => sign.slug === key).hue;
  const { svg, discs } = pairOrbits(left, right);
  const art = `<div style="position:absolute;left:505px;top:95px;width:721px;--a:${hue(left)};--b:${hue(right)}">
    ${svg}
    ${discs.map(({ slug, style }) => `<img src="${DISCS[slug]}" alt="" style="${style}"/>`).join('')}
  </div>`;
  return artPageLayout({ ...copy, art, route: `/compatibility/${slug}/` });
}

/** A cusp birthday page's card: the birthday hub's candles and the two signs' discs. */
function birthdayArtPageCard(slug) {
  const copy = birthdayArtCardCopy(slug);
  return artPageLayout({ ...copy, art: `${paintingLayer(BIRTHDAY_ART_CARD_ART)}${shadeLayer()}`, accent: { kind: 'pair', signs: [copy.a, copy.b] }, route: `/birthday/${slug}/` });
}

/** A Chinese zodiac animal page's card, on the animal's own painting. */
function chineseZodiacArtPageCard(slug) {
  const animal = CHINESE_ZODIAC_ART_CARD_ANIMALS.find((entry) => entry.slug === slug);
  const copy = chineseZodiacArtCardCopy(slug);
  return artPageLayout({ ...copy, art: `${paintingLayer(animal.art)}${shadeLayer()}`, accent: null, route: `/learn/chinese-zodiac/${slug}/` });
}

/**
 * Steps each art page card's headline down by 2 px until its widest line fits
 * its measure (`data-fit-width`), then fails the card if the column runs out
 * of the space above the footer row.
 */
function fitArtPageCard() {
  for (const title of document.querySelectorAll('[data-fit-width]')) {
    const room = Number(title.dataset.fitWidth);
    let size = Number.parseFloat(getComputedStyle(title).fontSize);
    while (title.getBoundingClientRect().width > room && size > 40) {
      size -= 2;
      title.style.fontSize = `${size}px`;
    }
  }
  for (const column of document.querySelectorAll('[data-art-column]')) {
    const children = [...column.children];
    const first = children[0].getBoundingClientRect();
    const last = children[children.length - 1].getBoundingClientRect();
    if (first.top < 8 || last.bottom > 630 - 96) throw new Error(`art page card column overflows (${Math.round(first.top)} to ${Math.round(last.bottom)})`);
  }
}

/** Every file the English art cards' ceiling counts: the cards in use and the replaced ones kept published. */
const ENGLISH_ART_CARD_FILES = () => [...ART_CARDS, ...REPLACED_ART_PAGE_CARDS, REPLACED_CHART_TWINS_ART_CARD, ...REPLACED_HOME_ART_CARDS, ...REPLACED_SIGN_PAINTING_ART_CARDS];
/** Every file the localized art cards' ceiling counts, the same way. */
const LOCALIZED_ART_CARD_FILES = () => [...LOCALIZED_ART_CARDS, ...REPLACED_LOCALIZED_HOME_ART_CARDS, ...REPLACED_LOCALIZED_CHART_TWINS_ART_CARDS, ...REPLACED_LOCALIZED_SIGN_PAINTING_ART_CARDS];
/** Every file the v10 folder's ceiling counts: the cards on the Vespro paintings, English and localized. */
const SIGN_PAINTING_ART_CARD_FILES = () => [...SIGN_PAINTING_ART_CARDS];
/** Fails the run when the files a ceiling counts weigh more than it. */
async function holdToCeiling(label, paths, ceiling) {
  let total = 0;
  for (const path of paths) total += (await readFile(resolve(root, `public${path}`))).length;
  if (total > ceiling) throw new Error(`${label}: ${(total / 1024 / 1024).toFixed(2)}MiB, over the ${ceiling / 1024 / 1024}MiB ceiling`);
  console.log(`  ${label}: ${(total / 1024 / 1024).toFixed(2)}MiB of ${ceiling / 1024 / 1024}MiB`);
}

/**
 * The art page card families, each with its cards, its paintings, its JPEG
 * quality and its ceiling (the single page cards count toward the English art
 * cards' ceiling with the rest of ART_CARDS).
 */
const ART_PAGE_FAMILIES = {
  page: {
    flag: '--only-art-page-cards',
    label: 'single page',
    cards: () => ART_PAGE_CARD_KEYS.map((key) => [artPageCardSpec(key).card, () => artPageCard(key)]),
    paintings: () => ART_PAGE_CARD_KEYS.map((key) => artPageCardSpec(key).art.src),
    quality: ART_PAGE_CARD_QUALITY.page,
    // The cards the 2026-11-28 redraw replaced, the chart twins card the
    // 2026-12-03 redraw replaced, the 2026-10-19 homepage card and the cards
    // on the earlier sign paintings stay published in the same folder and
    // count toward its ceiling.
    ceiling: () => [ENGLISH_ART_CARD_FILES(), ART_CARDS_MAX_TOTAL_BYTES],
  },
  pair: {
    flag: '--only-pair-art-cards',
    label: 'sign pair',
    cards: () => PAIR_SLUGS.map((slug) => [pairArtCard(slug), () => pairArtPageCard(slug)]),
    paintings: () => [],
    quality: ART_PAGE_CARD_QUALITY.pair,
    ceiling: () => [PAIR_ART_CARDS, ORBIT_PAIR_MAX_TOTAL_BYTES],
  },
  birthday: {
    flag: '--only-birthday-art-cards',
    label: 'cusp birthday',
    cards: () => BIRTHDAY_CUSP_DATES.map((date) => [birthdayArtCard(date.slug), () => birthdayArtPageCard(date.slug)]),
    paintings: () => [BIRTHDAY_ART_CARD_ART.src],
    quality: ART_PAGE_CARD_QUALITY.birthday,
    ceiling: () => [[...BIRTHDAY_CUSP_DATES.map((date) => birthdayArtCard(date.slug)), ...REPLACED_BIRTHDAY_ART_CARDS], BIRTHDAY_ART_CARDS_MAX_TOTAL_BYTES],
  },
  chineseZodiac: {
    flag: '--only-chinese-zodiac-art-cards',
    label: 'Chinese zodiac animal',
    cards: () => CHINESE_ZODIAC_ART_CARD_ANIMALS.map((animal) => [chineseZodiacArtCard(animal.slug), () => chineseZodiacArtPageCard(animal.slug)]),
    paintings: () => CHINESE_ZODIAC_ART_CARD_ANIMALS.map((animal) => animal.art.src),
    quality: ART_PAGE_CARD_QUALITY.chineseZodiac,
    ceiling: () => [CHINESE_ZODIAC_ART_CARD_ANIMALS.map((animal) => chineseZodiacArtCard(animal.slug)), CHINESE_ZODIAC_ART_CARDS_MAX_TOTAL_BYTES],
  },
};

/**
 * Whether a family of cards is drawn on the sign paintings of 2026-12-09
 * (SIGN_PAINTING_REDRAWN). A family that is not is still published on the
 * earlier paintings, under its plain names, and cannot be drawn again:
 * public/assets/sign-art/ now holds the new paintings, so a redraw would put
 * new art under the published names. Every run that could draw such a family
 * leaves its files alone and says so.
 * @param {keyof typeof SIGN_PAINTING_REDRAWN} family
 * @param {string} label
 */
function onNewPaintings(family, label) {
  if (SIGN_PAINTING_REDRAWN[family]) return true;
  console.log(`  ${label}: kept as published (on the earlier sign paintings; a redraw would replace their art)`);
  return false;
}

/**
 * Draws one art page card family, or only the cards named in `only` (their
 * paths), and holds it to the per-card budget and its family's ceiling.
 */
async function renderArtPageFamily(name, only = null) {
  const family = ART_PAGE_FAMILIES[name];
  await loadPaintings(family.paintings());
  let written = 0;
  const cards = family.cards().filter(([path]) => !only || only.has(path));
  for (const [path, html] of cards) {
    const raw = await capture(await html(), fitArtPageCard);
    const bytes = await sharp(raw).jpeg({ quality: family.quality, mozjpeg: true }).toBuffer();
    if (bytes.length > ART_CARD_MAX_BYTES) throw new Error(`${path}: ${bytes.length} bytes, over the ${ART_CARD_MAX_BYTES}-byte budget`);
    const output = resolve(root, `public${path}`);
    await mkdir(dirname(output), { recursive: true });
    await writeFile(output, bytes);
    written += bytes.length;
  }
  const [members, ceiling] = family.ceiling();
  let total = 0;
  for (const path of members) total += (await readFile(resolve(root, `public${path}`))).length;
  if (total > ceiling) throw new Error(`${family.label} art cards: ${total} bytes, over the ${ceiling}-byte ceiling`);
  console.log(`  ${cards.length} ${family.label} art cards, ${(written / 1024).toFixed(0)}KB (ceiling ${(total / 1024 / 1024).toFixed(2)} of ${(ceiling / 1024 / 1024).toFixed(0)}MiB)`);
  return { count: cards.length, written };
}

/**
 * Your 2027 sky's card (OG_EN.yearSky): the page opens on its headline and
 * lede with no art, so the card is the headline in the display serif and a
 * plain line on the left, and on the right the year's wheel, the twelve
 * pastel sign discs (the 400px tier, drawn at YEAR_SKY_DISC) on a hairline
 * orbit, Aries at the top. The footer carries the brand's own lockup.
 */
const YEAR_SKY_WHEEL = 432;
const YEAR_SKY_DISC = 78;
function yearSkyCard(copy = OG_EN.yearSky) {
  const r = (YEAR_SKY_WHEEL - YEAR_SKY_DISC) / 2;
  const c = YEAR_SKY_WHEEL / 2;
  const discs = SIGNS.map((s, i) => {
    const a = (i / 12) * 2 * Math.PI - Math.PI / 2;
    const x = c + r * Math.cos(a) - YEAR_SKY_DISC / 2;
    const y = c + r * Math.sin(a) - YEAR_SKY_DISC / 2;
    return `<img src="${ART.icons[s.slug]}" width="${YEAR_SKY_DISC}" height="${YEAR_SKY_DISC}" alt=""
      style="position: absolute; left: ${x.toFixed(1)}px; top: ${y.toFixed(1)}px; width: ${YEAR_SKY_DISC}px; height: ${YEAR_SKY_DISC}px; display: block;" />`;
  }).join('');
  const orbit = (inset, alpha) => `<div style="position: absolute; inset: ${inset}px; border-radius: 50%; border: 1px solid rgba(198, 204, 218, ${alpha});"></div>`;
  const body = `
  <div style="position: absolute; left: 88px; top: 0; bottom: 96px; width: 560px; display: flex; flex-direction: column; justify-content: center; z-index: 2;">
    <div class="display" style="font-size: 112px; line-height: 0.98; letter-spacing: -0.01em;">${escapeHtml(copy.title)}</div>
    <div style="margin-top: 28px; font-size: 29px; line-height: 1.38; letter-spacing: -0.01em; color: ${INK2}; max-width: 22ch; text-wrap: balance;">${escapeHtml(copy.line)}</div>
  </div>
  <div style="position: absolute; right: 88px; top: ${Math.round((534 - YEAR_SKY_WHEEL) / 2) + 4}px; width: ${YEAR_SKY_WHEEL}px; height: ${YEAR_SKY_WHEEL}px;">
    ${orbit(YEAR_SKY_DISC / 2, 0.16)}${orbit(YEAR_SKY_DISC + 44, 0.08)}${discs}
  </div>`;
  return shell(body, `zodiacs.org${copy.path}`);
}

/**
 * The good day finder's card (OG_EN.goodDays): its headline and a line on the
 * left, and on the right a month of hairline day cells, five weeks of seven,
 * with three days marked by pastel sign discs (the 400px tier), as the page
 * marks the best days in a window. The footer carries the brand's own lockup.
 */
const GOOD_DAYS_CELL = 58;
const GOOD_DAYS_GAP = 8;
const GOOD_DAYS_MARKED = [[1, 3, 'taurus'], [2, 5, 'libra'], [4, 1, 'leo']];
function goodDaysCard(copy = OG_EN.goodDays) {
  const cells = [];
  for (let row = 0; row < 5; row += 1) {
    for (let col = 0; col < 7; col += 1) {
      const x = col * (GOOD_DAYS_CELL + GOOD_DAYS_GAP);
      const y = row * (GOOD_DAYS_CELL + GOOD_DAYS_GAP);
      const mark = GOOD_DAYS_MARKED.find(([r, c]) => r === row && c === col);
      cells.push(`<div style="position: absolute; left: ${x}px; top: ${y}px; width: ${GOOD_DAYS_CELL}px; height: ${GOOD_DAYS_CELL}px; border-radius: 12px; border: 1px solid rgba(198, 204, 218, ${mark ? 0.28 : 0.1});"></div>`);
      if (mark) cells.push(`<img src="${ART.icons[mark[2]]}" width="44" height="44" alt="" style="position: absolute; left: ${x + 7}px; top: ${y + 7}px; width: 44px; height: 44px; display: block;" />`);
    }
  }
  const width = 7 * GOOD_DAYS_CELL + 6 * GOOD_DAYS_GAP;
  const height = 5 * GOOD_DAYS_CELL + 4 * GOOD_DAYS_GAP;
  const body = `
  <div style="position: absolute; left: 88px; top: 0; bottom: 96px; width: 560px; display: flex; flex-direction: column; justify-content: center; z-index: 2;">
    <div class="display" style="font-size: 104px; line-height: 0.98; letter-spacing: -0.01em;">${escapeHtml(copy.title)}</div>
    <div style="margin-top: 28px; font-size: 29px; line-height: 1.38; letter-spacing: -0.01em; color: ${INK2}; max-width: 22ch; text-wrap: balance;">${escapeHtml(copy.line)}</div>
  </div>
  <div style="position: absolute; right: 88px; top: ${Math.round((534 - height) / 2) + 4}px; width: ${width}px; height: ${height}px;">${cells.join('')}</div>`;
  return shell(body, `zodiacs.org${copy.path}`);
}

/**
 * The 2027 almanac's card (OG_EN.yearbook and OG_YEARBOOK_LOCALES, v3, 2026-12-25), in the same frame
 * as Your 2027 sky's and the good day finder's: its headline and a line on
 * the left, and on the right the almanac's plate drawn large, ringed by the
 * twelve sign discs (the 400px tier).
 *
 * The plate is the page's (src/components/yearbook/scenes/meridian-plate.ts):
 * a dark globe with a bezel of 144 ticks, the meridian, the ecliptic tilted
 * at the obliquity, a level horizon around the observer, and the orbits of
 * Jupiter, Saturn and Uranus, each bead where the planet stands at the middle
 * of 2027. The eclipses and Mercury's retrogrades of 2027 sit at their own
 * dates (src/data/eclipses.json, src/data/sky.json). Each month's arc wears
 * the hue of the sign the Sun holds for most of it (MONTH_SEASON_SIGNS in
 * src/lib/yearbook/edition.ts), January opening at twelve o'clock, and that
 * sign's disc stands over it. The v1 and v2 cards, on the plain void,
 * stay published for links already shared.
 */
const YEARBOOK_YEAR = 2027;
const YEARBOOK_STAGE = 500;
const YEARBOOK_DISC = 68;
const YEARBOOK_SEASON_SIGNS = ['capricorn', 'aquarius', 'pisces', 'aries', 'taurus', 'gemini', 'cancer', 'leo', 'virgo', 'libra', 'scorpio', 'sagittarius'];
/** Each slow planet's orbit on the globe, its geocentric ecliptic longitude at 2027-07-02T12:00Z (from astronomy-engine with the calibrated Delta-T clock), and the sign whose hue its bead wears (PLANET_SIGN in src/lib/yearbook/sky-marks.ts). */
const YEARBOOK_ORBITS = [[145.3999, 116, 'sagittarius'], [26.6445, 90, 'capricorn'], [67.7991, 64, 'aquarius']];
const YEARBOOK_ECLIPSES = JSON.parse(await readFile(resolve(root, 'src/data/eclipses.json'), 'utf8')).eclipses
  .filter((eclipse) => eclipse.peak.startsWith(`${YEARBOOK_YEAR}-`));
const YEARBOOK_LOOPS = JSON.parse(await readFile(resolve(root, 'src/data/sky.json'), 'utf8')).retrogrades
  .filter((loop) => loop.planet === 'Mercury' && loop.from.startsWith(`${YEARBOOK_YEAR}-`));
/** A month's place on the plate in radians, January opening at twelve o'clock (plateAngle in sky-marks.ts). */
const yearbookMonthAngle = (position) => (position / 12) * Math.PI * 2 - Math.PI / 2;
/** An instant's place on the plate: its month, and how far through the month it falls. */
function yearbookAngle(iso) {
  const at = new Date(iso);
  const month = at.getUTCMonth();
  const start = Date.UTC(YEARBOOK_YEAR, month, 1);
  return yearbookMonthAngle(month + (at.getTime() - start) / (Date.UTC(YEARBOOK_YEAR, month + 1, 1) - start));
}
/**
 * The midnight sky of the almanac's cover (MIDNIGHT in cover-layout.ts and
 * drawSky in cover-card.ts, src/lib/yearbook), behind the card in every language. The stars keep to the
 * same places on every run and stay faint behind the words.
 */
const YEARBOOK_MIDNIGHT = [[0, '#060916'], [0.22, '#0E1832'], [0.42, '#213659'], [0.62, '#14203D'], [0.8, '#0B1122'], [1, '#060812']];
function yearbookSky() {
  let state = 2027;
  const random = () => { state = (Math.imul(state, 1664525) + 1013904223) >>> 0; return state / 2 ** 32; };
  const stars = Array.from({ length: 260 }, () => {
    const [x, y, r, a] = [random() * 1200, random() * 630, 0.4 + random() ** 4 * 1.3, 0.08 + random() * 0.55];
    const words = x > 70 && x < 640 && y > 90 && y < 470;
    return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(2)}" fill="#FFF8EF" opacity="${(words ? a * 0.3 : a).toFixed(2)}" />`;
  }).join('');
  const glow = (id, color, alpha) => `<radialGradient id="${id}"><stop offset="0" stop-color="${color}" stop-opacity="${alpha}" /><stop offset="0.5" stop-color="${color}" stop-opacity="${alpha * 0.35}" /><stop offset="1" stop-color="${color}" stop-opacity="0" /></radialGradient>`;
  return `<svg width="1200" height="630" style="position: absolute; inset: 0; display: block;"><defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">${YEARBOOK_MIDNIGHT.map(([at, color]) => `<stop offset="${at}" stop-color="${color}" />`).join('')}</linearGradient>
    ${glow('violet', '#574476', 0.46)}${glow('blue', '#3E6A93', 0.3)}</defs>
    <rect width="1200" height="630" fill="url(#sky)" /><circle cx="60" cy="190" r="560" fill="url(#violet)" /><circle cx="1130" cy="400" r="520" fill="url(#blue)" />${stars}</svg>`;
}

function yearbookCard(copy = OG_EN.yearbook) {
  const centre = YEARBOOK_STAGE / 2;
  const ring = 150;
  const seasonRing = 168;
  const discRing = centre - YEARBOOK_DISC / 2;
  const hue = (slug) => SIGNS.find((s) => s.slug === slug).hue;
  const line = (alpha) => `rgba(198, 204, 218, ${alpha})`;
  const point = (radius, angle) => [centre + radius * Math.cos(angle), centre + radius * Math.sin(angle)];
  const at = (radius, angle) => point(radius, angle).map((value) => value.toFixed(2));
  const arc = (radius, from, to) => {
    const [x1, y1] = at(radius, from);
    const [x2, y2] = at(radius, to);
    return `M${x1} ${y1}A${radius} ${radius} 0 0 1 ${x2} ${y2}`;
  };
  const ticks = Array.from({ length: 144 }, (_, step) => {
    const weight = step % 12 === 0 ? 2 : step % 4 === 0 ? 1 : 0;
    const [x1, y1] = at(ring, yearbookMonthAngle(step / 12));
    const [x2, y2] = at(ring + [5, 7, 10][weight], yearbookMonthAngle(step / 12));
    return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${line([0.28, 0.42, 0.7][weight])}" stroke-width="1" />`;
  }).join('');
  const seasons = YEARBOOK_SEASON_SIGNS.map((slug, index) => `<path d="${arc(seasonRing, yearbookMonthAngle(index + 0.09), yearbookMonthAngle(index + 0.91))}" fill="none" stroke="${hue(slug)}" stroke-width="3.4" stroke-linecap="round" />`).join('');
  // A point on an orbit seen at the page plate's own tilt: flattened, turned by the obliquity.
  const tilt = (-23.44 * Math.PI) / 180;
  const orbits = YEARBOOK_ORBITS.map(([elon, radius, slug]) => {
    const lon = ((elon - 90) * Math.PI) / 180;
    const [x, y] = [radius * Math.cos(lon), radius * 0.44 * Math.sin(lon)];
    const cx = (centre + x * Math.cos(tilt) - y * Math.sin(tilt)).toFixed(2);
    const cy = (centre + x * Math.sin(tilt) + y * Math.cos(tilt)).toFixed(2);
    return `<ellipse cx="${centre}" cy="${centre}" rx="${radius}" ry="${radius * 0.44}" transform="rotate(-23.44 ${centre} ${centre})" fill="none" stroke="${line(0.22)}" stroke-width="1" />
    <circle cx="${cx}" cy="${cy}" r="5.4" fill="${hue(slug)}" />`;
  }).join('');
  const loops = YEARBOOK_LOOPS.map((loop) => `<path d="${arc(ring - 11, yearbookAngle(loop.from), yearbookAngle(loop.to))}" fill="none" stroke="${hue('gemini')}" stroke-width="2.6" stroke-linecap="round" />`).join('');
  const eclipses = YEARBOOK_ECLIPSES.map((eclipse) => {
    const [x, y] = at(ring, yearbookAngle(eclipse.peak));
    const body = `<circle cx="${x}" cy="${y}" r="9.5" fill="${VOID}" />`;
    return eclipse.type === 'solar'
      ? `${body}<circle cx="${x}" cy="${y}" r="7" fill="${hue(eclipse.sign)}" /><circle cx="${x}" cy="${y}" r="3.2" fill="${VOID}" />`
      : `${body}<circle cx="${x}" cy="${y}" r="5.8" fill="none" stroke="${hue(eclipse.sign)}" stroke-width="2.4" />`;
  }).join('');
  const discs = YEARBOOK_SEASON_SIGNS.map((slug, index) => {
    const [x, y] = point(discRing, yearbookMonthAngle(index + 0.5)).map((value) => (value - YEARBOOK_DISC / 2).toFixed(1));
    return `<img src="${ART.icons[slug]}" width="${YEARBOOK_DISC}" height="${YEARBOOK_DISC}" alt=""
      style="position: absolute; left: ${x}px; top: ${y}px; width: ${YEARBOOK_DISC}px; height: ${YEARBOOK_DISC}px; display: block;" />`;
  }).join('');
  const plate = `<svg viewBox="0 0 ${YEARBOOK_STAGE} ${YEARBOOK_STAGE}" width="${YEARBOOK_STAGE}" height="${YEARBOOK_STAGE}" style="position: absolute; inset: 0; display: block;">
    <circle cx="${centre}" cy="${centre}" r="${ring}" fill="${YEARBOOK_MIDNIGHT[0][1]}" />
    <ellipse cx="${centre}" cy="${centre}" rx="43" ry="${ring}" fill="none" stroke="${line(0.22)}" stroke-width="1" />
    <ellipse cx="${centre}" cy="${centre}" rx="${ring}" ry="61" transform="rotate(-23.44 ${centre} ${centre})" fill="none" stroke="${MUTED}" stroke-width="1.4" stroke-dasharray="3 5" />
    ${orbits}
    <ellipse cx="${centre}" cy="${centre}" rx="${ring}" ry="34" fill="none" stroke="${INK2}" stroke-width="1.8" />
    <circle cx="${centre}" cy="${centre}" r="${ring}" fill="none" stroke="${INK2}" stroke-width="1.8" />
    ${ticks}${seasons}${loops}${eclipses}
    <circle cx="${centre}" cy="${centre}" r="4.6" fill="${INK}" />
  </svg>`;
  const title = copy.titleLines
    ? `<div class="display" data-fit style="font-size: 104px; line-height: 0.98; letter-spacing: -0.01em; white-space: nowrap; width: max-content;">${copy.titleLines.map(escapeHtml).join('<br>')}</div>`
    : `<div class="display" style="font-size: 116px; line-height: 0.96; letter-spacing: -0.01em;">${escapeHtml(copy.title)}</div>`;
  const body = `${yearbookSky()}
  <div style="position: absolute; left: 88px; top: 0; bottom: 96px; width: 540px; display: flex; flex-direction: column; justify-content: center; z-index: 2;">
    ${title}
    <div style="margin-top: 30px; font-size: 28px; line-height: 1.4; letter-spacing: -0.01em; color: ${INK2}; max-width: 500px; text-wrap: balance;">${escapeHtml(copy.line)}</div>
  </div>
  <div style="position: absolute; right: 78px; top: ${Math.round((546 - YEARBOOK_STAGE) / 2)}px; width: ${YEARBOOK_STAGE}px; height: ${YEARBOOK_STAGE}px;">${plate}${discs}</div>`;
  return shell(body, 'zodiacs.org', { rule: 'rgba(198, 204, 218, 0.14)' });
}

const LOTS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];

function registryLotCard(s, index, { lockup = false } = {}) {
  const title = signName(s);
  const number = String(index + 1).padStart(2, '0');
  const lot = LOTS[index];
  const numberLine = OG_EN.registryLot.numberLine
    .replace('{number}', number)
    .replace('{lot}', lot);
  const body = `
  <div class="stage">
    <div class="left">
      <span class="kicker">${OG_EN.registryLot.kicker}</span>
      <div class="display" style="font-size: ${nameSize(title)}px;">${title}</div>
      <div class="data" style="font-size:24px;color:${INK2};">${numberLine}</div>
      <div class="sub" style="font-size:23px;color:${MUTED};max-width:640px;">${OG_EN.registryLot.subtitle}</div>
    </div>
    <img class="disc" src="${DISCS[s.slug]}" width="360" height="360"
         style="box-shadow: 0 30px 90px ${s.hue}40;" />
  </div>`;
  // The v2 plate the frozen Registry v3 lot cards are built from keeps its
  // bytes; the v4 plate (--only-registry) carries the lockup.
  return shell(body, `zodiacs.org/registry/${s.slug}/`, { legacyFooter: !lockup });
}

function wingCard(copy = OG_EN.wing, footer = 'zodiacs.org · Astrofolio · Registry · Terminal', { legacyFooter = false } = {}) {
  const body = `
  <div class="stage">
    <div class="left">
      <span class="kicker">${copy.kicker}</span>
      <div class="display" style="font-size: 78px;max-width:680px;">${copy.title}</div>
      <div class="sub" style="font-size:25px;color:${MUTED};max-width:620px;">${copy.subtitle}</div>
      <div class="data">${copy.data}</div>
    </div>
    ${wheelMark(330, 38)}
  </div>`;
  return shell(body, footer, { legacyFooter });
}

/** Terminal's v7 card: v6's desk (build-astrofolio-identity.mjs) with the lockup's footer row under it. */
async function terminalCard() {
  const { terminalSvg } = await import('./build-astrofolio-identity.mjs');
  const desk = terminalSvg(FONTS.sans.replace(/^data:font\/woff2;base64,/u, '')).replace('<svg ', '<svg class="desk" ');
  return `<!doctype html>
<html><head><meta charset="utf-8"><style>${LOCKUP_FACES}
  @font-face { font-family: 'JetBrains Mono'; font-weight: 100 800; src: url(${FONTS.mono}) format('woff2'); }
  * { margin: 0; padding: 0; box-sizing: border-box; }
  html, body { width: 1200px; height: 630px; }
  body { background: ${VOID}; position: relative; overflow: hidden; }
  .desk { position: absolute; left: 0; top: 0; display: block; }
  .footer {
    position: absolute; left: 88px; right: 88px; bottom: 34px;
    display: flex; align-items: center; justify-content: space-between; gap: 28px;
    font-family: 'JetBrains Mono', monospace; font-size: 19px; letter-spacing: 0.06em; color: ${MUTED};
  }
  .footer-rest { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }${LOCKUP_CSS}
</style></head>
<body>
  ${desk}
  ${lockupFooter('zodiacs.org/terminal/')}
</body></html>`;
}

function disclosureCard() {
  const body = `
  <div class="stage">
    <div class="left">
      <span class="kicker">${OG_EN.disclosure.kicker}</span>
      <div class="display" style="font-size: 72px;max-width:720px;">${OG_EN.disclosure.title}</div>
      <div class="sub" style="font-size:25px;color:${MUTED};max-width:690px;">${OG_EN.disclosure.subtitle}</div>
    </div>
    ${wheelMark(280, 32)}
  </div>`;
  return shell(body, 'zodiacs.org/disclosure/');
}

function toolCard(t) {
  const body = `
  <div class="stage">
    <div class="left">
      <span class="kicker">${t.kicker}</span>
      <div class="display" style="font-size: 76px;">${t.title}</div>
      <div class="sub" style="font-size: 26px; color: ${MUTED}; max-width: 640px;">${t.sub}</div>
    </div>
    ${wheelMark(300, 26)}
  </div>`;
  return shell(body, `zodiacs.org${t.path}`);
}

function compatibilityInviteCard() {
  const body = `
  <div class="stage">
    <div class="left">
      <span class="kicker">A private invitation</span>
      <div class="display" style="font-size: 76px;">Two charts,<br/>read together</div>
      <div class="sub" style="font-size: 26px; color: ${MUTED}; max-width: 640px;">Their side is entered. Yours stays in your browser.</div>
    </div>
    <div style="display:flex;align-items:center;">
      ${wheelMark(240, 22)}
      <div style="margin-left:-38px;box-shadow:0 0 0 12px ${VOID};border-radius:50%;">${wheelMark(240, 22)}</div>
    </div>
  </div>`;
  return shell(body, 'zodiacs.org/compatibility/');
}

function pairCard(a, b) {
  const aTitle = signName(a);
  const bTitle = signName(b);
  const same = a.slug === b.slug;
  const discs = same
    ? `<img class="disc" src="${DISCS[a.slug]}" width="320" height="320" style="box-shadow: 0 30px 90px ${a.hue}40;" />`
    : `<div style="display:flex;align-items:center;">
         <img class="disc" src="${DISCS[a.slug]}" width="300" height="300" />
         <img class="disc" src="${DISCS[b.slug]}" width="300" height="300"
              style="margin-left:-72px; box-shadow: 0 0 0 10px ${VOID};" />
       </div>`;
  // Both variants read as prose, so both wear the prose face: mono is the
  // data register here, and a middle-dot triad set in it was wide enough to
  // wrap inside its own last clause ("what / makes it last"). Each clause is
  // kept whole so any wrap lands on a separator instead.
  const triad = format(OG_EN.compatibility.data, {
    aElement: ELEMENT_LABEL[a.element],
    bElement: ELEMENT_LABEL[b.element].toLowerCase(),
    aModality: MODALITY_LABEL[a.modality].toLowerCase(),
    bModality: MODALITY_LABEL[b.modality].toLowerCase(),
  })
    .split(' · ')
    .map((clause) => clause.replaceAll(' ', ' '))
    // The sans middot carries its ink left of centre, so a plain space each
    // side reads lopsided; margins set the optical gap instead.
    .join(`<span style="margin: 0 0.42em; color: ${MUTED};">·</span>`);
  const dataLine = same
    ? `<div class="sub" style="font-size: 24px; max-width: 560px;">${a.essence}</div>`
    : `<div class="sub" style="font-size: 24px; max-width: 600px; color: ${MUTED};">${triad}</div>`;
  const body = `
  <div class="stage">
    <div class="left">
      <span class="kicker">${OG_EN.compatibility.kicker}</span>
      <div class="display" style="font-size: 72px; line-height: 1.08;">${format(OG_EN.compatibility.title, { a: aTitle, b: bTitle })}</div>
      ${dataLine}
    </div>
    ${discs}
  </div>`;
  return shell(body, `zodiacs.org/compatibility/${a.slug}-${b.slug}/`);
}

function placementCard(planetKey, glyph) {
  const planet = OG_EN.planetNames[planetKey];
  const discsRow = SIGNS.map((s) =>
    `<img src="${DISCS[s.slug]}" width="26" height="26" alt="" style="display:inline-block;width:26px;height:26px;border-radius:50%;margin-right:10px;" />`,
  ).join('');
  const body = `
  <div class="stage">
    <div class="left">
      <span class="kicker">${OG_EN.placements.kicker}</span>
      <div class="display" style="font-size: 72px; line-height: 1.08;">${format(OG_EN.placements.title, { planet })}</div>
      <div class="sub" style="font-size: 26px; color: ${MUTED}; max-width: 620px;">${OG_EN.placements.subtitle.replace('{planet}', planet)}</div>
      <div style="margin-top: 26px; line-height: 0;">${discsRow}</div>
    </div>
    <span style="font-family: 'EB Garamond', serif; font-size: 220px; color: ${INK2}; opacity: 0.9; line-height: 1;">${glyph}</span>
  </div>`;
  return shell(body, 'zodiacs.org/learn/placements/');
}

function horoscopeCard(s, surface) {
  const title = signName(s);
  const body = `
  <div class="stage">
    <div class="left">
      <span class="kicker">${surface.kicker}</span>
      <div class="display" style="font-size: ${nameSize(title)}px;">${title}</div>
      <div class="sub" style="font-size: 26px; color: ${MUTED};">${surface.subtitle}</div>
      <div class="data">${s.dates}</div>
    </div>
    <img class="disc" src="${DISCS[s.slug]}" width="340" height="340"
         style="box-shadow: 0 30px 90px ${s.hue}40;" />
  </div>`;
  const pagePath = surface.suffix ? `${s.slug}/${surface.suffix}/` : `${s.slug}/`;
  return shell(body, `zodiacs.org/horoscopes/${pagePath}`);
}

const horoscopeCardPath = (sign, surface) => (
  `horoscope/${sign.slug}${surface.suffix ? `-${surface.suffix}` : ''}.png`
);

function risingCard(s) {
  const title = signName(s);
  const body = `
  <div class="stage">
    <div class="left">
      <span class="kicker">${OG_EN.rising.kicker}</span>
      <div class="display" style="font-size: 84px; line-height: 1.06;">${format(OG_EN.rising.title, { sign: title })}</div>
      <div class="sub" style="font-size: 26px; color: ${MUTED};">${OG_EN.rising.subtitle}</div>
      <div class="data">${OG_EN.rising.data}</div>
    </div>
    <img class="disc" src="${DISCS[s.slug]}" width="340" height="340"
         style="box-shadow: 0 30px 90px ${s.hue}40;" />
  </div>`;
  return shell(body, `zodiacs.org/rising-sign/${s.slug}/`);
}

function almanacCard({ title, sub, path, hub = false }) {
  const size = title.length > 40 ? 62 : title.length > 28 ? 68 : 76;
  const body = `
  <div class="stage">
    <div class="left" style="max-width: 720px;">
      <span class="kicker">${hub ? 'The sky, written down' : 'The Almanac'}</span>
      <div class="display" style="font-size: ${size}px;">${title}</div>
      <div class="sub" style="font-size: 25px; color: ${MUTED}; max-width: 700px;">${sub}</div>
    </div>
    ${wheelMark(250, 22)}
  </div>`;
  return shell(body, `zodiacs.org${path}`);
}

function personCard(person) {
  const titleSize = person.displayName.length > 22 ? 58
    : person.displayName.length > 16 ? 66
      : person.displayName.length > 11 ? 76 : 88;
  const body = `
  <div class="stage">
    <div class="left" style="max-width:700px;">
      <span class="kicker">People · ${person.sourceReview?.status === 'adopted-date' ? 'adopted date · uncertain' : 'sourced birth date'}</span>
      <div class="display" style="font-size:${titleSize}px;">${escapeHtml(person.displayName)}</div>
      <div class="sub" style="font-size:24px;color:${MUTED};max-width:680px;">${escapeHtml(person.shortDescription)}</div>
      <div class="data">${escapeHtml(person.sunSign.name)} ${person.sunSign.degree.toFixed(1)}° · Birth time unknown</div>
    </div>
    <img class="disc" src="${DISCS[person.sunSign.slug]}" width="270" height="270" />
  </div>`;
  return shell(body, `zodiacs.org/people/${person.slug}/`);
}

const EVENT_FAMILY = {
  lunation: { label: 'Moon calendar', glyph: '☽' },
  eclipse: { label: 'Eclipse season', glyph: '◐' },
  retrograde: { label: 'Retrograde', glyph: '℞' },
  ingress: { label: 'Sign change', glyph: '→' },
  aspect: { label: 'Exact alignment', glyph: '✦' },
  station: { label: 'Planetary station', glyph: '℞' },
};

function eventHubCard() {
  const body = `
  <div class="stage">
    <div class="left" style="max-width: 720px;">
      <span class="kicker">The sky, dated</span>
      <div class="display" style="font-size: 84px;">Sky events</div>
      <div class="sub" style="font-size: 25px; color: ${MUTED}; max-width: 690px;">Full moons, eclipses, retrogrades, sign changes, and rare alignments through 2030.</div>
    </div>
    ${wheelMark(250, 22)}
  </div>`;
  return shell(body, 'zodiacs.org/events/');
}

function eventCard(event) {
  const family = EVENT_FAMILY[event.family] ?? { label: 'Sky event', glyph: '✦' };
  const sign = SIGNS.find((candidate) => candidate.slug === event.signs?.[0]);
  const instant = new Date(printedInstant(event));
  const date = new Intl.DateTimeFormat('en-US', {
    month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC',
  }).format(instant);
  const clock = instant.toLocaleTimeString('en-US', {
    hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'UTC',
  });
  const cardTitle = event.title.replace(/(?:,|\s+[—–])\s+.*\b20(?:2[6-9]|30)\s*$/, '');
  const title = escapeHtml(cardTitle);
  const size = cardTitle.length > 62 ? 52 : cardTitle.length > 46 ? 58 : cardTitle.length > 32 ? 66 : 74;
  const accent = sign
    ? `<img class="disc" src="${DISCS[sign.slug]}" width="224" height="224" style="box-shadow:0 34px 90px ${sign.hue}38" />`
    : wheelMark(224, 20);
  const body = `
  <div class="stage">
    <div class="left" style="max-width: 760px;">
      <span class="kicker"><span style="font-style:normal;color:${sign?.hue ?? INK2};margin-right:12px">${family.glyph}</span>${family.label}</span>
      <div class="display" style="font-size:${size}px;">${title}</div>
      <div class="data">${escapeHtml(date)} · ${escapeHtml(clock)} UTC</div>
    </div>
    ${accent}
  </div>`;
  return shell(body, `zodiacs.org${escapeHtml(event.path)}`);
}

function frontmatterField(source, name) {
  const frontmatter = source.match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1] ?? '';
  const raw = frontmatter.match(new RegExp(`^${name}:\\s*(.+)$`, 'm'))?.[1]?.trim();
  if (!raw) throw new Error(`Almanac entry missing ${name}`);
  return raw.startsWith('"') ? JSON.parse(raw) : raw.replace(/^['"]|['"]$/g, '');
}

function frontmatterBoolean(source, name) {
  const frontmatter = source.match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1] ?? '';
  return frontmatter.match(new RegExp(`^${name}:\\s*(true|false)\\s*$`, 'm'))?.[1] === 'true';
}

const almanacEntries = (await Promise.all(
  (await readdir(resolve(root, 'src/content/almanac')))
    .filter((file) => file.endsWith('.mdx'))
    .sort()
    .map(async (file) => {
      const source = await readFile(resolve(root, 'src/content/almanac', file), 'utf8');
      return {
        slug: file.replace(/\.mdx$/, ''),
        title: frontmatterField(source, 'title'),
        description: frontmatterField(source, 'description'),
        draft: frontmatterBoolean(source, 'draft'),
      };
    }),
)).filter((entry) => !entry.draft);

const TOOLS = OG_EN.tools;
const englishRequiredCards = () => [
  ...SIGNS.map((s) => `sign/${s.slug}.png`),
  ...SIGNS.map((s) => `registry/${s.slug}.png`),
  ...SIGNS.flatMap((s) => HOROSCOPE_OG_SURFACES.map((surface) => horoscopeCardPath(s, surface))),
  ...TOOLS.map((tool) => `tool/${tool.key}.png`),
  'tool/compatibility-invite.png',
  ...(EVENTS_PUBLICATION.hub.indexEligible ? ['events/index.png'] : []),
  ...EVENTS_PUBLICATION.pages.map((event) => `events/${event.id}.png`),
  ...PEOPLE_PILOT.map((person) => `people/${person.slug}.png`),
  'fomo.png',
  'registry.png',
  'thesis.png',
  'disclosure.png',
].sort();

async function writeEnglishManifest() {
  await writeFile(resolve(OUT, 'manifest.json'), `${JSON.stringify({
    schema: 'zodiacs.og-cards.v1',
    locale: 'en',
    width: 1200,
    height: 630,
    iconSource: '/assets/zodiac-icons/128/{sign}.webp',
    // The site's fallback is the homepage art card since 2026-10-19.
    fallback: HOME_ART_CARD,
    requiredCards: englishRequiredCards(),
  }, null, 2)}\n`);
}

// ── Render loop ───────────────────────────────────────────────────────
// A failed rerun may leave candidate PNGs, but must never leave an earlier
// success receipt beside partially replaced output.
if (peopleIdentityReview) await rm(resolve(OUT, 'receipt.json'), { force: true });
for (const dir of peopleIdentityReview ? ['people'] : ['', 'sign', 'registry', 'tool', 'pair', 'horoscope', 'placements', 'rising', 'almanac', 'events', 'people', 'pin', 'ru', 'ru/sign', 'ru/tool']) {
  await mkdir(resolve(OUT, dir), { recursive: true });
}
if (!peopleIdentityReview) await mkdir(WING_OUT, { recursive: true });

const reviewLaunchOptions = peopleIdentityReview
  ? { args: (await import('../tests/visual/browser.mjs')).STABLE_CHROMIUM_ARGS }
  : {};
const browser = await chromium.launch({ executablePath, ...reviewLaunchOptions });
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
const onlyHoroscopes = process.argv.includes('--only-horoscopes');
const onlyInvite = process.argv.includes('--only-compatibility-invite');
const onlyRussian = process.argv.includes('--only-ru');
const onlyReturnRussian = process.argv.includes('--only-return-visits-ru');
const returnRussianCards = new Set(['tool/sky-calendar.png', 'tool/astrologer-kit.png', 'tool/your-sky-wrapped.png', 'tool/chart-of-the-day.png']);
const onlySharingRussian = process.argv.includes('--only-sharing-ru');
const sharingRussianCards = new Set(['tool/big-three.png', 'tool/compatibility-private-invite.png', 'tool/group-charts.png', 'tool/chart-twins.png']);
const onlyPeople = process.argv.includes('--only-people');
const onlyHomepage = process.argv.includes('--only-homepage');
// --only-terminal remains an undocumented compatibility alias for release
// tooling that predates the split identities.
const onlyWing = process.argv.includes('--only-wing') || process.argv.includes('--only-terminal');

let total = 0;
let count = 0;
let russianTotal = 0;

/**
 * A compact-family card with the brand ring kept in its twelve hues. Sixteen
 * colours hold the card but not the ring as well, so the card is quantized
 * from a second capture with the ring hidden (its space kept, so nothing
 * moves), and every pixel the ring changes is quantized on its own and laid
 * back in. That is at most 32 colours, written exactly as one 8-bit palette.
 */
async function compactCard(raw, { quantizeFirst, firstPass }) {
  const rings = await page.evaluate(() => {
    const found = [...document.querySelectorAll('.lockup-ring')];
    for (const ring of found) ring.style.visibility = 'hidden';
    return found.length;
  });
  const bare = rings ? await page.screenshot({ type: 'png' }) : raw;
  const card = await sharp(quantizeFirst ? await firstPass(bare) : bare)
    .png({ palette: true, colors: 16, dither: 0.6, compressionLevel: 9, effort: 10 })
    .toBuffer();
  if (!rings) return card;

  const pixels = (png) => sharp(png).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const [ringed, plain, quantized] = await Promise.all([pixels(raw), pixels(bare), pixels(card)]);
  const { width, height } = ringed.info;
  const footprint = new Uint8Array(width * height);
  let left = width;
  let top = height;
  let right = -1;
  let bottom = -1;
  for (let pixel = 0; pixel < footprint.length; pixel += 1) {
    const i = pixel * 3;
    if (ringed.data[i] === plain.data[i] && ringed.data[i + 1] === plain.data[i + 1] && ringed.data[i + 2] === plain.data[i + 2]) continue;
    footprint[pixel] = 1;
    const x = pixel % width;
    const y = (pixel - x) / width;
    left = Math.min(left, x);
    right = Math.max(right, x);
    top = Math.min(top, y);
    bottom = Math.max(bottom, y);
  }
  if (right < 0) throw new Error('compact card: the brand ring painted nothing');
  const box = { left, top, width: right - left + 1, height: bottom - top + 1 };
  const ring = (await pixels(await sharp(raw).extract(box)
    .png({ palette: true, colors: 16, dither: 0, compressionLevel: 9, effort: 10 })
    .toBuffer())).data;
  const merged = Buffer.from(quantized.data);
  for (let y = top; y <= bottom; y += 1) {
    for (let x = left; x <= right; x += 1) {
      const pixel = y * width + x;
      if (!footprint[pixel]) continue;
      const i = pixel * 3;
      const j = ((y - top) * box.width + (x - left)) * 3;
      merged[i] = ring[j];
      merged[i + 1] = ring[j + 1];
      merged[i + 2] = ring[j + 2];
    }
  }
  const out = await sharp(merged, { raw: { width, height, channels: 3 } })
    .png({ palette: true, colors: 256, dither: 0, compressionLevel: 9, effort: 10 })
    .toBuffer();
  if (!(await sharp(out).removeAlpha().raw().toBuffer()).equals(merged)) {
    throw new Error('compact card: the merged palette did not write exactly');
  }
  return out;
}

async function shoot(html, outPath, outputRoot = OUT) {
  await page.setContent(html, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  let reviewFonts;
  if (peopleIdentityReview) {
    reviewFonts = await page.evaluate(async () => {
      const specs = ['500 24px "EB Garamond"', 'italic 400 30px "EB Garamond"', '400 24px "Instrument Sans"', '400 20px "JetBrains Mono"'];
      const loaded = await Promise.all(specs.map(async (spec) => {
        const faces = await document.fonts.load(spec);
        if (!faces.length || faces.some((face) => face.status !== 'loaded')) throw new Error(`Card font failed: ${spec}`);
        return spec;
      }));
      await Promise.all([...document.images].map((image) => image.decode()));
      const fits = [...document.querySelectorAll('.display, .sub, .data, .disc, .footer')]
        .every((element) => {
          const box = element.getBoundingClientRect();
          return box.left >= 0 && box.right <= 1200 && box.top >= 0 && box.bottom <= 630;
        });
      if (!fits) throw new Error('People identity card overflows the capture');
      return loaded;
    });
  }
  await page.waitForTimeout(120);
  if (outPath.startsWith('ru/')) {
    // Title-only sharing cards still verify the full Russian font family.
    await page.evaluate(() => document.fonts.load('24px \"Golos Text\"', '\u041d\u0430\u0442\u0430\u043b\u044c\u043d\u0430\u044f \u043a\u0430\u0440\u0442\u0430'));
    const layout = await page.evaluate(() => {
      const stage = document.querySelector('.stage')?.getBoundingClientRect();
      const left = document.querySelector('.left')?.getBoundingClientRect();
      const display = document.querySelector('.display')?.getBoundingClientRect();
      const sub = (document.querySelector('.sub') ?? document.querySelector('.display'))?.getBoundingClientRect();
      return {
        stage: stage ? { left: stage.left, right: stage.right, top: stage.top, bottom: stage.bottom } : null,
        left: left ? { left: left.left, right: left.right, top: left.top, bottom: left.bottom } : null,
        display: display ? { left: display.left, right: display.right, top: display.top, bottom: display.bottom } : null,
        sub: sub ? { left: sub.left, right: sub.right, top: sub.top, bottom: sub.bottom } : null,
        fonts: {
          sans: document.fonts.check('24px "Golos Text"', 'Натальная карта'),
          serif: document.fonts.check('54px "EB Garamond Cyrillic"', 'Знаки'),
          mono: document.fonts.check('18px "JetBrains Mono Cyrillic"', 'zodiacs.org/ru/'),
        },
      };
    });
    const boxes = [layout.left, layout.display, layout.sub];
    const fits = layout.stage && boxes.every((box) => box
      && box.left >= layout.stage.left - 1
      && box.right <= layout.stage.right + 1
      && box.top >= layout.stage.top - 1
      && box.bottom <= layout.stage.bottom + 1);
    if (!fits || !Object.values(layout.fonts).every(Boolean)) {
      throw new Error(`${outPath}: Russian card overflow or font-load failure (${JSON.stringify(layout)})`);
    }
  }
  const raw = await page.screenshot({ type: 'png' });
  const firstPass = (png) => sharp(png)
    .png({ palette: true, compressionLevel: 9, effort: 8 })
    .toBuffer();
  // The event family adds one unique card per published page, and People
  // five hundred. These repeated families, and the Russian set under its own
  // budget, are written with the 16-colour palette their published cards
  // carry, which keeps type edges and the canonical pastel sign art crisp
  // inside the v2 bundle's ceiling. (sharp writes a colour count as the PNG
  // bit depth that holds it; the 32 and 64 asked for here before were
  // written as 16 by older sharp and are 256 now, so 16 is stated outright.)
  const compactPalette = outPath.startsWith('events/')
    || outPath.startsWith('people/')
    || outPath.startsWith('ru/');
  // Re-quantize People and the new Russian sharing cards from the full-colour capture. Reprocessing the
  // already-indexed first pass can preserve its larger palette in libvips,
  // which defeats this small family's tighter launch budget.
  const sharingRussian = outPath.startsWith('ru/') && (sharingRussianCards.has(outPath.slice(3)) || returnRussianCards.has(outPath.slice(3)));
  const buf = !compactPalette
    ? await firstPass(raw)
    : sharingRussian
      ? await sharp(raw).png({ palette: true, colors: 32, dither: 0, compressionLevel: 9, effort: 10 }).toBuffer()
      : await compactCard(raw, { quantizeFirst: !outPath.startsWith('people/'), firstPass });
  await writeFile(resolve(outputRoot, outPath), buf);
  total += buf.length;
  if (outPath.startsWith('ru/')) russianTotal += buf.length;
  count += 1;
  if (count % 20 === 0) console.log(`  …${count} cards, ${(total / 1024 / 1024).toFixed(1)}MB so far`);
  if (peopleIdentityReview) {
    const metadata = await sharp(buf).metadata();
    if (metadata.width !== 1200 || metadata.height !== 630) throw new Error(`${outPath}: unexpected dimensions`);
    return {
      path: outPath, bytes: buf.length, width: metadata.width, height: metadata.height,
      sha256: createHash('sha256').update(buf).digest('hex'),
      displayedIdentity: await page.locator('.sub').textContent(),
      loadedFonts: reviewFonts,
    };
  }
}

async function writeRussianManifest() {
  const copyDigest = createHash('sha256').update(RU_OG_COPY_DIGEST_INPUT).digest('hex');
  await writeFile(resolve(OUT, 'ru/manifest.json'), `${JSON.stringify({
    schema: 'zodiacs.og-cards.v1',
    locale: 'ru',
    width: 1200,
    height: 630,
    iconSource: '/assets/zodiac-icons/128/{sign}.webp',
    fallback: '/assets/og/v2/ru/share.png',
    copyDigest,
    requiredCards: RU_OG_REQUIRED_CARDS,
    routeCards: RU_OG_ROUTE_CARDS,
  }, null, 2)}\n`);
}

async function renderRussianCards(sharingOnly = false, returnOnly = false) {
  for (const entry of RU_OG_ROUTES.filter((entry) => (!sharingOnly || sharingRussianCards.has(entry.card)) && (!returnOnly || returnRussianCards.has(entry.card)))) {
    await shoot(russianCard(entry), `ru/${entry.card}`);
  }
  await writeRussianManifest();
  // A bounded refresh still checks the whole committed Russian family.
  russianTotal = (await Promise.all(RU_OG_REQUIRED_CARDS.map(async (card) => (await readFile(resolve(OUT, 'ru', card))).length))).reduce((a, b) => a + b, 0);
  // The ceiling grew from 700 to 720KiB on 2026-10-19 for the brand lockup:
  // its ring keeps twelve hues, so each card is written as an 8-bit palette.
  if (russianTotal > 720 * 1024) {
    throw new Error(`Russian OG family is ${(russianTotal / 1024).toFixed(1)}KiB; budget is 720KiB`);
  }
}

if (peopleIdentityReview) {
  try {
    const cards = [];
    for (const person of identityReviewPeople) {
      const capture = await shoot(personCard(person), `people/${person.slug}.png`);
      if (capture.displayedIdentity !== person.shortDescription) {
        throw new Error(`${person.slug}: displayed identity differs from production source`);
      }
      cards.push({ slug: person.slug, shortDescription: person.shortDescription, ...capture });
    }
    const productionOgAfter = await productionOgHashes(root);
    if (JSON.stringify(productionOgAfter) !== JSON.stringify(productionOgBefore)) {
      throw new Error('Review rendering changed production OG files');
    }
    for (const [path, before] of Object.entries(identityReviewSources)) {
      if (await fileSha256(resolve(root, path)) !== before) throw new Error(`${path}: source changed during review rendering`);
    }
    const require = createRequire(import.meta.url);
    await writeFile(resolve(OUT, 'receipt.json'), `${JSON.stringify({
      schema: peopleFactReview ? 'zodiacs.people-facts-og-review.v1' : 'zodiacs.people-identity-og-review.v1',
      output: peopleFactReview ? 'tests/visual/artifacts/explorer/people-facts-og' : 'tests/visual/artifacts/explorer/people-identity-og',
      runtime: {
        node: process.version, platform: process.platform, arch: process.arch,
        nodeSha256: await fileSha256(process.execPath),
        chromium: browser.version(), playwright: require('playwright-core/package.json').version,
        chromiumSha256: await fileSha256(executablePath ?? chromium.executablePath()),
        sharp: sharp.versions,
      },
      sources: identityReviewSources, cards,
      productionOg: { unchanged: true, before: productionOgBefore, after: productionOgAfter },
    }, null, 2)}\n`);
    console.log(`Reviewed ${count} People ${peopleFactReview ? 'facts' : 'identity'} cards; production OG files unchanged.`);
  } finally {
    await browser.close();
  }
  process.exit(0);
}

/**
 * A card's full-colour capture, for a family another script composes and
 * encodes. `prepare`, when given, runs in the page once the fonts are in.
 */
async function capture(html, prepare) {
  await page.setContent(html, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  const missing = await page.evaluate(() => [...document.fonts].filter((font) => font.status === 'error').map((font) => font.family));
  if (missing.length) throw new Error(`Card fonts failed to load: ${missing.join(', ')}`);
  await page.evaluate(() => Promise.all([...document.images].map((image) => image.decode())));
  if (prepare) await page.evaluate(prepare);
  await page.waitForTimeout(120);
  return page.screenshot({ type: 'png' });
}

// The Registry's current family (v4, 2026-10-19): each lot's plate and the
// hub card carry the lockup; build-registry-og.mjs lays the sculptures and
// seals on the plates and writes the family. v3 and the pinned v2 cards
// stay as published.
if (process.argv.includes('--only-registry')) {
  console.log('Rendering the Registry v4 family…');
  const { buildRegistryOgFamily } = await import('./build-registry-og.mjs');
  const plates = new Map();
  for (let i = 0; i < SIGNS.length; i += 1) {
    plates.set(SIGNS[i].slug, await capture(registryLotCard(SIGNS[i], i, { lockup: true })));
  }
  const hub = await capture(wingCard(LEGACY_REGISTRY_CARD_COPY, 'zodiacs.org/registry/'));
  await browser.close();
  const manifest = await buildRegistryOgFamily({ plates, hub });
  console.log(`Done: ${manifest.cards.length} ${manifest.version} lot cards and the hub card.`);
  process.exit(0);
}

// Terminal's card (v7, 2026-10-19), beside the published v6 card, which
// stays for links already shared.
if (process.argv.includes('--only-terminal-card')) {
  console.log('Rendering the Terminal v7 card…');
  const raw = await capture(await terminalCard());
  await browser.close();
  const bytes = await sharp(raw).png({ palette: true, colours: 256, dither: 0.45, compressionLevel: 9, effort: 10 }).toBuffer();
  const output = resolve(root, `public${TERMINAL_CARD}`);
  await mkdir(dirname(output), { recursive: true });
  await writeFile(output, bytes);
  console.log(`Done: ${TERMINAL_CARD}, ${(bytes.length / 1024).toFixed(0)}KB.`);
  process.exit(0);
}

// The art cards (v8, 2026-10-19): the homepage card, which is also the
// site's fallback, the twelve sign guide cards and each sign's seven
// horoscope cards. JPEG, because the art fills the picture; the v2 homepage,
// sign and horoscope cards stay published for links already shared. The v2
// manifest is rewritten for its fallback line only. The large disc is the
// 400px tier of the canonical icons, drawn at ART_CARD_DISC. Since 2026-12-09
// the sign guide and horoscope cards on the new sign paintings are in v10
// (SIGN_PAINTING_ART_CARDS), and these runs draw them there.
if (process.argv.includes('--only-localized-art-cards')) {
  // The localized cards only: the English art cards are published and stay as they are.
  console.log('Rendering the Spanish, French, Italian and Portuguese art cards, and the Russian chart twins card…');
  ART.poster = await b64(HOME_ART_CARD_POSTER, 'image/jpeg');
  for (const s of SIGNS) {
    ART.signs[s.slug] = await b64(`public/assets/sign-art/${s.slug}-1200.webp`, 'image/webp');
    ART.icons[s.slug] = await b64(`public/assets/zodiac-icons/400/${s.slug}.webp`, 'image/webp');
  }
  const localizedSigns = onNewPaintings('localizedSign', 'localized sign guide art cards');
  const localizedHoroscopes = onNewPaintings('localizedHoroscope', 'Spanish and Portuguese horoscope art cards');
  const cards = ART_CARD_LOCALES.flatMap((locale) => [
    [homeArtCard(locale), artHomeCard(localizedHomeArtCardCopy(locale), `zodiacs.org/${locale}/`, { localized: true, locale })],
    ...(localizedSigns ? SIGNS.map((s) => [signArtCard(s.slug, locale), localizedSignCard(s, locale)]) : []),
    ...(localizedHoroscopes && HOROSCOPE_ART_CARD_LOCALES.includes(locale) ? SIGNS.map((s) => [localizedHoroscopeArtCard(s.slug, locale), localizedHoroscopeCard(s, locale)]) : []),
  ]);
  ART.twins = await b64(CHART_TWINS_ART_CARD_ART.src, 'image/webp');
  for (const locale of CHART_TWINS_ART_CARD_LOCALES) cards.push([chartTwinsArtCard(locale), localizedChartTwinsCard(locale)]);
  let written = 0;
  for (const [path, html] of cards) {
    const raw = await capture(html, fitArtNames);
    const bytes = await sharp(raw).jpeg({ quality: 86, mozjpeg: true }).toBuffer();
    if (bytes.length > ART_CARD_MAX_BYTES) throw new Error(`${path}: ${bytes.length} bytes, over the ${ART_CARD_MAX_BYTES}-byte budget`);
    const output = resolve(root, `public${path}`);
    await mkdir(dirname(output), { recursive: true });
    await writeFile(output, bytes);
    written += bytes.length;
  }
  await holdToCeiling('localized art cards', LOCALIZED_ART_CARD_FILES(), LOCALIZED_ART_CARDS_MAX_TOTAL_BYTES);
  await holdToCeiling('v10 art cards', SIGN_PAINTING_ART_CARD_FILES(), SIGN_PAINTING_ART_CARDS_MAX_TOTAL_BYTES);
  await browser.close();
  console.log(`Done: ${cards.length} localized art cards, ${(written / 1024).toFixed(0)}KB.`);
  process.exit(0);
}

// Your 2027 sky's card (2026-11-06), a JPEG under the art cards' budget. Its
// own folder, so the v8 family stays exactly as published.
if (process.argv.includes('--only-year-sky-card')) {
  console.log('Rendering the Your 2027 sky card…');
  for (const s of SIGNS) ART.icons[s.slug] = await b64(`public/assets/zodiac-icons/400/${s.slug}.webp`, 'image/webp');
  const raw = await capture(yearSkyCard());
  await browser.close();
  const bytes = await sharp(raw).jpeg({ quality: 86, mozjpeg: true }).toBuffer();
  if (bytes.length > ART_CARD_MAX_BYTES) throw new Error(`${OG_EN.yearSky.image}: ${bytes.length} bytes, over the ${ART_CARD_MAX_BYTES}-byte budget`);
  const output = resolve(root, `public${OG_EN.yearSky.image}`);
  await mkdir(dirname(output), { recursive: true });
  await writeFile(output, bytes);
  console.log(`Done: ${OG_EN.yearSky.image}, ${(bytes.length / 1024).toFixed(0)}KB.`);
  process.exit(0);
}

// The good day finder's card (2026-11-09), built like Your 2027 sky's: a JPEG
// under the art cards' budget, in its own folder.
if (process.argv.includes('--only-good-days-card')) {
  console.log('Rendering the good day finder card…');
  for (const s of SIGNS) ART.icons[s.slug] = await b64(`public/assets/zodiac-icons/400/${s.slug}.webp`, 'image/webp');
  const raw = await capture(goodDaysCard());
  await browser.close();
  const bytes = await sharp(raw).jpeg({ quality: 86, mozjpeg: true }).toBuffer();
  if (bytes.length > ART_CARD_MAX_BYTES) throw new Error(`${OG_EN.goodDays.image}: ${bytes.length} bytes, over the ${ART_CARD_MAX_BYTES}-byte budget`);
  const output = resolve(root, `public${OG_EN.goodDays.image}`);
  await mkdir(dirname(output), { recursive: true });
  await writeFile(output, bytes);
  console.log(`Done: ${OG_EN.goodDays.image}, ${(bytes.length / 1024).toFixed(0)}KB.`);
  process.exit(0);
}

// The 2027 almanac's cards (v3, 2026-12-25): the English page's and each
// translated page's, built like Your 2027 sky's: JPEGs under the art cards'
// budget, in a folder of their own, so the v8 family stays exactly as
// published. A headline wider than its column steps down until it fits.
if (process.argv.includes('--only-yearbook-card')) {
  console.log('Rendering the 2027 almanac cards…');
  for (const s of SIGNS) ART.icons[s.slug] = await b64(`public/assets/zodiac-icons/400/${s.slug}.webp`, 'image/webp');
  for (const card of [OG_EN.yearbook, ...Object.values(OG_YEARBOOK_LOCALES)]) {
    const raw = await capture(yearbookCard(card), () => {
      const title = document.querySelector('[data-fit]');
      for (let size = 104; title && title.offsetWidth > 520 && size > 60; size -= 1) title.style.fontSize = `${size}px`;
    });
    const bytes = await sharp(raw).jpeg({ quality: 88, mozjpeg: true, chromaSubsampling: '4:4:4' }).toBuffer();
    if (bytes.length > ART_CARD_MAX_BYTES) throw new Error(`${card.image}: ${bytes.length} bytes, over the ${ART_CARD_MAX_BYTES}-byte budget`);
    const output = resolve(root, `public${card.image}`);
    await mkdir(dirname(output), { recursive: true });
    await writeFile(output, bytes);
    console.log(`Done: ${card.image}, ${(bytes.length / 1024).toFixed(0)}KB.`);
  }
  await browser.close();
  process.exit(0);
}

// The chart twins page's art card (2026-11-26), alone, so the published v8
// cards keep their bytes. --only-art-cards draws it with the rest.
if (process.argv.includes('--only-chart-twins-card')) {
  console.log('Rendering the chart twins art card…');
  ART.twins = await b64(CHART_TWINS_ART_CARD_ART.src, 'image/webp');
  const raw = await capture(artChartTwinsCard());
  await browser.close();
  const bytes = await sharp(raw).jpeg({ quality: 86, mozjpeg: true }).toBuffer();
  if (bytes.length > ART_CARD_MAX_BYTES) throw new Error(`${CHART_TWINS_ART_CARD}: ${bytes.length} bytes, over the ${ART_CARD_MAX_BYTES}-byte budget`);
  const output = resolve(root, `public${CHART_TWINS_ART_CARD}`);
  await mkdir(dirname(output), { recursive: true });
  await writeFile(output, bytes);
  console.log(`Done: ${CHART_TWINS_ART_CARD}, ${(bytes.length / 1024).toFixed(0)}KB.`);
  process.exit(0);
}

// The homepage's art card, alone, so the published v8 cards keep their
// bytes, with the English manifest's fallback line. A new headline takes a
// new dated name (HOME_ART_CARD); the card it replaces stays published.
// --only-art-cards draws it with the rest.
if (process.argv.includes('--only-home-art-card')) {
  console.log('Rendering the homepage art card…');
  ART.poster = await b64(HOME_ART_CARD_POSTER, 'image/jpeg');
  const raw = await capture(artHomeCard(), fitArtNames);
  await browser.close();
  const bytes = await sharp(raw).jpeg({ quality: 86, mozjpeg: true }).toBuffer();
  if (bytes.length > ART_CARD_MAX_BYTES) throw new Error(`${HOME_ART_CARD}: ${bytes.length} bytes, over the ${ART_CARD_MAX_BYTES}-byte budget`);
  const output = resolve(root, `public${HOME_ART_CARD}`);
  await mkdir(dirname(output), { recursive: true });
  await writeFile(output, bytes);
  await writeEnglishManifest();
  console.log(`Done: ${HOME_ART_CARD}, ${(bytes.length / 1024).toFixed(0)}KB.`);
  process.exit(0);
}

// The Spanish, French, Italian and Portuguese homepage cards, alone, so the
// other published localized cards keep their bytes. Drawn on the v6 hero poster
// under dated names (homeArtCard); the cards on the earlier poster stay
// published under their plain names (REPLACED_LOCALIZED_HOME_ART_CARDS).
// --only-localized-art-cards draws them with the rest.
if (process.argv.includes('--only-localized-home-art-cards')) {
  console.log('Rendering the Spanish, French, Italian and Portuguese homepage art cards…');
  ART.poster = await b64(HOME_ART_CARD_POSTER, 'image/jpeg');
  let written = 0;
  for (const locale of ART_CARD_LOCALES) {
    const path = homeArtCard(locale);
    const raw = await capture(artHomeCard(localizedHomeArtCardCopy(locale), `zodiacs.org/${locale}/`, { localized: true, locale }), fitArtNames);
    const bytes = await sharp(raw).jpeg({ quality: 86, mozjpeg: true }).toBuffer();
    if (bytes.length > ART_CARD_MAX_BYTES) throw new Error(`${path}: ${bytes.length} bytes, over the ${ART_CARD_MAX_BYTES}-byte budget`);
    const output = resolve(root, `public${path}`);
    await mkdir(dirname(output), { recursive: true });
    await writeFile(output, bytes);
    written += bytes.length;
    console.log(`  ${path}, ${(bytes.length / 1024).toFixed(0)}KB`);
  }
  await holdToCeiling('localized art cards', LOCALIZED_ART_CARD_FILES(), LOCALIZED_ART_CARDS_MAX_TOTAL_BYTES);
  await browser.close();
  console.log(`Done: ${ART_CARD_LOCALES.length} localized homepage art cards, ${(written / 1024).toFixed(0)}KB.`);
  process.exit(0);
}

// The thesis's art card (2026-11-27), alone, so the published v8 cards keep
// their bytes. --only-art-cards draws it with the rest.
if (process.argv.includes('--only-thesis-art-card')) {
  console.log('Rendering the thesis art card…');
  ART.clock = await b64(THESIS_ART_CARD_ART.src, 'image/jpeg');
  const raw = await capture(artThesisCard());
  await browser.close();
  const bytes = await sharp(raw).jpeg({ quality: 86, mozjpeg: true }).toBuffer();
  if (bytes.length > ART_CARD_MAX_BYTES) throw new Error(`${THESIS_ART_CARD}: ${bytes.length} bytes, over the ${ART_CARD_MAX_BYTES}-byte budget`);
  const output = resolve(root, `public${THESIS_ART_CARD}`);
  await mkdir(dirname(output), { recursive: true });
  await writeFile(output, bytes);
  console.log(`Done: ${THESIS_ART_CARD}, ${(bytes.length / 1024).toFixed(0)}KB.`);
  process.exit(0);
}

// Named single page cards alone (--only-art-page-cards=chatgpt), so a new card
// is drawn without redrawing the published ones, which keep their bytes.
const onlyArtPageCardsArg = process.argv.find((arg) => arg.startsWith('--only-art-page-cards='));
if (onlyArtPageCardsArg) {
  const keys = onlyArtPageCardsArg.slice('--only-art-page-cards='.length).split(',').filter(Boolean);
  if (!keys.length) throw new Error(`No art page card named in ${onlyArtPageCardsArg}`);
  console.log(`Rendering the ${keys.join(', ')} art page card${keys.length === 1 ? '' : 's'}…`);
  const { count } = await renderArtPageFamily('page', new Set(keys.map((key) => artPageCardSpec(key).card)));
  await browser.close();
  console.log(`Done: ${count} art page card${count === 1 ? '' : 's'}.`);
  process.exit(0);
}

// The art page card families (2026-11-27), each alone, so every other card
// keeps its bytes: the single page cards, the 78 sign pairs, the 29 cusp
// birthdays and the 12 Chinese zodiac animals. --only-art-cards draws them
// with the rest.
const onlyArtPageFamilies = Object.keys(ART_PAGE_FAMILIES).filter((name) => process.argv.includes(ART_PAGE_FAMILIES[name].flag));
if (onlyArtPageFamilies.length) {
  console.log('Rendering the art page cards…');
  let cards = 0;
  for (const name of onlyArtPageFamilies) cards += (await renderArtPageFamily(name)).count;
  await browser.close();
  console.log(`Done: ${cards} art page cards.`);
  process.exit(0);
}

// The chart twins card in Spanish, French, Italian, Portuguese and Russian
// (2026-11-26), alone, so every other art card keeps its bytes.
// --only-localized-art-cards draws them with the rest.
if (process.argv.includes('--only-localized-chart-twins-cards')) {
  console.log('Rendering the localized chart twins art cards…');
  ART.twins = await b64(CHART_TWINS_ART_CARD_ART.src, 'image/webp');
  let written = 0;
  for (const locale of CHART_TWINS_ART_CARD_LOCALES) {
    const path = chartTwinsArtCard(locale);
    const raw = await capture(localizedChartTwinsCard(locale), fitArtNames);
    const bytes = await sharp(raw).jpeg({ quality: 86, mozjpeg: true }).toBuffer();
    if (bytes.length > ART_CARD_MAX_BYTES) throw new Error(`${path}: ${bytes.length} bytes, over the ${ART_CARD_MAX_BYTES}-byte budget`);
    const output = resolve(root, `public${path}`);
    await mkdir(dirname(output), { recursive: true });
    await writeFile(output, bytes);
    written += bytes.length;
    console.log(`  ${path}, ${(bytes.length / 1024).toFixed(0)}KB`);
  }
  await browser.close();
  console.log(`Done: ${CHART_TWINS_ART_CARD_LOCALES.length} localized chart twins cards, ${(written / 1024).toFixed(0)}KB.`);
  process.exit(0);
}

// The cards on the sign paintings of 2026-12-09 in the v10 folder alone
// (SIGN_PAINTING_ART_CARDS): the English sign guide and horoscope cards and the
// Spanish and Portuguese horoscope cards. The v8 cards they replaced keep their
// bytes, and so does every other card. --only-art-cards draws the English ones
// with the rest, --only-localized-art-cards the Spanish and Portuguese ones.
if (process.argv.includes('--only-vespro-guides')) {
  for (const s of SIGNS) {
    ART.signs[s.slug] = await b64(`public/assets/sign-art/${s.slug}-1200.webp`, 'image/webp');
    ART.icons[s.slug] = await b64(`public/assets/zodiac-icons/400/${s.slug}.webp`, 'image/webp');
  }
  for (const locale of ART_CARD_LOCALES) {
    for (const sign of SIGNS) {
      const path = signArtCard(sign.slug, locale);
      const raw = await capture(localizedSignCard(sign, locale), fitArtNames);
      const bytes = await sharp(raw).jpeg({ quality: 86, mozjpeg: true }).toBuffer();
      if (bytes.length > ART_CARD_MAX_BYTES) throw new Error(path + ' exceeds budget');
      await writeFile(resolve(root, 'public' + path), bytes);
    }
  }
  await browser.close();
  await holdToCeiling('Localized art cards', LOCALIZED_ART_CARD_FILES(), LOCALIZED_ART_CARDS_MAX_TOTAL_BYTES);
  process.exit(0);
}

// The twelve 2027 horoscope cards alone (src/lib/year-moment-2027.mjs), in a
// folder of their own. The v10 cards they replaced keep their bytes for links
// already shared.
if (process.argv.includes('--only-year-moment-cards')) {
  console.log('Rendering the 2027 horoscope cards…');
  let written = 0;
  for (const s of SIGNS) {
    ART.signs[s.slug] = await b64(`public/assets/sign-art/${s.slug}-1200.webp`, 'image/webp');
    ART.icons[s.slug] = await b64(`public/assets/zodiac-icons/400/${s.slug}.webp`, 'image/webp');
    const path = yearMomentArtCard(s.slug);
    const raw = await capture(artYearMomentCard(s), fitArtNames);
    const bytes = await sharp(raw).jpeg({ quality: 86, mozjpeg: true }).toBuffer();
    if (bytes.length > ART_CARD_MAX_BYTES) throw new Error(`${path}: ${bytes.length} bytes, over the ${ART_CARD_MAX_BYTES}-byte budget`);
    const output = resolve(root, `public${path}`);
    await mkdir(dirname(output), { recursive: true });
    await writeFile(output, bytes);
    written += bytes.length;
  }
  await browser.close();
  await holdToCeiling('2027 horoscope cards', YEAR_MOMENT_ART_CARDS, YEAR_MOMENT_ART_CARDS_MAX_TOTAL_BYTES);
  console.log(`Done: ${YEAR_MOMENT_ART_CARDS.length} 2027 horoscope cards, ${(written / 1024).toFixed(0)}KB.`);
  process.exit(0);
}

if (process.argv.includes('--only-v10-art-cards')) {
  console.log('Rendering the v10 art cards, on the Vespro paintings…');
  for (const s of SIGNS) {
    ART.signs[s.slug] = await b64(`public/assets/sign-art/${s.slug}-1200.webp`, 'image/webp');
    ART.icons[s.slug] = await b64(`public/assets/zodiac-icons/400/${s.slug}.webp`, 'image/webp');
  }
  const cards = [
    ...SIGNS.map((s) => [signArtCard(s.slug), artSignCard(s)]),
    ...SIGNS.flatMap((s) => HOROSCOPE_OG_SURFACES.map((surface) => [horoscopeArtCard(s.slug, surface.key), artHoroscopeCard(s, surface)])),
    ...HOROSCOPE_ART_CARD_LOCALES.flatMap((locale) => SIGNS.map((s) => [localizedHoroscopeArtCard(s.slug, locale), localizedHoroscopeCard(s, locale)])),
  ].filter(([path]) => SIGN_PAINTING_ART_CARDS.includes(path));
  // The folder's 2027 cards are replaced ones, kept as published.
  const drawn = SIGN_PAINTING_ART_CARDS.length - REPLACED_YEAR_ART_CARDS.length;
  if (cards.length !== drawn) throw new Error(`--only-v10-art-cards: ${cards.length} cards drawn for the ${drawn} the folder keeps current`);
  let written = 0;
  for (const [path, html] of cards) {
    const raw = await capture(html, fitArtNames);
    const bytes = await sharp(raw).jpeg({ quality: 86, mozjpeg: true }).toBuffer();
    if (bytes.length > ART_CARD_MAX_BYTES) throw new Error(`${path}: ${bytes.length} bytes, over the ${ART_CARD_MAX_BYTES}-byte budget`);
    const output = resolve(root, `public${path}`);
    await mkdir(dirname(output), { recursive: true });
    await writeFile(output, bytes);
    written += bytes.length;
  }
  await holdToCeiling('v10 art cards', SIGN_PAINTING_ART_CARD_FILES(), SIGN_PAINTING_ART_CARDS_MAX_TOTAL_BYTES);
  await browser.close();
  console.log(`Done: ${cards.length} v10 art cards, ${(written / 1024).toFixed(0)}KB.`);
  process.exit(0);
}

if (process.argv.includes('--only-art-cards')) {
  console.log('Rendering the homepage, sign guide and horoscope art cards…');
  ART.poster = await b64(HOME_ART_CARD_POSTER, 'image/jpeg');
  for (const s of SIGNS) {
    ART.signs[s.slug] = await b64(`public/assets/sign-art/${s.slug}-1200.webp`, 'image/webp');
    ART.icons[s.slug] = await b64(`public/assets/zodiac-icons/400/${s.slug}.webp`, 'image/webp');
  }
  ART.twins = await b64(CHART_TWINS_ART_CARD_ART.src, 'image/webp');
  ART.clock = await b64(THESIS_ART_CARD_ART.src, 'image/jpeg');
  const cards = [
    [HOME_ART_CARD, artHomeCard()],
    ...(onNewPaintings('sign', 'English sign guide art cards') ? SIGNS.map((s) => [signArtCard(s.slug), artSignCard(s)]) : []),
    ...(onNewPaintings('horoscope', 'English horoscope art cards')
      ? SIGNS.flatMap((s) => HOROSCOPE_OG_SURFACES.map((surface) => [horoscopeArtCard(s.slug, surface.key), artHoroscopeCard(s, surface)]))
      : []),
    [CHART_TWINS_ART_CARD, artChartTwinsCard()],
    [THESIS_ART_CARD, artThesisCard()],
  ];
  let written = 0;
  for (const [path, html] of cards) {
    const raw = await capture(html, fitArtNames);
    const bytes = await sharp(raw).jpeg({ quality: 86, mozjpeg: true }).toBuffer();
    if (bytes.length > ART_CARD_MAX_BYTES) throw new Error(`${path}: ${bytes.length} bytes, over the ${ART_CARD_MAX_BYTES}-byte budget`);
    const output = resolve(root, `public${path}`);
    await mkdir(dirname(output), { recursive: true });
    await writeFile(output, bytes);
    written += bytes.length;
  }
  let pageCards = 0;
  for (const name of Object.keys(ART_PAGE_FAMILIES)) pageCards += (await renderArtPageFamily(name)).count;
  await holdToCeiling('v10 art cards', SIGN_PAINTING_ART_CARD_FILES(), SIGN_PAINTING_ART_CARDS_MAX_TOTAL_BYTES);
  await browser.close();
  await writeEnglishManifest();
  console.log(`Done: ${cards.length} art cards, ${(written / 1024).toFixed(0)}KB, and ${pageCards} art page cards.`);
  process.exit(0);
}

if (onlyWing) {
  await browser.close();
  const { buildAstrofolioIdentity } = await import('./build-astrofolio-identity.mjs');
  const identity = await buildAstrofolioIdentity();
  console.log(`Done: ${identity.seasons.length} seasonal Astrofolio cards + distinct Terminal card.`);
  process.exit(0);
}

if (onlyHomepage) {
  console.log('Rendering the homepage social card…');
  await shoot(shareCard(), HOMEPAGE_CARD);
  await writeEnglishManifest();
  console.log(`Done: ${count} homepage card, ${(total / 1024).toFixed(0)}KB.`);
  await browser.close();
  process.exit(0);
}

const onlyToolsArg = process.argv.find((arg) => arg.startsWith('--only-tools='));
if (onlyToolsArg) {
  const keys = new Set(onlyToolsArg.slice('--only-tools='.length).split(',').filter(Boolean));
  const chosen = TOOLS.filter((tool) => keys.has(tool.key));
  if (chosen.length !== keys.size) throw new Error(`Unknown tool card key in ${onlyToolsArg}`);
  console.log(`Rendering ${chosen.length} tool card(s)…`);
  for (const tool of chosen) await shoot(toolCard(tool), `tool/${tool.key}.png`);
  await writeEnglishManifest();
  console.log(`Done: ${count} card(s), ${(total / 1024).toFixed(0)}KB.`);
  await browser.close();
  process.exit(0);
}

if (onlyRussian || onlySharingRussian || onlyReturnRussian) {
  console.log('Rendering Russian OG cards…');
  await renderRussianCards(onlySharingRussian, onlyReturnRussian);
  console.log(`Done: ${count} Russian cards, ${(russianTotal / 1024).toFixed(1)}KiB.`);
  await browser.close();
  process.exit(0);
}

if (process.argv.includes('--only-fomo')) {
  console.log('Rendering the /fomo/ share card…');
  await shoot(fomoCard(), 'fomo.png');
  await writeEnglishManifest();
  console.log(`Done: ${count} card(s), ${(total / 1024).toFixed(0)}KB.`);
  await browser.close();
  process.exit(0);
}

if (onlyPeople) {
  console.log('Rendering People pilot OG cards…');
  for (const person of PEOPLE_PILOT) {
    await shoot(personCard(person), `people/${person.slug}.png`);
  }
  await writeEnglishManifest();
  console.log(`Done: ${count} People cards, ${(total / 1024).toFixed(0)}KB.`);
  await browser.close();
  process.exit(0);
}

if (process.argv.includes('--only-almanac')) {
  console.log('Rendering Almanac OG cards…');
  await shoot(almanacCard({
    title: 'The Almanac',
    sub: "What's actually happening up there each month, and what the tradition makes of it.",
    path: '/almanac/',
    hub: true,
  }), 'almanac/index.png');
  for (const entry of almanacEntries) {
    await shoot(almanacCard({
      title: entry.title,
      sub: entry.description,
      path: `/almanac/${entry.slug}/`,
    }), `almanac/${entry.slug}.png`);
  }
  console.log(`Done: ${count} card(s), ${(total / 1024).toFixed(0)}KB.`);
  await browser.close();
  process.exit(0);
}

const PLANET_GLYPHS = {
  sun: '☉', moon: '☽', mercury: '☿', venus: '♀', mars: '♂',
  jupiter: '♃', saturn: '♄', uranus: '♅', neptune: '♆', pluto: '♇',
};

// The events hub card, the cards of published event pages that have none
// yet, and the cards whose printed minute moves to NASA's. The other cards
// already published keep their bytes.
if (process.argv.includes('--only-events')) {
  console.log('Rendering the events hub card and the missing or retimed event cards…');
  await shoot(eventHubCard(), 'events/index.png');
  const minute = (iso) => new Date(iso).toISOString().slice(0, 16);
  for (const event of EVENTS_PUBLICATION.pages) {
    const exists = existsSync(resolve(OUT, `events/${event.id}.png`));
    if (exists && minute(printedInstant(event)) === minute(event.anchor)) continue;
    await shoot(eventCard(event), `events/${event.id}.png`);
  }
  await writeEnglishManifest();
  console.log(`Done: ${count} card(s), ${(total / 1024).toFixed(0)}KB.`);
  await browser.close();
  process.exit(0);
}

if (onlyInvite) {
  console.log('Rendering the private compatibility-invitation card…');
  await shoot(compatibilityInviteCard(), 'tool/compatibility-invite.png');
  console.log(`Done: ${count} card(s), ${(total / 1024).toFixed(0)}KB.`);
  await browser.close();
  process.exit(0);
}

console.log(onlyHoroscopes ? 'Rendering horoscope-family cards…' : 'Rendering Cosmic Void OG cards…');
if (onlyHoroscopes) {
  const horoscopeTool = TOOLS.find((tool) => tool.key === 'horoscopes');
  if (!horoscopeTool) throw new Error('Missing horoscopes tool-card copy');
  await shoot(toolCard(horoscopeTool), 'tool/horoscopes.png');
  for (const s of SIGNS) {
    for (const surface of HOROSCOPE_OG_SURFACES) {
      await shoot(horoscopeCard(s, surface), horoscopeCardPath(s, surface));
    }
  }
} else {
  await shoot(thesisCard(), 'thesis.png');
  if (process.argv.includes('--only-thesis')) {
    console.log(`Done: ${count} card(s), ${(total / 1024).toFixed(0)}KB.`);
    await browser.close();
    process.exit(0);
  }
  await shoot(fomoCard(), 'fomo.png');
  // Keep the established global fallback byte-stable unless a deliberate
  // fallback refresh is explicitly requested.
  if (process.argv.includes('--include-fallback')) await shoot(shareCard(), 'share.png');
  await shoot(almanacCard({
    title: 'The Almanac',
    sub: "What's actually happening up there each month, and what the tradition makes of it.",
    path: '/almanac/',
    hub: true,
  }), 'almanac/index.png');
  for (const entry of almanacEntries) {
    await shoot(almanacCard({
      title: entry.title,
      sub: entry.description,
      path: `/almanac/${entry.slug}/`,
    }), `almanac/${entry.slug}.png`);
  }
  for (const s of SIGNS) await shoot(signCard(s), `sign/${s.slug}.png`);
  for (let i = 0; i < SIGNS.length; i += 1) {
    await shoot(registryLotCard(SIGNS[i], i), `registry/${SIGNS[i].slug}.png`);
  }
  // The v2 URL has a long-lived social-cache history. Preserve its original
  // Registry bytes; the active products share the neutral versioned v4 URL.
  await shoot(wingCard(LEGACY_REGISTRY_CARD_COPY, 'zodiacs.org/registry/', { legacyFooter: true }), 'registry.png');
  await shoot(disclosureCard(), 'disclosure.png');
  await shoot(compatibilityInviteCard(), 'tool/compatibility-invite.png');
  for (const t of TOOLS) await shoot(toolCard(t), `tool/${t.key}.png`);
  for (let i = 0; i < SIGNS.length; i += 1) {
    for (let j = i; j < SIGNS.length; j += 1) {
      await shoot(pairCard(SIGNS[i], SIGNS[j]), `pair/${SIGNS[i].slug}-${SIGNS[j].slug}.png`);
    }
  }
  for (const s of SIGNS) {
    for (const surface of HOROSCOPE_OG_SURFACES) {
      await shoot(horoscopeCard(s, surface), horoscopeCardPath(s, surface));
    }
  }
  for (const s of SIGNS) await shoot(risingCard(s), `rising/${s.slug}.png`);
  for (const [planetKey, glyph] of Object.entries(PLANET_GLYPHS)) {
    await shoot(placementCard(planetKey, glyph), `placements/${planetKey}.png`);
  }
  if (EVENTS_PUBLICATION.hub.indexEligible) {
    await shoot(eventHubCard(), 'events/index.png');
    for (const event of EVENTS_PUBLICATION.pages) {
      await shoot(eventCard(event), `events/${event.id}.png`);
    }
  }
  for (const person of PEOPLE_PILOT) {
    await shoot(personCard(person), `people/${person.slug}.png`);
  }
  await renderRussianCards();
}

// ── Pinterest pins — 1000×1500, the 2:3 ratio pins want ──────────────
function pinShell(body, footer) {
  return `<!doctype html>
<html><head><meta charset="utf-8"><style>${LOCKUP_FACES}
  @font-face { font-family: 'EB Garamond'; font-weight: 500; src: url(${FONTS.serif500}) format('woff2'); }
  @font-face { font-family: 'EB Garamond'; font-weight: 400; font-style: italic; src: url(${FONTS.serifItalic}) format('woff2'); }
  @font-face { font-family: 'Instrument Sans'; font-weight: 100 900; src: url(${FONTS.sans}) format('woff2'); }
  @font-face { font-family: 'JetBrains Mono'; font-weight: 100 800; src: url(${FONTS.mono}) format('woff2'); }
  * { margin: 0; padding: 0; box-sizing: border-box; }
  html, body { width: 1000px; height: 1500px; }
  body { background: ${VOID}; font-family: 'Instrument Sans', sans-serif; color: ${INK}; position: relative; overflow: hidden; }
  .pstage { position: absolute; inset: 110px 84px 150px; display: flex; flex-direction: column; align-items: center; text-align: center; justify-content: center; gap: 44px; }
  .prule { position: absolute; left: 84px; right: 84px; bottom: 150px; height: 1px; background: ${HAIR}; }
  .pfooter { position: absolute; left: 84px; right: 84px; bottom: 48px; font-family: 'JetBrains Mono', monospace; font-size: 22px; letter-spacing: 0.06em; color: ${MUTED}; display: flex; flex-direction: column; align-items: center; gap: 14px; }
  .footer-rest { white-space: nowrap; }${LOCKUP_CSS}
  .kicker { font-family: 'EB Garamond', serif; font-style: italic; font-weight: 400; font-size: 36px; color: ${INK2}; display: block; margin-bottom: 6px; }
  .display { font-family: 'EB Garamond', serif; font-weight: 500; line-height: 1.02; letter-spacing: -0.005em; font-variant-numeric: oldstyle-figures; }
  .sub { font-size: 32px; color: ${INK2}; line-height: 1.5; max-width: 720px; }
  .data { font-family: 'JetBrains Mono', monospace; font-size: 24px; letter-spacing: 0.05em; color: ${MUTED}; }
  .disc { border-radius: 50%; display: block; }
</style></head>
<body>
  ${body}
  <div class="prule"></div>
  ${lockupFooter(footer, 'pfooter')}
</body></html>`;
}

function pinSign(s) {
  const title = signName(s);
  const body = `
  <div class="pstage">
    <span class="kicker">${OG_EN.pin.signGuide.kicker}</span>
    <img class="disc" src="${DISCS[s.slug]}" width="440" height="440" style="box-shadow: 0 44px 130px ${s.hue}45;" />
    <div>
      <div class="display" style="font-size: ${nameSize(title) + 22}px;">${title}</div>
      <div class="data" style="margin-top: 20px;">${s.dates} · ${ELEMENT_LABEL[s.element]} · ${MODALITY_LABEL[s.modality]}</div>
    </div>
    <div class="sub">${s.essence}</div>
  </div>`;
  return pinShell(body, `zodiacs.org/${s.slug}/`);
}

function pinHoroscope(s) {
  const title = signName(s);
  const body = `
  <div class="pstage">
    <span class="kicker">${OG_EN.pin.horoscope.kicker}</span>
    <img class="disc" src="${DISCS[s.slug]}" width="400" height="400" style="box-shadow: 0 44px 130px ${s.hue}45;" />
    <div>
      <div class="display" style="font-size: ${nameSize(title) + 8}px;">${format(OG_EN.pin.horoscope.title, { sign: title })}</div>
      <div class="data" style="margin-top: 20px;">${s.dates}</div>
    </div>
    <div class="sub">${OG_EN.pin.horoscope.subtitle}</div>
  </div>`;
  return pinShell(body, `zodiacs.org/horoscopes/${s.slug}/`);
}

function pinHowTo() {
  const steps = Object.values(OG_EN.pin.howTo.steps)
    .map((t) => `<div class="data" style="font-size: 28px; color: ${INK2};">${t}</div>`)
    .join('');
  const body = `
  <div class="pstage" style="gap: 52px;">
    <span class="kicker">${OG_EN.pin.howTo.kicker}</span>
    ${wheelMark(300, 26)}
    <div class="display" style="font-size: 96px; max-width: 800px;">${OG_EN.pin.howTo.title}</div>
    <div style="display: grid; gap: 18px;">${steps}</div>
  </div>`;
  return pinShell(body, 'zodiacs.org/learn/how-to-read-a-birth-chart/');
}

await page.setViewportSize({ width: 1000, height: 1500 });
if (!onlyHoroscopes) {
  for (const s of SIGNS) await shoot(pinSign(s), `pin/${s.slug}.png`);
}
for (const s of SIGNS) await shoot(pinHoroscope(s), `pin/horoscope-${s.slug}.png`);
if (!onlyHoroscopes) await shoot(pinHowTo(), 'pin/how-to-read-a-birth-chart.png');

await writeEnglishManifest();

await browser.close();

const mb = total / 1024 / 1024;
console.log(`Done — ${count} cards, ${mb.toFixed(2)}MB → public/assets/og/v2/`);
if (mb > 28) {
  console.error('ABORT: generated v2 card set exceeds the 28MB budget — tighten the palette and rerun.');
  process.exit(1);
}
