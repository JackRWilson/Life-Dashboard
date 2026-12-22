-- The mood-log function saves check-ins from the watch with the service role.
grant select, insert on public.mood_entries to service_role;
