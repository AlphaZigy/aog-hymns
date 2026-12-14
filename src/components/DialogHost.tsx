import { Fragment, useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import {
  AccessibilityInfo,
  Animated,
  BackHandler,
  Easing,
  Platform,
  Pressable,
  StyleSheet,
  View,
  type ViewStyle,
} from 'react-native';
import { FullWindowOverlay } from 'react-native-screens';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { resolveDialog, useDialogs, type DialogButton, type QueuedDialog } from '@/lib/dialog';
import { useReduceMotion } from '@/lib/a11y';
import { useTheme, space, radius, MIN_TOUCH_TARGET } from '@/lib/theme';
import { Icon } from './Icon';
import { Text } from './Text';
import { Touchable } from './Touchable';

/**
 * Where the dialog is drawn.
 *
 * On iOS, search is a native modal presented in its own view controller, above
 * anything in the root view; FullWindowOverlay lifts the dialog into a window
 * above that. Android has no such layer — its modal screens live in the same
 * hierarchy — and an RN <Modal> there opens a separate window that does not
 * carry the hidden navigation bar, so the buttons would pop back up behind
 * every dialog. Drawing in place avoids both.
 */
const Layer = Platform.OS === 'ios' ? FullWindowOverlay : Fragment;

/** Mounted once, last in the root layout, so it sits above every screen. */
export function DialogHost() {
  const current = useDialogs((s) => s.queue[0]);
  if (!current) return null;
  return (
    <Layer>
      {/* Keyed, so a queued dialog animates in afresh rather than inheriting the last one's state. */}
      {current.presentation === 'sheet' ? (
        <SheetCard key={current.id} dialog={current} />
      ) : (
        <DialogCard key={current.id} dialog={current} />
      )}
    </Layer>
  );
}

/**
 * What an alert and a sheet share: the enter and exit animation, moving the
 * screen reader onto the dialog, and back closing it rather than the screen.
 */
function useDialogLifecycle(dialog: QueuedDialog) {
  const [progress] = useState(() => new Animated.Value(0));
  const closing = useRef(false);
  const header = useRef<ComponentRef<typeof View>>(null);
  const cancelable = dialog.cancelable !== false;

  useEffect(() => {
    Animated.spring(progress, {
      toValue: 1,
      damping: 20,
      stiffness: 280,
      mass: 0.8,
      useNativeDriver: true,
    }).start(() => {
      // Otherwise TalkBack stays on the control that raised the dialog.
      if (header.current) AccessibilityInfo.sendAccessibilityEvent(header.current, 'focus');
    });
  }, [progress]);

  const close = useCallback(
    (button?: DialogButton) => {
      if (closing.current) return;
      closing.current = true;
      // The handler runs after the card has gone, so an action that navigates
      // or leaves the app does not cut the animation off halfway.
      Animated.timing(progress, {
        toValue: 0,
        duration: 140,
        easing: Easing.in(Easing.quad),
        useNativeDriver: true,
      }).start(() => resolveDialog(dialog.id, button));
    },
    [progress, dialog.id],
  );

  // Registered after every screen's handler, so it is asked first — back closes
  // the dialog and never reaches the navigator underneath.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (cancelable) close();
      return true;
    });
    return () => sub.remove();
  }, [cancelable, close]);

  return { progress, header, cancelable, close };
}

function DialogCard({ dialog }: { dialog: QueuedDialog }) {
  const { colors } = useTheme();
  const reduceMotion = useReduceMotion();
  const { progress, header, cancelable, close } = useDialogLifecycle(dialog);

  const danger = dialog.buttons.some((b) => b.style === 'destructive');
  const stacked = dialog.buttons.length > 2;

  const opacity = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 1],
    extrapolate: 'clamp',
  });
  const scale = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [reduceMotion ? 1 : 0.9, 1],
  });

  return (
    <View style={styles.layer}>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: colors.scrim, opacity }]}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={cancelable ? () => close() : undefined}
          accessible={false}
          importantForAccessibility="no"
        />
      </Animated.View>

      <Animated.View
        accessibilityViewIsModal
        style={[
          styles.card,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
            boxShadow: `0px 24px 48px ${colors.shadow}`,
            opacity,
            transform: [{ scale }],
          },
        ]}
      >
        <View ref={header} accessible accessibilityRole="alert" style={styles.header}>
          {dialog.icon ? (
            <View
              style={[
                styles.badge,
                { backgroundColor: danger ? colors.dangerSoft : colors.accentSoft },
              ]}
            >
              <Icon name={dialog.icon} size={26} color={danger ? colors.danger : colors.accent} />
            </View>
          ) : null}
          <Text variant="title" font="title" center>
            {dialog.title}
          </Text>
          {dialog.message ? (
            <Text tone="muted" center style={styles.message}>
              {dialog.message}
            </Text>
          ) : null}
        </View>

        <View style={[styles.buttons, stacked && styles.stacked]}>
          {dialog.buttons.map((button) => {
            const fill =
              button.style === 'cancel'
                ? colors.surfaceAlt
                : button.style === 'destructive'
                  ? colors.danger
                  : colors.accent;
            const ink = button.style === 'cancel' ? colors.ink : colors.onAccent;
            const style: ViewStyle[] = [styles.button, { backgroundColor: fill }];
            if (!stacked) style.push(styles.buttonInRow);
            return (
              <Touchable
                key={button.text}
                accessibilityLabel={button.text}
                hitSlop={0}
                onPress={() => close(button)}
                style={style}
              >
                <Text font="title" center style={{ color: ink }}>
                  {button.text}
                </Text>
              </Touchable>
            );
          })}
        </View>
      </Animated.View>
    </View>
  );
}

// ------------------------------------------------------------------ sheet ---

/**
 * Below this, the sheet keeps the full width of the screen; above it — a
 * tablet, or a phone on its side — it becomes a centred panel, as native
 * sheets do, rather than a bar stretched across the whole display.
 */
const SHEET_MAX_WIDTH = 560;

function SheetCard({ dialog }: { dialog: QueuedDialog }) {
  const { colors } = useTheme();
  const reduceMotion = useReduceMotion();
  const insets = useSafeAreaInsets();
  const { progress, header, cancelable, close } = useDialogLifecycle(dialog);

  // iOS action sheets end in a Cancel button; Android sheets do not, because
  // back and a tap above the sheet already dismiss them.
  const actions = dialog.buttons.filter((b) => b.style !== 'cancel');
  const cancel = dialog.buttons.find((b) => b.style === 'cancel');
  const showCancel = Platform.OS === 'ios' || (!cancelable && cancel != null);

  const opacity = progress.interpolate({ inputRange: [0, 1], outputRange: [0, 1], extrapolate: 'clamp' });
  const translateY = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [reduceMotion ? 0 : 320, 0],
  });

  return (
    <View style={styles.sheetLayer}>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: colors.scrim, opacity }]}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={cancelable ? () => close() : undefined}
          accessible={false}
          importantForAccessibility="no"
        />
      </Animated.View>

      <Animated.View
        accessibilityViewIsModal
        style={[
          styles.sheet,
          {
            backgroundColor: colors.surface,
            paddingBottom: Math.max(insets.bottom, space.md) + space.sm,
            boxShadow: `0px -8px 32px ${colors.shadow}`,
            opacity: reduceMotion ? opacity : 1,
            transform: [{ translateY }],
          },
        ]}
      >
        {/* Draws the eye to where the sheet can be pulled from; not a control. */}
        <View style={[styles.grabber, { backgroundColor: colors.border }]} />

        <View ref={header} accessible accessibilityRole="header" style={styles.sheetHeader}>
          <Text variant="small" tone="muted" numberOfLines={2}>
            {dialog.title}
          </Text>
          {dialog.message ? (
            <Text variant="caption" tone="faint" numberOfLines={2}>
              {dialog.message}
            </Text>
          ) : null}
        </View>

        {actions.map((button) => {
          const danger = button.style === 'destructive';
          return (
            <Touchable
              key={button.text}
              accessibilityLabel={button.text}
              hitSlop={0}
              onPress={() => close(button)}
              style={styles.sheetRow}
            >
              {button.icon ? (
                <Icon name={button.icon} size={22} color={danger ? colors.danger : colors.inkMuted} />
              ) : null}
              <Text tone={danger ? 'danger' : 'default'} style={styles.sheetLabel}>
                {button.text}
              </Text>
            </Touchable>
          );
        })}

        {showCancel && cancel ? (
          <Touchable
            accessibilityLabel={cancel.text}
            hitSlop={0}
            onPress={() => close(cancel)}
            style={[styles.sheetCancel, { backgroundColor: colors.surfaceAlt }]}
          >
            <Text font="title" center>
              {cancel.text}
            </Text>
          </Touchable>
        ) : null}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  layer: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    padding: space.xl,
  },
  card: {
    width: '100%',
    maxWidth: 360,
    borderRadius: radius.xl,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: space.xl,
    paddingTop: space.xxl,
    paddingBottom: space.xl,
  },
  header: { alignItems: 'center' },
  badge: {
    width: 56,
    height: 56,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: space.lg,
  },
  message: { marginTop: space.sm, lineHeight: 22 },
  buttons: { flexDirection: 'row', gap: space.sm, marginTop: space.xl },
  stacked: { flexDirection: 'column' },
  button: {
    borderRadius: radius.pill,
    paddingHorizontal: space.lg,
    paddingVertical: space.sm,
    alignItems: 'center',
    // Keeps the Android ripple inside the rounded ends.
    overflow: 'hidden',
  },
  buttonInRow: { flex: 1 },
  sheetLayer: { ...StyleSheet.absoluteFill, justifyContent: 'flex-end', alignItems: 'center' },
  sheet: {
    width: '100%',
    maxWidth: SHEET_MAX_WIDTH,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    paddingHorizontal: space.sm,
  },
  grabber: {
    alignSelf: 'center',
    width: 36,
    height: 4,
    borderRadius: 2,
    marginTop: space.sm,
  },
  sheetHeader: { paddingHorizontal: space.lg, paddingTop: space.md, paddingBottom: space.sm, gap: 2 },
  sheetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.lg,
    minHeight: 56,
    paddingHorizontal: space.lg,
    borderRadius: radius.md,
    overflow: 'hidden',
  },
  sheetLabel: { flex: 1 },
  sheetCancel: {
    marginTop: space.sm,
    marginHorizontal: space.sm,
    minHeight: MIN_TOUCH_TARGET + 4,
    borderRadius: radius.pill,
    alignItems: 'center',
    overflow: 'hidden',
  },
});
