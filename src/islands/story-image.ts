import {
  drawShareBrandLockup,
  prepareShareBrandLockup,
  shareBrandLockupWidth,
} from '../lib/share-card-brand';
import { portrait, type CardSign } from './portrait';

// A small allowlist for a public image. No chart, name, photo or birth data.
export type Story =
  | { date: string; sun?: string; page: number; title: string; line: string; aspect: string }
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

function sky(c: Pen, story: Story) {
  const me = 'signs' in story;
  let seed = 927;
  const signature = me ? story.signs.map((s) => s.slug).join('/') : story.date + story.page;
  for (const char of signature) seed = (seed * 31 + char.charCodeAt(0)) >>> 0;
  const random = () => (seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296;
  const [dark, sky, light, flare] = me
    ? ['#10102b', '#3d3296', '#9881ff', '#ffd8f5']
    : [
        ['#190e21', '#6b1c46', '#ff6046', '#ffddb5'],
        ['#07162c', '#1c49aa', '#53b6f1', '#b0fff1'],
        ['#160f2d', '#672774', '#ec77a3', '#fff2c8'],
      ][story.page % 3];
  c.fillStyle = dark;
  c.fillRect(0, 0, 1080, 1920);
  function glow(x: number, y: number, r: number, colors: string[]) {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
    c.fillStyle = g;
    c.fillRect(x - r, y - r, r * 2, r * 2);
  }
  glow(me ? 110 : 780, 150, 840, [flare, light, sky, dark + '00']);
  glow(me ? 1150 : -90, 1830, 855, [flare, light, sky, dark + '00']);
  if (me) {
    glow(-125, 840, 580, ['#84e5ff99', sky + '66', dark + '00']);
    glow(1160, 840, 610, ['#e08ed2bb', sky + '55', dark + '00']);
  } else {
    glow(540, 562, 452, [flare, light, sky + '90', dark + '00']);
    const planet = c.createLinearGradient(440, 425, 620, 675);
    planet.addColorStop(0, '#ffefce');
    planet.addColorStop(0.36, light);
    planet.addColorStop(1, dark);
    c.fillStyle = planet;
    c.beginPath();
    c.arc(540, 560, 133, 0, tau);
    c.fill();
    // Reserve the rings for Saturn. Keep the visual tied to the reading.
    if (story.aspect.startsWith('Jupiter ')) {
      c.save();
      c.clip();
      c.translate(540,560);
      c.rotate(-0.2);
      for (const [y, height, alpha] of [[-75,9,0.14],[-42,24,0.29],[8,12,0.18],[34,20,0.24],[78,7,0.18]]) {
        c.fillStyle = dark;
        c.globalAlpha = alpha;
        c.fillRect(-140,y,280,height);
      }
      c.restore();
    }
    if (story.aspect.startsWith('Saturn ')) for (const radius of [268, 342]) {
      c.beginPath();
      c.ellipse(540, 560, radius, radius * 0.24, -0.3, 0, tau);
      c.strokeStyle = '#ffeacf90';
      c.lineWidth = 1.8;
      c.stroke();
    }
  }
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
    if (x > 85 && x < 995 && y > (me ? 406 : 700) && y < 1510) continue;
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
  if (!me) {
    spark(c, 788, 472, 34);
    spark(c, 257, 612, 18);
  } else {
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
  sky(c, story);
  c.textAlign = 'center';
  if ('date' in story) {
    const date = new Date(story.date + 'T12:00:00Z').toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      timeZone: 'UTC',
    });
    label(c, date + '   ·   ' + story.aspect, 762);
    verse(c, story.title, 992, 115, 348);
    verse(c, story.line, 1284, 70, 246, true);
  } else {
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
    centerY: 1490,
    iconSize: 92,
    fontSize,
    front: 'signs' in story ? story.signs.find((s) => s.label === 'Sun')?.slug : story.sun,
  });
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject()), 'image/png'),
  );
  return new File([blob], 'zodiacs-card.png', { type: 'image/png' });
}
