// Data layer. Live data comes from ESPN (src/espn.ts). Set EXPO_PUBLIC_DEMO=1
// to run on generated demo data instead (e.g. for screenshots or offline work).
import { useCallback, useEffect, useRef, useState } from 'react';
import { demoLeagueFile, demoMatches, demoStandings, demoTeam } from './demo';
import { espnMatches, espnStandings, espnTeam } from './espn';
import { LeagueFile, Match, Scorer, TableRow, TeamProfile } from './types';

export const isDemo = process.env.EXPO_PUBLIC_DEMO === '1';

export async function fetchStandings(code: string): Promise<TableRow[]> {
  return isDemo ? demoStandings(code) : espnStandings(code);
}

// Player season stats come from the daily data job (scripts/build-stats.mjs),
// one file per league, published with the website.
const DATA_BASE = (process.env.EXPO_PUBLIC_DATA_BASE ?? 'https://silverbgold.github.io/true-stats/data').replace(/\/$/, '');
const files = new Map<string, { at: number; data: Promise<LeagueFile> }>();

export function fetchLeagueFile(code: string): Promise<LeagueFile> {
  if (isDemo) return Promise.resolve(demoLeagueFile(code));
  const hit = files.get(code);
  if (hit && Date.now() - hit.at < 10 * 60_000) return hit.data;
  const data = fetch(`${DATA_BASE}/${code}.json`).then((r) => {
    if (!r.ok) throw new Error(`Data ${r.status}`);
    return r.json() as Promise<LeagueFile>;
  });
  files.set(code, { at: Date.now(), data });
  data.catch(() => files.delete(code));
  return data;
}

/** Top scorers, from the league file. */
export async function fetchScorers(code: string): Promise<Scorer[]> {
  const f = await fetchLeagueFile(code);
  return f.players
    .filter((p) => p.goals > 0)
    .sort((a, b) => b.goals - a.goals || a.minutes - b.minutes)
    .map((p) => ({
      player: { id: p.id, name: p.name, photo: p.photo },
      team: p.team,
      playedMatches: p.matches,
      goals: p.goals,
      assists: p.assists,
      penalties: p.penGoals,
      minutes: p.minutes,
    }));
}

export async function fetchTeam(code: string, id: number): Promise<TeamProfile> {
  return isDemo ? demoTeam(code, id) : espnTeam(code, id);
}

export async function fetchMatches(codes: string[], from: Date, to: Date): Promise<Match[]> {
  if (isDemo) return demoMatches(codes);
  // One league failing should not blank the whole screen.
  const results = await Promise.allSettled(codes.map((c) => espnMatches(c, from, to)));
  const ok = results.filter((r): r is PromiseFulfilledResult<Match[]> => r.status === 'fulfilled');
  if (ok.length === 0) throw new Error('No match data');
  return ok.flatMap((r) => r.value).sort((a, b) => a.utcDate.localeCompare(b.utcDate));
}

/** Matches on one local calendar day, across the given leagues. */
export async function fetchDay(codes: string[], day: Date): Promise<Match[]> {
  const from = new Date(day);
  from.setDate(from.getDate() - 1);
  const to = new Date(day);
  to.setDate(to.getDate() + 1);
  const key = localDayKey(day);
  return (await fetchMatches(codes, from, to)).filter((m) => localDayKey(new Date(m.utcDate)) === key);
}

export const localDayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;

export const isLive = (m: Match) => m.status === 'IN_PLAY' || m.status === 'PAUSED';

/**
 * Loads data and, when `liveRefreshMs` returns a number for the current data,
 * refreshes quietly on that interval (used to keep live scores ticking).
 */
export function useData<T>(loader: () => Promise<T>, deps: unknown[], liveRefreshMs?: (data: T) => number | null) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const loaderRef = useRef(loader);
  loaderRef.current = loader;

  const load = useCallback((quiet = false) => {
    if (!quiet) setLoading(true);
    setError(null);
    return loaderRef
      .current()
      .then(setData)
      .catch((e: Error) => {
        if (!quiet) setError(e.message);
      })
      .finally(() => !quiet && setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  useEffect(() => {
    setData(null);
    load();
  }, [load]);

  const interval = data && liveRefreshMs ? liveRefreshMs(data) : null;
  useEffect(() => {
    if (!interval) return;
    const id = setInterval(() => load(true), interval);
    return () => clearInterval(id);
  }, [interval, load]);

  return { data, error, loading, reload: () => load() };
}
