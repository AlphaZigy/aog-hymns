import { palettes, type Palette } from '@/lib/theme/tokens';

/** WCAG 2.1 relative luminance and contrast ratio. */
function luminance(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  const channels = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  }) as [number, number, number];
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

/**
 * These are the assertions that stop a well-meaning colour tweak from quietly
 * making the app unreadable — the previous version shipped a drawer header at
 * roughly 2:1, which is under half the minimum.
 */
describe.each(Object.entries(palettes))('%s palette', (_name, p: Palette) => {
  const bodyText: [string, string][] = [
    ['ink on bg', p.ink],
    ['ink on surface', p.ink],
  ];

  it('body text clears 4.5:1 on every ground', () => {
    expect(contrast(p.ink, p.bg)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(p.ink, p.surface)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(p.ink, p.surfaceAlt)).toBeGreaterThanOrEqual(4.5);
    expect(bodyText).toHaveLength(2);
  });

  it('secondary text clears 4.5:1', () => {
    expect(contrast(p.inkMuted, p.bg)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(p.inkMuted, p.surface)).toBeGreaterThanOrEqual(4.5);
  });

  // inkFaint is used for captions and counts, which are still body-size text.
  it('faint text clears 4.5:1 on the base ground', () => {
    expect(contrast(p.inkFaint, p.bg)).toBeGreaterThanOrEqual(4.5);
  });

  it('the accent is legible as text on both grounds', () => {
    expect(contrast(p.accent, p.bg)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(p.accent, p.surface)).toBeGreaterThanOrEqual(4.5);
  });

  it('text on an accent fill is legible', () => {
    expect(contrast(p.onAccent, p.accent)).toBeGreaterThanOrEqual(4.5);
  });

  it('the danger colour is legible', () => {
    expect(contrast(p.danger, p.bg)).toBeGreaterThanOrEqual(4.5);
  });

  it('text on a danger fill is legible', () => {
    expect(contrast(p.onAccent, p.danger)).toBeGreaterThanOrEqual(4.5);
  });

  it('the danger colour still reads against its own soft fill', () => {
    expect(contrast(p.danger, p.dangerSoft)).toBeGreaterThanOrEqual(4.5);
  });

  it('the accent still reads against its own soft fill', () => {
    expect(contrast(p.accent, p.accentSoft)).toBeGreaterThanOrEqual(4.5);
  });

  it('snackbar text and its action are legible on the snackbar', () => {
    expect(contrast(p.onInverse, p.inverseSurface)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(p.inverseAccent, p.inverseSurface)).toBeGreaterThanOrEqual(4.5);
  });

  it('defines every colour role as a concrete value', () => {
    const empty = Object.entries(p)
      .filter(([, value]) => typeof value !== 'string' || value === '')
      .map(([role]) => role);
    expect(empty).toEqual([]);
  });
});

it('light and dark define exactly the same roles', () => {
  expect(Object.keys(palettes.light).sort()).toEqual(Object.keys(palettes.dark).sort());
});
