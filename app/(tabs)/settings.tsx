import { Link } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text } from 'react-native';
import { isDemo } from '../../src/api';
import { LANGS, useI18n } from '../../src/i18n';
import { colors, radius, space } from '../../src/theme';
import { Card, s as ui } from '../../src/ui';

export default function SettingsScreen() {
  const { t, lang, setLang } = useI18n();
  return (
    <ScrollView contentContainerStyle={styles.page}>
      <Text style={ui.section}>{t.language}</Text>
      {LANGS.map((l) => (
        <Pressable key={l.code} onPress={() => setLang(l.code)} style={[styles.option, lang === l.code && styles.optionActive]}>
          <Text style={[styles.optionText, lang === l.code && { color: colors.bg, fontWeight: '700' }]}>{l.label}</Text>
        </Pressable>
      ))}

      <Text style={ui.section}>{t.dataSource}</Text>
      <Card>
        <Text style={styles.optionText}>{isDemo ? t.demoData : t.liveData}</Text>
      </Card>

      <Link href="/credits" asChild>
        <Pressable style={styles.option}>
          <Text style={styles.optionText}>{t.photoCredits} ›</Text>
        </Pressable>
      </Link>

      <Text style={ui.section}>{t.about}</Text>
      <Card>
        <Text style={[styles.optionText, { lineHeight: 22 }]}>{t.aboutText}</Text>
        <Text style={[ui.muted, { marginTop: space(2) }]}>{t.tagline}</Text>
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { padding: space(4), maxWidth: 720, width: '100%', alignSelf: 'center' },
  option: { borderWidth: 1, borderColor: colors.border, borderRadius: radius, padding: space(4), marginBottom: space(2), backgroundColor: colors.card },
  optionActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  optionText: { color: colors.text, fontSize: 15 },
});
