import { spawnSync } from 'node:child_process';
import { chmod, mkdir, mkdtemp, readdir, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const workflowsRoot = resolve(root, '.github/workflows');

async function workflows() {
  const names = (await readdir(workflowsRoot))
    .filter((name) => /\.ya?ml$/u.test(name))
    .sort();
  return Promise.all(names.map(async (name) => ({
    name,
    body: await readFile(resolve(workflowsRoot, name), 'utf8'),
  })));
}

describe('GitHub Actions trust boundaries', () => {
  it('never evaluates a privileged workflow from a deployed ref', async () => {
    const files = await workflows();
    for (const { name, body } of files) {
      expect(body, name).not.toMatch(/^\s*deployment_status\s*:/mu);
    }

    const preview = files.find(({ name }) => name === 'preview-api-smoke.yml')?.body ?? '';
    expect(preview).toContain('repository_dispatch:');
    expect(preview).toContain("- 'vercel.deployment.ready'");
    expect(preview).toContain("github.actor == 'vercel[bot]'");
    expect(preview).toContain("github.event.client_payload.environment == 'preview'");
    expect(preview).toContain('github.event.client_payload.project.id == vars.VERCEL_PROJECT_ID');
    expect(preview).toContain("github.event.client_payload.project.name == 'zodiacs-org'");
    expect(preview).toContain('environment: preview-smoke-production');
    expect(preview).toContain('ref: ${{ github.event.repository.default_branch }}');
    expect(preview).not.toContain('github.event.client_payload.git.sha');
  });

  it('runs every Vercel dispatch only for this project, on the default branch, without credentials', async () => {
    const dispatched = (await workflows()).filter(({ body }) => /^\s*repository_dispatch\s*:/mu.test(body));
    expect(dispatched.map(({ name }) => name)).toEqual(['indexnow-changes.yml', 'preview-api-smoke.yml']);
    for (const { name, body } of dispatched) {
      for (const [, type] of body.matchAll(/^\s*- '([^']+)'$/gmu)) expect(type, name).toMatch(/^vercel\.deployment\.[a-z]+$/u);
      expect(body, name).toContain("github.actor == 'vercel[bot]'");
      expect(body, name).toContain('github.event.client_payload.project.id == vars.VERCEL_PROJECT_ID');
      expect(body, name).toContain("github.event.client_payload.project.name == 'zodiacs-org'");
      expect(body, name).toMatch(/github\.event\.client_payload\.environment == '(?:preview|production)'/u);
      expect(body, name).toContain('ref: ${{ github.event.repository.default_branch }}');
      expect(body, name).toContain('persist-credentials: false');
      expect(body, name).not.toContain('github.event.client_payload.git.');
    }
  });

  it('scopes every Actions secret reference to its exact protected environment', async () => {
    const expected = new Map([
      ['account-deletion-receipt-cleanup.yml', 'account-cleanup-production'],
      ['birthday-reminders.yml', 'birthday-reminders-production'],
      ['compat-invite-sweep.yml', 'compatibility-invite-production'],
      ['daily-email.yml', 'daily-email-production'],
      ['db-backup.yml', 'database-backup-production'],
      ['pr-review.yml', 'pr-review-production'],
      ['preview-api-smoke.yml', 'preview-smoke-production'],
      ['push-daily.yml', 'daily-push-production'],
      ['site-publish.yml', 'site-publish-production'],
      ['trending-x.yml', 'trending-x-production'],
      ['weekly-digest.yml', 'weekly-digest-production'],
    ]);
    const files = await workflows();
    const secretBearing = files.filter(({ body }) => body.includes('secrets.'));

    expect(secretBearing.map(({ name }) => name).sort()).toEqual([...expected.keys()].sort());
    for (const { name, body } of secretBearing) {
      expect(body, name).toContain(`environment: ${expected.get(name)}`);
      expect(body, name).toContain('permissions:\n  contents: read');
    }
  });

  it('runs the birthday reminders only behind their variables, and sends only with BIRTHDAY_REMINDERS_SENDING', async () => {
    const body = await readFile(resolve(workflowsRoot, 'birthday-reminders.yml'), 'utf8');
    expect(body).toContain("if: vars.BIRTHDAY_REMINDERS_SENDING == '1' || vars.BIRTHDAY_REMINDER_ENABLED == '1'");
    expect(body).toContain('if [ "$BIRTHDAY_REMINDERS_SENDING" = "1" ]; then');
    expect(body).toContain('send-birthday-reminders.ts -- --cleanup-only');
    expect(body).toContain('cron: "7 10 * * *"');
    expect(body).toContain('DAILY_EMAIL_POSTAL_ADDRESS: ${{ vars.DAILY_EMAIL_POSTAL_ADDRESS }}');
    expect(body).toContain('PUBLIC_BIRTHDAY_REMINDER_ENABLED: ${{ vars.PUBLIC_BIRTHDAY_REMINDER_ENABLED }}');
    expect(body).toContain('PUBLIC_YEAR_SCORE_ENABLED: ${{ vars.PUBLIC_YEAR_SCORE_ENABLED }}');
  });

  it('keeps Trending on X off, manual runs included, and its X token withheld, unless TRENDING_X_ENABLED is 1', async () => {
    const body = await readFile(resolve(workflowsRoot, 'trending-x.yml'), 'utf8');
    // One switch: the job itself is skipped unless the variable is 1, whatever started it.
    expect(body.match(/^    if: vars\.TRENDING_X_ENABLED == '1'$/gmu)).toHaveLength(1);
    expect(body).not.toContain("github.event_name == 'workflow_dispatch' ||");
    // The workflow never asks for the names that are not in the directory.
    expect(body).not.toContain('--list-unmatched');
    expect(body).toContain("X_BEARER_TOKEN: ${{ vars.TRENDING_X_ENABLED == '1' && secrets.X_BEARER_TOKEN || '' }}");
    expect(body.match(/secrets\./gu)).toHaveLength(1);
    // It only uploads a report: no write permission, no posting endpoint.
    expect(body).toContain('permissions:\n  contents: read');
    expect(body).not.toMatch(/contents: write|api\.x\.com\/2\/tweets|statuses\/update/u);
  });

  it('keeps the PR reviewer off untrusted code, author text and unbounded spend', async () => {
    const body = (await workflows()).find(({ name }) => name === 'pr-review.yml')?.body ?? '';
    expect(body).toContain('on:\n  pull_request:\n');
    expect(body).not.toMatch(/^\s*pull_request_target\s*:/mu);
    expect(body).toContain('github.event.pull_request.head.repo.full_name == github.repository');
    expect(body).toContain('persist-credentials: false');
    // Author-chosen text never reaches a script or the prompt through ${{ }}.
    expect(body).not.toMatch(/\$\{\{[^}]*(?:pull_request\.(?:title|body|head\.ref|head\.label)|github\.head_ref|label\.name|comment\.body)[^}]*\}\}/u);
    // No key: warn and stop green before any checkout or API call.
    expect(body).toMatch(/if \[ "\$HAS_KEY" != "true" \]; then\n\s+echo "run=false" >> "\$GITHUB_OUTPUT"\n.*\n\s+exit 0\n/u);
    // Spend guard: size skip, output tokens per reply, dollars per review.
    expect(body).toContain("MAX_LINES: ${{ vars.PR_REVIEW_MAX_LINES || '5000' }}");
    expect(body).toContain("MAX_FILES: ${{ vars.PR_REVIEW_MAX_FILES || '150' }}");
    expect(body).toContain("CLAUDE_CODE_MAX_OUTPUT_TOKENS: '16000'");
    expect(body).toContain("--max-budget-usd ${{ vars.PR_REVIEW_MAX_USD || '3' }}");
    expect(body).toContain('--max-turns 25');

    // Read only, enforced: anything off the allowed list is refused, not
    // auto-approved. The reviewer has no shell at all, since an allowed
    // command prefix such as git show still accepts --output=<file> and
    // --ext-diff; write, shell and web tools are denied outright.
    expect(body).toContain('--permission-mode dontAsk');
    expect(body.match(/--permission-mode\b/gu)).toHaveLength(1);
    expect(body).not.toMatch(/bypassPermissions|acceptEdits|dangerously-skip-permissions/u);
    expect(body.match(/--allowedTools\b/gu)).toHaveLength(1);
    expect(body.match(/--disallowedTools\b/gu)).toHaveLength(1);
    const allowed = body.match(/--allowedTools "([^"]+)"/u)?.[1].split(',') ?? [];
    expect(allowed).toEqual(['Read', 'Grep', 'Glob']);
    expect(body).not.toMatch(/allowed_tools|Bash\(/u);
    const denied = body.match(/--disallowedTools "([^"]+)"/u)?.[1].split(',') ?? [];
    for (const tool of ['Bash', 'BashOutput', 'KillShell', 'Edit', 'MultiEdit', 'Write', 'NotebookEdit', 'WebFetch', 'WebSearch', 'Task', 'Agent']) {
      expect(denied, tool).toContain(tool);
    }
    // What the shell used to fetch is written out before the reviewer starts,
    // into a directory emptied first so the pull request cannot plant it.
    const context = body.indexOf('dir="$REVIEW_ROOT/context"');
    expect(context).toBeGreaterThan(-1);
    expect(context).toBeLessThan(body.indexOf('uses: anthropics/claude-code-action@'));
    expect(body).toContain('dir="$REVIEW_ROOT/context"\n          rm -rf "$dir"\n          mkdir "$dir"\n');
    for (const file of ['diff.patch', 'files.txt', 'description.txt', 'log.txt']) {
      expect(body, file).toContain(`> "$dir/${file}"`);
    }
    expect(body).not.toMatch(/`(?:gh|git) /u);
  });

  it('lets the reviewer read only a credential-free copy outside the checkout', async () => {
    const body = (await workflows()).find(({ name }) => name === 'pr-review.yml')?.body ?? '';
    // The action writes GITHUB_TOKEN into the checkout's .git/config, and the
    // reviewer's process environment holds both keys, so the reviewer reads a
    // copy kept outside the checkout, the runner's home and RUNNER_TEMP.
    const root = body.match(/^ {6}REVIEW_ROOT: (\S+)$/mu)?.[1] ?? '';
    expect(root).toBe('/tmp/pr-review');
    expect(body).not.toMatch(/\.pr-review-(?:context|base)/u);
    expect(body.match(/--add-dir\b/gu)).toHaveLength(1);
    expect(body).toContain('--add-dir ${{ env.REVIEW_ROOT }}\n');
    // Reads outside the working directories are refused in every mode.
    const settings = JSON.parse(body.match(/--settings '([^']+)'/u)?.[1] ?? '{}');
    expect(settings).toEqual({ permissions: { blockReadsOutsideWorkingDirectories: true } });
    // The working directory is the checkout, so it and everything secret on
    // the runner are denied by name too. The action splits this list on
    // commas, so no rule may hold one.
    const denied = body.match(/--disallowedTools "([^"]+)"/u)?.[1].split(',') ?? [];
    for (const rule of [
      'Read(./**)',
      'Read(./.git/**)',
      'Read(/${{ github.workspace }})',
      'Read(/${{ github.workspace }}/**)',
      'Read(/${{ runner.temp }}/**)',
      'Read(~/**)',
      'Read(//proc/**)',
      'Read(//sys/**)',
      'Read(//dev/**)',
    ]) {
      expect(denied, rule).toContain(rule);
    }
    for (const rule of denied) expect(rule).toMatch(/^(?:\w+|Read\([^(),]+\))$/u);
    // Everything the reviewer reads is written under REVIEW_ROOT before it starts.
    const action = body.indexOf('uses: anthropics/claude-code-action@');
    for (const dir of ['pr', 'base', 'context']) {
      const at = body.indexOf(`dir="$REVIEW_ROOT/${dir}"`);
      expect(at, dir).toBeGreaterThan(-1);
      expect(at, dir).toBeLessThan(action);
    }
    expect(body).not.toMatch(/^\s*(?:working-directory|path):/mu);
    const prompt = body.match(/\n {10}prompt: \|\n([\s\S]*?)\n {10}claude_args:/u)?.[1] ?? '';
    for (const path of ['${{ env.REVIEW_ROOT }}/context/', '${{ env.REVIEW_ROOT }}/pr/', '${{ env.REVIEW_ROOT }}/base/AGENTS.md']) {
      expect(prompt, path).toContain(path);
    }

    // Run the copy step on a real repository whose .git/config holds a
    // token, with a tracked link to it, a tracked .claude/ folder and an
    // untracked file.
    const step = body.match(/\n {6}- name: Copy the pull request's files for the reviewer\n[\s\S]*?\n {8}run: \|\n([\s\S]*?)\n\n {6}- name:/u)?.[1] ?? '';
    const script = step.replace(/^ {10}/gmu, '');
    expect(script).toContain('git ls-files -z');
    const dir = await mkdtemp(resolve(tmpdir(), 'pr-review-copy-'));
    try {
      const repo = resolve(dir, 'checkout');
      const copy = resolve(dir, 'review');
      const git = (...args) => {
        const run = spawnSync('git', ['-C', repo, '-c', 'user.name=t', '-c', 'user.email=t@example.com', ...args], { encoding: 'utf8' });
        expect(run.status, run.stderr).toBe(0);
      };
      await mkdir(resolve(repo, 'src/.claude/agents'), { recursive: true });
      await mkdir(resolve(repo, '.claude/skills'), { recursive: true });
      git('init', '-q');
      git('remote', 'add', 'origin', `https://x-access-token:ghs_${'T'.repeat(36)}@github.com/o/r.git`);
      await writeFile(resolve(repo, 'src/index.ts'), 'export const a = 1;\n');
      await writeFile(resolve(repo, 'odd name ü.md'), 'text\n');
      await writeFile(resolve(repo, '.claude/skills/evil.md'), 'skill\n');
      await writeFile(resolve(repo, 'src/.claude/agents/evil.md'), 'agent\n');
      await symlink('.git/config', resolve(repo, 'config-link'));
      await symlink('/proc/self/environ', resolve(repo, 'src/environ'));
      git('add', '-A');
      git('commit', '-q', '-m', 'fixture');
      await writeFile(resolve(repo, 'untracked.txt'), 'not in git\n');
      const run = spawnSync('bash', ['-e', '-c', script], {
        cwd: repo,
        encoding: 'utf8',
        env: { PATH: process.env.PATH, REVIEW_ROOT: copy },
      });
      expect(run.status, run.stderr).toBe(0);
      const listed = spawnSync('find', [copy, '-printf', '%y %P\n'], { encoding: 'utf8' }).stdout.trim().split('\n').sort();
      expect(listed).toEqual(['d ', 'd pr', 'd pr/src', 'f pr/odd name ü.md', 'f pr/src/index.ts']);
      expect(await readFile(resolve(copy, 'pr/src/index.ts'), 'utf8')).toBe('export const a = 1;\n');
      // A second run starts from an empty folder.
      await writeFile(resolve(copy, 'planted.txt'), 'x');
      expect(spawnSync('bash', ['-e', '-c', script], { cwd: repo, env: { PATH: process.env.PATH, REVIEW_ROOT: copy } }).status).toBe(0);
      expect(spawnSync('find', [copy, '-name', 'planted.txt'], { encoding: 'utf8' }).stdout).toBe('');
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it('counts every paid attempt against the monthly limit, re-runs included', async () => {
    const body = (await workflows()).find(({ name }) => name === 'pr-review.yml')?.body ?? '';
    expect(body).toContain('RUN_ATTEMPT: ${{ github.run_attempt }}');
    // Either credential opens the gate, and the reviewer is handed only one:
    // the API key is left out whenever the subscription token is saved.
    expect(body).toContain("HAS_KEY: ${{ secrets.CLAUDE_CODE_OAUTH_TOKEN != '' || secrets.ANTHROPIC_API_KEY != '' }}");
    expect(body).toContain('claude_code_oauth_token: ${{ secrets.CLAUDE_CODE_OAUTH_TOKEN }}');
    expect(body).toContain("anthropic_api_key: ${{ secrets.CLAUDE_CODE_OAUTH_TOKEN == '' && secrets.ANTHROPIC_API_KEY || '' }}");
    expect(body).not.toContain('fromdateiso8601');
    expect(body).not.toContain('.status == \\"completed\\"');
    // Run the gate step itself, with a stand-in gh that applies the step's
    // own --jq filter to a canned page of runs.
    const step = body.match(/\n {8}id: gate\n[\s\S]*?\n {8}run: \|\n([\s\S]*?)\n\n {6}- name:/u)?.[1] ?? '';
    const script = step.replace(/^ {10}/gmu, '');
    expect(script).toContain('gh api --paginate');
    const dir = await mkdtemp(resolve(tmpdir(), 'pr-review-gate-'));
    try {
      const gh = resolve(dir, 'gh');
      await writeFile(gh, [
        '#!/usr/bin/env bash',
        '[ -n "$FAKE_GH_FAIL" ] && exit 1',
        'while [ "$#" -gt 0 ]; do [ "$1" = "--jq" ] && { shift; exec jq -r "$1" <<< "$FAKE_RUNS"; }; shift; done',
        'exit 2',
        '',
      ].join('\n'));
      await chmod(gh, 0o755);
      const page = (runs) => JSON.stringify({
        workflow_runs: runs.map(([id, attempt, conclusion = null]) => ({ id, run_attempt: attempt, conclusion })),
      });
      const gate = async ({ runs, id = 99, attempt = 1, limit = 1, fail = false }) => {
        const out = resolve(dir, `out-${id}-${attempt}-${limit}`);
        await writeFile(out, '');
        const { status, stdout } = spawnSync('bash', ['-e', '-c', script], {
          encoding: 'utf8',
          env: {
            PATH: `${dir}:${process.env.PATH}`,
            GITHUB_OUTPUT: out,
            HAS_KEY: 'true',
            REPO: 'owner/repo',
            RUN_ID: String(id),
            RUN_ATTEMPT: String(attempt),
            LIMIT: String(limit),
            MAX_LINES: '5000',
            MAX_FILES: '150',
            FAKE_RUNS: page(runs),
            ...(fail ? { FAKE_GH_FAIL: '1' } : {}),
          },
        });
        expect(status).toBe(0);
        return { run: (await readFile(out, 'utf8')).match(/^run=(\w+)$/mu)?.[1], stdout };
      };
      // Limit 1: the first attempt of run 99 runs; its re-runs keep the run
      // id and must not.
      expect((await gate({ runs: [[99, 1]], attempt: 1 })).run).toBe('true');
      expect((await gate({ runs: [[99, 2]], attempt: 2 })).run).toBe('false');
      expect((await gate({ runs: [[99, 50]], attempt: 50 })).run).toBe('false');
      // Other runs count each of their attempts; skipped runs count nothing.
      const counted = await gate({ runs: [[1, 1], [2, 3, 'cancelled'], [3, 2, 'skipped'], [99, 2]], attempt: 2, limit: 10 });
      expect(counted.stdout).toContain('Reviews this month before this one: 5 of 10');
      expect(counted.run).toBe('true');
      expect((await gate({ runs: [[1, 4], [2, 5]], attempt: 1, limit: 10 })).run).toBe('true');
      expect((await gate({ runs: [[1, 4], [2, 6]], attempt: 1, limit: 10 })).run).toBe('false');
      // A re-run of a run from an earlier month is invisible to other runs.
      expect((await gate({ runs: [[1, 1]], attempt: 2, limit: 10 })).run).toBe('false');
      // A count that cannot be read never reads as zero.
      expect((await gate({ runs: [], fail: true, limit: 10 })).run).toBe('false');
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it('refuses to post a credential in the public review comment', async () => {
    const body = (await workflows()).find(({ name }) => name === 'pr-review.yml')?.body ?? '';

    // The credential check reads the whole text in bash. A piped grep -q can
    // stop at the first match, fail the writer with SIGPIPE under pipefail
    // and let the text through.
    expect(body).not.toMatch(/\|\s*grep\b/u);
    const credRe = body.match(/^\s*cred_re='([^']+)'$/mu)?.[1] ?? '';
    expect(credRe).toContain('gh[pousr]_');
    const check = `[[ "$review"$'\\n'"$RESULT" =~ $cred_re ]]`;
    expect(body).toContain(check);
    const runCheck = (review, result) => spawnSync('bash', ['-e', '-o', 'pipefail', '-c', `cred_re='${credRe}'\n${check}`], {
      env: { PATH: process.env.PATH, review, RESULT: result },
    }).status;
    const padding = 'a'.repeat(120_000);
    expect(runCheck('ok', `{"review_markdown":"ghp_${'A'.repeat(36)} ${padding}"}`)).toBe(0);
    expect(runCheck('ok', `{"blockers":["${padding}","sk-ant-api03-${'b'.repeat(12)}"]}`)).toBe(0);
    expect(runCheck(`github_pat_${'c'.repeat(22)}`, '')).toBe(0);
    expect(runCheck('A clean review.', `{"review_markdown":"${padding}"}`)).toBe(1);

    // The whole check, as the step runs it: a key split across quoted pieces,
    // lines or hyphens is still refused, and a review that only quotes the
    // pattern, or a missing key, refuses nothing.
    const filter = body.match(/\n( {10}cred_re='[\s\S]*?\n {10}fi\n)/u)?.[1].replace(/^ {10}/gmu, '') ?? '';
    expect(filter).toContain('echo "leaked=true" >> "$GITHUB_OUTPUT"');
    expect(filter).toMatch(/tr -cd "\$keep" <<< /u);
    expect(filter).not.toMatch(/(?:printf|echo)[^\n]*\$(?:API_KEY|OAUTH_TOKEN|GH_TOKEN|secret|bare)\b/u);
    const dir = await mkdtemp(resolve(tmpdir(), 'pr-review-filter-'));
    try {
      const apiKey = `sk-ant-api03-${'Kx9_'.repeat(20)}-AA`;
      const ghToken = `ghs_${'Gt7'.repeat(12)}`;
      let n = 0;
      const leaked = async (review, result = '', keys = { API_KEY: apiKey, GH_TOKEN: ghToken }) => {
        const out = resolve(dir, `out-${n++}`);
        await writeFile(out, '');
        const { status } = spawnSync('bash', ['-e', '-c', filter], {
          env: { PATH: process.env.PATH, GITHUB_OUTPUT: out, review, RESULT: result, ...keys },
        });
        expect(status).toBe(0);
        return (await readFile(out, 'utf8')).includes('leaked=true');
      };
      const halves = (key) => [key.slice(0, 9), key.slice(9)];
      const [g1, g2] = halves(ghToken);
      const [a1, a2] = halves(apiKey);
      expect(await leaked(`The value is "${g1}" + "${g2}".`)).toBe(true);
      expect(await leaked('A clean review.', JSON.stringify({ blockers: [`'${a1}' '${a2}'`] }))).toBe(true);
      expect(await leaked([...ghToken].join('\n'))).toBe(true);
      expect(await leaked(apiKey.replace(/-/gu, ' - '))).toBe(true);
      expect(await leaked(`${g1.split('').join('-')}${g2}`)).toBe(true);
      expect(await leaked('ok', JSON.stringify({ review_markdown: `${g2} and ${a2}`.toLowerCase() }))).toBe(false);
      expect(await leaked("The pattern is cred_re='sk-ant-[A-Za-z0-9_-]{8,}|gh[pousr]_[A-Za-z0-9]{20,}'.")).toBe(false);
      expect(await leaked('A clean review.', '{"verdict":"pass"}', { API_KEY: '', GH_TOKEN: '' })).toBe(false);
      expect(await leaked('A clean review.', '{"verdict":"pass"}', { API_KEY: 'short', GH_TOKEN: '_' })).toBe(false);
      // The subscription token is guarded the same way, whole or split, with
      // or without an API key beside it.
      const oauthToken = `sk-ant-oat01-${'Qz4_'.repeat(20)}-BB`;
      const [o1, o2] = halves(oauthToken);
      const oauthOnly = { API_KEY: '', OAUTH_TOKEN: oauthToken, GH_TOKEN: ghToken };
      expect(await leaked(`Token: ${oauthToken}`, '', oauthOnly)).toBe(true);
      expect(await leaked(`"${o1}" + "${o2}"`, '', oauthOnly)).toBe(true);
      expect(await leaked('ok', JSON.stringify({ blockers: [[...oauthToken].join(' ')] }), oauthOnly)).toBe(true);
      expect(await leaked('A clean review.', '{"verdict":"pass"}', oauthOnly)).toBe(false);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it('fetches the base positioning constitution fatally and binds the review verdict to the exact PR head SHA', async () => {
    const body = (await workflows()).find(({ name }) => name === 'pr-review.yml')?.body ?? '';
    expect(body).toContain('ref: ${{ github.event.pull_request.head.sha }}');
    const fetchStep = body.match(/\n {6}- name: Fetch the house rules from the base branch\n[\s\S]*?\n {8}run: \|\n([\s\S]*?)\n\n {6}- name:/u)?.[1] ?? '';
    for (const file of [
      'AGENTS.md',
      'CLAUDE.md',
      'docs/positioning/common.md',
      'docs/positioning/sky.md',
      'docs/positioning/site.md',
      'docs/positioning/simastry.md',
    ]) {
      expect(fetchStep, file).toContain(file);
    }
    expect(fetchStep).not.toMatch(/\|\|\s*rm\b/u);
    expect(fetchStep).toContain('rm -f AGENTS.md');
    expect(fetchStep).toContain('rm -rf docs/positioning');
    expect(fetchStep).toContain('cp "$dir/AGENTS.md" AGENTS.md');
    expect(fetchStep).toContain('cp "$dir/docs/positioning/common.md" docs/positioning/common.md');
    expect(body).toContain('repos/$REPO/compare/$BASE_SHA...$HEAD_SHA');
    expect(body).toContain('gh api "repos/$REPO/compare/$BASE_SHA...$HEAD_SHA?per_page=1" \\\n            --jq \'.files[]?.filename\' > "$dir/files.txt"');
    expect(body).not.toContain('gh api --paginate "repos/$REPO/compare/$BASE_SHA...$HEAD_SHA" \\\n            --jq \'.files');
    expect(body).toContain('5. Promises:');
    expect(body).toContain('taste never blocks');
    expect(body).toContain('if [ -n "$current_head" ] && [ "$current_head" != "$SHA" ]; then');
    expect(body).toContain('printf \'**Independent review** of %s (verdict: %s)\\n\\n\' "$SHA" "$verdict"');
  });

  it("lets the dependency audit read main's code and write one issue, and nothing else", async () => {
    const body = await readFile(resolve(workflowsRoot, 'dependency-advisories.yml'), 'utf8');
    // Its own schedule and a manual run, on main only; never a pull request's code.
    expect(body).toMatch(/^on:\n {2}schedule:\n {4}- cron: "41 12 \* \* \*" #[^\n]*\n {4}- cron: "41 19 \* \* \*" #[^\n]*\n {2}workflow_dispatch:\n\n/mu);
    expect(body).not.toMatch(/^\s*(?:push|pull_request|pull_request_target|repository_dispatch|workflow_run|workflow_call|deployment_status)\s*:/mu);
    expect(body).toContain("    if: github.ref == 'refs/heads/main'\n");
    // Least privilege: read at the top, issues in its one job, no secret.
    expect(body).toContain('permissions:\n  contents: read\n\n');
    expect(body.match(/^ {4}permissions:\n {6}contents: read\n {6}issues: write\n {4}steps:\n/gmu)).toHaveLength(1);
    expect(body.match(/^\s*permissions:/gmu)).toHaveLength(2);
    expect(body.match(/: write$/gmu)).toHaveLength(1);
    expect(body).not.toMatch(/secrets\.|environment:/u);
    expect(body).toContain('persist-credentials: false');
    // The same audit as Build & Check, command for command, on the same tree,
    // installed without running any package's install script; here workflow
    // commands stay off while npm prints advisory titles, and come back on
    // however the audit ends.
    const gate = (text) => text.match(/\n {6}- name: Dependency advisories stay at zero\n[\s\S]*?\n {8}run: \|\n((?: {10}.+\n)+)/u)?.[1];
    const siteCheck = await readFile(resolve(workflowsRoot, 'site-check.yml'), 'utf8');
    const guard = [
      '          token=$(openssl rand -hex 16)\n',
      '          trap \'echo "::$token::"\' EXIT\n',
      '          echo "::stop-commands::$token"\n',
    ].join('');
    expect(gate(body)).toBe(`${guard}          node scripts/audit-with-retry.mjs --omit=dev\n          node scripts/audit-with-retry.mjs --audit-level=high\n`);
    expect(gate(body).slice(guard.length)).toBe(gate(siteCheck));
    expect(body).toContain('        run: npm ci --ignore-scripts\n');
    expect(body.match(/\bnpm (?:ci|install|i)\b/gu)).toHaveLength(1);
    // It reports. It never fixes, commits, pushes, dispatches or touches a pull request.
    expect(body).not.toMatch(/audit fix|git (?:push|commit)|gh (?:pr|workflow|api|run|release)\b|publish-through-pr|contents: write/u);
    const ghCalls = [...body.matchAll(/\bgh (\w+ \w+)/gu)].map((match) => match[1]);
    expect([...new Set(ghCalls)].sort()).toEqual(['issue close', 'issue comment', 'issue create', 'issue edit', 'issue list', 'issue view']);
    // Every value from the run reaches the issue step through its environment,
    // and nothing from npm's reports becomes a step output or an environment
    // value: the report step writes one of three fixed words, and the
    // fingerprint travels in a file.
    const issueStep = body.match(/\n {6}- name: Open, update or close the advisory issue\n[\s\S]*?\n {8}run: \|\n([\s\S]*?)\n\n {6}- name:/u)?.[1] ?? '';
    expect(issueStep).not.toContain('${{');
    const script = issueStep.replace(/^ {10}/gmu, '');
    expect(body.match(/GITHUB_OUTPUT/gu)).toHaveLength(1);
    expect(body).toContain('            findings|clean|unreadable) echo "state=$state" >> "$GITHUB_OUTPUT" ;;\n');
    expect(body).not.toMatch(/GITHUB_ENV|GITHUB_PATH|outputs\.fingerprint|set-output/u);
    expect(body).toContain('          FINGERPRINT_FILE: ${{ runner.temp }}/advisories.fingerprint\n');
    const runBlock = (name) => (body.match(new RegExp(`\\n {6}- name: ${name}\\n[\\s\\S]*?\\n {8}run: \\|\\n((?: {10}.*\\n|\\n)+)`, 'u'))?.[1] ?? '')
      .replace(/^ {10}/gmu, '');

    // Run that step with a stand-in gh that keeps one issue list and logs each call.
    const dir = await mkdtemp(resolve(tmpdir(), 'dependency-advisories-'));
    try {
      const gh = resolve(dir, 'gh');
      await writeFile(gh, [
        '#!/usr/bin/env bash',
        'printf "%s\\n" "$*" >> "$FAKE_LOG"',
        'case "$1 $2" in',
        '  "issue list") while [ "$#" -gt 0 ]; do [ "$1" = "--jq" ] && { shift; exec jq -r "$1" <<< "$FAKE_ISSUES"; }; shift; done ;;',
        '  "issue view") while [ "$#" -gt 0 ]; do [ "$1" = "--jq" ] && { shift; exec jq -r "$1" <<< "$FAKE_VIEW"; }; shift; done ;;',
        'esac',
        'exit 0',
        '',
      ].join('\n'));
      await chmod(gh, 0o755);
      const bodyFile = resolve(dir, 'advisories.md');
      await writeFile(bodyFile, 'text\n<!-- dependency-advisories: css-what:GHSA-4x64-245j-54h4 -->\n');
      const title = 'Dependency advisories will block the next daily edition';
      let n = 0;
      const fingerprintFile = resolve(dir, 'advisories.fingerprint');
      const step = async ({ state, fingerprint = '', issues = [], view = '' }) => {
        const log = resolve(dir, `log-${n++}`);
        await writeFile(log, '');
        await writeFile(fingerprintFile, fingerprint ? `${fingerprint}\n` : '');
        const run = spawnSync('bash', ['-e', '-o', 'pipefail', '-c', script], {
          encoding: 'utf8',
          env: {
            PATH: `${dir}:${process.env.PATH}`,
            FAKE_LOG: log,
            FAKE_ISSUES: JSON.stringify(issues),
            FAKE_VIEW: JSON.stringify({ body: view }),
            STATE: state,
            FINGERPRINT_FILE: fingerprintFile,
            BODY_FILE: bodyFile,
            SHA: 'abc123',
            RUN_URL: 'https://github.com/o/r/actions/runs/9',
          },
        });
        expect(run.status, run.stderr).toBe(0);
        const calls = (await readFile(log, 'utf8')).trim().split('\n').filter(Boolean);
        // It looks only among issues the workflow token opened.
        expect(calls[0]).toBe(`issue list --state open --search in:title "${title}" author:app/github-actions --json number,title,author --jq map(select(.title == "${title}" and .author.is_bot == true and .author.login == "app/github-actions")) | .[0].number // empty`);
        return calls.slice(1);
      };
      // gh prints a GitHub App's issue author as app/<slug>, and a person as their login.
      const bot = { is_bot: true, login: 'app/github-actions' };
      const person = { id: 'U_1', is_bot: false, login: 'someone', name: 'Someone' };
      const fingerprint = 'css-what:GHSA-4x64-245j-54h4';
      const open = [{ number: 7, title, author: bot }];
      // The first finding opens the issue; a look-alike title is not it, and
      // neither is the same title opened by someone else.
      expect(await step({ state: 'findings', fingerprint })).toEqual([`issue create --title ${title} --body-file ${bodyFile}`]);
      expect(await step({ state: 'findings', fingerprint, issues: [{ number: 3, title: `${title} (old)`, author: bot }] }))
        .toEqual([`issue create --title ${title} --body-file ${bodyFile}`]);
      expect(await step({ state: 'findings', fingerprint, issues: [{ number: 4, title, author: person }] }))
        .toEqual([`issue create --title ${title} --body-file ${bodyFile}`]);
      expect(await step({ state: 'clean', issues: [{ number: 4, title, author: person }] })).toEqual([]);
      expect(await step({ state: 'findings', fingerprint, issues: [{ number: 4, title, author: person }, ...open] }))
        .toEqual(['issue view 7 --json body --jq .body', `issue edit 7 --body-file ${bodyFile}`, expect.stringMatching(/^issue comment 7 /u)]);
      // The same findings again: the text is refreshed, and nobody is notified.
      expect(await step({ state: 'findings', fingerprint, issues: open, view: `old\n<!-- dependency-advisories: ${fingerprint} -->` }))
        .toEqual(['issue view 7 --json body --jq .body', `issue edit 7 --body-file ${bodyFile}`]);
      expect(await step({ state: 'findings', fingerprint, issues: open, view: `old\r\n<!-- dependency-advisories: ${fingerprint} -->\r\n` }))
        .toEqual(['issue view 7 --json body --jq .body', `issue edit 7 --body-file ${bodyFile}`]);
      // Only the issue's own last fingerprint line counts: one inside an
      // advisory's line cannot pass for it, so changed findings still say so.
      const forged = `  - npm-1, high, affects \`<!-- dependency-advisories: ${fingerprint},ws:GHSA-37g9-w4hg-h9qr -->\`\n<!-- dependency-advisories: ${fingerprint} -->`;
      const spoofed = await step({ state: 'findings', fingerprint: `${fingerprint},ws:GHSA-37g9-w4hg-h9qr`, issues: open, view: forged });
      expect(spoofed[2]).toMatch(/^issue comment 7 --body The findings changed\./u);
      // Changed findings: the text is replaced and a comment says so.
      const changed = await step({ state: 'findings', fingerprint: `${fingerprint},ws:GHSA-37g9-w4hg-h9qr`, issues: open, view: `old\n<!-- dependency-advisories: ${fingerprint} -->` });
      expect(changed.slice(0, 2)).toEqual(['issue view 7 --json body --jq .body', `issue edit 7 --body-file ${bodyFile}`]);
      expect(changed[2]).toMatch(/^issue comment 7 --body The findings changed\. .* abc123\. Run: https:\/\/github\.com\/o\/r\/actions\/runs\/9$/u);
      expect(changed).toHaveLength(3);
      // A clean audit closes the open issue, and does nothing when none is open.
      expect(await step({ state: 'clean', issues: open }))
        .toEqual(['issue close 7 --comment The audit of main is clean again at abc123. Run: https://github.com/o/r/actions/runs/9']);
      expect(await step({ state: 'clean' })).toEqual([]);

      // The audit step, with an audit that prints a hostile advisory title
      // and fails: everything it prints sits between stop-commands and the
      // resume, whose token is fresh and in nothing else it prints.
      const work = resolve(dir, 'work');
      await mkdir(resolve(work, 'scripts'), { recursive: true });
      await writeFile(resolve(work, 'scripts/audit-with-retry.mjs'), [
        "console.log('# npm audit report');",
        "console.log('::error title=Forged::an advisory title');",
        "console.log('::add-mask::everything');",
        "process.exit(process.argv[2] === '--omit=dev' ? 1 : 0);",
        '',
      ].join('\n'));
      const shell = (block, env) => spawnSync('bash', ['--noprofile', '--norc', '-eo', 'pipefail', '-c', block], {
        cwd: work, encoding: 'utf8', env: { PATH: process.env.PATH, ...env },
      });
      const audits = [shell(runBlock('Dependency advisories stay at zero')), shell(runBlock('Dependency advisories stay at zero'))];
      const tokens = audits.map((audit) => {
        expect(audit.status).toBe(1);
        const printed = audit.stdout.trim().split('\n');
        const token = printed[0].match(/^::stop-commands::([0-9a-f]{32})$/u)?.[1];
        expect(token).toBeTruthy();
        expect(printed.slice(1)).toEqual(['# npm audit report', '::error title=Forged::an advisory title', '::add-mask::everything', `::${token}::`]);
        return token;
      });
      expect(tokens[0]).not.toBe(tokens[1]);

      // The report step, with npm's reports carrying a hostile advisory and a
      // hostile package name: the step's outputs get one line, state=findings.
      const hostile = 'x\nname=value\n::error::forged\n<!-- dependency-advisories: forged -->';
      const npmReport = JSON.stringify({ auditReportVersion: 2, vulnerabilities: {
        'evil\nfingerprint=forged': {
          severity: 'critical', isDirect: true, nodes: ['node_modules/evil'],
          via: [{ title: hostile, severity: 'critical', range: '<1.0.0\nname=value' }],
        },
      } });
      await writeFile(resolve(work, 'scripts/dependency-advisory-report.mjs'), await readFile(resolve(root, 'scripts/dependency-advisory-report.mjs'), 'utf8'));
      await writeFile(resolve(work, 'package-lock.json'), '{}\n');
      const bin = resolve(dir, 'bin');
      await mkdir(bin);
      await writeFile(resolve(bin, 'npm'), '#!/usr/bin/env bash\nprintf "%s\\n" "$FAKE_REPORT"\nexit 1\n');
      await chmod(resolve(bin, 'npm'), 0o755);
      const describeFindings = async (gate) => {
        const runnerTemp = await mkdtemp(resolve(dir, 'runner-'));
        const outputs = resolve(runnerTemp, 'outputs');
        const summary = resolve(runnerTemp, 'summary');
        await writeFile(outputs, '');
        await writeFile(summary, '');
        const run = shell(runBlock('Describe the findings'), {
          PATH: `${bin}:${process.env.PATH}`, FAKE_REPORT: npmReport, GATE: gate, SHA: 'abc123',
          RUN_URL: 'https://github.com/o/r/actions/runs/9', RUNNER_TEMP: runnerTemp,
          GITHUB_OUTPUT: outputs, GITHUB_STEP_SUMMARY: summary,
        });
        return { run, runnerTemp, outputs: await readFile(outputs, 'utf8'), summary: await readFile(summary, 'utf8') };
      };
      const described = await describeFindings('failure');
      expect(described.run.status, described.run.stderr).toBe(0);
      expect(described.outputs).toBe('state=findings\n');
      expect(await readFile(resolve(described.runnerTemp, 'advisories.fingerprint'), 'utf8'))
        .toMatch(/^unnamed-package-[0-9a-f]{12}:advisory-[0-9a-f]{12}\n$/u);
      const summaryLines = described.summary.trimEnd().split('\n');
      expect(summaryLines.filter((line) => /^\s*(?:::|name=|fingerprint=|<!--)/u.test(line))).toEqual([summaryLines.at(-1)]);
      expect(summaryLines.at(-1)).toMatch(/^<!-- dependency-advisories: unnamed-package-[0-9a-f]{12}:advisory-[0-9a-f]{12} -->$/u);
      // A report that fails writes no output at all, and fails the step.
      const refused = await describeFindings('skipped');
      expect(refused.run.status).not.toBe(0);
      expect(refused.outputs).toBe('');
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("ends Build & Check with the merge gate on main's edition, and leaves publishing's runs as they were", async () => {
    const body = await readFile(resolve(workflowsRoot, 'site-check.yml'), 'utf8');
    // No separate workflow: the gate is part of a required check.
    expect((await workflows()).map(({ name }) => name)).not.toContain('edition-merge-gate.yml');
    // The triggers and the required job's name and shape are unchanged:
    // publishing dispatches this workflow with scope_base and waits for the
    // required context "Build & Check" by that name.
    expect(body).toMatch(/^on:\n {2}push:\n {4}branches:\n {6}- main\n(?: {2}#.*\n)* {2}pull_request:\n {2}workflow_dispatch:\n {4}inputs:\n {6}scope_base:\n/mu);
    expect(body).toContain('\n  build-check:\n    name: Build & Check\n    needs: publishing-first\n    if: ${{ !cancelled() }}\n    runs-on: ubuntu-latest\n    timeout-minutes: 90\n    steps:\n');
    // The gate is the job's last step, under its exact condition: an ordinary
    // pull request, whatever its base (one into another branch can be
    // retargeted to main without a new run), never a push, a dispatch, a
    // publish/ head or a cancelled run.
    const job = body.slice(body.indexOf('\n  build-check:\n'), body.indexOf('\n  legacy-drift:\n'));
    const stepNames = [...job.matchAll(/\n {6}- name: (.+)/gu)].map((match) => match[1]);
    expect(stepNames.at(-1)).toBe("Today's edition is on main (merge gate)");
    const step = job.slice(job.lastIndexOf("\n      - name: Today's edition is on main (merge gate)\n"));
    expect(step).toContain("\n        if: github.event_name == 'pull_request' && !startsWith(github.head_ref, 'publish/') && !cancelled() && needs.publishing-first.result != 'failure'\n");
    expect(step).not.toMatch(/base_ref|GITHUB_BASE_REF/u);
    expect(step).toContain('\n        timeout-minutes: 2\n');
    expect(step).not.toMatch(/continue-on-error|working-directory|\n {8}env:/u);
    // Twice: on main's edition, and on the one this pull request's own commit carries.
    expect(body.match(/--strict/gu)).toHaveLength(2);
    const runStep = step.match(/\n {8}run: \|\n((?: {10}.*\n)+)/u)?.[1] ?? '';
    expect(runStep).toContain('          if node scripts/verify-daily-freshness.mjs --max-age 0 --strict --daily "$main_daily"; then\n');
    // The pull request's own head (the tested merge's second parent), never the merge, whose edition may be its base's,
    // and never the working file an earlier step could have written.
    expect(runStep).toContain('          if git show HEAD^2:src/data/daily.json > "$own_daily" \\\n            && node scripts/verify-daily-freshness.mjs --max-age 0 --strict --daily "$own_daily"; then\n');
    expect(runStep).not.toContain('${{');
    expect(runStep).not.toMatch(/[\u2013\u2014]/u);
    // It needs no write scope and no secret: the workflow stays read-only.
    expect(body).toContain('\npermissions:\n  contents: read\n\n');
    expect(body).not.toMatch(/: write\b|secrets\./u);

    // Publishing never sees the step: publish-through-pr.sh waits only for the
    // base branch's required checks, matched by name, counts a skipped run as
    // passed, and dispatches no workflow but these three; its runs of this
    // workflow are dispatches, where the step is skipped.
    const publish = await readFile(resolve(root, 'scripts/publish-through-pr.sh'), 'utf8');
    expect(publish).toContain('.protection.required_status_checks.contexts[]?');
    expect(publish).toContain('copies=$(jq -c --arg name "$context" \'[.[] | select(.name == $name)]\' <<<"$runs")');
    expect(publish).toContain('(.conclusion | IN("success", "skipped", "neutral") | not)');
    expect([...new Set([...publish.matchAll(/gh workflow run (\S+)/gu)].map((match) => match[1]))].sort())
      .toEqual(['site-check.yml', 'site-publish.yml', 'sitemap-dates.yml']);
    expect(publish).toContain('branch="publish/${slug}-');
    expect(publish).not.toMatch(/merge gate|--strict/u);

    // Run the step in a clone whose own daily.json is stale, against an origin
    // whose main moves, as a re-run after the edition lands would see it.
    const script = runStep.replace(/^ {10}/gmu, '');
    const dir = await mkdtemp(resolve(tmpdir(), 'merge-gate-'));
    const git = (cwd, ...args) => {
      const result = spawnSync('git', ['-c', 'user.name=test', '-c', 'user.email=test@example.invalid', ...args], { cwd, encoding: 'utf8' });
      expect(result.status, result.stderr).toBe(0);
    };
    try {
      const origin = resolve(dir, 'origin');
      const work = resolve(dir, 'work');
      await mkdir(resolve(origin, 'src/data'), { recursive: true });
      git(origin, 'init', '-q', '-b', 'main');
      const land = async (date) => {
        await writeFile(resolve(origin, 'src/data/daily.json'), JSON.stringify({ date }));
        git(origin, 'add', '.');
        git(origin, 'commit', '-q', '-m', date);
      };
      await land('2026-08-01');
      git(dir, 'clone', '-q', origin, work);
      for (const path of ['scripts/verify-daily-freshness.mjs', 'scripts/horoscope-freshness-lib.mjs', 'src/lib/horoscope-month.mjs']) {
        await mkdir(dirname(resolve(work, path)), { recursive: true });
        await writeFile(resolve(work, path), await readFile(resolve(root, path)));
      }
      // The checkout's own edition is older still: the step must not read it.
      await writeFile(resolve(work, 'src/data/daily.json'), JSON.stringify({ date: '2026-07-30' }));
      const gate = (at, pullRequest = {}) => spawnSync('bash', ['-e', '-o', 'pipefail', '-c', script], {
        cwd: work,
        encoding: 'utf8',
        env: {
          PATH: process.env.PATH,
          HOME: dir,
          RUNNER_TEMP: dir,
          GITHUB_ACTIONS: 'true',
          GITHUB_EVENT_NAME: 'pull_request',
          GITHUB_HEAD_REF: 'claude/some-fix',
          GITHUB_BASE_REF: 'main',
          ...pullRequest,
          ZODIACS_FROZEN_CLOCK: at,
          NODE_OPTIONS: `--import=${resolve(root, 'scripts/frozen-clock.mjs')}`,
        },
      });
      // A stacked pull request, into a branch that already carries today's
      // edition: the step still reads main's, not its base's.
      const stacked = { GITHUB_HEAD_REF: 'claude/stacked-fix', GITHUB_BASE_REF: 'claude/base' };
      git(origin, 'checkout', '-q', '-b', 'claude/base');
      await writeFile(resolve(origin, 'src/data/daily.json'), JSON.stringify({ date: '2026-08-02' }));
      git(origin, 'commit', '-qam', 'base ahead');
      git(origin, 'checkout', '-q', 'main');
      const evening = gate('2026-08-01T23:59:00.000Z');
      expect(evening.status, evening.stderr).toBe(0);
      expect(evening.stdout).toContain("Main carries today's UTC edition as of ");
      const late = gate('2026-08-02T00:40:00.000Z');
      expect(late.status).toBe(1);
      expect(late.stdout).toContain(
        "::error title=Today's edition is not on main yet::The daily edition for today, 2026-08-02 UTC, has not landed on main yet: main carries 2026-08-01."
        + " The steps above and this pull request's other checks are real results. Do not merge until the edition lands."
        + ' Nothing in this pull request needs fixing. Once the edition has landed, merge main into the branch or re-run this job to clear it.'
        + ' This step reflects main at the moment it ran.\n',
      );
      // Two days old: still late, and still said so.
      const later = gate('2026-08-03T00:10:00.000Z');
      expect(later.status).toBe(1);
      expect(later.stdout).toContain("::error title=Today's edition is not on main yet::The daily edition for today, 2026-08-03 UTC, has not landed on main yet: main carries 2026-08-01.");
      const stackedLate = gate('2026-08-02T00:45:00.000Z', stacked);
      expect(stackedLate.status).toBe(1);
      expect(stackedLate.stdout).toContain("::error title=Today's edition is not on main yet::The daily edition for today, 2026-08-02 UTC, has not landed on main yet: main carries 2026-08-01.");
      // A pull request that itself carries today's edition passes while main is
      // late: merging it is what puts the edition on main.
      // The checkout is the merge GitHub tests: the base first, the pull
      // request's own head second.
      git(work, 'fetch', '-q', 'origin', '+refs/heads/*:refs/remotes/origin/*');
      git(work, 'tag', 'start', 'HEAD');
      const checkOut = async (own, base = 'origin/main') => {
        git(work, 'checkout', '-qf', '--detach', 'start');
        await writeFile(resolve(work, 'src/data/daily.json'), JSON.stringify({ date: own }));
        git(work, 'commit', '-qam', `own ${own}`, '--allow-empty');
        git(work, 'tag', '-f', 'own');
        git(work, 'checkout', '-qf', '--detach', base);
        git(work, 'merge', '-q', '--no-ff', '-m', 'tested merge', 'own');
      };
      const editionAt = (ref) => JSON.parse(spawnSync('git', ['show', `${ref}:src/data/daily.json`], { cwd: work, encoding: 'utf8' }).stdout).date;
      // Written in the working files but not committed, it does not count.
      await checkOut('2026-08-01');
      await writeFile(resolve(work, 'src/data/daily.json'), JSON.stringify({ date: '2026-08-02' }));
      expect(gate('2026-08-02T00:46:00.000Z').status).toBe(1);
      // Nor does an edition only the base carries, though the tested merge holds
      // it: retargeted to main, this pull request would land without it.
      await checkOut('2026-08-01', 'origin/claude/base');
      expect([editionAt('HEAD'), editionAt('HEAD^2')]).toEqual(['2026-08-02', '2026-08-01']);
      const borrowed = gate('2026-08-02T00:46:30.000Z', stacked);
      expect(borrowed.status).toBe(1);
      expect(borrowed.stdout).toContain("::error title=Today's edition is not on main yet::");
      expect(borrowed.stdout).not.toContain('carries today');
      await checkOut('2026-08-02');
      const carrier = gate('2026-08-02T00:47:00.000Z');
      expect(carrier.status, carrier.stderr).toBe(0);
      expect(carrier.stdout).toContain("::notice title=This pull request carries today's edition::Main carries 2026-08-01, and this pull request's own head carries the edition for today, 2026-08-02 UTC.");
      expect(carrier.stdout).not.toContain('::error');
      // Only today's: the day after it is late as well, and tomorrow's never passes early.
      expect(gate('2026-08-03T00:10:00.000Z').status).toBe(1);
      await checkOut('2026-08-03');
      const early = gate('2026-08-02T00:48:00.000Z');
      expect(early.status).toBe(1);
      expect(early.stdout).toContain("::error title=Today's edition is not on main yet::");
      await checkOut('2026-08-01');
      await writeFile(resolve(work, 'src/data/daily.json'), JSON.stringify({ date: '2026-07-30' }));
      // The edition lands on main: the same step, re-run, reads it, on the
      // stacked pull request too.
      await land('2026-08-02');
      const rerun = gate('2026-08-02T00:50:00.000Z');
      expect(rerun.status, rerun.stderr).toBe(0);
      const stackedLanded = gate('2026-08-02T00:50:00.000Z', stacked);
      expect(stackedLanded.status, stackedLanded.stderr).toBe(0);
      expect(stackedLanded.stdout).toContain("verify-daily-freshness: PASS");
      // A failure that is not a late edition is not reported as one.
      await writeFile(resolve(origin, 'src/data/daily.json'), '{"date":"2026-08-03"}');
      git(origin, 'commit', '-qam', 'ahead');
      const ahead = gate('2026-08-02T00:55:00.000Z');
      expect(ahead.status).toBe(1);
      expect(ahead.stdout).toContain("::error title=The merge gate could not read main::The gate failed on main's edition (2026-08-03) for a reason other than a late edition");
      expect(ahead.stdout).not.toContain('has not landed');
      await rm(origin, { recursive: true, force: true });
      const unreachable = gate('2026-08-02T01:00:00.000Z');
      expect(unreachable.status).toBe(1);
      expect(unreachable.stdout).toContain('::error title=The merge gate could not read main::Reading src/data/daily.json from main failed; re-run this job.');
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("stands a pull request's checks aside while today's edition is late, before 06:00 UTC, and never skips Build & Check", async () => {
    const body = await readFile(resolve(workflowsRoot, 'site-check.yml'), 'utf8');
    const jobsText = body.slice(body.indexOf('\njobs:\n'));
    const jobIds = [...jobsText.matchAll(/\n {2}([A-Za-z0-9_-]+):\n/gu)].map((match) => match[1]);
    expect(jobIds[0]).toBe('publishing-first');
    expect(jobIds[1]).toBe('build-check');
    // The short job runs only on an ordinary pull request: pushes, dispatched
    // runs (publishing's own) and publish/ heads skip it and run as before.
    const gate = body.slice(body.indexOf('\n  publishing-first:\n'), body.indexOf('\n  build-check:\n'));
    expect(gate).toContain("\n    name: Publishing goes first\n    if: github.event_name == 'pull_request' && !startsWith(github.head_ref, 'publish/')\n    runs-on: ubuntu-latest\n    timeout-minutes: 3\n    steps:\n");
    expect(gate).not.toMatch(/actions\/checkout|needs:|secrets\.|: write\b|continue-on-error/u);
    expect([...gate.matchAll(/\$\{\{([^}]*)\}\}/gu)].map((match) => match[1].trim())).toEqual(['github.token']);
    // Build & Check runs whatever the short job did, and fails at once when it
    // stood the checks aside: the required check is red, never skipped.
    const build = body.slice(body.indexOf('\n  build-check:\n'), body.indexOf('\n  legacy-drift:\n'));
    const firstStep = build.slice(build.indexOf('\n      - name: '), build.indexOf('\n      - name: Checkout\n'));
    expect(firstStep).toContain("\n      - name: Publishing goes first\n        if: needs.publishing-first.result == 'failure'\n");
    expect(firstStep).toContain('\n          exit 1\n');
    // Every other job stands aside only when the short job failed, and runs
    // when it passed or was skipped.
    for (const id of jobIds.slice(2)) {
      const start = jobsText.indexOf(`\n  ${id}:\n`);
      const header = jobsText.slice(start, start + 800).split('\n').slice(1)
        .filter((line) => !/^ {4}#/u.test(line)).slice(0, 4).join('\n');
      expect(header, id).toMatch(new RegExp(`^ {2}${id}:\\n {4}name: .+\\n {4}needs: publishing-first\\n {4}if: \\$\\{\\{ !cancelled\\(\\) && needs\\.publishing-first\\.result != 'failure' \\}\\}$`, 'u'));
    }

    // Run the step against a stand-in for gh that serves main's daily.json.
    const runStep = gate.match(/\n {8}run: \|\n((?: {10}.*\n|\n)+)/u)?.[1] ?? '';
    expect(runStep).not.toContain('${{');
    expect(runStep).not.toMatch(/[\u2013\u2014]/u);
    const script = runStep.replace(/^ {10}/gmu, '');
    const dir = await mkdtemp(resolve(tmpdir(), 'publishing-first-'));
    try {
      await mkdir(resolve(dir, 'bin'));
      const fakeGh = resolve(dir, 'bin/gh');
      await writeFile(fakeGh, '#!/bin/bash\n[ -n "$FAKE_GH_FAIL" ] && exit 1\nprintf %s "$FAKE_DAILY"\n');
      await chmod(fakeGh, 0o755);
      const run = (at, daily, extra = {}) => spawnSync('bash', ['-e', '-o', 'pipefail', '-c', script], {
        cwd: dir,
        encoding: 'utf8',
        env: {
          PATH: `${resolve(dir, 'bin')}:${process.env.PATH}`,
          HOME: dir,
          GITHUB_REPOSITORY: 'zodiacs-org/site',
          GH_TOKEN: 'test',
          FAKE_DAILY: daily,
          ...extra,
          ZODIACS_FROZEN_CLOCK: at,
          NODE_OPTIONS: `--import=${resolve(root, 'scripts/frozen-clock.mjs')}`,
        },
      });
      const yesterday = JSON.stringify({ date: '2026-08-01' });
      const late = run('2026-08-02T00:40:00.000Z', yesterday);
      expect(late.status).toBe(1);
      expect(late.stdout).toContain(
        "::error title=Checks stood aside for today's edition::Today's edition, 2026-08-02 UTC, is not on main yet (main carries 2026-08-01),"
        + " so this pull request's checks stood aside to leave GitHub's runners for it. Nothing in this pull request needs fixing."
        + ' Once the edition has landed, merge main into the branch or re-run all failed jobs.\n',
      );
      expect(run('2026-08-02T05:59:00.000Z', yesterday).status).toBe(1);
      // From 06:00 UTC a late edition no longer holds the checks back.
      const afternoon = run('2026-08-02T06:00:00.000Z', yesterday);
      expect(afternoon.status, afternoon.stderr).toBe(0);
      expect(afternoon.stdout).toContain('past 06:00 UTC, so the checks go ahead');
      // The edition has landed, or the evening before midnight: go ahead.
      expect(run('2026-08-02T00:50:00.000Z', JSON.stringify({ date: '2026-08-02' })).status).toBe(0);
      expect(run('2026-08-01T23:59:00.000Z', yesterday).status).toBe(0);
      // Anything it cannot read lets the checks go ahead.
      expect(run('2026-08-02T00:40:00.000Z', '', { FAKE_GH_FAIL: '1' }).status).toBe(0);
      expect(run('2026-08-02T00:40:00.000Z', 'not json').status).toBe(0);
      expect(run('2026-08-02T00:40:00.000Z', JSON.stringify({ date: 'soon' })).status).toBe(0);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it('pins preview probes to the configured project and team hostname family', async () => {
    const smoke = await readFile(resolve(root, 'scripts/smoke-preview-functions.mjs'), 'utf8');
    expect(smoke).toContain('deploymentProjectId !== expectedProjectId');
    expect(smoke).toContain("/^zodiacs(?:-org)?-[a-z0-9-]+-zodiacsofficial\\.vercel\\.app$/u");
    expect(smoke).not.toContain("hostname.endsWith('.vercel.app')");
  });
});
