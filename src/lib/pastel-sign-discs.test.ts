import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

/**
 * Signs are drawn with the pastel discs (the SDK set) by default (owner,
 * 2026-12-03). A sign's Unicode character turns into a colour emoji on phones,
 * so where one must stay as text it carries U+FE0E.
 */
describe('signs drawn as pastel discs', () => {
  it('shows the pastel disc in the share preview and on the reading path', () => {
    const dialog = read('islands/ChartShareDialog.tsx');
    expect(dialog).toContain('calc-share-dialog__placement-disc');
    expect(dialog).toMatch(/signIcon\(128, \(settledSign \?\? placementSign\)!\.slug\)/u);
    expect(dialog).not.toMatch(/placementSign\)!\.glyph/u);

    const path = read('islands/explorer/ReadingPath.tsx');
    expect(path).toContain('signIcon(48, sign.slug)');
    expect(path).not.toContain('{sign.glyph}');
  });

  it('keeps the zodiac dates glyph column as text, never an emoji', () => {
    const page = read('pages/learn/zodiac-dates/index.astro');
    expect(page).toContain("{row.glyph + '\\uFE0E'}");
    expect(page).not.toContain('>{row.glyph}<');
  });
});
