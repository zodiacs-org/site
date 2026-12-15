import type { OccasionCard } from '../lib/occasions/card';
import { OCCASION_LABELS } from '../lib/occasions/kinds';
import { SIGNS, signBySlug } from '../lib/signs';
import { signCardFigureUrl, signCardDialUrl } from '../lib/sign-card-glide.mjs';
import { tiltedRingDots, LOCKUP_WORDS } from '../lib/brand-lockup.mjs';
import { skyHorizonLitPath } from './SkyHorizonArc';

// An allowlist for the picture. No name, place or zone identifier crosses into it.
export function imageFacts({ input, moonSignChange, sky }: OccasionCard) {
  const title = input.occasion === 'pet' ? 'A pet’s special day'
    : input.occasion === 'wedding' ? 'Our wedding day'
    : input.occasion === 'coming-of-age' ? 'Coming of age' : OCCASION_LABELS[input.occasion];
  const date = new Date(input.date + 'T12:00:00Z').toLocaleDateString('en-GB', {
    day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC',
  });
  const basis = (input.time || 'Noon') + (input.timeZone ? ' local time' : ' UTC')
    + (moonSignChange ? ' · Moon changes sign that day' : '');
  const pair = sky.bodies.filter(p => p.body === 'Sun' || p.body === 'Moon')
    .map(p => ({ label: p.body + ' in ' + signBySlug(p.sign).name,
      sign: p.sign, degree: p.degree.toFixed(1) + '°' }));
  return { title, date, basis, pair, moon: sky.moon };
}

function picture(src: string) {
  const img = new Image();
  img.src = src;
  return img;
}

export async function makeKeepsake(card: OccasionCard) {
  const { title, date, basis, pair, moon } = imageFacts(card);
  const canvas = document.createElement('canvas');
  canvas.width = 1400;
  canvas.height = 2000;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('No canvas');
  // Always fetch the same set. The two positions are chosen locally.
  const fresco = picture(signCardDialUrl('cancer'));
  const moonArt = picture('/assets/art/moonrise-sea-1200.webp');
  const figures = SIGNS.map(sign => picture(signCardFigureUrl(sign.slug)));
  const serif = '"EB Garamond", Georgia, serif';
  const sans = '"Instrument Sans", Arial, sans-serif';
  await Promise.all([fresco, moonArt, ...figures].map(img => img.decode()));
  await Promise.allSettled([document.fonts.load('39px ' + serif),
    document.fonts.load('italic 22px ' + serif), document.fonts.load('11px ' + sans)]);
  ctx.setTransform(4, 0, 0, 4, 0, 0);
  const vellum = '#fff4db', gilt = '#e9c998', soft = '#e0d6c8', pi = Math.PI;
  const wash = (color: string | CanvasGradient) => {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, 350, 500);
  };
  const line = (x: number, y: number, x1: number, y1: number, color: string, width = .55) => {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x1, y1);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  };
  const dot = (x: number, y: number, r: number, fill: string | CanvasGradient) => {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, 2 * pi);
    ctx.fillStyle = fill;
    ctx.fill();
  };
  const star = (x: number, y: number, r: number, fill = gilt) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(r, r);
    ctx.beginPath();
    ctx.moveTo(0, -1);
    for (let i = 0; i < 4; i++) {
      ctx.quadraticCurveTo(.08, -.08, 1, 0);
      ctx.rotate(pi / 2);
    }
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.restore();
  };
  const write = (words: string, x: number, y: number, font: string, color: string, width = 282, space = 0) => {
    ctx.font = font;
    ctx.letterSpacing = space + 'px';
    ctx.fillStyle = color;
    ctx.fillText(words, x, y, width);
  };
  ctx.textAlign = 'center';
  wash('#171321');
  const h = 502, w = h * fresco.naturalWidth / fresco.naturalHeight;
  ctx.drawImage(fresco, (350 - w) * .5, 0, w, h);
  const glaze = ctx.createLinearGradient(0, 0, 0, 500);
  glaze.addColorStop(0, '#0d0a17af');
  glaze.addColorStop(.18, '#15101dcc');
  glaze.addColorStop(.42, '#2d18262a');
  glaze.addColorStop(.59, '#100e19a6');
  glaze.addColorStop(.69, '#100e19e8');
  glaze.addColorStop(1, '#0c0b12f0');
  wash(glaze);
  const glow = ctx.createRadialGradient(175, 170, 7, 175, 170, 122);
  glow.addColorStop(0, '#ffdf9577');
  glow.addColorStop(.35, '#ffc86d31');
  glow.addColorStop(1, '#da975200');
  wash(glow);
  // A fine inset rule with four engraved corner stars.
  for (const x of [0, 350]) {
    for (const y of [0, 500]) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(x ? -1 : 1, y ? -1 : 1);
      ctx.strokeStyle = '#ecc78f9c';
      ctx.lineWidth = .65;
      ctx.beginPath();
      ctx.moveTo(175, 13);
      ctx.lineTo(36, 13);
      ctx.arc(13, 13, 23, 0, pi / 2);
      ctx.lineTo(13, 250);
      ctx.stroke();
      star(23, 23, 6);
      dot(17, 17, 1, gilt);
      ctx.restore();
    }
  }
  // The lit side follows the phase and direction of the selected day's Moon.
  const cx = 175, cy = 165, r = 34;
  for (let i = 0; i < 56; i++) {
    const t = i * pi / 28;
    const len = i % 7 === 0 ? 52 : i % 2 === 0 ? 46 : 42;
    line(cx + 38 * Math.cos(t), cy + 38 * Math.sin(t),
      cx + len * Math.cos(t), cy + len * Math.sin(t), i % 7 === 0 ? '#ffe9b69d' : '#efd3948a', i % 7 === 0 ? .85 : .48);
  }
  dot(cx, cy, r + 1, gilt);
  dot(cx, cy, r, '#191424');
  const surface = () => ctx.drawImage(moonArt, 765, 211, 224, 224, cx - r, cy - r, 2 * r, 2 * r);
  if (moon.illuminationPercent < 100) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, 2 * pi);
    ctx.clip();
    ctx.globalAlpha = .14;
    surface();
    ctx.restore();
  }
  if (moon.illuminationPercent > 0) {
    const light = ctx.createRadialGradient(cx - 5, cy - 8, 4, cx, cy, r);
    light.addColorStop(0, '#fffef6');
    light.addColorStop(.82, '#ffe8b5');
    light.addColorStop(1, '#e6bb78');
    ctx.save();
    ctx.clip(new Path2D(skyHorizonLitPath(moon.illuminationPercent / 100, moon.waxing, cx, cy, r)));
    surface();
    ctx.globalCompositeOperation = 'soft-light';
    dot(cx, cy, r, light);
    ctx.restore();
  }
  for (const [x, y, radius] of [[46, 120, 3], [67, 162, 6], [37, 189, 2], [105, 136, 3.4],
    [91, 172, 1.8], [126, 116, 1.5], [141, 211, 2.5]]) {
    star(x, y, radius);
    star(350 - x, y, radius);
  }
  ctx.shadowColor = '#06050b';
  ctx.shadowBlur = 10;
  write(title, 175, 71, '39px ' + serif, vellum, 286);
  write(date, 175, 99, 'italic 21px ' + serif, gilt);
  ctx.shadowBlur = 0;
  // The figures share a 720 by 480 coordinate system and an optical centre at 360,176.
  pair.forEach((p, i) => {
    const x = i === 0 ? 96 : 254;
    const fig = figures[SIGNS.findIndex(s => s.slug === p.sign)];
    const scale = p.sign === 'gemini' ? .53 : .616;
    ctx.drawImage(fig, x - scale * 360, 252 - scale * 176, scale * 720, scale * 480);
    write(p.label, x, 328, '19px ' + serif, vellum, 138);
    write(p.degree, x, 347, '13px ' + sans, signBySlug(p.sign).hue);
  });
  line(174.9, 306, 174.9, 349, '#dfc49c7a');
  star(175, 252, 5);
  line(41, 374, 155, 374, '#e3c59575');
  line(195, 374, 309, 374, '#e3c59575');
  star(175, 374, 7);
  write(moon.phase, 175, 405, 'italic 23px ' + serif, gilt);
  write(basis, 175, 426, '12px ' + sans, soft, 280);
  ctx.save();
  ctx.translate(99, 449);
  for (const mark of tiltedRingDots(null)) {
    ctx.globalAlpha = mark.opacity;
    dot(mark.cx, mark.cy, mark.r, mark.fill);
  }
  ctx.restore();
  write(LOCKUP_WORDS.name + ' ' + LOCKUP_WORDS.dot + ' ' + LOCKUP_WORDS.tld, 192, 466, '13px ' + serif, '#e9e0d6', 160, 1.5);
  const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('No image');
  const alt = [title, date, moon.phase, ...pair.map(p => p.label + ' ' + p.degree), basis].join('. ');
  return { blob, alt };
}
