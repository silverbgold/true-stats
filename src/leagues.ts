// `code` is True Stats' short code; `espn` is ESPN's league slug.
// Brasileirão is listed first: it is the first launch target (2027 season).
export type League = {
  code: string;
  espn: string;
  name: string;
  country: string;
  flag: string;
  region: 'brazil' | 'europe';
};

export const LEAGUES: League[] = [
  { code: 'BSA', espn: 'bra.1', name: 'Brasileirão Série A', country: 'Brasil', flag: '🇧🇷', region: 'brazil' },
  { code: 'PL', espn: 'eng.1', name: 'Premier League', country: 'England', flag: '🏴󠁧󠁢󠁥󠁮󠁧󠁿', region: 'europe' },
  { code: 'PD', espn: 'esp.1', name: 'LaLiga', country: 'España', flag: '🇪🇸', region: 'europe' },
  { code: 'CL', espn: 'uefa.champions', name: 'UEFA Champions League', country: 'Europe', flag: '🇪🇺', region: 'europe' },
  { code: 'SA', espn: 'ita.1', name: 'Serie A', country: 'Italia', flag: '🇮🇹', region: 'europe' },
  { code: 'BL1', espn: 'ger.1', name: 'Bundesliga', country: 'Deutschland', flag: '🇩🇪', region: 'europe' },
  { code: 'FL1', espn: 'fra.1', name: 'Ligue 1', country: 'France', flag: '🇫🇷', region: 'europe' },
  { code: 'PPL', espn: 'por.1', name: 'Primeira Liga', country: 'Portugal', flag: '🇵🇹', region: 'europe' },
  { code: 'DED', espn: 'ned.1', name: 'Eredivisie', country: 'Nederland', flag: '🇳🇱', region: 'europe' },
];

export const leagueByCode = (code: string) => LEAGUES.find((l) => l.code === code);
