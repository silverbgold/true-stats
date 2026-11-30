import { useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { fetchScorers, fetchStandings, useData } from '../../src/api';
import { useI18n } from '../../src/i18n';
import { LEAGUES, leagueByCode } from '../../src/leagues';
import {
  LEAGUE_STRENGTH,
  LEAGUE_STRENGTH_VERSION,
  PLAYER_POINTS,
  rankPlayers,
  rankTeams,
  TEAM_POINTS,
} from '../../src/scoring';
import { colors, radius, space } from '../../src/theme';
import { Card, DemoBanner, ErrorBox, Loading, PlayerAvatar, s as ui, TeamLink } from '../../src/ui';

type Mode = 'players' | 'teams';
const TABLE_LEAGUES = LEAGUES.filter((l) => l.code !== 'CL'); // a cup has no league table

export default function RankingScreen() {
  const { t } = useI18n();
  const [mode, setMode] = useState<Mode>('players');
  return (
    <View style={{ flex: 1 }}>
      <View style={styles.segment}>
        {(['players', 'teams'] as Mode[]).map((m) => (
          <Pressable key={m} onPress={() => setMode(m)} style={[styles.segBtn, mode === m && styles.segActive]}>
            <Text style={[styles.segText, mode === m && styles.segTextActive]}>{m === 'players' ? t.players : t.worldTeams}</Text>
          </Pressable>
        ))}
      </View>
      {mode === 'players' ? <PlayersBoard /> : <TeamsBoard />}
    </View>
  );
}

function PlayersBoard() {
  const { t } = useI18n();
  const [code, setCode] = useState('BSA');
  const { data, error, loading, reload } = useData(async () => rankPlayers(await fetchScorers(code)), [code]);

  return (
    <ScrollView contentContainerStyle={styles.page} refreshControl={<RefreshControl refreshing={loading} onRefresh={reload} tintColor={colors.accent} />}>
      <DemoBanner />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        {LEAGUES.map((l) => (
          <Pressable key={l.code} onPress={() => setCode(l.code)} style={[styles.chip, code === l.code && styles.chipActive]}>
            <Text style={[styles.chipText, code === l.code && styles.chipTextActive]}>
              {l.flag} {l.code === 'BSA' ? 'Brasileirão' : l.name}
            </Text>
          </Pressable>
        ))}
      </ScrollView>

      <Card>
        <Text style={styles.ruleTitle}>{t.howPoints}</Text>
        <Rule label={t.ruleNpg} value={PLAYER_POINTS.nonPenaltyGoal} />
        <Rule label={t.rulePen} value={PLAYER_POINTS.penaltyGoal} />
        <Rule label={t.ruleAst} value={PLAYER_POINTS.assist} />
        <Text style={[ui.muted, { marginTop: space(2) }]}>{t.tieRule}</Text>
      </Card>

      {loading && !data ? <Loading /> : null}
      {error ? <ErrorBox onRetry={reload} /> : null}
      {data ? (
        <Card style={{ padding: 0 }}>
          <View style={[styles.tr, styles.th]}>
            <Text style={[styles.rank, styles.hd]}>#</Text>
            <View style={styles.avatarCell} />
            <Text style={[styles.name, styles.hd]}>{t.players}</Text>
            {[t.played, t.colNpg, t.colPen, t.colAst].map((h) => (
              <Text key={h} style={[styles.num, styles.hd]}>{h}</Text>
            ))}
            <Text style={[styles.pts, styles.hd]}>{t.colPts}</Text>
          </View>
          {data.map((r) => (
            <View key={r.scorer.player.id} style={styles.tr}>
              <RankBadge rank={r.rank} />
              <TeamLink team={r.scorer.team} league={code} style={styles.avatarCell}>
                <PlayerAvatar name={r.scorer.player.name} photo={r.scorer.player.photo} team={r.scorer.team} />
              </TeamLink>
              <View style={styles.name}>
                <Text style={styles.primary} numberOfLines={1}>{r.scorer.player.name}</Text>
                <Text style={ui.muted} numberOfLines={1}>{r.scorer.team.shortName ?? r.scorer.team.name}</Text>
                <Text style={styles.math}>
                  {r.nonPenaltyGoals}×{PLAYER_POINTS.nonPenaltyGoal} + {r.penaltyGoals}×{PLAYER_POINTS.penaltyGoal} + {r.assists}×{PLAYER_POINTS.assist}
                </Text>
              </View>
              {[r.matches, r.nonPenaltyGoals, r.penaltyGoals, r.assists].map((v, i) => (
                <Text key={i} style={[styles.num, styles.cell]}>{v}</Text>
              ))}
              <Text style={[styles.pts, styles.ptsValue]}>{r.points}</Text>
            </View>
          ))}
        </Card>
      ) : null}
    </ScrollView>
  );
}

function TeamsBoard() {
  const { t } = useI18n();
  const { data, error, loading, reload } = useData(async () => {
    const tables = await Promise.all(TABLE_LEAGUES.map(async (l) => ({ league: l.code, rows: await fetchStandings(l.code) })));
    return rankTeams(tables);
  }, []);

  return (
    <ScrollView contentContainerStyle={styles.page} refreshControl={<RefreshControl refreshing={loading} onRefresh={reload} tintColor={colors.accent} />}>
      <DemoBanner />
      <Card>
        <Text style={styles.ruleTitle}>{t.howPoints}</Text>
        <Text style={styles.ruleLine}>{t.teamRulePpg}</Text>
        <Text style={styles.ruleLine}>+ {t.teamRuleGd}</Text>
        <Text style={styles.ruleLine}>{t.teamRuleStrength}</Text>
        <Text style={[ui.muted, { marginTop: space(2) }]}>{t.teamMinGames}</Text>
        <Text style={[styles.ruleTitle, { marginTop: space(4) }]}>
          {t.leagueStrength} · {LEAGUE_STRENGTH_VERSION}
        </Text>
        <View style={styles.strengthGrid}>
          {TABLE_LEAGUES.map((l) => (
            <Text key={l.code} style={styles.strengthItem}>
              {l.flag} {l.code} ×{LEAGUE_STRENGTH[l.code].toFixed(2)}
            </Text>
          ))}
        </View>
        <Text style={[ui.muted, { marginTop: space(2) }]}>{t.strengthNote}</Text>
      </Card>

      {loading && !data ? <Loading /> : null}
      {error ? <ErrorBox onRetry={reload} /> : null}
      {data ? (
        <Card style={{ padding: 0 }}>
          <View style={[styles.tr, styles.th]}>
            <Text style={[styles.rank, styles.hd]}>#</Text>
            <Text style={[styles.name, styles.hd]}>{t.team}</Text>
            <Text style={[styles.num, styles.hd]}>{t.played}</Text>
            <Text style={[styles.wide, styles.hd]}>{t.colPpg}</Text>
            <Text style={[styles.wide, styles.hd]}>{t.colGd}</Text>
            <Text style={[styles.pts, styles.hd]}>{t.colPts}</Text>
          </View>
          {data.map((r) => (
            <View key={`${r.league}-${r.row.team.id}`} style={styles.tr}>
              <RankBadge rank={r.rank} />
              <View style={styles.name}>
                <TeamLink team={r.row.team} league={r.league}>
                  <Text style={styles.primary} numberOfLines={1}>{r.row.team.shortName ?? r.row.team.name}</Text>
                  <Text style={ui.muted}>{leagueByCode(r.league)?.flag} {r.league}</Text>
                  <Text style={styles.math}>
                    ({r.pointsPerGame.toFixed(2)}×{TEAM_POINTS.perPointPerGame} {r.goalDiffPerGame < 0 ? '−' : '+'} {Math.abs(r.goalDiffPerGame).toFixed(2)}×{TEAM_POINTS.perGoalDiffPerGame}) ×{r.strength.toFixed(2)}
                  </Text>
                </TeamLink>
              </View>
              <Text style={[styles.num, styles.cell]}>{r.row.playedGames}</Text>
              <Text style={[styles.wide, styles.cell]}>{r.pointsPerGame.toFixed(2)}</Text>
              <Text style={[styles.wide, styles.cell]}>{r.goalDiffPerGame > 0 ? '+' : ''}{r.goalDiffPerGame.toFixed(2)}</Text>
              <Text style={[styles.pts, styles.ptsValue]}>{r.points.toFixed(1)}</Text>
            </View>
          ))}
        </Card>
      ) : null}
    </ScrollView>
  );
}

function Rule({ label, value }: { label: string; value: number }) {
  const { t } = useI18n();
  return (
    <View style={styles.rule}>
      <Text style={styles.ruleLine}>{label}</Text>
      <Text style={styles.ruleValue}>+{value} {t.pts}</Text>
    </View>
  );
}

function RankBadge({ rank }: { rank: number }) {
  const medal = rank === 1 ? colors.gold : rank === 2 ? '#C9D3CE' : rank === 3 ? '#D08A4E' : null;
  return (
    <View style={styles.rank}>
      <Text style={[styles.rankText, medal ? { color: medal, fontWeight: '900' } : null]}>{rank}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { padding: space(4), maxWidth: 720, width: '100%', alignSelf: 'center' },
  segment: { flexDirection: 'row', gap: space(2), paddingHorizontal: space(4), paddingTop: space(3), maxWidth: 720, width: '100%', alignSelf: 'center' },
  segBtn: { flex: 1, paddingVertical: space(2.5), borderRadius: radius, borderWidth: 1, borderColor: colors.border, alignItems: 'center' },
  segActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  segText: { color: colors.text, fontSize: 14 },
  segTextActive: { color: colors.bg, fontWeight: '700' },
  chips: { gap: space(2), paddingBottom: space(3) },
  chip: { borderWidth: 1, borderColor: colors.border, borderRadius: 999, paddingVertical: space(2), paddingHorizontal: space(3) },
  chipActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  chipText: { color: colors.text, fontSize: 13 },
  chipTextActive: { color: colors.bg, fontWeight: '700' },
  ruleTitle: { color: colors.text, fontWeight: '800', fontSize: 14, marginBottom: space(2) },
  rule: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: space(1) },
  ruleLine: { color: colors.text, fontSize: 14, paddingVertical: space(0.5) },
  ruleValue: { color: colors.accent, fontWeight: '800', fontSize: 14 },
  strengthGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: space(2) },
  strengthItem: { color: colors.text, fontSize: 13, backgroundColor: colors.cardAlt, borderRadius: 8, paddingVertical: space(1), paddingHorizontal: space(2) },
  tr: { flexDirection: 'row', alignItems: 'center', paddingVertical: space(3), paddingHorizontal: space(3), borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  th: { backgroundColor: colors.cardAlt, borderTopLeftRadius: radius, borderTopRightRadius: radius, paddingVertical: space(2.5) },
  hd: { color: colors.muted, fontSize: 12, fontWeight: '700' },
  rank: { width: 24 },
  avatarCell: { width: 44, marginRight: space(3) },
  rankText: { color: colors.muted, fontSize: 15, fontWeight: '700' },
  name: { flex: 1, minWidth: 0, paddingRight: space(1) },
  primary: { color: colors.text, fontSize: 15, fontWeight: '700' },
  math: { color: colors.accent, fontSize: 11, marginTop: 2, opacity: 0.85 },
  cell: { color: colors.text, fontSize: 14 },
  num: { width: 26, textAlign: 'center' },
  wide: { width: 44, textAlign: 'center' },
  pts: { width: 44, textAlign: 'right' },
  ptsValue: { color: colors.accent, fontSize: 17, fontWeight: '900' },
});
