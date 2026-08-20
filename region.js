// region.js
// Pure, framework-free helper functions for working with a rectangular mask
// region drawn by the user on top of a video. Extracted into its own file
// (no DOM / browser APIs) so it can be unit tested with plain Node.js.

/**
 * Normalize a rectangle so that width/height are always positive,
 * regardless of which corner the user started dragging from.
 * @param {{x:number,y:number,w:number,h:number}} rect
 * @returns {{x:number,y:number,w:number,h:number}}
 */
function normalizeRect(rect) {
  let { x, y, w, h } = rect;
  if (w < 0) {
    x = x + w;
    w = -w;
  }
  if (h < 0) {
    y = y + h;
    h = -h;
  }
  return { x, y, w, h };
}

/**
 * Clamp a rectangle so it fully fits inside a bounding box (e.g. the video
 * frame). Prevents out-of-bounds canvas reads/writes.
 * @param {{x:number,y:number,w:number,h:number}} rect
 * @param {number} boundsW
 * @param {number} boundsH
 * @returns {{x:number,y:number,w:number,h:number}}
 */
function clampRectToBounds(rect, boundsW, boundsH) {
  const r = normalizeRect(rect);
  const right = r.x + r.w;
  const bottom = r.y + r.h;

  const x = Math.max(0, Math.min(r.x, boundsW));
  const y = Math.max(0, Math.min(r.y, boundsH));
  const clampedRight = Math.max(0, Math.min(right, boundsW));
  const clampedBottom = Math.max(0, Math.min(bottom, boundsH));

  const w = Math.max(0, clampedRight - x);
  const h = Math.max(0, clampedBottom - y);
  return { x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h) };
}

/**
 * Scale a rectangle drawn in "displayed" (CSS pixel) coordinates into the
 * underlying video's native pixel coordinates. Needed because the <video>
 * element is usually displayed at a different size than its intrinsic
 * resolution.
 * @param {{x:number,y:number,w:number,h:number}} rect - rect in display coords
 * @param {number} displayW
 * @param {number} displayH
 * @param {number} nativeW
 * @param {number} nativeH
 * @returns {{x:number,y:number,w:number,h:number}}
 */
function scaleRectToNative(rect, displayW, displayH, nativeW, nativeH) {
  if (displayW <= 0 || displayH <= 0) {
    throw new Error('displayW and displayH must be positive');
  }
  const sx = nativeW / displayW;
  const sy = nativeH / displayH;
  const r = normalizeRect(rect);
  return {
    x: r.x * sx,
    y: r.y * sy,
    w: r.w * sx,
    h: r.h * sy,
  };
}

/**
 * Compute the pixel size to use for a "mosaic" / pixelation effect given a
 * region size and a desired number of blocks across the shorter side.
 * Ensures a sane minimum/maximum so tiny or huge regions still look right.
 * @param {number} regionW
 * @param {number} regionH
 * @param {number} intensity - 1 (fine) .. 10 (chunky), default-ish scale
 * @returns {number} pixel block size in source pixels (>= 2)
 */
function computePixelBlockSize(regionW, regionH, intensity) {
  const shortSide = Math.max(1, Math.min(regionW, regionH));
  const clampedIntensity = Math.max(1, Math.min(10, intensity || 1));
  // Higher intensity -> fewer, larger blocks.
  const blocks = Math.max(2, Math.floor(shortSide / (2 + clampedIntensity * 2)));
  const blockSize = Math.max(2, Math.floor(shortSide / blocks));
  return blockSize;
}

/**
 * Check whether two rectangles intersect (axis-aligned).
 * @param {{x:number,y:number,w:number,h:number}} a
 * @param {{x:number,y:number,w:number,h:number}} b
 * @returns {boolean}
 */
function rectsIntersect(a, b) {
  const ra = normalizeRect(a);
  const rb = normalizeRect(b);
  return (
    ra.x < rb.x + rb.w &&
    ra.x + ra.w > rb.x &&
    ra.y < rb.y + rb.h &&
    ra.y + ra.h > rb.y
  );
}

/**
 * Returns true if the rect has a usable (non-zero) area.
 * @param {{x:number,y:number,w:number,h:number}} rect
 * @returns {boolean}
 */
function isValidRegion(rect) {
  const r = normalizeRect(rect);
  return r.w >= 2 && r.h >= 2;
}

// Support both CommonJS (Node test runner) and plain <script> browser usage.
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    normalizeRect,
    clampRectToBounds,
    scaleRectToNative,
    computePixelBlockSize,
    rectsIntersect,
    isValidRegion,
  };
}
