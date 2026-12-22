// Study journal (SOAP: Scripture, Observation, Application, Prayer).
// Each entry is one sync item, study:<id> = a JSON string:
//   {"d":"2026-12-22","u":"2026-12-22","label":"Ruth 1:16–17","ref":"Ruth|1|16","end":17,
//    "plan":"daily:December:22","s":"verse text","o":"…","a":"…","p":"…"}
// ref/end link it to verses, plan to a plan reading; both are optional.
// The Bible Plan app's Study.kt reads and writes the same format.
const BrpStudy = (() => {
  const MAX = 2000;
  const DATE = /^\d{4}-\d{2}-\d{2}$/;
  const validDate = s => typeof s === 'string' && DATE.test(s) && (d => Number.isFinite(+d) && d.toISOString().slice(0, 10) === s)(new Date(s + 'T00:00:00Z'));
  const text = (x, max = MAX) => x === undefined || (typeof x === 'string' && x.length <= max);

  // A stored value -> entry, or null if it isn't a valid one. chapters: {book: n}.
  function parse(value, chapters) {
    let e;
    try { e = typeof value === 'string' ? JSON.parse(value) : null; } catch { return null; }
    if (!e || typeof e !== 'object' || Array.isArray(e)) return null;
    if (!validDate(e.d) || !validDate(e.u) || typeof e.label !== 'string' || !e.label.trim() || e.label.length > 120) return null;
    if (!['s', 'o', 'a', 'p'].every(k => text(e[k]))) return null;
    if (e.ref !== undefined) {
      const m = typeof e.ref === 'string' && /^([^|]+)\|([1-9]\d*)\|([1-9]\d*)$/.exec(e.ref);
      if (!m || (chapters && !(+m[2] <= chapters[m[1]])) || +m[3] > 999) return null;
      if (e.end !== undefined && !(Number.isInteger(e.end) && e.end > +m[3] && e.end <= 999)) return null;
    } else if (e.end !== undefined) return null;
    if (e.plan !== undefined && !(typeof e.plan === 'string' && /^[a-z0-9]+:[A-Za-z0-9:]{1,60}$/.test(e.plan))) return null;
    const known = new Set(['d', 'u', 'label', 'ref', 'end', 'plan', 's', 'o', 'a', 'p']);
    if (Object.keys(e).some(k => !known.has(k))) return null;
    return e;
  }
  function encode(e) {
    const out = {d: e.d, u: e.u, label: e.label.trim().slice(0, 120)};
    if (e.ref) { out.ref = e.ref; if (e.end) out.end = e.end; }
    if (e.plan) out.plan = e.plan;
    for (const k of ['s', 'o', 'a', 'p']) if (e[k] && e[k].trim()) out[k] = e[k].trim().slice(0, MAX);
    return JSON.stringify(out);
  }
  const has = e => ['o', 'a', 'p'].some(k => e[k] && e[k].trim());
  const newId = today => today.replace(/-/g, '') + '-' + Math.random().toString(36).slice(2, 8);

  function exportText(entries) {
    if (!entries.length) return '';
    const lines = ['', 'STUDY JOURNAL', ''];
    entries.slice().sort((x, y) => x.e.d < y.e.d ? -1 : x.e.d > y.e.d ? 1 : x.id < y.id ? -1 : 1).forEach(({e}) => {
      lines.push(e.label + ' (' + e.d + ')');
      [['s', 'Scripture'], ['o', 'Observation'], ['a', 'Application'], ['p', 'Prayer']].forEach(([k, name]) => {
        if (e[k]) lines.push('  ' + name + ': ' + e[k].split('\n').join('\n    '));
      });
      lines.push('');
    });
    return lines.join('\n');
  }

  // ---------------- Page ----------------
  // ctx: {chapters, today(), open(book, chapter, verse)}
  function mount(ctx) {
    if (typeof BrpSync === 'undefined' || typeof document === 'undefined') return null;
    const $ = id => document.getElementById(id);
    const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    const all = () => Object.entries(BrpSync.under('study:')).map(([id, v]) => ({id, e: parse(v, ctx.chapters)})).filter(x => x.e);
    let editing = null, armed = false;

    function draw() {
      const box = $('study-journal');
      if (!box) return;
      const list = all().sort((x, y) => (y.e.u + y.id).localeCompare(x.e.u + x.id));
      box.innerHTML = `<div class="sj-head"><h2 class="extras-title">Study journal</h2>
          <button type="button" class="download-btn primary" id="sj-new">New entry</button></div>
        ${list.length ? `<ul class="notes-list">${list.slice(0, 50).map(({id, e}) => `<li><button type="button" class="note-item sj-item" data-id="${esc(id)}">
          <b>${esc(e.label)} <i class="jn-tags">${esc(e.d)}</i></b><span>${esc((e.o || e.a || e.p || '').split('\n')[0].slice(0, 160))}</span></button></li>`).join('')}</ul>`
          : '<p class="charts-hint">Scripture, Observation, Application, Prayer. Start one here, from a verse, or from "Study this reading" under a plan reading.</p>'}`;
      $('sj-new').onclick = () => open(null, {label: ''});
      box.querySelectorAll('[data-id]').forEach(b => b.onclick = () => open(b.dataset.id));
    }

    // id: an existing entry, or null for a new one seeded with draft.
    function open(id, draft, recover) {
      const found = id && parse(BrpSync.value('study:' + id), ctx.chapters);
      const e = found || Object.assign({d: ctx.today(), u: ctx.today(), s: '', o: '', a: '', p: ''}, draft);
      editing = {id: found ? id : (recover?.id || newId(ctx.today())), e, isNew: !found};
      armed = false;
      const dlg = $('study-dialog');
      $('sj-label').value = e.label || '';
      $('sj-s').value = e.s || ''; $('sj-o').value = e.o || ''; $('sj-a').value = e.a || ''; $('sj-p').value = e.p || '';
      $('sj-when').textContent = found ? 'Started ' + e.d + (e.u !== e.d ? ' · edited ' + e.u : '') : 'New entry';
      $('sj-delete').hidden = !found; $('sj-delete').textContent = 'Delete';
      $('sj-open').hidden = !e.ref;
      $('sj-status').textContent = '';
      leaving=false;
      Comfort.attach('sj',dlg,editing,fields,recover,dirty);
      dlg.showModal();
      (e.label ? $('sj-o') : $('sj-label')).focus();
    }
    function save() {
      const e = Object.assign({}, editing.e, {label: $('sj-label').value, s: $('sj-s').value, o: $('sj-o').value, a: $('sj-a').value, p: $('sj-p').value, u: ctx.today()});
      if (!e.label.trim()) { $('sj-status').textContent = 'Add the passage this is about.'; $('sj-label').focus(); return; }
      if (!has(e)) { $('sj-status').textContent = 'Write an observation, application or prayer first.'; $('sj-o').focus(); return; }
      const value = encode(e);
      if (!parse(value, ctx.chapters)) { $('sj-status').textContent = 'Couldn\u2019t save this entry.'; return; }
      BrpSync.put('study:' + editing.id, value);
      if(BrpSync.saved()) Comfort.drop('sj',editing.id);
      $('study-dialog').close(); draw();
    }
    $('sj-save').onclick = save;
    // Leaving with unsaved writing takes a second Cancel (or Escape), so a slip doesn't lose it.
    let leaving = false;
    const fields = ['sj-label', 'sj-s', 'sj-o', 'sj-a', 'sj-p'];
    const dirty = () => fields.map(f => $(f).value).join('\u0000') !== [editing.e.label || '', editing.e.s || '', editing.e.o || '', editing.e.a || '', editing.e.p || ''].join('\u0000');
    function leave(ev){
      if (dirty() && !leaving){
        if (ev) ev.preventDefault();
        leaving = true; $('sj-status').textContent = 'Not saved. ' + (ev ? 'Press Escape' : 'Tap Cancel') + ' again to discard.';
        setTimeout(() => { leaving = false; }, 4000);
        return;
      }
      leaving = false;
      Comfort.drop('sj',editing.id);
      if (!ev) $('study-dialog').close();
    }
    Comfort.register('sj',r=>open(r.id,r.base||{},r));
    $('sj-cancel').onclick = () => leave(null);
    $('study-dialog').addEventListener('cancel', leave);
    $('sj-delete').onclick = () => {
      if (!armed) { armed = true; $('sj-delete').textContent = 'Tap again to delete'; return; }
      BrpSync.put('study:' + editing.id, null);
      if(BrpSync.saved()) Comfort.drop('sj',editing.id); $('study-dialog').close(); draw();
    };
    $('sj-open').onclick = () => {
      const [book, ch, v] = editing.e.ref.split('|');
      $('study-dialog').close(); ctx.open(book, +ch, +v);
    };
    BrpSync.onRemote(draw);
    draw();
    // For the verse sheet: the first entry linked to this verse.
    const forVerse = ref => (all().find(x => x.e.ref === ref) || {}).id || null;
    return {draw, open, forVerse, entries: all};
  }

  return {parse, encode, exportText, newId, mount};
})();
