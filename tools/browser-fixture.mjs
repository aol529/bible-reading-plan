import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const read=file=>fs.readFileSync(new URL('../'+file,import.meta.url),'utf8');
const html=read('index.html');
export function simulate({initial={},date,fetch,features={}}={}) {
const byId={}, all=[], events={}, storage=new Map(), states=[];
function element(){
 const tokens=new Set();
 return {dataset:{},style:{setProperty(){}},children:[],hidden:false,attributes:{},value:'',textContent:'',set innerHTML(markup){this.html=markup;this.children=[];for(const [,id] of markup.matchAll(/ id="([^"]+)"/g))byId[id]=element()},get innerHTML(){return this.html||''},
 classList:{contains:k=>tokens.has(k),add:k=>tokens.add(k),remove:k=>tokens.delete(k),toggle(k,v){if(v)tokens.add(k);else tokens.delete(k)}},
 showModal(){this.open=true},close(){this.open=false},focus(){},scrollIntoView(){},remove(){},append(...xs){this.children.push(...xs)},appendChild(x){this.children.push(x);return x},
 setAttribute(k,v){this.attributes[k]=v},removeAttribute(k){delete this.attributes[k]},
 getAttribute(k){return this.attributes[k]},click(){this.onclick?.({target:this,preventDefault(){}})},
 addEventListener(k,fn){this['on'+k]=fn},querySelectorAll(){return []},querySelector(){return null},getBoundingClientRect(){return {height:0}}};
}
for(const [,tag] of html.matchAll(/<([a-z][^<>]*)>/gi)){
 const e=element(); all.push(e);
 for(const [,k,v] of tag.matchAll(/([\w-]+)="([^"]*)"/g)){
  if(k==='id'){assert(!byId[v],v);byId[v]=e;}
  if(k==='class') v.split(' ').forEach(c=>e.classList.add(c));
  if(k.startsWith('data-'))e.dataset[k.slice(5)]=v;
  e[k]=v;
 }
 e.hidden=/\shidden(?:\s|$)/.test(tag);
}
const select=s=>all.filter(e=>s.startsWith('.')?e.classList.contains(s.slice(1)):s.startsWith('[data-')?s.slice(6,-1) in e.dataset:false);
const document={documentElement:element(),body:element(),getElementById:id=>byId[id],querySelectorAll:select,querySelector:()=>null,createElement:element,createTextNode:x=>x,addEventListener(){}};
const history={pushState(s){states.push(s)},replaceState(s){states[0]=s},back(){states.pop();events.popstate({state:states.at(-1)})}};
const store={getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)};
const ctx=vm.createContext({document,history,localStorage:store,sessionStorage:store,console,queueMicrotask,
 addEventListener:(k,fn)=>events[k]=fn,scrollTo(){},setTimeout(){},clearTimeout(){},requestAnimationFrame(){},
 matchMedia:()=>({matches:false,addEventListener(){}}),fetch:()=>new Promise(()=>{})});
Object.assign(ctx,features);
ctx.window=ctx;
if (fetch) ctx.fetch=fetch;
if (date) ctx.Date=class extends Date { constructor(...args){ super(...(args.length?args:[date.getTime()])); } };
for(const [k,v] of Object.entries(initial))store.setItem(k,v);
for(const [,file] of html.matchAll(/<script src="([\w.-]+\.js)/g))vm.runInContext(read(file),ctx,{filename:file});
const tabs=select('[data-destination]'), themes=select('[data-style]');
return {ctx,storage,byId,tabs,themes,select,history};
}
