-- Disposable PostgreSQL only. Concurrent backends, not a mocked counter (ZOD-445).
\set ON_ERROR_STOP on
create extension if not exists dblink;
create function pg_temp.assert_lease(ok boolean, message text) returns void language plpgsql as $$
begin if not coalesce(ok, false) then raise exception 'MCP quota lease assertion: %', message; end if; end; $$;
select pg_temp.assert_lease(not has_function_privilege('anon', 'public.zodiacs_mcp_quota_lease_v2(text,text,integer)', 'execute'), 'anonymous lease denied');
select pg_temp.assert_lease(not has_function_privilege('authenticated', 'public.zodiacs_mcp_quota_lease_v2(text,text,integer)', 'execute'), 'authenticated lease denied');
select pg_temp.assert_lease(has_function_privilege('service_role', 'public.zodiacs_mcp_quota_lease_v2(text,text,integer)', 'execute'), 'service role may lease');
select pg_temp.assert_lease((select not prosecdef from pg_proc where oid = 'public.zodiacs_mcp_quota_lease_v2(text,text,integer)'::regprocedure), 'lease is security invoker');
select pg_temp.assert_lease((select proconfig @> array['search_path=""'] from pg_proc where oid = 'public.zodiacs_mcp_quota_lease_v2(text,text,integer)'::regprocedure), 'lease pins an empty search_path');

do $$ begin
  begin perform public.zodiacs_mcp_quota_lease_v2('caller-supplied', 'event', 1); raise exception 'scope accepted';
  exception when invalid_parameter_value then null; end;
  begin perform public.zodiacs_mcp_quota_lease_v2('preview', null, 1); raise exception 'null kind accepted';
  exception when invalid_parameter_value then null; end;
  begin perform public.zodiacs_mcp_quota_lease_v2('preview', 'request', null); raise exception 'null size accepted';
  exception when invalid_parameter_value then null; end;
  begin perform public.zodiacs_mcp_quota_lease_v2('preview', 'request', 0); raise exception 'empty lease accepted';
  exception when invalid_parameter_value then null; end;
  begin perform public.zodiacs_mcp_quota_lease_v2('preview', 'request', 26); raise exception 'oversized request lease accepted';
  exception when invalid_parameter_value then null; end;
  begin perform public.zodiacs_mcp_quota_lease_v2('preview', 'event', 6); raise exception 'oversized event lease accepted';
  exception when invalid_parameter_value then null; end;
end; $$;

-- Start from no rows. The table refuses a count above the new ceilings.
delete from zodiacs_mcp_private.quota;
do $$ begin
  begin insert into zodiacs_mcp_private.quota values ('preview', 'event', now(), 61); raise exception '61 events stored';
  exception when check_violation then null; end;
  begin insert into zodiacs_mcp_private.quota values ('preview', 'request', now(), 241); raise exception '241 requests stored';
  exception when check_violation then null; end;
end; $$;

-- A new row opens its first window.
select pg_temp.assert_lease((public.zodiacs_mcp_quota_lease_v2('production', 'event', 3) ->> 'granted')::integer = 3, 'a new row grants the whole lease');
select pg_temp.assert_lease((select used = 3 and expires_at > clock_timestamp() + interval '55 seconds' from zodiacs_mcp_private.quota where scope = 'production' and kind = 'event'), 'a new row opens a 60-second window');
-- Stay in one backend. If preempted across expiry, the RPC correctly opens a
-- fresh window. Repeat until we observe the final fraction of a millisecond.
do $$ declare reply jsonb; begin
  for attempt in 1..50 loop
    update zodiacs_mcp_private.quota set used = 3, expires_at = clock_timestamp() + interval '950 microseconds'
      where scope = 'production' and kind = 'event';
    reply := public.zodiacs_mcp_quota_lease_v2('production', 'event', 2);
    if (reply ->> 'expires_in_ms')::integer = 0 then
      perform pg_temp.assert_lease((reply ->> 'granted')::integer = 0, 'a sub-millisecond window cannot grant slots');
      perform pg_temp.assert_lease((select used = 3 from zodiacs_mcp_private.quota where scope = 'production' and kind = 'event'),
        'a sub-millisecond window does not charge slots');
      return;
    end if;
  end loop;
  raise exception 'Did not observe the final fraction of a window';
end; $$;
delete from zodiacs_mcp_private.quota;

create temporary table lease_results (kind text, granted integer, expires_in_ms integer);
-- Hold the table until every contender is sent, so all backends race together.
-- 60 backends ask for 5 request slots each (300) against a ceiling of 240.
begin;
lock table zodiacs_mcp_private.quota in access exclusive mode;
do $$ declare i integer; name text; begin
  for i in 1..60 loop
    name := 'lease_' || i;
    perform dblink_connect(name, format('host=127.0.0.1 port=%s dbname=%L user=%L', current_setting('port'), current_database(), current_user));
    perform dblink_exec(name, 'set role service_role');
    perform dblink_exec(name, 'set statement_timeout = ''15s''');
    perform dblink_send_query(name, 'select public.zodiacs_mcp_quota_lease_v2(''preview'', ''request'', 5)');
  end loop;
end; $$;
select pg_sleep(0.05);
select pg_temp.assert_lease((select bool_and(dblink_is_busy('lease_' || i) = 1) from generate_series(1,60) i), 'all 60 request backends blocked before release');
commit;
do $$ declare i integer; begin
  for i in 1..60 loop
    insert into lease_results select 'request', (r.lease ->> 'granted')::integer, (r.lease ->> 'expires_in_ms')::integer from dblink_get_result('lease_' || i) as r(lease jsonb);
    perform * from dblink_get_result('lease_' || i) as r(lease jsonb);
  end loop;
end; $$;
select pg_temp.assert_lease((select sum(granted) = 240 from lease_results where kind = 'request'), 'exactly 240 of 300 concurrently leased request slots granted');
select pg_temp.assert_lease((select count(*) = 48 from lease_results where kind = 'request' and granted = 5), 'whole leases until the ceiling');
select pg_temp.assert_lease((select bool_and(expires_in_ms between 1 and 60000) from lease_results where kind = 'request'), 'every answer says when its window ends');
select pg_temp.assert_lease((select used = 240 from zodiacs_mcp_private.quota where scope = 'preview' and kind = 'request'), 'request count never exceeds 240');

-- 60 backends ask for 2 event slots each (120) against a ceiling of 60; one window only.
begin;
lock table zodiacs_mcp_private.quota in access exclusive mode;
do $$ declare i integer; begin
  for i in 1..60 loop perform dblink_send_query('lease_' || i, 'select public.zodiacs_mcp_quota_lease_v2(''preview'', ''event'', 2)'); end loop;
end; $$;
commit;
do $$ declare i integer; begin
  for i in 1..60 loop
    insert into lease_results select 'event', (r.lease ->> 'granted')::integer, (r.lease ->> 'expires_in_ms')::integer from dblink_get_result('lease_' || i) as r(lease jsonb);
    perform * from dblink_get_result('lease_' || i) as r(lease jsonb);
  end loop;
end; $$;
select pg_temp.assert_lease((select sum(granted) = 60 from lease_results where kind = 'event'), 'exactly 60 of 120 concurrently leased event slots granted');
select pg_temp.assert_lease((select used = 60 from zodiacs_mcp_private.quota where scope = 'preview' and kind = 'event'), 'event count never exceeds 60');

-- A full window grants nothing, changes nothing, and says how long until it ends.
select pg_temp.assert_lease((select (l ->> 'granted')::integer = 0 and (l ->> 'expires_in_ms')::integer between 1 and 60000 from public.zodiacs_mcp_quota_lease_v2('preview', 'event', 1) as l), 'exhausted event window refused with its end');
select pg_temp.assert_lease((select used = 60 from zodiacs_mcp_private.quota where scope = 'preview' and kind = 'event'), 'refusal changes nothing');
-- The single-slot v1 call still refuses once its own 40 are used.
select pg_temp.assert_lease(not public.zodiacs_mcp_quota_reserve_v1('preview', 'request'), 'v1 refuses a window past its own ceiling');
-- Production has its own rows.
select pg_temp.assert_lease((public.zodiacs_mcp_quota_lease_v2('production', 'request', 25) ->> 'granted')::integer = 25, 'preview and production scopes independent');

-- Release an expired, previously full row to 30 v1 callers and 30 v2 callers
-- together. Both generations must charge the same new window after the lock.
begin;
update zodiacs_mcp_private.quota set expires_at = clock_timestamp() where scope = 'preview' and kind = 'event';
do $$ begin
  for i in 1..60 loop
    perform dblink_send_query('lease_' || i, case when i % 2 = 0 then
      'select public.zodiacs_mcp_quota_reserve_v1(''preview'', ''event'')::integer' else
      'select (public.zodiacs_mcp_quota_lease_v2(''preview'', ''event'', 2) ->> ''granted'')::integer' end);
  end loop;
end; $$;
commit;
do $$ declare total integer := 0; slots integer; begin
  for i in 1..60 loop
    select r.granted into strict slots from dblink_get_result('lease_' || i) as r(granted integer);
    total := total + slots;
    perform * from dblink_get_result('lease_' || i) as r(granted integer);
    perform dblink_disconnect('lease_' || i);
  end loop;
  perform pg_temp.assert_lease(total = 60, 'mixed callers share one 60-slot window after rollover');
  perform pg_temp.assert_lease((select used = total from zodiacs_mcp_private.quota where scope = 'preview' and kind = 'event'),
    'the new window records every mixed admission exactly once');
end; $$;

-- After the window ends, the next lease opens a new one by the database clock.
update zodiacs_mcp_private.quota set expires_at = clock_timestamp() - interval '1 millisecond' where scope = 'preview' and kind = 'event';
select pg_temp.assert_lease((public.zodiacs_mcp_quota_lease_v2('preview', 'event', 4) ->> 'granted')::integer = 4, 'an ended window resets');
select pg_temp.assert_lease((select used = 4 and expires_at > clock_timestamp() + interval '55 seconds' from zodiacs_mcp_private.quota where scope = 'preview' and kind = 'event'), 'the new window counts from the reset');

-- A rolled-back lease leaves the count as it was.
begin;
select public.zodiacs_mcp_quota_lease_v2('preview', 'event', 5);
rollback;
select pg_temp.assert_lease((select used = 4 from zodiacs_mcp_private.quota where scope = 'preview' and kind = 'event'), 'rollback consumes nothing');

-- Browser roles cannot reach the rows or the lease.
set role anon;
do $$ begin
  begin perform public.zodiacs_mcp_quota_lease_v2('preview', 'event', 1); raise exception 'anon leased';
  exception when insufficient_privilege then null; end;
end; $$;
reset role;
delete from zodiacs_mcp_private.quota;
