-- Shared records for Tally, Tempo, Plateful and Garmin.
-- Nothing reads or writes these yet: each is adopted when its app is integrated.
-- See docs/ARCHITECTURE.md. Units are SI (kg, metres, seconds) unless named otherwise.
--
-- source + external_id identify a record in the app or service it came from, so that
-- repeating an import updates rows instead of duplicating them.

-- Tally ----------------------------------------------------------------------

create table public.tasks (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users on delete cascade,
  title        text not null,
  notes        text,
  tag          text,
  due_on       date,
  due_time     time,
  completed_at timestamptz,
  recurrence   jsonb, -- a Tally repeat rule; null for a one-off task
  source       text not null default 'tally',
  external_id  text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (user_id, id),
  unique (user_id, source, external_id)
);
create index tasks_user_due on public.tasks (user_id, due_on);

-- What happened to one day of a repeating task.
create table public.task_occurrences (
  task_id  uuid not null,
  date     date not null,
  user_id  uuid not null default auth.uid(),
  status   text not null check (status in ('done', 'skipped')),
  primary key (task_id, date),
  foreign key (user_id, task_id) references public.tasks (user_id, id) on delete cascade
);

create table public.calendar_events (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users on delete cascade,
  title        text not null,
  starts_at    timestamptz not null,
  ends_at      timestamptz not null check (ends_at >= starts_at),
  all_day      boolean not null default false,
  notes        text,
  source       text not null default 'tally',
  external_id  text,
  unique (user_id, source, external_id)
);
create index calendar_events_user_start on public.calendar_events (user_id, starts_at);

-- Garmin (written only by Edge Functions with the service role) ----------------

create table public.activities (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users on delete cascade,
  source       text not null default 'garmin',
  external_id  text not null,
  sport        text not null,
  name         text,
  started_at   timestamptz not null,
  local_date   date not null,
  duration_s   integer not null,
  distance_m   numeric,
  avg_hr       smallint,
  max_hr       smallint,
  calories     integer,
  metrics      jsonb not null default '{}', -- sport-specific: pace, power, cadence, swolf
  unique (user_id, id),
  unique (user_id, source, external_id)
);
create index activities_user_date on public.activities (user_id, local_date);

create table public.health_daily (
  user_id            uuid not null references auth.users on delete cascade,
  date               date not null,
  sleep_minutes      smallint,
  sleep_deep_min     smallint,
  sleep_light_min    smallint,
  sleep_rem_min      smallint,
  sleep_awake_min    smallint,
  sleep_score        smallint,
  resting_hr         smallint,
  avg_hr             smallint,
  hrv_ms             smallint,
  steps              integer,
  stress_avg         smallint,
  body_battery_high  smallint,
  body_battery_low   smallint,
  weight_kg          numeric(5, 2),
  body_fat_pct       numeric(4, 1),
  updated_at         timestamptz not null default now(),
  primary key (user_id, date)
);

create table public.sync_runs (
  id           bigint generated always as identity primary key,
  user_id      uuid not null references auth.users on delete cascade,
  provider     text not null,
  status       text not null check (status in ('running', 'succeeded', 'failed')),
  started_at   timestamptz not null default now(),
  finished_at  timestamptz,
  records      integer not null default 0,
  message      text
);
create index sync_runs_latest on public.sync_runs (user_id, provider, started_at desc);

-- Tempo ----------------------------------------------------------------------

create table public.workouts (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null default auth.uid() references auth.users on delete cascade,
  planned_on       date not null,
  sport            text not null,
  title            text not null,
  planned_minutes  smallint,
  details          jsonb not null default '{}', -- Tempo's steps, sets and weights
  status           text not null default 'planned' check (status in ('planned', 'done', 'skipped')),
  actual_minutes   smallint,
  effort           smallint check (effort between 1 and 10),
  activity_id      uuid, -- the Garmin recording of this workout, if there is one
  source           text not null default 'tempo',
  external_id      text,
  updated_at       timestamptz not null default now(),
  unique (user_id, source, external_id),
  foreign key (user_id, activity_id) references public.activities (user_id, id) on delete set null (activity_id)
);
create index workouts_user_date on public.workouts (user_id, planned_on);

-- Plateful -------------------------------------------------------------------

create table public.meals (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users on delete cascade,
  name          text not null,
  ingredients   jsonb not null default '[]',
  steps         jsonb not null default '[]',
  prep_minutes  smallint,
  cook_minutes  smallint,
  servings      smallint,
  tags          text[] not null default '{}',
  source_url    text,
  favorite      boolean not null default false,
  source        text not null default 'plateful',
  external_id   text,
  updated_at    timestamptz not null default now(),
  unique (user_id, id),
  unique (user_id, source, external_id)
);

create table public.meal_plan_entries (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid(),
  date         date not null,
  meal_id      uuid not null,
  source       text not null default 'plateful',
  external_id  text,
  unique (user_id, source, external_id),
  foreign key (user_id, meal_id) references public.meals (user_id, id) on delete cascade
);
create index meal_plan_entries_user_date on public.meal_plan_entries (user_id, date);

-- Access ---------------------------------------------------------------------

do $$
declare t text;
begin
  -- Yours to read and write.
  foreach t in array array['tasks', 'task_occurrences', 'calendar_events', 'workouts', 'meals', 'meal_plan_entries'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "own rows" on public.%I for all to authenticated
      using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
  -- Imported from Garmin: the browser can only read.
  foreach t in array array['activities', 'health_daily', 'sync_runs'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "read own rows" on public.%I for select to authenticated
      using ((select auth.uid()) = user_id)', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
  end loop;
end $$;
