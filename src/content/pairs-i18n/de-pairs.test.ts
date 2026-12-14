/**
 * German compatibility pair articles (src/content/pairs-i18n/de/, ZOD-540).
 *
 * They are held: German is a staged catalog, every article is a draft, and
 * nothing under /de/ is built from them (src/locale-pages/de/compatibility-pair.astro
 * builds no path). This test holds them to the frontmatter the other five
 * languages use (pairsLocalized in src/content.config.ts) and to the German
 * copy deck (docs/i18n/staging/de/COPY-DECK.md and glossary.json): the du
 * register, "Sternzeichen" in front of Krebs, Jungfrau and Waage, the weak
 * nouns Löwe and Schütze, no dashes, no English, nothing about health, money,
 * betting, guarantees or the wing, and seventy-eight articles that are each
 * written for their pair rather than filled in from one template.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parse as parseYaml } from 'yaml';
import { describe, expect, it } from 'vitest';
import { ALL_PAIRS, pairSlug } from '../../lib/compat';
import { SIGN_SLUGS } from '../../lib/signs';
import { DASHES, copyProblems } from '../../lib/locale-expansion/copy-rules';

const DIR = new URL('./de/', import.meta.url);
const GLOSSARY = JSON.parse(readFileSync(fileURLToPath(new URL('../../../docs/i18n/staging/de/glossary.json', import.meta.url)), 'utf8')) as {
  signs: Record<string, { target: string }>;
};

/** German sign names, from the staged glossary. */
const NAME: Record<string, string> = Object.fromEntries(SIGN_SLUGS.map((slug) => [slug, GLOSSARY.signs[slug].target]));
/** Krebs, Jungfrau and Waage are everyday words: the copy deck asks for "Sternzeichen" in front. */
const AMBIGUOUS = new Set(['cancer', 'virgo', 'libra']);

/** Every inflected form of every sign name, for normalizing texts before they are compared. */
const SIGN_FORMS = /(?<![\p{L}])(?:Widder[ns]?|Stier(?:e[ns]?|s)?|Zwilling(?:e|en|s)?|Krebs(?:e[ns]?)?|Löwen?|Jungfrau(?:en)?|Waagen?|Skorpion(?:e[ns]?|s)?|Schützen?|Steinb(?:ock(?:e?s)?|öcke[n]?)|Wasserm(?:anns?|änner[n]?)|Fisch(?:e[ns]?|es)?)(?![\p{L}])/gu;

const HEADINGS = [
  'Wie diese Verbindung funktioniert',
  'In der Liebe',
  'Wo es reibt',
  'Was die Verbindung auf Dauer trägt',
];

interface Article {
  slug: string;
  signs: [string, string];
  data: Record<string, unknown>;
  body: string;
  /** Body paragraphs as plain text: links reduced to their words, lines joined. */
  paragraphs: string[];
  /** The body as one plain text, headings removed. */
  text: string;
  links: { text: string; href: string }[];
}

function plain(markdown: string): string {
  return markdown.replace(/\[([^\]]+)\]\(([^)]+)\)/gu, '$1').replace(/\*\*?([^*]+)\*\*?/gu, '$1').replace(/\s+/gu, ' ').trim();
}

function load(file: string): Article {
  const source = readFileSync(fileURLToPath(new URL(file, DIR)), 'utf8');
  const match = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/u.exec(source);
  if (!match) throw new Error(`${file}: no frontmatter`);
  const data = parseYaml(match[1]) as Record<string, unknown>;
  const body = match[2];
  const blocks = body.split(/\n{2,}/u).map((block) => block.trim()).filter(Boolean);
  const paragraphs = blocks.filter((block) => !block.startsWith('#')).map(plain);
  const links = [...body.matchAll(/\[([^\]]+)\]\(([^)]+)\)/gu)].map((link) => ({ text: link[1].replace(/\s+/gu, ' '), href: link[2] }));
  return {
    slug: file.replace(/\.mdx$/u, ''),
    signs: data.signs as [string, string],
    data,
    body,
    paragraphs,
    text: paragraphs.join(' '),
    links,
  };
}

const files = readdirSync(DIR).filter((file) => file.endsWith('.mdx')).sort();
const articles = files.map(load);
const expectedSlugs = ALL_PAIRS.map(([a, b]) => pairSlug(a, b)).sort();

const words = (text: string) => text.replace(SIGN_FORMS, '§').toLocaleLowerCase('de').match(/[\p{L}§]+/gu) ?? [];
const shingles = (text: string, size: number) => {
  const list = words(text);
  const set = new Set<string>();
  for (let index = 0; index + size <= list.length; index += 1) set.add(list.slice(index, index + size).join(' '));
  return set;
};
const jaccard = (a: Set<string>, b: Set<string>) => {
  let shared = 0;
  for (const item of a) if (b.has(item)) shared += 1;
  return shared / (a.size + b.size - shared);
};
const sentences = (text: string) => text.split(/(?<=[.?!])\s+/u).map((sentence) => sentence.trim()).filter(Boolean);
const isoDate = (value: unknown) => (value instanceof Date ? value.toISOString().slice(0, 10) : String(value));

describe('German pair articles: the set', () => {
  it('has exactly one article for each of the 78 pairs in ALL_PAIRS', () => {
    expect(ALL_PAIRS).toHaveLength(78);
    expect(files.map((file) => file.replace(/\.mdx$/u, ''))).toEqual(expectedSlugs);
  });
});

describe.each(articles)('German pair article $slug', (article) => {
  const { data, signs, slug } = article;
  const [a, b] = signs ?? [];

  it('has the pairsLocalized frontmatter, in German, held', () => {
    expect(Object.keys(data).sort()).toEqual(['description', 'draft', 'locale', 'published', 'signs', 'title', 'updated']);
    expect(Array.isArray(signs) && signs.length === 2).toBe(true);
    expect(SIGN_SLUGS).toContain(a);
    expect(SIGN_SLUGS).toContain(b);
    expect(SIGN_SLUGS.indexOf(a)).toBeLessThanOrEqual(SIGN_SLUGS.indexOf(b));
    expect(pairSlug(a, b)).toBe(slug);
    expect(data.locale).toBe('de');
    expect(data.draft).toBe(true);
    expect(typeof data.title).toBe('string');
    expect((data.title as string).length).toBeLessThanOrEqual(60);
    expect(typeof data.description).toBe('string');
    expect((data.description as string).length).toBeLessThanOrEqual(155);
    expect((data.description as string).length).toBeGreaterThanOrEqual(90);
    expect(isoDate(data.published)).toMatch(/^\d{4}-\d{2}-\d{2}$/u);
    expect(isoDate(data.updated)).toMatch(/^\d{4}-\d{2}-\d{2}$/u);
    expect(isoDate(data.updated) >= isoDate(data.published)).toBe(true);
  });

  it('names both signs in the title, with "Sternzeichen" first', () => {
    const title = data.title as string;
    expect(title.startsWith('Sternzeichen ')).toBe(true);
    for (const sign of new Set(signs)) expect(title).toContain(NAME[sign]);
    expect(title).toMatch(/: Kompatibilität$/u);
  });

  it('says "Sternzeichen" before Krebs, Jungfrau and Waage in the title, the description and the first mention', () => {
    for (const sign of new Set(signs)) {
      if (!AMBIGUOUS.has(sign)) continue;
      const name = NAME[sign];
      expect(data.title as string).toContain(`Sternzeichen ${name}`);
      expect(data.description as string).toContain(`Sternzeichen ${name}`);
      const first = new RegExp(`(?<![\\p{L}])${name}\\p{L}*(?![\\p{L}])`, 'u').exec(article.text);
      expect(first, `${slug}: ${name} never appears in the article`).not.toBeNull();
      expect(article.text.slice(0, first!.index).endsWith('Sternzeichen '), `${slug}: first mention of ${name} lacks "Sternzeichen"`).toBe(true);
      expect(article.links.some((link) => link.text === `Sternzeichen ${name}`), `${slug}: the link to the ${name} guide says "Sternzeichen ${name}"`).toBe(true);
    }
  });

  it('has an introduction and the four sections, each in more than one paragraph', () => {
    const lines = article.body.split('\n');
    expect(lines.filter((line) => /^#/u.test(line)).map((line) => line.replace(/^## /u, ''))).toEqual(HEADINGS);
    const sections = article.body.split(/^## .*$/mu).map((part) => part.split(/\n{2,}/u).filter((block) => block.trim()));
    expect(sections).toHaveLength(5);
    expect(sections[0].length).toBeGreaterThanOrEqual(1);
    for (const section of sections.slice(1)) expect(section.length).toBeGreaterThanOrEqual(2);
    const count = article.text.split(/\s+/u).length;
    expect(count, `${slug} has ${count} words`).toBeGreaterThanOrEqual(560);
    expect(count, `${slug} has ${count} words`).toBeLessThanOrEqual(900);
  });

  it('links each sign once, to its German guide, and carries no markup that MDX would execute', () => {
    const expected = [...new Set(signs)].map((sign) => `/de/${sign}/`).sort();
    expect(article.links.map((link) => link.href).sort()).toEqual(expected);
    for (const link of article.links) {
      const sign = link.href.slice(4, -1);
      expect(link.text.endsWith(NAME[sign]) || link.text.includes(`${NAME[sign].slice(0, 4)}`)).toBe(true);
    }
    expect(article.body).not.toMatch(/[<>{}]|^import |^export /mu);
  });

  it('passes the German copy rules: no dashes, no English, no banned words, clean spacing', () => {
    const texts = [data.title as string, data.description as string, ...article.paragraphs];
    for (const text of texts) expect(copyProblems('de', text), text).toEqual([]);
    const raw = `${data.title}\n${data.description}\n${article.body}`;
    expect(DASHES.test(raw)).toBe(false);
    expect(raw).not.toMatch(/[‒-―−]/u);
    expect(raw, 'a spaced hyphen stands in for a dash').not.toMatch(/\s-\s/u);
    expect(raw).not.toMatch(/!/u);
    expect(raw).not.toMatch(/\d\s°/u);
  });

  it('uses German quotation marks and no anglicisms', () => {
    expect(article.body).not.toMatch(/["”«»]/u);
    for (const paragraph of article.paragraphs) {
      expect((paragraph.match(/„/gu) ?? []).length, paragraph).toBe((paragraph.match(/“/gu) ?? []).length);
    }
    const anglicism = /(?<![\p{L}])(?:date|dates|dating|match|matches|vibes?|soulmate|power|couple|crush|ghosting|lifestyle|mindset|feeling|happy|cool|neptune|mercury|venus's|chart|charts)(?![\p{L}])/iu;
    expect(`${data.title} ${data.description} ${article.text}`.match(anglicism)?.[0] ?? null).toBeNull();
  });

  it('declines Löwe and Schütze as weak nouns and the plural signs as plurals', () => {
    const text = `${data.title} ${data.description} ${article.text}`;
    const errors = [
      /(?<![\p{L}])(?:im|vom|zum|beim|dem|den|des|einem|einen|eines|jedem|jeden|keinem|keinen|die|(?<!(?:der|dem|den)\s)eine)\s+(?:Löwe|Schütze|Aszendent|Deszendent)(?![\p{L}-])/u,
      /(?<![\p{L}])(?:Löwes|Schützes|Aszendents)(?![\p{L}])/u,
      /(?<![\p{L}])(?:im|vom|zum|beim)\s+(?:Zwilling\p{L}*|Fisch\p{L}*|Jungfrau|Waage)(?![\p{L}-])/u,
      /(?<![\p{L}])(?:in|von|mit|zu|bei|aus|nach|unter|zwischen)\s+den\s+(?:Zwillinge|Fische)(?![\p{L}-])/u,
      /(?:^|[.?:]\s+)(?:Die\s+)?(?:Zwillinge|Fische)\s+(?:ist|hat|wird|braucht|will|liebt|kann|mag|sucht|denkt|fühlt|spricht|redet|lebt)(?![\p{L}])/u,
    ];
    for (const pattern of errors) expect(text.match(pattern)?.[0] ?? null).toBeNull();
  });

  it('speaks to the reader as du and to the two as ihr, never as Sie', () => {
    const text = article.text;
    expect(text).toMatch(/(?<![\p{L}])(?:du|dich|dir|dein\p{L}*)(?![\p{L}])/u);
    expect(text).toMatch(/(?<![\p{L}])(?:[Ii]hr|[Ee]uch|[Ee]uer\p{L}*)(?![\p{L}])/u);
    expect(text, 'formal address').not.toMatch(/(?<=[\p{Ll},;]\s)(?:Sie|Ihnen|Ihr|Ihre|Ihren|Ihrem|Ihrer|Ihres)(?![\p{L}])/u);
  });

  it('keeps out fate, promises and the words the copy deck asks the reviewer to watch', () => {
    const text = `${data.title} ${data.description} ${article.text}`;
    const watched = /(?<![\p{L}])(?:schicksal\p{L}*|vorherbestimm\p{L}*|seelenverwandt\p{L}*|zwillingsflamme\p{L}*|kosmisch\p{L}*|schwingung\p{L}*|manifestier\p{L}*|universum\p{L}*|krank\p{L}*|symptom\p{L}*|gewicht|körpergewicht|diät\p{L}*|kredit\p{L}*|zinsen|spekulier\p{L}*|gratis|exklusiv\p{L}*|zwangsläufig|für immer|ein leben lang|auf jeden fall|mit sicherheit|nur heute|jetzt zugreifen|geld|gehalt|sex(?:u\p{L}*|y)?|erot\p{L}*)(?![\p{L}])/iu;
    expect(text.match(watched)?.[0] ?? null).toBeNull();
  });

  it('keeps each everyday sign name away from its everyday meaning', () => {
    const text = `${data.title} ${data.description} ${article.text}`;
    const hit = (pattern: RegExp) => text.match(pattern)?.[0] ?? null;
    if (signs.includes('cancer')) expect(hit(/(?<![\p{L}])(?:gesund\p{L}*|arzt|ärzt\p{L}*|tumor\p{L}*|vorsorge\p{L}*|klinik\p{L}*|patient\p{L}*|medizin\p{L}*|heil\p{L}*)(?![\p{L}])/iu), 'Krebs beside health words').toBeNull();
    if (signs.includes('virgo')) expect(hit(/(?<![\p{L}])(?:unberührt\p{L}*|unschuld\p{L}*|jungfräulich\p{L}*|keusch\p{L}*|nackt\p{L}*|bett|kind\p{L}*|minderjährig\p{L}*|jugendlich\p{L}*|teenager\p{L}*|schüler\p{L}*|tochter|sohn|lust\p{L}*|körper\p{L}*)(?![\p{L}])/iu), 'Jungfrau beside the body or a minor').toBeNull();
    if (signs.includes('libra')) expect(hit(/(?<![\p{L}])(?:\p{L}*gewicht|diät\p{L}*|abnehm\p{L}*|kilo\p{L}*|schlank\p{L}*|waagschale\p{L}*)(?![\p{L}])|die waage halten|hält sich die waage|halten sich die waage/iu), 'Waage beside body weight or a pun on it').toBeNull();
    if (signs.includes('sagittarius')) expect(hit(/(?<![\p{L}])(?:pfeil\p{L}*|bogen|bögen|schieß\p{L}*|schuss|schüsse|waffe\p{L}*|zielscheibe|jäger\p{L}*|treffsicher\p{L}*|abschuss|geschoss\p{L}*)(?![\p{L}])/iu), 'Schütze beside weapons').toBeNull();
  });
});

describe('German pair articles: each written for its pair', () => {
  it('shares no sentence between two articles, sign names set aside', () => {
    const seen = new Map<string, string>();
    const repeats: string[] = [];
    for (const article of articles) {
      for (const sentence of sentences(article.text)) {
        const key = words(sentence).join(' ');
        if (key.split(' ').length < 6) continue;
        const other = seen.get(key);
        if (other && other !== article.slug) repeats.push(`${other} / ${article.slug}: ${sentence}`);
        else seen.set(key, article.slug);
      }
    }
    expect(repeats).toEqual([]);
  });

  it('shares no run of eight words among more than two articles', () => {
    const owners = new Map<string, Set<string>>();
    for (const article of articles) {
      for (const shingle of shingles(article.text, 8)) {
        const set = owners.get(shingle) ?? new Set<string>();
        set.add(article.slug);
        owners.set(shingle, set);
      }
    }
    const common = [...owners].filter(([, set]) => set.size > 2).map(([shingle, set]) => `${shingle} (${[...set].join(', ')})`);
    expect(common).toEqual([]);
  });

  it('keeps every two articles far apart in wording', () => {
    const sets = articles.map((article) => ({ slug: article.slug, set: shingles(article.text, 3) }));
    let max = 0;
    let closest = '';
    for (let i = 0; i < sets.length; i += 1) {
      for (let j = i + 1; j < sets.length; j += 1) {
        const value = jaccard(sets[i].set, sets[j].set);
        if (value > max) [max, closest] = [value, `${sets[i].slug} / ${sets[j].slug}`];
      }
    }
    expect(max, `closest pair of articles: ${closest}`).toBeLessThan(0.06);
  });

  it('opens each article and writes each description its own way', () => {
    const openings = new Map<string, string[]>();
    for (const article of articles) {
      const key = words(sentences(article.text)[0]).slice(0, 3).join(' ');
      openings.set(key, [...(openings.get(key) ?? []), article.slug]);
    }
    expect([...openings].filter(([, slugs]) => slugs.length > 2)).toEqual([]);

    const descriptions = articles.map((article) => ({ slug: article.slug, set: shingles(article.data.description as string, 3) }));
    expect(new Set(articles.map((article) => article.data.description)).size).toBe(articles.length);
    for (let i = 0; i < descriptions.length; i += 1) {
      for (let j = i + 1; j < descriptions.length; j += 1) {
        expect(jaccard(descriptions[i].set, descriptions[j].set), `${descriptions[i].slug} / ${descriptions[j].slug}`).toBeLessThan(0.25);
      }
    }
  });

  it('keeps a rich vocabulary inside each article', () => {
    for (const article of articles) {
      const list = words(article.text).filter((word) => word.length > 3);
      // Moving-average type-token ratio over 100-word windows: templated or padded copy falls well below.
      let total = 0;
      let windows = 0;
      for (let index = 0; index + 100 <= list.length; index += 25) {
        total += new Set(list.slice(index, index + 100)).size / 100;
        windows += 1;
      }
      expect(total / windows, article.slug).toBeGreaterThan(0.7);
    }
  });
});
