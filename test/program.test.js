'use strict';
/* The move list and the daily draw. */
const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const AP = require(path.join(__dirname, '..', 'docs', 'program.js'));

test('the plan is 5 moves a day, 4 cycles, about 30 minutes', () => {
  assert.strictEqual(AP.DAILY_MOVES, 5);
  assert.strictEqual(AP.CYCLES, 4);
  assert.strictEqual(AP.TARGET_MINUTES, 30);
});

test('every move is a kettlebell move with reps, a cue, and a short YouTube demo', () => {
  assert.ok(AP.MOVES.length >= 12);
  const ids = new Set();
  const videos = new Set();
  AP.MOVES.forEach(m => {
    assert.ok(!ids.has(m.id), 'unique id ' + m.id);
    ids.add(m.id);
    assert.ok(m.name && m.reps && m.cue, m.id);
    assert.match(m.url, /^https:\/\/www\.youtube\.com\/watch\?v=[\w-]{11}$/, m.id);
    assert.ok(!videos.has(m.url), 'one demo per move ' + m.id);
    videos.add(m.url);
    assert.doesNotMatch(m.name + ' ' + m.cue, /jump|hop|plyo|lunge|pistol|dumbbell|band/i, m.id);
  });
  ['kettlebell-deadlift', 'kettlebell-swing', 'kettlebell-halo', 'kettlebell-windmill', 'kettlebell-renegade-row', 'kettlebell-clean', 'kettlebell-pullover']
    .forEach(id => assert.ok(AP.byId(id), id));
  assert.match(AP.byId('kettlebell-halo').url, /wJcmanVh5EE/);
});

test('a day draws 5 different moves, the same ones every time that day', () => {
  for (let d = 1; d <= 28; d++) {
    const day = '2026-12-' + String(d).padStart(2, '0');
    const a = AP.dailyMoves(day, 0);
    assert.strictEqual(a.length, 5);
    assert.strictEqual(new Set(a).size, 5, day);
    a.forEach(id => assert.ok(AP.byId(id), id));
    assert.deepStrictEqual(AP.dailyMoves(day, 0), a, 'stable for ' + day);
  }
});

test('different days and shuffles draw different sets, and every move comes up', () => {
  const seen = new Set();
  const sets = new Set();
  for (let d = 0; d < 60; d++) {
    const day = new Date(2026, 11, 1 + d);
    const key = day.getFullYear() + '-' + String(day.getMonth() + 1).padStart(2, '0') + '-' + String(day.getDate()).padStart(2, '0');
    const ids = AP.dailyMoves(key, 0);
    ids.forEach(id => seen.add(id));
    sets.add(ids.slice().sort().join());
  }
  assert.strictEqual(seen.size, AP.MOVES.length, 'every move shows up within two months');
  assert.ok(sets.size > 50, 'days rarely repeat: ' + sets.size);
  assert.notDeepStrictEqual(AP.dailyMoves('2026-12-08', 1), AP.dailyMoves('2026-12-08', 0));
});

test('moveView gives the screen fields; unknown ids give null', () => {
  const v = AP.moveView('kettlebell-goblet-squat');
  assert.deepStrictEqual(Object.keys(v).sort(), ['cue', 'demoUrl', 'id', 'kneeLoad', 'name', 'reps']);
  assert.strictEqual(v.kneeLoad, true);
  assert.match(v.cue, /box/);
  assert.strictEqual(AP.moveView('nope'), null);
});

test('the preset is the four moves: goblet squat, plank, hip thrust, overhead goblet squat', () => {
  assert.deepStrictEqual(AP.PRESET.map(id => AP.byId(id).name), ['Goblet Squat to a Box', 'Plank', 'Kettlebell Hip Thrust', 'Overhead Goblet Squat']);
  assert.deepStrictEqual(AP.PLANS.map(p => p.id), ['preset', 'random', 'custom']);
  assert.strictEqual(AP.DEFAULT_PLAN, 'preset');
  assert.strictEqual(AP.DEFAULT_WEIGHT_LB, 35);
});
