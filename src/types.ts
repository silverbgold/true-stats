// App-wide data shapes. Provider adapters (src/espn.ts) map into these.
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
  clock?: string; // live match clock, e.g. "67'" or "HT"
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
  player: { id: number; name: string; photo?: string };
  team: Team;
  playedMatches: number | null;
  goals: number;
  assists: number | null;
  penalties: number | null;
  minutes?: number | null;
};

export type SquadPlayer = {
  id: number;
  name: string;
  jersey?: string;
  age?: number;
  nationality?: string;
  position: 'GK' | 'DEF' | 'MID' | 'FWD';
};

export type TeamProfile = {
  team: Team;
  league: string; // True Stats league code
  color?: string;
  standing?: string; // e.g. "1st in Brazilian Serie A"
  record?: { won: number; drawn: number; lost: number };
  results: Match[]; // newest first
  fixtures: Match[]; // soonest first
  squad: SquadPlayer[];
};

export type Position = 'GK' | 'DEF' | 'MID' | 'FWD';

/** One player's season in one league, as published by scripts/build-stats.mjs. */
export type PlayerLine = {
  id: number;
  name: string;
  team: Team;
  position: Position;
  photo?: string;
  credit?: { author: string; license: string; page: string }; // set for Wikimedia photos
  matches: number;
  starts: number;
  minutes: number;
  goals: number;
  penGoals: number;
  assists: number;
  shotsOnTarget: number;
  bigChances: number;
  keyPasses: number;
  passes: number; // accurate
  passesTotal: number;
  crosses: number; // accurate
  carries: number; // progressive
  tackles: number; // won
  interceptions: number;
  clearances: number;
  blocks: number;
  recoveries: number;
  duelsWon: number;
  duelsLost: number;
  saves: number;
  cleanSheets: number;
  conceded: number;
  penSaved: number;
  yellow: number;
  red: number;
  wins: number;
  draws: number;
  losses: number;
};

export type LeagueFile = {
  league: string;
  season: number;
  generatedAt: string;
  source: string;
  matches: number;
  players: PlayerLine[];
};
