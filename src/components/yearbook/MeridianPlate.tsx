/**
 * The 2027 almanac's hero instrument: the Meridian Plate
 * (./scenes/meridian-plate.ts) in a square box the stylesheet sizes before
 * anything loads, a band reserved under it for the month lens, and a bezel
 * of twelve month links. Nothing moves when it draws.
 *
 * The box holds the plate's still as a vector mark (AlmanacEmblemPrint),
 * which is what shows before the scene arrives, without JavaScript and in
 * print. The scene's code is fetched only when the box nears the viewport;
 * the canvas is drawn at the box's size times the device pixel ratio (up to
 * 2), fades in over the still once its first frame is drawn, and turns on
 * requestAnimationFrame only while the box is on screen and the tab is
 * visible, its clock stopping while it is paused, as CanvasFigure's scenes
 * do (src/components/art/CanvasFigure.tsx). Under reduced motion the still
 * frame is drawn once.
 *
 * Pointing at a season, or reaching a month on the bezel by keyboard, lifts
 * that month on the plate and shows its shared dates in the lens. Choosing a
 * month goes to its page in the almanac when it is open, and otherwise to its
 * chapter below the almanac; on a touch screen the first tap shows the month
 * and a second goes. The canvas itself is hidden from assistive technology:
 * the bezel's links are the way in, and they work without JavaScript.
 *
 * A translated page hands the plate its words (`words`, from
 * src/lib/yearbook/plate-words.ts); the English page hands it none and the
 * plate says them in English.
 */
import { useEffect, useRef, useState } from 'preact/hooks';
import { ALMANAC_WORDS as W } from '../../lib/yearbook/copy';
import { MONTH_SEASON_SIGNS } from '../../lib/yearbook/edition';
import { plateWords, type PlateWords } from '../../lib/yearbook/plate-words';
import { monthAtPoint, type PlateMarks } from '../../lib/yearbook/sky-marks';
import type { Scene, ScenePalette, SceneView } from '../art/scenes/scene';
import AlmanacEmblemPrint from './AlmanacEmblemPrint';

export interface PlateMonth {
  /** "2027-02": the month's chapter is #yb-chapter-2027-02, its page in the almanac #yb-month-2027-02. */
  key: string;
  name: string;
  /** The dates everyone shares in the month, by UTC day, as the chapters list them: "Feb 6 Annular solar eclipse". */
  events: string[];
}

interface Props {
  marks: PlateMarks;
  months: PlateMonth[];
  /** The page's language; English without it. */
  words?: PlateWords;
}

type PlateModule = typeof import('./scenes/meridian-plate');
const loadPlate = (): Promise<PlateModule> => import('./scenes/meridian-plate');

const MAX_DPR = 2;
/** The longest step the clock takes after a dropped frame, in seconds. */
const MAX_STEP = 0.1;

function tokenRgb(element: Element, token: string, fallback: string): string {
  const value = getComputedStyle(element).getPropertyValue(token).trim();
  const hex = /^#([0-9a-f]{6})$/iu.exec(value)?.[1];
  if (!hex) return fallback;
  const n = Number.parseInt(hex, 16);
  return `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}`;
}

const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** A month's page in the almanac when it is open, else nothing. */
function monthPage(key: string): HTMLElement | null {
  return document.getElementById(`yb-month-${key}`)?.closest<HTMLElement>('.yb-month') ?? null;
}

export default function MeridianPlate({ marks, months, words }: Props) {
  const P = words ?? plateWords(W, marks.eclipses.length, marks.loops.length);
  const box = useRef<HTMLDivElement>(null);
  const surface = useRef<HTMLCanvasElement>(null);
  const plate = useRef<PlateModule | null>(null);
  const repaint = useRef<() => void>(() => {});
  const pointerKind = useRef('mouse');
  const [pointed, setPointed] = useState(-1);
  const [chosen, setChosen] = useState(-1);
  const [over, setOver] = useState(false);
  const shown = pointed >= 0 ? pointed : chosen;
  const shownRef = useRef(shown);
  shownRef.current = shown;

  useEffect(() => {
    const frame = box.current;
    const canvas = surface.current;
    const ctx = canvas?.getContext('2d');
    if (!frame || !canvas || !ctx || typeof IntersectionObserver === 'undefined') return;

    const still = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    let alive = true;
    let scene: Scene | null = null;
    let palette: ScenePalette = { ink: '238,241,247', line: '142,150,171' };
    let onScreen = false;
    let requested = false;
    let raf = 0;
    let last = 0;
    let clock = 0;
    let scale = 1;
    let offsetX = 0;
    let offsetY = 0;

    const fit = () => {
      if (!scene) return false;
      const { width, height } = frame.getBoundingClientRect();
      if (width < 1 || height < 1) return false;
      const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
      const pixelWidth = Math.round(width * dpr);
      const pixelHeight = Math.round(height * dpr);
      if (canvas.width !== pixelWidth) canvas.width = pixelWidth;
      if (canvas.height !== pixelHeight) canvas.height = pixelHeight;
      scale = Math.min(pixelWidth / scene.width, pixelHeight / scene.height);
      offsetX = (pixelWidth - scene.width * scale) / 2;
      offsetY = (pixelHeight - scene.height * scale) / 2;
      return true;
    };

    const paint = (t: number) => {
      if (!scene || !alive) return;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.setTransform(scale, 0, 0, scale, offsetX, offsetY);
      const view: SceneView = { x0: -offsetX / scale, y0: -offsetY / scale, w: canvas.width / scale, h: canvas.height / scale };
      scene.draw(ctx, t, view, { images: [], palette });
      frame.classList.add('is-drawn');
    };

    const moving = () => alive && scene !== null && onScreen && !document.hidden && !still?.matches;
    const now = () => (still?.matches ? scene?.still ?? 0 : clock);

    const tick = (time: number) => {
      raf = 0;
      if (!moving()) return;
      clock += Math.min((time - last) / 1000, MAX_STEP);
      last = time;
      paint(clock);
      raf = requestAnimationFrame(tick);
    };

    const update = () => {
      if (moving()) {
        if (!raf) {
          last = performance.now();
          raf = requestAnimationFrame(tick);
        }
        return;
      }
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      if (scene && still?.matches) paint(now());
    };

    /** Redraw the current frame when nothing else will (paused, or reduced motion). */
    const refresh = () => {
      if (!scene || !fit()) return;
      if (!raf) paint(now());
    };
    repaint.current = refresh;

    const start = async () => {
      try {
        const loaded = await loadPlate();
        if (!alive) return;
        const hues = Object.fromEntries(MONTH_SEASON_SIGNS.map((sign) => [sign, tokenRgb(frame, `--sign-${sign}`, '198,204,218')]));
        loaded.setPlateData({ marks, hues });
        loaded.setPlateLabels(P.short, P.cursor);
        loaded.setPlateFocus(shownRef.current);
        plate.current = loaded;
        scene = loaded.default;
        clock = scene.start ?? 0;
        palette = { ink: tokenRgb(frame, '--ink-0', palette.ink), line: tokenRgb(frame, '--ink-2', palette.line) };
        if (!fit()) return;
        paint(now());
        update();
      } catch {
        // A plate that fails to load leaves its still in place; the bezel and the chapters still work.
      }
    };

    const watch = new IntersectionObserver((entries) => {
      onScreen = entries.some((entry) => entry.isIntersecting);
      if (onScreen && !requested) {
        requested = true;
        void start();
      }
      update();
    }, { rootMargin: '120px 0px' });
    watch.observe(frame);
    const resized = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(refresh);
    resized?.observe(frame);
    document.addEventListener('visibilitychange', update);
    still?.addEventListener?.('change', update);

    return () => {
      alive = false;
      repaint.current = () => {};
      if (raf) cancelAnimationFrame(raf);
      watch.disconnect();
      resized?.disconnect();
      document.removeEventListener('visibilitychange', update);
      still?.removeEventListener?.('change', update);
    };
  }, []);

  // The month a reader points at lights on the plate at once, paused or not.
  useEffect(() => {
    plate.current?.setPlateFocus(shown);
    repaint.current();
  }, [shown]);

  const monthUnder = (event: MouseEvent) => {
    const rect = box.current?.getBoundingClientRect();
    if (!rect || rect.width < 1) return -1;
    return monthAtPoint((event.clientX - rect.left) / rect.width - 0.5, (event.clientY - rect.top) / rect.height - 0.5);
  };

  /** To a month's page in the almanac when it is open, else to its chapter. */
  const go = (index: number, byKey = false) => {
    const key = months[index].key;
    const target = monthPage(key) ?? document.getElementById(`yb-chapter-${key}`);
    if (!target) return;
    target.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'start' });
    if (!byKey) return;
    const heading = target.querySelector<HTMLElement>('h2') ?? target;
    if (!heading.hasAttribute('tabindex')) heading.setAttribute('tabindex', '-1');
    heading.focus({ preventScroll: true });
  };

  const month = shown >= 0 ? months[shown] : null;
  return (
    <div class="yb-plate">
      <div
        class="yb-plate__box"
        ref={box}
        data-pointing={over ? '' : undefined}
        onPointerDown={(event) => { pointerKind.current = event.pointerType || 'mouse'; }}
        onPointerMove={(event) => {
          if (event.pointerType !== 'mouse') return;
          const index = monthUnder(event);
          setOver(index >= 0);
          setPointed(index);
        }}
        onPointerLeave={() => { setOver(false); setPointed(-1); }}
        onClick={(event) => {
          const index = monthUnder(event);
          if (index < 0) return;
          if (pointerKind.current !== 'mouse' && chosen !== index) {
            setChosen(index);
            return;
          }
          setChosen(index);
          go(index);
        }}
      >
        <AlmanacEmblemPrint class="yb-plate__still" even marks={marks} size={440} />
        <canvas ref={surface} class="yb-plate__canvas" aria-hidden="true" />
      </div>
      <div class="yb-plate__band">
        <div class="yb-plate__lens" data-rest={month ? undefined : ''} aria-hidden="true">
          {month
            ? <>
              <span class="yb-plate__name">{P.titles[shown]}</span>
              <span class="yb-plate__season" style={`--crest:var(--sign-${MONTH_SEASON_SIGNS[shown]})`}><i />{P.seasons[shown]}</span>
              {month.events.length
                ? <ul class="yb-plate__events">{month.events.map((event) => <li key={event}>{event}</li>)}</ul>
                : <span class="yb-plate__events">{P.quiet}</span>}
            </>
            : <span class="yb-plate__rest">{P.rest}</span>}
        </div>
      </div>
      <ol class="yb-plate__bezel" aria-label={P.months}>
        {months.map((entry, index) => (
          <li key={entry.key}>
            <a
              class="yb-plate__month"
              href={`#yb-chapter-${entry.key}`}
              style={`--crest:var(--sign-${MONTH_SEASON_SIGNS[index]})`}
              aria-label={entry.name}
              data-on={index === shown ? '' : undefined}
              onMouseEnter={() => setPointed(index)}
              onMouseLeave={() => setPointed(-1)}
              onFocus={() => setChosen(index)}
              onBlur={() => setChosen(-1)}
              onClick={(event) => {
                // Without an open page for the month the link goes to its chapter, as it does without JavaScript.
                if (!monthPage(entry.key)) return;
                event.preventDefault();
                go(index, event.detail === 0);
              }}
            >{P.initials[index]}<i aria-hidden="true" /></a>
          </li>
        ))}
      </ol>
    </div>
  );
}
