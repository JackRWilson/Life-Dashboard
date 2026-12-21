# Life Dashboard

One place for tasks (Tally), training (Tempo), meals (Plateful), habits and health.

**Working now:** the dashboard with customizable widgets, the full Tally app and its tasks (when signed in), the Habits app, Insights, Settings and themes.
**Sample data for now:** workouts, meals, health, weather and news. These are labeled "Sample" in the app.

## Run it

```sh
npm install
npm run dev      # http://localhost:5173/Life-Dashboard/
npm test
npm run build
```

It works without any setup. Habits are saved in the browser until you add Supabase.

## Tally tasks and synced habits (optional)

Use the Supabase project Tally already uses. That is how the dashboard sees your tasks.

1. In the **SQL Editor**, run the files in `supabase/migrations` in order.
2. Under **Authentication > URL Configuration**, add these redirect URLs:
   `http://localhost:5173/Life-Dashboard/**` and `https://<username>.github.io/Life-Dashboard/**`.
3. Copy `.env.example` to `.env.local` and fill in the project URL and publishable key.
4. For the published site, add the same two values in GitHub under
   **Settings > Secrets and variables > Actions > Variables**.

## Update Tally

The Tally tab runs a copy of the published app from `vendor/tally`. After releasing a new Tally version:

```sh
npm run update:tally   # copies ../Tally as last committed
npm test               # checks that the dashboard still follows Tally's rules
```

## Publish

In GitHub, set **Settings > Pages > Source** to **GitHub Actions**, then push to `main`.
GitHub Pages is free for public repositories.

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for how it is built and how the other apps will be connected.
