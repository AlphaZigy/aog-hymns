import { useCallback, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { listSongs, type SongSummary } from '@/lib/db/repository';
import { useTheme, space } from '@/lib/theme';
import { AppBar } from '@/components/AppBar';
import { IconButton } from '@/components/Touchable';
import { SongRow } from '@/components/SongRow';
import { Text } from '@/components/Text';

type Props = {
  collectionId: string;
  title: string;
  /** Shows the AOG emblem in the header. On by default for the home tab. */
  brand?: boolean;
};

/**
 * Browse one collection.
 *
 * Hymns and Mission Songs were two near-identical screens in the previous
 * version. They are the same screen with a different collection id — adding a
 * third hymnal later is a row in the database, not another file.
 */
export function CollectionScreen({ collectionId, title, brand = false }: Props) {
  const router = useRouter();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  // 173 rows total; reading them once at mount is cheaper than any cache.
  const songs = useMemo(() => listSongs(collectionId), [collectionId]);

  const openSong = useCallback(
    (song: SongSummary) => router.push({ pathname: '/song/[id]', params: { id: song.id } }),
    [router],
  );

  const renderItem = useCallback(
    ({ item }: { item: SongSummary }) => <SongRow song={item} onPress={openSong} />,
    [openSong],
  );

  return (
    <View style={[styles.fill, { backgroundColor: colors.bg }]}>
      <AppBar
        brand={brand}
        title={title}
        right={
          <IconButton
            name="search"
            accessibilityLabel={`Search ${title.toLowerCase()}`}
            onPress={() => router.push({ pathname: '/search', params: { collection: collectionId } })}
          />
        }
      />

      <View
        style={[styles.countBar, { borderBottomColor: colors.border }]}
        accessible
        accessibilityLabel={`${songs.length} ${songs.length === 1 ? 'hymn' : 'hymns'} in ${title}`}
      >
        <Text variant="caption" tone="faint">
          {songs.length} {songs.length === 1 ? 'hymn' : 'hymns'}
        </Text>
      </View>

      <FlashList
        data={songs}
        renderItem={renderItem}
        keyExtractor={keyExtractor}
        contentContainerStyle={{ paddingBottom: insets.bottom + space.xl }}
        keyboardShouldPersistTaps="handled"
        // Deliberately no removeClippedSubviews: with variable-height rows on
        // Android it causes blank cells.
      />
    </View>
  );
}

/**
 * Stable, content-derived key. The previous version fell back to the array
 * index for the 108 hymns that had no id, which made rows swap state whenever
 * the list was filtered.
 */
const keyExtractor = (item: SongSummary) => item.id;

const styles = StyleSheet.create({
  fill: { flex: 1 },
  countBar: {
    paddingHorizontal: space.lg,
    paddingVertical: space.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
});
