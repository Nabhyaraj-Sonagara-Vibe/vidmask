// app.js
// Wires up the DOM, canvas drawing loop, rectangle selection, and export.
// Uses the pure helpers from region.js (loaded as a preceding <script> tag,
// exposed as globals in the browser: normalizeRect, clampRectToBounds, etc.)

(function () {
  'use strict';

  const fileInput = document.getElementById('fileInput');
  const dropZone = document.getElementById('dropZone');
  const editor = document.getElementById('editor');
  const video = document.getElementById('video');
  const overlay = document.getElementById('overlay');
  const effectSelect = document.getElementById('effectSelect');
  const intensityInput = document.getElementById('intensity');
  const playPauseBtn = document.getElementById('playPauseBtn');
  const clearRectBtn = document.getElementById('clearRectBtn');
  const rectInfo = document.getElementById('rectInfo');
  const exportBtn = document.getElementById('exportBtn');
  const exportStatus = document.getElementById('exportStatus');
  const downloadLink = document.getElementById('downloadLink');

  // Offscreen canvas used both for live preview rendering and for export.
  const renderCanvas = document.createElement('canvas');
  const renderCtx = renderCanvas.getContext('2d');

  let selectionRect = null; // in overlay/display coordinates
  let dragging = false;
  let dragStart = null;
  let rafId = null;

  // ---------- File loading ----------

  dropZone.addEventListener('dragover', (e) => e.preventDefault());
  dropZone.addEventListener('drop', (e) => {
    e.preventDefault();
    const file = e.dataTransfer.files && e.dataTransfer.files[0];
    if (file) loadFile(file);
  });

  fileInput.addEventListener('change', () => {
    const file = fileInput.files && fileInput.files[0];
    if (file) loadFile(file);
  });

  function loadFile(file) {
    const url = URL.createObjectURL(file);
    video.src = url;
    editor.classList.remove('hidden');
    video.addEventListener(
      'loadedmetadata',
      () => {
        renderCanvas.width = video.videoWidth;
        renderCanvas.height = video.videoHeight;
        resizeOverlay();
        startPreviewLoop();
      },
      { once: true }
    );
  }

  function resizeOverlay() {
    const rect = video.getBoundingClientRect();
    overlay.width = rect.width;
    overlay.height = rect.height;
  }
  window.addEventListener('resize', resizeOverlay);

  // ---------- Rectangle selection (mouse) ----------

  overlay.addEventListener('mousedown', (e) => {
    const p = getOverlayPoint(e);
    dragging = true;
    dragStart = p;
    selectionRect = { x: p.x, y: p.y, w: 0, h: 0 };
  });

  overlay.addEventListener('mousemove', (e) => {
    if (!dragging) return;
    const p = getOverlayPoint(e);
    selectionRect = {
      x: dragStart.x,
      y: dragStart.y,
      w: p.x - dragStart.x,
      h: p.y - dragStart.y,
    };
  });

  window.addEventListener('mouseup', () => {
    if (!dragging) return;
    dragging = false;
    if (selectionRect) {
      selectionRect = normalizeRect(selectionRect);
      if (isValidRegion(selectionRect)) {
        rectInfo.textContent = `Region: ${selectionRect.w}×${selectionRect.h}px (display coords)`;
        exportBtn.disabled = false;
      } else {
        selectionRect = null;
        exportBtn.disabled = true;
      }
    }
  });

  clearRectBtn.addEventListener('click', () => {
    selectionRect = null;
    exportBtn.disabled = true;
    rectInfo.textContent = 'Draw a rectangle on the video above.';
  });

  function getOverlayPoint(e) {
    const bounds = overlay.getBoundingClientRect();
    return { x: e.clientX - bounds.left, y: e.clientY - bounds.top };
  }

  // ---------- Playback ----------

  playPauseBtn.addEventListener('click', () => {
    if (video.paused) video.play();
    else video.pause();
  });

  // ---------- Effect application ----------

  /**
   * Applies the chosen effect to the given rect region of the canvas, in
   * native (canvas pixel) coordinates. Mutates ctx in place.
   */
  function applyEffectToRegion(ctx, canvasEl, nativeRect, effect, intensity) {
    const r = clampRectToBounds(nativeRect, canvasEl.width, canvasEl.height);
    if (!isValidRegion(r)) return;

    if (effect === 'black') {
      ctx.fillStyle = '#000';
      ctx.fillRect(r.x, r.y, r.w, r.h);
      return;
    }

    if (effect === 'blur') {
      // Redraw just that region with a canvas filter applied.
      const imgData = ctx.getImageData(r.x, r.y, r.w, r.h);
      const tmp = document.createElement('canvas');
      tmp.width = r.w;
      tmp.height = r.h;
      const tmpCtx = tmp.getContext('2d');
      tmpCtx.putImageData(imgData, 0, 0);

      const blurPx = Math.max(2, Math.round((intensity / 10) * Math.min(r.w, r.h) * 0.3));
      ctx.save();
      ctx.filter = `blur(${blurPx}px)`;
      // Draw slightly expanded so blur edges don't show the un-blurred seam.
      ctx.drawImage(tmp, r.x, r.y, r.w, r.h);
      ctx.restore();
      return;
    }

    if (effect === 'pixelate') {
      const blockSize = computePixelBlockSize(r.w, r.h, intensity);
      const smallW = Math.max(1, Math.round(r.w / blockSize));
      const smallH = Math.max(1, Math.round(r.h / blockSize));

      const tmp = document.createElement('canvas');
      tmp.width = smallW;
      tmp.height = smallH;
      const tmpCtx = tmp.getContext('2d');
      tmpCtx.drawImage(canvasEl, r.x, r.y, r.w, r.h, 0, 0, smallW, smallH);

      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(tmp, 0, 0, smallW, smallH, r.x, r.y, r.w, r.h);
      ctx.restore();
      return;
    }
  }

  function currentNativeRect() {
    if (!selectionRect) return null;
    const displayW = overlay.width;
    const displayH = overlay.height;
    if (!displayW || !displayH) return null;
    return scaleRectToNative(
      selectionRect,
      displayW,
      displayH,
      renderCanvas.width,
      renderCanvas.height
    );
  }

  function drawFrame() {
    renderCtx.drawImage(video, 0, 0, renderCanvas.width, renderCanvas.height);
    const nativeRect = currentNativeRect();
    if (nativeRect) {
      applyEffectToRegion(
        renderCtx,
        renderCanvas,
        nativeRect,
        effectSelect.value,
        Number(intensityInput.value)
      );
    }
  }

  function drawOverlayBox() {
    const octx = overlay.getContext('2d');
    octx.clearRect(0, 0, overlay.width, overlay.height);
    if (selectionRect) {
      octx.strokeStyle = '#6c8cff';
      octx.lineWidth = 2;
      octx.setLineDash([6, 4]);
      octx.strokeRect(selectionRect.x, selectionRect.y, selectionRect.w, selectionRect.h);
    }
  }

  function startPreviewLoop() {
    if (rafId) cancelAnimationFrame(rafId);
    function loop() {
      if (video.readyState >= 2) {
        drawFrame();
      }
      drawOverlayBox();
      rafId = requestAnimationFrame(loop);
    }
    loop();
  }

  // ---------- Export ----------

  exportBtn.addEventListener('click', async () => {
    if (!selectionRect) return;
    exportBtn.disabled = true;
    exportStatus.textContent = 'Recording… play through the whole video.';
    downloadLink.classList.add('hidden');

    const stream = renderCanvas.captureStream(30);
    const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
      ? 'video/webm;codecs=vp9'
      : 'video/webm';
    const recorder = new MediaRecorder(stream, { mimeType });
    const chunks = [];

    recorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) chunks.push(e.data);
    };

    recorder.onstop = () => {
      const blob = new Blob(chunks, { type: mimeType });
      const url = URL.createObjectURL(blob);
      downloadLink.href = url;
      downloadLink.classList.remove('hidden');
      exportStatus.textContent = 'Done! Click "Download processed video".';
      exportBtn.disabled = false;
    };

    video.currentTime = 0;
    await video.play();
    recorder.start();

    video.addEventListener(
      'ended',
      () => {
        recorder.stop();
        video.pause();
      },
      { once: true }
    );
  });
})();
