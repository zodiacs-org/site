import { describe, expect, it } from 'vitest';
import { render } from 'preact-render-to-string';
import { buildSceneModel } from '../../lib/scene/build';
import { computeChart } from '../../lib/engine/full';
import Wheel from '../../lib/wheel/Wheel';
import WheelTools, { toolsFor } from './WheelTools';
import { emphasisFor } from '../../lib/scene/emphasis';

const chart = computeChart({
  utc: new Date('1994-01-18T17:00:00Z'), latitude: 42.98, longitude: -81.25,
  timeKnown: true, houseSystem: 'whole',
});
const scene = buildSceneModel(chart);

describe('full wheel tools', () => {
  it('uses settled longitudes for the three signs', () => {
    const tools = toolsFor(scene)!;
    expect(tools.signs).toEqual([9, 0, 1]);
    const markup = render(<WheelTools scene={scene} />);
    expect(markup).toContain('Magnify');
    expect(markup).not.toMatch(/1994|17:00|81.25|42.98|<canvas|<dialog/);
  });
  it('does not offer a timed print or lens on partial results', () => {
    expect(toolsFor({ ...scene, angles: null })).toBeNull();
    expect(toolsFor({ ...scene, flags: ['no-time'] })).toBeNull();
    expect(toolsFor({ ...scene, bodies: scene.bodies.filter(b => b.body !== 'Moon') })).toBeNull();
    expect(render(<WheelTools scene={{...scene, angles:null}} />)).toBe('');
  });
  it('matches the real wheel markers even in the crowded Capricorn cluster', () => {
    const svg = render(<Wheel bodies={chart.bodies} asc={chart.angles?.asc} interactive={{
      scene, onSelect: () => {}, selection: null, label: 'Wheel', emphasis: emphasisFor(scene, null),
    }} />);
    const tools = toolsFor(scene)!;
    for (const p of tools.markers) {
      const circle = svg.split('data-body-marker="' + p.body + '"')[1].split('/>')[0];
      const x = Number(circle.match(/cx="([^"]+)"/)?.[1]);
      const y = Number(circle.match(/cy="([^"]+)"/)?.[1]);
      expect((x + 21) / 4.62).toBeCloseTo(p.x, 4);
      expect((y + 21) / 4.62).toBeCloseTo(p.y, 4);
      expect(p.lon).toBe(chart.bodies.find(b => b.body === p.body)?.lon);
    }
  });
});
