// True Stats scoring: the published formulas behind every leaderboard.
// Everything here is deliberately simple and additive so that anyone can
// recompute a row by hand from the stats shown next to it.
import type { Scorer, TableRow } from './types';

// ---------- Players (ranked within one league) ----------

export const PLAYER_POINTS = {
  nonPenaltyGoal: 10,
  penaltyGoal: 5,
  assist: 7,
} as const;

export type PlayerRank = {
  rank: number;
  scorer: Scorer;
  matches: number;
  nonPenaltyGoals: number;
  penaltyGoals: number;
  assists: number;
  points: number;
  pointsPerMatch: number;
};

export function playerPoints(sc: Scorer) {
  const penaltyGoals = sc.penalties ?? 0;
  const nonPenaltyGoals = Math.max(sc.goals - penaltyGoals, 0);
  const assists = sc.assists ?? 0;
  const points =
    nonPenaltyGoals * PLAYER_POINTS.nonPenaltyGoal + penaltyGoals * PLAYER_POINTS.penaltyGoal + assists * PLAYER_POINTS.assist;
  return { nonPenaltyGoals, penaltyGoals, assists, points };
}

/**
 * Order: most points; tie → more points per match; tie → more non-penalty goals;
 * tie → shared rank (no hidden tiebreak).
 */
export function rankPlayers(scorers: Scorer[]): PlayerRank[] {
  const rows = scorers.map((scorer) => {
    const p = playerPoints(scorer);
    const matches = scorer.playedMatches ?? 0;
    return { scorer, matches, ...p, pointsPerMatch: matches ? p.points / matches : 0, rank: 0 };
  });
  rows.sort((a, b) => b.points - a.points || b.pointsPerMatch - a.pointsPerMatch || b.nonPenaltyGoals - a.nonPenaltyGoals);
  return assignRanks(rows, (a, b) => a.points === b.points && a.pointsPerMatch === b.pointsPerMatch && a.nonPenaltyGoals === b.nonPenaltyGoals);
}

// ---------- Teams (one world ranking across leagues) ----------

export const TEAM_POINTS = {
  perPointPerGame: 20, // league points per game (0–3) × 20
  perGoalDiffPerGame: 10, // goal difference per game × 10
} as const;

/**
 * League strength multipliers. Comparing clubs across leagues needs some
 * adjustment; these are published openly so nobody has to guess.
 * Version 1 is set by True Stats; the plan is to derive them from
 * cross-league results (Champions League, Club World Cup) each season.
 */
export const LEAGUE_STRENGTH: Record<string, number> = {
  PL: 1.0,
  PD: 0.97,
  BL1: 0.95,
  SA: 0.95,
  FL1: 0.9,
  PPL: 0.86,
  BSA: 0.86,
  DED: 0.84,
};
export const LEAGUE_STRENGTH_VERSION = 'v1 (2026-11)';

export type TeamRank = {
  rank: number;
  row: TableRow;
  league: string;
  pointsPerGame: number;
  goalDiffPerGame: number;
  performance: number;
  strength: number;
  points: number;
};

const round1 = (n: number) => Math.round(n * 10) / 10;
const round2 = (n: number) => Math.round(n * 100) / 100;

export function teamPoints(row: TableRow, league: string) {
  const games = row.playedGames || 1;
  // Values are rounded to what the table shows, so the printed sum always adds up.
  const pointsPerGame = round2(row.points / games);
  const goalDiffPerGame = round2(row.goalDifference / games);
  const performance = round1(pointsPerGame * TEAM_POINTS.perPointPerGame + goalDiffPerGame * TEAM_POINTS.perGoalDiffPerGame);
  const strength = LEAGUE_STRENGTH[league] ?? 0.8;
  return { pointsPerGame, goalDiffPerGame, performance, strength, points: round1(performance * strength) };
}

/** Order: most points; tie → more league points per game; tie → shared rank. */
export function rankTeams(tables: { league: string; rows: TableRow[] }[], minGames = 5): TeamRank[] {
  const rows = tables.flatMap(({ league, rows }) =>
    rows.filter((r) => r.playedGames >= minGames).map((row) => ({ row, league, ...teamPoints(row, league), rank: 0 })),
  );
  rows.sort((a, b) => b.points - a.points || b.pointsPerGame - a.pointsPerGame);
  return assignRanks(rows, (a, b) => a.points === b.points && a.pointsPerGame === b.pointsPerGame);
}

function assignRanks<T extends { rank: number }>(sorted: T[], tied: (a: T, b: T) => boolean): T[] {
  sorted.forEach((r, i) => {
    r.rank = i > 0 && tied(sorted[i - 1], r) ? sorted[i - 1].rank : i + 1;
  });
  return sorted;
}
