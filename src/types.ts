// Shapes follow the football-data.org v4 API (only the fields the app uses).
export type Team = { id: number; name: string; shortName?: string; tla?: string; crest?: string };

export type MatchStatus =
  | 'SCHEDULED'
  | 'TIMED'
  | 'IN_PLAY'
  | 'PAUSED'
  | 'FINISHED'
  | 'POSTPONED'
  | 'SUSPENDED'
  | 'CANCELLED';

export type Match = {
  id: number;
  utcDate: string;
  status: MatchStatus;
  matchday: number | null;
  homeTeam: Team;
  awayTeam: Team;
  score: { fullTime: { home: number | null; away: number | null } };
  competition: { code: string; name: string };
};

export type TableRow = {
  position: number;
  team: Team;
  playedGames: number;
  won: number;
  draw: number;
  lost: number;
  points: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDifference: number;
};

export type Scorer = {
  player: { id: number; name: string };
  team: Team;
  playedMatches: number | null;
  goals: number;
  assists: number | null;
  penalties: number | null;
};
