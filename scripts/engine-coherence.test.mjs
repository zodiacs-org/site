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
 * scanned. Imports are read from the TypeScript and Astro syntax trees (via
 * @astrojs/compiler's convertToTSX in scripts/lib/module-references.mjs, shared
 * with scripts/deltat-install-guard.test.mjs), so frontmatter, <script> blocks
 * and executable template expressions are all checked while plain HTML text,
 * strings, comments and type-only imports are never misclassified as runtime
 * imports; type-only imports still count as importers of a package entry point.
 * Python scripts under api/, scripts/ and src/ are inventoried exhaustively:
 * every .py file on disk must be either registered as a site-data writer in
 * docs/engine/coherence-ledger.json or explicitly listed in
 * PYTHON_NON_SITE_WRITERS with why it does not write under src/data/.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { BIRTHDAY_DE440_LOCALIZED_SLUGS, BIRTHDAY_DE440_MODIFIED_AT } from '../src/lib/birthday-degrees.ts';
import { computeChart } from '../src/lib/engine/full.ts';
import { BIRTHDAY_DAY_UPDATED, BIRTHDAY_HUB_UPDATED } from '../src/world-times/updated.ts';
import { formatLongitude } from '../src/lib/signs.ts';
import { withBrowserEphemeris } from '../tests/helpers/browser-ephemeris.ts';
import { importsAstronomyEngine, mayMentionSpecifier, referencesOf } from './lib/module-references.mjs';

const root = resolve(import.meta.dirname, '..');
const read = (path) => readFileSync(resolve(root, path), 'utf8');
const json = (path) => JSON.parse(read(path));
const ledger = json('docs/engine/coherence-ledger.json');

const ROOTS = ['api', 'scripts', 'src'];
const EXTENSIONS = /\.(?:[cm]?[jt]sx?|astro|mdx)$/u;
const SKIP = new Set(['node_modules', 'dist', '.astro', 'fixtures', '__snapshots__']);
const TEST_FILE = /\.(?:test|spec)\.[cm]?[jt]sx?$/u;
/** Generated bundles that inline the engine; their sources are scanned instead. */
const GENERATED = new Set([
  'api/_ai/runtime.mjs',
  'api/_ai/published/runtime.mjs',
  'api/_compute/compute.mjs',
  'api/_compute/local-time.mjs',
]);

const LITE = 'src/lib/engine/lite';
/** The light series' functions that compute a position; the rest of lite.ts names, counts or types. */
const LITE_EPHEMERIS = new Set(['moonLongitude', 'sunLongitude', 'moonPhaseAngle', 'moonIllumination', 'moonPhaseName']);
const KINDS = new Set(['astronomy-engine', 'lite-ephemeris', 'lite-classifier', 'custom-ephemeris']);

const PYTHON = /\.py$/u;

function walk(directory, pattern = EXTENSIONS) {
  const out = [];
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    if (SKIP.has(entry.name)) continue;
    const path = join(directory, entry.name);
    if (entry.isDirectory()) out.push(...walk(path, pattern));
    else if (pattern.test(entry.name)) out.push(path);
  }
  return out;
}

const sources = ROOTS.flatMap((top) => walk(resolve(root, top)))
  .map((path) => relative(root, path))
  .filter((path) => !TEST_FILE.test(path) && !GENERATED.has(path))
  .sort()
  .map((path) => ({ path, text: read(path) }));

const pythonScripts = ROOTS.flatMap((top) => walk(resolve(root, top), PYTHON))
  .map((path) => relative(root, path))
  .sort();

/**
 * Python scripts under api/, scripts/ and src/ that do not write under
 * src/data/, each with why. Every other .py file must be registered in
 * docs/engine/coherence-ledger.json.
 */
const PYTHON_NON_SITE_WRITERS = new Map([
  ['scripts/accuracy-audit/audit_data.py', 'reads src/data/*.json and writes reports under docs/accuracy-audit-2026-11/'],
  ['scripts/accuracy-audit/audit_pages.py', 'audits built page text and writes reports under docs/accuracy-audit-2026-11/'],
  ['scripts/accuracy-audit/audit_people.py', 'reads src/data/people.json and writes reports under docs/accuracy-audit-2026-11/'],
  ['scripts/accuracy-audit/common.py', 'shared path and math helpers for the accuracy audit under docs/accuracy-audit-2026-11/'],
  ['scripts/accuracy-audit/dump_pages.py', 'extracts built page text from dist/ under docs/accuracy-audit-2026-11/'],
  ['scripts/accuracy-audit/horizons_fetch.py', 'fetches NASA JPL Horizons reference tables under docs/accuracy-audit-2026-11/raw/'],
  ['scripts/accuracy-audit/nasa_lunar_catalog.py', 'fetches NASA lunar eclipse canon under docs/accuracy-audit-2026-11/raw/'],
  ['scripts/accuracy-audit/pagetext.py', 'HTML text parser for the accuracy audit'],
  ['scripts/accuracy-audit/report.py', 'formats accuracy audit results under docs/accuracy-audit-2026-11/'],
  ['scripts/accuracy-audit/run_all.py', 'orchestrates the accuracy audit under docs/accuracy-audit-2026-11/'],
  ['scripts/accuracy-audit/truth.py', 'computes NASA reference event instants under docs/accuracy-audit-2026-11/'],
  ['scripts/moon-distances-de421.py', 'reads src/data/sky.json and src/data/moon-distances.json and writes the fixture under scripts/fixtures/moon-distances/'],
  ['scripts/package-ai-integrations.py', 'packages review zip archives under integrations/packages/'],
]);

const tsconfig = json('tsconfig.json');
const tsBaseDir = resolve(root, tsconfig.compilerOptions?.baseUrl ?? '.');
const tsPathPrefixes = Object.entries(tsconfig.compilerOptions?.paths ?? {})
  .filter(([pattern, targets]) => pattern.endsWith('/*') && Array.isArray(targets) && targets[0]?.endsWith('/*'))
  .map(([pattern, targets]) => [pattern.slice(0, -1), targets[0].slice(0, -1)]);

const RESOLVED_EXTENSIONS = ['', '.ts', '.tsx', '.mts', '.cts', '.js', '.jsx', '.mjs', '.cjs'];

/** A relative specifier, Vite root-relative path, or tsconfig paths/baseUrl path, as a repo path without extension; null for a package. */
function resolvedFrom(path, specifier) {
  let target = null;
  for (const [aliasPrefix, targetPrefix] of tsPathPrefixes) {
    if (specifier.startsWith(aliasPrefix)) {
      target = resolve(tsBaseDir, targetPrefix + specifier.slice(aliasPrefix.length));
      break;
    }
  }
  if (!target && specifier.startsWith('.')) {
    target = resolve(root, dirname(path), specifier);
  }
  if (!target && specifier.startsWith('/')) {
    const candidate = resolve(root, specifier.slice(1));
    const stripped = candidate.replace(/\.(?:[cm]?[jt]sx?)$/u, '');
    if (RESOLVED_EXTENSIONS.some((ext) => existsSync(stripped + ext))) {
      target = stripped;
    }
  }
  if (!target && !specifier.startsWith('/') && tsconfig.compilerOptions?.baseUrl) {
    const candidate = resolve(tsBaseDir, specifier);
    const stripped = candidate.replace(/\.(?:[cm]?[jt]sx?)$/u, '');
    if (RESOLVED_EXTENSIONS.some((ext) => existsSync(stripped + ext))) {
      target = stripped;
    }
  }
  return target && relative(root, target).replace(/\.(?:[cm]?[jt]sx?)$/u, '');
}

const MENTIONS = /astronomy-engine|@zodiacs\/engine|\/lite\b/u;

async function scanFiles(files) {
  return Promise.all(
    files
      .filter(({ text }) => mayMentionSpecifier(text, MENTIONS))
      .map(async (file) => ({ ...file, references: await referencesOf(file) })),
  );
}

async function bypassesFromScanned(scannedFiles) {
  const rows = new Map();
  for (const { path, references } of scannedFiles) {
    if (await importsAstronomyEngine(references)) rows.set(path, 'astronomy-engine');
    const lite = references.filter(({ specifier }) => resolvedFrom(path, specifier) === LITE);
    if (lite.length === 0 || rows.has(path)) continue;
    const values = lite.filter(({ typeOnly }) => !typeOnly);
    if (values.length === 0) continue;
    const computes = values.some(({ names }) => names === null || names.some((name) => LITE_EPHEMERIS.has(name)));
    rows.set(path, computes ? 'lite-ephemeris' : 'lite-classifier');
  }
  return rows;
}

async function bypassesIn(files) {
  return bypassesFromScanned(await scanFiles(files));
}

const scanned = await scanFiles(sources);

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
    const onDisk = await bypassesOnDisk();
    const listed = new Map(ledger.bypasses.filter(({ kind }) => kind !== 'custom-ephemeris').map(({ path, kind }) => [path, kind]));
    const unlisted = [...onDisk].filter(([path, kind]) => listed.get(path) !== kind).map(([path, kind]) => `${path} (${kind})`);
    const stale = [...listed].filter(([path, kind]) => onDisk.get(path) !== kind).map(([path, kind]) => `${path} (${kind})`);
    expect(unlisted, 'add a row to docs/engine/coherence-ledger.json').toEqual([]);
    expect(stale, 'remove or correct the row in docs/engine/coherence-ledger.json').toEqual([]);
    expect([...onDisk.values()].filter((kind) => kind === 'astronomy-engine').length).toBeGreaterThan(5);
  });

  it('reads runtime astronomy-engine imports from the syntax tree, ignoring strings and type-only imports', async () => {
    expect(await importsAstronomyEngine({ path: 'doc.ts', text: "const note = \"require('astronomy-engine')\";" })).toBe(false);
    expect(await importsAstronomyEngine({ path: 'doc.ts', text: "// import { MakeTime } from 'astronomy-engine';" })).toBe(false);
    // Under verbatimModuleSyntax, inline `import { type X }` emits a runtime `import {}` side-effect load;
    // only declaration-level `import type` is erased.
    expect(await importsAstronomyEngine({ path: 'types.ts', text: "import { type AstroTime } from 'astronomy-engine';" })).toBe(true);
    expect(await importsAstronomyEngine({ path: 'types.ts', text: "import type { AstroTime } from 'astronomy-engine';" })).toBe(false);
    expect(await importsAstronomyEngine({ path: 'types.ts', text: "export type T = import('astronomy-engine').AstroTime;" })).toBe(false);
    expect(await importsAstronomyEngine({ path: 'run.ts', text: "import { type AstroTime, MakeTime } from 'astronomy-engine';" })).toBe(true);
    expect(await importsAstronomyEngine({ path: 'run.cts', text: "import Astronomy = require('astronomy-engine');" })).toBe(true);
    expect(await importsAstronomyEngine({ path: 'types.cts', text: "import type Astronomy = require('astronomy-engine');" })).toBe(false);
    expect(await importsAstronomyEngine({ path: 'run.mjs', text: "const ae = require('astronomy-engine');" })).toBe(true);
    expect(await importsAstronomyEngine({ path: 'run.cjs', text: "const ae = module.require('astronomy-engine');" })).toBe(true);
    expect(await importsAstronomyEngine({ path: 'run.cjs', text: "const config = { require: (k) => k }; config.require('astronomy-engine');" })).toBe(false);
    expect(await importsAstronomyEngine({ path: 'run.cjs', text: "function f(module) { return module.require('astronomy-engine'); }" })).toBe(false);
    expect(await importsAstronomyEngine({ path: 'run.mjs', text: "import { createRequire } from 'node:module'; const load = createRequire(import.meta.url); load('astronomy-engine');" })).toBe(true);
    expect(await importsAstronomyEngine({ path: 'run.mjs', text: "import { createRequire } from 'node:module'; let load = createRequire(import.meta.url); if (Math.random() > 2) load = (n) => n; load('astronomy-engine');" })).toBe(true);
    expect(await importsAstronomyEngine({ path: 'run.mjs', text: "import { createRequire as makeReq } from 'node:module'; const load = makeReq(import.meta.url); load('astronomy-engine');" })).toBe(true);
    expect(await importsAstronomyEngine({ path: 'run.cjs', text: "const { createRequire: makeReq } = require('node:module'); const load = makeReq(__filename); load('astronomy-engine');" })).toBe(true);
    expect(await importsAstronomyEngine({ path: 'run.mjs', text: "const { createRequire: makeReq } = await import('node:module'); makeReq(import.meta.url)('astronomy-engine');" })).toBe(true);
    expect(await importsAstronomyEngine({ path: 'run.cjs', text: "let makeReq; ({ createRequire: makeReq } = require('node:module')); const load = makeReq(__filename); load('astronomy-engine');" })).toBe(true);
    expect(await importsAstronomyEngine({ path: 'run.cjs', text: "const { require: myReq } = module; myReq('astronomy-engine');" })).toBe(true);
    expect(await importsAstronomyEngine({ path: 'run.mjs', text: "import { createRequire } from 'node:module'; createRequire(import.meta.url)('astronomy-engine');" })).toBe(true);
    expect(await importsAstronomyEngine({ path: 'run.mjs', text: "const ae = await import('astronomy-engine');" })).toBe(true);
    expect(await importsAstronomyEngine({ path: 'run.mjs', text: "const ae = await import(('astronomy-engine'));" })).toBe(true);
    expect(await importsAstronomyEngine({ path: 'run.ts', text: "const ae = await import('astronomy-engine' as const);" })).toBe(true);
    expect(await importsAstronomyEngine({ path: 'run.cjs', text: "function a() { const load = require; return load('node:path'); } function b() { const load = (name) => name; return load('astronomy-engine'); }" })).toBe(false);
    expect(await importsAstronomyEngine({ path: 'run.mjs', text: "import { createRequire } from 'node:module'; const load = createRequire(import.meta.url); function b(load) { return load('astronomy-engine'); }" })).toBe(false);
    expect(await importsAstronomyEngine({ path: 'run.mjs', text: "import { createRequire } from 'node:module'; const load = createRequire(import.meta.url); function b() { return load('astronomy-engine'); }" })).toBe(true);
    expect(await importsAstronomyEngine({ path: 'run.cjs', text: "switch (mode) { case 'mock': const require = (n) => n; require('astronomy-engine'); break; } require('astronomy-engine');" })).toBe(true);
    expect(await importsAstronomyEngine({ path: 'run.cjs', text: "const load = useMocks ? mockLoad : require; load('astronomy-engine');" })).toBe(true);
    expect(await importsAstronomyEngine({ path: 'run.cjs', text: "const load = customLoad ?? require; load('astronomy-engine');" })).toBe(true);
    expect(await importsAstronomyEngine({ path: 'run.mjs', text: "await import(useAlt ? 'astronomy-engine' : 'node:path');" })).toBe(true);
    expect(await importsAstronomyEngine({ path: 'run.mjs', text: "const backend = 'astronomy-engine'; await import(backend);" })).toBe(true);
    expect(await importsAstronomyEngine({ path: 'run.mjs', text: "import { createRequire } from 'node:module'; const read = () => load('astronomy-engine'); const load = createRequire(import.meta.url); read();" })).toBe(true);
    expect(await importsAstronomyEngine({ path: 'run.cjs', text: "switch (x) { case require('astronomy-engine').name: break; }" })).toBe(true);
    expect(await importsAstronomyEngine({ path: 'run.cjs', text: "const { backend = require('astronomy-engine') } = {};" })).toBe(true);
    expect(await importsAstronomyEngine({ path: 'run.cjs', text: "const [backend = require('astronomy-engine')] = [];" })).toBe(true);
    expect(await importsAstronomyEngine({ path: 'run.cjs', text: "function f({ backend = require('astronomy-engine') } = {}) { return backend; }" })).toBe(true);
    expect(await importsAstronomyEngine({ path: 'run.cjs', text: "let backend; ({ backend = require('astronomy-engine') } = {});" })).toBe(true);
    expect(await importsAstronomyEngine({ path: 'page.astro', text: "\uFEFF---\nimport { MakeTime } from 'astronomy-engine';\n---\n<div />" })).toBe(true);
    expect(await importsAstronomyEngine({ path: 'page.astro', text: "\n\n---\nimport { MakeTime } from 'astronomy-engine';\n---\n<div />" })).toBe(true);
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
    expect(await importsAstronomyEngine({ path: 'post.mdx', text: "---\ntitle: t\n---\nMentioning `astronomy-engine` in prose.\n\n```js\nimport 'astronomy-engine';\n```\n" })).toBe(false);
    expect(resolvedFrom('src/pages/test.ts', 'src/lib/engine/lite')).toBe('src/lib/engine/lite');
    expect(resolvedFrom('src/pages/test.ts', '~/lib/engine/lite')).toBe('src/lib/engine/lite');
    expect(resolvedFrom('src/pages/test.astro', '/src/lib/engine/lite.ts')).toBe('src/lib/engine/lite');
    expect(resolvedFrom('src/pages/test.astro', '/src/lib/engine/lite')).toBe('src/lib/engine/lite');
    const escapedBypasses = await bypassesIn([
      { path: 'src/lib/escaped-ae.ts', text: "import 'astronomy\\u002dengine';" },
      { path: 'src/lib/escaped-hex.ts', text: "import 'astronomy\\x2dengine';" },
      { path: 'src/lib/computed-ae.ts', text: "await import('astronomy' + '-engine');" },
      { path: 'src/lib/computed-const.ts', text: "const p = 'astronomy'; await import(`${p}-engine`);" },
      { path: 'src/pages/unquoted-entity.astro', text: '<script src=astronomy&#45;engine></script>' },
      { path: 'src/lib/engine/escaped-lite.ts', text: "import { sunLongitude } from './\\u006cite'; export { sunLongitude };" },
      { path: 'src/lib/clean.ts', text: 'export const ok = 1;' },
    ]);
    expect([...escapedBypasses.entries()]).toEqual([
      ['src/lib/escaped-ae.ts', 'astronomy-engine'],
      ['src/lib/escaped-hex.ts', 'astronomy-engine'],
      ['src/lib/computed-ae.ts', 'astronomy-engine'],
      ['src/lib/computed-const.ts', 'astronomy-engine'],
      ['src/pages/unquoted-entity.astro', 'astronomy-engine'],
      ['src/lib/engine/escaped-lite.ts', 'lite-ephemeris'],
    ]);
  });

  it('keeps the hand-written calculations it names, outside the scanned kinds', async () => {
    const custom = ledger.bypasses.filter(({ kind }) => kind === 'custom-ephemeris').map(({ path }) => path);
    expect(custom).toEqual([
      'scripts/build-nasa-event-instants.py',
      'src/ai-tools/features/chiron.ts',
      'src/lib/engine/lite.ts',
      'src/lib/engine/obliquity.ts',
      'src/lib/events/watch.ts',
      'src/lib/occasions/sun-altitude.ts',
      'src/lib/vedic-signs/tropical.ts',
      'src/lib/wheel/ecliptic3d.ts',
      'src/precision-preview/worker.src.mjs',
    ]);
    const onDisk = await bypassesOnDisk();
    for (const path of custom) expect(onDisk.has(path), path).toBe(false);
  });

  it('accounts for every Python script in the tree', () => {
    const inLedger = ledger.bypasses.map(({ path }) => path).filter((path) => PYTHON.test(path)).sort();
    const nonSite = [...PYTHON_NON_SITE_WRITERS.keys()].sort();
    expect(inLedger).toEqual(['scripts/build-nasa-event-instants.py']);
    expect(inLedger.filter((path) => PYTHON_NON_SITE_WRITERS.has(path))).toEqual([]);
    for (const [path, reason] of PYTHON_NON_SITE_WRITERS) {
      expect(reason, path).toMatch(/\S/u);
    }
    expect(
      [...inLedger, ...nonSite].sort(),
      'register new Python site-data writers in docs/engine/coherence-ledger.json, or document read-only/tooling scripts in PYTHON_NON_SITE_WRITERS',
    ).toEqual(pythonScripts);
  });

  it("records exactly which files import each of the engine's entry points", () => {
    const { exports } = json('node_modules/@zodiacs/engine/package.json');
    const entry = (key) => (key === '.' ? '@zodiacs/engine' : `@zodiacs/engine/${key.slice(2)}`);
    const keys = Object.keys(exports);
    const byName = new Map(keys.map((key) => [entry(key), key]));
    const importers = Object.fromEntries(keys.map((key) => [key, new Set()]));
    const unknown = [];
    for (const { path, references } of scanned) {
      for (const { specifier } of references) {
        if (specifier !== '@zodiacs/engine' && !specifier.startsWith('@zodiacs/engine/')) continue;
        const key = byName.get(specifier);
        if (key) importers[key].add(path);
        else unknown.push(`${path}: ${specifier}`);
      }
    }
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
    expect(precise.nowYear).toBe(frozen.nowYear);
    expect(Object.keys(precise.days)).toEqual(Object.keys(frozen.days));
    expect(Object.keys(frozen.days)).toHaveLength(366);
    for (const [slug, before] of Object.entries(frozen.days)) {
      const after = precise.days[slug];
      for (const [name, a, b] of [['lonMin', after.lonMin, before.lonMin], ['lonMax', after.lonMax, before.lonMax], ['now.lon', after.nowLon, before.now.lon]]) {
        expect(Math.abs(wrap180(a - b)), `${slug} ${name}`).toBeLessThanOrEqual(0.0061);
      }
      expect(Boolean(after.cusp), slug).toBe(Boolean(before.cusp));
      if (!before.cusp) continue;
      expect([after.cusp.a, after.cusp.b], slug).toEqual([before.cusp.a, before.cusp.b]);
      expect(Object.keys(after.cusp.years), slug).toEqual(Object.keys(before.cusp.years));
    }
  });

  it('stores the birthday degrees so that the pages print the computed arcminute', () => {
    // Kept to four decimals these were 68.2 and 311.9, which formatLongitude
    // printed a minute low (8°11′ and 11°53′); scripts/build-birthdays.mjs now
    // checks every stored value against the longitude it was rounded from.
    expect(formatLongitude(precise.days['may-30'].lonMin)).toBe('8°12′ Gemini');
    expect(formatLongitude(precise.days['january-31'].lonMax)).toBe('11°54′ Aquarius');
    // On May 21, 1947 DE440 crosses into Gemini at 22:08:59.981Z; 22 bisection
    // steps left hi in 22:09, while 27 steps (< 0.7 ms) keep it in 22:08.
    expect(precise.days['may-21'].cusp.years['1947']).toBe('22:08');
    for (const day of Object.values(precise.days)) {
      for (const value of [day.lonMin, day.lonMax, day.nowLon]) expect(Math.round(value * 1e6) / 1e6).toBe(value);
    }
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

  it('dates the English birthday pages through updated.ts and the 37 changed localized pages through birthday-degrees.ts', () => {
    expect(BIRTHDAY_HUB_UPDATED).toBe('2026-11-28');
    expect(BIRTHDAY_DAY_UPDATED).toBe('2026-11-28');
    expect(BIRTHDAY_DE440_MODIFIED_AT).toBe('2026-11-28T00:00:00.000Z');
    const slugs = Object.keys(frozen.days);
    const cuspSlugs = slugs.filter((slug) => Boolean(precise.days[slug].cusp));
    expect(cuspSlugs).toHaveLength(29);
    const movedDegrees = ['january-15', 'january-31', 'may-30', 'june-19', 'july-14', 'july-18', 'august-25', 'september-9'];
    expect([...BIRTHDAY_DE440_LOCALIZED_SLUGS].sort()).toEqual([...new Set([...cuspSlugs, ...movedDegrees])].sort());
    expect(BIRTHDAY_DE440_LOCALIZED_SLUGS.has('april-17')).toBe(false);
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
});
