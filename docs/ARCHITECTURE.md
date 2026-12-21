# Architecture

One React app, one repository, one Supabase project. Each app is a module under `src/modules`.

```
src/
  app/       Router and shell (navigation, page transitions)
  core/      Dates, local storage, theme, Supabase client, sign-in, list of modules
  ui/        Shared components and charts
  modules/   dashboard, tally, tempo, plateful, habits, health, weather, news, insights, settings
supabase/migrations/   Database schema and access rules
```

## Decisions

**One data hook per source.** Widgets and pages never know where data comes from. Placeholder
data lives in `tally/sample.ts`, `tempo/workouts.ts`, `plateful/meals.ts` and `health/health.ts`.
To connect a real source, change that file; its callers stay as they are.

**Works without an account.** Habits are kept in the browser until you sign in, then in Supabase.
Both use the same functions in `habits/model.ts`, so they behave the same way.

**One Supabase project, shared with Tally.** Free plans limit the number of active projects, and
one project means one account across apps. Table names don't clash with Tally's `tally_data`.

**Access is enforced in the database.** Row level security limits each table to its owner. Garmin
tables are read-only from the browser: only Edge Functions, using the service role, can write.

**Native page transitions.** Slides use the browser's View Transitions API through React Router.
Browsers without it switch pages instantly. No animation library is needed.

**Hand-written charts.** `ui/charts.tsx` covers columns, lines and scatter in a few hundred lines.

## Integrating the existing apps

All the apps are served from `jackrwilson.github.io`, so in one browser they share storage. The
dashboard can read their data without changing them, and the standalone apps keep working.
It also means every key this app writes must start with `life.` (see `core/store.ts`).

| App | Data today | First step | Later |
| --- | --- | --- | --- |
| Tally | `tally_data`, one JSON document per user, with a `version` for conflicts | **Done:** tasks are read and edited in place (see below) | Notes and month view; move to `tasks` once Tally itself uses it |
| Tempo | `localStorage['tempo.v1']` | Read it on the same device; ticks go through Tempo's own format | Sync through `workouts` |
| Plateful | IndexedDB (Dexie); already React and TypeScript | Move its `features/` in as a module | Sync through `meals` and `meal_plan_entries` |

**One owner per record.** Until an app itself uses the shared tables, its current storage stays the
source of truth. Copying records into both places would let them drift apart.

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
Scheduled job -> Edge Function (holds the key) -> activities, health_daily, sync_runs -> dashboard (read only)
```

- The key is an Edge Function secret (`supabase secrets set`), never a `VITE_` variable.
- Imports upsert on `(user_id, source, external_id)` or `(user_id, date)`, so repeats don't duplicate.
- `sync_runs` provides the sync status shown in Settings.
- The function writes to one fixed user id, so nobody else's account can use the key.
- **Check first:** confirm what Garmin's API access offers a personal account before building this.
