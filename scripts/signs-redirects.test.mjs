import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SIGNS } from '../src/lib/signs';
import { sourcePattern } from './lib/vercel-source-pattern.mjs';

const config = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8'));

function firstMatchingRedirect(path) {
  for (const rule of config.redirects ?? []) {
    if (rule.has) continue;
    const match = sourcePattern(rule.source).exec(path);
    if (!match) continue;
    const names = [...rule.source.matchAll(/:([A-Za-z0-9_]+)/gu)].map((item) => item[1]);
    const destination = rule.destination.replace(/:([A-Za-z0-9_]+)/gu, (_full, name) => {
      const index = names.indexOf(name);
      return index >= 0 ? (match[index + 1] ?? '') : `:${name}`;
    });
    return { destination, permanent: rule.permanent };
  }
  return null;
}

describe('/signs/<sign> redirects in vercel.json', () => {
  it('permanently redirects all twelve canonical English sign slugs in one hop, with or without trailing slash', () => {
    for (const sign of SIGNS) {
      for (const path of [`/signs/${sign.slug}`, `/signs/${sign.slug}/`]) {
        expect(firstMatchingRedirect(path), path).toEqual({
          destination: `/${sign.slug}/`,
          permanent: true,
        });
      }
    }
  });

  it('does not hijack unknown slugs or nested paths under /signs/', () => {
    expect(firstMatchingRedirect('/signs/ophiuchus/')).toBeNull();
    expect(firstMatchingRedirect('/signs/taurus/extra/')).toBeNull();
    expect(firstMatchingRedirect('/signs/')).toBeNull();
    // Without trailing slash, unknown /signs/ophiuchus only hits the trailing-slash normalizer, never a sign guide.
    expect(firstMatchingRedirect('/signs/ophiuchus')).toEqual({
      destination: '/signs/ophiuchus/',
      permanent: true,
    });
  });
});
