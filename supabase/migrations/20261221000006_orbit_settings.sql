-- Orbit's own settings (theme, week start, Home layout, news topic, weather city) follow you
-- between devices: one more document in app_data, beside Tempo's and Plateful's.
alter table public.app_data drop constraint if exists app_data_app_check;
alter table public.app_data add constraint app_data_app_check check (app in ('tempo', 'plateful', 'orbit'));
