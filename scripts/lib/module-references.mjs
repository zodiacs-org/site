/*
 * Shared TypeScript, Astro and MDX syntax-tree scanner for module references
 * across repository tests (scripts/engine-coherence.test.mjs and
 * scripts/deltat-install-guard.test.mjs).
 *
 * .astro files are lowered with @astrojs/compiler's convertToTSX (for
 * frontmatter, <script> blocks and executable template/attribute expressions)
 * plus transform().scripts (for processed external <script src="..."> imports),
 * and .mdx files with @mdx-js/mdx's compileSync, so plain prose, comments,
 * string literals and declaration-level `import type` are never misclassified
 * as runtime loads while inline `import { type X }` (which emits a runtime
 * `import {}` under verbatimModuleSyntax), `module.require(...)`, and
 * `createRequire(...)` loaders are all captured.
 */
import { existsSync, readFileSync } from 'node:fs';
import { dirname, posix, relative, resolve } from 'node:path';
import { convertToTSX, transform } from '@astrojs/compiler';
import { compileSync } from '@mdx-js/mdx';
import picomatch from 'picomatch';
import { globSync, isDynamicPattern } from 'tinyglobby';
import ts from 'typescript';

const REPO_ROOT = resolve(import.meta.dirname, '../..');
const GLOB_IGNORE = ['**/node_modules/**', '**/dist/**', '**/.astro/**', '**/.git/**'];
const ASTRONOMY_ENGINE_SPECIFIER = /^astronomy-engine(?:\/|$)/u;
const MDX_FRONTMATTER = /^\uFEFF?---[ \t]*\r?\n[\s\S]*?\r?\n---[ \t]*(?:\r?\n|$)/u;

const TSCONFIG = existsSync(resolve(REPO_ROOT, 'tsconfig.json'))
  ? JSON.parse(readFileSync(resolve(REPO_ROOT, 'tsconfig.json'), 'utf8'))
  : {};
const TS_BASE_REL = relative(REPO_ROOT, resolve(REPO_ROOT, TSCONFIG.compilerOptions?.baseUrl ?? '.')).replace(/\\/gu, '/');
const TS_PATH_PREFIXES = Object.entries(TSCONFIG.compilerOptions?.paths ?? {})
  .filter(([pattern, targets]) => pattern.endsWith('/*') && Array.isArray(targets) && targets[0]?.endsWith('/*'))
  .map(([pattern, targets]) => [pattern.slice(0, -1), targets[0].slice(0, -1)]);

function normalizeGlobPattern(fromFile, rawPattern) {
  const negated = rawPattern.startsWith('!');
  const raw = negated ? rawPattern.slice(1) : rawPattern;
  let pat = raw;
  for (const [aliasPrefix, targetPrefix] of TS_PATH_PREFIXES) {
    if (pat.startsWith(aliasPrefix)) {
      const mapped = targetPrefix + pat.slice(aliasPrefix.length);
      pat = TS_BASE_REL ? `/${posix.normalize(posix.join(TS_BASE_REL, mapped))}` : `/${posix.normalize(mapped)}`;
      break;
    }
  }
  let normalized;
  if (pat.startsWith('**')) {
    normalized = posix.normalize(pat);
  } else if (pat.startsWith('/')) {
    normalized = posix.normalize(pat).replace(/^\/+/u, '');
  } else {
    const baseDir = dirname(fromFile).replace(/\\/gu, '/');
    normalized = posix.normalize(baseDir === '.' ? pat : posix.join(baseDir, pat)).replace(/^\.\//u, '');
  }
  return { negated, raw, normalized };
}

function expandViteGlobPatterns(fromFile, rawPatterns, exhaustive = false) {
  const parsed = rawPatterns.filter(Boolean).map((raw) => normalizeGlobPattern(fromFile, raw));
  const positives = parsed.filter((p) => !p.negated);
  if (positives.length === 0) return [];
  const negMatchers = parsed.filter((p) => p.negated).map((p) => picomatch(p.normalized, { dot: exhaustive }));
  const safePatterns = parsed
    .filter(({ normalized }) => !normalized.startsWith('..'))
    .map(({ negated, normalized }) => (negated ? `!${normalized}` : normalized));
  const matched = new Set();
  if (safePatterns.some((pat) => !pat.startsWith('!'))) {
    const files = globSync(safePatterns, {
      cwd: REPO_ROOT,
      dot: exhaustive,
      expandDirectories: false,
      ignore: exhaustive ? [] : GLOB_IGNORE,
    });
    for (const file of files) {
      if (file === fromFile) continue;
      matched.add(`/${file}`);
    }
  }
  for (const { raw, normalized } of positives) {
    if (isDynamicPattern(normalized) || normalized === fromFile) continue;
    if (!negMatchers.some((m) => m(normalized)) && !matched.has(`/${normalized}`)) {
      matched.add(raw);
    }
  }
  return [...matched];
}

/** The TypeScript/JS code to parse for a file: TSX from @astrojs/compiler for .astro, JSX from @mdx-js/mdx for .mdx, or the raw source. */
export async function codeOf(path, text) {
  if (path.endsWith('.astro')) {
    const { code } = await convertToTSX(text, { filename: path });
    return code;
  }
  if (path.endsWith('.mdx')) {
    return String(compileSync(text.replace(MDX_FRONTMATTER, ''), { jsx: true }));
  }
  return text;
}

function scriptKind(path) {
  if (path.endsWith('.astro') || /\.tsx$/u.test(path)) return ts.ScriptKind.TSX;
  if (path.endsWith('.mdx') || /\.jsx$/u.test(path)) return ts.ScriptKind.JSX;
  if (/\.[cm]?js$/u.test(path)) return ts.ScriptKind.JS;
  return ts.ScriptKind.TS;
}

/**
 * Every module the file imports, re-exports, requires or loads dynamically:
 * its specifier, whether it is erased as a declaration-level type-only import,
 * and the value names it takes (null when the whole module is taken, or the
 * names cannot be known).
 */
export async function referencesOf({ path, text }) {
  const code = await codeOf(path, text);
  const source = ts.createSourceFile(path, code, ts.ScriptTarget.Latest, true, scriptKind(path));

  const createScope = (parent, isFunction = false, capturedBoundary = false) => ({
    parent,
    isFunction,
    capturedBoundary,
    bindings: new Map(),
    stringBindings: new Map(),
  });
  const varScopeOf = (scope) => {
    let cur = scope;
    while (cur.parent && !cur.isFunction) cur = cur.parent;
    return cur;
  };
  const lookupKinds = (scope, name) => {
    let cur = scope;
    let crossedCapture = false;
    while (cur) {
      if (cur.bindings.has(name)) {
        const entry = cur.bindings.get(name);
        return crossedCapture ? entry.ever : entry.current;
      }
      if (cur.capturedBoundary) crossedCapture = true;
      cur = cur.parent;
    }
    return null;
  };
  const lookupStrings = (scope, name) => {
    let cur = scope;
    let crossedCapture = false;
    while (cur) {
      if (cur.stringBindings.has(name)) {
        const entry = cur.stringBindings.get(name);
        return crossedCapture ? entry.ever : entry.current;
      }
      if (cur.capturedBoundary) crossedCapture = true;
      cur = cur.parent;
    }
    return null;
  };
  const setDeclared = (scope, name, kinds, strings = []) => {
    scope.bindings.set(name, { current: new Set(kinds), ever: new Set(kinds) });
    scope.stringBindings.set(name, { current: new Set(strings), ever: new Set(strings) });
  };
  let outerMutated = false;
  const assignKinds = (scope, name, kinds, conditional, strings = []) => {
    let cur = scope;
    while (cur) {
      if (cur.bindings.has(name)) {
        const entry = cur.bindings.get(name);
        const strEntry = cur.stringBindings.get(name) ?? { current: new Set(), ever: new Set() };
        const prevEverKinds = entry.ever.size;
        const prevEverStrings = strEntry.ever.size;
        for (const k of kinds) entry.ever.add(k);
        for (const s of strings) strEntry.ever.add(s);
        if (conditional || cur !== scope) {
          for (const k of kinds) entry.current.add(k);
          for (const s of strings) strEntry.current.add(s);
        } else {
          entry.current = new Set(kinds);
          strEntry.current = new Set(strings);
        }
        cur.stringBindings.set(name, strEntry);
        if (cur !== scope && (entry.ever.size > prevEverKinds || strEntry.ever.size > prevEverStrings)) {
          outerMutated = true;
        }
        return;
      }
      cur = cur.parent;
    }
    setDeclared(scope, name, kinds, strings);
  };
  const hasAmbientModifier = (node) => Boolean(
    ts.canHaveModifiers(node) && ts.getModifiers(node)?.some((m) => m.kind === ts.SyntaxKind.DeclareKeyword),
  );

  const unwrapExpr = (expr) => {
    let cur = expr;
    while (cur && (ts.isParenthesizedExpression(cur) || ts.isAsExpression(cur)
      || ts.isSatisfiesExpression(cur) || ts.isNonNullExpression(cur)
      || ts.isTypeAssertionExpression(cur))) {
      cur = cur.expression;
    }
    return cur;
  };
  const propNameText = (nameNode) => {
    if (!nameNode) return null;
    if (ts.isIdentifier(nameNode) || ts.isStringLiteralLike(nameNode)) return nameNode.text;
    return null;
  };
  const propertyAccessInfo = (expr) => {
    const inner = unwrapExpr(expr);
    if (!inner) return null;
    if (ts.isPropertyAccessExpression(inner)) return { receiver: inner.expression, name: inner.name.text };
    if (ts.isElementAccessExpression(inner) && inner.argumentExpression) {
      const arg = unwrapExpr(inner.argumentExpression);
      if (arg && ts.isStringLiteralLike(arg)) return { receiver: inner.expression, name: arg.text };
    }
    return null;
  };
  const isNodeModuleSpecifier = (spec) => spec === 'module' || spec === 'node:module';
  const isNodeProcessSpecifier = (spec) => spec === 'process' || spec === 'node:process';

  const unionKinds = (...sets) => {
    const out = new Set();
    for (const s of sets) for (const k of s) out.add(k);
    return out.size > 0 ? out : new Set(['other']);
  };
  const combineStringParts = (left, right) => {
    if (left.length === 0 || right.length === 0) return [];
    const out = [];
    for (const a of left) {
      for (const b of right) {
        out.push(a + b);
        if (out.length >= 16) return out;
      }
    }
    return out;
  };
  const stringSpecifiersOf = (expr, scope) => {
    const inner = unwrapExpr(expr);
    if (!inner) return [];
    if (ts.isStringLiteralLike(inner)) return [inner.text];
    if (ts.isIdentifier(inner)) return [...(lookupStrings(scope, inner.text) ?? [])];
    if (ts.isTemplateExpression(inner)) {
      let acc = [inner.head.text];
      for (const span of inner.templateSpans) {
        const values = stringSpecifiersOf(span.expression, scope);
        acc = combineStringParts(acc, values);
        if (acc.length === 0) return [];
        if (span.literal.text) acc = combineStringParts(acc, [span.literal.text]);
      }
      return acc;
    }
    if (ts.isConditionalExpression(inner)) {
      return [...new Set([...stringSpecifiersOf(inner.whenTrue, scope), ...stringSpecifiersOf(inner.whenFalse, scope)])];
    }
    if (ts.isBinaryExpression(inner)) {
      const op = inner.operatorToken.kind;
      if (op === ts.SyntaxKind.CommaToken || op === ts.SyntaxKind.EqualsToken) {
        return stringSpecifiersOf(inner.right, scope);
      }
      if (op === ts.SyntaxKind.PlusToken || op === ts.SyntaxKind.PlusEqualsToken) {
        return combineStringParts(stringSpecifiersOf(inner.left, scope), stringSpecifiersOf(inner.right, scope));
      }
      if (op === ts.SyntaxKind.BarBarToken || op === ts.SyntaxKind.AmpersandAmpersandToken
        || op === ts.SyntaxKind.QuestionQuestionToken || op === ts.SyntaxKind.BarBarEqualsToken
        || op === ts.SyntaxKind.AmpersandAmpersandEqualsToken || op === ts.SyntaxKind.QuestionQuestionEqualsToken) {
        return [...new Set([...stringSpecifiersOf(inner.left, scope), ...stringSpecifiersOf(inner.right, scope)])];
      }
    }
    if (ts.isCallExpression(inner)) {
      const prop = propertyAccessInfo(inner.expression);
      if (prop?.name === 'concat') {
        let acc = stringSpecifiersOf(prop.receiver, scope);
        for (const arg of inner.arguments) {
          acc = combineStringParts(acc, stringSpecifiersOf(arg, scope));
          if (acc.length === 0) return [];
        }
        return acc;
      }
      if (prop?.name === 'join') {
        const recv = unwrapExpr(prop.receiver);
        if (recv && ts.isArrayLiteralExpression(recv)) {
          const seps = inner.arguments.length === 0 ? [','] : stringSpecifiersOf(inner.arguments[0], scope);
          if (seps.length === 0) return [];
          if (recv.elements.length === 0) return [''];
          let acc = stringSpecifiersOf(recv.elements[0], scope);
          for (let i = 1; i < recv.elements.length; i += 1) {
            acc = combineStringParts(combineStringParts(acc, seps), stringSpecifiersOf(recv.elements[i], scope));
            if (acc.length === 0) return [];
          }
          return acc;
        }
      }
    }
    return [];
  };

  const callTargetAndFirstArg = (callNode) => {
    const calleeProp = propertyAccessInfo(callNode.expression);
    if (calleeProp?.name === 'call') {
      return { callee: calleeProp.receiver, arg: callNode.arguments[1] ?? null };
    }
    if (calleeProp?.name === 'apply') {
      const list = callNode.arguments[1] ? unwrapExpr(callNode.arguments[1]) : null;
      const first = list && ts.isArrayLiteralExpression(list) ? (list.elements[0] ?? null) : null;
      return { callee: calleeProp.receiver, arg: first };
    }
    return { callee: callNode.expression, arg: callNode.arguments[0] ?? null };
  };

  const classifyExpr = (expr, scope) => {
    const inner = unwrapExpr(expr);
    if (!inner) return new Set(['other']);
    if (ts.isAwaitExpression(inner)) return classifyExpr(inner.expression, scope);
    if (ts.isIdentifier(inner)) return new Set(lookupKinds(scope, inner.text) ?? ['other']);
    if (ts.isConditionalExpression(inner)) {
      return unionKinds(classifyExpr(inner.whenTrue, scope), classifyExpr(inner.whenFalse, scope));
    }
    if (ts.isBinaryExpression(inner)) {
      const op = inner.operatorToken.kind;
      if (op === ts.SyntaxKind.CommaToken || op === ts.SyntaxKind.EqualsToken) {
        return classifyExpr(inner.right, scope);
      }
      if (op === ts.SyntaxKind.BarBarToken || op === ts.SyntaxKind.AmpersandAmpersandToken
        || op === ts.SyntaxKind.QuestionQuestionToken || op === ts.SyntaxKind.BarBarEqualsToken
        || op === ts.SyntaxKind.AmpersandAmpersandEqualsToken || op === ts.SyntaxKind.QuestionQuestionEqualsToken) {
        return unionKinds(classifyExpr(inner.left, scope), classifyExpr(inner.right, scope));
      }
    }
    const prop = propertyAccessInfo(inner);
    if (prop) {
      const recvKinds = classifyExpr(prop.receiver, scope);
      const out = new Set();
      if (prop.name === 'require' && (recvKinds.has('moduleObject') || recvKinds.has('globalObject'))) out.add('require');
      if (prop.name === 'module' && recvKinds.has('globalObject')) out.add('moduleObject');
      if (prop.name === 'process' && recvKinds.has('globalObject')) out.add('processObject');
      if (prop.name === 'getBuiltinModule' && recvKinds.has('processObject')) out.add('getBuiltinModule');
      if (prop.name === 'createRequire' && recvKinds.has('nodeModule')) out.add('createRequire');
      if (prop.name === 'default' && recvKinds.has('nodeModule')) out.add('nodeModule');
      if (prop.name === 'default' && recvKinds.has('processObject')) out.add('processObject');
      return out.size > 0 ? out : new Set(['other']);
    }
    if (ts.isCallExpression(inner)) {
      const calleeProp = propertyAccessInfo(inner.expression);
      if (calleeProp?.name === 'bind') {
        const baseKinds = classifyExpr(calleeProp.receiver, scope);
        if (inner.arguments.length >= 2) {
          const boundSpecs = stringSpecifiersOf(inner.arguments[1], scope);
          if (boundSpecs.length > 0) {
            const out = new Set();
            for (const k of baseKinds) {
              if (k === 'require') {
                for (const spec of boundSpecs) out.add(`boundRequire:${spec}`);
              } else if (k === 'getBuiltinModule') {
                for (const spec of boundSpecs) out.add(`boundBuiltin:${spec}`);
              } else {
                out.add(k);
              }
            }
            return out.size > 0 ? out : new Set(['other']);
          }
        }
        return baseKinds;
      }
      const { callee, arg } = callTargetAndFirstArg(inner);
      const calleeKinds = classifyExpr(callee, scope);
      const out = new Set();
      const specs = arg ? stringSpecifiersOf(arg, scope) : [];
      if (calleeKinds.has('createRequire')) out.add('require');
      for (const k of calleeKinds) {
        if (k.startsWith('boundRequire:')) {
          const spec = k.slice('boundRequire:'.length);
          if (isNodeModuleSpecifier(spec)) out.add('nodeModule');
          if (isNodeProcessSpecifier(spec)) out.add('processObject');
        } else if (k.startsWith('boundBuiltin:')) {
          const spec = k.slice('boundBuiltin:'.length);
          if (isNodeModuleSpecifier(spec)) out.add('nodeModule');
          if (isNodeProcessSpecifier(spec)) out.add('processObject');
        }
      }
      const isBuiltinLoader = isRequireCall(callee, scope) || calleeKinds.has('getBuiltinModule');
      if (isBuiltinLoader) {
        if (specs.some(isNodeModuleSpecifier)) out.add('nodeModule');
        if (specs.some(isNodeProcessSpecifier)) out.add('processObject');
      }
      return out.size > 0 ? out : new Set(['other']);
    }
    return new Set(['other']);
  };
  const isCreateRequireCallee = (expr, scope) => classifyExpr(expr, scope).has('createRequire');
  const isRequireCall = (callee, scope) => {
    const inner = unwrapExpr(callee);
    if (!inner) return false;
    if (inner.kind === ts.SyntaxKind.ImportKeyword) return true;
    return classifyExpr(inner, scope).has('require');
  };

  const applyBinding = (scope, name, kinds, assign, conditional, strings = []) => {
    if (assign) assignKinds(scope, name, kinds, conditional, strings);
    else setDeclared(scope, name, kinds, strings);
  };
  const bindPatternOther = (pattern, scope, conditional = false) => {
    if (ts.isIdentifier(pattern)) {
      setDeclared(scope, pattern.text, ['other']);
    } else if (ts.isObjectBindingPattern(pattern) || ts.isArrayBindingPattern(pattern)) {
      for (const element of pattern.elements) {
        if (!ts.isBindingElement(element)) continue;
        if (element.propertyName && ts.isComputedPropertyName(element.propertyName)) {
          visit(element.propertyName.expression, scope, conditional);
        }
        if (element.initializer) visit(element.initializer, scope, true);
        if (ts.isIdentifier(element.name)) {
          setDeclared(
            scope,
            element.name.text,
            element.initializer ? unionKinds(['other'], classifyExpr(element.initializer, scope)) : ['other'],
            element.initializer ? stringSpecifiersOf(element.initializer, scope) : [],
          );
        } else {
          bindPatternOther(element.name, scope, conditional);
        }
      }
    }
  };
  const propertyKindsFromSource = (sourceKinds, key) => {
    const out = new Set();
    if (key === 'createRequire' && sourceKinds.has('nodeModule')) out.add('createRequire');
    if (key === 'require' && (sourceKinds.has('moduleObject') || sourceKinds.has('globalObject'))) out.add('require');
    if (key === 'getBuiltinModule' && sourceKinds.has('processObject')) out.add('getBuiltinModule');
    if (key === 'default' && sourceKinds.has('nodeModule')) out.add('nodeModule');
    if (key === 'default' && sourceKinds.has('processObject')) out.add('processObject');
    return out.size > 0 ? out : new Set(['other']);
  };
  const bindDestructured = (pattern, scope, sourceKinds, assign, conditional) => {
    if (ts.isObjectBindingPattern(pattern)) {
      for (const element of pattern.elements) {
        if (element.propertyName && ts.isComputedPropertyName(element.propertyName)) {
          visit(element.propertyName.expression, scope, conditional);
        }
        if (element.initializer) visit(element.initializer, scope, true);
        const key = element.propertyName ? propNameText(element.propertyName) : propNameText(element.name);
        const baseKinds = propertyKindsFromSource(sourceKinds, key);
        const propKinds = element.initializer ? unionKinds(baseKinds, classifyExpr(element.initializer, scope)) : baseKinds;
        const propStrings = element.initializer ? stringSpecifiersOf(element.initializer, scope) : [];
        if (ts.isIdentifier(element.name)) {
          applyBinding(scope, element.name.text, propKinds, assign, conditional, propStrings);
        } else {
          bindDestructured(element.name, scope, propKinds, assign, conditional);
        }
      }
    } else if (ts.isArrayBindingPattern(pattern)) {
      for (const element of pattern.elements) {
        if (!ts.isBindingElement(element)) continue;
        if (element.initializer) visit(element.initializer, scope, true);
        const elKinds = element.initializer ? unionKinds(['other'], classifyExpr(element.initializer, scope)) : new Set(['other']);
        const elStrings = element.initializer ? stringSpecifiersOf(element.initializer, scope) : [];
        if (ts.isIdentifier(element.name)) {
          applyBinding(scope, element.name.text, elKinds, assign, conditional, elStrings);
        } else {
          bindDestructured(element.name, scope, elKinds, assign, conditional);
        }
      }
    } else if (ts.isObjectLiteralExpression(pattern)) {
      for (const prop of pattern.properties) {
        if (ts.isPropertyAssignment(prop)) {
          if (ts.isComputedPropertyName(prop.name)) visit(prop.name.expression, scope, conditional);
          const key = propNameText(prop.name);
          let propKinds = propertyKindsFromSource(sourceKinds, key);
          let propStrings = [];
          let target = unwrapExpr(prop.initializer);
          if (target && ts.isBinaryExpression(target) && target.operatorToken.kind === ts.SyntaxKind.EqualsToken) {
            visit(target.right, scope, true);
            propKinds = unionKinds(propKinds, classifyExpr(target.right, scope));
            propStrings = stringSpecifiersOf(target.right, scope);
            target = unwrapExpr(target.left);
          }
          if (target && ts.isIdentifier(target)) {
            applyBinding(scope, target.text, propKinds, true, conditional, propStrings);
          } else if (target) {
            bindDestructured(target, scope, propKinds, true, conditional);
          }
        } else if (ts.isShorthandPropertyAssignment(prop)) {
          const key = prop.name.text;
          let propKinds = propertyKindsFromSource(sourceKinds, key);
          let propStrings = [];
          if (prop.objectAssignmentInitializer) {
            visit(prop.objectAssignmentInitializer, scope, true);
            propKinds = unionKinds(propKinds, classifyExpr(prop.objectAssignmentInitializer, scope));
            propStrings = stringSpecifiersOf(prop.objectAssignmentInitializer, scope);
          }
          applyBinding(scope, key, propKinds, true, conditional, propStrings);
        }
      }
    } else if (ts.isArrayLiteralExpression(pattern)) {
      for (const element of pattern.elements) {
        let target = unwrapExpr(element);
        let elKinds = new Set(['other']);
        let elStrings = [];
        if (target && ts.isBinaryExpression(target) && target.operatorToken.kind === ts.SyntaxKind.EqualsToken) {
          visit(target.right, scope, true);
          elKinds = unionKinds(elKinds, classifyExpr(target.right, scope));
          elStrings = stringSpecifiersOf(target.right, scope);
          target = unwrapExpr(target.left);
        }
        if (target && ts.isIdentifier(target)) applyBinding(scope, target.text, elKinds, true, conditional, elStrings);
        else if (target) bindDestructured(target, scope, elKinds, true, conditional);
      }
    }
  };

  const isImportMetaGlob = (expr) => {
    const prop = propertyAccessInfo(expr);
    if (!prop || prop.name !== 'glob') return false;
    const recv = unwrapExpr(prop.receiver);
    return Boolean(recv && ts.isMetaProperty(recv) && recv.keywordToken === ts.SyntaxKind.ImportKeyword && recv.name.text === 'meta');
  };
  const viteGlobOptions = (argNode, scope) => {
    const inner = argNode ? unwrapExpr(argNode) : null;
    if (!inner || !ts.isObjectLiteralExpression(inner)) return { rawOnly: false, names: null, exhaustive: false };
    let rawOnly = false;
    let names = null;
    let exhaustive = false;
    for (const prop of inner.properties) {
      if (!ts.isPropertyAssignment(prop)) continue;
      const key = propNameText(prop.name);
      const vals = stringSpecifiersOf(prop.initializer, scope);
      if (key === 'as' && vals.length > 0 && vals.every((v) => v === 'raw' || v === 'url')) rawOnly = true;
      if (key === 'query' && vals.length > 0 && vals.every((v) => v === '?raw' || v === '?url')) rawOnly = true;
      if (key === 'import' && vals.length > 0 && !vals.includes('*')) names = vals;
      if (key === 'exhaustive' && unwrapExpr(prop.initializer)?.kind === ts.SyntaxKind.TrueKeyword) exhaustive = true;
    }
    return { rawOnly, names, exhaustive };
  };

  const found = [];
  const deferredFunctions = [];
  const callChecks = [];
  const recordedCalls = new Set();
  const recordCallIfRequire = (callNode, scope) => {
    if (isImportMetaGlob(callNode.expression) && callNode.arguments.length > 0) {
      const opts = viteGlobOptions(callNode.arguments[1], scope);
      if (opts.rawOnly) return;
      const arg0 = unwrapExpr(callNode.arguments[0]);
      const rawPatterns = arg0 && ts.isArrayLiteralExpression(arg0)
        ? arg0.elements.flatMap((el) => stringSpecifiersOf(el, scope))
        : stringSpecifiersOf(callNode.arguments[0], scope);
      for (const specifier of expandViteGlobPatterns(path, rawPatterns, opts.exhaustive)) {
        const key = `${callNode.pos}:glob:${specifier}`;
        if (recordedCalls.has(key)) continue;
        recordedCalls.add(key);
        found.push({ specifier, typeOnly: false, names: opts.names });
      }
      return;
    }
    const { callee, arg } = callTargetAndFirstArg(callNode);
    const calleeKinds = classifyExpr(callee, scope);
    for (const k of calleeKinds) {
      if (!k.startsWith('boundRequire:')) continue;
      const specifier = k.slice('boundRequire:'.length);
      const key = `${callNode.pos}:${specifier}`;
      if (recordedCalls.has(key)) continue;
      recordedCalls.add(key);
      found.push({ specifier, typeOnly: false, names: null });
    }
    if (!arg || !isRequireCall(callee, scope)) return;
    for (const specifier of stringSpecifiersOf(arg, scope)) {
      const key = `${callNode.pos}:${specifier}`;
      if (recordedCalls.has(key)) continue;
      recordedCalls.add(key);
      found.push({ specifier, typeOnly: false, names: null });
    }
  };

  const registerHoisted = (stmt, scope) => {
    if (hasAmbientModifier(stmt)) return;
    if (ts.isImportDeclaration(stmt) && stmt.moduleSpecifier && ts.isStringLiteralLike(stmt.moduleSpecifier)) {
      const spec = stmt.moduleSpecifier.text;
      const isNodeModule = isNodeModuleSpecifier(spec);
      const isNodeProcess = isNodeProcessSpecifier(spec);
      const clause = stmt.importClause;
      const wholeKind = !clause?.isTypeOnly
        ? (isNodeModule ? 'nodeModule' : isNodeProcess ? 'processObject' : 'other')
        : 'other';
      if (clause?.name) {
        setDeclared(scope, clause.name.text, [wholeKind]);
      }
      if (clause?.namedBindings) {
        if (ts.isNamespaceImport(clause.namedBindings)) {
          setDeclared(scope, clause.namedBindings.name.text, [wholeKind]);
        } else if (ts.isNamedImports(clause.namedBindings)) {
          for (const element of clause.namedBindings.elements) {
            const imported = (element.propertyName ?? element.name).text;
            let kind = 'other';
            if (!clause.isTypeOnly && !element.isTypeOnly) {
              if (isNodeModule) {
                if (imported === 'createRequire') kind = 'createRequire';
                else if (imported === 'default') kind = 'nodeModule';
              } else if (isNodeProcess) {
                if (imported === 'getBuiltinModule') kind = 'getBuiltinModule';
                else if (imported === 'default') kind = 'processObject';
              }
            }
            setDeclared(scope, element.name.text, [kind]);
          }
        }
      }
    } else if (ts.isFunctionDeclaration(stmt) && stmt.name && stmt.body) {
      setDeclared(scope, stmt.name.text, ['other']);
    } else if (ts.isClassDeclaration(stmt) && stmt.name) {
      setDeclared(scope, stmt.name.text, ['other']);
    }
  };

  const visitFunctionLike = (node, outerScope) => {
    const fnScope = createScope(outerScope, true, true);
    if (ts.isFunctionExpression(node) && node.name) {
      setDeclared(fnScope, node.name.text, ['other']);
    }
    for (const param of node.parameters) {
      if (param.initializer) visit(param.initializer, fnScope, false);
      if (ts.isIdentifier(param.name)) {
        setDeclared(
          fnScope,
          param.name.text,
          param.initializer ? classifyExpr(param.initializer, fnScope) : ['other'],
          param.initializer ? stringSpecifiersOf(param.initializer, fnScope) : [],
        );
      } else {
        bindPatternOther(param.name, fnScope);
      }
    }
    if (node.body) {
      if (ts.isBlock(node.body)) visitStatements(node.body.statements, fnScope, false);
      else visit(node.body, fnScope, false);
    }
  };

  const visitStatements = (statements, scope, conditional) => {
    for (const stmt of statements) registerHoisted(stmt, scope);
    for (const stmt of statements) {
      if (ts.isFunctionDeclaration(stmt)) deferredFunctions.push({ node: stmt, scope });
      else visit(stmt, scope, conditional);
    }
  };

  const visit = (node, scope, conditional = false) => {
    if (hasAmbientModifier(node) && (ts.isVariableStatement(node) || ts.isFunctionDeclaration(node)
      || ts.isClassDeclaration(node) || ts.isModuleDeclaration(node))) {
      return;
    }
    if ((ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) && node.moduleSpecifier && ts.isStringLiteralLike(node.moduleSpecifier)) {
      const specifier = node.moduleSpecifier.text;
      if (ts.isImportDeclaration(node)) {
        const clause = node.importClause;
        const named = clause?.namedBindings && ts.isNamedImports(clause.namedBindings) ? clause.namedBindings.elements : null;
        // Under verbatimModuleSyntax, only declaration-level `import type` is erased;
        // `import { type X } from 'mod'` still emits a runtime `import {} from 'mod'`.
        const typeOnly = Boolean(clause?.isTypeOnly);
        const whole = !clause || clause.name || (clause.namedBindings && !named);
        found.push({ specifier, typeOnly, names: whole ? null : named.filter((element) => !element.isTypeOnly).map((element) => (element.propertyName ?? element.name).text) });
      } else {
        const named = node.exportClause && ts.isNamedExports(node.exportClause) ? node.exportClause.elements : null;
        const typeOnly = Boolean(node.isTypeOnly);
        found.push({
          specifier,
          typeOnly,
          names: named ? named.filter((element) => !element.isTypeOnly).map((element) => (element.propertyName ?? element.name).text) : null,
        });
      }
      return;
    }
    if (ts.isImportEqualsDeclaration(node)
      && ts.isExternalModuleReference(node.moduleReference)
      && node.moduleReference.expression
      && ts.isStringLiteralLike(node.moduleReference.expression)) {
      const spec = node.moduleReference.expression.text;
      found.push({ specifier: spec, typeOnly: Boolean(node.isTypeOnly), names: null });
      const kind = !node.isTypeOnly
        ? (isNodeModuleSpecifier(spec) ? 'nodeModule' : isNodeProcessSpecifier(spec) ? 'processObject' : 'other')
        : 'other';
      setDeclared(scope, node.name.text, [kind]);
      return;
    }
    if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument) && ts.isStringLiteral(node.argument.literal)) {
      found.push({ specifier: node.argument.literal.text, typeOnly: true, names: null });
      return;
    }
    if (ts.isBlock(node) || ts.isModuleBlock(node)) {
      visitStatements(node.statements, createScope(scope, false), conditional);
      return;
    }
    if (ts.isCaseClause(node)) {
      visit(node.expression, scope, true);
      visitStatements(node.statements, scope, true);
      return;
    }
    if (ts.isDefaultClause(node)) {
      visitStatements(node.statements, scope, true);
      return;
    }
    if (ts.isIfStatement(node)) {
      visit(node.expression, scope, conditional);
      visit(node.thenStatement, scope, true);
      if (node.elseStatement) visit(node.elseStatement, scope, true);
      return;
    }
    if (ts.isConditionalExpression(node)) {
      visit(node.condition, scope, conditional);
      visit(node.whenTrue, scope, true);
      visit(node.whenFalse, scope, true);
      return;
    }
    if (ts.isSwitchStatement(node)) {
      visit(node.expression, scope, conditional);
      visit(node.caseBlock, createScope(scope, false), true);
      return;
    }
    if (ts.isClassStaticBlockDeclaration(node)) {
      visitStatements(node.body.statements, createScope(scope, true), false);
      return;
    }
    if (ts.isTryStatement(node)) {
      visit(node.tryBlock, scope, true);
      if (node.catchClause) visit(node.catchClause, scope, true);
      if (node.finallyBlock) visit(node.finallyBlock, scope, conditional);
      return;
    }
    if (ts.isCatchClause(node)) {
      const catchScope = createScope(scope, false);
      if (node.variableDeclaration) bindPatternOther(node.variableDeclaration.name, catchScope);
      visitStatements(node.block.statements, catchScope, true);
      return;
    }
    if (ts.isForStatement(node) || ts.isForInStatement(node) || ts.isForOfStatement(node)) {
      const loopScope = createScope(scope, false);
      ts.forEachChild(node, (child) => visit(child, loopScope, true));
      return;
    }
    if (ts.isWhileStatement(node) || ts.isDoStatement(node)) {
      ts.forEachChild(node, (child) => visit(child, scope, true));
      return;
    }
    if (ts.isFunctionDeclaration(node) || ts.isFunctionExpression(node) || ts.isArrowFunction(node)
      || ts.isMethodDeclaration(node) || ts.isConstructorDeclaration(node)
      || ts.isGetAccessorDeclaration(node) || ts.isSetAccessorDeclaration(node)) {
      if ('name' in node && node.name && ts.isComputedPropertyName(node.name)) {
        visit(node.name.expression, scope, conditional);
      }
      deferredFunctions.push({ node, scope });
      return;
    }
    if (ts.isVariableDeclarationList(node)) {
      const isBlockScoped = Boolean(node.flags & (ts.NodeFlags.Let | ts.NodeFlags.Const));
      const targetScope = isBlockScoped ? scope : varScopeOf(scope);
      for (const decl of node.declarations) {
        if (decl.initializer) visit(decl.initializer, scope, conditional);
        const initKinds = decl.initializer ? classifyExpr(decl.initializer, scope) : new Set(['other']);
        const initStrings = decl.initializer ? stringSpecifiersOf(decl.initializer, scope) : [];
        if (ts.isIdentifier(decl.name)) {
          if (!isBlockScoped && targetScope.bindings.has(decl.name.text)) {
            if (decl.initializer) assignKinds(targetScope, decl.name.text, initKinds, conditional, initStrings);
          } else {
            setDeclared(targetScope, decl.name.text, initKinds, initStrings);
          }
        } else {
          bindDestructured(decl.name, targetScope, initKinds, !isBlockScoped, conditional);
        }
      }
      return;
    }
    if (ts.isBinaryExpression(node)) {
      const op = node.operatorToken.kind;
      if (op === ts.SyntaxKind.PlusEqualsToken) {
        visit(node.right, scope, conditional);
        const lhs = unwrapExpr(node.left);
        if (lhs && ts.isIdentifier(lhs)) {
          const combined = combineStringParts(stringSpecifiersOf(lhs, scope), stringSpecifiersOf(node.right, scope));
          assignKinds(scope, lhs.text, ['other'], conditional, combined);
        } else {
          visit(node.left, scope, conditional);
        }
        return;
      }
      if (op === ts.SyntaxKind.EqualsToken || op === ts.SyntaxKind.AmpersandAmpersandEqualsToken
        || op === ts.SyntaxKind.BarBarEqualsToken || op === ts.SyntaxKind.QuestionQuestionEqualsToken) {
        const isCondAssign = conditional || op !== ts.SyntaxKind.EqualsToken;
        visit(node.right, scope, isCondAssign);
        const rhsKinds = classifyExpr(node.right, scope);
        const rhsStrings = stringSpecifiersOf(node.right, scope);
        const lhs = unwrapExpr(node.left);
        if (lhs && ts.isIdentifier(lhs)) {
          assignKinds(scope, lhs.text, rhsKinds, isCondAssign, rhsStrings);
        } else if (lhs && (ts.isObjectLiteralExpression(lhs) || ts.isArrayLiteralExpression(lhs))) {
          bindDestructured(lhs, scope, rhsKinds, true, isCondAssign);
        } else {
          visit(node.left, scope, isCondAssign);
        }
        return;
      }
      if (op === ts.SyntaxKind.AmpersandAmpersandToken || op === ts.SyntaxKind.BarBarToken
        || op === ts.SyntaxKind.QuestionQuestionToken) {
        visit(node.left, scope, conditional);
        visit(node.right, scope, true);
        return;
      }
    }
    if (ts.isCallExpression(node)) {
      recordCallIfRequire(node, scope);
      callChecks.push({ node, scope });
    }
    ts.forEachChild(node, (child) => visit(child, scope, conditional));
  };

  const rootScope = createScope(null, true);
  setDeclared(rootScope, 'require', ['require']);
  setDeclared(rootScope, 'module', ['moduleObject']);
  setDeclared(rootScope, 'process', ['processObject']);
  setDeclared(rootScope, 'globalThis', ['globalObject']);
  setDeclared(rootScope, 'global', ['globalObject']);
  visitStatements(source.statements, rootScope, false);
  while (deferredFunctions.length > 0) {
    const { node, scope } = deferredFunctions.shift();
    visitFunctionLike(node, scope);
  }
  if (outerMutated) {
    for (const { node, scope } of callChecks) recordCallIfRequire(node, scope);
  }

  if (path.endsWith('.astro') && /<script\b/iu.test(text)) {
    const transformed = await transform(text, { filename: path });
    for (const script of transformed.scripts ?? []) {
      if (script.type === 'external' && script.src) {
        found.push({ specifier: script.src, typeOnly: false, names: null });
      }
    }
  }
  return found;
}

const SCRIPT_SRC_WITH_ENTITY = /<script\b[^>]*\bsrc\b[^>]*&/iu;
const JS_WS = '(?:\\s|\\/\\*[\\s\\S]*?\\*\\/|\\/\\/[^\\n]*)*';
const DYNAMIC_LOADER_CALL = new RegExp(
  `\\bimport${JS_WS}\\((?!\\s*['"][^'"\\\\+$\`\\n]*['"]\\s*\\))`
  + `|\\bimport${JS_WS}\\.${JS_WS}meta${JS_WS}(?:\\.${JS_WS}glob\\b|\\[${JS_WS}['"]glob['"]${JS_WS}\\])`
  + `|\\bcreateRequire\\b|\\bgetBuiltinModule\\b|\\brequire\\b(?!\\s*\\(\\s*['"][^'"\\\\+$\`\\n]*['"]\\s*\\))`,
  'u',
);
const JS_ESCAPE = /\\(?:\r\n|[\r\n\u2028\u2029]|u\{([0-9a-fA-F]+)\}|u([0-9a-fA-F]{4})|x([0-9a-fA-F]{2})|([0-3]?[0-7]{1,2})|([^0-7uxnrtbfv\r\n\u2028\u2029]))/gu;

function decodeEscapesForScan(text) {
  return text.replace(JS_ESCAPE, (match, uBrace, u4, hex, oct, literal) => {
    if (uBrace !== undefined) {
      const cp = parseInt(uBrace, 16);
      return cp <= 0x10ffff ? String.fromCodePoint(cp) : match;
    }
    if (u4 !== undefined) return String.fromCharCode(parseInt(u4, 16));
    if (hex !== undefined) return String.fromCharCode(parseInt(hex, 16));
    if (oct !== undefined) return String.fromCharCode(parseInt(oct, 8));
    if (literal !== undefined) return literal;
    return '';
  });
}

/**
 * Sound prefilter before running full syntax-tree compilation on thousands of
 * files: matches raw text, JavaScript string escapes (\u, \x, octal, line
 * continuations, redundant backslashes), dynamic/computed import() or require
 * calls (including createRequire and module.require), and <script src=...&...>
 * attributes with HTML entities.
 */
export function mayMentionSpecifier(text, pattern) {
  if (pattern.test(text)) return true;
  if (DYNAMIC_LOADER_CALL.test(text)) return true;
  if (SCRIPT_SRC_WITH_ENTITY.test(text)) return true;
  if (text.includes('\\')) return pattern.test(decodeEscapesForScan(text));
  return false;
}

/** Whether a parsed file or reference list imports astronomy-engine at runtime. */
export async function importsAstronomyEngine(fileOrReferences) {
  const references = Array.isArray(fileOrReferences) ? fileOrReferences : await referencesOf(fileOrReferences);
  return references.some(({ specifier, typeOnly }) => !typeOnly && ASTRONOMY_ENGINE_SPECIFIER.test(specifier));
}
