import { spawnSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { HOROSCOPE_SIGNS } from './horoscope-freshness-lib.mjs';
import { decideMonthlyReminder, runMonthlyHoroscopeReminder } from './monthly-horoscope-reminder.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (path) => readFile(resolve(root, path), 'utf8');

describe('daily publication operations', () => {
  it('cannot skip exact-live verification or discovery on a no-op recovery run', async () => {
    const workflow = await read('.github/workflows/daily-horoscopes.yml');
    const commit = workflow.indexOf('- name: Commit if changed');
    const live = workflow.indexOf('- name: Require exact edition in production');
    const indexNow = workflow.indexOf('- name: Notify IndexNow');
    const receipt = workflow.indexOf('- name: Write immutable operation receipt');

    expect(commit).toBeGreaterThan(-1);
    expect(live).toBeGreaterThan(commit);
    expect(indexNow).toBeGreaterThan(live);
    expect(receipt).toBeGreaterThan(indexNow);
    expect(workflow.slice(live, indexNow)).not.toMatch(/\n\s+if:/);
    expect(workflow.slice(indexNow, receipt)).not.toMatch(/\n\s+if:/);
    expect(workflow).not.toContain("steps.commit.outputs.committed == 'true'");
    expect(workflow).toContain('ref: ${{ github.event.repository.default_branch }}');
    expect(workflow).toContain('fetch-depth: 0');
    expect(workflow).toContain('VERIFIED_BASE_SHA=$(git rev-parse HEAD)');
    expect(workflow).toContain('remote_sha=$(git rev-parse "origin/$DEFAULT_BRANCH")');
    expect(workflow).toContain('if [ "$remote_sha" != "$VERIFIED_BASE_SHA" ]; then');
    expect(workflow).toContain('rerun the complete workflow');
    expect(workflow).not.toContain('git rebase');
    expect(workflow).not.toContain('for attempt in 1 2 3; do');
    expect(workflow).toContain('git push origin "HEAD:$DEFAULT_BRANCH"');
  });

  it('opens the monthly horoscope reminder whether or not new transit data was committed', async () => {
    // The transit files run years ahead, so the monthly run commits nothing; a reminder gated on that commit
    // did not open for December 2026, and the freshness gate fails every deploy when a month starts empty.
    const workflow = await read('.github/workflows/transits-monthly.yml');
    const step = workflow.slice(workflow.indexOf('- name: Open the horoscope reminder issue'));
    expect(step).toContain('node scripts/monthly-horoscope-reminder.mjs');
    expect(step).not.toMatch(/\n\s+if:/);
    expect(workflow).not.toContain("if: steps.commit.outputs.committed == 'true'");

    const allTwelve = HOROSCOPE_SIGNS.map((sign) => ({ sign, month: '2026-12', draft: false }));
    const created = [];
    const base = {
      month: '2026-12',
      label: 'December 2026',
      issueBody: 'Sky for __LABEL__ at src/data/transits-__MONTH__.json',
      createIssue: (item) => created.push(item),
    };

    // Twelve live distinct signs skip without even querying GitHub.
    expect(
      decideMonthlyReminder({
        ...base,
        monthlyEntries: allTwelve,
        listOpenIssues: () => { throw new Error('must not query when complete'); },
      }).action,
    ).toBe('skip-complete');
    expect(created).toHaveLength(0);

    // One draft entry still opens the reminder, matching the deployment gate.
    const withDraft = allTwelve.map((entry, idx) => (idx === 0 ? { ...entry, draft: true } : entry));
    expect(decideMonthlyReminder({ ...base, monthlyEntries: withDraft, listOpenIssues: () => 0 }).action).toBe('created');
    expect(created).toHaveLength(1);
    expect(created[0].title).toBe('Write the December 2026 horoscopes');
    expect(created[0].body).toContain('transits-2026-12.json');

    // Duplicate sign (12 files, only 11 distinct signs) still opens the reminder.
    const withDuplicate = allTwelve.map((entry, idx) => (idx === 11 ? { ...entry, sign: 'aries' } : entry));
    expect(decideMonthlyReminder({ ...base, monthlyEntries: withDuplicate, listOpenIssues: () => 0 }).action).toBe('created');
    expect(created).toHaveLength(2);

    // Existing open issue skips creating a duplicate.
    expect(decideMonthlyReminder({ ...base, monthlyEntries: [], listOpenIssues: () => 1 }).action).toBe('skip-open');
    expect(created).toHaveLength(2);

    // Eleven live entries (one sign missing) still open the reminder.
    expect(decideMonthlyReminder({ ...base, monthlyEntries: allTwelve.slice(0, 11), listOpenIssues: () => 0 }).action).toBe('created');
    expect(created).toHaveLength(3);

    // Production CLI adapter: a non-zero gh exit with '0' on stdout fails instead of skipping or creating.
    const calls = [];
    await expect(
      runMonthlyHoroscopeReminder({
        month: '2026-12',
        issueBody: base.issueBody,
        monthlyEntries: allTwelve.slice(0, 11),
        spawn: (cmd, args) => {
          calls.push([cmd, args]);
          return { status: 1, stdout: '0\n', stderr: 'auth failed', error: undefined };
        },
      }),
    ).rejects.toThrow(/gh issue list .* failed \(1\)/);
    expect(calls).toHaveLength(1);
    expect(calls[0][1][0]).toBe('issue');
    expect(calls[0][1][1]).toBe('list');
  });

  it('publishes through a pull request when the protected branch refuses a direct push', async () => {
    const [daily, snapshot, transits, seasonClose, weeklyRecap, pulse, publisher, signPages] = await Promise.all([
      read('.github/workflows/daily-horoscopes.yml'),
      read('.github/workflows/registry-market-snapshot.yml'),
      read('.github/workflows/transits-monthly.yml'),
      read('.github/workflows/race-season-close.yml'),
      read('.github/workflows/race-weekly-recap.yml'),
      read('.github/workflows/pulse-refresh.yml'),
      read('scripts/publish-through-pr.sh'),
      read('scripts/build-sign-pages.mjs'),
    ]);

    // The direct push stays the first attempt (the fast path if a bypass
    // actor is ever granted); GH006 — "changes must be made through a pull
    // request" — hands the same verified commit to the shared publisher,
    // which opens and squash-merges a pull request with the workflow token.
    // The Race workflows pushed straight to main with no fallback and failed
    // every run from 2026-08-31 (recap) and 2026-09-23 (season close); Pulse
    // Refresh's bare `git push` failed every Monday from 2026-08-31.
    for (const [name, workflow] of Object.entries({ daily, snapshot, transits, seasonClose, weeklyRecap, pulse })) {
      expect(workflow, name).toContain('pull-requests: write');
      expect(workflow, name).toContain('actions: write');
      expect(workflow, name).toContain('GH_TOKEN: ${{ github.token }}');
      // The owner's token never reaches a publishing workflow; Site Publish holds it.
      expect(workflow, name).not.toContain('secrets.');
      expect(workflow, name).toContain('if grep -q "GH006" "$RUNNER_TEMP/publish-push.err"; then');
      expect(workflow, name).toContain('bash scripts/publish-through-pr.sh');
    }
    for (const [name, workflow] of Object.entries({ seasonClose, weeklyRecap, pulse })) {
      expect(workflow, name).toContain('DEFAULT_BRANCH: ${{ github.event.repository.default_branch }}');
      expect(workflow, name).toContain('VERIFIED_BASE_SHA=$(git rev-parse HEAD)');
      expect(workflow.indexOf('VERIFIED_BASE_SHA=$(git rev-parse HEAD)'), name).toBeLessThan(
        workflow.indexOf('git commit -m'),
      );
      expect(workflow, name).toContain('git push origin "HEAD:$DEFAULT_BRANCH" 2>"$RUNNER_TEMP/publish-push.err"');
      expect(workflow, name).toContain('bash scripts/publish-through-pr.sh "$DEFAULT_BRANCH" "$VERIFIED_BASE_SHA"');
      expect(workflow, name).not.toMatch(/git push origin HEAD:\$\{\{/);
      expect(workflow, name).not.toMatch(/^\s*git push\s*$/m);
      expect(workflow, name).toContain('ref: ${{ github.event.repository.default_branch }}');
      expect(workflow, name).toMatch(/^concurrency:\n  group: .+\n  cancel-in-progress: false$/m);
      expect(workflow, name).toMatch(/^    timeout-minutes: \d+$/m);
    }

    // The Registry catalogue pages bake pulse.json and the market snapshot,
    // and Site Check's legacy-wing drift gate rebuilds them, so a workflow
    // that publishes either must regenerate the pages (which import sharp,
    // hence npm ci) and commit them together with the data. Every publisher
    // of those pages shares one queue, so none verifies against a base that
    // another is about to move.
    expect(signPages).toContain("readFile(resolve(root, 'public/assets/pulse.json')");
    for (const [name, workflow] of Object.entries({ daily, snapshot, pulse })) {
      const install = workflow.indexOf('run: npm ci');
      const pages = workflow.indexOf('node scripts/build-sign-pages.mjs');
      expect(install, name).toBeGreaterThan(-1);
      expect(pages, name).toBeGreaterThan(install);
      expect(workflow, name).toContain('group: daily-publication-');
    }
    for (const [name, workflow] of Object.entries({ snapshot, pulse })) {
      expect(workflow.indexOf('node scripts/build-sign-pages.mjs'), name).toBeLessThan(
        workflow.indexOf('git add $FILES'),
      );
      expect(workflow, name).toMatch(/FILES="[^"\n]* public\/registry"/);
    }
    expect(pulse.indexOf('run: node scripts/build-pulse.mjs')).toBeLessThan(
      pulse.indexOf('run: node scripts/build-sign-pages.mjs'),
    );
    expect(pulse).toContain('FILES="public/assets/pulse.json public/registry"');
    expect(pulse).toContain('group: daily-publication-${{ github.event.repository.default_branch }}');

    // A Trophy Hall engraving still waiting in its pull request means main is
    // behind; opening a second one could engrave the same season twice.
    const guard = seasonClose.indexOf('select(.title | startswith("Trophy Hall: engrave"))');
    expect(guard).toBeGreaterThan(-1);
    expect(guard).toBeLessThan(seasonClose.indexOf('git push origin "HEAD:$DEFAULT_BRANCH"'));
    expect(seasonClose).toContain('git commit -m "Trophy Hall: engrave ${ENGRAVED:-the newly closed season}"');
    expect(seasonClose).toContain('ENGRAVED: ${{ steps.close.outputs.engraved }}');
    expect(daily).toContain('bash scripts/publish-through-pr.sh "$DEFAULT_BRANCH" "$VERIFIED_BASE_SHA"');
    expect(daily).toContain('echo "commit_sha=$(git rev-parse "origin/$DEFAULT_BRANCH")" >> "$GITHUB_OUTPUT"');

    expect(publisher).toContain('set -euo pipefail');
    expect(publisher).toContain('advanced after verification; rerun the complete workflow');
    expect(publisher).toContain('gh pr create ${create_flags[@]+"${create_flags[@]}"} --base "$base" --head "$branch"');
    expect(publisher).toContain('gh pr merge "$pr_url" --squash');
    // A token-made merge triggers no push workflow, so the publisher asks for
    // Site Check on the merged head itself (workflow_dispatch is the exception).
    expect(publisher).toContain('gh workflow run site-check.yml --ref "$base" -f "scope_base=$merged"');
    // A token-made pull request triggers no pull_request workflows, so the
    // checks main requires never started (blocked from 2026-11-15). The
    // publisher dispatches them on its own branch and merges only when every
    // required check on that exact head has passed.
    expect(publisher).toContain(".protection.required_status_checks.contexts[]?");
    expect(publisher).toContain('node scripts/write-sign-page-allowance.mjs "$verified"');
    expect(publisher.indexOf('write-sign-page-allowance.mjs')).toBeLessThan(publisher.indexOf('git push origin "HEAD:refs/heads/$branch"'));
    expect(publisher).toContain('gh workflow run site-check.yml --ref "$branch" -f "scope_base=$verified"');
    expect(publisher).toContain('gh workflow run sitemap-dates.yml --ref "$branch" -f "base=$verified" -f "head=$head_sha"');
    expect(publisher).toContain('commits/$head_sha/check-runs');
    expect(publisher.indexOf('all required checks passed')).toBeLessThan(publisher.indexOf('gh pr merge "$pr_url" --squash'));
    // A refused merge whose pull_request checks wait for approval says so.
    expect(publisher).toContain('select(.conclusion == "action_required")');
    expect(publisher).toContain('SITE_PUBLISH_APP_KEY');
    // Every copy of a required check must pass, and the merge is pinned to the head.
    expect(publisher).toContain('select(.status != "completed")');
    expect(publisher).toContain('--match-head-commit "$head_sha"');
    // The landing is handed to Site Publish (#1128, 2026-11-19), and falls back to
    // the workflow token only when Site Publish stops at a gate or cannot get the App's token.
    expect(publisher).toContain('gh workflow run site-publish.yml --ref "$default"');
    expect(publisher).toContain('"Check that the publishing key is saved" or .name == "Check who asked" or .name == "Get the publishing App token"');
    expect(publisher.indexOf('hand_off()')).toBeLessThan(publisher.indexOf('gh pr create'));
    // In land mode the branch is data: it must sit at exactly the handed-over commit.
    expect(publisher).toContain('if [ "$(git rev-parse FETCH_HEAD)" != "$head_sha" ]; then');
    // ...and be one publication on the verified base that touches only generated data.
    expect(publisher).toContain('git merge-base --is-ancestor "$verified" "$head_sha"');
    expect(publisher).toContain('git diff --no-renames --name-only "$verified" "$head_sha"');
    expect(publisher).toContain("grep -vE '^((src/data|public/assets|public/registry|docs/race-recaps)/.*\\.(json|md)|public/registry/.*\\.html)$'");
    expect(publisher).toContain("grep -vx '.github/phase1-scope-allowance.json'");
    // A re-run attempt gets its own branch, so it never reads an earlier attempt's Site Publish run.
    expect(publisher).toContain('${GITHUB_RUN_ID:-$$}-${GITHUB_RUN_ATTEMPT:-1}');

    const sitePublish = await read('.github/workflows/site-publish.yml');
    expect(sitePublish).toContain('environment: site-publish-production');
    expect(sitePublish).toContain('permissions:\n  contents: read');
    expect(sitePublish).toContain("if: github.ref == format('refs/heads/{0}', github.event.repository.default_branch)");
    expect(sitePublish).toContain('ref: ${{ github.event.repository.default_branch }}');
    expect(sitePublish).toContain('persist-credentials: false');
    expect(sitePublish).toContain('[[ "$BRANCH" =~ ^publish/[a-z0-9-]+$ ]]');
    // Each key appears in exactly two places: the presence check and the step that uses it.
    expect(sitePublish.split('secrets.SITE_PUBLISH_TOKEN').length - 1).toBe(2);
    expect(sitePublish.split('secrets.SITE_PUBLISH_APP_KEY').length - 1).toBe(2);
    expect(sitePublish).toContain('GH_TOKEN: ${{ steps.app.outputs.token || secrets.SITE_PUBLISH_TOKEN }}');
    // The App's token is minted after the trusted checkout, by trusted code, with no third-party action.
    expect(sitePublish.indexOf('persist-credentials: false')).toBeLessThan(sitePublish.indexOf('run: bash scripts/github-app-token.sh'));
    const appToken = await read('scripts/github-app-token.sh');
    expect(appToken).toContain('permissions: {contents: "write", pull_requests: "write", actions: "write", checks: "read"}');
    expect(appToken).toContain('repositories: [$repo]');
    expect(appToken).toContain('echo "::add-mask::$token"');
    expect(appToken).toContain("trap 'rm -f \"$key\"' EXIT");
    // No input is expanded straight into a shell line.
    for (const line of sitePublish.split('\n').filter((l) => /^\s*(run:|\[|if \[)/u.test(l))) {
      expect(line).not.toContain('${{');
    }
    expect(publisher).toContain('Allow GitHub Actions to create and approve pull requests');
    expect(publisher).not.toContain('--admin');
    expect(publisher).not.toContain('git rebase');
  });

  it("pre-stages tomorrow's edition without letting it land before its date", async () => {
    const [workflow, publisher, sitePublish] = await Promise.all([
      read('.github/workflows/daily-horoscopes.yml'),
      read('scripts/publish-through-pr.sh'),
      read('.github/workflows/site-publish.yml'),
    ]);

    // Asked for by hand only; the schedule and a plain run still build today.
    expect(workflow).toMatch(/workflow_dispatch:\n    inputs:\n      edition:/u);
    expect(workflow).toContain("EDITION: ${{ inputs.edition || 'today' }}");
    const resolveStep = workflow.slice(
      workflow.indexOf('- name: Resolve explicit UTC target'),
      workflow.indexOf('- name: Compute today'),
    );
    // Only in the last two hours of the day, so a rerun after midnight cannot
    // stage an edition a whole day early.
    expect(resolveStep).toContain('NOW_EPOCH=$(date -u +%s)');
    expect(resolveStep).toContain('if [ "$(date -u -d "@$NOW_EPOCH" +%H)" -lt 22 ]; then');
    // One reading of the clock decides the hour and the date.
    expect(resolveStep).toContain('TARGET_DATE=$(date -u -d "@$((NOW_EPOCH + 86400))" +%F)');
    expect(resolveStep.match(/date -u \+%s/gu)).toHaveLength(1);
    expect(resolveStep).not.toContain('-d tomorrow');
    expect(resolveStep).toContain('echo "PUBLISH_NOT_BEFORE=${TARGET_DATE}T00:00:00Z" >> "$GITHUB_ENV"');
    for (const line of resolveStep.split('\n').filter((l) => /^\s*(if \[|TARGET_DATE=|echo )/u.test(l))) {
      expect(line).not.toContain('${{');
    }

    // It never takes the direct push, and a market observation is not dated ahead.
    const commitStep = workflow.slice(
      workflow.indexOf('- name: Commit if changed'),
      workflow.indexOf('- name: Require exact edition in production'),
    );
    const held = commitStep.indexOf('if [ -n "${PUBLISH_NOT_BEFORE:-}" ]; then');
    expect(held).toBeGreaterThan(-1);
    expect(held).toBeLessThan(commitStep.indexOf('git push origin "HEAD:$DEFAULT_BRANCH"'));
    expect(commitStep.slice(held, commitStep.indexOf('elif ! git push origin'))).not.toContain('git push');
    expect(workflow).toContain("if: env.PUBLISH_NOT_BEFORE == ''");

    // The publisher refuses a distant hold before it pushes anything, opens a
    // held publication as a draft that says so, runs the checks at once, reads
    // the base, holds, reads the base again, and only then marks it ready and
    // merges. The same hold goes to Site Publish with the hand-off.
    expect(publisher).toContain('^[0-9]{4}-[0-9]{2}-[0-9]{2}T00:00:00Z$');
    expect(publisher).toContain('if [ "$left" -gt 10800 ]; then');
    const order = (...needles) => {
      let from = 0;
      for (const needle of needles) {
        const at = publisher.indexOf(needle, from);
        expect(at, `${needle} is missing or out of order`).toBeGreaterThan(-1);
        from = at + needle.length - 1;
      }
    };
    order(
      '\nrefuse_distant_hold\n',
      'git push origin "HEAD:refs/heads/$branch"',
      'create_flags=(--draft)',
      'Do not merge before $not_before.',
      'gh pr create ${create_flags[@]+"${create_flags[@]}"} --base "$base"',
      'all required checks passed',
      '\n  refuse_moved_base\n',
      '\n  hold_until_not_before\n',
      '\n  refuse_moved_base\n',
      '\nhold_until_not_before\n',
      'gh pr ready "$pr_url"',
      'gh pr merge "$pr_url" --squash --match-head-commit "$head_sha"',
    );
    expect(publisher).toContain('-f "not_before=$not_before"');
    expect(sitePublish).toContain('PUBLISH_NOT_BEFORE: ${{ inputs.not_before }}');
    expect(sitePublish).toContain('[ -z "$NOT_BEFORE" ] || [[ "$NOT_BEFORE" =~ ^[0-9]{4}-[0-9]{2}-[0-9]{2}T00:00:00Z$ ]]');
  });

  it('holds a merge until the instant it is given, and never fails open', () => {
    // The hold's own code, run under a clock the test controls: each reading
    // moves it on by `step` seconds (twenty unless said), and sleeping costs
    // nothing. Every case is a handful of short bash runs; the timeout below
    // leaves room for a busy runner.
    const run = (notBefore, { secondsBefore = null, brokenClock = false, step = 20 } = {}) => spawnSync('bash', ['-c', `
      set -euo pipefail
      clock=$(mktemp)
      trap 'rm -f "$clock"' EXIT
      real_date=$(command -v date)
      if [ -n "\${SECONDS_BEFORE:-}" ]; then
        echo $(( $("$real_date" -u -d "$PUBLISH_NOT_BEFORE" +%s) - SECONDS_BEFORE )) >"$clock"
        date() {
          if [ "\${2:-}" = "-d" ]; then "$real_date" "$@"; return; fi
          if [ "\${BROKEN_CLOCK:-}" = "1" ] && [ -e "$clock.read" ]; then return 1; fi
          local now; now=$(cat "$clock"); echo $(( now + CLOCK_STEP )) >"$clock"; : >"$clock.read"; echo "$now"
        }
        sleep() { :; }
      fi
      eval "$(sed -n '/^not_before=/,/^refuse_distant_hold$/p' scripts/publish-through-pr.sh)"
      hold_until_not_before
      echo "merged-after:$(cat "$clock" 2>/dev/null || true)"
      rm -f "$clock.read"
    `], {
      cwd: root,
      encoding: 'utf8',
      env: {
        ...process.env,
        PUBLISH_NOT_BEFORE: notBefore,
        SECONDS_BEFORE: secondsBefore === null ? '' : String(secondsBefore),
        BROKEN_CLOCK: brokenClock ? '1' : '',
        CLOCK_STEP: String(step),
      },
    });
    const instant = '2026-01-02T00:00:00Z';
    const target = Date.parse(instant) / 1000;

    // No hold, and a hold already past, return at once.
    expect(run('').status).toBe(0);
    const past = run('2026-01-01T00:00:00Z');
    expect(past.status).toBe(0);
    expect(past.stdout).not.toContain('holding the merge');

    // A hold that has to wait does wait, and returns only once the instant has begun.
    const waited = run(instant, { secondsBefore: 600 });
    expect(waited.status, waited.stderr).toBe(0);
    expect(waited.stdout).toContain(`holding the merge until ${instant}`);
    expect(Number(/merged-after:(\d+)/u.exec(waited.stdout)[1])).toBeGreaterThanOrEqual(target);

    // Exactly three hours holds; a second more is refused before anything else.
    expect(run(instant, { secondsBefore: 10800, step: 900 }).status).toBe(0);
    const distant = run(instant, { secondsBefore: 10801, step: 900 });
    expect(distant.status).toBe(1);
    expect(distant.stderr).toContain('more than three hours away');

    // A clock that stops answering mid-hold stops the publication.
    const broken = run(instant, { secondsBefore: 600, brokenClock: true });
    expect(broken.status).toBe(1);
    expect(broken.stderr).toContain('could not be');
    expect(broken.stdout).not.toContain('merged-after');

    // Anything but the first instant of a real UTC day is refused.
    for (const malformed of ['2026-01-01T12:30:00Z', '2026-02-30T00:00:00Z', '2026-01-02T00:00:00Z\n', '2026-01-02T00:00:00Z; true']) {
      const refused = run(malformed);
      expect(refused.status, malformed).toBe(1);
      expect(refused.stdout, malformed).not.toContain('merged-after');
    }
  }, 30_000);

  it('keeps every publishing shell script parseable by bash', () => {
    // String checks alone let a quoting slip through (#1212 review): bash
    // must parse each script, or every publication stops before it starts.
    for (const script of ['scripts/publish-through-pr.sh', 'scripts/github-app-token.sh']) {
      const parsed = spawnSync('bash', ['-n', script], { cwd: root, encoding: 'utf8' });
      expect(parsed.stderr, script).toBe('');
      expect(parsed.status, script).toBe(0);
    }
  });

  it('declares the daily and Monday-weekly publication boundary at 00:00 UTC', async () => {
    const [workflow, pageData, hub, plan, setup] = await Promise.all([
      read('.github/workflows/daily-horoscopes.yml'),
      read('src/lib/horoscope-page-data.ts'),
      read('src/pages/horoscopes/index.astro'),
      read('PLAN.md'),
      read('SETUP.md'),
    ]);

    expect(workflow).toContain('- cron: "0 0 * * *" # daily, 00:00 UTC');
    expect(workflow).not.toMatch(/cron:\s*["'](?:[1-9]|[1-5]\d)\s+0\s+\*\s+\*\s+\*["']/);
    expect(workflow).toContain('npm run editorial:horoscopes:build -- --date "$TARGET_DATE"');
    for (const [name, source] of Object.entries({ pageData, hub, plan, setup })) {
      expect(source, name).not.toContain('00:15 UTC');
      expect(source, name).not.toContain('T00:15:00.000Z');
    }
    expect(pageData).toContain('`${program.anchorDate}T00:00:00.000Z`');
    expect(hub).toContain('`${program.anchorDate}T00:00:00.000Z`');
  });

  it('bounds network waits and preserves auditable success and failure evidence', async () => {
    const [workflow, liveVerifier] = await Promise.all([
      read('.github/workflows/daily-horoscopes.yml'),
      read('scripts/verify-live-daily.mjs'),
    ]);

    // Room for the required checks the publisher waits on (Build & Check alone
    // runs about an hour) before it may merge its own pull request.
    expect(workflow).toContain('timeout-minutes: 150');
    expect(workflow).toContain('signal: AbortSignal.timeout(15_000)');
    expect(liveVerifier).toContain('signal: AbortSignal.timeout(15_000)');
    expect(workflow).toContain("schema: 'zodiacs.daily-operation-receipt.v2'");
    expect(workflow).toContain('horoscopeProgramSha256: canonicalSha256(horoscopeProgram)');
    expect(liveVerifier).toContain('production horoscope program is not the committed program');
    expect(liveVerifier).toContain('/api/v1/sky/today.json');
    expect(liveVerifier).toContain('sky data API is missing the open CORS header');
    expect(liveVerifier).toContain('not the committed ${localManifest.date} edition');
    expect(workflow).toContain(
      'actions/upload-artifact@ea165f8d65b6e75b540449e92b4886f43607fa02 # v4.6.2',
    );
    expect(workflow).toContain('retention-days: 90');
    expect(workflow).toContain('- name: Record daily-publication incident');
    expect(workflow).toContain("if: github.event_name == 'schedule' && success()");
    expect(workflow).toContain("if: github.event_name == 'schedule' && failure()");
  });
});
