/**
 * Stamp the current UTC Astrofolio season into a built page without mutating
 * the committed source shell. All twelve versioned identity packages are
 * generated ahead of time; this selects the current one at release time. It
 * also renders the Zodiac Cup's table and record (scripts/zodiac-cup-page.mjs) from the newest
 * committed scores. The share card is not seasonal: since 2026-09-24 the page shares one
 * evergreen card (scripts/build-astrofolio-share-card.mjs), and this stamp
 * leaves its og:image, twitter:image and JSON-LD image alone.
 */
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ASTROFOLIO_IDENTITY_BASE } from './build-astrofolio-identity.mjs';
import { resolveAstrofolioSeasonUtc, seasonsFromRegistry } from './astrofolio-season.mjs';
import { recordIn, stampZodiacCup } from './zodiac-cup-page.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DEFAULT_DATE = new Date();
const SEASON_HUES = Object.freeze({
  aries: '#DE8E79', taurus: '#B9D4BE', gemini: '#B29DD0', cancer: '#B6D4E4',
  leo: '#E0A9B4', virgo: '#B7D9B0', libra: '#D3A9DE', scorpio: '#B9DCE8',
  sagittarius: '#E0B080', capricorn: '#C0DEA8', aquarius: '#AE8FC9', pisces: '#A9D4C4',
});

export function stampAstrofolioSeason(html, sign, { registry = null, cup = null } = {}) {
  const source = String(html);
  const seasonName = `${sign.charAt(0).toUpperCase()}${sign.slice(1)}`;
  const next = source
    .replace(
      /\/assets\/astrofolio\/v\d+\/[a-z]+\//gu,
      `${ASTROFOLIO_IDENTITY_BASE}/${sign}/`,
    )
    .replace(
      /<strong data-astrofolio-season-name(?:\s+style="[^"]*")?>[^<]*<\/strong>/u,
      `<strong data-astrofolio-season-name style="--season-hue:${SEASON_HUES[sign]}">${seasonName}</strong>`,
    );
  if (!next.includes(`${ASTROFOLIO_IDENTITY_BASE}/${sign}/`)) {
    throw new Error(`Astrofolio season stamp could not find the ${sign} identity package`);
  }
  // A release build passes the Registry. Without a newer record the page keeps the one it carries.
  return registry ? stampZodiacCup(next, { record: cup ?? recordIn(next), season: sign }) : next;
}

export async function stampBuiltAstrofolio({
  output = resolve(root, 'dist/astrofolio/index.html'),
  now = DEFAULT_DATE,
} = {}) {
  const registry = JSON.parse(await readFile(resolve(root, 'public/registry/zodiacs.registry.json'), 'utf8'));
  const cup = JSON.parse(await readFile(resolve(root, 'public/assets/data/zodiac-cup.v1.json'), 'utf8'));
  const season = resolveAstrofolioSeasonUtc(now, seasonsFromRegistry(registry));
  const html = await readFile(output, 'utf8');
  const stamped = stampAstrofolioSeason(html, season.sign, { registry, cup });
  if (stamped !== html) await writeFile(output, stamped, 'utf8');
  return season;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const season = await stampBuiltAstrofolio();
  console.log(`Astrofolio build identity: ${season.displayName} (${season.dateRange}, UTC).`);
}
