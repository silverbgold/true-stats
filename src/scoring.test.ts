// Run: npm test
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { playerPoints, rankPlayers, rankTeams, teamPoints } from './scoring.ts';
import type { Scorer, TableRow } from './types.ts';

const team = { id: 1, name: 'Club' };
const sc = (id: number, goals: number, penalties: number, assists: number, playedMatches: number): Scorer => ({
  player: { id, name: `P${id}` },
  team,
  goals,
  penalties,
  assists,
  playedMatches,
});

test('player points: 10 per non-penalty goal, 5 per penalty, 7 per assist', () => {
  assert.deepEqual(playerPoints(sc(1, 10, 2, 4, 14)), { nonPenaltyGoals: 8, penaltyGoals: 2, assists: 4, points: 118 });
  assert.equal(playerPoints({ ...sc(2, 3, 0, 0, 5), penalties: null, assists: null }).points, 30);
});

test('players rank by points, then points per match, then non-penalty goals', () => {
  const ranked = rankPlayers([sc(1, 5, 0, 0, 10), sc(2, 6, 0, 0, 12), sc(3, 5, 0, 0, 8), sc(4, 2, 0, 3, 9)]);
  assert.deepEqual(ranked.map((r) => r.scorer.player.id), [2, 3, 1, 4]);
  assert.deepEqual(ranked.map((r) => r.rank), [1, 2, 3, 4]);
});

test('exact ties share a rank', () => {
  const ranked = rankPlayers([sc(1, 5, 0, 1, 10), sc(2, 5, 0, 1, 10), sc(3, 1, 0, 0, 10)]);
  assert.deepEqual(ranked.map((r) => r.rank), [1, 1, 3]);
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
