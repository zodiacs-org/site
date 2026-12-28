import { describe, expect, it } from 'vitest';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { effectiveHeaders } from './lib/vercel-source-pattern.mjs';

// A route-scoped Content-Security-Policy in vercel.json REPLACES the global
// one for that route; nothing is inherited (production sends one CSP header,
// the route's). Every source the global policy allows therefore has to be
// copied into the route policy unless the route means to drop it, or the page
// breaks quietly: the account presence loader in Base.astro talks to Supabase
// from every Base-layout page once this browser holds a session, so a route
// policy without Supabase blocks a signed-in visitor's account on that route.
//
// The narrowings below are the deliberate ones. Anything else a route policy
// leaves out of the global policy fails this test.

const ROOT = resolve(import.meta.dirname, '..');

// Each route's deliberate removals, by directive. A source listed here may be
// absent from the route; every other global source must be present.
const SANCTIONED_NARROWING = {
  '/astrofolio/how-to-buy/(.*)': {
    // The Wikipedia pageviews read belongs to the app.js pages, not this guide.
    'connect-src': ['https://wikimedia.org'],
    'frame-src': ["'self'"],
  },
  '/terminal/markets/(.*)': {
    'connect-src': ['https://wikimedia.org'],
    'frame-src': ["'self'"],
  },
  '/registry/collection/(.*)': {
    // The Cabinet touches no price API.
    'connect-src': [
      'https://api.jup.ag',
      'https://api.dexscreener.com',
      'https://api.geckoterminal.com',
      'https://wikimedia.org',
    ],
    'frame-src': ["'self'"],
  },
};

// Each route's deliberate replacements: the directive's whole source list
// differs from the global one. The widgets under `/embed/` are framed by
// other sites, so their only change is frame-ancestors; they keep every
// other directive and source.
const SANCTIONED_REPLACEMENT = {
  '/embed/(.*)': {
    'frame-ancestors': ['*'],
  },
};

function parsePolicy(value) {
  const directives = new Map();
  for (const part of value.split(';')) {
    const [name, ...sources] = part.trim().split(/\s+/u).filter(Boolean);
    if (name) directives.set(name, sources);
  }
  return directives;
}

async function vercelConfig() {
  return JSON.parse(await readFile(resolve(ROOT, 'vercel.json'), 'utf8'));
}

async function cspRules() {
  const config = await vercelConfig();
  return config.headers
    .map(({ source, headers }) => ({
      source,
      csp: headers.find((header) => header.key === 'Content-Security-Policy')?.value,
    }))
    .filter(({ csp }) => csp);
}

describe('route-scoped CSPs derive from the global policy', () => {
  it('lists every route-scoped CSP, so a new one cannot skip this check', async () => {
    const rules = await cspRules();
    const scoped = rules.map(({ source }) => source).filter((source) => source !== '/(.*)');
    expect(rules.filter(({ source }) => source === '/(.*)')).toHaveLength(1);
    expect(scoped.sort()).toEqual([...Object.keys(SANCTIONED_NARROWING), ...Object.keys(SANCTIONED_REPLACEMENT)].sort());
  });

  it('keeps every global directive and source except the sanctioned narrowings', async () => {
    const rules = await cspRules();
    const global = parsePolicy(rules.find(({ source }) => source === '/(.*)').csp);
    for (const { source, csp } of rules) {
      if (source === '/(.*)') continue;
      const route = parsePolicy(csp);
      const allowedToDrop = SANCTIONED_NARROWING[source] ?? {};
      const replaced = SANCTIONED_REPLACEMENT[source] ?? {};
      for (const [directive, globalSources] of global) {
        expect(route.has(directive), `${source} drops ${directive}`).toBe(true);
        if (directive in replaced) {
          expect(route.get(directive), `${source} ${directive}`).toEqual(replaced[directive]);
          continue;
        }
        const dropped = globalSources.filter((value) => !route.get(directive).includes(value));
        expect(dropped, `${source} ${directive}`).toEqual(
          globalSources.filter((value) => (allowedToDrop[directive] ?? []).includes(value)),
        );
      }
    }
  });

  it('changes only frame-ancestors on the embed widgets', async () => {
    const rules = await cspRules();
    const global = rules.find(({ source }) => source === '/(.*)').csp;
    const embed = rules.find(({ source }) => source === '/embed/(.*)').csp;
    expect(embed).toBe(global.replace("frame-ancestors 'none'", 'frame-ancestors *'));
  });

  it('never sanctions dropping the account backend', async () => {
    const rules = await cspRules();
    const global = parsePolicy(rules.find(({ source }) => source === '/(.*)').csp);
    const supabase = global.get('connect-src').filter((value) => value.includes('.supabase.co'));
    expect(supabase).toHaveLength(2);
    for (const [source, narrowing] of Object.entries(SANCTIONED_NARROWING)) {
      for (const value of supabase) expect(narrowing['connect-src'] ?? [], source).not.toContain(value);
    }
  });

  it('lets the account backend through on the account and Registry pages a signed-in visitor opens', async () => {
    const config = await vercelConfig();
    const supabase = parsePolicy(effectiveHeaders(config, '/').get('content-security-policy'))
      .get('connect-src').filter((value) => value.includes('.supabase.co'));
    for (const path of [
      '/astrofolio/how-to-buy/',
      '/astrofolio/how-to-buy/leo/',
      '/terminal/markets/',
      '/registry/collection/',
      '/embed/chart/',
      '/profile/',
    ]) {
      const connect = parsePolicy(effectiveHeaders(config, path).get('content-security-policy')).get('connect-src');
      for (const value of supabase) expect(connect, `${path} ${value}`).toContain(value);
    }
  });
});
