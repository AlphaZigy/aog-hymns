import { useCallback, useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';
import {
  type LayoutChangeEvent,
  ScrollView,
  Share,
  StyleSheet,
  useWindowDimensions,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { FlashList, type FlashListRef } from '@shopify/flash-list';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Clipboard from 'expo-clipboard';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { getSong, listSongs, type Song, type SongSummary } from '@/lib/db/repository';
import { useTheme, space, fontFamily, fontSize, readingMeasure, BOTTOM_BAR_HEIGHT } from '@/lib/theme';
import { useSettings } from '@/lib/store/settings';
import { useLibrary, useIsFavourite } from '@/lib/store/library';
import { announce, useReduceMotion } from '@/lib/a11y';
import { haptics } from '@/lib/system/haptics';
import { showDialog } from '@/lib/dialog';
import { showToast } from '@/lib/toast';
import { AppBar } from '@/components/AppBar';
import { IconButton, Touchable } from '@/components/Touchable';
import { Text } from '@/components/Text';
import { Icon } from '@/components/Icon';
import { HymnText } from '@/components/HymnText';
import { EmptyState } from '@/components/EmptyState';

export default function SongReader() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { colors, readingSize } = useTheme();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReduceMotion();

  const keepScreenOn = useSettings((s) => s.keepScreenOn);
  const showVerseNumbers = useSettings((s) => s.showVerseNumbers);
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

  /**
   * Keeps the page in step when the route changes underneath a mounted reader —
   * arriving from search, or following a deep link while already reading.
   *
   * Worked out during render, the way React recommends for state that follows
   * a prop, rather than in an effect that would paint the old hymn first. It
   * no-ops during normal swiping: `onMomentumEnd` sets the index before the
   * param, so by the time the param changes the two already agree. Only a
   * genuine jump records a `jump`, which the effect below scrolls to.
   */
  const [route, setRoute] = useState<{ id: string | undefined; jump: number | null }>({
    id,
    jump: null,
  });
  if (route.id !== id) {
    const target = songs.findIndex((s) => s.id === id);
    const jump = target >= 0 && target !== index ? target : null;
    setRoute({ id, jump });
    if (jump !== null) setIndex(jump);
  }
  useEffect(() => {
    if (route.jump !== null) listRef.current?.scrollToIndex({ index: route.jump, animated: false });
  }, [route]);

  /**
   * Re-anchors the pager after a geometry change so rotating the phone keeps
   * you on the same hymn instead of landing between two pages.
   *
   * An effect event, on purpose: this should fire when the measurements
   * change, reading whatever page is current — not every time the page does.
   */
  const reanchor = useEffectEvent(() => {
    listRef.current?.scrollToIndex({ index, animated: false });
  });
  useEffect(() => {
    if (size.width > 0) reanchor();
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
      haptics.select();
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

  /**
   * The heart fills or empties at once — that is the acknowledgement. The
   * snackbar says where the hymn went, and taking one *out* can be undone,
   * since a heart is an easy thing to brush while turning pages.
   */
  const onFavourite = useCallback(() => {
    if (!current) return;
    haptics.tap();
    const songId = current.id;
    toggleFavourite(songId);
    showToast(
      isFavourite
        ? {
            message: 'Removed from Favourites',
            icon: 'heart',
            action: { label: 'Undo', onPress: () => toggleFavourite(songId) },
          }
        : { message: 'Saved to Favourites', icon: 'heart' },
    );
  }, [current, toggleFavourite, isFavourite]);

  /**
   * The correction form is on the website, so this is where a reader who has
   * spotted a wrong word goes. It opens the page for *this* hymn, not the
   * index — they should not have to find again what they are already reading.
   */
  const onReport = useCallback(() => {
    if (!current) return;
    router.push({
      pathname: '/report',
      params: { collection: current.collection, number: current.number, title: current.title },
    });
  }, [current, router]);

  const onShare = useCallback(async () => {
    if (!current) return;
    const song = getSong(current.id);
    if (!song) return;
    const body = song.verses
      .map((v) => (v.label ? `${v.label}\n${v.body}` : v.body))
      .join('\n\n');
    try {
      await Share.share({
        title: song.title,
        message: `${song.title} (${song.number})\n\n${body}`,
      });
    } catch {
      showToast({ message: 'Sharing isn’t available right now. Try Copy instead.' });
    }
  }, [current]);

  /**
   * Copying has no visible result of its own, so without the snackbar a
   * sighted reader had no way to know it had worked.
   */
  const onCopy = useCallback(async () => {
    if (!current) return;
    const song = getSong(current.id);
    if (!song) return;
    try {
      await Clipboard.setStringAsync(
        `${song.title} (${song.number})\n\n${song.verses.map((v) => v.body).join('\n\n')}`,
      );
      haptics.success();
      showToast({ message: 'Hymn copied', icon: 'copy' });
    } catch {
      showToast({ message: 'Couldn’t copy the hymn. Try Share instead.' });
    }
  }, [current]);

  /**
   * Secondary actions live in a sheet rather than across the bars: each is
   * used now and then, and together they crowded out the two that matter in
   * a service — turning the page and keeping a hymn.
   */
  const onMore = useCallback(() => {
    if (!current) return;
    showDialog({
      presentation: 'sheet',
      title: current.title,
      message: `Hymn ${current.number}`,
      buttons: [
        { text: 'Share', icon: 'share', onPress: () => void onShare() },
        { text: 'Copy words', icon: 'copy', onPress: () => void onCopy() },
        { text: 'Report a mistake', icon: 'flag', onPress: onReport },
        { text: 'Cancel', style: 'cancel' },
      ],
    });
  }, [current, onShare, onCopy, onReport]);

  if (!current) {
    return (
      <View style={[styles.fill, { backgroundColor: colors.bg }]}>
        <AppBar
          flat
          title="Hymn not found"
          left={
            <IconButton name="arrow-left" accessibilityLabel="Back" onPress={() => router.back()} />
          }
        />
        <EmptyState
          icon="book"
          title="This hymn isn’t here"
          message="The link may be from an older version of the hymnal. You can find it again by number or title."
          action={{ label: 'Browse hymns', onPress: () => router.replace('/') }}
        />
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
      />

      {/*
        The non-gesture route between hymns is the Previous/Next pair in the
        reader bar below. Custom accessibility actions were tried here and
        removed: a screen reader cannot focus a container that has to stay
        non-accessible for the verses inside it to be readable, so the actions
        were never offered to anyone.
      */}
      <View style={styles.fill} onLayout={onContainerLayout}>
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
              insetLeft={insets.left}
              insetRight={insets.right}
            />
          )}
        />
        ) : null}
      </View>

      <ReaderBar
        index={index}
        total={songs.length}
        insets={insets}
        isFavourite={isFavourite}
        onPrev={() => goTo(index - 1)}
        onNext={() => goTo(index + 1)}
        onFavourite={onFavourite}
        onMore={onMore}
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
  insetLeft,
  insetRight,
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
  /** Landscape safe areas, so a notch never sits over the first letters of a line. */
  insetLeft: number;
  insetRight: number;
}) {
  const { fontScale } = useWindowDimensions();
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
          contentContainerStyle={[
            styles.page,
            {
              paddingLeft: space.xl + insetLeft,
              paddingRight: space.xl + insetRight,
            },
          ]}
          showsVerticalScrollIndicator={false}
          // Lets a horizontal swipe start even when the finger lands on text.
          directionalLockEnabled
          // Momentum that carries, rather than stopping dead under the finger.
          decelerationRate="normal"
          scrollEventThrottle={16}
        >
          {/*
            Caps the measure at about fifty characters, in ems, so it grows with
            the reading size and the phone's text setting rather than at a fixed
            width. On a phone this is a no-op, but in landscape or on a tablet an
            uncapped column runs to 100+ characters a line, which is genuinely
            hard to read. Centred, so the page stays balanced as it grows.
          */}
          <View style={[styles.measure, { maxWidth: readingMeasure(readingSize, fontScale) }]}>
            <Text style={styles.pageTitle} accessibilityRole="header">
              {song.title}
            </Text>
            <HymnText
              verses={song.verses}
              language={song.language}
              size={readingSize}
              showNumbers={showVerseNumbers}
            />
          </View>
        </ScrollView>
      ) : null}
    </View>
  );
}

// ------------------------------------------------------------------- bar ---

/**
 * Everything used during a service, along the bottom edge where the thumb
 * already is: back a hymn, keep it, the rest, forward a hymn. The paging pair
 * sits at the outer edges so it can be found without looking.
 */
function ReaderBar({
  index,
  total,
  insets,
  isFavourite,
  onPrev,
  onNext,
  onFavourite,
  onMore,
}: {
  index: number;
  total: number;
  insets: { bottom: number; left: number; right: number };
  isFavourite: boolean;
  onPrev: () => void;
  onNext: () => void;
  onFavourite: () => void;
  onMore: () => void;
}) {
  const { colors } = useTheme();
  const atStart = index === 0;
  const atEnd = index === total - 1;

  return (
    <View
      style={[
        styles.bar,
        {
          paddingBottom: insets.bottom,
          paddingLeft: space.sm + insets.left,
          paddingRight: space.sm + insets.right,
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
        <Icon name="chevron-left" size={20} color={atStart ? colors.inkFaint : colors.accent} />
        <Text tone={atStart ? 'faint' : 'accent'} font="title" maxFontSizeMultiplier={1.3}>
          Previous
        </Text>
      </Touchable>

      <View style={styles.barActions}>
        <IconButton
          name="heart"
          filled={isFavourite}
          color={isFavourite ? colors.accent : colors.inkMuted}
          accessibilityLabel={isFavourite ? 'Remove from favourites' : 'Add to favourites'}
          accessibilityState={{ selected: isFavourite }}
          onPress={onFavourite}
        />
        <IconButton
          name="more"
          color={colors.inkMuted}
          accessibilityLabel="More options"
          accessibilityHint="Share, copy, or report a mistake"
          onPress={onMore}
        />
      </View>

      <Touchable
        accessibilityLabel="Next hymn"
        accessibilityState={{ disabled: atEnd }}
        disabled={atEnd}
        onPress={onNext}
        style={[styles.navButton, styles.navButtonEnd, atEnd && styles.disabled]}
      >
        <Text tone={atEnd ? 'faint' : 'accent'} font="title" maxFontSizeMultiplier={1.3}>
          Next
        </Text>
        <Icon name="chevron-right" size={20} color={atEnd ? colors.inkFaint : colors.accent} />
      </Touchable>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  page: {
    paddingTop: space.md,
    // Room to breathe past the last verse, so the hymn does not end flush
    // against the reader bar.
    paddingBottom: space.xxxl,
  },
  measure: { width: '100%', alignSelf: 'center' },
  pageTitle: {
    fontFamily: fontFamily.title,
    fontSize: fontSize.headline,
    marginBottom: space.lg,
  },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: BOTTOM_BAR_HEIGHT,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  barActions: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  navButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    paddingLeft: space.xs,
    paddingRight: space.md,
    minWidth: 104,
  },
  navButtonEnd: { justifyContent: 'flex-end', paddingLeft: space.md, paddingRight: space.xs },
  disabled: { opacity: 0.4 },
});
