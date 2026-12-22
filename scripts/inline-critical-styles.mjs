/*
 * Inline the emitted CSS only for entry pages whose mobile LCP is dominated by
 * stylesheet round trips. Astro still owns bundling and minification; this
 * postbuild pass changes delivery, not the stylesheet contents. Keeping the
 * opt-in marker on the page avoids duplicating CSS across the programmatic
 * catalogue and preserves shared-cache behavior everywhere else.
 */
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { basename, dirname, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { enabledLocalesForPath } from '../src/lib/locale-expansion/policy.mjs';

const repo = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const distRoot = resolve(repo, 'dist');
const marker = 'data-inline-critical-css';
const stableChromeMarker = 'data-stable-chrome-typography';
const localChromeMarker = 'data-local-chrome-typography';
const linkPattern = /<link\b[^>]*>/gi;
const criticalStylePattern = /<style\b[^>]*\bdata-zdx-critical=["'][^"']+["'][^>]*>/gi;
const deferredStylePattern = /<template\b[^>]*\bdata-zdx-deferred-style\b[^>]*>/gi;
const deferredStyleLoader = `<script data-zdx-deferred-style-loader>
    (function () {
      var active = false;
      var fallback;
      var events = ['pointerover', 'pointerdown', 'focusin', 'keydown'];
      var activate = function () {
        if (active) return;
        active = true;
        if (fallback) clearTimeout(fallback);
        for (var eventIndex = 0; eventIndex < events.length; eventIndex += 1) {
          document.removeEventListener(events[eventIndex], onIntent, true);
        }
        var templates = document.querySelectorAll('template[data-zdx-deferred-style]');
        for (var index = 0; index < templates.length; index += 1) {
          var template = templates[index];
          var fonts = template.content.querySelector('script[data-zdx-font-faces]');
          if (fonts && window.FontFace && document.fonts) {
            try {
              // A face with media is declared up front on those screens. There it
              // stays, for every width the window later takes (media all: the
              // loaded face, no new request). Elsewhere it loads here, and the
              // up-front copy is switched off so a wider window cannot fetch it again.
              var wide = document.querySelector('style[data-zdx-wide-faces]');
              var pending = JSON.parse(fonts.textContent).filter(function (entry) {
                if (!entry.media || !window.matchMedia(entry.media).matches) return true;
                if (wide) wide.media = 'all';
                return false;
              }).map(function (entry) {
                return new FontFace(entry.family, entry.source, entry.descriptors).load().catch(function () { return null; });
              });
              Promise.all(pending).then(function (faces) {
                var added = false;
                for (var faceIndex = 0; faceIndex < faces.length; faceIndex += 1) {
                  if (faces[faceIndex]) { document.fonts.add(faces[faceIndex]); added = true; }
                }
                if (added && wide && wide.media !== 'all') wide.media = 'not all';
              });
              template.remove();
            } catch (error) {
              template.replaceWith(template.content.cloneNode(true));
            }
          } else {
            template.replaceWith(template.content.cloneNode(true));
          }
        }
      };
      var onIntent = function (event) {
        if (event.target && event.target.closest && event.target.closest('astro-island')) activate();
      };
      for (var index = 0; index < events.length; index += 1) {
        document.addEventListener(events[index], onIntent, true);
      }
      var schedule = function () { fallback = setTimeout(activate, 200); };
      if (document.readyState === 'complete') schedule();
      else window.addEventListener('load', schedule, { once: true });
      if (/(?:^|[&#])(?:p|c|h|profileChartId)=/.test(window.location.hash)) activate();
    })();
  </script>`;
const signs = [
  'aries', 'taurus', 'gemini', 'cancer', 'leo', 'virgo',
  'libra', 'scorpio', 'sagittarius', 'capricorn', 'aquarius', 'pisces',
];
const horoscopePaths = [
  ...signs.map((sign) => `horoscopes/${sign}/index.html`),
  // Every horoscope period opens on the same sign-art hero, which is its
  // mobile LCP. Keep every period on the same delivery path as Daily.
  ...signs.flatMap((sign) => ['tomorrow', 'weekly', 'monthly', 'love', 'career', '2026', '2027'].map((surface) => `horoscopes/${sign}/${surface}/index.html`)),
];
// Horoscope pages register their mono face late on phones (lateMonoFace).
const horoscopePathSet = new Set(horoscopePaths);
// The 390 compatibility pair pages (78 pairings in five locales, 468 with Russian) open on two
// sign paintings, their mobile LCP. Three of their four stylesheets are
// inlined and the faces only text far down the page uses move to after load
// (belowFoldFaces). The calculator's stylesheet stays a linked one
// (pairKeptStylesheet): every calculator page shares it, so readers often
// have it cached, and inlining it too measured worse, because the first paint
// then came ahead of the page's long first layout and Lighthouse counted that
// layout as blocking time.
const pairSlugs = signs.flatMap((sign, index) => signs.slice(index).map((other) => `${sign}-${other}`));
const pairPaths = ['', 'es/', 'fr/', 'it/', 'pt/']
  .flatMap((prefix) => pairSlugs.map((slug) => `${prefix}compatibility/${slug}/index.html`))
  // A Russian pair exists only when the locale expansion builds it (released,
  // in a partial batch or whole, or held in a preview build): each pair is
  // checked on its own path.
  .concat(pairSlugs
    .filter((slug) => enabledLocalesForPath(`/compatibility/${slug}/`).includes('ru'))
    .map((slug) => `ru/compatibility/${slug}/index.html`));
const pairPathSet = new Set(pairPaths);
const pairKeptStylesheet = /^calculator\.[A-Za-z0-9_-]+\.css$/u;
// Every pair page must inline at least these. Feature flags can add more
// stylesheets (production's PUBLIC_ACCOUNT_SAVES_ENABLED adds account.css
// through the share control), so the count per pair page is derived from the
// page's own links instead of being fixed.
const pairRequiredInlined = [/^Base\.[A-Za-z0-9_-]+\.css$/u, /^pair-page\.[A-Za-z0-9_-]+\.css$/u];
// The tarot draw is built only while PUBLIC_TAROT_ENABLED is exactly '1' (src/lib/launch-flags.ts); off, its
// path is a redirect with nothing to inline.
const tarotEnabled = process.env.PUBLIC_TAROT_ENABLED === '1';
// The shared homepage art adds two stylesheet references across the entry pages.
// The homepage sign grid and sample chart can be on screen as soon as a reader scrolls.
// The tarot draw, when on, adds one page and two stylesheets. The numerology
// page counts two, Base and calculator: without its number emblem its own
// styles are small enough that Astro writes them into the page itself.
const entryInlinedStylesheets = tarotEnabled ? 233 : 231;
const entryPages = tarotEnabled ? 116 : 115;
const targetPaths = [
  'index.html',
  'birth-chart/index.html',
  // The lunar-return hero missed LCP with two blocking stylesheet requests.
  'lunar-return/index.html',
  // The numerology hero sat a few hundredths over the LCP budget in CI with
  // calculator.css on the render path and an eagerly hydrated island.
  'numerology/index.html',
  // The tarot draw has the numerology page's hero, calculator.css and island, so it inlines the same way.
  ...(tarotEnabled ? ['tarot/index.html'] : []),
  // Sign-guide icons need their existing geometry before the first paint;
  // the two stylesheet round trips put a cold mobile LCP over the budget.
  ...signs.map((sign) => `${sign}/index.html`),
  'today/index.html',
  ...horoscopePaths,
  'ru/index.html',
  'ru/birth-chart/index.html',
  ...pairPaths,
];

/**
 * Entry pages inline the styles required for above-fold geometry and defer
 * the rest. The RU calculator needs Base only; the EN calculator
 * also keeps calculator.css on the render path. No-JS copies remain ordinary
 * stylesheets, so the settled page is unchanged.
 */
const deferNonBaseConfig = new Map([
  ['birth-chart/index.html', {
    select: /^(?:Base|calculator)\.[A-Za-z0-9_-]+\.css$/u,
    // Two deferred stylesheets and the phone mono face (phoneFacePages).
    shape: { inline: 2, deferred: 3, external: 4 },
  }],
  ['ru/birth-chart/index.html', {
    select: /^Base\.[A-Za-z0-9_-]+\.css$/u,
    shape: { inline: 1, deferred: 3, external: 6 },
  }],
]);

export async function htmlFiles(directory) {
  let entries;
  try {
    entries = await readdir(directory, { withFileTypes: true });
  } catch (error) {
    // Astro may remove a transient prerender staging directory between the
    // parent readdir and the recursive walk. It is not part of the deployable
    // output, so a vanished directory is equivalent to an empty one.
    if (error?.code === 'ENOENT') return [];
    throw error;
  }
  const nested = await Promise.all(entries.map((entry) => {
    const path = resolve(directory, entry.name);
    if (entry.isDirectory()) return entry.name.startsWith('.') ? [] : htmlFiles(path);
    return entry.name.endsWith('.html') ? [path] : [];
  }));
  return nested.flat();
}

function attribute(tag, name) {
  const match = tag.match(new RegExp(`\\b${name}=["']([^"']+)["']`, 'i'));
  return match?.[1] ?? null;
}

function htmlAttributePattern(name) {
  return new RegExp(
    `\\s${name}(?:\\s*=\\s*(?:"[^"]*"|'[^']*'|[^\\s>]+))?(?=\\s|>)`,
    'i',
  );
}

function openingHtmlTag(html) {
  return html.match(/<html\b[^>]*>/i)?.[0] ?? '';
}

function hasHtmlAttribute(html, name) {
  return htmlAttributePattern(name).test(openingHtmlTag(html));
}

function removeHtmlAttribute(html, name) {
  const tag = openingHtmlTag(html);
  if (!tag) return html;
  return html.replace(tag, tag.replace(htmlAttributePattern(name), ''));
}

export function expectedStylesheetShape(relativePath, deferNonBase) {
  if (pairPathSet.has(relativePath)) {
    // inlineCount is a minimum for pair pages (see pairRequiredInlined).
    return { inlineCount: 3, deferredCount: 1, externalCount: 1, loaderCount: 1, inlineIsMinimum: true };
  }
  if (deferNonBase) {
    const shape = deferNonBaseConfig.get(relativePath)?.shape;
    const deferredCount = shape?.deferred ?? 3;
    return {
      inlineCount: shape?.inline ?? 1,
      deferredCount,
      externalCount: shape?.external ?? deferredCount * 2,
      loaderCount: 1,
    };
  }
  return {
    inlineCount: 2,
    deferredCount: 0,
    externalCount: 0,
    loaderCount: 0,
  };
}

function assertSafeCss(css, href) {
  if (/@import\b/i.test(css)) {
    throw new Error(`inline-critical-styles: @import is not safe to relocate from ${href}`);
  }
  if (/<\/style/i.test(css)) {
    throw new Error(`inline-critical-styles: unsafe style terminator in ${href}`);
  }
  for (const match of css.matchAll(/url\(\s*(?:(["'])(.*?)\1|([^)]*?))\s*\)/gi)) {
    const url = (match[2] ?? match[3] ?? '').trim();
    if (url && !url.startsWith('/') && !url.startsWith('#') && !url.startsWith('data:')) {
      throw new Error(`inline-critical-styles: relative CSS URL ${url} in ${href}`);
    }
  }
}

const stableChromeFaces = new Map([
  ['Instrument Sans', '/fonts/instrument-sans-latin-wght-normal.woff2'],
  ['EB Garamond:400', '/fonts/eb-garamond-latin-400-normal.woff2'],
  ['EB Garamond:500', '/fonts/eb-garamond-latin-500-normal.woff2'],
  ['JetBrains Mono', '/fonts/jetbrains-mono-latin-wght-normal.woff2'],
]);
const homepageSubsetFaces = new Map([
  ['Instrument Sans', {
    source: '/fonts/instrument-sans-latin-wght-normal.woff2',
    subset: '/assets/home/instrument-sans-home-nav-core.woff2',
  }],
  ['EB Garamond:400', {
    source: '/fonts/eb-garamond-latin-400-normal.woff2',
    subset: '/assets/home/eb-garamond-home-400-core.woff2',
  }],
  ['EB Garamond:500', {
    source: '/fonts/eb-garamond-latin-500-normal.woff2',
    subset: '/assets/home/eb-garamond-home-500-nav-core.woff2',
  }],
  ['JetBrains Mono', {
    source: '/fonts/jetbrains-mono-latin-wght-normal.woff2',
    subset: '/assets/home/jetbrains-mono-home-nav-core.woff2',
  }],
]);

function declarationValue(face, property) {
  const match = face.match(new RegExp(`${property}\\s*:\\s*(?:"([^"]+)"|'([^']+)'|([^;}]+))`, 'i'));
  return (match?.[1] ?? match?.[2] ?? match?.[3] ?? '').trim();
}

function stabilizeChromeFontDisplay(css) {
  let changes = 0;
  const output = css.replace(/@font-face\s*\{[^{}]*\}/gi, (face) => {
    const family = declarationValue(face, 'font-family');
    const weight = declarationValue(face, 'font-weight');
    const key = family === 'EB Garamond' ? `${family}:${weight}` : family;
    const expectedSource = stableChromeFaces.get(key);
    if (!expectedSource || !face.includes(expectedSource)) return face;

    const transformed = face.replace(/(font-display\s*:\s*)swap\b/i, '$1optional');
    if (transformed !== face) changes += 1;
    return transformed;
  });
  return { css: output, changes };
}

function useHomepageFontSubsets(css) {
  let changes = 0;
  const output = css.replace(/@font-face\s*\{[^{}]*\}/gi, (face) => {
    const family = declarationValue(face, 'font-family');
    const weight = declarationValue(face, 'font-weight');
    const key = family === 'EB Garamond' ? `${family}:${weight}` : family;
    const replacement = homepageSubsetFaces.get(key);
    if (!replacement || !face.includes(replacement.source)) return face;
    if (!/font-display\s*:\s*swap\b/i.test(face)) {
      throw new Error(`inline-critical-styles: homepage face ${key} lost its swap source contract`);
    }

    changes += 1;
    return face
      .replace(replacement.source, replacement.subset)
      .replace(/(font-display\s*:\s*)swap\b/i, '$1optional');
  });
  return { css: output, changes };
}

/**
 * Faces that only text far below the first screen uses on the pair pages:
 * the italic body face (the read's emphasis) and the mono face (the compare
 * section's "ASC"). Declared up front, the first layout fetches them beside
 * the hero paintings. The loader fetches them after load (or on island intent)
 * and registers the loaded FontFace objects together. Inserting a stylesheet
 * here invalidates the whole page's styles and discards cached text layout.
 * Keep the CSS for no-JS readers and browsers without the FontFace API.
 * FontFace.load() downloads both faces regardless of use; pair pages use both.
 */
const belowFoldFaces = [
  { family: 'Instrument Sans', style: 'italic', source: '/fonts/instrument-sans-latin-wght-italic.woff2' },
  { family: 'JetBrains Mono', style: 'normal', source: '/fonts/jetbrains-mono-latin-wght-normal.woff2' },
];

/**
 * The birth chart's mono face on phones. Below 961px the sample chart sits
 * under the form, and its first mono text ("MC", "ASC", the degrees) starts
 * about 1,550px down a phone's page. Declared up front, the first layout
 * fetched the 40 KB face beside the hero's fonts, and Lighthouse's simulated
 * phone counted it on the path to the headline's LCP. From 961px the sample
 * sits beside the form, in the first screen, so there the face stays declared
 * up front (wideMedia) and the page renders exactly as before. On phones the
 * deferred-style loader fetches the same file when that loader runs (island
 * intent, a shared chart's link, or after load) and registers it, which is
 * what the face's font-display: swap already did when it arrived late.
 * Either way one face then serves every width: on wide screens the loader
 * widens the up-front copy to media all, and on phones it switches that copy
 * off once its own face is in, so a rotated tablet or a resized window keeps
 * the face without a second request. No-JS readers keep the face in noscript.
 */
export const phoneFacePages = new Map([
  ['birth-chart/index.html', {
    faces: [{ family: 'JetBrains Mono', style: 'normal', source: '/fonts/jetbrains-mono-latin-wght-normal.woff2' }],
    wideMedia: 'not all and (max-width: 960px)',
  }],
]);

function takeBelowFoldFaces(css, list = belowFoldFaces) {
  const faces = [];
  const output = css.replace(/@font-face\s*\{[^{}]*\}/gi, (face) => {
    const family = declarationValue(face, 'font-family');
    const style = declarationValue(face, 'font-style') || 'normal';
    const below = list.some((entry) => entry.family === family && entry.style === style && face.includes(entry.source));
    if (!below) return face;
    faces.push(face);
    return '';
  });
  return { css: output, faces };
}

/**
 * The horoscope pages' mono face (its degrees, times and "noon UTC") on
 * phones. Below 761px the first mono text sits at least about 1,550px down
 * the page, yet the first layout fetched the 40 KB face beside the hero art,
 * and Lighthouse's simulated phone counted it on the path to the hero's LCP
 * (2.33 s locally against 1.96 s without it). The face moves into a style
 * block that applies only from 761px, where mono text can sit in the first
 * screen (the sidebar, from 1021px), so tablets and desktops render exactly
 * as before. On phones the loader below fetches the same file after load and
 * registers it only while no text that uses it has reached the screen: the
 * face is font-display: optional, and a face that misses first paint must
 * never swap in under the reader. No-JS readers keep the face in noscript.
 */
const lateMonoFace = {
  family: 'JetBrains Mono Phase1',
  style: 'normal',
  source: '/fonts/jetbrains-mono-latin-wght-normal.woff2',
};
const lateFaceMedia = '(min-width: 761px)';
// Text that starts within this distance below the screen counts as reached.
const lateFaceMarginPx = 160;
const lateFaceLoader = `<script data-zdx-late-face-loader>
    (function () {
      var style = document.querySelector('style[data-zdx-late-face]');
      var rule = style && style.sheet && style.sheet.cssRules[0];
      if (!rule || !window.FontFace || !document.fonts || window.matchMedia(style.media).matches) return;
      var face = rule.style;
      var family = face.getPropertyValue('font-family').replace(/["']/g, '').trim();
      var reached = function () {
        var elements = document.body.getElementsByTagName('*');
        var limit = window.innerHeight + ${lateFaceMarginPx};
        for (var index = 0; index < elements.length; index += 1) {
          if (getComputedStyle(elements[index]).fontFamily.indexOf(family) === -1) continue;
          var box = elements[index].getBoundingClientRect();
          if (box.height && box.top < limit) return true;
        }
        return false;
      };
      var register = function () {
        new FontFace(family, face.getPropertyValue('src'), {
          weight: face.getPropertyValue('font-weight'),
          style: face.getPropertyValue('font-style'),
          display: face.getPropertyValue('font-display'),
        }).load().then(function (loaded) {
          if (!reached()) document.fonts.add(loaded);
        }, function () {});
      };
      var schedule = function () { setTimeout(register, 200); };
      if (document.readyState === 'complete') schedule();
      else window.addEventListener('load', schedule, { once: true });
    })();
  </script>`;

function takeLateFace(css) {
  let face = null;
  const output = css.replace(/@font-face\s*\{[^{}]*\}/gi, (candidate) => {
    const family = declarationValue(candidate, 'font-family');
    const style = declarationValue(candidate, 'font-style') || 'normal';
    if (family !== lateMonoFace.family || style !== lateMonoFace.style || !candidate.includes(lateMonoFace.source)) {
      return candidate;
    }
    if (face) throw new Error('inline-critical-styles: the late face is declared twice');
    face = candidate;
    return '';
  });
  return { css: output, face };
}

// media, when given, names the screens that already declare these faces up
// front; the loader skips them there.
function fontFaceDefinitions(faces, media = null) {
  const supported = new Set(['font-family', 'src', 'font-weight', 'font-style', 'font-display']);
  return JSON.stringify(faces.map((face) => {
    for (const [, descriptor] of face.matchAll(/(?:[{;])\s*([\w-]+)\s*:/g)) {
      if (!supported.has(descriptor.toLowerCase())) {
        throw new Error(`inline-critical-styles: unsupported deferred font descriptor ${descriptor}`);
      }
    }
    return {
      family: declarationValue(face, 'font-family'),
      source: declarationValue(face, 'src'),
      descriptors: {
        weight: declarationValue(face, 'font-weight') || 'normal',
        style: declarationValue(face, 'font-style') || 'normal',
        display: declarationValue(face, 'font-display') || 'auto',
      },
      ...(media ? { media } : {}),
    };
  })).replace(/</g, '\\u003c');
}

export async function inlineCriticalStyles(
  html,
  root = distRoot,
  {
    deferNonBase = false,
    subsetHomepageFonts = false,
    deferFaces = false,
    keepLinked = null,
    lateFace = false,
  } = {},
) {
  if (!hasHtmlAttribute(html, marker)) return { html, stylesheets: 0, bytes: 0 };

  // deferFaces: true moves the pair pages' belowFoldFaces; an object
  // ({ faces, wideMedia }, phoneFacePages) moves its own faces and keeps them
  // declared up front on wideMedia screens.
  const faceList = deferFaces === true ? belowFoldFaces : deferFaces ? deferFaces.faces : [];
  const wideMedia = deferFaces && deferFaces !== true ? deferFaces.wideMedia : null;

  const stabilizeChrome = hasHtmlAttribute(html, stableChromeMarker);
  if (stabilizeChrome && subsetHomepageFonts) {
    throw new Error('inline-critical-styles: stable chrome and homepage subsets are mutually exclusive');
  }
  if (subsetHomepageFonts && !hasHtmlAttribute(html, localChromeMarker)) {
    throw new Error('inline-critical-styles: homepage subsets require the local-chrome delivery marker');
  }

  const stylesheetTags = [...html.matchAll(linkPattern)]
    .map((match) => match[0])
    .filter((tag) => attribute(tag, 'rel')?.toLowerCase() === 'stylesheet');
  if (stylesheetTags.length === 0) {
    throw new Error('inline-critical-styles: marked page has no stylesheet links');
  }
  for (const tag of stylesheetTags) {
    const href = attribute(tag, 'href');
    if (!href?.startsWith('/_astro/') || !href.endsWith('.css')) {
      throw new Error(`inline-critical-styles: refusing non-build stylesheet ${href ?? '(missing href)'}`);
    }
    const cssPath = resolve(root, `.${href}`);
    const astroRoot = resolve(root, '_astro') + sep;
    if (!cssPath.startsWith(astroRoot)) {
      throw new Error(`inline-critical-styles: stylesheet escaped build root: ${href}`);
    }
  }

  const selectPattern = deferNonBase instanceof RegExp
    ? deferNonBase
    : /^Base\.[A-Za-z0-9_-]+\.css$/u;
  // A stylesheet matching keepLinked is left exactly as it is: neither
  // inlined nor deferred.
  const linkedTags = keepLinked
    ? stylesheetTags.filter((tag) => keepLinked.test(basename(attribute(tag, 'href'))))
    : [];
  if (keepLinked && linkedTags.length !== 1) {
    throw new Error(`inline-critical-styles: expected one stylesheet to keep linked, found ${linkedTags.length}`);
  }
  const movableTags = stylesheetTags.filter((tag) => !linkedTags.includes(tag));
  if (keepLinked) {
    const names = movableTags.map((tag) => basename(attribute(tag, 'href')));
    for (const required of pairRequiredInlined) {
      if (!names.some((name) => required.test(name))) {
        throw new Error(`inline-critical-styles: pair page is missing a required stylesheet ${required}`);
      }
    }
  }
  const selectedTags = deferNonBase
    ? movableTags.filter((tag) => {
      const href = attribute(tag, 'href');
      return href ? selectPattern.test(basename(href)) : false;
    })
    : movableTags;
  const deferredTags = deferNonBase
    ? movableTags.filter((tag) => !selectedTags.includes(tag))
    : [];
  if (deferNonBase && (selectedTags.length === 0 || deferredTags.length === 0)) {
    throw new Error(
      `inline-critical-styles: expected inlined entry styles plus deferred tool styles, found ${selectedTags.length} + ${deferredTags.length}`,
    );
  }

  let output = html;
  let bytes = 0;
  let stabilizedChromeFaces = 0;
  let subsetHomepageFaces = 0;
  const deferredFaces = [];
  const lateFaces = [];
  for (const tag of selectedTags) {
    const href = attribute(tag, 'href');
    const cssPath = resolve(root, `.${href}`);
    const sourceCss = await readFile(cssPath, 'utf8');
    const stableResult = stabilizeChrome
      ? stabilizeChromeFontDisplay(sourceCss)
      : { css: sourceCss, changes: 0 };
    const subsetResult = subsetHomepageFonts
      ? useHomepageFontSubsets(stableResult.css)
      : { css: stableResult.css, changes: 0 };
    const faceResult = deferFaces
      ? takeBelowFoldFaces(subsetResult.css, faceList)
      : { css: subsetResult.css, faces: [] };
    const lateResult = lateFace
      ? takeLateFace(faceResult.css)
      : { css: faceResult.css, face: null };
    const css = lateResult.css;
    deferredFaces.push(...faceResult.faces);
    if (lateResult.face) {
      if (lateFaces.length > 0) throw new Error('inline-critical-styles: the late face is declared twice');
      lateFaces.push(lateResult.face);
    }
    stabilizedChromeFaces += stableResult.changes;
    subsetHomepageFaces += subsetResult.changes;
    assertSafeCss(css, href);
    bytes += Buffer.byteLength(css);
    output = output.replace(
      tag,
      `<style data-zdx-critical="${basename(href)}">${css}</style>`,
    );
  }

  if (stabilizeChrome && stabilizedChromeFaces !== stableChromeFaces.size) {
    throw new Error(
      `inline-critical-styles: expected ${stableChromeFaces.size} stable chrome faces, found ${stabilizedChromeFaces}`,
    );
  }
  if (subsetHomepageFonts && subsetHomepageFaces !== homepageSubsetFaces.size) {
    throw new Error(
      `inline-critical-styles: expected ${homepageSubsetFaces.size} homepage subset faces, found ${subsetHomepageFaces}`,
    );
  }

  if (deferFaces && deferredFaces.length !== faceList.length) {
    throw new Error(
      `inline-critical-styles: expected ${faceList.length} below-fold faces, found ${deferredFaces.length}`,
    );
  }

  if (lateFace && lateFaces.length !== 1) {
    throw new Error(`inline-critical-styles: expected one late ${lateMonoFace.family} face, found ${lateFaces.length}`);
  }
  if (lateFaces.length > 0) {
    const [face] = lateFaces;
    assertSafeCss(face, 'late face');
    if (!output.includes('</head>')) {
      throw new Error('inline-critical-styles: cannot install the late face without </head>');
    }
    output = output.replace(
      '</head>',
      `<style media="${lateFaceMedia}" data-zdx-late-face>${face}</style><noscript><style>${face}</style></noscript>${lateFaceLoader}</head>`,
    );
  }

  for (const tag of deferredTags) {
    output = output.replace(
      tag,
      `<template data-zdx-deferred-style>${tag}</template><noscript>${tag}</noscript>`,
    );
  }
  if (deferredFaces.length > 0) {
    const faces = deferredFaces.join('');
    assertSafeCss(faces, 'below-fold faces');
    output = output.replace(
      '</head>',
      `${wideMedia ? `<style media="${wideMedia}" data-zdx-wide-faces>${faces}</style>` : ''}<template data-zdx-deferred-style><style data-zdx-deferred-faces>${faces}</style><script type="application/json" data-zdx-font-faces>${fontFaceDefinitions(deferredFaces, wideMedia)}</script></template><noscript><style>${faces}</style></noscript></head>`,
    );
  }
  if (deferredTags.length > 0 || deferredFaces.length > 0) {
    if (!output.includes('</head>')) {
      throw new Error('inline-critical-styles: cannot install deferred-style loader without </head>');
    }
    output = output.replace('</head>', `${deferredStyleLoader}</head>`);
  }

  output = removeHtmlAttribute(output, marker);
  output = removeHtmlAttribute(output, stableChromeMarker);
  return { html: output, stylesheets: selectedTags.length, bytes };
}

async function main() {
  let pages = 0;
  let alreadyInlined = 0;
  let stylesheets = 0;
  let bytes = 0;
  let pairStylesheets = 0;
  let expectedPairStylesheets = 0;
  const allPaths = await htmlFiles(distRoot);
  const markedOutsideScope = allPaths.filter((path) => {
    const relativePath = path.slice(distRoot.length + 1).split(sep).join('/');
    return !targetPaths.includes(relativePath);
  });
  for (const path of markedOutsideScope) {
    const source = await readFile(path, 'utf8');
    if (hasHtmlAttribute(source, marker)) {
      throw new Error(`inline-critical-styles: marker outside approved scope: ${path}`);
    }
  }

  for (const relativePath of targetPaths) {
    const path = resolve(distRoot, relativePath);
    const source = await readFile(path, 'utf8');
    const deferConfig = deferNonBaseConfig.get(relativePath);
    if (hasHtmlAttribute(source, stableChromeMarker) && relativePath !== 'today/index.html') {
      throw new Error(`inline-critical-styles: stable chrome marker outside Today: ${relativePath}`);
    }
    if (!hasHtmlAttribute(source, marker)) {
      const inlineCount = source.match(criticalStylePattern)?.length ?? 0;
      const externalCount = [...source.matchAll(linkPattern)]
        .map((match) => match[0])
        .filter((tag) => attribute(tag, 'rel')?.toLowerCase() === 'stylesheet')
        .length;
      const deferredCount = source.match(deferredStylePattern)?.length ?? 0;
      const loaderCount = source.match(/data-zdx-deferred-style-loader/g)?.length ?? 0;
      const fontDefinitionsCount = source.match(/<script type="application\/json" data-zdx-font-faces>/g)?.length ?? 0;
      const wideFacesCount = source.match(/<style media="[^"]*" data-zdx-wide-faces>/g)?.length ?? 0;
      const lateFaceCount = source.match(/<style media="[^"]*" data-zdx-late-face>/g)?.length ?? 0;
      const lateLoaderCount = source.match(/data-zdx-late-face-loader/g)?.length ?? 0;
      const {
        inlineCount: expectedInlineCount,
        deferredCount: expectedDeferredCount,
        externalCount: expectedExternalCount,
        loaderCount: expectedLoaderCount,
        inlineIsMinimum,
      } = expectedStylesheetShape(relativePath, Boolean(deferConfig));
      if (
        (inlineIsMinimum ? inlineCount < expectedInlineCount : inlineCount !== expectedInlineCount)
        || deferredCount !== expectedDeferredCount
        || externalCount !== expectedExternalCount
        || loaderCount !== expectedLoaderCount
        || fontDefinitionsCount !== (pairPathSet.has(relativePath) || phoneFacePages.has(relativePath) ? 1 : 0)
        || wideFacesCount !== (phoneFacePages.has(relativePath) ? 1 : 0)
        || lateFaceCount !== (horoscopePathSet.has(relativePath) ? 1 : 0)
        || lateLoaderCount !== lateFaceCount
      ) {
        throw new Error(
          `inline-critical-styles: ${relativePath} has an unexpected inline/external stylesheet shape`,
        );
      }
      alreadyInlined += 1;
      if (pairPathSet.has(relativePath)) {
        pairStylesheets += inlineCount;
        expectedPairStylesheets += inlineCount;
      } else {
        stylesheets += inlineCount;
      }
      continue;
    }
    const result = await inlineCriticalStyles(source, distRoot, {
      deferNonBase: deferConfig?.select,
      subsetHomepageFonts: relativePath === 'index.html',
      deferFaces: phoneFacePages.get(relativePath) ?? pairPathSet.has(relativePath),
      keepLinked: pairPathSet.has(relativePath) ? pairKeptStylesheet : null,
      lateFace: horoscopePathSet.has(relativePath),
    });
    await writeFile(path, result.html);
    pages += 1;
    if (pairPathSet.has(relativePath)) {
      // Every link except the kept calculator stylesheet is inlined.
      const links = [...source.matchAll(linkPattern)]
        .map((match) => match[0])
        .filter((tag) => attribute(tag, 'rel')?.toLowerCase() === 'stylesheet').length;
      expectedPairStylesheets += links - 1;
      pairStylesheets += result.stylesheets;
    } else {
      stylesheets += result.stylesheets;
    }
    bytes += result.bytes;
  }
  // Entry pages have a fixed shape. Pair pages inline every stylesheet but
  // the calculator's, at least Base, the pair styles and the wheel.
  if (
    pages + alreadyInlined !== targetPaths.length
    || targetPaths.length !== entryPages + pairPathSet.size
    || stylesheets !== entryInlinedStylesheets
    || pairStylesheets !== expectedPairStylesheets
    || pairStylesheets < pairPathSet.size * 3
  ) {
    throw new Error(
      `inline-critical-styles: expected ${entryPages + pairPathSet.size} pages, ${entryInlinedStylesheets} entry and ${expectedPairStylesheets} (min ${pairPathSet.size * 3}) pair stylesheets inlined, found ${pages + alreadyInlined} / ${stylesheets} / ${pairStylesheets}`,
    );
  }
  stylesheets += pairStylesheets;
  const state = pages > 0
    ? `${stylesheets} stylesheets inlined across ${pages} entry pages · ${(bytes / 1024).toFixed(1)} KB`
    : `${stylesheets} stylesheets already inlined across ${alreadyInlined} entry pages`;
  console.log(`inline-critical-styles: ${state}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main();
}
