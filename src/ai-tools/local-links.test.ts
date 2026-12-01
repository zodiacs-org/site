import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { linkLocaliser, localHref, localLocale, type LinkLike } from './local-links';
import { availableLocalesForPath, RELEASED_LOCALES } from '../lib/i18n';
import { buildLocalPages, LOCAL_PAGE_LOCALES } from '../../scripts/build-ai-local-pages';

const pages = JSON.parse(readFileSync(new URL('./local-pages.json', import.meta.url), 'utf8'));

describe('the cards\' links to translated pages', () => {
  it('holds exactly what the site publishes, in released languages only', () => {
    expect(pages).toEqual(JSON.parse(JSON.stringify(buildLocalPages())));
    for (const locale of LOCAL_PAGE_LOCALES) expect(RELEASED_LOCALES).toContain(locale);
    expect(pages.locales).not.toContain('en');
    expect(pages.locales).not.toContain('ru');
    // The legal disclosure, the not-found page and the profile are never card links, so the panels do not name them.
    for (const path of ['/disclosure/', '/404.html', '/profile/']) {
      expect(pages.exact).not.toHaveProperty(path);
      expect(localHref(`https://zodiacs.org${path}`, 'es')).toBe(`https://zodiacs.org${path}`);
    }
  });

  it('reads the language from a host locale, and only a language the cards link in', () => {
    expect(localLocale('es-MX')).toBe('es');
    expect(localLocale('pt_BR')).toBe('pt');
    expect(localLocale(' FR ')).toBe('fr');
    for (const none of ['en-US', 'ru', 'de-DE', 'ja', '', undefined, null, 12]) expect(localLocale(none)).toBeNull();
  });

  it('moves a plain page link to the translated page and keeps its query', () => {
    expect(localHref('https://zodiacs.org/sky-calendar/?ref=assistant', 'es')).toBe('https://zodiacs.org/es/sky-calendar/?ref=assistant');
    expect(localHref('https://zodiacs.org/', 'it')).toBe('https://zodiacs.org/it/');
    expect(localHref('https://zodiacs.org/compatibility/aries-cancer/?ref=assistant', 'fr')).toBe('https://zodiacs.org/fr/compatibility/aries-cancer/?ref=assistant');
    expect(localHref('https://zodiacs.org/leo/', 'pt')).toBe('https://zodiacs.org/pt/leo/');
  });

  it('agrees with the site for every page it moves', () => {
    const samples = ['/', '/birth-chart/', '/privacy/', '/eclipses/', '/horoscopes/', '/horoscopes/leo/', '/today/', '/leo/', '/rising-sign/virgo/', '/compatibility/aries-cancer/', '/learn/chinese-zodiac/dragon/',
      '/good-days/', '/numerology/', '/astrocartography/', '/vedic-signs/', '/people/frida-kahlo/', '/occasions/', '/horoscopes/leo/tomorrow/'];
    for (const path of samples) for (const locale of LOCAL_PAGE_LOCALES) {
      const published = availableLocalesForPath(path)?.includes(locale) ?? false;
      expect(localHref(`https://zodiacs.org${path}`, locale), `${path} in ${locale}`).toBe(published ? `https://zodiacs.org/${locale}${path}` : `https://zodiacs.org${path}`);
    }
  });

  it('leaves alone a link with a fragment, another site, an untranslated page, English and an already translated link', () => {
    for (const href of [
      'https://zodiacs.org/occasions/?ref=assistant#o=wedding',
      'https://zodiacs.org/birth-chart/#c=abc',
      'https://example.org/birth-chart/',
      'https://zodiacs.org.example.org/birth-chart/',
      'https://zodiacs.org/good-days/?ref=assistant',
      'https://zodiacs.org/share/sky-calendar/?k=new-moon&d=2026-12-09&ref=assistant',
      'https://zodiacs.org/es/birth-chart/',
      'webcal://zodiacs.org/es/sky-calendar.ics',
    ]) expect(localHref(href, 'es')).toBe(href);
    expect(localHref('https://zodiacs.org/birth-chart/', null)).toBe('https://zodiacs.org/birth-chart/');
    expect(localHref('https://zodiacs.org/birth-chart/', 'ru')).toBe('https://zodiacs.org/birth-chart/');
    // Daily horoscopes are published in Spanish and Portuguese only.
    expect(localHref('https://zodiacs.org/horoscopes/leo/', 'fr')).toBe('https://zodiacs.org/horoscopes/leo/');
  });

  // A panel reuses its anchors: the same element holds one link, then another (card-kit/parts.tsx, the two actions).
  const anchor = (href: string): LinkLike & { href: string } => ({
    href,
    getAttribute(name: string) { return name === 'href' ? this.href : null; },
    setAttribute(name: string, value: string) { if (name === 'href') this.href = value; },
  });
  const CARD = 'https://zodiacs.org/occasions/?ref=assistant#o=birthday';

  it('never writes one link\'s English address over another link when an anchor is reused and the language changes', () => {
    const link = anchor('https://zodiacs.org/sky-calendar/?ref=assistant');
    const spanish = linkLocaliser('es');
    spanish.apply([link]);
    expect(link.href).toBe('https://zodiacs.org/es/sky-calendar/?ref=assistant');
    // The panel shows another result and gives the same anchor a card link.
    link.href = CARD;
    spanish.apply([link]);
    expect(link.href).toBe(CARD);
    // The host's language changes: Spanish stops, French starts. The card link is still the card link.
    spanish.restore([link]);
    expect(link.href).toBe(CARD);
    const french = linkLocaliser('fr');
    french.apply([link]);
    expect(link.href).toBe(CARD);
    french.restore([link]);
    expect(link.href).toBe(CARD);
  });

  it('puts a moved link back in English, and follows a link the panel changes', () => {
    const link = anchor('https://zodiacs.org/birth-chart/?ref=assistant');
    const other = anchor('https://zodiacs.org/good-days/?ref=assistant');
    const spanish = linkLocaliser('es');
    spanish.apply([link, other]);
    spanish.apply([link, other]);
    expect([link.href, other.href]).toEqual(['https://zodiacs.org/es/birth-chart/?ref=assistant', 'https://zodiacs.org/good-days/?ref=assistant']);
    // The panel gives the anchor another translated page: it moves too, and goes back to its own English address.
    link.href = 'https://zodiacs.org/privacy/';
    spanish.apply([link]);
    expect(link.href).toBe('https://zodiacs.org/es/privacy/');
    spanish.restore([link, other]);
    expect([link.href, other.href]).toEqual(['https://zodiacs.org/privacy/', 'https://zodiacs.org/good-days/?ref=assistant']);
    // Stopping twice, or after the panel has changed a link, changes nothing.
    link.href = CARD;
    spanish.restore([link]);
    expect(link.href).toBe(CARD);
  });
});
