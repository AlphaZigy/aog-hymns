import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme, space, fontFamily, fontSize, MIN_TOUCH_TARGET } from '@/lib/theme';
import { Text } from './Text';

type Props = {
  title: string;
  subtitle?: string;
  left?: ReactNode;
  right?: ReactNode;
  /** Renders flat against the content, for the reader where chrome should recede. */
  flat?: boolean;
};

/**
 * The app's only header.
 *
 * Sits under the status bar rather than hiding it — people check the time
 * mid-service, and the previous version hid the clock on the one screen they
 * looked at longest.
 */
export function AppBar({ title, subtitle, left, right, flat = false }: Props) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <View
      style={[
        styles.bar,
        {
          paddingTop: insets.top,
          backgroundColor: flat ? colors.bg : colors.surface,
          borderBottomColor: flat ? 'transparent' : colors.border,
        },
      ]}
    >
      <View style={styles.row}>
        <View style={styles.side}>{left}</View>
        <View style={styles.titles}>
          <Text
            numberOfLines={1}
            style={styles.title}
            accessibilityRole="header"
            maxFontSizeMultiplier={1.3}
          >
            {title}
          </Text>
          {subtitle ? (
            <Text variant="caption" tone="muted" numberOfLines={1} maxFontSizeMultiplier={1.3}>
              {subtitle}
            </Text>
          ) : null}
        </View>
        <View style={[styles.side, styles.sideRight]}>{right}</View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { borderBottomWidth: StyleSheet.hairlineWidth },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 56,
    paddingHorizontal: space.sm,
    gap: space.sm,
  },
  side: { flexDirection: 'row', alignItems: 'center', minWidth: MIN_TOUCH_TARGET },
  sideRight: { justifyContent: 'flex-end' },
  titles: { flex: 1, justifyContent: 'center' },
  title: {
    fontFamily: fontFamily.title,
    fontSize: fontSize.title,
    letterSpacing: 0.2,
  },
});
