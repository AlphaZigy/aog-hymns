import { useCallback, useMemo } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getSongsByIds, type SongSummary } from '@/lib/db/repository';
import { useLibrary } from '@/lib/store/library';
import { useTheme, space } from '@/lib/theme';
import { AppBar } from '@/components/AppBar';
import { IconButton } from '@/components/Touchable';
import { SongRow } from '@/components/SongRow';
import { EmptyState } from '@/components/EmptyState';
import { Text } from '@/components/Text';

export default function FavouritesTab() {
  const router = useRouter();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  const favourites = useLibrary((s) => s.favourites);
  const clearFavourites = useLibrary((s) => s.clearFavourites);

  // Newest first — a Set preserves insertion order, so this needs no timestamp.
  const songs = useMemo(() => getSongsByIds([...favourites].reverse()), [favourites]);

  const openSong = useCallback(
    (song: SongSummary) => router.push({ pathname: '/song/[id]', params: { id: song.id } }),
    [router],
  );

  const confirmClear = useCallback(() => {
    Alert.alert('Clear favourites', `Remove all ${songs.length} favourites?`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Clear all', style: 'destructive', onPress: clearFavourites },
    ]);
  }, [songs.length, clearFavourites]);

  return (
    <View style={[styles.fill, { backgroundColor: colors.bg }]}>
      <AppBar
        title="Favourites"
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
          action={{ label: 'Browse hymns', onPress: () => router.push('/') }}
        />
      ) : (
        <>
          <View style={[styles.countBar, { borderBottomColor: colors.border }]}>
            <Text variant="caption" tone="faint">
              {songs.length} saved
            </Text>
          </View>
          <FlashList
            data={songs}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => <SongRow song={item} onPress={openSong} />}
            contentContainerStyle={{ paddingBottom: insets.bottom + space.xl }}
          />
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  countBar: {
    paddingHorizontal: space.lg,
    paddingVertical: space.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
});
