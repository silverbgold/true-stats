import { Stack, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { fetchMatches, fetchScorers, fetchStandings, isLive, localDayKey, useData } from '../../src/api';
import { useFavorites } from '../../src/favorites';
import { localeTag, useI18n } from '../../src/i18n';
import { leagueByCode } from '../../src/leagues';
import { colors, radius, space } from '../../src/theme';
import { Match } from '../../src/types';
import { Card, Crest, DemoBanner, ErrorBox, Loading, MatchRow, PlayerAvatar, s as ui, TeamLink } from '../../src/ui';

type Tab = 'table' | 'matches' | 'scorers';

export default function LeagueScreen() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const league = leagueByCode(code);
  const { t } = useI18n();
  const [tab, setTab] = useState<Tab>('table');

  return (
    <>
      <Stack.Screen options={{ title: `${league?.flag ?? ''} ${league?.name ?? code}` }} />
      <View style={styles.tabs}>
        {(['table', 'matches', 'scorers'] as Tab[]).map((k) => (
          <Pressable key={k} onPress={() => setTab(k)} style={[styles.tab, tab === k && styles.tabActive]}>
            <Text style={[styles.tabText, tab === k && styles.tabTextActive]}>{k === 'table' ? t.table : k === 'matches' ? t.matches : t.scorers}</Text>
          </Pressable>
        ))}
      </View>
      {tab === 'table' && <TableView code={code} />}
      {tab === 'matches' && <MatchesView code={code} />}
      {tab === 'scorers' && <ScorersView code={code} />}
    </>
  );
}

function TableView({ code }: { code: string }) {
  const { t } = useI18n();
  const fav = useFavorites();
  const { data, error, loading, reload } = useData(() => fetchStandings(code), [code]);
  return (
    <ScrollView contentContainerStyle={styles.page} refreshControl={<RefreshControl refreshing={loading} onRefresh={reload} tintColor={colors.accent} />}>
      <DemoBanner />
      {loading && !data ? <Loading /> : null}
      {error ? <ErrorBox onRetry={reload} /> : null}
      {data ? (
        <Card style={{ padding: 0 }}>
          <View style={[styles.tr, styles.th]}>
            <Text style={[styles.pos, styles.hd]}>{t.pos}</Text>
            <Text style={[styles.teamCol, styles.hd]}>{t.team}</Text>
            {[t.played, t.won, t.drawn, t.lost, t.goalDiff].map((h) => (
              <Text key={h} style={[styles.num, styles.hd]}>{h}</Text>
            ))}
            <Text style={[styles.pts, styles.hd]}>{t.points}</Text>
          </View>
          {data.map((r) => (
            <View key={r.team.id} style={styles.tr}>
              <Text style={styles.pos}>{r.position}</Text>
              <View style={[styles.teamCol, { flexDirection: 'row', alignItems: 'center', gap: space(2) }]}>
                <Pressable onPress={() => fav.toggleTeam(r.team.id)} hitSlop={8}>
                  <Text style={{ color: fav.isFavTeam(r.team.id) ? colors.gold : colors.muted, fontSize: 15 }}>{fav.isFavTeam(r.team.id) ? '★' : '☆'}</Text>
                </Pressable>
                <TeamLink team={r.team} league={code} style={{ flexDirection: 'row', alignItems: 'center', gap: space(2), flexShrink: 1 }}>
                  <Crest team={r.team} size={18} />
                  <Text style={[styles.cell, { flexShrink: 1 }]} numberOfLines={1}>{r.team.shortName ?? r.team.name}</Text>
                </TeamLink>
              </View>
              {[r.playedGames, r.won, r.draw, r.lost, r.goalDifference].map((v, i) => (
                <Text key={i} style={[styles.num, styles.cell]}>{i === 4 && v > 0 ? `+${v}` : v}</Text>
              ))}
              <Text style={[styles.pts, styles.cell, { fontWeight: '800' }]}>{r.points}</Text>
            </View>
          ))}
        </Card>
      ) : null}
    </ScrollView>
  );
}

function MatchesView({ code }: { code: string }) {
  const { t, lang } = useI18n();
  // Live scores refresh every 30 seconds while any match is in play.
  const { data, error, loading, reload } = useData(
    () => {
      const from = new Date();
      from.setDate(from.getDate() - 6);
      const to = new Date();
      to.setDate(to.getDate() + 7);
      return fetchMatches([code], from, to);
    },
    [code],
    (d) => (d.some(isLive) ? 30_000 : null),
  );

  // One card per day, like the main Matches screen; today and live days first.
  const days = useMemo(() => {
    const byDay = new Map<string, Match[]>();
    (data ?? []).forEach((m) => {
      const k = localDayKey(new Date(m.utcDate));
      byDay.set(k, [...(byDay.get(k) ?? []), m]);
    });
    return [...byDay.entries()];
  }, [data]);

  const todayKey = localDayKey(new Date());
  const label = (m: Match) =>
    localDayKey(new Date(m.utcDate)) === todayKey
      ? t.today
      : (() => {
          const x = new Date(m.utcDate).toLocaleDateString(localeTag(lang), { weekday: 'long', day: 'numeric', month: 'short' });
          return x.charAt(0).toUpperCase() + x.slice(1);
        })();

  return (
    <ScrollView contentContainerStyle={styles.page} refreshControl={<RefreshControl refreshing={loading} onRefresh={reload} tintColor={colors.accent} />}>
      <DemoBanner />
      {loading && !data ? <Loading /> : null}
      {error ? <ErrorBox onRetry={reload} /> : null}
      {data && data.length === 0 ? <Text style={ui.muted}>{t.noMatches}</Text> : null}
      {days.map(([key, matches]) => {
        const live = matches.filter(isLive).length;
        return (
          <View key={key} style={styles.dayCard}>
            <View style={styles.dayHeader}>
              <Text style={[styles.dayTitle, key === todayKey && { color: colors.accent }]}>{label(matches[0])}</Text>
              {live ? <Text style={styles.liveCount}>{live} LIVE</Text> : null}
            </View>
            {matches.map((m, i) => (
              <MatchRow key={m.id} m={m} last={i === matches.length - 1} />
            ))}
          </View>
        );
      })}
    </ScrollView>
  );
}

function ScorersView({ code }: { code: string }) {
  const { t } = useI18n();
  const { data, error, loading, reload } = useData(() => fetchScorers(code), [code]);
  return (
    <ScrollView contentContainerStyle={styles.page} refreshControl={<RefreshControl refreshing={loading} onRefresh={reload} tintColor={colors.accent} />}>
      <DemoBanner />
      {loading && !data ? <Loading /> : null}
      {error ? <ErrorBox onRetry={reload} /> : null}
      {data?.map((sc, i) => {
        const games = sc.playedMatches ?? 0;
        const rate = games ? (sc.goals / games).toFixed(2) : '–';
        return (
          <Card key={sc.player.id} style={styles.scorer}>
            <Text style={styles.rank}>{i + 1}</Text>
            <PlayerAvatar name={sc.player.name} photo={sc.player.photo} team={sc.team} />
            <View style={{ flex: 1 }}>
              <Text style={styles.player}>{sc.player.name}</Text>
              <Text style={ui.muted}>
                {sc.team.shortName ?? sc.team.name} · {games} {t.games.toLowerCase()} · {rate} {t.perGame}
                {sc.penalties ? ` · ${sc.penalties} ${t.penalties.toLowerCase()}` : ''}
              </Text>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={styles.goals}>{sc.goals}</Text>
              <Text style={ui.muted}>{t.goals}</Text>
            </View>
          </Card>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  dayCard: { backgroundColor: colors.card, borderRadius: radius + 4, borderWidth: 1, borderColor: colors.border, marginBottom: space(4), overflow: 'hidden' },
  dayHeader: { flexDirection: 'row', alignItems: 'center', gap: space(3), paddingVertical: space(3.5), paddingHorizontal: space(4), backgroundColor: colors.cardAlt },
  dayTitle: { color: colors.text, fontSize: 15, fontWeight: '800', flex: 1 },
  liveCount: { color: colors.bg, backgroundColor: colors.accent, fontSize: 10, fontWeight: '900', borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2, overflow: 'hidden' },
  page: { padding: space(4), maxWidth: 720, width: '100%', alignSelf: 'center' },
  tabs: { flexDirection: 'row', gap: space(2), paddingHorizontal: space(4), paddingTop: space(3), maxWidth: 720, width: '100%', alignSelf: 'center' },
  tab: { flex: 1, paddingVertical: space(2.5), borderRadius: radius, borderWidth: 1, borderColor: colors.border, alignItems: 'center' },
  tabActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  tabText: { color: colors.text, fontSize: 14 },
  tabTextActive: { color: colors.bg, fontWeight: '700' },
  tr: { flexDirection: 'row', alignItems: 'center', paddingVertical: space(2.5), paddingHorizontal: space(3), borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  th: { backgroundColor: colors.cardAlt, borderTopLeftRadius: radius, borderTopRightRadius: radius },
  hd: { color: colors.muted, fontSize: 12, fontWeight: '700' },
  cell: { color: colors.text, fontSize: 14 },
  pos: { width: 24, color: colors.muted, fontSize: 13 },
  teamCol: { flex: 1, minWidth: 0 },
  num: { width: 30, textAlign: 'center' },
  pts: { width: 36, textAlign: 'right' },
  scorer: { flexDirection: 'row', alignItems: 'center', gap: space(3) },
  rank: { color: colors.muted, width: 22, fontSize: 15, fontWeight: '700' },
  player: { color: colors.text, fontSize: 16, fontWeight: '700' },
  goals: { color: colors.accent, fontSize: 24, fontWeight: '800' },
});
