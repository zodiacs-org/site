/**
 * Share links for twelve assistant cards: a compatibility score, a date's
 * rating, a birthday, the sky calendar's next event, a horoscope (a day, a
 * week, a month or a year), chart twins, a famous chart, a life milestone,
 * the big three, the Chinese zodiac, an invitation to compare charts, Vedic signs
 * (src/lib/vedic-signs/share.ts), retrogrades, astrocartography and the personal day, and the
 * 2027 almanac's cover (src/lib/yearbook/share.ts). Each has
 * a page with the result's picture and a way to try it, the 1200×630
 * preview image link previews show, and a 1080×1920 picture to post as a story. They read only the link's checked query
 * string (src/lib/share-results.ts, src/ai-tools/share-links.ts) and the
 * site's own committed data (the birthday table, the sky calendar's events,
 * the published horoscopes and the famous-people directory); nothing is looked up elsewhere, stored or
 * logged, and every response is uncacheable and kept out of search. A card
 * that shows a forecast or a score prints its "Reading confidence NN%" label
 * (src/ai-tools/reading-confidence.ts), from the link's own value or, for a
 * Sun-sign horoscope, from the published reading. A compatibility or date link
 * made before the assistant tools stopped writing names (0.6.1) still opens, but
 * its names and place are dropped as soon as it is read (readCompatibilityShare,
 * readOccasionShare): no page, picture or link drawn from it carries them.
 *
 * Retired keys are also cleared from the address (retiredLinkRedirect): a link
 * that carries names (a, b, n), a place (p), a milestone's pass days (f, l) or
 * a Chinese zodiac year (y) is answered with a 303 to the same address without
 * them. A birthday's date link goes to the birthday page with the month and day
 * only; a baby's arrival or a coming of age goes to the occasion page, and their
 * pictures to the default share picture.
 */
import { CONTACT_CONFIDENCE_NOTE, READING_CONFIDENCE_FAQ, READING_CONFIDENCE_NOTE } from '../lib/reading-confidence-note.js';
import { CHATGPT_APP_URL, CHATGPT_NEW_TAB } from '../lib/chatgpt-app.mjs';
import { readFile } from 'node:fs/promises';
import { encode as encodeJpeg } from 'jpeg-js';
import { PNG } from 'pngjs';
import { h, type VNode } from 'preact';
import {
  DEFAULT_SHARE_IMAGE_PATH,
  exactArrayBuffer,
  htmlEscape,
  PRIVACY_HEADERS,
  requestOrigin,
  seeOther,
  writeNodeResponse,
} from './chart-preview.js';
import { BIRTH_OCCASIONS } from '../lib/occasions/saved-path.js';
import {
  bigThreeCardModel,
  type BigThreeCardModel,
  vedicSignsCardModel,
  type VedicSignsCardModel,
  birthdayCardModel,
  type BirthdayCardModel,
  chineseZodiacCardModel,
  type ChineseZodiacCardModel,
  inviteCardModel,
  type InviteCardModel,
  type PublishedMonths,
  type PublishedYears,
  chartTwinsCardModel,
  type ChartTwinsCardModel,
  famousChartCardModel,
  type FamousChartCardModel,
  type IndexedPerson,
  milestoneCardModel,
  type MilestoneCardModel,
  retrogradeForYouCardModel,
  type RetrogradeForYouCardModel,
  type BirthdayDay,
  type FamousBirthday,
  famousBirthdays,
  compatibilityCardModel,
  type CompatibilityCardModel,
  horoscopeCardModel,
  type HoroscopeCardModel,
  occasionCardModel,
  type OccasionCardModel,
  type PreviewSign,
  yourDayCardModel,
  type YourDayCardModel,
  skyCalendarCardModel,
  type SkyCalendarCardModel,
  type SkyData,
  type SkyEvent,
  skyEvents,
} from './result-preview-model.js';
import { HUES } from './chart-preview-model.js';
import { YEAR_SCORE_SHARE_IMAGE_PATH, YEAR_SCORE_SHARE_KEYS, YEAR_SCORE_SHARE_PATH, parseYearScoreShare, yearScoreQuery, type YearScoreShare } from '../lib/year-score/share.js';
import { figureTierSummary, scoreTier } from '../lib/year-score/tier.js';
import {
  YEARBOOK_COVER_SHARE_IMAGE_PATH,
  YEARBOOK_COVER_SHARE_KEYS,
  YEARBOOK_COVER_SHARE_PATH,
  YEARBOOK_COVER_SHARE_STORY_PATH,
  parseYearbookCoverShare,
  yearbookCoverBasis,
  yearbookCoverCleanQuery,
  yearbookCoverQuery,
  yearbookCoverSignsLine,
  type YearbookCoverShare,
} from '../lib/yearbook/share.js';
import { readingConfidenceText } from '../ai-tools/reading-confidence.js';
import { PLATE, horizonLean, plateEclipses, plateLoops, platePaces, plateRays, plateSkyMarks, type PlateSkyMarks } from '../lib/yearbook/emblem.js';
import { ALMANAC_PATH, MONTH_NAMES, MONTH_SEASON_SIGNS } from '../lib/yearbook/edition.js';
import { splinePath } from '../lib/yearbook/sky-marks.js';
import { ALMANAC_WORDS } from '../lib/yearbook/copy.js';
import type { EclipseRecord } from '../lib/upcoming.js';
import type { SkyRetrograde } from '../lib/year-sky/general.js';
import { FIGURE_NOTE } from '../lib/year-score/people.js';
import { figureYearScore } from './year-score-figure.js';
import { BIRTHDAY_TRADITIONS_NOTE, BIRTHDAY_REPORT_SHARE_IMAGE_PATH, BIRTHDAY_REPORT_SHARE_KEYS, BIRTHDAY_REPORT_SHARE_PATH, birthdayReportQuery, parseBirthdayReportShare, type BirthdayReportShare } from '../lib/birthday-report/share.js';
import { MAJOR_ARCANA, cardTitle } from '../lib/tarot/year-card.js';
import { SOLAR_RETURN_SHARE_IMAGE_PATH, SOLAR_RETURN_SHARE_KEYS, SOLAR_RETURN_SHARE_PATH, parseSolarReturnShare, solarReturnQuery, type SolarReturnShare } from '../lib/solar-return/share.js';
import { ASTROCARTOGRAPHY_SHARE_IMAGE_PATH, ASTROCARTOGRAPHY_SHARE_KEYS, ASTROCARTOGRAPHY_SHARE_PATH, ASTROCARTOGRAPHY_SHARE_STORY_PATH, astrocartographyCleanQuery, astrocartographyQuery, parseAstrocartographyShare, type AstrocartographyShare } from '../lib/astrocartography/share.js';
import { ACG_CONFIDENCE_TEXT, ANGLE_LABEL, ANGLE_NAME, angleArea, lineMeaning } from '../lib/astrocartography/meanings.js';
import type { AcgBody } from '../lib/astrocartography/lines.js';
import {
  VEDIC_SIGNS_PAGE_PATH,
  VEDIC_SIGNS_SHARE_IMAGE_PATH,
  VEDIC_SIGNS_SHARE_KEYS,
  VEDIC_SIGNS_SHARE_PATH,
  VEDIC_SIGNS_SHARE_STORY_PATH,
  parseVedicSignsShare,
  vedicSignsCleanQuery,
  vedicSignsQuery,
} from '../lib/vedic-signs/share.js';
import {
  YOUR_DAY_PAGE_PATH,
  YOUR_DAY_SHARE_IMAGE_PATH,
  YOUR_DAY_SHARE_KEYS,
  YOUR_DAY_SHARE_PATH,
  YOUR_DAY_SHARE_STORY_PATH,
  parseYourDayShare,
  yourDayCleanQuery,
  yourDayQuery,
} from '../lib/personal-day/share.js';
import {
  BIG_THREE_SHARE_IMAGE_PATH,
  BIG_THREE_SHARE_KEYS,
  BIG_THREE_SHARE_PATH,
  bigThreeQuery,
  CHINESE_ZODIAC_SHARE_IMAGE_PATH,
  CHINESE_ZODIAC_SHARE_KEYS,
  CHINESE_ZODIAC_SHARE_PATH,
  chineseZodiacQuery,
  INVITE_SHARE_IMAGE_PATH,
  INVITE_SHARE_KEYS,
  INVITE_SHARE_PATH,
  inviteQuery,
  parseBigThreeShare,
  parseChineseZodiacShare,
  parseInviteShare,
  type HoroscopeShare,
  BIRTHDAY_SHARE_IMAGE_PATH,
  BIRTHDAY_SHARE_KEYS,
  BIRTHDAY_SHARE_PATH,
  type BirthdayShare,
  birthdayQuery,
  CHART_TWINS_SHARE_IMAGE_PATH,
  CHART_TWINS_SHARE_KEYS,
  CHART_TWINS_SHARE_PATH,
  chartTwinsQuery,
  FAMOUS_CHART_SHARE_IMAGE_PATH,
  FAMOUS_CHART_SHARE_KEYS,
  FAMOUS_CHART_SHARE_PATH,
  famousChartQuery,
  MILESTONE_SHARE_IMAGE_PATH,
  MILESTONE_SHARE_KEYS,
  MILESTONE_SHARE_PATH,
  milestoneQuery,
  parseChartTwinsShare,
  parseFamousChartShare,
  parseMilestoneShare,
  HOROSCOPE_SHARE_IMAGE_PATH,
  HOROSCOPE_SHARE_KEYS,
  HOROSCOPE_SHARE_PATH,
  horoscopeQuery,
  parseBirthdayShare,
  parseHoroscopeShare,
  parseSkyCalendarShare,
  SKY_CALENDAR_SHARE_IMAGE_PATH,
  SKY_CALENDAR_SHARE_KEYS,
  SKY_CALENDAR_SHARE_PATH,
  skyCalendarQuery,
} from '../ai-tools/share-links.js';
import {
  RETROGRADE_FOR_YOU_PAGE_PATH,
  RETROGRADE_FOR_YOU_SHARE_IMAGE_PATH,
  RETROGRADE_FOR_YOU_SHARE_KEYS,
  RETROGRADE_FOR_YOU_SHARE_PATH,
  RETROGRADE_FOR_YOU_SHARE_STORY_PATH,
  parseRetrogradeForYouShare,
  retrogradeForYouCleanQuery,
  retrogradeForYouQuery,
  type RetrogradeForYouShare,
} from '../lib/retrograde-for-you/share.js';
import { HOROSCOPE_DISCLOSURE } from '../ai-tools/horoscope/reading.js';
import { horoscopeLandingHtml } from './horoscope-landing.js';
import type { HoroscopeWindow } from '../ai-tools/horoscope/window.js';
import { LOCKUP_SIZE, tiltedRingSvg } from '../lib/brand-lockup.mjs';
import { lockupImage } from './brand-lockup-image.js';
import {
  COMPATIBILITY_SHARE_IMAGE_PATH,
  COMPATIBILITY_SHARE_KEYS,
  COMPATIBILITY_SHARE_PATH,
  compatibilityQuery,
  OCCASION_SHARE_IMAGE_PATH,
  OCCASION_SHARE_KEYS,
  OCCASION_SHARE_PATH,
  occasionQuery,
  parseCompatibilityShare,
  parseOccasionShare,
  type CompatibilityShare,
  type OccasionShare,
  type ShareSign,
} from '../lib/share-results.js';

/**
 * A compatibility link as the server reads it: the first names an older link carries in a and b are dropped, so no
 * page, picture, story or link made from it shows them. The keys stay readable, so that link still opens.
 */
export function readCompatibilityShare(params: URLSearchParams): CompatibilityShare | null {
  const share = parseCompatibilityShare(params);
  return share && { ...share, a: null, b: null };
}

/** A date's link as the server reads it: an older link's names (n) and place (p) are dropped, as above. */
export function readOccasionShare(params: URLSearchParams): OccasionShare | null {
  const share = parseOccasionShare(params);
  return share && { ...share, names: null, place: null };
}

/** The query keys each family of share links no longer keeps: read, then cleared from the address. */
export const RETIRED_SHARE_KEYS = Object.freeze({
  compatibility: Object.freeze(['a', 'b']),
  occasion: Object.freeze(['n', 'p']),
  milestone: Object.freeze(['f', 'l']),
  'chinese-zodiac': Object.freeze(['y']),
} as const);
export type RetiredShareFamily = keyof typeof RETIRED_SHARE_KEYS;

const BIRTH_DATE_RE = /^\d{4}-(\d{2})-(\d{2})$/u;

/**
 * The answer to a share link that still carries a retired detail, or null when
 * it carries none: a 303 that clears it from the address. `picture` is the
 * family's image or story route.
 */
export function retiredLinkRedirect(family: RetiredShareFamily, url: URL, picture: boolean): Response | null {
  if (family === 'occasion') {
    // Every value is read, so a repeated key cannot hide a birth occasion or its date behind another.
    const occasions = url.searchParams.getAll('o');
    if (occasions.some((occasion) => BIRTH_OCCASIONS.has(occasion))) {
      if (picture) return seeOther(`${url.origin}${DEFAULT_SHARE_IMAGE_PATH}`);
      const day = occasions.includes('birthday')
        ? url.searchParams.getAll('d').map((value) => BIRTH_DATE_RE.exec(value)).find(Boolean) ?? null
        : null;
      return seeOther(day ? `${url.origin}${BIRTHDAY_SHARE_PATH}?d=${day[1]}-${day[2]}` : `${url.origin}${OCCASION_SHARE_PATH}`);
    }
  }
  const retired: readonly string[] = RETIRED_SHARE_KEYS[family];
  if (![...url.searchParams.keys()].some((key) => retired.includes(key))) return null;
  const kept = new URLSearchParams();
  for (const [key, value] of url.searchParams) if (!retired.includes(key)) kept.append(key, value);
  const query = kept.toString();
  return seeOther(`${url.origin}${url.pathname}${query ? `?${query}` : ''}`);
}

const retiredFor = (family: RetiredShareFamily, request: Request, picture: boolean) => retiredLinkRedirect(family, new URL(request.url), picture);

export const RESULT_SHARE_ROUTE_KEY = '__zodiacs_share';
export const RESULT_SHARE_ROUTES = [
  'compatibility-link', 'compatibility-image', 'occasion-link', 'occasion-image',
  'birthday-link', 'birthday-image', 'sky-calendar-link', 'sky-calendar-image', 'horoscope-link', 'horoscope-image',
  'compatibility-story', 'occasion-story', 'birthday-story', 'sky-calendar-story', 'horoscope-story',
  'chart-twins-link', 'chart-twins-image', 'chart-twins-story', 'famous-chart-link', 'famous-chart-image', 'famous-chart-story',
  'milestone-link', 'milestone-image', 'milestone-story',
  'big-three-link', 'big-three-image', 'big-three-story', 'chinese-zodiac-link', 'chinese-zodiac-image', 'chinese-zodiac-story',
  'invite-link', 'invite-image', 'invite-story',
  'year-score-link', 'year-score-image',
  'birthday-report-link', 'birthday-report-image',
  'solar-return-link', 'solar-return-image',
  'astrocartography-link', 'astrocartography-image', 'astrocartography-story',
  'vedic-signs-link', 'vedic-signs-image', 'vedic-signs-story',
  'retrograde-for-you-link', 'retrograde-for-you-image', 'retrograde-for-you-story',
  'your-day-link', 'your-day-image', 'your-day-story',
  'yearbook-cover-link', 'yearbook-cover-image', 'yearbook-cover-story',
] as const;
export type ResultShareRoute = typeof RESULT_SHARE_ROUTES[number];

/** The story pictures: the same share query, at 1080×1920. */
export const COMPATIBILITY_SHARE_STORY_PATH = '/api/og/compatibility-story';
export const OCCASION_SHARE_STORY_PATH = '/api/og/occasion-story';
export const BIRTHDAY_SHARE_STORY_PATH = '/api/og/birthday-story';
export const SKY_CALENDAR_SHARE_STORY_PATH = '/api/og/sky-calendar-story';
export const HOROSCOPE_SHARE_STORY_PATH = '/api/og/horoscope-story';
export const CHART_TWINS_SHARE_STORY_PATH = '/api/og/chart-twins-story';
export const FAMOUS_CHART_SHARE_STORY_PATH = '/api/og/famous-chart-story';
export const MILESTONE_SHARE_STORY_PATH = '/api/og/milestone-story';
export const BIG_THREE_SHARE_STORY_PATH = '/api/og/big-three-story';
export const CHINESE_ZODIAC_SHARE_STORY_PATH = '/api/og/chinese-zodiac-story';
export const INVITE_SHARE_STORY_PATH = '/api/og/invite-story';

/**
 * Keys a birthday report link must never carry, refused rather than skipped like fbclid. The Personal Year (py)
 * left the link (ZOD-24): with the Sun sign and the card it narrows the birth date further.
 */
const BIRTHDAY_REPORT_REFUSED_SHARE_KEYS: readonly string[] = Object.freeze(['py']);

/** An image route takes only its own keys, each once; a page skips the ones it does not use. */
const isPictureRoute = (route: ResultShareRoute) => route.endsWith('-image') || route.endsWith('-story');

const VOID = '#060709';
const INK = '#EEF1F7';
const INK_SOFT = '#C6CCDA';
const MUTED = '#8E96AB';
const HAIRLINE = 'rgba(198,204,218,0.16)';
// The dark assistant card's muted ink (DESIGN.md, "Assistant cards").
const CARD_MUTED = '#A0A8BA';

// ── Assets ───────────────────────────────────────────────────────────

type FontSet = [ArrayBuffer, ArrayBuffer, ArrayBuffer, ArrayBuffer, ArrayBuffer, ArrayBuffer];
let fonts: Promise<FontSet> | null = null;

function prepareFonts(): Promise<FontSet> {
  if (fonts) return fonts;
  const pending = Promise.all([
    readFile(new URL('../../node_modules/@vercel/og/dist/noto-sans-v27-latin-regular.ttf', import.meta.url)),
    readFile(new URL('../../node_modules/@fontsource/eb-garamond/files/eb-garamond-latin-500-normal.woff', import.meta.url)),
    readFile(new URL('../../node_modules/@fontsource/eb-garamond/files/eb-garamond-latin-ext-500-normal.woff', import.meta.url)),
    readFile(new URL('../../node_modules/@fontsource/eb-garamond/files/eb-garamond-latin-400-italic.woff', import.meta.url)),
    // The brand lockup's capitals are the regular weight.
    readFile(new URL('../../node_modules/@fontsource/eb-garamond/files/eb-garamond-latin-400-normal.woff', import.meta.url)),
    // A share link's names may be Cyrillic (src/lib/share-results.ts); they are set in the display weight.
    readFile(new URL('../../node_modules/@fontsource/eb-garamond/files/eb-garamond-cyrillic-500-normal.woff', import.meta.url)),
  ]).then((files) => files.map((bytes) => exactArrayBuffer(bytes)) as FontSet);
  fonts = pending;
  void pending.catch(() => { if (fonts === pending) fonts = null; });
  return pending;
}

// The site's pastel sign discs at 128px (scripts/build-icons.mjs: centred, one visible size), drawn at 64.
// One literal address per sign, so the deployment's file tracing packs all twelve discs.
const DISC_FILES: Readonly<Record<ShareSign, URL>> = {
  aries: new URL('../../public/assets/zodiac-icons/128/aries.png', import.meta.url),
  taurus: new URL('../../public/assets/zodiac-icons/128/taurus.png', import.meta.url),
  gemini: new URL('../../public/assets/zodiac-icons/128/gemini.png', import.meta.url),
  cancer: new URL('../../public/assets/zodiac-icons/128/cancer.png', import.meta.url),
  leo: new URL('../../public/assets/zodiac-icons/128/leo.png', import.meta.url),
  virgo: new URL('../../public/assets/zodiac-icons/128/virgo.png', import.meta.url),
  libra: new URL('../../public/assets/zodiac-icons/128/libra.png', import.meta.url),
  scorpio: new URL('../../public/assets/zodiac-icons/128/scorpio.png', import.meta.url),
  sagittarius: new URL('../../public/assets/zodiac-icons/128/sagittarius.png', import.meta.url),
  capricorn: new URL('../../public/assets/zodiac-icons/128/capricorn.png', import.meta.url),
  aquarius: new URL('../../public/assets/zodiac-icons/128/aquarius.png', import.meta.url),
  pisces: new URL('../../public/assets/zodiac-icons/128/pisces.png', import.meta.url),
};
const discs = new Map<ShareSign, Promise<string>>();

function disc(slug: ShareSign): Promise<string> {
  const known = discs.get(slug);
  if (known) return known;
  const pending = readFile(DISC_FILES[slug]).then((bytes) => `data:image/png;base64,${bytes.toString('base64')}`);
  discs.set(slug, pending);
  void pending.catch(() => { if (discs.get(slug) === pending) discs.delete(slug); });
  return pending;
}

async function discImages(signs: readonly PreviewSign[]): Promise<Map<ShareSign, string>> {
  const slugs = [...new Set(signs.map((sign) => sign.slug).filter((slug): slug is ShareSign => slug !== null))];
  return new Map(await Promise.all(slugs.map(async (slug) => [slug, await disc(slug)] as const)));
}

// The cards' hero art at its largest (scripts/build-card-art.mjs): most pieces
// at 1200px, as JPEG because the renderer cannot decode WebP, with the cards' dimming of the dark art
// (saturate .92, brightness .86) already in the file. Every piece is 3:2 but the twelve Chinese zodiac
// animals (public/assets/art/chinese-zodiac/), which keep their 16:9 at 1600px and are drawn around
// where the animal stands (CHINESE_FOCUS).
// One literal address per piece, so the deployment's file tracing packs them all.
export type ChineseArt = `chinese-${'rat' | 'ox' | 'tiger' | 'rabbit' | 'dragon' | 'snake' | 'horse' | 'goat' | 'monkey' | 'rooster' | 'dog' | 'pig'}`;
/** The cards' own pieces: photographs and chart wheels since 0.7.0 (scripts/build-card-art.mjs --photo-share). */
export type ShareArt = ShareSign | 'photo-wedding' | 'photo-sky-calendar' | 'photo-chart-twins' | 'photo-milestones' | 'photo-retrograde' | 'photo-mercury-retrograde' | ChineseArt;
const ART_FILES: Readonly<Record<ShareArt, URL>> = {
  aries: new URL('../../public/assets/card-art/share/aries-1200.jpg', import.meta.url),
  taurus: new URL('../../public/assets/card-art/share/taurus-1200.jpg', import.meta.url),
  gemini: new URL('../../public/assets/card-art/share/gemini-1200.jpg', import.meta.url),
  cancer: new URL('../../public/assets/card-art/share/cancer-1200.jpg', import.meta.url),
  leo: new URL('../../public/assets/card-art/share/leo-1200.jpg', import.meta.url),
  virgo: new URL('../../public/assets/card-art/share/virgo-1200.jpg', import.meta.url),
  libra: new URL('../../public/assets/card-art/share/libra-1200.jpg', import.meta.url),
  scorpio: new URL('../../public/assets/card-art/share/scorpio-1200.jpg', import.meta.url),
  sagittarius: new URL('../../public/assets/card-art/share/sagittarius-1200.jpg', import.meta.url),
  capricorn: new URL('../../public/assets/card-art/share/capricorn-1200.jpg', import.meta.url),
  aquarius: new URL('../../public/assets/card-art/share/aquarius-1200.jpg', import.meta.url),
  pisces: new URL('../../public/assets/card-art/share/pisces-1200.jpg', import.meta.url),
  'photo-wedding': new URL('../../public/assets/card-art/share/photo-wedding-1200.jpg', import.meta.url),
  'photo-sky-calendar': new URL('../../public/assets/card-art/share/photo-sky-calendar-1200.jpg', import.meta.url),
  'photo-chart-twins': new URL('../../public/assets/card-art/share/photo-chart-twins-1200.jpg', import.meta.url),
  'photo-milestones': new URL('../../public/assets/card-art/share/photo-milestones-1200.jpg', import.meta.url),
  'photo-retrograde': new URL('../../public/assets/card-art/share/photo-retrograde-1200.jpg', import.meta.url),
  'photo-mercury-retrograde': new URL('../../public/assets/card-art/share/photo-mercury-retrograde-1200.jpg', import.meta.url),
  'chinese-rat': new URL('../../public/assets/card-art/share/chinese-rat-1600.jpg', import.meta.url),
  'chinese-ox': new URL('../../public/assets/card-art/share/chinese-ox-1600.jpg', import.meta.url),
  'chinese-tiger': new URL('../../public/assets/card-art/share/chinese-tiger-1600.jpg', import.meta.url),
  'chinese-rabbit': new URL('../../public/assets/card-art/share/chinese-rabbit-1600.jpg', import.meta.url),
  'chinese-dragon': new URL('../../public/assets/card-art/share/chinese-dragon-1600.jpg', import.meta.url),
  'chinese-snake': new URL('../../public/assets/card-art/share/chinese-snake-1600.jpg', import.meta.url),
  'chinese-horse': new URL('../../public/assets/card-art/share/chinese-horse-1600.jpg', import.meta.url),
  'chinese-goat': new URL('../../public/assets/card-art/share/chinese-goat-1600.jpg', import.meta.url),
  'chinese-monkey': new URL('../../public/assets/card-art/share/chinese-monkey-1600.jpg', import.meta.url),
  'chinese-rooster': new URL('../../public/assets/card-art/share/chinese-rooster-1600.jpg', import.meta.url),
  'chinese-dog': new URL('../../public/assets/card-art/share/chinese-dog-1600.jpg', import.meta.url),
  'chinese-pig': new URL('../../public/assets/card-art/share/chinese-pig-1600.jpg', import.meta.url),
};

/**
 * Where each animal stands across its 16:9 piece, from 0 at the left edge to 1 at the right: the card's plate and
 * the story's band bring that point as near their middle as the piece allows, so an animal drawn at one side of its
 * piece is still shown whole.
 */
export const CHINESE_FOCUS: Readonly<Record<string, number>> = {
  rat: 0.68, ox: 0.5, tiger: 0.46, rabbit: 0.25, dragon: 0.63, snake: 0.47,
  horse: 0.72, goat: 0.52, monkey: 0.3, rooster: 0.24, dog: 0.55, pig: 0.4,
};
const arts = new Map<ShareArt, Promise<string>>();

function artImage(key: ShareArt): Promise<string> {
  const known = arts.get(key);
  if (known) return known;
  const pending = readFile(ART_FILES[key]).then((bytes) => `data:image/jpeg;base64,${bytes.toString('base64')}`);
  arts.set(key, pending);
  void pending.catch(() => { if (arts.get(key) === pending) arts.delete(key); });
  return pending;
}

// ── The site's own data, read once per instance ──────────────────────
// One literal address per file, so the deployment's file tracing packs them.

interface ShareData {
  birthdays: Readonly<Record<string, BirthdayDay>>;
  /** The first famous person born on each month and day ("05-04"). */
  famous: ReadonlyMap<string, FamousBirthday>;
  skyEvents: readonly SkyEvent[];
  horoscopes: Pick<HoroscopeWindow, 'editions'>;
  /** The people the site publishes, for chart twins and a famous chart. */
  people: readonly IndexedPerson[];
}
let shareData: Promise<ShareData> | null = null;

function readJson<T>(url: URL): Promise<T> {
  return readFile(url, 'utf8').then((text) => JSON.parse(text) as T);
}

function loadShareData(): Promise<ShareData> {
  if (shareData) return shareData;
  const pending = Promise.all([
    readJson<{ days: Record<string, BirthdayDay> }>(new URL('../data/birthdays.json', import.meta.url)),
    readJson<Pick<SkyData, 'moons' | 'retrogrades'>>(new URL('../data/sky.json', import.meta.url)),
    readJson<{ eclipses: SkyData['eclipses'] }>(new URL('../data/eclipses.json', import.meta.url)),
    readJson<Pick<HoroscopeWindow, 'editions'>>(new URL('../data/horoscope-window.json', import.meta.url)),
    // The people the site publishes, as the AI tools index them (scripts/build-ai-people.mjs).
    readJson<{ people: (Parameters<typeof famousBirthdays>[0][number] & IndexedPerson)[] }>(new URL('../ai-tools/features/people-index.json', import.meta.url)),
  ]).then(([birthdays, sky, eclipses, horoscopes, people]) => ({
    birthdays: birthdays.days,
    famous: famousBirthdays(people.people),
    skyEvents: skyEvents({ moons: sky.moons, retrogrades: sky.retrogrades, eclipses: eclipses.eclipses }),
    horoscopes: { editions: horoscopes.editions },
    people: people.people,
  }));
  shareData = pending;
  void pending.catch(() => { if (shareData === pending) shareData = null; });
  return pending;
}

/** The published monthly and yearly readings, read only when a month's or year's horoscope is asked for. */
interface PeriodData { months: PublishedMonths; years: PublishedYears }
let periodData: Promise<PeriodData> | null = null;

function loadPeriodData(): Promise<PeriodData> {
  if (periodData) return periodData;
  const pending = Promise.all([
    readJson<PublishedMonths>(new URL('../data/horoscope-months.json', import.meta.url)),
    readJson<PublishedYears>(new URL('../data/horoscope-program.json', import.meta.url)),
  ]).then(([months, program]) => ({
    months: { months: months.months },
    // Only the yearly readings; the program's daily surfaces are the window's to share.
    years: { signs: program.signs.map((entry) => ({ sign: entry.sign, readings: Object.fromEntries(Object.entries(entry.readings).filter(([surface]) => surface.startsWith('yearly-'))) })) },
  }));
  periodData = pending;
  void pending.catch(() => { if (periodData === pending) periodData = null; });
  return pending;
}

/**
 * The 2027 sky everyone shares, as the almanac's plate marks it: the year's
 * eclipses and Mercury's retrogrades, from the committed tables, read only when
 * a cover card is drawn. The page moves each station to NASA's instant, a few
 * minutes at most, which the plate cannot show.
 */
let almanacMarks: Promise<PlateSkyMarks> | null = null;

function loadAlmanacMarks(): Promise<PlateSkyMarks> {
  if (almanacMarks) return almanacMarks;
  const pending = Promise.all([
    readJson<{ eclipses: EclipseRecord[] }>(new URL('../data/eclipses.json', import.meta.url)),
    readJson<{ retrogrades: SkyRetrograde[] }>(new URL('../data/sky.json', import.meta.url)),
  ]).then(([eclipses, sky]) => plateSkyMarks(eclipses.eclipses, sky.retrogrades));
  almanacMarks = pending;
  void pending.catch(() => { if (almanacMarks === pending) almanacMarks = null; });
  return pending;
}

/** A horoscope's model from the site's data: the window for a day or week, the published readings for a month or year. */
async function horoscopeModel(share: HoroscopeShare): Promise<HoroscopeCardModel | null | 'unavailable'> {
  const data = await loadShareData().catch(() => null);
  if (!data) return 'unavailable';
  if (share.period !== 'month' && share.period !== 'year') return horoscopeCardModel(share, data.horoscopes);
  const periods = await loadPeriodData().catch(() => null);
  if (!periods) return 'unavailable';
  return horoscopeCardModel(share, data.horoscopes, { ...periods, now: new Date() });
}

/** A compatibility image shows both Sun signs' panels; a date's shows the wedding piece or the Sun sign's panel. */
export function compatibilityArt(share: { aSun: ShareSign | null; bSun: ShareSign | null }): ShareArt[] {
  const signs = [share.aSun, share.bSun].filter((slug): slug is ShareSign => slug !== null);
  return signs.length > 0 ? signs : ['photo-sky-calendar'];
}
export function occasionArt(share: { occasion: string; sun: ShareSign | null }): ShareArt[] {
  return [share.occasion === 'wedding' || share.occasion === 'anniversary' ? 'photo-wedding' : share.sun ?? 'photo-sky-calendar'];
}
/** Mercury's retrograde shows the owner's picture of Mercury, as the assistant cards do; Venus's and Mars's keep the retrograde loop. */
export function retrogradeForYouArt(share: Pick<RetrogradeForYouShare, 'planet'>): ShareArt[] {
  return [share.planet === 'mercury' ? 'photo-mercury-retrograde' : 'photo-retrograde'];
}

// ── Cards ────────────────────────────────────────────────────────────
//
// The share image is the card's keepsake, as the owner picked on 2026-10-18
// (direction C): the hero art across the whole picture, shaded from the left
// so the words sit on its darkest side; the nameplate top left; the pastel
// sign discs, the kicker, the title and one line with the score bottom left.

const WIDTH = 1200;
const HEIGHT = 630;
const SERIF = 'EB Garamond, EB Garamond Ext, EB Garamond Cyrillic';
const TEXT_WIDTH = 620;

/**
 * The brand lockup (DESIGN.md, "Brand Lockup") at 20px, top left, drawn by
 * the site's one image lockup: the tilted twelve-dot mark and ZODIACS · ORG,
 * with the dot in the cards' muted ink so it holds on the art.
 */
function nameplate(front: ShareSign | null) {
  return h('div', { style: { display: 'flex', position: 'absolute', left: '64px', top: '56px' } },
    lockupImage(LOCKUP_SIZE.image, { name: INK, dot: CARD_MUTED, tld: INK_SOFT }, front));
}

/** One panel of art, filling its box the way the cards' `object-fit: cover` does, held 46% of the way down, mirrored when asked. */
function artPanel(src: string, left: number, width: number, flip: boolean) {
  const fitsWidth = width / HEIGHT > 3 / 2;
  const w = Math.round(fitsWidth ? width : (HEIGHT * 3) / 2);
  const height = Math.round(fitsWidth ? (width * 2) / 3 : HEIGHT);
  return h('div', { style: { display: 'flex', position: 'absolute', left: `${left}px`, top: '0px', width: `${width}px`, height: `${HEIGHT}px`, overflow: 'hidden' } },
    h('img', { src, width: w, height, style: {
      position: 'absolute', left: `${Math.round((width - w) / 2)}px`, top: `${Math.round((HEIGHT - height) * 0.46)}px`, width: `${w}px`, height: `${height}px`,
      ...(flip ? { transform: 'scaleX(-1)' } : {}),
    } }));
}

/** A piecewise-linear ramp through [position, value] stops, held flat beyond the ends. */
function ramp(t: number, stops: readonly (readonly [number, number])[]): number {
  if (t <= stops[0][0]) return stops[0][1];
  for (let index = 1; index < stops.length; index += 1) {
    const [t1, v1] = stops[index];
    if (t <= t1) {
      const [t0, v0] = stops[index - 1];
      return v0 + ((t - t0) / (t1 - t0)) * (v1 - v0);
    }
  }
  return stops[stops.length - 1][1];
}

const VIGNETTE: readonly (readonly [number, number])[] = [[0.38, 0], [0.7, 0.38], [1, 0.78]];
const SHADE: readonly (readonly [number, number])[] = [[0, 0.94], [0.42, 0.72], [0.75, 0.1]];
const overlays = new Map<boolean, string>();

/**
 * The darkening over the art, in the void's colour: the cards' oval
 * vignette on each panel (clear to 38% of an oval 46% of the panel wide and
 * 52% high, .38 at 70%, .78 at its edge and beyond), for a pair the soft
 * seam where the two panels meet (each fades a seventh of its width into
 * the ground), and over everything the shade from the left that the words
 * sit on (.94 at the edge, .72 at 42% of the width, .1 from three quarters
 * on). Layers of one colour stack into one layer exactly, so it is worked
 * out once per layout and drawn as a single image: the renderer drops the
 * alpha of a CSS radial gradient, and one image draws faster than four
 * layers.
 */
function overlay(pair: boolean): string {
  const known = overlays.get(pair);
  if (known) return known;
  const png = new PNG({ width: WIDTH, height: HEIGHT });
  const half = WIDTH / 2;
  const seam = half * 0.14;
  for (let y = 0; y < HEIGHT; y += 1) {
    for (let x = 0; x < WIDTH; x += 1) {
      const px = x + 0.5;
      const py = y + 0.5;
      const [left, width, spotX, spotY] = pair ? [px < half ? 0 : half, half, 0.52, 0.5] : [0, WIDTH, 0.5, 0.52];
      const oval = Math.hypot((px - left - spotX * width) / (0.46 * width), (py - spotY * HEIGHT) / (0.52 * HEIGHT));
      let clear = 1 - ramp(oval, VIGNETTE);
      if (pair) clear *= Math.min(1, Math.abs(px - half) / seam);
      clear *= 1 - ramp(px / WIDTH, SHADE);
      const at = (y * WIDTH + x) * 4;
      // The void, #060709.
      png.data[at] = 6;
      png.data[at + 1] = 7;
      png.data[at + 2] = 9;
      png.data[at + 3] = Math.round((1 - clear) * 255);
    }
  }
  const src = `data:image/png;base64,${PNG.sync.write(png).toString('base64')}`;
  overlays.set(pair, src);
  return src;
}

/** The art across the whole picture: one piece, or two sign panels side by side, the left one mirrored so the two figures face each other. */
function artLayer(images: string[]) {
  const half = WIDTH / 2;
  const pair = images.length === 2;
  return [
    ...(pair ? [artPanel(images[0], 0, half, true), artPanel(images[1], half, half, false)] : [artPanel(images[0], 0, WIDTH, false)]),
    h('img', { src: overlay(pair), width: WIDTH, height: HEIGHT, style: { position: 'absolute', left: '0px', top: '0px', width: `${WIDTH}px`, height: `${HEIGHT}px` } }),
  ];
}

/** The pastel discs of the signs a card is about, each once, with no outline. */
function discRow(signs: readonly PreviewSign[], images: Map<ShareSign, string>) {
  const sources = [...new Set(signs.map((sign) => (sign.slug ? images.get(sign.slug) : undefined)).filter((src): src is string => !!src))];
  return sources.length === 0 ? [] : [h('div', { style: { display: 'flex', marginBottom: '18px' } },
    ...sources.map((src, index) => h('img', { src, width: 64, height: 64, style: { width: '64px', height: '64px', marginLeft: index === 0 ? '0px' : '8px' } })))];
}

/** A display size that keeps the longest line inside the column. */
function fit(lines: string[], width: number, max: number, min: number): number {
  const longest = Math.max(...lines.map((line) => line.length));
  return Math.max(min, Math.min(max, Math.floor(width / (longest * 0.5))));
}

const titleLine = (text: string, size: number) => h('div', { style: { display: 'flex', fontFamily: SERIF, fontWeight: 500, fontSize: size, lineHeight: 1.03, color: INK } }, text);

/** A forecast's or score's "Reading confidence NN%", set small under its line in the cards' muted ink. */
const confidenceLine = (label: string | null | undefined, size = 24, marginTop = 12) => (label
  ? [h('div', { style: { display: 'flex', fontSize: size, lineHeight: 1.3, color: CARD_MUTED, marginTop: `${marginTop}px`, letterSpacing: '0.01em' } }, label)]
  : []);

/** The words at the bottom left: the discs, the kicker in the card's hue, the title, the score in a line, and the reading's confidence under it. */
function words(parts: { discs: VNode<any>[]; kicker: string; hue: string; title: VNode<any>[]; line: string | VNode<any>[]; confidence?: string | null }) {
  return h('div', { style: { display: 'flex', flexDirection: 'column', position: 'absolute', left: '64px', bottom: '64px', width: `${TEXT_WIDTH}px` } },
    ...parts.discs,
    h('div', { style: { display: 'flex', fontFamily: SERIF, fontStyle: 'italic', fontWeight: 400, fontSize: 30, lineHeight: 1.25, color: parts.hue } }, parts.kicker),
    ...parts.title,
    h('div', { style: { display: 'flex', fontSize: 28, lineHeight: 1.32, color: INK_SOFT, marginTop: '18px', maxWidth: '600px', textWrap: 'balance' } }, ...(typeof parts.line === 'string' ? [parts.line] : parts.line)),
    ...confidenceLine(parts.confidence));
}

/**
 * A line whose first word ends in a comma, as two runs: the renderer kerns
 * "r," when it draws a word but not when it measures it, which leaves a wide
 * gap after "Painter," or "Composer,"; split at the comma, nothing is kerned.
 */
const commaLine = (text: string) => {
  const at = text.indexOf(', ');
  return at < 0 ? [h('span', null, text)] : [h('span', null, text.slice(0, at)), h('span', null, text.slice(at))];
};

/**
 * A share image. `front` is the Sun sign of the one person it is made for,
 * when the link settles it, and turns the lockup's ring to bring it forward
 * as the site's personal images do; the others keep the brand's own ring.
 */
function frame(art: string[], text: VNode<any>, front: ShareSign | null = null) {
  return h('div', { style: {
      width: `${WIDTH}px`, height: `${HEIGHT}px`, display: 'flex', position: 'relative', background: VOID, color: INK, fontFamily: 'Noto',
    } },
    ...artLayer(art),
    nameplate(front),
    text);
}

export function compatibilityCard(model: CompatibilityCardModel, images: Map<ShareSign, string>, art: string[]) {
  const oneLine = `${model.first} and ${model.second}`;
  const lines = fit([oneLine], TEXT_WIDTH, 76, 30) >= 56 ? [oneLine] : [model.first, `and ${model.second}`];
  const size = fit(lines, TEXT_WIDTH, lines.length > 1 ? 64 : 76, 44);
  return frame(art, words({
    discs: discRow(model.people, images),
    kicker: 'Two charts compared',
    hue: model.people[0].hue,
    title: lines.map((line) => titleLine(line, size)),
    line: `${model.score} out of 100. ${model.verdict}`,
    confidence: model.confidence,
  }), model.people[0].slug);
}

/** A title that may wrap: as large as fits, balanced over its lines. */
const titleBlock = (title: string) => h('div', { style: { display: 'flex', fontFamily: SERIF, fontWeight: 500, fontSize: fit([title], TEXT_WIDTH, 76, 44), lineHeight: 1.03, color: INK, textWrap: 'balance' } }, title);

export function occasionCard(model: OccasionCardModel, images: Map<ShareSign, string>, art: string[]) {
  return frame(art, words({
    discs: discRow(model.signs, images),
    kicker: 'The sky on the day',
    hue: model.ring[0],
    title: [titleBlock(model.headline)],
    line: `${model.score} out of 100. ${model.verdict}`,
    confidence: model.confidence,
  }));
}

/** A birthday: its Sun sign's panel, or a cusp date's two signs facing each other. */
export function birthdayCard(model: BirthdayCardModel, images: Map<ShareSign, string>, art: string[]) {
  return frame(art, words({ discs: discRow(model.signs, images), kicker: 'A birthday', hue: model.hue, title: [titleBlock(model.title)], line: model.line }),
    model.signs.length === 1 ? model.signs[0].slug : null);
}

/** The sky calendar: the Sky dial, and the next event in a line. It names no sign, so it has no disc, as on its card. */
export function skyCalendarCard(model: SkyCalendarCardModel, art: string[]) {
  return frame(art, words({ discs: [], kicker: 'Sky calendar', hue: HUES.scorpio, title: [titleBlock('The sky in your calendar')], line: model.line }));
}

/** A Sun-sign reading's label on a horoscope image says what it was read from: "Sun-sign reading. Reading confidence 40%". */
const signReading = (label: string | null) => (label ? `Sun-sign reading. ${label}` : null);

/** A horoscope: the sign's panel, the day, week, month or year, the sign, the reading's own line for it and its confidence. */
export function horoscopeCard(model: HoroscopeCardModel, images: Map<ShareSign, string>, art: string[]) {
  return frame(art, words({ discs: discRow([model.sign], images), kicker: model.kicker, hue: model.hue, title: [titleBlock(model.signName)], line: model.line, confidence: signReading(model.confidence) }), model.sign.slug);
}

/** A quote behind a rule in the card's hue, as the sky calendar's story sets its event. */
const quoteBlock = (text: string, hue: string, size: number) => h('div', { style: { display: 'flex', marginTop: '4px', paddingLeft: '26px', borderLeft: `3px solid ${hue}` } },
  h('div', { style: { display: 'flex', fontFamily: SERIF, fontStyle: 'italic', fontWeight: 400, fontSize: size, lineHeight: 1.12, color: INK, textWrap: 'balance' } }, text));

/** Chart twins (B, the line as a quote): the twin cameos, the signs' discs, the first twin as a quote, and how many share the signs. */
export function chartTwinsCard(model: ChartTwinsCardModel, images: Map<ShareSign, string>, art: string[]) {
  return frame(art, words({
    discs: discRow(model.signs, images),
    kicker: 'Chart twins',
    hue: model.hue,
    title: [quoteBlock(model.quote, model.hue, fit([model.quote], TEXT_WIDTH - 29, 60, 40))],
    line: `${model.count}.`,
  }), model.sun);
}

const italicLine = (text: string, size: number, marginTop: number) =>
  h('div', { style: { display: 'flex', fontFamily: SERIF, fontStyle: 'italic', fontWeight: 400, fontSize: size, lineHeight: 1.25, color: INK_SOFT, marginTop: `${marginTop}px` } }, text);

/** What a Year Ahead Score card shows: the Sun sign, the score and its tier, and for a directory figure their name. Never a birth detail. */
export interface YearScoreCardModel {
  sign: PreviewSign;
  score: number;
  label: string;
  hue: string;
  /** A directory figure's name and slug; null on a person's own card. */
  name: string | null;
  slug: string | null;
  /** A directory figure's first scored day (YYYY-MM-DD); null on a person's own card. */
  from: string | null;
}

/** "2026-11-01" as "1 Nov 2026", as the figure's page prints it (src/lib/year-score/reading.ts dayName, without loading the transit sentences). */
const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const figureDay = (day: string) => `${Number(day.slice(8, 10))} ${SHORT_MONTHS[Number(day.slice(5, 7)) - 1]} ${day.slice(0, 4)}`;

const capitalSign = (slug: ShareSign) => slug.charAt(0).toUpperCase() + slug.slice(1);

/** The model for a share: a person's own from the link, a figure's worked out on the server. Null for a figure the directory does not have. */
export async function yearScoreCardModel(share: YearScoreShare, now = new Date()): Promise<YearScoreCardModel | null> {
  if (share.kind === 'self') {
    return { sign: { slug: share.sun, label: `${capitalSign(share.sun)} Sun`, hue: HUES[share.sun] }, score: share.score, label: scoreTier(share.score).label, hue: HUES[share.sun], name: null, slug: null, from: null };
  }
  const figure = await figureYearScore(share.slug, now, share.month);
  if (!figure) return null;
  const sun = figure.sun as ShareSign;
  return { sign: { slug: sun, label: `${capitalSign(sun)} Sun`, hue: HUES[sun] }, score: figure.score, label: figure.label, hue: HUES[sun], name: figure.person.name, slug: figure.person.slug, from: figure.from };
}

/** A Year Ahead Score (A, the number as a trophy): the Sun sign's panel and disc, the score large, its tier, and the Sun sign. */
export function yearScoreCard(model: YearScoreCardModel, images: Map<ShareSign, string>, art: string[]) {
  return frame(art, words({
    discs: discRow([model.sign], images),
    kicker: model.name ? `${model.name}’s Year Ahead Score` : 'My Year Ahead Score',
    hue: model.hue,
    title: [titleLine(`${model.score.toFixed(1)}/10`, 120)],
    // Two runs, as commaLine splits a comma: the renderer would open a wide gap after the full stop.
    // A figure's card also says when its twelve months start, on a line of its own, so a posted card dates itself.
    line: model.from
      ? [h('div', { style: { display: 'flex', flexDirection: 'column' } }, h('div', { style: { display: 'flex' } }, `${model.label}. ${model.sign.label}.`), h('div', { style: { display: 'flex' } }, `From ${figureDay(model.from)}.`))]
      : [h('span', null, `${model.label}.`), h('span', null, `\u00a0${model.sign.label}.`)],
  }), model.name ? null : model.sign.slug);
}

/**
 * A Birthday report card: the Sun sign, the year's score and the tarot year
 * card. No birth detail. The title is the score and the Sun sign; the card
 * stands only in the line under it, always with its keyword ("Death: change"),
 * so no card is the headline of a birthday.
 */
export function birthdayReportCard(share: BirthdayReportShare, images: Map<ShareSign, string>, art: string[]) {
  const sign = { slug: share.sun, label: `${capitalSign(share.sun)} Sun`, hue: HUES[share.sun] };
  const card = MAJOR_ARCANA[share.card];
  return frame(art, words({
    discs: discRow([sign], images),
    kicker: 'My birthday report',
    hue: sign.hue,
    title: [titleBlock(birthdayReportImageTitle(share))],
    // Two lines, so the card's longer titles ("Wheel of Fortune: turning points") wrap on their own.
    line: [h('div', { style: { display: 'flex', flexDirection: 'column' } }, h('div', { style: { display: 'flex' } }, 'Year Ahead Score.'), h('div', { style: { display: 'flex' } }, `Tarot year card: ${cardTitle(card)}.`))],
  }), share.sun);
}

/** The Birthday report image's title: the score and the Sun sign, never the tarot card. */
export const birthdayReportImageTitle = (share: BirthdayReportShare) => `${share.score.toFixed(1)}/10 · ${capitalSign(share.sun)} Sun`;

/** What the solar return card says: its year, the rising sign when the chart settles it, and Jupiter's sign. */
function solarReturnLines(share: SolarReturnShare) {
  return { title: share.rising ? `${capitalSign(share.rising)} rising` : `${capitalSign(share.sun)} Sun`, line: `Jupiter in ${capitalSign(share.jupiter)}.`, more: `${capitalSign(share.sun)} Sun.` };
}

/** A solar return card: the Sun sign's panel and disc, the return's year, its rising sign, and where Jupiter grows. No birth detail. */
export function solarReturnCard(share: SolarReturnShare, images: Map<ShareSign, string>, art: string[]) {
  const sign = { slug: share.sun, label: `${capitalSign(share.sun)} Sun`, hue: HUES[share.sun] };
  const lines = solarReturnLines(share);
  return frame(art, words({
    discs: discRow([sign], images),
    kicker: `My ${share.year} solar return`,
    hue: sign.hue,
    title: [titleBlock(lines.title)],
    line: share.rising ? [h('span', null, lines.line), h('span', null, `\u00a0${lines.more}`)] : lines.line,
  }), share.sun);
}

/** A famous chart (A, the name as a trophy): the Sun sign's panel and disc, the name, the Sun's degree, and who they were. */
export function famousChartCard(model: FamousChartCardModel, images: Map<ShareSign, string>, art: string[]) {
  return frame(art, words({
    discs: discRow([model.sign], images),
    kicker: 'A famous birth chart',
    hue: model.hue,
    title: [titleBlock(model.name), italicLine(model.sunLine, 34, 12)],
    line: commaLine(`${model.born}.`),
  }), model.sign.slug);
}

/** The age in a plain ring in the milestone's hue, as the chat card draws it. */
function ageRing(age: number, hue: string, size: number, stroke: number, numberSize: number, labelSize: number) {
  const radius = (size - stroke) / 2;
  return h('div', { style: { display: 'flex', position: 'relative', width: `${size}px`, height: `${size}px`, alignItems: 'center', justifyContent: 'center', flexShrink: 0 } },
    h('svg', { width: size, height: size, viewBox: `0 0 ${size} ${size}`, style: { position: 'absolute', top: 0, left: 0 } },
      h('circle', { cx: size / 2, cy: size / 2, r: radius, fill: 'rgba(6,7,9,0.72)', stroke: hue, 'stroke-width': stroke })),
    h('div', { style: { display: 'flex', flexDirection: 'column', alignItems: 'center' } },
      h('div', { style: { display: 'flex', fontFamily: SERIF, fontWeight: 500, fontSize: numberSize, lineHeight: 1, color: INK } }, String(age)),
      h('div', { style: { display: 'flex', fontSize: labelSize, color: MUTED, marginTop: `${Math.round(numberSize * 0.08)}px` } }, 'age')));
}

/** A life milestone (A, the number as a trophy): the hourglass, the age in its ring beside the milestone, and what the milestone is. No dates: they lead back to the birth date. */
export function milestoneCard(model: MilestoneCardModel, art: string[]) {
  return frame(art, h('div', { style: { display: 'flex', flexDirection: 'column', position: 'absolute', left: '64px', bottom: '64px', width: `${TEXT_WIDTH}px` } },
    h('div', { style: { display: 'flex', alignItems: 'center' } },
      ageRing(model.age, model.hue, 172, 3, 74, 20),
      h('div', { style: { display: 'flex', flexDirection: 'column', marginLeft: '30px', flexGrow: 1 } },
        h('div', { style: { display: 'flex', fontFamily: SERIF, fontStyle: 'italic', fontWeight: 400, fontSize: 30, lineHeight: 1.25, color: model.hue } }, 'Life milestones'),
        titleLine(model.title, fit([model.title], TEXT_WIDTH - 202, 60, 40)))),
    h('div', { style: { display: 'flex', fontSize: 28, lineHeight: 1.32, color: INK_SOFT, marginTop: '30px' } }, model.line)));
}

/** A retrograde in one person's chart: the Sky dial, the planet, the published window and, when the link carries it, the Sun sign; never the birth details. */
export function retrogradeForYouCard(model: RetrogradeForYouCardModel, art: string[]) {
  return frame(art, words({
    discs: [],
    kicker: 'Retrogrades in my chart',
    hue: model.hue,
    title: [titleBlock(model.title)],
    line: `${model.span}. ${model.line}`,
    confidence: model.confidence,
  }));
}

/** One of the big three: its sign's disc and its name, or, for an undetermined Moon, an empty ring and the words in italic. */
function bigThreeRow(row: { slug: ShareSign | null; text: string }, images: Map<ShareSign, string>, size: number, disc: number, gap: number) {
  const src = row.slug ? images.get(row.slug) : undefined;
  return h('div', { style: { display: 'flex', alignItems: 'center', marginTop: `${gap}px` } },
    src
      ? h('img', { src, width: disc, height: disc, style: { width: `${disc}px`, height: `${disc}px`, flexShrink: 0 } })
      : h('div', { style: { display: 'flex', width: `${disc}px`, height: `${disc}px`, borderRadius: '999px', border: '2px solid rgba(198,204,218,0.3)', flexShrink: 0 } }),
    h('div', { style: { display: 'flex', marginLeft: `${Math.round(disc * 0.42)}px`, fontFamily: SERIF, lineHeight: 1.05,
      ...(row.slug ? { fontWeight: 500, fontSize: size, color: INK } : { fontStyle: 'italic', fontWeight: 400, fontSize: Math.round(size * 0.78), color: INK_SOFT }) } }, row.text));
}

/**
 * The big three (A, the three as a list): the Sun's panel facing the Moon's when the Moon is settled, and the three
 * rows, each with its sign's disc; an undetermined Moon says so, and the rising sign appears only when it is known.
 */
export function bigThreeCard(model: BigThreeCardModel, images: Map<ShareSign, string>, art: string[]) {
  const size = fit(model.rows.map((row) => row.text), TEXT_WIDTH - 76, 60, 40);
  return frame(art, h('div', { style: { display: 'flex', flexDirection: 'column', position: 'absolute', left: '64px', bottom: '64px', width: `${TEXT_WIDTH}px` } },
    h('div', { style: { display: 'flex', fontFamily: SERIF, fontStyle: 'italic', fontWeight: 400, fontSize: 30, lineHeight: 1.25, color: model.hue, marginBottom: '6px' } }, 'The big three'),
    ...model.rows.map((row) => bigThreeRow(row, images, size, 52, 14))), model.sun);
}

/** One Vedic sign: its disc, the rashi with the body, and the Western name of the same sign under it. */
function vedicRow(row: VedicSignsCardModel['rows'][number], images: Map<ShareSign, string>, size: number, disc: number, gap: number) {
  const src = row.slug ? images.get(row.slug) : undefined;
  return h('div', { style: { display: 'flex', alignItems: 'center', marginTop: `${gap}px` } },
    src
      ? h('img', { src, width: disc, height: disc, style: { width: `${disc}px`, height: `${disc}px`, flexShrink: 0 } })
      : h('div', { style: { display: 'flex', width: `${disc}px`, height: `${disc}px`, borderRadius: '999px', border: '2px solid rgba(198,204,218,0.3)', flexShrink: 0 } }),
    h('div', { style: { display: 'flex', flexDirection: 'column', marginLeft: `${Math.round(disc * 0.42)}px` } },
      h('div', { style: { display: 'flex', fontFamily: SERIF, lineHeight: 1.05,
        ...(row.slug ? { fontWeight: 500, fontSize: size, color: INK } : { fontStyle: 'italic', fontWeight: 400, fontSize: Math.round(size * 0.78), color: INK_SOFT }) } }, row.text),
      ...(row.western ? [h('div', { style: { display: 'flex', fontSize: Math.round(size * 0.42), lineHeight: 1.2, color: MUTED, marginTop: '2px' } }, row.western)] : [])));
}

/** The Vedic Sun sign: the Sun's panel, its row with its disc, and the ayanamsa it was read with. */
export function vedicSignsCard(model: VedicSignsCardModel, images: Map<ShareSign, string>, art: string[]) {
  const size = fit(model.rows.map((row) => row.text), TEXT_WIDTH - 76, 52, 36);
  return frame(art, h('div', { style: { display: 'flex', flexDirection: 'column', position: 'absolute', left: '64px', bottom: '56px', width: `${TEXT_WIDTH}px` } },
    h('div', { style: { display: 'flex', fontFamily: SERIF, fontStyle: 'italic', fontWeight: 400, fontSize: 30, lineHeight: 1.25, color: model.hue, marginBottom: '2px' } }, 'Vedic Sun sign'),
    ...model.rows.map((row) => vedicRow(row, images, size, 46, 10)),
    h('div', { style: { display: 'flex', fontSize: 24, lineHeight: 1.3, color: INK_SOFT, marginTop: '18px' } }, `Read with the ${model.ayanamsa}.`)), model.sun);
}

/**
 * The personal day: the art of the person's Sun sign, the day in its hue, the Sun sign as the title and a plain line.
 * It carries no contact, Moon or rising sign, natal point or birth detail, no disc, and keeps the brand's own ring.
 */
export function yourDayCard(model: YourDayCardModel, art: string[]) {
  return frame(art, words({ discs: [], kicker: model.kicker, hue: model.hue, title: [titleBlock(model.title)], line: model.line, confidence: model.confidence }));
}

const PLATE_LEFT = 480;
const PLATE_WIDTH = WIDTH - PLATE_LEFT;
let plateShade: string | null = null;

/**
 * The darkening over a Chinese zodiac plate, in the void's colour, worked out once as the panels' is: its left edge
 * fades into the ground the words sit on, an oval vignette keeps the animal lit, and the shade from the left the
 * other cards use runs over it all.
 */
function plateOverlay(): string {
  if (plateShade) return plateShade;
  const png = new PNG({ width: WIDTH, height: HEIGHT });
  for (let y = 0; y < HEIGHT; y += 1) {
    for (let x = 0; x < WIDTH; x += 1) {
      const px = x + 0.5;
      const py = y + 0.5;
      let clear = 0;
      if (px > PLATE_LEFT) {
        const edge = Math.min(1, (px - PLATE_LEFT) / 160);
        const oval = Math.hypot((px - PLATE_LEFT - 0.55 * PLATE_WIDTH) / (0.6 * PLATE_WIDTH), (py - 0.5 * HEIGHT) / (0.62 * HEIGHT));
        clear = edge * edge * (3 - 2 * edge) * (1 - ramp(oval, VIGNETTE)) * (1 - ramp(px / WIDTH, SHADE) * 0.6);
      }
      const at = (y * WIDTH + x) * 4;
      png.data[at] = 6;
      png.data[at + 1] = 7;
      png.data[at + 2] = 9;
      png.data[at + 3] = Math.round((1 - clear) * 255);
    }
  }
  plateShade = `data:image/png;base64,${PNG.sync.write(png).toString('base64')}`;
  return plateShade;
}

/** A 16:9 piece as tall as its box, with the point `focus` across it brought as near the box's middle as the piece allows. */
function focusedPanel(src: string, box: { left: number; top: number; width: number; height: number }, focus: number) {
  const width = Math.round((box.height * 16) / 9);
  const left = Math.round(Math.min(0, Math.max(box.width - width, box.width / 2 - focus * width)));
  return h('div', { style: { display: 'flex', position: 'absolute', left: `${box.left}px`, top: `${box.top}px`, width: `${box.width}px`, height: `${box.height}px`, overflow: 'hidden' } },
    h('img', { src, width, height: box.height, style: { position: 'absolute', left: `${left}px`, top: '0px', width: `${width}px`, height: `${box.height}px` } }));
}

/**
 * The Chinese zodiac (A, the animal as a trophy): the animal's own piece as a plate on the right, faded into the
 * ground on its left, and the animal, its own element and the yin or yang of its years. It names no year, and no
 * sign, so it has no disc and the brand's own ring.
 */
export function chineseZodiacCard(model: ChineseZodiacCardModel, art: string) {
  return h('div', { style: { width: `${WIDTH}px`, height: `${HEIGHT}px`, display: 'flex', position: 'relative', background: VOID, color: INK, fontFamily: 'Noto' } },
    focusedPanel(art, { left: PLATE_LEFT, top: 0, width: PLATE_WIDTH, height: HEIGHT }, CHINESE_FOCUS[model.slug] ?? 0.5),
    h('img', { src: plateOverlay(), width: WIDTH, height: HEIGHT, style: { position: 'absolute', left: '0px', top: '0px', width: `${WIDTH}px`, height: `${HEIGHT}px` } }),
    nameplate(null),
    words({ discs: [], kicker: 'Chinese zodiac', hue: INK_SOFT, title: [titleBlock(model.title), italicLine(model.detail, 34, 12)], line: model.association }));
}

/** An invitation to compare charts (C, the keepsake): the two Sun signs' panels facing each other, or one, and the invitation. */
export function inviteCard(model: InviteCardModel, images: Map<ShareSign, string>, art: string[]) {
  return frame(art, words({ discs: discRow(model.signs, images), kicker: 'An invitation', hue: model.hue, title: [titleBlock('Compare our charts')], line: model.line }), model.front);
}

// ── The 2027 almanac's cover ─────────────────────────────────────────
//
// Not a keepsake on art but the almanac's own cover, the Observatory Folio
// (docs/YEARBOOK_2027.md): the void inside a double hairline rule, the plate
// at the left in the cover's own geometry (src/lib/yearbook/emblem.ts), and
// at the right the running head, the title, the signs, the year score and
// its tier, with the reading's basis and confidence and the lockup at the foot.

/** The plate's inks: the ring a step brighter than the meridian, the dashed ecliptic in --ink-3. */
const PLATE_RING = 'rgba(198,204,218,0.28)';
const PLATE_ECLIPTIC = '#7A8397';
/** A month the link does not hold keeps its ray, faint. */
const UNSHOWN_RAY = 0.35;
const two = (value: number) => Math.round(value * 100) / 100;

/**
 * The renderer does not align a row on its text's baselines, so the score's
 * row aligns its boxes' feet and lifts each smaller run by the difference
 * between the gaps under their baselines: at line height 1, (1 + descent -
 * ascent) / 2 of the size, 0.1455 for EB Garamond and 0.112 for Noto Sans.
 */
const SCORE_SIZE = 124;
const GARAMOND_FOOT = 0.1455;
const NOTO_FOOT = 0.112;
const scoreFoot = (size: number, foot: number) => Math.round((SCORE_SIZE * GARAMOND_FOOT - size * foot) * 10) / 10;

/** The plate at `size` px: a ray grown with each month's pace the link holds, the horizon leaning with the year score. */
function almanacPlate(share: YearbookCoverShare, marks: PlateSkyMarks, size: number) {
  const { center, ring } = PLATE;
  const lean = two(horizonLean(share.score));
  const round = { cx: center, cy: center, fill: 'none' };
  return h('svg', { width: size, height: size, viewBox: `0 0 ${PLATE.box} ${PLATE.box}` },
    h('circle', { ...round, r: ring, stroke: PLATE_RING, 'stroke-width': 1 }),
    h('ellipse', { ...round, rx: PLATE.meridian, ry: ring, stroke: HAIRLINE, 'stroke-width': 1 }),
    h('ellipse', { ...round, rx: ring, ry: PLATE.ecliptic, stroke: PLATE_ECLIPTIC, 'stroke-width': 1, 'stroke-dasharray': '2 4', opacity: 0.7, transform: `rotate(${-PLATE.obliquity} ${center} ${center})` }),
    h('ellipse', { ...round, rx: ring, ry: PLATE.horizon, stroke: MUTED, 'stroke-width': 1.2, transform: `rotate(${lean} ${center} ${center})` }),
    ...plateLoops(marks).map((loop) => h('path', {
      d: `M${two(loop.x1)} ${two(loop.y1)}A${PLATE.loop} ${PLATE.loop} 0 0 1 ${two(loop.x2)} ${two(loop.y2)}`,
      fill: 'none', stroke: HUES.gemini, 'stroke-width': 1.4, opacity: 0.8,
    })),
    ...plateEclipses(marks).flatMap((eclipse): VNode<any>[] => (eclipse.type === 'solar'
      ? [
        h('circle', { cx: two(eclipse.cx), cy: two(eclipse.cy), r: PLATE.solar, fill: HUES[eclipse.sign] ?? INK_SOFT }),
        h('circle', { cx: two(eclipse.cx), cy: two(eclipse.cy), r: PLATE.core, fill: VOID }),
      ]
      : [h('circle', { cx: two(eclipse.cx), cy: two(eclipse.cy), r: PLATE.lunar, fill: 'none', stroke: HUES[eclipse.sign] ?? INK_SOFT, 'stroke-width': 1 })])),
    h('circle', { cx: center, cy: center, r: PLATE.observer, fill: INK_SOFT }),
    ...plateRays(platePaces(share.paces)).map((ray) => h('line', {
      x1: two(ray.x1), y1: two(ray.y1), x2: two(ray.x2), y2: two(ray.y2),
      stroke: HUES[ray.sign], 'stroke-width': 3, 'stroke-linecap': 'round', opacity: ray.shown ? 1 : UNSHOWN_RAY,
    })));
}

/** The signs line, broken only after a middle dot: "Sun in Leo · Moon in Scorpio · Libra rising". */
export const almanacSignsLine = (share: YearbookCoverShare) => yearbookCoverSignsLine(share)
  .split(' · ')
  .map((part) => part.replaceAll(' ', ' '))
  .join(' · ');

/** The first sentence of the year score's tier summary: what the number means, without the calculator's advice or its months. */
export const almanacTierLead = (score: number) => {
  const { summary } = scoreTier(score);
  const end = summary.indexOf('. ');
  return end < 0 ? summary : summary.slice(0, end + 1);
};

/**
 * The right column runs from 40px under the top edge to the lockup, 60px above
 * the foot, with the basis line just over the lockup. The words are centred
 * in the room above the basis, so signs on two lines (Sagittarius three times)
 * still leave more space between the tier and the basis than between the
 * basis and the lockup.
 */
const ALMANAC_COLUMN = Object.freeze({ left: 600, top: 40, bottom: 60, width: 536 });

/**
 * The cover card a reader shares from their almanac, at 1200 × 630: their
 * signs, the year score and its tier, and the plate with each month's pace
 * the link holds; at the foot, the reading's basis with its "Reading
 * confidence NN%", apart from the score and the tier, over the lockup, whose
 * ring brings their Sun sign to the front. It carries no name, cover line or
 * birth detail, and no price or offer.
 */
export function yearbookCoverCard(share: YearbookCoverShare, marks: PlateSkyMarks) {
  const tier = scoreTier(share.score);
  const text = (size: number, extra: Record<string, unknown> = {}) => ({ display: 'flex', fontFamily: SERIF, fontWeight: 500, fontSize: size, lineHeight: 1, color: INK, ...extra });
  const column = ALMANAC_COLUMN;
  return h('div', { style: { width: `${WIDTH}px`, height: `${HEIGHT}px`, display: 'flex', position: 'relative', background: VOID, color: INK, fontFamily: 'Noto' } },
    h('div', { style: { display: 'flex', position: 'absolute', left: '22px', top: '22px', width: `${WIDTH - 44}px`, height: `${HEIGHT - 44}px`, border: '1.5px solid #1C2130', borderRadius: '26px' } }),
    h('div', { style: { display: 'flex', position: 'absolute', left: '32px', top: '32px', width: `${WIDTH - 64}px`, height: `${HEIGHT - 64}px`, border: `1px solid ${PLATE_RING}`, borderRadius: '18px' } }),
    h('div', { style: { display: 'flex', position: 'absolute', left: '72px', top: '85px' } }, almanacPlate(share, marks, 460)),
    h('div', { style: { display: 'flex', flexDirection: 'column', position: 'absolute', left: `${column.left}px`, top: `${column.top}px`, width: `${column.width}px`, height: `${HEIGHT - column.top - column.bottom}px` } },
      h('div', { style: { display: 'flex', flexDirection: 'column', justifyContent: 'center', flexGrow: 1 } },
        h('div', { style: { display: 'flex', fontFamily: SERIF, fontWeight: 400, fontSize: 20, lineHeight: 1, letterSpacing: '4px', textTransform: 'uppercase', color: MUTED } }, ALMANAC_WORDS.shareImageKicker),
        h('div', { style: text(84, { marginTop: '16px' }) }, ALMANAC_WORDS.shareImageTitle),
        h('div', { style: { display: 'flex', fontSize: 22, lineHeight: 1.45, letterSpacing: '0.4px', color: INK_SOFT, marginTop: '18px', maxWidth: `${column.width}px` } }, almanacSignsLine(share)),
        h('div', { style: { display: 'flex', width: '72px', height: '1.5px', marginTop: '26px', background: HUES[share.sun] } }),
        h('div', { style: { display: 'flex', alignItems: 'flex-end', marginTop: '14px' } },
          h('div', { style: { display: 'flex', fontSize: 22, lineHeight: 1, color: MUTED, marginRight: '16px', marginBottom: `${scoreFoot(22, NOTO_FOOT)}px` } }, ALMANAC_WORDS.yearScoreLabel),
          h('div', { style: text(SCORE_SIZE) }, share.score.toFixed(1)),
          h('div', { style: text(34, { fontWeight: 400, color: MUTED, marginLeft: '14px', marginBottom: `${scoreFoot(34, GARAMOND_FOOT)}px` }) }, ALMANAC_WORDS.outOfTen)),
        h('div', { style: text(38, { fontWeight: 400, lineHeight: 1.2, marginTop: '8px' }) }, tier.label)),
      h('div', { style: { display: 'flex', fontSize: 16, lineHeight: '20px', letterSpacing: '0.3px', color: MUTED, marginBottom: '12px' } }, yearbookCoverBasis(share.confidence)),
      h('div', { style: { display: 'flex' } },
        lockupImage(LOCKUP_SIZE.image, { name: INK, dot: CARD_MUTED, tld: INK_SOFT }, share.sun))));
}

// ── Responses ────────────────────────────────────────────────────────

function errorResponse(status: number): Response {
  return new Response('Preview unavailable.', {
    status,
    headers: { ...PRIVACY_HEADERS, 'Content-Type': 'text/plain; charset=utf-8' },
  });
}

/**
 * JPEG quality for the share images. The art fills the picture, so as the
 * renderer's PNG an image runs to 650 to 850 KB, over WhatsApp's 600 KB limit
 * for a link preview; as a JPEG at 90 it is about 120 KB and its type reads as
 * it does in the PNG. The site sends its photographic share card as a JPEG
 * for the same reason.
 */
const JPEG_QUALITY = 90;

/**
 * Draws a picture. Pictures on art are sent as JPEG (JPEG_QUALITY); the
 * almanac's cover and its story, hairlines and pastel rays on the void with
 * no art, are sent as the renderer's own PNG, which keeps their lines sharp
 * and is smaller.
 */
async function renderImage(element: VNode<any>, size: { width: number; height: number } = { width: WIDTH, height: HEIGHT }, format: 'jpeg' | 'png' = 'jpeg'): Promise<Response> {
  try {
    const { ImageResponse } = await import('@vercel/og');
    const [noto, serif, serifExt, italic, serifRegular, serifCyrillic] = await prepareFonts();
    const rendered = new ImageResponse(element, {
      width: size.width,
      height: size.height,
      headers: PRIVACY_HEADERS,
      fonts: [
        { name: 'Noto', data: noto, weight: 400, style: 'normal' },
        { name: 'EB Garamond', data: serif, weight: 500, style: 'normal' },
        { name: 'EB Garamond', data: serifRegular, weight: 400, style: 'normal' },
        { name: 'EB Garamond', data: italic, weight: 400, style: 'italic' },
        { name: 'EB Garamond Ext', data: serifExt, weight: 500, style: 'normal' },
        { name: 'EB Garamond Cyrillic', data: serifCyrillic, weight: 500, style: 'normal' },
      ],
    });
    // Buffer the renderer stream so a failure never commits a partial 200 to a crawler.
    const png = Buffer.from(await rendered.arrayBuffer());
    const { width, height, data } = PNG.sync.read(png);
    if (format === 'png') return new Response(new Uint8Array(png), { headers: { ...PRIVACY_HEADERS, 'Content-Type': 'image/png' } });
    const jpeg = encodeJpeg({ width, height, data }, JPEG_QUALITY).data;
    return new Response(new Uint8Array(jpeg), { headers: { ...PRIVACY_HEADERS, 'Content-Type': 'image/jpeg' } });
  } catch {
    return errorResponse(503);
  }
}

export async function handleCompatibilityImageRequest(request: Request): Promise<Response> {
  if (request.method !== 'GET') return errorResponse(405);
  const retired = retiredFor('compatibility', request, true);
  if (retired) return retired;
  const share = readCompatibilityShare(new URL(request.url).searchParams);
  if (!share) return errorResponse(400);
  const model = compatibilityCardModel(share);
  const [images, art] = await Promise.all([discImages(model.people), Promise.all(compatibilityArt(share).map(artImage))]).catch(() => [null, null] as const);
  if (!images || !art) return errorResponse(503);
  return renderImage(compatibilityCard(model, images, art));
}

export async function handleOccasionImageRequest(request: Request): Promise<Response> {
  if (request.method !== 'GET') return errorResponse(405);
  const retired = retiredFor('occasion', request, true);
  if (retired) return retired;
  const share = readOccasionShare(new URL(request.url).searchParams);
  if (!share) return errorResponse(400);
  const model = occasionCardModel(share);
  const [images, art] = await Promise.all([discImages(model.signs), Promise.all(occasionArt(share).map(artImage))]).catch(() => [null, null] as const);
  if (!images || !art) return errorResponse(503);
  return renderImage(occasionCard(model, images, art));
}

const pad2 = (value: number) => String(value).padStart(2, '0');
/** The first famous person the site publishes for a birthday's month and day. */
const famousOn = (data: ShareData, share: BirthdayShare) => data.famous.get(`${pad2(share.month)}-${pad2(share.day)}`) ?? null;

const artOfSigns = (signs: readonly PreviewSign[]): ShareArt[] => signs.map((sign) => sign.slug).filter((slug): slug is ShareSign => slug !== null);

async function imageFor(signs: readonly PreviewSign[], art: ShareArt[], draw: (images: Map<ShareSign, string>, art: string[]) => VNode<any>): Promise<Response> {
  const [images, pictures] = await Promise.all([discImages(signs), Promise.all(art.map(artImage))]).catch(() => [null, null] as const);
  if (!images || !pictures) return errorResponse(503);
  return renderImage(draw(images, pictures));
}

export async function handleBirthdayImageRequest(request: Request): Promise<Response> {
  if (request.method !== 'GET') return errorResponse(405);
  const share = parseBirthdayShare(new URL(request.url).searchParams);
  if (!share) return errorResponse(400);
  const data = await loadShareData().catch(() => null);
  if (!data) return errorResponse(503);
  const model = birthdayCardModel(share, data.birthdays, famousOn(data, share));
  if (!model) return errorResponse(400);
  return imageFor(model.signs, artOfSigns(model.signs), (images, art) => birthdayCard(model, images, art));
}

export async function handleSkyCalendarImageRequest(request: Request): Promise<Response> {
  if (request.method !== 'GET') return errorResponse(405);
  const share = parseSkyCalendarShare(new URL(request.url).searchParams);
  if (!share) return errorResponse(400);
  const data = await loadShareData().catch(() => null);
  if (!data) return errorResponse(503);
  const model = skyCalendarCardModel(share, data.skyEvents);
  if (!model) return errorResponse(400);
  return imageFor([], ['photo-sky-calendar'], (_images, art) => skyCalendarCard(model, art));
}

export async function handleHoroscopeImageRequest(request: Request): Promise<Response> {
  if (request.method !== 'GET') return errorResponse(405);
  const share = parseHoroscopeShare(new URL(request.url).searchParams);
  if (!share) return errorResponse(400);
  const model = await horoscopeModel(share);
  if (model === 'unavailable') return errorResponse(503);
  if (!model) return errorResponse(400);
  return imageFor([model.sign], [share.sign], (images, art) => horoscopeCard(model, images, art));
}

export async function handleChartTwinsImageRequest(request: Request): Promise<Response> {
  if (request.method !== 'GET') return errorResponse(405);
  const share = parseChartTwinsShare(new URL(request.url).searchParams);
  if (!share) return errorResponse(400);
  const data = await loadShareData().catch(() => null);
  if (!data) return errorResponse(503);
  const model = chartTwinsCardModel(share, data.people);
  if (!model) return errorResponse(400);
  return imageFor(model.signs, ['photo-chart-twins'], (images, art) => chartTwinsCard(model, images, art));
}

export async function handleFamousChartImageRequest(request: Request): Promise<Response> {
  if (request.method !== 'GET') return errorResponse(405);
  const share = parseFamousChartShare(new URL(request.url).searchParams);
  if (!share) return errorResponse(400);
  const data = await loadShareData().catch(() => null);
  if (!data) return errorResponse(503);
  const model = famousChartCardModel(share, data.people);
  if (!model) return errorResponse(400);
  return imageFor([model.sign], artOfSigns([model.sign]), (images, art) => famousChartCard(model, images, art));
}

/**
 * A directory figure's share (p=) follows the people pages' switch, which needs the score's switch on too
 * (src/lib/launch-flags.ts). This file runs as plain Node, so it reads process.env at run time.
 */
const yearPeopleShareOn = () => process.env.PUBLIC_YEAR_PEOPLE_ENABLED === '1' && process.env.PUBLIC_YEAR_SCORE_ENABLED === '1';

export async function handleYearScoreImageRequest(request: Request): Promise<Response> {
  if (request.method !== 'GET') return errorResponse(405);
  const share = parseYearScoreShare(new URL(request.url).searchParams);
  if (!share) return errorResponse(400);
  if (share.kind === 'figure' && !yearPeopleShareOn()) return errorResponse(404);
  const model = await yearScoreCardModel(share).catch(() => undefined);
  if (model === undefined) return errorResponse(503);
  if (!model) return errorResponse(400);
  return imageFor([model.sign], artOfSigns([model.sign]), (images, art) => yearScoreCard(model, images, art));
}

/** The almanac's cover card: drawn from the link alone and the sky everyone shares, as a PNG. */
export async function handleYearbookCoverImageRequest(request: Request): Promise<Response> {
  if (request.method !== 'GET') return errorResponse(405);
  const share = parseYearbookCoverShare(new URL(request.url).searchParams);
  if (!share) return errorResponse(400);
  const marks = await loadAlmanacMarks().catch(() => null);
  if (!marks) return errorResponse(503);
  return renderImage(yearbookCoverCard(share, marks), { width: WIDTH, height: HEIGHT }, 'png');
}

export async function handleBirthdayReportImageRequest(request: Request): Promise<Response> {
  if (request.method !== 'GET') return errorResponse(405);
  const share = parseBirthdayReportShare(new URL(request.url).searchParams);
  if (!share) return errorResponse(400);
  const sign = { slug: share.sun, label: `${capitalSign(share.sun)} Sun`, hue: HUES[share.sun] };
  return imageFor([sign], artOfSigns([sign]), (images, art) => birthdayReportCard(share, images, art));
}

export async function handleSolarReturnImageRequest(request: Request): Promise<Response> {
  if (request.method !== 'GET') return errorResponse(405);
  const share = parseSolarReturnShare(new URL(request.url).searchParams);
  if (!share) return errorResponse(400);
  const sign = { slug: share.sun, label: `${capitalSign(share.sun)} Sun`, hue: HUES[share.sun] };
  return imageFor([sign], artOfSigns([sign]), (images, art) => solarReturnCard(share, images, art));
}

export async function handleMilestoneImageRequest(request: Request): Promise<Response> {
  if (request.method !== 'GET') return errorResponse(405);
  const retired = retiredFor('milestone', request, true);
  if (retired) return retired;
  const share = parseMilestoneShare(new URL(request.url).searchParams);
  if (!share) return errorResponse(400);
  const model = milestoneCardModel(share);
  return imageFor([], ['photo-milestones'], (_images, art) => milestoneCard(model, art));
}

export async function handleRetrogradeForYouImageRequest(request: Request): Promise<Response> {
  if (request.method !== 'GET') return errorResponse(405);
  const share = parseRetrogradeForYouShare(new URL(request.url).searchParams);
  if (!share) return errorResponse(400);
  const data = await loadShareData().catch(() => null);
  if (!data) return errorResponse(503);
  const model = retrogradeForYouCardModel(share, data.skyEvents);
  if (!model) return errorResponse(400);
  return imageFor([], retrogradeForYouArt(share), (_images, art) => retrogradeForYouCard(model, art));
}

/** The big three's art: the Sun's panel facing the Moon's when the Moon is settled, else the Sun's alone. */
const bigThreeArt = (share: { sun: ShareSign; moon: ShareSign | null }): ShareArt[] => (share.moon ? [share.sun, share.moon] : [share.sun]);
const chineseArt = (slug: string) => `chinese-${slug}` as ChineseArt;

export async function handleBigThreeImageRequest(request: Request): Promise<Response> {
  if (request.method !== 'GET') return errorResponse(405);
  const share = parseBigThreeShare(new URL(request.url).searchParams);
  if (!share) return errorResponse(400);
  const model = bigThreeCardModel(share);
  return imageFor(model.signs, bigThreeArt(share), (images, art) => bigThreeCard(model, images, art));
}

export async function handleVedicSignsImageRequest(request: Request): Promise<Response> {
  if (request.method !== 'GET') return errorResponse(405);
  const share = parseVedicSignsShare(new URL(request.url).searchParams);
  if (!share) return errorResponse(400);
  const model = vedicSignsCardModel(share);
  return imageFor(model.signs, [share.sun], (images, art) => vedicSignsCard(model, images, art));
}

export async function handleChineseZodiacImageRequest(request: Request): Promise<Response> {
  if (request.method !== 'GET') return errorResponse(405);
  const retired = retiredFor('chinese-zodiac', request, true);
  if (retired) return retired;
  const share = parseChineseZodiacShare(new URL(request.url).searchParams);
  const model = share ? chineseZodiacCardModel(share) : null;
  if (!model) return errorResponse(400);
  const art = await artImage(chineseArt(model.slug)).catch(() => null);
  if (!art) return errorResponse(503);
  return renderImage(chineseZodiacCard(model, art));
}

export async function handleInviteImageRequest(request: Request): Promise<Response> {
  if (request.method !== 'GET') return errorResponse(405);
  const share = parseInviteShare(new URL(request.url).searchParams);
  if (!share) return errorResponse(400);
  const model = inviteCardModel(share);
  return imageFor(model.signs, artOfSigns(model.signs), (images, art) => inviteCard(model, images, art));
}

export async function handleYourDayImageRequest(request: Request): Promise<Response> {
  if (request.method !== 'GET') return errorResponse(405);
  const share = parseYourDayShare(new URL(request.url).searchParams);
  if (!share) return errorResponse(400);
  const model = yourDayCardModel(share);
  return imageFor([], [model.sign], (_images, art) => yourDayCard(model, art));
}

// ── Stories (1080×1920) ──────────────────────────────────────────────
//
// The picture to post as a story, in the layouts the owner picked for each
// card on 2026-10-18: Compatibility's score as a trophy (A), the sky
// calendar's event as a quote (B), and the keepsake (C) for a date, a
// birthday and a horoscope. The art runs across the top and fades into the
// void; the lockup sits in a pill under the apps' top bar, and the words end
// above their reply bar, with the way to try it and the site's address.

const STORY_WIDTH = 1080;
const STORY_HEIGHT = 1920;
const STORY_SIZE = { width: STORY_WIDTH, height: STORY_HEIGHT };
/** The art's band: it fades into the void before the words. */
const STORY_ART_HEIGHT = 1200;
/** Where the words end: above Instagram's and TikTok's reply bars. */
const STORY_BOTTOM = 380;
/** The lockup's size on a story, as picked (the 1200×630 images use 20). */
const STORY_LOCKUP = 28;
const STORY_TRACK = 'rgba(198,204,218,0.14)';

/** A 3:2 piece of art drawn `size` wide and centred in its box, its top at `top`, clipped to the art band. */
function storyArtPanel(src: string, box: { left: number; width: number }, size: number, top: number, flip: boolean) {
  const height = Math.round((size * 2) / 3);
  return h('div', { style: { display: 'flex', position: 'absolute', left: `${box.left}px`, top: '0px', width: `${box.width}px`, height: `${STORY_ART_HEIGHT}px`, overflow: 'hidden' } },
    h('img', { src, width: size, height, style: {
      position: 'absolute', left: `${Math.round((box.width - size) / 2)}px`, top: `${top}px`, width: `${size}px`, height: `${height}px`,
      ...(flip ? { transform: 'scaleX(-1)' } : {}),
    } }));
}

const STORY_FADE: readonly (readonly [number, number])[] = [[0, 0.58], [0.2, 0.12], [0.3, 0], [0.56, 0], [0.92, 1]];
/**
 * A pair of sign panels is 800px tall, so on the big three's and an invitation's stories the fade ends before their
 * lower edge rather than past it; the compatibility story keeps STORY_FADE, its ring drawn over that edge.
 */
const STORY_PAIR_FADE: readonly (readonly [number, number])[] = [[0, 0.58], [0.2, 0.12], [0.3, 0], [0.42, 0], [0.665, 1]];
const STORY_EDGE: readonly (readonly [number, number])[] = [[0.62, 0], [1, 0.55]];
const storyOverlays = new Map<string, string>();

/**
 * The darkening over a story's art, in the void's colour, worked out once
 * per layout like the link previews' (the renderer drops a radial
 * gradient's alpha): a shade under the lockup at the top, the fade into the
 * void from just past halfway down the band, a soft darkening towards the
 * sides, and for a pair the seam where the two panels meet.
 */
function storyOverlay(pair: boolean, stops: readonly (readonly [number, number])[] = STORY_FADE): string {
  const key = `${pair}:${stops === STORY_FADE ? 'band' : 'pair'}`;
  const known = storyOverlays.get(key);
  if (known) return known;
  const png = new PNG({ width: STORY_WIDTH, height: STORY_ART_HEIGHT });
  const half = STORY_WIDTH / 2;
  const seam = half * 0.16;
  for (let y = 0; y < STORY_ART_HEIGHT; y += 1) {
    const fade = ramp((y + 0.5) / STORY_ART_HEIGHT, stops);
    for (let x = 0; x < STORY_WIDTH; x += 1) {
      const px = x + 0.5;
      let clear = (1 - fade) * (1 - ramp(Math.abs(px - half) / half, STORY_EDGE));
      if (pair) clear *= Math.min(1, Math.abs(px - half) / seam);
      const at = (y * STORY_WIDTH + x) * 4;
      png.data[at] = 6;
      png.data[at + 1] = 7;
      png.data[at + 2] = 9;
      png.data[at + 3] = Math.round((1 - clear) * 255);
    }
  }
  const src = `data:image/png;base64,${PNG.sync.write(png).toString('base64')}`;
  storyOverlays.set(key, src);
  return src;
}

/** The art across the top: one piece, or two sign panels facing each other, faded into the void (a pair's fade may end above its lower edge). */
function storyArt(images: string[], pairFade: readonly (readonly [number, number])[] = STORY_FADE) {
  const pair = images.length === 2;
  const panels = pair
    ? [storyArtPanel(images[0], { left: 0, width: STORY_WIDTH / 2 }, 1200, 0, true), storyArtPanel(images[1], { left: STORY_WIDTH / 2, width: STORY_WIDTH / 2 }, 1200, 0, false)]
    : [storyArtPanel(images[0], { left: 0, width: STORY_WIDTH }, 1680, 0, false)];
  return [...panels, h('img', { src: storyOverlay(pair, pair ? pairFade : STORY_FADE), width: STORY_WIDTH, height: STORY_ART_HEIGHT, style: { position: 'absolute', left: '0px', top: '0px', width: `${STORY_WIDTH}px`, height: `${STORY_ART_HEIGHT}px` } })];
}

/** A forecast's or score's "Reading confidence NN%" on a story, under its line. */
const storyConfidence = (label: string | null) => confidenceLine(label, 30, 18);

/** The lockup in its pill, centred under the apps' top bar. */
function storyLockup(front: ShareSign | null) {
  return h('div', { style: { display: 'flex', position: 'absolute', left: '0px', top: '296px', width: `${STORY_WIDTH}px`, justifyContent: 'center' } },
    h('div', { style: { display: 'flex', padding: '18px 30px', borderRadius: '999px', background: 'rgba(15,18,26,0.82)', border: `1px solid ${HAIRLINE}` } },
      lockupImage(STORY_LOCKUP, { name: INK, dot: CARD_MUTED, tld: INK_SOFT }, front)));
}

/** The pastel discs, each once, side by side. */
function storyDiscs(signs: readonly PreviewSign[], images: Map<ShareSign, string>, size = 100) {
  const sources = [...new Set(signs.map((sign) => (sign.slug ? images.get(sign.slug) : undefined)).filter((src): src is string => !!src))];
  return sources.length === 0 ? [] : [h('div', { style: { display: 'flex', marginBottom: '22px' } },
    ...sources.map((src, index) => h('img', { src, width: size, height: size, style: { width: `${size}px`, height: `${size}px`, marginLeft: index === 0 ? '0px' : '14px' } })))];
}

/** The site's text-link arrow, drawn: the renderer's fonts carry no arrow, and it would fetch one. */
const storyArrow = () => h('svg', { width: 30, height: 20, viewBox: '0 0 30 20', style: { marginLeft: '14px' } },
  h('path', { d: 'M1 10H27M19 2L27 10L19 18', fill: 'none', stroke: INK, 'stroke-width': 2.4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));

/** The way to try it, and the address a viewer can type. */
function storyAction(label: string, address: string, align: 'center' | 'flex-start' = 'center') {
  return h('div', { style: { display: 'flex', flexDirection: 'column', alignItems: align, marginTop: '52px' } },
    h('div', { style: { display: 'flex', alignItems: 'center', fontSize: 36, color: INK, paddingBottom: '8px', borderBottom: `2px solid ${HAIRLINE}` } }, label, storyArrow()),
    h('div', { style: { display: 'flex', fontSize: 30, color: MUTED, marginTop: '12px' } }, address));
}

/** A display size that keeps the longest line inside the story's column. */
const storyFit = (lines: string[], max: number, min: number) => fit(lines, STORY_WIDTH - 144, max, min);

const storyKicker = (text: string, hue: string, size = 46) =>
  h('div', { style: { display: 'flex', fontFamily: SERIF, fontStyle: 'italic', fontWeight: 400, fontSize: size, lineHeight: 1.25, color: hue, textAlign: 'center' } }, text);

const storyTitle = (text: string, size: number, align: 'center' | 'left' = 'center') =>
  h('div', { style: { display: 'flex', fontFamily: SERIF, fontWeight: 500, fontSize: size, lineHeight: 1.04, color: INK, textAlign: align, textWrap: 'balance', justifyContent: align === 'center' ? 'center' : 'flex-start' } }, text);

const storyLine = (text: string | VNode<any>[], size = 40, align: 'center' | 'left' = 'center') =>
  h('div', { style: { display: 'flex', fontSize: size, lineHeight: 1.38, color: INK_SOFT, marginTop: '24px', maxWidth: '880px', textAlign: align, textWrap: 'balance', justifyContent: align === 'center' ? 'center' : 'flex-start' } }, ...(typeof text === 'string' ? [text] : text));

/** The words' column, ending above the reply bar. */
function storyColumn(children: VNode<any>[], align: 'center' | 'flex-start' = 'center') {
  return h('div', { style: {
      display: 'flex', flexDirection: 'column', position: 'absolute', left: '72px', right: '72px', top: '560px', bottom: `${STORY_BOTTOM}px`,
      justifyContent: 'flex-end', alignItems: align,
    } }, ...children);
}

function storyFrame(art: string[], column: VNode<any>, front: ShareSign | null = null, pairFade: readonly (readonly [number, number])[] = STORY_FADE) {
  return h('div', { style: {
      width: `${STORY_WIDTH}px`, height: `${STORY_HEIGHT}px`, display: 'flex', position: 'relative', background: VOID, color: INK, fontFamily: 'Noto',
    } },
    ...storyArt(art, pairFade),
    storyLockup(front),
    column);
}

/** A score ring: the track, the arc in the two hues, the number and "out of 100". */
function storyRing(score: number, hues: [string, string], size: number, stroke: number, numberSize: number, labelSize: number) {
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const arc = Math.max(0.001, (score / 100) * circumference);
  const centre = size / 2;
  return h('div', { style: { display: 'flex', position: 'relative', width: `${size}px`, height: `${size}px`, alignItems: 'center', justifyContent: 'center', flexShrink: 0 } },
    h('svg', { width: size, height: size, viewBox: `0 0 ${size} ${size}`, style: { position: 'absolute', top: 0, left: 0 } },
      h('defs', null,
        h('linearGradient', { id: 'story-arc', x1: '1', y1: '0', x2: '0', y2: '1' },
          h('stop', { offset: '0', 'stop-color': hues[0] }),
          h('stop', { offset: '1', 'stop-color': hues[1] }))),
      h('circle', { cx: centre, cy: centre, r: radius, fill: 'rgba(6,7,9,0.72)', stroke: STORY_TRACK, 'stroke-width': stroke }),
      h('circle', {
        cx: centre, cy: centre, r: radius, fill: 'none', stroke: 'url(#story-arc)', 'stroke-width': stroke,
        'stroke-linecap': 'round', 'stroke-dasharray': `${arc.toFixed(2)} ${circumference.toFixed(2)}`,
        transform: `rotate(-90 ${centre} ${centre})`,
      })),
    h('div', { style: { display: 'flex', flexDirection: 'column', alignItems: 'center' } },
      h('div', { style: { display: 'flex', fontFamily: SERIF, fontWeight: 500, fontSize: numberSize, lineHeight: 1, color: INK } }, String(score)),
      h('div', { style: { display: 'flex', fontSize: labelSize, color: MUTED, marginTop: `${Math.round(numberSize * 0.06)}px` } }, 'out of 100')));
}

/** Compatibility (A, the score as a trophy): both panels, the discs, the ring, the verdict and the two Sun signs (or Person A and Person B). */
export function compatibilityStory(model: CompatibilityCardModel, images: Map<ShareSign, string>, art: string[]) {
  const nameSize = storyFit([`${model.first} and ${model.second}`], 96, 56);
  const areas = model.areas.map((area, index) => `${index === 0 ? area.label : area.label.toLowerCase()} ${area.value}`).join(', ');
  return storyFrame(art, storyColumn([
    ...storyDiscs(model.people, images),
    storyRing(model.score, model.ring, 400, 22, 168, 34),
    h('div', { style: { display: 'flex', fontFamily: SERIF, fontStyle: 'italic', fontWeight: 400, fontSize: 50, lineHeight: 1.2, color: INK_SOFT, marginTop: '30px', textAlign: 'center' } }, model.verdict),
    h('div', { style: { display: 'flex', alignItems: 'baseline', justifyContent: 'center', flexWrap: 'wrap', fontFamily: SERIF, fontWeight: 500, fontSize: nameSize, lineHeight: 1.05, color: INK, marginTop: '6px' } },
      model.first,
      h('span', { style: { fontStyle: 'italic', fontWeight: 400, color: INK_SOFT, marginLeft: `${Math.round(nameSize * 0.26)}px`, marginRight: `${Math.round(nameSize * 0.26)}px` } }, 'and'),
      model.second),
    storyLine(`${areas}.`, 36),
    ...storyConfidence(model.confidence),
    storyAction('Check your own compatibility', 'zodiacs.org/compatibility'),
  ]), model.people[0].slug);
}

/** A date (C, the keepsake): the wedding piece or the Sun's panel, the occasion, and the score kept small. */
export function occasionStory(model: OccasionCardModel, images: Map<ShareSign, string>, art: string[]) {
  return storyFrame(art, storyColumn([
    ...storyDiscs(model.signs, images),
    storyKicker('The sky on the day', model.ring[0]),
    storyTitle(model.headline, storyFit([model.headline], 110, 64)),
    h('div', { style: { display: 'flex', alignItems: 'center', marginTop: '34px' } },
      storyRing(model.score, model.ring, 150, 10, 56, 17),
      h('div', { style: { display: 'flex', fontSize: 40, lineHeight: 1.25, color: INK, marginLeft: '28px', maxWidth: '560px' } }, model.verdict)),
    storyLine(model.when, 34),
    ...storyConfidence(model.confidence),
    storyAction('Rate your own date', 'zodiacs.org/occasions'),
  ]));
}

/** A birthday (C, the keepsake): its sign's panel, or a cusp date's two signs facing each other. */
export function birthdayStory(model: BirthdayCardModel, images: Map<ShareSign, string>, art: string[]) {
  return storyFrame(art, storyColumn([
    ...storyDiscs(model.signs, images),
    storyKicker('A birthday', model.hue),
    storyTitle(model.title, storyFit([model.title], 112, 64)),
    storyLine(model.line),
    storyAction('Find your own birthday', 'zodiacs.org/birthday'),
  ]), model.signs.length === 1 ? model.signs[0].slug : null);
}

/** The sky calendar (B, the event as a quote): the Sky dial, the event in large italic, and what the calendar is. */
export function skyCalendarStory(model: SkyCalendarCardModel, art: string[]) {
  return storyFrame(art, storyColumn([
    storyKicker('Sky calendar', HUES.scorpio),
    h('div', { style: { display: 'flex', marginTop: '22px', paddingLeft: '36px', borderLeft: `3px solid ${HUES.scorpio}` } },
      h('div', { style: { display: 'flex', fontFamily: SERIF, fontStyle: 'italic', fontWeight: 400, fontSize: 78, lineHeight: 1.12, color: INK, maxWidth: '860px' } }, model.line)),
    h('div', { style: { display: 'flex', fontFamily: SERIF, fontWeight: 500, fontSize: 52, lineHeight: 1.1, color: INK, marginTop: '56px' } }, 'The sky in your calendar'),
    h('div', { style: { display: 'flex', fontSize: 34, color: MUTED, marginTop: '10px' } }, model.span),
    storyAction('Add it to your calendar', 'zodiacs.org/sky-calendar', 'flex-start'),
  ], 'flex-start'));
}

/** A horoscope (C, the keepsake): the sign's panel, the day, week, month or year, the sign, the reading's own line and its confidence. */
export function horoscopeStory(model: HoroscopeCardModel, images: Map<ShareSign, string>, art: string[]) {
  return storyFrame(art, storyColumn([
    ...storyDiscs([model.sign], images),
    storyKicker(model.kicker, model.hue),
    storyTitle(model.signName, storyFit([model.signName], 124, 72)),
    storyLine(model.line),
    ...storyConfidence(signReading(model.confidence)),
    storyAction('Read your own horoscope', 'zodiacs.org/horoscopes'),
  ]), model.sign.slug);
}

/** Chart twins (C, the keepsake): the cameos, the discs, the first twin and how many share the signs. */
export function chartTwinsStory(model: ChartTwinsCardModel, images: Map<ShareSign, string>, art: string[]) {
  return storyFrame(art, storyColumn([
    ...storyDiscs(model.signs, images),
    storyKicker('Chart twins', model.hue),
    storyTitle(model.quote, storyFit([model.quote], 100, 60)),
    storyLine(`${model.count}.`),
    storyAction('Find your chart twins', 'zodiacs.org/chart-twins'),
  ]), model.sun);
}

/** A famous chart (A, the name as a trophy): the Sun sign's panel, the disc, the name large, the Sun's degree and who they were. */
export function famousChartStory(model: FamousChartCardModel, images: Map<ShareSign, string>, art: string[]) {
  return storyFrame(art, storyColumn([
    ...storyDiscs([model.sign], images),
    storyTitle(model.name, storyFit([model.name], 132, 72)),
    h('div', { style: { display: 'flex', fontFamily: SERIF, fontStyle: 'italic', fontWeight: 400, fontSize: 52, lineHeight: 1.2, color: INK_SOFT, marginTop: '28px' } }, model.sunLine),
    storyLine(commaLine(`${model.born}.`)),
    storyAction(`Open ${model.name}’s chart`, `zodiacs.org/people/${model.slug}`),
  ]), model.sign.slug);
}

/**
 * The page's address as the retrograde story prints it, on the site the share was opened from: the request's origin
 * is the validated one the share page links with (requestOrigin), so a staging share never points at production,
 * where the page may be switched off.
 */
export function retrogradeForYouStoryAddress(requestUrl: string): string {
  const host = new URL(requestUrl).host.toLowerCase();
  return `${host === 'www.zodiacs.org' ? 'zodiacs.org' : host}/retrogrades/for-you`;
}

/** A retrograde in one person's chart (C, the keepsake): the Sky dial, the planet, the published window and what that retrograde means in general. */
export function retrogradeForYouStory(model: RetrogradeForYouCardModel, art: string[], address = 'zodiacs.org/retrogrades/for-you') {
  return storyFrame(art, storyColumn([
    storyKicker('Retrogrades in my chart', model.hue),
    storyTitle(model.title, storyFit([model.title], 112, 64)),
    storyLine(model.span),
    storyLine(model.line, 36),
    ...storyConfidence(model.confidence),
    storyAction('See your retrogrades', address),
  ]));
}

/** A life milestone (C, the keepsake): the hourglass, the milestone, and the age kept small beside what the milestone is. No dates. */
export function milestoneStory(model: MilestoneCardModel, art: string[]) {
  return storyFrame(art, storyColumn([
    storyKicker('Life milestones', model.hue),
    storyTitle(model.title, storyFit([model.title], 112, 64)),
    h('div', { style: { display: 'flex', alignItems: 'center', marginTop: '40px', padding: '18px 40px 18px 18px', borderRadius: '999px', background: 'rgba(15,18,26,0.82)', border: `1px solid ${HAIRLINE}` } },
      ageRing(model.age, model.hue, 176, 3, 76, 22),
      h('div', { style: { display: 'flex', flexDirection: 'column', marginLeft: '30px', maxWidth: '560px' } },
        h('div', { style: { display: 'flex', fontSize: 34, lineHeight: 1.3, color: INK_SOFT, textWrap: 'balance' } }, model.line))),
    storyAction('When is yours?', 'zodiacs.org/occasions/milestones'),
  ]));
}

/** The big three (A, the three as a list): the Sun's panel facing the Moon's, and the rows, each with its disc. */
export function bigThreeStory(model: BigThreeCardModel, images: Map<ShareSign, string>, art: string[]) {
  const size = fit(model.rows.map((row) => row.text), STORY_WIDTH - 144 - 120, 92, 56);
  return storyFrame(art, storyColumn([
    storyKicker('The big three', model.hue),
    h('div', { style: { display: 'flex', flexDirection: 'column', alignItems: 'flex-start', marginTop: '10px' } }, ...model.rows.map((row) => bigThreeRow(row, images, size, 84, 26))),
    storyAction('Find your big three', 'zodiacs.org/big-three'),
  ]), model.sun, STORY_PAIR_FADE);
}

/** The Vedic Sun sign: the Sun's panel, its row with its disc, the ayanamsa and the way to find yours. */
export function vedicSignsStory(model: VedicSignsCardModel, images: Map<ShareSign, string>, art: string[]) {
  const size = fit(model.rows.map((row) => row.text), STORY_WIDTH - 144 - 120, 84, 52);
  return storyFrame(art, storyColumn([
    storyKicker('Vedic Sun sign', model.hue),
    h('div', { style: { display: 'flex', flexDirection: 'column', alignItems: 'flex-start', marginTop: '6px' } }, ...model.rows.map((row) => vedicRow(row, images, size, 80, 22))),
    storyLine(`Read with the ${model.ayanamsa}.`, 36),
    storyAction('Find your Vedic signs', 'zodiacs.org/vedic-signs'),
  ]), model.sun, STORY_PAIR_FADE);
}

/** The Chinese zodiac (A, the animal as a trophy): the animal's piece across the top, around where it stands, and the animal, its own element, the yin or yang of its years and its associations. Never a year. */
export function chineseZodiacStory(model: ChineseZodiacCardModel, art: string) {
  return h('div', { style: { width: `${STORY_WIDTH}px`, height: `${STORY_HEIGHT}px`, display: 'flex', position: 'relative', background: VOID, color: INK, fontFamily: 'Noto' } },
    focusedPanel(art, { left: 0, top: 0, width: STORY_WIDTH, height: 1120 }, CHINESE_FOCUS[model.slug] ?? 0.5),
    h('img', { src: storyOverlay(false), width: STORY_WIDTH, height: STORY_ART_HEIGHT, style: { position: 'absolute', left: '0px', top: '0px', width: `${STORY_WIDTH}px`, height: `${STORY_ART_HEIGHT}px` } }),
    storyLockup(null),
    storyColumn([
      storyKicker('Chinese zodiac', INK_SOFT),
      storyTitle(model.title, storyFit([model.title], 112, 64)),
      h('div', { style: { display: 'flex', fontFamily: SERIF, fontStyle: 'italic', fontWeight: 400, fontSize: 52, lineHeight: 1.2, color: INK_SOFT, marginTop: '22px' } }, model.detail),
      storyLine(model.association, 38),
      storyAction(`Read about the ${model.name}`, `zodiacs.org/learn/chinese-zodiac/${model.slug}`),
    ]));
}

/** An invitation to compare charts (C, the keepsake): the two panels facing each other, the discs and the invitation. */
export function inviteStory(model: InviteCardModel, images: Map<ShareSign, string>, art: string[]) {
  return storyFrame(art, storyColumn([
    ...storyDiscs(model.signs, images),
    storyKicker('An invitation', model.hue),
    storyTitle('Compare our charts', storyFit(['Compare our charts'], 112, 64)),
    storyLine(model.line),
    storyAction('Invite someone to compare charts', 'zodiacs.org/compatibility/invite'),
  ]), model.front, STORY_PAIR_FADE);
}

/** The personal day (C, the keepsake): the art of the person's Sun sign, the day, the Sun sign and a plain line. */
export function yourDayStory(model: YourDayCardModel, art: string[]) {
  return storyFrame(art, storyColumn([
    storyKicker(model.kicker, model.hue),
    storyTitle(model.title, storyFit([model.title], 112, 64)),
    storyLine(model.line),
    ...storyConfidence(model.confidence),
    storyAction('Read your day', 'zodiacs.org/your-day'),
  ]));
}

// ── The 2027 almanac's cover, as a story ─────────────────────────────
//
// The cover a reader can draw on their own device (src/lib/yearbook/cover-card.ts),
// drawn here from the link alone, so its share page can offer it too: the void in a
// double hairline rule, the plate at 440 px, the kicker and the title, the signs, the
// year score and its tier, the cadence of the months the link holds against the
// year's eclipses and Mercury's retrogrades, under it the reading's basis with its
// "Reading confidence NN%", apart from the score and the tier, and at the foot the
// address over the lockup turned to the Sun sign. Its geometry and baselines are the
// device card's, held equal by the test, so the two pictures match line for line; the
// signs, the initials, the basis and the address are set in Noto Sans, as the 1200 ×
// 630 cover sets them, since the renderer has no mono face. Unlike the stories on art,
// it keeps no pill under the apps' top bar: it signs at the foot, as the device card
// does, inside the safe area.

/** The plate's square: 440 px, centred under the kicker (COVER_PLATE on the device card). */
export const ALMANAC_STORY_PLATE = Object.freeze({ size: 440, left: (STORY_WIDTH - 440) / 2, top: 348 });

/** The cadence strip: twelve columns, pace 10 at its top and 0 at its foot, an ordinary month (5) on its middle line (COVER_STRIP). */
export const ALMANAC_STORY_STRIP = Object.freeze({ left: 150, width: 780, top: 1306, bottom: 1426 });
const ALMANAC_STRIP_COLUMN = ALMANAC_STORY_STRIP.width / 12;

/**
 * The baselines of the words for signs on one line, the device card's
 * (COVER_LINES), and the lockup's centre line (STORY_LOCKUP.centerY there).
 * The address sits 4 px higher than the device card's, so the ring clears it
 * by more; the lockup ends about 40 px above the story's lower safe line (1700).
 */
export const ALMANAC_STORY_LINES = Object.freeze({
  kicker: 306,
  title: 918,
  signs: 988,
  score: 1158,
  tier: 1233,
  initials: ALMANAC_STORY_STRIP.bottom + 58,
  basis: ALMANAC_STORY_STRIP.bottom + 102,
  address: 1590,
  lockup: 1640,
});

/**
 * The device card breaks its signs line where 28 px mono fills 900 px: 53
 * characters. The story breaks it in the same places, between its parts only.
 * The Sun and the Moon always fit together, so it never takes a third line.
 */
export const ALMANAC_STORY_SIGNS_CHARS = 53;
/** A second signs line's leading. Its room is made above it: the title and the signs rise by all of it, the plate by three quarters and the kicker by half, so nothing under the signs moves. */
const ALMANAC_SIGNS_LEADING = 40;
const ALMANAC_SIGNS_SIZE = 30;
const ALMANAC_STORY_SCORE = 168;

/** The signs line's parts on as few lines as the device card puts them, never broken inside a part, so no line ends on a middle dot. */
export function almanacStorySignsLines(share: Pick<YearbookCoverShare, 'sun' | 'moon' | 'rising'>): string[] {
  const lines: string[] = [];
  for (const part of yearbookCoverSignsLine(share).split(' · ').filter(Boolean)) {
    const last = lines.at(-1);
    if (last !== undefined && `${last} · ${part}`.length <= ALMANAC_STORY_SIGNS_CHARS) lines[lines.length - 1] = `${last} · ${part}`;
    else lines.push(part);
  }
  return lines;
}

export interface AlmanacStoryLayout {
  signs: string[];
  /** Baselines, and the plate's top edge and the lockup's centre line, in px from the top. */
  kicker: number;
  plateTop: number;
  title: number;
  signLines: number[];
  score: number;
  tier: number;
  initials: number;
  basis: number;
  address: number;
  lockup: number;
}

/** Where a cover's words sit: signs on two lines make their room above them, as on the device card. */
export function almanacStoryLayout(share: Pick<YearbookCoverShare, 'sun' | 'moon' | 'rising'>): AlmanacStoryLayout {
  const lines = ALMANAC_STORY_LINES;
  const signs = almanacStorySignsLines(share);
  const lift = Math.min(1, Math.max(0, signs.length - 1)) * ALMANAC_SIGNS_LEADING;
  return {
    signs,
    kicker: lines.kicker - lift / 2,
    plateTop: ALMANAC_STORY_PLATE.top - (lift * 3) / 4,
    title: lines.title - lift,
    signLines: signs.map((_, index) => lines.signs - lift + index * ALMANAC_SIGNS_LEADING),
    score: lines.score,
    tier: lines.tier,
    initials: lines.initials,
    basis: lines.basis,
    address: lines.address,
    lockup: lines.lockup,
  };
}

export interface AlmanacStoryStripMonth {
  index: number;
  initial: string;
  sign: string;
  x: number;
  pace: number | null;
  y: number | null;
}

export interface AlmanacStoryStrip {
  months: AlmanacStoryStripMonth[];
  /** The line through the months the link holds: a spline for the year, January's own level for the January edition. */
  path: string | null;
  eclipses: { x: number; type: 'solar' | 'lunar'; sign: string }[];
  loops: { x1: number; x2: number }[];
}

const almanacStripY = (pace: number) => ALMANAC_STORY_STRIP.bottom - (Math.max(0, Math.min(10, pace)) / 10) * (ALMANAC_STORY_STRIP.bottom - ALMANAC_STORY_STRIP.top);
const almanacStripX = (index: number) => ALMANAC_STORY_STRIP.left + (index + 0.5) * ALMANAC_STRIP_COLUMN;
const almanacStripAt = (position: number) => ALMANAC_STORY_STRIP.left + Math.min(Math.max(position, 0), 12) * ALMANAC_STRIP_COLUMN;

/** What the story's cadence strip draws, worked out apart from the drawing so the test can hold it to the device card's. */
export function almanacStoryStrip(share: Pick<YearbookCoverShare, 'paces'>, marks: PlateSkyMarks | null): AlmanacStoryStrip {
  const paces = platePaces(share.paces.length === 12 ? share.paces : share.paces.slice(0, 1));
  const months = MONTH_SEASON_SIGNS.map((sign, index): AlmanacStoryStripMonth => {
    const pace = paces[index];
    return { index, initial: MONTH_NAMES[index].charAt(0), sign, x: almanacStripX(index), pace, y: pace === null ? null : almanacStripY(pace) };
  });
  const held = months.filter((month) => month.pace !== null);
  const path = held.length === 12
    ? splinePath(held.map((month) => [month.x, month.y!] as const))
    : held.length === 1
      ? `M${almanacStripX(0) - ALMANAC_STRIP_COLUMN / 2 + 8} ${held[0].y}L${almanacStripX(0) + ALMANAC_STRIP_COLUMN / 2 - 8} ${held[0].y}`
      : null;
  return {
    months,
    path,
    eclipses: (marks?.eclipses ?? []).map((eclipse) => ({ x: almanacStripAt(eclipse.position), type: eclipse.type, sign: eclipse.sign })),
    loops: (marks?.loops ?? []).map((loop) => ({ x1: almanacStripAt(loop.start), x2: almanacStripAt(loop.end) })),
  };
}

/** The top of a line box at line height 1 whose baseline sits at `baseline`: the renderer leaves `foot` of the size under the baseline. */
const lineTop = (baseline: number, size: number, foot: number) => Math.round((baseline - (1 - foot) * size) * 10) / 10;

/** One line of words centred across the story, its baseline at `baseline`. */
function almanacStoryLine(text: string, baseline: number, size: number, foot: number, style: Record<string, unknown>) {
  return h('div', { style: {
    display: 'flex', justifyContent: 'center', position: 'absolute', left: '0px', top: `${lineTop(baseline, size, foot)}px`,
    width: `${STORY_WIDTH}px`, height: `${size}px`, fontSize: size, lineHeight: 1, whiteSpace: 'nowrap', ...style,
  } }, text);
}

/** The cadence as the device card draws it: the ordinary month's line, the season discs, the held months' line and points, the eclipses above and Mercury's loops below. */
function almanacStripSvg(strip: AlmanacStoryStrip) {
  const { left, width, top, bottom } = ALMANAC_STORY_STRIP;
  const middle = almanacStripY(5);
  const from = top - 40;
  const height = bottom + 40 - from;
  const hue = (sign: string) => HUES[sign] ?? MUTED;
  const eclipseY = top - 22;
  return h('svg', { width: STORY_WIDTH, height, viewBox: `0 ${from} ${STORY_WIDTH} ${height}` },
    h('line', { x1: left, y1: middle, x2: left + width, y2: middle, stroke: HAIRLINE, 'stroke-width': 1.5 }),
    // A month the link does not hold: a short stub on the middle line, as the ribbon draws it.
    ...strip.months.filter((month) => month.pace === null).map((month) => h('line', {
      x1: two(month.x - ALMANAC_STRIP_COLUMN / 2 + 10), y1: middle, x2: two(month.x + ALMANAC_STRIP_COLUMN / 2 - 10), y2: middle, stroke: PLATE_RING, 'stroke-width': 2,
    })),
    ...strip.months.map((month) => h('circle', { cx: two(month.x), cy: middle, r: 6, fill: hue(month.sign), opacity: month.pace === null ? 0.55 : 0.95 })),
    ...(strip.path ? [h('path', { d: strip.path, fill: 'none', stroke: INK, 'stroke-width': 3, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })] : []),
    ...strip.months.flatMap((month) => (month.y === null ? [] : [
      h('circle', { cx: two(month.x), cy: two(month.y), r: 7, fill: INK }),
      h('circle', { cx: two(month.x), cy: two(month.y), r: 3.5, fill: hue(month.sign) }),
    ])),
    ...strip.eclipses.flatMap((eclipse): VNode<any>[] => (eclipse.type === 'solar'
      ? [h('circle', { cx: two(eclipse.x), cy: eclipseY, r: 7.5, fill: hue(eclipse.sign) }), h('circle', { cx: two(eclipse.x), cy: eclipseY, r: 3.2, fill: VOID })]
      : [h('circle', { cx: two(eclipse.x), cy: eclipseY, r: 6, fill: 'none', stroke: hue(eclipse.sign), 'stroke-width': 2 })])),
    ...strip.loops.flatMap((loop) => [16, 23].map((offset) => h('line', {
      x1: two(loop.x1), y1: bottom + offset, x2: two(loop.x2), y2: bottom + offset, stroke: HUES.gemini, 'stroke-opacity': 0.85, 'stroke-width': 2,
    }))));
}

/**
 * The almanac's cover as a 1080 × 1920 story, from its link and the sky
 * everyone shares: the signs, the year score and its tier, the plate and the
 * cadence of each month's pace the link holds, the reading's basis with its
 * "Reading confidence NN%" under the cadence, and the lockup turned to the Sun
 * sign. It carries no name, cover line or birth detail, and no price or offer.
 */
export function yearbookCoverStoryCard(share: YearbookCoverShare, marks: PlateSkyMarks) {
  const layout = almanacStoryLayout(share);
  const strip = almanacStoryStrip(share, marks);
  const { left, width, top } = ALMANAC_STORY_STRIP;
  const serif =(weight: number, italic = false) => ({ fontFamily: SERIF, fontWeight: weight, ...(italic ? { fontStyle: 'italic' } : {}) });
  // The score's row aligns its boxes' feet; each smaller run is lifted onto the number's baseline.
  const scoreLift = (size: number) => Math.round((ALMANAC_STORY_SCORE - size) * GARAMOND_FOOT * 10) / 10;
  return h('div', { style: { width: `${STORY_WIDTH}px`, height: `${STORY_HEIGHT}px`, display: 'flex', position: 'relative', background: VOID, color: INK, fontFamily: 'Noto' } },
    h('div', { style: { display: 'flex', position: 'absolute', left: '24px', top: '24px', width: `${STORY_WIDTH - 48}px`, height: `${STORY_HEIGHT - 48}px`, border: '1.5px solid #1C2130', borderRadius: '32px' } }),
    h('div', { style: { display: 'flex', position: 'absolute', left: '36px', top: '36px', width: `${STORY_WIDTH - 72}px`, height: `${STORY_HEIGHT - 72}px`, border: `1px solid ${PLATE_RING}`, borderRadius: '22px' } }),
    almanacStoryLine(ALMANAC_WORDS.kicker, layout.kicker, 44, GARAMOND_FOOT, { ...serif(400, true), color: MUTED }),
    h('div', { style: { display: 'flex', position: 'absolute', left: `${ALMANAC_STORY_PLATE.left}px`, top: `${layout.plateTop}px` } }, almanacPlate(share, marks, ALMANAC_STORY_PLATE.size)),
    almanacStoryLine(ALMANAC_WORDS.shareImageTitle, layout.title, 132, GARAMOND_FOOT, { ...serif(500), color: INK }),
    // Each signs line is kept whole: the breaks are made between the parts above, never by the renderer.
    ...layout.signs.map((line, index) => almanacStoryLine(line.replaceAll(' ', ' '), layout.signLines[index], ALMANAC_SIGNS_SIZE, NOTO_FOOT, { color: INK_SOFT, letterSpacing: '0.4px' })),
    h('div', { style: {
      display: 'flex', justifyContent: 'center', alignItems: 'flex-end', position: 'absolute', left: '0px',
      top: `${lineTop(layout.score, ALMANAC_STORY_SCORE, GARAMOND_FOOT)}px`, width: `${STORY_WIDTH}px`, height: `${ALMANAC_STORY_SCORE}px`,
    } },
    h('div', { style: { display: 'flex', ...serif(400, true), fontSize: 36, lineHeight: 1, color: MUTED, marginRight: '22px', marginBottom: `${scoreLift(36)}px` } }, ALMANAC_WORDS.yearScoreLabel),
    h('div', { style: { display: 'flex', ...serif(500), fontSize: ALMANAC_STORY_SCORE, lineHeight: 1, color: INK } }, share.score.toFixed(1)),
    h('div', { style: { display: 'flex', ...serif(400), fontSize: 44, lineHeight: 1, color: MUTED, marginLeft: '18px', marginBottom: `${scoreLift(44)}px` } }, ALMANAC_WORDS.outOfTen)),
    almanacStoryLine(scoreTier(share.score).label, layout.tier, 56, GARAMOND_FOOT, { ...serif(400), color: INK }),
    h('div', { style: { display: 'flex', position: 'absolute', left: '0px', top: `${top - 40}px` } }, almanacStripSvg(strip)),
    h('div', { style: { display: 'flex', position: 'absolute', left: `${left}px`, top: `${lineTop(layout.initials, 22, NOTO_FOOT)}px`, width: `${width}px`, height: '22px' } },
      ...strip.months.map((month) => h('div', { style: { display: 'flex', justifyContent: 'center', width: `${ALMANAC_STRIP_COLUMN}px`, fontSize: 22, lineHeight: 1, color: MUTED } }, month.initial))),
    // The reading's basis and its confidence, under the cadence it reads: never beside the score or the tier.
    almanacStoryLine(yearbookCoverBasis(share.confidence), layout.basis, 22, NOTO_FOOT, { color: MUTED, letterSpacing: '0.3px' }),
    almanacStoryLine(`zodiacs.org${ALMANAC_PATH}`, layout.address, 24, NOTO_FOOT, { color: MUTED }),
    h('div', { style: { display: 'flex', justifyContent: 'center', alignItems: 'center', position: 'absolute', left: '0px', top: `${layout.lockup - 30}px`, width: `${STORY_WIDTH}px`, height: '60px' } },
      lockupImage(STORY_LOCKUP, { name: INK, dot: CARD_MUTED, tld: INK_SOFT }, share.sun)));
}

const renderStory = (element: VNode<any>) => renderImage(element, STORY_SIZE);

export async function handleCompatibilityStoryRequest(request: Request): Promise<Response> {
  if (request.method !== 'GET') return errorResponse(405);
  const retired = retiredFor('compatibility', request, true);
  if (retired) return retired;
  const share = readCompatibilityShare(new URL(request.url).searchParams);
  if (!share) return errorResponse(400);
  const model = compatibilityCardModel(share);
  const [images, art] = await Promise.all([discImages(model.people), Promise.all(compatibilityArt(share).map(artImage))]).catch(() => [null, null] as const);
  if (!images || !art) return errorResponse(503);
  return renderStory(compatibilityStory(model, images, art));
}

export async function handleOccasionStoryRequest(request: Request): Promise<Response> {
  if (request.method !== 'GET') return errorResponse(405);
  const retired = retiredFor('occasion', request, true);
  if (retired) return retired;
  const share = readOccasionShare(new URL(request.url).searchParams);
  if (!share) return errorResponse(400);
  const model = occasionCardModel(share);
  const [images, art] = await Promise.all([discImages(model.signs), Promise.all(occasionArt(share).map(artImage))]).catch(() => [null, null] as const);
  if (!images || !art) return errorResponse(503);
  return renderStory(occasionStory(model, images, art));
}

async function storyFor(signs: readonly PreviewSign[], art: ShareArt[], draw: (images: Map<ShareSign, string>, art: string[]) => VNode<any>): Promise<Response> {
  const [images, pictures] = await Promise.all([discImages(signs), Promise.all(art.map(artImage))]).catch(() => [null, null] as const);
  if (!images || !pictures) return errorResponse(503);
  return renderStory(draw(images, pictures));
}

export async function handleBirthdayStoryRequest(request: Request): Promise<Response> {
  if (request.method !== 'GET') return errorResponse(405);
  const share = parseBirthdayShare(new URL(request.url).searchParams);
  if (!share) return errorResponse(400);
  const data = await loadShareData().catch(() => null);
  if (!data) return errorResponse(503);
  const model = birthdayCardModel(share, data.birthdays, famousOn(data, share));
  if (!model) return errorResponse(400);
  return storyFor(model.signs, artOfSigns(model.signs), (images, art) => birthdayStory(model, images, art));
}

export async function handleSkyCalendarStoryRequest(request: Request): Promise<Response> {
  if (request.method !== 'GET') return errorResponse(405);
  const share = parseSkyCalendarShare(new URL(request.url).searchParams);
  if (!share) return errorResponse(400);
  const data = await loadShareData().catch(() => null);
  if (!data) return errorResponse(503);
  const model = skyCalendarCardModel(share, data.skyEvents);
  if (!model) return errorResponse(400);
  return storyFor([], ['photo-sky-calendar'], (_images, art) => skyCalendarStory(model, art));
}

export async function handleHoroscopeStoryRequest(request: Request): Promise<Response> {
  if (request.method !== 'GET') return errorResponse(405);
  const share = parseHoroscopeShare(new URL(request.url).searchParams);
  if (!share) return errorResponse(400);
  const model = await horoscopeModel(share);
  if (model === 'unavailable') return errorResponse(503);
  if (!model) return errorResponse(400);
  return storyFor([model.sign], [share.sign], (images, art) => horoscopeStory(model, images, art));
}

export async function handleChartTwinsStoryRequest(request: Request): Promise<Response> {
  if (request.method !== 'GET') return errorResponse(405);
  const share = parseChartTwinsShare(new URL(request.url).searchParams);
  if (!share) return errorResponse(400);
  const data = await loadShareData().catch(() => null);
  if (!data) return errorResponse(503);
  const model = chartTwinsCardModel(share, data.people);
  if (!model) return errorResponse(400);
  return storyFor(model.signs, ['photo-chart-twins'], (images, art) => chartTwinsStory(model, images, art));
}

export async function handleFamousChartStoryRequest(request: Request): Promise<Response> {
  if (request.method !== 'GET') return errorResponse(405);
  const share = parseFamousChartShare(new URL(request.url).searchParams);
  if (!share) return errorResponse(400);
  const data = await loadShareData().catch(() => null);
  if (!data) return errorResponse(503);
  const model = famousChartCardModel(share, data.people);
  if (!model) return errorResponse(400);
  return storyFor([model.sign], artOfSigns([model.sign]), (images, art) => famousChartStory(model, images, art));
}

export async function handleMilestoneStoryRequest(request: Request): Promise<Response> {
  if (request.method !== 'GET') return errorResponse(405);
  const retired = retiredFor('milestone', request, true);
  if (retired) return retired;
  const share = parseMilestoneShare(new URL(request.url).searchParams);
  if (!share) return errorResponse(400);
  const model = milestoneCardModel(share);
  return storyFor([], ['photo-milestones'], (_images, art) => milestoneStory(model, art));
}

export async function handleBigThreeStoryRequest(request: Request): Promise<Response> {
  if (request.method !== 'GET') return errorResponse(405);
  const share = parseBigThreeShare(new URL(request.url).searchParams);
  if (!share) return errorResponse(400);
  const model = bigThreeCardModel(share);
  return storyFor(model.signs, bigThreeArt(share), (images, art) => bigThreeStory(model, images, art));
}

export async function handleVedicSignsStoryRequest(request: Request): Promise<Response> {
  if (request.method !== 'GET') return errorResponse(405);
  const share = parseVedicSignsShare(new URL(request.url).searchParams);
  if (!share) return errorResponse(400);
  const model = vedicSignsCardModel(share);
  return storyFor(model.signs, [share.sun], (images, art) => vedicSignsStory(model, images, art));
}

export async function handleRetrogradeForYouStoryRequest(request: Request): Promise<Response> {
  if (request.method !== 'GET') return errorResponse(405);
  const share = parseRetrogradeForYouShare(new URL(request.url).searchParams);
  if (!share) return errorResponse(400);
  const data = await loadShareData().catch(() => null);
  if (!data) return errorResponse(503);
  const model = retrogradeForYouCardModel(share, data.skyEvents);
  if (!model) return errorResponse(400);
  const address = retrogradeForYouStoryAddress(request.url);
  return storyFor([], retrogradeForYouArt(share), (_images, art) => retrogradeForYouStory(model, art, address));
}

export async function handleChineseZodiacStoryRequest(request: Request): Promise<Response> {
  if (request.method !== 'GET') return errorResponse(405);
  const retired = retiredFor('chinese-zodiac', request, true);
  if (retired) return retired;
  const share = parseChineseZodiacShare(new URL(request.url).searchParams);
  const model = share ? chineseZodiacCardModel(share) : null;
  if (!model) return errorResponse(400);
  const art = await artImage(chineseArt(model.slug)).catch(() => null);
  if (!art) return errorResponse(503);
  return renderStory(chineseZodiacStory(model, art));
}

export async function handleInviteStoryRequest(request: Request): Promise<Response> {
  if (request.method !== 'GET') return errorResponse(405);
  const share = parseInviteShare(new URL(request.url).searchParams);
  if (!share) return errorResponse(400);
  const model = inviteCardModel(share);
  return storyFor(model.signs, artOfSigns(model.signs), (images, art) => inviteStory(model, images, art));
}

/** The almanac's cover as a story: drawn from the link alone and the sky everyone shares, as a PNG, as its preview image is. */
export async function handleYearbookCoverStoryRequest(request: Request): Promise<Response> {
  if (request.method !== 'GET') return errorResponse(405);
  const share = parseYearbookCoverShare(new URL(request.url).searchParams);
  if (!share) return errorResponse(400);
  const marks = await loadAlmanacMarks().catch(() => null);
  if (!marks) return errorResponse(503);
  return renderImage(yearbookCoverStoryCard(share, marks), STORY_SIZE, 'png');
}

// ── The page a share link opens ──────────────────────────────────────

const PAGE_STYLE = `@font-face{font-family:"EB Garamond";src:url(/fonts/eb-garamond-latin-500-normal.woff2) format("woff2");font-weight:500;font-display:swap}
@font-face{font-family:"EB Garamond";src:url(/fonts/eb-garamond-latin-400-normal.woff2) format("woff2");font-weight:400;font-display:swap}
@font-face{font-family:"Instrument Sans";src:url(/fonts/instrument-sans-latin-wght-normal.woff2) format("woff2");font-weight:400 700;font-display:swap}
@font-face{font-family:"EB Garamond";src:url(/fonts/eb-garamond-cyrillic-500-normal.woff2) format("woff2");font-weight:500;font-display:swap;unicode-range:U+0400-045F,U+0490-0491}
@font-face{font-family:"Instrument Sans";src:url(/fonts/golos-text-cyr-a.woff2) format("woff2");font-weight:400 600;font-display:swap;unicode-range:U+0400-04FF}
:root{color-scheme:dark;--void:${VOID};--ink:${INK};--ink-2:${INK_SOFT};--muted:${MUTED};--hairline:${HAIRLINE}}
*{box-sizing:border-box}
body{margin:0;background:var(--void);color:var(--ink);font:400 17px/1.55 "Instrument Sans",system-ui,sans-serif}
main{max-width:880px;margin:0 auto;padding:28px 16px 56px}
.brand{display:inline-flex;align-items:center;gap:10px;min-height:44px;color:var(--ink);text-decoration:none;white-space:nowrap;direction:ltr}
.brand svg{flex:none;overflow:visible}
.brand-name{font:400 13px/1 "EB Garamond",Georgia,serif;letter-spacing:.2em;text-transform:uppercase}
.brand-sep{margin:0 .2em;color:var(--muted)}
.brand-tld{font-weight:500;color:var(--ink-2)}
h1{font:500 clamp(30px,6vw,46px)/1.1 "EB Garamond",Georgia,serif;margin:28px 0 18px;letter-spacing:-.01em}
.card{display:block;width:100%;height:auto;aspect-ratio:1200/630;border:1px solid var(--hairline);border-radius:18px;background:var(--void)}
.lede + small{display:block;max-width:70ch;color:var(--ink-2)}
.lede{margin:22px 0 0;color:var(--ink);max-width:62ch}
.cta{display:inline-block;margin:26px 0 0;padding:14px 26px;border-radius:999px;background:var(--ink);color:var(--void);font-weight:600;text-decoration:none}
.cta:focus-visible,.more:focus-visible{outline:2px solid var(--ink);outline-offset:3px}
.more{display:inline-block;margin:26px 0 0 22px;color:var(--ink);text-decoration:underline;text-decoration-color:var(--muted);text-underline-offset:4px}
@media (max-width:480px){.more{display:block;width:fit-content;margin:18px 0 0}}
.also{margin:18px 0 0;font-size:15px}
.also a{color:var(--ink-2);text-decoration:underline;text-decoration-color:var(--muted);text-underline-offset:4px}
.also a:focus-visible{outline:2px solid var(--ink);outline-offset:3px}
.vh{position:absolute;width:1px;height:1px;margin:-1px;padding:0;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;border:0}
.story{margin:22px 0 0;font-size:15px}
.story a{color:var(--ink-2);text-decoration:underline;text-decoration-color:var(--muted);text-underline-offset:4px}
.story a:focus-visible{outline:2px solid var(--ink);outline-offset:3px}
.note{margin:22px 0 0;color:var(--muted);font-size:15px}`;

const STYLE_NONCE = 'share-preview';

/**
 * The quiet line under a share page's buttons, for the friend who opened the card: the same questions in the
 * Zodiacs app in ChatGPT. Its address is the live listing alone (src/lib/chatgpt-app.mjs), so it carries nothing of
 * the share, not even the ref word, and with noreferrer (as the page's own referrer policy) the listing is not told
 * which card sent the reader.
 */
export const SHARE_CHATGPT_LINK = `<p class="also"><a href="${CHATGPT_APP_URL}" target="_blank" rel="noopener noreferrer">Try Zodiacs in ChatGPT<span class="vh">, ${CHATGPT_NEW_TAB.en}</span> <span aria-hidden="true">↗</span></a></p>`;

/** The brand lockup's tilted mark at the nav's 13px (34 by 19), drawn inline: the page loads no image for it. */
const LOCKUP_SVG = tiltedRingSvg({ width: 34 });

export interface SharePage {
  title: string;
  description: string;
  heading: string;
  imageUrl: string;
  /** The result images are JPEG; the plain pages show the site's own PNG cards. */
  imageType: 'image/jpeg' | 'image/png';
  imageAlt: string;
  explanation: string;
  confidenceNote?: string;
  action: { label: string; href: string };
  /** A second, quieter link beside the action, such as a famous birthday's chart. */
  more?: { label: string; href: string };
  /** The 1080×1920 picture of the same result, to save and post as a story. */
  story?: { href: string; filename: string };
  /**
   * A shared day's horoscope (Send today's card, src/server/horoscope-landing.ts): the card that was sent and "And
   * yours?" with the twelve signs, in place of the picture, the explanation and the action.
   */
  landing?: string;
  note: string;
}

export function sharePageHtml(page: SharePage): string {
  const e = htmlEscape;
  const note = page.confidenceNote ? `<small>${e(page.confidenceNote)}</small>` : '';
  const faq = page.confidenceNote
    ? `<details class="note"><summary>${e(READING_CONFIDENCE_FAQ.q)}</summary><p>${e(page.confidenceNote)}</p></details>`
    : '';
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex,nofollow,noarchive"><meta name="referrer" content="no-referrer"><title>${e(page.title)}</title><meta name="description" content="${e(page.description)}"><meta property="og:site_name" content="Zodiacs"><meta property="og:title" content="${e(page.title)}"><meta property="og:description" content="${e(page.description)}"><meta property="og:type" content="website"><meta property="og:image" content="${e(page.imageUrl)}"><meta property="og:image:type" content="${page.imageType}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="${e(page.imageAlt)}"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${e(page.title)}"><meta name="twitter:description" content="${e(page.description)}"><meta name="twitter:image" content="${e(page.imageUrl)}"><meta name="twitter:image:alt" content="${e(page.imageAlt)}"><link rel="icon" href="/assets/app-icons/v3/favicon.svg" type="image/svg+xml"><link rel="stylesheet" href="/assets/site-footer.css?v=20261006"><style nonce="${STYLE_NONCE}">${PAGE_STYLE}</style></head><body><main><a class="brand" href="/" aria-label="Zodiacs.org">${LOCKUP_SVG}<span class="brand-name" aria-hidden="true">Zodiacs<span class="brand-sep">·</span><span class="brand-tld">org</span></span></a><h1>${e(page.heading)}</h1>${page.landing ?? `<img class="card" src="${e(page.imageUrl)}" width="1200" height="630" alt="${e(page.imageAlt)}"><p class="lede">${e(page.explanation)}</p>${note}<a class="cta" href="${e(page.action.href)}">${e(page.action.label)}</a>`}${page.more ? `<a class="more" href="${e(page.more.href)}">${e(page.more.label)}</a>` : ''}${SHARE_CHATGPT_LINK}${page.story ? `<p class="story"><a href="${e(page.story.href)}" download="${e(page.story.filename)}">Save the picture for your story</a></p>` : ''}<p class="note">${e(page.note)}</p>${faq}</main><footer class="zfooter zfooter--compact"><span>Zodiacs.org</span><nav aria-label="Zodiacs"><a href="/">Astrology</a><a href="/privacy/">Privacy</a><a href="/terms/">Terms</a></nav></footer></body></html>`;
}

function htmlResponse(html: string): Response {
  return new Response(html, {
    status: 200,
    headers: {
      ...PRIVACY_HEADERS,
      'Content-Type': 'text/html; charset=utf-8',
      'Content-Security-Policy': `default-src 'none'; img-src 'self'; style-src 'self' 'nonce-${STYLE_NONCE}'; font-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'`,
    },
  });
}

// A share page has no script, so its own address keeps the link's ref word; its links never carry it on
// (privacy page, "Hosting, logs, and analytics"). The page after it arrives without ref, so Base.astro
// keeps whatever listed word the tab already holds, and counts the visit as direct only when it holds none.
export const SHARE_NOTE = 'Astrology’s reading, for insight and fun, not a guarantee of how things will turn out.';

/** A link whose query is not a share query opens the plain page, with the site's own card. */
function defaultCompatibilityPage(origin: string): SharePage {
  return {
    title: 'Compatibility on Zodiacs',
    description: 'Compare two birth charts: the contacts between them and how the signs get along.',
    heading: 'Compare two birth charts',
    imageUrl: `${origin}${SHARE_FALLBACK_ART_CARDS['compatibility'].path}`,
    imageType: 'image/jpeg',
    imageAlt: SHARE_FALLBACK_ART_CARDS['compatibility'].alt,
    explanation: 'Zodiacs compares two birth charts: the closest contacts between them and how the two Sun signs get along.',
    action: { label: 'Check your own compatibility', href: '/compatibility/' },
    note: SHARE_NOTE,
  };
}

function defaultOccasionPage(origin: string): SharePage {
  return {
    title: 'Occasion cards on Zodiacs',
    description: 'The sky on a day that matters: the Sun and Moon signs, the Moon’s phase and the evening sky.',
    heading: 'The sky on a day that matters',
    imageUrl: `${origin}/assets/og/v2/share.png`,
    imageType: 'image/png',
    imageAlt: 'Zodiacs',
    explanation: 'Zodiacs works out the sky on a wedding, a birthday or another day that matters: the Sun and Moon signs, the Moon’s phase and the evening sky.',
    action: { label: 'Rate your own date', href: '/occasions/' },
    note: SHARE_NOTE,
  };
}

/** The birthday tool's note (src/ai-tools/features/birthday.ts), which the share page keeps. */
const BIRTHDAY_NOTE = 'Facts about the Sun on this date and their traditional meanings.';
const SKY_CALENDAR_NOTE = 'A public feed of computed sky events; it takes no personal details.';
const SKY_CALENDAR_ABOUT = 'Zodiacs’ sky calendar puts new and full Moons, eclipses and retrograde periods in Google Calendar, Apple Calendar or Outlook, and keeps them up to date.';

function defaultBirthdayPage(origin: string): SharePage {
  return {
    title: 'Birthdays on Zodiacs',
    description: 'The Sun’s sign on every birthday, with its decan and the cusp dates where the sign depends on the year.',
    heading: 'The sky on every birthday',
    imageUrl: `${origin}${SHARE_FALLBACK_ART_CARDS['birthday'].path}`,
    imageType: 'image/jpeg',
    imageAlt: SHARE_FALLBACK_ART_CARDS['birthday'].alt,
    explanation: 'Zodiacs gives the Sun’s sign for every date of the year, its traditional meaning and decan, and says when a date sits on a cusp.',
    action: { label: 'Find your own birthday', href: '/birthday/' },
    note: BIRTHDAY_NOTE,
  };
}

function defaultSkyCalendarPage(origin: string): SharePage {
  return {
    title: 'The sky calendar on Zodiacs',
    description: 'New and full Moons, eclipses and retrograde periods in your calendar app, kept up to date.',
    heading: 'The sky in your calendar',
    imageUrl: `${origin}${SHARE_FALLBACK_ART_CARDS['sky-calendar'].path}`,
    imageType: 'image/jpeg',
    imageAlt: SHARE_FALLBACK_ART_CARDS['sky-calendar'].alt,
    explanation: SKY_CALENDAR_ABOUT,
    action: { label: 'Add it to your calendar', href: '/sky-calendar/' },
    note: SKY_CALENDAR_NOTE,
  };
}

function defaultHoroscopePage(origin: string): SharePage {
  return {
    title: 'Horoscopes on Zodiacs',
    description: 'A horoscope for each Sun sign every day, written from that day’s sky.',
    heading: 'Today’s horoscopes',
    imageUrl: `${origin}${SHARE_FALLBACK_ART_CARDS['horoscopes'].path}`,
    imageType: 'image/jpeg',
    imageAlt: SHARE_FALLBACK_ART_CARDS['horoscopes'].alt,
    explanation: 'Zodiacs writes a horoscope for each Sun sign every day, from that day’s sky.',
    action: { label: 'Read your own horoscope', href: '/horoscopes/' },
    note: HOROSCOPE_DISCLOSURE,
  };
}

export async function handleBirthdayLinkRequest(request: Request): Promise<Response> {
  if (request.method !== 'GET') return errorResponse(405);
  const url = new URL(request.url);
  const share = parseBirthdayShare(url.searchParams);
  const data = share ? await loadShareData().catch(() => null) : null;
  const model = share && data ? birthdayCardModel(share, data.birthdays, famousOn(data, share)) : null;
  if (!share || !model) return htmlResponse(sharePageHtml(defaultBirthdayPage(url.origin)));
  return htmlResponse(sharePageHtml({
    title: `${model.title}: ${model.line} on Zodiacs`,
    description: model.about,
    heading: model.title,
    imageUrl: `${url.origin}${BIRTHDAY_SHARE_IMAGE_PATH}?${birthdayQuery(share)}`,
    story: { href: `${BIRTHDAY_SHARE_STORY_PATH}?${birthdayQuery(share)}`, filename: `zodiacs-${model.slug}-birthday-story.jpg` },
    imageType: 'image/jpeg',
    imageAlt: `${model.title}: ${model.line}.`,
    explanation: model.about,
    action: { label: 'Find your own birthday', href: '/birthday/' },
    ...(model.famous ? { more: { label: `${model.famous.name}’s chart`, href: `/people/${model.famous.slug}/` } } : {}),
    note: BIRTHDAY_NOTE,
  }));
}

export async function handleSkyCalendarLinkRequest(request: Request): Promise<Response> {
  if (request.method !== 'GET') return errorResponse(405);
  const url = new URL(request.url);
  const share = parseSkyCalendarShare(url.searchParams);
  const model = share ? skyCalendarCardModel(share, (await loadShareData().catch(() => null))?.skyEvents ?? []) : null;
  if (!share || !model) return htmlResponse(sharePageHtml(defaultSkyCalendarPage(url.origin)));
  return htmlResponse(sharePageHtml({
    title: `${model.title}, ${model.span}: the sky calendar on Zodiacs`,
    description: `${model.title}: ${model.spanLong}. New and full Moons, eclipses and retrograde periods in your calendar app.`,
    heading: 'The sky in your calendar',
    imageUrl: `${url.origin}${SKY_CALENDAR_SHARE_IMAGE_PATH}?${skyCalendarQuery(share)}`,
    story: { href: `${SKY_CALENDAR_SHARE_STORY_PATH}?${skyCalendarQuery(share)}`, filename: 'zodiacs-sky-calendar-story.jpg' },
    imageType: 'image/jpeg',
    imageAlt: `The sky in your calendar: ${model.title}, ${model.spanLong}.`,
    explanation: `${model.title}: ${model.spanLong}. ${SKY_CALENDAR_ABOUT}`,
    action: { label: 'Add it to your calendar', href: '/sky-calendar/' },
    note: SKY_CALENDAR_NOTE,
  }));
}

/** A month's or year's own page on the site, beside the way to read your own. */
function periodPage(share: HoroscopeShare, signName: string): SharePage['more'] {
  if (share.period === 'month') return { label: `${signName}’s monthly horoscope`, href: `/horoscopes/${share.sign}/monthly/` };
  if (share.period === 'year') return { label: `${signName}’s ${share.date.slice(0, 4)} horoscope`, href: `/horoscopes/${share.sign}/${share.date.slice(0, 4)}/` };
  return undefined;
}

export async function handleHoroscopeLinkRequest(request: Request): Promise<Response> {
  if (request.method !== 'GET') return errorResponse(405);
  const url = new URL(request.url);
  const share = parseHoroscopeShare(url.searchParams);
  const model = share ? await horoscopeModel(share) : null;
  if (!share || !model || model === 'unavailable') return htmlResponse(sharePageHtml(defaultHoroscopePage(url.origin)));
  const confidence = model.confidence ? ` ${model.confidence}.` : '';
  const more = periodPage(share, model.signName);
  // A day's reading lands a friend on the card they were sent, then on their own sign (Send today's card).
  const landing = share.period === 'day' && model.passage ? horoscopeLandingHtml(share, { ...model, passage: model.passage }, STYLE_NONCE) : null;
  return htmlResponse(sharePageHtml({
    title: `${model.heading} on Zodiacs`,
    // A reading no longer kept here still names its sign and the sign's dates.
    description: model.passage ? model.line : `${model.signName}, ${model.line}. Zodiacs writes a horoscope for each Sun sign every day.`,
    heading: model.heading,
    imageUrl: `${url.origin}${HOROSCOPE_SHARE_IMAGE_PATH}?${horoscopeQuery(share)}`,
    story: { href: `${HOROSCOPE_SHARE_STORY_PATH}?${horoscopeQuery(share)}`, filename: `zodiacs-${share.sign}-horoscope-story.jpg` },
    imageType: 'image/jpeg',
    imageAlt: `${model.heading}: ${model.line}${confidence}`,
    confidenceNote: model.confidence ? READING_CONFIDENCE_NOTE : undefined,
    explanation: model.passage ? `${model.passage}${confidence}` : 'Zodiacs writes a horoscope for each Sun sign every day, from that day’s sky. This one is no longer kept here; today’s are on zodiacs.org.',
    action: { label: 'Read your own horoscope', href: '/horoscopes/' },
    ...(more ? { more } : {}),
    ...(landing ? { landing } : {}),
    note: HOROSCOPE_DISCLOSURE,
  }));
}

export async function handleCompatibilityLinkRequest(request: Request): Promise<Response> {
  if (request.method !== 'GET') return errorResponse(405);
  const retired = retiredFor('compatibility', request, false);
  if (retired) return retired;
  const url = new URL(request.url);
  const share = readCompatibilityShare(url.searchParams);
  if (!share) return htmlResponse(sharePageHtml(defaultCompatibilityPage(url.origin)));
  const model = compatibilityCardModel(share);
  return htmlResponse(sharePageHtml({
    title: `${model.title} on Zodiacs`,
    description: model.summary,
    heading: `${model.first} and ${model.second}`,
    imageUrl: `${url.origin}${COMPATIBILITY_SHARE_IMAGE_PATH}?${compatibilityQuery(share)}`,
    story: { href: `${COMPATIBILITY_SHARE_STORY_PATH}?${compatibilityQuery(share)}`, filename: 'zodiacs-compatibility-story.jpg' },
    imageType: 'image/jpeg',
    imageAlt: `${model.first} and ${model.second}, ${model.score} out of 100. ${model.summary}${model.confidence ? ` ${model.confidence}.` : ''}`,
    confidenceNote: model.confidence ? CONTACT_CONFIDENCE_NOTE : undefined,
    explanation: `${model.first} and ${model.second} compared their birth charts on Zodiacs: ${model.score} out of 100, ${model.verdict.charAt(0).toLowerCase()}${model.verdict.slice(1)}. The score reads the contacts between the two charts and their Sun signs’ elements.${model.confidence ? ` ${model.confidence}.` : ''}`,
    action: { label: 'Check your own compatibility', href: '/compatibility/' },
    note: SHARE_NOTE,
  }));
}

export async function handleOccasionLinkRequest(request: Request): Promise<Response> {
  if (request.method !== 'GET') return errorResponse(405);
  const retired = retiredFor('occasion', request, false);
  if (retired) return retired;
  const url = new URL(request.url);
  const share = readOccasionShare(url.searchParams);
  if (!share) return htmlResponse(sharePageHtml(defaultOccasionPage(url.origin)));
  const model = occasionCardModel(share);
  return htmlResponse(sharePageHtml({
    title: `${model.title} on Zodiacs`,
    description: model.summary,
    heading: model.headline,
    imageUrl: `${url.origin}${OCCASION_SHARE_IMAGE_PATH}?${occasionQuery(share)}`,
    story: { href: `${OCCASION_SHARE_STORY_PATH}?${occasionQuery(share)}`, filename: `zodiacs-${share.occasion}-story.jpg` },
    imageType: 'image/jpeg',
    imageAlt: `${model.headline}, ${model.when}: ${model.score} out of 100. ${model.verdict}.${model.confidence ? ` ${model.confidence}.` : ''}`,
    explanation: `Zodiacs rated this date ${model.score} out of 100 from the sky that day: the Moon’s phase and sign, Venus, and any planets in retrograde.${model.confidence ? ` ${model.confidence}.` : ''}`,
    action: { label: 'Rate your own date', href: '/occasions/' },
    note: SHARE_NOTE,
  }));
}

/** The chart twins tool's note (src/ai-tools/features/people.ts, TWINS_NOTES.limit), which the share page keeps. */
const TWINS_NOTE = 'Birth times in this directory are unknown, so we compare verified Sun and Moon signs only. Rising signs are not compared.';
const TWINS_ABOUT = 'Zodiacs matches the famous people it publishes by the Sun and Moon signs they were born with.';
/** The milestones tool's note (src/ai-tools/contracts.ts), which the share page keeps. */
const MILESTONE_NOTE = 'Dates of computed crossings and their traditional astrological names. Without a birth time, a pass can move by about a day.';
/** The people page's caption for the noon reference chart (src/ai-tools/features/people.ts, noonChartNote), in plain punctuation. */
const noonNote = (birthplace: string) => `Positions at 12:00 civil time in ${birthplace}, a reference instant, not a birth time. No houses, rising sign, angles, or sect were computed.`;

/**
 * The art cards of the pages these share links fall back to (2026-11-27,
 * artPageCard and artPageCardAlt in src/lib/og-art-cards.mjs), written here so
 * the function's graph stays clear of the string catalogues; the test holds
 * them equal. The v2 cards they replace stay published for links already shared.
 */
export const SHARE_FALLBACK_ART_CARDS = Object.freeze({
  'birthday': Object.freeze({ path: '/assets/og/v8/tool/birthday-20261128.jpg', alt: "Your birthday, read closely: choose a date for a reading of character, love, work, and growth. The twelve sign discs in a row beside twelve lit candles in the sign hues, one for each sign." }),
  'sky-calendar': Object.freeze({ path: '/assets/og/v8/tool/sky-calendar-20261128.jpg', alt: "Subscribe to the sky: new and full moons, eclipse peaks, and retrograde windows in your calendar. The twelve sign discs in a row beside a month of Moons in a grid." }),
  'saturn-return': Object.freeze({ path: '/assets/og/v8/tool/saturn-return-20261128.jpg', alt: "Your Saturn return: every pass and retrograde loop, from your birth date alone. The twelve sign discs in a row beside Saturn and its rings." }),
  'big-three': Object.freeze({ path: '/assets/og/v8/tool/big-three-20261128.jpg', alt: "Your big three: Sun, Moon and Rising, three signs in seconds, with a card to share. The twelve sign discs in a row beside three worlds in a row: the Sun in violet light, the Moon and the blue edge of the Earth." }),
  'compatibility-invite': Object.freeze({ path: '/assets/og/v8/tool/compatibility-invite-20261128.jpg', alt: "An invitation to a private compatibility reading: their side is entered, yours stays in your browser. The twelve sign discs in a row beside two crescent Moons, a small one against a large one." }),
  'transits': Object.freeze({ path: '/assets/og/v8/tool/transits-20261128.jpg', alt: "What is active in your chart? Move the date to watch each transit build, peak, and release. The twelve sign discs in a row beside Jupiter with a moon’s shadow crossing it." }),  'compatibility': Object.freeze({ path: '/assets/og/v8/tool/compatibility.jpg', alt: "Two charts, compared: whole-chart synastry, plus guides to all 78 sign pairings. The twelve sign discs in a row beside two of the site’s chart wheels, a small one set against a large one." }),
  'horoscopes': Object.freeze({ path: '/assets/og/v8/tool/horoscopes.jpg', alt: "All twelve signs: daily through yearly horoscopes with clear themes and one useful next move. The twelve sign discs in a row beside a clock dial with gilded zodiac figures on blue enamel." }),
  'retrogrades': Object.freeze({ path: '/assets/og/v8/tool/retrogrades.jpg', alt: "Every retrograde: all eight planets, with every station window through 2030. The twelve sign discs in a row beside a planet’s retrograde loop traced against the stars." }),
});

/**
 * The chart twins page's art card and its alt text (CHART_TWINS_ART_CARD and
 * CHART_TWINS_ART_CARD_ALT in src/lib/og-art-cards.mjs, 2026-11-26, redrawn
 * with two chart wheels on 2026-12-03), written here so the function's graph
 * stays clear of the string catalogues; the test holds them equal. The cameo
 * card and the v2 card stay published for links already shared.
 */
export const CHART_TWINS_PAGE_CARD = '/assets/og/v8/tool/chart-twins-20261203.jpg';
export const CHART_TWINS_PAGE_CARD_ALT = 'Your chart twins: public figures who share your Sun and Moon signs, beside two birth chart wheels of the same size, side by side.';

function defaultChartTwinsPage(origin: string): SharePage {
  return {
    title: 'Chart twins on Zodiacs',
    description: 'Famous people who share your Sun or Moon sign.',
    heading: 'Famous people with your signs',
    imageUrl: `${origin}${CHART_TWINS_PAGE_CARD}`,
    imageType: 'image/jpeg',
    imageAlt: CHART_TWINS_PAGE_CARD_ALT,
    explanation: TWINS_ABOUT,
    action: { label: 'Find your chart twins', href: '/chart-twins/' },
    note: TWINS_NOTE,
  };
}

function defaultFamousChartPage(origin: string): SharePage {
  return {
    title: 'Famous birth charts on Zodiacs',
    description: 'The birth charts of famous people, from the dates they were born.',
    heading: 'Famous birth charts',
    imageUrl: `${origin}/assets/og/v2/share.png`,
    imageType: 'image/png',
    imageAlt: 'Zodiacs',
    explanation: 'Zodiacs publishes the birth charts of famous people, from the dates they were born.',
    action: { label: 'See the people Zodiacs publishes', href: '/people/' },
    note: SHARE_NOTE,
  };
}

function defaultMilestonePage(origin: string): SharePage {
  return {
    title: 'Life milestones on Zodiacs',
    description: 'When your Saturn return, Jupiter returns and Uranus opposition come.',
    heading: 'Your sky milestones',
    imageUrl: `${origin}${SHARE_FALLBACK_ART_CARDS['saturn-return'].path}`,
    imageType: 'image/jpeg',
    imageAlt: SHARE_FALLBACK_ART_CARDS['saturn-return'].alt,
    explanation: 'Zodiacs works out when Saturn and Jupiter come back to where they were at your birth, and when Uranus stands opposite.',
    action: { label: 'Find your own milestones', href: '/occasions/milestones/' },
    note: MILESTONE_NOTE,
  };
}

export async function handleChartTwinsLinkRequest(request: Request): Promise<Response> {
  if (request.method !== 'GET') return errorResponse(405);
  const url = new URL(request.url);
  const share = parseChartTwinsShare(url.searchParams);
  const data = share ? await loadShareData().catch(() => null) : null;
  const model = share && data ? chartTwinsCardModel(share, data.people) : null;
  if (!share || !model) return htmlResponse(sharePageHtml(defaultChartTwinsPage(url.origin)));
  return htmlResponse(sharePageHtml({
    title: `${model.quote}: chart twins on Zodiacs`,
    description: `${model.count}. ${TWINS_ABOUT}`,
    heading: model.quote,
    imageUrl: `${url.origin}${CHART_TWINS_SHARE_IMAGE_PATH}?${chartTwinsQuery(share)}`,
    story: { href: `${CHART_TWINS_SHARE_STORY_PATH}?${chartTwinsQuery(share)}`, filename: `zodiacs-chart-twins-${share.sun}-story.jpg` },
    imageType: 'image/jpeg',
    imageAlt: `Chart twins: ${model.quote}. ${model.count}.`,
    explanation: `${model.count}. ${TWINS_ABOUT}`,
    action: { label: 'Find your chart twins', href: '/chart-twins/' },
    more: { label: `${model.first.name}’s chart`, href: `/people/${model.first.slug}/` },
    note: TWINS_NOTE,
  }));
}

export async function handleFamousChartLinkRequest(request: Request): Promise<Response> {
  if (request.method !== 'GET') return errorResponse(405);
  const url = new URL(request.url);
  const share = parseFamousChartShare(url.searchParams);
  const data = share ? await loadShareData().catch(() => null) : null;
  const model = share && data ? famousChartCardModel(share, data.people) : null;
  const person = model && data ? data.people.find((candidate) => candidate.slug === model.slug) : null;
  if ((url.searchParams.has('p') && !share) || (share && data && (!model || !person))) return errorResponse(404);
  if (!share || !model || !person) return htmlResponse(sharePageHtml(defaultFamousChartPage(url.origin)));
  return htmlResponse(sharePageHtml({
    title: `${model.name}’s birth chart on Zodiacs`,
    description: `${model.sunLine}. ${model.bornIn}.`,
    heading: model.name,
    imageUrl: `${url.origin}${FAMOUS_CHART_SHARE_IMAGE_PATH}?${famousChartQuery(share)}`,
    story: { href: `${FAMOUS_CHART_SHARE_STORY_PATH}?${famousChartQuery(share)}`, filename: `zodiacs-${model.slug}-story.jpg` },
    imageType: 'image/jpeg',
    imageAlt: `A famous birth chart: ${model.name}, ${model.sunLine}.`,
    explanation: `${model.sunLine}. ${model.lede}`,
    action: { label: `Open ${model.name}’s chart`, href: `/people/${model.slug}/` },
    more: { label: 'Find your chart twins', href: '/chart-twins/' },
    note: noonNote(person.birthplace),
  }));
}

function defaultYearScorePage(origin: string): SharePage {
  return {
    title: 'Year Ahead Score on Zodiacs',
    description: 'A score from 0 to 10 for your next twelve months, from the slow planets meeting your birth chart.',
    heading: 'Your year ahead, as one number',
    imageUrl: `${origin}/assets/og/v2/share.png`,
    imageType: 'image/png',
    imageAlt: 'Zodiacs',
    explanation: 'Zodiacs scores the next twelve months from how Jupiter, Saturn, Uranus, Neptune and Pluto meet your birth chart, with your best and hardest months.',
    action: { label: 'Score your own year', href: '/year-score/' },
    note: YEAR_SCORE_SHARE_NOTE,
  };
}

/** The share page's closing line: what the number is, with no reflection boilerplate (copy rule of 9 November 2026). */
export const YEAR_SCORE_SHARE_NOTE = 'Scored by Zodiacs from the slow planets’ transits to a birth chart. 5 is an ordinary year.';

export async function handleYearScoreLinkRequest(request: Request): Promise<Response> {
  if (request.method !== 'GET') return errorResponse(405);
  const url = new URL(request.url);
  const share = parseYearScoreShare(url.searchParams);
  // A month the parser refused (out of the window, malformed, or on a self share) names no page (ZOD-12).
  if (!share && url.searchParams.has('m')) return errorResponse(404);
  if (share?.kind === 'figure' && !yearPeopleShareOn()) return errorResponse(404);
  const model = share ? await yearScoreCardModel(share).catch(() => undefined) : null;
  if (share && model === null) return errorResponse(404);
  if (!share || !model) return htmlResponse(sharePageHtml(defaultYearScorePage(url.origin)));
  const query = yearScoreQuery(share);
  const whose = model.name ? `${model.name}’s` : 'My';
  return htmlResponse(sharePageHtml({
    title: `${whose} Year Ahead Score: ${model.score.toFixed(1)}/10`,
    description: `${model.label}. ${model.sign.label}.`,
    heading: `${whose} year ahead: ${model.score.toFixed(1)} out of 10`,
    imageUrl: `${url.origin}${YEAR_SCORE_SHARE_IMAGE_PATH}?${query}`,
    imageType: 'image/jpeg',
    imageAlt: `${whose} Year Ahead Score: ${model.score.toFixed(1)} out of 10, ${model.label.toLowerCase()}, ${model.sign.label}.`,
    // A figure gets the neutral tier words and the fixed sentence on what the number is not (ZOD-12); a person, their own.
    explanation: model.slug ? `${model.label}. ${figureTierSummary(scoreTier(model.score).key)} ${FIGURE_NOTE}` : `${model.label}. ${scoreTier(model.score).summary}`,
    action: model.slug
      ? { label: `See ${model.name}’s year`, href: `/year/${model.slug}/` }
      : { label: 'Score your own year', href: '/year-score/' },
    ...(model.slug ? { more: { label: 'Score your own year', href: '/year-score/' } } : {}),
    note: YEAR_SCORE_SHARE_NOTE,
  }));
}

/** The almanac page's own share card, which the cover's share page shows when a link holds no cover; held to OG_EN.yearbook by its test. */
export const YEARBOOK_PAGE_CARD = Object.freeze({
  path: '/assets/og/yearbook/v1/2027.jpg',
  alt: 'Your 2027 almanac: focus days, turning points and reset weeks, read from your own birth chart, beside the almanac’s mark, a horizon, a meridian and the ecliptic ringed by twelve month marks in the sign colours.',
});

/** The cover's share page's closing line: what the number is, as the Year Ahead Score's share page says it. The page adds the reading's confidence after it. */
export const YEARBOOK_COVER_SHARE_NOTE = 'Scored by Zodiacs from the slow planets’ transits to a birth chart across 2027. 5 is an ordinary year.';
const YEARBOOK_COVER_ACTION = Object.freeze({ label: 'Open your own 2027 almanac', href: ALMANAC_PATH });
/** The story picture's file name: the device card's own (YEARBOOK_COVER_FILENAME), the same for everyone; held equal by its test. */
export const YEARBOOK_COVER_STORY_FILENAME = 'zodiacs-2027-almanac-cover.png';

function defaultYearbookCoverPage(origin: string): SharePage {
  return {
    title: 'The 2027 almanac on Zodiacs',
    description: ALMANAC_WORDS.pageDescription,
    heading: ALMANAC_WORDS.heroTitle,
    imageUrl: `${origin}${YEARBOOK_PAGE_CARD.path}`,
    imageType: 'image/jpeg',
    imageAlt: YEARBOOK_PAGE_CARD.alt,
    explanation: ALMANAC_WORDS.pageDescription,
    action: { ...YEARBOOK_COVER_ACTION },
    note: SHARE_NOTE,
  };
}

/**
 * The page a cover card's link opens. A key the share does not use (a birth
 * date, a place, a name, an app's tracking key), or a repeated one, is cleared
 * from the address before the page opens: the page has no script to do it, so
 * the browser is sent to the share's own address, or to the plain page. The
 * comparison reads both queries the same way, so the paces' commas never send
 * a link round in a loop.
 */
export async function handleYearbookCoverLinkRequest(request: Request): Promise<Response> {
  if (request.method !== 'GET') return errorResponse(405);
  const url = new URL(request.url);
  const clean = yearbookCoverCleanQuery(url.searchParams);
  if (url.searchParams.toString() !== new URLSearchParams(clean).toString()) return seeOther(`${url.origin}${YEARBOOK_COVER_SHARE_PATH}${clean ? `?${clean}` : ''}`);
  const share = parseYearbookCoverShare(url.searchParams);
  if (!share) return htmlResponse(sharePageHtml(defaultYearbookCoverPage(url.origin)));
  const tier = scoreTier(share.score);
  const score = share.score.toFixed(1);
  const signs = yearbookCoverSignsLine(share).split(' · ').join(', ');
  const confidence = readingConfidenceText(share.confidence);
  // The picture's basis line as it prints it, "Slow planets across 2027 · Reading confidence 70%", in sentences.
  const basis = yearbookCoverBasis(share.confidence).split(' · ').join('. ');
  return htmlResponse(sharePageHtml({
    title: `My 2027 almanac: ${score} out of 10`,
    description: `${tier.label}. ${signs}.`,
    heading: `My 2027 almanac: ${score} out of 10`,
    imageUrl: `${url.origin}${YEARBOOK_COVER_SHARE_IMAGE_PATH}?${yearbookCoverQuery(share)}`,
    // The same cover at 1080 × 1920, from the same query, which never carries the ref word on.
    story: { href: `${YEARBOOK_COVER_SHARE_STORY_PATH}?${yearbookCoverQuery(share)}`, filename: YEARBOOK_COVER_STORY_FILENAME },
    imageType: 'image/png',
    // The confidence follows the basis it belongs to, as on the picture, never the score or the tier.
    imageAlt: `The cover of my 2027 almanac: a year score of ${score} out of 10, ${tier.label.charAt(0).toLowerCase()}${tier.label.slice(1)}. ${signs}. ${basis}.`,
    explanation: `${tier.label}. ${almanacTierLead(share.score)}`,
    confidenceNote: READING_CONFIDENCE_NOTE,
    action: { ...YEARBOOK_COVER_ACTION },
    // The reading's confidence sits with its basis, never beside the score or the tier.
    note: `${YEARBOOK_COVER_SHARE_NOTE} ${confidence}.`,
  }));
}

export async function handleBirthdayReportLinkRequest(request: Request): Promise<Response> {
  if (request.method !== 'GET') return errorResponse(405);
  const url = new URL(request.url);
  const share = parseBirthdayReportShare(url.searchParams);
  const action = { label: 'Make your own birthday report', href: '/birthday-report/' };
  if (!share) {
    return htmlResponse(sharePageHtml({
      title: 'Birthday report on Zodiacs', description: 'Your solar return, Year Ahead Score, Personal Year and tarot year card, on one page.',
      heading: 'Your birthday report', imageUrl: `${url.origin}/assets/og/v2/share.png`, imageType: 'image/png', imageAlt: 'Zodiacs',
      explanation: 'Zodiacs puts your solar return, your Year Ahead Score, your numerology Personal Year and your tarot year card on one page for your birthday.',
      action, note: BIRTHDAY_REPORT_SHARE_NOTE,
    }));
  }
  // The headlines lead with the score and the Sun sign; the tarot card stands in the body and the alt text's second sentence only, with its keyword.
  const card = MAJOR_ARCANA[share.card];
  const sun = `${capitalSign(share.sun)} Sun`;
  const score = share.score.toFixed(1);
  return htmlResponse(sharePageHtml({
    title: `My birthday report: ${score}/10, ${sun}`,
    description: `Year Ahead Score ${score}/10. ${sun}.`,
    heading: `My birthday year: ${score} out of 10, ${sun}`,
    imageUrl: `${url.origin}${BIRTHDAY_REPORT_SHARE_IMAGE_PATH}?${birthdayReportQuery(share)}`,
    imageType: 'image/jpeg',
    imageAlt: `My birthday report: Year Ahead Score ${score} out of 10, ${sun}. Tarot year card: ${cardTitle(card)}.`,
    explanation: `${scoreTier(share.score).label}, by the slow planets. Tarot year card: ${cardTitle(card)}. ${card.year}`,
    action,
    note: BIRTHDAY_REPORT_SHARE_NOTE,
  }));
}

/** Astrology, numerology and tarot are separate traditions; the page says so instead of a reflection line. */
export const BIRTHDAY_REPORT_SHARE_NOTE = BIRTHDAY_TRADITIONS_NOTE;

export async function handleSolarReturnLinkRequest(request: Request): Promise<Response> {
  if (request.method !== 'GET') return errorResponse(405);
  const url = new URL(request.url);
  const share = parseSolarReturnShare(url.searchParams);
  const action = { label: 'Cast your own solar return', href: '/solar-return/' };
  if (!share) {
    return htmlResponse(sharePageHtml({
      title: 'Solar return on Zodiacs', description: 'The chart of your next birthday, and the year’s main themes.',
      heading: 'Your solar return', imageUrl: `${url.origin}/assets/og/v2/share.png`, imageType: 'image/png', imageAlt: 'Zodiacs',
      explanation: 'Your solar return is the chart for the moment the Sun comes back to where it was when you were born: astrology’s chart for your personal new year.',
      action, note: SOLAR_RETURN_SHARE_NOTE,
    }));
  }
  const lines = solarReturnLines(share);
  return htmlResponse(sharePageHtml({
    title: `My ${share.year} solar return: ${lines.title}`,
    description: `${lines.line} ${lines.more}`,
    heading: `My ${share.year} solar return`,
    imageUrl: `${url.origin}${SOLAR_RETURN_SHARE_IMAGE_PATH}?${solarReturnQuery(share)}`,
    imageType: 'image/jpeg',
    imageAlt: `A ${share.year} solar return: ${lines.title}, Jupiter in ${capitalSign(share.jupiter)}, ${capitalSign(share.sun)} Sun.`,
    explanation: `${share.rising ? `${lines.title}: the sign rising when the Sun came back sets the tone of the year. ` : ''}Jupiter in ${capitalSign(share.jupiter)} shows where the year’s growth is.`,
    action,
    // The Year Ahead Score has its own launch switch; the link waits for it.
    ...(process.env.PUBLIC_YEAR_SCORE_ENABLED === '1' ? { more: { label: 'Score the year ahead', href: '/year-score/' } } : {}),
    note: SOLAR_RETURN_SHARE_NOTE,
  }));
}

export const SOLAR_RETURN_SHARE_NOTE = 'Cast by Zodiacs for the instant the Sun returns to its birth degree.';

export async function handleMilestoneLinkRequest(request: Request): Promise<Response> {
  if (request.method !== 'GET') return errorResponse(405);
  const retired = retiredFor('milestone', request, false);
  if (retired) return retired;
  const url = new URL(request.url);
  const share = parseMilestoneShare(url.searchParams);
  if (!share) return htmlResponse(sharePageHtml(defaultMilestonePage(url.origin)));
  const model = milestoneCardModel(share);
  // The picture and story addresses are rebuilt from the kind, ordinal and age, so an older link's dates go no further.
  return htmlResponse(sharePageHtml({
    title: `${model.heading}: life milestones on Zodiacs`,
    description: `${model.line}. ${model.about}`,
    heading: model.heading,
    imageUrl: `${url.origin}${MILESTONE_SHARE_IMAGE_PATH}?${milestoneQuery(share)}`,
    story: { href: `${MILESTONE_SHARE_STORY_PATH}?${milestoneQuery(share)}`, filename: `zodiacs-${share.kind}-${share.index}-story.jpg` },
    imageType: 'image/jpeg',
    imageAlt: `${model.heading}. ${model.line}.`,
    explanation: model.about,
    action: { label: 'Find your own milestones', href: '/occasions/milestones/' },
    note: MILESTONE_NOTE,
  }));
}

/** The birth chart tool's note (src/ai-tools/features/natal-chart.ts, NATAL_NOTE), which the big three's page keeps. */
const BIG_THREE_NOTE = 'Astrology’s reading of a birth chart: tendencies to reflect on, not a prediction or a fixed destiny.';
/** The Chinese zodiac tool's note (src/ai-tools/features/chinese-zodiac.ts, CHINESE_ZODIAC_NOTE), which its page keeps. */
const CHINESE_ZODIAC_NOTE = 'Traditional associations of the Chinese calendar, for reflection: not a personality test or a prediction.';
/** After the compatibility invite page's lede (src/lib/sharing/copy-en.ts, inviteLede), for whoever opens an invitation. */
const INVITE_ABOUT = 'Add your chart first, then send the link: the other person adds theirs and sees how the two charts meet on their own device; two adults reading as partners can send it back.';

function defaultBigThreePage(origin: string): SharePage {
  return {
    title: 'The big three on Zodiacs',
    description: 'Your Sun, Moon and rising signs.',
    heading: 'Your Sun, Moon and rising',
    imageUrl: `${origin}${SHARE_FALLBACK_ART_CARDS['big-three'].path}`,
    imageType: 'image/jpeg',
    imageAlt: SHARE_FALLBACK_ART_CARDS['big-three'].alt,
    explanation: 'Zodiacs finds your Sun, Moon and rising signs from your birth date. A birth time is needed for your rising sign.',
    action: { label: 'Find your big three', href: '/big-three/' },
    note: BIG_THREE_NOTE,
  };
}

function defaultChineseZodiacPage(origin: string): SharePage {
  return {
    title: 'The Chinese zodiac on Zodiacs',
    description: 'The twelve animals of the Chinese calendar, and the Lunar New Year that starts each animal year.',
    heading: 'The Chinese zodiac',
    imageUrl: `${origin}/assets/og/v2/share.png`,
    imageType: 'image/png',
    imageAlt: 'Zodiacs',
    explanation: 'Zodiacs’ guide to the Chinese zodiac: the twelve animals in order, their traditional associations, and the Lunar New Year that starts each animal year.',
    action: { label: 'Read the guide', href: '/learn/chinese-zodiac/' },
    note: CHINESE_ZODIAC_NOTE,
  };
}

function defaultInvitePage(origin: string): SharePage {
  return {
    title: 'Compare charts on Zodiacs',
    description: 'Invite someone to compare birth charts with you.',
    heading: 'Invite someone to compare charts',
    imageUrl: `${origin}${SHARE_FALLBACK_ART_CARDS['compatibility-invite'].path}`,
    imageType: 'image/jpeg',
    imageAlt: SHARE_FALLBACK_ART_CARDS['compatibility-invite'].alt,
    explanation: INVITE_ABOUT,
    action: { label: 'Make an invite link', href: '/compatibility/invite/' },
    note: SHARE_NOTE,
  };
}

export async function handleBigThreeLinkRequest(request: Request): Promise<Response> {
  if (request.method !== 'GET') return errorResponse(405);
  const url = new URL(request.url);
  const share = parseBigThreeShare(url.searchParams);
  if (!share) return htmlResponse(sharePageHtml(defaultBigThreePage(url.origin)));
  const model = bigThreeCardModel(share);
  return htmlResponse(sharePageHtml({
    title: `${model.title}: the big three on Zodiacs`,
    description: model.about,
    heading: model.title,
    imageUrl: `${url.origin}${BIG_THREE_SHARE_IMAGE_PATH}?${bigThreeQuery(share)}`,
    story: { href: `${BIG_THREE_SHARE_STORY_PATH}?${bigThreeQuery(share)}`, filename: `zodiacs-big-three-${share.sun}-story.jpg` },
    imageType: 'image/jpeg',
    imageAlt: `The big three: ${model.title}.`,
    explanation: model.about,
    action: { label: 'Find your big three', href: '/big-three/' },
    more: { label: 'Open the birth chart page', href: '/birth-chart/' },
    note: BIG_THREE_NOTE,
  }));
}

/** The Vedic signs page's own words: the reading of the sidereal zodiac, as Vedic astrology gives it. */
const VEDIC_SIGNS_NOTE = 'Vedic astrology’s reading of the sidereal zodiac: tendencies to reflect on, not a prediction or a fixed destiny.';

function defaultVedicSignsPage(origin: string): SharePage {
  return {
    title: 'Vedic signs on Zodiacs',
    description: 'Your Moon sign and Moon nakshatra, then your Sun and rising signs, in the sidereal zodiac.',
    heading: 'Your Vedic signs',
    imageUrl: `${origin}/assets/og/v2/share.png`,
    imageType: 'image/png',
    imageAlt: 'Zodiacs',
    explanation: 'Zodiacs finds your Moon sign and the nakshatra your Moon was in, which Vedic astrology reads first, then your Sun and rising signs in the sidereal zodiac. A birth time is needed for your rising sign.',
    action: { label: 'Find your Vedic signs', href: VEDIC_SIGNS_PAGE_PATH },
    note: VEDIC_SIGNS_NOTE,
  };
}

export async function handleVedicSignsLinkRequest(request: Request): Promise<Response> {
  if (request.method !== 'GET') return errorResponse(405);
  const url = new URL(request.url);
  // A key the share does not use, or a repeated one, is cleared from the address before the page opens: the page
  // has no script to do it, so the browser is sent to the share's own address (the Sun sign alone, or the plain page).
  const clean = vedicSignsCleanQuery(url.searchParams);
  if (url.searchParams.toString() !== clean) return seeOther(`${url.origin}${VEDIC_SIGNS_SHARE_PATH}${clean ? `?${clean}` : ''}`);
  const share = parseVedicSignsShare(url.searchParams);
  if (!share) return htmlResponse(sharePageHtml(defaultVedicSignsPage(url.origin)));
  const model = vedicSignsCardModel(share);
  return htmlResponse(sharePageHtml({
    title: `${model.title}: Vedic Sun sign on Zodiacs`,
    description: model.about,
    heading: model.title,
    imageUrl: `${url.origin}${VEDIC_SIGNS_SHARE_IMAGE_PATH}?${vedicSignsQuery(share)}`,
    story: { href: `${VEDIC_SIGNS_SHARE_STORY_PATH}?${vedicSignsQuery(share)}`, filename: `zodiacs-vedic-signs-${share.sun}-story.jpg` },
    imageType: 'image/jpeg',
    imageAlt: `Vedic Sun sign: ${model.title}, read with the ${model.ayanamsa}.`,
    explanation: model.about,
    action: { label: 'Find your Vedic signs', href: VEDIC_SIGNS_PAGE_PATH },
    more: { label: 'Your Western big three', href: '/big-three/' },
    note: VEDIC_SIGNS_NOTE,
  }));
}

export async function handleChineseZodiacLinkRequest(request: Request): Promise<Response> {
  if (request.method !== 'GET') return errorResponse(405);
  const retired = retiredFor('chinese-zodiac', request, false);
  if (retired) return retired;
  const url = new URL(request.url);
  const share = parseChineseZodiacShare(url.searchParams);
  const model = share ? chineseZodiacCardModel(share) : null;
  if (!share || !model) return htmlResponse(sharePageHtml(defaultChineseZodiacPage(url.origin)));
  return htmlResponse(sharePageHtml({
    title: `${model.title}: the Chinese zodiac on Zodiacs`,
    description: `${model.detail}. ${model.association}`,
    heading: model.title,
    imageUrl: `${url.origin}${CHINESE_ZODIAC_SHARE_IMAGE_PATH}?${chineseZodiacQuery(share)}`,
    story: { href: `${CHINESE_ZODIAC_SHARE_STORY_PATH}?${chineseZodiacQuery(share)}`, filename: `zodiacs-chinese-zodiac-${model.slug}-story.jpg` },
    imageType: 'image/jpeg',
    imageAlt: `The Chinese zodiac: ${model.title}. ${model.detail}.`,
    explanation: `${model.detail}. ${model.element.charAt(0).toUpperCase()}${model.element.slice(1)} is the ${model.name}’s own element, from its Earthly Branch ${model.branch}, whatever the year. ${model.association} ${model.context}`,
    action: { label: `Read about the ${model.name}`, href: `/learn/chinese-zodiac/${model.slug}/` },
    more: { label: 'All twelve animals', href: '/learn/chinese-zodiac/' },
    note: CHINESE_ZODIAC_NOTE,
  }));
}

export async function handleInviteLinkRequest(request: Request): Promise<Response> {
  if (request.method !== 'GET') return errorResponse(405);
  const url = new URL(request.url);
  const share = parseInviteShare(url.searchParams);
  if (!share) return htmlResponse(sharePageHtml(defaultInvitePage(url.origin)));
  const model = inviteCardModel(share);
  return htmlResponse(sharePageHtml({
    title: 'Compare our charts on Zodiacs',
    description: `${model.line} An invitation to compare birth charts on Zodiacs.`,
    heading: 'Compare our charts',
    imageUrl: `${url.origin}${INVITE_SHARE_IMAGE_PATH}?${inviteQuery(share)}`,
    story: { href: `${INVITE_SHARE_STORY_PATH}?${inviteQuery(share)}`, filename: 'zodiacs-invite-story.jpg' },
    imageType: 'image/jpeg',
    imageAlt: `An invitation to compare charts: ${model.line}`,
    explanation: `${model.line} ${INVITE_ABOUT}`,
    action: { label: 'Make an invite link', href: '/compatibility/invite/' },
    more: { label: 'Compare two charts now', href: '/compatibility/' },
    note: SHARE_NOTE,
  }));
}

// ── Astrocartography ─────────────────────────────────────────────────

/** The sign each planet rules, whose panel, disc and hue its line's card wears. */
const RULED_SIGN: Readonly<Record<AcgBody, ShareSign>> = {
  Sun: 'leo', Moon: 'cancer', Mercury: 'gemini', Venus: 'taurus', Mars: 'aries',
  Jupiter: 'sagittarius', Saturn: 'capricorn', Uranus: 'aquarius', Neptune: 'pisces', Pluto: 'scorpio',
};

export interface AstrocartographyCardModel {
  sign: PreviewSign;
  hue: string;
  /** "My Jupiter Midheaven line". */
  title: string;
  /** "Jupiter overhead: work, reputation and your public life.", as an under-18 reading gives it. */
  detail: string;
  /**
   * What the line is traditionally read as, as an under-18 reading gives it: a card carries no age. Null for a
   * reading about love or partners, which an under-18 reading leaves out.
   */
  line: string | null;
  /** A birth time and place are always required for a map, so this is always the timed reading's label. */
  confidence: string;
}

/** One line of a map, by its planet and angle alone: the card never names a birth detail or a place. */
export function astrocartographyCardModel(share: AstrocartographyShare): AstrocartographyCardModel {
  const slug = RULED_SIGN[share.planet];
  return {
    sign: { slug, label: share.planet, hue: HUES[slug] },
    hue: HUES[slug],
    title: `My ${share.planet} ${ANGLE_LABEL[share.angle]}`,
    detail: `${share.planet} ${ANGLE_NAME[share.angle]}${angleArea(share.angle, true) ? `: ${angleArea(share.angle, true)}` : ''}.`,
    line: lineMeaning(share.planet, share.angle, true),
    confidence: ACG_CONFIDENCE_TEXT,
  };
}

/** A map line: the panel of the sign its planet rules, its disc, the line's name and what it is traditionally read as. */
export function astrocartographyCard(model: AstrocartographyCardModel, images: Map<ShareSign, string>, art: string[]) {
  return frame(art, words({
    discs: discRow([model.sign], images),
    kicker: 'Astrocartography',
    hue: model.hue,
    title: [titleBlock(model.title), italicLine(model.detail, 30, 10)],
    line: model.line ?? [],
    confidence: model.confidence,
  }));
}

/**
 * The map page's address as the story prints it, on the site the share was opened from: the request's origin is the
 * validated one the share page links with (requestOrigin), so a staging share never points at production, where the
 * page may be switched off.
 */
export function astrocartographyStoryAddress(requestUrl: string): string {
  const host = new URL(requestUrl).host.toLowerCase();
  return `${host === 'www.zodiacs.org' ? 'zodiacs.org' : host}/astrocartography`;
}

export function astrocartographyStory(model: AstrocartographyCardModel, images: Map<ShareSign, string>, art: string[], address = 'zodiacs.org/astrocartography') {
  return storyFrame(art, storyColumn([
    ...storyDiscs([model.sign], images),
    storyKicker('Astrocartography', model.hue),
    storyTitle(model.title, storyFit([model.title], 112, 64)),
    h('div', { style: { display: 'flex', fontFamily: SERIF, fontStyle: 'italic', fontWeight: 400, fontSize: 46, lineHeight: 1.2, color: INK_SOFT, marginTop: '22px', textAlign: 'center' } }, model.detail),
    ...(model.line ? [storyLine(model.line)] : []),
    ...storyConfidence(model.confidence),
    storyAction('Draw your own map', address),
  ]));
}

export async function handleAstrocartographyImageRequest(request: Request): Promise<Response> {
  if (request.method !== 'GET') return errorResponse(405);
  const share = parseAstrocartographyShare(new URL(request.url).searchParams);
  if (!share) return errorResponse(400);
  const model = astrocartographyCardModel(share);
  return imageFor([model.sign], artOfSigns([model.sign]), (images, art) => astrocartographyCard(model, images, art));
}

export async function handleAstrocartographyStoryRequest(request: Request): Promise<Response> {
  if (request.method !== 'GET') return errorResponse(405);
  const share = parseAstrocartographyShare(new URL(request.url).searchParams);
  if (!share) return errorResponse(400);
  const model = astrocartographyCardModel(share);
  const address = astrocartographyStoryAddress(request.url);
  return storyFor([model.sign], artOfSigns([model.sign]), (images, art) => astrocartographyStory(model, images, art, address));
}

const ASTROCARTOGRAPHY_ABOUT = 'An astrocartography map shows where on Earth each planet was rising, setting, overhead or underfoot at the moment of birth. Zodiacs draws it in your browser from your birth date, time and place; nothing is uploaded.';

function defaultAstrocartographyPage(origin: string): SharePage {
  return {
    title: 'Astrocartography on Zodiacs',
    description: 'Your planetary lines around the world.',
    heading: 'Your astrocartography map',
    imageUrl: `${origin}/assets/og/v2/share.png`,
    imageType: 'image/png',
    imageAlt: 'Astrocartography on Zodiacs',
    explanation: ASTROCARTOGRAPHY_ABOUT,
    action: { label: 'Draw your map', href: '/astrocartography/' },
    note: SHARE_NOTE,
  };
}

export async function handleAstrocartographyLinkRequest(request: Request): Promise<Response> {
  if (request.method !== 'GET') return errorResponse(405);
  const url = new URL(request.url);
  // A key the share does not use, or a repeated one, is cleared from the address before the page opens: the page
  // has no script to do it, so the browser is sent to the share's own address (the line alone, or the plain page).
  const clean = astrocartographyCleanQuery(url.searchParams);
  if (url.searchParams.toString() !== clean) return seeOther(`${url.origin}${ASTROCARTOGRAPHY_SHARE_PATH}${clean ? `?${clean}` : ''}`);
  const share = parseAstrocartographyShare(url.searchParams);
  if (!share) return htmlResponse(sharePageHtml(defaultAstrocartographyPage(url.origin)));
  const model = astrocartographyCardModel(share);
  return htmlResponse(sharePageHtml({
    title: `${model.title}: astrocartography on Zodiacs`,
    description: [model.detail, model.line].filter(Boolean).join(' '),
    heading: model.title,
    imageUrl: `${url.origin}${ASTROCARTOGRAPHY_SHARE_IMAGE_PATH}?${astrocartographyQuery(share)}`,
    story: { href: `${ASTROCARTOGRAPHY_SHARE_STORY_PATH}?${astrocartographyQuery(share)}`, filename: `zodiacs-astrocartography-${share.planet.toLowerCase()}-${share.angle.toLowerCase()}-story.jpg` },
    imageType: 'image/jpeg',
    imageAlt: [`${model.title}.`, model.detail, model.line, `${model.confidence}.`].filter(Boolean).join(' '),
    explanation: [model.detail, model.line, `${model.confidence}.`, ASTROCARTOGRAPHY_ABOUT].filter(Boolean).join(' '),
    action: { label: 'Draw your own map', href: '/astrocartography/' },
    note: SHARE_NOTE,
  }));
}

/** The retrograde page's note: what the card is computed from, and what it never carries. */
const RETROGRADE_FOR_YOU_NOTE = 'Retrograde dates computed from the planets’ real motion, read through whole-sign houses as astrology traditionally reads them. The link carries no birth details.';
const RETROGRADE_FOR_YOU_ABOUT = 'Zodiacs shows whether Mercury, Venus or Mars is retrograde now or when it next turns, the shadow on either side, and the house in your own chart each retrograde falls in.';

function defaultRetrogradeForYouPage(origin: string): SharePage {
  return {
    title: 'Retrogrades in your chart on Zodiacs',
    description: 'Mercury, Venus and Mars retrogrades, with the house each one falls in for you.',
    heading: 'Retrogrades in your chart',
    imageUrl: `${origin}${SHARE_FALLBACK_ART_CARDS['retrogrades'].path}`,
    imageType: 'image/jpeg',
    imageAlt: SHARE_FALLBACK_ART_CARDS['retrogrades'].alt,
    explanation: RETROGRADE_FOR_YOU_ABOUT,
    action: { label: 'See your retrogrades', href: RETROGRADE_FOR_YOU_PAGE_PATH },
    note: RETROGRADE_FOR_YOU_NOTE,
  };
}

export async function handleRetrogradeForYouLinkRequest(request: Request): Promise<Response> {
  if (request.method !== 'GET') return errorResponse(405);
  const url = new URL(request.url);
  // A key the share does not use, or a repeated one, is cleared from the address before the page opens: the page
  // has no script to do it, so the browser is sent to the share's own address (the retrograde alone, or the plain page).
  // The planet and the date are checked together against the published sky data before any address is built: a
  // date that starts no published window of that planet (a birth date, say) is cleared too, never carried to the
  // new address or left in the old one.
  const kept = retrogradeForYouCleanQuery(url.searchParams);
  const share = kept ? parseRetrogradeForYouShare(new URLSearchParams(kept)) : null;
  const model = share ? retrogradeForYouCardModel(share, (await loadShareData().catch(() => null))?.skyEvents ?? []) : null;
  const clean = model ? kept : '';
  if (url.searchParams.toString() !== clean) return seeOther(`${url.origin}${RETROGRADE_FOR_YOU_SHARE_PATH}${clean ? `?${clean}` : ''}`);
  if (!share || !model) return htmlResponse(sharePageHtml(defaultRetrogradeForYouPage(url.origin)));
  return htmlResponse(sharePageHtml({
    title: `${model.title}: retrogrades on Zodiacs`,
    description: `${model.title}, ${model.span}. ${model.line}`,
    heading: model.title,
    imageUrl: `${url.origin}${RETROGRADE_FOR_YOU_SHARE_IMAGE_PATH}?${retrogradeForYouQuery(share)}`,
    story: { href: `${RETROGRADE_FOR_YOU_SHARE_STORY_PATH}?${retrogradeForYouQuery(share)}`, filename: `zodiacs-${share.planet}-retrograde-story.jpg` },
    imageType: 'image/jpeg',
    imageAlt: `${model.title}, ${model.span}. ${model.line}`,
    explanation: `${model.span}. ${model.line}${model.confidence ? ` ${model.confidence}.` : ''}`,
    action: { label: 'See your retrogrades', href: RETROGRADE_FOR_YOU_PAGE_PATH },
    more: { label: 'Every retrograde through 2030', href: '/retrogrades/' },
    note: RETROGRADE_FOR_YOU_NOTE,
  }));
}

export async function handleYourDayStoryRequest(request: Request): Promise<Response> {
  if (request.method !== 'GET') return errorResponse(405);
  const share = parseYourDayShare(new URL(request.url).searchParams);
  if (!share) return errorResponse(400);
  const model = yourDayCardModel(share);
  return storyFor([], [model.sign], (_images, art) => yourDayStory(model, art));
}

/** The personal day's page note: what a day's transits are read as. */
const YOUR_DAY_NOTE = 'Astrology’s reading of one day’s transits to a birth chart: the weather of the day, not a guarantee of how it will go.';
const YOUR_DAY_ABOUT = 'Zodiacs measures the day’s Moon, Sun and planets against your birth chart and ranks the contacts by strength. If you give a birth time, the reading shows the local time for contacts that become exact that day. It is worked out in your browser, and nothing about your birth is sent or kept.';

function defaultYourDayPage(origin: string): SharePage {
  return {
    title: 'Your day on Zodiacs',
    description: 'Today’s transits to your birth chart, ranked by strength.',
    heading: 'Read your day',
    imageUrl: `${origin}${SHARE_FALLBACK_ART_CARDS['transits'].path}`,
    imageType: 'image/jpeg',
    imageAlt: SHARE_FALLBACK_ART_CARDS['transits'].alt,
    explanation: YOUR_DAY_ABOUT,
    action: { label: 'Read your day', href: YOUR_DAY_PAGE_PATH },
    note: YOUR_DAY_NOTE,
  };
}

export async function handleYourDayLinkRequest(request: Request): Promise<Response> {
  if (request.method !== 'GET') return errorResponse(405);
  const url = new URL(request.url);
  // A key the share does not use, or a repeated one, is cleared from the address before the page opens: the page
  // has no script to do it, so the browser is sent to the share's own address (the day alone, or the plain page).
  const clean = yourDayCleanQuery(url.searchParams);
  if (url.searchParams.toString() !== clean) return seeOther(`${url.origin}${YOUR_DAY_SHARE_PATH}${clean ? `?${clean}` : ''}`);
  const share = parseYourDayShare(url.searchParams);
  if (!share) return htmlResponse(sharePageHtml(defaultYourDayPage(url.origin)));
  const model = yourDayCardModel(share);
  return htmlResponse(sharePageHtml({
    title: `${model.heading} on Zodiacs`,
    description: model.line,
    heading: model.heading,
    imageUrl: `${url.origin}${YOUR_DAY_SHARE_IMAGE_PATH}?${yourDayQuery(share)}`,
    story: { href: `${YOUR_DAY_SHARE_STORY_PATH}?${yourDayQuery(share)}`, filename: `zodiacs-your-day-${share.date}-story.jpg` },
    imageType: 'image/jpeg',
    imageAlt: `${model.heading}. ${model.line}`,
    explanation: `${model.line} ${YOUR_DAY_ABOUT}`,
    action: { label: 'Read your day', href: YOUR_DAY_PAGE_PATH },
    more: { label: 'Open the transit tracker', href: '/transits/' },
    note: YOUR_DAY_NOTE,
  }));
}

// ── The deployed function's entry ────────────────────────────────────

/**
 * `wholeQuery`: the page is handed the query as it arrived (without the route key), so it can clear keys it does
 * not use from the address itself rather than have them skipped here and left in the browser's address bar.
 */
const ROUTES: Readonly<Record<ResultShareRoute, { path: string; keys: readonly string[]; handle: (request: Request) => Promise<Response>; flag?: string; refused?: readonly string[]; wholeQuery?: true }>> = {
  'compatibility-link': { path: COMPATIBILITY_SHARE_PATH, keys: COMPATIBILITY_SHARE_KEYS, handle: handleCompatibilityLinkRequest },
  'compatibility-image': { path: COMPATIBILITY_SHARE_IMAGE_PATH, keys: COMPATIBILITY_SHARE_KEYS, handle: handleCompatibilityImageRequest },
  'occasion-link': { path: OCCASION_SHARE_PATH, keys: OCCASION_SHARE_KEYS, handle: handleOccasionLinkRequest },
  'occasion-image': { path: OCCASION_SHARE_IMAGE_PATH, keys: OCCASION_SHARE_KEYS, handle: handleOccasionImageRequest },
  'birthday-link': { path: BIRTHDAY_SHARE_PATH, keys: BIRTHDAY_SHARE_KEYS, handle: handleBirthdayLinkRequest },
  'birthday-image': { path: BIRTHDAY_SHARE_IMAGE_PATH, keys: BIRTHDAY_SHARE_KEYS, handle: handleBirthdayImageRequest },
  'sky-calendar-link': { path: SKY_CALENDAR_SHARE_PATH, keys: SKY_CALENDAR_SHARE_KEYS, handle: handleSkyCalendarLinkRequest },
  'sky-calendar-image': { path: SKY_CALENDAR_SHARE_IMAGE_PATH, keys: SKY_CALENDAR_SHARE_KEYS, handle: handleSkyCalendarImageRequest },
  'horoscope-link': { path: HOROSCOPE_SHARE_PATH, keys: HOROSCOPE_SHARE_KEYS, handle: handleHoroscopeLinkRequest },
  'horoscope-image': { path: HOROSCOPE_SHARE_IMAGE_PATH, keys: HOROSCOPE_SHARE_KEYS, handle: handleHoroscopeImageRequest },
  'compatibility-story': { path: COMPATIBILITY_SHARE_STORY_PATH, keys: COMPATIBILITY_SHARE_KEYS, handle: handleCompatibilityStoryRequest },
  'occasion-story': { path: OCCASION_SHARE_STORY_PATH, keys: OCCASION_SHARE_KEYS, handle: handleOccasionStoryRequest },
  'birthday-story': { path: BIRTHDAY_SHARE_STORY_PATH, keys: BIRTHDAY_SHARE_KEYS, handle: handleBirthdayStoryRequest },
  'sky-calendar-story': { path: SKY_CALENDAR_SHARE_STORY_PATH, keys: SKY_CALENDAR_SHARE_KEYS, handle: handleSkyCalendarStoryRequest },
  'horoscope-story': { path: HOROSCOPE_SHARE_STORY_PATH, keys: HOROSCOPE_SHARE_KEYS, handle: handleHoroscopeStoryRequest },
  'chart-twins-link': { path: CHART_TWINS_SHARE_PATH, keys: CHART_TWINS_SHARE_KEYS, handle: handleChartTwinsLinkRequest },
  'chart-twins-image': { path: CHART_TWINS_SHARE_IMAGE_PATH, keys: CHART_TWINS_SHARE_KEYS, handle: handleChartTwinsImageRequest },
  'chart-twins-story': { path: CHART_TWINS_SHARE_STORY_PATH, keys: CHART_TWINS_SHARE_KEYS, handle: handleChartTwinsStoryRequest },
  'famous-chart-link': { path: FAMOUS_CHART_SHARE_PATH, keys: FAMOUS_CHART_SHARE_KEYS, handle: handleFamousChartLinkRequest },
  'famous-chart-image': { path: FAMOUS_CHART_SHARE_IMAGE_PATH, keys: FAMOUS_CHART_SHARE_KEYS, handle: handleFamousChartImageRequest },
  'famous-chart-story': { path: FAMOUS_CHART_SHARE_STORY_PATH, keys: FAMOUS_CHART_SHARE_KEYS, handle: handleFamousChartStoryRequest },
  'milestone-link': { path: MILESTONE_SHARE_PATH, keys: MILESTONE_SHARE_KEYS, handle: (request) => handleMilestoneLinkRequest(request) },
  'milestone-image': { path: MILESTONE_SHARE_IMAGE_PATH, keys: MILESTONE_SHARE_KEYS, handle: (request) => handleMilestoneImageRequest(request) },
  'milestone-story': { path: MILESTONE_SHARE_STORY_PATH, keys: MILESTONE_SHARE_KEYS, handle: (request) => handleMilestoneStoryRequest(request) },
  'big-three-link': { path: BIG_THREE_SHARE_PATH, keys: BIG_THREE_SHARE_KEYS, handle: handleBigThreeLinkRequest },
  'big-three-image': { path: BIG_THREE_SHARE_IMAGE_PATH, keys: BIG_THREE_SHARE_KEYS, handle: handleBigThreeImageRequest },
  'big-three-story': { path: BIG_THREE_SHARE_STORY_PATH, keys: BIG_THREE_SHARE_KEYS, handle: handleBigThreeStoryRequest },
  'chinese-zodiac-link': { path: CHINESE_ZODIAC_SHARE_PATH, keys: CHINESE_ZODIAC_SHARE_KEYS, handle: handleChineseZodiacLinkRequest },
  'chinese-zodiac-image': { path: CHINESE_ZODIAC_SHARE_IMAGE_PATH, keys: CHINESE_ZODIAC_SHARE_KEYS, handle: handleChineseZodiacImageRequest },
  'chinese-zodiac-story': { path: CHINESE_ZODIAC_SHARE_STORY_PATH, keys: CHINESE_ZODIAC_SHARE_KEYS, handle: handleChineseZodiacStoryRequest },
  'invite-link': { path: INVITE_SHARE_PATH, keys: INVITE_SHARE_KEYS, handle: handleInviteLinkRequest },
  'invite-image': { path: INVITE_SHARE_IMAGE_PATH, keys: INVITE_SHARE_KEYS, handle: handleInviteImageRequest },
  'invite-story': { path: INVITE_SHARE_STORY_PATH, keys: INVITE_SHARE_KEYS, handle: handleInviteStoryRequest },
  'year-score-link': { path: YEAR_SCORE_SHARE_PATH, keys: YEAR_SCORE_SHARE_KEYS, handle: handleYearScoreLinkRequest, flag: 'PUBLIC_YEAR_SCORE_ENABLED' },
  'year-score-image': { path: YEAR_SCORE_SHARE_IMAGE_PATH, keys: YEAR_SCORE_SHARE_KEYS, handle: handleYearScoreImageRequest, flag: 'PUBLIC_YEAR_SCORE_ENABLED' },
  'birthday-report-link': { path: BIRTHDAY_REPORT_SHARE_PATH, keys: BIRTHDAY_REPORT_SHARE_KEYS, handle: handleBirthdayReportLinkRequest, flag: 'PUBLIC_BIRTHDAY_REPORT_ENABLED', refused: BIRTHDAY_REPORT_REFUSED_SHARE_KEYS },
  'birthday-report-image': { path: BIRTHDAY_REPORT_SHARE_IMAGE_PATH, keys: BIRTHDAY_REPORT_SHARE_KEYS, handle: handleBirthdayReportImageRequest, flag: 'PUBLIC_BIRTHDAY_REPORT_ENABLED', refused: BIRTHDAY_REPORT_REFUSED_SHARE_KEYS },
  'solar-return-link': { path: SOLAR_RETURN_SHARE_PATH, keys: SOLAR_RETURN_SHARE_KEYS, handle: handleSolarReturnLinkRequest, flag: 'PUBLIC_SOLAR_RETURN_SHARE_ENABLED' },
  'solar-return-image': { path: SOLAR_RETURN_SHARE_IMAGE_PATH, keys: SOLAR_RETURN_SHARE_KEYS, handle: handleSolarReturnImageRequest, flag: 'PUBLIC_SOLAR_RETURN_SHARE_ENABLED' },
  'astrocartography-link': { path: ASTROCARTOGRAPHY_SHARE_PATH, keys: ASTROCARTOGRAPHY_SHARE_KEYS, handle: handleAstrocartographyLinkRequest, flag: 'PUBLIC_ASTROCARTOGRAPHY_ENABLED', wholeQuery: true },
  'astrocartography-image': { path: ASTROCARTOGRAPHY_SHARE_IMAGE_PATH, keys: ASTROCARTOGRAPHY_SHARE_KEYS, handle: handleAstrocartographyImageRequest, flag: 'PUBLIC_ASTROCARTOGRAPHY_ENABLED' },
  'astrocartography-story': { path: ASTROCARTOGRAPHY_SHARE_STORY_PATH, keys: ASTROCARTOGRAPHY_SHARE_KEYS, handle: handleAstrocartographyStoryRequest, flag: 'PUBLIC_ASTROCARTOGRAPHY_ENABLED' },
  'vedic-signs-link': { path: VEDIC_SIGNS_SHARE_PATH, keys: VEDIC_SIGNS_SHARE_KEYS, handle: handleVedicSignsLinkRequest, flag: 'PUBLIC_VEDIC_SIGNS_ENABLED', wholeQuery: true },
  'vedic-signs-image': { path: VEDIC_SIGNS_SHARE_IMAGE_PATH, keys: VEDIC_SIGNS_SHARE_KEYS, handle: handleVedicSignsImageRequest, flag: 'PUBLIC_VEDIC_SIGNS_ENABLED' },
  'vedic-signs-story': { path: VEDIC_SIGNS_SHARE_STORY_PATH, keys: VEDIC_SIGNS_SHARE_KEYS, handle: handleVedicSignsStoryRequest, flag: 'PUBLIC_VEDIC_SIGNS_ENABLED' },
  'retrograde-for-you-link': { path: RETROGRADE_FOR_YOU_SHARE_PATH, keys: RETROGRADE_FOR_YOU_SHARE_KEYS, handle: handleRetrogradeForYouLinkRequest, flag: 'PUBLIC_RETROGRADES_FOR_YOU_ENABLED', wholeQuery: true },
  'retrograde-for-you-image': { path: RETROGRADE_FOR_YOU_SHARE_IMAGE_PATH, keys: RETROGRADE_FOR_YOU_SHARE_KEYS, handle: handleRetrogradeForYouImageRequest, flag: 'PUBLIC_RETROGRADES_FOR_YOU_ENABLED' },
  'retrograde-for-you-story': { path: RETROGRADE_FOR_YOU_SHARE_STORY_PATH, keys: RETROGRADE_FOR_YOU_SHARE_KEYS, handle: handleRetrogradeForYouStoryRequest, flag: 'PUBLIC_RETROGRADES_FOR_YOU_ENABLED' },
  'your-day-link': { path: YOUR_DAY_SHARE_PATH, keys: YOUR_DAY_SHARE_KEYS, handle: handleYourDayLinkRequest, flag: 'PUBLIC_YOUR_DAY_ENABLED', wholeQuery: true },
  'your-day-image': { path: YOUR_DAY_SHARE_IMAGE_PATH, keys: YOUR_DAY_SHARE_KEYS, handle: handleYourDayImageRequest, flag: 'PUBLIC_YOUR_DAY_ENABLED' },
  'your-day-story': { path: YOUR_DAY_SHARE_STORY_PATH, keys: YOUR_DAY_SHARE_KEYS, handle: handleYourDayStoryRequest, flag: 'PUBLIC_YOUR_DAY_ENABLED' },
  // The 2027 almanac's page is live in every build (only its checkout has a switch), so its cover card has none.
  'yearbook-cover-link': { path: YEARBOOK_COVER_SHARE_PATH, keys: YEARBOOK_COVER_SHARE_KEYS, handle: handleYearbookCoverLinkRequest, wholeQuery: true },
  'yearbook-cover-image': { path: YEARBOOK_COVER_SHARE_IMAGE_PATH, keys: YEARBOOK_COVER_SHARE_KEYS, handle: handleYearbookCoverImageRequest },
  'yearbook-cover-story': { path: YEARBOOK_COVER_SHARE_STORY_PATH, keys: YEARBOOK_COVER_SHARE_KEYS, handle: handleYearbookCoverStoryRequest },
};

export const isResultShareRoute = (value: unknown): value is ResultShareRoute => typeof value === 'string' && (RESULT_SHARE_ROUTES as readonly string[]).includes(value);

/** The family of retired keys each route answers for, if any. */
function retiredFamily(route: ResultShareRoute): RetiredShareFamily | null {
  for (const family of Object.keys(RETIRED_SHARE_KEYS) as RetiredShareFamily[]) {
    if (route.startsWith(`${family}-`)) return family;
  }
  return null;
}

/** The whole query as it arrived, repeated keys and keys the route does not use included, without the route key. */
function rawNodeQuery(query: Record<string, unknown>): URLSearchParams {
  const raw = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (key === RESULT_SHARE_ROUTE_KEY) continue;
    for (const item of Array.isArray(value) ? value : [value]) if (typeof item === 'string') raw.append(key, item);
  }
  return raw;
}

/**
 * The Node entry. A retired link is answered first, from the whole query as it
 * arrived, so a repeated key or a key the route does not use cannot keep a birth
 * date or a name in the address. Otherwise only the route key and the route's own
 * keys, each a single string, are passed on.
 */
export async function handleResultShareNodeRequest(req: any, res: any, route: ResultShareRoute): Promise<void> {
  const target = ROUTES[route];
  // A tool behind a switch that is off has no share page or picture: the same 404 as an unknown route.
  if (target.flag && process.env[target.flag] !== '1') {
    await writeNodeResponse(res, errorResponse(404));
    return;
  }
  const query = req.query && typeof req.query === 'object' ? req.query : {};
  const family = retiredFamily(route);
  const method = typeof req.method === 'string' ? req.method : 'GET';
  if (family && method === 'GET') {
    const raw = rawNodeQuery(query).toString();
    const url = new URL(`${requestOrigin(req)}${target.path}${raw ? `?${raw}` : ''}`);
    const retired = retiredLinkRedirect(family, url, isPictureRoute(route));
    if (retired) {
      await writeNodeResponse(res, retired);
      return;
    }
  }
  if (target.wholeQuery) {
    const raw = rawNodeQuery(query).toString();
    await writeNodeResponse(res, await target.handle(new Request(`${requestOrigin(req)}${target.path}${raw ? `?${raw}` : ''}`, { method })));
    return;
  }
  let params = new URLSearchParams();
  // A key the route refuses outright (the birthday report's old py), once or repeated, is checked before the
  // unknown keys are skipped: the image refuses, the page opens without a result.
  const refused = target.refused !== undefined && Object.keys(query).some((key) => target.refused!.includes(key));
  if (refused && isPictureRoute(route)) {
    await writeNodeResponse(res, errorResponse(400));
    return;
  }
  for (const [key, value] of refused ? [] : Object.entries(query)) {
    if (key === RESULT_SHARE_ROUTE_KEY) continue;
    // The page skips a key it does not use, such as the fbclid or utm_source an app adds to a
    // link as it is opened, so the result still shows; the image takes only its own keys.
    if (!target.keys.includes(key) && !isPictureRoute(route)) continue;
    if (!target.keys.includes(key) || typeof value !== 'string') {
      // A repeated key, or an unknown key on the image: the image refuses, the page opens without a result.
      if (isPictureRoute(route)) {
        await writeNodeResponse(res, errorResponse(400));
        return;
      }
      params = new URLSearchParams();
      break;
    }
    params.set(key, value);
  }
  const request = new Request(`${requestOrigin(req)}${target.path}?${params.toString()}`, { method });
  await writeNodeResponse(res, await target.handle(request));
}
