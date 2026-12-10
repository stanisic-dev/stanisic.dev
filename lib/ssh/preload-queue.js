// Decide in which order to fetch frames, and fetch them with a concurrency limit.
//
// Loading frames 1, 2, 3 … in order means a reader who scrolls fast sees a frozen hero until the
// queue catches up. Instead we load coarse to fine: first, last, middle, then the middles of every
// gap. After a handful of requests every part of the scroll already has a frame close by, and the
// sequence sharpens while the reader looks at the first screen.

/** Coarse-to-fine load order for `count` frames. Every index appears exactly once. */
export function preloadOrder(count) {
  if (!Number.isInteger(count) || count < 1) return [];
  const order = [0];
  if (count === 1) return order;
  order.push(count - 1);
  const seen = new Set(order);
  let gaps = [[0, count - 1]];
  while (gaps.length) {
    const next = [];
    for (const [a, b] of gaps) {
      if (b - a < 2) continue;
      const m = (a + b) >> 1;
      if (!seen.has(m)) { seen.add(m); order.push(m); }
      next.push([a, m], [m, b]);
    }
    gaps = next;
  }
  return order;
}

/** Index of the loaded frame closest to `index` (ties go to the earlier frame), or -1 if none. */
export function nearestLoaded(index, loaded) {
  if (loaded[index]) return index;
  for (let d = 1; d < loaded.length; d++) {
    if (index - d >= 0 && loaded[index - d]) return index - d;
    if (index + d < loaded.length && loaded[index + d]) return index + d;
  }
  return -1;
}

/**
 * A small loader queue. `load(index)` must return a promise. Requests run `concurrency` at a time
 * in the given order; `prioritize(index)` moves one frame to the front (used when the reader jumps).
 */
export class PreloadQueue {
  constructor(order, load, { concurrency = 4, onLoad = () => {}, onError = () => {} } = {}) {
    this.pending = [...order];
    this.load = load;
    this.concurrency = Math.max(1, concurrency);
    this.onLoad = onLoad;
    this.onError = onError;
    this.active = 0;
    this.done = new Set();
    this.stopped = false;
  }

  prioritize(index) {
    const at = this.pending.indexOf(index);
    if (at > 0) { this.pending.splice(at, 1); this.pending.unshift(index); }
  }

  start() {
    this.stopped = false;
    while (this.active < this.concurrency && this.pending.length) this.#next();
    return this;
  }

  stop() { this.stopped = true; }

  get finished() { return this.pending.length === 0 && this.active === 0; }

  #next() {
    if (this.stopped) return;
    const index = this.pending.shift();
    if (index === undefined) return;
    this.active++;
    Promise.resolve()
      .then(() => this.load(index))
      .then((value) => { this.done.add(index); this.onLoad(index, value); },
            (err) => this.onError(index, err))
      .finally(() => {
        this.active--;
        if (this.pending.length) this.#next();
      });
  }
}
