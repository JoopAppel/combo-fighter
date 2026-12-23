/**
 * Renders realistic waving cloth flags (Dutch Tricolor & US Stars and Stripes)
 * onto HTML5 canvases using sinusoidal wave displacement + dynamic specular/shadow folds.
 */
export function startWavingFlags(nlCanvas, usCanvas) {
  let rafId = null;
  let running = true;
  const startTime = performance.now();

  // Pre-render crisp flat source textures offscreen so cloth wave sampling is ultra fast
  const nlSrc = createDutchFlagCanvas(260, 164);
  const usSrc = createUSFlagCanvas(260, 164);

  function renderFlag(targetCanvas, srcCanvas, timeSec, phaseOffset) {
    if (!targetCanvas) return;
    const ctx = targetCanvas.getContext('2d');
    const W = targetCanvas.width;
    const H = targetCanvas.height;
    ctx.clearRect(0, 0, W, H);

    const poleX = 16;
    const flagW = W - 34;
    const flagH = H - 36;
    const topY = 18;

    // Draw flagpole
    const poleGrad = ctx.createLinearGradient(poleX - 4, 0, poleX + 4, 0);
    poleGrad.addColorStop(0, '#6e7685');
    poleGrad.addColorStop(0.45, '#f2f4f8');
    poleGrad.addColorStop(1, '#434954');
    ctx.fillStyle = poleGrad;
    ctx.fillRect(poleX - 3, 10, 6, H - 14);

    // Golden finial knob
    ctx.beginPath();
    ctx.arc(poleX, 11, 6, 0, Math.PI * 2);
    ctx.fillStyle = '#f2b84b';
    ctx.fill();

    // Render flag in vertical strips with progressive cloth wave amplitude
    const slices = 64;
    const srcSliceW = srcCanvas.width / slices;
    const dstSliceW = flagW / slices;

    for (let i = 0; i < slices; i++) {
      const u = i / slices; // 0 at pole, 1 at flying edge
      const amp = (2.2 + u * 11.5);
      const wave1 = Math.sin(u * 5.6 - timeSec * 5.2 + phaseOffset);
      const wave2 = Math.sin(u * 9.5 - timeSec * 7.8 + phaseOffset) * 0.32;
      const dy = (wave1 + wave2) * amp;

      // Lighting fold shade derived from derivative of wave
      const slope = Math.cos(u * 5.6 - timeSec * 5.2 + phaseOffset);
      const x = poleX + 3 + i * dstSliceW;
      const y = topY + dy;

      ctx.drawImage(
        srcCanvas,
        i * srcSliceW, 0, srcSliceW + 0.6, srcCanvas.height,
        x, y, dstSliceW + 0.8, flagH
      );

      // Subtle cloth highlight/shadow crease
      if (slope > 0) {
        ctx.fillStyle = `rgba(255, 255, 255, ${slope * 0.16 * u})`;
      } else {
        ctx.fillStyle = `rgba(0, 0, 0, ${-slope * 0.24 * u})`;
      }
      ctx.fillRect(x, y, dstSliceW + 0.8, flagH);
    }
  }

  function frame(now) {
    if (!running) return;
    const t = (now - startTime) / 1000;
    renderFlag(nlCanvas, nlSrc, t, 0);
    renderFlag(usCanvas, usSrc, t, 1.35);
    rafId = requestAnimationFrame(frame);
  }

  rafId = requestAnimationFrame(frame);

  return {
    stop() {
      running = false;
      if (rafId) cancelAnimationFrame(rafId);
    }
  };
}

function createDutchFlagCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  const band = h / 3;
  // Official Dutch colors: Bright Vermilion, White, Cobalt Blue
  ctx.fillStyle = '#AE1C28';
  ctx.fillRect(0, 0, w, band + 1);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, band, w, band + 1);
  ctx.fillStyle = '#21468B';
  ctx.fillRect(0, band * 2, w, band + 1);
  return c;
}

function createUSFlagCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');

  // 13 stripes
  const stripeH = h / 13;
  for (let i = 0; i < 13; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#B22234' : '#FFFFFF';
    ctx.fillRect(0, i * stripeH, w, stripeH + 0.8);
  }

  // Blue canton (7 stripes tall, 40% width)
  const cantonW = w * 0.42;
  const cantonH = stripeH * 7;
  ctx.fillStyle = '#3C3B6E';
  ctx.fillRect(0, 0, cantonW, cantonH);

  // 50 stars arranged in alternating rows of 6 and 5
  ctx.fillStyle = '#FFFFFF';
  const rows = 9;
  const rowStep = cantonH / (rows + 1);
  for (let r = 0; r < rows; r++) {
    const isSix = r % 2 === 0;
    const count = isSix ? 6 : 5;
    const colStep = cantonW / 7;
    const startX = isSix ? colStep * 0.85 : colStep * 1.35;
    for (let col = 0; col < count; col++) {
      drawStar(ctx, startX + col * colStep * 1.03, rowStep * (r + 1), 3.3);
    }
  }
  return c;
}

function drawStar(ctx, cx, cy, r) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? r : r * 0.42;
    const ang = (Math.PI / 5) * i - Math.PI / 2;
    const x = cx + Math.cos(ang) * rad;
    const y = cy + Math.sin(ang) * rad;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
}
