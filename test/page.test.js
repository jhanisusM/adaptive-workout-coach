'use strict';
/* Page tests: load docs/index.html with its real scripts in jsdom and use
 * it through the buttons, the way a person would. A fake clock drives the
 * countdowns; the page's own 250 ms ticker applies them. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM } = require('jsdom');

const DOCS = path.join(__dirname, '..', 'docs');
const HTML = fs.readFileSync(path.join(DOCS, 'index.html'), 'utf8');
const SCRIPTS = Array.from(HTML.matchAll(/<script src="([^"]+)"><\/script>/g)).map(m => m[1]);
const OLD = require(path.join(__dirname, 'fixtures', 'old-saves.json'));
const OPEN = new Set();
test.afterEach(() => { OPEN.forEach(w => w.close()); OPEN.clear(); });

/* Opens the page. `saved` seeds localStorage (a reload passes the previous
 * page's storage). `breakSetItem` makes every write throw. */
function openPage(options) {
  const opts = options || {};
  const dom = new JSDOM(HTML.replace(/<script src="[^"]+"><\/script>/g, ''), {
    url: 'https://example.test/', runScripts: 'outside-only', pretendToBeVisual: true,
  });
  const win = dom.window;
  OPEN.add(win);
  const clock = opts.clock || { now: new Date(2026, 11, 8, 18, 0).getTime() };
  win.Date.now = () => clock.now;
  Object.entries(opts.saved || {}).forEach(([k, v]) => win.localStorage.setItem(k, v));
  if (opts.breakSetItem) {
    win.Storage.prototype.setItem = function () { throw new win.DOMException('full', 'QuotaExceededError'); };
  }
  SCRIPTS.forEach(src => win.eval(fs.readFileSync(path.join(DOCS, src), 'utf8')));
  const doc = win.document;
  const q = id => doc.querySelector('[data-testid="' + id + '"]');
  const page = {
    win, doc, clock, q,
    click: id => { const b = q(id); assert.ok(b && !b.hidden && !b.disabled, id + ' is not clickable'); b.click(); },
    visible: id => { const n = q(id); if (!n) return false; for (let e = n; e && e.nodeType === 1; e = e.parentElement) { if (e.hidden) return false; } return true; },
    text: id => q(id).textContent.trim(),
    status: () => q('session-root').getAttribute('data-status'),
    storage: () => { const out = {}; for (let i = 0; i < win.localStorage.length; i++) { const k = win.localStorage.key(i); out[k] = win.localStorage.getItem(k); } return out; },
    wait: ms => new Promise(r => setTimeout(r, ms)),
    close: () => win.close(),
  };
  return page;
}

async function advance(page, seconds) {
  page.clock.now += seconds * 1000;
  await page.wait(600);
}
const MIN = 60;

test('the start screen is Start, the plan, the bell weight, and this week: no notes or videos', () => {
  const p = openPage();
  assert.strictEqual(p.status(), 'idle');
  assert.ok(p.visible('btn-start'));
  assert.strictEqual(p.text('btn-start'), 'Start');
  assert.deepStrictEqual(Array.from(p.q('session-root').children).map(n => n.getAttribute('data-testid')), ['btn-start', 'plan']);
  ['focus-select', 'session-title', 'time-estimate', 'phase-breakdown', 'plan-list', 'safety-notes', 'btn-new-mix'].forEach(id => assert.strictEqual(p.q(id), null, id));
  assert.strictEqual(p.doc.querySelector('.lede'), null);
  assert.strictEqual(p.doc.querySelectorAll('iframe').length, 0, 'no video before Start');
  assert.ok(p.visible('week-grid'));
  assert.strictEqual(p.doc.querySelectorAll('[data-testid="calendar-day"]').length, 7);
  p.close();
});

test('Start shows the clock, the cycle counter, and today\'s 5 random moves with demos one at a time', async () => {
  const p = openPage();
  p.click('plan-random');
  p.click('btn-start');
  assert.strictEqual(p.status(), 'running');
  assert.strictEqual(p.doc.body.getAttribute('data-session'), 'active');
  assert.ok(!p.visible('week-grid'), 'the calendar hides during a workout');
  assert.strictEqual(p.text('clock'), '0:00');
  assert.strictEqual(p.text('cycle-count'), '0');
  const moves = Array.from(p.doc.querySelectorAll('[data-testid="move"] .move-name')).map(n => n.textContent);
  assert.strictEqual(moves.length, 5);
  assert.strictEqual(new Set(moves).size, 5);
  await advance(p, 3 * MIN + 5);
  assert.strictEqual(p.text('clock'), '3:05', 'the clock ticks on its own');
  const toggles = p.doc.querySelectorAll('[data-testid="move-toggle"]');
  toggles[0].click();
  let frames = p.doc.querySelectorAll('iframe');
  assert.strictEqual(frames.length, 1);
  assert.match(frames[0].src, /^https:\/\/www\.youtube-nocookie\.com\/embed\/[\w-]{11}\?rel=0$/);
  assert.doesNotMatch(frames[0].src, /autoplay/);
  assert.strictEqual(frames[0].getAttribute('sandbox'), 'allow-scripts allow-same-origin allow-presentation');
  p.doc.querySelectorAll('[data-testid="move-toggle"]')[2].click();
  frames = p.doc.querySelectorAll('iframe');
  assert.strictEqual(frames.length, 1, 'opening another move closes the first');
  p.doc.querySelectorAll('[data-testid="move-toggle"]')[2].click();
  assert.strictEqual(p.doc.querySelectorAll('iframe').length, 0);
  p.close();
});

test('+1 Cycle counts, Undo takes one back, shuffle only before the first cycle', () => {
  const p = openPage();
  p.click('plan-random');
  p.click('btn-start');
  const before = Array.from(p.doc.querySelectorAll('.move-name')).map(n => n.textContent).join();
  p.click('btn-shuffle');
  assert.notStrictEqual(Array.from(p.doc.querySelectorAll('.move-name')).map(n => n.textContent).join(), before);
  p.click('btn-cycle');
  p.click('btn-cycle');
  assert.strictEqual(p.text('cycle-count'), '2');
  assert.strictEqual(p.q('btn-shuffle'), null, 'the moves are locked once a cycle is done');
  p.click('btn-undo');
  assert.strictEqual(p.text('cycle-count'), '1');
  p.close();
});

test('My 4 is the default: goblet squat, plank, hip thrust, overhead goblet squat at 35 lb, and no shuffle', () => {
  const p = openPage();
  assert.strictEqual(p.q('plan-preset').getAttribute('aria-checked'), 'true');
  const names = () => Array.from(p.doc.querySelectorAll('[data-testid="plan-moves"] li')).map(n => n.textContent);
  assert.deepStrictEqual(names(), ['Goblet Squat to a Box', 'Plank', 'Kettlebell Hip Thrust', 'Overhead Goblet Squat']);
  assert.strictEqual(p.text('weight-value'), '35 lb');
  p.click('weight-up');
  p.click('weight-up');
  p.click('weight-down');
  assert.strictEqual(p.text('weight-value'), '40 lb');
  p.click('btn-start');
  assert.deepStrictEqual(Array.from(p.doc.querySelectorAll('.move-name')).map(n => n.textContent), ['Goblet Squat to a Box', 'Plank', 'Kettlebell Hip Thrust', 'Overhead Goblet Squat']);
  assert.strictEqual(p.q('btn-shuffle'), null, 'the preset does not shuffle');
  assert.match(p.text('clock-sub'), /40 lb$/);
  p.click('btn-cycle');
  p.click('btn-finish');
  p.click('btn-finish-yes');
  assert.strictEqual(JSON.parse(p.storage()['awc-demo-v1']).last.weightLb, 40);
  p.close();
});

test('Pick: tick moves to build the workout; Start waits for at least one; the choice is kept', () => {
  const p = openPage();
  p.click('plan-custom');
  assert.ok(p.q('btn-start').disabled);
  assert.ok(p.visible('pick-hint'));
  const box = id => p.doc.querySelector('[data-testid="choice"][value="' + id + '"]');
  box('kettlebell-swing').click();
  box('kettlebell-halo').click();
  box('kettlebell-swing').click();
  box('kettlebell-swing').click();
  assert.ok(!p.q('btn-start').disabled);
  const reopened = openPage({ saved: p.storage() });
  assert.strictEqual(reopened.q('plan-custom').getAttribute('aria-checked'), 'true');
  reopened.click('btn-start');
  assert.deepStrictEqual(Array.from(reopened.doc.querySelectorAll('.move-name')).map(n => n.textContent), ['Kettlebell Halo', 'Two-Hand Swing']);
  p.close();
  reopened.close();
});

test('History tab: totals and saved workouts, newest first; Today brings the start screen back', () => {
  const p = openPage();
  p.click('tab-history');
  assert.ok(p.visible('history'));
  assert.ok(!p.visible('session-root') && !p.visible('week-grid'));
  assert.ok(p.visible('history-empty'));
  assert.strictEqual(p.text('total-workouts'), '0');
  p.click('tab-today');
  p.click('btn-start');
  assert.ok(!p.visible('view-tabs'), 'no tabs during a workout');
  p.click('btn-cycle');
  p.click('btn-cycle');
  p.click('btn-finish');
  p.click('btn-finish-yes');
  p.click('tab-history');
  assert.strictEqual(p.q('tab-history').getAttribute('aria-selected'), 'true');
  assert.ok(!p.visible('history-empty'));
  const items = p.doc.querySelectorAll('[data-testid="history-item"]');
  assert.strictEqual(items.length, 1);
  assert.match(items[0].textContent, /Tue, Dec 8, 2026.*2 cycles · 0 min · 35 lb/);
  assert.match(items[0].textContent, /Goblet Squat to a Box, Plank, Kettlebell Hip Thrust, Overhead Goblet Squat/);
  assert.strictEqual(p.text('total-cycles'), '2');
  assert.ok(p.visible('btn-export'));
  assert.match(p.q('week-text').value, /^Bell Tolls · week of Sun, Dec 6, 2026\n1 workout · 2 cycles · 0 min/);
  assert.ok(p.visible('btn-copy-week'));
  assert.ok(!p.visible('btn-share-week'), 'Share shows only where the browser can share');
  p.close();
});

test('Reset asks first, then starts the clock and cycles over with the same moves; nothing is saved', async () => {
  const p = openPage();
  p.click('btn-start');
  const moves = Array.from(p.doc.querySelectorAll('.move-name')).map(n => n.textContent);
  p.click('btn-cycle');
  p.click('btn-cycle');
  await advance(p, 5 * MIN);
  p.click('btn-pause');
  p.click('btn-reset');
  p.click('btn-reset-no');
  assert.strictEqual(p.text('cycle-count'), '2', 'Keep going changes nothing');
  p.click('btn-reset');
  assert.ok(p.visible('reset-confirm'));
  p.click('btn-reset-yes');
  assert.strictEqual(p.status(), 'running');
  assert.strictEqual(p.text('cycle-count'), '0');
  assert.strictEqual(p.text('clock'), '0:00');
  assert.deepStrictEqual(Array.from(p.doc.querySelectorAll('.move-name')).map(n => n.textContent), moves);
  await advance(p, 65);
  assert.strictEqual(p.text('clock'), '1:05', 'the clock runs again from 0');
  const store = JSON.parse(p.storage()['awc-demo-v1']);
  assert.deepStrictEqual([store.history, store.completions], [[], {}]);
  p.close();
});

test('the clock and cycles survive a reload and keep counting while closed', async () => {
  const first = openPage();
  first.click('btn-start');
  first.click('btn-cycle');
  const saved = first.storage();
  const clock = first.clock;
  first.close();
  clock.now += 14 * MIN * 1000;
  const p = openPage({ saved: saved, clock: clock });
  assert.strictEqual(p.status(), 'running');
  assert.strictEqual(p.text('cycle-count'), '1');
  assert.strictEqual(p.text('clock'), '14:00');
  p.click('btn-pause');
  assert.strictEqual(p.status(), 'paused');
  await advance(p, 5 * MIN);
  assert.strictEqual(p.text('clock'), '14:00', 'pause holds the clock');
  p.click('btn-resume');
  await advance(p, 61);
  assert.strictEqual(p.text('clock'), '15:01');
  p.close();
});

test('Finish asks first; saving marks today and shows the last workout on the start screen', async () => {
  const p = openPage();
  p.click('btn-start');
  for (let i = 0; i < 4; i++) p.click('btn-cycle');
  await advance(p, 31 * MIN);
  p.click('btn-finish');
  assert.match(p.text('finish-confirm'), /Finish and save 4 cycles in 31 min\?/);
  p.click('btn-finish-no');
  assert.strictEqual(p.status(), 'running');
  p.click('btn-finish');
  p.click('btn-finish-yes');
  assert.strictEqual(p.status(), 'idle');
  assert.strictEqual(p.text('last-workout'), 'Last workout: 4 cycles in 31 min');
  assert.match(p.text('cal-progress'), /^1 day trained this week$/);
  assert.strictEqual(p.doc.querySelector('.day.today .dmark').textContent, '✓');
  const saved = JSON.parse(p.storage()['awc-demo-v1']);
  assert.deepStrictEqual(Object.values(saved.focusLog), [['Kettlebell']]);
  assert.strictEqual(saved.run, null);
  p.close();
});

test('finishing with no cycles ends without marking the day', () => {
  const p = openPage();
  p.click('btn-start');
  p.click('btn-finish');
  assert.match(p.text('finish-confirm'), /No cycles counted yet/);
  p.click('btn-finish-yes');
  assert.strictEqual(p.status(), 'idle');
  assert.match(p.text('cal-progress'), /^0 days trained this week$/);
  assert.strictEqual(p.q('last-workout'), null);
  p.close();
});

test('the app is called Bell Tolls, with a favicon and a home-screen icon that exist', () => {
  const doc = new JSDOM(HTML).window.document;
  assert.strictEqual(doc.title, 'Bell Tolls');
  assert.strictEqual(doc.querySelector('h1').textContent, 'Bell Tolls');
  assert.doesNotMatch(HTML, /Adaptive Workout Coach/);
  ['link[rel="icon"]', 'link[rel="apple-touch-icon"]'].forEach(sel => {
    const href = doc.querySelector(sel).getAttribute('href');
    assert.ok(fs.existsSync(path.join(DOCS, href)), href);
  });
  assert.match(fs.readFileSync(path.join(DOCS, 'favicon.svg'), 'utf8'), /<title>Bell Tolls<\/title>/);
});

test('the terminal-bell mascot sits above the title, with alt text, from a file that exists', () => {
  const doc = new JSDOM(HTML).window.document;
  const img = doc.querySelector('[data-testid="mascot"]');
  assert.ok(img, 'mascot');
  assert.strictEqual(img.nextElementSibling, doc.querySelector('h1'));
  assert.match(img.getAttribute('alt'), /terminal prompt/);
  const svg = fs.readFileSync(path.join(DOCS, img.getAttribute('src')), 'utf8');
  assert.match(svg, /prefers-reduced-motion/, 'the cursor holds still with reduced motion');
  assert.doesNotMatch(svg, /<script|href=/);
});

test('every script on the page exists, and the old guided-session files are gone', () => {
  assert.deepStrictEqual(SCRIPTS, ['program.js', 'app.js']);
  SCRIPTS.forEach(src => assert.ok(fs.existsSync(path.join(DOCS, src)), src));
  ['session-engine.js', 'session-screens.js', 'session.css', 'video-library.js'].forEach(f => assert.ok(!fs.existsSync(path.join(DOCS, f)), f));
});

test('the security headers allow only this site and privacy-enhanced YouTube frames', () => {
  const csp = new JSDOM(HTML).window.document.querySelector('meta[http-equiv="Content-Security-Policy"]').getAttribute('content');
  assert.strictEqual(csp, "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'none'; frame-src https://www.youtube-nocookie.com; object-src 'none'; base-uri 'none'; form-action 'none'");
  assert.match(HTML, /<meta name="referrer" content="strict-origin-when-cross-origin">/);
  assert.doesNotMatch(HTML, /<script>(?!<)/, 'no inline script');
});

test('when the browser refuses to save, a notice shows and the workout still runs', () => {
  const p = openPage({ breakSetItem: true });
  p.click('btn-start');
  assert.ok(p.visible('app-notice'));
  assert.match(p.text('app-notice'), /could not save/i);
  p.click('btn-cycle');
  assert.strictEqual(p.text('cycle-count'), '1');
  p.close();
});

test('old saves load quietly: no notice, trained days kept', () => {
  Object.keys(OLD).forEach(name => {
    const p = openPage({ saved: { 'awc-demo-v1': JSON.stringify(OLD[name]) } });
    assert.strictEqual(p.q('app-notice').hidden, true, name);
    assert.strictEqual(p.status(), 'idle', name);
    const store = JSON.parse(p.storage()['awc-demo-v1']);
    assert.deepStrictEqual(store, { version: 8, completions: OLD[name].completions, focusLog: {}, shuffle: null, run: null, last: null,
      settings: { plan: 'preset', custom: [], weightLb: 35 }, history: [] }, name);
    p.close();
  });
});

test('a broken save shows the reset notice and keeps a backup', () => {
  const p = openPage({ saved: { 'awc-demo-v1': '{oops' } });
  assert.strictEqual(p.q('app-notice').hidden, false);
  assert.match(p.text('app-notice'), /could not be read/);
  assert.ok(Object.keys(p.storage()).some(k => k.indexOf('awc-demo-v1.bak-') === 0));
  p.close();
});
