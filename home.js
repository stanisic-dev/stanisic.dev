// stanisic.dev round 7 — landing hero. A 2D canvas particle sphere draws on every device right after first paint
// (≈ 1 KB of work, no library). Only a desktop with a real GPU then loads the WebGL sphere (three.js) when the
// browser is idle; phones and tablets never download it.
import "./site.js";

const root = document.documentElement;
const RM = root.classList.contains("rm");
const hx = document.querySelector(".hx-lite");
const lite = hx && hx.querySelector(".hx-lite-c");

/* ---------- 2D sphere (all devices) ---------- */
if (lite) {
  const ctx = lite.getContext("2d");
  const small = matchMedia("(max-width: 760px)").matches;
  const N = small ? 520 : 900;
  const P = new Float32Array(N * 4); // x, y, z, size seed
  const GA = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < N; i++) {
    const y = 1 - (2 * (i + 0.5)) / N, r = Math.sqrt(1 - y * y), a = i * GA;
    const s = i % 9 === 0 ? 0.55 + ((i * 37) % 100) / 220 : 1; // a few particles float inside the shell
    P[i * 4] = Math.cos(a) * r * s; P[i * 4 + 1] = y * s; P[i * 4 + 2] = Math.sin(a) * r * s; P[i * 4 + 3] = ((i * 7919) % 1000) / 1000;
  }
  let W = 0, H = 0, DPR = 1, cx = 0, cy = 0, R = 0, alpha = 1;
  const size = () => {
    DPR = Math.min(2, devicePixelRatio || 1);
    W = lite.clientWidth; H = lite.clientHeight;
    lite.width = Math.round(W * DPR); lite.height = Math.round(H * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    if (W >= 900) { cx = W * 0.72; cy = H * 0.52; R = Math.min(W * 0.2, H * 0.3); alpha = 1; }
    else { cx = W * 0.7; cy = H * 0.24; R = Math.min(W * 0.36, H * 0.2); alpha = 0.75; }
  };
  const light = () => root.dataset.theme === "light";
  let t0 = performance.now(), vis = true, raf = 0;
  const draw = (now) => {
    const t = (now - t0) / 1000;
    ctx.clearRect(0, 0, W, H);
    const ry = t * 0.22, rx = -0.32 + Math.sin(t * 0.3) * 0.08, cyY = Math.cos(ry), syY = Math.sin(ry), cxX = Math.cos(rx), sxX = Math.sin(rx);
    const breathe = 1 + Math.sin(t * 0.9) * 0.025;
    for (let i = 0; i < N; i++) {
      let x = P[i * 4], y = P[i * 4 + 1], z = P[i * 4 + 2];
      const x1 = x * cyY + z * syY, z1 = -x * syY + z * cyY;
      const y1 = y * cxX - z1 * sxX, z2 = y * sxX + z1 * cxX;
      const d = (z2 + 1.4) / 2.4; // 0 back … 1 front
      const k = R * breathe * (0.92 + d * 0.16);
      const px = cx + x1 * k, py = cy + y1 * k;
      const s = (0.6 + P[i * 4 + 3] * 0.9) * (0.5 + d * 1.1);
      // ember palette: deep orange at the back, warm cream at the front
      const g = Math.round(106 + d * 104), b = Math.round(43 + d * 118);
      ctx.fillStyle = "rgba(255," + g + "," + b + "," + (alpha * (0.18 + d * 0.72)).toFixed(3) + ")";
      ctx.fillRect(px - s / 2, py - s / 2, s, s);
    }
    if (!RM && vis && !document.hidden) raf = requestAnimationFrame(draw);
  };
  const start = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(draw); };
  size();
  new ResizeObserver(() => { size(); if (RM) start(); }).observe(lite);
  new IntersectionObserver((e) => { vis = e[0].isIntersecting; if (vis) start(); }, { rootMargin: "80px" }).observe(hx);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) start(); });
  // first frame after the first paint, so the sphere never delays the headline
  requestAnimationFrame(() => setTimeout(start, 0));
  window.__lite = { N, light };
}

/* ---------- WebGL sphere: desktop with a capable GPU only, loaded when idle ---------- */
function capable() {
  const q = new URLSearchParams(location.search);
  if (q.get("gl") === "1") return true;
  if (q.get("gl") === "0" || RM) return false;
  if (!matchMedia("(min-width: 1100px) and (hover: hover) and (pointer: fine)").matches) return false;
  if ((navigator.deviceMemory || 8) < 4 || (navigator.hardwareConcurrency || 8) < 4) return false;
  const c = navigator.connection; if (c && (c.saveData || /(^|-)2g$/.test(c.effectiveType || ""))) return false;
  try {
    const g = document.createElement("canvas").getContext("webgl");
    if (!g) return false;
    const ext = g.getExtension("WEBGL_debug_renderer_info");
    const r = ext ? String(g.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : "";
    if (/swiftshader|llvmpipe|software|basic render/i.test(r)) return false;
    const lose = g.getExtension("WEBGL_lose_context"); if (lose) lose.loseContext();
  } catch (e) { return false; }
  return true;
}
if (hx && capable()) {
  const go = () => import("./hero.js").catch(() => root.classList.add("no-gl"));
  const later = () => ("requestIdleCallback" in window ? requestIdleCallback(go, { timeout: 2500 }) : setTimeout(go, 800));
  if (document.readyState === "complete") later(); else addEventListener("load", later, { once: true });
  addEventListener("hero-gl", () => hx.classList.add("gl-ready"), { once: true });
}
window.__home = { capable };
