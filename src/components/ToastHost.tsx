import { Fragment, useEffect, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, View } from 'react-native';
import { FullWindowOverlay } from 'react-native-screens';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { hideToast, useToasts, type ActiveToast } from '@/lib/toast';
import { announce, useReduceMotion } from '@/lib/a11y';
import { useTheme, space, radius, BOTTOM_BAR_HEIGHT } from '@/lib/theme';
import { Icon } from './Icon';
import { Text } from './Text';
import { Touchable } from './Touchable';

/** See DialogHost: the same reasoning puts iOS toasts above the search modal. */
const Layer = Platform.OS === 'ios' ? FullWindowOverlay : Fragment;

/**
 * Mounted once at the root. Floats just above the bottom bars, which every
 * screen with actions has, so it never covers the control that raised it.
 */
export function ToastHost() {
  const current = useToasts((s) => s.current);
  if (!current) return null;
  return (
    <Layer>
      <ToastCard key={current.id} toast={current} />
    </Layer>
  );
}

function ToastCard({ toast }: { toast: ActiveToast }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReduceMotion();
  const [progress] = useState(() => new Animated.Value(0));

  useEffect(() => {
    // A screen reader user cannot see it arrive, so it is spoken — action and all.
    announce(toast.action ? `${toast.message}. ${toast.action.label} available.` : toast.message);

    Animated.timing(progress, {
      toValue: 1,
      duration: 180,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    }).start();

    const timer = setTimeout(() => {
      Animated.timing(progress, {
        toValue: 0,
        duration: 160,
        easing: Easing.in(Easing.quad),
        useNativeDriver: true,
      }).start(() => hideToast(toast.id));
    }, toast.duration);
    return () => clearTimeout(timer);
  }, [progress, toast]);

  const translateY = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [reduceMotion ? 0 : 24, 0],
  });

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.layer,
        {
          bottom: insets.bottom + BOTTOM_BAR_HEIGHT + space.sm,
          left: insets.left + space.md,
          right: insets.right + space.md,
        },
      ]}
    >
      <Animated.View
        accessibilityLiveRegion="polite"
        style={[
          styles.card,
          {
            backgroundColor: colors.inverseSurface,
            boxShadow: `0px 6px 20px ${colors.shadow}`,
            opacity: progress,
            transform: [{ translateY }],
          },
        ]}
      >
        {toast.icon ? <Icon name={toast.icon} size={20} color={colors.onInverse} /> : null}
        <Text style={[styles.message, { color: colors.onInverse }]} numberOfLines={2}>
          {toast.message}
        </Text>
        {toast.action ? (
          <Touchable
            accessibilityLabel={toast.action.label}
            onPress={() => {
              hideToast(toast.id);
              toast.action?.onPress();
            }}
            style={styles.action}
          >
            <Text font="title" style={{ color: colors.inverseAccent }}>
              {toast.action.label}
            </Text>
          </Touchable>
        ) : null}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  layer: { position: 'absolute', alignItems: 'center' },
  card: {
    width: '100%',
    maxWidth: 560,
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingLeft: space.lg,
    paddingRight: space.xs,
    borderRadius: radius.md,
  },
  message: { flex: 1, paddingVertical: space.md },
  action: { paddingHorizontal: space.md, alignItems: 'center', borderRadius: radius.sm },
});
