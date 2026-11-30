// Favorite leagues and teams, saved on the device.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, ReactNode, useContext, useEffect, useState } from 'react';

type Favs = { leagues: string[]; teams: number[] };
type Ctx = Favs & {
  toggleLeague: (code: string) => void;
  toggleTeam: (id: number) => void;
  isFavLeague: (code: string) => boolean;
  isFavTeam: (id: number) => boolean;
};

const KEY = 'truestats.favorites';
// New users start with the Brasileirão favorited: it is the launch league.
const DEFAULTS: Favs = { leagues: ['BSA'], teams: [] };

const FavContext = createContext<Ctx>({
  ...DEFAULTS,
  toggleLeague: () => {},
  toggleTeam: () => {},
  isFavLeague: () => false,
  isFavTeam: () => false,
});

export function FavoritesProvider({ children }: { children: ReactNode }) {
  const [favs, setFavs] = useState<Favs>(DEFAULTS);

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((v) => {
        if (!v) return;
        const parsed = JSON.parse(v);
        if (Array.isArray(parsed?.leagues) && Array.isArray(parsed?.teams)) setFavs(parsed);
      })
      .catch(() => {});
  }, []);

  const save = (next: Favs) => {
    setFavs(next);
    AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {});
  };
  const flip = <T,>(list: T[], x: T) => (list.includes(x) ? list.filter((y) => y !== x) : [...list, x]);

  return (
    <FavContext.Provider
      value={{
        ...favs,
        toggleLeague: (code) => save({ ...favs, leagues: flip(favs.leagues, code) }),
        toggleTeam: (id) => save({ ...favs, teams: flip(favs.teams, id) }),
        isFavLeague: (code) => favs.leagues.includes(code),
        isFavTeam: (id) => favs.teams.includes(id),
      }}
    >
      {children}
    </FavContext.Provider>
  );
}

export const useFavorites = () => useContext(FavContext);
