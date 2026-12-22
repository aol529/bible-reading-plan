// Share one validated scripture cache between the reader and downloads.
const OfflineBible = (() => {
  const CACHE = 'brp-bible', GAP = 2200;
  const ids = 'GEN EXO LEV NUM DEU JOS JDG RUT 1SA 2SA 1KI 2KI 1CH 2CH EZR NEH EST JOB PSA PRO ECC SNG ISA JER LAM EZK DAN HOS JOL AMO OBA JON MIC NAM HAB ZEP HAG ZEC MAL MAT MRK LUK JHN ACT ROM 1CO 2CO GAL EPH PHP COL 1TH 2TH 1TI 2TI TIT PHM HEB JAS 1PE 2PE 1JN 2JN 3JN JUD REV'.split(' ');
  const single = new Set(['OBA','PHM','2JN','3JN','JUD']);
  let order, migration;
  function configure(books){ order=books; }
  function url(code,book,chapter){
    const id=ids[order.indexOf(book)];
    if(!id || !Number.isInteger(+chapter) || +chapter<1 || !/^[a-z0-9-]+$/.test(code)) throw Error('Invalid chapter');
    return 'https://bible-api.com/data/'+code+'/'+id+'/'+chapter;
  }
  function valid(data,id,ch){
    const v=data?.verses;
    return Array.isArray(v) && v.length>(single.has(id)?1:0) &&
      v.every(x=>Number.isInteger(+x.verse) && +x.verse>0 && typeof x.text==='string' && x.text.trim() &&
        (!x.book_id || x.book_id===id) && (x.chapter==null || +x.chapter===+ch));
  }
  async function migrate(cache){
    for(const req of await cache.keys()){
      const u=new URL(req.url), code=u.searchParams.get('translation');
      if(u.origin!=='https://bible-api.com'||!code) continue;
      const m=decodeURIComponent(u.pathname.slice(1)).match(/^(.+) ([0-9]+)$/);
      if(!m || !order.includes(m[1]))continue;
      const id=ids[order.indexOf(m[1])], dest=url(code,m[1],m[2]);
      // Preserve good copies and discard ambiguous verse-only responses.
      const hit=await cache.match(req);
      if(!hit)continue;
      const data=await hit.clone().json().catch(()=>null);
      if(valid(data,id,m[2]) && !await cache.match(dest)) await cache.put(dest,hit);
      await cache.delete(req);
    }
  }
  async function open(){
    const c=await caches.open(CACHE);
    await (migration ||= migrate(c).catch(e=>{migration=null;throw e;}));
    return c;
  }
  async function read(code,book,ch,download=false){
    const address=url(code,book,ch), id=ids[order.indexOf(book)];
    const c=typeof caches==='undefined'?null:await open().catch(()=>null);
    if(c){
      const hit=await c.match(address);
      if(hit){
        const data=await hit.json().catch(()=>null);
        if(valid(data,id,ch))return download?false:data;
        await c.delete(address);
      }
    }
    if(download&&!c)throw Error('Storage unavailable');
    if(typeof navigator!=='undefined' && navigator.onLine===false)throw Error('Offline');
    const r=await fetch(address,{cache:'no-store'});
    if(r.ok===false)throw Object.assign(Error('Chapter unavailable'),{status:r.status});
    const data=await r.json();
    if(!valid(data,id,ch))throw Error('Incomplete chapter');
    if(c){
      try {await c.put(address,new Response(JSON.stringify(data),{headers:{'Content-Type':'application/json'}}));}
      catch(e){if(download)throw e;}
    }
    return download?true:data;
  }
  const belongs=(req,code)=>req.url.startsWith('https://bible-api.com/data/'+code+'/');
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  let running = null;

  async function savedCount(code) {
    if (typeof caches === 'undefined') return 0;
    const keys = await (await open()).keys();
    return keys.filter(r => belongs(r,code)).length;
  }

  // targets: [{book, chapter}]. Skips what's already saved, so a stopped
  // download picks up where it left off.
  async function save(code, targets, onStep) {
    if (running) return {busy: true};
    const job = running = {stop: false};
    let saved = 0, missing = 0, failed = 0;
    try {
      await open();
      navigator.storage?.persist?.()?.catch(()=>{});
      for (let i = 0; i < targets.length && !job.stop; i++) {
        const t = targets[i];
        onStep(i, targets.length, t);
        let fetched=false;
        if (!navigator.onLine) { failed = targets.length - i; break; }
        for (let attempt = 0; attempt < 3 && !job.stop; attempt++) {
          try {
            fetched=await read(code,t.book,t.chapter,true);
            if(fetched)saved++;
            break;
          } catch(e){
            if(e.status===404){missing++;break;}
            if(e.name==='QuotaExceededError')throw e;
            if(attempt===2){failed++;break;}
            await sleep(e.status===429?31000:5000);
          }
        }
        if(fetched)await sleep(GAP);
      }
    } finally { running = null; }
    return {saved, missing, failed, stopped: job.stop};
  }

  async function remove(code) {
    const cache = await open();
    const keys = (await cache.keys()).filter(r => belongs(r,code));
    await Promise.all(keys.map(k => cache.delete(k)));
    return keys.length;
  }

  // ctx: {books, chapters, translation(), upcoming()}
  function mount(ctx) {
    const box = document.getElementById('offline-box');
    if(typeof navigator==='undefined')return;
    const notice=document.getElementById('connection-state');
    function network(){
      if(notice)notice.hidden=navigator.onLine!==false;
    }
    network();
    window.addEventListener('online',()=>{network();window.BrpSync?.run();});
    window.addEventListener('offline',network);
    if(typeof caches==='undefined'){if(box)box.hidden=true;return;}
    if (navigator.serviceWorker && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
    if (!box) return;
    const $ = id => document.getElementById(id);
    const status = $('offline-status'), picker = $('offline-book'), stop = $('offline-stop');
    const total = ctx.books.reduce((n, b) => n + ctx.chapters[b], 0);
    ctx.books.forEach(b => picker.add(new Option(b, b)));
    const allOf = books => books.flatMap(b => Array.from({length: ctx.chapters[b]}, (_, i) => ({book: b, chapter: i + 1})));
    let seq=0;

    async function refresh() {
      const ticket=++seq;
      try {
      const t=ctx.translation(), cache=await open();
      const keys=(await cache.keys()).filter(r=>belongs(r,t.code)), n=keys.length;
      let bytes=0;
      for(const key of keys){
        if(seq!==ticket)return;
        const r=await cache.match(key);
        if(r)bytes+=(await r.blob()).size;
      }
      if(seq!==ticket)return;
      $('offline-count').textContent = n.toLocaleString() + ' of ' + total.toLocaleString() + ' chapters saved in ' + t.label+' · '+(bytes/1048576).toFixed(2)+' MB';
      $('offline-remove').hidden = !n || !!running;
      }catch{status.textContent='Cannot read saved chapters. Check browser storage.';}
    }
    async function run(targets, what) {
      const code = ctx.translation().code;
      box.querySelectorAll('.offline-go').forEach(b => b.disabled = true);
      stop.hidden = false; $('offline-remove').hidden = true;
      let result;
      try { result = await save(code, targets, (i, n, t) => {
        status.textContent = 'Saving ' + what + ' · ' + t.book + ' ' + t.chapter + ' (' + (i + 1) + ' of ' + n + '). Keep this page open.';
      }); } catch {status.textContent='Could not save. Check available storage. Completed chapters are kept.';}
      box.querySelectorAll('.offline-go').forEach(b => b.disabled = false);
      stop.hidden = true;
      if (!result || result.busy) return refresh();
      status.textContent = (result.stopped ? 'Stopped. ' : !navigator.onLine && result.failed ? 'No connection. ' : 'Done. ') +
        (result.saved ? result.saved + ' new chapters saved. ' : 'Nothing new to save. ') +
        (result.missing ? result.missing + ' not in this version. ' : '') +
        (result.failed ? result.failed + ' couldn\u2019t be saved; try again later.' : '');
      refresh();
    }
    $('offline-upcoming').onclick = () => run(ctx.upcoming(), 'upcoming readings');
    $('offline-book-go').onclick = () => run(allOf([picker.value]), picker.value);

    stop.onclick = () => { if (running) running.stop = true; status.textContent = 'Stopping\u2026'; };
    $('offline-remove').onclick = async () => {
      const btn = $('offline-remove');
      if (!btn.classList.contains('confirm')) { btn.classList.add('confirm'); btn.textContent = 'Tap again to remove'; setTimeout(() => { btn.classList.remove('confirm'); btn.textContent = 'Remove saved chapters'; }, 4000); return; }
      btn.classList.remove('confirm'); btn.textContent = 'Remove saved chapters';
      try {
        const n = await remove(ctx.translation().code);
        status.textContent = n + ' chapters removed.';
      } catch {status.textContent='Could not remove all chapters. Check browser storage.';}
      refresh();
    };
    box.addEventListener('toggle', () => box.open && refresh());
    addEventListener('brp-version', refresh);
    open().catch(()=>{});
    if(box.open)refresh();
  }

  async function scan(code,book,cancelled,accept){
    if(typeof caches==='undefined')return;
    const cache=await open();
    for(const req of await cache.keys()){
      if(cancelled())return;
      if(!belongs(req,code))continue;
      const [id,ch]=req.url.split('/').slice(-2), b=order[ids.indexOf(id)];
      if(!b||(book&&book!==b))continue;
      const hit=await cache.match(req);
      const data=hit&&await hit.json().catch(()=>null);
      if(valid(data,id,ch))accept(b,+ch,data.verses);
    }
  }
  return {scan,configure, read, mount, save, savedCount, remove, url};
})();
