import type { ReactNode } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme, space, fontFamily, fontSize, MIN_TOUCH_TARGET } from '@/lib/theme';
import { Text } from './Text';

type Props = {
  title: string;
  subtitle?: string;
  left?: ReactNode;
  right?: ReactNode;
  /**
   * Renders flat against the page, for the reader, where chrome should recede
   * behind the hymn. Every other header carries the brand tint.
   */
  flat?: boolean;
  /** Shows the AOG emblem before the title. Used on the app's home surface. */
  brand?: boolean;
};

/**
 * The app's only header.
 *
 * Sits under the status bar rather than hiding it — people check the time
 * mid-service, and the previous version hid the clock on the one screen they
 * looked at longest.
 */
export function AppBar({ title, subtitle, left, right, flat = false, brand = false }: Props) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <View
      style={[
        {
          paddingTop: insets.top,
          // In landscape the notch is on a side; keep controls out from under it.
          paddingLeft: insets.left,
          paddingRight: insets.right,
          backgroundColor: flat ? colors.bg : colors.accentSoft,
        },
      ]}
    >
      <View style={styles.row}>
        {/*
          Rendered only when occupied. An always-present slot reserved a
          touch-target's width on every screen that has no back button, which
          pushed the emblem a finger's width in from the edge for nothing. The
          controls that go in here enforce their own 48dp.
        */}
        {left ? <View style={styles.side}>{left}</View> : null}
        {brand ? (
          <Image
            source={require('../../assets/brand-mark.png')}
            style={styles.brand}
            resizeMode="contain"
            // Decorative: the title beside it already names the screen.
            accessibilityElementsHidden
            importantForAccessibility="no"
          />
        ) : null}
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
        {right ? <View style={[styles.side, styles.sideRight]}>{right}</View> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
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
  brand: { width: 30, height: 30, marginRight: 2 },
  title: {
    fontFamily: fontFamily.title,
    fontSize: fontSize.title,
    letterSpacing: 0.2,
  },
});
