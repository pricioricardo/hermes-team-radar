import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const sourcePath = new URL('../desktop/plugin.js', import.meta.url);
const source = readFileSync(sourcePath, 'utf8').split('// BEGIN alerts')[1].split('// END alerts')[0];

function harness(saved, locale = 'en') {
  const notices = [];
  const pets = [];
  const storage = {
    get: (_, fallback) => saved ?? fallback,
    set: (_, value) => { saved = value; },
  };
  const node = (type, props, key) => ({ type, props, key });
  const sandbox = vm.createContext({
    atom: (value) => ({ get: () => value, set: (next) => { value = next; } }),
    useValue: (atom) => atom.get(),
    useState: (initial) => [initial, () => {}],
    jsx: node,
    jsxs: node,
    tx: (en, pt) => locale === 'pt' ? pt : en,
    fmtTokens: String,
    notifyOsSafe: (title, body) => notices.push({ title, body }),
    petSaySafe: (...args) => pets.push(args),
  });
  vm.runInContext(source, sandbox);
  sandbox.initAlerts?.({ storage });
  return { ...sandbox, storage, notices, pets };
}

const flow = (extra = {}) => ({
  profile: 'example', task_id: 'sample-1', session_id: 'session-1', pid_alive: true,
  heartbeat_age_seconds: 0, total_tokens: 0, context_tokens: null, ...extra,
});

function snapshot({ board = 'sample', flows = [], members = [], fallbacks = [], done = 0, open = 1 } = {}) {
  return { ok: true, board, summary: { total_open: open, counts: { done } }, active_flows: flows,
    members, fallback_alerts: fallbacks };
}

test('stored limits override backend badges on board and member flows without mutating the input', () => {
  const app = harness({ stallSeconds: 240, totalTokens: 3_000_000, contextTokens: 200_000 });
  assert.equal(typeof app.applyThresholds, 'function');
  const rows = [
    flow({ heartbeat_age_seconds: 200, total_tokens: 2_000_000, stalled: true, high_burn: true }),
    flow({ task_id: 'sample-2', heartbeat_age_seconds: 240, context_tokens: 200_000 }),
    flow({ task_id: 'sample-3', heartbeat_age_seconds: null, pid_alive: false, total_tokens: 3_000_000 }),
    flow({ task_id: 'sample-4', heartbeat_age_seconds: null, pid_alive: null }),
  ];
  const input = snapshot({ flows: rows, members: [{ profile: 'example', active_flows: rows.map((row) => ({ ...row })) }] });
  const result = app.applyThresholds(input);
  for (const list of [result.active_flows, result.members[0].active_flows]) {
    assert.equal(list[0].stalled, false);
    assert.equal(list[0].high_burn, false);
    assert.equal(list[1].stalled, true);
    assert.equal(list[1].high_burn, true);
    assert.equal(list[2].stalled, true);
    assert.equal(list[2].high_burn, true);
    assert.equal(list[3].stalled, false);
    assert.equal(list[3].high_burn, false);
  }
  assert.equal(rows[0].stalled, true);
  assert.equal(rows[0].high_burn, true);
  const invalid = { ok: false };
  assert.equal(app.applyThresholds(invalid), invalid);
});

function poll(app, sample) {
  app.emitTransitionAlerts(app.applyThresholds(snapshot(sample)));
}

const fallback = { profile: 'example', task_id: 'sample-1', expected_model: 'first', actual_model: 'second', when: 17, live: true };
const blocked = { profile: 'example', state: 'blocked', counts: { blocked: 1 }, blocked_tasks: [{ id: 'sample-2' }] };
const busy = flow({ heartbeat_age_seconds: 180, total_tokens: 2_000_000, loop_reason: 'repeat',
  subagents: [{ session_id: 'child-1', active: true }] });

test('first snapshot and every board switch are silent, even when returning to a previously viewed board', () => {
  const app = harness();
  assert.equal(typeof app.emitTransitionAlerts, 'function');
  poll(app, { flows: [busy], members: [blocked], fallbacks: [fallback], done: 2 });
  poll(app, { board: 'other', flows: [busy], members: [blocked], fallbacks: [fallback], done: 7, open: 0 });
  poll(app, { flows: [busy], members: [blocked], fallbacks: [fallback], done: 9, open: 0 });
  assert.equal(app.notices.length, 0);
  assert.equal(app.pets.length, 0);
});

test('new states notify once and clear/re-entering states can notify again', () => {
  const app = harness();
  poll(app, { flows: [flow()] });
  const sample = { flows: [busy], members: [blocked], fallbacks: [fallback, fallback], done: 1 };
  poll(app, sample);
  const kinds = /Fallback|Stalled|High token burn|Possible loop|Subagent started|Blocked|Task completed/g;
  assert.deepEqual(app.notices.flatMap(({ title }) => title.match(kinds) ?? []).sort(), [
    'Blocked', 'Fallback', 'High token burn', 'Possible loop', 'Stalled', 'Subagent started', 'Task completed',
  ]);
  poll(app, { ...sample, flows: [{ ...busy, loop_reason: 'error' }],
    fallbacks: [{ ...fallback, live: false, task_id: null, session_id: 'session-1' }] });
  assert.equal(app.notices.length, 7);
  poll(app, { flows: [flow()], done: 1 });
  poll(app, { flows: [flow({ heartbeat_age_seconds: 190 })], done: 1 });
  assert.equal(app.notices.length, 8);
  assert.match(app.notices.at(-1).title, /Stalled/);
});

test('a different blocked task at the same count notifies', () => {
  const app = harness();
  poll(app, { members: [blocked] });
  poll(app, { members: [{ ...blocked, blocked_tasks: [{ id: 'sample-3' }] }] });
  assert.equal(app.notices.length, 1);
  assert.equal(app.notices[0].body, '#sample-3');
});

test('all-done requires positive completion, not an empty board or archived work', () => {
  const app = harness();
  poll(app, { open: 0 });
  poll(app, { open: 1, done: 2 });
  app.notices.length = 0;
  poll(app, { open: 0, done: 2 });
  assert.equal(app.notices.length, 0);
  poll(app, { open: 1, done: 2 });
  app.emitTransitionAlerts({ ok: false });
  poll(app, { open: 0, done: 3 });
  assert.equal(app.notices.length, 2);
  assert.match(app.notices[0].title, /Task completed/);
  assert.match(app.notices[1].title, /All tasks done/);
});

function descendants(node, type) {
  if (!node || typeof node !== 'object') return [];
  if (Array.isArray(node)) return node.flatMap((child) => descendants(child, type));
  return [...(node.type === type ? [node] : []), ...descendants(node.props?.children, type)];
}

const toggleKinds = [
  ['stalled', 'Stalled'], ['fallback', 'Fallback'], ['blocked', 'Blocked'], ['done', 'Task completed'],
  ['subagent', 'Subagent started'], ['highBurn', 'High token burn'], ['possibleLoop', 'Possible loop'],
  ['allDone', 'All tasks done'],
];

for (const [kind, title] of toggleKinds) {
  test(`${kind} can be switched off and remains off after reload`, () => {
    const app = harness();
    assert.equal(typeof app.AlertSettings, 'function');
    const input = descendants(app.AlertSettings({ data: snapshot() }), 'input')
      .find((el) => el.props.name === kind);
    assert.equal(input.props.checked, true);
    input.props.onChange({ currentTarget: { checked: false } });
    const restarted = harness(app.storage.get());
    poll(restarted, {});
    poll(restarted, { flows: [busy], members: [blocked], fallbacks: [fallback], done: 1, open: 0 });
    assert.equal(restarted.notices.length, 7);
    assert.ok(!restarted.notices.some((row) => row.title.includes(title)));
    assert.ok(!restarted.pets.some(([text]) => text.includes(title)));
  });
}

test('profile mute persists across boards and does not mute a different profile', () => {
  const app = harness();
  const other = { ...busy, profile: 'other' };
  const data = snapshot({ members: [blocked, { profile: 'other' }] });
  const settings = app.AlertSettings({ data });
  const label = descendants(settings, 'label').find((el) => el.props.children.includes('example'));
  label.props.children[0].props.onChange({ currentTarget: { checked: true } });
  const restarted = harness(app.storage.get());
  poll(restarted, {});
  const current = { flows: [busy, other], members: [blocked] };
  poll(restarted, current);
  assert.equal(restarted.notices.length, 4);
  assert.ok(restarted.notices.every(({ title }) => title.includes('(other)')));

  const unmute = descendants(restarted.AlertSettings({ data: snapshot({ board: 'other' }) }), 'label')
    .find((el) => el.props.children.includes('example'));
  assert.equal(unmute.props.children[0].props.checked, true);
  unmute.props.children[0].props.onChange({ currentTarget: { checked: false } });
  poll(restarted, current);
  assert.equal(restarted.notices.length, 4, 'unmuting does not replay known conditions');
});

test('limit controls persist valid edits without emitting a threshold-change notification', () => {
  const app = harness();
  const before = flow({ heartbeat_age_seconds: 90 });
  poll(app, { flows: [before] });
  const save = descendants(app.AlertSettings({ data: snapshot() }), 'form')[0].props.onSubmit;
  const submit = (values) => save({ preventDefault() {}, currentTarget: { elements: {
    namedItem: (name) => ({ valueAsNumber: values[name] }),
  } } });
  submit({ stallSeconds: 60, totalTokens: 1_000, contextTokens: 500 });
  assert.equal(app.storage.get().stallSeconds, 60);
  submit({ stallSeconds: 0, totalTokens: 2_000, contextTokens: 600 });
  assert.equal(app.storage.get().totalTokens, 1_000, 'invalid changes are not saved');
  poll(app, { flows: [before] });
  assert.equal(app.notices.length, 0);
  const restarted = harness(app.storage.get());
  assert.equal(restarted.applyThresholds(snapshot({ flows: [before] })).active_flows[0].stalled, true);
});

test('Portuguese settings and notifications use Brazilian Portuguese', () => {
  const app = harness(null, 'pt');
  const labels = JSON.stringify(app.AlertSettings({ data: snapshot() }));
  for (const text of ['Notificações', 'Limites de alerta', 'Silenciar perfis', 'Possível loop', 'Salvar limites']) {
    assert.ok(labels.includes(text), text);
  }
  poll(app, {});
  poll(app, { flows: [busy], done: 1, open: 0 });
  assert.deepEqual(app.notices.map(({ title }) => title.split(' · ')[1]), [
    'Travado (example)', 'Alto consumo de tokens (example)', 'Possível loop (example)',
    'Subagente iniciado (example)', 'Tarefa concluída', 'Todas as tarefas concluídas',
  ]);
});
