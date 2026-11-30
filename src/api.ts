// Data layer. The app never holds the football-data.org key: it calls a small
// proxy (supabase/functions/football) that adds the key and caches responses.
// With no proxy configured, the app falls back to clearly labeled demo data.
import { useCallback, useEffect, useState } from 'react';
import { demoMatches, demoScorers, demoStandings } from './demo';
import { LEAGUES } from './leagues';
import { Match, Scorer, TableRow } from './types';

const API_BASE = process.env.EXPO_PUBLIC_API_BASE?.replace(/\/$/, '');
export const isDemo = !API_BASE;

async function get<T>(path: string): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json() as Promise<T>;
}

const iso = (d: Date) => d.toISOString().slice(0, 10);

export async function fetchStandings(code: string): Promise<TableRow[]> {
  if (isDemo) return demoStandings(code);
  const data = await get<{ standings: { type: string; table: TableRow[] }[] }>(`/competitions/${code}/standings`);
  const total = data.standings.find((s) => s.type === 'TOTAL') ?? data.standings[0];
  return total?.table ?? [];
}

export async function fetchScorers(code: string): Promise<Scorer[]> {
  if (isDemo) return demoScorers(code);
  const data = await get<{ scorers: Scorer[] }>(`/competitions/${code}/scorers?limit=50`);
  return data.scorers;
}

export async function fetchMatches(codes: string[] = LEAGUES.map((l) => l.code), daysBack = 3, daysAhead = 4): Promise<Match[]> {
  if (isDemo) return demoMatches(codes);
  const from = new Date();
  from.setUTCDate(from.getUTCDate() - daysBack);
  const to = new Date();
  to.setUTCDate(to.getUTCDate() + daysAhead);
  const data = await get<{ matches: Match[] }>(
    `/matches?competitions=${codes.join(',')}&dateFrom=${iso(from)}&dateTo=${iso(to)}`,
  );
  return data.matches;
}

export function useData<T>(loader: () => Promise<T>, deps: unknown[]) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(() => {
    setLoading(true);
    setError(null);
    loader()
      .then(setData)
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  useEffect(load, [load]);
  return { data, error, loading, reload: load };
}
