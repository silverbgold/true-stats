import AsyncStorage from '@react-native-async-storage/async-storage';
import { getLocales } from 'expo-localization';
import { createContext, ReactNode, useContext, useEffect, useState } from 'react';

export type Lang = 'en' | 'pt' | 'es';
export const LANGS: { code: Lang; label: string }[] = [
  { code: 'pt', label: 'Português' },
  { code: 'en', label: 'English' },
  { code: 'es', label: 'Español' },
];

const en = {
  tagline: 'No spin. Just the true numbers.',
  all: 'All',
  favorites: 'Favorites',
  yesterday: 'Yesterday',
  tomorrow: 'Tomorrow',
  favHint: 'Tap ☆ on a league, or on a team in a league table, to follow it.',
  allLeagues: 'All competitions',
  matches: 'Matches',
  leagues: 'Leagues',
  ranking: 'Rankings',
  players: 'Players',
  worldTeams: 'World teams',
  howPoints: 'How the points work',
  colNpg: 'G',
  colPen: 'PEN',
  colAst: 'A',
  colPts: 'PTS',
  ruleNpg: 'Goal (not a penalty)',
  rulePen: 'Penalty goal',
  ruleAst: 'Assist',
  tieRule: 'Ties: more points per match wins, then more non-penalty goals. Exact ties share a rank.',
  teamRulePpg: 'League points per game × 20',
  teamRuleGd: 'Goal difference per game × 10',
  teamRuleStrength: '× league strength',
  teamMinGames: 'Teams need at least 5 games to qualify.',
  leagueStrength: 'League strength',
  strengthNote: 'Comparing leagues needs an adjustment. These multipliers are public, and will be recalculated each season from cross-league results.',
  colPpg: 'PPG',
  colGd: 'GD/G',
  pts: 'pts',
  formulaPlayer: 'Points = goals × 10 + penalties × 5 + assists × 7',
  settings: 'Settings',
  today: 'Today',
  upcoming: 'Upcoming',
  recent: 'Recent results',
  noMatches: 'No matches in this window.',
  table: 'Table',
  scorers: 'Top scorers',
  pos: '#',
  team: 'Team',
  played: 'P',
  won: 'W',
  drawn: 'D',
  lost: 'L',
  goalDiff: 'GD',
  points: 'Pts',
  goals: 'Goals',
  assists: 'Assists',
  penalties: 'Penalties',
  games: 'Games',
  perGame: 'per game',
  full: 'FT',
  live: 'LIVE',
  language: 'Language',
  dataSource: 'Data source',
  demoBanner: 'Demo data: connect the live data feed to see real stats.',
  liveData: 'Live data (football-data.org)',
  demoData: 'Demo data',
  loading: 'Loading…',
  error: 'Could not load data. Pull to retry.',
  retry: 'Retry',
  matchday: 'Matchday',
  about: 'About True Stats',
  aboutText: 'True Stats gives fans in Brazil and Europe stats they can trust: context, plain language and no spin.',
};

type Dict = typeof en;

const pt: Dict = {
  tagline: 'Sem enrolação. Só os números reais.',
  all: 'Todos',
  favorites: 'Favoritos',
  yesterday: 'Ontem',
  tomorrow: 'Amanhã',
  favHint: 'Toque em ☆ num campeonato, ou num time na classificação, para seguir.',
  allLeagues: 'Todas as competições',
  matches: 'Jogos',
  leagues: 'Campeonatos',
  ranking: 'Ranking',
  players: 'Jogadores',
  worldTeams: 'Times do mundo',
  howPoints: 'Como os pontos funcionam',
  colNpg: 'G',
  colPen: 'PÊN',
  colAst: 'A',
  colPts: 'PTS',
  ruleNpg: 'Gol (sem pênalti)',
  rulePen: 'Gol de pênalti',
  ruleAst: 'Assistência',
  tieRule: 'Empate: vence quem tem mais pontos por jogo, depois mais gols sem pênalti. Empates exatos dividem a posição.',
  teamRulePpg: 'Pontos por jogo no campeonato × 20',
  teamRuleGd: 'Saldo de gols por jogo × 10',
  teamRuleStrength: '× força da liga',
  teamMinGames: 'Times precisam de pelo menos 5 jogos para entrar.',
  leagueStrength: 'Força da liga',
  strengthNote: 'Comparar ligas exige um ajuste. Estes multiplicadores são públicos e serão recalculados a cada temporada com resultados entre ligas.',
  colPpg: 'PPJ',
  colGd: 'SG/J',
  pts: 'pts',
  formulaPlayer: 'Pontos = gols × 10 + pênaltis × 5 + assistências × 7',
  settings: 'Ajustes',
  today: 'Hoje',
  upcoming: 'Próximos jogos',
  recent: 'Resultados recentes',
  noMatches: 'Nenhum jogo neste período.',
  table: 'Classificação',
  scorers: 'Artilharia',
  pos: '#',
  team: 'Time',
  played: 'J',
  won: 'V',
  drawn: 'E',
  lost: 'D',
  goalDiff: 'SG',
  points: 'Pts',
  goals: 'Gols',
  assists: 'Assistências',
  penalties: 'Pênaltis',
  games: 'Jogos',
  perGame: 'por jogo',
  full: 'Fim',
  live: 'AO VIVO',
  language: 'Idioma',
  dataSource: 'Fonte de dados',
  demoBanner: 'Dados de demonstração: conecte o feed ao vivo para ver estatísticas reais.',
  liveData: 'Dados ao vivo (football-data.org)',
  demoData: 'Dados de demonstração',
  loading: 'Carregando…',
  error: 'Não foi possível carregar. Puxe para tentar de novo.',
  retry: 'Tentar de novo',
  matchday: 'Rodada',
  about: 'Sobre o True Stats',
  aboutText: 'O True Stats traz para torcedores do Brasil e da Europa estatísticas confiáveis: contexto, linguagem simples e sem enrolação.',
};

const es: Dict = {
  tagline: 'Sin rodeos. Solo los números reales.',
  all: 'Todas',
  favorites: 'Favoritos',
  yesterday: 'Ayer',
  tomorrow: 'Mañana',
  favHint: 'Toca ☆ en una liga, o en un equipo de la clasificación, para seguirlo.',
  allLeagues: 'Todas las competiciones',
  matches: 'Partidos',
  leagues: 'Ligas',
  ranking: 'Ranking',
  players: 'Jugadores',
  worldTeams: 'Equipos del mundo',
  howPoints: 'Cómo funcionan los puntos',
  colNpg: 'G',
  colPen: 'PEN',
  colAst: 'A',
  colPts: 'PTS',
  ruleNpg: 'Gol (sin penalti)',
  rulePen: 'Gol de penalti',
  ruleAst: 'Asistencia',
  tieRule: 'Empates: gana quien tenga más puntos por partido, luego más goles sin penalti. Los empates exactos comparten puesto.',
  teamRulePpg: 'Puntos de liga por partido × 20',
  teamRuleGd: 'Diferencia de goles por partido × 10',
  teamRuleStrength: '× fuerza de la liga',
  teamMinGames: 'Los equipos necesitan al menos 5 partidos para entrar.',
  leagueStrength: 'Fuerza de la liga',
  strengthNote: 'Comparar ligas requiere un ajuste. Estos multiplicadores son públicos y se recalcularán cada temporada con resultados entre ligas.',
  colPpg: 'PPP',
  colGd: 'DG/P',
  pts: 'pts',
  formulaPlayer: 'Puntos = goles × 10 + penaltis × 5 + asistencias × 7',
  settings: 'Ajustes',
  today: 'Hoy',
  upcoming: 'Próximos partidos',
  recent: 'Resultados recientes',
  noMatches: 'No hay partidos en este periodo.',
  table: 'Clasificación',
  scorers: 'Goleadores',
  pos: '#',
  team: 'Equipo',
  played: 'PJ',
  won: 'G',
  drawn: 'E',
  lost: 'P',
  goalDiff: 'DG',
  points: 'Pts',
  goals: 'Goles',
  assists: 'Asistencias',
  penalties: 'Penaltis',
  games: 'Partidos',
  perGame: 'por partido',
  full: 'Final',
  live: 'EN VIVO',
  language: 'Idioma',
  dataSource: 'Fuente de datos',
  demoBanner: 'Datos de demostración: conecta el feed en vivo para ver estadísticas reales.',
  liveData: 'Datos en vivo (football-data.org)',
  demoData: 'Datos de demostración',
  loading: 'Cargando…',
  error: 'No se pudieron cargar los datos. Desliza para reintentar.',
  retry: 'Reintentar',
  matchday: 'Jornada',
  about: 'Sobre True Stats',
  aboutText: 'True Stats ofrece a los aficionados de Brasil y Europa estadísticas fiables: contexto, lenguaje claro y sin rodeos.',
};

const DICTS: Record<Lang, Dict> = { en, pt, es };
const KEY = 'truestats.lang';

function deviceLang(): Lang {
  const code = getLocales()[0]?.languageCode ?? 'en';
  return code === 'pt' || code === 'es' ? code : 'en';
}

type Ctx = { lang: Lang; setLang: (l: Lang) => void; t: Dict };
const I18nContext = createContext<Ctx>({ lang: 'en', setLang: () => {}, t: en });

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(deviceLang());

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((v) => {
        if (v === 'en' || v === 'pt' || v === 'es') setLangState(v);
      })
      .catch(() => {});
  }, []);

  const setLang = (l: Lang) => {
    setLangState(l);
    AsyncStorage.setItem(KEY, l).catch(() => {});
  };

  return <I18nContext.Provider value={{ lang, setLang, t: DICTS[lang] }}>{children}</I18nContext.Provider>;
}

export const useI18n = () => useContext(I18nContext);

export const localeTag = (lang: Lang) => (lang === 'pt' ? 'pt-BR' : lang === 'es' ? 'es-ES' : 'en-GB');
