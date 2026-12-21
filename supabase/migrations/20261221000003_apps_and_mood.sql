-- Synced copies of Tempo and Plateful: one document per user and app, like Tally's tally_data.
-- The apps themselves read and write these, on their own or inside the dashboard.

create table public.app_data (
  user_id     uuid not null default auth.uid() references auth.users on delete cascade,
  app         text not null check (app in ('tempo', 'plateful')),
  data        jsonb not null,
  version     integer not null default 1 check (version > 0), -- goes up with every save, to detect conflicts
  updated_at  timestamptz not null default now(),
  primary key (user_id, app)
);

alter table public.app_data enable row level security;
create policy "own rows" on public.app_data for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
revoke all on public.app_data from anon, authenticated;
grant select, insert, update, delete on public.app_data to authenticated;

-- Plateful's meal photos: private files, each in a folder named after its owner's id.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('plateful-photos', 'plateful-photos', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy "own plateful photos" on storage.objects for all to authenticated
  using (bucket_id = 'plateful-photos' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'plateful-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- Mood check-ins, on the seven-step scale of the Hourly Mood Check app: -3 very bad to 3 very good.
create table public.mood_entries (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users on delete cascade,
  at          timestamptz not null default now(),
  local_date  date not null, -- the day it belongs to where the user was
  score       smallint not null check (score between -3 and 3),
  note        text not null default '' check (char_length(note) <= 500)
);
create index mood_entries_user_date on public.mood_entries (user_id, local_date);
alter table public.mood_entries enable row level security;
create policy "own rows" on public.mood_entries for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
revoke all on public.mood_entries from anon, authenticated;
grant select, insert, update, delete on public.mood_entries to authenticated;
