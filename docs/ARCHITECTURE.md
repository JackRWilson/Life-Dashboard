# Architecture

Orbit is one React app, one repository, one Supabase project. Each app is a module under `src/modules`.

```
src/
  app/       Router and shell (sidebar, bottom bar and buddy, seasonal particles, page transitions)
  core/      Dates, local storage, theme, Supabase client, sign-in, list of modules
  ui/        Shared components and charts
  modules/   dashboard, tally, tempo, plateful, habits, mood, health, weather, news, insights, settings
vendor/                Copies of Tally, Tempo and Plateful
build/                 Turns those copies into modules
supabase/              Database schema and access rules, Garmin import
```

## Decisions

**One data hook per source.** Widgets and pages use `useTasks`, `useWorkouts`, `useMeals`, `useHealth`
and so on, and never know where the data comes from. A source that isn't connected returns sample data.

**Works without an account.** Habits are kept in the browser until you sign in, then in Supabase.
Both use the same functions in `habits/model.ts`, so they behave the same way.

**One Supabase project, shared with Tally.** Free plans limit the number of active projects, and
one project means one account across apps. Table names don't clash with Tally's `tally_data`.

**Access is enforced in the database.** Row level security limits each table to its owner. Garmin
tables are read-only from the browser: only Edge Functions, using the service role, can write.

**Native page transitions.** Slides use the browser's View Transitions API through React Router.
Browsers without it switch pages instantly. No animation library is needed.

**Hand-written charts.** `ui/charts.tsx` covers columns, lines and scatter in a few hundred lines.

**One look, from Tally.** `styles/base.css` holds Tally's colors, borders and sizes as variables. The
`tempo-host.css` and `plateful-host.css` files map those apps onto them. Themes, including the seasonal
ones, set `data-theme` and `data-seasonal` on `<html>`; the month's color is in `core/season.ts`.

**One settings page.** Hosted apps hide the settings that the dashboard's page covers, and their gear
opens the matching section. Changes go through each app's own settings, so they also apply in the
standalone app. The dashboard's theme overrides theirs while they are hosted.

**One bottom bar, one buddy.** Every page shares Orbit's bottom bar (`app/OrbitBar.tsx`). Tally's buddy
stands on it: Tally's own `buddy.js` runs once for all of Orbit as the hosted page `tally/buddy`, and the
Tally page gets it as its `TallyBuddy`, so Tally never runs a second one. Pages put their details in the
bar with `<BarContent>`. Tally and Tempo lend their own status bars to it (`HostedApp.lend`), so their
buttons keep working. Seasonal particles (`app/SeasonFx.tsx`) cover every page; hosted apps' own stay off.

**Home fills itself.** On a computer the layout is a list of lines you make by dropping widgets beside or between
each other (`dashboard/lines.ts`); each line always fills the width. Phones and narrow windows keep an order of
their own, which `dashboard/arrange.ts` turns into full lines.

**Settings follow the account.** Theme, week start, Home's layout, the news topic and the weather city are kept
in this browser and in `app_data`'s "orbit" row (`core/settingsSync.ts`); for each, the copy changed last wins.

**Garmin and training.** `modules/tempo/coach.ts` turns Garmin's sleep, HRV, resting heart rate and Body Battery
into a readiness score against your own two-week baseline. Beside Tempo's Today and Progress (`TempoCoach.tsx`)
it can ease today's harder sessions through Tempo's own "Make easier", tick off sessions Garmin recorded,
and give Tempo Garmin's resting heart rate for its zones.

## Integrating the existing apps

All the apps are served from `jackrwilson.github.io`, so in one browser they share storage. The
dashboard can read their data without changing them, and the standalone apps keep working.
It also means every key this app writes must start with `life.` (see `core/store.ts`).

| App | Its own storage | Synced through |
| --- | --- | --- |
| Tally | `tally_data`, one document per user | `tally_data` |
| Tempo | `localStorage['tempo.v1']` | `app_data`, one row per user, app and key |
| Plateful | IndexedDB (Dexie) | `app_data`; photos in a private storage bucket |

**One owner per record.** Each app's own storage and format stay the source of truth. The dashboard
reads and changes them through the app's own code, so records are never kept in two formats.

## Hosting an existing app

The tabs are the real apps, running in the page without iframes. Tally and Tempo are plain HTML and
JavaScript:

- `vendor/` holds copies made with `npm run update:<app>`. Don't edit them by hand.
- `build/hosted-app.ts` turns the page into a module. Its scripts run in one function with stand-ins
  for `window` and `document`; its CSS is limited to the app's element with `@scope`, and the
  dashboard's CSS (`src/styles`) is kept out of it.
- `src/core/hosted.ts` provides the stand-ins. Lookups see only the app's element, and events stop
  while it is off screen, so its shortcuts never fire on other pages. The app keeps its state.
- They use the dashboard's Supabase connection, so there is one sign-in.
- Each app checks for a host object (`TALLY_HOST`, `TEMPO_HOSTED`) that the dashboard provides. Without
  it, the app behaves as it always has.

Plateful is already React, so its source is built with the dashboard and mounted as a component.
`@scope` needs Chrome 118, Safari 17.4 or Firefox 146.

## How Tally editing works

`tally_data` holds a user's whole Tally in one document, so a careless save could undo changes made
elsewhere. `tally/sync.ts` never saves a copy it merged itself:

- Each click is a small operation (`tally/ops.ts`) applied to the latest version. The save only goes
  through if that version is still current; otherwise it reloads and applies the operation again.
- Notes, settings and unknown fields pass through unchanged.
- It never creates a document, and becomes read-only if `version` is not the format in `tally/core.ts`.
  **When Tally's format changes, update `TALLY_FORMAT` and the rules there.**

## Garmin

```
Dashboard opens or "Sync now" -> Edge Function (holds the key) -> activities, health_daily, sync_runs -> dashboard
```

- `supabase/functions/garmin-sync` uses Garmin's free Personal API. Setup is in the README.
- The function accepts only the account in `GARMIN_OWNER`, so nobody else can use the key.
- Browsers can read these tables but not write them.
- Each sync fetches the last few days again, since watches sync late. Repeats update rows, never add any.
- `sync_runs` provides the status shown in Settings, and skips automatic syncs less than ten minutes after the last one.

## Mood

`mood_entries` uses the scale of the Mood Check-in watch app: seven levels, stored as -3 to +3.

The watch can't sign in with Google, so it sends a long random token to `mood-log` instead. The token can
only add moods for `GARMIN_OWNER`. Each mood's id comes from its time, so a resend never adds a copy.

## Weather and news

- Weather comes straight from Open-Meteo in the browser: free, no key. It only gets the chosen city's
  position, rounded to two decimals.
- Browsers can't read most news feeds (no CORS), so the `news` function reads them. It only fetches the
  feeds listed in it, only for signed-in users, and keeps them for ten minutes. Stories are shown as plain
  text; links must be http or https and open in a new tab.
