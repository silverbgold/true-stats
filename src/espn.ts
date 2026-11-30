// ESPN adapter: maps ESPN's public JSON feeds into True Stats' data shapes.
// No API key is needed and the feeds allow browser (CORS) requests.
// These feeds are undocumented, so every field is read defensively.
import { leagueByCode } from './leagues';
import type { Match, MatchStatus, SquadPlayer, TableRow, Team, TeamProfile } from './types';

const SITE = 'https://site.api.espn.com/apis/site/v2/sports/soccer';
const STANDINGS = 'https://site.api.espn.com/apis/v2/sports/soccer';

// Optional caching proxy in front of ESPN (recommended at scale). Same paths, different host.
const PROXY = process.env.EXPO_PUBLIC_API_BASE?.replace(/\/$/, '');
const via = (url: string) => (PROXY ? `${PROXY}?u=${encodeURIComponent(url)}` : url);

/* eslint-disable @typescript-eslint/no-explicit-any */
type Json = any;

// Short in-memory cache so opening a team or switching tabs doesn't refetch.
// Scoreboards are never cached here: live scores must stay fresh.
const cache = new Map<string, { at: number; data: Promise<Json> }>();
const TTL_MS = 5 * 60_000;

async function get(url: string): Promise<Json> {
  const live = url.includes('/scoreboard');
  const hit = cache.get(url);
  if (!live && hit && Date.now() - hit.at < TTL_MS) return hit.data;
  const data = fetch(via(url)).then((res) => {
    if (!res.ok) throw new Error(`ESPN ${res.status}`);
    return res.json();
  });
  if (!live) {
    cache.set(url, { at: Date.now(), data });
    data.catch(() => cache.delete(url));
  }
  return data;
}

const slug = (code: string) => {
  const l = leagueByCode(code);
  if (!l) throw new Error(`Unknown league ${code}`);
  return l.espn;
};

const num = (v: unknown) => (typeof v === 'number' ? v : Number(v ?? NaN));
// Scores arrive as "2" on scoreboards and as { value: 2 } on team schedules.
const score = (v: Json) => (v && typeof v === 'object' ? num(v.value) : num(v));

function team(t: Json): Team {
  return {
    id: num(t?.id),
    name: t?.displayName ?? t?.name ?? '?',
    shortName: t?.shortDisplayName ?? t?.displayName,
    tla: t?.abbreviation,
    crest: t?.logo ?? t?.logos?.[0]?.href,
  };
}

// ---------- Matches / live scores ----------

function status(t: Json): MatchStatus {
  const name: string = t?.name ?? '';
  if (name.includes('POSTPONED')) return 'POSTPONED';
  if (name.includes('CANCELED') || name.includes('CANCELLED') || name.includes('ABANDONED')) return 'CANCELLED';
  if (name.includes('SUSPENDED') || name.includes('DELAYED')) return 'SUSPENDED';
  if (name === 'STATUS_HALFTIME') return 'PAUSED';
  if (t?.state === 'in') return 'IN_PLAY';
  if (t?.state === 'post') return 'FINISHED';
  return 'TIMED';
}

const ymd = (d: Date) => d.toISOString().slice(0, 10).replace(/-/g, '');

export async function espnMatches(code: string, from: Date, to: Date): Promise<Match[]> {
  // ESPN rejects date ranges, so ask for each day and merge.
  const days: Date[] = [];
  for (const d = new Date(from); d <= to; d.setUTCDate(d.getUTCDate() + 1)) days.push(new Date(d));
  const pages = await Promise.all(days.map((d) => get(`${SITE}/${slug(code)}/scoreboard?dates=${ymd(d)}`)));
  const seen = new Set<number>();
  const events: Json[] = pages.flatMap((p) => p?.events ?? []).filter((ev: Json) => {
    const id = num(ev.id);
    if (seen.has(id)) return false;
    seen.add(id);
    return true;
  });
  return events.map((ev: Json) => eventToMatch(ev, code));
}

function eventToMatch(ev: Json, code: string): Match {
  const league = leagueByCode(code);
  const comp = ev.competitions?.[0] ?? {};
  const home = comp.competitors?.find((c: Json) => c.homeAway === 'home') ?? comp.competitors?.[0];
  const away = comp.competitors?.find((c: Json) => c.homeAway === 'away') ?? comp.competitors?.[1];
  const stat = ev.status ?? comp.status;
  const st = status(stat?.type);
  const started = st === 'IN_PLAY' || st === 'PAUSED' || st === 'FINISHED';
  return {
    id: num(ev.id),
    utcDate: ev.date,
    status: st,
    matchday: null,
    clock: st === 'PAUSED' ? 'HT' : st === 'IN_PLAY' ? stat?.displayClock : undefined,
    homeTeam: team(home?.team),
    awayTeam: team(away?.team),
    score: { fullTime: started ? { home: score(home?.score), away: score(away?.score) } : { home: null, away: null } },
    competition: { code, name: league?.name ?? code },
  };
}

// ---------- League table ----------

export async function espnStandings(code: string): Promise<TableRow[]> {
  const data = await get(`${STANDINGS}/${slug(code)}/standings`);
  // Leagues have one table; take the largest group if ESPN splits it.
  const groups: Json[] = data?.children?.length ? data.children : [data];
  const entries: Json[] = groups.map((g) => g?.standings?.entries ?? []).sort((a, b) => b.length - a.length)[0] ?? [];
  const rows = entries.map((e): TableRow => {
    const stat = (n: string) => num(e.stats?.find((s: Json) => s.name === n)?.value ?? 0);
    return {
      position: stat('rank'),
      team: team(e.team),
      playedGames: stat('gamesPlayed'),
      won: stat('wins'),
      draw: stat('ties'),
      lost: stat('losses'),
      points: stat('points'),
      goalsFor: stat('pointsFor'),
      goalsAgainst: stat('pointsAgainst'),
      goalDifference: stat('pointDifferential'),
    };
  });
  return rows.sort((a, b) => a.position - b.position);
}

// ---------- Team profile ----------

const POSITIONS: Record<string, SquadPlayer['position']> = { G: 'GK', D: 'DEF', M: 'MID', F: 'FWD' };

export async function espnTeam(code: string, id: number): Promise<TeamProfile> {
  const base = `${SITE}/${slug(code)}/teams/${id}`;
  // ESPN's main team feed (`/teams/{id}`) doesn't allow browser requests, so the header
  // details (name, crest, colour, record, standing) come from the schedule feed instead.
  const [results, fixtures, roster] = await Promise.all([
    get(`${base}/schedule`),
    get(`${base}/schedule?fixture=true`).catch(() => null),
    get(`${base}/roster`).catch(() => null),
  ]);
  const t = results?.team ?? fixtures?.team ?? {};
  const [w, d, l] = String(t.recordSummary ?? '').split('-').map(Number);
  const toMatches = (data: Json) => (data?.events ?? []).map((ev: Json) => eventToMatch(ev, code));
  const done = toMatches(results).filter((m: Match) => m.status === 'FINISHED');
  const upcoming = [...toMatches(fixtures), ...toMatches(results).filter((m: Match) => m.status !== 'FINISHED')];
  const seen = new Set<number>();
  return {
    team: team(t),
    league: code,
    color: t.color ? `#${t.color}` : undefined,
    standing: t.standingSummary,
    record: Number.isFinite(w) ? { won: w, drawn: d, lost: l } : undefined,
    results: done.sort((a: Match, b: Match) => b.utcDate.localeCompare(a.utcDate)),
    fixtures: upcoming
      .filter((m: Match) => !seen.has(m.id) && seen.add(m.id))
      .sort((a: Match, b: Match) => a.utcDate.localeCompare(b.utcDate)),
    squad: (roster?.athletes ?? []).map(
      (a: Json): SquadPlayer => ({
        id: num(a.id),
        name: a.displayName ?? a.fullName ?? '?',
        jersey: a.jersey ?? undefined,
        age: typeof a.age === 'number' ? a.age : undefined,
        nationality: a.citizenship ?? undefined,
        position: POSITIONS[a.position?.abbreviation as string] ?? 'MID',
      }),
    ),
  };
}
