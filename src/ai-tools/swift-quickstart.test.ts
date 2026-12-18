import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { AI_SWIFT_PACKAGE_SOURCE, AI_SWIFT_QUICKSTART_SOURCE, AI_SWIFT_QUICKSTART_TOOLS } from '../data/ai-swift-quickstart';
import { AI_TOOL_NAMES } from './contracts';
import { SERVER_CARD_ROUTE, serverCard } from './server-card';

const page = readFileSync(new URL('../pages/developers/ai/index.astro', import.meta.url), 'utf8');

describe('the Swift quickstart on /developers/ai/', () => {
  it('renders both files from the tested sources', () => {
    expect(page).toContain("import { AI_SWIFT_PACKAGE_SOURCE, AI_SWIFT_QUICKSTART_SOURCE } from '../../../data/ai-swift-quickstart'");
    expect(page).toContain('<code id="swift-package">{AI_SWIFT_PACKAGE_SOURCE}</code>');
    expect(page).toContain('<code id="swift-quickstart">{AI_SWIFT_QUICKSTART_SOURCE}</code>');
    for (const source of [AI_SWIFT_PACKAGE_SOURCE, AI_SWIFT_QUICKSTART_SOURCE]) {
      expect(source).not.toMatch(/[\\\u2013\u2014]|\btokens?\b/iu);
    }
  });

  it('uses the documented SDK, toolchain and deployment targets', () => {
    expect(page).toContain('Swift 6.2.3 or later');
    expect(page).toContain('version 1.0.0 or later');
    expect(AI_SWIFT_PACKAGE_SOURCE.split('\n')[0]).toBe('// swift-tools-version: 6.2.3');
    expect(AI_SWIFT_PACKAGE_SOURCE).toContain('.package(url: "https://github.com/modelcontextprotocol/swift-sdk.git", from: "1.0.0")');
    expect(AI_SWIFT_PACKAGE_SOURCE).toContain('platforms: [.macOS(.v26), .iOS(.v26)]');
  });

  it('keeps discovery optional and selects three published tools before starting the session', () => {
    const source = AI_SWIFT_QUICKSTART_SOURCE;
    const endpoint = serverCard(SERVER_CARD_ROUTE).remotes[0].url;
    expect(source).toContain(`let endpoint = URL(string: "${endpoint}")!`);
    expect(source).toContain('try? await ServerCard.fetch(from: ServerCard.url(forEndpoint: endpoint))');
    expect(source).toContain('guard SystemLanguageModel.default.isAvailable');
    expect(AI_SWIFT_QUICKSTART_TOOLS).toHaveLength(3);
    for (const name of AI_SWIFT_QUICKSTART_TOOLS) expect(AI_TOOL_NAMES).toContain(name);
    expect(source).toContain(`let wanted: Set = [${AI_SWIFT_QUICKSTART_TOOLS.map(name => `"${name}"`).join(', ')}]`);
    expect(source).toContain('let tools = try await client.listLanguageModelTools().filter { wanted.contains($0.name) }');
    expect(source).toContain('LanguageModelSession(tools: tools,');
  });

  // Requires a Mac with Apple Intelligence enabled and access to the hosted server.
  it.runIf(process.platform === 'darwin' && process.env.ZODIACS_SWIFT_CHECK === '1')('builds and runs the two files as printed', () => {
    const cwd = mkdtempSync(join(tmpdir(), 'zodiacs-swift-'));
    try {
      mkdirSync(join(cwd, 'Sources/SkyQuestion'), { recursive: true });
      writeFileSync(join(cwd, 'Package.swift'), AI_SWIFT_PACKAGE_SOURCE);
      writeFileSync(join(cwd, 'Sources/SkyQuestion/main.swift'), AI_SWIFT_QUICKSTART_SOURCE);
      const build = spawnSync('swift', ['build'], { cwd, encoding: 'utf8', timeout: 600_000 });
      if (build.error) throw build.error;
      const diagnostics = build.stdout + build.stderr;
      expect(build.status, diagnostics).toBe(0);
      expect(diagnostics).not.toMatch(/warning:/u);
      const output = execFileSync(join(cwd, '.build/debug/SkyQuestion'), { cwd, encoding: 'utf8', timeout: 180_000 });
      expect(output).toMatch(/Mercury/iu);
    } finally {
      rmSync(cwd, { recursive: true, force: true });
    }
  }, 900_000);
});
