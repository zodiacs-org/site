import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { linkLocaliser, localHref, localLocale, localPageTable, type LinkLike } from './local-links';
import { availableLocalesForPath, RELEASED_LOCALES } from '../lib/i18n';
import { LOCAL_PAGE_LOCALES } from '../../scripts/build-ai-local-pages';
import { SIGN_SLUGS } from '../lib/signs';
import { pairSlug } from '../lib/pair-slug';

type Pages = { locales: string[]; exact: Record<string, number>; families: [string, number][] };
/** The list the panels were built with (frozen at 0.7.0), and the site's current list the server sends with each answer. */
const LISTS: Record<string, Pages> = {
  'built-in': JSON.parse(readFileSync(new URL('./local-pages.json', import.meta.url), 'utf8')),
  current: JSON.parse(readFileSync(new URL('../data/ai-local-pages.json', import.meta.url), 'utf8')),
};
const pages = LISTS['built-in'];

/** The languages the site publishes a page in, as the list's bit set (es 1, pt 2, fr 4, it 8). */
const siteBits = (path: string) => LOCAL_PAGE_LOCALES.reduce((sum, locale, index) => sum + ((availableLocalesForPath(path) ?? []).includes(locale) ? 1 << index : 0), 0);
const ANIMALS = ['rat', 'ox', 'tiger', 'rabbit', 'dragon', 'snake', 'horse', 'goat', 'monkey', 'rooster', 'dog', 'pig'];
/** Every page a family pattern can name: the sign guides, horoscopes, rising signs, seasons, the 78 pairs and the animals. */
const FAMILY_PAGES = [
  ...SIGN_SLUGS.flatMap((sign) => [`/${sign}/`, `/horoscopes/${sign}/`, `/rising-sign/${sign}/`, `/seasons/${sign}/`]),
  ...SIGN_SLUGS.flatMap((a, i) => SIGN_SLUGS.slice(i).map((b) => `/compatibility/${pairSlug(a, b)}/`)),
  ...ANIMALS.map((animal) => `/learn/chinese-zodiac/${animal}/`),
];

describe('the cards\' links to translated pages', () => {
  // Both lists may lag the site: the built-in one is frozen, and the current one waits for the generator
  // (scripts/build-ai-local-pages.ts, whose --check the drift gate runs). Neither may run ahead: a card never links to
  // a translated page the site does not publish.
  for (const [name, list] of Object.entries(LISTS)) it(`names only pages the site publishes, in those languages, in released languages only (${name} list)`, () => {
    expect(localPageTable(list), name).not.toBeNull();
    expect(list.locales).toEqual([...LOCAL_PAGE_LOCALES]);
    for (const [path, value] of Object.entries(list.exact)) expect(value & ~siteBits(path), `${path}`).toBe(0);
    for (const [pattern, value] of list.families) {
      const members = FAMILY_PAGES.filter((path) => new RegExp(pattern, 'u').test(path));
      expect(members.length, pattern).toBeGreaterThan(0);
      for (const path of members) expect(value & ~siteBits(path), `${path} (${pattern})`).toBe(0);
    }
    for (const locale of LOCAL_PAGE_LOCALES) expect(RELEASED_LOCALES).toContain(locale);
    expect(list.locales).not.toContain('en');
    expect(list.locales).not.toContain('ru');
    // The legal disclosure, the not-found page and the profile are never card links, so neither list names them.
    for (const path of ['/disclosure/', '/404.html', '/profile/']) {
      expect(list.exact).not.toHaveProperty(path);
      expect(localHref(`https://zodiacs.org${path}`, 'es', localPageTable(list)!)).toBe(`https://zodiacs.org${path}`);
    }
  });

  it('takes a list from a result only when it is one', () => {
    const good = { locales: ['es', 'pt'], exact: { '/today/': 3 }, families: [['^/(?:leo|virgo)/$', 1]] };
    expect(localPageTable(good)).not.toBeNull();
    for (const bad of [
      null, undefined, 'list', 12, [],
      { ...good, locales: [] },
      { ...good, locales: ['ES'] },
      { ...good, locales: ['es', 7] },
      { ...good, exact: [] },
      { ...good, exact: { 'today/': 1 } },
      { ...good, exact: { '/today/?ref=x': 1 } },
      { ...good, exact: { '/today/': 4 } },
      { ...good, exact: { '/today/': -1 } },
      { ...good, exact: { '/today/': 1.5 } },
      { ...good, families: {} },
      { ...good, families: [['^/leo/$']] },
      { ...good, families: [['(', 1]] },
      { ...good, families: [['x'.repeat(2001), 1]] },
    ]) expect(localPageTable(bad), JSON.stringify(bad)?.slice(0, 80)).toBeNull();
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

  it('moves a link only to a page the site publishes in that language', () => {
    const samples = ['/', '/birth-chart/', '/privacy/', '/eclipses/', '/horoscopes/', '/horoscopes/leo/', '/today/', '/leo/', '/rising-sign/virgo/', '/compatibility/aries-cancer/', '/learn/chinese-zodiac/dragon/',
      '/good-days/', '/numerology/', '/astrocartography/', '/vedic-signs/', '/people/frida-kahlo/', '/occasions/', '/horoscopes/leo/tomorrow/'];
    for (const path of samples) for (const locale of LOCAL_PAGE_LOCALES) {
      const published = availableLocalesForPath(path)?.includes(locale) ?? false;
      const moved = localHref(`https://zodiacs.org${path}`, locale);
      expect([`https://zodiacs.org${path}`, ...(published ? [`https://zodiacs.org/${locale}${path}`] : [])], `${path} in ${locale}`).toContain(moved);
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
