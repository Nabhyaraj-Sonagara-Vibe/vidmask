// test/smoke.test.js
// Lightweight smoke test using Node's built-in test runner (no deps).
// Run with: node --test test/smoke.test.js

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const {
  normalizeRect,
  clampRectToBounds,
  scaleRectToNative,
  computePixelBlockSize,
  rectsIntersect,
  isValidRegion,
} = require('../region.js');

const root = path.join(__dirname, '..');

test('index.html exists and contains expected structure', () => {
  const htmlPath = path.join(root, 'index.html');
  assert.ok(fs.existsSync(htmlPath), 'index.html should exist');
  const html = fs.readFileSync(htmlPath, 'utf8');
  assert.match(html, /<video id="video"/);
  assert.match(html, /<canvas id="overlay"/);
  assert.match(html, /<script src="region\.js">/);
  assert.match(html, /<script src="app\.js">/);
});

test('app.js and style.css exist', () => {
  assert.ok(fs.existsSync(path.join(root, 'app.js')));
  assert.ok(fs.existsSync(path.join(root, 'style.css')));
});

test('normalizeRect flips negative width/height into positive form', () => {
  const r = normalizeRect({ x: 100, y: 100, w: -40, h: -20 });
  assert.deepEqual(r, { x: 60, y: 80, w: 40, h: 20 });
});

test('normalizeRect leaves already-positive rects unchanged', () => {
  const r = normalizeRect({ x: 5, y: 5, w: 10, h: 10 });
  assert.deepEqual(r, { x: 5, y: 5, w: 10, h: 10 });
});

test('clampRectToBounds clips a rect that overflows the frame', () => {
  const r = clampRectToBounds({ x: 90, y: 90, w: 50, h: 50 }, 100, 100);
  assert.equal(r.x, 90);
  assert.equal(r.y, 90);
  assert.equal(r.w, 10);
  assert.equal(r.h, 10);
});

test('clampRectToBounds handles negative origin', () => {
  const r = clampRectToBounds({ x: -20, y: -20, w: 50, h: 50 }, 100, 100);
  assert.equal(r.x, 0);
  assert.equal(r.y, 0);
  assert.equal(r.w, 30);
  assert.equal(r.h, 30);
});

test('scaleRectToNative scales a rect from display size to native video size', () => {
  // Displayed at 400x225 (half of 800x450 native), rect drawn at (100,50,40,20)
  const r = scaleRectToNative({ x: 100, y: 50, w: 40, h: 20 }, 400, 225, 800, 450);
  assert.equal(r.x, 200);
  assert.equal(r.y, 100);
  assert.equal(r.w, 80);
  assert.equal(r.h, 40);
});

test('scaleRectToNative throws on zero display dimensions', () => {
  assert.throws(() => scaleRectToNative({ x: 0, y: 0, w: 10, h: 10 }, 0, 100, 800, 450));
});

test('computePixelBlockSize returns larger blocks for higher intensity', () => {
  const low = computePixelBlockSize(200, 200, 1);
  const high = computePixelBlockSize(200, 200, 10);
  assert.ok(high >= low, `expected high intensity block (${high}) >= low (${low})`);
  assert.ok(low >= 2);
});

test('rectsIntersect detects overlap and non-overlap correctly', () => {
  assert.equal(rectsIntersect({ x: 0, y: 0, w: 10, h: 10 }, { x: 5, y: 5, w: 10, h: 10 }), true);
  assert.equal(rectsIntersect({ x: 0, y: 0, w: 10, h: 10 }, { x: 20, y: 20, w: 10, h: 10 }), false);
});

test('isValidRegion rejects tiny/degenerate rectangles', () => {
  assert.equal(isValidRegion({ x: 0, y: 0, w: 0, h: 0 }), false);
  assert.equal(isValidRegion({ x: 0, y: 0, w: 1, h: 1 }), false);
  assert.equal(isValidRegion({ x: 0, y: 0, w: 5, h: 5 }), true);
});
