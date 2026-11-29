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

  const isCreateRequireCallee = (expr) => {
    if (ts.isIdentifier(expr)) return createRequireNames.has(expr.text);
    if (ts.isPropertyAccessExpression(expr) && expr.name.text === 'createRequire') return true;
    return false;
  };
  const isCreateRequireCall = (node) => ts.isCallExpression(node) && isCreateRequireCallee(node.expression);

  // Pass 1: discover aliases of createRequire and local loaders created from createRequire(...).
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
    } else if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.initializer) {
      if (isCreateRequireCall(node.initializer)) {
        requireLoaderNames.add(node.name.text);
      } else if (ts.isPropertyAccessExpression(node.initializer) && node.initializer.name.text === 'createRequire') {
        createRequireNames.add(node.name.text);
      }
    } else if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.EqualsToken && ts.isIdentifier(node.left)) {
      if (isCreateRequireCall(node.right)) {
        requireLoaderNames.add(node.left.text);
      }
    }
    ts.forEachChild(node, collectLoaders);
  };
  collectLoaders(source);

  const isRequireCall = (callee) => {
    if (callee.kind === ts.SyntaxKind.ImportKeyword) return true;
    if (ts.isIdentifier(callee) && requireLoaderNames.has(callee.text)) return true;
    if (ts.isPropertyAccessExpression(callee) && callee.name.text === 'require') return true;
    if (isCreateRequireCall(callee)) return true;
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
  if (path.endsWith('.astro')) {
    const transformed = await transform(text, { filename: path });
    for (const script of transformed.scripts ?? []) {
      if (script.type === 'external' && script.src) {
        found.push({ specifier: script.src, typeOnly: false, names: null });
      }
    }
  }
  return found;
}

/** Whether a parsed file or reference list imports astronomy-engine at runtime. */
export async function importsAstronomyEngine(fileOrReferences) {
  const references = Array.isArray(fileOrReferences) ? fileOrReferences : await referencesOf(fileOrReferences);
  return references.some(({ specifier, typeOnly }) => !typeOnly && ASTRONOMY_ENGINE_SPECIFIER.test(specifier));
}
