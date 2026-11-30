# The hosted MCP review covers all 27 tools, 2026-11-30

The review of 2026-10-18 (`../hosted-mcp-review-20261018/`) ran the official
MCP Inspector and the MCP conformance suite against the 13 tools
`https://zodiacs.org/mcp` offered then. Production has offered 27 since #1287:
the coverage tools and `find_birthplace`, the year score, solar return,
numerology and good days, and the four personal tools.
`scripts/hosted-mcp-review.mjs` had a synthetic call for the first 13 only, so
a review of production reported "no synthetic call for this tool" for the
other 14 and failed.

It now has one call for each of the 27, every detail invented.

- A pull request's own runtime is served with the two base switches and lists
  13 tools. A tool it does not list is reported as `notOffered` and does not
  fail that review.
- `--expect-all` is for the deployed server, where every tool is switched on:
  there an unlisted tool is `missing` and fails the review.

## Production, 2026-11-30 15:53 UTC

`node scripts/hosted-mcp-review.mjs --url https://zodiacs.org/mcp --out hosted-mcp-review --expect-all`,
with Inspector 2.10.1 and conformance 0.1.16, from a cloud container.
`production/report.json` is that run's report.

- Inspector `tools/list --strict`: exit 0, 0 errors, 53 warnings. Every
  warning is a field typed as a value or null (`"type": ["string","null"]`).
- 27 of 27 tools answered `ok: true`, and each structured result validates
  against the output schema its tool advertises. No call was rate limited.
- Conformance: 32 scenarios, 4 passed, 2 passed with warnings only, 26 not
  applicable for the reasons the script records, 0 failed.

The run also showed one description to correct. `get_retrograde_for_me` told
the assistant to use `search_sky_events` for stations across the sky, a tool
production does not offer; it now names `get_upcoming_events`, which it does.
The report above was taken before that correction is deployed.
