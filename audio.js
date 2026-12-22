// Audio Bible: read-aloud with the device's own voice (Web Speech API),
// one verse at a time so the verse being read is highlighted and kept in
// view. Pause, skip a verse back or forward, speed, a sleep timer (minutes
// or "end of chapter"), "Listen from here" on a verse, and it picks up
// where you stopped in a passage. Pausing cancels the voice and restarts
// the verse on resume: speechSynthesis.pause() is unreliable on phones.
// Settings: localStorage brp-audio {rate, voice}; place: brp-audio-pos {k, i}.
const BrpAudio = (() => {
  const RATES = [1, 1.25, 1.5, 2, 0.75];
  const SLEEPS = [0, 15, 30, 60, 'chapter'];
  const nextOf = (list, x) => list[(list.indexOf(x) + 1) % list.length];
  // Chrome can cut off an utterance after ~15 s, so long verses are spoken in sentence pieces.
  function pieces(text) {
    const out = [];
    (text.match(/[^.!?;:]+[.!?;:]+["'’”)]*\s*|[^.!?;:]+$/g) || [text]).forEach(s => {
      const last = out[out.length - 1];
      if (last && last.length + s.length < 220) out[out.length - 1] = last + s; else out.push(s);
    });
    return out.map(s => s.trim()).filter(Boolean);
  }
  // The last item of the chapter that item i is in (items: [{head:true}|{ref}]).
  function chapterEnd(items, i) {
    let j = i + 1;
    while (j < items.length && !items[j].head) j++;
    return j - 1;
  }
  // Where Listen starts: a saved place in this passage, else the top.
  function startAt(pos, key, length) {
    return pos && pos.k === key && Number.isInteger(pos.i) && pos.i > 0 && pos.i < length ? pos.i : 0;
  }
  const sleepLabel = (sleep, deadline, now) => !sleep ? '☾ Sleep' : sleep === 'chapter' ? '☾ End of chapter'
    : '☾ ' + Math.max(1, Math.ceil((deadline - now) / 60000)) + ' min';

  function mount(o) {
    if (typeof document === 'undefined' || !('speechSynthesis' in window)) return null;
    const synth = window.speechSynthesis, $ = id => document.getElementById(id);
    const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch { return d; } };
    const prefs = Object.assign({rate: 1, voice: ''}, read('brp-audio', {}));
    if (!RATES.includes(prefs.rate)) prefs.rate = 1;
    let voices = [], items = [], key = '', at = 0, state = 'idle', token = 0, finished = false;
    let sleep = 0, deadline = 0, sleepTimer = 0, stopAt = -1;

    const english = () => voices.filter(v => /^en(-|_|$)/i.test(v.lang));
    function voice() {
      const en = english();
      return voices.find(v => v.name === prefs.voice) || en.find(v => v.default) || en.find(v => v.localService) || en[0] || voices[0] || null;
    }
    function loadVoices() {
      voices = synth.getVoices();
      const sel = $('audio-voice');
      if (sel) {
        const list = english().length ? english() : voices;
        sel.innerHTML = list.map(v => String(v.name || v.lang || 'Voice')).map(n => `<option value="${n.replace(/"/g, '&quot;')}">${n.replace(/</g, '&lt;')}</option>`).join('');
        const v = voice(); if (v) sel.value = v.name;
        const label = sel.closest && sel.closest('label'); if (label) label.hidden = list.length < 2;
      }
      show();
    }
    const save = () => localStorage.setItem('brp-audio', JSON.stringify(prefs));
    const savePos = () => { try { if (key) localStorage.setItem('brp-audio-pos', JSON.stringify({k: key, i: at})); } catch {} };

    // ----- UI -----
    function show() {
      const can = voices.length > 0 && items.length > 0;
      if(window.navigator?.mediaSession){
        try{navigator.mediaSession.playbackState=state==='idle'?'none':state;}catch{}
      }
      o.listen.hidden = !can;
      $('audio-bar').hidden = state === 'idle' && !finished;
      o.listen.classList.toggle('playing', state !== 'idle');
      o.listen.innerHTML = state === 'playing' ? '&#10073;&#10073; Pause' : state === 'paused' ? '&#9654; Resume' : '&#128266; Listen';
      o.stopBtn.hidden = state === 'idle' && !finished;
      $('audio-rate').textContent = prefs.rate + '×';
      $('audio-sleep').textContent = sleepLabel(sleep, deadline, Date.now());
      $('audio-sleep').classList.toggle('on', !!sleep);
      const it = items[at];
      $('audio-now').textContent = finished ? 'Finished' : it ? it.label : '';
      $('audio-prev').disabled = finished || at <= 0;
      $('audio-next').disabled = finished || at >= items.length - 1;
      $('audio-mark').hidden = !(finished && o.canMark && o.canMark());
      if (o.onState) o.onState(state !== 'idle' || finished);
      document.querySelectorAll('.verse-speaking').forEach(el => { if (el !== (state !== 'idle' && it && it.el)) el.classList.remove('verse-speaking'); });
      if (state !== 'idle' && it && it.el) it.el.classList.add('verse-speaking');
    }
    function follow(el) {
      if (!el || !el.getBoundingClientRect) return;
      const r = el.getBoundingClientRect(), box = o.panel && typeof getComputedStyle === 'function' && getComputedStyle(o.panel).overflowY !== 'visible' ? o.panel.getBoundingClientRect() : {top: 0, bottom: window.innerHeight};
      if (r.top < box.top + 40 || r.bottom > box.bottom - 120) if (el.scrollIntoView) el.scrollIntoView({block: 'center', behavior: 'auto'});
    }

    // ----- speaking -----
    function speak(i) {
      const my = ++token;
      synth.cancel();
      if (i >= items.length || (stopAt >= 0 && i > stopAt)) {
        if (i >= items.length) { state = 'idle'; finished = true; at = items.length - 1; try { localStorage.removeItem('brp-audio-pos'); } catch {} }
        else { state = 'paused'; at = i; savePos(); clearSleep(); }
        stopAt = -1; show(); return;
      }
      at = i; savePos(); show(); follow(items[i].el);
      const parts = pieces(items[i].text);
      let n = 0;
      const next = () => {
        if (my !== token || state !== 'playing') return;
        if (n >= parts.length) { speak(i + 1); return; }
        const u = new SpeechSynthesisUtterance(parts[n++]);
        const v = voice(); if (v) { u.voice = v; u.lang = v.lang; }
        u.rate = prefs.rate;
        u.onend = next;
        u.onerror = e => {
          if (my !== token || e.error === 'interrupted' || e.error === 'canceled') return;
          state = 'idle'; show(); if (o.toast) o.toast('Read-aloud stopped: this device couldn’t speak the passage.');
        };
        synth.speak(u);
      };
      next();
    }
    function play(from) {
      if (!items.length || !voices.length) return;
      finished = false; state = 'playing';
      if (sleep === 'chapter') stopAt = chapterEnd(items, from);
      speak(from);
    }
    function pause() { token++; synth.cancel(); state = 'paused'; savePos(); show(); }
    function stop() { token++; synth.cancel(); state = 'idle'; finished = false; clearSleep(); show(); }
    function clearSleep() { sleep = 0; deadline = 0; clearTimeout(sleepTimer); stopAt = -1; }
    function jump(d) {
      const i = Math.max(0, Math.min(items.length - 1, at + d));
      if (state === 'playing') speak(i); else { at = i; savePos(); show(); follow(items[i].el); }
    }

    o.listen.addEventListener('click', () => {
      if (state === 'playing') pause();
      else if (state === 'paused') play(at);
      else play(startAt(read('brp-audio-pos', null), key, items.length));
    });
    o.stopBtn.addEventListener('click', () => { if (o.onStop) o.onStop(); stop(); });
    $('audio-prev').onclick = () => jump(-1);
    $('audio-next').onclick = () => jump(1);
    $('audio-rate').onclick = () => { prefs.rate = nextOf(RATES, prefs.rate); save(); if (state === 'playing') speak(at); else show(); };
    $('audio-sleep').onclick = () => {
      const was = sleep;
      clearSleep();
      sleep = nextOf(SLEEPS, was);
      if (typeof sleep === 'number' && sleep) {
        deadline = Date.now() + sleep * 60000;
        sleepTimer = setTimeout(() => { if (state === 'playing') pause(); clearSleep(); show(); }, sleep * 60000);
      } else if (sleep === 'chapter' && state !== 'idle') stopAt = chapterEnd(items, at);
      show();
    };
    if (typeof setInterval === 'function') setInterval(() => { if (sleep && typeof sleep === 'number' && !$('audio-bar').hidden) show(); }, 30000);
    $('audio-mark').onclick = () => { if (o.mark) o.mark(); finished = false; show(); };
    const sel = $('audio-voice');
    if (sel) sel.onchange = () => { prefs.voice = sel.value; save(); if (state === 'playing') speak(at); };
    if(window.navigator?.mediaSession){
      const controls={play:()=>{if(items.length&&state!=='playing')play(at);},pause:()=>{if(state==='playing')pause();},
        stop,previoustrack:()=>{if(items.length)jump(-1);},nexttrack:()=>{if(items.length)jump(1);}};
      for(const [action,fn] of Object.entries(controls))try{navigator.mediaSession.setActionHandler(action,fn);}catch{}
    }
    loadVoices();
    synth.addEventListener('voiceschanged', loadVoices);

    return {
      // Reads the passage now on the page: chapter headings and verses.
      load(k, body) {
        stop();
        key = k || '';
        items = [];
        body.querySelectorAll('.chapter-head, .verse').forEach(el => {
          if (el.classList.contains('chapter-head')) {
            const m = el.textContent.match(/^(.*)\s(\d+)$/);
            items.push({head: true, el: null, label: el.textContent, text: m ? m[1] + ' chapter ' + m[2] + '.' : el.textContent});
          } else {
            const [book, ch, v] = (el.dataset.ref || '').split('|');
            const text = (el.childNodes ? Array.from(el.childNodes).filter(n => n.nodeType === 3).map(n => n.textContent).join('') : el.textContent || '').trim();
            if (text) items.push({ref: el.dataset.ref, el, label: book + ' ' + ch + ':' + v, text});
          }
        });
        at = 0; show();
      },
      clear() { stop(); items = []; key = ''; show(); },
      stop,
      playFrom(ref) { const i = items.findIndex(x => x.ref === ref); if (i >= 0) play(i); },
      pauseIfPlaying(){if(state==='playing')pause();},
      playing: () => state === 'playing',
      available: () => voices.length > 0 && items.length > 0,
    };
  }
  return {pieces, chapterEnd, startAt, sleepLabel, RATES, SLEEPS, nextOf, mount};
})();
