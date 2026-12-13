import { useRef, useState } from 'preact/hooks';
import { signForLongitude, formatLongitude } from '../lib/signs';
import { distance, moonChange, readPair, type NoonPair } from '../home/moon-comparison';
import { meanLunarPhase, skyHorizonLitPath } from './SkyHorizonArc';

export function MoonChangeView({ pair, sun }: { pair: NoonPair; sun: number | null }) {
  const [index, setIndex] = useState(1);
  const { labels, headline, delta, marker } = moonChange(pair, sun);
  const lon = index ? pair.to : pair.from;
  const sign = signForLongitude(lon);
  const phase = meanLunarPhase(Date.parse(pair.date + 'T12:00:00Z') - (1 - index) * 86400000);
  const point = (t: number) => ({ x: 56 + 168 * t, y: 60 - 72 * t * (1 - t) });
  const pos = point(index);
  const pin = marker === null ? null : point(marker);
  return (
    <>
      <p class="kicker">Noon UTC on both dates</p>
      <h2 id="moon-delta-heading">{headline}</h2>
      <svg aria-hidden="true" viewBox="0 0 280 107" width="280" height="107">
        <path d="M10 87H270 M56 60Q140 24 224 60" fill="none" stroke="var(--ink-2)" stroke-opacity=".5" />
        {Array.from({ length: 25 }, (_, i) =>
          <path key={i} d={`M${20 + i * 10} 87v${i % 6 ? 3 : 6}`} stroke="var(--ink-2)" stroke-opacity=".5" />)}
        {pin && sun !== null && <g stroke={signForLongitude(sun).hue}>
          <path d={`M${pin.x} 22V87`} stroke-dasharray="2 3" />
          <circle cx={pin.x} cy={pin.y} r="4" fill="var(--void-1)" />
          <text x={Math.min(248, Math.max(32, pin.x))} y="14" stroke="none" text-anchor="middle" fill={signForLongitude(sun).hue} font-size="12">Your Sun</text>
        </g>}
        <path class="moon-pair__path" d="M56 60Q140 24 224 60" pathLength="1" fill="none" stroke={sign.hue} stroke-width="1.5" />
        <circle cx={point(1 - index).x} cy="60" r="10" fill="none" stroke="var(--ink-2)" stroke-dasharray="2 3" />
        <g transform={`translate(${pos.x} ${pos.y})`}><g class="moon-pair__orb" key={index} style={{ '--dx': index ? '-168px' : '168px' }}>
          <circle r="13" fill="var(--void-2)" stroke={sign.hue} />
          {phase.illumination > 0.005 && <path d={skyHorizonLitPath(phase.illumination, phase.waxing, 0, 0, 13)} fill="var(--ink-0)" />}
        </g></g>
      </svg>
      <div class="moon-pair__dates" role="group" aria-label="Compare dates">
        {labels.map((label, i) => <button type="button" key={label} aria-pressed={index === i}
          style={{ '--tint': signForLongitude(i ? pair.to : pair.from).hue }} onClick={() => setIndex(i)}>{label}</button>)}
      </div>
      <p aria-live="polite" aria-atomic="true">{labels[index]} · {formatLongitude(lon)}
        <br />{sun === null ? delta.toFixed(1) + '° of movement in 24 hours' : distance(lon, sun).toFixed(1) + '° from your birth Sun'}
      </p>
    </>
  );
}

export default function MoonComparison({ sun }: { sun: number | null }) {
  const sheet = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const pair = typeof document === 'undefined' ? null
    : readPair(document.querySelector('meta[name="zodiacs-moon-pair"]')?.getAttribute('content') ?? null);
  if (!pair) return null;
  return (
    <>
      <button type="button" class="moon-compare" aria-haspopup="dialog"
        onClick={() => { setOpen(true); sheet.current?.showModal(); }}>Compare dates</button>
      <dialog class="moon-pair" ref={sheet} aria-labelledby="moon-delta-heading" onClose={() => setOpen(false)}>
        {open && <MoonChangeView pair={pair} sun={sun} />}
        <button class="btn btn--ghost" type="button" onClick={() => sheet.current?.close()}>Close</button>
      </dialog>
    </>
  );
}
