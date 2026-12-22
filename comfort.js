// Local preferences and unsent drafts. Neither belongs in sync or full backups.
window.Comfort=(()=>{
  const $=id=>document.getElementById(id);
  const read=(key,def)=>{try{return JSON.parse(localStorage.getItem('brp-'+key))??def;}catch{return def;}};
  const write=(key,value)=>{try{localStorage.setItem('brp-'+key,JSON.stringify(value));return true;}catch{return false;}};
  const options={contrast:false,curtain:false,motion:false,pause:false,drafts:true,...read('comfort',{})};
  function apply(){
    const root=document.documentElement;
    root.dataset.contrast=options.contrast?'high':'normal';
    root.dataset.motion=options.motion?'reduce':'normal';
  }
  apply();
  for(const k of Object.keys(options)){
    const el=$('access-'+k);
    if(!el)continue;
    el.checked=options[k];
    el.onchange=()=>{
      options[k]=el.checked;apply();
      $('access-message').textContent=write('comfort',options)?'Saved on this device.':'Storage unavailable. Settings apply to this page only.';
    };
  }
  const screen=$('privacy-cover');
  function hide(){
    if(options.pause)window.brpAudio?.pauseIfPlaying?.();
    if(options.curtain&&!screen.open)screen.showModal();
  }
  screen.oncancel=e=>e.preventDefault();
  $('access-reveal').onclick=()=>screen.close();
  $('access-hide').onclick=()=>screen.showModal();
  document.addEventListener('visibilitychange',()=>{if(document.hidden)hide();});
  window.addEventListener('pagehide',hide);
  if(options.curtain)hide();
  delete document.documentElement.dataset.cover;

  const editors=new Map();
  const all=()=>read('editor-drafts',{});
  function list(){
    const box=$('draft-list');box.innerHTML='';
    const entries=Object.entries(all()).filter(([k,v])=>v && editors.has(v.kind)&&k===v.kind+'-'+v.id&&/^[A-Za-z0-9-]{1,40}$/.test(v.id));
    box.hidden=!entries.length;
    for(const [key,v] of entries){
      const row=document.createElement('div'),resume=document.createElement('button'),remove=document.createElement('button');
      resume.textContent='Resume '+(v.kind==='sj'?'study':'prayer')+' · '+new Date(v.time).toLocaleString();
      resume.onclick=()=>editors.get(v.kind)(v);
      remove.textContent='Discard';
      remove.onclick=()=>{if(confirm('Discard this local draft?'))drop(v.kind,v.id);};
      row.append(resume,remove);box.appendChild(row);
    }
  }
  function drop(kind,id){
    const records=all();delete records[kind+'-'+id];
    if(!write('editor-drafts',records))$('draft-message').textContent='Could not clear saved drafts.';
    list();
  }
  function register(kind,reopen){editors.set(kind,reopen);list();}
  function attach(kind,dialog,editing,fields,recover,dirty){
    const id=editing.id, key=kind+'-'+id;
    const current=all()[key];
    const draft=recover||current;
    if(draft?.values){
      for(const name of fields){
        const input=$(name), value=draft.values[name];
        if(typeof value==='boolean')input.checked=value;
        else if(typeof value==='string')input.value=value;
      }
      if(kind==='pj')$('pj-answer').hidden=!$('pj-done').checked;
      $(kind+'-status').textContent='Local draft restored. Review before saving.';
    }
    dialog.oninput=()=>{
      if(!options.drafts)return;
      if(!dirty()){drop(kind,id);$(kind+'-status').textContent='';return;}
      const values={};
      for(const name of fields){const el=$(name);values[name]=el.type==='checkbox'?el.checked:el.value;}
      const records=all();
      records[key]={kind,id,values,time:Date.now(),base:editing.isNew?editing.e:null};
      $(kind+'-status').textContent=write('editor-drafts',records)?'Draft saved on this device.':'Draft could not be saved. Check storage.';
      list();
    };
  }
  return {register,attach,drop,hide,options};
})();
