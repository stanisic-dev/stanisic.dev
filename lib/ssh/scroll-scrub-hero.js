// ScrollScrubHero: a canvas that plays an image sequence as you scroll. No WebGL, no three.js.
import { approach, clamp, coverCrop, frameForProgress, frameUrls, scrollProgress } from './frame-math.js';
import { PreloadQueue, nearestLoaded, preloadOrder } from './preload-queue.js';

export * from './frame-math.js';
export * from './preload-queue.js';

const toList = (f) => (Array.isArray(f) ? f : f ? frameUrls(f.pattern, f.count, f.pad, f.start) : null);

export class ScrollScrubHero {
  /**
   * @param {object} o
   * @param {HTMLCanvasElement} o.canvas        where frames are drawn
   * @param {string[]|{pattern:string,count:number,pad?:number,start?:number}} o.frames  desktop frames
   * @param {string[]|object} [o.mobileFrames]  lighter set for small screens
   * @param {string} [o.mobileQuery]            media query that selects the mobile set
   * @param {string} [o.poster]                 still image for reduced motion (defaults to the first frame)
   * @param {HTMLElement} [o.section]           tall pinned section that drives page-scroll progress
   * @param {HTMLElement} [o.scroller]          OR an element with its own scrollbar (e.g. a card)
   * @param {number} [o.smoothing=0.22]         share of the gap closed per animation frame
   * @param {number} [o.concurrency=4]          parallel image requests
   * @param {(p:number, frame:number)=>void} [o.onProgress]
   */
  constructor(o) {
    this.o = { smoothing: 0.22, concurrency: 4, mobileQuery: '(max-width: 760px)', ...o };
    this.canvas = o.canvas;
    this.ctx = this.canvas.getContext('2d');
    this.pos = 0;
    this.target = 0;
    this.raf = 0;
    this.images = [];
    this.loaded = [];
    this.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const mobile = o.mobileFrames && matchMedia(this.o.mobileQuery).matches;
    this.urls = toList(mobile ? o.mobileFrames : o.frames);
    if (!this.urls || !this.urls.length) throw new Error('ScrollScrubHero: no frames');
    this.canvas.dataset.frameSet = mobile ? 'mobile' : 'desktop';

    this.resize = this.resize.bind(this);
    this.onScroll = this.onScroll.bind(this);
    this.tick = this.tick.bind(this);
    this.ro = new ResizeObserver(this.resize);
    this.ro.observe(this.canvas);

    if (this.reduced) { this.showPoster(); return; }

    this.loaded = new Array(this.urls.length).fill(false);
    this.queue = new PreloadQueue(preloadOrder(this.urls.length), (i) => this.loadFrame(i), {
      concurrency: this.o.concurrency,
      onLoad: (i) => { if (Math.round(this.pos) === i || this.drawn === -1) this.draw(); },
    }).start();

    this.drawn = -1;
    const target = this.o.scroller || window;
    target.addEventListener('scroll', this.onScroll, { passive: true });
    this.onScroll();
  }

  loadFrame(i) {
    const img = new Image();
    img.decoding = 'async';
    img.src = this.urls[i];
    this.images[i] = img;
    return (img.decode ? img.decode() : new Promise((r, j) => { img.onload = r; img.onerror = j; }))
      .then(() => { this.loaded[i] = true; });
  }

  progress() {
    const s = this.o.scroller;
    if (s) {
      const d = s.scrollHeight - s.clientHeight;
      return d > 0 ? clamp(s.scrollTop / d, 0, 1) : 0;
    }
    const sec = this.o.section || this.canvas.closest('[data-scrub]') || this.canvas.parentElement;
    const top = sec.getBoundingClientRect().top + window.scrollY;
    return scrollProgress(window.scrollY, top, sec.offsetHeight, window.innerHeight);
  }

  onScroll() {
    const p = this.progress();
    this.target = frameForProgress(p, this.urls.length);
    if (!this.loaded[this.target]) this.queue.prioritize(this.target);
    if (this.o.onProgress) this.o.onProgress(p, this.target);
    if (!this.raf) this.raf = requestAnimationFrame(this.tick);
  }

  tick() {
    this.raf = 0;
    this.pos = approach(this.pos, this.target, this.o.smoothing);
    this.draw();
    if (this.pos !== this.target) this.raf = requestAnimationFrame(this.tick);
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.round(this.canvas.clientWidth * dpr);
    const h = Math.round(this.canvas.clientHeight * dpr);
    if (w && h && (this.canvas.width !== w || this.canvas.height !== h)) {
      this.canvas.width = w;
      this.canvas.height = h;
      this.drawn = -1;
    }
    this.reduced ? this.showPoster() : this.draw();
  }

  draw() {
    const i = nearestLoaded(Math.round(this.pos), this.loaded);
    if (i < 0 || (i === this.drawn && this.canvas.dataset.frame == i)) return;
    this.paint(this.images[i]);
    this.drawn = i;
    this.canvas.dataset.frame = String(i);
  }

  paint(img) {
    const { width: bw, height: bh } = this.canvas;
    if (!bw || !bh || !img.naturalWidth) return;
    const c = coverCrop(img.naturalWidth, img.naturalHeight, bw, bh);
    this.ctx.drawImage(img, c.sx, c.sy, c.sw, c.sh, 0, 0, bw, bh);
  }

  showPoster() {
    if (!this.posterImg) {
      this.posterImg = new Image();
      this.posterImg.src = this.o.poster || this.urls[0];
      this.posterImg.decode().then(() => this.paint(this.posterImg)).catch(() => {});
      this.canvas.dataset.frame = 'poster';
    } else if (this.posterImg.complete) this.paint(this.posterImg);
  }

  destroy() {
    cancelAnimationFrame(this.raf);
    (this.o.scroller || window).removeEventListener('scroll', this.onScroll);
    this.ro.disconnect();
    if (this.queue) this.queue.stop();
  }
}
