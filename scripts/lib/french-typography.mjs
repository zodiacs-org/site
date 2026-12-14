/**
 * French typography check for Learn prose (src/content/learn-i18n/fr).
 *
 * House rule: a narrow no-break space (U+202F) goes before `:` `;` `?` `!`
 * and inside French quotation marks (`«` + U+202F ... U+202F + `»`). A plain
 * space, a no-break space (U+00A0), a thin space, a line break or no space at
 * all in those places is reported.
 *
 * Only reader-facing prose is read. These are left out, so they can never
 * raise a false alarm: YAML frontmatter, fenced and inline code, Markdown link
 * and image destinations, link reference definitions, bare URLs and autolinks,
 * HTML and MDX comments, HTML/JSX tags, `{...}` expressions and
 * import/export lines. Link and image text is prose and is checked.
 *
 * Line numbers are the file's own: every removed span keeps its line breaks.
 */

export const NNBSP = ' ';

const SPACE = /[\s  -   　]/u;

/** Replace every match with `fill`, plus the line breaks it held, so line numbers stay true. */
function blank(text, pattern, fill = '') {
  return text.replace(pattern, (matched) => fill + (matched.match(/\n/gu) ?? []).join(''));
}

const NAMED_ENTITIES = { nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

function decodeEntities(text) {
  return text
    .replace(/&#x([0-9a-f]+);/giu, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/gu, (_, dec) => String.fromCodePoint(Number(dec)))
    .replace(/&([a-z][a-z0-9]*);/giu, (all, name) => NAMED_ENTITIES[name.toLowerCase()] ?? 'x');
}

const LINK_DESTINATION = String.raw`\(\s*<?(?:[^()\s<>]|\([^()]*\))*>?(?:\s+(?:"[^"]*"|'[^']*'))?\s*\)`;

/**
 * The prose of an MDX/Markdown source with everything that is not prose
 * removed. Same number of lines as the source.
 */
export function proseOf(source) {
  let text = source.replace(/\r\n?/gu, '\n');
  text = blank(text, /^---[ \t]*\n[\s\S]*?\n---[ \t]*(?=\n|$)/u);
  text = blank(text, /^[ \t]*(```|~~~)[^\n]*\n[\s\S]*?(?:^[ \t]*\1[^\n]*$|(?![\s\S]))/gmu);
  text = blank(text, /<!--[\s\S]*?-->/gu);
  text = blank(text, /\{\/\*[\s\S]*?\*\/\}/gu);
  text = blank(text, /^(?:import|export)\b[^\n]*$/gmu);
  text = blank(text, /^[ \t]*\[[^\]\n]+\]:[ \t]*\S[^\n]*$/gmu);
  text = blank(text, /(`+)[^`]*?\1/gu, 'x');
  text = text.replace(new RegExp(String.raw`!\[([^\]]*)\]${LINK_DESTINATION}`, 'gu'), '$1');
  text = text.replace(new RegExp(String.raw`\[([^\]]*)\]${LINK_DESTINATION}`, 'gu'), '$1');
  text = blank(text, /<(?:https?:\/\/|mailto:)[^>\s]*>/gu, 'x');
  text = blank(text, /\b(?:https?:\/\/|www\.)[^\s)<>\]]+/gu, 'x');
  text = blank(text, /<\/?[A-Za-z][^>]*>/gu);
  text = blank(text, /\{[^{}\n]*\}/gu, 'x');
  text = decodeEntities(text);
  return text.replace(/\*/gu, '');
}

function describe(char) {
  if (char === undefined || char === '\n') return 'a line break';
  if (char === ' ') return 'a plain space';
  if (char === ' ') return 'a no-break space (U+00A0)';
  if (SPACE.test(char)) return `a space (U+${char.codePointAt(0).toString(16).toUpperCase().padStart(4, '0')})`;
  return 'no space';
}

/**
 * Violations in one file's source: `{ line, column, rule, mark, found, context }`.
 * An empty list is a clean file.
 */
export function frenchTypographyProblems(source) {
  const text = proseOf(source);
  const problems = [];
  let line = 1;
  let lineStart = 0;

  function add(index, rule, mark, found) {
    const from = Math.max(lineStart, index - 24);
    const to = Math.min(text.indexOf('\n', index) === -1 ? text.length : text.indexOf('\n', index), index + 12);
    problems.push({
      line,
      column: index - lineStart + 1,
      rule,
      mark,
      found,
      context: text.slice(from, to).replaceAll(NNBSP, '␣').replaceAll(' ', '⍽'),
    });
  }

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (char === '\n') {
      line += 1;
      lineStart = i + 1;
      continue;
    }

    if (char === ':' || char === ';' || char === '?' || char === '!') {
      const before = text[i - 1];
      // A mark that opens a paragraph has nothing before it to space from.
      if (before === undefined || (before === '\n' && (text[i - 2] ?? '\n') === '\n')) continue;
      // A cluster ("?!", "!!", "…!") is spaced once, before its first mark.
      if (before !== undefined && /[:;?!…]/u.test(before)) continue;
      // Clock times and ratios: 20:30, 3:2.
      if (char === ':' && /\d/u.test(before ?? '') && /\d/u.test(text[i + 1] ?? '')) continue;
      if (before === NNBSP && !SPACE.test(text[i - 2] ?? 'x')) continue;
      add(i, 'before-mark', char, before === NNBSP ? 'a doubled space' : describe(before));
      continue;
    }

    if (char === '«') {
      const after = text[i + 1];
      if (after === NNBSP && !SPACE.test(text[i + 2] ?? 'x')) continue;
      add(i, 'inside-guillemets', '«', after === NNBSP ? 'a doubled space' : describe(after));
      continue;
    }

    if (char === '»') {
      const before = text[i - 1];
      if (before === NNBSP && !SPACE.test(text[i - 2] ?? 'x')) continue;
      add(i, 'inside-guillemets', '»', before === NNBSP ? 'a doubled space' : describe(before));
    }
  }
  return problems;
}

export function formatFrenchTypographyProblem(file, problem) {
  return `${file}:${problem.line}:${problem.column} ${problem.rule} "${problem.mark}" has ${problem.found}: …${problem.context}…`;
}
