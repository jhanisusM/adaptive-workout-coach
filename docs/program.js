'use strict';
/* Bell Tolls program: one kettlebell, a random pick of moves
 * for the day, done in cycles.
 *
 * Three plans: PRESET (the person's own four, the default), a random
 * draw, or moves they pick themselves. The random plan gets DAILY_MOVES
 * moves drawn at random from MOVES. The draw is
 * seeded by the date, so it stays the same all day (and on every device
 * that shares the save); a shuffle draws again. One cycle is every move
 * once, back to back. The plan is CYCLES cycles in about TARGET_MINUTES,
 * but the person counts cycles themselves and the clock keeps running.
 *
 * url is a short YouTube demo (a Short or a clip of about a minute),
 * checked to exist and allow embedding. */
(function (root) {
  const DAILY_MOVES = 5;
  const CYCLES = 4;
  const TARGET_MINUTES = 30;
  /* The bell weight, in pounds: a default and the stepper's range. */
  const DEFAULT_WEIGHT_LB = 35;
  const WEIGHT_STEP_LB = 5;
  const MAX_WEIGHT_LB = 200;

  /* reps: what one cycle asks for. kneeLoad marks the moves that bend the
   * knee under load; they say to keep a comfortable depth. */
  const MOVES = [
    { id: 'kettlebell-deadlift', name: 'Kettlebell Deadlift', reps: '10 reps',
      cue: 'Bell between the feet, hips back, flat back, stand tall and squeeze.',
      url: 'https://www.youtube.com/watch?v=l6gDwf3xC6s' },
    { id: 'kettlebell-swing', name: 'Two-Hand Swing', reps: '15 swings',
      cue: 'Hike the bell back, snap the hips forward, arms only guide it to chest height.',
      url: 'https://www.youtube.com/watch?v=1cVT3ee9mgU' },
    { id: 'kettlebell-clean', name: 'Kettlebell Clean', reps: '5 each side',
      cue: 'Keep the bell close and let it land softly in the rack. No banging the wrist.',
      url: 'https://www.youtube.com/watch?v=xQb9Tc3iQpI' },
    { id: 'kettlebell-goblet-squat', name: 'Goblet Squat to a Box', reps: '8 reps', kneeLoad: true,
      cue: 'Bell at the chest, sit back to a box or bench, stand up tall. Comfortable depth only.',
      url: 'https://www.youtube.com/watch?v=uzjfcTvgpoc' },
    { id: 'kettlebell-press', name: 'Single-Arm Press', reps: '6 each arm',
      cue: 'Bell in the rack, ribs down, glutes tight, press straight up.',
      url: 'https://www.youtube.com/watch?v=gjr-QAdsq4o' },
    { id: 'kettlebell-floor-press', name: 'Kettlebell Floor Press', reps: '8 each arm',
      cue: 'Lie down, elbow about 45 degrees, press up, lower until the arm touches the floor.',
      url: 'https://www.youtube.com/watch?v=P_ijh09h23s' },
    { id: 'kettlebell-windmill', name: 'Kettlebell Windmill', reps: '5 each side',
      cue: 'Bell locked out overhead, eyes on the bell, push the hip out, slide the free hand down the leg.',
      url: 'https://www.youtube.com/watch?v=ITSmgn_BQgY' },
    { id: 'kettlebell-bent-over-row', name: 'Bent-Over Row', reps: '10 reps',
      cue: 'Hinge with a flat back, pull the bell to the belly, lower slowly.',
      url: 'https://www.youtube.com/watch?v=vjM-TVScoao' },
    { id: 'one-arm-kettlebell-row', name: 'One-Arm Row', reps: '8 each side',
      cue: 'Staggered stance, flat back, elbow toward the hip, no twist.',
      url: 'https://www.youtube.com/watch?v=l5qelXL5nfs' },
    { id: 'kettlebell-renegade-row', name: 'Renegade Row', reps: '5 each side',
      cue: 'High plank, hand on the bell, feet wide, row without twisting the hips. Knees down is fine.',
      url: 'https://www.youtube.com/watch?v=SUqsBTSldyk' },
    { id: 'kettlebell-halo', name: 'Kettlebell Halo', reps: '5 each direction',
      cue: 'Bell upside down by the horns, circle the head close, ribs down.',
      url: 'https://www.youtube.com/watch?v=wJcmanVh5EE' },
    { id: 'kettlebell-around-the-world', name: 'Around the World', reps: '8 each direction',
      cue: 'Pass the bell around the waist, hips still.',
      url: 'https://www.youtube.com/watch?v=Go3ep5bsKEs' },
    { id: 'kettlebell-suitcase-carry', name: 'Suitcase Carry', reps: '30 sec each side',
      cue: 'Bell in one hand, stand tall, do not lean, slow steps.',
      url: 'https://www.youtube.com/watch?v=3RKKnZhhelE' },
    { id: 'kettlebell-curl', name: 'Kettlebell Curl', reps: '10 reps',
      cue: 'Elbows at the sides, no swing, lower slowly.',
      url: 'https://www.youtube.com/watch?v=Z8KoDsB2fxM' },
    { id: 'kettlebell-triceps-extension', name: 'Overhead Triceps Extension', reps: '10 reps',
      cue: 'Bell by the horns behind the head, elbows forward, ribs down.',
      url: 'https://www.youtube.com/watch?v=qS5q6FgddTI' },
    { id: 'kettlebell-plank', name: 'Plank', reps: '30 sec',
      cue: 'Elbows under the shoulders, squeeze the glutes, ribs down, one straight line from head to heels.',
      url: 'https://www.youtube.com/watch?v=mwlp75MS6Rg' },
    { id: 'kettlebell-thruster', name: 'Kettlebell Thruster', reps: '8 reps', kneeLoad: true,
      cue: 'Bell in the rack at the chest, squat down, then drive up and press it overhead in one move.',
      url: 'https://www.youtube.com/watch?v=LJhBaMR0QNM' },
    { id: 'kettlebell-hip-thrust', name: 'Kettlebell Hip Thrust', reps: '10 reps',
      cue: 'Upper back on a bench, bell held on the hips, feet flat, drive the hips up until knees, hips and shoulders line up.',
      url: 'https://www.youtube.com/watch?v=k03vaBAL-GA' },
    { id: 'kettlebell-overhead-squat', name: 'Overhead Goblet Squat', reps: '6 reps', kneeLoad: true,
      cue: 'Hold the bell by the horns overhead with both arms straight, ribs down, squat only as deep as the arms stay up.',
      url: 'https://www.youtube.com/watch?v=W0xSZ9e3Ju8' },
    { id: 'kettlebell-pullover', name: 'Kettlebell Pullover', reps: '8 reps',
      cue: 'Bell by the horns, arms long, take it back overhead with soft elbows, then pull it back over the chest.',
      url: 'https://www.youtube.com/watch?v=C9WHRsKJQ9k' },
  ];

  /* The plans the start screen offers. PRESET is the person's routine. */
  const PRESET = ['kettlebell-goblet-squat', 'kettlebell-plank', 'kettlebell-hip-thrust', 'kettlebell-overhead-squat'];
  const PLANS = [
    { id: 'preset', name: 'My 4' },
    { id: 'random', name: 'Random ' + DAILY_MOVES },
    { id: 'custom', name: 'Pick' },
  ];
  const DEFAULT_PLAN = 'preset';

  /* Labels for days logged by earlier versions of the app. */
  const LOG_LABEL = {
    Kettlebell: 'Kettlebell', mix: 'Mix', Upper: 'Upper body', Lower: 'Lower body', Arms: 'Arms', Knee: 'Knee recovery',
  };

  const BY_ID = new Map(MOVES.map(m => [m.id, m]));

  /* A small seeded generator, so a day's draw is the same everywhere. */
  function seeded(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let x = a;
      x = Math.imul(x ^ (x >>> 15), x | 1);
      x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
      return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
    };
  }
  function hash(text) {
    let h = 2166136261;
    for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
    return h >>> 0;
  }

  /* The day's moves: `count` distinct ids. `shuffles` counts redraws. */
  function dailyMoves(dayKey, shuffles, count) {
    const rand = seeded(hash(String(dayKey) + '#' + (shuffles || 0)));
    const pool = MOVES.map(m => m.id);
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      const tmp = pool[i];
      pool[i] = pool[j];
      pool[j] = tmp;
    }
    return pool.slice(0, count || DAILY_MOVES);
  }

  /* What a screen shows for one move. */
  function moveView(id) {
    const m = BY_ID.get(id);
    if (!m) return null;
    return { id: m.id, name: m.name, reps: m.reps, cue: m.cue, demoUrl: m.url, kneeLoad: m.kneeLoad === true };
  }

  const AdultProgram = {
    DAILY_MOVES: DAILY_MOVES,
    CYCLES: CYCLES,
    TARGET_MINUTES: TARGET_MINUTES,
    DEFAULT_WEIGHT_LB: DEFAULT_WEIGHT_LB,
    WEIGHT_STEP_LB: WEIGHT_STEP_LB,
    MAX_WEIGHT_LB: MAX_WEIGHT_LB,
    PRESET: PRESET,
    PLANS: PLANS,
    DEFAULT_PLAN: DEFAULT_PLAN,
    MOVES: MOVES,
    LOG_LABEL: LOG_LABEL,
    byId: id => BY_ID.get(id) || null,
    dailyMoves: dailyMoves,
    moveView: moveView,
    seeded: seeded,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = AdultProgram;
  else root.AdultProgram = AdultProgram;
})(typeof window !== 'undefined' ? window : globalThis);
