/**
 * The only write tests/privacy-leak.spec.ts lets a page make to the site's own
 * host: one funnel count (ZOD-428), and only on a build made with
 * PUBLIC_FUNNEL_COUNTERS_ENABLED=1, with the same flag given to the test
 * process. A request is an allowed count only when it is exactly what
 * src/lib/funnel/counter.ts sends:
 *   - a POST from the page itself, not its service worker,
 *   - to /api/funnel/count on the page's own origin, with no query or fragment,
 *   - with a body that is byte for byte {"event":"<word>"} for one of the five
 *     words, so no extra field, no other word and no other spelling,
 *   - with the versioned JSON Content-Type,
 *   - with no cookie and no Referer, read from the full network headers so
 *     that neither could hide,
 *   - with an Origin, when sent, that is the page's own and a Sec-Fetch-Site,
 *     when sent, of same-origin,
 *   - and with no header but the ones a browser adds by itself.
 * Anything else to the site's own host fails the leak test, and with the switch
 * off every write does, an exact count included.
 */
import { FUNNEL_CONTENT_TYPE, FUNNEL_COUNT_PATH, FUNNEL_EVENTS, type FunnelEvent } from '../src/lib/funnel/events';

/** What the leak test records of one request; its own entries carry more. */
export interface ObservedRequest {
  method: string;
  url: string;
  headers: Record<string, string>;
  /** True once Playwright's full header set, cookies included, was read. */
  fullHeadersRead?: boolean;
  body: string;
  serviceWorker: boolean;
}

/** The five bodies a count may carry, byte for byte, and the word each one names. */
export const FUNNEL_COUNT_BODIES: ReadonlyMap<string, FunnelEvent> = new Map(FUNNEL_EVENTS.map((event) => [JSON.stringify({ event }), event]));

/**
 * The headers a browser adds by itself to a cookie-free fetch, over HTTP/1.1 or
 * HTTP/2, beside the Content-Type the counter sets. Any other header could
 * carry something, so it is refused.
 */
const BROWSER_HEADERS = new Set([
  ':authority', ':method', ':path', ':scheme',
  'accept', 'accept-encoding', 'accept-language', 'cache-control', 'connection', 'content-length', 'content-type',
  'dnt', 'host', 'origin', 'pragma', 'priority', 'sec-gpc', 'user-agent',
]);
const BROWSER_HEADER_PREFIXES = ['sec-ch-', 'sec-fetch-'];
/** Refused on their own, whatever they hold. */
const REFUSED_HEADERS = new Set(['cookie', 'referer']);

/** Every value sent under `name`, whatever the case of its spelling. */
function headerValues(headers: Record<string, string>, name: string): string[] {
  return Object.entries(headers).filter(([key]) => key.toLowerCase() === name).map(([, value]) => value);
}

/** Why `entry` is not an allowed funnel count: an empty list when it is one. Header values are never repeated. */
export function funnelCountProblems(entry: ObservedRequest, origin: string, funnelEnabled: boolean): string[] {
  const problems: string[] = [];
  if (!funnelEnabled) problems.push('funnel counts are off, so no write is allowed');
  if (entry.method !== 'POST') problems.push('not a POST');
  if (entry.url !== `${origin}${FUNNEL_COUNT_PATH}`) problems.push(`not exactly ${FUNNEL_COUNT_PATH} on the page's own origin, with no query or fragment`);
  if (!FUNNEL_COUNT_BODIES.has(entry.body)) problems.push('the body is not exactly {"event":"<word>"} for one of the five words');
  if (entry.serviceWorker) problems.push('sent by the service worker, not the page');
  if (entry.fullHeadersRead !== true) problems.push('the full network headers, cookies included, were not read');
  const { headers } = entry;
  if (headerValues(headers, 'cookie').length) problems.push('a cookie was sent');
  if (headerValues(headers, 'referer').length) problems.push('a referrer was sent');
  const type = headerValues(headers, 'content-type');
  if (type.length !== 1 || type[0] !== FUNNEL_CONTENT_TYPE) problems.push(`the Content-Type is not exactly ${FUNNEL_CONTENT_TYPE}`);
  if (headerValues(headers, 'origin').some((value) => value !== origin)) problems.push("the Origin is not the page's own");
  if (headerValues(headers, 'sec-fetch-site').some((value) => value !== 'same-origin')) problems.push('Sec-Fetch-Site is not same-origin');
  if (headerValues(headers, ':method').some((value) => value !== 'POST')) problems.push('the HTTP/2 method is not POST');
  if (headerValues(headers, ':path').some((value) => value !== FUNNEL_COUNT_PATH)) problems.push(`the HTTP/2 path is not exactly ${FUNNEL_COUNT_PATH}`);
  for (const name of new Set(Object.keys(headers).map((key) => key.toLowerCase()))) {
    if (!BROWSER_HEADERS.has(name) && !REFUSED_HEADERS.has(name) && !BROWSER_HEADER_PREFIXES.some((prefix) => name.startsWith(prefix))) {
      problems.push(`a header the browser does not add by itself: ${name}`);
    }
  }
  return problems;
}

export function isAllowedFunnelCount(entry: ObservedRequest, origin: string, funnelEnabled: boolean): boolean {
  return funnelCountProblems(entry, origin, funnelEnabled).length === 0;
}

/** The word a request's body names when it is one of the five exact bodies. */
export function countedEvent(entry: Pick<ObservedRequest, 'body'>): FunnelEvent | undefined {
  return FUNNEL_COUNT_BODIES.get(entry.body);
}
