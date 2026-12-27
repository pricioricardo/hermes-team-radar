import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const src = readFileSync(new URL('../desktop/plugin.js', import.meta.url), 'utf8');
const dash = readFileSync(new URL('../dashboard/dist/index.js', import.meta.url), 'utf8');
const flush = () => new Promise(resolve => setImmediate(resolve));
const idle = {ok: true, board: 'lab', summary: {counts: {done: 5}}, active_flows: []};
const busy = {...idle, summary: {counts: {running: 1}}, active_flows: [{profile: 'agent', task_id: 't1'}]};

function start({respond = () => idle, store = new Map(), withDocument = true} = {}) {
  const listeners = new Set();
  const document = {
    visibilityState: 'visible',
    addEventListener: (type, fn) => { assert.equal(type, 'visibilitychange'); listeners.add(fn); },
    removeEventListener: (_type, fn) => listeners.delete(fn),
  };
  const env = vm.createContext({atom: v => ({get: () => v, set: n => v = n}), console, setTimeout, clearTimeout,
    PANES_AREA: 'panes', ROUTES_AREA: 'routes', SIDEBAR_NAV_AREA: 'nav', STATUSBAR_AREAS: {}, TITLEBAR_AREAS: {},
    ...(withDocument ? {document} : {})});
  vm.runInContext(src.slice(src.indexOf('const ID =')).replace('export default {', 'globalThis.__plugin = {'), env);
  let live = 0, tick, period;
  const dispose = env.__plugin.register({
    storage: store,
    registerMany: () => () => {},
    register: () => () => {},
    setInterval: (fn, ms) => { tick = fn; period = ms; return () => {}; },
    rest: async path => {
      if (path === '/boards') return {boards: [{slug: 'lab'}]};
      live++;
      return respond(path);
    },
  });
  // Seconds between polls, measured from the scheduler instead of its constants.
  const gap = async () => {
    const before = live;
    for (let n = 1; n <= 20; n++) {
      tick();
      await flush();
      if (live > before) return n * period / 1000;
    }
    return Infinity;
  };
  const show = async state => { document.visibilityState = state; listeners.forEach(fn => fn()); await flush(); };
  return {env, gap, show, dispose, listeners, tick: () => tick(), count: () => live};
}

test('polling follows running work and window visibility', async () => {
  let snapshot = busy;
  const radar = start({respond: () => snapshot});
  await flush();
  assert.equal(await radar.gap(), 5);
  await radar.show('hidden');
  assert.equal(await radar.gap(), 15);
  snapshot = idle;
  await radar.gap();
  assert.equal(await radar.gap(), 30);
  await radar.show('visible');
  assert.equal(await radar.gap(), 15);
  snapshot = busy;
  await radar.gap();
  assert.equal(await radar.gap(), 5);
  radar.dispose();
});

test('blocked work without a running worker uses the idle pace', async () => {
  const radar = start({respond: () => ({...idle, summary: {counts: {blocked: 2}}})});
  await flush();
  assert.equal(await radar.gap(), 15);
  radar.dispose();
});

test('an outage keeps the fast pace so recovery shows up quickly', async () => {
  const radar = start({respond: () => { throw new Error('offline'); }});
  await flush();
  assert.equal(await radar.gap(), 5);
  radar.dispose();
});

test('returning to the window refreshes once and hiding it does not', async () => {
  const radar = start();
  await flush();
  const before = radar.count();
  await radar.show('hidden');
  assert.equal(radar.count(), before);
  await radar.show('visible');
  assert.equal(radar.count(), before + 1);
  radar.dispose();
  assert.equal(radar.listeners.size, 0);
  await radar.show('visible');
  assert.equal(radar.count(), before + 1);
});

test('returning during a slow request does not queue a second one', async () => {
  const pending = [];
  const radar = start({respond: () => new Promise(resolve => pending.push(resolve))});
  await radar.show('visible');
  pending.shift()(idle);
  await flush();
  assert.equal(radar.count(), 1);
  assert.equal(pending.length, 0);
  radar.dispose();
});

test('a manual refresh restarts the idle countdown', async () => {
  const radar = start();
  await flush();
  radar.tick();
  radar.tick();
  await radar.env.pollLiveOnce();
  assert.equal(await radar.gap(), 15);
  radar.dispose();
});

test('all active boards stays fast while another board is running or unreadable', async () => {
  const store = new Map([['dockMode', 'always'], ['allActiveBoards', true]]);
  let extra = {active_boards: [{board: 'other', active_flows: busy.active_flows}], partial: false};
  const radar = start({store, respond: () => ({...idle, ...extra})});
  await flush();
  assert.equal(await radar.gap(), 5);
  extra = {active_boards: [], partial: true};
  await radar.gap();
  assert.equal(await radar.gap(), 5);
  extra = {active_boards: [], partial: false};
  await radar.gap();
  assert.equal(await radar.gap(), 15);
  radar.dispose();
});

test('hosts without a document keep polling', async () => {
  const radar = start({withDocument: false, respond: () => busy});
  await flush();
  assert.equal(await radar.gap(), 5);
  radar.dispose();
});

function dashboard(snapshot, visibilityState = 'visible') {
  const effects = [], timers = [], listeners = new Set();
  const calls = [];
  let page;
  const states = [null, 'lab', snapshot, false, null, true];
  const React = {createElement: (type, props, ...children) => ({type, props, children}),
    useState: () => [states.shift(), () => {}], useCallback: fn => fn, useEffect: fn => effects.push(fn)};
  const document = {visibilityState, addEventListener: (_t, fn) => listeners.add(fn), removeEventListener: (_t, fn) => listeners.delete(fn)};
  const window = {__HERMES_PLUGINS__: {register: (_name, component) => { page = component; }}, document,
    localStorage: {getItem: () => null, setItem: () => {}},
    __HERMES_PLUGIN_SDK__: {React, useI18n: () => ({locale: 'en'}), fetchJSON: url => { calls.push(url); return new Promise(() => {}); }}};
  const env = vm.createContext({window, document, console,
    setInterval: (fn, ms) => { timers.push({fn, ms}); return timers.length; }, clearInterval: () => {}});
  vm.runInContext(dash, env);
  const text = JSON.stringify(page());
  const cleanups = effects.map(fn => fn()).filter(fn => typeof fn === 'function');
  calls.length = 0;
  return {text, timers, calls, document, listeners, cleanups};
}

test('Dashboard tab slows down when idle, pauses while hidden and refreshes on return', () => {
  const running = dashboard({...busy, collected_at: 1});
  assert.equal(running.timers[0].ms, 5000);
  assert.match(running.text, /auto \(5s\)/);
  const quiet = dashboard({...idle, collected_at: 1});
  assert.equal(quiet.timers[0].ms, 15000);
  assert.match(quiet.text, /auto \(15s\)/);
  quiet.timers[0].fn();
  assert.equal(quiet.calls.length, 1);
  quiet.document.visibilityState = 'hidden';
  quiet.timers[0].fn();
  quiet.listeners.forEach(fn => fn());
  assert.equal(quiet.calls.length, 1);
  quiet.document.visibilityState = 'visible';
  quiet.listeners.forEach(fn => fn());
  assert.equal(quiet.calls.length, 2);
  quiet.cleanups.forEach(fn => fn());
  assert.equal(quiet.listeners.size, 0);
});
