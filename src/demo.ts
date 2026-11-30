// Demo data so the app runs before the live feed is connected.
// Club names are real; every number and player name is generated and NOT real.
import { LEAGUES } from './leagues';
import { LeagueFile, Match, PlayerLine, Position, SquadPlayer, TableRow, Team, TeamProfile } from './types';

const CLUBS: Record<string, string[]> = {
  BSA: ['Flamengo', 'Palmeiras', 'São Paulo', 'Corinthians', 'Fluminense', 'Botafogo', 'Grêmio', 'Internacional', 'Atlético Mineiro', 'Cruzeiro', 'Vasco da Gama', 'Bahia'],
  PL: ['Arsenal', 'Liverpool', 'Manchester City', 'Chelsea', 'Manchester United', 'Tottenham Hotspur', 'Newcastle United', 'Aston Villa', 'Brighton', 'West Ham United'],
  PD: ['Real Madrid', 'FC Barcelona', 'Atlético Madrid', 'Athletic Club', 'Real Sociedad', 'Villarreal', 'Real Betis', 'Sevilla', 'Valencia', 'Girona'],
  CL: ['Real Madrid', 'Manchester City', 'Bayern München', 'Inter', 'Paris Saint-Germain', 'Arsenal', 'FC Barcelona', 'Benfica'],
  SA: ['Inter', 'Milan', 'Juventus', 'Napoli', 'Roma', 'Lazio', 'Atalanta', 'Fiorentina', 'Bologna', 'Torino'],
  BL1: ['Bayern München', 'Borussia Dortmund', 'Bayer Leverkusen', 'RB Leipzig', 'VfB Stuttgart', 'Eintracht Frankfurt', 'SC Freiburg', 'Wolfsburg', 'Mainz 05', 'Union Berlin'],
  FL1: ['Paris Saint-Germain', 'Marseille', 'Monaco', 'Lyon', 'Lille', 'Nice', 'Lens', 'Rennes', 'Nantes', 'Strasbourg'],
  PPL: ['Benfica', 'Porto', 'Sporting CP', 'Braga', 'Vitória SC', 'Famalicão', 'Gil Vicente', 'Moreirense', 'Arouca', 'Estoril'],
  DED: ['PSV', 'Feyenoord', 'Ajax', 'AZ', 'FC Twente', 'FC Utrecht', 'Sparta Rotterdam', 'NEC', 'Heerenveen', 'Go Ahead Eagles'],
};

const FIRST = ['Lucas', 'Gabriel', 'Mateo', 'Thiago', 'Rafael', 'Diego', 'Bruno', 'Léo', 'Hugo', 'Marco', 'João', 'Pedro'];
const LAST = ['Demo', 'Exemplo', 'Ficticio', 'Sample', 'Teste', 'Modelo'];

// Small deterministic RNG so the demo looks the same on every load.
function rng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}
const seedOf = (code: string) => [...code].reduce((a, c) => a * 31 + c.charCodeAt(0), 7);

function teams(code: string): Team[] {
  return (CLUBS[code] ?? CLUBS.PL).map((name, i) => ({ id: seedOf(code) * 100 + i, name, shortName: name }));
}

export function demoStandings(code: string): TableRow[] {
  const r = rng(seedOf(code));
  const rows = teams(code).map((team) => {
    const playedGames = 14;
    const won = Math.floor(r() * 10);
    const draw = Math.floor(r() * (playedGames - won));
    const lost = playedGames - won - draw;
    const goalsFor = won * 2 + draw + Math.floor(r() * 6);
    const goalsAgainst = lost * 2 + draw + Math.floor(r() * 5);
    return { position: 0, team, playedGames, won, draw, lost, points: won * 3 + draw, goalsFor, goalsAgainst, goalDifference: goalsFor - goalsAgainst };
  });
  rows.sort((a, b) => b.points - a.points || b.goalDifference - a.goalDifference || b.goalsFor - a.goalsFor);
  return rows.map((row, i) => ({ ...row, position: i + 1 }));
}

export function demoMatches(codes: string[]): Match[] {
  const out: Match[] = [];
  const now = new Date();
  codes.forEach((code) => {
    const league = LEAGUES.find((l) => l.code === code);
    const t = teams(code);
    const r = rng(seedOf(code) + 2);
    for (let d = -3; d <= 3; d++) {
      if ((d + seedOf(code)) % 2 !== 0 && d !== 0) continue;
      const day = new Date(now);
      day.setUTCDate(now.getUTCDate() + d);
      day.setUTCHours(15 + Math.floor(r() * 5), 0, 0, 0);
      for (let k = 0; k + 1 < Math.min(t.length, 6); k += 2) {
        const home = t[(k + d + 20) % t.length];
        const away = t[(k + d + 21) % t.length];
        const finished = d < 0;
        const live = d === 0 && k === 0;
        out.push({
          id: out.length + seedOf(code) * 10000,
          utcDate: day.toISOString(),
          status: finished ? 'FINISHED' : live ? 'IN_PLAY' : 'TIMED',
          matchday: 15 + d,
          homeTeam: home,
          awayTeam: away,
          score: {
            fullTime: finished || live ? { home: Math.floor(r() * 4), away: Math.floor(r() * 3) } : { home: null, away: null },
          },
          competition: { code, name: league?.name ?? code },
        });
      }
    }
  });
  return out.sort((a, b) => a.utcDate.localeCompare(b.utcDate));
}

export function demoTeam(code: string, id: number): TeamProfile {
  const t = teams(code).find((x) => x.id === id) ?? teams(code)[0];
  const row = demoStandings(code).find((r) => r.team.id === t.id);
  const all = demoMatches([code]).filter((m) => m.homeTeam.id === t.id || m.awayTeam.id === t.id);
  const r = rng(t.id);
  const squad: SquadPlayer[] = (['GK', 'GK', 'DEF', 'DEF', 'DEF', 'DEF', 'DEF', 'MID', 'MID', 'MID', 'MID', 'MID', 'FWD', 'FWD', 'FWD', 'FWD'] as const).map(
    (position, i) => ({
      id: t.id * 100 + i,
      name: `${FIRST[(i + t.id) % FIRST.length]} ${LAST[(i * 7 + t.id) % LAST.length]}`,
      jersey: String(i + 1),
      age: 18 + Math.floor(r() * 16),
      nationality: code === 'BSA' ? 'Brasil' : 'Demo',
      position,
    }),
  );
  return {
    team: t,
    league: code,
    standing: row ? `#${row.position} · ${code}` : undefined,
    record: row ? { won: row.won, drawn: row.draw, lost: row.lost } : undefined,
    results: all.filter((m) => m.status === 'FINISHED').reverse(),
    fixtures: all.filter((m) => m.status !== 'FINISHED'),
    squad,
  };
}

/** A demo season file: six generated players per club, every stat filled in. */
export function demoLeagueFile(code: string): LeagueFile {
  const r = rng(seedOf(code) + 7);
  const k = (lo: number, hi: number) => lo + Math.floor(r() * (hi - lo + 1));
  const POS: Position[] = ['GK', 'DEF', 'DEF', 'MID', 'MID', 'FWD'];
  const players: PlayerLine[] = teams(code).flatMap((team, ti) =>
    POS.map((position, pi) => {
      const att = position === 'FWD' ? 3 : position === 'MID' ? 2 : position === 'DEF' ? 1 : 0;
      const matches = k(8, 14);
      const wins = k(2, matches - 3), draws = k(0, matches - wins), losses = matches - wins - draws;
      const goals = att ? k(0, att * 4) : 0;
      const passesTotal = k(150, 700);
      return {
        id: team.id * 10 + pi,
        name: `${FIRST[(ti + pi * 5) % FIRST.length]} ${LAST[(ti * 3 + pi) % LAST.length]}`,
        team,
        position,
        matches, starts: matches - k(0, 2), minutes: matches * k(60, 90),
        goals, penGoals: Math.min(goals, k(0, 1)), assists: att ? k(0, att * 2) : 0, shotsOnTarget: att ? k(goals, goals + 12) : 0,
        bigChances: att ? k(0, 5) : 0, keyPasses: k(0, att * 10 + 3),
        passes: Math.round(passesTotal * (0.7 + r() * 0.22)), passesTotal, crosses: k(0, 15), carries: k(5, 60),
        tackles: k(2, 30 - att * 5), interceptions: k(1, 25 - att * 4), clearances: position === 'DEF' ? k(20, 70) : k(0, 15),
        blocks: k(0, 8), recoveries: k(10, 70), duelsWon: k(10, 80), duelsLost: k(10, 60),
        saves: position === 'GK' ? k(20, 50) : 0, cleanSheets: position === 'GK' || position === 'DEF' ? k(1, 6) : 0,
        conceded: position === 'GK' || position === 'DEF' ? k(8, 20) : 0, penSaved: position === 'GK' ? k(0, 1) : 0,
        yellow: k(0, 5), red: r() < 0.08 ? 1 : 0, wins, draws, losses,
      };
    }),
  );
  return { league: code, season: 2026, generatedAt: new Date().toISOString(), source: 'Demo', matches: 70, players };
}
