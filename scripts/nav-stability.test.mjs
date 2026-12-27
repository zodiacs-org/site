import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const nav = read('src/components/SiteNav.astro');
const css = nav.split('<style>')[1].split('</style>')[0];

function rule(selector, source = css) {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&');
  const body = source.match(new RegExp(`${escaped}\\s*\\{([^}]+)\\}`, 'u'))?.[1];
  if (!body) throw new Error(`Missing rule: ${selector}`);
  return body;
}

function value(body, property) {
  const declarations = body.replace(/\/\*[\s\S]*?\*\//gu, '');
  return declarations.match(new RegExp(`(?:^|;)\\s*${property}:\\s*([^;]+);`, 'u'))?.[1].trim();
}

function hasChildDependentNavigation(source) {
  const withoutComments = source.replace(/\/\*[\s\S]*?\*\//gu, '');
  return /:has\(|:nth-child\([^}]+grid-template-/u.test(withoutComments);
}

describe('navigation first-paint reservation', () => {
  it('reserves a bounded pill before any child content is streamed', () => {
    const shell = rule('.nav');
    expect(value(shell, 'display')).toBe('grid');
    expect(value(shell, 'width')).toBe('336px');
    expect(value(shell, 'max-width')).toBe('calc(100% - 32px)');
    expect(value(shell, 'box-sizing')).toBe('border-box');
    expect(value(shell, 'height')).toBe('52px');
    expect(shell).not.toMatch(/max-content|min-content|fit-content/u);
  });

  it('pins each direct child to a reserved area, including before its siblings arrive', () => {
    for (const [selector, area] of [
      ['.nav__mark', 'mark'], ['.nav__links', 'links'], ['.nav__search', 'search'],
      ['.nav__chip', 'chip'], ['.nav__burger', 'menu'],
    ]) expect(value(rule(selector), 'grid-area')).toBe(area);
    expect(value(rule('.nav'), 'grid-template-areas')).toBe("'mark search chip menu'");
    expect(value(rule('.nav:not(.nav--localized)'), 'grid-template-areas')).toBe("'mark links profile search chip'");
  });

  it('reserves complete English and localized desktop widths independently of font loading', () => {
    const english = rule('.nav:not(.nav--localized)');
    const localized = rule('.nav--localized', css.split('@media (min-width: 1040px)')[1]);
    expect(value(english, 'width')).toBe('884px');
    expect(value(localized, 'width')).toBe('992px');
    // The mark track holds the full brand lockup: the tilted ring and ZODIACS · ORG (166px at 13px).
    expect(value(english, 'grid-template-columns')).toBe('168px minmax(0, 1fr) 44px 62px 120px');
    expect(value(localized, 'grid-template-columns')).toBe('168px minmax(0, 1fr) 44px 44px 148px');
    expect(nav).toContain("'nav--localized': locale !== 'en'");
    expect(nav).toContain("'nav--without-search': locale === 'ru'");
  });

  it('does not expose desktop links until the complete pill and 32px viewport margin fit', () => {
    const tiers = [...css.matchAll(/@media \(min-width: (\d+)px\) \{\s*(\.nav(?::not\(\.nav--localized\)|--localized)) \{([^}]+)\}/gu)];
    expect(tiers).toHaveLength(2);
    for (const [, breakpoint, , body] of tiers) {
      const width = Number.parseFloat(value(body, 'width'));
      expect(width + 32).toBeLessThanOrEqual(Number(breakpoint));
    }
    expect(value(rule('.nav__links'), 'display')).toBe('none');
    expect(css).not.toContain('@media (min-width: 820px)');
  });

  it('keeps both mobile controls at 44px with room for the lockup and destination', () => {
    const mobile = rule('.nav');
    const tracks = value(mobile, 'grid-template-columns');
    expect(tracks).toBe('minmax(0, 1fr) 44px 116px 44px');
    const reserved = 44 + 116 + 44 + 3 * 10 + 20 + 10 + 2;
    expect(Number.parseFloat(value(mobile, 'width')) - reserved).toBeGreaterThanOrEqual(70);
    const compact = css.split('@media (max-width: 360px)')[1].split('\n  }')[0];
    const compactShell = rule('.nav', compact);
    expect(value(compactShell, 'grid-template-columns')).toBe('minmax(0, 1fr) 44px 88px 44px');
    expect(Number.parseFloat(value(compactShell, 'width')) + 32).toBeLessThanOrEqual(320);
    expect(272 - (44 + 88 + 44 + 3 * 4 + 10 + 4 + 2)).toBeGreaterThanOrEqual(68);
    const localizedCompact = rule('.nav--localized', compact);
    expect(value(localizedCompact, 'width')).toBe('288px');
    expect(value(localizedCompact, 'grid-template-columns')).toBe('minmax(0, 1fr) 44px 100px 44px');
    // PT/FR English-only cues measure about 90px at the existing 7.5px face;
    // leave the full cue visible even on the smallest supported viewport.
    expect(100 - 7 - 1).toBeGreaterThanOrEqual(90);
    for (const selector of ['.nav__search', '.nav__burger']) {
      expect(value(rule(selector), 'width')).toBe('44px');
      expect(value(rule(selector), 'height')).toBe('44px');
    }
  });

  it('shows the full brand lockup with the desktop links, and keeps the phone bar to ZODIACS', () => {
    // The spread carries hreflang="en" only where the homepage is English-only (the Chinese editions).
    expect(nav).toContain('<a {...homeEnglishOnly} class="nav__mark" href={localizePath(locale, \'/\')} aria-label="Zodiacs.org">');
    expect(nav).toContain('<TiltedRing width={34} class="nav__ring" />');
    expect(value(rule('.nav__mark :global(.nav__ring)'), 'display')).toBe('none');
    for (const [tier, scope] of [['@media (min-width: 920px)', '.nav:not(.nav--localized)'], ['@media (min-width: 1040px)', '.nav--localized']]) {
      const block = css.split(tier)[1].split('\n  }\n')[0];
      expect(value(rule(`${scope} .nav__mark :global(.nav__ring)`, block), 'display')).toBe('block');
      expect(value(rule(`${scope} .nav__mark`, block), 'gap')).toBe('10px');
      expect(value(rule(`${scope} .nav__name`, block), 'letter-spacing')).toBe('0.2em');
      expect(value(rule(`${scope} .nav__sep`, block), 'margin')).toBe('0 0.2em');
    }
  });

  it('reserves the phone bar lockup before the chip or the face arrives', () => {
    // The two separated destinations keep fixed word tracks; font loading
    // and streamed children must not shift navigation controls.
    const phone = css.split('@media (max-width: 919.5px) {')[1].split('\n  }\n')[0];
    const bar = rule('.nav-wrap .nav', phone);
    const tracks = value(bar, 'grid-template-columns');
    expect(tracks).not.toMatch(/\bauto\b|content/u);
    // One 44px control on each side of the lockup: the tab bar's Me tab is
    // the profile door on phones, so the bar reserves no profile track.
    expect(tracks).toBe('44px minmax(0, 1fr) calc(var(--nav-lockup) * 5.7 + 13px) calc(var(--nav-lockup) * 8.27 + 13px) minmax(0, 1fr) 44px');
    expect(value(rule('.nav__profile-shortcut', phone), 'display')).toBe('none');
    expect(value(bar, '--nav-lockup')).toBe('clamp(10px, 3.2vw, 13px)');
    expect(value(rule('.nav__mark', phone), 'font-size')).toBe('var(--nav-lockup)');
    expect(value(rule('.nav__chip', phone), 'font-size')).toBe('var(--nav-lockup)');
  });

  it('reserves the English tag inside the translated phone chip, clear of search', () => {
    // 43px = the hairline's 13px + a 6px gap + the tag's fixed 24px. Without
    // the last two the tag overflowed the chip and reached the next control.
    const localizedTracks = '44px minmax(0, 1fr) calc(var(--nav-lockup) * 5.7 + 13px) calc(var(--nav-lockup) * 8.27 + 43px) minmax(0, 1fr) 44px';
    const phone = css.split('@media (max-width: 919.5px) {')[1].split('\n  }\n')[0];
    const between = css.split('@media (min-width: 920px) and (max-width: 1039.5px) {')[1].split('\n  }\n')[0];
    expect(value(rule('.nav-wrap .nav--localized', phone), 'grid-template-columns')).toBe(localizedTracks);
    expect(value(rule('.nav-wrap .nav', between), 'grid-template-columns')).toBe(localizedTracks);
    for (const block of [phone, between]) {
      const tag = rule('.nav__chip--deferred .nav__deferred', block);
      expect(value(tag, 'box-sizing')).toBe('border-box');
      expect(value(tag, 'inline-size')).toBe('24px');
      expect(value(tag, 'padding-inline')).toBe('0');
    }
    expect(value(rule('.nav__chip--deferred'), 'gap')).toBe('6px');
  });

  it('pins desktop link starts and provides a sixth localized Today track without truncation', () => {
    expect(value(rule('.nav__links'), 'grid-template-columns')).toBe('74px 74px 64px 62px minmax(0, 1fr)');
    expect(value(rule('.nav--localized .nav__links'), 'grid-template-columns'))
      .toBe('128px 82px repeat(2, minmax(0, 1fr))');
    expect(value(rule('.nav--localized.nav--with-today .nav__links'), 'grid-template-columns'))
      .toBe('128px 82px 52px repeat(2, minmax(0, 1fr))');
    expect(nav).toContain("'nav--with-today': links.some((link) => link.href === '/today/')");
    expect(hasChildDependentNavigation(css)).toBe(false);
    expect(value(rule('.nav--without-search .nav__links'), 'grid-template-columns'))
      .toBe('136px 84px repeat(2, minmax(0, 1fr))');
    expect(rule('.nav__link')).not.toMatch(/overflow:\s*hidden|text-overflow|font-size:\s*0/u);
    expect(value(rule('.nav__link'), 'white-space')).toBe('nowrap');
    expect(value(rule('.nav__dropdown-btn'), 'justify-content')).toBe('space-between');
  });

  it('gives French its own five tracks, since its labels do not fit the shared ones', () => {
    // Measured in Chromium with 9px side padding: Outils 70.5, Signes 76.0,
    // Aujourd’hui 93.6, Comprendre with its EN tag 130.8, Horoscopes 96.3.
    // tests/locale-discovery-drive.mjs proves the fit in a browser.
    const french = '.nav--localized.nav--with-today:lang(fr)';
    const tracks = value(rule(`${french} .nav__links`), 'grid-template-columns');
    expect(tracks).toBe('72px 77px 95px 132px minmax(0, 1fr)');
    expect(tracks).not.toMatch(/\bauto\b|content/u);
    expect(value(rule(`${french} .nav__link`), 'padding-inline')).toBe('9px');
    const fixed = [...tracks.matchAll(/(\d+)px/gu)].map(([, width]) => Number(width));
    const row = 484;
    expect(row - fixed.reduce((sum, width) => sum + width, 0) - 4 * 2 - 96.33).toBeGreaterThanOrEqual(1);
    for (const [index, label] of [70.5, 75.98, 93.59, 130.8].entries()) expect(fixed[index] - label).toBeGreaterThanOrEqual(1);
  });

  it.each([
    ['another :has rule', (source) => `${source}\n.nav:has(.nav__chip) { opacity: 1; }`],
    ['child-dependent grid', (source) => `${source}\n.nav__link:nth-child(6) { grid-template-columns: 1fr; }`],
    ['Guide using :has', (source) => `${source}\n:global(body:has([data-mobile-menu]:not([hidden])) .zguide-launcher) { visibility: hidden; pointer-events: none; }`],
  ])('rejects child-dependent navigation rules (%s)', (_label, mutate) => {
    const changed = mutate(css);
    expect(changed).not.toBe(css);
    expect(hasChildDependentNavigation(changed)).toBe(true);
  });

  it('leaves headroom around weight-500 dropdown labels without taking space needed by other links', () => {
    const fixedTracks = (selector) => [...value(rule(selector), 'grid-template-columns')
      .matchAll(/(\d+)px/gu)].map(([, width]) => Number(width));
    const english = fixedTracks('.nav__links');
    const localized = fixedTracks('.nav--localized .nav__links');
    const localizedToday = fixedTracks('.nav--localized.nav--with-today .nav__links');

    // HVAR-aware source-font advances at 500, plus existing 22px padding,
    // 8px caret and 6px gap. These are static bounds, not browser fit proof.
    expect(english[0] - 71.994).toBeGreaterThanOrEqual(1);
    expect(english[1] - 72.050).toBeGreaterThanOrEqual(1);
    expect(localized[1] - 80.324).toBeGreaterThanOrEqual(1);
    expect(localizedToday[1] - 80.324).toBeGreaterThanOrEqual(1);

    const englishRow = 884 - 32 - 4 * 18 - 116 - 62 - 120 - 44;
    const localizedRow = 992 - 32 - 4 * 18 - 116 - 44 - 120 - 44;
    expect(englishRow - english.reduce((sum, width) => sum + width, 0) - 4 * 2).toBe(156);
    expect((localizedRow - localized.reduce((sum, width) => sum + width, 0) - 3 * 2) / 2).toBe(174);
    expect((localizedRow - localizedToday.reduce((sum, width) => sum + width, 0) - 4 * 2) / 2).toBe(147);
  });

  it('keeps the same collection track on tools and shared-chart receivers', () => {
    expect(nav).toContain('const showCollection = true;');
    expect(css).not.toContain('nav--without-collection');
    expect(css).not.toContain(':global(html[data-chart-share-receiver])');
  });});

describe('Instrument Sans fallback width and line-box metrics', () => {
  it.each(['src/styles/tokens.css', 'scripts/wing-nav.mjs'])('keeps every authored fallback in %s metric matched', (path) => {
    const faces = [...read(path).matchAll(/@font-face\s*\{([^}]*font-family:\s*'Instrument Sans Fallback(?: Android)?'[^}]*)\}/gu)];
    expect(faces).toHaveLength(2);
    for (const [, face] of faces) {
      const adjustment = Number.parseFloat(value(face, 'size-adjust')) / 100;
      expect(adjustment).toBe(1.035);
      expect(Number.parseFloat(value(face, 'ascent-override')) * adjustment).toBeCloseTo(97, 4);
      expect(Number.parseFloat(value(face, 'descent-override')) * adjustment).toBeCloseTo(25, 4);
      expect(value(face, 'line-gap-override')).toBe('0%');
      expect(face).not.toMatch(/url\(/u);
    }
  });

  it('leaves the established homepage font families and loading policy in place', () => {
    const home = read('src/home/home-first-paint.css');
    expect(home).toContain("--font-nav-sans: 'Instrument Sans', 'Instrument Sans Fallback'");
    expect(home.match(/font-display: optional;/gu)).toHaveLength(2);
    expect(home).toContain("font-family: 'Instrument Sans Hero'");
  });
});
