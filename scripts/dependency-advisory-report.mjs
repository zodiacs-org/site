/**
 * Words for the scheduled dependency audit (.github/workflows/dependency-advisories.yml).
 *
 * The workflow runs Build & Check's own audit step on main and, beside it,
 * `npm audit --json` for the production tree and for the full tree. This
 * reads those two reports and says, in plain words, which packages and
 * advisories make Build & Check's step "Dependency advisories stay at zero"
 * fail: any advisory in the production tree, and high or critical ones in the
 * full tree (the policy in .github/workflows/site-check.yml). It decides
 * nothing about pass or fail itself; the gate's own outcome does.
 *
 *   node scripts/dependency-advisory-report.mjs \
 *     --gate success|failure --production prod.json --all all.json \
 *     --lockfile package-lock.json --out issue.md --fingerprint-out fingerprint.txt \
 *     [--sha <commit>] [--run-url <url>] [--checked-at <time, as the issue prints it>]
 *
 * It prints one word, the state (findings, clean or unreadable), writes the
 * fingerprint to --fingerprint-out (empty unless there are findings), and
 * writes the issue text to --out when there are findings. The fingerprint
 * names each blocking advisory once, so the workflow can tell a changed set
 * from the same one.
 *
 * Everything it reads from npm's reports and the lockfile is text from
 * outside this repository: an advisory's title is whatever its author wrote.
 * So none of it reaches the workflow's outputs, environment or shell: the
 * workflow writes the state to $GITHUB_OUTPUT only after checking it is one
 * of the three words, and reads the fingerprint from its file. Package names
 * and advisory ids are held to the characters npm and GitHub use, and every
 * other value in the issue text stays on one line, with no HTML, link or
 * mention of its own, so it can never forge the fingerprint line the workflow
 * reads back from the issue.
 */
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ISSUE_TITLE = 'Dependency advisories will block the next daily edition';
export const FINGERPRINT_MARKER = 'dependency-advisories';
const BLOCKING_IN_FULL_TREE = new Set(['high', 'critical']);
const SEVERITY_ORDER = ['critical', 'high', 'moderate', 'low', 'info'];
const SEVERITIES = new Set(SEVERITY_ORDER);
const FINGERPRINT_TEXT = /^[\w.~@/:,-]*$/u;

const digest = (text) => createHash('sha256').update(String(text)).digest('hex').slice(0, 12);

/** One line of plain text: line breaks and other control characters become spaces. */
export function oneLine(value, limit = 300) {
  return String(value ?? '')
    .replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]+/gu, ' ')
    .replace(/\s+/gu, ' ')
    .trim()
    .slice(0, limit);
}

/** A package name in the characters npm allows, or a stand-in made from it. */
export function safeName(name) {
  const text = String(name ?? '');
  return text.length <= 214 && /^(?:@[\w.~-]+\/)?[\w.~-]+$/u.test(text) ? text : `unnamed-package-${digest(text)}`;
}

/** An https address with nothing in it that could end a Markdown link, or nothing. */
function safeUrl(url) {
  const text = String(url ?? '');
  return text.length <= 300 && /^https:\/\/[^\s<>()[\]`"'\\]+$/u.test(text) ? text : '';
}

function safeVersion(version) {
  const text = String(version ?? '');
  return /^[\w.+-]{1,64}$/u.test(text) ? text : 'unknown version';
}

/** The vulnerabilities map of an `npm audit --json` report, or null when it holds none. */
export function auditVulnerabilities(report) {
  if (!report || typeof report !== 'object' || Array.isArray(report)) return null;
  const { vulnerabilities } = report;
  if (!vulnerabilities || typeof vulnerabilities !== 'object' || Array.isArray(vulnerabilities)) return null;
  return vulnerabilities;
}

/** GHSA-xxxx-xxxx-xxxx, else npm-<number>, else a digest of the title: never the raw text. */
function advisoryId(advisory) {
  const ghsa = String(advisory.url ?? '').match(/GHSA((?:-[0-9a-z]{4}){3})/iu)?.[1];
  if (ghsa) return `GHSA${ghsa.toLowerCase()}`;
  const source = String(advisory.source ?? '');
  if (/^\d{1,12}$/u.test(source)) return `npm-${source}`;
  return `advisory-${digest(advisory.title ?? '')}`;
}

/** The direct dependencies that bring a vulnerable package in, through npm's `effects`. */
function directDependents(vulnerabilities, name) {
  const direct = new Set();
  const seen = new Set();
  const queue = [name];
  while (queue.length) {
    const current = queue.shift();
    if (seen.has(current)) continue;
    seen.add(current);
    const entry = vulnerabilities[current];
    if (!entry) continue;
    if (entry.isDirect) direct.add(safeName(current));
    for (const next of Array.isArray(entry.effects) ? entry.effects : []) queue.push(next);
  }
  return [...direct].sort();
}

/** Where each copy of a package sits in the lockfile, and at which version. */
function installedCopies(lockfile, nodes) {
  return (Array.isArray(nodes) ? nodes : []).map((node) => {
    const version = safeVersion(lockfile?.packages?.[node]?.version);
    const parent = String(node).match(/^(?:.*\/)?node_modules\/((?:@[^/]+\/)?[^/]+)\/node_modules\/(?:@[^/]+\/)?[^/]+$/u)?.[1];
    return { node: String(node), version, parent: parent ? safeName(parent) : null };
  });
}

/**
 * The advisories that make Build & Check's audit step fail, one entry per
 * vulnerable package that carries an advisory of its own.
 */
export function blockingFindings({ production, all, lockfile }) {
  const productionMap = auditVulnerabilities(production);
  const allMap = auditVulnerabilities(all);
  if (!productionMap || !allMap) return null;
  const findings = new Map();
  const add = (map, tree) => {
    for (const [key, entry] of Object.entries(map)) {
      if (!entry || typeof entry !== 'object') continue;
      const name = safeName(key);
      for (const via of Array.isArray(entry.via) ? entry.via : []) {
        if (!via || typeof via !== 'object') continue;
        const severityText = String(via.severity ?? entry.severity ?? '');
        const severity = SEVERITIES.has(severityText) ? severityText : 'unknown';
        if (tree === 'full' && !BLOCKING_IN_FULL_TREE.has(severity)) continue;
        const finding = findings.get(name) ?? {
          name,
          trees: new Set(),
          advisories: new Map(),
          copies: installedCopies(lockfile, entry.nodes),
          broughtInBy: directDependents(map, key),
        };
        finding.trees.add(tree);
        finding.advisories.set(advisoryId(via), {
          id: advisoryId(via),
          title: oneLine(via.title),
          url: safeUrl(via.url),
          severity,
          range: oneLine(via.range ?? entry.range ?? '', 120),
        });
        findings.set(name, finding);
      }
    }
  };
  add(productionMap, 'production');
  add(allMap, 'full');
  return [...findings.values()]
    .map((finding) => ({
      ...finding,
      trees: [...finding.trees].sort(),
      advisories: [...finding.advisories.values()].sort((a, b) => (
        SEVERITY_ORDER.indexOf(a.severity) - SEVERITY_ORDER.indexOf(b.severity) || a.id.localeCompare(b.id)
      )),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export function findingsFingerprint(findings) {
  return [...new Set(findings.flatMap((finding) => finding.advisories.map((advisory) => `${finding.name}:${advisory.id}`)))]
    .sort()
    .join(',');
}

function list(items) {
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`;
}

function versionParts(version) {
  return version.split('.').map((part) => Number.parseInt(part, 10) || 0);
}

/**
 * The first version every advisory leaves alone, when each range ends below a
 * version ("<8.1.0"). npm's own fixAvailable is left out: it can name a
 * downgrade of a parent (`npm audit fix --force`), which is no fix here.
 */
export function patchedVersion(advisories) {
  const bounds = advisories.map((advisory) => advisory.range.match(/<\s*(\d+(?:\.\d+){0,2})\s*$/u)?.[1] ?? null);
  if (!bounds.length || bounds.some((bound) => bound === null)) return null;
  return bounds.reduce((highest, bound) => {
    const [a, b] = [versionParts(highest), versionParts(bound)];
    for (let index = 0; index < 3; index += 1) {
      if ((a[index] ?? 0) !== (b[index] ?? 0)) return (b[index] ?? 0) > (a[index] ?? 0) ? bound : highest;
    }
    return highest;
  });
}

/** The issue's text: what fails, what it blocks, and how such a fix has landed before. */
export function issueBody({ findings, sha = '', runUrl = '', checkedAt = '' }) {
  const lines = [
    `The scheduled audit of \`main\`${sha ? ` at ${sha}` : ''}${checkedAt ? ` on ${checkedAt}` : ''} fails the same check that Build & Check runs, "Dependency advisories stay at zero" (\`.github/workflows/site-check.yml\`). That step allows no advisory at any severity in the production dependencies and none rated high or critical in the full tree.${runUrl ? ` Run: ${runUrl}` : ''}`,
    '',
    '## What the audit finds',
    '',
  ];
  // Package names go in code spans, and so does any @name in an advisory's
  // title, so that a scoped package never reads as a GitHub mention. The
  // rest of a title is escaped, so it opens no link, image, code span or HTML
  // (an HTML comment there could pass for the fingerprint line).
  const code = (text) => `\`${oneLine(text).replace(/`/gu, "'")}\``;
  const escape = (text) => text.replace(/[\\`[\]]/gu, '\\$&').replace(/</gu, '&lt;').replace(/>/gu, '&gt;');
  const quiet = (text) => oneLine(text).split(/(@[\w./-]+)/u)
    .map((part, index) => (index % 2 ? code(part) : escape(part)))
    .join('');
  for (const finding of findings) {
    const where = finding.trees.includes('production') ? 'a production dependency' : 'a development dependency';
    const copies = finding.copies.length
      ? list(finding.copies.map((copy) => (copy.parent ? `${copy.version} (under ${code(copy.parent)})` : copy.version)))
      : 'not found in the lockfile';
    lines.push(`- **${code(finding.name)}**, ${where}. Installed: ${copies}.`);
    if (finding.broughtInBy.length && !(finding.broughtInBy.length === 1 && finding.broughtInBy[0] === finding.name)) {
      lines.push(`  Brought in by ${list(finding.broughtInBy.map(code))}.`);
    }
    for (const advisory of finding.advisories) {
      const link = advisory.url ? `[${advisory.id}](${advisory.url})` : advisory.id;
      lines.push(`  - ${link}, ${advisory.severity}${advisory.range ? `, affects ${code(advisory.range)}` : ''}${advisory.title ? `: ${quiet(advisory.title)}` : ''}`);
    }
    const patched = patchedVersion(finding.advisories);
    if (patched) lines.push(`  Patched in ${code(finding.name)} ${patched} and later.`);
  }
  lines.push(
    '',
    '## What it blocks',
    '',
    'Until it is fixed, Build & Check fails on every pull request, and on the Daily Sky run\'s own pull request for the next edition, so that edition will not land on its own.',
    '',
    '## How it has been fixed before',
    '',
    'Pin the patched version (an `overrides` entry in `package.json`, as the file already does for other advisories) and update `package-lock.json`. The lockfile is part of the daily publication record\'s generator digest (`scripts/daily-publication-files.ts`), so a lockfile change does not pass the build on its own: it has to arrive with the day\'s publication record rebuilt on it (`npm run editorial:daily:build`, which changes only `generatorSha256`), that is, together with an edition. zodiacs-org/site#1326 (the `ws` advisory, 2026-12-02) and zodiacs-org/site#1394 (the `css-what` advisories, 2026-12-10) are the worked examples. Landing an edition by hand is Dias\'s decision.',
    '',
    'This workflow fixes nothing and starts no publishing. It closes this issue when the audit of `main` is clean again.',
    '',
    `<!-- ${FINGERPRINT_MARKER}: ${findingsFingerprint(findings)} -->`,
  );
  return `${lines.join('\n')}\n`;
}

/** clean, findings or unreadable, from the gate's own outcome and the two reports. */
export function auditState({ gate, findings }) {
  if (gate === 'success') return 'clean';
  if (gate !== 'failure') throw new Error(`--gate must be success or failure, received ${String(gate)}`);
  return findings && findings.length ? 'findings' : 'unreadable';
}

function argument(argv, name, fallback = undefined) {
  const index = argv.indexOf(name);
  if (index < 0) {
    if (fallback !== undefined) return fallback;
    throw new Error(`missing ${name}`);
  }
  return argv[index + 1];
}

async function readJson(path) {
  try {
    return JSON.parse(await readFile(path, 'utf8'));
  } catch {
    return null;
  }
}

export async function main(argv = process.argv.slice(2), log = console.log) {
  const gate = argument(argv, '--gate');
  const [production, all, lockfile] = await Promise.all([
    readJson(argument(argv, '--production')),
    readJson(argument(argv, '--all')),
    readJson(argument(argv, '--lockfile', 'package-lock.json')),
  ]);
  const findings = blockingFindings({ production, all, lockfile });
  const state = auditState({ gate, findings });
  const fingerprint = state === 'findings' ? findingsFingerprint(findings) : '';
  if (!FINGERPRINT_TEXT.test(fingerprint)) throw new Error('the fingerprint holds characters it should not');
  await writeFile(argument(argv, '--fingerprint-out'), fingerprint ? `${fingerprint}\n` : '');
  if (state === 'findings') {
    await writeFile(argument(argv, '--out'), issueBody({
      findings,
      sha: argument(argv, '--sha', ''),
      runUrl: argument(argv, '--run-url', ''),
      checkedAt: argument(argv, '--checked-at', ''),
    }));
  }
  log(state);
  return state;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    await main();
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  }
}
