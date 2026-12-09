# Adaptive Workout Coach

[Open the app](https://jhanisusM.github.io/adaptive-workout-coach/)

**Five random kettlebell moves a day, a running clock, and a cycle
counter.** Press Start, do the moves back to back, tap +1 Cycle after each
round, and watch the minutes. Pure HTML, CSS, and JavaScript, plus an iPhone
app that runs the same code. No build step, no server, no accounts, no
tracking.

## Disclaimer

Adaptive Workout Coach is general fitness information, not medical advice,
diagnosis, or treatment, and it does not create a patient relationship of any kind.
Talk to your physician or physical therapist before starting, especially after
an injury, surgery, or time on crutches. Stop and get medical help if you have
sharp pain, your knee gives way or locks, or you have calf pain or swelling,
chest pain, or shortness of breath.

By using this app you accept that exercise carries a risk of injury and you do
so voluntarily and at your own risk. The app is provided "as is", without
warranty of any kind, and the authors are not liable for any injury, loss, or
damage arising from its use.

Stop and contact your clinician if you notice any of these:

- The knee gives way
- Locking or catching in the knee
- The knee is hot or markedly swollen
- Pain that wakes you at night
- Fever, or numbness or tingling
- Calf pain, swelling, warmth, or redness. This can be a blood clot. Shortness of breath or chest pain needs urgent care.

If something is wrong, stop and contact your clinician before you train again.

## The program

One kettlebell. Each day the app draws **5 random moves** from a list of
16 kettlebell moves (deadlift, swing, clean, goblet squat to a box, press,
floor press, windmill, bent-over row, one-arm row, renegade row, halo,
around the world, suitcase carry, curl, overhead triceps extension, and
pullover). One **cycle** is all 5 moves, back to back. The plan is
**4 cycles in about 30 minutes**.

- The draw is seeded by the date, so it stays the same all day. Shuffle
  draws a new set, until the first cycle is counted.
- Each move shows its reps per cycle and a short cue. Tap a move to open
  its demo, a short YouTube clip (most under 30 seconds), one at a time.
- The goblet squat goes to a box or bench so the knee bends only as far as
  is comfortable. There are no jumps or lunges.

These are starting points, not a personal prescription.

## How a workout runs

- The start screen has only **Start** and this week's calendar.
- After Start: a big **clock** that keeps running, the **cycle count**,
  and a large **+1 Cycle** button. Below are today's 5 moves.
- **Pause / Resume**, **Undo cycle**, **Shuffle moves** (before the first
  cycle), and **Finish** (with a confirm).
- The clock is worked out from timestamps, so it keeps counting while the
  page or the iPhone app is closed. Reloading brings back the same clock,
  cycles, and moves.
- Finishing with at least one cycle marks the day on the calendar and shows
  "Last workout: N cycles in M min" on the start screen. Finishing with no
  cycles saves nothing.
- The screen stays awake during a workout in the iPhone app.

## Run it

**Live:** https://jhanisusM.github.io/adaptive-workout-coach/
(deploys from the `docs/` folder on every push to `main`, usually live in
1 to 3 minutes).

**Locally:** serve the `docs/` folder with any static file server:

```bash
cd docs && python3 -m http.server 8000
```

then open http://localhost:8000.

## Tests

```bash
npm ci && npm test
```

That runs `node --test` on `test/`: the move list and the daily draw, the
save and the workout state (cycles, clock, pause, finish), and a jsdom page
test that clicks through a whole workout. jsdom is a dev dependency.
Nothing from `node_modules` is copied into `docs/`. GitHub Actions runs the
same on pull requests (`.github/workflows/test.yml`). The iPhone app has its
own XCTest suite (see `ios/README.md`).

## Project structure

```
adaptive-workout-coach/
├── docs/                   # The website (GitHub Pages)
│   ├── index.html          # Page shell, CSP
│   ├── program.js          # The 16 moves, demo links, and the daily draw
│   ├── app.js              # Save, cycles, clock, calendar, and the page
│   └── styles.css          # Colors and layout, light/dark aware
├── ios/                    # SwiftUI app; runs program.js and app.js
├── test/                   # node:test suites and fixtures (not served)
├── FEATURES.md             # Feature list and web test reference
├── llms.txt                # Plain-language summary for AI crawlers/bots
└── README.md
```

## Safety note

This is a workout companion, not medical advice. Train within a comfortable
range. Sharp pain is a stop sign: skip the move. Kettlebell: keep a firm
grip and clear the space around you before swings. If you train around an
injury or medical condition, follow your clinician's guidance; the app
supplements it, never replaces it.

## Privacy

No accounts, no analytics, no tracking, no personal data. Everything stays in
your browser: trained days, today's shuffle, and a workout in progress, all under
`awc-demo-v1`. If the browser refuses to save, the
page says so and the workout still runs. If a save cannot be read, the previous text is copied to a
`awc-demo-v1.bak-<timestamp>` key in this browser and the page says so. Only
the latest few backups are kept.

## License

The source is public on GitHub. All rights reserved. No license is granted
to copy or reuse this project.
