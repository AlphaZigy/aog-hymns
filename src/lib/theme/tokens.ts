/**
 * The single source of colour, spacing and type in the app.
 *
 * Every screen reads from here through `useTheme()`. Nothing else defines a
 * colour — that rule is what stops the three-parallel-palette drift the
 * previous version had. Contrast ratios are asserted in __tests__/theme.test.ts
 * so a well-meaning tweak can't quietly break legibility.
 */

/**
 * Oxblood: the colour of a hymnal binding, and the app's identity.
 * The same hue carries through both themes — light mode uses the deep end,
 * dark mode the lifted end — so the app doesn't change character at night.
 */
export const brand = {
  10: '#2B0C02',
  20: '#451304',
  30: '#5E1A05',
  40: '#762006',
  50: '#8E3316',
  60: '#A8492A',
  70: '#C47054',
  80: '#DB9A83',
  90: '#EFC7B8',
  95: '#F8E4DB',
} as const;

/**
 * The colour roles every surface in the app draws from.
 * Declared as an explicit type so both palettes are checked against the same
 * contract — `as const` here would pin each role to its light-mode literal.
 */
export type Palette = {
  bg: string;
  surface: string;
  surfaceAlt: string;
  ink: string;
  inkMuted: string;
  inkFaint: string;
  border: string;
  accent: string;
  accentSoft: string;
  onAccent: string;
  selection: string;
  danger: string;
  /** The tinted disc behind a destructive dialog's icon. */
  dangerSoft: string;
  /** Dims the app behind a dialog. Translucent, so not a contrast pair. */
  scrim: string;
  /** Dialog shadow. Translucent, so not a contrast pair. */
  shadow: string;
  /** The Android press ripple. Translucent, so it tints whatever it lands on. */
  ripple: string;
  /**
   * The snackbar's ground: the opposite end of the palette from the page, so a
   * confirmation stands out from every screen without needing a border.
   */
  inverseSurface: string;
  /** Text on `inverseSurface`. */
  onInverse: string;
  /** The snackbar's action ("Undo"), legible on `inverseSurface`. */
  inverseAccent: string;
};

/** Neutrals carry a slight warm bias toward the brand rather than being pure grey. */
const lightPalette: Palette = {
  bg: '#FAF8F7',
  surface: '#FFFFFF',
  surfaceAlt: '#F2EEEC',
  ink: '#1C1917',
  inkMuted: '#57504C',
  inkFaint: '#746B66',
  border: '#E5DEDB',
  accent: brand[40],
  accentSoft: brand[95],
  onAccent: '#FFFFFF',
  selection: brand[90],
  danger: '#A81F16',
  dangerSoft: '#FBE6E4',
  scrim: 'rgba(28, 25, 23, 0.5)',
  shadow: 'rgba(28, 25, 23, 0.22)',
  ripple: 'rgba(118, 32, 6, 0.12)',
  inverseSurface: '#2A2422',
  onInverse: '#F0EBE9',
  inverseAccent: brand[80],
};

const darkPalette: Palette = {
  bg: '#14100F',
  surface: '#1F1A18',
  surfaceAlt: '#2A2422',
  ink: '#F0EBE9',
  inkMuted: '#B3A9A4',
  // Lifted from #948880, which cleared 4.5:1 on bg and surface but only
  // reached 4.43 on surfaceAlt — the search field's placeholder.
  inkFaint: '#9E938C',
  border: '#322B29',
  accent: brand[70],
  accentSoft: '#2E1A13',
  onAccent: '#1C1917',
  selection: brand[30],
  danger: '#FF8279',
  dangerSoft: '#3B1C19',
  scrim: 'rgba(0, 0, 0, 0.66)',
  shadow: 'rgba(0, 0, 0, 0.5)',
  ripple: 'rgba(219, 154, 131, 0.16)',
  inverseSurface: '#F0EBE9',
  onInverse: '#1C1917',
  inverseAccent: brand[40],
};

export const palettes = { light: lightPalette, dark: darkPalette };
export type ColorSchemeName = keyof typeof palettes;

/** 4px base. Using a scale rather than ad-hoc numbers keeps rhythm consistent. */
export const space = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
} as const;

export const radius = { sm: 6, md: 10, lg: 16, xl: 28, pill: 999 } as const;

/**
 * Running text uses the platform font; only the display faces are shipped.
 *
 * Verse text was set in Outfit and was reported as hard to read on a light
 * background. The cause is the file, not the size or the colour: Outfit and
 * Oswald are *variable* TTFs, and Android does not reliably resolve their
 * weight axis — text frequently renders at the thin end of the range, which is
 * exactly what "hard to read" looks like. The same hazard is why nothing here
 * asks a font for a `fontWeight` it may not have.
 *
 * The system face is the right tool for sustained reading: it is hinted and
 * tuned by the platform for body text at small sizes, covers the isiZulu and
 * chiShona diacritics completely, and costs nothing to ship. Poppins Bold and
 * Black are *static* files, so they render at a guaranteed weight and carry the
 * titles and numerals where the app wants character.
 */
export const fontFamily = {
  /** Verse text, list rows, running copy. `undefined` resolves to the system face. */
  body: undefined as string | undefined,
  /** Screen and hymn titles, section headers, buttons. */
  title: 'Poppins-Bold',
  /** Reserved for the few large display moments. */
  heavy: 'Poppins-Black',
  /** Hymn numbers. Tabular figures come from `fontVariant`, not the family. */
  numeral: 'Poppins-Bold',
} as const;

/**
 * Type scale in points. React Native applies the OS font scale on top of these
 * at render time, so nothing here should be pre-multiplied — and nothing outside
 * this file should hardcode a size.
 */
export const fontSize = {
  /** Metadata only — counts, section labels, tab labels. Never running text. */
  caption: 13,
  /** Secondary lines under a primary one: row previews, setting hints. */
  small: 14,
  /**
   * The floor for anything read as a sentence. 16 is the size below which
   * reading strains and iOS zooms into a focused field.
   */
  body: 16,
  bodyLg: 18,
  title: 20,
  headline: 24,
} as const;

/**
 * Minimum interactive dimension, enforced by the shared Touchable primitive.
 *
 * 48, not 44. Material and Google's Accessibility Scanner — which is what the
 * Play Console pre-launch report runs — both want 48dp; iOS asks for 44pt, so
 * the larger figure satisfies each.
 */
export const MIN_TOUCH_TARGET = 48;

/**
 * Height of the bars along the bottom edge — the tab bar and the reader's bar —
 * before the system inset is added. Shared so that anything floating above
 * them (the snackbar, the search bar) clears both without measuring.
 */
export const BOTTOM_BAR_HEIGHT = 64;

/** The widest a list or form column grows on a tablet or in landscape. */
export const CONTENT_MAX_WIDTH = 720;

/**
 * Reading sizes for verse text, in points. The user picks one; the OS font
 * scale multiplies it. Deliberately generous at the top end — this app is read
 * in dim light by people who have already turned their system text up.
 */
export const readingSizes = {
  small: 16,
  medium: 19,
  large: 23,
  xlarge: 28,
} as const;

export type ReadingSize = keyof typeof readingSizes;

/**
 * Verse text wants looser leading than UI text; this is the multiplier.
 * Raised from 1.55: hymn lines are short and stacked, and the extra air makes
 * it much easier to keep your place while singing.
 */
export const READING_LINE_HEIGHT = 1.62;

/**
 * The longest a line of hymn text may run, in ems.
 *
 * Comfortable reading is 35–50 characters a line; at an average glyph width
 * of about half an em, 26em lands near 50. On a phone the screen is narrower
 * than this, so it only takes effect in landscape and on tablets.
 */
const READING_MEASURE_EM = 26;

/**
 * The column width for hymn text, in layout points.
 *
 * This is a *width*, so unlike a font size React Native does not scale it for
 * us: the OS text-size multiplier has to be applied here for the column to
 * keep the same number of characters per line as the text grows.
 */
export function readingMeasure(size: number, osTextScale: number): number {
  return Math.round(size * osTextScale * READING_MEASURE_EM);
}
