// Reader preferences are portable. The last visible verse stays on this device.
const ReaderUI = (() => {
  const defaults = Object.freeze({size:18, spacing:170, margin:20, font:'lora', numbers:true});
  const families = {lora:"'Lora',Georgia,serif",serif:'Georgia,serif',sans:'system-ui,sans-serif'};
  const bounded=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
  function valid(p){
    return !!p && bounded(p.size,14,32) && bounded(p.spacing,130,220) && bounded(p.margin,8,40)
      && typeof p.numbers==='boolean' && typeof p.font==='string' && Object.hasOwn(families,p.font);
  }
  function mount({step,stop}){
    const $=id=>document.getElementById(id);
    const view=$('reading-view'), panel=$('passage-panel'), body=$('passage-body');
    const key='brp-reader-v1', mark='brp-position-v1';
    const read=k=>{try{return JSON.parse(localStorage.getItem(k));}catch{return null;}};
    const write=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));}catch{}};
    let options=read(key), focus=false, current='', ready=false, restore=false;
    const dialog=$('reader-settings');
    const verses=()=>[...body.querySelectorAll(body.dataset.layout==='secondary'?'.parallel-text[data-ref]':'.verse[data-ref]')];
    function anchor(){
      if(!ready || view.hidden || !panel.clientHeight)return null;
      const top=panel.getBoundingClientRect().top+12;
      const list=verses();
      let lo=0,hi=list.length;
      while(lo<hi){
        const mid=(lo+hi)>>1;
        if(list[mid].getBoundingClientRect().bottom>top) hi=mid;
        else lo=mid+1;
      }
      return list[lo]?.dataset.ref;
    }
    function go(id){
      const el=verses().find(v=>v.dataset.ref===id);
      if(!el)return false;
      panel.scrollTop+=el.getBoundingClientRect().top-panel.getBoundingClientRect().top-14;
      return true;
    }
    function save(){
      const id=anchor();
      if(id && current)write(mark,{current,id});
    }
    let frame=false;
    panel.addEventListener('scroll',()=>{
      if(frame)return;
      frame=true;
      requestAnimationFrame(()=>{frame=false;save();});
    },{passive:true});
    window.addEventListener('pagehide',save);
    document.addEventListener('visibilitychange',()=>{if(document.hidden)save();});
    function apply(p,persist=true){
      const id=anchor();
      options=valid(p)?Object.fromEntries(Object.keys(defaults).map(k=>[k,p[k]])):{...defaults};
      const {size,spacing,margin,font,numbers}=options;
      for(const [k,v] of Object.entries({size:size+'px',spacing:spacing/100,margin:margin+'px',font:families[font]}))
        view.style.setProperty('--reader-'+k,String(v));
      view.classList.toggle('no-numbers',!numbers);
      for(const k of ['size','spacing','margin','font'])$('reader-'+k).value=String(options[k]);
      $('reader-numbers').checked=numbers;
      $('size-out').textContent=size+' px';
      $('spacing-out').textContent=(spacing/100).toFixed(2);
      $('margin-out').textContent=margin+' px';
      if(id)go(id);
      if(persist)write(key,options);
    }
    apply(options,false);
    for(const k of Object.keys(defaults)){
      const control=$('reader-'+k);
      control.oninput=()=>apply({...options,[k]:k==='numbers'?control.checked:k==='font'?control.value:Number(control.value)});
    }
    $('reader-reset').onclick=()=>apply(defaults);
    $('reader-aa').onclick=()=>dialog.showModal();
    $('reader-done').onclick=()=>dialog.close();
    function setFocus(on){
      const id=anchor();
      focus=on;
      view.classList.toggle('focus-mode',focus);
      $('reader-focus').textContent=focus?'Exit focus':'Focus';
      $('reader-focus').setAttribute('aria-pressed',String(focus));
      if(id)go(id);
      if(on)window.scrollTo({top:0,behavior:'instant'});
    }
    $('reader-focus').onclick=()=>setFocus(!focus);
    $('reader-stop').onclick=stop;
    $('reader-prev').onclick=()=>step(-1);
    $('reader-next').onclick=()=>step(1);
    $('reader-jump').onchange=e=>{
      const head=body.querySelectorAll('.chapter-head')[Number(e.target.value)];
      if(head)panel.scrollTop+=head.getBoundingClientRect().top-panel.getBoundingClientRect().top-10;
    };
    function start(p,resuming){
      ready=false;
      current=JSON.stringify(p.ref?[p.ref.plan,p.ref.index,p.ref.seg]:[p.book,Number(p.chapters)]);
      restore=resuming;
      $('reader-jump').hidden=true;
    }
    function loaded(){
      const jump=$('reader-jump');
      jump.innerHTML='';
      const heads=body.querySelectorAll('.chapter-head');
      heads.forEach((head,i)=>{
        const option=document.createElement('option');
        option.value=String(i);option.textContent=head.textContent;jump.appendChild(option);
      });
      jump.hidden=heads.length<2;
      ready=true;
      const saved=read(mark);
      const resumed=restore && saved?.current===current && go(saved.id);
      restore=false;
      return resumed;
    }
    return {start,loaded,save,apply,preferences:()=>({...options}),focused:()=>focus,
      leave(){save();if(focus)setFocus(false);if(dialog.open)dialog.close();},
      speech(active){$('reader-stop').hidden=!active;},
      nav(prev,next){$('reader-prev').disabled=!prev;$('reader-next').disabled=!next;}
    };
  }
  return {mount,valid};
})();
