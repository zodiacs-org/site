import { signIcon } from '../lib/sign-icon';
import { editionArt } from './today/focus';

// Only public edition copy, or coarse sign labels. Never serialize the
// chart, profile name, photo, location, birth date, time, degrees or token.
export type Story = { date: string; page: number; title: string; line: string } |
  { signs: { label: string; name: string; slug: string; hue: string }[] };

async function image(src: string) {
  const img = new Image();
  img.src = src;
  await img.decode();
  return img;
}

export async function storyFile(story: Story) {
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1920;
  const c = canvas.getContext('2d')!;
  const serif = getComputedStyle(document.documentElement).getPropertyValue('--font-serif') || 'Georgia, serif';
  const ink = '#f2f3f7';
  c.fillStyle = '#080a0f';
  c.fillRect(0, 0, 1080, 1920);
  await document.fonts.ready;
  function lines(copy: string, y: number, font: string, step: number) {
    c.fillStyle = ink;
    c.font = font;
    let line = '';
    for (const word of copy.split(' ')) {
      if (line && c.measureText(line + ' ' + word).width > 845) {
        c.fillText(line, 100, y);
        y += step;
        line = '';
      }
      line += (line ? ' ' : '') + word;
    }
    c.fillText(line, 100, y);
    return y;
  }
  if ('date' in story) {
    const img = await image(editionArt(story.date, story.page));
    const scale = Math.max(1080 / img.width, 940 / img.height);
    c.drawImage(img, 1080 - img.width * scale, 0, img.width * scale, img.height * scale);
    const fade = c.createLinearGradient(0, 570, 0, 950);
    fade.addColorStop(0, 'rgba(8,10,15,0)');
    fade.addColorStop(1, '#080a0f');
    c.fillStyle = fade;
    c.fillRect(0, 570, 1080, 400);
    const date = new Date(story.date + 'T12:00:00Z').toLocaleDateString('en-US',{ month:'long', day:'numeric', year:'numeric', timeZone:'UTC' });
    lines(date, 888, '38px sans-serif', 48);
    const end = lines(story.title, 1060, '500 134px ' + serif, 127);
    lines(story.line, end + 116, '50px sans-serif', 68);
  } else {
    const icons = await Promise.all(story.signs.map(s => image(signIcon(128, s.slug))));
    c.strokeStyle = '#444650';
    c.lineWidth = 2;
    for (let i = 0; i < 6; i++) {
      c.beginPath();
      c.ellipse(540, 570, 640, 100 + i * 38, -.39, 0, Math.PI * 2);
      c.stroke();
    }
    icons.forEach((icon, i) => {
      const offset = i - (icons.length - 1) / 2;
      c.drawImage(icon, 415 + offset * 272, 445 - offset * 113, 250, 250);
    });
    lines(icons.length === 3 ? 'My big three' : 'My signs', 1040, '500 134px ' + serif, 132);
    story.signs.forEach(({label, name, hue}, i) => {
      c.fillStyle = hue;
      c.font = '44px sans-serif';
      c.fillText(label, 100, 1190 + 120 * i);
      c.textAlign = 'right';
      c.font = '500 80px ' + serif;
      c.fillText(name, 950, 1190 + 120 * i);
      c.textAlign = 'left';
    });
  }
  c.fillStyle = '#c3c8d3';
  c.font = '34px sans-serif';
  c.fillText('Z O D I A C S . O R G', 100, 1610);
  const blob = await new Promise<Blob>((resolve,reject) => canvas.toBlob(b => b ? resolve(b) : reject(), 'image/png'));
  return new File([blob], 'zodiacs-card.png', { type: 'image/png' });
}
