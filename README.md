# VidMask

A free, no-upload, fully in-browser tool that lets you draw one precise rectangle
over a video's watermark and blur/pixelate/crop just that region for the whole
video, then export the result. No account, no server round trip, no paid APIs.

**Live app (once merged to `main`):** https://nabhyaraj-sonagara-vibe.github.io/vidmask/

## The problem

People generating AI video (e.g. with Grok) often want to remove the platform's
watermark. Based on a real complaint from
[r/grok](https://www.reddit.com/r/grok/comments/1v5lo4n/how_can_i_remove_grok_watermark/):
existing "free" watermark removers either blur the *entire* frame (leaving ugly,
distracting blotches everywhere) or are paid, mobile-only, or require stitching
together multiple tools (ffmpeg + ComfyUI, etc.) just to mask one fixed corner
of a video.

VidMask does one thing: you draw a single rectangle over the watermark, pick an
effect (pixelate, blur, or solid black), and it applies that effect to *only*
that region, for every frame, then lets you download the result. Nothing ever
leaves your browser tab.

## How it works

1. Pick a local video file (drag & drop or file picker) — it's loaded with
   `URL.createObjectURL`, never uploaded anywhere.
2. Drag a rectangle on top of the video preview.
3. Choose an effect (pixelate / blur / solid black box) and intensity.
4. Hit **Export**. VidMask plays the video while continuously drawing each
   frame onto a `<canvas>`, applying the chosen effect only inside your
   rectangle (via `canvas.filter` for blur, or manual downscale/upscale via a
   temporary canvas for pixelation). The canvas is captured live with
   `canvas.captureStream()` + `MediaRecorder`, producing a downloadable
   `.webm` file.

## Run it locally

No build step, no dependencies. From the repo root:

```bash
python3 -m http.server
```

Then open `http://localhost:8000` in your browser. (Or just open
`index.html` directly via `file://` — it works standalone too, though some
browsers restrict `<video>`/canvas features over `file://`, so a local server
is recommended.)

## Run the smoke tests

```bash
node --test test/smoke.test.js
```

This checks the core pure helper functions in `region.js` (rectangle
normalization, clamping, coordinate scaling, pixel-block sizing, intersection)
plus basic structural sanity checks on `index.html`.

## Why I built this

Watermark removal for AI-generated video is a real, recurring ask (see the
Reddit thread above) and every "solution" I could find was either paywalled,
required installing a desktop pipeline, or nuked the whole frame with blur
instead of targeting just the logo. A precise, single-rectangle, purely
client-side tool felt like it was missing — so here it is, in plain HTML/CSS/JS
with zero build tooling and zero server.

## Tech stack

- Plain HTML5 + CSS + vanilla JavaScript (no framework, no bundler, no npm
  install required)
- `<video>` + `<canvas>` for frame-by-frame rendering
- `canvas.captureStream()` + `MediaRecorder` for re-encoding to `.webm`
- Deployed via GitHub Pages using a standard
  `actions/configure-pages` + `actions/upload-pages-artifact` +
  `actions/deploy-pages` workflow

## License

MIT — see [LICENSE](./LICENSE).
