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
import { palettes, fontSize, MIN_TOUCH_TARGET, readingSizes } from '@/lib/theme/tokens';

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
    ['hymn number in a list row', p.accent, p.bg],
    ['header title on the tinted header', p.ink, p.accentSoft],
    ['header subtitle on the tinted header', p.inkMuted, p.accentSoft],
    ['header icon on the tinted header', p.ink, p.accentSoft],
    ['chip label on selected chip', p.onAccent, p.accent],
    ['settings hint on card', p.inkMuted, p.surface],
    ['search placeholder on field', p.inkFaint, p.surfaceAlt],
    ['destructive action on page', p.danger, p.bg],
    ['reader bar label on bar', p.accent, p.surface],
    ['dialog message on card', p.inkMuted, p.surface],
    ['dialog cancel button label', p.ink, p.surfaceAlt],
    ['dialog confirm button label', p.onAccent, p.accent],
    ['dialog destructive button label', p.onAccent, p.danger],
    ['dialog destructive icon on its disc', p.danger, p.dangerSoft],
    ['active tab icon on its indicator', p.accent, p.accentSoft],
    ['sheet action label', p.ink, p.surface],
    ['sheet destructive label', p.danger, p.surface],
    ['snackbar message', p.onInverse, p.inverseSurface],
    ['snackbar action', p.inverseAccent, p.inverseSurface],
    ['keyboard toggle on search field', p.accent, p.surface],
  ];

  it.each(pairs)('%s clears 4.5:1', (_label, fg, bg) => {
    expect(contrast(fg, bg)).toBeGreaterThanOrEqual(4.5);
  });
});

// -------------------------------------------------------------- typography --

describe('typography', () => {
  it('sets running text at 16pt or more', () => {
    expect(fontSize.body).toBeGreaterThanOrEqual(16);
    expect(fontSize.bodyLg).toBeGreaterThanOrEqual(16);
  });

  it('never offers a reading size below 16pt', () => {
    expect(Math.min(...Object.values(readingSizes))).toBeGreaterThanOrEqual(16);
  });

  /**
   * Regression guard. The reading-size chips were drawn at 80% of the size
   * they named, which put "Small" at 12.8pt — below the floor on the very
   * control people use when they find text too small.
   */
  it('does not shrink interface text below the scale', () => {
    expect(allSource).not.toMatch(/readingSizes\[[^\]]+\]\s*\*\s*0\./);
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

// -------------------------------------------------------------- thumb reach --

describe('thumb reach', () => {
  it('keeps the reader\'s favourite in the bottom bar, not the header', () => {
    const reader = read('app/song/[id].tsx');
    const header = reader.slice(reader.indexOf('<AppBar\n        flat\n        title={current.title}'));
    const bar = reader.slice(reader.indexOf('function ReaderBar'));
    expect(bar).toContain('name="heart"');
    expect(header.slice(0, header.indexOf('/>\n'))).not.toContain('name="heart"');
  });

  it('offers a numeric keypad for typing a hymn number', () => {
    expect(read('app/search.tsx')).toContain("keyboardType={numeric ? 'number-pad' : 'default'}");
  });
});

// ------------------------------------------------------------ colour alone --

describe('state is not shown by colour alone', () => {
  it('ticks the selected chip as well as filling it', () => {
    expect(read('app/(tabs)/settings.tsx')).toMatch(/selected \? 'check'/);
  });

  it('marks the active tab with an indicator shape', () => {
    expect(read('app/(tabs)/_layout.tsx')).toMatch(/focused && \{ backgroundColor: colors\.accentSoft \}/);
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

  it('lets the hymn text scale without the interface cap', () => {
    const hymn = read('src/components/HymnText.tsx');
    // The Text carrying the hymn must not cap the OS font scale; the small
    // verse-number spans inside it may.
    const body = hymn.slice(hymn.indexOf('selectable'), hymn.indexOf('styles.body,'));
    expect(body.length).toBeGreaterThan(0);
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
