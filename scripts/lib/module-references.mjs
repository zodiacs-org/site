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
import { convertToTSX, transform } from '@astrojs/compiler';
import { compileSync } from '@mdx-js/mdx';
import ts from 'typescript';

const ASTRONOMY_ENGINE_SPECIFIER = /^astronomy-engine(?:\/|$)/u;
const MDX_FRONTMATTER = /^\uFEFF?---[ \t]*\r?\n[\s\S]*?\r?\n---[ \t]*(?:\r?\n|$)/u;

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

  const createScope = (parent, isFunction = false) => ({ parent, isFunction, bindings: new Map() });
  const varScopeOf = (scope) => {
    let cur = scope;
    while (cur.parent && !cur.isFunction) cur = cur.parent;
    return cur;
  };
  const lookupBinding = (scope, name) => {
    let cur = scope;
    while (cur) {
      if (cur.bindings.has(name)) return cur.bindings.get(name);
      cur = cur.parent;
    }
    return null;
  };
  const assignBinding = (scope, name, kind) => {
    let cur = scope;
    while (cur) {
      if (cur.bindings.has(name)) {
        cur.bindings.set(name, kind);
        return;
      }
      cur = cur.parent;
    }
    scope.bindings.set(name, kind);
  };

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
  const isPropertyNamed = (expr, target) => {
    const inner = unwrapExpr(expr);
    if (!inner) return false;
    if (ts.isPropertyAccessExpression(inner)) return inner.name.text === target;
    if (ts.isElementAccessExpression(inner) && inner.argumentExpression) {
      const arg = unwrapExpr(inner.argumentExpression);
      return Boolean(arg && ts.isStringLiteralLike(arg) && arg.text === target);
    }
    return false;
  };
  const isCreateRequireCallee = (expr, scope) => {
    const inner = unwrapExpr(expr);
    if (!inner) return false;
    if (ts.isIdentifier(inner)) return lookupBinding(scope, inner.text) === 'createRequire';
    return isPropertyNamed(inner, 'createRequire');
  };
  const isCreateRequireCall = (node, scope) => {
    const inner = unwrapExpr(node);
    return Boolean(inner && ts.isCallExpression(inner) && isCreateRequireCallee(inner.expression, scope));
  };
  const isRequireCall = (callee, scope) => {
    const inner = unwrapExpr(callee);
    if (!inner) return false;
    if (inner.kind === ts.SyntaxKind.ImportKeyword) return true;
    if (ts.isIdentifier(inner)) return lookupBinding(scope, inner.text) === 'require';
    if (isPropertyNamed(inner, 'require')) return true;
    if (isCreateRequireCall(inner, scope)) return true;
    return false;
  };
  const classifyExpr = (expr, scope) => {
    const inner = unwrapExpr(expr);
    if (!inner) return 'other';
    if (isCreateRequireCall(inner, scope) || isPropertyNamed(inner, 'require')) return 'require';
    if (isPropertyNamed(inner, 'createRequire')) return 'createRequire';
    if (ts.isIdentifier(inner)) return lookupBinding(scope, inner.text) ?? 'other';
    return 'other';
  };
  const setBinding = (scope, name, kind, assign) => {
    if (assign) assignBinding(scope, name, kind);
    else scope.bindings.set(name, kind);
  };
  const bindPatternOther = (pattern, scope) => {
    if (ts.isIdentifier(pattern)) {
      scope.bindings.set(pattern.text, 'other');
    } else if (ts.isObjectBindingPattern(pattern) || ts.isArrayBindingPattern(pattern)) {
      for (const element of pattern.elements) {
        if (ts.isBindingElement(element)) bindPatternOther(element.name, scope);
      }
    }
  };
  const bindDestructured = (pattern, scope, assign) => {
    if (ts.isObjectBindingPattern(pattern)) {
      for (const element of pattern.elements) {
        const key = element.propertyName ? propNameText(element.propertyName) : propNameText(element.name);
        if (ts.isIdentifier(element.name)) {
          const kind = key === 'createRequire' ? 'createRequire' : key === 'require' ? 'require' : 'other';
          setBinding(scope, element.name.text, kind, assign);
        } else {
          bindDestructured(element.name, scope, assign);
        }
      }
    } else if (ts.isArrayBindingPattern(pattern)) {
      for (const element of pattern.elements) {
        if (ts.isBindingElement(element)) bindPatternOther(element.name, scope);
      }
    } else if (ts.isObjectLiteralExpression(pattern)) {
      for (const prop of pattern.properties) {
        if (ts.isPropertyAssignment(prop)) {
          const key = propNameText(prop.name);
          const target = unwrapExpr(prop.initializer);
          if (target && ts.isIdentifier(target)) {
            const kind = key === 'createRequire' ? 'createRequire' : key === 'require' ? 'require' : 'other';
            setBinding(scope, target.text, kind, true);
          } else if (target) {
            bindDestructured(target, scope, true);
          }
        } else if (ts.isShorthandPropertyAssignment(prop)) {
          const key = prop.name.text;
          const kind = key === 'createRequire' ? 'createRequire' : key === 'require' ? 'require' : 'other';
          setBinding(scope, key, kind, true);
        }
      }
    } else if (ts.isArrayLiteralExpression(pattern)) {
      for (const element of pattern.elements) {
        const target = unwrapExpr(element);
        if (target && ts.isIdentifier(target)) setBinding(scope, target.text, 'other', true);
        else if (target) bindDestructured(target, scope, true);
      }
    }
  };

  const found = [];

  const registerHoisted = (stmt, scope) => {
    if (ts.isImportDeclaration(stmt) && stmt.moduleSpecifier && ts.isStringLiteralLike(stmt.moduleSpecifier)) {
      const spec = stmt.moduleSpecifier.text;
      const isNodeModule = spec === 'module' || spec === 'node:module';
      const clause = stmt.importClause;
      if (clause?.name) scope.bindings.set(clause.name.text, 'other');
      if (clause?.namedBindings) {
        if (ts.isNamespaceImport(clause.namedBindings)) {
          scope.bindings.set(clause.namedBindings.name.text, 'other');
        } else if (ts.isNamedImports(clause.namedBindings)) {
          for (const element of clause.namedBindings.elements) {
            const imported = (element.propertyName ?? element.name).text;
            const kind = isNodeModule && !clause.isTypeOnly && !element.isTypeOnly && imported === 'createRequire'
              ? 'createRequire'
              : 'other';
            scope.bindings.set(element.name.text, kind);
          }
        }
      }
    } else if (ts.isFunctionDeclaration(stmt) && stmt.name) {
      scope.bindings.set(stmt.name.text, 'other');
    } else if (ts.isClassDeclaration(stmt) && stmt.name) {
      scope.bindings.set(stmt.name.text, 'other');
    }
  };

  const visitFunctionLike = (node, outerScope) => {
    const fnScope = createScope(outerScope, true);
    if (ts.isFunctionExpression(node) && node.name) {
      fnScope.bindings.set(node.name.text, 'other');
    }
    for (const param of node.parameters) {
      if (param.initializer) visit(param.initializer, fnScope);
      if (ts.isIdentifier(param.name)) {
        fnScope.bindings.set(param.name.text, param.initializer ? classifyExpr(param.initializer, fnScope) : 'other');
      } else {
        bindPatternOther(param.name, fnScope);
      }
    }
    if (node.body) {
      if (ts.isBlock(node.body)) visitStatements(node.body.statements, fnScope);
      else visit(node.body, fnScope);
    }
  };

  const visitStatements = (statements, scope) => {
    for (const stmt of statements) registerHoisted(stmt, scope);
    const deferredFunctions = [];
    for (const stmt of statements) {
      if (ts.isFunctionDeclaration(stmt)) deferredFunctions.push(stmt);
      else visit(stmt, scope);
    }
    for (const fn of deferredFunctions) visitFunctionLike(fn, scope);
  };

  const visit = (node, scope) => {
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
      found.push({ specifier: node.moduleReference.expression.text, typeOnly: Boolean(node.isTypeOnly), names: null });
      scope.bindings.set(node.name.text, 'other');
      return;
    }
    if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument) && ts.isStringLiteral(node.argument.literal)) {
      found.push({ specifier: node.argument.literal.text, typeOnly: true, names: null });
      return;
    }
    if (ts.isBlock(node)) {
      visitStatements(node.statements, createScope(scope, false));
      return;
    }
    if (ts.isModuleBlock(node)) {
      visitStatements(node.statements, createScope(scope, false));
      return;
    }
    if (ts.isCaseClause(node) || ts.isDefaultClause(node)) {
      visitStatements(node.statements, scope);
      return;
    }
    if (ts.isFunctionDeclaration(node) || ts.isFunctionExpression(node) || ts.isArrowFunction(node)
      || ts.isMethodDeclaration(node) || ts.isConstructorDeclaration(node)
      || ts.isGetAccessorDeclaration(node) || ts.isSetAccessorDeclaration(node)) {
      visitFunctionLike(node, scope);
      return;
    }
    if (ts.isCatchClause(node)) {
      const catchScope = createScope(scope, false);
      if (node.variableDeclaration) bindPatternOther(node.variableDeclaration.name, catchScope);
      visitStatements(node.block.statements, catchScope);
      return;
    }
    if (ts.isForStatement(node) || ts.isForInStatement(node) || ts.isForOfStatement(node)) {
      const loopScope = createScope(scope, false);
      ts.forEachChild(node, (child) => visit(child, loopScope));
      return;
    }
    if (ts.isVariableDeclarationList(node)) {
      const isBlockScoped = Boolean(node.flags & (ts.NodeFlags.Let | ts.NodeFlags.Const));
      const targetScope = isBlockScoped ? scope : varScopeOf(scope);
      for (const decl of node.declarations) {
        if (decl.initializer) visit(decl.initializer, scope);
        if (ts.isIdentifier(decl.name)) {
          targetScope.bindings.set(decl.name.text, decl.initializer ? classifyExpr(decl.initializer, scope) : 'other');
        } else {
          bindDestructured(decl.name, targetScope, false);
        }
      }
      return;
    }
    if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.EqualsToken) {
      visit(node.right, scope);
      const lhs = unwrapExpr(node.left);
      if (lhs && ts.isIdentifier(lhs)) {
        assignBinding(scope, lhs.text, classifyExpr(node.right, scope));
      } else if (lhs && (ts.isObjectLiteralExpression(lhs) || ts.isArrayLiteralExpression(lhs))) {
        bindDestructured(lhs, scope, true);
      } else {
        visit(node.left, scope);
      }
      return;
    }
    if (ts.isCallExpression(node)) {
      const firstArg = node.arguments.length > 0 ? unwrapExpr(node.arguments[0]) : null;
      if (firstArg && ts.isStringLiteralLike(firstArg) && isRequireCall(node.expression, scope)) {
        found.push({ specifier: firstArg.text, typeOnly: false, names: null });
      }
    }
    ts.forEachChild(node, (child) => visit(child, scope));
  };

  const rootScope = createScope(null, true);
  rootScope.bindings.set('require', 'require');
  visitStatements(source.statements, rootScope);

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

const SCRIPT_SRC_WITH_ENTITY = /<script\b[^>]*\bsrc\s*=\s*["'][^"']*&/iu;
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
 * files: matches raw text OR JavaScript string escapes (\u, \x, octal, line
 * continuations, redundant backslashes) and lets any <script src="...&...">
 * with HTML entities straight through to the Astro compiler.
 */
export function mayMentionSpecifier(text, pattern) {
  if (pattern.test(text)) return true;
  if (SCRIPT_SRC_WITH_ENTITY.test(text)) return true;
  if (text.includes('\\')) return pattern.test(decodeEscapesForScan(text));
  return false;
}

/** Whether a parsed file or reference list imports astronomy-engine at runtime. */
export async function importsAstronomyEngine(fileOrReferences) {
  const references = Array.isArray(fileOrReferences) ? fileOrReferences : await referencesOf(fileOrReferences);
  return references.some(({ specifier, typeOnly }) => !typeOnly && ASTRONOMY_ENGINE_SPECIFIER.test(specifier));
}
