/* ============================================================
   HUMANITY'S LOUDEST MACHINE — interaction layer
   GSAP + ScrollTrigger for scroll choreography, anime.js for
   counters / stagger, vanilla Web Audio for the ambient drone.
   ============================================================ */
(function () {
  "use strict";

  const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const $  = (s, c) => (c || document).querySelector(s);
  const $$ = (s, c) => Array.from((c || document).querySelectorAll(s));

  gsap.registerPlugin(ScrollTrigger);

  /* ---------------------------------------------------------
     1 · PRELOADER
     --------------------------------------------------------- */
  function runLoader(done) {
    const loader = $("#loader");
    const bar = $("#loaderBar");
    const pct = $("#loaderPct");
    if (!loader) { done(); return; }
    let p = 0;
    const tick = () => {
      p += Math.max(1, (100 - p) * 0.12);
      if (p >= 100) p = 100;
      bar.style.right = (100 - p) + "%";
      pct.textContent = Math.round(p);
      if (p < 100) {
        setTimeout(tick, 40 + Math.random() * 70);
      } else {
        setTimeout(() => { loader.classList.add("is-done"); done(); }, 350);
      }
    };
    if (prefersReduced) { loader.classList.add("is-done"); done(); return; }
    tick();
  }

  /* ---------------------------------------------------------
     2 · STARFIELD
     --------------------------------------------------------- */
  function starfield() {
    const cv = $("#starfield");
    if (!cv) return;
    const ctx = cv.getContext("2d");
    let w, h, stars, dpr;
    const COUNT = 220;
    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = cv.width = innerWidth * dpr;
      h = cv.height = innerHeight * dpr;
      cv.style.width = innerWidth + "px";
      cv.style.height = innerHeight + "px";
      stars = new Array(COUNT).fill(0).map(() => ({
        x: Math.random() * w, y: Math.random() * h,
        z: Math.random() * 0.9 + 0.1, r: Math.random() * 1.3 * dpr + 0.2,
        tw: Math.random() * Math.PI * 2
      }));
    }
    let sy = 0;
    addEventListener("scroll", () => { sy = window.scrollY; }, { passive: true });
    function draw(t) {
      ctx.clearRect(0, 0, w, h);
      for (const s of stars) {
        const drift = (sy * s.z * 0.06 * dpr) % h;
        let y = (s.y + drift) % h;
        const a = 0.35 + Math.sin(t * 0.001 + s.tw) * 0.3 * s.z;
        ctx.globalAlpha = Math.max(0.05, a * s.z);
        ctx.fillStyle = s.z > 0.75 ? "#ffd9b0" : "#cfe6ff";
        ctx.beginPath();
        ctx.arc(s.x, y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      requestAnimationFrame(draw);
    }
    resize();
    addEventListener("resize", resize);
    if (!prefersReduced) requestAnimationFrame(draw);
  }

  /* ---------------------------------------------------------
     3 · HERO ENTRANCE
     --------------------------------------------------------- */
  function heroIntro() {
    const words = $$(".hero__title .w");
    if (prefersReduced) { gsap.set(words, { yPercent: 0 }); return; }
    gsap.set(words, { yPercent: 110 });
    const tl = gsap.timeline({ defaults: { ease: "expo.out" } });
    tl.to(words, { yPercent: 0, duration: 1.2, stagger: 0.09 }, 0.1)
      .from(".hero__kicker", { autoAlpha: 0, y: 16, duration: 0.8 }, 0.2)
      .from(".hero__sub", { autoAlpha: 0, y: 20, duration: 0.9 }, 0.6)
      .from(".hero__cue", { autoAlpha: 0, duration: 0.8 }, 0.9)
      .from(".hero__spec div", { autoAlpha: 0, y: 20, duration: 0.7, stagger: 0.08 }, 0.7);

    // parallax on the launch photo
    gsap.to(".hero__media", {
      yPercent: 18, ease: "none",
      scrollTrigger: { trigger: ".hero", start: "top top", end: "bottom top", scrub: true }
    });
    gsap.to(".hero__content", {
      yPercent: -12, autoAlpha: 0.15, ease: "none",
      scrollTrigger: { trigger: ".hero", start: "top top", end: "bottom top", scrub: true }
    });
  }

  /* ---------------------------------------------------------
     4 · REVEALS
     --------------------------------------------------------- */
  function reveals() {
    $$("[data-reveal]").forEach((el) => {
      gsap.to(el, {
        autoAlpha: 1, y: 0, duration: 1, ease: "power3.out",
        scrollTrigger: { trigger: el, start: "top 85%" }
      });
    });
    // section titles: subtle line rise
    $$(".section-title").forEach((el) => {
      gsap.from(el, {
        yPercent: 12, autoAlpha: 0, duration: 1, ease: "power3.out",
        scrollTrigger: { trigger: el, start: "top 88%" }
      });
    });
  }

  /* ---------------------------------------------------------
     5 · COUNTERS (anime.js)
     --------------------------------------------------------- */
  function counters() {
    const fmt = (n) => n >= 1000 ? Math.round(n).toLocaleString("en-US") : (Number.isInteger(n) ? n : n.toFixed(0));
    $$("[data-count]").forEach((el) => {
      const target = parseFloat(el.dataset.count);
      const suffix = el.dataset.suffix || "";
      ScrollTrigger.create({
        trigger: el, start: "top 90%", once: true,
        onEnter: () => {
          if (prefersReduced) { el.textContent = fmt(target) + suffix; return; }
          const obj = { v: 0 };
          anime({
            targets: obj, v: target, round: 1,
            duration: 1600, easing: "easeOutExpo",
            update: () => { el.textContent = fmt(obj.v) + suffix; }
          });
        }
      });
    });
  }

  /* ---------------------------------------------------------
     6 · COMPONENTS — pinned schematic + scroll sync
     --------------------------------------------------------- */
  function components() {
    const parts = $$(".part");
    const blocks = $$(".component-block");
    const idxEl = $("#partIdx");
    const nameEl = $("#partName");
    if (!blocks.length) return;

    function activate(block) {
      const part = block.dataset.part;
      parts.forEach((p) => p.classList.toggle("is-active", p.dataset.part === part));
      blocks.forEach((b) => b.classList.toggle("is-active", b === block));
      const idx = $(".component-block__idx", block);
      const name = $("h3", block);
      if (idx && idxEl) idxEl.textContent = idx.textContent.trim();
      if (name && nameEl) nameEl.textContent = name.textContent.trim();
    }

    blocks.forEach((block) => {
      ScrollTrigger.create({
        trigger: block, start: "top center", end: "bottom center",
        onEnter: () => activate(block),
        onEnterBack: () => activate(block)
      });
    });
    activate(blocks[0]);
  }

  /* ---------------------------------------------------------
     7 · INTERACTIVE TEARDOWN — anime.js staggered disassembly
     --------------------------------------------------------- */
  function teardown() {
    const svg = $("#rocketSvg2");
    const assembly = $("#assembly");
    const labelLayer = $("#labelLayer");
    const toggle = $("#teardownToggle");
    const toggleLabel = toggle && $(".teardown__toggle-label", toggle);
    const hoverEl = $("#partHover");
    const specEl = $("#partSpec");
    const infoEl = $(".teardown__info");
    const idleSpec = specEl ? specEl.textContent : "";
    if (!svg || !assembly) return;

    const parts = $$(".rk", assembly);
    const cnt = $("#partCount");
    if (cnt) cnt.textContent = String(parts.length);

    // assembly bounding box → explosion origin
    const bb = assembly.getBBox();
    const ox = bb.x + bb.width / 2;
    const oy = bb.y + bb.height / 2;
    const EX = 0.5, EY = 0.85, LAT = 72;

    const SVGNS = "http://www.w3.org/2000/svg";
    const data = parts.map((p) => {
      const b = p.getBBox();
      const cx = b.x + b.width / 2, cy = b.y + b.height / 2;
      const side = parseFloat(p.dataset.side || 0);
      const dx = (cx - ox) * EX + side * LAT;
      const dy = (cy - oy) * EY;
      const rot = (p.dataset.rot !== undefined)
        ? parseFloat(p.dataset.rot)
        : (Math.random() * 12 - 6);
      return { p, cx, cy, dx, dy, rot, label: p.dataset.label };
    });

    // build call-out labels (leader line that draws in + text)
    const labels = [];
    data.forEach((d) => {
      if (!d.label) return;
      const ecx = d.cx + d.dx, ecy = d.cy + d.dy;
      const isCluster = /engines/i.test(d.label);
      let right, lx, x1, x2;
      if (isCluster) {
        // clusters fan horizontally — place label clear to the right with a short stub
        right = true;
        lx = Math.min(ecx + 210, 852);
        x1 = lx - 26; x2 = lx - 4;
      } else {
        right = d.dx >= 0;
        lx = right ? Math.min(ecx + 96, 878) : Math.max(ecx - 96, 22);
        x1 = right ? ecx + 12 : ecx - 12;
        x2 = right ? lx - 4 : lx + 4;
      }
      const len = Math.abs(x2 - x1);
      const g = document.createElementNS(SVGNS, "g");
      const line = document.createElementNS(SVGNS, "line");
      line.setAttribute("class", "rk-lead");
      line.setAttribute("x1", x1); line.setAttribute("y1", ecy);
      line.setAttribute("x2", x2); line.setAttribute("y2", ecy);
      line.style.strokeDasharray = len;
      line.style.strokeDashoffset = len;
      const text = document.createElementNS(SVGNS, "text");
      text.setAttribute("class", "rk-lbl" + (right ? "" : " rk-lbl--r"));
      text.setAttribute("x", lx);
      text.setAttribute("y", ecy + 4);
      text.textContent = d.label;
      g.appendChild(line); g.appendChild(text);
      labelLayer.appendChild(g);
      labels.push({ line, text, len });
    });

    let isOpen = false, busy = false;

    // gentle perpetual drift once the parts are in the air
    function startFloat() {
      if (prefersReduced || !isOpen) return;
      parts.forEach((p, i) => {
        anime({
          targets: p,
          translateX: data[i].dx,
          translateY: [data[i].dy - 4, data[i].dy + 4],
          rotate: data[i].rot,
          duration: 2400 + (i % 6) * 260,
          direction: "alternate", loop: true,
          easing: "easeInOutSine",
          delay: (i % 8) * 90
        });
      });
    }

    function setState(open) {
      if (busy) return;
      busy = true;
      isOpen = open;
      anime.remove(parts); // cancel any in-flight drift/tween
      if (toggle) toggle.setAttribute("aria-pressed", String(open));
      if (toggleLabel) toggleLabel.textContent = open ? "Reassemble" : "Disassemble";

      anime({
        targets: parts,
        translateX: (el, i) => (open ? data[i].dx : 0),
        translateY: (el, i) => (open ? data[i].dy : 0),
        rotate: (el, i) => (open ? data[i].rot : 0),
        easing: prefersReduced ? "linear" : (open ? "spring(1, 72, 12, 0)" : "easeInOutQuint"),
        duration: prefersReduced ? 1 : (open ? undefined : 820),
        delay: prefersReduced ? 0 : anime.stagger(15, { from: "center" }),
        complete: () => { busy = false; if (open) startFloat(); }
      });

      labels.forEach((L, i) => {
        anime({
          targets: L.line,
          opacity: open ? 1 : 0,
          strokeDashoffset: open ? 0 : L.len,
          duration: prefersReduced ? 1 : (open ? 460 : 240),
          delay: prefersReduced ? 0 : (open ? 540 + i * 42 : i * 14),
          easing: "easeOutQuad"
        });
        anime({
          targets: L.text,
          opacity: open ? 1 : 0,
          translateX: open ? [right(L) ? -6 : 6, 0] : 0,
          duration: prefersReduced ? 1 : (open ? 520 : 200),
          delay: prefersReduced ? 0 : (open ? 660 + i * 42 : i * 14),
          easing: "easeOutQuad"
        });
      });
    }
    function right(L) { return !L.text.classList.contains("rk-lbl--r"); }

    if (toggle) toggle.addEventListener("click", () => setState(!isOpen));

    // hover readout + highlight (label + flight-manual spec)
    data.forEach((d) => {
      if (!d.label) return;
      const spec = d.p.dataset.spec || "";
      d.p.addEventListener("mouseenter", () => {
        if (hoverEl) hoverEl.textContent = d.label;
        if (specEl) specEl.textContent = spec;
        if (infoEl) infoEl.classList.add("is-live");
      });
      d.p.addEventListener("mouseleave", () => {
        if (hoverEl) hoverEl.textContent = "hover a part";
        if (specEl) specEl.textContent = idleSpec;
        if (infoEl) infoEl.classList.remove("is-live");
      });
    });

    // auto-disassemble the first time it scrolls into view
    ScrollTrigger.create({
      trigger: "#teardownStage", start: "top 62%", once: true,
      onEnter: () => { if (!prefersReduced) setTimeout(() => setState(true), 300); }
    });
  }

  /* ---------------------------------------------------------
     8 · PROPULSION CYCLE — sequential ignition
     --------------------------------------------------------- */
  function propulsionCycle() {
    const nodes = $$(".cycle__node");
    if (!nodes.length) return;
    ScrollTrigger.create({
      trigger: "#cycle", start: "top 75%",
      onEnter: () => {
        nodes.forEach((n, i) => setTimeout(() => n.classList.add("is-lit"), i * 260));
      },
      onLeaveBack: () => nodes.forEach((n) => n.classList.remove("is-lit"))
    });
  }

  /* ---------------------------------------------------------
     9 · LANDSCAPE — thrust bars
     --------------------------------------------------------- */
  function landscape() {
    const rows = $$(".ltable__row[data-thrust]");
    if (!rows.length) return;
    const max = Math.max(...rows.map((r) => parseFloat(r.dataset.thrust)));
    ScrollTrigger.create({
      trigger: "#ltable", start: "top 80%", once: true,
      onEnter: () => rows.forEach((r, i) => {
        const w = (parseFloat(r.dataset.thrust) / max) * 100;
        setTimeout(() => r.style.setProperty("--bar", w.toFixed(1) + "%"), i * 90);
      })
    });
    // duplicate marquee for seamless loop
    const track = $("#suppliersTrack");
    if (track) track.innerHTML += track.innerHTML;
  }

  /* ---------------------------------------------------------
     10 · GLOBAL SCROLL UI — progress bar, nav, telemetry HUD
     --------------------------------------------------------- */
  function scrollUI() {
    const progress = $("#scrollProgress");
    const nav = $("#nav");
    const hud = $("#hud");
    const met = $("#hudMet"), alt = $("#hudAlt"), vel = $("#hudVel"),
      stage = $("#hudStage"), meter = $("#hudMeter");
    let lastY = 0;

    const stages = [
      [0.00, "PRELAUNCH"], [0.06, "LIFTOFF"], [0.28, "MAX-Q"],
      [0.45, "STAGE SEP"], [0.62, "SECOND BURN"], [0.82, "ORBIT"], [0.95, "PAYLOAD DEPLOY"]
    ];
    const easeAlt = (p) => Math.pow(p, 1.7);

    function fmtMet(p) {
      const total = Math.round(p * 9 * 60); // up to T+9:00
      const m = String(Math.floor(total / 60)).padStart(2, "0");
      const s = String(total % 60).padStart(2, "0");
      return "T+" + m + ":" + s;
    }

    function update() {
      const max = document.documentElement.scrollHeight - innerHeight;
      const y = window.scrollY;
      const p = max > 0 ? Math.min(1, y / max) : 0;
      if (progress) progress.style.width = (p * 100).toFixed(2) + "%";

      // nav auto-hide
      if (nav) {
        if (y > lastY && y > 200) nav.style.transform = "translateY(-120%)";
        else nav.style.transform = "translateY(0)";
      }
      // hud
      if (hud) {
        hud.classList.toggle("is-live", y > innerHeight * 0.6);
        if (met) met.textContent = fmtMet(p);
        if (alt) alt.textContent = Math.round(easeAlt(p) * 420).toLocaleString("en-US");
        if (vel) vel.textContent = Math.round(easeAlt(p) * 28000).toLocaleString("en-US");
        if (meter) meter.style.width = (p * 100).toFixed(1) + "%";
        if (stage) {
          let label = stages[0][1];
          for (const [thr, l] of stages) if (p >= thr) label = l;
          stage.textContent = label;
        }
      }
      lastY = y;
    }
    update();
    addEventListener("scroll", () => requestAnimationFrame(update), { passive: true });
    addEventListener("resize", update);
  }

  /* ---------------------------------------------------------
     11 · SITE AUDIO — generated ambient drone (Web Audio)
     --------------------------------------------------------- */
  function siteAudio() {
    const btn = $("#audioToggle");
    if (!btn) return;
    let ctx = null, master = null, nodes = [], on = false;

    function build() {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain();
      master.gain.value = 0;
      master.connect(ctx.destination);

      // low rumble: two detuned oscillators + filtered noise
      [55, 55.4, 82.5].forEach((f) => {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = "sine"; o.frequency.value = f;
        g.gain.value = 0.16;
        o.connect(g); g.connect(master); o.start();
        nodes.push(o);
      });
      // airy noise bed
      const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * 0.5;
      const noise = ctx.createBufferSource();
      noise.buffer = buf; noise.loop = true;
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass"; lp.frequency.value = 320;
      const ng = ctx.createGain(); ng.gain.value = 0.05;
      noise.connect(lp); lp.connect(ng); ng.connect(master); noise.start();
      nodes.push(noise);
      // slow LFO on filter for movement
      const lfo = ctx.createOscillator(); const lfoG = ctx.createGain();
      lfo.frequency.value = 0.06; lfoG.gain.value = 120;
      lfo.connect(lfoG); lfoG.connect(lp.frequency); lfo.start();
      nodes.push(lfo);
    }

    btn.addEventListener("click", () => {
      if (!ctx) build();
      if (ctx.state === "suspended") ctx.resume();
      on = !on;
      btn.setAttribute("aria-pressed", String(on));
      master.gain.cancelScheduledValues(ctx.currentTime);
      master.gain.linearRampToValueAtTime(on ? 0.5 : 0, ctx.currentTime + (on ? 1.2 : 0.5));
    });
  }

  /* ---------------------------------------------------------
     BOOT
     --------------------------------------------------------- */
  function boot() {
    starfield();
    heroIntro();
    reveals();
    counters();
    components();
    teardown();
    propulsionCycle();
    landscape();
    scrollUI();
    siteAudio();
    ScrollTrigger.refresh();
    // smooth anchor for reduced-motion / cross-browser
    $$('a[href^="#"]').forEach((a) => a.addEventListener("click", (e) => {
      const id = a.getAttribute("href");
      if (id.length > 1) {
        const t = $(id);
        if (t) { e.preventDefault(); t.scrollIntoView({ behavior: prefersReduced ? "auto" : "smooth" }); }
      }
    }));
  }

  window.addEventListener("load", () => runLoader(boot));
})();
