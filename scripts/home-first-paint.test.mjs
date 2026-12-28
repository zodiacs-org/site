import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { runInNewContext } from 'node:vm';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import postcss from 'postcss';

const repositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const fontRoot = resolve(repositoryRoot, 'public/assets/home');

/**
 * Reproducible fontTools coverage used by the route-owned font files:
 *
 * U+0020-007E,U+00A9,U+00B0,U+00B1,U+00B7,U+00D7,U+00E1,U+00E7,
 * U+00EA,U+00F1,U+2013-2014,U+2019,U+201C-201D,U+2022,U+2026,
 * U+2032,U+2191,U+2193,U+2212
 *
 * pyftsubset SOURCE --output-file=TARGET --flavor=woff2
 *   --unicodes=CODEPOINTS --layout-features=kern,liga --no-hinting
 *
 * The source Latin faces do not own the horizontal/external-link arrows used
 * on the page; those characters deliberately retain the established system
 * fallback instead of causing a second full-font download.
 */
const fontContract = [
  {
    file: 'eb-garamond-home-400-core.woff2',
    source: 'public/fonts/eb-garamond-latin-400-normal.woff2',
    sha256: '815a63e9dd8466897f1b84a1751975d0eb0ce9608aa34ff4321380914541d8ad',
  },
  {
    file: 'eb-garamond-home-500-nav-core.woff2',
    source: 'public/fonts/eb-garamond-latin-500-normal.woff2',
    sha256: 'e1964873156b4f11e1bb5e667986c59030c05b5509cdb48cbc1d1645b4dbd6f8',
  },
  {
    file: 'instrument-sans-home-nav-core.woff2',
    source: 'public/fonts/instrument-sans-latin-wght-normal.woff2',
    sha256: 'e6a89c868b8952c9f4ba3cf6142b2ddd33b069ea771d1b1b47b9fc2fa6aecce5',
  },
  {
    file: 'jetbrains-mono-home-nav-core.woff2',
    source: 'public/fonts/jetbrains-mono-latin-wght-normal.woff2',
    sha256: 'd5ea581ca5afeb70ed5282c0c1b798b159bde43ad08fdf821229e925207ec812',
  },
];

// The two faces with font-display: optional. Each is preloaded, because
// Chromium holds the first frame only for a preloaded optional font.
const optionalHeroFaces = ['instrument-sans-home-nav-core.woff2', 'eb-garamond-home-400-core.woff2'];

describe('homepage first-paint assets', () => {
  it('keeps the motion control out of document flow from the first paint', async () => {
    const critical = await readFile(resolve(repositoryRoot, 'src/home/home-first-paint.css'), 'utf8');
    const page = await readFile(resolve(repositoryRoot, 'src/pages/index.astro'), 'utf8');
    const canonical = page.match(/<style>([\s\S]*?)<\/style>/u)[1];
    const controls = (css) => {
      const rules = [];
      postcss.parse(css).walkRules('.hero-motion', (rule) => {
        rules.push({ media: rule.parent.type === 'atrule' ? rule.parent.params : '', declarations: Object.fromEntries(rule.nodes.filter((node) => node.type === 'decl').map((node) => [node.prop, node.value])) });
      });
      return rules;
    };
    const criticalControls = controls(critical);
    expect(criticalControls).toEqual(controls(canonical));
    expect(criticalControls[0].declarations.position).toBe('absolute');
    expect(criticalControls[0].declarations['min-height']).toBe('44px');
  });
  it.each(fontContract)('pins the deterministic $file subset', async ({ file, source, sha256 }) => {
    const [subset, full] = await Promise.all([
      readFile(resolve(fontRoot, file)),
      readFile(resolve(repositoryRoot, source)),
    ]);

    expect(subset.subarray(0, 4).toString('ascii')).toBe('wOF2');
    expect(subset.byteLength).toBeLessThan(full.byteLength);
    expect(createHash('sha256').update(subset).digest('hex')).toBe(sha256);
  });

  it('keeps route subsets local and avoids the full font files', async () => {
    const css = await readFile(resolve(repositoryRoot, 'src/home/home-first-paint.css'), 'utf8');

    expect(css.match(/font-display: optional;/g)).toHaveLength(2);
    expect(css.match(/font-display: swap;/g)).toHaveLength(1);
    expect(css).not.toMatch(/url\(['"]?\/fonts\//u);
    expect(css).toContain("--font-nav-serif: 'EB Garamond',");
    expect(css).toContain("--font-nav-sans: 'Instrument Sans',");
    expect(css).toContain("--font-nav-mono: 'JetBrains Mono',");
    expect(css).toContain('/assets/home/eb-garamond-home-400-core.woff2');
    expect(css).toContain('/assets/home/instrument-sans-home-nav-core.woff2');
    expect(css).toContain('/assets/home/jetbrains-mono-home-nav-core.woff2');
  });

  it('preloads each optional hero face after the poster hints', async () => {
    const page = await readFile(resolve(repositoryRoot, 'src/pages/index.astro'), 'utf8');
    const lastPosterHint = page.lastIndexOf('href="/assets/hero/zodiacs-hero-poster');

    for (const face of optionalHeroFaces) {
      const hint = page.match(new RegExp(`<link\\s+slot="head"\\s+rel="preload"\\s+as="font"\\s+type="font/woff2"\\s+href="/assets/home/${face.replaceAll('.', '\\.')}"\\s+crossorigin\\s*/>`, 'u'));
      expect(hint).not.toBeNull();
      expect(page.indexOf(hint[0])).toBeGreaterThan(lastPosterHint);
    }
  });

  it('keeps the mobile poster motion on the first-render path', async () => {
    const css = await readFile(resolve(repositoryRoot, 'src/home/home-first-paint.css'), 'utf8');

    expect(css).toContain('@keyframes hero-poster-drift');
    expect(css).toContain('@media (max-width: 719px) and (prefers-reduced-motion: no-preference)');
    expect(css).toContain(".hero__poster[data-hero-motion='drift']");
    expect(css).toContain(".hero__poster[data-hero-visible='false'] { animation-play-state: paused; }");
  });

  it('keeps the approved hero copy and hierarchy on the real route fonts', async () => {
    const [css, page] = await Promise.all([
      readFile(resolve(repositoryRoot, 'src/home/home-first-paint.css'), 'utf8'),
      readFile(resolve(repositoryRoot, 'src/pages/index.astro'), 'utf8'),
    ]);

    expect(css).toMatch(/\.hero__title\s*\{[^}]*font-family: 'Instrument Sans Hero'/su);
    expect(css).toMatch(/\.hero__sub\s*\{[^}]*font-family: 'Instrument Sans Hero'/su);
    expect(css).toMatch(/\.hero__ctas\s*\{[^}]*font-family: 'Instrument Sans Hero'/su);
    expect(css).toMatch(/\.hero__trust\s*\{[^}]*font-family: 'Instrument Sans Hero'/su);
    expect(page).toMatch(/\.hero__title\s*\{[^}]*font-family: 'Instrument Sans Hero'/su);
    expect(page).toMatch(/\.hero__trust\s*\{[^}]*font-family: 'Instrument Sans Hero'/su);
    // The approved cold-visit hero (ZOD-449): the sentence-case headline and caption.
    expect(page).toContain('<h1 class="hero__title">See yourself through your birth chart.</h1>');
    expect(page).toContain('<p class="hero__sub">Explore how you come across to other people and what feels familiar to you. Your chart starts with the positions of the planets on the day you were born.</p>');
    expect(page).toContain('Get your free birth chart');
    expect(page).toMatch(/<a\b[^>]*class="btn btn--ghost hero__ghost"[^>]*href="\/horoscopes\/"[^>]*><span>See your horoscope<\/span><\/a>/u);
    expect(page).toContain('Free · No signup · Calculated in your browser');
    expect(page).not.toContain('class="hero__story"');
    expect(page).not.toContain('class="hero__method"');
  });

  // A late line of the hero used to push the lines above it up. Measured as the page comes in by
  // tests/home-opening-stream-drive.mjs.
  it.each([
    ['src/pages/index.astro', 'hero', 'src/home/home-first-paint.css'],
    ['src/components/localized/LocalizedHome.astro', 'lhero', 'src/components/localized/localized-home.css'],
    ['src/components/localized/RuHomeHero.astro', 'lhero', 'src/components/localized/localized-home.css'],
  ])('holds the places of the hero’s words before they arrive in %s', async (path, block, stylesheet) => {
    const [source, css] = await Promise.all([path, stylesheet].map((file) => readFile(resolve(repositoryRoot, file), 'utf8')));
    const start = source.indexOf(`<div class="${block}__frame">`);
    const frame = source.slice(start, source.indexOf('</section>', start));
    // The unseen copy is the first thing in the frame, ahead of the picture.
    const copy = frame.match(new RegExp(`^<div class="${block}__frame">\\s*<HeroMeasure\\b([\\s\\S]*?)/>\\s*<picture>`, 'u'));
    expect(copy).not.toBeNull();
    expect(copy[1]).toContain(`block="${block}"`);
    // It says what the hero says, word for word.
    const said = (name) => {
      const [, text, expression] = copy[1].match(new RegExp(`\\b${name}=(?:"([^"]*)"|\\{(.*?)\\}(?=\\s))`, 'u'));
      return text ?? (expression.startsWith('`') ? expression.slice(1, -1).replaceAll('${', '{') : `{${expression}}`);
    };
    const words = frame.slice(copy[0].length);
    expect(words).toContain(`<h1 class="${block}__title">${said('title')}</h1>`);
    expect(words).toContain(`<p class="${block}__sub">${said('sub')}</p>`);
    expect(words).toContain(`<span>${said('primary')}</span>`);
    expect(words).toContain(`<p class="${block}__trust">${said('trust')}</p>`);
    const buttons = [...words.matchAll(new RegExp(`${block}__ghost"[^>]*><span>(.*?)</span></a>`, 'gu'))].map(([, label]) => label);
    if (path.endsWith('LocalizedHome.astro')) {
      expect(copy[1]).toContain('secondary={horoscopes.english ? `${c.hero.horoscope}${cue.suffix}` : c.hero.horoscope}');
      expect(buttons).toEqual(['{c.hero.horoscope}{cue.suffix}', '{c.hero.horoscope}']);
    } else expect(buttons).toEqual([said('secondary')]);
    // The rules wait for the credit after the words. Without it the last line would never be drawn.
    expect(css).toContain(`.${block}__frame:has(> .${block}__credit) > .${block}__measure { display: none; }`);
    expect(css).toContain(`.${block}__frame:not(:has(> .${block}__credit)) > .${block}__content > :not(:has(+ *))`);
    expect(words).toMatch(new RegExp(`<p class="${block}__trust">[^<]*</p>\\s*</div>\\s*<span class="${block}__credit"`, 'u'));
  });

  it('lays the hero out by the same rules in the first paint and in the page', async () => {
    const [critical, page] = await Promise.all(['src/home/home-first-paint.css', 'src/pages/index.astro']
      .map((file) => readFile(resolve(repositoryRoot, file), 'utf8')));
    const layout = (css, selector) => {
      const byMedia = {};
      postcss.parse(css).walkRules((rule) => {
        if (!rule.selectors.includes(selector)) return;
        const media = rule.parent.type === 'atrule' ? rule.parent.params : '';
        for (const node of rule.nodes) if (node.type === 'decl') (byMedia[media] ??= {})[node.prop] = node.value.replace(/\s+/gu, ' ');
      });
      return byMedia;
    };
    const canonical = page.match(/<style>([\s\S]*?)<\/style>/u)[1];
    for (const selector of ['.hero__frame', '.hero__content']) {
      expect(layout(critical, selector), selector).toEqual(layout(canonical, selector));
    }
    // The words fill their places from the top of the frame's one cell. The bottom edge is the frame's to hold.
    expect(layout(critical, '.hero__content')['']).toMatchObject({ 'grid-area': '1 / 1', 'align-self': 'start' });
    expect(layout(critical, '.hero__measure')['']).toMatchObject({ 'grid-area': '1 / 1', visibility: 'hidden' });
    expect(layout(critical, '.hero__frame')['']).toMatchObject({ display: 'grid', 'align-content': 'end' });
    expect(critical).not.toContain('justify-content: flex-end');
  });

  it('keeps the full hero above the first visit’s twelve signs (ZOD-470)', async () => {
    const [css, page] = await Promise.all([
      readFile(resolve(repositoryRoot, 'src/home/home-first-paint.css'), 'utf8'),
      readFile(resolve(repositoryRoot, 'src/pages/index.astro'), 'utf8'),
    ]);
    expect(css).toContain(':root[data-home-known] .first-reading');
    expect(css).not.toMatch(/data-home-known.*\.hero__(?:ctas|sub)/u);
    expect(css).toMatch(/\.hero__start\s*\{[^}]*font-family: 'Instrument Sans Hero'/su);
    // Every sign is a plain link to Today on that sign; the chart stays one tap away.
    expect(page).toContain('<a href={FIRST_VISIT_SIGN_HREF(s.slug)} style={`--sign:${s.hue}`}>');
    expect(page).not.toContain('No birth date needed.');
    const hero = page.indexOf('<section class="hero container">');
    const end = page.indexOf('</section>', hero);
    expect(hero).toBeGreaterThan(0);
    expect(end).toBeGreaterThan(hero);
    for (const item of ['hero__sub', 'hero__ctas', 'Get your free birth chart', 'See your horoscope', 'hero__trust', 'data-hero-motion-toggle']) {
      expect(page.slice(hero, end)).toContain(item);
    }
    expect(page.indexOf('<div class="hero__start" data-hero-start>')).toBeGreaterThan(end);
    // The discs wait for the poster, and a known visitor never fetches them.
    expect(page).toContain('<SignIcon sign={s.slug} size={28} webpOnly deferred />');
    const lift = [...page.matchAll(/<script is:inline>([\s\S]*?)<\/script>/gu)]
      .find(([, body]) => body.includes("document.querySelector('[data-hero-start]')"))[1];
    expect(lift).toContain("hasAttribute('data-home-known')) return;");
    expect(lift).toContain("poster.addEventListener('load', lift, { once: true });");
  });

  it.skipIf(!existsSync(resolve(repositoryRoot, 'dist/index.html')))(
    'builds the first visit with twelve links to Today and no birth details in them',
    async () => {
      const html = await readFile(resolve(repositoryRoot, 'dist/index.html'), 'utf8');
      // The sign choice is a section of its own after the hero, which keeps both buttons.
      const buttons = html.indexOf('class="hero__ctas"');
      const choice = html.indexOf('data-hero-start');
      expect(buttons).toBeGreaterThan(0);
      expect(choice).toBeGreaterThan(buttons);
      const start = html.slice(html.lastIndexOf('<section', choice), html.indexOf('</section>', choice));
      expect(start).toMatch(/^<section class="container first-reading"/u);
      const links = [...start.matchAll(/href="([^"]+)"/gu)].map(([, href]) => href);
      expect(links).toEqual([
        'aries', 'taurus', 'gemini', 'cancer', 'leo', 'virgo',
        'libra', 'scorpio', 'sagittarius', 'capricorn', 'aquarius', 'pisces',
      ].map((slug) => `/today/?sun=${slug}#signs`));
      // No disc is fetched with the page: each waits in data-src for the poster.
      expect(start).not.toMatch(/<img[^>]*\ssrc=/u);
      expect(start.match(/data-src="\/assets\/zodiac-icons\/128\/[a-z]+\.webp"/gu)).toHaveLength(12);
    },
  );

  it.each([
    ['/horoscopes/', '/horoscopes/leo/'],
    ['/compatibility/', '/compatibility/'],
    ['/today/', '/today/'],
  ])('respects the hero destination %s for a returning reader', async (href, expected) => {
    const page = await readFile(resolve(repositoryRoot, 'src/pages/index.astro'), 'utf8');
    const script = [...page.matchAll(/<script is:inline>([\s\S]*?)<\/script>/gu)]
      .find(([, body]) => body.includes("localStorage.getItem('zodiacs.my-sign.v1')"))[1];
    const hero = {
      getAttribute: () => href,
      setAttribute: (_name, value) => { href = value; },
    };
    const tile = { getAttribute: () => '/horoscopes/leo/', classList: new Set(), querySelector: () => null };
    runInNewContext(script, {
      window: new EventTarget(),
      localStorage: { getItem: () => 'leo' },
      document: { querySelectorAll: () => [tile], querySelector: () => hero },
    });
    expect(href).toBe(expected);
    expect(tile.classList.has('is-mine')).toBe(true);
  });

  it('marks a permitted Today choice and restores the original date and link after Forget', async () => {
    const page = await readFile(resolve(repositoryRoot, 'src/pages/index.astro'), 'utf8');
    const script = [...page.matchAll(/<script is:inline>([\s\S]*?)<\/script>/gu)]
      .find(([, body]) => body.includes("localStorage.getItem('zodiacs.my-sign.v1')"))[1];
    const window = new EventTarget();
    let allowed = false, choice = 'leo', href = '/horoscopes/';
    window.zodiacsProfileAccess = { canRead: () => allowed };
    const reads = [];
    const note = { textContent: 'Jul 23 to Aug 22' };
    const classes = new Set();
    const tile = {
      getAttribute: () => '/horoscopes/leo/', querySelector: () => note,
      classList: { add: name => classes.add(name), remove: name => classes.delete(name) },
    };
    const hero = { getAttribute: () => href, setAttribute: (_, value) => { href = value; } };
    runInNewContext(script, {
      window,
      localStorage: { getItem(key) { reads.push(key); return key === 'zodiacs:today-sun-sign:v1' ? choice : 'invalid'; } },
      document: { documentElement: { hasAttribute: () => true }, querySelectorAll: () => [tile], querySelector: () => hero },
    });
    expect(reads).toEqual(['zodiacs.my-sign.v1']);
    allowed = true;
    window.dispatchEvent(new Event('zodiacs:profile-access'));
    expect([href, note.textContent, classes.has('is-mine')]).toEqual(['/horoscopes/leo/', 'Your sign', true]);
    choice = null;
    window.dispatchEvent(new Event('storage'));
    expect([href, note.textContent, classes.has('is-mine')]).toEqual(['/horoscopes/', 'Jul 23 to Aug 22', false]);
  });

  it('keeps the deterministic sky receipt server-rendered without a hydration directive', async () => {
    const page = await readFile(resolve(repositoryRoot, 'src/pages/index.astro'), 'utf8');
    const ticker = page.match(/<SkyTicker\b[^>]*\/>/gu);

    expect(ticker).toEqual(['<SkyTicker />']);
    // Only a visible returning greeting needs the intent/load fallback.
    expect(page).toContain('<WelcomeBack client:home-returning />');
    // The sign picker under the hero is twelve plain links: no island.
    expect(page).not.toContain('<TodayBySign');
    expect(page).toMatch(/<a\s+href=\{`\/horoscopes\/\$\{s\.slug\}\/`\}/u);
  });

  it.skipIf(!existsSync(resolve(repositoryRoot, 'dist/index.html')))(
    'discovers the poster first and installs client copy after the hero',
    async () => {
      const html = await readFile(resolve(repositoryRoot, 'dist/index.html'), 'utf8');
      const posterHint = html.indexOf('href="/assets/hero/zodiacs-hero-poster-mobile-v6.avif"');
      const criticalBase = html.indexOf('data-zdx-critical=');
      const hero = html.indexOf('<section class="hero');
      const catalog = html.indexOf('globalThis.__ZDX_UI__');
      const firstIsland = html.indexOf('<astro-island');

      expect(posterHint).toBeGreaterThanOrEqual(0);
      expect(posterHint).toBeLessThan(criticalBase);
      expect(hero).toBeGreaterThan(criticalBase);
      expect(catalog).toBeGreaterThan(hero);
      expect(catalog).toBeLessThan(firstIsland);
      for (const { file } of fontContract) expect(html).toContain(`/assets/home/${file}`);
      // The two optional hero faces are preloaded after the poster hints, so
      // the first frame waits for them instead of re-laying the hero out.
      for (const face of optionalHeroFaces) {
        const hint = html.indexOf(`<link rel="preload" as="font" type="font/woff2" href="/assets/home/${face}" crossorigin>`);
        expect(hint).toBeGreaterThan(posterHint);
        expect(hint).toBeLessThan(criticalBase);
      }

      // The receipt remains available without JavaScript, and its static
      // dependency tree must not become a home hydration root again.
      expect(html).toContain('class="skyticker"');
      expect(html).toContain('class="skyticker__label"');
      expect(html.match(/class="skyticker__item(?: [^"]*)?"/gu)?.length).toBeGreaterThanOrEqual(3);
      expect(html).not.toMatch(/component-url="[^"]*\/SkyTicker\.[^"]*"/u);
    },
  );
});
