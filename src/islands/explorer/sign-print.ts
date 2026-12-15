import { tiltedRingDots, LOCKUP_WORDS } from '../../lib/brand-lockup.mjs';
import { SIGNS } from '../../lib/signs';
import { signIcon } from '../../lib/sign-icon';

export type ThreeSigns = readonly [number, number, number];

const turn = Math.PI * 2;

/** Three sign indices only. No name, precise degrees, time or birthplace in
 * the picture or file. The line work is decorative, never a chart reading. */
export async function drawPrint(canvas: HTMLCanvasElement, indices: ThreeSigns) {
  const ctx = canvas.getContext('2d');
  if (!ctx || !indices.every(n => Number.isInteger(n) && n >= 0 && n < 12)) throw Error('Invalid print');
  const signs = indices.map(i => SIGNS[i]);
  const icons = signs.map(sign => {
    const icon = new Image();
    icon.src = signIcon(128, sign.slug);
    return icon;
  });
  await Promise.all([...icons.map(i => i.decode()), document.fonts.ready]);
  if (!canvas.isConnected) return;
  const circle = (x: number, y: number, r: number, ink: string, solid = false) => {
    ctx.beginPath(); ctx.arc(x, y, r, 0, turn);
    ctx.fillStyle = ctx.strokeStyle = ink;
    if (solid) ctx.fill(); else ctx.stroke();
  };
  ctx.setTransform(canvas.width / 360, 0, 0, canvas.height / 440, 0, 0);
  ctx.fillStyle = '#090b0e';
  ctx.fillRect(0, 0, 360, 440);
  ctx.save(); ctx.translate(104, 13); ctx.scale(1.4, 1.4);
  for (const dot of tiltedRingDots(signs[0].slug)) {
    ctx.globalAlpha = dot.opacity;
    circle(dot.cx, dot.cy, dot.r, dot.fill, true);
  }
  ctx.restore();
  ctx.fillStyle = '#eef1f7';
  ctx.font = '14px "EB Garamond", Georgia, serif';
  ctx.letterSpacing = '2px';
  ctx.fillText(LOCKUP_WORDS.name + ' ' + LOCKUP_WORDS.dot + ' ' + LOCKUP_WORDS.tld, 149, 35);
  ctx.letterSpacing = '0px';
  ctx.save(); ctx.translate(180, 202);
  ctx.lineWidth = .7;
  for (const r of [24, 54, 122, 143]) circle(0, 0, r, '#333944');
  for (let i = 0; i < 120; i++) {
    ctx.rotate(turn / 120);
    ctx.beginPath(); ctx.moveTo(0, 143); ctx.lineTo(0, i % 10 ? 139 : 134); ctx.stroke();
  }
  const [sun, moon, rising] = indices.map(i => (i + .5) * turn / 12);
  for (let i = 0; i < 3; i++) {
    ctx.save();
    ctx.strokeStyle = signs[i].hue;
    const strand = new Path2D();
    for (let k = 0; k <= 480; k++) {
      const q = turn * k / 480;
      const a = q + indices[i] * turn / 12;
      const r = 81 + 25 * Math.cos(3*a + sun) + 13 * Math.sin(5*q + moon) + 7 * Math.sin(8*a - rising);
      strand.lineTo(r * Math.cos(a), r * Math.sin(a));
    }
    strand.closePath();
    ctx.rotate(-.3);
    for (let n = 0; n < 16; n++) {
      ctx.globalAlpha = .28 + n * .016;
      ctx.stroke(strand);
      ctx.rotate(.04);
    }
    ctx.restore();
  }
  for (let i = 0; i < 24; i++) {
    ctx.rotate(turn / 24);
    ctx.beginPath(); ctx.moveTo(-3, 21);
    ctx.quadraticCurveTo(-17, 45, 0, 51); ctx.quadraticCurveTo(17, 45, 3, 21);
    ctx.strokeStyle = signs[i % 3].hue; ctx.globalAlpha = .45; ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.beginPath();
  ctx.moveTo(0, -14); ctx.quadraticCurveTo(1,-1,10,0); ctx.quadraticCurveTo(1,1,0,14);
  ctx.quadraticCurveTo(-1,1,-10,0); ctx.quadraticCurveTo(-1,-1,0,-14);
  ctx.fillStyle = '#eef1f7'; ctx.fill();
  ctx.restore();
  // One badge per distinct sign, even for a triple conjunction.
  [...new Set(indices)].forEach(i => {
    const a = Math.PI + rising - (i + .5) * turn / 12;
    const x = 180 + 143 * Math.cos(a), y = 202 + 143 * Math.sin(a);
    circle(x, y, 16, '#090b0e', true);
    circle(x, y, 16, SIGNS[i].hue);
    ctx.drawImage(icons[indices.indexOf(i)], x - 13, y - 13, 26, 26);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = '#eef1f7';
  ctx.font = '22px "EB Garamond", Georgia, serif';
  ctx.fillText(signs[0].name + ' Sun · ' + signs[1].name + ' Moon', 180, 391, 326);
  ctx.fillText(signs[2].name + ' rising', 180, 418, 326);
}
