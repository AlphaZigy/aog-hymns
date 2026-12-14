import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTheme, space, fontFamily, fontSize } from '@/lib/theme';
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
      style={styles.row}
    >
      <View style={styles.badge}>
        <Text
          style={[styles.number, { color: colors.accent }]}
          maxFontSizeMultiplier={1.3}
          numberOfLines={1}
        >
          {song.number}
        </Text>
      </View>

      <View style={styles.body}>
        <Text variant="bodyLg" font="title" numberOfLines={1}>
          {song.title}
        </Text>
        <Text variant="small" tone="faint" numberOfLines={1} style={styles.preview}>
          {song.preview}
        </Text>
      </View>

      {isFavourite ? <Icon name="heart" size={16} color={colors.accent} filled /> : null}
      <Icon name="chevron-right" size={18} color={colors.inkFaint} />

      {/*
        Starts under the title rather than at the screen edge, so the numbers
        read as one unbroken column and the rows group by their text.
      */}
      <View style={[styles.divider, { backgroundColor: colors.border }]} />
    </Touchable>
  );
});

/** Wide enough for a three-digit number, so every row's text starts in line. */
const BADGE_WIDTH = 44;

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
  },
  badge: { width: BADGE_WIDTH, alignItems: 'center', justifyContent: 'center' },
  number: {
    fontFamily: fontFamily.numeral,
    fontSize: fontSize.bodyLg,
    fontVariant: ['tabular-nums'],
  },
  body: { flex: 1, gap: 2 },
  preview: { opacity: 0.9 },
  divider: {
    position: 'absolute',
    bottom: 0,
    left: space.lg + BADGE_WIDTH + space.md,
    right: 0,
    height: StyleSheet.hairlineWidth,
  },
});
