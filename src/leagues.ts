// Competition codes used by football-data.org (v4).
// Brasileirão is listed first: it is the first launch target (2027 season).
export type League = {
  code: string;
  name: string;
  country: string;
  flag: string;
  region: 'brazil' | 'europe';
};

export const LEAGUES: League[] = [
  { code: 'BSA', name: 'Brasileirão Série A', country: 'Brasil', flag: '🇧🇷', region: 'brazil' },
  { code: 'PL', name: 'Premier League', country: 'England', flag: '🏴󠁧󠁢󠁥󠁮󠁧󠁿', region: 'europe' },
  { code: 'PD', name: 'LaLiga', country: 'España', flag: '🇪🇸', region: 'europe' },
  { code: 'CL', name: 'UEFA Champions League', country: 'Europe', flag: '🇪🇺', region: 'europe' },
  { code: 'SA', name: 'Serie A', country: 'Italia', flag: '🇮🇹', region: 'europe' },
  { code: 'BL1', name: 'Bundesliga', country: 'Deutschland', flag: '🇩🇪', region: 'europe' },
  { code: 'FL1', name: 'Ligue 1', country: 'France', flag: '🇫🇷', region: 'europe' },
  { code: 'PPL', name: 'Primeira Liga', country: 'Portugal', flag: '🇵🇹', region: 'europe' },
  { code: 'DED', name: 'Eredivisie', country: 'Nederland', flag: '🇳🇱', region: 'europe' },
];

export const leagueByCode = (code: string) => LEAGUES.find((l) => l.code === code);
