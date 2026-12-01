import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { localHref, localLocale } from './local-links';
import { availableLocalesForPath, RELEASED_LOCALES } from '../lib/i18n';
import { buildLocalPages, LOCAL_PAGE_LOCALES } from '../../scripts/build-ai-local-pages';

const pages = JSON.parse(readFileSync(new URL('./local-pages.json', import.meta.url), 'utf8'));

describe('the cards\' links to translated pages', () => {
  it('holds exactly what the site publishes, in released languages only', () => {
    expect(pages).toEqual(JSON.parse(JSON.stringify(buildLocalPages())));
    for (const locale of LOCAL_PAGE_LOCALES) expect(RELEASED_LOCALES).toContain(locale);
    expect(pages.locales).not.toContain('en');
    expect(pages.locales).not.toContain('ru');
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
});
