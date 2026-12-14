import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync, statSync } from 'node:fs';
import en from '../lib/i18n/ui/en';
import es from '../lib/i18n/ui/es';
import pt from '../lib/i18n/ui/pt';
import fr from '../lib/i18n/ui/fr';
import it_ from '../lib/i18n/ui/it';
import ru from '../lib/i18n/ui/ru';

interface Face { family: string; file: string; weight: string; style: string; display: string; range: string | null }

const css = readFileSync('src/styles/tokens.css', 'utf8');
const faces: Face[] = [...css.matchAll(/@font-face\s*\{([^}]*)\}/gu)].map(([, body]) => {
  const get = (name: string) => new RegExp(`${name}:\\s*([^;]+);`, 'u').exec(body)?.[1].trim() ?? null;
  return {
    family: get('font-family')!.replace(/['"]/gu, ''),
    file: /url\('\/fonts\/([^']+)'\)/u.exec(body)?.[1] ?? '',
    weight: get('font-weight') ?? '',
    style: get('font-style') ?? '',
    display: get('font-display') ?? '',
    range: get('unicode-range'),
  };
});

const TURKISH_ONLY = 'U+011E-011F, U+0130, U+015E-015F';
const extFaces = faces.filter((face) => face.file.includes('-latin-ext-'));
const latinPair = (ext: Face) => faces.find((face) => face.family === ext.family && face.weight === ext.weight && face.style === ext.style && !face.file.includes('-latin-ext-'));

describe('latin-ext font faces for the Turkish letters', () => {
  it('declare the six self-hosted files, once for the page families and once for the Phase 1 aliases', () => {
    expect(extFaces).toHaveLength(12);
    expect(new Set(extFaces.map((face) => face.file))).toEqual(new Set([
      'eb-garamond-latin-ext-400-normal.woff2',
      'eb-garamond-latin-ext-500-normal.woff2',
      'eb-garamond-latin-ext-400-italic.woff2',
      'instrument-sans-latin-ext-wght-normal.woff2',
      'instrument-sans-latin-ext-wght-italic.woff2',
      'jetbrains-mono-latin-ext-wght-normal.woff2',
    ]));
    for (const { file } of extFaces) {
      expect(existsSync(`public/fonts/${file}`), file).toBe(true);
      expect(statSync(`public/fonts/${file}`).size, file).toBeGreaterThan(5_000);
    }
  });

  it('repeat the family, weight, style and display of their Latin pair, so nothing shifts', () => {
    for (const ext of extFaces) {
      const pair = latinPair(ext);
      expect(pair, `${ext.family} ${ext.weight} ${ext.style}`).toBeDefined();
      expect(ext.display).toBe(pair!.display);
      expect(ext.file.replace('-latin-ext-', '-latin-')).toBe(pair!.file);
    }
  });

  it('are scoped to the Turkish letters, and no Latin face is', () => {
    for (const ext of extFaces) expect(ext.range, ext.file).toBe(TURKISH_ONLY);
    for (const face of faces.filter((entry) => entry.file.includes('-latin-') && !entry.file.includes('-latin-ext-'))) {
      expect(face.range, face.file).toBeNull();
    }
  });

  it('declare every latin-ext face after the Latin faces it narrows', () => {
    for (const ext of extFaces) {
      const pair = latinPair(ext)!;
      const pairIndex = faces.findIndex((face) => face === pair);
      expect(faces.findIndex((face) => face === ext), ext.file).toBeGreaterThan(pairIndex);
    }
  });

  it('leave a page written in any released language without a code point in their range', () => {
    const inRange = (code: number) => (code >= 0x11e && code <= 0x11f) || code === 0x130 || (code >= 0x15e && code <= 0x15f);
    for (const [name, catalog] of Object.entries({ en, es, pt, fr, it: it_, ru })) {
      const text = Object.values(catalog).join('');
      const hits = [...text].filter((ch) => inRange(ch.codePointAt(0)!));
      expect(hits, `${name} catalog`).toEqual([]);
    }
  });
});
