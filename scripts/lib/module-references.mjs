/*
 * Shared TypeScript and Astro syntax-tree scanner for module references across
 * repository tests (scripts/engine-coherence.test.mjs and
 * scripts/deltat-install-guard.test.mjs).
 *
 * .astro files are lowered with @astrojs/compiler's convertToTSX so frontmatter
 * (including after a UTF-8 BOM or leading blank lines), <script> blocks, and
 * executable template or attribute expressions are all parsed by TypeScript's
 * syntax tree, while plain HTML text, comments, string literals and type-only
 * imports are never misclassified as runtime imports.
 */
import { convertToTSX } from '@astrojs/compiler';
import ts from 'typescript';

const ASTRONOMY_ENGINE_SPECIFIER = /^astronomy-engine(?:\/|$)/u;

/** The TypeScript/JS code to parse for a file: TSX from @astrojs/compiler for .astro, or the raw source. */
export async function codeOf(path, text) {
  if (!path.endsWith('.astro')) return text;
  const { code } = await convertToTSX(text, { filename: path });
  return code;
}

function scriptKind(path) {
  if (path.endsWith('.astro') || /\.tsx$/u.test(path)) return ts.ScriptKind.TSX;
  if (/\.jsx$/u.test(path)) return ts.ScriptKind.JSX;
  if (/\.[cm]?js$/u.test(path)) return ts.ScriptKind.JS;
  return ts.ScriptKind.TS;
}

/**
 * Every module the file imports, re-exports, requires or loads dynamically:
 * its specifier, whether only types come from it, and the names it takes
 * (null when the whole module is taken, or the names cannot be known).
 */
export async function referencesOf({ path, text }) {
  const code = await codeOf(path, text);
  const source = ts.createSourceFile(path, code, ts.ScriptTarget.Latest, true, scriptKind(path));
  const found = [];
  const visit = (node) => {
    if ((ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) && node.moduleSpecifier && ts.isStringLiteralLike(node.moduleSpecifier)) {
      const specifier = node.moduleSpecifier.text;
      if (ts.isImportDeclaration(node)) {
        const clause = node.importClause;
        const named = clause?.namedBindings && ts.isNamedImports(clause.namedBindings) ? clause.namedBindings.elements : null;
        const typeOnly = Boolean(clause?.isTypeOnly || (named && !clause.name && named.length > 0 && named.every((element) => element.isTypeOnly)));
        const whole = !clause || clause.name || (clause.namedBindings && !named);
        found.push({ specifier, typeOnly, names: whole ? null : named.filter((element) => !element.isTypeOnly).map((element) => (element.propertyName ?? element.name).text) });
      } else {
        const named = node.exportClause && ts.isNamedExports(node.exportClause) ? node.exportClause.elements : null;
        found.push({
          specifier,
          typeOnly: Boolean(node.isTypeOnly || (named && named.length > 0 && named.every((element) => element.isTypeOnly))),
          names: named ? named.filter((element) => !element.isTypeOnly).map((element) => (element.propertyName ?? element.name).text) : null,
        });
      }
    } else if (ts.isImportEqualsDeclaration(node)
      && ts.isExternalModuleReference(node.moduleReference)
      && node.moduleReference.expression
      && ts.isStringLiteralLike(node.moduleReference.expression)) {
      found.push({ specifier: node.moduleReference.expression.text, typeOnly: Boolean(node.isTypeOnly), names: null });
    } else if (ts.isCallExpression(node) && node.arguments.length > 0 && ts.isStringLiteralLike(node.arguments[0])
      && (node.expression.kind === ts.SyntaxKind.ImportKeyword || (ts.isIdentifier(node.expression) && node.expression.text === 'require'))) {
      found.push({ specifier: node.arguments[0].text, typeOnly: false, names: null });
    } else if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument) && ts.isStringLiteral(node.argument.literal)) {
      found.push({ specifier: node.argument.literal.text, typeOnly: true, names: null });
    } else if (path.endsWith('.astro')
      && (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node))
      && ts.isIdentifier(node.tagName)
      && node.tagName.text.toLowerCase() === 'script') {
      let isInline = false;
      let src = null;
      for (const prop of node.attributes.properties) {
        if (!ts.isJsxAttribute(prop)) continue;
        const attrName = ts.isJsxNamespacedName(prop.name)
          ? `${prop.name.namespace.text}:${prop.name.name.text}`
          : prop.name.text;
        if (attrName === 'is:inline') {
          isInline = true;
        } else if (attrName === 'src' && prop.initializer) {
          if (ts.isStringLiteral(prop.initializer)) {
            src = prop.initializer.text;
          } else if (ts.isJsxExpression(prop.initializer) && prop.initializer.expression && ts.isStringLiteralLike(prop.initializer.expression)) {
            src = prop.initializer.expression.text;
          }
        }
      }
      if (!isInline && src) {
        found.push({ specifier: src, typeOnly: false, names: null });
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return found;
}

/** Whether a parsed file or reference list imports astronomy-engine at runtime. */
export async function importsAstronomyEngine(fileOrReferences) {
  const references = Array.isArray(fileOrReferences) ? fileOrReferences : await referencesOf(fileOrReferences);
  return references.some(({ specifier, typeOnly }) => !typeOnly && ASTRONOMY_ENGINE_SPECIFIER.test(specifier));
}
