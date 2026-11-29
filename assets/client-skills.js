/* Speaking and Client Skills: two interactive tools.
   1) Role-play simulator: <div class="sim" data-sim="ID"></div> + <script type="application/json" id="sim-ID">…</script>
      JSON: { "who": "Client name, role", "start": "n1",
              "nodes": { "n1": { "say": "client line", "choices": [ { "t": "your reply", "s": 0|1|2, "fb": "why", "next": "n2" } ] },
                         "end1": { "say": "closing line", "end": true } } }
      s = 2 strong, 1 okay, 0 weak.
   2) Speech coach: <div class="speech" data-prompts='["…","…"]' data-seconds="60"></div>
      Records your voice in the browser (nothing is uploaded) and, where the browser can, shows live words per minute and filler words. */
(function () {
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const store = (k, v) => { try { if (v === undefined) return JSON.parse(localStorage.getItem(k)); localStorage.setItem(k, JSON.stringify(v)); } catch (e) { return null; } };

  /* ---------- Role-play simulator ---------- */
  document.querySelectorAll(".sim[data-sim]").forEach(box => {
    const src = document.getElementById("sim-" + box.dataset.sim);
    if (!src) return;
    let data; try { data = JSON.parse(src.textContent); } catch (e) { box.textContent = "Role-play could not load."; return; }
    const key = "tony-sim:" + location.pathname + ":" + box.dataset.sim;
    let score, max, path;

    function start() {
      score = 0; max = 0; path = [];
      box.innerHTML = "";
      const head = el("div", "sim-head", '<span class="sim-who">📞 ' + esc(data.who) + "</span>");
      const best = store(key);
      if (best) head.appendChild(el("span", "sim-best", "Best so far: " + best.best + "%"));
      box.appendChild(head);
      box.appendChild(el("div", "sim-log"));
      show(data.start);
    }

    function show(id) {
      const n = data.nodes[id]; if (!n) return;
      const log = box.querySelector(".sim-log");
      log.appendChild(el("div", "bub them", esc(n.say)));
      if (n.end) return finish();
      const opts = el("div", "sim-opts");
      opts.appendChild(el("div", "sim-ask", "What do you say?"));
      n.choices.forEach(c => {
        const b = el("button", null, esc(c.t)); b.type = "button";
        b.addEventListener("click", () => {
          opts.remove();
          max += 2; score += c.s;
          log.appendChild(el("div", "bub me", esc(c.t)));
          const tag = c.s === 2 ? ["good", "Strong"] : c.s === 1 ? ["ok", "Okay"] : ["weak", "Weak"];
          log.appendChild(el("div", "sim-fb " + tag[0], "<strong>" + tag[1] + ".</strong> " + esc(c.fb)));
          show(c.next);
        });
        opts.appendChild(b);
      });
      box.appendChild(opts);
      opts.querySelector("button").focus({ preventScroll: true });
    }

    function finish() {
      const pct = max ? Math.round(100 * score / max) : 0;
      const prev = store(key);
      if (!prev || pct > prev.best) store(key, { best: pct });
      const msg = pct >= 85 ? "Excellent. That's how a client call should go."
        : pct >= 60 ? "Good. Run it again and look for the stronger choice in the steps marked Okay or Weak."
        : "Worth another try. Read the feedback on each step, then run it again.";
      const end = el("div", "sim-end", "<strong>Call over · " + pct + "%</strong><br>" + msg);
      const again = el("button", "sim-again", "Run the call again"); again.type = "button";
      again.addEventListener("click", start);
      end.appendChild(again);
      box.appendChild(end);
    }
    start();
  });

  /* ---------- Speech coach ---------- */
  const FILLERS = ["um", "umm", "uh", "uhh", "er", "erm", "ah", "like", "you know", "i mean", "basically", "actually", "literally", "kind of", "sort of"];
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;

  document.querySelectorAll(".speech").forEach(box => {
    let prompts = []; try { prompts = JSON.parse(box.dataset.prompts || "[]"); } catch (e) {}
    const target = +box.dataset.seconds || 60;
    let pi = Math.floor(Math.random() * Math.max(prompts.length, 1));

    box.innerHTML =
      '<div class="sp-head"><span class="sp-title">🎙️ Speech coach</span><span class="sp-time">0:00 / ' + fmt(target) + "</span></div>" +
      (prompts.length ? '<div class="sp-prompt"><span class="sp-label">Talk about this:</span> <span class="sp-text"></span> <button type="button" class="sp-next linkish">another topic ↻</button></div>' : "") +
      '<div class="sp-bar"><div class="sp-fill"></div></div>' +
      '<div class="sp-btns"><button type="button" class="sp-rec">● Start</button></div>' +
      '<div class="sp-stats" hidden><div><b class="sp-wpm">–</b><span>words / min</span></div><div><b class="sp-words">0</b><span>words</span></div><div><b class="sp-fill-n">0</b><span>filler words</span></div></div>' +
      '<div class="sp-live" hidden></div>' +
      '<div class="sp-result" hidden></div>' +
      '<p class="quiet-note sp-note"></p>';

    const $ = s => box.querySelector(s);
    const setPrompt = () => { if (prompts.length) $(".sp-text").textContent = prompts[pi % prompts.length]; };
    setPrompt();
    if ($(".sp-next")) $(".sp-next").addEventListener("click", () => { pi++; setPrompt(); });

    const canRec = !!(navigator.mediaDevices && window.MediaRecorder);
    $(".sp-note").textContent = !canRec
      ? "This browser can't record. Use your phone's voice memo app instead and play it back."
      : SR ? "Your recording stays on this device. To count words, your browser's speech service (Google in Chrome, Apple in Safari) turns your voice into text; DiGiKits never receives it."
           : "Your recording stays on this device. Live word counts need Chrome, Edge or Safari; the recorder works here anyway.";
    if (!canRec) { $(".sp-rec").disabled = true; return; }

    let rec, chunks, stream, recog, timer, t0, finalText = "", running = false, audioUrl;

    $(".sp-rec").addEventListener("click", () => running ? stop() : go());

    async function go() {
      try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); }
      catch (e) { $(".sp-note").textContent = "No microphone access. Allow the microphone for this page and try again."; return; }
      running = true; finalText = ""; chunks = [];
      $(".sp-result").hidden = true;
      $(".sp-rec").textContent = "■ Stop"; $(".sp-rec").classList.add("on");
      rec = new MediaRecorder(stream);
      rec.ondataavailable = e => chunks.push(e.data);
      rec.onstop = showResult;
      rec.start();
      if (SR) {
        $(".sp-stats").hidden = false; $(".sp-live").hidden = false; $(".sp-live").textContent = "Listening…";
        recog = new SR(); recog.continuous = true; recog.interimResults = true; recog.lang = "en-US";
        recog.onresult = ev => {
          let interim = "";
          for (let i = ev.resultIndex; i < ev.results.length; i++) {
            if (ev.results[i].isFinal) finalText += ev.results[i][0].transcript + " ";
            else interim += ev.results[i][0].transcript;
          }
          $(".sp-live").textContent = (finalText + interim).trim().split(/\s+/).slice(-30).join(" ");
          stats(finalText + " " + interim);
        };
        recog.onend = () => { if (running) try { recog.start(); } catch (e) {} };
        try { recog.start(); } catch (e) {}
      }
      t0 = Date.now();
      timer = setInterval(tick, 250);
    }

    function tick() {
      const s = (Date.now() - t0) / 1000;
      $(".sp-time").textContent = fmt(s) + " / " + fmt(target);
      $(".sp-fill").style.width = Math.min(100, 100 * s / target) + "%";
      $(".sp-bar").classList.toggle("over", s > target);
    }

    function stats(text) {
      const s = Math.max((Date.now() - t0) / 1000, 1);
      const words = text.trim() ? text.trim().split(/\s+/).length : 0;
      $(".sp-words").textContent = words;
      $(".sp-wpm").textContent = s > 8 ? Math.round(words / (s / 60)) : "–";
      $(".sp-fill-n").textContent = countFillers(text).total;
      return { words, secs: s };
    }

    function stop() {
      running = false;
      clearInterval(timer);
      if (recog) try { recog.stop(); } catch (e) {}
      if (rec && rec.state !== "inactive") rec.stop();
      if (stream) stream.getTracks().forEach(t => t.stop());
      $(".sp-rec").textContent = "● Start again"; $(".sp-rec").classList.remove("on");
    }

    function showResult() {
      const secs = (Date.now() - t0) / 1000;
      if (audioUrl) URL.revokeObjectURL(audioUrl);
      audioUrl = URL.createObjectURL(new Blob(chunks, { type: rec.mimeType || "audio/webm" }));
      let html = '<audio controls src="' + audioUrl + '"></audio>';
      const tips = [];
      if (SR && finalText.trim()) {
        const words = finalText.trim().split(/\s+/).length, wpm = Math.round(words / (secs / 60)), f = countFillers(finalText);
        html += "<p><strong>" + fmt(secs) + "</strong> · " + words + " words · <strong>" + wpm + " words/min</strong> · " + f.total + " filler words" +
          (f.total ? " (" + Object.entries(f.by).map(([k, v]) => esc(k) + " ×" + v).join(", ") + ")" : "") + "</p>";
        if (wpm > 170) tips.push("Fast. Slow down and add a pause after each idea. Aim for about 130–160 words a minute; slower on the phone.");
        else if (wpm < 110) tips.push("Slow, or with long gaps. That's fine while you think; try saying your first sentence before you start.");
        else tips.push("Good pace for talking with a client.");
        const perMin = f.total / (secs / 60);
        if (perMin > 6) tips.push("Lots of filler words. Replace each “um” with a short silent pause. Silence sounds confident.");
        else if (f.total) tips.push("A few filler words: normal. Notice which one you use most.");
        else tips.push("No filler words picked up. Nice.");
      } else if (SR) {
        tips.push("No words were picked up. Check the microphone, or just play your recording back.");
      }
      if (secs > target * 1.25) tips.push("You went over time. Practise saying the same thing in fewer sentences.");
      tips.push("Play it back once. Would you understand it if you knew nothing about the topic?");
      html += "<ul>" + tips.map(t => "<li>" + t + "</li>").join("") + "</ul>";
      $(".sp-result").innerHTML = html; $(".sp-result").hidden = false;
    }
  });

  function countFillers(text) {
    const t = " " + text.toLowerCase().replace(/[^a-z' ]/g, " ").replace(/\s+/g, " ") + " ";
    const by = {}; let total = 0;
    FILLERS.forEach(f => {
      const n = (t.match(new RegExp("(?<= )" + f + "(?= )", "g")) || []).length;
      if (n) { by[f] = n; total += n; }
    });
    return { total, by };
  }
  function fmt(s) { s = Math.floor(s); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); }
})();
