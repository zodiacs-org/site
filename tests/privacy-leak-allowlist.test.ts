import { describe, expect, it } from 'vitest';
import { funnelRequest } from '../src/lib/funnel/counter';
import { FUNNEL_CONTENT_TYPE, FUNNEL_COUNT_PATH, FUNNEL_EVENTS, type FunnelEvent } from '../src/lib/funnel/events';
import { FUNNEL_COUNT_BODIES, countedEvent, funnelCountProblems, isAllowedFunnelCount, type ObservedRequest } from './privacy-leak-allowlist';

const ORIGIN = 'https://zodiacs.org';
/** What Chrome sends with the counter's fetch over HTTP/1.1, as Playwright's full header read reports it. */
const CHROME_HEADERS: Record<string, string> = {
  accept: '*/*',
  'accept-encoding': 'gzip, deflate, br, zstd',
  'accept-language': 'en-US',
  'cache-control': 'no-cache',
  connection: 'keep-alive',
  'content-length': '25',
  'content-type': FUNNEL_CONTENT_TYPE,
  host: 'zodiacs.org',
  origin: ORIGIN,
  pragma: 'no-cache',
  priority: 'u=1, i',
  'sec-ch-ua': '"Chromium";v="143", "Not A(Brand";v="24"',
  'sec-ch-ua-mobile': '?0',
  'sec-ch-ua-platform': '"macOS"',
  'sec-fetch-dest': 'empty',
  'sec-fetch-mode': 'cors',
  'sec-fetch-site': 'same-origin',
  'user-agent': 'Mozilla/5.0 (Macintosh) Chrome/143.0.0.0 Safari/537.36',
};

function count(event: FunnelEvent, change: Partial<ObservedRequest> = {}): ObservedRequest {
  return { method: 'POST', url: ORIGIN + FUNNEL_COUNT_PATH, headers: { ...CHROME_HEADERS }, fullHeadersRead: true, body: JSON.stringify({ event }), serviceWorker: false, ...change };
}
const withHeaders = (headers: Record<string, string>) => count('chart_started', { headers: { ...CHROME_HEADERS, ...headers } });
const without = (name: string) => count('chart_started', { headers: Object.fromEntries(Object.entries(CHROME_HEADERS).filter(([key]) => key !== name)) });

describe('the exact funnel count allowance in the privacy leak test', () => {
  it('accepts each of the five exact counts, and only while the switch is on', () => {
    expect([...FUNNEL_COUNT_BODIES.values()]).toEqual([...FUNNEL_EVENTS]);
    for (const event of FUNNEL_EVENTS) {
      // The allowance is what the counter really sends, byte for byte.
      const sent = funnelRequest(event);
      expect(count(event).body).toBe(sent.body);
      expect(new Headers(sent.headers).get('content-type')).toBe(FUNNEL_CONTENT_TYPE);
      expect(funnelCountProblems(count(event), ORIGIN, true), event).toEqual([]);
      expect(isAllowedFunnelCount(count(event), ORIGIN, true)).toBe(true);
      expect(countedEvent(count(event))).toBe(event);
      // With the switch off even an exact count is a leak.
      expect(isAllowedFunnelCount(count(event), ORIGIN, false), `${event} with the switch off`).toBe(false);
      expect(funnelCountProblems(count(event), ORIGIN, false)).toEqual(['funnel counts are off, so no write is allowed']);
    }
  });

  it('accepts the same count over HTTP/2, a local preview, or with no Origin and Sec-Fetch headers', () => {
    const http2 = Object.fromEntries(Object.entries(CHROME_HEADERS).filter(([key]) => key !== 'host' && key !== 'connection'));
    expect(funnelCountProblems(count('return_today_d2_d7', {
      headers: { ':authority': 'zodiacs.org', ':method': 'POST', ':path': FUNNEL_COUNT_PATH, ':scheme': 'https', ...http2 },
    }), ORIGIN, true)).toEqual([]);
    const local = 'http://127.0.0.1:4488';
    expect(isAllowedFunnelCount(count('chart_completed', { url: local + FUNNEL_COUNT_PATH, headers: { ...CHROME_HEADERS, host: '127.0.0.1:4488', origin: local } }), local, true)).toBe(true);
    const bare = Object.fromEntries(Object.entries(CHROME_HEADERS).filter(([key]) => key !== 'origin' && !key.startsWith('sec-')));
    expect(isAllowedFunnelCount(count('chart_saved_local', { headers: bare }), ORIGIN, true)).toBe(true);
  });

  it('refuses an extra field, an unknown word or any other spelling of the body', () => {
    const bodies = [
      '{"event":"chart_started","extra":0}',
      '{"event":"chart_started","birthDate":"1990-06-15"}',
      '{"extra":0,"event":"chart_started"}',
      '{"event":"chart_started","event":"chart_started"}',
      '{"event":"chart_viewed"}',
      '{"event":"Chart_Started"}',
      '{"event":" chart_started"}',
      '{ "event": "chart_started" }',
      '{"event":"chart\\u005fstarted"}',
      '{"event":["chart_started"]}',
      '{"event":null}',
      '{}',
      '["chart_started"]',
      '"chart_started"',
      'chart_started',
      'event=chart_started',
      '',
    ];
    for (const body of bodies) {
      expect(funnelCountProblems(count('chart_started', { body }), ORIGIN, true), body).toEqual(['the body is not exactly {"event":"<word>"} for one of the five words']);
      expect(countedEvent({ body }), body).toBeUndefined();
    }
  });

  it('refuses a query, a fragment, or another path, origin, scheme or port', () => {
    const urls = [
      `${ORIGIN}${FUNNEL_COUNT_PATH}?`,
      `${ORIGIN}${FUNNEL_COUNT_PATH}?v=1`,
      `${ORIGIN}${FUNNEL_COUNT_PATH}?__zodiacs_funnel=count`,
      `${ORIGIN}${FUNNEL_COUNT_PATH}#chart`,
      `${ORIGIN}${FUNNEL_COUNT_PATH}/`,
      `${ORIGIN}/api/funnel/counts`,
      `${ORIGIN}/api/compatibility?__zodiacs_funnel=count`,
      `http://zodiacs.org${FUNNEL_COUNT_PATH}`,
      `https://www.zodiacs.org${FUNNEL_COUNT_PATH}`,
      `https://zodiacs.org:8443${FUNNEL_COUNT_PATH}`,
      `https://evil.example${FUNNEL_COUNT_PATH}`,
    ];
    for (const url of urls) {
      expect(funnelCountProblems(count('chart_started', { url }), ORIGIN, true), url)
        .toEqual([`not exactly ${FUNNEL_COUNT_PATH} on the page's own origin, with no query or fragment`]);
    }
  });

  it('refuses another method, a cookie, a referrer, unread headers or the service worker', () => {
    const cases: [ObservedRequest, string][] = [
      [count('chart_started', { method: 'GET' }), 'not a POST'],
      [count('chart_started', { method: 'PUT' }), 'not a POST'],
      [count('chart_started', { method: 'post' }), 'not a POST'],
      [withHeaders({ cookie: 'zg_session=4f1c' }), 'a cookie was sent'],
      [withHeaders({ Cookie: '' }), 'a cookie was sent'],
      [withHeaders({ referer: `${ORIGIN}/birth-chart/` }), 'a referrer was sent'],
      [withHeaders({ Referer: ORIGIN }), 'a referrer was sent'],
      [count('chart_started', { fullHeadersRead: false }), 'the full network headers, cookies included, were not read'],
      [count('chart_started', { fullHeadersRead: undefined }), 'the full network headers, cookies included, were not read'],
      [count('chart_started', { serviceWorker: true }), 'sent by the service worker, not the page'],
    ];
    for (const [entry, problem] of cases) expect(funnelCountProblems(entry, ORIGIN, true), problem).toEqual([problem]);
  });

  it("refuses another type, another site's Origin or Sec-Fetch-Site, and any header the browser does not add", () => {
    const typed = `the Content-Type is not exactly ${FUNNEL_CONTENT_TYPE}`;
    const cases: [ObservedRequest, string][] = [
      [withHeaders({ 'content-type': 'application/json' }), typed],
      [withHeaders({ 'content-type': 'text/plain;charset=UTF-8' }), typed],
      [withHeaders({ 'content-type': `${FUNNEL_CONTENT_TYPE}; charset=utf-8` }), typed],
      [without('content-type'), typed],
      [withHeaders({ 'Content-Type': FUNNEL_CONTENT_TYPE }), typed],
      [withHeaders({ origin: 'https://evil.example' }), "the Origin is not the page's own"],
      [withHeaders({ origin: 'null' }), "the Origin is not the page's own"],
      [withHeaders({ 'sec-fetch-site': 'cross-site' }), 'Sec-Fetch-Site is not same-origin'],
      [withHeaders({ 'sec-fetch-site': 'same-site' }), 'Sec-Fetch-Site is not same-origin'],
      [withHeaders({ ':path': `${FUNNEL_COUNT_PATH}?v=1` }), `the HTTP/2 path is not exactly ${FUNNEL_COUNT_PATH}`],
      [withHeaders({ ':method': 'PUT' }), 'the HTTP/2 method is not POST'],
      [withHeaders({ 'x-visitor-id': 'v-4f1c' }), 'a header the browser does not add by itself: x-visitor-id'],
      [withHeaders({ 'X-Birth-Date': '1990-06-15' }), 'a header the browser does not add by itself: x-birth-date'],
      [withHeaders({ authorization: 'Bearer planted' }), 'a header the browser does not add by itself: authorization'],
      [withHeaders({ 'x-requested-with': 'XMLHttpRequest' }), 'a header the browser does not add by itself: x-requested-with'],
    ];
    for (const [entry, problem] of cases) expect(funnelCountProblems(entry, ORIGIN, true), problem).toEqual([problem]);
    // A refusal names the header, never what it carried.
    const planted = funnelCountProblems(withHeaders({ 'x-birth-date': '1990-06-15', cookie: 'zg_session=4f1c' }), ORIGIN, true).join(' ');
    expect(planted).not.toMatch(/1990|4f1c/u);
  });
});
