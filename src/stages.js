/**
 * Interactive headers for the project cards, one small canvas each.
 *
 * Every drawing says something about its project and answers the pointer:
 *   path     a compass whose needle turns to wherever you point
 *   daimiel  a voice waveform that gets louder near the pointer
 *   beacon   a lighthouse beam that follows the pointer and lights what it crosses
 *   club     400 dots, one for each of the 400+ members, that wake up as you pass
 *
 * All canvases share one frame loop, and only the ones on screen are drawn.
 */

const TAU = Math.PI * 2;
const lerp = (a, b, k) => a + (b - a) * k;
const turn = (from, to) => ((((to - from) % TAU) + Math.PI * 3) % TAU) - Math.PI;

/** Small deterministic random, so the layout is the same on every visit. */
function seeded(seed) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

function drawPath(g, s) {
  const { w, h, t, dt, ptr } = s;
  const cx = w / 2;
  const cy = h / 2;
  const R = Math.min(w * 0.42, h * 1.02);
  s.angle ??= -Math.PI / 2;
  const goal = ptr.on > 0.05
    ? Math.atan2(ptr.y - cy, ptr.x - cx)
    : -Math.PI / 2 + Math.sin(t * 0.5) * 0.35;
  // A spring rather than an ease: a real needle overshoots before it settles.
  s.spin = ((s.spin ?? 0) + turn(s.angle, goal) * 38 * dt) * Math.exp(-4.2 * dt);
  s.angle += s.spin * dt;

  g.lineCap = 'butt';
  [0.62, 0.8, 1].forEach((k, i) => {
    g.beginPath();
    g.arc(cx, cy, R * k, 0, TAU);
    g.strokeStyle = `rgba(15,95,90,${[0.3, 0.16, 0.12][i]})`;
    g.lineWidth = 1;
    g.stroke();
  });
  for (let i = 0; i < 120; i += 1) {
    const a = (i / 120) * TAU;
    const major = i % 10 === 0;
    const near = Math.max(0, 1 - Math.abs(turn(a, s.angle)) / 0.5);
    const r0 = R * 0.8;
    const len = (major ? 9 : 4) + near * 9;
    g.beginPath();
    g.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    g.lineTo(cx + Math.cos(a) * (r0 + len), cy + Math.sin(a) * (r0 + len));
    g.strokeStyle = `rgba(12,92,86,${(major ? 0.42 : 0.2) + near * 0.5})`;
    g.lineWidth = major ? 1.4 : 1;
    g.stroke();
  }
  g.save();
  g.translate(cx, cy);
  g.rotate(s.angle);
  const tip = R * 0.78;
  g.fillStyle = '#0f766e';
  g.beginPath();
  g.moveTo(tip, 0);
  g.lineTo(0, -7);
  g.lineTo(0, 7);
  g.fill();
  g.fillStyle = 'rgba(15,60,57,0.22)';
  g.beginPath();
  g.moveTo(-tip, 0);
  g.lineTo(0, -7);
  g.lineTo(0, 7);
  g.fill();
  g.restore();
}

function drawDaimiel(g, s) {
  const { w, h, t, ptr } = s;
  const n = Math.floor(w / 7);
  const mid = h / 2;
  g.lineCap = 'round';
  g.lineWidth = 3;
  for (let i = 0; i < n; i += 1) {
    const x = (i + 0.5) * (w / n);
    const speech = Math.abs(
      Math.sin(i * 0.31 + t * 2.1) * 0.5 + Math.sin(i * 0.83 - t * 3.3) * 0.3 + Math.sin(i * 0.13 + t * 1.1) * 0.4,
    );
    const envelope = Math.sin((x / w) * Math.PI) ** 0.7;
    const d = (x - ptr.x) / 62;
    const near = Math.exp(-d * d) * ptr.on;
    const amp = 2 + speech * envelope * (13 + near * 44);
    const c = g.createLinearGradient(0, mid - amp, 0, mid + amp);
    c.addColorStop(0, `rgba(249,240,200,${0.35 + near * 0.6})`);
    c.addColorStop(0.5, `rgba(255,122,47,${0.5 + near * 0.5})`);
    c.addColorStop(1, `rgba(230,92,20,${0.25 + near * 0.5})`);
    g.strokeStyle = c;
    g.beginPath();
    g.moveTo(x, mid - amp);
    g.lineTo(x, mid + amp);
    g.stroke();
  }
}

function drawBeacon(g, s) {
  const { w, h, t, dt, ptr } = s;
  const cx = w / 2;
  const cy = h / 2;
  const far = Math.hypot(w, h) / 2;
  s.angle ??= -0.5;
  if (ptr.on > 0.05) {
    s.angle += turn(s.angle, Math.atan2(ptr.y - cy, ptr.x - cx)) * (1 - Math.exp(-7 * dt));
  } else {
    s.angle += dt * 0.55;
  }
  if (!s.points) {
    const r = seeded(41);
    s.points = Array.from({ length: 64 }, () => ({
      a: r() * TAU, d: 0.24 + r() * 0.76, size: 0.9 + r() * 1.3, lit: 0,
    }));
  }
  [62, 92, 126, 168, 216].forEach((r, i) => {
    g.beginPath();
    g.arc(cx, cy, r + Math.sin(t * 0.8 + i) * 1.5, 0, TAU);
    g.strokeStyle = `rgba(122,162,255,${0.26 - i * 0.04})`;
    g.lineWidth = 1;
    g.stroke();
  });
  const spread = 0.24;
  const beam = g.createRadialGradient(cx, cy, 20, cx, cy, far);
  beam.addColorStop(0, 'rgba(170,198,255,0.62)');
  beam.addColorStop(1, 'rgba(90,130,255,0)');
  // Stacked thin wedges fade the beam out toward its edges.
  for (let k = 1; k > 0; k -= 0.1) {
    g.beginPath();
    g.moveTo(cx, cy);
    g.arc(cx, cy, far, s.angle - spread * k, s.angle + spread * k);
    g.closePath();
    g.globalAlpha = 0.13;
    g.fillStyle = beam;
    g.fill();
  }
  g.globalAlpha = 1;
  s.points.forEach((p) => {
    const inBeam = Math.abs(turn(p.a, s.angle)) < spread;
    p.lit = inBeam ? 1 : p.lit * Math.exp(-1.6 * dt);
    g.beginPath();
    g.arc(cx + Math.cos(p.a) * p.d * w * 0.5, cy + Math.sin(p.a) * p.d * w * 0.5, p.size + p.lit * 1.3, 0, TAU);
    g.fillStyle = `rgba(${190 + p.lit * 50},${210 + p.lit * 30},255,${0.2 + p.lit * 0.8})`;
    g.fill();
  });
}

function drawClub(g, s) {
  const { w, h, t, dt, ptr } = s;
  const cols = 40;
  const rows = 10;
  const gapX = w / cols;
  const gapY = h / rows;
  s.heat ??= new Float32Array(cols * rows);
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const i = r * cols + c;
      const x = (c + 0.5) * gapX;
      const y = (r + 0.5) * gapY;
      const near = Math.max(0, 1 - Math.hypot(x - ptr.x, y - ptr.y) / 58) * ptr.on;
      const wave = Math.max(0, Math.sin(c * 0.22 + r * 0.35 - t * 1.2)) ** 6 * 0.5;
      const goal = Math.max(near, wave);
      s.heat[i] = lerp(s.heat[i], goal, 1 - Math.exp(-(goal > s.heat[i] ? 14 : 2.2) * dt));
      const k = s.heat[i];
      g.beginPath();
      g.arc(x, y, 1.5 + k * 2.4, 0, TAU);
      g.fillStyle = `rgba(${242 + k * 10},${150 + k * 60},${72 + k * 60},${0.24 + k * 0.76})`;
      g.fill();
    }
  }
}

const DRAW = { path: drawPath, daimiel: drawDaimiel, beacon: drawBeacon, club: drawClub };

/** Start every `[data-stage]` canvas inside `root`. Returns a cleanup function. */
export function mountStages(root) {
  const reduced = !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const stages = [];
  let rafId = 0;
  let last = 0;

  const paint = (s, now, dt) => {
    s.t = now / 1000;
    s.dt = dt;
    s.ptr.on = lerp(s.ptr.on, s.ptr.inside ? 1 : 0, 1 - Math.exp(-7 * dt));
    s.g.setTransform(s.dpr, 0, 0, s.dpr, 0, 0);
    s.g.clearRect(0, 0, s.w, s.h);
    s.draw(s.g, s);
  };

  const frame = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const visible = stages.filter((s) => s.visible);
    visible.forEach((s) => paint(s, now, dt));
    rafId = visible.length ? requestAnimationFrame(frame) : 0;
  };
  const wake = () => {
    if (rafId || reduced) return;
    last = performance.now();
    rafId = requestAnimationFrame(frame);
  };

  const sizes = new ResizeObserver((entries) => entries.forEach(({ target }) => {
    const s = stages.find((x) => x.canvas === target);
    s.w = target.clientWidth;
    s.h = target.clientHeight;
    s.dpr = Math.min(window.devicePixelRatio || 1, 2);
    target.width = Math.round(s.w * s.dpr);
    target.height = Math.round(s.h * s.dpr);
    paint(s, reduced ? 1200 : performance.now(), 0.016);
  }));
  const views = new IntersectionObserver((entries) => {
    entries.forEach(({ target, isIntersecting }) => {
      stages.find((x) => x.canvas === target).visible = isIntersecting;
    });
    wake();
  });

  root.querySelectorAll('canvas[data-stage]').forEach((canvas) => {
    const draw = DRAW[canvas.dataset.stage];
    if (!draw) return;
    const s = {
      canvas, draw, g: canvas.getContext('2d'), w: 1, h: 1, dpr: 1, visible: false,
      ptr: { x: 0, y: 0, on: 0, inside: false },
    };
    stages.push(s);
    // Listen on the whole card, so the drawing reacts while you read the text too.
    const card = canvas.closest('.proj-card');
    card.addEventListener('pointermove', (e) => {
      const box = canvas.getBoundingClientRect();
      const fit = s.w / (box.width || 1);
      s.ptr.x = (e.clientX - box.left) * fit;
      s.ptr.y = (e.clientY - box.top) * fit;
      s.ptr.inside = true;
    });
    card.addEventListener('pointerleave', () => { s.ptr.inside = false; });
    sizes.observe(canvas);
    views.observe(canvas);
  });

  return () => {
    cancelAnimationFrame(rafId);
    sizes.disconnect();
    views.disconnect();
  };
}
