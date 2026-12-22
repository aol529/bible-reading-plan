import vm from 'node:vm';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const load = file=>fs.readFileSync(new URL('../'+file,import.meta.url),'utf8');
function browser(){
  const controls={}, data=new Map();
  const store={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
  const el=id=>controls[id]??={showModal(){this.open=true},close(){this.open=false}};
  const document={getElementById:id=>id.startsWith('backup-')?el(id.slice(7)):null,addEventListener(){}};
  const ctx=vm.createContext({localStorage:store,sessionStorage:store,document,location:{reload(){}},window:{addEventListener(){}},setTimeout(){},queueMicrotask});
  vm.runInContext(load('sync.js')+'\n'+load('data-prayers.js')+'\n'+load('schedule.js')+'\n'+load('study.js')+'\n'+load('prayer.js')+'\n'+load('reader.js')+'\n'+load('backup.js')+'\nthis.backup=FullBackup;this.BrpSync=window.BrpSync;',ctx);
  const api={preferences:()=>({plan:'nt90',translation:'kjv',theme:'dark'}),today:()=>'',known:key=>key==='nt90:1',
    plans:['nt90'],chapters:{John:21},supports:()=>true,apply:p=>api.applied=p,download:(n,s)=>api.file=JSON.parse(s)};
  ctx.backup.mount(api);
  return {el,data,api,sync:ctx.BrpSync,async preview(file){
    el('file').files=[{text:async()=>JSON.stringify(file)}];await el('file').onchange();
  }};
}
// Phase 11: prayer journal entries (prayer.js) and their place in full backups.
const ctx = vm.createContext({});
vm.runInContext(load('prayer.js') + '\nthis.P=BrpPrayer;', ctx);
const P = ctx.P;
const e = {d: '2026-12-01', u: '2026-12-20', t: 'Healing for a friend', c: 'health', r: 'James 5:15', n: 'Private', rem: 1, pc: 4, pl: '2026-12-20'};
const value = P.encode(e);
assert.equal(value, '{"d":"2026-12-01","u":"2026-12-20","t":"Healing for a friend","c":"health","r":"James 5:15","n":"Private","rem":1,"pc":4,"pl":"2026-12-20"}');
assert.equal(P.parse(value).t, 'Healing for a friend');
// Prayed today counts once a day.
const once = P.prayed(P.parse(value), '2026-12-22');
assert.equal(once.pc, 5); assert.equal(once.pl, '2026-12-22');
assert.equal(P.prayed(once, '2026-12-22').pc, 5);
// Answered with a testimony; a testimony without an answer is refused.
const answered = P.encode({...e, ad: '2026-12-22', tm: 'Recovered fully'});
assert.equal(P.parse(answered).tm, 'Recovered fully');
assert.equal(P.encode({...e, tm: 'x'}).includes('"tm"'), false);
for (const b of [
  '{"d":"2026-12-01","u":"2026-12-20","t":"x","c":"pets"}', '{"d":"2026-12-01","u":"2026-12-20","t":" ","c":"family"}',
  '{"d":"2026-13-01","u":"2026-12-20","t":"x","c":"family"}', '{"d":"2026-12-01","u":"2026-12-20","t":"x","c":"family","rem":2}',
  '{"d":"2026-12-01","u":"2026-12-20","t":"x","c":"family","pc":0}', '{"d":"2026-12-01","u":"2026-12-20","t":"x","c":"family","tm":"y"}',
  '{"d":"2026-12-01","u":"2026-12-20","t":"x","c":"family","zz":1}', 'nope', 7, null,
]) assert.equal(P.parse(b), null, String(b));
assert.equal(P.exportText([{id: 'a', e: P.parse(answered)}]),
  '\nPRAYER JOURNAL\n\nHealing for a friend (Health, since 2026-12-01)\n  Scripture: James 5:15\n  Reflections: Private\n  Prayed 4 times, last 2026-12-20\n  Answered 2026-12-22: Recovered fully\n');

// Backups carry requests (field "requests", apart from the shelf's "prayers").
const src = browser();
src.sync.putAll([['pr:20261201-abc', value]]);
src.el('export').onclick();
const file = src.api.file;
assert.equal(file.requests['20261201-abc'], value);
const dst = browser(); await dst.preview(file); assert.match(dst.el('summary').textContent, /requests \+1/); dst.el('confirm').onclick();
assert.equal(dst.sync.value('pr:20261201-abc'), value);
const old = structuredClone(file); delete old.requests;
const d2 = browser(); await d2.preview(old); assert.equal(d2.el('dialog').open, true);
const t = browser(); await t.preview({...file, requests: {'20261201-abc': '{"bad":1}'}}); assert.notEqual(t.el('dialog').open, true);
console.log('phase11 ok');
