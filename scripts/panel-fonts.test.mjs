import { readFileSync, existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FONT_ORIGIN, PANEL_FONTS, panelFontFaces, panelFontFallback } from './lib/panel-fonts.mjs';
import { FEATURES_HTML } from '../integrations/generated/features.mjs';
import { HOROSCOPES_HTML } from '../integrations/generated/horoscopes.mjs';
import { OCCASIONS_HTML } from '../integrations/generated/occasions.mjs';
import { READINGS_HTML } from '../integrations/generated/readings.mjs';
import { READINGS_SKY_EVENTS_HTML } from '../integrations/generated/readings-sky-events.mjs';
import { STUDIO_HTML } from '../integrations/generated/chart-studio.mjs';
import { WIDGET_HTML } from '../integrations/generated/sky-calendar.mjs';

/**
 * The panels' fonts (0.7.4): every face loads from its file on zodiacs.org, the site's own self-hosted copy, and the
 * same bytes stay inline as the fallback, added from script only for a face that fails. No face names a data: URL, which
 * a sandbox whose font-src allows only zodiacs.org reports as a violation.
 */
const root = new URL('../', import.meta.url);
const PANELS = { features: FEATURES_HTML, horoscopes: HOROSCOPES_HTML, occasions: OCCASIONS_HTML, readings: READINGS_HTML, 'readings with nodes': READINGS_SKY_EVENTS_HTML, 'chart studio': STUDIO_HTML };
const base64 = (file) => readFileSync(new URL(`public/fonts/${file}`, root)).toString('base64');

describe('the panels\' fonts', () => {
  it("name each face's file on zodiacs.org alone, a file the site serves", () => {
    for (const [name, html] of Object.entries(PANELS)) {
      const faces = html.match(/@font-face\{[^}]*\}/gu) ?? [];
      expect(faces.length, name).toBe(name === 'chart studio' ? 3 : 5);
      for (const face of faces) {
        const sources = [...face.matchAll(/url\(([^)]+)\)/gu)].map((match) => match[1]);
        expect(sources, `${name}: ${face.slice(0, 80)}`).toHaveLength(1);
        expect(sources[0].startsWith(FONT_ORIGIN), `${name}: ${sources[0]}`).toBe(true);
        expect(existsSync(new URL(`public/fonts/${sources[0].slice(FONT_ORIGIN.length)}`, root)), sources[0]).toBe(true);
        expect(face).toMatch(/font-display:swap;/u);
      }
      expect(html, name).not.toContain('url(data:font');
    }
  });

  it('keep each face\'s own bytes inline, in a script of its own ahead of the panel\'s, for a face that fails to load', () => {
    for (const [name, html] of Object.entries(PANELS)) {
      const faces = name === 'chart studio' ? PANEL_FONTS.filter(([family, file]) => ['instrument-sans-latin-wght-normal.woff2', 'eb-garamond-latin-400-normal.woff2', 'jetbrains-mono-latin-wght-normal.woff2'].includes(file) && family) : PANEL_FONTS;
      for (const [, file] of faces) expect(html, `${name} ${file}`).toContain(base64(file));
      const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/gu)].map((match) => match[1]);
      expect(scripts, name).toHaveLength(2);
      expect(scripts[0], name).toMatch(/^\(\(\)=>\{const faces=/u);
      expect(scripts[0], name).toContain('addEventListener("loadingerror"');
      // The panel's own bundle keeps its "use strict" directive.
      expect(scripts[1].startsWith('"use strict";'), name).toBe(true);
    }
  });

  it('build the rules and the fallback from the files in public/fonts/', async () => {
    const css = await panelFontFaces(root);
    expect(css.match(/@font-face/gu)).toHaveLength(5);
    expect(css).toContain(`@font-face{font-family:'EB Garamond';src:url(${FONT_ORIGIN}eb-garamond-latin-400-italic.woff2) format('woff2');font-weight:400;font-style:italic;font-display:swap;}`);
    const script = await panelFontFallback(root);
    const faces = JSON.parse(script.match(/const faces=(\[.*?\]\]);/u)[1]);
    expect(faces.map(([family, weight, style]) => [family, weight, style])).toEqual(PANEL_FONTS.map(([family, , weight, style]) => [family, weight, style]));
    for (const [index, [, file]] of PANEL_FONTS.entries()) expect(faces[index][3]).toBe(base64(file));
    await expect(panelFontFaces(root, [['Missing', 'no-such-face.woff2', '400', 'normal']])).rejects.toThrow();
  });

  it('leave the sky calendar on system fonts, with no face of its own', () => {
    expect(WIDGET_HTML).not.toContain('@font-face');
    expect(WIDGET_HTML).not.toContain('zodiacs.org/fonts/');
  });
});
