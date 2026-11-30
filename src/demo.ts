// Demo data so the app runs before the live feed is connected.
// Club names are real; every number and player name is generated and NOT real.
import { LEAGUES } from './leagues';
import { Match, Scorer, SquadPlayer, TableRow, Team, TeamProfile } from './types';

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

export function demoScorers(code: string): Scorer[] {
  const r = rng(seedOf(code) + 1);
  const t = teams(code);
  const list = Array.from({ length: 10 }, (_, i) => {
    const goals = 14 - i - Math.floor(r() * 2);
    return {
      player: { id: seedOf(code) * 1000 + i, name: `${FIRST[(i + seedOf(code)) % FIRST.length]} ${LAST[i % LAST.length]}` },
      team: t[Math.floor(r() * t.length)],
      playedMatches: 12 + Math.floor(r() * 3),
      goals: Math.max(goals, 3),
      assists: Math.floor(r() * 6),
      penalties: Math.floor(r() * 4),
    };
  });
  return list.sort((a, b) => b.goals - a.goals);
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
