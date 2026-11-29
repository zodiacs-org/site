/*
 * Shared TypeScript syntax-tree scanner for module references across repository
 * tests (scripts/engine-coherence.test.mjs and scripts/deltat-install-guard.test.mjs).
 *
 * Reading imports from the syntax tree rather than raw text avoids false
 * positives on documentation strings, code examples, comments and inline
 * type-only specifiers such as `import { type AstroTime } from 'astronomy-engine'`.
 */
import ts from 'typescript';

const ASTRONOMY_ENGINE_SPECIFIER = /^astronomy-engine(?:\/|$)/u;

/** The code TypeScript can read: an .astro file's frontmatter and script blocks, or the whole file. */
export function codeOf(path, text) {
  if (!path.endsWith('.astro')) return text;
  const source = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  const frontmatter = /^[ \t\r\n]*---[ \t]*\r?\n([\s\S]*?)\r?\n---(?=[ \t]*(?:\r?\n|$))/u.exec(source)?.[1] ?? '';
  const scripts = [...source.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script\s*>/giu)].map((match) => match[1]);
  return [frontmatter, ...scripts].join('\n;\n');
}

function scriptKind(path) {
  if (/\.tsx$/u.test(path)) return ts.ScriptKind.TSX;
  if (/\.jsx$/u.test(path)) return ts.ScriptKind.JSX;
  if (/\.[cm]?js$/u.test(path)) return ts.ScriptKind.JS;
  return ts.ScriptKind.TS;
}

/**
 * Every module the file imports, re-exports, requires or loads dynamically:
 * its specifier, whether only types come from it, and the names it takes
 * (null when the whole module is taken, or the names cannot be known).
 */
export function referencesOf({ path, text }) {
  const source = ts.createSourceFile(path, codeOf(path, text), ts.ScriptTarget.Latest, true, scriptKind(path));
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
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return found;
}

/** Whether a parsed file or reference list imports astronomy-engine at runtime. */
export function importsAstronomyEngine(fileOrReferences) {
  const references = Array.isArray(fileOrReferences) ? fileOrReferences : referencesOf(fileOrReferences);
  return references.some(({ specifier, typeOnly }) => !typeOnly && ASTRONOMY_ENGINE_SPECIFIER.test(specifier));
}
