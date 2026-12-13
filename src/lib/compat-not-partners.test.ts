/**
 * The words the compatibility page gives two people who are not a couple
 * (src/lib/compat-not-partners.ts): the question is held to
 * get_compatibility's, and every line it can show is checked for romance
 * and attraction (AGENTS.md: nothing for anyone under 18 is framed as
 * romance). The page's own use of them is tested beside the island,
 * src/islands/synastry/NotPartnersRead.test.tsx.
 */
import { describe, expect, it } from 'vitest';
import { friendQuestion } from '../ai-tools/answer-delight';
import { SIGNS } from './signs';
import { interactionLines, notPartnersContactLine, notPartnersQuestion, settledSun } from './compat-not-partners';

const ROMANCE = /\b(?:attract\w*|romanc\w*|romantic\w*|desire\w*|chemistry|lover\w*|loving|in love|sexual\w*|intima\w*|couples?|passion\w*|seduc\w*|flirt\w*|jealous\w*|marri\w*|spouse\w*|date night)\b/iu;
const DASHES = /[\u2013\u2014]/u;
const RELATIONSHIPS = ['friends', 'family', 'colleagues'] as const;
const BODIES = ['Sun', 'Moon', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto', 'ASC', 'MC', 'North Node', 'Chiron'];
const ASPECTS = ['conjunction', 'sextile', 'square', 'trine', 'opposition'];

describe('the words for two people who are not a couple', () => {
  it('asks the same question get_compatibility asks, for every pair of Sun signs and an unsettled one', () => {
    const suns = [...SIGNS.map((sign) => sign.slug), null];
    for (const relationship of RELATIONSHIPS) {
      for (const a of suns) {
        for (const b of suns) {
          const data = { a: { sun: a }, b: { sun: b }, relationship } as unknown as Parameters<typeof friendQuestion>[0];
          const question = notPartnersQuestion(relationship, a, b);
          expect(question, `${relationship} ${a} ${b}`).toBe(friendQuestion(data));
          expect(question).not.toMatch(ROMANCE);
          expect(question).not.toMatch(DASHES);
        }
      }
    }
    expect(notPartnersQuestion('colleagues', 'gemini', 'libra')).toBe('Which meeting could have been a two-line message?');
    expect(notPartnersQuestion('friends', null, 'libra')).toBe('What first made you friends?');
    expect(notPartnersQuestion('family', null, 'libra')).toBe('What does the other do well that you have never told them?');
  });

  it('reads how the two Suns get along with no romance, for all 144 pairs and all three relationships', () => {
    for (const relationship of RELATIONSHIPS) {
      for (const a of SIGNS) {
        for (const b of SIGNS) {
          const lines = interactionLines(relationship, a.slug, b.slug)!;
          expect(lines).toHaveLength(3);
          for (const line of lines) {
            expect(line, `${relationship} ${a.slug} ${b.slug}`).not.toMatch(ROMANCE);
            expect(line).not.toMatch(DASHES);
            expect(line).not.toMatch(/\bpartnership\b/iu);
          }
          // Family and colleagues are never called friends.
          if (relationship !== 'friends') for (const line of lines) expect(line).not.toMatch(/\bfriend/iu);
        }
      }
    }
    expect(interactionLines('friends', null, 'leo')).toBeNull();
  });

  it('gives every contact between two charts in plain words: warmth for Venus, rapport for an opposition', () => {
    for (const a of BODIES) {
      for (const b of BODIES) {
        for (const type of ASPECTS) {
          const line = notPartnersContactLine('Sam', a, 'Ana', b, type);
          expect(line, `${a} ${type} ${b}`).not.toMatch(ROMANCE);
          expect(line).not.toMatch(DASHES);
        }
      }
    }
    expect(notPartnersContactLine('Sam', 'Venus', 'Ana', 'Mars', 'opposition'))
      .toBe('Sam’s warmth pulls against Ana’s drive. A strong pull that swings between rapport and tension.');
  });

  it('takes a Sun sign only from a chart that settles it', () => {
    expect(settledSun({ label: 'A', bodies: [{ body: 'Sun', lon: 15 }], timeKnown: false })).toBe('aries');
    // Noon on a cusp day without a birth time: the day's motion crosses into Taurus.
    expect(settledSun({ label: 'A', bodies: [{ body: 'Sun', lon: 29.8 }], timeKnown: false })).toBeNull();
    expect(settledSun({ label: 'A', bodies: [{ body: 'Sun', lon: 29.8 }], timeKnown: true })).toBe('aries');
  });
});
