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
  vm.runInContext(load('sync.js')+'\n'+load('data-prayers.js')+'\n'+load('schedule.js')+'\n'+load('reader.js')+'\n'+load('backup.js')+'\nthis.backup=FullBackup;this.BrpSync=window.BrpSync;',ctx);
  const api={preferences:()=>({plan:'nt90',translation:'kjv',theme:'dark'}),today:()=>'',known:key=>key==='nt90:1',
    plans:['nt90'],chapters:{John:21},supports:()=>true,apply:p=>api.applied=p,download:(n,s)=>api.file=JSON.parse(s)};
  ctx.backup.mount(api);
  return {el,data,api,sync:ctx.BrpSync,async preview(file){
    el('file').files=[{text:async()=>JSON.stringify(file)}];await el('file').onchange();
  }};
}
// Phase 8: bookmarks travel in full backups; older backups without them still restore.
const src=browser();
src.sync.putAll([['bm:John|3|16','2026-12-22:17'],['bm:John|1|1','2026-12-20'],['note:John|3|16','Faith']]);
src.el('export').onclick();
const file=src.api.file;
assert.deepEqual(file.bookmarks,{'John|3|16':'2026-12-22:17','John|1|1':'2026-12-20'});
const dst=browser();
await dst.preview(file);
assert.match(dst.el('summary').textContent,/bookmarks \+2/);
dst.el('confirm').onclick();
assert.equal(dst.sync.value('bm:John|3|16'),'2026-12-22:17');
assert.equal(dst.sync.value('bm:John|1|1'),'2026-12-20');
// An older backup has no bookmarks field.
const old=structuredClone(file); delete old.bookmarks;
const dst2=browser(); await dst2.preview(old); assert.equal(dst2.el('dialog').open,true);
// Bad bookmarks are refused, and nothing is imported.
for(const bad of [{'John|3|16':'2026-02-30'},{'John|3|16':'2026-12-22:16'},{'John|3|16':'2026-12-22:x'},{'John|30|1':'2026-12-22'},{'John|3|16':7}]){
  const t=browser(); await t.preview({...file,bookmarks:bad});
  assert.notEqual(t.el('dialog').open,true,JSON.stringify(bad));
  assert.equal(t.sync.value('note:John|3|16'),null);
}
console.log('phase8 ok');
