# Features

What the app does today: each day it draws 5 random kettlebell moves. Press
Start, do the moves back to back, tap +1 Cycle after each round, and watch
the clock. The plan is 4 cycles in about 30 minutes. The site in `docs/` is
static HTML, CSS, and JavaScript with no build step; the iPhone app in
`ios/` runs the same `program.js` and `app.js` in JavaScriptCore. Everything
is saved under `awc-demo-v1` (store version 8).

Status is one of: done, removed.

Run the tests with `npm ci && npm test` (dev-only; nothing from
`node_modules` is shipped to `docs/`).

## Where things live

- `docs/index.html`: page shell, CSP, referrer policy, calendar card, disclaimer footer.
- `docs/program.js`: the 16 moves (reps per cycle, cue, short demo link) and `dailyMoves(day, shuffles)`. `DAILY_MOVES = 5`, `CYCLES = 4`, `TARGET_MINUTES = 30`.
- `docs/app.js`: the save, `Workout` (start, addCycle, undoCycle, pause, resume, shuffle, finish), `view()` for both apps, and the web page.
- `docs/styles.css`: colors and layout.
- `ios/WorkoutCoach/bridge.js`: calls `AdultApp.Workout` and `AdultApp.view` for SwiftUI.
- `test/`: `program.test.js`, `store.test.js`, `page.test.js` (jsdom, drives the real page), fixtures.

How to test in a browser: serve `docs/` (`cd docs && python3 -m http.server 8000`)
and use the `data-testid` selectors below, not class names.

## Start screen

| Feature | Status | Location | Web test reference |
| --- | --- | --- | --- |
| Only Start and this week | done | `boot` / `render` | `session-root` has `data-status="idle"` and holds only `btn-start` (plus `last-workout` after a saved workout). No focus picker, plan text, or notes. No `iframe`. |
| Plan: My 4, Random 5, Pick | done | `AP.PRESET`, `AP.PLANS`, `planPicker` | `plan-preset` is the default: Goblet Squat to a Box, Plank, Kettlebell Hip Thrust, Overhead Goblet Squat (`plan-moves`). `plan-random` draws 5 a day and is the only plan with `btn-shuffle`. `plan-custom` shows `choice` checkboxes; `btn-start` is disabled with `pick-hint` until one is ticked. Kept in `settings`. iOS: `PlanPicker`. |
| Bell weight | done | `settings.weightLb`, `Workout.setWeight` | `weight-value` starts at 35 lb; `weight-down` / `weight-up` step 5 lb (0 to 200). Saved with the workout (`last.weightLb`) and shown under the clock (`clock-sub`). |
| Last workout line | done | `state.last` | After saving: `last-workout` reads "Last workout: N cycles in M min". |
| Mascot | done | `docs/mascot.svg`, `.mascot` | `mascot` is above the title on the start screen only: a navy kettlebell with a green `>_` prompt; the cursor blinks unless reduced motion is on. iOS: `Mascot` image in `StartView`. |
| Centered | done | `body[data-session=idle] .page` | The title, Start card, and week card sit in the middle of the screen, centered both ways. iOS: `StartView`. |
| Animated background | done | `body::before`, `glow-loop` | A 45-degree gradient whose light moves bottom-right, top-right, top-left, and back every 24 s. Off with reduced motion. iOS: `AnimatedBackground`, paused in the background. |
| History tab | done | `historyView`, `renderHistory` | `tab-history` shows `history`: `total-workouts`, `total-this-month`, `total-cycles`, `total-minutes`, and one `history-item` per saved workout (newest first: date, cycles, minutes, weight, moves). `history-empty` before the first one. `week-text` shows this week (Sun to Sat) as plain text; `btn-copy-week` copies it, `btn-share-week` opens the share sheet where the browser has one. `btn-export` downloads the data as JSON. Kept in `history` in the save, on this device only (up to 1000). Tabs hide during a workout. iOS: `HistoryView`. |
| This week calendar | done | `week()` | `week-grid` has 7 `calendar-day` cells; a saved workout marks today with a check. `cal-progress` counts the days. Hidden during a workout. |

## Running workout

| Feature | Status | Location | Web test reference |
| --- | --- | --- | --- |
| Today's 5 moves | done | `dailyMoves`, `todayMoves` | After `btn-start`: 5 `move` rows, all different, each with reps. The same 5 all day. |
| Shuffle | done | `Workout.shuffle` | `btn-shuffle` draws a new 5. Shown only until the first cycle is counted. The shuffle count is saved for the day. |
| Clock | done | `elapsedMs`, `fmtClock` | `clock` shows m:ss (h:mm:ss past an hour) from the saved start time, so it keeps running across reloads and while closed. |
| Cycle counter | done | `Workout.addCycle`, `undoCycle` | `btn-cycle` adds one to `cycle-count`; `btn-undo` takes one back, never below 0. Counting can go past 4. |
| Pause / Resume | done | `Workout.pause`, `resume` | `btn-pause` sets `data-status="paused"` and holds the clock; `btn-resume` continues. |
| Demo per move | done | `moveRow` | Tapping `move-toggle` opens that move's cue and one `demo-embed` iframe (`https://www.youtube-nocookie.com/embed/<id>?rel=0`, sandboxed, no autoplay). Opening another closes the first. |
| Finish with confirm | done | `Workout.finish` | `btn-finish` opens `finish-confirm`. With cycles: `btn-finish-yes` saves, marks the day `Kettlebell`, and returns to Start. With none: ends without saving. `btn-finish-no` keeps going. |
| Reset | done | `Workout.reset` | `btn-reset` opens `reset-confirm`; `btn-reset-yes` sets the clock and cycles to 0 and unpauses, same moves and weight, nothing saved; `btn-reset-no` keeps going. iOS: `arrow.counterclockwise` button in `RunView`. |
| Save failure notice | done | `app-notice` | When localStorage `setItem` throws, `app-notice` says the browser could not save; the workout keeps running. |
| Old saves | done | `migrate` | Saves from every earlier version keep their trained days and day marks, with no notice. Focus picks, phases, and guided sessions are dropped. Broken saves reset with `app-notice` and a backup key. |

## Removed

| Feature | Status | Notes |
| --- | --- | --- |
| Focus picker (Kettlebell, Mix, Upper, Lower, Arms, Knee) | removed | Replaced by the daily random draw. |
| Guided one-move-at-a-time session (session-engine.js, session-screens.js, session.css) | removed | Replaced by the clock and cycle counter. |
| Dumbbell, band, and knee-recovery moves | removed | Kettlebell only. |
| Start-screen plan summary, move list, and safety notes | removed | The start screen is just Start. |
