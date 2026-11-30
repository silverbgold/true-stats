import { ReactNode } from 'react';
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { isDemo } from './api';
import { localeTag, useI18n } from './i18n';
import { leagueByCode } from './leagues';
import { colors, radius, space } from './theme';
import { Match, Team } from './types';

export function DemoBanner() {
  const { t } = useI18n();
  if (!isDemo) return null;
  return (
    <View style={s.banner}>
      <Text style={s.bannerText}>{t.demoBanner}</Text>
    </View>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: object }) {
  return <View style={[s.card, style]}>{children}</View>;
}

export function SectionTitle({ children }: { children: ReactNode }) {
  return <Text style={s.section}>{children}</Text>;
}

export function Loading() {
  const { t } = useI18n();
  return (
    <View style={s.center}>
      <ActivityIndicator color={colors.accent} />
      <Text style={s.muted}>{t.loading}</Text>
    </View>
  );
}

export function ErrorBox({ onRetry }: { onRetry: () => void }) {
  const { t } = useI18n();
  return (
    <View style={s.center}>
      <Text style={s.muted}>{t.error}</Text>
      <Pressable style={s.button} onPress={onRetry}>
        <Text style={s.buttonText}>{t.retry}</Text>
      </Pressable>
    </View>
  );
}

export function Crest({ team, size = 20 }: { team: Team; size?: number }) {
  if (team.crest) return <Image source={{ uri: team.crest }} style={{ width: size, height: size }} resizeMode="contain" />;
  return (
    <View style={[s.crestFallback, { width: size, height: size, borderRadius: size / 2 }]}>
      <Text style={[s.crestText, { fontSize: size * 0.45 }]}>{(team.tla ?? team.name).slice(0, 1)}</Text>
    </View>
  );
}

export function MatchRow({ m, showLeague = true }: { m: Match; showLeague?: boolean }) {
  const { t, lang } = useI18n();
  const live = m.status === 'IN_PLAY' || m.status === 'PAUSED';
  const done = m.status === 'FINISHED';
  const time = new Date(m.utcDate).toLocaleTimeString(localeTag(lang), { hour: '2-digit', minute: '2-digit' });
  const league = leagueByCode(m.competition.code);
  return (
    <View style={s.match}>
      <View style={s.matchMeta}>
        {live ? <Text style={s.live}>{t.live}</Text> : <Text style={s.muted}>{done ? t.full : time}</Text>}
        {showLeague && <Text style={s.leagueTag}>{league?.flag ?? ''} {m.competition.code}</Text>}
      </View>
      <View style={{ flex: 1, gap: space(1.5) }}>
        <TeamLine team={m.homeTeam} goals={m.score.fullTime.home} />
        <TeamLine team={m.awayTeam} goals={m.score.fullTime.away} />
      </View>
    </View>
  );
}

function TeamLine({ team, goals }: { team: Team; goals: number | null }) {
  return (
    <View style={s.teamLine}>
      <Crest team={team} />
      <Text style={s.teamName} numberOfLines={1}>
        {team.shortName ?? team.name}
      </Text>
      <Text style={s.score}>{goals ?? ''}</Text>
    </View>
  );
}

export const s = StyleSheet.create({
  banner: { backgroundColor: '#3A2F0B', borderColor: colors.gold, borderWidth: 1, borderRadius: radius, padding: space(3), marginBottom: space(3) },
  bannerText: { color: colors.gold, fontSize: 13 },
  card: { backgroundColor: colors.card, borderRadius: radius, borderWidth: 1, borderColor: colors.border, padding: space(3), marginBottom: space(3) },
  section: { color: colors.text, fontSize: 18, fontWeight: '700', marginTop: space(2), marginBottom: space(2) },
  center: { alignItems: 'center', justifyContent: 'center', padding: space(8), gap: space(3) },
  muted: { color: colors.muted, fontSize: 13 },
  button: { backgroundColor: colors.accent, borderRadius: radius, paddingVertical: space(3), paddingHorizontal: space(5), alignItems: 'center' },
  buttonText: { color: colors.bg, fontWeight: '700', fontSize: 15 },
  crestFallback: { backgroundColor: colors.cardAlt, alignItems: 'center', justifyContent: 'center' },
  crestText: { color: colors.text, fontWeight: '700' },
  match: { flexDirection: 'row', alignItems: 'center', paddingVertical: space(3), borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border, gap: space(3) },
  matchMeta: { width: 64, gap: space(1) },
  live: { color: colors.danger, fontWeight: '800', fontSize: 12 },
  leagueTag: { color: colors.muted, fontSize: 11 },
  teamLine: { flexDirection: 'row', alignItems: 'center', gap: space(2) },
  teamName: { color: colors.text, fontSize: 15, flex: 1 },
  score: { color: colors.text, fontSize: 16, fontWeight: '700', minWidth: 20, textAlign: 'right' },
});
