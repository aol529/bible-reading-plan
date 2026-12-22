// Verse highlights, notes and bookmarks, the Journal list and the reading
// streak, the same as in the Bible Plan app. Stored in sync.js items
// (hl:/note:/bm: keys, "Book|chapter|verse"), so they sync. Tap a verse in a passage to
// highlight it or write a note. Loaded after app.js; window.BrpNotes is
// what app.js calls back into.
(function(){
  if (!window.BrpSync) return;
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const COLOURS = ['yellow', 'green', 'blue', 'pink'];
  const books = window.BrpBooks || [];
  const parse = id => { const [book, ch, v] = id.split('|'); return { id, book, chapter: +ch, verse: +v, label: book + ' ' + ch + ':' + v }; };

  // ---------------- Marks on the passage ----------------
  function decorate(container){
    if (!container) return;
    const hl = BrpSync.under('hl:'), notes = BrpSync.under('note:'), marks = BrpSync.under('bm:');
    container.querySelectorAll('.verse[data-ref]').forEach(span => {
      const id = span.dataset.ref;
      COLOURS.forEach(c => span.classList.remove('hl-' + c));
      if (hl[id]) span.classList.add('hl-' + hl[id]);
      const mark = span.querySelector('.note-mark');
      if (notes[id] && !mark){
        const m = document.createElement('span');
        m.className = 'note-mark';
        m.textContent = '✎';
        m.title = notes[id];
        span.appendChild(m);
      } else if (!notes[id] && mark) mark.remove();
      else if (mark) mark.title = notes[id];
      const ribbon = span.querySelector('.bm-mark');
      if (marks[id] && !ribbon){
        const r = document.createElement('span');
        r.className = 'bm-mark';
        r.textContent = '🔖';
        r.title = 'Bookmarked';
        span.insertBefore(r, span.firstChild);
      } else if (!marks[id] && ribbon) ribbon.remove();
      span.setAttribute('role','button');
      span.setAttribute('tabindex','0');
      span.onkeydown = e => {
        if(e.key==='Enter'||e.key===' '){e.preventDefault();span.click();}
      };
      span.onclick = () => {
        if($('verse-sheet')) $('vs-save')?.click();
        openSheet(id,verseText(span));
      };
    });
  }
  // The verse's words without its number or note mark.
  function verseText(span){
    const copy = span.cloneNode(true);
    copy.querySelectorAll('sup, .note-mark, .bm-mark').forEach(x => x.remove());
    return copy.textContent.trim();
  }

  // ---------------- The verse sheet ----------------
  function openSheet(id, text, count=1){
    closeSheet();
    const ref = parse(id);
    const spans=[...$('passage-body').querySelectorAll('.verse[data-ref]')];
    const start=spans.findIndex(v=>v.dataset.ref===id);
    const chapter=spans.slice(start).filter(v=>v.dataset.ref.startsWith(ref.book+'|'+ref.chapter+'|'));
    const selection=chapter.slice(0,count);
    const ids=selection.map(v=>v.dataset.ref);
    const label=ref.label+(count>1?'–'+parse(ids.at(-1)).verse:'');
    const words=count>1?selection.map(verseText).join(' '):text;
    const colours=ids.map(k=>BrpSync.value('hl:'+k));
    const hl=colours.every(c=>c===colours[0])?colours[0]:null;
    const note=BrpSync.value('note:'+id)||'';
    const marked=BrpSync.value('bm:'+id);
    const shareText=words+' ('+label+')';
    const sheet = document.createElement('div');
    sheet.id = 'verse-sheet';
    sheet.className = 'verse-sheet';
    sheet.setAttribute('role', 'dialog');
    sheet.setAttribute('aria-label',label);
    sheet.setAttribute('aria-modal','true');
    sheet.returnFocus=selection[0];
    sheet.setAttribute('aria-label', ref.label);
    sheet.innerHTML = `
      <div class="verse-sheet-head">
        <h3>${esc(label)}</h3>
        <button type="button" class="download-btn" id="vs-close">Close</button>
      </div>
      <p class="verse-sheet-text">${esc(words)}</p>
      <div class="vs-tools">
        <button type="button" id="vs-shorter" ${count===1?'disabled':''}>− Verse</button>
        <button type="button" id="vs-longer" ${count>=chapter.length?'disabled':''}>+ Verse</button>
        <button type="button" id="vs-bm" aria-pressed="${marked?'true':'false'}">${marked?'🔖 Bookmarked':'Bookmark'}</button>
        ${window.brpAudio && brpAudio.available() ? '<button type="button" id="vs-listen">&#9654; Listen from here</button>' : ''}
        <button type="button" id="vs-study">${window.brpStudy && brpStudy.forVerse(id) ? '✎ Open study' : 'Study (SOAP)'}</button>
        <button type="button" id="vs-share" ${typeof navigator.share==='function'?'':'hidden'}>Share</button>
      </div>
      <div class="verse-sheet-label">Highlight</div>
      <div class="swatches">
        ${COLOURS.map(c => `<button type="button" class="swatch hl-swatch-${c}${hl === c ? ' on' : ''}" data-colour="${c}" aria-label="${c}"${hl === c ? ' aria-pressed="true"' : ''}></button>`).join('')}
        ${colours.some(Boolean) ? '<button type="button" class="download-btn" id="vs-unhl">Remove</button>' : ''}
      </div>
      <details class="organise"><summary>Organise this verse</summary>
      <label><input type="checkbox" id="org-pin"> Pin</label> <label><input type="checkbox" id="org-fav"> Favourite</label>
      <label>Collection <input id="org-collection" maxlength="60" placeholder="Encouragement"></label>
      <label>Tags <input id="org-tags" maxlength="160" placeholder="Hope, grace"></label></details>
      <label for="vs-note">Note on ${esc(ref.label)}</label>
      <textarea id="vs-note" rows="3" placeholder="What stood out to you?">${esc(note)}</textarea>
      <div class="verse-sheet-row">
        <button type="button" class="download-btn" id="vs-copy">Copy</button>
        ${note ? '<button type="button" class="download-btn danger" id="vs-delete">Delete note</button>' : ''}
        <button type="button" class="download-btn primary" id="vs-save">Done</button>
      </div>`;
    document.body.appendChild(sheet);
    Discovery.organise(id);
    const save = () => {
      const v = $('vs-note').value.trim();
      if (v !== note) BrpSync.put('note:' + id, v || null);
      closeSheet();
      refresh();
    };
    function redraw(n){
      const typed=$('vs-note').value;
      openSheet(id,text,n);
      $('vs-note').value=typed;
    }
    $('vs-shorter').onclick=()=>redraw(count-1);
    $('vs-longer').onclick=()=>redraw(count+1);
    function paint(value){
      BrpSync.putAll(ids.map(key=>['hl:'+key,value]));
      refresh();redraw(count);
    }
    sheet.querySelectorAll('[data-colour]').forEach(b=>b.onclick=()=>paint(hl===b.dataset.colour?null:b.dataset.colour));
    $('vs-bm').onclick=()=>{
      const end=count>1?':'+parse(ids.at(-1)).verse:'';
      BrpSync.put('bm:'+id, marked && !(count>1 && !String(marked).endsWith(end)) ? null : today()+end);
      refresh();redraw(count);
    };
    if($('vs-listen'))$('vs-listen').onclick=()=>{ save(); brpAudio.playFrom(id); };
    $('vs-study').onclick=()=>{
      if(!window.brpStudy)return;
      const existing=brpStudy.forVerse(id), end=count>1?parse(ids.at(-1)).verse:undefined;
      save();
      brpStudy.open(existing,{label,ref:id,end,s:words});
    };
    const un=$('vs-unhl');
    if(un)un.onclick=()=>paint(null);
    $('vs-share').onclick=async()=>{
      try {await navigator.share({text:shareText});} catch(e){if(e.name!=='AbortError') $('vs-share').textContent='Try copy';}
    };
    $('vs-close').focus({preventScroll:true});
    $('vs-close').onclick = save;
    $('vs-save').onclick = save;
    $('vs-copy').onclick=async e=>{
      const button=e.currentTarget;
      try{await navigator.clipboard.writeText(shareText);button.textContent='Copied';}
      catch{button.textContent='Copy unavailable';}
    };
    const del = $('vs-delete');
    if (del) del.onclick = () => { BrpSync.put('note:' + id, null); closeSheet(); refresh(); };
    sheet.addEventListener('keydown',e=>{
      if(e.key==='Escape'){e.stopPropagation();save();return;}
      if(e.key!=='Tab')return;
      const controls=[...sheet.querySelectorAll('button:not(:disabled),summary,input,textarea')].filter(x=>x.getClientRects().length);
      const first=controls[0],last=controls.at(-1);
      if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}
      else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}
    });
  }
  function closeSheet(){ const s = $('verse-sheet'); if(s){s.remove();s.returnFocus?.focus?.({preventScroll:true});} }

  // ---------------- Journal list ----------------
  // Every noted, highlighted or bookmarked verse, filtered by kind, colour or
  // words, in Bible order or most recent first, and exportable as text.
  const today = () => iso(new Date());
  const LABELS = {all:'All', notes:'Notes', hl:'Highlights', bm:'Bookmarks'};
  let view = {kind:'all', colour:null, sort:'bible', q:''};
  try { Object.assign(view, JSON.parse(localStorage.getItem('brp-journal')) || {}, {q:''}); } catch {}
  const keep = () => { try { localStorage.setItem('brp-journal', JSON.stringify({kind:view.kind, colour:view.colour, sort:view.sort})); } catch {} };

  function entries(){
    const hl = BrpSync.under('hl:'), notes = BrpSync.under('note:'), marks = BrpSync.under('bm:');
    return [...new Set([...Object.keys(hl), ...Object.keys(notes), ...Object.keys(marks)])].map(id => {
      const r = parse(id), end = marks[id] && String(marks[id]).split(':')[1];
      return Object.assign(r, {
        colour: hl[id] || null, note: notes[id] || '', mark: marks[id] ? String(marks[id]).slice(0,10) : null,
        span: end ? r.label + '–' + end : r.label,
        time: Math.max(BrpSync.time('hl:'+id), BrpSync.time('note:'+id), BrpSync.time('bm:'+id))
      });
    }).filter(r => books.includes(r.book));
  }
  const bibleOrder = (a, b) => (books.indexOf(a.book) - books.indexOf(b.book)) || (a.chapter - b.chapter) || (a.verse - b.verse);

  function shown(all){
    const q = view.q.trim().toLowerCase();
    return all.filter(r =>
      (view.kind === 'all' || (view.kind === 'notes' && r.note) || (view.kind === 'bm' && r.mark) ||
        (view.kind === 'hl' && r.colour && (!view.colour || r.colour === view.colour))) &&
      (!q || r.span.toLowerCase().includes(q) || r.note.toLowerCase().includes(q))
    ).sort(view.sort === 'recent' ? (a, b) => b.time - a.time || bibleOrder(a, b) : bibleOrder);
  }

  function drawNotes(){
    const box = $('my-notes');
    if (!box) return;
    const all = entries();
    if (!all.length){
      box.innerHTML = `<h2 class="extras-title">My notes</h2>
        <p class="charts-hint">While reading, tap a verse to highlight it, bookmark it or add a note.</p>`;
      return;
    }
    const count = {all: all.length, notes: all.filter(r => r.note).length, hl: all.filter(r => r.colour).length, bm: all.filter(r => r.mark).length};
    if (!count[view.kind]) view.kind = 'all';
    const focused = document.activeElement && document.activeElement.id === 'jn-q';
    box.innerHTML = `<h2 class="extras-title">My notes</h2>
      <div class="jn-chips" role="group" aria-label="Show">${Object.keys(LABELS).map(k =>
        `<button type="button" class="jn-chip${view.kind === k ? ' on' : ''}" data-kind="${k}" aria-pressed="${view.kind === k}">${LABELS[k]} <small>${count[k]}</small></button>`).join('')}</div>
      ${view.kind === 'hl' ? `<div class="jn-colours" role="group" aria-label="Colour">${COLOURS.map(c =>
        `<button type="button" class="swatch hl-swatch-${c}${view.colour === c ? ' on' : ''}" data-colour="${c}" aria-label="Only ${c}" aria-pressed="${view.colour === c}"></button>`).join('')}</div>` : ''}
      <div class="jn-tools">
        <input type="search" id="jn-q" placeholder="Search notes" aria-label="Search notes" value="${esc(view.q)}">
        <select id="jn-sort" aria-label="Order"><option value="bible">Bible order</option><option value="recent">Most recent</option></select>
        <button type="button" class="download-btn" id="jn-export">Export</button>
      </div>
      <ul class="notes-list" id="jn-list"></ul>`;
    $('jn-sort').value = view.sort;
    box.querySelectorAll('[data-kind]').forEach(b => b.onclick = () => { view.kind = b.dataset.kind; view.colour = null; keep(); drawNotes(); });
    box.querySelectorAll('.jn-colours [data-colour]').forEach(b => b.onclick = () => { view.colour = view.colour === b.dataset.colour ? null : b.dataset.colour; keep(); drawNotes(); });
    $('jn-sort').onchange = e => { view.sort = e.target.value; keep(); drawList(all); };
    $('jn-q').oninput = e => { view.q = e.target.value; drawList(all); };
    $('jn-export').onclick = () => exportNotes(all);
    if (focused){ const q = $('jn-q'); q.focus(); q.setSelectionRange(q.value.length, q.value.length); }
    drawList(all);
  }

  function drawList(all){
    const list = $('jn-list');
    const rows = shown(all);
    if (!rows.length){ list.innerHTML = '<li class="charts-hint">Nothing matches.</li>'; return; }
    let lastBook = '';
    list.innerHTML = rows.map(r => {
      const head = view.sort === 'bible' && r.book !== lastBook ? `<li class="notes-book">${esc(r.book)}</li>` : '';
      lastBook = r.book;
      const tags = [r.mark ? '🔖' : '', r.note ? '✎' : ''].join('');
      const body = r.note ? esc(r.note) : r.mark ? 'Bookmarked ' + esc(r.mark) : 'Highlighted';
      return head + `<li><button type="button" class="note-item${r.colour ? ' hl-edge-' + r.colour : ''}" data-ref="${esc(r.id)}">
        <b>${esc(r.span)} <i class="jn-tags">${tags}</i></b><span>${body}</span></button></li>`;
    }).join('');
    list.querySelectorAll('[data-ref]').forEach(b => b.onclick = () => {
      const r = parse(b.dataset.ref);
      if (window.BrpOpenVerse) BrpOpenVerse(r.book, r.chapter, r.verse);
    });
  }

  function exportText(rows){
    const lines = ['My Bible notes', 'Exported ' + today(), ''];
    let lastBook = '';
    rows.slice().sort(bibleOrder).forEach(r => {
      if (r.book !== lastBook){ lines.push('', r.book.toUpperCase(), ''); lastBook = r.book; }
      const tags = [r.colour ? 'highlighted ' + r.colour : '', r.mark ? 'bookmarked ' + r.mark : ''].filter(Boolean).join(' · ');
      lines.push(r.span + (tags ? ' (' + tags + ')' : ''));
      if (r.note) lines.push(r.note.split('\n').map(l => '  ' + l).join('\n'));
      lines.push('');
    });
    return lines.join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n';
  }
  function exportNotes(all){
    const rows = shown(all);
    const study = (window.brpPrayer && typeof BrpPrayer !== 'undefined' ? BrpPrayer.exportText(brpPrayer.entries()) : '') +
      (window.brpStudy && typeof BrpStudy !== 'undefined' ? BrpStudy.exportText(brpStudy.entries()) : '');
    const blob = new Blob([exportText(rows.length ? rows : all) + study], {type:'text/plain'});
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'bible-notes-' + today() + '.txt';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  // ---------------- Reading streak ----------------
  // Days in a row with at least one tick; today doesn't break it until it's over.
  const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  function drawStreak(){
    const el = $('brp-streak');
    if (!el) return;
    const days = new Set(Object.values(BrpSync.under('tick:')).filter(v => /^\d{4}-\d{2}-\d{2}$/.test(v)));
    if (!days.size){ el.hidden = true; return; }
    const sorted = [...days].sort();
    let best = 0, run = 0, prev = null;
    sorted.forEach(d => {
      const t = new Date(d + 'T00:00:00Z');
      run = prev && (t - prev) / 86400000 === 1 ? run + 1 : 1;
      best = Math.max(best, run);
      prev = t;
    });
    const today = new Date();
    const readToday = days.has(iso(today));
    let cur = 0;
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - (readToday ? 0 : 1));
    while (days.has(iso(d))){ cur++; d.setDate(d.getDate() - 1); }
    el.hidden = false;
    el.className = 'brp-streak' + (cur && readToday ? ' lit' : '');
    el.textContent = !cur ? 'Read today to start a new streak · best ' + best + ' days'
      : !readToday ? '🔥 ' + cur + '-day streak — read today to keep it · best ' + best
      : '🔥 ' + cur + '-day streak · best ' + best;
  }

  function refresh(){
    decorate($('passage-body'));
    drawNotes();
    drawStreak();
  }

  window.BrpNotes = { decorate, refresh, exportText, entries };
  refresh();
})();
