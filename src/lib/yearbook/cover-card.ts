/**
 * The 2027 almanac's story PNG. Loaded only when a reader asks for the card.
 * Its words are the page's language (almanacWords); the pictures it is shared
 * with on the server (src/server/result-preview.ts) are English.
 */
import { almanacWords, type AlmanacWords } from './copy';
import type { AlmanacLocale } from './edition';
import { PLATE, type PlateSkyMarks } from './emblem';
import type { YearbookCover } from './share';
import {
  COVER_LINES, COVER_PLATE, COVER_STRIP, IVORY, LOOP_STROKES, MIDNIGHT, QUIET, RAY_STROKES, SOFT, SPARKS,
  UNSHOWN_RAY_ALPHA, bezelTick, mixInk, stripAt, stripY, yearbookCoverCardModel, type CoverCardModel,
} from './cover-layout';
import { decodedSignIcon } from '../sign-icon';
import { signBySlug } from '../signs';
import type { PreparedChartCard } from '../share-card-save';
import { drawShareBrandLockup, shareBrandLockupWidth, withShareBrandIcon } from '../share-card-brand';
import { STORY_H, STORY_MONO, STORY_SERIF, STORY_W, hexAlpha, loadStoryFonts, storyCanvas, storyPng } from '../story-card';

export { COVER_LINES, COVER_PLATE, COVER_STRIP, UNSHOWN_RAY_ALPHA, YEARBOOK_COVER_FILENAME, yearbookCoverCardModel } from './cover-layout';

const SANS = '"Instrument Sans", sans-serif';
const CX = STORY_W / 2;
const CY = COVER_PLATE.top + COVER_PLATE.size / 2;
const SCALE = COVER_PLATE.size / PLATE.box;
const TAU = 2 * Math.PI;
const hue = (slug: string) => signBySlug(slug).hue;

function randomStream(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) >>> 0;
    let t = Math.imul(seed ^ (seed >>> 15), seed | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function dot(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, fill: string | CanvasGradient) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, TAU);
  ctx.fill();
}

function line(ctx: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

/** Both textures are optional on devices that cannot allocate another canvas. */
function texture(width: number, height: number) {
  const tile = document.createElement('canvas');
  tile.width = width;
  tile.height = height;
  return tile.getContext('2d');
}

function drawGrain(ctx: CanvasRenderingContext2D, seed: number) {
  const tile = texture(256, 256);
  if (!tile) return;
  const random = randomStream(seed ^ 0xaca7);
  const image = tile.createImageData(256, 256);
  for (let i = 0; i < image.data.length; i += 4) {
    image.data.fill(random() < 0.52 ? 0 : 255, i, i + 3);
    image.data[i + 3] = random() * 13;
  }
  tile.putImageData(image, 0, 0);
  const pattern = ctx.createPattern(tile.canvas, 'repeat');
  if (!pattern) return;
  ctx.fillStyle = pattern;
  ctx.fillRect(0, 0, STORY_W, STORY_H);
}

function drawSky(ctx: CanvasRenderingContext2D, seed: number, sun: string) {
  const sky = ctx.createLinearGradient(0, 0, 0, STORY_H);
  for (const [stop, color] of MIDNIGHT) sky.addColorStop(stop, color);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, STORY_W, STORY_H);
  const glow = (x: number, y: number, r: number, color: string, alpha: number) => {
    const wash = ctx.createRadialGradient(x, y, 0, x, y, r);
    wash.addColorStop(0, hexAlpha(color, alpha));
    wash.addColorStop(0.5, hexAlpha(color, alpha * 0.35));
    wash.addColorStop(1, hexAlpha(color, 0));
    ctx.fillStyle = wash;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  };
  glow(60, 560, 780, '#574476', 0.46);
  glow(1060, 1080, 720, '#3E6A93', 0.30);
  glow(CX, CY, 600, sun, 0.30);

  const random = randomStream(seed);
  const radius = PLATE.ring * SCALE;
  for (let i = 0; i < 620; i++) {
    const x = random() * STORY_W;
    const y = random() * STORY_H;
    const r = 0.5 + random() ** 4 * 2.1;
    const alpha = 0.08 + random() * 0.66;
    const behindWords = (x > 80 && x < 1000 && ((y > 245 && y < 530) || (y > 1095 && y < 1630)))
      || (x > 280 && x < 800 && y > 1750 && y < 1845);
    const nearPlate = Math.hypot(x - CX, y - CY) < radius + 65;
    dot(ctx, x, y, r, hexAlpha('#FFFAF0', behindWords ? Math.min(alpha, 0.1) : nearPlate ? alpha * 0.45 : alpha));
  }
  for (const [x, y, r, alpha] of SPARKS) {
    ctx.fillStyle = hexAlpha(IVORY, alpha);
    ctx.beginPath();
    ctx.moveTo(x, y - r);
    for (const [dx, dy] of [[0.66, 0], [0, 1], [-0.66, 0], [0, -1]]) {
      ctx.quadraticCurveTo(x, y, x + dx * r, y + dy * r);
    }
    ctx.fill();
  }

  const body = ctx.createRadialGradient(CX, CY, 0, CX, CY, radius);
  body.addColorStop(0, 'rgba(10,16,36,.16)');
  body.addColorStop(0.62, 'rgba(9,14,33,.40)');
  body.addColorStop(0.93, 'rgba(8,12,28,.62)');
  body.addColorStop(1, 'rgba(8,12,28,.46)');
  dot(ctx, CX, CY, radius, body);
  const x = CX - radius * 0.34;
  const y = CY - radius * 0.42;
  const light = ctx.createRadialGradient(x, y, 0, x, y, radius * 1.15);
  light.addColorStop(0, 'rgba(176,200,238,.17)');
  light.addColorStop(1, 'rgba(176,200,238,0)');
  dot(ctx, CX, CY, radius, light);
  const rim = ctx.createRadialGradient(CX, CY, radius * 0.9, CX, CY, radius);
  rim.addColorStop(0, 'rgba(190,210,245,0)');
  rim.addColorStop(1, 'rgba(190,210,245,.20)');
  dot(ctx, CX, CY, radius, rim);
  const corona = ctx.createRadialGradient(CX, CY, radius, CX, CY, radius + 120);
  corona.addColorStop(0, hexAlpha(mixInk(sun, '#FFFFFF', 0.35), 0.34));
  corona.addColorStop(0.25, hexAlpha(sun, 0.15));
  corona.addColorStop(1, hexAlpha(sun, 0));
  ctx.fillStyle = corona;
  ctx.beginPath();
  ctx.arc(CX, CY, radius + 120, 0, TAU);
  ctx.arc(CX, CY, radius, 0, TAU, true);
  ctx.fill();
  drawGrain(ctx, seed);
}

function drawPlate(ctx: CanvasRenderingContext2D, model: CoverCardModel) {
  const { center, ring } = PLATE;
  ctx.save();
  ctx.translate(COVER_PLATE.left, COVER_PLATE.top);
  ctx.scale(SCALE, SCALE);
  const ellipse = (rx: number, ry: number, degrees: number, stroke: string, width: number) => {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.ellipse(center, center, rx, ry, degrees * Math.PI / 180, 0, TAU);
    ctx.stroke();
  };
  ellipse(ring, ring, 0, 'rgba(238,241,247,.72)', 0.9);
  ellipse(PLATE.meridian, ring, 0, 'rgba(198,212,238,.30)', 0.6);
  ctx.setLineDash([1.6, 3]);
  ellipse(ring, PLATE.ecliptic, -PLATE.obliquity, hexAlpha(SOFT, 0.62), 0.8);
  ctx.setLineDash([]);
  ellipse(ring, PLATE.horizon, model.lean, 'rgba(238,241,247,.90)', 1.1);
  for (let i = 0; i < 144; i++) {
    const tick = bezelTick(i);
    ctx.strokeStyle = hexAlpha(SOFT, tick.major ? 0.75 : 0.34);
    ctx.lineWidth = tick.major ? 0.7 : 0.4;
    line(ctx, tick.x1, tick.y1, tick.x2, tick.y2);
  }
  ctx.lineCap = 'round';
  for (const arc of model.loops) {
    ctx.beginPath();
    ctx.arc(center, center, PLATE.loop, arc.from, arc.to);
    for (const [width, alpha] of LOOP_STROKES) {
      ctx.strokeStyle = hexAlpha(hue('gemini'), alpha);
      ctx.lineWidth = width;
      ctx.stroke();
    }
  }
  for (const ray of model.rays) {
    for (const [width, alpha] of RAY_STROKES) {
      ctx.strokeStyle = hexAlpha(hue(ray.sign), alpha * (ray.shown ? 1 : UNSHOWN_RAY_ALPHA));
      ctx.lineWidth = width;
      line(ctx, ray.x1, ray.y1, ray.x2, ray.y2);
    }
  }
  for (const { type, cx, cy, sign } of model.eclipses) {
    const backing = '#0B1226';
    dot(ctx, cx, cy, type === 'solar' ? 4.4 : 3.6, backing);
    if (type === 'solar') {
      dot(ctx, cx, cy, PLATE.solar, hue(sign));
      dot(ctx, cx, cy, PLATE.core, backing);
    } else {
      ctx.strokeStyle = hue(sign);
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(cx, cy, PLATE.lunar, 0, TAU);
      ctx.stroke();
    }
  }
  const halo = ctx.createRadialGradient(center, center, 0, center, center, 14);
  halo.addColorStop(0, hexAlpha(IVORY, 0.42));
  halo.addColorStop(1, hexAlpha(IVORY, 0));
  dot(ctx, center, center, 14, halo);
  dot(ctx, center, center, PLATE.observer, IVORY);
  ctx.restore();
}

function text(ctx: CanvasRenderingContext2D, value: string, x: number, y: number, font: string, color: string, align: CanvasTextAlign = 'center', tracking = 0) {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.letterSpacing = `${tracking}px`;
  ctx.fillText(value, x, y);
  ctx.letterSpacing = '0px';
}

async function drawHeading(ctx: CanvasRenderingContext2D, model: CoverCardModel, W: AlmanacWords) {
  const offset = model.front ? 0 : 44;
  text(ctx, model.kicker, CX, COVER_LINES.kicker + offset, `italic 400 42px ${STORY_SERIF}`, SOFT);
  text(ctx, model.title, CX, COVER_LINES.title + offset, `400 144px ${STORY_SERIF}`, IVORY, 'center', -3);
  const nameFont = `400 38px ${STORY_SERIF}`;
  const labelFont = `500 26px ${SANS}`;
  const cells = await Promise.all(model.signs.map(async ({ label, slug }) => {
    const name = W.signName(slug);
    ctx.font = nameFont;
    const width = ctx.measureText(name).width;
    ctx.font = labelFont;
    const measure = Math.max(width, ctx.measureText(label).width);
    return { name, label, width: 80 + measure, image: await decodedSignIcon(128, slug) };
  }));
  const gap = 42;
  let x = CX - (cells.reduce((sum, cell) => sum + cell.width, 0) + gap * (cells.length - 1)) / 2;
  for (const cell of cells) {
    ctx.drawImage(cell.image, x, COVER_LINES.signs - 32, 64, 64);
    text(ctx, cell.label, x + 80, COVER_LINES.signs - 11, labelFont, QUIET, 'left', 0.3);
    text(ctx, cell.name, x + 80, COVER_LINES.signs + 24, nameFont, IVORY, 'left');
    x += cell.width + gap;
  }
}

function drawScore(ctx: CanvasRenderingContext2D, model: CoverCardModel, sun: string) {
  const font = `400 124px ${STORY_SERIF}`;
  ctx.font = font;
  ctx.textAlign = 'center';
  ctx.letterSpacing = '-3px';
  const { actualBoundingBoxLeft: left, actualBoundingBoxRight: right, width } = ctx.measureText(model.score);
  // Distances from the centre alignment point to the ink, including tracking.
  const ink = Number.isFinite(left + right) && left + right > 0;
  const correction = ink ? (left - right) / 2 : 0;
  const flank = (ink ? left + right : width) / 2 + 24;
  const label = `italic 400 40px ${STORY_SERIF}`;
  text(ctx, model.score, CX + correction, COVER_LINES.score, font, IVORY, 'center', -3);
  text(ctx, model.scoreLabel, CX - flank, COVER_LINES.score, label, SOFT, 'right');
  text(ctx, model.outOf, CX + flank, COVER_LINES.score, label, SOFT, 'left');
  text(ctx, model.tier, CX, COVER_LINES.tier, `italic 400 80px ${STORY_SERIF}`, mixInk(sun, IVORY, 0.42), 'center', -1);
}

/** Mask only the season wash. Even a level year fades all the way out at pace five. */
function drawWash(ctx: CanvasRenderingContext2D, strip: CoverCardModel['strip'], path: Path2D) {
  const { left, width, top, bottom } = COVER_STRIP;
  const wash = texture(width, bottom - top);
  if (!wash) return;
  const first = strip.months[0].x;
  const last = strip.months[11].x;
  wash.translate(-left, -top);
  const colors = wash.createLinearGradient(first, 0, last, 0);
  strip.months.forEach((month, i) => colors.addColorStop(i / 11, hue(month.sign)));
  const area = new Path2D(path);
  area.lineTo(last, stripY(5));
  area.lineTo(first, stripY(5));
  area.closePath();
  wash.fillStyle = colors;
  wash.fill(area);
  const mask = wash.createLinearGradient(0, top, 0, bottom);
  mask.addColorStop(0, hexAlpha(IVORY, 0.28));
  mask.addColorStop(0.5, hexAlpha(IVORY, 0));
  mask.addColorStop(1, hexAlpha(IVORY, 0.28));
  wash.globalCompositeOperation = 'destination-in';
  wash.fillStyle = mask;
  wash.fillRect(left, top, width, bottom - top);
  ctx.drawImage(wash.canvas, left, top);
}

function drawStrip(ctx: CanvasRenderingContext2D, { strip }: CoverCardModel, W: AlmanacWords) {
  const { left, width } = COVER_STRIP;
  ctx.save();
  ctx.strokeStyle = hexAlpha(SOFT, 0.26);
  ctx.lineWidth = 1.5;
  line(ctx, left, stripY(5), left + width, stripY(5));
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (strip.path && typeof Path2D === 'function') {
    const path = new Path2D(strip.path);
    if (strip.months.every((month) => month.y !== null)) drawWash(ctx, strip, path);
    ctx.lineWidth = 9;
    ctx.strokeStyle = hexAlpha(IVORY, 0.1);
    ctx.stroke(path);
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = IVORY;
    ctx.stroke(path);
  }
  const backing = '#0B1122';
  for (const month of strip.months) {
    if (month.y === null) {
      dot(ctx, month.x, stripY(5), 7, hexAlpha(hue(month.sign), 0.5));
    } else {
      dot(ctx, month.x, month.y, 14, backing);
      dot(ctx, month.x, month.y, 10, hue(month.sign));
    }
  }
  const y = COVER_LINES.eclipses;
  ctx.lineWidth = 2.5;
  for (const eclipse of strip.eclipses) {
    if (eclipse.type === 'solar') {
      dot(ctx, eclipse.x, y, 10, hue(eclipse.sign));
      dot(ctx, eclipse.x, y, 4.5, backing);
    } else {
      ctx.strokeStyle = hue(eclipse.sign);
      ctx.beginPath();
      ctx.arc(eclipse.x, y, 8.5, 0, TAU);
      ctx.stroke();
    }
  }
  ctx.strokeStyle = hue('gemini');
  for (const loop of strip.loops) {
    for (const bar of [COVER_LINES.mercury, COVER_LINES.mercury + 8]) line(ctx, loop.x1, bar, loop.x2, bar);
  }
  // These gaps belong to the fixed 2027 sky, independent of the reader's paces.
  if (strip.eclipses.length) text(ctx, W.coverEclipses, stripAt(4), y + 9, `italic 400 28px ${STORY_SERIF}`, QUIET);
  if (strip.loops.length) text(ctx, W.ribbonKey.mercury, stripAt(7.65), COVER_LINES.mercury + 12, `italic 400 26px ${STORY_SERIF}`, QUIET);
  for (const month of strip.months) text(ctx, month.initial, month.x, COVER_LINES.initials, `500 28px ${SANS}`, SOFT);
  ctx.restore();
}

export async function prepareYearbookCoverCard(cover: YearbookCover, marks: PlateSkyMarks | null, locale: AlmanacLocale = 'en'): Promise<PreparedChartCard> {
  const W = almanacWords(locale);
  const model = yearbookCoverCardModel(cover, marks, locale);
  await Promise.all([
    loadStoryFonts({ serif: [26, 28, 38, 40, 42, 80, 124, 144], mono: [26] }),
    document.fonts?.load(`500 28px ${SANS}`).catch(() => undefined),
  ]);
  const { canvas, ctx } = storyCanvas();
  const sun = hue(model.front ?? 'cancer');
  drawSky(ctx, model.seed, sun);
  drawPlate(ctx, model);
  ctx.textBaseline = 'alphabetic';
  await drawHeading(ctx, model, W);
  drawScore(ctx, model, sun);
  drawStrip(ctx, model, W);
  text(ctx, model.basis, CX, COVER_LINES.basis, `400 26px ${STORY_MONO}`, QUIET);
  await withShareBrandIcon((icon) => {
    const fontSize = 41;
    drawShareBrandLockup(ctx, icon, {
      wordmarkX: CX + shareBrandLockupWidth(ctx, fontSize) / 2,
      centerY: COVER_LINES.lockup, iconSize: 0, fontSize, front: model.front,
    });
  });
  return { blob: await storyPng(canvas), filename: model.filename };
}
