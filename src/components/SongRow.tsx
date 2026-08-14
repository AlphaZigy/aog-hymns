import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTheme, space, radius, fontFamily, fontSize } from '@/lib/theme';
import { useIsFavourite } from '@/lib/store/library';
import type { SongSummary } from '@/lib/db/repository';
import { Text } from './Text';
import { Touchable } from './Touchable';
import { Icon } from './Icon';

type Props = {
  song: SongSummary;
  onPress: (song: SongSummary) => void;
};

/**
 * A single row in a hymn list.
 *
 * `useIsFavourite` subscribes to one id, so toggling a favourite re-renders
 * this row and nothing else. Combined with `memo`, scrolling a 168-row list
 * while hearts change costs effectively nothing.
 */
export const SongRow = memo(function SongRow({ song, onPress }: Props) {
  const { colors } = useTheme();
  const isFavourite = useIsFavourite(song.id);

  return (
    <Touchable
      onPress={() => onPress(song)}
      accessibilityLabel={`${song.title}, number ${song.number}${isFavourite ? ', favourite' : ''}`}
      accessibilityHint="Opens the hymn"
      style={[styles.row, { borderBottomColor: colors.border }]}
    >
      <View style={[styles.badge, { backgroundColor: colors.accentSoft }]}>
        <Text
          style={[styles.number, { color: colors.accent }]}
          maxFontSizeMultiplier={1.3}
          numberOfLines={1}
        >
          {song.number}
        </Text>
      </View>

      <View style={styles.body}>
        <Text variant="bodyLg" weight="500" numberOfLines={1}>
          {song.title}
        </Text>
        <Text variant="small" tone="faint" numberOfLines={1} style={styles.preview}>
          {song.preview}
        </Text>
      </View>

      {isFavourite ? <Icon name="heart" size={16} color={colors.accent} filled /> : null}
      <Icon name="chevron-right" size={18} color={colors.inkFaint} />
    </Touchable>
  );
});

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  badge: {
    minWidth: 44,
    height: 36,
    paddingHorizontal: space.sm,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  number: {
    fontFamily: fontFamily.display,
    fontSize: fontSize.bodyLg,
    fontVariant: ['tabular-nums'],
  },
  body: { flex: 1, gap: 2 },
  preview: { opacity: 0.9 },
});
