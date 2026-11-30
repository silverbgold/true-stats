import { Stack, useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { Linking, ScrollView, StyleSheet, Text, View } from 'react-native';
import { fetchLeagueFile, useData } from '../../../src/api';
import { localeTag, useI18n } from '../../../src/i18n';
import { leagueByCode } from '../../../src/leagues';
import { CATEGORIES, rankPlayers } from '../../../src/scoring';
import { colors, radius, space } from '../../../src/theme';
import { DemoBanner, ErrorBox, Loading, PlayerAvatar, s as ui, TeamLink } from '../../../src/ui';

/** Every stat behind a player's True Stats points: value × points = subtotal. */
export default function PlayerScreen() {
  const params = useLocalSearchParams<{ league: string; id: string }>();
  const code = params.league;
  const id = Number(params.id);
  const { t, lang } = useI18n();
  const { data, error, loading, reload } = useData(() => fetchLeagueFile(code), [code]);
  const fmt = (n: number) => n.toLocaleString(localeTag(lang), { maximumFractionDigits: 3 });

  const found = useMemo(() => {
    if (!data) return null;
    const all = rankPlayers(data.players);
    const me = all.find((r) => r.line.id === id);
    if (!me) return null;
    const inPos = rankPlayers(data.players, me.line.position).find((r) => r.line.id === id);
    return { me, of: all.length, posRank: inPos?.rank, posOf: data.players.filter((p) => p.position === me.line.position).length };
  }, [data, id]);
  const league = leagueByCode(code);

  return (
    <>
      <Stack.Screen options={{ title: found?.me.line.name ?? '' }} />
      <ScrollView contentContainerStyle={styles.page}>
        <DemoBanner />
        {loading && !data ? <Loading /> : null}
        {error ? <ErrorBox onRetry={reload} /> : null}
        {found ? (
          <>
            <View style={styles.hero}>
              <PlayerAvatar name={found.me.line.name} photo={found.me.line.photo} team={found.me.line.team} size={76} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={styles.name} numberOfLines={2}>{found.me.line.name}</Text>
                <TeamLink team={found.me.line.team} league={code}>
                  <Text style={styles.team}>{found.me.line.team.name} ›</Text>
                </TeamLink>
                <Text style={ui.muted}>
                  {t.posLong[found.me.line.position]} · {league?.flag} {league?.name}
                </Text>
                <Text style={ui.muted}>
                  {found.me.line.matches} {t.games.toLowerCase()} · {found.me.line.minutes} {t.minShort}
                </Text>
              </View>
            </View>
            {found.me.line.credit ? (
              <Text style={styles.credit} onPress={() => Linking.openURL(found.me.line.credit!.page)}>
                {t.photoBy}: {found.me.line.credit.author} · {found.me.line.credit.license} · Wikimedia Commons
              </Text>
            ) : null}

            <View style={styles.totals}>
              <Stat label={t.totalLabel} value={fmt(found.me.score.total)} big />
              <Stat label={t.per90} value={fmt(found.me.score.per90)} />
              <Stat label={`/ ${found.of}`} value={`#${found.me.rank}`} sub={`${t.posLong[found.me.line.position]}: #${found.posRank ?? '–'} / ${found.posOf}`} />
            </View>

            <Text style={ui.section}>{t.breakdown}</Text>
            {CATEGORIES.map((c) => {
              const items = found.me.score.items.filter((i) => i.rule.category === c && i.points !== 0 && i.value !== 0);
              if (!items.length) return null;
              const sub = found.me.score.byCategory[c];
              return (
                <View key={c} style={styles.section}>
                  <View style={styles.sectionHeader}>
                    <Text style={styles.sectionTitle}>{t.cat[c]}</Text>
                    <Text style={[styles.sectionTotal, sub < 0 && { color: colors.danger }]}>{sub > 0 ? '+' : ''}{fmt(sub)}</Text>
                  </View>
                  {items.map((i, k) => (
                    <View key={i.rule.key} style={[styles.row, k === items.length - 1 && { borderBottomWidth: 0 }]}>
                      <Text style={styles.label} numberOfLines={1}>{t.rules[i.rule.key as keyof typeof t.rules]}</Text>
                      <Text style={styles.calc}>
                        {fmt(i.value)} × {i.points > 0 ? '' : '−'}{fmt(Math.abs(i.points))}
                      </Text>
                      <Text style={[styles.subtotal, i.subtotal < 0 && { color: colors.danger }]}>{i.subtotal > 0 ? '+' : ''}{fmt(i.subtotal)}</Text>
                    </View>
                  ))}
                </View>
              );
            })}
          </>
        ) : null}
      </ScrollView>
    </>
  );
}

function Stat({ label, value, sub, big }: { label: string; value: string; sub?: string; big?: boolean }) {
  return (
    <View style={styles.stat}>
      <Text style={[styles.statValue, big && { fontSize: 30, color: colors.accent }]}>{value}</Text>
      <Text style={ui.muted} numberOfLines={1}>{label}</Text>
      {sub ? <Text style={[ui.muted, { fontSize: 11 }]} numberOfLines={1}>{sub}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { padding: space(3), maxWidth: 720, width: '100%', alignSelf: 'center' },
  hero: { flexDirection: 'row', alignItems: 'center', gap: space(4), padding: space(4), borderRadius: radius + 4, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card },
  name: { color: colors.text, fontSize: 22, fontWeight: '900' },
  team: { color: colors.accent, fontSize: 14, fontWeight: '700', marginVertical: 2 },
  credit: { color: colors.muted, fontSize: 11, marginTop: space(2), paddingHorizontal: space(1), textDecorationLine: 'underline' },
  totals: { flexDirection: 'row', gap: space(2), marginTop: space(3) },
  stat: { flex: 1, backgroundColor: colors.card, borderRadius: radius, borderWidth: 1, borderColor: colors.border, padding: space(3), alignItems: 'center', justifyContent: 'center' },
  statValue: { color: colors.text, fontSize: 20, fontWeight: '900' },
  section: { backgroundColor: colors.card, borderRadius: radius + 4, borderWidth: 1, borderColor: colors.border, marginBottom: space(3), overflow: 'hidden' },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: space(3), paddingHorizontal: space(4), backgroundColor: colors.cardAlt },
  sectionTitle: { color: colors.text, fontSize: 15, fontWeight: '800' },
  sectionTotal: { color: colors.accent, fontSize: 15, fontWeight: '900' },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: space(2.5), paddingHorizontal: space(4), borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border, gap: space(2) },
  label: { color: colors.text, fontSize: 14, flex: 1 },
  calc: { color: colors.muted, fontSize: 13, minWidth: 92, textAlign: 'right' },
  subtotal: { color: colors.text, fontSize: 14, fontWeight: '800', minWidth: 56, textAlign: 'right' },
});
