import { describe, expect, it } from 'vitest';
import { footerAcquisitionDisclosureVisible } from './footer-boundary.mjs';
import { isAstrologyToolPath, showsCollectionNavigation } from './trust-boundary';

describe('collection navigation', () => {
  it.each(['', '/es', '/pt', '/fr', '/it', '/ru'])('restores the profile hub link without widening the tool boundary in %s', prefix => {
    expect(showsCollectionNavigation(`${prefix}/profile/`)).toBe(true);
    expect(showsCollectionNavigation(`${prefix}/profile`)).toBe(true);
    // Non-navigation consumers still treat Profile as a private surface.
    expect(isAstrologyToolPath(`${prefix}/profile/`)).toBe(true);
    for (const route of ['tools', 'birth-chart', 'today', 'compatibility', 'sky-calendar', 'transits']) {
      expect(showsCollectionNavigation(`${prefix}/${route}/`)).toBe(false);
    }
    expect(showsCollectionNavigation(`${prefix}/aries/`)).toBe(true);
  });
});

describe('the wing in the phone bar', () => {
  const nav = async () => (await import('node:fs/promises')).readFile(new URL('../components/SiteNav.astro', import.meta.url), 'utf8');

  it('keeps ZODIACS | ASTROFOLIO in the phone bar on every route, consumer pages included', async () => {
    const source = await nav();
    expect(source).toContain('const showCollection = true;');
    expect(source).not.toMatch(/nav--consumer|showsHeaderCollectionChip|consumerBar/u);
    // Every phone grid keeps the chip's track beside the lockup.
    expect(source).toContain("grid-template-areas: 'menu . mark chip . search profile';");
    expect(source).toContain("grid-template-areas: 'menu . mark chip . search';");
    expect(source).toContain("grid-template-areas: 'menu . mark chip . .';");
    expect(source).not.toMatch(/\.nav__chip\)\s*\{\s*display:\s*none/u);
  });

  it.each(['', '/es', '/pt', '/fr', '/it', '/ru'])('keeps the wing disclosure in the footer of the disclosure page in %s', (prefix) => {
    expect(footerAcquisitionDisclosureVisible(`${prefix}/disclosure/`.replace(/^\/[a-z]{2}(?=\/)/u, ''))).toBe(true);
  });

  it('lists Astrofolio in the footer only off the tools, Profile included', () => {
    expect(showsCollectionNavigation('/today/')).toBe(false);
    expect(showsCollectionNavigation('/profile/')).toBe(true);
    expect(showsCollectionNavigation('/aries/')).toBe(true);
  });
});
