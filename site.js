// stanisic.dev round 7 — shared by every page: theme, header, mobile menu, reveals, counters, copy toast,
// About words and the product switcher on the work page. Small on purpose: the landing loads only this + home.js.
const root = document.documentElement;
const STATIC = root.classList.contains("static");
const RM = root.classList.contains("rm");
const $ = (s, c = document) => c.querySelector(s), $$ = (s, c = document) => [...c.querySelectorAll(s)];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

/* ---------- theme ---------- */
$$("[data-theme-toggle]").forEach((b) => {
  const sync = () => b.setAttribute("aria-label", root.dataset.theme === "light" ? "Switch to dark theme" : "Switch to light theme");
  sync();
  b.addEventListener("click", () => {
    root.dataset.theme = root.dataset.theme === "light" ? "dark" : "light";
    try { localStorage.setItem("st-theme", root.dataset.theme); } catch (e) {}
    $$("[data-theme-toggle]").forEach((x) => x.setAttribute("aria-label", root.dataset.theme === "light" ? "Switch to dark theme" : "Switch to light theme"));
  });
});

/* ---------- header over night stages ---------- */
const top = $("[data-top]"), nights = $$(".night");
function headFrame() {
  if (!top) return;
  top.classList.toggle("scrolled", scrollY > 30);
  let on = false;
  for (const n of nights) { const r = n.getBoundingClientRect(); if (r.top <= 36 && r.bottom > 36) { on = true; break; } }
  top.classList.toggle("on-night", on && scrollY > 30);
  top.classList.toggle("over-night", on);
}

/* ---------- About: words light up while you read ---------- */
const big = $("[data-words]");
let words = [];
if (big) {
  big.innerHTML = big.textContent.trim().split(/\s+/).map((w) => '<span class="w">' + w + "</span>").join(" ");
  words = $$(".w", big);
}
function wordsFrame() {
  if (!words.length) return;
  const r = big.getBoundingClientRect(), vh = innerHeight;
  const p = STATIC || RM ? 1 : clamp((vh * 0.85 - r.top) / (r.height + vh * 0.35));
  const n = Math.round(p * words.length);
  words.forEach((w, k) => w.classList.toggle("lit", k < n));
}

/* ---------- product switcher (work page): the pill of the product on screen is lit ---------- */
const sw = $("[data-sw]");
const swLinks = sw ? $$("a[href^='#']", sw) : [];
const swSecs = swLinks.map((a) => document.getElementById(a.getAttribute("href").slice(1))).filter(Boolean);
function swFrame() {
  if (!sw) return;
  const y = innerHeight * 0.4;
  let cur = -1;
  swSecs.forEach((s, i) => { const r = s.getBoundingClientRect(); if (r.top <= y && r.bottom > y) cur = i; });
  swLinks.forEach((a, i) => { const on = i === cur; a.classList.toggle("on", on); if (on) a.setAttribute("aria-current", "location"); else a.removeAttribute("aria-current"); });
  sw.classList.toggle("stuck", sw.getBoundingClientRect().top <= (top ? top.offsetHeight : 0) + 2);
}

let ticking = false;
function frame() { ticking = false; headFrame(); wordsFrame(); swFrame(); }
function req() { if (!ticking) { ticking = true; requestAnimationFrame(frame); } }
addEventListener("scroll", req, { passive: true });
addEventListener("resize", req);
frame();

/* ---------- mobile menu: in-page drawer, focus kept inside, Esc closes ---------- */
const mb = $("[data-menu]"), dr = $("#drawer");
if (mb && dr) {
  const panel = $(".dr-panel", dr);
  let last = null;
  const focusables = () => $$("a[href], button:not([disabled])", panel);
  const close = (back = true) => {
    if (dr.hidden) return;
    dr.classList.remove("open"); mb.setAttribute("aria-expanded", "false"); root.classList.remove("dr-lock");
    const done = () => { dr.hidden = true; };
    if (RM) done(); else setTimeout(done, 260);
    if (back && last) last.focus();
  };
  const open = () => {
    last = document.activeElement; dr.hidden = false; root.classList.add("dr-lock");
    mb.setAttribute("aria-expanded", "true");
    requestAnimationFrame(() => { dr.classList.add("open"); const f = focusables(); if (f[0]) f[0].focus(); });
  };
  mb.addEventListener("click", () => (dr.hidden ? open() : close()));
  $$("[data-close]", dr).forEach((b) => b.addEventListener("click", () => close()));
  $$("a[href]", panel).forEach((a) => a.addEventListener("click", () => close(false)));
  dr.addEventListener("keydown", (e) => {
    if (e.key === "Escape") { e.preventDefault(); close(); return; }
    if (e.key !== "Tab") return;
    const f = focusables(); if (!f.length) return;
    const a = f[0], z = f[f.length - 1];
    if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); }
    else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
  });
  matchMedia("(min-width: 981px)").addEventListener("change", (m) => { if (m.matches) close(false); });
  window.__menu = { open, close, get isOpen() { return !dr.hidden; } };
}

/* ---------- reveals + counters ---------- */
function count(dt) {
  const to = +dt.dataset.count, pre = dt.dataset.pre || "", post = dt.dataset.post || "", dec = +(dt.dataset.dec || 0);
  const out = dt.querySelector(".nv") || dt;
  const fmt = (v) => pre + v.toFixed(dec) + post;
  if (RM || STATIC || !to) { out.textContent = fmt(to); return; }
  const t0 = performance.now(), D = 1300;
  const step = (now) => { const k = clamp((now - t0) / D), e = 1 - Math.pow(1 - k, 4); out.textContent = fmt(dec ? to * e : Math.round(to * e)); if (k < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}
const io = new IntersectionObserver((es) => es.forEach((e) => {
  if (!e.isIntersecting) return;
  e.target.classList.add("in");
  const dt = e.target.querySelector("dt[data-count]"); if (dt) count(dt);
  io.unobserve(e.target);
}), { rootMargin: "0px 0px -10% 0px" });
$$(".rv").forEach((el) => { const sib = [...el.parentElement.children].filter((c) => c.classList.contains("rv")); el.style.transitionDelay = (Math.max(0, sib.indexOf(el)) % 5) * 0.07 + "s"; io.observe(el); });
const ioC = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); ioC.unobserve(e.target); } }), { threshold: 0.25 });
$$(".contact").forEach((el) => ioC.observe(el));

/* ---------- toast + copy ---------- */
const toast = $(".toast"); let tt;
function say(msg) { if (!toast) return; toast.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>' + msg; toast.hidden = false; clearTimeout(tt); tt = setTimeout(() => (toast.hidden = true), 2400); }
$$("[data-copy]").forEach((b) => b.addEventListener("click", async () => {
  try { await navigator.clipboard.writeText(b.dataset.copy); say("Email copied"); }
  catch (e) { say("Copy failed. The address is " + b.dataset.copy); }
}));

export { say };
