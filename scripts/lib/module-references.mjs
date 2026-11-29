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
  const createRequireNames = new Set(['createRequire']);
  const requireLoaderNames = new Set(['require']);

  const unwrapExpr = (expr) => {
    let cur = expr;
    while (cur && (ts.isParenthesizedExpression(cur) || ts.isAsExpression(cur)
      || ts.isNonNullExpression(cur) || ts.isTypeAssertionExpression(cur))) {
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
    if (ts.isElementAccessExpression(inner) && inner.argumentExpression && ts.isStringLiteralLike(inner.argumentExpression)) {
      return inner.argumentExpression.text === target;
    }
    return false;
  };
  const isCreateRequireCallee = (expr) => {
    const inner = unwrapExpr(expr);
    if (!inner) return false;
    if (ts.isIdentifier(inner)) return createRequireNames.has(inner.text);
    return isPropertyNamed(inner, 'createRequire');
  };
  const isCreateRequireCall = (node) => {
    const inner = unwrapExpr(node);
    return Boolean(inner && ts.isCallExpression(inner) && isCreateRequireCallee(inner.expression));
  };
  const registerDestructuredBindings = (pattern) => {
    if (ts.isObjectBindingPattern(pattern)) {
      for (const element of pattern.elements) {
        const key = element.propertyName ? propNameText(element.propertyName) : propNameText(element.name);
        if (ts.isIdentifier(element.name)) {
          if (key === 'createRequire') createRequireNames.add(element.name.text);
          else if (key === 'require') requireLoaderNames.add(element.name.text);
        } else if (ts.isObjectBindingPattern(element.name)) {
          registerDestructuredBindings(element.name);
        }
      }
    } else if (ts.isObjectLiteralExpression(pattern)) {
      for (const prop of pattern.properties) {
        if (ts.isPropertyAssignment(prop)) {
          const key = propNameText(prop.name);
          if (ts.isIdentifier(prop.initializer)) {
            if (key === 'createRequire') createRequireNames.add(prop.initializer.text);
            else if (key === 'require') requireLoaderNames.add(prop.initializer.text);
          } else if (ts.isObjectLiteralExpression(prop.initializer)) {
            registerDestructuredBindings(prop.initializer);
          }
        }
      }
    }
  };
  const registerAlias = (targetName, valueExpr) => {
    const inner = unwrapExpr(valueExpr);
    if (!inner) return;
    if (isCreateRequireCall(inner) || isPropertyNamed(inner, 'require')
      || (ts.isIdentifier(inner) && requireLoaderNames.has(inner.text))) {
      requireLoaderNames.add(targetName);
    } else if (isPropertyNamed(inner, 'createRequire')
      || (ts.isIdentifier(inner) && createRequireNames.has(inner.text))) {
      createRequireNames.add(targetName);
    }
  };

  // Pass 1: discover aliases of createRequire and local loaders created from createRequire(...) or module.require.
  const collectLoaders = (node) => {
    if (ts.isImportDeclaration(node) && node.moduleSpecifier && ts.isStringLiteralLike(node.moduleSpecifier)) {
      const spec = node.moduleSpecifier.text;
      if ((spec === 'module' || spec === 'node:module') && node.importClause?.namedBindings && ts.isNamedImports(node.importClause.namedBindings)) {
        for (const element of node.importClause.namedBindings.elements) {
          if ((element.propertyName ?? element.name).text === 'createRequire') {
            createRequireNames.add(element.name.text);
          }
        }
      }
    } else if (ts.isVariableDeclaration(node) && node.initializer) {
      if (ts.isIdentifier(node.name)) {
        registerAlias(node.name.text, node.initializer);
      } else if (ts.isObjectBindingPattern(node.name)) {
        registerDestructuredBindings(node.name);
      }
    } else if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.EqualsToken) {
      if (ts.isIdentifier(node.left)) {
        registerAlias(node.left.text, node.right);
      } else if (ts.isObjectLiteralExpression(node.left)) {
        registerDestructuredBindings(node.left);
      }
    }
    ts.forEachChild(node, collectLoaders);
  };
  let prevSize = -1;
  while (createRequireNames.size + requireLoaderNames.size !== prevSize) {
    prevSize = createRequireNames.size + requireLoaderNames.size;
    collectLoaders(source);
  }

  const isRequireCall = (callee) => {
    const inner = unwrapExpr(callee);
    if (!inner) return false;
    if (inner.kind === ts.SyntaxKind.ImportKeyword) return true;
    if (ts.isIdentifier(inner) && requireLoaderNames.has(inner.text)) return true;
    if (isPropertyNamed(inner, 'require')) return true;
    if (isCreateRequireCall(inner)) return true;
    return false;
  };

  const found = [];
  const visit = (node) => {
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
    } else if (ts.isImportEqualsDeclaration(node)
      && ts.isExternalModuleReference(node.moduleReference)
      && node.moduleReference.expression
      && ts.isStringLiteralLike(node.moduleReference.expression)) {
      found.push({ specifier: node.moduleReference.expression.text, typeOnly: Boolean(node.isTypeOnly), names: null });
    } else if (ts.isCallExpression(node) && node.arguments.length > 0 && ts.isStringLiteralLike(node.arguments[0])
      && isRequireCall(node.expression)) {
      found.push({ specifier: node.arguments[0].text, typeOnly: false, names: null });
    } else if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument) && ts.isStringLiteral(node.argument.literal)) {
      found.push({ specifier: node.argument.literal.text, typeOnly: true, names: null });
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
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
