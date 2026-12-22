import assert from 'node:assert/strict';
import {simulate} from './browser-fixture.mjs';
const wait=()=>new Promise(resolve=>setImmediate(resolve));
const fetch=async()=>({json:async()=>({verses:Array.from({length:12},(_,i)=>({verse:i+1,text:'Verse '+(i+1)}))})});
let played=false, copied='';
const media={};
const features={
 navigator:{mediaSession:{setActionHandler:(k,fn)=>{media[k]=fn;}},clipboard:{writeText:async t=>{copied=t}}},
 speechSynthesis:{getVoices:()=>[{lang:'en'}],addEventListener(){},cancel(){played=false},speak(){played=true},pause(){played=false},resume(){played=true}},
 SpeechSynthesisUtterance:class{}
};
const {byId:e,ctx,storage,history}=simulate({fetch,features});
await wait();
const body=e['passage-body'],panel=e['passage-panel'];
panel.clientHeight=400;
panel.getBoundingClientRect=()=>({top:0,bottom:400});
body.querySelectorAll=selector=>{
 const nodes=body.children.filter(n=>n.className==='chapter-head');
 if(selector==='.chapter-head')return nodes;
 if(selector==='.chapter-head, .verse')return body.children.flatMap(el=>el.className==='chapter-head'?[el]:el.children.filter(n=>n.dataset?.ref).map((v,i)=>Object.assign(v,{textContent:'Verse '+(i+1)})));
 if(selector!=='.verse[data-ref]')return [];
 const vs=body.children.flatMap(el=>el.children).filter(n=>n.dataset?.ref);
 vs.forEach((v,i)=>{
   v.cloneNode=()=>({querySelectorAll:()=>[],textContent:'Verse '+(i+1)});
   v.getBoundingClientRect=()=>({top:i*80-panel.scrollTop,bottom:i*80+78-panel.scrollTop});
 });
 return vs;
};
ctx.BrpOpenVerse('John',21,2);
await wait();
assert(!e['reader-next'].disabled);
e['reader-next'].click();
await wait();
assert.equal(JSON.parse(storage.get('brp-last-reading')).book,'Acts');
e['reader-prev'].click(); await wait();
assert.equal(JSON.parse(storage.get('brp-last-reading')).chapter,21);
e['reader-aa'].click(); assert(e['reader-settings'].open);
for(const [field,value] of Object.entries({size:25,margin:32,spacing:185,font:'sans',numbers:false})){
 const input=e['reader-'+field];
 if(field==='numbers')input.checked=value;else input.value=String(value);
 input.oninput();
}
e['reader-done'].click();
const options=JSON.parse(storage.get('brp-reader-v1'));
assert.deepEqual(options,{size:25,margin:32,spacing:185,font:'sans',numbers:false});
assert(e['reading-view'].classList.contains('no-numbers'));
e['reader-focus'].click();assert(e['reading-view'].classList.contains('focus-mode'));
e['reader-focus'].click();assert(!e['reading-view'].classList.contains('focus-mode'));
const audio=e['passage-listen-btn'];
const speechStart=()=>new Promise(r=>setTimeout(r,60));
audio.click();await speechStart();assert(played && !e['reader-stop'].hidden);
media.pause();assert(!played);
media.play();await speechStart();assert(played);
ctx.brpAudio.pauseIfPlaying();assert(!played);
audio.click();await speechStart();assert(played);
audio.click();assert(!played);
audio.click();await speechStart();assert(played);
e['reader-stop'].click();assert(!played && e['reader-stop'].hidden);
panel.scrollTop=320;
history.back();
assert.equal(JSON.parse(storage.get('brp-position-v1')).id,'John|21|5');
e['dash-resume'].click();await wait();
assert.equal(panel.scrollTop,306);
body.querySelectorAll('.verse[data-ref]')[1].click();
e['vs-note'].value='Keep this note';
e['vs-longer'].click();
assert.equal(e['vs-note'].value,'Keep this note');
await e['vs-copy'].onclick({currentTarget:e['vs-copy']});
assert.equal(copied,'Verse 2 Verse 3 (John 21:2–3)');
e['vs-save'].click();
assert.equal(ctx.BrpSync.value('note:John|21|2'),'Keep this note');
const reload=simulate({initial:Object.fromEntries(storage)});
assert.equal(reload.byId['reader-size'].value,'25');
reload.byId['reader-reset'].click();
assert.equal(reload.byId['reader-size'].value,'18');
ctx.BrpOpenVerse('Genesis',1,1);assert(e['reader-prev'].disabled);
ctx.BrpOpenVerse('Revelation',22,1);assert(e['reader-next'].disabled);
console.log('PASS: chapter boundaries, controls, speech, focus, verse anchor, range copy, notes, persistent settings and reset');
