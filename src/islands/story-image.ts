import { drawShareBrandLockup, prepareShareBrandLockup, shareBrandLockupWidth } from '../lib/share-card-brand';
import { decodedSignIcon } from '../lib/sign-icon';
import { portrait, type CardSign } from './portrait';

// A small allowlist for a public image. No chart, name, photo or birth data.
export type StoryStyle = 'note' | 'moonrise';
type DailyStory = { date: string; line: string; placements: CardSign[]; approximate?: boolean };
export type Story = DailyStory | { signs: CardSign[] };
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

// These two assets depend only on the selected design. No chart details
// enter a URL. Both photographs paint at their native pixel dimensions.
async function dailyCard(c: Pen, story: DailyStory, style: StoryStyle) {
  const photo = new Image();
  photo.src = style === 'note' ? '/assets/art/moon-crescent-1200.webp' : '/assets/art/full-moon-1200.webp';
  const [, icons] = await Promise.all([
    photo.decode(),
    Promise.all(story.placements.map((p) => decodedSignIcon(128, p.slug))),
  ]);
  const date = new Date(story.date + 'T12:00:00Z');
  const weekday = date.toLocaleDateString('en-US', { weekday: 'long', timeZone: 'UTC' });
  const month = date.toLocaleDateString('en-US', { month: 'long', timeZone: 'UTC' });
  const white = '#fff7ea',
    peach = '#ffc494',
    ink = '#262335',
    blue = '#2e4b92';
  let seed = 7331;
  function star(x: number, y: number, r: number, color = white) {
    c.fillStyle = color;
    spark(c, x, y, r);
  }
  function random() {
    return (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  }
  function wash(clr: Pen['fillStyle'], x = 0, y = 0, w = 1080, h = 1920) {
    c.fillStyle = clr;
    c.fillRect(x, y, w, h);
  }
  function grad(a: number, b: number, ...stops: [number, string][]) {
    const g = c.createLinearGradient(0, a, 0, b);
    for (const [t, v] of stops) g.addColorStop(t, v);
    return g;
  }
  function glow(x: number, y: number, r: number, color: string) {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, color.slice(0, 7) + '00');
    wash(g, x - r, y - r, r * 2, r * 2);
  }
  function circle(x: number, y: number, r: number, col: string) {
    c.fillStyle = col;
    c.beginPath();
    c.arc(x, y, r, 0, tau);
    c.fill();
  }
  function stars(n: number, h = 1920) {
    for (let i = 0; i < n; i++) {
      const x = random() * 1080,
        y = random() * h,
        r = random() ** 4 * 2 + 0.4;
      circle(x, y, r, 'rgba(255,252,243,' + (random() * 0.75 + 0.08) + ')');
    }
  }
  function grain(alpha: number) {
    const t = document.createElement('canvas');
    t.width = 384;
    t.height = 384;
    const p = t.getContext('2d')!,
      pixels = p.createImageData(t.width, t.height);
    for (let i = 0; i < pixels.data.length; i += 4) {
      const v = random() < 0.52 ? 0 : 255;
      pixels.data.fill(v, i, i + 3);
      pixels.data[i + 3] = random() * alpha;
    }
    p.putImageData(pixels, 0, 0);
    wash(c.createPattern(t, 'repeat')!);
  }

  // Keep the two time spans together in comparison lines. For every other
  // reading balance the words first, then fit the actual italic final line.
  function message(paper: boolean) {
    const max = paper ? 789 : 881;
    const comparison = story.line.match(/^(.+?) (\d+ minutes) (.+?) (than ask a) (.+)$/);
    let size = paper ? 89 : 110;
    let lines: string[];
    let metrics: { font: string; spacing: string; width: number; color: string; step: number }[];
    let height: number;
    do {
      c.font = size + 'px ' + serif;
      lines = comparison ? comparison.slice(1) : wrap(c, story.line, max);
      metrics = lines.map((line, i) => {
        const last = i === lines.length - 1;
        const accent = !!comparison && i === 1;
        const italic = accent || last;
        const scale = accent ? (paper ? 113 / 89 : 177 / 110) : last ? (paper ? 94 / 89 : 111 / 110) : 1;
        const px = Math.round(size * scale);
        const font = (italic ? 'italic ' : '') + px + 'px ' + serif;
        const spacing = (accent && !paper ? '-5' : italic || !paper ? '-2' : '-1') + 'px';
        c.font = font;
        c.letterSpacing = spacing;
        const width = c.measureText(line).width;
        return {
          font,
          spacing,
          width,
          color: paper ? (italic ? blue : ink) : last ? '#ffe0b7' : accent ? peach : white,
          step: px * 1.065,
        };
      });
      height = metrics.reduce((sum, m) => sum + m.step, 0);
      if (metrics.every((m) => m.width <= max) && height <= (paper ? 507 : 685)) break;
      size -= 2;
    } while (size >= 40);
    let top = (paper ? 880 : 722) - height / 2;
    const rhythm = paper ? [715, 811, 904, 992, 1096] : [490, 650, 780, 892, 1019];
    for (const [i, m] of metrics.entries()) {
      c.font = m.font;
      c.letterSpacing = m.spacing;
      c.fillStyle = m.color;
      const y = comparison ? rhythm[i] : top + m.step * 0.79;
      c.fillText(lines[i], 540, y, max);
      top += m.step;
      if (paper && i === lines.length - 1) {
        const r = Math.min(m.width * 0.47, 359);
        c.strokeStyle = blue;
        c.lineCap = 'round';
        c.lineWidth = 5;
        c.beginPath();
        c.moveTo(540 - r, y + 59);
        c.quadraticCurveTo(443, y + 27, 540 + r, y + 52);
        c.stroke();
      }
    }
    c.letterSpacing = '0px';
  }
  function horizon() {
    wash(grad(0, 1920, [0, '#070a18'], [0.33, '#132440'], [0.58, '#31527a'], [0.8, '#0f1322'], [1, '#060812']));
    glow(850, 1170, 515, '#ecc4aa77');
    glow(90, 870, 800, '#57447688');
    stars(1160, 1370);

    glow(540, 1170, 537, '#ffd2be51');
    wash(grad(510, 1140, [0, '#080a1400'], [0.75, '#0e14317e'], [1, '#080a1400']));
    const orb = document.createElement('canvas');
    orb.width = 1080;
    orb.height = 380;
    const ctx = orb.getContext('2d')!;
    ctx.save();
    ctx.translate(540, 47);
    ctx.rotate(Math.PI / 2);
    ctx.drawImage(photo, -520, -402);
    ctx.restore();
    ctx.globalCompositeOperation = 'destination-in';
    const side = ctx.createLinearGradient(134, 0, 945, 0);
    side.addColorStop(0, '#0000');
    side.addColorStop(0.12, '#000');
    side.addColorStop(0.88, '#000');
    side.addColorStop(1, '#0000');
    ctx.fillStyle = side;
    ctx.fillRect(0, 0, 1080, 380);
    ctx.fillStyle = grad(0, 370, [0, '#0000'], [0.06, '#000'], [0.26, '#000'], [1, '#0000']);
    ctx.fillRect(0, 0, 1080, 380);
    c.save();
    c.globalCompositeOperation = 'screen';
    c.drawImage(orb, 0, 1060);
    c.restore();
    wash(grad(1120, 1480, [0, '#080a1400'], [0.68, '#070e1dca'], [1, '#070c17']));
    star(797, 1119, 25);
    star(285, 1092, 14);
    star(174, 790, 10);
    c.save();
    c.translate(873, 330);
    c.rotate(-0.78);
    const streak = c.createLinearGradient(0, 0, 225, 0);
    streak.addColorStop(0, white);
    streak.addColorStop(1, '#fff7ea00');
    c.fillStyle = streak;
    c.beginPath();
    c.moveTo(0, 2.8);
    c.lineTo(228, 0);
    c.lineTo(0, -2.8);
    c.fill();
    c.restore();
    star(873, 330, 17);
    grain(13);

    star(129, 357, 24);
    star(878, 814, 20);
    star(843, 169, 14);
    const day = weekday.toUpperCase();
    const shortDate = date.getUTCDate() + ' ' + month.slice(0, 3).toUpperCase();
    c.save();
    c.font = '600 31px ' + sans;
    c.letterSpacing = '5px';
    const center = 540 + (c.measureText(day).width - c.measureText(shortDate).width) / 2;
    c.fillStyle = white;
    c.textAlign = 'right';
    c.fillText(day, center - 40, 287);
    c.textAlign = 'left';
    c.fillText(shortDate, center + 40, 287);
    c.restore();
    star(center, 274, 20, peach);
    message(false);
  }
  function note() {
    wash('#090e19');
    c.drawImage(photo, -120, 0);
    wash(grad(280, 805, [0, '#090e1900'], [0.6, '#090e19ae'], [1, '#090e19']));
    stars(660);
    glow(60, 1490, 800, '#4e55716a');
    star(132, 290, 39);
    star(204, 192, 14);
    star(927, 1433, 22);
    c.save();
    c.translate(540, 850);
    c.rotate(-0.055);
    c.translate(-540, -850);
    const edge = new Path2D();
    edge.moveTo(88, 415);
    for (let i = 88; i <= 992; i += 4) edge.lineTo(i, 415 + random() * 7 + Math.sin(i / 86) * 6);
    for (let i = 992; i >= 88; i -= 4) edge.lineTo(i, 1289 + random() * 12 + Math.sin(i / 51) * 6);
    edge.closePath();
    c.shadowColor = '#02040aab';
    c.shadowBlur = 54;
    c.shadowOffsetY = 30;
    c.fillStyle = '#ffefd9';
    c.fill(edge);
    c.shadowBlur = 0;
    c.shadowOffsetY = 0;
    c.shadowColor = 'transparent';
    c.clip(edge);

    wash(grad(415, 1300, [0, '#fff3dc'], [0.75, '#f6e5cb'], [1, '#e9d6bb']));
    grain(21);

    c.font = 'italic 48px ' + serif;
    c.fillStyle = blue;
    c.fillText(weekday + ', ' + date.getUTCDate() + ' ' + month, 540, 544);
    wash('#48302144', 162, 597, 756, 2);
    message(true);
    star(539, 1214, 30, blue);
    star(482, 1214, 12, blue);
    star(596, 1214, 12, blue);
    c.restore();
    grain(9);
  }

  c.save();
  if (style === 'note') note();
  else horizon();
  const y = style === 'note' ? 1436 : 1415;
  c.font = '500 37px ' + sans;
  c.letterSpacing = '1px';
  c.fillStyle = white;
  icons.forEach((icon, index) => {
    const x = 540 + (index - (icons.length - 1) / 2) * 245;
    c.drawImage(icon, x - 42, y - 42, 84, 84);
    c.fillText(story.placements[index].label, x, y + 93);
  });
  if (story.approximate) {
    c.font = '500 34px ' + sans;
    c.fillStyle = '#d9e3f4';
    c.fillText('Approximate reading · reference time', 540, y + 157);
  }
  c.restore();
}

// The 128px pastel disc is drawn at 100px in the exported PNG.
function emblem(c: Pen, icon: HTMLImageElement, y: number) {
  c.save();
  c.translate(540, y);
  c.drawImage(icon, -50, -50, 100, 100);
  c.fillStyle = '#b6d6eb';
  for (const direction of [-1, 1]) {
    c.fillRect(70 * direction, -1, 58 * direction, 2);
    spark(c, 142 * direction, 0, 8);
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

export async function storyFile(story: Story, style: StoryStyle = 'note') {
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1920;
  const c = canvas.getContext('2d')!;
  c.imageSmoothingQuality = 'high';
  await Promise.all([
    prepareShareBrandLockup(44),
    document.fonts.load('italic 72px ' + serif),
    document.fonts.load('600 32px ' + sans),
  ]).catch(() => undefined);

  c.textAlign = 'center';
  if ('date' in story) {
    await dailyCard(c, story, style);
  } else {
    sky(c, story);
    const rows = portrait(story.signs);
    const icons = await Promise.all(
      rows.map(({ placement }) => {
        const sign = story.signs.find((item) => item.label === placement)!;
        return decodedSignIcon(128, sign.slug);
      }),
    );
    rows.forEach(({ label: name, line }, i) => {
      const y = 842 + (i - (rows.length - 1) / 2) * 378;
      emblem(c, icons[i], y - 98);
      label(c, name, y);
      verse(c, line, y + 112, 78, 186);
    });
  }
  c.textAlign = 'left';
  const fontSize = 'date' in story ? 41 : 46;
  drawShareBrandLockup(c, null, {
    wordmarkX: 540 + shareBrandLockupWidth(c, fontSize) / 2,
    centerY: 'date' in story ? (style === 'note' ? 1660 : 1640) : 1540,
    iconSize: 92,
    fontSize,
    front: ('signs' in story ? story.signs : story.placements).find((s) => s.label === 'Sun')?.slug,
  });
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject()), 'image/png'),
  );
  return new File([blob], 'zodiacs-card.png', { type: 'image/png' });
}
