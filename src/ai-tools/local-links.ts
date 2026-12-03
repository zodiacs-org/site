/**
 * Card links open the translated site page when the host app says the person
 * uses Spanish, Portuguese, French or Italian and the site publishes that
 * page in that language. The card's words stay English.
 *
 * Which pages the site publishes in which languages comes with each answer:
 * the hosted server reads the site's current list (src/data/ai-local-pages.json,
 * written from the site's own record by scripts/build-ai-local-pages.ts) when a
 * tool is called and sends it in the result's _meta as zodiacs/localPages, so a
 * page translated later reaches the cards with no change to the panels. A panel
 * that is given no list, as from a server that sends none, uses the list it was
 * built with (local-pages.json, frozen at 0.7.0).
 *
 * Only a plain page link moves. A link that carries a card or a share in its
 * fragment stays exactly as the tool returned it, since such a link works
 * only unchanged, and so does a link to any page with no published
 * translation. The query (ref=assistant) is kept as it is.
 */
import builtIn from './local-pages.json';

const SITE = 'https://zodiacs.org';
/** The result _meta key that carries the site's current list. */
export const LOCAL_PAGES_META = 'zodiacs/localPages';

/** Which pages the site publishes in which languages: bit n of a value is the nth language of `locales`. */
export interface LocalPages { locales: readonly string[]; exact: Record<string, number>; families: readonly (readonly [string, number])[] }
/** A list ready to look paths up in. */
export interface LocalPageTable { locales: readonly string[]; exact: Record<string, number>; families: readonly (readonly [RegExp, number])[]; key: string }

const LOCALE = /^[a-z]{2}$/u;
const PATH = /^\/[^\s?#]*$/u;

/** The list as a table, or null when it is not one: a list from the server is checked before a panel uses it. */
export function localPageTable(value: unknown): LocalPageTable | null {
  if (!value || typeof value !== 'object') return null;
  const { locales, exact, families } = value as Partial<LocalPages>;
  if (!Array.isArray(locales) || locales.length === 0 || locales.length > 16 || !locales.every((locale) => typeof locale === 'string' && LOCALE.test(locale))) return null;
  if (!exact || typeof exact !== 'object' || Array.isArray(exact)) return null;
  const limit = 2 ** locales.length;
  const bitsOk = (bits: unknown) => Number.isInteger(bits) && (bits as number) >= 0 && (bits as number) < limit;
  const table: Record<string, number> = Object.create(null);
  for (const [path, bits] of Object.entries(exact)) {
    if (!PATH.test(path) || !bitsOk(bits)) return null;
    table[path] = bits as number;
  }
  if (!Array.isArray(families)) return null;
  const compiled: (readonly [RegExp, number])[] = [];
  for (const family of families) {
    if (!Array.isArray(family) || family.length !== 2 || typeof family[0] !== 'string' || family[0].length > 2000 || !bitsOk(family[1])) return null;
    try { compiled.push([new RegExp(family[0], 'u'), family[1]] as const); } catch { return null; }
  }
  return { locales: [...locales], exact: table, families: compiled, key: JSON.stringify([locales, exact, families]) };
}

/** The list this panel was built with, used until a result brings the site's current one. */
export const BUILT_IN_PAGES: LocalPageTable = localPageTable(builtIn)!;

/** The language a host's locale names, when it is one the cards link in: "es-MX" gives "es". */
export function localLocale(value: unknown, pages: LocalPageTable = BUILT_IN_PAGES): string | null {
  if (typeof value !== 'string') return null;
  const base = value.trim().toLowerCase().split(/[-_]/u)[0];
  return pages.locales.includes(base) ? base : null;
}

/** The same link on the translated page, or the link unchanged. */
export function localHref(href: string, locale: string | null, pages: LocalPageTable = BUILT_IN_PAGES): string {
  const index = locale ? pages.locales.indexOf(locale) : -1;
  if (index < 0 || !href.startsWith(`${SITE}/`) || href.includes('#')) return href;
  const rest = href.slice(SITE.length);
  const path = rest.split('?')[0];
  const value = pages.exact[path] ?? pages.families.find(([pattern]) => pattern.test(path))?.[1] ?? 0;
  return value & (1 << index) ? `${SITE}/${locale}${rest}` : href;
}

/** What the localiser needs of a link: an anchor element, or a stand-in for one in a test. */
export interface LinkLike { getAttribute(name: string): string | null; setAttribute(name: string, value: string): void }

/**
 * Moves links to their translated pages and puts them back. What a moved link said in English is remembered beside
 * the element, never on it, and is trusted only while the element still shows the translated address it was given:
 * a panel reuses its anchors for other links, and a link the panel has since changed is read afresh, so one link's
 * English address can never be written over another link.
 */
export function linkLocaliser(locale: string, pages: LocalPageTable = BUILT_IN_PAGES) {
  const moved = new WeakMap<LinkLike, { en: string; local: string }>();
  return {
    apply(links: Iterable<LinkLike>) {
      for (const link of links) {
        const href = link.getAttribute('href');
        if (!href) { moved.delete(link); continue; }
        if (moved.get(link)?.local === href) continue;
        const local = localHref(href, locale, pages);
        if (local === href) { moved.delete(link); continue; }
        moved.set(link, { en: href, local });
        link.setAttribute('href', local);
      }
    },
    restore(links: Iterable<LinkLike>) {
      for (const link of links) {
        const known = moved.get(link);
        if (known && link.getAttribute('href') === known.local) link.setAttribute('href', known.en);
        moved.delete(link);
      }
    },
  };
}

/** Keeps every Zodiacs link in the panel on the translated page, through re-renders. Returns the way to stop, which puts the links back. */
export function localiseLinks(locale: string | null, pages: LocalPageTable = BUILT_IN_PAGES): () => void {
  if (!locale || typeof document === 'undefined' || typeof MutationObserver === 'undefined') return () => {};
  const localiser = linkLocaliser(locale, pages);
  const apply = () => localiser.apply(document.querySelectorAll('a[href]'));
  apply();
  const observer = new MutationObserver(apply);
  observer.observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ['href'] });
  return () => {
    observer.disconnect();
    localiser.restore(document.querySelectorAll('a[href]'));
  };
}

/**
 * A panel's link language. It follows the locale the host gives (a window.openai.locale global, an MCP Apps host
 * context's locale, or the document's lang set by the host), and only that: with none given, the links stay English.
 * The pages it moves links to follow the list the latest result brought (setPages), or the built-in list.
 */
export class LocalLinks {
  private requested: string | null = null;
  private locale: string | null = null;
  private pages: LocalPageTable = BUILT_IN_PAGES;
  private stop: () => void = () => {};
  set(value: unknown) {
    if (typeof value !== 'string') return;
    this.requested = value;
    this.refresh();
  }
  /** Takes the list a result's _meta carries (zodiacs/localPages). Anything that is not a list is ignored. */
  setPages(value: unknown) {
    const pages = localPageTable(value);
    if (!pages || pages.key === this.pages.key) return;
    this.pages = pages;
    this.refresh(true);
  }
  private refresh(pagesChanged = false) {
    const next = this.requested === null ? null : localLocale(this.requested, this.pages);
    if (next === this.locale && !pagesChanged) return;
    this.locale = next;
    this.stop();
    this.stop = localiseLinks(next, this.pages);
  }
  /**
   * Some hosts give the language by setting the document's lang instead (the panel's own markup says "en").
   * A lang other than the panel's own, now or later, is read as the host's locale. Returns the way to stop.
   */
  followDocumentLang(): () => void {
    if (typeof document === 'undefined' || typeof MutationObserver === 'undefined') return () => {};
    const root = document.documentElement;
    const own = 'en';
    if (root.lang && root.lang.toLowerCase() !== own) this.set(root.lang);
    const observer = new MutationObserver(() => this.set(root.lang || own));
    observer.observe(root, { attributes: true, attributeFilter: ['lang'] });
    return () => observer.disconnect();
  }
  dispose() {
    this.stop();
    this.stop = () => {};
    this.locale = null;
    this.requested = null;
    this.pages = BUILT_IN_PAGES;
  }
}
