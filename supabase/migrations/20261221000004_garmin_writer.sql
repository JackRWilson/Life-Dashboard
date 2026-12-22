-- The garmin-sync function writes with the service role. Newer Supabase projects don't give
-- that role access to new tables on their own, so the import was refused (403).
grant select, insert, update on public.activities, public.health_daily, public.sync_runs to service_role;
