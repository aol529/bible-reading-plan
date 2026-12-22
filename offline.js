// Saving chapters for reading without internet. Uses the same addresses the
// reader fetches, in the cache the service worker reads from, so a saved
// chapter opens offline. bible-api.com allows about 15 requests per 30
// seconds, so downloads go one at a time, a little over two seconds apart.
const OfflineBible = (() => {
  const CACHE = 'brp-bible', GAP = 2200;
  const url = (code, book, chapter) => 'https://bible-api.com/' + encodeURIComponent(book + ' ' + chapter) + '?translation=' + code;
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  let running = null;

  async function savedCount(code) {
    if (typeof caches === 'undefined') return 0;
    const keys = await (await caches.open(CACHE)).keys();
    return keys.filter(r => r.url.endsWith('?translation=' + code)).length;
  }

  // targets: [{book, chapter}]. Skips what's already saved, so a stopped
  // download picks up where it left off.
  async function save(code, targets, onStep) {
    if (running) return {busy: true};
    const job = running = {stop: false};
    const cache = await caches.open(CACHE);
    let saved = 0, missing = 0, failed = 0;
    try {
      navigator.storage?.persist?.();
      for (let i = 0; i < targets.length && !job.stop; i++) {
        const t = targets[i], address = url(code, t.book, t.chapter);
        onStep(i, targets.length, t);
        if (await cache.match(address)) continue;
        if (!navigator.onLine) { failed = targets.length - i; break; }
        for (let attempt = 0; attempt < 3 && !job.stop; attempt++) {
          let response;
          try { response = await fetch(address, {cache: 'no-store'}); } catch { response = null; }
          if (response && response.ok) { await cache.put(address, response); saved++; break; }
          if (response && response.status === 404) { missing++; break; }
          if (attempt === 2) { failed++; break; }
          await sleep(response && response.status === 429 ? 31000 : 5000);
        }
        await sleep(GAP);
      }
    } finally { running = null; }
    return {saved, missing, failed, stopped: job.stop};
  }

  async function remove(code) {
    const cache = await caches.open(CACHE);
    const keys = (await cache.keys()).filter(r => r.url.endsWith('?translation=' + code));
    await Promise.all(keys.map(k => cache.delete(k)));
    return keys.length;
  }

  // ctx: {books, chapters, translation(), upcoming()}
  function mount(ctx) {
    const box = document.getElementById('offline-box');
    if (typeof navigator === 'undefined' || typeof caches === 'undefined') { if (box) box.hidden = true; return; }
    if (navigator.serviceWorker && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
    if (!box) return;
    const $ = id => document.getElementById(id);
    const status = $('offline-status'), picker = $('offline-book'), stop = $('offline-stop');
    const total = ctx.books.reduce((n, b) => n + ctx.chapters[b], 0);
    ctx.books.forEach(b => picker.add(new Option(b, b)));
    const allOf = books => books.flatMap(b => Array.from({length: ctx.chapters[b]}, (_, i) => ({book: b, chapter: i + 1})));
    const minutes = n => Math.max(1, Math.round(n * GAP / 60000));

    async function refresh() {
      const t = ctx.translation(), n = await savedCount(t.code);
      $('offline-count').textContent = n.toLocaleString() + ' of ' + total.toLocaleString() + ' chapters saved in ' + t.label;
      $('offline-remove').hidden = !n || !!running;
      $('offline-all').textContent = 'Whole Bible (~' + minutes(total - n) + ' min)';
    }
    async function run(targets, what) {
      const code = ctx.translation().code;
      box.querySelectorAll('.offline-go').forEach(b => b.disabled = true);
      stop.hidden = false; $('offline-remove').hidden = true;
      const result = await save(code, targets, (i, n, t) => {
        status.textContent = 'Saving ' + what + ' · ' + t.book + ' ' + t.chapter + ' (' + (i + 1) + ' of ' + n + '). Keep this page open.';
      });
      box.querySelectorAll('.offline-go').forEach(b => b.disabled = false);
      stop.hidden = true;
      if (result.busy) return;
      status.textContent = (result.stopped ? 'Stopped. ' : !navigator.onLine && result.failed ? 'No connection. ' : 'Done. ') +
        (result.saved ? result.saved + ' new chapters saved. ' : 'Nothing new to save. ') +
        (result.missing ? result.missing + ' not in this version. ' : '') +
        (result.failed ? result.failed + ' couldn\u2019t be saved; try again later.' : '');
      refresh();
    }
    $('offline-upcoming').onclick = () => run(ctx.upcoming(), 'upcoming readings');
    $('offline-book-go').onclick = () => run(allOf([picker.value]), picker.value);
    $('offline-all').onclick = () => run(allOf(ctx.books), 'the whole Bible');
    stop.onclick = () => { if (running) running.stop = true; status.textContent = 'Stopping\u2026'; };
    $('offline-remove').onclick = async () => {
      const btn = $('offline-remove');
      if (!btn.classList.contains('confirm')) { btn.classList.add('confirm'); btn.textContent = 'Tap again to remove'; setTimeout(() => { btn.classList.remove('confirm'); btn.textContent = 'Remove saved chapters'; }, 4000); return; }
      btn.classList.remove('confirm'); btn.textContent = 'Remove saved chapters';
      const n = await remove(ctx.translation().code);
      status.textContent = n + ' chapters removed.'; refresh();
    };
    box.addEventListener('toggle', () => box.open && refresh());
    addEventListener('brp-version', refresh);
    refresh();
  }

  return {mount, save, savedCount, remove, url};
})();
