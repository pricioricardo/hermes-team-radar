import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const src = readFileSync(new URL('../desktop/plugin.js', import.meta.url), 'utf8');

function load() {
  const env = vm.createContext({
    atom: value => ({get: () => value, set: next => { value = next; }}),
    console, setTimeout, clearTimeout,
    host: {navigate: () => {}},
    PANES_AREA: "panes", ROUTES_AREA: "routes", SIDEBAR_NAV_AREA: "nav",
    STATUSBAR_AREAS: {right: "statusbar.right"}, TITLEBAR_AREAS: {right: "titlebar.right"},
  });
  vm.runInContext(
    src.slice(src.indexOf('const ID =')).replace('export default {', 'globalThis.__plugin = {'),
    env,
  );
  return env;
}

const run = (env, code) => vm.runInContext(code, env);
const renderEnv = env => {
  env.jsx = env.jsxs = (type, props) => ({type, ...props});
};

function find(node, predicate) {
  if (!node || typeof node !== 'object') return null;
  if (Array.isArray(node)) {
    for (const child of node) {
      const hit = find(child, predicate);
      if (hit) return hit;
    }
    return null;
  }
  if (predicate(node)) return node;
  return find(node.children, predicate);
}

function mountPage(env) {
  let hooks = [];
  let index = 0;
  env.useState = initial => {
    const i = index++;
    if (!(i in hooks)) hooks[i] = {value: typeof initial === 'function' ? initial() : initial};
    const slot = hooks[i];
    return [slot.value, next => { slot.value = typeof next === 'function' ? next(slot.value) : next; }];
  };
  env.useEffect = () => {};
  env.useValue = atom => atom.get();
  renderEnv(env);
  env.restCalls = 0;
  const render = () => {
    index = 0;
    return env.TeamRadarPage({ctx: {rest: async () => { env.restCalls++; return {ok: true, boards: []}; }}});
  };
  return render;
}

test('EN is default; app locale is followed and stored override wins', () => {
  const env = load();
  assert.equal(run(env, 'activeLocale()'), 'en');
  assert.equal(run(env, 'tr("runningTasks")'), 'Running tasks');
  run(env, '_ctx={i18n:{locale:"pt-BR"}}');
  assert.equal(run(env, 'activeLocale()'), 'pt');
  assert.equal(run(env, 'tr("runningTasks")'), 'Tarefas em execução');
  assert.equal(run(env, 'tx("Start demo","Iniciar demonstração")'), 'Iniciar demonstração');
  run(env, '_ctx.i18n.locale="en-US"; localeOverrideAtom.set("pt")');
  assert.equal(run(env, 'activeLocale()'), 'pt');
  assert.equal(run(env, 'tr("kpiTodo")'), 'A fazer');
  run(env, 'localeOverrideAtom.set("en")');
  assert.equal(run(env, 'activeLocale()'), 'en');
  assert.equal(run(env, 'tx("Activity","Atividade")'), 'Activity');
});

test('locale toggle switches EN/PT and persists the stored override', () => {
  const env = load();
  env.__log = [];
  run(env, '_ctx={storage:{get:(k,d)=>d,set:(k,v)=>__log.push([k,v])},i18n:{locale:"en-US"}}');
  run(env, 'togglePluginLocale()');
  assert.equal(run(env, 'activeLocale()'), 'pt');
  assert.equal(JSON.stringify(env.__log), '[["locale","pt"]]');
  assert.equal(run(env, 'tr("loading")'), 'Carregando Team Radar…');
  run(env, 'togglePluginLocale()');
  assert.equal(run(env, 'activeLocale()'), 'en');
  assert.equal(JSON.stringify(env.__log), '[["locale","pt"],["locale","en"]]');
  assert.equal(run(env, 'tr("loading")'), 'Loading Team Radar…');
});

test('registration follows app locale and stored override while defaulting to EN', () => {
  for (const [appLocale, stored, expected] of [
    ['en-US', null, 'en'], ['pt-BR', null, 'pt'], ['en-US', 'pt', 'pt'], ['pt-BR', 'en', 'en'],
  ]) {
    const env = load();
    const store = new Map();
    if (stored) store.set('locale', stored);
    const storage = {
      get: (key, fallback) => store.has(key) ? store.get(key) : fallback,
      set: (key, value) => { store.set(key, value); },
    };
    let bundles = null;
    const ctx = {
      storage,
      i18n: {locale: appLocale, register: value => { bundles = value; }, onLocaleChange: () => () => {}},
      register: () => () => {},
      registerMany: () => () => {},
      rest: async path => path === '/boards'
        ? {ok: true, boards: []}
        : {ok: true, board: 'lab', summary: {counts: {}}, active_flows: [], members: []},
      setInterval: () => () => {},
      onDispose: () => {},
    };
    env.__plugin.register(ctx);
    assert.equal(run(env, 'activeLocale()'), expected, `${appLocale}/${stored}`);
    assert.ok(bundles && bundles.en && bundles.pt);
  }
});

test('follows SDK app locale through ctx.i18n.t without a locale property', () => {
  const env = load();
  renderEnv(env);
  let runtime = 'en';
  let bundles = null;
  let listener = null;
  const storage = {get: (key, fallback) => fallback, set: () => {}};
  const ctx = {
    storage,
    i18n: {
      register: value => { bundles = value; },
      t: key => (bundles?.[runtime]?.[key]) ?? bundles?.en?.[key] ?? key,
      onLocaleChange: next => { listener = next; return () => {}; },
    },
    register: () => () => {},
    registerMany: () => () => {},
    rest: async path => path === '/boards'
      ? {ok: true, boards: []}
      : {ok: true, board: 'lab', summary: {counts: {}}, active_flows: [], members: []},
    setInterval: () => () => {},
    onDispose: () => {},
  };
  env.__plugin.register(ctx);
  assert.equal(run(env, 'activeLocale()'), 'en');
  runtime = 'pt-br';
  listener();
  assert.equal(run(env, 'activeLocale()'), 'pt');
  assert.equal(run(env, 'tr("runningTasks")'), 'Tarefas em execução');
  assert.equal(run(env, 'appLocaleTickAtom.get()'), 1);
});

test('demo is always available on active boards, localized and isolated', () => {
  const env = load();
  run(env, '_ctx={i18n:{locale:"pt-BR"}}');
  run(env, 'liveDataAtom.set({ok:true,board:"lab",active_flows:[{profile:"Nova",task_id:"t1",task_title:"T",total_tokens:10}],summary:{counts:{running:1}}})');
  const render = mountPage(env);
  const tree = render();
  assert.ok(JSON.stringify(tree).includes('Iniciar demonstração'));
  assert.ok(JSON.stringify(tree).includes('Alertas'));
  const button = find(tree, node => node.type === 'button' && node.children === 'Iniciar demonstração');
  assert.ok(button, 'Start demo button should be present while a board is active');
  button.onClick();
  const demoT = render();
  const text = JSON.stringify(demoT);
  for (const label of ['Sair da demonstração', 'Visão geral', 'Atividade', 'Consumo', 'Alertas']) {
    assert.ok(text.includes(label), label);
  }
  assert.ok(text.includes('Gerar relatório'));
  assert.ok(text.includes('Tarefa simulada em execução'));
  assert.equal(run(env, 'liveDataAtom.get().board'), 'lab');
  assert.equal(run(env, 'liveDataAtom.get().active_flows.length'), 1);
  assert.equal(env.restCalls, 0);
});

test('Portuguese audit covers states, badges, tooltips, units, errors, samples and event kinds', () => {
  const env = load();
  renderEnv(env);
  env.useValue = atom => atom.get();
  run(env, '_ctx={i18n:{locale:"pt-BR"}}');

  const member = env.MemberCard({
    m: {
      profile: 'Ana', state: 'blocked', counts: {blocked: 1, todo: 2, ready: 0, running: 0},
      configured_model: 'A',
      latest_session: {session_id: 's1', subagents: [{session_id: 'c1', model: 'M', active: true}], recent_tools: [{name: 'read_file', timestamp: 1}]},
      active_flows: [{profile: 'Ana', task_id: 't1', task_title: 'Tarefa', model_status: 'override', tool_call_count: 3, elapsed_seconds: 10}],
    },
    flowsByProfile: {},
  });
  const memberText = JSON.stringify(member);
  for (const expected of ['bloqueado', 'Substituição', '3 ferramentas', 'A fazer']) {
    assert.ok(memberText.includes(expected), expected);
  }

  const flow = {
    profile: 'Ana', task_id: 't1', task_title: 'Tarefa', elapsed_seconds: 10,
    model_status: 'fallback', configured_model: 'A', actual_model: 'B',
    total_tokens: 2000000, context_tokens: 160000, input_tokens: 1000, output_tokens: 50,
    cache_read_tokens: 5, reasoning_tokens: 20, tool_call_count: 4, api_call_count: 2,
    stalled: true, high_burn: true, heartbeat_age_seconds: 200, pid_alive: false,
    recent_tools: [{name: 'read_file', timestamp: 1}],
    subagents: [{session_id: 'c1', model: 'M', active: true, tool_call_count: 2}],
  };
  const card = JSON.stringify(env.DockedFlowCard({flow}));
  for (const expected of [
    'Detalhes técnicos', 'TRAVADO', 'ALTO CONSUMO', 'PID do worker morto',
    'Tokens de raciocínio', 'Leitura/gravação de cache', 'ferramentas', 'Troca de modelo',
  ]) {
    assert.ok(card.includes(expected), expected);
  }
  const heartbeatCard = JSON.stringify(env.DockedFlowCard({flow: {...flow, pid_alive: true}}));
  assert.ok(heartbeatCard.includes('Último sinal'));

  const notice = JSON.stringify(env.ConnectionNotice({error: 'board'}));
  assert.ok(notice.includes('Quadro indisponível'));
  assert.ok(notice.includes('Tentar novamente'));

  assert.equal(env.insightsEventLabel('started'), 'Iniciada');
  assert.equal(env.insightsEventLabel('updated'), 'Atualizada');
  assert.equal(env.insightsEventLabel('completed'), 'Concluída');

  const snap = env.demoSnapshot(0);
  assert.match(JSON.stringify(snap), /Gerar relatório/);
  assert.match(JSON.stringify(snap), /Tarefa simulada em execução/);
  assert.equal(typeof snap.active_flows[0].recent_tools[0], 'object');
  assert.ok(snap.active_flows[0].recent_tools[0].name);

  run(env, `liveDataAtom.set(${JSON.stringify({
    ok: true, board: 'lab', active_flows: [flow],
    members: [{profile: 'Ana', state: 'blocked', counts: {blocked: 1}, blocked_tasks: [{id: 7, title: 'Tarefa bloqueada', block_reason: 'Motivo'}]}],
    summary: {counts: {running: 1, blocked: 1}},
    fallback_alerts: [{profile: 'Ana', task_id: 't1', expected_model: 'A', actual_model: 'B', live: true, when: 1700000000}],
  })})`);
  const pane = JSON.stringify(env.RadarDockedPane());
  for (const expected of [
    'Em execução', 'Bloqueadas', 'Trocas de modelo', 'Equipe',
    'Abrir página completa do Team Radar', 'Atualizar agora', 'Ocultar painel Team Radar',
  ]) {
    assert.ok(pane.includes(expected), expected);
  }
});

test('Portuguese page localizes fallback LIVE badge and keeps view controls', () => {
  const env = load();
  run(env, '_ctx={i18n:{locale:"pt-BR"}}');
  run(env, `liveDataAtom.set(${JSON.stringify({
    ok: true, board: 'lab', active_flows: [], members: [],
    summary: {counts: {}, fallback_count: 1},
    fallback_alerts: [{profile: 'Ana', task_id: 't1', expected_model: 'A', actual_model: 'B', live: true, when: 1700000000}],
  })})`);
  const render = mountPage(env);
  const text = JSON.stringify(render());
  for (const label of ['Visão geral', 'Atividade', 'Consumo', 'Alertas', 'Iniciar demonstração', 'AO VIVO', 'PT']) {
    assert.ok(text.includes(label), label);
  }
});

test('English default preserves screenshot controls and Technical details', () => {
  const env = load();
  run(env, 'liveDataAtom.set({ok:true,board:"lab",active_flows:[{profile:"Nova",task_id:"t1",task_title:"T",total_tokens:10,elapsed_seconds:5}],summary:{counts:{running:1}}})');
  const render = mountPage(env);
  const tree = render();
  for (const label of ['Start demo', 'Overview', 'Activity', 'Usage', 'Alerts', 'EN']) {
    assert.ok(JSON.stringify(tree).includes(label), label);
  }
  const button = find(tree, node => node.type === 'button' && node.children === 'Start demo');
  button.onClick();
  const demoText = JSON.stringify(render());
  for (const label of ['Exit demo', 'Overview', 'Activity', 'Usage', 'Alerts']) {
    assert.ok(demoText.includes(label), label);
  }
  const details = JSON.stringify(env.DockedFlowCard({flow: {profile: 'Nova', task_id: 't1', task_title: 'T', total_tokens: 10}}));
  assert.ok(details.includes('Technical details'));
});

const flush = () => new Promise(resolve => setImmediate(resolve));
function pinned(store, respond) {
  const env = load();
  env.useValue = atom => atom.get();
  env.jsx = env.jsxs = (type, props, key) => ({...props, type, key});
  const calls = [];
  let pane, tick;
  const dispose = env.__plugin.register({
    storage: store,
    registerMany: () => () => {},
    register: spec => { pane = spec; return () => { pane = null; }; },
    setInterval: fn => { assert.equal(tick, undefined); tick = fn; return () => {}; },
    rest: async path => {
      calls.push(path);
      if (path === '/boards') return {boards: [{slug: 'lab'}]};
      return respond(path);
    },
  });
  const render = () => pane.render().type();
  const toggle = () => find(render(), n => n.type === 'input' && n.checked !== undefined);
  // These tests exercise responses; polling.mjs covers the pace.
  const due = () => { run(env, '_ticksSincePoll = Infinity'); tick(); };
  return {env, calls, tick: due, render, toggle, dispose};
}

const group = board => ({board, active_flows: [{profile: 'agent', task_id: 'same',
  task_title: `work-${board}`, actual_model: 'test-model', total_tokens: 123}]});
const single = {ok: true, board: 'lab', summary: {counts: {done: 5}}, active_flows: []};

test('pinned scope survives pane remount and reload, reuses cards and discovers boards on one tick', async () => {
  const store = new Map([['dockMode', 'always']]);
  let groups = [group('alpha'), group('beta')];
  const respond = path => path.includes('active_boards=true')
    ? {...single, active_boards: groups, partial: false} : single;
  const a = pinned(store, respond);
  await flush();
  assert.ok(a.toggle(), 'offer All active boards even with one known board');
  assert.equal(a.toggle().checked, false);
  assert.deepEqual(a.calls, ['/boards', '/live']);
  a.toggle().onChange({target: {checked: true}});
  await flush();
  const tree = a.render();
  for (const slug of ['alpha', 'beta']) {
    const section = find(tree, n => n.type === 'section' && n.key === slug);
    assert.ok(section);
    const card = find(section, n => n.type === a.env.DockedFlowCard);
    const details = card.type(card);
    assert.ok(find(details, n => n.type === 'details'));
    assert.match(JSON.stringify(details), /test-model/);
    assert.match(JSON.stringify(details), /tot 123/);
  }
  assert.equal(a.toggle().checked, true);
  assert.equal(run(a.env, 'selectedBoardAtom.get()'), 'lab');
  assert.equal(run(a.env, 'liveDataAtom.get().active_flows.length'), 0);
  a.dispose();
  const b = pinned(store, respond);
  await flush();
  assert.equal(b.toggle().checked, true);
  groups = [group('new')];
  b.calls.length = 0;
  b.tick();
  await flush();
  assert.deepEqual(b.calls, ['/live?board=lab&active_boards=true']);
  assert.match(JSON.stringify(b.render()), /work-new/);
  assert.doesNotMatch(JSON.stringify(b.render()), /work-alpha|work-beta/);
  b.toggle().onChange({target: {checked: false}});
  await flush();
  assert.equal(b.calls.at(-1), '/live?board=lab');
  assert.doesNotMatch(JSON.stringify(b.render()), /work-new/);
  b.dispose();
});

test('pinned partial and unsupported responses never show stale work or idle', async () => {
  const store = new Map([['dockMode', 'always'], ['allActiveBoards', true]]);
  let result = {...single, ok: false, active_boards: [group('healthy')], partial: true};
  const pane = pinned(store, () => result);
  await flush();
  const text = () => JSON.stringify(pane.render());
  assert.match(text(), /work-healthy/);
  assert.match(text(), /Incomplete/);
  result = {...single, active_boards: [], partial: true};
  pane.tick();
  await flush();
  assert.match(text(), /Incomplete/);
  assert.doesNotMatch(text(), /work-healthy/);
  assert.ok(!text().includes(pane.env.tr('noActive')));
  result = single; // Older server ignores the query parameter.
  pane.tick();
  await flush();
  assert.match(text(), /unavailable/);
  assert.equal(run(pane.env, 'liveDataAtom.get().board'), 'lab');
  result = {...single, active_boards: [], partial: false};
  pane.tick();
  await flush();
  assert.ok(text().includes(pane.env.tr('noActive')));
  pane.dispose();
});

test('pinned scope drops late responses after toggling twice and skips busy ticks', async () => {
  const store = new Map([['dockMode', 'always'], ['allActiveBoards', true]]);
  const pending = [];
  const pane = pinned(store, () => new Promise(resolve => pending.push(resolve)));
  pane.toggle().onChange({target: {checked: false}});
  pane.toggle().onChange({target: {checked: true}});
  pending.shift()({...single, active_boards: [group('late')], partial: false});
  await flush();
  assert.doesNotMatch(JSON.stringify(pane.render()), /work-late/);
  pane.tick();
  pane.tick();
  pending.shift()({...single, active_boards: [group('fresh')], partial: false});
  await flush();
  assert.match(JSON.stringify(pane.render()), /work-fresh/);
  assert.equal(pending.length, 0);
  pane.env.setDockMode('hidden');
  pane.tick();
  assert.equal(pane.calls.at(-1), '/live?board=lab');
  pending.shift()(single);
  await flush();
  pane.dispose();
});
