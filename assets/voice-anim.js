/* Voice-over animations for lesson pages.
   Markup:
     <figure class="va" id="va-x">
       <svg viewBox="...">...</svg>
       <script type="application/json" class="va-lines">["Scene 1 words", "Scene 2 words"]</script>
     </figure>
   The player adds captions, scene dots and controls. While scene N plays, the
   svg has classes r1..rN (scenes reached) and nN (scene now), so each lesson's
   own CSS decides what moves. Each scene waits for its sentence to finish.
   Voice and speed are shared with read-aloud (localStorage ra-voice, ra-rate).
   No voice on the device: captions play on a timer. */
(function () {
  'use strict';
  var figs = document.querySelectorAll('figure.va');
  if (!figs.length) return;
  var synth = window.speechSynthesis;

  var css = '' +
    'figure.va{margin:20px 0;border:1px solid var(--line);border-radius:12px;background:var(--surface);padding:12px}' +
    '.va-head{display:flex;align-items:center;gap:8px;color:var(--muted);font-size:14px;margin:0 4px 6px}' +
    'figure.va svg{display:block;width:100%;height:auto}' +
    'figure.va svg text{fill:var(--ink);font-family:inherit}' +
    'figure.va .q{fill:var(--muted)}' +
    'figure.va .bx{fill:var(--bg);stroke:var(--line);stroke-width:1.5;transition:stroke .3s,stroke-width .3s,opacity .4s}' +
    'figure.va .wire{stroke:var(--muted);stroke-width:2;fill:none}' +
    'figure.va .acc{fill:var(--accent)}figure.va .hot{fill:#f5b301}' +
    'figure.va .mono{font-family:ui-monospace,Menlo,Consolas,monospace}' +
    'figure.va .dim{opacity:.22;transition:opacity .5s}' +
    'figure.va .hide{opacity:0;transition:opacity .5s}' +
    '.va-cap{min-height:3.2em;margin:10px 4px 2px;font-size:17px;line-height:1.5}' +
    '.va-ctl{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:6px 4px 2px}' +
    '.va-ctl button{font:inherit;font-size:15px;border:1px solid var(--line);background:var(--bg);color:var(--ink);' +
    'border-radius:8px;padding:6px 14px;min-height:38px;cursor:pointer}' +
    '.va-ctl button.va-play{background:var(--accent);border-color:var(--accent);color:var(--bg);font-weight:600}' +
    '.va-dots{display:flex;flex-wrap:wrap;gap:6px}' +
    '.va-dots button{width:30px;height:30px;min-height:0;border-radius:50%;padding:0;font-size:12px;color:var(--muted)}' +
    '.va-dots button.on{background:var(--accent);border-color:var(--accent);color:var(--bg)}' +
    '.va-dots button.done{border-color:var(--accent);color:var(--accent)}' +
    '@keyframes va-blink{50%{opacity:.25}}@keyframes va-fade{from{opacity:0}to{opacity:1}}' +
    '@keyframes va-glow{50%{stroke-width:6}}@keyframes va-draw{from{stroke-dashoffset:var(--len,800)}to{stroke-dashoffset:0}}' +
    '@keyframes va-spin{to{transform:rotate(360deg)}}' +
    '@media print{.va-ctl,.va-dots{display:none}}';
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  function load(k, d) { try { var v = localStorage.getItem('ra-' + k); return v == null ? d : v; } catch (e) { return d; } }

  var voices = [];
  function getVoices() {
    if (!synth) return [];
    var all = synth.getVoices();
    var en = all.filter(function (v) { return /^en/i.test(v.lang); });
    voices = (en.length ? en : all).sort(function (a, b) { return (b.localService - a.localService) || a.name.localeCompare(b.name); });
    return voices;
  }
  if (synth) { getVoices(); if (synth.addEventListener) synth.addEventListener('voiceschanged', getVoices); }
  function pickVoice() {
    var want = load('voice', '');
    for (var i = 0; i < voices.length; i++) if (voices[i].name === want) return voices[i];
    return voices[0];
  }

  var players = [];
  // Only one thing speaks at a time: read-aloud fires 'speech-takeover' too.
  document.addEventListener('speech-takeover', function (e) {
    players.forEach(function (p) { if (p !== e.detail) p.pause(); });
  });

  [].forEach.call(figs, function (fig) {
    var svg = fig.querySelector('svg'), data = fig.querySelector('.va-lines');
    if (!svg || !data) return;
    var lines; try { lines = JSON.parse(data.textContent); } catch (e) { return; }
    var cur = 0, playing = false, token = 0, timer = 0, finished = false;

    var head = document.createElement('div'); head.className = 'va-head';
    head.textContent = '▶ Watch and listen · about ' + Math.max(1, Math.round(lines.join(' ').split(/\s+/).length / 140)) + ' min';
    fig.insertBefore(head, svg);
    var cap = document.createElement('p'); cap.className = 'va-cap'; cap.setAttribute('aria-live', 'polite');
    cap.textContent = 'Press Play to watch. ' + lines.length + ' short scenes.';
    var ctl = document.createElement('div'); ctl.className = 'va-ctl';
    ctl.innerHTML = '<button type="button" class="va-play">▶ Play</button><button type="button" class="va-again">↺ Start over</button><div class="va-dots"></div>';
    data.after(cap); cap.after(ctl);
    var playB = ctl.querySelector('.va-play'), dots = ctl.querySelector('.va-dots');
    lines.forEach(function (_, i) {
      var b = document.createElement('button'); b.type = 'button'; b.textContent = i + 1;
      b.setAttribute('aria-label', 'Scene ' + (i + 1));
      b.onclick = function () { start(i); };
      dots.appendChild(b);
    });

    function paint(n) {
      var c = [];
      for (var k = 1; k <= n + 1; k++) c.push('r' + k);
      c.push('n' + (n + 1));
      svg.setAttribute('class', '');
      void svg.getBoundingClientRect();
      svg.setAttribute('class', c.join(' '));
      [].forEach.call(dots.children, function (b, i) { b.className = i === n ? 'on' : (i < n ? 'done' : ''); });
      cap.textContent = lines[n];
    }
    function ui() { playB.textContent = playing ? '⏸ Pause' : (finished ? '↺ Play again' : (cur > 0 || svg.getAttribute('class') ? '▶ Resume' : '▶ Play')); }
    function next(my) {
      if (my !== token || !playing) return;
      if (cur < lines.length - 1) go(cur + 1);
      else { playing = false; finished = true; token++; clearTimeout(timer); ui(); }
    }
    function go(n) {
      cur = n; paint(n);
      token++; clearTimeout(timer);
      var my = token, rate = parseFloat(load('rate', '1')) || 1;
      var words = lines[n].split(/\s+/).length, minMs = 3000;
      if (synth && getVoices().length) {
        synth.cancel();
        var u = new SpeechSynthesisUtterance(lines[n]), v = pickVoice();
        if (v) { u.voice = v; u.lang = v.lang; }
        u.rate = rate;
        var t0 = Date.now();
        u.onend = function () { var w = Math.max(0, minMs - (Date.now() - t0)); setTimeout(function () { next(my); }, w + 500); };
        u.onerror = function (e) { if (e.error !== 'interrupted' && e.error !== 'canceled') next(my); };
        synth.speak(u);
        timer = setTimeout(function () { next(my); }, words * 900 / rate + 6000);
      } else {
        timer = setTimeout(function () { next(my); }, Math.max(minMs, words * 380 / rate) + 800);
      }
    }
    var me = {
      pause: function () {
        if (!playing) return;
        playing = false; token++; clearTimeout(timer); if (synth) synth.cancel(); ui();
      }
    };
    function start(n) {
      finished = false; playing = true; ui();
      document.dispatchEvent(new CustomEvent('speech-takeover', { detail: me }));
      go(n);
    }
    playB.onclick = function () {
      if (playing) { me.pause(); return; }
      start(finished ? 0 : cur);
    };
    ctl.querySelector('.va-again').onclick = function () { start(0); };
    players.push(me);
  });
  window.addEventListener('pagehide', function () { if (synth) synth.cancel(); });
})();
