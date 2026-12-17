import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
const dial = read('./today-sign-dial.css');
const changed = read('./today-changed.css');
const cards = read('../components/TodayCards.astro');
const script = read('../lib/today/cards.mjs');
const picker = read('../islands/today/SunSignFallback.tsx');

/** The stylesheet without its comments, which may name what the rules leave out. */
const rules = (css: string) => css.replace(/\/\*[\s\S]*?\*\//gu, '');

describe('the sign dial (ZOD-468)', () => {
  it('is the row\'s own scroll, snapping each sign to the middle', () => {
    expect(dial).toContain('scroll-snap-type: x mandatory');
    expect(dial).toContain('scroll-snap-align: center');
    expect(dial).toContain('padding-inline: calc(50% - var(--dial-stop) / 2)');
    expect(dial).toContain('overscroll-behavior-x: contain');
    expect(dial).toContain('--today-dial: 1');
  });

  it('takes no touch away from the browser, so the cards keep their swipe and the page its scroll', () => {
    expect(rules(dial)).not.toMatch(/touch-action|pointer-events:\s*auto|user-select/u);
    // The script only listens: no handler may cancel a touch, a wheel or a scroll.
    const boot = script.slice(script.indexOf('function bootSignDial'), script.indexOf('export function bootTodayCards'));
    for (const type of ['touchmove', 'pointermove', 'mousemove']) expect(script).not.toContain(`'${type}'`);
    expect(boot.match(/preventDefault\(\)/gu) ?? []).toHaveLength(1);
    expect(boot).toMatch(/steps\.get\(event\.key\)[\s\S]+event\.preventDefault\(\)/u);
    expect(script).not.toMatch(/passive:\s*false/u);
  });

  it('applies only on a phone with a remembered sign and no saved chart', () => {
    const selectors = rules(dial).match(/^[ \t]*[^@{}\n][^{}\n]*\{/gmu) ?? [];
    const scoped = selectors.filter((line) => line.includes('.today-sign'));
    expect(scoped.length).toBeGreaterThan(8);
    for (const line of scoped) expect(line).toContain(':root[data-today-sun-sign]:not([data-today-saved-chart]) .today-sign-picker');
    expect(rules(dial).split('@media (max-width: 919.5px)')[0].trim()).toBe('');
  });

  it('follows the thumb only where motion is welcome', () => {
    const [, moving] = dial.split('@supports (animation-timeline: view())');
    expect(moving).toContain('prefers-reduced-motion: no-preference');
    expect(moving).toContain('animation-timeline: view(inline)');
    expect(dial.split('@supports')[0]).not.toMatch(/animation:|transition:/u);
    expect(rules(dial)).not.toMatch(/infinite/u);
  });

  it('uses no colour of its own: the discs are the only chroma', () => {
    // The one hex value is the fade mask's opaque black.
    expect([...new Set(rules(dial).match(/#[0-9a-f]{3,8}\b/giu) ?? [])]).toEqual(['#000']);
    const paints = [...rules(dial).matchAll(/(?:^|[\s;{])(?:background|border|border-color|color):\s*([^;]+);/gu)].map((match) => match[1]);
    expect(paints.length).toBeGreaterThan(4);
    for (const paint of paints) {
      expect(paint).toMatch(/^(?:var\(--[a-z0-9-]+\)|transparent|none|rgba\(198, 204, 218, 0\.05\)|1px solid var\(--hair-2\))$/u);
    }
  });

  it('ticks through one guarded call, after reading the motion preference', () => {
    expect(script.match(/\.vibrate\(/gu) ?? []).toHaveLength(1);
    const tick = script.slice(script.indexOf('export function settleTick'), script.indexOf('export function onSettle'));
    expect(tick.indexOf('prefers-reduced-motion: reduce')).toBeGreaterThan(-1);
    expect(tick.indexOf('prefers-reduced-motion: reduce')).toBeLessThan(tick.indexOf('nav.vibrate('));
    expect(tick).toContain("typeof nav.vibrate !== 'function'");
    expect(tick).toContain('userActivation');
    expect(picker).not.toMatch(/vibrate/u);
  });

  it('chooses a turned-to sign without counting a click', () => {
    expect(picker).toContain("nav.addEventListener('today-dial', onDial)");
    expect(picker).toContain('chooseSign(slug, false)');
    expect(picker).toContain("if (tapped) trackNextAction('no-chart', 'choose-sun-sign')");
  });
});

describe('the first card\'s comparison (ZOD-473)', () => {
  it('lies over the picture while closed, so the card is no taller for it', () => {
    const summary = changed.slice(changed.indexOf('.card-since > summary {'), changed.indexOf('.card-since > summary::-webkit-details-marker'));
    expect(summary).toContain('position: absolute');
    expect(summary).toContain('min-height: 44px');
    expect(changed).toContain('.today-cards__card:has(.card-since[open]) .today-cards__rest { display: none; }');
  });

  it('is written on the first card only and adds no card', () => {
    expect(cards).toContain('const changed = index === 0 ? row.changed ?? null : null;');
    expect(cards.match(/class="card-since"/gu) ?? []).toHaveLength(1);
    expect(cards).toContain('row.sections.slice(0, 3)');
  });

  it('keeps what was measured apart from what was written', () => {
    const sky = cards.indexOf('Calculated for noon UTC');
    const reading = cards.indexOf('The reading</p>');
    expect(sky).toBeGreaterThan(-1);
    expect(reading).toBeGreaterThan(sky);
    expect(cards.slice(sky, reading)).toContain('card-since__sky');
    expect(cards.slice(sky, reading)).not.toContain('reading.line');
    expect(changed).toMatch(/\.card-since__kicker:not\(:first-child\) \{[^}]*border-top: 1px solid/u);
  });

  it('shows "New in part N" only to a returning reader, on the day\'s own edition', () => {
    expect(changed).toMatch(/^\.card-since,\n\.card-since__new \{ display: none; \}/mu);
    const shown = rules(changed).match(/^[^\n{]*\.card-since__new \{/gmu) ?? [];
    expect(shown.filter((line) => !line.startsWith('.card-since')).length).toBeGreaterThan(0);
    for (const line of shown) {
      if (line.startsWith('.card-since')) continue;
      expect(line).toContain(':root[data-edition-state="current"] [data-today-returning]');
    }
    expect(script).toContain("readRecord()?.lastOpenedUtcDay === data.prior");
    expect(script).toContain("wrap.setAttribute('data-today-returning', '')");
  });

  it('adds no storage, no request and no notification', () => {
    const added = [cards, changed, dial].join('\n');
    expect(added).not.toMatch(/localStorage|sessionStorage|indexedDB|document\.cookie|Notification|sendBeacon|fetch\(/u);
    // The page script still writes one record, the days read, and nothing else.
    expect(script.match(/\.setItem\(/gu) ?? []).toHaveLength(1);
    expect(script).not.toMatch(/sendBeacon|fetch\(|XMLHttpRequest|Notification|zodiacsAnalytics/u);
  });

  it('uses no em dash or en dash in its words', () => {
    for (const source of [cards, changed, dial]) expect(source).not.toMatch(/[–—]/u);
  });
});
