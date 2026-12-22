'use strict';
/* Glue between the shared web code (program.js and app.js, copied from
 * docs/ at build time) and the SwiftUI app. Swift calls Bridge.* and reads
 * JSON strings back. NativeStorage (getItem, setItem, removeItem) is
 * provided by Swift and backed by UserDefaults, so the calendar and a
 * workout in progress use the same key and format as the website. No
 * workout rules live here: they stay in the shared files. */
var Bridge = (function (root) {
  const App = root.AdultApp;
  const storage = root.NativeStorage;
  let store = null;
  let notice = null;

  function saveStore() {
    try { storage.setItem(App.LS_KEY, JSON.stringify(store)); } catch (e) { notice = 'Progress could not be saved.'; }
  }

  return {
    boot: function () {
      let raw = null;
      try { raw = storage.getItem(App.LS_KEY); } catch (e) { raw = null; }
      const loaded = App.loadStoreFromRaw(raw);
      store = loaded.state;
      notice = loaded.notice;
      if (loaded.changed) saveStore();
      return true;
    },
    /* name: start, addCycle, undoCycle, pause, resume, shuffle, finish,
     * or a setting with its value: setPlan, toggleMove, setWeight. */
    act: function (name, arg) {
      const fn = App.Workout[name];
      if (typeof fn !== 'function') return false;
      const result = fn(store, Date.now(), arg);
      const changed = name === 'finish' ? result.changed : !!result;
      if (changed) saveStore();
      return changed;
    },
    /* The saved workouts as JSON, for Share. */
    exportData: function () {
      return App.exportData(store, Date.now());
    },
    snapshot: function () {
      const v = App.view(store, Date.now());
      v.notice = notice;
      return JSON.stringify(v);
    },
  };
})(globalThis);
