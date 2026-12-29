# MyGolfViz manual

MyGolfViz turns the CSV files your FlightScope Mevo exports into pictures and numbers you can read. This manual
shows you how to use it, what every number means, and how to read those numbers to understand your swing.

## Contents

- [Two versions](#two-versions)
- [Getting started](#getting-started)
- [The screens](#the-screens)
- [The metrics](#the-metrics)
- [The app's own numbers](#the-apps-own-numbers)
- [Reading your numbers](#reading-your-numbers)
- [Your data](#your-data)
- [Limits](#limits)

## Two versions

MyGolfViz comes in two versions. Both read the same files and draw the same session pictures. The Mac app adds
a library that keeps your sessions and the screens that compare them over time.

| | Browser viewer | Mac app |
|---|---|---|
| Where it runs | A web page: <https://aaaallleen.github.io/MyGolfViz> | An app on your Mac (Apple Silicon only) |
| What you install | Nothing | The app, built once ([how](../README.md#mac-app)) |
| Keeps your sessions | No. Your data lives only in the browser tab. Closing or refreshing the tab ends the analysis. | Yes, in a library on your Mac |
| Screens | Load, Overview, Shot Inspector, Help | Sessions, Overview, Shot Inspector, Progression, Compare, Gapping, Explore, Help |
| Sends your data anywhere | No | No |

The Mac app can also run in a browser tab with `npm run local` (see the [README](../README.md#local-app)). That
is the same app with the same library, so everything this manual says about the Mac app applies to it too.

**Privacy.** The browser viewer reads your files inside the tab. Nothing is uploaded, and it stores nothing: no
cookies, no local storage. The Mac app keeps everything in a folder on your Mac (see [Your data](#your-data)) and
never sends it anywhere.

## Getting started

### Export your sessions

In the FlightScope app, export each session as a CSV file and copy the files to your computer. MyGolfViz is made
for FlightScope Mevo Gen 2 exports (see [Limits](#limits)).

When MyGolfViz reads a file, it:

- reads one shot per row, with its club;
- sets aside the "Avg" and "Dev" summary rows, which are not shots ("14 summary rows excluded");
- treats an empty cell, "-" or "N/A" as *no value*, never as zero. Tables show these as "–".

### Load files in the browser viewer

![The browser viewer's load page with three files staged](manual/viewer-load.png)

1. Choose **Upload**, or drag CSV files onto the box. You can load several files at once. They become one
   session.
2. Check the file list. Each file shows its shot count. Untick a file to leave it out, or use **×** to remove it.
3. Optionally fill in the **Session details**: name, date, notes and Right-handed or Left-handed. These are set
   by you only. MyGolfViz never fills them in from file names or file contents.
4. Choose **Analyze files**. You land on the [Overview](#overview-a-session).

If you load the exact same file twice, the copy is marked "Byte-identical to …" and starts unticked, so its
shots aren't counted twice.

### Import files into the Mac app

![The Mac app's import page with one file staged for a new session](manual/import.png)

1. Choose **+** in the top bar (or **Load Session CSV** on an empty library). Add files with **Upload** or by
   dragging them onto the box.
2. Under **Add to**, choose **New session** (give it a name and a date) or **Existing session** (pick one from
   the list).
3. Check the file list, then choose **Import files**.

MyGolfViz checks each file against your library before importing:

- **Already in this session.** The file is skipped.
- **Also in another session.** The file is refused unless you tick **Import anyway**. Use this when one
  file really belongs in two sessions.

![The import result page](manual/import-result.png)

The result page lists each file as **Imported**, **Skipped · already in this session**, **Also in another
session — not imported**, **Not a valid FlightScope export** or **Couldn't save this file**.

- If at least one file was imported, choose **Open session** or **Load more files**.
- If nothing was imported, the heading says **Nothing was imported** and nothing is saved. A new session
  with no files is not kept. **Back to the files** takes you back with your files and destination as they
  were, so you can fix the problem and try again.

You can add files to a session later from its [Files panel](#overview-a-session), or from an empty day in the
[calendar](#sessions-the-library).

### File warnings

A file can show "N warnings". Open the line on the load or import page to read them. The warnings only appear
there, before you import. Most files show a few, because every column the file doesn't have counts as one.

| Warning | What it means |
|---|---|
| Column for … is not in the file | The export has no column for that measurement. Those values show as "–". |
| Unrecognized column "…" was kept as raw text | MyGolfViz doesn't know the column. You can still see it in the shot table's "Other" group. |
| … has an unrecognized unit and was dropped | MyGolfViz couldn't read the column's unit, so it ignores the column. |
| Duplicate column "…" ignored | The column appears twice; the first copy is used. |
| Row N: cannot read "…" | That one cell couldn't be read and is treated as no value. |
| Row N has … cells … skipped | The row has the wrong number of cells and is left out. |
| Row N has no measurements | The row has a club but no numbers. |
| Face to path does not match … / Smash factor does not match … | The file's own numbers disagree with each other (see [The metrics](#the-metrics)). |
| Read as Windows-1252 | The file wasn't saved as UTF-8. Check that names with accents look right. |

A file that can't be used at all says **Cannot analyze** with the reason: it's empty, it doesn't look like a
FlightScope export (it needs a Club column and at least one known measurement), or it has no shot rows.

## The screens

- [Sessions (the library)](#sessions-the-library)
- [Overview (a session)](#overview-a-session)
- [Shot Inspector](#shot-inspector)
- [Excluding shots](#excluding-shots)
- [Progression](#progression)
- [Compare](#compare)
- [Gapping](#gapping)
- [Explore](#explore)
- [Help](#help)
- [Clear analysis and undo](#clear-analysis-and-undo)

### Sessions (the library)

**Mac app only.** This is where the Mac app opens.

![The Sessions library as a list](manual/library.png)

- **List** shows one row per session: name, date, shots, files and a chip for each club with its shot count.
  Click a column heading to sort by it, and click again to reverse.
- **Calendar** shows sessions on their dates (weeks start on Monday). Choose a day to see its sessions, or use
  **Add session data** to import straight into that date.
- **Find a session** searches session names, notes and club names.
- The **…** menu on a row has **Open** and **Delete session**. Deleting asks first. It removes the session's
  shots and files from MyGolfViz but never touches the original CSV files on your computer. To rename a
  session, open it and use **Edit details**.

The dates are the ones you set when importing. MyGolfViz never reads dates from file names.

### Overview (a session)

**Both versions.** In the browser viewer this is the **Overview** tab; in the Mac app, open a session from the
library.

![A session's overview](manual/overview.png)

**Header.** The session name, the date you set, the number of files and shots (excluded shots included), and the
mode from the file (for example *Outdoor*).
- **Edit details** changes the name, date, notes and handedness. The Mac app saves changes as you type.
- **Explore this session** (Mac app) opens [Explore](#explore) on this session.

**Filters.**
- **Club** chips show all shots or one club's shots.
- **Source file** limits the page to one file.
- When some shots are excluded, an **N excluded** button lists them, with **Include** for each one and
  **Include all**.

**Averages.** Eight tiles: Carry, Total, Ball speed, Club speed, Smash factor, Spin, Mean lateral and Club path.
Each tile shows the average, then "± spread · n shots". See [Averages and spread](#averages-and-spread-sd).
The tiles follow the club filter, or the club you tapped in the Clubs table.

![The landing dispersion plot, the Clubs table and the shot card](manual/overview-charts.png)

**Landing dispersion.** Each dot is where a shot landed, seen from above. Distance runs left to right, and left
and right of the target line run up and down, with left at the top.
- **Carry** plots carry distance.
- **Total** plots total distance (a [hybrid view](#carry-and-total-views)).
- **1 SD** and **Every shot** choose the [ellipse](#dispersion-ellipses) drawn around each club. The cross is
  each club's average landing spot.
- Click a dot to select that shot.

**Clubs table.** Shots, average carry (or total), average lateral, and the spread of each, one row per club.
Tap a club to highlight it in both plots and switch the averages to it. Tap it again to clear.

**Shot card.** The selected shot's key numbers.
- Use the heading to choose a shot, or **‹ ›** to step through them.
- **Exclude shot** takes the shot out of the numbers (see [Excluding shots](#excluding-shots)).
- **Open shot inspector →** opens the shot in full.

**Trajectory · side view.** Every shot's flight from the side, on the same distance scale as the top view. These
curves are drawn from four numbers (launch angle, apex height, descent angle and carry). They are illustrations,
not tracked flights. A shot missing any of the four, or with an apex of 0, has no curve.

**Shot table.** Every shot and every measurement, grouped by club.
- Tap a column heading to sort.
- **Columns** chooses which columns show.
- "–" means the file had no value; it is never treated as zero.
- The "Other" group holds the file's text columns (shot type, mode, location) and any columns MyGolfViz doesn't
  know.

**Files panel** (Mac app). One row per file, with its shot count, import date and warnings.
- **Move up** and **Move down** set the file order, which numbers the files (F1, F2, …) and orders the shots.
  It doesn't change any average.
- You can rename a file here, download the original, or remove it. Removing asks first. Exclusions on its
  shots are kept in case you add the file again.
- **Load Session CSV** in this panel imports more files into this session.

### Shot Inspector

**Both versions.** One shot in detail. Use **‹ ›** or the shot list to move between shots. They follow the same
club and file filters as the Overview.

![The Shot Inspector](manual/inspector.png)

**Header.**
- **Exclude shot**, or **Include it again** when the shot is excluded.
- **Compare…** (Mac app) opens [Compare](#compare) with this shot as A.
- **Handedness** changes the session's handedness. It flips the drawings, not the numbers.

**Tiles.** Carry, Spin, Club path, Face to path, Attack angle and Impact.

**Ball flight.** A 3D replay of the flight.
- Camera angles: **DTL** (down the line, from behind you), **Perspective**, **Side** and **Top**.
- Play, pause, step, and change the speed.
- **Other shots** adds the club's other shots, or every club's, as faint lines.
- Like the side view, the flight is drawn from the measurements. It is an illustration, not a tracked flight.

**Spin ball.** The ball seen from behind, turning the way it spins (shown 50 times slower than measured).
- The straight line is the spin axis. When it tilts right, the ball curves right.
- Below the ball: total spin, spin axis, and the estimated backspin and sidespin, worked out from the two.

**Launch and Flight.** The ball's numbers at launch and in flight.

**Club data**, in three tabs:

- **2D reconstruction** (opens first). Four small drawings: face to target, face to path, dynamic loft and
  spin axis. Then the measured angles, and the shot against the club's average in this session.
  ![The club data tabs: 2D reconstruction](manual/inspector-club.png)
- **Face impact.** Where on the face the ball was struck, on a 0.5 in grid.
  - **Show session impacts** adds the club's other shots.
  - **Session pattern** gives the average strike and its spread.
  - For a right-handed golfer the toe is on the left of the drawing. Left-handed mirrors it.
  ![The face impact tab](manual/inspector-face.png)
- **3D.** A 3D reconstruction of the club and ball at impact, from several viewpoints, which you can rotate. The
  club head is a generic shape for its type, drawn 3 times life size.

**All measurements.** Every value for this shot, each tagged:
- **measured**: from the file;
- **derived**: worked out by MyGolfViz;
- **unavailable**: not in the file.

Quality notes appear here when the file's numbers disagree with each other (see [File warnings](#file-warnings)).

### Excluding shots

**Both versions.** Excluding takes a shot out of the numbers without deleting it. Use it for mishits, practice
swings or shots the monitor misread. The Mac app calls the remaining shots **stock shots**.

- **Exclude one shot.** Use **Exclude shot** on the shot card, in the Inspector, or (Mac app) on a dot in
  Explore.
- **Exclude many.** Choose **Edit shots** above the shot table. A **Use** switch appears on every row.
  **Exclude all** and **Include all** act on the shots in the current filter, and you can undo either for a
  few seconds.
- **Bring shots back.** Use the **N excluded** button, **Include shot**, or **Include it again** in the
  Inspector.

![Edit shots, with a Use switch on every row](manual/edit-shots.png)

**What an excluded shot leaves out:**
- the averages, the dispersion and its ellipses, the Clubs table and the trajectory;
- the face impact session pattern and the Inspector's averages.

It still shows in the shot table (marked), in the shot lists (marked "excluded"), and in the header's shot
count.

In the Mac app, exclusions are saved with the session. Progression and Explore start with **All shots** and
offer **Stock shots only**. Gapping starts with **Stock only**. Progression's **Mishit frequency** tile counts
how often you exclude. In the browser viewer, exclusions last until the tab is closed or refreshed.

### Progression

**Mac app only.** One club across your sessions: are you getting better?

![Progression for the 7 iron](manual/progression.png)

**Scope bar.**
- **Club**: the club to follow.
- **Sessions**: the last 3, 6 (the default), 10 or 20 sessions with that club, all of them, or **Choose…** to
  pick sessions.
- **All shots** or **Stock shots only**.
- **Band**: P25–P75 or P10–P90 (see [Medians and bands](#medians-and-bands)).

Sessions are numbered S1, S2, … from oldest to newest.

**Tiles.** Each tile follows one number from session to session.
- The headline is the latest session's value. The line below says how it changed since the previous session.
- **Details** opens a table per session: shot count, median, mean, SD, percentiles and possible outliers.
- **Set target range** marks a range you are aiming for, and the tile then shows how many shots landed in it.
- Move a tile with **‹ ›**, remove it with **×**, add one with **Add tile**, and go back to the starting set
  with **Reset to default**.

The tiles you can add, by group:

| Group | Tiles |
|---|---|
| Distance | Carry, Total, Roll, Club gapping |
| Accuracy | Lateral (landing), Launch direction (H), Curve distance, Dispersion by session |
| Consistency | Carry variation (SD), Direction variation (lateral SD), Mishit frequency |
| Club delivery | Club path, Face to path, Face to target, Attack angle, Low point |
| Ball flight | Spin, Spin axis, Launch angle (V), Apex (height), Descent angle |
| Strike quality | Speed & smash, Smash, Ball speed, Spin loft, Impact location |

The layout, the scope bar and your target ranges are saved. See [Progression tiles](#progression-tiles) for what
each kind of tile measures.

### Compare

**Mac app only.** Up to four shots side by side, from any sessions.

![Two driver shots compared](manual/compare.png)

- Choose **Choose shot…** and pick a session, club and shot. Add up to four shots with **+ Add shot**.
- Shot **A** is the **Baseline**. **Make baseline** on another shot swaps it with A. **Clear comparison**
  starts over.
- The drawings are a side view, the ball flight from above, the delivery from above (club path and face against
  the target line), and the face impact.
- **What changed from A** lists every measurement with each shot's value and its difference from A. The
  biggest changes come first, judged against how much that measurement usually varies (see
  [What changed from A](#what-changed-from-a)).

You can also start a comparison from the Inspector (**Compare…**) or from shots you picked in Explore (**Open in
Compare**). The Compare tab reopens your last comparison until you reload the page.

### Gapping

**Mac app only.** How far each club really goes, and whether your clubs are evenly spaced.

![Gapping: every club's landing spread](manual/gapping.png)

**Controls.**
- **Based on**: the last 3 sessions (the default), the last 10, the latest session, a session you choose, or
  all time. "Last 3" means each club's own last three sessions with that club.
- **1 SD** or **Every shot** for the ellipses.
- **All shots** or **Stock only** (the default).

These choices are saved.

![The gapping table](manual/gapping-table.png)

**The table.** One row per club, longest first.

| Column | What it shows |
|---|---|
| Stock carry | The club's typical carry (the median) |
| Total | The typical total distance (the median) |
| Short – long | How short and how long the club lands, from its ellipse |
| Left – right | How far left and right it lands, from its ellipse |
| Gap to next | Yards to the next shorter club. **overlaps …** when the two clubs' landing ranges overlap; **hole** when the gap is much bigger than your other gaps |
| Consistency | A 0–100 score for how tightly the club lands, with how sure that score is (±) |
| Shots | How many shots were used. **few shots** under 5 |

See [Gaps and consistency](#gaps-and-consistency) for the exact rules. Hover a row to highlight that club in
the chart.

### Explore

**Mac app only.** Find out which numbers move together, for example why a club keeps slicing. It uses the same
scope bar as Progression, without the band.

![Explore: face to path against spin axis for the driver](manual/explore-plot.png)

**Plot.** One measurement against another, one dot per shot.
- **Preset** picks a useful pair, for example *Slice diagnosis* (face to path against spin axis) or *Start
  direction*. Or choose any **X** and **Y** yourself.
- **Colour** can shade the dots by session or by a third measurement. Excluded shots have a dashed outline.
- The card beside the plot gives:
  - **r**, how closely the two move together, with a word (strong, moderate or weak);
  - **Spearman ρ**;
  - a sentence such as "Each 1° of face to path further right goes with 3.6° of spin axis further right".
  See [Correlation](#correlation-r-and-ρ).
- **What moves with** lists every other measurement's r against Y, strongest first, in two groups: *Club and
  strike* and *Ball flight*.

**Picking shots.** Pick shots to ask "these look alike, but the result changed: what else changed?". While shots
are picked, the numbers describe only them.
- Click a dot to pick it, or drag a box. Shift-drag adds to the pick.
- With the keyboard, arrows move between dots and Enter picks.
- Right-click a dot (or press Shift+F10) to exclude it or open it in the Inspector.
- **Open in Compare** sends up to four picked shots to Compare. **Clear** empties the pick.

![The Direction matrix](manual/explore-matrix.png)

**Matrix.** One golf problem at a time: the inputs (what you do) across the top, the outcomes (what the ball
does) down the side.

| Problem | Question |
|---|---|
| Direction | Where the ball starts and how it curves |
| Compression | How well the strike transfers energy |
| Trajectory | Why the ball climbs, balloons or drops |
| Distance | What turns speed into carry and roll |
| Geometry | How the club is delivered |

- Each cell shows r, then ρ and the shot count, shaded red for positive and blue for negative.
- Faded cells have fewer than 5 shots. A blank cell says why: no data, too few shots, or no spread.
- **★** marks a key relationship. Hover it to see why it matters.
- Click a cell (or press Enter on it) to open that pair in the plot.

### Help

**Both versions.** A short page with the impact sign convention, the dispersion views and a note on the 3D
replay. The browser viewer's Help also explains how to get the Mac app. Both link to this manual.

### Clear analysis and undo

**Browser viewer only.** **Clear analysis** on the load page empties the files, the analysis, the session
details and the exclusions. An **Undo** appears for a few seconds. In the Mac app there's nothing to clear:
delete a session from the library instead (this asks first and can't be undone).

Both versions offer **Undo** for a few seconds after **Exclude all** and **Include all**.

## The metrics

What each measurement means, its sign, what changes it and what it changes.

### Ball

### Club

### Impact

### Environment

## The app's own numbers

The numbers MyGolfViz works out from your shots.

### Averages and spread (SD)

To be written.

### Medians and bands

To be written.

### Dispersion ellipses

To be written.

### Carry and Total views

To be written.

### Progression tiles

To be written.

### Gaps and consistency

To be written.

### What changed from A

To be written.

### Correlation (r and ρ)

To be written.

### Correlation strength

To be written.

### Dependent pairs

To be written.

### Few shots

To be written.

## Reading your numbers

Worked questions that put the numbers to use.

## Your data

Where your data lives and who can see it.

## Limits

What MyGolfViz doesn't do, or doesn't do yet.
