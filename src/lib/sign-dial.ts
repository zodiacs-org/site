// The Today card's dial: a clock-face background, the clock hand resting on
// the reader's own sign, that sign's figure, and the Moon on the disc of the
// sign it is in. The pictures and the numbers that place them come from
// scripts/build-sign-dial.mjs; this module only turns one sign and one house
// into markup with inline styles. Pages call it while they are built, so the
// card needs no script to draw it and the numbers never ship to the browser.
import dial from '../data/sign-dial.json';

interface Box { left: number; top: number; width: number; height: number }
interface HandRest { left: number; originX: number; turn: number }

const REST = dial.hand.rest as Record<string, HandRest>;
const MOON = dial.moon as Record<string, Box>;
const FIGURES = dial.figures as Record<string, Box & { shift: Record<string, number> }>;
const box = (b: Box) => `left:${b.left}%;top:${b.top}%;width:${b.width}%;height:${b.height}%`;

export interface SignDialStyles {
  /** The background, with the run of signs this reader and this Moon need in view. */
  plate: string;
  /** The hand's box; its child turns about the pivot. */
  handBox: string;
  hand: string;
  figure: string;
  /** Absent when the Moon's house is not known. */
  moon: string | null;
}

/**
 * @param sign The reader's sign.
 * @param moonHouse The house the Moon is in, counted from that sign (1 is the sign itself).
 */
export function signDial(sign: string, moonHouse?: number): SignDialStyles | null {
  const index = dial.signs.indexOf(sign);
  if (index < 0 || !FIGURES[sign]) return null;
  const known = Number.isInteger(moonHouse) && moonHouse! >= 1 && moonHouse! <= 12;
  const [own, moonSlot] = known ? dial.plan[moonHouse! - 1] : [dial.middle, null];
  const middleSign = dial.signs[(index + dial.middle - own + 12) % 12];
  const rest = REST[String(own)];
  const figure = FIGURES[sign];
  return {
    plate: `background-image:url(/assets/sign-dial/plate-${middleSign}.webp)`,
    handBox: `left:${rest.left}%;top:${dial.hand.top}%;width:${dial.hand.width}%;height:${dial.hand.height}%`,
    hand: `transform-origin:${rest.originX}% ${dial.hand.originY}%;--dial-turn:${rest.turn}deg`,
    figure: `${box({ ...figure, left: Math.round((figure.left + (figure.shift[String(own)] ?? 0)) * 100) / 100 })};background-image:url(/assets/sign-dial/fig-${sign}.webp)`,
    moon: moonSlot === null ? null : box(MOON[String(moonSlot)]),
  };
}

/** The inside of the card's `.today-dial` element, or an empty string for an unknown sign. */
export function signDialHtml(sign: string, moonHouse?: number): string {
  const dial = signDial(sign, moonHouse);
  if (!dial) return '';
  return `<span class="today-dial__scene">`
    + `<span class="today-dial__plate" style="${dial.plate}"></span>`
    + `<span class="today-dial__hand" style="${dial.handBox}"><span style="${dial.hand}"></span></span>`
    + `<span class="today-dial__figure" style="${dial.figure}"></span>`
    + (dial.moon ? `<span class="today-dial__moon" style="${dial.moon}"></span>` : '')
    + `</span>`;
}
