# RinkPulse — Division & Team Hockey Stats

Static division and team hockey stats site powered by Spordle Play game JSONs and hosted on **Firebase Hosting (free Spark tier)**.

## Project Structure

- `scripts/fetch_games.py` — Downloads new or unapproved game JSON files into `schedule_*_json/`.
- `scripts/build_stats.py` — Aggregates all `schedule_*_json/*.json` files into compact, privacy-scrubbed datasets in `public/data/`.
- `src/` — React + TypeScript + Tailwind CSS dashboard (Standings, Favorite Teams, Skater & Goalie Leaders, Team Hubs, Game Box Scores).
- `firebase.json` — Firebase Hosting configuration (SPA routing + cache headers).
- `update_and_deploy.ps1` — One-command update, build, and deploy script for Windows.
- `.github/workflows/update-and-deploy.yml` — Optional GitHub Actions workflow (manual trigger or scheduled cron).

## First-Time Firebase Setup (Free Spark Plan)

1. Create a free project in the [Firebase Console](https://console.firebase.google.com/) (Spark plan — no billing required).
2. Log in and link your local folder to your Firebase project:
   ```powershell
   firebase.cmd login
   firebase.cmd use --add
   ```
3. Run your first build & deploy:
   ```powershell
   .\update_and_deploy.ps1 -SkipFetch
   ```

## Routine Season Updates & Adding Divisions

List all available divisions in Spordle:
```powershell
python scripts/fetch_games.py --list
```

Add one or more new divisions (for example `U11 A` or all `U15` tiers) and rebuild stats:
```powershell
python scripts/fetch_games.py --divisions "U11 A" "U13 A"
python scripts/build_stats.py
```

Or fetch every division in the league:
```powershell
python scripts/fetch_games.py --all
```

Once a division folder exists locally, running `.\update_and_deploy.ps1` automatically syncs **all tracked divisions**, rebuilds `public/data/`, builds `dist/`, and deploys to Firebase Hosting. You can also pass `-Divisions "U15 B"` or `-AllDivisions` directly.

## Local Preview

```powershell
npm.cmd run stats
npm.cmd run dev
```

## Optional GitHub Actions Automation

To enable one-click or nightly automatic updates via GitHub Actions:
1. Push this repo to GitHub.
2. Add repository secret `FIREBASE_SERVICE_ACCOUNT` (generated via `firebase.cmd init hosting:github` or Firebase Console Service Accounts).
3. Add repository variable `FIREBASE_PROJECT_ID` with your Firebase project ID.
4. Uncomment the `schedule:` block in `.github/workflows/update-and-deploy.yml` if you want nightly updates, or trigger **Actions → Update Stats & Deploy to Firebase Hosting → Run workflow**.
