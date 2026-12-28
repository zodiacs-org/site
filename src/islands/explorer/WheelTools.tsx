import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { ChartSceneModel } from '../../lib/scene/types';
import { signIndexOf } from '../../lib/profile/settled-signs';
import { formatLongitude, SIGNS } from '../../lib/signs';
import { signIcon } from '../../lib/sign-icon';
import type { ThreeSigns } from './sign-print';
import './WheelTools.css';

type Point = { x: number; y: number };
export function wheelPoint(anchor: number, longitude: number, radius: number): Point {
  // Percent of the 110% padded natal viewBox. Displayed markers use their
  // fanned coordinates, readings use the unmodified ecliptic longitude.
  const a = (longitude - anchor) * Math.PI / 180;
  return { x: 50 - radius * Math.cos(a) / 1.1, y: 50 + radius * Math.sin(a) / 1.1 };
}

export function toolsFor(scene: ChartSceneModel) {
  const sun = scene.bodies.find(b => b.body === 'Sun');
  const moon = scene.bodies.find(b => b.body === 'Moon');
  const asc = scene.angles?.asc;
  if (!sun || !moon || asc == null || scene.flags.includes('no-time')
    || ![sun.lon, moon.lon, asc].every(Number.isFinite)) return null;
  const signs: ThreeSigns = [signIndexOf(sun.lon), signIndexOf(moon.lon), signIndexOf(asc)];
  const main = [sun.lon, moon.lon, asc].map((lon, i) => ({
    lon, label: ['Sun', 'Moon', 'Rising'][i], sign: SIGNS[signs[i]],
    point: wheelPoint(scene.anchor.lon, signs[i] * 30 + 15, 43.5),
  }));
  const markers = scene.bodies.filter(b => b.body !== 'South Node')
    .map(b => ({ body: b.body, lon: b.lon, ...wheelPoint(scene.anchor.lon, b.drawLon, 31) }));
  return { main, markers, signs };
}

type Tools = NonNullable<ReturnType<typeof toolsFor>>;

function SignPrint({ signs, close }: { signs: ThreeSigns; close: () => void }) {
  const sheet = useRef<HTMLDialogElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [url, setUrl] = useState('');
  const [error, setError] = useState(false);
  useEffect(() => {
    let active = true;
    let file = '';
    const node = canvas.current!;
    sheet.current?.showModal();
    import('./sign-print').then(m => m.drawPrint(node, signs)).then(() => {
      if (!active) return;
      node.toBlob(blob => {
        if (!active) return;
        if (!blob) { setError(true); return; }
        file = URL.createObjectURL(blob);
        setUrl(file);
      }, 'image/png');
    }).catch(() => { if (active) setError(true); });
    return () => { active = false; if (file) URL.revokeObjectURL(file); };
  }, []);
  return (
    <dialog class="wheel-print" ref={sheet} onClose={close} aria-label="Your sign artwork">
      <button type="button" onClick={() => sheet.current?.close()}>Close</button>
      <canvas ref={canvas} width="1440" height="1760" hidden />
      {!error && <div class="wheel-print__preview">
        {url && <img width="360" height="440" src={url}
          alt={SIGNS[signs[0]].name + ' Sun, ' + SIGNS[signs[1]].name + ' Moon, ' + SIGNS[signs[2]].name + ' rising'} />}
      </div>}
      <p role="status">{error ? 'The image could not load. Close and try again.' : url
        ? 'Only the three signs appear in the image.' : 'Drawing your signs…'}</p>
      {url && <a href={url} download="zodiacs-signs.png" class="btn btn--primary">Save image</a>}
    </dialog>
  );
}

function Magnifier({ markers, exit }: { markers: Tools['markers']; exit: () => void }) {
  const [point, setPoint] = useState<Point>(markers.find(b => b.body === 'Sun') ?? markers[0]);
  const surface = useRef<HTMLDivElement>(null);
  const glass = useRef<HTMLDivElement>(null);
  const gap = (p: Point) => Math.hypot(p.x - point.x, p.y - point.y);
  const nearest = markers.reduce((a, b) => gap(a) <= gap(b) ? a : b);
  useLayoutEffect(() => {
    const el = surface.current!;
    const wheel = el.closest('.xplr__wheelbox')?.querySelector('svg.wheel--interactive');
    const target = glass.current;
    if (!wheel || !target) return;
    // Observe just the original SVG. Layer changes redraw it while the
    // lens is open. Dragging the lens never redraws or refocuses the wheel.
    const refresh = () => {
      const copy = wheel.cloneNode(true) as SVGElement;
      copy.removeAttribute('class');
      copy.querySelectorAll('[id]').forEach(n => n.removeAttribute('id'));
      copy.querySelectorAll('[tabindex]').forEach(n => n.removeAttribute('tabindex'));
      target.replaceChildren(copy);
    };
    refresh();
    const observer = new MutationObserver(refresh);
    observer.observe(wheel, { subtree: true, childList: true, attributes: true, characterData: true });
    el.focus({ preventScroll: true });
    return () => observer.disconnect();
  }, []);
  const move = (e: PointerEvent) => {
    const box = surface.current!.getBoundingClientRect();
    const limit = (f: number) => Math.min(100, Math.max(0, 100 * f));
    setPoint({x: limit((e.clientX - box.left) / box.width), y: limit((e.clientY - box.top) / box.height)});
  };
  const step = (delta: number) => setPoint(markers[(markers.indexOf(nearest) + delta + markers.length) % markers.length]);
  const clamp = (v: number) => Math.max(19, Math.min(81, v));
  const x = clamp(point.x), y = clamp(point.y);
  return <>
    <div class="wheel-tools__surface" tabIndex={0} role="group" aria-label="Drag or use the arrow keys to magnify a planet. Escape closes."
      ref={surface} onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); move(e); }}
      onPointerMove={e => { if (e.currentTarget.hasPointerCapture(e.pointerId)) move(e); }}
      onKeyDown={e => {
        if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); exit(); }
        if (['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)) {
          e.preventDefault(); step(e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 1);
        }
      }}>
      <div class="wheel-tools__glass" aria-hidden="true" inert style={{left: x + '%', top: y + '%'}}>
        <div ref={glass} style={{left: (50 - point.x * 6) + '%', top: (50 - point.y * 6) + '%'}} />
      </div>
    </div>
    <div class="wheel-tools__step">
      <button type="button" aria-label="Previous planet" onClick={() => step(-1)}>←</button>
      <span role="status">{gap(nearest) < 7 ? <>{nearest.body}<br />{formatLongitude(nearest.lon)}</> : 'Move to a planet'}</span>
      <button type="button" aria-label="Next planet" onClick={() => step(1)}>→</button>
    </div>
  </>;
}

export default function WheelTools({ scene, placement }: { scene: ChartSceneModel; placement?: number }) {
  const [pick, select] = useState<number | null>(null);
  const [zoom, setZoom] = useState(false);
  const [print, setPrint] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const returnToLens = useRef(false);
  useLayoutEffect(() => {
    if (!zoom && returnToLens.current) {
      returnToLens.current = false;
      toggle.current?.focus({ preventScroll: true });
    }
  }, [zoom]);
  const [compact, setCompact] = useState(() => globalThis.matchMedia?.('(width < 920px)').matches);
  useEffect(() => {
    const query = globalThis.matchMedia?.('(width < 920px)');
    if (!query) return;
    const update = () => setCompact(query.matches);
    update();
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);
  const tools = toolsFor(scene);
  if (!tools) return null;
  const { main, markers, signs } = tools;
  const current = compact ? placement ?? pick : pick;
  const active = zoom || current === null ? null : main[current];
  const exit = () => { returnToLens.current = true; setZoom(false); };
  return <div class="wheel-tools">
    {active && <div class="wheel-tools__overlay" key={active.label} aria-hidden="true" style={{'--hue':active.sign.hue}}>
      <svg viewBox="0 0 100 100" width="100%" height="100%">
        <circle cx="50" cy="50" r="20.8" fill="var(--void-1)" stroke="currentColor" stroke-opacity=".36" stroke-width=".3"/>
        <circle cx={active.point.x} cy={active.point.y} r="4.4" fill="none" stroke="currentColor" stroke-width=".45"/>
        <path d={`M${50+(active.point.x-50)*.53} ${50+(active.point.y-50)*.53} L${50+(active.point.x-50)*.61} ${50+(active.point.y-50)*.61}`}
          stroke="currentColor" stroke-width=".55" pathLength="1" />
      </svg>
      <div><img width="32" height="32" alt="" src={signIcon(48, active.sign.slug)} />
        <strong>{active.sign.name}</strong><span>{active.label} · {formatLongitude(active.lon).split(' ')[0]}</span></div>
    </div>}
    {zoom ? <Magnifier markers={markers} exit={exit} /> : compact && placement !== undefined ? null :
      <div role="group" aria-label="Find a sign on the wheel" class="wheel-tools__choices">
        {main.map((item, i) => <button key={item.label} type="button" aria-pressed={i === pick}
          style={{ '--hue': item.sign.hue }} onClick={() => select(pick === i ? null : i)}>
          <img width="18" height="18" src={signIcon(48, item.sign.slug)} alt="" />{item.label}
        </button>)}
      </div>}
    <div class="wheel-tools__actions">
      <button type="button" ref={toggle} aria-pressed={zoom} onClick={() => { if (zoom) exit(); else { select(null); setZoom(true); } }}>
        {zoom ? 'Close lens' : 'Magnify'}</button>
      {!zoom && <button type="button" aria-haspopup="dialog" onClick={() => setPrint(true)}>Sign artwork</button>}
    </div>
    <span class="sr-only" role="status">{active && active.label + ' · ' + formatLongitude(active.lon)}</span>
    {print && <SignPrint signs={signs} close={() => setPrint(false)} />}
  </div>;
}
