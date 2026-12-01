import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { AI_VERSION } from '../../src/ai-tools/contracts';

const manifestPath = resolve(process.cwd(), 'integrations/mcp-registry/server.json');

describe('official MCP Registry server.json manifest', () => {
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8')) as {
    $schema: string;
    name: string;
    title: string;
    description: string;
    version: string;
    repository?: { url: string; source: string };
    websiteUrl: string;
    remotes: Array<{ type: string; url: string }>;
  };

  it('matches the live AI_VERSION and canonical org.zodiacs/astrology identity', () => {
    expect(manifest.version).toBe(AI_VERSION);
    expect(manifest.name).toBe('org.zodiacs/astrology');
    // The description the registry has carried for org.zodiacs/astrology since 0.6.7, kept by the owner on 30 November 2026.
    // A published version's metadata cannot be changed, so a new wording is a decision for the next version.
    expect(manifest.description).toBe('Astrology with planet positions tested against NASA JPL Horizons: charts, compatibility, horoscopes.');
    expect(manifest.description.length).toBeLessThanOrEqual(100);
    expect(manifest.repository).toEqual({
      url: 'https://github.com/zodiacs-org/site',
      source: 'github',
    });
    expect(manifest.websiteUrl).toBe('https://zodiacs.org/developers/ai/');
    expect(manifest.remotes).toEqual([
      { type: 'streamable-http', url: 'https://zodiacs.org/mcp' },
    ]);
  });
});
