import { readFileSync } from 'node:fs';
import sharp from 'sharp';
import { beforeAll, describe, expect, it } from 'vitest';
import { FACE_SIZE, FACE_URL, FINE_SIZE, FINE_URL, litShare, moonPainter, turnTo } from './moon-face.js';

const HALF = FACE_SIZE / 2;
let face: Uint8Array;
let draw: (elongation: number) => Uint8ClampedArray;
const picture = (shrink: 1 | 2) => {
  const paint = moonPainter(face, 1, shrink);
  return (elongation: number) => {
    const rgba = new Uint8ClampedArray((FACE_SIZE / shrink) ** 2 * 4);
    paint(rgba, elongation);
    return rgba;
  };
};
/** Mean brightness of a square patch, from the middle of the disc in shares of its radius, up and right. */
const patch = (rgba: Uint8ClampedArray, right: number, up: number, size = FACE_SIZE) => {
  let sum = 0;
  let count = 0;
  const reach = size / 32;
  for (let dy = -reach; dy <= reach; dy += 1) {
    for (let dx = -reach; dx <= reach; dx += 1) {
      const at = (Math.round(size / 2 * (1 - up) + dy) * size + Math.round(size / 2 * (1 + right) + dx)) * 4;
      sum += rgba[at] + rgba[at + 1] + rgba[at + 2];
      count += 3;
    }
  }
  return sum / count;
};

beforeAll(async () => {
  const { data, info } = await sharp(readFileSync(`public${FACE_URL}`)).greyscale().raw().toBuffer({ resolveWithObject: true });
  expect([info.width, info.height, info.channels]).toEqual([FACE_SIZE, FACE_SIZE * 3, 1]);
  face = data;
  draw = picture(1);
});

describe('the face of the Moon', () => {
  it('knows how much of the disc is lit', () => {
    expect([0, 60, 90, 180, 270].map((angle) => Math.round(litShare(angle) * 100))).toEqual([0, 25, 50, 100, 50]);
  });

  it('turns over the new Moon the short way', () => {
    expect([turnTo(350, 2), turnTo(2, 350), turnTo(100, 112)]).toEqual([12, -12, 12]);
  });

  it('lights the right side as the Moon grows and the left as it fades', () => {
    const growing = draw(90);
    const fading = draw(270);
    expect(patch(growing, 0.6, 0)).toBeGreaterThan(8 * patch(growing, -0.6, 0));
    expect(patch(fading, -0.6, 0)).toBeGreaterThan(8 * patch(fading, 0.6, 0));
  });

  it('shows the whole disc at full Moon, and only just at new Moon', () => {
    const full = draw(180);
    const dark = draw(0);
    for (const [right, up] of [[0, 0], [0.6, 0], [-0.6, 0], [0, 0.6], [0, -0.6]]) {
      expect(patch(full, right, up)).toBeGreaterThan(60);
      expect(patch(dark, right, up)).toBeGreaterThan(6);
      expect(patch(dark, right, up)).toBeLessThan(40);
    }
  });

  it('draws a round disc with nothing outside it', () => {
    const full = draw(180);
    const alpha = (x: number, y: number) => full[(y * FACE_SIZE + x) * 4 + 3];
    expect([alpha(0, 0), alpha(FACE_SIZE - 1, 0), alpha(0, FACE_SIZE - 1), alpha(FACE_SIZE - 1, FACE_SIZE - 1)]).toEqual([0, 0, 0, 0]);
    expect([alpha(HALF, HALF), alpha(HALF, 4), alpha(4, HALF), alpha(FACE_SIZE - 5, HALF)]).toEqual([255, 255, 255, 255]);
  });

  it('is the same Moon in its fine face, whole and drawn smaller while it turns', async () => {
    const { data, info } = await sharp(readFileSync(`public${FINE_URL}`)).greyscale().raw().toBuffer({ resolveWithObject: true });
    expect([info.width, info.height, info.channels]).toEqual([FINE_SIZE, FINE_SIZE * 3, 1]);
    const whole = draw(130);
    for (const shrink of [1, 2, 4] as const) {
      const size = FINE_SIZE / shrink;
      const rgba = new Uint8ClampedArray(size ** 2 * 4);
      moonPainter(data, 1, shrink, FINE_SIZE)(rgba, 130);
      for (const [right, up] of [[0, 0], [0.5, 0.3], [-0.4, 0.3], [0.2, -0.6], [0.7, 0]]) {
        expect(Math.abs(patch(whole, right, up) - patch(rgba, right, up, size)), `${size}px at ${right}, ${up}`).toBeLessThan(6);
      }
    }
  });

  it('has fine ground on both sides, and is burnt out on neither', async () => {
    // How much neighbouring points differ, and how much of the ground is all white, in a square to the left and one to the right.
    const { data } = await sharp(readFileSync(`public${FINE_URL}`)).greyscale().raw().toBuffer({ resolveWithObject: true });
    const [left, right] = [-0.45, 0.62].map((across) => {
      let grain = 0;
      let white = 0;
      for (let y = 560; y < 720; y += 1) for (let x = 0; x < 160; x += 1) {
        const at = y * FINE_SIZE + Math.round((across + 1) * 640) - 80 + x;
        grain += Math.abs(data[at] - data[at + 3]);
        white += Number(data[at] > 252);
      }
      return { grain: grain / 25_600, white: white / 25_600 };
    });
    expect(right.grain).toBeGreaterThan(left.grain * 0.4);
    expect(Math.max(left.white, right.white)).toBeLessThan(0.05);
  });

  it('is the same Moon at half the size, which is drawn while it turns', () => {
    const small = picture(2);
    for (const elongation of [45, 105, 180, 300]) {
      const whole = draw(elongation);
      const half = small(elongation);
      for (const [right, up] of [[0, 0], [0.5, 0.3], [-0.5, 0.3], [0.2, -0.6]]) {
        expect(Math.abs(patch(whole, right, up) - patch(half, right, up, HALF))).toBeLessThan(4);
      }
    }
  });
});
