import { Component, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { palettes, space } from '@/lib/theme';
import { Text } from './Text';
import { Touchable } from './Touchable';

type Props = { children: ReactNode; error?: Error | null };
type State = { error: Error | null };

/**
 * Last line of defence around the whole app.
 *
 * Deliberately styled without `useTheme` — if the store or database is what
 * failed, reading from them here would throw a second time inside the handler.
 */
export class ErrorBoundary extends Component<Props, State> {
  override state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  override componentDidCatch(error: Error) {
    // Wire a crash reporter here (Sentry.captureException) when one is added.
    console.error('[ErrorBoundary]', error);
  }

  override render() {
    const error = this.state.error ?? this.props.error;
    if (!error) return this.props.children;

    const c = palettes.light;
    return (
      <View style={[styles.wrap, { backgroundColor: c.bg }]}>
        <Text variant="headline" font="heavy" style={{ color: c.ink }}>
          The hymnal could not open
        </Text>
        <Text variant="body" style={[styles.body, { color: c.inkMuted }]}>
          Something went wrong while loading. Closing and reopening the app usually fixes it. If it
          keeps happening, reinstalling will restore the hymnal without losing your favourites.
        </Text>
        <Text variant="caption" style={[styles.detail, { color: c.inkFaint }]} selectable>
          {error.message}
        </Text>
        <Touchable
          accessibilityLabel="Try again"
          onPress={() => this.setState({ error: null })}
          style={[styles.button, { backgroundColor: c.accent }]}
        >
          <Text font="title" style={{ color: c.onAccent }}>
            Try again
          </Text>
        </Touchable>
      </View>
    );
  }
}

const styles = StyleSheet.create({
  wrap: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: space.xl, gap: space.md },
  body: { textAlign: 'center', maxWidth: 340 },
  detail: { textAlign: 'center', marginTop: space.sm },
  button: {
    marginTop: space.lg,
    paddingHorizontal: space.xl,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
