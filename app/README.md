# One Open Showing

Before posting showtimes, check one film at one Washington theater for one release week. The app tests the timing of open captions (OC), which put dialogue and sounds on the screen for the entire audience.

**Run it.** Open index.html in a recent desktop Chrome browser. Keep the assets directory next to it. No installation, account, API key or server is needed. The external links in the planner go to the statute and the Seattle source. All schedules, code and fonts are local.

## Compare a move with an addition

[Open the audience desk](community.html). Twelve invented replies show why a move can increase the total and still leave three previous matches without captions. Select Keep both times, compare the weekly results, change Pilot costs, then preview the notice. Try the Guest form to add a response. Load planner file accepts a saved week. Save for planner returns the proposed week to the editor.

[Read the business and community pilot](Pilot.html) or [run the private service and command line tools](Service.html). The optional service uses Node.js and SQLite. The file demo works without either.

## Try a Saturday request

[Open the Seattle rehearsal](index.html#seattle). A cinema listing supplied 18 starts and a two-hour runtime. We invented the room, release week, caption choices and guest. The guest can arrive at 6 PM Saturday and needs to leave by 10 PM. Choose the tick next to Saturday at 7:45 PM. The film ends at 9:45 PM.

Change Leaves by to 9:30 PM. All seven replacement times still satisfy the timing rule. None works for the guest. Try a 9:45 PM departure to see the exact boundary. The theater can apply a timing change separately, even if it misses a request. Cancel leaves all choices intact.

When a fix adds one OC label, Check a guest’s availability compares the proposed new time and any alternatives with the same removal and number of changes. A check mark means the entire film fits. The guest check excludes existing promises and other unchanged screenings from the comparison. It uses one arrival day, quarter-hour inputs and a departure up to 8 AM the next day. A film starting after midnight can match if it is in the loaded week. Enter the times the guest can be inside the theater. Travel and trailers need to be accounted for separately. This is a planning preference, distinct from the statutory check.

Guest hours stay out of the schedule file and staff sheet. Applying the Seattle example preserves Wednesday and keeps the 18 starts unchanged. Its saved JSON carries a rehearsal flag so that the copy button stays hidden when staff reopen or edit the exercise. The flag is an editable reminder in the file.

## Try to break the plan

- In Opening Friday, both shows last 120 minutes. Friday at 5:30 PM is promised. The second show starts at 7 PM, half an hour before the first one ends.
- Turn off the second Friday OC label. Turn on Monday at 7 PM. The overlap disappears. Neither of the two selected starts falls in the opening weekend window.
- Choose Reset, Preview a fix, then Apply to draft. Friday stays at 5:30 PM. Saturday at 2 PM gets the second label. Review listings shows the changes and the two OC lines.
- Choose Two promises. Both Friday screenings are fixed. The planner keeps both and suggests a third captioned show on Saturday.
- Choose Week three. A Tuesday evening can now count on its own. Move the start to exactly 5:59 PM in Edit schedule and review the boundary warning with that screening marked OC.

## Use a different schedule

Check the assumptions in Timing rules before entering a schedule. Use local time. Enter the release date (for example May 8, 2026), week, start times such as 7 PM or 7:15 PM, one shared occupied length in minutes and up to 100 shows. Available and Draft OC are editable. Fixed off and Promised OC are locked on the board. Only the editor changes the underlying times and promises. Using an edited schedule starts a fresh comparison. Editing the week moves the same rows to the new dates.

Select Staff sheet to print a hold or review sheet, or download the current plan as JSON. Return through Edit schedule, Open saved file, then Use schedule. Import validates the plan and treats it as a new baseline. Files contain the current selection, without undo history or signatures. A reload loses unsaved edits. Any OC start on an exact statutory boundary puts the entire listing on hold, even when a different pair meets the timing target. If clipboard permission is denied, select the text in the report. Nothing is published by this app.

## Try the sample files

Open [Seven schedules](Examples.html) to see the logic run against the same timing engine. The architecture and decision flow appear below the examples. Choose Save example, then load the file in the planner. The examples folder also contains the seven JSON files. All times and films in these examples are synthetic.

Each JSON file stores one title, a release date in ISO format, a week number, the occupied length in minutes and a list of shows. Each show has a day offset from the start of the selected release week, a start time in minutes from local midnight, a room number and two Boolean fields. The first day has offset zero. The oc field selects captions and fixed prevents a board change. An OC row that is fixed represents a promise. A fixed row without OC represents a screening that cannot be changed.

The benchmark and planner use the same engine. The expected selections for each example were specified separately. The examples test real file import and export. The larger independent search below checks the ranking logic on a separate grid.

## What the engine does

    Example, form or JSON
            ↓
    Week.inspect validates local dates, rooms, times and locks
            ↓
    Sort starts, check overlaps, mark qualifying starts
            ↓
    Find a counting pair or single
            ├─ already fits → review draft OC listings
            ├─ possible edit → preview → apply → check again
            └─ no allowed edit → hold for manual review

index.html and style.css own the interface. app.js renders each decision and handles input, review, undo and export. engine.js runs the same calculations in a browser or in Node. A date is a local calendar label. UTC arithmetic keeps day names stable on computers outside Washington.

For weeks one and two the engine tries each qualifying start with every separate show of the same film. From week three it tries each qualifying single. Two shows touching at the end and start share zero minutes. Overlapping shows in one room are rejected. For different rooms, the chosen pair must have no time in common. Other overlapping OC listings can remain visible and are flagged. Staff should check complex overlap chains and impracticability exceptions.

Candidates that require a fixed-off show or a start on an exact statutory endpoint are discarded. Add any missing labels and release at most that many editable OC labels outside the candidate. This preserves or increases the number of captioned shows. Rank by increase in OC count, then by number of changes. The first candidate in time and room order is the default among equal scores. There is no attendance or profit forecast. Mark any show that must stay captioned as promised. The preview is a proposal for staff, never a change to a ticketing platform.

## Repeat the tests

Open a terminal in the tests folder. With a current Node.js version, run `node engine.cjs`. Adding `--csv` regenerates [the results](tests/matrix.csv). No third-party test package is needed for this check.

The test covers every minute of seven days for three weeks and compares the planner with an independent search over all 32 selections for each of 3,072 input states. The latter uses one synthetic five-show grid with four possible statuses per row in three release weeks. In week one, 672 of 1,024 drafts already fit, 89 can keep the same OC count, 184 need more and 79 cannot be repaired under their locks. These are constructed test cases. Their proportions say nothing about the frequency of issues at real theaters.

For the optional UI checks, use Chrome and a locally resolvable Playwright package. From the tests folder, run `node ui.cjs` or pass a standalone HTML path as the last argument. The suite exercises six widths, keyboard controls, invalid input, file export and import, printing layout and both clipboard outcomes using a test double. Run `node examples.cjs` in the same folder to check the seven example downloads against the files in the package, load them into the planner, apply any available suggestion and verify the exported schedule. Run `node seattle.cjs` from the tests folder for an independent count of the possible starts and keyboard tests of alternative selection, cancellation and undo. Run `node motion.cjs` to check keyboard focus, repeated input, caption transfers and film changes with and without reduced motion. A passing run does not establish full browser or accessibility conformance.

Run `node guest.cjs` for the guest check. A separate reference turns each Seattle candidate into eight quarter-hour slots and checks whether every slot is available. The test compares this with the app’s minute arithmetic across 54,096 possible guest windows. There are seven arrival days and 96 possible arrival times per day. Each departure is later than arrival and no later than 8 AM the next day. The suite also tests a film with uneven minute boundaries, a change of day, editing the rehearsal and a saved file round trip.

Read [the source notes, scope and credits](SOURCES.md) before using the result. This prototype has not been validated by an operator, audience panel or attorney.
