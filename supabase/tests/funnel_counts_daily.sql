-- Disposable PostgreSQL only. The five anonymous funnel counts (ZOD-428).
\set ON_ERROR_STOP on
create extension if not exists dblink;
create function pg_temp.assert_funnel(ok boolean, message text) returns void language plpgsql as $$
begin if not coalesce(ok, false) then raise exception 'Funnel counts assertion: %', message; end if; end; $$;

select pg_temp.assert_funnel(not has_function_privilege('public', 'public.funnel_count_v1(text,text)', 'execute'), 'PUBLIC RPC denied');
select pg_temp.assert_funnel(not has_function_privilege('anon', 'public.funnel_count_v1(text,text)', 'execute'), 'anonymous RPC denied');
select pg_temp.assert_funnel(not has_function_privilege('authenticated', 'public.funnel_count_v1(text,text)', 'execute'), 'authenticated RPC denied');
select pg_temp.assert_funnel(has_function_privilege('service_role', 'public.funnel_count_v1(text,text)', 'execute'), 'service role may count');
select pg_temp.assert_funnel(not has_schema_privilege('anon', 'funnel_private', 'usage'), 'anonymous schema denied');
select pg_temp.assert_funnel(not has_schema_privilege('authenticated', 'funnel_private', 'usage'), 'authenticated schema denied');
select pg_temp.assert_funnel(not has_table_privilege('anon', 'funnel_private.daily_counts', 'select'), 'anonymous read denied');
select pg_temp.assert_funnel(not has_table_privilege('anon', 'funnel_private.daily_counts', 'insert'), 'anonymous write denied');
select pg_temp.assert_funnel(not has_table_privilege('authenticated', 'funnel_private.daily_counts', 'select'), 'authenticated read denied');
select pg_temp.assert_funnel(not has_table_privilege('authenticated', 'funnel_private.daily_counts', 'update'), 'authenticated write denied');
select pg_temp.assert_funnel(has_table_privilege('service_role', 'funnel_private.daily_counts', 'select'), 'service role may read the totals');
select pg_temp.assert_funnel(not has_table_privilege('service_role', 'funnel_private.daily_counts', 'delete'), 'service role cannot delete counts');
select pg_temp.assert_funnel(not has_table_privilege('service_role', 'funnel_private.daily_counts', 'truncate'), 'service role cannot truncate counts');
select pg_temp.assert_funnel((select not prosecdef and 'search_path=""' = any(proconfig) from pg_proc where oid = 'public.funnel_count_v1(text,text)'::regprocedure), 'RPC is security invoker with an empty search path');
select pg_temp.assert_funnel((select relrowsecurity from pg_class where oid = 'funnel_private.daily_counts'::regclass), 'RLS enabled');
select pg_temp.assert_funnel((select array_agg(attname::text order by attnum) = array['day_utc', 'scope', 'event', 'count']
  from pg_attribute where attrelid = 'funnel_private.daily_counts'::regclass and attnum > 0 and not attisdropped), 'only day, scope, step and count columns');
select pg_temp.assert_funnel((select array_agg(m[1] order by m[1])
  from pg_constraint c, regexp_matches(pg_get_constraintdef(c.oid), '''([^'']*)''', 'g') m
  where c.conrelid = 'funnel_private.daily_counts'::regclass and c.contype = 'c' and pg_get_constraintdef(c.oid) like '%event%')
  = array['chart_completed', 'chart_saved_local', 'chart_started', 'profile_opened_with_save', 'return_today_d2_d7'], 'the table names the five steps and no other');

do $$ begin
  begin perform public.funnel_count_v1('preview', 'chart_viewed'); raise exception 'unknown step accepted';
  exception when invalid_parameter_value then null; end;
  begin perform public.funnel_count_v1('preview', 'Chart_Started'); raise exception 'mixed-case step accepted';
  exception when invalid_parameter_value then null; end;
  begin perform public.funnel_count_v1('preview', ' chart_started'); raise exception 'padded step accepted';
  exception when invalid_parameter_value then null; end;
  begin perform public.funnel_count_v1('preview', '1990-06-15'); raise exception 'birth date accepted as a step';
  exception when invalid_parameter_value then null; end;
  begin perform public.funnel_count_v1('preview', '203.0.113.7'); raise exception 'address accepted as a step';
  exception when invalid_parameter_value then null; end;
  begin perform public.funnel_count_v1('preview', ''); raise exception 'empty step accepted';
  exception when invalid_parameter_value then null; end;
  begin perform public.funnel_count_v1('preview', null); raise exception 'null step accepted';
  exception when invalid_parameter_value then null; end;
  begin perform public.funnel_count_v1('caller-supplied', 'chart_started'); raise exception 'unknown scope accepted';
  exception when invalid_parameter_value then null; end;
  begin perform public.funnel_count_v1(null, 'chart_started'); raise exception 'null scope accepted';
  exception when invalid_parameter_value then null; end;
  -- The table itself refuses free text and empty counts, even from a writer that bypasses the function.
  begin insert into funnel_private.daily_counts values (current_date, 'preview', 'visitor 4f1c opened /today/', 1); raise exception 'free text stored';
  exception when check_violation then null; end;
  begin insert into funnel_private.daily_counts values (current_date, 'preview', 'chart_viewed', 1); raise exception 'unknown step stored';
  exception when check_violation then null; end;
  begin insert into funnel_private.daily_counts values (current_date, 'staging', 'chart_started', 1); raise exception 'unknown scope stored';
  exception when check_violation then null; end;
  begin insert into funnel_private.daily_counts values (current_date, 'preview', 'chart_started', 0); raise exception 'empty count stored';
  exception when check_violation then null; end;
end; $$;
select pg_temp.assert_funnel((select count(*) = 0 from funnel_private.daily_counts), 'refused counts leave no row');

-- Each of the five steps is counted, in its own row.
select public.funnel_count_v1('preview', step)
  from unnest(array['chart_started', 'chart_completed', 'chart_saved_local', 'profile_opened_with_save', 'return_today_d2_d7']) as step;
select pg_temp.assert_funnel((select count(*) = 5 and bool_and(count = 1) and count(distinct event) = 5 from funnel_private.daily_counts), 'all five steps counted once');
select public.funnel_count_v1('production', 'chart_started');
select pg_temp.assert_funnel((select count = 1 from funnel_private.daily_counts where scope = 'production' and event = 'chart_started')
  and (select count = 1 from funnel_private.daily_counts where scope = 'preview' and event = 'chart_started'), 'scopes are counted apart');
delete from funnel_private.daily_counts;

-- Browser roles cannot count even when they call the function directly.
begin;
set local role anon;
do $$ begin
  begin perform public.funnel_count_v1('preview', 'chart_started'); raise exception 'anonymous call counted';
  exception when insufficient_privilege then null; end;
end; $$;
rollback;
begin;
set local role authenticated;
do $$ begin
  begin perform public.funnel_count_v1('production', 'return_today_d2_d7'); raise exception 'authenticated call counted';
  exception when insufficient_privilege then null; end;
end; $$;
rollback;

-- Hold the table until every contender is sent, so all backends race for two rows.
begin;
lock table funnel_private.daily_counts in access exclusive mode;
do $$ declare i integer; name text; begin
  for i in 1..24 loop
    name := 'funnel_' || i;
    perform dblink_connect(name, format('host=127.0.0.1 port=%s dbname=%L user=%L', current_setting('port'), current_database(), current_user));
    perform dblink_exec(name, 'set role service_role');
    perform dblink_exec(name, 'set statement_timeout = ''15s''');
    perform dblink_send_query(name, format('select public.funnel_count_v1(%L, %L)', 'production',
      (array['chart_started', 'chart_completed'])[i % 3 / 2 + 1]));
  end loop;
end; $$;
select pg_sleep(0.05);
select pg_temp.assert_funnel((select bool_and(dblink_is_busy('funnel_' || i) = 1) from generate_series(1, 24) i), 'all 24 backends blocked before release');
commit;
do $$ declare i integer; begin
  for i in 1..24 loop
    perform * from dblink_get_result('funnel_' || i) as r(result text);
    perform * from dblink_get_result('funnel_' || i) as r(result text);
    perform dblink_disconnect('funnel_' || i);
  end loop;
end; $$;
-- i % 3 / 2 is 1 for i % 3 = 2 (eight of 24), so 16 starts and 8 completions.
select pg_temp.assert_funnel((select count = 16 from funnel_private.daily_counts where event = 'chart_started'), 'all 16 concurrent starts counted');
select pg_temp.assert_funnel((select count = 8 from funnel_private.daily_counts where event = 'chart_completed'), 'all 8 concurrent completions counted');

-- The day comes from the database clock in UTC, whatever the session time zone.
delete from funnel_private.daily_counts;
create temporary table funnel_clock as select (clock_timestamp() at time zone 'UTC')::date as first_day;
set time zone 'Pacific/Kiritimati';
select public.funnel_count_v1('production', 'chart_saved_local');
set time zone 'Etc/GMT+12';
select public.funnel_count_v1('production', 'chart_saved_local');
reset time zone;
select pg_temp.assert_funnel((select count(*) = 1 and bool_and(count = 2 and day_utc between (select first_day from funnel_clock) and (clock_timestamp() at time zone 'UTC')::date)
  from funnel_private.daily_counts), 'both counts land on the UTC date');
update funnel_private.daily_counts set day_utc = day_utc - 1;
select public.funnel_count_v1('production', 'chart_saved_local');
select pg_temp.assert_funnel((select count(*) = 2 and sum(count) = 3 and bool_or(count = 1 and day_utc = (clock_timestamp() at time zone 'UTC')::date)
  from funnel_private.daily_counts), 'a new day starts a new row and leaves earlier days unchanged');

begin;
set local role service_role;
select public.funnel_count_v1('production', 'profile_opened_with_save');
do $$ begin
  if (select count(*) from funnel_private.daily_counts) <> 3 then raise exception 'Funnel counts assertion: service role reads the totals'; end if;
end; $$;
rollback;
select pg_temp.assert_funnel((select count(*) = 2 from funnel_private.daily_counts), 'aborted count rolls back');

-- The report (scripts/funnel-counts-report.mjs): one scope's totals by UTC day,
-- read only, and for the service role alone.
select pg_temp.assert_funnel(not has_function_privilege('public', 'public.funnel_counts_report_v1(text,integer)', 'execute'), 'PUBLIC report denied');
select pg_temp.assert_funnel(not has_function_privilege('anon', 'public.funnel_counts_report_v1(text,integer)', 'execute'), 'anonymous report denied');
select pg_temp.assert_funnel(not has_function_privilege('authenticated', 'public.funnel_counts_report_v1(text,integer)', 'execute'), 'authenticated report denied');
select pg_temp.assert_funnel(has_function_privilege('service_role', 'public.funnel_counts_report_v1(text,integer)', 'execute'), 'service role may read the report');
select pg_temp.assert_funnel((select not prosecdef and provolatile = 's' and 'search_path=""' = any(proconfig) from pg_proc where oid = 'public.funnel_counts_report_v1(text,integer)'::regprocedure), 'report is stable, security invoker, with an empty search path');
select pg_temp.assert_funnel((select count(*) = 1 from pg_proc where proname = 'funnel_counts_report_v1'), 'one report function and no other signature');
select pg_temp.assert_funnel((select relrowsecurity from pg_class where oid = 'funnel_private.daily_counts'::regclass), 'RLS still enabled beside the report');

-- Browser roles cannot read the totals, and a stray execute grant would not
-- open them either: the report reads with the caller's own rights.
begin;
set local role anon;
do $$ begin
  begin perform public.funnel_counts_report_v1('production', 7); raise exception 'anonymous report read';
  exception when insufficient_privilege then null; end;
end; $$;
rollback;
begin;
set local role authenticated;
do $$ begin
  begin perform public.funnel_counts_report_v1('preview', 7); raise exception 'authenticated report read';
  exception when insufficient_privilege then null; end;
end; $$;
rollback;
begin;
grant execute on function public.funnel_counts_report_v1(text, integer) to anon, authenticated;
set local role anon;
do $$ begin
  begin perform public.funnel_counts_report_v1('production', 7); raise exception 'a stray grant opened the totals to anon';
  exception when insufficient_privilege then null; end;
end; $$;
reset role;
set local role authenticated;
do $$ begin
  begin perform public.funnel_counts_report_v1('production', 7); raise exception 'a stray grant opened the totals to authenticated';
  exception when insufficient_privilege then null; end;
end; $$;
rollback;
select pg_temp.assert_funnel(not has_function_privilege('anon', 'public.funnel_counts_report_v1(text,integer)', 'execute'), 'the stray grant rolled back');

-- Only the two scopes and 1 to 90 days, even for the service role.
begin;
set local role service_role;
do $$ declare report_scope text; report_days integer; begin
  foreach report_scope in array array[null, '', 'Production', ' production', 'staging', 'all', 'production, preview'] loop
    begin perform public.funnel_counts_report_v1(report_scope, 7);
      raise exception 'Funnel counts assertion: report took scope %', coalesce(report_scope, 'null');
    exception when invalid_parameter_value then null; end;
  end loop;
  foreach report_days in array array[null, 0, -1, 91, 365, 2147483647, -2147483648] loop
    begin perform public.funnel_counts_report_v1('production', report_days);
      raise exception 'Funnel counts assertion: report took % days', coalesce(report_days::text, 'null');
    exception when invalid_parameter_value then null; end;
  end loop;
end; $$;
rollback;

-- Exact totals: every day of the window, oldest first, each step in order, 0
-- where nothing was counted, and nothing from the other scope or outside the
-- window. A cell is written as 'days before today, step, count'.
create function pg_temp.assert_funnel_report(report_scope text, report_days integer, counted text[], total bigint) returns void language plpgsql as $$
declare
  today constant date := (now() at time zone 'UTC')::date;
  steps constant text[] := array['chart_started', 'chart_completed', 'chart_saved_local', 'profile_opened_with_save', 'return_today_d2_d7'];
  found_rows bigint;
  found_total bigint;
  in_order boolean;
  cells text[];
begin
  select count(*), coalesce(sum(r.count), 0),
      coalesce(bool_and(r.day_utc = today - (report_days - 1) + ((r.n - 1) / 5)::integer and r.event = steps[((r.n - 1) % 5)::integer + 1]), false),
      coalesce(array_agg((today - r.day_utc) || ' ' || r.event || ' ' || r.count order by r.n) filter (where r.count <> 0), '{}')
    into found_rows, found_total, in_order, cells
    from public.funnel_counts_report_v1(report_scope, report_days) with ordinality as r(day_utc, event, count, n);
  if found_rows <> report_days * 5 or not in_order then
    raise exception 'Funnel counts assertion: % report for % days has % rows, in order: %', report_scope, report_days, found_rows, in_order;
  end if;
  if cells is distinct from counted or found_total <> total then
    raise exception 'Funnel counts assertion: % report for % days holds % (total %)', report_scope, report_days, cells, found_total;
  end if;
end; $$;

-- One transaction, so the fixture and every report share the same UTC date.
begin;
delete from funnel_private.daily_counts;
insert into funnel_private.daily_counts (day_utc, scope, event, count)
  select (now() at time zone 'UTC')::date - fixture.back, fixture.scope, fixture.event, fixture.count
  from (values
    (0, 'production', 'chart_started', 40), (0, 'production', 'chart_completed', 30), (0, 'production', 'chart_saved_local', 12),
    (0, 'production', 'profile_opened_with_save', 5), (0, 'production', 'return_today_d2_d7', 2),
    (3, 'production', 'chart_started', 7), (6, 'production', 'return_today_d2_d7', 1),
    (7, 'production', 'chart_started', 1000), (89, 'production', 'chart_completed', 9), (90, 'production', 'chart_completed', 500),
    (-1, 'production', 'chart_started', 777),
    (0, 'preview', 'chart_started', 3), (0, 'preview', 'chart_completed', 99), (3, 'preview', 'chart_started', 1)
  ) as fixture(back, scope, event, count);
set local role service_role;
select pg_temp.assert_funnel_report('production', 7, array['6 return_today_d2_d7 1', '3 chart_started 7', '0 chart_started 40', '0 chart_completed 30',
  '0 chart_saved_local 12', '0 profile_opened_with_save 5', '0 return_today_d2_d7 2'], 97);
select pg_temp.assert_funnel_report('preview', 7, array['3 chart_started 1', '0 chart_started 3', '0 chart_completed 99'], 103);
select pg_temp.assert_funnel_report('production', 1, array['0 chart_started 40', '0 chart_completed 30', '0 chart_saved_local 12',
  '0 profile_opened_with_save 5', '0 return_today_d2_d7 2'], 89);
select pg_temp.assert_funnel_report('preview', 1, array['0 chart_started 3', '0 chart_completed 99'], 102);
select pg_temp.assert_funnel_report('production', 8, array['7 chart_started 1000', '6 return_today_d2_d7 1', '3 chart_started 7', '0 chart_started 40',
  '0 chart_completed 30', '0 chart_saved_local 12', '0 profile_opened_with_save 5', '0 return_today_d2_d7 2'], 1097);
select pg_temp.assert_funnel_report('production', 90, array['89 chart_completed 9', '7 chart_started 1000', '6 return_today_d2_d7 1', '3 chart_started 7',
  '0 chart_started 40', '0 chart_completed 30', '0 chart_saved_local 12', '0 profile_opened_with_save 5', '0 return_today_d2_d7 2'], 1106);
select pg_temp.assert_funnel_report('preview', 90, array['3 chart_started 1', '0 chart_started 3', '0 chart_completed 99'], 103);
rollback;

-- The report writes nothing: it answers inside a read-only transaction, and
-- the totals are as they were.
begin read only;
set local role service_role;
do $$ begin
  if (select count(*) from public.funnel_counts_report_v1('production', 7)) <> 35 then
    raise exception 'Funnel counts assertion: the report answers in a read-only transaction';
  end if;
end; $$;
commit;
select pg_temp.assert_funnel((select count(*) = 2 and sum(count) = 3 from funnel_private.daily_counts), 'the report leaves the totals as they were');
select 'Funnel counts SQL passed: permissions, five steps and nothing else, 24 concurrent backends without lost counts, UTC day, rollover and rollback, and a read-only report for the service role alone' as result;
