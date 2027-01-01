import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { natalPointText } from './TransitRing';

describe('localized natal-point order', () => {
  it('places the invariant Italian adjective after the point name', () => {
    expect(natalPointText('it', 'Moon')).toBe('Luna natale');
    expect(natalPointText('it', 'Venus')).toBe('Venere natale');
    expect(natalPointText('it', 'Mars')).toBe('Marte natale');
  });

  it('keeps the existing locale order and French agreement', () => {
    expect(natalPointText('en', 'Moon')).toBe('Natal Moon');
    expect(natalPointText('es', 'Moon')).toBe('natal Luna');
    expect(natalPointText('pt', 'Moon')).toBe('Natal Lua');
    expect(natalPointText('fr', 'Venus')).toBe('Vénus natale');
    expect(natalPointText('fr', 'Mars')).toBe('Mars natal');
  });
});

describe('exact-date state wiring', () => {
  const source = readFileSync(new URL('./TransitRing.tsx', import.meta.url), 'utf8');

  it('owns scan results by chart, window and explicit retry', () => {
    expect(source).toContain('[nowMs, natal.minimal, natal.asc, natal.mc, scanAttempt]');
    expect(source).toContain('scanResult?.input === scanInput');
    expect(source).toContain('return startSlowTransitScan(');
    expect(source).toContain('}, [scanInput]);');
    expect(source).toContain('setScanAttempt((attempt) => attempt + 1)');
    expect(source).toContain('ref={scrubRef}');
    expect(source).toContain('scrubRef.current?.focus();\n              setScanAttempt');
  });

  it('shows no-contact copy only for successful data and announces failures separately', () => {
    expect(source).toContain("const events = scanState.status === 'ready' ? scanState.events : null;");
    expect(source).toContain("{scanState.status === 'loading' &&");
    expect(source).toContain("{scanState.status === 'error' &&");
    expect(source).toContain('<p role="alert">{scanError}</p>');
    expect(source).toContain('events !== null && events.length === 0');
    expect(source).not.toContain('setEvents([])');
  });
});

describe('the timeline while a jump glides', () => {
  const source = readFileSync(new URL('./TransitRing.tsx', import.meta.url), 'utf8');
  const css = readFileSync(new URL('../../styles/calculator.css', import.meta.url), 'utf8');

  it('reads the next rows from the glide\'s target, set once at its start and cleared when it ends or stops', () => {
    expect(source).toContain('const nextUp = nextUpAt(events, listedAt(nowMs, offset, aimOffset));');
    const glide = source.slice(source.indexOf('function glideTo('), source.indexOf('// Placidus houses'));
    expect(glide.indexOf('setAimOffset(target);')).toBeGreaterThan(glide.indexOf('const dur ='));
    expect(glide.indexOf('setAimOffset(target);')).toBeLessThan(glide.indexOf('const step ='));
    // Never inside the frame loop except on the last frame.
    expect(glide.match(/setAimOffset\(/gu)).toHaveLength(2);
    expect(glide).toContain('setOffset(target); setAimOffset(null); onArrive?.();');
    const cancel = source.slice(source.indexOf('const cancelTween'), source.indexOf('useEffect(() => cancelTween'));
    expect(cancel).toContain('setAimOffset(null);');
  });

  it('marks the exact date a jump landed on, still, and lets a drag, Now or another choice clear it', () => {
    expect(source).toContain("aria-current={arrived === contactKey(e) ? 'true' : undefined}");
    expect(source).toContain('glideTo(eventOffset(e), true, () => setArrived(key));');
    expect(source).toContain('onInput={(e) => { cancelTween(); setArrived(null);');
    expect(source).toMatch(/onClick=\{\(\) => \{ setArrived\(null\); if \(eventDate\) eventDate\.onNow\(\); else glideTo\(0\); \}\}/u);
    // A step of a month is another choice.
    expect(source).toContain('if (!onArrive) setArrived(null);');
    const mark = css.slice(css.indexOf(".tring__mark[aria-current='true']"));
    expect(mark.slice(0, mark.indexOf('}'))).toMatch(/z-index: 1;[\s\S]*box-shadow: inset 0 0 0 1\.5px var\(--text\), 0 0 0 2px var\(--void-0\);/u);
    expect(mark.slice(0, mark.indexOf('}'))).not.toMatch(/animation|transition/u);
  });

  it('keeps the status, markers and three next rows in one reserved block, each row on one line with its full name', () => {
    expect(source).toContain('<div class="tring__status">');
    expect(source).toContain('aria-label={label} title={label}');
    const status = css.slice(css.indexOf('.tring__status {'));
    expect(status.slice(0, status.indexOf('}'))).toMatch(/contain: layout;/u);
    expect(status.slice(0, status.indexOf('}'))).toMatch(/min-block-size: calc\(12px \+ 10px \+ var\(--tring-next\)\);/u);
    expect(css).toMatch(/--tring-next: calc\(4 \* var\(--tring-row\) \+ 6px\);/u);
    const link = css.slice(css.indexOf('.tring__next-link {'));
    expect(link.slice(0, link.indexOf('}'))).toMatch(/display: block;[\s\S]*white-space: nowrap;[\s\S]*overflow: hidden;[\s\S]*text-overflow: ellipsis;/u);
  });

  it('puts each house number in the middle of its own wedge after the wheel is drawn', () => {
    expect(source).toContain("import { applyMidpointHouseNumerals } from '../../lib/wheel/wheel-assist';");
    expect(source).toContain('applyMidpointHouseNumerals(svg, { size: 420, anchor: natal.asc ?? 0 }, natal.cusps);');
    expect(source).toContain('<div class="tring__wheelbox" ref={wheelboxRef}>');
  });

  it('gives the level selector room under the returning header', () => {
    expect(css).toContain('.level-switch { scroll-margin-top: calc(var(--nav-h, 52px) + 12px); }');
  });
});
