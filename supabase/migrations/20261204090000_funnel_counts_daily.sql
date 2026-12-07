-- The five anonymous funnel counts (ZOD-428), by UTC day: one row per UTC day,
-- deployment scope and step, holding only a count. Written only through
-- public.funnel_count_v1 by the service role, from POST /api/funnel/count,
-- which answers only while PUBLIC_FUNNEL_COUNTERS_ENABLED=1. No visitor,
-- session, account or device identifier, IP address, user agent, referrer,
-- cookie, sign, birth detail or time of day is kept. The steps are the closed
-- list in src/lib/funnel/events.ts, and both the function and the table refuse
-- any other word. The service role reads the totals through
-- public.funnel_counts_report_v1 (scripts/funnel-counts-report.mjs), which
-- changes nothing. Same private schema, RLS, grants and security-invoker pattern
-- as the hosted MCP's daily usage counts. Additive and safe to replay. UTC
-- filename; not applied to any database until the owner approves it.
create schema if not exists funnel_private;
revoke all on schema funnel_private from public, anon, authenticated;
grant usage on schema funnel_private to service_role;

create table if not exists funnel_private.daily_counts (
  day_utc date not null,
  scope text not null check (scope in ('preview', 'production')),
  event text not null check (event in ('chart_started', 'chart_completed', 'chart_saved_local', 'profile_opened_with_save', 'return_today_d2_d7')),
  count bigint not null check (count >= 1),
  primary key (day_utc, scope, event)
);
alter table funnel_private.daily_counts enable row level security;
revoke all on table funnel_private.daily_counts from public, anon, authenticated, service_role;
-- service_role counts through the function (security invoker) and reads the
-- totals. It can never delete a count.
grant select, insert, update on table funnel_private.daily_counts to service_role;
drop policy if exists funnel_counts_service_only on funnel_private.daily_counts;
create policy funnel_counts_service_only on funnel_private.daily_counts
  for all to service_role using (true) with check (true);

create or replace function public.funnel_count_v1(count_scope text, count_event text)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if count_scope is null or count_scope not in ('preview', 'production')
    or count_event is null or count_event not in ('chart_started', 'chart_completed', 'chart_saved_local', 'profile_opened_with_save', 'return_today_d2_d7') then
    raise exception using errcode = '22023', message = 'funnel_count_v1: unknown scope or step';
  end if;
  -- One atomic statement: ON CONFLICT takes the row lock, so concurrent counts
  -- never lose an increment. The day is the database clock's UTC date, never a
  -- client-supplied time or the session time zone.
  insert into funnel_private.daily_counts as c (day_utc, scope, event, count)
    values ((pg_catalog.clock_timestamp() at time zone 'UTC')::date, count_scope, count_event, 1)
  on conflict (day_utc, scope, event) do update set count = c.count + 1;
end;
$$;

revoke all on function public.funnel_count_v1(text, text) from public, anon, authenticated;
grant execute on function public.funnel_count_v1(text, text) to service_role;

-- Read only, for scripts/funnel-counts-report.mjs: one scope's totals for the
-- last report_days UTC days (1 to 90) ending on the database's UTC date, one
-- row per day and step, oldest first, 0 where nothing was counted. Stable, so
-- the REST API answers it by GET in a read-only transaction. Security invoker:
-- it reads with the caller's own rights, and only the service role may call it.
create or replace function public.funnel_counts_report_v1(report_scope text, report_days integer)
returns table (day_utc date, event text, count bigint)
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  last_day constant date := (pg_catalog.now() at time zone 'UTC')::date;
begin
  if report_scope is null or report_scope not in ('preview', 'production')
    or report_days is null or report_days < 1 or report_days > 90 then
    raise exception using errcode = '22023', message = 'funnel_counts_report_v1: unknown scope or day range';
  end if;
  return query
    select last_day - back.days, step.word, coalesce(kept.count, 0::bigint)
    from pg_catalog.generate_series(report_days - 1, 0, -1) as back(days)
    cross join pg_catalog.unnest(array['chart_started', 'chart_completed', 'chart_saved_local', 'profile_opened_with_save', 'return_today_d2_d7'])
      with ordinality as step(word, position)
    left join funnel_private.daily_counts as kept
      on kept.day_utc = last_day - back.days and kept.scope = report_scope and kept.event = step.word
    order by back.days desc, step.position;
end;
$$;

revoke all on function public.funnel_counts_report_v1(text, integer) from public, anon, authenticated;
grant execute on function public.funnel_counts_report_v1(text, integer) to service_role;
