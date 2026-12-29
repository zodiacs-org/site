# Atomic hosted quotas

The earlier Firewall-only preview allowed twelve concurrent event searches under
the nominal ten-per-minute rule. Sequential evidence remains valid, but that
overshoot does not establish strict concurrency enforcement. Vercel documents
regional counters; the exact source of the observed concurrent overshoot has not
been proven. Increasing the Firewall rule would not solve this acceptance gap.

The hosted adapter now additionally reserves database slots through
`zodiacs_mcp_quota_reserve_v1`. PostgreSQL serializes updates to one exact budget
row with `INSERT ... ON CONFLICT DO UPDATE ... WHERE`. Admission and increment
are one operation, using the locked current row and database clock. Missing
configuration, permissions, malformed RPC replies, timeout or network failure
refuse computation. A timeout may consume a slot without returning success;
there is no retry or refund that could admit duplicate work.

The service-wide ceilings are 40 admitted MCP requests and ten expensive event/date
fact computations per 60-second window. A window starts at the first admission;
the first request after expiry resets it. These are fixed windows, so adjacent
windows can admit two bursts around expiry. Preview and production have distinct
rows. All instances, regions, deployments and callers within one scope share
the ceiling. The existing 40/10 per-address Firewall rules remain separate and
unchanged. These ceilings deliberately bound the initial service; they do not
promise per-user fairness or a particular number of useful chat completions.
Shared provider egress and duplicate model calls can exhaust them sooner.

## Leased slots and higher ceilings (ZOD-445, December 2026)

Measured from Bangkok on 4 December 2026, the single-slot call took about 600
to 670 ms of every tool call: `GET /mcp/health`, which runs no MCP or DE440
code, took as long as `get_sky`. The database round trip, not the calculation,
set the hosted MCP's speed.

`zodiacs_mcp_quota_lease_v2(quota_scope, quota_kind, requested)` lets a warm
server instance take a few slots of the current window in one call (8 request
slots or 2 event slots; the database refuses a lease larger than 25 or 5). The
instance spends them on its next tool calls without asking the database again,
until they run out or the window ends. It locks the same budget row, reads the
database clock after the lock and never grants more than the window has left,
so the ceilings hold exactly. The answer is `{"granted": n, "expires_in_ms": m}`.
The instance measures `m` from the start of the RPC. If that time has elapsed
when it decodes a positive grant, every caller waiting on it gets
`unavailable`. Later calls spend a reserved slot only before the same deadline.
A full window returns zero slots and the instance remembers the refusal until
the deadline. In the final fraction of a millisecond, the database returns
zero slots and zero milliseconds without charging the row.

Concurrent callers for the same budget share one refill. Once its slots are
spent, remaining callers can start the next refill. A failed refill returns
`unavailable` to everyone waiting for it. A grant committed before a reply is
lost stays charged. The instance keeps only counts and deadlines.

The same migration raises the service-wide ceilings to 240 admitted MCP
requests and 60 expensive event/date computations per 60-second window (Dias
delegated the choice on 4 December 2026). The per-address Firewall rules stay
at 40 and 10, so one address still cannot take the service's capacity.
`zodiacs_mcp_quota_reserve_v1` is unchanged and keeps its own 40 and 10: an
older deployment refuses once a window holds that many.
Reservations across short-lived instances can exhaust a window even when few
calls ran. For example, 30 instances taking eight request slots each reserve
all 240 slots. If each serves just one call, 210 slots expire unused.

Until the owner says yes and the migration
(`20261204150800_zodiacs_mcp_quota_lease.sql`) is applied, the first v2
probe costs one extra round trip. An HTTP 404 with PostgREST code `PGRST202`
sends each waiting caller to v1. For five minutes, callers on that Supabase
endpoint go directly to v1 in parallel. The next call then probes v2 again.
Other 404s return `unavailable`. The pre-migration ceilings are 40 and 10.

Disposable PostgreSQL 17 tests (`supabase/tests/zodiacs_mcp_quota_lease.sql`)
race 60 backends for 300 request slots and for 120 event slots: exactly 240
and 60 are granted. The tests also cover mixed v1/v2 contention after
rollover, sub-millisecond expiry, rollback, scope separation, migration
replay, table bounds and permissions.

## What is counted (from 5 November 2026)

Every request that reaches the limits is still counted against the per-address
`zodiacs-compute-api` rule, before any authentication, exactly as before. Browser
preflight requests and requests already refused for their host, origin or query
are not, as before. It bounds what one address
can pull, including the panel resources (the Chart Studio panel is about 1 MB).

The service-wide request budget now counts only a `tools/call` (whatever the
JSON type of its `method`) and the health check (`GET /mcp?__zodiacs_ai=health`).
Connecting (`initialize`, `notifications/initialized`, `ping`), listing tools,
listing resources and reading panel resources are left out of it. The account
pages meet the per-address rule only, as before. A tool call meets the
per-address rule first, then the budget. The expensive event and date-fact
computations keep their own per-address rule and event budget, unchanged.

Why: on 5 November a Claude directory test opened three chats at once. Each
chat connects, lists the tools and loads panels before it asks anything, and
Claude retries refused requests. Their requests were refused with 429 until the
window reset, and only two Claude tool calls ran that day. The service-wide
budget is shared by every user of every assistant, so setup traffic should not
use it up. If shared provider addresses still meet the per-address rule, its
threshold is the owner's Vercel Firewall setting (OWNER-SETUP-RUNBOOK.md). An
independent review kept that rule on every request because, without it, one
address could pull the 1 MB panel without limit.


Only four possible rows exist. They contain scope, budget kind, count and expiry;
no caller identifiers, IPs, arguments, outputs or operation histories are stored.
The private schema is not exposed to browser roles; RLS is enabled, the RPC uses
security invoker, and only the existing server service role can execute it.
The additive migration is applied to the existing project. No production quota
row or enabled production endpoint has been created by this continuation.

Disposable PostgreSQL 17 tests force 48 independent backends to contend together:
exactly ten event and forty admitted request slots are admitted, with reset, transaction
rollback, scope separation and permissions also checked. The same test is wired
into the existing Phase 6 SQL CI job. Real preview REST tests additionally admit
10/48 and 40/48 concurrent requests; see `evidence/atomic-quota-rpc.json`.
HTTP deployment acceptance and resource measurements are recorded separately.

The Supabase CLI initially failed before execution with `Unsupported Config
Type`. Its existing extensionless profile file caused the failure. Temporarily
moving that file allowed existing CLI authentication to retrieve the necessary
key; the original profile was restored immediately. No new key or authentication
scope was created. The migration filename was generated from the current UTC
timestamp after three CLI creation attempts failed. Credentials remain private.

References: [PostgreSQL INSERT](https://www.postgresql.org/docs/current/sql-insert.html),
[Supabase functions](https://supabase.com/docs/guides/database/functions),
[Vercel regional rate limits](https://vercel.com/docs/vercel-firewall/vercel-waf/rate-limiting).
