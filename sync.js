// Sync with the Bible Plan Android app (and other browsers) through a private
// sync code, the same way the app does it (see supabase/sync.sql in the
// bible-reading-android repo).
//
// Everything that syncs is one item: key -> { v: JSON value, t: ms changed }.
//   tick:<reading key>       date ticked ("2026-11-01"), or 1 if unknown
//   start:<plan id>          the plan's start date
//   hl:<Book>|<ch>|<verse>   highlight colour
//   note:<Book>|<ch>|<verse> note text
//   bm:<Book>|<ch>|<verse>   bookmark: date added, "2026-12-22", or "2026-12-22:5" for a range ending at verse 5
// v null means deleted. The newer t wins. Items live in this browser's
// localStorage ('brp-sync-v1'); app.js keeps its own progress/starts copies
// up to date from them. Loaded before app.js; window.BrpSync is its API.
(function(){
  // The Supabase project (anon key: public by design; the sync code protects the data).
  const SUPABASE_URL = 'https://xvozsgbkgsuqtmyeebjq.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_pJcxgArev-G9xyxwd4UvKw_Xl90QkYJ';
  const configured = !!(SUPABASE_URL && SUPABASE_KEY);

  const KEY = 'brp-sync-v1';
  let state = { items: {}, dirty: [], seq: 0, code: null, lastSync: 0 };
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.items) state = Object.assign(state, s); } catch (e) {}
  const dirty = new Set(state.dirty);
  const listeners = [];

  let warning = false;
  function storageError(){
    if (warning) return;
    warning = true;
    setTimeout(() => window.alert('Browser storage unavailable. Keep this tab open and export progress before closing.'), 0);
  }

  // Read the latest snapshot before each mutation. Keep newer in-memory
  // items if two tabs raced, including deletions. Never echo unchanged data.
  function reconcile(){
    try {
      const disk = JSON.parse(localStorage.getItem(KEY));
      if (!disk || !disk.items) return;
      const changed = [];
      const pending = new Set(disk.dirty);
      let repair = false;
      for (const [key, item] of Object.entries(state.items)){
        const other = disk.items[key];
        if (!other || item.t > other.t){
          disk.items[key] = item;
          if (dirty.has(key)) pending.add(key);
          repair = true;
        }
      }
      for (const [key, item] of Object.entries(disk.items)){
        if (!same(item, state.items[key])) changed.push(key);
      }
      state = disk;
      dirty.clear();
      pending.forEach(key => dirty.add(key));
      if (repair) save();
      if (changed.length) queueMicrotask(() => listeners.forEach(f => f(changed)));
    } catch (e){ storageError(); }
  }
  window.addEventListener('storage', event => {
    if (event.key === KEY){ reconcile(); drawPanel(); }
  });

  function save(){
    state.dirty = [...dirty];
    try { localStorage.setItem(KEY, JSON.stringify(state)); warning = false; } catch (e) { storageError(); }
  }
  const same = (a, b) => JSON.stringify(a == null ? null : a) === JSON.stringify(b == null ? null : b);

  // A local change. Never goes back in time for a key (a clock set back would lose it).
  function put(k, v){ putAll([[k,v]]); }
  function putAll(entries){
    if (!entries.length) return;
    reconcile();
    let modified = false;
    for (const [k,v] of entries){
      const cur = state.items[k];
      if (cur && same(cur.v, v)) continue;
      state.items[k] = { v: v == null ? null : v, t: Math.max(Date.now(), cur ? cur.t + 1 : 0) };
      dirty.add(k);
      modified = true;
    }
    if (!modified) return;
    save();
    drawPanel();
    soon();
  }
  const value = k => { const it = state.items[k]; return it && it.v != null ? it.v : null; };
  // Live values under a prefix, keyed without it.
  function under(prefix){
    const out = {};
    for (const k in state.items) if (k.startsWith(prefix) && state.items[k].v != null) out[k.slice(prefix.length)] = state.items[k].v;
    return out;
  }

  // ---------------- Talking to the server ----------------
  async function rpc(fn, body){
    const headers = { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' };
    // Older anon keys are JWTs and go in Authorization too; sb_publishable_ keys only in apikey.
    if (SUPABASE_KEY.startsWith('eyJ')) headers.Authorization = 'Bearer ' + SUPABASE_KEY;
    const r = await fetch(SUPABASE_URL + '/rest/v1/rpc/' + fn, { method: 'POST', headers, body: JSON.stringify(body) });
    if (!r.ok) throw Object.assign(new Error('Sync failed (HTTP ' + r.status + ')'), {status: r.status});
    return r.json();
  }

  let running = null, error = null;
  // Send local changes, then fetch everything newer. Calls overlap safely.
  function run(){
    reconcile();
    if (!state.code || !configured) return Promise.resolve(0);
    if (running) return running.then(run);
    const code = state.code, session = state.session;
    function active(){
      reconcile();
      return state.code === code && state.session === session;
    }
    running = (async () => {
      try {
        const queued = [...dirty].map(k => ({ k, v: state.items[k].v, t: state.items[k].t }));
        const pending=queued.filter(x=>x.k.length>0 && x.k.length<=200 &&
          JSON.stringify(x.v ?? null).length<=20000);
        const blocked=queued.length-pending.length;
        for (let i = 0; i < pending.length; i += 1000){
          const batch = pending.slice(i, i + 1000);
          // sync_push_checked comes with supabase/sync-push-checked.sql; until that is run, the plain push still works.
          const count=await rpc('sync_push_checked', { p_code: code, p_items: batch })
            .catch(e => e.status === 404 ? rpc('sync_push', { p_code: code, p_items: batch }).then(() => batch.length) : Promise.reject(e));
          if(count!==batch.length)throw Error('Sync was not confirmed. Changes are still pending.');
          if (!active()) return 0;
          batch.forEach(x => { if (state.items[x.k] && state.items[x.k].t === x.t) dirty.delete(x.k); });
          save();
        }
        const changed = [];
        for (;;){
          const previous = state.seq;
          const offset = changed.length;
          const rows = await rpc('sync_pull', { p_code: code, p_since: state.seq });
          if (!active()) return 0;
          rows.forEach(r => {
            const cur = state.items[r.k];
            if (!cur || r.t > cur.t){ state.items[r.k] = { v: r.v, t: r.t }; dirty.delete(r.k); changed.push(r.k); }
            if (r.seq > state.seq) state.seq = r.seq;
          });
          save();
          if (changed.length > offset) listeners.forEach(f => f(changed.slice(offset)));
          if (!rows.length) break;
          if (state.seq <= previous) throw new Error('Invalid sync cursor');
        }
        state.lastSync = Date.now();
        error = blocked ? blocked+' oversized changes pending. Shorten long notes and retry.' : null;
        save();
        return changed.length;
      } catch (e){
        if (!active()) return 0;
        error = e instanceof TypeError ? 'Couldn’t reach the sync server. Check the connection.' : e.message;
        return 0;
      } finally {
        running = null;
        drawPanel();
      }
    })();
    drawPanel();
    return running;
  }
  // A moment after the last change, so a run of ticks goes up together.
  let timer = null;
  function soon(){ if (!state.code) return; clearTimeout(timer); timer = setTimeout(run, 2500); }

  // ---------------- Codes ----------------
  const normalise = c => String(c).toLowerCase().replace(/[^a-z0-9]/g, '');
  const pretty = c => c.match(/.{1,4}/g).join('-');
  function newCode(){
    const alphabet = '23456789abcdefghjkmnpqrstuvwxyz';
    const bytes = crypto.getRandomValues(new Uint8Array(12));
    return [...bytes].map(b => alphabet[b % alphabet.length]).join('');
  }
  // Turns sync on; everything here is sent so it merges with what the code has.
  function link(code){
    reconcile();
    state.session = newCode();
    state.code = code; state.seq = 0; state.lastSync = 0;
    Object.keys(state.items).forEach(k => dirty.add(k));
    save();
    return run();
  }
  function unlink(){ reconcile(); state.session = newCode(); state.code = null; state.seq = 0; state.lastSync = 0; save(); drawPanel(); }

  // ---------------- The Sync panel (under the Progress buttons) ----------------
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  function ago(ms){
    const s = Math.round((Date.now() - ms) / 1000);
    if (s < 60) return 'just now';
    if (s < 3600) return Math.round(s / 60) + ' min ago';
    if (s < 86400) return Math.round(s / 3600) + ' h ago';
    return new Date(ms).toLocaleDateString();
  }
  let panelOpen = false, entering = false, panelMsg = '';
  function drawPanel(){
    const box = document.getElementById('sync-panel');
    const btn = document.getElementById('sync-toggle');
    if (btn) btn.textContent = state.code ? (error ? 'Sync !' : dirty.size ? 'Sync (' + dirty.size + ')' : state.lastSync ? 'Sync ✓' : 'Sync') : 'Sync';
    if (!box) return;
    box.hidden = !panelOpen;
    if (!panelOpen) return;
    if (!configured){ box.innerHTML = '<p class="sync-hint">Sync isn’t set up on this site yet.</p>'; return; }
    if (!state.code){
      box.innerHTML = entering ? `
        <p class="sync-hint">Type the code from Settings → Sync in the app (or another browser). What’s here is merged in; nothing is lost.</p>
        <form class="sync-row" id="sync-form">
          <input id="sync-input" placeholder="xxxx-xxxx-xxxx" autocomplete="off" spellcheck="false">
          <button type="submit" class="download-btn primary">Link</button>
          <button type="button" class="download-btn" id="sync-cancel">Cancel</button>
        </form>
        <p class="sync-error">${esc(panelMsg)}</p>` : `
        <p class="sync-hint">Keep your ticks, start dates, notes and highlights the same here, in the Bible Plan app and on other devices. No account: one private code links them.</p>
        <div class="sync-row">
          <button type="button" class="download-btn primary" id="sync-start">Start syncing</button>
          <button type="button" class="download-btn" id="sync-enter">I have a code</button>
        </div>`;
    } else {
      const status = running ? 'Syncing…' : error ? error : state.lastSync ? 'Last synced ' + ago(state.lastSync) : 'Not synced yet';
      box.innerHTML = `
        <div class="sync-code-label">Your sync code</div>
        <div class="sync-code">${pretty(state.code)}</div>
        <p class="sync-hint">Type it into the app (Settings → Sync → I have a code) or another browser. Keep it private: anyone with it can see and change your ticks and notes.</p>
        <p class="sync-status${error ? ' sync-error' : ''}">${esc(status)} · Pending changes: ${dirty.size}</p>
        <div class="sync-row">
          <button type="button" class="download-btn" id="sync-now">Sync now</button>
          <button type="button" class="download-btn" id="sync-copy">Copy code</button>
          <button type="button" class="download-btn" id="sync-stop">Stop syncing here</button>
        </div>`;
    }
    const on = (id, f) => { const el = document.getElementById(id); if (el) el.onclick = f; };
    on('sync-start', () => link(newCode()));
    on('sync-enter', () => { entering = true; panelMsg = ''; drawPanel(); const i = document.getElementById('sync-input'); if (i) i.focus(); });
    on('sync-cancel', () => { entering = false; drawPanel(); });
    on('sync-now', () => run());
    on('sync-copy', () => { navigator.clipboard && navigator.clipboard.writeText(pretty(state.code)); panelMsg = ''; const s = box.querySelector('.sync-status'); if (s) s.textContent = 'Code copied.'; });
    on('sync-stop', () => {
      if (!confirm('Stop syncing in this browser? It keeps what it has; other devices aren’t affected.')) return;
      unlink();
    });
    const form = document.getElementById('sync-form');
    if (form) form.onsubmit = e => {
      e.preventDefault();
      const code = normalise(document.getElementById('sync-input').value);
      if (code.length < 12){ panelMsg = 'A sync code has 12 letters and numbers.'; drawPanel(); return; }
      entering = false;
      link(code);
    };
  }

  document.addEventListener('DOMContentLoaded', () => {
    const btn = document.getElementById('sync-toggle');
    if (btn) btn.onclick = () => { panelOpen = !panelOpen; entering = false; drawPanel(); };
    drawPanel();
    run();
  });
  // Coming back to the tab picks up changes made elsewhere.
  document.addEventListener('visibilitychange', () => { if (!document.hidden) run(); });

  window.BrpSync = {
    put, putAll, value, under, run, time: k => (state.items[k] && state.items[k].t) || 0, refresh: reconcile, saved: () => !warning,
    completion(raw){
      if (raw === 1 || raw === '1') return 1;
      if (typeof raw !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(raw)) return null;
      const date = new Date(raw + 'T00:00:00Z');
      return Number.isFinite(+date) && date.toISOString().slice(0, 10) === raw ? raw : null;
    },
    onRemote: f => listeners.push(f),
    // First load with sync.js: bring in ticks and starts kept before it existed.
    seed(progress, starts){
      if (Object.keys(state.items).length) return;
      const t = Date.now();
      Object.keys(progress).forEach(k => { state.items['tick:' + k] = { v: progress[k], t }; dirty.add('tick:' + k); });
      Object.keys(starts).forEach(p => { state.items['start:' + p] = { v: starts[p], t }; dirty.add('start:' + p); });
      save();
    }
  };
})();
