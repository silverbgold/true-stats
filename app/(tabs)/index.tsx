import { useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { fetchMatches, useData } from '../../src/api';
import { localeTag, useI18n } from '../../src/i18n';
import { LEAGUES } from '../../src/leagues';
import { colors, space } from '../../src/theme';
import { Match } from '../../src/types';
import { Card, DemoBanner, ErrorBox, Loading, MatchRow, s as ui } from '../../src/ui';

export default function MatchesScreen() {
  const { t, lang } = useI18n();
  const [filter, setFilter] = useState<string | null>(null);
  const { data, error, loading, reload } = useData(() => fetchMatches(), []);

  const groups = useMemo(() => {
    const list = (data ?? []).filter((m) => !filter || m.competition.code === filter);
    const byDay = new Map<string, Match[]>();
    list.forEach((m) => {
      const key = m.utcDate.slice(0, 10);
      byDay.set(key, [...(byDay.get(key) ?? []), m]);
    });
    return [...byDay.entries()];
  }, [data, filter]);

  const todayKey = new Date().toISOString().slice(0, 10);
  const dayLabel = (key: string) =>
    key === todayKey
      ? t.today
      : new Date(`${key}T12:00:00Z`).toLocaleDateString(localeTag(lang), { weekday: 'long', day: 'numeric', month: 'short' });

  return (
    <ScrollView
      contentContainerStyle={styles.page}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={reload} tintColor={colors.accent} />}
    >
      <Text style={styles.tagline}>{t.tagline}</Text>
      <DemoBanner />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        <Chip label={t.all} active={!filter} onPress={() => setFilter(null)} />
        {LEAGUES.map((l) => (
          <Chip key={l.code} label={`${l.flag} ${l.code === 'BSA' ? 'Brasileirão' : l.name}`} active={filter === l.code} onPress={() => setFilter(l.code)} />
        ))}
      </ScrollView>

      {loading && !data ? <Loading /> : null}
      {error ? <ErrorBox onRetry={reload} /> : null}
      {data && groups.length === 0 ? <Text style={ui.muted}>{t.noMatches}</Text> : null}

      {groups.map(([day, matches]) => (
        <View key={day}>
          <Text style={[ui.section, day === todayKey && { color: colors.accent }]}>{dayLabel(day)}</Text>
          <Card>
            {matches.map((m) => (
              <MatchRow key={m.id} m={m} showLeague={!filter} />
            ))}
          </Card>
        </View>
      ))}
    </ScrollView>
  );
}

function Chip({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={[styles.chip, active && styles.chipActive]}>
      <Text style={[styles.chipText, active && styles.chipTextActive]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  page: { padding: space(4), maxWidth: 720, width: '100%', alignSelf: 'center' },
  tagline: { color: colors.accent, fontSize: 15, fontWeight: '700', marginBottom: space(3) },
  chips: { gap: space(2), paddingBottom: space(2) },
  chip: { borderWidth: 1, borderColor: colors.border, borderRadius: 999, paddingVertical: space(2), paddingHorizontal: space(3) },
  chipActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  chipText: { color: colors.text, fontSize: 13 },
  chipTextActive: { color: colors.bg, fontWeight: '700' },
});
