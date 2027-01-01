/**
 * The note under the share buttons says what the chart sheet carries. Once a
 * name or title is typed for the sheet, it says the image shows that name
 * (ZOD-414), in every language the dialog speaks.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { privacyNoteKey } from './ChartShareDialog';
import { shareText } from './PositionsShareSurface';

const LOCALES = ['en', 'es', 'pt', 'fr', 'it', 'ru'] as const;

describe('chart sheet privacy note', () => {
  it('names the typed name only when there is one', () => {
    expect(privacyNoteKey(true, true, false)).toBe('chartImagePrivacy');
    expect(privacyNoteKey(true, false, false)).toBe('chartImagePrivacyNoTime');
    expect(privacyNoteKey(false, true, false)).toBe('chartImagePrivacyDetails');
    expect(privacyNoteKey(true, true, true)).toBe('chartImagePrivacyNamed');
    expect(privacyNoteKey(true, false, true)).toBe('chartImagePrivacyNoTimeNamed');
    expect(privacyNoteKey(false, true, true)).toBe('chartImagePrivacyDetailsNamed');
  });

  it('has every named note and the field copy in all six languages, with no long dashes', () => {
    for (const locale of LOCALES) {
      for (const [named, base] of [
        ['chartImagePrivacyNamed', 'chartImagePrivacy'],
        ['chartImagePrivacyNoTimeNamed', 'chartImagePrivacyNoTime'],
        ['chartImagePrivacyDetailsNamed', 'chartImagePrivacyDetails'],
      ] as const) {
        const text = shareText(locale, named);
        expect(text, `${locale} ${named}`).toBeTruthy();
        expect(text).not.toBe(shareText(locale, base));
        expect(text).not.toMatch(/[–—]/);
      }
      for (const key of ['sheetTitleLabel', 'sheetTitleHint'] as const) {
        expect(shareText(locale, key)).toBeTruthy();
        expect(shareText(locale, key)).not.toMatch(/[–—]/);
      }
    }
    // The English notes no longer claim "no name" once a name is on the image.
    expect(shareText('en', 'chartImagePrivacyNamed')).not.toMatch(/no name/);
    expect(shareText('en', 'chartImagePrivacyDetailsNamed')).not.toMatch(/name or chart link/);
  });
});

describe('a chart without a birth time, on the page and in its images', () => {
  // The page reads noon at the birthplace (17:00 UTC for Chicago in summer); an image with the details hidden is
  // drawn at 12:00 UTC so it says nothing of the birthplace. Each note names both, so the two never read as a mismatch.
  it('names both instants in the English notes under the images', () => {
    for (const key of ['chartImagePrivacyNoTime', 'chartImagePrivacyNoTimeNamed'] as const) {
      const text = shareText('en', key);
      expect(text, key).toContain('this page reads the sky at noon where you were born, but the image, like the link, shows the sky at 12:00 UTC on your birth date');
      expect(text, key).not.toMatch(/[–—]/u);
    }
    expect(shareText('en', 'positionsShareNoteNoTime')).toContain('12:00 UTC on your birth date, not at noon where you were born');
    // The guide's image leaves out a sign that a birth time would decide (share-card.ts), so its note says so;
    // the communication card's image can still show the other sign.
    const opening = '<p class="field__help" data-card-no-time>Without a birth time, this page reads the sky at noon where you were born, and the image the sky at 12:00 UTC on your birth date, so the image says nothing about your birthplace.';
    const notes = {
      ApproachRead: `${opening} On a day a planet is near a sign boundary, the image can leave out a sign this page shows.</p>`,
      CommunicationRead: `${opening} On a day a planet changes sign, the two can show different signs.</p>`,
    };
    for (const [island, note] of Object.entries(notes)) {
      expect(readFileSync(new URL(`./${island}.tsx`, import.meta.url), 'utf8'), island).toContain(note);
    }
  });
});
