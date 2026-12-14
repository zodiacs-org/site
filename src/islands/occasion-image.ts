import type { OccasionCard } from '../lib/occasions/card';
import { OCCASION_LABELS } from '../lib/occasions/kinds';
import { signIcon } from '../lib/sign-icon';
import { signBySlug } from '../lib/signs';
import { tiltedRingDots, LOCKUP_WORDS } from '../lib/brand-lockup.mjs';
import { skyHorizonLitPath } from './SkyHorizonArc';

// An allowlist for the picture. No name, place or zone identifier crosses into it.
export function imageFacts({ input, moonSignChange, sky }: OccasionCard) {
  const title = input.occasion === 'pet' ? 'A pet’s special day'
    : input.occasion === 'wedding' ? 'Our wedding day' : OCCASION_LABELS[input.occasion];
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
  // The same two paintings and all twelve sign icons are requested for every date.
  const full = picture('/assets/art/moonrise-sea-1200.webp');
  const sea = picture('/assets/art/star-over-sea-1200.webp');
  const icons = pair.map(p => picture(signIcon(128, p.sign)));
  const serif = '"EB Garamond", Georgia, serif';
  const mono = '"JetBrains Mono", monospace';
  await Promise.all([full, sea, ...icons].map(img => img.decode()));
  await Promise.allSettled([document.fonts.load('34px ' + serif),
    document.fonts.load('italic 20px ' + serif), document.fonts.load('11px ' + mono)]);
  ctx.setTransform(4, 0, 0, 4, 0, 0);
  const ink = '#f5f3eb';
  const ground = '#070a0e';
  ctx.fillStyle = ground;
  ctx.fillRect(0, 0, 350, 500);
  const pi = Math.PI;
  function point(a: number, r: number) {
    return [175 + r * Math.cos(a), 175 + r * Math.sin(a)] as const;
  }
  const dot = (x: number, y: number, radius: number, fill: string) => {
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, 2 * pi);
    ctx.fillStyle = fill;
    ctx.fill();
  };

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, 350, 280);
  ctx.clip();
  if (moon.illuminationPercent >= 99) {
    ctx.drawImage(full, -162, 6, 463, 311);
  } else {
    ctx.drawImage(sea, -158, 6, 463, 311);
    dot(175, 130, 23, '#0d1521');
    if (moon.illuminationPercent > 0) {
      ctx.fillStyle = '#fff4d7';
      ctx.fill(new Path2D(skyHorizonLitPath(moon.illuminationPercent / 100, moon.waxing, 175, 130, 23)));
    }
  }
  const edge = ctx.createRadialGradient(175, 138, 40, 175, 138, 124);
  edge.addColorStop(0, 'rgba(7,10,14,0)');
  edge.addColorStop(.55, 'rgba(7,10,14,.45)');
  edge.addColorStop(1, ground);
  ctx.fillStyle = edge;
  ctx.fillRect(0, 0, 350, 280);
  ctx.restore();

  ctx.lineWidth = .55;
  for (const r of [137, 130, 105, 85]) {
    ctx.beginPath();
    ctx.arc(175, 175, r, pi, 2 * pi);
    ctx.strokeStyle = r > 110 ? '#eef1fc99' : '#eef1fc55';
    ctx.stroke();
  }
  for (let i = 0; i <= 100; i++) {
    const a = pi + pi * i / 100;
    ctx.beginPath();
    ctx.moveTo(...point(a, 137));
    ctx.lineTo(...point(a, i % 10 === 0 ? 123 : i % 5 === 0 ? 127 : 132));
    ctx.strokeStyle = i % 5 ? '#eef1fc77' : '#eef1fccc';
    ctx.stroke();
  }
  for (const [arc, r] of [[.09, 85], [.32, 105], [.50, 130], [.63, 85], [.88, 105]]) {
    const [x, y] = point(pi * (1 + arc), r);
    dot(x, y, 3, ink);
    dot(x, y, 2.3, ground);
  }
  for (const n of [10, 14]) {
    ctx.strokeStyle = n === 10 ? '#d2d5d99c' : '#d2d5d947';
    ctx.beginPath();
    ctx.roundRect(n, n, 350 - n * 2, 500 - n * 2, 25 - n);
    ctx.stroke();
  }

  ctx.textAlign = 'center';
  ctx.fillStyle = ink;
  ctx.font = '34px ' + serif;
  ctx.fillText(title, 175, 265, 290);
  ctx.font = 'italic 21px ' + serif;
  ctx.fillText(date, 175, 293);
  ctx.fillStyle = '#ced1dc';
  ctx.font = '11px ' + mono;
  ctx.letterSpacing = '1px';
  ctx.fillText(moon.phase.toUpperCase(), 175, 324, 184);
  ctx.letterSpacing = '0px';
  for (let i = 0; i < 2; i++) {
    const x = i ? 248 : 102;
    ctx.fillStyle = '#babfc889';
    ctx.fillRect(i ? 269 : 40, 320, 41, .55);
    ctx.drawImage(icons[i], x - 17, 343, 34, 34);
    ctx.font = '18px ' + serif;
    ctx.fillStyle = ink;
    ctx.fillText(pair[i].label, x, 399, 139);
    ctx.font = '11px ' + mono;
    ctx.fillStyle = signBySlug(pair[i].sign).hue;
    ctx.fillText(pair[i].degree, x, 418);
  }
  ctx.fillStyle = '#b9becb';
  ctx.font = '10px ' + mono;
  ctx.fillText(basis, 175, 439, 284);
  ctx.save();
  ctx.translate(99, 454);
  for (const mark of tiltedRingDots(null)) {
    ctx.globalAlpha = mark.opacity;
    dot(mark.cx, mark.cy, mark.r, mark.fill);
  }
  ctx.restore();
  ctx.fillStyle = ink;
  ctx.font = '13px ' + serif;
  ctx.letterSpacing = '1.5px';
  ctx.fillText(LOCKUP_WORDS.name + ' ' + LOCKUP_WORDS.dot + ' ' + LOCKUP_WORDS.tld, 192, 471);

  const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('No image');
  const alt = [title, date, moon.phase, ...pair.map(p => p.label + ' ' + p.degree), basis].join('. ');
  return { blob, alt };
}
