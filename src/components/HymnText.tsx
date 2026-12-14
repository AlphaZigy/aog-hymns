import { Fragment, memo, useCallback, useMemo, useState } from 'react';
import { StyleSheet, Text, View, type TextLayoutEvent } from 'react-native';
import { useTheme, space, fontFamily, READING_LINE_HEIGHT } from '@/lib/theme';
import type { Verse } from '@/lib/db/repository';
import { chorusRules, composeHymn, type HymnLayout, type Rule } from '@/lib/reader/hymn-text';

type Props = {
  verses: readonly Verse[];
  /**
   * BCP-47 tag, so VoiceOver pronounces isiZulu and chiShona with the right
   * voice instead of English phonetics.
   *
   * Note: React Native only forwards `accessibilityLanguage` on iOS. TalkBack
   * has no equivalent RN prop today, so on Android this is stored and correct
   * in the data but not yet acted on — worth revisiting if RN exposes it.
   */
  language: string;
  size: number;
  showNumbers: boolean;
};

/**
 * The whole hymn, as one run of selectable text.
 *
 * Each verse used to be its own <Text>, and a selection cannot cross from one
 * text view into the next: a long-press picked out part of a single verse and
 * the handles stopped at its last word. With every verse a span of one Text, a
 * selection can be dragged the length of the hymn and "Select all" takes the
 * lot.
 *
 * Spans cannot carry margins or borders, so the verse spacing is written into
 * the string (see `composeHymn`), and each chorus's rule is drawn beside the
 * text from the lines it actually wrapped into.
 */
export const HymnText = memo(function HymnText({ verses, language, size, showNumbers }: Props) {
  const { colors } = useTheme();
  const layout = useMemo(() => composeHymn(verses, showNumbers), [verses, showNumbers]);

  /**
   * Tagged with the layout it was measured from. FlashList recycles pages, so
   * straight after a swipe this can still hold the previous hymn's rules; the
   * tag stops them being drawn beside the wrong text.
   */
  const [measured, setMeasured] = useState<{ layout: HymnLayout | null; rules: Rule[] }>({
    layout: null,
    rules: [],
  });

  const onTextLayout = useCallback(
    (e: TextLayoutEvent) => {
      setMeasured({ layout, rules: chorusRules(e.nativeEvent.lines, layout) });
    },
    [layout],
  );

  return (
    <View>
      {measured.layout === layout
        ? measured.rules.map((rule) => (
            <View
              key={rule.top}
              style={[
                styles.rule,
                { top: rule.top, height: rule.height, backgroundColor: colors.border },
              ]}
            />
          ))
        : null}

      <Text
        selectable
        selectionColor={colors.selection}
        accessibilityLanguage={language}
        onTextLayout={layout.choruses.length > 0 ? onTextLayout : undefined}
        // Hymn text deliberately allows the full OS font scale — this is the
        // text people came to read, and capping it would defeat the setting.
        style={[
          styles.body,
          { color: colors.ink, fontSize: size, lineHeight: Math.round(size * READING_LINE_HEIGHT) },
        ]}
      >
        {layout.pieces.map((piece, i) =>
          piece.kind === 'label' ? (
            <Text
              key={i}
              maxFontSizeMultiplier={1.6}
              style={[styles.label, { color: colors.accent, fontSize: Math.round(size * 0.72) }]}
            >
              {piece.text}
            </Text>
          ) : piece.chorus ? (
            <Text key={i} style={styles.chorus}>
              {piece.text}
            </Text>
          ) : (
            <Fragment key={i}>{piece.text}</Fragment>
          ),
        )}
      </Text>
    </View>
  );
});

const styles = StyleSheet.create({
  body: { fontFamily: fontFamily.body },
  label: {
    fontFamily: fontFamily.numeral,
    letterSpacing: 1,
    fontVariant: ['tabular-nums'],
  },
  chorus: { fontStyle: 'italic' },
  // Hangs in the page margin, since the chorus text itself cannot be indented.
  rule: { position: 'absolute', left: -space.md, width: 2, borderRadius: 1 },
});
