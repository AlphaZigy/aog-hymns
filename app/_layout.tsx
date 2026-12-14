import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import * as SplashScreen from 'expo-splash-screen';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as SystemUI from 'expo-system-ui';
import { useFonts } from 'expo-font';
import { initContentDatabase } from '@/lib/db/content';
import { useHideSystemBars } from '@/lib/system/immersive';
import { useSettings } from '@/lib/store/settings';
import { useDialogs } from '@/lib/dialog';
import { useTheme } from '@/lib/theme';
import { ErrorBoundary as AppErrorBoundary } from '@/components/ErrorBoundary';
import { DialogHost } from '@/components/DialogHost';
import { ToastHost } from '@/components/ToastHost';

SplashScreen.preventAutoHideAsync().catch(() => {
  // Already hidden, or the module is unavailable in this environment.
});

/**
 * Expo Go ships its own splash screen and cannot be reconfigured, so calling
 * this there only logs a warning. The fade is a nicety for real builds; guard
 * it rather than leave a warning in every development session.
 */
if (Constants.executionEnvironment !== ExecutionEnvironment.StoreClient) {
  SplashScreen.setOptions({ duration: 200, fade: true });
}

/** expo-router renders this instead of a white screen when a route throws. */
export { ErrorBoundary } from 'expo-router';

export default function RootLayout() {
  // Only static faces: Android resolves a variable font's weight axis
  // unreliably, which once made verse text look thin. See theme/tokens.ts.
  const [fontsLoaded, fontError] = useFonts({
    'Poppins-Bold': require('../assets/fonts/Poppins-Bold.ttf'),
    'Poppins-Black': require('../assets/fonts/Poppins-Black.ttf'),
  });
  const [dbReady, setDbReady] = useState(false);
  const [dbError, setDbError] = useState<Error | null>(null);

  useEffect(() => {
    initContentDatabase()
      .then(() => setDbReady(true))
      .catch((e: unknown) => setDbError(e instanceof Error ? e : new Error(String(e))));
  }, []);

  // A missing font must not block the app — the system face is a fine fallback.
  const ready = (fontsLoaded || !!fontError) && (dbReady || !!dbError);

  const onLayout = useCallback(() => {
    if (ready) void SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;

  return (
    <AppErrorBoundary error={dbError}>
      <Shell onLayout={onLayout} />
    </AppErrorBoundary>
  );
}

function Shell({ onLayout }: { onLayout: () => void }) {
  const { colors, isDark } = useTheme();
  const dialogOpen = useDialogs((s) => s.queue.length > 0);

  // App-wide rather than per screen, so the bar never flickers between routes.
  useHideSystemBars(useSettings((s) => s.hideSystemBars));

  // Paints the window background so rotation and overscroll never reveal white.
  useEffect(() => {
    void SystemUI.setBackgroundColorAsync(colors.bg);
  }, [colors.bg]);

  const navTheme = {
    ...(isDark ? DarkTheme : DefaultTheme),
    colors: {
      ...(isDark ? DarkTheme : DefaultTheme).colors,
      primary: colors.accent,
      background: colors.bg,
      card: colors.surface,
      text: colors.ink,
      border: colors.border,
      notification: colors.accent,
    },
  };

  return (
    <View style={styles.fill}>
      <SafeAreaProvider>
        <ThemeProvider value={navTheme}>
          <View style={[styles.fill, { backgroundColor: colors.bg }]} onLayout={onLayout}>
            <StatusBar style={isDark ? 'light' : 'dark'} />
            {/*
              While a dialog is up, the app behind it is taken out of the
              screen reader's reach, so swiping cannot wander past the dialog
              into a screen the user cannot see.
            */}
            <View
              style={styles.fill}
              importantForAccessibility={dialogOpen ? 'no-hide-descendants' : 'auto'}
              accessibilityElementsHidden={dialogOpen}
            >
              <Stack
                screenOptions={{
                  headerShown: false,
                  contentStyle: { backgroundColor: colors.bg },
                  animation: 'slide_from_right',
                }}
              >
                <Stack.Screen name="(tabs)" />
                <Stack.Screen name="song/[id]" />
                <Stack.Screen name="report" />
                <Stack.Screen
                  name="search"
                  options={{ presentation: 'modal', animation: 'slide_from_bottom' }}
                />
              </Stack>
            </View>
            {/* Under the dialog host, so a dialog always covers a snackbar. */}
            <ToastHost />
            <DialogHost />
          </View>
        </ThemeProvider>
      </SafeAreaProvider>
    </View>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
