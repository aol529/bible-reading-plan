// Verse highlights and notes, the "My notes" list and the reading streak,
// the same as in the Bible Plan app. Stored in sync.js items (hl:/note:
// keys, "Book|chapter|verse"), so they sync. Tap a verse in a passage to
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
    const hl = BrpSync.under('hl:'), notes = BrpSync.under('note:');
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
    copy.querySelectorAll('sup, .note-mark').forEach(x => x.remove());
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
    const shareText=words+' ('+label+')';
    const sheet = document.createElement('div');
    sheet.id = 'verse-sheet';
    sheet.className = 'verse-sheet';
    sheet.setAttribute('role', 'dialog');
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
        <button type="button" id="vs-share" ${typeof navigator.share==='function'?'':'hidden'}>Share</button>
      </div>
      <div class="verse-sheet-label">Highlight</div>
      <div class="swatches">
        ${COLOURS.map(c => `<button type="button" class="swatch hl-swatch-${c}${hl === c ? ' on' : ''}" data-colour="${c}" aria-label="${c}"${hl === c ? ' aria-pressed="true"' : ''}></button>`).join('')}
        ${colours.some(Boolean) ? '<button type="button" class="download-btn" id="vs-unhl">Remove</button>' : ''}
      </div>
      <label for="vs-note">Note on ${esc(ref.label)}</label>
      <textarea id="vs-note" rows="3" placeholder="What stood out to you?">${esc(note)}</textarea>
      <div class="verse-sheet-row">
        <button type="button" class="download-btn" id="vs-copy">Copy</button>
        ${note ? '<button type="button" class="download-btn danger" id="vs-delete">Delete note</button>' : ''}
        <button type="button" class="download-btn primary" id="vs-save">Done</button>
      </div>`;
    document.body.appendChild(sheet);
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
    sheet.addEventListener('keydown', e => { if (e.key === 'Escape'){ e.stopPropagation(); save(); } });
  }
  function closeSheet(){ const s = $('verse-sheet'); if (s) s.remove(); }

  // ---------------- My notes (home) ----------------
  function drawNotes(){
    const box = $('my-notes');
    if (!box) return;
    const hl = BrpSync.under('hl:'), notes = BrpSync.under('note:');
    const ids = [...new Set([...Object.keys(hl), ...Object.keys(notes)])].map(parse)
      .sort((a, b) => (books.indexOf(a.book) - books.indexOf(b.book)) || (a.chapter - b.chapter) || (a.verse - b.verse));
    if (!ids.length){
      box.innerHTML = `<h2 class="extras-title">My notes</h2>
        <p class="charts-hint">While reading, tap a verse to highlight it or add a note.</p>`;
      return;
    }
    let lastBook = '';
    box.innerHTML = `<h2 class="extras-title">My notes</h2>
      <ul class="notes-list">${ids.map(r => {
        const head = r.book !== lastBook ? `<li class="notes-book">${esc(r.book)}</li>` : '';
        lastBook = r.book;
        return head + `<li><button type="button" class="note-item${hl[r.id] ? ' hl-edge-' + hl[r.id] : ''}" data-ref="${esc(r.id)}">
          <b>${esc(r.label)}</b><span>${notes[r.id] ? esc(notes[r.id]) : 'Highlighted'}</span></button></li>`;
      }).join('')}</ul>`;
    box.querySelectorAll('[data-ref]').forEach(b => b.onclick = () => {
      const r = parse(b.dataset.ref);
      if (window.BrpOpenVerse) BrpOpenVerse(r.book, r.chapter, r.verse);
    });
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

  window.BrpNotes = { decorate, refresh };
  refresh();
})();
