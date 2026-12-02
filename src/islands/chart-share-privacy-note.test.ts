/**
 * The note under the share buttons says what the chart sheet carries. Once a
 * name or title is typed for the sheet, it says the image shows that name
 * (ZOD-414), in every language the dialog speaks.
 */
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
