import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BANNED, ENGLISH_LEFTOVER_DE, copyProblems } from './copy-rules';
import de from '../i18n/ui/de';

interface Vectors { source: string; flags: string; mustMatch: string[]; mustNotMatch: string[] }
const banned = JSON.parse(readFileSync('docs/i18n/staging/de/glossary.json', 'utf8')).bannedTerms as {
  copyRules: Vectors;
  englishLeftover: Vectors;
};

describe('German copy rules (R0)', () => {
  it('are the glossary’s patterns, byte for byte', () => {
    expect(BANNED.de.source).toBe(banned.copyRules.source);
    expect(BANNED.de.flags).toBe(banned.copyRules.flags);
    expect(ENGLISH_LEFTOVER_DE.source).toBe(banned.englishLeftover.source);
    expect(ENGLISH_LEFTOVER_DE.flags).toBe(banned.englishLeftover.flags);
  });

  it.each(banned.copyRules.mustMatch)('flag banned wording: %s', (text) => {
    expect(copyProblems('de', text).some((problem) => problem.startsWith('banned word'))).toBe(true);
  });

  it.each(banned.copyRules.mustNotMatch)('leave everyday German alone: %s', (text) => {
    expect(copyProblems('de', text).some((problem) => problem.startsWith('banned word'))).toBe(false);
  });

  it.each(banned.englishLeftover.mustMatch)('flag an English leftover: %s', (text) => {
    expect(copyProblems('de', text).some((problem) => problem.startsWith('English leftover'))).toBe(true);
  });

  it.each(banned.englishLeftover.mustNotMatch)('leave German and brand names alone: %s', (text) => {
    expect(copyProblems('de', text).some((problem) => problem.startsWith('English leftover'))).toBe(false);
  });

  it('pass the house-voice rewrites from the copy deck', () => {
    for (const text of [
      'Heute fällt dir vieles leichter. Nimm dir die Aufgabe vor, die du aufgeschoben hast.',
      'Der Mond steht heute in deinem siebten Haus. Ein offenes Gespräch fällt leichter als sonst.',
      'Merkur ist ab dem 9. Februar rückläufig. Lies wichtige Nachrichten zweimal, bevor du sie abschickst.',
      'Die Deutungssicherheit liegt bei 70 %.',
    ]) {
      expect(copyProblems('de', text), text).toEqual([]);
    }
    expect(copyProblems('de', 'Heute ist garantiert dein Glückstag!')).toContain('banned word: garantiert');
  });

  it('find in the German catalog only the wing and owner-approved keys the glossary names', () => {
    const flagged = Object.entries(de)
      .filter(([, text]) => BANNED.de.test(text))
      .map(([key]) => key)
      .sort();
    expect(flagged).toEqual(['footerCollectNote', 'trustFreeAnswer', 'trustGamesIndependent']);
  });

  it('keep the released locales’ rules as they were', () => {
    expect(copyProblems('es', 'Compra en el mercado')).toContain('banned word: mercado');
    expect(copyProblems('fr', 'Ton horoscope du jour')).toEqual([]);
  });
});
