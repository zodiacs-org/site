import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { copyProblems } from '../lib/locale-expansion/copy-rules';
import { isPathEnabled } from '../lib/locale-expansion/policy.mjs';
import { SIGNS } from '../lib/signs';
import { DE_GUIDES, DE_GUIDES_DRAFT, germanGuideFor } from './de-guides';

/**
 * The German sign guides (de-guides.ts) and the German rising-sign profiles
 * (src/content/learn-i18n/de/rising/held/), held under ZOD-539. Rules come
 * from docs/i18n/staging/de/COPY-DECK.md and glossary.json. The profiles sit
 * one folder below the one the `learnLocalized` loader reads, so they are in
 * no Astro collection while they are held, and this file checks their
 * frontmatter against that collection's limits in src/content.config.ts.
 */

const SRC = fileURLToPath(new URL('..', import.meta.url));
/** The folder the `learnLocalized` loader would read German profiles from. It stays empty of profiles. */
const LIVE_RISING_DIR = join(SRC, 'content/learn-i18n/de/rising');
/** Where the twelve held profiles are kept until release. */
const RISING_DIR = join(LIVE_RISING_DIR, 'held');

const EXPECTED = [
  { slug: 'aries', name: 'Widder', inSign: 'im Widder', dates: '21. März bis 19. April', kind: 'kardinales Feuerzeichen', rulers: ['Mars'], ruledBy: 'Ein von Mars geführtes Horoskop' },
  { slug: 'taurus', name: 'Stier', inSign: 'im Stier', dates: '20. April bis 20. Mai', kind: 'fixes Erdzeichen', rulers: ['Venus'], ruledBy: 'Ein von Venus geführtes Horoskop' },
  { slug: 'gemini', name: 'Zwillinge', inSign: 'in den Zwillingen', dates: '21. Mai bis 20. Juni', kind: 'veränderliches Luftzeichen', rulers: ['Merkur'], ruledBy: 'Ein von Merkur geführtes Horoskop' },
  { slug: 'cancer', name: 'Krebs', inSign: 'im Krebs', dates: '21. Juni bis 22. Juli', kind: 'kardinales Wasserzeichen', rulers: ['Mond'], ruledBy: 'Ein vom Mond geführtes Horoskop' },
  { slug: 'leo', name: 'Löwe', inSign: 'im Löwen', dates: '23. Juli bis 22. August', kind: 'fixes Feuerzeichen', rulers: ['Sonne'], ruledBy: 'Ein von der Sonne geführtes Horoskop' },
  { slug: 'virgo', name: 'Jungfrau', inSign: 'in der Jungfrau', dates: '23. August bis 22. September', kind: 'veränderliches Erdzeichen', rulers: ['Merkur'], ruledBy: 'Ein von Merkur geführtes Horoskop' },
  { slug: 'libra', name: 'Waage', inSign: 'in der Waage', dates: '23. September bis 22. Oktober', kind: 'kardinales Luftzeichen', rulers: ['Venus'], ruledBy: 'Ein von Venus geführtes Horoskop' },
  { slug: 'scorpio', name: 'Skorpion', inSign: 'im Skorpion', dates: '23. Oktober bis 21. November', kind: 'fixes Wasserzeichen', rulers: ['Mars', 'Pluto'], ruledBy: 'Ein von Mars geführtes Horoskop' },
  { slug: 'sagittarius', name: 'Schütze', inSign: 'im Schützen', dates: '22. November bis 21. Dezember', kind: 'veränderliches Feuerzeichen', rulers: ['Jupiter'], ruledBy: 'Ein von Jupiter geführtes Horoskop' },
  { slug: 'capricorn', name: 'Steinbock', inSign: 'im Steinbock', dates: '22. Dezember bis 19. Januar', kind: 'kardinales Erdzeichen', rulers: ['Saturn'], ruledBy: 'Ein von Saturn geführtes Horoskop' },
  { slug: 'aquarius', name: 'Wassermann', inSign: 'im Wassermann', dates: '20. Januar bis 18. Februar', kind: 'fixes Luftzeichen', rulers: ['Saturn', 'Uranus'], ruledBy: 'Ein von Saturn geführtes Horoskop' },
  { slug: 'pisces', name: 'Fische', inSign: 'in den Fischen', dates: '19. Februar bis 20. März', kind: 'veränderliches Wasserzeichen', rulers: ['Jupiter', 'Neptun'], ruledBy: 'Ein von Jupiter geführtes Horoskop' },
] as const;

type Expected = (typeof EXPECTED)[number];

/** Krebs, Jungfrau and Waage are everyday words, so these three are always introduced as "Sternzeichen …". */
const EVERYDAY = ['Krebs', 'Jungfrau', 'Waage'] as const;
const isEveryday = (name: string) => (EVERYDAY as readonly string[]).includes(name);

// ── Reading the two sources ──

interface Guide {
  slug: string;
  /** Titles, headings, descriptions and questions: every sign name here follows the "Sternzeichen" rule. */
  labels: string[];
  /** Everything a reader sees, in reading order. */
  units: string[];
}

function guideDocument(slug: string): Guide {
  const guide = DE_GUIDES[slug];
  if (!guide) throw new Error(`Missing German guide ${slug}`);
  return {
    slug,
    labels: [guide.title, guide.description, ...guide.sections.map(({ heading }) => heading), ...guide.faq.map(({ q }) => q)],
    units: [
      guide.title,
      guide.description,
      ...guide.intro,
      ...guide.sections.flatMap((section) => [section.heading, ...section.body]),
      ...guide.faq.flatMap(({ q, a }) => [q, a]),
    ],
  };
}

interface RisingProfile {
  slug: string;
  front: Record<string, string>;
  faq: { q: string; a: string }[];
  headings: string[];
  /** Paragraphs with the Markdown taken out. */
  paragraphs: string[];
  links: { text: string; href: string }[];
  labels: string[];
  units: string[];
}

function risingProfile(slug: string): RisingProfile {
  const raw = readFileSync(join(RISING_DIR, `${slug}.mdx`), 'utf8');
  const match = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/u.exec(raw);
  if (!match) throw new Error(`${slug}.mdx has no frontmatter`);
  const [, frontText = '', bodyText = ''] = match;
  // The frontmatter is plain "key: value" lines and a list of quoted q and a pairs, with no escapes.
  expect(frontText, slug).not.toContain('\\');
  const unquote = (value: string) => value.replace(/^"(.*)"$/u, '$1');
  const front: Record<string, string> = {};
  for (const line of frontText.split('\n')) {
    const scalar = /^([a-z]+): (.+)$/u.exec(line);
    if (scalar?.[1] && scalar[2]) front[scalar[1]] = unquote(scalar[2]);
  }
  const faq = [...frontText.matchAll(/^ {2}- q: "(.*)"\n {4}a: "(.*)"$/gmu)].map(([, q = '', a = '']) => ({ q, a }));

  const links: RisingProfile['links'] = [];
  const headings: string[] = [];
  const paragraphs: string[] = [];
  for (const block of bodyText.split(/\n{2,}/u).map((part) => part.replace(/\s+/gu, ' ').trim()).filter(Boolean)) {
    const plain = block
      .replace(/\[([^\]]+)\]\(([^)]+)\)/gu, (_, text: string, href: string) => {
        links.push({ text, href });
        return text;
      })
      .replace(/\*([^*]+)\*/gu, '$1');
    if (plain.startsWith('## ')) headings.push(plain.slice(3));
    else paragraphs.push(plain);
  }
  const title = front.title ?? '';
  const description = front.description ?? '';
  return {
    slug,
    front,
    faq,
    headings,
    paragraphs,
    links,
    labels: [title, description, ...headings, ...faq.map(({ q }) => q), ...links.map(({ text }) => text)],
    units: [title, description, ...faq.flatMap(({ q, a }) => [q, a]), ...headings, ...paragraphs],
  };
}

const GUIDES = EXPECTED.map(({ slug }) => guideDocument(slug));
const PROFILES = EXPECTED.map(({ slug }) => risingProfile(slug));
const DOCUMENTS: { label: string; labels: string[]; units: string[] }[] = [
  ...GUIDES.map((guide) => ({ label: `guide ${guide.slug}`, labels: guide.labels, units: guide.units })),
  ...PROFILES.map((profile) => ({ label: `rising ${profile.slug}`, labels: profile.labels, units: profile.units })),
];

/** German sentences. A full stop after a day number ("21. März") does not end one. */
const sentences = (text: string) => text.split(/(?<=(?<!\d)[.?])\s+(?=[\p{Lu}„(])/u).map((part) => part.trim()).filter(Boolean);
const words = (text: string) => text.split(/\s+/u).filter(Boolean).length;
const WORD = (pattern: string, flags = 'iu') => new RegExp(`(?<![\\p{L}\\p{N}])(?:${pattern})(?![\\p{L}\\p{N}])`, flags);
const hits = (text: string, pattern: RegExp) => [...text.matchAll(new RegExp(pattern.source, pattern.flags.includes('g') ? pattern.flags : `${pattern.flags}g`))].map(([hit]) => hit);

// ── Rules ──

const DASH = /[‐-―−]|\s-\s/u;
/** "Sie" is never the address (the deck's "du"), and these texts never need it as "they" either. */
const FORMAL_ADDRESS = WORD('Sie|Ihnen|Ihr|Ihre|Ihren|Ihrem|Ihrer|Ihres', 'u');
const GENDER_MARK = /\p{L}[*:_]in(?:nen)?(?![\p{L}])|\p{Ll}In(?:nen)?(?![\p{L}])/u;
const SMUG_TELLS = /richtig berechnet|zeigt, wie es rechnet|keine Floskeln|kein Bauchgefühl|keine leeren Worte/iu;

/** Löwe, Schütze and Aszendent are weak nouns: every case but the nominative ends in -n or -en. */
const WEAK_NOUN_SLIP = WORD(
  '(?:im|in den|den|dem|des|zum|vom|beim|einen|einem|eines|diesen|diesem|dieses|keinen|keinem|deinen|deinem|deines|meinen|meinem|jeden|jedem|anderen) (?:Löwe|Schütze|Aszendent)'
  + '|(?:mit|von|bei|zu|für|ohne|durch|über|gegen|nach) (?:Löwe|Schütze|Aszendent)',
  'u',
);
/** The wrong gender or number after a preposition. */
const WRONG_ARTICLE = WORD(
  'im (?:Jungfrau|Waage|Zwillinge|Zwillingen|Fische|Fischen)'
  + '|in der (?:Widder|Stier|Krebs|Löwen?|Skorpion|Schützen?|Steinbock|Wassermann|Zwillingen?|Fischen?)'
  + '|in den (?:Zwillinge|Fische|Jungfrau|Waage)'
  + '|(?:der|des) (?:Jungfrau|Waage)s'
  + '|des (?:Löwe|Schütze|Widder|Stier|Krebs|Skorpion|Steinbock|Wassermann)',
  'u',
);
/** Planets take no article in astrological prose; only "die Sonne" and "der Mond" do. */
const PLANET_WITH_ARTICLE = WORD('(?:[Dd]er|[Dd]ie|[Dd]as|[Dd]en|[Dd]em) (?:Merkur|Venus|Mars|Jupiter|Saturn|Uranus|Neptun|Pluto)', 'u');

// What the site never gives advice on. copyProblems('de', …) already bans the
// deck's list (investing, betting, guarantees, market and token words,
// diagnoses and cures); these lists widen it for long-form prose.
const HEALTH = WORD(
  'gesund\\p{L}*|\\p{L}*krank\\p{L}*|symptom\\p{L}*|arzt|ärzt\\p{L}*|medizin\\p{L}*|medikament\\p{L}*|\\p{L}*schmerz\\p{L}*|depress\\p{L}*|burnout'
  + '|stress\\p{L}*|körper|körpers|körperlich\\p{L}*|immunsystem\\p{L}*|verdauung\\p{L}*|ernährung\\p{L}*|diät\\p{L}*|\\p{L}*störung\\p{L}*|nervenzusammenbruch',
);
const MONEY = WORD(
  'geld\\p{L}*|bargeld|finanz\\p{L}*|budget\\p{L}*|vermögen\\p{L}*|reichtum\\p{L}*|wohlstand\\p{L}*|wohlhabend\\p{L}*|luxus\\p{L}*|einkommen\\p{L}*'
  + '|gehalt|gehalts\\p{L}*|gehälter|konto\\p{L}*|kredit\\p{L}*|schulden\\p{L}*|spar(?:en|sam\\p{L}*|plan\\p{L}*|buch\\p{L}*|konto\\p{L}*)|ersparnis\\p{L}*|\\p{L}*zinsen'
  + '|kaufen|kauft|gekauft|einkauf\\p{L}*|verkauf\\p{L}*|bezahl\\p{L}*|teuer|teure\\p{L}*|billig\\p{L}*|euro|dollar|profit\\p{L}*',
);
/** Nouns only, so "gewinnen" (to win a first meeting) and "preisgeben" stay available. */
const MONEY_NOUNS = WORD('Gewinne?s?|Preise?s?|Preisen|Kurse?s?|Handels?|Händler\\p{L}*|Besitz\\p{L}*|Kauf|Käufe\\p{L}*|Kunden?|Lohn|Löhne', 'u');
const CERTAINTY = WORD(
  'mit sicherheit|todsicher\\p{L}*|unfehlbar\\p{L}*|hundertprozentig\\p{L}*|100 ?%|vorhersag\\p{L}*|vorausgesagt|prophezei\\p{L}*|wahrsag\\p{L}*|glückszahl\\p{L}*|glückstag\\p{L}*|gewinnzahl\\p{L}*',
);
const MARKET = WORD('coins?|nfts?|wallet\\p{L}*|trading|trader\\p{L}*|registry|astrofolio|sammlerstück\\p{L}*|wertanlage\\p{L}*|wertpapier\\p{L}*|spekul\\p{L}*');
const FATE = WORD(
  'schicksal\\p{L}*|universum\\p{L}*|schwingung\\p{L}*|manifest\\p{L}*|karm\\p{L}*|kosmisch\\p{L}*|\\p{L}*energie\\p{L}*|energetisch\\p{L}*|aura|chakr\\p{L}*'
  + '|seelenverwandt\\p{L}*|vorherbestimm\\p{L}*|bestimmung|magisch\\p{L}*|spirituell\\p{L}*|sternenstaub|göttlich\\p{L}*',
);
/** English that tends to survive in German copy, beyond the deck's own leftover list. */
const ENGLISH = WORD(
  'team\\p{L}*|jobs?|feedback|meeting\\p{L}*|party\\p{L}*|partys|small ?talk|cool\\p{L}*|okay|ok|deadline\\p{L}*|boss\\p{L}*|events?|highlight\\p{L}*|mindset|vibes?|flow|skills?'
  + '|workflow|challenge\\p{L}*|commitment|dates?|dating|trend\\p{L}*|show\\p{L}*|ascendant|sun sign|moon sign|birth chart|house|houses|moon|sun|love|work|career'
  + '|relationship\\p{L}*|compatib\\p{L}*|aries|taurus|gemini|cancer|leo|virgo|libra|scorpio|sagittarius|capricorn|aquarius|pisces|mercury|neptune|whole sign',
);

// A sign name never shares a sentence with the everyday meaning of the word.
const SENSITIVE: { sign: string; label: string; pattern: RegExp }[] = [
  {
    sign: 'Krebs',
    label: 'health vocabulary',
    pattern: WORD(
      '\\p{L}*wachs\\p{L}*|\\p{L}*wuchs\\p{L}*|wucher\\p{L}*|\\p{L}*geschw[uü]r\\p{L}*|tumor\\p{L}*|\\p{L}*krank\\p{L}*|\\p{L}*kränk\\p{L}*|gesund\\p{L}*|heil\\p{L}*'
      + '|(?:er)?leide[nt]|\\p{L}*schmerz\\p{L}*|kampf|kämpf\\p{L}*|besieg\\p{L}*|\\p{L}*vorsorge\\p{L}*|früherkennung|risik\\p{L}*|bösartig\\p{L}*|gutartig\\p{L}*'
      + '|streu\\p{L}*|befall\\p{L}*|befäll\\p{L}*|sterb\\p{L}*|stirbt|tod|tödlich\\p{L}*|überleb\\p{L}*|behandl\\p{L}*|patient\\p{L}*|arzt|ärzt\\p{L}*|klinik\\p{L}*'
      + '|zellen?|chemo\\p{L}*|bestrahl\\p{L}*|verletz\\p{L}*|gefährd\\p{L}*',
    ),
  },
  {
    sign: 'Jungfrau',
    label: 'sexuality or a minor',
    pattern: WORD(
      'sex\\p{L}*|erot\\p{L}*|(?:woll)?lust|lüste\\p{L}*|lustvoll\\p{L}*|begehr\\p{L}*|begier\\p{L}*|verführ\\p{L}*|intim\\p{L}*|nackt\\p{L}*|keusch\\p{L}*|unberührt\\p{L}*'
      + '|unschuld\\p{L}*|jungfräulich\\p{L}*|körperlich\\p{L}*|anziehung\\p{L}*|leidenschaft\\p{L}*|bett\\p{L}*|kind|kinder\\p{L}*|mädchen|minderjährig\\p{L}*|teenager\\p{L}*|jugendlich\\p{L}*',
    ),
  },
  {
    sign: 'Waage',
    label: 'body weight or wordplay',
    pattern: WORD(
      '\\p{L}*gewicht\\p{L}*|wiegen|wiegt|wog|gewogen|kilo\\p{L}*|pfund\\p{L}*|abnehm\\p{L}*|abgenommen|zunehm\\p{L}*|zugenommen|diät\\p{L}*|schlank\\p{L}*|dick\\p{L}*|dünn\\p{L}*'
      + '|figur|körper\\p{L}*|abwäg\\p{L}*|abwieg\\p{L}*|abgewogen|aufwieg\\p{L}*|ausgewogen\\p{L}*|waagschale\\p{L}*|die Waage halten',
    ),
  },
  {
    sign: 'Schütze',
    label: 'weapon imagery',
    pattern: WORD(
      'pfeil\\p{L}*|bogen\\p{L}*|\\p{L}*schieß\\p{L}*|\\p{L}*schoss\\p{L}*|\\p{L}*schuss\\p{L}*|\\p{L}*schüsse\\p{L}*|ziele?|zielen|zielt|zielte\\p{L}*|zielscheibe\\p{L}*|treffer\\p{L}*|trifft|getroffen'
      + '|waffe\\p{L}*|\\p{L}*gewehr\\p{L}*|jagd\\p{L}*|jäger\\p{L}*|jagen|jagt|\\p{L}*visier\\p{L}*|abdrück\\p{L}*|munition\\p{L}*|\\p{L}*köcher\\p{L}*|armbrust\\p{L}*',
    ),
  },
];

/** Every problem the copy deck would raise in one piece of reader text. */
function findings(text: string): string[] {
  const found = copyProblems('de', text);
  if (DASH.test(text)) found.push('dash or spaced hyphen');
  if (/[!"']/u.test(text)) found.push('exclamation mark or straight quote');
  if (/[”»«]/u.test(text) || hits(text, /„/u).length !== hits(text, /“/u).length) found.push('quotes are not „…“');
  for (const [label, pattern] of [
    ['formal address', FORMAL_ADDRESS],
    ['gender mark', GENDER_MARK],
    ['smug tell', SMUG_TELLS],
    ['weak noun', WEAK_NOUN_SLIP],
    ['article', WRONG_ARTICLE],
    ['planet with article', PLANET_WITH_ARTICLE],
    ['health', HEALTH],
    ['money', MONEY],
    ['money', MONEY_NOUNS],
    ['certainty or betting', CERTAINTY],
    ['token or market', MARKET],
    ['fate or woo', FATE],
    ['English', ENGLISH],
  ] as const) {
    for (const hit of hits(text, pattern)) found.push(`${label}: ${hit}`);
  }
  for (const sentence of sentences(text)) {
    for (const { sign, label, pattern } of SENSITIVE) {
      // "Schützen" is the same sign declined; the other three do not decline.
      if (!WORD(sign === 'Schütze' ? 'Schützen?' : sign, 'u').test(sentence)) continue;
      for (const hit of hits(sentence, pattern)) found.push(`${sign} beside ${label}: ${hit}`);
    }
  }
  return found;
}

/** True when the sign name at `index` is introduced by "Sternzeichen", alone or in a list ("den Sternzeichen Krebs, Steinbock und Waage"). */
function introducedAsSternzeichen(text: string, index: number) {
  return /Sternzeichens?(?: \p{Lu}\p{L}+,)*(?: \p{Lu}\p{L}+ (?:und|oder))? $/u.test(text.slice(0, index));
}
const everydayMentions = (text: string) =>
  [...text.matchAll(/(?<![\p{L}-])(Krebs|Jungfrau|Waage)(?![\p{L}])/gu)].map((match) => ({ name: match[1] ?? '', index: match.index }));

describe('German sign guides (held)', () => {
  it('provides the complete long-form structure for all twelve signs', () => {
    expect(Object.keys(DE_GUIDES)).toEqual(SIGNS.map(({ slug }) => slug));
    expect(EXPECTED.map(({ slug }) => slug)).toEqual(SIGNS.map(({ slug }) => slug));

    for (const sign of SIGNS) {
      const guide = germanGuideFor(sign);
      expect(guide.sign).toBe(sign.slug);
      expect(guide.intro).toHaveLength(2);
      expect(guide.sections).toHaveLength(9);
      expect(guide.sections.map(({ body }) => body.length)).toEqual([2, 2, 1, 3, 3, 3, 4, 3, 3]);
      expect(guide.sections.flatMap(({ body }) => body)).toHaveLength(24);
      expect(guide.sections.map(({ risingProfile }) => Boolean(risingProfile))).toEqual([false, false, false, false, false, false, true, false, false]);
      expect(guide.faq).toHaveLength(6);
      expect(guide.sections[6]?.heading.startsWith('Sonne, Mond und Aszendent ')).toBe(true);
      // The same limits the page metadata of every other language keeps.
      expect(guide.title.length, sign.slug).toBeLessThanOrEqual(60);
      expect(guide.description.length, sign.slug).toBeLessThanOrEqual(155);
      for (const text of guideDocument(sign.slug).units) expect(text.trim(), sign.slug).not.toBe('');
      // Full depth: every guide is a long read, not a stub.
      const prose = [...guide.intro, ...guide.sections.flatMap(({ body }) => body), ...guide.faq.map(({ a }) => a)].join(' ');
      expect(words(prose), sign.slug).toBeGreaterThan(1000);
      for (const section of guide.sections) for (const paragraph of section.body) expect(words(paragraph), `${sign.slug}: ${section.heading}`).toBeGreaterThanOrEqual(25);
    }
  });

  it('keeps names, dates, elements, modalities and rulers aligned with the German deck', () => {
    for (const expected of EXPECTED) {
      const guide = DE_GUIDES[expected.slug];
      const text = guideDocument(expected.slug).units.join('\n');
      expect(guide?.title).toBe(`Sternzeichen ${expected.name}: Datum, Eigenschaften und Bedeutung`);
      expect(guide?.description.startsWith(`Sternzeichen ${expected.name} (${expected.dates})`)).toBe(true);
      expect(guide?.sections[0]?.heading).toBe(`Sternzeichen ${expected.name}: Charakter und Eigenschaften`);
      expect(guide?.faq[0]?.a, expected.slug).toContain(`Meist vom ${expected.dates}.`);
      expect(guide?.faq[1]?.a, expected.slug).toContain(`Das Sternzeichen ${expected.name} ist ein ${expected.kind}.`);
      for (const ruler of expected.rulers) expect(guide?.faq[1]?.a, expected.slug).toContain(ruler);
      expect(guide?.sections[6]?.body[3], expected.slug).toContain(`vom ${expected.dates}`);
      // Dates are ranges with "bis", and the other eleven date ranges never leak in.
      for (const other of EXPECTED) if (other.slug !== expected.slug) expect(text, `${expected.slug} carries ${other.slug}'s dates`).not.toContain(other.dates);
    }
  });

  it('declines every sign after Sonne, Mond, Aszendent, Venus and Mars', () => {
    for (const expected of EXPECTED) {
      const [first = '', second = ''] = DE_GUIDES[expected.slug]?.sections[6]?.body ?? [];
      expect(first, expected.slug).toContain(`Die Sonne ${expected.inSign} `);
      expect(first, expected.slug).toContain(`Der Mond ${expected.inSign} `);
      expect(second, expected.slug).toContain(`Venus ${expected.inSign} `);
      expect(second, expected.slug).toContain(`Mars ${expected.inSign} `);
      // A rising-sign hub can quote this sentence on its own, as the Russian one does.
      expect(sentences(first).filter((sentence) => sentence.startsWith(`Der Aszendent ${expected.inSign} `)), expected.slug).toHaveLength(1);
    }
  });

  it('says "im Löwen" and "im Schützen": the weak nouns are declined', () => {
    const leo = guideDocument('leo').units.join('\n');
    const sagittarius = guideDocument('sagittarius').units.join('\n');
    for (const form of ['im Löwen', 'des Löwen', 'Der Löwe ']) expect(leo).toContain(form);
    for (const form of ['im Schützen', 'des Schützen', 'Der Schütze ']) expect(sagittarius).toContain(form);
    expect(findings('Die Sonne im Löwe steht im Domizil.')).toContain('weak noun: im Löwe');
    expect(findings('Venus im Schütze liebt großzügig.')).toContain('weak noun: im Schütze');
    expect(findings('Suche deinen Aszendent im Horoskop.')).toContain('weak noun: deinen Aszendent');
    expect(findings('Der Löwe begrüßt herzlich, und Mars im Löwen handelt stolz.')).toEqual([]);
  });

  it('uses the glossary vocabulary and the two closing thoughts', () => {
    for (const expected of EXPECTED) {
      const guide = DE_GUIDES[expected.slug];
      const text = guideDocument(expected.slug).units.join('\n');
      for (const term of ['Geburtshoroskop', 'Aszendent', 'Häuser', 'Aspekte', 'Zeichengrenze', 'Sonnenzeichen', 'Geburtszeit', 'Geburtsort']) {
        expect(text, `${expected.slug}: ${term}`).toContain(term);
      }
      expect(guide?.sections[4]?.body[2]?.startsWith('Das Sonnenzeichen ist nur der Anfang.')).toBe(true);
      expect(guide?.sections[8]?.body[2]?.endsWith('Das Zeichen liefert das Vokabular, das Geburtshoroskop bildet den Satz.')).toBe(true);
      // English labels for the same things never stand in.
      expect(text).not.toMatch(/Geburtschart|Radix-Chart|Rising|Sonnen-Sign/u);
    }
    expect(DE_GUIDES.taurus?.sections[6]?.body[0]).toContain('Erhöhung');
    expect(DE_GUIDES.leo?.sections[6]?.body[0]).toContain('Domizil');
  });

  it('gives every sign its own text', () => {
    const slots = (pick: (slug: string) => string | undefined) => EXPECTED.map(({ slug }) => pick(slug));
    const paragraphSlots: [number, number][] = [[0, 0], [0, 1], [1, 0], [1, 1], [2, 0], [3, 0], [3, 1], [3, 2], [4, 0], [4, 1], [5, 0], [5, 1], [6, 0], [6, 1], [6, 2], [7, 0], [7, 1], [7, 2], [8, 0], [8, 1]];
    for (const [section, paragraph] of paragraphSlots) {
      expect(new Set(slots((slug) => DE_GUIDES[slug]?.sections[section]?.body[paragraph])).size, `section ${section + 1}, paragraph ${paragraph + 1}`).toBe(12);
    }
    expect(new Set(slots((slug) => DE_GUIDES[slug]?.intro[0])).size).toBe(12);
    expect(new Set(slots((slug) => DE_GUIDES[slug]?.intro[1])).size).toBe(12);
    expect(new Set(slots((slug) => DE_GUIDES[slug]?.faq[5]?.a)).size).toBe(12);

    // Most of each guide is written for that sign alone; the shared sentences are the method notes.
    const bySlug = new Map(GUIDES.map((guide) => [guide.slug, new Set(guide.units.flatMap(sentences))]));
    for (const [slug, own] of bySlug) {
      const others = new Set([...bySlug].filter(([other]) => other !== slug).flatMap(([, set]) => [...set]));
      const unique = [...own].filter((sentence) => !others.has(sentence));
      expect(unique.length / own.size, slug).toBeGreaterThan(0.6);
    }
    // No sentence is said twice inside one guide.
    for (const guide of GUIDES) {
      const all = guide.units.slice(2).flatMap(sentences).filter((sentence) => words(sentence) > 6);
      const repeated = all.filter((sentence, index) => all.indexOf(sentence) !== index);
      // The compatibility line is quoted once more in its FAQ answer, by design.
      expect(repeated.filter((sentence) => !sentence.startsWith('Mit den Sternzeichen ')), guide.slug).toEqual([]);
    }
  });
});

describe('German rising-sign profiles (held)', () => {
  it('has exactly the twelve profiles, each a draft that fits the collection schema', () => {
    expect(readdirSync(RISING_DIR).sort()).toEqual(SIGNS.map(({ slug }) => `${slug}.mdx`).sort());
    for (const profile of PROFILES) {
      const { front, slug } = profile;
      expect(front.kind, slug).toBe('rising');
      expect(front.sign, slug).toBe(slug);
      expect(front.locale, slug).toBe('de');
      expect(front.draft, slug).toBe('true');
      expect(front.title?.length ?? 0, slug).toBeGreaterThan(20);
      expect(front.title?.length ?? 99, slug).toBeLessThanOrEqual(60);
      expect(front.description?.length ?? 0, slug).toBeGreaterThan(100);
      expect(front.description?.length ?? 999, slug).toBeLessThanOrEqual(155);
      expect(front.published, slug).toMatch(/^\d{4}-\d{2}-\d{2}$/u);
      expect(front.updated, slug).toMatch(/^\d{4}-\d{2}-\d{2}$/u);
      expect(Number.isNaN(Date.parse(front.published ?? '')), slug).toBe(false);
      expect(profile.faq, slug).toHaveLength(4);
      for (const { q, a } of profile.faq) {
        expect(q.endsWith('?'), `${slug}: ${q}`).toBe(true);
        expect(words(a), `${slug}: ${q}`).toBeGreaterThanOrEqual(30);
      }
      // No frontmatter key the schema does not know.
      expect(Object.keys(front).sort(), slug).toEqual(['description', 'draft', 'kind', 'locale', 'published', 'sign', 'title', 'updated']);
      expect(words(profile.paragraphs.join(' ')), slug).toBeGreaterThan(450);
    }
  });

  it('follows the structure of the released languages', () => {
    for (const expected of EXPECTED) {
      const profile = PROFILES.find(({ slug }) => slug === expected.slug);
      if (!profile) throw new Error(`Missing profile ${expected.slug}`);
      const named = isEveryday(expected.name) ? `Sternzeichen ${expected.name}` : expected.name;
      const body = profile.paragraphs.join('\n');

      expect(profile.front.title?.startsWith(isEveryday(expected.name) ? `Aszendent im Sternzeichen ${expected.name}: ` : `Aszendent ${expected.name}: `), expected.slug).toBe(true);
      expect(profile.headings, expected.slug).toEqual(['Das Auftreten', expected.ruledBy, 'Aszendent und Sonne']);
      expect(profile.faq[0]?.q, expected.slug).toBe(`Was bedeutet der Aszendent ${isEveryday(expected.name) ? `im Sternzeichen ${expected.name}` : expected.inSign}?`);
      expect(profile.faq[1]?.q.startsWith('Wer ist Horoskopherrscher, wenn der Aszendent '), expected.slug).toBe(true);

      // The rising-sign hub of every released language reads the manner line
      // from the first answer: its second sentence, after the colon.
      const [definition = '', manner = ''] = (profile.faq[0]?.a ?? '').split(/(?<=[.!?])\s+(?=\p{Lu})/u);
      expect(definition.startsWith('Der Aszendent ist das Zeichen, das im Augenblick deiner Geburt am östlichen Horizont aufstieg'), expected.slug).toBe(true);
      expect(manner, expected.slug).toContain(':');
      expect(words(manner.slice(manner.indexOf(':') + 1)), expected.slug).toBeGreaterThanOrEqual(6);
      expect(manner, expected.slug).toContain(isEveryday(expected.name) ? named : expected.name.replace(/e$/u, ''));

      for (const ruler of expected.rulers) {
        expect(profile.faq[1]?.a, `${expected.slug}: ${ruler}`).toContain(ruler);
        expect(body, `${expected.slug}: ${ruler}`).toContain(ruler);
      }
      for (const term of ['Horoskopherrscher', 'Ganzzeichen-Häusern', 'Placidus-Häusern', 'Himmelsmitte (MC)', 'Geburtszeit', 'Geburtsort', 'Sonnenzeichen', 'Rechner']) {
        expect(body, `${expected.slug}: ${term}`).toContain(term);
      }

      // Links: the sign guide, the birth chart and the method page, all inside /de/.
      expect(profile.links, expected.slug).toEqual([
        { text: isEveryday(expected.name) ? named : expected.inSign.split(' ').at(-1), href: `/de/${expected.slug}/` },
        { text: 'Geburtshoroskop', href: '/de/birth-chart/' },
        { text: 'so rechnen wir', href: '/de/methodology/' },
      ]);
    }
  });

  it('places the second, third, seventh and tenth whole-sign houses in the right signs', () => {
    const names = EXPECTED.map(({ name }) => name);
    const captured = (text: string, pattern: RegExp) => pattern.exec(text)?.[1] ?? '';
    for (const [index, expected] of EXPECTED.entries()) {
      const body = PROFILES[index]?.paragraphs.join('\n') ?? '';
      const house = (offset: number) => names[(index + offset) % 12] ?? '';
      const into = '(?:den|die|das)(?: Sternzeichen)? (\\p{L}+)';
      expect(captured(body, new RegExp(`das zweite Haus in ${into}`, 'u')).startsWith(house(1)), `${expected.slug}: second house`).toBe(true);
      expect(captured(body, new RegExp(`das dritte in ${into}`, 'u')).startsWith(house(2)), `${expected.slug}: third house`).toBe(true);
      expect(captured(body, new RegExp(`das siebte, das Haus der Partnerschaft, in ${into}`, 'u')).startsWith(house(6)), `${expected.slug}: seventh house`).toBe(true);
      expect(captured(body, /liegt das zehnte Haus[^.]*? (?:im|in den|in der)(?: Sternzeichen)? (\p{L}+)\./u).startsWith(house(9)), `${expected.slug}: tenth house`).toBe(true);
    }
  });

  it('gives every profile its own text', () => {
    const distinct = (values: (string | undefined)[]) => new Set(values).size;
    expect(distinct(PROFILES.map(({ front }) => front.title))).toBe(12);
    expect(distinct(PROFILES.map(({ front }) => front.description))).toBe(12);
    expect(distinct(PROFILES.map(({ paragraphs }) => paragraphs[0]))).toBe(12);
    expect(distinct(PROFILES.map(({ paragraphs }) => paragraphs.at(-1)))).toBe(12);
    expect(distinct(PROFILES.map(({ faq }) => sentences(faq[0]?.a ?? '')[1]))).toBe(12);
    expect(distinct(PROFILES.map(({ faq }) => faq[3]?.q))).toBeGreaterThanOrEqual(11);
    for (const index of [1, 2, 3, 4, 5, 6]) expect(distinct(PROFILES.map(({ paragraphs }) => paragraphs[index])), `paragraph ${index + 1}`).toBe(12);

    // The shared sentences are the method notes (what an ascendant is, how the
    // houses follow, Placidus and the Midheaven); everything about the sign is its own.
    const sets = PROFILES.map((profile) => ({ slug: profile.slug, own: new Set(profile.units.flatMap(sentences).filter((sentence) => words(sentence) > 6)) }));
    for (const a of sets) {
      expect(a.own.size, a.slug).toBeGreaterThan(40);
      for (const b of sets) {
        if (a.slug >= b.slug) continue;
        const shared = [...a.own].filter((sentence) => b.own.has(sentence)).length;
        expect(shared / Math.min(a.own.size, b.own.size), `${a.slug} and ${b.slug}`).toBeLessThan(0.2);
      }
    }
    for (const profile of PROFILES) {
      const all = profile.units.flatMap(sentences).filter((sentence) => words(sentence) > 6);
      expect(all.filter((sentence, index) => all.indexOf(sentence) !== index), profile.slug).toEqual([]);
    }
  });
});

describe('German copy deck, in both sets', () => {
  it('addresses the reader as "du" and never as "Sie"', () => {
    for (const { label, units } of DOCUMENTS) {
      const text = units.join('\n');
      expect(text, label).toMatch(/(?<![\p{L}])(?:du|dich|dir|dein|deine|deinem|deinen|deiner|deines)(?![\p{L}])/u);
      expect(hits(text, FORMAL_ADDRESS), label).toEqual([]);
      // "du" stays in lower case inside a sentence.
      expect(hits(text, /(?<=[\p{Ll},;] )(?:Du|Dich|Dir|Dein\p{L}*)(?![\p{L}])/u), label).toEqual([]);
    }
    expect(findings('Sie finden Ihren Aszendenten im Rechner.')).toEqual(expect.arrayContaining(['formal address: Sie', 'formal address: Ihren']));
  });

  it('has no dashes, no English, no banned topics and correct grammar in every line', () => {
    for (const { label, units } of DOCUMENTS) {
      for (const text of units) expect(findings(text), `${label}: ${text}`).toEqual([]);
    }
  });

  it('catches what it is meant to catch', () => {
    const caught = (text: string) => findings(text).join(' | ');
    expect(caught('Der Mond – das Gestirn der Gefühle.')).toContain('dash');
    expect(caught('Mut - und dann Geduld.')).toContain('dash or spaced hyphen');
    expect(caught('Das wird großartig!')).toContain('exclamation mark');
    expect(caught('Dein Rising Sign zeigt den ersten Eindruck.')).toContain('English leftover');
    expect(caught('Gutes Feedback im Team hilft dir.')).toContain('English: Feedback');
    expect(caught('Achte in diesem Jahr auf deine Gesundheit.')).toContain('health: Gesundheit');
    expect(caught('Das Geld im zweiten Haus mehrt sich.')).toContain('money: Geld');
    expect(caught('Der Tag ist gut für eine Wette.')).toContain('banned word');
    expect(caught('Das Glück ist dir garantiert.')).toContain('banned word');
    expect(caught('Astrofolio zeigt die Token am Markt.')).toContain('token or market: Astrofolio');
    expect(caught('Das Schicksal hat es so gewollt.')).toContain('fate or woo: Schicksal');
    expect(caught('Die Sonne im Jungfrau prüft genau.')).toContain('article: im Jungfrau');
    expect(caught('Der Mars im Widder handelt schnell.')).toContain('planet with article: Der Mars');
    expect(caught('Im Sternzeichen Krebs ist Wachstum ein leises Thema.')).toContain('Krebs beside health vocabulary');
    expect(caught('Im Sternzeichen Jungfrau zählt die Leidenschaft.')).toContain('Jungfrau beside sexuality');
    expect(caught('Im Sternzeichen Waage zählt das innere Gleichgewicht.')).toContain('Waage beside body weight');
    expect(caught('Der Schütze verfolgt sein Ziel mit Pfeil und Bogen.')).toContain('Schütze beside weapon imagery');
    expect(caught('Viele Leser:innen fragen danach.')).toContain('gender mark');
    expect(findings('Mit den Sternzeichen Krebs, Steinbock und Waage entsteht oft Nähe, und du merkst es an „kleinen“ Gesten.')).toEqual([]);
  });

  it('says "Sternzeichen Krebs", "Sternzeichen Jungfrau" and "Sternzeichen Waage" where the bare word could mislead', () => {
    for (const { label, labels, units } of DOCUMENTS) {
      // Titles, headings, descriptions, questions and link text: always.
      for (const text of labels) {
        for (const { name, index } of everydayMentions(text)) expect(introducedAsSternzeichen(text, index), `${label}: "${name}" in "${text}"`).toBe(true);
      }
      // Running text: the first mention on the page. A profile's frontmatter
      // (title, description, questions and answers) and its body are checked
      // apart, because the hub quotes the first answer on a page of its own.
      const reads = label.startsWith('rising') ? [units.slice(0, 10), units.slice(10)] : [units];
      for (const read of reads) {
        const text = read.join('\n');
        for (const name of EVERYDAY) {
          const first = everydayMentions(text).find((mention) => mention.name === name);
          if (first) expect(introducedAsSternzeichen(text, first.index), `${label}: first "${name}"`).toBe(true);
        }
      }
    }
    for (const name of EVERYDAY) {
      const expected = EXPECTED.find((entry) => entry.name === name);
      const guide = DE_GUIDES[expected?.slug ?? ''];
      // The guide's own headings never lead with the bare word.
      for (const section of guide?.sections ?? []) expect(section.heading, name).toContain(`Sternzeichen ${name}`);
      for (const { q } of guide?.faq ?? []) expect(q, name).toMatch(new RegExp(`Sternzeichens? ${name}`, 'u'));
      // The first answer of the rising profile is quoted on the hub: it names the sign in full too.
      expect(PROFILES.find(({ slug }) => slug === expected?.slug)?.faq[0]?.a, name).toContain(`Mit dem Sternzeichen ${name} an dieser Stelle`);
    }
    expect(introducedAsSternzeichen('den Sternzeichen Krebs, Steinbock und Waage', 'den Sternzeichen Krebs, Steinbock und '.length)).toBe(true);
    expect(introducedAsSternzeichen('Die Sonne in der Waage', 'Die Sonne in der '.length)).toBe(false);
  });
});

describe('German guides and profiles stay unpublished', () => {
  it('marks every piece as a draft', () => {
    expect(DE_GUIDES_DRAFT).toBe(true);
    for (const profile of PROFILES) expect(profile.front.draft, profile.slug).toBe('true');
  });

  it('builds no German rising-sign route', () => {
    for (const { slug } of SIGNS) expect(isPathEnabled('de', `/rising-sign/${slug}/`), slug).toBe(false);
    // The loader reads {locale}/rising/{sign}.mdx, one level deep, and accepts the released languages only:
    // a German file there would stop the build. The drafts sit one folder lower, where it does not look,
    // so no page, hub, feed or sitemap can read them.
    const config = readFileSync(join(SRC, 'content.config.ts'), 'utf8');
    expect(config).toContain("glob({ pattern: '*/rising/*.mdx', base: './src/content/learn-i18n' })");
    expect(readdirSync(LIVE_RISING_DIR)).toEqual(['held']);
    const page = readFileSync(join(SRC, 'locale-pages/de/rising-profile.astro'), 'utf8');
    expect(page).toContain("isPathEnabled('de', `/rising-sign/${entry.data.sign}/`)");
    expect(page).toContain('!e.data.draft');
    expect(page).toContain('if (entries.length === 0) return [];');
    for (const path of ['pages/de/rising-sign', 'pages/de/[sign]']) expect(existsSync(join(SRC, path)), path).toBe(false);
  });

  it('is imported by no page, component or script', () => {
    const importers: string[] = [];
    // An import of the module, or either of its exports by name. A comment that names the file is not one.
    const IMPORTS_GUIDES = /(?:from|import)\s*\(?\s*['"][^'"]*\/de-guides(?:\.ts)?['"]|DE_GUIDES|germanGuideFor/u;
    const walk = (dir: string) => {
      for (const name of readdirSync(dir)) {
        const path = join(dir, name);
        if (statSync(path).isDirectory()) walk(path);
        else if (/\.(?:astro|ts|tsx|mts|mjs|js|jsx)$/u.test(name) && !/de-guides(?:\.test)?\.ts$/u.test(path) && IMPORTS_GUIDES.test(readFileSync(path, 'utf8'))) importers.push(path.slice(SRC.length));
      }
    };
    walk(SRC);
    expect(importers).toEqual([]);
  });
});
