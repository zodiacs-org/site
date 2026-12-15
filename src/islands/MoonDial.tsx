import { SIGNS, signForLongitude } from '../lib/signs';
import { signIcon } from '../lib/sign-icon';
import { PLANET_GLYPH } from '../lib/glyphs/paths';

import { distance, type Point } from '../home/moon-comparison';

// The chart uses raw SVG paths. PlanetGlyph also has an HTML wrapper.
function DialGlyph({ body, size }: { body: string; size: number }) {
  return <svg x={-size / 2} y={-size / 2} width={size} height={size} viewBox="0 0 24 24"
    fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"
    dangerouslySetInnerHTML={{ __html: PLANET_GLYPH[body] }} />;
}

const turn = Math.PI / 180;
const bodies = ['Sun','Moon','Mercury','Venus','Mars','Jupiter','Saturn','Uranus','Neptune','Pluto'];

// Leave the Sun fixed. Leader lines keep a crowded glyph tied to its exact degree.
export function placeMarkers(points: readonly Point[]) {
  const placed: { body: string; lon: number; label: number }[] = [];
  for (const body of bodies) {
    const point = points.find(p => p?.body === body && Number.isFinite(p.lon) && p.lon >= 0 && p.lon < 360);
    if (!point) continue;
    for (let step = 0; step < 360; step++) {
      const offset = Math.ceil(step / 2) * (step % 2 ? 1 : -1);
      const label = (point.lon + offset + 360) % 360;
      if (placed.every(p => distance(p.label, label) >= (p.body === 'Sun' ? 16 : 14))) {
        placed.push({ body, lon: point.lon, label });
        break;
      }
    }
  }
  return placed;
}

export function MoonDial({ moon, previous, asc, points, personal, moved }: {
  moon: number; previous: number; asc: number; points: readonly Point[]; personal: boolean; moved: boolean;
}) {
  const angle = (lon: number) => 180 + asc - lon;
  const xy = (r: number, lon: number) => ({
    x: 170 + Math.cos(angle(lon) * turn) * r, y: 170 + Math.sin(angle(lon) * turn) * r,
  });
  const at = (r: number, lon: number) => {
    const { x, y } = xy(r, lon);
    return `${x} ${y}`;
  };
  const current = signForLongitude(moon);
  const markers = placeMarkers(points);
  const sun = markers.find(p => p.body === 'Sun');
  const shift = (moon - previous + 540) % 360 - 180;

  return (
    <svg class="moon-dial" aria-hidden="true" viewBox="0 0 340 340">
      {SIGNS.map((sign, i) => {
        const lon = i * 30 + 15;
        const selected = sign === current || (personal && sun && sign === signForLongitude(sun.lon));
        return <g key={sign.slug} transform={`translate(${at(144, lon)})`}>
          <g transform={`rotate(${angle(lon)}) translate(-144 0)`} fill="none" stroke={sign.hue}>
            <path d="M139.6 -35.3 A144 144 0 0 1 139.6 35.3" stroke-width="29" opacity={selected ? '.23' : '.12'} />
            <path d="M154 -39 A159 159 0 0 1 154 39" stroke-width={selected ? 2 : 1} />
          </g>
          <image href={signIcon(48, sign.slug)} x="-11.5" y="-11.5" width="23" height="23" />
          {selected && <circle r="14" stroke={sign.hue} fill="none" />}
        </g>;
      })}
      <circle cx="170" cy="170" r="127" fill="none" stroke="var(--hair-2)" />
      {Array.from({length: 72}, (_, i) => <path key={i}
        d={`M${at(127, i * 5)} L${at(i % 6 ? 124 : 119, i * 5)}`} stroke="var(--hair-2)" />)}
      {personal && sun && <path d={`M${at(87, sun.lon)} L${at(111, moon)}`} fill="none" stroke={current.hue} stroke-dasharray="3 3"/>}
      {markers.map(({ body, lon, label }) => {
        const primary = body === 'Sun';
        const tint = signForLongitude(lon).hue;
        const size = primary ? 20 : 15;
        return <g key={body}>
          <path d={`M${at(127, lon)} L${at(86, label)}`} stroke={tint} opacity=".58" stroke-width=".8"/>
          <g transform={`translate(${at(86, label)})`} style={{ color: primary ? tint : 'var(--ink-1)' }}>
            <circle r={primary ? 11.5 : 9} stroke={primary ? tint : 'var(--hair-2)'} fill="var(--void-2)" />
            <DialGlyph body={body} size={size} />
          </g>
        </g>;
      })}
      <g transform={`translate(${at(111, previous)})`}><circle r="4" stroke={current.hue} fill="var(--void-1)" /></g>
      <g class={moved ? 'moon-pair__orb' : ''} key={moon} style={{ '--shift': shift + 'deg' }}>
        <g transform={`translate(${at(111, moon)})`} style={{ color: 'var(--void-1)' }}>
          <circle r="15" fill={current.hue} opacity=".24"/>
          <circle r="12.5" fill={current.hue} />
          <DialGlyph body="Moon" size={20} />
        </g>
      </g>
      <circle cx="170" cy="170" r="67" fill="var(--void-1)" stroke={current.hue} stroke-opacity=".5" />
      <image href={signIcon(48, current.slug)} x="153" y="125" width="34" height="34" />
      <text x="170" y="186" text-anchor="middle" fill="var(--ink-0)" font-size="21" font-family="var(--font-serif)">{current.name}</text>
      <text x="170" y="206" text-anchor="middle" fill={current.hue} font-size="11" font-family="var(--font-mono)">Moon · {(moon % 30).toFixed(2)}°</text>
    </svg>
  );
}
