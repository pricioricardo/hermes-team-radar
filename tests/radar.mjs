import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const src=readFileSync(new URL('../desktop/plugin.js',import.meta.url),'utf8');
function load(){
 const env=vm.createContext({atom:v=>({get:()=>v,set:n=>v=n}),console,setTimeout,clearTimeout,PANES_AREA:'panes'});
 vm.runInContext(src.slice(src.indexOf('const ID =')).replace('export default {','const plugin = {'),env);
 return env;
}
const live=(f=[],counts={})=>({ok:true,board:'test',summary:{counts},active_flows:f});
test('health prioritizes connectivity, dead workers, loop, blocking and drift over running',()=>{
 const {health}=load();assert.equal(typeof health,'function');
 assert.equal(health(live(),'network').level,'offline');
 assert.equal(health(live([{pid_alive:false}])).level,'critical');
 assert.equal(health(live([{loop_reason:'repeat'}])).level,'degraded');
 assert.equal(health(live([{}],{blocked:1})).level,'degraded');
 assert.equal(health(live([{model_status:'fallback'}])).level,'attention');
 assert.equal(health(live([{high_burn:true}])).level,'attention');
 assert.equal(health(live([{}])).level,'healthy');
 assert.equal(health(live()).level,'idle');
 assert.equal(health(null).level,'loading');
});
test('sample changes over time without touching live data or sending requests',()=>{
 const env=load();assert.equal(typeof env.demoSnapshot,'function');
 const a=env.demoSnapshot(0),b=env.demoSnapshot(2);
 assert.equal(a.board,'DEMO');assert.ok(a.history.usage.length && a.history.events.length);
 assert.notEqual(a.active_flows[0].total_tokens,b.active_flows[0].total_tokens);
 assert.equal(vm.runInContext('liveDataAtom.get()',env),null);
});
test('a board switch supersedes in-flight work and loads the selected board without waiting for polling', async () => {
  const env = load();
  const get = code => vm.runInContext(code, env);
  let resolveFirst;
  const calls = [];
  const rest = (url) => {
    calls.push(url);
    if (calls.length === 1) return new Promise(resolve => { resolveFirst = resolve; });
    return Promise.resolve({ok: true, board: 'new', summary: {counts: {}}});
  };
  env.rest = rest;
  get('_ctx = {rest: rest}');
  get('selectedBoardAtom.set("old")');
  const first = env.pollLiveOnce();
  env.switchBoard('new');
  resolveFirst({ok: true, board: 'old', summary: {counts: {}}});
  await first;
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(calls, ['/live?board=old', '/live?board=new']);
  assert.equal(get('liveDataAtom.get().board'), 'new');
  assert.equal(get('liveErrorAtom.get()'), null);
});
test('reject missing backend, clear stale snapshot and ignore late responses from previous board',async()=>{
 const env=load();const get=code=>vm.runInContext(code,env);
 get('_ctx={rest:async()=>({})};liveDataAtom.set({ok:true,board:"test"})');
 await env.pollLiveOnce();assert.equal(get('liveDataAtom.get()'),null);assert.ok(get('liveErrorAtom.get()'));
 get('_ctx.rest=async()=>({ok:true,board:"previous",summary:{counts:{}}})');
 const pending=env.pollLiveOnce();get('selectedBoardAtom.set("new")');await pending;
 assert.equal(get('liveDataAtom.get()'),null);
});
test('compact view hides technical data behind native disclosure and surfaces warnings',()=>{
 const env=load();env.jsx=env.jsxs=(type,props)=>({type,...props});
 const card=env.DockedFlowCard({flow:{profile:'Test',task_id:'t',total_tokens:1000,loop_reason:'repeat'}});
 assert.ok(card.children.find(x=>x?.type==='details'&&!x.open));
 assert.ok(JSON.stringify(card).includes('Possible loop'));
});
test('overview offers a demo and secondary views without putting analytics on the dock',()=>{
 const env=load();env.jsx=env.jsxs=(type,props)=>({type,...props});env.useState=v=>[v,()=>{}];env.useEffect=()=>{};env.useCallback=f=>f;env.useValue=a=>a.get();
 vm.runInContext('liveDataAtom.set({ok:true,board:"lab",summary:{counts:{}}})',env);
 const page=JSON.stringify(env.TeamRadarPage({ctx:{}}));
 for(const label of ['Activity','Usage','Alerts','Start demo'])assert.ok(page.includes(label),label);
 assert.ok(!JSON.stringify(env.RadarDockedPane()).includes('Start demo'));
});
test('chip signals outage without showing obsolete totals, popover sums live usage',()=>{
 const env=load();env.jsx=env.jsxs=(type,props)=>({type,...props});env.useValue=a=>a.get();env.useState=v=>[v,()=>{}];
 Object.assign(env,{Tip:null,Popover:'popover',PopoverTrigger:'trigger'});
 vm.runInContext('liveErrorAtom.set("backend")',env);
 assert.match(JSON.stringify(env.RadarStatusChip()),/Offline/);
 vm.runInContext('liveErrorAtom.set(null);liveDataAtom.set({ok:true,active_flows:[{task_id:"a",profile:"N",total_tokens:100,cost_usd:0.25},{task_id:"b",profile:"T",total_tokens:200,cost_usd:0.1}]})',env);
 const pop=JSON.stringify(env.RadarPopoverCard({}));assert.match(pop,/300 tokens/);assert.match(pop,/0.35/);
});
test('idle profiles stay hidden until requested even if all are idle',()=>{
 const env=load();env.jsx=env.jsxs=(type,props)=>({type,...props});env.useValue=a=>a.get();
 vm.runInContext('liveDataAtom.set({ok:true,board:"lab",members:[{profile:"QuietExample",state:"idle",counts:{}}],summary:{counts:{}}})',env);
 assert.equal(JSON.stringify(env.RadarDockedPane()).includes('QuietExample'),false);
 const find=n=>!n||typeof n!=="object"?null:n.type==="button"&&String(n.children).includes('Idle')?n:Object.values(n).map(find).find(Boolean);
 const toggle=find(env.RadarDockedPane());assert.ok(toggle);toggle.onClick();
 assert.equal(JSON.stringify(env.RadarDockedPane()).includes('QuietExample'),true);
});
