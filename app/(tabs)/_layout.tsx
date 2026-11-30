import { Tabs } from 'expo-router';
import { ColorValue, Text } from 'react-native';
import { useI18n } from '../../src/i18n';
import { colors } from '../../src/theme';

const icon = (glyph: string) => ({ color }: { color: ColorValue }) => <Text style={{ color, fontSize: 18 }}>{glyph}</Text>;

export default function TabsLayout() {
  const { t } = useI18n();
  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: colors.bg },
        headerTintColor: colors.text,
        headerTitleStyle: { fontWeight: '800' },
        tabBarStyle: { backgroundColor: colors.bg, borderTopColor: colors.border },
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.muted,
        sceneStyle: { backgroundColor: colors.bg },
      }}
    >
      <Tabs.Screen name="index" options={{ title: t.matches, headerTitle: 'True Stats', tabBarIcon: icon('⚽') }} />
      <Tabs.Screen name="leagues" options={{ title: t.leagues, tabBarIcon: icon('🏆') }} />
      <Tabs.Screen name="truth" options={{ title: t.truthCheck, tabBarIcon: icon('✓') }} />
      <Tabs.Screen name="settings" options={{ title: t.settings, tabBarIcon: icon('⚙') }} />
    </Tabs>
  );
}
