import { useCallback, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getSongsByIds, type SongSummary } from '@/lib/db/repository';
import { useLibrary } from '@/lib/store/library';
import { showDialog } from '@/lib/dialog';
import { showToast } from '@/lib/toast';
import { haptics } from '@/lib/system/haptics';
import { useTheme, space, CONTENT_MAX_WIDTH } from '@/lib/theme';
import { AppBar } from '@/components/AppBar';
import { IconButton } from '@/components/Touchable';
import { SongRow } from '@/components/SongRow';
import { EmptyState } from '@/components/EmptyState';

export default function FavouritesTab() {
  const router = useRouter();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  const favourites = useLibrary((s) => s.favourites);
  const clearFavourites = useLibrary((s) => s.clearFavourites);
  const restoreFavourites = useLibrary((s) => s.restoreFavourites);

  // Newest first — a Set preserves insertion order, so this needs no timestamp.
  const songs = useMemo(() => getSongsByIds([...favourites].reverse()), [favourites]);

  const openSong = useCallback(
    (song: SongSummary) => router.push({ pathname: '/song/[id]', params: { id: song.id } }),
    [router],
  );

  /**
   * Asked first, because it removes everything at once — and then still
   * undoable for a few seconds, because a confirmation tapped through on
   * reflex is no protection at all.
   */
  const confirmClear = useCallback(() => {
    const clear = () => {
      const previous = favourites;
      clearFavourites();
      haptics.warn();
      showToast({
        message: 'Favourites cleared',
        icon: 'trash',
        action: { label: 'Undo', onPress: () => restoreFavourites(previous) },
      });
    };
    showDialog({
      title: 'Clear favourites?',
      message:
        songs.length === 1
          ? 'Remove your saved hymn from favourites?'
          : `Remove all ${songs.length} hymns from favourites?`,
      icon: 'trash',
      buttons: [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Clear all', style: 'destructive', onPress: clear },
      ],
    });
  }, [songs.length, favourites, clearFavourites, restoreFavourites]);

  return (
    <View style={[styles.fill, { backgroundColor: colors.bg }]}>
      <AppBar
        title="Favourites"
        subtitle={songs.length > 0 ? `${songs.length} saved` : undefined}
        right={
          songs.length > 0 ? (
            <IconButton
              name="trash"
              accessibilityLabel="Clear all favourites"
              onPress={confirmClear}
            />
          ) : null
        }
      />

      {songs.length === 0 ? (
        <EmptyState
          icon="heart"
          title="No favourites yet"
          message="Tap the heart on any hymn to keep it here for quick access during a service."
          action={{ label: 'Browse hymns', onPress: () => router.navigate('/') }}
        />
      ) : (
        <View
          style={[styles.column, { paddingLeft: insets.left, paddingRight: insets.right }]}
        >
          <FlashList
            data={songs}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => <SongRow song={item} onPress={openSong} />}
            contentContainerStyle={{ paddingBottom: space.xl }}
          />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  column: { flex: 1, width: '100%', maxWidth: CONTENT_MAX_WIDTH, alignSelf: 'center' },
});
