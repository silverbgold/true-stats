import { Link } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useI18n } from '../../src/i18n';
import { LEAGUES } from '../../src/leagues';
import { colors, radius, space } from '../../src/theme';
import { s as ui } from '../../src/ui';

export default function LeaguesScreen() {
  const { lang } = useI18n();
  const regions = [
    { key: 'brazil', title: lang === 'en' ? 'Brazil' : 'Brasil' },
    { key: 'europe', title: lang === 'pt' ? 'Europa' : 'Europe' },
  ] as const;

  return (
    <ScrollView contentContainerStyle={styles.page}>
      {regions.map((r) => (
        <View key={r.key}>
          <Text style={ui.section}>{r.title}</Text>
          {LEAGUES.filter((l) => l.region === r.key).map((l) => (
            <Link key={l.code} href={{ pathname: '/league/[code]', params: { code: l.code } }} asChild>
              <Pressable style={styles.row}>
                <Text style={styles.flag}>{l.flag}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={styles.name}>{l.name}</Text>
                  <Text style={ui.muted}>{l.country}</Text>
                </View>
                <Text style={styles.chev}>›</Text>
              </Pressable>
            </Link>
          ))}
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { padding: space(4), maxWidth: 720, width: '100%', alignSelf: 'center' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(3),
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius,
    padding: space(4),
    marginBottom: space(2),
  },
  flag: { fontSize: 26 },
  name: { color: colors.text, fontSize: 16, fontWeight: '700' },
  chev: { color: colors.muted, fontSize: 26 },
});
