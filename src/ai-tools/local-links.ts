/**
 * Card links open the translated site page when the host app says the person
 * uses Spanish, Portuguese, French or Italian and the site publishes that
 * page in that language (local-pages.json, written from the site's own record
 * by scripts/build-ai-local-pages.ts). The card's words stay English.
 *
 * Only a plain page link moves. A link that carries a card or a share in its
 * fragment stays exactly as the tool returned it, since such a link works
 * only unchanged, and so does a link to any page with no published
 * translation. The query (ref=assistant) is kept as it is.
 */
import pages from './local-pages.json';

const SITE = 'https://zodiacs.org';
const LOCALES = pages.locales as readonly string[];
const EXACT = pages.exact as Record<string, number>;
const FAMILIES = (pages.families as [string, number][]).map(([pattern, value]) => [new RegExp(pattern, 'u'), value] as const);

/** The language a host's locale names, when it is one the cards link in: "es-MX" gives "es". */
export function localLocale(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const base = value.trim().toLowerCase().split(/[-_]/u)[0];
  return LOCALES.includes(base) ? base : null;
}

/** The same link on the translated page, or the link unchanged. */
export function localHref(href: string, locale: string | null): string {
  const index = locale ? LOCALES.indexOf(locale) : -1;
  if (index < 0 || !href.startsWith(`${SITE}/`) || href.includes('#')) return href;
  const rest = href.slice(SITE.length);
  const path = rest.split('?')[0];
  const value = EXACT[path] ?? FAMILIES.find(([pattern]) => pattern.test(path))?.[1] ?? 0;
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
export function linkLocaliser(locale: string) {
  const moved = new WeakMap<LinkLike, { en: string; local: string }>();
  return {
    apply(links: Iterable<LinkLike>) {
      for (const link of links) {
        const href = link.getAttribute('href');
        if (!href) { moved.delete(link); continue; }
        if (moved.get(link)?.local === href) continue;
        const local = localHref(href, locale);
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
export function localiseLinks(locale: string | null): () => void {
  if (!locale || typeof document === 'undefined' || typeof MutationObserver === 'undefined') return () => {};
  const localiser = linkLocaliser(locale);
  const apply = () => localiser.apply(document.querySelectorAll('a[href]'));
  apply();
  const observer = new MutationObserver(apply);
  observer.observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ['href'] });
  return () => {
    observer.disconnect();
    localiser.restore(document.querySelectorAll('a[href]'));
  };
}

/** A panel's link language. It follows the locale the host gives (a window.openai.locale global, an MCP Apps host context's locale, or the document's lang set by the host), and only that: with none given, the links stay English. */
export class LocalLinks {
  private locale: string | null = null;
  private stop: () => void = () => {};
  set(value: unknown) {
    if (typeof value !== 'string') return;
    const next = localLocale(value);
    if (next === this.locale) return;
    this.locale = next;
    this.stop();
    this.stop = localiseLinks(next);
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
  }
}
