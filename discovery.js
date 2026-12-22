// Verse organisation is portable. Queries and comparison preferences stay on this device.
window.Discovery=(()=>{
  const $=id=>document.getElementById(id);
  const get=(key,fallback)=>{try{return JSON.parse(localStorage.getItem('brp-'+key))??fallback;}catch{return fallback;}};
  const put=(key,value)=>{try{localStorage.setItem('brp-'+key,JSON.stringify(value));}catch{}};
  function parse(raw){
    try{
      const o=JSON.parse(raw);
      if(typeof o.tags==='string'&&o.tags.length<=160&&typeof o.collection==='string'&&o.collection.length<=60&&
        typeof o.pin==='boolean'&&typeof o.fav==='boolean')return o;
    }catch{}
    return null;
  }
  function organise(id){
    const o=parse(BrpSync.value('org:'+id))||{tags:'',collection:'',pin:false,fav:false};
    const save=()=>{
      const x={tags:$('org-tags').value.trim(),collection:$('org-collection').value.trim(),pin:$('org-pin').checked,fav:$('org-fav').checked};
      BrpSync.put('org:'+id,Object.values(x).some(Boolean)?JSON.stringify(x):null);
    };
    for(const k of ['pin','fav','tags','collection']){
      const field=$('org-'+k);
      field[typeof o[k]==='boolean'?'checked':'value']=o[k];
      field.onchange=save;
      // Typed tags are kept even if the sheet closes before the field loses focus.
      if(typeof o[k]!=='boolean')field.oninput=save;
    }
  }
  const norm=x=>String(x).toLowerCase().trim().replace(/\s+/g,' ');
  function matcher(q){
    const text=norm(q), exact=text.length>=2&&text.startsWith('"')&&text.endsWith('"');
    const terms=exact?[text.slice(1,-1)]:text.split(' ');
    return value=>{const s=norm(value);return terms.every(t=>s.includes(t));};
  }
  function mount({books,versions,current}){
    const select=$('compare-version'), mode=$('compare-mode'), body=$('passage-body');
    const scope=$('find-type'),book=$('find-book'),query=$('verse-search-input'),info=$('find-info'),results=$('find-results');
    function option(el,value,label){
      const o=document.createElement('option');o.value=value;o.textContent=label;el.appendChild(o);
    }
    books.forEach(b=>option(book,b,b));
    let generation=0, ticket=0, active=[], other=get('compare',''), resultsList=[];
    mode.value=get('layout','both');
    function layout(){
      body.dataset.layout=select.value?mode.value:'off';
      mode.hidden=!select.value;
      put('layout',mode.value);
    }
    mode.onchange=layout;
    async function draw(){
      const n=++generation, code=select.value;
      body.querySelectorAll('.parallel-text').forEach(x=>x.remove());
      layout();
      const status=$('compare-status');
      status.textContent=code?'Loading '+code.toUpperCase()+'…':'';
      if(!code)return;
      let failed=0;
      const cells=new Map();
      for(const span of body.querySelectorAll('.verse[data-ref]')){
        const alt=document.createElement('span');
        alt.className='parallel-text';
        alt.dataset.ref=span.dataset.ref;
        alt.textContent='Loading…';
        cells.set(span.dataset.ref,alt);
        span.after(alt);
      }
      for(const t of active){
        if(n!==generation)return;
        let verses;
        try{verses=(await OfflineBible.read(code,t.book,t.chapter)).verses;}catch{failed++;}
        if(n!==generation)return;
        const byNumber=new Map((verses||[]).map(v=>[+v.verse,v.text.trim()]));
        for(const [id,alt] of cells){
          if(!id.startsWith(t.book+'|'+t.chapter+'|'))continue;
          const number=+id.split('|')[2];
          alt.textContent=code.toUpperCase()+' '+number+' · '+(byNumber.get(number)||(verses?'Verse absent in this version':'Chapter unavailable'));

        }
      }
      status.textContent=failed?failed+' comparison chapters unavailable. Check downloads or reconnect.':'Verse numbers aligned · actions apply to '+current().label;
    }
    select.onchange=()=>{other=select.value;put('compare',other);draw();};
    function passage(targets){
      active=targets;
      select.innerHTML='';option(select,'','Compare translations');
      versions.filter(v=>v.code!==current().code).forEach(v=>option(select,v.code,v.label+' · '+v.name));
      select.value=versions.some(v=>v.code===other&&other!==current().code)?other:'';
      draw();
    }
    function cancel(){generation++;}
    const history=()=>{const a=get('recent',[]);return Array.isArray(a)?a.filter(x=>typeof x==='string').slice(0,8):[];};
    function recent(){
      const list=$('find-history');list.innerHTML='';
      for(const q of history())option(list,q,q);
      $('find-clear').hidden=!history().length;
    }
    function remember(q){
      if(q.trim()){put('recent',[q.trim().slice(0,160),...history().filter(t=>t!==q.trim())].slice(0,8));recent();}
    }
    $('find-clear').onclick=()=>{put('recent',[]);recent();query.value='';clear();};
    recent();
    function clear(){ticket++;results.innerHTML='';resultsList=[];info.textContent='';$('find-more').hidden=true;}
    function page(){
      for(const row of resultsList.splice(0,20)){
        const button=document.createElement('button');button.type='button';button.className='find-result';
        const title=document.createElement('strong');title.textContent=row.title;
        const detail=document.createElement('span');detail.textContent=row.text.slice(0,210);
        button.append(title,detail);button.onclick=row.open;results.appendChild(button);
      }
      $('find-more').hidden=!resultsList.length;
    }
    $('find-more').onclick=page;
    async function search(){
      clear();
      const n=ticket, category=scope.value||'all', q=query.value.trim(), matches=matcher(q);
      const version=current(), chosen=book.value, filter=norm($('find-label').value);
      const rows=[], all=category==='all';
      if(!q&&all&&!filter&&!chosen){info.textContent='Enter words or choose a filter.';return;}
      const data={};
      for(const k of ['note','bm','hl','org'])data[k]=BrpSync.under(k+':');
      const ids=new Set(Object.values(data).flatMap(Object.keys));
      const textById=new Map();
      let count=0,storageFailed=false;
      info.textContent='Searching saved chapters…';
      if(!['study','pr'].includes(category)){
        try{
          await OfflineBible.scan(version.code,chosen,()=>n!==ticket,(b,c,verses)=>{
            count++;
            for(const v of verses){
              const id=b+'|'+c+'|'+v.verse;
              if(ids.has(id)||((all||category==='scripture')&&!filter&&matches(v.text))){
                ids.add(id);textById.set(id,v.text);
              }
            }
          });
        }catch{storageFailed=true;}
      }
      if(n!==ticket)return;
      for(const id of ids){
        const [b,c,v]=id.split('|');
        if((chosen&&b!==chosen)||!books.includes(b))continue;
        const meta=parse(data.org[id])||{}, label=b+' '+c+':'+v, text=textById.get(id)||'';
        const fields={scripture:text,note:data.note[id],bm:data.bm[id],hl:data.hl[id],pin:meta.pin,fav:meta.fav,org:data.org[id]};
        const tags=[meta.collection,meta.tags].filter(Boolean).join(' · ');
        if(filter&&!norm(tags).includes(filter))continue;
        if(!all&&!fields[category])continue;
        const detail=[meta.pin?'Pinned':'',meta.fav?'Favourite':'',fields.bm?'Bookmark':'',fields.hl,tags,fields.note,text].filter(Boolean).join(' · ');
        if(!matches(category==='scripture'?text:label+' '+detail))continue;
        rows.push({pin:!!meta.pin,title:label,text:detail,open:()=>window.BrpOpenVerse(b,+c,+v)});
      }
      if(!filter){
        for(const [kind,source,title] of [['study',window.brpStudy,'Study'],['pr',window.brpPrayer,'Prayer']]){
          if(!all&&category!==kind)continue;
          for(const {id,e} of source?.entries()||[]){
            if(chosen&&!(e.ref||'').startsWith(chosen+'|')&&!(e.r||'').startsWith(chosen+' '))continue;
            const text=(kind==='study'?[e.s,e.o,e.a,e.p]:[e.c,e.r,e.n,e.tm]).filter(Boolean).join(' · ');
            const name=title+' · '+(e.label||e.t)+' · '+e.d;
            if(matches(name+' '+text))rows.push({title:name,text,open:()=>source.open(id)});
          }
        }
      }
      resultsList=rows.sort((a,b)=>Number(!!b.pin)-Number(!!a.pin));
      info.textContent=rows.length+' results'+(['study','pr'].includes(category)?'':' · '+count+' saved chapters in '+version.label)+(storageFailed?' · Storage unavailable. Results may be incomplete.':'');
      page();
    }
    scope.onchange=()=>{
      const journal=['study','pr'].includes(scope.value);
      $('find-label').hidden=journal;
      if(journal)$('find-label').value='';
      clear();
    };
    book.onchange=clear;
    $('find-label').oninput=clear;
    query.oninput=clear;
    $('find-reset').onclick=()=>{scope.value='all';$('find-label').hidden=false;book.value='';$('find-label').value='';query.value='';clear();};
    return {passage,cancel,search,remember,clear,direct:()=>!book.value&&!$('find-label').value&&(!scope.value||scope.value==='all')};
  }
  return {mount,parse,organise,matcher};
})();
