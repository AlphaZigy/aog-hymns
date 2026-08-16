/**
 * @jest-environment node
 *
 * Accessibility contracts that can be checked without a device.
 *
 * These exist because the Play Console pre-launch report runs Google's
 * Accessibility Scanner over the app, and its two most common findings —
 * touch targets under 48dp and low-contrast text — are both decidable from
 * source. Catching them here is cheaper than catching them in review.
 */
import fs from 'node:fs';
import path from 'node:path';
import { palettes, MIN_TOUCH_TARGET } from '@/lib/theme/tokens';

const ROOT = path.join(__dirname, '..');

function read(rel: string): string {
  return fs.readFileSync(path.join(ROOT, rel), 'utf8');
}

function walk(dir: string, out: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (['node_modules', '.git', '.expo', 'dist'].includes(entry.name)) continue;
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(p, out);
    else if (/\.tsx?$/.test(entry.name)) out.push(p);
  }
  return out;
}

const sourceFiles = [...walk(path.join(ROOT, 'src')), ...walk(path.join(ROOT, 'app'))];
const allSource = sourceFiles.map((f) => fs.readFileSync(f, 'utf8')).join('\n');

// ---------------------------------------------------------------- contrast --

const luminance = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
};

describe.each(Object.entries(palettes))('%s palette, as actually combined', (_name, p) => {
  /** Every foreground/background pair the UI really renders. */
  const pairs: [string, string, string][] = [
    ['hymn text on page', p.ink, p.bg],
    ['list row title on card', p.ink, p.surface],
    ['row preview on card', p.inkFaint, p.surface],
    ['count bar on page', p.inkFaint, p.bg],
    ['inactive tab label on tab bar', p.inkFaint, p.surface],
    ['active tab label on tab bar', p.accent, p.surface],
    ['hymn number on its badge', p.accent, p.accentSoft],
    ['chip label on selected chip', p.onAccent, p.accent],
    ['settings hint on card', p.inkMuted, p.surface],
    ['search placeholder on field', p.inkFaint, p.surfaceAlt],
    ['destructive action on page', p.danger, p.bg],
    ['reader bar label on bar', p.accent, p.surface],
  ];

  it.each(pairs)('%s clears 4.5:1', (_label, fg, bg) => {
    expect(contrast(fg, bg)).toBeGreaterThanOrEqual(4.5);
  });
});

// ------------------------------------------------------------ touch targets --

describe('touch targets', () => {
  it('meets the 48dp Material minimum, which the Play Console scanner enforces', () => {
    expect(MIN_TOUCH_TARGET).toBeGreaterThanOrEqual(48);
  });

  it('is applied by the shared Touchable rather than left to each caller', () => {
    const touchable = read('src/components/Touchable.tsx');
    expect(touchable).toContain('minWidth: MIN_TOUCH_TARGET');
    expect(touchable).toContain('minHeight: MIN_TOUCH_TARGET');
  });

  /**
   * Regression guard. The tab bar had a fixed height and the app draws edge to
   * edge, so on Android the system navigation bar covered its lower half and
   * the tabs could not be pressed at all. The height must include the bottom
   * safe-area inset, and the inset must be padded out so the pressable area
   * stays above the system buttons.
   */
  it('keeps the tab bar clear of the system navigation bar', () => {
    const layout = read('app/(tabs)/_layout.tsx');
    expect(layout).toContain('useSafeAreaInsets');
    expect(layout).toMatch(/height:\s*BAR_HEIGHT \+ insets\.bottom/);
    expect(layout).toMatch(/paddingBottom:\s*insets\.bottom/);
  });
});

// ------------------------------------------------------------------ labels --

describe('labels', () => {
  it('makes accessibilityLabel a required prop on the shared Touchable', () => {
    // The type, not a convention, is what stops an unlabelled control shipping.
    expect(read('src/components/Touchable.tsx')).toMatch(/accessibilityLabel:\s*string;/);
  });

  it('marks icons as decorative so they are not announced twice', () => {
    const icon = read('src/components/Icon.tsx');
    expect(icon).toContain('accessibilityElementsHidden');
    expect(icon).toContain('importantForAccessibility="no"');
  });

  it('offers a non-gesture way to move between hymns', () => {
    const reader = read('app/song/[id].tsx');
    expect(reader).toContain("accessibilityLabel=\"Previous hymn\"");
    expect(reader).toContain("accessibilityLabel=\"Next hymn\"");
  });

  it('announces the hymn when the page changes', () => {
    expect(read('app/song/[id].tsx')).toContain('announce(');
  });
});

// ------------------------------------------------------------ font scaling --

describe('font scaling', () => {
  it('never multiplies by fontScale by hand, which would double-apply it', () => {
    // React Native already scales fontSize; doing it again is the classic bug.
    expect(allSource).not.toMatch(/fontScale\s*\*/);
    expect(allSource).not.toMatch(/\*\s*fontScale/);
  });

  /**
   * Regression guard. Verse text was set in Outfit, a variable TTF, and was
   * reported as hard to read: Android does not reliably resolve the weight axis
   * and renders towards the thin end. Running text now uses the system face,
   * and only static faces are loaded.
   */
  it('loads no variable font, whose weight Android resolves unreliably', () => {
    const layout = read('app/_layout.tsx');
    const loaded = [...layout.matchAll(/assets\/fonts\/([\w.-]+)/g)].map((m) => m[1]!);
    expect(loaded.length).toBeGreaterThan(0);
    expect(loaded.filter((f) => /variablefont/i.test(f))).toEqual([]);
  });

  it('sets running text in the system face rather than a shipped one', () => {
    const tokens = read('src/lib/theme/tokens.ts');
    expect(tokens).toMatch(/body:\s*undefined as string \| undefined/);
  });

  it('lets the verse body scale without the interface cap', () => {
    const verse = read('src/components/Verse.tsx');
    // The element carrying the hymn text must not cap the OS font scale; the
    // small verse-number label above it may.
    const body = verse.slice(verse.indexOf('selectable'), verse.indexOf('{verse.body}'));
    expect(body).not.toContain('maxFontSizeMultiplier');
  });
});

// -------------------------------------------------------------- dead icons --

describe('icon set', () => {
  it('declares no icon that no screen uses', () => {
    const iconSource = read('src/components/Icon.tsx');
    const declared = [...iconSource.matchAll(/name === '([a-z-]+)'/g)].map((m) => m[1]!);
    const elsewhere = sourceFiles
      .filter((f) => !f.endsWith('Icon.tsx'))
      .map((f) => fs.readFileSync(f, 'utf8'))
      .join('\n');

    // Icons are referenced from JSX as name="heart" and from data as 'heart'.
    const unused = [...new Set(declared)].filter(
      (n) => !elsewhere.includes(`'${n}'`) && !elsewhere.includes(`"${n}"`),
    );
    expect(unused).toEqual([]);
  });
});
