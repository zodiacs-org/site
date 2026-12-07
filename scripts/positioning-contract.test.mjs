import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = process.cwd();
const LIMITS = {
  'common.md': 1024,
  'sky.md': 704,
  'site.md': 704,
  'simastry.md': 896,
};

const DASHES = /[\u2013\u2014]/u;
const STANDALONE_63 = /\b63\s*(?:%|percent\b|per cent\b)/iu;
const MODEL_BYLINE = /\b(?:written|powered|generated|answered)\s+by\s+(?:Claude|ChatGPT|GPT[\w.-]*|Gemini|Sonnet|Haiku|Opus|Fable|Astra)\b/iu;

function readUtf8(rel) {
  const buf = readFileSync(resolve(root, rel));
  const text = new TextDecoder('utf-8', { fatal: true }).decode(buf);
  return { buf, text };
}

describe('ZOD-449 canonical positioning constitution', () => {
  it.each(Object.entries(LIMITS))('keeps docs/positioning/%s within %i UTF-8 bytes and lint-clean', (name, maxBytes) => {
    const { buf, text } = readUtf8(`docs/positioning/${name}`);
    expect(buf.length, `${name} must be nonempty`).toBeGreaterThan(0);
    expect(buf.length, `${name} exceeded ${maxBytes} UTF-8 bytes`).toBeLessThanOrEqual(maxBytes);
    expect(text.endsWith('\n'), `${name} must end with a final LF`).toBe(true);
    expect(text, `${name} must contain no em or en dashes`).not.toMatch(DASHES);
    expect(text, `${name} must not cite a standalone 63% survey figure`).not.toMatch(STANDALONE_63);
    expect(text, `${name} must not contain model bylines`).not.toMatch(MODEL_BYLINE);
  });

  it('wires a <=160-byte conditional pointer in AGENTS.md and unconditional common.md import in CLAUDE.md', () => {
    const { text: agents } = readUtf8('AGENTS.md');
    const bullet = agents.split('\n').find((line) => line.startsWith('- ') && line.includes('docs/positioning/common.md'));
    expect(bullet, 'AGENTS.md must contain a positioning pointer bullet').toBeDefined();
    expect(Buffer.byteLength(`${bullet}\n`, 'utf8')).toBeLessThanOrEqual(160);
    expect(bullet).toContain('site.md');
    expect(bullet).toContain('sky.md');
    expect(bullet).not.toMatch(DASHES);

    const { text: claude } = readUtf8('CLAUDE.md');
    expect(claude).toMatch(/^@AGENTS\.md\n@docs\/positioning\/common\.md$/m);
  });

  it('removes competing hardcoded homepage H1/video locks from DESIGN.md and marks STRATEGY.md as dated', () => {
    const { text: design } = readUtf8('DESIGN.md');
    expect(design).toContain('docs/positioning/site.md');
    expect(design).not.toContain('Explore the stars behind your story.');
    expect(design).not.toContain('/assets/hero/zodiacs-hero.mp4');

    const { text: strategy } = readUtf8('docs/STRATEGY.md');
    expect(strategy.split('\n').slice(0, 6).join('\n')).toContain('docs/positioning/');
  });
});
