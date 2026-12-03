/**
 * Chart card renderer — a 1080×1350 PNG drawn entirely on-device: the
 * wheel SVG rasterized onto canvas, big three set in the site's own
 * loaded fonts, pastel discs from the icon set. Lazy-loaded by the
 * calculator only when someone asks for a card.
 *
 * One honest limitation: an SVG rasterized through <img> cannot reach
 * webfonts, so the tiny in-wheel labels (ASC, house numbers, Rx) fall
 * back to the system mono. Everything outside the wheel uses the real
 * faces via ctx.fillText after document.fonts is ready.
 */
import { h, render } from 'preact';
import Wheel from './wheel/Wheel';
import TechnicalWheel from './wheel/TechnicalWheel';
import {
  degreeInSign,
  SIGNS,
  signBySlug,
  signForLongitude,
  signName,
  type Element,
  type Modality,
} from './signs';
import type { Angles, AspectType, BodyName, BodyPosition, Chart } from './engine/types';
import type { SolarReturnExportModel } from '../islands/solar-return/export-model';
import { ASPECTS } from './engine/aspects';
import { houseOf, wholeSignCusps } from './engine/houses';
import type { CatalogLocale as Locale } from './i18n';
import { shareCardFormat, shareCardText } from './share-card-copy';
import { communicationRead } from './communication';
import { approachRead } from './approach';
import { chartSignature, type ChartSignature, type ChartSignatureInput } from './chart-signature';
import { moonIsUncertain, moonLabel } from './moon-certainty';
import { t } from './i18n';
import {
  PORTRAIT_SHARE_CARD_BRAND_LAYOUT,
  drawShareBrandLockup,
  withShareBrandIcon,
} from './share-card-brand';
import { ringFront } from './ring-front';
import { downloadPreparedChartCard, savePngBlob, type CardOutcome, type PreparedChartCard } from './share-card-save';

// The save and download steps live in share-card-save.ts so lighter cards
// (the story cards) can share them without loading this renderer.
export { downloadPreparedChartCard, savePngBlob };
export type { CardOutcome, PreparedChartCard };

export type ChartCardVariant = 'full' | 'big-three' | 'communication' | 'signature' | 'approach' | 'sheet';
export type PrimaryShareCardVariant = Extract<ChartCardVariant, 'signature' | 'big-three' | 'full'>;

export interface ShareCardOptions {
  /** The full wheel is the backwards-compatible default. */
  variant?: ChartCardVariant;
  locale?: Locale;
  /** Forwarded to audience-facing Moon advice for no-time boundary days. */
  moonAmbiguous?: boolean;
  /** True when displayed positions are a reference without a supplied birth time. */
  referenceTime?: boolean;
  /** Sheet-only: keep placements while replacing the birth receipt with settings. */
  hideBirthDetails?: boolean;
  /** Sheet-only provenance, rendered only after explicit privacy opt-in. */
  birthDetails?: ChartSheetBirthDetails;
  /**
   * Sheet-only: a name or title the person types to say whose chart it is.
   * It is drawn on the image on this device and goes nowhere else: not into
   * the file name, a link, storage or a request.
   */
  title?: string;
  /**
   * Sheet-only: bodies whose sign is left open because the birth time is not
   * known and the body changed sign during that day (a People record). Each is
   * named, with both signs, beside the Moon's note.
   */
  openSigns?: readonly ChartSheetOpenSign[];
  /**
   * Chart sheet only: bodies whose direction the record leaves open, because
   * they turned during a civil day with no known birth time (a People
   * record). None is drawn as retrograde in the table, and each is named
   * beside the note. The wheel draws the chart as given, so the caller's chart
   * must not mark them retrograde either (people-chart-sheet.ts does both).
   */
  openDirections?: readonly BodyName[];
  /**
   * Chart sheet only: false leaves applying and separating off the aspect
   * grid, for a record whose day does not settle them (People).
   */
  aspectMotion?: boolean;
  /**
   * Chart sheet only: the grid holds only the aspects that hold for the whole
   * civil day (a People record), and its legend says so.
   */
  aspectsHeldAllDay?: boolean;
  /**
   * Chart sheet only: false leaves the Moon's aspects out of the grid, as an
   * image without a birth time and with details hidden does (People, when
   * the day leaves the Moon's sign open). The wheel draws the chart's own
   * aspects, so the caller leaves them out of the chart too.
   */
  moonAspects?: boolean;
  /**
   * The civil birth date (YYYY-MM-DD) of a chart without a birth time. An
   * image of such a chart with its birth details hidden shows the sky at 12:00
   * UTC on it (see imageChart), and cannot be made without it.
   */
  birthDate?: string;
}

/** A body whose sign changed during a day with no birth time: the signs at its start and end. */
export interface ChartSheetOpenSign {
  body: BodyName;
  from: string;
  to: string;
}

export interface ChartSheetBirthDetails {
  date: string;
  time: string;
  timeKnown: boolean;
  city: string;
  admin1?: string;
  country?: string;
  timezone: string;
}

/**
 * D9 keeps authored interpretation English-only. Translated chart pages still
 * get a useful, fully localized primary share surface without rendering an
 * English interpretation: Big Three when angles are available, otherwise the
 * full chart.
 */
export function primaryShareCardVariant(locale: Locale, hasAngles: boolean): PrimaryShareCardVariant {
  if (locale === 'en') return 'signature';
  return hasAngles ? 'big-three' : 'full';
}

/** The authored chart-signature corpus is deliberately unavailable off EN. */
export function authoredSignatureForLocale(
  chart: ChartSignatureInput,
  locale: Locale,
): ChartSignature | null {
  return locale === 'en' ? chartSignature(chart, locale) : null;
}

/**
 * An angle as a shared code keeps it, the middle of its whole degree:
 * share-positions' wholeDegreeAngle, kept here so the pages that load this
 * renderer on demand do not also preload the codec (share-card.test.ts holds
 * the two to the same angles).
 */
const wholeDegreeAngle = (longitude: number) => Math.floor(longitude) + 0.5;

const MINUTE_MS = 60_000;

/**
 * An instant rounded to the whole minute, as a shared code takes a chart's
 * instant: share-positions-noon's sharedTimedInstant, kept here for the same
 * reason as wholeDegreeAngle (share-card.test.ts holds the two together).
 */
export function wholeMinuteInstant(utc: Date): Date {
  return new Date(Math.round(utc.getTime() / MINUTE_MS) * MINUTE_MS);
}

/**
 * What an image draws of a chart with a birth time while its birth details
 * are hidden: no more than the chart's link carries. The bodies and their
 * aspects are those at the chart's UTC instant rounded to the whole minute,
 * as the link's are: before standard time the instant itself has the
 * birthplace's mean-time seconds, and the rows to the arcminute with the
 * aspect orbs gave those seconds, and so the longitude, to within strips a
 * few kilometres wide. `atMinute` is the chart computed at that minute; it is
 * needed only when the instant has seconds (imageChart computes it). The
 * ascendant and midheaven (and so the descendant and IC) are the chart's
 * own, at the middle of their whole degree, as the link keeps them
 * (wholeDegreeAngle): the wheel's rotation, the angle labels and the angle
 * rows give only the degree. Whole-sign houses follow from the ascendant's
 * sign and stay; Placidus cusps would need the exact angles and are left
 * out. The coordinates are dropped from the chart so nothing can draw them.
 */
export function timedImageChart(chart: Chart, atMinute?: Pick<Chart, 'bodies' | 'aspects'>): Chart {
  const minute = wholeMinuteInstant(chart.input.utc);
  const onMinute = minute.getTime() === chart.input.utc.getTime();
  if (!onMinute && !atMinute) {
    throw new Error('an image of a chart whose instant has seconds needs its bodies at the whole minute');
  }
  const { bodies, aspects } = onMinute ? chart : atMinute!;
  const drawn: Chart = {
    ...chart,
    input: { ...chart.input, utc: minute, latitude: undefined, longitude: undefined },
    bodies,
    aspects,
  };
  if (!chart.angles) return drawn;
  const asc = wholeDegreeAngle(chart.angles.asc);
  const mc = wholeDegreeAngle(chart.angles.mc);
  return {
    ...drawn,
    angles: { asc, mc, dsc: (asc + 180) % 360, ic: (mc + 180) % 360 },
    houses: chart.houses?.system === 'whole' ? { system: 'whole', cusps: wholeSignCusps(asc) } : null,
  };
}

/**
 * The chart an image draws while birth details are hidden, as every card
 * does. With a birth time, timedImageChart. Without one, the chart is noon at
 * the birthplace, an instant whose positions give the place away (its time
 * zone, or before standard time its longitude, to within a minute of time
 * from the Moon's orbs), so the image shows the sky at 12:00 UTC on the civil
 * birth date, as the chart's link carries it (sharedReferenceInstant): the
 * Moon's sign is left unknown, as whoever opens the link sees it, and its
 * aspects out; whether the Moon stays in one sign through the local birth
 * date depends on the time zone too. Rejects a chart without a birth time
 * whose date is missing or not a date.
 */
export async function imageChart(chart: Chart, birthDate?: string): Promise<Chart> {
  if (chart.input.timeKnown) {
    const minute = wholeMinuteInstant(chart.input.utc);
    if (minute.getTime() === chart.input.utc.getTime()) return timedImageChart(chart);
    const { computeChart } = await import('./engine/full');
    return timedImageChart(chart, computeChart({ ...chart.input, utc: minute }));
  }
  const utc = await referenceInstant(birthDate);
  const { computeChart } = await import('./engine/full');
  const noon = computeChart({ utc, houseSystem: chart.input.houseSystem, timeKnown: false });
  return {
    ...noon,
    aspects: noon.aspects.filter((aspect) => aspect.a !== 'Moon' && aspect.b !== 'Moon'),
    moonSignCandidates: [],
  };
}

/**
 * imageChart for the Big Three and placement cards, which carry positions
 * only: with a birth time, the rising sign's whole degree and, when the chart
 * brings its instant (a calculator chart does), the bodies at the whole minute.
 */
export async function imagePositions(chart: BigThreeCardChart, birthDate?: string): Promise<BigThreeCardChart> {
  if (chart.angles) {
    const angles = { asc: wholeDegreeAngle(chart.angles.asc), mc: wholeDegreeAngle(chart.angles.mc) };
    const utc = chart.utc ?? (chart as Partial<Chart>).input?.utc;
    const at = utc === undefined ? null : new Date(utc);
    if (at && Number.isFinite(at.getTime()) && wholeMinuteInstant(at).getTime() !== at.getTime()) {
      const { computeBodies } = await import('./engine/full');
      return { ...chart, bodies: computeBodies(wholeMinuteInstant(at)), angles };
    }
    return { ...chart, angles };
  }
  const utc = await referenceInstant(birthDate);
  const { computeBodies } = await import('./engine/full');
  return { bodies: computeBodies(utc), angles: null, engineVersion: chart.engineVersion, moonSignCandidates: [] };
}

/**
 * The Moon's sign on a card of a chart without a birth time: shown only when
 * the Moon is in that sign at every instant of the birth date in every time
 * zone, from 00:00 at UTC+14, where the date begins first, to 24:00 at
 * UTC−12, where it ends last. That depends on the date alone, so it says
 * nothing about the birthplace. The Moon only moves forwards, at most about
 * 32° in those 50 hours, so it cannot leave a sign and come back to it: the
 * same sign at both ends is the same sign throughout. Null otherwise, or for
 * a date that is not one.
 *
 * Every offset since standard time lies within UTC−12 to UTC+14. The pinned
 * time zone history has two rare exceptions, both from before a place moved
 * across the date line (share-card.test.ts holds the list): Alaska kept the
 * Asian side's date until 18 October 1867, at about UTC+14 to UTC+15:20, and
 * the Philippines, Guam, Palau and much of Micronesia the American side's
 * until the end of 1844, at about UTC−13 to UTC−16:15. A date there began up
 * to about an hour and a half earlier, or ended up to about four and a
 * quarter hours later, than this span, so for a birth there and then the
 * card can name a sign the Moon was not in for part of that date.
 */
export async function untimedMoonSign(birthDate?: string): Promise<string | null> {
  // The date as a link reads it: a date that is not one has no card sign.
  const noon = await referenceInstant(birthDate).catch(() => null);
  if (!noon || !birthDate) return null;
  // @zodiacs/engine's rule for a date without a zone, from 00:00 at UTC+14 to
  // 24:00 at UTC−12 (engine rc.16, which ported this function into the package).
  const { moonSignCandidates } = await import('@zodiacs/engine/techniques');
  return moonSignCandidates(birthDate).sign;
}

/** 12:00 UTC on the civil birth date, as a link carries it (sharedReferenceInstant), loaded on demand. */
async function referenceInstant(birthDate: string | undefined): Promise<Date> {
  const { sharedReferenceInstant } = await import('./share-positions-noon');
  const utc = birthDate ? sharedReferenceInstant(birthDate) : null;
  if (!utc) throw new Error('an image of a chart without a birth time needs its birth date');
  return utc;
}

export const SHARE_CARD_SCALE = 2;
const W = 540 * SHARE_CARD_SCALE;
const H = 675 * SHARE_CARD_SCALE;
const BG = '#060709';
const INK_0 = '#EEF1F7';
const INK_2 = '#8E96AB';
const HAIR = 'rgba(198, 204, 218, 0.12)';
const SERIF = '"EB Garamond", Georgia, serif';
const MONO = '"JetBrains Mono", ui-monospace, Menlo, monospace';
const WHEEL_SIZE = 780;
const PROFILE_BODIES = new Set(['Sun', 'Moon', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto']);
export const SHARE_CARD_WORDMARK = Object.freeze({
  x: PORTRAIT_SHARE_CARD_BRAND_LAYOUT.wordmarkX,
  y: PORTRAIT_SHARE_CARD_BRAND_LAYOUT.centerY,
  align: 'right' as const,
});

/**
 * The sign a chart card's lockup ring brings to the front: the chart's Sun
 * sign when the chart settles it (ring-front.ts). A chart from a link carries
 * no birth-time flag, so its angles stand for one.
 */
export function cardRingFront(chart: Pick<BigThreeCardChart, 'bodies' | 'angles'> & { input?: { timeKnown?: boolean } }): string | null {
  return ringFront(chart.bodies, chart.input ? chart.input.timeKnown === true : chart.angles !== null);
}

async function drawPortraitShareBrand(
  context: CanvasRenderingContext2D,
  centerY: number = PORTRAIT_SHARE_CARD_BRAND_LAYOUT.centerY,
  front: string | null = null,
): Promise<void> {
  await withShareBrandIcon((icon) => {
    drawShareBrandLockup(context, icon, {
      ...PORTRAIT_SHARE_CARD_BRAND_LAYOUT,
      centerY,
      serif: SERIF,
      front,
    });
  });
}

async function wheelSvgString(chart: Pick<Chart, 'bodies' | 'angles' | 'houses' | 'aspects'>, technical = false): Promise<string> {
  const host = document.createElement('div');
  render(technical
    ? h(TechnicalWheel, {
      bodies: chart.bodies,
      asc: chart.angles?.asc ?? null,
      mc: chart.angles?.mc ?? null,
      dsc: chart.angles?.dsc ?? null,
      ic: chart.angles?.ic ?? null,
      cusps: chart.houses?.cusps ?? null,
      aspects: chart.aspects,
    })
    : h(Wheel, {
      bodies: chart.bodies.filter((b) => b.body !== 'South Node'),
      asc: chart.angles?.asc ?? null,
      mc: chart.angles?.mc ?? null,
      cusps: chart.houses?.cusps ?? null,
      aspects: chart.aspects.filter((a) => a.orb < 6),
    }), host);
  const svg = host.querySelector('svg');
  if (!svg) throw new Error('wheel render failed');
  svg.setAttribute('width', String(WHEEL_SIZE));
  svg.setAttribute('height', String(WHEEL_SIZE));
  svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  // CSS vars don't exist inside an SVG-as-image document.
  svg.querySelectorAll('text').forEach((t) => {
    t.setAttribute('font-family', 'ui-monospace, Menlo, Consolas, monospace');
  });
  // An SVG rasterized through <img> cannot fetch external subresources, so
  // each sign is drawn with its pastel disc (the SDK set, the site's own art)
  // embedded as a data URL. All twelve are fetched in zodiac order, so the
  // fetches never name the chart's signs. A disc that fails to arrive falls
  // back to the sign's character in its hue, forced to text presentation so
  // no platform draws it as a colour emoji.
  const discs = await discDataUrls();
  Array.from(svg.querySelectorAll('image')).forEach((img) => {
    const href = img.getAttribute('href') ?? img.getAttribute('xlink:href') ?? img.getAttribute('data-href');
    const slug = href?.match(/\/([^/]+)\.webp$/)?.[1];
    const sign = slug ? signBySlug(slug) : null;
    if (!sign) { img.remove(); return; }
    const disc = discs.get(sign.slug);
    if (disc) {
      img.removeAttribute('data-href');
      img.removeAttribute('xlink:href');
      img.setAttribute('href', disc);
      return;
    }
    const size = Number(img.getAttribute('width'));
    const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    text.setAttribute('x', String(Number(img.getAttribute('x')) + size / 2));
    text.setAttribute('y', String(Number(img.getAttribute('y')) + size / 2));
    text.setAttribute('fill', sign.hue);
    text.setAttribute('font-size', String(size * 0.72));
    text.setAttribute('text-anchor', 'middle');
    text.setAttribute('dominant-baseline', 'central');
    text.textContent = `${sign.glyph}\uFE0E`;
    img.replaceWith(text);
  });
  const xml = new XMLSerializer().serializeToString(svg);
  render(null, host);
  return xml;
}

function loadSvg(xml: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(new Blob([xml], { type: 'image/svg+xml' }));
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('wheel raster failed')); };
    img.src = url;
  });
}

let discBatch: Promise<Map<string, Blob | null>> | null = null;

/**
 * All twelve 128px discs, fetched in zodiac order, for the card being made:
 * fetching only the discs a card shows would give our host the chart's signs.
 * Discs a card asks for at once share one batch, which ends when it settles.
 * A disc that fails to arrive is left off its card alone.
 */
function allDiscs(): Promise<Map<string, Blob | null>> {
  if (!discBatch) {
    const batch = Promise.all(SIGNS.map(async ({ slug }) => {
      try {
        const res = await fetch(`/assets/zodiac-icons/128/${slug}.webp`);
        return [slug, res.ok ? await res.blob() : null] as const;
      } catch {
        return [slug, null] as const;
      }
    })).then((entries) => new Map(entries));
    discBatch = batch;
    const settle = () => { if (discBatch === batch) discBatch = null; };
    batch.then(settle, settle);
  }
  return discBatch;
}

/** The twelve 128px pastel discs as data URLs, for a wheel drawn into an image. */
async function discDataUrls(): Promise<Map<string, string>> {
  const urls = new Map<string, string>();
  for (const [slug, blob] of await allDiscs()) {
    if (!blob) continue;
    try {
      const bytes = new Uint8Array(await blob.arrayBuffer());
      let binary = '';
      for (const value of bytes) binary += String.fromCharCode(value);
      urls.set(slug, `data:${blob.type || 'image/webp'};base64,${btoa(binary)}`);
    } catch {
      // Left to the text fallback.
    }
  }
  return urls;
}

/** Shared by every card builder; the 128px discs are the canonical card art. */
export async function loadDisc(slug: string): Promise<ImageBitmap | null> {
  if (!slug) return null;
  try {
    const blob = (await allDiscs()).get(slug);
    return blob ? await createImageBitmap(blob) : null;
  } catch {
    return null;
  }
}

export interface BigThreePlacement {
  kind: 'sun' | 'moon' | 'rising';
  lon: number;
  slug: string;
  sign: string;
  degree: number;
  uncertain?: true;
}

export function bigThreePlacements(
  chart: Pick<BigThreeCardChart, 'bodies' | 'angles' | 'moonSignCandidates'>,
  locale: Locale = 'en',
): BigThreePlacement[] {
  const sun = chart.bodies.find((body) => body.body === 'Sun');
  const moon = chart.bodies.find((body) => body.body === 'Moon');
  if (!sun || !moon) throw new Error('chart missing luminaries');
  const rows: { kind: BigThreePlacement['kind']; lon: number }[] = [
    { kind: 'sun', lon: sun.lon },
    { kind: 'moon', lon: moon.lon },
  ];
  if (chart.angles) rows.push({ kind: 'rising', lon: chart.angles.asc });
  return rows.map(({ kind, lon }) => {
    const sign = signForLongitude(lon);
    if (kind === 'moon' && moonIsUncertain(chart)) {
      return { kind, lon, slug: '', sign: moonLabel(chart, locale), degree: degreeInSign(lon), uncertain: true as const };
    }
    return { kind, lon, slug: sign.slug, sign: signName(sign, locale), degree: degreeInSign(lon) };
  });
}

/** A placement's degree in its sign as a card prints it: the rising sign's only whole, as imagePositions keeps it. */
export function cardDegreeText(kind: BigThreePlacement['kind'], degree: number): string {
  return kind === 'rising' ? `${Math.floor(degree)}°` : `${degree.toFixed(1)}°`;
}

export function dominantProfile(chart: Pick<Chart, 'bodies'> & Partial<Pick<Chart, 'angles' | 'moonSignCandidates'>>): { element: Element | null; modality: Modality | null } {
  if (moonIsUncertain(chart)) return { element: null, modality: null };
  const elementCounts: Record<Element, number> = { fire: 0, earth: 0, air: 0, water: 0 };
  const modalityCounts: Record<Modality, number> = { cardinal: 0, fixed: 0, mutable: 0 };
  for (const body of chart.bodies) {
    if (!PROFILE_BODIES.has(body.body)) continue;
    const sign = signForLongitude(body.lon);
    elementCounts[sign.element] += 1;
    modalityCounts[sign.modality] += 1;
  }
  const uniqueMax = <T extends string>(counts: Record<T, number>): T | null => {
    const entries = Object.entries(counts) as [T, number][];
    const max = Math.max(...entries.map(([, count]) => count));
    const winners = entries.filter(([, count]) => count === max);
    return winners.length === 1 ? winners[0][0] : null;
  };
  return { element: uniqueMax(elementCounts), modality: uniqueMax(modalityCounts) };
}

/** Cards accept computed positions, never the private birth input. */
export function chartCardReceipt(
  chart: Pick<Chart, 'engineVersion'>,
  locale: Locale = 'en',
): string {
  return shareCardFormat(locale, 'engineReceipt', { version: chart.engineVersion });
}

/** Download/share-sheet filename contains no input-derived data. */
export function chartCardFilename(options: ShareCardOptions = {}): string {
  if (options.variant === 'sheet') return 'zodiacs-chart-sheet.png';
  if (options.variant === 'big-three') return 'zodiacs-big-three.png';
  if (options.variant === 'communication') return 'zodiacs-communication.png';
  if (options.variant === 'signature') return 'zodiacs-chart-signature.png';
  if (options.variant === 'approach') return 'zodiacs-how-to-approach-me.png';
  return 'zodiacs-chart.png';
}

/** Small, bounded receipts used anywhere a no-time Moon is exported. */
export function shareCardTimeNotes(
  locale: Locale,
  options: Pick<ShareCardOptions, 'referenceTime' | 'moonAmbiguous'> = {},
): string[] {
  const notes: string[] = [];
  if (options.referenceTime) notes.push(shareCardText(locale, 'referenceTimeNote'));
  if (options.moonAmbiguous) notes.push(shareCardText(locale, 'approachMoonTimeNote'));
  return notes;
}

/** Shrink until the line fits — twelve-letter signs three times over is real. */
function fitText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, startPx: number, minPx: number, weight: number, family: string): number {
  let px = startPx;
  while (px > minPx) {
    ctx.font = `${weight} ${px}px ${family}`;
    if (ctx.measureText(text).width <= maxWidth) break;
    px -= 2;
  }
  return px;
}

const COMMUNICATION_ROLES = {
  Mercury: 'How you phrase things',
  Moon: 'What helps you feel heard',
  Mars: 'How you handle friction',
} as const;

export interface CommunicationCardRow {
  body: keyof typeof COMMUNICATION_ROLES;
  role: string;
  slug: string;
  sign: string;
  reading: string;
}

export interface CommunicationCardContent {
  title: 'How I communicate';
  rows: CommunicationCardRow[];
  aspect: string | null;
  receipt: string;
}

/** Keep social-card copy concise without ever consulting private chart input. */
export function firstSentence(text: string): string {
  const match = /[.!?](?:[”"']?)(?=\s|$)/.exec(text);
  return match ? text.slice(0, match.index + match[0].length).trim() : text.trim();
}

export function communicationCardContent(
  chart: Chart,
  locale: Locale = 'en',
): CommunicationCardContent {
  const read = communicationRead(chart);
  const placements = [
    { body: 'Mercury' as const, slug: read.mercurySign, reading: read.mercury },
    { body: 'Moon' as const, slug: read.moonSign, reading: read.moon },
    { body: 'Mars' as const, slug: read.marsSign, reading: read.mars },
  ];
  const rows = placements.flatMap<CommunicationCardRow>((placement) => {
    if (placement.body === 'Moon' && moonIsUncertain(chart)) {
      return [{ body: placement.body, role: COMMUNICATION_ROLES.Moon, slug: '', sign: moonLabel(chart, locale), reading: t(locale, 'needsBirthTime') }];
    }
    if (!placement.slug || !placement.reading) return [];
    const sign = signBySlug(placement.slug);
    return [{
      body: placement.body,
      role: COMMUNICATION_ROLES[placement.body],
      slug: placement.slug,
      sign: signName(sign, locale),
      reading: firstSentence(placement.reading),
    }];
  });
  const tightest = read.aspects[0];
  const aspect = tightest
    ? `Mercury ${tightest.type} ${tightest.target} · ${firstSentence(tightest.text)}`
    : null;
  return {
    title: 'How I communicate',
    rows,
    aspect,
    receipt: chartCardReceipt(chart, locale),
  };
}

export interface SignatureCardContent {
  title: string;
  kicker: string;
  signature: ChartSignature | null;
  bigThree: BigThreePlacement[];
  notes: string[];
  receipt: string;
}

/** A positive chart-specific claim backed only by computed positions. */
export function signatureCardContent(
  chart: Chart,
  locale: Locale = 'en',
  moonAmbiguous = false,
): SignatureCardContent {
  if (moonAmbiguous && chart.moonSignCandidates === undefined) chart = { ...chart, moonSignCandidates: [] };
  return {
    title: shareCardText(locale, 'signatureTitle'),
    kicker: shareCardText(locale, 'signatureKicker'),
    signature: authoredSignatureForLocale(chart, locale),
    bigThree: bigThreePlacements(chart, locale),
    notes: shareCardTimeNotes(locale, {
      referenceTime: !chart.input.timeKnown,
      moonAmbiguous: moonAmbiguous || moonIsUncertain(chart),
    }),
    receipt: chartCardReceipt(chart, locale),
  };
}

export interface ApproachCardRow {
  body: 'Rising' | 'Mercury' | 'Moon';
  role: string;
  slug: string;
  sign: string;
  reading: string;
}

export interface ApproachCardContent {
  title: string;
  kicker: string;
  rows: ApproachCardRow[];
  avoid: {
    body: 'Mars';
    role: string;
    slug: string;
    sign: string;
    reading: string;
  } | null;
  notes: string[];
  receipt: string;
}

/** Audience-facing card content; birth input is never consulted or returned. */
export function approachCardContent(
  chart: Chart,
  options: Pick<ShareCardOptions, 'locale' | 'moonAmbiguous'> = {},
): ApproachCardContent {
  const locale = options.locale ?? 'en';
  if (options.moonAmbiguous && chart.moonSignCandidates === undefined) chart = { ...chart, moonSignCandidates: [] };
  const read = approachRead(chart, { moonAmbiguous: options.moonAmbiguous });
  const rows = [read.rising, read.mercury, read.moon].flatMap<ApproachCardRow>((part) => {
    if (!part || part.body === 'Mars') return [];
    const sign = signBySlug(part.sign);
    return [{
      body: part.body,
      role: part.role,
      slug: part.sign,
      sign: signName(sign, locale),
      reading: firstSentence(part.reading),
    }];
  });
  if (!read.moon && read.moonAmbiguous) {
    rows.push({ body: 'Moon', role: 'What builds trust', slug: '', sign: moonLabel(chart, locale), reading: t(locale, 'needsBirthTime') });
  }
  const avoid = read.avoid
    ? {
      body: 'Mars' as const,
      role: read.avoid.role,
      slug: read.avoid.sign,
      sign: signName(signBySlug(read.avoid.sign), locale),
      reading: firstSentence(read.avoid.reading),
    }
    : null;
  const notes: string[] = [];
  if (!read.rising) notes.push(shareCardText(locale, 'approachBirthTimeNote'));
  if (read.moonAmbiguous) notes.push(shareCardText(locale, 'approachMoonTimeNote'));
  return {
    title: shareCardText(locale, 'approachTitle'),
    kicker: shareCardText(locale, 'approachKicker'),
    rows,
    avoid,
    notes,
    receipt: chartCardReceipt(chart, locale),
  };
}

function wrappedLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth || !line) {
      line = candidate;
      continue;
    }
    lines.push(line);
    line = word;
    if (lines.length === maxLines - 1) break;
  }
  if (line && lines.length < maxLines) {
    const consumed = lines.join(' ').split(/\s+/).filter(Boolean).length;
    const remaining = words.slice(consumed).join(' ');
    let finalLine = remaining || line;
    while (ctx.measureText(finalLine).width > maxWidth && finalLine.length > 1) {
      finalLine = finalLine.slice(0, -1).trimEnd();
    }
    if (finalLine !== remaining) finalLine = `${finalLine.replace(/[.,;:!?\s]+$/, '')}…`;
    lines.push(finalLine);
  }
  return lines;
}

function drawWrappedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines: number,
): void {
  wrappedLines(ctx, text, maxWidth, maxLines).forEach((line, index) => {
    ctx.fillText(line, x, y + index * lineHeight);
  });
}

async function drawFullChartCard(
  chart: Chart,
  options: ShareCardOptions = {},
): Promise<Blob> {
  const locale = options.locale ?? 'en';
  const timeNotes = shareCardTimeNotes(locale, {
    referenceTime: options.referenceTime ?? !chart.input.timeKnown,
    moonAmbiguous: options.moonAmbiguous || moonIsUncertain(chart),
  });
  const placements = bigThreePlacements(chart, locale);

  await document.fonts.ready;
  await Promise.all([
    document.fonts.load(`400 46px ${SERIF}`),
    document.fonts.load(`italic 400 34px ${SERIF}`),
    document.fonts.load(`400 20px ${MONO}`),
  ]).catch(() => { /* system fallbacks still draw */ });

  // All twelve discs: the zodiac ring carries every sign.
  const discEntries = await Promise.all(SIGNS.map(async ({ slug }) => [slug, await loadDisc(slug)] as const));
  const discs = new Map(discEntries);

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas unavailable');

  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);

  const { drawLuminousWheel } = await import('./share-card-luminous');
  await drawLuminousWheel(ctx, chart, discs, { cx: W / 2, cy: 568, r: 404 }, { width: W, height: H });

  // Hairline frame, same register as the site's card bezels.
  if (typeof ctx.roundRect === 'function') {
    ctx.strokeStyle = HAIR;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(28.5, 28.5, W - 57, H - 57, 26);
    ctx.stroke();
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Kicker — sentence-case serif italic, the house register.
  ctx.fillStyle = INK_2;
  ctx.font = `italic 400 34px ${SERIF}`;
  ctx.fillText(shareCardText(locale, 'fullChartTitle'), W / 2, 72);

  // The big three as three tiles: disc, label, sign, degree.
  const tileW = 300;
  const tileH = 124;
  const tileGap = 24;
  const rowW = placements.length * tileW + (placements.length - 1) * tileGap;
  const tileY = 1042;
  for (const [index, placement] of placements.entries()) {
    const x = (W - rowW) / 2 + index * (tileW + tileGap);
    if (typeof ctx.roundRect === 'function') {
      ctx.fillStyle = 'rgba(15, 18, 26, 0.86)';
      ctx.strokeStyle = 'rgba(198, 204, 218, 0.16)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(x + 0.5, tileY + 0.5, tileW - 1, tileH - 1, 22);
      ctx.fill();
      ctx.stroke();
    }
    const disc = discs.get(placement.slug);
    if (disc) ctx.drawImage(disc, x + 20, tileY + (tileH - 64) / 2, 64, 64);
    ctx.textAlign = 'left';
    const textX = x + 102;
    const label = shareCardText(locale, placement.kind).toUpperCase();
    const detail = placement.uncertain
      ? `${label} · ${t(locale, 'needsBirthTime')}`
      : `${label} · ${cardDegreeText(placement.kind, placement.degree)}`;
    ctx.fillStyle = INK_2;
    ctx.font = `400 17px ${MONO}`;
    ctx.fillText(detail, textX, tileY + 40, tileW - 118);
    ctx.fillStyle = INK_0;
    const px = fitText(ctx, placement.sign, tileW - 120, 46, 26, 400, SERIF);
    ctx.font = `400 ${px}px ${SERIF}`;
    ctx.fillText(placement.sign, textX, tileY + 80);
  }
  ctx.textAlign = 'center';

  ctx.fillStyle = INK_2;
  ctx.font = `400 19px ${MONO}`;
  timeNotes.forEach((note, index) => ctx.fillText(note, W / 2, 1200 + index * 28));

  // Receipt + footer.
  ctx.fillStyle = INK_2;
  ctx.font = `400 19px ${MONO}`;
  ctx.textAlign = 'left';
  ctx.fillText(chartCardReceipt(chart, locale), 66, PORTRAIT_SHARE_CARD_BRAND_LAYOUT.centerY);
  ctx.textAlign = 'center';

  await drawPortraitShareBrand(ctx, undefined, cardRingFront(chart));

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('png encode failed');
  return blob;
}

async function drawBigThreeCard(
  chart: BigThreeCardChart,
  options: ShareCardOptions = {},
): Promise<Blob> {
  if (options.moonAmbiguous && chart.moonSignCandidates === undefined) chart = { ...chart, moonSignCandidates: [] };
  const locale = options.locale ?? 'en';
  const placements = bigThreePlacements(chart, locale);
  const timeNotes = shareCardTimeNotes(locale, { ...options, moonAmbiguous: options.moonAmbiguous || moonIsUncertain(chart) });

  await document.fonts.ready;
  await Promise.all([
    document.fonts.load(`500 58px ${SERIF}`),
    document.fonts.load(`400 30px ${MONO}`),
  ]).catch(() => {});
  const discs = await Promise.all(placements.map((placement) => loadDisc(placement.slug)));

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = 1920;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas unavailable');

  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, 1920);
  if (typeof ctx.roundRect === 'function') {
    ctx.strokeStyle = HAIR;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(28.5, 28.5, W - 57, 1920 - 57, 26);
    ctx.stroke();
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = INK_2;
  ctx.font = `italic 400 34px ${SERIF}`;
  ctx.fillText(shareCardText(locale, 'bigThreeTitle'), W / 2, 230);

  const gap = placements.length === 3 ? 380 : 430;
  const firstY = placements.length === 3 ? 430 : 525;
  placements.forEach((placement, index) => {
    const y = firstY + index * gap;
    const icon = discs[index];
    if (icon) ctx.drawImage(icon, 98, y, 178, 178);

    const label = shareCardText(locale, placement.kind);
    ctx.textAlign = 'left';
    ctx.fillStyle = INK_2;
    ctx.font = `400 26px ${MONO}`;
    ctx.fillText(placement.uncertain ? label : `${label} · ${cardDegreeText(placement.kind, placement.degree)}`, 334, y + 25);
    ctx.fillStyle = INK_0;
    ctx.font = `500 58px ${SERIF}`;
    ctx.fillText(placement.sign, 334, y + 84, W - 400);
    const descriptorKey = `${placement.kind}Descriptor` as 'sunDescriptor' | 'moonDescriptor' | 'risingDescriptor';
    ctx.fillStyle = INK_2;
    ctx.font = `400 28px ${SERIF}`;
    ctx.fillText(placement.uncertain ? t(locale, 'needsBirthTime') : shareCardText(locale, descriptorKey), 334, y + 137, W - 400);
  });

  ctx.textAlign = 'center';
  ctx.fillStyle = INK_2;
  ctx.font = `400 20px ${MONO}`;
  timeNotes.forEach((note, index) => ctx.fillText(note, W / 2, 1630 + index * 34));
  ctx.font = `400 24px ${MONO}`;
  ctx.fillText(shareCardFormat(locale, 'engineReceipt', { version: chart.engineVersion }), W / 2, 1770);
  await drawPortraitShareBrand(ctx, 1850, cardRingFront(chart));

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('png encode failed');
  return blob;
}

async function drawCommunicationCard(
  chart: Chart,
  options: ShareCardOptions = {},
): Promise<Blob> {
  const locale = options.locale ?? 'en';
  const content = communicationCardContent(chart, locale);

  await document.fonts.ready;
  await Promise.all([
    document.fonts.load(`500 68px ${SERIF}`),
    document.fonts.load(`500 48px ${SERIF}`),
    document.fonts.load(`400 28px ${SERIF}`),
    document.fonts.load(`400 24px ${MONO}`),
  ]).catch(() => {});
  const discs = await Promise.all(content.rows.map((row) => loadDisc(row.slug)));

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas unavailable');

  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);
  if (typeof ctx.roundRect === 'function') {
    ctx.strokeStyle = HAIR;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(28.5, 28.5, W - 57, H - 57, 26);
    ctx.stroke();
  }

  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = INK_2;
  ctx.font = `400 24px ${MONO}`;
  ctx.fillText('MERCURY · MOON · MARS', 72, 92);
  ctx.fillStyle = INK_0;
  ctx.font = `500 68px ${SERIF}`;
  ctx.fillText(content.title, 72, 156);

  const rowTop = 255;
  const rowGap = 292;
  content.rows.forEach((row, index) => {
    const top = rowTop + index * rowGap;
    const icon = discs[index];
    if (icon) ctx.drawImage(icon, 72, top, 126, 126);

    ctx.fillStyle = INK_2;
    ctx.font = `400 23px ${MONO}`;
    ctx.fillText(`${row.body.toUpperCase()} · ${row.role.toUpperCase()}`, 236, top + 16);
    ctx.fillStyle = INK_0;
    ctx.font = `500 48px ${SERIF}`;
    ctx.fillText(row.sign, 236, top + 69, W - 310);
    ctx.fillStyle = INK_2;
    ctx.font = `400 28px ${SERIF}`;
    drawWrappedText(ctx, row.reading, 236, top + 126, W - 308, 35, 3);

    if (index < content.rows.length - 1) {
      ctx.strokeStyle = HAIR;
      ctx.beginPath();
      ctx.moveTo(72, top + 250.5);
      ctx.lineTo(W - 72, top + 250.5);
      ctx.stroke();
    }
  });

  if (content.aspect) {
    ctx.fillStyle = INK_2;
    ctx.font = `400 23px ${MONO}`;
    ctx.fillText('A STRONG MERCURY CONNECTION', 72, 1138);
    ctx.font = `400 27px ${SERIF}`;
    drawWrappedText(ctx, content.aspect, 72, 1183, W - 144, 33, 2);
  }

  ctx.fillStyle = INK_2;
  ctx.font = `400 24px ${MONO}`;
  ctx.textAlign = 'left';
  ctx.fillText(content.receipt, 72, 1260);

  await drawPortraitShareBrand(ctx, undefined, cardRingFront(chart));

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('png encode failed');
  return blob;
}

async function drawSignatureCard(
  chart: Chart,
  options: ShareCardOptions = {},
): Promise<Blob> {
  const locale = options.locale ?? 'en';
  const content = signatureCardContent(chart, locale, Boolean(options.moonAmbiguous));
  if (!content.signature) {
    return drawBigThreeCard(chart, { ...options, variant: 'big-three' });
  }

  await document.fonts.ready;
  await Promise.all([
    document.fonts.load(`500 68px ${SERIF}`),
    document.fonts.load(`500 56px ${SERIF}`),
    document.fonts.load(`400 30px ${SERIF}`),
    document.fonts.load(`400 24px ${MONO}`),
  ]).catch(() => {});
  const [signatureDiscs, bigThreeDiscs] = await Promise.all([
    Promise.all(content.signature.signSlugs.slice(0, 3).map(loadDisc)),
    Promise.all(content.bigThree.map((placement) => loadDisc(placement.slug))),
  ]);

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas unavailable');

  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);
  if (typeof ctx.roundRect === 'function') {
    ctx.strokeStyle = HAIR;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(28.5, 28.5, W - 57, H - 57, 26);
    ctx.stroke();
  }

  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = INK_2;
  ctx.font = `400 24px ${MONO}`;
  ctx.font = `italic 400 30px ${SERIF}`;
  ctx.fillText(content.kicker, 72, 92);
  ctx.fillStyle = INK_0;
  ctx.font = `500 68px ${SERIF}`;
  ctx.fillText(content.title, 72, 158);

  if (typeof ctx.roundRect === 'function') {
    ctx.fillStyle = 'rgba(198, 204, 218, 0.035)';
    ctx.strokeStyle = HAIR;
    ctx.beginPath();
    ctx.roundRect(72.5, 220.5, W - 145, 570, 22);
    ctx.fill();
    ctx.stroke();
  }

  const shownDiscs = signatureDiscs.filter((disc): disc is ImageBitmap => disc != null);
  const signatureDiscSize = 154;
  const signatureGap = 24;
  const discRowWidth = shownDiscs.length * signatureDiscSize
    + Math.max(0, shownDiscs.length - 1) * signatureGap;
  let signatureX = (W - discRowWidth) / 2;
  for (const disc of shownDiscs) {
    ctx.drawImage(disc, signatureX, 260, signatureDiscSize, signatureDiscSize);
    signatureX += signatureDiscSize + signatureGap;
  }

  ctx.textAlign = 'center';
  ctx.fillStyle = INK_2;
  ctx.font = `italic 400 28px ${SERIF}`;
  ctx.fillText(content.signature.eyebrow, W / 2, 465);
  const titlePx = fitText(ctx, content.signature.title, W - 220, 56, 38, 500, SERIF);
  ctx.fillStyle = INK_0;
  ctx.font = `500 ${titlePx}px ${SERIF}`;
  ctx.fillText(content.signature.title, W / 2, 528);
  ctx.textAlign = 'left';
  ctx.fillStyle = INK_2;
  ctx.font = `400 30px ${SERIF}`;
  drawWrappedText(ctx, content.signature.summary, 140, 602, W - 280, 39, 4);
  if (content.signature.detail) {
    ctx.textAlign = 'center';
    ctx.fillStyle = INK_2;
    const detailPx = fitText(ctx, content.signature.detail.toUpperCase(), W - 240, 22, 16, 400, MONO);
    ctx.font = `400 ${detailPx}px ${MONO}`;
    ctx.fillText(content.signature.detail.toUpperCase(), W / 2, 748);
  }

  ctx.textAlign = 'left';
  ctx.fillStyle = INK_2;
  ctx.font = `400 22px ${MONO}`;
  ctx.font = `italic 400 28px ${SERIF}`;
  ctx.fillText('Chart fingerprint', 72, 856);
  const bigThreeCount = content.bigThree.length;
  const columnWidth = (W - 144) / Math.max(1, bigThreeCount);
  content.bigThree.forEach((placement, index) => {
    const center = 72 + columnWidth * index + columnWidth / 2;
    const disc = bigThreeDiscs[index];
    if (disc) ctx.drawImage(disc, center - 46, 900, 92, 92);
    ctx.textAlign = 'center';
    ctx.fillStyle = INK_0;
    ctx.font = `500 34px ${SERIF}`;
    ctx.fillText(placement.sign, center, 1024, columnWidth - 24);
    ctx.fillStyle = INK_2;
    ctx.font = `400 20px ${MONO}`;
    ctx.fillText(shareCardText(locale, placement.kind).toUpperCase(), center, 1067);
  });

  ctx.textAlign = 'left';
  ctx.fillStyle = INK_2;
  ctx.font = `400 20px ${MONO}`;
  content.notes.forEach((note, index) => ctx.fillText(note, 72, 1132 + index * 34));

  ctx.textAlign = 'left';
  ctx.fillStyle = INK_2;
  ctx.font = `400 24px ${MONO}`;
  ctx.fillText(content.receipt, 72, 1260);
  await drawPortraitShareBrand(ctx, undefined, cardRingFront(chart));

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('png encode failed');
  return blob;
}

async function drawApproachCard(
  chart: Chart,
  options: ShareCardOptions = {},
): Promise<Blob> {
  const content = approachCardContent(chart, options);

  await document.fonts.ready;
  await Promise.all([
    document.fonts.load(`500 68px ${SERIF}`),
    document.fonts.load(`500 44px ${SERIF}`),
    document.fonts.load(`400 28px ${SERIF}`),
    document.fonts.load(`400 23px ${MONO}`),
  ]).catch(() => {});
  const [rowDiscs, avoidDisc] = await Promise.all([
    Promise.all(content.rows.map((row) => loadDisc(row.slug))),
    content.avoid ? loadDisc(content.avoid.slug) : Promise.resolve(null),
  ]);

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas unavailable');

  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);
  if (typeof ctx.roundRect === 'function') {
    ctx.strokeStyle = HAIR;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(28.5, 28.5, W - 57, H - 57, 26);
    ctx.stroke();
  }

  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = INK_2;
  ctx.font = `400 23px ${MONO}`;
  ctx.fillText(content.kicker, 72, 92);
  ctx.fillStyle = INK_0;
  ctx.font = `500 68px ${SERIF}`;
  ctx.fillText(content.title, 72, 158);

  const rowTop = 242;
  const rowGap = 248;
  content.rows.forEach((row, index) => {
    const top = rowTop + index * rowGap;
    const icon = rowDiscs[index];
    if (icon) ctx.drawImage(icon, 72, top, 112, 112);
    ctx.fillStyle = INK_2;
    ctx.font = `400 22px ${MONO}`;
    ctx.fillText(`${row.body.toUpperCase()} · ${row.role.toUpperCase()}`, 220, top + 13);
    ctx.fillStyle = INK_0;
    ctx.font = `500 44px ${SERIF}`;
    ctx.fillText(row.sign, 220, top + 64, W - 300);
    ctx.fillStyle = INK_2;
    ctx.font = `400 28px ${SERIF}`;
    drawWrappedText(ctx, row.reading, 220, top + 116, W - 292, 35, 2);
    ctx.strokeStyle = HAIR;
    ctx.beginPath();
    ctx.moveTo(72, top + 214.5);
    ctx.lineTo(W - 72, top + 214.5);
    ctx.stroke();
  });

  let cursor = rowTop + content.rows.length * rowGap;
  if (content.avoid) {
    const avoid = content.avoid;
    if (typeof ctx.roundRect === 'function') {
      ctx.fillStyle = 'rgba(198, 204, 218, 0.035)';
      ctx.strokeStyle = HAIR;
      ctx.beginPath();
      ctx.roundRect(72.5, cursor - 8.5, W - 145, 158, 18);
      ctx.fill();
      ctx.stroke();
    }
    if (avoidDisc) ctx.drawImage(avoidDisc, 92, cursor + 17, 92, 92);
    ctx.fillStyle = INK_2;
    ctx.font = `400 21px ${MONO}`;
    ctx.fillText(`${avoid.body.toUpperCase()} · ${avoid.role.toUpperCase()} · ${avoid.sign.toUpperCase()}`, 218, cursor + 18);
    ctx.font = `400 27px ${SERIF}`;
    drawWrappedText(ctx, avoid.reading, 218, cursor + 65, W - 306, 33, 2);
    cursor += 174;
  }

  ctx.fillStyle = INK_2;
  ctx.font = `400 20px ${MONO}`;
  content.notes.forEach((note, index) => {
    ctx.fillText(note, 72, cursor + index * 29);
  });

  ctx.fillStyle = INK_2;
  ctx.font = `400 24px ${MONO}`;
  ctx.fillText(content.receipt, 72, 1260);
  await drawPortraitShareBrand(ctx, undefined, cardRingFront(chart));

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('png encode failed');
  return blob;
}

const SHEET_W = 1800;
const SHEET_H = 2400;
export const CHART_SHEET_LAYOUT = Object.freeze({
  wheelX: 340,
  wheelY: 156,
  wheelSize: 1120,
  sectionTitleY: 1305,
  tableTop: 1375,
  tableRowHeight: 52,
  aspectGridX: 1020,
  aspectGridY: 1590,
  aspectCellSize: 66,
  footerY: 2310,
  brandIconSize: 88,
  brandGap: 0,
  brandFontSize: 44,
  brandWordmarkY: 104,
  /** Clear of the brand lockup at the top right. */
  titleMaxWidth: 980,
  /** The aspect grid's column heads: each glyph upright, its short name under it. */
  aspectHeadGlyphY: 1532,
  aspectHeadNameY: 1566,
});
const SHEET_BODIES = [
  'Sun', 'Moon', 'Mercury', 'Venus', 'Mars',
  'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto',
] as const satisfies readonly BodyName[];
const BODY_GLYPH: Record<BodyName, string> = {
  Sun: '☉', Moon: '☽', Mercury: '☿', Venus: '♀', Mars: '♂',
  Jupiter: '♃', Saturn: '♄', Uranus: '♅', Neptune: '♆', Pluto: '♇',
  'North Node': '☊', 'South Node': '☋',
};
const BODY_SHORT: Record<BodyName, string> = {
  Sun: 'Sun', Moon: 'Moon', Mercury: 'Merc', Venus: 'Venus', Mars: 'Mars',
  Jupiter: 'Jup', Saturn: 'Sat', Uranus: 'Ura', Neptune: 'Nep', Pluto: 'Plu',
  'North Node': 'T.Node', 'South Node': 'S.Node',
};
const ASPECT_GLYPH: Record<AspectType, string> = {
  conjunction: '☌', sextile: '⚹', square: '□', trine: '△', opposition: '☍',
};

export interface ChartPreviewPlacement {
  longitude: number;
  signIndex: number;
  signSlug: string;
  signGlyph: string;
  degree: number;
  minute: number;
}

/** Round to the displayed arcminute, carrying cleanly into the next sign. */
export function chartPreviewPlacement(longitude: number): ChartPreviewPlacement {
  const normalized = ((longitude % 360) + 360) % 360;
  const totalMinutes = Math.round(normalized * 60) % (360 * 60);
  const signIndex = Math.floor(totalMinutes / (30 * 60));
  const withinSign = totalMinutes % (30 * 60);
  return {
    longitude: totalMinutes / 60,
    signIndex,
    signSlug: SIGNS[signIndex].slug,
    signGlyph: SIGNS[signIndex].glyph,
    degree: Math.floor(withinSign / 60),
    minute: withinSign % 60,
  };
}

export function chartSheetSettings(
  chart: Pick<Chart, 'houses'> & { input?: Pick<Chart['input'], 'timeKnown'>; bodies?: Chart['bodies'] },
  drawn: { housesLeftOut?: boolean; noonUtc?: boolean } = {},
): string {
  const houses = drawn.housesLeftOut ? 'Placidus houses left out'
    : chart.houses
      ? `${chart.houses.system === 'whole' ? 'Whole sign' : 'Placidus'} houses`
      : 'No houses';
  const reference = chart.input?.timeKnown === false
    ? drawn.noonUtc ? 'Reference positions at 12:00 UTC · ' : 'Reference positions · '
    : '';
  // A chart drawn without a lunar node (a People record) names no node.
  const node = !chart.bodies || chart.bodies.some((body) => body.body === 'North Node') ? ' · True Node' : '';
  return `${reference}Apparent geocentric · Tropical of date · ${houses}${node}`;
}

export const CHART_SHEET_ASPECT_SCOPE = 'Major aspects · Sun to Pluto · Nodes & angles excluded';
/** The scope of an image of a chart without a birth time, which leaves the Moon's aspects out. */
export const CHART_SHEET_ASPECT_SCOPE_NO_MOON = 'Major aspects · Sun to Pluto · Moon, nodes & angles excluded';
export const CHART_SHEET_ASPECT_LEGEND = 'Orb · A applying · S separating';
/** The legend when the grid leaves applying and separating off. */
export const CHART_SHEET_ASPECT_LEGEND_ORB_ONLY = 'Orb';
/** The legend of a grid that holds only the aspects that hold all day (People). */
export const CHART_SHEET_ASPECT_LEGEND_ALL_DAY = 'Orb · only aspects that hold all day';
/** Said under "Birth details hidden" when the sheet's angles are given to the whole degree. */
export const CHART_SHEET_HIDDEN_ANGLES_NOTE = 'Angles to the whole degree';
/** The longest name or title a sheet draws. */
export const CHART_SHEET_TITLE_MAX = 60;

/** The legend's two lines: what the numbers are, then all five aspects together. */
export function chartSheetOrbLimits(): string[] {
  const limits = new Map(ASPECTS.map((aspect) => [aspect.type, aspect]));
  const pair = (type: AspectType) => {
    const aspect = limits.get(type)!;
    return `${ASPECT_GLYPH[type]} ${aspect.orbLuminary}/${aspect.orb}`;
  };
  return [
    'Max orb (lum./other)',
    (['conjunction', 'sextile', 'square', 'trine', 'opposition'] as const).map(pair).join(' · '),
  ];
}

/**
 * The name or title a sheet draws, or null: trimmed, on one line, without
 * control characters, cut at CHART_SHEET_TITLE_MAX characters.
 */
export function chartSheetTitle(raw: string | undefined): string | null {
  const clean = Array.from((raw ?? '').replace(/[\p{Cc}\p{Zl}\p{Zp}\u202A-\u202E\u2066-\u2069]/gu, ' ').replace(/\s+/g, ' ').trim());
  if (!clean.length) return null;
  return clean.length > CHART_SHEET_TITLE_MAX
    ? `${clean.slice(0, CHART_SHEET_TITLE_MAX - 1).join('').trimEnd()}…`
    : clean.join('');
}

function uniquePlace(details: ChartSheetBirthDetails): string {
  return [details.city, details.admin1, details.country]
    .map((part) => part?.trim())
    .filter((part, index, parts): part is string => Boolean(part) && parts.indexOf(part) === index)
    .join(', ');
}

function coordinate(value: number | undefined, positive: string, negative: string): string | null {
  if (value == null || !Number.isFinite(value)) return null;
  return `${Math.abs(value).toFixed(4)}°${value < 0 ? negative : positive}`;
}

function utcReceipt(utc: Date): string {
  const iso = utc.toISOString();
  return `${iso.slice(0, 10)} ${iso.slice(11, utc.getUTCSeconds() ? 19 : 16)} UTC`;
}

function chartFlagReceipt(chart: Pick<Chart, 'flags'>): string | null {
  const notes = [
    chart.flags.includes('dst-gap') ? 'DST gap adjusted forward' : null,
    chart.flags.includes('dst-fold') ? 'DST fold · earlier occurrence used' : null,
    chart.flags.includes('lmt') ? 'Historical local mean time' : null,
    chart.flags.includes('polar-fallback') ? 'Polar fallback · whole sign houses used' : null,
  ].filter(Boolean);
  return notes.length ? notes.join(' · ') : null;
}

/** Privacy-auditable provenance lines for the top-left technical register. */
export function chartSheetProvenanceLines(
  chart: Pick<Chart, 'input' | 'flags'>,
  details: ChartSheetBirthDetails | undefined,
  hideBirthDetails = true,
): string[] {
  if (hideBirthDetails || !details) return ['Birth details hidden'];
  const latitude = coordinate(chart.input.latitude, 'N', 'S');
  const longitude = coordinate(chart.input.longitude, 'E', 'W');
  const coordinates = [latitude, longitude].filter(Boolean).join(' · ');
  const timeLine = details.timeKnown
    ? `${details.date} · ${details.time} local`
    : `${details.date} · Birth time unknown · Reference positions`;
  const utcLabel = details.timeKnown ? 'Resolved UTC' : 'Reference UTC';
  return [
    timeLine,
    uniquePlace(details),
    [coordinates, details.timezone].filter(Boolean).join(' · '),
    `${utcLabel} · ${utcReceipt(chart.input.utc)}`,
    chartFlagReceipt(chart),
  ].filter((line): line is string => Boolean(line));
}

export function chartSheetAspectOrb(orb: number, applying: boolean | null): string {
  const totalMinutes = Math.round(Math.max(0, orb) * 60);
  const motion = applying === null ? '' : applying ? 'A' : 'S';
  return `${Math.floor(totalMinutes / 60)}°${String(totalMinutes % 60).padStart(2, '0')}′${motion}`;
}

function sheetPositionText(longitude: number, locale: Locale): string {
  const value = chartPreviewPlacement(longitude);
  return `${signName(SIGNS[value.signIndex], locale)} ${String(value.degree).padStart(2, '0')}°${String(value.minute).padStart(2, '0')}′`;
}

/** An angle as an image with hidden birth details gives it: its sign and whole degree. */
function sheetAngleText(longitude: number, locale: Locale): string {
  return `${signName(signForLongitude(longitude), locale)} ${String(Math.floor(degreeInSign(longitude))).padStart(2, '0')}°`;
}

type SheetLabel = BodyName | 'ASC' | 'MC' | 'DSC' | 'IC';

export interface ChartSheetContent {
  /** The name or title the person gave, drawn as the sheet's heading. */
  title: string | null;
  provenance: string[];
  /** The positions table: each row's position text, house and motion as drawn. */
  rows: { body: SheetLabel; text: string; house: string | null; retrograde: boolean }[];
  aspectScope: string;
  /** What the grid's numbers are: the orb, and applying or separating where drawn. */
  legend: string;
  /** The aspect grid's filled cells. */
  cells: { row: BodyName; column: BodyName; glyph: string; orb: string }[];
  moonNote: string | null;
  settings: string;
  engine: string;
}

/**
 * Everything a chart sheet draws besides its wheel, which draws the same
 * chart's bodies, angles, cusps and aspects. `chart` is the chart the sheet
 * shows: the chart itself with birth details shown, imageChart's with them
 * hidden, when an angle is given only to its whole degree.
 */
export function chartSheetContent(
  chart: Chart,
  options: ShareCardOptions & { housesLeftOut?: boolean } = {},
): ChartSheetContent {
  const locale = options.locale ?? 'en';
  const hidden = options.hideBirthDetails !== false;
  // Without a birth time and with details hidden, the Moon's aspects are never drawn.
  const withoutMoon = (hidden && !chart.input.timeKnown) || options.moonAspects === false;
  const openDirection = new Set(options.openDirections ?? []);
  const noonUtc = !chart.input.timeKnown && chart.input.utc.toISOString().endsWith('T12:00:00.000Z');
  // A planet whose sign the day leaves open prints both signs, as the Moon does.
  const openSign = new Map((options.openSigns ?? []).filter((open) => open.body !== 'Moon').map((open) => [open.body, open]));
  const rows: ChartSheetContent['rows'] = chart.bodies.map((body) => ({
    body: body.body,
    text: body.body === 'Moon' && moonIsUncertain(chart) ? moonLabel(chart, locale)
      : openSign.has(body.body) ? `${signBySlug(openSign.get(body.body)!.from).name} / ${signBySlug(openSign.get(body.body)!.to).name}`
        : sheetPositionText(body.lon, locale),
    house: chart.houses ? `H${houseOf(body.lon, chart.houses.cusps)}` : null,
    retrograde: body.retrograde && !openDirection.has(body.body),
  }));
  if (chart.angles) {
    for (const [body, lon] of [
      ['ASC', chart.angles.asc], ['DSC', chart.angles.dsc], ['MC', chart.angles.mc], ['IC', chart.angles.ic],
    ] as const) {
      rows.push({
        body,
        text: hidden ? sheetAngleText(lon, locale) : sheetPositionText(lon, locale),
        house: chart.houses ? `H${houseOf(lon, chart.houses.cusps)}` : null,
        retrograde: false,
      });
    }
  }
  const byPair = new Map(chart.aspects.map((aspect) => [[aspect.a, aspect.b].sort().join('|'), aspect] as const));
  const cells: ChartSheetContent['cells'] = [];
  SHEET_BODIES.forEach((row, rowIndex) => SHEET_BODIES.forEach((column, columnIndex) => {
    if (columnIndex >= rowIndex) return;
    const aspect = withoutMoon && (row === 'Moon' || column === 'Moon') ? undefined : byPair.get([row, column].sort().join('|'));
    if (aspect) cells.push({ row, column, glyph: ASPECT_GLYPH[aspect.type], orb: chartSheetAspectOrb(aspect.orb, options.aspectMotion === false ? null : aspect.applying) });
  }));
  const provenance = chartSheetProvenanceLines(chart, options.birthDetails, hidden);
  return {
    title: chartSheetTitle(options.title),
    // With birth details hidden the angles are the chart's own only to the
    // whole degree (timedImageChart), so the sheet says so beside the rows.
    provenance: hidden && chart.angles ? [...provenance, CHART_SHEET_HIDDEN_ANGLES_NOTE] : provenance,
    rows,
    aspectScope: withoutMoon ? CHART_SHEET_ASPECT_SCOPE_NO_MOON : CHART_SHEET_ASPECT_SCOPE,
    legend: options.aspectMotion === false
      ? options.aspectsHeldAllDay ? CHART_SHEET_ASPECT_LEGEND_ALL_DAY : CHART_SHEET_ASPECT_LEGEND_ORB_ONLY
      : CHART_SHEET_ASPECT_LEGEND,
    cells,
    moonNote: chartSheetOpenNote(chart, locale, options),
    settings: chartSheetSettings(chart, { housesLeftOut: options.housesLeftOut, noonUtc }),
    engine: `Engine ${chart.engineVersion}`,
  };
}

/**
 * The line under the grid that names every sign the sheet cannot settle: the
 * Moon's, and any body the options say changed sign that day.
 */
function chartSheetOpenNote(
  chart: Chart,
  locale: Locale,
  options: Pick<ShareCardOptions, 'moonAmbiguous' | 'openSigns' | 'openDirections'>,
): string | null {
  const moonOpen = options.moonAmbiguous || moonIsUncertain(chart);
  const others = (options.openSigns ?? []).filter((open) => open.body !== 'Moon');
  const directions = options.openDirections ?? [];
  if (!moonOpen && others.length === 0 && directions.length === 0) return null;
  const parts = moonOpen ? [`${shareCardText(locale, 'moon')}: ${moonLabel(chart, locale)}`] : [];
  for (const open of others) {
    parts.push(`${open.body}: ${signBySlug(open.from).name} / ${signBySlug(open.to).name}`);
  }
  for (const body of directions) parts.push(`${body}: direction open`);
  return `${parts.join(' · ')} · ${t(locale, 'needsBirthTime')}`;
}

function drawSheetLabel(
  ctx: CanvasRenderingContext2D,
  body: BodyName | 'ASC' | 'MC' | 'DSC' | 'IC',
  x: number,
  y: number,
  compact = false,
): void {
  const glyph = body === 'ASC' ? 'A'
    : body === 'MC' ? 'M'
      : body === 'DSC' ? 'D'
        : body === 'IC' ? 'I'
          : BODY_GLYPH[body];
  const short = ['ASC', 'MC', 'DSC', 'IC'].includes(body) ? body : BODY_SHORT[body as BodyName];
  ctx.fillStyle = INK_0;
  ctx.font = `500 ${compact ? 29 : 32}px ${SERIF}`;
  ctx.fillText(glyph, x, y);
  ctx.fillStyle = INK_2;
  ctx.font = `400 ${compact ? 20 : 23}px ${MONO}`;
  ctx.fillText(short, x + (compact ? 38 : 44), y);
}

async function drawChartSheet(
  chart: Chart,
  options: ShareCardOptions & { housesLeftOut?: boolean } = {},
): Promise<Blob> {
  const content = chartSheetContent(chart, options);
  await document.fonts.ready;
  await Promise.all([
    document.fonts.load(`500 40px ${SERIF}`),
    document.fonts.load(`italic 400 32px ${SERIF}`),
    document.fonts.load(`400 27px ${MONO}`),
  ]).catch(() => {});
  const wheel = await wheelSvgString(chart, true).then(loadSvg);
  const canvas = document.createElement('canvas');
  canvas.width = SHEET_W;
  canvas.height = SHEET_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas unavailable');

  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, SHEET_W, SHEET_H);
  ctx.strokeStyle = HAIR;
  ctx.lineWidth = 2;
  if (typeof ctx.roundRect === 'function') {
    ctx.beginPath();
    ctx.roundRect(38, 38, SHEET_W - 76, SHEET_H - 76, 30);
    ctx.stroke();
  }
  await withShareBrandIcon((brandIcon) => {
    drawShareBrandLockup(ctx, brandIcon, {
      wordmarkX: SHEET_W - 92,
      centerY: CHART_SHEET_LAYOUT.brandWordmarkY,
      iconSize: CHART_SHEET_LAYOUT.brandIconSize,
      fontSize: CHART_SHEET_LAYOUT.brandFontSize,
      gap: CHART_SHEET_LAYOUT.brandGap,
      serif: SERIF,
      front: cardRingFront(chart),
    });
  });

  ctx.textAlign = 'left';
  let provenanceY = 158;
  if (content.title) {
    // The name leads, set as the heading; "Birth chart" steps down beneath it.
    ctx.fillStyle = INK_0;
    fitText(ctx, content.title, CHART_SHEET_LAYOUT.titleMaxWidth, 44, 28, 500, SERIF);
    ctx.fillText(content.title, 92, 104, CHART_SHEET_LAYOUT.titleMaxWidth);
    ctx.fillStyle = INK_2;
    ctx.font = `italic 400 28px ${SERIF}`;
    ctx.fillText('Birth chart', 92, 146);
    provenanceY = 194;
  } else {
    ctx.fillStyle = INK_0;
    ctx.font = `500 40px ${SERIF}`;
    ctx.fillText('Birth chart', 92, 104);
  }
  ctx.fillStyle = INK_2;
  ctx.font = `400 23px ${MONO}`;
  content.provenance.forEach((receiptLine) => {
    const lines = wrappedLines(ctx, receiptLine, 500, 2);
    lines.forEach((line) => {
      ctx.fillText(line, 92, provenanceY);
      provenanceY += 30;
    });
  });

  ctx.drawImage(
    wheel,
    CHART_SHEET_LAYOUT.wheelX,
    CHART_SHEET_LAYOUT.wheelY,
    CHART_SHEET_LAYOUT.wheelSize,
    CHART_SHEET_LAYOUT.wheelSize,
  );

  const tableX = 92;
  const tableTop = CHART_SHEET_LAYOUT.tableTop;
  const rowHeight = CHART_SHEET_LAYOUT.tableRowHeight;
  ctx.textAlign = 'left';
  ctx.fillStyle = INK_2;
  ctx.font = `italic 400 32px ${SERIF}`;
  ctx.fillText('Positions', tableX, CHART_SHEET_LAYOUT.sectionTitleY);
  content.rows.forEach((row, index) => {
    const y = tableTop + index * rowHeight;
    drawSheetLabel(ctx, row.body, tableX, y);
    ctx.fillStyle = INK_0;
    ctx.font = `400 27px ${MONO}`;
    ctx.fillText(row.text, tableX + 168, y, 580);
    if (row.house) {
      ctx.fillStyle = INK_2;
      ctx.font = `400 24px ${MONO}`;
      ctx.fillText(row.house, tableX + 650, y);
    }
    if (row.retrograde) {
      ctx.fillStyle = 'rgba(224,176,128,0.9)';
      ctx.font = `400 20px ${MONO}`;
      ctx.fillText('Rx', tableX + 740, y);
    }
    ctx.strokeStyle = HAIR;
    ctx.beginPath();
    ctx.moveTo(tableX, y + 25);
    ctx.lineTo(860, y + 25);
    ctx.stroke();
  });

  const gridX = CHART_SHEET_LAYOUT.aspectGridX;
  const gridY = CHART_SHEET_LAYOUT.aspectGridY;
  const cell = CHART_SHEET_LAYOUT.aspectCellSize;
  ctx.textAlign = 'left';
  ctx.fillStyle = INK_2;
  ctx.font = `italic 400 32px ${SERIF}`;
  ctx.fillText('Aspect grid', gridX, CHART_SHEET_LAYOUT.sectionTitleY);
  ctx.font = `400 20px ${MONO}`;
  ctx.fillText(content.aspectScope, gridX, 1350);
  ctx.font = `400 17px ${MONO}`;
  ctx.fillText(content.legend, gridX, 1382);
  chartSheetOrbLimits().forEach((line, index) => {
    ctx.fillText(line, gridX, 1412 + index * 28);
  });
  SHEET_BODIES.forEach((body, index) => {
    // Column heads stay upright: the glyph centred over its column, the short name under it.
    const columnX = gridX + index * cell + cell / 2;
    ctx.textAlign = 'center';
    ctx.fillStyle = INK_0;
    ctx.font = `500 29px ${SERIF}`;
    ctx.fillText(BODY_GLYPH[body], columnX, CHART_SHEET_LAYOUT.aspectHeadGlyphY);
    ctx.fillStyle = INK_2;
    ctx.font = `400 17px ${MONO}`;
    ctx.fillText(BODY_SHORT[body], columnX, CHART_SHEET_LAYOUT.aspectHeadNameY, cell - 6);
    ctx.textAlign = 'left';
    drawSheetLabel(ctx, body, gridX - 132, gridY + index * cell + cell / 2, true);
  });
  for (let row = 0; row < SHEET_BODIES.length; row += 1) {
    for (let column = 0; column < SHEET_BODIES.length; column += 1) {
      ctx.strokeStyle = HAIR;
      ctx.strokeRect(gridX + column * cell, gridY + row * cell, cell, cell);
    }
  }
  for (const { row, column, glyph, orb } of content.cells) {
    const x = gridX + SHEET_BODIES.indexOf(column as typeof SHEET_BODIES[number]) * cell;
    const y = gridY + SHEET_BODIES.indexOf(row as typeof SHEET_BODIES[number]) * cell;
    ctx.textAlign = 'center';
    ctx.fillStyle = INK_0;
    ctx.font = `400 26px ${SERIF}`;
    ctx.fillText(glyph, x + cell / 2, y + 21);
    ctx.fillStyle = INK_2;
    ctx.font = `400 14px ${MONO}`;
    ctx.fillText(orb, x + cell / 2, y + 48);
  }

  if (content.moonNote) {
    ctx.textAlign = 'left';
    ctx.fillStyle = INK_2;
    ctx.font = `400 18px ${MONO}`;
    ctx.fillText(content.moonNote, 92, 2278, 1180);
  }
  ctx.textAlign = 'left';
  ctx.fillStyle = INK_2;
  ctx.font = `400 22px ${MONO}`;
  ctx.fillText(content.settings, 92, CHART_SHEET_LAYOUT.footerY, 1260);
  ctx.textAlign = 'right';
  ctx.fillText(content.engine, SHEET_W - 92, CHART_SHEET_LAYOUT.footerY);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('png encode failed');
  return blob;
}

/** Time and Moon certainty notes for a single-placement share card. */
export function placementCardNotes(
  chart: BigThreeCardChart,
  placement: 'moon' | 'rising',
  locale: Locale,
  options: Pick<ShareCardOptions, 'referenceTime' | 'moonAmbiguous'> & { moonSettled?: boolean } = {},
): string[] {
  const uncertainMoon = placement === 'moon' && moonIsUncertain(chart);
  return [
    ...shareCardTimeNotes(locale, { ...options, moonAmbiguous: options.moonAmbiguous || uncertainMoon }),
    ...(options.moonSettled ? [shareCardText(locale, 'moonSettledNote')] : []),
  ];
}

async function drawPlacementCard(
  chart: BigThreeCardChart,
  placement: 'moon' | 'rising',
  options: ShareCardOptions & { moonSettled?: boolean } = {},
): Promise<Blob> {
  if (options.moonAmbiguous && chart.moonSignCandidates === undefined) chart = { ...chart, moonSignCandidates: [] };
  const locale = options.locale ?? 'en';
  const source = placement === 'moon'
    ? chart.bodies.find((body) => body.body === 'Moon')?.lon
    : chart.angles?.asc;
  if (source == null) throw new Error(`chart missing ${placement}`);
  const sign = signForLongitude(source);
  const uncertainMoon = placement === 'moon' && moonIsUncertain(chart);
  const timeNotes = placementCardNotes(chart, placement, locale, options);
  // A dedicated one-placement composition keeps the existing Big Three card stable.
  await document.fonts.ready;
  const disc = await loadDisc(uncertainMoon ? '' : sign.slug);
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas unavailable');
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);
  if (typeof ctx.roundRect === 'function') {
    ctx.strokeStyle = HAIR;
    ctx.beginPath();
    ctx.roundRect(28.5, 28.5, W - 57, H - 57, 26);
    ctx.stroke();
  }
  if (disc) ctx.drawImage(disc, (W - 300) / 2, 270, 300, 300);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = INK_2;
  ctx.font = `italic 400 34px ${SERIF}`;
  ctx.fillText(shareCardText(locale, placement), W / 2, 150);
  ctx.fillStyle = INK_0;
  ctx.font = `500 76px ${SERIF}`;
  ctx.fillText(uncertainMoon ? moonLabel(chart, locale) : signName(sign, locale), W / 2, 690, W - 140);
  ctx.fillStyle = INK_2;
  ctx.font = `400 30px ${MONO}`;
  // A settled Moon without a birth time has a sign but no degree to give.
  if (!options.moonSettled) ctx.fillText(uncertainMoon ? t(locale, 'needsBirthTime') : cardDegreeText(placement, degreeInSign(source)), W / 2, 770, W - 140);
  ctx.font = `400 28px ${SERIF}`;
  ctx.fillText(shareCardText(locale, placement === 'moon' ? 'moonDescriptor' : 'risingDescriptor'), W / 2, 850);
  ctx.font = `400 20px ${MONO}`;
  timeNotes.forEach((note, index) => ctx.fillText(note, W / 2, 1090 + index * 34));
  ctx.font = `400 24px ${MONO}`;
  ctx.fillText(shareCardFormat(locale, 'engineReceipt', { version: chart.engineVersion }), W / 2, 1238);
  await drawPortraitShareBrand(ctx, undefined, cardRingFront(chart));
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('png encode failed');
  return blob;
}

/** Draws the chart it is given; prepareChartCard gives it the chart an image may show. */
async function drawCard(
  chart: Chart,
  options: ShareCardOptions = {},
): Promise<Blob> {
  if (options.moonAmbiguous && chart.moonSignCandidates === undefined) chart = { ...chart, moonSignCandidates: [] };
  if (options.variant === 'big-three') return drawBigThreeCard(chart, options);
  if (options.variant === 'communication') return drawCommunicationCard(chart, options);
  if (options.variant === 'signature') return drawSignatureCard(chart, options);
  if (options.variant === 'approach') return drawApproachCard(chart, options);
  return drawFullChartCard(chart, options);
}

export async function saveChartCard(
  chart: Chart,
  options: ShareCardOptions = {},
): Promise<CardOutcome> {
  return savePreparedChartCard(await prepareChartCard(chart, options));
}


/**
 * What a solar return image shows of the return: no more of the birth than a
 * chart's link. The Sun returns to its natal longitude, so the return instant
 * to the second gave the birth instant to about a second, and before standard
 * time the birthplace's longitude in strips; the image prints it to the whole
 * minute. A return cast at the birthplace is drawn as a natal image is: its
 * angles at the middle of their whole degree (the Ascendant line gives the
 * whole degree), with whole-sign houses, which follow from the ascendant's
 * sign; Placidus houses, and the house they put the Sun in, are left out, and
 * a note says so. A return without a birth time is computed from 12:00 UTC on
 * the birth date (solar-return/compute.ts) and printed as the UTC date of the
 * return itself, unrounded: rounding to the minute first could move a return
 * at 23:59:30 or later to the next day, away from the date the page gives.
 */
export function solarReturnImageModel(model: SolarReturnExportModel): SolarReturnExportModel {
  const instantUtc = model.noTime
    ? new Date(model.instantUtc).toISOString()
    : wholeMinuteInstant(new Date(model.instantUtc)).toISOString();
  const { angles, houses } = model.wheel;
  if (!angles) return { ...model, instantUtc };
  const asc = wholeDegreeAngle(angles.asc);
  const mc = wholeDegreeAngle(angles.mc);
  const wholeSign = houses?.system === 'whole' ? { system: 'whole' as const, cusps: wholeSignCusps(asc) } : null;
  const placidusLeftOut = Boolean(houses) && !wholeSign;
  const sun = model.wheel.bodies.find((body) => body.body === 'Sun');
  const readingBasis = model.readingBasis.flatMap((line) => {
    if (line.startsWith('Ascendant ')) return [`Ascendant ${Math.floor(degreeInSign(asc))}° ${signName(signForLongitude(asc))}`];
    if (line.startsWith('Sun in house ')) return wholeSign && sun ? [`Sun in house ${houseOf(sun.lon, wholeSign.cusps)}`] : [];
    return [line];
  });
  return {
    ...model,
    instantUtc,
    wheel: { ...model.wheel, angles: { asc, mc, dsc: (asc + 180) % 360, ic: (mc + 180) % 360 }, houses: wholeSign },
    reading: placidusLeftOut ? model.reading.filter((entry) => entry.kind !== 'sun-house') : model.reading,
    readingBasis,
    notes: placidusLeftOut ? [...model.notes, 'Placidus houses are left out of this image.'] : model.notes,
  };
}

/** A return-specific image; it never passes through a natal card variant. */
export async function prepareSolarReturnCard(source: SolarReturnExportModel): Promise<PreparedChartCard> {
  const model = solarReturnImageModel(source);
  const sans = '"Instrument Sans", system-ui, sans-serif';
  await document.fonts.ready;
  const faces = await Promise.all([
    document.fonts.load(`500 58px ${SERIF}`),
    document.fonts.load(`400 28px ${sans}`),
    document.fonts.load(`400 22px ${MONO}`),
  ]);
  if (faces.some((loaded) => !loaded.length || loaded.some((face) => face.status !== 'loaded'))) {
    throw new Error('return card fonts unavailable');
  }
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas unavailable');
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = HAIR;
  ctx.strokeRect(28.5, 28.5, W - 57, H - 57);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  const title = `${model.title} · ${model.returnYear}`;
  const titlePx = fitText(ctx, title, W - 144, 58, 42, 500, SERIF);
  ctx.font = `500 ${titlePx}px ${SERIF}`;
  ctx.fillStyle = INK_0;
  ctx.fillText(title, 72, 68);
  ctx.font = `400 22px ${MONO}`;
  ctx.fillStyle = INK_2;
  // Without a birth time the return is a date, a day either side, never a clock time.
  ctx.fillText(model.noTime ? `${model.instantUtc.slice(0, 10)} UTC` : `${model.instantUtc.slice(0, 16).replace('T', ' ')} UTC`, 72, 144);

  const wheel = await loadSvg(await wheelSvgString(model.wheel));
  ctx.drawImage(wheel, (W - 610) / 2, 192, 610, 610);
  ctx.textAlign = 'center';
  ctx.font = `400 20px ${MONO}`;
  ctx.fillText(model.readingBasis.join(' · '), W / 2, 820, W - 144);
  ctx.beginPath(); ctx.moveTo(72, 864); ctx.lineTo(W - 72, 864); ctx.stroke();
  ctx.textAlign = 'left';

  // Keep every authored line and uncertainty note. If future copy no longer
  // fits, fail preparation rather than silently truncating its qualification.
  const paragraphs = (texts: string[], y: number, height: number, startPx: number, minPx: number, color: string) => {
    if (!texts.length) return;
    for (let px = startPx; px >= minPx; px -= 1) {
      ctx.font = `400 ${px}px ${sans}`;
      const groups = texts.map((text) => wrappedLines(ctx, text, W - 144, 100));
      const lineHeight = px + 8;
      const needed = groups.reduce((sum, lines) => sum + lines.length * lineHeight, 0) + (groups.length - 1) * 12;
      if (needed > height) continue;
      ctx.fillStyle = color;
      let cursor = y;
      for (const lines of groups) {
        for (const line of lines) { ctx.fillText(line, 72, cursor); cursor += lineHeight; }
        cursor += 12;
      }
      return;
    }
    throw new Error('return card text exceeds its layout');
  };
  paragraphs(model.reading.map((reading) => reading.text), 892, 218, 28, 24, INK_0);
  paragraphs(model.notes, 1130, 110, 22, 20, INK_2);
  ctx.font = `400 18px ${MONO}`;
  ctx.fillStyle = INK_2;
  ctx.textBaseline = 'middle';
  ctx.fillText(`Engine ${model.engineVersion}`, 72, 1290);
  // The return's Sun stands where the natal Sun stood, so its sign is the person's.
  await drawPortraitShareBrand(ctx, undefined, ringFront(model.wheel.bodies, !model.noTime));
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('png encode failed');
  return { blob, filename: `zodiacs-${model.noTime ? 'approximate-' : ''}solar-return-${model.returnYear}.png` };
}

export interface BigThreeCardChart {
  moonSignCandidates?: readonly string[];
  bodies: readonly Pick<BodyPosition, 'body' | 'lon'>[];
  angles: Pick<Angles, 'asc' | 'mc'> | null;
  engineVersion: string;
  /** The chart's UTC instant, for a chart computed here: a card draws its bodies at the whole minute. */
  utc?: Date | string;
}

/**
 * Prepare the privacy-light Big Three card directly from a positions-only
 * chart. This keeps the invitation completion path from inventing or
 * reconstructing any birth input merely to satisfy the full Chart type.
 */
export async function prepareBigThreeCard(
  chart: BigThreeCardChart,
  locale: Locale = 'en',
  options: Pick<ShareCardOptions, 'referenceTime' | 'moonAmbiguous' | 'birthDate'> = {},
): Promise<PreparedChartCard> {
  return {
    blob: await drawBigThreeCard(await imagePositions(chart, options.birthDate), { ...options, variant: 'big-three', locale }),
    filename: chartCardFilename({ variant: 'big-three', locale }),
  };
}

export async function preparePlacementCard(
  chart: BigThreeCardChart,
  placement: 'moon' | 'rising',
  locale: Locale = 'en',
  options: Pick<ShareCardOptions, 'referenceTime' | 'moonAmbiguous' | 'birthDate'> = {},
): Promise<PreparedChartCard> {
  const drawn = await imagePositions(chart, options.birthDate);
  // Without a birth time, the Moon's sign only when it held all that date everywhere,
  // and its uncertainty note follows that same worldwide check so nothing about the birthplace leaks.
  const untimedMoon = placement === 'moon' && !drawn.angles;
  const settled = untimedMoon ? await untimedMoonSign(options.birthDate) : null;
  return {
    blob: await drawPlacementCard(
      settled ? { ...drawn, moonSignCandidates: [settled] } : drawn,
      placement,
      {
        ...options,
        locale,
        ...(untimedMoon ? { moonAmbiguous: settled === null, ...(settled ? { moonSettled: true } : {}) } : {}),
      },
    ),
    filename: placement === 'moon' ? 'zodiacs-moon-sign.png' : 'zodiacs-rising-sign.png',
  };
}

export async function prepareChartSheet(
  chart: Chart,
  options: Omit<ShareCardOptions, 'variant'> = {},
): Promise<PreparedChartCard> {
  if (options.moonAmbiguous && chart.moonSignCandidates === undefined) chart = { ...chart, moonSignCandidates: [] };
  const sheetOptions: ShareCardOptions = { ...options, variant: 'sheet' };
  return {
    blob: await drawChartSheet(...await sheetDrawing(chart, sheetOptions)),
    filename: chartCardFilename(sheetOptions),
  };
}

/** A sheet's chart and options: imageChart's while birth details are hidden. */
async function sheetDrawing(
  chart: Chart,
  options: ShareCardOptions,
): Promise<[Chart, ShareCardOptions & { housesLeftOut: boolean }]> {
  const hidden = options.hideBirthDetails !== false;
  return [
    hidden ? await imageChart(chart, options.birthDate) : chart,
    { ...options, housesLeftOut: hidden && chart.houses?.system === 'placidus' },
  ];
}

/**
 * Render before the final share tap. Calling savePreparedChartCard from that
 * later tap reaches navigator.share synchronously, preserving iOS activation.
 */
export async function prepareChartCard(
  chart: Chart,
  options: ShareCardOptions = {},
): Promise<PreparedChartCard> {
  if (options.variant === 'sheet') return prepareChartSheet(chart, options);
  // The reading cards name only signs, but for a chart without a birth time
  // even a sign can depend on when noon at the birthplace fell: the Moon's,
  // or a planet's on the day it changes sign.
  return {
    blob: await drawCard(await imageChart(chart, options.birthDate), options),
    filename: chartCardFilename(options),
  };
}

export function savePreparedChartCard(prepared: PreparedChartCard): Promise<CardOutcome> {
  return savePngBlob(prepared.blob, prepared.filename);
}
