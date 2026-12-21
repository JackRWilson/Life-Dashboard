-- Habits: used by the app today. Safe to run in the project Tally already uses.

create table public.habits (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users on delete cascade,
  name        text not null check (char_length(name) between 1 and 80),
  kind        text not null check (kind in ('build', 'break')),
  days        smallint[] not null default '{0,1,2,3,4,5,6}' -- 0 = Sunday
              check (cardinality(days) between 1 and 7 and days <@ '{0,1,2,3,4,5,6}'::smallint[]),
  target      smallint not null default 1 check (target between 0 and 99),
  unit        text not null default '' check (char_length(unit) <= 20),
  started_on  date not null default current_date,
  created_at  timestamptz not null default now(),
  unique (user_id, id)
);

-- One row per habit per day. No row means zero.
create table public.habit_logs (
  habit_id    uuid not null,
  date        date not null,
  user_id     uuid not null default auth.uid(),
  value       smallint not null check (value > 0),
  primary key (habit_id, date),
  -- Including user_id means a log can never point at someone else's habit.
  foreign key (user_id, habit_id) references public.habits (user_id, id) on delete cascade
);
create index habit_logs_user_date on public.habit_logs (user_id, date);

alter table public.habits enable row level security;
alter table public.habit_logs enable row level security;

create policy "own rows" on public.habits for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own rows" on public.habit_logs for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

revoke all on public.habits, public.habit_logs from anon, authenticated;
grant select, insert, update, delete on public.habits, public.habit_logs to authenticated;
