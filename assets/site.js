(function () {
  "use strict";
  var N = window.NORIA || { rates: {}, plans: {}, bank: {} };
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (/[?&]static\b/.test(location.search)) document.documentElement.classList.add("is-static");

  function money(n, c) {
    try { return new Intl.NumberFormat("en-US", { style: "currency", currency: c, maximumFractionDigits: 2 }).format(n); }
    catch (e) { return n.toFixed(2) + " " + c; }
  }
  function parseAmt(s) {
    var t = String(s || "").replace(/[\s\u00a0]/g, "");
    if (!/^(\d{1,3}(,\d{3})+|\d+)(\.\d{1,2})?$/.test(t)) return NaN;
    return parseFloat(t.replace(/,/g, ""));
  }

  /* ---------- mobile sheet ---------- */
  var sheet = $("#sheet"), burger = $(".hdr .burger");
  function setSheet(open) {
    if (!sheet) return;
    sheet.classList.toggle("is-open", open);
    burger.setAttribute("aria-expanded", open ? "true" : "false");
    document.body.style.overflow = open ? "hidden" : "";
    $$("main,.hdr,.ftr,.skip").forEach(function (el) { if (open) el.setAttribute("inert", ""); else el.removeAttribute("inert"); });
    if (open) { var c = $("[data-close].burger", sheet); c && c.focus(); } else { burger.focus(); }
  }
  if (sheet && burger) {
    burger.addEventListener("click", function () { setSheet(true); });
    $$("[data-close]", sheet).forEach(function (b) { b.addEventListener("click", function () { setSheet(false); }); });
    $$("a", sheet).forEach(function (a) { a.addEventListener("click", function () { document.body.style.overflow = ""; }); });
    document.addEventListener("keydown", function (e) {
      if (!sheet.classList.contains("is-open")) return;
      if (e.key === "Escape") setSheet(false);
      if (e.key === "Tab") {
        var f = $$("a,button", sheet.querySelector(".sheet__panel"));
        var first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });
    window.addEventListener("resize", function () { if (innerWidth >= 900 && sheet.classList.contains("is-open")) setSheet(false); });
  }

  /* ---------- hero entrance ---------- */
  var hs = $$("[data-h]");
  if (hs.length && window.gsap && !reduce && !document.documentElement.classList.contains("is-static")) {
    gsap.set(hs, { opacity: 0 });
    gsap.to(hs, { opacity: 1, duration: .8, ease: "power2.out", stagger: .1, delay: .05, clearProps: "opacity" });
  }

  /* ---------- modes tabs ---------- */
  var tabs = $$(".tab");
  if (tabs.length) {
    var imgs = $$(".modecard__img");
    var pick = function (t, focus) {
      tabs.forEach(function (x) {
        var on = x === t;
        x.setAttribute("aria-selected", on ? "true" : "false");
        x.tabIndex = on ? 0 : -1;
        var p = document.getElementById(x.getAttribute("aria-controls"));
        if (p) p.hidden = !on;
        var fc = document.querySelector("[data-facts=" + x.getAttribute("aria-controls") + "]"); if (fc) fc.hidden = !on;
        imgs.forEach(function (i) { if (i.dataset.for === x.getAttribute("aria-controls")) i.classList.toggle("is-on", on); });
      });
      if (focus) t.focus();
    };
    tabs.forEach(function (t, i) {
      t.addEventListener("click", function () { pick(t); });
      t.addEventListener("keydown", function (e) {
        var k = e.key, n = null;
        if (k === "ArrowRight") n = tabs[(i + 1) % tabs.length];
        if (k === "ArrowLeft") n = tabs[(i + tabs.length - 1) % tabs.length];
        if (k === "Home") n = tabs[0];
        if (k === "End") n = tabs[tabs.length - 1];
        if (n) { e.preventDefault(); pick(n, true); }
      });
    });
  }

  /* ---------- fee calculator ---------- */
  function calc(root) {
    var form = $("form", root);
    var amt = $("[name=amt]", root), from = $("[name=from]", root), to = $("[name=to]", root), planSel = $("[name=plan]", root);
    var err = $(".err", root);
    var out = {};
    $$("[data-o]", root).forEach(function (e) { out[e.dataset.o] = e; });
    function plan() { return N.plans[planSel ? planSel.value : root.dataset.plan]; }
    function run() {
      var v = parseAmt(amt.value);
      var blank = function () { ["noria", "mid", "nfee", "bank", "save"].forEach(function (k) { out[k].textContent = "–"; }); };
      if (isNaN(v) || v <= 0) {
        amt.setAttribute("aria-invalid", "true");
        err.textContent = amt.value.trim() ? "Enter a number like 4,800 or 1250.50." : "Enter the amount your client sends.";
        blank(); return;
      }
      if (v > 1000000) { amt.setAttribute("aria-invalid", "true"); err.textContent = "The demo calculator accepts up to 1,000,000."; blank(); return; }
      amt.removeAttribute("aria-invalid"); err.textContent = "";
      var f = from.value, t = to.value, r = N.rates;
      var p = plan();
      var mid = v * r[t] / r[f];
      var conv = f !== t;
      var nfee = conv ? mid * p.fx : 0;
      var noria = mid - nfee;
      var bankFeeFlat = N.bank.incomingFeeUsd * r[t];
      var bank = mid * (conv ? 1 - N.bank.fx : 1) - bankFeeFlat;
      var bankOut = Math.max(bank, 0);
      var diff = noria - bankOut;
      out.mid.textContent = money(mid, t);
      out.nfee.textContent = conv ? "– " + money(nfee, t) : money(0, t) + " (no conversion)";
      if (out.nlabel) out.nlabel.textContent = "Noria fee (" + (p.fx * 100).toFixed(2) + "%)";
      out.noria.textContent = money(noria, t);
      out.bank.textContent = money(bankOut, t);
      out.save.textContent = bank <= 0 ? "At this amount a typical bank's wire fee is higher than the payment." : "You keep " + money(diff, t) + " more with Noria (" + (mid ? (diff / mid * 100).toFixed(1) : "0.0") + "% of the amount).";
    }
    form.addEventListener("submit", function (e) { e.preventDefault(); run(); });
    amt.addEventListener("input", run);
    amt.addEventListener("blur", function () { var v = parseAmt(amt.value); if (!isNaN(v) && v > 0) amt.value = v.toLocaleString("en-US", { maximumFractionDigits: 2 }); });
    [from, to, planSel].forEach(function (s) { s && s.addEventListener("change", run); });
    run();
  }
  $$("[data-calc]").forEach(calc);

  /* ---------- plans: billing toggle ---------- */
  var plansEl = $("[data-plans]");
  if (plansEl) {
    var bill = $$("[data-bill]");
    var setBill = function (mode) {
      bill.forEach(function (b) { b.setAttribute("aria-pressed", b.dataset.bill === mode ? "true" : "false"); });
      window.NORIA_BILL = mode; document.dispatchEvent(new Event("noria-bill"));
      Object.keys(N.plans).forEach(function (k) {
        var el = $("[data-price=" + k + "]");
        var v = mode === "annual" ? N.plans[k].annual : N.plans[k].monthly;
        if (el) el.textContent = "$" + (v % 1 ? v.toFixed(2) : v);
      });
      var note = $("[data-billnote]");
      if (note) note.textContent = mode === "annual" ? "Billed once a year, two months free. Shown per month. Example prices in US dollars." : "Billed monthly. Example prices in US dollars.";
    };
    bill.forEach(function (b) { b.addEventListener("click", function () { setBill(b.dataset.bill); }); });
  }

  /* ---------- plans: monthly cost estimator ---------- */
  var est = $("[data-est]");
  if (est) {
    var rng = $("#vol"), vl = $("[data-vol]", est), list = $("[data-estlist]", est);
    var draw = function () {
      var v = +rng.value;
      vl.textContent = "$" + v.toLocaleString("en-US");
      var ann = window.NORIA_BILL === "annual";
      var rows = Object.keys(N.plans).map(function (k) { var p = N.plans[k], m = ann ? p.annual : p.monthly; return { n: p.name, c: m + v * p.fx, m: m, f: p.fx }; });
      var min = Math.min.apply(null, rows.map(function (r) { return r.c; }));
      list.innerHTML = rows.map(function (r) {
        return '<div class="est__row' + (r.c === min ? " is-best" : "") + '"><span>' + r.n + (r.c === min ? " · lowest for this volume" : "") + '<br><small style="font-weight:400">$' + (r.m % 1 ? r.m.toFixed(2) : r.m) + " plan + " + (r.f * 100).toFixed(2) + '% conversion</small></span><strong>' + money(r.c, "USD") + "</strong></div>";
      }).join("");
    };
    rng.addEventListener("input", draw); document.addEventListener("noria-bill", draw); draw();
  }

  /* ---------- FAQ ---------- */
  var faq = $("[data-faq]");
  if (faq) {
    var items = $$("details", faq), chips = $$(".chip", faq), q = $("#faq-q"), empty = $("[data-empty]", faq);
    var grp = "all";
    var filter = function () {
      var s = q.value.trim().toLowerCase().replace(/(\w{3,})s$/, "$1"), shown = 0;
      items.forEach(function (d) {
        var ok = (grp === "all" || d.dataset.g === grp) && (!s || d.textContent.toLowerCase().indexOf(s) > -1);
        d.hidden = !ok; if (ok) shown++;
      });
      empty.hidden = shown > 0;
    };
    chips.forEach(function (c) { c.addEventListener("click", function () { grp = c.dataset.g; chips.forEach(function (x) { x.setAttribute("aria-pressed", x === c ? "true" : "false"); }); filter(); }); });
    q.addEventListener("input", filter);
  }

  /* ---------- accounts mock ---------- */
  var ac = $("[data-accounts]");
  if (ac) {
    var det = {
      USD: [["Account holder", "Your name (example)"], ["Routing number", "000 000 000"], ["Account number", "•••• 4821"], ["Rails", "ACH, domestic wire"], ["Receiving fee", "$0 on ACH"]],
      EUR: [["Account holder", "Your name (example)"], ["IBAN", "XX00 0000 0000 0000 7712"], ["BIC", "NORIXXXX"], ["Rails", "SEPA, SEPA Instant"], ["Receiving fee", "€0 on SEPA"]],
      GBP: [["Account holder", "Your name (example)"], ["Sort code", "00-00-00"], ["Account number", "•••• 3907"], ["Rails", "Faster Payments, BACS"], ["Receiving fee", "£0 on Faster Payments"]]
    };
    var dl = $("[data-det]", ac), rows = $$(".bal__row", ac);
    var show = function (c) {
      rows.forEach(function (r) { r.setAttribute("aria-selected", r.dataset.c === c ? "true" : "false"); });
      dl.innerHTML = det[c].map(function (x) { return "<div><dt>" + x[0] + "</dt><dd>" + x[1] + "</dd></div>"; }).join("");
    };
    rows.forEach(function (r) { r.addEventListener("click", function () { show(r.dataset.c); }); });
    show("USD");
  }

  /* ---------- invoice mock ---------- */
  var inv = $("[data-invoice]");
  if (inv) {
    var cc = "USD", cells = $$("[data-v]", inv), tot = $("[data-total]", inv), live = $("[data-live]", inv);
    var base = 6000;
    var draw2 = function () {
      var r = N.rates[cc], sum = 0;
      cells.forEach(function (c) { var v = Math.round(+c.dataset.v * r); sum += v; c.textContent = money(v, cc); });
      tot.textContent = money(sum, cc);
      live.textContent = cc === "USD" ? "Client pays in dollars. The money lands in your USD balance." : "Client pays in " + cc + ". It lands in your " + cc + " balance, with no conversion unless you choose one.";
    };
    $$(".seg button", inv).forEach(function (b) { b.addEventListener("click", function () { cc = b.dataset.c; cd.textContent = ""; $$(".seg button", inv).forEach(function (x) { x.setAttribute("aria-pressed", x === b ? "true" : "false"); }); draw2(); }); });
    var cp = $("[data-copy]", inv), cd = $("[data-copied]", inv);
    cp.addEventListener("click", function () {
      var link = "https://noria.example/pay/0042-" + cc.toLowerCase();
      var done = function () { cd.textContent = "Copied: " + link; };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(link).then(done, done); else done();
    });
    draw2();
  }

  /* ---------- payout mock ---------- */
  var po = $("[data-payout]");
  if (po) {
    var sup = [
      { c: "EUR", rail: "SEPA", fee: 0.5, eta: "Same day", bal: "EUR balance" },
      { c: "GBP", rail: "Faster Payments", fee: 0.5, eta: "Within 2 hours", bal: "GBP balance" },
      { c: "USD", rail: "SWIFT", fee: 5, eta: "1 to 3 business days", bal: "USD balance" }
    ];
    var cur = 0, pa = $("#po-amt"), perr = $("#po-err"), pd = $("[data-podet]", po), msg = $("[data-pomsg]", po);
    var drawP = function () {
      var s = sup[cur], v = parseAmt(pa.value);
      if (isNaN(v) || v <= 0) { pa.setAttribute("aria-invalid", "true"); perr.textContent = "Enter an amount like 1,200."; pd.innerHTML = ""; return false; }
      if (v > 1000000) { pa.setAttribute("aria-invalid", "true"); perr.textContent = "The demo accepts payouts up to 1,000,000."; pd.innerHTML = ""; return false; }
      pa.removeAttribute("aria-invalid"); perr.textContent = "";
      pd.innerHTML = "<div><dt>Rail</dt><dd>" + s.rail + "</dd></div><div><dt>Fee (Studio)</dt><dd>" + money(s.fee, "USD") + "</dd></div><div><dt>Arrives</dt><dd>" + s.eta + "</dd></div><div><dt>Paid from</dt><dd>" + s.bal + "</dd></div><div><dt>Supplier receives</dt><dd>" + money(v, s.c) + "</dd></div>";
      return true;
    };
    $$(".lr", po).forEach(function (b) { b.addEventListener("click", function () { cur = +b.dataset.s; $$(".lr", po).forEach(function (x) { x.setAttribute("aria-selected", x === b ? "true" : "false"); }); msg.textContent = ""; drawP(); }); });
    pa.addEventListener("input", function () { msg.textContent = ""; drawP(); });
    $("[data-confirm]", po).addEventListener("click", function () {
      if (drawP()) msg.textContent = "Payout scheduled (demo). Nothing was sent.";
    });
    drawP();
  }

  /* ---------- approval queue mock ---------- */
  var qq = $("[data-queue]");
  if (qq) {
    var qm = $("[data-qmsg]", qq);
    var left = function () { var n = $$(".mini-btns", qq).length; qm.textContent = n ? n + (n === 1 ? " request needs" : " requests need") + " a decision." : "Queue is empty. Everything is decided."; };
    $$(".lr", qq).forEach(function (row) {
      $$("button", row).forEach(function (b) {
        b.addEventListener("click", function () {
          var ok = b.dataset.a === "ok";
          var holder = $(".mini-btns", row);
          holder.outerHTML = '<span class="pill ' + (ok ? "pill--ok" : "pill--no") + '">' + (ok ? "Approved" : "Declined") + "</span>";
          left();
        });
      });
    });
  }

  /* ---------- forms ---------- */
  function setErr(input, text) {
    var e = document.getElementById(input.getAttribute("aria-describedby") || "");
    if (text) { input.setAttribute("aria-invalid", "true"); e && (e.textContent = text); }
    else { input.removeAttribute("aria-invalid"); e && (e.textContent = ""); }
  }
  var EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  var ct = $("[data-contact]");
  if (ct) {
    var cf = $("[data-fields]", ct), cdn = $("[data-done]", ct);
    ct.addEventListener("submit", function (e) {
      e.preventDefault();
      var n = ct.elements.name, m = ct.elements.email, g = ct.elements.msg, bad = null;
      var chk = function (inp, ok, t) { setErr(inp, ok ? "" : t); if (!ok && !bad) bad = inp; };
      chk(n, n.value.trim().length >= 2, "Enter your name.");
      chk(m, EMAIL.test(m.value.trim()), m.value.trim() ? "That email looks incomplete. Use a format like name@company.com." : "Enter your email.");
      chk(g, g.value.trim().length >= 10, "Write at least a sentence (10 characters).");
      if (bad) { bad.focus(); return; }
      cf.hidden = true; cdn.hidden = false; cdn.focus();
    });
    ["name", "email", "msg"].forEach(function (k) { ct.elements[k].addEventListener("input", function () { if (this.getAttribute("aria-invalid")) setErr(this, ""); }); });
    $("[data-again]", ct).addEventListener("click", function () { ct.reset(); cdn.hidden = true; cf.hidden = false; ct.elements.name.focus(); });
  }

  var wf = $("[data-wait]");
  if (wf) {
    var step = 1, steps = $$(".fstep", wf), pager = $$(".pager li", wf), lbl = $("[data-stepl]", wf);
    var back = $("[data-back]", wf), next = $("[data-next]", wf), acts = $("[data-actions]", wf), done = $("[data-done]", wf), rev = $("[data-review]", wf);
    var pm = /[?&]plan=(\w+)/.exec(location.search);
    var show2 = function (s) {
      step = s;
      steps.forEach(function (x) { x.hidden = +x.dataset.s !== s; });
      pager.forEach(function (p, i) { p.classList.toggle("on", i < s); });
      lbl.textContent = "Step " + s + " of 3";
      back.hidden = s === 1;
      next.textContent = s === 3 ? "Join the waitlist" : "Continue";
      if (s === 3) {
        var cur2 = $$("[name=cur]:checked", wf).map(function (x) { return x.value; }).join(", ");
        var t = ((wf.querySelector("[name=type]:checked") || {}).value) || "";
        rev.innerHTML = "<div><dt>I am a</dt><dd>" + t + "</dd></div><div><dt>Email</dt><dd></dd></div><div><dt>Currencies</dt><dd>" + cur2 + "</dd></div><div><dt>Monthly volume</dt><dd></dd></div>" + (pm && N.plans[pm[1]] ? "<div><dt>Plan of interest</dt><dd>" + (N.plans[pm[1]] ? N.plans[pm[1]].name : "") + "</dd></div>" : "");
        var dds = $$("dd", rev); dds[1].textContent = wf.elements.email.value.trim(); dds[3].textContent = wf.elements.vol.value;
      }
      var f = steps[s - 1].querySelector("input,select"); f && f.focus({ preventScroll: false });
    };
    var validate = function (s) {
      if (s === 1) {
        var t = wf.querySelector("[name=type]:checked"), te = $("#w-type-e"), em = wf.elements.email, bad = false;
        te.textContent = t ? "" : "Choose how you will use Noria.";
        var ok = EMAIL.test(em.value.trim());
        setErr(em, ok ? "" : (em.value.trim() ? "That email looks incomplete. Use a format like name@company.com." : "Enter your work email."));
        if (!t) { var r = wf.querySelector("[name=type]"); r.focus(); return false; }
        if (!ok) { em.focus(); return false; }
        return true;
      }
      if (s === 2) {
        var c = $$("[name=cur]:checked", wf).length, ce = $("#w-cur-e"), v = wf.elements.vol;
        ce.textContent = c ? "" : "Choose at least one currency.";
        setErr(v, v.value ? "" : "Choose a range, a rough guess is fine.");
        if (!c) { wf.querySelector("[name=cur]").focus(); return false; }
        if (!v.value) { v.focus(); return false; }
        return true;
      }
      var a = wf.elements.agree, ae = $("#w-agree-e");
      ae.textContent = a.checked ? "" : "Please tick the box to join.";
      if (!a.checked) { a.focus(); return false; }
      return true;
    };
    wf.addEventListener("submit", function (e) {
      e.preventDefault();
      if (!validate(step)) return;
      if (step < 3) { show2(step + 1); return; }
      steps.forEach(function (x) { x.hidden = true; }); acts.hidden = true; $(".pager", wf).hidden = true; lbl.hidden = true;
      $("[data-doneinfo]", wf).textContent = "Thanks. We would email " + wf.elements.email.value.trim() + " when your place opens. You asked for " + $$("[name=cur]:checked", wf).map(function (x) { return x.value; }).join(", ") + ".";
      done.hidden = false; done.focus();
    });
    back.addEventListener("click", function () { show2(step - 1); });
    $("[data-edit]", wf).addEventListener("click", function () { done.hidden = true; acts.hidden = false; $(".pager", wf).hidden = false; lbl.hidden = false; show2(1); });
    wf.addEventListener("change", function (e) {
      var n = e.target.name, id = n === "type" ? "w-type-e" : n === "cur" ? "w-cur-e" : n === "agree" ? "w-agree-e" : n === "vol" ? "w-vol-e" : "";
      var x = id && document.getElementById(id); if (x) x.textContent = "";
      if (n === "vol") e.target.removeAttribute("aria-invalid");
    });
    wf.addEventListener("input", function (e) { if (e.target.getAttribute && e.target.getAttribute("aria-invalid")) setErr(e.target, ""); });
  }
})();
(function () {
  var h = document.querySelector(".hdr"); if (!h) return;
  function f() { h.classList.toggle("is-solid", window.scrollY > 40); }
  window.addEventListener("scroll", f, { passive: true }); f();
})();
