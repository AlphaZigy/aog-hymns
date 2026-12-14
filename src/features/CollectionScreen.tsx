import { useCallback, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { listSongs, type SongSummary } from '@/lib/db/repository';
import { useTheme, space, CONTENT_MAX_WIDTH } from '@/lib/theme';
import { AppBar } from '@/components/AppBar';
import { IconButton } from '@/components/Touchable';
import { SongRow } from '@/components/SongRow';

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
 *
 * The screen has one job — get to a hymn — and two ways to do it: scroll the
 * list, or search from the header. The count that used to sit in a bar of its
 * own is now the header's subtitle, one less band between the title and the
 * first hymn.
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
        subtitle={`${songs.length} ${songs.length === 1 ? 'hymn' : 'hymns'}`}
        right={
          <IconButton
            name="search"
            accessibilityLabel={`Search ${title.toLowerCase()}`}
            onPress={() => router.push({ pathname: '/search', params: { collection: collectionId } })}
          />
        }
      />

      {/* Capped and centred, so a tablet shows a readable column, not a 1200pt row. */}
      <View
        style={[
          styles.column,
          { paddingLeft: insets.left, paddingRight: insets.right },
        ]}
      >
        <FlashList
          data={songs}
          renderItem={renderItem}
          keyExtractor={keyExtractor}
          contentContainerStyle={{ paddingBottom: space.xl }}
          keyboardShouldPersistTaps="handled"
          // Deliberately no removeClippedSubviews: with variable-height rows on
          // Android it causes blank cells.
        />
      </View>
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
  column: { flex: 1, width: '100%', maxWidth: CONTENT_MAX_WIDTH, alignSelf: 'center' },
});
