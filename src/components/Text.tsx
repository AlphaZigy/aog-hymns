import { Text as RNText, type TextProps as RNTextProps, StyleSheet } from 'react-native';
import { useTheme, fontFamily, fontSize } from '@/lib/theme';

/**
 * Caps how far the OS font scale can stretch text.
 *
 * React Native already multiplies fontSize by the OS scale; we never do that
 * ourselves. This ceiling stops a 300% system setting from making the interface
 * unusable, while still honouring the large sizes people actually set.
 * Verse bodies opt out of the cap — see `Verse.tsx`.
 */
export const MAX_FONT_SCALE = 1.6;

type Variant = 'caption' | 'small' | 'body' | 'bodyLg' | 'title' | 'headline' | 'display';
type Tone = 'default' | 'muted' | 'faint' | 'accent' | 'onAccent' | 'danger';
type Font = keyof typeof fontFamily;

export type TextProps = RNTextProps & {
  variant?: Variant;
  tone?: Tone;
  /**
   * Which face to use. Emphasis is a family, not a weight — see tokens.ts for
   * why nothing here sets `fontWeight`.
   */
  font?: Font;
  center?: boolean;
};

export function Text({
  variant = 'body',
  tone = 'default',
  font = 'body',
  center,
  style,
  maxFontSizeMultiplier = MAX_FONT_SCALE,
  ...rest
}: TextProps) {
  const { colors } = useTheme();

  const color =
    tone === 'muted'
      ? colors.inkMuted
      : tone === 'faint'
        ? colors.inkFaint
        : tone === 'accent'
          ? colors.accent
          : tone === 'onAccent'
            ? colors.onAccent
            : tone === 'danger'
              ? colors.danger
              : colors.ink;

  return (
    <RNText
      maxFontSizeMultiplier={maxFontSizeMultiplier}
      style={[
        { fontFamily: fontFamily[font], fontSize: fontSize[variant], color },
        font === 'numeral' && styles.numeral,
        font === 'title' && styles.title,
        center && styles.center,
        style,
      ]}
      {...rest}
    />
  );
}

const styles = StyleSheet.create({
  // Oswald is condensed; a little tracking stops numerals from crowding.
  numeral: { letterSpacing: 0.3, fontVariant: ['tabular-nums'] },
  title: { letterSpacing: 0.1 },
  center: { textAlign: 'center' },
});
