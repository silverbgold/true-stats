import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { fetchScorers } from '../../src/api';
import { useI18n } from '../../src/i18n';
import { LEAGUES } from '../../src/leagues';
import { colors, radius, space } from '../../src/theme';
import { Scorer } from '../../src/types';
import { Card, DemoBanner, s as ui } from '../../src/ui';

type Result = { verdict: boolean; scorer: Scorer; claim: number } | 'notfound' | null;

// Strip accents so "Joao" matches "João".
const norm = (x: string) => x.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

export default function TruthCheckScreen() {
  const { t } = useI18n();
  const [code, setCode] = useState('BSA');
  const [name, setName] = useState('');
  const [claim, setClaim] = useState('');
  const [result, setResult] = useState<Result>(null);
  const [busy, setBusy] = useState(false);

  const check = async () => {
    const n = Number(claim);
    if (!name.trim() || !Number.isFinite(n)) return;
    setBusy(true);
    try {
      const scorers = await fetchScorers(code);
      const q = norm(name);
      const hit = scorers.find((sc) => norm(sc.player.name).includes(q));
      setResult(hit ? { verdict: hit.goals >= n, scorer: hit, claim: n } : 'notfound');
    } catch {
      setResult('notfound');
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
      <DemoBanner />
      <Text style={styles.intro}>{t.tcIntro}</Text>

      <Text style={styles.label}>{t.tcLeague}</Text>
      <View style={styles.wrap}>
        {LEAGUES.map((l) => (
          <Pressable key={l.code} onPress={() => setCode(l.code)} style={[styles.chip, code === l.code && styles.chipActive]}>
            <Text style={[styles.chipText, code === l.code && styles.chipTextActive]}>{l.flag} {l.code}</Text>
          </Pressable>
        ))}
      </View>

      <Text style={styles.label}>{t.tcPlayer}</Text>
      <TextInput value={name} onChangeText={setName} style={styles.input} placeholderTextColor={colors.muted} placeholder="Lucas…" />

      <Text style={styles.label}>{t.tcClaim}</Text>
      <TextInput value={claim} onChangeText={setClaim} style={styles.input} keyboardType="number-pad" placeholderTextColor={colors.muted} placeholder="10" />

      <Pressable style={[ui.button, { marginTop: space(4), opacity: busy ? 0.6 : 1 }]} onPress={check} disabled={busy}>
        <Text style={ui.buttonText}>{t.tcCheck}</Text>
      </Pressable>

      {result === 'notfound' && (
        <Card style={{ marginTop: space(5) }}>
          <Text style={ui.muted}>{t.tcNotFound}</Text>
        </Card>
      )}
      {result && result !== 'notfound' && <Verdict r={result} />}
    </ScrollView>
  );
}

function Verdict({ r }: { r: { verdict: boolean; scorer: Scorer; claim: number } }) {
  const { t } = useI18n();
  const { scorer } = r;
  const games = scorer.playedMatches ?? 0;
  const nonPen = scorer.goals - (scorer.penalties ?? 0);
  const color = r.verdict ? colors.accent : colors.danger;
  return (
    <Card style={{ marginTop: space(5), borderColor: color }}>
      <Text style={[styles.verdict, { color }]}>{r.verdict ? t.tcTrue : t.tcFalse}</Text>
      <Text style={styles.player}>{scorer.player.name} · {scorer.team.shortName ?? scorer.team.name}</Text>
      <View style={styles.stats}>
        <Stat label={t.tcActual} value={`${scorer.goals} ${t.goals.toLowerCase()}`} />
        <Stat label={t.games} value={String(games || '–')} />
        <Stat label={t.perGame} value={games ? (scorer.goals / games).toFixed(2) : '–'} />
      </View>
      <Text style={ui.muted}>
        {t.tcContext}: {nonPen} {t.tcNonPen}
        {scorer.assists != null ? ` · ${scorer.assists} ${t.assists.toLowerCase()}` : ''}
      </Text>
    </Card>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flex: 1 }}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={ui.muted}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { padding: space(4), maxWidth: 720, width: '100%', alignSelf: 'center' },
  intro: { color: colors.text, fontSize: 17, fontWeight: '600', marginBottom: space(2) },
  label: { color: colors.muted, fontSize: 13, marginTop: space(4), marginBottom: space(2) },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space(2) },
  chip: { borderWidth: 1, borderColor: colors.border, borderRadius: 999, paddingVertical: space(1.5), paddingHorizontal: space(3) },
  chipActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  chipText: { color: colors.text, fontSize: 13 },
  chipTextActive: { color: colors.bg, fontWeight: '700' },
  input: { backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1, borderRadius: radius, color: colors.text, padding: space(3), fontSize: 16 },
  verdict: { fontSize: 30, fontWeight: '900', letterSpacing: 1 },
  player: { color: colors.text, fontSize: 16, fontWeight: '700', marginVertical: space(2) },
  stats: { flexDirection: 'row', marginVertical: space(3) },
  statValue: { color: colors.text, fontSize: 20, fontWeight: '800' },
});
