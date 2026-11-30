import { Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { fetchLeagueFile, useData } from '../src/api';
import { useI18n } from '../src/i18n';
import { LEAGUES } from '../src/leagues';
import { colors, radius, space } from '../src/theme';
import { ErrorBox, Loading, PlayerAvatar, s as ui } from '../src/ui';

/** Credits for every Wikimedia Commons photo, league by league, as their licences require. */
export default function CreditsScreen() {
  const { t } = useI18n();
  const params = useLocalSearchParams<{ league?: string }>();
  const [code, setCode] = useState(params.league ?? 'BSA');
  const { data, error, loading, reload } = useData(() => fetchLeagueFile(code), [code]);
  const credited = (data?.players ?? []).filter((p) => p.credit).sort((a, b) => a.name.localeCompare(b.name));

  return (
    <>
      <Stack.Screen options={{ title: t.photoCredits }} />
      <ScrollView contentContainerStyle={styles.page}>
        <Text style={styles.intro}>{t.photoCreditsIntro}</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          {LEAGUES.map((l) => (
            <Pressable key={l.code} onPress={() => setCode(l.code)} style={[styles.chip, code === l.code && styles.chipActive]}>
              <Text style={[styles.chipText, code === l.code && styles.chipTextActive]}>
                {l.flag} {l.code === 'BSA' ? 'Brasileirão' : l.name}
              </Text>
            </Pressable>
          ))}
        </ScrollView>
        {loading && !data ? <Loading /> : null}
        {error ? <ErrorBox onRetry={reload} /> : null}
        {data && credited.length === 0 ? <Text style={ui.muted}>{t.noCredits}</Text> : null}
        {credited.map((p) => (
          <Pressable key={p.id} onPress={() => p.credit && Linking.openURL(p.credit.page)} style={styles.row}>
            <PlayerAvatar name={p.name} photo={p.photo} team={p.team} size={36} />
            <View style={{ flex: 1 }}>
              <Text style={styles.player}>{p.name}</Text>
              <Text style={ui.muted} numberOfLines={2}>
                {p.credit?.author} · {p.credit?.license}
              </Text>
            </View>
            <Text style={styles.link}>↗</Text>
          </Pressable>
        ))}
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  page: { padding: space(4), maxWidth: 720, width: '100%', alignSelf: 'center' },
  intro: { color: colors.text, fontSize: 14, lineHeight: 20, marginBottom: space(3) },
  chips: { gap: space(2), paddingBottom: space(3) },
  chip: { borderWidth: 1, borderColor: colors.border, borderRadius: 999, paddingVertical: space(2), paddingHorizontal: space(3) },
  chipActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  chipText: { color: colors.text, fontSize: 13 },
  chipTextActive: { color: colors.bg, fontWeight: '700' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space(3), backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1, borderRadius: radius, padding: space(3), marginBottom: space(2) },
  player: { color: colors.text, fontSize: 15, fontWeight: '700' },
  link: { color: colors.accent, fontSize: 18 },
});
