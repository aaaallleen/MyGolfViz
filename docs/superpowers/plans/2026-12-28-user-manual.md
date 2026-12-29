# User manual Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A Markdown manual, `docs/manual.md`, that teaches anyone using MyGolfViz how to use both versions, what every metric means, and how to read the numbers. Screenshots come from a script, and tests keep the manual in step with the app.

**Architecture:**
- The manual is one Markdown file with a fixed heading structure, which tests read.
- The screenshots come from a Playwright script that drives the local build (on a temporary data folder holding the three sample sessions) and the public build.
- The README and the in-app Help page link to the manual on GitHub.

**Tech Stack:** Markdown (GitHub-flavoured), Vitest (`tests` project, node environment), Playwright, React 19 (Help page).

**Spec:** `docs/superpowers/specs/2026-12-28-user-manual-design.md`

## Global Constraints

- **Audience:** golfers using the app, not developers. Plain US English, short sentences, addressed to "you". Explain every golf or statistics term at its first use.
- **Interpretation depth A:**
  - Each metric gets what it measures, its sign, what changes it and what it changes.
  - Rules of thumb only where well established, for example the smash factor ceiling of about 1.50, and that the face sets the start line while face to path sets the curve.
  - **No typical ranges or benchmarks per club.**
- **Names and units:**
  - Metric names are exactly the `FIELD_DEFS` labels (`packages/domain/src/fields.ts`).
  - Units are as the app shows them: `°`, ` mph`, ` yd`, ` ft`, ` rpm`, ` s`, ` in`. Smash factor has none.
  - Signed values are written the way the app writes them: a number plus a direction word (`° R`, ` in toe`, …), per `measurementParts` in `packages/domain/src/format.ts`.
- **Signs and handedness:** signs are for a right-handed golfer. Note left-handed differences only where the app shows them differently; check the code.
- **Versions:** every section under "The screens" says **Both versions** or **Mac app only**. "Mac app" also covers `npm run local`.
- **Accuracy:** every statement about the app is checked against the code. Numbers the app computes are described as the code computes them.
- **Screenshots:**
  - Only from the sample sessions in `fixtures/flightscope/`, never the owner's library.
  - 1280 × 800 at 1× scale, light scheme, reduced motion.
  - Saved under `docs/manual/`.
- **Never commit** `.agents/`, `.claude/`, `Desktop_design.md`, `skills-lock.json` or `.superpowers/`.
- **Commit messages** end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Manual structure (tests depend on these exact headings)

```
# MyGolfViz manual
## Contents                      (links to each ## below)
## Two versions
## Getting started
## The screens                   (### per screen)
## The metrics
### Ball  ### Club  ### Impact  ### Environment      (FIELD_DEFS group: ball/club/impact/environment)
#### <FIELD_DEFS label>          (one per metric, under its group)
## The app's own numbers
### Dependent pairs              (one of several ### here)
### Correlation strength         (one of several ### here)
## Reading your numbers
## Your data
## Limits
```

Each metric entry's first line is its fact line:

```
#### Face to path
**Unit:** ° · **Sign:** R = face open to the path, L = closed

What it measures … What changes it … What it changes … (Rule of thumb: … only if well established)
```

`**Sign:**` appears exactly when the field has a `direction`.

## Review Focus

1. **A statement that doesn't match the app.** The most likely kinds:
   - which version has a feature;
   - what Exclude or Stock only changes;
   - how a number is computed (SD, ellipse, gaps, consistency, r).
   The reviewer spot-checks claims against the code. Tests cover only the structure.
2. **Signs and directions.** The manual's sign words must match what the app prints (`measurementParts`), and left-handed notes must match how the app draws a left-handed face. Task 4's sign test pins that each signed metric has a sign line; the wording is the reviewer's to check.
3. **The Help page link loses the browser viewer's data.** The viewer keeps everything in the tab, so the link must open a new tab (`target="_blank"`, `rel="noopener noreferrer"`). In the Mac app it must open the default browser. Task 6's test pins `target` and `rel`.
4. **Broken links on GitHub.** Contents anchors, image paths and relative links must work as GitHub renders them. Task 1's tests pin anchors and file links.
5. **Screenshots that don't show what the text says.** Examples: an empty state, a spinner, an error box, or a different screen. Task 2's script asserts each screen's heading and data before each shot, and the executor looks at every image.

---

### Task 1: Manual skeleton and link guards

**Files:**
- Create: `tests/manual.test.ts`
- Create: `docs/manual.md`

**Interfaces:**
- Produces: helpers in `tests/manual.test.ts`, which later tasks use when they add tests to this file:
  - `MANUAL`: the file text.
  - `section(level: 2 | 3 | 4, title: string, within = MANUAL): string`: the body after that exact heading, up to the next heading of the same or higher level. `''` when the heading is missing.
  - `subsections(level: 3 | 4, within: string): { title: string; body: string }[]`: every heading of that level inside `within`.
  - `h2s(text: string): string[]`.
  - `firstLine(body: string): string`: the first non-empty line.
  - `githubSlug(heading: string): string`.

- [ ] **Step 1: Write the failing tests**

```ts
test('every relative link and image in the manual points to a file that exists', () => {
  // [text](path) and ![alt](path); skip http(s):, mailto: and #anchors; drop any #fragment; resolve from docs/
  expect(missingTargets(MANUAL)).toEqual([]);
});
test('every #anchor in the manual matches a heading', () => {
  // GitHub slugs: lowercase; drop everything except letters, digits, spaces and hyphens; spaces → hyphens.
  // A repeated heading gets -1, -2, …
  expect(brokenAnchors(MANUAL)).toEqual([]);
});
test('the manual has the agreed top-level sections in order', () => {
  expect(h2s(MANUAL)).toEqual(['Contents', 'Two versions', 'Getting started', 'The screens', 'The metrics',
    "The app's own numbers", 'Reading your numbers', 'Your data', 'Limits']);
});
```

Also test `githubSlug`:
- `"The app's own numbers"` → `the-apps-own-numbers`
- `'r and ρ'` → `r-and-ρ`

- [ ] **Step 2: Run them to verify they fail**

Run: `npx vitest run tests/manual.test.ts`
Expected: FAIL, because `docs/manual.md` doesn't exist (ENOENT).

- [ ] **Step 3: Write the skeleton**

Write `docs/manual.md`:
- The title, plus one paragraph on who the manual is for.
- Contents links to every `##`.
- Every `##` heading from the structure, each with a one-line placeholder sentence saying what it will cover.
- Under The metrics, the four `###` group headings.

- [ ] **Step 4: Run to verify they pass**

Run: `npx vitest run tests/manual.test.ts`
Expected: PASS (3 tests plus the slug tests).

- [ ] **Step 5: Commit**

`git add tests/manual.test.ts docs/manual.md && git commit -m "docs(manual): skeleton and link guards"`

### Task 2: Screenshot script

**Files:**
- Create: `playwright.manual.config.ts`
- Create: `tools/manual-shots/local.shots.ts`
- Create: `tools/manual-shots/public.shots.ts`
- Modify: `package.json`: add the script `"manual:shots": "playwright test -c playwright.manual.config.ts"`.
- Modify: `tsconfig.json`: add `tools/manual-shots` and `playwright.manual.config.ts` to `include`.
- Create: `docs/manual/*.png`

**Interfaces:**
- Consumes: from `e2e-local/helpers.ts`, `signIn`, `importInto`, `FIXTURES`.
- Produces: these files in `docs/manual/`, which Task 3 links. The executor may add more, never fewer.
  - **Mac app:** `library.png`, `import.png`, `import-result.png`, `overview.png`, `inspector.png`, `inspector-club.png`, `edit-shots.png`, `progression.png`, `compare.png`, `gapping.png`, `explore-plot.png`, `explore-matrix.png`
  - **Browser viewer:** `viewer-load.png`, `viewer-overview.png`

- [ ] **Step 1: Write the config**

- `testDir: 'tools/manual-shots'`, `testMatch: '*.shots.ts'`, `workers: 1`.
- `use`: viewport 1280 × 800, `deviceScaleFactor: 1`, `reducedMotion: 'reduce'`, `colorScheme: 'light'`.
- Project `local`: `testMatch: 'local.shots.ts'`, `baseURL: 'http://127.0.0.1:8797/'`.
- Project `public`: `testMatch: 'public.shots.ts'`, `baseURL: 'http://localhost:4173/fsa-e2e/'`.
- `webServer` is an array:
  - The `playwright.local.config.ts` command, but on port 8797 with its own `$(mktemp -d)` data folder. Its URL is `/api/v1/health`.
  - The `playwright.config.ts` command (`npm run build:e2e && npm run preview:e2e`).
  - Both with `reuseExistingServer: false`.

- [ ] **Step 2: Write the shot scripts**

Copy how each screen is reached from `e2e-local/*.spec.ts` and `e2e/*.spec.ts`.
- **Local setup:** import the three `FIXTURES` as three sessions, "Range session 1" to "Range session 3", dated a week apart starting 2022-09-05.
- **Each shot:**
  - First assert the screen's heading and at least one data element, so there's no empty state or spinner.
  - Then `page.screenshot({ path: 'docs/manual/<name>.png' })`.
  - Use `fullPage: false`. Use a `clip` or element screenshot only where a single panel reads better.
- **Inspector shots:** wait for the 3D canvas to be visible.
- **No hand-placed waits** except a short settle after a 3D canvas appears.

- [ ] **Step 3: Run it**

Run: `npm run manual:shots`
Expected: every shot test passes, and `ls docs/manual/*.png | wc -l` gives ≥ 14.

- [ ] **Step 4: Look at every image**

- Open each PNG and check that it shows the intended screen with sample data.
- Check for no error box, no spinner and no cut-off dialog. Fix the script and rerun if not.
- Run `du -sh docs/manual`. Expected: under about 5 MB.

- [ ] **Step 5: Confirm the normal runs don't pick it up**

Run: `npm run typecheck && npx playwright test --list | grep -c shots`
Expected: typecheck exits 0, and the count is 0.

- [ ] **Step 6: Commit**

Add the config, `tools/manual-shots`, `package.json`, `tsconfig.json` and `docs/manual/*.png`.
Commit message: `docs(manual): screenshot script and screenshots`.

### Task 3: Using the app (Two versions, Getting started, The screens)

**Files:**
- Modify: `docs/manual.md`
- Test: `tests/manual.test.ts`

**Interfaces:**
- Consumes: Task 2's image names.

- [ ] **Step 1: Write the failing test**

```ts
const screens = () => subsections(3, section(2, 'The screens'));
test('every screen section says which version has it', () => {
  for (const s of screens()) expect(firstLine(s.body)).toMatch(/^\*\*(Both versions|Mac app only)\*\*/);
});
test('The screens covers every page in the nav', () => {
  // PUBLIC_NAV and LOCAL_NAV from apps/web/src/mode.ts. Leave out "Load Session CSV" (Getting started covers it),
  // and cut " / Get Local Version" from the public Help label. This gives Overview, Shot Inspector, Help, Sessions,
  // Progression, Compare, Gapping, Explore.
  const titles = screens().map((s) => s.title);
  for (const name of navScreenNames()) expect(titles.some((t) => t.includes(name))).toBe(true);
});
```

- [ ] **Step 2: Run to verify it fails**

Run: `npx vitest run tests/manual.test.ts`
Expected: FAIL, because "The screens" has no `###` sections yet.

- [ ] **Step 3: Write the sections**

- **Two versions:**
  - What each version has, and what each saves (the browser viewer saves nothing; see the README's Privacy section).
  - How to get each.
- **Getting started:**
  - Exporting the CSV from the Mevo app. State only what `fixtures/flightscope/README.md` and the parser support.
  - Browser: Load, review, Analyze files.
  - Mac app: import destination (new or existing session), duplicates and the cross-session duplicate choice, the result page, "Nothing was imported" and Back to the files.
- **The screens:** one `###` per screen, with its version line, a screenshot and what you can do there:
  - Sessions library.
  - Session overview: summary numbers, dispersion, trajectory, shot table, filters, Files panel.
  - Shot Inspector.
  - Edit shots, Exclude and Stock only.
  - Progression, Compare, Gapping, Explore, Help.
  - Clear analysis and undo.

- [ ] **Step 4: Run to verify it passes**

Run: `npx vitest run tests/manual.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

Commit message: `docs(manual): using the app`.

### Task 4: The metrics

**Files:**
- Modify: `docs/manual.md`
- Test: `tests/manual.test.ts`

**Interfaces:**
- Consumes: `FIELD_DEFS` and `unitSuffix` from `@fsa/domain`.

- [ ] **Step 1: Write the failing tests**

```ts
test.each(FIELD_DEFS.map((f) => [f.label, f] as const))('%s has an entry under its group', (label, f) => {
  const group = { ball: 'Ball', club: 'Club', impact: 'Impact', environment: 'Environment' }[f.group];
  expect(section(4, label, section(3, group, section(2, 'The metrics')))).not.toBe('');
});
test.each(FIELD_DEFS.map((f) => [f.label, f] as const))("%s's fact line has its unit, and a sign exactly when signed", (label, f) => {
  const fact = firstLine(section(4, label, section(2, 'The metrics'))); // the body's first line is the fact line
  expect(fact).toMatch(/^\*\*Unit:\*\* /);
  // unitSuffix(f.key).trim(): "°", "mph", "yd", …; smash factor writes "none"
  expect(fact).toContain(unitSuffix(f.key).trim() || 'none');
  expect(fact.includes('**Sign:**')).toBe(f.direction !== null);
});
test('the metrics section has no entry the app does not know', () => {
  expect(subsections(4, section(2, 'The metrics')).map((s) => s.title).sort())
    .toEqual(FIELD_DEFS.map((f) => f.label).sort());
});
```

- [ ] **Step 2: Run to verify they fail**

Run: `npx vitest run tests/manual.test.ts`
Expected: FAIL, 27 + 27 + 1 failures (no `####` entries yet).

- [ ] **Step 3: Write the 27 entries**

Each entry follows the fact-line format above, then:
- **What it measures:** one or two sentences.
- **What changes it:** the swing or strike causes.
- **What it changes:** its effect on the ball flight or the result.
- **Rule of thumb:** only if well established.

Read:
- `packages/domain/src/format.ts` for the direction words.
- `apps/web/src/pages/HelpPage.tsx` for the impact sign convention.
- `apps/web/src/components/AllMeasurements.tsx` for the app's own consistency checks; mention them under Face to path.

- [ ] **Step 4: Run to verify they pass**

Run: `npx vitest run tests/manual.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

Commit message: `docs(manual): every metric`.

### Task 5: The app's own numbers, Reading your numbers, Your data, Limits

**Files:**
- Modify: `docs/manual.md`
- Test: `tests/manual.test.ts`

**Interfaces:**
- Consumes: `DEPENDENT_PAIRS` and `strength` from `@fsa/analytics`, and `fieldDef` from `@fsa/domain`.

- [ ] **Step 1: Write the failing tests**

```ts
test('every dependent pair Explore flags is explained', () => {
  const text = section(3, 'Dependent pairs', section(2, "The app's own numbers"));
  for (const d of DEPENDENT_PAIRS) {
    expect(text).toContain(fieldDef(d.a).label);
    expect(text).toContain(fieldDef(d.b).label);
  }
});
test('the strength words match the cut-offs the app uses', () => {
  const text = section(3, 'Correlation strength', section(2, "The app's own numbers"));
  // strength(): ≥ 0.7 strong, ≥ 0.4 moderate, ≥ 0.2 weak
  for (const [word, cut] of [['strong', 0.7], ['moderate', 0.4], ['weak', 0.2]] as const) {
    expect(strength(cut)).toBe(word);
    expect(text).toMatch(new RegExp(`${word}[^\\n]*${cut}|${cut}[^\\n]*${word}`));
  }
});
```

- [ ] **Step 2: Run to verify they fail**

Run: `npx vitest run tests/manual.test.ts`
Expected: FAIL, because those `###` sections are empty.

- [ ] **Step 3: Write the four sections**

- **The app's own numbers.** For each item, read the named code and describe what it does:
  - Averages and spread (SD): `packages/analytics/src/summary.ts`.
  - Dispersion ellipses, 1 SD and Every shot, and Carry vs Total: `dispersion.ts`, plus the Help page table.
  - Gaps and the consistency score: `gapping.ts`.
  - r and ρ, Correlation strength and "few shots": `correlation.ts`, `MIN_PAIRS` and the Explore words.
  - Dependent pairs: `DEPENDENT_PAIRS`.
  - What Stock only removes.
- **Reading your numbers:** four to six worked questions. Each one says which screen to open, what to look at, and what it tells you, within interpretation depth A.
- **Your data:** where the data folder is, backups before upgrades, Open Data Folder and Open Logs, and privacy in each version. Use the README's Mac app and Privacy sections.
- **Limits:**
  - The README's Known limitations.
  - Apple Silicon only, and the app is unsigned (the first-launch steps).
  - One app per data folder.
  - Phones aren't supported.
  - No backup or export screens yet.
  - The header aliases are checked only against the sample exports.

- [ ] **Step 4: Run to verify they pass**

Run: `npx vitest run tests/manual.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

Commit message: `docs(manual): the app's numbers, reading them, data and limits`.

### Task 6: Links from the README and the Help page

**Files:**
- Modify: `apps/web/src/mode.ts`
- Modify: `apps/web/src/pages/HelpPage.tsx`
- Test: `apps/web/src/pages/HelpPage.test.tsx`
- Modify: `README.md`

**Interfaces:**
- Produces: `MANUAL_URL: string` in `mode.ts`, equal to `${import.meta.env.VITE_REPO_URL ?? 'https://github.com/aaaallleen/MyGolfViz'}/blob/main/docs/manual.md`.
  - It doesn't use `REPO_URL`, whose fallback is a bare `https://github.com/` in local and Mac builds.

- [ ] **Step 1: Write the failing test**

In `HelpPage.test.tsx`, for both `VITE_APP_MODE` values (`vi.stubEnv`):

```ts
const link = screen.getByRole('link', { name: 'Read the full manual' });
expect(link).toHaveAttribute('href', MANUAL_URL);
expect(link).toHaveAttribute('target', '_blank');
expect(link).toHaveAttribute('rel', 'noopener noreferrer');
expect(MANUAL_URL).toMatch(/^https:\/\/github\.com\/[^/]+\/[^/]+\/blob\/main\/docs\/manual\.md$/);
```

- [ ] **Step 2: Run to verify it fails**

Run: `npx vitest run apps/web/src/pages/HelpPage.test.tsx`
Expected: FAIL, because there is no such link.

- [ ] **Step 3: Implement**

- Add `MANUAL_URL` to `mode.ts`.
- In `HelpPage`, put a paragraph right after the `h1`, in both modes, with the link "Read the full manual".
- README:
  - In "Use", one line linking `docs/manual.md`.
  - Under "Develop" or "Tests", one line on `npm run manual:shots`.

- [ ] **Step 4: Run to verify it passes, then the whole suite and builds**

Run: `npx vitest run apps/web/src/pages/HelpPage.test.tsx`, then:

```
npm test && npm run typecheck && npm run build:public && npm run verify:public && npm run build:local && npm run verify:local
```

Expected: all pass, and `verify:public` says clean.

- [ ] **Step 5: Check the Mac app opens it in the browser**

Read `classifyNavigation` in `apps/desktop/src` and its tests. Confirm that an `https://github.com/...` URL is classified `external`. If no test covers a github.com URL, add one.

- [ ] **Step 6: Commit**

Commit message: `docs(manual): link the manual from the README and the Help page`.
