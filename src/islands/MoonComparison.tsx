import { useRef, useState } from 'preact/hooks';
import { signForLongitude, formatLongitude } from '../lib/signs';
import { signIcon } from '../lib/sign-icon';
import { distance, moonChange, readPair, type NoonPair, type Point } from '../home/moon-comparison';
import { MoonDial } from './MoonDial';

interface Reference {
  sun: number | null;
  asc?: number | null;
  natal?: readonly Point[];
}

export function MoonChangeView({ pair, sun, natal, asc, live = false }: Reference & { pair: NoonPair; live?: boolean }) {
  const [index, setIndex] = useState(1);
  const [moved, setMoved] = useState(false);
  const { labels, headline, delta } = moonChange(pair, sun);
  const lon = index ? pair.to : pair.from;
  const sign = signForLongitude(lon);
  const personal = sun !== null;
  const points = personal ? natal ?? [{ body: 'Sun', lon: sun }] : pair.sky?.[index] ?? [];
  const anchor = personal ? sun : points.find(p => p.body === 'Sun')?.lon;
  const sunSign = anchor == null ? null : signForLongitude(anchor);
  const gap = personal ? distance(lon, sun) : null;
  const title = gap !== null && gap > 179 ? 'The Moon faces your Sun' :
    index ? headline : 'The Moon in ' + sign.name;

  return (
    <>
      <p class="kicker">{labels[index]} · Noon UTC</p>
      <h2 id="moon-delta-heading">{personal ? 'Your sky' : 'The sky'} {live && (index ? 'today' : 'yesterday')}</h2>
      <div class="moon-pair__dates" role="group" aria-label="Compare dates">
        {labels.map((label, i) => <button type="button" key={label} aria-pressed={index === i}
          onClick={() => { if (index !== i) { setMoved(true); setIndex(i); } }}>
          {live ? i ? 'Today' : 'Yesterday' : label}
        </button>)}
      </div>
      <MoonDial moon={lon} previous={index ? pair.from : pair.to} asc={personal && Number.isFinite(asc) ? asc! : 0}
        points={points} personal={personal} moved={moved} />
      <div class="moon-pair__key">
        {sunSign && <span><img src={signIcon(48, sunSign.slug)} width="16" height="16" alt="" />{personal ? 'Your Sun' : 'Sun'} in {sunSign.name}</span>}
        <span><img src={signIcon(48, sign.slug)} width="16" height="16" alt=""/>Moon in {sign.name}</span>
      </div>
      <div aria-live="polite" aria-atomic="true">
        <h3>{title}</h3>
        <p>{labels[index]} · {formatLongitude(lon)}<br />
          {gap === null ? delta.toFixed(1) + '° of movement in 24 hours' : gap.toFixed(1) + '° from your birth Sun'}</p>
      </div>
      <a class="btn btn--primary" href={personal ? '/today/' : '/birth-chart/'}>
        {personal ? 'Read my day' : 'Get your free birth chart'}<span class="orb" aria-hidden="true">→</span>
      </a>
    </>
  );
}

export default function MoonComparison({ guest, ...reference }: Reference & { guest?: boolean }) {
  const sheet = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const pair = typeof document === 'undefined' ? null
    : readPair(document.querySelector('meta[name="zodiacs-moon-pair"]')?.getAttribute('content') ?? null);
  const now = new Date();
  // Use relative labels only when the reader's calendar agrees with the edition.
  const live = pair && now.toLocaleDateString('en-CA') === pair.date && now.toISOString().slice(0, 10) === pair.date;
  if (!pair && !guest) return null;
  return (
    <div class={guest ? 'moon-guest' : 'moon-owner'}>
      <button type="button" class="moon-compare" aria-haspopup="dialog"
        onClick={() => { setOpen(true); sheet.current?.showModal(); }}>Compare dates</button>
      <dialog class="moon-pair" ref={sheet} aria-labelledby="moon-delta-heading" onClose={() => setOpen(false)}>
        <button class="moon-close" type="button" aria-label="Close" onClick={() => sheet.current?.close()}>×</button>
        {open && (pair ? <MoonChangeView pair={pair} live={!!live} {...reference} /> :
          <h2 id="moon-delta-heading">The comparison is unavailable.</h2>)}
      </dialog>
    </div>
  );
}
