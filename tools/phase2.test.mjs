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
const src=browser();
src.sync.putAll([['tick:nt90:1','2024-02-29'],['start:nt90','2024-02-20'],['note:John|3|16','Faith'],['hl:John|3|16','yellow'],['private:irrelevant','SECRET']]);
src.sync.put('rt:2024-02-29|phone-1',450);
src.el('export').onclick();
const file=src.api.file;
assert.equal(file.prayers.length,2);
assert.equal(JSON.stringify(file).includes('SECRET'),false);
file.prayers.push({key:'test',title:'Personal',by:'',text:'Example'});
const dst=browser();
dst.sync.put('note:John|3|16','Local');
dst.sync.put('tick:nt90:1',1);
await dst.preview(file);
assert.equal(dst.el('dialog').open,true);
dst.el('cancel').onclick();
assert.equal(dst.sync.value('hl:John|3|16'),null);
await dst.preview(file);
dst.el('prefs').checked=true;
dst.el('confirm').onclick();
assert.equal(dst.sync.value('note:John|3|16'),'Local');
assert.equal(dst.sync.value('hl:John|3|16'),'yellow');
assert.equal(dst.sync.value('tick:nt90:1'),'2024-02-29');
assert.equal(dst.sync.value('start:nt90'),'2024-02-20');
assert.equal(dst.api.applied.theme,'dark');
assert.equal(JSON.parse(dst.data.get('brp-prayers')).length,1);
await dst.preview(file);
assert.equal(dst.el('summary').textContent.includes('+1'),false);
dst.el('cancel').onclick();
for(const invalid of [{version:3},{progress:{'nt90:1':'2023-02-29'}},{notes:{'John|25|1':'bad'}},{highlights:{'John|3|16':'invalid'}},{prayers:[...file.prayers,...file.prayers]}]){
 await dst.preview({...file,...invalid});assert.equal(dst.el('dialog').open,false);
}
for(const theme of ['sepia','amoled']){
 await dst.preview({...file,preferences:{...file.preferences,theme}});
 assert(dst.el('dialog').open);
 dst.el('prefs').checked=true;
 dst.el('confirm').onclick();
 assert.equal(dst.api.applied.theme,theme);
}
const reader={size:25,margin:32,spacing:185,font:'sans',numbers:false};
await dst.preview({...file,preferences:{...file.preferences,reader}});
assert(dst.el('dialog').open);
dst.el('prefs').checked=true;
dst.el('confirm').onclick();
assert.equal(dst.api.applied.reader.size,25);
await dst.preview({...file,preferences:{...file.preferences,reader:{...reader,margin:999}}});
assert.equal(dst.el('dialog').open,false);
const managed={...file,schedules:{nt90:'2|1|2024-02-20|0|0'},archive:{'nt90|2024-01-01':1}};
await dst.preview(managed);
assert(dst.el('dialog').open);
dst.el('confirm').onclick();
assert.equal(dst.sync.value('schedule:nt90'),managed.schedules.nt90);
assert.equal(dst.sync.value('finish:nt90|2024-01-01'),1);
await dst.preview({...managed,schedules:{nt90:'0|1|2024-02-20|0|0'}});
assert(!dst.el('dialog').open);
const days=dst.el('days');
days.value='7'; days.selectedIndex=2;days.onchange();
assert.equal(JSON.parse(dst.data.get('brp-auto-v2')).notes['John|3|16'],'Local');
days.value='0';days.selectedIndex=0;days.onchange();
assert(!dst.data.has('brp-auto-v2'));
if(process.argv[2]) fs.writeFileSync(process.argv[2],JSON.stringify({...file,prayers:file.prayers.slice(-1)},null,2));
console.log('PASS: export, private field exclusion, cancel, restore, duplicate prevention, validation, preferences and local copy');
assert.equal(dst.sync.value('rt:2024-02-29|phone-1'),450);
dst.sync.put('rt:2024-02-29|phone-1',500);
await dst.preview(file);
dst.el('confirm').onclick();
assert.equal(dst.sync.value('rt:2024-02-29|phone-1'),500);
for(const readingTime of [{'2023-02-29|phone':1},{'2024-02-29|phone':86401},{'2024-02-29|':123}]){
 await dst.preview({...file,readingTime});
 assert(!dst.el('dialog').open);
}
console.log('PASS: reading time round trip, daily maximum and invalid data');
