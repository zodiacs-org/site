import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import {
  QR_QUIET_ZONE,
  alignmentPositions,
  byteCapacity,
  dataCodewordCount,
  encodeQr,
  gfLog,
  isDark,
  qrCodewords,
  qrDataCodewords,
  qrFormatBits,
  qrPath,
  qrPenalty,
  qrSize,
  qrSvg,
  qrVersionBits,
  rawDataModules,
  rsGenerator,
  rsRemainder,
  type QrCode,
  type QrLevel,
} from './qr';
import { GIFT_REDEEM_URL, SAMPLE_GIFT_CODE, giftCardUrl } from './gift-card';

/*
 * The vectors below are published ones: the Reed-Solomon generators, the
 * "HELLO WORLD" 1-M codewords of the Thonky QR tutorial and the "01234567"
 * 1-M example of ISO/IEC 18004 (annex I), the format and version information
 * tables (annexes C and D), the alignment pattern positions (annex E) and the
 * byte mode capacities (table 7). The symbols themselves are read back here
 * by a reader written separately from the encoder: its own map of the
 * function patterns, its own masks, its own zigzag and its own GF(256)
 * arithmetic, checking every block's Reed-Solomon syndromes.
 */

const LEVELS: readonly QrLevel[] = ['L', 'M', 'Q', 'H'];
const GIFT = 'https://zodiacs.org/2027-yearbook/#gift=Z27G-ABCD-EFGH-JKMN-PQRS';
/** Birth details of the almanac's own test charts (yearbook.test.ts): none may reach a QR code. */
const FORBIDDEN = ['1998-03-20', '19980320', '1998', '06:00', '1990-02-07', '1990', 'Europe/London', 'London', 'America/New_York', 'New York', '51.5', '-0.12', '40.71', '-74.01', 'Test Person'];

// ── An independent reader ────────────────────────────────────────────────

/** GF(256) multiplication by shifts, on x^8 + x^4 + x^3 + x^2 + 1, without tables. */
function gmul(a: number, b: number): number {
  let product = 0;
  for (let x = a, y = b; y > 0; y >>= 1) {
    if (y & 1) product ^= x;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  return product;
}

function alphaPower(n: number): number {
  let value = 1;
  for (let i = 0; i < n; i += 1) value = gmul(value, 2);
  return value;
}

/** A codeword (highest power first) evaluated at a point. */
function evaluate(codeword: readonly number[], point: number): number {
  return codeword.reduce((sum, coefficient) => gmul(sum, point) ^ coefficient, 0);
}

/** The masks of ISO/IEC 18004 table 10, in its own notation: i is the row, j the column. */
const MASKS: readonly ((i: number, j: number) => boolean)[] = [
  (i, j) => (i + j) % 2 === 0,
  (i) => i % 2 === 0,
  (_, j) => j % 3 === 0,
  (i, j) => (i + j) % 3 === 0,
  (i, j) => (Math.floor(i / 2) + Math.floor(j / 3)) % 2 === 0,
  (i, j) => ((i * j) % 2) + ((i * j) % 3) === 0,
  (i, j) => (((i * j) % 2) + ((i * j) % 3)) % 2 === 0,
  (i, j) => (((i * j) % 3) + ((i + j) % 2)) % 2 === 0,
];

/** The format information as printed in annex C, by level and mask. */
const FORMAT_TABLE: Readonly<Record<QrLevel, readonly string[]>> = {
  L: ['111011111000100', '111001011110011', '111110110101010', '111100010011101', '110011000101111', '110001100011000', '110110001000001', '110100101110110'],
  M: ['101010000010010', '101000100100101', '101111001111100', '101101101001011', '100010111111001', '100000011001110', '100111110010111', '100101010100000'],
  Q: ['011010101011111', '011000001101000', '011111100110001', '011101000000110', '010010010110100', '010000110000011', '010111011011010', '010101111101101'],
  H: ['001011010001001', '001001110111110', '001110011100111', '001100111010000', '000011101100010', '000001001010101', '000110100001100', '000100000111011'],
};

/** Block structure at level M for the versions read back here (ISO/IEC 18004, table 9): EC per block, and data codewords per block. */
const M_BLOCKS: Readonly<Record<number, { ec: number; data: readonly number[] }>> = {
  1: { ec: 10, data: [16] },
  3: { ec: 26, data: [44] },
  5: { ec: 24, data: [43, 43] },
  7: { ec: 18, data: [31, 31, 31, 31] },
  13: { ec: 22, data: [37, 37, 37, 37, 37, 37, 37, 37, 38] },
};

/** Where the function patterns sit, mapped from the standard's layout rather than drawn. */
function functionMap(version: number, size: number): Uint8Array {
  const map = new Uint8Array(size * size);
  const mark = (x: number, y: number) => { map[y * size + x] = 1; };
  for (let y = 0; y < 9; y += 1) for (let x = 0; x < 9; x += 1) mark(x, y);
  for (let y = 0; y < 9; y += 1) for (let x = size - 8; x < size; x += 1) mark(x, y);
  for (let y = size - 8; y < size; y += 1) for (let x = 0; x < 9; x += 1) mark(x, y);
  for (let i = 0; i < size; i += 1) { mark(6, i); mark(i, 6); }
  const centres = alignmentPositions(version);
  for (const cy of centres) {
    for (const cx of centres) {
      const nearFinder = (cx < 9 && cy < 9) || (cx > size - 9 && cy < 9) || (cx < 9 && cy > size - 9);
      if (nearFinder) continue;
      for (let dy = -2; dy <= 2; dy += 1) for (let dx = -2; dx <= 2; dx += 1) mark(cx + dx, cy + dy);
    }
  }
  if (version >= 7) {
    for (let a = 0; a < 6; a += 1) for (let b = size - 11; b < size - 8; b += 1) { mark(a, b); mark(b, a); }
  }
  return map;
}

/** The 15 format bits from each copy, most significant first along the standard's path. */
function readFormat(code: QrCode): [number, number] {
  const { size } = code;
  const first = [[0, 8], [1, 8], [2, 8], [3, 8], [4, 8], [5, 8], [7, 8], [8, 8], [8, 7], [8, 5], [8, 4], [8, 3], [8, 2], [8, 1], [8, 0]];
  const second = [
    ...Array.from({ length: 7 }, (_, k) => [8, size - 1 - k]),
    ...Array.from({ length: 8 }, (_, k) => [size - 8 + k, 8]),
  ];
  const read = (cells: number[][]) => cells.reduce((bits, [x, y]) => (bits << 1) | (isDark(code, x, y) ? 1 : 0), 0);
  return [read(first), read(second)];
}

/** The 18 version bits from each copy, least significant first. */
function readVersion(code: QrCode): [number, number] {
  const { size } = code;
  let topRight = 0;
  let bottomLeft = 0;
  for (let i = 17; i >= 0; i -= 1) {
    const a = size - 11 + (i % 3);
    const b = Math.floor(i / 3);
    topRight = (topRight << 1) | (isDark(code, a, b) ? 1 : 0);
    bottomLeft = (bottomLeft << 1) | (isDark(code, b, a) ? 1 : 0);
  }
  return [topRight, bottomLeft];
}

/** Reads a level M symbol back: the codewords in placement order, each block checked, and the text. */
function readBack(code: QrCode): { codewords: number[]; blocks: number[][]; text: string; remainder: number[] } {
  const { size, version } = code;
  const map = functionMap(version, size);
  const bits: number[] = [];
  let upward = true;
  for (let right = size - 1; right > 0; right -= 2) {
    if (right === 6) right -= 1;
    for (let k = 0; k < size; k += 1) {
      const y = upward ? size - 1 - k : k;
      for (const x of [right, right - 1]) {
        if (map[y * size + x]) continue;
        bits.push((isDark(code, x, y) ? 1 : 0) ^ (MASKS[code.mask](y, x) ? 1 : 0));
      }
    }
    upward = !upward;
  }
  const total = Math.floor(bits.length / 8);
  const codewords = Array.from({ length: total }, (_, n) => bits.slice(n * 8, n * 8 + 8).reduce((byte, bit) => (byte << 1) | bit, 0));
  const shape = M_BLOCKS[version];
  const blocks = shape.data.map(() => [] as number[]);
  let at = 0;
  for (let i = 0; i < Math.max(...shape.data); i += 1) shape.data.forEach((length, b) => { if (i < length) blocks[b].push(codewords[at++]); });
  const data = blocks.flat();
  for (let i = 0; i < shape.ec; i += 1) blocks.forEach((block) => block.push(codewords[at++]));
  // Byte mode: 0100, the count, the bytes.
  const stream = data.flatMap((byte) => Array.from({ length: 8 }, (_, k) => (byte >> (7 - k)) & 1));
  const take = (from: number, length: number) => stream.slice(from, from + length).reduce((value, bit) => value * 2 + bit, 0);
  expect(take(0, 4)).toBe(0b0100);
  const countBits = version <= 9 ? 8 : 16;
  const count = take(4, countBits);
  const bytes = Uint8Array.from({ length: count }, (_, n) => take(4 + countBits + n * 8, 8));
  return { codewords, blocks, text: new TextDecoder('utf-8', { fatal: true }).decode(bytes), remainder: bits.slice(total * 8) };
}

/** Every module of a finder and its separator, as the standard draws them, around a 7 × 7 pattern at (left, top). */
function expectFinder(code: QrCode, left: number, top: number): void {
  for (let dy = -1; dy <= 7; dy += 1) {
    for (let dx = -1; dx <= 7; dx += 1) {
      const x = left + dx;
      const y = top + dy;
      if (x < 0 || y < 0 || x >= code.size || y >= code.size) continue;
      const ring = Math.max(Math.abs(dx - 3), Math.abs(dy - 3));
      expect(isDark(code, x, y), `finder module ${x},${y}`).toBe(ring <= 1 || ring === 3);
    }
  }
}

const SAMPLES: readonly [string, string, number][] = [
  ['five bytes, version 1', 'HELLO', 1],
  ['the sample card, version 3', GIFT_REDEEM_URL, 3],
  ['a gift card, version 5', GIFT, 5],
  ['version 7, with version information', 'x'.repeat(110), 7],
  ['version 13, nine blocks of two lengths', 'Zodiacs '.repeat(37).slice(0, 300), 13],
];

describe('Reed-Solomon over GF(256)', () => {
  it('builds the published generator polynomials', () => {
    // As powers of α, highest power of x first (the Thonky QR tutorial's generator table).
    expect([...rsGenerator(7)].map(gfLog)).toEqual([0, 87, 229, 146, 149, 238, 102, 21]);
    expect([...rsGenerator(10)].map(gfLog)).toEqual([0, 251, 67, 46, 61, 118, 70, 64, 94, 32, 45]);
    for (const degree of [7, 10, 13, 15, 16, 17, 18, 20, 22, 24, 26, 28, 30]) {
      const generator = [...rsGenerator(degree)];
      expect(generator).toHaveLength(degree + 1);
      // Its roots are α^0 to α^(degree - 1).
      for (let k = 0; k < degree; k += 1) expect(evaluate(generator, alphaPower(k)), `degree ${degree}, root ${k}`).toBe(0);
    }
  });

  it('gives the published error correction codewords for HELLO WORLD and 01234567 at 1-M', () => {
    const hello = [32, 91, 11, 120, 209, 114, 220, 77, 67, 64, 236, 17, 236, 17, 236, 17];
    expect([...rsRemainder(hello, 10)]).toEqual([196, 35, 39, 119, 235, 215, 231, 226, 93, 23]);
    const iso = [16, 32, 12, 86, 97, 128, 236, 17, 236, 17, 236, 17, 236, 17, 236, 17];
    expect([...rsRemainder(iso, 10)]).toEqual([165, 36, 212, 193, 237, 54, 199, 135, 44, 85]);
  });
});

describe('the QR code tables', () => {
  it('matches the published format information for every level and mask, and decodes back', () => {
    for (const level of LEVELS) {
      for (let mask = 0; mask < 8; mask += 1) {
        const bits = qrFormatBits(level, mask);
        expect(bits.toString(2).padStart(15, '0'), `${level} ${mask}`).toBe(FORMAT_TABLE[level][mask]);
        const data = (bits ^ 0x5412) >> 10;
        expect(data & 7).toBe(mask);
        expect(data >> 3).toBe({ L: 1, M: 0, Q: 3, H: 2 }[level]);
      }
    }
    expect(() => qrFormatBits('M', 8)).toThrow(RangeError);
  });

  it('matches the published version information and alignment positions', () => {
    expect([7, 8, 9, 10, 40].map((version) => qrVersionBits(version))).toEqual([0x07c94, 0x085bc, 0x09a99, 0x0a4d3, 0x28c69]);
    expect(() => qrVersionBits(6)).toThrow(RangeError);
    expect(alignmentPositions(1)).toEqual([]);
    expect(alignmentPositions(2)).toEqual([6, 18]);
    expect(alignmentPositions(5)).toEqual([6, 30]);
    expect(alignmentPositions(7)).toEqual([6, 22, 38]);
    expect(alignmentPositions(13)).toEqual([6, 34, 62]);
    expect(alignmentPositions(15)).toEqual([6, 26, 48, 70]);
    expect(alignmentPositions(32)).toEqual([6, 34, 60, 86, 112, 138]);
    expect(alignmentPositions(36)).toEqual([6, 24, 50, 76, 102, 128, 154]);
    expect(alignmentPositions(40)).toEqual([6, 30, 58, 86, 114, 142, 170]);
  });

  it('holds the published byte mode capacities at every version', () => {
    const m = [14, 26, 42, 62, 84, 106, 122, 152, 180, 213, 251, 287, 331, 362, 412, 450, 504, 560, 624, 666, 711, 779, 857, 911, 997, 1059, 1125, 1190, 1264, 1370, 1452, 1538, 1628, 1722, 1809, 1911, 1989, 2099, 2213, 2331];
    expect(m.map((_, index) => byteCapacity(index + 1, 'M'))).toEqual(m);
    expect([1, 5, 10, 40].map((version) => LEVELS.map((level) => byteCapacity(version, level)))).toEqual([
      [17, 14, 11, 7], [106, 84, 60, 44], [271, 213, 151, 119], [2953, 2331, 1663, 1273],
    ]);
    expect([1, 2, 7, 40].map(rawDataModules)).toEqual([208, 359, 1568, 29648]);
    expect(dataCodewordCount(5, 'M')).toBe(86);
  });

  it('pads the data codewords as the standard writes them', () => {
    // 0100, count 00000001, "A" 01000001, terminator 0000, then 11101100 and 00010001 in turn.
    expect([...qrDataCodewords(new TextEncoder().encode('A'), 1, 'M')]).toEqual([0x40, 0x14, 0x10, 0xec, 0x11, 0xec, 0x11, 0xec, 0x11, 0xec, 0x11, 0xec, 0x11, 0xec, 0x11, 0xec]);
    expect(() => qrDataCodewords(new Uint8Array(15), 1, 'M')).toThrow(RangeError);
  });
});

describe('a QR code symbol', () => {
  for (const [name, text, version] of SAMPLES) {
    it(`draws the finder, timing, alignment, format and version patterns: ${name}`, () => {
      const code = encodeQr(text);
      expect(code.version).toBe(version);
      expect(code.level).toBe('M');
      expect(code.size).toBe(qrSize(version));
      expect(code.modules).toHaveLength(code.size * code.size);
      expectFinder(code, 0, 0);
      expectFinder(code, code.size - 7, 0);
      expectFinder(code, 0, code.size - 7);
      for (let i = 8; i < code.size - 8; i += 1) {
        expect(isDark(code, i, 6), `timing row ${i}`).toBe(i % 2 === 0);
        expect(isDark(code, 6, i), `timing column ${i}`).toBe(i % 2 === 0);
      }
      expect(isDark(code, 8, code.size - 8)).toBe(true);
      const centres = alignmentPositions(version);
      for (const cy of centres) {
        for (const cx of centres) {
          if ((cx < 9 && cy < 9) || (cx > code.size - 9 && cy < 9) || (cx < 9 && cy > code.size - 9)) continue;
          for (let dy = -2; dy <= 2; dy += 1) {
            for (let dx = -2; dx <= 2; dx += 1) expect(isDark(code, cx + dx, cy + dy)).toBe(Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
          }
        }
      }
      const [first, second] = readFormat(code);
      expect(first.toString(2).padStart(15, '0')).toBe(FORMAT_TABLE.M[code.mask]);
      expect(second).toBe(first);
      if (version >= 7) expect(readVersion(code)).toEqual([qrVersionBits(version), qrVersionBits(version)]);
      // The non-function modules are exactly the data modules the standard counts.
      expect(functionMap(version, code.size).reduce((free, cell) => free + (cell ? 0 : 1), 0)).toBe(rawDataModules(version));
    });

    it(`reads back to its codewords, valid Reed-Solomon blocks and its text: ${name}`, () => {
      const code = encodeQr(text);
      const read = readBack(code);
      const bytes = new TextEncoder().encode(text);
      expect(read.codewords).toEqual([...qrCodewords(qrDataCodewords(bytes, version, 'M'), version, 'M')]);
      const { ec } = M_BLOCKS[version];
      for (const block of read.blocks) {
        for (let k = 0; k < ec; k += 1) expect(evaluate(block, alphaPower(k)), `syndrome ${k}`).toBe(0);
      }
      // Remainder bits after the last codeword are light, unmasked.
      expect(read.remainder.every((bit) => bit === 0)).toBe(true);
      expect(read.text).toBe(text);
    });
  }

  it('keeps the mask the four penalty rules score lowest, and any mask reads back', () => {
    const scores = Array.from({ length: 8 }, (_, mask) => {
      const code = encodeQr(GIFT, { mask });
      expect(code.mask).toBe(mask);
      expect(readBack(code).text).toBe(GIFT);
      return qrPenalty(code.modules, code.size);
    });
    const chosen = encodeQr(GIFT);
    expect(scores[chosen.mask]).toBe(Math.min(...scores));
    expect(scores.indexOf(Math.min(...scores))).toBe(chosen.mask);
  });

  it('encodes UTF-8 and holds the smallest version that fits, or the one asked for', () => {
    expect(readBack(encodeQr('é ☃ ✓')).text).toBe('é ☃ ✓');
    expect(encodeQr('x'.repeat(14)).version).toBe(1);
    expect(encodeQr('x'.repeat(15)).version).toBe(2);
    expect(encodeQr('A', { minVersion: 7 }).version).toBe(7);
    expect(encodeQr('x'.repeat(2331)).version).toBe(40);
    expect(encodeQr('x'.repeat(98), { level: 'H' }).version).toBe(9);
    expect(encodeQr('x'.repeat(99), { level: 'H' }).version).toBe(10);
  });

  it('refuses empty, oversized and malformed input', () => {
    expect(() => encodeQr('')).toThrow(/at least one character/u);
    expect(() => encodeQr('x'.repeat(2332))).toThrow(/too long/u);
    expect(() => encodeQr('x'.repeat(2954), { level: 'L' })).toThrow(RangeError);
    expect(() => encodeQr(GIFT, { maxVersion: 4 })).toThrow(/too long/u);
    expect(() => encodeQr(42 as unknown as string)).toThrow(TypeError);
    expect(() => encodeQr('A', { level: 'X' as QrLevel })).toThrow(RangeError);
    expect(() => encodeQr('A', { minVersion: 0 })).toThrow(RangeError);
    expect(() => encodeQr('A', { minVersion: 5, maxVersion: 4 })).toThrow(RangeError);
    expect(() => encodeQr('A', { mask: 8 })).toThrow(RangeError);
  });
});

describe('the drawing', () => {
  it('keeps the four-module quiet zone light and draws every dark module once, in one path', () => {
    const code = encodeQr(GIFT);
    const extent = code.size + 2 * QR_QUIET_ZONE;
    const svg = qrSvg(code, { label: 'QR code' });
    expect(svg.match(/<path\b/gu)).toHaveLength(1);
    expect(svg.match(/<rect\b/gu)).toHaveLength(1);
    expect(svg).toContain(`viewBox="0 0 ${extent} ${extent}"`);
    expect(svg).toContain('shape-rendering="crispEdges"');
    expect(svg).toContain('role="img" aria-label="QR code"');
    const drawn = new Set<string>();
    for (const [, x, y, run] of qrPath(code).matchAll(/M(\d+) (\d+)h(\d+)v1h-\3z/gu)) {
      for (let k = 0; k < Number(run); k += 1) {
        const cell = `${Number(x) + k},${y}`;
        expect(drawn.has(cell)).toBe(false);
        drawn.add(cell);
      }
    }
    let dark = 0;
    for (let y = 0; y < extent; y += 1) {
      for (let x = 0; x < extent; x += 1) {
        const inQuietZone = x < QR_QUIET_ZONE || y < QR_QUIET_ZONE || x >= extent - QR_QUIET_ZONE || y >= extent - QR_QUIET_ZONE;
        const on = isDark(code, x - QR_QUIET_ZONE, y - QR_QUIET_ZONE);
        if (inQuietZone) expect(on).toBe(false);
        expect(drawn.has(`${x},${y}`), `${x},${y}`).toBe(on);
        if (on) dark += 1;
      }
    }
    expect(drawn.size).toBe(dark);
    expect(() => qrPath(code, 3)).toThrow(/four modules/u);
    expect(qrSvg(code, { light: null })).not.toContain('<rect');
    expect(() => qrSvg(code, { dark: 'red' })).toThrow(RangeError);
  });

  it('is deterministic: the sample card draws the same symbol every time', () => {
    const svg = qrSvg(encodeQr(GIFT_REDEEM_URL));
    expect(qrSvg(encodeQr(GIFT_REDEEM_URL))).toBe(svg);
    const code = encodeQr(GIFT_REDEEM_URL);
    expect([code.version, code.mask]).toEqual([3, 2]);
    expect(createHash('sha256').update(svg).digest('hex')).toBe('1b3222a4b9f89d6d8ee56270a91f15ef69bbb04fd3bbd42510bc5930d034da2f');
  });
});

describe('what a gift card’s QR code may hold', () => {
  it('holds the almanac’s address with a gift code in the fragment, or #redeem, and no birth detail', () => {
    expect(giftCardUrl('Z27G-ABCD-EFGH-JKMN-PQRS')).toBe(GIFT);
    for (const attempt of [
      null, undefined, '', SAMPLE_GIFT_CODE, 'Z27S-ABCD-EFGH-JKMN-PQRS', 'z27g-abcd-efgh-jkmn-pqrs', 'Z27G-ABCD-EFGH-JKMN-PQRI',
      'Z27G-ABCD-EFGH-JKMN-PQRS&born=1998-03-20', 'Z27G-ABCD-EFGH-JKMN-PQRS?place=London', ' Z27G-ABCD-EFGH-JKMN-PQRS',
      '1998-03-20', '06:00', 'Europe/London', '51.5,-0.12', 'Test Person',
    ]) {
      expect(giftCardUrl(attempt), String(attempt)).toBe(GIFT_REDEEM_URL);
    }
    for (const url of [GIFT, GIFT_REDEEM_URL]) {
      const text = readBack(encodeQr(url)).text;
      expect(text).toBe(url);
      expect(text).toMatch(/^https:\/\/zodiacs\.org\/2027-yearbook\/#(?:gift=Z27G(?:-[0-9A-HJKMNP-TV-Z]{4}){4}|redeem)$/u);
      // Nothing in the query: the code rides in the fragment, which a browser never sends.
      expect(new URL(text).search).toBe('');
      for (const forbidden of FORBIDDEN) expect(text, forbidden).not.toContain(forbidden);
    }
  });
});
