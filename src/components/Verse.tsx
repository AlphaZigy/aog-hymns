import { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme, space, fontFamily, READING_LINE_HEIGHT } from '@/lib/theme';
import type { Verse as VerseModel } from '@/lib/db/repository';

type Props = {
  verse: VerseModel;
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
  showNumber: boolean;
};

/**
 * One verse or chorus.
 *
 * Each verse is its own selection scope. That is what makes copy produce clean
 * text: the verse number is rendered typography rather than a character inside
 * the string, and the tabs the old format used for indentation are gone, so
 * pasting into a message gives the words and nothing else.
 */
export const Verse = memo(function Verse({ verse, language, size, showNumber }: Props) {
  const { colors } = useTheme();
  const isChorus = verse.kind === 'chorus';

  return (
    <View
      style={[styles.block, isChorus && styles.chorus, isChorus && { borderLeftColor: colors.border }]}
      accessible
      accessibilityLanguage={language}
      accessibilityLabel={`${isChorus ? 'Chorus' : `Verse ${verse.label ?? ''}`}. ${verse.body}`}
    >
      {showNumber && verse.label ? (
        <Text
          style={[styles.label, { color: colors.accent, fontSize: Math.round(size * 0.72) }]}
          maxFontSizeMultiplier={1.6}
        >
          {isChorus ? verse.label.toUpperCase() : verse.label}
        </Text>
      ) : null}

      <Text
        selectable
        selectionColor={colors.selection}
        // Verse bodies deliberately allow the full OS font scale — this is the
        // text people came to read, and capping it would defeat the setting.
        style={[
          styles.body,
          isChorus && styles.chorusBody,
          {
            color: colors.ink,
            fontSize: size,
            lineHeight: Math.round(size * READING_LINE_HEIGHT),
          },
        ]}
      >
        {verse.body}
      </Text>
    </View>
  );
});

const styles = StyleSheet.create({
  block: { marginBottom: space.xl, gap: space.xs },
  chorus: { borderLeftWidth: 2, paddingLeft: space.md, marginLeft: space.xs },
  label: {
    fontFamily: fontFamily.numeral,
    letterSpacing: 1,
    fontVariant: ['tabular-nums'],
  },
  body: { fontFamily: fontFamily.body },
  chorusBody: { fontStyle: 'italic' },
});
