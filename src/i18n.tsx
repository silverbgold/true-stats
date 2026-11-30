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
  matches: 'Matches',
  leagues: 'Leagues',
  truthCheck: 'Truth Check',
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
  tcIntro: 'Heard a stat? Check it against the full numbers.',
  tcLeague: 'League',
  tcPlayer: 'Player name',
  tcClaim: 'Claimed goals this season (at least)',
  tcCheck: 'Check it',
  tcTrue: 'TRUE',
  tcFalse: 'FALSE',
  tcNotFound: 'Player not found among this league’s top scorers.',
  tcActual: 'Actual',
  tcContext: 'Context',
  tcNonPen: 'non-penalty goals',
  matchday: 'Matchday',
  about: 'About True Stats',
  aboutText: 'True Stats gives fans in Brazil and Europe stats they can trust: context, plain language and no spin.',
};

type Dict = typeof en;

const pt: Dict = {
  tagline: 'Sem enrolação. Só os números reais.',
  all: 'Todos',
  matches: 'Jogos',
  leagues: 'Campeonatos',
  truthCheck: 'Checagem',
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
  tcIntro: 'Ouviu uma estatística? Confira com os números completos.',
  tcLeague: 'Campeonato',
  tcPlayer: 'Nome do jogador',
  tcClaim: 'Gols na temporada (no mínimo)',
  tcCheck: 'Checar',
  tcTrue: 'VERDADE',
  tcFalse: 'FALSO',
  tcNotFound: 'Jogador não encontrado na artilharia deste campeonato.',
  tcActual: 'Real',
  tcContext: 'Contexto',
  tcNonPen: 'gols sem pênalti',
  matchday: 'Rodada',
  about: 'Sobre o True Stats',
  aboutText: 'O True Stats traz para torcedores do Brasil e da Europa estatísticas confiáveis: contexto, linguagem simples e sem enrolação.',
};

const es: Dict = {
  tagline: 'Sin rodeos. Solo los números reales.',
  all: 'Todas',
  matches: 'Partidos',
  leagues: 'Ligas',
  truthCheck: 'Verificador',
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
  tcIntro: '¿Escuchaste un dato? Compruébalo con los números completos.',
  tcLeague: 'Liga',
  tcPlayer: 'Nombre del jugador',
  tcClaim: 'Goles en la temporada (al menos)',
  tcCheck: 'Verificar',
  tcTrue: 'VERDADERO',
  tcFalse: 'FALSO',
  tcNotFound: 'Jugador no encontrado entre los goleadores de esta liga.',
  tcActual: 'Real',
  tcContext: 'Contexto',
  tcNonPen: 'goles sin penalti',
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
