/**
 * The card art drawn from the site's own chart wheels, each on the void:
 *
 * - `public/assets/art/compatibility-wheels-1200.webp`, the compatibility
 *   hub's card (owner-chosen 2026-11-28): a small wheel tucked against a large
 *   one that runs off the right edge (Charles Eames 2100 px at (1150, -250),
 *   Ray Eames 1050 px at (560, 420)).
 * - `public/assets/art/chart-twins-wheels-1200.webp`, the chart twins card
 *   (owner-chosen mockup T3, 2026-12-03): two wheels of the same size side by
 *   side, overlapping at the middle, with a faint glow in Pisces' mint behind
 *   them (Charles Dickens and Wolfgang Amadeus Mozart, 1250 px at (1000, 175)
 *   and (1650, 175)). The two share an Aquarius Sun and a Sagittarius Moon,
 *   which is what the page matches on; their names never appear on the card.
 * - `public/assets/art/chart-of-the-day-wheel-1200.webp`, the chart of the day
 *   card (owner-approved mockup, 2026-11-28): one large wheel running off the
 *   right edge (Frida Kahlo 1900 px at (950, -150)).
 * - `public/assets/art/group-charts-wheels-1200.webp`, the group charts card
 *   (owner-approved mockup, 2026-11-28): five overlapping wheels of 760 px
 *   (Marie Curie at (820, 60), John Lennon at (1380, 200), Virginia Woolf at
 *   (1080, 620), Albert Einstein at (1640, 780), Frida Kahlo at (560, 720)).
 * - `public/assets/art/birth-chart-wheel-1200.webp`, the birth chart card
 *   (owner-approved, 2026-11-28): the full wheel the birth chart result's sky
 *   lens draws (houses, ASC and MC, the natal bodies, and the transiting sky
 *   on the dashed outer ring with its chords to the natal bodies), 1670 px at
 *   (722, -15), over a faint glow in Libra's hue. Its chart is no one's: the
 *   developer demo's published preset (src/data/developer-demo.json,
 *   /developers/demo/), 15 June 1990, 14:30 in Paris, with Placidus houses,
 *   and the sky of the fixed instant BIRTH_CHART_SKY, so every run draws the
 *   same picture.
 * - `public/assets/art/learn-chart-anatomy-1200.webp`, the learn hub's card
 *   (owner-approved, 2026-11-29): the same wheel 1.05 times closer (1754 px
 *   at (1318, -56)) with four labels in EB Garamond italic (signs, planets,
 *   houses, aspects), each leader ending in a dot on the part it names, found
 *   in the drawn wheel: the Cancer disc, transiting Mars, the house number
 *   12 and the first aspect chord at its height inside the house ring
 *   (within a third of the wheel's width from its centre, since 2026-11-30,
 *   so the dot is on the Mercury to Jupiter line). The labels are drawn over
 *   the wheel art without the alpha lift.
 * - `public/assets/art/birth-chart-closing-wheel-{720,1200}.webp`, behind the
 *   birth chart page's closing panel (owner-approved, 2026-11-29): the birth
 *   chart card's wheel whole and centred on a 2400 × 1350 canvas (1500 px at
 *   (450, -75)); the page dims it to 60%.
 * - `public/assets/art/learn-cover-anatomy-{720,1200}.{avif,webp}`, the Learn
 *   hub's cover (owner-approved, 2026-11-29): the learn card's labelled wheel
 *   redrawn for the cover's 6:5 frame on a 2400 × 2000 canvas, the wheel whole
 *   (1640 px at (640, 180): 120 px clear on the right, and its top and bottom
 *   inside the phone's 4:3 crop). It is the page's largest first-screen
 *   picture, so AVIF too.
 * - `public/assets/art/learn-cover-anatomy-{es,pt,fr,it}-{720,1200}.{avif,webp}`
 *   (ZOD-548), the same cover with its four labels in Spanish, Portuguese,
 *   French and Italian (src/data/learn-cover-art.mjs). Same canvas, wheel and
 *   dots as the English cover, which is left as published; draw only these
 *   with `--only learn-cover-anatomy-`.
 *
 *   npx vite-node --script scripts/build-wheel-art.ts [--only <name part>] [--masters <dir>]
 *
 * With `--masters <dir>` it draws each picture's hero layout instead (the
 * same people's wheels, moved into the right part of the canvas so the left,
 * where a page's headline and intro sit, stays empty), writes the full
 * 2400 × 1600 canvas to `<dir>/{name}.webp` (lossless) and leaves the
 * published 1200px files alone. Those canvases are the originals
 * scripts/build-hero-art.mjs cuts the pages' hero pictures from
 * (src/lib/hero-art.mjs), as it does the photographs' originals.
 *
 * Each wheel is the real <Wheel> (src/lib/wheel/Wheel.tsx) with the props the
 * People page gives it (src/pages/people/[slug].astro), from the person's
 * published chart (the birth chart card's, as above). The cards and their alt text name no one. Chromium draws
 * each wheel on a transparent page; the wheel's sign band is translucent
 * (stroke-opacity 0.12), so every pixel's alpha is raised to the power 0.45
 * to let the band read at card size; then the wheels are laid, back to front,
 * on a 2400 × 1600 void canvas and the result is written at half size, which
 * src/lib/og-art-cards.mjs places on the card. Chromium and libwebp output,
 * so not in the drift job; rerun it when the wheel or any of these people's
 * published charts changes, then `npm run data:og -- --only-art-page-cards`.
 */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { h } from 'preact';
import { render } from 'preact-render-to-string';
import sharp from 'sharp';
import Wheel from '../src/lib/wheel/Wheel';
import { PEOPLE_BY_SLUG } from '../src/lib/people';
import { computeBodies, computeChart } from '../src/lib/engine/full';
import { findInterAspects } from '../src/lib/engine/synastry';
import { buildTransitOverlay } from '../src/lib/scene/overlay';
import { collisionNudge } from '../src/lib/scene/layout';
import { renderTransitOverlay } from '../src/islands/transit/renderTransitOverlay';
import { TRANSIT_ORB } from '../src/lib/transits';
import { SIGNS } from '../src/lib/signs';
import developerDemo from '../src/data/developer-demo.json';
import { LEARN_COVER_LOCALES, LEARN_COVER_WORDS } from '../src/data/learn-cover-art.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const VOID = '#050608';
const CARD_CANVAS = { width: 2400, height: 1600 };
/** Alpha raised to this power, so the translucent sign band reads at card size. */
const ALPHA_POWER = 0.45;
/**
 * The birth chart card's wheel is not a person's: it is the developer demo's
 * preset chart (src/data/developer-demo.json, published on /developers/demo/),
 * a made-up birth on 15 June 1990 at 14:30 in Paris, with Placidus houses,
 * its ASC and MC, and the transiting sky of one fixed instant on the outer
 * ring, drawn as the birth chart result's sky lens draws it.
 */
const BIRTH_CHART = 'developer-demo-preset';
const BIRTH_CHART_SKY = new Date('2026-11-28T12:00:00Z');
const TRANSIT_BODIES = new Set(['Sun', 'Moon', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto']);

interface PlacedWheel { slug: string; size: number; left: number; top: number }
/** A soft glow behind a wheel, in one sign's hue: its centre and radius on the canvas. */
interface Glow { hue: string; cx: number; cy: number; r: number; opacity: number }
/**
 * A label in EB Garamond italic with a leader to a dot on one part of the
 * wheel, found in the drawn wheel itself: a sign's disc (by name), a
 * transiting body's marker, a house number, or the first aspect chord the
 * leader meets at canvas height `y`.
 */
type CalloutTarget = { kind: 'sign'; name: string } | { kind: 'transit'; body: string } | { kind: 'house'; number: string } | { kind: 'aspect'; y: number; within?: number };
interface Callout { word: string; target: CalloutTarget }
interface Callouts { left: number; size: number; items: readonly Callout[] }
/** Each picture's wheels, back to front, on the canvas. */
interface Picture {
  output: string;
  /** The canvas, when not the cards' 2400 × 1600. */
  canvas?: { width: number; height: number };
  /** Page art instead of card art: these widths, in these formats, as `{output}-{width}.{format}`. */
  widths?: readonly number[];
  formats?: readonly ('webp' | 'avif')[];
  glow?: Glow;
  wheels: readonly PlacedWheel[];
  callouts?: Callouts;
  /** The hero layout `--masters` draws instead of `wheels`. */
  hero?: readonly PlacedWheel[];
}
/** The Learn cover with a language's words in place of the English ones. */
function learnCover(locale: (typeof LEARN_COVER_LOCALES)[number]): Picture {
  const words = LEARN_COVER_WORDS[locale];
  return {
    output: `public/assets/art/learn-cover-anatomy-${locale}`,
    canvas: { width: 2400, height: 2000 },
    widths: [720, 1200],
    formats: ['avif', 'webp'],
    glow: { hue: SIGNS.find((sign) => sign.slug === 'libra')!.hue, cx: 1460, cy: 1000, r: 960, opacity: 0.16 },
    wheels: [
      { slug: BIRTH_CHART, size: 1640, left: 640, top: 180 },
    ],
    callouts: {
      left: 80,
      size: 128,
      items: [
        { word: words.signs, target: { kind: 'sign', name: 'Cancer' } },
        { word: words.planets, target: { kind: 'transit', body: 'Mars' } },
        { word: words.houses, target: { kind: 'house', number: '12' } },
        { word: words.aspects, target: { kind: 'aspect', y: 1246, within: 0.29 } },
      ],
    },
  };
}

const PICTURES: readonly Picture[] = [
  // The chart twins card (owner-chosen, 2026-12-03): two published charts that
  // share a Sun and a Moon sign, the same size, side by side.
  {
    output: 'public/assets/art/chart-twins-wheels-1200.webp',
    glow: { hue: SIGNS.find((sign) => sign.slug === 'pisces')!.hue, cx: 1900, cy: 800, r: 900, opacity: 0.14 },
    wheels: [
      { slug: 'charles-dickens', size: 1250, left: 1000, top: 175 },
      { slug: 'wolfgang-amadeus-mozart', size: 1250, left: 1650, top: 175 },
    ],
    // The page's headline picture (owner-approved, 2026-12-03): the same two
    // wheels smaller, clear of the intro at every width (nothing left of x
    // 1350), the second running off the right edge as on the card.
    hero: [
      { slug: 'charles-dickens', size: 900, left: 1360, top: 350 },
      { slug: 'wolfgang-amadeus-mozart', size: 900, left: 1828, top: 350 },
    ],
  },
  {
    output: 'public/assets/art/compatibility-wheels-1200.webp',
    wheels: [
      { slug: 'charles-eames', size: 2100, left: 1150, top: -250 },
      { slug: 'ray-eames', size: 1050, left: 560, top: 420 },
    ],
    // Clear of the intro at every width: nothing left of x 1350.
    hero: [
      { slug: 'charles-eames', size: 1800, left: 1640, top: -200 },
      { slug: 'ray-eames', size: 760, left: 1360, top: 700 },
    ],
  },
  {
    output: 'public/assets/art/chart-of-the-day-wheel-1200.webp',
    wheels: [
      { slug: 'frida-kahlo', size: 1900, left: 950, top: -150 },
    ],
    hero: [
      { slug: 'frida-kahlo', size: 1900, left: 1250, top: -150 },
    ],
  },
  {
    output: 'public/assets/art/group-charts-wheels-1200.webp',
    wheels: [
      { slug: 'marie-curie', size: 760, left: 820, top: 60 },
      { slug: 'john-lennon', size: 760, left: 1380, top: 200 },
      { slug: 'virginia-woolf', size: 760, left: 1080, top: 620 },
      { slug: 'albert-einstein', size: 760, left: 1640, top: 780 },
      { slug: 'frida-kahlo', size: 760, left: 560, top: 720 },
    ],
    hero: [
      { slug: 'marie-curie', size: 620, left: 1200, top: 140 },
      { slug: 'john-lennon', size: 620, left: 1720, top: 60 },
      { slug: 'virginia-woolf', size: 620, left: 1460, top: 560 },
      { slug: 'albert-einstein', size: 620, left: 1960, top: 640 },
      { slug: 'frida-kahlo', size: 620, left: 1220, top: 980 },
    ],
  },
  // The birth chart card (owner-approved, 2026-11-28): the full wheel the
  // birth chart result draws, whole and large, with a faint glow in Libra's
  // hue (the brand ring's front sign) behind it.
  {
    output: 'public/assets/art/birth-chart-wheel-1200.webp',
    glow: { hue: SIGNS.find((sign) => sign.slug === 'libra')!.hue, cx: 1557, cy: 820, r: 900, opacity: 0.16 },
    wheels: [
      { slug: BIRTH_CHART, size: 1670, left: 722, top: -15 },
    ],
  },
  // The learn hub's card (owner-approved, 2026-11-29): the same wheel, closer
  // (1.05 times, its left half on the canvas), with four labels for what the
  // learn guides cover, each dot on the thing it names. 104 px type on the
  // canvas is about 36 px on the card.
  {
    output: 'public/assets/art/learn-chart-anatomy-1200.webp',
    glow: { hue: SIGNS.find((sign) => sign.slug === 'libra')!.hue, cx: 2195, cy: 821, r: 945, opacity: 0.16 },
    wheels: [
      { slug: BIRTH_CHART, size: 1754, left: 1318, top: -56 },
    ],
    callouts: {
      left: 860,
      size: 104,
      items: [
        { word: 'signs', target: { kind: 'sign', name: 'Cancer' } },
        { word: 'planets', target: { kind: 'transit', body: 'Mars' } },
        { word: 'houses', target: { kind: 'house', number: '12' } },
        { word: 'aspects', target: { kind: 'aspect', y: 1039, within: 0.33 } },
      ],
    },
  },
  // The birth chart page's closing panel (owner-approved, 2026-11-29): the
  // same wheel whole and centred on a 16:9 canvas, its hub behind the
  // panel's headline; the page dims it.
  {
    output: 'public/assets/art/birth-chart-closing-wheel',
    canvas: { width: 2400, height: 1350 },
    widths: [720, 1200],
    formats: ['webp'],
    glow: { hue: SIGNS.find((sign) => sign.slug === 'libra')!.hue, cx: 1200, cy: 675, r: 900, opacity: 0.14 },
    wheels: [
      { slug: BIRTH_CHART, size: 1500, left: 450, top: -75 },
    ],
  },
  // The profile's empty invitations list (owner-approved, 2026-12-01): the
  // compatibility page's two wheels, both whole, overlapping at the centre
  // of a 2:1 canvas; the panel fades the picture's edges.
  {
    output: 'public/assets/art/profile-invitation-wheels',
    canvas: { width: 2400, height: 1200 },
    widths: [720, 1200],
    formats: ['webp'],
    wheels: [
      { slug: 'charles-eames', size: 1060, left: 1090, top: 70 },
      { slug: 'ray-eames', size: 700, left: 560, top: 330 },
    ],
  },
  // The Learn hub's cover (owner-approved, 2026-11-29): the learn card's
  // labelled wheel redrawn for the cover's 6:5 frame. It is the page's
  // largest first-screen picture, so it ships as AVIF too.
  {
    output: 'public/assets/art/learn-cover-anatomy',
    canvas: { width: 2400, height: 2000 },
    widths: [720, 1200],
    formats: ['avif', 'webp'],
    glow: { hue: SIGNS.find((sign) => sign.slug === 'libra')!.hue, cx: 1460, cy: 1000, r: 960, opacity: 0.16 },
    wheels: [
      { slug: BIRTH_CHART, size: 1640, left: 640, top: 180 },
    ],
    callouts: {
      left: 80,
      size: 128,
      items: [
        { word: 'signs', target: { kind: 'sign', name: 'Cancer' } },
        { word: 'planets', target: { kind: 'transit', body: 'Mars' } },
        { word: 'houses', target: { kind: 'house', number: '12' } },
        { word: 'aspects', target: { kind: 'aspect', y: 1246, within: 0.29 } },
      ],
    },
  },
  // The Learn cover in the four released languages (ZOD-548): the English
  // cover's wheel, canvas, callout positions and dots, byte for byte the same
  // layout, with the labels in that language's words (src/data/learn-cover-art.mjs).
  // English is not drawn again.
  ...LEARN_COVER_LOCALES.map((locale): Picture => learnCover(locale)),
  // The assistant cards' two wheel pieces (0.7.0), centred, beside the cards'
  // photographs in public/assets/card-art/photo/. Chart twins: two published
  // charts with the same Sun and Moon signs, linked. The fallback for chart
  // cards: the birth chart card's wheel, whole.
  {
    output: 'public/assets/card-art/photo/chart-twins-1200.webp',
    wheels: [
      { slug: 'albert-einstein', size: 1250, left: 235, top: 175 },
      { slug: 'victor-hugo', size: 1250, left: 915, top: 175 },
    ],
  },
  {
    output: 'public/assets/card-art/photo/chart-1200.webp',
    glow: { hue: SIGNS.find((sign) => sign.slug === 'libra')!.hue, cx: 1200, cy: 800, r: 900, opacity: 0.14 },
    wheels: [
      { slug: BIRTH_CHART, size: 1500, left: 450, top: 50 },
    ],
  },
];

/** The preset chart with its houses, angles and the fixed sky on the outer ring, as the transit ring draws it. */
function birthChartMarkup(): string {
  const { input } = developerDemo.chart;
  const utc = new Date(developerDemo.chart.answer.result.instant);
  const chart = computeChart({ utc, latitude: input.latitude, longitude: input.longitude, houseSystem: 'placidus', timeKnown: true });
  const bodies = chart.bodies.filter((b) => b.body !== 'South Node').map(({ body, lon, retrograde }) => ({ body, lon, retrograde }));
  const natal = chart.bodies.map(({ body, lon }) => ({ body, lon }));
  const sky = computeBodies(BIRTH_CHART_SKY).filter((b) => TRANSIT_BODIES.has(b.body)).map(({ body, lon, retrograde }) => ({ body, lon, retrograde }));
  const transiting = sky.filter((b) => b.body !== 'Moon').map(({ body, lon }) => ({ body, lon }));
  const hits = findInterAspects(transiting, natal).filter((hit) => hit.orb <= TRANSIT_ORB);
  const overlay = buildTransitOverlay('The sky', sky, hits, null);
  const natalDraw = collisionNudge(bodies);
  return render(h(Wheel as any, {
    bodies,
    asc: chart.angles?.asc ?? null,
    mc: chart.angles?.mc ?? null,
    cusps: chart.houses?.cusps ?? null,
    aspects: [],
    renderOverlay: (geo: any) => renderTransitOverlay(overlay, (name) => natalDraw.get(name) ?? null, () => {}, geo, {}),
    ariaLabel: 'A sample birth chart with the transiting sky',
  }));
}

/** The wheel exactly as the person's page renders it, minus the entrance animation. */
function wheelMarkup(slug: string): string {
  if (slug === BIRTH_CHART) return inlineDiscs(birthChartMarkup());
  const person = PEOPLE_BY_SLUG.get(slug);
  if (!person) throw new Error(`build-wheel-art: no published person ${slug}`);
  const markup = render(h(Wheel as any, {
    bodies: person.placements.map((placement) => ({ body: placement.body, lon: placement.longitude, retrograde: placement.retrograde })),
    aspects: person.aspectsStableAcrossCivilDay.map((aspect) => ({ a: aspect.a, b: aspect.b, type: aspect.type })),
    ariaLabel: `Time-unknown chart wheel for ${person.displayName}`,
  }));
  return inlineDiscs(markup);
}

/** The sign discs are site paths; the page here has no origin, so inline them. */
function inlineDiscs(markup: string): string {
  return markup.replace(/href="(\/assets\/zodiac-icons\/[^"]+\.webp)"/gu, (_match, path: string) => (
    `href="data:image/webp;base64,${readFileSync(resolve(root, `public${path}`)).toString('base64')}"`
  ));
}

const MONO = readFileSync(resolve(root, 'public/fonts/jetbrains-mono-latin-wght-normal.woff2')).toString('base64');
const ITALIC = readFileSync(resolve(root, 'public/fonts/eb-garamond-latin-400-italic.woff2')).toString('base64');

/** Each callout's dot, in the wheel page's pixels, found in the drawn wheel. */
async function calloutDots(page: any, items: readonly Callout[], wheel: PlacedWheel) {
  return page.evaluate(({ items, size, top }: { items: Callout[]; size: number; top: number }) => {
    const box = (element: Element | null | undefined) => {
      if (!element) throw new Error('build-wheel-art: a callout target is missing from the wheel');
      const rect = element.getBoundingClientRect();
      return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2, w: rect.width };
    };
    return items.map(({ target }) => {
      if (target.kind === 'sign') {
        const disc = box([...document.querySelectorAll('image')].find((image) => image.querySelector('title')?.textContent === target.name));
        return { x: disc.x - disc.w * 0.3, y: disc.y };
      }
      if (target.kind === 'transit') {
        const marker = box(document.querySelector(`[data-transit="transit:${target.body}"] circle`));
        return { x: marker.x - marker.w * 0.36, y: marker.y };
      }
      if (target.kind === 'house') {
        const number = box([...document.querySelectorAll('text')].find((text) => text.textContent?.trim() === target.number));
        return { x: number.x, y: number.y };
      }
      // The first chord, from the left, that the leader meets inside the house ring.
      // Chord ends are in the wheel's viewBox units, and the viewBox does not start
      // at zero; everything here is in the page's pixels, the wheel drawn at `size`.
      const view = (document.querySelector('svg') as SVGSVGElement).viewBox.baseVal;
      const k = size / view.width;
      const y = target.y - top;
      const c = size / 2;
      const hits = [...document.querySelectorAll('.wheel__overlay line')]
        .filter((line) => line.getAttribute('stroke') !== 'transparent')
        .map((line) => ['x1', 'y1', 'x2', 'y2'].map((name, index) => (Number(line.getAttribute(name)) - (index % 2 ? view.y : view.x)) * k))
        .filter(([, y1, , y2]) => (y - y1) * (y - y2) < 0)
        .map(([x1, y1, x2, y2]) => x1 + ((y - y1) / (y2 - y1)) * (x2 - x1))
        .filter((x) => Math.hypot(x - c, y - c) < size * (target.within ?? 0.36))
        .sort((a, b) => a - b);
      if (!hits.length) throw new Error(`build-wheel-art: no aspect chord at y ${target.y}`);
      return { x: hits[0], y };
    });
  }, { items, size: wheel.size, top: wheel.top });
}

/** The labels, their leaders and dots, drawn on a clear canvas over the wheel art (no alpha lift). */
async function calloutLayer(callouts: Callouts, dots: readonly { x: number; y: number }[], CANVAS: { width: number; height: number }) {
  const page = await browser.newPage({ viewport: CANVAS, deviceScaleFactor: 1 });
  const rows = callouts.items.map((item, index) => {
    const { x, y } = dots[index];
    return `<div class="c" style="left: ${callouts.left}px; top: ${(y - 60).toFixed(1)}px; width: ${(x - callouts.left).toFixed(1)}px;">${item.word}<i></i></div>`
      + `<div class="d" style="left: ${(x - 11).toFixed(1)}px; top: ${(y - 11).toFixed(1)}px;"></div>`;
  }).join('');
  await page.setContent(`<!doctype html><html><head><meta charset="utf-8"><style>
    @font-face { font-family: 'EB Garamond'; font-style: italic; src: url(data:font/woff2;base64,${ITALIC}) format('woff2'); }
    html, body { margin: 0; background: transparent; }
    body { width: ${CANVAS.width}px; height: ${CANVAS.height}px; position: relative; overflow: hidden; }
    .c { position: absolute; display: flex; align-items: center; height: 120px; font: italic 400 ${callouts.size}px 'EB Garamond'; color: #EEF1F7; }
    .c i { flex: 1; height: 3px; background: #8E96AB; margin: 14px 0 0 30px; }
    .d { position: absolute; width: 22px; height: 22px; border-radius: 50%; background: #EEF1F7; }
  </style></head><body>${rows}</body></html>`, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  const shot = await page.screenshot({ omitBackground: true });
  await page.close();
  return shot;
}

const mastersAt = process.argv.indexOf('--masters');
const mastersDir = mastersAt === -1 ? null : resolve(process.argv[mastersAt + 1] ?? '');
const browser = await chromium.launch();
try {
  const only = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1] : null;
  for (const picture of PICTURES) {
    if (only && !picture.output.includes(only)) continue;
    const CANVAS = picture.canvas ?? CARD_CANVAS;
    const layers = [];
    let dots: { x: number; y: number }[] = [];
    if (mastersDir && !picture.hero) continue;
    for (const wheel of mastersDir ? picture.hero! : picture.wheels) {
      const page = await browser.newPage({ viewport: { width: wheel.size, height: wheel.size }, deviceScaleFactor: 1 });
      await page.setContent(`<!doctype html><html><head><meta charset="utf-8"><style>
        @font-face { font-family: 'JetBrains Mono'; src: url(data:font/woff2;base64,${MONO}) format('woff2'); }
        :root { --font-mono: 'JetBrains Mono', monospace; }
        html, body { margin: 0; background: transparent; }
        svg { display: block; width: ${wheel.size}px; height: ${wheel.size}px; }
      </style></head><body>${wheelMarkup(wheel.slug)}</body></html>`, { waitUntil: 'load' });
      await page.evaluate(async () => {
        await document.fonts.ready;
        await Promise.all([...document.querySelectorAll('image')].map((image) => new Promise((done) => {
          const probe = new Image();
          probe.onload = probe.onerror = done;
          probe.src = image.getAttribute('href') ?? '';
        })));
      });
      if (picture.callouts) {
        dots = (await calloutDots(page, picture.callouts.items, wheel)).map(({ x, y }: { x: number; y: number }) => ({ x: x + wheel.left, y: y + wheel.top }));
      }
      const shot = await page.locator('svg').screenshot({ omitBackground: true });
      await page.close();
      const { data, info } = await sharp(shot).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
      for (let i = 3; i < data.length; i += 4) data[i] = Math.round(255 * (data[i] / 255) ** ALPHA_POWER);
      const raised = await sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } }).png().toBuffer();
      // Crop what falls outside the canvas, so sharp can composite it.
      const left = Math.max(0, wheel.left);
      const top = Math.max(0, wheel.top);
      const width = Math.min(CANVAS.width, wheel.left + info.width) - left;
      const height = Math.min(CANVAS.height, wheel.top + info.height) - top;
      const input = await sharp(raised).extract({ left: left - wheel.left, top: top - wheel.top, width, height }).png().toBuffer();
      layers.push({ input, left, top });
    }
    if (picture.glow) {
      const { hue, cx, cy, r, opacity } = picture.glow;
      layers.unshift({ input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${CANVAS.width}" height="${CANVAS.height}"><defs><radialGradient id="g" cx="${cx}" cy="${cy}" r="${r}" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${hue}" stop-opacity="${opacity}"/><stop offset="1" stop-color="${hue}" stop-opacity="0"/></radialGradient></defs><rect width="100%" height="100%" fill="url(#g)"/></svg>`), left: 0, top: 0 });
    }
    if (picture.callouts) layers.push({ input: await calloutLayer(picture.callouts, dots, CANVAS), left: 0, top: 0 });
    const composite = await sharp({ create: { ...CANVAS, channels: 3, background: VOID } }).composite(layers).png().toBuffer();
    if (mastersDir) {
      const name = picture.output.replace(/^.*\//u, '').replace(/-1200\.webp$/u, '');
      const master = await sharp(composite).webp({ lossless: true, effort: 6 }).toFile(resolve(mastersDir, `${name}.webp`));
      console.log(`build-wheel-art: master ${name}.webp, ${master.width} × ${master.height}`);
      continue;
    }
    if (picture.widths) {
      for (const width of picture.widths) {
        for (const format of picture.formats ?? ['webp']) {
          const file = `${picture.output}-${width}.${format}`;
          const sized = sharp(composite).resize({ width });
          const written = await (format === 'avif' ? sized.avif({ quality: 52, effort: 6 }) : sized.webp({ quality: 82, effort: 6 })).toFile(resolve(root, file));
          console.log(`build-wheel-art: ${file}, ${written.width} × ${written.height}, ${(written.size / 1024).toFixed(0)}KB`);
        }
      }
      continue;
    }
    const written = await sharp(composite).resize({ width: CANVAS.width / 2 }).webp({ quality: 86, effort: 6 }).toFile(resolve(root, picture.output));
    console.log(`build-wheel-art: ${picture.output}, ${written.width} × ${written.height}, ${(written.size / 1024).toFixed(0)}KB`);
  }
} finally {
  await browser.close();
}
