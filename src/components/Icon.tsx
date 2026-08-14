import Svg, { Circle, Line, Path, Polyline } from 'react-native-svg';
import { useTheme } from '@/lib/theme';

/**
 * A hand-picked icon set drawn as SVG geometry rather than an icon font.
 *
 * An icon font ships every glyph in the family — around 130KB for a set where
 * this app uses sixteen. These are a few hundred bytes total and scale cleanly
 * at any size. All are on a 24×24 grid with a 2px stroke so they sit together.
 */
export type IconName =
  | 'menu'
  | 'search'
  | 'close'
  | 'heart'
  | 'chevron-right'
  | 'chevron-left'
  | 'arrow-left'
  | 'check'
  | 'trash'
  | 'share'
  | 'info'
  | 'sliders'
  | 'type'
  | 'book'
  | 'music'
  | 'sun'
  | 'moon'
  | 'copy'
  | 'clock';

type Props = {
  name: IconName;
  size?: number;
  color?: string;
  /** Filled variants read as "on" — used for the favourite heart. */
  filled?: boolean;
};

export function Icon({ name, size = 24, color, filled = false }: Props) {
  const { colors } = useTheme();
  const stroke = color ?? colors.ink;
  const fill = filled ? stroke : 'none';

  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={stroke}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      // Decorative by default: the interactive parent carries the label.
      accessibilityElementsHidden
      importantForAccessibility="no"
    >
      {name === 'menu' && (
        <>
          <Line x1={3} y1={6} x2={21} y2={6} />
          <Line x1={3} y1={12} x2={21} y2={12} />
          <Line x1={3} y1={18} x2={21} y2={18} />
        </>
      )}
      {name === 'search' && (
        <>
          <Circle cx={11} cy={11} r={8} />
          <Line x1={21} y1={21} x2={16.65} y2={16.65} />
        </>
      )}
      {name === 'close' && (
        <>
          <Line x1={18} y1={6} x2={6} y2={18} />
          <Line x1={6} y1={6} x2={18} y2={18} />
        </>
      )}
      {name === 'heart' && (
        <Path
          d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"
          fill={fill}
        />
      )}
      {name === 'chevron-right' && <Polyline points="9 18 15 12 9 6" />}
      {name === 'chevron-left' && <Polyline points="15 18 9 12 15 6" />}
      {name === 'arrow-left' && (
        <>
          <Line x1={19} y1={12} x2={5} y2={12} />
          <Polyline points="12 19 5 12 12 5" />
        </>
      )}
      {name === 'check' && <Polyline points="20 6 9 17 4 12" />}
      {name === 'trash' && (
        <>
          <Polyline points="3 6 5 6 21 6" />
          <Path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
        </>
      )}
      {name === 'share' && (
        <>
          <Circle cx={18} cy={5} r={3} />
          <Circle cx={6} cy={12} r={3} />
          <Circle cx={18} cy={19} r={3} />
          <Line x1={8.59} y1={13.51} x2={15.42} y2={17.49} />
          <Line x1={15.41} y1={6.51} x2={8.59} y2={10.49} />
        </>
      )}
      {name === 'info' && (
        <>
          <Circle cx={12} cy={12} r={10} />
          <Line x1={12} y1={16} x2={12} y2={12} />
          <Line x1={12} y1={8} x2={12.01} y2={8} />
        </>
      )}
      {name === 'sliders' && (
        <>
          <Line x1={4} y1={21} x2={4} y2={14} />
          <Line x1={4} y1={10} x2={4} y2={3} />
          <Line x1={12} y1={21} x2={12} y2={12} />
          <Line x1={12} y1={8} x2={12} y2={3} />
          <Line x1={20} y1={21} x2={20} y2={16} />
          <Line x1={20} y1={12} x2={20} y2={3} />
          <Line x1={1} y1={14} x2={7} y2={14} />
          <Line x1={9} y1={8} x2={15} y2={8} />
          <Line x1={17} y1={16} x2={23} y2={16} />
        </>
      )}
      {name === 'type' && (
        <>
          <Polyline points="4 7 4 4 20 4 20 7" />
          <Line x1={9} y1={20} x2={15} y2={20} />
          <Line x1={12} y1={4} x2={12} y2={20} />
        </>
      )}
      {name === 'book' && (
        <>
          <Path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
          <Path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
        </>
      )}
      {name === 'music' && (
        <>
          <Path d="M9 18V5l12-2v13" />
          <Circle cx={6} cy={18} r={3} />
          <Circle cx={18} cy={16} r={3} />
        </>
      )}
      {name === 'sun' && (
        <>
          <Circle cx={12} cy={12} r={5} />
          <Line x1={12} y1={1} x2={12} y2={3} />
          <Line x1={12} y1={21} x2={12} y2={23} />
          <Line x1={4.22} y1={4.22} x2={5.64} y2={5.64} />
          <Line x1={18.36} y1={18.36} x2={19.78} y2={19.78} />
          <Line x1={1} y1={12} x2={3} y2={12} />
          <Line x1={21} y1={12} x2={23} y2={12} />
          <Line x1={4.22} y1={19.78} x2={5.64} y2={18.36} />
          <Line x1={18.36} y1={5.64} x2={19.78} y2={4.22} />
        </>
      )}
      {name === 'moon' && <Path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />}
      {name === 'copy' && (
        <>
          <Path d="M20 9h-9a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2v-9a2 2 0 0 0-2-2z" />
          <Path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
        </>
      )}
      {name === 'clock' && (
        <>
          <Circle cx={12} cy={12} r={10} />
          <Polyline points="12 6 12 12 16 14" />
        </>
      )}
    </Svg>
  );
}
