// ZOD-427: the story-first first screen of /astrofolio/ and the quiet Race
// bridge. The edition shows one sign's artwork, its heritage line and three
// plain answers before any price or purchase control. Only verified profile
// access can personalize the edition. Every Race bridge into the collection
// explains that buying never adds points.
import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { describe, expect, it, vi } from 'vitest';
import { openEdition } from '../tests/helpers/astrofolio-edition.mjs';
import { PROFILE_SUN_SIGN_KEY } from '../src/lib/profile/sun-sign-reader.mjs';
import {
  EDITION_ART_SIZES,
  EDITION_ART_TIERS,
  EDITION_COPY,
  EDITION_END,
  EDITION_START,
  EDITION_STORIES,
  editionArtSrcset,
  editionSigns,
  renderStaticEdition,
} from './astrofolio-edition.mjs';
import { stampAstrofolioSeason } from './stamp-astrofolio-season.mjs';
import { findConsumerBoundaryViolations } from './consumer-boundary-lib.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (path) => readFile(resolve(root, path), 'utf8');
const registry = JSON.parse(await read('public/registry/zodiacs.registry.json'));
const SIGNS = [
  'aries', 'taurus', 'gemini', 'cancer', 'leo', 'virgo',
  'libra', 'scorpio', 'sagittarius', 'capricorn', 'aquarius', 'pisces',
];
const DASHES = /[–—]/u;

function functionBlock(source, name) {
  const start = source.indexOf(`    function ${name}(`);
  expect(start, `${name} exists`).toBeGreaterThanOrEqual(0);
  const end = source.indexOf('\n    function ', start + 1);
  return source.slice(start, end < 0 ? source.length : end);
}

function region(html) {
  const start = html.indexOf(EDITION_START);
  const end = html.indexOf(EDITION_END);
  expect(start, 'the edition region exists').toBeGreaterThanOrEqual(0);
  expect(end, 'the edition region closes').toBeGreaterThan(start);
  return html.slice(start + EDITION_START.length, end);
}

function visibleText(html) {
  return html
    .replace(/<script\b[\s\S]*?<\/script>/giu, ' ')
    .replace(/<[^>]+>/gu, ' ')
    .replace(/&amp;/gu, '&')
    .replace(/\s+/gu, ' ')
    .trim();
}

function ordered(source, needles) {
  let cursor = -1;
  for (const needle of needles) {
    const next = source.indexOf(needle, cursor + 1);
    expect(next, `${needle} follows the previous item`).toBeGreaterThan(cursor);
    cursor = next;
  }
}

// A small stand-in for the shell's DOM: exactly the elements the edition's
// pre-paint script touches, built from the rendered markup.
class FakeElement {
  constructor(attributes = {}, text = '') {
    this.attributes = new Map(Object.entries(attributes));
    this.classes = new Set(String(attributes.class || '').split(/\s+/u).filter(Boolean));
    this.textContent = text;
    this.children = [];
    this.listeners = {};
    const properties = {};
    this.style = { properties, setProperty: (name, value) => { properties[name] = value; } };
  }
  getAttribute(name) { return this.attributes.has(name) ? this.attributes.get(name) : null; }
  setAttribute(name, value) { this.attributes.set(name, String(value)); }
  removeAttribute(name) { this.attributes.delete(name); }
  hasAttribute(name) { return this.attributes.has(name); }
  get classList() {
    return {
      toggle: (name, force) => { if (force) this.classes.add(name); else this.classes.delete(name); },
      contains: (name) => this.classes.has(name),
    };
  }
  descendants() { return this.children.flatMap((child) => [child, ...child.descendants()]); }
  matches(selector) {
    const attribute = /^\[([a-z-]+)(?:="([^"]*)")?\]$/u.exec(selector);
    if (attribute) return this.hasAttribute(attribute[1]) && (attribute[2] === undefined || this.getAttribute(attribute[1]) === attribute[2]);
    if (selector.startsWith('.')) return this.classes.has(selector.slice(1));
    return false;
  }
  querySelectorAll(selector) {
    const parts = selector.trim().split(/\s+/u);
    let scope = [this];
    for (const part of parts) scope = scope.flatMap((node) => node.descendants().filter((child) => child.matches(part)));
    return scope;
  }
  querySelector(selector) { return this.querySelectorAll(selector)[0] ?? null; }
  addEventListener(type, listener) { this.listeners[type] = listener; }
}

function attributesOf(tag) {
  const found = {};
  for (const [, name, value = ''] of tag.matchAll(/\s([a-z-]+)(?:="([^"]*)")?/gu)) found[name] = value;
  return found;
}

function buildShell(markup) {
  const section = new FakeElement(attributesOf(markup.match(/<section [^>]*>/u)[0]));
  const layerTag = markup.match(/<div class="edition__layer[^>]*>/u)[0];
  const layer = new FakeElement(attributesOf(layerTag));
  const stars = new FakeElement(attributesOf(markup.match(/<img class="edition__stars"[^>]*>/u)[0]));
  const figure = new FakeElement(attributesOf(markup.match(/<img class="edition__figure"[^>]*>/u)[0]));
  layer.children.push(stars, figure);
  section.children.push(layer);
  for (const [, tag, body] of markup.matchAll(/(<div class="edition__story[^>]*>)([\s\S]*?)<\/div>/gu)) {
    const panel = new FakeElement(attributesOf(tag));
    panel.children.push(
      new FakeElement({ class: 'edition__tag', 'data-edition-tag': '' }, body.match(/data-edition-tag>([^<]*)</u)[1]),
      new FakeElement({ class: 'edition__name' }, body.match(/<h2 class="edition__name">([^<]*)</u)[1]),
    );
    section.children.push(panel);
  }
  for (const [tag] of markup.matchAll(/<a class="edition__sign"[^>]*>/gu)) section.children.push(new FakeElement(attributesOf(tag)));
  return section;
}

// The slot EDITION_ART_SIZES gives a viewport width, for the forms it uses.
function editionSlot(width) {
  for (const entry of EDITION_ART_SIZES.split(', ')) {
    const [, max, value] = /^(?:\(max-width: (\d+)px\) )?(.+)$/u.exec(entry);
    if (max && width > Number(max)) continue;
    const px = /^(\d+)px$/u.exec(value);
    if (px) return Number(px[1]);
    const calc = /^calc\((\d+)vw - (\d+)px\)$/u.exec(value);
    if (!calc) throw new Error(`unexpected size ${value}`);
    return (Number(calc[1]) * width) / 100 - Number(calc[2]);
  }
  throw new Error(`no size for ${width}px`);
}

function runEdition({ saved = null, search = '', now = '2026-12-04T12:00:00Z' } = {}) {
  const markup = renderStaticEdition(registry, 'leo', { indent: '' });
  const script = markup.match(/<script>([\s\S]*?)<\/script>/u)[1];
  const section = buildShell(markup);
  const writes = [];
  const location = new Proxy({ search }, {
    set(target, key) { writes.push(`location.${String(key)}`); return true; },
    get(target, key) {
      if (key !== 'search') writes.push(`location.${String(key)}`);
      return target[key];
    },
  });
  const fixed = new Date(now).getTime();
  class FixedDate extends Date {
    constructor(...args) { super(...(args.length ? args : [fixed])); }
  }
  vm.runInNewContext(script, {
    document: { getElementById: (id) => (id === 'edition' ? section : null) },
    localStorage: {
      getItem: (key) => { writes.push(`localStorage.getItem(${key})`); return saved; },
      setItem: (key) => { writes.push(`localStorage.setItem(${key})`); },
      removeItem: (key) => { writes.push(`localStorage.removeItem(${key})`); },
    },
    location,
    URLSearchParams,
    Date: FixedDate,
    Object,
    String,
  });
  const panels = section.querySelectorAll('[data-edition-story]');
  const active = panels.filter((panel) => panel.classes.has('is-active'));
  const discs = section.querySelectorAll('[data-edition-sign]');
  return {
    section,
    writes,
    active: active.map((panel) => panel.getAttribute('data-edition-story')),
    hidden: panels.filter((panel) => !panel.classes.has('is-active')).every((panel) => panel.getAttribute('aria-hidden') === 'true' && panel.hasAttribute('inert')),
    current: discs.filter((disc) => disc.getAttribute('aria-current') === 'true').map((disc) => disc.getAttribute('data-edition-sign')),
    tags: Object.fromEntries(panels.map((panel) => [panel.getAttribute('data-edition-story'), panel.querySelector('[data-edition-tag]').textContent])),
    layer: section.querySelector('[data-edition-layer]'),
    figure: section.querySelector('.edition__figure'),
    stars: section.querySelector('.edition__stars'),
  };
}

describe('Astrofolio story-first edition (ZOD-427)', () => {
  it('opens the page with the edition and keeps every price and purchase control one step below', async () => {
    const html = await read('public/astrofolio/index.html');
    const main = html.slice(html.indexOf('<main class="static-campaign"'), html.indexOf('</main>'));
    const edition = region(html);
    // Nothing but the in-page navigation comes before the edition.
    expect(main.indexOf(EDITION_START)).toBeLessThan(main.indexOf('<section'));
    expect(main.slice(0, main.indexOf(EDITION_START))).not.toMatch(/<section|data-fomo-buy|vitrine-price/u);
    expect(main).toContain('<a href="#edition" aria-current="page">Astrofolio</a>');
    // One h1, and it is the story's.
    expect(html.match(/<h1\b/gu)).toHaveLength(1);
    expect(edition).toContain(`<h1 id="static-edition-title">${EDITION_COPY.title}</h1>`);
    // The hierarchy: the headline, the artwork, the story, the twelve, the
    // three answers, then the way on to the collection and buying.
    ordered(edition, [
      '<p class="edition__kicker">Astrofolio</p>',
      '<h1 id="static-edition-title">',
      '<figure class="edition__art">',
      '<div class="edition__stories">',
      'class="edition__picker" role="group" aria-label="Choose a sign"',
      '<dl class="edition__explain">',
      '<p class="edition__onward"><a href="#official-twelve">',
    ]);
    // No price, no purchase control, no market or Terminal link in the edition.
    expect(edition).not.toMatch(/data-fomo-buy|fomo\.family|Buy with Fomo|vitrine-price|campaign-bag|\$\d|market cap|liquidity|leaderboard|href="\/terminal\//iu);
    const body = html.indexOf('<body');
    const end = html.indexOf(EDITION_END);
    for (const marker of ['data-fomo-buy=', 'fomo.family/coin', 'class="vitrine-price', 'class="campaign-bag campaign-bag--static', 'href="/terminal/', 'class="consumer-market-leaderboard']) {
      const first = html.indexOf(marker, body);
      expect(first, `${marker} is on the page`).toBeGreaterThan(body);
      expect(first, `${marker} follows the edition`).toBeGreaterThan(end);
    }
    // Every required disclosure and canonical record link is still on the page.
    for (const copy of [
      'Prices can swing sharply and may fall to zero. Buy only what you can afford to lose.',
      'Zodiac tokens are speculative and can be volatile or hard to sell.',
      'Astrology has no established predictive relationship with asset prices.',
      'Purchase links open independent services with their own terms and risks.',
      'href="/registry/zodiacs.registry.json"',
      'href="/registry/">Browse all twelve records',
      'data-terminal-market-notice',
    ]) expect(html, copy).toContain(copy);
    // Each story points at its sign's canonical record and its free guide.
    for (const sign of SIGNS) {
      expect(edition).toContain(`<a class="edition__record" href="/registry/${sign}/">`);
      expect(edition).toContain(`<a class="edition__guide" href="/${sign}/">`);
      expect(edition).toContain(`data-edition-sign="${sign}"`);
    }
  });

  it('says what the token is, what it is not, and that buying is never required', async () => {
    const [html, source] = await Promise.all([read('public/astrofolio/index.html'), read('src/app.jsx')]);
    const edition = region(html);
    const boxes = [...edition.matchAll(/<div class="edition__box"><dt>([^<]*)<\/dt><dd>([^<]*)<\/dd><\/div>/gu)]
      .map(([, term, text]) => ({ term, text }));
    expect(boxes).toEqual(EDITION_COPY.explain.map(({ term, text }) => ({ term, text })));
    expect(boxes.map(({ term }) => term)).toEqual(['What it is', 'What it is not', 'Zero pressure']);
    expect(boxes[2].text).toContain('Buying never adds Race points.');
    expect(boxes[1].text).toContain('Prices can swing sharply and may fall to zero.');
    // The application says the same three things in the same words.
    const explain = source.slice(source.indexOf('    const EDITION_EXPLAIN = Object.freeze(['), source.indexOf('    const editionWarmed'));
    for (const { term, text } of EDITION_COPY.explain) {
      expect(explain).toContain(`term: '${term}'`);
      expect(explain).toContain(`text: '${text}'`);
    }
    const component = functionBlock(source, 'CampaignEdition');
    for (const copy of [
      `<p className="edition__kicker">${EDITION_COPY.kicker}</p>`,
      `<h1 id="edition-title">${EDITION_COPY.title}</h1>`,
      `aria-label="${EDITION_COPY.pickerLabel}"`,
      `<span>${EDITION_COPY.onward}</span>`,
      '<dl className="edition__explain">',
    ]) expect(component).toContain(copy);
    expect(functionBlock(source, 'editionTag')).toContain(`return '${EDITION_COPY.savedTag}';`);
    expect(functionBlock(source, 'editionTag')).toContain(`return '${EDITION_COPY.seasonTag}';`);
    expect(functionBlock(source, 'EditionArt')).toContain(EDITION_COPY.credit);
    expect(source).toContain(`const EDITION_ART_SIZES = '${EDITION_ART_SIZES}';`);
  });

  it('carries no market read, purchase control or address-bar write in the hydrated edition', async () => {
    const source = await read('src/app.jsx');
    const blocks = ['CampaignEdition', 'EditionArt', 'EditionLayer', 'warmEditionArt', 'editionTag', 'editionNature']
      .map((name) => functionBlock(source, name)).join('\n');
    expect(blocks).not.toMatch(/useTwelveQuotes|batch|VitrinePrice|FomoBuyButton|fomoBuyPath|CampaignSpark|\/terminal\//u);
    // Choosing a sign here never writes the address bar or storage.
    expect(blocks).not.toMatch(/history\.(?:replaceState|pushState)|searchParams|localStorage|sessionStorage|location\.(?:href|assign|replace)/u);
    // Only an explicit choice is counted, never the sign the visit opened with.
    expect(blocks.match(/trackAnalytics\(/gu)).toHaveLength(1);
    expect(functionBlock(source, 'CampaignEdition')).toContain("trackAnalytics('registry_sign_selected', { sign: next.asset.sign, source: 'consumer_edition' });");
    // The disc row is a real control: one stop, arrows and Home/End.
    const component = functionBlock(source, 'CampaignEdition');
    for (const needle of ['role="group"', 'aria-pressed={selected}', 'tabIndex={selected ? 0 : -1}', 'ArrowRight:', 'ArrowLeft:', 'Home: 0', 'End: SIGNS.length - 1']) {
      expect(component).toContain(needle);
    }
    // A keyboard choice lands at once (no motion on keyboard actions).
    expect(component).toContain('setInstant(keyboard);');
    expect(component).toContain("className={'edition' + (instant ? ' is-instant' : '')}");
  });

  it('opens only public artwork in the shell, even when this device has a saved sign', async () => {
    const seasonal = runEdition({ saved: 'scorpio' });
    expect(seasonal.active).toEqual(['sagittarius']);
    expect(seasonal.hidden).toBe(true);
    expect(seasonal.current).toEqual(['sagittarius']);
    expect(seasonal.layer.getAttribute('data-edition-layer')).toBe('sagittarius');
    expect(seasonal.figure.src).toBe('/assets/sculptures/512/sagittarius.webp');
    expect(seasonal.figure.srcset).not.toContain('scorpio');
    expect(seasonal.stars.src).toBe('/assets/constellations/sagittarius.svg');
    expect(seasonal.tags.scorpio).toBe('');
    expect(seasonal.tags.sagittarius).toBe(EDITION_COPY.seasonTag);
    expect(Object.values(seasonal.tags).filter(Boolean)).toHaveLength(1);
    expect(seasonal.writes).toEqual([]);

    const shared = runEdition({ saved: 'scorpio', search: '?sign=Gemini' });
    expect(shared.active).toEqual(['gemini']);
    expect(shared.tags.scorpio).toBe('');
    expect(shared.figure.src).toBe('/assets/sculptures/512/gemini.webp');
    expect(shared.writes).toEqual([]);

    // With nothing saved, the season's sign opens; a stale or foreign value
    // is ignored.
    expect(runEdition({ now: '2026-12-04T12:00:00Z' }).active).toEqual(['sagittarius']);
    expect(runEdition({ now: '2027-01-05T00:00:00Z' }).active).toEqual(['capricorn']);
    expect(runEdition({ saved: 'ophiuchus', now: '2026-08-01T00:00:00Z' }).active).toEqual(['leo']);
    expect(runEdition({ saved: 'ophiuchus', search: '?sign=<script>' }).writes).toEqual([]);

    // A disc tapped before the application loads switches locally, is kept
    // for the application, and never navigates or writes.
    const tapped = runEdition({ saved: 'aries' });
    let prevented = false;
    const disc = tapped.section.querySelector('[data-edition-sign="pisces"]');
    tapped.section.listeners.click({ button: 0, target: { closest: () => disc }, preventDefault: () => { prevented = true; } });
    expect(prevented).toBe(true);
    expect(tapped.section.getAttribute('data-edition')).toBe('pisces');
    expect(tapped.section.getAttribute('data-edition-picked')).toBe('pisces');
    expect(tapped.writes).toEqual([]);
    // A modified click still opens the record in a new tab.
    let modified = false;
    tapped.section.listeners.click({ button: 0, metaKey: true, target: { closest: () => disc }, preventDefault: () => { modified = true; } });
    expect(modified).toBe(false);

    // The script itself names no write, no request and no analytics.
    const script = region(await read('public/astrofolio/index.html')).match(/<script>([\s\S]*?)<\/script>/u)[1];
    expect(script).not.toMatch(/setItem|removeItem|replaceState|pushState|location\.(?:href|assign|replace)|fetch\(|sendBeacon|XMLHttpRequest|zodiacsAnalytics|cookie/u);
  });

  it('keeps the opening runway across UTC midnight and restores it on lease revocation', async () => {
    const { page, local, grant, revoke, canRead } = await openEdition();
    const publicOrder = page.order();
    expect(publicOrder[0]).toBe('sagittarius');
    expect(page.active()).toBe('sagittarius');
    expect(page.tag('scorpio')).toBe('');
    expect(page.tag('sagittarius')).toBe('In season now');
    vi.advanceTimersByTime(4000);
    page.render();
    expect(page.tag('capricorn')).toBe('In season now');
    expect(page.order()).toEqual(publicOrder);
    expect(local.getItem).not.toHaveBeenCalledWith(PROFILE_SUN_SIGN_KEY);

    await grant();
    expect(canRead()).toBe(true);
    expect(page.active()).toBe('scorpio');
    expect(page.order()[0]).toBe('scorpio');
    expect(page.tag('scorpio')).toBe('Your sign');
    expect(page.art().props.item.asset.sign).toBe('scorpio');
    const privateArt = page.art().key;

    local.getItem.mockClear();
    revoke();
    expect(canRead()).toBe(false);
    expect(page.active()).toBe('sagittarius');
    expect(page.order()).toEqual(publicOrder);
    expect(page.tag('scorpio')).toBe('');
    expect(page.art().props.item.asset.sign).toBe('sagittarius');
    expect(page.art().key).not.toBe(privateArt);
    expect(local.getItem).not.toHaveBeenCalledWith(PROFILE_SUN_SIGN_KEY);
  });

  it('renders the committed shell from the shared words and re-renders it for the season', async () => {
    const shell = await read('public/astrofolio/index.html');
    const committed = shell.slice(shell.indexOf(EDITION_START), shell.indexOf(EDITION_END));
    const committedSign = committed.match(/data-edition="([a-z]+)"/u)?.[1];
    expect(committedSign).toBe('leo');
    expect(committed).toContain(renderStaticEdition(registry, committedSign));

    const stamped = stampAstrofolioSeason(shell, 'pisces', { registry });
    const edition = region(stamped);
    expect(edition).toContain('data-edition="pisces"');
    expect(edition).toContain('<div class="edition__story is-active" data-edition-story="pisces"');
    expect(edition.match(/edition__story is-active/gu)).toHaveLength(1);
    expect(edition).toContain('<img class="edition__figure" src="/assets/sculptures/512/pisces.webp"');
    expect(edition).toContain('alt="Pisces Zodiac artwork" fetchpriority="high"');
    expect(edition).toContain(`data-edition-tag>${EDITION_COPY.seasonTag}</span>`);
    expect(edition.match(/data-edition-tag>[^<]+</gu)).toEqual([`data-edition-tag>${EDITION_COPY.seasonTag}<`]);
    expect(edition.slice(edition.indexOf('data-edition-story="pisces"'))).toContain(`data-edition-tag>${EDITION_COPY.seasonTag}</span>`);
    expect(stampAstrofolioSeason(stamped, 'pisces', { registry })).toBe(stamped);
    // A release shell without the edition is refused rather than half-stamped.
    const withoutEdition = shell.replace(/<!-- astrofolio-edition:start -->[\s\S]*?<!-- astrofolio-edition:end -->/u, '');
    expect(() => stampAstrofolioSeason(withoutEdition, 'pisces', { registry })).toThrow('story-first edition');
  });

  it('keeps the edition data true to the Registry and to the application', async () => {
    const source = await read('src/app.jsx');
    const signs = editionSigns(registry);
    expect(signs.map(({ slug }) => slug)).toEqual(SIGNS);
    for (const sign of signs) {
      const asset = registry.assets.find((candidate) => candidate.sign === sign.slug);
      expect(sign.name).toBe(asset.displayName);
      expect(sign.nature).toBe(`${asset.metadata.modality.charAt(0).toUpperCase()}${asset.metadata.modality.slice(1)} ${asset.metadata.element} sign`);
      expect(sign.dates).toMatch(/^[A-Z][a-z]+ \d{1,2} to [A-Z][a-z]+ \d{1,2}$/u);
      // The heritage lines are the collection's own, word for word.
      expect(source).toContain(`"shortBio": "${EDITION_STORIES[sign.slug]}"`);
      expect(source).toContain(`${sign.slug}: '${sign.hue}'`);
    }
    expect(signs.find(({ slug }) => slug === 'aries').dates).toBe('March 21 to April 19');
    expect(signs.find(({ slug }) => slug === 'capricorn').dates).toBe('December 22 to January 19');
    expect(signs.find(({ slug }) => slug === 'leo').nature).toBe('Fixed fire sign');
    // The application reads the same facts from the same Registry entry.
    const component = functionBlock(source, 'CampaignEdition');
    expect(component).toContain('<span>{consumerSignDateLabel(item)}</span>');
    expect(component).toContain('<p className="edition__nature">{editionNature(item)}</p>');
    expect(component).toContain('<p className="edition__bio">{item.shortBio}</p>');
    expect(functionBlock(source, 'editionNature')).toContain('return `${item.modality} ${item.element.toLowerCase()} sign`;');
  });

  it('offers a 3x phone the 768 artwork and keeps a 2x desktop on the 1024, in the shell and the application alike', async () => {
    const [source, manifest] = await Promise.all([
      read('src/app.jsx'),
      read('public/assets/sculptures/manifest.json').then(JSON.parse),
    ]);
    // Every tier named here is baked for every sign (scripts/build-figure-assets.mjs).
    expect(EDITION_ART_TIERS).toEqual(manifest.sizes);
    // The shell's markup and pre-paint script, and the application's layer,
    // warm-up and runway, offer the same three tiers.
    expect(renderStaticEdition(registry, 'leo', { indent: '' }))
      .toContain(`srcset="${editionArtSrcset('leo')}" sizes="${EDITION_ART_SIZES}"`);
    expect(runEdition().figure.srcset).toBe(editionArtSrcset('sagittarius'));
    expect(functionBlock(source, 'artworkSrcset')).toContain('return `' + editionArtSrcset('${slug}') + '`;');
    expect(functionBlock(source, 'EditionLayer')).toContain('srcSet={artworkSrcset(slug)}');
    expect(functionBlock(source, 'warmEditionArt')).toContain('image.srcset = artworkSrcset(slug);');
    expect(functionBlock(source, 'CampaignLook')).toContain('srcSet={artworkSrcset(slug)}');
    // What the figure paints at each viewport width (Chrome, 2026-12-07, on
    // the committed split-styles.css). The slot never undershoots it, so no
    // screen gets a softer picture than it can show.
    const painted = { 360: 197.9, 390: 216.1, 402: 223.4, 430: 240.5, 440: 246.5, 492: 278.2, 600: 278.2, 744: 348.1, 1024: 294.2, 1440: 393.7 };
    for (const [width, paints] of Object.entries(painted)) expect(editionSlot(Number(width)), width).toBeGreaterThanOrEqual(paints);
    // Browsers take the lightest tier that covers the slot at the pixel ratio.
    const pick = (width, ratio) => EDITION_ART_TIERS.find((tier) => tier >= editionSlot(width) * ratio) ?? EDITION_ART_TIERS.at(-1);
    for (const width of [360, 375, 390, 393, 402, 414, 430, 440]) expect(pick(width, 3), `${width}px at 3x`).toBe(768);
    expect(pick(744, 2)).toBe(768);
    for (const width of [1280, 1440, 1920, 2560]) {
      expect(pick(width, 2), `${width}px at 2x`).toBe(1024);
      expect(pick(width, 1), `${width}px at 1x`).toBe(512);
    }
  });

  it('writes no em or en dash in the edition, the Race line or the bridge note', async () => {
    const [html, source, guide, board] = await Promise.all([
      read('public/astrofolio/index.html'),
      read('src/app.jsx'),
      read('src/pages/[sign]/index.astro'),
      read('src/islands/RaceBoard.tsx'),
    ]);
    const copy = [
      ...Object.values(EDITION_COPY).filter((value) => typeof value === 'string'),
      ...EDITION_COPY.explain.flatMap(({ term, text }) => [term, text]),
      ...Object.values(EDITION_STORIES),
      ...editionSigns(registry).flatMap(({ dates, nature }) => [dates, nature]),
    ];
    for (const line of copy) expect(line, line).not.toMatch(DASHES);
    expect(visibleText(region(html))).not.toMatch(DASHES);
    const jsx = ['CampaignEdition', 'EditionArt', 'EditionLayer', 'editionTag', 'editionNature']
      .map((name) => functionBlock(source, name)).join('\n')
      .replace(/\/\/[^\n]*/gu, '')
      .replace(/\{\/\*[\s\S]*?\*\/\}/gu, '');
    expect(jsx).not.toMatch(DASHES);
    expect(source.slice(source.indexOf('    const EDITION_EXPLAIN'), source.indexOf('    const editionWarmed'))).not.toMatch(DASHES);
    const raceLine = guide.slice(guide.indexOf('<p class="guide-race">'), guide.indexOf('</p>', guide.indexOf('<p class="guide-race">')));
    expect(raceLine).not.toMatch(DASHES);
    expect(board).toContain('<p class="race-board__bridge-note">Buying never adds Race points.</p>');
  });

  it('moves the edition only by opacity and transform, never on a keyboard choice, and not at all with reduced motion', async () => {
    const css = await read('src/terminal/split-styles.css');
    const block = css.slice(css.indexOf('/* ── The Sign Edition'), css.indexOf('/* ── Opening: Astro [film] folio'));
    expect(block.length).toBeGreaterThan(1000);
    expect(block).not.toContain('@keyframes');
    expect(block).not.toMatch(/\banimation\s*:/u);
    for (const [, value] of block.matchAll(/\btransition\s*:\s*([^;{}]+);/gu)) {
      const properties = value.split(',').map((part) => part.trim().split(/\s+/u)[0]);
      expect(properties.every((property) => ['opacity', 'transform', 'visibility', 'none'].includes(property)), value).toBe(true);
    }
    expect(block).toContain('.edition.is-instant .edition__layer,');
    const reduced = block.slice(block.indexOf('@media (prefers-reduced-motion: reduce) {'));
    expect(reduced).toContain('transition: none !important;');
    expect(reduced).toContain('transform: none !important;');
    // Hover is for fine pointers only; every control keeps a 44px target.
    expect(block).toContain('@media (hover: hover) and (pointer: fine) {\n      .edition__sign:hover');
    // Top-level rules sit at four spaces; none of them is a hover rule.
    expect(block).not.toMatch(/\n {4}\.edition[^{\n]*:hover/u);
    for (const selector of ['.edition__sign {', '.edition__guide {', '.edition__onward a {']) {
      const rule = block.slice(block.indexOf(selector), block.indexOf('}', block.indexOf(selector)));
      expect(rule, selector).toMatch(/(?:min-)?height: 44px;/u);
    }
    expect(block.slice(block.indexOf('.edition__record {'))).toContain('min-height: 48px;');
    // The twelve stories share one grid cell, so a choice never moves the page.
    expect(block).toContain('.edition__story {\n      grid-area: 1 / 1;');
    expect(block).toContain('aspect-ratio: 1;');
    // Phones get two rows of six full-size discs: all twelve, no sideways scroll.
    expect(block).toContain('.edition__picker { --edition-columns: 6; grid-template-columns: repeat(6, minmax(44px, 1fr)); gap: 4px 0; }');
  });
});

describe('Quiet Race bridge (ZOD-427)', () => {
  it('links each English sign guide to its season standings without collection words or script', async () => {
    const guide = await read('src/pages/[sign]/index.astro');
    expect(guide).toContain("const gamesEnabled = (import.meta.env.PUBLIC_ZODIAC_GAMES_ENABLED\n  ?? process.env.PUBLIC_ZODIAC_GAMES_ENABLED) === '1';");
    const start = guide.indexOf('{gamesEnabled && (');
    const line = guide.slice(start, guide.indexOf(')}', start));
    expect(line).toContain('<a href="/race/">See {sign.name} in the seasonal Race<span class="arr" aria-hidden="true">→</span></a>');
    expect(guide).toMatch(/@media \(prefers-reduced-motion: reduce\)\s*\{\s*\.guide-race \.arr, \.guide-race a:hover \.arr\s*\{\s*transition: none; transform: none;/u);
    expect(line).not.toMatch(/token|crypto|market|astrofolio|registry|buy|coin|price|<script/iu);
    expect(findConsumerBoundaryViolations(guide, 'src/pages/[sign]/index.astro')).toEqual([]);
  });

  it('says "Buying never adds Race points" beside every Race bridge into the collection', async () => {
    const files = {
      'src/islands/RaceBoard.tsx': await read('src/islands/RaceBoard.tsx'),
      'src/pages/race/index.astro': await read('src/pages/race/index.astro'),
      'src/pages/games/history/index.astro': await read('src/pages/games/history/index.astro'),
    };
    let bridges = 0;
    for (const [file, text] of Object.entries(files)) {
      // A bridge is any link into the collection's wing; the legal disclosure
      // link is not one.
      for (const match of text.matchAll(/href=\{?[`"'](\/(?:astrofolio|registry|terminal|fomo)\/[^`"']*)[`"']\}?/gu)) {
        bridges += 1;
        const after = text.slice(match.index, match.index + 700);
        expect(after, `${file}: ${match[1]}`).toContain('Buying never adds Race points.');
      }
      expect(findConsumerBoundaryViolations(text, file), file).toEqual([]);
    }
    expect(bridges).toBeGreaterThan(0);
    const board = files['src/islands/RaceBoard.tsx'];
    ordered(board, [
      'href={`/registry/${bridgeSign.slug}/`}',
      'Meet {bridgeSign.name} →',
      '<p class="race-board__bridge-note">Buying never adds Race points.</p>',
    ]);
  });
});
