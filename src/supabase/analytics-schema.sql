-- OnDemand Analytics — event ingestion + aggregation layer.
-- Run this in the Supabase SQL Editor (same project as the CRM schema).

create table if not exists analytics_events (
  id uuid default gen_random_uuid() primary key,
  app_id text not null default 'ondemand' check (char_length(app_id) <= 60),
  event_name text not null check (char_length(event_name) <= 200),
  distinct_id text not null check (char_length(distinct_id) <= 200),
  device_id text check (char_length(device_id) <= 200),
  session_id text check (char_length(session_id) <= 200),
  properties jsonb default '{}' check (pg_column_size(properties) <= 16384),
  client_ts timestamptz,
  created_at timestamptz default now()
);

create index if not exists analytics_events_created_idx on analytics_events (created_at);
create index if not exists analytics_events_name_idx on analytics_events (event_name, created_at);
create index if not exists analytics_events_distinct_idx on analytics_events (distinct_id, created_at);

alter table analytics_events enable row level security;

-- The SDK writes with the public anon key (like a Mixpanel project token):
-- anyone can insert events, only signed-in team members can read them.
create policy "Anyone can insert analytics events"
  on analytics_events for insert
  to anon, authenticated
  with check (true);

create policy "Authenticated users can read analytics events"
  on analytics_events for select
  to authenticated
  using (true);

alter publication supabase_realtime add table analytics_events;

-- Aggregations run server-side so the dashboard stays fast at any event volume.
-- All functions are security invoker, so the read policy above still applies.

create or replace function analytics_totals(from_ts timestamptz, to_ts timestamptz)
returns table(events bigint, users bigint, sessions bigint)
language sql stable as $$
  select count(*) as events,
         count(distinct distinct_id) as users,
         count(distinct session_id) as sessions
  from analytics_events
  where created_at >= from_ts and created_at < to_ts;
$$;

create or replace function analytics_daily_stats(from_ts timestamptz, to_ts timestamptz)
returns table(bucket timestamptz, events bigint, users bigint)
language sql stable as $$
  select date_trunc('day', created_at) as bucket,
         count(*) as events,
         count(distinct distinct_id) as users
  from analytics_events
  where created_at >= from_ts and created_at < to_ts
  group by 1
  order by 1;
$$;

create or replace function analytics_hourly_stats(from_ts timestamptz, to_ts timestamptz)
returns table(bucket timestamptz, events bigint, users bigint)
language sql stable as $$
  select date_trunc('hour', created_at) as bucket,
         count(*) as events,
         count(distinct distinct_id) as users
  from analytics_events
  where created_at >= from_ts and created_at < to_ts
  group by 1
  order by 1;
$$;

create or replace function analytics_top_events(from_ts timestamptz, to_ts timestamptz, lim int default 12)
returns table(event_name text, events bigint, users bigint)
language sql stable as $$
  select e.event_name,
         count(*) as events,
         count(distinct e.distinct_id) as users
  from analytics_events e
  where e.created_at >= from_ts and e.created_at < to_ts
  group by 1
  order by 2 desc
  limit lim;
$$;

create or replace function analytics_event_names(from_ts timestamptz)
returns table(event_name text)
language sql stable as $$
  select distinct e.event_name
  from analytics_events e
  where e.created_at >= from_ts
  order by 1
  limit 200;
$$;

-- Investor-grade growth metrics: DAU/WAU/MAU now, plus the immediately
-- preceding equivalent window for period-over-period growth.
create or replace function analytics_active_users()
returns table(dau bigint, wau bigint, mau bigint, prev_dau bigint, prev_wau bigint, prev_mau bigint)
language sql stable as $$
  select
    (select count(distinct distinct_id) from analytics_events
      where created_at >= now() - interval '1 day') as dau,
    (select count(distinct distinct_id) from analytics_events
      where created_at >= now() - interval '7 days') as wau,
    (select count(distinct distinct_id) from analytics_events
      where created_at >= now() - interval '30 days') as mau,
    (select count(distinct distinct_id) from analytics_events
      where created_at >= now() - interval '2 days'
        and created_at < now() - interval '1 day') as prev_dau,
    (select count(distinct distinct_id) from analytics_events
      where created_at >= now() - interval '14 days'
        and created_at < now() - interval '7 days') as prev_wau,
    (select count(distinct distinct_id) from analytics_events
      where created_at >= now() - interval '60 days'
        and created_at < now() - interval '30 days') as prev_mau;
$$;

-- Weekly retention cohorts: users grouped by first-seen week, then the
-- number still active in each subsequent week.
create or replace function analytics_weekly_retention(weeks_back int default 8)
returns table(cohort_week date, cohort_size bigint, week_offset int, active_users bigint)
language sql stable as $$
  with firsts as (
    select distinct_id, date_trunc('week', min(created_at))::date as cohort_week
    from analytics_events
    group by 1
  ),
  recent as (
    select * from firsts
    where cohort_week >= date_trunc('week', now() - make_interval(weeks => weeks_back))::date
  ),
  cohorts as (
    select cohort_week, count(*) as cohort_size
    from recent
    group by 1
  ),
  activity as (
    select f.cohort_week,
           ((date_trunc('week', e.created_at)::date - f.cohort_week) / 7)::int as week_offset,
           count(distinct e.distinct_id) as active_users
    from analytics_events e
    join recent f using (distinct_id)
    group by 1, 2
  )
  select c.cohort_week, c.cohort_size, a.week_offset, a.active_users
  from cohorts c
  join activity a using (cohort_week)
  where a.week_offset >= 0
  order by 1, 3;
$$;

-- Feature-usage breakdown: split an event (or all events) by a property value,
-- e.g. "Agent Call" by agent name, or "$pageview" by $path.
create or replace function analytics_property_breakdown(
  prop text,
  from_ts timestamptz,
  to_ts timestamptz,
  event_filter text default null,
  lim int default 12
)
returns table(value text, events bigint, users bigint)
language sql stable as $$
  select coalesce(e.properties->>prop, '(not set)') as value,
         count(*) as events,
         count(distinct e.distinct_id) as users
  from analytics_events e
  where e.created_at >= from_ts and e.created_at < to_ts
    and (event_filter is null or e.event_name = event_filter)
  group by 1
  order by 2 desc
  limit lim;
$$;

-- Which property keys exist on recent events, for the breakdown picker.
create or replace function analytics_property_keys(from_ts timestamptz, event_filter text default null)
returns table(key text, occurrences bigint)
language sql stable as $$
  select k as key, count(*) as occurrences
  from analytics_events e,
       lateral jsonb_object_keys(coalesce(e.properties, '{}'::jsonb)) as k
  where e.created_at >= from_ts
    and (event_filter is null or e.event_name = event_filter)
  group by 1
  order by 2 desc
  limit 100;
$$;

-- Per-user explorer: ranked user list with usage rollups. "tokens" sums the
-- numeric `tokens` property across the user's events (agent calls).
create or replace function analytics_users_list(
  from_ts timestamptz,
  to_ts timestamptz,
  search text default null,
  lim int default 50
)
returns table(
  distinct_id text,
  events bigint,
  sessions bigint,
  tokens numeric,
  first_seen timestamptz,
  last_seen timestamptz
)
language sql stable as $$
  select e.distinct_id,
         count(*) as events,
         count(distinct e.session_id) as sessions,
         coalesce(sum(case when e.properties->>'tokens' ~ '^[0-9]+(\.[0-9]+)?$'
                           then (e.properties->>'tokens')::numeric else 0 end), 0) as tokens,
         min(e.created_at) as first_seen,
         max(e.created_at) as last_seen
  from analytics_events e
  where e.created_at >= from_ts and e.created_at < to_ts
    and (search is null or e.distinct_id ilike '%' || search || '%')
  group by 1
  order by 2 desc
  limit lim;
$$;

-- One user's event mix in the period.
create or replace function analytics_user_top_events(uid text, from_ts timestamptz, to_ts timestamptz)
returns table(event_name text, events bigint)
language sql stable as $$
  select e.event_name, count(*) as events
  from analytics_events e
  where e.distinct_id = uid
    and e.created_at >= from_ts and e.created_at < to_ts
  group by 1
  order by 2 desc
  limit 10;
$$;

-- One user's usage split by a property: models, agents, plugins, paths…
-- "total" sums the numeric `tokens` property per value, so the same call
-- answers both "which models" and "tokens per model".
create or replace function analytics_user_breakdown(
  uid text,
  prop text,
  from_ts timestamptz,
  to_ts timestamptz,
  lim int default 10
)
returns table(value text, events bigint, tokens numeric)
language sql stable as $$
  select e.properties->>prop as value,
         count(*) as events,
         coalesce(sum(case when e.properties->>'tokens' ~ '^[0-9]+(\.[0-9]+)?$'
                           then (e.properties->>'tokens')::numeric else 0 end), 0) as tokens
  from analytics_events e
  where e.distinct_id = uid
    and e.created_at >= from_ts and e.created_at < to_ts
    and e.properties ? prop
  group by 1
  order by 2 desc
  limit lim;
$$;

-- Sum a numeric property across the period (e.g. total tokens spent).
create or replace function analytics_property_sum(prop text, from_ts timestamptz, to_ts timestamptz)
returns numeric
language sql stable as $$
  select coalesce(sum(case when e.properties->>prop ~ '^[0-9]+(\.[0-9]+)?$'
                           then (e.properties->>prop)::numeric else 0 end), 0)
  from analytics_events e
  where e.created_at >= from_ts and e.created_at < to_ts;
$$;

-- Sequential funnel: for each step, counts users who did it *after* completing
-- the previous step (earliest-occurrence matching, Mixpanel-style).
create or replace function analytics_funnel(step_names text[], from_ts timestamptz, to_ts timestamptz)
returns table(step_index int, step_name text, user_count bigint)
language plpgsql volatile as $$
declare
  i int;
  n int := coalesce(array_length(step_names, 1), 0);
begin
  if n = 0 then return; end if;

  drop table if exists _funnel_users;
  create temp table _funnel_users on commit drop as
    select e.distinct_id, min(e.created_at) as reached_at
    from analytics_events e
    where e.event_name = step_names[1]
      and e.created_at >= from_ts and e.created_at < to_ts
    group by e.distinct_id;

  step_index := 1;
  step_name := step_names[1];
  select count(*) into user_count from _funnel_users;
  return next;

  for i in 2..n loop
    drop table if exists _funnel_next;
    create temp table _funnel_next on commit drop as
      select e.distinct_id, min(e.created_at) as reached_at
      from analytics_events e
      join _funnel_users f
        on f.distinct_id = e.distinct_id and e.created_at > f.reached_at
      where e.event_name = step_names[i]
        and e.created_at >= from_ts and e.created_at < to_ts
      group by e.distinct_id;

    drop table _funnel_users;
    alter table _funnel_next rename to _funnel_users;

    step_index := i;
    step_name := step_names[i];
    select count(*) into user_count from _funnel_users;
    return next;
  end loop;

  drop table if exists _funnel_users;
end;
$$;
