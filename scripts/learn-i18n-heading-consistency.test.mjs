/**
 * Learn placement heading guard (ZOD-545).
 *
 * `docs/i18n/LEARN-GLOSSARY.md` names the standard placement headings for each
 * language. This test reads that table and checks every translated placement
 * page (published and draft) against it, so the same slot is never worded two
 * ways inside one language, no heading carries an em or en dash, and a page is
 * never filled with another language's headings.
 *
 * A language with no placement pages yet has nothing to scan and passes.
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const GLOSSARY = join(root, 'docs/i18n/LEARN-GLOSSARY.md');

const SCANNED = ['es', 'pt', 'fr', 'it'];
const ALL_LANGS = ['es', 'pt', 'fr', 'it', 'ru', 'de', 'tr'];
const SLOTS = ['showsUp', 'relationships', 'ownChart'];
const TERMS = [
  'domicile', 'exile (detriment)', 'exaltation', 'fall', 'orb',
  'cusp', 'placement', 'aspect', 'retrograde',
];
/** Term-table rows checked against the live catalogs, by catalog key. */
const CATALOG_LANGS = ['es', 'pt', 'fr', 'it', 'ru'];

/**
 * Other ways to say a standard slot. A `##` heading that matches its slot's
 * pattern but is not the standard words is drift. Patterns name the slot's own
 * verb or noun, so headings that belong to one placement alone ("Cómo pelea")
 * never match.
 */
const SLOT_PATTERNS = {
  es: {
    showsUp: /^c[oó]mo (se (nota|ve|manifiesta|muestra|expresa|siente)|aparece|se presenta)\b/iu,
    relationships: /^en (las |tus |los |la )?(relaciones|v[ií]nculos|pareja)\b/iu,
    ownChart: /^en (tu|su) (propia |propio )?(carta|mapa|tema)\b/iu,
  },
  pt: {
    showsUp: /^como (aparece|ele aparece|ela aparece|se (manifesta|mostra|nota|revela|expressa|sente)|isso aparece|isso se manifesta)\b/iu,
    relationships: /^n(as?|os?) (suas? |seus? )?(relacionamentos?|rela[cç][oõ]es|v[ií]nculos)\b/iu,
    ownChart: /^n[oa] (seu|sua) (pr[oó]prio |pr[oó]pria )?(mapa|tema|carta)\b/iu,
  },
  fr: {
    showsUp: /^comment\b.*\b(manifest\w*|se voit|se montre|se remarque|se traduit|appara[iî]t)\b/iu,
    relationships: /^(dans|en) (les |tes |ses |la |une? )?(relations?|couple|liens?|rapports)\b/iu,
    ownChart: /^dans (ton|ta|votre|le|la) (propre )?(th[eè]me|carte)\b/iu,
  },
  it: {
    showsUp: /^come (si (manifesta|vede|nota|mostra|esprime|riconosce)|appare|emerge)\b/iu,
    relationships: /^(nelle|nei|in) (le |tue |tuoi )?(relazioni|rapporti|legami|coppia)\b/iu,
    ownChart: /^(nel tuo|nella tua) (proprio |propria )?(tema|oroscopo|carta|mappa)\b/iu,
  },
};

// ---------------------------------------------------------------- glossary

function tableRows(markdown, headerStart) {
  const lines = markdown.split('\n');
  const start = lines.findIndex((line) => line.startsWith(headerStart));
  if (start < 0) return null;
  const rows = [];
  for (let i = start + 2; i < lines.length && lines[i].startsWith('|'); i += 1) {
    rows.push(lines[i].slice(1, -1).split('|').map((cell) => cell.trim()));
  }
  return { header: lines[start].slice(1, -1).split('|').map((cell) => cell.trim()), rows };
}

function readGlossary() {
  const markdown = readFileSync(GLOSSARY, 'utf8');
  const headings = tableRows(markdown, '| Slot |');
  const terms = tableRows(markdown, '| Term |');
  return { markdown, headings, terms };
}

function headingTable(table) {
  const out = {};
  for (const row of table.rows) {
    const slot = row[0].replace(/`/gu, '');
    out[slot] = Object.fromEntries(table.header.slice(1).map((lang, i) => [lang, row[i + 1]]));
  }
  return out;
}

// ------------------------------------------------------------------- pages

const DASHES = /[‒–—―]/u;

/** Markdown headings of an MDX page: frontmatter and fenced code skipped. */
export function headingsOf(source) {
  const lines = source.replace(/\r\n/gu, '\n').split('\n');
  let i = 0;
  if (lines[0] === '---') {
    i = lines.indexOf('---', 1) + 1;
    if (i === 0) i = lines.length;
  }
  const out = [];
  let fence = null;
  for (; i < lines.length; i += 1) {
    const line = lines[i];
    const fenceMatch = /^\s*(```+|~~~+)/u.exec(line);
    if (fenceMatch) {
      if (!fence) fence = fenceMatch[1][0];
      else if (fenceMatch[1][0] === fence) fence = null;
      continue;
    }
    if (fence) continue;
    const m = /^(#{1,6})\s+(.*?)\s*#*\s*$/u.exec(line);
    if (m) out.push({ level: m[1].length, text: m[2], line: i + 1 });
  }
  return out;
}

function pagesOf(lang) {
  const dir = join(root, 'src/content/learn-i18n', lang, 'placements');
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((name) => name.endsWith('.mdx'))
    .sort()
    .map((name) => ({ name, source: readFileSync(join(dir, name), 'utf8') }));
}

/** Every drift in one page, as readable lines; empty when the page is clean. */
export function problemsIn(lang, name, source, standard) {
  const problems = [];
  const headings = headingsOf(source);
  const where = (h) => `${lang}/placements/${name}:${h.line}`;

  for (const h of headings) {
    if (DASHES.test(h.text)) {
      problems.push(`${where(h)} heading has an em or en dash: "${h.text}"`);
    }
  }

  const h2 = headings.filter((h) => h.level === 2);
  if (h2.length === 0) {
    problems.push(`${lang}/placements/${name} has no ## heading`);
    return problems;
  }
  if (h2[0].text !== standard.showsUp[lang]) {
    problems.push(
      `${where(h2[0])} first ## must be "${standard.showsUp[lang]}", found "${h2[0].text}"`,
    );
  }

  const seen = new Set();
  for (const h of h2) {
    if (seen.has(h.text)) problems.push(`${where(h)} repeats the heading "${h.text}"`);
    seen.add(h.text);

    for (const slot of SLOTS) {
      if (SLOT_PATTERNS[lang][slot].test(h.text) && h.text !== standard[slot][lang]) {
        problems.push(`${where(h)} says the ${slot} slot as "${h.text}", standard is "${standard[slot][lang]}"`);
      }
    }
    for (const other of ALL_LANGS) {
      if (other === lang) continue;
      for (const slot of SLOTS) {
        if (h.text === standard[slot][other] && h.text !== standard[slot][lang]) {
          problems.push(`${where(h)} uses the ${other} ${slot} heading "${h.text}"`);
        }
      }
    }
  }
  return problems;
}

// ------------------------------------------------------------------- tests

describe('Learn glossary table', () => {
  const { markdown, headings, terms } = readGlossary();

  it('has the standard-heading table with every language and slot filled', () => {
    expect(headings, 'standard heading table not found').not.toBeNull();
    const table = headingTable(headings);
    expect(Object.keys(table).sort()).toEqual([...SLOTS].sort());
    for (const slot of SLOTS) {
      for (const lang of ['en', ...ALL_LANGS]) {
        expect(table[slot][lang], `${slot}/${lang}`).toBeTruthy();
        expect(table[slot][lang]).not.toMatch(DASHES);
        expect(table[slot][lang]).toBe(table[slot][lang].trim());
      }
    }
  });

  it('locks the headings the catalogs and pages already use', () => {
    const t = headingTable(headings);
    expect(t.showsUp.en).toBe('How it shows up');
    expect(t.relationships.en).toBe('In relationships');
    expect(t.ownChart.en).toBe('In your own chart');
    expect(t.showsUp.es).toBe('Cómo se nota');
    expect(t.relationships.es).toBe('En las relaciones');
    expect(t.showsUp.pt).toBe('Como aparece');
    expect(t.relationships.fr).toBe('Dans les relations');
  });

  it('keeps every standard heading inside its own slot pattern', () => {
    const t = headingTable(headings);
    for (const lang of SCANNED) {
      for (const slot of SLOTS) {
        expect(
          SLOT_PATTERNS[lang][slot].test(t[slot][lang]),
          `${lang} ${slot} "${t[slot][lang]}" must match its own slot pattern`,
        ).toBe(true);
      }
    }
  });

  it('does not share one heading between two languages', () => {
    const t = headingTable(headings);
    for (const slot of SLOTS) {
      const values = ALL_LANGS.map((lang) => t[slot][lang]);
      expect(new Set(values).size, `${slot} headings must differ by language`).toBe(values.length);
    }
  });

  it('has the term table with all nine terms in every language', () => {
    expect(terms, 'term table not found').not.toBeNull();
    expect(terms.header).toEqual(['Term', 'Catalog key', ...ALL_LANGS]);
    expect(terms.rows.map((row) => row[0])).toEqual(TERMS);
    for (const row of terms.rows) {
      expect(row.length).toBe(terms.header.length);
      row.forEach((cell, i) => {
        expect(cell, `${row[0]}/${terms.header[i]}`).toBeTruthy();
        expect(cell).not.toMatch(DASHES);
      });
    }
  });

  it('cites the Russian copy deck section it follows', () => {
    expect(markdown).toContain('docs/i18n/RU-COPY-DECK.md');
    expect(markdown).toContain('§14');
    expect(existsSync(join(root, 'docs/i18n/RU-COPY-DECK.md'))).toBe(true);
  });

  describe.each(CATALOG_LANGS)('term table against the %s catalog', (lang) => {
    it('matches the dignity, cusp and orb labels', async () => {
      const ui = (await import(`../src/lib/i18n/ui/${lang}.ts`)).default;
      const col = terms.header.indexOf(lang);
      for (const row of terms.rows) {
        const key = row[1].replace(/`/gu, '');
        if (key === 'none') continue;
        expect(
          String(ui[key]).toLowerCase(),
          `${row[0]} (${key}) in ${lang}`,
        ).toBe(row[col].toLowerCase());
      }
    });
  });

  it('names the masculine orb in the pt and it notes', () => {
    expect(markdown).toContain('`os orbes`');
    expect(markdown).toContain('`gli orbi`');
  });
});

describe('headingsOf', () => {
  it('skips frontmatter and fenced code and reads every level', () => {
    const source = [
      '---', '# not a heading', 'title: "x"', '---', '',
      '# Title', '', '## One', '', '```', '## in code', '```', '', '### Three ##', '',
    ].join('\n');
    expect(headingsOf(source).map((h) => [h.level, h.text])).toEqual([
      [1, 'Title'], [2, 'One'], [3, 'Three'],
    ]);
  });
});

describe('problemsIn (the rules, on synthetic pages)', () => {
  const { headings } = readGlossary();
  const standard = headingTable(headings);
  const page = (...h2) => `---\ndraft: true\n---\n\nIntro.\n\n${h2.map((h) => `## ${h}\n\nText.\n`).join('\n')}`;

  it('accepts a page on the standard words with its own headings', () => {
    const src = page(standard.showsUp.pt, 'Um ponto só deste posicionamento', standard.relationships.pt);
    expect(problemsIn('pt', 'x.mdx', src, standard)).toEqual([]);
  });

  it('rejects a reworded slot, a missing opener, a repeat and a copied language', () => {
    expect(problemsIn('pt', 'x.mdx', page('Como se manifesta'), standard).length).toBeGreaterThan(0);
    expect(problemsIn('fr', 'x.mdx', page('Comment cela se manifeste'), standard).length).toBeGreaterThan(0);
    expect(problemsIn('it', 'x.mdx', page('Un altro inizio', standard.showsUp.it), standard).length).toBeGreaterThan(0);
    expect(
      problemsIn('es', 'x.mdx', page(standard.showsUp.es, standard.showsUp.es), standard).length,
    ).toBeGreaterThan(0);
    expect(problemsIn('fr', 'x.mdx', page(standard.showsUp.es), standard).length).toBeGreaterThan(0);
  });

  it('rejects an em or en dash in a heading of any level', () => {
    const emDash = `${page(standard.showsUp.es)}\n### Luna — aparte\n`;
    const enDash = `${page(standard.showsUp.es)}\n# Luna – aparte\n`;
    expect(problemsIn('es', 'x.mdx', emDash, standard).length).toBe(1);
    expect(problemsIn('es', 'x.mdx', enDash, standard).length).toBe(1);
  });
});

describe('Learn placement headings, translated pages (published and draft)', () => {
  const { headings } = readGlossary();
  const standard = headingTable(headings);
  const found = Object.fromEntries(SCANNED.map((lang) => [lang, pagesOf(lang)]));

  it('scans at least one page overall, so the guard is never silent', () => {
    expect(SCANNED.reduce((n, lang) => n + found[lang].length, 0)).toBeGreaterThan(0);
  });

  for (const lang of SCANNED) {
    describe(lang, () => {
      if (found[lang].length === 0) {
        it('has no placement pages yet, nothing to scan', () => {
          expect(found[lang]).toEqual([]);
        });
        return;
      }
      it(`keeps all ${found[lang].length} pages on the standard headings with no dashes`, () => {
        const problems = found[lang].flatMap(({ name, source }) => problemsIn(lang, name, source, standard));
        expect(problems).toEqual([]);
      });
    });
  }
});
