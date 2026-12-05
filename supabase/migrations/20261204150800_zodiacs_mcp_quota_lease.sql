-- ZOD-445: leased slots for the hosted MCP's service-wide budget, and the
-- owner-delegated ceilings of 240 requests and 60 event computations a minute.
--
-- A warm server instance takes a few slots of the current window in one call
-- (zodiacs_mcp_quota_lease_v2) and spends them on its next tool calls, so most
-- tool calls skip the database round trip. Admission stays atomic: the budget
-- row is locked, the database clock is read after the lock, and no window ever
-- hands out more than its ceiling. A slot an instance does not use before the
-- window ends is not used by anyone.
--
-- Additive and replay-safe. zodiacs_mcp_quota_reserve_v1 is left exactly as it
-- was (40 and 10), so an older deployment still refuses once a window holds 40
-- requests or 10 event computations. No arguments, IPs or caller identifiers.
-- Applying this migration needs the owner's yes.

-- Match the unnamed check from the v1 migration, including both old ceilings.
-- Leave independent checks on used and the installed v2 bound alone on replay.
do $$
declare old_bound text;
begin
  for old_bound in
    select c.conname from pg_catalog.pg_constraint as c
    where c.conrelid = 'zodiacs_mcp_private.quota'::regclass and c.contype = 'c'
      and pg_catalog.regexp_replace(pg_catalog.pg_get_expr(c.conbin, c.conrelid), '[[:space:]]+', ' ', 'g')
        = '((used >= 1) AND (used <= CASE WHEN (kind = ''request''::text) THEN 40 ELSE 10 END))'
  loop
    execute pg_catalog.format('alter table zodiacs_mcp_private.quota drop constraint %I', old_bound);
  end loop;
  if not exists (select 1 from pg_catalog.pg_constraint
      where conrelid = 'zodiacs_mcp_private.quota'::regclass and conname = 'zodiacs_mcp_quota_used_ceiling') then
    alter table zodiacs_mcp_private.quota add constraint zodiacs_mcp_quota_used_ceiling
      check (used >= 1 and used <= case when kind = 'request' then 240 else 60 end);
  end if;
end;
$$;

create or replace function public.zodiacs_mcp_quota_lease_v2(quota_scope text, quota_kind text, requested integer)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  ceiling integer;
  largest_lease integer;
  window_used integer;
  window_ends timestamptz;
  locked_at timestamptz;
  expires_in_ms integer;
  taken integer;
begin
  ceiling := case quota_kind when 'request' then 240 when 'event' then 60 end;
  largest_lease := case quota_kind when 'request' then 25 when 'event' then 5 end;
  if quota_scope is null or quota_scope not in ('preview', 'production')
    or ceiling is null or requested is null or requested < 1 or requested > largest_lease then
    raise exception using errcode = '22023', message = 'Invalid MCP quota lease';
  end if;
  -- The row exists before it is locked. A new row starts already expired, so
  -- the reset below opens its first window.
  insert into zodiacs_mcp_private.quota as q(scope, kind, expires_at, used)
    values (quota_scope, quota_kind, pg_catalog.clock_timestamp() - interval '1 second', 1)
  on conflict (scope, kind) do nothing;
  select q.used, q.expires_at into window_used, window_ends
    from zodiacs_mcp_private.quota as q
    where q.scope = quota_scope and q.kind = quota_kind
    for update;
  -- Reset uses the database clock after locking, never a client-supplied time.
  locked_at := pg_catalog.clock_timestamp();
  if window_ends <= locked_at then
    window_used := 0;
    window_ends := locked_at + interval '60 seconds';
  end if;
  expires_in_ms := pg_catalog.floor(extract(epoch from window_ends - locked_at) * 1000)::integer;
  if expires_in_ms <= 0 then
    return pg_catalog.jsonb_build_object('granted', 0, 'expires_in_ms', 0);
  end if;
  taken := least(requested, greatest(ceiling - window_used, 0));
  if taken > 0 then
    update zodiacs_mcp_private.quota as q
      set used = window_used + taken, expires_at = window_ends
      where q.scope = quota_scope and q.kind = quota_kind;
  end if;
  -- The caller spends its slots only until the window ends, timed from before
  -- it sent the call, so it never spends one in a later window.
  return pg_catalog.jsonb_build_object('granted', taken, 'expires_in_ms', expires_in_ms);
end;
$$;
revoke all on function public.zodiacs_mcp_quota_lease_v2(text, text, integer) from public, anon, authenticated;
grant execute on function public.zodiacs_mcp_quota_lease_v2(text, text, integer) to service_role;
