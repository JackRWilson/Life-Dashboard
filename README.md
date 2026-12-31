# Orbit

A personal dashboard that brings your day into one place: tasks and notes, training, meals and shopping,
habits, mood and health, with the weather and the news on the home page. It runs in the browser, installs
on your phone as an app, and works with no account at all.

Fork it to build your own: every part is optional, and each app is a module you can keep, change or drop.

## Screenshots

Everything below is Orbit's built-in sample data, which it shows until you sign in or add your own.

![Home: today's tasks, habits, workout, mood, sleep and weather, and the week at a glance](docs/screenshots/home.png)

| Tempo | Habits |
| --- | --- |
| ![Tempo: today's workouts and the week's plan](docs/screenshots/tempo.png) | ![Habits: the last seven days and the past year](docs/screenshots/habits.png) |
| **Insights** | **Mood** |
| ![Insights: twelve weeks at a glance and how sleep and mood line up](docs/screenshots/insights.png) | ![Mood: today's check-ins and the month](docs/screenshots/mood.png) |

On a phone, Orbit installs as an app with its tabs along the bottom:

<p>
  <img src="docs/screenshots/phone-home.png" alt="Home on a phone, in the dark theme" width="260">
  &nbsp;
  <img src="docs/screenshots/phone-tally.png" alt="Tally on a phone: today's tasks" width="260">
</p>

## What's in it

| Tab | What it does |
| --- | --- |
| **Home** | Today at a glance: tasks, workout, meals, habits, mood, health, weather, headlines, and a word and a fun fact each day. Apps you don't use can be turned off in Settings |
| **Tally** | Tasks by day, notes and lists ([its own app](https://github.com/JackRWilson/Tally)) |
| **Tempo** | Training plan, workouts and a guide to each stretch ([its own app](https://github.com/JackRWilson/Tempo)) |
| **Plateful** | Meal plan, recipes and the shopping list ([its own app](https://github.com/JackRWilson/Plateful)) |
| **Habits** | Daily habits with streaks and milestones |
| **Mood** | A mood log by the hour, by hand or from a Garmin watch |
| **Insights** | How sleep, training, habits and mood line up over time |
| **Settings** | One page for the theme, weather place, account and every app's options |

Anything without real data yet is labeled "Sample" until you sign in or start using it.
Weather comes from [Open-Meteo](https://open-meteo.com) for the city you choose in Settings; news is read
from a few public RSS feeds.

**Looks.** The theme follows your device, or is always light or dark. On top of it, by default, the
month's seasonal colours and the live weather: the sky, clouds, rain or snow outside, and light and dark
following the sun. Holiday decorations (lights, tinsel, pumpkins and so on, on the holidays) are off by
default; turn them on in **Settings > General**, where you can also add your own days.

## Run it

```sh
npm install
npm run dev      # http://localhost:5173/Life-Dashboard/
npm test
npm run build
```

It works without any setup. Data is then saved in the browser only.

You need [Node.js](https://nodejs.org) 20 or later.

## Make your own

1. **Fork** this repository on GitHub, and clone your fork.
2. **Run it** (above) to check it works. Everything except sign-in, Garmin and the watch works right away.
3. **Publish it** (below). The address is `https://<username>.github.io/<repository>/`: the build takes
   the base path from the repository's name, so you can rename the fork. Locally it is `/Life-Dashboard/`
   unless you set `BASE_PATH`.
4. **Add sign-in** (below) if you want your data on every device. Without it, data stays in the browser.
5. **Make it yours:**
   - **Tabs:** the list, their order, names and icons are in `src/core/modules.ts`; the pages are wired
     up in `src/app/router.tsx`. To drop a tab, remove it from both. The home page's cards are in
     `src/modules/dashboard`.
   - **A new tab:** add a folder in `src/modules` with a page (and a widget for Home if you like), then
     add it to `modules.ts` and `router.tsx`. `habits` is a small, complete example: a model with tests,
     a provider that saves to the browser or Supabase, a page and a widget.
   - **Colours and sizes:** `src/styles/base.css`. The seasonal colour for each month is in
     `src/core/season.ts`, and the holidays in `src/core/holidays.ts`.
   - **News feeds:** `supabase/functions/news`.
   - **Tally, Tempo and Plateful** are separate apps, copied into `vendor/` (see below). Fork those too to
     change them, or leave them as they are.

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for how the parts fit together.

## Project layout

```
src/app/        Shell, navigation, page transitions, weather and seasonal effects
src/core/       Dates, storage, theme, sign-in, the list of tabs
src/ui/         Shared components and charts
src/modules/    One folder per tab
vendor/         Copies of Tally, Tempo and Plateful
build/          Turns those copies into tabs
supabase/       Database tables and access rules, and the server functions
```

## On your phone

Orbit installs as an app from the browser: it opens full screen from its own icon, and opens without a connection.

- **iPhone:** open the site in Safari, tap **Share**, then **Add to Home Screen**.
- **Android:** open it in Chrome, tap **⋮**, then **Install app** (or **Add to Home screen**).

Sign in again inside the installed app: on iPhone it keeps its own sign-in, apart from Safari's. Updates arrive
by themselves the next time it opens with a connection. The icon and the install details are in `public/`.

## Sign-in and syncing

Optional. Create a free project at [supabase.com](https://supabase.com) (or use the one Tally already
uses, so there is one account for everything).

1. In the **SQL Editor**, run the files in `supabase/migrations` in order. Later ones only add to earlier
   ones, so after an update, run just the new files (0006 lets Orbit's settings follow you between devices).
2. Under **Authentication > URL Configuration**, add these redirect URLs:
   - `http://localhost:5173/Life-Dashboard/**`
   - `https://<username>.github.io/<repository>/**`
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
To use your own fork of one, clone it next to this folder (or pass its path: `npm run update:tally -- ../my-tally`).

## Publish

In GitHub, set **Settings > Pages > Source** to **GitHub Actions**, then push to `main`.
GitHub Pages is free for public repositories. Every push to `main` builds and publishes it again
(`.github/workflows/deploy.yml`).

## Keep secrets out

The Supabase URL and publishable key are safe in the browser: row level security keeps each person's
rows to themselves. Nothing else belongs in a `VITE_` variable or in the repository. The Garmin key, the
watch's token and the scheduler's token are Supabase function secrets only, and `.env.local` is ignored by git.

## License

[MIT](LICENSE)
