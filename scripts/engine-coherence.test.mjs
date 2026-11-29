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
 * Python scripts are tokenized in pure JavaScript (no python3 dependency) so
 * comments and string literals are never parsed as calls, and a script counts
 * when it hands a path under src/data/ (written out, or through a name bound
 * to one) to open() (including io.open / codecs.open / builtins.open and
 * keyword file/mode args) or Path.open() for writing, or to write_text() or
 * write_bytes(); one that only reads src/data/, as the accuracy audit does,
 * does not.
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
  .sort()
  .map((path) => ({ path, text: read(path) }));

// Quick sanity regex only for asserting that read-only scripts actually mention src/data/.
const SITE_DATA_PATH = /['"]src\/data(?:\/|['"])|['"]src['"]\s*(?:,|\)?\s*\/|\)\s*\.joinpath\()\s*(?:[A-Za-z_][\w.]*\(\s*)?['"]data['"]/u;
const PYTHON_SITE_DATA_STRING = /(?:^|\/)src\/data(?:\/|$)/u;
const PYTHON_WRITE_MODE = /[wax+]/u;
const PYTHON_OPEN_MODULES = new Set(['io', 'codecs', 'builtins']);
const PYTHON_PATH_JOIN_IDENTS = new Set([
  'Path', 'PurePath', 'PurePosixPath', 'PosixPath', 'WindowsPath', 'pathlib', 'joinpath',
]);
const PYTHON_STRING_PREFIX = /^[rRbBuUfF]{1,2}$/u;

const PYTHON_SUITE_HEADERS = new Set([
  'def', 'class', 'if', 'elif', 'else', 'for', 'while', 'with', 'try', 'except', 'finally', 'match', 'case',
]);

function splitPythonHeaderInline(tokens) {
  const isHeader = (tokens[0]?.kind === 'ident' && PYTHON_SUITE_HEADERS.has(tokens[0].value))
    || (tokens[0]?.kind === 'ident' && tokens[0].value === 'async'
      && tokens[1]?.kind === 'ident' && (tokens[1].value === 'def' || tokens[1].value === 'for' || tokens[1].value === 'with'));
  if (!isHeader) return null;
  let depth = 0;
  let lambdas = 0;
  for (let i = 0; i < tokens.length; i += 1) {
    const t = tokens[i];
    if (t.kind === 'punct' && (t.value === '(' || t.value === '[' || t.value === '{')) depth += 1;
    else if (t.kind === 'punct' && (t.value === ')' || t.value === ']' || t.value === '}')) depth = Math.max(0, depth - 1);
    else if (t.kind === 'ident' && t.value === 'lambda' && depth === 0) lambdas += 1;
    else if (t.kind === 'punct' && t.value === ':' && depth === 0) {
      if (lambdas > 0) {
        lambdas -= 1;
        continue;
      }
      if (i + 1 < tokens.length) return [tokens.slice(0, i + 1), tokens.slice(i + 1)];
      return null;
    }
  }
  return null;
}

/**
 * Tokenize Python source into logical statement token lists in pure JavaScript.
 * Comments are discarded, string literals (including raw, f-string and
 * triple-quoted strings) become atomic tokens so call syntax inside strings is
 * never seen as executable code, backslash / bracket continuations join into a
 * single logical statement, and inline suite bodies after `:` are normalized
 * into indented statements.
 */
function tokenizePythonStatements(text) {
  const statements = [];
  let current = [];
  let currentIndent = 0;
  let lineIndent = 0;
  let atLineStart = true;
  let inInlineSuite = false;
  let depth = 0;
  let i = 0;
  const n = text.length;
  const flush = () => {
    if (current.length === 0) return;
    const indent = inInlineSuite ? lineIndent + 1 : currentIndent;
    const split = splitPythonHeaderInline(current);
    if (split) {
      statements.push({ indent, tokens: split[0] });
      statements.push({ indent: indent + 1, tokens: split[1] });
      inInlineSuite = true;
    } else {
      statements.push({ indent, tokens: current });
    }
    current = [];
  };
  const pushToken = (token) => {
    if (current.length === 0) currentIndent = lineIndent;
    atLineStart = false;
    current.push(token);
  };
  while (i < n) {
    const ch = text[i];
    if (ch === ' ' || ch === '\t' || ch === '\r' || ch === '\f') {
      if (atLineStart && depth === 0) {
        if (ch === ' ') lineIndent += 1;
        else if (ch === '\t') lineIndent += 4;
      }
      i += 1;
      continue;
    }
    if (ch === '#') {
      while (i < n && text[i] !== '\n') i += 1;
      continue;
    }
    if (ch === '\\' && (text[i + 1] === '\n' || (text[i + 1] === '\r' && text[i + 2] === '\n'))) {
      i += text[i + 1] === '\r' ? 3 : 2;
      continue;
    }
    if (ch === '\n' || (ch === ';' && depth === 0)) {
      if (depth === 0) {
        flush();
        if (ch === '\n') {
          lineIndent = 0;
          atLineStart = true;
          inInlineSuite = false;
        }
      }
      i += 1;
      continue;
    }
    // Check string literal (optionally prefixed with r/f/b/u/rf/fr/rb/br).
    let prefixLen = 0;
    if (/[A-Za-z]/u.test(ch)) {
      if ((text[i + 1] === '"' || text[i + 1] === "'") && PYTHON_STRING_PREFIX.test(ch)) {
        prefixLen = 1;
      } else if (i + 2 < n && (text[i + 2] === '"' || text[i + 2] === "'") && PYTHON_STRING_PREFIX.test(text.slice(i, i + 2))) {
        prefixLen = 2;
      }
    }
    if (ch === '"' || ch === "'" || prefixLen > 0) {
      const prefix = text.slice(i, i + prefixLen).toLowerCase();
      i += prefixLen;
      const quote = text[i];
      const triple = text.slice(i, i + 3) === quote.repeat(3);
      const delim = triple ? quote.repeat(3) : quote;
      i += delim.length;
      let body = '';
      while (i < n && text.slice(i, i + delim.length) !== delim) {
        if (text[i] === '\\' && i + 1 < n) {
          body += text[i] + text[i + 1];
          i += 2;
        } else {
          body += text[i];
          i += 1;
        }
      }
      i += delim.length;
      pushToken({ kind: prefix.includes('f') ? 'fstring' : 'string', value: body });
      continue;
    }
    if (/[A-Za-z_]/u.test(ch)) {
      let j = i + 1;
      while (j < n && /\w/u.test(text[j])) j += 1;
      pushToken({ kind: 'ident', value: text.slice(i, j) });
      i = j;
      continue;
    }
    const two = text.slice(i, i + 2);
    if (two === '==' || two === '!=' || two === '<=' || two === '>=' || two === ':=' || two === '//' || two === '**') {
      pushToken({ kind: 'punct', value: two });
      i += 2;
      continue;
    }
    if (ch === '(' || ch === '[' || ch === '{') depth += 1;
    else if (ch === ')' || ch === ']' || ch === '}') depth = Math.max(0, depth - 1);
    if ('=()[]{},./:'.includes(ch)) {
      pushToken({ kind: 'punct', value: ch });
    } else {
      pushToken({ kind: 'other', value: ch });
    }
    i += 1;
  }
  flush();
  return statements;
}

/** Return the token slice inside a balanced (...) starting at openIdx, or null. */
function pythonTokenParenInner(tokens, openIdx) {
  let depth = 0;
  for (let i = openIdx; i < tokens.length; i += 1) {
    const t = tokens[i];
    if (t.kind === 'punct' && t.value === '(') depth += 1;
    else if (t.kind === 'punct' && t.value === ')') {
      depth -= 1;
      if (depth === 0) return tokens.slice(openIdx + 1, i);
    }
  }
  return null;
}

/** Split a token list on top-level commas into positional and keyword argument token arrays. */
function pythonTokenCallArgs(inner) {
  const groups = [];
  let start = 0;
  let depth = 0;
  for (let i = 0; i < inner.length; i += 1) {
    const t = inner[i];
    if (t.kind === 'punct' && (t.value === '(' || t.value === '[' || t.value === '{')) depth += 1;
    else if (t.kind === 'punct' && (t.value === ')' || t.value === ']' || t.value === '}')) depth = Math.max(0, depth - 1);
    else if (t.kind === 'punct' && t.value === ',' && depth === 0) {
      if (i > start) groups.push(inner.slice(start, i));
      start = i + 1;
    }
  }
  if (inner.length > start) groups.push(inner.slice(start));
  const positional = [];
  const keyword = new Map();
  for (const group of groups) {
    if (group.length >= 3 && group[0].kind === 'ident' && group[1].kind === 'punct' && group[1].value === '=') {
      keyword.set(group[0].value, group.slice(2));
    } else {
      positional.push(group);
    }
  }
  return { positional, keyword };
}

const PYTHON_KEYWORDS = new Set([
  'False', 'None', 'True', 'and', 'as', 'assert', 'async', 'await', 'break', 'class',
  'continue', 'def', 'del', 'elif', 'else', 'except', 'finally', 'for', 'from', 'global',
  'if', 'import', 'in', 'is', 'lambda', 'nonlocal', 'not', 'or', 'pass', 'raise',
  'return', 'try', 'while', 'with', 'yield',
]);

/** Walk backwards from a dot token at dotIdx to capture the receiver expression tokens. */
function pythonTokenReceiver(tokens, dotIdx) {
  let i = dotIdx - 1;
  let expectDot = false;
  while (i >= 0) {
    const t = tokens[i];
    if (expectDot) {
      if (t.kind === 'punct' && t.value === '.') {
        expectDot = false;
        i -= 1;
        continue;
      }
      break;
    }
    if (t.kind === 'punct' && (t.value === ')' || t.value === ']')) {
      let depth = 1;
      i -= 1;
      while (i >= 0 && depth > 0) {
        const cur = tokens[i];
        if (cur.kind === 'punct' && (cur.value === ')' || cur.value === ']' || cur.value === '}')) depth += 1;
        else if (cur.kind === 'punct' && (cur.value === '(' || cur.value === '[' || cur.value === '{')) depth -= 1;
        i -= 1;
      }
      if (i >= 0 && ((tokens[i].kind === 'ident' && !PYTHON_KEYWORDS.has(tokens[i].value))
        || (tokens[i].kind === 'punct' && (tokens[i].value === ')' || tokens[i].value === ']')))) {
        continue;
      }
      expectDot = true;
      continue;
    }
    if (t.kind === 'ident' && !PYTHON_KEYWORDS.has(t.value)) {
      expectDot = true;
      i -= 1;
      continue;
    }
    break;
  }
  return tokens.slice(i + 1, dotIdx);
}

function pythonTokensAreWriteMode(tokens, writeModeNames = new Set()) {
  if (!tokens || tokens.length === 0) return false;
  if (tokens.length === 1) {
    const t = tokens[0];
    return (t.kind === 'string' && PYTHON_WRITE_MODE.test(t.value))
      || (t.kind === 'ident' && writeModeNames.has(t.value));
  }
  // Support simple string/constant concatenations such as 'w' + 'b' or MODE + 'b'.
  const allModeParts = tokens.every((t) => t.kind === 'string'
    || (t.kind === 'ident' && writeModeNames.has(t.value))
    || (t.kind === 'other' && t.value === '+'));
  return allModeParts && tokens.some((t) => (t.kind === 'string' && PYTHON_WRITE_MODE.test(t.value))
    || (t.kind === 'ident' && writeModeNames.has(t.value)));
}

function pythonTokensEndInSrc(tokens, srcNames) {
  if (!tokens || tokens.length === 0) return false;
  // Unwrap trailing closing parens so Path('src'), os.path.join(ROOT, 'src'), and (SRC) all match.
  let end = tokens.length - 1;
  while (end >= 0 && tokens[end].kind === 'punct' && tokens[end].value === ')') end -= 1;
  if (end < 0) return false;
  const last = tokens[end];
  if (last.kind === 'ident' && srcNames.has(last.value)) return true;
  if (last.kind === 'string' || last.kind === 'fstring') {
    const normalized = last.value.replace(/\\\\/gu, '/').replace(/\\/gu, '/');
    return /(?:^|\/)src$/u.test(normalized);
  }
  return false;
}

function pythonTokensReferToSiteData(tokens, siteNames, srcNames = new Set()) {
  if (!tokens || tokens.length === 0) return false;
  for (let i = 0; i < tokens.length; i += 1) {
    const t = tokens[i];
    if (t.kind === 'ident' && siteNames.has(t.value)) return true;
    let startsAtSrc = false;
    if (t.kind === 'ident' && srcNames.has(t.value)) {
      startsAtSrc = true;
    } else if (t.kind === 'string' || t.kind === 'fstring') {
      const normalized = t.value.replace(/\\\\/gu, '/').replace(/\\/gu, '/');
      if (PYTHON_SITE_DATA_STRING.test(normalized)) return true;
      if (t.kind === 'fstring') {
        for (const name of siteNames) {
          if (new RegExp(`\\{[^}]*\\b${name}\\b[^}]*\\}`, 'u').test(t.value)) return true;
        }
        for (const name of srcNames) {
          if (new RegExp(`\\{[^}]*\\b${name}\\b[^}]*\\}/data(?:/|$)`, 'u').test(normalized)) return true;
        }
      }
      if (/(?:^|\/)src$/u.test(normalized)) startsAtSrc = true;
    }
    if (startsAtSrc) {
      // Look ahead across path-joining syntax (',', '/', 'Path(', '.joinpath(', etc.) for 'data' or 'data/...'.
      let sawJoiner = false;
      for (let j = i + 1; j < tokens.length; j += 1) {
        const next = tokens[j];
        if (next.kind === 'string' || next.kind === 'fstring') {
          const nextNorm = next.value.replace(/\\\\/gu, '/').replace(/\\/gu, '/');
          if (/^data(?:\/|$)/u.test(nextNorm) && sawJoiner) return true;
          break;
        }
        if (next.kind === 'punct' && (next.value === ',' || next.value === '/')) {
          sawJoiner = true;
          continue;
        }
        if (next.kind === 'punct' && (next.value === '(' || next.value === ')' || next.value === '.')) continue;
        if (next.kind === 'ident' && PYTHON_PATH_JOIN_IDENTS.has(next.value)) {
          if (next.value === 'joinpath') sawJoiner = true;
          continue;
        }
        break;
      }
    }
  }
  return false;
}

function pythonStatementAssignments(tokens) {
  const found = [];
  if (tokens[0]?.kind === 'ident' && tokens[1]?.kind === 'punct' && tokens[1].value === '=') {
    found.push([tokens[0].value, tokens.slice(2)]);
  } else if (tokens[0]?.kind === 'ident' && tokens[1]?.kind === 'punct' && tokens[1].value === ':') {
    let depth = 0;
    for (let i = 2; i < tokens.length; i += 1) {
      const t = tokens[i];
      if (t.kind === 'punct' && (t.value === '(' || t.value === '[' || t.value === '{')) depth += 1;
      else if (t.kind === 'punct' && (t.value === ')' || t.value === ']' || t.value === '}')) depth = Math.max(0, depth - 1);
      else if (t.kind === 'punct' && t.value === '=' && depth === 0) {
        found.push([tokens[0].value, tokens.slice(i + 1)]);
        break;
      }
    }
  }
  for (let i = 0; i + 2 < tokens.length; i += 1) {
    if (tokens[i].kind === 'ident' && tokens[i + 1].kind === 'punct' && tokens[i + 1].value === ':=') {
      found.push([tokens[i].value, tokens.slice(i + 2)]);
    }
  }
  return found;
}

function applyPythonImports(tokens, openModules, openFunctions) {
  if (tokens[0]?.kind === 'ident' && tokens[0].value === 'import') {
    for (let i = 1; i + 2 < tokens.length; i += 1) {
      if (tokens[i].kind === 'ident' && PYTHON_OPEN_MODULES.has(tokens[i].value)
        && tokens[i + 1].kind === 'ident' && tokens[i + 1].value === 'as'
        && tokens[i + 2].kind === 'ident') {
        openModules.add(tokens[i + 2].value);
      }
    }
  }
  if (tokens[0]?.kind === 'ident' && tokens[0].value === 'from'
    && tokens[1]?.kind === 'ident' && PYTHON_OPEN_MODULES.has(tokens[1].value)
    && tokens[2]?.kind === 'ident' && tokens[2].value === 'import') {
    for (let i = 3; i + 2 < tokens.length; i += 1) {
      if (tokens[i].kind === 'ident' && tokens[i].value === 'open'
        && tokens[i + 1].kind === 'ident' && tokens[i + 1].value === 'as'
        && tokens[i + 2].kind === 'ident') {
        openFunctions.add(tokens[i + 2].value);
      }
    }
  }
}

function clonePythonState(state) {
  return {
    openModules: new Set(state.openModules),
    openFunctions: new Set(state.openFunctions),
    srcNames: new Set(state.srcNames),
    siteNames: new Set(state.siteNames),
    writeModeNames: new Set(state.writeModeNames),
  };
}

function pythonStateKey(state) {
  return JSON.stringify([
    [...state.openModules].sort(),
    [...state.openFunctions].sort(),
    [...state.srcNames].sort(),
    [...state.siteNames].sort(),
    [...state.writeModeNames].sort(),
  ]);
}

function dedupePythonStates(states) {
  const seen = new Set();
  const out = [];
  for (const state of states) {
    const key = pythonStateKey(state);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(state);
    if (out.length >= 64) break;
  }
  return out;
}

function pythonHeaderKeyword(tokens) {
  if (tokens[0]?.kind !== 'ident') return null;
  if (tokens[0].value === 'async' && tokens[1]?.kind === 'ident') return tokens[1].value;
  return tokens[0].value;
}

function applyPythonAssignment(name, rhs, state) {
  const isSrc = pythonTokensEndInSrc(rhs, state.srcNames);
  const isSite = pythonTokensReferToSiteData(rhs, state.siteNames, state.srcNames);
  const isWriteMode = pythonTokensAreWriteMode(rhs, state.writeModeNames);
  if (isSrc) state.srcNames.add(name); else state.srcNames.delete(name);
  if (isSite) state.siteNames.add(name); else state.siteNames.delete(name);
  if (isWriteMode) state.writeModeNames.add(name); else state.writeModeNames.delete(name);
}

function applyPythonSimpleStatement(tokens, state) {
  applyPythonImports(tokens, state.openModules, state.openFunctions);
  for (const [name, rhs] of pythonStatementAssignments(tokens)) {
    applyPythonAssignment(name, rhs, state);
  }
  return pythonStatementWritesSiteData(tokens, state);
}

function applyPythonSimpleStatementToStates(tokens, states) {
  const next = [];
  for (const state of states) {
    const copy = clonePythonState(state);
    if (applyPythonSimpleStatement(tokens, copy)) return { writes: true, states: [copy] };
    next.push(copy);
  }
  return { writes: false, states: dedupePythonStates(next) };
}

function collectPythonIndentedBody(stmts, headerIdx) {
  const headerIndent = stmts[headerIdx].indent;
  const body = [];
  let nextIdx = headerIdx + 1;
  while (nextIdx < stmts.length && stmts[nextIdx].indent > headerIndent) {
    body.push(stmts[nextIdx]);
    nextIdx += 1;
  }
  return { body, nextIdx };
}

function pythonStatementWritesSiteData(tokens, state) {
  for (let i = 0; i < tokens.length; i += 1) {
    const t = tokens[i];
    if (t.kind === 'ident' && (state.openFunctions.has(t.value) || t.value === 'open')
      && tokens[i + 1]?.kind === 'punct' && tokens[i + 1].value === '(') {
      const inner = pythonTokenParenInner(tokens, i + 1);
      if (!inner) continue;
      const { positional, keyword } = pythonTokenCallArgs(inner);
      const isDotted = i > 0 && tokens[i - 1].kind === 'punct' && tokens[i - 1].value === '.';
      if (isDotted) {
        if (t.value !== 'open') continue;
        const receiver = pythonTokenReceiver(tokens, i - 1);
        const isOpenModule = receiver.length === 1 && receiver[0].kind === 'ident' && state.openModules.has(receiver[0].value);
        if (isOpenModule) {
          const fileTokens = keyword.get('file') ?? keyword.get('filename') ?? positional[0];
          const modeTokens = keyword.get('mode') ?? positional[1];
          if (pythonTokensAreWriteMode(modeTokens, state.writeModeNames) && pythonTokensReferToSiteData(fileTokens, state.siteNames, state.srcNames)) return true;
        } else {
          const modeTokens = keyword.get('mode') ?? positional[0];
          if (pythonTokensAreWriteMode(modeTokens, state.writeModeNames) && pythonTokensReferToSiteData(receiver, state.siteNames, state.srcNames)) return true;
        }
      } else if (state.openFunctions.has(t.value)) {
        const fileTokens = keyword.get('file') ?? keyword.get('filename') ?? positional[0];
        const modeTokens = keyword.get('mode') ?? positional[1];
        if (pythonTokensAreWriteMode(modeTokens, state.writeModeNames) && pythonTokensReferToSiteData(fileTokens, state.siteNames, state.srcNames)) return true;
      }
    } else if (t.kind === 'punct' && t.value === '.'
      && tokens[i + 1]?.kind === 'ident' && (tokens[i + 1].value === 'write_text' || tokens[i + 1].value === 'write_bytes')
      && tokens[i + 2]?.kind === 'punct' && tokens[i + 2].value === '(') {
      const receiver = pythonTokenReceiver(tokens, i);
      if (pythonTokensReferToSiteData(receiver, state.siteNames, state.srcNames)) return true;
    }
  }
  return false;
}

function isPythonDefHeader(tokens) {
  return (tokens[0]?.kind === 'ident' && tokens[0].value === 'def')
    || (tokens[0]?.kind === 'ident' && tokens[0].value === 'async' && tokens[1]?.kind === 'ident' && tokens[1].value === 'def');
}

function pythonDefParamNames(tokens) {
  const openIdx = tokens.findIndex((t) => t.kind === 'punct' && t.value === '(');
  if (openIdx < 0) return [];
  const inner = pythonTokenParenInner(tokens, openIdx);
  if (!inner) return [];
  const { positional, keyword } = pythonTokenCallArgs(inner);
  const params = [];
  for (const group of positional) {
    const first = group.find((t) => t.kind === 'ident');
    if (first) params.push(first.value);
  }
  for (const name of keyword.keys()) params.push(name);
  return params;
}

function collectOwnScopeLocals(params, body) {
  const globals = new Set();
  const locals = new Set(params);
  let idx = 0;
  while (idx < body.length) {
    const stmt = body[idx];
    const kw = pythonHeaderKeyword(stmt.tokens);
    if (kw === 'def' || kw === 'class') {
      const nameToken = stmt.tokens[0]?.value === 'async' ? stmt.tokens[2] : stmt.tokens[1];
      if (nameToken?.kind === 'ident') locals.add(nameToken.value);
      idx = collectPythonIndentedBody(body, idx).nextIdx;
      continue;
    }
    if (stmt.tokens[0]?.kind === 'ident' && stmt.tokens[0].value === 'global') {
      for (const t of stmt.tokens.slice(1)) if (t.kind === 'ident') globals.add(t.value);
    }
    idx += 1;
  }
  idx = 0;
  while (idx < body.length) {
    const stmt = body[idx];
    const kw = pythonHeaderKeyword(stmt.tokens);
    if (kw === 'def' || kw === 'class') {
      idx = collectPythonIndentedBody(body, idx).nextIdx;
      continue;
    }
    for (const [name] of pythonStatementAssignments(stmt.tokens)) {
      if (!globals.has(name)) locals.add(name);
    }
    idx += 1;
  }
  return locals;
}

function runPythonFunctionBody(params, body, enclosingStates) {
  const locals = collectOwnScopeLocals(params, body);
  const fnStates = dedupePythonStates(enclosingStates.map((enclosingState) => ({
    openModules: new Set(enclosingState.openModules),
    openFunctions: new Set(enclosingState.openFunctions),
    srcNames: new Set([...enclosingState.srcNames].filter((name) => !locals.has(name))),
    siteNames: new Set([...enclosingState.siteNames].filter((name) => !locals.has(name))),
    writeModeNames: new Set([...enclosingState.writeModeNames].filter((name) => !locals.has(name))),
  })));
  return runPythonBlock(body, fnStates).writes;
}

function runPythonBlock(stmts, incomingStates) {
  let states = dedupePythonStates(incomingStates.map(clonePythonState));
  let idx = 0;
  while (idx < stmts.length) {
    const stmt = stmts[idx];
    const kw = pythonHeaderKeyword(stmt.tokens);
    if (kw === 'def') {
      const { body, nextIdx } = collectPythonIndentedBody(stmts, idx);
      if (runPythonFunctionBody(pythonDefParamNames(stmt.tokens), body, states)) {
        return { writes: true, states };
      }
      idx = nextIdx;
      continue;
    }
    if (kw === 'if') {
      const base = states;
      const branchOuts = [];
      let hasElse = false;
      let cur = idx;
      while (cur < stmts.length && stmts[cur].indent === stmt.indent) {
        const bkw = pythonHeaderKeyword(stmts[cur].tokens);
        if (cur > idx && bkw !== 'elif' && bkw !== 'else') break;
        if (bkw === 'else') hasElse = true;
        const { body, nextIdx } = collectPythonIndentedBody(stmts, cur);
        const hdrRes = applyPythonSimpleStatementToStates(stmts[cur].tokens, base);
        if (hdrRes.writes) return hdrRes;
        const res = runPythonBlock(body, hdrRes.states);
        if (res.writes) return res;
        branchOuts.push(...res.states);
        cur = nextIdx;
        if (bkw === 'else') break;
      }
      states = dedupePythonStates(hasElse ? branchOuts : [...base, ...branchOuts]);
      idx = cur;
      continue;
    }
    if (kw === 'try') {
      const base = states;
      const { body: tryBody, nextIdx: afterTry } = collectPythonIndentedBody(stmts, idx);
      const tryRes = runPythonBlock(tryBody, base);
      if (tryRes.writes) return tryRes;
      const exceptIn = dedupePythonStates([...base, ...tryRes.states]);
      const exceptOuts = [];
      let elseOut = null;
      let finallyBody = null;
      let cur = afterTry;
      while (cur < stmts.length && stmts[cur].indent === stmt.indent) {
        const ckw = pythonHeaderKeyword(stmts[cur].tokens);
        if (ckw === 'except') {
          const { body, nextIdx } = collectPythonIndentedBody(stmts, cur);
          const res = runPythonBlock(body, exceptIn);
          if (res.writes) return res;
          exceptOuts.push(...res.states);
          cur = nextIdx;
        } else if (ckw === 'else') {
          const { body, nextIdx } = collectPythonIndentedBody(stmts, cur);
          const res = runPythonBlock(body, tryRes.states);
          if (res.writes) return res;
          elseOut = res.states;
          cur = nextIdx;
        } else if (ckw === 'finally') {
          const { body, nextIdx } = collectPythonIndentedBody(stmts, cur);
          finallyBody = body;
          cur = nextIdx;
          break;
        } else {
          break;
        }
      }
      states = dedupePythonStates([...(elseOut ?? tryRes.states), ...exceptOuts]);
      if (finallyBody) {
        const finRes = runPythonBlock(finallyBody, states);
        if (finRes.writes) return finRes;
        states = finRes.states;
      }
      idx = cur;
      continue;
    }
    if (kw === 'match') {
      const hdrRes = applyPythonSimpleStatementToStates(stmt.tokens, states);
      if (hdrRes.writes) return hdrRes;
      const base = hdrRes.states;
      const { body: matchBody, nextIdx } = collectPythonIndentedBody(stmts, idx);
      const caseOuts = [];
      let hasWildcard = false;
      let cur = 0;
      while (cur < matchBody.length) {
        const cstmt = matchBody[cur];
        if (pythonHeaderKeyword(cstmt.tokens) === 'case') {
          if (cstmt.tokens[1]?.kind === 'ident' && cstmt.tokens[1].value === '_'
            && cstmt.tokens[2]?.kind === 'punct' && cstmt.tokens[2].value === ':') {
            hasWildcard = true;
          }
          const { body: caseBody, nextIdx: nextCase } = collectPythonIndentedBody(matchBody, cur);
          const caseHdr = applyPythonSimpleStatementToStates(cstmt.tokens, base);
          if (caseHdr.writes) return caseHdr;
          const res = runPythonBlock(caseBody, caseHdr.states);
          if (res.writes) return res;
          caseOuts.push(...res.states);
          cur = nextCase;
        } else {
          cur += 1;
        }
      }
      states = dedupePythonStates(hasWildcard && caseOuts.length > 0 ? caseOuts : [...base, ...caseOuts]);
      idx = nextIdx;
      continue;
    }
    if (kw === 'for' || kw === 'while') {
      const { body, nextIdx } = collectPythonIndentedBody(stmts, idx);
      let loopStates = states;
      for (let pass = 0; pass < 3; pass += 1) {
        const hdrRes = applyPythonSimpleStatementToStates(stmt.tokens, loopStates);
        if (hdrRes.writes) return hdrRes;
        const res = runPythonBlock(body, hdrRes.states);
        if (res.writes) return res;
        const nextLoop = dedupePythonStates([...loopStates, ...res.states]);
        if (nextLoop.length === loopStates.length) break;
        loopStates = nextLoop;
      }
      states = loopStates;
      let cur = nextIdx;
      if (cur < stmts.length && stmts[cur].indent === stmt.indent && pythonHeaderKeyword(stmts[cur].tokens) === 'else') {
        const { body: elseBody, nextIdx: afterElse } = collectPythonIndentedBody(stmts, cur);
        const res = runPythonBlock(elseBody, states);
        if (res.writes) return res;
        states = dedupePythonStates([...states, ...res.states]);
        cur = afterElse;
      }
      idx = cur;
      continue;
    }
    if (kw === 'with' || kw === 'class') {
      const { body, nextIdx } = collectPythonIndentedBody(stmts, idx);
      if (kw === 'with') {
        const hdrRes = applyPythonSimpleStatementToStates(stmt.tokens, states);
        if (hdrRes.writes) return hdrRes;
        states = hdrRes.states;
      }
      const res = runPythonBlock(body, states);
      if (res.writes) return res;
      states = res.states;
      idx = nextIdx;
      continue;
    }
    const stepRes = applyPythonSimpleStatementToStates(stmt.tokens, states);
    if (stepRes.writes) return stepRes;
    states = stepRes.states;
    idx += 1;
  }
  return { writes: false, states };
}

/** Whether a Python script writes a file under src/data/ (see the header). */
function pythonWritesSiteData(text) {
  const statements = tokenizePythonStatements(text);
  const moduleStmts = [];
  const functionScopes = [];
  for (let idx = 0; idx < statements.length; idx += 1) {
    const stmt = statements[idx];
    if (isPythonDefHeader(stmt.tokens)) {
      const { body, nextIdx } = collectPythonIndentedBody(statements, idx);
      functionScopes.push({ params: pythonDefParamNames(stmt.tokens), body });
      idx = nextIdx - 1;
    } else {
      moduleStmts.push(stmt);
    }
  }

  const initialState = {
    openModules: new Set(PYTHON_OPEN_MODULES),
    openFunctions: new Set(['open']),
    srcNames: new Set(),
    siteNames: new Set(),
    writeModeNames: new Set(),
  };
  const moduleResult = runPythonBlock(moduleStmts, [initialState]);
  if (moduleResult.writes) return true;

  for (const { params, body } of functionScopes) {
    if (runPythonFunctionBody(params, body, moduleResult.states)) return true;
  }
  return false;
}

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
    expect(await importsAstronomyEngine({ path: 'run.mjs', text: "import { createRequire } from 'node:module'; const load = createRequire(import.meta.url); load('astronomy-engine');" })).toBe(true);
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
      { path: 'src/lib/engine/escaped-lite.ts', text: "import { sunLongitude } from './\\u006cite'; export { sunLongitude };" },
      { path: 'src/lib/clean.ts', text: 'export const ok = 1;' },
    ]);
    expect([...escapedBypasses.entries()]).toEqual([
      ['src/lib/escaped-ae.ts', 'astronomy-engine'],
      ['src/lib/escaped-hex.ts', 'astronomy-engine'],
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
      ["(Path('src') / 'data/report.json').write_text('{}')", true],
      ["open(Path('src') / 'data/report.json', 'w')", true],
      ["open(Path('src') / 'data/report.json', 'r')", false],
      ["SRC = Path('src')\nOUT = SRC / 'data' / 'example.json'\nOUT.write_text('{}')", true],
      ["SRC = Path('src')\nOUT = os.path.join(SRC, 'data', 'example.json')\nopen(OUT, 'w')", true],
      ["SRC = Path('src')\nOUT = SRC / 'data' / 'example.json'\nopen(OUT, 'r')", false],
      ["MODE = 'w'\nPath('src/data/output.json').open(MODE)", true],
      ["MODE = 'wb'\nopen('src/data/output.json', mode=MODE)", true],
      ["MODE = 'r'\nPath('src/data/output.json').open(MODE)", false],
      [[
        'def load():',
        "    path = 'src/data/input.json'",
        "    return open(path, 'r').read()",
        'def save():',
        "    path = 'docs/report.json'",
        "    with open(path, 'w') as f:",
        "        f.write('{}')",
      ].join('\n'), false],
      [[
        'def sync():',
        "    path = 'src/data/input.json'",
        "    data = open(path, 'r').read()",
        "    path = 'docs/report.json'",
        "    open(path, 'w').write(data)",
      ].join('\n'), false],
      [[
        "out = Path('src/data/table.json')",
        'if report_only:',
        "    out = Path('docs/report.json')",
        "out.write_text('{}')",
      ].join('\n'), true],
      [[
        'def run(report_only=False):',
        "    out = Path('src/data/table.json')",
        '    if report_only:',
        "        out = Path('docs/report.json')",
        "    out.write_text('{}')",
      ].join('\n'), true],
      [[
        'if write_site:',
        "    out = Path('src/data/table.json')",
        'else:',
        "    out = Path('docs/report.json')",
        "out.write_text('{}')",
      ].join('\n'), true],
      [[
        "out = Path('src/data/table.json')",
        "if report_only: out = Path('docs/report.json')",
        "out.write_text('{}')",
      ].join('\n'), true],
      [[
        'if read_only:',
        "    out = Path('src/data/input.json')",
        '    data = out.read_text()',
        'else:',
        "    out = Path('docs/report.json')",
        "    out.write_text('{}')",
      ].join('\n'), false],
      [[
        "out = Path('src/data/input.json')",
        'data = out.read_text()',
        'if compact:',
        "    out = Path('docs/compact.json')",
        'else:',
        "    out = Path('docs/full.json')",
        'out.write_text(data)',
      ].join('\n'), false],
      ["def build(): Path('src/data/example.json').write_text('{}')\nbuild()", true],
      ["def build(): out = Path('src/data/example.json'); out.write_text('{}')\nbuild()", true],
      ["def read_only(): out = Path('src/data/example.json'); return out.read_text()", false],
      [[
        "OUT = Path('src/data/table.json')",
        'def generate():',
        '    def write_report():',
        "        OUT = Path('docs/report.json')",
        "        OUT.write_text('{}')",
        '    write_report()',
        "    OUT.write_text('{}')",
      ].join('\n'), true],
      [[
        'if report_only:',
        "    path = 'docs/report.json'",
        "    mode = 'w'",
        'else:',
        "    path = 'src/data/input.json'",
        "    mode = 'r'",
        'open(path, mode)',
      ].join('\n'), false],
      ["open(Path('src') / 'data' / 'example.json', 'r')", false],
      ["io.open('src/data/example.json', 'w')", true],
      ["with io.open('src/data/example.json', 'w') as f:\n    f.write('{}')", true],
      ["with (Path('src') / 'data' / 'example.json').open('w') as f:\n    f.write('{}')", true],
      ["with io.open('src/data/example.json', 'r') as f:\n    f.read()", false],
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
    for (const [code, expected] of cases) {
      expect(pythonWritesSiteData(code), code).toBe(expected);
    }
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
