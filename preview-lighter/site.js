/* Dokmio site, direction G: shared script (g.js). Light only. Same API as f.js. */
(function () {
  "use strict";
  var d = document.documentElement;
  d.classList.add("js");

  function mq(q) { try { return window.matchMedia(q); } catch (e) { return { matches: false }; } }
  function onMq(m, f) { if (!m) return; if (m.addEventListener) m.addEventListener("change", f); else if (m.addListener) m.addListener(f); }
  var rmq = mq("(prefers-reduced-motion: reduce)");
  if (!rmq.matches && location.search.indexOf("still") < 0) d.classList.add("mo");

  var raf = window.requestAnimationFrame ? window.requestAnimationFrame.bind(window) : function (f) { return setTimeout(function () { f(Date.now()); }, 16); };
  function $(s, r) { try { return (r || document).querySelector(s); } catch (e) { return null; } }
  function $$(s, r) { try { return Array.prototype.slice.call((r || document).querySelectorAll(s)); } catch (e) { return []; } }
  function motion() { return d.classList.contains("mo"); }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function ease(t) { t = clamp(t, 0, 1); return 1 - Math.pow(1 - t, 3); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  var hasIO = "IntersectionObserver" in window;

  /* ---------- ready queue ---------- */
  var queue = [], isReady = false;
  function ready(fn) {
    if (typeof fn !== "function") return;
    if (isReady) { try { fn(); } catch (e) { bail(e); } } else queue.push(fn);
  }
  function bail(e) {
    d.classList.remove("mo");
    if (window.console && console.error) console.error(e);
  }

  /* ---------- scroll: one rAF-throttled handler ---------- */
  var scrollFns = [], ticking = false;
  function runScroll() {
    ticking = false;
    var y = window.scrollY || window.pageYOffset || 0, h = window.innerHeight || 800;
    for (var i = 0; i < scrollFns.length; i++) { try { scrollFns[i](y, h); } catch (e) {} }
  }
  function reqScroll() { if (!ticking) { ticking = true; raf(runScroll); } }
  function onScroll(fn) { if (typeof fn === "function") { scrollFns.push(fn); reqScroll(); } }
  window.addEventListener("scroll", reqScroll, { passive: true });
  window.addEventListener("resize", reqScroll);

  /* ---------- theme ---------- */
  var themeFns = [];
  function onTheme(fn) { if (typeof fn === "function") themeFns.push(fn); }
  function themeChanged() { for (var i = 0; i < themeFns.length; i++) { try { themeFns[i](); } catch (e) {} } }

  /* ---------- in view ---------- */
  function onView(el, fn, opts) {
    if (!el || typeof fn !== "function") return;
    opts = opts || {};
    if (!hasIO) { fn(el); return; }
    var io = new IntersectionObserver(function (es) {
      for (var i = 0; i < es.length; i++) {
        if (es[i].isIntersecting) { io.disconnect(); fn(el); return; }
      }
    }, { threshold: opts.threshold == null ? 0.15 : opts.threshold, rootMargin: opts.rootMargin || "0px 0px -6% 0px" });
    io.observe(el);
  }
  function visible(el, fn) {
    if (!el || typeof fn !== "function") return;
    if (!hasIO) { fn(true); return; }
    new IntersectionObserver(function (es) { fn(es[es.length - 1].isIntersecting); }, { threshold: 0, rootMargin: "80px 0px" }).observe(el);
  }

  /* ---------- rAF loop that runs only while visible ---------- */
  function loop(el, fn) {
    var vis = !hasIO, id = 0, last = 0, total = 0, stopped = false;
    function frame(now) {
      id = 0;
      if (stopped || !vis || !motion() || document.hidden) { last = 0; return; }
      var dt = last ? Math.min(now - last, 64) : 16;
      last = now; total += dt;
      try { fn(dt, total); } catch (e) { stopped = true; bail(e); return; }
      id = raf(frame);
    }
    function kick() { if (!id && vis && !stopped && motion() && !document.hidden) { last = 0; id = raf(frame); } }
    visible(el, function (v) { vis = v; kick(); });
    document.addEventListener("visibilitychange", kick);
    kick();
    return { stop: function () { stopped = true; }, kick: kick };
  }

  /* ---------- odometer ---------- */
  function buildOdo(el) {
    var txt = (el.textContent || "").trim(), digits = txt.replace(/\D/g, "");
    if (!digits) return;
    var cols = Math.max(digits.length, parseInt(el.getAttribute("data-digits") || "0", 10) || 0);
    var html = '<span class="sr">' + txt + "</span>";
    var padded = (new Array(cols + 1).join("0") + digits).slice(-cols);
    for (var i = 0; i < cols; i++) {
      var n = +padded.charAt(i), z = i < cols - digits.length;
      html += '<span class="odo-d' + (z ? " z" : "") + '" aria-hidden="true"><span class="odo-c" style="--n:' + n + '">';
      for (var k = 0; k < 10; k++) html += "<i>" + k + "</i>";
      html += "</span></span>";
    }
    el.innerHTML = html;
    el.setAttribute("data-built", "1");
  }
  function odometer(el) {
    if (!el) return null;
    if (!el.getAttribute("data-built")) buildOdo(el);
    return {
      set: function (n, ms) {
        var cols = $$(".odo-d", el), s = String(Math.max(0, Math.round(n)));
        if (!cols.length) { el.textContent = s; return; }
        el.style.setProperty("--odo-d", (ms == null ? 900 : ms) + "ms");
        var padded = (new Array(cols.length + 1).join("0") + s).slice(-cols.length);
        for (var i = 0; i < cols.length; i++) {
          var c = $(".odo-c", cols[i]);
          if (c) c.style.setProperty("--n", padded.charAt(i));
          cols[i].classList.toggle("z", i < cols.length - s.length);
        }
        var sr = $(".sr", el);
        if (sr) sr.textContent = s;
      }
    };
  }

  /* ---------- workspace window: fit the stage ---------- */
  function fitWW(ww) {
    var stage = $(".ww-stage", ww), frame = $(".ww-frame", ww);
    if (!stage || !frame) return;
    var dw = stage.offsetWidth, w = frame.clientWidth;
    if (dw && w) ww.style.setProperty("--s", (w / dw).toFixed(5));
  }

  /* ---------- timeline ---------- */
  var timelines = [];
  function timeline(root, script) {
    if (!root || !script) return null;
    var steps = (script.steps || []).slice().sort(function (a, b) { return a[0] - b[0]; });
    var resetOps = script.reset || [];
    var snaps = {};
    function snapSel(sel) {
      if (typeof sel !== "string" || snaps[sel]) return;
      snaps[sel] = $$(sel, root).map(function (el) {
        var a = {};
        for (var i = 0; i < el.attributes.length; i++) a[el.attributes[i].name] = el.attributes[i].value;
        return { html: el.innerHTML, attrs: a };
      });
    }
    function collect(op) { if (op && op[0] !== "fn") snapSel(op[1]); }
    resetOps.forEach(collect);
    steps.forEach(function (s) { for (var j = 1; j < s.length; j++) collect(s[j]); });

    function restoreSel(sel) {
      var list = snaps[sel];
      if (!list) return;
      $$(sel, root).forEach(function (el, i) {
        var s = list[i];
        if (!s) return;
        if (el.innerHTML !== s.html) el.innerHTML = s.html;
        for (var k = el.attributes.length - 1; k >= 0; k--) {
          var n = el.attributes[k].name;
          if (!Object.prototype.hasOwnProperty.call(s.attrs, n)) el.removeAttribute(n);
        }
        for (var key in s.attrs) {
          if (Object.prototype.hasOwnProperty.call(s.attrs, key) && el.getAttribute(key) !== s.attrs[key]) el.setAttribute(key, s.attrs[key]);
        }
      });
    }
    function each(sel, f) { if (typeof sel === "string") $$(sel, root).forEach(f); }
    function offsetIn(el, stage) {
      var x = 0, y = 0, n = el;
      while (n && n !== stage) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent; }
      if (n !== stage) return null;
      return { x: x, y: y, w: el.offsetWidth, h: el.offsetHeight };
    }
    function cursor(op) {
      each(op[1], function (cur) {
        var stage = cur.closest ? cur.closest(".ww-stage") : null;
        if (!stage) stage = root;
        cur.style.setProperty("--cd", (op[3] == null ? 800 : op[3]) + "ms");
        var tgt = op[2] ? $(op[2], root) : null;
        var box = tgt ? offsetIn(tgt, stage) : null;
        if (!box) {
          cur.style.setProperty("--cx", (stage.offsetWidth + 40) + "px");
          cur.style.setProperty("--cy", Math.round(stage.offsetHeight * 0.62) + "px");
          return;
        }
        var fx = op[4] == null ? 0.5 : op[4], fy = op[5] == null ? 0.5 : op[5];
        cur.style.setProperty("--cx", Math.round(box.x + box.w * fx - 4) + "px");
        cur.style.setProperty("--cy", Math.round(box.y + box.h * fy - 2) + "px");
      });
    }
    function apply(op) {
      if (!op) return;
      var k = op[0];
      if (k === "fn") { try { op[1](root); } catch (e) {} return; }
      if (k === "show") each(op[1], function (e) { e.classList.remove("is-off"); });
      else if (k === "hide") each(op[1], function (e) { e.classList.add("is-off"); });
      else if (k === "set") each(op[1], function (e) { if (op[3] == null) e.removeAttribute(op[2]); else e.setAttribute(op[2], String(op[3])); });
      else if (k === "text") each(op[1], function (e) { e.textContent = op[2]; });
      else if (k === "cls") each(op[1], function (e) { if (op[3]) e.classList.add(op[2]); else e.classList.remove(op[2]); });
      else if (k === "restore") restoreSel(op[1]);
      else if (k === "count") each(op[1], function (e) { var o = odometer(e); if (o) o.set(op[2], op[3]); });
      else if (k === "run") each(op[1], function (e) { e.classList.remove("is-run"); e.style.setProperty("--d", (op[2] || 1500) + "ms"); void e.offsetWidth; e.classList.add("is-run"); });
      else if (k === "press") each(op[1], function (e) { e.classList.add("is-press"); setTimeout(function () { e.classList.remove("is-press"); }, 180); });
      else if (k === "cursor") cursor(op);
    }

    var t = 0, idx = 0, playing = false, vis = !hasIO, id = 0, last = 0;
    function frame(now) {
      id = 0;
      if (!playing) return;
      if (!vis || document.hidden) { last = 0; return; }
      var dt = last ? Math.min(now - last, 100) : 0;
      last = now; t += dt;
      while (idx < steps.length && steps[idx][0] <= t) {
        var s = steps[idx++];
        for (var j = 1; j < s.length; j++) apply(s[j]);
      }
      if (idx >= steps.length) { end(); return; }
      id = raf(frame);
    }
    function kick() { if (playing && !id && vis && !document.hidden) { last = 0; id = raf(frame); } }
    visible(root, function (v) { vis = v; kick(); });
    document.addEventListener("visibilitychange", kick);

    function restoreAll() { for (var sel in snaps) if (Object.prototype.hasOwnProperty.call(snaps, sel)) restoreSel(sel); }
    function reset() {
      root.classList.add("ww-instant");
      resetOps.forEach(apply);
      void root.offsetWidth;
      raf(function () { raf(function () { root.classList.remove("ww-instant"); }); });
    }
    function end() {
      playing = false;
      restoreAll();
      root.classList.remove("is-playing");
      root.classList.add("is-end");
      if (script.onEnd) { try { script.onEnd(root); } catch (e) {} }
    }
    function finish() {
      playing = false;
      root.classList.add("ww-instant");
      restoreAll();
      void root.offsetWidth;
      raf(function () { raf(function () { root.classList.remove("ww-instant"); }); });
      root.classList.remove("is-playing");
      root.classList.add("is-end");
    }
    function play() {
      if (!motion()) { finish(); return; }
      reset();
      t = 0; idx = 0; playing = true;
      root.classList.remove("is-end");
      root.classList.add("is-playing");
      if (script.onStart) { try { script.onStart(root); } catch (e) {} }
      kick();
    }
    var api = { play: play, finish: finish, reset: reset, playing: function () { return playing; } };
    root.__tl = api;
    timelines.push(api);
    return api;
  }

  /* ---------- shared init ---------- */
  function init() {
    /* download label */
    var ua = navigator.userAgent || "", plat = (navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || "", os = "";
    if (!/android|iphone|ipad|ipod|mobile/i.test(ua)) {
      if (/win/i.test(plat + ua)) os = "Windows";
      else if (/mac/i.test(plat + ua)) os = "macOS";
      else if (/linux|x11/i.test(plat + ua)) os = "Linux";
    }
    if (os) $$(".dl-t").forEach(function (e) { e.textContent = "Download for " + os; });

    /* copy chips */
    $$("button.cmd[data-copy]").forEach(function (b) {
      var lab = $(".cmd-t span", b) || $(".cmd-t", b), tm = 0, text = b.getAttribute("data-copy") || "";
      b.setAttribute("aria-label", "Copy the command " + text);
      b.addEventListener("click", function () {
        function ok() {
          b.classList.add("done");
          if (lab) lab.textContent = "Copied";
          clearTimeout(tm);
          tm = setTimeout(function () { b.classList.remove("done"); if (lab) lab.textContent = "Copy"; }, 1600);
        }
        function fallback() {
          var a = document.createElement("textarea");
          a.value = text; a.setAttribute("readonly", ""); a.style.position = "fixed"; a.style.top = "0"; a.style.opacity = "0";
          document.body.appendChild(a); a.select();
          try { if (document.execCommand("copy")) ok(); } catch (e) {}
          document.body.removeChild(a);
        }
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(ok, fallback); else fallback();
      });
    });

    /* nav */
    var nav = $("header.nav");
    if (nav) onScroll(function (y) { nav.classList.toggle("scrolled", y > 8); });
    $$("details.menu").forEach(function (m) {
      $$("a", m).forEach(function (a) { a.addEventListener("click", function () { m.open = false; }); });
      document.addEventListener("keydown", function (e) { if (e.key === "Escape" && m.open) { m.open = false; var s = $("summary", m); if (s) s.focus(); } });
      document.addEventListener("click", function (e) { if (m.open && !m.contains(e.target)) m.open = false; });
    });

    /* stagger indexes */
    $$("[data-r]").forEach(function (el) {
      var i = 0, p = el.previousElementSibling;
      while (p) { if (p.hasAttribute("data-r")) i++; p = p.previousElementSibling; }
      el.style.setProperty("--i", Math.min(i, 8));
    });
    $$("[data-stagger]").forEach(function (g) {
      Array.prototype.forEach.call(g.children, function (c, i) { c.style.setProperty("--i", i); });
    });

    /* odometers */
    $$("span.odo").forEach(function (el) { buildOdo(el); });

    /* reveal */
    var rv = $$("[data-r], [data-sec], [data-io], .rcpt");
    if (!hasIO || !motion()) rv.forEach(function (el) { el.classList.add("in"); });
    else {
      var io = new IntersectionObserver(function (es) {
        es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } });
      }, { threshold: 0, rootMargin: "0px 0px -20% 0px" });
      rv.forEach(function (el) { io.observe(el); });
    }

    /* windows: fit the stage */
    var wws = $$(".ww");
    wws.forEach(fitWW);
    if ("ResizeObserver" in window) {
      var ro = new ResizeObserver(function (es) { es.forEach(function (e) { var w = e.target.closest(".ww"); if (w) fitWW(w); }); });
      wws.forEach(function (w) { var f = $(".ww-frame", w); if (f) ro.observe(f); });
    } else window.addEventListener("resize", function () { wws.forEach(fitWW); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { wws.forEach(fitWW); });

    /* tilt to flat on scroll */
    var tilts = $$("[data-tilt]"), wide = mq("(min-width: 640px)");
    if (tilts.length) onScroll(function (y, h) {
      tilts.forEach(function (el) {
        if (!motion() || !wide.matches) { el.style.setProperty("--tp", "1"); el.classList.add("flat"); return; }
        var p = ease(clamp(y / (h * 0.5), 0, 1));
        if (p >= 0.999) { el.style.setProperty("--tp", "1"); el.classList.add("flat"); }
        else { el.classList.remove("flat"); el.style.setProperty("--tp", p.toFixed(4)); }
      });
    });

    /* replay buttons */
    $$("[data-replay]").forEach(function (b) {
      b.addEventListener("click", function () {
        var target = $(b.getAttribute("data-replay"));
        if (target && target.__tl) target.__tl.play();
      });
    });

    /* the film: the link opens the file without JS; with JS it plays in a modal and stops when closed */
    var film = $("#film"), filmV = film && $("video", film);
    if (film && filmV && film.showModal) {
      $$("[data-film]").forEach(function (a) {
        a.addEventListener("click", function (e) {
          e.preventDefault();
          if (filmV.ended) filmV.currentTime = 0;
          film.showModal();
          var p = filmV.play();
          if (p && p.catch) p.catch(function () {});
        });
      });
      film.addEventListener("close", function () { filmV.pause(); });
      $$("[data-film-close]", film).forEach(function (b) { b.addEventListener("click", function () { film.close(); }); });
      film.addEventListener("click", function (e) { if (e.target === film) film.close(); });
    }
  }

  /* reduced motion can change while the page is open */
  onMq(rmq, function () {
    if (rmq.matches) {
      d.classList.remove("mo");
      timelines.forEach(function (tl) { tl.finish(); });
      $$("[data-r], [data-sec], [data-io], .rcpt").forEach(function (el) { el.classList.add("in"); });
      reqScroll();
    }
  });

  function start() {
    try { init(); } catch (e) { bail(e); }
    isReady = true;
    var q = queue; queue = [];
    q.forEach(function (fn) { try { fn(); } catch (e) { bail(e); } });
    reqScroll();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();

  window.Dokmio = {
    ready: ready, $: $, $$: $$, motion: motion, ease: ease, clamp: clamp, lerp: lerp,
    onScroll: onScroll, onTheme: onTheme, onView: onView, visible: visible, loop: loop,
    odometer: odometer, timeline: timeline, fit: fitWW
  };
})();
