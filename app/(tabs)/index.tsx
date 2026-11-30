import { useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { fetchDay, isLive, localDayKey, useData } from '../../src/api';
import { useFavorites } from '../../src/favorites';
import { localeTag, useI18n } from '../../src/i18n';
import { League, LEAGUES } from '../../src/leagues';
import { colors, radius, space } from '../../src/theme';
import { Match } from '../../src/types';
import { DemoBanner, ErrorBox, Loading, MatchRow, s as ui } from '../../src/ui';

const cap = (x: string) => x.charAt(0).toUpperCase() + x.slice(1);
const CODES = LEAGUES.map((l) => l.code);
const DAY_OFFSETS = [-3, -2, -1, 0, 1, 2, 3];

export default function MatchesScreen() {
  const { t, lang } = useI18n();
  const fav = useFavorites();
  const [offset, setOffset] = useState(0);
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());

  const day = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() + offset);
    return d;
  }, [offset]);

  // Live scores refresh every 30 seconds while any match is in play.
  const { data, error, loading, reload } = useData(() => fetchDay(CODES, day), [localDayKey(day)], (ms) =>
    ms.some(isLive) ? 30_000 : null,
  );

  const sections = useMemo(() => {
    const matches = data ?? [];
    const byLeague = new Map<string, Match[]>();
    matches.forEach((m) => byLeague.set(m.competition.code, [...(byLeague.get(m.competition.code) ?? []), m]));
    // Favorite leagues first, then everything else in True Stats' league order.
    const order = [...LEAGUES].sort((a, b) => Number(fav.isFavLeague(b.code)) - Number(fav.isFavLeague(a.code)));
    return {
      favTeams: matches.filter((m) => fav.isFavTeam(m.homeTeam.id) || fav.isFavTeam(m.awayTeam.id)),
      leagues: order.filter((l) => byLeague.has(l.code)).map((l) => ({ league: l, matches: byLeague.get(l.code)! })),
    };
  }, [data, fav]);

  const toggle = (code: string) =>
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(code)) next.delete(code);
      else next.add(code);
      return next;
    });

  const dayLabel = (o: number) => {
    if (o === 0) return t.today;
    if (o === -1) return t.yesterday;
    if (o === 1) return t.tomorrow;
    const d = new Date();
    d.setDate(d.getDate() + o);
    return cap(d.toLocaleDateString(localeTag(lang), { weekday: 'short', day: 'numeric' }));
  };

  return (
    <View style={{ flex: 1 }}>
      <View style={styles.daysBar}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.days}>
        {DAY_OFFSETS.map((o) => (
          <Pressable key={o} onPress={() => setOffset(o)} style={[styles.day, offset === o && styles.dayActive]}>
            <Text style={[styles.dayText, offset === o && styles.dayTextActive]}>{dayLabel(o)}</Text>
          </Pressable>
        ))}
      </ScrollView>
      </View>

      <ScrollView
        contentContainerStyle={styles.page}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={reload} tintColor={colors.accent} />}
      >
        <DemoBanner />
        {loading && !data ? <Loading /> : null}
        {error ? <ErrorBox onRetry={reload} /> : null}

        {data ? (
          <View style={styles.section}>
            <View style={styles.header}>
              <Text style={styles.star}>★</Text>
              <Text style={styles.headerText}>{t.favorites}</Text>
            </View>
            {sections.favTeams.length ? (
              sections.favTeams.map((m, i) => <MatchRow key={m.id} m={m} showLeague last={i === sections.favTeams.length - 1} />)
            ) : (
              <Text style={[ui.muted, { padding: space(4) }]}>{t.favHint}</Text>
            )}
          </View>
        ) : null}

        {data && sections.leagues.length === 0 ? <Text style={[ui.muted, { padding: space(4) }]}>{t.noMatches}</Text> : null}

        {sections.leagues.map(({ league, matches }) => (
          <LeagueCard
            key={league.code}
            league={league}
            matches={matches}
            open={!collapsed.has(league.code)}
            onToggle={() => toggle(league.code)}
            starred={fav.isFavLeague(league.code)}
            onStar={() => fav.toggleLeague(league.code)}
          />
        ))}
      </ScrollView>
    </View>
  );
}

function LeagueCard(props: {
  league: League;
  matches: Match[];
  open: boolean;
  onToggle: () => void;
  starred: boolean;
  onStar: () => void;
}) {
  const { league, matches, open } = props;
  const live = matches.filter(isLive).length;
  return (
    <View style={styles.section}>
      <Pressable style={styles.header} onPress={props.onToggle}>
        <Text style={styles.flag}>{league.flag}</Text>
        <Text style={styles.headerText} numberOfLines={1}>
          {league.country} - {league.name}
        </Text>
        {live ? <Text style={styles.liveCount}>{live} LIVE</Text> : null}
        <Pressable onPress={props.onStar} hitSlop={10}>
          <Text style={[styles.star, !props.starred && { color: colors.muted }]}>{props.starred ? '★' : '☆'}</Text>
        </Pressable>
        <Text style={styles.chev}>{open ? '▴' : '▾'}</Text>
      </Pressable>
      {open && matches.map((m, i) => <MatchRow key={m.id} m={m} last={i === matches.length - 1} />)}
    </View>
  );
}

const styles = StyleSheet.create({
  daysBar: { height: 56, justifyContent: 'center', borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  days: { paddingHorizontal: space(3), gap: space(2), alignItems: 'center' },
  day: { paddingVertical: space(2), paddingHorizontal: space(3.5), borderRadius: 999 },
  dayActive: { backgroundColor: colors.accent },
  dayText: { color: colors.muted, fontSize: 14, fontWeight: '600' },
  dayTextActive: { color: colors.bg, fontWeight: '800' },
  page: { padding: space(3), maxWidth: 720, width: '100%', alignSelf: 'center' },
  section: {
    backgroundColor: colors.card,
    borderRadius: radius + 4,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: space(4),
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(3),
    paddingVertical: space(3.5),
    paddingHorizontal: space(4),
    backgroundColor: colors.cardAlt,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  flag: { fontSize: 18 },
  headerText: { color: colors.text, fontSize: 15, fontWeight: '800', flex: 1 },
  liveCount: { color: colors.bg, backgroundColor: colors.accent, fontSize: 10, fontWeight: '900', borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2, overflow: 'hidden' },
  star: { color: colors.gold, fontSize: 18 },
  chev: { color: colors.muted, fontSize: 14 },
});
