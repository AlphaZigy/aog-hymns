# AOG Hymnal

The Assemblies of God Zimbabwe hymnal — 168 hymns and 2 mission songs in isiZulu,
chiShona and English, built to be read in a pew in poor light.

## Quick start

```bash
npm install
npm start
```

The hymnal database is committed, so a fresh clone runs without a generation
step. Building it requires FTS5 in Node's built-in SQLite, which arrived in
**Node 24** — checking the artifact in keeps that requirement on one developer
machine instead of putting it inside the release build, where an EAS builder
pinned to Node 22 failed on `no such module: fts5`.

## Scripts

| Command                   | What it does                                                     |
| ------------------------- | ---------------------------------------------------------------- |
| `npm start`               | Expo dev server                                                   |
| `npm run content:build`   | Parses `content/source/*` into a validated SQLite + FTS5 database |
| `npm run content:check`   | Fails if the committed database no longer matches the source      |
| `npm run assets:optimize` | Regenerates icons and splash from `design/source-emblem.png`      |
| `npm run verify`          | Typecheck, lint and test — what CI runs                           |

### Versions

`expo.version` in app.json is the one number to look at. Settings → About
shows it, and it moves on its own:

```bash
eas build --platform android --profile production       # Play Store AAB
eas build --platform android --profile production-apk   # APK
```

Both profiles have `autoIncrement: "version"` with `appVersionSource: local`,
so each run bumps the patch in app.json (1.0.4 → 1.0.5) before uploading.
Commit app.json afterwards. For a minor or major release, edit the number by
hand; the next build carries on from there. `development` and `preview` builds
leave it alone.

The store build number (`android.versionCode`, `ios.buildNumber`) is not kept
anywhere. `app.config.js` computes it from the version, carrying on from
versionCode 10 where EAS's own counter stopped — 1.0.1 → 11, 1.2.0 → 2010,
2.0.0 → 1000010 — so it rises with every build and cannot drift out of step.

## Architecture

```
app/                  routes only (expo-router); no business logic
  (tabs)/             Hymns · Mission Songs · Favourites · Settings
  song/[id].tsx       the reader
  search.tsx          full-screen search
src/
  components/         presentational primitives, no data access
  features/           screen logic shared between routes
  lib/
    db/               content database, repository, FTS query building
    store/            zustand slices, persisted synchronously
    theme/            the single source of colour, spacing and type
    a11y/             reduce-motion, screen-reader, announcements
scripts/              build-time tooling (plain Node, no transpile step)
content/source/       the original hymn text — the input to content:build
```

### Content is data, not code

Hymns live in a SQLite database built from `content/source/`. The build script
splits each hymn into structured verses, and **fails the build** if it cannot
classify a line or if a single character of hymn text would be lost. That check
runs in CI.

Structured verses are what make the rest work: verse-level selection and copy,
distinct chorus styling, per-hymn language tags, and FTS5 search that folds
diacritics — so a query typed on a plain keyboard finds accented text.

### Adding or correcting a hymn

1. Edit `content/source/HymnsData.ts` or `content/source/MissionSongsData.ts`.
   Verse numbers may be written `1.` or `1<tab>`; both are understood.
2. `npm run content:build` — it will refuse anything it cannot parse cleanly.
3. Commit `assets/content/hymnal.db` and `src/lib/db/content-version.ts`
   alongside the source change.

That is the whole procedure. The build writes a hash of the parsed content into
`content-version.ts`, and the app re-copies the bundled hymnal whenever that
value differs from the one on the device — so there is no version constant to
remember to bump. `content:check` fails the build if the committed database and
the source have drifted apart, which is what stops a forgotten step in 2 from
shipping the old text silently.

The build is idempotent: if the content hash is unchanged it leaves the database
alone rather than rewriting 400 KB with a new build date. `--force` overrides.

User data lives in a separate database (`user.db`), so replacing the hymnal
never touches anyone's favourites.

### Where corrections come from

Readers report mistakes from inside the app: **More → Report a mistake** in the
reader, or Settings → About. Both open the correction form from aogzim.org.zw
on the app's own *Report a mistake* screen (`app/report.tsx`) — a WebView under
the app's header, deep-linked to the hymn being read
(`/hymnal/corrections/<collection>/<number>`).

**The hymnal itself stays offline.** That screen is the only thing in the app
that uses the network; without a signal it says so in plain words and offers
*Try again*. Only https pages on aogzim.org.zw load inside it — any other link
the form contains opens in the phone's browser. `__tests__/corrections.test.ts`
pins both the URL shape and that rule.

Corrections arrive in the site's Django admin, where they are reviewed against
the current wording and approved. `python manage.py export_corrections` in
`aogzim_backend` then prints the corrected verses ready to paste into
`content/source/HymnsData.ts` — from there it is the procedure above. Nothing
rewrites the source automatically.

## Typography

Running text — verses, list rows, body copy — uses the **platform font**.
Titles, buttons and hymn numbers use **Poppins Bold**, and the few display
moments use **Poppins Black**.

Both shipped faces are *static*. Variable TTFs (an earlier version used Outfit
and Oswald) are deliberately avoided: Android does not reliably resolve their
weight axis and renders towards the thin end, which is what made verse text hard
to read on a light background. For the same reason nothing in the app sets
`fontWeight` — emphasis is chosen by family. `__tests__/a11y.test.ts` fails if a
variable font is loaded again.

## Accessibility

These are contracts, not aspirations — the contrast ones are asserted in
`__tests__/theme.test.ts` and run on every pull request.

- Body text meets 4.5:1 in both themes; the accent is legible as text on every
  ground it is used on.
- Verse text follows the OS font size with no cap. Interface text is capped at
  1.6× so a very large system setting cannot destroy the layout.
- Moving between hymns works by swipe and by **Previous/Next** buttons, so it
  never depends on a gesture. (Custom screen-reader increment/decrement actions
  were tried and removed: they have to sit on the pager container, which must
  stay non-accessible for the verses inside it to be readable, so no screen
  reader could focus them.)
- Hymn changes are announced.
- Reduce-motion turns the page slide into a cut.
- Every interactive element is at least 48×48 — the Material minimum that
  Google's Accessibility Scanner enforces in the Play Console pre-launch report
  — and carries a label, which the shared `Touchable` makes a required prop.
- Pressing back on the first tab asks before closing the app.

## Interaction

- **Search is the icon in each list's header.** Inside it, a **123** toggle
  switches to the number keypad. In the reader, Previous · Favourite · More ·
  Next share the bottom bar.
- **Headers carry the brand tint**; hymn numbers in the lists are plain accent
  numerals with no fill behind them. The reader's header stays flat so the
  hymn is the only thing on the page.
- **Secondary actions are one tap away, not on screen.** Share, Copy and
  Report a mistake live in the reader's **More** sheet.
- **Every action that has no visible result confirms itself** with a snackbar
  (copying a hymn). Anything that removes something can be taken back: clearing
  favourites asks first *and* offers Undo; un-favouriting and clearing search
  history offer Undo.
- **Selection is never colour alone.** Chosen settings carry a tick; the active
  tab has an indicator pill.
- **Running text is 16pt or more**, and the hymn column is capped at about 50
  characters a line, measured in ems so it holds as the text grows.

`__tests__/a11y.test.ts` checks what can be decided from source: contrast for
every foreground/background pair the UI actually renders, the touch-target
minimum, mandatory labels, and that no icon is declared but unused. It does not
replace testing with TalkBack and VoiceOver on a device.

## Security

Signing credentials must never enter this repository. `.gitignore` blocks
`credentials.json`, `*.jks`, `*.keystore` and friends. Use EAS-managed
credentials so secrets stay in Expo's store.
