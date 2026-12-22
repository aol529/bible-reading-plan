// Portable full backup. Only allowlisted fields travel between devices.
const FullBackup = (() => {
  const fields = {organisation:'org:',readingTime:'rt:',progress:'tick:',starts:'start:',notes:'note:',highlights:'hl:',bookmarks:'bm:',study:'study:',requests:'pr:',schedules:'schedule:',archive:'finish:'};
  function check(ok){ if (!ok) throw Error('Invalid or unsupported full backup. No data imported.'); }
  const record = x => x && typeof x === 'object' && !Array.isArray(x);
  const text = x => typeof x === 'string' && x.trim().length > 0;
  function merge(file, local, known, chapters, plans){
    check(record(file) && file.app === 'bible-reading-plan' && file.version === 2);
    const entries = [], prayers = [], summary = [];
    for (const [field,prefix] of Object.entries(fields)){
      if((field==='organisation'||field==='readingTime'||field==='schedules'||field==='archive'||field==='bookmarks'||field==='study'||field==='requests') && !(field in file))continue;
      check(record(file[field]));
      let count = 0;
      for (const [id,value] of Object.entries(file[field])){
        if(field==='readingTime'){
          const [date,device,...rest]=id.split('|');
          check(!rest.length && typeof BrpSync.completion(date)==='string' && /^[a-zA-Z0-9_-]{1,64}$/.test(device||'') &&
            Number.isSafeInteger(value) && value>=0 && value<=86400);
        } else if(field==='schedules'){
          check(plans.includes(id) && PlanSchedule.parse(value) && Object.hasOwn(file.starts,id));
          if(local.starts[id] && local.starts[id]!==file.starts[id])continue;
        } else if(field==='archive'){
          const [plan,date,...rest]=id.split('|');
          check(plans.includes(plan) && PlanSchedule.validDate(date) && !rest.length && value===1);
        } else if (field === 'requests') check(/^[A-Za-z0-9-]{1,40}$/.test(id) && typeof BrpPrayer !== 'undefined' && BrpPrayer.parse(value));
        else if (field === 'study') check(/^[A-Za-z0-9-]{1,40}$/.test(id) && typeof BrpStudy !== 'undefined' && BrpStudy.parse(value, chapters));
        else if (field === 'progress') check(known(id) && (value === 1 || BrpSync.completion(value) === value && typeof value === 'string' && value.length === 10));
        else if (field === 'starts') check(plans.includes(id) && typeof BrpSync.completion(value) === 'string');
        else {
          const [book,c,v] = id.split('|');
          check(/^[^|]+\|[1-9]\d*\|[1-9]\d*$/.test(id) && +c <= chapters[book] && +v <= 999);
          if(field==='organisation')check(typeof value==='string' && Discovery.parse(value));
          else if (field === 'bookmarks'){
            const m = typeof value === 'string' && /^(\d{4}-\d{2}-\d{2})(?::([1-9]\d{0,2}))?$/.exec(value);
            check(m && typeof BrpSync.completion(m[1]) === 'string' && (!m[2] || +m[2] > +v));
          } else check(field === 'notes' ? text(value) : ['yellow','green','blue','pink'].includes(value));
        }
        const old = local[field]?.[id];
        if (old == null || (field==='readingTime' && value>+old) || (field === 'progress' && old === 1 && value !== 1)){
          entries.push([prefix+id,value]); count++;
        }
      }
      summary.push(field+' +'+count);
    }
    check(Array.isArray(file.prayers));
    const seen = new Set(local.prayers.map(p=>p.key)), ids = new Set();
    for (const p of file.prayers){
      check(record(p) && text(p.key) && /^[a-zA-Z0-9_-]{1,100}$/.test(p.key) && !ids.has(p.key) && text(p.title) && text(p.text) && typeof p.by === 'string');
      ids.add(p.key);
      if (!seen.has(p.key)) prayers.push({key:p.key,title:p.title,text:p.text,by:p.by,mine:true});
    }
    const prefs = file.preferences;
    check(record(prefs) && plans.includes(prefs.plan) && ['auto','light','dark','sepia','amoled'].includes(prefs.theme) && typeof prefs.translation === 'string' && /^[a-z-]{2,32}$/.test(prefs.translation));
    if ('reader' in prefs) check(ReaderUI.valid(prefs.reader));
    return {entries, prayers, prefs, summary:summary.concat('prayers +'+prayers.length).join(' · ')};
  }
  function mount(api){
    const $ = id=>document.getElementById('backup-'+id);
    const status = msg => $('status').textContent = msg;
    const snapshot = 'brp-auto-v2', schedule = 'brp-days', personal = 'brp-prayers';
    const read = key => localStorage.getItem(key);
    const write = (key,data)=>localStorage.setItem(key,data);
    const extra = ()=>JSON.parse(read(personal)||'[]');
    const capture = ()=>{
      BrpSync.refresh();
      return {
      app:'bible-reading-plan',version:2,exported:new Date().toISOString(),
      ...Object.fromEntries(Object.entries(fields).map(([field,prefix])=>[field,BrpSync.under(prefix)])),
      prayers:PRAYERS.concat(extra().filter(p=>!PRAYERS.some(q=>q.key===p.key))).filter(p=>p.mine).map(({key,title,text,by})=>({key,title,text,by:by||''})),
      preferences:api.preferences()
      };
    }
    function diff(file){
      const local = capture();
      local.prayers = PRAYERS.concat(extra());
      return merge(file,local,api.known,api.chapters,api.plans);
    }
    function preview(file){
      const {summary,prefs} = diff(file);
      $('summary').textContent = summary + '. Existing writing stays. Reading time keeps the higher daily total per device. Missing dates are filled. Restored readings and verse marks sync if linked.';
      $('settings').textContent = [prefs.plan,prefs.theme,api.supports(prefs.translation)?prefs.translation:'keep current translation'].join(' · ')+(prefs.reader?' · reader settings':'');
      $('prefs').checked = false;
      $('confirm').onclick = ()=>{
        $('dialog').close();
        try {
          const result = diff(file);
          if (result.prayers.length) write(personal, JSON.stringify(extra().concat(result.prayers)));
          BrpSync.putAll(result.entries);
          if (result.entries.length && !BrpSync.saved()) throw Error();
          if ($('prefs').checked) api.apply(prefs);
          sessionStorage.setItem('brp-restored',result.summary);
          location.reload();
        } catch { status('Restore may be incomplete. Check available space before retrying.'); }
      };
      $('dialog').showModal();
    }
    $('cancel').onclick = ()=>$('dialog').close();
    $('export').onclick = ()=>{ try { api.download('bible-full-'+api.today()+'.json',JSON.stringify(capture(),null,2),'application/json'); } catch { status('Could not export backup.'); } };
    $('open').onclick = ()=>$('file').click();
    $('file').onchange = async ()=>{
      const file = $('file').files[0]; $('file').value='';
      if (!file) return;
      try { preview(JSON.parse(await file.text())); } catch { status('Invalid full backup. For older progress files use Import.'); }
    };
    function auto(){
      try {
        const days = Number(read(schedule));
        $('days').value = String(days || 0);
        let last = JSON.parse(read(snapshot));
        if (days && (!last || Date.now()-Date.parse(last.exported)>=days*86400000)){
          last = capture(); write(snapshot,JSON.stringify(last));
        }
        $('local').hidden = !last;
        if (last) $('local').textContent = 'Preview copy · '+new Date(last.exported).toLocaleDateString();
      } catch { status('Could not save or read the local copy. Export a file to keep your data.'); }
    }
    $('local').onclick = ()=>{ try { preview(JSON.parse(read(snapshot))); } catch { status('Local copy unavailable.'); } };
    $('days').onchange = ()=>{
      try {
        write(schedule,$('days').value);
        if (!$('days').selectedIndex) localStorage.removeItem(snapshot);
        auto();
      } catch { status('Unable to change local backup settings.'); }
    };
    try {
      PRAYERS.push(...extra().filter(p=>!PRAYERS.some(q=>q.key===p.key)));
      const msg = sessionStorage.getItem('brp-restored');
      if (msg) { api.toast('Restored · '+msg); sessionStorage.removeItem('brp-restored'); }
      auto();
      document.addEventListener('visibilitychange',()=>{if(!document.hidden) auto();});
    } catch { status('Browser storage unavailable.'); }
  }
  return {mount,merge};
})();
