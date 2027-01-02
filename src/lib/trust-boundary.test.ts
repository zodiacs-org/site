import { describe, expect, it } from 'vitest';
import { footerAcquisitionDisclosureVisible } from './footer-boundary.mjs';
import { isAstrologyToolPath, showsCollectionNavigation, showsHeaderCollectionChip } from './trust-boundary';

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
  const locales = ['', '/es', '/pt', '/fr', '/it', '/ru'];

  it.each(locales)('keeps the ASTROFOLIO chip on the disclosure page in %s', (prefix) => {
    expect(showsHeaderCollectionChip(`${prefix}/disclosure/`)).toBe(true);
    expect(showsHeaderCollectionChip(`${prefix}/disclosure`)).toBe(true);
    // The footer there carries the wing's acquisition disclosure.
    expect(footerAcquisitionDisclosureVisible(`${prefix}/disclosure/`.replace(/^\/[a-z]{2}(?=\/)/u, ''))).toBe(true);
    // Neighbouring consumer and legal pages keep the lockup alone.
    for (const route of ['privacy', 'terms', 'about', 'today', 'birth-chart', 'disclosures-of-the-sky']) {
      expect(showsHeaderCollectionChip(`${prefix}/${route}/`)).toBe(false);
    }
  });

  it('shows the chip wherever the footer carries the wing disclosure', () => {
    for (const path of ['/astrofolio/', '/astrofolio/how-to-buy/', '/terminal/', '/terminal/markets/', '/registry/', '/registry/collection/', '/sdk/', '/thesis/', '/archive/', '/disclosure/']) {
      expect(footerAcquisitionDisclosureVisible(path), path).toBe(true);
      expect(showsHeaderCollectionChip(path), path).toBe(true);
    }
    for (const path of ['/', '/race/', '/birth-chart/', '/compatibility/', '/horoscopes/', '/aries/', '/today/', '/about/', '/astrofolio-news/', '/registryish/', '/disclosures/']) {
      expect(showsHeaderCollectionChip(path), path).toBe(false);
    }
  });

  it('says in its note where Astrofolio stays on a consumer page', async () => {
    const { readFile } = await import('node:fs/promises');
    const source = await readFile(new URL('./trust-boundary.ts', import.meta.url), 'utf8');
    expect(source).toContain('Astrofolio stays in the menu there, and in the footer on the pages\n * that are not tools (showsCollectionNavigation).');
    // The phone menu always lists it; the footer only off the tools, Profile included.
    expect(showsCollectionNavigation('/today/')).toBe(false);
    expect(showsCollectionNavigation('/profile/')).toBe(true);
    expect(showsCollectionNavigation('/aries/')).toBe(true);
  });
});
