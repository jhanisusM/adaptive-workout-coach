'use strict';
/* Bell Tolls: today's kettlebell moves, a running clock, and a
 * cycle counter.
 *
 * Everything is kept in one save under awc-demo-v1: the trained-days
 * calendar, today's shuffle count, and the workout in progress. The clock
 * is worked out from timestamps, so it keeps running while the page or
 * the iPhone app is closed. The iPhone app runs this same file (see
 * ios/WorkoutCoach/bridge.js); only boot() is web-only.
 * Load order: program.js, app.js. */
(function (root) {
  const AP = root.AdultProgram || (typeof require === 'function' ? require('./program.js') : null);

  const LS_KEY = 'awc-demo-v1';
  /* Version 8: one random set of moves a day, counted in cycles. */
  const STORE_VERSION = 8;
  const BACKUP_KEEP = 3;
  const LOG_ID = 'Kettlebell';
  const NOTICE_CORRUPT = 'Saved data could not be read, so the calendar was reset to a fresh start.';
  const NOTICE_PARTIAL = 'Some saved days could not be read and were dropped. The rest of your calendar was kept.';
  const BACKUP_NOTICE = 'A backup of your previous save was stored in this browser.';
  const NOTICE_SAVE_FAILED = 'This browser could not save your progress. Your workout still runs, but it may not be kept.';
  const WEEKDAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  /* Saved workouts kept on this device; the oldest drop off past this. */
  const HISTORY_KEEP = 1000;

  /* ---------- dates ---------- */
  function dayKey(d) {
    const p = n => String(n).padStart(2, '0');
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  }
  function parseDay(key) {
    const parts = key.split('-').map(Number);
    return new Date(parts[0], parts[1] - 1, parts[2]);
  }
  function isDayKey(key) {
    if (typeof key !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(key)) return false;
    return dayKey(parseDay(key)) === key;
  }
  function isPlainObject(value) {
    if (value === null || typeof value !== 'object' || Array.isArray(value)) return false;
    const proto = Object.getPrototypeOf(value);
    return proto === Object.prototype || proto === null;
  }
  const isTime = n => typeof n === 'number' && Number.isFinite(n) && n >= 0;
  const isCount = n => Number.isInteger(n) && n >= 0;

  /* ---------- store ---------- */
  function defaultStore() {
    return { version: STORE_VERSION, completions: {}, focusLog: {}, shuffle: null, run: null, last: null, settings: defaultSettings(), history: [] };
  }
  function defaultSettings() {
    return { plan: AP.DEFAULT_PLAN, custom: [], weightLb: AP.DEFAULT_WEIGHT_LB };
  }
  const isPlan = id => AP.PLANS.some(p => p.id === id);
  const isWeight = n => Number.isInteger(n) && n >= 0 && n <= AP.MAX_WEIGHT_LB;

  /* The plan, the picked moves, and the bell weight. Kept from any version;
   * anything unreadable falls back to the defaults quietly. */
  function sanitizeSettings(raw) {
    const out = defaultSettings();
    if (!isPlainObject(raw)) return out;
    if (isPlan(raw.plan)) out.plan = raw.plan;
    if (Array.isArray(raw.custom)) out.custom = raw.custom.filter((id, i, all) => AP.byId(id) && all.indexOf(id) === i);
    if (isWeight(raw.weightLb)) out.weightLb = raw.weightLb;
    return out;
  }

  function sanitizeCompletions(raw, present) {
    if (!present) return { value: {}, repaired: false };
    if (!isPlainObject(raw)) return { value: {}, repaired: true };
    const out = {};
    let repaired = false;
    Object.keys(raw).forEach(key => {
      if (!raw[key]) return;
      if (!isDayKey(key)) { repaired = true; return; }
      out[key] = true;
    });
    return { value: out, repaired: repaired };
  }

  /* Day marks from every version are kept (Kettlebell, Mix, Upper, ...). */
  function sanitizeFocusLog(raw, present) {
    if (!present) return { value: {}, repaired: false };
    if (!isPlainObject(raw)) return { value: {}, repaired: true };
    const out = {};
    let repaired = false;
    Object.keys(raw).forEach(key => {
      if (!isDayKey(key)) { repaired = true; return; }
      const list = Array.isArray(raw[key]) ? raw[key] : [raw[key]];
      const kept = list.filter(item => typeof item === 'string' && /^[A-Za-z]{1,20}$/.test(item));
      if (kept.length !== list.length) repaired = true;
      if (kept.length) out[key] = kept;
    });
    return { value: out, repaired: repaired };
  }

  function sanitizeShuffle(raw) {
    return isPlainObject(raw) && isDayKey(raw.day) && isCount(raw.n) ? { day: raw.day, n: raw.n } : null;
  }

  /* A workout in progress. Anything malformed is dropped quietly. */
  function sanitizeRun(raw) {
    if (!isPlainObject(raw) || !isDayKey(raw.day) || !Array.isArray(raw.moves)) return null;
    const moves = raw.moves.filter(id => AP.byId(id));
    if (!moves.length || !isTime(raw.startedAt) || !isCount(raw.cycles)) return null;
    return {
      day: raw.day,
      moves: moves,
      startedAt: raw.startedAt,
      cycles: raw.cycles,
      pausedAt: isTime(raw.pausedAt) ? raw.pausedAt : null,
      pausedMs: isTime(raw.pausedMs) ? raw.pausedMs : 0,
      plan: isPlan(raw.plan) ? raw.plan : 'random',
      weightLb: isWeight(raw.weightLb) ? raw.weightLb : null,
    };
  }

  /* Saved workouts, oldest first. Bad entries are dropped quietly; moves
   * the app no longer has are left out of an entry but the entry stays. */
  function sanitizeHistory(raw) {
    if (!Array.isArray(raw)) return [];
    return raw.filter(e => isPlainObject(e) && isDayKey(e.day) && isTime(e.startedAt) && isCount(e.cycles) && isCount(e.minutes))
      .map(e => ({
        day: e.day, startedAt: e.startedAt, cycles: e.cycles, minutes: e.minutes,
        weightLb: isWeight(e.weightLb) ? e.weightLb : null,
        plan: isPlan(e.plan) ? e.plan : 'random',
        moves: Array.isArray(e.moves) ? e.moves.filter(id => AP.byId(id)) : [],
      }))
      .slice(-HISTORY_KEEP);
  }

  function sanitizeLast(raw) {
    return isPlainObject(raw) && isCount(raw.cycles) && isCount(raw.minutes) && isDayKey(raw.day)
      ? { day: raw.day, cycles: raw.cycles, minutes: raw.minutes, weightLb: isWeight(raw.weightLb) ? raw.weightLb : null } : null;
  }

  /* Loads any earlier save. Trained days and their marks carry over; the
   * old focus picks, phases, and guided sessions are dropped quietly. Only
   * malformed trained days or a broken day log give the partial notice. */
  function migrate(raw) {
    if (!isPlainObject(raw)) return { state: defaultStore(), changed: true, notice: NOTICE_CORRUPT };
    const has = key => Object.prototype.hasOwnProperty.call(raw, key);
    const completions = sanitizeCompletions(raw.completions, has('completions'));
    const focusLog = sanitizeFocusLog(raw.focusLog, has('focusLog'));
    const current = raw.version === STORE_VERSION;
    const state = {
      version: STORE_VERSION,
      completions: completions.value,
      focusLog: focusLog.value,
      shuffle: current ? sanitizeShuffle(raw.shuffle) : null,
      run: current ? sanitizeRun(raw.run) : null,
      last: current ? sanitizeLast(raw.last) : null,
      settings: sanitizeSettings(raw.settings),
      history: sanitizeHistory(raw.history),
    };
    const repaired = completions.repaired || focusLog.repaired;
    return { state: state, changed: JSON.stringify(state) !== JSON.stringify(raw), notice: repaired ? NOTICE_PARTIAL : null };
  }

  function loadStoreFromRaw(rawString) {
    if (rawString == null || rawString === '') return { state: defaultStore(), changed: false, notice: null };
    let parsed;
    try { parsed = JSON.parse(rawString); } catch (e) {
      return { state: defaultStore(), changed: true, notice: NOTICE_CORRUPT };
    }
    return migrate(parsed);
  }

  function backupKeys(storage) {
    const prefix = LS_KEY + '.bak-';
    const keys = [];
    for (let i = 0; i < storage.length; i++) {
      const key = storage.key(i);
      if (typeof key === 'string' && key.indexOf(prefix) === 0 && Number.isFinite(Number(key.slice(prefix.length)))) keys.push(key);
    }
    return keys.sort((a, b) => Number(b.slice(prefix.length)) - Number(a.slice(prefix.length)));
  }
  function backupRaw(storage, rawString, now) {
    storage.setItem(LS_KEY + '.bak-' + now, rawString);
    backupKeys(storage).slice(BACKUP_KEEP).forEach(k => storage.removeItem(k));
  }

  /* ---------- the workout ---------- */
  function shufflesFor(state, day) { return state.shuffle && state.shuffle.day === day ? state.shuffle.n : 0; }

  /* Today's moves: the workout's own while one runs, else the plan's:
   * the preset, the picked moves, or today's random draw. */
  function todayMoves(state, now) {
    if (state.run) return state.run.moves.slice();
    const settings = state.settings;
    if (settings.plan === 'preset') return AP.PRESET.slice();
    if (settings.plan === 'custom') return settings.custom.slice();
    const day = dayKey(new Date(now));
    return AP.dailyMoves(day, shufflesFor(state, day));
  }
  function canShuffle(state) {
    if (state.run) return state.run.plan === 'random' && state.run.cycles === 0;
    return state.settings.plan === 'random';
  }

  function elapsedMs(run, now) {
    if (!run) return 0;
    const end = run.pausedAt != null ? run.pausedAt : now;
    return Math.max(0, end - run.startedAt - run.pausedMs);
  }

  /* Each returns true when it changed the state, so the host saves. */
  const Workout = {
    /* A new draw for today. Allowed before the first cycle is counted. */
    shuffle(state, now) {
      if (!canShuffle(state)) return false;
      const day = dayKey(new Date(now));
      state.shuffle = { day: day, n: shufflesFor(state, day) + 1 };
      if (state.run) state.run.moves = AP.dailyMoves(day, state.shuffle.n);
      return true;
    },
    start(state, now) {
      if (state.run) return false;
      const moves = todayMoves(state, now);
      if (!moves.length) return false;
      state.run = { day: dayKey(new Date(now)), moves: moves, startedAt: now, cycles: 0, pausedAt: null, pausedMs: 0,
        plan: state.settings.plan, weightLb: state.settings.weightLb };
      return true;
    },
    /* Start-screen settings; not while a workout runs. */
    setPlan(state, now, plan) {
      if (state.run || !isPlan(plan) || state.settings.plan === plan) return false;
      state.settings.plan = plan;
      return true;
    },
    toggleMove(state, now, id) {
      if (state.run || !AP.byId(id)) return false;
      const list = state.settings.custom;
      const at = list.indexOf(id);
      if (at === -1) list.push(id); else list.splice(at, 1);
      return true;
    },
    setWeight(state, now, lb) {
      const next = Math.round(Number(lb));
      if (state.run || !isWeight(next) || next === state.settings.weightLb) return false;
      state.settings.weightLb = next;
      return true;
    },
    addCycle(state) {
      if (!state.run) return false;
      state.run.cycles += 1;
      return true;
    },
    undoCycle(state) {
      if (!state.run || state.run.cycles < 1) return false;
      state.run.cycles -= 1;
      return true;
    },
    pause(state, now) {
      if (!state.run || state.run.pausedAt != null) return false;
      state.run.pausedAt = now;
      return true;
    },
    resume(state, now) {
      if (!state.run || state.run.pausedAt == null) return false;
      state.run.pausedMs += Math.max(0, now - state.run.pausedAt);
      state.run.pausedAt = null;
      return true;
    },
    /* Starts the clock and the cycle count over, keeping the same moves
     * and weight. Nothing is logged. */
    reset(state, now) {
      const run = state.run;
      if (!run) return false;
      run.startedAt = now;
      run.cycles = 0;
      run.pausedAt = null;
      run.pausedMs = 0;
      return true;
    },
    /* Ends the workout. With at least one cycle it marks the day it
     * started on; with none, nothing is logged. */
    finish(state, now) {
      const run = state.run;
      if (!run) return { changed: false, logged: false };
      state.run = null;
      if (run.cycles < 1) return { changed: true, logged: false };
      const minutes = Math.round(elapsedMs(run, now) / 60000);
      state.completions[run.day] = true;
      if (!state.focusLog[run.day]) state.focusLog[run.day] = [];
      state.focusLog[run.day].push(LOG_ID);
      state.last = { day: run.day, cycles: run.cycles, minutes: minutes, weightLb: run.weightLb };
      state.history.push({ day: run.day, startedAt: run.startedAt, cycles: run.cycles, minutes: minutes,
        weightLb: run.weightLb, plan: run.plan, moves: run.moves.slice() });
      if (state.history.length > HISTORY_KEEP) state.history.splice(0, state.history.length - HISTORY_KEEP);
      return { changed: true, logged: true, day: run.day, cycles: run.cycles, minutes: minutes, weightLb: run.weightLb };
    },
  };

  function dayMark(state, key) {
    const list = state.focusLog[key] || [];
    const id = list[list.length - 1];
    return id ? (AP.LOG_LABEL[id] || id) : 'done';
  }

  function week(state, now) {
    const today = new Date(now);
    const start = new Date(today.getFullYear(), today.getMonth(), today.getDate() - today.getDay());
    const todayKey = dayKey(today);
    const days = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
      const key = dayKey(d);
      const done = !!state.completions[key];
      days.push({ key: key, weekday: WEEKDAY_NAMES[i], day: d.getDate(), today: key === todayKey, done: done, mark: done ? dayMark(state, key) : '' });
    }
    return days;
  }

  /* The history screen: totals and the saved workouts, newest first. */
  function historyView(state, now) {
    const list = state.history;
    const month = dayKey(new Date(now)).slice(0, 7);
    const sum = key => list.reduce((n, e) => n + e[key], 0);
    return {
      workouts: list.length,
      totalCycles: sum('cycles'),
      totalMinutes: sum('minutes'),
      thisMonth: list.filter(e => e.day.slice(0, 7) === month).length,
      weekText: weekText(state, now),
      items: list.map((e, i) => {
        const d = parseDay(e.day);
        return {
          id: i + '-' + e.startedAt,
          day: e.day,
          label: WEEKDAY_NAMES[d.getDay()] + ', ' + MONTH_NAMES[d.getMonth()] + ' ' + d.getDate() + ', ' + d.getFullYear(),
          cycles: e.cycles, minutes: e.minutes, weightLb: e.weightLb,
          moves: e.moves.map(id => AP.byId(id).name),
        };
      }).reverse(),
    };
  }

  /* This week (Sunday to Saturday, like the calendar) as plain text to
   * copy or share: built on the device, nothing is sent anywhere. */
  function weekText(state, now) {
    const today = new Date(now);
    const start = new Date(today.getFullYear(), today.getMonth(), today.getDate() - today.getDay());
    const first = dayKey(start);
    const last = dayKey(new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6));
    const label = d => WEEKDAY_NAMES[d.getDay()] + ', ' + MONTH_NAMES[d.getMonth()] + ' ' + d.getDate();
    const list = state.history.filter(e => e.day >= first && e.day <= last);
    const lines = ['Bell Tolls · week of ' + label(start) + ', ' + start.getFullYear()];
    if (!list.length) return lines.concat(['No workouts saved this week.']).join('\n');
    const cycles = list.reduce((n, e) => n + e.cycles, 0);
    const minutes = list.reduce((n, e) => n + e.minutes, 0);
    lines.push(list.length + (list.length === 1 ? ' workout' : ' workouts') + ' · ' + cycles + (cycles === 1 ? ' cycle' : ' cycles') + ' · ' + minutes + ' min', '');
    list.forEach(e => {
      lines.push(label(parseDay(e.day)) + ': ' + e.cycles + (e.cycles === 1 ? ' cycle' : ' cycles') + ', ' + e.minutes + ' min' + (e.weightLb != null ? ', ' + e.weightLb + ' lb' : ''));
      if (e.moves.length) lines.push('  ' + e.moves.map(id => AP.byId(id).name).join(', '));
    });
    return lines.join('\n');
  }

  /* The person's own data as a JSON file to keep: nothing leaves the
   * device unless they choose to save or share it. */
  function exportData(state, now) {
    return JSON.stringify({
      app: 'Bell Tolls', exportedAt: new Date(now).toISOString(),
      workouts: state.history.map(e => Object.assign({}, e, { moves: e.moves.map(id => AP.byId(id).name) })),
      trainedDays: Object.keys(state.completions).sort(),
      settings: state.settings,
    }, null, 2);
  }

  /* Everything a screen needs, for the web page and the iPhone app. */
  function view(state, now) {
    const run = state.run;
    const days = week(state, now);
    const moves = todayMoves(state, now);
    const settings = state.settings;
    return {
      status: !run ? 'idle' : (run.pausedAt != null ? 'paused' : 'running'),
      moves: moves.map(AP.moveView),
      plan: run ? run.plan : settings.plan,
      plans: AP.PLANS.map(p => ({ id: p.id, name: p.name, selected: p.id === settings.plan })),
      choices: AP.MOVES.map(m => ({ id: m.id, name: m.name, picked: settings.custom.indexOf(m.id) !== -1 })),
      weightLb: run ? run.weightLb : settings.weightLb,
      weightStep: AP.WEIGHT_STEP_LB,
      canStart: !run && moves.length > 0,
      cycles: run ? run.cycles : 0,
      cycleGoal: AP.CYCLES,
      targetMinutes: AP.TARGET_MINUTES,
      canShuffle: canShuffle(state),
      startedAt: run ? run.startedAt : null,
      pausedAt: run ? run.pausedAt : null,
      pausedMs: run ? run.pausedMs : 0,
      elapsedMs: elapsedMs(run, now),
      last: state.last,
      week: days,
      trainedThisWeek: days.filter(d => d.done).length,
      history: historyView(state, now),
    };
  }

  /* h:mm:ss past an hour, else m:ss. */
  function fmtClock(ms) {
    const s = Math.max(0, Math.floor((ms || 0) / 1000));
    const p = n => String(n).padStart(2, '0');
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    return h ? h + ':' + p(m) + ':' + p(s % 60) : m + ':' + p(s % 60);
  }

  function youtubeId(url) {
    const m = /^https:\/\/www\.youtube\.com\/watch\?v=([A-Za-z0-9_-]{11})$/.exec(String(url || ''));
    return m ? m[1] : '';
  }

  /* ---------- page ---------- */
  function boot(doc) {
    const win = doc.defaultView;
    const now = () => win.Date.now();
    /* Reading localStorage itself throws when the browser blocks storage;
     * every use below is guarded, so null just means nothing is kept. */
    let storage = null;
    try { storage = win.localStorage; } catch (e) { storage = null; }
    const $ = id => doc.getElementById(id);
    let raw = null;
    try { raw = storage.getItem(LS_KEY); } catch (e) { raw = null; }
    const loaded = loadStoreFromRaw(raw);
    const store = loaded.state;
    const notices = [];
    let openDemo = '';
    let confirming = false;   /* false, 'finish' or 'reset' */
    let screen = 'today';

    function showNotice(text) {
      if (notices.indexOf(text) === -1) notices.push(text);
      $('appNotice').textContent = notices.join(' ');
      $('appNotice').hidden = false;
    }
    function save() {
      try { storage.setItem(LS_KEY, JSON.stringify(store)); return true; } catch (e) {
        showNotice(NOTICE_SAVE_FAILED);
        return false;
      }
    }
    if (loaded.notice) {
      let backedUp = false;
      try { backupRaw(storage, raw, Date.now()); backedUp = true; } catch (e) { backedUp = false; }
      showNotice(loaded.notice + (backedUp ? ' ' + BACKUP_NOTICE : ''));
    }
    if (loaded.changed) save();

    function el(tag, attrs, children) {
      const node = doc.createElement(tag);
      Object.keys(attrs || {}).forEach(k => {
        if (k === 'text') node.textContent = attrs[k];
        else if (k === 'onclick') node.addEventListener('click', attrs[k]);
        else node.setAttribute(k, attrs[k]);
      });
      (children || []).forEach(c => node.appendChild(c));
      return node;
    }
    function act(fn) {
      if (fn()) save();
      render();
    }

    function renderCalendar(v) {
      const grid = $('weekGrid');
      grid.textContent = '';
      v.week.forEach(d => {
        grid.appendChild(el('div', { class: 'day' + (d.today ? ' today' : '') + (d.done ? ' done' : ''), 'data-testid': 'calendar-day' }, [
          el('span', { class: 'dow', text: d.weekday }),
          el('span', { class: 'dnum', text: String(d.day) }),
          el('span', { class: 'dmark', text: d.done ? '✓' : '' }),
        ]));
      });
      $('calProgress').textContent = v.trainedThisWeek === 1 ? '1 day trained this week' : v.trainedThisWeek + ' days trained this week';
    }

    function moveRow(m) {
      const id = youtubeId(m.demoUrl);
      const open = openDemo === m.id && id;
      const row = el('li', { class: 'move' + (open ? ' open' : ''), 'data-testid': 'move' }, [
        el('button', { type: 'button', class: 'move-head', 'aria-expanded': open ? 'true' : 'false', 'data-testid': 'move-toggle',
          onclick: () => { openDemo = openDemo === m.id ? '' : m.id; render(); } }, [
          el('span', { class: 'move-name', text: m.name }),
          el('span', { class: 'move-reps', text: m.reps }),
          el('span', { class: 'move-play', 'aria-hidden': 'true', text: open ? '▾' : '▶' }),
        ]),
      ]);
      if (open) {
        row.appendChild(el('p', { class: 'move-cue', text: m.cue }));
        row.appendChild(el('div', { class: 'video-frame' }, [el('iframe', {
          src: 'https://www.youtube-nocookie.com/embed/' + id + '?rel=0',
          title: m.name + ' demo',
          'data-testid': 'demo-embed',
          sandbox: 'allow-scripts allow-same-origin allow-presentation',
          referrerpolicy: 'strict-origin-when-cross-origin',
          allow: 'encrypted-media; picture-in-picture; fullscreen',
        })]));
      }
      return row;
    }

    /* The start screen's plan: My 4, Random 5, or Pick, then the moves
     * (a checklist for Pick) and the bell weight. */
    function planPicker(v) {
      const tabs = el('div', { class: 'plan-tabs', role: 'radiogroup', 'aria-label': 'Plan', 'data-testid': 'plan-tabs' },
        v.plans.map(p => el('button', { type: 'button', role: 'radio', class: 'plan-tab', 'aria-checked': p.selected ? 'true' : 'false',
          'data-testid': 'plan-' + p.id, text: p.name, onclick: () => act(() => Workout.setPlan(store, now(), p.id)) })));
      let list;
      if (v.plan === 'custom') {
        list = el('ul', { class: 'choices', 'data-testid': 'choices' }, v.choices.map(c => {
          const box = el('input', { type: 'checkbox', 'data-testid': 'choice', value: c.id });
          box.checked = c.picked;
          box.addEventListener('change', () => act(() => Workout.toggleMove(store, now(), c.id)));
          return el('li', {}, [el('label', {}, [box, el('span', { text: c.name })])]);
        }));
      } else {
        list = el('ol', { class: 'plan-moves muted small', 'data-testid': 'plan-moves' }, v.moves.map(m => el('li', { text: m.name })));
      }
      const hint = v.canStart ? null : el('p', { class: 'muted small', 'data-testid': 'pick-hint', text: 'Pick at least one move to start.' });
      const weight = el('div', { class: 'weight', 'data-testid': 'weight' }, [
        el('span', { class: 'muted', text: 'Bell' }),
        el('button', { type: 'button', class: 'btn secondary step', 'aria-label': 'Lighter', 'data-testid': 'weight-down', text: '−',
          onclick: () => act(() => Workout.setWeight(store, now(), v.weightLb - v.weightStep)) }),
        el('span', { class: 'weight-value', 'data-testid': 'weight-value', 'aria-live': 'polite', text: v.weightLb + ' lb' }),
        el('button', { type: 'button', class: 'btn secondary step', 'aria-label': 'Heavier', 'data-testid': 'weight-up', text: '+',
          onclick: () => act(() => Workout.setWeight(store, now(), v.weightLb + v.weightStep)) }),
      ]);
      return el('div', { class: 'plan', 'data-testid': 'plan' }, [tabs, list, hint, weight].filter(Boolean));
    }

    function renderHistory(h) {
      const totals = $('historyTotals');
      totals.textContent = '';
      [['Workouts', h.workouts], ['This month', h.thisMonth], ['Cycles', h.totalCycles], ['Minutes', h.totalMinutes]].forEach(([label, n]) => {
        totals.appendChild(el('div', {}, [el('dt', { class: 'muted small', text: label }), el('dd', { 'data-testid': 'total-' + label.toLowerCase().replace(' ', '-'), text: String(n) })]));
      });
      const list = $('historyList');
      list.textContent = '';
      h.items.forEach(item => {
        const facts = item.cycles + (item.cycles === 1 ? ' cycle' : ' cycles') + ' · ' + item.minutes + ' min' + (item.weightLb != null ? ' · ' + item.weightLb + ' lb' : '');
        list.appendChild(el('li', { 'data-testid': 'history-item' }, [
          el('p', { class: 'history-head' }, [el('strong', { text: item.label }), el('span', { class: 'muted', text: facts })]),
          el('p', { class: 'muted small', text: item.moves.join(', ') }),
        ]));
      });
      $('historyEmpty').hidden = h.items.length > 0;
      $('weekText').value = h.weekText;
      $('shareWeekBtn').hidden = typeof win.navigator.share !== 'function';
    }

    function render() {
      const v = view(store, now());
      const active = v.status !== 'idle';
      if (active) screen = 'today';
      const history = screen === 'history';
      doc.body.setAttribute('data-session', active ? 'active' : 'idle');
      $('viewTabs').hidden = active;
      $('tabToday').setAttribute('aria-selected', history ? 'false' : 'true');
      $('tabHistory').setAttribute('aria-selected', history ? 'true' : 'false');
      $('historyCard').hidden = !history;
      $('session').hidden = history;
      $('weekCard').hidden = active || history;
      if (history) renderHistory(v.history);
      const rootEl = $('session');
      rootEl.textContent = '';
      rootEl.setAttribute('data-status', v.status);
      if (!active) {
        confirming = false;
        const start = el('button', { type: 'button', class: 'btn primary start', 'data-testid': 'btn-start', text: 'Start',
          onclick: () => act(() => Workout.start(store, now())) });
        if (!v.canStart) start.disabled = true;
        rootEl.appendChild(start);
        if (v.last) {
          rootEl.appendChild(el('p', { class: 'muted small last', 'data-testid': 'last-workout',
            text: 'Last workout: ' + v.last.cycles + (v.last.cycles === 1 ? ' cycle' : ' cycles') + ' in ' + v.last.minutes + ' min' }));
        }
        rootEl.appendChild(planPicker(v));
      } else {
        rootEl.appendChild(el('div', { class: 'counters' }, [
          el('div', { class: 'clock-wrap' }, [
            el('p', { class: 'clock', id: 'clock', 'data-testid': 'clock', role: 'timer', 'aria-label': 'Workout time', text: fmtClock(v.elapsedMs) }),
            el('p', { class: 'counter-sub muted', 'data-testid': 'clock-sub', text: (v.status === 'paused' ? 'Paused' : 'of about ' + v.targetMinutes + ' min') + (v.weightLb != null ? ' · ' + v.weightLb + ' lb' : '') }),
          ]),
          el('div', { class: 'cycle-wrap' }, [
            el('p', { class: 'cycle-count', 'data-testid': 'cycle-count', 'aria-live': 'polite', 'aria-label': 'Cycle ' + v.cycles, text: String(v.cycles) }),
            el('p', { class: 'counter-sub muted', text: 'cycles of ' + v.cycleGoal }),
          ]),
        ]));
        rootEl.appendChild(el('button', { type: 'button', class: 'btn primary', 'data-testid': 'btn-cycle', text: '+1 Cycle',
          onclick: () => act(() => Workout.addCycle(store)) }));
        rootEl.appendChild(el('ol', { class: 'moves', 'data-testid': 'moves' }, v.moves.map(moveRow)));
        const controls = [
          v.status === 'paused'
            ? el('button', { type: 'button', class: 'btn secondary', 'data-testid': 'btn-resume', text: 'Resume', onclick: () => act(() => Workout.resume(store, now())) })
            : el('button', { type: 'button', class: 'btn secondary', 'data-testid': 'btn-pause', text: 'Pause', onclick: () => act(() => Workout.pause(store, now())) }),
        ];
        if (v.cycles > 0) controls.push(el('button', { type: 'button', class: 'btn secondary', 'data-testid': 'btn-undo', text: 'Undo cycle', onclick: () => act(() => Workout.undoCycle(store)) }));
        if (v.canShuffle) controls.push(el('button', { type: 'button', class: 'btn secondary', 'data-testid': 'btn-shuffle', text: 'Shuffle moves', onclick: () => { openDemo = ''; act(() => Workout.shuffle(store, now())); } }));
        controls.push(el('button', { type: 'button', class: 'btn secondary', 'data-testid': 'btn-reset', text: 'Reset', onclick: () => { confirming = 'reset'; render(); } }));
        controls.push(el('button', { type: 'button', class: 'btn danger', 'data-testid': 'btn-finish', text: 'Finish', onclick: () => { confirming = 'finish'; render(); } }));
        rootEl.appendChild(el('div', { class: 'run-controls' }, controls));
        if (confirming === 'reset') {
          rootEl.appendChild(el('div', { class: 'end-confirm', 'data-testid': 'reset-confirm' }, [
            el('p', { text: 'Reset the clock and cycles to 0? This workout is not saved.' }),
            el('div', { class: 'end-actions' }, [
              el('button', { type: 'button', class: 'btn', 'data-testid': 'btn-reset-yes', text: 'Reset',
                onclick: () => { confirming = false; act(() => Workout.reset(store, now())); } }),
              el('button', { type: 'button', class: 'btn secondary', 'data-testid': 'btn-reset-no', text: 'Keep going',
                onclick: () => { confirming = false; render(); } }),
            ]),
          ]));
        } else if (confirming) {
          const text = v.cycles > 0
            ? 'Finish and save ' + v.cycles + (v.cycles === 1 ? ' cycle' : ' cycles') + ' in ' + Math.round(v.elapsedMs / 60000) + ' min?'
            : 'No cycles counted yet. End without saving?';
          rootEl.appendChild(el('div', { class: 'end-confirm', 'data-testid': 'finish-confirm' }, [
            el('p', { text: text }),
            el('div', { class: 'end-actions' }, [
              el('button', { type: 'button', class: 'btn', 'data-testid': 'btn-finish-yes', text: v.cycles > 0 ? 'Save workout' : 'End',
                onclick: () => { confirming = false; openDemo = ''; act(() => Workout.finish(store, now()).changed); } }),
              el('button', { type: 'button', class: 'btn secondary', 'data-testid': 'btn-finish-no', text: 'Keep going',
                onclick: () => { confirming = false; render(); } }),
            ]),
          ]));
        }
      }
      renderCalendar(v);
    }

    $('tabToday').addEventListener('click', () => { screen = 'today'; render(); });
    $('tabHistory').addEventListener('click', () => { screen = 'history'; render(); });
    $('copyWeekBtn').addEventListener('click', () => {
      const text = weekText(store, now());
      const done = ok => { $('weekStatus').textContent = ok ? 'Copied.' : 'Select the text above and copy it.'; };
      const fallback = () => { const box = $('weekText'); box.focus(); box.select(); let ok = false; try { ok = doc.execCommand('copy'); } catch (e) { ok = false; } done(ok); };
      if (win.navigator.clipboard && win.navigator.clipboard.writeText) win.navigator.clipboard.writeText(text).then(() => done(true), fallback);
      else fallback();
    });
    $('shareWeekBtn').addEventListener('click', () => {
      win.navigator.share({ title: 'Bell Tolls: this week', text: weekText(store, now()) }).catch(() => {});
    });
    $('exportBtn').addEventListener('click', () => {
      const url = win.URL.createObjectURL(new win.Blob([exportData(store, now())], { type: 'application/json' }));
      const a = el('a', { href: url, download: 'bell-tolls-' + dayKey(new Date(now())) + '.json' });
      doc.body.appendChild(a);
      a.click();
      a.remove();
      win.setTimeout(() => win.URL.revokeObjectURL(url), 1000);
    });

    /* Only the clock text changes between renders. */
    win.setInterval(() => {
      const clock = $('clock');
      if (clock) clock.textContent = fmtClock(elapsedMs(store.run, now()));
    }, 500);
    render();
    return { store: store, render: render };
  }

  const AdultApp = {
    LS_KEY: LS_KEY,
    STORE_VERSION: STORE_VERSION,
    LOG_ID: LOG_ID,
    NOTICE_CORRUPT: NOTICE_CORRUPT,
    NOTICE_PARTIAL: NOTICE_PARTIAL,
    defaultStore: defaultStore,
    migrate: migrate,
    loadStoreFromRaw: loadStoreFromRaw,
    backupRaw: backupRaw,
    dayKey: dayKey,
    todayMoves: todayMoves,
    elapsedMs: elapsedMs,
    Workout: Workout,
    view: view,
    exportData: exportData,
    weekText: weekText,
    HISTORY_KEEP: HISTORY_KEEP,
    fmtClock: fmtClock,
    boot: boot,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = AdultApp;
  else {
    root.AdultApp = AdultApp;
    if (root.document) boot(root.document);
  }
})(typeof window !== 'undefined' ? window : globalThis);
