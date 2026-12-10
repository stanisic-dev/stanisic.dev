// stanisic.dev round 4: BetGenius lab charts, algorithm walk-through, screen zoom, OMNIX neural core.
const root = document.documentElement;
const RM = root.classList.contains("rm") || matchMedia("(prefers-reduced-motion: reduce)").matches;
const $ = (s, c = document) => c.querySelector(s), $$ = (s, c = document) => [...c.querySelectorAll(s)];
const once = (els, fn, opt = { rootMargin: "0px 0px -12% 0px" }) => {
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { fn(e.target); io.unobserve(e.target); } }), opt);
  els.forEach((el) => io.observe(el));
};

/* ---------- forest plot geometry ---------- */
$$(".fp").forEach((fp) => {
  const lo0 = +fp.dataset.min, hi0 = +fp.dataset.max, X = (v) => (Math.min(hi0, Math.max(lo0, v)) - lo0) / (hi0 - lo0);
  const z = X(0);
  $$("li", fp).forEach((li) => {
    const r = +li.dataset.roi, lo = +li.dataset.lo, hi = +li.dataset.hi;
    const t = $(".fp-t", li);
    t.style.setProperty("--z", (z * 100).toFixed(2) + "%");
    t.style.setProperty("--a", (X(lo) * 100).toFixed(2) + "%");
    t.style.setProperty("--w", ((X(hi) - X(lo)) * 100).toFixed(2) + "%");
    t.style.setProperty("--r", (X(r) * 100).toFixed(2) + "%");
    // bar grows out of the zero line
    const o = X(hi) === X(lo) ? 0 : (z - X(lo)) / (X(hi) - X(lo));
    t.style.setProperty("--o", (Math.min(1, Math.max(0, o)) * 100).toFixed(1) + "%");
    li.classList.add(r >= 0 ? "pos" : "neg");
    if (hi > hi0 || lo < lo0) li.classList.add("clip");
  });
  if (RM) fp.classList.add("in"); else once([fp], (el) => el.classList.add("in"), { threshold: 0.2 });
});

/* ---------- algorithm: light the steps one after another ---------- */
const algo = $("[data-algo]");
if (algo) {
  const steps = $$(".al", algo);
  if (RM) steps.forEach((s) => s.classList.add("lit"));
  else once([$(".algo", algo)], () => steps.forEach((s, k) => setTimeout(() => s.classList.add("lit"), 350 + k * 520)), { threshold: 0.25 });
}

/* ---------- screen zoom: branded modal, focus kept inside, Esc closes ---------- */
const shots = $$("[data-zoom]");
if (shots.length) {
  const zm = document.createElement("div");
  zm.className = "zm"; zm.hidden = true;
  zm.setAttribute("role", "dialog"); zm.setAttribute("aria-modal", "true"); zm.setAttribute("aria-label", "Screen preview");
  zm.innerHTML = '<div class="zm-box"><div class="zm-sc" tabindex="0"><img alt=""></div><p class="zm-cap"></p><button class="zm-x" type="button" aria-label="Close preview"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div>';
  document.body.appendChild(zm);
  const img = $("img", zm), cap = $(".zm-cap", zm), x = $(".zm-x", zm), sc = $(".zm-sc", zm);
  let back = null;
  const close = () => { zm.classList.remove("on"); document.body.style.overflow = ""; setTimeout(() => { zm.hidden = true; img.removeAttribute("src"); }, RM ? 0 : 320); back && back.focus(); };
  shots.forEach((b) => b.addEventListener("click", () => {
    back = b; img.src = b.dataset.zoom; img.alt = $("img", b).alt; cap.textContent = b.dataset.cap || "";
    zm.hidden = false; document.body.style.overflow = "hidden"; sc.scrollTop = 0;
    requestAnimationFrame(() => { zm.classList.add("on"); x.focus(); });
  }));
  x.addEventListener("click", close);
  zm.addEventListener("click", (e) => { if (e.target === zm) close(); });
  zm.addEventListener("keydown", (e) => {
    if (e.key === "Escape") { e.preventDefault(); close(); }
    if (e.key === "Tab") { e.preventDefault(); (document.activeElement === x ? sc : x).focus(); }
  });
}

/* ---------- OMNIX neural core (2D canvas, 60 fps, paused off-screen) ---------- */
const box = $("[data-omx]");
if (box) {
  const cv = $(".omx-cv", box), ctx = cv.getContext("2d"), chips = $$(".omx-loop li", box);
  const mobile = matchMedia("(max-width:760px)").matches;
  let W = 0, DPR = 1, C = {};
  const palette = () => {
    const light = root.dataset.theme === "light";
    C = light
      ? { core: "14,108,128", hot: "216,85,26", ok: "17,131,74", line: "14,108,128", chip: "251,249,244", chipLine: "22,20,15", text: "22,20,15", glowA: 0.28, bg: null }
      : { core: "138,243,255", hot: "255,170,90", ok: "94,240,160", line: "138,243,255", chip: "17,17,23", chipLine: "255,255,255", text: "243,239,232", glowA: 0.55, bg: null };
  };
  palette();
  new MutationObserver(() => { palette(); if (RM) draw(28.8); }).observe(root, { attributes: true, attributeFilter: ["data-theme"] });
  const size = () => {
    const w = cv.clientWidth; if (!w) return;
    DPR = Math.min(devicePixelRatio || 1, mobile ? 1.5 : 2); W = w;
    cv.width = Math.round(w * DPR); cv.height = Math.round(w * DPR);
  };
  // three tilted orbits, one server each
  const rings = [
    { R: 0.28, tilt: 1.12, rot: 0.25, sp: 0.32, ph: 0.4 },
    { R: 0.36, tilt: 1.22, rot: -0.55, sp: -0.22, ph: 2.6 },
    { R: 0.425, tilt: 1.02, rot: 1.25, sp: 0.16, ph: 4.4 },
  ];
  const proj = (rg, th, t) => {
    const a = th + t * rg.sp + rg.ph;
    let x = Math.cos(a) * rg.R, y = Math.sin(a) * rg.R, z = 0;
    const ct = Math.cos(rg.tilt), st = Math.sin(rg.tilt); // tilt around X
    const y2 = y * ct - z * st, z2 = y * st + z * ct;
    const cr = Math.cos(rg.rot), sr = Math.sin(rg.rot); // spin around view axis
    const x3 = x * cr - y2 * sr, y3 = x * sr + y2 * cr;
    const f = 1 / (1 - z2 * 0.42);
    return { x: 0.5 + x3 * f, y: 0.5 + y3 * f, z: z2, f };
  };
  // particles in a shell
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const parts = Array.from({ length: mobile ? 46 : 90 }, () => {
    const u = rnd() * 2 - 1, th = rnd() * Math.PI * 2, r = 0.16 + rnd() * 0.34, s = Math.sqrt(1 - u * u);
    return { x: s * Math.cos(th) * r, y: u * r, z: s * Math.sin(th) * r, sp: 0.04 + rnd() * 0.08, a: rnd() };
  });
  const STEP = 1.5; // seconds per loop stage
  const rr = (x, y, w, h, r) => { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); };
  let lastStage = -1;
  function draw(t) {
    if (!W) size(); if (!W) return;
    const S = W * DPR, P = (v) => v * S;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, S, S);
    const cycle = t / STEP, stage = Math.floor(cycle) % 4, sp = cycle % 1, target = Math.floor(cycle / 4) % 3;
    if (stage !== lastStage) {
      lastStage = stage;
      chips.forEach((c, k) => { c.classList.toggle("on", !RM && k === stage); c.classList.toggle("done", RM || k < stage); });
    }
    // background halo
    const breathe = 0.5 + 0.5 * Math.sin(t * 1.7);
    let g = ctx.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S * 0.5);
    g.addColorStop(0, `rgba(${C.core},${0.18 * C.glowA + 0.06 * breathe})`); g.addColorStop(0.5, `rgba(${C.core},${0.06 * C.glowA})`); g.addColorStop(1, `rgba(${C.core},0)`);
    ctx.fillStyle = g; ctx.fillRect(0, 0, S, S);
    // particles (rotate slowly around Y)
    for (const p of parts) {
      const a = t * p.sp, c = Math.cos(a), s2 = Math.sin(a);
      const x = p.x * c + p.z * s2, z = -p.x * s2 + p.z * c, f = 1 / (1 - z * 0.55);
      const al = (0.25 + 0.5 * (z + 0.5)) * (0.5 + 0.5 * Math.sin(t * 2 + p.a * 9));
      ctx.fillStyle = `rgba(${C.core},${Math.max(0, al * 0.7).toFixed(3)})`;
      ctx.beginPath(); ctx.arc(P(0.5 + x * f), P(0.5 + p.y * f), P(0.0035 * f), 0, 6.283); ctx.fill();
    }
    const nodes = rings.map((rg, i) => ({ ...proj(rg, 0, t), i }));
    const ringPass = (front) => {
      rings.forEach((rg) => {
        const N = 120;
        for (let k = 0; k < N; k += 2) {
          const a = proj(rg, (k / N) * 6.283 - t * rg.sp - rg.ph, t), b = proj(rg, ((k + 1) / N) * 6.283 - t * rg.sp - rg.ph, t);
          if ((a.z >= 0) !== front) continue;
          ctx.strokeStyle = `rgba(${C.line},${(front ? 0.42 : 0.14) + a.z * 0.2})`;
          ctx.lineWidth = P(front ? 0.0028 : 0.0018);
          ctx.beginPath(); ctx.moveTo(P(a.x), P(a.y)); ctx.lineTo(P(b.x), P(b.y)); ctx.stroke();
        }
      });
    };
    const linkPass = (front) => {
      nodes.forEach((n) => {
        if ((n.z >= 0) !== front) return;
        const act = n.i === target;
        ctx.strokeStyle = `rgba(${act && stage === 1 ? C.hot : C.line},${act ? 0.55 : 0.16})`;
        ctx.lineWidth = P(act ? 0.004 : 0.002);
        ctx.beginPath(); ctx.moveTo(P(0.5), P(0.5)); ctx.lineTo(P(n.x), P(n.y)); ctx.stroke();
        // travelling pulses: outward on most stages, inward on verify
        const k = act ? 3 : 1;
        for (let j = 0; j < k; j++) {
          let u = ((t * (act ? 0.9 : 0.35) + j / k + n.i * 0.37) % 1);
          if (act && stage === 3) u = 1 - u;
          const px = 0.5 + (n.x - 0.5) * u, py = 0.5 + (n.y - 0.5) * u;
          const col = act ? (stage === 1 ? C.hot : stage === 3 ? C.ok : C.core) : C.core;
          ctx.fillStyle = `rgba(${col},${act ? 0.95 : 0.55})`;
          ctx.beginPath(); ctx.arc(P(px), P(py), P(act ? 0.008 : 0.005), 0, 6.283); ctx.fill();
        }
      });
    };
    const nodePass = (front) => {
      nodes.forEach((n) => {
        if ((n.z >= 0) !== front) return;
        const act = n.i === target, w = 0.11 * n.f, h = 0.06 * n.f, x = n.x - w / 2, y = n.y - h / 2;
        const dim = front ? 1 : 0.55;
        if (act) { // stage effect on the target node
          const col = stage === 1 ? C.hot : stage === 3 ? C.ok : C.core;
          const rad = stage === 0 ? 0.03 + sp * 0.09 : 0.075 + 0.01 * Math.sin(t * 6);
          ctx.strokeStyle = `rgba(${col},${stage === 0 ? 0.8 * (1 - sp) : 0.75})`; ctx.lineWidth = P(0.004);
          ctx.beginPath(); ctx.arc(P(n.x), P(n.y), P(rad * n.f), 0, stage === 3 ? 6.283 * Math.min(1, sp * 1.6) : 6.283); ctx.stroke();
          const gg = ctx.createRadialGradient(P(n.x), P(n.y), 0, P(n.x), P(n.y), P(0.11 * n.f));
          gg.addColorStop(0, `rgba(${col},${0.35 * C.glowA + 0.1})`); gg.addColorStop(1, `rgba(${col},0)`);
          ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(P(n.x), P(n.y), P(0.11 * n.f), 0, 6.283); ctx.fill();
        }
        rr(P(x), P(y), P(w), P(h), P(0.012 * n.f));
        ctx.fillStyle = `rgba(${C.chip},${0.92 * dim})`; ctx.fill();
        ctx.strokeStyle = `rgba(${act ? C.core : C.chipLine},${act ? 0.9 : 0.22 * dim})`; ctx.lineWidth = P(0.0024); ctx.stroke();
        ctx.strokeStyle = `rgba(${C.text},${0.45 * dim})`; ctx.lineWidth = P(0.0035 * n.f); ctx.lineCap = "round";
        ctx.beginPath(); ctx.moveTo(P(x + w * 0.16), P(y + h * 0.36)); ctx.lineTo(P(x + w * 0.52), P(y + h * 0.36));
        ctx.moveTo(P(x + w * 0.16), P(y + h * 0.66)); ctx.lineTo(P(x + w * 0.4), P(y + h * 0.66)); ctx.stroke();
        const led = act && stage < 2 ? C.hot : C.ok, on = act && stage < 2 ? Math.sin(t * 14) > 0 : true;
        ctx.fillStyle = `rgba(${led},${on ? 1 : 0.25})`;
        ctx.beginPath(); ctx.arc(P(x + w * 0.8), P(y + h * 0.5), P(0.0085 * n.f), 0, 6.283); ctx.fill();
      });
    };
    ringPass(false); linkPass(false); nodePass(false);
    // the core: glow, sphere, latitude arcs
    const cr = 0.085 + 0.006 * breathe;
    g = ctx.createRadialGradient(P(0.5), P(0.5), 0, P(0.5), P(0.5), P(cr * 2.6));
    g.addColorStop(0, `rgba(${C.core},${0.55 * C.glowA + 0.2})`); g.addColorStop(1, `rgba(${C.core},0)`);
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(P(0.5), P(0.5), P(cr * 2.6), 0, 6.283); ctx.fill();
    g = ctx.createRadialGradient(P(0.5 - cr * 0.35), P(0.5 - cr * 0.4), P(cr * 0.1), P(0.5), P(0.5), P(cr));
    if (root.dataset.theme === "light") { g.addColorStop(0, "rgba(120,220,235,1)"); g.addColorStop(0.6, `rgba(${C.core},1)`); g.addColorStop(1, "rgba(8,60,72,1)"); }
    else { g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(0.45, `rgba(${C.core},.95)`); g.addColorStop(1, "rgba(20,90,110,.9)"); }
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(P(0.5), P(0.5), P(cr), 0, 6.283); ctx.fill();
    ctx.save(); ctx.beginPath(); ctx.arc(P(0.5), P(0.5), P(cr), 0, 6.283); ctx.clip();
    ctx.strokeStyle = root.dataset.theme === "light" ? "rgba(255,255,255,.35)" : "rgba(10,40,50,.35)"; ctx.lineWidth = P(0.0022);
    for (let k = 0; k < 5; k++) { // spinning meridians
      const a = t * 0.6 + (k / 5) * Math.PI, rx = Math.abs(Math.cos(a)) * cr;
      ctx.beginPath(); ctx.ellipse(P(0.5), P(0.5), P(rx) + 0.5, P(cr), 0, 0, 6.283); ctx.stroke();
    }
    ctx.restore();
    // processing ring around the core, speeds up while patching
    ctx.strokeStyle = `rgba(${stage === 1 ? C.hot : C.core},.75)`; ctx.lineWidth = P(0.003);
    const sa = t * (stage === 1 ? 4 : 1.4);
    ctx.beginPath(); ctx.arc(P(0.5), P(0.5), P(cr * 1.35), sa, sa + 1.6); ctx.stroke();
    ctx.beginPath(); ctx.arc(P(0.5), P(0.5), P(cr * 1.35), sa + 3.14, sa + 4.2); ctx.stroke();
    ringPass(true); linkPass(true); nodePass(true);
  }
  size(); addEventListener("resize", () => { size(); if (RM) draw(28.8); });
  if (RM) { draw(28.8); }
  else {
    let vis = false, raf = 0, t0 = performance.now();
    const loop = (now) => { draw((now - t0) / 1000); raf = vis && !document.hidden ? requestAnimationFrame(loop) : 0; };
    new IntersectionObserver((es) => { vis = es[0].isIntersecting; if (vis && !raf) raf = requestAnimationFrame(loop); }, { rootMargin: "120px" }).observe(cv);
    document.addEventListener("visibilitychange", () => { if (!document.hidden && vis && !raf) raf = requestAnimationFrame(loop); });
    draw(0.01);
  }
}
