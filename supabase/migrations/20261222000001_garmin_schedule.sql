-- Syncs Garmin every 30 minutes, even while Orbit is closed.
--
-- Supabase calls the garmin-sync function on a schedule with its own token. Before this runs:
--   1. Make a long random token (at least 32 characters) and set it as the function secret CRON_TOKEN.
--   2. Keep the function's address and the same token in Vault, under these names:
--        select vault.create_secret('https://<project>.supabase.co/functions/v1/garmin-sync', 'garmin_sync_url');
--        select vault.create_secret('<the token>', 'garmin_cron_token');
-- Until both are in Vault the schedule does nothing. The function itself skips a sync that ran in the last 10 minutes.

create extension if not exists pg_cron;
create extension if not exists pg_net;

select cron.unschedule('garmin-sync') where exists (select 1 from cron.job where jobname = 'garmin-sync');
select cron.schedule('garmin-sync', '*/30 * * * *', $$
  select net.http_post(
    url := url.decrypted_secret,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-token', token.decrypted_secret),
    body := '{}'::jsonb,
    timeout_milliseconds := 60000
  )
  from vault.decrypted_secrets url, vault.decrypted_secrets token
  where url.name = 'garmin_sync_url' and token.name = 'garmin_cron_token'
$$);
