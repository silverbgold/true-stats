// Run: npm test
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { rankPlayers, rankTeams, scorePlayer, teamPoints } from './scoring.ts';
import type { PlayerLine, Position, TableRow } from './types.ts';

const team = { id: 1, name: 'Club' };
const zero = {
  matches: 0, starts: 0, minutes: 0, goals: 0, penGoals: 0, assists: 0, shotsOnTarget: 0, bigChances: 0, keyPasses: 0,
  passes: 0, passesTotal: 0, crosses: 0, carries: 0, tackles: 0, interceptions: 0, clearances: 0, blocks: 0, recoveries: 0,
  duelsWon: 0, duelsLost: 0, saves: 0, cleanSheets: 0, conceded: 0, penSaved: 0, yellow: 0, red: 0, wins: 0, draws: 0, losses: 0,
};
const line = (id: number, position: Position, stats: Partial<PlayerLine>): PlayerLine => ({
  id, name: `P${id}`, team, position, ...zero, ...stats,
});

test('every stat category counts, and the parts add up to the total', () => {
  const s = scorePlayer(
    line(1, 'FWD', {
      minutes: 900, goals: 10, penGoals: 2, shotsOnTarget: 20, assists: 3, bigChances: 2, keyPasses: 10,
      passes: 200, passesTotal: 240, crosses: 4, carries: 12, tackles: 5, interceptions: 3, blocks: 1, clearances: 4,
      recoveries: 8, duelsWon: 40, duelsLost: 30, wins: 6, draws: 2, losses: 2, yellow: 2, red: 1, cleanSheets: 3, conceded: 9,
    }),
  );
  assert.deepEqual(s.byCategory, {
    attack: 8 * 10 + 2 * 5 + 20, // 110
    creation: 3 * 7 + 2 * 3 + 10, // 37
    passing: 10 - 1 + 2 + 3, // 200×0.05 − 40×0.025 + 4×0.5 + 12×0.25 = 14
    defence: 5 + 3 + 1 + 2 + 2 + 10 - 3, // 20
    goalkeeping: 0, // a forward's clean sheets and goals conceded don't count
    results: 18 + 2 - 2, // 18
    discipline: -4 - 5, // -9
  });
  assert.equal(s.total, 110 + 37 + 14 + 20 + 18 - 9);
  assert.equal(s.per90, Math.round((s.total / 900) * 90 * 10) / 10);
  assert.equal(Math.round(s.items.reduce((sum, i) => sum + i.subtotal, 0) * 10) / 10, s.total);
});

test('clean sheets and goals conceded depend on position', () => {
  const stats = { cleanSheets: 10, conceded: 20, saves: 50, penSaved: 1 };
  assert.equal(scorePlayer(line(1, 'GK', stats)).byCategory.goalkeeping, 50 + 5 + 40 - 10);
  assert.equal(scorePlayer(line(2, 'DEF', stats)).byCategory.goalkeeping, 50 + 5 + 20 - 10);
  assert.equal(scorePlayer(line(3, 'MID', stats)).byCategory.goalkeeping, 50 + 5);
});

test('players rank by points, then points per 90; exact ties share a rank', () => {
  const ranked = rankPlayers([
    line(1, 'FWD', { goals: 5, minutes: 900 }),
    line(2, 'MID', { goals: 5, minutes: 450 }),
    line(3, 'DEF', { goals: 6, minutes: 900 }),
    line(4, 'GK', { goals: 5, minutes: 900 }),
  ]);
  assert.deepEqual(ranked.map((r) => r.line.id), [3, 2, 1, 4]);
  assert.deepEqual(ranked.map((r) => r.rank), [1, 2, 3, 3]);
});

test('position filter ranks within that position', () => {
  const ranked = rankPlayers([line(1, 'FWD', { goals: 9 }), line(2, 'DEF', { goals: 1 }), line(3, 'DEF', { goals: 2 })], 'DEF');
  assert.deepEqual(ranked.map((r) => [r.line.id, r.rank]), [[3, 1], [2, 2]]);
});

const row = (id: number, playedGames: number, points: number, goalDifference: number): TableRow => ({
  position: 1,
  team: { id, name: `T${id}` },
  playedGames,
  won: 0,
  draw: 0,
  lost: 0,
  points,
  goalsFor: 0,
  goalsAgainst: 0,
  goalDifference,
});

test('team points are reproducible from the printed numbers', () => {
  const p = teamPoints(row(1, 14, 30, 14), 'PL');
  assert.equal(p.pointsPerGame, 2.14);
  assert.equal(p.goalDiffPerGame, 1);
  assert.equal(p.performance, Math.round((2.14 * 20 + 1 * 10) * 10) / 10);
  assert.equal(p.points, Math.round(p.performance * 1.0 * 10) / 10);
});

test('league strength applies across leagues; small samples are excluded', () => {
  const ranked = rankTeams([
    { league: 'PL', rows: [row(1, 14, 30, 14)] },
    { league: 'BSA', rows: [row(2, 14, 30, 14), row(3, 2, 6, 5)] },
  ]);
  assert.deepEqual(ranked.map((r) => r.row.team.id), [1, 2]);
  assert.ok(ranked[0].points > ranked[1].points);
});
