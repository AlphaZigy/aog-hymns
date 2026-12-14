import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import { ActivityIndicator, BackHandler, Linking, StyleSheet, View } from 'react-native';
import { WebView, type WebViewNavigation } from 'react-native-webview';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { correctionUrl, staysInApp } from '@/lib/system/corrections';
import { useTheme } from '@/lib/theme';
import { AppBar } from '@/components/AppBar';
import { IconButton } from '@/components/Touchable';
import { EmptyState } from '@/components/EmptyState';

/**
 * The correction form, inside the app.
 *
 * The header is the app's own, so the reader knows where they are and how to
 * get back to the hymn; the page below it is the website's form.
 */
export default function ReportScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ collection?: string; number?: string; title?: string }>();

  const url =
    params.collection && params.number
      ? correctionUrl({ collection: params.collection, number: params.number })
      : correctionUrl();

  const webRef = useRef<ComponentRef<typeof WebView>>(null);
  const [progress, setProgress] = useState(0);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  /** Bumped by "Try again", which remounts the page from scratch. */
  const [attempt, setAttempt] = useState(0);
  const [canGoBack, setCanGoBack] = useState(false);

  // Android back steps back through the form's pages before leaving the screen.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!canGoBack) return false;
      webRef.current?.goBack();
      return true;
    });
    return () => sub.remove();
  }, [canGoBack]);

  const onNavigation = useCallback((nav: WebViewNavigation) => setCanGoBack(nav.canGoBack), []);

  const retry = () => {
    setFailed(false);
    setLoading(true);
    setProgress(0);
    setAttempt((n) => n + 1);
  };

  return (
    <View style={[styles.fill, { backgroundColor: colors.bg }]}>
      <AppBar
        title="Report a mistake"
        subtitle={params.title ? `${params.number} · ${params.title}` : undefined}
        left={<IconButton name="arrow-left" accessibilityLabel="Back" onPress={() => router.back()} />}
      />

      {/* A thin bar under the header while the page loads, so a slow connection still shows movement. */}
      <View style={[styles.track, { opacity: loading && !failed ? 1 : 0 }]}>
        <View
          style={[styles.progress, { width: `${Math.max(progress, 0.08) * 100}%`, backgroundColor: colors.accent }]}
        />
      </View>

      {failed ? (
        <EmptyState
          icon="flag"
          title="Can’t reach the form"
          message="Reporting a mistake needs an internet connection. Your hymns still work without one — try again when you’re connected."
          action={{ label: 'Try again', onPress: retry }}
        />
      ) : (
        <View style={[styles.fill, { paddingBottom: insets.bottom }]}>
          <WebView
            key={attempt}
            ref={webRef}
            source={{ uri: url }}
            style={[styles.fill, { backgroundColor: colors.bg }]}
            onLoadProgress={(e) => setProgress(e.nativeEvent.progress)}
            onLoadEnd={() => setLoading(false)}
            onError={() => setFailed(true)}
            onHttpError={(e) => {
              if (e.nativeEvent.statusCode >= 500) setFailed(true);
            }}
            onNavigationStateChange={onNavigation}
            onShouldStartLoadWithRequest={(req) => {
              if (staysInApp(req.url)) return true;
              void Linking.openURL(req.url).catch(() => {});
              return false;
            }}
            setSupportMultipleWindows={false}
            allowsBackForwardNavigationGestures
            // Nothing from the form is kept after the screen closes.
            incognito
            startInLoadingState
            renderLoading={() => (
              <View style={[StyleSheet.absoluteFill, styles.center, { backgroundColor: colors.bg }]}>
                <ActivityIndicator color={colors.accent} size="large" />
              </View>
            )}
          />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center' },
  track: { height: 3 },
  progress: { height: 3, borderTopRightRadius: 2, borderBottomRightRadius: 2 },
});
