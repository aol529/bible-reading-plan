import vm from 'node:vm';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const src = fs.readFileSync(new URL('../sync.js', import.meta.url),'utf8');
const db = new Map(), key = 'brp-sync-v1';
const localStorage = {getItem:k=>db.get(k),setItem:(k,v)=>db.set(k,v)};
function tab(fetch){
  const window = {addEventListener(){}};
  vm.runInNewContext(src,{window,localStorage,document:{addEventListener(){},getElementById(){return null}},
    fetch,queueMicrotask,setTimeout(){},clearTimeout(){}});
  return window.BrpSync;
}
const a=tab(), b=tab();
a.put('tick:nt90:1','2026-12-21');
b.put('tick:nt90:2','2026-12-22');
assert.deepEqual({...tab().under('tick:')},{'nt90:1':'2026-12-21','nt90:2':'2026-12-22'});
a.put('tick:nt90:2',null);
b.put('note:test','example');
assert.equal(tab().value('tick:nt90:2'),null);
for(const [v,out] of [[1,1],['1',1],['2024-02-29','2024-02-29'],['2025-02-29',null],[0,null],['bad',null],[true,null]]) assert.equal(a.completion(v),out);
function linked(code){ db.set(key,JSON.stringify({code,session:code,items:{},dirty:[],seq:0,lastSync:0})); }
linked('a');
const requests=[];
const t=tab(async(url,opts)=>{
 const {p_since:n}=JSON.parse(opts.body);
 requests.push(n);
 return {ok:true,json:()=>n<2?[{k:'tick:'+n,t:1,v:1,seq:n+1}]:[]};
});
assert.equal(await t.run(),2);
assert.deepEqual(requests,[0,1,2]);
let resolve;
const r=tab(()=>new Promise(f=>resolve=f));
const pending=r.run();
linked('b');
resolve({ok:true,json:()=>[{k:'note:stale',t:99,v:'old',seq:99}]});
await pending;
assert.equal(tab().value('note:stale'),null);
assert.equal(JSON.parse(db.get(key)).seq,0);
const failed=tab(async()=>{throw new TypeError('offline')});
failed.put('tick:nt90:3',1);
await failed.run();
assert.deepEqual(JSON.parse(db.get(key)).dirty,['tick:nt90:3']);
console.log('PASS: two tabs, deletion, dates, pagination, stale response, offline queue');
linked('checked');
let ack=0;
const checked=tab(async(url,opts)=>{
 if(url.endsWith('/sync_pull')) return {ok:true,json:()=>[]};
 assert(url.endsWith('/sync_push_checked'));
 assert.deepEqual(JSON.parse(opts.body).p_items.map(x=>x.k),['note:short']);
 return {ok:true,json:()=>ack};
});
checked.put('note:short','Saved');
checked.put('note:long','x'.repeat(20001));
await checked.run();
assert.deepEqual(JSON.parse(db.get(key)).dirty,['note:short','note:long']);
ack=1;
await checked.run();
assert.deepEqual(JSON.parse(db.get(key)).dirty,['note:long']);
console.log('PASS: unconfirmed and oversized records remain queued');
// Before supabase/sync-push-checked.sql is run the checked push is missing (404): the plain push is used.
linked('older-server');
const calls=[];
const older=tab(async(url)=>{
 calls.push(url.split('/').pop());
 if(url.endsWith('/sync_push_checked')) return {ok:false,status:404,json:()=>({})};
 if(url.endsWith('/sync_push')) return {ok:true,json:()=>5};
 return {ok:true,json:()=>[]};
});
older.put('note:fallback','Saved');
await older.run();
assert.deepEqual(calls.slice(0,2),['sync_push_checked','sync_push']);
assert.deepEqual(JSON.parse(db.get(key)).dirty,[]);
console.log('PASS: falls back to sync_push until the new SQL is run');
