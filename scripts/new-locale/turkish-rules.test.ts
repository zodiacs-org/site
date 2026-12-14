import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  TURKISH_CONSUMER_RULES,
  TURKISH_COPY_BANNED,
  TURKISH_ENGLISH_LEFTOVER,
} from '../../src/lib/locale-expansion/turkish-rules.mjs';
import { BANNED, copyProblems } from '../../src/lib/locale-expansion/copy-rules';

interface GlossaryRule { rule?: string; source: string; flags: string; mustMatch: string[]; mustNotMatch: string[] }
const banned = JSON.parse(readFileSync('docs/i18n/staging/tr/glossary.json', 'utf8')).bannedTerms as {
  copyRules: GlossaryRule;
  englishLeftover: GlossaryRule;
  consumerBoundary: { rules: GlossaryRule[] };
};

const seven: Array<[string, RegExp, GlossaryRule]> = [
  ['copy rules: banned words', TURKISH_COPY_BANNED, banned.copyRules],
  ['copy rules: English leftovers', TURKISH_ENGLISH_LEFTOVER, banned.englishLeftover],
  ...TURKISH_CONSUMER_RULES.map(([name, pattern], index): [string, RegExp, GlossaryRule] => [
    `boundary: ${name}`, pattern, banned.consumerBoundary.rules[index],
  ]),
];

describe('Turkish banned-term rules, all seven', () => {
  it('are the seven the glossary proposes, character for character', () => {
    expect(seven).toHaveLength(7);
    expect(banned.consumerBoundary.rules).toHaveLength(5);
    for (const [, pattern, rule] of seven) {
      expect(pattern.source).toBe(rule.source);
      expect(pattern.flags).toBe(rule.flags);
    }
  });

  for (const [label, pattern, rule] of seven) {
    it(`${label} match every must-match vector, in lower and ALL-CAPS Turkish`, () => {
      for (const text of rule.mustMatch) expect(pattern.test(text), text).toBe(true);
    });
    it(`${label} leave every must-not-match vector alone`, () => {
      for (const text of rule.mustNotMatch) expect(pattern.test(text), text).toBe(false);
    });
  }

  it('catch the dotted and dotless i that plain /iu folding misses', () => {
    expect(/yatırım/iu.test('YATIRIM')).toBe(false);
    expect(/piyasa/iu.test('PİYASA')).toBe(false);
    expect(TURKISH_COPY_BANNED.test('YATIRIM')).toBe(true);
    expect(TURKISH_COPY_BANNED.test('PİYASA')).toBe(true);
    expect(TURKISH_COPY_BANNED.test('Hastalık')).toBe(true);
  });

  it('are what copyProblems reports for Turkish text', () => {
    expect(BANNED.tr).toBe(TURKISH_COPY_BANNED);
    expect(copyProblems('tr', 'Bugün işler akıcı ilerleyebilir.')).toEqual([]);
    expect(copyProblems('tr', 'Bu hafta garanti kazanç var.')).toEqual(['banned word: garanti']);
    expect(copyProblems('tr', 'Piyasa bugün sakin.')).toEqual(['banned word: Piyasa']);
    expect(copyProblems('tr', 'Senin chart hazır.')).toEqual(['English leftover: chart']);
    expect(copyProblems('tr', 'Bir – iki')).toContain('dash');
  });

  it('do not hit the ordinary words they sit next to', () => {
    for (const text of ['Yengeç burcu', 'Boğa burcu', 'hissettiğin gibi', 'tanıdık bir his', 'kriptografik imza']) {
      expect(TURKISH_COPY_BANNED.test(text), text).toBe(false);
    }
  });
});
