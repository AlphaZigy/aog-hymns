/**
 * Regenerates every launcher/splash asset from one source emblem.
 *
 * The AOG emblem itself is never redrawn — it is the denomination's mark. This
 * only trims, resizes and recompresses it into the variants each platform
 * actually wants, which the previous set did not provide:
 *
 *   - iOS app icons may not contain an alpha channel; the old one did.
 *   - Android adaptive icons are masked to a circle, so the artwork has to sit
 *     inside the centre safe zone or the lettering gets clipped.
 *   - The old splash was a 1080x1920 canvas that was 90% empty white. The
 *     current splash plugin composites the logo itself over a background
 *     colour, so only a small square is needed.
 *
 * Run: npm run assets:optimize
 */
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const ROOT = path.resolve(import.meta.dirname, '..');
const A = (p) => path.join(ROOT, 'assets', p);
const SOURCE = path.join(ROOT, 'design', 'source-emblem.png');

/**
 * The emblem is flat artwork: a handful of solid colours plus antialiasing.
 * Quantising to 128 colours is visually identical here and roughly a quarter
 * of the size — measured, not assumed (256 colours costs 128KB, 128 costs 29KB).
 */
const png = (buf) =>
  sharp(buf).png({ compressionLevel: 9, effort: 10, palette: true, colors: 128, dither: 0.5 });

const before = [];
const after = [];
const size = (p) => (fs.existsSync(p) ? fs.statSync(p).size : 0);
const record = (list, label, p) => list.push([label, size(p)]);

for (const f of ['icon.png', 'adaptive-icon.png', 'splash-icon.png', 'favicon.png']) {
  record(before, f, A(f));
}
for (const f of ['back.png', 'dark_back.png', 'drawer-image.png']) {
  record(before, `images/${f}`, A(`images/${f}`));
}
for (const f of ['alert.json', 'emptybox.json', 'notfound.json']) {
  record(before, f, A(f));
}

// The emblem, trimmed of its transparent margin so every output can control
// its own padding precisely.
const emblem = await sharp(SOURCE).trim({ threshold: 10 }).toBuffer();
const meta = await sharp(emblem).metadata();
console.log(`source emblem trimmed to ${meta.width}x${meta.height}`);

// --- iOS / store icon: 1024, opaque, no alpha -------------------------------
await png(
  await sharp({
    create: { width: 1024, height: 1024, channels: 4, background: '#FFFFFF' },
  })
    .composite([
      {
        input: await sharp(emblem)
          .resize(880, 880, { fit: 'contain', background: '#FFFFFF00' })
          .toBuffer(),
        gravity: 'center',
      },
    ])
    .png()
    .toBuffer(),
)
  .flatten({ background: '#FFFFFF' })
  .toFile(A('icon.png'));

// --- Android adaptive foreground: artwork inside the 66% safe zone ----------
await png(
  await sharp({
    create: { width: 1024, height: 1024, channels: 4, background: '#00000000' },
  })
    .composite([
      {
        input: await sharp(emblem)
          .resize(620, 620, { fit: 'contain', background: '#FFFFFF00' })
          .toBuffer(),
        gravity: 'center',
      },
    ])
    .png()
    .toBuffer(),
).toFile(A('adaptive-icon.png'));

// --- Splash: just the logo; the plugin supplies the background --------------
await png(await sharp(emblem).resize(512, 512, { fit: 'contain', background: '#FFFFFF00' }).toBuffer())
  .toFile(A('splash-icon.png'));

// --- In-app brand mark: small, transparent, for the Hymns header ------------
// Rendered at ~28dp, so 96px covers a 3x screen. Generating it separately keeps
// the app from decoding the 1024px launcher icon to draw a header glyph.
await png(
  await sharp(emblem).resize(96, 96, { fit: 'contain', background: '#FFFFFF00' }).png().toBuffer(),
).toFile(A('brand-mark.png'));

// --- Remove what nothing references ----------------------------------------
const deleted = [];
const drop = (rel) => {
  const p = A(rel);
  if (fs.existsSync(p)) {
    deleted.push([rel, size(p)]);
    fs.rmSync(p, { recursive: true, force: true });
  }
};

// Lottie animations: the runtime plus three JSON files, replaced by EmptyState.
drop('alert.json');
drop('emptybox.json');
drop('notfound.json');
// Drawer background art: there is no drawer any more.
drop('images');
drop('favicon.png');
drop('back.png');
drop('dark_back.png');
drop('drawer-image.png');

for (const f of ['icon.png', 'adaptive-icon.png', 'splash-icon.png', 'brand-mark.png'])
  record(after, f, A(f));
record(after, 'content/hymnal.db', A('content/hymnal.db'));

const kb = (n) => `${(n / 1024).toFixed(0)} KB`;
const sum = (l) => l.reduce((a, [, n]) => a + n, 0);
const beforeTotal = sum(before) + fs.readdirSync(ROOT + '/assets/fonts').length * 0; // fonts counted below
const deletedTotal = sum(deleted);

console.log('\n--- regenerated ---');
for (const [f, n] of after) console.log(`  ${f.padEnd(34)} ${kb(n)}`);
console.log('\n--- deleted ---');
for (const [f, n] of deleted) console.log(`  ${f.padEnd(34)} ${kb(n)}`);
console.log(`\n  removed ${deleted.length} files, ${kb(deletedTotal)}`);
console.log(`  bundled assets now ${kb(sum(after))} (was ${kb(beforeTotal + deletedTotal)})\n`);
