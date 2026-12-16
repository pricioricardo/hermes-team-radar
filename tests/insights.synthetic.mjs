import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';

const now = Date.UTC(2026, 5, 25, 12);
const event = (profile, task_id, offset = 0) => ({ ts: now / 1000 + offset, profile, task_id, kind: 'claimed', prompt: 'PRIVATE fixture' });
const history = (events = [], usage = [], extra = {}) => ({ ok: true, board: 'synthetic', events, usage, partial: false, ...extra });
const renderJsx = (type, props, key) => typeof type === 'function' ? type(props) : ({ type, props, key });
const settle = () => new Promise(resolve => setImmediate(resolve));

function mount({ rest = () => assert.fail('Unexpected request'), pt = false, env = {} } = {}) {
  const hooks = [];
  let index;
  let pending;
  const plugin = new URL('../desktop/plugin.js', import.meta.url);
  const source = readFileSync(plugin, 'utf8').split('// BEGIN insights')[1].split('// END insights')[0];
  const component = runInNewContext(`${source}\n(typeof Insights === 'function' ? Insights : null)`, {
    _ctx: { rest }, tx: (en, br) => pt ? br : en,
    jsx: renderJsx, jsxs: renderJsx,
    Date: class extends Date { static now() { return now; } },
    useState(initial) {
      const slot = hooks[index++] ?? (hooks[index - 1] = { value: typeof initial === 'function' ? initial() : initial });
      return [slot.value, value => { slot.value = typeof value === 'function' ? value(slot.value) : value; }];
    },
    useEffect(effect, deps) {
      const slot = hooks[index++] ?? (hooks[index - 1] = {});
      if (!slot.deps || !deps || deps.some((value, i) => !Object.is(value, slot.deps[i]))) {
        pending.push(() => {
          slot.cleanup?.();
          slot.cleanup = effect();
          slot.deps = deps;
        });
      }
    }, ...env,
  }, { filename: 'insights.js' });
  assert.equal(typeof component, 'function', 'Insights component is not implemented');
  return ({ tab = 'activity', board = 'synthetic', demo = null } = {}) => {
    index = 0;
    pending = [];
    const tree = component({ tab, board, demo });
    pending.forEach(run => run());
    return tree;
  };
}

function* walk(tree) {
  if (Array.isArray(tree)) {
    for (const child of tree) yield* walk(child);
  } else if (tree != null && typeof tree !== 'boolean') {
    yield tree;
    if (typeof tree === 'object') yield* walk(tree.props.children);
  }
}
const text = tree => [...walk(tree)].filter(node => ['string', 'number'].includes(typeof node)).join(' ');
const controls = (tree, type) => [...walk(tree)].filter(node => node.type === type);
const select = (tree, name) => controls(tree, 'select').find(node => node.props['aria-label'] === name);
const button = (tree, name) => controls(tree, 'button').find(node => text(node) === name);

test('demo timeline sorts newest first, filters by agent and keeps private fields out', () => {
  const render = mount();
  const args = { demo: history([event('Agent A', 'task-old', -3600), event('Agent B', 'task-new')]) };
  let tree = render(args);
  assert.match(text(tree), /task-new.*task-old/);
  assert.doesNotMatch(text(tree), /PRIVATE/);
  select(tree, 'Agent').props.onChange({ target: { value: 'Agent A' } });
  tree = render(args);
  assert.match(text(tree), /task-old/);
  assert.doesNotMatch(text(tree), /task-new/);
});

test('period and project scope requests, suppress late or stale history and allow refresh', async () => {
  const calls = [];
  const render = mount({ rest: url => new Promise(resolve => calls.push({ url, resolve })) });
  const first = { board: 'project/a' };
  const second = { board: 'project/b' };
  assert.match(text(render(first)), /Loading history/);
  assert.equal(calls[0].url, '/history?board=project%2Fa&days=7');
  let tree = render(second);
  assert.match(text(tree), /Project.*project\/b/);
  select(tree, 'Period').props.onChange({ target: { value: '30' } });
  tree = render(second);
  assert.deepEqual(calls.map(call => call.url), ['/history?board=project%2Fa&days=7', '/history?board=project%2Fb&days=7', '/history?board=project%2Fb&days=30']);
  calls[2].resolve(history([event('Agent B', 'right-project')], [], { board: second.board }));
  await settle();
  assert.match(text(render(second)), /right-project/);
  calls[1].resolve(history([event('Agent B', 'wrong-period')], [], { board: second.board }));
  calls[0].resolve(history([event('Agent A', 'wrong-project')], [], { board: first.board }));
  await settle();
  tree = render(second);
  assert.doesNotMatch(text(tree), /wrong-/);
  button(tree, 'Refresh').props.onClick();
  tree = render(second);
  assert.doesNotMatch(text(tree), /right-project/);
  assert.equal(calls[3].url, '/history?board=project%2Fb&days=30');
});

test('live history does not display a payload for another board and localizes recovery', async () => {
  let attempts = 0;
  const render = mount({ pt: true, rest: () => ++attempts === 1 ? history([event('Agent A', 'wrong-board')], [], { board: 'other' }) : history([], [], { partial: true }) });
  render();
  await settle();
  let tree = render();
  assert.match(text(tree), /Não foi possível carregar o histórico/);
  assert.doesNotMatch(text(tree), /wrong-board/);
  button(tree, 'Atualizar').props.onClick();
  render();
  await settle();
  assert.match(text(render()), /Histórico parcial/);
});

test('demo respects rolling period and never requests history', () => {
  const render = mount();
  const args = { demo: history([event('Agent A', 'older-event', -9 * 86400), event('Agent A', 'recent-event')]) };
  const tree = render(args);
  assert.match(text(tree), /recent-event/);
  assert.doesNotMatch(text(tree), /older-event/);
  select(tree, 'Period').props.onChange({ target: { value: '30' } });
  assert.match(text(render(args)), /older-event/);
});

const section = (tree, name) => controls(tree, 'section').find(node => text(controls(node, 'h3')[0]) === name);
const session = (profile, model, tokens, cost, extra = {}) => ({ ts: now / 1000, profile, task_id: 'task-usage', model, tokens, cost, calls: 2, cache: 20, duration: 10, ...extra });

test('financial summary shows known estimates without treating missing cost as zero or a bill', () => {
  const render = mount();
  const rows = [session('Alpha', 'Model X', 220, 0.125), session('Beta', 'Model X', 31, null, { duration: null }), session('Beta', 'Model Y', 50, 0)];
  const args = { tab: 'usage', demo: history([], rows) };
  let tree = render(args);
  let summary = text(section(tree, 'Usage summary'));
  assert.match(summary, /Estimated cost.*USD\s+0\.125/);
  assert.match(summary, /not a bill/i);
  assert.match(summary, /Sessions without a cost estimate\s+1/);
  assert.match(summary, /Sessions\s+3.*Tokens\s+301.*API calls\s+6.*Cached tokens\s+60.*Recorded duration\s+20/);
  tree = render({ ...args, demo: history([], [rows[1]]) });
  summary = text(section(tree, 'Usage summary'));
  assert.match(summary, /Estimated cost\s+Unavailable/);
  assert.doesNotMatch(summary, /USD\s+0/);
  tree = render({ ...args, demo: history([], [rows[2]]) });
  assert.match(text(section(tree, 'Usage summary')), /Estimated cost\s+USD\s+0\.00/);
});

test('usage compares independent model and agent totals and respects the agent filter', () => {
  const render = mount();
  const args = { tab: 'usage', demo: history([], [session('Alpha', 'Model X', 220, 0.125), session('Beta', 'Model X', 31, null), session('Beta', 'Model Y', 50, 0)]) };
  let tree = render(args);
  assert.match(text(section(tree, 'By model')), /Model X.*Tokens\s+251.*Model Y.*Tokens\s+50/);
  assert.match(text(section(tree, 'By agent')), /Alpha.*Tokens\s+220.*Beta.*Tokens\s+81/);
  select(tree, 'Agent').props.onChange({ target: { value: 'Beta' } });
  tree = render(args);
  assert.match(text(section(tree, 'By model')), /Model X.*Estimated cost\s+Unavailable.*Tokens\s+31/);
  assert.doesNotMatch(text(section(tree, 'By agent')), /Alpha/);
});

test('UTC daily chart groups filtered sessions, includes empty dates and exposes values as text', () => {
  const render = mount();
  const rows = [session('Alpha', 'X', 25, null, { ts: now / 1000 - 72000 }), session('Alpha', 'Y', 75, null, { ts: now / 1000 - 70000 }), session('Beta', 'X', 700, 3, { ts: now / 1000 - 71000 }), session('Alpha', 'Y', 1, 0, { ts: now / 1000 - 4 * 86400 })];
  const args = { tab: 'usage', demo: history([], rows) };
  select(render(args), 'Agent').props.onChange({ target: { value: 'Alpha' } });
  const chart = section(render(args), 'Daily usage (UTC)');
  const day = iso => controls(chart, 'li').find(row => controls(row, 'time')[0].props.dateTime === iso);
  assert.match(text(day('2026-06-24')), /Tokens:\s+100.*Estimated cost:\s+Unavailable/);
  assert.match(text(day('2026-06-21')), /Tokens:\s+1.*Estimated cost:\s+USD\s+0\.00/);
  assert.match(text(day('2026-06-23')), /Tokens:\s+0.*No sessions/);
  assert.doesNotMatch(text(chart), /700|USD\s+3\.00/);
});

test('CSV exports only filtered allowlisted cells, escapes formula prefixes and preserves missing metrics', async () => {
  const downloads = [];
  let blob;
  const revoked = [];
  const env = {
    Blob,
    URL: { createObjectURL: value => { blob = value; return 'blob:synthetic'; }, revokeObjectURL: url => revoked.push(url) },
    document: {
      createElement: () => ({ click() { downloads.push([this.href, this.download]); }, remove() {} }),
      body: { appendChild() {} },
    },
    setTimeout(fn) { fn(); },
  };
  const render = mount({ env });
  const board = '@fixture';
  const usage = [session('Alpha', '\u200B ＝fixture', 21, null, { duration: null, task_id: 'quoted,"task"\r\nrow', logs: 'PRIVATE' }), session('Beta', 'Unselected', 10, 0)];
  const args = { tab: 'usage', board, demo: history([event('Alpha', '+fixture')], usage, { board, partial: true }) };
  select(render(args), 'Agent').props.onChange({ target: { value: 'Alpha' } });
  button(render(args), 'Export CSV').props.onClick();
  assert.deepEqual(downloads[0], ['blob:synthetic', 'radar-usage.csv']);
  assert.deepEqual(revoked, ['blob:synthetic']);
  assert.match(blob.type, /^text\/csv/);
  const sheet = await blob.text();
  assert.match(sheet, /estimated_cost_usd/);
  assert.match(sheet, /"'@fixture".*"quoted,""task"" row".*"'\u200B ＝fixture",21,,2,20,/);
  assert.doesNotMatch(sheet, /PRIVATE|Unselected|\+fixture/);
  assert.equal(sheet.trim().split('\r\n').length, 2);
  button(render({ ...args, tab: 'activity' }), 'Export CSV').props.onClick();
  assert.deepEqual(downloads[1], ['blob:synthetic', 'radar-activity.csv']);
  const events = await blob.text();
  assert.match(events, /"'\+fixture","claimed"/);
  assert.doesNotMatch(events, /PRIVATE|estimated_cost_usd/);
});

test('long timelines keep the newest activity first and provide a native older-activity disclosure', () => {
  const render = mount({ pt: true });
  const rows = Array.from({ length: 45 }, (_, i) => event('Alpha', `t_${String(i).padStart(2, '0')}`, -i * 60));
  const tree = render({ demo: history(rows.reverse()) });
  const older = controls(tree, 'details')[0];
  assert.match(text(controls(older, 'summary')[0]), /Atividades anteriores/);
  assert.match(text(older), /t_44/);
  assert.doesNotMatch(text(older), /t_00/);
  assert.match(text(tree), /t_00.*Atividades anteriores.*t_44/);
});

test('returning from demo starts with no stale live history while fetching again', async () => {
  const calls = [];
  const render = mount({ rest: () => new Promise(resolve => calls.push(resolve)) });
  render();
  calls[0](history([event('Alpha', 'previous-live')]));
  await settle();
  assert.match(text(render()), /previous-live/);
  assert.match(text(render({ demo: history([event('Alpha', 'demo-only')]) })), /demo-only/);
  assert.equal(calls.length, 1);
  assert.doesNotMatch(text(render()), /previous-live|demo-only/);
  assert.equal(calls.length, 2);
});
