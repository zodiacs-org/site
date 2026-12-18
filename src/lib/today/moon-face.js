/**
 * Lights the face of the Moon (public/assets/moon/face.webp, made by
 * scripts/build-moon-face.mjs) for any day of the month. The page is built
 * with its own day's Moon already lit by this code (src/pages/today/moon.webp.ts),
 * and the browser runs the same code as a finger turns the days, so the first
 * picture and the moving one are the same Moon.
 *
 * Today fetches this file only once the page is at rest or a finger comes
 * down on the Moon (src/components/TodayMoon.astro), so none of it is in the
 * page's first scripts. Plain JavaScript with no imports, because Vite serves
 * the file as it is.
 */

/** Three grey squares of this many pixels, one above the other: brightness, lean to the right, lean up. */
export const FACE_SIZE = 640;
export const FACE_URL = '/assets/moon/face.webp';

/** The light comes a little from above, as it does on a northern evening. */
const TILT = -0.24;
const RAD = Math.PI / 180;

/** @param {number} from @param {number} to @param {number} value */
const step = (from, to, value) => {
  const part = Math.max(0, Math.min(1, (value - from) / (to - from)));
  return part * part * (3 - 2 * part);
};
/** The last touch on every brightness, looked up by the thousandth. */
const BEND = Float32Array.from({ length: 1101 }, (_, i) => (i / 1000) ** 0.92);

/**
 * The share of the disc that is lit, 0 to 1.
 * @param {number} elongation 0 at new Moon, 180 at full
 */
export const litShare = (elongation) => (1 - Math.cos(elongation * RAD)) / 2;

/**
 * The shorter way round from one angle to another, so the Moon never runs backwards over the new Moon.
 * @param {number} from
 * @param {number} to
 */
export const turnTo = (from, to) => ((to - from + 540) % 360) - 180;

/**
 * The painter for a square picture, the face's own size or, with `shrink` 2,
 * half of it: it writes the Moon at an elongation into an RGBA buffer.
 * @param {ArrayLike<number>} grey the face's values, 0 to 255
 * @param {number} stride how far apart they are
 * @param {1 | 2} shrink
 * @returns {(into: Uint8ClampedArray, elongation: number) => void}
 */
export function moonPainter(grey, stride, shrink = 1) {
  const size = FACE_SIZE / shrink;
  const unit = 2 / size;

  // Each ground's colour in full light, and by the light the Earth sends to the dark side.
  const inks = Float32Array.from({ length: 256 * 6 }, (_, i) => {
    const ground = Math.floor(i / 6) / 255;
    const bright = 0.16 + 1.02 * ground ** 1.55;
    const channel = i % 6;
    if (channel > 2) return 255 * ([0.42, 0.5, 0.66][channel - 3] * bright * 0.045) ** 0.92;
    const cool = [0.8, 0.83, 0.9][channel];
    return 255 * ((cool + ([1, 0.972, 0.915][channel] - cool) * step(0.25, 0.8, ground)) * bright * 0.98) ** 0.92;
  });

  // What does not change with the light: each pixel's place on the ball and how the ground leans there.
  const room = Math.ceil(size * size * 0.8);
  const at = new Uint32Array(room);
  const ink = new Uint16Array(room);
  const rim = new Uint8ClampedArray(room);
  const [px, py, pz, gx, gy] = Array.from({ length: 5 }, () => new Float32Array(room));
  let count = 0;
  for (let y = 0; y < size; y += 1) {
    const v = 1 - (y + 0.5) * unit;
    const reach = Math.sqrt(Math.max(0, (1 + unit) ** 2 - v * v)) / unit;
    for (let x = Math.max(0, Math.floor(size / 2 - reach)); x < Math.min(size, size / 2 + reach); x += 1) {
      const u = (x + 0.5) * unit - 1;
      const r = Math.sqrt(u * u + v * v);
      const z = Math.sqrt(Math.max(0, 1 - r * r));
      const lean = step(0.12, 0.46, z) / 127.5;
      const sums = [0, 0, 0];
      for (let square = 0; square < 3; square += 1) {
        const from = ((square * FACE_SIZE + y * shrink) * FACE_SIZE + x * shrink) * stride;
        sums[square] = shrink === 1 ? grey[from]
          : (grey[from] + grey[from + stride] + grey[from + FACE_SIZE * stride] + grey[from + (FACE_SIZE + 1) * stride]) / 4;
      }
      at[count] = (y * size + x) * 4;
      ink[count] = Math.round(sums[0]) * 6;
      rim[count] = 255 * (1 - step(1 - unit, 1 + 0.4 * unit, r));
      px[count] = u;
      py[count] = v;
      pz[count] = z;
      gx[count] = (sums[1] - 127.5) * lean;
      gy[count] = (sums[2] - 127.5) * lean;
      count += 1;
    }
  }

  return (into, elongation) => {
    const across = Math.sin(elongation * RAD);
    const sx = across * Math.cos(TILT);
    const sy = across * Math.sin(TILT);
    const sz = -Math.cos(elongation * RAD);
    // Near the new Moon the Earth lights the dark side most, so it can just be seen.
    const earth = 1 + 1.3 * (1 - litShare(elongation)) ** 2;
    for (let k = 0; k < count; k += 1) {
      const flat = px[k] * sx + py[k] * sy + pz[k] * sz;
      let light = 0;
      let day = 0;
      if (flat > -0.13) {
        // Ups and downs show where the light is low, and never on the rim.
        const relief = flat < 0.05 ? 0.5 : flat > 0.6 ? 0.08 : 0.5 - 0.42 * step(0.05, 0.6, flat);
        const dx = gx[k] * relief;
        const dy = gy[k] * relief;
        const slope = (flat + dx * sx + dy * sy) / Math.sqrt(1 + 2 * (px[k] * dx + py[k] * dy) + dx * dx + dy * dy);
        day = step(-0.015, 0.15, flat + (slope - flat) * 0.8) * step(-0.13, -0.03, flat);
        if (slope > 0) light = BEND[Math.min(1060, 2000 * slope / (slope + Math.max(pz[k], 0.12)) | 0)] * BEND[day * 1000 | 0];
      }
      const night = (1 - day) * (0.35 + 0.65 * pz[k]) * earth;
      const i = ink[k];
      const to = at[k];
      into[to] = inks[i] * light + inks[i + 3] * night;
      into[to + 1] = inks[i + 1] * light + inks[i + 4] * night;
      into[to + 2] = inks[i + 2] * light + inks[i + 5] * night;
      into[to + 3] = rim[k];
    }
  };
}

/**
 * The Moon on a canvas of the page. The face is fetched when the page is at
 * rest and read when a first finger asks, since reading it takes a moment.
 * Drawn at half size while it turns, whole at rest.
 * @param {HTMLCanvasElement} canvas
 */
export function moonOn(canvas) {
  /** @type {Promise<HTMLImageElement> | undefined} */
  let face;
  /** @type {Uint8ClampedArray | undefined} */
  let grey;
  /** @type {Record<number, { paint: ReturnType<typeof moonPainter>, image: ImageData }>} */
  const painters = {};
  const fetchFace = () => (face ??= new Promise((done, fail) => {
    const image = new Image();
    image.onload = () => done(image);
    image.onerror = () => { face = undefined; fail(new Error('moon-face: the face was not fetched')); };
    image.src = FACE_URL;
  }));
  return {
    fetchFace,
    async readFace() {
      if (grey) return;
      const image = await fetchFace();
      const sheet = document.createElement('canvas');
      sheet.width = FACE_SIZE;
      sheet.height = FACE_SIZE * 3;
      const context = /** @type {CanvasRenderingContext2D} */ (sheet.getContext('2d', { willReadFrequently: true }));
      context.drawImage(image, 0, 0);
      grey ??= context.getImageData(0, 0, sheet.width, sheet.height).data;
    },
    /**
     * Draws the Moon between two days; false while the face has not been read.
     * @param {number} from the elongation of the day before
     * @param {number} to the elongation of the day after
     * @param {number} part how far between them, 0 to 1
     * @param {1 | 2} shrink
     */
    draw(from, to, part, shrink) {
      if (!grey) return false;
      const size = FACE_SIZE / shrink;
      const painter = painters[shrink] ??= { paint: moonPainter(grey, 4, shrink), image: new ImageData(size, size) };
      painter.paint(painter.image.data, from + turnTo(from, to) * part);
      if (canvas.width !== size) canvas.width = canvas.height = size;
      /** @type {CanvasRenderingContext2D} */ (canvas.getContext('2d')).putImageData(painter.image, 0, 0);
      return true;
    },
  };
}
