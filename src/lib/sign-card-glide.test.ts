import { existsSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { SIGNS } from './signs';
import {
  SIGN_CARD_CROP,
  SIGN_CARD_DIAL,
  signCardDialUrl,
  signCardFigureUrl,
  signCardGlideCss,
} from './sign-card-glide.mjs';

const ROOT = path.resolve(__dirname, '../..');
const publicFile = (url: string) => path.join(ROOT, 'public', url.split('?')[0]);
const slugs = SIGNS.map((sign) => sign.slug);
const css = signCardGlideCss({
  slugs,
  signCard: (slug: string) => `.card[data-sign="${slug}"]`,
  card: '.card',
  maxWidth: 760,
  enter: 'card-in',
});

// Resolves the CSS's lengths the way a browser does for one card: B is the
// card's padding-box width (100cqw plus both paddings), `of` what a % means.
function length(expression: string | undefined, cqw: number, of = 0): number {
  if (expression === undefined) throw new Error('missing length');
  const inner = expression.startsWith('calc(') ? expression.slice(5, -1) : expression;
  // split at the top level's " + " and " - ", keeping each term's sign
  const terms: string[] = [];
  let depth = 0, from = 0;
  for (let i = 0; i < inner.length; i++) {
    if (inner[i] === '(') depth++;
    else if (inner[i] === ')') depth--;
    else if (depth === 0 && (inner.startsWith(' + ', i) || inner.startsWith(' - ', i))) { terms.push(inner.slice(from, i)); from = i + 1; }
  }
  terms.push(inner.slice(from));
  return terms.reduce((sum, raw) => {
    const term = raw.trim();
    const sign = term.startsWith('- ') ? -1 : 1;
    const body = term.replace(/^[+-] /, '');
    const scaled = body.match(/^(-?[\d.]+) \* \(100cqw \+ (\d+)px\)$/);
    if (scaled) return sum + sign * Number(scaled[1]) * (100 * cqw + Number(scaled[2]));
    if (body.endsWith('%')) return sum + sign * (Number.parseFloat(body) / 100) * of;
    if (body.endsWith('px')) return sum + sign * Number.parseFloat(body);
    if (body === '0') return sum;
    throw new Error(`unread term ${body}`);
  }, 0);
}
const rule = (selector: string) => {
  const start = css.indexOf(`${selector}{`);
  expect(start).toBeGreaterThanOrEqual(0);
  return css.slice(start + selector.length + 1, css.indexOf('}', start));
};
const declaration = (block: string, property: string) => {
  const match = block.match(new RegExp(`(?:^|;)${property}:([^;]+)`));
  if (!match) throw new Error(`no ${property}`);
  return match[1];
};
const splitTop = (value: string) => value.match(/calc\([^()]*(?:\([^()]*\)[^()]*)*\)|[^ ]+/g) ?? [];

describe('the sign card dial', () => {
  it('turns only where scroll-driven animations run and motion is welcome', () => {
    expect(css.startsWith('@media (max-width: 760px) and (prefers-reduced-motion: no-preference) {@supports (animation-timeline: scroll()) and (animation-range: normal) {')).toBe(true);
    expect(css).not.toMatch(/sign-card\/[a-z]+-720\.webp/);
    expect(css).toContain(`@keyframes sign-card-turn{from{rotate:0deg;animation-timing-function:cubic-bezier(0.333, 0.667, 0.667, 1)}to{rotate:${SIGN_CARD_DIAL.turn}deg}}`);
    // The turn follows the page's scroll from its top, never the card's place
    // on the screen, which moves with the height of each day's text above it.
    expect(css).toContain('animation-timeline:auto, scroll(root block);animation-range:normal, 120px 480px}');
    expect(css).not.toMatch(/view-timeline|view\(|exit /);
    for (const slug of slugs) {
      expect(css).toContain(`.card[data-sign="${slug}"]{--sign-card-dial:url('${signCardDialUrl(slug)}');--sign-card-figure:url('${signCardFigureUrl(slug)}')}`);
    }
  });

  // At rest the dial must lie where the still card has it: the still covers
  // the art box at 50% 30% with the 3:2 cut of the background.
  it.each([[278, 130], [348, 151.5], [370, 177], [710, 202.5], [348, 118]])('lies under the still at rest on a %spx card with %spx of art', (width, height) => {
    const cqw = (width - 36) / 100;
    const s = width / SIGN_CARD_CROP.w;
    const stillTop = 0.3 * (height - width / 1.5);
    const dial = rule('.card::before');
    const [marginTop, marginRight, marginBottom, marginLeft] = splitTop(declaration(dial, 'margin'));
    expect([length(marginTop, cqw), length(marginBottom, cqw)]).toEqual([0, -22]);
    const boxLeft = 18 + length(marginLeft, cqw); // the box's left edge, from the still's
    const boxWidth = width - length(marginLeft, cqw) - length(marginRight, cqw) - 36;
    const background = declaration(dial, 'background');
    const [, x, y, w, h] = background.match(/var\(--sign-card-dial\) (\S+) (calc\(.*?\)\))\/(calc\(.*?\)\)) (calc\(.*?\)\)) no-repeat/) ?? [];
    const imageWidth = length(w, cqw), imageHeight = length(h, cqw);
    expect(imageWidth).toBeCloseTo(SIGN_CARD_DIAL.w * s, 1);
    expect(imageHeight).toBeCloseTo(SIGN_CARD_DIAL.h * s, 1);
    expect(boxWidth).toBeCloseTo(imageWidth, 1);
    // the still's cut, inside the dial image, lands on the still's own place
    const cutLeft = boxLeft + length(x, cqw) + (SIGN_CARD_CROP.x0 - SIGN_CARD_DIAL.x0) * s;
    const cutTop = length(y, cqw, height - imageHeight) + (SIGN_CARD_CROP.y0 - SIGN_CARD_DIAL.y0) * s;
    expect(Math.abs(cutLeft - 0)).toBeLessThan(0.05);
    expect(Math.abs(cutTop - stillTop)).toBeLessThan(0.15);
    // and turns about the middle of the band's circle
    const [originX, originY] = splitTop(declaration(dial, 'transform-origin'));
    expect(length(originX, cqw) + boxLeft).toBeCloseTo((SIGN_CARD_DIAL.centre[0] - SIGN_CARD_CROP.x0) * s, 1);
    expect(length(originY, cqw, height)).toBeCloseTo(stillTop + (SIGN_CARD_DIAL.centre[1] - SIGN_CARD_CROP.y0) * (width / 1.5) / SIGN_CARD_CROP.h, 0);
  });

  it('keeps the figure where the still has it, over the dial and under the words', () => {
    const figure = rule('.card::after');
    expect(declaration(figure, 'background')).toBe('var(--sign-card-figure) 50% 30%/cover no-repeat');
    expect(declaration(figure, 'z-index')).toBe('-1');
    expect(declaration(rule('.card::before'), 'z-index')).toBe('-2');
    expect(declaration(figure, 'pointer-events')).toBe('none');
    expect(rule('.card')).toContain('isolation:isolate');
  });

  it.each(slugs)('has both layers for %s, beside the still, in a modest weight', async (slug) => {
    const still = publicFile(`/assets/sign-card/${slug}-720.webp`);
    const dial = publicFile(signCardDialUrl(slug));
    const figure = publicFile(signCardFigureUrl(slug));
    for (const file of [still, dial, figure]) expect(existsSync(file)).toBe(true);
    expect(statSync(dial).size + statSync(figure).size).toBeLessThan(110 * 1024);
    const dialMeta = await sharp(readFileSync(dial)).metadata();
    const figureMeta = await sharp(readFileSync(figure)).metadata();
    expect([dialMeta.width, dialMeta.height]).toEqual([
      Math.round(720 * SIGN_CARD_DIAL.w / SIGN_CARD_CROP.w),
      Math.round(720 * SIGN_CARD_DIAL.h / SIGN_CARD_CROP.w),
    ]);
    expect([figureMeta.width, figureMeta.height, figureMeta.hasAlpha]).toEqual([720, 480, true]);
  });
});
