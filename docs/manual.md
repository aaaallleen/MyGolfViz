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

You can add files to a session later from its [Files panel](#overview-a-session). To import into a past date,
choose that day in the [calendar](#sessions-the-library) and use **Add session data**: it starts a new session on
that day.

### File warnings

A file can show "N warnings". Open its line on the load or import page to read them. In the Mac app the count
also shows on the import result and in the session's Files panel. Each column the file doesn't have counts as
one warning.

| Warning | What it means |
|---|---|
| Column for … is not in the file | The export has no column for that measurement. Those values show as "–". |
| Unrecognized column "…" was kept as raw text | MyGolfViz doesn't know the column. You can still see it in the shot table's "Other" group. |
| … has an unrecognized unit and was dropped | MyGolfViz couldn't read the column's unit, so it ignores the column. |
| Duplicate column "…" ignored | The column appears twice; the first copy is used. |
| Row N: cannot read "…" | That one cell couldn't be read and is treated as no value. |
| Row N has … cells … skipped | The row has the wrong number of cells and is left out. |
| Row N has no measurements | The row has a club but no numbers. |
| Face to path does not match … / Smash factor does not match … | The file's own numbers disagree with each other (see [Face to path](#face-to-path) and [Smash factor](#smash-factor)). |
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
- **Handedness** changes the session's handedness. It mirrors the face and club drawings and moves the 3D
  flight's side and perspective views to your side of the ball. The numbers and the flight itself don't change.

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
- **Set target range** (metric and accuracy tiles) marks a range you are aiming for. The tile then shows how
  much of the latest session landed in it, as "N% in range", and **Details** adds a % in range column.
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

**Matrix.** One golf problem at a time: the inputs (what you do) across the top, the outcomes (what they lead
to) down the side.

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
details and the exclusions. An **Undo** appears for a few seconds. In the Mac app, **Clear files** on the import page
empties the file list before you import. To remove an imported session, delete it from the library (this asks
first and can't be undone).

Both versions offer **Undo** for a few seconds after **Exclude all** and **Include all**.

## The metrics

What each measurement means, its sign, what changes it and what it changes. The names are the ones the app uses.

**How signs are shown.** A number with a direction is shown without a minus sign, followed by a word: "3.1° R",
"1.3° down", "0.47 in heel", "2.9 in ahead". A value of exactly 0 has no word, except Lateral impact, which reads
"centered".

**Right and left.** R and L always mean right and left of the target line, as the launch monitor reports them.
MyGolfViz never flips them. Some words below are for a right-handed golfer: an *open* face points right (of
the target or the path), a *closed* one left, an *in-to-out* path moves right, a *draw* curves gently left and a
*fade* gently right. For a left-handed golfer they mirror: an open face points left (L), and a fade curves left.
Handedness changes only the drawings, never the numbers.

**Missing values.** "–" means the file had no value. It is never treated as zero, and averages skip it.

### Ball

What the ball did.

#### Ball speed

**Unit:** mph

How fast the ball leaves the face. It comes from club speed times the quality of the strike (see
[Smash factor](#smash-factor)). Ball speed is the biggest single factor in how far the ball goes.

#### Launch V

**Unit:** °

The vertical launch angle: how steeply the ball leaves the ground. It is set mostly by
[Dynamic loft](#dynamic-loft), and comes out a little lower than it. Hitting up on the ball and striking high on
a driver's face both raise it. Launch V and [Spin](#spin) together shape the flight: how high it climbs and how
far it carries.

#### Launch H

**Unit:** ° · **Sign:** R = starts right of the target line, L = starts left

The start direction. It is set mostly by where the face points ([Face to target](#face-to-target)), and a little
by [Club path](#club-path). *Rule of thumb: the face sets the start line.*

#### Spin

**Unit:** rpm

How fast the ball spins, in revolutions per minute. More [Spin loft](#spin-loft) and more speed give more spin. On a
driver, a strike low on the face adds spin, and a strike high on the face takes some away. Spin holds the ball up:
too much and it balloons and falls short, too little and it drops out of the air. More spin also means a steeper
landing and less roll.

#### Spin axis

**Unit:** ° · **Sign:** R = axis tilted right (the ball curves right), L = tilted left (curves left)

The tilt of the axis the ball spins around. At 0 the ball spins straight backwards and doesn't curve. The tilt
comes mostly from [Face to path](#face-to-path). With woods, a strike toward the toe tilts it toward a draw, and one
toward the heel toward a fade. This is the "gear effect". Spin axis decides [Curve](#curve).

#### Carry

**Unit:** yd

The distance the ball flies before it first lands. It comes from ball speed, launch and spin together. Carry is
the distance that matters most for clearing hazards and for choosing a club (see [Gapping](#gapping)).

#### Total

**Unit:** yd

Carry plus [Roll](#roll): how far the ball went before it stopped.

#### Roll

**Unit:** yd

How far the ball runs after landing: Total minus Carry. A steep [Descent angle](#descent-angle) and lots of spin
mean less roll. Firm or soft ground matters too, and the launch monitor can only estimate it.

#### Apex height

**Unit:** ft

The highest point of the flight. Higher launch, more spin and more ball speed make it higher. A higher apex
usually means a steeper landing.

#### Flight time

**Unit:** s

How long the ball is in the air, in seconds. It rises and falls with apex height.

#### Descent angle

**Unit:** °

How steeply the ball comes down. A steeper landing stops sooner, which helps approach shots hold a green. A
shallow landing rolls further.

#### Lateral

**Unit:** yd · **Sign:** R = landed right of the target line, L = landed left

How far right or left of the target line the ball landed. It is the start direction plus the [Curve](#curve).
The dispersion plots use it.

#### Curve

**Unit:** yd · **Sign:** R = curved right, L = curved left

How far the ball curved away from its start line by the time it landed. It comes from [Spin axis](#spin-axis).
For a right-handed golfer, a curve right is a fade (a big one is a slice), and a curve left is a draw (a big one
is a hook).

### Club

What the club did at impact.

#### Club speed

**Unit:** mph

How fast the club head is moving just before impact. More club speed gives more ball speed, if the strike is
good.

#### Smash factor

**Unit:** none

Ball speed divided by club speed: how well the strike turns club speed into ball speed. Off-centre strikes and a
large [Spin loft](#spin-loft) lower it. *Rule of thumb: about 1.50 is the most a driver can reach. Lofted clubs
sit lower.*

MyGolfViz reads smash factor from the file. If the file's smash factor doesn't match its ball speed divided by
its club speed (within 0.01), the shot gets a quality note.

#### Club path

**Unit:** ° · **Sign:** R = moving right of the target line (in-to-out), L = moving left (out-to-in)

The direction the club head is moving at impact. Path and face together decide the curve (see
[Face to path](#face-to-path)). The path also nudges the start direction a little.

#### Face to target

**Unit:** ° · **Sign:** R = face pointing right of the target line (open), L = pointing left (closed)

Where the face points at impact, against the target line. It sets most of the start direction
([Launch H](#launch-h)).

#### Face to path

**Unit:** ° · **Sign:** R = face open to the path (the ball curves right), L = closed to the path (curves left)

Where the face points compared with the direction the club is moving. It equals face to target minus club path.
It decides which way the ball curves and by how much, through [Spin axis](#spin-axis). *Rule of thumb: the face
sets the start line, and face to path sets the curve.* At 0 the ball flies straight along its start line.

If the file's face to path doesn't match its face to target minus club path (within 0.15°), the shot gets a
quality note.

#### Attack angle

**Unit:** ° · **Sign:** up = the club is moving upward at impact, down = moving downward

Whether the club is moving up or down as it meets the ball. Irons usually hit down. A driver off a tee often hits
up. Attack angle changes launch and spin. Hitting up with a driver gives higher launch and less spin. It also
shifts the path (see [H-plane](#h-plane)).

#### Dynamic loft

**Unit:** °

The loft on the face at the moment of impact. It differs from the club's printed loft: leaning the shaft toward the
target at impact takes loft off, and leaning it back adds loft. It sets most of [Launch V](#launch-v).

#### Spin loft

**Unit:** °

The angle between the way the face points and the way the club moves. Roughly, it is dynamic loft minus attack
angle. More spin loft gives more spin and a less efficient strike (a lower smash factor). MyGolfViz reads it from
the file.

#### Low point

**Unit:** in · **Sign:** ahead = the swing bottoms out after the ball, behind = before the ball

Where the club's arc reaches its lowest point, compared with the ball, in inches. For irons from the ground, a low
point ahead of the ball means the club is still moving down at impact, which is what you want. Behind the ball
risks hitting the ground before the ball (a fat shot). A driver off a tee often bottoms out behind the ball and hits up. Low point and
[Attack angle](#attack-angle) move together.

#### H-plane

**Unit:** ° · **Sign:** R = the swing arc points right of the target line, L = points left

The direction the swing arc points, seen from above. Club path is the H-plane plus the effect of the attack angle.
For a right-handed golfer, hitting down shifts the path right of the H-plane (more in-to-out), and hitting up
shifts it left.

#### V-plane

**Unit:** °

How steep the swing plane is, against the ground: higher is more upright, lower is flatter. On its own it changes
little in the ball's flight. It describes the shape of your swing.

### Impact

Where on the face the ball was struck, measured from the face centre.

#### Lateral impact

**Unit:** in · **Sign:** toe = toward the toe, heel = toward the heel

How far toward the toe or the heel the ball was struck. This is the same for every golfer. Strikes away from the
centre cost ball speed and smash factor. With woods they also tilt the spin axis: toe strikes tend to draw and
heel strikes tend to fade (see [Spin axis](#spin-axis)).

#### Vertical impact

**Unit:** in · **Sign:** high = above the face centre, low = below

How far above or below the face centre the ball was struck. On a driver, high strikes launch higher with less
spin, and low strikes launch lower with more spin. Strikes away from the centre cost ball speed.

### Environment

#### Altitude

**Unit:** ft

The height above sea level recorded with the shot. The air is thinner up high, so the ball flies further.
MyGolfViz shows the value but doesn't adjust any distance for it.

## The app's own numbers

These are the numbers MyGolfViz works out from your shots. Each one uses only the shots in view: your club and
file filters, and without excluded shots unless you choose **All shots**. A shot with no value for a
measurement is left out of that measurement's numbers, and "n 89 of 91" tells you how many shots had it.

### Averages and spread (SD)

- **Average.** The Overview tiles and the Clubs table show the mean: add up the values, then divide by the
  number of shots.
- **Spread (SD).** The "±" after an average is the standard deviation. It is the typical distance of a shot
  from the average. When shots scatter evenly around the average, about two shots in three fall within ± 1 SD.
  Smaller is more consistent. SD needs at least 2 shots.
- **Mean lateral is signed.** Lefts and rights cancel each other out. A mean lateral near 0 can hide a wide
  spread, so look at the Lateral SD too.

Other averages:
- **Shot Inspector, "Against session average".** The shot against the average of the same club's shots in the
  current view.
- **Face impact, "Session pattern".** The average strike and its spread (SD) across the club's shots that have
  impact data.
- **Backspin ≈ and Sidespin ≈.** Estimates split from total spin and spin axis. Backspin is spin × cos(axis) and
  sidespin is spin × sin(axis).

### Medians and bands

Progression and Gapping mostly use the **median**: the middle value once the shots are lined up from smallest
to largest. Half the shots are below it and half above, so one mishit doesn't drag it.

A **band** shows how wide the middle of your shots is:

- **P25–P75** is the middle half of your shots: a quarter are below the band and a quarter above.
- **P10–P90** is the middle 80%: a tenth are below the band and a tenth above.

A Progression tile's **Details** also lists **potential outliers**: shots further outside the P25–P75 band than
1.5 times its width. They need at least 4 shots. They are flagged, never removed.

### Dispersion ellipses

Each club gets an ellipse around its landing spots, once it has at least 3 shots that aren't all in a straight
line. The **cross** is the club's average landing spot.

- **1 SD** draws the ellipse from how carry and lateral vary, together and against each other. If your shots
  scattered like a bell curve in both directions, about 39% of them would land inside. The caption tells you how
  many actually did. (In two directions at once, a 1 SD ellipse holds 39%, not the two-thirds of one direction.)
- **Every shot** keeps the same shape but enlarges it until every shot is inside. It shows your widest miss.

If a club has too few shots, the plot says so. If its shots lie in a line, the Overview plot says "No ellipse: the
shots lie in a line." and the Progression tile says "Shots in a line: no ellipse".

### Carry and Total views

- **Carry** plots where each ball first landed: its lateral distance against its carry.
- **Total** plots the same lateral distance against total distance. Files report the lateral position only where
  the ball landed, not where it stopped. So this view is a mix of the two, not where the ball came to rest.

### Progression tiles

**Which sessions.** Sessions with the chosen club, numbered S1, S2, … oldest first. "Last 6" means the six most
recent sessions with that club (Club gapping is the exception, below). With **Stock shots only**, a session whose shots of that club are all excluded
still counts as one of the six, and shows no value.

**Metric tiles** (Carry, Spin, Club path, …):
- The line is each session's median, and the shaded band is P25–P75 or P10–P90.
- The headline is the latest session's median.
- The change line compares it with the previous session that has a value, for example "↓ −5.8 yd since S1". The
  sign is the plain difference, so for signed measurements minus means further left, down, heel or behind.

**Accuracy tiles** (Lateral (landing), Launch direction (H), Curve distance):
- **Distance from the line (median)** is how far off line you are, whichever side.
- **Bias (signed median)** is which side you tend to miss on.
- A target range on these tiles applies to the distance, so it can't be negative.

**Variation tiles** (Carry variation (SD), Direction variation (lateral SD)):
- Each session's SD. It needs at least 2 shots. Lower is more consistent.
- The change line adds "more consistent" or "less consistent".

**Target range.** The share of a session's shots inside the range you set, ends included.

**Special tiles:**
- **Mishit frequency**: the share of each session's shots you excluded. It always counts every shot, whatever
  the Shots switch says.
- **Speed & smash**: median club speed against median ball speed, and median smash factor.
- **Impact location**:
  - The headline is the average distance of your strikes from the face centre.
  - The heat map uses 0.5 in squares. Strikes beyond the grid are counted in its edge squares.
  - The heel is always on the left of this map, for every golfer.
- **Dispersion by session**: one ellipse per session. "W × D yd" is the ellipse's width and depth (2 SD each in 1
  SD mode), and "k of n inside" counts the shots inside it. **Overlaid** shows the latest 8 sessions at most.
- **Club gapping**: every club over the latest sessions of any club, not only sessions with the chosen club, as
  a median carry with a P25–P75 bar. A club *overlaps*
  the next when their bars overlap.

### Gaps and consistency

The Gapping page's columns, exactly:

- **Stock carry**: the median carry. **Total**: the median total.
- **Short – long and Left – right**: the club's average carry and average lateral, plus and minus the size of
  its ellipse, rounded to whole yards. In 1 SD mode that is the average ± 1 SD. These ranges are centred on the
  average, while Stock carry is the median, so the two can differ a little.
- **Gap to next**: this club's stock carry minus the next shorter club's.
  - **overlaps** when this club's short end is shorter than the next club's long end.
  - **hole** when the gap is at least 1.75 times your median gap. This needs 3 or more gaps.
- **Consistency**: a score from 0 to 100 for how tightly the club lands, distance and direction together. It
  needs 6 or more shots with both carry and lateral.
  - The spread is √(carry SD² + lateral SD²), as a percentage of stock carry.
  - A spread of 3% or less scores 100, and 15% or more scores 0, in a straight line between.
  - Example: a 150 yd 7 iron with a carry SD of 6 yd and a lateral SD of 8 yd has a spread of 10 yd. That is
    6.7% of its carry, which scores about 69.
  - The **±** shows how much the score could still move with this few shots. It shrinks as you hit more shots.
- **Shots**: the shots with a carry value. **few shots** under 5.

"Last 3 sessions" is counted per club: each club's own last three sessions with that club. With **Stock only**,
a session where all of that club's shots are excluded is skipped.

### What changed from A

Compare's table gives each shot's value and its difference from A (that shot minus A), with the unit.
- The difference has no R or L. A plus sign means further right, up, toward the toe, higher or further ahead
  than A.
- "n/a" means one of the two shots has no value.
- Rows are sorted by the biggest change, measured against how much that measurement usually varies. For example,
  8 yd of carry counts about as much as 400 rpm of spin, 3 mph of ball speed or 1.5° of face to path.

### Correlation (r and ρ)

Explore measures how two measurements move together across your shots. It uses only shots that have both.

- **r** (Pearson's correlation) runs from −1 to +1.
  - **+** means they rise together.
  - **−** means one falls as the other rises.
  - **0** means no straight-line link.
  - It needs at least 3 shots, and some spread in both measurements.
- **ρ** (Spearman's rho) asks the same question of the shots' ranks rather than their values. It catches a link
  that is steady but not a straight line, and one odd shot moves it less. If r and ρ differ a lot, one or two
  shots may be driving r.
- **The sentence** comes from the trend line through the dots. For example, "Each 1° of face to path further
  right goes with 3.6° of spin axis further right". The step (1°, 10 yd, …) is sized to the spread of X. When
  the line is flat, it says "almost no change".
- **Picked shots.** While shots are picked, every number describes only them.

**Correlation is not causation.** Two numbers moving together doesn't prove that one causes the other. Use
Explore to find what to look at, then check it in your swing.

### Correlation strength

The word after r comes from its size, whatever its sign:

| r (either sign) | Word |
|---|---|
| 0.7 or more | strong |
| 0.4 to under 0.7 | moderate |
| 0.2 to under 0.4 | weak |
| under 0.2 | none |

### Dependent pairs

Some pairs move together because the launch monitor works one out from the other, or because they are tied
physically. A strong r between them is expected, not a discovery. Explore tags them **dependent** and gives the
reason under the plot.

| Pair | Why they move together |
|---|---|
| Carry and Total | Total is carry plus roll |
| Roll and Total | Total is carry plus roll |
| Face to path and Face to target | Face to path is face to target minus club path |
| Face to path and Club path | Face to path is face to target minus club path |
| Smash factor and Ball speed | Smash factor is ball speed divided by club speed |
| Smash factor and Club speed | Smash factor is ball speed divided by club speed |
| Attack angle and Low point | The low point largely sets the attack angle |
| Dynamic loft and Spin loft | Spin loft is roughly dynamic loft minus attack angle |
| Flight time and Apex height | Higher shots stay in the air longer |
| Curve and Lateral | The curve is part of the lateral miss |

### Few shots

With only a few shots, every number can swing a long way on one swing. MyGolfViz warns you:

- **Under 5 shots:**
  - Progression draws a hollow point and says "few shots".
  - Gapping says "few shots".
  - Explore says "Few shots: read with care".
  - Matrix cells fade.
- **Minimums:**
  - An SD needs 2 shots.
  - An ellipse needs 3.
  - r needs 3.
  - Gapping's consistency score needs 6.

## Reading your numbers

Some common questions, and where to look.

**Why does my ball curve right?** (right-handed)
- Open [Explore](#explore) with the *Slice diagnosis* preset: face to path against spin axis.
- A strong r says face to path is what curves the ball. Which way depends on where the dots sit: if most are
  on the R side of [Face to path](#face-to-path), the face is open to the path, and several degrees R explains a
  slice.
- With a driver, also check [Lateral impact](#lateral-impact). Heel strikes add fade spin.

**Why does it start left or right of where I aim?**
- Use the *Start direction* preset, or the Direction matrix. [Launch H](#launch-h) follows
  [Face to target](#face-to-target) far more than [Club path](#club-path).
- If the ball starts right, the face was most likely pointing right at impact.

**Is my strike centred?**
- In the Shot Inspector, open **Face impact** with **Show session impacts** on. The session pattern gives your
  average strike and its spread.
- Over time, add Progression's **Impact location** tile. A falling "distance from face centre" means a more
  centred strike.
- [Smash factor](#smash-factor) usually rises when strikes get more central.

**Why does my ball balloon or drop out of the sky?**
- Use the Trajectory matrix. High [Spin](#spin) climbs and balloons, and low spin drops.
- Spin follows [Spin loft](#spin-loft) and where you strike the face vertically. Spin loft rises when you add
  loft at impact or hit down steeply, and more spin loft means more spin.

**Are my clubs evenly spaced?**
- Open [Gapping](#gapping) with **Stock only**. Look at **Gap to next**.
- **overlaps** means two clubs land in the same window, so one of them may be redundant. **hole** means a
  distance you can't cover well.
- Check **Shots** first: gaps from "few shots" clubs are rough.

**Am I getting more consistent?**
- In [Progression](#progression), watch **Carry variation (SD)** and **Direction variation (lateral SD)** fall,
  and the **Dispersion by session** ellipses shrink.
- Compare sessions with similar shot counts, since few shots make any number jumpy.

**Is this number good?** This manual explains what each number means, not what a good value is for your speed
and club. Compare yourself with yourself: Progression shows whether you are moving the right way.

## Your data

**Browser viewer.** Nothing is stored. Your files are read inside the tab, and closing or refreshing it ends the
analysis.

**Mac app.** Everything stays on your Mac, in `~/Library/Application Support/MyGolfViz`:

- the library (a database of your sessions, shots, exclusions and settings);
- a copy of every CSV file you imported, so the original is kept even if you delete yours. A copy is
  deleted as soon as no session uses it, when you remove its file or delete its session;
- `backups/`: a copy of the database, saved before any upgrade changes it;
- `logs/`: the app's logs, useful when something goes wrong.

The app menu has **Open Data Folder** and **Open Logs**. Installing a newer version keeps your data. Deleting a
session removes it from MyGolfViz but never touches the CSV files on your computer. Nothing is sent anywhere.

**Backing up.** Quit the app first, then copy the whole folder. While the app is open, recent changes may not
have reached the database file yet, so a copy made then can miss them.

Only one copy of the app can use the data folder at a time. Opening it again brings the open window forward.
Don't run `npm run local` while the app is open: they share the same folder.

## Limits

- **Files.**
  - MyGolfViz reads FlightScope Mevo Gen 2 CSV exports. The column names were checked against a few real
    exports, so other FlightScope models or app versions may need changes.
  - Other launch monitors' files usually won't load ("This does not look like a FlightScope export"). If one
    does, its columns may be read wrongly.
  - Files in metres or km/h are converted. The app shows yards, mph, feet and inches only.
- **Drawings are illustrations.**
  - The flight paths (side view, 3D flight, Compare) are drawn from the measurements, not tracked.
  - The club views use a generic head for each club type.
  - The spin ball is slowed down 50 times.
- **Total view.** It is a hybrid of where the ball landed and how far it went in total, not where it stopped.
- **No adjustments.** Distances aren't adjusted for altitude, temperature or indoor and outdoor play. The mode
  column is shown but not used.
- **Left-handed golfers.** R and L are never flipped.
- **Impact heat map.** Progression's impact heat map always shows the heel on the left. For a right-handed golfer
  that is the mirror image of the Shot Inspector's face view, which puts the toe on the left.
- **Mac app.**
  - Apple Silicon Macs only, not Windows or Intel Macs.
  - It isn't signed, so macOS asks you to allow it on first launch. See the [README](../README.md#install-and-first-launch).
- **Screens.**
  - Made for a computer screen; phones aren't supported.
  - Compare holds up to 4 shots.
  - Explore's plot shows one pair at a time.
- **Not there yet.**
  - Backup, restore or export screens (the data folder is yours to copy; see [Your data](#your-data)).
  - Syncing between computers.
  - Automatic mishit detection (a mishit is a shot you excluded).
