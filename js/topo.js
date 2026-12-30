/* ==========================================================================
   TOPOGRAPHY BACKGROUND ENGINE. You shouldn't need to edit this file.

   Draws slowly shifting contour lines (like a map) on a canvas behind the
   whole site. The cursor raises a soft "hill" that the lines flow around,
   and Topo.pulse(x, y) sends a ripple outward (used by the Enter button).
   Tweak the look in the TUNING block just below.
   ========================================================================== */
(() => {
  "use strict";
  const cv = document.getElementById("topo");
  if (!cv) return;
  const ctx = cv.getContext("2d");
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- TUNING ---------- */
  const T = {
    lineColor: "217,163,91",    // r,g,b of the contour lines (amber)
    waterColor: "127,162,188",  // r,g,b of the lowest lines, drawn like shoreline (steel blue)
    waterBelow: -0.45,          // lines below this height are drawn in the water color
    levelStep: 0.1,             // gap between contour lines (smaller = more lines)
    indexEvery: 5,              // every Nth line is a slightly brighter "index" line
    scale: 1.7,                 // terrain size (bigger = more hills on screen)
    driftSpeed: 0.055,          // how fast the terrain slowly changes (was 0.12)
    hillSize: 0.22,             // size of the cursor hill (fraction of screen)
    hillHeight: 0.28,           // height of the cursor hill: how much the lines react to your mouse (was 0.5)
    hillFollow: 0.04            // how quickly the hill catches up to the cursor (was 0.08; lower = lazier)
  };

  /* ---------- improved Perlin noise (3D: x, y, time) ---------- */
  const P = new Uint8Array(512);
  (() => {
    const p = Array.from({ length: 256 }, (_, i) => i);
    let s = 1337;
    const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 255; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; }
    for (let i = 0; i < 512; i++) P[i] = p[i & 255];
  })();
  const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
  const lerp = (a, b, t) => a + t * (b - a);
  function grad(h, x, y, z) {
    h &= 15;
    const u = h < 8 ? x : y;
    const v = h < 4 ? y : (h === 12 || h === 14 ? x : z);
    return ((h & 1) ? -u : u) + ((h & 2) ? -v : v);
  }
  function noise(x, y, z) {
    const X = Math.floor(x) & 255, Y = Math.floor(y) & 255, Z = Math.floor(z) & 255;
    x -= Math.floor(x); y -= Math.floor(y); z -= Math.floor(z);
    const u = fade(x), v = fade(y), w = fade(z);
    const A = P[X] + Y, AA = P[A] + Z, AB = P[A + 1] + Z, B = P[X + 1] + Y, BA = P[B] + Z, BB = P[B + 1] + Z;
    return lerp(
      lerp(lerp(grad(P[AA], x, y, z), grad(P[BA], x - 1, y, z), u), lerp(grad(P[AB], x, y - 1, z), grad(P[BB], x - 1, y - 1, z), u), v),
      lerp(lerp(grad(P[AA + 1], x, y, z - 1), grad(P[BA + 1], x - 1, y, z - 1), u), lerp(grad(P[AB + 1], x, y - 1, z - 1), grad(P[BB + 1], x - 1, y - 1, z - 1), u), v),
      w);
  }

  /* ---------- state ---------- */
  let W = 0, H = 0, dpr = 1, cell = 16, cols = 0, rows = 0, field = null;
  const st = { I: 1, target: 1, tau: 0.6, t: Math.random() * 50, bx: 0, by: 0, mx: 0, my: 0, pulses: [], last: 0, inited: false,
    reveal: 1, revealStart: 0, revealDur: 0 }; // reveal < 1 = lines still "plotting" outward from the center

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 1.5); // thin lines stay crisp, and it's lighter on laptops
    W = window.innerWidth; H = window.innerHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cell = Math.max(13, Math.round(Math.max(W, H) / 110));
    cols = Math.ceil(W / cell) + 1; rows = Math.ceil(H / cell) + 1;
    field = new Float32Array((cols + 1) * (rows + 1));
    if (!st.inited) { st.mx = st.bx = W * 0.5; st.my = st.by = H * 0.58; st.inited = true; }
    if (reduce) draw();
  }

  /* ---------- the height of the terrain at a point ---------- */
  function height(x, y, pulseList) {
    const s = T.scale / Math.min(W, H);
    const t = st.t;
    let f = (noise(x * s, y * s, t)
      + 0.5 * noise(x * s * 2 + 17.3, y * s * 2 + 9.1, t * 1.3)
      + 0.25 * noise(x * s * 4 + 5.2, y * s * 4 + 31.7, t * 1.7)) * 0.8;
    // cursor hill
    const sig = Math.max(150, Math.min(W, H) * T.hillSize);
    const dx = x - st.bx, dy = y - st.by;
    f += T.hillHeight * (0.35 + 0.65 * st.I) * Math.exp(-(dx * dx + dy * dy) / (2 * sig * sig));
    // ripples
    for (let k = 0; k < pulseList.length; k++) {
      const p = pulseList[k];
      const w = (Math.hypot(x - p.x, y - p.y) - p.age * p.speed) / (70 + p.age * 80);
      f += p.amp * Math.exp(-w * w) * (1 - p.age / p.dur);
    }
    return f;
  }

  /* ---------- marching squares ---------- */
  // corners: a = top-left, b = top-right, c = bottom-right, d = bottom-left
  // edges:   0 = top, 1 = right, 2 = bottom, 3 = left
  const SEG = [
    [], [[3, 2]], [[2, 1]], [[3, 1]], [[0, 1]], [[0, 1], [3, 2]], [[0, 2]], [[3, 0]],
    [[3, 0]], [[0, 2]], [[3, 0], [2, 1]], [[0, 1]], [[3, 1]], [[2, 1]], [[3, 2]], []
  ];

  function draw() {
    ctx.clearRect(0, 0, W, H);
    const stride = cols + 1;
    let min = Infinity, max = -Infinity;
    for (let j = 0; j <= rows; j++) {
      for (let i = 0; i <= cols; i++) {
        const v = height(i * cell, j * cell, st.pulses);
        field[j * stride + i] = v;
        if (v < min) min = v;
        if (v > max) max = v;
      }
    }
    const step = T.levelStep;
    const aBase = 0.05 + 0.16 * st.I;
    const aIdx = 0.1 + 0.3 * st.I;
    ctx.lineCap = "round";
    const clipping = st.reveal < 1;
    if (clipping) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(W / 2, H / 2, Math.max(1, st.reveal * Math.hypot(W, H) * 0.55), 0, Math.PI * 2);
      ctx.clip();
    }

    for (let L = Math.ceil(min / step) * step; L <= max; L += step) {
      const idx = Math.round(L / step) % T.indexEvery === 0;
      ctx.beginPath();
      for (let j = 0; j < rows; j++) {
        const y0 = j * cell, y1 = y0 + cell;
        for (let i = 0; i < cols; i++) {
          const x0 = i * cell, x1 = x0 + cell;
          const a = field[j * stride + i], b = field[j * stride + i + 1];
          const c = field[(j + 1) * stride + i + 1], d = field[(j + 1) * stride + i];
          const cs = (a > L ? 8 : 0) | (b > L ? 4 : 0) | (c > L ? 2 : 0) | (d > L ? 1 : 0);
          if (cs === 0 || cs === 15) continue;
          const segs = SEG[cs];
          for (let k = 0; k < segs.length; k++) {
            let px = 0, py = 0;
            for (let e = 0; e < 2; e++) {
              const edge = segs[k][e];
              let x, y;
              if (edge === 0) { x = x0 + cell * ((L - a) / (b - a)); y = y0; }
              else if (edge === 1) { x = x1; y = y0 + cell * ((L - b) / (c - b)); }
              else if (edge === 2) { x = x0 + cell * ((L - d) / (c - d)); y = y1; }
              else { x = x0; y = y0 + cell * ((L - a) / (d - a)); }
              if (e === 0) { px = x; py = y; } else { ctx.moveTo(px, py); ctx.lineTo(x, y); }
            }
          }
        }
      }
      const water = L < T.waterBelow;
      ctx.lineWidth = idx ? 1.3 : 0.75;
      ctx.strokeStyle = `rgba(${water ? T.waterColor : T.lineColor},${idx ? aIdx : aBase})`;
      ctx.stroke();
    }
    if (clipping) ctx.restore();
  }

  /* ---------- animation loop ---------- */
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - st.last) / 1000 || 0.016);
    if (st.I < 0.6 && st.last && dt < 0.032) return; // calmer pages run at ~30fps to save battery
    st.last = now;

    st.I += (st.target - st.I) * (1 - Math.exp(-dt / st.tau));
    const boost = st.pulses.length ? 2.5 : 1; // the terrain stirs a little faster while the Enter ripple passes
    st.t += dt * (0.35 + 0.65 * st.I) * T.driftSpeed * boost;
    st.bx += (st.mx - st.bx) * T.hillFollow;
    st.by += (st.my - st.by) * T.hillFollow;
    if (st.reveal < 1) {
      const p = Math.min(1, (now - st.revealStart) / (st.revealDur * 1000));
      st.reveal = 1 - Math.pow(1 - p, 3); // ease out
    }
    for (let k = st.pulses.length - 1; k >= 0; k--) {
      st.pulses[k].age += dt;
      if (st.pulses[k].age > st.pulses[k].dur) st.pulses.splice(k, 1);
    }
    draw();
  }

  /* ---------- public controls ---------- */
  window.Topo = {
    /** 0 = faint (inner pages), 1 = full strength (splash). tau = seconds to ease. */
    setIntensity(v, tau = 0.6) {
      st.target = v; st.tau = Math.max(0.05, tau);
      if (reduce) { st.I = v; draw(); }
    },
    /** Send a ripple outward from a screen point. */
    pulse(x, y) {
      if (reduce) return;
      st.pulses.push({ x, y, age: 0, dur: 1.9, speed: Math.max(W, H) * 0.85, amp: 1.1 });
    },
    /** Redraw the map outward from the center, like a plotter. */
    drawIn(seconds = 2.4) {
      if (reduce) return;
      st.reveal = 0; st.revealStart = performance.now(); st.revealDur = seconds;
    },
    /** Terrain height at a screen point (for the elevation readout). */
    sample(x, y) { return height(x, y, st.pulses); }
  };

  window.addEventListener("pointermove", (e) => { st.mx = e.clientX; st.my = e.clientY; }, { passive: true });
  let rt = 0;
  window.addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(resize, 120); });
  resize();
  if (reduce) draw(); else requestAnimationFrame(frame);
})();
