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
  ['scripts/moon-distances-de421.py', { sha256: 'cf17a0646b98b02f6d6f923dcc05f4eeb0b469d02c7c3a2a88fd86d4cd02701d', reason: 'reads src/data/sky.json and src/data/moon-distances.json and writes the fixture under scripts/fixtures/moon-distances/' }],
  ['scripts/package-ai-integrations.py', { sha256: 'a2551796c8b79f8e402cc0927ff7ce1595bf1afe27462709cb24ad0106f2103d', reason: 'packages review zip archives under integrations/packages/' }],
]);

/**
 * Helper modules whose exported string or function source is injected into
 * Astro `<script set:html={...}>` tags or raw-HTML/SVG/CSS emitters, or
 * out-of-tree helper modules imported by reviewed build/verification scripts,
 * each pinned to its reviewed SHA-256 so any change requires re-review.
 */
const REVIEWED_INLINE_SCRIPT_GENERATORS = new Map([
  ['docs/phase5/people-pilot/tools/principal-identities.mjs', {
    sha256: 'b2ddad7347bcfea86a95dd640e301d684365e04bf325ac02e4cacdcd1843c1da',
    reason: 'static People pilot identity metadata list (no sky computation)',
  }],
  ['docs/phase5/people-pilot/tools/source-reviews.mjs', {
    sha256: 'c9a3bc8d57926b64010d7826bb8e575fc5739338eefd163416096303ce7c93ca',
    reason: 'static People pilot source-review metadata list (no sky computation)',
  }],
  ['docs/phase5/people-pilot/tools/validate-pilot.mjs', {
    sha256: '3393c52bc8ab46172478a01899b1f837351b32b172f28554dd143757f888952a',
    reason: 'People pilot metadata validator (no sky computation)',
  }],
  ['scripts/registry-research-lib.mjs', {
    sha256: '8bbcd7d6d45ab5e0ae2e1ecd68c705758656b2e6169d8acf76fb474481e90ad9',
    reason: 'renders XML-escaped RSS feed items for registry research with no script elements',
  }],
  ['src/accuracy/sky-check-badge.mjs', {
    sha256: '74ba26652206cb7ba8e2ce3bf8ad68596b0d74707223fecacb3006d19346de3c',
    reason: 'renders static SVG and JSON accuracy badge markup with no script elements',
  }],
  ['src/data/conformance/notes-html.ts', {
    sha256: 'e0606215dab0db513ca064530dc2a0b92a103acb8bee57a91d81323738445e85',
    reason: 'escapes and formats conformance run prose notes with no script tags',
  }],
  ['src/lib/account-v2/profile-access-loader.mjs', {
    sha256: '53b2999043eb1e105680e6bc1be74b77522d2f20606cb026be84b7e59005e04c',
    reason: 'generates the presence loader that imports only the profile-access bootstrap chunk when account sync v2 markers exist',
  }],
  ['src/lib/assistant/guide-loader.mjs', {
    sha256: '0c2a32ae1330226985ec45d1959fb2b8a2d0e81d654a3bcf81078daa98f2b4b7',
    reason: 'generates the deferred Guide shell loader importing only /assets/assistant-ui.js?v=icon-guide-5',
  }],
  ['src/lib/birth-chart-anatomy-story.ts', {
    sha256: 'de1ba5ef1bebc2aaa23ff1969c78fec9f18c8c4c85691b3cf5906e06d28f03c9',
    reason: 'static CSS string for the birth-chart anatomy story figure',
  }],
  ['src/lib/compat-my-sign.ts', {
    sha256: 'afb718eddc7baec211273f10e4b547e2c3147dd1149f7c7e62f7bf4a5c595f97',
    reason: 'DOM-only inline script reading saved sign preference from localStorage to highlight compatibility links',
  }],
  ['src/lib/email/daily-page.ts', {
    sha256: '349ee8ca26c2dc8617a486b2f93262db7b9f593b25a577ced15fb0b0e9ffd98f',
    reason: 'renders static escaped HTML status and confirmation pages with no script elements',
  }],
  ['src/lib/email/server-page.ts', {
    sha256: '0aee6fe374936767927386451839c3d2f057523a9f53d11030063fa774d1ab40',
    reason: 'renders static escaped HTML subscription status pages with no script elements',
  }],
  ['src/lib/glyphs/paths.ts', {
    sha256: 'eb95d8197914fcd8895d60198245c75216c87a9ea843ff9f89f2939c7cd5b888',
    reason: 'static SVG path data for planet, aspect, Chiron, and tool glyphs',
  }],
  ['src/lib/horoscope-wheel.ts', {
    sha256: '21e6f6e694f0d09e2883e3cbfb2627692ccf2e897b7c26b5bf342594ab5e12e6',
    reason: 'renders build-time horoscope sky wheel SVG from the shared Wheel component with no script elements',
  }],
  ['src/lib/profile/navigation-avatar.mjs', {
    sha256: '80d61f56e20faafe281962a267cbb171f0849f717658aef09b2fef5d28cee9a5',
    reason: 'DOM-only inline script rendering the saved sign avatar in the header navigation',
  }],
  ['src/lib/profile/saved-result-link.ts', {
    sha256: 'be0a7773f4c6ad97d340bb6a2f5ee6e2773aab923956d8ade7480b5173f6f716',
    reason: 'DOM-only head script forwarding legacy saved-result URL hashes to /profile/',
  }],
  ['src/lib/return-visits/sky-month.ts', {
    sha256: '102201f2120e57fc85a0f179761967537c2a61687eb99dc9f2e5d6969267725f',
    reason: 'renders static sky-calendar month list HTML with escaped labels and no script tags',
  }],
  ['src/lib/tarot/suit-icons.tsx', {
    sha256: 'a88aed763d1ce1377356a0480c65db2b72972d6fcf555359a506374bfde3172d',
    reason: 'static SVG path data for tarot suit icons',
  }],
  ['src/lib/tool-icons.ts', {
    sha256: '9a459d06c7914610c45206e3d1ac32f7aff612c7ad9b0e1f17c04fca7ad8f7e3',
    reason: 'static SVG path data for tool icons',
  }],
  ['src/lib/widget-theme.ts', {
    sha256: '73f7635284b82984ec0a8e8c803d33c4ae7927bec4a7294615b282a8f926af1c',
    reason: 'DOM-only inline script applying the light/dark embed widget theme query parameter',
  }],
  ['src/lib/widgets.ts', {
    sha256: 'abf32300658b1dec52d2faa1b689ea7b56312ef1f879a25cfbdc49a4f56dea94',
    reason: 'builds same-origin /embed/{kind}/ widget preview URLs from allowlisted widget kinds and themes',
  }],
  ['src/pages/feeds/events/[sign].xml.ts', {
    sha256: 'f944ee60bd4ee1f420e1f34c6aa759081cc5e777a0601b1b3b6aa35e5750ceb4',
    reason: 'sole caller of rssResponse(), passing only XML-escaped signEventsRss() output',
  }],
  ['tests/helpers/chatgpt-gate-server.ts', {
    sha256: '38b617fcc58c17ed5f0270f1d3cfb1f5371975756ab7778c01a114b9b826c7d9',
    reason: 'local HTTP harness serving dist/ and scanned api/_ai/handler for gate verification (no sky computation)',
  }],
  ['tests/visual/browser.mjs', {
    sha256: '20f9ff3c6d797d164f388b115cb42c9484337b6204b99a1ac2af39c2f0fa6b3a',
    reason: 'Playwright Chromium discovery and launch args helper (no sky computation)',
  }],
  ['tests/visual/phase1-evidence-contract.mjs', {
    sha256: '808acc22aff446c23ca604636c3dea947dfd9c61210652fb1991476276b7a97f',
    reason: 'Phase 1 template source SHA-256 contract helper (no sky computation)',
  }],
  ['tests/visual/preview-server.mjs', {
    sha256: '43c17306256473fe4ad0c0a6460fcebc3220d84b47234ec6717d689a6cc184d1',
    reason: 'local Astro preview server helper for visual/browser checks (no sky computation)',
  }],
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
  ['api/_ai/handler.ts', {
    exprs: ["import('../../integrations/generated/accounts-consent.mjs')"],
    reason: 'loads generated OAuth consent page HTML built from src/ai-tools/ by scripts/build-ai-integrations.mjs',
  }],
  ['api/assistant.ts', {
    exprs: ['res.write', 'res.write', 'res.write', 'res.write'],
    bindings: [
      { name: 'res', exact: ['param:res: any', 'param:res: any', 'param:res: any'] },
    ],
    reason: 'writes Server-Sent Events chunks to the Node HTTP response stream (not a DOM document)',
  }],
  ['api/calendar/transits.ts', {
    exprs: [
      "res.setHeader('Content-Type', `${type}; charset=utf-8`)",
      'res.end(body)',
    ],
    fileSha256: '44f30257a00f492e92d8d43a73f15dc22146873374cb4a5c3fca73c8ff48da44',
    reason: 'serves iCalendar (text/calendar) transit feeds and plain text error responses',
  }],
  ['api/email/_birthday-reminder.ts', {
    exprs: [
      "res.setHeader('Content-Type', 'text/html; charset=utf-8')",
      'res.end(body)',
    ],
    generators: ['src/lib/email/daily-page.ts'],
    fileSha256: 'fddc7ed2b8e1a835c0970c65c3db215cef465bfa6925dc7a30ddccdc956f339c',
    reason: 'renders static script-free HTML confirmation and stop pages via dailyEmailPage',
  }],
  ['api/email/_confirm.ts', {
    exprs: [
      "res.setHeader('Content-Type', 'text/html; charset=utf-8')",
      'res.end(body)',
    ],
    generators: ['src/lib/email/daily-page.ts', 'src/lib/email/server-page.ts'],
    fileSha256: 'f2ebcca66ed1066070043de1faaddd4edde14d73bff84ab1cee8d393475f1e93',
    reason: 'renders static script-free HTML confirmation pages via dailyEmailPage and emailStatusPage',
  }],
  ['api/email/_unsubscribe.ts', {
    exprs: [
      "res.setHeader('Content-Type', 'text/html; charset=utf-8')",
      'res.end(body)',
    ],
    generators: ['src/lib/email/daily-page.ts', 'src/lib/email/server-page.ts'],
    fileSha256: '6783dc1db00cda666a0ce5dc70a00a423eeb935ee4136dd213df597002d3f2df',
    reason: 'renders static script-free HTML unsubscribe pages via dailyEmailPage and emailStatusPage',
  }],
  ['api/email/subscribe.ts', {
    exprs: [
      "res.setHeader('Content-Type', 'text/html; charset=utf-8')",
      'res.end(body)',
    ],
    generators: ['src/lib/email/daily-page.ts', 'src/lib/email/server-page.ts'],
    fileSha256: 'b19fb044d894fcf500bb643a9f516933af5e4293a14162371a0b8026279a0d83',
    reason: 'renders static script-free HTML subscription status pages via dailyEmailPage and emailStatusPage',
  }],
  ['api/unsubscribe.ts', {
    exprs: [
      "res.setHeader('Content-Type', `${type}; charset=utf-8`)",
      'res.end(body)',
    ],
    bindings: [
      { name: 'weeklyDigestPage', sha256: '5806134209932ed8bc078f5523b17d7da8f88ef65f111e9fc66f1e904a5b6c31' },
    ],
    fileSha256: 'bc0a6ed20179f3c84f31686725ac1bef2378466e87d083566dd9e12ceae6fabf',
    reason: 'renders static script-free HTML weekly digest unsubscribe confirmation pages',
  }],
  ['scripts/browser-evidence-control.mjs', {
    exprs: ["import { phase1TemplateSourceSha256 } from '../tests/visual/phase1-evidence-contract.mjs';"],
    generators: ['tests/visual/phase1-evidence-contract.mjs'],
    reason: 'reads the SHA-256-pinned Phase 1 template evidence contract helper',
  }],
  ['scripts/build-app.mjs', {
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
  ['scripts/build-astrofolio-share-card.mjs', {
    exprs: ["import(process.env.PLAYWRIGHT_MODULE ?? 'playwright-core')"],
    reason: 'loads Playwright to render share-card PNGs',
  }],
  ['scripts/build-compute-handler.mjs', {
    exprs: ["import { builtinModules } from 'node:module';"],
    reason: 'reads Node builtinModules list for esbuild externals',
  }],
  ['scripts/build-daily-shorts.mjs', {
    exprs: [
      'child.stdin.write',
      'video.write',
      "import(process.env.PLAYWRIGHT_MODULE ?? 'playwright-core')",
    ],
    bindings: [
      { name: 'child', sha256: 'fbc9ba382a7164df52ffb3b1d70bd61cbd1772c6041269767c146f86deaad372' },
      { name: 'video', exact: ['const video = encoder({ file, body, endCard })'] },
    ],
    reason: 'pipes PNG frames to ffmpeg stdin and loads Playwright to render daily short videos',
  }],
  ['scripts/build-end-card.mjs', {
    exprs: ["import(process.env.PLAYWRIGHT_MODULE ?? 'playwright-core')"],
    reason: 'loads Playwright to render end-card assets',
  }],
  ['scripts/build-i18n-additions.mjs', {
    exprs: ['Function(`"use strict"; return (${literal});`)'],
    bindings: [
      { name: 'literal', exact: ['const literal = source.slice(objectStart, end + 1)'] },
    ],
    reason: 'parses data-only English UI copy object literals from TSX components',
  }],
  ['scripts/build-og-cards.mjs', {
    exprs: ["import(process.env.PLAYWRIGHT_MODULE ?? 'playwright')"],
    reason: 'loads Playwright to render legacy OG cards',
  }],
  ['scripts/build-og-void.mjs', {
    exprs: [
      "import(pathToFileURL(resolve(root, 'src/strings/seo.signs.mjs')).href)",
      "import(\n  pathToFileURL(resolve(root, 'src/strings/seo.en.mjs')).href\n)",
      "import(pathToFileURL(resolve(root, 'src/lib/og-art-cards.mjs')).href)",
      "import(pathToFileURL(resolve(root, 'src/strings/seo.ru.mjs')).href)",
      "import(process.env.PLAYWRIGHT_MODULE ?? 'playwright-core')",
      "import('../tests/visual/browser.mjs')",
    ],
    generators: ['tests/visual/browser.mjs'],
    reason: 'loads SEO copy modules, OG art card helpers, Playwright, and the pinned Chromium helper for OG card rendering',
  }],
  ['scripts/build-sky-calendar.mjs', {
    exprs: ["import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].text).toString('base64'))"],
    bindings: [
      { name: 'bundle', exact: ["const bundle = await build({ absWorkingDir: fileURLToPath(root), entryPoints: ['src/ai-tools/widget.ts'], bundle: true, write: false, format: 'esm', platform: 'node', target: 'node22' })"] },
    ],
    reason: 'imports the in-memory esbuild bundle of src/ai-tools/widget.ts to render the Sky Calendar widget HTML',
  }],
  ['scripts/build-story-clips.mjs', {
    exprs: ["import(process.env.PLAYWRIGHT_MODULE ?? 'playwright-core')"],
    reason: 'loads Playwright to render story clips',
  }],
  ['scripts/build-thesis-film.mjs', {
    exprs: ["import(process.env.PLAYWRIGHT_MODULE ?? 'playwright-core')"],
    reason: 'loads Playwright to render thesis film frames',
  }],
  ['scripts/build-thesis-share-plate.mjs', {
    exprs: [
      "res.writeHead(200, { 'content-type': TYPES[extname(target)] ?? 'application/octet-stream' })",
      'res.end(body)',
      "import(process.env.PLAYWRIGHT_MODULE ?? 'playwright-core')",
    ],
    fileSha256: '0abc173dbe151f0020dfcf15a17e4c12b6dea1b5488cfd441fc311e01b776b8f',
    reason: 'serves local static files for Playwright thesis share plate capture and loads Playwright',
  }],
  ['scripts/check-dist.mjs', {
    exprs: [
      'import(pathToFileURL(webMcpPath).href)',
      'import(`${pathToFileURL(webMcpPath).href}?dist-check`)',
    ],
    bindings: [
      { name: 'webMcpPath', exact: ["const webMcpPath = resolve(root, 'assets/webmcp-register.js')"] },
    ],
    reason: 'imports the built WebMCP registration bundle in dist/ to verify exported tools',
  }],
  ['scripts/check-i18n-english-links.mjs', {
    exprs: ["import process from 'node:process';"],
    reason: 'imports node:process only for argv and exitCode, never getBuiltinModule',
  }],
  ['scripts/check-tarot-dist.mjs', {
    exprs: ['serviceWorker'],
    reason: 'destructures the string contents of dist/sw.js passed into tarotDistProblems',
  }],
  ['scripts/drive-precision-preview.mjs', {
    exprs: [
      "res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' }).end(body)",
      "res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' })",
      "res.writeHead(404).end('not found')",
      's.network.serviceWorker',
      's.network.serviceWorker',
    ],
    fileSha256: '742be1ff12081b89d874ff35893bfc0663454bef9e86f027c24eebbc79bd5995',
    reason: 'serves built dist/ files locally and reads recorded Playwright network requests in the precision-preview harness',
  }],
  ['scripts/guide-health-check.mjs', {
    exprs: ["import { findChromium, STABLE_CHROMIUM_ARGS } from '../tests/visual/browser.mjs';"],
    generators: ['tests/visual/browser.mjs'],
    reason: 'uses the SHA-256-pinned Playwright Chromium helper to run Guide health checks',
  }],
  ['scripts/mcp-independent-consumer.mjs', {
    exprs: [
      "require = createRequire(join(consumer, 'package.json'))",
      "createRequire(join(consumer, 'package.json'))",
      "import(pathToFileURL(require.resolve('@modelcontextprotocol/client')))",
      "import(pathToFileURL(require.resolve('@modelcontextprotocol/client/stdio')))",
      'import(pathToFileURL(modulePath))',
      "import(pathToFileURL(join(ROOT, 'api/_compute/local-time.mjs')))",
    ],
    bindings: [
      { name: 'modulePath', exact: ["const modulePath = join(ROOT, 'api/_compute/compute.mjs')"] },
    ],
    reason: 'resolves isolated MCP client packages from consumer/package.json and loads built compute/local-time handlers in consumer verification',
  }],
  ['scripts/mcp-independent-consumer.selftest.mjs', {
    exprs: [
      "new Response(text, {\n          status: 200, headers: { 'content-type': 'text/html', 'x-control': id },\n        })",
      "new Response('x'.repeat(HTTP_EVIDENCE_LIMITS.bodyBytes + 1))",
    ],
    fileSha256: '35fd0e374f198c2d171726e3e2f833d375751eda2c19d491490273cdb63dc92b',
    reason: 'constructs synthetic HTTP responses in the independent consumer self-test harness',
  }],
  ['scripts/people-identity-og-review.mjs', {
    exprs: [
      "import { PRINCIPAL_IDENTITIES } from '../docs/phase5/people-pilot/tools/principal-identities.mjs';",
      "import { sourceReviews } from '../docs/phase5/people-pilot/tools/source-reviews.mjs';",
    ],
    generators: [
      'docs/phase5/people-pilot/tools/principal-identities.mjs',
      'docs/phase5/people-pilot/tools/source-reviews.mjs',
    ],
    reason: 'reads SHA-256-pinned People pilot identity and source-review lists under docs/phase5/people-pilot/tools/ (no sky computation)',
  }],
  ['scripts/record-precision-preview.mjs', {
    exprs: [
      "res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' }).end(await readFile(file))",
      "res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' })",
      "res.writeHead(404).end('not found')",
    ],
    fileSha256: 'da81b2d02f6bb3ac3a3ce9adbe41ef7b5aed7e516959d02dccf5bdc940ebf2c3',
    reason: 'serves built dist/ files locally for recording the precision-preview demo',
  }],
  ['scripts/serve-ai-integrations.mjs', {
    exprs: [
      "import { STUDIO_HTML } from '../integrations/generated/chart-studio.mjs';",
      "res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' })",
      'res.end(chartStudioHostFixture(STUDIO_HTML))',
      "res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'Content-Security-Policy': \"default-src 'none'; script-src 'unsafe-inline'; worker-src blob:; style-src 'unsafe-inline'; img-src data:; font-src data:; connect-src 'none'\" })",
      'res.end(STUDIO_HTML)',
    ],
    fileSha256: '8c46caf36e9411f9358d006c601ff7598709da486ce1df1b9898725b7755b819',
    reason: 'serves the generated chart-studio HTML bundle built from src/ai-tools/ for local preview',
  }],
  ['scripts/serve-chatgpt-gate.ts', {
    exprs: ["import { startGateServer } from '../tests/helpers/chatgpt-gate-server';"],
    generators: ['tests/helpers/chatgpt-gate-server.ts'],
    reason: 'starts the SHA-256-pinned local ChatGPT gate verification server',
  }],
  ['scripts/sky-watch-preview.mjs', {
    exprs: ["import { configuredSkyWatch, createAiNodeHandler, runSkyWatchTick, digest } from '../integrations/generated/sky-watch.mjs';"],
    reason: 'previews the generated sky-watch handler built from src/ai-tools/ by scripts/build-ai-integrations.mjs',
  }],
  ['scripts/validate-people-pilot.mjs', {
    exprs: ["import('../docs/phase5/people-pilot/tools/validate-pilot.mjs')"],
    generators: ['docs/phase5/people-pilot/tools/validate-pilot.mjs'],
    reason: 'delegates to the SHA-256-pinned People pilot metadata validator in docs/phase5/people-pilot/tools/validate-pilot.mjs (no sky computation)',
  }],
  ['scripts/verify-developer-guide-browser.mjs', {
    exprs: [
      "import { findChromium, STABLE_CHROMIUM_ARGS } from '../tests/visual/browser.mjs';",
      "import { withPreview } from '../tests/visual/preview-server.mjs';",
    ],
    generators: ['tests/visual/browser.mjs', 'tests/visual/preview-server.mjs'],
    reason: 'uses the SHA-256-pinned Playwright Chromium and preview-server helpers to verify developer guide pages in browser',
  }],
  ['scripts/verify-developer-guide-examples.mjs', {
    exprs: [
      "import { findChromium } from '../tests/visual/browser.mjs';",
      "response.setHeader('Content-Type', 'text/javascript')",
      "response.end(await readFile(join(scratch, 'browser-bundle.mjs')))",
      "response.setHeader('Content-Type', 'text/html')",
      '<script src="/browser-bundle.mjs">',
      "response.end('<!doctype html><html><body><pre id=\"result\"></pre><script type=\"module\" src=\"/browser-bundle.mjs\"></script></body></html>')",
      "import(pathToFileURL(join(scratch, 'contract.mjs')).href)",
      "response.writeHead(fixture.status, { ...fixture.headers, 'Content-Type': 'application/json' })",
      "response.writeHead(fixture.status, { ...fixture.headers, 'Content-Type': 'application/json' })",
      'import(pathToFileURL(hostedRuntime).href)',
    ],
    bindings: [
      { name: 'scratch', exact: ["const scratch = await mkdtemp(join(tmpdir(), 'zodiacs-developer-guides-'))"] },
      { name: 'hostedRuntime', exact: ["const hostedRuntime = resolve(root, 'api/_ai/runtime.mjs')"] },
    ],
    generators: ['tests/visual/browser.mjs'],
    fileSha256: 'fc2167ee4aa7438aee9f3b4084ba0d7c42ebe7383ba652b4973e3947bbcd6948',
    reason: 'uses the SHA-256-pinned Chromium helper, serves the temporary browser-example and mock JSON API fixtures, and loads transpiled API contract fixtures and built AI runtime to verify developer guide snippets',
  }],
  ['scripts/verify-developer-guide-python.mjs', {
    exprs: [
      "import(pathToFileURL(join(scratch, 'contract.mjs')).href)",
      "response.writeHead(fixture.status, { ...fixture.headers, 'Content-Type': 'application/json' })",
      "response.writeHead(fixture.status, { ...fixture.headers, 'Content-Type': 'application/json' })",
    ],
    bindings: [
      { name: 'scratch', exact: ["const scratch = await mkdtemp(join(tmpdir(), 'zodiacs-python-guide-'))"] },
    ],
    fileSha256: 'e7a5a64caf215341887d08d1b2356351516de80d90f337f4c790b0dfaf4ab3e6',
    reason: 'serves mock JSON API fixtures and loads transpiled API contract fixtures to verify Python developer guide snippets',
  }],
  ['scripts/write-phase1-build-receipt.mjs', {
    exprs: ["import { phase1TemplateSourceSha256, sha256 } from '../tests/visual/phase1-evidence-contract.mjs';"],
    generators: ['tests/visual/phase1-evidence-contract.mjs'],
    reason: 'uses the SHA-256-pinned Phase 1 evidence contract helper to write the build receipt',
  }],
  ['src/ai-tools/http.ts', {
    exprs: [
      'res.setHeader(key, value)',
      'res.setHeader(key, value)',
      'res.setHeader(key, value)',
      'res.setHeader(key, value)',
      'res.write',
      "res.setHeader('Content-Type', 'text/html; charset=utf-8')",
      "res.end(page.CONSENT_HTML.replace('<script type=\"application/json\" id=\"zodiacs-consent-config\"></script>', `<script type=\"application/json\" id=\"zodiacs-consent-config\">${config}</script>`))",
    ],
    bindings: [
      { name: 'res', exact: ['param:res: any', 'param:res: any', 'param:res: any'] },
    ],
    fileSha256: '3d50f50b5d2cc91c8d6d39129f017f638d31ff0721a0a957f14793489af366c6',
    reason: 'writes streamed MCP responses and the generated OAuth consent page HTML (built from src/ai-tools/) to the Node HTTP response',
  }],
  ['src/ai-tools/readings-panel/views-sky-events.tsx', {
    exprs: ['<svg dangerouslySetInnerHTML={{ __html: markup }}>'],
    bindings: [
      { name: 'markup', exact: ["const markup = body === 'Chiron' ? CHIRON_GLYPH : PLANET_GLYPH[body]"] },
      { name: 'PLANET_GLYPH', exact: ["import PLANET_GLYPH from '../../lib/glyphs/paths'"] },
      { name: 'CHIRON_GLYPH', exact: ["import CHIRON_GLYPH from '../../lib/glyphs/paths'"] },
    ],
    generators: ['src/lib/glyphs/paths.ts'],
    reason: 'renders static SVG glyph path markup inside readings-panel sky events',
  }],
  ['src/ai-tools/server.ts', {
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
  ['src/ai-tools/studio/week-client.ts', {
    exprs: ['new Worker(url)'],
    bindings: [
      { name: 'url', exact: ["const url = URL.createObjectURL(new Blob([STUDIO_WEEK_WORKER], { type: 'text/javascript' }))"] },
    ],
    reason: 'spawns the build-inlined STUDIO_WEEK_WORKER blob bundled from src/ai-tools/studio/week-worker.ts by scripts/build-chart-studio.mjs',
  }],
  ['src/ai-tools/studio/window-client.ts', {
    exprs: ['new Worker(url)'],
    bindings: [
      { name: 'url', exact: ["const url = URL.createObjectURL(new Blob([STUDIO_WINDOW_WORKER], { type: 'text/javascript' }))"] },
    ],
    reason: 'spawns the build-inlined STUDIO_WINDOW_WORKER blob bundled from src/ai-tools/studio/window-worker.ts by scripts/build-chart-studio.mjs',
  }],
  ['src/ai-tools/watch/account.html', {
    exprs: ['<script src="/assets/account.js">'],
    reason: 'loads the Sky Watch preview account client script bundled from src/ai-tools/watch/account-client.ts by scripts/build-sky-watch-preview.mjs',
  }],
  ['src/app.jsx', {
    exprs: [
      "import('/assets/registry-token-chart.js')",
      "document.createElement('script')",
      '<div dangerouslySetInnerHTML={{ __html: RAIL_PLACEHOLDER_HTML }}>',
      '<CabinetSurface {...(REGISTRY_AURA_ENABLED ? { href: REGISTRY_AURA_PATH } : {})}>',
    ],
    bindings: [
      { name: 'script', exact: ["const script = document.createElement('script')", "member:script.src = '/assets/gallery.js'"] },
      { name: 'RAIL_PLACEHOLDER_HTML', sha256: '00764aef42647ae65a11dab859caa85ec4a7a0f018021a95d5f6a60ccd0e368b' },
      { name: 'CabinetSurface', exact: ["const CabinetSurface = REGISTRY_AURA_ENABLED ? 'a' : 'div'"] },
    ],
    reason: 'lazy-loads /assets/registry-token-chart.js and /assets/gallery.js on demand, renders static sign-rail placeholder HTML, and spreads the static REGISTRY_AURA_PATH (/registry/collection/) onto the cabinet link',
  }],
  ['src/components/ArtFrame.astro', {
    exprs: ['<img {...imgAttributes}>', '<img {...imgAttributes}>'],
    bindings: [
      { name: 'imgAttributes', sha256: 'ade81ef1e85fdfe73187b6282c299f1d902f1633fc029a6950c0c50212e76a3b' },
    ],
    reason: 'spreads static image dimension, loading, and fetchpriority attributes onto art <img> elements',
  }],
  ['src/components/AspectGlyph.tsx', {
    exprs: ['<svg dangerouslySetInnerHTML={{ __html: markup }}>'],
    bindings: [
      { name: 'markup', exact: ['const markup = ASPECT_GLYPH[type]'] },
      { name: 'ASPECT_GLYPH', exact: ["import ASPECT_GLYPH from '../lib/glyphs/paths'"] },
    ],
    generators: ['src/lib/glyphs/paths.ts'],
    reason: 'renders static SVG aspect glyph paths',
  }],
  ['src/components/EmailCaptureEnhancement.astro', {
    exprs: ['import(enhancementUrl)'],
    bindings: [
      { name: 'enhancementUrl', exact: [
        "import default from '../lib/email/capture-enhancement.js?url'",
        'define-vars:{{ enhancementUrl }}',
      ] },
    ],
    reason: 'loads the static ?url asset for src/lib/email/capture-enhancement.js in the browser',
  }],
  ['src/components/EmbedChart.astro', {
    exprs: ['<script is:inline data-zodiacs-widget-theme set:html={WIDGET_THEME_SCRIPT}>'],
    bindings: [
      { name: 'WIDGET_THEME_SCRIPT', exact: ["import WIDGET_THEME_SCRIPT from '../lib/widget-theme'"] },
    ],
    generators: ['src/lib/widget-theme.ts'],
    reason: 'injects the reviewed DOM-only embed widget theme script',
  }],
  ['src/components/EditionFreshnessGuard.astro', {
    exprs: ['node.setAttribute(attribute, next)'],
    bindings: [
      { name: 'dateNode', sha256: '6dcd3897e11f231bd01d203dc1e785478158e46dfa5d97c547e4e31ea6477b5e' },
    ],
    reason: 'rewrites only aria-label and title attributes inside dateNode when dating an edition',
  }],
  ['src/components/EmbedMoon.astro', {
    exprs: ['<script is:inline data-zodiacs-widget-theme set:html={WIDGET_THEME_SCRIPT}>'],
    bindings: [
      { name: 'WIDGET_THEME_SCRIPT', exact: ["import WIDGET_THEME_SCRIPT from '../lib/widget-theme'"] },
    ],
    generators: ['src/lib/widget-theme.ts'],
    reason: 'injects the reviewed DOM-only embed widget theme script',
  }],
  ['src/components/EmbedSky.astro', {
    exprs: ['<script is:inline data-zodiacs-widget-theme set:html={WIDGET_THEME_SCRIPT}>'],
    bindings: [
      { name: 'WIDGET_THEME_SCRIPT', exact: ["import WIDGET_THEME_SCRIPT from '../lib/widget-theme'"] },
    ],
    generators: ['src/lib/widget-theme.ts'],
    reason: 'injects the reviewed DOM-only embed widget theme script',
  }],
  ['src/components/HorizonDiagram.astro', {
    exprs: ['<line {...tick}>'],
    bindings: [
      { name: 'ticks', exact: ['destruct:const { rising, next, signs, risingDisc, ticks, id } = horizonGeometry(asc)'] },
    ],
    reason: 'spreads numeric SVG line coordinates (x1, y1, x2, y2) onto horizon diagram ticks',
  }],
  ['src/components/HoroscopeProgramPage.astro', {
    exprs: [
      "import.meta.glob<{ default: TransitCatalog }>('../data/transits-*.json', { eager: true })",
      '<svg set:html={PLANET_GLYPH[row.body]}>',
    ],
    bindings: [
      { name: 'PLANET_GLYPH', exact: ["import PLANET_GLYPH from '../lib/glyphs/paths'"] },
    ],
    generators: ['src/lib/glyphs/paths.ts'],
    reason: 'loads static monthly JSON transit catalogs under src/data/ and renders static planet SVG glyphs',
  }],
  ['src/components/Initial.tsx', {
    exprs: ['<span {...a11y}>'],
    bindings: [
      { name: 'a11y', exact: ["const a11y = label ? { role: 'img' as const, 'aria-label': label } : { 'aria-hidden': 'true' as const }"] },
    ],
    reason: 'spreads static accessibility attributes (role/aria-label or aria-hidden) onto the initial badge span',
  }],
  ['src/components/LevelSwitch.astro', {
    exprs: ['<style set:html={levelCss}>'],
    bindings: [
      { name: 'levelCss', exact: ["import default from '../styles/level.css?raw'"] },
    ],
    noScriptCss: ['src/styles/level.css'],
    reason: 'inlines static CSS string for level switch',
  }],
  ['src/components/PlanetGlyph.tsx', {
    exprs: ['<svg dangerouslySetInnerHTML={{ __html: markup }}>'],
    bindings: [
      { name: 'markup', exact: ['const markup = PLANET_GLYPH[body]'] },
      { name: 'PLANET_GLYPH', exact: ["import PLANET_GLYPH from '../lib/glyphs/paths'"] },
    ],
    generators: ['src/lib/glyphs/paths.ts'],
    reason: 'renders static SVG planet glyph paths',
  }],
  ['src/components/SignGuideFacts.astro', {
    exprs: ['<svg set:html={PLANET_GLYPH[fact.glyph]}>'],
    bindings: [
      { name: 'PLANET_GLYPH', exact: ["import PLANET_GLYPH from '../lib/glyphs/paths'"] },
    ],
    generators: ['src/lib/glyphs/paths.ts'],
    reason: 'renders static SVG planet glyph paths',
  }],
  ['src/components/SEO.astro', {
    exprs: ['<script is:inline type="application/ld+json" set:html={graph} />'],
    bindings: [
      { name: 'graph', exact: ["const graph = graphNodes.length\n  ? JSON.stringify({ '@context': 'https://schema.org', '@graph': graphNodes }).replaceAll('<', '\\\\u003c')\n  : null"] },
    ],
    reason: 'serializes structured JSON-LD data with < escaped to \\u003c so it cannot close the script element',
  }],
  ['src/components/SiteFooter.astro', {
    exprs: ["<script is:inline data-guide-loader={GUIDE_LOADER_MARKER} set:html={guideLoaderSource(sectionLocale ? 'en' : locale, { carryPrompt: true })} />"],
    bindings: [
      { name: 'guideLoaderSource', exact: ["import guideLoaderSource from '../lib/assistant/guide-loader.mjs'"] },
    ],
    generators: ['src/lib/assistant/guide-loader.mjs'],
    reason: 'injects the reviewed Guide shell inline loader from guide-loader.mjs',
  }],
  ['src/components/SiteNav.astro', {
    exprs: [
      '<a {...homeEnglishOnly}>',
      '<script is:inline set:html={`(${initProfileNavigation.toString()})();`} />',
      "import('/assets/search-ui.js?v=search-ranking-2')",
    ],
    bindings: [
      { name: 'homeEnglishOnly', exact: ["const homeEnglishOnly = englishOnlyHref('/') ? { hreflang: 'en', title: englishOnlyAria } : {}"] },
      { name: 'initProfileNavigation', exact: ["import initProfileNavigation from '../lib/profile/navigation-avatar.mjs'"] },
    ],
    generators: ['src/lib/profile/navigation-avatar.mjs'],
    reason: 'spreads static hreflang/title attributes on the brand link, injects the reviewed DOM-only header profile avatar initializer, and lazy-loads built /assets/search-ui.js (from scripts/build-search-ui.mjs)',
  }],
  ['src/components/ToolEmblem.astro', {
    exprs: ['<g set:html={PLANET_GLYPH[b.body]}>'],
    bindings: [
      { name: 'PLANET_GLYPH', exact: ["import PLANET_GLYPH from '../lib/glyphs/paths'"] },
    ],
    generators: ['src/lib/glyphs/paths.ts'],
    reason: 'renders static SVG planet glyph paths',
  }],
  ['src/components/ToolGlyph.astro', {
    exprs: ['<svg set:html={markup}>'],
    bindings: [
      { name: 'markup', exact: ["const markup = TOOL_GLYPH[kind] ?? ''"] },
      { name: 'TOOL_GLYPH', exact: ["import TOOL_GLYPH from '../lib/glyphs/paths'"] },
    ],
    generators: ['src/lib/glyphs/paths.ts'],
    reason: 'renders static SVG tool glyph paths',
  }],
  ['src/components/ToolIcon.astro', {
    exprs: ['<svg set:html={icon.body}>'],
    bindings: [
      { name: 'icon', exact: ['const icon = TOOL_ICONS[name]'] },
      { name: 'TOOL_ICONS', exact: ["import TOOL_ICONS from '../lib/tool-icons'"] },
    ],
    generators: ['src/lib/tool-icons.ts'],
    reason: 'renders static SVG tool icon paths',
  }],
  ['src/components/WheelExplain.astro', {
    exprs: ['<div {...rest}>'],
    bindings: [
      { name: 'rest', exact: ['destruct:const { spots, copy, id, class: className, ...rest } = Astro.props'] },
    ],
    reason: 'forwards caller HTML container attributes (data-*, id, aria-*) onto the wheel explanation wrapper div',
  }],
  ['src/components/birthday/BirthdayDial.astro', {
    exprs: ['<style set:html={styles}>'],
    bindings: [
      { name: 'styles', sha256: 'e8f893e753dec3ef98b80346316670c0ea5ac1b3e28510d4407602abe0695cbb' },
    ],
    reason: 'inlines static CSS string for birthday dial',
  }],
  ['src/components/compat/PairAnglePlate.astro', {
    exprs: ['<style set:html={styles}>'],
    bindings: [
      { name: 'styles', sha256: 'f56ce892c3964f3791aba74fb7021454bca0f63899dda5a1087cc1ddc1b9de10' },
    ],
    reason: 'inlines static CSS string for pair angle plate',
  }],
  ['src/components/compat/PairProse.astro', {
    exprs: ['<Fragment set:html={html}>'],
    bindings: [
      { name: 'html', exact: ["const html = [\n  body.slice(0, headingStarts[1]),\n  rooms,\n  body.slice(headingStarts[1], pullAt),\n  pull,\n  body.slice(pullAt),\n].join('')"] },
      { name: 'body', exact: ["const body = await Astro.slots.render('default')"] },
      { name: 'rooms', exact: ["const rooms = Astro.slots.has('rooms') ? await Astro.slots.render('rooms') : ''"] },
      { name: 'pull', exact: ["const pull = Astro.slots.has('pull') ? await Astro.slots.render('pull') : ''"] },
    ],
    reason: 'splices build-time MDX slot prose with art frames and pull quotes',
  }],
  ['src/components/guide/GuidePlace.astro', {
    exprs: ['<svg set:html={glyph}>'],
    bindings: [
      { name: 'glyph', exact: ["const glyph = kind === 'rising' ? RISING : PLANET_GLYPH[kind === 'sun' ? 'Sun' : 'Moon']"] },
      { name: 'RISING', exact: ["const RISING = '<path d=\"M3 17h18M7 17a5 5 0 0 1 10 0M12 6v3M5.6 9.6l1.8 1.8M18.4 9.6l-1.8 1.8\"/>'"] },
      { name: 'PLANET_GLYPH', exact: ["import PLANET_GLYPH from '../../lib/glyphs/paths'"] },
    ],
    generators: ['src/lib/glyphs/paths.ts'],
    reason: 'renders static SVG glyph paths',
  }],
  ['src/components/guide/GuideWhere.astro', {
    exprs: [
      '<line {...l}>',
      '<line {...l}>',
      '<svg set:html={PLANET_GLYPH[planet]}>',
    ],
    bindings: [
      { name: 'spokes', exact: ["const spokes = SIGNS.map((_, i) => {\n  const [x1, y1] = pt(R_CORE, startAngle(i));\n  const [x2, y2] = pt(R_BAND, startAngle(i));\n  return { x1: f(x1), y1: f(y1), x2: f(x2), y2: f(y2) };\n})"] },
      { name: 'ticks', sha256: 'fbbb1df57d7b665d0266d9efae83bf17a6e66314d2f822c01ac2b2b07c8aff25' },
      { name: 'PLANET_GLYPH', exact: ["import PLANET_GLYPH from '../../lib/glyphs/paths'"] },
    ],
    generators: ['src/lib/glyphs/paths.ts'],
    reason: 'spreads numeric SVG line coordinates onto spoke/tick elements and renders static SVG planet glyph paths',
  }],
  ['src/components/guide/SunYearPlate.astro', {
    exprs: ['<style set:html={styles}>'],
    bindings: [
      { name: 'styles', sha256: 'cdc5135c172f75e76effeb5bcc7b19e07fe06d714093b696e364fdf59468d63b' },
    ],
    reason: 'inlines static CSS string for Sun year plate',
  }],
  ['src/components/learn/LocalizedRisingPage.astro', {
    exprs: [
      '<a {...hubLink.attrs}>',
      '<a {...guideLink.attrs}>',
      '<a {...hubLink.attrs}>',
      '<a {...chartLink.attrs}>',
      '<a {...risingLink(prevSign).attrs}>',
      '<a {...risingLink(s).attrs}>',
      '<a {...risingLink(nextSign).attrs}>',
    ],
    bindings: [
      { name: 'link', sha256: '2b11c43ec0b3398a776802cc371a8556743d53f526454c283553f51df12d774e' },
      { name: 'hubLink', exact: ["const hubLink = link('/rising-sign/')"] },
      { name: 'guideLink', exact: ['const guideLink = link(`/${sign.slug}/`)'] },
      { name: 'chartLink', exact: ["const chartLink = link('/birth-chart/')"] },
      { name: 'risingLink', exact: ['const risingLink = (s: Sign) => link(`/rising-sign/${s.slug}/`)'] },
    ],
    reason: 'spreads static hreflang/title link metadata for localized rising-sign cross-links',
  }],
  ['src/components/learn/NatalAspectPairPage.astro', {
    exprs: ['<style set:html={styles}>'],
    bindings: [
      { name: 'styles', exact: ["import default from '../../styles/natal-aspects.css?raw'"] },
    ],
    noScriptCss: ['src/styles/natal-aspects.css'],
    reason: 'inlines static CSS string for natal aspect pair page',
  }],
  ['src/components/learn/NatalAspectsHubSection.astro', {
    exprs: ['<style set:html={styles}>'],
    bindings: [
      { name: 'styles', exact: ["import default from '../../styles/natal-aspects.css?raw'"] },
    ],
    noScriptCss: ['src/styles/natal-aspects.css'],
    reason: 'inlines static CSS string for natal aspects hub section',
  }],
  ['src/components/localized/LocalizedBirthChart.astro', {
    exprs: [
      "<a {...linkTo('/learn/how-to-read-a-birth-chart/')}>",
      "<a {...linkTo('/birth-chart/three-dimensions/')}>",
      "<a {...linkTo('/today/')}>",
      "<a {...linkTo('/learn/glossary/')}>",
      "<a {...linkTo('/birth-chart/someone-else/')}>",
    ],
    bindings: [
      { name: 'linkTo', exact: ["const linkTo = (path: string) => (englishOnly(path)\n  ? { href: path, hreflang: 'en', title: cue.aria }\n  : { href: href(path) })"] },
    ],
    reason: 'spreads static path/hreflang/title link attributes onto localized birth-chart internal links',
  }],
  ['src/components/localized/LocalizedHome.astro', {
    exprs: [
      '<a {...englishAttrs(c.sky.link)}>',
      '<a {...englishAttrs(c.today.all)}>',
      '<a {...englishAttrs(item.label)}>',
      "<a {...englishAttrs('Zodiacs LLC')}>",
      "discs[i].setAttribute(attribute, discs[i].getAttribute('data-' + attribute))",
    ],
    bindings: [
      { name: 'englishAttrs', exact: ["const englishAttrs = (label: string) => ({\n  hreflang: 'en',\n  title: cue.aria,\n  'aria-label': `${label}. ${cue.aria}`,\n})"] },
      { name: 'attribute', exact: ["var attribute = discs[i].tagName.toLowerCase() === 'img' ? 'src' : 'href'"] },
    ],
    reason: 'spreads static hreflang/title/aria-label attributes on English links and sets only src or href on homepage sign disc image elements',
  }],
  ['src/components/localized/LocalizedHorizonDiagram.astro', {
    exprs: ['<line {...tick}>'],
    bindings: [
      { name: 'ticks', exact: ['destruct:const { rising, next, signs, risingDisc, ticks, id } = horizonGeometry(asc)'] },
    ],
    reason: 'spreads numeric SVG line coordinates (x1, y1, x2, y2) onto localized horizon diagram ticks',
  }],
  ['src/components/localized/LocalizedHoroscope.astro', {
    exprs: [
      '<style set:html={focusCss}>',
      "<a {...englishAttrs(local('/horoscopes/'))}>",
      '<a {...englishAttrs(local(`/horoscopes/${other.slug}/`))}>',
      "<a {...englishAttrs(local('/methodology/'))}>",
      '<svg set:html={PLANET_GLYPH[row.body]}>',
      "<a {...englishAttrs(local('/today/'))}>",
      "<a {...englishAttrs(local('/birth-chart/'))}>",
      "<a {...englishAttrs(local('/transits/'))}>",
      '<a {...englishAttrs(local(`/rising-sign/${sign.slug}/`))}>',
      "<a {...englishAttrs(local('/horoscopes/'))}>",
      '<a {...englishAttrs(local(`/${sign.slug}/`))}>',
      "<a {...englishAttrs(local('/horoscopes/'))}>",
      '<a {...englishAttrs(local(`/horoscopes/${other.slug}/`))}>',
      "<a {...englishAttrs(local('/methodology/'))}>",
    ],
    bindings: [
      { name: 'focusCss', sha256: 'ba33907a3eb903be1566932f4a6c80785c9174563fee42d9dee4928d32131c41' },
      { name: 'englishAttrs', exact: ["const englishAttrs = (href: string) => (href.startsWith(`/${locale}/`) || !href.startsWith('/')\n  ? {}\n  : { hreflang: 'en', title: englishOnlyCue(locale)?.aria })"] },
      { name: 'PLANET_GLYPH', exact: ["import PLANET_GLYPH from '../../lib/glyphs/paths'"] },
    ],
    generators: ['src/lib/glyphs/paths.ts'],
    reason: 'inlines static focus CSS, spreads static hreflang/title attributes on English fallback links, and renders static SVG planet glyph paths',
  }],
  ['src/components/localized/LocalizedHoroscopeHub.astro', {
    exprs: [
      '<a {...englishAttrs(local(`/horoscopes/${sign.slug}/`))}>',
      '<a {...englishAttrs(local(`/horoscopes/${sign.slug}/`))}>',
      "<a {...englishAttrs(local('/birth-chart/'))}>",
      "<a {...englishAttrs(local('/today/'))}>",
      "<a {...englishAttrs(local('/methodology/'))}>",
    ],
    bindings: [
      { name: 'englishAttrs', exact: ["const englishAttrs = (href: string) => (href.startsWith(`/${locale}/`) || !href.startsWith('/')\n  ? {}\n  : { hreflang: 'en', title: englishOnlyCue(locale)?.aria })"] },
    ],
    reason: 'spreads static hreflang/title attributes on English fallback links in the localized horoscope hub',
  }],
  ['src/components/localized/LocalizedRisingSign.astro', {
    exprs: [
      '<a {...linkAttrs(guidePath(example.sign))}>',
      '<a {...linkAttrs(path)}>',
    ],
    bindings: [
      { name: 'linkAttrs', exact: ["const linkAttrs = (path: string) => (englishOnly(path) ? { hreflang: 'en', title: cue.aria } : {})"] },
    ],
    reason: 'spreads static hreflang/title attributes on English fallback links in the localized rising sign page',
  }],
  ['src/components/localized/LocalizedSignTitles.astro', {
    exprs: ['<Fragment set:html={localized}>'],
    bindings: [
      { name: 'html', exact: ["const html = await Astro.slots.render('default')"] },
      { name: 'localized', exact: ["const localized = html.replace(/<title>([^<]+)<\\/title>/g, (title, name: string) => {\n  const local = byName.get(name);\n  return local ? `<title>${local}</title>` : title;\n})"] },
    ],
    reason: 'rewrites SVG <title> elements inside rendered wheel slot HTML to localized sign names',
  }],
  ['src/components/localized/LocalizedSvgTitles.astro', {
    exprs: ['<Fragment set:html={html}>'],
    bindings: [
      { name: 'html', sha256: 'aa1c289c1ba4a939f39a69a92515b9ac344c04ca21636d553b4f23d1c1c232ea' },
    ],
    reason: 'rewrites SVG <title> elements inside rendered wheel slot HTML to localized sign names',
  }],
  ['src/components/localized/LocalizedToday.astro', {
    exprs: [
      "import.meta.glob<{ default: TransitCatalog }>('../../data/transits-*.json', { eager: true })",
      "<a {...englishAttrs(local('/transits/'))}>",
      "<a {...englishAttrs(local('/moon-phase/'))}>",
      "<a {...englishAttrs(local('/horoscopes/'))}>",
      '<a {...englishAttrs(local(`/horoscopes/${entry.slug}/`))}>',
      '<a {...englishAttrs(local(`/${entry.slug}/`))}>',
      "<a {...englishAttrs(local('/birth-chart/'))}>",
      "<svg set:html={PLANET_GLYPH[row.body] ?? ''}>",
      "<svg set:html={PLANET_GLYPH[event.body] ?? ''}>",
      "<a {...englishAttrs(local('/sky-calendar/'))}>",
      "<a {...englishAttrs(local('/retrogrades/'))}>",
      "<svg set:html={PLANET_GLYPH[row.planet] ?? ''}>",
      "<svg set:html={PLANET_GLYPH[aspect.a] ?? ''}>",
      "<svg set:html={ASPECT_GLYPH[aspect.type] ?? ''}>",
      "<svg set:html={PLANET_GLYPH[aspect.b] ?? ''}>",
      "<a {...englishAttrs(local('/tools/'))}>",
      '<a {...englishAttrs(tool.href)}>',
      "<a {...englishAttrs(local('/methodology/'))}>",
    ],
    bindings: [
      { name: 'englishAttrs', exact: ["const englishAttrs = (href: string) => (href.startsWith(`/${locale}/`) || !href.startsWith('/')\n  ? {}\n  : { hreflang: 'en', title: englishOnlyCue(locale)?.aria })"] },
      { name: 'PLANET_GLYPH', exact: ["import PLANET_GLYPH from '../../lib/glyphs/paths'"] },
      { name: 'ASPECT_GLYPH', exact: ["import ASPECT_GLYPH from '../../lib/glyphs/paths'"] },
    ],
    generators: ['src/lib/glyphs/paths.ts'],
    reason: 'loads static monthly JSON transit catalogs under src/data/, spreads static hreflang/title attributes on English fallback links, and renders static planet and aspect SVG glyphs',
  }],
  ['src/components/localized/today-copy-registry.ts', {
    exprs: ["import.meta.glob<Record<string, DailyCopySet>>(\n  ['../../lib/locale-expansion/daily-copy/fr.ts', '../../lib/locale-expansion/daily-copy/it.ts', '../../lib/locale-expansion/daily-copy/ru.ts'],\n  { eager: true },\n)"],
    reason: 'loads localized daily copy modules under src/lib/locale-expansion/daily-copy/',
  }],
  ['src/components/return-visits/SkyMonth.astro', {
    exprs: [
      '<div set:html={html}>',
      '<script type="application/json" data-sky-events set:html={JSON.stringify(events).replace(/</g, \'\\\\u003c\')} />',
      'body.innerHTML = skyMonthHtml(events, { year: y, month: m, locale, timeZone, today })',
    ],
    bindings: [
      { name: 'html', exact: ["const html = skyMonthHtml(events, { year: start.y, month: start.m, locale, timeZone: 'UTC' })"] },
      { name: 'body', sha256: 'bea17f365657fa2f2873baf631d396168b1788a68a83643eaec719655f32c804' },
      { name: 'skyMonthHtml', exact: [
        "import skyMonthHtml from '../../lib/return-visits/sky-month'",
        "import skyMonthHtml from '../../lib/return-visits/sky-month'",
      ] },
    ],
    generators: ['src/lib/return-visits/sky-month.ts'],
    reason: 'renders build-time and client-paged sky calendar month markup from skyMonthHtml and embeds < escaped JSON event data',
  }],
  ['src/components/sky/FullMoonYearPlate.astro', {
    exprs: ['<style set:html={styles}>'],
    bindings: [
      { name: 'styles', sha256: 'd7e1cd471b63d6b5498c430dbba3579307786fc59a8aa9841ba059c979eaa857' },
    ],
    reason: 'inlines static CSS string for full moon year plate',
  }],
  ['src/components/sky/MercuryYearPlate.astro', {
    exprs: ['<style set:html={styles}>'],
    bindings: [
      { name: 'styles', sha256: 'fb8d9997494bf60b9eb45306c425ed3e0d337c49bb438e236b54d759a46eb075' },
    ],
    reason: 'inlines static CSS string for Mercury year plate',
  }],
  ['src/exchange/tape.mjs', {
    exprs: ['document.createElement(tag)'],
    bindings: [
      { name: 'el', exact: ["decl:function el(tag, className, text) {\n  const node = document.createElement(tag);\n  if (className) node.className = className;\n  if (text != null) node.textContent = text;\n  return node;\n}"] },
    ],
    reason: 'UI table-row helper creating static table tags only',
  }],
  ['src/exchange/terminal.mjs', {
    exprs: ['document.createElement(tag)'],
    bindings: [
      { name: 'el', exact: ["decl:function el(tag, className, text) {\n  const node = document.createElement(tag);\n  if (className) node.className = className;\n  if (text != null) node.textContent = text;\n  return node;\n}"] },
    ],
    reason: 'UI terminal helper creating static layout/control tags only',
  }],
  ['src/islands/BirthTimeWindowEntry.tsx', {
    exprs: ['<surface.BirthTimeWindow {...props}>'],
    bindings: [
      { name: 'surface', exact: ['destruct:const [surface,setSurface]=useState<Surface|null>(null)'] },
      { name: 'open', exact: ["decl:async function open(){\n  if(busy)return;setBusy(true);setError(false);\n  try{const module=await import('./BirthTimeWindow');if(mounted.current)setSurface(module);}\n  catch{if(mounted.current)setError(true);}\n  finally{if(mounted.current)setBusy(false);}\n }"] },
      { name: 'props', exact: ['param:props:BirthTimeWindowProps'] },
    ],
    reason: 'forwards typed BirthTimeWindowProps to the lazy-loaded scanned BirthTimeWindow Preact component',
  }],
  ['src/islands/DeveloperDemo.tsx', {
    exprs: ['import(/* @vite-ignore */ PLAYGROUND_ENGINE_PATH)'],
    bindings: [
      { name: 'PLAYGROUND_ENGINE_PATH', exact: ["import PLAYGROUND_ENGINE_PATH from '../lib/developer-playground'"] },
      { file: 'src/lib/developer-playground.ts', name: 'PLAYGROUND_ENGINE_PATH', exact: ["const PLAYGROUND_ENGINE_PATH = '/developers/playground/engine.mjs'"] },
    ],
    reason: 'loads built /developers/playground/engine.mjs from src/lib/compute-api/playground.ts',
  }],
  ['src/islands/DeveloperPlayground.tsx', {
    exprs: ['import(/* @vite-ignore */ PLAYGROUND_ENGINE_PATH)'],
    bindings: [
      { name: 'PLAYGROUND_ENGINE_PATH', exact: ["import PLAYGROUND_ENGINE_PATH from '../lib/developer-playground'"] },
      { file: 'src/lib/developer-playground.ts', name: 'PLAYGROUND_ENGINE_PATH', exact: ["const PLAYGROUND_ENGINE_PATH = '/developers/playground/engine.mjs'"] },
    ],
    reason: 'loads built /developers/playground/engine.mjs from src/lib/compute-api/playground.ts',
  }],
  ['src/islands/MoonJournalReminder.tsx', {
    exprs: ["navigator.serviceWorker.register('/sw.js', { scope: '/' })"],
    reason: 'registers the site service worker /sw.js built by scripts/build-service-worker.mjs for push reminders',
  }],
  ['src/islands/PushOptIn.tsx', {
    exprs: ["navigator.serviceWorker.register('/sw.js', { scope: '/' })"],
    reason: 'registers the site service worker /sw.js built by scripts/build-service-worker.mjs for push notifications',
  }],
  ['src/islands/aspect-patterns/AspectPatternFeature.tsx', {
    exprs: [
      '<PatternDisclosure {...props}>',
      '<Panel {...props}>',
    ],
    bindings: [
      { name: 'loadPanel', exact: ["const loadPanel = createModuleLoader(() => import('./AspectPatternPanel'))"] },
      { name: 'Panel', exact: ['const Panel = module?.default'] },
      { name: 'props', exact: ['param:props: AspectPatternFeatureProps', 'param:props: AspectPatternFeatureProps'] },
    ],
    reason: 'forwards typed AspectPatternFeatureProps to internal PatternDisclosure and the lazy-loaded scanned AspectPatternPanel Preact component',
  }],
  ['src/islands/synastry/CompositeWheel.tsx', {
    exprs: ["<g dangerouslySetInnerHTML={{ __html: PLANET_GLYPH[point.body] ?? '' }}>"],
    bindings: [
      { name: 'PLANET_GLYPH', exact: ["import PLANET_GLYPH from '../../lib/glyphs/paths'"] },
    ],
    generators: ['src/lib/glyphs/paths.ts'],
    reason: 'renders static SVG planet glyph paths inside composite chart wheel',
  }],
  ['src/islands/transit/renderTransitOverlay.tsx', {
    exprs: ["<g dangerouslySetInnerHTML={{ __html: PLANET_GLYPH[b.body] ?? '' }}>"],
    bindings: [
      { name: 'PLANET_GLYPH', exact: ["import PLANET_GLYPH from '../../lib/glyphs/paths'"] },
    ],
    generators: ['src/lib/glyphs/paths.ts'],
    reason: 'renders static SVG planet glyph paths inside transit overlay',
  }],
  ['src/layouts/Base.astro', {
    exprs: [
      '<script is:inline data-profile-access-loader set:html={accountAccessLoader} />',
      "import('/assets/webmcp-register.js?v=calculators-1')",
      "document.createElement('script')",
      "document.createElement('script')",
      "navigator.serviceWorker.register('/sw.js', { scope: '/' })",
    ],
    bindings: [
      { name: 'accountAccessLoader', exact: ["const accountAccessLoader = accountSyncV2Enabled && !accountAccessEager\n  ? profileAccessLoaderScript({\n    notifyHome: props.path === '/',\n    src: import.meta.env.DEV ? PROFILE_ACCESS_DEV_ENTRY : PROFILE_ACCESS_CHUNK_PLACEHOLDER,\n    keys: profileAccessMarkerKeys({\n      supabaseAuthKey: supabaseAuthStorageKeyName(import.meta.env.PUBLIC_SUPABASE_URL),\n      ownerKey: ACCOUNT_V2_LOCAL_OWNER_KEY,\n      retainedOwnerKey: ACCOUNT_V2_RETAINED_OWNER_KEY,\n      profileKeys: [...ACCOUNT_BOUNDARY_PROFILE_KEYS, PROFILE_SUN_SIGN_KEY],\n    }),\n  })\n  : null"] },
      { name: 'profileAccessLoaderScript', exact: ["import profileAccessLoaderScript from '../lib/account-v2/profile-access-loader.mjs'"] },
      { name: 'PROFILE_ACCESS_DEV_ENTRY', exact: ["import PROFILE_ACCESS_DEV_ENTRY from '../lib/account-v2/profile-access-loader.mjs'"] },
      { name: 'PROFILE_ACCESS_CHUNK_PLACEHOLDER', exact: ["import PROFILE_ACCESS_CHUNK_PLACEHOLDER from '../lib/account-v2/profile-access-loader.mjs'"] },
      { name: 'remoteScript', exact: ["var remoteScript = document.createElement('script')", 'member:remoteScript.src = plausibleScriptUrl'] },
      { name: 'plausibleScriptUrl', exact: [
        'const plausibleScriptUrl = import.meta.env.PUBLIC_PLAUSIBLE_SCRIPT_URL?.trim()',
        "define-vars:{{\n          plausibleScriptUrl,\n          plausibleEndpoint,\n          plausibleDomain,\n          guidePrivateSessionKey: GUIDE_PRIVATE_SESSION_KEY,\n          analyticsEventProps: ANALYTICS_EVENT_PROPS,\n          analyticsEventValues: ANALYTICS_EVENT_VALUES,\n          hookEvents: ANALYTICS_HOOK_EVENTS,\n        }}",
      ] },
      { name: 'insights', exact: ["var insights = document.createElement('script')", 'member:insights.textContent = code'] },
      { name: 'code', exact: ['param:code', "callback-sha256:47cba567fe39c122a73ab90472c09b25042efc521db30cdb4944898732192567"] },
      { name: 'origFetch', exact: ['var origFetch = window.fetch'] },
    ],
    generators: ['src/lib/account-v2/profile-access-loader.mjs'],
    reason: 'loads built /assets/webmcp-register.js (from src/lib/webmcp/register.ts), reviewed Plausible analytics, hardened /_vercel/insights/script.js web analytics, account-sync presence loader, and /sw.js service worker',
  }],
  ['src/lib/account-api/handler.ts', {
    exprs: ['res.setHeader(name, value)'],
    fileSha256: '8d088bc006391149236bacf496001300ee8bc7b174a307eda177cd02ea71f84d',
    reason: 'applies CORS and cache headers to JSON account-sync API responses',
  }],
  ['src/lib/assistant/guide-bootstrap.ts', {
    exprs: ['import(DRAWER_MODULE_HREF)'],
    bindings: [
      { name: 'DRAWER_MODULE_HREF', exact: ["const DRAWER_MODULE_HREF = '/assets/assistant-drawer.js?v=icon-guide-5'"] },
    ],
    reason: 'loads built /assets/assistant-drawer.js from src/lib/assistant/open-assistant.ts',
  }],
  ['src/lib/assistant/open-assistant.ts', {
    exprs: ['document.createElement(part.kind)'],
    reason: 'renders parsed markdown inline emphasis tags (strong/em only) into DOM nodes',
  }],
  ['src/lib/compute-api/handler.ts', {
    exprs: [
      'res.setHeader(name, value)',
      'res.end(body)',
    ],
    fileSha256: 'ed6f496a004853da341ff2fb49d409db4d1833fbce42a99a046091afa1f1ad27',
    reason: 'writes JSON and OpenAPI responses for the compute API handler',
  }],
  ['src/lib/events/catalog.ts', {
    exprs: ["import.meta.glob('../../data/transits-*.json', { eager: true })"],
    reason: 'loads static monthly JSON transit catalogs under src/data/',
  }],
  ['src/lib/events/feeds.ts', {
    exprs: ["new Response(xml, { headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' } })"],
    bindings: [
      { name: 'rssResponse', sha256: '9465d32c7b61d6cd1c4275cef78479e0ed3ee41640e4c0caaba735e6f7bcd85c' },
    ],
    generators: ['src/pages/feeds/events/[sign].xml.ts'],
    fileSha256: '2d06f96104e5f30aacf9b53fcac2260e46f4634f884d0646f61759eaba4595e9',
    reason: 'serves XML-escaped RSS 2.0 sky event feeds with no script elements',
  }],
  ['src/lib/events/interpretations.ts', {
    exprs: ["import.meta.glob('../../data/transits-*.json', { eager: true })"],
    reason: 'loads static monthly JSON transit catalogs under src/data/',
  }],
  ['src/lib/guide-server/handler.ts', {
    exprs: [
      "res.setHeader('Content-Type', contentType)",
      'res.write',
    ],
    bindings: [
      { name: 'res', exact: ['param:res: any', 'param:res: any', 'param:res: any', 'param:res: any', 'param:res: any', 'param:res: any'] },
    ],
    fileSha256: '4c6a37eb21b8a93ded1be26629766c436c496900827b411c107400c097dc5f53',
    reason: 'sets JSON or text/event-stream content type and writes Server-Sent Events chunks to the Node HTTP response stream',
  }],
  ['src/lib/horoscopes.ts', {
    exprs: ["import.meta.glob<{ default: TransitFile }>(\n  '../data/transits-*.json',\n  { eager: true },\n)"],
    reason: 'loads static monthly JSON transit catalogs under src/data/',
  }],
  ['src/lib/learning-progress.ts', {
    exprs: ['env.write'],
    bindings: [
      { name: 'env', exact: ['param:env: LearningEnvironment'] },
    ],
    reason: 'persists JSON learning progress via the LearningEnvironment storage adapter (not a DOM document)',
  }],
  ['src/lib/locale-expansion/horoscope/modules.ts', {
    exprs: ["import.meta.glob<Record<string, HoroscopeLocaleModule>>(\n  ['./es.ts', './pt.ts', './fr.ts', './it.ts', './ru.ts'],\n  { eager: true },\n)"],
    reason: 'loads localized horoscope copy modules under src/lib/locale-expansion/horoscope/',
  }],
  ['src/lib/locale-expansion/horoscope/month.ts', {
    exprs: ["import.meta.glob<string>('../../../content/horoscopes/*.mdx', {\n  eager: true, query: '?raw', import: 'default',\n})"],
    reason: 'loads raw MDX text for monthly horoscopes under src/content/horoscopes/',
  }],
  ['src/lib/locale-expansion/lunation/modules.ts', {
    exprs: ["import.meta.glob<Record<string, LunationCopy>>(['./es.ts', './pt.ts', './fr.ts', './it.ts', './ru.ts'], { eager: true })"],
    reason: 'loads localized lunation copy modules under src/lib/locale-expansion/lunation/',
  }],
  ['src/lib/locale-expansion/zodiac-dates/modules.ts', {
    exprs: ["import.meta.glob<Record<string, ZodiacDatesCopy>>(['./es.ts', './pt.ts', './fr.ts', './it.ts', './ru.ts'], { eager: true })"],
    reason: 'loads localized zodiac-dates copy modules under src/lib/locale-expansion/zodiac-dates/',
  }],
  ['src/lib/search/open-search.ts', {
    exprs: ["head.innerHTML = '<svg width=\"15\" height=\"15\" viewBox=\"0 0 15 15\" fill=\"none\" aria-hidden=\"true\"><circle cx=\"6.5\" cy=\"6.5\" r=\"4.75\" stroke=\"currentColor\" stroke-width=\"1.4\"/><path d=\"M10.5 10.5L13.5 13.5\" stroke=\"currentColor\" stroke-width=\"1.4\" stroke-linecap=\"round\"/></svg>'"],
    bindings: [
      { name: 'head', sha256: 'a4b1712b22b4caf17b42f2d5cddc1251b303c1069363b5a7c6e1c29c17863cbd' },
    ],
    reason: 'inserts a static magnifying-glass SVG literal into the site search modal header',
  }],
  ['src/lib/share-cards/cards.ts', {
    exprs: ["import.meta.glob<Record<string, BigThreeLines>>('./big-three-lines/{en,es,pt,fr,it}.ts', { eager: true })"],
    reason: 'loads localized Big Three share-card copy modules under src/lib/share-cards/big-three-lines/',
  }],
  ['src/lib/tarot/suit-icons.tsx', {
    exprs: ['<svg dangerouslySetInnerHTML={{ __html: SUIT_PATHS[suit] }}>'],
    bindings: [
      { name: 'SUIT_PATHS', sha256: 'af5ed531f70c536ba2690851447748f04aa2e31a43d1055c7d6bda2899cc6e90' },
    ],
    reason: 'renders static SVG tarot suit icon paths',
  }],
  ['src/lib/webmcp/register.ts', {
    exprs: ['import(/* @vite-ignore */ CALCULATOR_RUNTIME_URL)'],
    bindings: [
      { name: 'CALCULATOR_RUNTIME_URL', exact: ["import CALCULATOR_RUNTIME_URL from './calculator-tools'"] },
      { file: 'src/lib/webmcp/calculator-tools.ts', name: 'CALCULATOR_RUNTIME_URL', exact: ["const CALCULATOR_RUNTIME_URL = '/assets/webmcp-calculators.js?v=calculators-1'"] },
    ],
    reason: 'loads built /assets/webmcp-calculators.js from src/lib/webmcp/calculator-runtime.ts',
  }],
  ['src/lib/wheel/TechnicalWheel.tsx', {
    exprs: ["<g dangerouslySetInnerHTML={{ __html: PLANET_GLYPH[body.body] ?? '' }}>"],
    bindings: [
      { name: 'PLANET_GLYPH', exact: ["import PLANET_GLYPH from '../glyphs/paths'"] },
    ],
    generators: ['src/lib/glyphs/paths.ts'],
    reason: 'renders static SVG planet glyph paths inside technical chart wheel',
  }],
  ['src/lib/wheel/Wheel.tsx', {
    exprs: [
      '<g {...(ix ? { opacity: opacityOf(`sign:${s.slug}`), ...mark(signRef) } : {})}>',
      "<g {...spotlightMark(signId, 'sign')}>",
      '<g {...(ix ? { opacity: opacityOf(`house:${i + 1}`), ...mark(houseRef) } : {})}>',
      "<g {...spotlightMark(houseId, 'house')}>",
      '<g {...mark(ref)}>',
      "<g {...spotlightMark(id, 'angle')}>",
      '<g {...mark(ref)}>',
      "<g {...spotlightMark(id, 'angle')}>",
      '<g {...mark(aspectRef)}>',
      "<g {...spotlightMark(id, 'aspect')}>",
      '<g {...(ix ? { opacity: opacityOf(id), ...mark(bodyRef) } : {})}>',
      "<g {...spotlightMark(id, 'body')}>",
      "<g dangerouslySetInnerHTML={{ __html: PLANET_GLYPH[b.body] ?? '' }}>",
    ],
    bindings: [
      { name: 'PLANET_GLYPH', exact: ["import PLANET_GLYPH from '../glyphs/paths'"] },
      { name: 'mark', exact: ["const mark = (e: EntityRef) => (ix ? {\n    'data-entity': entityId(e),\n    'data-selected': ix.selection && entityId(ix.selection) === entityId(e) ? 'true' : undefined,\n  } : {})"] },
      { name: 'spotlightMark', exact: ["const spotlightMark = (id: string, kind: EntityRef['kind']) => ({\n    class: `wheel__focus-mark${isSpotlight(id) ? ' wheel__focus-mark--arrival' : ''}`,\n    'data-spotlight-target': isSpotlight(id) ? id : undefined,\n    'data-spotlight-kind': isSpotlight(id) ? kind : undefined,\n  })"] },
    ],
    generators: ['src/lib/glyphs/paths.ts'],
    reason: 'spreads static data/class selection markers and renders static SVG planet glyph paths inside chart wheel',
  }],
  ['src/pages/apps/index.astro', {
    exprs: [
      "<img {...image('comparison', 'hero')}>",
      '<img {...example.image}>',
    ],
    bindings: [
      { name: 'image', sha256: '2cf1df2a76c8b6236bfddd004b0c3fecdbd737e8911549521e7c835ecad0c655' },
      { name: 'examples', sha256: '1d8a70fdb826f2648e5cfac4b1e34fb16c6b1346d683f06d1744336b3e3bbd81' },
    ],
    reason: 'spreads static screenshot image attributes (src, width, height, alt, loading) onto apps page <img> elements',
  }],
  ['src/pages/badges/[file].ts', {
    exprs: ["new Response(props.body, {\n  headers: { 'Content-Type': props.contentType },\n})"],
    generators: ['src/accuracy/sky-check-badge.mjs'],
    fileSha256: '3c10cf62c23a26d9ee3f3e2974d409b41e5c048cda3da46ee981e140bd97c883',
    reason: 'serves build-time static sky-check.svg and sky-check.json generated by sky-check-badge.mjs',
  }],
  ['src/pages/birth-chart/index.astro', {
    exprs: [
      '<script slot="head" is:inline set:html={SAVED_RESULT_FORWARD} />',
      '<style set:html={storyStyles}>',
    ],
    bindings: [
      { name: 'SAVED_RESULT_FORWARD', exact: ["import SAVED_RESULT_FORWARD from '../../lib/profile/saved-result-link'"] },
      { name: 'storyStyles', exact: ["import storyStyles from '../../lib/birth-chart-anatomy-story'"] },
    ],
    generators: ['src/lib/profile/saved-result-link.ts', 'src/lib/birth-chart-anatomy-story.ts'],
    reason: 'injects the reviewed DOM-only saved-result hash forwarder and static story CSS',
  }],
  ['src/pages/compatibility/[pair]/index.astro', {
    exprs: ['<script slot="head" is:inline set:html={SAVED_RESULT_FORWARD} />'],
    bindings: [
      { name: 'SAVED_RESULT_FORWARD', exact: ["import SAVED_RESULT_FORWARD from '../../../lib/profile/saved-result-link'"] },
    ],
    generators: ['src/lib/profile/saved-result-link.ts'],
    reason: 'injects the reviewed DOM-only saved-result hash forwarder',
  }],
  ['src/pages/compatibility/index.astro', {
    exprs: [
      '<script slot="head" is:inline set:html={SAVED_RESULT_FORWARD} />',
      '<script is:inline set:html={COMPAT_MY_SIGN_SCRIPT} />',
    ],
    bindings: [
      { name: 'SAVED_RESULT_FORWARD', exact: ["import SAVED_RESULT_FORWARD from '../../lib/profile/saved-result-link'"] },
      { name: 'COMPAT_MY_SIGN_SCRIPT', exact: ["import COMPAT_MY_SIGN_SCRIPT from '../../lib/compat-my-sign'"] },
    ],
    generators: ['src/lib/profile/saved-result-link.ts', 'src/lib/compat-my-sign.ts'],
    reason: 'injects the reviewed DOM-only saved-result hash forwarder and compatibility sign-highlight helper',
  }],
  ['src/pages/data/daily-publication.json.ts', {
    exprs: ["import.meta.glob('../../data/transits-*.json', {\n  eager: true,\n  import: 'default',\n})"],
    reason: 'loads static monthly JSON transit catalogs under src/data/',
  }],
  ['src/pages/developers/conformance/index.astro', {
    exprs: ['<div set:html={notesHtml(run.notes)}>'],
    bindings: [
      { name: 'notesHtml', exact: ["import notesHtml from '../../../data/conformance/notes-html'"] },
    ],
    generators: ['src/data/conformance/notes-html.ts'],
    reason: 'renders escaped conformance run prose notes from static JSON data',
  }],
  ['src/pages/developers/index.astro', {
    exprs: ["import.meta.glob('../../data/transits-*.json')"],
    reason: 'enumerates monthly JSON transit filenames under src/data/',
  }],
  ['src/pages/developers/precision-preview/index.astro', {
    exprs: ['<script type="module" src="/precision-preview/app.mjs">'],
    reason: 'loads the standalone public/precision-preview/app.mjs built by scripts/build-precision-preview.mjs outside the Astro bundle',
  }],
  ['src/pages/es/birth-chart/index.astro', {
    exprs: ['<style set:html={birthChartCss}>'],
    bindings: [
      { name: 'birthChartCss', exact: ["import default from '../../../components/localized/LocalizedBirthChart.css?inline'"] },
    ],
    noScriptCss: ['src/components/localized/LocalizedBirthChart.css'],
    reason: 'inlines static CSS string for localized birth chart route',
  }],
  ['src/pages/feeds/almanac.xml.ts', {
    exprs: ["new Response(xml, { headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' } })"],
    bindings: [
      { name: 'xml', sha256: 'c21782bb85f2a3c89080a9115149244d2c76f6060c6f1b829b5b8cbd7200a124' },
    ],
    reason: 'serves XML-escaped RSS 2.0 almanac feed with no script elements',
  }],
  ['src/pages/feeds/daily-sky.xml.ts', {
    exprs: ["new Response(xml, { headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' } })"],
    bindings: [
      { name: 'xml', sha256: '3a19ce09b69897e58ded131f8e5039528fdd4c60f5b68bdfc203b63443bb232c' },
    ],
    reason: 'serves XML-escaped RSS 2.0 daily sky feed with no script elements',
  }],
  ['src/pages/feeds/events.xml.ts', {
    exprs: ["new Response(xml, { headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' } })"],
    bindings: [
      { name: 'xml', sha256: '01e9e1ace68c314d10a72e1c5d76179ede4eab94411f01b3310b472fba599ec5' },
    ],
    reason: 'serves XML-escaped RSS 2.0 sky events feed with no script elements',
  }],
  ['src/pages/feeds/horoscopes.xml.ts', {
    exprs: ["new Response(xml, { headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' } })"],
    bindings: [
      { name: 'xml', sha256: '95e1076ed98830833ca7bd39aedd6f13a79acd364a86c1e284395df221a24307' },
    ],
    reason: 'serves XML-escaped RSS 2.0 horoscopes feed with no script elements',
  }],
  ['src/pages/feeds/horoscopes/[sign].xml.ts', {
    exprs: ["new Response(xml, { headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' } })"],
    bindings: [
      { name: 'xml', sha256: 'a96e7e381264079a0bb94f3fedd049bb9fc71e2b9f45ecab8f7d30c6c6a71b98' },
    ],
    reason: 'serves XML-escaped RSS 2.0 sign horoscope feed with no script elements',
  }],
  ['src/pages/feeds/market-research.xml.ts', {
    exprs: [
      "new Response(registryResearchRss({\n  schema: REGISTRY_RESEARCH_FEED_SCHEMA,\n  generatedAt: publication.generatedAt,\n  publisher: publication.publisher,\n  window: publication.window,\n  items: (publication.items as unknown as Parameters<typeof compactRegistryResearchItem>[0][])\n    .filter((item) => (publication as typeof publication & { rollingItemIds?: string[] }).rollingItemIds?.includes(item.id))\n    .map(compactRegistryResearchItem),\n}, { pause }), {\n  headers: {\n    'Content-Type': 'application/rss+xml; charset=utf-8',\n    'Cache-Control': 'public, max-age=300, s-maxage=900, stale-while-revalidate=3600',\n  },\n})",
    ],
    bindings: [
      { name: 'registryResearchRss', exact: ["import registryResearchRss from '../../../scripts/registry-research-lib.mjs'"] },
    ],
    generators: ['scripts/registry-research-lib.mjs'],
    reason: 'serves XML-escaped RSS 2.0 registry research feed generated by registry-research-lib.mjs with no script elements',
  }],
  ['src/pages/fomo/index.astro', {
    exprs: ['<script is:inline type="application/json" id="fomo-records" set:html={recordsJson}>'],
    bindings: [
      { name: 'recordsJson', exact: ["const recordsJson = JSON.stringify({\n  readAt: readAtIso,\n  provider,\n  days: history.length,\n  records,\n}).replaceAll('<', '\\\\u003c')"] },
    ],
    reason: 'embeds static JSON snapshot data with < escaped to \\u003c so it cannot close the script element',
  }],
  ['src/pages/fr/birth-chart/index.astro', {
    exprs: ['<style set:html={birthChartCss}>'],
    bindings: [
      { name: 'birthChartCss', exact: ["import default from '../../../components/localized/LocalizedBirthChart.css?inline'"] },
    ],
    noScriptCss: ['src/components/localized/LocalizedBirthChart.css'],
    reason: 'inlines static CSS string for localized birth chart route',
  }],
  ['src/pages/horoscopes/[sign]/sky-wheel-[period].svg.ts', {
    exprs: ["new Response(svg, { headers: { 'Content-Type': 'image/svg+xml; charset=utf-8' } })"],
    generators: ['src/lib/horoscope-wheel.ts'],
    fileSha256: '0ad5ed075ada3d6682bb799feeffeb4f5928e94a6516f2b0f670b986512039a1',
    reason: 'serves build-time horoscope sky wheel SVGs generated by horoscope-wheel.ts with no scripts',
  }],
  ['src/pages/horoscopes/index.astro', {
    exprs: ['<script slot="head" is:inline set:html={SAVED_RESULT_FORWARD} />'],
    bindings: [
      { name: 'SAVED_RESULT_FORWARD', exact: ["import SAVED_RESULT_FORWARD from '../../lib/profile/saved-result-link'"] },
    ],
    generators: ['src/lib/profile/saved-result-link.ts'],
    reason: 'injects the reviewed DOM-only saved-result hash forwarder',
  }],
  ['src/pages/index.astro', {
    exprs: [
      '<style set:html={homeFirstPaintCss}>',
      "discs[i].setAttribute(attribute, discs[i].getAttribute('data-' + attribute))",
    ],
    bindings: [
      { name: 'homeFirstPaintCss', exact: ["import default from '../home/home-first-paint.css?inline'"] },
      { name: 'attribute', exact: ["var attribute = discs[i].tagName.toLowerCase() === 'img' ? 'src' : 'href'"] },
    ],
    noScriptCss: ['src/home/home-first-paint.css'],
    reason: 'inlines static first-paint CSS for home page and sets only src or href on sign disc elements',
  }],
  ['src/pages/it/birth-chart/index.astro', {
    exprs: ['<style set:html={birthChartCss}>'],
    bindings: [
      { name: 'birthChartCss', exact: ["import default from '../../../components/localized/LocalizedBirthChart.css?inline'"] },
    ],
    noScriptCss: ['src/components/localized/LocalizedBirthChart.css'],
    reason: 'inlines static CSS string for localized birth chart route',
  }],
  ['src/pages/occasions/index.astro', {
    exprs: ['<script slot="head" is:inline set:html={SAVED_RESULT_FORWARD} />'],
    bindings: [
      { name: 'SAVED_RESULT_FORWARD', exact: ["import SAVED_RESULT_FORWARD from '../../lib/profile/saved-result-link'"] },
    ],
    generators: ['src/lib/profile/saved-result-link.ts'],
    reason: 'injects the reviewed DOM-only saved-result hash forwarder',
  }],
  ['src/pages/people/index.astro', {
    exprs: ['<style set:html={filterCss}>'],
    bindings: [
      { name: 'filterCss', sha256: '83b947aea42994ea329ca5aa19838af75c3f7d9b631f424510ebeef9ced11514' },
    ],
    reason: 'inlines static CSS string for People directory filters',
  }],
  ['src/pages/pt/birth-chart/index.astro', {
    exprs: ['<style set:html={birthChartCss}>'],
    bindings: [
      { name: 'birthChartCss', exact: ["import default from '../../../components/localized/LocalizedBirthChart.css?inline'"] },
    ],
    noScriptCss: ['src/components/localized/LocalizedBirthChart.css'],
    reason: 'inlines static CSS string for localized birth chart route',
  }],
  ['src/pages/ru/birth-chart/index.astro', {
    exprs: [
      '<style set:html={calculatorFirstPaintCss}>',
      '<style set:html={birthChartCss}>',
    ],
    bindings: [
      { name: 'calculatorFirstPaintCss', exact: ["import default from '../../../styles/calculator-first-paint.css?inline'"] },
      { name: 'birthChartCss', exact: ["import default from '../../../components/localized/LocalizedBirthChart.css?inline'"] },
    ],
    noScriptCss: ['src/styles/calculator-first-paint.css', 'src/components/localized/LocalizedBirthChart.css'],
    reason: 'inlines static CSS strings for localized birth chart route',
  }],
  ['src/pages/saturn-return/_SaturnLapsPlate.astro', {
    exprs: ['<style set:html={styles}>'],
    bindings: [
      { name: 'styles', sha256: '7aff49bb3206e26cf8f9ae1d9086e7b33bc6a6a643442a3975f8464599c96755' },
    ],
    reason: 'inlines static CSS string for Saturn return laps plate',
  }],
  ['src/pages/sitemap-index.xml.ts', {
    exprs: ["new Response(body, {\n    headers: { 'Content-Type': 'application/xml; charset=utf-8' },\n  })"],
    bindings: [
      { name: 'body', sha256: 'cd335775beaf05d486543d7069eb61cd5003eedce1e83a1d0d48d60dcd94b509' },
    ],
    reason: 'serves static sitemapindex XML listing site sitemap sections with no script elements',
  }],
  ['src/pages/sitemap.xml.ts', {
    exprs: ["new Response(renderUrlset(await sitemapEntries()), {\n  headers: { 'Content-Type': 'application/xml; charset=utf-8' },\n})"],
    bindings: [
      { name: 'renderUrlset', sha256: 'c76134e49980cfd6b866de7a4d18c9d0dd116324cb101068ed6d3f0bdabbedc1' },
    ],
    reason: 'serves static sitemap urlset XML with no script elements',
  }],
  ['src/pages/sitemaps/[section].xml.ts', {
    exprs: ["new Response(renderUrlset((props as { entries: SitemapEntry[] }).entries), {\n  headers: { 'Content-Type': 'application/xml; charset=utf-8' },\n})"],
    bindings: [
      { name: 'renderUrlset', exact: ["import renderUrlset from '../sitemap.xml'"] },
    ],
    reason: 'serves static section sitemap urlset XML from renderUrlset in src/pages/sitemap.xml.ts with no script elements',
  }],
  ['src/pages/tarot/_draw.astro', {
    exprs: ['<Fragment set:html={icon(group)}>'],
    bindings: [
      { name: 'icon', sha256: '1ceba84d7b03a42f0a14d1a33db3032c700b5d78ede177effcdfe08448ef6c89' },
      { name: 'SUIT_PATHS', exact: ["import SUIT_PATHS from '../../lib/tarot/suit-icons'"] },
    ],
    generators: ['src/lib/tarot/suit-icons.tsx'],
    reason: 'renders static SVG suit icons from SUIT_PATHS',
  }],
  ['src/pages/today/index.astro', {
    exprs: [
      "import.meta.glob<{ default: TransitCatalog }>('../../data/transits-*.json', { eager: true })",
      "<svg set:html={PLANET_GLYPH[row.body] ?? ''}>",
      "<svg set:html={PLANET_GLYPH[event.body] ?? ''}>",
      "<svg set:html={PLANET_GLYPH[row.planet] ?? ''}>",
      "<svg set:html={PLANET_GLYPH[aspect.a] ?? ''}>",
      "<svg set:html={ASPECT_GLYPH[aspect.type] ?? ''}>",
      "<svg set:html={PLANET_GLYPH[aspect.b] ?? ''}>",
    ],
    bindings: [
      { name: 'PLANET_GLYPH', exact: ["import PLANET_GLYPH from '../../lib/glyphs/paths'"] },
      { name: 'ASPECT_GLYPH', exact: ["import ASPECT_GLYPH from '../../lib/glyphs/paths'"] },
    ],
    generators: ['src/lib/glyphs/paths.ts'],
    reason: 'loads static monthly JSON transit catalogs under src/data/ and renders static planet and aspect SVG glyphs',
  }],
  ['src/pages/void-of-course-moon/index.astro', {
    exprs: ['<script is:inline type="application/json" id="voc-windows" set:html={windowsJson}>'],
    bindings: [
      { name: 'windowsJson', exact: ["const windowsJson = JSON.stringify(windows.map((w) => ({\n  from: w.from.toISOString(),\n  to: w.to.toISOString(),\n  sign: signName(w.sign),\n  enters: signName(w.nextSign),\n})))"] },
    ],
    reason: 'embeds build-time ISO timestamp and zodiac sign name JSON data (no untrusted markup)',
  }],
  ['src/pages/widgets/index.astro', {
    exprs: [
      '<iframe src={defaultPreview}>',
      'preview.src = destination',
    ],
    bindings: [
      { name: 'defaultPreview', exact: ['const defaultPreview = `/embed/moon/?theme=dark&accent=${encodeURIComponent(defaultAccent)}`'] },
      { name: 'destination', exact: ['const destination = widgetEmbedUrl(window.location.origin, kind, theme, accent)'] },
    ],
    generators: ['src/lib/widgets.ts'],
    reason: 'embeds the scanned same-origin /embed/{kind}/ preview page inside the widgets configurator',
  }],
  ['src/precision-preview/app.src.mjs', {
    exprs: [
      "new Worker(new URL('./worker.mjs', import.meta.url), { type: 'module' })",
      "$('pp-info').innerHTML = rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')",
      "$('pp-corrections').innerHTML = `<ul>${info.conventions.corrections.map((c) => `<li>${esc(c)}</li>`).join('')}</ul>`\n    + `<p class=\"pp-dim\">Not modelled: ${esc(info.conventions.notModelled.join('; '))}.</p>`",
      "$('pp-info').innerHTML = ''",
      "$('pp-info').innerHTML = ''",
      "$('pp-corrections').innerHTML = ''",
      "$('pp-places-out').innerHTML = ''",
      "$('pp-search-out').innerHTML = ''",
      "$('pp-places-out').innerHTML = ''",
      "$('pp-places-out').innerHTML = `<table><tr><th>body</th><th class=\"num\">longitude °</th><th class=\"num\">latitude °</th><th class=\"num\">distance km</th><th>note</th></tr>${\n    r.rows.map((x) => `<tr><td>${esc(x.body)}</td><td class=\"num\">${x.lon.toFixed(6)}</td><td class=\"num\">${x.lat.toFixed(6)}</td><td class=\"num\">${x.distKm.toExponential(6)}</td><td class=\"pp-dim\">${x.isSystemBarycentre ? 'system barycentre' : ''}</td></tr>`).join('')\n  }</table>`",
      "$('pp-search-out').innerHTML = ''",
      "$('pp-search-out').innerHTML =\n    `<dl class=\"pp-claim\">${claim.map(([k, x]) => `<dt>${esc(k)}</dt><dd>${esc(x)}</dd>`).join('')}</dl>`\n    + `<p class=\"pp-explain\">${explain(v)}</p>`\n    + (r.events.length\n      ? `<table><tr><th>#</th><th>instant (UTC)</th><th class=\"num\">bracket width s</th><th>direction</th></tr>${\n        r.events.map((e, i) => `<tr><td>${i + 1}</td><td>${esc(e.utc)}</td><td class=\"num\">${e.bracketWidthSec.toExponential(3)}</td><td class=\"pp-dim\">${esc(e.direction ?? e.kind ?? '')}</td></tr>`).join('')\n      }</table>`\n      : '<p class=\"pp-dim\">No events in this interval.</p>')\n    + (r.synthetic ? '<p class=\"pp-warn\">Synthetic fixture. These instants describe a circle this page invented, not a planet.</p>' : '')",
      "$('pp-info').innerHTML = ''",
      "$('pp-corrections').innerHTML = ''",
      "$('pp-places-out').innerHTML = ''",
      "$('pp-search-out').innerHTML = ''",
    ],
    bindings: [
      { name: 'esc', sha256: '5584aa9eed743086e8895d80f11a6b1981607baf8939f9d08e5d10a0fb4046c1' },
      { name: 'explain', sha256: '80b89a11a0b6ec06a1a5ce6d8771c054a75d91e30953567da51a5e0ad8480ef2' },
    ],
    reason: 'spawns built public/precision-preview/worker.mjs (tracked in coherence-ledger.json) and renders HTML-escaped result tables',
  }],
  ['src/server/chart-preview.ts', {
    exprs: [
      "new Response(RETIRED_CHART_LINK_HTML, {\n    status: 410,\n    headers: {\n      ...PRIVACY_HEADERS,\n      'Content-Type': 'text/html; charset=utf-8',\n      'Content-Security-Policy': \"default-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'\",\n    },\n  })",
      "new Response('Chart preview unavailable.', {\n    status,\n    headers: { ...PRIVACY_HEADERS, 'Content-Type': 'text/plain; charset=utf-8' },\n  })",
      "new Response(html, {\n    status: 200,\n    headers: {\n      ...PRIVACY_HEADERS,\n      'Content-Type': 'text/html; charset=utf-8',\n      'Content-Security-Policy': \"default-src 'none'; img-src 'self'; script-src 'nonce-chart-preview'; style-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'\",\n    },\n  })",
      "new Response(png, {\n      headers: { ...PRIVACY_HEADERS, 'Content-Type': 'image/png' },\n    })",
      'res.setHeader(name, value)',
      'res.end(Buffer.from(await response.arrayBuffer()))',
    ],
    bindings: [
      { name: 'PRIVACY_HEADERS', exact: ["const PRIVACY_HEADERS = {\n  'cache-control': 'no-store, max-age=0',\n  'X-Robots-Tag': 'noindex, nofollow, noarchive',\n  'Referrer-Policy': 'no-referrer',\n  'X-Content-Type-Options': 'nosniff',\n}"] },
      { name: 'RETIRED_CHART_LINK_HTML', sha256: 'f7ed49af0fe0a7bc93bb9f0fa3a42f400867a7b98a0f8b7e5a67c6c92895481d' },
      { name: 'redirectScript', exact: ["const redirectScript = `var h=location.hash;location.replace(${JSON.stringify(receiver)}+(new RegExp(${JSON.stringify(FRAGMENT_CODE)}).test(h)?h:''))`"] },
      { name: 'html', sha256: '5fc47630f6201ff1ae9bba4fe926ebae6743e2bf7716fb30be2a9597915097e4' },
    ],
    fileSha256: 'eef908519b271b987e168e9debcb4eb06c09e06b667062ffcd4cd2b0b977c349',
    reason: 'serves retired-link HTML (no scripts), plain-text/PNG responses with PRIVACY_HEADERS, and chart-share preview HTML containing only a nonce-locked location.replace fragment forwarder',
  }],
  ['src/server/result-preview.ts', {
    exprs: [
      "new Response('Preview unavailable.', {\n    status,\n    headers: { ...PRIVACY_HEADERS, 'Content-Type': 'text/plain; charset=utf-8' },\n  })",
      "new Response(new Uint8Array(jpeg), { headers: { ...PRIVACY_HEADERS, 'Content-Type': 'image/jpeg' } })",
      "new Response(html, {\n    status: 200,\n    headers: {\n      ...PRIVACY_HEADERS,\n      'Content-Type': 'text/html; charset=utf-8',\n      'Content-Security-Policy': `default-src 'none'; img-src 'self'; style-src 'self' 'nonce-${STYLE_NONCE}'; font-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'`,\n    },\n  })",
    ],
    bindings: [
      { name: 'PRIVACY_HEADERS', exact: ["import PRIVACY_HEADERS from './chart-preview.js'"] },
      { name: 'sharePageHtml', sha256: 'd694cad949f3da85df23ebb0ac971daf3c524be20d20f12641b1322dc32762c8' },
    ],
    fileSha256: '196b4b2ae60ea93e43ed72b5acdb8ffeefbae57938d2d69d00a143e6b15e69cc',
    reason: 'serves plain-text/JPEG responses with PRIVACY_HEADERS and script-free share preview HTML under default-src none CSP',
  }],
  ['src/shelf/main.mjs', {
    exprs: [
      "button.innerHTML = '<picture aria-hidden=\"true\">'\n      + `<source srcset=\"/assets/zodiac-icons/48/${record.slug}.avif\" type=\"image/avif\"/>`\n      + `<img src=\"/assets/zodiac-icons/48/${record.slug}.webp\" width=\"26\" height=\"26\"`\n      + ' alt=\"\" loading=\"lazy\" decoding=\"async\"/></picture>'",
    ],
    bindings: [
      { name: 'button', sha256: '703e76fc44fcf2f2725592b46d9c3ad3820f18a4d298600749cf89df0ec8dfe2' },
    ],
    reason: 'renders static <picture> icon markup for the twelve zodiac sign rail ticks',
  }],
  ['src/trade/ultra.mjs', {
    exprs: [
      'globalThis[VENUE_GATE_KEY]',
      'globalThis[VENUE_GATE_KEY]',
      'globalThis[VENUE_GATE_KEY]',
    ],
    bindings: [
      { name: 'VENUE_GATE_KEY', exact: ["const VENUE_GATE_KEY = Symbol.for('zodiacs.registry.jupiter-request-gate')"] },
    ],
    reason: 'reads and stores the process-wide Symbol-keyed venue request gate on globalThis',
  }],
  ['src/trade/view.mjs', {
    exprs: ['document.createElement(tag)'],
    bindings: [
      { name: 'el', exact: ["decl:function el(tag, className, text) {\n  const node = document.createElement(tag);\n  if (className) node.className = className;\n  if (text != null) node.textContent = text;\n  return node;\n}"] },
    ],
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
    const onDiskKinds = new Map(
      scanned
        .filter(({ opaqueLoads }) => opaqueLoads.length > 0)
        .map(({ path, opaqueLoads }) => [path, new Set(opaqueLoads.map(({ kind }) => kind))]),
    );
    expect([...onDisk.keys()].sort(), 'review new or removed dynamic/opaque loaders in REVIEWED_OPAQUE_LOADS').toEqual(
      [...REVIEWED_OPAQUE_LOADS.keys()].sort(),
    );
    const referencedGenerators = new Set();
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
    for (const [path, { exprs, bindings = [], generators = [], noScriptCss = [], fileSha256, reason }] of REVIEWED_OPAQUE_LOADS) {
      expect(reason, path).toMatch(/\S/u);
      expect(onDisk.get(path), `${path}: dynamic loader expression changed; re-verify it cannot load astronomy-engine or src/lib/engine/lite`).toEqual(exprs);
      if (onDiskKinds.get(path)?.has('raw-html')) {
        expect(bindings.length, `${path}: raw-html allowance must pin the binding(s) that produce the emitted HTML`).toBeGreaterThan(0);
      }
      if (onDiskKinds.get(path)?.has('html-response')) {
        expect(
          Boolean(fileSha256) || bindings.length > 0,
          `${path}: html-response allowance must pin fileSha256 or the binding(s) that produce the emitted response`,
        ).toBe(true);
      }
      if (fileSha256) {
        const actualFileSha = createHash('sha256').update(readFileSync(resolve(root, path))).digest('hex');
        expect(
          actualFileSha,
          `${path} changed: re-verify its HTTP response headers and body cannot emit unreviewed HTML/JS or load astronomy-engine/lite before updating fileSha256`,
        ).toBe(fileSha256);
      }
      for (const { file = path, name, exact, sha256 } of bindings) {
        const defs = defsByFile.get(file).get(name);
        if (sha256) {
          const actual = createHash('sha256').update(JSON.stringify(defs)).digest('hex');
          expect(actual, `${file} (${name}): opaque loader target binding changed; re-verify before updating REVIEWED_OPAQUE_LOADS`).toBe(sha256);
        } else {
          expect(defs, `${file} (${name}): opaque loader target binding changed; re-verify before updating REVIEWED_OPAQUE_LOADS`).toEqual(exact);
        }
      }
      for (const cssPath of noScriptCss) {
        expect(read(cssPath), `${cssPath}: inlined CSS must not contain </style> or <script>`).not.toMatch(/<\/style\b|<script\b/iu);
      }
      for (const gen of generators) {
        expect(REVIEWED_INLINE_SCRIPT_GENERATORS.has(gen), `${path}: missing generator pin for ${gen}`).toBe(true);
        referencedGenerators.add(gen);
      }
    }
    expect([...referencedGenerators].sort()).toEqual([...REVIEWED_INLINE_SCRIPT_GENERATORS.keys()].sort());
    for (const [path, { sha256, reason }] of REVIEWED_INLINE_SCRIPT_GENERATORS) {
      expect(reason, path).toMatch(/\S/u);
      const actual = createHash('sha256').update(readFileSync(resolve(root, path))).digest('hex');
      expect(
        actual,
        `${path} changed: re-verify its emitted script or raw HTML cannot load astronomy-engine or src/lib/engine/lite before updating its pinned digest`,
      ).toBe(sha256);
    }
    // Verify exported rssResponse() has no unreviewed callers outside src/pages/feeds/events/[sign].xml.ts.
    const rssResponseImporters = scanned
      .filter(({ path, references }) => path !== 'src/lib/events/feeds.ts' && references.some(
        ({ specifier, typeOnly, assetOnly, names }) => !typeOnly && !assetOnly
          && resolvedFrom(path, specifier).includes('src/lib/events/feeds')
          && (names === null || names.includes('rssResponse')),
      ))
      .map(({ path }) => path)
      .sort();
    expect(rssResponseImporters).toEqual(['src/pages/feeds/events/[sign].xml.ts']);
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
    expect(hoistedJsRespScan.opaqueLoads.map((o) => o.kind)).toEqual(['html-response', 'unbundled-script-import']);
    expect(await importsAstronomyEngine({
      path: 'src/pages/response-js-hoisted-ae.ts',
      text: "const headers = { 'Content-Type': 'text/javascript' }; export const GET = () => new Response(\"import('astronomy-engine')\", { headers });",
    })).toBe(true);
    const getterHeadersRespScan = await scanModule({
      path: 'src/pages/response-js-getter-headers.ts',
      text: "export const GET = () => new Response(\"import('/example.js')\", { get headers() { return { 'Content-Type': 'text/javascript' }; } });",
    });
    expect(getterHeadersRespScan.references.map((r) => r.specifier)).toEqual(['/example.js']);
    expect(getterHeadersRespScan.opaqueLoads.map((o) => o.kind)).toEqual(['html-response', 'unbundled-script-import']);
    expect(await importsAstronomyEngine({
      path: 'src/pages/response-js-getter-ae.ts',
      text: "export const GET = () => new Response(\"import('astronomy-engine')\", { get headers() { return { 'Content-Type': 'text/javascript' }; } });",
    })).toBe(true);
    const computedOverrideRespScan = await scanModule({
      path: 'src/pages/response-js-computed-override.ts',
      text: "const key = 'headers'; export const GET = () => new Response(\"import('/example.js')\", { headers: { 'Content-Type': 'application/json' }, [key]: { 'Content-Type': 'text/javascript' } });",
    });
    expect(computedOverrideRespScan.references.map((r) => r.specifier)).toEqual(['/example.js']);
    expect(computedOverrideRespScan.opaqueLoads.map((o) => o.kind)).toEqual(['html-response', 'unbundled-script-import']);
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
    const getterDangerScan = await scanModule({
      path: 'src/islands/getter-danger.ts',
      text: 'export const props = { get dangerouslySetInnerHTML() { return { __html: "<script>1</script>" }; } };',
    });
    expect(getterDangerScan.opaqueLoads.map((o) => o.kind)).toEqual(['raw-html']);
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
    expect(xhtmlNsScriptScan.opaqueLoads.map((o) => o.kind)).toEqual(['html-response', 'external-inline-script']);
    const textXmlScriptScan = await scanModule({
      path: 'src/pages/response-text-xml-script.ts',
      text: 'export const make = () => new Response(\'<x:html xmlns:x="http://www.w3.org/1999/xhtml"><x:script src="/assets/example.js"></x:script></x:html>\', { headers: { "Content-Type": "text/xml" } });',
    });
    expect(textXmlScriptScan.references.map((r) => r.specifier)).toEqual(['/assets/example.js']);
    expect(textXmlScriptScan.opaqueLoads.map((o) => o.kind)).toEqual(['html-response', 'external-inline-script']);
    const appXmlDynScan = await scanModule({
      path: 'src/pages/response-app-xml-dyn.ts',
      text: 'export const make = (xml: string) => new Response(xml, { headers: { "Content-Type": "application/xml" } });',
    });
    expect(appXmlDynScan.opaqueLoads.map((o) => o.kind)).toEqual(['html-response']);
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
    expect(iframePropScan.opaqueLoads.map((o) => o.kind)).toEqual(['raw-html', 'unbundled-script-import']);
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
    expect(iframeRespScan.opaqueLoads.map((o) => o.kind)).toEqual(['raw-html', 'unbundled-script-import']);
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
    // Fluent response chains (res.status(200).send(html), r.status(200).send(html), res.type(...))
    // must be audited as html-response, while non-HTTP .send() stays clean.
    const fluentStatusSend = await scanModule({
      path: 'api/fluent-send.ts',
      text: 'export default function handler(_req: unknown, res: any) { const html = build(); return res.status(200).send(html); }',
    });
    expect(fluentStatusSend.opaqueLoads.map((o) => o.kind)).toContain('html-response');
    const fluentRenamedRes = await scanModule({
      path: 'api/fluent-renamed.ts',
      text: 'export default function handler(_req: unknown, r: any) { return r.status(200).send(renderPage()); }',
    });
    expect(fluentRenamedRes.opaqueLoads.map((o) => o.kind)).toContain('html-response');
    const fluentTypeHtml = await scanModule({
      path: 'api/fluent-type.ts',
      text: "export default function handler(_req: unknown, res: any) { return res.type('text/html').send('<p>ok</p>'); }",
    });
    expect(fluentTypeHtml.opaqueLoads.map((o) => o.kind)).toContain('html-response');
    const wsSendSafe = await scanModule({
      path: 'src/lib/ws-client.ts',
      text: 'export const notify = (ws: WebSocket, payload: string) => ws.send(payload);',
    });
    expect(wsSendSafe.opaqueLoads).toEqual([]);
    // Literal JS bodies sent via Node HTTP res.end() / res.send() must be parsed as JS and pinned.
    const nodeJsEnd = await scanModule({
      path: 'api/node-js-end.ts',
      text: `export default function handler(_req: unknown, res: any) { res.writeHead(200, { 'Content-Type': 'application/javascript' }); res.end("import('astronomy-engine');"); }`,
    });
    expect(await importsAstronomyEngine(nodeJsEnd.references)).toBe(true);
    expect(nodeJsEnd.opaqueLoads.map((o) => o.expr)).toContain(`res.end("import('astronomy-engine');")`);
    const nodeJsInert1 = await scanModule({
      path: 'api/node-js-inert.ts',
      text: `export default function handler(_req: unknown, res: any) { res.writeHead(200, { 'Content-Type': 'application/javascript' }); res.end('console.log(1);'); }`,
    });
    const nodeJsInert2 = await scanModule({
      path: 'api/node-js-inert.ts',
      text: `export default function handler(_req: unknown, res: any) { res.writeHead(200, { 'Content-Type': 'application/javascript' }); res.end('console.log(2);'); }`,
    });
    expect(nodeJsInert1.opaqueLoads.map((o) => o.expr)).not.toEqual(nodeJsInert2.opaqueLoads.map((o) => o.expr));
    const nodeJsSend = await scanModule({
      path: 'api/node-js-send.ts',
      text: `export default function handler(_req: unknown, res: any) { return res.status(200).send("import('astronomy-engine');"); }`,
    });
    expect(await importsAstronomyEngine(nodeJsSend.references)).toBe(true);
    expect(nodeJsSend.opaqueLoads.map((o) => o.expr)).toContain(`res.status(200).send("import('astronomy-engine');")`);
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
    // import maps, and XML-parsed documents.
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
    const xhtmlFileScanA = await scanModule({
      path: 'src/pages/doc.xhtml',
      text: '<html xmlns="http://www.w3.org/1999/xhtml"><textarea/><script src="/tools/a.js"></script></html>',
    });
    const xhtmlFileScanB = await scanModule({
      path: 'src/pages/doc.xhtml',
      text: '<html xmlns="http://www.w3.org/1999/xhtml"><textarea/><script src="/tools/b.js"></script></html>',
    });
    const xhtmlFileScanCrlf = await scanModule({
      path: 'src/pages/doc.xhtml',
      text: '<html xmlns="http://www.w3.org/1999/xhtml">\r\n<textarea/><script src="/tools/a.js"></script>\r\n</html>',
    });
    const xhtmlFileScanLf = await scanModule({
      path: 'src/pages/doc.xhtml',
      text: '<html xmlns="http://www.w3.org/1999/xhtml">\n<textarea/><script src="/tools/a.js"></script>\n</html>',
    });
    expect(xhtmlFileScanA.opaqueLoads.map((o) => o.kind)).toContain('html-response');
    expect(xhtmlFileScanA.opaqueLoads[0].expr).toMatch(/^xhtml-file:src\/pages\/doc\.xhtml#sha256:[0-9a-f]{64}$/u);
    expect(xhtmlFileScanA.opaqueLoads).not.toEqual(xhtmlFileScanB.opaqueLoads);
    expect(xhtmlFileScanCrlf.opaqueLoads).toEqual(xhtmlFileScanLf.opaqueLoads);
    // Ordinary embedded document URLs (<iframe src>, <object data>, <embed src>, and DOM .src)
    // outside about:blank must require review, while about:blank stays clean.
    const embeddedDocScans = await Promise.all([
      scanModule({ path: 'src/pages/iframe-public.astro', text: '<iframe src="/legacy-chart.html"></iframe>' }),
      scanModule({ path: 'src/pages/object-public.astro', text: '<object data="/legacy-chart.html"></object>' }),
      scanModule({ path: 'src/pages/embed-public.astro', text: '<embed src="/legacy-chart.html" />' }),
      scanModule({ path: 'src/islands/iframe-dom-public.ts', text: "export const f = (frame: HTMLIFrameElement) => { frame.src = '/legacy-chart.html'; };" }),
      scanModule({ path: 'src/pages/resp-iframe-public.ts', text: `export const GET = () => new Response('<iframe src="/legacy-chart.html"></iframe>', { headers: { 'Content-Type': 'text/html' } });` }),
    ]);
    for (const scan of embeddedDocScans) {
      expect(scan.opaqueLoads.map((o) => o.kind)).toContain('raw-html');
    }
    const iframeBlankScan = await scanModule({
      path: 'src/pages/iframe-blank.astro',
      text: '<iframe src="about:blank"></iframe>',
    });
    expect(iframeBlankScan.opaqueLoads).toEqual([]);
    // Aliased/renamed HTTP response receivers and arbitrary 1-arg .send(body) calls must be
    // audited as html-response, while confirmed non-HTTP receivers (WebSocket) stay clean.
    const aliasedSendScans = await Promise.all([
      scanModule({ path: 'api/alias-send.ts', text: 'export default function handler(_req: any, res: any) { const outgoing = res; outgoing.send(page); }' }),
      scanModule({ path: 'api/renamed-param.ts', text: 'export default function handler(_req: any, outgoing: any) { outgoing.send(page); }' }),
      scanModule({ path: 'src/lib/send-helper.ts', text: 'export function emit(out: any, page: string) { out.send(page); }' }),
      scanModule({ path: 'api/alias-type.ts', text: "export default function handler(_req: any, res: any) { const outgoing = res; outgoing.type('text/html'); }" }),
    ]);
    for (const scan of aliasedSendScans) {
      expect(scan.opaqueLoads.map((o) => o.kind)).toContain('html-response');
    }
    const wsNewSendSafe = await scanModule({
      path: 'src/lib/ws-new.ts',
      text: "export const ping = (payload: string) => { const sock = new WebSocket('wss://example.com'); sock.send(payload); };",
    });
    expect(wsNewSendSafe.opaqueLoads).toEqual([]);
    // Concatenated javascript: URLs in Astro/JSX/VDOM attributes and Response.json() Content-Type
    // overrides must require review while safe Response.json() calls stay clean.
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
    const respJsonScans = await Promise.all([
      scanModule({ path: 'src/pages/rj-html.ts', text: "export const GET = () => Response.json('<script>1</script>', { headers: { 'Content-Type': 'text/html' } });" }),
      scanModule({ path: 'src/pages/rj-dyn.ts', text: 'export const GET = (init: ResponseInit) => Response.json({ ok: true }, init);' }),
      scanModule({ path: 'src/pages/rj-ref.ts', text: 'export const jsonResp = Response.json;' }),
    ]);
    for (const scan of respJsonScans) {
      expect(scan.opaqueLoads.map((o) => o.kind)).toContain('html-response');
    }
    const respJsonSafe = await Promise.all([
      scanModule({ path: 'src/pages/rj-ok1.ts', text: 'export const GET = () => Response.json({ ok: true });' }),
      scanModule({ path: 'src/pages/rj-ok2.ts', text: "export const GET = () => Response.json({ ok: true }, { status: 201, headers: { 'Content-Type': 'application/json; charset=utf-8' } });" }),
    ]);
    for (const scan of respJsonSafe) {
      expect(scan.opaqueLoads).toEqual([]);
    }
    // Literal XML responses (including XHTML where self-closing <textarea/> closes immediately
    // under XML rules unlike HTML5 parse5) must require review via html-response.
    const xhtmlTextareaResp = await scanModule({
      path: 'src/pages/xhtml-textarea.ts',
      text: `export const GET = () => new Response('<html xmlns="http://www.w3.org/1999/xhtml"><textarea/><script>import("astronomy-engine")</script></html>', { headers: { 'Content-Type': 'application/xhtml+xml' } });`,
    });
    expect(xhtmlTextareaResp.opaqueLoads.map((o) => o.kind)).toContain('html-response');
    const svgLiteralResp = await scanModule({
      path: 'src/pages/svg-literal.ts',
      text: `export const GET = () => new Response('<svg xmlns="http://www.w3.org/2000/svg"><title/><script>import("astronomy-engine")</script></svg>', { headers: { 'Content-Type': 'image/svg+xml' } });`,
    });
    expect(svgLiteralResp.opaqueLoads.map((o) => o.kind)).toContain('html-response');
    // Shorthand, spread, named bag, computed key, defineProperty/defineProperties, and bracket
    // assignments on typed HTMLIFrameElement must be audited; safe literal non-URL props stay clean.
    const iframeMutations = await Promise.all([
      scanModule({ path: 'src/islands/if-short.ts', text: 'export const f = (frame: HTMLIFrameElement, src: string) => Object.assign(frame, { src });' }),
      scanModule({ path: 'src/islands/if-spread.ts', text: 'export const f = (frame: HTMLIFrameElement, bag: Record<string, string>) => Object.assign(frame, { ...bag });' }),
      scanModule({ path: 'src/islands/if-bag.ts', text: 'export const f = (frame: HTMLIFrameElement, bag: Record<string, string>) => Object.assign(frame, bag);' }),
      scanModule({ path: 'src/islands/if-comp.ts', text: 'export const f = (frame: HTMLIFrameElement, k: string, v: string) => Object.assign(frame, { [k]: v });' }),
      scanModule({ path: 'src/islands/if-def-short.ts', text: "export const f = (frame: HTMLIFrameElement, value: string) => Object.defineProperty(frame, 'src', { value });" }),
      scanModule({ path: 'src/islands/if-def-desc.ts', text: "export const f = (frame: HTMLIFrameElement, desc: PropertyDescriptor) => Object.defineProperty(frame, 'src', desc);" }),
      scanModule({ path: 'src/islands/if-defs.ts', text: 'export const f = (frame: HTMLIFrameElement, value: string) => Object.defineProperties(frame, { src: { value } });' }),
      scanModule({ path: 'src/islands/if-reflect-dyn.ts', text: 'export const f = (frame: HTMLIFrameElement, k: string, v: string) => Reflect.set(frame, k, v);' }),
      scanModule({ path: 'src/islands/if-bracket-dyn.ts', text: 'export const f = (frame: HTMLIFrameElement, k: string, v: string) => { (frame as any)[k] = v; };' }),
    ]);
    for (const scan of iframeMutations) {
      expect(scan.opaqueLoads.map((o) => o.kind)).toContain('raw-html');
    }
    const iframeSafeAssign = await scanModule({
      path: 'src/islands/if-safe.ts',
      text: "export const f = (frame: HTMLIFrameElement) => Object.assign(frame, { title: 'Preview' });",
    });
    expect(iframeSafeAssign.opaqueLoads).toEqual([]);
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
      { path: 'src/pages/is-raw-script.astro', text: '<div is:raw><script>import("astronomy-engine");</script></div>' },
      { path: 'src/pages/fragment-is-raw.astro', text: '<Fragment is:raw><script src="/precision-preview/app.mjs"></script></Fragment>' },
      { path: 'src/pages/fragment-set-html.astro', text: "---\nconst html = '<script src=\"/precision-preview/app.mjs\"></script>';\n---\n<Fragment set:html={html} />" },
      { path: 'src/islands/danger-div.tsx', text: 'export const C = ({ html }: { html: string }) => <div dangerouslySetInnerHTML={{ __html: html }} />;' },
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
      { path: 'src/pages/ts-cast-then-raw.astro', text: "<script>const y = <number>2;</script>\n<div set:html={evil} />" },
      { path: 'src/pages/bare-baseurl-example.ts', text: "export { openPackFromBytes } from 'examples/precision-alpha/src/browser.mjs';" },
      { path: 'src/islands/spread-danger-inline.tsx', text: 'export const C = ({ html }: { html: string }) => <div {...{ dangerouslySetInnerHTML: { __html: html } }} />;' },
      { path: 'src/islands/spread-danger-var.tsx', text: 'export const C = (props: Record<string, unknown>) => <div {...props} />;' },
      { path: 'src/content/mdx-spread-danger.mdx', text: '---\ntitle: t\n---\nexport const p = getProps();\n\n<div {...p} />' },
      { path: 'src/pages/mdx-layout-out-of-tree.mdx', text: "---\nlayout: '../../examples/precision-alpha/src/browser.mjs'\n---\nHello" },
      { path: 'src/pages/mdx-toml-layout-out-of-tree.mdx', text: '+++\nlayout = "../../examples/precision-alpha/src/browser.mjs"\n+++\nHello' },
      { path: 'src/islands/danger-obj-prop.ts', text: 'export const makeProps = (html: string) => ({ dangerouslySetInnerHTML: { __html: html } });' },
      { path: 'src/islands/danger-member.ts', text: 'export const attach = (props: Record<string, unknown>, html: string) => { props.dangerouslySetInnerHTML = { __html: html }; };' },
      { path: 'src/pages/iframe-srcdoc.astro', text: '<iframe srcdoc="<script>import(\'astronomy-engine\');</script>"></iframe>' },
      { path: 'src/pages/iframe-spread.astro', text: '---\nconst frameProps = getProps();\n---\n<iframe {...frameProps} />' },
      { path: 'src/pages/iframe-mixed-spread.astro', text: '---\nconst frameProps = getProps();\n---\n<iFrAmE {...frameProps} />' },
      { path: 'src/pages/iframe-safe-spread.astro', text: "<iframe {...{ title: 'chart' }} />" },
      { path: 'src/islands/iframe-srcdoc.tsx', text: 'export const C = ({ html }: { html: string }) => <iframe srcDoc={html} />;' },
      { path: 'src/islands/spread-srcdoc.tsx', text: 'export const C = ({ html }: { html: string }) => <iframe {...{ srcDoc: html }} />;' },
      { path: 'src/islands/iframe-set-attr-srcdoc.ts', text: "export const set = (el: HTMLIFrameElement, html: string) => { el.setAttribute('srcdoc', html); };" },
      { path: 'src/islands/iframe-set-attr-ns-srcdoc.ts', text: "export const set = (el: HTMLIFrameElement, html: string) => { el.setAttributeNS(null, 'SRCDOC', html); };" },
      { path: 'src/islands/iframe-set-attr-ns-prefixed.ts', text: "export const set = (el: HTMLIFrameElement, html: string) => { el.setAttributeNS('http://www.w3.org/1999/xhtml', 'x:srcdoc', html); };" },
      { path: 'src/islands/iframe-set-attr-bind.ts', text: "export const set = (el: HTMLIFrameElement, html: string) => { const fn = el.setAttribute.bind(el); fn('srcdoc', html); };" },
      { path: 'src/islands/iframe-set-attr-destruct.ts', text: "export const set = (el: HTMLIFrameElement, html: string) => { const { setAttribute } = el; setAttribute.call(el, 'srcdoc', html); };" },
      { path: 'src/islands/dom-script-ns-prefixed.ts', text: "export const mk = () => document.createElementNS('http://www.w3.org/2000/svg', 'svg:script');" },
      { path: 'src/islands/tsx-script-children-dyn.tsx', text: 'export const C = ({ code }: { code: string }) => <script children={code} />;' },
      { path: 'src/pages/astro-onclick-ext.astro', text: '<button onclick="import(\'/js/tool-a.js\')">Go</button>' },
      { path: 'src/pages/astro-onclick-dyn.astro', text: '---\nconst h = getHandler();\n---\n<button onclick={h}>Go</button>' },
      { path: 'src/pages/astro-js-href.astro', text: '<a href="javascript:import(\'/js/tool-a.js\')">Go</a>' },
      { path: 'src/pages/astro-spread-js-href.astro', text: '<a {...{ href: "javascript:import(\'/js/tool-a.js\')" }}>Go</a>' },
      { path: 'src/pages/astro-spread-onclick-dyn.astro', text: '---\nconst h = getHandler();\n---\n<button {...{ onclick: h }}>Go</button>' },
      { path: 'src/pages/astro-spread-unresolved.astro', text: '---\nconst attrs = getAttrs();\n---\n<a {...attrs}>Go</a>' },
      { path: 'src/pages/astro-spread-safe-static.astro', text: "<source {...(true ? { 'data-srcset': '/a.avif' } : { srcset: '/a.avif' })} />" },
      { path: 'src/pages/response-html-lit-script.ts', text: 'export const GET = () => new Response("<script src=\'/evil.js\'></script>", { headers: { \'Content-Type\': \'text/html\' } });' },
      { path: 'src/pages/response-js-hoisted.ts', text: "const headers = { 'Content-Type': 'text/javascript' }; export const GET = () => new Response(\"import('/example.js')\", { headers });" },
      { path: 'src/pages/response-html-dyn.ts', text: 'export const GET = (body: string) => new Response(body, { headers: { \'Content-Type\': \'text/html\' } });' },
      { path: 'src/pages/response-html-alias.ts', text: 'const R = Response; export const GET = (body: string) => new R(body, { headers: { \'Content-Type\': \'text/html\' } });' },
      { path: 'src/pages/response-html-safe-lit.ts', text: 'export const GET = () => new Response("<!doctype html><h1>Safe</h1>", { headers: { \'Content-Type\': \'text/html\' } });' },
      { path: 'src/pages/response-json-safe.ts', text: 'export const GET = (x: unknown) => new Response(JSON.stringify(x), { headers: { \'Content-Type\': \'application/json\' } });' },
      { path: 'api/node-html-end.ts', text: 'export default function (req: any, res: any) { res.setHeader("Content-Type", "text/html"); res.end(renderPage()); }' },
      { path: 'src/lib/node-client-req-webhook.ts', text: "import { request } from 'node:https'; export function send(body: string) { const req = request('https://example.com', { method: 'POST' }); req.setHeader('Content-Type', 'application/json'); req.write(body); req.end(body); }" },
      { path: 'src/lib/node-client-req-helper.ts', text: "import type { ClientRequest } from 'node:http'; export function finish(req: ClientRequest, body: string) { req.end(body); }" },
      { path: 'src/lib/node-client-req-shadowed.ts', text: "import { request } from 'node:https'; export function bad(res: any, body: string) { const req = request('https://example.com'); { const req = res; req.end(body); } }" },
      { path: 'src/lib/node-client-req-cast.ts', text: "import type { ClientRequest } from 'node:http'; export function bad(res: any, body: string) { const req = res as ClientRequest; req.end(body); }" },
      { path: 'scripts/node-write-stream-safe.mjs', text: "import { createWriteStream } from 'node:fs'; export function write(file, contents) { const stream = createWriteStream(file); stream.write(contents); stream.end(contents); createWriteStream(file).end(contents); }" },
      { path: 'scripts/node-write-stream-typed.ts', text: "import type { WriteStream } from 'node:fs'; export function finish(stream: WriteStream, contents: string) { stream.end(contents); }" },
      { path: 'scripts/node-write-stream-shadowed.ts', text: "import { createWriteStream } from 'node:fs'; export function bad(file: string, res: any, contents: string) { const stream = createWriteStream(file); { const stream = res; stream.end(contents); } }" },
      { path: 'scripts/node-write-stream-cast.ts', text: "import type { WriteStream } from 'node:fs'; export function bad(res: any, contents: string) { const stream = res as WriteStream; stream.end(contents); }" },
      { path: 'src/islands/tsx-alias-reassigned.tsx', text: "let Tag: any = 'div'; Tag = 'script'; export const C = () => <Tag src='/evil.js' />;" },
      { path: 'src/islands/tsx-alias-call.tsx', text: "const Tag = getTag(); export const C = () => <Tag src='/evil.js' />;" },
      { path: 'src/islands/tsx-alias-obj-map.tsx', text: "const tags = { S: 'script' }; export const C = () => <tags.S src='/evil.js' />;" },
      { path: 'src/islands/tsx-alias-safe-union.tsx', text: "interface P { as?: 'div' | 'section'; } export const C = ({ as = 'div' }: P) => { const Tag = as; return <Tag />; };" },
      { path: 'src/islands/dom-iframe-create.ts', text: "export const mk = (u: string) => { const f = document.createElement('iframe'); f.src = u; return f; };" },
      { path: 'src/islands/dom-iframe-prop-dyn.ts', text: 'export const set = (frame: HTMLIFrameElement, previewUrl: string) => { frame.src = previewUrl; };' },
      { path: 'src/islands/dom-iframe-attr-dyn.ts', text: "export const set = (frame: HTMLIFrameElement, previewUrl: string) => { frame.setAttribute('src', previewUrl); };" },
      { path: 'src/islands/dom-iframe-qs-dyn.ts', text: "export const set = (previewUrl: string) => { const frame = document.querySelector('iframe'); if (frame) frame.src = previewUrl; };" },
      { path: 'src/islands/dom-object-prop-dyn.ts', text: 'export const set = (obj: HTMLObjectElement, previewUrl: string) => { obj.data = previewUrl; };' },
      { path: 'src/islands/dom-iframe-prop-tpl.ts', text: 'export const set = (f: HTMLIFrameElement, s: string) => { f.src = `data:text/html,${s}`; };' },
      { path: 'src/islands/dom-image-svg-safe.ts', text: 'export const draw = (svg: string) => { const img = new Image(); img.src = `data:image/svg+xml;charset=utf-8,${svg}`; return img; };' },
      { path: 'src/islands/preact-h-script-dyn-src.ts', text: "import { h } from 'preact'; export const C = (src: string) => h('script', { src });" },
      { path: 'src/islands/preact-create-el-script.ts', text: "import { createElement } from 'preact'; export const C = () => createElement('script', { src: '/evil.js' });" },
      { path: 'src/islands/preact-jsx-runtime-script.ts', text: "import { jsx } from 'preact/jsx-runtime'; export const C = () => jsx('script', { src: '/evil.js' });" },
      { path: 'src/islands/preact-h-alias.ts', text: "import { h } from 'preact'; const mk = h; export const C = (src: string) => mk('script', { src });" },
      { path: 'src/islands/preact-h-dyn-tag.ts', text: "import { h } from 'preact'; export const C = (tag: string, src: string) => h(tag, { src });" },
      { path: 'src/islands/preact-h-safe-div.ts', text: "import { h } from 'preact'; export const C = (Wheel: any) => h('div', { style: { display: 'flex' } }, h(Wheel, { size: 400 }));" },
      { path: 'src/pages/iframe-data-src.astro', text: '<iframe src="data:text/html,<script>import(\'/example.js\')</script>"></iframe>' },
      { path: 'src/pages/iframe-dyn-src.astro', text: '---\nconst u = getUrl();\n---\n<iframe src={u}></iframe>' },
      { path: 'src/islands/preact-h-iframe-data.ts', text: "import { h } from 'preact'; export const C = () => h('iframe', { src: 'data:text/html,<script>1</script>' });" },
      { path: 'src/islands/set-attr-onclick.ts', text: "export const set = (el: HTMLElement, s: string) => el.setAttribute('onclick', s);" },
      { path: 'src/islands/iframe-set-attr-dyn.ts', text: 'export const set = (el: HTMLElement, k: string, v: string) => { el.setAttribute(k, v); };' },
      { path: 'src/islands/iframe-set-attr-safe.ts', text: "export const set = (el: HTMLElement, v: string) => { el.setAttribute('aria-label', v); el.setAttribute(`data-${v}`, '1'); };" },
      { path: 'src/pages/svg-script-href.astro', text: '<svg><script href="/precision-preview/app.mjs"></script></svg>' },
      { path: 'src/pages/svg-script-xlink.astro', text: '<svg><script xlink:href="/precision-preview/app.mjs" /></svg>' },
      { path: 'src/pages/svg-script-dyn-href.astro', text: '---\nconst u = getUrl();\n---\n<svg><script href={u} /></svg>' },
      { path: 'src/islands/svg-script-xlink-tsx.tsx', text: 'export const S = () => <svg><script xlinkHref="/precision-preview/app.mjs" /></svg>;' },
      { path: 'src/pages/doc-write.astro', text: '<script is:inline>document.write("<script src=\\"/evil.js\\"></script>");</script>' },
      { path: 'src/pages/doc-writeln.astro', text: '<script is:inline>window.document.writeln("<script src=\\"/evil.js\\"></script>");</script>' },
      { path: 'src/islands/doc-write-bracket.ts', text: "export const f = (s: string) => document['write'](s);" },
      { path: 'src/islands/doc-write-destruct.ts', text: 'export const f = (s: string) => { const { write } = document; write(s); };' },
      { path: 'src/islands/doc-open-write.ts', text: 'export const f = (s: string) => document.open().write(s);' },
      { path: 'src/islands/doc-alias-write.ts', text: 'export const f = (el: HTMLIFrameElement, s: string) => { const doc = el.contentDocument; doc?.write(s); };' },
      { path: 'src/islands/dom-parser.ts', text: "export const f = (s: string) => new DOMParser().parseFromString(s, 'text/html');" },
      { path: 'src/pages/dup-type-script.astro', text: '<script type="module" type="application/json" src="/precision-preview/app.mjs"></script>' },
      { path: 'src/pages/dup-type-empty-script.astro', text: '<script type type="application/json">import("astronomy-engine");</script>' },
      { path: 'src/islands/iframe-content-doc-write.ts', text: 'export const f = (el: HTMLIFrameElement, s: string) => el.contentDocument?.write(s);' },
      { path: 'src/islands/range-fragment.ts', text: 'export const f = (r: Range, s: string) => r.createContextualFragment(s);' },
      { path: 'src/islands/set-html-unsafe.ts', text: 'export const f = (el: Element, s: string) => (el as any).setHTMLUnsafe(s);' },
      { path: 'src/islands/inner-html-assign.ts', text: 'export const f = (el: Element, s: string) => { el.innerHTML = s; };' },
      { path: 'src/islands/outer-html-assign.ts', text: 'export const f = (el: Element, s: string) => { el.outerHTML = s; };' },
      { path: 'src/islands/inner-html-bracket.ts', text: "export const f = (el: Element, s: string) => { (el as any)['innerHTML'] += s; };" },
      { path: 'src/islands/insert-adjacent-html.ts', text: "export const f = (el: Element, s: string) => el.insertAdjacentHTML('beforeend', s);" },
      { path: 'src/islands/object-assign-inner-html.ts', text: 'export const f = (el: Element, s: string) => Object.assign(el, { innerHTML: s });' },
      { path: 'src/islands/reflect-set-inner-html.ts', text: "export const f = (el: Element, s: string) => Reflect.set(el, 'innerHTML', s);" },
      { path: 'src/islands/svg-outer-html-read.ts', text: 'export const f = (svg: SVGElement) => new Blob([svg.outerHTML]);' },
      { path: 'src/islands/playwright-inner-html-read.ts', text: "export const f = (page: any) => page.innerHTML('#out');" },
      { path: 'src/islands/spread-safe-static.tsx', text: "export const C = ({ ok }: { ok: boolean }) => <div {...(ok ? { class: 'a' } : {})} />;" },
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
      'src/pages/is-raw-script.astro',
      'src/pages/fragment-is-raw.astro',
      'src/pages/fragment-set-html.astro',
      'src/islands/danger-div.tsx',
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
      'src/pages/ts-cast-then-raw.astro',
      'src/pages/bare-baseurl-example.ts',
      'src/islands/spread-danger-inline.tsx',
      'src/islands/spread-danger-var.tsx',
      'src/content/mdx-spread-danger.mdx',
      'src/pages/mdx-layout-out-of-tree.mdx',
      'src/pages/mdx-toml-layout-out-of-tree.mdx',
      'src/islands/danger-obj-prop.ts',
      'src/islands/danger-member.ts',
      'src/pages/iframe-srcdoc.astro',
      'src/pages/iframe-spread.astro',
      'src/pages/iframe-mixed-spread.astro',
      'src/islands/iframe-srcdoc.tsx',
      'src/islands/spread-srcdoc.tsx',
      'src/islands/iframe-set-attr-srcdoc.ts',
      'src/islands/iframe-set-attr-ns-srcdoc.ts',
      'src/islands/iframe-set-attr-ns-prefixed.ts',
      'src/islands/iframe-set-attr-bind.ts',
      'src/islands/iframe-set-attr-destruct.ts',
      'src/islands/dom-script-ns-prefixed.ts',
      'src/islands/tsx-script-children-dyn.tsx',
      'src/pages/astro-onclick-ext.astro',
      'src/pages/astro-onclick-dyn.astro',
      'src/pages/astro-js-href.astro',
      'src/pages/astro-spread-js-href.astro',
      'src/pages/astro-spread-onclick-dyn.astro',
      'src/pages/astro-spread-unresolved.astro',
      'src/pages/response-html-lit-script.ts',
      'src/pages/response-js-hoisted.ts',
      'src/pages/response-html-dyn.ts',
      'src/pages/response-html-alias.ts',
      'api/node-html-end.ts',
      'src/lib/node-client-req-shadowed.ts',
      'src/lib/node-client-req-cast.ts',
      'scripts/node-write-stream-shadowed.ts',
      'scripts/node-write-stream-cast.ts',
      'src/islands/tsx-alias-reassigned.tsx',
      'src/islands/tsx-alias-call.tsx',
      'src/islands/tsx-alias-obj-map.tsx',
      'src/islands/dom-iframe-create.ts',
      'src/islands/dom-iframe-prop-dyn.ts',
      'src/islands/dom-iframe-attr-dyn.ts',
      'src/islands/dom-iframe-qs-dyn.ts',
      'src/islands/dom-object-prop-dyn.ts',
      'src/islands/dom-iframe-prop-tpl.ts',
      'src/islands/preact-h-script-dyn-src.ts',
      'src/islands/preact-create-el-script.ts',
      'src/islands/preact-jsx-runtime-script.ts',
      'src/islands/preact-h-alias.ts',
      'src/islands/preact-h-dyn-tag.ts',
      'src/pages/iframe-data-src.astro',
      'src/pages/iframe-dyn-src.astro',
      'src/islands/preact-h-iframe-data.ts',
      'src/islands/set-attr-onclick.ts',
      'src/islands/iframe-set-attr-dyn.ts',
      'src/pages/svg-script-href.astro',
      'src/pages/svg-script-xlink.astro',
      'src/pages/svg-script-dyn-href.astro',
      'src/islands/svg-script-xlink-tsx.tsx',
      'src/pages/doc-write.astro',
      'src/pages/doc-writeln.astro',
      'src/islands/doc-write-bracket.ts',
      'src/islands/doc-write-destruct.ts',
      'src/islands/doc-open-write.ts',
      'src/islands/doc-alias-write.ts',
      'src/islands/dom-parser.ts',
      'src/pages/dup-type-script.astro',
      'src/pages/dup-type-empty-script.astro',
      'src/islands/iframe-content-doc-write.ts',
      'src/islands/range-fragment.ts',
      'src/islands/set-html-unsafe.ts',
      'src/islands/inner-html-assign.ts',
      'src/islands/outer-html-assign.ts',
      'src/islands/inner-html-bracket.ts',
      'src/islands/insert-adjacent-html.ts',
      'src/islands/object-assign-inner-html.ts',
      'src/islands/reflect-set-inner-html.ts',
      'scripts/subpath-esm.mjs',
      'scripts/subpath-cjs.cjs',
      'src/pages/subpath-raw.astro',
      'src/pages/out-of-tree-md.astro',
      'scripts/import-test-helper.mjs',
      'scripts/import-non-js.mjs',
      'src/pages/json-ld.astro',
      'src/pages/json-data.astro',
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
    // row is pinned to its reviewed SHA-256 digest here. Editing or migrating any
    // custom calculation to @zodiacs/engine fails CI until docs/engine/coherence-ledger.json
    // and this pin are updated together.
    const CUSTOM_EPHEMERIS_DIGESTS = new Map([
      ['scripts/build-aura-moon-ingresses.mjs', '7f88d1578b76993ecf33ccdf0f289c17598a4a2096d16930ae0f6b91e22161b0'],
      ['scripts/build-ingresses.mjs', '05bc2d9e0eff9caf9fe51808c33e0a3f389e4bfa19e156c0df115ffbab00c4fb'],
      ['scripts/build-nasa-event-instants.py', 'a1b6e011e633e2e76d562fa4bc22a093b9754ca3c3ae0fc4cba5cecb27903537'],
      ['scripts/build-sky-benchmark.mjs', 'cf27127ab3c9b7c3c1b2eb097699d4014092ead9e57902db4256d3e2a5a6ffda'],
      ['scripts/build-sky.mjs', '56566e811df869c1713117b03e55b735c02a2e881bec7244868c237f45c109e2'],
      ['scripts/build-sun-ingresses.mjs', '4bfae078cdb35aab78ce92d5a726a065ac75ec6519bda93256f6f63b0262c183'],
      ['scripts/build-transits.mjs', 'a4e5a49bb1afd0149b324dc5064c664f07aa0f4873fabbf006b6613ea47022b0'],
      ['scripts/lunation-search.mjs', '9790d337c5fbc44436ab5f80cd871be57631f31f66cdc52c718aee60e7cdb437'],
      ['src/ai-tools/features/chiron.ts', '8df0c8829da96c67e4af768aca8c66cf4e825b93c2efb3c4ed725d472a9df830'],
      ['src/ai-tools/features/natal-chart.ts', '5360a905ae6032714d00977d1b045e87420ed97859416daae90d0b7848c885ee'],
      ['src/ai-tools/features/personal-transits.ts', '4efe65e0ac0632226b5c0eac3099f9eafaab25081bad5e144a7d629cf872b761'],
      ['src/ai-tools/studio/week.ts', 'dbb4fb35e9f604378f7ac11ffb52ae9a6d792c63cf0e14ec833f1ac98cc319cb'],
      ['src/islands/BabyZodiac.tsx', '0027e3e5a7526e87ab4396961acfa6538277dfc9a85b25ac53170760710fbdbc'],
      ['src/islands/chart3d/turning.ts', 'd584bd1dc629d81c88d13f3dddc5f916f0bbb6d343773bec1f71a3ac63a19abc'],
      ['src/lib/astrocartography/lines.ts', '4a348c6e31c1c3dd1762fa3424287f04f23bd31bbd73dc062a7a92373258fbd9'],
      ['src/lib/compute-api/elections.ts', '4fb2ea504150c8a6398bfe034f549d63d9d9fc9a3c08741548eced7f25d935ec'],
      ['src/lib/engine/lite.ts', 'fb6e3a7807adbdc1ea8f16e24f9ca3c858efa2527a3f0af403cf6b82d5dfb420'],
      ['src/lib/engine/obliquity.ts', '5baf462424e1af10af8bcbe0685e9c562682105829ba9327509de6bd6c6432a7'],
      ['src/lib/engine/transit-scan-core.ts', '180a6c16687dcaa0dfc7b47939457c1ce45b884b03e70ef4c9381572a32da077'],
      ['src/lib/engine/transit-window-core.ts', '287d1edeede815a881cd03b040e2a112a52ef7b0a46dd62ae9533f2962ba10dc'],
      ['src/lib/events/watch.ts', '45d214380ed809f8e64ac27a53412fcc9aa95e131790da84a78c6c529b476075'],
      ['src/lib/good-days/find.ts', 'd829f2a19997652cc9668344a89cd2632106ca4cfedf288bb5e8bdfbdc4f3109'],
      ['src/lib/good-days/personal.ts', 'd938206c916d7291fab087590c561e522d94b5e84e8960151f5ef8f63cefde93'],
      ['src/lib/moon-day-bounds.ts', '098f9ae92437679d9fc3f073d71f3ca2acaf086b7f527d350b5d47a413778ed7'],
      ['src/lib/occasions/card.ts', '19f0fe121e6b9e2890df071bdb60dc1f3c4305c104058c4dd33210dd53b60550'],
      ['src/lib/occasions/due-window.ts', '8c1a37e68eeb7ac2bdeaee2e3c4f67199d3577b44d66dda64048921b0aed1c6e'],
      ['src/lib/occasions/milestones.ts', 'f9bda908928929072435c40dd1e5a25808d59bb25d7534f2eb020602bab8cb71'],
      ['src/lib/occasions/sun-altitude.ts', 'c82ceb4b7493fa313993ecfc8faec97f65a0a5f8076a43e1f7db170f910d8bbd'],
      ['src/lib/personal-day/day.ts', 'b8dce4db8542ca46eb5fdd73e03ee7500dfe34d75ec0c95423222276ae5b7ade'],
      ['src/lib/profile/settled-signs.ts', '61d22449abbc6297c5367e713f143048048720a56a44f4496c083abc5c24c42c'],
      ['src/lib/retrograde-for-you/reading.ts', 'bb08e64d375cd21f78a7583206f90816ccc0935905504580c4ca918bddcdaa90'],
      ['src/lib/rising-example.ts', '0e8fd078057fc8f9b5c3ecd89948d4ca49919d5b809e4bbc71a60121d1f134fc'],
      ['src/lib/sample-chart.ts', '0dfa1eeafca39e4735189c99e669e9328dd51426b7a7060a0d279974354e524f'],
      ['src/lib/sun-settled.ts', '78f314cae9598fb67fc556c11d44542232418cbe0de8946bec7f5f940873ffa3'],
      ['src/lib/vedic-signs/reading.ts', '8d6de75741a37e54f6486efe805315658593cdb3b6a581591f92eb457defcc30'],
      ['src/lib/vedic-signs/tropical.ts', 'ef4eb3f80f2f99845786d48f30212617385bd0800181b4647f6d7a3f5fa5b3c2'],
      ['src/lib/webmcp/calculators/baby-zodiac.ts', 'a679b148c7a0859827d694bfd9b00514861f7ef097f33837ee61d0d0f788d5d4'],
      ['src/lib/wheel/ecliptic3d.ts', '737ef476fa17a920fa6abf7e953ad32ff071d62f41c6f889ee0a1577eb0a1668'],
      ['src/lib/year-score/core.ts', '9dc59e44047862394d39c699364a4df50b92c73407ac01b6757639aac43230ee'],
      ['src/lib/year-score/range.ts', 'f2573a08c92b5a1e970948290a78e5cbe02fbb84787ba11c3bcf685592542569'],
      ['src/precision-preview/worker.src.mjs', '2d49ba54079047c1de818b17708a5a3468720853f145b31676cd19ee8113af51'],
    ]);
    expect(custom).toEqual([...CUSTOM_EPHEMERIS_DIGESTS.keys()].sort());
    const onDisk = await bypassesOnDisk();
    for (const [path, sha256] of CUSTOM_EPHEMERIS_DIGESTS) {
      expect(existsSync(resolve(root, path)), path).toBe(true);
      expect(onDisk.has(path), path).toBe(false);
      expect(PYTHON_NON_SITE_WRITERS.has(path), path).toBe(false);
      const actual = createHash('sha256').update(readFileSync(resolve(root, path))).digest('hex');
      expect(
        actual,
        `${path} changed: verify its docs/engine/coherence-ledger.json row still describes its calculation (or remove the row if migrated to @zodiacs/engine) before updating its pinned digest`,
      ).toBe(sha256);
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

  it('accounts for every Python script in the tree and pins reviewed non-site-writer digests', () => {
    const inLedgerRows = ledger.bypasses.filter(({ path }) => PYTHON.test(path));
    const inLedger = inLedgerRows.map(({ path }) => path).sort();
    const nonSite = [...PYTHON_NON_SITE_WRITERS.keys()].sort();
    expect(inLedger.length).toBeGreaterThan(0);
    for (const row of inLedgerRows) {
      expect(row.kind, row.path).toBe('custom-ephemeris');
      expect(existsSync(resolve(root, row.path)), row.path).toBe(true);
    }
    expect(inLedger.filter((path) => PYTHON_NON_SITE_WRITERS.has(path))).toEqual([]);
    expect(
      [...inLedger, ...nonSite].sort(),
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
