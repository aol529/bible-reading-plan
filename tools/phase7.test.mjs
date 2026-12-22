import vm from 'node:vm';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const read=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');
const books=vm.runInNewContext(read('app.js').match(/const BOOK_ORDER = (\[[^;]+\]);/)[1]);
const map=new Map();
const key=x=>x.url||x;
let quota=false,calls=0;
const cache={
  keys:async()=>Array.from(map.keys(),url=>({url})),
  match:async x=>map.get(key(x))?.clone(),
  delete:async x=>map.delete(key(x)),
  put:async(x,r)=>{if(quota)throw new DOMException('full','QuotaExceededError');map.set(key(x),r);}
};
const chapter=(id,count=5)=>Response.json({verses:Array.from({length:count},(_,i)=>({book_id:id,chapter:1,verse:i+1,text:'Test'}))});
const context={Response,URL,navigator:{onLine:true},caches:{open:async()=>cache},setTimeout:f=>f(),
  fetch:async url=>{ calls++;return chapter(url.split('/').at(-2)); }};
const api=vm.runInNewContext(read('offline.js')+'; OfflineBible',context);
api.configure(books);
const singles={Obadiah:'OBA',Philemon:'PHM','2 John':'2JN','3 John':'3JN',Jude:'JUD'};
for(const [book,id] of Object.entries(singles)){
  assert.equal(api.url('web',book,1),'https://bible-api.com/data/web/'+id+'/1');
  await cache.put('https://bible-api.com/'+encodeURIComponent(book+' 1')+'?translation=web',chapter(id,1));
}
await cache.put('https://bible-api.com/John%201?translation=web',chapter('JHN'));
assert.equal(await api.savedCount('web'),1);
for(const book of Object.keys(singles))assert.equal((await api.read('web',book,1)).verses.length,5);
assert.equal(calls,5);
const found=[];
await api.scan('web','Jude',()=>false,(book,ch,v)=>found.push([book,ch,v.length]));
assert.deepEqual(found,[['Jude',1,5]]);
await api.scan('web','',()=>true,()=>assert.fail('cancelled scan'));
assert.equal(calls,5);
context.navigator.onLine=false;
await api.read('web','John',1);
await api.read('web','Jude',1);
await assert.rejects(api.read('asv','Jude',1),/Offline/);
context.navigator.onLine=true;
quota=true;
await assert.rejects(api.save('asv',[{book:'Ruth',chapter:1}],()=>{}),/full/);
quota=false;
assert.equal((await api.save('asv',[{book:'Ruth',chapter:1}],()=>{})).saved,1);
assert.equal((await api.save('asv',[{book:'Ruth',chapter:1}],()=>{})).saved,0);
assert.equal(await api.remove('asv'),1);
assert.equal(await api.savedCount('web'),6);
context.fetch=async()=>chapter('JUD',1);
await assert.rejects(api.read('asv','Jude',1),/Incomplete/);
await assert.rejects(api.read('asv','John',1),/Incomplete/);
assert.equal(await api.savedCount('asv'),0);
const events={};
let stored;
const shell={put:async(_,r)=>{stored=r},match:async()=>stored,addAll:async paths=>{
  assert(paths.length>15);
  for(const path of paths)assert(fs.existsSync(new URL('../'+path.split('?')[0],import.meta.url)));
}};
vm.runInNewContext(read('sw.js'),{self:{addEventListener:(k,f)=>events[k]=f,skipWaiting(){}},URL,
 location:{origin:'https://example.org'},caches:{open:async()=>shell},fetch:async url=>{
   if(url==='./')return new Response(read('index.html'));
   throw Error('offline');
 }});
let install;events.install({waitUntil:p=>install=p});await install;
let response;
events.fetch({request:{method:'GET',mode:'navigate',url:'https://example.org/plan/'},respondWith:p=>response=p});
assert.equal(await (await response).text(),read('index.html'));
console.log('PASS: offline shell, five single-chapter books, legacy migration, wrong chapter, quota recovery, version isolation and resume');
