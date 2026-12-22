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
  vm.runInContext(load('sync.js')+'\n'+load('data-prayers.js')+'\n'+load('schedule.js')+'\n'+load('study.js')+'\n'+load('reader.js')+'\n'+load('backup.js')+'\nthis.backup=FullBackup;this.BrpSync=window.BrpSync;',ctx);
  const api={preferences:()=>({plan:'nt90',translation:'kjv',theme:'dark'}),today:()=>'',known:key=>key==='nt90:1',
    plans:['nt90'],chapters:{John:21},supports:()=>true,apply:p=>api.applied=p,download:(n,s)=>api.file=JSON.parse(s)};
  ctx.backup.mount(api);
  return {el,data,api,sync:ctx.BrpSync,async preview(file){
    el('file').files=[{text:async()=>JSON.stringify(file)}];await el('file').onchange();
  }};
}
// Phase 10: study journal entries (study.js) and their place in full backups.
const ctx = vm.createContext({});
vm.runInContext(load('study.js') + '\nthis.S=BrpStudy;', ctx);
const S = ctx.S, chapters = {John: 21, Ruth: 4};
const entry = {d: '2026-12-20', u: '2026-12-22', label: 'Ruth 1:16–17', ref: 'Ruth|1|16', end: 17, s: 'Where you go, I will go', o: 'Loyalty', a: '', p: 'Lord, make me faithful'};
const value = S.encode(entry);
assert.equal(value, JSON.stringify({d: '2026-12-20', u: '2026-12-22', label: 'Ruth 1:16–17', ref: 'Ruth|1|16', end: 17, s: 'Where you go, I will go', o: 'Loyalty', p: 'Lord, make me faithful'}));
assert.equal(S.parse(value, chapters).o, 'Loyalty');
assert.ok(S.parse(S.encode({d: '2026-12-22', u: '2026-12-22', label: 'December 22 · 1 Peter 1-5', plan: 'daily:December:22', o: 'x'}), chapters));
const bad = [
  '{"d":"2026-02-30","u":"2026-12-22","label":"x","o":"a"}', '{"d":"2026-12-22","u":"2026-12-22","label":"","o":"a"}',
  '{"d":"2026-12-22","u":"2026-12-22","label":"x","ref":"Ruth|9|1"}', '{"d":"2026-12-22","u":"2026-12-22","label":"x","ref":"Ruth|1|16","end":16}',
  '{"d":"2026-12-22","u":"2026-12-22","label":"x","end":3}', '{"d":"2026-12-22","u":"2026-12-22","label":"x","plan":"<b>"}',
  '{"d":"2026-12-22","u":"2026-12-22","label":"x","extra":1}', JSON.stringify({d: '2026-12-22', u: '2026-12-22', label: 'x', o: 'y'.repeat(2001)}),
  '{"d":"2026-13-01","u":"2026-12-22","label":"x","o":"a"}', 'not json', 5, null,
];
for (const b of bad) assert.equal(S.parse(b, chapters), null, String(b).slice(0, 60));
assert.match(S.newId('2026-12-22'), /^20261222-[a-z0-9]{1,6}$/);
assert.equal(S.exportText([{id: 'x', e: S.parse(value, chapters)}]),
  '\nSTUDY JOURNAL\n\nRuth 1:16–17 (2026-12-20)\n  Scripture: Where you go, I will go\n  Observation: Loyalty\n  Prayer: Lord, make me faithful\n');

// Backups carry study entries; bad ones are refused; older backups without them still restore.
const src = browser();
src.sync.putAll([['study:20261222-abc', S.encode({...entry, ref: 'John|3|16', end: undefined, label: 'John 3:16'})]]);
src.el('export').onclick();
const file = src.api.file;
assert.equal(Object.keys(file.study).length, 1);
const dst = browser(); await dst.preview(file); assert.match(dst.el('summary').textContent, /study \+1/); dst.el('confirm').onclick();
assert.equal(JSON.parse(dst.sync.value('study:20261222-abc')).label, 'John 3:16');
const old = structuredClone(file); delete old.study;
const d2 = browser(); await d2.preview(old); assert.equal(d2.el('dialog').open, true);
for (const b of [{'bad id!': file.study['20261222-abc']}, {'20261222-abc': '{"d":"x"}'}]) {
  const t = browser(); await t.preview({...file, study: b}); assert.notEqual(t.el('dialog').open, true);
}
console.log('phase10 ok');
