import {
  drawShareBrandLockup,
  prepareShareBrandLockup,
  shareBrandLockupWidth,
} from '../lib/share-card-brand';
import { scenes, sceneUrl, solarTint } from './today/focus';
import { portrait, type CardSign } from './portrait';

// A small allowlist for a public image. No chart, name, photo or birth data.
export type Story =
  | {
      date: string;
      sun?: string;
      art: (typeof scenes)[keyof typeof scenes];
      title: string;
      line: string;
      aspect: string;
    }
  | { signs: CardSign[] };
type Pen = CanvasRenderingContext2D;
const tau = 2 * Math.PI;
const serif = '"EB Garamond", Georgia, serif';
const sans = '"Instrument Sans", sans-serif';

function spark(c: Pen, x: number, y: number, r: number) {
  c.beginPath();
  c.moveTo(x, y - r);
  for (const [a, b] of [
    [0.66, 0],
    [0, 1],
    [-0.66, 0],
    [0, -1],
  ])
    c.quadraticCurveTo(x, y, x + a * r, y + b * r);
  c.fill();
}

function sky(c: Pen, story: Extract<Story, { signs: CardSign[] }>) {
  let seed = 927;
  const signature = story.signs.map((s) => s.slug).join('/');
  for (const char of signature) seed = (seed * 31 + char.charCodeAt(0)) >>> 0;
  const random = () => (seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296;
  const [dark, sky, light, flare] = ['#080a11', '#192339', '#5a7296', '#c7e1f8'];
  c.fillStyle = dark;
  c.fillRect(0, 0, 1080, 1920);
  function glow(x: number, y: number, r: number, colors: string[]) {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
    c.fillStyle = g;
    c.fillRect(x - r, y - r, r * 2, r * 2);
  }
  glow(110, 150, 840, [flare, light, sky, dark + '00']);
  glow(1150, 1830, 855, [flare, light, sky, dark + '00']);

  glow(-125, 840, 580, ['#84dfff55', sky + '66', dark + '00']);
  glow(1160, 840, 610, ['#aca1cd55', sky + '55', dark + '00']);
  // One small tile of grain keeps the canvas work bounded on phones.
  const tile = document.createElement('canvas');
  tile.width = tile.height = 192;
  const pen = tile.getContext('2d')!;
  const noise = pen.createImageData(192, 192);
  for (let i = 0; i < noise.data.length; i += 4) {
    noise.data.fill(random() < 0.5 ? 0 : 255, i, i + 3);
    noise.data[i + 3] = random() * 26;
  }
  pen.putImageData(noise, 0, 0);
  c.fillStyle = c.createPattern(tile, 'repeat')!;
  c.fillRect(0, 0, 1080, 1920);
  for (let i = 0; i < 1050; i++) {
    const x = random() * 1080,
      y = random() * 1920;
    if (x > 85 && x < 995 && y > 406 && y < 1510) continue;
    c.fillStyle = 'rgba(255,245,235,' + random() * 0.8 + ')';
    c.beginPath();
    c.arc(x, y, 0.5 + random() * 2, 0, tau);
    c.fill();
  }
  c.fillStyle = '#fff1dc';
  for (const [x, y, r] of [
    [122, 265, 21],
    [901, 1594, 26],
    [175, 1674, 14],
    [942, 301, 13],
  ])
    spark(c, x, y, r);
  for (const [x, y] of [
    [105, 488],
    [930, 1070],
    [215, 1700],
    [800, 250],
  ]) {
    const trail = c.createLinearGradient(x, y, x + 160, y - 190);
    trail.addColorStop(0, '#fff7ed');
    trail.addColorStop(1, '#fff7ed00');
    c.fillStyle = trail;
    c.beginPath();
    c.moveTo(x - 2, y);
    c.lineTo(x + 160, y - 190);
    c.lineTo(x + 2, y);
    c.fill();
    spark(c, x, y, 16);
  }
}

// Draw the already mounted artwork. Sharing must never trigger a request
// for an image that identifies the reader's chosen contact.
async function photograph(c: Pen, art: (typeof scenes)[keyof typeof scenes]) {
  if (!Object.values(scenes).includes(art)) throw new Error('Unknown scene');
  const img = document.querySelector<HTMLImageElement>('.focus-scene img[src="' + sceneUrl(art) + '"]');
  if (!img) throw new Error('Missing scene');
  await img.decode();
  c.fillStyle = '#07080b';
  c.fillRect(0, 0, 1080, 1920);
  const scale = Math.max(1080 / img.naturalWidth, 790 / img.naturalHeight);
  const w = img.naturalWidth * scale,
    h = img.naturalHeight * scale;
  c.drawImage(img, 1080 - w, (790 - h) / 2, w, h);
  if (art === scenes.Sun) {
    c.save();
    c.globalCompositeOperation = 'multiply';
    c.fillStyle = solarTint;
    c.fillRect(0, 0, 1080, 790);
    c.restore();
  }
  const fade = c.createLinearGradient(0, 0, 0, 790);
  fade.addColorStop(0, '#07080b77');
  fade.addColorStop(0.5, '#07080b00');
  fade.addColorStop(1, '#07080b');
  c.fillStyle = fade;
  c.fillRect(0, 0, 1080, 790);
  c.fillStyle = '#07080b';
  c.fillRect(0, 790, 1080, 1130);
}

// Choose balanced line breaks, even when the last word would fit alone.
function wrap(c: Pen, text: string, width: number) {
  const words = text.split(' ');
  const lines: string[][] = Array.from({ length: words.length + 1 }, () => []);
  const cost = [0];
  for (let i = 1; i <= words.length; i++) {
    cost[i] = Infinity;
    for (let j = i - 1; j >= 0; j--) {
      const line = words.slice(j, i).join(' ');
      const remaining = width - c.measureText(line).width;
      if (remaining < 0 && j < i - 1) break;
      const score = cost[j] + remaining ** 2;
      if (score < cost[i]) {
        cost[i] = score;
        lines[i] = [...lines[j], line];
      }
    }
  }
  return lines[words.length];
}

function verse(c: Pen, text: string, y: number, size: number, height: number, italic = false) {
  let lines: string[];
  do {
    c.font = (italic ? 'italic ' : '') + size + 'px ' + serif;
    lines = wrap(c, text, 870);
    if (lines.length * size * 1.03 <= height) break;
    size -= 2;
  } while (size > 40);
  c.fillStyle = italic ? '#ffdfba' : '#fff8ef';
  lines.forEach((line, i) =>
    c.fillText(line, 540, y + (i - (lines.length - 1) / 2) * size * 1.03 + size * 0.26),
  );
}

// The three glyphs follow the order of the story, including partial charts.
function emblem(c: Pen, placement: string, y: number) {
  c.save();
  c.translate(540, y);
  c.strokeStyle = '#ffe8bd';
  c.fillStyle = '#ffe8bd';
  c.lineWidth = 3;
  c.lineCap = 'round';
  c.beginPath();
  if (placement === 'Rising') {
    c.arc(0, 9, 17, Math.PI, tau);
    c.moveTo(-32, 9);
    c.lineTo(32, 9);
    c.moveTo(-16, 17);
    c.lineTo(16, 17);
    for (let i = 1; i <= 5; i++) {
      const a = (Math.PI * i) / 6;
      c.moveTo(24 * Math.cos(a), 9 - 24 * Math.sin(a));
      c.lineTo(33 * Math.cos(a), 9 - 33 * Math.sin(a));
    }
  } else if (placement === 'Sun') {
    c.arc(0, 0, 15, 0, tau);
    for (let i = 0; i < 12; i++) {
      c.rotate(tau / 12);
      c.moveTo(22, 0);
      c.lineTo(i % 3 ? 27 : 34, 0);
    }
  } else {
    c.arc(0, 0, 23, 0.45, 4.6);
    c.bezierCurveTo(-16, -6, 1, 15, 23 * Math.cos(0.45), 23 * Math.sin(0.45));
  }
  c.stroke();
  if (placement === 'Moon') spark(c, 13, -12, 12);
  for (const direction of [-1, 1]) {
    c.fillRect(55 * direction, -0.75, 65 * direction, 1.5);
    spark(c, 134 * direction, 0, 8);
  }
  c.restore();
}

function label(c: Pen, text: string, y: number) {
  c.save();
  c.font = (text.includes('·') ? '600 32px ' : '600 36px ') + sans;

  c.fillStyle = '#fff0df';
  c.letterSpacing = '4px';
  c.fillText(text.toUpperCase(), 540, y, 920);
  c.restore();
}

export async function storyFile(story: Story) {
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1920;
  const c = canvas.getContext('2d')!;
  await Promise.all([
    prepareShareBrandLockup(44),
    document.fonts.load('italic 72px ' + serif),
    document.fonts.load('600 32px ' + sans),
  ]).catch(() => undefined);

  c.textAlign = 'center';
  if ('date' in story) {
    const date = new Date(story.date + 'T12:00:00Z').toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      timeZone: 'UTC',
    });
    await photograph(c, story.art);
    c.fillStyle = '#b6d6eb';
    c.font = '500 44px ' + sans;
    c.fillText(date + '  ·  ' + story.aspect, 540, 772, 924);
    verse(c, story.title, 995, 121, 315);
    verse(c, story.line, 1310, 71, 270, true);
  } else {
    sky(c, story);
    const rows = portrait(story.signs);
    rows.forEach(({ placement, label: name, line }, i) => {
      const y = 842 + (i - (rows.length - 1) / 2) * 348;
      emblem(c, placement, y - 75);
      label(c, name, y);
      verse(c, line, y + 118, 80, 196);
    });
  }
  c.textAlign = 'left';
  const fontSize = 46;
  drawShareBrandLockup(c, null, {
    wordmarkX: 540 + shareBrandLockupWidth(c, fontSize) / 2,
    centerY: 'date' in story ? 1600 : 1490,
    iconSize: 92,
    fontSize,
    front: 'signs' in story ? story.signs.find((s) => s.label === 'Sun')?.slug : story.sun,
  });
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject()), 'image/png'),
  );
  return new File([blob], 'zodiacs-card.png', { type: 'image/png' });
}
