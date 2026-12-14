#!/usr/bin/env node
/**
 * Staging validator for new-locale copy (ZOD-562).
 *
 *   node scripts/i18n-staging-check.mjs                 every staging folder that exists (de, tr)
 *   node scripts/i18n-staging-check.mjs --locale tr     one locale; a missing folder is an error
 *   node scripts/i18n-staging-check.mjs --strict        warnings fail too
 *   node scripts/i18n-staging-check.mjs --json          machine-readable report
 *   (an option with no value, or an unknown option, exits 2)
 *
 * It reads `docs/i18n/staging/<locale>/` and nothing else is written. A page is
 * any `.mdx` file (or `.md` with front matter) in that folder.
 *
 * English twins. A page's path mirrors its twin: `learn/placements/sun-in-leo.mdx`
 * is checked against `src/content/learn/placements/sun-in-leo.mdx`, and `rising/`
 * against `learn/rising/`. Front matter `twin: pairs/aries-cancer` names another
 * twin. `twin: none` asks for none, and so does a page in a folder that is not an
 * English collection (yearbook-2027/, hubs/, r1-horoscopes-moons/: translations
 * of Astro pages and data). Parity is skipped for those and the run says how many.
 * A page in a real collection with no twin file is an error.
 *
 * Every locale, every file:
 *   dash        no U+2012 to U+2015 (figure dash, en dash, em dash, bar) or U+2212 (minus)
 *
 * Every locale, every page (and catalog.json values):
 *   range       no hyphenated number range in prose ("21-29"); ISO dates are fine
 *   seo         title at most 60 and description at most 155 characters
 *   parity      same number of H2s, same FAQ count, same internal links as the twin
 *               (a /de or /tr prefix is removed first; /learn/glossary/ links may be
 *               kept or left out, and neither side counts them)
 *
 * With a glossary.json:
 *   glossary    the mustMatch and mustNotMatch vectors of every rule in `bannedTerms` hold
 *   copy-rules  `bannedTerms.copyRules` finds nothing in titles, descriptions, FAQ, body
 *               and catalog.json values (five sanctioned wing and trust keys excepted)
 *
 * Turkish (tr):
 *   burcu       Terazi, Yay, Kova and Balık read "X burcu" (or "X burçları") in the
 *               title, the description, every H2 and the text of every link to the
 *               sign ("Terazi ve Yay burcu uyumu" counts for both)
 *   surgun      no "sürgün" (or its ASCII spelling) anywhere in content
 *   zarar       warning: "zararlı" in a sentence about dignity (detriment is
 *               "zarar", predicate "zarardadır")
 *   case        no combining dot above (U+0307), the mark a dotted İ leaves when it is
 *               lowercased without the tr locale
 *   lock        glossary.json holds the canonical pairHeadings, pairTitle and detriment
 *               term, and every staged pairs/ page uses them
 *
 * German (de):
 *   sternzeichen Krebs, Jungfrau and Waage carry "Sternzeichen" in the title and in
 *               every H2 (errors) and in the description and link text (warnings)
 *   fall        watch (warning): "Fall" outside a dignity sentence in a title or H2, or
 *               beside the dignity "Fall" on the same page
 *
 * Warnings are for a reviewer to read; they fail only with --strict. All Turkish
 * matching lowercases with toLocaleLowerCase('tr'), never the default.
 */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '..');

export const STAGING_LOCALES = ['de', 'tr'];
export const TITLE_MAX = 60;
export const DESCRIPTION_MAX = 155;
const DASH_GLYPHS = /[\u2012-\u2015\u2212]/gu;
const TEXT_EXTENSIONS = new Set(['.md', '.mdx', '.json', '.txt', '.csv', '.yml', '.yaml']);

/** The wing and trust strings the Turkish catalog is allowed to carry (CHECKLIST.md). */
export const SANCTIONED_CATALOG_KEYS = [
  'trustFreeAnswer',
  'trustGamesIndependent',
  'trustAddressGuide',
  'trustWalletNotice',
  'footerCollectNote',
];

/**
 * The locks. Changing a heading or the title pattern means editing this table,
 * the glossary and the English twin together, in one reviewed diff.
 */
export const PAIR_LOCKS = {
  tr: {
    headings: [
      { en: 'How this pairing runs', target: 'Bu çift nasıl işler' },
      { en: 'In love', target: 'Aşkta' },
      { en: 'Where it grinds', target: 'Nerede sürtüşme çıkar' },
      { en: 'What makes it last', target: 'Neyle uzun sürer' },
    ],
    title: { en: '{A} and {B} compatibility', pattern: '{A} ve {B} burcu uyumu' },
  },
};

const TR_SIGNS = {
  aries: 'Koç',
  taurus: 'Boğa',
  gemini: 'İkizler',
  cancer: 'Yengeç',
  leo: 'Aslan',
  virgo: 'Başak',
  libra: 'Terazi',
  scorpio: 'Akrep',
  sagittarius: 'Yay',
  capricorn: 'Oğlak',
  aquarius: 'Kova',
  pisces: 'Balık',
};
/** Signs whose name is also an everyday word: the glossary marks them "required". */
export const TR_BURCU_REQUIRED = ['libra', 'sagittarius', 'aquarius', 'pisces'];

const DE_SIGN_WORDS = ['Krebs', 'Jungfrau', 'Waage'];
const DE_DIGNITY_WORDS =
  /(?<![\p{L}\p{N}_])(?:Domizil|Exil|Erhöhung|Detriment|Exaltation|Dignität|Dignitäten|Würde|Würden|Herrscher|Herrscherin|Gegenzeichen)(?![\p{L}\p{N}_])/u;

const L = String.raw`\p{L}\p{N}_`;
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const codePoints = (s) => Array.from(s).length;
const hex = (ch) => `U+${ch.codePointAt(0).toString(16).toUpperCase().padStart(4, '0')}`;
const isCapital = (ch) => ch === ch.toLocaleUpperCase('tr') && ch !== ch.toLocaleLowerCase('tr');

const err = (rule, message, where = {}) => ({ severity: 'error', rule, message, ...where });
const warn = (rule, message, where = {}) => ({ severity: 'warning', rule, message, ...where });

// ---------------------------------------------------------------- front matter

function fmError(index, line, why) {
  return new Error(`front matter line ${index + 1}: ${why}: ${line}`);
}

function unquote(raw) {
  const v = raw.trim();
  if (v.startsWith('"')) {
    if (v.length < 2 || !v.endsWith('"')) throw new Error(`unterminated double-quoted string: ${v}`);
    return v.slice(1, -1).replace(/\\(u[0-9a-fA-F]{4}|.)/g, (_, c) =>
      c.length > 1 ? String.fromCharCode(parseInt(c.slice(1), 16)) : ({ n: '\n', t: '\t' }[c] ?? c),
    );
  }
  if (v.startsWith("'")) {
    if (v.length < 2 || !v.endsWith("'")) throw new Error(`unterminated single-quoted string: ${v}`);
    return v.slice(1, -1).replace(/''/g, "'");
  }
  const plain = v.replace(/\s+#.*$/, '');
  if (plain === 'true') return true;
  if (plain === 'false') return false;
  return plain;
}

function splitFlow(inner) {
  const parts = [];
  let cur = '';
  let quote = '';
  for (let i = 0; i < inner.length; i += 1) {
    const ch = inner[i];
    if (quote) {
      cur += ch;
      if (ch === '\\' && quote === '"') cur += inner[(i += 1)] ?? '';
      else if (ch === quote) quote = '';
    } else if (ch === '"' || ch === "'") {
      quote = ch;
      cur += ch;
    } else if (ch === ',') {
      parts.push(cur);
      cur = '';
    } else cur += ch;
  }
  if (cur.trim()) parts.push(cur);
  return parts.map((p) => unquote(p));
}

function parseInline(raw) {
  const v = raw.trim();
  if (v.startsWith('[') && v.endsWith(']')) return splitFlow(v.slice(1, -1));
  return unquote(v);
}

const KEY_LINE = /^("[^"]*"|'[^']*'|[^\s:#'"\-[{][^:]*?):(?:[ \t]+(.*))?$/;

/**
 * The YAML the content collections use: scalars, flow lists, and block maps and
 * block lists nested to any depth, by indentation. Block scalars (`|`, `>`), anchors
 * and flow maps are not read; a line that needs one is a reported error.
 */
function parseBlock(rawLines) {
  const lines = [];
  rawLines.forEach((raw, no) => {
    if (!raw.trim() || /^\s*#/.test(raw)) return;
    if (/\t/.test(raw.match(/^\s*/)[0])) throw fmError(no, raw, 'tab in indentation');
    lines.push({ no, indent: raw.match(/^ */)[0].length, text: raw.trim(), raw });
  });
  const keyLines = {};
  const keyOf = (k) => (k[0] === '"' || k[0] === "'" ? unquote(k) : k.trim());

  function node(i, indent, top) {
    const first = lines[i];
    if (first.text === '-' || first.text.startsWith('- ')) return seq(i, indent, top);
    return map(i, indent, top);
  }

  function value(i, rest, indent, top) {
    if (rest !== undefined && rest.trim() !== '') {
      if (/^[|>][+-]?\d*$/.test(rest.trim())) throw fmError(lines[i].no, lines[i].raw, 'block scalars are not read');
      return [parseInline(rest), i + 1];
    }
    const next = lines[i + 1];
    if (next && (next.indent > indent || (next.indent === indent && (next.text === '-' || next.text.startsWith('- '))))) {
      return node(i + 1, next.indent, false);
    }
    return ['', i + 1];
  }

  function map(i, indent, top) {
    const out = {};
    while (i < lines.length && lines[i].indent === indent && !(lines[i].text === '-' || lines[i].text.startsWith('- '))) {
      const m = KEY_LINE.exec(lines[i].text);
      if (!m) throw fmError(lines[i].no, lines[i].raw, 'expected "key: value"');
      const key = keyOf(m[1]);
      if (top) keyLines[key] = lines[i].no + 1;
      const [v, next] = value(i, m[2], indent, top);
      out[key] = v;
      i = next;
    }
    if (i < lines.length && lines[i].indent > indent) throw fmError(lines[i].no, lines[i].raw, 'unexpected indentation');
    return [out, i];
  }

  function seq(i, indent, top) {
    const out = [];
    while (i < lines.length && lines[i].indent === indent && (lines[i].text === '-' || lines[i].text.startsWith('- '))) {
      const content = lines[i].text.slice(1).trim();
      if (content === '') {
        const next = lines[i + 1];
        if (next && next.indent > indent) {
          const [v, after] = node(i + 1, next.indent, false);
          out.push(v);
          i = after;
        } else {
          out.push('');
          i += 1;
        }
      } else if (KEY_LINE.test(content) && !/^["'[{]/.test(content)) {
        // a map item: its first key sits on the dash line, the rest line up under it
        const offset = lines[i].raw.indexOf(content);
        lines[i] = { ...lines[i], indent: offset, text: content };
        const [v, after] = map(i, offset, false);
        out.push(v);
        i = after;
      } else {
        out.push(parseInline(content));
        i += 1;
      }
    }
    if (i < lines.length && lines[i].indent > indent) throw fmError(lines[i].no, lines[i].raw, 'unexpected indentation');
    return [out, i];
  }

  if (!lines.length) return { data: {}, keyLines };
  const [data, end] = node(0, lines[0].indent, true);
  if (end < lines.length) throw fmError(lines[end].no, lines[end].raw, 'unexpected line');
  return { data: Array.isArray(data) ? {} : data, keyLines };
}

/** `{ data, keyLines, body, bodyStartLine }`, or null when the source has no front matter. */
export function parseFrontmatter(src) {
  const m = /^﻿?---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/.exec(src);
  if (!m) return null;
  const { data, keyLines } = parseBlock(m[1].split(/\r?\n/));
  // key lines count from the file's first line: the opening --- is line 1
  for (const key of Object.keys(keyLines)) keyLines[key] += 1;
  return {
    data,
    keyLines,
    body: src.slice(m[0].length),
    bodyStartLine: m[0].split('\n').length,
  };
}

// ------------------------------------------------------------------ body model

/**
 * H2s, inline links and a copy-check text of a page body. Fenced code, H2
 * lines (checked as their own fields) and link destinations are blanked in
 * `copyText` without moving an offset or a line.
 */
export function analyzeBody(body, startLine = 1) {
  const blank = (s) => s.replace(/[^\n]/g, ' ');
  const clean = body.replace(/^(`{3,}|~{3,})[^\n]*\n[\s\S]*?\n\1[^\n]*$/gm, blank);
  const lineAt = (offset) => startLine + (clean.slice(0, offset).match(/\n/g)?.length ?? 0);

  const h2 = [];
  clean.split('\n').forEach((text, i) => {
    const m = /^##[ \t]+(?!#)(.+?)[ \t]*#*[ \t]*$/.exec(text);
    if (m) h2.push({ text: m[1].trim(), line: startLine + i });
  });

  const links = [];
  const linkRe = /(?<!!)\[((?:[^\[\]]|\[[^\]]*\])*)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g;
  for (const m of clean.matchAll(linkRe)) {
    links.push({ text: m[1].replace(/\s+/g, ' ').trim(), href: m[2], line: lineAt(m.index) });
  }

  const copyText = clean
    .replace(/^##(?!#).*$/gm, blank)
    .replace(/\]\([^)\n]*\)/g, (m) => `]${' '.repeat(m.length - 1)}`);
  return { h2, links, copyText, startLine };
}

/** Removes a leading `/de` or `/tr` so a link reads like its English twin's. */
export function normalizeHref(href, locale) {
  const prefix = `/${locale}`;
  if (href === prefix) return '/';
  for (const sep2 of ['/', '#', '?']) {
    if (href.startsWith(prefix + sep2)) return href.slice(prefix.length);
  }
  return href;
}

// ---------------------------------------------------------------------- rules

export function dashProblems(text) {
  const out = [];
  text.split('\n').forEach((line, i) => {
    for (const m of line.matchAll(DASH_GLYPHS)) {
      out.push(
        err('dash', `dash glyph ${hex(m[0])} at column ${m.index + 1}; use a comma, colon, full stop or parentheses`, {
          line: i + 1,
        }),
      );
    }
  });
  return out;
}

const RANGE_HINT = { tr: 'write "ile ... arası"', de: 'write "bis"' };

/**
 * A hyphenated number range in prose ("21-29", "14:00-15:00"). It is a dash in
 * disguise. ISO dates (2026-12-14) and longer chains of digits and hyphens are left alone.
 */
export function rangeProblems(fields, locale) {
  const re = /(?<![\d-])\d+[ \t]?-[ \t]?\d+(?![\d-])/g;
  const hint = RANGE_HINT[locale] ?? 'write the range in words';
  const out = [];
  for (const { field, text, line } of fields) {
    for (const m of text.matchAll(re)) {
      const at = line === undefined ? {} : { line: line + (text.slice(0, m.index).match(/\n/g)?.length ?? 0) };
      out.push(err('range', `numeric range "${m[0]}" in ${field}; ${hint}`, { field, ...at }));
    }
  }
  return out;
}

export function seoProblems({ title, description }) {
  const out = [];
  if (typeof title !== 'string' || !title.trim()) out.push(err('seo', 'title is missing', { field: 'title' }));
  else if (codePoints(title) > TITLE_MAX) {
    out.push(err('seo', `title is ${codePoints(title)} characters, the limit is ${TITLE_MAX}`, { field: 'title' }));
  }
  if (typeof description !== 'string' || !description.trim()) {
    out.push(err('seo', 'description is missing', { field: 'description' }));
  } else if (codePoints(description) > DESCRIPTION_MAX) {
    out.push(
      err('seo', `description is ${codePoints(description)} characters, the limit is ${DESCRIPTION_MAX}`, {
        field: 'description',
      }),
    );
  }
  return out;
}

/** Compiles a glossary rule ({ source, flags }) for a global scan. */
export function compileRule(rule) {
  const flags = [...new Set(`${rule.flags ?? ''}g`.split(''))].join('');
  return new RegExp(rule.source, flags);
}

function* ruleSets(glossary) {
  const banned = glossary?.bannedTerms ?? {};
  if (banned.copyRules) yield ['bannedTerms.copyRules', banned.copyRules];
  if (banned.englishLeftover) yield ['bannedTerms.englishLeftover', banned.englishLeftover];
  for (const [i, rule] of (banned.consumerBoundary?.rules ?? []).entries()) {
    yield [`bannedTerms.consumerBoundary.rules[${i}] (${rule.rule})`, rule];
  }
}

/** The glossary's own test vectors, run on its own patterns. */
export function glossaryVectorProblems(glossary) {
  const out = [];
  for (const [name, rule] of ruleSets(glossary)) {
    let re;
    try {
      re = compileRule(rule);
    } catch (e) {
      out.push(err('glossary', `${name}: pattern does not compile: ${e.message}`));
      continue;
    }
    const hits = (s) => {
      re.lastIndex = 0;
      return re.test(s);
    };
    for (const s of rule.mustMatch ?? []) {
      if (!hits(s)) out.push(err('glossary', `${name}: mustMatch vector "${s}" does not match`));
    }
    for (const s of rule.mustNotMatch ?? []) {
      if (hits(s)) out.push(err('glossary', `${name}: mustNotMatch vector "${s}" matches`));
    }
  }
  return out;
}

/** Banned terms (investing, gambling, crypto, medical) in `fields` ([{ field, text, line }]). */
export function copyRuleProblems(fields, glossary) {
  const rule = glossary?.bannedTerms?.copyRules;
  if (!rule?.source) return [];
  const re = compileRule(rule);
  const out = [];
  for (const { field, text, line } of fields) {
    for (const m of text.matchAll(re)) {
      const at = line === undefined ? {} : { line: line + (text.slice(0, m.index).match(/\n/g)?.length ?? 0) };
      out.push(err('copy-rules', `banned term "${m[0]}" in ${field}`, { field, ...at }));
    }
  }
  return out;
}

// -------------------------------------------------------------------- Turkish

const trLower = (s) => s.toLocaleLowerCase('tr');

/** Capitalised whole-word occurrences of a sign name, so the common nouns yay and kova pass. */
function signMentions(text, name) {
  const lower = trLower(text);
  const aligned = lower.length === text.length;
  const re = new RegExp(`(?<![${L}])${escapeRe(trLower(name))}(?![${L}])`, 'gu');
  return [...lower.matchAll(re)].filter((m) => !aligned || isCapital(text[m.index])).map((m) => ({ index: m.index, length: m[0].length }));
}

/**
 * Required signs in `text` that are not followed by "burcu" or "burç" (burcunda,
 * burçları, ...). A coordinated list counts: "Terazi ve Yay burcu uyumu" covers both.
 */
export function burcuProblems(text, required, allSigns) {
  const lower = trLower(text);
  const everySign = allSigns.map((s) => escapeRe(trLower(s.name))).join('|');
  const joiner = new RegExp(`^(?:\\s+(?:ve|ile)\\s+|\\s*,\\s*)(?:${everySign})(?![${L}])`, 'u');
  const out = [];
  for (const sign of required) {
    for (const m of signMentions(text, sign.name)) {
      let pos = m.index + m.length;
      let ok = false;
      for (;;) {
        const rest = lower.slice(pos);
        if (/^\s+bur[cç]\p{L}*/u.test(rest)) {
          ok = true;
          break;
        }
        const next = joiner.exec(rest);
        if (!next) break;
        pos += next[0].length;
      }
      if (!ok) out.push({ sign: sign.slug, name: sign.name, index: m.index });
    }
  }
  return out;
}

export function trSigns(glossary) {
  const entries = glossary?.signs ? Object.entries(glossary.signs) : Object.entries(TR_SIGNS).map(([k, v]) => [k, { target: v }]);
  const all = entries.map(([slug, s]) => ({ slug, name: s.target ?? TR_SIGNS[slug] }));
  const required = glossary?.signs
    ? entries.filter(([, s]) => s.burcuRequired === 'required').map(([slug, s]) => ({ slug, name: s.target }))
    : TR_BURCU_REQUIRED.map((slug) => ({ slug, name: TR_SIGNS[slug] }));
  return { all, required };
}

const SURGUN = new RegExp(`(?<![${L}])s[üu]rg[üu]n\\p{L}*`, 'gu');

export function surgunProblems(fields) {
  const out = [];
  for (const { field, text, line } of fields) {
    for (const m of trLower(text).matchAll(SURGUN)) {
      const at = line === undefined ? {} : { line: line + (text.slice(0, m.index).match(/\n/g)?.length ?? 0) };
      out.push(
        err('surgun', `"${text.slice(m.index, m.index + m[0].length)}" is not used; detriment is "zarar" (predicate "zarardadır", glossary)`, {
          field,
          ...at,
        }),
      );
    }
  }
  return out;
}

export function turkishCaseProblems(fields) {
  const out = [];
  for (const { field, text, line } of fields) {
    const at = text.indexOf('̇');
    if (at >= 0) {
      out.push(
        err('case', `combining dot above U+0307 in ${field}: a dotted İ lowercased without the tr locale; write i or İ`, {
          field,
          ...(line === undefined ? {} : { line: line + (text.slice(0, at).match(/\n/g)?.length ?? 0) }),
        }),
      );
    }
  }
  return out;
}

/** Title, description, every H2 and the text of every link to a required sign. */
export function turkishBurcuPageProblems({ data, analysis, glossary }) {
  const { all, required } = trSigns(glossary);
  const out = [];
  for (const field of ['title', 'description']) {
    if (typeof data[field] !== 'string') continue;
    for (const p of burcuProblems(data[field], required, all)) {
      out.push(err('burcu', `${p.name} in the ${field} must read "${p.name} burcu"`, { field }));
    }
  }
  for (const h of analysis.h2) {
    for (const p of burcuProblems(h.text, required, all)) {
      out.push(err('burcu', `${p.name} in the H2 "${h.text}" must read "${p.name} burcu"`, { field: 'h2', line: h.line }));
    }
  }
  for (const link of analysis.links) {
    const path = normalizeHref(link.href, 'tr').split(/[?#]/)[0];
    for (const sign of required) {
      const mentions = signMentions(link.text, sign.name).length > 0;
      const toGuide = path.split('/').filter(Boolean)[0] === sign.slug;
      if (!mentions && !toGuide) continue;
      if (!mentions || burcuProblems(link.text, [sign], all).length) {
        out.push(
          err('burcu', `the link text "${link.text}" for ${sign.name} must read "${sign.name} burcu"`, {
            line: link.line,
            field: 'link',
          }),
        );
      }
    }
  }
  return out;
}

/** Words of a sentence about dignity: the glossary's dignity terms, "zararlı" excepted. */
const TR_DIGNITY_WORDS = new RegExp(
  `(?<![${L}])(?:yücel\\p{L}*|düşüş\\p{L}*|asalet\\p{L}*|zarar(?!l[ıi])\\p{L}*|yönetici\\p{L}*|yöneten|kendi burcunda|temel asalet)`,
  'u',
);

/** "zararlı" (harmful) in a sentence about dignity: detriment is "zarar" or "zarardadır". */
export function zararliWatch(fields) {
  const out = [];
  const re = new RegExp(`(?<![${L}])zararl[ıi]\\p{L}*`, 'gu');
  for (const { field, text, line } of fields) {
    const lower = trLower(text);
    for (const m of lower.matchAll(re)) {
      if (!TR_DIGNITY_WORDS.test(sentenceAround(lower, m.index))) continue;
      const at = line === undefined ? {} : { line: line + (text.slice(0, m.index).match(/\n/g)?.length ?? 0) };
      out.push(
        warn('zarar', `"${text.slice(m.index, m.index + m[0].length)}" in a sentence about dignity; detriment is "zarar" ("zarardadır")`, {
          field,
          ...at,
        }),
      );
    }
  }
  return out;
}

// --------------------------------------------------------------------- German

const DE_SIGN_RE = new RegExp(`(?<![${L}])(${DE_SIGN_WORDS.join('|')})(?![${L}])`, 'giu');

/** Krebs, Jungfrau or Waage in a string without "Sternzeichen" in it. */
export function sternzeichenProblems(text) {
  if (/sternzeichen/iu.test(text)) return [];
  return [...text.matchAll(DE_SIGN_RE)].map((m) => m[1]);
}

function sentenceAround(text, index) {
  const before = text.slice(0, index);
  const start = Math.max(before.lastIndexOf('.'), before.lastIndexOf('!'), before.lastIndexOf('?'), before.lastIndexOf('\n')) + 1;
  const tail = text.slice(index).search(/[.!?\n]/);
  return text.slice(start, tail < 0 ? text.length : index + tail);
}

/**
 * Warnings for "Fall". Everyday Fall (a case) collides with the dignity Fall:
 * in a title or H2 it is flagged unless a dignity word sits in the same string,
 * and elsewhere it is flagged when the page also uses the dignity Fall.
 * `fields` is [{ field, text, line, short }].
 */
export function fallWatch(fields) {
  const fallRe = new RegExp(`(?<![${L}])Fall(?![${L}])`, 'gu');
  const found = [];
  for (const f of fields) {
    for (const m of f.text.matchAll(fallRe)) {
      found.push({ ...f, offset: m.index, dignity: DE_DIGNITY_WORDS.test(sentenceAround(f.text, m.index)) });
    }
  }
  const pageHasDignity = found.some((x) => x.dignity);
  const out = [];
  for (const x of found) {
    if (x.dignity) continue;
    const line = x.line === undefined ? {} : { line: x.line + (x.text.slice(0, x.offset).match(/\n/g)?.length ?? 0) };
    if (x.short) {
      out.push(warn('fall', `"Fall" in the ${x.field} has no dignity word beside it; it can read as the dignity term`, { field: x.field, ...line }));
    } else if (pageHasDignity) {
      out.push(warn('fall', `"Fall" in the ${x.field} is an ordinary case on a page that also uses the dignity Fall`, { field: x.field, ...line }));
    }
  }
  return out;
}

export function germanPageProblems({ data, analysis, fields }) {
  const out = [];
  for (const word of sternzeichenProblems(typeof data.title === 'string' ? data.title : '')) {
    out.push(err('sternzeichen', `${word} in the title needs "Sternzeichen" in the same title`, { field: 'title' }));
  }
  for (const h of analysis.h2) {
    for (const word of sternzeichenProblems(h.text)) {
      out.push(err('sternzeichen', `${word} in the H2 "${h.text}" needs "Sternzeichen" in the same heading`, { line: h.line, field: 'h2' }));
    }
  }
  for (const word of sternzeichenProblems(typeof data.description === 'string' ? data.description : '')) {
    out.push(warn('sternzeichen', `${word} in the description should carry "Sternzeichen"`, { field: 'description' }));
  }
  for (const link of analysis.links) {
    for (const word of sternzeichenProblems(link.text)) {
      out.push(warn('sternzeichen', `link text "${link.text}" names ${word} without "Sternzeichen"`, { line: link.line, field: 'link' }));
    }
  }
  out.push(...fallWatch(fields));
  return out;
}

// ----------------------------------------------------------------------- twin

/** Staged folders that stand for a folder of the English collections under another name. */
export const TWIN_FOLDER_ALIASES = { rising: 'learn/rising' };

function findTwin(twinRoot, base) {
  const candidates = [base, base.replace(/\.mdx?$/, '.mdx'), base.replace(/\.mdx?$/, '.md')];
  if (!/\.mdx?$/.test(base)) candidates.push(`${base}.mdx`, `${base}.md`);
  for (const c of candidates) {
    const p = join(twinRoot, c);
    if (existsSync(p) && statSync(p).isFile()) return p;
  }
  return null;
}

/**
 * Where a staged page's English twin is.
 *   { kind: 'none', reason }   no twin is wanted: `twin: none`, or a folder that is
 *                              not an English collection (a translated Astro page or
 *                              data file such as yearbook-2027/, hubs/, r1-horoscopes-moons/)
 *   { kind: 'file', path }     the twin
 *   { kind: 'missing', wanted } a collection folder (or a `twin:` path) with no such file
 */
export function twinPlan(twinRoot, rel, override) {
  if (override !== undefined && override !== null && override !== '') {
    if (['none', 'false'].includes(String(override).trim().toLowerCase())) return { kind: 'none', reason: 'twin: none' };
    const base = String(override).replace(/^\/+/, '');
    const path = findTwin(twinRoot, base);
    return path ? { kind: 'file', path } : { kind: 'missing', wanted: base };
  }
  const parts = rel.split('/');
  const alias = TWIN_FOLDER_ALIASES[parts[0]];
  const base = alias ? [alias, ...parts.slice(1)].join('/') : rel;
  const first = base.split('/')[0];
  const isCollection = parts.length > 1 && existsSync(join(twinRoot, first)) && statSync(join(twinRoot, first)).isDirectory();
  if (!isCollection) return { kind: 'none', reason: `"${parts.length > 1 ? parts[0] : rel}" is not an English collection` };
  const path = findTwin(twinRoot, base);
  return path ? { kind: 'file', path } : { kind: 'missing', wanted: base };
}

const sorted = (xs) => [...xs].sort();
const multisetDiff = (a, b) => {
  const left = [...b];
  const missing = [];
  for (const x of a) {
    const i = left.indexOf(x);
    if (i < 0) missing.push(x);
    else left.splice(i, 1);
  }
  return { missing, extra: left };
};

/** H2, FAQ and link parity between a staged page and its English twin. */
export function parityProblems({ staged, twin, locale }) {
  const out = [];
  const a = staged.analysis.h2.map((h) => h.text);
  const b = twin.analysis.h2.map((h) => h.text);
  if (a.length !== b.length) {
    out.push(err('parity', `${a.length} H2s, the English twin has ${b.length} (${JSON.stringify(b)})`, { field: 'h2' }));
  }
  const faqA = Array.isArray(staged.data.faq) ? staged.data.faq.length : 0;
  const faqB = Array.isArray(twin.data.faq) ? twin.data.faq.length : 0;
  if (faqA !== faqB) out.push(err('parity', `${faqA} FAQ items, the English twin has ${faqB}`, { field: 'faq' }));
  // /learn/glossary/ links may be kept or left out of a translation: neither side counts them
  const counted = (href) => !/^\/learn\/glossary(?:[/#?]|$)/.test(href);
  const hrefsA = staged.analysis.links.map((l) => normalizeHref(l.href, locale)).filter(counted);
  const hrefsB = twin.analysis.links.map((l) => l.href).filter(counted);
  const { missing, extra } = multisetDiff(sorted(hrefsB), sorted(hrefsA));
  for (const href of missing) out.push(err('parity', `link ${href} of the English twin is missing`, { field: 'link' }));
  for (const href of extra) out.push(err('parity', `link ${href} is not in the English twin`, { field: 'link' }));
  return out;
}

// ---------------------------------------------------------------- pair locks

export function glossaryLockProblems(glossary, locale) {
  const out = [];
  const lock = PAIR_LOCKS[locale];
  const h = glossary?.pairHeadings;
  const t = glossary?.pairTitle;
  if (!lock && !h && !t) return out;
  if (!h || !Array.isArray(h.headings)) out.push(err('lock', 'glossary.json has no pairHeadings.headings'));
  if (!t || typeof t.pattern !== 'string') out.push(err('lock', 'glossary.json has no pairTitle.pattern'));
  if (!lock) return out;
  if (Array.isArray(h?.headings)) {
    const same =
      h.headings.length === lock.headings.length &&
      h.headings.every((x, i) => x.en === lock.headings[i].en && x.target === lock.headings[i].target);
    if (!same) {
      out.push(err('lock', `pairHeadings differs from the locked list ${JSON.stringify(lock.headings.map((x) => x.target))}`));
    }
  }
  if (t && typeof t.pattern === 'string' && (t.pattern !== lock.title.pattern || t.en !== lock.title.en)) {
    out.push(err('lock', `pairTitle differs from the locked "${lock.title.pattern}" (English "${lock.title.en}")`));
  }
  if (h?.locked !== true || t?.locked !== true) out.push(err('lock', 'pairHeadings and pairTitle must carry "locked": true'));
  if (locale === 'tr') {
    const detriment = glossary?.additionalTerms?.detriment;
    if (detriment?.target !== 'zarar' || detriment?.predicate !== 'zarardadır') {
      out.push(err('lock', 'glossary additionalTerms.detriment must stay target "zarar" with predicate "zarardadır"'));
    }
    for (const slug of TR_BURCU_REQUIRED) {
      if (glossary?.signs?.[slug]?.burcuRequired !== 'required') {
        out.push(err('lock', `glossary signs.${slug}.burcuRequired must stay "required"`));
      }
    }
  }
  return out;
}

export function pairPageProblems({ data, analysis, glossary, locale, rel }) {
  const h = glossary?.pairHeadings?.headings;
  const t = glossary?.pairTitle?.pattern;
  const out = [];
  if (Array.isArray(h)) {
    const want = h.map((x) => x.target);
    const got = analysis.h2.map((x) => x.text);
    if (JSON.stringify(want) !== JSON.stringify(got)) {
      out.push(err('lock', `pair H2s are ${JSON.stringify(got)}; the locked headings are ${JSON.stringify(want)}`, { field: 'h2' }));
    }
  }
  if (typeof t === 'string') {
    const slugs = Array.isArray(data.signs) && data.signs.length === 2 ? data.signs : rel.replace(/^.*\//, '').replace(/\.mdx?$/, '').split('-');
    const names = slugs.map((s) => glossary?.signs?.[s]?.target);
    if (names.some((n) => !n) || slugs.length !== 2) {
      out.push(err('lock', `cannot read the two signs of this pair (signs: ${JSON.stringify(data.signs)})`, { field: 'signs' }));
    } else {
      const want = t.replace('{A}', names[0]).replace('{B}', names[1]);
      if (data.title !== want) out.push(err('lock', `pair title is "${data.title}"; the locked pattern gives "${want}"`, { field: 'title' }));
    }
  }
  return out;
}

// --------------------------------------------------------------- orchestrator

function walk(dir) {
  const out = [];
  for (const name of readdirSync(dir).sort()) {
    if (name.startsWith('.') || name === 'node_modules') continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...walk(p));
    else out.push(p);
  }
  return out;
}

const posix = (p) => p.split(sep).join('/');
const extOf = (p) => (p.match(/\.[^./]+$/)?.[0] ?? '').toLowerCase();

function pageFields({ data, keyLines, analysis }) {
  const fields = [];
  for (const key of ['title', 'description']) {
    if (typeof data[key] === 'string') fields.push({ field: key, text: data[key], line: keyLines[key], short: key === 'title' });
  }
  if (Array.isArray(data.faq)) {
    data.faq.forEach((item, i) => {
      for (const k of ['q', 'a']) {
        if (typeof item?.[k] === 'string') fields.push({ field: `faq[${i}].${k}`, text: item[k], line: keyLines.faq });
      }
    });
  }
  for (const h of analysis.h2) fields.push({ field: 'h2', text: h.text, line: h.line, short: true });
  fields.push({ field: 'body', text: analysis.copyText, line: analysis.startLine });
  return fields;
}

/**
 * Checks one locale folder. `problems` are { severity, rule, message, file, line?, field? }.
 */
export function checkLocale({ locale, stagingRoot, twinRoot }) {
  const dir = join(stagingRoot, locale);
  const result = { locale, status: 'absent', files: 0, pages: 0, problems: [], notes: [] };
  if (!existsSync(dir) || !statSync(dir).isDirectory()) return result;
  result.status = 'checked';

  const skippedParity = [];
  const display = (abs) => posix(relative(REPO, abs).startsWith('..') ? abs : relative(REPO, abs));
  const add = (abs, list) => {
    for (const p of list) result.problems.push({ ...p, file: display(abs) });
  };

  let glossary = null;
  const glossaryPath = join(dir, 'glossary.json');
  if (existsSync(glossaryPath)) {
    try {
      glossary = JSON.parse(readFileSync(glossaryPath, 'utf8'));
    } catch (e) {
      add(glossaryPath, [err('glossary', `glossary.json is not valid JSON: ${e.message}`)]);
    }
  } else {
    result.notes.push('no glossary.json: banned-term and lock checks skipped');
  }
  if (glossary) {
    add(glossaryPath, glossaryVectorProblems(glossary));
    add(glossaryPath, glossaryLockProblems(glossary, locale));
  }

  for (const abs of walk(dir)) {
    const rel = posix(relative(dir, abs));
    const ext = extOf(abs);
    if (!TEXT_EXTENSIONS.has(ext)) continue;
    result.files += 1;
    const src = readFileSync(abs, 'utf8');
    add(abs, dashProblems(src));

    if (rel === 'catalog.json') {
      let catalog;
      try {
        catalog = JSON.parse(src);
      } catch (e) {
        add(abs, [err('catalog', `catalog.json is not valid JSON: ${e.message}`)]);
        continue;
      }
      const fields = Object.entries(catalog)
        .filter(([, entry]) => typeof entry?.[locale] === 'string')
        .map(([key, entry]) => ({ field: `${key}.${locale}`, text: entry[locale], key }));
      add(abs, copyRuleProblems(fields.filter((f) => !SANCTIONED_CATALOG_KEYS.includes(f.key)), glossary));
      add(abs, rangeProblems(fields, locale));
      if (locale === 'tr') {
        add(abs, surgunProblems(fields));
        add(abs, turkishCaseProblems(fields));
        add(abs, zararliWatch(fields));
      }
      continue;
    }

    const isPage = ext === '.mdx' || (ext === '.md' && /^﻿?---[ \t]*\r?\n/.test(src));
    if (!isPage) continue;
    result.pages += 1;

    let fm;
    try {
      fm = parseFrontmatter(src);
    } catch (e) {
      add(abs, [err('frontmatter', e.message)]);
      continue;
    }
    if (!fm) {
      add(abs, [err('frontmatter', 'page has no front matter')]);
      continue;
    }
    const analysis = analyzeBody(fm.body, fm.bodyStartLine);
    const page = { data: fm.data, keyLines: fm.keyLines, analysis };
    const fields = pageFields(page);

    add(abs, seoProblems(fm.data).map((p) => ({ ...p, line: fm.keyLines[p.field] })));
    add(abs, copyRuleProblems(fields, glossary));
    add(abs, rangeProblems(fields.filter((f) => f.field !== 'h2'), locale));

    if (locale === 'tr') {
      add(abs, turkishBurcuPageProblems({ data: fm.data, analysis, glossary }).map((p) => ({ ...p, line: p.line ?? fm.keyLines[p.field] })));
      add(abs, surgunProblems(fields));
      add(abs, turkishCaseProblems(fields));
      add(abs, zararliWatch(fields));
    }
    if (locale === 'de') {
      add(abs, germanPageProblems({ data: fm.data, analysis, fields }).map((p) => ({ ...p, line: p.line ?? fm.keyLines[p.field] })));
    }

    const plan = twinPlan(twinRoot, rel, fm.data.twin);
    if (plan.kind === 'none') {
      skippedParity.push(rel);
    } else if (plan.kind === 'missing') {
      add(abs, [err('parity', `no English twin at ${posix(join(relative(REPO, twinRoot), plan.wanted))}; set "twin: none" if this page translates an Astro page or data`)]);
    } else {
      try {
        const twinFm = parseFrontmatter(readFileSync(plan.path, 'utf8'));
        if (!twinFm) throw new Error('no front matter');
        const twin = { data: twinFm.data, analysis: analyzeBody(twinFm.body, twinFm.bodyStartLine) };
        add(abs, parityProblems({ staged: { data: fm.data, analysis }, twin, locale }));
        if (rel.startsWith('pairs/') && glossary?.pairHeadings) {
          const locked = glossary.pairHeadings.headings?.map((x) => x.en);
          if (Array.isArray(locked) && JSON.stringify(locked) !== JSON.stringify(twin.analysis.h2.map((h) => h.text))) {
            add(abs, [err('lock', `the English twin's H2s ${JSON.stringify(twin.analysis.h2.map((h) => h.text))} no longer match the locked English headings`)]);
          }
        }
      } catch (e) {
        add(abs, [err('parity', `the English twin ${display(plan.path)} could not be read: ${e.message}`)]);
      }
    }

    if (rel.startsWith('pairs/')) {
      add(abs, pairPageProblems({ data: fm.data, analysis, glossary, locale, rel }));
    }
  }
  if (skippedParity.length) {
    const folders = [...new Set(skippedParity.map((r) => (r.includes('/') ? r.split('/')[0] : r)))].sort();
    result.notes.push(`parity skipped for ${skippedParity.length} pages with no English twin (${folders.join(', ')})`);
  }
  return result;
}

export function summarize(results, { strict = false } = {}) {
  let errors = 0;
  let warnings = 0;
  for (const r of results) {
    for (const p of r.problems) {
      if (p.severity === 'error') errors += 1;
      else warnings += 1;
    }
  }
  return { errors, warnings, failed: errors > 0 || (strict && warnings > 0) };
}

export function parseArgs(argv) {
  const opts = { locales: [], strict: false, json: false, stagingRoot: null, twinRoot: null };
  const valueOf = (i) => {
    const v = argv[i + 1];
    if (v === undefined || v === '' || v.startsWith('--')) throw new Error(`${argv[i]} needs a value`);
    return v;
  };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--strict') opts.strict = true;
    else if (a === '--json') opts.json = true;
    else if (a === '--locale') {
      const codes = valueOf(i).split(',').filter(Boolean);
      if (!codes.length) throw new Error('--locale needs a value');
      opts.locales.push(...codes);
      i += 1;
    } else if (a === '--staging-root') opts.stagingRoot = valueOf(i++);
    else if (a === '--twin-root') opts.twinRoot = valueOf(i++);
    else throw new Error(`unknown argument ${a}`);
  }
  return opts;
}

export function main(argv, io = { log: console.log, error: console.error }) {
  let opts;
  try {
    opts = parseArgs(argv);
  } catch (e) {
    io.error(`i18n-staging-check: ${e.message}`);
    io.error('usage: i18n-staging-check.mjs [--locale de,tr] [--strict] [--json] [--staging-root dir] [--twin-root dir]');
    return 2;
  }
  const stagingRoot = resolve(opts.stagingRoot ?? join(REPO, 'docs/i18n/staging'));
  const twinRoot = resolve(opts.twinRoot ?? join(REPO, 'src/content'));
  const requested = opts.locales.length > 0;
  const results = (requested ? opts.locales : STAGING_LOCALES).map((locale) => checkLocale({ locale, stagingRoot, twinRoot }));
  for (const r of results) {
    if (r.status === 'absent' && requested) {
      r.problems.push(err('folder', `no staging folder at ${posix(join(relative(REPO, stagingRoot), r.locale))}`, { file: r.locale }));
    }
  }
  if (results.every((r) => r.status === 'absent') && !requested) {
    results[0].problems.push(err('folder', 'no staging folder found for any locale', { file: posix(relative(REPO, stagingRoot)) }));
  }
  const total = summarize(results, { strict: opts.strict });

  if (opts.json) {
    io.log(JSON.stringify({ ...total, results }, null, 2));
    return total.failed ? 1 : 0;
  }
  for (const r of results) {
    const e = r.problems.filter((p) => p.severity === 'error').length;
    const w = r.problems.length - e;
    if (r.status === 'absent') io.log(`i18n-staging-check: ${r.locale}: no staging folder${requested ? '' : ', skipped'}`);
    else io.log(`i18n-staging-check: ${r.locale}: ${r.files} files, ${r.pages} pages, ${e} errors, ${w} warnings`);
    for (const note of r.notes) io.log(`  note: ${note}`);
    for (const p of r.problems) {
      const where = `${p.file}${p.line ? `:${p.line}` : ''}`;
      (p.severity === 'error' ? io.error : io.log)(`  ${p.severity}  ${where}  [${p.rule}] ${p.message}`);
    }
  }
  io.log(`i18n-staging-check: ${total.errors} errors, ${total.warnings} warnings${opts.strict ? ' (strict)' : ''}`);
  return total.failed ? 1 : 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = main(process.argv.slice(2));
}
