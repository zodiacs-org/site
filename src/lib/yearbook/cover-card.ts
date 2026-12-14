/**
 * The 2027 almanac's cover card: a 1080 x 1920 story image of a reader's
 * cover, drawn on their own device when they ask for it (the island loads
 * this module only then), in the Observatory Folio's own geometry
 * (./emblem.ts) on the story cards' void (src/lib/story-card.ts).
 *
 * It shows what the cover card's link carries (./share.ts) and nothing else:
 * the signs as far as the chart settles them, the year score and its tier,
 * the plate with each month's pace the edition holds, the cadence of those
 * months against the dates everyone shares, and under it the reading's basis
 * with its "Reading confidence NN%", apart from the score and the tier. Never
 * a name, the printed cover's line, a birth date, time or place; its file
 * name is the same for everyone. The lockup's ring turns to the Sun sign when
 * the chart settles it (DESIGN.md, "Brand Lockup").
 */
import { almanacPath, MONTH_SEASON_SIGNS, type AlmanacLocale } from './edition';
import { almanacWords } from './copy';
import { PLATE, horizonLean, plateEclipses, plateLoops, platePaces, plateRays, type PlateEclipse, type PlateLoop, type PlateRay, type PlateSkyMarks } from './emblem';
import { splinePath } from './sky-marks';
import { yearbookCoverBasis, yearbookCoverSignsLine, type YearbookCover } from './share';
import { scoreTier } from '../year-score/tier';
import { SHARE_SIGNS, type ShareSign } from '../share-results';
import { signBySlug } from '../signs';
import type { PreparedChartCard } from '../share-card-save';
import {
  STORY_H,
  STORY_INK_0,
  STORY_INK_1,
  STORY_INK_2,
  STORY_MONO,
  STORY_SERIF,
  STORY_W,
  drawStoryGround,
  drawStoryLockup,
  fitStoryLine,
  hexAlpha,
  loadStoryFonts,
  storyCanvas,
  storyPng,
} from '../story-card';

/** The file a cover card is saved under: the same for everyone, so it names nothing about the reader. */
export const YEARBOOK_COVER_FILENAME = 'zodiacs-2027-almanac-cover.png';

/** Where the plate sits: 440 px square, centred under the kicker. */
export const COVER_PLATE = Object.freeze({ size: 440, left: (STORY_W - 440) / 2, top: 348 });

/** The cadence strip: twelve columns, pace 10 at its top and 0 at its foot, an ordinary month (5) on its middle line. */
export const COVER_STRIP = Object.freeze({ left: 150, width: 780, top: 1306, bottom: 1426 });
const COLUMN = COVER_STRIP.width / 12;

/**
 * The baselines of the words, for signs on one line: the month initials sit
 * under the strip, the basis under them, and the address over the lockup
 * (STORY_LOCKUP), with more room above the address than above the basis, so
 * the basis reads with the cadence and stays well clear of the score.
 */
export const COVER_LINES = Object.freeze({
  kicker: 306,
  title: 918,
  signs: 988,
  score: 1158,
  tier: 1233,
  initials: COVER_STRIP.bottom + 58,
  basis: COVER_STRIP.bottom + 102,
  address: 1594,
});

/**
 * A second signs line takes SIGNS_LEADING. The room is made above it: the
 * title and the signs rise by all of it, the plate by three quarters and the
 * kicker by half, so the gaps around the plate close a little and the kicker
 * stays inside the story's safe area, while the score, the tier, the strip,
 * the basis and the address keep their places.
 */
const SIGNS_LEADING = 40;
const SIGNS_LIFT = 40;

/** The plate's own inks (the page's --hair-2, --hair-3, --ink-1 to --ink-3 and --void-0). */
const HAIR_2 = 'rgba(198, 204, 218, 0.16)';
const HAIR_3 = 'rgba(198, 204, 218, 0.28)';
const INK_3 = '#7A8397';
const VOID = '#060709';
/** A month the edition does not hold keeps its ray, faint. */
export const UNSHOWN_RAY_ALPHA = 0.35;

export interface CoverStripMonth {
  index: number;
  /** "J" for January. */
  initial: string;
  sign: string;
  x: number;
  /** The month's pace as the link carries it, or null for a month the edition does not hold. */
  pace: number | null;
  y: number | null;
}

export interface CoverCardModel {
  kicker: string;
  title: string;
  /** The signs line's parts, "Sun in Leo", "Moon in Scorpio", "Libra rising", joined by a middle dot as they fit. */
  signs: string[];
  scoreLabel: string;
  score: string;
  outOf: string;
  tier: string;
  /** "Slow planets across 2027 · Reading confidence 70%", under the cadence and apart from the score and the tier. */
  basis: string;
  address: string;
  filename: string;
  /** The Sun sign the lockup's ring brings to the front, or null for the brand's own ring. */
  front: ShareSign | null;
  /** The ground's star field: the same for the same cover. */
  seed: number;
  /** The plate: the horizon's lean in degrees, the twelve rays, the eclipses and Mercury's loops. */
  lean: number;
  rays: PlateRay[];
  eclipses: PlateEclipse[];
  loops: PlateLoop[];
  strip: {
    months: CoverStripMonth[];
    /** The line through the months the edition holds: a spline for the year, January's own level for the January edition. */
    path: string | null;
    eclipses: { x: number; type: 'solar' | 'lunar'; sign: string }[];
    loops: { x1: number; x2: number }[];
  };
}

const isSign = (value: unknown): value is ShareSign => typeof value === 'string' && (SHARE_SIGNS as readonly string[]).includes(value);
const stripY = (pace: number) => COVER_STRIP.bottom - (Math.max(0, Math.min(10, pace)) / 10) * (COVER_STRIP.bottom - COVER_STRIP.top);
const stripX = (index: number) => COVER_STRIP.left + (index + 0.5) * COLUMN;
const stripAt = (position: number) => COVER_STRIP.left + Math.min(Math.max(position, 0), 12) * COLUMN;

/**
 * What the card draws, worked out apart from the drawing so a test can read
 * it. It reads the cover's signs, score, paces and reading confidence, and
 * nothing else from it.
 */
export function yearbookCoverCardModel(cover: YearbookCover, marks: PlateSkyMarks | null, locale: AlmanacLocale = 'en'): CoverCardModel {
  const W = almanacWords(locale);
  const sun = isSign(cover.sun) ? cover.sun : null;
  const moon = sun && isSign(cover.moon) ? cover.moon : null;
  const rising = moon && isSign(cover.rising) ? cover.rising : null;
  const score = Math.max(0, Math.min(10, Number.isFinite(cover.score) ? cover.score : 0));
  const paces = platePaces(cover.paces.length === 12 ? cover.paces : cover.paces.slice(0, 1));
  const months: CoverStripMonth[] = MONTH_SEASON_SIGNS.map((sign, index) => {
    const pace = paces[index];
    return { index, initial: W.monthInitials[index], sign, x: stripX(index), pace, y: pace === null ? null : stripY(pace) };
  });
  const held = months.filter((month) => month.pace !== null);
  const path = held.length === 12
    ? splinePath(held.map((month) => [month.x, month.y!] as const))
    : held.length === 1
      ? `M${stripX(0) - COLUMN / 2 + 8} ${held[0].y}L${stripX(0) + COLUMN / 2 - 8} ${held[0].y}`
      : null;
  return {
    kicker: W.kicker,
    title: W.coverTitle,
    signs: yearbookCoverSignsLine({ sun, moon, rising }, locale).split(' · ').filter(Boolean),
    scoreLabel: W.yearScoreLabel,
    score: W.decimal(score.toFixed(1)),
    outOf: W.outOfTen,
    // English keeps the Year Ahead Score's own name for the tier; every other language says it in its own words.
    tier: locale === 'en' ? scoreTier(score).label : W.tierLabel[scoreTier(score).key],
    basis: yearbookCoverBasis(cover.confidence, locale),
    address: `zodiacs.org${almanacPath(locale)}`,
    filename: YEARBOOK_COVER_FILENAME,
    front: sun,
    seed: 2027 + (sun ? SHARE_SIGNS.indexOf(sun) + 1 : 0) * 7919 + Math.round(score * 10),
    lean: horizonLean(score),
    rays: plateRays(paces),
    eclipses: plateEclipses(marks),
    loops: plateLoops(marks),
    strip: {
      months,
      path,
      eclipses: (marks?.eclipses ?? []).map((eclipse) => ({ x: stripAt(eclipse.position), type: eclipse.type, sign: eclipse.sign })),
      loops: (marks?.loops ?? []).map((loop) => ({ x1: stripAt(loop.start), x2: stripAt(loop.end) })),
    },
  };
}

const hue = (sign: string) => (isSign(sign) ? signBySlug(sign).hue : STORY_INK_2);
const radians = (degrees: number) => (degrees * Math.PI) / 180;

/** The folio's second rule, inside the story ground's own hairline frame, a step brighter. */
function drawInnerRule(ctx: CanvasRenderingContext2D): void {
  ctx.save();
  ctx.strokeStyle = HAIR_3;
  ctx.lineWidth = 1;
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') ctx.roundRect(52.5, 52.5, STORY_W - 105, STORY_H - 105, 20);
  else ctx.rect(52.5, 52.5, STORY_W - 105, STORY_H - 105);
  ctx.stroke();
  ctx.restore();
}

/** The plate, as the cover draws it, at 440 px, `lift` px above its place. */
function drawPlate(ctx: CanvasRenderingContext2D, model: CoverCardModel, lift: number): void {
  const { center, ring, loop } = PLATE;
  ctx.save();
  ctx.translate(COVER_PLATE.left, COVER_PLATE.top - lift);
  ctx.scale(COVER_PLATE.size / PLATE.box, COVER_PLATE.size / PLATE.box);
  const ellipse = (rx: number, ry: number, degrees: number, stroke: string, width: number) => {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.ellipse(center, center, rx, ry, radians(degrees), 0, Math.PI * 2);
    ctx.stroke();
  };
  ellipse(ring, ring, 0, HAIR_3, 1);
  ellipse(PLATE.meridian, ring, 0, HAIR_2, 1);
  ctx.save();
  ctx.globalAlpha = 0.7;
  ctx.setLineDash([2, 4]);
  ellipse(ring, PLATE.ecliptic, -PLATE.obliquity, INK_3, 1);
  ctx.restore();
  ellipse(ring, PLATE.horizon, model.lean, STORY_INK_2, 1.2);

  ctx.save();
  ctx.globalAlpha = 0.8;
  ctx.strokeStyle = hue('gemini');
  ctx.lineWidth = 1.4;
  for (const arc of model.loops) {
    ctx.beginPath();
    ctx.arc(center, center, loop, arc.from, arc.to, false);
    ctx.stroke();
  }
  ctx.restore();

  for (const eclipse of model.eclipses) {
    ctx.beginPath();
    if (eclipse.type === 'solar') {
      ctx.fillStyle = hue(eclipse.sign);
      ctx.arc(eclipse.cx, eclipse.cy, PLATE.solar, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.fillStyle = VOID;
      ctx.arc(eclipse.cx, eclipse.cy, PLATE.core, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.strokeStyle = hue(eclipse.sign);
      ctx.lineWidth = 1;
      ctx.arc(eclipse.cx, eclipse.cy, PLATE.lunar, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  ctx.fillStyle = STORY_INK_1;
  ctx.beginPath();
  ctx.arc(center, center, PLATE.observer, 0, Math.PI * 2);
  ctx.fill();

  ctx.lineCap = 'round';
  ctx.lineWidth = 3;
  for (const ray of model.rays) {
    ctx.globalAlpha = ray.shown ? 1 : UNSHOWN_RAY_ALPHA;
    ctx.strokeStyle = hue(ray.sign);
    ctx.beginPath();
    ctx.moveTo(ray.x1, ray.y1);
    ctx.lineTo(ray.x2, ray.y2);
    ctx.stroke();
  }
  ctx.restore();
}

/** The signs line's parts on as few centred lines as fit, broken only between parts. Returns the lines. */
function signLines(ctx: CanvasRenderingContext2D, parts: readonly string[], maxWidth: number): string[] {
  const lines: string[] = [];
  for (const part of parts) {
    const last = lines.at(-1);
    if (last !== undefined && ctx.measureText(`${last} · ${part}`).width <= maxWidth) lines[lines.length - 1] = `${last} · ${part}`;
    else lines.push(part);
  }
  return lines.slice(0, 3);
}

/** The cadence: the ordinary month's line, the season discs, the held months' line and points, the eclipses above and Mercury's loops below. */
function drawStrip(ctx: CanvasRenderingContext2D, model: CoverCardModel, shift: number): void {
  const { strip } = model;
  ctx.save();
  ctx.translate(0, shift);
  ctx.strokeStyle = HAIR_2;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(COVER_STRIP.left, stripY(5));
  ctx.lineTo(COVER_STRIP.left + COVER_STRIP.width, stripY(5));
  ctx.stroke();

  // A month the edition does not hold: a short stub on the middle line, as the ribbon draws it.
  ctx.strokeStyle = HAIR_3;
  ctx.lineWidth = 2;
  for (const month of strip.months.filter((entry) => entry.pace === null)) {
    ctx.beginPath();
    ctx.moveTo(month.x - COLUMN / 2 + 10, stripY(5));
    ctx.lineTo(month.x + COLUMN / 2 - 10, stripY(5));
    ctx.stroke();
  }

  for (const month of strip.months) {
    ctx.fillStyle = hue(month.sign);
    ctx.globalAlpha = month.pace === null ? 0.55 : 0.95;
    ctx.beginPath();
    ctx.arc(month.x, stripY(5), 6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  if (strip.path && typeof Path2D === 'function') {
    ctx.strokeStyle = STORY_INK_0;
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke(new Path2D(strip.path));
  }
  for (const month of strip.months) {
    if (month.y === null) continue;
    ctx.fillStyle = STORY_INK_0;
    ctx.beginPath();
    ctx.arc(month.x, month.y, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = hue(month.sign);
    ctx.beginPath();
    ctx.arc(month.x, month.y, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }

  for (const eclipse of strip.eclipses) {
    const y = COVER_STRIP.top - 22;
    ctx.beginPath();
    if (eclipse.type === 'solar') {
      ctx.fillStyle = hue(eclipse.sign);
      ctx.arc(eclipse.x, y, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.fillStyle = VOID;
      ctx.arc(eclipse.x, y, 3.2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.strokeStyle = hue(eclipse.sign);
      ctx.lineWidth = 2;
      ctx.arc(eclipse.x, y, 6, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.strokeStyle = hexAlpha(hue('gemini'), 0.85);
  ctx.lineWidth = 2;
  ctx.lineCap = 'butt';
  for (const loop of strip.loops) {
    for (const offset of [16, 23]) {
      ctx.beginPath();
      ctx.moveTo(loop.x1, COVER_STRIP.bottom + offset);
      ctx.lineTo(loop.x2, COVER_STRIP.bottom + offset);
      ctx.stroke();
    }
  }

  ctx.fillStyle = STORY_INK_2;
  ctx.font = `400 22px ${STORY_MONO}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  for (const month of strip.months) ctx.fillText(month.initial, month.x, COVER_LINES.initials);
  ctx.restore();
}

/**
 * Draws the cover card on this device and returns it as a PNG. Nothing is
 * fetched but the site's own fonts, already on the page.
 */
export async function prepareYearbookCoverCard(cover: YearbookCover, marks: PlateSkyMarks | null, locale: AlmanacLocale = 'en'): Promise<PreparedChartCard> {
  const model = yearbookCoverCardModel(cover, marks, locale);
  await loadStoryFonts({ serif: [36, 44, 56, 132, 168], mono: [22, 24, 28] });
  const { canvas, ctx } = storyCanvas();
  drawStoryGround(ctx, model.seed);
  drawInnerRule(ctx);

  // The signs are measured first, so a second line can make its room above them.
  const signsFont = `400 28px ${STORY_MONO}`;
  ctx.font = signsFont;
  const lines = signLines(ctx, model.signs, 900);
  const room = Math.max(0, lines.length - 1) * SIGNS_LEADING;
  const lift = Math.min(room, SIGNS_LIFT);
  const shift = room - lift;

  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = STORY_INK_2;
  ctx.font = `italic 400 44px ${STORY_SERIF}`;
  ctx.fillText(model.kicker, STORY_W / 2, COVER_LINES.kicker - lift / 2);

  drawPlate(ctx, model, (lift * 3) / 4);

  ctx.textAlign = 'center';
  ctx.fillStyle = STORY_INK_0;
  fitStoryLine(ctx, model.title, 900, 132, 96, (px) => `500 ${px}px ${STORY_SERIF}`);
  ctx.fillText(model.title, STORY_W / 2, COVER_LINES.title - lift);

  ctx.font = signsFont;
  ctx.fillStyle = STORY_INK_1;
  lines.forEach((line, index) => ctx.fillText(line, STORY_W / 2, COVER_LINES.signs - lift + index * SIGNS_LEADING));

  // The year score on one baseline, centred: its label, the number large, then "of 10".
  const baseline = COVER_LINES.score + shift;
  const runs = [
    { text: model.scoreLabel, font: `italic 400 36px ${STORY_SERIF}`, color: STORY_INK_2, gap: 22 },
    { text: model.score, font: `500 168px ${STORY_SERIF}`, color: STORY_INK_0, gap: 18 },
    { text: model.outOf, font: `400 44px ${STORY_SERIF}`, color: STORY_INK_2, gap: 0 },
  ];
  const widths = runs.map((run) => { ctx.font = run.font; return ctx.measureText(run.text).width; });
  let x = (STORY_W - widths.reduce((sum, width, index) => sum + width + runs[index].gap, 0)) / 2;
  ctx.textAlign = 'left';
  runs.forEach((run, index) => {
    ctx.font = run.font;
    ctx.fillStyle = run.color;
    ctx.fillText(run.text, x, baseline);
    x += widths[index] + run.gap;
  });

  ctx.textAlign = 'center';
  ctx.fillStyle = STORY_INK_0;
  fitStoryLine(ctx, model.tier, 900, 56, 40, (px) => `400 ${px}px ${STORY_SERIF}`);
  ctx.fillText(model.tier, STORY_W / 2, COVER_LINES.tier + shift);

  drawStrip(ctx, model, shift);

  // The reading's basis and its confidence, under the cadence it reads: never beside the score or the tier.
  ctx.fillStyle = STORY_INK_2;
  ctx.font = `400 22px ${STORY_MONO}`;
  ctx.textAlign = 'center';
  ctx.fillText(model.basis, STORY_W / 2, COVER_LINES.basis + shift);

  ctx.font = `400 24px ${STORY_MONO}`;
  ctx.fillText(model.address, STORY_W / 2, COVER_LINES.address);

  await drawStoryLockup(ctx, model.front);
  return { blob: await storyPng(canvas), filename: model.filename };
}
