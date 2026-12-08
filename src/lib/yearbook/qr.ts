/**
 * A QR code encoder after ISO/IEC 18004:2015, small and dependency-free, for
 * the almanac's printed gift card (src/islands/Yearbook2027.tsx). It writes
 * byte mode (the text as UTF-8) at any of the four error correction levels
 * (the card uses M), versions 1 to 40: the data codewords with their
 * terminator and pad bytes, Reed-Solomon error correction over GF(256) block
 * by block, interleaved; the finder, separator, timing and alignment
 * patterns, the dark module, the format information (BCH 15,5) and from
 * version 7 the version information (BCH 18,6); and all eight data masks,
 * keeping the one the standard's four penalty rules score lowest. It draws
 * the symbol as one crisp SVG path inside the standard's four-module quiet
 * zone.
 *
 * It encodes whatever text it is given and knows nothing about the almanac:
 * what a gift card's code may hold is decided by src/lib/yearbook/gift-card.ts,
 * which only ever passes the almanac's address with a gift code after
 * #gift=, or #redeem.
 */

export type QrLevel = 'L' | 'M' | 'Q' | 'H';

export interface QrCode {
  /** 1 to 40. */
  readonly version: number;
  /** Modules per side, 17 + 4 × version, without the quiet zone. */
  readonly size: number;
  readonly level: QrLevel;
  /** The data mask in use, 0 to 7. */
  readonly mask: number;
  /** Row by row, size × size; 1 is a dark module. */
  readonly modules: Uint8Array;
}

export interface QrOptions {
  /** The error correction level, M unless given. */
  level?: QrLevel;
  /** The smallest and largest version to try, 1 and 40 unless given. */
  minVersion?: number;
  maxVersion?: number;
  /** A fixed data mask; otherwise the mask the penalty rules score lowest. */
  mask?: number;
}

/** The light margin around the symbol, in modules (ISO/IEC 18004, 6.3.8). */
export const QR_QUIET_ZONE = 4;

/** Each level's place in the tables below, and its two bits in the format information. */
const LEVELS: Readonly<Record<QrLevel, { index: number; bits: number }>> = {
  L: { index: 0, bits: 1 },
  M: { index: 1, bits: 0 },
  Q: { index: 2, bits: 3 },
  H: { index: 3, bits: 2 },
};

/** Error correction codewords per block, by level (L, M, Q, H) and version (ISO/IEC 18004, table 9). */
const EC_PER_BLOCK: readonly (readonly number[])[] = [
  [0, 7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28, 28, 28, 30, 30, 26, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
  [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26, 26, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28],
  [0, 13, 22, 18, 26, 18, 24, 18, 22, 20, 24, 28, 26, 24, 20, 30, 24, 28, 28, 26, 30, 28, 30, 30, 30, 30, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
  [0, 17, 28, 22, 16, 22, 28, 26, 26, 24, 28, 24, 28, 22, 24, 24, 30, 28, 28, 26, 28, 30, 24, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
];

/** Error correction blocks, by level and version (ISO/IEC 18004, table 9). */
const EC_BLOCKS: readonly (readonly number[])[] = [
  [0, 1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8, 8, 9, 9, 10, 12, 12, 12, 13, 14, 15, 16, 17, 18, 19, 19, 20, 21, 22, 24, 25],
  [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16, 17, 17, 18, 20, 21, 23, 25, 26, 28, 29, 31, 33, 35, 37, 38, 40, 43, 45, 47, 49],
  [0, 1, 1, 2, 2, 4, 4, 6, 6, 8, 8, 8, 10, 12, 16, 12, 17, 16, 18, 21, 20, 23, 23, 25, 27, 29, 34, 34, 35, 38, 40, 43, 45, 48, 51, 53, 56, 59, 62, 65, 68],
  [0, 1, 1, 2, 4, 4, 4, 5, 6, 8, 8, 11, 11, 16, 16, 18, 16, 19, 21, 25, 25, 25, 34, 30, 32, 35, 37, 40, 42, 45, 48, 51, 54, 57, 60, 63, 66, 70, 74, 77, 81],
];

// ── GF(256), on the QR code's primitive polynomial x^8 + x^4 + x^3 + x^2 + 1 ──

const EXP = new Uint8Array(512);
const LOG = new Uint8Array(256);
for (let i = 0, x = 1; i < 255; i += 1) {
  EXP[i] = x;
  LOG[x] = i;
  x <<= 1;
  if (x & 0x100) x ^= 0x11d;
}
for (let i = 255; i < 512; i += 1) EXP[i] = EXP[i - 255];

function gfMultiply(a: number, b: number): number {
  return a === 0 || b === 0 ? 0 : EXP[LOG[a] + LOG[b]];
}

/** α to the power n in GF(256). */
export function gfPower(n: number): number {
  return EXP[((n % 255) + 255) % 255];
}

/** The power of α a nonzero field element is. */
export function gfLog(value: number): number {
  if (!Number.isInteger(value) || value < 1 || value > 255) throw new RangeError('Only a nonzero byte has a logarithm.');
  return LOG[value];
}

const GENERATORS = new Map<number, Uint8Array>();

/**
 * The Reed-Solomon generator polynomial of a degree, highest power first:
 * (x - α^0)(x - α^1)…(x - α^(degree - 1)), whose leading coefficient is 1.
 */
export function rsGenerator(degree: number): Uint8Array {
  if (!Number.isInteger(degree) || degree < 1 || degree > 254) throw new RangeError('A generator degree is 1 to 254.');
  const cached = GENERATORS.get(degree);
  if (cached) return cached;
  let poly = Uint8Array.of(1);
  for (let i = 0; i < degree; i += 1) {
    const next = new Uint8Array(poly.length + 1);
    for (let k = 0; k < poly.length; k += 1) {
      next[k] ^= poly[k];
      next[k + 1] ^= gfMultiply(poly[k], EXP[i]);
    }
    poly = next;
  }
  GENERATORS.set(degree, poly);
  return poly;
}

/** A block's error correction codewords: the remainder of its data, times x^degree, divided by the generator. */
export function rsRemainder(data: ArrayLike<number>, degree: number): Uint8Array {
  const generator = rsGenerator(degree);
  const remainder = new Uint8Array(degree);
  for (let i = 0; i < data.length; i += 1) {
    const factor = data[i] ^ remainder[0];
    remainder.copyWithin(0, 1);
    remainder[degree - 1] = 0;
    if (factor !== 0) for (let j = 0; j < degree; j += 1) remainder[j] ^= gfMultiply(generator[j + 1], factor);
  }
  return remainder;
}

// ── Capacity ─────────────────────────────────────────────────────────────

function checkVersion(version: number): void {
  if (!Number.isInteger(version) || version < 1 || version > 40) throw new RangeError('A QR code version is 1 to 40.');
}

function levelOf(level: QrLevel): { index: number; bits: number } {
  const found = Object.prototype.hasOwnProperty.call(LEVELS, level) ? LEVELS[level] : undefined;
  if (!found) throw new RangeError('The error correction level is L, M, Q or H.');
  return found;
}

/** Modules per side of a version, without the quiet zone. */
export function qrSize(version: number): number {
  checkVersion(version);
  return 17 + 4 * version;
}

/** The modules left for codewords and remainder bits once the function patterns are drawn. */
export function rawDataModules(version: number): number {
  checkVersion(version);
  let modules = (16 * version + 128) * version + 64;
  if (version >= 2) {
    const align = Math.floor(version / 7) + 2;
    modules -= (25 * align - 10) * align - 55;
    if (version >= 7) modules -= 36;
  }
  return modules;
}

/** Data codewords of a version at a level: every codeword less the error correction. */
export function dataCodewordCount(version: number, level: QrLevel): number {
  const { index } = levelOf(level);
  return Math.floor(rawDataModules(version) / 8) - EC_PER_BLOCK[index][version] * EC_BLOCKS[index][version];
}

/** Bits of the byte mode character count: 8 to version 9, 16 from version 10. */
function countBits(version: number): number {
  return version <= 9 ? 8 : 16;
}

/** The most bytes byte mode holds at a version and level. */
export function byteCapacity(version: number, level: QrLevel): number {
  const bits = dataCodewordCount(version, level) * 8 - 4 - countBits(version);
  return Math.min(Math.floor(bits / 8), (1 << countBits(version)) - 1);
}

// ── Codewords ────────────────────────────────────────────────────────────

/**
 * The data codewords for a byte mode segment: the mode indicator 0100, the
 * byte count, the bytes, a terminator of up to four zero bits, zero bits to
 * the byte, then the pad bytes 11101100 and 00010001 in turn.
 */
export function qrDataCodewords(bytes: Uint8Array, version: number, level: QrLevel): Uint8Array {
  if (bytes.length > byteCapacity(version, level)) throw new RangeError('The text does not fit this version.');
  const capacity = dataCodewordCount(version, level) * 8;
  const bits: number[] = [];
  const push = (value: number, length: number) => {
    for (let i = length - 1; i >= 0; i -= 1) bits.push((value >>> i) & 1);
  };
  push(0b0100, 4);
  push(bytes.length, countBits(version));
  for (const byte of bytes) push(byte, 8);
  push(0, Math.min(4, capacity - bits.length));
  push(0, (8 - (bits.length % 8)) % 8);
  const out = new Uint8Array(capacity / 8);
  for (let i = 0; i < bits.length; i += 1) out[i >>> 3] |= bits[i] << (7 - (i & 7));
  for (let i = bits.length / 8, pad = 0xec; i < out.length; i += 1, pad ^= 0xec ^ 0x11) out[i] = pad;
  return out;
}

/**
 * Every codeword in the order it is placed: the data split into blocks (the
 * short blocks first), each block's error correction worked out, then the
 * data codewords interleaved block by block, then the error correction.
 */
export function qrCodewords(data: Uint8Array, version: number, level: QrLevel): Uint8Array {
  const { index } = levelOf(level);
  if (data.length !== dataCodewordCount(version, level)) throw new RangeError('The data codewords do not fill this version.');
  const blocks = EC_BLOCKS[index][version];
  const ecLength = EC_PER_BLOCK[index][version];
  const total = Math.floor(rawDataModules(version) / 8);
  const shortBlocks = blocks - (total % blocks);
  const shortLength = Math.floor(total / blocks) - ecLength;
  const split: { data: Uint8Array; ec: Uint8Array }[] = [];
  for (let block = 0, start = 0; block < blocks; block += 1) {
    const length = shortLength + (block < shortBlocks ? 0 : 1);
    const part = data.subarray(start, start + length);
    split.push({ data: part, ec: rsRemainder(part, ecLength) });
    start += length;
  }
  const out = new Uint8Array(total);
  let at = 0;
  for (let i = 0; i <= shortLength; i += 1) {
    for (const block of split) if (i < block.data.length) out[at++] = block.data[i];
  }
  for (let i = 0; i < ecLength; i += 1) {
    for (const block of split) out[at++] = block.ec[i];
  }
  return out;
}

// ── Format and version information ───────────────────────────────────────

/** The 15 format bits: the level and the mask, their BCH(15,5) check bits, and the mask 101010000010010. */
export function qrFormatBits(level: QrLevel, mask: number): number {
  if (!Number.isInteger(mask) || mask < 0 || mask > 7) throw new RangeError('A mask is 0 to 7.');
  const data = (levelOf(level).bits << 3) | mask;
  let remainder = data;
  for (let i = 0; i < 10; i += 1) remainder = (remainder << 1) ^ ((remainder >>> 9) * 0x537);
  return ((data << 10) | remainder) ^ 0x5412;
}

/** The 18 version bits of version 7 and later: the version and its BCH(18,6) check bits. */
export function qrVersionBits(version: number): number {
  checkVersion(version);
  if (version < 7) throw new RangeError('Only version 7 and later carry version information.');
  let remainder = version;
  for (let i = 0; i < 12; i += 1) remainder = (remainder << 1) ^ ((remainder >>> 11) * 0x1f25);
  return (version << 12) | remainder;
}

/** The row and column of each alignment pattern's centre (ISO/IEC 18004, annex E). */
export function alignmentPositions(version: number): number[] {
  checkVersion(version);
  if (version === 1) return [];
  const count = Math.floor(version / 7) + 2;
  const step = Math.floor((version * 8 + count * 3 + 5) / (count * 4 - 4)) * 2;
  const positions = [6];
  for (let at = qrSize(version) - 7; positions.length < count; at -= step) positions.splice(1, 0, at);
  return positions;
}

// ── The symbol ───────────────────────────────────────────────────────────

/** Whether a mask darkens the module at column x of row y (ISO/IEC 18004, table 10). */
function masked(mask: number, x: number, y: number): boolean {
  switch (mask) {
    case 0: return (x + y) % 2 === 0;
    case 1: return y % 2 === 0;
    case 2: return x % 3 === 0;
    case 3: return (x + y) % 3 === 0;
    case 4: return (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0;
    case 5: return ((x * y) % 2) + ((x * y) % 3) === 0;
    case 6: return (((x * y) % 2) + ((x * y) % 3)) % 2 === 0;
    default: return (((x + y) % 2) + ((x * y) % 3)) % 2 === 0;
  }
}

class Matrix {
  readonly size: number;
  readonly modules: Uint8Array;
  /** 1 where a function pattern sits, which data and masks never touch. */
  readonly reserved: Uint8Array;

  constructor(size: number) {
    this.size = size;
    this.modules = new Uint8Array(size * size);
    this.reserved = new Uint8Array(size * size);
  }

  fixed(x: number, y: number, dark: boolean): void {
    this.modules[y * this.size + x] = dark ? 1 : 0;
    this.reserved[y * this.size + x] = 1;
  }
}

function drawFormat(matrix: Matrix, bits: number): void {
  const { size } = matrix;
  const bit = (i: number) => ((bits >>> i) & 1) === 1;
  // Beside the top left finder: bits 0 to 7 down column 8 (skipping the timing row), 8 to 14 along row 8.
  for (let i = 0; i <= 5; i += 1) matrix.fixed(8, i, bit(i));
  matrix.fixed(8, 7, bit(6));
  matrix.fixed(8, 8, bit(7));
  matrix.fixed(7, 8, bit(8));
  for (let i = 9; i < 15; i += 1) matrix.fixed(14 - i, 8, bit(i));
  // The second copy: bits 0 to 7 along row 8 under the top right finder, 8 to 14 down column 8 beside the bottom left.
  for (let i = 0; i < 8; i += 1) matrix.fixed(size - 1 - i, 8, bit(i));
  for (let i = 8; i < 15; i += 1) matrix.fixed(8, size - 15 + i, bit(i));
  // The dark module, always dark.
  matrix.fixed(8, size - 8, true);
}

function drawFunctionPatterns(matrix: Matrix, version: number): void {
  const { size } = matrix;
  for (let i = 0; i < size; i += 1) {
    matrix.fixed(6, i, i % 2 === 0);
    matrix.fixed(i, 6, i % 2 === 0);
  }
  // Each finder with its light separator: rings at distance 2 and 4 from the centre are light.
  for (const [cx, cy] of [[3, 3], [size - 4, 3], [3, size - 4]]) {
    for (let dy = -4; dy <= 4; dy += 1) {
      for (let dx = -4; dx <= 4; dx += 1) {
        const x = cx + dx;
        const y = cy + dy;
        if (x < 0 || y < 0 || x >= size || y >= size) continue;
        const ring = Math.max(Math.abs(dx), Math.abs(dy));
        matrix.fixed(x, y, ring !== 2 && ring !== 4);
      }
    }
  }
  const positions = alignmentPositions(version);
  const last = positions.length - 1;
  positions.forEach((cy, i) => positions.forEach((cx, j) => {
    // None where a finder sits.
    if ((i === 0 && j === 0) || (i === 0 && j === last) || (i === last && j === 0)) return;
    for (let dy = -2; dy <= 2; dy += 1) {
      for (let dx = -2; dx <= 2; dx += 1) matrix.fixed(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
    }
  }));
  // Reserve the format information's modules; the chosen mask's bits are drawn over them later.
  drawFormat(matrix, 0);
  if (version >= 7) {
    const bits = qrVersionBits(version);
    for (let i = 0; i < 18; i += 1) {
      const dark = ((bits >>> i) & 1) === 1;
      const a = size - 11 + (i % 3);
      const b = Math.floor(i / 3);
      matrix.fixed(a, b, dark);
      matrix.fixed(b, a, dark);
    }
  }
}

/** Places the codewords two columns at a time from the bottom right, up and down in turn, around the function patterns. */
function placeCodewords(matrix: Matrix, codewords: Uint8Array): void {
  const { size } = matrix;
  const length = codewords.length * 8;
  let i = 0;
  for (let right = size - 1; right >= 1; right -= 2) {
    // Column 6 is the vertical timing pattern: the pair beside it moves one column left.
    if (right === 6) right = 5;
    const upward = ((right + 1) & 2) === 0;
    for (let step = 0; step < size; step += 1) {
      const y = upward ? size - 1 - step : step;
      for (let j = 0; j < 2; j += 1) {
        const x = right - j;
        if (matrix.reserved[y * size + x] || i >= length) continue;
        // Remainder bits past the last codeword stay light.
        matrix.modules[y * size + x] = (codewords[i >>> 3] >>> (7 - (i & 7))) & 1;
        i += 1;
      }
    }
  }
}

function applyMask(matrix: Matrix, mask: number): Uint8Array {
  const { size } = matrix;
  const out = matrix.modules.slice();
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      if (!matrix.reserved[y * size + x] && masked(mask, x, y)) out[y * size + x] ^= 1;
    }
  }
  return out;
}

/**
 * Finder-like patterns at the newest runs of a line: dark, light, dark, light
 * and dark in the ratio 1:1:3:1:1, with four light modules on either side.
 */
function finderLike(runs: number[]): number {
  const n = runs[1];
  const core = n > 0 && runs[2] === n && runs[3] === n * 3 && runs[4] === n && runs[5] === n;
  return (core && runs[0] >= n * 4 && runs[6] >= n ? 1 : 0) + (core && runs[6] >= n * 4 && runs[0] >= n ? 1 : 0);
}

/** The four penalty rules (ISO/IEC 18004, 7.8.3): runs of five or more, 2 × 2 blocks, finder-like patterns, and the dark share. */
export function qrPenalty(modules: Uint8Array, size: number): number {
  let penalty = 0;
  const at = (x: number, y: number) => modules[y * size + x];
  for (const horizontal of [true, false]) {
    for (let line = 0; line < size; line += 1) {
      // Run lengths, newest first; the quiet zone counts as light at both ends.
      const runs = [0, 0, 0, 0, 0, 0, 0];
      const record = (length: number) => {
        const first = runs[0] === 0;
        runs.pop();
        runs.unshift(first ? length + size : length);
      };
      let colour = 0;
      let run = 0;
      for (let i = 0; i < size; i += 1) {
        const module = horizontal ? at(i, line) : at(line, i);
        if (module === colour) {
          run += 1;
          if (run === 5) penalty += 3;
          else if (run > 5) penalty += 1;
        } else {
          record(run);
          if (colour === 0) penalty += finderLike(runs) * 40;
          colour = module;
          run = 1;
        }
      }
      if (colour === 1) {
        record(run);
        run = 0;
      }
      record(run + size);
      penalty += finderLike(runs) * 40;
    }
  }
  for (let y = 0; y < size - 1; y += 1) {
    for (let x = 0; x < size - 1; x += 1) {
      const module = at(x, y);
      if (module === at(x + 1, y) && module === at(x, y + 1) && module === at(x + 1, y + 1)) penalty += 3;
    }
  }
  let dark = 0;
  for (const module of modules) dark += module;
  const total = size * size;
  // Ten points for each full five percent the dark share strays from half (the side is odd, so it is never exactly half).
  penalty += (Math.ceil(Math.abs(dark * 20 - total * 10) / total) - 1) * 10;
  return penalty;
}

/** Encodes text in byte mode, at the smallest version that holds it. */
export function encodeQr(text: string, options: QrOptions = {}): QrCode {
  if (typeof text !== 'string') throw new TypeError('A QR code encodes text.');
  if (text.length === 0) throw new RangeError('A QR code needs at least one character.');
  const level = options.level ?? 'M';
  levelOf(level);
  const minVersion = options.minVersion ?? 1;
  const maxVersion = options.maxVersion ?? 40;
  checkVersion(minVersion);
  checkVersion(maxVersion);
  if (minVersion > maxVersion) throw new RangeError('The smallest version is above the largest.');
  if (options.mask !== undefined && (!Number.isInteger(options.mask) || options.mask < 0 || options.mask > 7)) throw new RangeError('A mask is 0 to 7.');
  const bytes = new TextEncoder().encode(text);
  let version = minVersion;
  while (bytes.length > byteCapacity(version, level)) {
    if (version === maxVersion) throw new RangeError('The text is too long for a QR code of this size.');
    version += 1;
  }
  const matrix = new Matrix(qrSize(version));
  drawFunctionPatterns(matrix, version);
  placeCodewords(matrix, qrCodewords(qrDataCodewords(bytes, version, level), version, level));
  let best: { mask: number; modules: Uint8Array; penalty: number } | null = null;
  for (let mask = 0; mask < 8; mask += 1) {
    if (options.mask !== undefined && mask !== options.mask) continue;
    drawFormat(matrix, qrFormatBits(level, mask));
    const modules = applyMask(matrix, mask);
    const penalty = qrPenalty(modules, matrix.size);
    if (!best || penalty < best.penalty) best = { mask, modules, penalty };
  }
  return Object.freeze({ version, size: matrix.size, level, mask: best!.mask, modules: best!.modules });
}

/** Whether the module at column x of row y is dark; the quiet zone and beyond are light. */
export function isDark(code: QrCode, x: number, y: number): boolean {
  return x >= 0 && y >= 0 && x < code.size && y < code.size && code.modules[y * code.size + x] === 1;
}

function checkMargin(margin: number): void {
  if (!Number.isInteger(margin) || margin < QR_QUIET_ZONE || margin > 64) throw new RangeError('The quiet zone is at least four modules.');
}

/** The dark modules as one SVG path, one closed run per stretch of a row, in modules, offset by the quiet zone. */
export function qrPath(code: QrCode, margin: number = QR_QUIET_ZONE): string {
  checkMargin(margin);
  const parts: string[] = [];
  for (let y = 0; y < code.size; y += 1) {
    for (let x = 0; x < code.size;) {
      if (!isDark(code, x, y)) {
        x += 1;
        continue;
      }
      let end = x + 1;
      while (end < code.size && isDark(code, end, y)) end += 1;
      parts.push(`M${x + margin} ${y + margin}h${end - x}v1h-${end - x}z`);
      x = end;
    }
  }
  return parts.join('');
}

export interface QrSvgOptions {
  margin?: number;
  /** Width and height in CSS pixels; scales with its box when left out. */
  size?: number;
  /** An accessible name; without one the drawing is hidden from assistive technology. */
  label?: string;
  dark?: string;
  /** The light colour behind the symbol and its quiet zone; null for none. */
  light?: string | null;
}

const escapeXml = (text: string) => text.replace(/&/gu, '&amp;').replace(/</gu, '&lt;').replace(/>/gu, '&gt;').replace(/"/gu, '&quot;');
const COLOUR = /^(?:#[0-9a-f]{3}(?:[0-9a-f]{3})?|currentColor)$/iu;

/** The symbol as a standalone SVG: the quiet zone and the light ground, then the dark modules as one path. */
export function qrSvg(code: QrCode, options: QrSvgOptions = {}): string {
  const margin = options.margin ?? QR_QUIET_ZONE;
  checkMargin(margin);
  const dark = options.dark ?? '#000000';
  const light = options.light === undefined ? '#ffffff' : options.light;
  if (!COLOUR.test(dark) || (light !== null && !COLOUR.test(light))) throw new RangeError('Colours are hexadecimal.');
  if (options.size !== undefined && (!Number.isInteger(options.size) || options.size < 1)) throw new RangeError('A size is a whole number of pixels.');
  const extent = code.size + margin * 2;
  const box = options.size === undefined ? '' : ` width="${options.size}" height="${options.size}"`;
  const name = options.label ? ` role="img" aria-label="${escapeXml(options.label)}"` : ' aria-hidden="true"';
  const ground = light === null ? '' : `<rect width="${extent}" height="${extent}" fill="${light}"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${extent} ${extent}"${box} shape-rendering="crispEdges"${name}>${ground}<path d="${qrPath(code, margin)}" fill="${dark}"/></svg>`;
}
