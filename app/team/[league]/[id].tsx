import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { fetchLeagueFile, fetchStandings, fetchTeam, isLive, useData } from '../../../src/api';
import { useFavorites } from '../../../src/favorites';
import { localeTag, useI18n } from '../../../src/i18n';
import { leagueByCode } from '../../../src/leagues';
import { rankPlayers } from '../../../src/scoring';
import { colors, radius, space } from '../../../src/theme';
import { Match, SquadPlayer, TeamProfile } from '../../../src/types';
import { Crest, DemoBanner, ErrorBox, Loading, MatchRow, PlayerAvatar, s as ui, TeamLink } from '../../../src/ui';

type Tab = 'overview' | 'fixtures' | 'squad';

export default function TeamScreen() {
  const params = useLocalSearchParams<{ league: string; id: string }>();
  const code = params.league;
  const id = Number(params.id);
  const { t } = useI18n();
  const fav = useFavorites();
  const [tab, setTab] = useState<Tab>('overview');
  // Refresh every 30 seconds while this team is playing.
  const { data, error, loading, reload } = useData(() => fetchTeam(code, id), [code, id], (p) =>
    p.fixtures.some(isLive) ? 30_000 : null,
  );
  const league = leagueByCode(code);

  return (
    <>
      <Stack.Screen options={{ title: data?.team.name ?? '' }} />
      <ScrollView contentContainerStyle={styles.page} refreshControl={<RefreshControl refreshing={loading} onRefresh={reload} tintColor={colors.accent} />}>
        <DemoBanner />
        {loading && !data ? <Loading /> : null}
        {error ? <ErrorBox onRetry={reload} /> : null}
        {data ? (
          <>
            <View style={[styles.hero, data.color ? { borderColor: data.color } : null]}>
              {data.color ? <View style={[styles.heroTint, { backgroundColor: data.color }]} /> : null}
              <Crest team={data.team} size={64} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={styles.teamName} numberOfLines={2}>{data.team.name}</Text>
                <Text style={ui.muted}>{league?.flag} {league?.name}</Text>
                {data.standing ? <Text style={styles.standing}>{data.standing}</Text> : null}
                {data.record ? (
                  <View style={styles.recordRow}>
                    <Badge label={`${data.record.won} ${t.won}`} tone="good" />
                    <Badge label={`${data.record.drawn} ${t.drawn}`} tone="neutral" />
                    <Badge label={`${data.record.lost} ${t.lost}`} tone="bad" />
                  </View>
                ) : null}
              </View>
              <Pressable onPress={() => fav.toggleTeam(data.team.id)} hitSlop={10}>
                <Text style={[styles.star, !fav.isFavTeam(data.team.id) && { color: colors.muted }]}>
                  {fav.isFavTeam(data.team.id) ? '★' : '☆'}
                </Text>
              </Pressable>
            </View>

            <View style={styles.tabs}>
              {(['overview', 'fixtures', 'squad'] as Tab[]).map((k) => (
                <Pressable key={k} onPress={() => setTab(k)} style={[styles.tab, tab === k && styles.tabActive]}>
                  <Text style={[styles.tabText, tab === k && styles.tabTextActive]}>
                    {k === 'overview' ? t.overview : k === 'fixtures' ? t.fixtures : t.squad}
                  </Text>
                </Pressable>
              ))}
            </View>

            {tab === 'overview' && <Overview p={data} />}
            {tab === 'fixtures' && <Fixtures p={data} />}
            {tab === 'squad' && <Squad squad={data.squad} />}
          </>
        ) : null}
      </ScrollView>
    </>
  );
}

function Overview({ p }: { p: TeamProfile }) {
  const { t } = useI18n();
  const next = p.fixtures[0];
  const form = p.results.slice(0, 5);
  return (
    <>
      {next ? (
        <Section title={t.nextMatch}>
          <MatchRow m={next} last />
        </Section>
      ) : null}

      {form.length ? (
        <Section title={t.form}>
          <View style={styles.formRow}>
            {form.map((m) => (
              <FormChip key={m.id} m={m} teamId={p.team.id} />
            ))}
          </View>
        </Section>
      ) : null}

      <TableSnippet p={p} />
      <TeamScorers p={p} />
    </>
  );
}

/** Result from this team's point of view: W, D or L with the score. */
function FormChip({ m, teamId }: { m: Match; teamId: number }) {
  const home = m.homeTeam.id === teamId;
  const us = (home ? m.score.fullTime.home : m.score.fullTime.away) ?? 0;
  const them = (home ? m.score.fullTime.away : m.score.fullTime.home) ?? 0;
  const tone = us > them ? colors.accent : us < them ? colors.danger : colors.muted;
  const opp = home ? m.awayTeam : m.homeTeam;
  return (
    <TeamLink team={opp} league={m.competition.code} style={styles.formItem}>
      <View style={[styles.formChip, { backgroundColor: tone }]}>
        <Text style={styles.formScore}>{`${us}-${them}`}</Text>
      </View>
      <Crest team={opp} size={22} />
    </TeamLink>
  );
}

function TableSnippet({ p }: { p: TeamProfile }) {
  const { t } = useI18n();
  const { data } = useData(() => fetchStandings(p.league), [p.league]);
  const rows = useMemo(() => {
    if (!data) return [];
    const i = data.findIndex((r) => r.team.id === p.team.id);
    if (i < 0) return [];
    const start = Math.max(0, Math.min(i - 2, data.length - 5));
    return data.slice(start, start + 5);
  }, [data, p.team.id]);
  if (!rows.length) return null;
  return (
    <Section title={t.inTable}>
      <View style={[styles.tr, styles.th]}>
        <Text style={[styles.pos, styles.hd]}>#</Text>
        <Text style={[styles.flex, styles.hd]}>{t.team}</Text>
        <Text style={[styles.num, styles.hd]}>{t.played}</Text>
        <Text style={[styles.num, styles.hd]}>{t.goalDiff}</Text>
        <Text style={[styles.num, styles.hd]}>{t.points}</Text>
      </View>
      {rows.map((r) => {
        const me = r.team.id === p.team.id;
        return (
          <TeamLink key={r.team.id} team={r.team} league={p.league} style={[styles.tr, me && styles.meRow]}>
            <Text style={[styles.pos, styles.cell]}>{r.position}</Text>
            <View style={[styles.flex, { flexDirection: 'row', alignItems: 'center', gap: space(2) }]}>
              <Crest team={r.team} size={18} />
              <Text style={[styles.cell, me && { fontWeight: '800' }, { flexShrink: 1 }]} numberOfLines={1}>
                {r.team.shortName ?? r.team.name}
              </Text>
            </View>
            <Text style={[styles.num, styles.cell]}>{r.playedGames}</Text>
            <Text style={[styles.num, styles.cell]}>{r.goalDifference > 0 ? `+${r.goalDifference}` : r.goalDifference}</Text>
            <Text style={[styles.num, styles.cell, { fontWeight: '800' }]}>{r.points}</Text>
          </TeamLink>
        );
      })}
    </Section>
  );
}

function TeamScorers({ p }: { p: TeamProfile }) {
  const { t, lang } = useI18n();
  const router = useRouter();
  const { data } = useData(() => fetchLeagueFile(p.league), [p.league]);
  const top = data ? rankPlayers(data.players.filter((pl) => pl.team.id === p.team.id)).slice(0, 5) : [];
  if (!top.length) return null;
  return (
    <Section title={t.topPlayers}>
      {top.map((r, i) => (
        <Pressable
          key={r.line.id}
          onPress={() => router.push({ pathname: '/player/[league]/[id]', params: { league: p.league, id: String(r.line.id) } })}
          style={({ pressed }) => [styles.tr, i === top.length - 1 && { borderBottomWidth: 0 }, pressed && { opacity: 0.6 }]}
        >
          <PlayerAvatar name={r.line.name} photo={r.line.photo} team={r.line.team} size={36} />
          <View style={[styles.flex, { marginLeft: space(3) }]}>
            <Text style={[styles.cell, { fontWeight: '700' }]} numberOfLines={1}>{r.line.name}</Text>
            <Text style={ui.muted} numberOfLines={1}>
              {t.posShort[r.line.position]} · {r.line.goals} {t.colNpg} · {r.line.assists} {t.colAst}
            </Text>
          </View>
          <Text style={styles.goals}>{r.score.total.toLocaleString(localeTag(lang), { maximumFractionDigits: 1 })}</Text>
        </Pressable>
      ))}
    </Section>
  );
}

function Fixtures({ p }: { p: TeamProfile }) {
  const { t } = useI18n();
  return (
    <>
      <Section title={t.upcoming}>
        {p.fixtures.length ? (
          p.fixtures.map((m, i) => <MatchRow key={m.id} m={m} last={i === p.fixtures.length - 1} />)
        ) : (
          <Text style={[ui.muted, { padding: space(4) }]}>{t.noFixtures}</Text>
        )}
      </Section>
      {p.results.length ? (
        <Section title={t.lastResults}>
          {p.results.map((m, i) => (
            <MatchRow key={m.id} m={m} last={i === p.results.length - 1} />
          ))}
        </Section>
      ) : null}
    </>
  );
}

function Squad({ squad }: { squad: SquadPlayer[] }) {
  const { t } = useI18n();
  const groups: { key: SquadPlayer['position']; title: string }[] = [
    { key: 'GK', title: t.goalkeepers },
    { key: 'DEF', title: t.defenders },
    { key: 'MID', title: t.midfielders },
    { key: 'FWD', title: t.forwards },
  ];
  return (
    <>
      {groups.map((g) => {
        const players = squad.filter((pl) => pl.position === g.key);
        if (!players.length) return null;
        return (
          <Section key={g.key} title={g.title}>
            {players.map((pl, i) => (
              <View key={pl.id} style={[styles.tr, i === players.length - 1 && { borderBottomWidth: 0 }]}>
                <Text style={styles.jersey}>{pl.jersey ?? ''}</Text>
                <View style={styles.flex}>
                  <Text style={[styles.cell, { fontWeight: '700' }]} numberOfLines={1}>{pl.name}</Text>
                  <Text style={ui.muted} numberOfLines={1}>
                    {[pl.nationality, pl.age ? `${pl.age} ${t.years}` : null].filter(Boolean).join(' · ')}
                  </Text>
                </View>
              </View>
            ))}
          </Section>
        );
      })}
    </>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>{title}</Text>
      </View>
      {children}
    </View>
  );
}

function Badge({ label, tone }: { label: string; tone: 'good' | 'neutral' | 'bad' }) {
  const c = tone === 'good' ? colors.accent : tone === 'bad' ? colors.danger : colors.muted;
  return (
    <View style={[styles.badge, { borderColor: c }]}>
      <Text style={[styles.badgeText, { color: c }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { padding: space(3), maxWidth: 720, width: '100%', alignSelf: 'center' },
  hero: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(4),
    padding: space(4),
    borderRadius: radius + 4,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    overflow: 'hidden',
    marginBottom: space(3),
  },
  heroTint: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, opacity: 0.18 },
  teamName: { color: colors.text, fontSize: 22, fontWeight: '900' },
  standing: { color: colors.text, fontSize: 13, fontWeight: '600', marginTop: space(1) },
  recordRow: { flexDirection: 'row', gap: space(2), marginTop: space(2) },
  badge: { borderWidth: 1, borderRadius: 8, paddingHorizontal: space(2), paddingVertical: 2 },
  badgeText: { fontSize: 12, fontWeight: '800' },
  star: { color: colors.gold, fontSize: 24 },
  tabs: { flexDirection: 'row', gap: space(2), marginBottom: space(3) },
  tab: { flex: 1, paddingVertical: space(2.5), borderRadius: radius, borderWidth: 1, borderColor: colors.border, alignItems: 'center' },
  tabActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  tabText: { color: colors.text, fontSize: 14 },
  tabTextActive: { color: colors.bg, fontWeight: '700' },
  section: { backgroundColor: colors.card, borderRadius: radius + 4, borderWidth: 1, borderColor: colors.border, marginBottom: space(4), overflow: 'hidden' },
  sectionHeader: { paddingVertical: space(3), paddingHorizontal: space(4), backgroundColor: colors.cardAlt },
  sectionTitle: { color: colors.text, fontSize: 15, fontWeight: '800' },
  formRow: { flexDirection: 'row', justifyContent: 'space-around', padding: space(4) },
  formItem: { alignItems: 'center', gap: space(2) },
  formChip: { borderRadius: 8, paddingHorizontal: space(2), paddingVertical: space(1), minWidth: 44, alignItems: 'center' },
  formScore: { color: colors.bg, fontWeight: '900', fontSize: 13 },
  tr: { flexDirection: 'row', alignItems: 'center', paddingVertical: space(3), paddingHorizontal: space(4), borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  th: { paddingVertical: space(2) },
  hd: { color: colors.muted, fontSize: 12, fontWeight: '700' },
  meRow: { backgroundColor: 'rgba(46,229,138,0.12)' },
  pos: { width: 26 },
  flex: { flex: 1, minWidth: 0 },
  num: { width: 36, textAlign: 'center' },
  cell: { color: colors.text, fontSize: 14 },
  goals: { color: colors.accent, fontSize: 17, fontWeight: '900', minWidth: 48, textAlign: 'right' },
  jersey: { color: colors.muted, width: 30, fontSize: 14, fontWeight: '700' },
});
