import { useRouter } from 'expo-router';
import { ReactNode, useState } from 'react';
import { ActivityIndicator, Image, Pressable, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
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

/** Player photo (or initials when there is none) with a mini team crest on the corner. */
export function PlayerAvatar({ name, photo, team, size = 44 }: { name: string; photo?: string; team: Team; size?: number }) {
  const [broken, setBroken] = useState(false);
  const parts = name.trim().split(/\s+/);
  const initials = ((parts[0]?.[0] ?? '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
  const crest = Math.round(size * 0.42);
  return (
    <View style={{ width: size, height: size }}>
      <View style={[s.avatar, { width: size, height: size, borderRadius: size / 2 }]}>
        {photo && !broken ? (
          <Image source={{ uri: photo }} onError={() => setBroken(true)} style={{ width: size, height: size }} resizeMode="cover" accessibilityLabel={name} />
        ) : (
          <Text style={[s.avatarText, { fontSize: size * 0.36 }]}>{initials}</Text>
        )}
      </View>
      <View style={[s.avatarCrest, { width: crest + 4, height: crest + 4, borderRadius: (crest + 4) / 2 }]}>
        <Crest team={team} size={crest} />
      </View>
    </View>
  );
}

/** Wraps anything that names a team; tapping it opens that team's profile. */
export function TeamLink({ team, league, style, children }: { team: Team; league: string; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const router = useRouter();
  return (
    <Pressable
      accessibilityRole="link"
      onPress={() => router.push({ pathname: '/team/[league]/[id]', params: { league, id: String(team.id) } })}
      style={({ pressed }) => [style, pressed && { opacity: 0.6 }]}
    >
      {children}
    </Pressable>
  );
}

/** One match, laid out as: status · home team · score · away team. */
export function MatchRow({ m, showLeague = false, last = false }: { m: Match; showLeague?: boolean; last?: boolean }) {
  const { t, lang } = useI18n();
  const live = m.status === 'IN_PLAY' || m.status === 'PAUSED';
  const done = m.status === 'FINISHED';
  const off = m.status === 'POSTPONED' || m.status === 'CANCELLED' || m.status === 'SUSPENDED';
  const time = new Date(m.utcDate).toLocaleTimeString(localeTag(lang), { hour: '2-digit', minute: '2-digit' });
  const league = leagueByCode(m.competition.code);
  const started = live || done;
  return (
    <View style={[s.match, last && { borderBottomWidth: 0 }]}>
      <View style={[s.pill, live && s.pillLive]}>
        <Text style={[s.pillText, live && s.pillTextLive]} numberOfLines={1}>
          {live ? m.clock || '●' : done ? t.full : off ? 'PP' : ''}
        </Text>
      </View>
      <TeamLink team={m.homeTeam} league={m.competition.code} style={s.side}>
        <Text style={[s.teamName, { textAlign: 'right' }]} numberOfLines={1}>
          {m.homeTeam.shortName ?? m.homeTeam.name}
        </Text>
        <Crest team={m.homeTeam} />
      </TeamLink>
      <Text style={[s.score, live && { color: colors.accent }, !started && s.kickoff]}>
        {started ? `${m.score.fullTime.home ?? 0} - ${m.score.fullTime.away ?? 0}` : time}
      </Text>
      <TeamLink team={m.awayTeam} league={m.competition.code} style={[s.side, { justifyContent: 'flex-start' }]}>
        <Crest team={m.awayTeam} />
        <Text style={s.teamName} numberOfLines={1}>
          {m.awayTeam.shortName ?? m.awayTeam.name}
        </Text>
      </TeamLink>
      {showLeague ? <Text style={s.leagueTag}>{league?.flag}</Text> : null}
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
  avatar: { backgroundColor: colors.cardAlt, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  avatarText: { color: colors.text, fontWeight: '800' },
  avatarCrest: { position: 'absolute', right: -4, bottom: -4, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  crestFallback: { backgroundColor: colors.cardAlt, alignItems: 'center', justifyContent: 'center' },
  crestText: { color: colors.text, fontWeight: '700' },
  match: { flexDirection: 'row', alignItems: 'center', paddingVertical: space(4), paddingHorizontal: space(3), borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border, gap: space(2) },
  pill: { width: 44, height: 24, borderRadius: 8, backgroundColor: colors.cardAlt, alignItems: 'center', justifyContent: 'center' },
  pillLive: { backgroundColor: colors.accent },
  pillText: { color: colors.muted, fontSize: 11, fontWeight: '700' },
  pillTextLive: { color: colors.bg },
  side: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: space(2), minWidth: 0 },
  leagueTag: { color: colors.muted, fontSize: 12 },
  teamName: { color: colors.text, fontSize: 14, fontWeight: '600', flexShrink: 1 },
  score: { color: colors.text, fontSize: 16, fontWeight: '800', width: 58, textAlign: 'center' },
  kickoff: { color: colors.muted, fontSize: 13, fontWeight: '600' },
});
