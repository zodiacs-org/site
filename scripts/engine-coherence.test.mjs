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

// A path under src/data/ in Python: 'src/data/...', os.path.join / pathlib's
// 'src', 'data', 'src' / 'data', Path('src') / 'data', or Path('src').joinpath('data').
const SITE_DATA_PATH = /['"]src\/data(?:\/|['"])|['"]src['"]\s*(?:,|\)?\s*\/|\)\s*\.joinpath\()\s*(?:[A-Za-z_][\w.]*\(\s*)?['"]data['"]/u;

/** Split Python source into single-line logical statements, stripping comments and triple-quoted blocks. */
function pythonLogicalStatements(text) {
  const statements = [];
  let current = '';
  let depth = 0;
  let i = 0;
  const n = text.length;
  while (i < n) {
    const ch = text[i];
    const tri = text.slice(i, i + 3);
    if (tri === '"""' || tri === "'''") {
      i += 3;
      while (i < n && text.slice(i, i + 3) !== tri) {
        if (text[i] === '\\') i += 2;
        else i += 1;
      }
      i += 3;
      current += '""';
      continue;
    }
    if (ch === '"' || ch === "'") {
      const quote = ch;
      current += ch;
      i += 1;
      while (i < n && text[i] !== quote) {
        if (text[i] === '\\' && i + 1 < n) {
          current += text[i] + text[i + 1];
          i += 2;
        } else {
          current += text[i];
          i += 1;
        }
      }
      if (i < n) {
        current += text[i];
        i += 1;
      }
      continue;
    }
    if (ch === '#') {
      while (i < n && text[i] !== '\n') i += 1;
      continue;
    }
    if (ch === '\\' && (text[i + 1] === '\n' || (text[i + 1] === '\r' && text[i + 2] === '\n'))) {
      i += text[i + 1] === '\r' ? 3 : 2;
      current += ' ';
      continue;
    }
    if (ch === '(' || ch === '[' || ch === '{') {
      depth += 1;
      current += ch;
      i += 1;
      continue;
    }
    if (ch === ')' || ch === ']' || ch === '}') {
      depth = Math.max(0, depth - 1);
      current += ch;
      i += 1;
      continue;
    }
    if (ch === '\r') {
      i += 1;
      continue;
    }
    if (ch === '\n' || (ch === ';' && depth === 0)) {
      if (depth > 0) {
        current += ' ';
      } else {
        const trimmed = current.trim();
        if (trimmed) statements.push(trimmed);
        current = '';
      }
      i += 1;
      continue;
    }
    current += ch;
    i += 1;
  }
  const trimmed = current.trim();
  if (trimmed) statements.push(trimmed);
  return statements;
}

/** Return the inner text of a balanced (...) group starting at openIdx, or null. */
function pythonParenInner(stmt, openIdx) {
  let depth = 0;
  for (let i = openIdx; i < stmt.length; i += 1) {
    const ch = stmt[i];
    if (ch === '"' || ch === "'") {
      const quote = ch;
      i += 1;
      while (i < stmt.length && stmt[i] !== quote) {
        if (stmt[i] === '\\') i += 2;
        else i += 1;
      }
      continue;
    }
    if (ch === '(') depth += 1;
    else if (ch === ')') {
      depth -= 1;
      if (depth === 0) return stmt.slice(openIdx + 1, i);
    }
  }
  return null;
}

/** Split a Python argument list on top-level commas. */
function pythonSplitArgs(inner) {
  const args = [];
  let start = 0;
  let depth = 0;
  for (let i = 0; i < inner.length; i += 1) {
    const ch = inner[i];
    if (ch === '"' || ch === "'") {
      const quote = ch;
      i += 1;
      while (i < inner.length && inner[i] !== quote) {
        if (inner[i] === '\\') i += 2;
        else i += 1;
      }
      continue;
    }
    if (ch === '(' || ch === '[' || ch === '{') depth += 1;
    else if (ch === ')' || ch === ']' || ch === '}') depth = Math.max(0, depth - 1);
    else if (ch === ',' && depth === 0) {
      args.push(inner.slice(start, i).trim());
      start = i + 1;
    }
  }
  const tail = inner.slice(start).trim();
  if (tail) args.push(tail);
  return args;
}

/** Walk backwards from the dot in `<receiver>.method(` to capture the receiver expression. */
function pythonReceiverBeforeDot(stmt, dotIdx) {
  let i = dotIdx - 1;
  while (i >= 0 && /\s/u.test(stmt[i])) i -= 1;
  const end = i + 1;
  let depth = 0;
  while (i >= 0) {
    const ch = stmt[i];
    if (ch === ')' || ch === ']' || ch === '}') {
      depth += 1;
      i -= 1;
      continue;
    }
    if (ch === '(' || ch === '[' || ch === '{') {
      if (depth === 0) break;
      depth -= 1;
      i -= 1;
      continue;
    }
    if (depth === 0 && !/[\w.]/u.test(ch)) break;
    i -= 1;
  }
  return stmt.slice(i + 1, end).trim();
}

const PYTHON_WRITE_MODE_VALUE = /^['"][^'"]*[wax+][^'"]*['"]$/u;
const PYTHON_OPEN_MODULES = new Set(['io', 'codecs', 'builtins']);

/** Parse positional and named arguments of a Python call into { positional, keyword }. */
function pythonCallArgs(args) {
  const positional = [];
  const keyword = new Map();
  for (const arg of args) {
    const kw = /^([A-Za-z_]\w*)\s*=(?!=)\s*(.+)$/u.exec(arg);
    if (kw) keyword.set(kw[1], kw[2].trim());
    else positional.push(arg);
  }
  return { positional, keyword };
}

/** Whether a Python script writes a file under src/data/ (see the header). */
function pythonWritesSiteData(text) {
  const statements = pythonLogicalStatements(text);
  const assignments = [];
  const openModules = new Set(PYTHON_OPEN_MODULES);
  const openFunctions = new Set(['open']);
  for (const stmt of statements) {
    const match = /^([A-Za-z_]\w*)(?:\s*:\s*[^=]+)?\s*=(?!=)\s*(.+)$/u.exec(stmt);
    if (match) assignments.push([match[1], match[2]]);
    for (const imp of stmt.matchAll(/\bimport\s+(io|codecs|builtins)\s+as\s+([A-Za-z_]\w*)/gu)) {
      openModules.add(imp[2]);
    }
    for (const fromImp of stmt.matchAll(/\bfrom\s+(?:io|codecs|builtins)\s+import\s+open\s+as\s+([A-Za-z_]\w*)/gu)) {
      openFunctions.add(fromImp[1]);
    }
  }
  const names = new Set();
  const refersToSiteData = (expression) => SITE_DATA_PATH.test(expression)
    || [...names].some((name) => new RegExp(`\\b${name}\\b`, 'u').test(expression));
  let grew = true;
  while (grew) {
    grew = false;
    for (const [name, value] of assignments) {
      if (!names.has(name) && refersToSiteData(value)) {
        names.add(name);
        grew = true;
      }
    }
  }
  const openNamePattern = new RegExp(`\\b(?:${[...openFunctions].join('|')})\\s*\\(`, 'gu');
  const targets = [];
  for (const stmt of statements) {
    for (const match of stmt.matchAll(openNamePattern)) {
      const openIdx = match.index + match[0].length - 1;
      const inner = pythonParenInner(stmt, openIdx);
      if (inner === null) continue;
      const { positional, keyword } = pythonCallArgs(pythonSplitArgs(inner));
      let prev = match.index - 1;
      while (prev >= 0 && /\s/u.test(stmt[prev])) prev -= 1;
      const isDotted = prev >= 0 && stmt[prev] === '.';
      const receiver = isDotted ? pythonReceiverBeforeDot(stmt, prev) : null;
      if (isDotted && !openModules.has(receiver)) {
        const modeArg = keyword.get('mode') ?? positional[0];
        if (modeArg && PYTHON_WRITE_MODE_VALUE.test(modeArg)) targets.push(receiver);
      } else {
        const fileArg = keyword.get('file') ?? keyword.get('filename') ?? positional[0];
        const modeArg = keyword.get('mode') ?? positional[1];
        if (fileArg && modeArg && PYTHON_WRITE_MODE_VALUE.test(modeArg)) targets.push(fileArg);
      }
    }
    for (const match of stmt.matchAll(/\.\s*write_(?:text|bytes)\s*\(/gu)) {
      targets.push(pythonReceiverBeforeDot(stmt, match.index));
    }
  }
  return targets.some(refersToSiteData);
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
    const writers = pythonScripts.filter(({ text }) => pythonWritesSiteData(text)).map(({ path }) => path);
    const listed = ledger.bypasses.map(({ path }) => path).filter((path) => PYTHON.test(path)).sort();
    expect(writers, 'add a row to docs/engine/coherence-ledger.json, or remove the stale one').toEqual(listed);
    expect(writers).toContain('scripts/build-nasa-event-instants.py');
    // Reading src/data/ is not writing it: the accuracy audit reports to docs/,
    // and the DE421 check writes its fixture under scripts/fixtures/.
    for (const path of ['scripts/accuracy-audit/audit_data.py', 'scripts/moon-distances-de421.py']) {
      const script = pythonScripts.find((file) => file.path === path);
      expect(script, path).toBeDefined();
      expect(SITE_DATA_PATH.test(script.text), path).toBe(true);
      expect(pythonWritesSiteData(script.text), path).toBe(false);
    }
    expect(pythonWritesSiteData("Path('src/data/example.json').open('w')")).toBe(true);
    expect(pythonWritesSiteData("out = Path('src/data/example.json')\nout.open(mode='w')")).toBe(true);
    expect(pythonWritesSiteData("out = Path('src/data/example.json')\nout.open('r+')")).toBe(true);
    expect(pythonWritesSiteData("open('src/data/example.json', 'rb+')")).toBe(true);
    expect(pythonWritesSiteData([
      'OUT = os.path.join(',
      '    ROOT,',
      "    'src',",
      "    'data',",
      "    'example.json',",
      ')',
      "open(OUT, 'w')",
    ].join('\n'))).toBe(true);
    expect(pythonWritesSiteData([
      'OUT = (',
      '    Path(ROOT)',
      "    / 'src'",
      "    / 'data'",
      "    / 'example.json'",
      ')',
      'OUT.write_text("{}")',
    ].join('\n'))).toBe(true);
    expect(pythonWritesSiteData([
      'OUT = Path(ROOT) \\',
      "    / 'src' \\",
      "    / 'data' \\",
      "    / 'example.json'",
      "open(OUT, encoding='utf-8', mode='w')",
    ].join('\n'))).toBe(true);
    expect(pythonWritesSiteData("open(Path(os.path.join('src', 'data', 'example.json')), 'w')")).toBe(true);
    expect(pythonWritesSiteData("open(Path('src') / 'data' / 'example.json', 'w')")).toBe(true);
    expect(pythonWritesSiteData("(Path('src') / 'data' / 'example.json').write_text('{}')")).toBe(true);
    expect(pythonWritesSiteData("open(Path('src') / 'data' / 'example.json', 'r')")).toBe(false);
    expect(pythonWritesSiteData("io.open('src/data/example.json', 'w')")).toBe(true);
    expect(pythonWritesSiteData("codecs.open('src/data/example.json', mode='w')")).toBe(true);
    expect(pythonWritesSiteData("open(mode='w', file='src/data/example.json')")).toBe(true);
    expect(pythonWritesSiteData("builtins.open(mode='w', file='src/data/example.json')")).toBe(true);
    expect(pythonWritesSiteData("import io as file_io\nfile_io.open(mode='w', file='src/data/example.json')")).toBe(true);
    expect(pythonWritesSiteData("from io import open as io_open\nio_open(mode='w', file='src/data/example.json')")).toBe(true);
    expect(pythonWritesSiteData("out = Path('src/data/example.json')\nout.open(encoding='utf-8', mode='w')")).toBe(true);
    expect(pythonWritesSiteData("io.open('src/data/example.json', 'r')")).toBe(false);
    expect(pythonWritesSiteData("open(mode='r', file='src/data/example.json')")).toBe(false);
    expect(pythonWritesSiteData("Path('src/data/example.json').open('r')")).toBe(false);
    expect(pythonWritesSiteData([
      'OUT = os.path.join(',
      '    ROOT,',
      "    'src',",
      "    'data',",
      "    'example.json',",
      ')',
      "open(OUT, 'r')",
    ].join('\n'))).toBe(false);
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
