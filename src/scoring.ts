// True Stats scoring: the published formulas behind every leaderboard.
// Everything here is deliberately simple and additive so that anyone can
// recompute a row by hand from the stats shown next to it.
import type { PlayerLine, Position, TableRow } from './types';

// ---------- Players (ranked within one league) ----------
//
// Every main stat earns or costs points. A player's score is the plain sum of
// (stat × points) over the rules below, so every number can be checked by hand.

export type Category = 'attack' | 'creation' | 'passing' | 'defence' | 'goalkeeping' | 'results' | 'discipline';
export const CATEGORIES: Category[] = ['attack', 'creation', 'passing', 'defence', 'goalkeeping', 'results', 'discipline'];

export type Rule = {
  key: string; // also the translation key for its label
  category: Category;
  value: (p: PlayerLine) => number;
  points: (pos: Position) => number;
};

const flat = (pts: number) => () => pts;

export const PLAYER_RULES: Rule[] = [
  { key: 'npGoals', category: 'attack', value: (p) => Math.max(p.goals - p.penGoals, 0), points: flat(10) },
  { key: 'penGoals', category: 'attack', value: (p) => p.penGoals, points: flat(5) },
  { key: 'shotsOnTarget', category: 'attack', value: (p) => p.shotsOnTarget, points: flat(1) },
  { key: 'assists', category: 'creation', value: (p) => p.assists, points: flat(7) },
  { key: 'bigChances', category: 'creation', value: (p) => p.bigChances, points: flat(3) },
  { key: 'keyPasses', category: 'creation', value: (p) => p.keyPasses, points: flat(1) },
  { key: 'passes', category: 'passing', value: (p) => p.passes, points: flat(0.05) },
  { key: 'missedPasses', category: 'passing', value: (p) => Math.max(p.passesTotal - p.passes, 0), points: flat(-0.025) },
  { key: 'crosses', category: 'passing', value: (p) => p.crosses, points: flat(0.5) },
  { key: 'carries', category: 'passing', value: (p) => p.carries, points: flat(0.25) },
  { key: 'tackles', category: 'defence', value: (p) => p.tackles, points: flat(1) },
  { key: 'interceptions', category: 'defence', value: (p) => p.interceptions, points: flat(1) },
  { key: 'blocks', category: 'defence', value: (p) => p.blocks, points: flat(1) },
  { key: 'clearances', category: 'defence', value: (p) => p.clearances, points: flat(0.5) },
  { key: 'recoveries', category: 'defence', value: (p) => p.recoveries, points: flat(0.25) },
  { key: 'duelsWon', category: 'defence', value: (p) => p.duelsWon, points: flat(0.25) },
  { key: 'duelsLost', category: 'defence', value: (p) => p.duelsLost, points: flat(-0.1) },
  { key: 'saves', category: 'goalkeeping', value: (p) => p.saves, points: flat(1) },
  { key: 'penSaved', category: 'goalkeeping', value: (p) => p.penSaved, points: flat(5) },
  { key: 'cleanSheets', category: 'goalkeeping', value: (p) => p.cleanSheets, points: (pos) => (pos === 'GK' ? 4 : pos === 'DEF' ? 2 : 0) },
  { key: 'conceded', category: 'goalkeeping', value: (p) => p.conceded, points: (pos) => (pos === 'GK' || pos === 'DEF' ? -0.5 : 0) },
  { key: 'wins', category: 'results', value: (p) => p.wins, points: flat(3) },
  { key: 'draws', category: 'results', value: (p) => p.draws, points: flat(1) },
  { key: 'losses', category: 'results', value: (p) => p.losses, points: flat(-1) },
  { key: 'yellow', category: 'discipline', value: (p) => p.yellow, points: flat(-2) },
  { key: 'red', category: 'discipline', value: (p) => p.red, points: flat(-5) },
];

export type ScoreItem = { rule: Rule; value: number; points: number; subtotal: number };
export type PlayerScore = {
  total: number;
  per90: number;
  byCategory: Record<Category, number>;
  items: ScoreItem[];
};

const r1 = (n: number) => Math.round(n * 10) / 10;

/** Subtotals are rounded to 0.1 first, so the printed parts always add up to the printed total. */
export function scorePlayer(p: PlayerLine): PlayerScore {
  const items = PLAYER_RULES.map((rule) => {
    const value = rule.value(p);
    const points = rule.points(p.position);
    return { rule, value, points, subtotal: r1(value * points) };
  });
  const byCategory = Object.fromEntries(CATEGORIES.map((c) => [c, 0])) as Record<Category, number>;
  items.forEach((i) => (byCategory[i.rule.category] = r1(byCategory[i.rule.category] + i.subtotal)));
  const total = r1(CATEGORIES.reduce((sum, c) => sum + byCategory[c], 0));
  return { total, per90: p.minutes ? r1((total / p.minutes) * 90) : 0, byCategory, items };
}

export type PlayerRank = { rank: number; line: PlayerLine; score: PlayerScore };

/**
 * Order: most points; tie → more points per 90 minutes; exact ties share a rank.
 * Pass a position to rank only that position (ranks are within the filter).
 */
export function rankPlayers(lines: PlayerLine[], position?: Position): PlayerRank[] {
  const rows = lines
    .filter((l) => !position || l.position === position)
    .map((line) => ({ line, score: scorePlayer(line), rank: 0 }));
  rows.sort((a, b) => b.score.total - a.score.total || b.score.per90 - a.score.per90);
  return assignRanks(rows, (a, b) => a.score.total === b.score.total && a.score.per90 === b.score.per90);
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
