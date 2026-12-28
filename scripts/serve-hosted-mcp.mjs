#!/usr/bin/env node
/**
 * Serves the hosted MCP on 127.0.0.1 with production's switches: the server on and the occasion tools on, accounts
 * off. ZODIACS_COVERAGE_ENABLED=1 in the shell also offers the 0.6.0 tools, as production will once the owner
 * switches them on, and ZODIACS_SKY_EVENTS_ENABLED=1 with it adds search_sky_events, the natal chart's nodes and house
 * systems, and Chiron; ZODIACS_NUMEROLOGY_ENABLED=1 with it adds get_numerology, and ZODIACS_TAROT_ENABLED=1 with it
 * adds draw_tarot. PUBLIC_TAROT_ENABLED=1 in the shell is the website's /tarot/ page switch: draw_tarot and
 * explain_astrology's tarot pointer link that page only with it. Rate limits, quotas and usage counting are stand-ins
 * that allow every call.
 *
 * It serves the runtime production serves at /mcp and /mcp/de440 alike (api/_ai/runtime.mjs, on JPL DE440), with the
 * site's own data files: at /mcp by default, as production's /mcp does, and with --candidate at /mcp/de440, as
 * production's /mcp/de440 does, which names its route and engine in initialize and in its status check. Only the
 * switches decide which tools are listed, draw_tarot among them. The card is at /mcp/server-card by default
 * and /mcp/de440/server-card with --candidate. For reviewing a change before it is deployed:
 *
 *   node scripts/serve-hosted-mcp.mjs 4521               # /mcp, at http://127.0.0.1:4521/mcp
 *   ZODIACS_COVERAGE_ENABLED=1 ZODIACS_TAROT_ENABLED=1 node scripts/serve-hosted-mcp.mjs 4521 --candidate
 *                                                        # /mcp/de440, at http://127.0.0.1:4521/mcp/de440
 */
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const SWITCHES = ['ZODIACS_COVERAGE_ENABLED', 'ZODIACS_SKY_EVENTS_ENABLED', 'ZODIACS_NUMEROLOGY_ENABLED', 'ZODIACS_TAROT_ENABLED', 'PUBLIC_TAROT_ENABLED'];

/** The port, the runtime and the path to serve, from the command line. */
export function reviewTarget(argv) {
  const candidate = argv.includes('--candidate');
  const port = Number(argv.find((arg) => /^\d+$/u.test(arg)) ?? 4521);
  return { port, candidate, path: candidate ? '/mcp/de440' : '/mcp' };
}

/** The handler's switches: production's, plus each optional switch the shell sets to exactly '1'. */
export function reviewEnv(shell) {
  return { ZODIACS_MCP_ENABLED: '1', ZODIACS_OCCASIONS_ENABLED: '1', ...Object.fromEntries(SWITCHES.filter((name) => shell[name] === '1').map((name) => [name, '1'])) };
}

const json = async (path) => JSON.parse(await readFile(new URL(path, import.meta.url), 'utf8'));

/** Starts the review server; resolves once it listens. Port 0 picks a free one. */
export async function serveHostedMcp({ port, candidate, shell = process.env }) {
  const { createAiNodeHandler } = await import('../api/_ai/runtime.mjs');
  const [horoscopeWindow, horoscopeMonths, horoscopeProgram] = await Promise.all([json('../src/data/horoscope-window.json'), json('../src/data/horoscope-months.json'), json('../src/data/horoscope-program.json')]);
  let handle = async () => {};
  const endpoint = candidate ? '/mcp/de440' : '/mcp';
  const routes = new Map([
    [endpoint, candidate ? 'de440' : '1'],
    [`${endpoint}/server-card`, candidate ? 'de440-server-card' : 'server-card'],
  ]);
  const server = createServer((request, response) => {
    // As in vercel.json, prepend the destination query and keep duplicate keys for the handler to reject.
    const [pathname, search] = request.url.split(/\?(.*)/su);
    const route = routes.get(pathname.replace(/\/$/u, ''));
    if (!route) { response.statusCode = 404; response.end(); return; }
    request.url = `/api/compatibility?__zodiacs_ai=${route}${search ? `&${search}` : ''}`;
    void handle(request, response);
  });
  await new Promise((done) => server.listen(port, '127.0.0.1', done));
  const host = `127.0.0.1:${server.address().port}`;
  handle = createAiNodeHandler({
    env: reviewEnv(shell),
    allowedHosts: [host],
    rateLimit: async () => 'allowed',
    atomicQuota: async () => 'allowed',
    countUsage: async () => undefined,
    dependencies: { horoscopeWindow: async () => horoscopeWindow, horoscopeMonths: async () => horoscopeMonths, horoscopeProgram: async () => horoscopeProgram },
    de440: true,
    ...(candidate ? { de440Route: true } : {}),
  });
  return { server, host };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const target = reviewTarget(process.argv.slice(2));
  const { host } = await serveHostedMcp(target);
  console.log(`serving http://${host}${target.path}`);
}
