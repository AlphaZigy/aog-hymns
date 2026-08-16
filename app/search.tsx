import { useCallback, useDeferredValue, useMemo, useRef, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { search, type SongSummary } from '@/lib/db/repository';
import { useTheme, space, radius, fontSize, MIN_TOUCH_TARGET } from '@/lib/theme';
import { IconButton } from '@/components/Touchable';
import { SongRow } from '@/components/SongRow';
import { EmptyState } from '@/components/EmptyState';
import { Text } from '@/components/Text';

export default function SearchScreen() {
  const router = useRouter();
  const { collection } = useLocalSearchParams<{ collection?: string }>();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const inputRef = useRef<TextInput>(null);

  const [query, setQuery] = useState('');

  /**
   * No debounce timer. FTS5 answers in well under a millisecond for this
   * corpus, so the only thing worth smoothing is React's own work — which
   * `useDeferredValue` handles without adding latency to the common case.
   */
  const deferred = useDeferredValue(query);
  const results = useMemo(
    () => (deferred.trim() ? search(deferred, collection) : []),
    [deferred, collection],
  );

  const openSong = useCallback(
    (song: SongSummary) => {
      router.dismissTo({ pathname: '/song/[id]', params: { id: song.id } });
    },
    [router],
  );

  const hasQuery = query.trim().length > 0;

  return (
    <View style={[styles.fill, { backgroundColor: colors.bg, paddingTop: insets.top }]}>
      <View style={styles.header}>
        <View style={[styles.field, { backgroundColor: colors.surfaceAlt, borderColor: colors.border }]}>
          <TextInput
            ref={inputRef}
            autoFocus
            value={query}
            onChangeText={setQuery}
            placeholder="Search by number, title or words"
            placeholderTextColor={colors.inkFaint}
            style={[styles.input, { color: colors.ink }]}
            returnKeyType="search"
            autoCorrect={false}
            autoCapitalize="none"
            clearButtonMode="while-editing"
            accessibilityLabel="Search hymns"
            maxFontSizeMultiplier={1.4}
          />
        </View>
        <IconButton name="close" accessibilityLabel="Close search" onPress={() => router.back()} />
      </View>

      {!hasQuery ? (
        <EmptyState
          icon="search"
          title="Find a hymn"
          message="Type a hymn number, part of a title, or any line you remember. Accents are ignored, so plain spelling works."
        />
      ) : results.length === 0 ? (
        <EmptyState
          icon="search"
          title="Nothing found"
          message={`No hymns match “${query.trim()}”. Try fewer words, or search by number.`}
        />
      ) : (
        <>
          <View
            style={styles.countBar}
            accessibilityLiveRegion="polite"
            accessible
            accessibilityLabel={`${results.length} ${results.length === 1 ? 'result' : 'results'} for ${query.trim()}`}
          >
            <Text variant="caption" tone="faint">
              {results.length} {results.length === 1 ? 'result' : 'results'}
            </Text>
          </View>
          <FlashList
            data={results}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => <SongRow song={item} onPress={openSong} />}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            contentContainerStyle={{ paddingBottom: insets.bottom + space.xl }}
          />
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
  },
  field: {
    flex: 1,
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: space.lg,
    justifyContent: 'center',
    minHeight: MIN_TOUCH_TARGET,
  },
  input: { fontSize: fontSize.bodyLg, paddingVertical: space.sm },
  countBar: { paddingHorizontal: space.lg, paddingVertical: space.sm },
});
