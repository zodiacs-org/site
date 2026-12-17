import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (path) => readFile(resolve(root, path), 'utf8');

describe('the 2027 horoscope hub', () => {
  it('is a static page linking the twelve 2027 readings, the rising sign tool and the year’s dates', async () => {
    const source = await read('src/pages/horoscopes/2027/index.astro');
    for (const needle of [
      'path="/horoscopes/2027/"',
      '`/horoscopes/${sign.slug}/2027/`',
      "'CollectionPage'",
      "'ItemList'",
      "'BreadcrumbList'",
      'href="/rising-sign/"',
      'href="/birth-chart/"',
      'href="/eclipses/2027/"',
    ]) expect(source, needle).toContain(needle);
    expect(source.match(/data-reading-confidence/gu)).toHaveLength(1);
    expect(source).not.toContain('client:');
    expect(source).not.toContain('<script');
    expect(source).not.toMatch(/new Date\(\s*\)/u);
    expect(source).not.toMatch(/[\u2013\u2014]/u);
    const description = source.match(/const description = '([^'\n]*)';/u)?.[1];
    expect(description).toBeDefined();
    expect(description.length).toBeLessThanOrEqual(160);
  });

  it('puts the twelve sign cards before the rising sign explainer and the 2027 sky', async () => {
    const source = await read('src/pages/horoscopes/2027/index.astro');
    const markup = source.slice(source.indexOf('<Base'));
    const signs = markup.indexOf('id="y27-signs-heading"');
    const cards = markup.indexOf('<ul class="y27-signs">');
    const rising = markup.indexOf('id="y27-rising-heading"');
    const sky = markup.indexOf('id="y27-sky-heading"');
    for (const at of [signs, cards, rising, sky]) expect(at).toBeGreaterThan(-1);
    expect(markup.indexOf('</h1>')).toBeLessThan(signs);
    expect(signs).toBeLessThan(cards);
    expect(cards).toBeLessThan(rising);
    expect(rising).toBeLessThan(sky);
    // Each section is still labelled by its own heading.
    for (const id of ['y27-signs-heading', 'y27-rising-heading', 'y27-sky-heading']) {
      expect(markup.match(new RegExp(`aria-labelledby="${id}"`, 'gu')), id).toHaveLength(1);
      expect(markup.match(new RegExp(`id="${id}"`, 'gu')), id).toHaveLength(1);
    }
  });

  it('explains the 40% as one sign alone, rising or Sun, on the hub and the twelve English 2027 readings only', async () => {
    const hub = await read('src/pages/horoscopes/2027/index.astro');
    expect(hub).toContain('<strong>{SUN_SIGN_READING_CONFIDENCE_LABEL}</strong>. {YEAR_2027_READING_CONFIDENCE_NOTE}</p>');
    expect(hub).not.toMatch(/(?<!YEAR_2027_)READING_CONFIDENCE_NOTE/u);
    const page = await read('src/components/HoroscopeProgramPage.astro');
    expect(page).toContain('const risingFirst = surface === \'year\';');
    expect(page).toContain('<strong>{SUN_SIGN_READING_CONFIDENCE_LABEL}</strong>. {risingFirst ? YEAR_2027_READING_CONFIDENCE_NOTE : READING_CONFIDENCE_NOTE}</p>');
    expect(page.match(/YEAR_2027_READING_CONFIDENCE_NOTE/gu)).toHaveLength(2);
  });

  it('links the rising sign tool by its own path', async () => {
    expect(await read('src/lib/horoscope-year-2027.ts')).toContain("export const RISING_SIGN_PATH = '/rising-sign/';");
  });

  it('is linked from the horoscopes hub', async () => {
    const hub = await read('src/pages/horoscopes/index.astro');
    expect(hub).toContain('href="/horoscopes/2027/"');
    expect(hub).toContain('2027 horoscopes for every sign');
  });

  it('is linked back from each 2027 reading, which leads with the rising sign and notes Mars’s sign changes', async () => {
    const page = await read('src/components/HoroscopeProgramPage.astro');
    // Mars's sign changes fold into its station rows, so the sky list keeps its four rows.
    for (const needle of ['data-mars-bridge', 'data-rising-first', 'YEAR_2027_HUB_PATH', 'RISING_SIGN_PATH', 'marsBridgeSkyRows2027(baseSky)']) {
      expect(page, needle).toContain(needle);
    }
    // The other surfaces keep their Sun sign wording.
    expect(page).toContain('a: `Start with ${sign.name} as your Sun sign. If you know your rising sign, read that too; your full birth chart gives the most personal picture.`');
    expect(page).toContain('`Written for ${sign.name} as a Sun sign.`');
    expect(page).not.toContain('client:');
  });

  it('is in the sitemap', async () => {
    expect(await read('src/pages/sitemap.xml.ts')).toContain("loc: '/horoscopes/2027/'");
  });
});
