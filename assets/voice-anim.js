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
   Or a layout template (flow, steps, compare, cycle, hub) from a JSON spec:
     <figure class="va"><script type="application/json" class="va-spec">{...}</script></figure>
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
    voices = (en.length ? en : all).sort(window.dgkVoiceSort || function (a, b) { return (b.localService - a.localService) || a.name.localeCompare(b.name); });
    return voices;
  }
  if (synth) { getVoices(); if (synth.addEventListener) synth.addEventListener('voiceschanged', getVoices); }
  function pickVoice() {
    var want = load('voice', '');
    for (var i = 0; i < voices.length; i++) if (voices[i].name === want) return voices[i];
    if (window.dgkPreferred) for (var j = 0; j < voices.length; j++) if (window.dgkPreferred(voices[j])) return voices[j];
    return voices[0];
  }

  // ---------- layout templates: build the drawing from a small JSON spec ----------
  // spec: {"t":"flow|steps|compare|cycle|hub","items":[["Title","small text"],...],
  //        "heads":["Left","Right"] (compare; items are [col,"text"]), "tag":"closing line",
  //        "lines":["scene 1 words", ...]}  Scene k reveals item k; the last scene shows the tag.
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  function wrap(s, max) {
    var w = String(s || '').split(' '), out = [], line = '';
    w.forEach(function (x) {
      if ((line + ' ' + x).trim().length > max && line) { out.push(line); line = x; }
      else line = (line + ' ' + x).trim();
    });
    if (line) out.push(line);
    return out;
  }
  function txt(x, y, lines, size, cls, weight, anchor) {
    var s = '<text x="' + x + '" y="' + y + '" font-size="' + size + '" text-anchor="' + (anchor || 'middle') + '"' +
      (cls ? ' class="' + cls + '"' : '') + (weight ? ' font-weight="' + weight + '"' : '') + '>';
    lines.forEach(function (l, i) { s += '<tspan x="' + x + '" dy="' + (i ? size * 1.25 : 0) + '">' + esc(l) + '</tspan>'; });
    return s + '</text>';
  }
  function box(k, x, y, w, h, t, sub) {
    var tl = wrap(t, Math.floor(w / 8.6)), sl = sub ? wrap(sub, Math.floor(w / 6.6)) : [];
    var th = tl.length * 18.75 + (sl.length ? 6 + sl.length * 15 : 0);
    var y0 = y + h / 2 - th / 2 + 13;
    return '<g class="it i' + k + '"><rect class="bx" x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="10"/>' +
      txt(x + w / 2, y0, tl, 15, '', 600) + (sl.length ? txt(x + w / 2, y0 + tl.length * 18.75 + 4, sl, 12, 'q') : '') + '</g>';
  }
  function arrow(k, d) { return '<path class="ar a' + k + '" d="' + d + '" marker-end="url(#vam)"/>'; }
  function build(spec, uid) {
    var it = spec.items || [], n = it.length, s = '', H = 200, t = spec.t || 'flow';
    if (t === 'flow') {
      var gap = 34, w = (720 - gap * (n - 1)) / n, h = 104;
      it.forEach(function (x, i) {
        var bx = 20 + i * (w + gap);
        s += box(i + 1, bx, 30, w, h, x[0], x[1]);
        if (i) s += arrow(i + 1, 'M' + (bx - gap + 4) + ' 82H' + (bx - 4));
      });
      H = 200;
    } else if (t === 'steps') {
      it.forEach(function (x, i) {
        var y = 24 + i * 56;
        s += '<g class="it i' + (i + 1) + '"><circle class="bx" cx="52" cy="' + (y + 22) + '" r="19"/>' +
          txt(52, y + 28, [String(i + 1)], 16, '', 700) + txt(88, y + 18, [x[0]], 15, '', 600, 'start') +
          (x[1] ? txt(88, y + 37, [x[1]], 13, 'q', '', 'start') : '') + '</g>';
      });
      H = 24 + n * 56 + 54;
    } else if (t === 'compare') {
      var rows = [0, 0];
      s += '<rect class="bx" x="20" y="16" width="350" height="__H__" rx="12"/><rect class="bx" x="390" y="16" width="350" height="__H__" rx="12"/>' +
        txt(195, 44, [spec.heads[0]], 16, '', 700) + txt(565, 44, [spec.heads[1]], 16, '', 700);
      it.forEach(function (x, i) {
        var c = x[0], y = 76 + rows[c] * 34, lines = wrap(x[1], 40);
        rows[c] += lines.length;
        s += '<g class="it i' + (i + 1) + '">' + txt(c ? 565 : 195, y, lines, 14, '') + '</g>';
      });
      var bh = 56 + Math.max(rows[0], rows[1]) * 34;
      s = s.replace(/__H__/g, bh);
      H = 16 + bh + 52;
    } else if (t === 'cycle') {
      var P = [[30, 24], [480, 24], [480, 150], [30, 150]], w2 = 250, h2 = 76;
      it.forEach(function (x, i) { s += box(i + 1, P[i][0], P[i][1], w2, h2, x[0], x[1]); });
      s += arrow(2, 'M284 62H476') + arrow(3, 'M605 104V146') + arrow(4, 'M476 188H284') + arrow(1, 'M155 146V104');
      H = 280;
    } else if (t === 'hub') {
      var C = [[270, 96, 220, 80], [20, 20, 220, 70], [520, 20, 220, 70], [20, 196, 220, 70], [520, 196, 220, 70]];
      it.forEach(function (x, i) { s += box(i + 1, C[i][0], C[i][1], C[i][2], C[i][3], x[0], x[1]); });
      var L = ['', 'M240 60L282 96', 'M520 60L478 96', 'M240 226L282 176', 'M520 226L478 176'];
      for (var k = 1; k < n; k++) s += '<path class="ar a' + (k + 1) + '" d="' + L[k] + '"/>';
      H = 340;
    }
    if (spec.tag) s += '<text class="tag" x="380" y="' + (H - 18) + '" font-size="16" font-weight="700" text-anchor="middle">' + esc(spec.tag) + '</text>';
    return '<svg viewBox="0 0 760 ' + H + '" role="img" aria-label="' + esc(spec.aria || spec.tag || '') + '">' +
      '<defs><marker id="vam" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="var(--muted)"/></marker></defs>' +
      s + '</svg>';
  }
  var tcss = 'figure.va .it{opacity:.18;transition:opacity .5s}figure.va .ar{stroke:var(--muted);stroke-width:2;fill:none;opacity:.25;transition:opacity .5s,stroke .3s}' +
    'figure.va .tag{opacity:0;transition:opacity .6s;fill:var(--accent)!important}figure.va .fin .tag{opacity:1}';
  for (var k = 1; k <= 6; k++) {
    tcss += 'figure.va .r' + k + ' .i' + k + ',figure.va .r' + k + ' .a' + k + '{opacity:1}' +
      'figure.va .n' + k + ' .i' + k + ' .bx{stroke:var(--accent);stroke-width:3}' +
      'figure.va .n' + k + ' .a' + k + '{stroke:var(--accent)}' +
      '@media (prefers-reduced-motion:no-preference){figure.va .n' + k + ' .i' + k + '{animation:va-pop .5s both}' +
      'figure.va .n' + k + ' .a' + k + '{stroke-dasharray:6 5;animation:va-dash .8s linear infinite}}';
  }
  tcss += 'figure.va .fin .it .bx{stroke:var(--accent)}@keyframes va-pop{from{opacity:.18;transform:translateY(6px)}to{opacity:1;transform:none}}' +
    '@keyframes va-dash{to{stroke-dashoffset:-22}}';
  var st2 = document.createElement('style'); st2.textContent = tcss; document.head.appendChild(st2);

  var players = [];
  // Only one thing speaks at a time: read-aloud fires 'speech-takeover' too.
  document.addEventListener('speech-takeover', function (e) {
    players.forEach(function (p) { if (p !== e.detail) p.pause(); });
  });

  [].forEach.call(figs, function (fig) {
    var spec = fig.querySelector('.va-spec'), lines, data;
    if (spec) {
      try { spec = JSON.parse(spec.textContent); } catch (e) { return; }
      fig.insertAdjacentHTML('afterbegin', build(spec));
      lines = spec.lines; data = spec;
      data = fig.querySelector('.va-spec');
    } else {
      data = fig.querySelector('.va-lines');
      if (!data) return;
      try { lines = JSON.parse(data.textContent); } catch (e) { return; }
    }
    var svg = fig.querySelector('svg');
    if (!svg || !lines || !lines.length) return;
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
      if (n === lines.length - 1) c.push('fin');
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
        var u = new SpeechSynthesisUtterance((window.dgkSay ? window.dgkSay(lines[n]) : lines[n])), v = pickVoice();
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
