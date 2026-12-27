/* Read aloud for lesson pages (on every lesson page).
   Uses the browser's own speech engine (Web Speech API): free, no server.
   Add to a page with: <script src="../assets/read-aloud.js" defer></script>
   Reads headings, paragraphs, list items, table rows, drawing captions and
   the questions in "More cases" (answers stay hidden until opened).
   Skips code, quizzes, practice widgets, reminders, the pager and the message board. */
(function () {
  'use strict';
  var synth = window.speechSynthesis;
  var main = document.querySelector('main .wrap');
  if (!main) return;

  // ---------- styles ----------
  var css = '' +
    '.ra-bar{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:16px 0;padding:10px 12px;' +
    'border:1px solid var(--line);border-radius:10px;background:var(--surface);font-size:15px}' +
    '.ra-bar.float{position:fixed;left:50%;bottom:12px;transform:translateX(-50%);width:min(788px,calc(100% - 24px));' +
    'margin:0;z-index:50;border-color:var(--accent);box-shadow:0 6px 24px rgba(0,0,0,.22)}' +
    'body.ra-float{padding-bottom:var(--ra-h,90px)}' +
    '.ra-spacer{display:none}body.ra-float .ra-spacer{display:block}' +
    '.ra-bar button{font:inherit;border:1px solid var(--line);background:var(--bg);color:var(--ink);border-radius:8px;' +
    'padding:6px 12px;cursor:pointer;min-height:36px}' +
    '.ra-bar button:hover{border-color:var(--accent)}' +
    '.ra-bar button.ra-main{background:var(--accent);border-color:var(--accent);color:var(--bg);font-weight:600}' +
    '.ra-bar select{font:inherit;font-size:14px;border:1px solid var(--line);background:var(--bg);color:var(--ink);' +
    'border-radius:8px;padding:5px 6px;max-width:100%}' +
    '.ra-bar label{color:var(--muted);font-size:14px;display:flex;align-items:center;gap:4px}' +
    '.ra-voice{flex:1 1 180px;min-width:0}.ra-voice select{width:100%}' +
    '.ra-status{flex-basis:100%;color:var(--muted);font-size:13px}' +
    '.ra-tip{flex-basis:100%;color:var(--muted);font-size:13px;margin:0}.ra-tip strong{color:var(--ink);font-weight:600}' +
    '.ra-bar.float .ra-tip{display:none}' +
    '.ra-status:empty{display:none}' +
    '.ra-on{background:var(--accent-soft);outline:2px solid var(--accent);outline-offset:3px;border-radius:4px;' +
    'transition:background .2s}' +
    'body.ra-active .ra-block{cursor:pointer}' +
    'body.ra-active .ra-block:hover:not(.ra-on){background:var(--accent-soft)}' +
    '@media print{.ra-bar{display:none}}';
  var st = document.createElement('style');
  st.textContent = css;
  document.head.appendChild(st);

  // ---------- collect what to read ----------
  var SKIP = '.va,.prog,.prog-status,.board,.sim,.speech,.calc,.bcanvas,.sliders,.gate-demo,.demo,.router-sim,.chips,.bars,form,button,select,textarea,.reminder,.pager,pre,code,script,style,.quiz,[data-quiz],.ra-bar,details:not([open])>*:not(summary),[aria-hidden="true"]';
  var PICK = 'h1,h2,h3,h4,p,li,tr,figure,summary,blockquote';

  function clean(t) {
    return t
      .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}️]/gu, '')
      .replace(/\s*→\s*/g, ' to ')
      .replace(/\s*[↓↑←]\s*/g, ' ')
      .replace(/\s*·\s*/g, ', ')
      .replace(/(\d)\s*[–-]\s*(\d)/g, '$1 to $2')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function textOf(el) {
    var tag = el.tagName;
    if (tag === 'FIGURE') {
      var cap = el.querySelector('figcaption');
      if (cap) return 'Drawing. ' + cap.textContent;
      var svg = el.querySelector('[aria-label]');
      return svg ? 'Drawing: ' + svg.getAttribute('aria-label') : '';
    }
    if (tag === 'TR') {
      var cells = [].map.call(el.children, function (c) { return c.textContent.trim(); });
      return cells.join('. ');
    }
    if (tag === 'SUMMARY') return 'Case. ' + el.textContent;
    // list item / paragraph: ignore nested lists (they get their own turn)
    var copy = el.cloneNode(true);
    [].forEach.call(copy.querySelectorAll('ul,ol,svg'), function (n) { n.remove(); });
    return copy.textContent;
  }

  function collect() {
    var out = [];
    var nodes = main.querySelectorAll(PICK + ',svg.roadmap');
    [].forEach.call(nodes, function (el) {
      if (el.closest(SKIP)) return;
      // a bare svg (not in a figure): read its label
      if (el.tagName.toLowerCase() === 'svg') {
        if (el.closest('figure')) return;
        var l = el.getAttribute('aria-label');
        if (l) { el.classList.add('ra-block'); out.push({ el: el, text: 'Drawing: ' + clean(l) }); }
        return;
      }
      // skip a block that sits inside another picked block (e.g. p inside li),
      // except nested list items, which get their own turn
      var parent = el.parentElement && el.parentElement.closest(PICK);
      if (parent && main.contains(parent) && !(el.tagName === 'LI' && parent.tagName === 'LI')) return;
      if (el.tagName === 'FIGCAPTION') return;
      var t = clean(textOf(el));
      if (/^H[1-4]$/.test(el.tagName)) t = t.replace(/^(\d+),\s*/, 'Part $1. ');
      if (!t || (out.length && out[out.length - 1].text === t)) return;
      el.classList.add('ra-block');
      out.push({ el: el, text: t });
    });
    return out;
  }

  // split long text into sentence chunks (Chrome stops long utterances)
  function chunks(t) {
    if (t.length < 220) return [t];
    var parts = t.match(/[^.!?]+[.!?]+["”)]*\s*|[^.!?]+$/g) || [t];
    var res = [], cur = '';
    parts.forEach(function (p) {
      if ((cur + p).length > 220 && cur) { res.push(cur.trim()); cur = ''; }
      cur += p;
    });
    if (cur.trim()) res.push(cur.trim());
    return res;
  }

  // ---------- settings ----------
  function load(k, d) { try { var v = localStorage.getItem('ra-' + k); return v === null ? d : v; } catch (e) { return d; } }
  function save(k, v) { try { localStorage.setItem('ra-' + k, v); } catch (e) {} }

  // ---------- the bar ----------
  var bar = document.createElement('div');
  bar.className = 'ra-bar';
  bar.setAttribute('role', 'region');
  bar.setAttribute('aria-label', 'Read aloud');
  bar.innerHTML =
    '<button type="button" class="ra-main" aria-label="Read aloud">▶ Read aloud</button>' +
    '<button type="button" class="ra-prev" aria-label="Previous part" title="Previous part">⏮</button>' +
    '<button type="button" class="ra-next" aria-label="Next part" title="Next part">⏭</button>' +
    '<button type="button" class="ra-stop" aria-label="Stop" title="Stop">⏹</button>' +
    '<label>Speed <select class="ra-rate">' +
    ['0.8', '0.9', '1', '1.1', '1.25', '1.5'].map(function (r) { return '<option value="' + r + '">' + r + '×</option>'; }).join('') +
    '</select></label>' +
    '<label class="ra-voice">Voice <select class="ra-voices"><option>Loading…</option></select></label>' +
    '<div class="ra-status" aria-live="polite"></div>' +
    '<p class="ra-tip">Suggested voice: <strong>Microsoft Clara</strong> or <strong>Jenny Online</strong> on the <strong>Edge</strong> browser</p>';

  var anchor = main.querySelector('.lead') || main.querySelector('h1');
  var spacer = document.createElement('div');
  spacer.className = 'ra-spacer';
  if (anchor) anchor.after(bar); else main.prepend(bar);
  bar.after(spacer);

  var $ = function (s) { return bar.querySelector(s); };
  var btnMain = $('.ra-main'), btnPrev = $('.ra-prev'), btnNext = $('.ra-next'), btnStop = $('.ra-stop');
  var selRate = $('.ra-rate'), selVoice = $('.ra-voices'), status = $('.ra-status');

  if (!synth || !window.SpeechSynthesisUtterance) {
    status.textContent = 'This browser cannot read aloud. Try Chrome, Edge or Safari.';
    [btnMain, btnPrev, btnNext, btnStop, selRate, selVoice].forEach(function (b) { b.disabled = true; });
    return;
  }

  selRate.value = load('rate', '1');
  if (!selRate.value) selRate.value = '1';

  // ---------- voices ----------
  var voices = [];
  var GOOD = /natural|neural|premium|enhanced|google|samantha|ava|serena|daniel|aria|jenny|guy/i;
  function fillVoices() {
    var all = synth.getVoices();
    voices = all.filter(function (v) { return /^en/i.test(v.lang); });
    if (!voices.length) voices = all;
    voices.sort(function (a, b) {
      if (a.localService !== b.localService) return a.localService ? -1 : 1;
      if (window.dgkLangRank) { var la = dgkLangRank(a), lb = dgkLangRank(b); if (la !== lb) return la - lb; }
      var ga = GOOD.test(a.name) ? 0 : 1, gb = GOOD.test(b.name) ? 0 : 1;
      if (ga !== gb) return ga - gb;
      return a.lang === b.lang ? a.name.localeCompare(b.name) : a.lang.localeCompare(b.lang);
    });
    if (!voices.length) { selVoice.innerHTML = '<option>No voices yet</option>'; return; }
    var groups = { local: '', online: '' };
    voices.forEach(function (v, i) {
      var tag = v.localService ? 'on device' : 'online';
      groups[v.localService ? 'local' : 'online'] +=
        '<option value="' + i + '">' + v.name.replace(/</g, '') + ' (' + v.lang + ') · ' + tag + '</option>';
    });
    selVoice.innerHTML =
      (groups.local ? '<optgroup label="On this device (works offline)">' + groups.local + '</optgroup>' : '') +
      (groups.online ? '<optgroup label="Online (text sent to Google or Microsoft)">' + groups.online + '</optgroup>' : '');
    var want = load('voice', '');
    var idx = voices.findIndex(function (v) { return v.name === want; });
    if (idx < 0 && window.dgkPreferred) idx = voices.findIndex(window.dgkPreferred);
    selVoice.value = String(idx >= 0 ? idx : 0);
    if (status.dataset.novoice) { status.textContent = ''; delete status.dataset.novoice; }
  }
  fillVoices();
  if ('onvoiceschanged' in synth) synth.addEventListener('voiceschanged', fillVoices);
  setTimeout(function () {
    if (!synth.getVoices().length) {
      status.dataset.novoice = '1';
      status.textContent = 'No voices found on this device. On a Raspberry Pi, a speech package needs to be installed first; ask your coach, or listen on your laptop or phone.';
    }
  }, 2000);

  // ---------- playback ----------
  var blocks = null, i = 0, part = 0, parts = [], playing = false, active = false, token = 0;

  function mark(on) {
    var cur = main.querySelector('.ra-on');
    if (cur) cur.classList.remove('ra-on');
    if (!on || !blocks[i]) return;
    var el = blocks[i].el;
    el.classList.add('ra-on');
    var r = el.getBoundingClientRect();
    if (r.top < 70 || r.bottom > window.innerHeight - bar.offsetHeight - 40) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }

  function setUI() {
    btnMain.textContent = playing ? '⏸ Pause' : (blocks && i > 0 ? '▶ Resume' : '▶ Read aloud');
    btnMain.setAttribute('aria-label', playing ? 'Pause' : 'Read aloud');
    bar.classList.toggle('playing', playing);
    if (active && !bar.classList.contains('float')) {
      spacer.style.height = bar.offsetHeight + 'px';
      spacer.style.margin = '16px 0';
    }
    bar.classList.toggle('float', active);
    document.body.classList.toggle('ra-float', active);
    if (active) document.body.style.setProperty('--ra-h', (bar.offsetHeight + 30) + 'px');
  }

  function speakPart() {
    if (!playing) return;
    if (i >= blocks.length) { finish(); return; }
    if (part === 0) { parts = chunks(blocks[i].text); mark(true); }
    var u = new SpeechSynthesisUtterance((window.dgkSay ? window.dgkSay(parts[part]) : parts[part]));
    var v = voices[+selVoice.value];
    if (v) { u.voice = v; u.lang = v.lang; } else { u.lang = 'en-US'; }
    u.rate = parseFloat(selRate.value) || 1;
    var my = ++token;
    u.onend = function () {
      if (my !== token || !playing) return;
      part++;
      if (part >= parts.length) { part = 0; i++; }
      speakPart();
    };
    u.onerror = function (e) {
      if (my !== token) return;
      if (e.error === 'interrupted' || e.error === 'canceled') return;
      status.textContent = 'Speech stopped (' + e.error + '). Press Read aloud to try again.';
      playing = false; setUI();
    };
    synth.speak(u);
  }

  function start() {
    if (!blocks) blocks = collect();
    if (!blocks.length) return;
    document.body.classList.add('ra-active');
    playing = true; active = true; setUI();
    document.dispatchEvent(new CustomEvent('speech-takeover', { detail: 'read-aloud' }));
    synth.cancel();
    speakPart();
  }
  // Pause = stop and remember the place (pause/resume is unreliable in Chrome)
  function pause() { playing = false; token++; synth.cancel(); part = 0; setUI(); }
  function finish() { playing = false; active = false; token++; synth.cancel(); i = 0; part = 0; mark(false); setUI(); status.textContent = 'Finished.'; }
  function stop() { playing = false; active = false; token++; synth.cancel(); i = 0; part = 0; mark(false); document.body.classList.remove('ra-active'); setUI(); status.textContent = ''; }
  function jump(n) {
    if (!blocks) blocks = collect();
    i = Math.max(0, Math.min(blocks.length - 1, n)); part = 0;
    if (playing) { token++; synth.cancel(); speakPart(); } else { mark(true); setUI(); }
  }

  btnMain.addEventListener('click', function () { status.textContent = status.dataset.novoice ? status.textContent : ''; playing ? pause() : start(); });
  btnStop.addEventListener('click', stop);
  btnPrev.addEventListener('click', function () { jump(i - 1); });
  btnNext.addEventListener('click', function () { jump(i + 1); });
  selRate.addEventListener('change', function () { save('rate', selRate.value); if (playing) jump(i); });
  selVoice.addEventListener('change', function () { var v = voices[+selVoice.value]; if (v) save('voice', v.name); if (playing) jump(i); });

  // Click any part of the lesson to read from there (once read aloud is on)
  main.addEventListener('click', function (e) {
    if (!document.body.classList.contains('ra-active')) return;
    if (e.target.closest('a,button,input,select,label,summary,.ra-bar')) return;
    var el = e.target.closest('.ra-block');
    if (!el) return;
    var n = blocks.findIndex(function (b) { return b.el === el; });
    if (n < 0) return;
    if (!playing) { i = n; part = 0; start(); } else jump(n);
  });

  // a voice-over animation started: pause here (it keeps the bar in place to resume)
  document.addEventListener('speech-takeover', function (e) { if (e.detail !== 'read-aloud' && playing) pause(); });
  window.addEventListener('pagehide', function () { synth.cancel(); });
})();
