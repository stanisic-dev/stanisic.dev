// stanisic.dev — hero: one particle field that flies through four worlds.
// Shapes are built once on the CPU (deterministic PRNG), the morph + fly-through runs in the vertex shader.
import * as THREE from './vendor/three.module.min.js';

const root = document.documentElement;
const canvas = document.querySelector('.hx-gl');
const pin = document.querySelector('.hx');
const mobile = matchMedia('(max-width: 760px)').matches;
// landing: only the intro sphere (no scroll flight), so only one shape is built and fewer particles are drawn
const INTRO = pin.hasAttribute('data-intro-only');
const N = INTRO ? 38000 : mobile ? 26000 : 72000;

// ---------- deterministic random ----------
function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const R = mulberry32(20261207);
const rr = (a, b) => a + (b - a) * R();
const gauss = () => { let u = 0, v = 0; while (!u) u = R(); while (!v) v = R(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };

// ---------- shapes (each returns [x,y,z] for particle i) ----------
function sphere(i) {
  const k = i / N, y = 1 - 2 * k, r = Math.sqrt(1 - y * y), phi = i * Math.PI * (3 - Math.sqrt(5));
  const s = R() < 0.82 ? 2.05 : rr(0.6, 2.0);
  return [Math.cos(phi) * r * s, y * s, Math.sin(phi) * r * s];
}

// Vendreel: a cinema lens seen from the front — barrel rings receding, seven aperture blades, glass glint, light cone.
function lens(i) {
  const u = R();
  if (u < 0.42) { // barrel rings
    const ring = Math.floor(R() * 9), a = R() * Math.PI * 2;
    const rad = 2.45 - ring * 0.13 + gauss() * 0.012, z = -ring * 0.34;
    return [Math.cos(a) * rad, Math.sin(a) * rad, z];
  }
  if (u < 0.62) { // knurled focus ring (ribs)
    const a = Math.floor(R() * 120) / 120 * Math.PI * 2 + gauss() * 0.004, rad = rr(2.55, 2.85);
    return [Math.cos(a) * rad, Math.sin(a) * rad, rr(-0.9, -0.5)];
  }
  if (u < 0.84) { // aperture: 7 blades forming a heptagon opening
    const b = Math.floor(R() * 7), t = R(), a0 = b / 7 * Math.PI * 2 + 0.3;
    const open = 0.78, outer = 2.2;
    const r = open + (outer - open) * Math.sqrt(t);
    const a = a0 + (R() - 0.5) * (Math.PI * 2 / 7) * (0.95 - 0.35 * (1 - t));
    return [Math.cos(a) * r, Math.sin(a) * r, -1.15 + gauss() * 0.02];
  }
  if (u < 0.92) { // glass highlight arc
    const a = rr(2.2, 3.1), rad = rr(1.3, 1.9);
    return [Math.cos(a) * rad, Math.sin(a) * rad, 0.15 + gauss() * 0.03];
  }
  // light cone coming out of the lens toward the viewer
  const a = R() * Math.PI * 2, t = Math.pow(R(), 1.6), rad = 0.6 + t * 2.8;
  return [Math.cos(a) * rad * R(), Math.sin(a) * rad * R(), 0.3 + t * 4.2];
}

// Formion: a candlestick skyline on a reflective grid floor, with a price line.
const CANDLES = (() => { const c = []; let p = 0; for (let k = 0; k < 34; k++) { const o = p; p += gauss() * 0.42 + 0.05; const hi = Math.max(o, p) + Math.abs(gauss()) * 0.25, lo = Math.min(o, p) - Math.abs(gauss()) * 0.25; c.push([o, p, hi, lo]); } const mn = Math.min(...c.map(x => x[3])), mx = Math.max(...c.map(x => x[2])); return c.map(x => x.map(v => (v - mn) / (mx - mn) * 3.2 - 1.2)); })();
function chart(i) {
  const u = R();
  if (u < 0.6) { // candles
    const k = Math.floor(R() * CANDLES.length), [o, c, hi, lo] = CANDLES[k];
    const x = -4.2 + k * (8.4 / (CANDLES.length - 1)), zz = rr(-0.08, 0.08) - 0.6;
    if (R() < 0.8) { const y = rr(Math.min(o, c), Math.max(o, c) + 0.04); return [x + rr(-0.07, 0.07), y, zz]; }
    return [x + gauss() * 0.006, rr(lo, hi), zz];
  }
  if (u < 0.88) { // floor grid
    const gx = Math.round(rr(-6, 6) * 2) / 2, gz = rr(-6, 2.5);
    return R() < 0.5 ? [gx + gauss() * 0.005, -1.75, gz] : [rr(-6, 6), -1.75, Math.round(gz * 2) / 2];
  }
  // price line hovering above the candles
  const t = R(), k = t * (CANDLES.length - 1), k0 = Math.floor(k), f = k - k0;
  const a = CANDLES[k0][1], b = CANDLES[Math.min(k0 + 1, CANDLES.length - 1)][1];
  return [-4.2 + t * 8.4, a + (b - a) * f + 0.55, 0.2 + gauss() * 0.015];
}

// BetGenius: a night stadium — pitch lines, a bowl of stands, four floodlight masts, data grid in the air.
function stadium(i) {
  const u = R(); let x, y, z;
  if (u < 0.22) { // pitch markings
    const W = 3.2, H = 2.05, s = R();
    if (s < 0.5) { const t = rr(-1, 1); if (R() < 0.5) { x = t * W; z = (R() < 0.5 ? -H : H); } else { x = (R() < 0.5 ? -W : W); z = t * H; } }
    else if (s < 0.65) { x = 0; z = rr(-H, H); }
    else if (s < 0.85) { const a = R() * Math.PI * 2; x = Math.cos(a) * 0.55; z = Math.sin(a) * 0.55; }
    else { const side = R() < 0.5 ? -1 : 1, t = R(); if (t < 0.5) { x = side * (W - 0.6); z = rr(-0.9, 0.9); } else { x = side * rr(W - 0.6, W); z = R() < 0.5 ? -0.9 : 0.9; } }
    y = -1.2;
  } else if (u < 0.32) { // grass fill, sparse
    x = rr(-3.2, 3.2); z = rr(-2.05, 2.05); y = -1.22;
  } else if (u < 0.84) { // stands bowl: tiers rising outward
    const a = R() * Math.PI * 2, tier = R(), rx = 4.0 + tier * 1.9, rz = 2.9 + tier * 1.5;
    const ca = Math.cos(a), sa = Math.sin(a);
    const sq = (v) => Math.sign(v) * Math.pow(Math.abs(v), 0.7);
    x = sq(ca) * rx; z = sq(sa) * rz; y = -1.0 + tier * 1.55 + (Math.floor(tier * 14) / 14 - tier) * 0.2;
  } else if (u < 0.92) { // floodlight masts + lamp heads
    const m = Math.floor(R() * 4), sx = m % 2 ? 1 : -1, sz = m < 2 ? 1 : -1;
    if (R() < 0.45) { x = sx * 5.6; z = sz * 4.1; y = rr(-1, 2.6); }
    else { x = sx * 5.6 + rr(-0.45, 0.45); z = sz * 4.1 + gauss() * 0.04; y = 2.7 + rr(-0.18, 0.18); }
  } else { // light beams down to the pitch
    const m = Math.floor(R() * 4), sx = m % 2 ? 1 : -1, sz = m < 2 ? 1 : -1, t = R();
    x = sx * 5.6 * (1 - t) + rr(-1.4, 1.4) * t; z = sz * 4.1 * (1 - t) + rr(-1, 1) * t; y = 2.7 - t * 3.9;
  }
  // tilt the whole stadium toward the viewer
  const ang = 0.5, c = Math.cos(ang), s = Math.sin(ang);
  return [x * 0.82, (y * c - z * s) * 0.82 - 0.2, (y * s + z * c) * 0.82];
}

// OMNIX: a dense neural core, filaments reaching out to server nodes on an orbit.
const NODES = (() => { const n = []; for (let k = 0; k < 42; k++) { const a = k / 42 * Math.PI * 2, rad = rr(3.2, 4.4); n.push([Math.cos(a) * rad, rr(-1.6, 1.6), Math.sin(a) * rad * 0.55]); } return n; })();
function core(i) {
  const u = R();
  if (u < 0.36) { const s = sphere(i); const k = 0.48 + R() * 0.12; return [s[0] * k, s[1] * k, s[2] * k]; }
  if (u < 0.43) { const a = R() * Math.PI * 2, b = Math.acos(rr(-1, 1)), rad = rr(0.2, 0.9); return [Math.sin(b) * Math.cos(a) * rad, Math.cos(b) * rad, Math.sin(b) * Math.sin(a) * rad]; }
  if (u < 0.78) { // filaments: slightly curved paths core -> node
    const n = NODES[Math.floor(R() * NODES.length)], t = R();
    const bend = Math.sin(t * Math.PI) * 0.35;
    return [n[0] * (0.25 + t * 0.75), n[1] * t + bend, n[2] * (0.25 + t * 0.75) + gauss() * 0.008];
  }
  if (u < 0.92) { // server nodes: small racks
    const n = NODES[Math.floor(R() * NODES.length)];
    return [n[0] + rr(-0.09, 0.09), n[1] + rr(-0.22, 0.22), n[2] + rr(-0.06, 0.06)];
  }
  // orbit ring
  const a = R() * Math.PI * 2, rad = 3.8 + gauss() * 0.04;
  return [Math.cos(a) * rad, gauss() * 0.02 - 1.9, Math.sin(a) * rad * 0.55];
}

// Outro: the field opens into a wide starfield behind the text.
function field(i) { return [rr(-9, 9), rr(-5.5, 5.5), rr(-8, -1)]; }

const SHAPES = [sphere, lens, chart, stadium, core, field];

// ---------- geometry ----------
const geo = new THREE.BufferGeometry();
const arrs = SHAPES.map(() => new Float32Array(N * 3));
const seed = new Float32Array(N * 2);
for (let s = 0; s < (INTRO ? 1 : SHAPES.length); s++) for (let i = 0; i < N; i++) { const p = SHAPES[s](i); arrs[s].set(p, i * 3); }
for (let i = 0; i < N; i++) { seed[i * 2] = R(); seed[i * 2 + 1] = R(); }
geo.setAttribute('position', new THREE.BufferAttribute(arrs[0], 3));
for (let s = 1; s < SHAPES.length; s++) geo.setAttribute('p' + s, new THREE.BufferAttribute(arrs[s], 3));
geo.setAttribute('seed', new THREE.BufferAttribute(seed, 2));

// palette per world [a, b]
const PAL = [
  ['#ff6a2b', '#ffd2a1'],   // intro sphere: ember
  ['#ff7a1a', '#ffe2b8'],   // Vendreel: tungsten amber
  ['#22e3d2', '#9b6bff'],   // Formion: teal / violet
  ['#d8ffe9', '#3fe08f'],   // BetGenius: floodlight white / pitch green
  ['#7af0ff', '#e9fbff'],   // OMNIX: cyan core
  ['#ffffff', '#ff9a5a'],   // outro: stars
].map(([a, b]) => [new THREE.Color(a), new THREE.Color(b)]);

const uni = {
  uStage: { value: 0 }, uTime: { value: 0 }, uSize: { value: mobile ? 2.3 : 2.0 }, uPR: { value: 1 },
  uA0: { value: PAL[0][0].clone() }, uA1: { value: PAL[0][1].clone() },
  uB0: { value: PAL[1][0].clone() }, uB1: { value: PAL[1][1].clone() },
  uMouse: { value: new THREE.Vector2() },
  uHit: { value: new THREE.Vector3(99, 99, 0) }, uHitK: { value: 0 }, uMorph: { value: 0 },
};
const vs = `
attribute vec3 p1; attribute vec3 p2; attribute vec3 p3; attribute vec3 p4; attribute vec3 p5; attribute vec2 seed;
uniform float uStage, uTime, uSize, uPR, uHitK, uMorph; uniform vec2 uMouse; uniform vec3 uHit;
uniform vec3 uA0, uA1, uB0, uB1;
varying vec3 vCol; varying float vA;
// intro: the sphere slowly becomes a cube, then a torus, then a sphere again (analytic, no extra buffers)
vec3 intro(vec3 p){
  float r = length(p); vec3 n = p / max(r, 1e-4);
  vec3 cube = n / max(max(abs(n.x), abs(n.y)), abs(n.z)) * r * 0.74;
  float th = atan(n.z, n.x), ph = asin(clamp(n.y, -1.0, 1.0)) * 2.0, s = r / 2.05;
  vec3 tor = vec3((1.45 + 0.62 * cos(ph)) * cos(th), 0.62 * sin(ph), (1.45 + 0.62 * cos(ph)) * sin(th)) * s;
  tor = vec3(tor.x, tor.z * 0.55 + tor.y, tor.z * 0.85 - tor.y * 0.5);
  float c = mod(uMorph, 3.0), f = smoothstep(0.62, 1.0, fract(c)), lag = seed.y * 0.25;
  f = smoothstep(lag, lag + 0.75, f);
  if (c < 1.0) return mix(p, cube, f);
  if (c < 2.0) return mix(cube, tor, f);
  return mix(tor, p, f);
}
vec3 pick(float k){ if(k<0.5) return intro(position); if(k<1.5) return p1; if(k<2.5) return p2; if(k<3.5) return p3; if(k<4.5) return p4; return p5; }
vec3 swirl(vec3 p, float t){ float a = t*6.2831*0.35 + seed.x*6.2831; return vec3(sin(a+p.y*1.3), cos(a*1.1+p.z), sin(a*0.7+p.x*1.7)); }
void main(){
  float k = floor(uStage); float f = uStage - k;
  // hold the formed shape for the first 45 % of each segment, then morph
  float m = clamp((f - 0.45) / 0.55, 0.0, 1.0);
  float lag = seed.y * 0.35;
  float e = smoothstep(lag, lag + 0.65, m);
  vec3 A = pick(k), B = pick(k + 1.0);
  // fly-through: the outgoing shape rushes past the camera, the next one condenses from depth
  vec3 out1 = A * (1.0 + e * 2.6) + vec3(0.0, 0.0, 9.0 * e * e);
  vec3 in1 = B * (1.0 + 0.9 * (1.0 - e)) + swirl(B, uTime) * 0.5 * (1.0 - e) - vec3(0.0, 0.0, 12.0 * (1.0 - e));
  float w = smoothstep(0.12, 0.62, e);
  vec3 p = mix(out1, in1, w);
  // breathing while a world is held
  p += swirl(p, uTime) * (0.018 + 0.5 * sin(e * 3.1416) * 0.12);
  p.xy += uMouse * (0.12 + 0.1 * seed.x) * (p.z + 3.0) * 0.12;
  // hover: particles scatter away from the cursor and spring back when it leaves
  vec3 dh = p - uHit; float dd = length(dh.xy);
  float push = uHitK * exp(-dd * dd / 0.55) * (0.7 + seed.x * 0.9);
  p += normalize(vec3(dh.xy, dh.z * 0.4 + 0.35) + 1e-4) * push * 1.15;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  float dist = -mv.z;
  gl_PointSize = uSize * uPR * (0.6 + seed.x * 0.9) * (7.0 / max(dist, 0.4));
  vec3 cA = mix(uA0, uA1, seed.x * seed.x);
  vec3 cB = mix(uB0, uB1, seed.x * seed.x);
  vCol = mix(cA, cB, w);
  vA = smoothstep(0.2, 1.4, dist) * (1.0 - smoothstep(18.0, 26.0, dist)) * (0.55 + 0.45 * seed.y);
}`;
const fs = `
varying vec3 vCol; varying float vA;
void main(){ vec2 d = gl_PointCoord - 0.5; float r = dot(d, d); if (r > 0.25) discard; float g = exp(-r * 14.0); gl_FragColor = vec4(vCol * (0.65 + g), g * vA); }`;
const mat = new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: fs, uniforms: uni, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
const pts = new THREE.Points(geo, mat);
pts.frustumCulled = false;

const scene = new THREE.Scene();
scene.add(pts);
const cam = new THREE.PerspectiveCamera(50, 1, 0.1, 60);
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: true, powerPreference: 'high-performance' });
} catch (e) { root.classList.add('no-gl'); throw e; }
const PR = Math.min(devicePixelRatio || 1, mobile ? 1.5 : 1.75);
renderer.setPixelRatio(PR);
uni.uPR.value = PR;

function size() {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  renderer.setSize(w, h, false);
  cam.aspect = w / h;
  // keep the shapes framed on tall phone screens
  cam.fov = cam.aspect < 0.8 ? 64 : 50;
  cam.updateProjectionMatrix();
}
new ResizeObserver(size).observe(canvas);
size();

// ---------- scroll -> stage ----------
// The pinned hero is split in 6 equal parts: intro, 4 worlds, outro. Everything else (text, backdrops, cards)
// reads the same number from --hx so the canvas and the HTML never drift apart.
let target = 0, stage = 0, visible = true, last = performance.now();
const mouse = new THREE.Vector2(), mouseT = new THREE.Vector2();
function readScroll() {
  if (INTRO) { target = 0; return; }
  const r = pin.getBoundingClientRect(), span = pin.offsetHeight - innerHeight;
  const p = Math.min(1, Math.max(0, -r.top / Math.max(1, span)));
  target = Math.min(5, p * 5.35); // 0..5, short hold at the end
  root.style.setProperty('--hx', p.toFixed(4));
}
addEventListener('scroll', readScroll, { passive: true });
addEventListener('resize', readScroll);
readScroll();
stage = target;
addEventListener('pointermove', (e) => { mouseT.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight * 2 - 1)); }, { passive: true });
new IntersectionObserver((en) => { visible = en[0].isIntersecting; }, { rootMargin: '100px' }).observe(pin);
const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
const ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), hitW = new THREE.Vector3(), ndc = new THREE.Vector2();
let lastMove = -1e9, hoverK = 0, morphT = 0;
if (fine) addEventListener('pointermove', (e) => { ndc.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight * 2 - 1)); lastMove = performance.now(); }, { passive: true });

// camera choreography per world: [x, y, z, lookY]
const CAM = [[0, 0, 7.4, 0], [0.4, 0.1, 6.6, 0], [0, 0.9, 7.6, 0.2], [0, 2.0, 7.2, -0.3], [0, 0.4, 7.8, 0], [0, 0, 7, 0]];
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (!visible || document.hidden) return;
  stage += (target - stage) * Math.min(1, dt * 5.5);
  if (Math.abs(target - stage) < 1e-4) stage = target;
  uni.uStage.value = Math.min(4.9999, stage);
  uni.uTime.value = now / 1000;
  mouse.lerp(mouseT, Math.min(1, dt * 3)); uni.uMouse.value.copy(mouse);
  const k = Math.min(4, Math.floor(stage)), f = stage - k, m = Math.min(1, Math.max(0, (f - 0.45) / 0.55)), w = m * m * (3 - 2 * m);
  uni.uA0.value.copy(PAL[k][0]); uni.uA1.value.copy(PAL[k][1]);
  uni.uB0.value.copy(PAL[k + 1][0]); uni.uB1.value.copy(PAL[k + 1][1]);
  const a = CAM[k], b = CAM[k + 1];
  // slow dolly while a world is held, plus a gentle orbit
  const hold = Math.min(1, f / 0.45);
  const orbit = (k === 3 ? 0.2 : 0.11) * hold;
  const z = (a[2] - hold * 0.9) * (1 - w) + b[2] * w;
  cam.position.set((a[0] + Math.sin(orbit) * 2.2) * (1 - w) + b[0] * w + mouse.x * 0.25, a[1] * (1 - w) + b[1] * w + mouse.y * 0.15, z);
  cam.lookAt(0, a[3] * (1 - w) + b[3] * w, 0);
  // intro: the sphere sits beside the headline (right on desktop, above it on phones)
  const off = k === 0 ? 1 - w : 0;
  pts.position.set(mobile ? 0 : 2.85 * off, mobile ? 2.95 * off : 0.15 * off, 0);
  pts.scale.setScalar(mobile ? 1 - 0.5 * off : 1);
  pts.rotation.y = k === 0 ? Math.sin(now / 6000) * 0.5 * (1 - w) : k === 4 ? Math.sin(now / 7000) * 0.35 * hold * (1 - w) : 0;
  // morph clock runs only while the intro is on screen; hover only in the intro
  if (k === 0) morphT += dt * (1 - w) * 0.11;
  uni.uMorph.value = morphT;
  const want = fine && k === 0 && now - lastMove < 1400 ? 1 - w : 0;
  hoverK += (want - hoverK) * Math.min(1, dt * (want > hoverK ? 6 : 2.2));
  uni.uHitK.value = hoverK;
  if (hoverK > 0.002) {
    pts.updateMatrixWorld(); ray.setFromCamera(ndc, cam);
    if (ray.ray.intersectPlane(plane, hitW)) { pts.worldToLocal(hitW); uni.uHit.value.lerp(hitW, Math.min(1, dt * 14)); }
  }
  renderer.render(scene, cam);
}
requestAnimationFrame(frame);
root.classList.add('gl-on');
window.dispatchEvent(new Event('hero-gl'));
window.__hero = { get stage() { return stage; }, N };
