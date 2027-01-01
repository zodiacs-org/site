import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const source = readFileSync(new URL('./ChartCalculator.tsx', import.meta.url), 'utf8');
const chunk = readFileSync(new URL('./ChartWheel.ts', import.meta.url), 'utf8');
const wheel = readFileSync(new URL('../lib/wheel/Wheel.tsx', import.meta.url), 'utf8');

describe('the interactive wheel takes its helpers after render', () => {
  it('loads them with the lazy wheel chunk, never from Wheel.tsx, so the shared drawing keeps its bytes', () => {
    expect(chunk).toContain("export { applyAspectPartners, attachWheelTouch, wheelTouchModel } from '../lib/wheel/wheel-assist';");
    expect(wheel).not.toMatch(/wheel-assist/u);
    expect(source).not.toMatch(/from '\.\.\/lib\/wheel\/wheel-assist'/u);
  });

  it('outlines the selected aspect\'s partners on the interactive wheel only, at once under reduced motion or keyboard focus', () => {
    expect(source).toContain("querySelector<SVGSVGElement>('svg.wheel--interactive')");
    expect(source).toContain("matchMedia?.('(prefers-reduced-motion: reduce)').matches");
    expect(source).toContain("wheelboxRef.current?.matches(':focus-visible')");
    expect(source).toContain('wheelViews.applyAspectPartners(svg, wheelAssistRef.current.selection, { instant });');
  });

  it('attaches the touch resolver once per drawn wheel, a second touch on the same thing clears it, and detaches on unmount', () => {
    expect(source).toMatch(/if \(wheelTouchRef\.current && wheelTouchRef\.current\.svg !== svg\) \{\s*wheelTouchRef\.current\.detach\(\);/u);
    expect(source).toContain('select(current && entityId(current) === entityId(ref) ? null : ref);');
    expect(source).toContain('useEffect(() => () => { wheelTouchRef.current?.detach(); wheelTouchRef.current = null; }, []);');
  });

  it('resolves touches against the scene on screen, with houses only when the wheel draws them', () => {
    expect(source).toContain('const shownScene = viewScene ?? scene;');
    expect(source).toContain('const housesShown = Boolean(viewCusps);');
    expect(source).toContain('touchModel(shownScene, wheelAspects, { housesShown })');
  });
});

describe('the tour on a phone', () => {
  it('knows whether the chart is saved, for the finale', () => {
    expect(source.match(/saved=\{saved === 'saved'\}/gu)?.length).toBeGreaterThanOrEqual(2);
  });

  it('lifts the wheel to the top of the screen at once, never smoothly and never centred', () => {
    expect(source).toContain('const visibleTop = 8;');
    expect(source).toContain("window.scrollBy({ top: rect.top - visibleTop, behavior: 'instant' });");
  });
});
