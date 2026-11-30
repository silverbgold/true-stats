# True Stats

Soccer stats you can trust: no spin, just the true numbers. One codebase for **iOS, Android and web** (Expo). English first; Portuguese and Spanish are built in (Settings) and can be made the default again in `src/i18n.tsx`.

First launch target: **Brasileirão 2027**, alongside the top European leagues.

## What's in the app

| Tab | What it does |
| --- | --- |
| Matches | Recent results, live and upcoming matches across all leagues, filterable by league |
| Leagues | Brasileirão, Premier League, LaLiga, Champions League, Serie A, Bundesliga, Ligue 1, Primeira Liga, Eredivisie: table, matches, top scorers |
| Ranking | **Players**: per league and position, scored on every main stat (attack, creation, passing, defence, goalkeeping, results, discipline). Each row shows its category points; tap a player for the full stat × points breakdown. **World teams**: every club on one table: (points per game × 20 + goal difference per game × 10) × published league strength |
| Settings | Language (pt / en / es, defaults to the phone's language) and data source |

## Run it

```bash
npm install
npm run web        # or: npm run android / npm run ios (Expo Go)
EXPO_PUBLIC_DEMO=1 npm run web   # generated demo data, no network
```

## Website

The web app is live at **https://silverbgold.github.io/true-stats/** (live ESPN data), with a demo copy on generated data at **https://silverbgold.github.io/true-stats/demo/**. GitHub Pages publishes the root of `main`, so to update it:

```bash
npm run build:pages   # rebuilds web/, demo/ and 404.html
git add web demo 404.html && git commit -m "Update website" && git push
```

## Data

Live scores, tables and team pages come straight from ESPN's public soccer feeds (`src/espn.ts`); no API key is needed. ESPN's feeds are unofficial and its terms restrict commercial use, so a licensed provider is needed before launch.

**Player stats** come from a data job, `scripts/build-stats.mjs`. For every league it reads every squad, every player's season stats, and the line-ups of every finished match (for each player's wins, draws and losses), then writes `data/<league>.json`, published with the website. Photos: ESPN headshots where they exist, otherwise Wikimedia Commons photos matched on name **and** date of birth, with credits shown in the app. It is run by hand for now:

```bash
node scripts/build-stats.mjs        # all leagues, a few minutes
node scripts/build-stats.mjs BSA    # one league
git add data && git commit -m "Update player stats" && git push
```

The Matches screen works like FotMob: a day picker, a Favorites card (teams you star), then one collapsible card per league, with favorite leagues first. Live scores refresh every 30 seconds. Tap any team for its profile.

## Caching proxy and firewall

`supabase/functions/football` is an optional caching proxy in front of ESPN (set `EXPO_PUBLIC_API_BASE` to use it). At scale, ESPN should see one cached server, not every phone. Every request passes `firewall.ts`:

1. Only `GET`/`OPTIONS`
2. Browser requests must come from an allowed origin (native apps send none)
3. URL length cap, no request bodies
4. Only ESPN soccer feeds the app uses (exact hosts and path shapes), so it can't be used as an open proxy
5. Only known upstream parameters, each validated
6. Per-IP rate limit (60/min) with a 10-minute ban after repeated abuse
7. Security headers on every response; block reasons are logged, never echoed

```bash
supabase secrets set ALLOWED_ORIGINS=https://truestats.app,https://www.truestats.app
supabase functions deploy football --no-verify-jwt
npm test          # scoring + firewall
npm run typecheck
```

## Scoring

All formulas live in `src/scoring.ts` and are unit-tested in `src/scoring.test.ts`. Every leaderboard row prints its own calculation so anyone can check it by hand.

## Brand

The logo kit lives in `brand/`: the Tick crest (a club crest whose off-centre point is a check mark), the custom TRUE STATS wordmark, colour and one-colour versions, web and app icons, social profile pictures and banners, a presentation board and the usage guide (`brand/GUIDELINES.md`).

```bash
python3 brand/build.py        # logo masters (SVG) from exact geometry
node brand/social.mjs         # social profile picture and banners
node brand/app-assets.mjs     # app icon, Android adaptive icon, splash, favicon, header logo
```
