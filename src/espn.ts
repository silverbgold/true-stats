// ESPN adapter: maps ESPN's public JSON feeds into True Stats' data shapes.
// No API key is needed and the feeds allow browser (CORS) requests.
// These feeds are undocumented, so every field is read defensively.
import { leagueByCode } from './leagues';
import type { Match, MatchStatus, Scorer, SquadPlayer, TableRow, Team, TeamProfile } from './types';

const SITE = 'https://site.api.espn.com/apis/site/v2/sports/soccer';
const SITE_WEB = 'https://site.web.api.espn.com/apis/site/v2/sports/soccer';
const STANDINGS = 'https://site.api.espn.com/apis/v2/sports/soccer';
const CORE = 'https://sports.core.api.espn.com/v2/sports/soccer/leagues';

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

// ---------- Players ----------

async function pool<T, R>(items: T[], size: number, fn: (x: T) => Promise<R>): Promise<R[]> {
  const out: R[] = [];
  let i = 0;
  await Promise.all(
    Array.from({ length: Math.min(size, items.length) }, async () => {
      while (i < items.length) {
        const item = items[i++];
        out.push(await fn(item));
      }
    }),
  );
  return out;
}

/**
 * Candidates come from ESPN's goal and assist leader lists (top 50 each). Each
 * candidate's full season line is then read from ESPN's player stats feed, so
 * goals, penalties, assists, matches and minutes all come from one source.
 * Players whose full line can't be read are left out rather than guessed.
 */
export async function espnScorers(code: string): Promise<Scorer[]> {
  const s = slug(code);
  const data = await get(`${SITE_WEB}/${s}/statistics`);
  const year = num(data?.season?.year);
  const leaders: Json[] = (data?.stats ?? []).flatMap((cat: Json) => cat?.leaders ?? []);
  const byId = new Map<string, Json>();
  leaders.forEach((l) => l?.athlete?.id && !byId.has(l.athlete.id) && byId.set(l.athlete.id, l.athlete));

  const rows = await pool([...byId.values()], 8, async (ath): Promise<Scorer | null> => {
    try {
      const d = await get(`${CORE}/${s}/seasons/${year}/types/1/athletes/${ath.id}/statistics`);
      const cats: Json[] = d?.splits?.categories ?? [];
      const stat = (cat: string, name: string) => {
        const v = cats.find((c) => c.name === cat)?.stats?.find((x: Json) => x.name === name)?.value;
        return v == null ? null : num(v);
      };
      const goals = stat('offensive', 'totalGoals');
      if (goals == null) return null;
      return {
        // ESPN only has headshots for some players; the app shows initials for the rest.
        player: { id: num(ath.id), name: ath.displayName ?? ath.shortName ?? '?', photo: ath.headshot?.href },
        team: team(ath.team),
        playedMatches: stat('general', 'appearances'),
        goals,
        assists: stat('offensive', 'goalAssists'),
        penalties: stat('offensive', 'penaltyKickGoals'),
        minutes: stat('general', 'minutes'),
      };
    } catch {
      return null;
    }
  });
  return rows.filter((r): r is Scorer => r !== null).sort((a, b) => b.goals - a.goals);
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
