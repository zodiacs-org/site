/**
 * The worked example on the engine page, executed, and the ten-line
 * quickstart on /developers/ai/ with it.
 *
 * The page prints a program and, underneath it, the output that program
 * produces. Typing that output by hand would be a fabricated transcript the
 * first time a body moved or a field was renamed, so this runs the exact
 * source the page renders against the packaged engine and compares stdout
 * byte for byte.
 *
 * Nothing is stubbed. The engine makes no network request, so there is
 * nothing to stub: this is the real calculation, and if it changes the page
 * has to change with it.
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { ENGINE_DEMO_SOURCE, ENGINE_DEMO_OUTPUT } from '../src/lib/engine-demo.ts';
import { AI_ENGINE_QUICKSTART_OUTPUT, AI_ENGINE_QUICKSTART_SOURCE } from '../src/data/ai-engine-quickstart.ts';

// Run the same examples with the project suite or directly with Node.
const { describe, it } = import.meta.main ? await import('node:test') : await import('vitest');
const root = process.cwd();
const page = readFileSync(resolve(root, 'src/pages/developers/engine/index.astro'), 'utf8');
const aiPage = readFileSync(resolve(root, 'src/pages/developers/ai/index.astro'), 'utf8');
const candidate = JSON.parse(readFileSync(resolve(root, 'src/data/platform-engine-candidate.json'), 'utf8'));

// Resolve the bare import against the same installed package a reader uses.
const run = (source) => execFileSync(process.execPath, ['--input-type=module', '-e', source], {
  cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'],
});

describe('the worked example on the engine page', () => {
  it('is the source the page publishes, not a copy of it', () => {
    assert.match(page, /import \{[^}]*\bENGINE_DEMO_SOURCE\b[^}]*\} from '[^']*\/engine-demo'/u);
    assert.ok(page.includes('<code>{ENGINE_DEMO_SOURCE}</code>'));
    assert.ok(page.includes('<code>{ENGINE_DEMO_OUTPUT}</code>'));
  });

  it('prints exactly the output printed beside it', () => {
    assert.equal(run(ENGINE_DEMO_SOURCE), ENGINE_DEMO_OUTPUT);
  });

  it('demonstrates the version the page says it demonstrates', () => {
    assert.ok(ENGINE_DEMO_OUTPUT.includes(`engine ${candidate.version}`));
  });

  it('uses no real birth details and no network', () => {
    assert.doesNotMatch(ENGINE_DEMO_SOURCE, /fetch|XMLHttpRequest|https?:\/\//u);
    // Round public coordinates, not a street address.
    assert.match(ENGINE_DEMO_SOURCE, /latitude: 51\.5074/u);
  });
});

describe('the engine quickstart on the AI integrations page', () => {
  it('is the source the page publishes, not a copy of it', () => {
    assert.match(aiPage, /import \{[^}]*\bAI_ENGINE_QUICKSTART_SOURCE\b[^}]*\} from '[^']*\/data\/ai-engine-quickstart'/u);
    assert.ok(aiPage.includes('<code id="engine-quickstart">{AI_ENGINE_QUICKSTART_SOURCE}</code>'));
  });

  it('is ten lines, and its comments name exactly what it prints', () => {
    assert.equal(AI_ENGINE_QUICKSTART_SOURCE.split('\n').length, 10);
    const named = [...AI_ENGINE_QUICKSTART_SOURCE.matchAll(/^console\.log\(.*\); \/\/ ([a-z]+)$/gmu)].map((match) => match[1]);
    assert.equal(`${named.join('\n')}\n`, AI_ENGINE_QUICKSTART_OUTPUT);
  });

  it('prints exactly that output, with or without useDe440()', () => {
    assert.equal(run(AI_ENGINE_QUICKSTART_SOURCE), AI_ENGINE_QUICKSTART_OUTPUT);
    // The page tells servers to call useDe440() once at startup; the answer stays the same.
    const withDe440 = `import { useDe440 } from "@zodiacs/engine/de440/pack";\nuseDe440();\n${AI_ENGINE_QUICKSTART_SOURCE}`;
    assert.equal(run(withDe440), AI_ENGINE_QUICKSTART_OUTPUT);
  });

  it('installs the version the engine page demonstrates', () => {
    assert.ok(aiPage.includes(`npm i @zodiacs/engine@${candidate.version}</code>`));
  });

  it('uses no real birth details and no network', () => {
    assert.doesNotMatch(AI_ENGINE_QUICKSTART_SOURCE, /fetch|XMLHttpRequest|https?:\/\//u);
    assert.match(AI_ENGINE_QUICKSTART_SOURCE, /latitude: 51\.5074/u);
  });
});
