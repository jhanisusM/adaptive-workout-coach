'use strict';
/* The save, the cycle counter, the clock, and the calendar. */
const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const App = require(path.join(__dirname, '..', 'docs', 'app.js'));
const AP = require(path.join(__dirname, '..', 'docs', 'program.js'));
const OLD = require(path.join(__dirname, 'fixtures', 'old-saves.json'));

const T0 = new Date(2026, 11, 8, 18, 0).getTime();
const MIN = 60000;
const SETTINGS = { plan: 'preset', custom: [], weightLb: 35 };
/* A store on the random plan, for the draw and shuffle tests. */
function randomStore() {
  const s = App.defaultStore();
  App.Workout.setPlan(s, T0, 'random');
  return s;
}

test('older saves keep their trained days and drop everything else quietly', () => {
  Object.keys(OLD).forEach(name => {
    const r = App.loadStoreFromRaw(JSON.stringify(OLD[name]));
    assert.strictEqual(r.notice, null, name);
    assert.deepStrictEqual(r.state, { version: 8, completions: OLD[name].completions, focusLog: {}, shuffle: null, run: null, last: null, settings: SETTINGS, history: [] }, name);
  });
  const v7 = App.loadStoreFromRaw(JSON.stringify({ version: 7, lastFocus: 'Complex', completions: { '2026-11-10': true }, focusLog: { '2026-11-10': ['Arms', 'Kettlebell'], '2026-11-12': ['mix'] } }));
  assert.strictEqual(v7.notice, null);
  assert.deepStrictEqual(v7.state.focusLog, { '2026-11-10': ['Arms', 'Kettlebell'], '2026-11-12': ['mix'] }, 'old marks are kept');
  assert.strictEqual(v7.state.run, null);
});

test('a current save round-trips unchanged, including a workout in progress', () => {
  const s = randomStore();
  App.Workout.setWeight(s, T0, 40);
  App.Workout.shuffle(s, T0);
  App.Workout.start(s, T0);
  App.Workout.addCycle(s);
  const again = App.loadStoreFromRaw(JSON.stringify(s));
  assert.deepStrictEqual(again, { state: s, changed: false, notice: null });
});

test('broken JSON resets with the reset notice; bad days give the soft notice; a bad run is dropped', () => {
  ['{nope', '[]', '7', 'null'].forEach(raw => assert.strictEqual(App.loadStoreFromRaw(raw).notice, App.NOTICE_CORRUPT, raw));
  const r = App.loadStoreFromRaw(JSON.stringify({ version: 3, completions: { '2026-11-03': true, 'nope': true } }));
  assert.strictEqual(r.notice, App.NOTICE_PARTIAL);
  assert.deepStrictEqual(r.state.completions, { '2026-11-03': true });
  const badRun = App.loadStoreFromRaw(JSON.stringify({ version: 8, completions: {}, focusLog: {}, run: { day: '2026-12-08', moves: ['nope'], startedAt: 5, cycles: 1 } }));
  assert.strictEqual(badRun.state.run, null);
  assert.deepStrictEqual(App.loadStoreFromRaw(null), { state: App.defaultStore(), changed: false, notice: null });
});

test('today\'s moves come from the date; shuffle draws again and is kept for the day', () => {
  const s = randomStore();
  const first = App.todayMoves(s, T0);
  assert.deepStrictEqual(first, AP.dailyMoves('2026-12-08', 0));
  assert.deepStrictEqual(App.todayMoves(s, T0 + 3 * 3600000), first, 'same all day');
  assert.ok(App.Workout.shuffle(s, T0));
  const second = App.todayMoves(s, T0);
  assert.notDeepStrictEqual(second, first);
  assert.deepStrictEqual(s.shuffle, { day: '2026-12-08', n: 1 });
  assert.deepStrictEqual(App.todayMoves(s, T0 + 24 * 3600000), AP.dailyMoves('2026-12-09', 0), 'a new day starts fresh');
});

test('the clock runs from Start, keeps going while closed, and stops while paused', () => {
  const s = App.defaultStore();
  assert.ok(App.Workout.start(s, T0));
  assert.strictEqual(App.Workout.start(s, T0 + 1), false, 'one workout at a time');
  assert.strictEqual(App.elapsedMs(s.run, T0 + 12 * MIN), 12 * MIN);
  /* A reload (or reopening the app) later still shows the full time. */
  const reloaded = App.loadStoreFromRaw(JSON.stringify(s)).state;
  assert.strictEqual(App.view(reloaded, T0 + 20 * MIN).elapsedMs, 20 * MIN);
  App.Workout.pause(s, T0 + 20 * MIN);
  assert.strictEqual(App.view(s, T0 + 30 * MIN).status, 'paused');
  assert.strictEqual(App.elapsedMs(s.run, T0 + 30 * MIN), 20 * MIN);
  App.Workout.resume(s, T0 + 30 * MIN);
  assert.strictEqual(App.elapsedMs(s.run, T0 + 35 * MIN), 25 * MIN);
  assert.strictEqual(App.fmtClock(25 * MIN + 7000), '25:07');
  assert.strictEqual(App.fmtClock(61 * MIN), '1:01:00');
});

test('cycles count up and down; shuffle is allowed only before the first cycle', () => {
  const s = randomStore();
  App.Workout.start(s, T0);
  const moves = s.run.moves.slice();
  assert.ok(App.Workout.shuffle(s, T0 + 1000));
  assert.notDeepStrictEqual(s.run.moves, moves);
  App.Workout.addCycle(s);
  App.Workout.addCycle(s);
  assert.strictEqual(App.view(s, T0).cycles, 2);
  assert.strictEqual(App.Workout.shuffle(s, T0), false);
  assert.strictEqual(App.view(s, T0).canShuffle, false);
  App.Workout.undoCycle(s);
  assert.strictEqual(s.run.cycles, 1);
  App.Workout.undoCycle(s);
  assert.strictEqual(App.Workout.undoCycle(s), false, 'never below zero');
  for (let i = 0; i < 6; i++) App.Workout.addCycle(s);
  assert.strictEqual(s.run.cycles, 6, 'counting goes past the goal of 4');
});

test('finishing with cycles marks the day and keeps a summary; with none, nothing is logged', () => {
  const s = App.defaultStore();
  App.Workout.start(s, T0);
  assert.deepStrictEqual(App.Workout.finish(s, T0 + 5 * MIN), { changed: true, logged: false });
  assert.deepStrictEqual(s.completions, {});
  App.Workout.start(s, T0 + 10 * MIN);
  for (let i = 0; i < 4; i++) App.Workout.addCycle(s);
  const done = App.Workout.finish(s, T0 + 41 * MIN);
  assert.deepStrictEqual(done, { changed: true, logged: true, day: '2026-12-08', cycles: 4, minutes: 31, weightLb: 35 });
  assert.deepStrictEqual(s.completions, { '2026-12-08': true });
  assert.deepStrictEqual(s.focusLog, { '2026-12-08': ['Kettlebell'] });
  assert.deepStrictEqual(s.last, { day: '2026-12-08', cycles: 4, minutes: 31, weightLb: 35 });
  assert.strictEqual(s.run, null);
  const v = App.view(s, T0 + 42 * MIN);
  assert.strictEqual(v.status, 'idle');
  assert.strictEqual(v.trainedThisWeek, 1);
  assert.strictEqual(v.week.find(d => d.today).mark, 'Kettlebell');
});

test('a workout started before midnight is logged on the day it started', () => {
  const s = App.defaultStore();
  const late = new Date(2026, 11, 8, 23, 50).getTime();
  App.Workout.start(s, late);
  App.Workout.addCycle(s);
  App.Workout.finish(s, late + 30 * MIN);
  assert.deepStrictEqual(Object.keys(s.completions), ['2026-12-08']);
});

test('plan, picked moves and weight: kept in the save, checked on load, locked during a workout', () => {
  const s = App.defaultStore();
  assert.deepStrictEqual(s.settings, SETTINGS);
  assert.deepStrictEqual(App.todayMoves(s, T0), AP.PRESET);
  assert.strictEqual(App.Workout.shuffle(s, T0), false, 'the preset does not shuffle');
  assert.strictEqual(App.Workout.setPlan(s, T0, 'nope'), false);
  assert.ok(App.Workout.setPlan(s, T0, 'custom'));
  assert.strictEqual(App.Workout.start(s, T0), false, 'nothing picked yet');
  assert.strictEqual(App.view(s, T0).canStart, false);
  App.Workout.toggleMove(s, T0, 'kettlebell-plank');
  assert.strictEqual(App.Workout.toggleMove(s, T0, 'nope'), false);
  assert.strictEqual(App.Workout.setWeight(s, T0, -5), false);
  assert.strictEqual(App.Workout.setWeight(s, T0, AP.MAX_WEIGHT_LB + 5), false);
  assert.ok(App.Workout.setWeight(s, T0, 50));
  assert.ok(App.Workout.start(s, T0));
  assert.deepStrictEqual([s.run.moves, s.run.plan, s.run.weightLb], [['kettlebell-plank'], 'custom', 50]);
  assert.strictEqual(App.Workout.setPlan(s, T0, 'preset'), false, 'locked while running');
  assert.strictEqual(App.Workout.setWeight(s, T0, 20), false, 'locked while running');
  const loaded = App.loadStoreFromRaw(JSON.stringify({ version: 8, completions: {}, focusLog: {},
    settings: { plan: 'custom', custom: ['kettlebell-halo', 'nope', 'kettlebell-halo'], weightLb: 'heavy' } }));
  assert.strictEqual(loaded.notice, null);
  assert.deepStrictEqual(loaded.state.settings, { plan: 'custom', custom: ['kettlebell-halo'], weightLb: 35 });
  const oldRun = App.loadStoreFromRaw(JSON.stringify({ version: 8, completions: {}, focusLog: {},
    run: { day: '2026-12-08', moves: ['kettlebell-halo'], startedAt: T0, cycles: 0 } })).state.run;
  assert.deepStrictEqual([oldRun.plan, oldRun.weightLb], ['random', null], 'a run from before plans still loads');
});

test('each saved workout goes into the history on this device; bad entries are dropped on load', () => {
  const s = App.defaultStore();
  App.Workout.start(s, T0);
  App.Workout.finish(s, T0 + MIN);
  assert.deepStrictEqual(s.history, [], 'no cycles, nothing saved');
  App.Workout.start(s, T0);
  App.Workout.addCycle(s);
  App.Workout.addCycle(s);
  App.Workout.finish(s, T0 + 20 * MIN);
  App.Workout.setWeight(s, T0, 40);
  App.Workout.start(s, T0 + 24 * 3600000);
  App.Workout.addCycle(s);
  App.Workout.finish(s, T0 + 24 * 3600000 + 10 * MIN);
  assert.deepStrictEqual(s.history[0], { day: '2026-12-08', startedAt: T0, cycles: 2, minutes: 20, weightLb: 35, plan: 'preset', moves: AP.PRESET });
  const h = App.view(s, T0 + 25 * 3600000).history;
  assert.deepStrictEqual([h.workouts, h.thisMonth, h.totalCycles, h.totalMinutes], [2, 2, 3, 30]);
  assert.deepStrictEqual(h.items.map(i => [i.label, i.weightLb]), [['Wed, Dec 9, 2026', 40], ['Tue, Dec 8, 2026', 35]], 'newest first');
  assert.deepStrictEqual(h.items[1].moves, ['Goblet Squat to a Box', 'Plank', 'Kettlebell Hip Thrust', 'Overhead Goblet Squat']);
  const again = App.loadStoreFromRaw(JSON.stringify(Object.assign({}, s, { history: s.history.concat([{ day: 'nope' }, 5, { day: '2026-12-10', startedAt: T0, cycles: 1, minutes: 3, moves: ['gone', 'kettlebell-halo'] }]) })));
  assert.strictEqual(again.notice, null);
  assert.strictEqual(again.state.history.length, 3);
  assert.deepStrictEqual(again.state.history[2], { day: '2026-12-10', startedAt: T0, cycles: 1, minutes: 3, weightLb: null, plan: 'random', moves: ['kettlebell-halo'] });
  const data = JSON.parse(App.exportData(s, T0));
  assert.strictEqual(data.workouts.length, 2);
  assert.deepStrictEqual(data.trainedDays, ['2026-12-08', '2026-12-09']);
  assert.strictEqual(data.workouts[0].moves[1], 'Plank');
});

test('this week as plain text: Sunday to Saturday, totals, then each workout with its moves', () => {
  const s = App.defaultStore();
  assert.strictEqual(App.weekText(s, T0), 'Bell Tolls · week of Sun, Dec 6, 2026\nNo workouts saved this week.');
  App.Workout.start(s, T0 - 9 * 24 * 3600000);
  App.Workout.addCycle(s);
  App.Workout.finish(s, T0 - 9 * 24 * 3600000 + 5 * MIN);
  App.Workout.start(s, T0);
  for (let i = 0; i < 3; i++) App.Workout.addCycle(s);
  App.Workout.finish(s, T0 + 25 * MIN);
  assert.strictEqual(App.weekText(s, T0), [
    'Bell Tolls · week of Sun, Dec 6, 2026',
    '1 workout · 3 cycles · 25 min',
    '',
    'Tue, Dec 8: 3 cycles, 25 min, 35 lb',
    '  Goblet Squat to a Box, Plank, Kettlebell Hip Thrust, Overhead Goblet Squat',
  ].join('\n'), 'last week is left out');
  assert.strictEqual(App.view(s, T0).history.weekText, App.weekText(s, T0));
});
