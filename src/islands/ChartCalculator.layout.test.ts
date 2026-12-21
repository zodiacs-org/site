import { readFileSync } from 'node:fs';
import { parse, type DefaultTreeAdapterTypes as H } from 'parse5';
import postcss from 'postcss';
import { h } from 'preact';
import { render } from 'preact-render-to-string';
import { describe, expect, it } from 'vitest';
import ChartCalculator from './ChartCalculator';

const switchCss = postcss.parse(readFileSync(new URL('../styles/birth-time-switch.css', import.meta.url), 'utf8'));

type El = H.Element & { parent?: El };
const attr = (el: H.Element, name: string) => el.attrs.find(a => a.name === name)?.value;
const classes = (el: H.Element) => new Set((attr(el, 'class') ?? '').split(/\s+/).filter(Boolean));

function walk(node: H.Node, parent?: El): El[] {
  const out: El[] = [];
  if ('tagName' in node) {
    const el = Object.assign(node, { parent }) as El;
    out.push(el);
    for (const child of el.childNodes) out.push(...walk(child, el));
  } else if ('childNodes' in node) {
    for (const child of node.childNodes) out.push(...walk(child, parent));
  }
  return out;
}

function matchesSimple(el: El, part: string, checked: boolean): boolean {
  const wantsChecked = part.includes(':checked');
  if (wantsChecked && !checked) return false;
  const base = part.replace(/:checked/g, '');
  const tokens = base.match(/^[a-z0-9-]+|\.[a-z0-9_-]+|\[[^\]]+\]/gi) ?? [];
  if (tokens.join('') !== base) return false;
  const cls = classes(el);
  return tokens.every(tok => {
    if (tok.startsWith('.')) return cls.has(tok.slice(1));
    if (tok.startsWith('[')) {
      const m = tok.match(/^\[([^=\]]+)(?:=["']?([^"'\]]+)["']?)?\]$/);
      if (!m) return false;
      const val = attr(el, m[1]);
      return m[2] === undefined ? val !== undefined : val === m[2];
    }
    return el.tagName === tok;
  });
}

function matchesSelector(el: El, selector: string, checked: boolean): boolean {
  const parts = selector.trim().split(/\s+/);
  if (parts.length === 0 || !matchesSimple(el, parts[parts.length - 1], checked)) return false;
  let cursor = el.parent;
  for (let i = parts.length - 2; i >= 0; i -= 1) {
    while (cursor && !matchesSimple(cursor, parts[i], false)) cursor = cursor.parent;
    if (!cursor) return false;
    cursor = cursor.parent;
  }
  return true;
}

// Match the stylesheet's selectors against the rendered input.
function switchStyle(input: El, suffix: string, checked = false, reducedMotion = false) {
  const style: Record<string, string> = {};
  switchCss.walkRules((rule) => {
    const parent = rule.parent;
    if (parent?.type === 'atrule' && !(reducedMotion && parent.params === '(prefers-reduced-motion: reduce)')) return;
    if (rule.selectors.some(selector => selector.endsWith(suffix) && matchesSelector(input, selector.slice(0, -suffix.length), checked))) {
      rule.walkDecls(decl => { style[decl.prop] = decl.value; });
    }
  });
  return style;
}

describe('birth chart time switch', () => {
  it.each(['../pages/birth-chart/index.astro', '../components/localized/LocalizedBirthChart.astro'])(
    'opts every chart in %s into time-first order', (path) => {
      const source = readFileSync(new URL(path, import.meta.url), 'utf8');
      const calculators = source.match(/<ChartCalculator\b[^>]*>/g) ?? [];
      expect(calculators.length).toBeGreaterThan(0);
      for (const calculator of calculators) expect(calculator).toMatch(/\stoggleBelowTime(?=\s|\/?>)/);
    },
  );

  // The form is drawn by the server. Started when idle, its 80 KB script sometimes came before the first paint and
  // sometimes after, and the speed check of /birth-chart/ swung with it, between 2.5 and 3.5 s for the largest paint.
  it('starts the form of /birth-chart/ after the first paint', () => {
    const source = readFileSync(new URL('../pages/birth-chart/index.astro', import.meta.url), 'utf8');
    expect(source.match(/<ChartCalculator\b[^>]*\sclient:(\w+)/)?.[1]).toBe('painted');
  });

  it.each([true, false])('matches the knob and focus rules with toggleBelowTime=%s', (toggleBelowTime) => {
    const all = walk(parse(render(h('main', { class: 'bc-main' },
      h(ChartCalculator, { mode: 'full', locale: 'fr', toggleBelowTime })))));
    const input = all.find(el => el.tagName === 'input' && attr(el, 'type') === 'checkbox' && el.parent?.tagName === 'label')!;
    expect(input).toBeDefined();
    const timeControls = all.filter(el =>
      el.tagName === 'input' && (attr(el, 'type') === 'time' || (attr(el, 'type') === 'checkbox' && el.parent?.tagName === 'label')),
    );
    expect(timeControls.map(control => attr(control, 'type'))).toEqual(
      toggleBelowTime ? ['time', 'checkbox'] : ['checkbox', 'time'],
    );

    expect(switchStyle(input, '::before', false)).toMatchObject({ content: "''", background: expect.any(String) });
    expect(switchStyle(input, ':focus-visible', false).outline).toContain('solid');
    expect(switchStyle(input, '::after', false).opacity).toBe('0');
    expect(switchStyle(input, '::after', true)).toMatchObject({ opacity: '1', transform: expect.stringContaining('translateX') });
    for (const knob of ['::before', '::after']) {
      expect(switchStyle(input, knob, false, true).transition).toMatch(/^opacity [^,]+$/);
    }
  });
});
