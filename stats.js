// Reading stats (Plans page): streaks, days, chapters and books finished,
// words, reading time, Old/New Testament, weekly consistency, a month
// calendar, each plan's finish date, and a no-guilt way back after missed
// days. summarize() is pure (tools/phase9.test.mjs); the Bible Plan app's
// ReadingStats.kt does the same sums.
//
// Reading time syncs as rt:<date>|<device> = seconds, one item per device
// per day, so two devices reading on the same day add up instead of
// overwriting each other.
const BrpStats = (() => {
  const DAY = 86400000;
  const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const at = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  const monday = d => addDays(d, -((d.getDay() + 6) % 7));

  // data: {plans:[{id,name,units:[{key,label,chapters:[{book,chapter}]}]}], progress:{key:date|1},
  //        books:[...66], chapters:{book:n}, words:{book:[...]}, time:{'date|device':seconds}, today:'YYYY-MM-DD'}
  function summarize(data) {
    const today = at(data.today), byDay = new Map(), read = new Set();
    for (const plan of data.plans) for (const u of plan.units) {
      const v = data.progress[u.key];
      if (!v) continue;
      u.chapters.forEach(c => read.add(c.book + '|' + c.chapter));
      if (typeof v === 'string' && v <= data.today) {
        if (!byDay.has(v)) byDay.set(v, []);
        byDay.get(v).push(plan.name + ' · ' + u.label);
      }
    }
    const days = [...byDay.keys()].sort();
    let best = 0, run = 0, prev = null;
    for (const d of days) {
      const t = at(d);
      run = prev && Math.round((t - prev) / DAY) === 1 ? run + 1 : 1;
      best = Math.max(best, run); prev = t;
    }
    const readToday = byDay.has(data.today);
    let current = 0;
    for (let d = readToday ? today : addDays(today, -1); byDay.has(iso(d)); d = addDays(d, -1)) current++;

    let words = 0, ot = 0, nt = 0, otTotal = 0, ntTotal = 0, booksDone = 0;
    const ntFrom = data.books.includes('Matthew') ? data.books.indexOf('Matthew') : 39;
    data.books.forEach((b, i) => {
      const n = data.chapters[b];
      let done = 0;
      for (let c = 1; c <= n; c++) if (read.has(b + '|' + c)) { done++; words += (data.words[b] || [])[c - 1] || 0; }
      if (i < ntFrom) { ot += done; otTotal += n; } else { nt += done; ntTotal += n; }
      if (done === n) booksDone++;
    });

    const weeks = [], start = monday(today);
    for (let w = 7; w >= 0; w--) {
      const from = addDays(start, -7 * w);
      let n = 0;
      for (let i = 0; i < 7; i++) if (byDay.has(iso(addDays(from, i)))) n++;
      weeks.push({from: iso(from), days: n});
    }
    let last28 = 0;
    for (let i = 0; i < 28; i++) if (byDay.has(iso(addDays(today, -i)))) last28++;

    const seconds = {};
    for (const [k, v] of Object.entries(data.time || {})) {
      const d = k.split('|')[0];
      if (/^\d{4}-\d{2}-\d{2}$/.test(d) && Number.isFinite(+v) && +v > 0) seconds[d] = (seconds[d] || 0) + Math.min(+v, DAY / 1000);
    }
    const timeTotal = Object.values(seconds).reduce((a, b) => a + b, 0);
    let timeWeek = 0;
    for (let i = 0; i < 7; i++) timeWeek += seconds[iso(addDays(start, i))] || 0;

    return {current, best, readToday, readingDays: days.length, chapters: read.size, books: booksDone,
      words, ot, otTotal, nt, ntTotal, weeks, last28, byDay, seconds, timeTotal, timeWeek};
  }

  const duration = s => s < 60 ? (s ? '<1 min' : '0 min') : s < 3600 ? Math.round(s / 60) + ' min' : (s / 3600).toFixed(s < 36000 ? 1 : 0).replace(/\.0$/, '') + ' h';
  const big = n => n >= 10000 ? Math.round(n / 1000) + 'k' : n.toLocaleString();
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  // ctx: {data(), plans: [{id,name,report()}] , recover(kind), readingOpen(), open(plan)}
  function mount(ctx) {
    const box = document.getElementById('reading-stats');
    if (!box || typeof BrpSync === 'undefined') return;
    let month = null, picked = null, armed = false;

    function draw() {
      const data = ctx.data(), s = summarize(data);
      const today = at(data.today);
      if (!month) month = new Date(today.getFullYear(), today.getMonth(), 1);
      const tile = (n, label) => `<div class="st-tile"><strong>${n}</strong><span>${label}</span></div>`;
      const bar = (n, total, label) => `<div class="st-bar"><span>${label}</span><div class="st-track"><i style="width:${total ? Math.round(n / total * 100) : 0}%"></i></div><small>${n} / ${total} · ${total ? Math.floor(n / total * 100) : 0}%</small></div>`;
      const peak = Math.max(1, ...[...s.byDay.values()].map(l => l.length));
      const end = new Date(month.getFullYear(), month.getMonth() + 1, 1), cells = [];
      for (let d = monday(month); d < end || cells.length % 7; d = addDays(d, 1)) {
        const k = iso(d), list = s.byDay.get(k) || [];
        const level = list.length ? Math.min(4, Math.ceil(list.length / peak * 4)) : 0;
        cells.push(`<button type="button" class="st-day${d.getMonth() !== month.getMonth() ? ' out' : ''}${k === data.today ? ' today' : ''}${k === picked ? ' on' : ''}" data-day="${k}" data-level="${level}"
          aria-label="${d.toLocaleDateString(undefined, {weekday: 'long', day: 'numeric', month: 'long'})}: ${list.length ? list.length + ' read' : 'nothing ticked'}">${d.getDate()}</button>`);
      }
      const pickedList = picked && s.byDay.get(picked);
      const plans = ctx.plans.map(p => ({p, r: p.report()})).filter(x => x.r.status !== 'Available');
      const behind = ctx.plans.find(p => p.current);
      const r = behind && behind.report();
      const missed = r && r.status === 'Active' ? r.missed.length : 0;
      box.innerHTML = `<details class="st-box" open><summary><h2 class="extras-title">Reading stats</h2></summary>
        <div class="st-tiles">
          ${tile((s.current ? '🔥 ' : '') + s.current, 'day streak')}
          ${tile(s.best, 'best streak')}
          ${tile(s.readingDays, s.readingDays === 1 ? 'reading day' : 'reading days')}
          ${tile(s.chapters, 'of 1,189 chapters')}
          ${tile(s.books, 'of 66 books finished')}
          ${tile(big(s.words), 'words read (est.)')}
          ${tile(duration(s.timeWeek), 'reading this week')}
          ${tile(duration(s.timeTotal), 'reading in all')}
        </div>
        <h3 class="st-h">Old and New Testament</h3>
        ${bar(s.ot, s.otTotal, 'Old')}${bar(s.nt, s.ntTotal, 'New')}
        <h3 class="st-h">Consistency <small>${s.last28} of the last 28 days</small></h3>
        <div class="st-weeks" role="img" aria-label="Days read in each of the last 8 weeks: ${s.weeks.map(w => w.days).join(', ')}">
          ${s.weeks.map((w, i) => `<div><i style="height:${w.days / 7 * 100}%"></i><span>${i === 7 ? 'This' : at(w.from).getDate() + '/' + (at(w.from).getMonth() + 1)}</span></div>`).join('')}
        </div>
        <h3 class="st-h st-cal-head"><button type="button" class="st-nav" id="st-prev" aria-label="Previous month">‹</button>
          <span>${month.toLocaleDateString(undefined, {month: 'long', year: 'numeric'})}</span>
          <button type="button" class="st-nav" id="st-next" aria-label="Next month" ${month.getFullYear() === today.getFullYear() && month.getMonth() === today.getMonth() ? 'disabled' : ''}>›</button></h3>
        <div class="st-cal"><b>M</b><b>T</b><b>W</b><b>T</b><b>F</b><b>S</b><b>S</b>${cells.join('')}</div>
        <p class="st-picked" role="status">${picked ? esc(at(picked).toLocaleDateString(undefined, {weekday: 'long', day: 'numeric', month: 'long'})) + ': ' + (pickedList ? pickedList.map(esc).join(', ') : 'nothing ticked') : 'Tap a day to see what you read.'}</p>
        ${plans.length ? `<h3 class="st-h">Plans</h3><ul class="st-plans">${plans.map(({p, r}) =>
          `<li><b>${esc(p.name)}</b><span>${r.status === 'Completed' ? 'Finished ✓' : r.status + (r.finish ? ' · finish ' + at(r.finish).toLocaleDateString(undefined, {day: 'numeric', month: 'short', year: 'numeric'}) : '')}</span></li>`).join('')}</ul>` : ''}
        ${missed ? `<div class="st-recover"><p><b>${missed} behind on ${esc(behind.name)}.</b> That's fine. Pick up wherever suits you:</p>
          ${r.s.extra ? '' : '<button type="button" class="download-btn" id="st-catch">Catch up gently (+1 a day)</button>'}
          <button type="button" class="download-btn" id="st-fresh">${armed ? 'Tap again: fresh start' : 'Fresh start from my next reading'}</button>
          <small>A fresh start forgives the missed days and carries on from your next unread reading. Your ticks stay.</small></div>` : ''}
        <small class="st-note">Reading time counts while a passage is open and you're reading or listening, on every device you sync.</small>
      </details>`;
      const $ = id => document.getElementById(id);
      $('st-prev').onclick = () => { month = new Date(month.getFullYear(), month.getMonth() - 1, 1); draw(); };
      $('st-next').onclick = () => { month = new Date(month.getFullYear(), month.getMonth() + 1, 1); draw(); };
      box.querySelectorAll('[data-day]').forEach(b => b.onclick = () => { picked = picked === b.dataset.day ? null : b.dataset.day; draw(); });
      if ($('st-catch')) $('st-catch').onclick = () => ctx.recover('catch-up');
      if ($('st-fresh')) $('st-fresh').onclick = () => {
        if (!armed) { armed = true; draw(); setTimeout(() => { armed = false; draw(); }, 4000); return; }
        armed = false; ctx.recover('fresh');
      };
    }

    // ---- reading time ----
    if (typeof setInterval !== 'function' || typeof addEventListener !== 'function' || typeof localStorage === 'undefined') return {draw, flush(){}};
    let device = localStorage.getItem('brp-device');
    if (!device) { device = Math.random().toString(36).slice(2, 10); try { localStorage.setItem('brp-device', device); } catch {} }
    let lastActive = Date.now(), pending = 0;
    const active = () => { lastActive = Date.now(); };
    ['scroll', 'pointerdown', 'keydown', 'wheel', 'touchmove'].forEach(e => addEventListener(e, active, {capture: true, passive: true}));
    function flush() {
      if (!pending) return;
      const key = 'rt:' + iso(new Date()) + '|' + device;
      BrpSync.put(key, Math.min(86400,(+BrpSync.value(key) || 0) + pending));
      pending = 0;
    }
    setInterval(() => {
      const listening = typeof speechSynthesis !== 'undefined' && speechSynthesis.speaking && !speechSynthesis.paused;
      if (ctx.readingOpen() && !document.hidden && (listening || Date.now() - lastActive < 120000)) pending += 5;
      if (pending >= 60) flush();
    }, 5000);
    document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });
    addEventListener('pagehide', flush);

    return {draw, flush};
  }

  return {summarize, mount};
})();
