import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  FINGERPRINT_MARKER,
  ISSUE_TITLE,
  auditState,
  blockingFindings,
  findingsFingerprint,
  issueBody,
  main,
  oneLine,
  patchedVersion,
  safeName,
} from './dependency-advisory-report.mjs';

// Shaped as npm 10 printed them for main's lockfile before #1394 (css-what
// below 8.1.0), trimmed to the entries this reads.
const cssWhatAdvisories = [
  ['GHSA-4x64-245j-54h4', 'css-what accepts and re-emits raw CSS structural delimiters in selectors (scope-escape / CSS injection in consumers)', '>=3.0.0 <8.1.0'],
  ['GHSA-2xp8-p559-r942', 'css-what: Deeply nested selectors overflow the parser call stack', '>=2.0.0 <8.1.0'],
  ['GHSA-9j36-46c5-8qff', 'css-what: Serializing deeply nested selector ASTs exhausts the call stack', '>=3.0.0 <8.1.0'],
].map(([id, title, range], index) => ({
  source: 1252497 + index, name: 'css-what', dependency: 'css-what', title,
  url: `https://github.com/advisories/${id}`, severity: 'moderate', range,
}));
const cssWhatTree = {
  'css-what': {
    name: 'css-what', severity: 'moderate', isDirect: false, via: cssWhatAdvisories,
    effects: ['css-select', 'svgo'], range: '2.0.0 - 8.0.0',
    nodes: ['node_modules/css-what', 'node_modules/svgo/node_modules/css-what'],
    fixAvailable: { name: 'astro', version: '5.15.9', isSemVerMajor: true },
  },
  'css-select': { name: 'css-select', severity: 'moderate', isDirect: false, via: ['css-what'], effects: ['node-html-parser', 'svgo'], nodes: ['node_modules/css-select'] },
  'node-html-parser': { name: 'node-html-parser', severity: 'moderate', isDirect: false, via: ['css-select'], effects: ['vite-prerender-plugin'], nodes: ['node_modules/node-html-parser'] },
  'vite-prerender-plugin': { name: 'vite-prerender-plugin', severity: 'moderate', isDirect: false, via: ['node-html-parser'], effects: ['@preact/preset-vite'], nodes: ['node_modules/vite-prerender-plugin'] },
  '@preact/preset-vite': { name: '@preact/preset-vite', severity: 'moderate', isDirect: false, via: ['vite-prerender-plugin'], effects: ['@astrojs/preact'], nodes: ['node_modules/@preact/preset-vite'] },
  '@astrojs/preact': { name: '@astrojs/preact', severity: 'moderate', isDirect: true, via: ['@preact/preset-vite'], effects: [], nodes: ['node_modules/@astrojs/preact'] },
  svgo: { name: 'svgo', severity: 'moderate', isDirect: false, via: ['css-select', 'css-what'], effects: ['astro'], nodes: ['node_modules/svgo'] },
  astro: { name: 'astro', severity: 'moderate', isDirect: true, via: ['svgo'], effects: [], nodes: ['node_modules/astro'] },
};
const vitestMocker = {
  name: '@vitest/mocker', severity: 'moderate', isDirect: false,
  via: [{
    source: 1193684, name: '@vitest/mocker', title: 'Vitest: Path Traversal / Arbitrary File Read via @vitest/mocker Redirect Mock',
    url: 'https://github.com/advisories/GHSA-82fw-gwwq-j7x9', severity: 'moderate', range: '>=2.1.0 <4.1.11',
  }],
  effects: ['vitest'], nodes: ['node_modules/@vitest/mocker'],
};
const lockfile = {
  packages: {
    'node_modules/css-what': { version: '6.2.2' },
    'node_modules/svgo/node_modules/css-what': { version: '7.0.0' },
    'node_modules/@scope/tool': { version: '2.0.0' },
  },
};
const report = (vulnerabilities) => ({ auditReportVersion: 2, vulnerabilities, metadata: {} });
const cssWhatProduction = report(cssWhatTree);
const cssWhatAll = report({ ...cssWhatTree, '@vitest/mocker': vitestMocker });
const clean = report({});

describe('dependency advisory report', () => {
  it('names each package and advisory that fails Build & Check, with where it is installed', () => {
    const findings = blockingFindings({ production: cssWhatProduction, all: cssWhatAll, lockfile });
    // css-what alone carries advisories of its own; the moderate dev advisory
    // in the full tree does not fail the step, so it is not listed.
    expect(findings.map((finding) => finding.name)).toEqual(['css-what']);
    const [cssWhat] = findings;
    expect(cssWhat.trees).toEqual(['production']);
    expect(cssWhat.advisories.map((advisory) => advisory.id)).toEqual([
      'GHSA-2xp8-p559-r942', 'GHSA-4x64-245j-54h4', 'GHSA-9j36-46c5-8qff',
    ]);
    expect(cssWhat.copies).toEqual([
      { node: 'node_modules/css-what', version: '6.2.2', parent: null },
      { node: 'node_modules/svgo/node_modules/css-what', version: '7.0.0', parent: 'svgo' },
    ]);
    expect(cssWhat.broughtInBy).toEqual(['@astrojs/preact', 'astro']);
    expect(findingsFingerprint(findings)).toBe(
      'css-what:GHSA-2xp8-p559-r942,css-what:GHSA-4x64-245j-54h4,css-what:GHSA-9j36-46c5-8qff',
    );
  });

  it('holds a dev dependency to high and critical, and a production one to every severity', () => {
    const highDev = {
      name: '@scope/tool', severity: 'high', isDirect: true, effects: [], nodes: ['node_modules/@scope/tool'],
      via: [{ source: 1, title: 'Tool: prototype pollution', url: 'https://github.com/advisories/GHSA-aaaa-bbbb-cccc', severity: 'high', range: '<2.0.1' }],
    };
    const lowDev = {
      name: 'quiet', severity: 'low', isDirect: true, effects: [], nodes: ['node_modules/quiet'],
      via: [{ source: 2, title: 'Quiet: a low one', url: 'https://github.com/advisories/GHSA-dddd-eeee-ffff', severity: 'low', range: '<1.0.0' }],
    };
    const findings = blockingFindings({
      production: clean,
      all: report({ '@scope/tool': highDev, quiet: lowDev, '@vitest/mocker': vitestMocker }),
      lockfile,
    });
    expect(findings.map(({ name, trees }) => [name, trees])).toEqual([['@scope/tool', ['full']]]);
    expect(issueBody({ findings })).toContain('- **`@scope/tool`**, a development dependency. Installed: 2.0.0.');
    expect(blockingFindings({ production: clean, all: report({ quiet: lowDev }), lockfile })).toEqual([]);
  });

  it('reads the outcome from the gate itself, and never calls an unreadable audit clean', () => {
    const findings = blockingFindings({ production: cssWhatProduction, all: cssWhatAll, lockfile });
    expect(auditState({ gate: 'failure', findings })).toBe('findings');
    expect(auditState({ gate: 'success', findings })).toBe('clean');
    expect(auditState({ gate: 'success', findings: [] })).toBe('clean');
    // The registry was down, or the reports could not be read.
    expect(auditState({ gate: 'failure', findings: [] })).toBe('unreadable');
    expect(auditState({ gate: 'failure', findings: null })).toBe('unreadable');
    expect(() => auditState({ gate: 'skipped', findings })).toThrow('--gate must be success or failure');
    for (const unreadable of [null, {}, { error: { code: 'E503', summary: 'Service Unavailable' } }, { vulnerabilities: [] }, []]) {
      expect(blockingFindings({ production: unreadable, all: cssWhatAll, lockfile })).toBeNull();
      expect(blockingFindings({ production: cssWhatProduction, all: unreadable, lockfile })).toBeNull();
    }
  });

  it('says what it blocks and how such a fix has landed, in plain words', () => {
    const findings = blockingFindings({ production: cssWhatProduction, all: cssWhatAll, lockfile });
    const body = issueBody({
      findings,
      sha: 'ca911c93ced46d461811fc34d95080be860d4137',
      runUrl: 'https://github.com/zodiacs-org/site/actions/runs/1',
      checkedAt: '2026-12-10 12:41 UTC',
    });
    expect(body).toContain('The scheduled audit of `main` at ca911c93ced46d461811fc34d95080be860d4137 on 2026-12-10 12:41 UTC');
    expect(body).toContain('"Dependency advisories stay at zero"');
    expect(body).toContain('- **`css-what`**, a production dependency. Installed: 6.2.2 and 7.0.0 (under `svgo`).');
    expect(body).toContain('Brought in by `@astrojs/preact` and `astro`.');
    expect(body).toContain('[GHSA-4x64-245j-54h4](https://github.com/advisories/GHSA-4x64-245j-54h4), moderate, affects `>=3.0.0 <8.1.0`: css-what accepts');
    expect(body).toContain('Patched in `css-what` 8.1.0 and later.');
    expect(body).toContain("on the Daily Sky run's own pull request for the next edition");
    expect(body).toContain('`scripts/daily-publication-files.ts`');
    expect(body).toContain('together with an edition');
    expect(body).toContain('zodiacs-org/site#1326');
    expect(body).toContain('zodiacs-org/site#1394');
    expect(body).toContain('This workflow fixes nothing and starts no publishing.');
    expect(body.trimEnd().split('\n').at(-1)).toBe(`<!-- ${FINGERPRINT_MARKER}: ${findingsFingerprint(findings)} -->`);
    // npm's own fix for css-what is a downgrade of astro; it is not offered.
    expect(body).not.toContain('5.15.9');
    // House style: no em or en dashes.
    expect(body).not.toMatch(/[\u2013\u2014]/u);
    expect(ISSUE_TITLE).toBe('Dependency advisories will block the next daily edition');
  });

  it('never writes a scoped package or a name in a title where GitHub would read a mention', () => {
    const findings = blockingFindings({
      production: report({ '@vitest/mocker': vitestMocker, vitest: { name: 'vitest', severity: 'moderate', isDirect: true, via: ['@vitest/mocker'], effects: [], nodes: ['node_modules/vitest'] } }),
      all: clean,
      lockfile,
    });
    const body = issueBody({ findings });
    expect(body).toContain('- **`@vitest/mocker`**, a production dependency.');
    expect(body).toContain('Brought in by `vitest`.');
    expect(body).toContain(': Vitest: Path Traversal / Arbitrary File Read via `@vitest/mocker` Redirect Mock');
    // Outside code spans and the hidden marker line, no @ at all.
    const prose = body.split('\n').filter((line) => !line.startsWith('<!--')).join('\n').replace(/`[^`\n]*`/gu, '');
    expect(prose).not.toContain('@');
  });

  it('finds the first version past every advisory only when each range ends below one', () => {
    expect(patchedVersion([{ range: '>=3.0.0 <8.1.0' }, { range: '>=2.0.0 <8.1.0' }])).toBe('8.1.0');
    expect(patchedVersion([{ range: '>=8.0.0 <8.22.3' }, { range: '<8.23.1' }])).toBe('8.23.1');
    expect(patchedVersion([{ range: '<=4.1.11' }])).toBeNull();
    expect(patchedVersion([{ range: '*' }])).toBeNull();
    expect(patchedVersion([])).toBeNull();
  });

  it('prints only its state, and writes the fingerprint and the issue to their files', async () => {
    const dir = await mkdtemp(resolve(tmpdir(), 'advisory-report-'));
    try {
      const path = (name) => resolve(dir, name);
      await writeFile(path('prod.json'), JSON.stringify(cssWhatProduction));
      await writeFile(path('all.json'), JSON.stringify(cssWhatAll));
      await writeFile(path('lock.json'), JSON.stringify(lockfile));
      await writeFile(path('clean.json'), JSON.stringify(clean));
      await writeFile(path('outage.json'), '{"error":{"code":"E503","summary":"Service Unavailable"}}');
      const run = async (gate, production, out) => {
        const lines = [];
        const state = await main([
          '--gate', gate, '--production', path(production), '--all', path('all.json'),
          '--lockfile', path('lock.json'), '--out', path(out), '--fingerprint-out', path(`${out}.fingerprint`),
          '--sha', 'abc',
        ], (line) => lines.push(line));
        return { state, lines, fingerprint: await readFile(path(`${out}.fingerprint`), 'utf8') };
      };
      const found = await run('failure', 'prod.json', 'found.md');
      expect(found.lines).toEqual(['findings']);
      expect(found.fingerprint).toBe('css-what:GHSA-2xp8-p559-r942,css-what:GHSA-4x64-245j-54h4,css-what:GHSA-9j36-46c5-8qff\n');
      expect(await readFile(path('found.md'), 'utf8')).toContain('**`css-what`**');
      expect(await run('success', 'clean.json', 'clean.md')).toMatchObject({ lines: ['clean'], fingerprint: '' });
      expect(await run('failure', 'outage.json', 'outage.md')).toMatchObject({ lines: ['unreadable'], fingerprint: '' });
      await expect(readFile(path('clean.md'))).rejects.toThrow();
      await expect(readFile(path('outage.md'))).rejects.toThrow();
      await expect(run('failure', 'missing.json', 'missing.md')).resolves.toMatchObject({ state: 'unreadable' });
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it('keeps a hostile advisory out of the outputs, the fingerprint and the marker line', async () => {
    // An advisory's title, range and address are whatever its author wrote,
    // and a package name is whatever the report says. Each of these tries to
    // add a step output, raise a workflow command, forge the fingerprint
    // line the workflow reads back, open a link, or mention someone.
    const hostile = 'Bad\nname=value\r\n::error::forged\n<!-- dependency-advisories: forged -->\n[click](https://example.com) @someone';
    const evilName = 'evil\nfingerprint=forged';
    const all = report({
      [evilName]: {
        name: evilName, severity: 'critical', isDirect: true, effects: [], nodes: ['node_modules/evil'],
        via: [
          { title: hostile, url: 'javascript:alert(1)', severity: 'critical', range: '<1.0.0\n<!-- dependency-advisories: forged -->' },
          { source: '12\nname=value', title: hostile, url: 'https://github.com/advisories/GHSA-aaaa-bbbb-cccc)\n::error::x', severity: 'high', range: '`<2.0.0`' },
          // A severity npm does not use reads as unknown, which the full tree does not block on.
          { source: 3, title: 'odd', url: 'https://github.com/advisories/GHSA-dddd-eeee-ffff', severity: 'critical\n::warning::x', range: '<3.0.0' },
        ],
      },
    });
    const dir = await mkdtemp(resolve(tmpdir(), 'advisory-report-hostile-'));
    try {
      const path = (name) => resolve(dir, name);
      await writeFile(path('prod.json'), JSON.stringify(report({})));
      await writeFile(path('all.json'), JSON.stringify(all));
      await writeFile(path('lock.json'), JSON.stringify({ packages: { 'node_modules/evil': { version: '1.0.0\n::error::x' } } }));
      const lines = [];
      await main([
        '--gate', 'failure', '--production', path('prod.json'), '--all', path('all.json'), '--lockfile', path('lock.json'),
        '--out', path('issue.md'), '--fingerprint-out', path('fingerprint'),
      ], (line) => lines.push(line));
      // Stdout, which the workflow checks before it writes a step output, is one word.
      expect(lines).toEqual(['findings']);
      // The fingerprint is one line of package names and advisory ids alone.
      const fingerprint = await readFile(path('fingerprint'), 'utf8');
      expect(fingerprint).toMatch(/^[\w.~@/:,-]+\n$/u);
      expect(fingerprint).toMatch(/^unnamed-package-[0-9a-f]{12}:GHSA-aaaa-bbbb-cccc,unnamed-package-[0-9a-f]{12}:advisory-[0-9a-f]{12}\n$/u);
      expect(safeName(evilName)).toMatch(/^unnamed-package-[0-9a-f]{12}$/u);
      expect(safeName('@astrojs/preact')).toBe('@astrojs/preact');
      expect(oneLine(hostile)).not.toMatch(/[\r\n]/u);
      // In the issue, nothing hostile starts a line, and the only full line
      // that reads as the fingerprint is the real one, last.
      const body = await readFile(path('issue.md'), 'utf8');
      const bodyLines = body.trimEnd().split('\n');
      expect(bodyLines.filter((line) => /^\s*(?:::|name=|fingerprint=|<!--)/u.test(line))).toEqual([bodyLines.at(-1)]);
      expect(bodyLines.filter((line) => /^<!-- dependency-advisories: ([^ ]*) -->$/u.test(line)))
        .toEqual([`<!-- ${FINGERPRINT_MARKER}: ${fingerprint.trim()} -->`]);
      // The title opens no HTML, link or mention; the bad address is no link.
      expect(body).toContain('Bad name=value ::error::forged &lt;!-- dependency-advisories: forged --&gt; \\[click\\](https://example.com) `@someone`');
      expect(body).not.toContain('javascript:');
      expect(body).not.toContain('](https://github.com/advisories/GHSA-aaaa-bbbb-cccc)');
      expect(body).toContain("affects `'<2.0.0'`");
      expect(body).toContain('Installed: unknown version.');
      expect(body).toContain(', critical, affects `<1.0.0 <!-- dependency-advisories: forged -->`');
      expect(body).not.toContain('GHSA-dddd-eeee-ffff');
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});
