// Data layer. Live data comes from ESPN (src/espn.ts). Set EXPO_PUBLIC_DEMO=1
// to run on generated demo data instead (e.g. for screenshots or offline work).
import { useEffect, useRef, useState } from 'react';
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
 * `deps` identify what is loaded: when they change, the old data is dropped.
 */
export function useData<T>(loader: () => Promise<T>, deps: unknown[], liveRefreshMs?: (data: T) => number | null) {
  const key = JSON.stringify(deps);
  const [version, setVersion] = useState(0); // bumped by reload()
  const [tick, setTick] = useState({ n: 0, key }); // bumped by the live-refresh timer
  const [result, setResult] = useState<{ key: string; version: number; data: T | null; error: string | null }>({
    key: '',
    version: -1,
    data: null,
    error: null,
  });
  const loaderRef = useRef(loader);
  useEffect(() => {
    loaderRef.current = loader;
  });

  // Full load: on first render, when deps change, and on reload().
  useEffect(() => {
    let alive = true;
    loaderRef
      .current()
      .then((data) => alive && setResult({ key, version, data, error: null }))
      .catch((e: Error) => alive && setResult({ key, version, data: null, error: e.message }));
    return () => {
      alive = false;
    };
  }, [key, version]);

  // Quiet refresh: keeps showing the current data; errors are ignored.
  useEffect(() => {
    if (tick.n === 0) return;
    let alive = true;
    loaderRef
      .current()
      .then((data) => alive && setResult((r) => (r.key === tick.key ? { ...r, data, error: null } : r)))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [tick]);

  const current = result.key === key;
  const data = current ? result.data : null;
  const settled = current && result.version === version;
  const interval = data && liveRefreshMs ? liveRefreshMs(data) : null;
  useEffect(() => {
    if (!interval) return;
    const id = setInterval(() => setTick((t) => ({ n: t.n + 1, key })), interval);
    return () => clearInterval(id);
  }, [interval, key]);

  return {
    data,
    error: settled ? result.error : null,
    loading: !settled,
    reload: () => setVersion((v) => v + 1),
  };
}
