import { Link, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { fetchLeagueFile, fetchStandings, isDemo, useData } from '../../src/api';
import { Lang, localeTag, useI18n } from '../../src/i18n';
import { LEAGUES, leagueByCode } from '../../src/leagues';
import {
  CATEGORIES,
  LEAGUE_STRENGTH,
  LEAGUE_STRENGTH_VERSION,
  PLAYER_RULES,
  rankPlayers,
  rankTeams,
  Rule,
  TEAM_POINTS,
} from '../../src/scoring';
import { Position } from '../../src/types';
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

const POSITIONS: (Position | 'ALL')[] = ['ALL', 'GK', 'DEF', 'MID', 'FWD'];
const PAGE = 100;

function PlayersBoard() {
  const { t, lang } = useI18n();
  const router = useRouter();
  const [code, setCode] = useState('BSA');
  const [pos, setPos] = useState<Position | 'ALL'>('ALL');
  const [shown, setShown] = useState(PAGE);
  const [formulaOpen, setFormulaOpen] = useState(false);
  const { data, error, loading, reload } = useData(() => fetchLeagueFile(code), [code]);
  const ranked = useMemo(() => (data ? rankPlayers(data.players, pos === 'ALL' ? undefined : pos) : []), [data, pos]);

  return (
    <ScrollView contentContainerStyle={styles.page} refreshControl={<RefreshControl refreshing={loading} onRefresh={reload} tintColor={colors.accent} />}>
      <DemoBanner />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        {LEAGUES.map((l) => (
          <Pressable key={l.code} onPress={() => { setCode(l.code); setShown(PAGE); }} style={[styles.chip, code === l.code && styles.chipActive]}>
            <Text style={[styles.chipText, code === l.code && styles.chipTextActive]}>
              {l.flag} {l.code === 'BSA' ? 'Brasileirão' : l.name}
            </Text>
          </Pressable>
        ))}
      </ScrollView>
      <View style={styles.posRow}>
        {POSITIONS.map((p) => (
          <Pressable key={p} onPress={() => { setPos(p); setShown(PAGE); }} style={[styles.posChip, pos === p && styles.chipActive]}>
            <Text style={[styles.chipText, pos === p && styles.chipTextActive]}>{t.posShort[p]}</Text>
          </Pressable>
        ))}
      </View>

      <Card>
        <Pressable onPress={() => setFormulaOpen((o) => !o)} style={styles.formulaHead}>
          <Text style={styles.ruleTitle}>{t.howPoints}</Text>
          <Text style={styles.toggle}>{formulaOpen ? t.hideFormula : t.showFormula}</Text>
        </Pressable>
        <Text style={ui.muted}>{t.formulaIntro}</Text>
        {formulaOpen ? (
          <View style={{ marginTop: space(2) }}>
            {CATEGORIES.map((c) => (
              <View key={c} style={{ marginTop: space(3) }}>
                <Text style={styles.catTitle}>{t.cat[c]}</Text>
                {PLAYER_RULES.filter((r) => r.category === c).map((r) => (
                  <View key={r.key} style={styles.rule}>
                    <Text style={styles.ruleLine}>{t.rules[r.key as keyof typeof t.rules]}</Text>
                    <Text style={[styles.ruleValue, Math.max(...ALL_POS.map((ps) => r.points(ps))) <= 0 && { color: colors.danger }]}>
                      {pointsLabel(r)}
                    </Text>
                  </View>
                ))}
              </View>
            ))}
            <Text style={[ui.muted, { marginTop: space(3) }]}>{t.positionNote}</Text>
            <Text style={[ui.muted, { marginTop: space(1) }]}>{t.resultsNote}</Text>
            <Text style={[ui.muted, { marginTop: space(1) }]}>{t.tieRule2}</Text>
          </View>
        ) : null}
      </Card>

      {loading && !data ? <Loading /> : null}
      {error ? <ErrorBox onRetry={reload} /> : null}
      {data ? (
        <Card style={{ padding: 0 }}>
          <View style={[styles.tr, styles.th]}>
            <Text style={[styles.rank, styles.hd]}>#</Text>
            <View style={styles.avatarCell} />
            <Text style={[styles.name, styles.hd]}>{t.players}</Text>
            <Text style={[styles.num, styles.hd]}>{t.played}</Text>
            <Text style={[styles.pts, styles.hd]}>{t.colPts}</Text>
          </View>
          {ranked.slice(0, shown).map((r) => (
            <Pressable
              key={r.line.id}
              style={({ pressed }) => [styles.tr, pressed && { opacity: 0.6 }]}
              onPress={() => router.push({ pathname: '/player/[league]/[id]', params: { league: code, id: String(r.line.id) } })}
            >
              <RankBadge rank={r.rank} />
              <View style={styles.avatarCell}>
                <PlayerAvatar name={r.line.name} photo={r.line.photo} team={r.line.team} />
              </View>
              <View style={styles.name}>
                <Text style={styles.primary} numberOfLines={1}>{r.line.name}</Text>
                <Text style={ui.muted} numberOfLines={1}>
                  {r.line.team.name} · {t.posShort[r.line.position]}
                </Text>
                <Text style={styles.math} numberOfLines={3}>
                  {CATEGORIES.filter((c) => r.score.byCategory[c] !== 0)
                    .map((c) => `${t.catShort[c]} ${fmt(r.score.byCategory[c], lang)}`)
                    .join(' · ')}
                </Text>
              </View>
              <Text style={[styles.num, styles.cell]}>{r.line.matches}</Text>
              <Text style={[styles.pts, styles.ptsValue]}>{fmt(r.score.total, lang)}</Text>
            </Pressable>
          ))}
          {ranked.length > shown ? (
            <Pressable style={styles.more} onPress={() => setShown((n) => n + PAGE)}>
              <Text style={styles.toggle}>+ {Math.min(PAGE, ranked.length - shown)}</Text>
            </Pressable>
          ) : null}
        </Card>
      ) : null}
      {data && !isDemo ? (
        <Text style={styles.footnote}>
          {t.updated} {new Date(data.generatedAt).toLocaleString(localeTag(lang), { dateStyle: 'medium', timeStyle: 'short' })} · {t.sourceLabel}: {data.source}
        </Text>
      ) : null}
      {data?.players.some((p) => p.credit) ? (
        <Link href={{ pathname: '/credits', params: { league: code } }} style={styles.credits}>
          {t.photosFrom}
        </Link>
      ) : null}
    </ScrollView>
  );
}

const ALL_POS: Position[] = ['GK', 'DEF', 'MID', 'FWD'];

/** "+10", "−0.5", or "+4 GK / +2 DEF" for position-dependent rules. */
function pointsLabel(r: Rule): string {
  const sign = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : '0');
  const vals = ALL_POS.map((p) => r.points(p));
  if (vals.every((v) => v === vals[0])) return sign(vals[0]);
  return ALL_POS.filter((p, i) => vals[i] !== 0).map((p, i, arr) => `${sign(r.points(p))} ${p}`).join(' / ');
}

const fmt = (n: number, lang: string) => n.toLocaleString(localeTag(lang as Lang), { maximumFractionDigits: 1 });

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
  pts: { width: 62, textAlign: 'right' },
  credits: { color: colors.muted, fontSize: 12, textAlign: 'center', paddingVertical: space(2), textDecorationLine: 'underline' },
  posRow: { flexDirection: 'row', gap: space(2), marginBottom: space(3) },
  posChip: { flex: 1, alignItems: 'center', borderWidth: 1, borderColor: colors.border, borderRadius: 999, paddingVertical: space(2) },
  formulaHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: space(1) },
  toggle: { color: colors.accent, fontSize: 13, fontWeight: '700' },
  catTitle: { color: colors.text, fontSize: 13, fontWeight: '800', marginBottom: space(1), textTransform: 'uppercase', letterSpacing: 0.5 },
  more: { alignItems: 'center', paddingVertical: space(4) },
  footnote: { color: colors.muted, fontSize: 11, textAlign: 'center', marginTop: space(2) },
  ptsValue: { color: colors.accent, fontSize: 16, fontWeight: '900' },
});
