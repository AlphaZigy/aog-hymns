import { useCallback, useDeferredValue, useMemo, useRef, useState, type ComponentRef } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getSongsByIds, search, type SongSummary } from '@/lib/db/repository';
import { useLibrary } from '@/lib/store/library';
import { showToast } from '@/lib/toast';
import { useTheme, space, radius, fontFamily, fontSize, CONTENT_MAX_WIDTH, MIN_TOUCH_TARGET } from '@/lib/theme';
import { IconButton, Touchable } from '@/components/Touchable';
import { SongRow } from '@/components/SongRow';
import { EmptyState } from '@/components/EmptyState';
import { Icon } from '@/components/Icon';
import { Text } from '@/components/Text';

export default function SearchScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ collection?: string }>();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null);

  const [query, setQuery] = useState('');
  /**
   * The "123" toggle in the field swaps to the number pad — the quickest way
   * to type a hymn number called out in a service.
   */
  const [numeric, setNumeric] = useState(false);
  /**
   * The collection the search was opened from. Widening it is the recovery
   * offered when nothing matches there.
   */
  const [scope, setScope] = useState(params.collection);

  /**
   * No debounce timer. FTS5 answers in well under a millisecond for this
   * corpus, so the only thing worth smoothing is React's own work — which
   * `useDeferredValue` handles without adding latency to the common case.
   */
  const deferred = useDeferredValue(query);
  const results = useMemo(
    () => (deferred.trim() ? search(deferred, scope) : []),
    [deferred, scope],
  );

  const recents = useLibrary((s) => s.recents);
  const clearRecents = useLibrary((s) => s.clearRecents);
  const restoreRecents = useLibrary((s) => s.restoreRecents);
  const recentSongs = useMemo(
    () =>
      getSongsByIds(recents.map((r) => r.songId)).filter(
        (s) => !scope || s.collection === scope,
      ),
    [recents, scope],
  );

  const openSong = useCallback(
    (song: SongSummary) => {
      router.dismissTo({ pathname: '/song/[id]', params: { id: song.id } });
    },
    [router],
  );

  // "137", Enter — straight to the hymn. Number matches always rank first.
  const onSubmit = () => {
    const first = results[0];
    if (first) openSong(first);
  };

  const toggleKeyboard = () => {
    setNumeric((n) => !n);
    // Re-focusing makes both platforms swap the keyboard that is already up.
    inputRef.current?.blur();
    requestAnimationFrame(() => inputRef.current?.focus());
  };

  const onClearRecents = () => {
    const previous = recents;
    clearRecents();
    showToast({
      message: 'History cleared',
      action: { label: 'Undo', onPress: () => restoreRecents(previous) },
    });
  };

  const trimmed = query.trim();
  const hasQuery = trimmed.length > 0;

  return (
    <View
      style={[
        styles.fill,
        {
          backgroundColor: colors.bg,
          paddingTop: insets.top,
          paddingLeft: insets.left,
          paddingRight: insets.right,
        },
      ]}
    >
      <View style={styles.column}>
        <View style={styles.header}>
          <View style={[styles.field, { backgroundColor: colors.surfaceAlt, borderColor: colors.border }]}>
            <Icon name="search" size={20} color={colors.inkMuted} />
            <TextInput
              ref={inputRef}
              autoFocus
              value={query}
              onChangeText={setQuery}
              onSubmitEditing={onSubmit}
              placeholder={numeric ? 'Hymn number' : 'Number, title or words'}
              placeholderTextColor={colors.inkFaint}
              style={[styles.input, { color: colors.ink }]}
              keyboardType={numeric ? 'number-pad' : 'default'}
              returnKeyType="go"
              autoCorrect={false}
              autoCapitalize="none"
              autoComplete="off"
              accessibilityLabel={numeric ? 'Hymn number' : 'Search hymns'}
              maxFontSizeMultiplier={1.4}
            />
            {hasQuery ? (
              <IconButton
                name="close"
                size={18}
                color={colors.inkMuted}
                accessibilityLabel="Clear search"
                onPress={() => {
                  setQuery('');
                  inputRef.current?.focus();
                }}
              />
            ) : null}
            <Touchable
              accessibilityLabel={numeric ? 'Switch to letters keyboard' : 'Switch to number keypad'}
              onPress={toggleKeyboard}
              style={[styles.keyboardToggle, { backgroundColor: colors.surface }]}
            >
              <Text style={[styles.keyboardLabel, { color: colors.accent }]} maxFontSizeMultiplier={1.2}>
                {numeric ? 'ABC' : '123'}
              </Text>
            </Touchable>
          </View>
          <IconButton name="close" accessibilityLabel="Close search" onPress={() => router.back()} />
        </View>

        {!hasQuery ? (
          recentSongs.length > 0 ? (
            <>
              <View style={styles.sectionHeader}>
                <Text variant="caption" tone="faint" accessibilityRole="header" style={styles.sectionLabel}>
                  RECENTLY OPENED
                </Text>
                <Touchable
                  accessibilityLabel="Clear recently opened"
                  onPress={onClearRecents}
                  style={styles.textButton}
                >
                  <Text variant="small" tone="accent" font="title">
                    Clear
                  </Text>
                </Touchable>
              </View>
              <FlashList
                data={recentSongs}
                keyExtractor={keyExtractor}
                renderItem={({ item }) => <SongRow song={item} onPress={openSong} />}
                keyboardShouldPersistTaps="handled"
                keyboardDismissMode="on-drag"
                contentContainerStyle={{ paddingBottom: insets.bottom + space.xl }}
              />
            </>
          ) : (
            <EmptyState
              icon="search"
              title="Find a hymn"
              message="Type a hymn number, part of a title, or any line you remember. Accents are ignored, so plain spelling works."
            />
          )
        ) : results.length === 0 ? (
          <EmptyState
            icon="search"
            title="Nothing found"
            message={
              scope
                ? `No match for “${trimmed}” here. It may be in the other collection.`
                : `No hymns match “${trimmed}”. Try fewer words, or search by number.`
            }
            action={scope ? { label: 'Search all hymns', onPress: () => setScope(undefined) } : undefined}
          />
        ) : (
          <>
            <View
              style={styles.sectionHeader}
              accessibilityLiveRegion="polite"
              accessible
              accessibilityLabel={`${results.length} ${results.length === 1 ? 'result' : 'results'} for ${trimmed}`}
            >
              <Text variant="caption" tone="faint">
                {results.length} {results.length === 1 ? 'result' : 'results'}
              </Text>
            </View>
            <FlashList
              data={results}
              keyExtractor={keyExtractor}
              renderItem={({ item }) => <SongRow song={item} onPress={openSong} />}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="on-drag"
              contentContainerStyle={{ paddingBottom: insets.bottom + space.xl }}
            />
          </>
        )}
      </View>
    </View>
  );
}

const keyExtractor = (item: SongSummary) => item.id;

const styles = StyleSheet.create({
  fill: { flex: 1 },
  column: { flex: 1, width: '100%', maxWidth: CONTENT_MAX_WIDTH, alignSelf: 'center' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    paddingLeft: space.md,
    paddingRight: space.xs,
    paddingVertical: space.sm,
  },
  field: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
    paddingLeft: space.lg,
    paddingRight: space.xs,
    minHeight: MIN_TOUCH_TARGET + 4,
  },
  input: { flex: 1, fontSize: fontSize.bodyLg, paddingVertical: space.sm },
  keyboardToggle: {
    minWidth: 52,
    paddingHorizontal: space.sm,
    alignItems: 'center',
    borderRadius: radius.pill,
    overflow: 'hidden',
  },
  keyboardLabel: { fontFamily: fontFamily.numeral, fontSize: fontSize.small, letterSpacing: 0.5 },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: space.lg,
    minHeight: 40,
  },
  sectionLabel: { letterSpacing: 1.2 },
  textButton: { paddingHorizontal: space.sm, alignItems: 'center' },
});
