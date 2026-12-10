/**
 * The compatibility page read for friends, family or colleagues, and for any
 * pair where either birth date is under 18 (AGENTS.md: nothing for anyone
 * under 18 is framed as romance). What it renders is checked for romance and
 * attraction, and the partner corpus, the composite and the couple's share
 * surfaces stay out. The words themselves are tested in
 * src/lib/compat-not-partners.test.ts.
 */
import { readFileSync } from 'node:fs';
import { render } from 'preact-render-to-string';
import { describe, expect, it } from 'vitest';
import { summarizePair } from '../../lib/engine/synastry';
import { CATALOG_LOCALES } from '../../lib/i18n/core';
import { notPartnersQuestion } from '../../lib/compat-not-partners';
import * as notPartners from './NotPartnersRead';
import { InteractionRead, MINOR_READING_NOTE } from './NotPartnersRead';
import RelationshipWheel, { type WheelPerson } from './RelationshipWheel';
import { MERCURY_ELEMENT_PAIRS, NO_CONTACT, synastryCorpusLine } from './synastryLines';

const ROMANCE = /\b(?:attract\w*|romanc\w*|romantic\w*|desire\w*|chemistry|lover\w*|loving|in love|sexual\w*|intima\w*|couples?|passion\w*|seduc\w*|flirt\w*|jealous\w*|marri\w*|spouse\w*|date night)\b/iu;
const DASHES = /[–—]/u;
const RELATIONSHIPS = ['friends', 'family', 'colleagues'] as const;
const ASPECTS = ['conjunction', 'sextile', 'square', 'trine', 'opposition'];
const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');

describe('the words the page adds around them', () => {
  it('keeps the communication lines it still shows free of romance', () => {
    for (const line of [...Object.values(MERCURY_ELEMENT_PAIRS), NO_CONTACT]) expect(line).not.toMatch(ROMANCE);
    for (const [a, b] of [['Mercury', 'Mercury'], ['Moon', 'Mercury'], ['Mercury', 'Mars']]) {
      for (const type of ASPECTS) expect(synastryCorpusLine(a, b, type as never), `${a} ${type} ${b}`).not.toMatch(ROMANCE);
    }
  });

  it('says why in every language when either person is under 18, with no dashes', () => {
    expect(Object.keys(MINOR_READING_NOTE).sort()).toEqual([...CATALOG_LOCALES].sort());
    expect(MINOR_READING_NOTE.en).toBe('When either person is under 18, we read how you communicate and interact, never romance.');
    for (const note of Object.values(MINOR_READING_NOTE)) {
      expect(note).toMatch(/18/u);
      expect(note).not.toMatch(DASHES);
    }
  });

});

/** Venus on one side and Mars on the other within a degree: the corpus's classic attraction line for partners. */
const sam: WheelPerson = {
  label: 'Sam',
  bodies: [
    { body: 'Sun', lon: 15 }, { body: 'Moon', lon: 200 }, { body: 'Mercury', lon: 20 },
    { body: 'Venus', lon: 100 }, { body: 'Mars', lon: 250 },
  ],
  asc: null, mc: null, cusps: null, timeKnown: true,
};
const ana: WheelPerson = {
  label: 'Ana',
  bodies: [
    { body: 'Sun', lon: 160 }, { body: 'Moon', lon: 320 }, { body: 'Mercury', lon: 140 },
    { body: 'Venus', lon: 40 }, { body: 'Mars', lon: 100.4 },
  ],
  asc: null, mc: null, cusps: null, timeKnown: true,
};
const summary = summarizePair(sam.bodies, ana.bodies, 8);
const wheel = (props: Partial<Parameters<typeof RelationshipWheel>[0]> = {}) =>
  render(<RelationshipWheel locale="en" a={sam} b={ana} summary={summary} {...props} />);

describe('the comparison on /compatibility/, read for partners or for anyone else', () => {
  it('reads partners as a couple, with the composite', () => {
    const html = wheel();
    expect(html).toContain('The classic attraction aspect at full strength.');
    expect(html).toContain('data-relationship-tab="composite"');
    expect(html).not.toContain('data-interaction-read');
  });

  it.each(RELATIONSHIPS)('reads %s without romance or the composite, with a question for the two', (relationship) => {
    const html = wheel({ relationship, notPartners });
    expect(html).not.toMatch(ROMANCE);
    expect(html).not.toContain('data-relationship-tab="composite"');
    expect(html).toContain(`data-interaction-read="${relationship}"`);
    expect(html).toContain(relationship === 'colleagues' ? 'How you two work together' : 'How you two get along');
    expect(html).toContain('A question to ask each other');
    expect(html).toContain(notPartnersQuestion(relationship, 'aries', 'virgo'));
    expect(html).toContain('Sam’s warmth sits right on top of Ana’s drive.');
    expect(html).not.toContain('data-minor-reading');
  });

  it('shows only receipts, never a couple’s line, while those words are still loading', () => {
    const html = wheel({ relationship: 'friends', notPartners: null });
    expect(html).not.toMatch(ROMANCE);
    expect(html).not.toContain('class="syn__aspect-read"');
    expect(html).not.toContain('data-relationship-tab="composite"');
  });

  it('opens with the note when either person is under 18, in each language', () => {
    expect(wheel({ relationship: 'friends', notPartners, minor: true })).toContain(MINOR_READING_NOTE.en);
    const spanish = render(<RelationshipWheel locale="es" a={sam} b={ana} summary={summary} relationship="friends" notPartners={notPartners} minor />);
    expect(spanish).toContain(MINOR_READING_NOTE.es);
    expect(spanish).not.toContain('data-relationship-tab="composite"');
  });

  it('renders the opening alone for the note and the English words', () => {
    const html = render(<InteractionRead locale="en" relationship="family" minor={false} a={sam} b={ana} />);
    expect(html).toContain('How you two get along');
    expect(html).not.toMatch(/\bfriends?\b/iu);
  });
});

describe('the compatibility page around that reading', () => {
  const calculator = read('../SynastryCalculator.tsx');
  const actions = read('../CompatibilityShareControl.tsx');

  it('loads the non-partner words only when they are needed, never on the first load', () => {
    expect(calculator).not.toMatch(/^import[^;]*NotPartnersRead/mu);
    expect(calculator).not.toMatch(/friendship-words/u);
    expect(calculator).toContain("const loadNotPartners = () => loadModule(() => import('./synastry/NotPartnersRead'));");
    expect(calculator).toContain("shownRelationship(relationship, minor) === 'partners' ? null : loadNotPartners(),");
    expect(calculator).toContain('void loadNotPartners().then((module) => {');
    expect(calculator.match(/\(\) => import\('\.\/synastry\/NotPartnersRead'\)/gu)).toHaveLength(1);
    expect(read('./RelationshipWheel.tsx')).not.toMatch(/^import (?!type)[^;]*(?:NotPartnersRead|friendship-words)/mu);
  });

  it('checks both birth dates for under 18 before anything is worked out, and sends nothing on for such a pair', () => {
    expect(calculator).toContain('const minor = pairHasMinor([sideA, sideB], charts);');
    expect(calculator).toContain('<option value="partners" disabled={result?.minor}>Partners</option>');
    expect(calculator).toContain("{result.source === 'plain' && sendBackMod && !result.minor && !friendly && (() => {");
    expect(calculator).toContain("{(result.source === 'invite' || result.source === 'invite-restored') && sendBackMod && !result.minor && (");
    expect(calculator).toMatch(/wheelMod && result\.source === 'plain' && !result\.minor && slotA\.source !== 'positions'/u);
    expect(calculator).toMatch(/&& result\.source === 'plain'\s+&& !result\.minor/u);
    expect(calculator.match(/notPartners=\{friendly\}/gu)).toHaveLength(2);
  });

  it('gives friends, family, colleagues and anyone under 18 no couple’s pair guide or share card', () => {
    expect(actions).toContain('{!notPartners && <CompatibilityPairingCta');
    expect(actions).toContain('{!notPartners && <CompatibilityShareControl');
  });

  it('adds no checkout, price or market words', () => {
    expect(read('./NotPartnersRead.tsx')).not.toMatch(/checkout|stripe|\$\d|\bprice\b|\bbuy\b|\btoken|crypto|market/iu);
    for (const source of [calculator, actions, read('./RelationshipWheel.tsx')]) {
      expect(source).not.toMatch(/checkout|stripe|\bprice\b|cryptocurrenc/iu);
    }
  });
});
