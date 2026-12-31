/*
 * The engine coherence ledger (docs/engine/coherence-ledger.json) against the
 * tree and the committed data.
 *
 * Every module under api/, scripts/ and src/ that computes the sky outside
 * @zodiacs/engine is a row in the ledger, with what it is held to and the
 * test that holds it there: the direct importers of astronomy-engine, the
 * callers of the light series in src/lib/engine/lite.ts (split into those that
 * compute a position with it and those that only name a phase from an angle
 * the full engine gave them), the hand-written calculations the ledger names,
 * and every Python script that writes under src/data/, the data the pages
 * read. A new module of any of these kinds fails here until it has a row, and
 * a row whose module stopped being one fails too. The ledger also
 * records which files import each of the engine's entry points, so a newly
 * used or newly unused entry point is a ledger change, not a surprise.
 *
 * The same ledger promises three agreements between committed files, checked
 * here: the birthday pages' DE440 cusp minutes and sun-ingresses.json, the
 * DE440 birthday degrees and the frozen birthdays.json that the AI tools
 * bundle, and the People degrees and people.json. It also checks that the
 * stored birthday degrees print the arcminute computed on DE440.
 *
 * Test files, fixtures, snapshots and the generated runtime bundles are not
 * scanned. Static literal imports are read from the TypeScript, Astro and MDX
 * syntax trees (scripts/lib/module-references.mjs), so frontmatter, <script>
 * blocks and executable template expressions are checked while plain HTML text,
 * strings, comments and declaration-level type-only imports are not misread as
 * runtime loads; type-only imports still count as importers of a package entry
 * point. Every dynamic, computed, indirect or code-eval loader (non-literal
 * import()/require(), import.meta.glob, indirect require/createRequire,
 * getBuiltinModule, eval/Function, non-createRequire node:module/process/vm
 * imports) fails until reviewed and listed in REVIEWED_OPAQUE_LOADS.
 * Python scripts under api/, scripts/ and src/ are inventoried exhaustively:
 * every .py file on disk must be either registered as a site-data writer in
 * docs/engine/coherence-ledger.json or explicitly listed in
 * PYTHON_NON_SITE_WRITERS with why it does not write under src/data/.
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { natalChart } from '@zodiacs/engine';
import { bodyLongitude } from '@zodiacs/engine/internal';
import {
  BIRTHDAY_ANNUAL_READING_MODIFIED_AT,
  BIRTHDAY_DE440_MODIFIED_AT,
} from '../src/lib/birthday-degrees.ts';
import { computeChart } from '../src/lib/engine/full.ts';
import { RISING_DAY, RISING_EXAMPLE } from '../src/lib/rising-example.ts';
import { SAMPLE_BIRTH, SAMPLE_HOURS_AFTER_FULL_MOON, SAMPLE_MOON_ALL_DAY } from '../src/lib/sample-chart.ts';
import { BIRTHDAY_DAY_UPDATED, BIRTHDAY_HUB_UPDATED } from '../src/world-times/updated.ts';
import { formatLongitude, signForLongitude } from '../src/lib/signs.ts';
import { withBrowserEphemeris } from '../tests/helpers/browser-ephemeris.ts';
import {
  SCANNED_BUILD_SKIP,
  SCANNED_EXTENSIONS,
  SCANNED_ROOTS,
  bindingDefinitions,
  bindingDefinitionsMany,
  exportedRuntimeNames,
  importsAstronomyEngine,
  isDeployableRoutePath,
  isScannedRepoRelPath,
  isScannedRepoSource,
  referencesOf,
  resolveRepoModules,
  scanModule,
  stripSpecifierQuery,
} from './lib/module-references.mjs';

const root = resolve(import.meta.dirname, '..');
const toPosixRelative = (from, to) => relative(from, to).replace(/\\/gu, '/');
const read = (path) => readFileSync(resolve(root, path), 'utf8');
const json = (path) => JSON.parse(read(path));
const ledger = json('docs/engine/coherence-ledger.json');

const ROOTS = [...SCANNED_ROOTS];
const LITE = 'src/lib/engine/lite';
/** The light series' functions that compute a position or J2000 time; any unknown export fails closed as lite-ephemeris. */
const LITE_EPHEMERIS = new Set(['daysSinceJ2000', 'moonLongitude', 'sunLongitude', 'moonPhaseAngle', 'moonIllumination', 'moonPhaseName']);
/** Allowlist of pure classification/constant exports from lite.ts that do not compute positions. */
const LITE_CLASSIFIERS = new Set(['MOON_PHASE_NEW_ILLUMINATION', 'MOON_PHASE_QUARTER_DEGREES', 'moonPhaseNameFromAngle']);
const KINDS = new Set(['astronomy-engine', 'lite-ephemeris', 'lite-classifier', 'custom-ephemeris']);

const PYTHON = /\.py$/u;

function walk(directory, pattern = SCANNED_EXTENSIONS, baseRoot = root) {
  const out = [];
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    const rel = toPosixRelative(baseRoot, path);
    if (entry.isDirectory()) {
      if (SCANNED_BUILD_SKIP.has(entry.name) && !isDeployableRoutePath(rel)) continue;
      out.push(...walk(path, pattern, baseRoot));
    } else if (pattern.test(entry.name)) {
      out.push(path);
    }
  }
  return out;
}

const sources = ROOTS.flatMap((top) => walk(resolve(root, top)))
  .filter((absPath) => isScannedRepoSource(absPath))
  .map((path) => toPosixRelative(root, path))
  .sort()
  .map((path) => ({ path, text: read(path) }));

const pythonScripts = ROOTS.flatMap((top) => walk(resolve(root, top), PYTHON))
  .map((path) => toPosixRelative(root, path))
  .sort();

/**
 * Python scripts under api/, scripts/ and src/ that do not write under
 * src/data/, each pinned to its reviewed SHA-256 so any edit requires
 * re-verifying it does not write site data (or moving it into
 * docs/engine/coherence-ledger.json). Every other .py file must be registered
 * in docs/engine/coherence-ledger.json.
 */
const PYTHON_NON_SITE_WRITERS = new Map([
  ['scripts/accuracy-audit/audit_data.py', { sha256: '3d008feff74ae78bcd2bff6cb9b9034962b808b5fc35531b83d4d5e2c8522c4f', reason: 'reads src/data/*.json and writes reports under docs/accuracy-audit-2026-11/' }],
  ['scripts/accuracy-audit/audit_pages.py', { sha256: '47106be383306cf413eddb3ad0a66cb354448519578ecdd1e51cc0635180db02', reason: 'audits built page text and writes reports under docs/accuracy-audit-2026-11/' }],
  ['scripts/accuracy-audit/audit_people.py', { sha256: 'cd87c1df152e30a1d10c1c87bb08c70ca403fbaea8f3274206b6507143bf14e3', reason: 'reads src/data/people.json and writes reports under docs/accuracy-audit-2026-11/' }],
  ['scripts/accuracy-audit/common.py', { sha256: '27a4028a02f89dec3cbf97d302678f4f48db20f70fe21c6fb39c36878c61fa39', reason: 'shared path and math helpers for the accuracy audit under docs/accuracy-audit-2026-11/' }],
  ['scripts/accuracy-audit/dump_pages.py', { sha256: '24c4a2f947f042df7252e640b1c9137a7b32cfeac550b6f871fab019ad0c28b0', reason: 'extracts built page text from dist/ under docs/accuracy-audit-2026-11/' }],
  ['scripts/accuracy-audit/horizons_fetch.py', { sha256: 'd975996b4af542ece3db796ba53e62d92e2396f753f70f671e653b24e916e439', reason: 'fetches NASA JPL Horizons reference tables under docs/accuracy-audit-2026-11/raw/' }],
  ['scripts/accuracy-audit/nasa_lunar_catalog.py', { sha256: '6eba33704aa547e1a76226d17cb3a1d166f042ce39ee5360806e485b3238ea35', reason: 'fetches NASA lunar eclipse canon under docs/accuracy-audit-2026-11/raw/' }],
  ['scripts/accuracy-audit/pagetext.py', { sha256: 'd499138874bd4782d8777163fd464ce19087fa00f7ab032351c736863ec1a2d1', reason: 'HTML text parser for the accuracy audit' }],
  ['scripts/accuracy-audit/report.py', { sha256: '693ba59e12b29289e37547c6fc5f7ef70e374e34a6538b7d95c3c17652ae4a4b', reason: 'formats accuracy audit results under docs/accuracy-audit-2026-11/' }],
  ['scripts/accuracy-audit/run_all.py', { sha256: '79cac8915b7055fb13d4bf177007a8f17c1c002487975605363823fec9f6a285', reason: 'orchestrates the accuracy audit under docs/accuracy-audit-2026-11/' }],
  ['scripts/accuracy-audit/truth.py', { sha256: '6a84b2a8b8ba9edc28c8296a728130d5932b59fe35a2b2f78240f4f617621ea6', reason: 'computes NASA reference event instants under docs/accuracy-audit-2026-11/' }],
  ['scripts/build-hero-clip-cancer.py', { sha256: 'abbba5b555c9c4e2d3e433f6389a3225c9e19556ed097b35410cdd67c74b19ca', reason: 'reads the approved hero clip and the Cancer icon and writes the patched clip and its report outside the repository, for scripts/build-hero-film.mjs' }],
  ['scripts/moon-distances-de421.py', { sha256: 'cf17a0646b98b02f6d6f923dcc05f4eeb0b469d02c7c3a2a88fd86d4cd02701d', reason: 'reads src/data/sky.json and src/data/moon-distances.json and writes the fixture under scripts/fixtures/moon-distances/' }],
  ['scripts/package-ai-integrations.py', { sha256: 'ca4a00cfdce9ce12870484d6ab62e480959dfbae7495056e95d036350ca82093', reason: 'packages review zip archives under integrations/packages/' }],
]);


/**
 * Every dynamic, computed, indirect or code-eval module loader under api/,
 * scripts/ and src/ (non-test), with its exact normalized expressions and why
 * it does not hide an unlisted astronomy-engine or src/lib/engine/lite load.
 * Adding or changing any dynamic loader, import.meta.glob, indirect require,
 * getBuiltinModule, eval/Function or executable Astro `<script set:html>`
 * fails CI until reviewed here.
 */
const REVIEWED_OPAQUE_LOADS = new Map([
  ["api/_ai/handler.ts", {
    exprs: ["import('../../integrations/generated/accounts-consent.mjs')"],
    reason: 'loads generated OAuth consent page HTML built from src/ai-tools/ by scripts/build-ai-integrations.mjs',
  }],
  ["scripts/browser-evidence-control.mjs", {
    exprs: ["import { phase1TemplateSourceSha256 } from '../tests/visual/phase1-evidence-contract.mjs';"],
    reason: 'reads the SHA-256-pinned Phase 1 template evidence contract helper',
  }],
  ["scripts/build-app.mjs", {
    exprs: ["new Function('module', 'exports', code)"],
    bindings: [
      { name: 'BABEL_VERSION', exact: ["const BABEL_VERSION = '7.26.4'"] },
      { name: 'BABEL_URL', exact: ['const BABEL_URL = `https://unpkg.com/@babel/standalone@${BABEL_VERSION}/babel.min.js`'] },
      { name: 'res', exact: ['const res = await fetch(BABEL_URL)'] },
      { name: 'code', exact: [
        'const code = await res.text()',
        "destruct:const { code } = Babel.transform(source, {\n  presets: ['react'],\n  compact: true,\n  comments: false,\n})",
      ] },
    ],
    reason: 'evaluates fallback @babel/standalone bundle to transpile legacy src/app.jsx',
  }],
  ["scripts/build-astrofolio-share-card.mjs", {
    exprs: ["import(process.env.PLAYWRIGHT_MODULE ?? 'playwright-core')"],
    reason: 'loads Playwright to render share-card PNGs',
  }],
  ["scripts/build-compute-handler.mjs", {
    exprs: ["import { builtinModules } from 'node:module';"],
    reason: 'reads Node builtinModules list for esbuild externals',
  }],
  ["scripts/build-daily-shorts.mjs", {
    exprs: ["import(process.env.PLAYWRIGHT_MODULE ?? 'playwright-core')"],
    reason: 'pipes PNG frames to ffmpeg stdin and loads Playwright to render daily short videos',
  }],
  ["scripts/build-end-card.mjs", {
    exprs: ["import(process.env.PLAYWRIGHT_MODULE ?? 'playwright-core')"],
    reason: 'loads Playwright to render end-card assets',
  }],
  ["scripts/build-i18n-additions.mjs", {
    exprs: ["Function(`\"use strict\"; return (${literal});`)"],
    bindings: [
      { name: 'literal', exact: ['const literal = source.slice(objectStart, end + 1)'] },
    ],
    reason: 'parses data-only English UI copy object literals from TSX components',
  }],
  ["scripts/build-og-cards.mjs", {
    exprs: ["import(process.env.PLAYWRIGHT_MODULE ?? 'playwright')"],
    reason: 'loads Playwright to render legacy OG cards',
  }],
  ["scripts/build-og-void.mjs", {
    exprs: [
      "import(pathToFileURL(resolve(root, 'src/strings/seo.signs.mjs')).href)",
      "import(\n  pathToFileURL(resolve(root, 'src/strings/seo.en.mjs')).href\n)",
      "import(pathToFileURL(resolve(root, 'src/lib/og-art-cards.mjs')).href)",
      "import(pathToFileURL(resolve(root, 'src/strings/seo.ru.mjs')).href)",
      "import(process.env.PLAYWRIGHT_MODULE ?? 'playwright-core')",
      "import('../tests/visual/browser.mjs')",
    ],
    reason: 'loads SEO copy modules, OG art card helpers, Playwright, and the pinned Chromium helper for OG card rendering',
  }],
  ["scripts/build-sky-calendar.mjs", {
    exprs: [
      "import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].text).toString('base64'))",
    ],
    bindings: [
      { name: 'bundle', exact: ["const bundle = await build({ absWorkingDir: fileURLToPath(root), entryPoints: ['src/ai-tools/widget.ts'], bundle: true, write: false, format: 'esm', platform: 'node', target: 'node22' })"] },
    ],
    reason: 'imports the in-memory esbuild bundle of src/ai-tools/widget.ts to render the Sky Calendar widget HTML',
  }],
  ["scripts/build-story-clips.mjs", {
    exprs: ["import(process.env.PLAYWRIGHT_MODULE ?? 'playwright-core')"],
    reason: 'loads Playwright to render story clips',
  }],
  ["scripts/build-thesis-film.mjs", {
    exprs: ["import(process.env.PLAYWRIGHT_MODULE ?? 'playwright-core')"],
    reason: 'loads Playwright to render thesis film frames',
  }],
  ["scripts/build-thesis-share-plate.mjs", {
    exprs: ["import(process.env.PLAYWRIGHT_MODULE ?? 'playwright-core')"],
    reason: 'serves local static files for Playwright thesis share plate capture and loads Playwright',
  }],
  ["scripts/check-dist.mjs", {
    exprs: [
      "import(pathToFileURL(webMcpPath).href)",
      "import(`${pathToFileURL(webMcpPath).href}?dist-check`)",
    ],
    bindings: [
      { name: 'webMcpPath', exact: ["const webMcpPath = resolve(root, 'assets/webmcp-register.js')"] },
    ],
    reason: 'imports the built WebMCP registration bundle in dist/ to verify exported tools',
  }],
  ["scripts/check-i18n-english-links.mjs", {
    exprs: ["import process from 'node:process';"],
    reason: 'imports node:process only for argv and exitCode, never getBuiltinModule',
  }],
  ["scripts/check-tarot-dist.mjs", {
    exprs: ["serviceWorker"],
    reason: 'destructures the string contents of dist/sw.js passed into tarotDistProblems',
  }],
  ["scripts/drive-precision-preview.mjs", {
    exprs: [
      "s.network.serviceWorker",
      "s.network.serviceWorker",
    ],
    reason: 'serves built dist/ files locally and reads recorded Playwright network requests in the precision-preview harness',
  }],
  ["scripts/guide-health-check.mjs", {
    exprs: ["import { findChromium, STABLE_CHROMIUM_ARGS } from '../tests/visual/browser.mjs';"],
    reason: 'uses the SHA-256-pinned Playwright Chromium helper to run Guide health checks',
  }],
  ["scripts/mcp-independent-consumer.mjs", {
    exprs: [
      "require = createRequire(join(consumer, 'package.json'))",
      "createRequire(join(consumer, 'package.json'))",
      "import(pathToFileURL(require.resolve('@modelcontextprotocol/client')))",
      "import(pathToFileURL(require.resolve('@modelcontextprotocol/client/stdio')))",
      "import(pathToFileURL(modulePath))",
      "import(pathToFileURL(join(ROOT, 'api/_compute/local-time.mjs')))",
    ],
    bindings: [
      { name: 'modulePath', exact: ["const modulePath = join(ROOT, 'api/_compute/compute.mjs')"] },
    ],
    reason: 'resolves isolated MCP client packages from consumer/package.json and loads built compute/local-time handlers in consumer verification',
  }],
  ["scripts/people-identity-og-review.mjs", {
    exprs: [
      "import { PRINCIPAL_IDENTITIES } from '../docs/phase5/people-pilot/tools/principal-identities.mjs';",
      "import { sourceReviews } from '../docs/phase5/people-pilot/tools/source-reviews.mjs';",
    ],
    reason: 'reads SHA-256-pinned People pilot identity and source-review lists under docs/phase5/people-pilot/tools/ (no sky computation)',
  }],
  ["scripts/serve-ai-integrations.mjs", {
    exprs: ["import { STUDIO_HTML } from '../integrations/generated/chart-studio.mjs';"],
    reason: 'serves the generated chart-studio HTML bundle built from src/ai-tools/ for local preview',
  }],
  ["scripts/serve-chatgpt-gate.ts", {
    exprs: ["import { startGateServer } from '../tests/helpers/chatgpt-gate-server';"],
    reason: 'starts the SHA-256-pinned local ChatGPT gate verification server',
  }],
  ["scripts/sky-watch-preview.mjs", {
    exprs: [
      "import { configuredSkyWatch, createAiNodeHandler, runSkyWatchTick, digest } from '../integrations/generated/sky-watch.mjs';",
    ],
    reason: 'previews the generated sky-watch handler built from src/ai-tools/ by scripts/build-ai-integrations.mjs',
  }],
  ["scripts/validate-people-pilot.mjs", {
    exprs: ["import('../docs/phase5/people-pilot/tools/validate-pilot.mjs')"],
    reason: 'delegates to the SHA-256-pinned People pilot metadata validator in docs/phase5/people-pilot/tools/validate-pilot.mjs (no sky computation)',
  }],
  ["scripts/verify-developer-guide-browser.mjs", {
    exprs: [
      "import { findChromium, STABLE_CHROMIUM_ARGS } from '../tests/visual/browser.mjs';",
      "import { withPreview } from '../tests/visual/preview-server.mjs';",
    ],
    reason: 'uses the SHA-256-pinned Playwright Chromium and preview-server helpers to verify developer guide pages in browser',
  }],
  ["scripts/verify-developer-guide-examples.mjs", {
    exprs: [
      "import { findChromium } from '../tests/visual/browser.mjs';",
      "<script src=\"/browser-bundle.mjs\">",
      "import(pathToFileURL(join(scratch, 'contract.mjs')).href)",
      "import(pathToFileURL(hostedRuntime).href)",
    ],
    bindings: [
      { name: 'scratch', exact: ["const scratch = await mkdtemp(join(tmpdir(), 'zodiacs-developer-guides-'))"] },
      { name: 'hostedRuntime', exact: ["const hostedRuntime = resolve(root, 'api/_ai/runtime.mjs')"] },
    ],
    reason: 'uses the SHA-256-pinned Chromium helper, serves the temporary browser-example and mock JSON API fixtures, and loads transpiled API contract fixtures and built AI runtime to verify developer guide snippets',
  }],
  ["scripts/verify-developer-guide-python.mjs", {
    exprs: ["import(pathToFileURL(join(scratch, 'contract.mjs')).href)"],
    bindings: [
      { name: 'scratch', exact: ["const scratch = await mkdtemp(join(tmpdir(), 'zodiacs-python-guide-'))"] },
    ],
    reason: 'serves mock JSON API fixtures and loads transpiled API contract fixtures to verify Python developer guide snippets',
  }],
  ["scripts/write-phase1-build-receipt.mjs", {
    exprs: [
      "import { phase1TemplateSourceSha256, sha256 } from '../tests/visual/phase1-evidence-contract.mjs';",
    ],
    reason: 'uses the SHA-256-pinned Phase 1 evidence contract helper to write the build receipt',
  }],
  ["src/ai-tools/server.ts", {
    exprs: [
      "import { STUDIO_HTML } from '../../integrations/generated/chart-studio.mjs';",
      "import { FEATURES_HTML } from '../../integrations/generated/features.mjs';",
      "import { HOROSCOPES_HTML } from '../../integrations/generated/horoscopes.mjs';",
      "import { OCCASIONS_HTML } from '../../integrations/generated/occasions.mjs';",
      "import { READINGS_HTML } from '../../integrations/generated/readings.mjs';",
      "import { READINGS_SKY_EVENTS_HTML } from '../../integrations/generated/readings-sky-events.mjs';",
      "import { WIDGET_HTML } from '../../integrations/generated/sky-calendar.mjs';",
    ],
    reason: 'imports generated MCP widget HTML strings built from src/ai-tools/ by scripts/build-ai-integrations.mjs',
  }],
  ["src/ai-tools/studio/week-client.ts", {
    exprs: ["new Worker(url)"],
    bindings: [
      { name: 'url', exact: ["const url = URL.createObjectURL(new Blob([STUDIO_WEEK_WORKER], { type: 'text/javascript' }))"] },
    ],
    reason: 'spawns the build-inlined STUDIO_WEEK_WORKER blob bundled from src/ai-tools/studio/week-worker.ts by scripts/build-chart-studio.mjs',
  }],
  ["src/ai-tools/studio/window-client.ts", {
    exprs: ["new Worker(url)"],
    bindings: [
      { name: 'url', exact: ["const url = URL.createObjectURL(new Blob([STUDIO_WINDOW_WORKER], { type: 'text/javascript' }))"] },
    ],
    reason: 'spawns the build-inlined STUDIO_WINDOW_WORKER blob bundled from src/ai-tools/studio/window-worker.ts by scripts/build-chart-studio.mjs',
  }],
  ["src/ai-tools/watch/account.html", {
    exprs: ["<script src=\"/assets/account.js\">"],
    reason: 'loads the Sky Watch preview account client script bundled from src/ai-tools/watch/account-client.ts by scripts/build-sky-watch-preview.mjs',
  }],
  ["src/app.jsx", {
    exprs: [
      "import(SEARCH_UI_HREF)",
      "import('/assets/registry-token-chart.js')",
      "document.createElement('script')",
      "import('/assets/zodiac-cup.js')",
    ],
    bindings: [
      { name: 'script', exact: ["const script = document.createElement('script')", "member:script.src = '/assets/gallery.js'"] },
      { name: 'SEARCH_UI_HREF', exact: ["const SEARCH_UI_HREF = '/assets/search-ui.js?v=search-ranking-2'"] },
    ],
    reason: 'lazy-loads /assets/registry-token-chart.js, /assets/gallery.js, /assets/zodiac-cup.js (bundled from src/zodiac-cup/ by scripts/build-zodiac-cup.mjs, which imports only scripts/zodiac-cup-lib.mjs) and the site Search /assets/search-ui.js (from scripts/build-search-ui.mjs, the same file the site header loads) on demand, renders static sign-rail placeholder HTML, and spreads the static REGISTRY_AURA_PATH (/registry/collection/) onto the cabinet link',
  }],
  ["src/components/VisitNavigation.astro", {
    exprs: ["import(visitUrl)"],
    bindings: [
      { name: 'visitUrl', exact: [
        "import default from '../lib/profile/visit-navigation.js?url'",
        'define-vars:{{ visitUrl }}',
      ] },
    ],
    reason: 'loads the on-device visit handoff only on a personal navigation from the fixed local visit-navigation.js asset',
  }],
  ["src/components/ChartOpening.astro", {
    exprs: ["<script is:inline set:html={`(${markChartOpening.toString()})(${CHART_OPENING_LIMIT_MS});`}>"],
    bindings: [
      { name: 'markChartOpening', exact: ["import markChartOpening from '../lib/chart-opening'"] },
      { name: 'CHART_OPENING_LIMIT_MS', exact: ["import CHART_OPENING_LIMIT_MS from '../lib/chart-opening'"] },
    ],
    reason: 'injects the reviewed DOM-only marker that keeps the place of a chart opening from a link; it reads the address and one session entry, sets one attribute and loads nothing',
  }],
  ["src/components/EmailCaptureEnhancement.astro", {
    exprs: ["import(enhancementUrl)"],
    bindings: [
      { name: 'enhancementUrl', exact: [
        "import default from '../lib/email/capture-enhancement.js?url'",
        'define-vars:{{ enhancementUrl }}',
      ] },
    ],
    reason: 'loads the static ?url asset for src/lib/email/capture-enhancement.js in the browser',
  }],
  ["src/components/EmbedChart.astro", {
    exprs: ["<script is:inline data-zodiacs-widget-theme set:html={WIDGET_THEME_SCRIPT}>"],
    bindings: [
      { name: 'WIDGET_THEME_SCRIPT', exact: ["import WIDGET_THEME_SCRIPT from '../lib/widget-theme'"] },
    ],
    reason: 'injects the reviewed DOM-only embed widget theme script',
  }],
  ["src/components/EmbedMoon.astro", {
    exprs: ["<script is:inline data-zodiacs-widget-theme set:html={WIDGET_THEME_SCRIPT}>"],
    bindings: [
      { name: 'WIDGET_THEME_SCRIPT', exact: ["import WIDGET_THEME_SCRIPT from '../lib/widget-theme'"] },
    ],
    reason: 'injects the reviewed DOM-only embed widget theme script',
  }],
  ["src/components/EmbedSky.astro", {
    exprs: ["<script is:inline data-zodiacs-widget-theme set:html={WIDGET_THEME_SCRIPT}>"],
    bindings: [
      { name: 'WIDGET_THEME_SCRIPT', exact: ["import WIDGET_THEME_SCRIPT from '../lib/widget-theme'"] },
    ],
    reason: 'injects the reviewed DOM-only embed widget theme script',
  }],
  ["src/components/HoroscopeProgramPage.astro", {
    exprs: ["import.meta.glob<{ default: TransitCatalog }>('../data/transits-*.json', { eager: true })"],
    reason: 'loads static monthly JSON transit catalogs under src/data/ and renders static planet SVG glyphs',
  }],
  ["src/components/SiteFooter.astro", {
    exprs: [
      "<script is:inline data-guide-loader={GUIDE_LOADER_MARKER} set:html={guideLoaderSource(sectionLocale ? 'en' : locale, { carryPrompt: true })} />",
    ],
    bindings: [
      { name: 'guideLoaderSource', exact: ["import guideLoaderSource from '../lib/assistant/guide-loader.mjs'"] },
    ],
    reason: 'injects the reviewed Guide shell inline loader from guide-loader.mjs',
  }],
  ["src/components/SiteNav.astro", {
    exprs: [
      "<script is:inline set:html={`(${initProfileNavigation.toString()})();`} />",
      "import('/assets/search-ui.js?v=search-ranking-2')",
    ],
    bindings: [
      { name: 'initProfileNavigation', exact: ["import initProfileNavigation from '../lib/profile/navigation-avatar.mjs'"] },
    ],
    reason: 'spreads static hreflang/title attributes on the brand link, injects the reviewed DOM-only header profile avatar initializer, and lazy-loads built /assets/search-ui.js (from scripts/build-search-ui.mjs)',
  }],
  ["src/components/localized/LocalizedToday.astro", {
    exprs: ["import.meta.glob<{ default: TransitCatalog }>('../../data/transits-*.json', { eager: true })"],
    reason: 'loads static monthly JSON transit catalogs under src/data/, spreads static hreflang/title attributes on English fallback links, and renders static planet and aspect SVG glyphs',
  }],
  ["src/components/localized/today-copy-registry.ts", {
    exprs: [
      "import.meta.glob<Record<string, DailyCopySet>>(\n  ['../../lib/locale-expansion/daily-copy/fr.ts', '../../lib/locale-expansion/daily-copy/it.ts', '../../lib/locale-expansion/daily-copy/ru.ts'],\n  { eager: true },\n)",
    ],
    reason: 'loads localized daily copy modules under src/lib/locale-expansion/daily-copy/',
  }],
  ["src/exchange/tape.mjs", {
    exprs: ["document.createElement(tag)"],
    reason: 'UI table-row helper creating static table tags only',
  }],
  ["src/exchange/terminal.mjs", {
    exprs: ["document.createElement(tag)"],
    reason: 'UI terminal helper creating static layout/control tags only',
  }],
  ["src/islands/calculator-receipt.ts", {
    exprs: ["typeof Worker", "new Worker(import.meta.url, { type: 'module' })"],
    reason: 'checks for worker support and runs this exact ES module once in a dedicated worker, sharing the same compiled receipt and natal calculation as the page',
  }],
  ["src/islands/DeveloperDemo.tsx", {
    exprs: ["import(/* @vite-ignore */ PLAYGROUND_ENGINE_PATH)"],
    bindings: [
      { name: 'PLAYGROUND_ENGINE_PATH', exact: ["import PLAYGROUND_ENGINE_PATH from '../lib/developer-playground'"] },
      { file: 'src/lib/developer-playground.ts', name: 'PLAYGROUND_ENGINE_PATH', exact: ["const PLAYGROUND_ENGINE_PATH = '/developers/playground/engine.mjs'"] },
    ],
    reason: 'loads built /developers/playground/engine.mjs from src/lib/compute-api/playground.ts',
  }],
  ["src/islands/DeveloperPlayground.tsx", {
    exprs: ["import(/* @vite-ignore */ PLAYGROUND_ENGINE_PATH)"],
    bindings: [
      { name: 'PLAYGROUND_ENGINE_PATH', exact: ["import PLAYGROUND_ENGINE_PATH from '../lib/developer-playground'"] },
      { file: 'src/lib/developer-playground.ts', name: 'PLAYGROUND_ENGINE_PATH', exact: ["const PLAYGROUND_ENGINE_PATH = '/developers/playground/engine.mjs'"] },
    ],
    reason: 'loads built /developers/playground/engine.mjs from src/lib/compute-api/playground.ts',
  }],
  ["src/islands/MoonJournalReminder.tsx", {
    exprs: ["navigator.serviceWorker.register('/sw.js', { scope: '/' })"],
    reason: 'registers the site service worker /sw.js built by scripts/build-service-worker.mjs for push reminders',
  }],
  ["src/islands/PushOptIn.tsx", {
    exprs: ["navigator.serviceWorker.register('/sw.js', { scope: '/' })"],
    reason: 'registers the site service worker /sw.js built by scripts/build-service-worker.mjs for push notifications',
  }],
  ["src/layouts/Base.astro", {
    exprs: [
      "<script is:inline set:html={PROFILE_ACCESS_HEAD_SCRIPT} />",
      "<script is:inline data-profile-access-loader set:html={accountAccessLoader} />",
      "navigator.serviceWorker",
      "import('/assets/webmcp-register.js?v=calculators-1')",
      "document.createElement('script')",
      "document.createElement('script')",
      "navigator.serviceWorker.register('/sw.js', { scope: '/' })",
    ],
    bindings: [
      { name: 'PROFILE_ACCESS_HEAD_SCRIPT', exact: ["import PROFILE_ACCESS_HEAD_SCRIPT from '../lib/account-v2/profile-access-page'"] },
      { name: 'accountAccessLoader', exact: ["const accountAccessLoader = accountSyncV2Enabled && !accountAccessEager\n  ? pageProfileAccessLoader(import.meta.env.DEV, import.meta.env.PUBLIC_SUPABASE_URL, props.path === '/')\n  : null"] },
    ],
    reason: 'loads built /assets/webmcp-register.js (from src/lib/webmcp/register.ts), reviewed Plausible analytics, hardened /_vercel/insights/script.js web analytics, account-sync presence loader, and /sw.js service worker, whose presence decides the typeface of a phone’s later visits',
  }],
  ["src/lib/assistant/guide-bootstrap.ts", {
    exprs: ["import(DRAWER_MODULE_HREF)"],
    bindings: [
      { name: 'DRAWER_MODULE_HREF', exact: ["const DRAWER_MODULE_HREF = '/assets/assistant-drawer.js?v=icon-guide-5'"] },
    ],
    reason: 'loads built /assets/assistant-drawer.js from src/lib/assistant/open-assistant.ts',
  }],
  ["src/lib/assistant/open-assistant.ts", {
    exprs: ["document.createElement(part.kind)"],
    reason: 'renders parsed markdown inline emphasis tags (strong/em only) into DOM nodes',
  }],
  ["src/lib/events/catalog.ts", {
    exprs: ["import.meta.glob('../../data/transits-*.json', { eager: true })"],
    reason: 'loads static monthly JSON transit catalogs under src/data/',
  }],
  ["src/lib/events/interpretations.ts", {
    exprs: ["import.meta.glob('../../data/transits-*.json', { eager: true })"],
    reason: 'loads static monthly JSON transit catalogs under src/data/',
  }],
  ["src/lib/horoscopes.ts", {
    exprs: [
      "import.meta.glob<{ default: TransitFile }>(\n  '../data/transits-*.json',\n  { eager: true },\n)",
    ],
    reason: 'loads static monthly JSON transit catalogs under src/data/',
  }],
  ["src/lib/locale-expansion/horoscope/modules.ts", {
    exprs: [
      "import.meta.glob<Record<string, HoroscopeLocaleModule>>(\n  ['./es.ts', './pt.ts', './fr.ts', './it.ts', './ru.ts'],\n  { eager: true },\n)",
    ],
    reason: 'loads localized horoscope copy modules under src/lib/locale-expansion/horoscope/',
  }],
  ["src/lib/locale-expansion/horoscope/month.ts", {
    exprs: [
      "import.meta.glob<string>('../../../content/horoscopes/*.mdx', {\n  eager: true, query: '?raw', import: 'default',\n})",
    ],
    reason: 'loads raw MDX text for monthly horoscopes under src/content/horoscopes/',
  }],
  ["src/lib/locale-expansion/lunation/modules.ts", {
    exprs: [
      "import.meta.glob<Record<string, LunationCopy>>(['./es.ts', './pt.ts', './fr.ts', './it.ts', './ru.ts'], { eager: true })",
    ],
    reason: 'loads localized lunation copy modules under src/lib/locale-expansion/lunation/',
  }],
  ["src/lib/locale-expansion/zodiac-dates/modules.ts", {
    exprs: [
      "import.meta.glob<Record<string, ZodiacDatesCopy>>(['./es.ts', './pt.ts', './fr.ts', './it.ts', './ru.ts'], { eager: true })",
    ],
    reason: 'loads localized zodiac-dates copy modules under src/lib/locale-expansion/zodiac-dates/',
  }],
  ["src/lib/share-cards/cards.ts", {
    exprs: [
      "import.meta.glob<Record<string, BigThreeLines>>('./big-three-lines/{en,es,pt,fr,it}.ts', { eager: true })",
    ],
    reason: 'loads localized Big Three share-card copy modules under src/lib/share-cards/big-three-lines/',
  }],
  ["src/lib/today/cards.mjs", {
    exprs: ['import(send.src)'],
    bindings: [
      { name: 'send', exact: ['const send = data.send'] },
    ],
    reason: 'on the tap of Send today\'s card, loads the static ?url asset for src/lib/today/send-card.js (no imports; DOM, fetch and the Web Share API only), whose address src/pages/today/index.astro writes into the page\'s cards data',
  }],
  ["src/components/TodayMoon.astro", {
    exprs: ['import(/* @vite-ignore */ faceUrl)'],
    bindings: [
      { name: 'faceUrl', exact: ["import default from '../lib/today/moon-face.js?url'", 'const faceUrl = root.dataset.moonFace!'] },
    ],
    reason: 'once Today is at rest or a finger comes down on its Moon, loads the static ?url asset for src/lib/today/moon-face.js (no imports; draws on a canvas), whose address the component writes into its own markup',
  }],
  ["src/lib/webmcp/register.ts", {
    exprs: ["import(/* @vite-ignore */ CALCULATOR_RUNTIME_URL)"],
    bindings: [
      { name: 'CALCULATOR_RUNTIME_URL', exact: ["import CALCULATOR_RUNTIME_URL from './calculator-tools'"] },
      { file: 'src/lib/webmcp/calculator-tools.ts', name: 'CALCULATOR_RUNTIME_URL', exact: ["const CALCULATOR_RUNTIME_URL = '/assets/webmcp-calculators.js?v=calculators-1'"] },
    ],
    reason: 'loads built /assets/webmcp-calculators.js from src/lib/webmcp/calculator-runtime.ts',
  }],
  ["src/pages/birth-chart/index.astro", {
    exprs: ["<script slot=\"head\" is:inline set:html={SAVED_RESULT_FORWARD} />"],
    bindings: [
      { name: 'SAVED_RESULT_FORWARD', exact: ["import SAVED_RESULT_FORWARD from '../../lib/profile/saved-result-link'"] },
    ],
    reason: 'injects the reviewed DOM-only saved-result hash forwarder and static story CSS',
  }],
  ["src/pages/compatibility/[pair]/index.astro", {
    exprs: ["<script slot=\"head\" is:inline set:html={SAVED_RESULT_FORWARD} />"],
    bindings: [
      { name: 'SAVED_RESULT_FORWARD', exact: ["import SAVED_RESULT_FORWARD from '../../../lib/profile/saved-result-link'"] },
    ],
    reason: 'injects the reviewed DOM-only saved-result hash forwarder',
  }],
  ["src/pages/compatibility/index.astro", {
    exprs: [
      "<script slot=\"head\" is:inline set:html={SAVED_RESULT_FORWARD} />",
      "<script is:inline set:html={COMPAT_MY_SIGN_SCRIPT} />",
    ],
    bindings: [
      { name: 'SAVED_RESULT_FORWARD', exact: ["import SAVED_RESULT_FORWARD from '../../lib/profile/saved-result-link'"] },
      { name: 'COMPAT_MY_SIGN_SCRIPT', exact: ["import COMPAT_MY_SIGN_SCRIPT from '../../lib/compat-my-sign'"] },
    ],
    reason: 'injects the reviewed DOM-only saved-result hash forwarder and compatibility sign-highlight helper',
  }],
  ["src/pages/data/daily-publication.json.ts", {
    exprs: [
      "import.meta.glob('../../data/transits-*.json', {\n  eager: true,\n  import: 'default',\n})",
    ],
    reason: 'loads static monthly JSON transit catalogs under src/data/',
  }],
  ["src/pages/developers/index.astro", {
    exprs: ["import.meta.glob('../../data/transits-*.json')"],
    reason: 'enumerates monthly JSON transit filenames under src/data/',
  }],
  ["src/pages/developers/precision-preview/index.astro", {
    exprs: ["<script type=\"module\" src=\"/precision-preview/app.mjs\">"],
    reason: 'loads the standalone public/precision-preview/app.mjs built by scripts/build-precision-preview.mjs outside the Astro bundle',
  }],
  ["src/pages/horoscopes/index.astro", {
    exprs: ["<script slot=\"head\" is:inline set:html={SAVED_RESULT_FORWARD} />"],
    bindings: [
      { name: 'SAVED_RESULT_FORWARD', exact: ["import SAVED_RESULT_FORWARD from '../../lib/profile/saved-result-link'"] },
    ],
    reason: 'injects the reviewed DOM-only saved-result hash forwarder',
  }],
  ["src/pages/index.astro", {
    exprs: [
      "<script slot=\"head\" is:inline set:html={INSTALLED_LAUNCH_SCRIPT} />",
      "<script slot=\"head\" is:inline set:html={FIRST_VISIT_SCRIPT} />",
    ],
    bindings: [
      { name: 'INSTALLED_LAUNCH_SCRIPT', exact: ["import INSTALLED_LAUNCH_SCRIPT from '../home/installed-launch.mjs'"] },
      { name: 'FIRST_VISIT_SCRIPT', exact: ["import FIRST_VISIT_SCRIPT from '../home/first-visit.mjs'"] },
    ],
    reason: 'injects two reviewed DOM-only scripts that load no module: the launch hand-off that sends an installed app\'s launch at / on to /today/ (ZOD-465), and the first-visit marker (ZOD-470) that reads two saved-sign keys and the names of this tab\'s session keys, and sets one attribute',
  }],
  ["src/pages/occasions/index.astro", {
    exprs: ["<script slot=\"head\" is:inline set:html={SAVED_RESULT_FORWARD} />"],
    bindings: [
      { name: 'SAVED_RESULT_FORWARD', exact: ["import SAVED_RESULT_FORWARD from '../../lib/profile/saved-result-link'"] },
    ],
    reason: 'injects the reviewed DOM-only saved-result hash forwarder',
  }],
  ["src/pages/today/index.astro", {
    exprs: [
      "import.meta.glob<{ default: TransitCatalog }>('../../data/transits-*.json', { eager: true })",
      "<script type=\"module\" is:inline set:html={`${todayCardsScript}\\nbootTodayCards(document, window);`}>",
    ],
    bindings: [
      { name: 'todayCardsScript', exact: ["import default from '../../lib/today/cards.mjs?raw'"] },
    ],
    reason: 'loads static monthly JSON transit catalogs under src/data/, renders static planet and aspect SVG glyphs, and inlines src/lib/today/cards.mjs (Today\'s cards: no imports, DOM, Intl and localStorage only) as text',
  }],
  ["src/precision-preview/app.src.mjs", {
    exprs: ["new Worker(new URL('./worker.mjs', import.meta.url), { type: 'module' })"],
    reason: 'spawns built public/precision-preview/worker.mjs (tracked in coherence-ledger.json) and renders HTML-escaped result tables',
  }],
  ["src/trade/ultra.mjs", {
    exprs: [
      "globalThis[VENUE_GATE_KEY]",
      "globalThis[VENUE_GATE_KEY]",
      "globalThis[VENUE_GATE_KEY]",
    ],
    bindings: [
      { name: 'VENUE_GATE_KEY', exact: ["const VENUE_GATE_KEY = Symbol.for('zodiacs.registry.jupiter-request-gate')"] },
    ],
    reason: 'reads and stores the process-wide Symbol-keyed venue request gate on globalThis',
  }],
  ["src/trade/view.mjs", {
    exprs: ["document.createElement(tag)"],
    reason: 'UI helper creating static trade-panel tags only',
  }],
]);

/** Relative, root-relative, tsconfig paths/baseUrl, and package browser-remapped targets as repo paths without extension. */
function resolvedFrom(path, specifier, repoRoot = root) {
  return resolveRepoModules(path, specifier, repoRoot).map((hit) => hit.rel.replace(/\.(?:[cm]?[jt]sx?)$/u, ''));
}

async function scanFiles(files, scanOpts = {}) {
  return Promise.all(
    files.map(async (file) => ({ ...file, ...(await scanModule(file, scanOpts)) })),
  );
}

async function bypassesFromScanned(scannedFiles, repoRoot = root) {
  const rows = new Map();
  for (const { path, references } of scannedFiles) {
    const kinds = [];
    if (await importsAstronomyEngine(references)) kinds.push('astronomy-engine');
    const lite = references.filter(({ specifier }) => resolvedFrom(path, specifier, repoRoot).includes(LITE));
    const values = lite.filter(({ typeOnly, assetOnly }) => !typeOnly && !assetOnly);
    if (values.length > 0) {
      const computes = values.some(({ names }) => names === null || names.some((name) => !LITE_CLASSIFIERS.has(name)));
      kinds.push(computes ? 'lite-ephemeris' : 'lite-classifier');
    }
    if (kinds.length > 0) rows.set(path, kinds);
  }
  return rows;
}

function engineEntryImporters(scannedFiles, keys) {
  const entry = (key) => (key === '.' ? '@zodiacs/engine' : `@zodiacs/engine/${key.slice(2)}`);
  const byName = new Map(keys.map((key) => [entry(key), key]));
  const importers = Object.fromEntries(keys.map((key) => [key, new Set()]));
  const unknown = [];
  for (const { path, references } of scannedFiles) {
    for (const { specifier, resolvedPackage } of references) {
      const clean = resolvedPackage ?? stripSpecifierQuery(specifier);
      if (clean !== '@zodiacs/engine' && !clean.startsWith('@zodiacs/engine/')) continue;
      const key = byName.get(clean);
      if (key) importers[key].add(path);
      else unknown.push(`${path}: ${specifier}`);
    }
  }
  return { importers, unknown };
}

async function bypassesIn(files) {
  return bypassesFromScanned(await scanFiles(files));
}

async function opaqueIn(files) {
  const out = new Map();
  for (const { path, opaqueLoads } of await scanFiles(files)) {
    if (opaqueLoads.length > 0) out.set(path, opaqueLoads.map(({ kind }) => kind));
  }
  return out;
}

const scannedPathSet = new Set(sources.map(({ path }) => path));
const scanned = await scanFiles(sources, { scannedFiles: scannedPathSet });

async function bypassesOnDisk() {
  return bypassesFromScanned(scanned);
}

describe('the engine coherence ledger', () => {
  it('is a well-formed record of the installed engine', () => {
    expect(ledger.schema).toBe('zodiacs.engine-coherence-ledger.v1');
    expect(ledger.measuredOn).toMatch(/^\d{4}-\d{2}-\d{2}$/u);
    expect(ledger.engineVersion).toBe(json('node_modules/@zodiacs/engine/package.json').version);
    const paths = ledger.bypasses.map(({ path }) => path);
    expect(new Set(paths).size, 'one row per module').toBe(paths.length);
    for (const row of ledger.bypasses) {
      expect(Object.keys(row).sort(), row.path).toEqual(['kind', 'path', 'reason', 'tolerance', 'verifiedBy']);
      expect(KINDS.has(row.kind), `${row.path}: kind ${row.kind}`).toBe(true);
      expect(row.reason, row.path).toMatch(/\S/u);
      if (row.kind === 'lite-classifier') expect(row.tolerance, row.path).toBeNull();
      else expect(row.tolerance, row.path).toMatch(/\S/u);
    }
    for (const item of ledger.deferred) {
      expect(Object.keys(item).sort(), item.id).toEqual(['closingCondition', 'id', 'summary']);
      expect(item.id).toMatch(/^[a-z0-9.-]+$/u);
    }
    expect(new Set(ledger.deferred.map(({ id }) => id)).size).toBe(ledger.deferred.length);
    expect(JSON.stringify(ledger), 'no em or en dashes').not.toMatch(/[\u2013\u2014]/u);
  });

  it('names checks that exist for every row', () => {
    for (const row of ledger.bypasses) {
      expect(existsSync(resolve(root, row.path)), row.path).toBe(true);
      expect(row.verifiedBy.length, row.path).toBeGreaterThan(0);
      for (const check of row.verifiedBy) expect(existsSync(resolve(root, check)), `${row.path}: ${check}`).toBe(true);
    }
  });

  it('lists every module that computes on astronomy-engine or the light series, and no other', async () => {
    const liteExports = exportedRuntimeNames({ path: 'src/lib/engine/lite.ts', text: read('src/lib/engine/lite.ts') });
    for (const name of LITE_EPHEMERIS) expect(LITE_CLASSIFIERS.has(name), `${name} in both sets`).toBe(false);
    expect(
      [...LITE_EPHEMERIS, ...LITE_CLASSIFIERS].sort(),
      'classify every new runtime export of src/lib/engine/lite.ts into LITE_EPHEMERIS or LITE_CLASSIFIERS',
    ).toEqual(liteExports);
    const onDisk = await bypassesOnDisk();
    const mixed = [...onDisk].filter(([, kinds]) => kinds.length > 1).map(([path, kinds]) => `${path} (${kinds.join(', ')})`);
    expect(mixed, 'a module cannot combine multiple bypass kinds under one ledger row').toEqual([]);
    const listed = new Map(ledger.bypasses.filter(({ kind }) => kind !== 'custom-ephemeris').map(({ path, kind }) => [path, kind]));
    const unlisted = [...onDisk]
      .filter(([path, kinds]) => kinds.length !== 1 || listed.get(path) !== kinds[0])
      .map(([path, kinds]) => `${path} (${kinds.join(', ')})`);
    const stale = [...listed]
      .filter(([path, kind]) => !(onDisk.get(path)?.length === 1 && onDisk.get(path)[0] === kind))
      .map(([path, kind]) => `${path} (${kind})`);
    expect(unlisted, 'add a row to docs/engine/coherence-ledger.json').toEqual([]);
    expect(stale, 'remove or correct the row in docs/engine/coherence-ledger.json').toEqual([]);
    expect([...onDisk.values()].filter((kinds) => kinds.includes('astronomy-engine')).length).toBeGreaterThan(5);
  });

  it('reviews every dynamic, indirect, glob or code-eval loader under api/, scripts/ and src/', async () => {
    const onDisk = new Map(
      scanned
        .filter(({ opaqueLoads }) => opaqueLoads.length > 0)
        .map(({ path, opaqueLoads }) => [path, opaqueLoads.map(({ expr }) => expr)]),
    );
    expect([...onDisk.keys()].sort(), 'review new or removed dynamic/opaque loaders in REVIEWED_OPAQUE_LOADS').toEqual(
      [...REVIEWED_OPAQUE_LOADS.keys()].sort(),
    );
    const bindingNamesByFile = new Map();
    for (const [path, { bindings = [] }] of REVIEWED_OPAQUE_LOADS) {
      for (const { file = path, name } of bindings) {
        let names = bindingNamesByFile.get(file);
        if (!names) {
          names = new Set();
          bindingNamesByFile.set(file, names);
        }
        names.add(name);
      }
    }
    const defsByFile = new Map(
      await Promise.all(
        [...bindingNamesByFile.entries()].map(async ([file, names]) => [
          file,
          await bindingDefinitionsMany({ path: file, text: read(file) }, names),
        ]),
      ),
    );
    for (const [path, { exprs, bindings = [], reason }] of REVIEWED_OPAQUE_LOADS) {
      expect(reason, path).toMatch(/\S/u);
      expect(onDisk.get(path), `${path}: dynamic loader expression changed; re-verify it cannot load astronomy-engine or src/lib/engine/lite`).toEqual(exprs);
      for (const { file = path, name, exact, sha256 } of bindings) {
        const defs = defsByFile.get(file).get(name);
        if (sha256) {
          const actual = createHash('sha256').update(JSON.stringify(defs)).digest('hex');
          expect(actual, `${file} (${name}): opaque loader target binding changed; re-verify before updating REVIEWED_OPAQUE_LOADS`).toBe(sha256);
        } else {
          expect(defs, `${file} (${name}): opaque loader target binding changed; re-verify before updating REVIEWED_OPAQUE_LOADS`).toEqual(exact);
        }
      }
    }
  }, 30_000);

  it('reads static runtime imports from the syntax tree and flags dynamic, indirect or glob loaders as opaque', async () => {
    expect(await importsAstronomyEngine({ path: 'doc.ts', text: "const note = \"require('astronomy-engine')\";" })).toBe(false);
    expect(await importsAstronomyEngine({ path: 'doc.ts', text: "// import { MakeTime } from 'astronomy-engine';" })).toBe(false);
    // Under verbatimModuleSyntax, inline `import { type X }` emits a runtime `import {}` side-effect load;
    // only declaration-level `import type` is erased.
    expect(await importsAstronomyEngine({ path: 'types.ts', text: "import { type AstroTime } from 'astronomy-engine';" })).toBe(true);
    expect(await importsAstronomyEngine({ path: 'types.ts', text: "import type { AstroTime } from 'astronomy-engine';" })).toBe(false);
    expect(await importsAstronomyEngine({ path: 'src/lib/direct-nm.ts', text: "import '../../node_modules/astronomy-engine/astronomy.js';" })).toBe(true);
    expect(await importsAstronomyEngine({ path: 'src/lib/root-nm.ts', text: "import '/node_modules/astronomy-engine/esm/astronomy.js';" })).toBe(true);
    expect(await importsAstronomyEngine({ path: 'src/run.ts', text: "import 'astronomy-engine?v=1';" })).toBe(true);
    expect(await importsAstronomyEngine({ path: 'src/run.ts', text: "import 'astronomy-engine?raw=0';" })).toBe(true);
    expect(await importsAstronomyEngine({ path: 'src/run.ts', text: "import 'astronomy-engine?url=0';" })).toBe(true);
    expect(await importsAstronomyEngine({ path: 'src/run.ts', text: "import workerUrl from 'astronomy-engine?worker&url';" })).toBe(true);
    expect(await importsAstronomyEngine({ path: 'src/run.ts', text: "import workerUrl from 'astronomy-engine?sharedworker&url';" })).toBe(true);
    // Only unambiguously Vite-only modules (.astro, .mdx, src/pages/) treat ?raw/?url
    // as asset-only; esbuild panels (.tsx/.jsx) and dual-env src/ modules flag them.
    expect(await importsAstronomyEngine({ path: 'src/pages/run.ts', text: "import raw from 'astronomy-engine?raw';" })).toBe(false);
    expect(await importsAstronomyEngine({ path: 'src/pages/run.ts', text: "import raw from 'astronomy-engine?v=1&raw';" })).toBe(false);
    expect(await importsAstronomyEngine({ path: 'src/pages/run.astro', text: "---\nimport url from 'astronomy-engine?url';\n---\n<div>{url}</div>" })).toBe(false);
    expect(await importsAstronomyEngine({ path: 'src/run.ts', text: "import raw from 'astronomy-engine?raw';" })).toBe(true);
    expect(await importsAstronomyEngine({ path: 'src/run.ts', text: "import url from 'astronomy-engine?url';" })).toBe(true);
    expect(await importsAstronomyEngine({ path: 'src/ai-tools/horoscope/app.tsx', text: "import url from 'astronomy-engine?url';\nexport const C = () => <div>{url}</div>;" })).toBe(true);
    expect(await importsAstronomyEngine({ path: 'src/ai-tools/horoscope/app.tsx', text: "import raw from 'astronomy-engine?raw';\nexport const C = () => <div>{raw}</div>;" })).toBe(true);
    const panelUrlQueryScan = await scanModule({
      path: 'src/ai-tools/horoscope/app.tsx',
      text: "import url from 'astronomy-engine?url';\nexport const C = () => <div>{url}</div>;",
    });
    expect(panelUrlQueryScan.opaqueLoads.map((o) => o.kind)).toContain('ambiguous-asset-query');
    const panelCssRawScan = await scanModule({
      path: 'src/islands/panel.tsx',
      text: "import css from './panel.css?raw';\nexport const C = () => <style>{css}</style>;",
    });
    expect(panelCssRawScan.opaqueLoads).toEqual([]);
    expect(await importsAstronomyEngine({ path: 'scripts/run.mjs', text: "import 'astronomy-engine?raw';" })).toBe(true);
    expect(await importsAstronomyEngine({ path: 'scripts/run.mjs', text: "import 'astronomy-engine?url';" })).toBe(true);
    expect(await importsAstronomyEngine({ path: 'api/run.ts', text: "import 'astronomy-engine?raw';" })).toBe(true);
    expect(await importsAstronomyEngine({ path: 'src/run.cjs', text: "require('astronomy-engine?raw');" })).toBe(true);
    expect(await importsAstronomyEngine({ path: 'src/pages/js-script.astro', text: "<script type=\"text/javascript\">import('astronomy-engine');</script>" })).toBe(true);
    expect(await importsAstronomyEngine({ path: 'src/pages/expr-mod-script.astro', text: "<script type={'module'}>import('astronomy-engine');</script>" })).toBe(true);
    expect(await importsAstronomyEngine({ path: 'src/islands/entity-type-script.tsx', text: "export const C = () => <script type=\"&#116;ext/javascript\">{\"import('astronomy-engine');\"}</script>;" })).toBe(true);
    expect(await importsAstronomyEngine({ path: 'src/islands/entity-hex-type.tsx', text: "export const C = () => <script type=\"&#x6d;odule\">{\"import('astronomy-engine');\"}</script>;" })).toBe(true);
    expect(await importsAstronomyEngine({ path: 'src/islands/expr-entity-type.tsx', text: "export const C = () => <script type={'&#116;ext/javascript'}>{\"import('astronomy-engine');\"}</script>;" })).toBe(false);
    expect(await importsAstronomyEngine({ path: 'src/pages/plain-text-script.astro', text: "<script type=\"text/plain\">import 'astronomy-engine';</script>" })).toBe(false);
    expect(await importsAstronomyEngine({ path: 'src/content/post.mdx', text: "---\ntitle: t\n---\n<script type=\"module\">import('astronomy-engine');</script>" })).toBe(true);
    expect(await importsAstronomyEngine({ path: 'src/lib/jsdoc.mjs', text: "/** @typedef {import('astronomy-engine').AstroTime} T */\nexport const ok = 1;" })).toBe(false);
    expect(await importsAstronomyEngine({ path: 'src/types/ambient.d.ts', text: "declare module 'foo' { import type { AstroTime } from 'astronomy-engine'; }" })).toBe(false);
    expect(await importsAstronomyEngine({ path: 'src/pages/inline-raw-ae.astro', text: "<script is:inline>import('astronomy-engine?raw');</script>" })).toBe(true);
    expect(await importsAstronomyEngine({ path: 'src/pages/dyn-type-body.astro', text: "<script type={Astro.props.scriptType}>import('astronomy-engine');</script>" })).toBe(true);
    expect(await importsAstronomyEngine({ path: 'src/pages/spread-body.astro', text: "<script {...props}>import('astronomy-engine');</script>" })).toBe(true);
    expect(await importsAstronomyEngine({ path: 'src/pages/mixed-case-script.astro', text: "<sCrIpT is:inline>import('astronomy-engine');</sCrIpT>" })).toBe(true);
    expect(await importsAstronomyEngine({ path: 'src/pages/upper-script-component.astro', text: "<SCRIPT is:inline>import('astronomy-engine');</SCRIPT>" })).toBe(false);
    const backtrackStart = performance.now();
    const adversarialImport = `import ${'/* comment */ '.repeat(200)}'ordinary-package';`;
    expect(await importsAstronomyEngine({ path: 'src/lib/comment-run.ts', text: adversarialImport })).toBe(false);
    expect(performance.now() - backtrackStart).toBeLessThan(100);
    expect(await importsAstronomyEngine({ path: 'heritage.ts', text: "class C extends factory(await import('astronomy-engine'))<import('@zodiacs/engine').Chart> {}" })).toBe(true);
    expect((await referencesOf({ path: 'heritage.ts', text: "class C extends factory(await import('astronomy-engine'))<import('@zodiacs/engine').Chart> {}" })).map(({ specifier, typeOnly }) => [specifier, typeOnly])).toEqual([['astronomy-engine', false], ['@zodiacs/engine', true]]);
    expect(await importsAstronomyEngine({ path: 'instantiation.ts', text: "const make = factory(await import('astronomy-engine'))<import('@zodiacs/engine').Chart>;" })).toBe(true);
    expect((await referencesOf({ path: 'instantiation.ts', text: "const make = factory(await import('astronomy-engine'))<import('@zodiacs/engine').Chart>;" })).map(({ specifier, typeOnly }) => [specifier, typeOnly])).toEqual([['astronomy-engine', false], ['@zodiacs/engine', true]]);
    expect(await importsAstronomyEngine({ path: 'heritage.ts', text: "interface I extends Base<import('astronomy-engine').AstroTime> {}" })).toBe(false);
    expect(await importsAstronomyEngine({ path: 'types.ts', text: "export type T = import('astronomy-engine').AstroTime;" })).toBe(false);
    expect(await importsAstronomyEngine({ path: 'types.ts', text: "type EngineGeo = typeof import('@zodiacs/engine/geo');" })).toBe(false);
    expect((await referencesOf({ path: 'types.ts', text: "type EngineGeo = typeof import('@zodiacs/engine/geo');" })).map(({ specifier, typeOnly }) => [specifier, typeOnly])).toEqual([['@zodiacs/engine/geo', true]]);
    const syntheticEntries = engineEntryImporters(
      await scanFiles([
        { path: 'src/a.ts', text: "import '@zodiacs/engine?v=1';" },
        { path: 'src/b.ts', text: "import { bodyLongitude } from '@zodiacs/engine/internal?v=1';" },
        { path: 'src/c.ts', text: "type EngineGeo = typeof import('@zodiacs/engine/geo');" },
        { path: 'src/d.ts', text: "export const mods = import.meta.glob<import('@zodiacs/engine/geo').City>('./data/*.json');" },
        { path: 'src/e.mjs', text: "/** @typedef {import('@zodiacs/engine/timing').TimingResult} T */\nexport const ok = 1;" },
        { path: 'src/f.mjs', text: "/** @import { City } from '@zodiacs/engine/geo' */\nexport const ok = 1;" },
        { path: 'src/g.d.ts', text: "declare module 'custom' { import type { Chart } from '@zodiacs/engine'; }" },
      ]),
      ['.', './internal', './geo', './timing'],
    );
    expect(syntheticEntries.unknown).toEqual([]);
    expect([...syntheticEntries.importers['.']]).toEqual(['src/a.ts', 'src/g.d.ts']);
    expect([...syntheticEntries.importers['./internal']]).toEqual(['src/b.ts']);
    expect([...syntheticEntries.importers['./geo']]).toEqual(['src/c.ts', 'src/d.ts', 'src/f.mjs']);
    expect([...syntheticEntries.importers['./timing']]).toEqual(['src/e.mjs']);
    expect(await importsAstronomyEngine({ path: 'run.ts', text: "import { type AstroTime, MakeTime } from 'astronomy-engine';" })).toBe(true);
    expect(await importsAstronomyEngine({ path: 'run.cts', text: "import Astronomy = require('astronomy-engine');" })).toBe(true);
    expect(await importsAstronomyEngine({ path: 'types.cts', text: "import type Astronomy = require('astronomy-engine');" })).toBe(false);
    expect(await importsAstronomyEngine({ path: 'run.mjs', text: "const ae = require('astronomy-engine');" })).toBe(true);
    expect(await importsAstronomyEngine({ path: 'run.cjs', text: "const ae = module.require('astronomy-engine');" })).toBe(true);
    expect(await importsAstronomyEngine({ path: 'run.mjs', text: "import { createRequire } from 'node:module'; const require = createRequire(import.meta.url); require('astronomy-engine');" })).toBe(true);
    expect(await importsAstronomyEngine({ path: 'run.mjs', text: "import { createRequire } from 'node:module'; createRequire(import.meta.url)('astronomy-engine');" })).toBe(true);
    expect(await importsAstronomyEngine({ path: 'run.mjs', text: "const ae = await import('astronomy-engine');" })).toBe(true);
    expect(await importsAstronomyEngine({ path: 'run.mjs', text: "const ae = await import(('astronomy-engine'));" })).toBe(true);
    expect(await importsAstronomyEngine({ path: 'run.ts', text: "const ae = await import('astronomy-engine' as const);" })).toBe(true);
    expect(await importsAstronomyEngine({ path: 'run.cjs', text: "switch (x) { case require('astronomy-engine').name: break; }" })).toBe(true);
    expect(await importsAstronomyEngine({ path: 'run.cjs', text: "const { backend = require('astronomy-engine') } = {};" })).toBe(true);
    expect(await importsAstronomyEngine({ path: 'run.cjs', text: "class C { [require('astronomy-engine').Body.Sun]() {} }" })).toBe(true);
    expect(await importsAstronomyEngine({ path: 'build.cts', text: "declare const require: NodeRequire; require('astronomy-engine');" })).toBe(true);
    expect(await importsAstronomyEngine({ path: 'build.cts', text: "declare function require(id: string): any; require('astronomy-engine');" })).toBe(true);
    expect(await importsAstronomyEngine({ path: 'page.astro', text: "\uFEFF---\nimport { MakeTime } from 'astronomy-engine';\n---\n<div />" })).toBe(true);
    expect(await importsAstronomyEngine({ path: 'page.astro', text: "<div>{(await import('astronomy-engine')).MakeTime(new Date()).ut}</div>" })).toBe(true);
    expect(await importsAstronomyEngine({ path: 'page.astro', text: "<div data-x={(await import('astronomy-engine')).MakeTime(new Date()).ut} />" })).toBe(true);
    expect(await importsAstronomyEngine({ path: 'page.astro', text: "<div>import('astronomy-engine')</div>" })).toBe(false);
    expect(await importsAstronomyEngine({ path: 'page.astro', text: "<script>const s = \"require('astronomy-engine')\";</script>" })).toBe(false);
    expect(await importsAstronomyEngine({ path: 'page.astro', text: '<script src="astronomy-engine"></script>' })).toBe(true);
    expect(await importsAstronomyEngine({ path: 'page.astro', text: '<script type="module" src="astronomy-engine"></script>' })).toBe(false);
    expect(await importsAstronomyEngine({ path: 'page.astro', text: '<script is:inline src="astronomy-engine"></script>' })).toBe(false);
    expect(await importsAstronomyEngine({ path: 'page.astro', text: '<Script src="astronomy-engine" />' })).toBe(false);
    expect((await referencesOf({ path: 'page.astro', text: '<script src="@zodiacs/engine"></script>' })).map(({ specifier }) => specifier)).toEqual(['@zodiacs/engine']);
    expect((await referencesOf({ path: 'page.astro', text: '<script type="module" src="@zodiacs/engine"></script>' })).map(({ specifier }) => specifier)).toEqual([]);
    expect((await referencesOf({ path: 'post.mdx', text: "---\ntitle: t\n---\nimport { x } from '@zodiacs/engine/internal';\n\nHello {x}." })).map(({ specifier }) => specifier)).toEqual(['@zodiacs/engine/internal']);
    expect(await importsAstronomyEngine({ path: 'post.mdx', text: "---\ntitle: t\n---\nHello {(await import('astronomy-engine')).MakeTime(new Date()).ut}." })).toBe(true);
    expect(await importsAstronomyEngine({ path: 'post.mdx', text: "---\n---\nimport 'astronomy-engine';\n\n---\n\nBody" })).toBe(true);
    expect(await importsAstronomyEngine({ path: 'post.mdx', text: "---\nlayout: 'astronomy-engine'\n---\nBody" })).toBe(true);
    expect(await importsAstronomyEngine({ path: 'post.mdx', text: "---\ntitle: t\n---\nMentioning `astronomy-engine` in prose.\n\n```js\nimport 'astronomy-engine';\n```\n" })).toBe(false);
    expect(await importsAstronomyEngine({
      path: 'src/islands/tsx-script-children-lit.tsx',
      text: "export const C = () => <script children=\"import('astronomy-engine')\" />;",
    })).toBe(true);
    const childA = await scanModule({
      path: 'src/islands/tsx-script-children-a.tsx',
      text: "export const Widget = () => <script children=\"import('/js/tool-a.js')\" />;",
    });
    const childB = await scanModule({
      path: 'src/islands/tsx-script-children-b.tsx',
      text: "export const Widget = () => <script children=\"import('/js/tool-b.js')\" />;",
    });
    expect(childA.opaqueLoads).toEqual([{ kind: 'unbundled-script-import', expr: "import('/js/tool-a.js')" }]);
    expect(childB.opaqueLoads).toEqual([{ kind: 'unbundled-script-import', expr: "import('/js/tool-b.js')" }]);
    expect(await importsAstronomyEngine({
      path: 'src/pages/astro-onclick-ae.astro',
      text: '<button onclick="import(\'astronomy-engine\')">Go</button>',
    })).toBe(true);
    expect(await importsAstronomyEngine({
      path: 'src/pages/astro-spread-onclick-ae.astro',
      text: '<button {...{ onclick: "import(\'astronomy-engine\')" }}>Go</button>',
    })).toBe(true);
    expect(await importsAstronomyEngine({
      path: 'src/pages/response-html-ae.ts',
      text: 'export const GET = () => new Response("<script type=module>import(\'astronomy-engine\')</script>", { headers: { \'Content-Type\': \'text/html\' } });',
    })).toBe(true);
    const spreadHrefScan = await scanModule({
      path: 'src/pages/astro-spread-js-href.astro',
      text: '<a {...{ href: "javascript:import(\'/example.js\')" }}>Example</a>',
    });
    expect(spreadHrefScan.references.map((r) => r.specifier)).toEqual(['/example.js']);
    expect(spreadHrefScan.opaqueLoads).toEqual([{ kind: 'unbundled-script-import', expr: "import('/example.js')" }]);
    const htmlRespScan = await scanModule({
      path: 'src/pages/response-html-import.ts',
      text: 'export const GET = () => new Response("<script type=module>import(\'/example.js\')</script>", { headers: { \'Content-Type\': \'text/html\' } });',
    });
    expect(htmlRespScan.references.map((r) => r.specifier)).toEqual(['/example.js']);
    expect(htmlRespScan.opaqueLoads).toEqual([{ kind: 'unbundled-script-import', expr: "import('/example.js')" }]);
    const hoistedJsRespScan = await scanModule({
      path: 'src/pages/response-js-hoisted-headers.ts',
      text: "const headers = { 'Content-Type': 'text/javascript' }; export const GET = () => new Response(\"import('/example.js')\", { headers });",
    });
    expect(hoistedJsRespScan.references.map((r) => r.specifier)).toEqual(['/example.js']);
    expect(hoistedJsRespScan.opaqueLoads.map((o) => o.kind)).toEqual(['unbundled-script-import']);
    expect(await importsAstronomyEngine({
      path: 'src/pages/response-js-hoisted-ae.ts',
      text: "const headers = { 'Content-Type': 'text/javascript' }; export const GET = () => new Response(\"import('astronomy-engine')\", { headers });",
    })).toBe(true);
    const getterHeadersRespScan = await scanModule({
      path: 'src/pages/response-js-getter-headers.ts',
      text: "export const GET = () => new Response(\"import('/example.js')\", { get headers() { return { 'Content-Type': 'text/javascript' }; } });",
    });
    expect(getterHeadersRespScan.references.map((r) => r.specifier)).toEqual(['/example.js']);
    expect(getterHeadersRespScan.opaqueLoads.map((o) => o.kind)).toEqual(['unbundled-script-import']);
    expect(await importsAstronomyEngine({
      path: 'src/pages/response-js-getter-ae.ts',
      text: "export const GET = () => new Response(\"import('astronomy-engine')\", { get headers() { return { 'Content-Type': 'text/javascript' }; } });",
    })).toBe(true);
    const computedOverrideRespScan = await scanModule({
      path: 'src/pages/response-js-computed-override.ts',
      text: "const key = 'headers'; export const GET = () => new Response(\"import('/example.js')\", { headers: { 'Content-Type': 'application/json' }, [key]: { 'Content-Type': 'text/javascript' } });",
    });
    expect(computedOverrideRespScan.references.map((r) => r.specifier)).toEqual(['/example.js']);
    expect(computedOverrideRespScan.opaqueLoads.map((o) => o.kind)).toEqual(['unbundled-script-import']);
    expect(await importsAstronomyEngine({
      path: 'src/pages/response-js-computed-override-ae.ts',
      text: "const key = 'headers'; export const GET = () => new Response(\"import('astronomy-engine')\", { headers: { 'Content-Type': 'application/json' }, [key]: { 'Content-Type': 'text/javascript' } });",
    })).toBe(true);
    expect(await importsAstronomyEngine({
      path: 'src/pages/response-js-spread-headers-ae.ts',
      text: "const extra = { 'content-type': 'text/javascript' }; export const GET = () => new Response(\"import('astronomy-engine')\", { headers: { ...extra, 'Content-Type': 'application/json' } });",
    })).toBe(true);
    expect(await importsAstronomyEngine({
      path: 'src/pages/response-js-dup-ct-ae.ts',
      text: "export const GET = () => new Response(\"import('astronomy-engine')\", { headers: { 'content-type': 'text/javascript', 'Content-Type': 'application/json' } });",
    })).toBe(true);
    expect(await importsAstronomyEngine({
      path: 'src/pages/response-js-dup-headers-array-ae.ts',
      text: "export const GET = () => new Response(\"import('astronomy-engine')\", { headers: new Headers([['content-type', 'text/javascript'], ['content-type', 'application/json']]) });",
    })).toBe(true);
    expect(await importsAstronomyEngine({
      path: 'src/pages/response-js-proto-headers-ae.ts',
      text: "export const GET = () => new Response(\"import('astronomy-engine')\", { __proto__: { headers: { 'Content-Type': 'text/javascript' } } });",
    })).toBe(true);
    expect(toPosixRelative(root, resolve(root, 'src\\lib\\sample.ts'))).toBe('src/lib/sample.ts');
    expect(await importsAstronomyEngine({
      path: 'src/islands/preact-h-script-ae.ts',
      text: "import { h } from 'preact'; export const C = () => h('script', null, 'import(', \"'astronomy-engine'\", ')');",
    })).toBe(true);
    expect(await importsAstronomyEngine({
      path: 'src/islands/tsx-split-script-ae.tsx',
      text: "export const C = () => <script>{'import('}{\"'astronomy-engine'\"}{')'}</script>;",
    })).toBe(true);
    expect(await importsAstronomyEngine({
      path: 'src/pages/iframe-data-ae.astro',
      text: '<iframe src="data:text/html,<script>import(\'astronomy-engine\')</script>"></iframe>',
    })).toBe(true);
    const preactScriptScan = await scanModule({
      path: 'src/islands/preact-h-script-src.ts',
      text: "import { h } from 'preact'; export const C = () => h('script', { src: '/evil.js' });",
    });
    expect(preactScriptScan.references.map((r) => r.specifier)).toEqual(['preact', '/evil.js']);
    expect(preactScriptScan.opaqueLoads).toEqual([{ kind: 'external-inline-script', expr: '<script src="/evil.js">' }]);
    const aliasHScriptScan = await scanModule({
      path: 'src/islands/preact-h-alias-script.ts',
      text: "import { h } from 'preact'; const Tag = 'script'; export const Preview = () => h(Tag, { src: '/assets/example.js' });",
    });
    expect(aliasHScriptScan.references.map((r) => r.specifier)).toEqual(['preact', '/assets/example.js']);
    expect(aliasHScriptScan.opaqueLoads).toEqual([{ kind: 'external-inline-script', expr: '<script src="/assets/example.js">' }]);
    const aliasJsxScriptScan = await scanModule({
      path: 'src/islands/tsx-alias-script.tsx',
      text: "const Tag = 'script'; export const Preview = () => <Tag src='/assets/example.js' />;",
    });
    expect(aliasJsxScriptScan.opaqueLoads).toEqual([{ kind: 'external-inline-script', expr: "<Tag src='/assets/example.js' />" }]);
    expect(await importsAstronomyEngine({
      path: 'src/islands/tsx-alias-script-body-ae.tsx',
      text: "const Tag = 'script'; export const Preview = () => <Tag>{\"import('astronomy-engine')\"}</Tag>;",
    })).toBe(true);
    expect(await importsAstronomyEngine({
      path: 'src/islands/preact-h-alias-script-body-ae.ts',
      text: "import { h } from 'preact'; const Tag = 'script'; export const Preview = () => h(Tag, null, \"import('astronomy-engine')\");",
    })).toBe(true);
    const astroAliasScriptScan = await scanModule({
      path: 'src/pages/astro-alias-script.astro',
      text: "---\nconst Tag = 'script';\n---\n<Tag src=\"/assets/example.js\" />",
    });
    expect(astroAliasScriptScan.opaqueLoads).toEqual([{ kind: 'external-inline-script', expr: '<Tag src="/assets/example.js" />' }]);
    expect(await importsAstronomyEngine({
      path: 'src/pages/astro-alias-script-body-ae.astro',
      text: "---\nconst Tag = 'script';\n---\n<Tag>import('astronomy-engine')</Tag>",
    })).toBe(true);
    const xhtmlNsScriptScan = await scanModule({
      path: 'src/pages/response-xhtml-ns-script.ts',
      text: 'export const make = () => new Response(\'<x:html xmlns:x="http://www.w3.org/1999/xhtml"><x:script src="/assets/example.js"></x:script></x:html>\', { headers: { "Content-Type": "application/xhtml+xml" } });',
    });
    expect(xhtmlNsScriptScan.references.map((r) => r.specifier)).toEqual(['/assets/example.js']);
    expect(xhtmlNsScriptScan.opaqueLoads.map((o) => o.kind)).toEqual(['external-inline-script']);
    const textXmlScriptScan = await scanModule({
      path: 'src/pages/response-text-xml-script.ts',
      text: 'export const make = () => new Response(\'<x:html xmlns:x="http://www.w3.org/1999/xhtml"><x:script src="/assets/example.js"></x:script></x:html>\', { headers: { "Content-Type": "text/xml" } });',
    });
    expect(textXmlScriptScan.references.map((r) => r.specifier)).toEqual(['/assets/example.js']);
    expect(textXmlScriptScan.opaqueLoads.map((o) => o.kind)).toEqual(['external-inline-script']);
    const astroSvgCdataScan = await scanModule({
      path: 'src/pages/astro-svg-cdata.astro',
      text: "<svg><script><![CDATA[ import('/example.js'); ]]></script></svg>",
    });
    expect(astroSvgCdataScan.references).toEqual([
      { specifier: '/example.js', resolvedPackage: '/example.js', typeOnly: false, assetOnly: false, names: null },
    ]);
    expect(astroSvgCdataScan.opaqueLoads).toEqual([{ kind: 'unbundled-script-import', expr: "import('/example.js')" }]);
    expect(await importsAstronomyEngine({
      path: 'src/pages/astro-svg-cdata-ae.astro',
      text: "<svg><script><![CDATA[ import('astronomy-engine'); ]]></script></svg>",
    })).toBe(true);
    const iframePropScan = await scanModule({
      path: 'src/islands/iframe-prop-data.ts',
      text: "export function mount(frame: HTMLIFrameElement) { frame.src = 'data:text/html,<script type=module>import(\"/example.js\")</script>'; }",
    });
    expect(iframePropScan.references.map((r) => r.specifier)).toEqual(['/example.js']);
    expect(iframePropScan.opaqueLoads.map((o) => o.kind)).toEqual(['unbundled-script-import']);
    expect(await importsAstronomyEngine({
      path: 'src/islands/iframe-prop-data-ae.ts',
      text: "export function mount() { const frame = document.createElement('iframe'); frame.src = 'data:text/html,<script>import(\"astronomy-engine\")</script>'; return frame; }",
    })).toBe(true);
    expect(await importsAstronomyEngine({
      path: 'src/islands/anchor-prop-jsurl-ae.ts',
      text: "export function wire(a: HTMLAnchorElement) { a.href = 'javascript:import(\"astronomy-engine\")'; }",
    })).toBe(true);
    // Conditional and logical branches in URL attributes, spreads, VDOM, and DOM sinks
    // must be inspected individually so executable branches cannot hide behind a safe branch.
    for (const [samplePath, text] of [
      ['src/pages/cond-js-href.astro', "---\nconst ok = true;\n---\n<a href={ok ? '/safe' : \"javascript:import('astronomy-engine')\"}>Go</a>"],
      ['src/pages/nullish-js-href.astro', "---\nconst u: string | undefined = undefined;\n---\n<a href={u ?? \"javascript:import('astronomy-engine')\"}>Go</a>"],
      ['src/pages/and-js-href.astro', "---\nconst ok = true;\n---\n<a href={ok && \"javascript:import('astronomy-engine')\"}>Go</a>"],
      ['src/pages/cond-prefix-js-href.astro', "---\nconst ok = true;\n---\n<a href={(ok ? 'javascript:' : '/safe/') + \"import('astronomy-engine')\"}>Go</a>"],
      ['src/pages/tpl-cond-js-href.astro', "---\nconst ok = true;\n---\n<a href={`${ok ? 'javascript:' : '/safe/'}import('astronomy-engine')`}>Go</a>"],
      ['src/islands/cond-js-href.tsx', "export const C = ({ ok }: { ok: boolean }) => <a href={ok ? '/safe' : \"javascript:import('astronomy-engine')\"}>Go</a>;"],
      ['src/pages/cond-spread-js-href.astro', "---\nconst ok = true;\n---\n<a {...{ href: ok ? '/safe' : \"javascript:import('astronomy-engine')\" }}>Go</a>"],
      ['src/islands/cond-vdom-js-href.ts', "import { h } from 'preact'; export const C = (ok: boolean) => h('a', { href: ok ? '/safe' : \"javascript:import('astronomy-engine')\" });"],
      ['src/islands/cond-dom-js-href.ts', "export function wire(a: HTMLAnchorElement, ok: boolean) { a.href = ok ? '/safe' : 'javascript:import(\"astronomy-engine\")'; }"],
      ['src/pages/cond-iframe-data.astro', "---\nconst ok = true;\n---\n<iframe src={ok ? 'about:blank' : \"data:text/html,<script>import('astronomy-engine')</script>\"}></iframe>"],
      ['src/pages/cond-onclick.astro', "---\nconst ok = true;\n---\n<button onclick={ok ? 'void(0)' : \"import('astronomy-engine')\"}>Go</button>"],
    ]) {
      expect(await importsAstronomyEngine({ path: samplePath, text }), samplePath).toBe(true);
    }
    for (const [samplePath, text] of [
      ['src/pages/cond-dyn-js-href.astro', "---\nconst ok = true;\nconst code = getCode();\n---\n<a href={ok ? '/safe' : 'javascript:' + code}>Go</a>"],
      ['src/pages/cond-tpl-dyn-js-href.astro', "---\nconst ok = true;\nconst code = getCode();\n---\n<a href={`${ok ? 'javascript:' : '/safe/'}${code}`}>Go</a>"],
      ['src/islands/cond-dom-dyn-js-href.ts', "export function wire(a: HTMLAnchorElement, ok: boolean, code: string) { a.href = ok ? '/safe' : 'javascript:' + code; }"],
    ]) {
      const scan = await scanModule({ path: samplePath, text });
      expect(scan.opaqueLoads.map((o) => o.kind), samplePath).toContain('dynamic-inline-script');
    }
    for (const [samplePath, text] of [
      ['src/pages/cond-safe-href.astro', "---\nconst ok = true;\n---\n<a href={ok ? '/a' : '/b'}>Go</a>"],
      ['src/pages/cond-safe-dyn-href.astro', "---\nconst ok = true;\nconst target = '/b';\n---\n<a href={ok ? target : '/a'}>Go</a>"],
      ['src/pages/cond-safe-spread-href.astro', "---\nconst ok = true;\n---\n<a {...{ href: ok ? '/a' : '/b' }}>Go</a>"],
      ['src/pages/empty.astro', ''],
      ['src/pages/whitespace.astro', '   \n\t  '],
      ['src/pages/bom-only.astro', '\uFEFF  \n'],
    ]) {
      const scan = await scanModule({ path: samplePath, text });
      expect(scan.opaqueLoads, samplePath).toEqual([]);
      expect(await importsAstronomyEngine(scan.references), samplePath).toBe(false);
    }
    const iframeDataB64 = Buffer.from("<script type=module>import('/example.js')</script>").toString('base64');
    const iframeRespScan = await scanModule({
      path: 'src/pages/response-iframe-data.ts',
      text: `export const GET = () => new Response('<iframe src="data:text/html;base64,${iframeDataB64}"></iframe>', { headers: { 'Content-Type': 'text/html' } });`,
    });
    expect(iframeRespScan.references.map((r) => r.specifier)).toEqual(['/example.js']);
    expect(iframeRespScan.opaqueLoads.map((o) => o.kind)).toEqual(['unbundled-script-import']);
    const dtsScan = await scanModule({
      path: 'src/lib/types-sample.d.ts',
      text: "import { AstroTime } from 'astronomy-engine';\nimport { Chart } from '@zodiacs/engine';\ndeclare function eval(x: string): AstroTime | Chart;\n",
    });
    expect(dtsScan.references).toEqual([
      { specifier: 'astronomy-engine', resolvedPackage: 'astronomy-engine', typeOnly: true, assetOnly: false, names: null },
      { specifier: '@zodiacs/engine', resolvedPackage: '@zodiacs/engine', typeOnly: true, assetOnly: false, names: null },
    ]);
    expect(dtsScan.opaqueLoads).toEqual([]);
    expect(await importsAstronomyEngine(dtsScan.references)).toBe(false);
    expect(engineEntryImporters([{ path: 'src/lib/types-sample.d.ts', references: dtsScan.references }], ['.']).importers['.']).toEqual(new Set(['src/lib/types-sample.d.ts']));
    // Deployable route .d.ts files (Astro src/pages/, Vercel api/) and executable .d.ts files
    // are scanned as runtime code rather than skipped as ambient type declarations.
    const deployablePageDts = await scanModule({
      path: 'src/pages/example.d.ts',
      text: "import { Body } from 'astronomy-engine';\nexport const GET = () => new Response(String(Body.Sun), { headers: { 'Content-Type': 'text/plain' } });\n",
    });
    expect(await importsAstronomyEngine(deployablePageDts.references)).toBe(true);
    const deployableApiDts = await scanModule({
      path: 'api/example.d.ts',
      text: "import { Body } from 'astronomy-engine';\nexport default function handler(_req: unknown, res: any) { res.end(String(Body.Sun)); }\n",
    });
    expect(await importsAstronomyEngine(deployableApiDts.references)).toBe(true);
    const executableLibDts = await scanModule({
      path: 'src/lib/executable.d.ts',
      text: "import { Body } from 'astronomy-engine';\nexport const sun = Body.Sun;\n",
    });
    expect(await importsAstronomyEngine(executableLibDts.references)).toBe(true);
    // Runtime imports into .d.ts files (direct, extensionless, or .js-mapped) must require review,
    // while `import type` stays clean.
    const runtimeDtsExplicit = await scanModule({
      path: 'src/pages/import-dts.astro',
      text: "---\nimport '../lib/sneaky.d.ts';\n---\n<div />",
    });
    expect(runtimeDtsExplicit.opaqueLoads.map((o) => o.kind)).toContain('declaration-import');
    const typeOnlyDts = await scanModule({
      path: 'src/pages/type-dts.astro',
      text: "---\nimport type { Foo } from '../lib/sneaky.d.ts';\n---\n<div />",
    });
    expect(typeOnlyDts.opaqueLoads).toEqual([]);
    const tmpDtsRoot = mkdtempSync(join(tmpdir(), 'zodiacs-dts-edge-'));
    try {
      mkdirSync(join(tmpDtsRoot, 'src/lib'), { recursive: true });
      mkdirSync(join(tmpDtsRoot, 'src/pages'), { recursive: true });
      writeFileSync(join(tmpDtsRoot, 'src/lib/reexport.d.ts'), "export { sunLongitude } from './engine/lite.ts';\n");
      const runtimeDtsExtensionless = await scanModule(
        { path: 'src/pages/entry.ts', text: "export { sunLongitude } from '../lib/reexport.d';" },
        { repoRoot: tmpDtsRoot },
      );
      expect(runtimeDtsExtensionless.opaqueLoads.map((o) => o.kind)).toContain('declaration-import');
      const runtimeDtsJsMapped = await scanModule(
        { path: 'src/pages/entry2.ts', text: "import '../lib/reexport.d.js';" },
        { repoRoot: tmpDtsRoot },
      );
      expect(runtimeDtsJsMapped.opaqueLoads.map((o) => o.kind)).toContain('declaration-import');
    } finally {
      rmSync(tmpDtsRoot, { recursive: true, force: true });
    }
    // Engine-free markup, CSS, JSON-LD, DOM innerHTML, and HTTP response handlers must NOT
    // trigger false-positive module-loader failures, while literal JS/script imports inside
    // HTTP bodies are still parsed for astronomy-engine references.
    for (const [samplePath, text] of [
      ['src/components/sample-style.astro', "---\nconst css = '.a { height: 2px; }';\n---\n<style set:html={css} />"],
      ['src/pages/sample-ld.astro', "---\nconst ld = { '@type': 'WebPage' };\n---\n<script is:inline type=\"application/ld+json\" set:html={JSON.stringify(ld)} />"],
      ['src/pages/sample-json.astro', "---\nconst data = { ok: true };\n---\n<script type=\"application/json\" set:html={JSON.stringify(data)} />"],
      ['src/islands/sample-inner-html.ts', "export const render = (el: HTMLElement) => { el.innerHTML = '<b>x</b>'; };"],
      ['src/islands/sample-div-danger.tsx', 'export const C = ({ html }: { html: string }) => <div dangerouslySetInnerHTML={{ __html: html }} />;'],
      ['src/pages/sample-div-set-html.astro', "---\nconst svg = '<svg></svg>';\n---\n<div set:html={svg} />"],
      ['src/pages/sample-html-response.ts', "export const GET = (html: string) => new Response(html, { headers: { 'Content-Type': 'text/html' } });"],
      ['api/sample-node-res.ts', "export default function handler(_req: any, res: any) { res.setHeader('Content-Type', 'text/html'); res.end('<p>ok</p>'); }"],
      ['src/pages/sample-iframe.astro', '<iframe src="/embed/sky/"></iframe>'],
      ['src/lib/ws-client.ts', 'export const notify = (ws: WebSocket, payload: string) => ws.send(payload);'],
    ]) {
      const scan = await scanModule({ path: samplePath, text });
      expect(scan.opaqueLoads, samplePath).toEqual([]);
      expect(await importsAstronomyEngine(scan.references), samplePath).toBe(false);
    }
    // Literal JS bodies sent via Node HTTP res.end() / res.send() are still parsed for astronomy-engine.
    const nodeJsEnd = await scanModule({
      path: 'api/node-js-end.ts',
      text: `export default function handler(_req: unknown, res: any) { res.writeHead(200, { 'Content-Type': 'application/javascript' }); res.end("import('astronomy-engine');"); }`,
    });
    expect(await importsAstronomyEngine(nodeJsEnd.references)).toBe(true);
    const nodeJsSend = await scanModule({
      path: 'api/node-js-send.ts',
      text: `export default function handler(_req: unknown, res: any) { return res.status(200).send("import('astronomy-engine');"); }`,
    });
    expect(await importsAstronomyEngine(nodeJsSend.references)).toBe(true);
    // Executable <script> dangerouslySetInnerHTML in JSX/VDOM still flags dynamic-inline-script,
    // while inert application/ld+json script tags stay clean.
    const vdomScriptDanger = await scanModule({
      path: 'src/islands/vdom-script-danger.ts',
      text: "import { h } from 'preact'; export const C = (code: string) => h('script', { dangerouslySetInnerHTML: { __html: code } });",
    });
    expect(vdomScriptDanger.opaqueLoads.map((o) => o.kind)).toContain('dynamic-inline-script');
    const vdomLdJson = await scanModule({
      path: 'src/islands/vdom-ld-json.ts',
      text: "import { h } from 'preact'; export const C = (json: string) => h('script', { type: 'application/ld+json', dangerouslySetInnerHTML: { __html: json } });",
    });
    expect(vdomLdJson.opaqueLoads).toEqual([]);
    // Astro <script type="importmap"> must fingerprint the original JSON so same-length target
    // changes never collide.
    const astroImapA = await scanModule({
      path: 'src/pages/imap.astro',
      text: '<script type="importmap">{"imports":{"tool":"/tools/a.js"}}</script>',
    });
    const astroImapB = await scanModule({
      path: 'src/pages/imap.astro',
      text: '<script type="importmap">{"imports":{"tool":"/tools/b.js"}}</script>',
    });
    expect(astroImapA.opaqueLoads).toEqual([
      { kind: 'importmap-script', expr: '<script type="importmap">{"imports":{"tool":"/tools/a.js"}}</script>' },
    ]);
    expect(astroImapB.opaqueLoads).toEqual([
      { kind: 'importmap-script', expr: '<script type="importmap">{"imports":{"tool":"/tools/b.js"}}</script>' },
    ]);
    expect(astroImapA.opaqueLoads).not.toEqual(astroImapB.opaqueLoads);
    const astroImapExprA = await scanModule({
      path: 'src/pages/imap-expr.astro',
      text: `<script type={'importmap'}>{"imports":{"tool":"/tools/a.js"}}</script>`,
    });
    const astroImapExprB = await scanModule({
      path: 'src/pages/imap-expr.astro',
      text: `<script type={'importmap'}>{"imports":{"tool":"/tools/b.js"}}</script>`,
    });
    expect(astroImapExprA.opaqueLoads).not.toEqual(astroImapExprB.opaqueLoads);
    // Shipped HTML templates (.html/.htm/.xhtml) must be scanned for script references, inline JS,
    // and import maps.
    expect(isScannedRepoRelPath('src/ai-tools/watch/account.html')).toBe(true);
    expect(isScannedRepoRelPath('src/ai-tools/accounts/consent.html')).toBe(true);
    const htmlExternalScan = await scanModule({
      path: 'src/ai-tools/watch/sample.html',
      text: '<!doctype html><html><head><script type="module" src="/assets/account.js"></script></head><body></body></html>',
    });
    expect(htmlExternalScan.references.map((r) => r.specifier)).toEqual(['/assets/account.js']);
    expect(htmlExternalScan.opaqueLoads).toEqual([{ kind: 'external-inline-script', expr: '<script src="/assets/account.js">' }]);
    const htmlInlineAe = await scanModule({
      path: 'src/ai-tools/watch/inline.html',
      text: '<!doctype html><html><body><script type="module">import("astronomy-engine");</script></body></html>',
    });
    expect(await importsAstronomyEngine(htmlInlineAe.references)).toBe(true);
    const htmlImapA = await scanModule({
      path: 'src/ai-tools/watch/imap.html',
      text: '<!doctype html><script type="importmap">{"imports":{"t":"/tools/a.js"}}</script>',
    });
    const htmlImapB = await scanModule({
      path: 'src/ai-tools/watch/imap.html',
      text: '<!doctype html><script type="importmap">{"imports":{"t":"/tools/b.js"}}</script>',
    });
    expect(htmlImapA.opaqueLoads).not.toEqual(htmlImapB.opaqueLoads);
    // Concatenated javascript: URLs in Astro/JSX/VDOM attributes must require review.
    const jsConcatScans = await Promise.all([
      scanModule({ path: 'src/pages/js-concat.astro', text: "---\nconst code = getCode();\n---\n<a href={'javascript:' + code}>go</a>" }),
      scanModule({ path: 'src/islands/js-concat-tsx.tsx', text: "export const C = ({ code }: { code: string }) => <a href={'java' + 'script:' + code}>go</a>;" }),
      scanModule({ path: 'src/islands/js-concat-method.tsx', text: "export const C = ({ code }: { code: string }) => <a href={'javascript:'.concat(code)}>go</a>;" }),
      scanModule({ path: 'src/islands/js-concat-spread.tsx', text: "export const C = ({ code }: { code: string }) => <a {...{ href: 'javascript:' + code }}>go</a>;" }),
      scanModule({ path: 'src/islands/js-concat-vdom.ts', text: "import { h } from 'preact'; export const C = (code: string) => h('a', { href: 'javascript:' + code });" }),
    ]);
    for (const scan of jsConcatScans) {
      expect(scan.opaqueLoads.map((o) => o.kind)).toContain('dynamic-inline-script');
    }
    expect(resolvedFrom('src/pages/test.ts', 'src/lib/engine/lite')).toEqual(['src/lib/engine/lite']);
    expect(resolvedFrom('src/pages/test.ts', '~/lib/engine/lite')).toEqual(['src/lib/engine/lite']);
    expect(resolvedFrom('src/pages/test.astro', '/src/lib/engine/lite.ts')).toEqual(['src/lib/engine/lite']);
    expect(resolvedFrom('src/pages/test.astro', '/src/lib/engine/lite.ts?inline')).toEqual(['src/lib/engine/lite']);
    expect(isScannedRepoSource(resolve(root, 'src/lib/engine/lite.ts'))).toBe(true);
    expect(isScannedRepoSource(resolve(root, 'scripts/moon-distances-de421.py'))).toBe(false);
    expect(isScannedRepoSource(resolve(root, 'scripts/no-ext-helper'))).toBe(false);
    expect(isScannedRepoSource(resolve(root, 'scripts/engine-coherence.test.mjs'))).toBe(false);
    expect(isScannedRepoRelPath('src/pages/fixtures/positions.ts')).toBe(true);
    expect(isScannedRepoRelPath('src/pages/dist/check.astro')).toBe(true);
    expect(isScannedRepoRelPath('src/pages/sample.test.ts')).toBe(true);
    expect(isScannedRepoRelPath('api/fixtures/positions.ts')).toBe(true);
    expect(isScannedRepoRelPath('api/dist/check.ts')).toBe(true);
    expect(isScannedRepoRelPath('api/sample.test.ts')).toBe(true);
    expect(isScannedRepoRelPath('src/lib/fixtures/positions.ts')).toBe(false);
    expect(isScannedRepoRelPath('src/lib/dist/check.ts')).toBe(false);
    expect(isScannedRepoRelPath('src/lib/engine/lite.test.ts')).toBe(false);
    const unknownLite = await bypassesIn([
      { path: 'src/islands/new-lite-export.ts', text: "import { futurePosition } from '../lib/engine/lite';" },
    ]);
    expect([...unknownLite.entries()]).toEqual([['src/islands/new-lite-export.ts', ['lite-ephemeris']]]);
    expect(isScannedRepoRelPath('api/_ai/sample.test.ts')).toBe(false);
    for (const ext of ['md', 'markdown', 'mdown', 'mkdn', 'mkd', 'mdwn']) {
      expect(isScannedRepoRelPath(`src/pages/sample.${ext}`), ext).toBe(false);
    }
    expect(stripSpecifierQuery('#ephemeris?v=1')).toBe('#ephemeris');
    expect(stripSpecifierQuery('#ephemeris#frag')).toBe('#ephemeris');

    const staticBypasses = await bypassesIn([
      { path: 'src/lib/escaped-ae.ts', text: "import 'astronomy\\u002dengine';" },
      { path: 'src/lib/escaped-hex.ts', text: "import 'astronomy\\x2dengine';" },
      { path: 'src/pages/unquoted-entity.astro', text: '<script src=astronomy&#45;engine></script>' },
      { path: 'src/pages/ts-cast-fm.astro', text: "---\nconst x = <number>1;\nimport { moonLongitude } from '../lib/engine/lite';\n---\n<div>{x}</div>" },
      { path: 'src/pages/ts-cast-script.astro', text: "<script>\nconst y = <number>2;\nimport { sunLongitude } from '../lib/engine/lite';\n</script>" },
      { path: 'src/lib/engine/escaped-lite.ts', text: "import { sunLongitude } from './\\u006cite'; export { sunLongitude };" },
      { path: 'src/lib/engine/query-lite.ts', text: "import { sunLongitude } from './lite.ts?v=1'; export { sunLongitude };" },
      { path: 'src/lib/engine/valued-raw-lite.ts', text: "import { sunLongitude } from './lite.ts?raw=0'; export { sunLongitude };" },
      { path: 'src/lib/engine/valued-url-lite.ts', text: "import { sunLongitude } from './lite.ts?url=0'; export { sunLongitude };" },
      { path: 'src/lib/engine/worker-url-lite.ts', text: "import workerUrl from './lite.ts?worker&url'; export { workerUrl };" },
      { path: 'src/lib/engine/new-worker-lite.ts', text: "export const w = new Worker(new URL('./lite.ts', import.meta.url), { type: 'module' });" },
      { path: 'src/pages/raw-lite.astro', text: "---\nimport raw from '../lib/engine/lite.ts?raw';\n---\n<pre>{raw}</pre>" },
      { path: 'src/pages/raw-param-lite.ts', text: "import raw from '../lib/engine/lite.ts?raw&v=1'; export { raw };" },
      { path: 'src/lib/engine/raw-lite.ts', text: "import raw from './lite.ts?raw'; export { raw };" },
      { path: 'src/lib/engine/raw-lite-mjs.mjs', text: "import raw from './lite.ts?raw'; export { raw };" },
      { path: 'src/ai-tools/horoscope/raw-lite.tsx', text: "import raw from '../../lib/engine/lite.ts?url'; export const C = () => <div>{raw}</div>;" },
      { path: 'scripts/node-raw-lite.mjs', text: "import { sunLongitude } from '../src/lib/engine/lite.ts?raw'; export { sunLongitude };" },
      { path: 'src/lib/engine/cjs-raw-lite.cjs', text: "const { sunLongitude } = require('./lite.ts?raw'); module.exports = { sunLongitude };" },
      { path: 'src/lib/engine/mixed.ts', text: "import 'astronomy-engine'; import { sunLongitude } from './lite'; export { sunLongitude };" },
      { path: 'src/lib/clean.ts', text: 'export const ok = 1;' },
    ]);
    expect([...staticBypasses.entries()]).toEqual([
      ['src/lib/escaped-ae.ts', ['astronomy-engine']],
      ['src/lib/escaped-hex.ts', ['astronomy-engine']],
      ['src/pages/unquoted-entity.astro', ['astronomy-engine']],
      ['src/pages/ts-cast-fm.astro', ['lite-ephemeris']],
      ['src/pages/ts-cast-script.astro', ['lite-ephemeris']],
      ['src/lib/engine/escaped-lite.ts', ['lite-ephemeris']],
      ['src/lib/engine/query-lite.ts', ['lite-ephemeris']],
      ['src/lib/engine/valued-raw-lite.ts', ['lite-ephemeris']],
      ['src/lib/engine/valued-url-lite.ts', ['lite-ephemeris']],
      ['src/lib/engine/worker-url-lite.ts', ['lite-ephemeris']],
      ['src/lib/engine/new-worker-lite.ts', ['lite-ephemeris']],
      ['src/lib/engine/raw-lite.ts', ['lite-ephemeris']],
      ['src/lib/engine/raw-lite-mjs.mjs', ['lite-ephemeris']],
      ['src/ai-tools/horoscope/raw-lite.tsx', ['lite-ephemeris']],
      ['scripts/node-raw-lite.mjs', ['lite-ephemeris']],
      ['src/lib/engine/cjs-raw-lite.cjs', ['lite-ephemeris']],
      ['src/lib/engine/mixed.ts', ['astronomy-engine', 'lite-ephemeris']],
    ]);

    const flaggedOpaque = await opaqueIn([
      { path: 'src/lib/computed-ae.ts', text: "await import('astronomy' + '-engine');" },
      { path: 'src/lib/commented-ae.ts', text: "const u = 'https://example.com/'; await import /* lazy load */ ('astronomy' + '-engine');" },
      { path: 'src/lib/compound-ae.cjs', text: "let id = 'astronomy'; id += '-engine'; require(id);" },
      { path: 'src/lib/joined-ae.ts', text: "await import(['astronomy', 'engine'].join('-'));" },
      { path: 'src/lib/bound-cr.mjs', text: "import { createRequire } from 'node:module'; const load = createRequire(import.meta.url).bind(null, 'astronomy-engine'); load();" },
      { path: 'src/lib/other-base-cr.mjs', text: "import { createRequire } from 'node:module'; const require = createRequire('/repo/package.json'); require('./src/lib/engine/lite.ts');" },
      { path: 'src/lib/reexport-cr.mjs', text: "import { createRequire } from 'node:module'; export { createRequire as makeRequire };" },
      { path: 'src/lib/reexport-direct-cr.mjs', text: "export { createRequire } from 'node:module';" },
      { path: 'src/lib/reexport-req.mjs', text: "import { createRequire } from 'node:module'; const require = createRequire(import.meta.url); export { require as load };" },
      { path: 'src/lib/aliased-cr.mjs', text: "import { createRequire as makeReq } from 'node:module'; makeReq(import.meta.url)('astronomy-engine');" },
      { path: 'src/lib/builtin-mod.mjs', text: "const load = process.getBuiltinModule('node:module').createRequire(import.meta.url); load('astronomy-engine');" },
      { path: 'src/lib/aliased-req.cjs', text: "const r = require; r('astronomy-engine');" },
      { path: 'src/lib/aliased-mod.cjs', text: "const m = module; m.require('astronomy-engine');" },
      { path: 'src/lib/destruct-req.cjs', text: "const { require: r } = module; r('astronomy-engine');" },
      { path: 'src/lib/reflect-apply.cjs', text: "Reflect.apply(require, null, ['astronomy-engine']);" },
      { path: 'src/lib/eval-load.ts', text: "eval(\"require('astronomy-engine')\");" },
      { path: 'src/lib/fn-load.ts', text: "new Function(\"return import('astronomy-engine')\")();" },
      { path: 'src/lib/data-url-static.ts', text: "import 'data:text/javascript,console.log(1)';" },
      { path: 'src/lib/data-url-dyn.ts', text: "await import('data:text/javascript;base64,Y29uc29sZS5sb2coMSk=');" },
      { path: 'src/lib/https-url-static.ts', text: "import 'https://esm.sh/astronomy-engine';" },
      { path: 'src/pages/inline-https-url-query.astro', text: "<script is:inline>import('https://example.invalid/ephemeris.js?url');</script>" },
      { path: 'src/lib/computed-worker.ts', text: 'export const w = new Worker(workerUrl);' },
      { path: 'src/lib/computed-shared-worker.ts', text: 'export const w = new SharedWorker(workerUrl);' },
      { path: 'src/lib/aliased-worker.ts', text: "const W = Worker; export const w = new W('/sky.js');" },
      { path: 'src/lib/unscanned-worker.ts', text: "export const w = new Worker(new URL('../../tests/helpers/yield-between-tests.mjs', import.meta.url));" },
      { path: 'src/lib/import-scripts.ts', text: "importScripts('/sky.js');" },
      { path: 'src/lib/worker-threads.ts', text: "import { Worker } from 'node:worker_threads'; export { Worker };" },
      { path: 'src/lib/dom-script-create.ts', text: "const s = document.createElement('script'); s.src = '/rogue.js';" },
      { path: 'src/lib/dom-script-ns.ts', text: "const s = document.createElementNS('http://www.w3.org/1999/xhtml', 'SCRIPT'); s.src = '/rogue.js';" },
      { path: 'src/lib/dom-script-dyn.ts', text: 'export const make = (tag: string) => document.createElement(tag);' },
      { path: 'src/lib/dom-script-alias.ts', text: "const ce = document.createElement; export const s = ce.call(document, 'script');" },
      { path: 'src/lib/sw-register.ts', text: "navigator.serviceWorker.register('/rogue-sw.js');" },
      { path: 'src/lib/sw-alias.ts', text: "const sw = navigator.serviceWorker; sw.register('/rogue-sw.js');" },
      { path: 'src/lib/sw-nav-alias.ts', text: "const nav = window.navigator; const sw = nav.serviceWorker; sw.register('/rogue-sw.js');" },
      { path: 'src/lib/opt-chain-global.ts', text: 'export const load = (name: string) => globalThis?.[name];' },
      { path: 'src/lib/opt-chain-module.cjs', text: 'module.exports = (name) => module?.[name];' },
      { path: 'src/pages/mixed-case-src.astro', text: '<sCrIpT src="/rogue.js"></sCrIpT>' },
      { path: 'src/pages/mixed-case-dyn.astro', text: '<sCrIpT is:inline>import(target);</sCrIpT>' },
      { path: 'src/pages/unscanned-vite-worker.ts', text: "import SkyWorker from '../../examples/precision-alpha/src/browser.mjs?worker'; export { SkyWorker };" },
      { path: 'src/pages/unscanned-vite-sharedworker.ts', text: "import SkyWorker from '../../examples/precision-alpha/src/browser.mjs?sharedworker&url'; export { SkyWorker };" },
      { path: 'src/pages/out-of-tree-example.ts', text: "import { createEphemeris } from '../../examples/precision-alpha/src/browser.mjs'; export { createEphemeris };" },
      { path: 'src/lib/out-of-tree-integration.ts', text: "import '../../integrations/generated/chart-studio.mjs';" },
      { path: 'src/pages/ts-ext-sub.ts', text: "import '../../tests/helpers/browser-ephemeris.js';" },
      { path: 'src/pages/bundled-out-of-tree-script.astro', text: '<script src="../../examples/precision-alpha/src/browser.mjs"></script>' },
      { path: 'src/pages/inline-worker-rel.astro', text: "<script is:inline type=\"module\">new Worker(new URL('../lib/engine/lite.ts', import.meta.url));</script>" },
      { path: 'src/pages/inline-module-import.astro', text: '<script is:inline type="module">import "/precision-preview/app.mjs";</script>' },
      { path: 'src/pages/inline-module-rel.astro', text: '<script is:inline type="module">import { x } from "./local.mjs"; console.log(x);</script>' },
      { path: 'src/pages/root-rel-import.ts', text: "import '/precision-preview/app.mjs';" },
      { path: 'src/lib/dom-safe.ts', text: "export const el = (ordered: boolean) => document.createElement(ordered ? 'ol' : 'ul');" },
      { path: 'src/lib/sw-readonly.ts', text: "export const reg = () => navigator.serviceWorker.getRegistration('/');" },
      { path: 'src/lib/engine/glob-base.ts', text: "export const mods = import.meta.glob('./lite.ts', { base: '/src/lib/engine', eager: true });" },
      { path: 'src/lib/engine/glob-extglob.ts', text: "export const mods = import.meta.glob('./@(lite|full).ts', { eager: true });" },
      { path: 'src/lib/engine/glob-keys.ts', text: "export const keys = Object.keys(import.meta.glob('./*.ts'));" },
      { path: 'src/pages/dyn-script.astro', text: "---\nconst src = 'astronomy-engine';\n---\n<script src={src}></script>" },
      { path: 'src/pages/verbatim-mod-script.astro', text: '<script type="module" src="/precision-preview/app.mjs"></script>' },
      { path: 'src/pages/verbatim-upper-script.astro', text: '<script Src="/precision-preview/app.mjs" Type="module"></script>' },
      { path: 'src/pages/verbatim-inline-script.astro', text: '<script is:inline src="astronomy-engine"></script>' },
      { path: 'src/content/mdx-external-script.mdx', text: "---\ntitle: t\n---\n<script src=\"/precision-preview/app.mjs\"></script>" },
      { path: 'src/content/mdx-dyn-script.mdx', text: "---\ntitle: t\n---\n<script type=\"module\">import(target);</script>" },
      { path: 'src/content/mdx-computed-body.mdx', text: "---\ntitle: t\n---\nexport const scriptBody = \"import('astronomy-engine')\";\n\n<script type=\"module\">{scriptBody}</script>" },
      { path: 'src/islands/tsx-script.tsx', text: 'export const C = () => <script type="module" src="/assets/sky.mjs" />;' },
      { path: 'src/islands/tsx-danger-script.tsx', text: 'export const C = () => <script dangerouslySetInnerHTML={{ __html: code }} />;' },
      { path: 'src/lib/engine/dual-env-raw.mjs', text: "import raw from './lite.ts?raw'; export { raw };" },
      { path: 'src/pages/vite-only-raw.astro', text: "---\nimport raw from '../lib/engine/lite.ts?raw';\n---\n<pre>{raw}</pre>" },
      { path: 'src/pages/spread-script.astro', text: "---\nconst props = getProps();\n---\n<script {...props}></script>" },
      { path: 'src/pages/js-type-dyn.astro', text: '<script type="text/javascript">import(target);</script>' },
      { path: 'src/pages/expr-mod-dyn.astro', text: "<script type={'module'}>import(target);</script>" },
      { path: 'src/pages/importmap.astro', text: '<script type="importmap">{"imports":{}}</script>' },
      { path: 'src/pages/dyn-type-script.astro', text: "---\nconst scriptType = 'importmap';\n---\n<script type={scriptType}>{\"imports\":{}}</script>" },
      { path: 'src/pages/plain-data-script.astro', text: '<script type="text/plain">import \'astronomy-engine\';</script>' },
      { path: 'src/pages/inline-set-html.astro', text: "---\nconst code = \"import('astronomy-engine')\";\n---\n<script is:inline set:html={code} />" },
      { path: 'src/pages/dyn-type-set-html.astro', text: "---\nconst t = 'module';\nconst code = '';\n---\n<script type={t} set:html={code} />" },
      { path: 'src/pages/bare-baseurl-example.ts', text: "export { openPackFromBytes } from 'examples/precision-alpha/src/browser.mjs';" },
      { path: 'src/pages/mdx-layout-out-of-tree.mdx', text: "---\nlayout: '../../examples/precision-alpha/src/browser.mjs'\n---\nHello" },
      { path: 'src/pages/mdx-toml-layout-out-of-tree.mdx', text: '+++\nlayout = "../../examples/precision-alpha/src/browser.mjs"\n+++\nHello' },
      { path: 'src/islands/dom-script-ns-prefixed.ts', text: "export const mk = () => document.createElementNS('http://www.w3.org/2000/svg', 'svg:script');" },
      { path: 'src/islands/tsx-script-children-dyn.tsx', text: 'export const C = ({ code }: { code: string }) => <script children={code} />;' },
      { path: 'src/pages/astro-onclick-ext.astro', text: '<button onclick="import(\'/js/tool-a.js\')">Go</button>' },
      { path: 'src/pages/astro-onclick-dyn.astro', text: '---\nconst h = getHandler();\n---\n<button onclick={h}>Go</button>' },
      { path: 'src/pages/astro-js-href.astro', text: '<a href="javascript:import(\'/js/tool-a.js\')">Go</a>' },
      { path: 'src/pages/astro-spread-js-href.astro', text: '<a {...{ href: "javascript:import(\'/js/tool-a.js\')" }}>Go</a>' },
      { path: 'src/pages/astro-spread-onclick-dyn.astro', text: '---\nconst h = getHandler();\n---\n<button {...{ onclick: h }}>Go</button>' },
      { path: 'src/pages/response-html-lit-script.ts', text: 'export const GET = () => new Response("<script src=\'/evil.js\'></script>", { headers: { \'Content-Type\': \'text/html\' } });' },
      { path: 'src/pages/response-js-hoisted.ts', text: "const headers = { 'Content-Type': 'text/javascript' }; export const GET = () => new Response(\"import('/example.js')\", { headers });" },
      { path: 'src/islands/tsx-alias-reassigned.tsx', text: "let Tag: any = 'div'; Tag = 'script'; export const C = () => <Tag src='/evil.js' />;" },
      { path: 'src/islands/tsx-alias-call.tsx', text: "const Tag = getTag(); export const C = () => <Tag src='/evil.js' />;" },
      { path: 'src/islands/tsx-alias-obj-map.tsx', text: "const tags = { S: 'script' }; export const C = () => <tags.S src='/evil.js' />;" },
      { path: 'src/islands/tsx-alias-safe-union.tsx', text: "interface P { as?: 'div' | 'section'; } export const C = ({ as = 'div' }: P) => { const Tag = as; return <Tag />; };" },
      { path: 'src/islands/preact-h-script-dyn-src.ts', text: "import { h } from 'preact'; export const C = (src: string) => h('script', { src });" },
      { path: 'src/islands/preact-create-el-script.ts', text: "import { createElement } from 'preact'; export const C = () => createElement('script', { src: '/evil.js' });" },
      { path: 'src/islands/preact-jsx-runtime-script.ts', text: "import { jsx } from 'preact/jsx-runtime'; export const C = () => jsx('script', { src: '/evil.js' });" },
      { path: 'src/islands/preact-h-alias.ts', text: "import { h } from 'preact'; const mk = h; export const C = (src: string) => mk('script', { src });" },
      { path: 'src/islands/preact-h-dyn-tag.ts', text: "import { h } from 'preact'; export const C = (tag: string, src: string) => h(tag, { src });" },
      { path: 'src/islands/preact-h-safe-div.ts', text: "import { h } from 'preact'; export const C = (Wheel: any) => h('div', { style: { display: 'flex' } }, h(Wheel, { size: 400 }));" },
      { path: 'src/pages/iframe-data-src.astro', text: '<iframe src="data:text/html,<script>import(\'/example.js\')</script>"></iframe>' },
      { path: 'src/pages/svg-script-href.astro', text: '<svg><script href="/precision-preview/app.mjs"></script></svg>' },
      { path: 'src/pages/svg-script-xlink.astro', text: '<svg><script xlink:href="/precision-preview/app.mjs" /></svg>' },
      { path: 'src/pages/svg-script-dyn-href.astro', text: '---\nconst u = getUrl();\n---\n<svg><script href={u} /></svg>' },
      { path: 'src/islands/svg-script-xlink-tsx.tsx', text: 'export const S = () => <svg><script xlinkHref="/precision-preview/app.mjs" /></svg>;' },
      { path: 'src/pages/dup-type-script.astro', text: '<script type="module" type="application/json" src="/precision-preview/app.mjs"></script>' },
      { path: 'src/pages/dup-type-empty-script.astro', text: '<script type type="application/json">import("astronomy-engine");</script>' },
      { path: 'scripts/subpath-esm.mjs', text: "import '#ephemeris';" },
      { path: 'scripts/subpath-cjs.cjs', text: "require('#ephemeris');" },
      { path: 'src/pages/subpath-raw.astro', text: "---\nimport x from '#ephemeris?raw';\n---\n<div>{x}</div>" },
      { path: 'src/pages/out-of-tree-md.astro', text: "---\nimport Doc from '../../docs/LIVING-CHART-SYNC.md';\n---\n<Doc />" },
      { path: 'src/pages/out-of-tree-md-raw.astro', text: "---\nimport raw from '../../docs/LIVING-CHART-SYNC.md?raw';\n---\n<pre>{raw}</pre>" },
      { path: 'scripts/import-test-helper.mjs', text: "import '../tests/visual/browser.mjs';" },
      { path: 'scripts/import-non-js.mjs', text: "import './moon-distances-de421.py';" },
      { path: 'src/pages/json-ld.astro', text: "---\nconst graph = '{}';\n---\n<script is:inline type=\"application/ld+json\" set:html={graph} />" },
      { path: 'src/pages/json-data.astro', text: "---\nconst data = '{}';\n---\n<script type=\"application/json\" set:html={data} />" },
      { path: 'src/pages/json-set-text.astro', text: "---\nconst data = '{}';\n---\n<script type=\"application/json\" set:text={data} />" },
      { path: 'src/pages/json-static.astro', text: '<script type="application/json">{"ok":true}</script>' },
      { path: 'src/pages/style-set-html.astro', text: "---\nconst css = 'body { color: white; }';\n---\n<style set:html={css} />" },
      { path: 'src/lib/clean-static.ts', text: "import { createRequire } from 'node:module'; const require = createRequire(import.meta.url); export const x = require('node:path');" },
    ]);
    expect([...flaggedOpaque.keys()]).toEqual([
      'src/lib/computed-ae.ts',
      'src/lib/commented-ae.ts',
      'src/lib/compound-ae.cjs',
      'src/lib/joined-ae.ts',
      'src/lib/bound-cr.mjs',
      'src/lib/other-base-cr.mjs',
      'src/lib/reexport-cr.mjs',
      'src/lib/reexport-direct-cr.mjs',
      'src/lib/reexport-req.mjs',
      'src/lib/aliased-cr.mjs',
      'src/lib/builtin-mod.mjs',
      'src/lib/aliased-req.cjs',
      'src/lib/aliased-mod.cjs',
      'src/lib/destruct-req.cjs',
      'src/lib/reflect-apply.cjs',
      'src/lib/eval-load.ts',
      'src/lib/fn-load.ts',
      'src/lib/data-url-static.ts',
      'src/lib/data-url-dyn.ts',
      'src/lib/https-url-static.ts',
      'src/pages/inline-https-url-query.astro',
      'src/lib/computed-worker.ts',
      'src/lib/computed-shared-worker.ts',
      'src/lib/aliased-worker.ts',
      'src/lib/unscanned-worker.ts',
      'src/lib/import-scripts.ts',
      'src/lib/worker-threads.ts',
      'src/lib/dom-script-create.ts',
      'src/lib/dom-script-ns.ts',
      'src/lib/dom-script-dyn.ts',
      'src/lib/dom-script-alias.ts',
      'src/lib/sw-register.ts',
      'src/lib/sw-alias.ts',
      'src/lib/sw-nav-alias.ts',
      'src/lib/opt-chain-global.ts',
      'src/lib/opt-chain-module.cjs',
      'src/pages/mixed-case-src.astro',
      'src/pages/mixed-case-dyn.astro',
      'src/pages/unscanned-vite-worker.ts',
      'src/pages/unscanned-vite-sharedworker.ts',
      'src/pages/out-of-tree-example.ts',
      'src/lib/out-of-tree-integration.ts',
      'src/pages/ts-ext-sub.ts',
      'src/pages/bundled-out-of-tree-script.astro',
      'src/pages/inline-worker-rel.astro',
      'src/pages/inline-module-import.astro',
      'src/pages/inline-module-rel.astro',
      'src/pages/root-rel-import.ts',
      'src/lib/engine/glob-base.ts',
      'src/lib/engine/glob-extglob.ts',
      'src/lib/engine/glob-keys.ts',
      'src/pages/dyn-script.astro',
      'src/pages/verbatim-mod-script.astro',
      'src/pages/verbatim-upper-script.astro',
      'src/pages/verbatim-inline-script.astro',
      'src/content/mdx-external-script.mdx',
      'src/content/mdx-dyn-script.mdx',
      'src/content/mdx-computed-body.mdx',
      'src/islands/tsx-script.tsx',
      'src/islands/tsx-danger-script.tsx',
      'src/lib/engine/dual-env-raw.mjs',
      'src/pages/spread-script.astro',
      'src/pages/js-type-dyn.astro',
      'src/pages/expr-mod-dyn.astro',
      'src/pages/importmap.astro',
      'src/pages/dyn-type-script.astro',
      'src/pages/inline-set-html.astro',
      'src/pages/dyn-type-set-html.astro',
      'src/pages/bare-baseurl-example.ts',
      'src/pages/mdx-layout-out-of-tree.mdx',
      'src/pages/mdx-toml-layout-out-of-tree.mdx',
      'src/islands/dom-script-ns-prefixed.ts',
      'src/islands/tsx-script-children-dyn.tsx',
      'src/pages/astro-onclick-ext.astro',
      'src/pages/astro-onclick-dyn.astro',
      'src/pages/astro-js-href.astro',
      'src/pages/astro-spread-js-href.astro',
      'src/pages/astro-spread-onclick-dyn.astro',
      'src/pages/response-html-lit-script.ts',
      'src/pages/response-js-hoisted.ts',
      'src/islands/tsx-alias-reassigned.tsx',
      'src/islands/tsx-alias-call.tsx',
      'src/islands/tsx-alias-obj-map.tsx',
      'src/islands/preact-h-script-dyn-src.ts',
      'src/islands/preact-create-el-script.ts',
      'src/islands/preact-jsx-runtime-script.ts',
      'src/islands/preact-h-alias.ts',
      'src/islands/preact-h-dyn-tag.ts',
      'src/pages/iframe-data-src.astro',
      'src/pages/svg-script-href.astro',
      'src/pages/svg-script-xlink.astro',
      'src/pages/svg-script-dyn-href.astro',
      'src/islands/svg-script-xlink-tsx.tsx',
      'src/pages/dup-type-script.astro',
      'src/pages/dup-type-empty-script.astro',
      'scripts/subpath-esm.mjs',
      'scripts/subpath-cjs.cjs',
      'src/pages/subpath-raw.astro',
      'src/pages/out-of-tree-md.astro',
      'scripts/import-test-helper.mjs',
      'scripts/import-non-js.mjs',
    ]);
    const tmpMdxDir = mkdtempSync(join(tmpdir(), 'zodiacs-mdx-'));
    try {
      const tmpMdx = join(tmpMdxDir, 'out-of-tree.mdx');
      writeFileSync(tmpMdx, "---\ntitle: t\n---\nimport 'astronomy-engine';\n", 'utf8');
      const relMdx = toPosixRelative(resolve(root, 'src/pages'), tmpMdx);
      const mdxCheck = await opaqueIn([
        { path: 'src/pages/out-of-tree-mdx.astro', text: `---\nimport Doc from ${JSON.stringify(relMdx)};\n---\n<Doc />` },
        { path: 'src/pages/out-of-tree-mdx-raw.astro', text: `---\nimport raw from ${JSON.stringify(`${relMdx}?raw`)};\n---\n<pre>{raw}</pre>` },
      ]);
      expect([...mdxCheck.entries()]).toEqual([
        ['src/pages/out-of-tree-mdx.astro', ['out-of-tree-import']],
      ]);
    } finally {
      rmSync(tmpMdxDir, { recursive: true, force: true });
    }
    const tmpSymRoot = mkdtempSync(join(tmpdir(), 'zodiacs-sym-'));
    try {
      const outsideDir = join(tmpSymRoot, 'outside');
      const fakeRepo = join(tmpSymRoot, 'repo');
      mkdirSync(outsideDir, { recursive: true });
      mkdirSync(join(fakeRepo, 'src/pages'), { recursive: true });
      writeFileSync(join(outsideDir, 'hidden.ts'), "import 'astronomy-engine';\n", 'utf8');
      symlinkSync(outsideDir, join(fakeRepo, 'src/linked'));
      const linkedFile = join(fakeRepo, 'src/linked/hidden.ts');
      const walked = walk(join(fakeRepo, 'src'), SCANNED_EXTENSIONS, fakeRepo);
      expect(walked).toEqual([]);
      mkdirSync(join(fakeRepo, 'src/pages/dist'), { recursive: true });
      mkdirSync(join(fakeRepo, 'src/content/learn/fixtures'), { recursive: true });
      mkdirSync(join(fakeRepo, 'src/content/learn/__snapshots__'), { recursive: true });
      mkdirSync(join(fakeRepo, 'src/content/learn/dist'), { recursive: true });
      mkdirSync(join(fakeRepo, 'src/lib/dist'), { recursive: true });
      mkdirSync(join(fakeRepo, 'src/lib/fixtures'), { recursive: true });
      writeFileSync(join(fakeRepo, 'src/pages/dist/check.astro'), '<div>ok</div>\n', 'utf8');
      writeFileSync(join(fakeRepo, 'src/pages/dist/secret.md'), '# raw\n', 'utf8');
      writeFileSync(join(fakeRepo, 'src/content/learn/fixtures/entry.mdx'), "---\ntitle: t\n---\nimport 'astronomy-engine';\n", 'utf8');
      writeFileSync(join(fakeRepo, 'src/content/learn/__snapshots__/snap.mdx'), "---\ntitle: s\n---\nimport 'astronomy-engine';\n", 'utf8');
      writeFileSync(join(fakeRepo, 'src/content/learn/dist/page.mdx'), "---\ntitle: d\n---\nimport 'astronomy-engine';\n", 'utf8');
      writeFileSync(join(fakeRepo, 'src/lib/dist/ignored.ts'), 'export const x = 1;\n', 'utf8');
      writeFileSync(join(fakeRepo, 'src/lib/fixtures/ignored.ts'), 'export const y = 1;\n', 'utf8');
      expect(
        walk(join(fakeRepo, 'src'), SCANNED_EXTENSIONS, fakeRepo)
          .filter((p) => isScannedRepoSource(p, { repoRoot: fakeRepo }))
          .map((p) => toPosixRelative(fakeRepo, p))
          .sort(),
      ).toEqual([
        'src/content/learn/__snapshots__/snap.mdx',
        'src/content/learn/dist/page.mdx',
        'src/content/learn/fixtures/entry.mdx',
        'src/pages/dist/check.astro',
      ]);
      const contentBases = [...read('src/content.config.ts').matchAll(/base:\s*['"]([^'"]+)['"]/gu)].map((m) => m[1]);
      expect(contentBases.length).toBeGreaterThan(0);
      expect(contentBases.every((base) => base.startsWith('./src/content/'))).toBe(true);
      expect(
        walk(join(fakeRepo, 'src/pages'), /.*/u, fakeRepo)
          .filter((p) => !isScannedRepoSource(p, { repoRoot: fakeRepo }))
          .map((p) => toPosixRelative(fakeRepo, p)),
      ).toEqual(['src/pages/dist/secret.md']);
      expect(isScannedRepoSource(linkedFile, { repoRoot: fakeRepo })).toBe(false);
      const viaSymlink = await scanModule(
        { path: 'src/pages/use-link.ts', text: "import '../linked/hidden.ts';" },
        { repoRoot: fakeRepo, scannedFiles: new Set() },
      );
      expect(viaSymlink.opaqueLoads.map(({ kind }) => kind)).toEqual(['out-of-tree-import']);
      const withoutSet = await scanModule(
        { path: 'src/pages/use-link.ts', text: "import '../linked/hidden.ts';" },
        { repoRoot: fakeRepo },
      );
      expect(withoutSet.opaqueLoads.map(({ kind }) => kind)).toEqual(['out-of-tree-import']);
      const adapterDir = join(fakeRepo, 'docs/adapter');
      mkdirSync(adapterDir, { recursive: true });
      writeFileSync(join(adapterDir, 'package.json'), JSON.stringify({ main: './custom-entry.cjs' }), 'utf8');
      writeFileSync(join(adapterDir, 'custom-entry.cjs'), "module.exports = require('astronomy-engine');\n", 'utf8');
      const viaPkgMain = await scanModule(
        { path: 'scripts/use-adapter.cjs', text: "const x = require('../docs/adapter'); module.exports = x;" },
        { repoRoot: fakeRepo },
      );
      expect(viaPkgMain.opaqueLoads.map(({ kind }) => kind)).toEqual(['out-of-tree-import']);
      const inTreeAdapterDir = join(fakeRepo, 'src/adapter');
      mkdirSync(inTreeAdapterDir, { recursive: true });
      writeFileSync(join(inTreeAdapterDir, 'index.js'), 'module.exports = {};\n', 'utf8');
      writeFileSync(join(inTreeAdapterDir, 'package.json'), JSON.stringify({ main: '../../docs/adapter/custom-entry.cjs' }), 'utf8');
      const pkgMainBeatsIndex = await scanModule(
        { path: 'scripts/use-in-tree-adapter.cjs', text: "const x = require('../src/adapter'); module.exports = x;" },
        { repoRoot: fakeRepo, scannedFiles: new Set(['src/adapter/index.js']) },
      );
      expect(pkgMainBeatsIndex.opaqueLoads.map(({ kind }) => kind)).toEqual(['out-of-tree-import']);
      const browserAdapterDir = join(fakeRepo, 'src/browser-adapter');
      mkdirSync(join(browserAdapterDir, 'fixtures'), { recursive: true });
      writeFileSync(join(browserAdapterDir, 'server.js'), 'export const ok = true;\n', 'utf8');
      writeFileSync(join(browserAdapterDir, 'fixtures/browser.js'), "export * from 'astronomy-engine';\n", 'utf8');
      writeFileSync(join(browserAdapterDir, 'package.json'), JSON.stringify({
        main: './server.js',
        browser: {
          './server.js': './fixtures/browser.js',
          'safe-alias': './fixtures/browser.js',
        },
      }), 'utf8');
      const browserDirImport = await scanModule(
        { path: 'src/pages/use-browser-dir.ts', text: "import '../browser-adapter';" },
        { repoRoot: fakeRepo, scannedFiles: new Set(['src/browser-adapter/server.js']) },
      );
      expect(browserDirImport.opaqueLoads.map(({ kind }) => kind)).toEqual(['out-of-tree-import']);
      const browserFileImport = await scanModule(
        { path: 'src/pages/use-browser-file.ts', text: "import '../browser-adapter/server.js';" },
        { repoRoot: fakeRepo, scannedFiles: new Set(['src/browser-adapter/server.js']) },
      );
      expect(browserFileImport.opaqueLoads.map(({ kind }) => kind)).toEqual(['out-of-tree-import']);
      const browserBareImport = await scanModule(
        { path: 'src/browser-adapter/caller.ts', text: "import 'safe-alias';" },
        { repoRoot: fakeRepo, scannedFiles: new Set(['src/browser-adapter/server.js']) },
      );
      expect(browserBareImport.opaqueLoads.map(({ kind }) => kind)).toEqual(['out-of-tree-import']);
      const optionalBrowserPkg = join(fakeRepo, 'src/optional-browser-pkg');
      mkdirSync(optionalBrowserPkg, { recursive: true });
      writeFileSync(join(optionalBrowserPkg, 'index.js'), 'export const x = 1;\n', 'utf8');
      writeFileSync(join(optionalBrowserPkg, 'optional.js'), 'export const x = 2;\n', 'utf8');
      writeFileSync(join(optionalBrowserPkg, 'package.json'), JSON.stringify({
        main: './index.js',
        browser: { './optional.js': '../../docs/adapter/custom-entry.cjs' },
      }), 'utf8');
      const unrelatedBrowserRemap = await scanModule(
        { path: 'src/pages/use-optional-pkg.ts', text: "import { x } from '../optional-browser-pkg'; export { x };" },
        { repoRoot: fakeRepo, scannedFiles: new Set(['src/optional-browser-pkg/index.js', 'src/optional-browser-pkg/optional.js']) },
      );
      expect(unrelatedBrowserRemap.opaqueLoads).toEqual([]);
      const matchedOptionalRemap = await scanModule(
        { path: 'src/pages/use-optional-file.ts', text: "import { x } from '../optional-browser-pkg/optional.js'; export { x };" },
        { repoRoot: fakeRepo, scannedFiles: new Set(['src/optional-browser-pkg/index.js', 'src/optional-browser-pkg/optional.js']) },
      );
      expect(matchedOptionalRemap.opaqueLoads.map(({ kind }) => kind)).toEqual(['out-of-tree-import']);
      const npmAliasDir = join(fakeRepo, 'node_modules/ae-npm-alias');
      mkdirSync(npmAliasDir, { recursive: true });
      writeFileSync(join(npmAliasDir, 'package.json'), JSON.stringify({ name: 'astronomy-engine', version: '2.1.19' }), 'utf8');
      symlinkSync(resolve(root, 'node_modules/astronomy-engine'), join(fakeRepo, 'node_modules/ae-link'));
      const engAliasDir = join(fakeRepo, 'node_modules/eng-alias');
      mkdirSync(engAliasDir, { recursive: true });
      writeFileSync(join(engAliasDir, 'package.json'), JSON.stringify({ name: '@zodiacs/engine', version: '3.0.0' }), 'utf8');
      expect(await importsAstronomyEngine(
        { path: 'src/pages/use-ae-npm-alias.ts', text: "import * as AE from 'ae-npm-alias'; export { AE };" },
        { repoRoot: fakeRepo },
      )).toBe(true);
      expect(await importsAstronomyEngine(
        { path: 'src/pages/use-ae-npm-alias-sub.ts', text: "import { MakeTime } from 'ae-npm-alias/astronomy.js'; export { MakeTime };" },
        { repoRoot: fakeRepo },
      )).toBe(true);
      expect(await importsAstronomyEngine(
        { path: 'src/pages/use-ae-link.ts', text: "import * as AE from 'ae-link'; export { AE };" },
        { repoRoot: fakeRepo },
      )).toBe(true);
      const engAliasScan = await scanModule(
        { path: 'src/lib/use-eng-alias.ts', text: "import { deltaT } from 'eng-alias/deltat'; export { deltaT };" },
        { repoRoot: fakeRepo },
      );
      expect(engAliasScan.references[0]?.resolvedPackage).toBe('@zodiacs/engine/deltat');
      mkdirSync(join(fakeRepo, 'src/lib/engine'), { recursive: true });
      writeFileSync(join(fakeRepo, 'src/lib/adapter.ts'), 'export const sunLongitude = () => 0;\n', 'utf8');
      writeFileSync(join(fakeRepo, 'src/lib/engine/lite.ts'), 'export const sunLongitude = () => 0;\n', 'utf8');
      writeFileSync(join(fakeRepo, 'package.json'), JSON.stringify({
        browser: { './src/lib/adapter.ts': './src/lib/engine/lite.ts' },
      }), 'utf8');
      expect(resolvedFrom('src/pages/use-browser-lite.ts', '../lib/adapter.ts', fakeRepo)).toEqual([
        'src/lib/adapter',
        'src/lib/engine/lite',
      ]);
      const remappedScan = await scanFiles(
        [{ path: 'src/pages/use-browser-lite.ts', text: "import { sunLongitude } from '../lib/adapter.ts';" }],
        { repoRoot: fakeRepo, scannedFiles: new Set(['src/lib/adapter.ts', 'src/lib/engine/lite.ts']) },
      );
      expect([...(await bypassesFromScanned(remappedScan, fakeRepo)).entries()]).toEqual([
        ['src/pages/use-browser-lite.ts', ['lite-ephemeris']],
      ]);
    } finally {
      rmSync(tmpSymRoot, { recursive: true, force: true });
    }
    expect(await bindingDefinitions({
      path: 'src/components/EmailCaptureEnhancement.astro',
      text: "---\nimport enhancementUrl from '../lib/engine/lite.ts?url';\n---\n<script is:inline type=\"module\" define:vars={{ enhancementUrl }}>import(enhancementUrl);</script>",
    }, 'enhancementUrl')).toEqual([
      "import default from '../lib/engine/lite.ts?url'",
      'define-vars:{{ enhancementUrl }}',
    ]);
    expect(await bindingDefinitions({
      path: 'src/components/EmailCaptureEnhancement.astro',
      text: "---\nimport enhancementUrl from '../lib/email/capture-enhancement.js?url';\n---\n<script is:inline type=\"module\" define:vars={{ enhancementUrl, ...options }}>import(enhancementUrl);</script>",
    }, 'enhancementUrl')).toEqual([
      "import default from '../lib/email/capture-enhancement.js?url'",
      'define-vars:{{ enhancementUrl, ...options }}',
    ]);
    expect(await bindingDefinitions({
      path: 'src/components/EmailCaptureEnhancement.astro',
      text: "---\nimport enhancementUrl from '../lib/email/capture-enhancement.js?url';\n---\n<script is:inline type=\"module\" define:vars={varsObj}>import(enhancementUrl);</script>",
    }, 'enhancementUrl')).toEqual([
      "import default from '../lib/email/capture-enhancement.js?url'",
      'define-vars:{varsObj}',
    ]);
    // Preserve significant whitespace (ASI newlines, inline spaces, single-line comments)
    // in both bindingDefinitions and opaqueLoads while normalizing CRLF to LF.
    const sameLineReturn = await bindingDefinitions({
      path: 'src/lib/asi.ts',
      text: 'function f() { return x; }',
    }, 'f');
    const splitLineReturn = await bindingDefinitions({
      path: 'src/lib/asi.ts',
      text: 'function f() { return\nx; }',
    }, 'f');
    expect(sameLineReturn).not.toEqual(splitLineReturn);
    const crlfReturn = await bindingDefinitions({
      path: 'src/lib/asi.ts',
      text: 'function f() { return\r\nx; }',
    }, 'f');
    expect(crlfReturn).toEqual(splitLineReturn);
    const singleSpaceLit = await bindingDefinitions({
      path: 'src/lib/str.ts',
      text: "const s = 'a b';",
    }, 's');
    const doubleSpaceLit = await bindingDefinitions({
      path: 'src/lib/str.ts',
      text: "const s = 'a  b';",
    }, 's');
    expect(singleSpaceLit).not.toEqual(doubleSpaceLit);
    const opaqueSameLine = (await scanFiles([{
      path: 'src/lib/op1.ts',
      text: 'export const run = (x: string) => new Function(x, "return x");',
    }]))[0].opaqueLoads.map(({ expr }) => expr);
    const opaqueNewline = (await scanFiles([{
      path: 'src/lib/op2.ts',
      text: 'export const run = (x: string) => new Function(\n  x,\n  "return x",\n);',
    }]))[0].opaqueLoads.map(({ expr }) => expr);
    const opaqueAsi = (await scanFiles([{
      path: 'src/lib/op3.ts',
      text: 'export const run = (x: string) => { const fn = new Function(x); return fn; };',
    }]))[0].opaqueLoads.map(({ expr }) => expr);
    expect(opaqueSameLine).not.toEqual(opaqueNewline);
    expect(opaqueAsi).toEqual(['new Function(x)']);
  }, 15_000);

  it('keeps the hand-written calculations it names, outside the scanned kinds, pinned to their reviewed digests', async () => {
    const custom = ledger.bypasses.filter(({ kind }) => kind === 'custom-ephemeris').map(({ path }) => path).sort();
    // Custom-ephemeris modules do not import astronomy-engine or lite.ts, so each
    // row pins only its calculation symbols (leaving surrounding copy, UI, and
    // comments free to change without false failures) or, for standalone Python
    // table writers, the script digest. Editing or migrating a pinned calculation
    // to @zodiacs/engine fails CI until docs/engine/coherence-ledger.json and
    // this pin are updated together.
    const CUSTOM_EPHEMERIS_DIGESTS = new Map([
      ['docs/platform/evidence/event-pages-2027-20261113/tools/write_site_table.py', { sha256: '20bc1bda758cdff855a29236ad73fce1bdc3a2a0681e1fbbbf9d4d6a572863d1' }],
      ['scripts/build-aura-moon-ingresses.mjs', { symbols: ['signIndexAt', 'refineBoundary'], sha256: 'fd83af7f2d7c15265186bf2cf8fe577ead3048c6bb0918810a35307be8cffa57' }],
      ['scripts/build-ingresses.mjs', { symbols: ['signIndexAt', 'refine'], sha256: '1b8ed93330c77bdad4394603b7b3695a16e33a0c2570acb56f618b3a0037cf58' }],
      ['scripts/build-nasa-event-instants.py', { sha256: 'a1b6e011e633e2e76d562fa4bc22a093b9754ca3c3ae0fc4cba5cecb27903537' }],
      ['scripts/build-sky-benchmark.mjs', { symbols: ['lonAt', 'speedAt', 'bisect', 'signChanges', 'stations', 'phaseInstants'], sha256: '3587b8952a7128fadea2c5ed005165c7e3ea191ccf2d21d8ee7202c4c0335d20' }],
      ['scripts/build-sky.mjs', { symbols: ['lonAt', 'speedAt', 'refine', 'refineDirectCrossing'], sha256: '91b218ec23ecae9a968cd5e247a6541d4a8b4897f6620d353afd34725cbbe8c6' }],
      ['scripts/build-sun-ingresses.mjs', { symbols: ['signIndexAt', 'refine'], sha256: 'ef1b2cdb6de8723b2a587e31ea485684126c98b4e1ebbba02482bc84ce6f0b10' }],
      ['scripts/build-transits.mjs', { symbols: ['STATION_STEP_DAYS', 'lonAt', 'speedAt', 'refine', 'searchLunations'], sha256: '5b296731829bf8ea102ca0b2998a266c03b3c992f9fad7d23a3122c3ff49dfc7' }],
      ['scripts/lunation-search.mjs', { symbols: ['LUNATION_BISECTION_STEPS', 'refine', 'searchLunations'], sha256: '465a51e4545051e2509f6566a3ad6f07df0a8b0865d670e08db375da3e69a52c' }],
      ['src/ai-tools/features/chiron.ts', { symbols: ['chironAtJdTT', 'unwrappedAt', 'chironAt', 'bisect', 'chironEvents', 'chironSignsBetween'], sha256: '6c4bfe8b63fee7e5ea87ceadc271aa00968c525194c6c0f2666ac0ffaa2d7aa7' }],
      ['src/ai-tools/features/natal-chart.ts', { symbols: ['localInstant', 'lonOf', 'getNatalChart'], sha256: '56a1dba2471e2e1bed6665540550e929abf42f348b8960898ef6b2af55b61463' }],
      ['src/ai-tools/features/personal-transits.ts', { symbols: ['transitLoopPadDays', 'scanTransitLoops', 'natalSunSign'], sha256: '35856440308f183245ed73e1a49c4dc213967af1ac9e52ff83f1b97113ef1142' }],
      ['src/ai-tools/studio/week.ts', { symbols: ['SAMPLE_MS', 'shifted', 'scanYourWeek'], sha256: 'f4dca8b6f26f3dca264b521ba2e89b8613f6e0807578e7d3ba7fa142bf9976b2' }],
      ['src/islands/BabyZodiac.tsx', { symbols: ['compute'], sha256: 'a12d8e02ee5d34fb84597dd7cb7d2121f7bd23edf26aac446998a180fe172bf7' }],
      ['src/islands/chart3d/turning.ts', { symbols: ['angleDelta', 'bodyLonAt', 'modelAt'], sha256: '3b62bfe35e87032645b75769edfd8055561b5a002195d2c9e7e4b8129bb6636c' }],
      ['src/lib/astrocartography/lines.ts', { symbols: ['wrapLongitude', 'mcLongitude', 'horizonLongitude', 'horizonLine', 'distanceKm', 'distanceToMeridianKm', 'distanceToPolylineKm', 'eclipticToEquatorial', 'ramcFromMc'], sha256: '67b32af7bb8429b98b9e4b4601a66acf8ce3738a7b8299a871375413a30a7890' }],
      ['src/lib/compute-api/elections.ts', { symbols: ['signChange', 'lastAspectBefore', 'voidSpans', 'moonIngressInstants', 'houseSampleAt', 'angularSpans'], sha256: '06a04000c54284a84183eba7a7aba179c1d73b0f5bcb89eed4c9d6083025f905' }],
      ['src/lib/engine/lite.ts', { symbols: ['daysSinceJ2000', 'sunLongitude', 'moonLongitude', 'moonPhaseAngle', 'moonIllumination', 'moonPhaseName'], sha256: '3917e337ff068a0a7121eea11cea8dd982378310b60d55088fe3805d5dedf1bd' }],
      ['src/lib/engine/obliquity.ts', { symbols: ['ARGUMENTS', 'MULTIPLIERS', 'DE_COEFF_TEXT', 'DE_OFFSET', 'deCoeffs', 'trueObliquity'], sha256: 'b54d6ed492cde042bcf91ba85b909947c547965af765681a08898e3542af1db6' }],
      ['src/lib/engine/transit-scan-core.ts', { symbols: ['refineLongitudeExtremum', 'stationBreakpoints', 'scanTransitContactsWith'], sha256: '3ad1530c83545170b9bc261bdc04c8f1a4dae3a43cfcec2c1e1a1ab74e0fe837' }],
      ['src/lib/engine/transit-window-core.ts', { symbols: ['makeTrajectory', 'createTransitWindowScanner'], sha256: 'c8b79fbb598ca9e6bdc788542c3a071d705f90eb2a74d72339e65db7c4460744' }],
      ['src/lib/events/watch.ts', { symbols: ['equationOfTimeMinutes', 'antisolarLongitude', 'angularGap'], sha256: '48a6726095269e0a80fdc665cbf7709801c16c40d6699f4ae85e47672e7ef0bc' }],
      ['src/lib/good-days/find.ts', { symbols: ['retroFlags', 'daySkies', 'retrogradePeriods'], sha256: '7f63fd55f2e31328a21474c24dae7b832a226858623a0c783eb85191656e3011' }],
      ['src/lib/good-days/personal.ts', { symbols: ['preparePersonal', 'pairUntimedContacts'], sha256: '84457ccecc7884b79bef28ea9140794282a0fd4c4dc6df5ffb72edd95ef48596' }],
      ['src/lib/moon-day-bounds.ts', { symbols: ['STEP', 'SLOWEST', 'FASTEST', 'SLACK', 'localDateMoonSigns', 'moonSignsOver'], sha256: '93ef9360f5b6af0f8b6e09d448efcfad0e538658a1bbd88d879cd5c5a57c6900' }],
      ['src/lib/occasions/card.ts', { symbols: ['occasionCard'], sha256: '45672bdd81013328ce81c1e3bd49bd3c4f1bba2c027db4e7061c3de34bda844b' }],
      ['src/lib/occasions/due-window.ts', { symbols: ['crossing', 'signEntry'], sha256: '5f896b91750d885a2e9c342d7ac5943f43661b49a65604a9e84fb43f3b6f6782' }],
      ['src/lib/occasions/milestones.ts', { symbols: ['SYNODIC_MONTH', 'MERCURY_STEP_DAYS', 'fullMoonsBetween', 'mercuryRetrogradesBetween'], sha256: '5a74ee21d6384e97e7a9bda2bc713b5894c70eccf810982fa2683402e9584e04' }],
      ['src/lib/occasions/sun-altitude.ts', { symbols: ['julianDay', 'sunEquatorial', 'siderealTime', 'sunAltitude', 'sunDescendsThrough'], sha256: '3d0cc273703ab8a4d3e1aa27ee89685e87b13e1bd5017bd185174b55904bac6a' }],
      ['src/lib/personal-day/day.ts', { symbols: ['BOUNDARY_REFINE_MS', 'BOUNDARY_PROBE_RADII_MS', 'MAX_REFINE_SHIFT_MS', 'ASPECT_OFFSETS', 'bisectBoundaryRoot', 'refineCrossingTimeNearBoundary', 'refineCrossingNearBoundary'], sha256: 'ef6cae031850e83e2e4d53a1df75959f2daf6556500268ced281c9b29deb3574' }],
      ['src/lib/profile/settled-signs.ts', { symbols: ['DAILY_REACH', 'normalizeLongitude', 'signIndexOf', 'settledSignIndex'], sha256: 'a2f074f74419e57c4acdebe8f4d0d679ef1163df96851efcc70b5860814b1bd5' }],
      ['src/lib/retrograde-for-you/reading.ts', { symbols: ['TURNING_POINTS', 'DIRECTION_HALF_SPAN_MS', 'TURN_RESOLUTION_MS', 'direction', 'dayTurns'], sha256: 'ce6d6c0ca629bab85bf09109554be9dbff02021e8537acd86ed8f6f3e3c65e8d' }],
      ['src/lib/rising-example.ts', { symbols: ['chartAt', 'dayBands'], sha256: '914ddee0dcadd7b07a87a9c70b1ba42be67bfe0d48fb14506ab87344c2c5f8b9' }],
      ['src/lib/sample-chart.ts', { symbols: ['moonSignAt', 'SAMPLE_MOON_ALL_DAY', 'hoursAfterFullMoon', 'SAMPLE_HOURS_AFTER_FULL_MOON'], sha256: 'efa520f934b04457e18fb3cb54787be5d0192f4caa5d2b06bb51de6e78d67c3b' }],
      ['src/lib/sun-settled.ts', { symbols: ['birthDayEnvelope', 'settledSunSign'], sha256: '7fc57e891eb97aa74c61a958ece254e0586078270d96c3a3517d2986908c914a' }],
      ['src/lib/vedic-signs/reading.ts', { symbols: ['BOUNDARY_MARGIN_DEG', 'NAKSHATRA_SPAN_DEG', 'signedStep', 'MAX_RESOLVED_STEP_DEG', 'boundaryPair', 'risingBoundary', 'forwardRun'], sha256: 'e0000ce529d55c799fd08a7e4e080a541fc46dfad6f24493b5d95c72262f6dc3' }],
      ['src/lib/vedic-signs/tropical.ts', { symbols: ['SIDEREAL_HOURS_PER_MIN', 'INITIAL_SWEEP_MINUTES', 'MAX_STEP_DEG', 'MAX_BISECT_DEPTH', 'POLAR_BOUNDARY_BAND_DEG', 'risingPrecisionBracket', 'tropicalAt', 'tropicalMoments'], sha256: '563a641c65aa321d32992e764f971c8514a5d394a771fb486fdf76ee95833f48' }],
      ['src/lib/webmcp/calculators/baby-zodiac.ts', { symbols: ['babyZodiacResult'], sha256: '5c161214e90c817a9bf129cd403664ab0e7dfa2ae3403a7cb3473e4362141a8c' }],
      ['src/lib/wheel/ecliptic3d.ts', { symbols: ['julianCenturies', 'gmstHours', 'eclipticToVec', 'vecToEcliptic', 'equatorialToEcliptic', 'zenithOf', 'altitudeOf'], sha256: '333e35bac991f4ce741c979d9e33d20abb0be2d45b1c8d7569f2b8b2521c5ce0' }],
      ['src/lib/year-score/core.ts', { symbols: ['curve', 'contactsOn', 'scoreYear'], sha256: 'bb6df5fa90652bbf41a5a3c38f2a8d1057b8bcdf815de7f61e9241faea9006d0' }],
      ['src/lib/year-score/range.ts', { symbols: ['birthDaySamples', 'birthDayEnds', 'birthDayRange'], sha256: '2e38e4aeb81491e2e369f4d353e3a52141cd56f507c3ebd3d924dbd55fde536c' }],
      ['src/precision-preview/worker.src.mjs', { symbols: ['TT_MINUS_UTC_SEC', 'ttDays', 'utcOf', 'runtime'], sha256: '4e5c572c09d5f8fa346c7fce0096c80b6e094a706dbd2b3f0357c75314cdda2e' }],
    ]);
    expect(custom).toEqual([...CUSTOM_EPHEMERIS_DIGESTS.keys()].sort());
    const onDisk = await bypassesOnDisk();
    for (const [path, { symbols, sha256 }] of CUSTOM_EPHEMERIS_DIGESTS) {
      expect(existsSync(resolve(root, path)), path).toBe(true);
      expect(onDisk.has(path), path).toBe(false);
      expect(PYTHON_NON_SITE_WRITERS.has(path), path).toBe(false);
      if (symbols) {
        const defs = await bindingDefinitionsMany({ path, text: read(path) }, symbols);
        for (const sym of symbols) {
          expect(defs.get(sym)?.length ?? 0, `${path}: missing calculation symbol ${sym}`).toBeGreaterThan(0);
        }
        const actual = createHash('sha256')
          .update(JSON.stringify(symbols.map((sym) => [sym, defs.get(sym)])))
          .digest('hex');
        expect(
          actual,
          `${path} (${symbols.join(', ')}) changed: verify its docs/engine/coherence-ledger.json row still describes its calculation (or remove the row if migrated to @zodiacs/engine) before updating its pinned digest`,
        ).toBe(sha256);
      } else {
        const actual = createHash('sha256').update(readFileSync(resolve(root, path))).digest('hex');
        expect(
          actual,
          `${path} changed: verify its docs/engine/coherence-ledger.json row still describes its calculation (or remove the row if migrated to @zodiacs/engine) before updating its pinned digest`,
        ).toBe(sha256);
      }
    }
  });

  it('rejects any unscanned file format under src/pages/ so Astro cannot publish an unscanned route', () => {
    const unscannedPages = walk(resolve(root, 'src/pages'), /.*/u)
      .filter((absPath) => !isScannedRepoSource(absPath))
      .map((path) => toPosixRelative(root, path))
      .sort();
    expect(
      unscannedPages,
      'every file under src/pages/ must use a scanned extension (.astro, .mdx, .js/.ts/.mjs/.cjs/.jsx/.tsx) so Markdown or other route formats cannot bypass scanning',
    ).toEqual([]);
  });

  it('accounts for every Python script under api/, scripts/ and src/ and pins reviewed non-site-writer digests', () => {
    const inLedgerRows = ledger.bypasses.filter(({ path }) => PYTHON.test(path));
    const inLedgerScanned = inLedgerRows
      .filter(({ path }) => ROOTS.some((top) => path.startsWith(`${top}/`)))
      .map(({ path }) => path)
      .sort();
    const nonSite = [...PYTHON_NON_SITE_WRITERS.keys()].sort();
    expect(inLedgerRows.length).toBeGreaterThan(0);
    for (const row of inLedgerRows) {
      expect(row.kind, row.path).toBe('custom-ephemeris');
      expect(existsSync(resolve(root, row.path)), row.path).toBe(true);
    }
    expect(inLedgerScanned.filter((path) => PYTHON_NON_SITE_WRITERS.has(path))).toEqual([]);
    expect(
      [...inLedgerScanned, ...nonSite].sort(),
      'register new Python site-data writers in docs/engine/coherence-ledger.json, or document read-only/tooling scripts in PYTHON_NON_SITE_WRITERS',
    ).toEqual(pythonScripts);
    for (const [path, { sha256, reason }] of PYTHON_NON_SITE_WRITERS) {
      expect(reason, path).toMatch(/\S/u);
      const actual = createHash('sha256').update(readFileSync(resolve(root, path))).digest('hex');
      expect(
        actual,
        `${path} changed: verify it still does not write under src/data/ before updating its pinned digest, or move it into docs/engine/coherence-ledger.json`,
      ).toBe(sha256);
    }
  });

  it("records exactly which files import each of the engine's entry points", () => {
    const { exports } = json('node_modules/@zodiacs/engine/package.json');
    const keys = Object.keys(exports);
    const { importers, unknown } = engineEntryImporters(scanned, keys);
    expect(unknown, 'imports of a path the engine does not export').toEqual([]);
    expect(Object.keys(ledger.subpaths).sort()).toEqual([...keys].sort());
    for (const key of keys) {
      expect(ledger.subpaths[key].note, key).toMatch(/\S/u);
      expect(ledger.subpaths[key].importers, key).toEqual([...importers[key]].sort());
    }
  });
});

describe('what the ledger promises between committed files', () => {
  const frozen = json('src/data/birthdays.json');
  const precise = json('src/data/birthdays-precise.json');
  const wrap180 = (value) => ((value % 360) + 540) % 360 - 180;
  const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
  const SIGNS = ['aries', 'taurus', 'gemini', 'cancer', 'leo', 'virgo', 'libra', 'scorpio', 'sagittarius', 'capricorn', 'aquarius', 'pisces'];

  it("gives the birthday pages the minute sun-ingresses.json gives each ingress both hold", () => {
    expect(precise.ephemeris).toBe('de440');
    expect(precise.engine).toBe(json('node_modules/@zodiacs/engine/package.json').version);
    const [from, to] = precise.yearRange;
    const { windows } = json('src/data/sun-ingresses.json');
    const shared = new Map(); // "slug:year" -> "HH:MM"
    for (const window of windows) {
      const at = new Date(window.from);
      const year = at.getUTCFullYear();
      if (year < from || year > to) continue;
      const slug = `${MONTHS[at.getUTCMonth()]}-${at.getUTCDate()}`;
      const minute = window.from.slice(11, 16);
      const cusp = precise.days[slug]?.cusp;
      expect(cusp, `${window.from}: ${slug} has no year table`).toBeDefined();
      expect(cusp.b, window.from).toBe(window.sign);
      expect(cusp.a, window.from).toBe(SIGNS[(SIGNS.indexOf(window.sign) + 11) % 12]);
      // A year whose ingress falls on the date is split at that minute, never a whole day of either sign.
      expect(cusp.years[year], `${slug} ${year}`).toBe(minute);
      shared.set(`${slug}:${year}`, minute);
    }
    expect(shared.size).toBeGreaterThanOrEqual(12 * (to - 2026));
    const firstShared = Date.parse(windows[0].from);
    for (const [slug, day] of Object.entries(precise.days)) {
      if (!day.cusp) continue;
      for (const [year, value] of Object.entries(day.cusp.years)) {
        const month = MONTHS.indexOf(slug.slice(0, slug.lastIndexOf('-')));
        const dayStart = Date.UTC(Number(year), month, Number(slug.slice(slug.lastIndexOf('-') + 1)));
        if (dayStart < firstShared - 86_400_000 || Number(year) > to) continue;
        if (/^\d{2}:\d{2}$/u.test(value)) expect(shared.get(`${slug}:${year}`), `${slug} ${year} splits at ${value}`).toBe(value);
      }
    }
  });

  it('keeps the DE440 birthday degrees within 0.0061° of birthdays.json, with the same cusp dates and pairs', () => {
    expect(precise.yearRange).toEqual(frozen.yearRange);
    expect(precise.nowYear).toBeGreaterThanOrEqual(frozen.nowYear);
    expect(Object.keys(precise.days)).toEqual(Object.keys(frozen.days));
    expect(Object.keys(frozen.days)).toHaveLength(366);
    for (const [slug, before] of Object.entries(frozen.days)) {
      const after = precise.days[slug];
      const pairs = [['lonMin', after.lonMin, before.lonMin], ['lonMax', after.lonMax, before.lonMax]];
      if ((after.nowYear ?? precise.nowYear) === before.now.year) {
        pairs.push(['now.lon', after.nowLon, before.now.lon]);
        expect(after.nowMoon, `${slug} nowMoon`).toBe(before.now.moonSign);
      }
      for (const [name, a, b] of pairs) {
        expect(Math.abs(wrap180(a - b)), `${slug} ${name}`).toBeLessThanOrEqual(0.0061);
      }
      expect(Boolean(after.cusp), slug).toBe(Boolean(before.cusp));
      if (!before.cusp) continue;
      expect([after.cusp.a, after.cusp.b], slug).toEqual([before.cusp.a, before.cusp.b]);
      expect(Object.keys(after.cusp.years), slug).toEqual(Object.keys(before.cusp.years));
    }
  });

  it('stores the birthday degrees so that the pages print the computed arcminute', () => {
    const SIGN_NAMES = ['Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo', 'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces'];
    const DAYS_IN_MONTH = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    const isLeap = (y) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
    const expectedTruncated = (rawLon) => {
      const n = rawLon >= 0 && rawLon < 360 ? rawLon : ((rawLon % 360) + 360) % 360;
      const inSign = n % 30;
      const deg = Math.floor(inSign);
      const min = Math.floor((inSign - deg) * 60);
      return `${deg}°${String(min).padStart(2, '0')}′ ${SIGN_NAMES[Math.floor(n / 30)]}`;
    };
    const [fromYear, toYear] = precise.yearRange;
    const nowYear = precise.nowYear;

    // Spot checks for the rounding-vs-truncation and 4-decimal boundary cases (independent of SITE_NOW_YEAR).
    const jan1_2026 = Math.round(bodyLongitude('Sun', new Date(Date.UTC(2026, 0, 1, 12, 0, 0))) * 1e6) / 1e6;
    expect(formatLongitude(jan1_2026)).toBe('11°04′ Capricorn');
    expect(formatLongitude(precise.days['may-30'].lonMin)).toBe('8°12′ Gemini');
    expect(formatLongitude(precise.days['january-31'].lonMax)).toBe('11°54′ Aquarius');
    // On May 21, 1947 DE440 crosses into Gemini at 22:08:59.981Z; 22 bisection
    // steps left hi in 22:09, while 27 steps (< 0.7 ms) keep it in 22:08.
    expect(precise.days['may-21'].cusp.years['1947']).toBe('22:08');

    let checked = 0;
    for (let m = 1; m <= 12; m += 1) {
      for (let d = 1; d <= DAYS_IN_MONTH[m - 1]; d += 1) {
        const slug = `${MONTHS[m - 1]}-${d}`;
        const day = precise.days[slug];
        const years = [];
        for (let y = fromYear; y <= toYear; y += 1) {
          if (m === 2 && d === 29 && !isLeap(y)) continue;
          years.push(y);
        }
        const ref = bodyLongitude('Sun', new Date(Date.UTC(years[0], m - 1, d, 12, 0, 0)));
        let lonMin = ref;
        let lonMax = ref;
        for (const y of years.slice(1)) {
          let lon = bodyLongitude('Sun', new Date(Date.UTC(y, m - 1, d, 12, 0, 0)));
          while (lon - ref > 180) lon -= 360;
          while (ref - lon > 180) lon += 360;
          lonMin = Math.min(lonMin, lon);
          lonMax = Math.max(lonMax, lon);
        }
        const effectiveNowYear = (m === 2 && d === 29 && !isLeap(nowYear))
          ? [...years].reverse().find((y) => y <= nowYear + 2)
          : nowYear;
        expect(day.nowYear ?? nowYear, `${slug} nowYear`).toBe(effectiveNowYear);
        const nowNoon = new Date(Date.UTC(effectiveNowYear, m - 1, d, 12, 0, 0));
        const nowLon = bodyLongitude('Sun', nowNoon);
        const nowMoon = SIGNS[Math.floor(bodyLongitude('Moon', nowNoon) / 30) % 12];
        expect(day.nowMoon, `${slug} nowMoon`).toBe(nowMoon);

        for (const [label, stored, raw] of [['lonMin', day.lonMin, lonMin], ['lonMax', day.lonMax, lonMax], ['nowLon', day.nowLon, nowLon]]) {
          expect(Math.round(stored * 1e6) / 1e6, `${slug} ${label}`).toBe(stored);
          expect(formatLongitude(stored), `${slug} ${label}`).toBe(expectedTruncated(raw));
          checked += 1;
        }
      }
    }
    expect(checked).toBe(366 * 3);
  });

  it('keeps the browser birth chart calculator within two minutes of the DE440 Sun crossing minute', async () => {
    const sunSignAt = (utc) => {
      const chart = computeChart({ utc, latitude: 0, longitude: 0, houseSystem: 'whole', timeKnown: true });
      const sun = chart.bodies.find((entry) => entry.body === 'Sun');
      return SIGNS[Math.floor(sun.lon / 30) % 12];
    };
    const samples = [
      ['february-19', 2003],
      ['may-21', 1947],
      ['may-21', 1994],
      ['january-20', 2026],
      ['june-21', 2026],
      ['march-20', 1940],
      ['december-21', 2030],
    ];
    await withBrowserEphemeris(() => {
      for (const [slug, year] of samples) {
        const cusp = precise.days[slug].cusp;
        const hhmm = cusp.years[String(year)];
        expect(hhmm, `${slug} ${year}`).toMatch(/^\d{2}:\d{2}$/u);
        const month = MONTHS.indexOf(slug.slice(0, slug.lastIndexOf('-')));
        const day = Number(slug.slice(slug.lastIndexOf('-') + 1));
        const [hour, minute] = hhmm.split(':').map(Number);
        const minuteStart = Date.UTC(year, month, day, hour, minute, 0, 0);
        const minuteEnd = minuteStart + 59_999;
        // Two minutes before the displayed crossing minute must still be sign a;
        // two minutes after the displayed crossing minute must already be sign b.
        expect(sunSignAt(new Date(minuteStart - 120_000)), `${slug} ${year} -2m`).toBe(cusp.a);
        expect(sunSignAt(new Date(minuteEnd + 120_000)), `${slug} ${year} +2m`).toBe(cusp.b);
      }
    });
  });

  it('dates the English and localized birthday pages consistently and keeps UTC lookup guidance on all translated pages', () => {
    expect(BIRTHDAY_HUB_UPDATED).toMatch(/^\d{4}-\d{2}-\d{2}$/u);
    expect(BIRTHDAY_DAY_UPDATED).toMatch(/^\d{4}-\d{2}-\d{2}$/u);
    expect(BIRTHDAY_DE440_MODIFIED_AT).toBe('2026-11-28T00:00:00.000Z');
    expect(BIRTHDAY_ANNUAL_READING_MODIFIED_AT).toMatch(/^\d{4}-\d{2}-\d{2}T00:00:00\.000Z$/u);
    expect(Date.parse(`${BIRTHDAY_HUB_UPDATED}T00:00:00.000Z`)).toBeGreaterThanOrEqual(Date.parse(BIRTHDAY_DE440_MODIFIED_AT));
    expect(Date.parse(`${BIRTHDAY_DAY_UPDATED}T00:00:00.000Z`)).toBeGreaterThanOrEqual(
      Math.max(Date.parse(BIRTHDAY_DE440_MODIFIED_AT), Date.parse(BIRTHDAY_ANNUAL_READING_MODIFIED_AT)),
    );
    const BIRTHDAY_ANNUAL_READING_DATES = new Map([
      [2026, '2026-10-07T00:00:00.000Z'],
    ]);
    expect(
      BIRTHDAY_ANNUAL_READING_DATES.has(precise.nowYear),
      `record the refresh date for SITE_NOW_YEAR=${precise.nowYear} in BIRTHDAY_ANNUAL_READING_DATES and bump BIRTHDAY_ANNUAL_READING_MODIFIED_AT and BIRTHDAY_DAY_UPDATED`,
    ).toBe(true);
    expect(BIRTHDAY_ANNUAL_READING_MODIFIED_AT).toBe(BIRTHDAY_ANNUAL_READING_DATES.get(precise.nowYear));
    const orderedAnnualYears = [...BIRTHDAY_ANNUAL_READING_DATES.keys()].sort((a, b) => a - b);
    for (let i = 1; i < orderedAnnualYears.length; i += 1) {
      const prevDate = BIRTHDAY_ANNUAL_READING_DATES.get(orderedAnnualYears[i - 1]);
      const currDate = BIRTHDAY_ANNUAL_READING_DATES.get(orderedAnnualYears[i]);
      expect(Date.parse(currDate)).toBeGreaterThan(Date.parse(prevDate));
      expect(Date.parse(currDate)).toBeGreaterThan(Date.parse(BIRTHDAY_DE440_MODIFIED_AT));
    }
    const slugs = Object.keys(frozen.days);
    const cuspSlugs = slugs.filter((slug) => Boolean(precise.days[slug].cusp));
    expect(cuspSlugs).toHaveLength(29);
    const localizedTpl = read('src/components/programmatic/LocalizedBirthdayPage.astro');
    expect(localizedTpl).toContain('BIRTHDAY_DE440_MODIFIED_AT,');
    expect(localizedTpl).toContain("text('utcLookupNote'");
    const birthdayStrings = read('src/strings/birthday.ts');
    for (const key of ['everyYear', 'utcLookupNote', 'factIntroSign', 'aSign']) {
      const matches = [...birthdayStrings.matchAll(new RegExp(`^    ${key}: .*UTC`, 'gmu'))];
      expect(matches, `${key} should state UTC across all 4 translated locales`).toHaveLength(4);
    }
    // Keep scripts/accuracy-audit/audit_pages.py ex_birthday() aligned with rendered
    // birthday page text so none of the margin, ingress, degree, or table checks drop silently.
    const auditPagesSrc = read('scripts/accuracy-audit/audit_pages.py');
    const enBirthdayTpl = read('src/pages/birthday/[slug].astro');
    const marginMatch = auditPagesSrc.match(/mm = re\.search\(r'([^']+)' \+ SIGN, t\)/u);
    expect(marginMatch, 'ex_birthday margin regex present').toBeTruthy();
    const SIGN_RE = '(Aries|Taurus|Gemini|Cancer|Leo|Virgo|Libra|Scorpio|Sagittarius|Capricorn|Aquarius|Pisces)';
    const marginRe = new RegExp(marginMatch[1] + SIGN_RE, 'u');
    const factlistMarginTemplate = enBirthdayTpl.match(/<b>No\.<\/b>\s*([^<]+)<\/?>/u)?.[1] ?? '';
    const renderedMarginText = factlistMarginTemplate
      .replaceAll('{dist}', '8.2')
      .replaceAll('{sign.name}', 'Gemini');
    expect(renderedMarginText, 'rendered non-cusp factlist margin text').toContain('At noon UTC');
    expect(marginRe.exec(renderedMarginText)?.slice(1, 3)).toEqual(['8.2', 'Gemini']);
    const faqMarginLine = enBirthdayTpl.match(/\? `No\. ([^`]+)`/u)?.[1] ?? '';
    const renderedFaqMargin = faqMarginLine
      .replaceAll('${yearFrom}', '1940')
      .replaceAll('${yearTo}', '2030')
      .replaceAll('${dist}', '8.2')
      .replaceAll('${sign.name}', 'Gemini')
      .replaceAll('${label}', 'May 30');
    expect(marginRe.exec(renderedFaqMargin)?.slice(1, 3)).toEqual(['8.2', 'Gemini']);
    const ingressMatch = auditPagesSrc.match(/mm = re\.search\(r'In \(\\d\{4\}\) ¶ ' \+ SIGN \+ r' to ' \+ SIGN \+ r'([^']+)', t\)/u);
    expect(ingressMatch, 'ex_birthday ingress regex present').toBeTruthy();
    const ingressRe = new RegExp(`In (\\d{4}) ¶ ${SIGN_RE} to ${SIGN_RE}${ingressMatch[1]}`, 'u');
    const renderedIngress = enBirthdayTpl.includes('during the ${nowReading.atUtc} UTC minute')
      ? 'In 2026 ¶ Pisces to Aries during the 14:45 UTC minute'
      : '';
    expect(ingressRe.exec(renderedIngress)?.slice(1, 6)).toEqual(['2026', 'Pisces', 'Aries', '14', '45']);
  });

  it('reproduces every People placement in people.json to 0.01°', () => {
    const { people } = json('src/data/people.json');
    const degrees = json('src/data/people-degrees.json').people;
    let checked = 0;
    for (const person of people) {
      for (const placement of person.placements) {
        expect(Number(degrees[person.slug][placement.body].toFixed(2)), `${person.slug} ${placement.body}`).toBe(placement.degree);
        checked += 1;
      }
    }
    expect(checked).toBeGreaterThan(5000);
  });

  it('brackets every rising-example day band transition within one minute on @zodiacs/engine', () => {
    expect(RISING_DAY[0].start).toBe(0);
    expect(RISING_DAY.at(-1).end).toBe(1440);
    expect(RISING_DAY.length).toBeGreaterThanOrEqual(12);
    const signAt = (min) => signForLongitude(natalChart({
      utc: new Date(RISING_EXAMPLE.dayStartUtc + min * 60_000).toISOString(),
      latitude: RISING_EXAMPLE.latitude,
      longitude: RISING_EXAMPLE.longitude,
      houseSystem: 'whole',
    }).angles.asc).slug;
    for (let i = 1; i < RISING_DAY.length; i += 1) {
      const prev = RISING_DAY[i - 1];
      const next = RISING_DAY[i];
      expect(prev.end).toBe(next.start);
      expect(prev.sign.slug).not.toBe(next.sign.slug);
      expect(signAt(next.start - 1)).toBe(prev.sign.slug);
      expect(signAt(next.start)).toBe(next.sign.slug);
    }
  });

  it('agrees with @zodiacs/engine on the sample chart all-day Moon sign and full-Moon hours estimate', () => {
    const startMs = Date.parse(SAMPLE_BIRTH.dayStartUtc);
    const endMs = Date.parse(SAMPLE_BIRTH.dayEndUtc);
    const sampleMoonSigns = new Set();
    for (let ms = startMs; ms <= endMs; ms += 6 * 3_600_000) {
      sampleMoonSigns.add(signForLongitude(bodyLongitude('Moon', new Date(ms))).slug);
    }
    sampleMoonSigns.add(signForLongitude(bodyLongitude('Moon', new Date(endMs))).slug);
    expect(SAMPLE_MOON_ALL_DAY).toBe(sampleMoonSigns.size === 1);
    // Bisect the exact full Moon (Moon - Sun = 180°) prior to SAMPLE_BIRTH.utc.
    const birthMs = Date.parse(SAMPLE_BIRTH.utc);
    let lo = birthMs - 24 * 3_600_000;
    let hi = birthMs;
    const diff180 = (ms) => {
      const d = new Date(ms);
      return (((bodyLongitude('Moon', d) - bodyLongitude('Sun', d) - 180) % 360) + 540) % 360 - 180;
    };
    for (let i = 0; i < 30; i += 1) {
      const mid = (lo + hi) / 2;
      if (diff180(mid) < 0) lo = mid; else hi = mid;
    }
    const exactHours = (birthMs - hi) / 3_600_000;
    expect(SAMPLE_HOURS_AFTER_FULL_MOON).toBe(Math.round(exactHours));
  });
});
