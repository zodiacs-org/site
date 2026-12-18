/**
 * The phone sign card's moving picture. As the page scrolls, the clock face
 * turns a few degrees under the sign's figure, which stays still, so the
 * figure reads as a carved piece standing above the dial.
 *
 * The still card (public/assets/sign-card/<sign>-720.webp) stays the picture
 * everywhere else: browsers without scroll-driven animations fetch only it,
 * and so does anyone who asks for reduced motion. Where the picture moves it
 * is two files instead, both cut by scripts/build-sign-art.mjs from the same
 * scene as the still:
 *
 *   <sign>-dial-900.webp     the clock face alone, with spare picture round the card's cut
 *   <sign>-figure-720.webp   the figure and its two cast shadows on a clear ground, the card's cut
 *
 * At rest the two lie exactly where the still has them. The dial turns about
 * the middle of the circle its band of discs is drawn on, so the discs travel
 * along the band and the band never comes nearer the figure. The figure's
 * shadow is in the figure's file, so it stays with the figure.
 *
 * Plain JavaScript: the generator imports these numbers to cut the files and
 * to check that no turn shows an edge of the picture or puts a disc under the
 * figure, and Today and the Signs tab build their CSS from the same numbers
 * at build time. No script runs in the browser for it.
 */

/** The background the sign pictures are made on, in its own pixels. */
export const SIGN_ART_SIZE = Object.freeze({ w: 4992, h: 3328 });

/** The still card's 3:2 cut of that background (sign-card/<sign>-720.webp). */
export const SIGN_CARD_CROP = Object.freeze({ x0: 499, y0: 133, w: 3994, h: 2662 });

/**
 * The turning layer: the part of the background a card can show while it
 * turns (the full width, so the dial has room to move), the middle of the
 * band's circle that it turns about, and how far it turns, in degrees
 * clockwise. The generator measures the circle again from the discs and
 * refuses to run if it has moved.
 */
export const SIGN_CARD_DIAL = Object.freeze({
  x0: 0,
  y0: 150,
  w: 4992,
  h: 2650,
  centre: Object.freeze([4737, 8391]),
  turn: 3.2,
});

/** The art's height over its width on the cards this is cut for (Today and the Signs tab, 320 to 760px wide). */
export const SIGN_CARD_WINDOW = Object.freeze({ minRatio: 0.25, maxRatio: 0.65 });

/**
 * Pixels of scrolling, from the top of the page, between which the dial makes
 * its whole turn, slowing to a stop. Today opens with the Moon, so the card
 * stands at the foot of the first screen: the turn begins once its picture
 * has come in and ends as the card reaches the top. It follows the page's own
 * scroll and not the card's place on the screen: the text above the card
 * changes height with each day's sentence, and a turn measured from the card
 * would start part turned on a short day and late on a long one.
 */
export const SIGN_CARD_TURN_SCROLL = Object.freeze([120, 480]);

/** The two layer files for a sign. */
export const signCardDialUrl = (slug) => `/assets/sign-card/${slug}-dial-900.webp?v=vespro`;
export const signCardFigureUrl = (slug) => `/assets/sign-card/${slug}-figure-720.webp?v=vespro`;

const num = (value) => String(Number(value.toFixed(5)));

/**
 * The CSS for a card that already shows the still in its ::before over the
 * grid area `art`, bled to the card's edges by `pad` at the sides and by
 * `bleed` below, at `background-position: 50% 30%` and `cover`, with the
 * still's fade at the bottom. Everything it adds sits inside
 * `@media (max-width: <maxWidth>) and (prefers-reduced-motion: no-preference)`
 * and `@supports` for scroll-driven animations, so the still stays as it is
 * everywhere else.
 *
 * @param {object} options
 * @param {string[]} options.slugs the twelve sign slugs
 * @param {(slug: string) => string} options.signCard selector for one sign's card, which carries the layer files
 * @param {string} options.card selector for the card that shows the picture
 * @param {number} options.maxWidth the media query's width
 * @param {number} [options.pad] the card's side padding the picture bleeds across
 * @param {number} [options.bleed] how far the picture runs below its grid area
 * @param {string} [options.enter] the still's entrance, kept for the figure: an animation name; the dial fades in alongside
 */
export function signCardGlideCss({ slugs, signCard, card, maxWidth, pad = 18, bleed = 22, enter }) {
  const C = SIGN_CARD_CROP;
  const D = SIGN_CARD_DIAL;
  // B is the width of the picture's box, the card's padding box. Every
  // length below is a share of it, so the picture keeps its proportions at
  // any width; heights add a share of the box's own height (the % terms)
  // just as the still's `50% 30%` does.
  const B = `(100cqw + ${2 * pad}px)`;
  const k = (factor) => `${num(factor)} * ${B}`;
  const left = (C.x0 - D.x0) / C.w;
  const right = (D.x0 + D.w - (C.x0 + C.w)) / C.w;
  const dialTop = (0.3 * (D.h - C.h) + D.y0 - C.y0) / C.w;
  const originX = (D.centre[0] - D.x0) / C.w;
  const originY = (D.centre[1] - C.y0 - 0.3 * C.h) / C.w;
  const dialIn = enter ? 'sign-card-dial-in 700ms cubic-bezier(0.22, 1, 0.36, 1) both, ' : '';
  const dialTimeline = enter ? 'auto, ' : '';
  const dialRange = enter ? 'normal, ' : '';
  const range = SIGN_CARD_TURN_SCROLL.map((at) => `${at}px`).join(' ');
  return [
    `@media (max-width: ${maxWidth}px) and (prefers-reduced-motion: no-preference) {`,
    `@supports (animation-timeline: scroll()) and (animation-range: normal) {`,
    ...slugs.map((slug) => `${signCard(slug)}{--sign-card-dial:url('${signCardDialUrl(slug)}');--sign-card-figure:url('${signCardFigureUrl(slug)}')}`),
    `${card}{container-type:inline-size;isolation:isolate}`,
    // The dial: wider than the card by the spare picture each side, which the
    // card's own rounded clip hides, turning about the band's centre.
    `${card}::before{z-index:-2;margin:0 calc(-${pad}px - ${k(right)}) -${bleed}px calc(-${pad}px - ${k(left)});`
      + `background:var(--void-2) var(--sign-card-dial) 0 calc(30% + ${k(dialTop)})/calc(${k(D.w / C.w)}) calc(${k(D.h / C.w)}) no-repeat;`
      + `transform-origin:calc(${k(originX)}) calc(30% + ${k(originY)});`
      + `animation:${dialIn}sign-card-turn linear both;animation-timeline:${dialTimeline}scroll(root block);animation-range:${dialRange}${range}}`,
    // The figure and its shadows, still, over the dial, under the words.
    `${card}::after{content:'';z-index:-1;grid-area:art;place-self:stretch;margin:0 -${pad}px -${bleed}px;pointer-events:none;`
      + `background:var(--sign-card-figure) 50% 30%/cover no-repeat;`
      + `-webkit-mask-image:linear-gradient(180deg,#000 52%,transparent);mask-image:linear-gradient(180deg,#000 52%,transparent);`
      + `transform-origin:50% 30%${enter ? `;animation:${enter} 700ms cubic-bezier(0.22, 1, 0.36, 1) both` : ''}}`,
    `}`,
    `}`,
    `@keyframes sign-card-turn{from{rotate:0deg;animation-timing-function:cubic-bezier(0.333, 0.667, 0.667, 1)}to{rotate:${num(D.turn)}deg}}`,
    enter ? `@keyframes sign-card-dial-in{from{opacity:0}to{opacity:1}}` : '',
  ].join('');
}
