# Life Dashboard

One app for tasks and notes (Tally), training (Tempo), meals and shopping (Plateful), habits, mood and health.

**Sample data for now:** weather and news. Anything else is labeled "Sample" until you sign in or start using it.

## Run it

```sh
npm install
npm run dev      # http://localhost:5173/Life-Dashboard/
npm test
npm run build
```

It works without any setup. Data is then saved in the browser only.

## Sign-in and syncing

Use the Supabase project Tally already uses, so there is one account for everything.

1. In the **SQL Editor**, run the files in `supabase/migrations` in order.
2. Under **Authentication > URL Configuration**, add these redirect URLs:
   - `http://localhost:5173/Life-Dashboard/**`
   - `https://<username>.github.io/Life-Dashboard/**`
   - `https://<username>.github.io/Tempo/` and `https://<username>.github.io/Plateful/`, to sign in there too
3. Copy `.env.example` to `.env.local` and fill in the project URL and publishable key.
4. For the published site, add the same two values in GitHub under
   **Settings > Secrets and variables > Actions > Variables**.

To bring in what is already in Tempo or Plateful on another device, open that app there and sign in from its settings.

## Garmin

The import runs in a Supabase Edge Function, which alone holds the Garmin key.

1. Publish the function:

   ```sh
   npx supabase login
   npx supabase functions deploy garmin-sync --no-verify-jwt --project-ref <project id>
   ```

2. In Supabase, under **Edge Functions > Secrets**, add:
   - `GARMIN_KEY`: your Personal API key
   - `GARMIN_OWNER`: your account id, shown in the dashboard under **Settings > Account > Garmin**

   Never put the key in GitHub or in a variable that starts with `VITE_`.
3. Press **Sync now** in the same place. The first import covers six months; **Import a year** goes further back.

After that it syncs when you open the dashboard. Garmin's keys expire and Garmin emails a week before. Replace
`GARMIN_KEY` with the new key then.

## Update Tally, Tempo or Plateful

Their tabs run copies kept in `vendor/`. After changing one of them:

```sh
npm run update:tally   # or update:tempo, update:plateful
npm test               # checks that the dashboard still follows their rules
```

This copies the last commit of the branch checked out in the folder next to this one, such as `../Tally`.

## Publish

In GitHub, set **Settings > Pages > Source** to **GitHub Actions**, then push to `main`.
GitHub Pages is free for public repositories.

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for how it is built.
