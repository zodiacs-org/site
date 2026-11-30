/*
 * AST-based TypeScript, Astro and MDX scanner for module references
 * in scripts/engine-coherence.test.mjs.
 *
 * Static, unambiguous module loads with literal string specifiers (`import`,
 * `export ... from`, `import x = require('...')`, `import('...')`,
 * `require('...')`, `module.require('...')`, `globalThis.require('...')`,
 * `createRequire(...)('...')`, and Astro-bundled external `<script src=...>`)
 * are returned in `references`.
 *
 * Every dynamic, computed, indirect or meta-programmed loader (`import(expr)`,
 * `require(expr)`, `import.meta.glob(...)`, indirect `require`/`createRequire`
 * uses, `getBuiltinModule`, non-`createRequire` imports of `node:module`,
 * `node:process` or `node:vm`, `eval`/`Function`, dynamic Astro `<script src>`,
 * and computed bracket access on global/module/process receivers) is returned
 * in `opaqueLoads` rather than guessed by a partial JS interpreter.
 */
import { createHash } from 'node:crypto';
import { lstatSync, readFileSync, realpathSync, statSync } from 'node:fs';
import { dirname, posix, relative, resolve } from 'node:path';
import { convertToTSX, parse, transform } from '@astrojs/compiler';
import { parseFrontmatter } from '@astrojs/internal-helpers/frontmatter';
import { compileSync } from '@mdx-js/mdx';
import { decodeHTML } from 'entities';
import { parse as parseHtml } from 'parse5';
import ts from 'typescript';

const REPO_ROOT = resolve(import.meta.dirname, '../..');
const REPO_REAL_ROOT = realpathSync(REPO_ROOT);
const TSCONFIG_PATH = resolve(REPO_ROOT, 'tsconfig.json');
const TSCONFIG = ts.readConfigFile(TSCONFIG_PATH, (file) => readFileSync(file, 'utf8')).config ?? {};
const TS_BASE_URL = TSCONFIG.compilerOptions?.baseUrl;
const TS_BASE_DIR = TS_BASE_URL ? resolve(REPO_ROOT, TS_BASE_URL) : null;
const TS_PATHS = Object.entries(TSCONFIG.compilerOptions?.paths ?? {})
  .filter(([, targets]) => Array.isArray(targets) && targets.length > 0);
export const SCANNED_ROOTS = new Set(['api', 'scripts', 'src']);
export const SCANNED_EXTENSIONS = /\.(?:[cm]?[jt]sx?|astro|mdx|x?html?)$/u;
export const SCANNED_BUILD_SKIP = new Set(['node_modules', 'dist', '.astro']);
export const SCANNED_NON_ROUTE_SKIP = new Set(['fixtures', '__snapshots__']);
export const SCANNED_SKIP = new Set([...SCANNED_BUILD_SKIP, ...SCANNED_NON_ROUTE_SKIP]);
export const SCANNED_TEST_FILE = /\.(?:test|spec)\.[cm]?[jt]sx?$/u;
export const SCANNED_GENERATED = new Set([
  'api/_ai/runtime.mjs',
  'api/_ai/published/runtime.mjs',
  'api/_compute/compute.mjs',
  'api/_compute/local-time.mjs',
]);
const ASTRONOMY_ENGINE_SPECIFIER = /^astronomy-engine(?:\/|$)/u;
const META_MODULES = new Set([
  'module', 'node:module',
  'process', 'node:process',
  'vm', 'node:vm',
  'worker_threads', 'node:worker_threads',
]);
const OPAQUE_URL_SCHEME = /^(?:data|https?|blob|file):/iu;
const SPECIAL_RECEIVERS = new Set(['module', 'globalThis', 'global', 'process', 'window', 'self', 'navigator']);
const WORKER_CTORS = new Set(['Worker', 'SharedWorker']);
const DOM_CREATE_METHODS = new Set(['createElement', 'createElementNS']);
const DOM_ATTR_METHODS = new Set(['setAttribute', 'setAttributeNS', 'createAttribute', 'createAttributeNS']);
const HTTP_HEADER_METHODS = new Set(['setHeader', 'writeHead']);
const DOM_HTML_WRITE_METHODS = new Set(['writeln', 'insertAdjacentHTML', 'createContextualFragment', 'setHTMLUnsafe', 'parseHTMLUnsafe', 'parseFromString']);
const DOM_HTML_ASSIGN_PROPS = new Set(['innerHTML', 'outerHTML']);
const SAFE_SW_PROPS = new Set(['getRegistration', 'getRegistrations', 'controller', 'ready', 'addEventListener', 'removeEventListener']);
const SENSITIVE_PROPS = new Set([
  'require', 'getBuiltinModule', 'eval', 'Function',
  'Worker', 'SharedWorker', 'importScripts', 'Response',
  'createElement', 'createElementNS', 'serviceWorker',
  'dangerouslySetInnerHTML', 'srcdoc', 'srcDoc',
  'write',
  ...DOM_ATTR_METHODS,
  ...HTTP_HEADER_METHODS,
  ...DOM_HTML_WRITE_METHODS,
]);
const SPECIAL_BRACKET_KEYS = new Set([
  'require', 'getBuiltinModule', 'createRequire', 'glob', 'eval', 'Function',
  'Worker', 'SharedWorker', 'importScripts', 'Response',
  'createElement', 'createElementNS', 'serviceWorker',
]);
const SCRIPT_MUTATION_PROPS = new Set(['src', 'textContent', 'text', 'innerHTML', 'outerHTML']);
const NON_CODE_ASSET_EXT = /\.(?:txt|json|css|scss|less|svg|png|jpe?g|webp|avif|gif|ico|woff2?|ttf|otf|xml|yaml|yml|csv)$/iu;
const isDeclarationPath = (p) => /\.d\.[cm]?ts$/iu.test(p);
const RESPONSE_RECEIVER_NAMES = new Set(['res', 'response', 'reply']);
const RESPONSE_CHAIN_METHODS = new Set([
  'status', 'code', 'type', 'contentType', 'setHeader', 'writeHead',
  'header', 'set', 'append', 'vary', 'cache', 'cookie', 'clearCookie', 'links', 'location', 'redirect',
]);

function isResponseLikeReceiver(expr) {
  let cur = unwrapExpr(expr);
  let sawResponseMethod = false;
  for (let depth = 0; cur && depth < 12; depth += 1) {
    if (isIdentifierNamed(cur, RESPONSE_RECEIVER_NAMES)) return true;
    if (ts.isCallExpression(cur)) {
      const calleeProp = propAccessInfo(cur.expression);
      if (!calleeProp) return false;
      if (RESPONSE_CHAIN_METHODS.has(calleeProp.name)) sawResponseMethod = true;
      cur = unwrapExpr(calleeProp.receiver);
      continue;
    }
    break;
  }
  return sawResponseMethod;
}

const preserveSource = (text) => text.replace(/\r\n?/gu, '\n').trim();

/** Strip Vite/URL query and hash suffixes (`?v=1`, `#frag`) while preserving a leading `#` (Node subpath imports). */
export function stripSpecifierQuery(specifier) {
  const qIdx = specifier.indexOf('?');
  const hIdx = specifier.indexOf('#', 1);
  let end = specifier.length;
  if (qIdx >= 0 && qIdx < end) end = qIdx;
  if (hIdx >= 0 && hIdx < end) end = hIdx;
  return specifier.slice(0, end);
}

const REPO_PACKAGE_IDENTITY_CACHE = new Map();

function resolveInstalledPackageIdentity(fromPath, pkgSpec, repoRoot = REPO_ROOT) {
  if (!pkgSpec || pkgSpec.startsWith('.') || pkgSpec.startsWith('/') || pkgSpec.startsWith('#')
    || /^[a-z][a-z0-9+.-]*:/iu.test(pkgSpec)) {
    return pkgSpec;
  }
  const match = /^(@[^/]+\/[^/]+|[^/]+)(\/.*)?$/u.exec(pkgSpec);
  if (!match) return pkgSpec;
  const [, pkgName, subpath = ''] = match;
  const rootAbs = resolve(repoRoot);
  const useCache = rootAbs === REPO_ROOT;
  let dir = resolve(rootAbs, dirname(fromPath));
  if (!dir.startsWith(rootAbs)) dir = rootAbs;
  while (true) {
    const cacheKey = `${dir}\0${pkgName}`;
    let resolvedName;
    if (useCache && REPO_PACKAGE_IDENTITY_CACHE.has(cacheKey)) {
      resolvedName = REPO_PACKAGE_IDENTITY_CACHE.get(cacheKey);
    } else {
      resolvedName = undefined;
      const pkgDir = resolve(dir, 'node_modules', pkgName);
      const pkgJsonPath = resolve(pkgDir, 'package.json');
      if (statSync(pkgJsonPath, { throwIfNoEntry: false })?.isFile()) {
        try {
          const parsed = JSON.parse(readFileSync(pkgJsonPath, 'utf8'));
          if (typeof parsed?.name === 'string' && parsed.name.trim()) {
            resolvedName = parsed.name.trim();
          }
        } catch { /* fall through to realpath fallback */ }
      }
      if (resolvedName === undefined && statSync(pkgDir, { throwIfNoEntry: false })?.isDirectory()) {
        try {
          const realDir = realpathSync(pkgDir).replace(/\\/gu, '/');
          const realMatch = /(?:^|\/)node_modules\/(@[^/]+\/[^/]+|[^/]+)$/u.exec(realDir);
          resolvedName = realMatch ? realMatch[1] : pkgName;
        } catch {
          resolvedName = pkgName;
        }
      }
      if (useCache) REPO_PACKAGE_IDENTITY_CACHE.set(cacheKey, resolvedName ?? null);
    }
    if (resolvedName) return `${resolvedName}${subpath}`;
    if (dir === rootAbs) break;
    const parent = dirname(dir);
    if (parent === dir || !parent.startsWith(rootAbs)) break;
    dir = parent;
  }
  return pkgSpec;
}

/**
 * Resolve direct `node_modules/...` file imports (relative, root-relative, or
 * bare `node_modules/...`) and installed npm/workspace package aliases to their
 * canonical package specifier; otherwise return the query-stripped specifier
 * unchanged.
 */
export function normalizePackageSpecifier(fromPath, specifier, repoRoot = REPO_ROOT) {
  const clean = stripSpecifierQuery(specifier);
  let candidate = clean;
  if (clean.startsWith('/')) {
    candidate = posix.normalize(clean).replace(/^\/+/u, '');
  } else if (clean.startsWith('.')) {
    const baseDir = dirname(fromPath).replace(/\\/gu, '/');
    candidate = posix.normalize(baseDir === '.' ? clean : posix.join(baseDir, clean));
  }
  const nmMatch = /(?:^|\/)node_modules\/((?:@[^/]+\/[^/]+|[^/]+)(?:\/.*)?)$/u.exec(candidate);
  const pkgSpec = nmMatch ? nmMatch[1] : clean;
  return resolveInstalledPackageIdentity(fromPath, pkgSpec, repoRoot);
}

/**
 * True when `path` is unambiguously compiled only by Vite/Astro (never bundled
 * by esbuild or executed directly by plain Node): .astro, .mdx, or routes under
 * src/pages/.
 */
export function isViteOnlyPath(path) {
  return path.startsWith('src/') && (/\.(?:astro|mdx)$/u.test(path) || path.startsWith('src/pages/'));
}

/** True when `path` is a Vite/Astro-eligible ESM module (may run in Vite, or in Node/esbuild for src/ .ts/.tsx/.js/.jsx/.mjs outside src/pages/). */
export function isViteEsmPath(path) {
  return path.startsWith('src/') && !/\.cjs$/u.test(path);
}

function isWorkerQuery(specifier, path = 'src/') {
  if (!isViteEsmPath(path)) return false;
  const hashIdx = specifier.indexOf('#', 1);
  const clean = hashIdx < 0 ? specifier : specifier.slice(0, hashIdx);
  return /[?&](?:worker|sharedworker)(?:=|&|$)/u.test(clean);
}

function hasRawOrUrlQuery(specifier) {
  const hashIdx = specifier.indexOf('#', 1);
  const clean = hashIdx < 0 ? specifier : specifier.slice(0, hashIdx);
  return /[?&](?:raw|url)(?:&|$)/u.test(clean);
}

/** True when a Vite query suffix loads the target only as a raw string or asset URL, not executable JS. */
export function isAssetOnlyQuery(specifier, path = 'src/') {
  if (specifier.startsWith('#') || OPAQUE_URL_SCHEME.test(specifier) || !isViteOnlyPath(path) || isWorkerQuery(specifier, path)) {
    return false;
  }
  return hasRawOrUrlQuery(specifier);
}

function isWorkerCtor(expr) {
  const inner = unwrapExpr(expr);
  if (!inner) return false;
  if (ts.isIdentifier(inner) && WORKER_CTORS.has(inner.text)) return true;
  const prop = propAccessInfo(inner);
  return Boolean(prop && WORKER_CTORS.has(prop.name) && isIdentifierNamed(prop.receiver, SPECIAL_RECEIVERS));
}

export function isDeployableRoutePath(rel) {
  const parts = rel.split('/');
  if (parts[0] === 'src' && (parts[1] === 'pages' || parts[1] === 'content')) return true;
  if (parts[0] === 'api' && parts.length >= 2 && !parts.slice(1).some((seg) => seg.startsWith('_'))) {
    return true;
  }
  return false;
}

export function isScannedRepoRelPath(rel) {
  if (!rel || rel.startsWith('..') || !SCANNED_EXTENSIONS.test(rel) || SCANNED_GENERATED.has(rel)) {
    return false;
  }
  const parts = rel.split('/');
  if (!SCANNED_ROOTS.has(parts[0])) return false;
  if (!isDeployableRoutePath(rel)) {
    if (SCANNED_TEST_FILE.test(rel)
      || parts.some((seg) => SCANNED_BUILD_SKIP.has(seg) || SCANNED_NON_ROUTE_SKIP.has(seg))) {
      return false;
    }
  }
  return true;
}

export function isScannedRepoSource(absPath, { repoRoot = REPO_ROOT, scannedFiles = null } = {}) {
  const lst = lstatSync(absPath, { throwIfNoEntry: false });
  if (!lst || !lst.isFile()) return false;
  const rel = relative(repoRoot, absPath).replace(/\\/gu, '/');
  if (!isScannedRepoRelPath(rel)) return false;
  let realPath;
  let realRoot;
  try {
    realPath = realpathSync(absPath);
    realRoot = repoRoot === REPO_ROOT ? REPO_REAL_ROOT : realpathSync(repoRoot);
  } catch {
    return false;
  }
  if (realPath !== resolve(realRoot, rel)) return false;
  if (scannedFiles && !scannedFiles.has(rel)) return false;
  return true;
}

const SCANNED_FILE_EXTS = [
  '', '.ts', '.tsx', '.mts', '.cts', '.js', '.jsx', '.mjs', '.cjs', '.astro', '.mdx',
];
const SCANNED_INDEX_EXTS = [
  '/index.ts', '/index.tsx', '/index.mts', '/index.cts', '/index.js', '/index.jsx', '/index.mjs', '/index.cjs',
];
const TS_EXT_SUBS = [
  [/\.js$/u, ['.ts', '.tsx']],
  [/\.jsx$/u, ['.tsx', '.ts']],
  [/\.mjs$/u, ['.mts']],
  [/\.cjs$/u, ['.cts']],
];

function collectExportTargets(value, out) {
  if (typeof value === 'string') {
    if (value.trim()) out.push(value);
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) collectExportTargets(item, out);
    return;
  }
  if (value && typeof value === 'object') {
    for (const val of Object.values(value)) collectExportTargets(val, out);
  }
}

function collectPackageRootTargets(pkg) {
  const targets = [];
  if (pkg?.exports !== undefined) {
    if (typeof pkg.exports === 'string' || Array.isArray(pkg.exports)) {
      collectExportTargets(pkg.exports, targets);
    } else if (pkg.exports && typeof pkg.exports === 'object') {
      if (Object.hasOwn(pkg.exports, '.')) {
        collectExportTargets(pkg.exports['.'], targets);
      } else if (!Object.keys(pkg.exports).some((key) => key.startsWith('.'))) {
        collectExportTargets(pkg.exports, targets);
      }
    }
  }
  for (const field of [pkg?.main, pkg?.module, typeof pkg?.browser === 'string' ? pkg.browser : null]) {
    if (typeof field === 'string' && field.trim()) targets.push(field);
  }
  if (pkg?.browser && typeof pkg.browser === 'object' && !Array.isArray(pkg.browser)
    && typeof pkg.browser['.'] === 'string' && pkg.browser['.'].trim()
    && !pkg.browser['.'].startsWith('node:') && !OPAQUE_URL_SCHEME.test(pkg.browser['.'])) {
    targets.push(pkg.browser['.']);
  }
  return [...new Set(targets)];
}

function tryResolveDirectFile(base, repoRoot = REPO_ROOT) {
  for (const ext of SCANNED_FILE_EXTS) {
    const abs = base + ext;
    if (statSync(abs, { throwIfNoEntry: false })?.isFile()) {
      return { abs, rel: relative(repoRoot, abs).replace(/\\/gu, '/') };
    }
  }
  for (const [pattern, replacements] of TS_EXT_SUBS) {
    if (!pattern.test(base)) continue;
    for (const replacement of replacements) {
      const abs = base.replace(pattern, replacement);
      if (statSync(abs, { throwIfNoEntry: false })?.isFile()) {
        return { abs, rel: relative(repoRoot, abs).replace(/\\/gu, '/') };
      }
    }
  }
  return null;
}

function findEnclosingPackageJson(startDir, repoRoot) {
  const rootAbs = resolve(repoRoot);
  let dir = resolve(startDir);
  while (true) {
    const pkgPath = resolve(dir, 'package.json');
    if (statSync(pkgPath, { throwIfNoEntry: false })?.isFile()) {
      try {
        return { dir, pkg: JSON.parse(readFileSync(pkgPath, 'utf8')) };
      } catch {
        return null;
      }
    }
    if (dir === rootAbs) return null;
    const parent = dirname(dir);
    if (parent === dir || !parent.startsWith(rootAbs)) return null;
    dir = parent;
  }
}

function dedupeHits(hits) {
  const seen = new Set();
  const out = [];
  for (const hit of hits) {
    if (!hit || seen.has(hit.abs)) continue;
    seen.add(hit.abs);
    out.push(hit);
  }
  return out;
}

function resolveBrowserRemapTargets(dir, targetVal, repoRoot, scanOpts, visited) {
  if (typeof targetVal !== 'string' || !targetVal.trim()) return [];
  if (targetVal.startsWith('node:') || OPAQUE_URL_SCHEME.test(targetVal)) return [];
  const hits = tryResolveRepoFiles(resolve(dir, targetVal), repoRoot, scanOpts, visited);
  if (hits.length > 0) return hits;
  if (!targetVal.startsWith('.') && !targetVal.startsWith('/')) {
    const relDir = relative(repoRoot, dir).replace(/\\/gu, '/');
    return [{
      abs: resolve(dir, 'package.json#browser'),
      rel: relDir ? `${relDir}/package.json#browser` : 'package.json#browser',
    }];
  }
  return [];
}

function findBrowserRemapsForHit(hit, repoRoot, scanOpts, visited) {
  const enclosing = findEnclosingPackageJson(dirname(hit.abs), repoRoot);
  const browser = enclosing?.pkg?.browser;
  if (!browser || typeof browser !== 'object' || Array.isArray(browser)) return [];
  const remapped = [];
  for (const [fromKey, toVal] of Object.entries(browser)) {
    if (!fromKey.startsWith('.') || typeof toVal !== 'string') continue;
    const matched = tryResolveDirectFile(resolve(enclosing.dir, fromKey), repoRoot);
    if (!matched || matched.abs !== hit.abs) continue;
    remapped.push(...resolveBrowserRemapTargets(enclosing.dir, toVal, repoRoot, scanOpts, visited));
  }
  return dedupeHits(remapped);
}

function tryResolveRepoFiles(base, repoRoot = REPO_ROOT, scanOpts = null, visited = new Set()) {
  if (visited.has(base)) return [];
  visited.add(base);
  const direct = tryResolveDirectFile(base, repoRoot);
  if (direct) {
    return dedupeHits([direct, ...findBrowserRemapsForHit(direct, repoRoot, scanOpts, visited)]);
  }
  if (statSync(base, { throwIfNoEntry: false })?.isDirectory()) {
    const pkgPath = resolve(base, 'package.json');
    if (statSync(pkgPath, { throwIfNoEntry: false })?.isFile()) {
      try {
        const pkg = JSON.parse(readFileSync(pkgPath, 'utf8'));
        const hits = [];
        const browserMap = (pkg?.browser && typeof pkg.browser === 'object' && !Array.isArray(pkg.browser))
          ? pkg.browser
          : null;
        for (const target of collectPackageRootTargets(pkg)) {
          const targetHits = tryResolveRepoFiles(resolve(base, target), repoRoot, scanOpts, visited);
          if (targetHits.length > 0) {
            hits.push(...targetHits);
          } else if (browserMap) {
            const normTarget = posix.normalize(target);
            for (const [fromKey, toVal] of Object.entries(browserMap)) {
              if (!fromKey.startsWith('.') || typeof toVal !== 'string') continue;
              if (posix.normalize(fromKey) === normTarget) {
                hits.push(...resolveBrowserRemapTargets(base, toVal, repoRoot, scanOpts, visited));
              }
            }
          }
        }
        if (hits.length > 0) return dedupeHits(hits);
      } catch { /* ignore malformed package.json */ }
    }
    for (const ext of SCANNED_INDEX_EXTS) {
      const abs = base + ext;
      if (statSync(abs, { throwIfNoEntry: false })?.isFile()) {
        const hit = { abs, rel: relative(repoRoot, abs).replace(/\\/gu, '/') };
        return dedupeHits([hit, ...findBrowserRemapsForHit(hit, repoRoot, scanOpts, visited)]);
      }
    }
  }
  return [];
}

export function resolveRepoModules(fromPath, specifier, repoRoot = REPO_ROOT, scanOpts = null) {
  const clean = stripSpecifierQuery(specifier);
  if (!clean) return [];
  if (clean.startsWith('/')) {
    return tryResolveRepoFiles(resolve(repoRoot, clean.slice(1)), repoRoot, scanOpts);
  }
  if (clean.startsWith('.')) {
    return tryResolveRepoFiles(resolve(repoRoot, dirname(fromPath), clean), repoRoot, scanOpts);
  }
  if (clean.startsWith('node:') || OPAQUE_URL_SCHEME.test(clean)) return [];
  const hits = [];
  const enclosing = findEnclosingPackageJson(dirname(resolve(repoRoot, fromPath)), repoRoot);
  const browser = enclosing?.pkg?.browser;
  if (browser && typeof browser === 'object' && !Array.isArray(browser) && Object.hasOwn(browser, clean)) {
    hits.push(...resolveBrowserRemapTargets(enclosing.dir, browser[clean], repoRoot, scanOpts, new Set()));
  }
  const baseDir = repoRoot === REPO_ROOT ? TS_BASE_DIR : (TS_BASE_URL ? resolve(repoRoot, TS_BASE_URL) : null);
  const pathsBase = baseDir ?? repoRoot;
  for (const [pattern, targets] of TS_PATHS) {
    const starIdx = pattern.indexOf('*');
    if (starIdx >= 0) {
      const prefix = pattern.slice(0, starIdx);
      const suffix = pattern.slice(starIdx + 1);
      if (clean.startsWith(prefix) && clean.endsWith(suffix) && clean.length >= prefix.length + suffix.length) {
        const matched = clean.slice(prefix.length, clean.length - suffix.length);
        for (const target of targets) {
          hits.push(...tryResolveRepoFiles(resolve(pathsBase, target.replace('*', matched)), repoRoot, scanOpts));
        }
      }
    } else if (clean === pattern) {
      for (const target of targets) {
        hits.push(...tryResolveRepoFiles(resolve(pathsBase, target), repoRoot, scanOpts));
      }
    }
  }
  if (baseDir) {
    hits.push(...tryResolveRepoFiles(resolve(baseDir, clean), repoRoot, scanOpts));
  }
  if (fromPath.endsWith('.mdx')) {
    hits.push(...tryResolveRepoFiles(resolve(repoRoot, dirname(fromPath), clean), repoRoot, scanOpts));
  }
  return dedupeHits(hits);
}

export function resolveRepoModule(fromPath, specifier, repoRoot = REPO_ROOT, scanOpts = null) {
  const hits = resolveRepoModules(fromPath, specifier, repoRoot, scanOpts);
  if (hits.length === 0) return null;
  const effectiveOpts = scanOpts ?? { repoRoot };
  return hits.find((hit) => !isScannedRepoSource(hit.abs, effectiveOpts)) ?? hits[0];
}

function isScannedModuleSpecifier(fromPath, specifier, scanOpts) {
  const hits = resolveRepoModules(fromPath, specifier, scanOpts?.repoRoot ?? REPO_ROOT, scanOpts);
  return hits.length > 0 && hits.every((hit) => isScannedRepoSource(hit.abs, scanOpts));
}

function isOutOfTreeCodeImport(fromPath, specifier, scanOpts) {
  const clean = stripSpecifierQuery(specifier);
  if (NON_CODE_ASSET_EXT.test(clean)) return false;
  const hits = resolveRepoModules(fromPath, specifier, scanOpts?.repoRoot ?? REPO_ROOT, scanOpts);
  return hits.some((hit) => {
    if (isScannedRepoSource(hit.abs, scanOpts)) return false;
    if (NON_CODE_ASSET_EXT.test(hit.rel)) return false;
    if (hit.rel === 'api/_compute/local-time.mjs') return false;
    if (SCANNED_GENERATED.has(hit.rel) && !fromPath.startsWith('src/')) return false;
    return true;
  });
}

function staticWorkerUrlSpec(argNode, fromPath, scanOpts) {
  const inner = argNode ? unwrapExpr(argNode) : null;
  if (!inner || !ts.isNewExpression(inner) || !inner.arguments || inner.arguments.length < 2) return null;
  if (!isIdentifierNamed(inner.expression, new Set(['URL']))) return null;
  const specArg = unwrapExpr(inner.arguments[0]);
  const baseArg = propAccessInfo(inner.arguments[1]);
  if (!specArg || !ts.isStringLiteralLike(specArg)) return null;
  if (!baseArg || baseArg.name !== 'url' || !isImportMeta(baseArg.receiver)) return null;
  const rel = stripSpecifierQuery(specArg.text);
  const repoRoot = scanOpts?.repoRoot ?? REPO_ROOT;
  const scanned = rel.startsWith('.') && /\.[cm]?[jt]sx?$/u.test(rel)
    && isScannedRepoSource(resolve(repoRoot, dirname(fromPath), rel), scanOpts);
  return { specifier: specArg.text, scanned };
}

function isDirectWorkerNewCallee(node) {
  const { node: wrapped, parent } = unwrappedParent(node);
  return Boolean(parent && ts.isNewExpression(parent) && parent.expression === wrapped);
}

function localXmlName(name, isNamespaced) {
  return isNamespaced && name.includes(':') ? name.slice(name.lastIndexOf(':') + 1) : name;
}

function stripXmlCdata(code) {
  return code.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/gu, '$1');
}

function isSafeNonScriptTag(expr, isNamespaced = false) {
  const inner = expr ? unwrapExpr(expr) : null;
  if (!inner) return false;
  if (ts.isStringLiteralLike(inner)) {
    const local = localXmlName(inner.text, isNamespaced).toLowerCase();
    return local !== 'script' && local !== 'iframe' && local !== 'object' && local !== 'embed';
  }
  if (ts.isConditionalExpression(inner)) {
    return isSafeNonScriptTag(inner.whenTrue, isNamespaced) && isSafeNonScriptTag(inner.whenFalse, isNamespaced);
  }
  return false;
}

function isSafeNonSrcdocAttrName(expr, isNamespaced = false) {
  const inner = expr ? unwrapExpr(expr) : null;
  if (!inner) return false;
  if (ts.isStringLiteralLike(inner)) {
    const local = localXmlName(inner.text, isNamespaced).toLowerCase();
    return local !== 'srcdoc' && !/^on[a-z]+$/u.test(local);
  }
  if (!isNamespaced && ts.isTemplateExpression(inner)) {
    const head = inner.head.text.toLowerCase();
    return head.length > 0 && !'srcdoc'.startsWith(head) && head !== 'o' && !head.startsWith('on');
  }
  if (ts.isConditionalExpression(inner)) {
    return isSafeNonSrcdocAttrName(inner.whenTrue, isNamespaced) && isSafeNonSrcdocAttrName(inner.whenFalse, isNamespaced);
  }
  return false;
}

function isDirectSafeServiceWorkerAccess(propNode) {
  const { node: wrapped, parent } = unwrappedParent(propNode);
  if (!parent) return false;
  if (ts.isPropertyAccessExpression(parent) && parent.expression === wrapped) {
    if (SAFE_SW_PROPS.has(parent.name.text)) return true;
    if (parent.name.text === 'register' && isDirectRequirePropCall(parent)) return true;
  }
  if (ts.isElementAccessExpression(parent) && parent.expression === wrapped && parent.argumentExpression) {
    const arg = unwrapExpr(parent.argumentExpression);
    if (arg && ts.isStringLiteralLike(arg)) {
      if (SAFE_SW_PROPS.has(arg.text)) return true;
      if (arg.text === 'register' && isDirectRequirePropCall(parent)) return true;
    }
  }
  return false;
}

function isSafeNonHtmlWriteReceiver(expr) {
  const prop = propAccessInfo(expr);
  if (!prop) return false;
  if ((prop.name === 'stdout' || prop.name === 'stderr') && isIdentifierNamed(prop.receiver, new Set(['process']))) {
    return true;
  }
  if (prop.name === 'sync' && isIdentifierNamed(prop.receiver, new Set(['PNG']))) {
    return true;
  }
  if (prop.name === 'clipboard' && isIdentifierNamed(prop.receiver, new Set(['navigator']))) {
    return true;
  }
  return false;
}

function isSafeDirectResponseUse(node) {
  if (isDirectWorkerNewCallee(node)) return true;
  const { node: wrapped, parent } = unwrappedParent(node);
  if (!parent) return false;
  if (ts.isTypeOfExpression(parent)) return true;
  if (ts.isBinaryExpression(parent) && parent.operatorToken.kind === ts.SyntaxKind.InstanceOfKeyword && parent.right === wrapped) {
    return true;
  }
  if (ts.isPropertyAccessExpression(parent) && parent.expression === wrapped
    && (parent.name.text === 'redirect' || parent.name.text === 'json' || parent.name.text === 'error')) {
    const { node: propWrapped, parent: callParent } = unwrappedParent(parent);
    if (!callParent || !ts.isCallExpression(callParent) || callParent.expression !== propWrapped) {
      return false;
    }
    if (parent.name.text === 'json' && callParent.arguments.length >= 2) {
      const ct = responseInitContentTypeStatus(callParent.arguments[1]);
      return ct === 'safe' || ct === 'default' || ct === 'missing';
    }
    return true;
  }
  return false;
}

function sensitivePropKind(key) {
  if (key === 'eval' || key === 'Function') return 'code-eval';
  if (WORKER_CTORS.has(key) || key === 'importScripts') return 'worker-load';
  if (DOM_CREATE_METHODS.has(key)) return 'dom-script-load';
  if (key === 'serviceWorker') return 'service-worker-load';
  if (key === 'Response' || HTTP_HEADER_METHODS.has(key)) return 'html-response';
  if (key === 'dangerouslySetInnerHTML' || key === 'srcdoc' || key === 'srcDoc'
    || key === 'write' || DOM_ATTR_METHODS.has(key) || DOM_HTML_WRITE_METHODS.has(key)) {
    return 'raw-html';
  }
  return 'indirect-loader';
}

function staticAstroTypeValue(typeAttr) {
  if (typeAttr.kind === 'quoted') {
    return (typeAttr.value ?? '').trim().toLowerCase().split(';')[0].trim();
  }
  if (typeAttr.kind === 'empty') return '';
  if (typeAttr.kind === 'expression' && typeAttr.value?.trim()) {
    const exprFile = ts.createSourceFile('type-attr.ts', `(${typeAttr.value})`, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
    const stmt = exprFile.statements[0];
    if (stmt && ts.isExpressionStatement(stmt)) {
      const val = staticStringExpr(stmt.expression);
      if (val !== null) return val.trim().toLowerCase().split(';')[0].trim();
    }
  }
  return null;
}

function isImportMapAstroScriptNode(node) {
  const attrs = node.attributes ?? [];
  const typeAttrs = attrs.filter((attr) => attr.kind !== 'spread' && attr.name.toLowerCase() === 'type');
  return typeAttrs.some((attr) => staticAstroTypeValue(attr) === 'importmap');
}

function isInertAstroScriptNode(node) {
  const attrs = node.attributes ?? [];
  if (attrs.some((attr) => attr.kind === 'spread')) return false;
  const typeAttrs = attrs.filter((attr) => attr.kind !== 'spread' && attr.name.toLowerCase() === 'type');
  if (typeAttrs.length !== 1) return false;
  const typeAttr = typeAttrs[0];
  if (typeAttr.kind !== 'quoted' && typeAttr.kind !== 'empty') return false;
  const baseType = (typeAttr.value ?? '').trim().toLowerCase().split(';')[0].trim();
  return Boolean(baseType && baseType !== 'module' && baseType !== 'importmap' && !JS_SCRIPT_MIME_TYPES.has(baseType));
}

async function astroParts(path, text) {
  const cleanText = text.replace(/^\uFEFF/u, '');
  if (!cleanText.trim()) {
    return {
      frontmatter: '',
      templateTsx: '',
      inlineScripts: [],
      externalScripts: [],
      importMaps: [],
    };
  }
  const { ast } = await parse(cleanText);
  const fm = ast.children.find((child) => child.type === 'frontmatter');
  const frontmatter = fm?.value ?? '';
  const buf = Buffer.from(cleanText, 'utf8');
  const templateStart = fm?.position?.end?.offset ?? 0;
  const blankRanges = [];
  const scriptNodes = [];
  const importMaps = [];

  const collectScripts = (node) => {
    if (!node) return;
    if (node.type === 'element' && node.name.toLowerCase() === 'script'
      && node.name[0] === node.name[0].toLowerCase()) {
      if (isImportMapAstroScriptNode(node)) {
        let code = '';
        for (const child of node.children ?? []) {
          code += child.value ?? '';
          if (child.position?.start && child.position?.end) {
            blankRanges.push([child.position.start.offset, child.position.end.offset]);
          }
        }
        const rawEl = (node.position?.start && node.position?.end)
          ? buf.subarray(node.position.start.offset, node.position.end.offset).toString('utf8')
          : `<${node.name} type="importmap">${code}</${node.name}>`;
        importMaps.push(preserveSource(rawEl));
      } else if (!isInertAstroScriptNode(node)) {
        let code = '';
        for (const child of node.children ?? []) {
          code += child.value ?? '';
          if (child.position?.start && child.position?.end) {
            blankRanges.push([child.position.start.offset, child.position.end.offset]);
          }
        }
        scriptNodes.push({
          name: node.name,
          attrCount: (node.attributes ?? []).length,
          code: stripXmlCdata(code),
        });
      }
    }
    for (const child of node.children ?? []) collectScripts(child);
  };
  collectScripts(ast);

  const templateBuf = Buffer.from(buf.subarray(templateStart));
  for (const [start, end] of blankRanges) {
    const s = Math.max(0, start - templateStart);
    const e = Math.min(templateBuf.length, end - templateStart);
    for (let i = s; i < e; i += 1) {
      if (templateBuf[i] !== 0x0a && templateBuf[i] !== 0x0d) templateBuf[i] = 0x20;
    }
  }
  const template = templateBuf.toString('utf8');
  const { code: templateTsx } = await convertToTSX(template, { filename: path });

  const transformedScripts = (scriptNodes.length > 0 || /<script\b/iu.test(template))
    ? ((await transform(cleanText, { filename: path })).scripts ?? [])
    : [];
  const bundledInlineCounts = new Map();
  const externalScripts = [];
  for (const script of transformedScripts) {
    if (script.type === 'inline' && script.code?.trim()) {
      bundledInlineCounts.set(script.code, (bundledInlineCounts.get(script.code) ?? 0) + 1);
    } else if (script.type === 'external' && script.src) {
      externalScripts.push(script.src);
    }
  }
  const inlineScripts = [];
  for (const node of scriptNodes) {
    if (!node.code.trim()) continue;
    const count = bundledInlineCounts.get(node.code) ?? 0;
    const bundled = node.name === 'script' && node.attrCount === 0 && count > 0;
    if (bundled) bundledInlineCounts.set(node.code, count - 1);
    inlineScripts.push({ code: node.code, bundled });
  }
  for (const [code, remaining] of bundledInlineCounts) {
    for (let i = 0; i < remaining; i += 1) {
      inlineScripts.push({ code, bundled: true });
    }
  }
  return { frontmatter, templateTsx, inlineScripts, externalScripts, importMaps };
}

/** The TypeScript/JS code to parse for a file: TSX from @astrojs/compiler for .astro, JSX from @mdx-js/mdx for .mdx, or the raw source. */
export async function codeOf(path, text) {
  if (path.endsWith('.astro')) {
    const cleanText = text.replace(/^\uFEFF/u, '');
    if (!cleanText.trim()) return '';
    const { code } = await convertToTSX(cleanText, { filename: path });
    return code;
  }
  if (path.endsWith('.mdx')) {
    const { frontmatter, content } = parseFrontmatter(text, { frontmatter: 'empty-with-lines' });
    const compiled = String(compileSync(content, { jsx: true }));
    if (typeof frontmatter?.layout === 'string' && frontmatter.layout.trim()) {
      return `import __astro_layout_component__ from ${JSON.stringify(frontmatter.layout)};\n${compiled}`;
    }
    return compiled;
  }
  return text;
}

function scriptKind(path) {
  if (path.endsWith('.astro') || /\.tsx$/u.test(path)) return ts.ScriptKind.TSX;
  if (path.endsWith('.mdx') || /\.jsx$/u.test(path)) return ts.ScriptKind.JSX;
  if (/\.[cm]?js$/u.test(path)) return ts.ScriptKind.JS;
  return ts.ScriptKind.TS;
}

function unwrapExpr(expr) {
  let cur = expr;
  while (cur && (ts.isParenthesizedExpression(cur) || ts.isAsExpression(cur)
    || ts.isSatisfiesExpression(cur) || ts.isNonNullExpression(cur)
    || ts.isTypeAssertionExpression(cur))) {
    cur = cur.expression;
  }
  return cur;
}

function unwrappedParent(node) {
  let cur = node;
  while (cur.parent && (ts.isParenthesizedExpression(cur.parent) || ts.isAsExpression(cur.parent)
    || ts.isSatisfiesExpression(cur.parent) || ts.isNonNullExpression(cur.parent)
    || ts.isTypeAssertionExpression(cur.parent))) {
    cur = cur.parent;
  }
  return { node: cur, parent: cur.parent };
}

function propAccessInfo(expr) {
  const inner = unwrapExpr(expr);
  if (!inner) return null;
  if (ts.isPropertyAccessExpression(inner)) {
    return { receiver: inner.expression, name: inner.name.text };
  }
  if (ts.isElementAccessExpression(inner) && inner.argumentExpression) {
    const arg = unwrapExpr(inner.argumentExpression);
    if (arg && ts.isStringLiteralLike(arg)) return { receiver: inner.expression, name: arg.text };
  }
  return null;
}

function isAmbient(node) {
  return Boolean(
    ts.canHaveModifiers(node) && ts.getModifiers(node)?.some((m) => m.kind === ts.SyntaxKind.DeclareKeyword),
  );
}

function isIdentifierNamed(expr, names) {
  const inner = unwrapExpr(expr);
  return Boolean(inner && ts.isIdentifier(inner) && names.has(inner.text));
}

function isImportMeta(expr) {
  const inner = unwrapExpr(expr);
  return Boolean(inner && ts.isMetaProperty(inner)
    && inner.keywordToken === ts.SyntaxKind.ImportKeyword && inner.name.text === 'meta');
}

function isImportMetaUrl(expr) {
  const prop = expr ? propAccessInfo(expr) : null;
  return Boolean(prop && prop.name === 'url' && isImportMeta(prop.receiver));
}

function isDirectRequireReceiver(expr) {
  const inner = unwrapExpr(expr);
  return Boolean(inner && ts.isIdentifier(inner)
    && (inner.text === 'module' || inner.text === 'globalThis' || inner.text === 'global'));
}

function isDirectCreateRequireCall(callNode) {
  if (!isImportMetaUrl(callNode.arguments?.[0])) return false;
  const { node: wrapped, parent } = unwrappedParent(callNode);
  if (parent && ts.isVariableDeclaration(parent) && parent.initializer === wrapped
    && ts.isIdentifier(parent.name) && parent.name.text === 'require'
    && parent.parent && ts.isVariableDeclarationList(parent.parent)
    && Boolean(parent.parent.flags & ts.NodeFlags.Const)) {
    return true;
  }
  if (parent && ts.isCallExpression(parent) && parent.expression === wrapped) return true;
  return false;
}

function isDirectRequireCallee(expr) {
  const inner = unwrapExpr(expr);
  if (!inner) return false;
  if (ts.isIdentifier(inner) && inner.text === 'require') return true;
  const prop = propAccessInfo(inner);
  if (prop && prop.name === 'require' && isDirectRequireReceiver(prop.receiver)) return true;
  if (ts.isCallExpression(inner)) {
    const callee = unwrapExpr(inner.expression);
    if (callee && ts.isIdentifier(callee) && callee.text === 'createRequire') return true;
  }
  return false;
}

function isDirectRequirePropCall(node) {
  const { node: wrapped, parent } = unwrappedParent(node);
  return Boolean(parent && ts.isCallExpression(parent) && parent.expression === wrapped);
}

const JS_SCRIPT_MIME_TYPES = new Set([
  '',
  'application/ecmascript',
  'application/javascript',
  'application/x-ecmascript',
  'application/x-javascript',
  'text/ecmascript',
  'text/javascript',
  'text/javascript1.0',
  'text/javascript1.1',
  'text/javascript1.2',
  'text/javascript1.3',
  'text/javascript1.4',
  'text/javascript1.5',
  'text/jscript',
  'text/livescript',
  'text/x-ecmascript',
  'text/x-javascript',
]);

const JS_URL_SCHEME = /^[\u0000-\u0020]*j[\t\n\r]*a[\t\n\r]*v[\t\n\r]*a[\t\n\r]*s[\t\n\r]*c[\t\n\r]*r[\t\n\r]*i[\t\n\r]*p[\t\n\r]*t[\t\n\r]*:/iu;
const DATA_URL_SCHEME = /^[\u0000-\u0020]*d[\t\n\r]*a[\t\n\r]*t[\t\n\r]*a[\t\n\r]*:/iu;
const VDOM_MODULES = new Set([
  'preact',
  'preact/compat',
  'preact/jsx-runtime',
  'preact/jsx-dev-runtime',
  'react',
  'react/jsx-runtime',
  'react/jsx-dev-runtime',
]);
const VDOM_FACTORY_NAMES = new Set(['h', 'createElement', 'jsx', 'jsxs', 'jsxDEV']);

function decodeDataUrl(rawUrl) {
  if (!DATA_URL_SCHEME.test(rawUrl)) return null;
  const rest = rawUrl.replace(DATA_URL_SCHEME, '');
  const commaIdx = rest.indexOf(',');
  if (commaIdx < 0) return null;
  const meta = rest.slice(0, commaIdx);
  const payload = rest.slice(commaIdx + 1);
  const isBase64 = /(?:^|;)base64(?:$|;)/iu.test(meta);
  const mime = meta.split(';')[0].trim().toLowerCase();
  let text = '';
  if (isBase64) {
    try {
      text = Buffer.from(payload.replace(/\s+/gu, ''), 'base64').toString('utf8');
    } catch {
      text = payload;
    }
  } else {
    try {
      text = decodeURIComponent(payload);
    } catch {
      text = payload;
    }
  }
  return { mime, text };
}

function isEmbeddedDocAttrForTag(lowerTag, lowerAttr) {
  return ((lowerTag === 'iframe' || lowerTag === 'embed') && lowerAttr === 'src')
    || (lowerTag === 'object' && lowerAttr === 'data');
}

const SAFE_NON_HTML_MIME_TYPES = new Set([
  'application/feed+json',
  'application/json',
  'application/problem+json',
  'application/ld+json',
  'application/octet-stream',
  'application/pdf',
  'text/plain',
  'text/markdown',
  'text/calendar',
  'text/csv',
  'text/css',
  'text/event-stream',
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/avif',
  'image/gif',
  'image/x-icon',
  'font/woff2',
]);

function isJsUrlAttrName(lowerName) {
  return lowerName === 'href'
    || lowerName === 'xlink:href'
    || lowerName === 'xlinkhref'
    || lowerName === 'action'
    || lowerName === 'formaction';
}

function staticStringExpr(expr) {
  const inner = expr ? unwrapExpr(expr) : null;
  if (!inner) return null;
  if (ts.isStringLiteralLike(inner)) return inner.text;
  if (ts.isBinaryExpression(inner) && inner.operatorToken.kind === ts.SyntaxKind.PlusToken) {
    const left = staticStringExpr(inner.left);
    const right = staticStringExpr(inner.right);
    return (left !== null && right !== null) ? left + right : null;
  }
  return null;
}

const MAX_EXPR_BRANCHES = 32;

function isNullishOrFalseExpr(expr) {
  const inner = expr ? unwrapExpr(expr) : null;
  if (!inner) return true;
  return inner.kind === ts.SyntaxKind.NullKeyword
    || inner.kind === ts.SyntaxKind.UndefinedKeyword
    || inner.kind === ts.SyntaxKind.FalseKeyword
    || (ts.isIdentifier(inner) && inner.text === 'undefined');
}

function combineStringLists(left, right) {
  if (left.length * right.length > MAX_EXPR_BRANCHES) return null;
  const out = [];
  for (const a of left) {
    for (const b of right) {
      out.push(a + b);
    }
  }
  return out;
}

function collectExprBranches(expr, out = [], depth = 0) {
  const inner = expr ? unwrapExpr(expr) : null;
  if (!inner || out.length >= MAX_EXPR_BRANCHES) return out;
  if (depth >= 8) {
    out.push(inner);
    return out;
  }
  if (ts.isConditionalExpression(inner)) {
    collectExprBranches(inner.whenTrue, out, depth + 1);
    collectExprBranches(inner.whenFalse, out, depth + 1);
    return out;
  }
  if (ts.isBinaryExpression(inner)) {
    const op = inner.operatorToken.kind;
    if (op === ts.SyntaxKind.BarBarToken || op === ts.SyntaxKind.QuestionQuestionToken) {
      collectExprBranches(inner.left, out, depth + 1);
      collectExprBranches(inner.right, out, depth + 1);
      return out;
    }
    if (op === ts.SyntaxKind.AmpersandAmpersandToken || op === ts.SyntaxKind.CommaToken) {
      collectExprBranches(inner.right, out, depth + 1);
      return out;
    }
  }
  out.push(inner);
  return out;
}

function staticStringValues(expr, depth = 0) {
  const inner = expr ? unwrapExpr(expr) : null;
  if (!inner || depth > 8) return null;
  if (ts.isStringLiteralLike(inner)) return [inner.text];
  if (ts.isTemplateExpression(inner)) {
    let acc = [inner.head.text];
    for (const span of inner.templateSpans) {
      const part = staticStringValues(span.expression, depth + 1);
      if (part === null) return null;
      acc = combineStringLists(acc, part.map((s) => s + span.literal.text));
      if (acc === null) return null;
    }
    return acc;
  }
  if (ts.isBinaryExpression(inner)) {
    const op = inner.operatorToken.kind;
    if (op === ts.SyntaxKind.PlusToken) {
      const left = staticStringValues(inner.left, depth + 1);
      const right = staticStringValues(inner.right, depth + 1);
      return (left !== null && right !== null) ? combineStringLists(left, right) : null;
    }
    if (op === ts.SyntaxKind.BarBarToken || op === ts.SyntaxKind.QuestionQuestionToken) {
      const left = staticStringValues(inner.left, depth + 1);
      const right = staticStringValues(inner.right, depth + 1);
      if (left === null || right === null) return null;
      const merged = [...left, ...right];
      return merged.length <= MAX_EXPR_BRANCHES ? merged : null;
    }
    if (op === ts.SyntaxKind.AmpersandAmpersandToken || op === ts.SyntaxKind.CommaToken) {
      return staticStringValues(inner.right, depth + 1);
    }
  }
  if (ts.isConditionalExpression(inner)) {
    const a = staticStringValues(inner.whenTrue, depth + 1);
    const b = staticStringValues(inner.whenFalse, depth + 1);
    if (a === null || b === null) return null;
    const merged = [...a, ...b];
    return merged.length <= MAX_EXPR_BRANCHES ? merged : null;
  }
  if (ts.isCallExpression(inner)) {
    const prop = propAccessInfo(inner.expression);
    if (prop && prop.name === 'concat') {
      let acc = staticStringValues(prop.receiver, depth + 1);
      if (acc === null) return null;
      for (const arg of inner.arguments) {
        const part = staticStringValues(arg, depth + 1);
        if (part === null) return null;
        acc = combineStringLists(acc, part);
        if (acc === null) return null;
      }
      return acc;
    }
  }
  return null;
}

function staticStringHeads(expr, depth = 0) {
  const inner = expr ? unwrapExpr(expr) : null;
  if (!inner || depth > 8) return [];
  if (ts.isStringLiteralLike(inner)) return [inner.text];
  if (ts.isTemplateExpression(inner)) {
    let acc = [inner.head.text];
    for (const span of inner.templateSpans) {
      const part = staticStringValues(span.expression, depth + 1);
      if (part !== null) {
        const next = combineStringLists(acc, part.map((s) => s + span.literal.text));
        if (next === null) break;
        acc = next;
      } else {
        const partHeads = staticStringHeads(span.expression, depth + 1);
        if (partHeads.length > 0) {
          const next = combineStringLists(acc, partHeads);
          if (next !== null) acc = next;
        }
        break;
      }
    }
    return acc.filter((s) => s.length > 0);
  }
  if (ts.isBinaryExpression(inner)) {
    const op = inner.operatorToken.kind;
    if (op === ts.SyntaxKind.PlusToken) {
      const leftFull = staticStringValues(inner.left, depth + 1);
      if (leftFull !== null) {
        const rightHeads = staticStringHeads(inner.right, depth + 1);
        if (rightHeads.length > 0) {
          const combined = combineStringLists(leftFull, rightHeads);
          if (combined !== null) return combined;
        }
        return leftFull;
      }
      return staticStringHeads(inner.left, depth + 1);
    }
    if (op === ts.SyntaxKind.BarBarToken || op === ts.SyntaxKind.QuestionQuestionToken) {
      return [
        ...staticStringHeads(inner.left, depth + 1),
        ...staticStringHeads(inner.right, depth + 1),
      ].slice(0, MAX_EXPR_BRANCHES);
    }
    if (op === ts.SyntaxKind.AmpersandAmpersandToken || op === ts.SyntaxKind.CommaToken) {
      return staticStringHeads(inner.right, depth + 1);
    }
  }
  if (ts.isConditionalExpression(inner)) {
    return [
      ...staticStringHeads(inner.whenTrue, depth + 1),
      ...staticStringHeads(inner.whenFalse, depth + 1),
    ].slice(0, MAX_EXPR_BRANCHES);
  }
  if (ts.isCallExpression(inner)) {
    const prop = propAccessInfo(inner.expression);
    if (prop && prop.name === 'concat') {
      const base = staticStringValues(prop.receiver, depth + 1);
      if (base !== null) {
        let acc = base;
        for (const arg of inner.arguments) {
          const part = staticStringValues(arg, depth + 1);
          if (part !== null) {
            const next = combineStringLists(acc, part);
            if (next === null) break;
            acc = next;
          } else {
            const partHeads = staticStringHeads(arg, depth + 1);
            if (partHeads.length > 0) {
              const next = combineStringLists(acc, partHeads);
              if (next !== null) acc = next;
            }
            break;
          }
        }
        return acc;
      }
      return staticStringHeads(prop.receiver, depth + 1);
    }
  }
  return [];
}

function isXmlMimeType(mime) {
  return mime === 'application/xml' || mime === 'text/xml' || mime.endsWith('+xml');
}

function mimeKind(rawValue) {
  const mime = rawValue.split(';')[0].trim().toLowerCase();
  if (SAFE_NON_HTML_MIME_TYPES.has(mime)) return 'safe';
  if (mime !== '' && JS_SCRIPT_MIME_TYPES.has(mime)) return 'js';
  if (isXmlMimeType(mime)) return 'xml';
  return 'html';
}

function headersObjectContentTypeStatus(headersExpr) {
  const inner = headersExpr ? unwrapExpr(headersExpr) : null;
  if (!inner) return 'unknown';
  if (ts.isNewExpression(inner) && isIdentifierNamed(inner.expression, new Set(['Headers']))) {
    return inner.arguments?.[0] ? headersObjectContentTypeStatus(inner.arguments[0]) : 'missing';
  }
  if (ts.isObjectLiteralExpression(inner)) {
    let status = 'missing';
    let seenContentType = false;
    for (const prop of inner.properties) {
      if (ts.isSpreadAssignment(prop)) {
        return 'unknown';
      } else if (ts.isPropertyAssignment(prop)) {
        const key = staticPropKey(prop.name);
        if (key === null || key === '__proto__') return 'unknown';
        if (key.toLowerCase() === 'content-type') {
          if (seenContentType) return 'unknown';
          seenContentType = true;
          const val = staticStringExpr(prop.initializer);
          status = val !== null ? mimeKind(val) : 'unknown';
        }
      } else if (ts.isShorthandPropertyAssignment(prop)) {
        if (prop.name.text.toLowerCase() === 'content-type' || prop.name.text === '__proto__') return 'unknown';
      } else {
        return 'unknown';
      }
    }
    return status;
  }
  if (ts.isArrayLiteralExpression(inner)) {
    let status = 'missing';
    let seenContentType = false;
    for (const el of inner.elements) {
      if (ts.isSpreadElement(el)) return 'unknown';
      const pair = unwrapExpr(el);
      if (!pair || !ts.isArrayLiteralExpression(pair) || pair.elements.length !== 2) return 'unknown';
      const key = staticStringExpr(pair.elements[0]);
      if (key === null) return 'unknown';
      if (key.toLowerCase() === 'content-type') {
        if (seenContentType) return 'unknown';
        seenContentType = true;
        const val = staticStringExpr(pair.elements[1]);
        status = val !== null ? mimeKind(val) : 'unknown';
      }
    }
    return status;
  }
  return 'unknown';
}

function responseInitContentTypeStatus(initArg) {
  if (!initArg) return 'default';
  const inner = unwrapExpr(initArg);
  if (!inner) return 'unknown';
  if (ts.isObjectLiteralExpression(inner)) {
    let headersProp = null;
    let hasUnknown = false;
    for (const prop of inner.properties) {
      if (ts.isSpreadAssignment(prop)) {
        hasUnknown = true;
        headersProp = null;
      } else if (ts.isPropertyAssignment(prop)) {
        const key = staticPropKey(prop.name);
        if (key === null || key === '__proto__') {
          hasUnknown = true;
          headersProp = null;
        } else if (key === 'headers') {
          headersProp = prop.initializer;
          hasUnknown = false;
        }
      } else if (ts.isShorthandPropertyAssignment(prop)) {
        if (prop.name.text === 'headers' || prop.name.text === '__proto__') {
          hasUnknown = true;
          headersProp = null;
        }
      } else {
        hasUnknown = true;
        headersProp = null;
      }
    }
    if (headersProp) return headersObjectContentTypeStatus(headersProp);
    return hasUnknown ? 'unknown' : 'default';
  }
  return 'unknown';
}

function isEmptyResponseBody(expr) {
  if (!expr) return true;
  const inner = unwrapExpr(expr);
  if (!inner) return true;
  if (inner.kind === ts.SyntaxKind.NullKeyword
    || inner.kind === ts.SyntaxKind.UndefinedKeyword
    || (ts.isIdentifier(inner) && inner.text === 'undefined')) {
    return true;
  }
  return staticStringExpr(inner) === '';
}

function isJsonStringifyCall(expr) {
  const inner = expr ? unwrapExpr(expr) : null;
  if (!inner || !ts.isCallExpression(inner)) return false;
  const prop = propAccessInfo(unwrapExpr(inner.expression));
  return Boolean(prop && prop.name === 'stringify' && isIdentifierNamed(prop.receiver, new Set(['JSON'])));
}

const NODE_HTTP_MODULES = new Set(['http', 'node:http', 'https', 'node:https']);
const NODE_FS_MODULES = new Set(['fs', 'node:fs']);

function unwrapParens(node) {
  let cur = node;
  while (cur) {
    if (ts.isParenthesizedExpression(cur) || ts.isNonNullExpression(cur)) {
      cur = cur.expression;
    } else {
      break;
    }
  }
  return cur;
}

function collectPatternNames(pattern, out) {
  if (!pattern) return;
  if (ts.isIdentifier(pattern)) {
    out.push(pattern.text);
  } else if (ts.isObjectBindingPattern(pattern) || ts.isArrayBindingPattern(pattern)) {
    for (const el of pattern.elements) {
      if (ts.isBindingElement(el)) collectPatternNames(el.name, out);
    }
  } else if (ts.isObjectLiteralExpression(pattern)) {
    for (const prop of pattern.properties) {
      if (ts.isShorthandPropertyAssignment(prop)) out.push(prop.name.text);
      else if (ts.isPropertyAssignment(prop)) collectPatternNames(prop.initializer, out);
      else if (ts.isSpreadAssignment(prop)) collectPatternNames(prop.expression, out);
    }
  } else if (ts.isArrayLiteralExpression(pattern)) {
    for (const el of pattern.elements) collectPatternNames(el, out);
  } else if (ts.isBinaryExpression(pattern) && pattern.operatorToken.kind === ts.SyntaxKind.EqualsToken) {
    collectPatternNames(pattern.left, out);
  }
}

function collectReassignedNames(source) {
  const reassignedNames = new Set();
  const walk = (node) => {
    if (ts.isBinaryExpression(node) && ASSIGN_OPS.has(node.operatorToken.kind)) {
      const names = [];
      collectPatternNames(node.left, names);
      for (const n of names) reassignedNames.add(n);
    } else if ((ts.isForInStatement(node) || ts.isForOfStatement(node)) && !ts.isVariableDeclarationList(node.initializer)) {
      const names = [];
      collectPatternNames(node.initializer, names);
      for (const n of names) reassignedNames.add(n);
    }
    ts.forEachChild(node, walk);
  };
  walk(source);
  return reassignedNames;
}

function collectSafeStreamReceivers(source) {
  const reassignedNames = collectReassignedNames(source);

  const fileScope = new Map();
  const clientRequestTypes = new Set();
  const writeStreamTypes = new Set();
  for (const stmt of source.statements) {
    if (!ts.isImportDeclaration(stmt) || !ts.isStringLiteralLike(stmt.moduleSpecifier)) continue;
    const mod = stmt.moduleSpecifier.text;
    const isHttp = NODE_HTTP_MODULES.has(mod);
    const isFs = NODE_FS_MODULES.has(mod);
    if (!isHttp && !isFs) continue;
    const clause = stmt.importClause;
    if (!clause) continue;
    if (isHttp) {
      const nsKind = clause.isTypeOnly ? 'http-type-ns' : 'http-ns';
      if (clause.name) fileScope.set(clause.name.text, nsKind);
      if (clause.namedBindings && ts.isNamespaceImport(clause.namedBindings)) {
        fileScope.set(clause.namedBindings.name.text, nsKind);
      } else if (clause.namedBindings && ts.isNamedImports(clause.namedBindings)) {
        for (const el of clause.namedBindings.elements) {
          const imported = el.propertyName ? el.propertyName.text : el.name.text;
          const local = el.name.text;
          if (imported === 'ClientRequest') {
            clientRequestTypes.add(local);
          } else if (!clause.isTypeOnly && !el.isTypeOnly && (imported === 'request' || imported === 'get')) {
            fileScope.set(local, 'http-fn');
          }
        }
      }
    } else if (isFs) {
      const nsKind = clause.isTypeOnly ? 'fs-type-ns' : 'fs-ns';
      if (clause.name) fileScope.set(clause.name.text, nsKind);
      if (clause.namedBindings && ts.isNamespaceImport(clause.namedBindings)) {
        fileScope.set(clause.namedBindings.name.text, nsKind);
      } else if (clause.namedBindings && ts.isNamedImports(clause.namedBindings)) {
        for (const el of clause.namedBindings.elements) {
          const imported = el.propertyName ? el.propertyName.text : el.name.text;
          const local = el.name.text;
          if (imported === 'WriteStream') {
            writeStreamTypes.add(local);
          } else if (!clause.isTypeOnly && !el.isTypeOnly && imported === 'createWriteStream') {
            fileScope.set(local, 'fs-cws-fn');
          }
        }
      }
    }
  }

  const clientReqReceivers = new Set();
  const writeStreamReceivers = new Set();
  const imageReceivers = new Set();
  const nonHttpSendReceivers = new Set();
  const httpRespReceivers = new Set();
  const embeddedDocReceivers = new Map();

  const scopes = [fileScope];
  const lookup = (name) => {
    for (let i = scopes.length - 1; i >= 0; i -= 1) {
      if (scopes[i].has(name)) return scopes[i].get(name);
    }
    return null;
  };
  const isNsExpr = (expr, nsKind) => {
    const inner = unwrapParens(expr);
    if (!inner) return false;
    if (ts.isIdentifier(inner)) return lookup(inner.text) === nsKind;
    if (ts.isConditionalExpression(inner)) return isNsExpr(inner.whenTrue, nsKind) && isNsExpr(inner.whenFalse, nsKind);
    return false;
  };
  const NON_HTTP_SEND_TYPES = new Set([
    'WebSocket', 'XMLHttpRequest', 'MessagePort', 'BroadcastChannel', 'RTCDataChannel',
  ]);
  const HTTP_RESP_TYPES = new Set([
    'ServerResponse', 'Http2ServerResponse', 'VercelResponse', 'NextApiResponse', 'ExpressResponse',
  ]);
  const isSimpleNamedType = (typeNode, names) => {
    if (!typeNode) return false;
    if (ts.isParenthesizedTypeNode(typeNode)) return isSimpleNamedType(typeNode.type, names);
    if (ts.isTypeReferenceNode(typeNode)) {
      if (ts.isIdentifier(typeNode.typeName)) return names.has(typeNode.typeName.text);
      if (ts.isQualifiedName(typeNode.typeName)) return names.has(typeNode.typeName.right.text);
    }
    return false;
  };
  const isNonHttpSendExpr = (expr) => {
    const inner = unwrapParens(expr);
    if (!inner) return false;
    if (ts.isIdentifier(inner)) return lookup(inner.text) === 'non-http-send';
    if (ts.isNewExpression(inner) && isIdentifierNamed(inner.expression, NON_HTTP_SEND_TYPES)) return true;
    if (ts.isConditionalExpression(inner)) return isNonHttpSendExpr(inner.whenTrue) && isNonHttpSendExpr(inner.whenFalse);
    return false;
  };
  const isHttpRespExpr = (expr) => {
    const inner = unwrapExpr(expr);
    if (!inner) return false;
    if (ts.isIdentifier(inner)) {
      const k = lookup(inner.text);
      return k === 'http-resp' || (k === null && RESPONSE_RECEIVER_NAMES.has(inner.text));
    }
    if (ts.isCallExpression(inner)) {
      const calleeProp = propAccessInfo(inner.expression);
      if (!calleeProp) return false;
      if (RESPONSE_CHAIN_METHODS.has(calleeProp.name)) return true;
      return isHttpRespExpr(calleeProp.receiver);
    }
    if (ts.isConditionalExpression(inner)) return isHttpRespExpr(inner.whenTrue) || isHttpRespExpr(inner.whenFalse);
    return false;
  };
  const isImageExpr = (expr) => {
    const inner = unwrapParens(expr);
    if (!inner) return false;
    if (ts.isIdentifier(inner)) return lookup(inner.text) === 'dom-image';
    if (ts.isNewExpression(inner) && isIdentifierNamed(inner.expression, new Set(['Image']))) return true;
    if (ts.isCallExpression(inner)) {
      const prop = propAccessInfo(inner.expression);
      if (prop && prop.name === 'createElement' && inner.arguments.length >= 1) {
        const tag = staticStringExpr(inner.arguments[0]);
        return tag !== null && tag.toLowerCase() === 'img';
      }
    }
    if (ts.isConditionalExpression(inner)) return isImageExpr(inner.whenTrue) && isImageExpr(inner.whenFalse);
    return false;
  };
  const EMBED_TYPE_TO_TAG = new Map([
    ['HTMLIFrameElement', 'iframe'],
    ['HTMLObjectElement', 'object'],
    ['HTMLEmbedElement', 'embed'],
  ]);
  const embeddedDocTagOfType = (typeNode) => {
    if (!typeNode) return null;
    if (ts.isParenthesizedTypeNode(typeNode)) return embeddedDocTagOfType(typeNode.type);
    if (ts.isUnionTypeNode(typeNode) || ts.isIntersectionTypeNode(typeNode)) {
      for (const m of typeNode.types) {
        const hit = embeddedDocTagOfType(m);
        if (hit) return hit;
      }
      return null;
    }
    if (ts.isTypeReferenceNode(typeNode)) {
      const tn = typeNode.typeName;
      if (ts.isIdentifier(tn)) return EMBED_TYPE_TO_TAG.get(tn.text) ?? null;
      if (ts.isQualifiedName(tn)) return EMBED_TYPE_TO_TAG.get(tn.right.text) ?? null;
    }
    return null;
  };
  const embeddedDocRefTagOfType = (typeNode) => {
    if (!typeNode) return null;
    if (ts.isParenthesizedTypeNode(typeNode)) return embeddedDocRefTagOfType(typeNode.type);
    if (ts.isTypeReferenceNode(typeNode) && typeNode.typeArguments?.length) {
      const tn = typeNode.typeName;
      const name = ts.isIdentifier(tn) ? tn.text : (ts.isQualifiedName(tn) ? tn.right.text : '');
      if (name === 'RefObject' || name === 'MutableRefObject' || name === 'Ref') {
        return embeddedDocTagOfType(typeNode.typeArguments[0]);
      }
    }
    return null;
  };
  const embeddedDocTagOfSelector = (sel) => {
    for (const part of sel.split(',')) {
      const m = /(?:^|[\s>+~])(iframe|object|embed)(?:[#.\[:]|$)/iu.exec(part.trim());
      if (m) return m[1].toLowerCase();
    }
    return null;
  };
  const embeddedDocRefTagOfExpr = (expr) => {
    const inner = unwrapParens(expr);
    if (!inner || !ts.isCallExpression(inner)) return null;
    const callee = unwrapParens(inner.expression);
    const name = callee && ts.isIdentifier(callee) ? callee.text : propAccessInfo(callee)?.name;
    if ((name === 'useRef' || name === 'createRef') && inner.typeArguments?.length) {
      return embeddedDocTagOfType(inner.typeArguments[0]);
    }
    return null;
  };
  const embeddedDocTagOfExpr = (expr) => {
    if (!expr) return null;
    if (ts.isParenthesizedExpression(expr) || ts.isNonNullExpression(expr)) {
      return embeddedDocTagOfExpr(expr.expression);
    }
    if (ts.isAsExpression(expr) || ts.isTypeAssertionExpression(expr)) {
      return embeddedDocTagOfType(expr.type) ?? embeddedDocTagOfExpr(expr.expression);
    }
    if (ts.isSatisfiesExpression(expr)) {
      return embeddedDocTagOfExpr(expr.expression);
    }
    if (ts.isIdentifier(expr)) {
      const k = lookup(expr.text);
      if (k && k.startsWith('embed-')) return k.slice(6);
      return null;
    }
    if (ts.isPropertyAccessExpression(expr) && expr.name.text === 'current') {
      const base = unwrapParens(expr.expression);
      if (base && ts.isIdentifier(base)) {
        const k = lookup(base.text);
        if (k && k.startsWith('embed-ref-')) return k.slice(10);
      }
      return null;
    }
    if (ts.isCallExpression(expr)) {
      const prop = propAccessInfo(expr.expression);
      if (prop && DOM_CREATE_METHODS.has(prop.name)) {
        const isNs = prop.name === 'createElementNS';
        const tagLit = expr.arguments[isNs ? 1 : 0] ? staticStringExpr(expr.arguments[isNs ? 1 : 0]) : null;
        if (tagLit !== null) {
          const local = localXmlName(tagLit, isNs).toLowerCase();
          if (local === 'iframe' || local === 'object' || local === 'embed') return local;
        }
      } else if (prop && (prop.name === 'querySelector' || prop.name === 'closest')) {
        const typeHit = expr.typeArguments?.[0] ? embeddedDocTagOfType(expr.typeArguments[0]) : null;
        if (typeHit) return typeHit;
        const selLit = expr.arguments[0] ? staticStringExpr(expr.arguments[0]) : null;
        if (selLit !== null) return embeddedDocTagOfSelector(selLit);
      }
      return null;
    }
    if (ts.isElementAccessExpression(expr)) {
      const base = unwrapParens(expr.expression);
      if (base && ts.isCallExpression(base)) {
        const prop = propAccessInfo(base.expression);
        if (prop && prop.name === 'getElementsByTagName') {
          const tagLit = base.arguments[0] ? staticStringExpr(base.arguments[0]) : null;
          if (tagLit !== null) {
            const lower = tagLit.toLowerCase();
            if (lower === 'iframe' || lower === 'object' || lower === 'embed') return lower;
          }
        } else if (prop && prop.name === 'querySelectorAll') {
          const typeHit = base.typeArguments?.[0] ? embeddedDocTagOfType(base.typeArguments[0]) : null;
          if (typeHit) return typeHit;
          const selLit = base.arguments[0] ? staticStringExpr(base.arguments[0]) : null;
          if (selLit !== null) return embeddedDocTagOfSelector(selLit);
        }
      }
      return null;
    }
    if (ts.isConditionalExpression(expr)) {
      return embeddedDocTagOfExpr(expr.whenTrue) ?? embeddedDocTagOfExpr(expr.whenFalse);
    }
    if (ts.isBinaryExpression(expr)
      && (expr.operatorToken.kind === ts.SyntaxKind.BarBarToken
        || expr.operatorToken.kind === ts.SyntaxKind.QuestionQuestionToken)) {
      return embeddedDocTagOfExpr(expr.left) ?? embeddedDocTagOfExpr(expr.right);
    }
    return null;
  };
  const isClientRequestCall = (call) => {
    const callee = unwrapParens(call.expression);
    if (!callee) return false;
    if (ts.isIdentifier(callee)) return lookup(callee.text) === 'http-fn';
    if (ts.isPropertyAccessExpression(callee) && (callee.name.text === 'request' || callee.name.text === 'get')) {
      return isNsExpr(callee.expression, 'http-ns');
    }
    return false;
  };
  const isWriteStreamCall = (call) => {
    const callee = unwrapParens(call.expression);
    if (!callee) return false;
    if (ts.isIdentifier(callee)) return lookup(callee.text) === 'fs-cws-fn';
    if (ts.isPropertyAccessExpression(callee) && callee.name.text === 'createWriteStream') {
      return isNsExpr(callee.expression, 'fs-ns');
    }
    return false;
  };
  const isNamedStreamTypeNode = (typeNode, typeSet, typeName, nsKind, typeNsKind, modules) => {
    if (!typeNode) return false;
    if (ts.isTypeReferenceNode(typeNode)) {
      const tn = typeNode.typeName;
      if (ts.isIdentifier(tn)) return typeSet.has(tn.text);
      if (ts.isQualifiedName(tn) && ts.isIdentifier(tn.left) && tn.right.text === typeName) {
        const kind = lookup(tn.left.text);
        return kind === nsKind || kind === typeNsKind;
      }
    }
    if (ts.isImportTypeNode(typeNode) && ts.isLiteralTypeNode(typeNode.argument)
      && ts.isStringLiteralLike(typeNode.argument.literal)
      && modules.has(typeNode.argument.literal.text)
      && typeNode.qualifier && ts.isIdentifier(typeNode.qualifier) && typeNode.qualifier.text === typeName) {
      return true;
    }
    return false;
  };
  const isClientRequestTypeNode = (typeNode) => isNamedStreamTypeNode(
    typeNode,
    clientRequestTypes,
    'ClientRequest',
    'http-ns',
    'http-type-ns',
    NODE_HTTP_MODULES,
  );
  const isWriteStreamTypeNode = (typeNode) => isNamedStreamTypeNode(
    typeNode,
    writeStreamTypes,
    'WriteStream',
    'fs-ns',
    'fs-type-ns',
    NODE_FS_MODULES,
  );
  const isClientRequestExpr = (expr) => {
    const inner = unwrapParens(expr);
    if (!inner) return false;
    if (ts.isIdentifier(inner)) return lookup(inner.text) === 'client-req';
    if (ts.isCallExpression(inner)) return isClientRequestCall(inner);
    if (ts.isConditionalExpression(inner)) return isClientRequestExpr(inner.whenTrue) && isClientRequestExpr(inner.whenFalse);
    return false;
  };
  const isWriteStreamExpr = (expr) => {
    const inner = unwrapParens(expr);
    if (!inner) return false;
    if (ts.isIdentifier(inner)) return lookup(inner.text) === 'write-stream';
    if (ts.isCallExpression(inner)) return isWriteStreamCall(inner);
    if (ts.isConditionalExpression(inner)) return isWriteStreamExpr(inner.whenTrue) && isWriteStreamExpr(inner.whenFalse);
    return false;
  };

  const walk = (node) => {
    if (ts.isTypeNode(node) || ts.isInterfaceDeclaration(node) || ts.isTypeAliasDeclaration(node)) return;
    if (ts.isPropertyAccessExpression(node) || ts.isElementAccessExpression(node)) {
      if (isClientRequestExpr(node.expression)) {
        clientReqReceivers.add(node.expression);
        clientReqReceivers.add(unwrapParens(node.expression));
      }
      if (isWriteStreamExpr(node.expression)) {
        writeStreamReceivers.add(node.expression);
        writeStreamReceivers.add(unwrapParens(node.expression));
      }
      if (isImageExpr(node.expression)) {
        imageReceivers.add(node.expression);
        imageReceivers.add(unwrapParens(node.expression));
      }
      if (isNonHttpSendExpr(node.expression)) {
        nonHttpSendReceivers.add(node.expression);
        nonHttpSendReceivers.add(unwrapParens(node.expression));
      }
      if (isHttpRespExpr(node.expression)) {
        httpRespReceivers.add(node.expression);
        httpRespReceivers.add(unwrapParens(node.expression));
        httpRespReceivers.add(unwrapExpr(node.expression));
      }
      const embedTag = embeddedDocTagOfExpr(node.expression);
      if (embedTag) {
        embeddedDocReceivers.set(node.expression, embedTag);
        embeddedDocReceivers.set(unwrapParens(node.expression), embedTag);
        embeddedDocReceivers.set(unwrapExpr(node.expression), embedTag);
      }
    } else if (ts.isIdentifier(node) || ts.isAsExpression(node) || ts.isCallExpression(node)) {
      const embedTag = embeddedDocTagOfExpr(node);
      if (embedTag) {
        embeddedDocReceivers.set(node, embedTag);
        embeddedDocReceivers.set(unwrapParens(node), embedTag);
      }
    }
    const createsScope = ts.isBlock(node)
      || ts.isFunctionLike(node)
      || ts.isCatchClause(node)
      || ts.isForStatement(node)
      || ts.isForInStatement(node)
      || ts.isForOfStatement(node);
    if (ts.isFunctionDeclaration(node) && node.name) {
      scopes[scopes.length - 1].set(node.name.text, 'other');
    } else if (ts.isClassDeclaration(node) && node.name) {
      scopes[scopes.length - 1].set(node.name.text, 'other');
    } else if (ts.isVariableDeclaration(node)) {
      const isConst = Boolean(node.parent && ts.isVariableDeclarationList(node.parent)
        && (node.parent.flags & ts.NodeFlags.Const));
      if (ts.isIdentifier(node.name)) {
        const stable = isConst || !reassignedNames.has(node.name.text);
        let kind = 'other';
        const embedTypeTag = embeddedDocTagOfType(node.type);
        const embedRefTypeTag = embeddedDocRefTagOfType(node.type);
        const embedInitTag = node.initializer ? embeddedDocTagOfExpr(node.initializer) : null;
        const embedInitRefTag = node.initializer ? embeddedDocRefTagOfExpr(node.initializer) : null;
        if (embedTypeTag || embedInitTag) {
          kind = `embed-${embedTypeTag ?? embedInitTag}`;
        } else if (embedRefTypeTag || embedInitRefTag) {
          kind = `embed-ref-${embedRefTypeTag ?? embedInitRefTag}`;
        } else if (isSimpleNamedType(node.type, HTTP_RESP_TYPES)
          || (node.initializer && isHttpRespExpr(node.initializer))) {
          kind = 'http-resp';
        } else if (stable && node.initializer) {
          if (isClientRequestExpr(node.initializer)) kind = 'client-req';
          else if (isWriteStreamExpr(node.initializer)) kind = 'write-stream';
          else if (isImageExpr(node.initializer)) kind = 'dom-image';
          else if (isNonHttpSendExpr(node.initializer)) kind = 'non-http-send';
        } else if (stable && isSimpleNamedType(node.type, NON_HTTP_SEND_TYPES)) {
          kind = 'non-http-send';
        }
        scopes[scopes.length - 1].set(node.name.text, kind);
      } else {
        const names = [];
        collectPatternNames(node.name, names);
        for (const n of names) scopes[scopes.length - 1].set(n, 'other');
      }
    }
    if (createsScope) {
      const scope = new Map();
      if (ts.isFunctionLike(node)) {
        if ((ts.isFunctionExpression(node) || ts.isMethodDeclaration(node)) && node.name && ts.isIdentifier(node.name)) {
          scope.set(node.name.text, 'other');
        }
        for (let idx = 0; idx < node.parameters.length; idx += 1) {
          const param = node.parameters[idx];
          if (ts.isIdentifier(param.name)) {
            const stableParam = !param.initializer && !reassignedNames.has(param.name.text);
            let kind = 'other';
            const embedTypeTag = embeddedDocTagOfType(param.type);
            const embedRefTypeTag = embeddedDocRefTagOfType(param.type);
            if (embedTypeTag) {
              kind = `embed-${embedTypeTag}`;
            } else if (embedRefTypeTag) {
              kind = `embed-ref-${embedRefTypeTag}`;
            } else if (isSimpleNamedType(param.type, HTTP_RESP_TYPES)
              || RESPONSE_RECEIVER_NAMES.has(param.name.text)
              || (idx === 1 && ts.isFunctionLike(node) && node.parent
                && (ts.isExportAssignment(node.parent)
                  || Boolean(node.modifiers?.some((m) => m.kind === ts.SyntaxKind.DefaultKeyword))))) {
              kind = 'http-resp';
            } else if (stableParam) {
              if (isClientRequestTypeNode(param.type)) kind = 'client-req';
              else if (isWriteStreamTypeNode(param.type)) kind = 'write-stream';
              else if (isSimpleNamedType(param.type, NON_HTTP_SEND_TYPES)) kind = 'non-http-send';
            }
            scope.set(param.name.text, kind);
          } else {
            const names = [];
            collectPatternNames(param.name, names);
            for (const n of names) scope.set(n, 'other');
          }
        }
      } else if (ts.isCatchClause(node) && node.variableDeclaration) {
        const names = [];
        collectPatternNames(node.variableDeclaration.name, names);
        for (const n of names) scope.set(n, 'other');
      }
      scopes.push(scope);
      ts.forEachChild(node, walk);
      scopes.pop();
      return;
    }
    ts.forEachChild(node, walk);
  };
  walk(source);
  return { clientReqReceivers, writeStreamReceivers, imageReceivers, nonHttpSendReceivers, httpRespReceivers, embeddedDocReceivers };
}

function collectVdomFactoryUses(source) {
  const fileScope = new Map();
  for (const stmt of source.statements) {
    if (!ts.isImportDeclaration(stmt) || !ts.isStringLiteralLike(stmt.moduleSpecifier)) continue;
    if (!VDOM_MODULES.has(stmt.moduleSpecifier.text)) continue;
    const clause = stmt.importClause;
    if (!clause || clause.isTypeOnly) continue;
    if (clause.name) fileScope.set(clause.name.text, 'vdom-ns');
    if (clause.namedBindings && ts.isNamespaceImport(clause.namedBindings)) {
      fileScope.set(clause.namedBindings.name.text, 'vdom-ns');
    } else if (clause.namedBindings && ts.isNamedImports(clause.namedBindings)) {
      for (const el of clause.namedBindings.elements) {
        if (el.isTypeOnly) continue;
        const imported = el.propertyName ? el.propertyName.text : el.name.text;
        if (VDOM_FACTORY_NAMES.has(imported)) fileScope.set(el.name.text, 'vdom-fn');
      }
    }
  }
  const factoryCalls = new Set();
  const indirectFactoryNodes = new Set();
  if (fileScope.size === 0) return { factoryCalls, indirectFactoryNodes };

  const scopes = [fileScope];
  const lookup = (name) => {
    for (let i = scopes.length - 1; i >= 0; i -= 1) {
      if (scopes[i].has(name)) return scopes[i].get(name);
    }
    return null;
  };
  const isVdomFactoryCallee = (callee) => {
    const inner = unwrapExpr(callee);
    if (!inner) return false;
    if (ts.isIdentifier(inner)) return lookup(inner.text) === 'vdom-fn';
    const prop = propAccessInfo(inner);
    return Boolean(prop && VDOM_FACTORY_NAMES.has(prop.name) && ts.isIdentifier(prop.receiver) && lookup(prop.receiver.text) === 'vdom-ns');
  };
  const walk = (node) => {
    if (ts.isTypeNode(node) || ts.isInterfaceDeclaration(node) || ts.isTypeAliasDeclaration(node)) return;
    if (ts.isCallExpression(node) && isVdomFactoryCallee(node.expression)) {
      factoryCalls.add(node);
    }
    if (ts.isIdentifier(node) && lookup(node.text) === 'vdom-fn') {
      const p = node.parent;
      const isNonValue = ts.isImportSpecifier(p)
        || (ts.isPropertyAccessExpression(p) && p.name === node)
        || (ts.isPropertyAssignment(p) && p.name === node)
        || (ts.isBindingElement(p) && p.propertyName === node)
        || (ts.isMethodDeclaration(p) && p.name === node)
        || (ts.isPropertyDeclaration(p) && p.name === node)
        || (ts.isJsxAttribute(p) && p.name === node);
      if (!isNonValue) {
        const { node: wrapped, parent } = unwrappedParent(node);
        const isDirectCall = Boolean(parent && ts.isCallExpression(parent) && parent.expression === wrapped);
        if (!isDirectCall) indirectFactoryNodes.add(parent ?? node);
      }
    }
    if (ts.isPropertyAccessExpression(node) && ts.isIdentifier(node.expression)
      && lookup(node.expression.text) === 'vdom-ns' && VDOM_FACTORY_NAMES.has(node.name.text)) {
      const { node: wrapped, parent } = unwrappedParent(node);
      const isDirectCall = Boolean(parent && ts.isCallExpression(parent) && parent.expression === wrapped);
      if (!isDirectCall) indirectFactoryNodes.add(node);
    }
    const createsScope = ts.isBlock(node)
      || ts.isFunctionLike(node)
      || ts.isCatchClause(node)
      || ts.isForStatement(node)
      || ts.isForInStatement(node)
      || ts.isForOfStatement(node);
    if (ts.isFunctionDeclaration(node) && node.name) {
      scopes[scopes.length - 1].set(node.name.text, 'other');
    } else if (ts.isClassDeclaration(node) && node.name) {
      scopes[scopes.length - 1].set(node.name.text, 'other');
    } else if (ts.isVariableDeclaration(node)) {
      const names = [];
      collectPatternNames(node.name, names);
      for (const n of names) scopes[scopes.length - 1].set(n, 'other');
    }
    if (createsScope) {
      const scope = new Map();
      if (ts.isFunctionLike(node)) {
        if ((ts.isFunctionExpression(node) || ts.isMethodDeclaration(node)) && node.name && ts.isIdentifier(node.name)) {
          scope.set(node.name.text, 'other');
        }
        for (const param of node.parameters) {
          const names = [];
          collectPatternNames(param.name, names);
          for (const n of names) scope.set(n, 'other');
        }
      } else if (ts.isCatchClause(node) && node.variableDeclaration) {
        const names = [];
        collectPatternNames(node.variableDeclaration.name, names);
        for (const n of names) scope.set(n, 'other');
      }
      scopes.push(scope);
      ts.forEachChild(node, walk);
      scopes.pop();
      return;
    }
    ts.forEachChild(node, walk);
  };
  walk(source);
  return { factoryCalls, indirectFactoryNodes };
}

function tagInfoHasScript(info) {
  return Boolean(info?.kind === 'strings'
    && info.values.some((v) => localXmlName(v, v.includes(':')).toLowerCase() === 'script'));
}

function tagInfoEmbeddedDocs(info) {
  if (info?.kind !== 'strings') return [];
  return [...new Set(
    info.values
      .map((v) => localXmlName(v, v.includes(':')).toLowerCase())
      .filter((t) => t === 'iframe' || t === 'object' || t === 'embed'),
  )];
}

function tagInfoIsHtml(info) {
  return info?.kind === 'strings' || info?.kind === 'safe-html';
}

function mergeTagInfo(a, b) {
  if (!a || !b || a.kind === 'dynamic' || b.kind === 'dynamic') return { kind: 'dynamic' };
  if (a.kind === 'strings' || b.kind === 'strings') {
    const values = [
      ...(a.kind === 'strings' ? a.values : []),
      ...(b.kind === 'strings' ? b.values : []),
    ];
    return { kind: 'strings', values: [...new Set(values)] };
  }
  if (a.kind === 'safe-html' || b.kind === 'safe-html') return { kind: 'safe-html' };
  return { kind: 'component' };
}

function collectTagBindings(source, initialScope = null) {
  const reassignedNames = collectReassignedNames(source);
  const typeAliasLiterals = new Map();
  const typePropLiterals = new Map();
  const typePropExplicitString = new Map();

  const isExplicitStringType = (typeNode) => {
    if (!typeNode) return false;
    if (typeNode.kind === ts.SyntaxKind.StringKeyword || ts.isTemplateLiteralTypeNode(typeNode)) return true;
    if (ts.isParenthesizedTypeNode(typeNode)) return isExplicitStringType(typeNode.type);
    if (ts.isUnionTypeNode(typeNode)) return typeNode.types.some(isExplicitStringType);
    return false;
  };

  const isWideOrStringType = (typeNode) => {
    if (!typeNode) return true;
    if (typeNode.kind === ts.SyntaxKind.StringKeyword
      || typeNode.kind === ts.SyntaxKind.AnyKeyword
      || typeNode.kind === ts.SyntaxKind.UnknownKeyword
      || ts.isTemplateLiteralTypeNode(typeNode)) {
      return true;
    }
    if (ts.isParenthesizedTypeNode(typeNode)) return isWideOrStringType(typeNode.type);
    if (ts.isUnionTypeNode(typeNode)) return typeNode.types.some(isWideOrStringType);
    return false;
  };

  const stringLiteralsOfType = (typeNode, depth = 0) => {
    if (!typeNode || depth > 4) return null;
    if (ts.isParenthesizedTypeNode(typeNode)) return stringLiteralsOfType(typeNode.type, depth + 1);
    if (ts.isLiteralTypeNode(typeNode) && ts.isStringLiteralLike(typeNode.literal)) {
      return [typeNode.literal.text];
    }
    if (ts.isTypeReferenceNode(typeNode) && ts.isIdentifier(typeNode.typeName)) {
      return typeAliasLiterals.get(typeNode.typeName.text) ?? null;
    }
    if (ts.isUnionTypeNode(typeNode)) {
      const out = [];
      for (const member of typeNode.types) {
        if (member.kind === ts.SyntaxKind.UndefinedKeyword || member.kind === ts.SyntaxKind.NullKeyword) continue;
        if (ts.isLiteralTypeNode(member) && member.literal.kind === ts.SyntaxKind.NullKeyword) continue;
        const vals = stringLiteralsOfType(member, depth + 1);
        if (!vals) return null;
        out.push(...vals);
      }
      return out.length > 0 ? [...new Set(out)] : null;
    }
    return null;
  };

  const recordTypeMembers = (typeName, members) => {
    const litMap = new Map();
    const strSet = new Set();
    for (const m of members) {
      if (!ts.isPropertySignature(m) || !m.type) continue;
      const key = staticPropKey(m.name);
      if (key === null) continue;
      const vals = stringLiteralsOfType(m.type);
      if (vals) litMap.set(key, vals);
      else if (isExplicitStringType(m.type)) strSet.add(key);
    }
    if (litMap.size > 0) typePropLiterals.set(typeName, litMap);
    if (strSet.size > 0) typePropExplicitString.set(typeName, strSet);
  };

  for (const stmt of source.statements) {
    if (ts.isTypeAliasDeclaration(stmt)) {
      const vals = stringLiteralsOfType(stmt.type);
      if (vals) typeAliasLiterals.set(stmt.name.text, vals);
    }
  }
  for (const stmt of source.statements) {
    if (ts.isInterfaceDeclaration(stmt)) {
      recordTypeMembers(stmt.name.text, stmt.members);
    } else if (ts.isTypeAliasDeclaration(stmt) && ts.isTypeLiteralNode(stmt.type)) {
      recordTypeMembers(stmt.name.text, stmt.type.members);
    }
  }

  const fileScope = new Map(initialScope ? initialScope.entries() : []);
  for (const stmt of source.statements) {
    if (ts.isImportDeclaration(stmt)) {
      const clause = stmt.importClause;
      if (!clause || clause.isTypeOnly) continue;
      if (clause.name) fileScope.set(clause.name.text, { kind: 'component' });
      if (clause.namedBindings && ts.isNamespaceImport(clause.namedBindings)) {
        fileScope.set(clause.namedBindings.name.text, { kind: 'component' });
      } else if (clause.namedBindings && ts.isNamedImports(clause.namedBindings)) {
        for (const el of clause.namedBindings.elements) {
          if (!el.isTypeOnly) fileScope.set(el.name.text, { kind: 'component' });
        }
      }
    } else if ((ts.isFunctionDeclaration(stmt) || ts.isClassDeclaration(stmt)) && stmt.name) {
      fileScope.set(stmt.name.text, { kind: 'component' });
    }
  }

  const scopes = [fileScope];
  const lookup = (name) => {
    for (let i = scopes.length - 1; i >= 0; i -= 1) {
      if (scopes[i].has(name)) return scopes[i].get(name);
    }
    return null;
  };

  const classifyTagExpr = (expr, depth = 0) => {
    if (!expr || depth > 8) return { kind: 'dynamic' };
    const inner = unwrapExpr(expr);
    if (!inner) return { kind: 'dynamic' };
    const staticStr = staticStringExpr(inner);
    if (staticStr !== null) return { kind: 'strings', values: [staticStr] };
    if (ts.isFunctionExpression(inner) || ts.isArrowFunction(inner) || ts.isClassExpression(inner)) {
      return { kind: 'component' };
    }
    if (ts.isTemplateExpression(inner)) {
      const head = inner.head.text.toLowerCase();
      const safeHead = head.length > 0
        && !head.includes(':')
        && !['script', 'iframe', 'object', 'embed'].some((t) => t.startsWith(head) || head.startsWith(t));
      return safeHead ? { kind: 'safe-html' } : { kind: 'dynamic' };
    }
    if (ts.isConditionalExpression(inner)) {
      return mergeTagInfo(classifyTagExpr(inner.whenTrue, depth + 1), classifyTagExpr(inner.whenFalse, depth + 1));
    }
    if (ts.isBinaryExpression(inner)) {
      const op = inner.operatorToken.kind;
      if (op === ts.SyntaxKind.BarBarToken || op === ts.SyntaxKind.QuestionQuestionToken) {
        return mergeTagInfo(classifyTagExpr(inner.left, depth + 1), classifyTagExpr(inner.right, depth + 1));
      }
      if (op === ts.SyntaxKind.AmpersandAmpersandToken) {
        return classifyTagExpr(inner.right, depth + 1);
      }
      return { kind: 'dynamic' };
    }
    if (ts.isIdentifier(inner)) {
      const found = lookup(inner.text);
      if (found) {
        if (found.kind === 'string-map' || found.kind === 'component-map') return { kind: 'dynamic' };
        return found;
      }
      return /^[A-Z]/u.test(inner.text) ? { kind: 'component' } : { kind: 'dynamic' };
    }
    if (ts.isObjectLiteralExpression(inner)) {
      const props = new Map();
      const allStrings = [];
      let hasUnknown = false;
      let allComponents = inner.properties.length > 0;
      for (const prop of inner.properties) {
        if (ts.isPropertyAssignment(prop)) {
          const key = staticPropKey(prop.name);
          const valInfo = classifyTagExpr(prop.initializer, depth + 1);
          if (valInfo.kind !== 'component') allComponents = false;
          if (key === null) {
            hasUnknown = true;
          } else {
            props.set(key, valInfo);
            if (valInfo.kind === 'strings') allStrings.push(...valInfo.values);
            else if (valInfo.kind === 'dynamic') hasUnknown = true;
          }
        } else if (ts.isShorthandPropertyAssignment(prop)) {
          const valInfo = classifyTagExpr(prop.name, depth + 1);
          if (valInfo.kind !== 'component') allComponents = false;
          props.set(prop.name.text, valInfo);
          if (valInfo.kind === 'strings') allStrings.push(...valInfo.values);
          else if (valInfo.kind === 'dynamic') hasUnknown = true;
        } else {
          allComponents = false;
          hasUnknown = true;
        }
      }
      if (allComponents) return { kind: 'component-map' };
      return { kind: 'string-map', props, allStrings: [...new Set(allStrings)], hasUnknown };
    }
    if (ts.isPropertyAccessExpression(inner)) {
      const baseInner = unwrapExpr(inner.expression);
      const baseInfo = baseInner && ts.isIdentifier(baseInner)
        ? lookup(baseInner.text)
        : (baseInner && ts.isObjectLiteralExpression(baseInner) ? classifyTagExpr(baseInner, depth + 1) : null);
      if (baseInfo?.kind === 'string-map') {
        if (baseInfo.props.has(inner.name.text)) return baseInfo.props.get(inner.name.text);
        return baseInfo.hasUnknown ? { kind: 'dynamic' } : { kind: 'component' };
      }
      if (baseInfo?.kind === 'component-map') return { kind: 'component' };
      return { kind: 'component' };
    }
    if (ts.isElementAccessExpression(inner)) {
      const baseInner = unwrapExpr(inner.expression);
      const baseInfo = baseInner && ts.isIdentifier(baseInner)
        ? lookup(baseInner.text)
        : (baseInner && ts.isObjectLiteralExpression(baseInner) ? classifyTagExpr(baseInner, depth + 1) : null);
      if (baseInfo?.kind === 'component-map') return { kind: 'component' };
      if (baseInfo?.kind === 'string-map') {
        const argLit = inner.argumentExpression ? staticStringExpr(inner.argumentExpression) : null;
        if (argLit !== null && baseInfo.props.has(argLit)) return baseInfo.props.get(argLit);
        if (!baseInfo.hasUnknown && baseInfo.allStrings.length > 0) {
          return { kind: 'strings', values: baseInfo.allStrings };
        }
      }
      return { kind: 'dynamic' };
    }
    return { kind: 'dynamic' };
  };

  const bindVarDecl = (decl, targetScope) => {
    const isConst = Boolean(decl.parent && ts.isVariableDeclarationList(decl.parent)
      && (decl.parent.flags & ts.NodeFlags.Const));
    if (ts.isIdentifier(decl.name)) {
      if (!isConst && reassignedNames.has(decl.name.text)) {
        targetScope.set(decl.name.text, { kind: 'dynamic' });
      } else if (decl.initializer) {
        targetScope.set(decl.name.text, classifyTagExpr(decl.initializer));
      } else {
        targetScope.set(decl.name.text, { kind: 'dynamic' });
      }
      return;
    }
    const initInfo = decl.initializer ? classifyTagExpr(decl.initializer) : null;
    if (ts.isObjectBindingPattern(decl.name)) {
      for (const el of decl.name.elements) {
        if (!ts.isBindingElement(el)) continue;
        if (ts.isIdentifier(el.name)) {
          const propName = el.propertyName ? staticPropKey(el.propertyName) : el.name.text;
          let info = null;
          if (!isConst && reassignedNames.has(el.name.text)) {
            info = { kind: 'dynamic' };
          } else if (initInfo?.kind === 'component-map') {
            info = { kind: 'component' };
          } else if (initInfo?.kind === 'string-map' && propName !== null && initInfo.props.has(propName)) {
            info = initInfo.props.get(propName);
          } else if (el.initializer) {
            const defInfo = classifyTagExpr(el.initializer);
            info = defInfo.kind === 'strings' && tagInfoHasScript(defInfo) ? defInfo : { kind: 'dynamic' };
          } else {
            info = /^[A-Z]/u.test(el.name.text) ? { kind: 'component' } : { kind: 'dynamic' };
          }
          targetScope.set(el.name.text, info);
        } else {
          const names = [];
          collectPatternNames(el.name, names);
          for (const n of names) targetScope.set(n, { kind: 'dynamic' });
        }
      }
      return;
    }
    if (ts.isArrayBindingPattern(decl.name) && decl.initializer) {
      const initInner = unwrapExpr(decl.initializer);
      const isUseStateCall = Boolean(
        initInner && ts.isCallExpression(initInner) && (
          isIdentifierNamed(initInner.expression, new Set(['useState']))
          || propAccessInfo(initInner.expression)?.name === 'useState'
        ),
      );
      if (isUseStateCall && decl.name.elements.length > 0) {
        const firstEl = decl.name.elements[0];
        if (ts.isBindingElement(firstEl) && ts.isIdentifier(firstEl.name)) {
          const typeArg = initInner.typeArguments?.[0] ?? null;
          const arg0 = initInner.arguments[0] ? unwrapExpr(initInner.arguments[0]) : null;
          const isNullishInit = !arg0
            || arg0.kind === ts.SyntaxKind.NullKeyword
            || arg0.kind === ts.SyntaxKind.UndefinedKeyword
            || (ts.isIdentifier(arg0) && arg0.text === 'undefined');
          const typeLits = stringLiteralsOfType(typeArg);
          let stateInfo = { kind: 'dynamic' };
          if (!isNullishInit) {
            stateInfo = classifyTagExpr(arg0);
            if (typeLits) {
              stateInfo = mergeTagInfo(stateInfo, { kind: 'strings', values: typeLits });
            } else if ((!typeArg || isWideOrStringType(typeArg))
              && !tagInfoHasScript(stateInfo)
              && tagInfoEmbeddedDocs(stateInfo).length === 0) {
              stateInfo = { kind: 'dynamic' };
            }
          } else if (typeLits) {
            stateInfo = { kind: 'strings', values: typeLits };
          } else if (typeArg && !isWideOrStringType(typeArg) && /^[A-Z]/u.test(firstEl.name.text)) {
            stateInfo = { kind: 'component' };
          }
          targetScope.set(firstEl.name.text, stateInfo);
          for (const el of decl.name.elements.slice(1)) {
            const restNames = [];
            if (ts.isBindingElement(el)) collectPatternNames(el.name, restNames);
            for (const n of restNames) targetScope.set(n, { kind: 'dynamic' });
          }
          return;
        }
      }
    }
    const names = [];
    collectPatternNames(decl.name, names);
    for (const n of names) targetScope.set(n, { kind: 'dynamic' });
  };

  // Pre-seed top-level bindings so forward-referenced module constants resolve in earlier functions.
  for (const stmt of source.statements) {
    if (ts.isVariableStatement(stmt)) {
      for (const decl of stmt.declarationList.declarations) bindVarDecl(decl, fileScope);
    }
  }

  const tagInfoByNode = new Map();
  const walk = (node) => {
    if (ts.isTypeNode(node) || ts.isInterfaceDeclaration(node) || ts.isTypeAliasDeclaration(node)) return;
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
      const isEmptySyntheticTag = ts.isIdentifier(node.tagName) && node.tagName.text === '';
      if (!isEmptySyntheticTag && !isHtmlTagName(node.tagName)) {
        tagInfoByNode.set(node.tagName, classifyTagExpr(node.tagName));
      }
    } else if (ts.isCallExpression(node) && node.arguments.length > 0) {
      tagInfoByNode.set(node.arguments[0], classifyTagExpr(node.arguments[0]));
    }

    const createsScope = ts.isBlock(node)
      || ts.isFunctionLike(node)
      || ts.isCatchClause(node)
      || ts.isForStatement(node)
      || ts.isForInStatement(node)
      || ts.isForOfStatement(node);

    if (ts.isFunctionDeclaration(node) && node.name) {
      scopes[scopes.length - 1].set(node.name.text, { kind: 'component' });
    } else if (ts.isClassDeclaration(node) && node.name) {
      scopes[scopes.length - 1].set(node.name.text, { kind: 'component' });
    } else if (ts.isVariableDeclaration(node)) {
      bindVarDecl(node, scopes[scopes.length - 1]);
    }

    if (createsScope) {
      const scope = new Map();
      if (ts.isFunctionLike(node)) {
        if ((ts.isFunctionExpression(node) || ts.isMethodDeclaration(node)) && node.name && ts.isIdentifier(node.name)) {
          scope.set(node.name.text, { kind: 'component' });
        }
        for (const param of node.parameters) {
          if (ts.isIdentifier(param.name)) {
            const vals = stringLiteralsOfType(param.type);
            let info;
            if (reassignedNames.has(param.name.text)) {
              info = { kind: 'dynamic' };
            } else if (vals) {
              info = { kind: 'strings', values: vals };
            } else if (isExplicitStringType(param.type)) {
              info = { kind: 'dynamic' };
            } else if (param.initializer) {
              const defInfo = classifyTagExpr(param.initializer);
              info = defInfo.kind === 'strings' && tagInfoHasScript(defInfo) ? defInfo : { kind: 'dynamic' };
            } else {
              info = /^[A-Z]/u.test(param.name.text) ? { kind: 'component' } : { kind: 'dynamic' };
            }
            scope.set(param.name.text, info);
          } else if (ts.isObjectBindingPattern(param.name)) {
            let litMap = null;
            let strSet = null;
            if (param.type) {
              if (ts.isTypeReferenceNode(param.type) && ts.isIdentifier(param.type.typeName)) {
                litMap = typePropLiterals.get(param.type.typeName.text) ?? null;
                strSet = typePropExplicitString.get(param.type.typeName.text) ?? null;
              } else if (ts.isTypeLiteralNode(param.type)) {
                litMap = new Map();
                strSet = new Set();
                for (const m of param.type.members) {
                  if (!ts.isPropertySignature(m) || !m.type) continue;
                  const key = staticPropKey(m.name);
                  if (key === null) continue;
                  const vals = stringLiteralsOfType(m.type);
                  if (vals) litMap.set(key, vals);
                  else if (isExplicitStringType(m.type)) strSet.add(key);
                }
              }
            }
            for (const el of param.name.elements) {
              if (!ts.isBindingElement(el)) continue;
              if (ts.isIdentifier(el.name)) {
                const propName = el.propertyName ? staticPropKey(el.propertyName) : el.name.text;
                let info;
                if (reassignedNames.has(el.name.text)) {
                  info = { kind: 'dynamic' };
                } else if (propName !== null && litMap?.has(propName)) {
                  info = { kind: 'strings', values: litMap.get(propName) };
                } else if (propName !== null && strSet?.has(propName)) {
                  info = { kind: 'dynamic' };
                } else if (el.initializer) {
                  const defInfo = classifyTagExpr(el.initializer);
                  info = defInfo.kind === 'strings' && tagInfoHasScript(defInfo) ? defInfo : { kind: 'dynamic' };
                } else {
                  info = /^[A-Z]/u.test(el.name.text) ? { kind: 'component' } : { kind: 'dynamic' };
                }
                scope.set(el.name.text, info);
              } else {
                const names = [];
                collectPatternNames(el.name, names);
                for (const n of names) scope.set(n, { kind: 'dynamic' });
              }
            }
          } else {
            const names = [];
            collectPatternNames(param.name, names);
            for (const n of names) scope.set(n, { kind: 'dynamic' });
          }
        }
      } else if (ts.isCatchClause(node) && node.variableDeclaration) {
        const names = [];
        collectPatternNames(node.variableDeclaration.name, names);
        for (const n of names) scope.set(n, { kind: 'dynamic' });
      }
      scopes.push(scope);
      ts.forEachChild(node, walk);
      scopes.pop();
      return;
    }
    ts.forEachChild(node, walk);
  };
  walk(source);
  return { tagInfoByNode, exportedScope: fileScope };
}

function isResponseCtor(expr) {
  const inner = unwrapExpr(expr);
  if (!inner) return false;
  if (isIdentifierNamed(inner, new Set(['Response']))) return true;
  const prop = propAccessInfo(inner);
  return Boolean(prop && prop.name === 'Response' && isIdentifierNamed(prop.receiver, SPECIAL_RECEIVERS));
}

function jsxLocalTagName(tagName) {
  if (ts.isIdentifier(tagName)) return tagName.text;
  if (ts.isJsxNamespacedName(tagName)) return tagName.name.text;
  return null;
}

function isHtmlTagName(tagName) {
  const local = jsxLocalTagName(tagName);
  return Boolean(local && local[0] >= 'a' && local[0] <= 'z');
}

function isHtmlScriptTagName(tagName) {
  const local = jsxLocalTagName(tagName);
  return Boolean(local && local[0] === 's' && local.toLowerCase() === 'script');
}

function isHtmlIframeTagName(tagName) {
  const local = jsxLocalTagName(tagName);
  return Boolean(local && local[0] === 'i' && local.toLowerCase() === 'iframe');
}

function staticPropKey(nameNode) {
  if (ts.isIdentifier(nameNode) || ts.isStringLiteralLike(nameNode) || ts.isNumericLiteral(nameNode)) {
    return nameNode.text;
  }
  if (ts.isComputedPropertyName(nameNode)) {
    const inner = unwrapExpr(nameNode.expression);
    return inner && ts.isStringLiteralLike(inner) ? inner.text : null;
  }
  return null;
}

function isGeneratedMdxWrapperSpread(path, node, attr) {
  if (!path.endsWith('.mdx')) return false;
  const tag = ts.isIdentifier(node.tagName) ? node.tagName.text : null;
  if (tag !== 'MDXLayout' && tag !== '_createMdxContent') return false;
  if (!ts.isIdentifier(attr.expression) || attr.expression.text !== 'props') return false;
  let cur = node.parent;
  while (cur && !ts.isFunctionDeclaration(cur)) cur = cur.parent;
  return Boolean(cur && cur.name?.text === 'MDXContent');
}

const isRawHtmlPropKey = (key) => key === 'dangerouslySetInnerHTML' || key.toLowerCase() === 'srcdoc';

function astroScriptTagInfo(opening, source) {
  let scriptType = null;
  let typeCount = 0;
  let hasDynamicType = false;
  let hasSetDirective = false;
  let hasRawHtml = false;
  let hasSpread = false;
  let hasDynamicSrc = false;
  const literalSrcs = [];
  const childrenProps = [];
  let attrCount = 0;
  for (const attr of opening.attributes.properties) {
    attrCount += 1;
    if (ts.isJsxSpreadAttribute(attr)) {
      hasDynamicType = true;
      hasSpread = true;
      continue;
    }
    if (!ts.isJsxAttribute(attr)) continue;
    const attrName = attr.name.getText(source);
    const lowerAttrName = attrName.toLowerCase();
    const isScriptUrlAttr = lowerAttrName === 'src'
      || lowerAttrName === 'href'
      || lowerAttrName === 'xlink:href'
      || lowerAttrName === 'xlinkhref';
    if (isScriptUrlAttr && attr.initializer) {
      const isHref = lowerAttrName !== 'src';
      if (ts.isStringLiteral(attr.initializer)) {
        literalSrcs.push({ src: decodeHTML(attr.initializer.text), isHref });
      } else if (ts.isJsxExpression(attr.initializer)) {
        const expr = attr.initializer.expression ? unwrapExpr(attr.initializer.expression) : null;
        if (expr && ts.isStringLiteralLike(expr)) literalSrcs.push({ src: expr.text, isHref });
        else hasDynamicSrc = true;
      } else {
        hasDynamicSrc = true;
      }
    } else if (attrName === 'children' && attr.initializer) {
      if (ts.isStringLiteral(attr.initializer)) {
        childrenProps.push({ literal: decodeHTML(attr.initializer.text) });
      } else if (ts.isJsxExpression(attr.initializer) && attr.initializer.expression) {
        const expr = unwrapExpr(attr.initializer.expression);
        if (expr && ts.isStringLiteralLike(expr)) childrenProps.push({ literal: expr.text });
        else childrenProps.push({ dynamic: true });
      } else {
        childrenProps.push({ dynamic: true });
      }
    } else if (attrName === 'set:html' || attrName === 'dangerouslySetInnerHTML') {
      hasSetDirective = true;
      hasRawHtml = true;
    } else if (attrName === 'set:text') {
      hasSetDirective = true;
    } else if (lowerAttrName === 'type') {
      typeCount += 1;
      if (typeCount > 1) {
        hasDynamicType = true;
      } else if (attr.initializer) {
        if (ts.isStringLiteral(attr.initializer)) {
          scriptType = decodeHTML(attr.initializer.text).trim().toLowerCase();
        } else if (ts.isJsxExpression(attr.initializer) && attr.initializer.expression) {
          const expr = unwrapExpr(attr.initializer.expression);
          if (expr && ts.isStringLiteralLike(expr)) scriptType = expr.text.trim().toLowerCase();
          else hasDynamicType = true;
        } else {
          hasDynamicType = true;
        }
      }
    }
  }
  const isImportMap = !hasDynamicType && scriptType === 'importmap';
  const isExecutable = !hasDynamicType && (
    scriptType === null
    || scriptType === 'module'
    || JS_SCRIPT_MIME_TYPES.has(scriptType.split(';')[0].trim())
  );
  const isInertData = !hasDynamicType && !isExecutable && !isImportMap;
  return {
    scriptType,
    hasDynamicType,
    hasSetDirective,
    hasRawHtml,
    hasSpread,
    hasDynamicSrc,
    literalSrcs,
    childrenProps,
    attrCount,
    isExecutable,
    isImportMap,
    isInertData,
  };
}

/**
 * Scan one module and return both its static literal `references` and any
 * dynamic, computed, indirect or code-eval `opaqueLoads`.
 */
export async function scanModule({ path, text }, scanOpts = {}) {
  const isHtmlFile = /\.x?html?$/iu.test(path);
  const isAstro = path.endsWith('.astro');
  const astro = isAstro ? await astroParts(path, text) : null;
  const code = isHtmlFile ? '' : (astro ? astro.templateTsx : await codeOf(path, text));
  const rootSource = ts.createSourceFile(path, code, ts.ScriptTarget.Latest, true, scriptKind(path));

  const repoRoot = scanOpts?.repoRoot ?? REPO_ROOT;
  const references = [];
  const opaqueLoads = [];
  const seenOpaque = new Set();
  const externalScriptCandidates = [];
  let inlineScriptCount = 0;

  const scanSource = (source, initialAllowViteAssetQuery, initialInUnbundledScript = false, initialTagScope = null) => {
    const {
      clientReqReceivers,
      writeStreamReceivers,
      imageReceivers,
      nonHttpSendReceivers,
      httpRespReceivers,
      embeddedDocReceivers,
    } = collectSafeStreamReceivers(source);
    const embeddedDocTagFor = (expr) => (
      expr ? (embeddedDocReceivers.get(unwrapParens(expr)) ?? embeddedDocReceivers.get(unwrapExpr(expr)) ?? null) : null
    );
    const isResponseReceiver = (expr) => Boolean(
      expr && (
        isResponseLikeReceiver(expr)
        || httpRespReceivers.has(expr)
        || httpRespReceivers.has(unwrapParens(expr))
        || httpRespReceivers.has(unwrapExpr(expr))
      ),
    );
    const isNonHttpSendReceiver = (expr) => Boolean(
      expr && (nonHttpSendReceivers.has(expr) || nonHttpSendReceivers.has(unwrapParens(expr))),
    );
    const { factoryCalls: vdomFactoryCalls, indirectFactoryNodes: vdomIndirectFactoryNodes } = collectVdomFactoryUses(source);
    const { tagInfoByNode, exportedScope: tagExportedScope } = collectTagBindings(source, initialTagScope);
    const addOpaque = (kind, node, customExpr = null) => {
      // Arbitrary HTML/CSS/DOM/HTTP markup sinks are not JS module loaders;
      // literal script/module references inside them are still scanned into `references`.
      if (kind === 'raw-html' || kind === 'html-response') return;
      const expr = customExpr ?? preserveSource(node.getText(source));
      const key = `${source.fileName}:${kind}:${node.pos}:${node.end}:${expr}`;
      if (seenOpaque.has(key)) return;
      seenOpaque.add(key);
      opaqueLoads.push({ kind, expr });
    };

    const pushRef = (
      specifier,
      typeOnly,
      names,
      isEsm = true,
      node = null,
      allowVite = initialAllowViteAssetQuery,
      inUnbundledScript = initialInUnbundledScript,
    ) => {
      const assetOnly = allowVite && isEsm && isAssetOnlyQuery(specifier, path);
      const workerQuery = allowVite && isEsm && isWorkerQuery(specifier, path);
      const effectiveNames = workerQuery ? null : names;
      const resolvedPackage = normalizePackageSpecifier(path, specifier, repoRoot);
      references.push({ specifier, resolvedPackage, typeOnly, assetOnly, names: effectiveNames });
      if (node && !typeOnly) {
        const clean = stripSpecifierQuery(specifier);
        if (assetOnly) {
          // Only Vite-only modules (.astro, .mdx, src/pages/) are asset-only.
        } else if (clean.startsWith('#')) {
          addOpaque('subpath-import', node);
        } else if (isDeclarationPath(clean)
          || resolveRepoModules(path, specifier, repoRoot, scanOpts).some((hit) => isDeclarationPath(hit.rel))) {
          addOpaque('declaration-import', node);
        } else if (isEsm) {
          if (inUnbundledScript) {
            addOpaque('unbundled-script-import', node);
          } else if (workerQuery && !isScannedModuleSpecifier(path, specifier, scanOpts)) {
            addOpaque('worker-load', node);
          } else if (clean.startsWith('/') && !NON_CODE_ASSET_EXT.test(clean) && !isScannedModuleSpecifier(path, specifier, scanOpts)) {
            addOpaque('external-browser-import', node);
          } else if (isOutOfTreeCodeImport(path, specifier, scanOpts)) {
            addOpaque('out-of-tree-import', node);
          } else if (allowVite && isViteEsmPath(path) && !isViteOnlyPath(path)
            && hasRawOrUrlQuery(specifier) && !isWorkerQuery(specifier, path) && !NON_CODE_ASSET_EXT.test(clean)) {
            addOpaque('ambiguous-asset-query', node);
          }
        } else if (isOutOfTreeCodeImport(path, specifier, scanOpts)) {
          addOpaque('out-of-tree-import', node);
        }
      }
    };

    const recordStaticSpec = (
      specifier,
      typeOnly,
      names,
      node,
      kind,
      isEsm = true,
      allowVite = initialAllowViteAssetQuery,
      inUnbundledScript = initialInUnbundledScript,
    ) => {
      pushRef(specifier, typeOnly, names, isEsm, node, allowVite, inUnbundledScript);
      const assetOnly = allowVite && isEsm && isAssetOnlyQuery(specifier, path);
      if (!typeOnly && !assetOnly) {
        const clean = normalizePackageSpecifier(path, specifier, repoRoot);
        if (OPAQUE_URL_SCHEME.test(clean)) addOpaque('opaque-url-import', node);
        else if (META_MODULES.has(clean)) addOpaque(kind, node);
      }
    };

    const inspectEmbeddedDocUrl = (urlText, originNode, labelPrefix, depth = 0, customExpr = null) => {
      if (!urlText || !urlText.trim()) return false;
      if (JS_URL_SCHEME.test(urlText)) {
        addOpaque('raw-html', originNode, customExpr);
        const jsBody = urlText.replace(JS_URL_SCHEME, '');
        if (jsBody.trim()) {
          inlineScriptCount += 1;
          const jsSource = ts.createSourceFile(
            `${path}#${labelPrefix}-jsurl-${inlineScriptCount}.js`,
            jsBody,
            ts.ScriptTarget.Latest,
            true,
            ts.ScriptKind.JS,
          );
          scanSource(jsSource, false, true);
        }
        return true;
      }
      if (DATA_URL_SCHEME.test(urlText)) {
        addOpaque('raw-html', originNode, customExpr);
        const decoded = decodeDataUrl(urlText);
        if (decoded && decoded.text.trim()) {
          if (decoded.mime !== '' && JS_SCRIPT_MIME_TYPES.has(decoded.mime)) {
            inlineScriptCount += 1;
            const jsSource = ts.createSourceFile(
              `${path}#${labelPrefix}-datajs-${inlineScriptCount}.js`,
              decoded.text,
              ts.ScriptTarget.Latest,
              true,
              ts.ScriptKind.JS,
            );
            scanSource(jsSource, false, true);
          } else {
            scanHtmlDocument(decoded.text, originNode, `${labelPrefix}-data`, depth + 1);
          }
        }
        return true;
      }
      if (/^about:blank$/iu.test(urlText.trim())) return false;
      addOpaque('raw-html', originNode, customExpr);
      return true;
    };

    const scanInlineJsSnippet = (jsCode, label) => {
      if (!jsCode || !jsCode.trim()) return;
      inlineScriptCount += 1;
      const jsSource = ts.createSourceFile(
        `${path}#${label}-${inlineScriptCount}.js`,
        jsCode,
        ts.ScriptTarget.Latest,
        true,
        ts.ScriptKind.JS,
      );
      scanSource(jsSource, false, true);
    };

    const inspectJsUrlExpr = (expr, originNode, labelPrefix, customExpr = null, { requireSafePrefix = false } = {}) => {
      let ok = true;
      for (const branch of collectExprBranches(expr)) {
        if (isNullishOrFalseExpr(branch)) continue;
        const values = staticStringValues(branch);
        if (values !== null) {
          for (const val of values) {
            if (JS_URL_SCHEME.test(val)) {
              scanInlineJsSnippet(val.replace(JS_URL_SCHEME, ''), labelPrefix);
            }
          }
          continue;
        }
        const heads = staticStringHeads(branch);
        if (heads.some((h) => JS_URL_SCHEME.test(h))) {
          addOpaque('dynamic-inline-script', originNode, customExpr);
        }
        if (requireSafePrefix && (heads.length === 0 || heads.some((h) => !JS_URL_SCHEME.test(h) && !/^\s*(?:\/|https?:\/\/|#)/iu.test(h)))) {
          ok = false;
        }
      }
      return ok;
    };

    const inspectEmbeddedDocExpr = (expr, originNode, labelPrefix, customExpr = null) => {
      let allStatic = true;
      for (const branch of collectExprBranches(expr)) {
        if (isNullishOrFalseExpr(branch)) continue;
        const values = staticStringValues(branch);
        if (values !== null) {
          for (const val of values) {
            inspectEmbeddedDocUrl(val, originNode, labelPrefix, 0, customExpr);
          }
        } else {
          allStatic = false;
        }
      }
      return allStatic;
    };

    const inspectEventHandlerExpr = (expr, originNode, labelPrefix, flagDynamic = false, customExpr = null) => {
      for (const branch of collectExprBranches(expr)) {
        if (isNullishOrFalseExpr(branch)) continue;
        const values = staticStringValues(branch);
        if (values !== null) {
          for (const val of values) {
            scanInlineJsSnippet(val, labelPrefix);
          }
        } else if (flagDynamic) {
          addOpaque('dynamic-inline-script', originNode, customExpr);
        }
      }
    };

    const inspectDomUrlValue = (
      urlExpr,
      originNode,
      labelPrefix,
      attrLower,
      isImageReceiver = false,
      embeddedDocTag = null,
    ) => {
      if (!urlExpr) return;
      if (embeddedDocTag && isEmbeddedDocAttrForTag(embeddedDocTag, attrLower)) {
        if (!inspectEmbeddedDocExpr(urlExpr, originNode, labelPrefix)) {
          addOpaque('raw-html', originNode);
        }
        return;
      }
      if (attrLower === 'src' || attrLower === 'data') {
        for (const branch of collectExprBranches(urlExpr)) {
          if (isNullishOrFalseExpr(branch)) continue;
          const values = staticStringValues(branch);
          if (values !== null) {
            for (const staticVal of values) {
              if (JS_URL_SCHEME.test(staticVal)) {
                inspectEmbeddedDocUrl(staticVal, originNode, labelPrefix);
              } else if (DATA_URL_SCHEME.test(staticVal)) {
                const decoded = decodeDataUrl(staticVal);
                const safeImgData = Boolean(
                  decoded && (SAFE_NON_HTML_MIME_TYPES.has(decoded.mime) || (isImageReceiver && decoded.mime === 'image/svg+xml')),
                );
                if (!safeImgData) {
                  inspectEmbeddedDocUrl(staticVal, originNode, labelPrefix);
                }
              }
            }
          } else {
            for (const head of staticStringHeads(branch)) {
              if (JS_URL_SCHEME.test(head)) {
                addOpaque('dynamic-inline-script', originNode);
              } else if (DATA_URL_SCHEME.test(head)) {
                const afterData = head.replace(DATA_URL_SCHEME, '');
                const hasDelim = afterData.includes(';') || afterData.includes(',');
                const mime = hasDelim ? afterData.split(/[;,]/u)[0].trim().toLowerCase() : null;
                const safeImgData = Boolean(
                  mime !== null && (SAFE_NON_HTML_MIME_TYPES.has(mime) || (isImageReceiver && mime === 'image/svg+xml')),
                );
                if (!safeImgData) {
                  addOpaque('raw-html', originNode);
                }
              }
            }
          }
        }
      } else if (isJsUrlAttrName(attrLower)) {
        for (const branch of collectExprBranches(urlExpr)) {
          if (isNullishOrFalseExpr(branch)) continue;
          const values = staticStringValues(branch);
          if (values !== null) {
            for (const staticVal of values) {
              if (JS_URL_SCHEME.test(staticVal)) {
                inspectEmbeddedDocUrl(staticVal, originNode, labelPrefix);
              }
            }
          } else if (staticStringHeads(branch).some((head) => JS_URL_SCHEME.test(head))) {
            addOpaque('dynamic-inline-script', originNode);
          }
        }
      }
    };

    const scanHtmlDocument = (htmlText, originNode, labelPrefix, depth = 0) => {
      if (!htmlText || !htmlText.trim()) return;
      if (depth > 5) {
        addOpaque('raw-html', originNode);
        return;
      }
      const doc = parseHtml(htmlText);
      const walkHtml = (el) => {
        if (el.tagName) {
          const tag = localXmlName(el.tagName.toLowerCase(), true);
          const attrs = el.attrs ?? [];
          if (tag === 'script') {
            const typeAttr = attrs.find((a) => !a.prefix && a.name.toLowerCase() === 'type');
            const rawType = typeAttr ? typeAttr.value.trim().toLowerCase() : '';
            const mime = rawType.split(';')[0].trim();
            if (mime === 'importmap') {
              const bodyText = (el.childNodes ?? [])
                .filter((c) => c.nodeName === '#text')
                .map((c) => c.value)
                .join('');
              const customExpr = labelPrefix === 'html-file'
                ? `<script type="importmap">${preserveSource(bodyText)}</script>`
                : null;
              addOpaque('importmap-script', originNode, customExpr);
            } else if (mime === '' || mime === 'module' || JS_SCRIPT_MIME_TYPES.has(mime)) {
              for (const attr of attrs) {
                const aName = attr.name.toLowerCase();
                if ((!attr.prefix && (aName === 'src' || aName === 'href' || aName === 'xlink:href'))
                  || (attr.prefix === 'xlink' && aName === 'href')) {
                  if (attr.value.trim()) {
                    const attrLabel = attr.prefix ? `${attr.prefix}:${attr.name}` : attr.name;
                    references.push({
                      specifier: attr.value,
                      resolvedPackage: normalizePackageSpecifier(path, attr.value, repoRoot),
                      typeOnly: false,
                      assetOnly: false,
                      names: null,
                    });
                    addOpaque('external-inline-script', originNode, `<script ${attrLabel}=${JSON.stringify(attr.value)}>`);
                  }
                }
              }
              const bodyText = stripXmlCdata(
                (el.childNodes ?? [])
                  .filter((c) => c.nodeName === '#text')
                  .map((c) => c.value)
                  .join(''),
              );
              if (bodyText.trim()) {
                inlineScriptCount += 1;
                const scriptSource = ts.createSourceFile(
                  `${path}#${labelPrefix}-script-${inlineScriptCount}.js`,
                  bodyText,
                  ts.ScriptTarget.Latest,
                  true,
                  ts.ScriptKind.JS,
                );
                scanSource(scriptSource, false, true);
              }
            }
          }
          if (tag === 'iframe') {
            const srcdocAttr = attrs.find((a) => !a.prefix && a.name.toLowerCase() === 'srcdoc');
            if (srcdocAttr && srcdocAttr.value.trim()) {
              scanHtmlDocument(srcdocAttr.value, originNode, `${labelPrefix}-srcdoc`, depth + 1);
            }
            const srcAttr = attrs.find((a) => !a.prefix && a.name.toLowerCase() === 'src');
            if (srcAttr && srcAttr.value.trim()) {
              const expr = labelPrefix.startsWith('html-file') ? `<iframe src=${JSON.stringify(srcAttr.value)}>` : null;
              inspectEmbeddedDocUrl(srcAttr.value, originNode, `${labelPrefix}-iframe`, depth, expr);
            }
          } else if (tag === 'object') {
            const dataAttr = attrs.find((a) => !a.prefix && a.name.toLowerCase() === 'data');
            if (dataAttr && dataAttr.value.trim()) {
              const expr = labelPrefix.startsWith('html-file') ? `<object data=${JSON.stringify(dataAttr.value)}>` : null;
              inspectEmbeddedDocUrl(dataAttr.value, originNode, `${labelPrefix}-object`, depth, expr);
            }
          } else if (tag === 'embed') {
            const srcAttr = attrs.find((a) => !a.prefix && a.name.toLowerCase() === 'src');
            if (srcAttr && srcAttr.value.trim()) {
              const expr = labelPrefix.startsWith('html-file') ? `<embed src=${JSON.stringify(srcAttr.value)}>` : null;
              inspectEmbeddedDocUrl(srcAttr.value, originNode, `${labelPrefix}-embed`, depth, expr);
            }
          }
          for (const attr of attrs) {
            const aName = attr.name.toLowerCase();
            if (!attr.prefix && /^on[a-z]+$/u.test(aName) && attr.value.trim()) {
              inlineScriptCount += 1;
              const handlerSource = ts.createSourceFile(
                `${path}#${labelPrefix}-event-${inlineScriptCount}.js`,
                attr.value,
                ts.ScriptTarget.Latest,
                true,
                ts.ScriptKind.JS,
              );
              scanSource(handlerSource, false, true);
            } else if (((!attr.prefix && (aName === 'href' || aName === 'xlink:href' || aName === 'action' || aName === 'formaction'))
              || (attr.prefix === 'xlink' && aName === 'href')) && JS_URL_SCHEME.test(attr.value)) {
              const jsBody = attr.value.replace(JS_URL_SCHEME, '');
              if (jsBody.trim()) {
                inlineScriptCount += 1;
                const jsSource = ts.createSourceFile(
                  `${path}#${labelPrefix}-jsurl-${inlineScriptCount}.js`,
                  jsBody,
                  ts.ScriptTarget.Latest,
                  true,
                  ts.ScriptKind.JS,
                );
                scanSource(jsSource, false, true);
              }
            }
          }
        }
        for (const child of el.childNodes ?? []) walkHtml(child);
        if (el.content) walkHtml(el.content);
      };
      walkHtml(doc);
    };

    const inspectStaticPropsSpread = (expr, jsxNode, spreadAttr, isHtml, isAstroOrMdx) => {
      const inner = unwrapExpr(expr);
      if (!inner) return false;
      if (inner.kind === ts.SyntaxKind.NullKeyword
        || inner.kind === ts.SyntaxKind.UndefinedKeyword
        || inner.kind === ts.SyntaxKind.FalseKeyword
        || (ts.isIdentifier(inner) && inner.text === 'undefined')) {
        return true;
      }
      if (ts.isConditionalExpression(inner)) {
        const a = inspectStaticPropsSpread(inner.whenTrue, jsxNode, spreadAttr, isHtml, isAstroOrMdx);
        const b = inspectStaticPropsSpread(inner.whenFalse, jsxNode, spreadAttr, isHtml, isAstroOrMdx);
        return a && b;
      }
      if (ts.isBinaryExpression(inner)) {
        const op = inner.operatorToken.kind;
        if (op === ts.SyntaxKind.AmpersandAmpersandToken) {
          return inspectStaticPropsSpread(inner.right, jsxNode, spreadAttr, isHtml, isAstroOrMdx);
        }
        if (op === ts.SyntaxKind.BarBarToken || op === ts.SyntaxKind.QuestionQuestionToken) {
          const a = inspectStaticPropsSpread(inner.left, jsxNode, spreadAttr, isHtml, isAstroOrMdx);
          const b = inspectStaticPropsSpread(inner.right, jsxNode, spreadAttr, isHtml, isAstroOrMdx);
          return a && b;
        }
        return false;
      }
      if (ts.isObjectLiteralExpression(inner)) {
        const tagInfo = tagInfoByNode.get(jsxNode.tagName) ?? null;
        const lowerTags = isHtml
          ? (isHtmlTagName(jsxNode.tagName)
            ? [jsxLocalTagName(jsxNode.tagName)?.toLowerCase() ?? '']
            : tagInfoEmbeddedDocs(tagInfo))
          : [];
        const matchesEmbeddedDoc = (attrLower) => lowerTags.some((t) => isEmbeddedDocAttrForTag(t, attrLower));
        let ok = true;
        for (const prop of inner.properties) {
          if (ts.isSpreadAssignment(prop)) {
            if (!inspectStaticPropsSpread(prop.expression, jsxNode, spreadAttr, isHtml, isAstroOrMdx)) ok = false;
          } else if (ts.isShorthandPropertyAssignment(prop)) {
            const key = prop.name.text;
            const lower = key.toLowerCase();
            if (isRawHtmlPropKey(key) || key === 'set:html' || key === 'is:raw') {
              ok = false;
            } else if (isHtml && isAstroOrMdx && /^on[a-z]+$/u.test(lower)) {
              addOpaque('dynamic-inline-script', jsxNode, `<${jsxNode.tagName.getText(source)} ${preserveSource(spreadAttr.getText(source))}>`);
            } else if (isHtml && (isJsUrlAttrName(lower) || matchesEmbeddedDoc(lower))) {
              ok = false;
            }
          } else if (ts.isPropertyAssignment(prop)) {
            const key = staticPropKey(prop.name);
            if (key === null) {
              ok = false;
            } else {
              const lower = key.toLowerCase();
              if (isRawHtmlPropKey(key) || key === 'set:html' || key === 'is:raw') {
                ok = false;
              } else if (isHtml && /^on[a-z]+$/u.test(lower)) {
                inspectEventHandlerExpr(
                  prop.initializer,
                  jsxNode,
                  'spread-event',
                  isAstroOrMdx,
                  `<${jsxNode.tagName.getText(source)} ${preserveSource(spreadAttr.getText(source))}>`,
                );
              } else if (isHtml && matchesEmbeddedDoc(lower)) {
                const matchedTag = lowerTags.find((t) => isEmbeddedDocAttrForTag(t, lower)) ?? 'iframe';
                if (!inspectEmbeddedDocExpr(
                  prop.initializer,
                  jsxNode,
                  `spread-${matchedTag}`,
                  `<${jsxNode.tagName.getText(source)} ${preserveSource(spreadAttr.getText(source))}>`,
                )) {
                  ok = false;
                }
              } else if (isHtml && isJsUrlAttrName(lower)) {
                if (!inspectJsUrlExpr(
                  prop.initializer,
                  jsxNode,
                  'spread-jsurl',
                  `<${jsxNode.tagName.getText(source)} ${preserveSource(spreadAttr.getText(source))}>`,
                  { requireSafePrefix: true },
                )) {
                  ok = false;
                }
              }
            }
          } else {
            ok = false;
          }
        }
        return ok;
      }
      return false;
    };

    const inspectVdomFactoryCall = (callNode) => {
      const tagArg = callNode.arguments[0] ?? null;
      const propsArg = callNode.arguments[1] ?? null;
      const childArgs = callNode.arguments.slice(2);
      const tagLit = tagArg ? staticStringExpr(tagArg) : null;
      const tagInfo = tagLit !== null
        ? { kind: 'strings', values: [tagLit] }
        : (tagArg ? (tagInfoByNode.get(tagArg) ?? null) : null);
      const unwrappedProps = propsArg ? unwrapExpr(propsArg) : null;
      const hasNonNullProps = Boolean(
        unwrappedProps
        && unwrappedProps.kind !== ts.SyntaxKind.NullKeyword
        && unwrappedProps.kind !== ts.SyntaxKind.UndefinedKeyword
        && !(ts.isIdentifier(unwrappedProps) && unwrappedProps.text === 'undefined'),
      );

      if (tagInfoHasScript(tagInfo)) {
        {
          let scriptType = null;
          let typeCount = 0;
          let hasDynamicType = false;
          let hasDynamicSrc = false;
          let hasRawHtml = false;
          let hasSpread = false;
          const literalSrcs = [];
          const propChildren = [];
          if (hasNonNullProps) {
            if (!ts.isObjectLiteralExpression(unwrappedProps)) {
              hasSpread = true;
              hasDynamicType = true;
            } else {
              for (const prop of unwrappedProps.properties) {
                if (ts.isSpreadAssignment(prop)) {
                  hasSpread = true;
                  hasDynamicType = true;
                  continue;
                }
                if (ts.isShorthandPropertyAssignment(prop)) {
                  const k = prop.name.text.toLowerCase();
                  if (k === 'type') { typeCount += 1; hasDynamicType = true; }
                  else if (k === 'src' || k === 'href' || k === 'xlinkhref') hasDynamicSrc = true;
                  else if (k === 'children') propChildren.push(prop.name);
                  else if (isRawHtmlPropKey(prop.name.text)) hasRawHtml = true;
                  continue;
                }
                if (!ts.isPropertyAssignment(prop)) {
                  hasSpread = true;
                  hasDynamicType = true;
                  continue;
                }
                const key = staticPropKey(prop.name);
                if (key === null) {
                  hasSpread = true;
                  hasDynamicType = true;
                  continue;
                }
                const lowerKey = key.toLowerCase();
                if (lowerKey === 'type') {
                  typeCount += 1;
                  const val = staticStringExpr(prop.initializer);
                  if (val !== null) scriptType = val.trim().toLowerCase();
                  else hasDynamicType = true;
                } else if (lowerKey === 'src' || lowerKey === 'href' || lowerKey === 'xlink:href' || lowerKey === 'xlinkhref') {
                  const val = staticStringExpr(prop.initializer);
                  if (val !== null) literalSrcs.push({ key, val });
                  else hasDynamicSrc = true;
                } else if (lowerKey === 'children') {
                  propChildren.push(prop.initializer);
                } else if (isRawHtmlPropKey(key)) {
                  hasRawHtml = true;
                }
              }
            }
          }
          if (typeCount > 1) hasDynamicType = true;
          const mime = (scriptType ?? '').split(';')[0].trim();
          const isImportMap = !hasDynamicType && typeCount === 1 && mime === 'importmap';
          const isInertData = !hasDynamicType && typeCount === 1 && scriptType !== null
            && !isImportMap && scriptType !== 'module' && !JS_SCRIPT_MIME_TYPES.has(mime);
          if (isImportMap) addOpaque('importmap-script', callNode);
          if (hasDynamicSrc) addOpaque('dynamic-script-src', callNode);
          if (hasRawHtml && !isInertData) addOpaque('dynamic-inline-script', callNode);
          if (hasSpread) addOpaque('dynamic-script-attrs', callNode);
          else if (hasDynamicType) addOpaque('dynamic-script-type', callNode);
          if (!isInertData) {
            for (const { key, val } of literalSrcs) {
              if (val.trim()) {
                references.push({
                  specifier: val,
                  resolvedPackage: normalizePackageSpecifier(path, val, repoRoot),
                  typeOnly: false,
                  assetOnly: false,
                  names: null,
                });
                addOpaque('external-inline-script', callNode, `<script ${key}=${JSON.stringify(val)}>`);
              }
            }
            const flatChildren = [];
            const flattenChild = (c) => {
              const inner = c ? unwrapExpr(c) : null;
              if (!inner) return;
              if (ts.isArrayLiteralExpression(inner)) {
                for (const el of inner.elements) flattenChild(el);
              } else {
                flatChildren.push(inner);
              }
            };
            for (const c of propChildren) flattenChild(c);
            for (const c of childArgs) flattenChild(c);
            const staticChunks = [];
            let hasDynamicChild = false;
            for (const child of flatChildren) {
              if (child.kind === ts.SyntaxKind.NullKeyword
                || child.kind === ts.SyntaxKind.UndefinedKeyword
                || child.kind === ts.SyntaxKind.FalseKeyword
                || child.kind === ts.SyntaxKind.TrueKeyword
                || (ts.isIdentifier(child) && child.text === 'undefined')) {
                continue;
              }
              const s = staticStringExpr(child);
              if (s !== null) staticChunks.push(s);
              else hasDynamicChild = true;
            }
            if (hasDynamicChild) addOpaque('dynamic-inline-script', callNode);
            const joinedBody = stripXmlCdata(staticChunks.join(''));
            if (joinedBody.trim()) {
              inlineScriptCount += 1;
              const scriptSource = ts.createSourceFile(
                `${path}#vdom-script-${inlineScriptCount}.js`,
                joinedBody,
                ts.ScriptTarget.Latest,
                true,
                ts.ScriptKind.JS,
              );
              scanSource(scriptSource, false, true);
            }
          }
          return;
        }
      }
      const embeddedDocs = tagInfoEmbeddedDocs(tagInfo);
      if (embeddedDocs.length > 0) {
        if (hasNonNullProps) {
          if (!ts.isObjectLiteralExpression(unwrappedProps)) {
            addOpaque('raw-html', callNode);
          } else {
            for (const prop of unwrappedProps.properties) {
              if (ts.isSpreadAssignment(prop)) {
                addOpaque('raw-html', callNode);
              } else if (ts.isShorthandPropertyAssignment(prop)) {
                const lower = prop.name.text.toLowerCase();
                if (embeddedDocs.some((t) => isEmbeddedDocAttrForTag(t, lower))) addOpaque('raw-html', callNode);
              } else if (ts.isPropertyAssignment(prop)) {
                const key = staticPropKey(prop.name);
                if (key === null) {
                  addOpaque('raw-html', callNode);
                } else {
                  const lower = key.toLowerCase();
                  const matchedTag = embeddedDocs.find((t) => isEmbeddedDocAttrForTag(t, lower));
                  if (matchedTag) {
                    if (!inspectEmbeddedDocExpr(prop.initializer, callNode, `vdom-${matchedTag}`)) {
                      addOpaque('raw-html', callNode);
                    }
                  }
                }
              } else {
                addOpaque('raw-html', callNode);
              }
            }
          }
        }
        return;
      }
      if (tagInfoIsHtml(tagInfo)) {
        if (hasNonNullProps && ts.isObjectLiteralExpression(unwrappedProps)) {
          for (const prop of unwrappedProps.properties) {
            if (ts.isSpreadAssignment(prop)) {
              addOpaque('raw-html', callNode);
            } else if (ts.isPropertyAssignment(prop)) {
              const key = staticPropKey(prop.name);
              if (key === null) {
                addOpaque('raw-html', callNode);
              } else {
                const lowerKey = key.toLowerCase();
                if (/^on[a-z]+$/u.test(lowerKey)) {
                  inspectEventHandlerExpr(prop.initializer, callNode, 'vdom-event', false);
                } else if (isJsUrlAttrName(lowerKey)) {
                  inspectJsUrlExpr(prop.initializer, callNode, 'vdom-jsurl');
                }
              }
            }
          }
        }
        return;
      }

      if (tagArg && tagInfo?.kind !== 'component' && !isSafeNonScriptTag(tagArg)) {
        addOpaque('dom-script-load', callNode);
      }
    };

    const visitTypeForImports = (typeNode) => {
      if (typeNode.jsDoc) {
        for (const doc of typeNode.jsDoc) visitTypeForImports(doc);
      }
      if (ts.isImportTypeNode(typeNode) && ts.isLiteralTypeNode(typeNode.argument)
        && ts.isStringLiteralLike(typeNode.argument.literal)) {
        pushRef(typeNode.argument.literal.text, true, null);
      } else if (ts.isJSDocImportTag(typeNode) && typeNode.moduleSpecifier
        && ts.isStringLiteralLike(typeNode.moduleSpecifier)) {
        pushRef(typeNode.moduleSpecifier.text, true, null);
      } else if (ts.isImportDeclaration(typeNode) && ts.isStringLiteralLike(typeNode.moduleSpecifier)) {
        pushRef(typeNode.moduleSpecifier.text, true, null);
      } else if (ts.isExportDeclaration(typeNode) && typeNode.moduleSpecifier
        && ts.isStringLiteralLike(typeNode.moduleSpecifier)) {
        pushRef(typeNode.moduleSpecifier.text, true, null);
      } else if (ts.isImportEqualsDeclaration(typeNode) && ts.isExternalModuleReference(typeNode.moduleReference)) {
        const expr = unwrapExpr(typeNode.moduleReference.expression);
        if (expr && ts.isStringLiteralLike(expr)) pushRef(expr.text, true, null);
      }
      ts.forEachChild(typeNode, visitTypeForImports);
    };

    const visit = (node, allowVite = initialAllowViteAssetQuery, inUnbundledScript = initialInUnbundledScript) => {
      if (node.jsDoc) {
        for (const doc of node.jsDoc) visitTypeForImports(doc);
      }
      if (ts.isExpressionWithTypeArguments(node)) {
        const isTypeOnlyHeritage = Boolean(
          node.parent && ts.isHeritageClause(node.parent)
          && !(node.parent.token === ts.SyntaxKind.ExtendsKeyword
            && node.parent.parent && ts.isClassLike(node.parent.parent)),
        );
        if (isTypeOnlyHeritage) {
          visitTypeForImports(node);
        } else {
          visit(node.expression, allowVite, inUnbundledScript);
          if (node.typeArguments) {
            for (const typeArg of node.typeArguments) visitTypeForImports(typeArg);
          }
        }
        return;
      }
      if (ts.isTypeNode(node) || ts.isInterfaceDeclaration(node)
        || ts.isTypeAliasDeclaration(node) || isAmbient(node)) {
        visitTypeForImports(node);
        return;
      }

      if (ts.isImportDeclaration(node) && ts.isStringLiteralLike(node.moduleSpecifier)) {
        const specifier = node.moduleSpecifier.text;
        const clause = node.importClause;
        if (!clause) {
          recordStaticSpec(specifier, false, null, node, 'meta-module', true, allowVite, inUnbundledScript);
          return;
        }
        if (clause.isTypeOnly) {
          pushRef(specifier, true, null, true, null, allowVite, inUnbundledScript);
          return;
        }
        const assetOnly = allowVite && isAssetOnlyQuery(specifier, path);
        const cleanSpec = stripSpecifierQuery(specifier);
        if (!assetOnly && OPAQUE_URL_SCHEME.test(cleanSpec)) {
          addOpaque('opaque-url-import', node);
        } else if (!assetOnly && META_MODULES.has(cleanSpec)) {
          const bindings = clause.namedBindings;
          const plainCreateRequire = specifier === 'node:module'
            && !clause.name
            && bindings && ts.isNamedImports(bindings)
            && bindings.elements.length === 1
            && !bindings.elements[0].isTypeOnly
            && !bindings.elements[0].propertyName
            && bindings.elements[0].name.text === 'createRequire';
          if (!plainCreateRequire) addOpaque('meta-module', node);
        }
        if (clause.namedBindings && ts.isNamespaceImport(clause.namedBindings)) {
          pushRef(specifier, false, null, true, node, allowVite, inUnbundledScript);
          return;
        }
        const names = [];
        if (clause.name) names.push('default');
        if (clause.namedBindings && ts.isNamedImports(clause.namedBindings)) {
          for (const el of clause.namedBindings.elements) {
            if (!el.isTypeOnly) names.push(el.propertyName ? el.propertyName.text : el.name.text);
          }
        }
        pushRef(specifier, false, names, true, node, allowVite, inUnbundledScript);
        return;
      }

      if (ts.isExportDeclaration(node) && node.moduleSpecifier && ts.isStringLiteralLike(node.moduleSpecifier)) {
        const specifier = node.moduleSpecifier.text;
        if (node.isTypeOnly) {
          pushRef(specifier, true, null, true, null, allowVite, inUnbundledScript);
          return;
        }
        let names = null;
        if (node.exportClause && ts.isNamedExports(node.exportClause)) {
          names = [];
          for (const el of node.exportClause.elements) {
            if (!el.isTypeOnly) names.push(el.propertyName ? el.propertyName.text : el.name.text);
          }
        }
        recordStaticSpec(specifier, false, names, node, 'meta-module', true, allowVite, inUnbundledScript);
        return;
      }

      if (ts.isImportEqualsDeclaration(node) && ts.isExternalModuleReference(node.moduleReference)) {
        const expr = unwrapExpr(node.moduleReference.expression);
        if (expr && ts.isStringLiteralLike(expr)) {
          recordStaticSpec(expr.text, node.isTypeOnly, null, node, 'meta-module', false, allowVite, inUnbundledScript);
        } else if (!node.isTypeOnly) {
          addOpaque('dynamic-require', node);
        }
        return;
      }

      if (ts.isNewExpression(node) && isWorkerCtor(node.expression)) {
        const arg0 = node.arguments?.[0] ?? null;
        const workerUrl = staticWorkerUrlSpec(arg0, path, scanOpts);
        if (workerUrl) {
          recordStaticSpec(workerUrl.specifier, false, null, node, 'meta-module', false, false, false);
        }
        if (inUnbundledScript || !isViteEsmPath(path) || !workerUrl?.scanned) {
          addOpaque('worker-load', node);
        }
      }

      if (ts.isNewExpression(node) && isResponseCtor(node.expression)) {
        const bodyArg = node.arguments?.[0] ?? null;
        const initArg = node.arguments?.[1] ?? null;
        if (!isEmptyResponseBody(bodyArg)) {
          const ct = responseInitContentTypeStatus(initArg);
          const staticBody = staticStringExpr(bodyArg);
          if (ct === 'safe') {
            // Static non-executable Content-Type (JSON, plain text, calendar, image, etc.).
          } else if (ct === 'default') {
            if (staticBody !== null) {
              scanHtmlDocument(staticBody, node, 'response');
            } else if (!isJsonStringifyCall(bodyArg)) {
              addOpaque('html-response', node);
            }
          } else if (ct === 'unknown') {
            addOpaque('html-response', node);
            if (staticBody !== null && staticBody.trim()) {
              scanHtmlDocument(staticBody, node, 'response');
              if (!/^\s*<(?:!doctype\b|[a-z])/iu.test(staticBody)) {
                inlineScriptCount += 1;
                const jsSource = ts.createSourceFile(
                  `${path}#response-unknown-${inlineScriptCount}.js`,
                  staticBody,
                  ts.ScriptTarget.Latest,
                  true,
                  ts.ScriptKind.JS,
                );
                scanSource(jsSource, false, true);
              }
            }
          } else if (staticBody !== null) {
            if (ct === 'js') {
              if (staticBody.trim()) {
                inlineScriptCount += 1;
                const jsSource = ts.createSourceFile(
                  `${path}#response-js-${inlineScriptCount}.js`,
                  staticBody,
                  ts.ScriptTarget.Latest,
                  true,
                  ts.ScriptKind.JS,
                );
                scanSource(jsSource, false, true);
              }
            } else if (ct === 'xml') {
              addOpaque('html-response', node);
              scanHtmlDocument(staticBody, node, 'response');
            } else {
              scanHtmlDocument(staticBody, node, 'response');
            }
          } else {
            addOpaque('html-response', node);
          }
        }
      }

      if (vdomIndirectFactoryNodes.has(node)) {
        addOpaque('dom-script-load', node);
      }

      if (ts.isCallExpression(node)) {
        if (vdomFactoryCalls.has(node)) {
          inspectVdomFactoryCall(node);
        }
        const callee = unwrapExpr(node.expression);
        if (callee?.kind === ts.SyntaxKind.ImportKeyword) {
          const arg = node.arguments[0] ? unwrapExpr(node.arguments[0]) : null;
          if (arg && ts.isStringLiteralLike(arg)) {
            recordStaticSpec(arg.text, false, null, node, 'meta-module', true, allowVite, inUnbundledScript);
          } else {
            addOpaque('dynamic-import', node);
          }
        } else if (isDirectRequireCallee(callee)) {
          const arg = node.arguments[0] ? unwrapExpr(node.arguments[0]) : null;
          if (arg && ts.isStringLiteralLike(arg)) {
            recordStaticSpec(arg.text, false, null, node, 'meta-module', false, allowVite, inUnbundledScript);
          } else {
            addOpaque('dynamic-require', node);
          }
        } else if (isWorkerCtor(callee)) {
          addOpaque('worker-load', node);
        } else {
          const prop = propAccessInfo(callee);
          if (prop && prop.name === 'glob' && isImportMeta(prop.receiver)) {
            addOpaque('import-meta-glob', node);
            if (node.typeArguments) {
              for (const typeArg of node.typeArguments) visitTypeForImports(typeArg);
            }
            for (const arg of node.arguments) visit(arg, allowVite, inUnbundledScript);
            return;
          }
          if (prop && DOM_CREATE_METHODS.has(prop.name)) {
            const isNs = prop.name === 'createElementNS';
            const tagArg = node.arguments[isNs ? 1 : 0];
            if (!tagArg || !isSafeNonScriptTag(tagArg, isNs)) {
              addOpaque('dom-script-load', node);
            }
          }
          if (prop && DOM_ATTR_METHODS.has(prop.name)) {
            const isNs = prop.name.endsWith('NS');
            const attrArg = node.arguments[isNs ? 1 : 0];
            if (!attrArg || !isSafeNonSrcdocAttrName(attrArg, isNs)) {
              addOpaque('raw-html', node);
            } else {
              const valArg = node.arguments[isNs ? 2 : 1];
              const attrNameLit = staticStringExpr(attrArg);
              const lowerAttr = attrNameLit ? localXmlName(attrNameLit, isNs).toLowerCase() : '';
              if (valArg && lowerAttr) {
                inspectDomUrlValue(
                  valArg,
                  node,
                  'dom-attr',
                  lowerAttr,
                  imageReceivers.has(prop.receiver),
                  embeddedDocReceivers.get(prop.receiver) ?? null,
                );
              }
            }
          }
          const isTrivialJsonLiteral = (text) => {
            const trimmed = text.trim();
            if (!trimmed) return true;
            if (!trimmed.startsWith('{') && !trimmed.startsWith('[')) return false;
            try {
              JSON.parse(trimmed);
              return true;
            } catch {
              return false;
            }
          };
          const auditStaticHttpBody = (staticBody, originNode, label) => {
            scanHtmlDocument(staticBody, originNode, label);
            if (!isTrivialJsonLiteral(staticBody)) {
              addOpaque('html-response', originNode);
              if (staticBody.trim() && !/^\s*<(?:!doctype\b|[a-z])/iu.test(staticBody)) {
                inlineScriptCount += 1;
                const jsSource = ts.createSourceFile(
                  `${path}#${label}-js-${inlineScriptCount}.js`,
                  staticBody,
                  ts.ScriptTarget.Latest,
                  true,
                  ts.ScriptKind.JS,
                );
                scanSource(jsSource, false, true);
              }
            }
          };
          if (prop && prop.name === 'end' && node.arguments.length > 0
            && !clientReqReceivers.has(prop.receiver) && !writeStreamReceivers.has(prop.receiver)) {
            const bodyArg = node.arguments[0];
            if (!isEmptyResponseBody(bodyArg) && !isJsonStringifyCall(bodyArg)) {
              const staticBody = staticStringExpr(bodyArg);
              if (staticBody !== null) {
                auditStaticHttpBody(staticBody, node, 'http-end');
              } else {
                addOpaque('html-response', node);
              }
            }
          }
          if (prop && prop.name === 'send' && node.arguments.length > 0) {
            const bodyArg = node.arguments[0];
            const staticBody = staticStringExpr(bodyArg);
            const isResp = isResponseReceiver(prop.receiver);
            const isConservativeSend = node.arguments.length === 1 && !isNonHttpSendReceiver(prop.receiver);
            if (staticBody !== null) {
              if (isResp || isConservativeSend) {
                auditStaticHttpBody(staticBody, node, 'http-send');
              } else {
                scanHtmlDocument(staticBody, node, 'http-send');
              }
            } else if (!isEmptyResponseBody(bodyArg) && !isJsonStringifyCall(bodyArg) && (isResp || isConservativeSend)) {
              addOpaque('html-response', node);
            }
          }
          if (prop && ((prop.name === 'setHeader' && !clientReqReceivers.has(prop.receiver))
            || ((prop.name === 'set' || prop.name === 'append') && propAccessInfo(prop.receiver)?.name === 'headers')
            || ((prop.name === 'set' || prop.name === 'header' || prop.name === 'append') && isResponseReceiver(prop.receiver)))) {
            if (node.arguments.length === 1 && (prop.name === 'set' || prop.name === 'header')) {
              const ct = headersObjectContentTypeStatus(node.arguments[0]);
              if (ct !== 'safe' && ct !== 'missing') {
                addOpaque('html-response', node);
              }
            } else {
              const nameLit = node.arguments[0] ? staticStringExpr(node.arguments[0]) : null;
              if (nameLit === null || nameLit.toLowerCase() === 'content-type') {
                const valLit = node.arguments[1] ? staticStringExpr(node.arguments[1]) : null;
                if (valLit === null || mimeKind(valLit) !== 'safe') {
                  addOpaque('html-response', node);
                }
              }
            }
          }
          if (prop && (prop.name === 'type' || prop.name === 'contentType')
            && node.arguments.length > 0 && isResponseReceiver(prop.receiver)) {
            const valLit = staticStringExpr(node.arguments[0]);
            if (valLit === null || mimeKind(valLit) !== 'safe') {
              addOpaque('html-response', node);
            }
          }
          if (prop && prop.name === 'writeHead' && node.arguments.length >= 2) {
            const headersArg = node.arguments[node.arguments.length - 1];
            const isStatusMessageOnly = node.arguments.length === 2 && staticStringExpr(headersArg) !== null;
            if (!isStatusMessageOnly) {
              const ct = headersObjectContentTypeStatus(headersArg);
              if (ct !== 'safe' && ct !== 'missing') {
                addOpaque('html-response', node);
              }
            }
          }
          if (prop && prop.name === 'register' && propAccessInfo(prop.receiver)?.name === 'serviceWorker') {
            addOpaque('service-worker-load', node);
          }
          if (prop && prop.name === 'get' && isIdentifierNamed(prop.receiver, new Set(['Reflect']))) {
            const target = node.arguments[0];
            const keyArg = node.arguments[1] ? unwrapExpr(node.arguments[1]) : null;
            const keyLit = keyArg && ts.isStringLiteralLike(keyArg) ? keyArg.text : null;
            if (isIdentifierNamed(target, SPECIAL_RECEIVERS)
              && (keyLit === null || SPECIAL_BRACKET_KEYS.has(keyLit))) {
              addOpaque('indirect-loader', node);
            } else if ((keyLit === 'write' && !isSafeNonHtmlWriteReceiver(target))
              || (keyLit !== null && (DOM_HTML_WRITE_METHODS.has(keyLit) || DOM_ATTR_METHODS.has(keyLit)))) {
              addOpaque('raw-html', node);
            } else if (keyLit !== null && (keyLit === 'Response' || HTTP_HEADER_METHODS.has(keyLit))) {
              addOpaque('html-response', node);
            }
          }
          if (prop && ((prop.name === 'set' && isIdentifierNamed(prop.receiver, new Set(['Reflect'])))
            || (prop.name === 'defineProperty' && isIdentifierNamed(prop.receiver, new Set(['Object']))))) {
            const keyArg = node.arguments[1] ? unwrapExpr(node.arguments[1]) : null;
            const keyLit = keyArg && ts.isStringLiteralLike(keyArg) ? keyArg.text : null;
            const target = node.arguments[0] ? unwrapParens(node.arguments[0]) : null;
            const isImg = Boolean(target && imageReceivers.has(target));
            const embedTag = embeddedDocTagFor(node.arguments[0]);
            if (keyLit === null) {
              if (embedTag) addOpaque('raw-html', node);
            } else if (DOM_HTML_ASSIGN_PROPS.has(keyLit) || isRawHtmlPropKey(keyLit)) {
              addOpaque('raw-html', node);
            } else if (prop.name === 'set' && node.arguments[2]) {
              inspectDomUrlValue(node.arguments[2], node, 'dom-prop', keyLit.toLowerCase(), isImg, embedTag);
            } else if (prop.name === 'defineProperty' && node.arguments[2]) {
              const lowerKey = keyLit.toLowerCase();
              const isEmbedAttr = Boolean(embedTag && isEmbeddedDocAttrForTag(embedTag, lowerKey));
              const desc = unwrapExpr(node.arguments[2]);
              if (desc && ts.isObjectLiteralExpression(desc)) {
                for (const dProp of desc.properties) {
                  if (ts.isPropertyAssignment(dProp)) {
                    const dKey = staticPropKey(dProp.name);
                    if (dKey === 'value') {
                      inspectDomUrlValue(dProp.initializer, node, 'dom-prop', lowerKey, isImg, embedTag);
                    } else if (isEmbedAttr && (dKey === null || dKey === 'get')) {
                      addOpaque('raw-html', node);
                    }
                  } else if (ts.isShorthandPropertyAssignment(dProp)) {
                    if (dProp.name.text === 'value') {
                      inspectDomUrlValue(dProp.name, node, 'dom-prop', lowerKey, isImg, embedTag);
                    } else if (isEmbedAttr && dProp.name.text === 'get') {
                      addOpaque('raw-html', node);
                    }
                  } else if (isEmbedAttr) {
                    addOpaque('raw-html', node);
                  }
                }
              } else if (isEmbedAttr) {
                addOpaque('raw-html', node);
              }
            }
          }
          if (prop && prop.name === 'defineProperties' && isIdentifierNamed(prop.receiver, new Set(['Object']))
            && node.arguments.length >= 2) {
            const target = unwrapParens(node.arguments[0]);
            const isImg = Boolean(target && imageReceivers.has(target));
            const embedTag = embeddedDocTagFor(node.arguments[0]);
            const propsObj = unwrapExpr(node.arguments[1]);
            if (!propsObj || !ts.isObjectLiteralExpression(propsObj)) {
              if (embedTag) addOpaque('raw-html', node);
            } else {
              for (const pProp of propsObj.properties) {
                if (ts.isPropertyAssignment(pProp)) {
                  const pKey = staticPropKey(pProp.name);
                  if (pKey === null) {
                    if (embedTag) addOpaque('raw-html', node);
                  } else if (DOM_HTML_ASSIGN_PROPS.has(pKey) || isRawHtmlPropKey(pKey)) {
                    addOpaque('raw-html', node);
                  } else {
                    const lowerKey = pKey.toLowerCase();
                    const isEmbedAttr = Boolean(embedTag && isEmbeddedDocAttrForTag(embedTag, lowerKey));
                    const desc = unwrapExpr(pProp.initializer);
                    if (desc && ts.isObjectLiteralExpression(desc)) {
                      for (const dProp of desc.properties) {
                        if (ts.isPropertyAssignment(dProp)) {
                          const dKey = staticPropKey(dProp.name);
                          if (dKey === 'value') inspectDomUrlValue(dProp.initializer, node, 'dom-prop', lowerKey, isImg, embedTag);
                          else if (isEmbedAttr && (dKey === null || dKey === 'get')) addOpaque('raw-html', node);
                        } else if (ts.isShorthandPropertyAssignment(dProp)) {
                          if (dProp.name.text === 'value') inspectDomUrlValue(dProp.name, node, 'dom-prop', lowerKey, isImg, embedTag);
                          else if (isEmbedAttr && dProp.name.text === 'get') addOpaque('raw-html', node);
                        } else if (isEmbedAttr) {
                          addOpaque('raw-html', node);
                        }
                      }
                    } else if (isEmbedAttr) {
                      addOpaque('raw-html', node);
                    }
                  }
                } else if (ts.isShorthandPropertyAssignment(pProp)) {
                  const pKey = pProp.name.text;
                  if (DOM_HTML_ASSIGN_PROPS.has(pKey) || isRawHtmlPropKey(pKey)
                    || (embedTag && isEmbeddedDocAttrForTag(embedTag, pKey.toLowerCase()))) {
                    addOpaque('raw-html', node);
                  }
                } else if (embedTag) {
                  addOpaque('raw-html', node);
                }
              }
            }
          }
          if (prop && prop.name === 'assign' && isIdentifierNamed(prop.receiver, new Set(['Object']))
            && node.arguments.length >= 2) {
            const target = unwrapParens(node.arguments[0]);
            const isImg = Boolean(target && imageReceivers.has(target));
            const embedTag = embeddedDocTagFor(node.arguments[0]);
            for (const srcArg of node.arguments.slice(1)) {
              if (ts.isSpreadElement(srcArg)) {
                if (embedTag) addOpaque('raw-html', node);
                continue;
              }
              const srcObj = unwrapExpr(srcArg);
              if (!srcObj || !ts.isObjectLiteralExpression(srcObj)) {
                if (embedTag) addOpaque('raw-html', node);
                continue;
              }
              for (const sProp of srcObj.properties) {
                if (ts.isPropertyAssignment(sProp)) {
                  const sKey = staticPropKey(sProp.name);
                  if (sKey === null) {
                    if (embedTag) addOpaque('raw-html', node);
                  } else if (DOM_HTML_ASSIGN_PROPS.has(sKey) || isRawHtmlPropKey(sKey)) {
                    addOpaque('raw-html', node);
                  } else {
                    inspectDomUrlValue(sProp.initializer, node, 'dom-prop', sKey.toLowerCase(), isImg, embedTag);
                  }
                } else if (ts.isShorthandPropertyAssignment(sProp)) {
                  const sKey = sProp.name.text;
                  if (DOM_HTML_ASSIGN_PROPS.has(sKey) || isRawHtmlPropKey(sKey)) {
                    addOpaque('raw-html', node);
                  } else {
                    inspectDomUrlValue(sProp.name, node, 'dom-prop', sKey.toLowerCase(), isImg, embedTag);
                  }
                } else if (embedTag) {
                  addOpaque('raw-html', node);
                } else if (ts.isGetAccessorDeclaration(sProp)) {
                  const sKey = staticPropKey(sProp.name);
                  if (sKey !== null && (DOM_HTML_ASSIGN_PROPS.has(sKey) || isRawHtmlPropKey(sKey))) {
                    addOpaque('raw-html', node);
                  }
                }
              }
            }
          }
          if (callee && ts.isIdentifier(callee) && callee.text === 'createRequire'
            && !isDirectCreateRequireCall(node)) {
            addOpaque('indirect-loader', node);
          }
        }
      }

      if (ts.isBindingElement(node)) {
        let key = null;
        if (node.propertyName) {
          if (ts.isIdentifier(node.propertyName) || ts.isStringLiteralLike(node.propertyName)) {
            key = node.propertyName.text;
          } else if (ts.isComputedPropertyName(node.propertyName)) {
            const inner = unwrapExpr(node.propertyName.expression);
            if (inner && ts.isStringLiteralLike(inner)) {
              key = inner.text;
            } else {
              const owner = node.parent?.parent;
              const rhs = owner && ts.isVariableDeclaration(owner) ? owner.initializer : null;
              if (rhs && (isIdentifierNamed(rhs, SPECIAL_RECEIVERS) || isImportMeta(rhs)
                || isIdentifierNamed(rhs, new Set(['require'])))) {
                addOpaque('indirect-loader', node);
              }
            }
          }
        } else if (ts.isIdentifier(node.name)) {
          key = node.name.text;
        }
        if (key && SENSITIVE_PROPS.has(key)) {
          const owner = node.parent?.parent;
          const rhs = owner && ts.isVariableDeclaration(owner) ? owner.initializer : null;
          if (!(key === 'write' && rhs && isSafeNonHtmlWriteReceiver(rhs))) {
            addOpaque(sensitivePropKind(key), node);
          }
        }
      }

      if (ts.isPropertyAccessExpression(node)) {
        const name = node.name.text;
        if (name === 'getBuiltinModule') {
          addOpaque('indirect-loader', node);
        } else if (name === 'require') {
          if (!(isDirectRequireReceiver(node.expression) && isDirectRequirePropCall(node))) {
            addOpaque('indirect-loader', node);
          }
        } else if (name === 'eval' || name === 'Function') {
          addOpaque('code-eval', node);
        } else if (name === 'importScripts') {
          addOpaque('worker-load', node);
        } else if (WORKER_CTORS.has(name)) {
          if (!(isIdentifierNamed(node.expression, SPECIAL_RECEIVERS) && isDirectWorkerNewCallee(node))) {
            addOpaque('worker-load', node);
          }
        } else if (DOM_CREATE_METHODS.has(name)) {
          if (!isDirectRequirePropCall(node)) {
            addOpaque('dom-script-load', node);
          }
        } else if (DOM_ATTR_METHODS.has(name)) {
          if (!isDirectRequirePropCall(node)) {
            addOpaque('raw-html', node);
          }
        } else if (HTTP_HEADER_METHODS.has(name)) {
          if (!isDirectRequirePropCall(node)) {
            addOpaque('html-response', node);
          }
        } else if (name === 'Response') {
          if (!(isIdentifierNamed(node.expression, SPECIAL_RECEIVERS) && isSafeDirectResponseUse(node))) {
            addOpaque('html-response', node);
          }
        } else if (name === 'serviceWorker') {
          if (!isDirectSafeServiceWorkerAccess(node)) {
            addOpaque('service-worker-load', node);
          }
        } else if (isRawHtmlPropKey(name) || DOM_HTML_WRITE_METHODS.has(name)
          || (name === 'write' && !isSafeNonHtmlWriteReceiver(node.expression)
            && !clientReqReceivers.has(node.expression) && !writeStreamReceivers.has(node.expression))) {
          addOpaque('raw-html', node);
        }
      }

      if (ts.isElementAccessExpression(node) && node.argumentExpression) {
        const arg = unwrapExpr(node.argumentExpression);
        if (arg && ts.isNumericLiteral(arg)) {
          ts.forEachChild(node, (child) => visit(child, allowVite, inUnbundledScript));
          return;
        }
        const lit = arg && ts.isStringLiteralLike(arg) ? arg.text : null;
        const isSpecial = isIdentifierNamed(node.expression, SPECIAL_RECEIVERS)
          || isImportMeta(node.expression)
          || isIdentifierNamed(node.expression, new Set(['require']));
        if (lit && SENSITIVE_PROPS.has(lit)) {
          const directReq = lit === 'require' && isDirectRequireReceiver(node.expression) && isDirectRequirePropCall(node);
          const directWorker = WORKER_CTORS.has(lit) && isIdentifierNamed(node.expression, SPECIAL_RECEIVERS) && isDirectWorkerNewCallee(node);
          const directDomCreate = DOM_CREATE_METHODS.has(lit) && isDirectRequirePropCall(node);
          const directDomAttr = DOM_ATTR_METHODS.has(lit) && isDirectRequirePropCall(node);
          const directHttpHeader = HTTP_HEADER_METHODS.has(lit) && isDirectRequirePropCall(node);
          const directResponse = lit === 'Response' && isIdentifierNamed(node.expression, SPECIAL_RECEIVERS) && isSafeDirectResponseUse(node);
          const directSafeSw = lit === 'serviceWorker' && isDirectSafeServiceWorkerAccess(node);
          const safeWrite = lit === 'write' && (isSafeNonHtmlWriteReceiver(node.expression)
            || clientReqReceivers.has(node.expression) || writeStreamReceivers.has(node.expression));
          if (!directReq && !directWorker && !directDomCreate && !directDomAttr && !directHttpHeader && !directResponse && !directSafeSw && !safeWrite) {
            addOpaque(sensitivePropKind(lit), node);
          }
        } else if (isSpecial && (lit === null || SPECIAL_BRACKET_KEYS.has(lit))) {
          const isGlobCall = lit === 'glob' && isImportMeta(node.expression) && isDirectRequirePropCall(node);
          if (!isGlobCall) addOpaque(isImportMeta(node.expression) ? 'import-meta-glob' : 'indirect-loader', node);
        }
      }

      if (ts.isIdentifier(node)) {
        const p = node.parent;
        const isExportAlias = ts.isExportSpecifier(p) && (
          Boolean(p.propertyName && p.name === node)
          || p.isTypeOnly
          || Boolean(p.parent?.parent?.isTypeOnly)
          || Boolean(p.parent?.parent?.moduleSpecifier)
        );
        const isNonValueName = (
          (ts.isPropertyAccessExpression(p) && p.name === node)
          || (ts.isPropertyAssignment(p) && p.name === node)
          || (ts.isBindingElement(p) && p.propertyName === node)
          || (ts.isMethodDeclaration(p) && p.name === node)
          || (ts.isPropertyDeclaration(p) && p.name === node)
          || (ts.isGetAccessorDeclaration(p) && p.name === node)
          || (ts.isSetAccessorDeclaration(p) && p.name === node)
          || ts.isImportSpecifier(p)
          || isExportAlias
          || (ts.isJsxAttribute(p) && p.name === node)
        );
        if (!isNonValueName) {
          if (node.text === 'getBuiltinModule') {
            addOpaque('indirect-loader', p ?? node);
          } else if (node.text === 'eval' || node.text === 'Function') {
            addOpaque('code-eval', p ?? node);
          } else if (node.text === 'importScripts') {
            addOpaque('worker-load', p ?? node);
          } else if (WORKER_CTORS.has(node.text)) {
            if (!isDirectWorkerNewCallee(node)) addOpaque('worker-load', p ?? node);
          } else if (node.text === 'Response') {
            if (!isSafeDirectResponseUse(node)) addOpaque('html-response', p ?? node);
          } else if (node.text === 'createRequire') {
            const { node: wrapped, parent } = unwrappedParent(node);
            const ok = parent && ts.isCallExpression(parent) && parent.expression === wrapped
              && isDirectCreateRequireCall(parent);
            if (!ok) addOpaque('indirect-loader', parent ?? node);
          } else if (node.text === 'require') {
            const { node: wrapped, parent } = unwrappedParent(node);
            const okDecl = parent && ts.isVariableDeclaration(parent) && parent.name === wrapped
              && parent.initializer && ts.isCallExpression(unwrapExpr(parent.initializer))
              && isIdentifierNamed(unwrapExpr(parent.initializer).expression, new Set(['createRequire']))
              && isImportMetaUrl(unwrapExpr(parent.initializer).arguments?.[0])
              && parent.parent && ts.isVariableDeclarationList(parent.parent)
              && Boolean(parent.parent.flags & ts.NodeFlags.Const);
            const okCall = parent && ts.isCallExpression(parent) && parent.expression === wrapped;
            const okResolve = parent && ts.isPropertyAccessExpression(parent)
              && parent.expression === wrapped && parent.name.text === 'resolve';
            if (!okDecl && !okCall && !okResolve) addOpaque('indirect-loader', parent ?? node);
          }
        }
      }

      if (ts.isBinaryExpression(node) && ASSIGN_OPS.has(node.operatorToken.kind)) {
        const lhs = unwrapExpr(node.left);
        const prop = lhs ? propAccessInfo(lhs) : null;
        if (prop && DOM_HTML_ASSIGN_PROPS.has(prop.name)) {
          addOpaque('raw-html', node);
        } else if (prop) {
          inspectDomUrlValue(
            node.right,
            node,
            'dom-prop',
            prop.name.toLowerCase(),
            imageReceivers.has(prop.receiver),
            embeddedDocReceivers.get(prop.receiver) ?? null,
          );
        } else if (lhs && ts.isElementAccessExpression(lhs)) {
          if (embeddedDocTagFor(lhs.expression)) {
            addOpaque('raw-html', node);
          }
        }
      }

      if (ts.isPropertyAssignment(node) || ts.isGetAccessorDeclaration(node)) {
        const propKey = staticPropKey(node.name);
        if (propKey !== null && (isRawHtmlPropKey(propKey) || DOM_HTML_ASSIGN_PROPS.has(propKey))) {
          addOpaque('raw-html', node);
        }
      } else if (ts.isShorthandPropertyAssignment(node)
        && (isRawHtmlPropKey(node.name.text) || DOM_HTML_ASSIGN_PROPS.has(node.name.text))) {
        addOpaque('raw-html', node);
      }

      if (/\.(?:astro|mdx|[jt]sx)$/u.test(path) && source === rootSource) {
        if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
          const tagInfo = tagInfoByNode.get(node.tagName) ?? null;
          const literalScriptTag = isHtmlScriptTagName(node.tagName);
          const resolvedScriptTag = literalScriptTag || tagInfoHasScript(tagInfo);
          if (!literalScriptTag && !isHtmlTagName(node.tagName) && tagInfo?.kind === 'dynamic') {
            addOpaque('dom-script-load', node);
          }
          if (resolvedScriptTag) {
            const info = astroScriptTagInfo(node, source);
            if (info.hasDynamicSrc) addOpaque('dynamic-script-src', node);
            if (info.isImportMap && ts.isJsxSelfClosingElement(node) && !(path.endsWith('.astro') && literalScriptTag)) {
              addOpaque('importmap-script', node);
            }
            if ((info.hasSetDirective || info.hasRawHtml) && !info.isInertData) addOpaque('dynamic-inline-script', node);
            else if (info.hasSpread) addOpaque('dynamic-script-attrs', node);
            else if (info.hasDynamicType) addOpaque('dynamic-script-type', node);
            if (!info.isInertData) {
              for (const { src, isHref } of info.literalSrcs) {
                externalScriptCandidates.push({ node, literalSrc: src, isHref, attrCount: info.attrCount });
              }
            }
            if ((!path.endsWith('.astro') || !literalScriptTag) && info.childrenProps.length > 0) {
              if (info.isImportMap) {
                addOpaque('importmap-script', node);
              } else if (info.isExecutable || info.hasDynamicType) {
                for (const cp of info.childrenProps) {
                  if (cp.dynamic) {
                    addOpaque('dynamic-inline-script', node);
                  } else if (cp.literal && cp.literal.trim()) {
                    inlineScriptCount += 1;
                    const scriptSource = ts.createSourceFile(
                      `${path}#script-prop-${inlineScriptCount}.js`,
                      cp.literal,
                      ts.ScriptTarget.Latest,
                      true,
                      ts.ScriptKind.JS,
                    );
                    scanSource(scriptSource, false, true);
                  }
                }
              }
            }
          } else {
            const isHtml = isHtmlTagName(node.tagName) || tagInfoIsHtml(tagInfo);
            const isAstroOrMdx = path.endsWith('.astro') || path.endsWith('.mdx');
            const isAstroFragment = ts.isIdentifier(node.tagName) && node.tagName.text === 'Fragment';
            for (const attr of node.attributes.properties) {
              if (ts.isJsxSpreadAttribute(attr)) {
                const mustCheckSpread = !path.endsWith('.astro') || isHtml || isAstroFragment;
                if (mustCheckSpread
                  && !isGeneratedMdxWrapperSpread(path, node, attr)
                  && !inspectStaticPropsSpread(attr.expression, node, attr, isHtml, isAstroOrMdx)) {
                  addOpaque('raw-html', node, `<${node.tagName.getText(source)} ${preserveSource(attr.getText(source))}>`);
                }
                continue;
              }
              if (!ts.isJsxAttribute(attr)) continue;
              const attrName = attr.name.getText(source);
              if (attrName === 'set:html' || isRawHtmlPropKey(attrName)) {
                addOpaque('raw-html', node, `<${node.tagName.getText(source)} ${preserveSource(attr.getText(source))}>`);
              } else if (attrName === 'is:raw' && ts.isJsxSelfClosingElement(node)) {
                addOpaque('raw-html', node);
              }
            }
          }
          if (isHtmlTagName(node.tagName) || tagInfoIsHtml(tagInfo)) {
            const lowerTags = isHtmlTagName(node.tagName)
              ? [jsxLocalTagName(node.tagName)?.toLowerCase() ?? '']
              : tagInfoEmbeddedDocs(tagInfo);
            for (const attr of node.attributes.properties) {
              if (!ts.isJsxAttribute(attr) || !attr.initializer) continue;
              const attrName = attr.name.getText(source);
              const lowerAttrName = attrName.toLowerCase();
              const matchedEmbeddedTag = lowerTags.find((t) => isEmbeddedDocAttrForTag(t, lowerAttrName));
              if ((path.endsWith('.astro') || path.endsWith('.mdx')) && /^on[a-z]+$/u.test(lowerAttrName)) {
                const attrExprText = `<${node.tagName.getText(source)} ${preserveSource(attr.getText(source))}>`;
                if (ts.isStringLiteral(attr.initializer)) {
                  scanInlineJsSnippet(decodeHTML(attr.initializer.text), 'event');
                } else if (ts.isJsxExpression(attr.initializer) && attr.initializer.expression) {
                  inspectEventHandlerExpr(attr.initializer.expression, node, 'event', true, attrExprText);
                } else {
                  addOpaque('dynamic-inline-script', node, attrExprText);
                }
              } else if (matchedEmbeddedTag) {
                const attrExprText = `<${node.tagName.getText(source)} ${preserveSource(attr.getText(source))}>`;
                if (ts.isStringLiteral(attr.initializer)) {
                  inspectEmbeddedDocUrl(decodeHTML(attr.initializer.text), node, matchedEmbeddedTag, 0, attrExprText);
                } else if (ts.isJsxExpression(attr.initializer) && attr.initializer.expression) {
                  if (!inspectEmbeddedDocExpr(attr.initializer.expression, node, matchedEmbeddedTag, attrExprText)) {
                    addOpaque('raw-html', node, attrExprText);
                  }
                } else {
                  addOpaque('raw-html', node, attrExprText);
                }
              } else if (isJsUrlAttrName(lowerAttrName)) {
                const attrExprText = `<${node.tagName.getText(source)} ${preserveSource(attr.getText(source))}>`;
                if (ts.isStringLiteral(attr.initializer)) {
                  const urlText = decodeHTML(attr.initializer.text);
                  if (JS_URL_SCHEME.test(urlText)) {
                    scanInlineJsSnippet(urlText.replace(JS_URL_SCHEME, ''), 'jsurl');
                  }
                } else if (ts.isJsxExpression(attr.initializer) && attr.initializer.expression) {
                  inspectJsUrlExpr(attr.initializer.expression, node, 'jsurl', attrExprText);
                }
              }
            }
          }
        }
        if (ts.isJsxElement(node)) {
          const openTagInfo = tagInfoByNode.get(node.openingElement.tagName) ?? null;
          const literalScriptTag = isHtmlScriptTagName(node.openingElement.tagName);
          const resolvedScriptTag = literalScriptTag || tagInfoHasScript(openTagInfo);
          const hasIsRaw = node.openingElement.attributes.properties.some(
            (attr) => ts.isJsxAttribute(attr) && attr.name.getText(source) === 'is:raw',
          );
          if (hasIsRaw && !resolvedScriptTag) {
            addOpaque('raw-html', node);
          }
          if (resolvedScriptTag) {
            const info = astroScriptTagInfo(node.openingElement, source);
            if (info.isImportMap && !(path.endsWith('.astro') && literalScriptTag)) {
              addOpaque('importmap-script', node);
            }
            if (path.endsWith('.astro') && literalScriptTag) {
              visit(node.openingElement, allowVite, inUnbundledScript);
              return;
            }
            if (info.isExecutable || info.hasDynamicType) {
              const staticChunks = [];
              for (const child of node.children) {
                if (ts.isJsxExpression(child) && child.expression) {
                  const s = staticStringExpr(child.expression);
                  if (s !== null) {
                    staticChunks.push(s);
                  } else {
                    addOpaque('dynamic-inline-script', node);
                  }
                } else if (ts.isJsxText(child)) {
                  staticChunks.push(child.text);
                }
              }
              const bodyText = stripXmlCdata(staticChunks.join(''));
              if (bodyText.trim()) {
                inlineScriptCount += 1;
                const scriptSource = ts.createSourceFile(
                  `${path}#script-${inlineScriptCount}.js`,
                  bodyText,
                  ts.ScriptTarget.Latest,
                  true,
                  ts.ScriptKind.JS,
                );
                scanSource(scriptSource, false, true);
              }
            }
          }
        }
      }

      ts.forEachChild(node, (child) => visit(child, allowVite, inUnbundledScript));
    };

    const hasExecutableDtsStatements = (src) => src.statements.some((stmt) => !(
      ts.isImportDeclaration(stmt)
      || ts.isExportDeclaration(stmt)
      || ts.isInterfaceDeclaration(stmt)
      || ts.isTypeAliasDeclaration(stmt)
      || ts.isModuleDeclaration(stmt)
      || ts.isEmptyStatement(stmt)
      || isAmbient(stmt)
    ));

    if (isHtmlFile && source === rootSource) {
      const docNode = { pos: 0, end: text.length, getText: () => text };
      if (/\.xhtml$/iu.test(path)) {
        const digest = createHash('sha256').update(preserveSource(text)).digest('hex');
        addOpaque('html-response', docNode, `xhtml-file:${path}#sha256:${digest}`);
      }
      scanHtmlDocument(text, docNode, 'html-file');
      return tagExportedScope;
    }

    if (isDeclarationPath(path) && source === rootSource
      && !isDeployableRoutePath(path) && !hasExecutableDtsStatements(source)) {
      visitTypeForImports(source);
      return tagExportedScope;
    }

    visit(source, initialAllowViteAssetQuery, initialInUnbundledScript);
    return tagExportedScope;
  };

  let astroFrontmatterTagScope = null;
  if (astro?.frontmatter.trim()) {
    const fmSource = ts.createSourceFile(`${path}#frontmatter.ts`, astro.frontmatter, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
    astroFrontmatterTagScope = scanSource(fmSource, isViteEsmPath(path), false);
  }
  scanSource(rootSource, isViteEsmPath(path), false, astroFrontmatterTagScope);

  const bundledExternalSrcs = new Set();
  if (astro) {
    for (const expr of astro.importMaps) {
      opaqueLoads.push({ kind: 'importmap-script', expr });
    }
    let scriptIdx = 0;
    for (const { code: scriptCode, bundled } of astro.inlineScripts) {
      scriptIdx += 1;
      const scriptSource = ts.createSourceFile(
        `${path}#${bundled ? 'bundled' : 'inline'}-script-${scriptIdx}.ts`,
        scriptCode,
        ts.ScriptTarget.Latest,
        true,
        ts.ScriptKind.TS,
      );
      scanSource(scriptSource, bundled && isViteEsmPath(path), !bundled);
    }
    for (const src of astro.externalScripts) {
      bundledExternalSrcs.add(src);
      const assetOnly = isAssetOnlyQuery(src, path);
      const resolvedPackage = normalizePackageSpecifier(path, src, repoRoot);
      references.push({
        specifier: src,
        resolvedPackage,
        typeOnly: false,
        assetOnly,
        names: null,
      });
      if (!assetOnly) {
        const clean = stripSpecifierQuery(src);
        const expr = `<script src=${JSON.stringify(src)}>`;
        if (OPAQUE_URL_SCHEME.test(clean)) {
          opaqueLoads.push({ kind: 'opaque-url-import', expr });
        } else if (clean.startsWith('#')) {
          opaqueLoads.push({ kind: 'subpath-import', expr });
        } else if (isDeclarationPath(clean)
          || resolveRepoModules(path, src, repoRoot, scanOpts).some((hit) => isDeclarationPath(hit.rel))) {
          opaqueLoads.push({ kind: 'declaration-import', expr });
        } else if (META_MODULES.has(resolvedPackage)) {
          opaqueLoads.push({ kind: 'meta-module', expr });
        } else if (isWorkerQuery(src, path) && !isScannedModuleSpecifier(path, src, scanOpts)) {
          opaqueLoads.push({ kind: 'worker-load', expr });
        } else if (clean.startsWith('/') && !NON_CODE_ASSET_EXT.test(clean) && !isScannedModuleSpecifier(path, src, scanOpts)) {
          opaqueLoads.push({ kind: 'external-browser-import', expr });
        } else if (isOutOfTreeCodeImport(path, src, scanOpts)) {
          opaqueLoads.push({ kind: 'out-of-tree-import', expr });
        }
      }
    }
  }
  if (/\.(?:astro|mdx|[jt]sx)$/u.test(path)) {
    for (const { node, literalSrc, isHref, attrCount } of externalScriptCandidates) {
      const exactScriptTag = ts.isIdentifier(node.tagName) && node.tagName.text === 'script';
      if (isHref || !path.endsWith('.astro') || !exactScriptTag || attrCount > 1 || !bundledExternalSrcs.has(literalSrc)) {
        const expr = preserveSource(node.getText(rootSource));
        const key = `${rootSource.fileName}:external-inline-script:${node.pos}:${node.end}:${expr}`;
        if (!seenOpaque.has(key)) {
          seenOpaque.add(key);
          opaqueLoads.push({ kind: 'external-inline-script', expr });
        }
      }
    }
  }

  return { references, opaqueLoads };
}

export async function referencesOf({ path, text }, scanOpts = {}) {
  return (await scanModule({ path, text }, scanOpts)).references;
}

/** True when the file (or its scanned references) loads `astronomy-engine` statically at run time. */
export async function importsAstronomyEngine(input, scanOpts = {}) {
  const references = Array.isArray(input) ? input : (await scanModule(input, scanOpts)).references;
  return references.some(({ specifier, resolvedPackage, typeOnly, assetOnly }) => !typeOnly && !assetOnly
    && ASTRONOMY_ENGINE_SPECIFIER.test(resolvedPackage ?? stripSpecifierQuery(specifier)));
}

const ASSIGN_OPS = new Set([
  ts.SyntaxKind.EqualsToken,
  ts.SyntaxKind.PlusEqualsToken,
  ts.SyntaxKind.MinusEqualsToken,
  ts.SyntaxKind.BarBarEqualsToken,
  ts.SyntaxKind.AmpersandAmpersandEqualsToken,
  ts.SyntaxKind.QuestionQuestionEqualsToken,
]);

function patternMentionsName(pattern, name) {
  if (ts.isIdentifier(pattern)) return pattern.text === name;
  if (ts.isObjectBindingPattern(pattern) || ts.isArrayBindingPattern(pattern)) {
    return pattern.elements.some((el) => ts.isBindingElement(el) && patternMentionsName(el.name, name));
  }
  if (ts.isObjectLiteralExpression(pattern)) {
    return pattern.properties.some((prop) => {
      if (ts.isShorthandPropertyAssignment(prop)) return prop.name.text === name;
      if (ts.isPropertyAssignment(prop)) return patternMentionsName(prop.initializer, name);
      if (ts.isSpreadAssignment(prop)) return patternMentionsName(prop.expression, name);
      return false;
    });
  }
  if (ts.isArrayLiteralExpression(pattern)) {
    return pattern.elements.some((el) => patternMentionsName(el, name));
  }
  if (ts.isBinaryExpression(pattern) && pattern.operatorToken.kind === ts.SyntaxKind.EqualsToken) {
    return patternMentionsName(pattern.left, name);
  }
  return false;
}

async function parseModuleSources({ path, text }) {
  const isAstro = path.endsWith('.astro');
  const astro = isAstro ? await astroParts(path, text) : null;
  const code = astro ? astro.templateTsx : await codeOf(path, text);
  const rootSource = ts.createSourceFile(path, code, ts.ScriptTarget.Latest, true, scriptKind(path));
  const sources = [];
  if (astro?.frontmatter.trim()) {
    sources.push(ts.createSourceFile(`${path}#frontmatter.ts`, astro.frontmatter, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS));
  }
  sources.push(rootSource);
  if (astro) {
    let scriptIdx = 0;
    for (const { code: scriptCode, bundled } of astro.inlineScripts) {
      scriptIdx += 1;
      sources.push(ts.createSourceFile(
        `${path}#${bundled ? 'bundled' : 'inline'}-script-${scriptIdx}.ts`,
        scriptCode,
        ts.ScriptTarget.Latest,
        true,
        ts.ScriptKind.TS,
      ));
    }
  }
  return { rootSource, sources };
}

function collectBindingsFromParsed(path, parsed, name) {
  const { rootSource, sources } = parsed;
  const defs = [];

  const walkSource = (source) => {
    const visit = (node) => {
      if (ts.isTypeNode(node) || ts.isInterfaceDeclaration(node)
        || ts.isTypeAliasDeclaration(node) || isAmbient(node)) {
        return;
      }
      if (ts.isImportDeclaration(node) && ts.isStringLiteralLike(node.moduleSpecifier)) {
        const clause = node.importClause;
        if (!clause || clause.isTypeOnly) return;
        const spec = node.moduleSpecifier.text;
        if (clause.name?.text === name) defs.push(`import default from '${spec}'`);
        if (clause.namedBindings && ts.isNamespaceImport(clause.namedBindings)
          && clause.namedBindings.name.text === name) {
          defs.push(`import * from '${spec}'`);
        }
        if (clause.namedBindings && ts.isNamedImports(clause.namedBindings)) {
          for (const el of clause.namedBindings.elements) {
            if (!el.isTypeOnly && el.name.text === name) {
              defs.push(`import ${el.propertyName ? el.propertyName.text : el.name.text} from '${spec}'`);
            }
          }
        }
        return;
      }
      if (ts.isImportEqualsDeclaration(node) && !node.isTypeOnly && node.name.text === name) {
        defs.push(preserveSource(node.getText(source)));
        return;
      }
      if (ts.isVariableDeclaration(node)) {
        const flags = node.parent && ts.isVariableDeclarationList(node.parent) ? node.parent.flags : 0;
        const kw = (flags & ts.NodeFlags.Const) ? 'const' : ((flags & ts.NodeFlags.Let) ? 'let' : 'var');
        if (ts.isIdentifier(node.name) && node.name.text === name) {
          const init = node.initializer ? preserveSource(node.initializer.getText(source)) : 'undefined';
          defs.push(`${kw} ${name} = ${init}`);
        } else if (patternMentionsName(node.name, name)) {
          defs.push(`destruct:${kw} ${preserveSource(node.getText(source))}`);
        }
      }
      if ((ts.isFunctionDeclaration(node) || ts.isClassDeclaration(node)) && node.name?.text === name) {
        defs.push(`decl:${preserveSource(node.getText(source))}`);
      }
      if (ts.isParameter(node) && patternMentionsName(node.name, name)) {
        defs.push(`param:${preserveSource(node.getText(source))}`);
        const fn = node.parent;
        const call = fn && (ts.isFunctionExpression(fn) || ts.isArrowFunction(fn)) ? unwrappedParent(fn).parent : null;
        if (call && ts.isCallExpression(call)) {
          const callProp = propAccessInfo(call.expression);
          if (callProp && (callProp.name === 'then' || callProp.name === 'catch')) {
            const digest = createHash('sha256').update(preserveSource(call.getText(source))).digest('hex');
            defs.push(`callback-sha256:${digest}`);
          }
        }
      }
      if (ts.isBinaryExpression(node) && ASSIGN_OPS.has(node.operatorToken.kind)) {
        const lhs = unwrapExpr(node.left);
        if (lhs && patternMentionsName(lhs, name)) {
          defs.push(`assign:${preserveSource(node.getText(source))}`);
        } else {
          const member = lhs ? propAccessInfo(lhs) : null;
          if (member && isIdentifierNamed(member.receiver, new Set([name]))
            && SCRIPT_MUTATION_PROPS.has(member.name)) {
            defs.push(`member:${preserveSource(node.getText(source))}`);
          }
        }
      }
      if (ts.isCallExpression(node)) {
        const prop = propAccessInfo(node.expression);
        if (prop && (prop.name === 'setAttribute' || prop.name === 'setAttributeNS')
          && isIdentifierNamed(prop.receiver, new Set([name]))) {
          defs.push(`attr:${preserveSource(node.getText(source))}`);
        } else if (prop && prop.name === 'assign' && isIdentifierNamed(prop.receiver, new Set(['Object']))
          && node.arguments[0] && isIdentifierNamed(node.arguments[0], new Set([name]))) {
          defs.push(`assign-obj:${preserveSource(node.getText(source))}`);
        }
      }
      if (path.endsWith('.astro') && source === rootSource) {
        if (ts.isJsxAttribute(node) && node.name.getText(source) === 'define:vars'
          && node.initializer && ts.isJsxExpression(node.initializer) && node.initializer.expression) {
          const obj = unwrapExpr(node.initializer.expression);
          const affectsName = !obj || !ts.isObjectLiteralExpression(obj)
            || obj.properties.some((prop) => {
              if (ts.isSpreadAssignment(prop)) return true;
              if (ts.isShorthandPropertyAssignment(prop)) return prop.name.text === name;
              if (ts.isPropertyAssignment(prop)) {
                if (ts.isComputedPropertyName(prop.name)) return true;
                return (ts.isIdentifier(prop.name) || ts.isStringLiteralLike(prop.name)) && prop.name.text === name;
              }
              return true;
            });
          if (affectsName) {
            defs.push(`define-vars:${preserveSource(node.initializer.getText(source))}`);
          }
        }
        if (ts.isJsxElement(node) && isHtmlScriptTagName(node.openingElement.tagName)) {
          visit(node.openingElement);
          return;
        }
      }
      ts.forEachChild(node, visit);
    };
    visit(source);
  };

  for (const source of sources) walkSource(source);
  return defs;
}

/**
 * Every runtime declaration, import, parameter binding or assignment that
 * defines or mutates each name in `names`, parsing/compiling the file once.
 */
export async function bindingDefinitionsMany({ path, text }, names) {
  const parsed = await parseModuleSources({ path, text });
  const out = new Map();
  for (const name of new Set(names)) {
    out.set(name, collectBindingsFromParsed(path, parsed, name));
  }
  return out;
}

/**
 * Every runtime symbol name exported by a TypeScript/JavaScript module.
 */
export function exportedRuntimeNames({ path, text }) {
  const source = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true, scriptKind(path));
  const names = new Set();
  const hasExportMod = (node) => Boolean(node.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword));
  const hasDefaultMod = (node) => Boolean(node.modifiers?.some((m) => m.kind === ts.SyntaxKind.DefaultKeyword));
  const collectBindingNames = (binding) => {
    if (ts.isIdentifier(binding)) {
      names.add(binding.text);
    } else if (ts.isObjectBindingPattern(binding) || ts.isArrayBindingPattern(binding)) {
      for (const el of binding.elements) {
        if (ts.isBindingElement(el)) collectBindingNames(el.name);
      }
    }
  };
  for (const stmt of source.statements) {
    if (isAmbient(stmt)) continue;
    if (ts.isExportAssignment(stmt)) {
      names.add('default');
    } else if (ts.isExportDeclaration(stmt) && !stmt.isTypeOnly) {
      if (stmt.exportClause && ts.isNamedExports(stmt.exportClause)) {
        for (const el of stmt.exportClause.elements) {
          if (!el.isTypeOnly) names.add(el.name.text);
        }
      } else if (stmt.exportClause && ts.isNamespaceExport(stmt.exportClause)) {
        names.add(stmt.exportClause.name.text);
      } else {
        names.add('*');
      }
    } else if ((ts.isFunctionDeclaration(stmt) || ts.isClassDeclaration(stmt) || ts.isEnumDeclaration(stmt))
      && hasExportMod(stmt)) {
      if (hasDefaultMod(stmt)) names.add('default');
      else if (stmt.name) names.add(stmt.name.text);
    } else if (ts.isVariableStatement(stmt) && hasExportMod(stmt)) {
      for (const decl of stmt.declarationList.declarations) collectBindingNames(decl.name);
    }
  }
  return [...names].sort();
}

/**
 * Every runtime declaration, import, parameter binding or assignment that
 * defines or mutates `name` in a file, preserving source text (normalizing
 * only CRLF line endings).
 */
export async function bindingDefinitions({ path, text }, name) {
  return (await bindingDefinitionsMany({ path, text }, [name])).get(name);
}
