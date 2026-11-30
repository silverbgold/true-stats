import { Tabs } from 'expo-router';
import { ColorValue, Image, Text } from 'react-native';
import { useI18n } from '../../src/i18n';
import { colors } from '../../src/theme';

// The True Stats logo (crest + wordmark), drawn from brand/svg by brand/app-assets.mjs.
const LOGO = require('../../assets/brand/logo-horizontal.png');
const HeaderLogo = () => (
  <Image source={LOGO} accessibilityLabel="True Stats" style={{ height: 30, width: 30 * (640 / 174) }} resizeMode="contain" />
);

function icon(glyph: string) {
  const TabIcon = ({ color }: { color: ColorValue }) => <Text style={{ color, fontSize: 18 }}>{glyph}</Text>;
  TabIcon.displayName = `TabIcon(${glyph})`;
  return TabIcon;
}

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
      <Tabs.Screen name="index" options={{ title: t.matches, headerTitle: HeaderLogo, tabBarIcon: icon('⚽') }} />
      <Tabs.Screen name="ranking" options={{ title: t.ranking, tabBarIcon: icon('🏆') }} />
      <Tabs.Screen name="leagues" options={{ title: t.leagues, tabBarIcon: icon('📋') }} />
      <Tabs.Screen name="settings" options={{ title: t.settings, tabBarIcon: icon('⚙') }} />
    </Tabs>
  );
}
