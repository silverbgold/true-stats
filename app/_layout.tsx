import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { FavoritesProvider } from '../src/favorites';
import { I18nProvider } from '../src/i18n';
import { colors } from '../src/theme';

export default function RootLayout() {
  return (
    <I18nProvider>
      <FavoritesProvider>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.bg },
          headerTintColor: colors.text,
          contentStyle: { backgroundColor: colors.bg },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="league/[code]" options={{ title: '' }} />
        <Stack.Screen name="team/[league]/[id]" options={{ title: '' }} />
        <Stack.Screen name="credits" options={{ title: '' }} />
        <Stack.Screen name="player/[league]/[id]" options={{ title: '' }} />
      </Stack>
      </FavoritesProvider>
    </I18nProvider>
  );
}
