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
 *
 * The frontmatter FAQ (`faq[].q`, `faq[].a`) and the page `title` and
 * `description` are reader-visible (on the page, in search results and in
 * browser tabs), so `frenchFaqProblems` and `frenchMetaProblems` check those
 * strings by the same rules. The rest of the frontmatter is not read.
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
  return scanProse(proseOf(source));
}

function scanProse(text) {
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

function frontmatterLines(source) {
  const match = /^---[ \t]*\n([\s\S]*?)\n---[ \t]*(?:\n|$)/u.exec(source.replace(/\r\n?/gu, '\n'));
  return match ? match[1].split('\n') : [];
}

/**
 * The page `title` and `description` of a source's frontmatter as
 * `{ field, text }`, in the same quoted-string shape as the FAQ and with the
 * same refusal of any other. A key a page leaves out is simply absent here.
 */
export function metaStrings(source) {
  const lines = frontmatterLines(source);
  const entries = [];
  for (const field of ['title', 'description']) {
    const at = lines.findIndex((line) => line.startsWith(`${field}:`));
    if (at === -1) continue;
    entries.push({ field, text: unquote(lines[at].slice(field.length + 1).trim(), at + 1, field) });
  }
  return entries;
}

/**
 * The `faq` entries of a source's frontmatter as `{ index, field, text }`.
 * Reads the shape the Learn pages are written in (a list of `q` and `a`
 * strings in double or single quotes) and throws on anything else, so a page
 * written another way cannot slip past the check unread.
 */
export function faqStrings(source) {
  const lines = frontmatterLines(source);
  const start = lines.findIndex((line) => /^faq:[ \t]*$/u.test(line));
  if (start === -1) return [];
  const entries = [];
  let index = -1;
  for (let at = start + 1; at < lines.length; at += 1) {
    const line = lines[at];
    if (line.trim() === '') continue;
    // The next top-level key ends the list.
    if (/^\S/u.test(line) && !line.startsWith('- ')) break;
    const field = /^(\s*)(- )?(q|a):[ \t]*(.*?)[ \t]*$/u.exec(line);
    if (!field) throw new Error(`faq line ${at + 1} of the frontmatter is not a "q:" or "a:" string: ${line}`);
    if (field[2]) index += 1;
    if (index < 0) throw new Error(`faq line ${at + 1} of the frontmatter starts without a "- " entry: ${line}`);
    entries.push({ index, field: field[3], text: unquote(field[4], at + 1) });
  }
  return entries;
}

function unquote(value, lineNumber, label = 'faq') {
  if (/^"(?:[^"\\]|\\.)*"$/u.test(value)) {
    try {
      return JSON.parse(value);
    } catch {
      throw new Error(`${label} line ${lineNumber} of the frontmatter has an escape this check does not read: ${value}`);
    }
  }
  if (/^'(?:[^']|'')*'$/u.test(value)) return value.slice(1, -1).replaceAll("''", "'");
  throw new Error(`${label} line ${lineNumber} of the frontmatter is not a quoted string: ${value}`);
}

/**
 * Violations in the frontmatter FAQ, by the same rules as the body:
 * `{ where: 'faq[2].a', column, rule, mark, found, context }`.
 */
export function frenchFaqProblems(source) {
  return faqStrings(source).flatMap(({ index, field, text }) => scanProse(proseOf(text))
    .map(({ line: _line, ...problem }) => ({ where: `faq[${index}].${field}`, ...problem })));
}

/**
 * Violations in the frontmatter `title` and `description`, by the same rules:
 * `{ where: 'title', column, rule, mark, found, context }`.
 */
export function frenchMetaProblems(source) {
  return metaStrings(source).flatMap(({ field, text }) => scanProse(proseOf(text))
    .map(({ line: _line, ...problem }) => ({ where: field, ...problem })));
}

export function formatFrenchTypographyProblem(file, problem) {
  const place = problem.where ? `${problem.where}:${problem.column}` : `${problem.line}:${problem.column}`;
  return `${file}:${place} ${problem.rule} "${problem.mark}" has ${problem.found}: …${problem.context}…`;
}
