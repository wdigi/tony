/* Small Business Owner series: interactive tools.
   <div class="bcanvas"></div>                       one-page business canvas (saved in this browser only)
   <div class="calc" data-calc="price"></div>        quote a job: parts + hours + overhead + margin, HST shown separately
   <div class="calc" data-calc="breakeven"></div>    break-even point with a chart
   <div class="calc" data-calc="cashflow"></div>     12-month cash simulator: profitable on paper, broke in the bank?
   <div class="calc" data-calc="ltv"></div>          what a customer is worth vs what it costs to win one */
(function () {
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const store = (k, v) => { try { if (v === undefined) return JSON.parse(localStorage.getItem(k)); localStorage.setItem(k, JSON.stringify(v)); } catch (e) { return null; } };
  const money = n => (n < 0 ? "−$" : "$") + Math.abs(Math.round(n)).toLocaleString("en-CA");
  const MONTHS = "January February March April May June July August September October November December".split(" ");
  const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim() || "#888";

  /* ---------- Business canvas ---------- */
  const BLOCKS = [
    ["customers", "Customers", "Who exactly? One niche, described like a person."],
    ["problem", "Problem", "What hurts them today? In their words."],
    ["offer", "Offer", "What you sell that fixes it."],
    ["why", "Why you", "Why buy from you and not the others?"],
    ["channels", "How they find you", "Word of mouth, partners, content, visits…"],
    ["revenue", "How you get paid", "Price, one-off or monthly, who pays."],
    ["costs", "Main costs", "The big ones, monthly."],
    ["proof", "First proof", "How you'll know it works: a test, a first sale."],
    ["numbers", "Numbers to watch", "2–3 numbers you check every week."]
  ];
  const EXAMPLE = {
    customers: "Independent restaurants in Toronto with 1–3 locations, owner runs the place.",
    problem: "Printed menus go out of date; specials change daily; reprinting costs time and money.",
    offer: "Menu screens installed and managed for them; they change prices from a phone.",
    why: "Local, set up in one evening, fixed monthly price, real person answers the phone.",
    channels: "Restaurant supply stores, POS installers, owner word of mouth, walking in at 3 p.m.",
    revenue: "$900 install + $79/month per screen. Paid by the owner.",
    costs: "Screens and Pis, two founders' pay, van, phone, software hosting, insurance.",
    proof: "3 restaurants paying by March; at least 2 say they'd recommend us.",
    numbers: "Screens live, monthly recurring revenue, support calls per screen."
  };
  const COMBAT = [
    ["target", "Target", "One specific customer: a business, not a market."],
    ["deciders", "Decision makers", "Who says yes, who signs, who can block it."],
    ["pain", "Their pain", "In their words. What it costs them."],
    ["wedge", "Our wedge", "The one small thing we do first that they can't easily get elsewhere."],
    ["objections", "Objections", "What they'll say, and our honest answer."],
    ["moves", "Moves with dates", "3–5 steps, each with a date."],
    ["win", "Win signal", "What tells us it's working: a meeting, a trial, a deposit."],
    ["walkaway", "Walk-away point", "When we say: “It's good, but it's not for you.”"],
    ["notes", "Notes", "Anything else to remember."]
  ];
  const COMBAT_EX = {
    target: "A family-run bakery café in the west end, one location, owner works the counter.",
    deciders: "Owner decides and signs. Her daughter runs the café's social media and will use the screen most.",
    pain: "Specials written on a chalkboard every morning (20 min); customers can't read it; wrong all afternoon after a sell-out.",
    wedge: "One screen, specials changed by text message, set up in one evening, in her own colours and fonts.",
    objections: "“$79 a month adds up” → compare with two hours a week. “I'm not good with tech” → show the text-message change live.",
    moves: "Dec 3: drop off a printed sample of her menu on a screen. Dec 10: 15-min demo at closing time. Dec 17: 30-day trial installed.",
    win: "She books the demo herself, and the daughter asks a question about it.",
    walkaway: "If she wants us to also run her social media or website, we say: “It's good, but it's not for you. We only do the screens.”",
    notes: "Referred by the pasta restaurant owner. Thank him either way."
  };
  document.querySelectorAll(".bcanvas").forEach(box => {
    const combat = box.dataset.kind === "combat";
    const SET = combat ? COMBAT : BLOCKS, EX = combat ? COMBAT_EX : EXAMPLE;
    const key = (combat ? "tony-combat:" : "tony-canvas:") + (box.dataset.key || "main");
    let data = store(key) || {};
    box.innerHTML = '<div class="bc-bar"><button type="button" class="bc-ex">Show Lumo Works example</button> <button type="button" class="bc-copy">Copy as text</button> <span class="bc-saved quiet-note"></span></div><div class="bc-grid"></div><p class="quiet-note">Saved in this browser only. Nobody else sees it unless you copy it out.</p>';
    const grid = box.querySelector(".bc-grid");
    let showingEx = false;
    function draw() {
      grid.innerHTML = "";
      SET.forEach(([k, title, hint]) => {
        const c = document.createElement("label"); c.className = "bc-cell bc-" + k;
        c.innerHTML = "<b>" + title + "</b><span>" + hint + "</span>";
        const ta = document.createElement("textarea"); ta.rows = 3;
        ta.value = showingEx ? EX[k] : (data[k] || "");
        ta.readOnly = showingEx;
        ta.addEventListener("input", () => { data[k] = ta.value; store(key, data); box.querySelector(".bc-saved").textContent = "Saved"; });
        c.appendChild(ta); grid.appendChild(c);
      });
    }
    box.querySelector(".bc-ex").addEventListener("click", e => {
      showingEx = !showingEx; e.target.textContent = showingEx ? "Back to my canvas" : "Show Lumo Works example"; draw();
    });
    box.querySelector(".bc-copy").addEventListener("click", () => {
      const src = showingEx ? EX : data;
      const txt = SET.map(([k, t]) => t + ": " + (src[k] || "")).join("\n");
      (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(
        () => box.querySelector(".bc-saved").textContent = "Copied",
        () => { box.querySelector(".bc-saved").textContent = "Copy failed; select the text by hand"; });
    });
    draw();
  });

  /* ---------- Calculators ---------- */
  function field(id, label, val, step, unit) {
    return '<label class="cf"><span>' + label + '</span><span class="cf-in">' + (unit === "$" ? "$" : "") +
      '<input type="number" inputmode="decimal" data-f="' + id + '" value="' + val + '" step="' + (step || 1) + '" min="0">' +
      (unit && unit !== "$" ? unit : "") + "</span></label>";
  }
  const CALCS = {
    price: {
      title: "🧾 Quote a job",
      fields: [["parts", "Parts and materials", 450, 10, "$"], ["hours", "Hours of work (all of it: travel, setup, support)", 6, 0.5, " h"], ["rate", "Your hourly cost (pay + benefits)", 45, 1, "$"], ["overhead", "Overhead added (rent, tools, insurance…)", 25, 1, " %"], ["margin", "Profit margin you want", 20, 1, " %"], ["hst", "HST", 13, 0.5, " %"]],
      run(v) {
        const labour = v.hours * v.rate, base = v.parts + labour, over = base * v.overhead / 100;
        const cost = base + over, price = v.margin >= 100 ? NaN : cost / (1 - v.margin / 100), profit = price - cost, tax = price * v.hst / 100;
        const parts = [["Parts", v.parts, "--accent"], ["Labour", labour, "--good"], ["Overhead", over, "--warn"], ["Profit", profit, "--bad"]];
        const tot = parts.reduce((s, p) => s + Math.max(p[1], 0), 0) || 1;
        return '<div class="cbar">' + parts.map(p => '<span style="width:' + (100 * Math.max(p[1], 0) / tot) + '%;background:' + css(p[2]) + '" title="' + p[0] + '"></span>').join("") + "</div>" +
          '<div class="clegend">' + parts.map(p => '<span><i style="background:' + css(p[2]) + '"></i>' + p[0] + " " + money(p[1]) + "</span>").join("") + "</div>" +
          '<div class="cbig">Quote <b>' + money(price) + '</b> + HST ' + money(tax) + ' = <b>' + money(price + tax) + "</b></div>" +
          '<p class="quiet-note">Price = cost ÷ (1 − margin). A 20% margin is not cost + 20%: on cost + 20% you keep only 16.7%. The HST isn\'t yours: it goes to the CRA.</p>';
      }
    },
    breakeven: {
      title: "⚖️ Break-even",
      fields: [["fixed", "Fixed costs per month (pay, rent, phone, software)", 9000, 100, "$"], ["price", "Price per sale", 900, 10, "$"], ["var", "Variable cost per sale (parts, shipping, card fees)", 420, 10, "$"]],
      run(v) {
        const contrib = v.price - v.var;
        if (contrib <= 0) return '<div class="cbig bad">Each sale loses money. No number of sales breaks even. Raise the price or cut the cost per sale.</div>';
        const be = v.fixed / contrib, maxU = Math.max(Math.ceil(be * 2), 4);
        const W = 600, H = 220, px = u => 62 + (W - 82) * u / maxU, maxY = v.price * maxU, py = y => H - 30 - (H - 50) * y / maxY;
        const grid = [0, .5, 1].map(f => '<path d="M62 ' + py(maxY * f) + "H" + (W - 20) + '" stroke="' + css("--line") + '"/><text x="58" y="' + (py(maxY * f) + 4) + '" font-size="11" text-anchor="end" fill="' + css("--muted") + '">' + money(maxY * f) + "</text>").join("");
        const svg = '<svg viewBox="0 0 ' + W + " " + H + '" class="cchart" role="img" aria-label="Break-even chart">' + grid +
          '<path d="M' + px(0) + " " + py(v.fixed) + "L" + px(maxU) + " " + py(v.fixed + v.var * maxU) + '" stroke="' + css("--bad") + '" stroke-width="2.5" fill="none"/>' +
          '<path d="M' + px(0) + " " + py(0) + "L" + px(maxU) + " " + py(v.price * maxU) + '" stroke="' + css("--good") + '" stroke-width="2.5" fill="none"/>' +
          '<circle cx="' + px(be) + '" cy="' + py(v.price * be) + '" r="6" fill="' + css("--accent") + '"/>' +
          '<path d="M' + px(be) + " " + py(v.price * be) + "V" + (H - 30) + '" stroke="' + css("--accent") + '" stroke-dasharray="4 4"/>' +
          '<text x="' + px(be) + '" y="' + (H - 12) + '" font-size="12" text-anchor="middle" fill="' + css("--accent") + '" font-weight="700">' + be.toFixed(1) + ' sales</text>' +
          '<text x="' + (W - 22) + '" y="' + (py(v.price * maxU) + 14) + '" font-size="12" text-anchor="end" fill="' + css("--good") + '" font-weight="700">money in</text>' +
          '<text x="' + (W - 22) + '" y="' + (py(v.fixed + v.var * maxU) + 16) + '" font-size="12" text-anchor="end" fill="' + css("--bad") + '" font-weight="700">money out</text>' +
          '<text x="' + (W - 20) + '" y="' + (H - 12) + '" font-size="11" text-anchor="end" fill="' + css("--muted") + '">sales per month →</text></svg>';
        return svg + '<div class="cbig">Break even at <b>' + Math.ceil(be) + " sales a month</b> (" + money(Math.ceil(be) * v.price) + " revenue). Each sale adds " + money(contrib) + " toward fixed costs.</div>" +
          '<p class="quiet-note">Left of the dot you lose money every month; right of it, every sale is profit. Is ' + Math.ceil(be) + " a month realistic for your first year?</p>";
      }
    },
    cashflow: {
      title: "💵 Cash over 12 months",
      fields: [["start", "Cash in the bank at the start", 15000, 500, "$"], ["fixed", "Fixed costs per month", 6000, 100, "$"], ["sale", "Size of one job", 4000, 100, "$"], ["jobs", "Jobs per month", 2, 1, ""], ["parts", "Parts per job, paid up front", 1500, 100, "$"], ["delay", "Days the client takes to pay", 60, 30, " days"], ["grow", "Extra jobs added each quarter", 1, 1, ""]],
      run(v) {
        const lag = Math.round(v.delay / 30), cash = [], profit = []; let c = v.start, low = c, lowM = 0, firstNeg = -1, p = 0;
        const jobsIn = m => v.jobs + v.grow * Math.floor(m / 3);
        for (let m = 0; m < 12; m++) {
          const j = jobsIn(m), paid = m - lag >= 0 ? jobsIn(m - lag) * v.sale : 0;
          c += paid - v.fixed - j * v.parts; p += j * (v.sale - v.parts) - v.fixed;
          cash.push(c); profit.push(p); if (c < low) { low = c; lowM = m; } if (c < 0 && firstNeg < 0) firstNeg = m;
        }
        const W = 600, H = 220, all = cash.concat(profit, [0]), mx = Math.max(...all), mn = Math.min(...all), py = y => 20 + (H - 50) * (mx - y) / ((mx - mn) || 1), bw = (W - 60) / 12;
        let svg = '<svg viewBox="0 0 ' + W + " " + H + '" class="cchart" role="img" aria-label="Cash in the bank each month"><path d="M40 ' + py(0) + "H" + (W - 20) + '" stroke="' + css("--muted") + '"/>';
        cash.forEach((y, i) => {
          const x = 40 + i * bw + 4, top = Math.min(py(y), py(0)), h = Math.abs(py(y) - py(0));
          svg += '<rect x="' + x + '" y="' + top + '" width="' + (bw - 8) + '" height="' + Math.max(h, 1) + '" rx="3" fill="' + css(y < 0 ? "--bad" : "--accent") + '"/>' +
            '<text x="' + (x + (bw - 8) / 2) + '" y="' + (H - 8) + '" font-size="11" text-anchor="middle" fill="' + css("--muted") + '">' + "JFMAMJJASOND"[i] + "</text>";
        });
        svg += '<path d="' + profit.map((y, i) => (i ? "L" : "M") + (40 + i * bw + bw / 2) + " " + py(y)).join("") + '" stroke="' + css("--good") + '" stroke-width="2.5" fill="none" stroke-dasharray="6 4"/>';
        svg += '<text x="44" y="14" font-size="11" fill="' + css("--accent") + '" font-weight="700">■ cash in the bank</text><text x="190" y="14" font-size="11" fill="' + css("--good") + '" font-weight="700">- - profit on paper (running total)</text></svg>';
        const verdict = low < 0
          ? '<div class="cbig bad">You run out of cash in <b>' + MONTHS[firstNeg] + "</b> and hit the lowest point, " + money(low) + ", in " + MONTHS[lowM] + ", even though the business is " + (p > 0 ? "<b>profitable on paper</b> (" + money(p) + " for the year)" : "not profitable yet") + ".</div>"
          : '<div class="cbig">Lowest cash: <b>' + money(low) + "</b>. You never run out. Year-end cash " + money(cash[11]) + ", paper profit " + money(p) + ".</div>";
        return svg + verdict + '<p class="quiet-note">Try: change “days to pay” from 60 to 0 (ask for a deposit), or add more jobs per quarter. Growth uses cash before it makes cash.</p>';
      }
    },
    ltv: {
      title: "🎯 What is a customer worth?",
      fields: [["monthly", "What they pay you per month", 79, 1, "$"], ["setup", "One-time setup fee", 900, 10, "$"], ["margin", "Gross margin on that money", 60, 1, " %"], ["months", "How many months they stay", 36, 1, " months"], ["cac", "What it costs to win one (ads, visits, demos, your time)", 600, 10, "$"]],
      run(v) {
        const ltv = (v.setup + v.monthly * v.months) * v.margin / 100, ratio = v.cac ? ltv / v.cac : Infinity, payback = v.monthly * v.margin / 100 ? v.cac / (v.monthly * v.margin / 100) : Infinity;
        const cls = ratio >= 3 ? "" : " bad";
        return '<div class="cbig' + cls + '">Each customer is worth <b>' + money(ltv) + "</b> in gross profit. That's <b>" + (isFinite(ratio) ? ratio.toFixed(1) : "∞") + "×</b> what it costs to win one.</div>" +
          '<p>Without the setup fee, the monthly fee pays back the cost of winning them in about <b>' + (isFinite(payback) ? Math.ceil(payback) + " months" : "never") + "</b>.</p>" +
          '<p class="quiet-note">A common rule of thumb: worth at least 3× what it costs to win. Under 1× means every new customer makes you poorer. Keeping customers longer is usually cheaper than finding new ones.</p>';
      }
    }
  };
  document.querySelectorAll(".calc[data-calc]").forEach(box => {
    const c = CALCS[box.dataset.calc]; if (!c) return;
    box.innerHTML = '<div class="calc-title">' + c.title + '</div><div class="calc-fields">' + c.fields.map(f => field(...f)).join("") + '</div><div class="calc-out"></div>';
    const out = box.querySelector(".calc-out");
    const go = () => { const v = {}; box.querySelectorAll("[data-f]").forEach(i => v[i.dataset.f] = Math.max(0, parseFloat(i.value) || 0)); out.innerHTML = c.run(v); };
    box.addEventListener("input", go); go();
  });
})();
