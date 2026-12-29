# User manual — design

## Intent

One manual so that anyone using MyGolfViz knows how to use the app, what each number it
shows means, and how to read those numbers. It is for golfers using either version, not
for developers: the README stays the developer guide.

## Decided by the owner (2026-12-28)

- After reading it, people can use the app, know what the metrics are, and know how to
  interpret them.
- **Interpretation depth A:** for each metric, what it measures, its sign, what changes
  it and what it changes, plus a few well-established rules of thumb (for example the
  smash factor ceiling of about 1.50, and that the face sets the start line while face to
  path sets the curve). No typical ranges or benchmarks per club.
- **Approach 1:** a Markdown manual in the repo, for now.

## Approaches

1. **Markdown in the repo (chosen).** GitHub displays it, and it is versioned with the
   code, so a feature PR can update its section. The README and the in-app Help page link
   to it. Someone using the Mac app has to open GitHub to read it.
2. **The in-app Help page becomes the manual.** It sits where people use the app and works
   offline, but it becomes app code (TSX, tests, styles, builds), so fixing a typo means a
   rebuild and a reinstall.
3. **Write it once in Markdown and show it in both places.** One source, but the app needs
   a Markdown renderer and a build step, the browser version's privacy and security checks
   must still pass, and images have to be bundled. Option 1's text moves into this
   unchanged if wanted later.

A standalone web page outside the repo was dropped: it would fall out of date.

## My calls

- **Files:** `docs/manual.md`, with screenshots in `docs/manual/` as PNGs.
- **Both versions in one manual.** Each section says which version has it. "Mac app" also
  covers `npm run local`, which is the same app in a browser tab.
- **Names match the app:** the metric names are the app's labels (Face to path, Launch H, …),
  and the units are the ones the app shows (mph, yd, ft, °, rpm, in). Signs are given for a
  right-handed golfer, with left-handed noted where it differs.
- **Style:** plain US English, short sentences, addressed to "you". Golf terms are
  explained the first time they appear.
- **Accuracy:** every statement about the app is checked against the code. Where the app
  computes a number itself (averages, SD, ellipses, gaps, the consistency score, r and ρ),
  the manual describes what the code actually does.
- **Screenshots** come from a script, `npm run manual:shots`, so they can be retaken when
  screens change:
  - It uses its own Playwright config, starts the app on a fresh temporary data folder,
    imports the three sample sessions in `fixtures/flightscope/`, and visits each screen
    in a 1280 × 800 window. It also takes the browser viewer's screens from its build.
  - It is not part of `npm test` or the e2e runs. The images add a few MB to the repo.
- **Links:**
  - The README's "Use" section links to the manual.
  - The in-app Help page gets a "Read the full manual" link to
    `https://github.com/aaaallleen/MyGolfViz/blob/main/docs/manual.md`, which opens in your
    browser from the Mac app. The link works once this reaches `main`.
- **Tests** (one for each change, as usual):
  - The Help page shows the manual link.
  - Every image and relative link in the manual exists.
  - Every metric the app knows (`FIELD_DEFS` labels) has an entry in the manual, so adding
    a metric without documenting it fails a test.
- **Branch:** `docs/manual`, from `fix/leftovers`. Its PR stacks on #32.

## Outline

1. **Two versions:** the browser viewer (nothing saved, privacy) and the Mac app (a library
   saved on your Mac). What each one has.
2. **Getting started:**
   - Exporting from the Mevo app.
   - Loading files in the browser viewer.
   - Importing into the library: destination, duplicates, "Nothing was imported".
3. **The screens, one section each:**
   - Sessions library.
   - Session overview: summary numbers, dispersion, trajectory, shot table, Files panel.
   - Shot Inspector: 3D flight, spinning ball, club views, face impact, all measurements.
   - Edit shots, Exclude and stock shots.
   - Progression, Compare, Gapping, Explore, Help.
   - Clear analysis and undo.
4. **The metrics:** grouped as Ball, Club, Impact and Environment. Each entry gives what it
   measures, unit, sign, what changes it, what it changes, and any rule of thumb.
5. **The app's own numbers:**
   - Averages and SD.
   - Dispersion ellipses (1 SD and Every shot); Carry and Total modes.
   - Gaps and the consistency score.
   - r, ρ and their strength words; dependent pairs; "few shots".
6. **Reading your numbers:** short worked questions, for example "Why does my ball curve
   right?", "Is my strike centred?" and "Are my clubs evenly spaced?".
7. **Your data:** where it lives, backups before upgrades, Open Data Folder, privacy.
8. **Limits:**
   - Only Mevo Gen 2 CSVs are checked.
   - The 3D views are illustrations.
   - Total mode is a hybrid plot.
   - Apple Silicon only, and the app is unsigned.
   - Only one app per data folder.
   - Phones aren't supported.
   - No backup or export screens yet.

## Non-goals

- Typical ranges and benchmarks per club (that is the separate Benchmarks idea in TODO.md).
- Showing the manual inside the app (approach 3, later if wanted).
- Developer documentation; the README covers that.

## Anti-goals

- Any statement that doesn't match what the app does.
- Golf or statistics jargon left unexplained.

## Left to the writer

The wording, the order within sections, which screenshots to take, and how much each
worked question covers.
