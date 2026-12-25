import { execFileSync } from 'node:child_process';
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { SIGN_ORDER } from './sign-data.mjs';
import {
  LABEL_ATTRIBUTES,
  MEDIA_ATTRIBUTES,
  SCHEMA,
  compare,
  contentDigest,
  distFile,
  fingerprint,
  pageContent,
  pageStylesheets,
  sitemapDates,
  stylesheetCopy,
  textDifference,
} from './sitemap-rendered-changes.mjs';

const root = resolve(import.meta.dirname, '..');
const script = join(root, 'scripts/sitemap-rendered-changes.mjs');
const frozenClock = join(root, 'scripts/frozen-clock.mjs');

function sitemap(entries) {
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
    ...entries.map(([path, lastmod]) => [
      '  <url>',
      `    <loc>https://zodiacs.org${path}</loc>`,
      `    <xhtml:link rel="alternate" hreflang="en" href="https://zodiacs.org${path}" />`,
      ...(lastmod ? [`    <lastmod>${lastmod}</lastmod>`] : []),
      '  </url>',
    ].join('\n')),
    '</urlset>',
    '',
  ].join('\n');
}

function page({ title = 'Compare', description = 'How the engine compares.', main = '<p>Ten guides.</p>', nav = 'Home', footer = '© 2026' } = {}) {
  return `<!doctype html><html><head><title>${title}</title><meta name="description" content="${description}"><link rel="stylesheet" href="/_astro/a1b2.css"></head>`
    + `<body><nav><a href="/">${nav}</a></nav><main>${main}<script>window.x = 1;</script></main><footer>${footer}</footer></body></html>`;
}

let dir;
beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'sitemap-rendered-'));
});
afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});

async function build(name, sitemapEntries, pages, { css = '.main { color: black; }' } = {}) {
  const dist = join(dir, name);
  await mkdir(join(dist, '_astro'), { recursive: true });
  await writeFile(join(dist, 'sitemap.xml'), sitemap(sitemapEntries));
  // The stylesheet page() links.
  await writeFile(join(dist, '_astro/a1b2.css'), css);
  for (const [path, html] of Object.entries(pages)) {
    const file = distFile(dist, path);
    await mkdir(dirname(file), { recursive: true });
    await writeFile(file, html);
  }
  return dist;
}

describe('a page’s content', () => {
  it('is its title, description and main region, without scripts, navigation or footer', () => {
    const content = pageContent(page({ main: '<h1>Compare</h1><p>Ten <a href="/developers/docs/">guides</a> &amp; <img src="/x.png" alt="A wheel"> more.</p>' }));
    expect(content).toEqual({
      title: 'Compare',
      description: 'How the engine compares.',
      text: 'Compare Ten guides & more.',
      links: ['/developers/docs/'],
      images: ['A wheel'],
      media: ['src: /x.png'],
      labels: [],
      drawings: [],
      generated: [],
    });
  });

  it('ignores the navigation, the footer and the stylesheet links of the head', () => {
    const before = contentDigest(Buffer.from(page()), '/developers/compare/');
    expect(contentDigest(Buffer.from(page({ nav: 'Start', footer: '© 2027' })), '/developers/compare/')).toBe(before);
    expect(contentDigest(Buffer.from(page().replace('a1b2.css', 'c3d4.css')), '/developers/compare/')).toBe(before);
  });

  it('changes with the text, a link target, an image description, the title or the description', () => {
    const before = contentDigest(Buffer.from(page()), '/p/');
    for (const changed of [
      page({ main: '<p>Eleven guides.</p>' }),
      page({ main: '<p>Ten <a href="/new/">guides</a>.</p>' }),
      page({ main: '<p>Ten guides.</p><img alt="A chart">' }),
      page({ title: 'Compare engines' }),
      page({ description: 'How the engine compares with Swiss.' }),
    ]) {
      expect(contentDigest(Buffer.from(changed), '/p/')).not.toBe(before);
    }
  });

  it('changes with copy held in attributes: a placeholder, an accessible name, a tooltip or a shown input value', () => {
    const form = (attrs) => page({ main: `<p>Ten guides.</p><form><input type="search" ${attrs}><button ${attrs}></button></form>` });
    const before = contentDigest(Buffer.from(form('placeholder="Search people" aria-label="Search"')), '/p/');
    for (const changed of [
      form('placeholder="Search everyone" aria-label="Search"'),
      form('placeholder="Search people" aria-label="Find"'),
      form('placeholder="Search people" aria-label="Search" title="Search the directory"'),
      page({ main: '<p>Ten guides.</p><input type="submit" value="Read the group">' }),
    ]) {
      expect(contentDigest(Buffer.from(changed), '/p/')).not.toBe(before);
    }
    expect(pageContent('<main><input type="search" placeholder="Search &amp; find"></main>').labels).toEqual(['placeholder: Search & find']);
    // A value no reader sees is not copy.
    const hidden = (value) => contentDigest(Buffer.from(page({ main: `<p>Ten guides.</p><input type="hidden" value="${value}">` })), '/p/');
    expect(hidden('a')).toBe(hidden('b'));
    const explained = textDifference(form('placeholder="Search people" aria-label="Search"'), form('placeholder="Search everyone" aria-label="Search"'));
    expect(explained).toEqual({ removed: ['placeholder: Search people', 'placeholder: Search people'], added: ['placeholder: Search everyone', 'placeholder: Search everyone'] });
  });

  it('includes the words its stylesheets add, and the data-label they show', async () => {
    expect(stylesheetCopy('.a::after { content: "Show"; } .b::before{content:\'Hide\'} .c::after { content: "\\2192"; } .d::before { content: attr(data-label) ": "; } .e { align-content: center; background: url("a.png"); }'))
      .toEqual([{ text: '"Show"', selector: '.a::after', selectors: [['a']] }, { text: "'Hide'", selector: '.b::before', selectors: [['b']] }]);
    expect(stylesheetCopy('/* a { } */ @media (min-width: 40em) { .x > summary::after, li:not(.y)[data-z="a.b"]::before { content: "Open" " now"; } } .q::after { content: "a } b"; }'))
      .toEqual([
        { text: '"Open" " now"', selector: '@media (min-width: 40em) .x > summary::after, li:not(.y)[data-z="a.b"]::before', selectors: [['x'], []] },
        { text: '"a } b"', selector: '.q::after', selectors: [['q']] },
      ]);
    expect(pageStylesheets('<head><link rel="preload stylesheet" href="/_astro/a.css"><link rel="icon" href="/i.png"><style>.x::after{content:"Go"}</style></head>'))
      .toEqual({ hrefs: ['/_astro/a.css'], inline: ['.x::after{content:"Go"}'] });
    // The word reaches a page whose content carries the rule's class, and only that page.
    const pages = { '/events/': page({ main: '<details class="toggle"><summary>Earlier</summary></details>' }), '/eclipses/': page() };
    const dates = [['/events/', '2026-10-01'], ['/eclipses/', '2026-10-01']];
    const base = await build('css-base', dates, pages, { css: '.toggle > summary::after { content: "Show"; }' });
    const head = await build('css-head', dates, pages, { css: '.toggle > summary::after { content: "Open"; }' });
    const result = compare(await fingerprint(base), await fingerprint(head), { today: '2026-10-15' });
    expect(result.undated).toEqual([{ path: '/events/', lastmod: '2026-10-01' }]);
    const html = page();
    expect(textDifference(html, html, 3, { beforeGenerated: ['Show'], afterGenerated: ['Open'] }))
      .toEqual({ removed: ['stylesheet: Show'], added: ['stylesheet: Open'] });
    // Words moved between two states of one element are a change too: each word keeps its selector.
    const states = (closed, open) => `.toggle > summary::after { content: "${closed}"; } .toggle[open] > summary::after { content: "${open}"; }`;
    const swapBase = await build('swap-base', dates, pages, { css: states('Show', 'Hide') });
    const swapHead = await build('swap-head', dates, pages, { css: states('Hide', 'Show') });
    expect(compare(await fingerprint(swapBase), await fingerprint(swapHead), { today: '2026-10-15' }).undated)
      .toEqual([{ path: '/events/', lastmod: '2026-10-01' }]);
    // So are a word moved into a media query, and the parts of one declaration reordered.
    const narrow = await build('narrow-head', dates, pages, { css: `@media (max-width: 640px) { ${states('Show', 'Hide')} }` });
    const reordered = await build('reordered-head', dates, pages, { css: '.toggle > summary::after { content: " more" "Show"; }' });
    const ordered = await build('ordered-base', dates, pages, { css: '.toggle > summary::after { content: "Show" " more"; }' });
    expect(compare(await fingerprint(swapBase), await fingerprint(narrow), { today: '2026-10-15' }).undated.map(({ path }) => path)).toEqual(['/events/']);
    expect(compare(await fingerprint(ordered), await fingerprint(reordered), { today: '2026-10-15' }).undated.map(({ path }) => path)).toEqual(['/events/']);
    const label = (text) => contentDigest(Buffer.from(page({ main: `<table><tr><td data-label="${text}">1</td></tr></table>` })), '/p/');
    expect(label('Date')).not.toBe(label('Day'));
  });

  it('reads nested rules, selector lists, escaped classes, imported stylesheets and the classes around the content', async () => {
    // Each pair changes one word, or where it sits, and the previous reader found no change in any of them.
    const dates = [['/events/', '2026-10-01'], ['/eclipses/', '2026-10-01']];
    const pages = { '/events/': page({ main: '<details class="toggle sm:wide"><summary>Earlier</summary></details>' }), '/eclipses/': page() };
    const changed = async (name, before, after, { html = pages, files = {} } = {}) => {
      const [base, head] = [await build(`${name}-base`, dates, html, { css: before }), await build(`${name}-head`, dates, html, { css: after })];
      for (const [file, texts] of Object.entries(files)) {
        for (const [dist, text] of [[base, texts[0]], [head, texts[1]]]) {
          await mkdir(dirname(join(dist, file)), { recursive: true });
          await writeFile(join(dist, file), text);
        }
      }
      return compare(await fingerprint(base), await fingerprint(head), { today: '2026-10-15' }).undated.map(({ path }) => path);
    };
    // A nested rule: the declarations before it stay its parent's, and a word moved between two parents is a change.
    expect(await changed('nested', '.toggle { content: "Show"; &:hover { color: red; } }', '.toggle { content: "Open"; &:hover { color: red; } }'))
      .toEqual(['/events/']);
    const parents = (toggle, other) => `.toggle { & > summary::after { content: "${toggle}"; } } .other { & > summary::after { content: "${other}"; } }`;
    expect(await changed('parents', parents('Show', 'Hide'), parents('Hide', 'Show'))).toEqual(['/events/']);
    // A selector list splits at its own commas only, and :not(.a, .b) leaves the rule on a page with neither class.
    const not = (word) => `.toggle:not(.a, .b) > summary::after { content: "${word}"; }`;
    expect(await changed('not', not('Show'), not('Open'))).toEqual(['/events/']);
    // An escaped class name.
    const escaped = (word) => `.sm\\:wide > summary::after { content: "${word}"; }`;
    expect(await changed('escaped', escaped('Show'), escaped('Open'))).toEqual(['/events/']);
    // A class on an element the content sits in, such as <body>.
    const inBody = { ...pages, '/events/': pages['/events/'].replace('<body>', '<body class="events-page">') };
    const body = (word) => `.events-page .toggle > summary::after { content: "${word}"; }`;
    expect(await changed('body', body('Show'), body('Open'), { html: inBody })).toEqual(['/events/']);
    // A stylesheet another imports (relative to the importing one), and the condition it is imported under.
    const extra = (word) => `.toggle > summary::after { content: "${word}"; }`;
    expect(await changed('import', '@import url("/assets/extra.css");', '@import url("/assets/extra.css");', { files: { 'assets/extra.css': [extra('Show'), extra('Open')] } }))
      .toEqual(['/events/']);
    expect(await changed('condition', '@import "../assets/extra.css";', '@import "../assets/extra.css" (max-width: 640px);', { files: { 'assets/extra.css': [extra('Show'), extra('Show')] } }))
      .toEqual(['/events/']);
    expect(stylesheetCopy('@charset "utf-8"; .a, :is(.b, .c) > .d::after { content: "Go"; }'))
      .toEqual([{ text: '"Go"', selector: '.a, :is(.b, .c) > .d::after', selectors: [['a'], ['d']] }]);
  });

  it('changes when an inline SVG is redrawn under the same title, and not when only its names or hooks change', () => {
    const wheel = ({ r = '7', d = 'M 100 20 A 80 80 0 0 1 180 100', node = 'aw-node', id = 'aw120-t', extra = '' } = {}) => page({ main:
      `<figure class="aspect-wheel"><svg viewBox="0 0 200 200" width="200" role="img" aria-labelledby="${id}"><title id="${id}">Two bodies 120 degrees apart.</title>`
      + `<circle class="aw-ring" cx="100" cy="100" r="80" /><path class="aw-arc" d="${d}" />`
      + `<circle class="${node}" cx="100" cy="20" r="${r}" data-node="a" />${extra}</svg></figure><p>A trine.</p>` });
    const digest = (html) => contentDigest(Buffer.from(html), '/learn/aspects/trine/');
    const base = digest(wheel());
    // The drawing: a radius, a path, an added element.
    expect(digest(wheel({ r: '9' }))).not.toBe(base);
    expect(digest(wheel({ d: 'M 100 20 A 80 80 0 0 1 169 140' }))).not.toBe(base);
    expect(digest(wheel({ extra: '<line x1="100" y1="100" x2="180" y2="100" />' }))).not.toBe(base);
    // Names and hooks: a class, an id, a data- or aria- attribute.
    expect(digest(wheel({ node: 'aw-node aw-node--a', id: 'aw121-t' }))).toBe(base);
    expect(digest(wheel().replace('data-node="a"', 'data-node="b"'))).toBe(base);
    expect(pageContent(wheel()).drawings).toEqual([
      'drawing 1: svg viewbox="0 0 200 200" width="200"',
      'drawing 1: title',
      'drawing 1: circle cx="100" cy="100" r="80"',
      'drawing 1: path d="M 100 20 A 80 80 0 0 1 180 100"',
      'drawing 1: circle cx="100" cy="20" r="7"',
    ]);
    expect(textDifference(wheel(), wheel({ r: '9' }))).toEqual({
      removed: ['drawing 1: circle cx="100" cy="20" r="7"'],
      added: ['drawing 1: circle cx="100" cy="20" r="9"'],
    });
    // Outside an SVG, markup draws nothing; a second SVG is numbered on, and one nested in it belongs to it.
    expect(pageContent(page({ main: '<p class="a"><span>x</span></p>' })).drawings).toEqual([]);
    expect(pageContent(page({ main: '<svg><svg x="1"><rect width="2"/></svg></svg><svg viewBox="0 0 1 1"/>' })).drawings).toEqual([
      'drawing 1: svg', 'drawing 1: svg x="1"', 'drawing 1: rect width="2"', 'drawing 2: svg viewbox="0 0 1 1"',
    ]);
  });

  it('changes when a picture is swapped under the same description, lazy-loaded ones included', () => {
    const picture = (src) => contentDigest(Buffer.from(page({ main: `<p>Ten guides.</p><img src="${src}" alt="Aries">` })), '/p/');
    expect(picture('/assets/zodiac-icons/128/aries.webp')).not.toBe(picture('/assets/zodiac-icons/128/taurus.webp'));
    const video = (poster) => contentDigest(Buffer.from(page({ main: `<video src="/a.mp4" poster="${poster}"></video>` })), '/p/');
    expect(video('/a.jpg')).not.toBe(video('/b.jpg'));
    const lazy = (src) => contentDigest(Buffer.from(page({ main: `<video muted playsinline><source data-src="${src}" type="video/mp4"></video>` })), '/p/');
    expect(lazy('/assets/hero/a.mp4')).not.toBe(lazy('/assets/hero/b.mp4'));
  });

  it('reads every attribute the site names a media file in', async () => {
    const used = new Set();
    const walk = async (directory) => {
      for (const entry of await readdir(directory, { withFileTypes: true })) {
        const path = join(directory, entry.name);
        if (entry.isDirectory()) await walk(path);
        else if (/\.(?:astro|tsx|jsx|ts)$/u.test(entry.name) && !/\.test\./u.test(entry.name)) {
          for (const [, name] of (await readFile(path, 'utf8')).matchAll(/\s(data-[a-z-]*(?:src|srcset|poster))\s*=/gu)) used.add(name);
        }
      }
    };
    await walk(join(root, 'src'));
    expect([...used]).toContain('data-src');
    for (const name of used) expect(MEDIA_ATTRIBUTES).toContain(name);
  });

  it('reads every attribute the site\'s stylesheets show with attr()', async () => {
    const shown = new Set();
    const walk = async (directory) => {
      for (const entry of await readdir(directory, { withFileTypes: true })) {
        const path = join(directory, entry.name);
        if (entry.isDirectory()) await walk(path);
        else if (/\.(?:css|astro)$/u.test(entry.name)) {
          for (const [, name] of (await readFile(path, 'utf8')).matchAll(/content\s*:[^;}]*?attr\(\s*([a-z-]+)/giu)) shown.add(name);
        }
      }
    };
    await walk(join(root, 'src'));
    expect([...shown]).toContain('data-label');
    for (const name of shown) expect(LABEL_ATTRIBUTES).toContain(name);
  });

  it('falls back to the body without a main region, and counts other files by their bytes', () => {
    expect(pageContent('<html><body><p>Only a body</p></body></html>').text).toBe('Only a body');
    expect(contentDigest(Buffer.from('a'), '/feed.xml')).not.toBe(contentDigest(Buffer.from('b'), '/feed.xml'));
  });
});

describe('the sitemap', () => {
  it('maps each path to its lastmod, and refuses foreign or duplicate locations', () => {
    expect([...sitemapDates(sitemap([['/', '2026-10-14'], ['/a/', null]]))]).toEqual([['/', '2026-10-14'], ['/a/', null]]);
    expect(() => sitemapDates(sitemap([['/a/', '2026-10-14'], ['/a/', '2026-10-14']]))).toThrow(/twice/);
    expect(() => sitemapDates('<urlset><url><loc>https://example.com/</loc></url></urlset>')).toThrow(/not on/);
    expect(() => sitemapDates('<html></html>')).toThrow(/no <urlset>/);
  });
});

describe('comparing two builds', () => {
  it('fails a page whose content changed while its date did not, as #740 left /developers/compare/', async () => {
    const base = await build('base', [['/developers/compare/', '2026-10-11'], ['/developers/mcp/', '2026-10-12'], ['/privacy/', '2026-10-09'], ['/old/', '2026-01-01']], {
      '/developers/compare/': page(),
      '/developers/mcp/': page({ main: '<p>Three tools.</p>' }),
      '/privacy/': page({ main: '<p>Logs.</p>' }),
      '/old/': page(),
    });
    const head = await build('head', [['/developers/compare/', '2026-10-11'], ['/developers/mcp/', '2026-10-14'], ['/privacy/', '2026-10-14'], ['/new/', '2026-10-14']], {
      '/developers/compare/': page({ main: '<p>Ten guides, and how each compares.</p>' }),
      '/developers/mcp/': page({ main: '<p>Five tools.</p>' }),
      '/privacy/': page({ main: '<p>Logs.</p>' }),
      '/new/': page(),
    });
    const result = compare(await fingerprint(base), await fingerprint(head));
    expect(result).toMatchObject({
      compared: 3,
      unchanged: 0,
      changedAndRedated: ['/developers/mcp/'],
      redatedOnly: ['/privacy/'],
      added: ['/new/'],
      removed: ['/old/'],
      undated: [{ path: '/developers/compare/', lastmod: '2026-10-11' }],
    });
    expect(textDifference(await readFile(distFile(base, '/developers/compare/'), 'utf8'), await readFile(distFile(head, '/developers/compare/'), 'utf8')))
      .toEqual({ removed: ['Ten guides.'], added: ['Ten guides, and how each compares.'] });
  });

  it('passes a changed page already dated the day of the builds, as a daily page is', async () => {
    const base = await build('day-base', [['/pt/today/', '2026-10-13'], ['/pt/eclipses/', '2026-07-10']], {
      '/pt/today/': page({ main: '<p>1 de outubro</p>' }),
      '/pt/eclipses/': page({ main: '<p>1 de maio</p>' }),
    });
    const head = await build('day-head', [['/pt/today/', '2026-10-13'], ['/pt/eclipses/', '2026-07-10']], {
      '/pt/today/': page({ main: '<p>1º de outubro</p>' }),
      '/pt/eclipses/': page({ main: '<p>1º de maio</p>' }),
    });
    const [a, b] = [await fingerprint(base), await fingerprint(head)];
    expect(compare(a, b, { today: '2026-10-13' })).toMatchObject({
      changedOnItsDate: ['/pt/today/'],
      undated: [{ path: '/pt/eclipses/', lastmod: '2026-07-10' }],
    });
    expect(compare(a, b).undated.map(({ path }) => path)).toEqual(['/pt/eclipses/', '/pt/today/']);
    expect(() => compare(a, b, { today: 'today' })).toThrow(/Not a date/);
  });

  it('fails a page dated after the day of the builds, changed or not, and exempts only that day itself', async () => {
    const dates = [['/a/', '2026-10-16'], ['/b/', '2026-10-16'], ['/c/', '2026-10-15'], ['/d/', '2026-10-14']];
    const base = await build('future-base', dates, { '/a/': page(), '/b/': page(), '/c/': page(), '/d/': page() });
    const head = await build('future-head', [...dates, ['/e/', '2026-11-01']], {
      '/a/': page({ main: '<p>Changed.</p>' }), '/b/': page(), '/c/': page({ main: '<p>Changed.</p>' }), '/d/': page(), '/e/': page(),
    });
    const result = compare(await fingerprint(base), await fingerprint(head), { today: '2026-10-15' });
    expect(result.future).toEqual([
      { path: '/a/', lastmod: '2026-10-16' }, { path: '/b/', lastmod: '2026-10-16' }, { path: '/e/', lastmod: '2026-11-01' },
    ]);
    // A future date is not the day of the builds: the changed page is undated too.
    expect(result.changedOnItsDate).toEqual(['/c/']);
    expect(result.undated).toEqual([{ path: '/a/', lastmod: '2026-10-16' }]);
    for (const [name, dist] of [['future-base', base], ['future-head', head]]) {
      execFileSync(process.execPath, [script, 'fingerprint', dist, join(dir, `${name}.json`)]);
    }
    let failure;
    try {
      execFileSync(process.execPath, [script, 'compare', join(dir, 'future-base.json'), join(dir, 'future-head.json'), '--today', '2026-10-15'], { encoding: 'utf8' });
    } catch (error) {
      failure = error;
    }
    expect(failure?.status).toBe(1);
    expect(failure.stdout).toContain('3 page(s) dated after the day the builds were made for.');
    expect(failure.stdout).toContain('- /e/ (dated 2026-11-01)');
  });

  it('passes two builds of the same pages, and refuses a file that is not a fingerprint', async () => {
    const pages = { '/': page(), '/a/': page({ main: '<p>A</p>' }) };
    const a = await fingerprint(await build('a', [['/', '2026-10-14'], ['/a/', '2026-10-01']], pages));
    const b = await fingerprint(await build('b', [['/', '2026-10-14'], ['/a/', '2026-10-01']], pages));
    expect(a.schema).toBe(SCHEMA);
    expect(compare(a, b)).toMatchObject({ compared: 2, unchanged: 2, undated: [] });
    expect(() => compare({ urls: {} }, b)).toThrow(/fingerprint/);
  });

  it('exits 1 from the command line with the page and its date, and 0 when every change is re-dated', async () => {
    const base = await build('cli-base', [['/developers/compute/', '2026-10-12']], { '/developers/compute/': page() });
    const head = await build('cli-head', [['/developers/compute/', '2026-10-12']], { '/developers/compute/': page({ main: '<p>atlasPlace rules.</p>' }) });
    const redated = await build('cli-redated', [['/developers/compute/', '2026-10-14']], { '/developers/compute/': page({ main: '<p>atlasPlace rules.</p>' }) });
    for (const [name, dist] of [['base', base], ['head', head], ['redated', redated]]) {
      execFileSync(process.execPath, [script, 'fingerprint', dist, join(dir, `${name}.json`)]);
    }
    let failure;
    try {
      execFileSync(process.execPath, [script, 'compare', join(dir, 'base.json'), join(dir, 'head.json'), '--explain', base, head], { encoding: 'utf8' });
    } catch (error) {
      failure = error;
    }
    expect(failure?.status).toBe(1);
    expect(failure.stdout).toContain('- /developers/compute/ (still 2026-10-12)');
    expect(failure.stdout).toContain('+ atlasPlace rules.');
    const ok = execFileSync(process.execPath, [script, 'compare', join(dir, 'base.json'), join(dir, 'redated.json')], { encoding: 'utf8' });
    expect(ok).toContain('Every page whose content changed has a new sitemap date.');
  });
});

describe('the pinned clock', () => {
  const read = 'console.log(JSON.stringify([Date.now(), new Date().toISOString(), Date(), new Date(0).toISOString(), new Date() instanceof Date, Date.UTC(2026, 0, 1), typeof performance.now()]))';
  const run = (env) => JSON.parse(execFileSync(process.execPath, ['--import', frozenClock, '-e', read], {
    encoding: 'utf8',
    env: { ...process.env, ...env },
    stdio: ['ignore', 'pipe', 'pipe'],
  }));

  it('reads one instant for now, and leaves dates built from a value alone', () => {
    const [now, iso, string, epoch, isDate, utc, monotonic] = run({ ZODIACS_FROZEN_CLOCK: '2026-10-14T12:00:00Z' });
    expect(now).toBe(Date.parse('2026-10-14T12:00:00Z'));
    expect(iso).toBe('2026-10-14T12:00:00.000Z');
    expect(new Date(string).getTime()).toBe(now);
    expect(epoch).toBe('1970-01-01T00:00:00.000Z');
    expect(isDate).toBe(true);
    expect(utc).toBe(Date.UTC(2026, 0, 1));
    expect(monotonic).toBe('number');
  });

  it('changes nothing without ZODIACS_FROZEN_CLOCK, and refuses a value that is not a date', () => {
    const before = Date.now();
    const [now] = run({ ZODIACS_FROZEN_CLOCK: '' });
    expect(now).toBeGreaterThanOrEqual(before);
    expect(() => run({ ZODIACS_FROZEN_CLOCK: 'noon' })).toThrow(/not a date/);
  });
});

describe('the workflow', () => {
  // A job's `env:` block as a map: the lines indented under it, comments aside.
  async function jobEnv(workflow, job) {
    const lines = (await readFile(join(root, '.github/workflows', workflow), 'utf8')).split('\n');
    const start = lines.indexOf(`  ${job}:`);
    if (start < 0) throw new Error(`${workflow} has no job ${job}`);
    const end = lines.findIndex((line, index) => index > start && /^ {2}\S/.test(line));
    const envAt = lines.findIndex((line, index) => index > start && (end < 0 || index < end) && line === '    env:');
    if (envAt < 0) throw new Error(`${workflow}'s ${job} job has no env block`);
    const env = {};
    for (const line of lines.slice(envAt + 1)) {
      if (/^\s*(#|$)/.test(line)) continue;
      const match = /^ {6}([A-Z0-9_]+): (.*)$/.exec(line);
      if (!match) break;
      env[match[1]] = match[2].replace(/^"(.*)"$/, '$1');
    }
    return env;
  }

  it('builds with exactly the environment of site-check.yml\'s production build', async () => {
    const production = await jobEnv('site-check.yml', 'production-flags-build');
    expect(production).toHaveProperty('DAILY_EMAIL_ENABLED', '1');
    expect(Object.keys(production).length).toBeGreaterThan(20);
    expect(await jobEnv('sitemap-dates.yml', 'sitemap-dates')).toEqual(production);
  });
});

describe('a pull request that rolls the daily edition', () => {
  // The plan step's script and its daily-package pattern, as the workflow runs them.
  async function planStep() {
    const lines = (await readFile(join(root, '.github/workflows/sitemap-dates.yml'), 'utf8')).split('\n');
    const at = lines.indexOf('        id: plan');
    const value = (name) => lines.slice(at).find((line) => line.startsWith(`          ${name}: `))
      .replace(`          ${name}: `, '').replace(/^'(.*)'$/, '$1');
    const runAt = lines.findIndex((line, index) => index > at && line === '        run: |');
    const end = lines.findIndex((line, index) => index > runAt && /^ {6}- name: /.test(line));
    const script = lines.slice(runAt + 1, end).map((line) => line.replace(/^ {10}/, '')).join('\n');
    return { script, pattern: value('DAILY_PACKAGE'), addedOnly: value('DAILY_ADDED_ONLY') };
  }

  it('names every file the daily publication commits as its package', async () => {
    const { pattern, addedOnly } = await planStep();
    const daily = await readFile(join(root, '.github/workflows/daily-horoscopes.yml'), 'utf8');
    // The paths quoted from FILES=( to the commit that adds them.
    const section = daily.slice(daily.indexOf('FILES=('), daily.indexOf('git add "${FILES[@]}"'));
    const listed = [...section.matchAll(/"((?:src|public)\/[^"]+)"/gu)].map((match) => match[1]);
    expect(listed).toEqual(expect.arrayContaining(['src/data/daily.json', 'src/data/horoscope-window.json', 'public/registry']));
    const regex = new RegExp(pattern);
    // A directory in the list stands for the files its generators write there: the twelve sign pages
    // (scripts/build-sign-pages.mjs) and the research index and items (scripts/build-registry-research.mjs).
    const written = {
      'public/registry': SIGN_ORDER.map((sign) => `public/registry/${sign}/index.html`),
      'public/assets/data/registry-research': ['public/assets/data/registry-research/index.json', 'public/assets/data/registry-research/items/zrx-market-check-2026-10-16.json'],
    };
    for (const path of listed) {
      const files = /\.[a-z0-9]+$/.test(path) ? [path] : written[path];
      expect(files, path).toBeDefined();
      for (const file of files) expect(regex.test(file), file).toBe(true);
    }
    for (const path of [
      'src/pages/sitemap.xml.ts', 'src/data/sky.json', 'src/robots.txt', 'src/pages/robots.txt.ts', 'src/data/daily.json.bak',
      // What else lives in those directories, which the daily publication does not write (Codex's thirteenth finding on #752).
      'public/registry/index.html', 'public/registry/technical/index.html', 'public/registry/registry-meta.json',
      'public/registry/zodiacs.registry.json', 'public/registry/aries/other.html', 'public/registry/aries/index.html.bak',
      'public/assets/data/registry-research/other.json', 'public/assets/data/registry-research/items/nested/item.json',
    ]) {
      expect(regex.test(path), path).toBe(false);
    }
    // In the repository, the package holds the twelve sign pages and nothing else of public/registry/.
    const registry = (await readdir(join(root, 'public/registry'), { recursive: true })).map((file) => `public/registry/${file}`);
    expect(registry.filter((file) => regex.test(file)).sort()).toEqual(written['public/registry'].slice().sort());
    // The research generator never rewrites an item, so the package holds an item only as a new file.
    expect(await readFile(join(root, 'scripts/build-registry-research.mjs'), 'utf8')).toContain('Refusing to rewrite immutable Registry Research item');
    expect(new RegExp(addedOnly).test('public/assets/data/registry-research/items/zrx-market-check-2026-10-16.json')).toBe(true);
    expect(new RegExp(addedOnly).test('public/assets/data/registry-research/index.json')).toBe(false);
  });

  // Runs a build step's own script with stand-ins for its programs, and returns what `npm run build` was given.
  async function buildStep(name, env) {
    const lines = (await readFile(join(root, '.github/workflows/sitemap-dates.yml'), 'utf8')).split('\n');
    const at = lines.indexOf(`      - name: ${name}`);
    const runAt = lines.findIndex((line, index) => index > at && line === '        run: |');
    const end = lines.findIndex((line, index) => index > runAt && /^ {6}(?:- name: |# )/.test(line));
    const script = lines.slice(runAt + 1, end).map((line) => line.replace(/^ {10}/, '')).join('\n');
    const dir = await mkdtemp(join(tmpdir(), 'sitemap-build-'));
    try {
      await mkdir(join(dir, 'bin'));
      await mkdir(join(dir, 'scripts'));
      await writeFile(join(dir, 'scripts/check-dist.mjs'), '// /_vercel/insights/script.js\n');
      const seen = '[ "$1 $2" = "run build" ] || exit 0; { wc -c < scripts/check-dist.mjs; echo "$PUBLIC_VERCEL_WEB_ANALYTICS"; } > seen.txt';
      for (const [program, body] of Object.entries({ git: 'exit 0', node: 'exit 0', mv: 'exit 0', npm: seen })) {
        await writeFile(join(dir, 'bin', program), `#!/bin/sh\n${body}\n`, { mode: 0o755 });
      }
      execFileSync('bash', ['-e', '-c', script], {
        cwd: dir, stdio: 'pipe',
        env: { ...process.env, PATH: `${join(dir, 'bin')}:${process.env.PATH}`, COMMIT: 'c', TOOLS: dir, PUBLIC_VERCEL_WEB_ANALYTICS: '1', ...env },
      });
      const [bytes, analytics] = (await readFile(join(dir, 'seen.txt'), 'utf8')).trim().split('\n').map((line) => line.trim());
      return { checked: Number(bytes) > 0, analytics };
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  }

  it('spares only the edition a recovery repairs from check-dist, never the head or an ordinary base', async () => {
    const base = 'Build the base under the same clock';
    const head = 'Build the head under the pinned clock';
    expect(await buildStep(base, { RECOVERY: 'true' })).toEqual({ checked: false, analytics: '1' });
    expect(await buildStep(base, { RECOVERY: '' })).toEqual({ checked: true, analytics: '1' });
    expect(await buildStep(head, { RECOVERY: 'true' })).toEqual({ checked: true, analytics: '1' });
  });

  describe('the plan step', () => {
    let repo;
    beforeEach(async () => {
      repo = await mkdtemp(join(tmpdir(), 'sitemap-plan-'));
      execFileSync('git', ['init', '-q'], { cwd: repo });
      await writeFile(join(repo, '.git/info/exclude'), '/output.txt\n/summary.txt\n/temp/\n');
      await mkdir(join(repo, 'scripts'), { recursive: true });
      for (const file of ['sitemap-daily-allowance.mjs', 'phase1-scope-guard.mjs']) {
        await writeFile(join(repo, 'scripts', file), await readFile(join(root, 'scripts', file)));
      }
    });
    afterEach(async () => { await rm(repo, { recursive: true, force: true }); });

    const git = (...args) => execFileSync('git', args, { cwd: repo, encoding: 'utf8' }).trim();
    async function commit(files) {
      for (const [path, content] of Object.entries(files)) {
        await mkdir(dirname(join(repo, path)), { recursive: true });
        await writeFile(join(repo, path), content);
      }
      git('add', '-A');
      git('-c', 'user.name=t', '-c', 'user.email=t@invalid', 'commit', '-qm', 'c');
      return git('rev-parse', 'HEAD');
    }
    async function plan(base, head, event = 'workflow_dispatch') {
      const { script, pattern, addedOnly } = await planStep();
      const output = join(repo, 'output.txt');
      await writeFile(output, '');
      let status = 0;
      let stdout = '';
      try {
        stdout = execFileSync('bash', ['-e', '-c', script], {
          cwd: repo,
          encoding: 'utf8',
          stdio: ['ignore', 'pipe', 'pipe'],
          env: {
            ...process.env, EVENT: event, BASE_INPUT: base, HEAD_INPUT: head, DAILY_PACKAGE: pattern, DAILY_ADDED_ONLY: addedOnly,
            GITHUB_OUTPUT: output, GITHUB_STEP_SUMMARY: join(repo, 'summary.txt'), RUNNER_TEMP: join(repo, 'temp'),
          },
        });
      } catch (error) {
        status = error.status;
        stdout = error.stdout;
      }
      const outputs = Object.fromEntries((await readFile(output, 'utf8')).split('\n').filter(Boolean).map((line) => line.split('=')));
      return { status, stdout, outputs };
    }
    const edition = (date) => JSON.stringify({ date });

    it('compares two commits of one edition', async () => {
      const base = await commit({ 'src/data/daily.json': edition('2026-10-15'), 'scripts/sitemap-rendered-changes.mjs': '', 'scripts/frozen-clock.mjs': '' });
      const head = await commit({ 'src/pages/a.astro': 'a' });
      const { status, outputs } = await plan(base, head);
      expect(status).toBe(0);
      expect(outputs).toMatchObject({ compare: 'true', edition: '2026-10-15', clock: '2026-10-15T12:00:00Z' });
      expect(outputs).not.toHaveProperty('recovery');
    });

    it('passes a head that only rolls the edition, with nothing to compare', async () => {
      const base = await commit({ 'src/data/daily.json': edition('2026-10-14'), 'scripts/sitemap-rendered-changes.mjs': '', 'scripts/frozen-clock.mjs': '' });
      const head = await commit({
        'src/data/daily.json': edition('2026-10-15'),
        'src/data/daily-publication.json': '{}',
        'public/registry/aries/index.html': '<p>',
        'public/assets/data/registry-research/items/brief.json': '{}',
      });
      const { status, stdout, outputs } = await plan(base, head);
      expect(status).toBe(0);
      expect(outputs).toEqual({ compare: 'false' });
      expect(stdout).toContain('rolls the daily edition to 2026-10-15 and changes nothing else');
    });

    it('fails a head that rolls the edition and changes a file of those directories the publication does not write', async () => {
      const base = await commit({
        'src/data/daily.json': edition('2026-10-14'), 'scripts/sitemap-rendered-changes.mjs': '', 'scripts/frozen-clock.mjs': '',
        'public/registry/aries/index.html': '<p>', 'public/registry/technical/index.html': '<p>',
        'public/assets/data/registry-research/items/brief.json': '{}',
      });
      const roll = { 'src/data/daily.json': edition('2026-10-15'), 'public/registry/aries/index.html': '<p>2' };
      // A Registry page beside the sign pages.
      let head = await commit({ ...roll, 'public/registry/technical/index.html': '<p>2' });
      let result = await plan(base, head);
      expect(result.status).toBe(1);
      expect(result.stdout).toContain('changes 1 other file(s)');
      // A research item the publication wrote before, rewritten.
      git('reset', '-q', '--hard', base);
      git('clean', '-fdq');
      head = await commit({ ...roll, 'public/assets/data/registry-research/items/brief.json': '{"x":1}' });
      result = await plan(base, head);
      expect(result.status).toBe(1);
      expect(result.stdout).toContain('changes 1 other file(s)');
      // A sign page deleted.
      git('reset', '-q', '--hard', base);
      git('clean', '-fdq');
      git('rm', '-q', 'public/registry/aries/index.html');
      head = await commit({ 'src/data/daily.json': edition('2026-10-15') });
      result = await plan(base, head);
      expect(result.status).toBe(1);
      expect(result.stdout).toContain('changes 1 other file(s)');
      // The same roll with a new item and a rewritten sign page passes.
      git('reset', '-q', '--hard', base);
      git('clean', '-fdq');
      head = await commit({ ...roll, 'public/assets/data/registry-research/items/brief-2.json': '{}' });
      result = await plan(base, head);
      expect(result.status).toBe(0);
      expect(result.outputs).toEqual({ compare: 'false' });
    });

    it.each([false, true])('accepts only an exact, base-pinned allowance (existing: %s)', async (existing) => {
      const scope = '.github/phase1-scope-allowance.json';
      const sign = 'public/registry/aries/index.html';
      const base = await commit({ 'scripts/sitemap-rendered-changes.mjs': '', 'scripts/frozen-clock.mjs': '', 'src/data/daily.json': edition('2026-10-14'), [sign]: '<p>old', ...(existing ? { [scope]: '{}' } : {}) });
      const allowance = { version: 1, id: 'daily-test', baseCommit: base, protectedPaths: [sign] };
      const roll = { 'src/data/daily.json': edition('2026-10-15'), [sign]: '<p>new' };
      let head = await commit({ ...roll, [scope]: JSON.stringify(allowance) });
      expect((await plan(base, head)).outputs).toEqual({ compare: 'false' });
      for (const invalid of [
        { ...allowance, baseCommit: '0'.repeat(40) },
        { ...allowance, protectedPaths: [] },
        { ...allowance, protectedPaths: [sign, sign] },
        { ...allowance, protectedPaths: ['public/registry/taurus/index.html'] },
        { ...allowance, version: 2 },
      ]) {
        head = await commit({ [scope]: JSON.stringify(invalid) });
        expect((await plan(base, head)).status).toBe(1);
      }
      head = await commit({ [scope]: '{not json' });
      expect((await plan(base, head)).status).toBe(1);
      head = await commit({ [scope]: JSON.stringify(allowance), 'src/pages/a.astro': 'unrelated change' });
      // There is a verified daily-only ancestor: extra content must be compared, never skipped.
      expect((await plan(base, head)).outputs.compare).toBe('true');
    });

    it('compares a mixed recovery against its verified daily-only ancestor, including a PR merge', async () => {
      const base = await commit({ 'src/data/daily.json': edition('2026-10-14'), 'scripts/sitemap-rendered-changes.mjs': '', 'scripts/frozen-clock.mjs': '' });
      const daily = await commit({ 'src/data/daily.json': edition('2026-10-15') });
      const head = await commit({ 'src/pages/a.astro': 'must be compared' });
      const result = await plan(base, head);
      expect(result.status).toBe(0);
      expect(result.outputs).toMatchObject({ compare: 'true', base: daily, head, recovery: 'true' });
      // The production event checks the synthetic merge with main as first parent.
      git('checkout', '-qb', 'pr-base', base);
      git('-c', 'user.name=t', '-c', 'user.email=t@invalid', 'merge', '--no-ff', '-qm', 'PR merge', head);
      const merged = git('rev-parse', 'HEAD');
      const pr = await plan(base, merged, 'pull_request');
      expect(pr.outputs).toMatchObject({ compare: 'true', base: daily, head: merged, recovery: 'true' });
    });

    it('rejects a daily ancestor that also changes non-package content or rewrites an immutable item', async () => {
      for (const extra of ['src/pages/a.astro', 'public/assets/data/registry-research/items/old.json']) {
        const base = await commit({ 'src/data/daily.json': edition('2026-10-14'), [extra]: 'old' });
        await commit({ 'src/data/daily.json': edition('2026-10-15'), [extra]: 'new' });
        const head = await commit({ 'scripts/another.mjs': `code fix for ${extra}` });
        expect((await plan(base, head)).status).toBe(1);
      }
    });

    it('does not use a same-edition commit from a different base or outside head ancestry', async () => {
      const common = await commit({ 'src/data/daily.json': edition('2026-10-14') });
      const daily = await commit({ 'src/data/daily.json': edition('2026-10-15') });
      git('checkout', '-qb', 'different-base', common);
      const base = await commit({ 'src/pages/base.astro': 'base advanced' });
      let head = await commit({ 'src/data/daily.json': edition('2026-10-15'), 'src/pages/a.astro': 'mixed' });
      expect((await plan(base, head)).status).toBe(1);
      git('-c', 'user.name=t', '-c', 'user.email=t@invalid', 'merge', '--no-ff', '-qm', 'old daily', daily);
      head = git('rev-parse', 'HEAD');
      expect((await plan(base, head)).status).toBe(1);
    });

    it('rejects deleting an allowance alongside a daily roll', async () => {
      const scope = '.github/phase1-scope-allowance.json';
      const base = await commit({ 'src/data/daily.json': edition('2026-10-14'), [scope]: '{}' });
      git('rm', '-q', scope);
      const head = await commit({ 'src/data/daily.json': edition('2026-10-15') });
      expect((await plan(base, head)).status).toBe(1);
    });

    it('fails a head that rolls the edition and changes anything else', async () => {
      const base = await commit({ 'src/data/daily.json': edition('2026-10-14'), 'scripts/sitemap-rendered-changes.mjs': '', 'scripts/frozen-clock.mjs': '' });
      const head = await commit({ 'src/data/daily.json': edition('2026-10-15'), 'src/pages/sitemap.xml.ts': 'x' });
      const { status, stdout, outputs } = await plan(base, head);
      expect(status).toBe(1);
      expect(stdout).toContain('::error::The head rolls the daily edition and changes 1 other file(s)');
      expect(outputs).toEqual({});
    });
  });
});
