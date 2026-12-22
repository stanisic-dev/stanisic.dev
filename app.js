// stanisic.dev — page choreography. Everything that moves with scroll reads one rAF loop.
import "./site.js";
import { removeMargin, expectedValue, kellyStake } from "./lib/index.js";

const root = document.documentElement;
const STATIC = root.classList.contains("static");
const RM = root.classList.contains("rm");
const $ = (s, c = document) => c.querySelector(s), $$ = (s, c = document) => [...c.querySelectorAll(s)];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const sm = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

/* ---------- hero WebGL: load after first paint ---------- */
if (!STATIC && document.querySelector(".hx:not(.hx-lite)")) {
  const go = () => import("./hero.js").catch(() => { root.classList.add("no-gl", "static"); });
  if ("requestIdleCallback" in window) requestIdleCallback(go, { timeout: 600 }); else setTimeout(go, 200);
}

/* ---------- hero layers ---------- */
const hx = $(".hx"), layers = $$(".hx-l"), worlds = $$(".hx-w"), rail = $$(".hx-rail li");
// last stage index = the outro (intro 0, one stage per product, outro last)
const LAST = layers.reduce((m, L) => Math.max(m, +L.dataset.s || 0), 0) || 5;
function heroStage() {
  const r = hx.getBoundingClientRect(), span = hx.offsetHeight - innerHeight;
  return Math.min(LAST, clamp(-r.top / Math.max(1, span)) * LAST * 1.07);
}
const lastV = new Map();
function setStyle(el, k, v) { const key = el; let m = lastV.get(key); if (!m) lastV.set(key, (m = {})); if (m[k] !== v) { m[k] = v; el.style[k] = v; } }
function heroFrame() {
  const s = heroStage();
  hx.style.setProperty("--hx", (s / LAST).toFixed(4));
  layers.forEach((L) => {
    const i = +L.dataset.s;
    let vin, vout;
    if (i === 0) { vin = 1; vout = sm(0.3, 0.56, s); }
    else if (i === LAST) { vin = sm(LAST - 0.2, LAST - 0.03, s); vout = 0; }
    else { vin = sm(i - 0.16, i + 0.02, s); vout = sm(i + 0.4, i + 0.56, s); }
    const v = vin * (1 - vout);
    setStyle(L, "opacity", v.toFixed(3));
    L.classList.toggle("on", v > 0.05);
    const y = (1 - vin) * 46 - vout * 60;
    const copy = L.querySelector(".hx-copy") || (i === 0 ? null : L.firstElementChild);
    const tgt = copy || L;
    if (i !== 0) setStyle(tgt, "transform", "translate3d(0," + y.toFixed(1) + "px,0)");
    else setStyle(L, "transform", "translate3d(0," + (-vout * 80).toFixed(1) + "px,0) scale(" + (1 - vout * 0.06).toFixed(3) + ")");
    if (i >= 1 && i <= LAST - 1 && v > 0.01) {
      const lt = clamp((s - (i - 0.16)) / 0.72);
      const a = L.querySelector(".hc-a"), b = L.querySelector(".hc-b");
      if (a) setStyle(a, "transform", "perspective(1200px) translate3d(" + ((1 - lt) * 90 - 30).toFixed(1) + "px," + ((0.5 - lt) * 70).toFixed(1) + "px,0) rotateY(" + ((1 - lt) * -22 + 4).toFixed(2) + "deg) rotateX(" + ((0.5 - lt) * 10).toFixed(2) + "deg) scale(" + (0.9 + lt * 0.12).toFixed(3) + ")");
      if (b) setStyle(b, "transform", "perspective(1200px) translate3d(" + ((1 - lt) * -60 + 20).toFixed(1) + "px," + ((0.5 - lt) * 140).toFixed(1) + "px,0) rotateY(" + ((1 - lt) * 18 - 4).toFixed(2) + "deg) rotateZ(" + ((0.5 - lt) * -6).toFixed(2) + "deg)");
    }
  });
  worlds.forEach((W) => {
    const i = +W.dataset.w;
    const v = sm(i - 0.52, i - 0.08, s) * (1 - sm(i + 0.45, i + 0.7, s));
    const lt = clamp((s - (i - 0.52)) / 1.2);
    setStyle(W, "opacity", (v * 0.62).toFixed(3));
    setStyle(W, "transform", "scale(" + (1.14 - lt * 0.12).toFixed(4) + ")");
  });
  const cur = Math.min(LAST - 1, Math.floor(s + 0.4));
  rail.forEach((li, k) => li.classList.toggle("on", k === cur));
}

/* ---------- scroll progress for [data-p] ---------- */
const pEls = $$("[data-p]");
function pFrame() {
  const vh = innerHeight;
  for (const el of pEls) {
    const r = el.getBoundingClientRect();
    if (r.bottom < -vh || r.top > vh * 2) continue;
    let p;
    if (el.classList.contains("pj-title")) p = clamp(-r.top / Math.max(1, r.height - vh));
    else p = clamp((vh - r.top) / (vh + r.height));
    el.style.setProperty("--p", p.toFixed(4));
    el.style.setProperty("--pl", clamp(p * 2.6).toFixed(4));
  }
}

let ticking = false;
function frame() { ticking = false; if (!STATIC && hx) heroFrame(); pFrame(); }
function req() { if (!ticking) { ticking = true; requestAnimationFrame(frame); } }
addEventListener("scroll", req, { passive: true });
addEventListener("resize", req);
frame();

/* ---------- fair-odds calculator (the real library) ---------- */
const calc = $("[data-calc]");
if (calc) {
  let method = "shin";
  const num = (id) => Number(String(document.getElementById(id).value).replace(",", "."));
  const out = document.getElementById("calc-out");
  const render = () => {
    try {
      const r = removeMargin([0, 1, 2].map((i) => num("r" + i)), method);
      r.odds.forEach((o, i) => { document.getElementById("f" + i).textContent = o.toFixed(3); document.getElementById("b" + i).style.flexGrow = String(r.probabilities[i]); });
      out.textContent = "bookmaker margin " + (r.margin * 100).toFixed(2) + " %";
      const odds = [0, 1, 2].map((i) => num("r" + i));
      cmpB.innerHTML = METHODS.map(([m, label]) => { const q = removeMargin(odds, m); return '<tr' + (m === method ? ' class="on"' : '') + '><th scope="row">' + label + '</th>' + q.odds.map((o) => '<td>' + o.toFixed(3) + '</td>').join("") + '</tr>'; }).join("");
      fairP = r.probabilities; renderEv();
    } catch (e) { [0, 1, 2].forEach((i) => (document.getElementById("f" + i).textContent = "–")); out.textContent = "enter decimal odds above 1"; cmpB.innerHTML = ""; fairP = null; renderEv(); }
  };
  const METHODS = [["shin", "Shin"], ["power", "Power"], ["additive", "Additive"], ["multiplicative", "Multiplicative"]];
  const cmpB = document.getElementById("cmp-b");
  let fairP = null, outcome = 0;
  const pct = (v) => (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(v * 100).toFixed(1) + " %";
  const renderEv = () => {
    const ev = document.getElementById("ev-ev"), ed = document.getElementById("ev-ed"), k = document.getElementById("ev-k");
    try {
      const o = num("ev-o"), p = fairP[outcome];
      const e = expectedValue(o, p), st = kellyStake(o, p, { fraction: 0.25 });
      ev.textContent = pct(e); ed.textContent = (1 / p).toFixed(3);
      k.textContent = st > 0 ? (st * 100).toFixed(2) + " %" : "no bet";
      ev.dataset.s = e > 0 ? "pos" : "neg";
    } catch (err) { ev.textContent = ed.textContent = k.textContent = "–"; }
  };
  $$(".ev .seg button", calc).forEach((b) => b.addEventListener("click", () => { outcome = +b.dataset.o; $$(".ev .seg button", calc).forEach((x) => x.setAttribute("aria-checked", String(x === b))); renderEv(); }));
  document.getElementById("ev-o").addEventListener("input", renderEv);
  $$("input", calc).forEach((i) => i.addEventListener("input", render));
  $$(".calc-foot .seg button", calc).forEach((b) => b.addEventListener("click", () => { method = b.dataset.m; $$(".calc-foot .seg button", calc).forEach((x) => x.setAttribute("aria-checked", String(x === b))); render(); }));
  render();
}

/* ---------- calibration chart: real output of market-calibration (12 bins, 9,279 matches) ---------- */
const CAL = {"market":{"p":[0.0619,0.1316,0.2143,0.2862,0.3739,0.4558,0.5398,0.6211,0.7062,0.7852,0.8661,0.9264],"f":[0.0404,0.1271,0.2129,0.2847,0.3809,0.4547,0.5443,0.6141,0.7323,0.7909,0.8824,1.0],"n":[520,2463,5684,9040,3145,2507,1872,1288,736,440,136,6],"ece":0.004},"dc":{"p":[0.0606,0.1326,0.2165,0.2846,0.3737,0.457,0.5395,0.6217,0.7037,0.7834,0.8651,0.9331],"f":[0.0796,0.1423,0.2305,0.2845,0.3722,0.4429,0.5069,0.6221,0.705,0.7575,0.8558,0.7778],"n":[427,2094,6478,8338,3442,2730,1963,1257,661,334,104,9],"ece":0.0086},"elo":{"p":[0.062,0.1301,0.2156,0.2826,0.3725,0.4566,0.5388,0.6232,0.7051,0.7879,0.8628,0.9356],"f":[0.0731,0.1506,0.2315,0.284,0.3765,0.4505,0.5039,0.5985,0.6683,0.741,0.7849,1.0],"n":[616,2583,5645,8644,3185,2668,1800,1228,802,471,186,9],"ece":0.0126}};
const cal = $("[data-cal]");
if (cal) {
  const svg = $("svg", cal), NS = "http://www.w3.org/2000/svg";
  const X0 = 46, Y0 = 290, W = 354, H = 270, MAX = 0.95;
  const x = (v) => X0 + (v / MAX) * W, y = (v) => Y0 - (Math.min(v, 1) / 1) * H;
  const el = (t, a) => { const n = document.createElementNS(NS, t); for (const k in a) n.setAttribute(k, a[k]); svg.appendChild(n); return n; };
  for (let g = 0; g <= 0.9001; g += 0.1) {
    el("line", { class: "grid", x1: x(g), x2: x(g), y1: Y0, y2: Y0 - H });
    el("line", { class: "grid", x1: X0, x2: X0 + W, y1: y(g), y2: y(g) });
    if (Math.round(g * 10) % 2 === 0) { el("text", { x: x(g), y: Y0 + 18, "text-anchor": g === 0 ? "start" : "middle" }).textContent = Math.round(g * 100) + "%"; el("text", { x: X0 - 8, y: y(g) + 4, "text-anchor": "end" }).textContent = Math.round(g * 100) + "%"; }
  }
  el("line", { class: "ax", x1: X0, x2: X0 + W, y1: Y0, y2: Y0 });
  el("line", { class: "ax", x1: X0, x2: X0, y1: Y0, y2: Y0 - H });
  el("line", { class: "diag", x1: x(0), y1: y(0), x2: x(MAX), y2: y(MAX) });
  el("text", { x: X0 + W, y: Y0 - 6, "text-anchor": "end" }).textContent = "forecast probability";
  el("text", { x: X0 + 6, y: Y0 - H + 12 }).textContent = "how often it happened";
  const COL = { market: "var(--hot)", dc: "#a07bff", elo: "#2fbfae" };
  const NAME = { market: "Closing market", dc: "Dixon-Coles", elo: "Elo" };
  const tip = el("text", { class: "tip", x: X0 + W, y: Y0 - H - 2, "text-anchor": "end" });
  const series = {};
  for (const k of ["elo", "dc", "market"]) {
    const d = CAL[k], keep = d.n.map((n, i) => n >= 30 ? i : -1).filter((i) => i >= 0);
    const path = el("path", { class: "ser", d: keep.map((i, j) => (j ? "L" : "M") + x(d.p[i]).toFixed(1) + " " + y(d.f[i]).toFixed(1)).join(" "), stroke: COL[k], pathLength: 1 });
    const dots = keep.map((i) => { const c = el("circle", { class: "dot", cx: x(d.p[i]), cy: y(d.f[i]), r: 4, fill: COL[k] }); const msg = NAME[k] + ": said " + Math.round(d.p[i] * 100) + "%, happened " + Math.round(d.f[i] * 100) + "% (" + d.n[i].toLocaleString("en") + ")"; c.addEventListener("pointerenter", () => (tip.textContent = msg)); c.addEventListener("pointerleave", () => (tip.textContent = "")); return c; });
    series[k] = { path, dots };
  }
  let shown = new Set(["market"]);
  const draw = () => { for (const k in series) { const on = shown.has(k); series[k].path.classList.toggle("on", on); series[k].path.style.opacity = on ? 1 : 0; series[k].dots.forEach((c) => c.classList.toggle("on", on)); } $$(".cal-ece div", cal).forEach((d) => d.classList.toggle("on", shown.has(d.dataset.k))); };
  const tabs = $$(".cal-tabs button", cal);
  const pick = (b) => {
    const was = new Set(shown);
    shown = new Set(["market"]); if (b.dataset.k !== "market") shown.add(b.dataset.k);
    // replay the draw-in for lines that just appeared
    for (const k in series) if (shown.has(k) && !was.has(k)) { const p = series[k].path; p.classList.remove("on"); void p.getBoundingClientRect(); }
    tabs.forEach((x2) => x2.setAttribute("aria-checked", String(x2 === b))); draw();
  };
  // auto-cycle Market only → + Dixon-Coles → + Elo while in view; hover pauses, a click hands control to the reader
  let auto = !RM && !STATIC, held = false, inView = false, cyc = 0, timer = 0;
  const step = () => { if (!auto || held || !inView) return; cyc = (cyc + 1) % tabs.length; pick(tabs[cyc]); };
  const run = () => { clearInterval(timer); if (auto && inView) timer = setInterval(step, 3000); };
  tabs.forEach((b, i) => b.addEventListener("click", () => { auto = false; clearInterval(timer); cal.classList.remove("cycling"); cyc = i; pick(b); }));
  cal.addEventListener("pointerenter", () => { held = true; cal.classList.add("held"); });
  cal.addEventListener("pointerleave", () => { held = false; cal.classList.remove("held"); });
  cal.addEventListener("focusin", () => { held = true; });
  cal.addEventListener("focusout", () => { held = false; });
  if (auto) cal.classList.add("cycling");
  let first = true;
  const ioCal = new IntersectionObserver((es) => { inView = es[0].isIntersecting; if (inView && first) { first = false; draw(); } run(); }, { threshold: 0.3 });
  ioCal.observe(cal);
  window.__cal = { get auto() { return auto; }, get k() { return [...shown].join("+"); } };
  if (STATIC) draw();
}
/* ---------- scroll-scrub-hero: the real module, scrubbed by the card's own scrollbar ---------- */
const sshEl = $("[data-ssh]");
if (sshEl) {
  const box = $(".ssh-box", sshEl), fr = $(".ssh-f", sshEl), bar = $(".ssh-bar i", sshEl);
  // frames load only when the reader reaches for the box (poster until then), so the landing stays light
  let started = false;
  const start = async () => {
    if (started) return; started = true;
    try {
      const { ScrollScrubHero } = await import("./lib/ssh/scroll-scrub-hero.js");
      window.__ssh = new ScrollScrubHero({ canvas: $("canvas", sshEl), scroller: box, frames: { pattern: "img/ssh/{i}.webp", count: 36 }, poster: "img/ssh/poster.webp", concurrency: 3, smoothing: 0.3,
        onProgress: (p, f) => { fr.textContent = "frame " + (f + 1) + " / 36"; bar.style.width = (p * 100).toFixed(1) + "%"; if (p > 0.02) sshEl.classList.add("used"); } });
    } catch (e) { sshEl.classList.add("ssh-off"); }
  };
  ["pointerenter", "touchstart", "focusin", "wheel", "scroll"].forEach((ev) => box.addEventListener(ev, start, { passive: true, once: true }));
  if (RM) start();
}
window.__app = { heroStage };
