import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const page = readFileSync(new URL('../pages/compatibility/index.astro', import.meta.url), 'utf8');

describe('the compatibility page for someone who only knows the two signs', () => {
  it('offers the sign pairings in the intro, ahead of the two ways to compare charts', () => {
    const link = '<p class="compat-hero__signs">Only know your signs? <a href="#sun-signs">Explore your two signs together <span aria-hidden="true">→</span></a></p>';
    expect(page).toContain(link);
    const hero = page.slice(page.indexOf('<div class="compat-hero">'), page.indexOf('<div class="compat-choices">'));
    expect(hero).toContain(link);
    expect(link).not.toMatch(/[\u2013\u2014]/u);
  });

  it('lands on the existing Sun-sign pairings, clear of the navigation, with no script', () => {
    const section = page.slice(page.indexOf('id="sun-signs"'));
    expect(page.match(/id="sun-signs"/gu)).toHaveLength(1);
    expect(page).toContain('<section class="section container compat-suns" id="sun-signs">');
    expect(section.indexOf('<h2>Start with sun signs</h2>')).toBeGreaterThan(0);
    expect(section.indexOf('Browse all 78 sun-sign pairings')).toBeGreaterThan(section.indexOf('<h2>Start with sun signs</h2>'));
    expect(page).toContain('.compat-suns { scroll-margin-top: 96px; }');
    const intro = page.slice(page.indexOf('<div class="compat-hero">'), page.indexOf('<div class="compat-choices">'));
    expect(intro).not.toMatch(/<script|client:/u);
  });
});
