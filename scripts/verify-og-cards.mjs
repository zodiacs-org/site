/**
 * Fast production-build gate for required Open Graph cards.
 *
 * Generation is intentionally an explicit data task because it needs
 * Chromium. Every normal build still verifies the committed output: required
 * coverage, dimensions, byte-level uniqueness, manifest drift, canonical icon
 * sources, and the cache-busted global fallback.
 */
import { createHash } from 'node:crypto';
import { readFile, readdir, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import sharp from 'sharp';
import { HOROSCOPE_OG_SURFACES, OG_EN } from '../src/strings/seo.en.mjs';
import { OG_YEARBOOK_LOCALES } from '../src/strings/og-yearbook.mjs';
import {
  ASTROFOLIO_SHARE_CARD_MAX_BYTES,
  ASTROFOLIO_SHARE_CARD_PATH,
} from './build-astrofolio-share-card.mjs';
import {
  RU_OG_COPY_DIGEST_INPUT,
  RU_OG_REQUIRED_CARDS,
  RU_OG_ROUTE_CARDS,
} from '../src/strings/seo.ru.mjs';
import {
  ART_CARDS,
  ART_CARDS_MAX_TOTAL_BYTES,
  ART_CARD_DIR,
  ART_CARD_MAX_BYTES,
  HOME_ART_CARD,
  LOCALIZED_ART_CARDS,
  LOCALIZED_ART_CARDS_MAX_TOTAL_BYTES,
  ART_PAGE_CARDS,
  REPLACED_ART_PAGE_CARDS,
  REPLACED_BIRTHDAY_ART_CARDS,
  REPLACED_CHART_TWINS_ART_CARD,
  REPLACED_HOME_ART_CARDS,
  REPLACED_LOCALIZED_CHART_TWINS_ART_CARDS,
  REPLACED_LOCALIZED_HOME_ART_CARDS,
  REPLACED_LOCALIZED_SIGN_PAINTING_ART_CARDS,
  REPLACED_PAIR_ART_CARDS,
  REPLACED_SIGN_PAINTING_ART_CARDS,
  BIRTHDAY_ART_CARD_DIR,
  BIRTHDAY_ART_CARDS,
  BIRTHDAY_ART_CARDS_MAX_TOTAL_BYTES,
  CHINESE_ZODIAC_ART_CARD_DIR,
  CHINESE_ZODIAC_ART_CARDS,
  CHINESE_ZODIAC_ART_CARDS_MAX_TOTAL_BYTES,
  PAIR_ART_CARD_DIR,
  PAIR_ART_CARDS,
  ORBIT_PAIR_DIR,
  ORBIT_PAIR_MAX_TOTAL_BYTES,
  VESPRO_PAIR_ART_CARDS,
  PAIR_ART_CARDS_MAX_TOTAL_BYTES,
  SIGN_PAINTING_ART_CARD_DIR,
  SIGN_PAINTING_ART_CARDS,
  SIGN_PAINTING_ART_CARDS_MAX_TOTAL_BYTES,
  SIGN_PAINTING_PAIR_ART_CARD_DIR,
  SIGN_PAINTING_PAIR_ART_CARDS_MAX_TOTAL_BYTES,
  YEAR_MOMENT_ART_CARD_DIR,
  YEAR_MOMENT_ART_CARDS,
  YEAR_MOMENT_ART_CARDS_MAX_TOTAL_BYTES,
} from '../src/lib/og-art-cards.mjs';
import { readEventsPublication } from './lib/events-publications.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = resolve(root, 'public/assets/og/v2');
const wingOut = resolve(root, 'public/assets/og/v5');
const wingCard = 'the-twelve.png';
const astrofolioOut = resolve(root, 'public/assets/og/astrofolio/v4');
const terminalOut = resolve(root, 'public/assets/og/v7');
// The cards these replaced on 2026-10-19 stay published, unchanged, for
// links already shared.
const keptCards = [
  ['public/assets/og/v6/terminal.png', 'v6/terminal.png'],
  ['public/assets/og/astrofolio/v5/faces.jpg', 'astrofolio/v5/faces.jpg'],
  ['public/assets/og/yearbook/v1/2027.jpg', 'yearbook/v1/2027.jpg'],
  ['public/assets/og/yearbook/v2/2027.jpg', 'yearbook/v2/2027.jpg'],
];
const legacyRegistryCardSha256 = 'f7b9e9e801e390f2ef3671755d1f3754a7e45bb9db026699f5381764aab5a08a';
// The v2 homepage card stays published for links already shared; the
// homepage and the site's fallback moved to the v8 art card on 2026-10-19.
const homepageCard = 'share-pastel-wheel-20261019.png';
const russianOut = resolve(out, 'ru');
const eventsPublication = await readEventsPublication(root);
const peoplePilot = JSON.parse(
  await readFile(resolve(root, 'src/data/people.json'), 'utf8'),
).people;
const signSlugs = [
  'aries', 'taurus', 'gemini', 'cancer', 'leo', 'virgo',
  'libra', 'scorpio', 'sagittarius', 'capricorn', 'aquarius', 'pisces',
];
const horoscopeCardPath = (slug, surface) => (
  `horoscope/${slug}${surface.suffix ? `-${surface.suffix}` : ''}.png`
);

const expected = [
  ...signSlugs.map((slug) => `sign/${slug}.png`),
  ...signSlugs.map((slug) => `registry/${slug}.png`),
  ...signSlugs.flatMap((slug) => HOROSCOPE_OG_SURFACES.map((surface) => (
    horoscopeCardPath(slug, surface)
  ))),
  ...OG_EN.tools.map((tool) => `tool/${tool.key}.png`),
  'tool/compatibility-invite.png',
  ...(eventsPublication.hub.indexEligible ? ['events/index.png'] : []),
  ...eventsPublication.pages.map((event) => `events/${event.id}.png`),
  ...peoplePilot.map((person) => `people/${person.slug}.png`),
  'fomo.png',
  'registry.png',
  'thesis.png',
  'disclosure.png',
].sort();

const failures = [];
const hashes = new Map();

async function directoryBytes(directory) {
  let bytes = 0;
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = resolve(directory, entry.name);
    bytes += entry.isDirectory() ? await directoryBytes(path) : (await stat(path)).size;
  }
  return bytes;
}

async function relativePngFiles(directory, prefix = '') {
  const files = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const relativePath = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) files.push(...await relativePngFiles(resolve(directory, entry.name), relativePath));
    else if (entry.name.endsWith('.png')) files.push(relativePath);
  }
  return files.sort();
}

async function validatePng(relativePath, {
  unique = true,
  base = out,
  label = relativePath,
} = {}) {
  const absolutePath = resolve(base, relativePath);
  let bytes;
  try {
    bytes = await readFile(absolutePath);
  } catch {
    failures.push(`${label}: missing`);
    return;
  }
  const metadata = await sharp(bytes).metadata();
  if (metadata.format !== 'png' || metadata.width !== 1200 || metadata.height !== 630) {
    failures.push(
      `${label}: expected 1200x630 PNG, received ${metadata.width ?? '?'}x${metadata.height ?? '?'} ${metadata.format ?? 'unknown'}`,
    );
  }
  if (!unique) return;
  const hash = createHash('sha256').update(bytes).digest('hex');
  const duplicate = hashes.get(hash);
  if (duplicate) failures.push(`${label}: byte-identical to ${duplicate}`);
  else hashes.set(hash, label);
}

// The homepage shares the void fallback card. A separate homepage asset was
// tried once in a light cream palette and read as a different site next to the
// dark surfaces, so the card is not allowed back without a void render.
async function validateHomepageCard() {
  const relativePath = 'homepage.webp';
  try {
    await readFile(resolve(out, relativePath));
    failures.push(`${relativePath}: off-system homepage card — the homepage uses the void share.png fallback`);
  } catch {
    // Absent, as expected.
  }
}

for (const slug of signSlugs) {
  const iconPath = resolve(root, `public/assets/zodiac-icons/128/${slug}.webp`);
  try {
    const metadata = await sharp(await readFile(iconPath)).metadata();
    if (metadata.format !== 'webp' || metadata.width !== 128 || metadata.height !== 128) {
      failures.push(`canonical icon ${slug}: expected 128x128 WebP`);
    }
  } catch {
    failures.push(`canonical icon ${slug}: missing`);
  }
}

for (const relativePath of expected) await validatePng(relativePath);
const expectedTerminalPath = '/assets/og/v7/terminal.png';
if (OG_EN.astrofolio.image !== ASTROFOLIO_SHARE_CARD_PATH) {
  failures.push(`Astrofolio image: expected ${ASTROFOLIO_SHARE_CARD_PATH}, received ${OG_EN.astrofolio.image}`);
}
// Astrofolio's evergreen share card is a photograph, so it is the one JPEG
// card, held under a byte budget that chat-app previews accept.
try {
  const bytes = await readFile(resolve(root, `public${ASTROFOLIO_SHARE_CARD_PATH}`));
  const metadata = await sharp(bytes).metadata();
  if (metadata.format !== 'jpeg' || metadata.width !== 1200 || metadata.height !== 630) {
    failures.push(
      `${ASTROFOLIO_SHARE_CARD_PATH}: expected 1200x630 JPEG, received ${metadata.width ?? '?'}x${metadata.height ?? '?'} ${metadata.format ?? 'unknown'}`,
    );
  }
  if (bytes.length > ASTROFOLIO_SHARE_CARD_MAX_BYTES) {
    failures.push(`${ASTROFOLIO_SHARE_CARD_PATH}: ${bytes.length} bytes, over the ${ASTROFOLIO_SHARE_CARD_MAX_BYTES}-byte budget`);
  }
} catch {
  failures.push(`${ASTROFOLIO_SHARE_CARD_PATH}: missing`);
}
// Your 2027 sky's own card (npm run data:og -- --only-year-sky-card): a JPEG
// under the art cards' budget, in its own folder beside the v8 family.
try {
  const yearSkyCard = OG_EN.yearSky.image;
  if (!/^\/assets\/og\/year-sky\/v\d+\/\d{4}\.jpg$/u.test(yearSkyCard)) {
    failures.push(`Your 2027 sky image: expected a year-sky JPEG, received ${yearSkyCard}`);
  }
  const bytes = await readFile(resolve(root, `public${yearSkyCard}`));
  const metadata = await sharp(bytes).metadata();
  if (metadata.format !== 'jpeg' || metadata.width !== 1200 || metadata.height !== 630) {
    failures.push(`${yearSkyCard}: expected 1200x630 JPEG, received ${metadata.width ?? '?'}x${metadata.height ?? '?'} ${metadata.format ?? 'unknown'}`);
  }
  if (bytes.length > ART_CARD_MAX_BYTES) failures.push(`${yearSkyCard}: ${bytes.length} bytes, over the ${ART_CARD_MAX_BYTES}-byte budget`);
  const hash = createHash('sha256').update(bytes).digest('hex');
  const duplicate = hashes.get(hash);
  if (duplicate) failures.push(`${yearSkyCard}: byte-identical to ${duplicate}`);
  else hashes.set(hash, yearSkyCard);
} catch {
  failures.push(`${OG_EN.yearSky.image}: missing`);
}
// The good day finder's own card (npm run data:og -- --only-good-days-card),
// checked like Your 2027 sky's.
try {
  const goodDaysCard = OG_EN.goodDays.image;
  if (!/^\/assets\/og\/good-days\/v\d+\/card\.jpg$/u.test(goodDaysCard)) {
    failures.push(`Good day finder image: expected a good-days JPEG, received ${goodDaysCard}`);
  }
  const bytes = await readFile(resolve(root, `public${goodDaysCard}`));
  const metadata = await sharp(bytes).metadata();
  if (metadata.format !== 'jpeg' || metadata.width !== 1200 || metadata.height !== 630) {
    failures.push(`${goodDaysCard}: expected 1200x630 JPEG, received ${metadata.width ?? '?'}x${metadata.height ?? '?'} ${metadata.format ?? 'unknown'}`);
  }
  if (bytes.length > ART_CARD_MAX_BYTES) failures.push(`${goodDaysCard}: ${bytes.length} bytes, over the ${ART_CARD_MAX_BYTES}-byte budget`);
  const hash = createHash('sha256').update(bytes).digest('hex');
  const duplicate = hashes.get(hash);
  if (duplicate) failures.push(`${goodDaysCard}: byte-identical to ${duplicate}`);
  else hashes.set(hash, goodDaysCard);
} catch {
  failures.push(`${OG_EN.goodDays.image}: missing`);
}
// The 2027 almanac's own cards, the English page's and each translated page's
// (npm run data:og -- --only-yearbook-card), checked like Your 2027 sky's: in
// their own folder, outside the v8 family.
for (const yearbookCard of [OG_EN.yearbook, ...Object.values(OG_YEARBOOK_LOCALES)].map((card) => card.image)) {
  try {
    if (!/^\/assets\/og\/yearbook\/v\d+\/\d{4}(?:-[a-z]{2})?\.jpg$/u.test(yearbookCard)) {
      failures.push(`2027 almanac image: expected a yearbook JPEG, received ${yearbookCard}`);
    }
    const bytes = await readFile(resolve(root, `public${yearbookCard}`));
    const metadata = await sharp(bytes).metadata();
    if (metadata.format !== 'jpeg' || metadata.width !== 1200 || metadata.height !== 630) {
      failures.push(`${yearbookCard}: expected 1200x630 JPEG, received ${metadata.width ?? '?'}x${metadata.height ?? '?'} ${metadata.format ?? 'unknown'}`);
    }
    if (bytes.length > ART_CARD_MAX_BYTES) failures.push(`${yearbookCard}: ${bytes.length} bytes, over the ${ART_CARD_MAX_BYTES}-byte budget`);
    const hash = createHash('sha256').update(bytes).digest('hex');
    const duplicate = hashes.get(hash);
    if (duplicate) failures.push(`${yearbookCard}: byte-identical to ${duplicate}`);
    else hashes.set(hash, yearbookCard);
  } catch {
    failures.push(`${yearbookCard}: missing`);
  }
}
if (OG_EN.terminal.image !== expectedTerminalPath) {
  failures.push(`Terminal image: expected ${expectedTerminalPath}, received ${OG_EN.terminal.image}`);
}
for (const slug of signSlugs) {
  await validatePng(`${slug}.png`, { base: astrofolioOut, label: `astrofolio/v4/${slug}.png` });
}
await validatePng('terminal.png', { base: terminalOut, label: 'v7/terminal.png' });
for (const [path, label] of keptCards) {
  try {
    await readFile(resolve(root, path));
  } catch {
    failures.push(`${label}: missing; a replaced card stays published for links already shared`);
  }
}
await validatePng(wingCard, { unique: false, base: wingOut, label: `historical v5/${wingCard}` });

// The art cards (v8, 2026-10-19): the homepage card, which every page without
// a card of its own also shows, the twelve sign guide cards, each sign's
// seven horoscope cards, since 2026-11-26 the English chart twins card and, since
// 2026-11-27, the thesis card (v2/thesis.png stays published and checked above). The art fills the picture, so they are JPEGs under a
// budget chat-app previews accept, each one unique, and the folder holds
// exactly these, under its own ceiling.
// The Spanish, French, Italian and Portuguese cards (es/, fr/, it/, pt/), with
// the chart twins card in those four and in Russian (ru/, since 2026-11-26; a
// painting, so not in the 16-colour v2 Russian family) are held to the same
// picture budget and to a ceiling of their own.
// Since 2026-11-27 the single page art cards (tool, hub and guide pages) count
// with the English cards; the 78 sign pair cards, the 29 cusp birthday cards
// and the 12 Chinese zodiac animal cards sit in folders of their own, each
// under its own ceiling. Since 2026-12-10 the pair folder here holds the 78
// pair cards on the earlier sign paintings, kept for links already shared;
// the pages show the orbit cards in v11, checked below.
const ART_FAMILIES = [
  // Each sign's 2027 horoscope card, naming its biggest moment of the year.
  { label: '2027 horoscope', dir: YEAR_MOMENT_ART_CARD_DIR, cards: YEAR_MOMENT_ART_CARDS, ceiling: YEAR_MOMENT_ART_CARDS_MAX_TOTAL_BYTES, bytes: 0 },
  { label: 'orbit pair', dir: ORBIT_PAIR_DIR, cards: PAIR_ART_CARDS, ceiling: ORBIT_PAIR_MAX_TOTAL_BYTES, bytes: 0 },
  { label: 'earlier sign pair', dir: PAIR_ART_CARD_DIR, cards: REPLACED_PAIR_ART_CARDS, ceiling: PAIR_ART_CARDS_MAX_TOTAL_BYTES, bytes: 0 },
  { label: 'cusp birthday', dir: BIRTHDAY_ART_CARD_DIR, cards: [...BIRTHDAY_ART_CARDS, ...REPLACED_BIRTHDAY_ART_CARDS], ceiling: BIRTHDAY_ART_CARDS_MAX_TOTAL_BYTES, bytes: 0 },
  { label: 'Chinese zodiac animal', dir: CHINESE_ZODIAC_ART_CARD_DIR, cards: CHINESE_ZODIAC_ART_CARDS, ceiling: CHINESE_ZODIAC_ART_CARDS_MAX_TOTAL_BYTES, bytes: 0 },
];
// The cards the 2026-11-28 redraw replaced (the thirteen first-round single
// page cards and the 29 cusp birthday cards on the sundial) stay published,
// byte for byte, beside their redrawn successors, and count toward the same
// folders' ceilings. So do the cameo chart twins cards the 2026-12-03 redraw
// replaced: the English one with the English cards, the five translated ones
// with the localized cards. The 2026-10-19 homepage card, replaced by a new
// headline, counts with the English cards. The cards on the earlier sign
// paintings that the 2026-12-09 redraw replaced stay here under their plain
// names and count with the English or the localized cards; the ones drawn
// again in v10 are checked below.
const familyCards = ART_FAMILIES.flatMap((family) => family.cards);
const replacedPageCards = [...REPLACED_ART_PAGE_CARDS, REPLACED_CHART_TWINS_ART_CARD, ...REPLACED_HOME_ART_CARDS, ...REPLACED_SIGN_PAINTING_ART_CARDS];
const localizedCards = [...LOCALIZED_ART_CARDS, ...REPLACED_LOCALIZED_HOME_ART_CARDS, ...REPLACED_LOCALIZED_CHART_TWINS_ART_CARDS, ...REPLACED_LOCALIZED_SIGN_PAINTING_ART_CARDS];
// Older localized links stay online, outside the active collection.
const priorGuides = localizedCards.filter(path => /\/sign\/[a-z]+-20261214\.jpg$/.test(path))
  .map(path => path.replace('20261214.jpg', '20261209.jpg'));
if (priorGuides.length !== 48) failures.push('Expected 48 archived localized sign guides');
let artBytes = 0;
let localizedArtBytes = 0;
for (const path of [...ART_CARDS, ...replacedPageCards, ...localizedCards, ...familyCards]) {
  try {
    const bytes = await readFile(resolve(root, `public${path}`));
    const metadata = await sharp(bytes).metadata();
    if (metadata.format !== 'jpeg' || metadata.width !== 1200 || metadata.height !== 630) {
      failures.push(`${path}: expected 1200x630 JPEG, received ${metadata.width ?? '?'}x${metadata.height ?? '?'} ${metadata.format ?? 'unknown'}`);
    }
    if (bytes.length > ART_CARD_MAX_BYTES) failures.push(`${path}: ${bytes.length} bytes, over the ${ART_CARD_MAX_BYTES}-byte budget`);
    const family = ART_FAMILIES.find((entry) => entry.cards.includes(path));
    if (family) family.bytes += bytes.length;
    else if (localizedCards.includes(path)) localizedArtBytes += bytes.length;
    else artBytes += bytes.length;
    const hash = createHash('sha256').update(bytes).digest('hex');
    const duplicate = hashes.get(hash);
    if (duplicate) failures.push(`${path}: byte-identical to ${duplicate}`);
    else hashes.set(hash, path);
  } catch {
    failures.push(`${path}: missing`);
  }
}
try {
  const artFiles = [];
  const walk = async (directory, prefix) => {
    for (const entry of await readdir(directory, { withFileTypes: true })) {
      if (entry.isDirectory()) await walk(resolve(directory, entry.name), `${prefix}/${entry.name}`);
      else artFiles.push(`${prefix}/${entry.name}`);
    }
  };
  await walk(resolve(root, `public${ART_CARD_DIR}`), ART_CARD_DIR);
  await walk(resolve(root, `public${ORBIT_PAIR_DIR}`), ORBIT_PAIR_DIR);
  await walk(resolve(root, `public${YEAR_MOMENT_ART_CARD_DIR}`), YEAR_MOMENT_ART_CARD_DIR);
  const expectedArt = [...priorGuides, ...ART_CARDS, ...replacedPageCards, ...localizedCards, ...familyCards];
  if (JSON.stringify(artFiles.sort()) !== JSON.stringify(expectedArt.sort())) {
    failures.push(`${ART_CARD_DIR}: expected exactly the ${expectedArt.length} art cards; found ${artFiles.length} files`);
  }
  if (artBytes > ART_CARDS_MAX_TOTAL_BYTES) {
    failures.push(`${ART_CARD_DIR}: ${(artBytes / 1024 / 1024).toFixed(2)}MiB, over the ${ART_CARDS_MAX_TOTAL_BYTES / 1024 / 1024}MiB ceiling`);
  }
  for (const family of ART_FAMILIES) {
    if (!family.cards.every((path) => path.startsWith(`${family.dir}/`))) failures.push(`${family.dir}: a ${family.label} card sits outside its folder`);
    if (family.bytes > family.ceiling) {
      failures.push(`${family.dir}: the ${family.label} cards are ${(family.bytes / 1024 / 1024).toFixed(2)}MiB, over the ${family.ceiling / 1024 / 1024}MiB ceiling`);
    }
  }
  if (localizedArtBytes > LOCALIZED_ART_CARDS_MAX_TOTAL_BYTES) {
    failures.push(`${ART_CARD_DIR}: the localized cards are ${(localizedArtBytes / 1024 / 1024).toFixed(2)}MiB, over the ${LOCALIZED_ART_CARDS_MAX_TOTAL_BYTES / 1024 / 1024}MiB ceiling`);
  }
} catch (error) {
  failures.push(`${ART_CARD_DIR}: ${error instanceof Error ? error.message : 'missing card directory'}`);
}

// The Vespro v10 folder: the English sign guide and
// horoscope cards and the Spanish and Portuguese horoscope cards on the sign
// paintings of 2026-12-14, held to the same picture budget, each unique against
// every card above (so none is a copy of the v8 card it replaced, which stays
// checked above), the folder holding exactly these under a ceiling of its own.
// The 78 sign pair cards drawn on those paintings (owner-chosen from mockups,
// 2026-12-10) sit in its pair folder under a ceiling of their own.
let signPaintingBytes = 0;
let signPaintingPairBytes = 0;
const walkFiles = async (directory, prefix, files = []) => {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    if (entry.isDirectory()) await walkFiles(resolve(directory, entry.name), `${prefix}/${entry.name}`, files);
    else files.push(`${prefix}/${entry.name}`);
  }
  return files;
};
// The former 198 v9 cards and 48 dated localized guides are immutable.
// Pin the entire previously validated inventory, including its file sizes,
// without charging past editions against the current artwork budget.
const archivedCards = await walkFiles(resolve(root, 'public/assets/og/v9'), '/assets/og/v9');
const archiveHash = createHash('sha256');
for (const path of [...archivedCards, ...priorGuides].sort()) {
  archiveHash.update(path).update(await readFile(resolve(root, 'public' + path)));
}
if (archivedCards.length !== 198 || archiveHash.digest('hex') !== 'f69b263aa0c970ae12edbfedc3ad9860842316ba11e83206f99cc61d0c754169') {
  failures.push('Published v9 and December 9 localized sign cards must remain byte-for-byte unchanged');
}

for (const path of [...SIGN_PAINTING_ART_CARDS, ...VESPRO_PAIR_ART_CARDS]) {
  try {
    const bytes = await readFile(resolve(root, `public${path}`));
    const metadata = await sharp(bytes).metadata();
    if (metadata.format !== 'jpeg' || metadata.width !== 1200 || metadata.height !== 630) {
      failures.push(`${path}: expected 1200x630 JPEG, received ${metadata.width ?? '?'}x${metadata.height ?? '?'} ${metadata.format ?? 'unknown'}`);
    }
    if (bytes.length > ART_CARD_MAX_BYTES) failures.push(`${path}: ${bytes.length} bytes, over the ${ART_CARD_MAX_BYTES}-byte budget`);
    if (VESPRO_PAIR_ART_CARDS.includes(path)) signPaintingPairBytes += bytes.length;
    else signPaintingBytes += bytes.length;
    const hash = createHash('sha256').update(bytes).digest('hex');
    const duplicate = hashes.get(hash);
    if (duplicate) failures.push(`${path}: byte-identical to ${duplicate}`);
    else hashes.set(hash, path);
  } catch {
    failures.push(`${path}: missing`);
  }
}
try {
  const files = await walkFiles(resolve(root, `public${SIGN_PAINTING_ART_CARD_DIR}`), SIGN_PAINTING_ART_CARD_DIR);
  const expectedSignPainting = [...SIGN_PAINTING_ART_CARDS, ...VESPRO_PAIR_ART_CARDS];
  if (JSON.stringify(files.sort()) !== JSON.stringify(expectedSignPainting.sort())) {
    failures.push(`${SIGN_PAINTING_ART_CARD_DIR}: expected exactly the ${expectedSignPainting.length} art cards; found ${files.length} files`);
  }
  if (signPaintingBytes > SIGN_PAINTING_ART_CARDS_MAX_TOTAL_BYTES) {
    failures.push(`${SIGN_PAINTING_ART_CARD_DIR}: ${(signPaintingBytes / 1024 / 1024).toFixed(2)}MiB, over the ${SIGN_PAINTING_ART_CARDS_MAX_TOTAL_BYTES / 1024 / 1024}MiB ceiling`);
  }
  if (!VESPRO_PAIR_ART_CARDS.every((path) => path.startsWith(`${SIGN_PAINTING_PAIR_ART_CARD_DIR}/`))) {
    failures.push(`${SIGN_PAINTING_PAIR_ART_CARD_DIR}: a sign pair card sits outside its folder`);
  }
  if (signPaintingPairBytes > SIGN_PAINTING_PAIR_ART_CARDS_MAX_TOTAL_BYTES) {
    failures.push(`${SIGN_PAINTING_PAIR_ART_CARD_DIR}: the sign pair cards are ${(signPaintingPairBytes / 1024 / 1024).toFixed(2)}MiB, over the ${SIGN_PAINTING_PAIR_ART_CARDS_MAX_TOTAL_BYTES / 1024 / 1024}MiB ceiling`);
  }
} catch (error) {
  failures.push(`${SIGN_PAINTING_ART_CARD_DIR}: ${error instanceof Error ? error.message : 'missing card directory'}`);
}
try {
  const legacyRegistryBytes = await readFile(resolve(out, 'registry.png'));
  const legacyRegistryHash = createHash('sha256').update(legacyRegistryBytes).digest('hex');
  if (legacyRegistryHash !== legacyRegistryCardSha256) {
    failures.push('registry.png: legacy v2 card bytes changed; publish consumer renames under a new versioned URL');
  }
} catch {
  // validatePng reports the missing v2 card above.
}
await validatePng('share.png', { unique: false });
await validatePng(homepageCard, { unique: false });
await validateHomepageCard();
try {
  const fallbackBytes = await readFile(resolve(out, 'share.png'));
  const fallbackHash = createHash('sha256').update(fallbackBytes).digest('hex');
  if (!hashes.has(fallbackHash)) hashes.set(fallbackHash, 'share.png');
} catch {
  // validatePng reports the missing fallback above.
}

try {
  const manifest = JSON.parse(await readFile(resolve(out, 'manifest.json'), 'utf8'));
  if (manifest.schema !== 'zodiacs.og-cards.v1') failures.push('manifest.json: unsupported schema');
  if (manifest.width !== 1200 || manifest.height !== 630) failures.push('manifest.json: invalid dimensions');
  if (manifest.iconSource !== '/assets/zodiac-icons/128/{sign}.webp') {
    failures.push('manifest.json: canonical icon source drifted');
  }
  if (manifest.fallback !== HOME_ART_CARD) {
    failures.push('manifest.json: homepage fallback drifted');
  }
  if (JSON.stringify(manifest.requiredCards) !== JSON.stringify(expected)) {
    failures.push('manifest.json: required card list drifted; rerun npm run data:og');
  }
} catch (error) {
  failures.push(`manifest.json: ${error instanceof Error ? error.message : 'missing or invalid'}`);
}

const russianExpected = [...RU_OG_REQUIRED_CARDS];
for (const relativePath of russianExpected) await validatePng(`ru/${relativePath}`);

try {
  const inventory = await relativePngFiles(russianOut);
  if (JSON.stringify(inventory) !== JSON.stringify(russianExpected)) {
    failures.push(`ru: expected exactly ${russianExpected.length} PNGs; found ${inventory.length}`);
  }
} catch (error) {
  failures.push(`ru: ${error instanceof Error ? error.message : 'missing card directory'}`);
}

try {
  const manifest = JSON.parse(await readFile(resolve(russianOut, 'manifest.json'), 'utf8'));
  const expectedCopyDigest = createHash('sha256').update(RU_OG_COPY_DIGEST_INPUT).digest('hex');
  if (manifest.schema !== 'zodiacs.og-cards.v1') failures.push('ru/manifest.json: unsupported schema');
  if (manifest.locale !== 'ru') failures.push('ru/manifest.json: locale must be ru');
  if (manifest.width !== 1200 || manifest.height !== 630) failures.push('ru/manifest.json: invalid dimensions');
  if (manifest.iconSource !== '/assets/zodiac-icons/128/{sign}.webp') {
    failures.push('ru/manifest.json: canonical icon source drifted');
  }
  if (manifest.fallback !== '/assets/og/v2/ru/share.png') {
    failures.push('ru/manifest.json: localized fallback drifted');
  }
  if (manifest.copyDigest !== expectedCopyDigest) {
    failures.push('ru/manifest.json: deck copy digest drifted; rerun npm run data:og -- --only-ru');
  }
  if (JSON.stringify(manifest.requiredCards) !== JSON.stringify(russianExpected)) {
    failures.push('ru/manifest.json: required card list drifted; rerun npm run data:og -- --only-ru');
  }
  if (JSON.stringify(manifest.routeCards) !== JSON.stringify(RU_OG_ROUTE_CARDS)) {
    failures.push('ru/manifest.json: route-to-card mapping drifted; rerun npm run data:og -- --only-ru');
  }
} catch (error) {
  failures.push(`ru/manifest.json: ${error instanceof Error ? error.message : 'missing or invalid'}`);
}

let russianBytes = 0;
try {
  russianBytes = await directoryBytes(russianOut);
  // 700 to 720KiB on 2026-10-19 for the brand lockup, whose ring keeps its
  // twelve hues in an 8-bit palette on every card.
  if (russianBytes > 720 * 1024) {
    failures.push(`Russian OG family: ${(russianBytes / 1024).toFixed(1)}KiB exceeds the 720KiB budget`);
  }
} catch {
  // The missing Russian directory is reported by the inventory gate above.
}

const bundleBytes = await directoryBytes(out);
const bundleMb = bundleBytes / 1024 / 1024;
/* Ceiling raised 15 → 25MB for the Phase 5 completion: 500 People cards
   (~7.6MB) join the set. Documented in PLAN.md; no runtime cost — these
   are request-time social assets, never page-bundle bytes. Raised again to
   28MB on 2026-11-08, when the 127 event pages of 2028 to 2030 (~2.4MB, on
   the 16-colour palette) were published. */
if (bundleMb > 28) failures.push(`v2 asset bundle: ${bundleMb.toFixed(2)}MB exceeds the 28MB budget`);

if (failures.length) {
  console.error(`verify-og-cards: ${failures.length} failure(s)`);
  for (const failure of failures) console.error(`  - ${failure}`);
  process.exit(1);
}

console.log(`verify-og-cards: OK — homepage and fallback on the v8 hero art card, with the v8 chart twins and thesis art cards and the ${ART_PAGE_CARDS.length} single page art cards, with the ${replacedPageCards.length} cards they and the v10 cards replaced kept for shared links (${(artBytes / 1024 / 1024).toFixed(2)}MiB; the v2 cards kept for shared links), ${SIGN_PAINTING_ART_CARDS.length} v10 sign guide and horoscope art cards on the Vespro paintings (${(signPaintingBytes / 1024 / 1024).toFixed(2)}MiB of ${SIGN_PAINTING_ART_CARDS_MAX_TOTAL_BYTES / 1024 / 1024}MiB) and ${VESPRO_PAIR_ART_CARDS.length} v10 sign pair art cards on them (${(signPaintingPairBytes / 1024 / 1024).toFixed(2)}MiB of ${SIGN_PAINTING_PAIR_ART_CARDS_MAX_TOTAL_BYTES / 1024 / 1024}MiB), ${ART_FAMILIES.map((family) => `${family.cards.length} ${family.label} art cards (${(family.bytes / 1024 / 1024).toFixed(2)}MiB of ${family.ceiling / 1024 / 1024}MiB)`).join(', ')} and their ${LOCALIZED_ART_CARDS.length} Spanish, French, Italian, Portuguese and Russian cards, with the ${localizedCards.length - LOCALIZED_ART_CARDS.length} they replaced kept for shared links (${(localizedArtBytes / 1024 / 1024).toFixed(2)}MiB of ${LOCALIZED_ART_CARDS_MAX_TOTAL_BYTES / 1024 / 1024}MiB); Astrofolio on its evergreen Faces card, v6 (v5 and the seasonal v4 cards kept for shared links), and Terminal on v7 (v6 kept); ${expected.length} English + ${russianExpected.length} Russian unique page cards, all 1200x630 PNG; Russian family ${(russianBytes / 1024).toFixed(1)}KiB; v2 bundle ${bundleMb.toFixed(2)}MB`);

// Registry catalogue cards live outside the frozen v2 bundle. Keep their
// source, geometry, manifest, route metadata, and size contracts in the same
// production OG gate so a standard build cannot publish a stale family.
await import('./verify-registry-og.mjs');
