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
 * scanned. Imports are read from the TypeScript syntax tree (an .astro file's
 * frontmatter and script blocks) via scripts/lib/module-references.mjs, shared
 * with scripts/deltat-install-guard.test.mjs, so an import written inside a
 * string or a type-only import is never misclassified as a runtime import;
 * type-only imports still count as importers of a package entry point.
 * TypeScript cannot read Python, so a Python script counts when it hands a
 * path under src/data/ (written out, or through a name bound to one) to open()
 * (including io.open / codecs.open / builtins.open and keyword file/mode args)
 * or Path.open() for writing, or to write_text() or write_bytes(); one that
 * only reads src/data/, as the accuracy audit does, does not.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { BIRTHDAY_DE440_LOCALIZED_SLUGS, BIRTHDAY_DE440_MODIFIED_AT } from '../src/lib/birthday-degrees.ts';
import { BIRTHDAY_DAY_UPDATED, BIRTHDAY_HUB_UPDATED } from '../src/world-times/updated.ts';
import { formatLongitude } from '../src/lib/signs.ts';
import { importsAstronomyEngine, referencesOf } from './lib/module-references.mjs';

const root = resolve(import.meta.dirname, '..');
const read = (path) => readFileSync(resolve(root, path), 'utf8');
const json = (path) => JSON.parse(read(path));
const ledger = json('docs/engine/coherence-ledger.json');

const ROOTS = ['api', 'scripts', 'src'];
const EXTENSIONS = /\.(?:[cm]?[jt]sx?|astro)$/u;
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
  .sort()
  .map((path) => ({ path, text: read(path) }));

// Quick sanity regex only for asserting that read-only scripts actually mention src/data/.
const SITE_DATA_PATH = /['"]src\/data(?:\/|['"])|['"]src['"]\s*(?:,|\)?\s*\/|\)\s*\.joinpath\()\s*(?:[A-Za-z_][\w.]*\(\s*)?['"]data['"]/u;

const PYTHON_WRITER_AST_SCRIPT = `
import ast, json, re, sys

SITE_DATA_RE = re.compile(r'(?:^|/)src/data(?:/|$)')
WRITE_MODE_RE = re.compile(r'[wax+]')
OPEN_MODULES = {'io', 'codecs', 'builtins'}
PATH_CALLS = {'join', 'joinpath', 'Path', 'PurePath', 'PurePosixPath', 'PosixPath', 'WindowsPath', 'normpath', 'abspath', 'resolve', 'str', 'fspath'}

def string_val(node):
    return node.value if isinstance(node, ast.Constant) and isinstance(node.value, str) else None

def flatten_path_parts(node):
    if isinstance(node, ast.BinOp) and isinstance(node.op, ast.Div):
        return flatten_path_parts(node.left) + flatten_path_parts(node.right)
    if isinstance(node, ast.Call):
        func_name = node.func.attr if isinstance(node.func, ast.Attribute) else (node.func.id if isinstance(node.func, ast.Name) else '')
        if func_name in PATH_CALLS:
            base = flatten_path_parts(node.func.value) if isinstance(node.func, ast.Attribute) and func_name in ('joinpath', 'resolve') else []
            parts = list(base)
            for arg in node.args:
                parts.extend(flatten_path_parts(arg))
            return parts
    return [node]

def refers_to_site_data(node, site_names):
    parts = flatten_path_parts(node)
    strs = [string_val(p) for p in parts]
    for i, s in enumerate(strs):
        if s is not None:
            if SITE_DATA_RE.search(s.replace('\\\\', '/')):
                return True
            if s == 'src' and i + 1 < len(strs) and strs[i + 1] == 'data':
                return True
    for p in parts:
        if isinstance(p, ast.Name) and p.id in site_names:
            return True
    for sub in ast.walk(node):
        if sub is node:
            continue
        if isinstance(sub, ast.Name) and sub.id in site_names:
            return True
        sv = string_val(sub)
        if sv is not None and SITE_DATA_RE.search(sv.replace('\\\\', '/')):
            return True
        if isinstance(sub, (ast.BinOp, ast.Call)) and refers_to_site_data(sub, site_names):
            return True
    return False

def is_write_mode(node):
    s = string_val(node)
    return s is not None and bool(WRITE_MODE_RE.search(s))

def writes_site_data(source):
    tree = ast.parse(source)
    open_modules = set(OPEN_MODULES)
    open_funcs = {'open'}
    assignments = []
    for node in ast.walk(tree):
        if isinstance(node, ast.Import):
            for alias in node.names:
                if alias.name in OPEN_MODULES:
                    open_modules.add(alias.asname or alias.name)
        elif isinstance(node, ast.ImportFrom):
            if node.module in OPEN_MODULES:
                for alias in node.names:
                    if alias.name == 'open':
                        open_funcs.add(alias.asname or alias.name)
        elif isinstance(node, ast.Assign):
            for target in node.targets:
                if isinstance(target, ast.Name):
                    assignments.append((target.id, node.value))
        elif isinstance(node, ast.AnnAssign) and isinstance(node.target, ast.Name) and node.value is not None:
            assignments.append((node.target.id, node.value))
        elif isinstance(node, ast.NamedExpr) and isinstance(node.target, ast.Name):
            assignments.append((node.target.id, node.value))
    site_names = set()
    grew = True
    while grew:
        grew = False
        for name, value in assignments:
            if name not in site_names and refers_to_site_data(value, site_names):
                site_names.add(name)
                grew = True
    for node in ast.walk(tree):
        if not isinstance(node, ast.Call):
            continue
        kw = {k.arg: k.value for k in node.keywords if k.arg is not None}
        func = node.func
        if isinstance(func, ast.Name) and func.id in open_funcs:
            file_arg = kw.get('file') or kw.get('filename') or (node.args[0] if len(node.args) >= 1 else None)
            mode_arg = kw.get('mode') or (node.args[1] if len(node.args) >= 2 else None)
            if file_arg is not None and mode_arg is not None and is_write_mode(mode_arg) and refers_to_site_data(file_arg, site_names):
                return True
        elif isinstance(func, ast.Attribute) and func.attr == 'open':
            if isinstance(func.value, ast.Name) and func.value.id in open_modules:
                file_arg = kw.get('file') or kw.get('filename') or (node.args[0] if len(node.args) >= 1 else None)
                mode_arg = kw.get('mode') or (node.args[1] if len(node.args) >= 2 else None)
                if file_arg is not None and mode_arg is not None and is_write_mode(mode_arg) and refers_to_site_data(file_arg, site_names):
                    return True
            else:
                mode_arg = kw.get('mode') or (node.args[0] if len(node.args) >= 1 else None)
                if mode_arg is not None and is_write_mode(mode_arg) and refers_to_site_data(func.value, site_names):
                    return True
        elif isinstance(func, ast.Attribute) and func.attr in ('write_text', 'write_bytes'):
            if refers_to_site_data(func.value, site_names):
                return True
    return False

sources = json.loads(sys.stdin.read())
print(json.dumps([writes_site_data(s) for s in sources]))
`;

/** Evaluate whether each Python source writes under src/data/ using Python's AST parser. */
function pythonWritesSiteDataBatch(texts) {
  const out = execFileSync('python3', ['-c', PYTHON_WRITER_AST_SCRIPT], {
    input: JSON.stringify(texts),
    encoding: 'utf8',
  });
  return JSON.parse(out);
}

/** Whether a single Python script writes a file under src/data/ (see the header). */
function pythonWritesSiteData(text) {
  return pythonWritesSiteDataBatch([text])[0];
}

/** A relative specifier, or one through tsconfig's ~/ alias for src/, as a repository path without its extension; null for a package. */
function resolvedFrom(path, specifier) {
  const target = specifier.startsWith('~/') ? resolve(root, 'src', specifier.slice(2))
    : specifier.startsWith('.') ? resolve(root, dirname(path), specifier)
      : null;
  return target && relative(root, target).replace(/\.(?:[cm]?[jt]sx?)$/u, '');
}

const MENTIONS = /astronomy-engine|@zodiacs\/engine|engine\/lite|\.\/lite\b/u;
const scanned = sources
  .filter(({ text }) => MENTIONS.test(text))
  .map((file) => ({ ...file, references: referencesOf(file) }));

function bypassesOnDisk() {
  const rows = new Map();
  for (const { path, references } of scanned) {
    if (importsAstronomyEngine(references)) rows.set(path, 'astronomy-engine');
    const lite = references.filter(({ specifier }) => resolvedFrom(path, specifier) === LITE);
    if (lite.length === 0 || rows.has(path)) continue;
    const values = lite.filter(({ typeOnly }) => !typeOnly);
    if (values.length === 0) continue;
    const computes = values.some(({ names }) => names === null || names.some((name) => LITE_EPHEMERIS.has(name)));
    rows.set(path, computes ? 'lite-ephemeris' : 'lite-classifier');
  }
  return rows;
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

  it('lists every module that computes on astronomy-engine or the light series, and no other', () => {
    const onDisk = bypassesOnDisk();
    const listed = new Map(ledger.bypasses.filter(({ kind }) => kind !== 'custom-ephemeris').map(({ path, kind }) => [path, kind]));
    const unlisted = [...onDisk].filter(([path, kind]) => listed.get(path) !== kind).map(([path, kind]) => `${path} (${kind})`);
    const stale = [...listed].filter(([path, kind]) => onDisk.get(path) !== kind).map(([path, kind]) => `${path} (${kind})`);
    expect(unlisted, 'add a row to docs/engine/coherence-ledger.json').toEqual([]);
    expect(stale, 'remove or correct the row in docs/engine/coherence-ledger.json').toEqual([]);
    expect([...onDisk.values()].filter((kind) => kind === 'astronomy-engine').length).toBeGreaterThan(5);
  });

  it('reads runtime astronomy-engine imports from the syntax tree, ignoring strings and type-only imports', () => {
    expect(importsAstronomyEngine({ path: 'doc.ts', text: "const note = \"require('astronomy-engine')\";" })).toBe(false);
    expect(importsAstronomyEngine({ path: 'doc.ts', text: "// import { MakeTime } from 'astronomy-engine';" })).toBe(false);
    expect(importsAstronomyEngine({ path: 'types.ts', text: "import { type AstroTime } from 'astronomy-engine';" })).toBe(false);
    expect(importsAstronomyEngine({ path: 'types.ts', text: "import type { AstroTime } from 'astronomy-engine';" })).toBe(false);
    expect(importsAstronomyEngine({ path: 'types.ts', text: "export type T = import('astronomy-engine').AstroTime;" })).toBe(false);
    expect(importsAstronomyEngine({ path: 'run.ts', text: "import { type AstroTime, MakeTime } from 'astronomy-engine';" })).toBe(true);
    expect(importsAstronomyEngine({ path: 'run.cts', text: "import Astronomy = require('astronomy-engine');" })).toBe(true);
    expect(importsAstronomyEngine({ path: 'types.cts', text: "import type Astronomy = require('astronomy-engine');" })).toBe(false);
    expect(importsAstronomyEngine({ path: 'run.mjs', text: "const ae = require('astronomy-engine');" })).toBe(true);
    expect(importsAstronomyEngine({ path: 'run.mjs', text: "const ae = await import('astronomy-engine');" })).toBe(true);
    expect(importsAstronomyEngine({ path: 'page.astro', text: "\uFEFF---\nimport { MakeTime } from 'astronomy-engine';\n---\n<div />" })).toBe(true);
    expect(importsAstronomyEngine({ path: 'page.astro', text: "\n\n---\nimport { MakeTime } from 'astronomy-engine';\n---\n<div />" })).toBe(true);
  });

  it('keeps the hand-written calculations it names, outside the scanned kinds', () => {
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
    const onDisk = bypassesOnDisk();
    for (const path of custom) expect(onDisk.has(path), path).toBe(false);
  });

  it('lists every Python script that writes under src/data/, and no other', () => {
    const repoFlags = pythonWritesSiteDataBatch(pythonScripts.map(({ text }) => text));
    const writers = pythonScripts.filter((_, idx) => repoFlags[idx]).map(({ path }) => path);
    const listed = ledger.bypasses.map(({ path }) => path).filter((path) => PYTHON.test(path)).sort();
    expect(writers, 'add a row to docs/engine/coherence-ledger.json, or remove the stale one').toEqual(listed);
    expect(writers).toContain('scripts/build-nasa-event-instants.py');
    // Reading src/data/ is not writing it: the accuracy audit reports to docs/,
    // and the DE421 check writes its fixture under scripts/fixtures/.
    for (const path of ['scripts/accuracy-audit/audit_data.py', 'scripts/moon-distances-de421.py']) {
      const idx = pythonScripts.findIndex((file) => file.path === path);
      expect(idx, path).toBeGreaterThanOrEqual(0);
      expect(SITE_DATA_PATH.test(pythonScripts[idx].text), path).toBe(true);
      expect(repoFlags[idx], path).toBe(false);
    }
    const cases = [
      ["Path('src/data/example.json').open('w')", true],
      ["out = Path('src/data/example.json')\nout.open(mode='w')", true],
      ["out = Path('src/data/example.json')\nout.open('r+')", true],
      ["open('src/data/example.json', 'rb+')", true],
      [[
        'OUT = os.path.join(',
        '    ROOT,',
        "    'src',",
        "    'data',",
        "    'example.json',",
        ')',
        "open(OUT, 'w')",
      ].join('\n'), true],
      [[
        'OUT = (',
        '    Path(ROOT)',
        "    / 'src'",
        "    / 'data'",
        "    / 'example.json'",
        ')',
        'OUT.write_text("{}")',
      ].join('\n'), true],
      [[
        'OUT = Path(ROOT) \\',
        "    / 'src' \\",
        "    / 'data' \\",
        "    / 'example.json'",
        "open(OUT, encoding='utf-8', mode='w')",
      ].join('\n'), true],
      ["open(Path(os.path.join('src', 'data', 'example.json')), 'w')", true],
      ["open(Path('src') / 'data' / 'example.json', 'w')", true],
      ["(Path('src') / 'data' / 'example.json').write_text('{}')", true],
      ["open(Path('src') / 'data' / 'example.json', 'r')", false],
      ["io.open('src/data/example.json', 'w')", true],
      ["codecs.open('src/data/example.json', mode='w')", true],
      ["open(mode='w', file='src/data/example.json')", true],
      ["builtins.open(mode='w', file='src/data/example.json')", true],
      ["import io as file_io\nfile_io.open(mode='w', file='src/data/example.json')", true],
      ["from io import open as io_open\nio_open(mode='w', file='src/data/example.json')", true],
      ["out = Path('src/data/example.json')\nout.open(encoding='utf-8', mode='w')", true],
      ["io.open('src/data/example.json', 'r')", false],
      ["open(mode='r', file='src/data/example.json')", false],
      ["Path('src/data/example.json').open('r')", false],
      ["print(\"Never call open('src/data/example.json', 'w')\")", false],
      [[
        'OUT = os.path.join(',
        '    ROOT,',
        "    'src',",
        "    'data',",
        "    'example.json',",
        ')',
        "open(OUT, 'r')",
      ].join('\n'), false],
    ];
    const results = pythonWritesSiteDataBatch(cases.map(([code]) => code));
    cases.forEach(([code, expected], idx) => {
      expect(results[idx], code).toBe(expected);
    });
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
