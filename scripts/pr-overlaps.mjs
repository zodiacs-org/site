#!/usr/bin/env node
/**
 * Which open pull requests change the same files as this branch. It reads GitHub through `gh api`
 * (REST only), so it works the same in a cloud session and on a laptop. The open
 * pull requests are the shared task board (AGENTS.md); before this,
 * the board at /workspace/orchestra existed on one machine only.
 *
 *   node scripts/pr-overlaps.mjs                 # this branch's changes against origin/main
 *   node scripts/pr-overlaps.mjs --files a b     # these paths instead
 *   node scripts/pr-overlaps.mjs --hot           # files that three or more open PRs change
 *
 * It only reads. It posts nothing and changes no pull request.
 */
import { execFileSync } from 'node:child_process';

const REPO = process.env.PR_OVERLAPS_REPO || 'zodiacs-org/site';

// Files that every job tends to touch and that clash by design: each pins the
// latest main, so whichever pull request merges first makes the others refresh.
export const REFRESH_ON_MAIN_MOVE = [
  'docs/acceptance/phase1/screenshots/',
  '.github/phase1-scope-allowance.json',
];

function gh(path) {
  return JSON.parse(execFileSync('gh', ['api', path], {
    encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'],
  }));
}

function pages(path) {
  const out = [];
  for (let page = 1; page < 50; page += 1) {
    const sep = path.includes('?') ? '&' : '?';
    const batch = gh(`${path}${sep}per_page=100&page=${page}`);
    out.push(...batch);
    if (batch.length < 100) break;
  }
  return out;
}

export function overlaps(mine, others) {
  const set = new Set(mine);
  return others
    .map((pr) => ({ ...pr, shared: pr.files.filter((file) => set.has(file)) }))
    .filter((pr) => pr.shared.length)
    .sort((a, b) => b.shared.length - a.shared.length);
}

export function hotFiles(prs, threshold = 3) {
  const count = new Map();
  for (const pr of prs) for (const file of pr.files) count.set(file, [...(count.get(file) ?? []), pr.number]);
  return [...count].filter(([, numbers]) => numbers.length >= threshold).sort((a, b) => b[1].length - a[1].length);
}

export const refreshOnMainMove = (file) => REFRESH_ON_MAIN_MOVE.some((prefix) => file.startsWith(prefix));

function localChanges() {
  execFileSync('git', ['fetch', '-q', 'origin', 'main']);
  const base = execFileSync('git', ['merge-base', 'origin/main', 'HEAD'], { encoding: 'utf8' }).trim();
  const out = execFileSync('git', ['diff', '--name-only', base], { encoding: 'utf8' });
  return out.split('\n').filter(Boolean);
}

function main() {
  const args = process.argv.slice(2);
  const branch = execFileSync('git', ['rev-parse', '--abbrev-ref', 'HEAD'], { encoding: 'utf8' }).trim();
  const open = pages(`repos/${REPO}/pulls?state=open`)
    .filter((pr) => !pr.head.ref.startsWith('dependabot/') && !pr.head.ref.startsWith('publish/'));
  const skipped = [];
  const prs = open.flatMap((pr) => {
    let files;
    for (let attempt = 0; attempt < 2 && !files; attempt += 1) {
      try {
        files = pages(`repos/${REPO}/pulls/${pr.number}/files`).map((file) => file.filename);
      } catch {
        // GitHub sometimes refuses a large diff under load; try once more, then report it.
      }
    }
    if (!files) {
      skipped.push(pr.number);
      return [];
    }
    return [{ number: pr.number, branch: pr.head.ref, title: pr.title, updated: pr.updated_at.slice(0, 10), files }];
  });
  process.on('exit', () => {
    if (skipped.length) console.log(`\nGitHub would not list the files of #${skipped.join(', #')}; check those by hand.`);
  });

  if (args.includes('--hot')) {
    const hot = hotFiles(prs);
    console.log(hot.length ? 'Files that three or more open pull requests change:' : 'No file is changed by three or more open pull requests.');
    for (const [file, numbers] of hot) console.log(`  ${file}  (#${numbers.join(', #')})`);
    return;
  }

  const filesAt = args.indexOf('--files');
  const mine = filesAt >= 0 ? args.slice(filesAt + 1) : localChanges();
  if (!mine.length) {
    console.log('This branch changes nothing yet. Pass --files to check the paths you plan to edit.');
    return;
  }
  const found = overlaps(mine, prs.filter((pr) => pr.branch !== branch));
  if (!found.length) {
    console.log(`No other open pull request changes any of these ${mine.length} file(s).`);
    return;
  }
  console.log(`${found.length} open pull request(s) change files this work also changes:`);
  for (const pr of found) {
    console.log(`\n#${pr.number}  ${pr.title}\n  branch ${pr.branch}, updated ${pr.updated}`);
    for (const file of pr.shared) {
      console.log(`  ${file}${refreshOnMainMove(file) ? '  (refreshed after each merge to main, expected)' : ''}`);
    }
  }
  const real = found.filter((pr) => pr.shared.some((file) => !refreshOnMainMove(file)));
  if (real.length) {
    console.log('\nSay so in both pull requests and agree which merges first before editing the shared files above (AGENTS.md).');
    process.exitCode = 1;
  }
}

if (import.meta.url === `file://${process.argv[1]}`) main();
