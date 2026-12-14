import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  NNBSP,
  faqStrings,
  formatFrenchTypographyProblem,
  frenchFaqProblems,
  frenchMetaProblems,
  frenchTypographyProblems,
  metaStrings,
  proseOf,
} from './lib/french-typography.mjs';

const LEARN_FR = new URL('../src/content/learn-i18n/fr/', import.meta.url).pathname;
const N = NNBSP;

/** A one-paragraph MDX file around some prose, with an unread frontmatter key that would fail the rule. */
function mdx(prose) {
  return `---\nrole: "Ascendant :  Bélier !"\n---\n\n${prose}\n`;
}
function marks(prose) {
  return frenchTypographyProblems(mdx(prose)).map(({ rule, mark }) => `${rule}:${mark}`);
}

describe('French typography: what is accepted', () => {
  it.each([
    ['colon', `Il y a un thème${N}: la porte.`],
    ['semicolon', `Tu avances${N}; elle suit.`],
    ['question mark', `Quel signe${N}?`],
    ['exclamation mark', `Quelle porte${N}!`],
    ['cluster after one space', `Vraiment${N}?! Oui${N}!!`],
    ['guillemets', `Elle dit «${N}oui${N}» sans hésiter.`],
    ['guillemets then a mark', `Tout «${N}le matin${N}»${N}: pas l’après-midi.`],
    ['after bold text', `**La manière**${N}: directe.`],
    ['after a link', `Voir [Bélier](/fr/aries/)${N}: le premier signe.`],
    ['clock time and ratio', 'Rendez-vous à 20:30, ratio 3:2.'],
    ['ellipsis then mark', 'Alors…! Et puis…?'],
  ])('accepts %s', (_, prose) => {
    expect(marks(prose)).toEqual([]);
  });

  it('ignores frontmatter, code, URLs, link destinations, entities, comments and tags', () => {
    const prose = [
      'import Note from "../Note.astro";',
      '',
      '<!-- bad : comment ! -->',
      '',
      `Du code${N}: \`a ? b : c\` et https://example.com/a?b=1&c=2 sans souci.`,
      `Un lien [le guide](/fr/learn/guide?x=1;y=2) puis [encore](https://example.com/a:b "titre : !")${N}: fin.`,
      'Une entité&nbsp;et&amp;co, <Note kind="a : b ?">texte</Note>.',
      '',
      '```md',
      'Texte : brut ? oui !',
      '```',
      '',
      '[ref]: https://example.com/a:b?c',
    ].join('\n');
    expect(marks(prose)).toEqual([]);
  });

  it('reads the number of marks it checks, so a stripped-away page cannot pass silently', () => {
    const prose = proseOf(mdx(`Un${N}: deux${N}? trois${N}!`));
    expect(prose.match(/ [:;?!]/gu)).toHaveLength(3);
  });
});

describe('French typography: what is reported', () => {
  it.each([
    ['plain space before a colon', 'Un thème : la porte.', ['before-mark::']],
    ['plain space before a semicolon', 'Tu avances ; elle suit.', ['before-mark:;']],
    ['plain space before a question mark', 'Quel signe ?', ['before-mark:?']],
    ['plain space before an exclamation mark', 'Quelle porte !', ['before-mark:!']],
    ['no space before a colon', 'Un thème: la porte.', ['before-mark::']],
    ['no space before a question mark', 'Quel signe?', ['before-mark:?']],
    ['no-break space instead of a narrow one', 'Quel signe ?', ['before-mark:?']],
    ['thin space instead of a narrow one', 'Quel signe ?', ['before-mark:?']],
    ['a line break before the mark', 'Quel signe\n?', ['before-mark:?']],
    ['two spaces before the mark', `Quel signe ${N}?`, ['before-mark:?']],
    ['plain space before the second mark of a cluster', `Vraiment${N}? !`, ['before-mark:!']],
    ['no space after the bold closing', '**La manière**: directe.', ['before-mark::']],
    ['no space after a link', 'Voir [Bélier](/fr/aries/): le premier signe.', ['before-mark::']],
    ['entity for a no-break space', 'Quel signe&nbsp;?', ['before-mark:?']],
  ])('reports %s', (_, prose, expected) => {
    expect(marks(prose)).toEqual(expected);
  });

  it.each([
    ['plain spaces inside guillemets', 'Elle dit « oui » sans hésiter.', ['inside-guillemets:«', 'inside-guillemets:»']],
    ['no space inside guillemets', 'Elle dit «oui» sans hésiter.', ['inside-guillemets:«', 'inside-guillemets:»']],
    ['no-break spaces inside guillemets', 'Elle dit « oui » sans hésiter.', ['inside-guillemets:«', 'inside-guillemets:»']],
    ['only the opening one spaced', `Elle dit «${N}oui» sans hésiter.`, ['inside-guillemets:»']],
    ['a doubled narrow space', `Elle dit «${N}${N}oui${N}» sans hésiter.`, ['inside-guillemets:«']],
    ['a line break inside guillemets', 'Elle dit «\noui\n» sans hésiter.', ['inside-guillemets:«', 'inside-guillemets:»']],
  ])('reports %s', (_, prose, expected) => {
    expect(marks(prose)).toEqual(expected);
  });

  it('numbers lines as the file does and names the place', () => {
    const [problem] = frenchTypographyProblems(mdx('Une ligne.\n\nPuis un thème : fautif.'));
    expect(problem).toMatchObject({ line: 7, mark: ':', rule: 'before-mark', found: 'a plain space' });
    expect(formatFrenchTypographyProblem('fr/x.mdx', problem)).toContain('fr/x.mdx:7:');
  });

  it('catches a plain space put into a real published page', () => {
    const file = join(LEARN_FR, 'rising/aries.mdx');
    const source = readFileSync(file, 'utf8');
    const body = source.slice(source.indexOf('\n---\n', 4) + 5);
    const at = body.search(new RegExp(`${N}[:;?!]`, 'u'));
    expect(at).toBeGreaterThan(0);
    const broken = source.replace(body, body.slice(0, at) + ' ' + body.slice(at + 1));
    expect(frenchTypographyProblems(source)).toEqual([]);
    expect(frenchTypographyProblems(broken)).toHaveLength(1);
  });
});

describe('French typography: the frontmatter FAQ', () => {
  const page = (...pairs) => [
    '---',
    'role: "Ascendant :  Bélier !"',
    'faq:',
    ...pairs.flatMap(([q, a]) => [`  - q: ${JSON.stringify(q)}`, `    a: ${JSON.stringify(a)}`]),
    'published: 2026-07-06',
    '---',
    '',
    'Corps du texte.',
  ].join('\n');
  const faq = (...pairs) => frenchFaqProblems(page(...pairs)).map(({ where, rule, mark }) => `${where} ${rule}:${mark}`);

  it('reads each question and answer as the reader sees it', () => {
    expect(faqStrings(page(['Quoi\u202F?', 'Un thème\u202F: la porte.'], ['Deux\u202F?', 'Trois.']))).toEqual([
      { index: 0, field: 'q', text: 'Quoi\u202F?' },
      { index: 0, field: 'a', text: 'Un thème\u202F: la porte.' },
      { index: 1, field: 'q', text: 'Deux\u202F?' },
      { index: 1, field: 'a', text: 'Trois.' },
    ]);
  });

  it('accepts a FAQ spaced as the rule asks, and leaves the other frontmatter keys unread', () => {
    expect(faq(['Quel signe\u202F?', `Elle dit «${N}oui${N}»${N}: sans hésiter${N}!`])).toEqual([]);
    expect(frenchTypographyProblems(page(['Quoi\u202F?', 'Oui.']))).toEqual([]);
  });

  it.each([
    ['plain space in a question', ['Quel signe ?', 'Oui.'], ['faq[0].q before-mark:?']],
    ['no space in an answer', ['Quoi\u202F?', 'Un thème: la porte.'], ['faq[0].a before-mark::']],
    ['no-break space in an answer', ['Quoi\u202F?', 'Tu avances\u00A0; elle suit.'], ['faq[0].a before-mark:;']],
    ['plain guillemets in an answer', ['Quoi\u202F?', 'Elle dit « oui ».'], ['faq[0].a inside-guillemets:«', 'faq[0].a inside-guillemets:»']],
  ])('reports %s', (_, pair, expected) => {
    expect(faq(pair)).toEqual(expected);
  });

  it('names the entry, so a later one is not mistaken for the first', () => {
    expect(faq(['Un\u202F?', 'Bon.'], ['Deux\u202F?', 'Mal !'])).toEqual(['faq[1].a before-mark:!']);
  });

  it('skips URLs, link destinations and code in the FAQ', () => {
    const answer = `Voir [le guide](https://example.com/a?b=1&c=2;d "titre : !") et \`a ? b\`, ou https://example.com/x?y=1${N}: fin.`;
    expect(faq(['Quoi\u202F?', answer])).toEqual([]);
    expect(faq(['Quoi\u202F?', 'Voir [Bélier](/fr/aries/): le premier signe.'])).toEqual(['faq[0].a before-mark::']);
  });

  it('reads single-quoted strings and stops at the next key', () => {
    const source = "---\nfaq:\n  - q: 'Qu''est-ce que ça\u202F?'\n    a: 'Rien.'\npublished: 2026-07-06 :\n---\nCorps.";
    expect(faqStrings(source).map(({ text }) => text)).toEqual(['Qu\'est-ce que ça\u202F?', 'Rien.']);
    expect(frenchFaqProblems(source)).toEqual([]);
  });

  it('finds no FAQ where a page has none', () => {
    expect(faqStrings('---\ntitle: "x"\n---\nCorps.')).toEqual([]);
    expect(faqStrings('Corps sans frontmatter.')).toEqual([]);
  });

  it('refuses a FAQ written in a shape it cannot read, instead of skipping it', () => {
    expect(() => faqStrings('---\nfaq:\n  - q: Quoi ?\n    a: "Oui."\n---\n')).toThrow(/not a quoted string/u);
    expect(() => faqStrings('---\nfaq:\n  - q: "Quoi"\n    a: >\n      Oui.\n---\n')).toThrow(/not a quoted string/u);
    expect(() => faqStrings('---\nfaq:\n  - question: "Quoi"\n---\n')).toThrow(/"q:" or "a:"/u);
    expect(() => faqStrings('---\nfaq:\n    q: "Quoi"\n---\n')).toThrow(/without a "- " entry/u);
    expect(() => faqStrings('---\nfaq:\n  - q: "Un\\xe9"\n---\n')).toThrow(/escape/u);
  });

  it('names the FAQ entry in the report', () => {
    const [problem] = frenchFaqProblems(page(['Quel signe ?', 'Oui.']));
    expect(formatFrenchTypographyProblem('fr/x.mdx', problem)).toMatch(/^fr\/x\.mdx:faq\[0\]\.q:\d+ before-mark "\?" has a plain space/u);
  });

  it('catches a plain space put into a real published FAQ', () => {
    const file = join(LEARN_FR, 'rising/aries.mdx');
    const source = readFileSync(file, 'utf8');
    const faqAt = source.indexOf('\u202F?');
    expect(faqAt).toBeGreaterThan(0);
    expect(faqAt).toBeLessThan(source.indexOf('\n---\n', 4));
    const broken = source.slice(0, faqAt) + ' ' + source.slice(faqAt + 1);
    expect(frenchFaqProblems(source)).toEqual([]);
    expect(frenchFaqProblems(broken)).toHaveLength(1);
    // The body check does not read the frontmatter: the FAQ check is what finds it.
    expect(frenchTypographyProblems(broken)).toEqual([]);
  });
});

describe('French typography: the frontmatter title and description', () => {
  const page = (title, description, extra = []) => [
    '---',
    'role: "Ascendant :  Bélier !"',
    ...(title === null ? [] : [`title: ${JSON.stringify(title)}`]),
    ...(description === null ? [] : [`description: ${JSON.stringify(description)}`]),
    ...extra,
    '---',
    '',
    'Corps du texte.',
  ].join('\n');
  const meta = (title, description) => frenchMetaProblems(page(title, description)).map(({ where, rule, mark }) => `${where} ${rule}:${mark}`);

  it('reads the title and the description as the reader sees them', () => {
    expect(metaStrings(page(`Soleil${N}: identité`, 'Ce que signifie le Soleil.'))).toEqual([
      { field: 'title', text: `Soleil${N}: identité` },
      { field: 'description', text: 'Ce que signifie le Soleil.' },
    ]);
  });

  it('accepts both spaced as the rule asks, and leaves the other keys unread', () => {
    expect(meta(`Ascendant Bélier${N}: franchir la porte`, `Que signifie-t-il${N}? «${N}Le premier${N}»${N}!`)).toEqual([]);
    expect(frenchTypographyProblems(page(`Bélier${N}: oui`, 'Oui.'))).toEqual([]);
  });

  it.each([
    ['plain space in the title', ['Ascendant Bélier : la porte', 'Oui.'], ['title before-mark::']],
    ['no space in the title', ['Ascendant Bélier: la porte', 'Oui.'], ['title before-mark::']],
    ['no-break space in the description', ['Titre.', 'Que signifie-t-il ?'], ['description before-mark:?']],
    ['plain guillemets in the description', ['Titre.', 'Il dit « oui ».'], ['description inside-guillemets:«', 'description inside-guillemets:»']],
    ['both fields', ['Quoi ?', 'Ça va !'], ['title before-mark:?', 'description before-mark:!']],
  ])('reports %s', (_, [title, description], expected) => {
    expect(meta(title, description)).toEqual(expected);
  });

  it('skips URLs, link destinations and code, but not link text', () => {
    expect(meta(`Voir [le guide](https://example.com/a?b=1;c "t : !")${N}: fin`, `Et \`a ? b\` ou https://example.com/x?y=1${N}: fin.`)).toEqual([]);
    expect(meta('Voir [Bélier](/fr/aries/): fin', 'Oui.')).toEqual(['title before-mark::']);
  });

  it('finds nothing to read where a page leaves a key out', () => {
    expect(metaStrings(page(null, 'Oui.'))).toEqual([{ field: 'description', text: 'Oui.' }]);
    expect(metaStrings(page(null, null))).toEqual([]);
    expect(metaStrings('Corps sans frontmatter.')).toEqual([]);
  });

  it('reads single-quoted strings', () => {
    expect(metaStrings(`---\ntitle: 'L''ascendant${N}: un'\n---\n`)).toEqual([{ field: 'title', text: `L'ascendant${N}: un` }]);
  });

  it('refuses a title or description in a shape it cannot read, instead of skipping it', () => {
    expect(() => metaStrings('---\ntitle: Ascendant Bélier : la porte\n---\n')).toThrow(/title line 1 .* not a quoted string/u);
    expect(() => metaStrings('---\ndescription: >\n  Un texte.\n---\n')).toThrow(/description line 1 .* not a quoted string/u);
    expect(() => metaStrings('---\ntitle: "Un\\xe9"\n---\n')).toThrow(/title line 1 .* escape/u);
  });

  it('names the field in the report', () => {
    const [problem] = frenchMetaProblems(page('Quoi ?', 'Oui.'));
    expect(formatFrenchTypographyProblem('fr/x.mdx', problem)).toMatch(/^fr\/x\.mdx:title:\d+ before-mark "\?" has a plain space/u);
  });

  it('catches a plain space put into a real published title or description', () => {
    const source = readFileSync(join(LEARN_FR, 'planets/sun.mdx'), 'utf8');
    const frontmatterEnd = source.indexOf('\n---\n', 4);
    for (const field of ['title', 'description']) {
      const lineStart = source.indexOf(`\n${field}:`) + 1;
      const lineEnd = source.indexOf('\n', lineStart);
      const at = source.indexOf(`${N}:`, lineStart);
      if (at === -1 || at > lineEnd) continue;
      expect(at).toBeLessThan(frontmatterEnd);
      const broken = source.slice(0, at) + ' ' + source.slice(at + 1);
      expect(frenchMetaProblems(source)).toEqual([]);
      expect(frenchMetaProblems(broken).map(({ where }) => where)).toEqual([field]);
      expect(frenchTypographyProblems(broken)).toEqual([]);
      expect(frenchFaqProblems(broken)).toEqual([]);
    }
    // The page's title has a colon with the narrow space, so at least that field was exercised.
    expect(source.slice(0, source.indexOf('\n', source.indexOf('\ntitle:') + 1))).toContain(`${N}:`);
  });
});

describe('French Learn prose on this branch', () => {
  const files = readdirSync(LEARN_FR, { recursive: true })
    .filter((name) => name.endsWith('.mdx'))
    .sort();

  it('finds the French Learn pages', () => {
    expect(files.length).toBeGreaterThan(0);
  });

  it.each(files)('%s uses narrow no-break spaces before : ; ? ! and inside « » in its body, FAQ, title and description', (name) => {
    const source = readFileSync(join(LEARN_FR, name), 'utf8');
    expect(faqStrings(source).length, `${name} has a FAQ to check`).toBeGreaterThan(0);
    expect(metaStrings(source).map(({ field }) => field), `${name} has a title and description to check`).toEqual(['title', 'description']);
    const problems = [...frenchTypographyProblems(source), ...frenchFaqProblems(source), ...frenchMetaProblems(source)];
    expect(problems.map((problem) => formatFrenchTypographyProblem(`src/content/learn-i18n/fr/${name}`, problem))).toEqual([]);
  });
});
