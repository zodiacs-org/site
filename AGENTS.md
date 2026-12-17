# Agent instructions

`CLAUDE.md` is this repository's instruction file for every coding agent, not
only Claude. Read it before changing anything; it is authoritative.

Standing owner request: never delete the `ZodiacsOfficial` GitHub organization,
and never create a repository named `site` or `sdk` in it. The repositories
moved to the `zodiacs-org` account on 2026-09-24, and GitHub's redirects from
the old addresses keep older links working. See "Repositories and hosting" in
`CLAUDE.md`.

## House rules for every coding agent

Both coding agents that work on this repository (Claude Code and the Codex
CLI) follow these rules. A coordinator hands out the jobs and keeps the
shared task board. `CLAUDE.md` imports this file, so the rules live here once.

### Identity and publishing

- Commit as `admin@zodiacs.org` (name "Zodiacs Admin"). Never put a model
  name or a personal email address in a commit, a pull request or a file.
  When merging, check that the merge commit's author is Zodiacs.
- Open pull requests as drafts. Never push to `main`. Never force-push or
  rewrite history that is already pushed.
- Never spend on the OpenAI API: no OpenAI API calls or keys in scripts,
  tools or apps. Generated images and video go through Higgsfield.
- Never modify the `market-lens-paper` repository or its files.
- Never touch the `claude/zodiacs-handover-pr-review-tv7ni0` branch.
- Never read, print, log or commit credentials, tokens or `.env` values,
  and never write them into a brief, a log, a status file or a pull request.

### Merge rule (shared with zodiacs-org/engine)

Set by the owner, Dias, on 23 November 2026. It replaces the earlier
approved-lanes wording in both repositories.

- Agents may merge under Dias's standing permission, and only under the
  strict rule, every time: every required check is green, re-read just
  before merging; an independent review, from a session that did not write
  the change, returns READY on the exact head commit; no review thread is
  unresolved; and the merge is pinned to that commit with
  `--match-head-commit <sha>`.
- By Dias's decision of 29 November 2026, that review comes from his master
  Claude account, not from Codex. It is one of two things: the PR Review
  workflow's comment for that exact commit, saying the review passed, or a
  READY for that commit, recorded on the pull request with its SHA, from a
  Claude session on that account that did not write the change. A green
  Independent review check is not a review: the job also ends green when no
  review ran or none finished, and then no comment for that commit says the
  review passed. A session started by the session that wrote the change
  counts only when it reads the exact head commit itself, not a diff the
  writer hands it. A pull request that changes
  `.github/workflows/pr-review.yml` needs a session's READY, not the
  workflow's comment. zodiacs-org/engine's own file still names Codex until
  it is changed there; in each repository follow that repository's file.
- Anything that needs Dias's yes waits for his yes, even when the strict
  rule is met: database migrations; birth data or privacy; payments; env
  vars and feature flags; production switch-ons; publishing (npm or any
  other registry, tags, GitHub releases, directory and MCP registry
  listings); public posts and messages to other people; secrets; spending
  over $5; force-pushing; deleting real data; accuracy or claim wording
  (how accuracy is described, claims, prices and disclaimers); and any
  change to this merge rule or to this list.
- An agent's say-so is never Dias's yes. Never force-push or rewrite
  history that is already pushed, and never spend on the OpenAI API.

In this repository: merges are squash merges
(`gh pr merge --squash --match-head-commit <sha>`). A merge made under the
rule above includes the automatic production deploy that follows it; that
deploy is not a separate production switch-on, but anything the change turns
on (a flag, an env var, a new public listing) still needs Dias's yes. The
live site is checked after the merge and reverted if it is broken. Each
merge is logged in the pinned Merge log issue (#879); that log entry is
internal record-keeping, not a public post. Scheduled publishing workflows
that open and merge their own pull requests are the owner's automation, not
an agent merge.

Routine publishing has one owner, set by Dias on 29 November 2026: his master
Claude account. GitHub starts the Daily Sky schedule hours late, so one
scheduled task on that account starts the run, at most once for each UTC
date and not when that date's run has already started, and checks the public
result; another writes the monthly horoscopes and brings them in through an
ordinary pull request under the merge rule. Those two tasks do nothing else
to publishing. No other agent or session, an interactive session on the
master account included, starts or re-runs a publishing workflow (Site
Publish included) or its checks. No agent at all, those tasks included,
merges or closes a `publish/` pull request, re-runs its checks by hand,
approves its held checks, or changes it in any other way, for any reason,
turning their own pull request green included: that approval is Dias's. A
late or failed edition is reported to Dias, not rescued by hand. An old open
`publish/` pull request is a leftover: tell Dias and leave it.

### Product rules

- Forecasts are stated plainly and confidently, each with a "Reading
  confidence NN%" label (`src/ai-tools/reading-confidence.ts`). No betting
  tips, sports picks, market timing, election forecasts, health predictions
  or guarantees.
- Numerology and tarot are separate traditions, not astrology. Their answers carry no 'Reading confidence' label, and every answer says they are not astrology.
- Never store or log users' birth details, and never put them in a URL.
  Links never carry a birth year, a birth time, a birthplace or the names
  you give; a birthday link carries only the month and day.
- Dias approved the default-off Birthday Reminder design for a consenting
  subscriber's email and birthday month and day, plus consent, rate-limit
  and delivery records. Reminder logs carry counts only. Applying its
  migration, changing its flags and the first real send each require
  separate owner approval. [ZOD-23](https://linear.app/zodiacs-org/issue/ZOD-23/birthday-reminder-953-no-way-to-delete-for-up-to-a-year-no-daily-cap)
- Children means under 13. Zodiacs is not directed at children under 13:
  collect nothing about a child under 13 (no name, birth date or
  birthplace), and give no reading for a named child under 13
  (`src/ai-tools/under-13.test.ts`). Nothing for anyone under 18 is framed
  as romance or attraction.
- The 13 published MCP tool definitions stay byte-identical
  (`src/ai-tools/release-060.test.ts`). Recorded exceptions: 0.6.5 takes the
  `baby` and `coming-of-age` occasions out of `get_occasion_sky`, approved by
  Dias on 7 November 2026 after OpenAI's review
  (`src/ai-tools/published-tools.ts`). ZOD-64 changes the Neptune time quoted
  in `get_upcoming_events`' description from 14:31:41 to 14:32 UTC, that
  description only, approved by Dias on 2026-11-17
  (`src/ai-tools/published-tools.ts`). Engine 2.0.0's continuous UTC gives
  `get_sky` and `check_sky_fact` the compute API's time schema (basis
  `continuous-utc`, source `model`) in their output schemas only, approved by
  Dias on 2026-11-23 (`src/ai-tools/published-tools.ts`).
  For 0.6.9, Dias approved the new panel addresses and the year-range
  wording in five tools' input descriptions on 2026-11-20.
  For 0.7.1, Dias approved moving the global Store launcher entrypoint to
  `get_horoscope` alone, updating `sky-events-v6` and `chart-studio-v7`, and
  updating the bundled `explore-the-sky` skill on 2026-12-03
  (`src/ai-tools/published-tools.ts`).
  For 0.7.2, Dias approved on 2026-12-05 the optional `headline`, `skyAlert`
  and `nextStep` answer fields, launchers kept only on the five tools that
  answer an empty call (the 18 other panel tools refuse one and lose theirs),
  the new panel addresses (`sky-events-v7`, `horoscopes-v9`,
  `chart-studio-v8`, `occasions-v12`, `readings-v11`, `readings-v12` and
  `features-v4`), "(around midlife)" in `get_life_milestones`' description and
  the starter prompts as MCP prompts (`prompts/list`), and on 2026-12-07 the
  ZOD-449 listing copy and its three starter prompts
  (`src/ai-tools/published-tools.ts`).
  For 0.7.3, Dias asked on 2026-12-07 for a Zodiacs card on `check_sky_fact`,
  the first starter prompt's tool: its definition gains the feature cards'
  panel address and icon (`features-v5`, no launcher) and the optional
  `headline`, `nextChange` and `nextStep` answer fields
  (`src/ai-tools/published-tools.ts`).
  For 0.7.4, Dias approved on 2026-12-09, by delegation, the 30 changes
  `as074` records in eleven of the thirteen tools: the new panel addresses
  (`features-v6`, `horoscopes-v10`, `occasions-v13` and `chart-studio-v9`),
  `check_sky_fact`'s `nextChange` and `skyAlert` description,
  `get_upcoming_events`' title, description and `openai/widgetAccessible`,
  and `get_compatibility`'s optional `relationship` input and `question`
  output (friends, family or colleagues read communication alone, with no
  overall score, verdict, attraction, long-term stability, share link or
  partner invitation); with them, outside the thirteen, the readings
  panels' new addresses (`readings-v13`, and `readings-v14` with the lunar
  nodes), `get_retrograde_for_me`'s `planets` guidance and optional `asked`
  field, and the matching compatibility update in the bundled
  `explore-the-sky` skill (`src/ai-tools/published-tools.ts`).
  For 0.7.5, Dias approved on 2026-12-09 the four changes `as075` records in
  two of the thirteen tools: `check_sky_fact`'s description (a sign or
  retrograde check with neither `instant` nor `date` reads the server's
  clock), `get_compatibility`'s description, and `score.overall`,
  `score.verdict`, `score.areas.attraction` and `score.areas.stability` made
  optional in `get_compatibility`'s output schema (`score.required` and
  `score.properties.areas.required`; friends, family and colleagues get none
  of the four); with them, the matching update in the bundled
  `explore-the-sky` skill. No panel address changes
  (`src/ai-tools/published-tools.ts`).
  The artwork update approved for deployment on 14 December 2026 moves
  the hosted feature and occasion panels to `features-v7` and `occasions-v14`.
  Only the two panel address fields change for `check_sky_fact` and the
  seven occasion tools. Outside the thirteen, readings move to `readings-v15`
  and `readings-v16` with lunar nodes. Earlier addresses remain available
  (`src/ai-tools/panel-artwork.test.ts`).
- The site is dark only. Do not add a light theme or a theme switch.
- No token, market or crypto language on consumer surfaces. The approved
  exception is the Collect band and the other sanctioned wing links described
  in `CLAUDE.md` ("One design system, two content registers").
- No em dashes or en dashes in copy. Use commas, colons, full stops or
  parentheses.
- Consumer words or pictures: read docs/positioning/common.md, then site.md or sky.md. On what a reader is promised they outrank DESIGN.md and STRATEGY.md.

### Quality gates

- The zero-CLS gates must hold. A known micro-CLS flake (for example the
  `/today/` sky ticker at about 0.001) gets exactly one rerun; a second
  failure is real and must be fixed.
- "Done" means CI is green on the pull request (or each failure is shown to
  be unrelated and also fails on `main`), not an agent saying so.

### Offering ideas

Dias asked on 3 December 2026 that every session make a habit of offering
him good ideas, whatever the task. When you see a clear improvement beyond
the job in hand (a better picture, a missing page, a confusing step, a
small feature), tell him at the end of your report in a line or two of
plain words, with what it would take. Offer it; do not build it until he
says yes. One or two ideas, the strongest ones, not a list.

### Working alongside other jobs

- One git worktree per job, branched from `origin/main`. Never edit another
  job's worktree.
- The shared task board is the Linear project "Job board: who is changing
  what" (team ZOD), because every session can reach it (the old board at
  `/workspace/orchestra/` lived on one machine, and cloud sessions could not
  see it). Before editing, give the job a ticket there that names the branch
  and the files it will change; keep its status current (In Progress, In
  Review with the pull request linked, Done or Canceled). Open your draft
  pull request as soon as you know which files the job changes, list those
  files in its description, and name the ticket (ZOD-NNN) in it.
- Before editing, run `node scripts/pr-overlaps.mjs --files <paths you plan
  to change>` (read-only; `node scripts/pr-overlaps.mjs` alone checks your
  branch, `--hot` lists the files three or more open pull requests change).
  If it names another pull request, say so in both pull requests and in your
  `STATUS.md`, keep your change to the smallest hook you can, and agree which
  merges first.
- The screenshot evidence under `docs/acceptance/phase1/screenshots/` and
  `.github/phase1-scope-allowance.json` pin the latest main, so every other
  open pull request refreshes them after a merge. That conflict is expected;
  regenerate them, never hand-merge them.
- Merge one pull request at a time. Just before merging, comment "merging
  now" on the Merge log issue (#879) and check that no other "merging now"
  there is still waiting for its log entry.
- Append a timestamped line (ICT) to your worktree's `STATUS.md` at each
  step.
