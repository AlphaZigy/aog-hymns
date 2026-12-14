import type { ComponentRef, Ref } from 'react';
import {
  Platform,
  Pressable,
  type PressableProps,
  StyleSheet,
  type StyleProp,
  type View,
  type ViewStyle,
} from 'react-native';
import { useTheme, MIN_TOUCH_TARGET, radius } from '@/lib/theme';
import { Icon, type IconName } from './Icon';

export type TouchableProps = Omit<PressableProps, 'style'> & {
  /** Required. An unlabelled control is invisible to a screen reader. */
  accessibilityLabel: string;
  style?: StyleProp<ViewStyle>;
  ref?: Ref<ComponentRef<typeof View>>;
};

/**
 * The only pressable in the app.
 *
 * It enforces the two things that were inconsistent before: a 48×48 minimum
 * target, and a mandatory accessibility label — the type signature makes the
 * label impossible to forget.
 *
 * Press feedback follows each platform rather than splitting the difference:
 * Android draws its ripple, iOS dims the control while the finger is down.
 * Both are immediate — they come from the press itself, not from whatever the
 * press goes on to do.
 */
export function Touchable({ style, accessibilityRole = 'button', ref, ...rest }: TouchableProps) {
  const { colors } = useTheme();
  return (
    <Pressable
      ref={ref}
      accessibilityRole={accessibilityRole}
      android_ripple={{ color: colors.ripple }}
      hitSlop={8}
      style={({ pressed }) => [styles.base, pressed && IOS_PRESSED, style]}
      {...rest}
    />
  );
}

/** Android's ripple already shows the press; dimming as well would double it. */
const IOS_PRESSED = Platform.OS === 'ios' ? { opacity: 0.55 } : null;

type IconButtonProps = Omit<TouchableProps, 'children'> & {
  name: IconName;
  size?: number;
  color?: string;
  filled?: boolean;
};

export function IconButton({ name, size = 22, color, filled, style, ...rest }: IconButtonProps) {
  const { colors } = useTheme();
  return (
    <Touchable
      style={[styles.iconButton, style]}
      // A round ripple the size of the target, as native icon buttons have.
      android_ripple={{ color: colors.ripple, borderless: true, radius: MIN_TOUCH_TARGET / 2 }}
      {...rest}
    >
      <Icon name={name} size={size} color={color} filled={filled} />
    </Touchable>
  );
}

const styles = StyleSheet.create({
  base: {
    minWidth: MIN_TOUCH_TARGET,
    minHeight: MIN_TOUCH_TARGET,
    justifyContent: 'center',
  },
  iconButton: {
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
  },
});
