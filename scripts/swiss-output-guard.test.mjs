/**
 * Swiss Ephemeris output stays out of the tree.
 *
 * DECISIONS-2026-09-28 §3 (audit finding F-22) removed Swiss's raw output from
 * the current tree, and DECISIONS-2026-09-29 §2 set what that covers: no Swiss
 * Ephemeris source code anywhere; no per-case Swiss value kept as data
 * anywhere, including a value that arithmetic on what remains gives back; no
 * Swiss value in src/ in any form. docs/engine-validation/SWISS-OUTPUT-REMOVAL.md
 * is the written record, and docs/engine-validation/swiss-output-removal/
 * holds what strip.py made: the manifest of every file and field removed or
 * replaced, with the SHA-256 of what left, and value-digests.json, the digests
 * of every distinctive number and timestamp that left.
 *
 * The guard reads the tree by content, not by name. It fails on
 *   - a removed or replaced file's bytes under any name or in any archive;
 *   - a removed value in any data or code file, or anywhere under src/;
 *   - a Swiss provenance marker under src/, beyond the kept policies and the
 *     conformance suite's summary;
 *   - Swiss Ephemeris source code in any data or code file, or a patch in a
 *     swisseph commit receipt;
 * and, as before, on a removed file at its old path or a removed field back in
 * a stripped file. When a Swiss comparison is wanted, regenerate Swiss's
 * values outside the repository and commit statistics only.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { decodeText, lineAt, sha256, textTokens, tokenDigest, walkTree } from './lib/swiss-output-scan.mjs';

const root = process.cwd();
const read = (p) => readFileSync(resolve(root, p), 'utf8');
const RECORD = 'docs/engine-validation/swiss-output-removal/';
const manifest = JSON.parse(read(`${RECORD}manifest.json`));
const digests = JSON.parse(read(`${RECORD}value-digests.json`));
const DECISIONS = {
  '2026-09-28': 'docs/platform/programme/DECISIONS-2026-09-28.md §3',
  '2026-09-29': 'docs/platform/programme/DECISIONS-2026-09-29.md §2',
};
const SCAN_TIMEOUT = 300_000;
const LATER_BASES = {
  'docs/platform/evidence/site-engine-rc14/node22-parity.json': 'a9d3d9e85c9293b1a8b809d072b3a0c3edde1a76',
  'docs/platform/evidence/site-engine-rc14/node24-parity.json': 'a9d3d9e85c9293b1a8b809d072b3a0c3edde1a76',
};

/** Swiss provenance: its Python binding, the library's name, its ephemeris flag, a call on the swe module. */
const PROVENANCE = /pyswisseph|swisseph|swieph|\bswe\.[a-z_]+/giu;
/** Swiss Ephemeris source code: its headers, its internal functions, swetest's usage text, its copyright holder. */
const SOURCE = new RegExp(['swephexp\\.h', 'sweodef\\.h', 'swephlib\\.h', 'swejpl\\.h', 'swedate\\.h', 'swehouse\\.h', 'swecl\\.h',
  'sweph\\.h', '\\bswi_[a-z0-9_]+\\s*\\(', ['Astrodienst', 'AG'].join(' '), 'static char \\*infocmd'].join('|'), 'gu');

/**
 * The files under src/ that may name Swiss. The packs' acceptance policies
 * describe how Swiss was called and hold cases, gates, inputs and digests but
 * no value it returned; the engine tests are still judged by them, and they
 * are pinned here so that any change to them is reviewed.
 */
const KEPT_POLICIES = new Map([
  ['src/lib/engine/fixtures/swiss-eight-cases-policy.json', '9dfc069be7c6854da1f0dff578c0b213e64624e720d21e27c6301b7612fd79a4'],
  ['src/lib/engine/fixtures/swiss-node-polar-policy.json', '7742cb2bc7cd0932a344ddcb708e45dad07b91cb653ea1f55538c2d73fa18e96'],
]);
/**
 * The engine's LICENSING.md, served byte for byte beside its API reference
 * (scripts/check-ai-integrations.mjs holds it to the installed archive's) and
 * bundled verbatim in Chart Studio's third-party notices comment
 * (scripts/build-chart-studio.mjs).
 * From 3.0.0 it names the Swiss Ephemeris's publisher once, in prose, as a
 * precedent for redistributing data refitted from JPL's ephemerides, and says
 * the engine holds no Swiss code, file, table or output. That sentence is not
 * source code; the file is pinned by digest, so any other change is reviewed.
 * The claims ledger lists the file's sentences verbatim, one record per line,
 * and Chart Studio's built panel carriers embed that notice comment verbatim,
 * so both may quote only that exact sentence.
 */
const KEPT_LICENSING = new Map([
  ['public/developers/engine/reference/release/LICENSING.txt', '683edeab04a404d2a82597939ff9ce5bb9c18714d09026d2a0d292e009829ca9'],
]);
const KEPT_LICENSING_PUBLISHER = ['Astrodienst', 'AG'].join(' ');
const KEPT_LICENSING_QUOTE = JSON.stringify(
  `One public precedent is the Swiss Ephemeris of ${KEPT_LICENSING_PUBLISHER}, first released in 1997, whose ephemeris files (the .se1 files its users install) its own page describes as "largely based upon the DExxx ephemerides from NASA's JPL", data "further compressed with sophisticated compression techniques developed by Astrodienst", and which it licenses under the GNU Affero General Public License or its paid Swiss Ephemeris Professional License (https://www.astro.com/swisseph/swephinfo_e.htm, read 2026-11-26).`,
);
const KEPT_LICENSING_RAW_QUOTE = [
  'One public',
  `precedent is the Swiss Ephemeris of ${KEPT_LICENSING_PUBLISHER}, first released in 1997,`,
  'whose ephemeris files (the `.se1` files its users install) its own page',
  'describes as "largely based upon the DExxx ephemerides from NASA\'s JPL",',
  'data "further compressed with sophisticated compression techniques developed',
  'by Astrodienst", and which it licenses under the GNU Affero General Public',
  'License or its paid Swiss Ephemeris Professional License',
  '(https://www.astro.com/swisseph/swephinfo_e.htm, read 2026-11-26).',
].join('\n');
const KEPT_LICENSING_STUDIO_DQ = JSON.stringify(KEPT_LICENSING_RAW_QUOTE).slice(1, -1);
const KEPT_LICENSING_STUDIO_SQ = KEPT_LICENSING_RAW_QUOTE
  .replace(/\\/gu, '\\\\')
  .replace(/'/gu, "\\'")
  .replace(/\n/gu, '\\n');
const STUDIO_BUNDLE_FILES = new Set([
  'integrations/generated/chart-studio.mjs',
  'api/_ai/runtime.mjs',
  'integrations/generated/sky-watch.mjs',
  'plugins/zodiacs-developer/mcp/server.mjs',
]);
const isStudioBundle = (where) => STUDIO_BUNDLE_FILES.has(where)
  || /^integrations\/packages\/zodiacs-developer-[^/]+\.zip!mcp\/server\.mjs$/u.test(where);
const quotesKeptLicensing = (where, line, match, matchColumn) => {
  if (match[0] !== KEPT_LICENSING_PUBLISHER) return false;
  if (where === 'docs/claims/ledger.json') {
    return [...KEPT_LICENSING.keys()].some((path) => {
      const prefix = `${JSON.stringify({ path }).slice(0, -1)},"text":`;
      const start = line.indexOf(prefix);
      if (start < 0 || !line.slice(start + prefix.length).startsWith(`${KEPT_LICENSING_QUOTE},`)) return false;
      const textStart = start + prefix.length;
      const textEnd = textStart + KEPT_LICENSING_QUOTE.length;
      return matchColumn >= textStart && matchColumn + match[0].length <= textEnd;
    });
  }
  if (!isStudioBundle(where)) return false;
  const dq = line.startsWith('export const STUDIO_HTML = "');
  const sq = line.startsWith("var STUDIO_HTML = '");
  if (!dq && !sq) return false;
  const encoded = dq ? KEPT_LICENSING_STUDIO_DQ : KEPT_LICENSING_STUDIO_SQ;
  const commentStart = line.indexOf('<!-- Bundled third-party notices\\n');
  if (commentStart < 0) return false;
  const commentEnd = line.indexOf('\\n-->', commentStart);
  if (commentEnd < 0 || matchColumn < commentStart || matchColumn + match[0].length > commentEnd) return false;
  const quoteStart = line.indexOf(encoded, commentStart);
  return quoteStart >= commentStart
    && quoteStart + encoded.length <= commentEnd
    && matchColumn >= quoteStart
    && matchColumn + match[0].length <= quoteStart + encoded.length;
};
/** The conformance suite's summary names the pyswisseph run it measured; that run may carry statistics only. */
const CONFORMANCE = 'src/data/conformance/summary.json';
/**
 * The developer guides compare the Swiss Ephemeris bindings by name (S4), so
 * there the packages' names alone may stand: no other marker (an ephemeris
 * flag, a call on the swe module), and, as in every data file, no value and no
 * source code.
 */
const NAMED_PACKAGES = new Map([['src/data/developer-guides.json', new Set(['swisseph', 'pyswisseph'])]]);
function namedPackageProblems(path, text) {
  const names = NAMED_PACKAGES.get(path);
  return [...text.matchAll(PROVENANCE)].filter((match) => !names?.has(match[0])).map((match) => `${path}:${lineAt(text, match.index)}`);
}

function conformanceProblems(source) {
  const summary = JSON.parse(source);
  const swiss = summary.runs.filter((run) => run.adapter?.engine === 'Swiss Ephemeris');
  const problems = swiss.filter((run) => run.values !== 'none').map((run) => `${CONFORMANCE}: the ${run.adapter.name} run carries values`);
  const rest = JSON.stringify({ ...summary, runs: summary.runs.filter((run) => !swiss.includes(run)) });
  for (const match of rest.matchAll(PROVENANCE)) problems.push(`${CONFORMANCE}: "${match[0]}" outside the Swiss run`);
  return problems;
}

/**
 * Every value at a manifest path. `.a.b` descends, `[]` takes every element
 * of an array, `x|y` is either key and `<name>` is any key.
 */
function valuesAt(value, path) {
  let nodes = [value];
  for (const segment of path.slice(1).split('.')) {
    const each = segment.endsWith('[]');
    const name = each ? segment.slice(0, -2) : segment;
    const next = [];
    for (const node of nodes) {
      if (node === null || typeof node !== 'object' || Array.isArray(node)) continue;
      const keys = /^<[^>]+>$/u.test(name) ? Object.keys(node) : name.split('|');
      for (const key of keys) {
        if (!Object.hasOwn(node, key)) continue;
        if (!each) next.push(node[key]);
        else if (Array.isArray(node[key])) next.push(...node[key]);
      }
    }
    nodes = next;
  }
  return nodes;
}

/** Any key named `patch`, however deep. */
const hasPatch = (value) => value !== null && typeof value === 'object'
  && (Object.hasOwn(value, 'patch') || Object.values(value).some(hasPatch));

/** One pass over the tree, shared by the content checks below. */
let found;
let scanning;
const scan = () => (scanning ??= collect());

async function collect() {
  const forbidden = new Map([
    ...manifest.removedFiles.map((entry) => [entry.sha256, `the removed ${entry.path}`]),
    ...manifest.replacedFiles.map((entry) => [entry.before.sha256, `${entry.path} as it gave Swiss's values back`]),
  ]);
  const sizes = new Set([...manifest.removedFiles.map((e) => e.bytes), ...manifest.replacedFiles.map((e) => e.before.bytes)]);
  const gone = new Set(digests.gone);
  found = { files: 0, bytes: [], values: [], provenance: [], source: [], patches: [] };
  found.files = await walkTree(root, (entry) => {
    if (entry.path.startsWith(RECORD)) return;
    const where = entry.member ? `${entry.path}!${entry.member}` : entry.path;
    if (sizes.has(entry.bytes.length)) {
      const what = forbidden.get(sha256(entry.bytes));
      if (what) found.bytes.push(`${where} is ${what}`);
    }
    if (!entry.scanned) return;
    const text = decodeText(entry.bytes);
    for (const { token, text: written, index } of textTokens(text)) {
      if (gone.has(tokenDigest(token))) found.values.push(`${where}:${lineAt(text, index)}   [${written}]`);
    }
    const keptLicensing = !entry.member && KEPT_LICENSING.get(entry.path) === sha256(entry.bytes);
    for (const match of keptLicensing ? [] : text.matchAll(SOURCE)) {
      const lineStart = text.lastIndexOf('\n', match.index) + 1;
      const line = text.slice(lineStart, (text.indexOf('\n', match.index) + 1 || text.length + 1) - 1);
      if (!quotesKeptLicensing(where, line, match, match.index - lineStart)) found.source.push(`${where}:${lineAt(text, match.index)}`);
    }
    if (entry.name.endsWith('.json') && text.includes('aloistr/swisseph')) {
      try {
        if (hasPatch(JSON.parse(text))) found.patches.push(where);
      } catch {
        found.patches.push(`${where} (not JSON; a commit receipt must be)`);
      }
    }
    if (entry.member === null && entry.path.startsWith('src/') && text.search(PROVENANCE) >= 0) {
      if (KEPT_POLICIES.has(entry.path)) {
        if (sha256(entry.bytes) !== KEPT_POLICIES.get(entry.path)) found.provenance.push(`${entry.path} changed: review it and its pin here`);
      } else if (entry.path === CONFORMANCE) {
        found.provenance.push(...conformanceProblems(text));
      } else {
        found.provenance.push(...namedPackageProblems(entry.path, text));
      }
    }
  });
  return found;
}

const REGENERATE = 'regenerate Swiss output outside the repository and commit statistics only; see docs/engine-validation/SWISS-OUTPUT-REMOVAL.md';

describe('Swiss Ephemeris output stays out of the tree', () => {
  it('is recorded against both decisions, with a regeneration command for everything removed', () => {
    expect(manifest.base).toMatch(/^[0-9a-f]{40}$/u);
    expect(manifest.rounds).toEqual(Object.entries(DECISIONS).map(([on, under]) => ({ on, under })));
    for (const under of Object.values(DECISIONS)) expect(manifest.what).toContain(under);
    expect(manifest.removedFiles).toHaveLength(10);
    // 131 through the second round, and the two rc.14 parity reports #600 added
    // after it began (SWISS-OUTPUT-REMOVAL.md, "Added by #600").
    expect(manifest.strippedFiles).toHaveLength(133);
    expect(manifest.replacedFiles).toHaveLength(21);
    for (const entry of [...manifest.removedFiles, ...manifest.strippedFiles, ...manifest.replacedFiles]) {
      expect(entry.regenerate, entry.path).toMatch(/\S/u);
    }
    for (const entry of manifest.removedFiles) {
      expect(entry.sha256, entry.path).toMatch(/^[0-9a-f]{64}$/u);
      expect(entry.lastCommitWithTheFile, entry.path).toBe(manifest.base);
    }
    expect(manifest.valueDigests.gone).toBe(digests.gone.length);
    expect(manifest.valueDigests.kept).toBe(digests.kept.length);
    expect(manifest.valueDigests.sha256).toBe(sha256(readFileSync(resolve(root, manifest.valueDigests.path))));
  });

  it('is checked in CI: strip.py --check on the full history, and the offline reference rebuild', () => {
    const workflow = read('.github/workflows/site-check.yml');
    const start = workflow.indexOf('\n  swiss-output-removal:\n');
    expect(start, 'the swiss-output-removal job in site-check.yml').toBeGreaterThan(0);
    const rest = workflow.slice(start + 1);
    const next = rest.search(/\n {2}[a-z0-9-]+:\n/u);
    const job = next < 0 ? rest : rest.slice(0, next);
    expect(job).toContain('fetch-depth: 0');
    expect(job).toContain('python docs/engine-validation/swiss-output-removal/strip.py --check');
    expect(job).toContain('python docs/engine-validation/independent-references/tools/build.py');
    expect(job).toContain('git diff --exit-code -- src/lib/engine/fixtures/');
    expect(job).toContain('--require-hashes');
  });

  it('keeps every removed file out of the tree', () => {
    const back = manifest.removedFiles.map((entry) => entry.path).filter((path) => existsSync(resolve(root, path)));
    expect(back, REGENERATE).toEqual([]);
  });

  it('keeps the removed fields out of every stripped file, which says what left it', () => {
    for (const entry of manifest.strippedFiles) {
      const value = JSON.parse(read(entry.path));
      for (const removed of entry.removed) {
        expect(valuesAt(value, removed.path), `${entry.path} ${removed.path}`).toEqual([]);
        if (removed.on) expect(removed.under, `${entry.path} ${removed.path}`).toBe(DECISIONS[removed.on]);
      }
      const marker = value.swissOutputRemoved;
      expect(marker, `${entry.path} says what left it`).toBeTruthy();
      expect(DECISIONS[marker.on], entry.path).toBe(marker.under);
      expect(marker.removed, entry.path).toEqual(entry.removed);
      // Every stripped file comes from the removal's base commit, except the two
      // rc.14 parity reports #600 added after it began, read from the commit that
      // added them (SWISS-OUTPUT-REMOVAL.md, "Added by #600").
      const base = LATER_BASES[entry.path] ?? manifest.base;
      expect(marker.lastCommitWithTheValues, entry.path).toBe(base);
    }
  });

  it('keeps each replaced file as its independent rebuild left it', () => {
    for (const entry of manifest.replacedFiles) {
      expect(entry.under, entry.path).toBe(DECISIONS[entry.on]);
      expect(entry.after.sha256, entry.path).not.toBe(entry.before.sha256);
      expect(sha256(readFileSync(resolve(root, entry.path))), `${entry.path}: rebuild it as its manifest entry says`).toBe(entry.after.sha256);
    }
  });

  it('reads a token as strip.py does', () => {
    // strip.py wrote these digests from the same texts; a difference means the
    // two readers disagree and the value scan below would miss.
    for (const { text, digests: expected } of digests.calibration) {
      expect([...new Set([...textTokens(text)].map(({ token }) => tokenDigest(token)))].sort(), text).toEqual(expected);
    }
  });

  it("finds no removed or replaced file's bytes under any name, archive members included", { timeout: SCAN_TIMEOUT }, async () => {
    const { files, bytes } = await scan();
    expect(files).toBeGreaterThan(1000);
    expect(bytes, REGENERATE).toEqual([]);
  });

  it('finds no removed value in any data or code file, or anywhere under src/', { timeout: SCAN_TIMEOUT }, async () => {
    // A match is a distinctive number or timestamp that left the tree. If it
    // is an input or a statistic rather than a Swiss value, the removal record
    // says how it is listed as kept.
    expect((await scan()).values, REGENERATE).toEqual([]);
  });

  it('finds no Swiss provenance under src/ beyond the kept policies and the conformance summary', { timeout: SCAN_TIMEOUT }, async () => {
    expect((await scan()).provenance, REGENERATE).toEqual([]);
  });

  it('lets the developer guides name the bindings and nothing else of Swiss', () => {
    const guides = 'src/data/developer-guides.json';
    expect(namedPackageProblems(guides, 'sweph binds it; swisseph and pyswisseph are packages.')).toEqual([]);
    expect(namedPackageProblems(guides, 'Swisseph\nswe.calc_ut(jd)\nSEFLG_SWIEPH'))
      .toEqual([`${guides}:1: Swisseph`, `${guides}:2: swe.calc_ut(jd)`, `${guides}:3: SEFLG_SWIEPH`]);
    expect(namedPackageProblems('src/data/other.json', 'swisseph')).toEqual(['src/data/other.json:1: swisseph']);
  });

  it('lets Chart Studio bundles quote only the kept LICENSING.md precedent inside their notices comment', () => {
    const dqLine = `export const STUDIO_HTML = "<!-- Bundled third-party notices\\n${KEPT_LICENSING_STUDIO_DQ}\\n-->";`;
    const dqIdx = dqLine.indexOf(KEPT_LICENSING_PUBLISHER);
    expect(quotesKeptLicensing('integrations/generated/chart-studio.mjs', dqLine, [KEPT_LICENSING_PUBLISHER], dqIdx)).toBe(true);
    const sqLine = `var STUDIO_HTML = '<!-- Bundled third-party notices\\n${KEPT_LICENSING_STUDIO_SQ}\\n-->';`;
    const sqIdx = sqLine.indexOf(KEPT_LICENSING_PUBLISHER);
    expect(quotesKeptLicensing('api/_ai/runtime.mjs', sqLine, [KEPT_LICENSING_PUBLISHER], sqIdx)).toBe(true);
    expect(quotesKeptLicensing('integrations/packages/zodiacs-developer-0.3.62.zip!mcp/server.mjs', sqLine, [KEPT_LICENSING_PUBLISHER], sqIdx)).toBe(true);
    expect(quotesKeptLicensing('src/other.mjs', sqLine, [KEPT_LICENSING_PUBLISHER], sqIdx)).toBe(false);
    const outsideComment = `var STUDIO_HTML = '<!-- Bundled third-party notices\\n-->${KEPT_LICENSING_STUDIO_SQ}';`;
    expect(quotesKeptLicensing('api/_ai/runtime.mjs', outsideComment, [KEPT_LICENSING_PUBLISHER], outsideComment.indexOf(KEPT_LICENSING_PUBLISHER))).toBe(false);
    const altered = sqLine.replace('1997', '1998');
    expect(quotesKeptLicensing('api/_ai/runtime.mjs', altered, [KEPT_LICENSING_PUBLISHER], altered.indexOf(KEPT_LICENSING_PUBLISHER))).toBe(false);
  });

  it('finds no Swiss Ephemeris source code in the tree, and no patch in a swisseph commit receipt', { timeout: SCAN_TIMEOUT }, async () => {
    const { source, patches } = await scan();
    expect(source, 'Swiss Ephemeris is AGPL or commercially licensed, and this repository is all rights reserved').toEqual([]);
    expect(patches, 'a commit receipt keeps the commit, not its diff').toEqual([]);
  });

  it('leaves no Swiss reference fixture in the engine tests, only the policies it was judged by', () => {
    // The policies hold gates, inputs and digests, and no value Swiss returned.
    const named = [];
    const walk = (dir) => {
      for (const entry of readdirSafe(dir)) {
        const path = `${dir}/${entry.name}`;
        if (entry.isDirectory()) walk(path);
        else if (/swiss/iu.test(entry.name)) named.push(path);
      }
    };
    walk('src');
    expect(named.sort()).toEqual([
      'src/lib/engine/fixtures/swiss-eight-cases-policy.json',
      'src/lib/engine/fixtures/swiss-lunar-fixed-target-applicability.json',
      'src/lib/engine/fixtures/swiss-node-polar-policy.json',
    ]);
  });
});

function readdirSafe(dir) {
  try {
    return readdirSync(resolve(root, dir), { withFileTypes: true });
  } catch {
    return [];
  }
}
