import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  type LayoutChangeEvent,
  ScrollView,
  Share,
  StyleSheet,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { FlashList, type FlashListRef } from '@shopify/flash-list';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import * as Clipboard from 'expo-clipboard';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { getSong, listSongs, type Song, type SongSummary } from '@/lib/db/repository';
import { useTheme, space, fontFamily, fontSize } from '@/lib/theme';
import { useSettings } from '@/lib/store/settings';
import { useLibrary, useIsFavourite } from '@/lib/store/library';
import { announce, useReduceMotion } from '@/lib/a11y';
import { useImmersiveReading } from '@/lib/system/immersive';
import { AppBar } from '@/components/AppBar';
import { IconButton, Touchable } from '@/components/Touchable';
import { Text } from '@/components/Text';
import { Verse } from '@/components/Verse';

export default function SongReader() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { colors, readingSize } = useTheme();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReduceMotion();

  const keepScreenOn = useSettings((s) => s.keepScreenOn);
  const showVerseNumbers = useSettings((s) => s.showVerseNumbers);
  const immersiveReading = useSettings((s) => s.immersiveReading);
  const toggleFavourite = useLibrary((s) => s.toggleFavourite);
  const noteVisit = useLibrary((s) => s.noteVisit);

  const collectionId = useMemo(() => String(id ?? '').split(':')[0] ?? '', [id]);
  const songs = useMemo(() => listSongs(collectionId), [collectionId]);

  const startIndex = useMemo(() => {
    const i = songs.findIndex((s) => s.id === id);
    return i >= 0 ? i : 0;
  }, [songs, id]);

  const [index, setIndex] = useState(startIndex);
  const listRef = useRef<FlashListRef<SongSummary>>(null);

  /**
   * The pager sizes itself from its actual container, not from the window.
   *
   * This is what makes the layout fluid: rotate the phone, open the app in
   * split screen, or run it on a tablet, and the pages re-measure and re-snap
   * instead of being stuck at whatever the window was on first render. It is
   * also what gives each page a real height, without which the verses cannot
   * scroll.
   */
  const [size, setSize] = useState({ width: 0, height: 0 });

  const onContainerLayout = useCallback((e: LayoutChangeEvent) => {
    const { width: w, height: h } = e.nativeEvent.layout;
    setSize((prev) => (prev.width === w && prev.height === h ? prev : { width: w, height: h }));
  }, []);

  /** Identity changes only when a setting a page renders with changes. */
  const pageSettings = useMemo(
    () => ({ readingSize, showVerseNumbers, width: size.width, height: size.height }),
    [readingSize, showVerseNumbers, size.width, size.height],
  );

  const current = songs[index];
  const isFavourite = useIsFavourite(current?.id ?? '');

  // Android's on-screen buttons step aside while reading; restored on exit.
  useImmersiveReading(immersiveReading);

  /**
   * Keeps the page in step when the route changes underneath a mounted reader —
   * arriving from search, or following a deep link while already reading.
   *
   * This no-ops during normal swiping: `onMomentumEnd` sets the index first and
   * then the param, so by the time this runs the two already agree.
   */
  useEffect(() => {
    if (!id || songs[index]?.id === id) return;
    const target = songs.findIndex((s) => s.id === id);
    if (target < 0) return;
    setIndex(target);
    listRef.current?.scrollToIndex({ index: target, animated: false });
  }, [id, songs, index]);

  /**
   * Re-anchors the pager after a geometry change so rotating the phone keeps
   * you on the same hymn instead of landing between two pages.
   *
   * The index is read through a ref on purpose: this should fire when the
   * measurements change, not every time the page does.
   */
  const indexRef = useRef(index);
  indexRef.current = index;
  useEffect(() => {
    if (size.width <= 0) return;
    listRef.current?.scrollToIndex({ index: indexRef.current, animated: false });
  }, [size.width]);

  // Record the visit for "recently read". Runs on settle, not on every frame.
  useEffect(() => {
    if (current) noteVisit({ id: current.id, title: current.title, number: current.number });
  }, [current, noteVisit]);

  useEffect(() => {
    if (!keepScreenOn) return;
    void activateKeepAwakeAsync();
    return () => {
      // Cleanup must return void, not the promise this resolves to.
      void deactivateKeepAwake();
    };
  }, [keepScreenOn]);

  /**
   * The page indicator and the route follow the gesture; they never drive it.
   * Scrolling is a native paged ScrollView, so the neighbouring hymn is really
   * sliding in under the finger rather than being swapped in afterwards.
   */
  const onMomentumEnd = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      if (size.width <= 0) return;
      const next = Math.round(e.nativeEvent.contentOffset.x / size.width);
      if (next === index || !songs[next]) return;
      setIndex(next);
      // Keep the URL truthful so back, deep links and sharing all still work.
      router.setParams({ id: songs[next].id });
      announce(`${songs[next].title}, number ${songs[next].number}`);
    },
    [index, size.width, songs, router],
  );

  const goTo = useCallback(
    (target: number) => {
      if (target < 0 || target >= songs.length) return;
      void Haptics.selectionAsync();
      listRef.current?.scrollToIndex({ index: target, animated: !reduceMotion });
      setIndex(target);
      const song = songs[target];
      if (song) {
        router.setParams({ id: song.id });
        announce(`${song.title}, number ${song.number}`);
      }
    },
    [songs, reduceMotion, router],
  );

  const onFavourite = useCallback(() => {
    if (!current) return;
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    toggleFavourite(current.id);
    announce(isFavourite ? 'Removed from favourites' : 'Added to favourites');
  }, [current, toggleFavourite, isFavourite]);

  const onShare = useCallback(async () => {
    if (!current) return;
    const song = getSong(current.id);
    if (!song) return;
    const body = song.verses
      .map((v) => (v.label ? `${v.label}\n${v.body}` : v.body))
      .join('\n\n');
    await Share.share({
      title: song.title,
      message: `${song.title} (${song.number})\n\n${body}`,
    });
  }, [current]);

  if (!current) {
    return (
      <View style={[styles.fill, styles.center, { backgroundColor: colors.bg }]}>
        <Text tone="muted">This hymn could not be found.</Text>
      </View>
    );
  }

  return (
    <View style={[styles.fill, { backgroundColor: colors.bg }]}>
      <AppBar
        flat
        title={current.title}
        subtitle={`${current.number} · ${index + 1} of ${songs.length}`}
        left={
          <IconButton name="arrow-left" accessibilityLabel="Back" onPress={() => router.back()} />
        }
        right={
          <View style={styles.actions}>
            <IconButton
              name="heart"
              filled={isFavourite}
              color={isFavourite ? colors.accent : undefined}
              accessibilityLabel={isFavourite ? 'Remove from favourites' : 'Add to favourites'}
              onPress={onFavourite}
            />
            <IconButton name="share" accessibilityLabel="Share this hymn" onPress={onShare} />
          </View>
        }
      />

      <View
        style={styles.fill}
        onLayout={onContainerLayout}
        // The accessible equivalent of the swipe. TalkBack and VoiceOver expose
        // these as flick gestures, so a screen-reader user can move between
        // hymns without the buttons below.
        accessible={false}
        accessibilityActions={[
          { name: 'increment', label: 'Next hymn' },
          { name: 'decrement', label: 'Previous hymn' },
        ]}
        onAccessibilityAction={(e) => {
          if (e.nativeEvent.actionName === 'increment') goTo(index + 1);
          if (e.nativeEvent.actionName === 'decrement') goTo(index - 1);
        }}
      >
        {size.width > 0 ? (
        <FlashList
          ref={listRef}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          data={songs}
          initialScrollIndex={startIndex}
          keyExtractor={(item) => item.id}
          onMomentumScrollEnd={onMomentumEnd}
          // FlashList already mounts only what is near the viewport, so one
          // screen of draw distance keeps roughly the current page plus its two
          // neighbours alive. An earlier version also gated rendering on a
          // React state index; because FlashList does not re-render rows when
          // unrelated state changes, pages that scrolled into view kept the
          // empty branch and showed blank.
          drawDistance={size.width}
          // Settings and the measured size are read inside each page, so
          // FlashList has to be told when they change or recycled rows keep the
          // old values.
          extraData={pageSettings}
          renderItem={({ item }) => (
            <SongPage
              summary={item}
              width={size.width}
              height={size.height}
              readingSize={readingSize}
              showVerseNumbers={showVerseNumbers}
            />
          )}
        />
        ) : null}
      </View>

      <ReaderBar
        index={index}
        total={songs.length}
        bottomInset={insets.bottom}
        onPrev={() => goTo(index - 1)}
        onNext={() => goTo(index + 1)}
        onCopy={async () => {
          const song = getSong(current.id);
          if (!song) return;
          await Clipboard.setStringAsync(
            `${song.title} (${song.number})\n\n${song.verses.map((v) => v.body).join('\n\n')}`,
          );
          announce('Hymn copied');
        }}
      />
    </View>
  );
}

// ------------------------------------------------------------------ page ---

function SongPage({
  summary,
  width,
  height,
  readingSize,
  showVerseNumbers,
}: {
  summary: SongSummary;
  width: number;
  /**
   * Explicit, and measured from the real container rather than the window.
   *
   * A horizontal list gives its items no height of their own. Without one, the
   * ScrollView below is unbounded, grows to fit the whole hymn, and therefore
   * never scrolls — the verses past the fold simply sit off-screen.
   */
  height: number;
  readingSize: number;
  showVerseNumbers: boolean;
}) {
  /**
   * Derived, not stored in state.
   *
   * FlashList recycles page components, so the same instance is reused for a
   * different hymn as you swipe. Holding the loaded song in state and filling
   * it once meant a recycled page kept rendering the previous hymn's verses.
   * Reading through a memo keyed on the id cannot go stale — and a SQLite read
   * here is sub-millisecond, so there is nothing to cache.
   */
  const song = useMemo<Song | null>(() => getSong(summary.id), [summary.id]);

  return (
    <View style={{ width, height }}>
      {song ? (
        <ScrollView
          style={styles.fill}
          contentContainerStyle={styles.page}
          showsVerticalScrollIndicator={false}
          // Lets a horizontal swipe start even when the finger lands on text.
          directionalLockEnabled
          // Momentum that carries, rather than stopping dead under the finger.
          decelerationRate="normal"
          scrollEventThrottle={16}
        >
          {/*
            Caps the measure. On a phone this is a no-op, but in landscape or on
            a tablet an uncapped column runs to 100+ characters a line, which is
            genuinely hard to read. Centred, so the page stays balanced as the
            container grows.
          */}
          <View style={styles.measure}>
            <Text style={styles.pageTitle} accessibilityRole="header">
              {song.title}
            </Text>
            {song.verses.map((verse) => (
              <Verse
                key={verse.ordinal}
                verse={verse}
                language={song.language}
                size={readingSize}
                showNumber={showVerseNumbers}
              />
            ))}
          </View>
        </ScrollView>
      ) : null}
    </View>
  );
}

// ------------------------------------------------------------------- bar ---

function ReaderBar({
  index,
  total,
  bottomInset,
  onPrev,
  onNext,
  onCopy,
}: {
  index: number;
  total: number;
  bottomInset: number;
  onPrev: () => void;
  onNext: () => void;
  onCopy: () => void;
}) {
  const { colors } = useTheme();
  const atStart = index === 0;
  const atEnd = index === total - 1;

  return (
    <View
      style={[
        styles.bar,
        {
          paddingBottom: bottomInset || space.sm,
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
        },
      ]}
    >
      <Touchable
        accessibilityLabel="Previous hymn"
        accessibilityState={{ disabled: atStart }}
        disabled={atStart}
        onPress={onPrev}
        style={[styles.navButton, atStart && styles.disabled]}
      >
        <Text tone={atStart ? 'faint' : 'accent'} font="title">
          Previous
        </Text>
      </Touchable>

      <IconButton name="copy" accessibilityLabel="Copy hymn text" onPress={onCopy} size={20} />

      <Touchable
        accessibilityLabel="Next hymn"
        accessibilityState={{ disabled: atEnd }}
        disabled={atEnd}
        onPress={onNext}
        style={[styles.navButton, atEnd && styles.disabled]}
      >
        <Text tone={atEnd ? 'faint' : 'accent'} font="title">
          Next
        </Text>
      </Touchable>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center' },
  actions: { flexDirection: 'row', alignItems: 'center' },
  page: {
    paddingHorizontal: space.xl,
    paddingTop: space.md,
    // Room to breathe past the last verse, so the hymn does not end flush
    // against the reader bar.
    paddingBottom: space.xxxl,
  },
  measure: { width: '100%', maxWidth: 620, alignSelf: 'center' },
  pageTitle: {
    fontFamily: fontFamily.title,
    fontSize: fontSize.headline,
    marginBottom: space.lg,
  },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: space.lg,
    paddingTop: space.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  navButton: { paddingHorizontal: space.md, justifyContent: 'center' },
  disabled: { opacity: 0.4 },
});
