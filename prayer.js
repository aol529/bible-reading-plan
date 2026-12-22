// Prayer journal: requests with a category, scripture and private
// reflections, a "prayed today" history, daily reminders (notifications in
// the app; here reminded requests come first), and answered prayers with a
// testimony. One sync item each, pr:<id> = a JSON string:
//   {"d":"2026-12-01","u":"2026-12-22","t":"Mum's health","c":"family","r":"Philippians 4:6",
//    "n":"…","rem":1,"pc":5,"pl":"2026-12-21","ad":"2026-12-22","tm":"…"}
// ad (answered date) marks it answered. The app's PrayerJournal.kt uses the same format.
const BrpPrayer = (() => {
  const MAX = 2000;
  const CATEGORIES = [['family', 'Family'], ['friends', 'Friends'], ['health', 'Health'], ['work', 'Work and study'],
    ['church', 'Church'], ['guidance', 'Guidance'], ['thanks', 'Thanksgiving'], ['world', 'The world'], ['other', 'Other']];
  const NAMES = Object.fromEntries(CATEGORIES);
  const validDate = s => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && (d => Number.isFinite(+d) && d.toISOString().slice(0, 10) === s)(new Date(s + 'T00:00:00Z'));
  const str = (x, max = MAX) => x === undefined || (typeof x === 'string' && x.length <= max);
  const KEYS = ['d', 'u', 't', 'c', 'r', 'n', 'rem', 'pc', 'pl', 'ad', 'tm'];

  function parse(value) {
    let e;
    try { e = typeof value === 'string' ? JSON.parse(value) : null; } catch { return null; }
    if (!e || typeof e !== 'object' || Array.isArray(e) || Object.keys(e).some(k => !KEYS.includes(k))) return null;
    if (!validDate(e.d) || !validDate(e.u) || typeof e.t !== 'string' || !e.t.trim() || e.t.length > 120 || !(e.c in NAMES)) return null;
    if (!str(e.r, 120) || !str(e.n) || !str(e.tm)) return null;
    if (e.rem !== undefined && e.rem !== 1) return null;
    if (e.pc !== undefined && !(Number.isInteger(e.pc) && e.pc > 0 && e.pc <= 100000)) return null;
    if (e.pl !== undefined && !validDate(e.pl)) return null;
    if (e.ad !== undefined && !validDate(e.ad)) return null;
    if (e.tm !== undefined && e.ad === undefined) return null;
    return e;
  }
  function encode(e) {
    const o = {d: e.d, u: e.u, t: e.t.trim().slice(0, 120), c: e.c};
    if (e.r && e.r.trim()) o.r = e.r.trim().slice(0, 120);
    if (e.n && e.n.trim()) o.n = e.n.trim().slice(0, MAX);
    if (e.rem) o.rem = 1;
    if (e.pc) { o.pc = e.pc; if (e.pl) o.pl = e.pl; }
    if (e.ad) { o.ad = e.ad; if (e.tm && e.tm.trim()) o.tm = e.tm.trim().slice(0, MAX); }
    return JSON.stringify(o);
  }
  const prayed = (e, today) => Object.assign({}, e, {pc: (e.pc || 0) + (e.pl === today ? 0 : 1), pl: today, u: today});

  function exportText(entries) {
    if (!entries.length) return '';
    const lines = ['', 'PRAYER JOURNAL', ''];
    entries.slice().sort((x, y) => (x.e.d + x.id).localeCompare(y.e.d + y.id)).forEach(({e}) => {
      lines.push(e.t + ' (' + NAMES[e.c] + ', since ' + e.d + ')');
      if (e.r) lines.push('  Scripture: ' + e.r);
      if (e.n) lines.push('  Reflections: ' + e.n.split('\n').join('\n    '));
      if (e.pc) lines.push('  Prayed ' + e.pc + (e.pc === 1 ? ' time' : ' times') + ', last ' + e.pl);
      if (e.ad) lines.push('  Answered ' + e.ad + (e.tm ? ': ' + e.tm.split('\n').join('\n    ') : ''));
      lines.push('');
    });
    return lines.join('\n');
  }

  // ---------------- Page ----------------
  function mount(ctx) {
    if (typeof BrpSync === 'undefined' || typeof document === 'undefined') return null;
    const $ = id => document.getElementById(id);
    const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    const all = () => Object.entries(BrpSync.under('pr:')).map(([id, v]) => ({id, e: parse(v)})).filter(x => x.e && /^[A-Za-z0-9-]{1,40}$/.test(x.id));
    let tab = 'open', category = '', editing = null, armed = false, leaving = false;
    const short = s => new Date(s + 'T00:00:00').toLocaleDateString(undefined, {day: 'numeric', month: 'short'});

    function draw() {
      const box = $('prayer-journal');
      if (!box) return;
      const today = ctx.today(), list = all();
      const open = list.filter(x => !x.e.ad), answered = list.filter(x => x.e.ad);
      const used = [...new Set(list.map(x => x.e.c))];
      if (category && !used.includes(category)) category = '';
      const due = x => x.e.rem && x.e.pl !== today;
      const shown = (tab === 'open' ? open : answered).filter(x => !category || x.e.c === category)
        .sort(tab === 'open' ? (a, b) => (due(b) - due(a)) || (b.e.u + b.id).localeCompare(a.e.u + a.id) : (a, b) => (b.e.ad + b.id).localeCompare(a.e.ad + a.id));
      const toPray = open.filter(due).length;
      box.innerHTML = `<div class="sj-head"><h2 class="extras-title">Prayer journal</h2>
          <button type="button" class="download-btn primary" id="pj-new">New request</button></div>
        ${list.length ? `<div class="jn-chips" role="group" aria-label="Show">
            <button type="button" class="jn-chip${tab === 'open' ? ' on' : ''}" data-tab="open" aria-pressed="${tab === 'open'}">Praying <small>${open.length}</small></button>
            <button type="button" class="jn-chip${tab === 'answered' ? ' on' : ''}" data-tab="answered" aria-pressed="${tab === 'answered'}">Answered <small>${answered.length}</small></button>
            ${used.length > 1 ? `<select id="pj-cat" aria-label="Category"><option value="">All categories</option>${CATEGORIES.filter(([k]) => used.includes(k)).map(([k, n]) => `<option value="${k}"${k === category ? ' selected' : ''}>${n}</option>`).join('')}</select>` : ''}
          </div>
          ${tab === 'open' && toPray ? `<p class="pj-due">🔔 ${toPray} to pray for today</p>` : ''}
          <ul class="notes-list">${shown.map(({id, e}) => {
            const meta = [NAMES[e.c], e.r, e.pc ? 'prayed ' + e.pc + '×' + (e.pl ? ', last ' + short(e.pl) : '') : 'not yet prayed', e.rem ? '🔔 daily' : ''].filter(Boolean).map(esc).join(' · ');
            return `<li class="pj-row"><button type="button" class="note-item pj-item${e.ad ? ' pj-answered' : ''}" data-id="${esc(id)}">
              <b>${esc(e.t)}</b><span>${e.ad ? 'Answered ' + esc(short(e.ad)) + (e.tm ? ' · ' + esc(e.tm.split('\n')[0].slice(0, 140)) : '') : meta}</span></button>
              ${e.ad ? '' : `<button type="button" class="download-btn pj-prayed" data-prayed="${esc(id)}" ${e.pl === today ? 'disabled' : ''}>${e.pl === today ? '✓ Prayed' : '🙏 Prayed'}</button>`}</li>`;
          }).join('') || '<li class="charts-hint">Nothing here yet.</li>'}</ul>`
        : '<p class="charts-hint">Keep track of what you\u2019re praying for, how often, and how prayers were answered. Daily reminders arrive in the Bible Plan app.</p>'}`;
      $('pj-new').onclick = () => open_(null);
      box.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { tab = b.dataset.tab; draw(); });
      if ($('pj-cat')) $('pj-cat').onchange = e => { category = e.target.value; draw(); };
      box.querySelectorAll('[data-id]').forEach(b => b.onclick = () => open_(b.dataset.id));
      box.querySelectorAll('[data-prayed]').forEach(b => b.onclick = () => {
        const id = b.dataset.prayed, e = parse(BrpSync.value('pr:' + id));
        if (e) { BrpSync.put('pr:' + id, encode(prayed(e, ctx.today()))); draw(); }
      });
    }

    const fields = ['pj-t', 'pj-c', 'pj-r', 'pj-n', 'pj-rem', 'pj-done', 'pj-ad', 'pj-tm'];
    const read = () => fields.map(f => $(f).type === 'checkbox' ? $(f).checked : $(f).value).join('\u0000');
    let initial = '';
    function open_(id,recover) {
      const found = id && parse(BrpSync.value('pr:' + id));
      const today = ctx.today();
      const e = found || {d: today, u: today, t: '', c: 'family'};
      editing = {id: found ? id : recover?.id || today.replace(/-/g, '') + '-' + Math.random().toString(36).slice(2, 8), e};
      armed = false; leaving = false;
      $('pj-t').value = e.t; $('pj-c').value = e.c; $('pj-r').value = e.r || ''; $('pj-n').value = e.n || '';
      $('pj-rem').checked = !!e.rem; $('pj-done').checked = !!e.ad; $('pj-ad').value = e.ad || today; $('pj-ad').max = today; $('pj-tm').value = e.tm || '';
      $('pj-answer').hidden = !e.ad;
      $('pj-history').textContent = found ? 'Added ' + e.d + ' · ' + (e.pc ? 'prayed ' + e.pc + (e.pc === 1 ? ' time' : ' times') + ', last ' + e.pl : 'not prayed yet') : 'New request';
      $('pj-delete').hidden = !found; $('pj-delete').textContent = 'Delete';
      $('pj-status').textContent = '';
      initial = read();
      Comfort.attach('pj',$('prayer-dialog'),editing,fields,recover,()=>read()!==initial);
      $('prayer-dialog').showModal();
      (found ? $('pj-n') : $('pj-t')).focus();
    }
    $('pj-done').onchange = () => { $('pj-answer').hidden = !$('pj-done').checked; };
    $('pj-save').onclick = () => {
      const today = ctx.today();
      const e = Object.assign({}, editing.e, {t: $('pj-t').value, c: $('pj-c').value, r: $('pj-r').value, n: $('pj-n').value,
        rem: $('pj-rem').checked ? 1 : undefined, ad: $('pj-done').checked ? ($('pj-ad').value || today) : undefined, tm: $('pj-done').checked ? $('pj-tm').value : undefined, u: today});
      if (!e.t.trim()) { $('pj-status').textContent = 'Write what you\u2019re praying for.'; $('pj-t').focus(); return; }
      if (e.ad && e.ad > today) e.ad = today;
      const value = encode(e);
      if (!parse(value)) { $('pj-status').textContent = 'Couldn\u2019t save this request.'; return; }
      BrpSync.put('pr:' + editing.id, value);
      if(BrpSync.saved()) Comfort.drop('pj',editing.id);
      if (e.ad && !editing.e.ad) tab = 'answered';
      $('prayer-dialog').close(); draw();
    };
    function leave(ev) {
      if (read() !== initial && !leaving) {
        if (ev) ev.preventDefault();
        leaving = true; $('pj-status').textContent = 'Not saved. ' + (ev ? 'Press Escape' : 'Tap Cancel') + ' again to discard.';
        setTimeout(() => { leaving = false; }, 4000);
        return;
      }
      Comfort.drop('pj',editing.id);
      if (!ev) $('prayer-dialog').close();
    }
    Comfort.register('pj',r=>open_(r.id,r));
    $('pj-cancel').onclick = () => leave(null);
    $('prayer-dialog').addEventListener('cancel', leave);
    $('pj-delete').onclick = () => {
      if (!armed) { armed = true; $('pj-delete').textContent = 'Tap again to delete'; return; }
      BrpSync.put('pr:' + editing.id, null);
      if(BrpSync.saved()) Comfort.drop('pj',editing.id); $('prayer-dialog').close(); draw();
    };
    BrpSync.onRemote(draw);
    draw();
    return {draw, open: open_, entries: all};
  }

  return {parse, encode, prayed, exportText, mount, CATEGORIES};
})();
