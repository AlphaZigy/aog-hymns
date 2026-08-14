import { forwardRef } from 'react';
import { Pressable, type PressableProps, StyleSheet, View, type ViewStyle } from 'react-native';
import { useTheme, MIN_TOUCH_TARGET, radius } from '@/lib/theme';
import { Icon, type IconName } from './Icon';

export type TouchableProps = PressableProps & {
  /** Required. An unlabelled control is invisible to a screen reader. */
  accessibilityLabel: string;
  style?: ViewStyle | ViewStyle[];
};

/**
 * The only pressable in the app.
 *
 * It enforces the two things that were inconsistent before: a 44×44 minimum
 * target, and a mandatory accessibility label — the type signature makes the
 * label impossible to forget.
 */
export const Touchable = forwardRef<View, TouchableProps>(function Touchable(
  { style, accessibilityRole = 'button', ...rest },
  ref,
) {
  const { colors } = useTheme();
  return (
    <Pressable
      ref={ref}
      accessibilityRole={accessibilityRole}
      android_ripple={{ color: colors.accentSoft }}
      hitSlop={8}
      style={({ pressed }) => [styles.base, pressed && styles.pressed, style as ViewStyle]}
      {...rest}
    />
  );
});

type IconButtonProps = Omit<TouchableProps, 'children'> & {
  name: IconName;
  size?: number;
  color?: string;
  filled?: boolean;
};

export function IconButton({ name, size = 22, color, filled, style, ...rest }: IconButtonProps) {
  return (
    <Touchable style={[styles.iconButton, style as ViewStyle]} {...rest}>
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
  pressed: { opacity: 0.6 },
  iconButton: {
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
  },
});
