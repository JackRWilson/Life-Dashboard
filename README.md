# Orbit

One app for tasks and notes (Tally), training (Tempo), meals and shopping (Plateful), habits, mood and health.

Anything without real data yet is labeled "Sample" until you sign in or start using it.
Weather comes from Open-Meteo for the city you choose in Settings; news is read from a few public RSS feeds.

## Run it

```sh
npm install
npm run dev      # http://localhost:5173/Life-Dashboard/
npm test
npm run build
```

It works without any setup. Data is then saved in the browser only.

## On your phone

Orbit installs as an app from the browser: it opens full screen from its own icon, and opens without a connection.

- **iPhone:** open the site in Safari, tap **Share**, then **Add to Home Screen**.
- **Android:** open it in Chrome, tap **⋮**, then **Install app** (or **Add to Home screen**).

Sign in again inside the installed app: on iPhone it keeps its own sign-in, apart from Safari's. Updates arrive
by themselves the next time it opens with a connection. The icon and the install details are in `public/`.

## Sign-in and syncing

Use the Supabase project Tally already uses, so there is one account for everything.

1. In the **SQL Editor**, run the files in `supabase/migrations` in order. Later ones only add to earlier
   ones, so after an update, run just the new files (0006 lets Orbit's settings follow you between devices).
2. Under **Authentication > URL Configuration**, add these redirect URLs:
   - `http://localhost:5173/Life-Dashboard/**`
   - `https://<username>.github.io/Life-Dashboard/**`
   - `https://<username>.github.io/Tempo/` and `https://<username>.github.io/Plateful/`, to sign in there too
3. Copy `.env.example` to `.env.local` and fill in the project URL and publishable key.
4. For the published site, add the same two values in GitHub under
   **Settings > Secrets and variables > Actions > Variables**.

To bring in what is already in Tempo or Plateful on another device, open that app there and sign in from its settings.

## Supabase functions

Three small functions run on Supabase: `garmin-sync` (Garmin import), `mood-log` (moods from the watch)
and `news` (headlines). Publish them all, and again after they change:

```sh
npx supabase login
npx supabase functions deploy --project-ref <project id>
```

The project id is the part of your Supabase URL before `.supabase.co`.

## Garmin

The import runs in `garmin-sync`, which alone holds the Garmin key.

1. Publish the functions (above).

2. In Supabase, under **Edge Functions > Secrets**, add:
   - `GARMIN_KEY`: your Personal API key
   - `GARMIN_OWNER`: your account id, shown in Orbit under **Settings > Account > Garmin**

   Never put the key in GitHub or in a variable that starts with `VITE_`.
3. Press **Sync now** in the same place. The first import covers six months; **Import a year** goes further back.

After that it syncs when you open Orbit and every 30 minutes while it's open. Garmin's keys expire and
Garmin emails a week before. Replace `GARMIN_KEY` with the new key then.

To sync every 30 minutes while Orbit is closed too, give Supabase's scheduler its own token:

1. Make a long random token (at least 32 characters) and set it as the function secret `CRON_TOKEN`.
2. In the SQL editor, keep the function's address and the same token in Vault:
   ```sql
   select vault.create_secret('https://<project>.supabase.co/functions/v1/garmin-sync', 'garmin_sync_url');
   select vault.create_secret('<the token>', 'garmin_cron_token');
   ```
3. Publish `garmin-sync` again and run `supabase/migrations/20261222000001_garmin_schedule.sql`.

## Mood Check-in watch app

The watch app (in `../hourly-mood-watch`) asks just before each hour, around the clock (not in Do Not
Disturb or sleep mode). Its prompt opens a Garmin-style menu of moods, starting on Neutral; the one you
pick goes straight to `mood-log` through the Garmin Connect app on your phone. Moods wait on the watch
when the phone is away, and go with the next background check (every 5 minutes).

1. In Supabase, under **Edge Functions > Secrets**, add `MOOD_TOKEN`: the token in the watch app's
   `source/Secrets.mc`. It can only add moods to your account. Never put it in GitHub.
2. `GARMIN_OWNER` is the same secret the Garmin import uses.

## Update Tally, Tempo or Plateful

Their tabs run copies kept in `vendor/`. After changing one of them:

```sh
npm run update:tally   # or update:tempo, update:plateful
npm test               # checks that Orbit still follows their rules
```

This copies the last commit of the branch checked out in the folder next to this one, such as `../Tally`.

## Publish

In GitHub, set **Settings > Pages > Source** to **GitHub Actions**, then push to `main`.
GitHub Pages is free for public repositories.

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for how it is built.
