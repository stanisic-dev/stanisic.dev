// Pure math for scroll-scrubbed frame sequences. No DOM in here, so it is easy to test.

/** Clamp a number into [min, max]. */
export function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

/**
 * How far the reader has scrolled through a pinned section, from 0 to 1.
 *
 * The section is `height` tall and starts at `top` (page coordinates). The scrub runs
 * while the section is pinned, i.e. over `height - viewport` pixels of scroll.
 */
export function scrollProgress(scrollY, top, height, viewport) {
  const distance = height - viewport;
  if (!(distance > 0)) return scrollY >= top ? 1 : 0;
  return clamp((scrollY - top) / distance, 0, 1);
}

/** Map progress 0..1 onto a frame index 0..count-1. Rounds to the nearest frame. */
export function frameForProgress(progress, count) {
  if (!Number.isInteger(count) || count < 1) throw new RangeError('count must be a positive integer');
  if (!Number.isFinite(progress)) return 0;
  return Math.round(clamp(progress, 0, 1) * (count - 1));
}

/**
 * Ease the displayed frame towards the target frame. Returns the new (fractional) position.
 * `smoothing` is the share of the gap closed per animation frame; 1 = jump straight there.
 */
export function approach(current, target, smoothing) {
  const s = clamp(smoothing, 0, 1);
  const next = current + (target - current) * s;
  return Math.abs(target - next) < 0.01 ? target : next;
}

/**
 * Size and offset to draw an image of iw×ih into a box of bw×bh like CSS `object-fit: cover`.
 * Returns { sx, sy, sw, sh } as a crop of the source image.
 */
export function coverCrop(iw, ih, bw, bh) {
  const scale = Math.max(bw / iw, bh / ih);
  const sw = bw / scale;
  const sh = bh / scale;
  return { sx: (iw - sw) / 2, sy: (ih - sh) / 2, sw, sh };
}

/** Build frame URLs from a pattern such as "frames/f-{i}.webp" with zero padding. */
export function frameUrls(pattern, count, pad = 3, start = 1) {
  return Array.from({ length: count }, (_, k) => pattern.replace('{i}', String(k + start).padStart(pad, '0')));
}
