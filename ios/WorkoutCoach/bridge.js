'use strict';
/* Glue between the shared web code (session-engine.js, program.js, app.js,
 * copied from docs/ at build time) and the SwiftUI app. Swift calls
 * Bridge.* and reads JSON strings back. NativeStorage (getItem, setItem,
 * removeItem) is provided by Swift and backed by UserDefaults, so the
 * calendar and an in-progress session use the same keys and formats as the
 * website. No workout rules live here: they stay in the shared files. */
var Bridge = (function (root) {
  const SE = root.SessionEngine;
  const AP = root.AdultProgram;
  const App = root.AdultApp;
  const storage = root.NativeStorage;
  const WEEKDAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  let store = null;
  let engine = null;
  let notice = null;

  function saveStore() {
    try { storage.setItem(App.LS_KEY, JSON.stringify(store)); } catch (e) { notice = 'Progress could not be saved.'; }
  }
  function freshEngine() {
    return SE.create(AP.buildSession({ focus: store.lastFocus }), { storage: storage, key: App.SESSION_KEY });
  }
  function dayKey(d) {
    const p = n => String(n).padStart(2, '0');
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  }
  function week() {
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - now.getDay());
    const today = dayKey(now);
    const days = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
      const key = dayKey(d);
      const log = store.focusLog[key] || [];
      const last = log[log.length - 1];
      days.push({
        key: key, weekday: WEEKDAY_NAMES[i], day: d.getDate(), today: key === today, done: !!store.completions[key],
        mark: !store.completions[key] ? '' : (!last ? 'done' : (last === 'mix' ? 'Mix' : (AP.FOCUS_LABEL[last] || last))),
      });
    }
    return days;
  }
  function moveList(slots) {
    return SE.PHASES.map(phase => {
      const names = [];
      const times = {};
      slots.filter(s => s.phase === phase).forEach(s => {
        if (!times[s.name]) names.push(s.name);
        times[s.name] = (times[s.name] || 0) + 1;
      });
      return { phase: phase, moves: names.map(n => (times[n] > 1 ? n + ' ×' + times[n] : n)) };
    }).filter(g => g.moves.length);
  }
  /* Runs one engine call and logs the day when it finishes the session. */
  function run(fn) {
    const before = engine.getState().status;
    const changed = fn();
    if (before !== 'finished' && engine.getState().status === 'finished') {
      if (App.logFinished(store, engine.summary(), new Date(), App.focusFromEngine(engine)).logged) saveStore();
    }
    return !!changed;
  }

  return {
    boot: function () {
      let raw = null;
      try { raw = storage.getItem(App.LS_KEY); } catch (e) { raw = null; }
      const loaded = App.loadStoreFromRaw(raw);
      store = loaded.state;
      notice = loaded.notice;
      if (loaded.changed) saveStore();
      const saved = SE.load(storage, App.SESSION_KEY);
      engine = (saved && SE.fromState(saved, { storage: storage, key: App.SESSION_KEY })) || freshEngine();
      return true;
    },
    setFocus: function (focus) {
      store.lastFocus = AP.normalizeFocus(focus);
      saveStore();
      if (engine.getState().status === 'idle') engine = freshEngine();
      return store.lastFocus;
    },
    newPlan: function () {
      if (engine.getState().status === 'idle' || engine.getState().status === 'finished') engine = freshEngine();
      return true;
    },
    /* name: start, done, skip, skipRest, pause, resume, requestEnd,
     * cancelEnd, confirmEnd, tick. */
    act: function (name) {
      if (name === 'confirmEnd') {
        const ok = run(() => engine.confirmEnd());
        if (ok) engine = freshEngine();
        return ok;
      }
      if (typeof engine[name] !== 'function') return false;
      return run(() => engine[name]());
    },
    snapshot: function () {
      const s = engine.getState();
      return JSON.stringify({
        status: s.status,
        mode: engine.mode(),
        title: s.title,
        index: s.index,
        total: s.slots.length,
        doneCount: s.completedIds.length + s.skippedIds.length,
        current: engine.current(),
        next: engine.next(),
        remainingMs: engine.remainingMs(),
        elapsedMs: engine.elapsedMs(),
        estimateMinutes: Math.round(SE.estimateSeconds({ slots: s.slots, transitionSec: s.transitionSec }) / 60),
        phaseCounts: SE.phaseCounts(s.slots),
        moveList: moveList(s.slots),
        notes: s.notes,
        summary: s.status === 'finished' ? engine.summary() : null,
        focus: store.lastFocus,
        focusOptions: AP.FOCUS_OPTIONS,
        week: week(),
        notice: notice,
      });
    },
  };
})(globalThis);
