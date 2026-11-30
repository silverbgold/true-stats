# True Stats

Soccer stats you can trust: no spin, just the true numbers. One codebase for **iOS, Android and web** (Expo), in **Portuguese, English and Spanish**.

First launch target: **Brasileirão 2027**, alongside the top European leagues.

## What's in the app

| Tab | What it does |
| --- | --- |
| Matches | Recent results, live and upcoming matches across all leagues, filterable by league |
| Leagues | Brasileirão, Premier League, LaLiga, Champions League, Serie A, Bundesliga, Ligue 1, Primeira Liga, Eredivisie: table, matches, top scorers |
| Truth Check | Check a claim ("he has at least 10 goals") against the real numbers, with context (penalties, per-game rate) |
| Settings | Language (pt / en / es, defaults to the phone's language) and data source |

## Run it

```bash
npm install
npm run web        # or: npm run android / npm run ios (Expo Go)
```

Without `EXPO_PUBLIC_API_BASE` the app uses generated **demo data** and shows a banner saying so.

## Live data

Stats come from [football-data.org](https://www.football-data.org/) (free tier covers every league above, including Brasileirão Série A). The app never holds the API key: it calls a proxy in `supabase/functions/football`.

```bash
supabase secrets set FOOTBALL_DATA_TOKEN=<key>
supabase secrets set ALLOWED_ORIGINS=https://truestats.app,https://www.truestats.app
supabase functions deploy football --no-verify-jwt
```

Then set `EXPO_PUBLIC_API_BASE=https://<project>.supabase.co/functions/v1/football` (see `.env.example`).

## Firewall

The proxy is the app's only server-side entry point, and every request passes `supabase/functions/football/firewall.ts`:

1. Only `GET`/`OPTIONS`
2. Browser requests must come from an allowed origin (native apps send none)
3. URL length cap, no request bodies
4. Only the endpoints the app uses
5. Only known query parameters, each validated (league codes, dates, numbers); date windows capped at 10 days
6. Per-IP rate limit (60/min) with a 10-minute ban after repeated abuse
7. Security headers on every response; block reasons are logged, never echoed

The rate limiter is in memory, so it is per server instance. For launch, put the web app and API behind a CDN/WAF (e.g. Cloudflare) for network-level DDoS protection.

```bash
npm run test:firewall
npm run typecheck
```
