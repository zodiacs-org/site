import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/*
 * A chart's name is the reader's own words, so it can be one long word. It
 * wraps inside a 320px screen on Your Day's bar over a folded form and in the
 * saved charts' headings, and on Your Day the name keeps apart from "Use
 * different details" (measured in Chrome: 0px between them before, 14px
 * side by side or 4px stacked after).
 */
const yourDayPage = readFileSync(new URL('../pages/your-day/index.astro', import.meta.url), 'utf8');
const yourDay = readFileSync(new URL('../islands/YourDay.tsx', import.meta.url), 'utf8');
const profile = readFileSync(new URL('./profile-page.css', import.meta.url), 'utf8');
const manager = readFileSync(new URL('../islands/ProfileManager.tsx', import.meta.url), 'utf8');

describe('long chart names', () => {
  it('keep Your Day’s “Reading <name>” apart from “Use different details”, and wrap', () => {
    // The bar the island draws: the name in a span, the button beside it, no space between them.
    expect(yourDay).toMatch(/<div class="bc-edit" data-your-day-collapsed-bar>\s*<span>\{visit \? 'Reading this visit’s chart' : personal\?\.name \? `Reading \$\{personal\.name\}` : 'Reading your saved chart'\}<\/span>\s*<button/u);
    expect(yourDayPage).toContain(':global(.yd .bc-edit) { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 14px; }');
    expect(yourDayPage).toContain(':global(.yd .bc-edit > span) { min-width: 0; overflow-wrap: anywhere; }');
  });

  it('wrap in a saved chart’s heading on the profile', () => {
    expect(manager).toContain('<header class="pf-chart__head">');
    expect(profile).toContain('.pf-chart__head { display: flex; flex-wrap: wrap;');
    expect(profile).toContain('.pf-chart__head h2 { min-width: 0; overflow-wrap: anywhere; }');
    // Nothing later in the sheet puts the old behaviour back.
    const rule = '.pf-chart__head h2 { min-width: 0; overflow-wrap: anywhere; }';
    const after = profile.slice(profile.indexOf(rule) + rule.length);
    expect(after).not.toMatch(/\.pf-chart__head h2[^{]*\{[^}]*(?:min-width|overflow-wrap|white-space)/u);
  });
});
