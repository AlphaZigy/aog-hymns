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

export const radius = { sm: 6, md: 10, pill: 999 } as const;

/**
 * Four faces, each mapped to a job, and each a real file rather than a weight
 * asked of a font that may not have it.
 *
 * This matters on Android: a variable TTF does not reliably respond to
 * `fontWeight`, so asking Outfit for 700 can yield either regular or a
 * synthesised smear. Poppins Bold and Black are separate static files, so
 * emphasis is selected by *family*, never by weight. Nothing in the app sets
 * `fontWeight` on top of these.
 */
export const fontFamily = {
  /** Verse text, list rows, running copy. */
  body: 'Outfit',
  /** Screen and hymn titles, section headers, buttons. */
  title: 'Poppins-Bold',
  /** Reserved for the few large display moments. */
  heavy: 'Poppins-Black',
  /** Hymn numbers: condensed and tabular, so columns of digits line up. */
  numeral: 'Oswald',
} as const;

/**
 * Type scale in points. React Native applies the OS font scale on top of these
 * at render time, so nothing here should be pre-multiplied — and nothing outside
 * this file should hardcode a size.
 */
export const fontSize = {
  caption: 12,
  small: 13,
  body: 15,
  bodyLg: 17,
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

/** Verse text wants looser leading than UI text; this is the multiplier. */
export const READING_LINE_HEIGHT = 1.55;
