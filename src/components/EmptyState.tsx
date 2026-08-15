import { StyleSheet, View } from 'react-native';
import { useTheme, space, radius } from '@/lib/theme';
import { Text } from './Text';
import { Icon, type IconName } from './Icon';
import { Touchable } from './Touchable';

type Props = {
  icon: IconName;
  title: string;
  message: string;
  action?: { label: string; onPress: () => void };
};

/**
 * Replaces the Lottie animations the previous version shipped. Three JSON
 * animations plus the lottie runtime cost far more than they communicated —
 * this says the same thing in a few hundred bytes.
 */
export function EmptyState({ icon, title, message, action }: Props) {
  const { colors } = useTheme();

  return (
    <View style={styles.wrap} accessibilityRole="summary">
      <View style={[styles.halo, { backgroundColor: colors.accentSoft }]}>
        <Icon name={icon} size={30} color={colors.accent} />
      </View>
      <Text variant="title" font="heavy" center style={styles.title}>
        {title}
      </Text>
      <Text variant="body" tone="muted" center style={styles.message}>
        {message}
      </Text>
      {action ? (
        <Touchable
          onPress={action.onPress}
          accessibilityLabel={action.label}
          style={[styles.action, { backgroundColor: colors.accent }]}
        >
          <Text font="title" style={{ color: colors.onAccent }}>
            {action.label}
          </Text>
        </Touchable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: space.xxl,
    paddingBottom: space.xxxl,
    gap: space.sm,
  },
  halo: {
    width: 72,
    height: 72,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: space.sm,
  },
  title: { marginTop: space.xs },
  message: { maxWidth: 300 },
  action: {
    marginTop: space.lg,
    paddingHorizontal: space.xl,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
