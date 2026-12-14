/**
 * A BreadcrumbList item that names a page this site builds is that page's
 * canonical URL (ZOD-497). The trail SEO.astro writes on translated pages used
 * to point its first step at https://zodiacs.org/es while the page there
 * declares https://zodiacs.org/es/, which a search engine reads as another URL.
 *
 * scripts/validate-schema.mjs runs this over a finished build with the
 * canonical every built page declares, noindex pages' included. Each item is
 * checked against the page it resolves to: its own path, or, for a path
 * without the trailing slash, the page at that path with the slash (Astro
 * builds /es/ as dist/es/index.html and the site serves it at /es too).
 * Items on other hosts, and paths the build has no page for (an API, a
 * server route), are left to validate-schema's other checks.
 */

/**
 * @param {Iterable<{ label: string, position: number, target: unknown }>} items
 *   one entry per BreadcrumbList item: the page it was read from, its position and its item URL
 * @param {ReadonlyMap<string, string>} canonicalOf built path ("/es/", "/404.html") to the canonical URL its page declares
 * @param {string} [origin]
 * @returns {string[]}
 */
export function breadcrumbCanonicalErrors(items, canonicalOf, origin = 'https://zodiacs.org') {
  const errors = [];
  for (const { label, position, target } of items) {
    let url;
    try {
      url = new URL(String(target));
    } catch {
      continue; // validate-schema reports an item that is not a URL.
    }
    if (url.origin !== origin) continue;
    const slashed = `${url.pathname}/`;
    const page = canonicalOf.has(url.pathname)
      ? url.pathname
      : (!url.pathname.endsWith('/') && canonicalOf.has(slashed) ? slashed : null);
    if (!page) continue;
    const canonical = canonicalOf.get(page);
    // A fragment points into the page; the page itself is what must match.
    if (`${url.origin}${url.pathname}${url.search}` !== canonical) {
      errors.push(`${label}: breadcrumb ${position} item ${target} names ${page}, whose canonical URL is ${canonical}`);
    }
  }
  return errors;
}
