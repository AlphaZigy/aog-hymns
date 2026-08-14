import { useColorScheme } from 'react-native';
import { useSettings } from '../store/settings';
import { palettes, readingSizes, type Palette, type ColorSchemeName } from './tokens';

export * from './tokens';

export type Theme = {
  colors: Palette;
  scheme: ColorSchemeName;
  isDark: boolean;
  /** Verse text size in points, before the OS font scale is applied by RN. */
  readingSize: number;
};

/**
 * Resolves the palette from the user's preference and the OS setting.
 *
 * Note on font scaling: React Native already multiplies `fontSize` by the OS
 * font scale for any <Text allowFontScaling>. We therefore never multiply by
 * `fontScale` ourselves — doing so would apply it twice. Instead the shared
 * Text primitive caps it with `maxFontSizeMultiplier`, which is the supported
 * way to keep very large system settings from destroying the layout.
 */
export function useTheme(): Theme {
  const preference = useSettings((s) => s.theme);
  const readingSizeKey = useSettings((s) => s.readingSize);
  const system = useColorScheme();

  const scheme: ColorSchemeName =
    preference === 'system' ? (system === 'dark' ? 'dark' : 'light') : preference;

  return {
    colors: palettes[scheme],
    scheme,
    isDark: scheme === 'dark',
    readingSize: readingSizes[readingSizeKey],
  };
}
