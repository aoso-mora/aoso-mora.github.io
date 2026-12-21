/* Small progressive-enhancement script. The site works without it. */
(function () {
  "use strict";

  var root = document.documentElement;
  var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---- Theme toggle (remembers the choice, falls back to the OS setting) ---- */
  var themeBtn = document.getElementById("theme-toggle");
  if (themeBtn) {
    themeBtn.addEventListener("click", function () {
      var current = root.getAttribute("data-theme");
      if (!current) {
        current = window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
      }
      var next = current === "dark" ? "light" : "dark";
      root.setAttribute("data-theme", next);
      try { localStorage.setItem("theme", next); } catch (e) {}
    });
  }

  /* ---- Mobile menu ---- */
  var header = document.querySelector(".site-header");
  var navBtn = document.getElementById("nav-toggle");
  if (header && navBtn) {
    navBtn.addEventListener("click", function () {
      var open = header.classList.toggle("is-open");
      navBtn.setAttribute("aria-expanded", open ? "true" : "false");
      navBtn.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && header.classList.contains("is-open")) {
        header.classList.remove("is-open");
        navBtn.setAttribute("aria-expanded", "false");
        navBtn.focus();
      }
    });
  }

  /* ---- Links to other sites open in a new tab ---- */
  document.querySelectorAll("main a[href^='http'], .site-footer a[href^='http']").forEach(function (a) {
    if (a.hostname !== location.hostname) {
      a.setAttribute("target", "_blank");
      a.setAttribute("rel", "noopener noreferrer");
    }
  });

  /* ---- Scroll reveal + count-up numbers ---- */
  var reveals = document.querySelectorAll(".reveal");
  function countUp(el) {
    var target = parseInt(el.getAttribute("data-count"), 10);
    if (isNaN(target) || reduceMotion) return;
    var start = null, dur = 900;
    el.textContent = "0";
    function step(ts) {
      if (start === null) start = ts;
      var p = Math.min((ts - start) / dur, 1);
      el.textContent = Math.round(target * (1 - Math.pow(1 - p, 3)));
      if (p < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("is-in");
        var n = entry.target.querySelector("[data-count]");
        if (n) countUp(n);
        io.unobserve(entry.target);
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });
    reveals.forEach(function (el) { io.observe(el); });
  } else {
    reveals.forEach(function (el) { el.classList.add("is-in"); });
  }

  /* ---- Table of contents (pages with `toc: true`) ---- */
  var tocList = document.getElementById("toc-list");
  var source = document.querySelector("[data-toc-source]");
  if (tocList && source) {
    var heads = source.querySelectorAll("h2");
    var links = [];
    heads.forEach(function (h, i) {
      if (!h.id) h.id = "section-" + (i + 1);
      var li = document.createElement("li");
      var a = document.createElement("a");
      a.href = "#" + h.id;
      a.textContent = h.textContent;
      li.appendChild(a);
      tocList.appendChild(li);
      links.push({ a: a, h: h });
    });
    if (!heads.length) { tocList.parentNode.style.display = "none"; }
    if ("IntersectionObserver" in window && heads.length) {
      var spy = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          links.forEach(function (l) { l.a.classList.toggle("is-active", l.h === entry.target); });
        });
      }, { rootMargin: "-90px 0px -70% 0px" });
      heads.forEach(function (h) { spy.observe(h); });
    }
  }

  /* ---- Collaboration map ---- */
  var cmap = document.getElementById("cmap");
  if (cmap) {
    var svg = document.getElementById("cmap-svg");
    var pinLayer = document.getElementById("cmap-pins");
    var sections = [].slice.call(cmap.querySelectorAll(".cmap__country"));
    var chips = [].slice.call(cmap.querySelectorAll(".cmap__chip"));
    var NS = "http://www.w3.org/2000/svg";
    var S = parseFloat(svg.getAttribute("data-s")), OX = parseFloat(svg.getAttribute("data-ox")), OY = parseFloat(svg.getAttribute("data-oy"));
    var baseW = parseFloat(svg.getAttribute("data-w"));

    function project(lng, lat) { /* Natural Earth projection, same as the generated map */
      var l = lng * Math.PI / 180, p = lat * Math.PI / 180, p2 = p * p, p4 = p2 * p2;
      var x = l * (0.8707 - 0.131979 * p2 + p4 * (-0.013791 + p4 * (0.003971 * p2 - 0.001529 * p4)));
      var y = p * (1.007226 + p2 * (0.015085 + p4 * (-0.044475 + 0.028874 * p2 - 0.005916 * p4)));
      return [OX + x * S, OY - y * S];
    }

    var pins = {};
    sections.forEach(function (sec) {
      var iso = sec.getAttribute("data-iso");
      var xy = project(parseFloat(sec.getAttribute("data-lng")), parseFloat(sec.getAttribute("data-lat")));
      var pin = document.createElementNS(NS, "circle");
      pin.setAttribute("cx", xy[0].toFixed(1)); pin.setAttribute("cy", xy[1].toFixed(1));
      pin.setAttribute("data-iso", iso);
      var tt = document.createElementNS(NS, "title"); tt.textContent = sec.getAttribute("data-name");
      pin.appendChild(tt);
      pinLayer.appendChild(pin);
      pins[iso] = pin;
      var path = document.getElementById("c-" + iso);
      if (path) path.addEventListener("click", function () { select(iso); });
      pin.addEventListener("click", function () { select(iso); });
      /* summary line: institutions + co-authors */
      var people = sec.querySelectorAll(".person").length, insts = sec.querySelectorAll(".cmap__inst").length;
      sec.querySelector(".cmap__summary").textContent = people + (people === 1 ? " co-author" : " co-authors") + " · " + insts + (insts === 1 ? " institution" : " institutions");
    });

    function select(iso) {
      sections.forEach(function (s) { s.classList.toggle("is-active", s.getAttribute("data-iso") === iso); });
      chips.forEach(function (c) { var on = c.getAttribute("data-iso") === iso; c.classList.toggle("is-active", on); c.setAttribute("aria-pressed", on ? "true" : "false"); });
      Object.keys(pins).forEach(function (k) {
        pins[k].classList.toggle("is-selected", k === iso);
        var p = document.getElementById("c-" + k); if (p) p.classList.toggle("is-selected", k === iso);
      });
    }
    chips.forEach(function (c) { c.addEventListener("click", function () { select(c.getAttribute("data-iso")); }); });

    /* totals */
    var names = {}; cmap.querySelectorAll(".person").forEach(function (p) { names[p.textContent] = 1; });
    var total = document.getElementById("cmap-total");
    if (total) total.textContent = sections.length + " countries · " + Object.keys(names).length + " co-authors · " + cmap.querySelectorAll(".cmap__inst").length + " institutions";

    /* zoom presets */
    var cur = [0, 0, baseW, parseFloat(svg.getAttribute("data-h"))];
    function setView(v) {
      svg.setAttribute("viewBox", v.join(" "));
      var r = (4.2 * v[2] / baseW).toFixed(2);
      Object.keys(pins).forEach(function (k) { pins[k].setAttribute("r", r); pins[k].style.strokeWidth = (1.4 * v[2] / baseW).toFixed(2); });
    }
    setView(cur);
    var toolbar = cmap.querySelector(".cmap__toolbar"); if (toolbar) toolbar.hidden = false;
    [].forEach.call(cmap.querySelectorAll(".cmap__view"), function (b) {
      b.addEventListener("click", function () {
        [].forEach.call(cmap.querySelectorAll(".cmap__view"), function (x) { x.classList.toggle("is-active", x === b); });
        var to = b.getAttribute("data-view").split(" ").map(parseFloat), from = cur.slice(), t0 = null;
        if (reduceMotion) { cur = to; setView(cur); return; }
        function tick(ts) {
          if (t0 === null) t0 = ts;
          var p = Math.min((ts - t0) / 500, 1), e = 1 - Math.pow(1 - p, 3);
          cur = from.map(function (f, i) { return f + (to[i] - f) * e; });
          setView(cur);
          if (p < 1) requestAnimationFrame(tick);
        }
        requestAnimationFrame(tick);
      });
    });
    select(sections[0].getAttribute("data-iso"));
  }

  /* ---- Gallery lightbox ---- */
  var box = document.getElementById("lightbox");
  if (box && typeof box.showModal === "function") {
    var boxImg = box.querySelector("img");
    var boxCap = box.querySelector("p");
    document.querySelectorAll("[data-full]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        boxImg.src = btn.getAttribute("data-full");
        boxImg.alt = btn.getAttribute("data-title") || "";
        boxCap.textContent = btn.getAttribute("data-caption") || "";
        box.showModal();
      });
    });
    box.addEventListener("click", function (e) { if (e.target === box || e.target.classList.contains("lightbox__close")) box.close(); });
  }
})();
