/**
 * The chart reader: the birth chart and its cards as one thing, by the site
 * owner's request (18 December 2026). ChartReveal.tsx offers it with "Read it
 * in plain words"; sheet.ts holds it in a full-screen dialog.
 *
 * Simple shows the chart in plain words; Advanced shows, in the same places,
 * what an astrologer writes there. Up close the wheel hangs its current slice
 * over the cards, so one line runs from the symbol through its place and sign
 * into the card that reads them together. Each symbol has one card with two
 * sides. "That's me" lights the symbol and "Not really" leaves it dark, so a
 * chart that has been read shows which parts the reader recognized. Whoever
 * wants to can then take a short test.
 *
 * A wide screen has room for both: the whole chart stands still at the left,
 * a light moves to the slice being read, and a line runs from its symbol
 * round the rim into the card beside it (`wide`, wire.ts).
 *
 * Privacy: the answers live in this object and nowhere else. The sign discs
 * and paintings are asked for as all twelve, in zodiac order, whichever chart
 * is shown (sign-icon.ts says why), and the cards reuse those.
 *
 * On a page (`inPage`) only the whole chart is there, in plain words and
 * without its bars: a symbol tapped on it opens the reader itself at that
 * symbol's card, with the same wheel, so what was lit stays lit on the page.
 *
 * Motion (docs/MOTION.md, "The chart reader"): the wheel, the cards and the
 * words that change between Simple and Advanced move because the reader moved
 * them. With reduced motion everything changes in place.
 */
import { PLANET_GLYPH } from '../glyphs/paths';
import { signIcon } from '../sign-icon';
import { SIGNS } from '../signs';
import { ordinal } from '../wheel-explain/copy';
import { boundaryLine } from './boundary';
import { MANNERS, soundsLike } from './copy';
import type { ChartWordsModel, ReadSymbol } from './model';
import {
  BAND, CUSP_RING, HOUSE, HUB, RIM, SELECTED, at, clamp, f2, geometry, mod, placeWordSize, seatsFor, spread, turnOf, turnsFor,
} from './wheel';
import { enlarged, isWide, litAside, wayOut, wideStage, wirePath, type Spot, type WideStage } from './wire';

export interface ReaderProgress { read: number; of: number; answered: number; yes: number }
export interface ReaderHost {
  onProgress(progress: ReaderProgress): void;
  /** Leave the reader for the page. */
  onClose(): void;
  /** Offered only when the chart has no birth time. */
  onAddTime?: () => void;
  /** Whose chart it is, for a famous one: "Frida Kahlo". */
  name?: string;
  /** Offered at the end of somebody else's chart: the reader's own. */
  onOwn?: () => void;
  /** A symbol was tapped on the page's own chart (`inPage`). */
  onEnter?: (n: number, from: HTMLElement) => void;
  /** The reader's own chart, once every card is read: what to do next, in the page's own words (ChartReveal). */
  recap?: ReaderRecap;
}
/** What the recap offers for the reader's own chart. The answers never leave the reader: only these actions do. */
export interface ReaderRecap {
  saved(): boolean;
  save(from: HTMLElement): void;
  today(): void;
  /** The card for this chart; the reader closes first, so no two dialogs are ever open. */
  preview(): void;
  words: { save: string; today: string; preview: string };
}
export interface Reader {
  /** Called once the reader is on screen. */
  opened(): void;
  /** The whole chart by itself, as part of a page; its size is its container's. */
  inPage(diameter: number): void;
  /** From the page into the reader: at a symbol, or where the reading stands. */
  enter(n: number | undefined, show: () => void): void;
  /** Back to the whole chart; false when it is already there. */
  back(): boolean;
  /** The size on screen may have changed. */
  resized(): void;
  /** Something the recap offers has changed, such as the chart being saved. */
  refresh(): void;
  destroy(): void;
}

type Mode = 'simple' | 'advanced';
type View = 'whole' | 'close';

interface Card {
  symbol: ReadSymbol;
  n: number;
  /** The symbol on the wheel. */
  button: HTMLButtonElement;
  page: HTMLElement;
  bead: HTMLElement;
  /** The side with the question. */
  ask: HTMLElement;
  /** The side with the answer. */
  answer: HTMLElement;
  picture: HTMLElement;
  solo: HTMLButtonElement;
  truth: HTMLButtonElement;
  decoy: HTMLButtonElement;
  fit: HTMLElement;
  /** Once every card is read: the way to the whole chart's recap, answered or not. */
  recap: HTMLButtonElement;
  next: HTMLButtonElement;
  label: HTMLElement;
  /** A short answer back after "Not really". */
  reply: HTMLElement;
  /** The tile that turns over: the one big card, or the true half of the test. */
  tile: HTMLButtonElement;
  front: boolean;
  turning: Animation[] | null;
  late: number;
  said: string;
}

const SVG = 'http://www.w3.org/2000/svg';
/** The elements the wheel is drawn with. */
const SHAPES = {
  circle: () => document.createElementNS(SVG, 'circle'),
  g: () => document.createElementNS(SVG, 'g'),
  line: () => document.createElementNS(SVG, 'line'),
  path: () => document.createElementNS(SVG, 'path'),
  svg: () => document.createElementNS(SVG, 'svg'),
  text: () => document.createElementNS(SVG, 'text'),
  textPath: () => document.createElementNS(SVG, 'textPath'),
};
const EASE = 'cubic-bezier(.23,1,.32,1)';
const glide = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const FLIP_MS = 680;
/** How far into the turn the card is edge-on and changes sides. */
const FLIP_EDGE = 0.4;
const MOVE_MS = 950;
const JUMP_MS = 620;
/** The chart as astrologers write it, long enough to be recognized from the page. */
const HOLD_MS = 360;
/** While every word turns plain, once round the wheel, and a moment to see it. */
const WAVE_MS = 1450;
const PLAIN = 'In plain words:';
/** How long a card waits after "Not really", so its answer back, up to twenty words, can be read without hurrying. */
export const REPLY_MS = 3400;
/** The answers back to "Not really", in turn: calm, on the reader's side, and about the chart rather than the reader. */
export const NOT_REALLY = [
  'Fair enough. One placement never tells the whole story, and another part of {chart} often pulls the other way.',
  'Noted. Keep what fits and leave the rest.',
  'Good to know. Another planet or the area of life it sits in can quiet this one down.',
  'That happens. A chart is a set of tendencies, not a verdict.',
] as const;
/** Whose chart the reader is showing, as a sentence names it. */
const chartOf = (subject: 'self' | 'other' | 'famous') => (subject === 'self' ? 'your chart' : subject === 'other' ? 'their chart' : 'this chart');
export function notReally(n: number, subject: 'self' | 'other' | 'famous'): string {
  return NOT_REALLY[n % NOT_REALLY.length].replace('{chart}', chartOf(subject));
}
/**
 * The recap, once every card is read: how many sounded right, and one line
 * to keep. With answers, the first card the reader said was them; with none
 * that fitted, a calm word about the cards answered, not the ones skipped;
 * with no answers, a line the chart settles by itself. The answers stay in
 * the reader, in memory, and go nowhere else.
 */
export function readerRecap(
  subject: 'self' | 'other' | 'famous', answered: number, yes: number, endorsed: string | null, settled: string,
  total = answered,
): { heading: string; label: string; line: string } {
  const whole = subject === 'self' ? 'Your whole chart' : 'The whole chart';
  if (answered && yes && endorsed) {
    return {
      heading: soundsLike(yes, answered, subject),
      label: `One thing you recognized in ${subject === 'other' ? 'them' : 'yourself'}`,
      line: plain(endorsed),
    };
  }
  if (answered && !yes) {
    const who = subject === 'other' ? 'them' : 'you';
    const none = answered >= total ? `None of the cards sounded like ${who}`
      : answered === 1 ? `The card you answered did not sound like ${who}`
      : `None of the cards you answered sounded like ${who}`;
    return { heading: whole, label: '', line: `${none}, and that is a fair answer too.` };
  }
  return { heading: whole, label: settled ? `One thing ${chartOf(subject)} says` : '', line: plain(settled) };
}

const CHEVRON = '<svg viewBox="0 0 9 16" aria-hidden="true"><path d="M8 1 1 8l7 7"/></svg>';
const CROSS = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="m2 2 12 12M14 2 2 14"/></svg>';
const ARROW = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
const TURNING = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10.500 16.400C6.200 16 3 14.200 3 12c0-2.500 4-4.500 9-4.500s9 2 9 4.500c0 1.700-1.900 3.200-4.800 4"/><path d="m8 13.400 3 3.100-3 3"/></svg>';
const plain = (text: string) => text.replace(/[*_]/gu, '');
/** *from the place* in italics, _from the sign_ in its colour, as the wheel sets them. */
const marked = (text: string) => text.replace(/\*(.+?)\*/gu, '<i>$1</i>').replace(/_(.+?)_/gu, '<b>$1</b>');
/** The same thing said two ways; the sheet shows the one that fits the mode. */
const both = (simple: string, advanced: string) => `<span class="cw-sm">${simple}</span><span class="cw-ad">${advanced}</span>`;
const glyph = (id: string) => (id === 'Rising' ? 'ASC'
  : `<svg viewBox="0 0 24 24" aria-hidden="true">${PLANET_GLYPH[id]}</svg>`);

/** One painting, in a size chosen by the screen alone. */
function painting(slug: string): string {
  // A wide screen's card is larger than a phone's, so it is already short of pixels at 1.5.
  const sharp = globalThis.innerWidth >= 900 ? 1.5 : 2.5;
  const dense = (globalThis.devicePixelRatio ?? 1) >= sharp && !(navigator as { connection?: { saveData?: boolean } }).connection?.saveData;
  return `<picture><source type="image/avif" srcset="/assets/sign-art/${slug}-${dense ? 960 : 720}.avif?v=vespro">`
    + `<img src="/assets/sign-art/${slug}-${dense ? 1200 : 720}.webp?v=vespro" alt="" width="720" height="480" draggable="false" decoding="async"></picture>`;
}

/** "Sun: Who you are": the planet, then what it answers in plain words, so nobody has to know the names first. */
const idName = (id: string) => id === 'Rising' ? 'Rising / ASC' : id;
/** "Sun: Who you are": the symbol and what it stands for, so a beginner can pick by meaning. */
export const symbolName = ({ id, label }: Pick<ReadSymbol, 'id' | 'label'>) => `${idName(id)}: ${label}`;

// The same cards, in the same order, without having to hit a tiny glyph.
// A native picker keeps the rest of the chart in place on narrow phones.
// Somebody else's chart is "their chart", a famous one "this chart".
export function symbolPicker(symbols: readonly ReadSymbol[], open: (n: number, from: HTMLElement) => void, subject: 'self' | 'other' | 'famous' = 'self') {
  const picker = document.createElement('select');
  const ask = `Choose a part of ${chartOf(subject)}`;
  picker.className = 'cw-picker';
  picker.setAttribute('aria-label', ask);
  picker.add(new Option(ask, ''));
  for (const symbol of symbols) picker.add(new Option(symbolName(symbol), String(symbol.n)));
  picker.onchange = () => {
    const value = picker.value;
    picker.selectedIndex = 0;
    if (value !== '') open(Number(value), picker);
  };
  return picker;
}

/** The nearest a tap must land to a symbol's centre to open it, in CSS pixels. */
const TAP_REACH = 34;
const WIDE_TAP_REACH = 40;
/** On a page: a fingertip (44px), or on a large wheel the same share of it as on a phone, a little over a quarter of its radius. */
const PAGE_TAP_FLOOR = 44;
const PAGE_TAP_SHARE = 0.28;
/**
 * How far from a symbol a tap still opens it. Neighbours can sit closer than
 * a fingertip, so a tap goes to the nearest one within reach; a tap on an empty
 * slice, farther than that from every symbol, opens nothing.
 */
export function tapReach(paged: boolean, wide: boolean, scale: number): number {
  if (!paged) return wide ? WIDE_TAP_REACH : TAP_REACH;
  return Math.max(PAGE_TAP_FLOOR, RIM * (scale > 0 ? scale : 0) * PAGE_TAP_SHARE);
}

/** Below this width the wheel on a page shows its sign words only. */
export const COMPACT_BELOW = 340;
/** The smallest a sign word is drawn on a page, in CSS pixels. */
export const SIGN_WORD_FLOOR = 12;
/** The smallest a house word is shown on a page, in CSS pixels; a smaller one is left to its card. */
export const HOUSE_WORD_FLOOR = 10.5;
/** Whether a house word of this dial size stays on a page's wheel at scale s0. */
export function houseWordShown(size: number, s0: number): boolean {
  return size * s0 >= HOUSE_WORD_FLOOR;
}
/** A sign word's size in the dial's own units (word() below). */
const SIGN_WORD_SIZE = 25;
/** How much a page's sign words grow so that none is drawn under SIGN_WORD_FLOOR at scale s0. */
export function wordBoost(s0: number): number {
  return s0 > 0 ? Math.max(1, SIGN_WORD_FLOOR / (SIGN_WORD_SIZE * s0)) : 1;
}
/** How the whole chart sits in a page's square: null while the square has no width yet. */
export function pagedFit(roomWidth: number, roomHeight: number): { s0: number; y0: number; compact: boolean; boost: number } | null {
  if (!(roomWidth > 0)) return null;
  const s0 = Math.min(roomWidth, roomHeight) / 544;
  return { s0, y0: roomHeight / 2, compact: roomWidth < COMPACT_BELOW, boost: wordBoost(s0) };
}

export function mountReader(root: HTMLElement, model: ChartWordsModel, host: ReaderHost): Reader {
  const { symbols, subject } = model;
  const total = symbols.length;
  const last = total - 1;
  /** The cards of a famous person's chart ask about the reader, so only somebody else's own chart asks about "them". */
  const them = subject === 'other';
  const mine = subject === 'self';
  /** What a famous person's card is about, said before it is turned: "Everyone with Venus in Aquarius", never a trait beside a name. */
  const everyone = ({ id, signName }: ReadSymbol, sign = signName) => (subject === 'famous' ? `Everyone with ${id === 'Sun' || id === 'Moon' ? 'the ' : ''}${id} in ${sign}` : null);
  const timed = model.places !== 'none';
  const ownCusps = model.places === 'placidus';
  const motion = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
  const still = () => motion?.matches ?? false;
  const geo = geometry(model.left);
  const cleanup: (() => void)[] = [];

  /* ---------- the parts that stay still ---------- */
  root.className = 'cw';
  Object.assign(root.dataset, { view: 'whole', test: 'off', mode: 'advanced', places: model.places });
  root.innerHTML = `<div class="cw-gallery" hidden aria-hidden="true"></div>
    <div class="cw-dial"></div>
    <div class="cw-lamp cw-near" aria-hidden="true">${ownCusps ? '<i></i>' : ''}</div>
    <div class="cw-line cw-near" aria-hidden="true"><i style="--n:0"></i><i style="--n:1"></i><i style="--n:2"></i></div>
    <svg class="cw-wire cw-near" aria-hidden="true"><path pathLength="1"/><path pathLength="1"/></svg>
    <p class="cw-what cw-near" aria-hidden="true"></p>
    ${ownCusps ? '<p class="cw-here cw-near" aria-hidden="true"></p>' : ''}
    <div class="cw-rounds cw-near" tabindex="0" role="group" aria-label="${total} cards. Use the left and right arrow keys to move between them, and Escape to go back to the whole chart."></div>
    <div class="cw-beads cw-near" aria-hidden="true"></div>
    <button class="cw-step cw-near" type="button" data-chart-words-step="-1" aria-label="Previous card">${CHEVRON}</button>
    <button class="cw-step cw-near" type="button" data-chart-words-step="1" aria-label="Next card">${CHEVRON}</button>
    <div class="cw-top">
      <button class="cw-out cw-far" type="button" data-chart-words-close aria-label="Close">${CROSS}<span>Close</span></button>
      <button class="cw-out cw-near" type="button" data-chart-words-whole>${CHEVRON}<span>Whole chart</span></button>
      <div class="cw-seg" role="group" aria-label="How to show the chart"><button type="button" data-to="simple" aria-pressed="false">Plain words</button><button type="button" data-to="advanced" aria-pressed="true">Astrology terms</button></div>
    </div>
    <div class="cw-head cw-far"><h2 id="chart-words-title" tabindex="-1"></h2></div>
    <div class="cw-foot cw-far"><p data-chart-words-lead></p><div class="cw-acts"><button class="cw-btn" type="button" data-chart-words-go></button><button class="cw-btn cw-btn--ghost" type="button" data-chart-words-more hidden></button><button class="cw-btn cw-btn--ghost" type="button" data-chart-words-also hidden></button><button class="cw-btn cw-btn--ghost" type="button" data-chart-words-time hidden></button></div></div>
    <p class="sr-only" aria-live="polite" data-chart-words-live></p>`;
  const $ = <T extends HTMLElement>(selector: string, inside: ParentNode = root) => inside.querySelector<T>(selector)!;
  const gallery = $('.cw-gallery');
  const dial = $('.cw-dial');
  const rounds = $('.cw-rounds');
  const beads = $('.cw-beads');
  const what = $('.cw-what');
  const here = root.querySelector<HTMLElement>('.cw-here');
  const whole = $<HTMLButtonElement>('[data-chart-words-whole]');
  const title = $('h2');
  const lead = $('[data-chart-words-lead]');
  $('.cw-foot').prepend(symbolPicker(symbols, (n) => openAt(n), subject));
  const go1 = $<HTMLButtonElement>('[data-chart-words-go]');
  const go2 = $<HTMLButtonElement>('[data-chart-words-more]');
  const go3 = $<HTMLButtonElement>('[data-chart-words-also]');
  const go4 = $<HTMLButtonElement>('[data-chart-words-time]');
  const live = $('[data-chart-words-live]');
  const modes = [...root.querySelectorAll<HTMLButtonElement>('.cw-seg button')];
  const strokes = [...root.querySelectorAll<HTMLElement>('.cw-line i')];
  const lamp = $('.cw-lamp');
  const wires = [...root.querySelectorAll<SVGPathElement>('.cw-wire path')];
  const steps = [...root.querySelectorAll<HTMLButtonElement>('.cw-step')];

  /* ---------- where things stand ---------- */
  let view: View = 'whole';
  let mode: Mode = 'advanced';
  /** False until the chart has been turned into plain words once. */
  let begun = false;
  let index = 0;
  /** The card position as the row scrolls, whole numbers at rest. */
  let along = 0;
  /** 0 is the whole chart, 1 is up close. */
  let near = 0;
  /** The whole chart stands in a page, without its bars. */
  let paged = false;
  /** A jump over several cards goes straight there: from `jumpFrom`, by `jump` 0 to 1. */
  let jump = 1;
  let jumpFrom = 0;
  /** Whole turns added so the wheel never unwinds. */
  let laps = 0;
  let rest = 0;
  let width = 0;
  let testing = false;
  const size = { s0: 1, x: 0, y0: 0, s1: 1, y1: 0 };
  /** Where things stand on a wide screen; null on a phone. */
  let wide: WideStage | null = null;
  /** Where the light points on a wide screen, in whole turns too, so it goes the short way. */
  let beam = 0;
  /** The card the row is sliding to, so that a second tap on the way goes on from it. */
  let aim: number | null = null;
  const read = new Set<number>();
  const fits = new Map<number, boolean>();
  const marks = new Map<number, boolean>();
  const test = { run: 0, helped: false };
  let said: number | null = null;
  let asked = '';
  let turnedBack = '';
  const timers: Record<'settle' | 'hold' | 'wave' | 'wait', number> = { settle: 0, hold: 0, wave: 0, wait: 0 };
  const later = (name: keyof typeof timers, ms: number, run: () => void) => {
    clearTimeout(timers[name]);
    timers[name] = window.setTimeout(run, ms);
  };
  let stopMove: (() => void) | null = null;
  let stopJump: (() => void) | null = null;
  let frameRequest = 0;

  /** The answers on the wheel: "That's me", or in the test what was right. */
  const shown = () => (testing && (view === 'close' || marks.size) ? marks : fits);
  const tally = (answers: Map<number, boolean>) => [...answers.values()].filter(Boolean).length;
  /** A hidden row reports its scroll position as 0; never believe it. */
  const offScreen = () => rounds.clientWidth === 0;

  function tween(ms: number, update: (p: number) => void): () => void {
    let request = 0;
    let start: number | null = null;
    const step = (now: number) => {
      start ??= now;
      const p = clamp((now - start) / ms, 0, 1);
      update(glide(p));
      if (p < 1) request = requestAnimationFrame(step);
    };
    request = requestAnimationFrame(step);
    return () => cancelAnimationFrame(request);
  }

  /**
   * iOS drops the click of a tap made while something still glides, so for
   * touch these act when the finger lifts. By the time that tap's own click
   * arrives something else can be under the finger, so it is not let through.
   * A button that leaves the reader waits for the click itself (`leaves`), so
   * that no late click can land on the page behind it.
   */
  let spent = false;
  let lifted = 0;
  root.addEventListener('pointerdown', () => { spent = false; }, true);
  root.addEventListener('pointerup', (event) => { lifted = event.timeStamp; }, true);
  root.addEventListener('click', (event) => {
    if (!spent || event.detail === 0 || event.timeStamp - lifted > 700) return;
    spent = false;
    event.stopPropagation();
    event.preventDefault();
  }, true);
  function press(target: HTMLElement, run: () => void, leaves: () => boolean = () => false) {
    let down: { id: number; x: number; y: number } | null = null;
    target.addEventListener('pointerdown', (event) => {
      down = event.pointerType === 'touch' ? { id: event.pointerId, x: event.clientX, y: event.clientY } : null;
    });
    target.addEventListener('pointercancel', () => { down = null; });
    target.addEventListener('pointerup', (event) => {
      if (!down || event.pointerId !== down.id) return;
      const close = Math.hypot(event.clientX - down.x, event.clientY - down.y) < 12;
      down = null;
      if (close && !leaves()) { spent = true; run(); }
    });
    target.addEventListener('click', run);
  }

  /* ---------- the wheel ---------- */
  const draw = (name: keyof typeof SHAPES, attributes: Record<string, string | number>, parent: Element) => {
    const node = SHAPES[name]();
    for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, String(value));
    parent.append(node);
    return node;
  };
  const plate = draw('svg', { class: 'cw-plate', viewBox: '-270 -270 540 540', 'aria-hidden': 'true' }, dial);
  const slices = SIGNS.map((sign, k) => {
    const style = `--c:${sign.hue}`;
    const tint = draw('path', { d: geo.wedge(k, HUB, BAND), class: 'cw-tint', style }, plate);
    const band = draw('path', { d: geo.wedge(k, BAND, RIM, 0.7), class: 'cw-band', style }, plate);
    draw('path', { d: geo.rimArc(k, RIM, 0.7), class: 'cw-edge', style }, plate);
    return { turn: turnOf(30 * k + 15, model.left), parts: [tint, band] };
  });
  const borders = (inner: number, outer: number, cls: string) =>
    draw('path', { d: SIGNS.map((_, k) => geo.ray(30 * k, inner, outer)).join(''), class: cls }, plate);
  for (const r of [HUB, HOUSE, BAND]) draw('circle', { r, class: 'cw-hair' }, plate);
  if (ownCusps) {
    borders(CUSP_RING, BAND, 'cw-hair');
    borders(HUB, CUSP_RING, 'cw-hair cw-inner');
    draw('circle', { r: CUSP_RING, class: 'cw-hair cw-cusps' }, plate);
    draw('path', { d: model.cusps.map((lon) => geo.ray(lon, HUB, CUSP_RING)).join(''), class: 'cw-hair cw-cusps' }, plate);
  } else borders(HUB, BAND, 'cw-hair');
  const web = draw('g', { class: 'cw-web' }, plate);
  const join = (a: [number, number], b: [number, number], cls: string) =>
    draw('line', { x1: f2(a[0]), y1: f2(a[1]), x2: f2(b[0]), y2: f2(b[1]), class: cls }, web);
  for (const aspect of model.aspects) {
    join(at(turnOf(aspect.a, model.left), HUB), at(turnOf(aspect.b, model.left), HUB), aspect.easy ? 'easy' : 'hard');
  }
  if (timed) join(at(90, HUB), at(90, HOUSE), 'asc');
  const exact = draw('g', { class: 'cw-exact' }, plate);
  draw('path', { d: Array.from({ length: 72 }, (_, i) => (i % 6 ? geo.ray(i * 5, BAND - 4, BAND) : '')).join(''), class: 'tick' }, exact);
  const precise = symbols.filter((symbol) => symbol.degree);
  draw('path', { d: precise.map((symbol) => geo.ray(symbol.lon, BAND - 6, BAND)).join(''), class: 'deg' }, exact);
  const places = new Map(spread(symbols.map((symbol) => symbol.lon)).map((row, i) => [symbols[i].n, row]));
  draw('path', {
    d: symbols.filter((symbol) => Math.abs(places.get(symbol.n)!.moved) > 2).map((symbol) => {
      const row = places.get(symbol.n)!;
      return `M${geo.pt(symbol.lon, HOUSE)}L${geo.pt(row.lon, row.radius)}`;
    }).join(''),
    class: 'lead',
  }, exact);

  /**
   * Words follow the curve. From afar the ones in the top half read from
   * outside, so none is upside down; up close every word reads from the
   * middle out.
   */
  let arcs = 0;
  const occupied = new Set(symbols.map((symbol) => symbol.sign));
  const wave = (turn: number) => Math.round(mod(90 - turn, 360) / 30) % 12;
  function word(text: string, turn: number, radius: number, size_: number, cls: string, hue: string, closeToo = true): SVGElement[] {
    const made: SVGElement[] = [];
    const top = mod(turn, 360) > 90 && mod(turn, 360) < 270;
    const ways: [string, boolean][] = top ? [['far', true], ...(closeToo ? [['near', false] as [string, boolean]] : [])] : [[closeToo ? 'any' : 'far', false]];
    for (const [when, outside] of ways) {
      const r = radius + (outside ? -0.29 : 0.29) * size_;
      const reach = Math.sin(16 * Math.PI / 180) * r;
      const drop = Math.cos(16 * Math.PI / 180) * r - radius;
      const id = `cw-arc-${arcs += 1}`;
      const svg = draw('svg', {
        class: `cw-word ${cls} is-${when}`, viewBox: '-76 -28 152 56', 'aria-hidden': 'true',
        style: `--t:${f2(turn)}deg;--r:${radius}px;--k:${wave(turn)};--c:${hue};--size:${f2(size_)}px`,
      }, dial);
      draw('path', {
        id, fill: 'none',
        d: outside ? `M${f2(reach)} ${f2(drop)}A${f2(r)} ${f2(r)} 0 0 1 ${f2(-reach)} ${f2(drop)}` : `M${f2(-reach)} ${f2(drop)}A${f2(r)} ${f2(r)} 0 0 0 ${f2(reach)} ${f2(drop)}`,
      }, svg);
      const line = draw('textPath', { href: `#${id}`, startOffset: '50%' }, draw('text', {}, svg));
      line.textContent = text;
      made.push(svg as SVGElement);
    }
    return made;
  }
  /** Discs, numbers and symbols stay upright while the wheel turns. */
  const upright: HTMLElement[] = [];
  function mark(cls: string, html: string, turn: number, radius: number) {
    const span = document.createElement('span');
    const [x, y] = at(turn, radius);
    span.className = cls;
    span.innerHTML = html;
    span.setAttribute('aria-hidden', 'true');
    span.style.cssText = `transform:translate(${f2(x)}px,${f2(y)}px);--k:${wave(turn)}`;
    dial.append(span);
    upright.push(span.firstChild as HTMLElement);
  }
  SIGNS.forEach((sign, k) => {
    const empty = occupied.has(k) ? '' : ' is-empty';
    word(MANNERS[k], slices[k].turn, 206, SIGN_WORD_SIZE, `cw-plain${empty}`, sign.hue);
    word(sign.name, slices[k].turn, 202, 22, 'cw-name', sign.hue);
    mark('cw-disc', `<img src="${signIcon(128, sign.slug)}" alt="" width="46" height="46" draggable="false">`, slices[k].turn, 245.5);
  });
  const peopled = new Set(symbols.map((symbol) => symbol.house));
  /** The house words, with their sizes in the dial's units, for the page's floor. */
  const placeWords: { svg: SVGElement; size: number }[] = [];
  for (const place of model.placeWords) {
    const turn = turnOf(place.mid, model.left);
    const fitted = ownCusps ? placeWordSize(place.word, place.span) : 22.5;
    if (fitted) {
      for (const svg of word(place.word, turn, 175.5, fitted, `cw-plain cw-place${peopled.has(place.house) ? '' : ' is-empty'}`, 'var(--ink-0)', !ownCusps)) placeWords.push({ svg, size: fitted });
    }
    mark('cw-number', `<i>${place.house}</i>`, turn, 176);
  }

  /* ---------- the cards ---------- */
  const cards: Card[] = symbols.map((symbol) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.tabIndex = -1;
    button.className = `cw-symbol${symbol.id === 'Rising' ? ' is-rising' : ''}`;
    button.innerHTML = `<i>${glyph(symbol.id)}</i>`;
    dial.append(button);
    upright.push(button.firstChild as HTMLElement);

    const page = document.createElement('section');
    page.className = 'cw-round';
    page.inert = true;
    page.style.setProperty('--c', symbol.hue);
    page.setAttribute('aria-label', `${everyone(symbol) ?? `${symbol.label}: ${symbol.where ? `${symbol.where}, ` : ''}${symbol.how}`}. Card ${symbol.n + 1} of ${total}`);
    const sum = symbol.where ? `<i>${symbol.where}</i> + <b>${symbol.how}</b> = ?` : `<b>${symbol.how}</b> = ?`;
    const sumAdvanced = symbol.house ? `<i>${ordinal(symbol.house)} house</i> + <b>${symbol.signName}</b> = ?` : `<b>${symbol.signName}</b> = ?`;
    const front = everyone(symbol, `<b>${symbol.signName}</b>`);
    const inHouse = symbol.house ? `, ${ordinal(symbol.house)} house` : '';
    const term = symbol.id === 'Rising'
      ? both(`<b>${symbol.signName}</b> rising`, `Rising ${symbol.degree} <b>${symbol.signName}</b>${inHouse}`)
      : both(`${symbol.id} in <b>${symbol.signName}</b>`, `${symbol.id} ${symbol.degree ?? 'in'} <b>${symbol.signName}</b>${inHouse}`);
    // The made-up one is left and right in turn, the same way every time.
    const pair = [['truth', symbol.line], ['decoy', symbol.decoy]];
    if ([1, 2, 5, 8, 9].includes(symbol.n)) pair.reverse();
    const yes = them ? 'That’s them' : 'That’s me';
    page.innerHTML = `<div class="cw-pane">
      <div class="cw-ask">
        <button class="cw-tile cw-solo" type="button" data-chart-words-turn>${TURNING}<strong class="cw-role">${symbol.label}<small>${symbol.id === 'Rising' ? 'Rising' : symbol.id}</small></strong><span>${front ? `${front} = ?` : both(sum, sumAdvanced)}</span><em><span class="cw-nw">Tap to see what this means</span><span class="cw-wd">Turn it over to see what this means</span></em></button>
        <p>One is made up. <span class="cw-nw">Tap</span><span class="cw-wd">Pick</span> the real one.</p>
        <div class="cw-two">${pair.map(([kind, text]) => `<button class="cw-tile cw-${kind}${text.length > 88 ? ' is-long' : ''}" type="button"><span>${plain(text)}</span></button>`).join('')}</div>
      </div>
      <article class="cw-answer">
        <div class="cw-picture"></div>
        <p class="cw-term">${term}</p>
        <button class="cw-back" type="button" aria-label="Turn the card back over">${TURNING}</button>
        <div class="cw-text"><p class="cw-label">${PLAIN}</p><p class="cw-say${symbol.line.length > 96 ? ' is-long' : ''}">${marked(symbol.line)}</p><p class="cw-reply"></p></div>
        <div class="cw-fit" role="group" aria-label="Does this sound like ${them ? 'them' : 'you'}?" tabindex="-1">${[yes, 'Not really'].map((text) => `<button type="button" aria-pressed="false">${text}</button>`).join('')}</div>
        <button class="cw-recap" type="button" data-chart-words-recap>${mine ? 'See your recap' : 'See the recap'}</button>
        <button class="cw-next" type="button">${ARROW}</button>
      </article></div>`;
    rounds.append(page);
    const bead = document.createElement('i');
    bead.style.setProperty('--c', symbol.hue);
    beads.append(bead);
    const solo = $<HTMLButtonElement>('.cw-solo', page);
    const card: Card = {
      symbol, n: symbol.n, button, page, bead, solo,
      ask: $('.cw-ask', page), answer: $('.cw-answer', page), picture: $('.cw-picture', page),
      truth: $<HTMLButtonElement>('.cw-truth', page), decoy: $<HTMLButtonElement>('.cw-decoy', page),
      fit: $('.cw-fit', page), recap: $<HTMLButtonElement>('.cw-recap', page), next: $<HTMLButtonElement>('.cw-next', page), label: $('.cw-label', page), reply: $('.cw-reply', page),
      tile: solo, front: false, turning: null, late: 0, said: '',
    };
    card.answer.inert = true;
    // Keyboard only: a finger goes to whichever symbol is nearest.
    button.addEventListener('click', (event) => { if (event.detail === 0) openAt(card.n); });
    press(card.solo, () => reveal(card));
    press(card.truth, () => choose(card, true));
    press(card.decoy, () => choose(card, false));
    press(card.next, () => next(card));
    press(card.recap, () => look(false));
    press($('.cw-back', page), () => turnBack(card));
    card.fit.querySelectorAll('button').forEach((button, i) => press(button, () => sounds(card, i === 0)));
    card.answer.addEventListener('click', (event) => {
      if (!(event.target as Element).closest('button,.cw-fit')) turnBack(card);
    });
    return card;
  });

  const bySign = new Map<number, Card[]>();
  for (const card of cards) bySign.set(card.symbol.sign, [...(bySign.get(card.symbol.sign) ?? []), card]);
  for (const group of bySign.values()) group.sort((a, b) => a.symbol.lon - b.symbol.lon);

  function put(card: Card, turn: number, radius: number, scale = 1) {
    const [x, y] = at(turn, radius);
    card.button.style.transform = `translate(${f2(x)}px,${f2(y)}px) scale(${scale})`;
  }
  /** On the whole chart: where each symbol stands. */
  const spots = new Map<number, Spot>();
  /**
   * On a wide screen every symbol keeps its place on the whole chart, and the one being read only grows. Up close on a
   * phone it steps onto the line; up to two neighbours stand aside and the rest wait out of sight.
   */
  function seat() {
    const ownDegrees = mode === 'advanced' || ownCusps;
    for (const [sign, group] of bySign) {
      const turn = slices[sign].turn;
      const reading = view === 'close' ? group.find((card) => card.n === index) : undefined;
      const plan = seatsFor(group.length);
      const here_ = reading ? group.indexOf(reading) : -1;
      group.forEach((card, j) => {
        card.button.classList.toggle('is-reading', card === reading);
        let away = false;
        const row = places.get(card.n)!;
        const spot = ownDegrees ? { turn: turnOf(row.lon, model.left), radius: row.radius, scale: 1 }
          : { turn: turn - plan.seats[j].offset, radius: plan.seats[j].radius, scale: plan.scale };
        spots.set(card.n, spot);
        if (wide || view === 'whole') put(card, spot.turn, spot.radius, card === reading ? enlarged(spot) : spot.scale);
        else if (card === reading) put(card, turn, SELECTED, 1.35);
        else if (reading) {
          // One on each side of the line, or both on the side where they are.
          const left = group[here_ - 1] ?? group[here_ + 2];
          const right = group[here_ + 1] ?? group[here_ - 2];
          if (card === left) put(card, turn + 8.8, 143);
          else if (card === right) put(card, turn - 8.8, 143);
          else { away = true; put(card, turn - plan.seats[j].offset, plan.seats[j].radius, plan.scale); }
        } else put(card, turn - plan.seats[j].offset, plan.seats[j].radius, plan.scale);
        card.button.classList.toggle('is-away', away);
      });
    }
    wire();
  }
  /** On a wide screen: the light on the slice being read, and the line from its symbol into the card. */
  let wired = '';
  function wire() {
    if (!wide || view !== 'close') { wired = ''; return; }
    const { symbol } = cards[index];
    const slice = slices[symbol.sign].turn;
    const spot = spots.get(symbol.n)!;
    const [from, to] = litAside(slice, spot.turn);
    beam += mod(slice - beam + 180, 360) - 180;
    let light = `transform:rotate(${f2(beam)}deg);--cw-from:${f2(from)}deg;--cw-wide:${f2(to - from)}deg`;
    if (here) {
      // With cusps of their own the places do not end where the signs do: their ring lights the symbol's own one.
      const { mid, span, word: text } = model.placeWords.find(({ house }) => house === symbol.house)!;
      light += `;--cw-home:${f2(mod(turnOf(mid, model.left) - slice + 180, 360) - 180 - span / 2)}deg;--cw-span:${f2(span)}deg`;
      // A place too narrow for its word has it in the middle of the chart, under the question.
      here.classList.toggle('is-unwritten', !placeWordSize(text, span));
    }
    lamp.style.cssText = light;
    const others = cards.flatMap(({ n }) => (n === symbol.n ? [] : [spots.get(n)!]));
    const paths = wirePath(wide, spot, others, timed ? HOUSE : CUSP_RING, wayOut(slice, spot.turn));
    if (wired === paths.join()) return;
    wired = paths.join();
    wires.forEach((path, i) => {
      path.setAttribute('d', paths[i]);
      path.style.setProperty('--c', symbol.hue);
      if (!still()) path.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: i ? 620 : 240, delay: i ? 160 : 0, easing: EASE, fill: 'backwards' });
    });
  }

  /* ---------- where the wheel stands ---------- */
  const turns = turnsFor(cards.map((card) => slices[card.symbol.sign].turn), 4);
  const turnAlong = (value: number) => {
    const i = clamp(Math.floor(value), 0, Math.max(0, last - 1));
    return turns[i] + ((turns[i + 1] ?? turns[i]) - turns[i]) * (value - i);
  };
  function angle(): number {
    if (wide) return 0;
    let turn = turnAlong(along) + laps;
    if (jump < 1) turn = jumpFrom + (turn - jumpFrom) * jump;
    return rest + (turn - rest) * near;
  }
  function pose() {
    const turn = angle();
    const scale = size.s0 + (size.s1 - size.s0) * near;
    const y = size.y0 + (size.y1 - size.y0) * near;
    dial.style.transform = `translate3d(${f2(size.x)}px,${f2(y - RIM)}px,0) scale(${scale.toFixed(4)}) rotate(${f2(turn)}deg)`;
    const back = `rotate(${f2(-turn)}deg)`;
    if (back !== turnedBack) { turnedBack = back; for (const node of upright) node.style.transform = back; }
  }
  function measure(diameter?: number) {
    // The stage keeps a phone's width in a middling window, so the choice goes by what holds it.
    const roomWidth = diameter ?? root.parentElement!.clientWidth;
    const roomHeight = diameter ?? root.parentElement!.clientHeight;
    if (!roomWidth) {
      // A place with no width yet: the wheel waits, unseen, for its first
      // real size rather than painting once at the dial's own scale.
      if (paged) root.dataset.unfitted = '';
      return;
    }
    if (paged) {
      root.classList.remove('is-wide');
      wide = null;
      dial.inert = false;
      const fit = pagedFit(roomWidth, roomHeight)!;
      Object.assign(size, { s0: fit.s0, x: 0, y0: fit.y0 });
      delete root.dataset.unfitted;
      // A small wheel keeps its sign words at 12px or more and leaves the
      // house words to the cards, where each is read in full.
      root.toggleAttribute('data-compact', fit.compact);
      root.style.setProperty('--cw-word-boost', fit.boost.toFixed(4));
      for (const { svg, size: dialSize } of placeWords) svg.toggleAttribute('data-small', !houseWordShown(dialSize, fit.s0));
      seat();
      pose();
      return;
    }
    const beside = isWide(roomWidth, roomHeight);
    // The arrows and the symbols beside the cards are out of reach in a narrow window: the row takes their focus.
    const focused = document.activeElement;
    if (!beside && view === 'close' && (dial.contains(focused) || steps.includes(focused as HTMLButtonElement))) rounds.focus({ preventScroll: true });
    root.classList.toggle('is-wide', beside);
    const W = root.clientWidth;
    const H = root.clientHeight;
    const changed = beside !== Boolean(wide);
    wide = beside ? wideStage(W, H) : null;
    if (changed && view === 'whole') facts();
    const inactive = view === 'close' && !wide;
    if (dial.inert !== inactive) dial.inert = inactive;
    if (wide) {
      size.s0 = size.s1 = wide.scale;
      size.x = wide.x - W / 2;
      size.y0 = size.y1 = wide.y;
      for (const [name, value] of Object.entries({ '--x': wide.x, '--y': wide.y, '--r': wide.r, '--cl': wide.cardLeft, '--ct': wide.cardTop, '--cw': wide.cardWidth, '--ch': wide.cardHeight, '--cb': H - wide.cardTop - wide.cardHeight })) root.style.setProperty(name, f2(value));
      width = rounds.clientWidth;
      if (view === 'close') rounds.scrollLeft = index * width;
      pose();
      seat();
      return;
    }
    // What the wide screen placed by itself goes back to the sheet's own places.
    if (changed) lamp.style.cssText = '';
    size.x = 0;
    const head = $('.cw-head');
    const top = head.offsetTop + head.offsetHeight + 14;
    const foot = $('.cw-foot').offsetHeight + 30;
    const far = Math.min((W - 28) / 2, (H - top - foot) / 2, 320);
    width = rounds.clientWidth;
    size.s0 = far / 272;
    size.y0 = top + (H - top - foot) / 2;
    const bar = $('.cw-top').offsetTop - 8;
    if (view === 'close' && rounds.scrollLeft !== index * width) rounds.scrollLeft = index * width;
    const free = H - bar - 74 - 36;
    const R = clamp(free * 0.447, 190, 264);
    const card = Math.min(384, free - R);
    const spare = free - R - card;
    const centre = bar + 74 + spare * 0.35;
    const cardTop = centre + R + 12;
    const s = size.s1 = R / RIM;
    size.y1 = centre;
    for (const [name, value] of [['--yc', centre], ['--ct', cardTop], ['--cb', H - cardTop - card], ['--wy', centre + 175.5 * s]] as const) root.style.setProperty(name, f2(value));
    const ends = [
      [centre + 26, centre + (SELECTED - 23) * s - 5],
      [centre + (SELECTED + 23) * s + 5, centre + (timed ? HOUSE : CUSP_RING) * s],
      [centre + RIM * s + 2, cardTop - 2],
    ];
    strokes.forEach((stroke, i) => {
      stroke.style.top = `${f2(ends[i][0])}px`;
      stroke.style.height = `${f2(Math.max(0, ends[i][1] - ends[i][0]))}px`;
    });
    seat();
    pose();
  }

  /* ---------- what the reader hears and sees about each symbol ---------- */
  function describe(card: Card) {
    const answers = shown();
    const answer = answers.get(card.n);
    const states = answers === marks
      ? ['Not answered yet', 'Right', 'Wrong']
      : [read.has(card.n) ? 'Read' : 'Not read yet', `Sounds like ${them ? 'them' : 'you'}`, `Does not sound like ${them ? 'them' : 'you'}`];
    const name = idName(card.symbol.id);
    card.button.setAttribute('aria-label', `${name}. ${card.symbol.label}. ${states[answer === undefined ? 0 : answer ? 1 : 2]}`);
  }
  function light() {
    const answers = shown();
    for (const card of cards) {
      const answer = answers.get(card.n);
      for (const node of [card.button, card.bead]) {
        node.classList.toggle('is-yes', answer === true);
        node.classList.toggle('is-no', answer === false);
      }
      card.bead.classList.toggle('is-read', answers === fits && read.has(card.n));
      describe(card);
    }
  }
  function count() {
    whole.setAttribute('aria-label', `Back to the whole chart. ${testing ? `${marks.size} of ${total} answered` : `${read.size} of ${total} read`}`);
    host.onProgress({ read: read.size, of: total, answered: fits.size, yes: tally(fits) });
  }
  function question(soft = false) {
    const { symbol } = cards[index];
    const html = mode === 'simple' ? `${symbol.label}<small class="cw-planet">${symbol.id}</small>` : `${symbol.id}${symbol.degree ? `<small>${symbol.degree}</small>` : ''}`;
    if (here) here.textContent = mode === 'simple' ? symbol.where : String(symbol.house);
    if (asked === html) return;
    asked = html;
    what.innerHTML = html;
    if (soft && !still()) what.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 300, easing: EASE });
  }
  const bead = () => {
    for (const card of cards) card.bead.classList.toggle('is-here', card.n === index);
    // Not `disabled`, which would drop the focus of whoever has just come to the last card by keyboard.
    steps[0].setAttribute('aria-disabled', String(index === 0));
    steps[1].setAttribute('aria-disabled', String(index === last));
  };
  /**
   * Paintings wait until a card is near, then come from the set already held,
   * by the address each one really has. A card never asks for a picture of its
   * own: that would give away the chart's signs, and a second <picture> does
   * ask in Safari, for the other format. Decode the card's actual image
   * while the question is facing up. Its sign disc is already on the
   * wheel and keeps the space illustrated if the painting is slow or lost.
   */
  function frame(i: number) {
    const card = cards[i];
    if (card && !card.picture.style.backgroundImage) {
      card.picture.style.backgroundImage = `url("${signIcon(128, SIGNS[card.symbol.sign].slug)}")`;
    }
    const held = card && !card.picture.firstChild && gallery.children[card.symbol.sign]?.querySelector('img');
    if (!held) return;
    if (!held.complete) held.addEventListener('load', () => frame(i), { once: true });
    else if (held.naturalWidth) {
      const image = new Image(720, 480);
      image.alt = '';
      image.draggable = false;
      image.decoding = 'sync';
      image.src = held.currentSrc;
      card.picture.append(image);
      // The browser may leave an invisible back face undecoded until its
      // first animation frame. Request the pixels in advance.
      void image.decode?.().catch(() => { image.remove(); });
    }
  }
  const frameAround = (i: number) => { for (let k = -1; k <= 2; k += 1) frame(i + k); };
  function pick(i: number) {
    index = i;
    cards[i].page.inert = false; // A quick tap counts as soon as the card is the one in front.
    question(true);
    seat();
    bead();
    frameAround(i);
    pose();
  }
  /** The row has come to rest: only the card in view can be reached, and it is announced. */
  function settled() {
    if (view !== 'close' || offScreen()) return;
    aim = null;
    const card = cards[index];
    const focused = document.activeElement;
    const left = focused !== rounds && rounds.contains(focused) && !card.page.contains(focused);
    for (const other of cards) other.page.inert = other !== card;
    if (left) rounds.focus({ preventScroll: true });
    if (said !== card.n) {
      said = card.n;
      const { symbol } = card;
      const about = everyone(symbol);
      live.textContent = about ? `${about}.` : mode === 'simple'
        ? `${symbol.label}. ${symbol.where ? `${symbol.where}. ` : ''}${symbol.how}.`
        : `${symbol.id}. ${symbol.house ? `${ordinal(symbol.house)} house. ` : ''}${symbol.signName}.`;
    }
  }

  /* ---------- reading ---------- */
  const after = (card: Card, left: (card: Card) => boolean) =>
    cards.find((other) => other.n > card.n && left(other)) ?? cards.find(left);
  /** The next card without an answer; undefined when every card has one. */
  const nextOf = (card: Card) => after(card, (other) => !(testing ? marks : fits).has(other.n));
  function arrows() {
    for (const card of cards) {
      const to = nextOf(card);
      card.next.setAttribute('aria-label', to && to !== card ? `Next: ${to.symbol.label.charAt(0).toLowerCase()}${to.symbol.label.slice(1)}` : 'See the whole chart');
    }
  }
  function next(card: Card) {
    const to = nextOf(card);
    if (to && to !== card) go(to.n); else look(false);
  }
  /** Turn the card over to what it means. What has been read keeps its colour on the chart. */
  function reveal(card: Card) {
    if (card.front || card.turning) return;
    frame(card.n);
    said = card.n;
    live.textContent = plain(card.symbol.line);
    turn(card, true);
    if (still()) colour(card); else window.setTimeout(() => colour(card), 300);
  }
  function colour(card: Card) {
    if (read.has(card.n)) return;
    read.add(card.n);
    if (read.size === total) root.dataset.recap = 'on';
    for (const part of slices[card.symbol.sign].parts) part.classList.add('is-on');
    light();
    count();
  }
  /**
   * The answer shows on the chart for a moment, and the next card comes up.
   * "Not really" gets a short answer back first, in words that take the
   * reader's side, and the card waits long enough to read it.
   */
  let noes = 0;
  function sounds(card: Card, yes: boolean) {
    if (!card.front || card.turning) return;
    fits.set(card.n, yes);
    card.fit.querySelectorAll('button').forEach((button, i) => button.setAttribute('aria-pressed', String(yes === (i === 0))));
    const reply = yes ? '' : notReally(noes++, subject);
    card.reply.textContent = reply;
    if (reply) live.textContent = reply;
    light();
    count();
    later('hold', yes ? 260 : REPLY_MS, () => { if (view === 'close' && index === card.n && !testing && !offScreen()) next(card); });
  }
  /** The test: whichever is picked, the true card turns over, so a wrong guess still teaches. */
  function choose(card: Card, right: boolean) {
    if (card.front || card.turning) return;
    if (!marks.has(card.n)) {
      marks.set(card.n, right);
      test.run = right ? test.run + 1 : 0;
      if (mode === 'simple') test.helped = true;
      card.said = !right ? 'Not that one. This one:' : test.run > 1 ? `Right. ${test.run} in a row.` : 'Right.';
      card.label.textContent = card.said;
      arrows();
      count();
      if (still()) light(); else window.setTimeout(light, 300);
    }
    frame(card.n);
    said = card.n;
    live.textContent = `${card.said} ${plain(card.symbol.line)}`;
    turn(card, true);
  }
  function turnBack(card: Card) {
    if (!card.front || card.turning) return;
    live.textContent = 'Turned back.';
    turn(card, false);
  }
  /**
   * One turn, played forwards or backwards. The card goes edge-on, and where
   * it is thinnest the painted side takes over. In the test the card that
   * turns is a small one, and it grows without being stretched.
   */
  function turn(card: Card, up: boolean) {
    card.front = up;
    if (still()) { turned(card); return; }
    const { tile, answer } = card;
    const big = { x: answer.offsetWidth / 2, y: answer.offsetHeight / 2, h: answer.offsetHeight };
    const small = { x: tile.offsetLeft + tile.offsetWidth / 2, y: tile.offsetTop + tile.offsetHeight / 2, h: tile.offsetHeight };
    const dx = (big.x - small.x) / 2;
    const dy = (big.y - small.y) / 2;
    const h = (big.h + small.h) / 2;
    const way = dx < -1 ? -1 : 1;
    const pose_ = (x: number, y: number, degrees: number, scale: number) =>
      `translate(${f2(x)}px,${f2(y)}px) perspective(1200px) rotateY(${degrees}deg) scale(${scale.toFixed(4)})`;
    const thinSmall = pose_(dx, dy, 90 * way, h / small.h);
    const thinBig = pose_(-dx, -dy, -90 * way, h / big.h);
    const flat = pose_(0, 0, 0, 1);
    const timing: KeyframeAnimationOptions = { duration: FLIP_MS, fill: 'both' };
    card.page.classList.add('is-turning');
    card.turning = [
      answer.animate([
        { transform: thinBig, opacity: 0 }, { transform: thinBig, opacity: 0, offset: FLIP_EDGE },
        { transform: thinBig, opacity: 1, offset: FLIP_EDGE, easing: 'cubic-bezier(.2,.6,.2,1)' }, { transform: flat, opacity: 1 },
      ], timing),
      tile.animate([
        { transform: flat, opacity: 1, easing: 'cubic-bezier(.5,0,.75,.5)' }, { transform: thinSmall, opacity: 1, offset: FLIP_EDGE },
        { transform: thinSmall, opacity: 0, offset: FLIP_EDGE }, { transform: thinSmall, opacity: 0 },
      ], timing),
      ...(testing ? [card.decoy, $('p', card.ask)] : []).map((node) =>
        node.animate([{ opacity: 1 }, { opacity: 0, offset: 0.26 }, { opacity: 0 }], timing)),
    ];
    if (!up) for (const animation of card.turning) { animation.currentTime = FLIP_MS; animation.playbackRate = -1.2; animation.play(); }
    card.turning[0].onfinish = () => turned(card);
    card.late = window.setTimeout(() => turned(card), FLIP_MS + 500);
  }
  function turned(card: Card) {
    clearTimeout(card.late);
    const focused = card.page.contains(document.activeElement);
    const old = card.turning ?? [];
    card.turning = null;
    card.page.classList.remove('is-turning');
    side(card);
    for (const animation of old) animation.cancel();
    if (focused && index === card.n && view === 'close') (!card.front ? card.tile : testing ? card.next : card.fit).focus({ preventScroll: true });
  }
  /** Which side is up. In the test, a pair that has been answered shows which one was made up. */
  function side(card: Card) {
    const known = marks.has(card.n);
    card.page.classList.toggle('is-front', card.front);
    card.page.classList.toggle('is-known', known);
    card.decoy.disabled = known;
    card.ask.inert = card.front;
    card.answer.inert = !card.front;
  }
  /** The same places hold the cards or, for whoever asks, the test. */
  function deal(tested: boolean) {
    testing = tested;
    root.dataset.test = tested ? 'on' : 'off';
    for (const card of cards) {
      if (card.turning) turned(card);
      card.tile = tested ? card.truth : card.solo;
      card.front = (tested ? marks : read).has(card.n);
      side(card);
      card.label.textContent = tested ? card.said : PLAIN;
    }
    light();
    arrows();
    count();
  }

  /* ---------- moving about ---------- */
  /** Turning the phone scrolls the row before its new width has been measured; that says nothing about the card. */
  const turning = () => rounds.clientWidth !== width;
  rounds.addEventListener('scroll', () => {
    if (offScreen() || view !== 'close' || turning()) return;
    frameRequest ||= requestAnimationFrame(() => {
      frameRequest = 0;
      if (offScreen() || view !== 'close' || !width || turning()) return;
      along = clamp(rounds.scrollLeft / width, 0, last);
      const i = Math.round(along);
      if (i !== index) pick(i); else pose();
    });
    later('settle', 140, settled);
  }, { passive: true });
  function go(to: number, how: ScrollBehavior = still() ? 'auto' : 'smooth') {
    const i = clamp(to, 0, last);
    const on = aim !== null && aim !== index;
    aim = i;
    if (i === index && !on) return;
    if (how === 'smooth' && Math.abs(i - index) <= (on ? 2 : 1)) { rounds.scrollTo({ left: i * width, behavior: 'smooth' }); return; }
    // Further than one card: the wheel goes straight to it by the short way and the cards change under it.
    const now = angle();
    stopJump?.();
    jumpFrom = now;
    along = i;
    laps += 360 * Math.round((now - turnAlong(i) - laps) / 360);
    jump = how === 'smooth' ? 0 : 1;
    rounds.scrollLeft = i * width;
    pick(i);
    if (jump < 1) {
      stopJump = tween(JUMP_MS, (p) => { jump = p; pose(); });
      rounds.animate([{ opacity: 0 }, { opacity: 0, offset: 0.4 }, { opacity: 1 }], { duration: JUMP_MS, easing: 'ease-out' });
    }
    later('settle', jump < 1 ? 640 : 60, settled);
  }
  /** Step in to read one symbol, or back to see the whole chart. */
  function look(close: boolean, i = index, show?: () => void) {
    const before = view;
    view = close ? 'close' : 'whole';
    if (close) {
      index = i;
      aim = null;
      along = i;
      jump = 1;
      said = null;
      for (const card of cards) card.page.inert = card.n !== i;
      frameAround(i);
      if (near < 0.02) {
        laps = 0;
        while (turnAlong(i) + laps - rest > 210) laps -= 360;
        while (turnAlong(i) + laps - rest <= -150) laps += 360;
      }
      question();
      bead();
    } else {
      if (near > 0.98) rest = 360 * Math.round(angle() / 360);
      facts();
    }
    light();
    root.dataset.view = view;
    root.classList.remove('is-busy');
    rounds.inert = !close;
    // Set up the selected card while the dialog is still closed. Otherwise
    // showModal() first lays out a second copy of the whole-chart view.
    if (show) {
      dial.inert = close && !isWide(window.innerWidth, window.innerHeight);
      show();
    }
    measure();
    stopMove?.();
    const from = near;
    const to = close ? 1 : 0;
    if (still()) { near = to; pose(); } else stopMove = tween(MOVE_MS, (p) => { near = from + (to - from) * p; pose(); });
    if (close) later('settle', still() ? 0 : 900, settled); else clearTimeout(timers.settle);
    const target = close ? rounds : go1;
    if (before !== view && document.activeElement !== target) target.focus({ preventScroll: true });
  }

  /* ---------- the whole chart's words ---------- */
  type Action = [text: string, run: () => void];
  /** The planets a birth time would place, which the wheel has no symbol for, said while the chart is read (boundary.ts). */
  const leftOut = boundaryLine(model.boundaryOmitted, subject);
  let primary: Action = ['', () => {}];
  let secondary: Action | null = null;
  let third: Action | null = null;
  let fourth: Action | null = null;
  /** The recap's words: the first card the reader said fitted, or a line the chart settles by itself. */
  const recapOf = (answered: number, me: number) => readerRecap(subject, answered, me,
    cards.find((card) => fits.get(card.n) === true)?.symbol.line ?? null,
    model.signature ?? (symbols.find((symbol) => symbol.id === 'Sun') ?? symbols[0])?.line ?? '', total);
  const escapeHtml = (text: string) => text.replace(/[&<>]/gu, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]!));
  /** What the lead was last given: the browser writes some characters back differently, so its own HTML is no guide. */
  let leadHtml = '';
  function facts(soft = false) {
    const n = read.size;
    const all = n === total;
    const m = marks.size;
    const done = m === total;
    const inTest = shown() === marks;
    const right = tally(marks);
    const answered = fits.size;
    const me = tally(fits);
    const tap = wide ? 'Choose' : 'Tap';
    const firstThree = symbols.filter((symbol) => ['Sun', 'Moon', 'Rising'].includes(symbol.id));
    const recap = all && !inTest ? recapOf(answered, me) : null;
    const heading = inTest && done ? `${right} of ${total} right`
      : recap ? recap.heading
      : answered === total ? soundsLike(me, total, subject)
      : all ? (mine ? 'Your whole chart' : 'The whole chart')
      : n ? (mine ? 'Your chart so far' : 'The chart so far')
      : host.name ? `${host.name}’s chart` : them ? 'Their birth chart' : 'Your birth chart';
    const under = inTest && done
      ? (right < total * 0.7 ? `${tap} any symbol to read it again.`
        : test.helped ? 'You can read a chart now. Anyone’s works the same way.' : 'With no plain words to help. You can read a real chart.')
      : inTest ? `${right} of ${m} right so far.`
      : all && !m ? `Think you would recognize ${them ? 'their' : 'your'} chart? One line is real, one is made up.`
      : answered === total && me && me < total ? 'Those are the bright symbols. The dark slices are just empty.'
      : all && answered && answered < total ? `${soundsLike(me, answered, subject)} so far.`
      : all && host.onAddTime ? `A birth time would add ${them ? 'their' : 'your'} Rising sign and ${them ? 'their' : 'your'} areas of life.`
      : all ? 'The dark slices are empty, and that is normal.'
      : model.signature && firstThree.every((symbol) => read.has(symbol.n)) && mode === 'simple' ? model.signature
      : mode === 'advanced' && timed ? `Every symbol at its exact degree. ${tap} one to read it.`
      : `${n ? `${n} of ${total} read. ` : ''}${tap} any symbol to read it.${leftOut ? ` ${leftOut}` : ''}`;
    const leave: Action = ['Done', host.onClose];
    const take: Action = [done ? (test.helped ? 'Try it in astrology terms' : 'Test yourself again') : m ? 'Back to the test' : 'Test yourself', m && !done ? resumeTest : startTest];
    const addTime: Action | null = host.onAddTime ? ['Add a birth time', host.onAddTime] : null;
    // Close is always at the top, so a chart that a birth time would complete offers that instead of Done.
    const own: Action | null = host.onOwn ? ['Get your own chart', host.onOwn] : null;
    // Once every card is read, the test comes first: everyone gets to play it.
    const invite = all && !m && !inTest;
    primary = !all ? [n ? 'Keep reading' : 'Start reading', keepReading] : invite || addTime || (m && !done) ? take : own ?? leave;
    secondary = invite ? addTime ?? own ?? leave : addTime ?? (!all ? null : m && !done ? leave : take);
    third = null;
    fourth = null;
    // The reader's own chart, all read: keep it first (saved, then on to Today), see its card, and the test after.
    const mineNext = recap && host.recap;
    if (mineNext) {
      primary = mineNext.saved() ? [mineNext.words.today, mineNext.today] : [mineNext.words.save, () => mineNext.save(go1)];
      secondary = [mineNext.words.preview, mineNext.preview];
      third = take;
      fourth = addTime;
    }
    title.classList.toggle('is-long', heading.length > 18);
    for (const [node, text] of [[title, heading], [go1, primary[0]]] as const) {
      if (node.textContent === text) continue;
      node.textContent = text;
      if (soft && !still()) node.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, easing: EASE });
    }
    // The recap's line to keep is set apart from its label; any other lead is plain text.
    const html = recap
      ? recap.label ? `<span class="cw-k">${escapeHtml(recap.label)}</span><span class="cw-q">“${escapeHtml(recap.line)}”</span>` : escapeHtml(recap.line)
      : escapeHtml(under);
    if (leadHtml !== html) {
      leadHtml = html;
      lead.innerHTML = html;
      lead.classList.toggle('cw-recap-line', Boolean(recap));
      if (soft && !still()) lead.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, easing: EASE });
    }
    for (const [button, action] of [[go2, secondary], [go3, third], [go4, fourth]] as const) {
      button.hidden = !action;
      if (action) button.textContent = action[0];
    }
  }
  const keepReading = () => openAt(fits.has(index) ? nextOf(cards[index])?.n ?? index : index);

  /* ---------- Simple and Advanced: one chart, two ways to write it ---------- */
  function setMode(to: Mode): boolean {
    if (mode === to) return false;
    mode = to;
    root.dataset.mode = to;
    for (const button of modes) button.setAttribute('aria-pressed', String(button.dataset.to === to));
    root.classList.add('is-waving');
    later('wave', 1000, () => root.classList.remove('is-waving'));
    question(true);
    seat();
    if (view === 'whole' && !root.classList.contains('is-busy')) facts(true);
    return true;
  }
  function begin() {
    begun = true;
    for (const card of cards) card.button.tabIndex = 0;
  }
  /** The one big moment: every name turns into a plain word, once round the wheel, and the chart moves in. */
  function unlock(i: number) {
    begin();
    root.classList.add('is-busy');
    setMode('simple');
    later('wait', still() ? 0 : WAVE_MS, () => look(true, i));
  }
  /** Only ever asked for. The second time round the plain words are gone, and by then they are not needed. */
  function startTest() {
    const to: Mode = marks.size === total && test.helped ? 'advanced' : mode;
    marks.clear();
    Object.assign(test, { run: 0, helped: false });
    for (const card of cards) card.said = '';
    deal(true);
    clearTimeout(timers.wait);
    if (!setMode(to) || still()) { look(true, 0); return; }
    root.classList.add('is-busy');
    later('wait', WAVE_MS, () => look(true, 0));
  }
  function resumeTest() {
    deal(true);
    look(true, cards.find((card) => !marks.has(card.n))!.n);
  }
  function openAt(i: number) {
    if (paged) { host.onEnter?.(i, cards[i].button); return; }
    if (!begun) { unlock(i); return; }
    clearTimeout(timers.wait);
    // Beside the cards a symbol brings up its card, in the test too. From the whole chart it is there to be read.
    if (view === 'close') { go(i); return; }
    if (testing) deal(false);
    look(true, i);
  }
  /** A tap lands on the nearest symbol within reach (tapReach), because neighbours can sit closer than a fingertip. */
  function nearest(event: MouseEvent): Card | null {
    let best: Card | null = null;
    let distance = tapReach(paged, Boolean(wide), size.s0);
    for (const card of cards) {
      if (card.button.classList.contains('is-away')) continue;
      const box = card.button.getBoundingClientRect();
      const d = Math.hypot(event.clientX - box.left - box.width / 2, event.clientY - box.top - box.height / 2);
      if (d < distance) { distance = d; best = card; }
    }
    return best;
  }
  const back = () => { if (view === 'close') look(false); };

  for (const button of modes) {
    press(button, () => {
      if (!begun) { if (button.dataset.to === mode) return; begin(); }
      setMode(button.dataset.to as Mode);
    });
  }
  press(go1, () => primary[1](), () => primary[1] === host.onClose || primary[1] === host.onOwn || primary[1] === host.recap?.today);
  go2.addEventListener('click', () => secondary?.[1]());
  go3.addEventListener('click', () => third?.[1]());
  go4.addEventListener('click', () => fourth?.[1]());
  press(whole, back);
  steps.forEach((button, i) => press(button, () => go((aim ?? index) + (i ? 1 : -1))));
  $('[data-chart-words-close]').addEventListener('click', () => host.onClose());
  dial.addEventListener('click', (event) => {
    const card = event.detail ? nearest(event) : null;
    if (card) openAt(card.n);
  });
  // Any tap while the words are still turning goes straight to the card.
  root.addEventListener('pointerdown', (event) => {
    if (!root.classList.contains('is-busy') || (event.target as Element).closest('.cw-top')) return;
    spent = true;
    if (!begun) unlock(0);
    later('wait', 0, () => look(true, testing ? 0 : index));
  });
  // Up close, the wheel itself is the way back.
  rounds.addEventListener('click', (event) => {
    if (wide) return; // The chart stands beside the cards, with its own symbols to choose.
    const pane = $('.cw-pane', cards[index].page);
    if ((event.target as Element).closest('.cw-pane') || event.clientY >= pane.getBoundingClientRect().top) return;
    const card = nearest(event);
    if (card && card.n !== index) go(card.n); else back();
  });
  // From wherever the focus is: a click beside the cards leaves it on a symbol, on an arrow or nowhere.
  const byArrow = (event: KeyboardEvent) => {
    if (event.target instanceof HTMLSelectElement || view !== 'close' || offScreen() || event.altKey || event.ctrlKey || event.metaKey) return;
    const target = event.target as Node;
    if (!root.contains(target) && !target.contains(root)) return;
    const to = { ArrowRight: index + 1, ArrowLeft: index - 1, Home: 0, End: last }[event.key];
    if (to === undefined) return;
    event.preventDefault();
    go(to, 'auto');
  };
  document.addEventListener('keydown', byArrow);
  cleanup.push(() => document.removeEventListener('keydown', byArrow));
  rounds.addEventListener('pointerdown', () => { aim = null; clearTimeout(timers.hold); }, true);
  rounds.addEventListener('wheel', () => { aim = null; }, { passive: true });
  const byKeys = () => root.classList.add('is-keys');
  const byHand = () => root.classList.remove('is-keys');
  document.addEventListener('keydown', byKeys, true);
  document.addEventListener('pointerdown', byHand, true);
  cleanup.push(() => document.removeEventListener('keydown', byKeys, true), () => document.removeEventListener('pointerdown', byHand, true));

  rounds.inert = true;
  facts();
  arrows();
  light();

  function paintings() {
    if (gallery.firstChild) return;
    // Assemble each picture in an inert fragment. Otherwise the parser can
    // start twelve WebP downloads before it sees the preferred AVIF sources.
    const template = document.createElement('template');
    template.innerHTML = SIGNS.map((sign) => painting(sign.slug)).join('');
    gallery.append(template.content);
  }

  return {
    inPage(diameter) {
      if (paged) { measure(diameter); return; }
      paged = true;
      root.classList.add('is-in-page');
      stopMove?.();
      stopJump?.();
      for (const timer of Object.values(timers)) clearTimeout(timer);
      if (testing) deal(false);
      view = 'whole';
      near = 0;
      root.dataset.view = view;
      root.classList.remove('is-busy');
      rounds.inert = true;
      begin();
      setMode('simple');
      root.classList.remove('is-waving');
      measure(diameter);
      facts();
      light();
    },
    enter(n, show) {
      paged = false;
      root.classList.remove('is-in-page');
      paintings();
      // A direct choice lays out the selected card in look(). Measuring
      // the whole view first would lay out the dialog twice in one tap.
      if (n !== undefined) {
        clearTimeout(timers.wait);
        if (!begun) {
          // A choice made while the reader was downloading can arrive
          // before inPage(). Give it the same controls and plain words.
          begin();
          setMode('simple');
          root.classList.remove('is-waving');
        }
        look(true, n, show);
        return;
      }
      show();
      measure();
      facts();
      if (read.size < total) keepReading();
    },
    opened() {
      paintings();
      measure();
      if (!begun) {
        root.classList.add('is-busy');
        later('wait', still() ? 0 : HOLD_MS, () => unlock(0));
      } else if (view === 'close' && read.size === total && !testing) look(false);
      else if (view === 'close') { rounds.scrollLeft = index * width; later('settle', 300, settled); }
    },
    back() {
      if (view !== 'close') return false;
      look(false);
      return true;
    },
    resized: measure,
    refresh() {
      if (view === 'whole' && !paged) facts();
    },
    destroy() {
      for (const timer of Object.values(timers)) clearTimeout(timer);
      for (const card of cards) clearTimeout(card.late);
      stopMove?.();
      stopJump?.();
      cancelAnimationFrame(frameRequest);
      for (const undo of cleanup) undo();
    },
  };
}
