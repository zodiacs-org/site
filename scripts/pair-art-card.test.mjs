import { describe, expect, it } from 'vitest';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { ART_PAGE_CARD_SHADE, PAIR_ART_CARD_ART, PAIR_ART_CARD_SHADE, PAIR_SLUGS, pairArtCardCopy } from '../src/lib/og-art-cards.mjs';
import { SIGN_ART_SIZE, SIGN_CARD_DIAL } from '../src/lib/sign-card-glide.mjs';
import { OG_SIGNS } from '../src/strings/seo.signs.mjs';
import {
  PAIR_ART,
  PAIR_ART_CACHE_FILES,
  PAIR_ART_PICTURE,
  SHOWN_SLOTS,
  checkSignArtCache,
  discOnCard,
  pairArtPlan,
} from './lib/pair-art-card.mjs';

const SIGNS = ['aries', 'taurus', 'gemini', 'cancer', 'leo', 'virgo', 'libra', 'scorpio', 'sagittarius', 'capricorn', 'aquarius', 'pisces'];

// build-sign-art's own rule for which sign each disc of a clock face carries,
// read from the script itself, so the plan cannot drift from the paintings.
const signArt = readFileSync(new URL('./build-sign-art.mjs', import.meta.url), 'utf8');
const middleSlot = Number(signArt.match(/^const MIDDLE = (\d+);$/m)?.[1]);
const signAtBody = signArt.match(/^const signAt = \(slot, middle\) => (.+);$/m)?.[1];
const signAt = new Function('SIGNS', 'MIDDLE', `return (slot, middle) => ${signAtBody};`)(SIGNS, middleSlot);

describe('the sign pair picture plan (2026-12-10)', () => {
  it('reads the clock face as build-sign-art paints it', () => {
    expect(signAtBody).toBeTruthy();
    expect(middleSlot).toBe(PAIR_ART.middleSlot);
    expect(PAIR_ART.discCentres).toHaveLength(PAIR_ART.slots);
    // The picture is twice the size it takes on the card.
    expect(PAIR_ART_PICTURE).toEqual({ width: 1488, height: 992 });
    expect(PAIR_ART_PICTURE.width).toBe(PAIR_ART_CARD_ART.width * PAIR_ART.pictureToCard);
    expect(PAIR_ART_PICTURE.height).toBe(PAIR_ART_CARD_ART.height * PAIR_ART.pictureToCard);
    expect(Math.round(SIGN_ART_SIZE.w * PAIR_ART.scale)).toBe(PAIR_ART_PICTURE.width);
  });

  it('shows discs 1 to 7 whole on the card, left to right, on the band', () => {
    expect(SHOWN_SLOTS).toEqual([1, 2, 3, 4, 5, 6, 7]);
    const [cx, cy] = SIGN_CARD_DIAL.centre;
    for (const slot of SHOWN_SLOTS) {
      const [x, y] = PAIR_ART.discCentres[slot];
      // Each disc's middle lies outside the band's inner rim.
      expect(Math.hypot(x - cx, y - cy), `slot ${slot}`).toBeGreaterThan(PAIR_ART.bandInner);
      if (slot > SHOWN_SLOTS[0]) expect(x, `slot ${slot}`).toBeGreaterThan(PAIR_ART.discCentres[slot - 1][0]);
      const disc = discOnCard(slot);
      expect(disc.x - disc.r, `slot ${slot}`).toBeGreaterThanOrEqual(PAIR_ART_CARD_ART.fade[1]);
      expect(disc.x + disc.r, `slot ${slot}`).toBeLessThanOrEqual(1200);
    }
  });

  it('plans all 78 pairs: the clock face, the two lit discs, both on discs the card shows, and the left and right order', () => {
    expect(PAIR_SLUGS).toHaveLength(78);
    for (const slug of PAIR_SLUGS) {
      const plan = pairArtPlan(slug);
      const [a, b] = slug.split('-');
      // The discs are the ones build-sign-art paints on that clock face, ten different signs.
      expect(plan.discs, slug).toEqual(Array.from({ length: PAIR_ART.slots }, (_, slot) => signAt(slot, plan.plate)));
      expect(new Set(plan.discs).size, slug).toBe(PAIR_ART.slots);
      expect(plan.discs[PAIR_ART.middleSlot], slug).toBe(plan.plate);
      // The pair's own signs are lit, and only they.
      expect([...plan.lit].sort(), slug).toEqual([...new Set([a, b])].sort());
      expect(plan.litSlots, slug).toEqual(plan.lit.map((sign) => plan.discs.indexOf(sign)));
      for (const slot of plan.litSlots) expect(SHOWN_SLOTS, `${slug} slot ${slot}`).toContain(slot);
      // As near the middle disc as they can be.
      const middle = plan.litSlots.reduce((sum, slot) => sum + slot, 0) / plan.litSlots.length;
      expect([PAIR_ART.middleSlot, PAIR_ART.middleSlot + 0.5], slug).toContain(middle);
      // The band reads left to right the shorter way round the zodiac.
      expect([...plan.band].sort(), slug).toEqual([a, b].sort());
      const gap = (SIGNS.indexOf(plan.band[1]) - SIGNS.indexOf(plan.band[0]) + 12) % 12;
      expect(gap, slug).toBeLessThanOrEqual(6);
      expect(plan.discs.indexOf(plan.band[1]) - plan.discs.indexOf(plan.band[0]), slug).toBe(gap);
      // The figures stand in the band's order (owner-approved 2026-12-10): the
      // left figure is the sign of the left lit disc, the right one the sign of
      // the right. A sign paired with itself has one lit disc and stands twice.
      const leftDisc = plan.discs[Math.min(...plan.litSlots)], rightDisc = plan.discs[Math.max(...plan.litSlots)];
      expect(plan.figures, slug).toEqual([leftDisc, rightDisc]);
      if (a === b) expect(plan.figures, slug).toEqual([a, a]);
    }
  });

  it('turns the figures round from the page\'s order in the 15 pairs whose band crosses from Pisces to Aries, and only those', () => {
    // The page and the card's words name the earlier sign in the zodiac
    // first; the band reads the shorter way round, which in these 15 runs on
    // past Pisces into Aries, so its left disc is the page's second sign.
    const swapped = [
      'aries-scorpio', 'aries-sagittarius', 'aries-capricorn', 'aries-aquarius', 'aries-pisces',
      'taurus-sagittarius', 'taurus-capricorn', 'taurus-aquarius', 'taurus-pisces',
      'gemini-capricorn', 'gemini-aquarius', 'gemini-pisces',
      'cancer-aquarius', 'cancer-pisces',
      'leo-pisces',
    ];
    expect(swapped).toHaveLength(15);
    for (const slug of PAIR_SLUGS) {
      const [a, b] = slug.split('-');
      expect(pairArtPlan(slug).figures, slug).toEqual(swapped.includes(slug) ? [b, a] : [a, b]);
    }
    expect(PAIR_SLUGS.filter((slug) => pairArtPlan(slug).figures[0] !== slug.split('-')[0])).toEqual(swapped);
  });

  it('names the figures in the alt text in the order they stand, left to right, for all 78 pairs', () => {
    const name = (slug) => OG_SIGNS.find((sign) => sign.slug === slug).name;
    for (const slug of PAIR_SLUGS) {
      const plan = pairArtPlan(slug);
      const { alt } = pairArtCardCopy(slug);
      const beneath = alt.slice(alt.indexOf(', and beneath it the '));
      expect(beneath, slug).toMatch(/ facing each other\.$/u);
      if (plan.figures[0] === plan.figures[1]) {
        expect(beneath, slug).toMatch(new RegExp(`^, and beneath it the ${name(plan.figures[0])} [a-z -]+ and (its|their) mirror image facing each other\\.$`, 'u'));
      } else {
        expect(beneath, slug).toMatch(new RegExp(`^, and beneath it the ${name(plan.figures[0])} [a-z -]+ and the ${name(plan.figures[1])} [a-z -]+ facing each other\\.$`, 'u'));
      }
    }
  });

  it('plans the pairs the mockups were chosen on', () => {
    const summary = (slug) => {
      const plan = pairArtPlan(slug);
      return { plate: plan.plate, band: plan.band, litSlots: plan.litSlots, figures: plan.figures };
    };
    expect(summary('aries-leo')).toEqual({ plate: 'gemini', band: ['aries', 'leo'], litSlots: [2, 6], figures: ['aries', 'leo'] });
    expect(summary('aries-libra')).toEqual({ plate: 'cancer', band: ['aries', 'libra'], litSlots: [1, 7], figures: ['aries', 'libra'] });
    // Pisces and Aries take Pisces' clock face; the fish stand on the left, under their disc, though the page names Aries first.
    expect(summary('aries-pisces')).toEqual({ plate: 'pisces', band: ['pisces', 'aries'], litSlots: [4, 5], figures: ['pisces', 'aries'] });
    expect(summary('gemini-aquarius')).toEqual({ plate: 'aries', band: ['aquarius', 'gemini'], litSlots: [2, 6], figures: ['aquarius', 'gemini'] });
    expect(summary('cancer-cancer')).toEqual({ plate: 'cancer', band: ['cancer', 'cancer'], litSlots: [4], figures: ['cancer', 'cancer'] });
    expect(() => pairArtPlan('leo-aries')).toThrow(/unknown pair/u);
  });

  it('lifts the band a little: the other discs dimmed less, the two lit ones brightened, the top shade lighter (owner\'s pick, 2026-12-10)', () => {
    // The dimming: the same soft circle of the void, at 58% where it was 70%.
    expect(PAIR_ART.dim).toEqual({ slotOne: 250, perSlot: 9, reach: 1.12, colour: '#06070a', opacity: 0.58, blur: 14 });
    // The lift on the two lit discs: brightened by 1.25 through a circle of the
    // disc's own radius, blurred by 2 card pixels.
    expect(PAIR_ART.lift).toEqual({ brightness: 1.25, reach: 1, blur: 2 });
    // The pair cards' shade is the shared one but for the top edge's alpha,
    // and every other family keeps the shared one.
    expect(ART_PAGE_CARD_SHADE[2]).toBe('linear-gradient(180deg, rgba(6, 7, 9, 0.48) 0%, rgba(6, 7, 9, 0) 20%)');
    expect(PAIR_ART_CARD_SHADE[2]).toBe('linear-gradient(180deg, rgba(6, 7, 9, 0.15) 0%, rgba(6, 7, 9, 0) 20%)');
    expect(PAIR_ART_CARD_SHADE).toEqual(ART_PAGE_CARD_SHADE.map((layer, i) => (i === 2 ? layer.replace('rgba(6, 7, 9, 0.48)', 'rgba(6, 7, 9, 0.15)') : layer)));
    const og = readFileSync(new URL('./build-og-void.mjs', import.meta.url), 'utf8');
    const calls = og.match(/shadeLayer\([^)]*\)/gu);
    expect(calls.filter((call) => call !== 'shadeLayer()')).toEqual(['shadeLayer([], PAIR_ART_CARD_SHADE)']);
    expect(og.match(/function pairArtLayer\(png\) \{[\s\S]*?\n\}/u)?.[0]).toContain('shadeLayer([], PAIR_ART_CARD_SHADE)');
  });

  it('stands the figures above where the picture fades out over the footer row', () => {
    const { figures } = PAIR_ART;
    expect(PAIR_ART_CARD_ART.top + figures.baseline / PAIR_ART.pictureToCard).toBeLessThanOrEqual(630 - 150);
    expect(figures.left).toBeLessThan(figures.centre);
    expect(figures.centre).toBeLessThan(figures.right);
    expect(figures.right).toBeLessThanOrEqual(PAIR_ART_CARD_ART.left + PAIR_ART_CARD_ART.width);
  });

  it('refuses a cache folder that is missing a piece, naming it', async () => {
    expect(PAIR_ART_CACHE_FILES).toHaveLength(24);
    const dir = mkdtempSync(join(tmpdir(), 'pair-art-cache-'));
    try {
      await expect(checkSignArtCache(dir)).rejects.toThrow(/missing plate-aries\.png, cut-aries\.png/u);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

// The disc middles were measured on the twelve clock faces in build-sign-art's
// cache, which is not in the repository. The published 1200px paintings are
// the same twelve faces with a figure under the band, so the discs show again
// as the places, outside the band's inner rim, where the twelve differ.
describe('the measured disc middles', () => {
  it('match the published sign paintings to 12 px of the clock face', async () => {
    const W = 1200, H = 800, top = 400, k = SIGN_ART_SIZE.w / W;
    const paintings = await Promise.all(SIGNS.map((sign) =>
      sharp(new URL(`../public/assets/sign-art/${sign}-1200.webp`, import.meta.url).pathname).removeAlpha().raw().toBuffer({ resolveWithObject: true })));
    for (const { info } of paintings) expect([info.width, info.height]).toEqual([W, H]);
    const [cx, cy] = SIGN_CARD_DIAL.centre;
    const region = new Uint8Array(W * top);
    for (let i = 0; i < W * top; i++) {
      const x = i % W, y = Math.floor(i / W);
      if (Math.hypot(x * k - cx, y * k - cy) <= PAIR_ART.bandInner) continue;
      let most = 0;
      for (let p = 1; p < 12; p++) {
        let d = 0;
        for (let c = 0; c < 3; c++) d += Math.abs(paintings[p].data[i * 3 + c] - paintings[0].data[i * 3 + c]);
        most = Math.max(most, d);
      }
      region[i] = most > 24 ? 1 : 0;
    }
    // Each region where the paintings differ, and its middle.
    const seen = new Uint8Array(W * top), found = [];
    for (let start = 0; start < W * top; start++) {
      if (!region[start] || seen[start]) continue;
      const stack = [start];
      seen[start] = 1;
      let area = 0, sx = 0, sy = 0;
      while (stack.length) {
        const i = stack.pop(), x = i % W, y = Math.floor(i / W);
        area++; sx += x; sy += y;
        for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) {
          if (j >= 0 && j < W * top && region[j] && !seen[j]) { seen[j] = 1; stack.push(j); }
        }
      }
      if (area > W * H * 0.0008) found.push([(sx / area) * k, (sy / area) * k]);
    }
    expect(found).toHaveLength(PAIR_ART.slots);
    found.sort((p, q) => p[0] - q[0]);
    PAIR_ART.discCentres.forEach(([x, y], slot) => {
      expect(Math.hypot(found[slot][0] - x, found[slot][1] - y), `slot ${slot}`).toBeLessThanOrEqual(12);
    });
  });
});
