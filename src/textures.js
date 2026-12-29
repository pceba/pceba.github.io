import * as THREE from 'three';

export function rng(s) {
  return () => {
    s |= 0;
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let defaultAnisotropy = 16;
let defaultScale = 1;
// Quality tier of the canvas currently being drawn, so noise() can keep grain
// density proportional when textures are rendered at a reduced resolution.
let activeCanvasScale = 1;

export function setTextureDefaults({ anisotropy = 16, scale = 1 } = {}) {
  const aniso = Number(anisotropy);
  const sc = Number(scale);
  defaultAnisotropy = Number.isFinite(aniso) && aniso > 0 ? aniso : 16;
  defaultScale = Number.isFinite(sc) && sc > 0 ? sc : 1;
}

function withCanvasScale(scale, fn) {
  const prev = activeCanvasScale;
  activeCanvasScale = scale;
  try {
    return fn();
  } finally {
    activeCanvasScale = prev;
  }
}

export function canvasTex(w, h, draw, opts = {}) {
  const scale = opts.scale ?? defaultScale;
  const anisotropy = opts.anisotropy ?? defaultAnisotropy;
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w * scale));
  c.height = Math.max(1, Math.round(h * scale));
  // Textures are read back by noise(), so keep them CPU-backed to avoid
  // repeated GPU -> CPU readbacks on low-end devices.
  const g = c.getContext('2d', { willReadFrequently: true });
  if (scale !== 1) g.scale(scale, scale);
  withCanvasScale(scale, () => draw(g, w, h));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = anisotropy;
  return t;
}

export function repeatTex(t, x, y) {
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(x, y);
  return t;
}

function parseRGB(c) {
  if (Array.isArray(c)) return c;
  const p = String(c).split(',');
  return [
    Math.min(255, Math.max(0, Number(p[0]) || 0)),
    Math.min(255, Math.max(0, Number(p[1]) || 0)),
    Math.min(255, Math.max(0, Number(p[2]) || 0)),
  ];
}

// Alpha-blends random speckles directly into the pixel buffer in a single
// getImageData/putImageData pass (much faster than thousands of fillRect calls
// with freshly built rgba() strings). Fully transparent pixels are skipped so
// clipped shapes (e.g. the jersey silhouettes) keep their cut-outs intact,
// because putImageData ignores the current clip path.
function blendSpeckles(g, w, h, n, a, c, sizeMin, sizeVar) {
  const canvas = g.canvas;
  if (!canvas || !n || n <= 0) return;
  const cw = canvas.width;
  const ch = canvas.height;
  if (!cw || !ch) return;

  let sx, sy, tx, ty;
  if (typeof g.getTransform === 'function') {
    const m = g.getTransform();
    sx = Math.hypot(m.a, m.b);
    sy = Math.hypot(m.c, m.d);
    tx = m.e || 0;
    ty = m.f || 0;
  } else {
    sx = w > 0 ? cw / w : 1;
    sy = h > 0 ? ch / h : 1;
    tx = 0;
    ty = 0;
  }
  if (!sx || !sy) return;

  const rx = Math.max(0, Math.floor(tx));
  const ry = Math.max(0, Math.floor(ty));
  const rw = Math.min(cw, Math.ceil(tx + w * sx)) - rx;
  const rh = Math.min(ch, Math.ceil(ty + h * sy)) - ry;
  if (rw <= 0 || rh <= 0) return;

  const img = g.getImageData(rx, ry, rw, rh);
  const data = img.data;
  const [cr, cg, cb] = parseRGB(c);
  const rnd = Math.random;

  // Lower-resolution canvases get proportionally fewer speckles so the grain
  // density per texel matches the full-resolution texture.
  const q = activeCanvasScale > 0 ? activeCanvasScale : 1;
  const count = Math.max(1, Math.round(n * q * q));
  const spanX = w * sx;
  const spanY = h * sy;

  for (let i = 0; i < count; i++) {
    const al = (rnd() * a * 255) | 0;
    if (al <= 0) continue;
    const pw = Math.max(1, Math.round((sizeMin + rnd() * sizeVar) * sx));
    const ph = Math.max(1, Math.round((sizeMin + rnd() * sizeVar) * sy));
    const px = Math.floor(tx + rnd() * spanX) - rx;
    const py = Math.floor(ty + rnd() * spanY) - ry;
    const x0 = px < 0 ? 0 : px;
    const y0 = py < 0 ? 0 : py;
    const x1 = Math.min(rw, px + pw);
    const y1 = Math.min(rh, py + ph);
    if (x0 >= x1 || y0 >= y1) continue;

    const inv = 255 - al;
    const ra = cr * al;
    const ga = cg * al;
    const ba = cb * al;
    for (let y = y0; y < y1; y++) {
      let idx = (y * rw + x0) * 4;
      for (let x = x0; x < x1; x++, idx += 4) {
        if (data[idx + 3] === 0) continue;
        data[idx] = ((data[idx] * inv + ra + 127) / 255) | 0;
        data[idx + 1] = ((data[idx + 1] * inv + ga + 127) / 255) | 0;
        data[idx + 2] = ((data[idx + 2] * inv + ba + 127) / 255) | 0;
      }
    }
  }
  g.putImageData(img, rx, ry);
}

export function noise(g, w, h, n, a, c = '0,0,0') {
  blendSpeckles(g, w, h, n, a, c, 1, 2);
}

export function grain(g, w, h, base, vertical = true) {
  g.fillStyle = base;
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 180; i++) {
    g.strokeStyle = `rgba(${Math.random() < 0.55 ? '35,18,6' : '190,125,70'},${Math.random() * 0.2})`;
    g.lineWidth = 0.5 + Math.random() * 2.5;
    g.beginPath();
    const x = Math.random() * w;
    const ph = Math.random() * 9;
    if (vertical) {
      g.moveTo(x, 0);
      for (let y = 0; y <= h; y += 12) {
        g.lineTo(x + Math.sin(y / 90 + ph) * 6 + Math.sin(y / 23) * 1.2, y);
      }
    } else {
      g.moveTo(0, x);
      for (let y = 0; y <= w; y += 12) {
        g.lineTo(y, x + Math.sin(y / 90 + ph) * 6);
      }
    }
    g.stroke();
  }
  noise(g, w, h, 4000, 0.08);
}

export function ballTex() {
  return canvasTex(512, 256, (b) => {
    b.fillStyle = '#e0621c';
    b.fillRect(0, 0, 512, 256);
    blendSpeckles(b, 512, 256, 5000, 0.18, '0,0,0', 2, 0);
    b.strokeStyle = '#1a0d05';
    b.lineWidth = 6;
    b.beginPath();
    b.moveTo(0, 128);
    b.lineTo(512, 128);
    b.stroke();
    [128, 384].forEach((x) => {
      b.beginPath();
      b.moveTo(x, 0);
      b.lineTo(x, 256);
      b.stroke();
    });
    [1, -1].forEach((sg) => {
      b.beginPath();
      for (let x = 0; x <= 512; x += 4) {
        const y = 128 + sg * 95 * Math.sin((x / 512) * 2 * Math.PI);
        x ? b.lineTo(x, y) : b.moveTo(x, y);
      }
      b.stroke();
    });
  });
}

export function drawFallbackPhoto(g, s, kind) {
  const sky = (a, b) => {
    const gr = g.createLinearGradient(0, 0, 0, s);
    gr.addColorStop(0, a);
    gr.addColorStop(1, b);
    g.fillStyle = gr;
    g.fillRect(0, 0, s, s);
  };
  const sil = (c, base, minH, maxH) => {
    g.fillStyle = c;
    for (let x = 0; x < s; ) {
      const bw = 10 + Math.random() * 30;
      const bh = minH + Math.random() * (maxH - minH);
      g.fillRect(x, base - bh, bw, bh);
      x += bw + 1;
    }
    g.fillRect(0, base, s, s - base);
  };
  const lights = (n, y0, y1, c) => {
    for (let i = 0; i < n; i++) {
      g.fillStyle = c;
      g.fillRect(Math.random() * s, y0 + Math.random() * (y1 - y0), 2, 2);
    }
  };
  switch (kind) {
    case 'madrid':
      sky('#f7b267', '#c8553d');
      g.fillStyle = 'rgba(255,240,200,.9)';
      g.beginPath();
      g.arc(s * 0.7, s * 0.55, s * 0.08, 0, 7);
      g.fill();
      sil('rgba(40,20,30,.85)', s * 0.78, s * 0.05, s * 0.18);
      g.fillStyle = 'rgba(30,15,25,.95)';
      [
        [0.28, 0.1],
        [0.46, -0.1],
      ].forEach(([x, l]) => {
        g.beginPath();
        g.moveTo(s * x, s * 0.78);
        g.lineTo(s * (x + 0.1), s * 0.78);
        g.lineTo(s * (x + 0.1 + l), s * 0.3);
        g.lineTo(s * (x + l), s * 0.3);
        g.fill();
      });
      break;
    case 'koln':
      sky('#28406e', '#d9906b');
      g.fillStyle = 'rgba(20,18,30,.95)';
      [s * 0.38, s * 0.56].forEach((x) => {
        g.beginPath();
        g.moveTo(x, s * 0.12);
        g.lineTo(x + s * 0.05, s * 0.42);
        g.lineTo(x - s * 0.05, s * 0.42);
        g.fill();
        g.fillRect(x - s * 0.045, s * 0.42, s * 0.09, s * 0.3);
      });
      g.fillRect(s * 0.3, s * 0.5, s * 0.4, s * 0.22);
      sil('rgba(20,18,30,.9)', s * 0.72, s * 0.03, s * 0.1);
      break;
    case 'singapore':
      sky('#0b1030', '#3b2a6b');
      lights(40, 0, s * 0.4, 'rgba(255,255,255,.5)');
      g.fillStyle = '#0a0a14';
      [0.3, 0.45, 0.6].forEach((x) => g.fillRect(s * x, s * 0.35, s * 0.08, s * 0.4));
      g.beginPath();
      g.moveTo(s * 0.25, s * 0.33);
      g.lineTo(s * 0.75, s * 0.31);
      g.lineTo(s * 0.72, s * 0.36);
      g.lineTo(s * 0.27, s * 0.37);
      g.fill();
      sil('#0a0a14', s * 0.75, s * 0.04, s * 0.2);
      lights(200, s * 0.4, s * 0.75, 'rgba(255,220,140,.8)');
      break;
    case 'court':
      sky('#9fd3f0', '#e9eef2');
      g.fillStyle = '#2f7d5b';
      g.fillRect(0, s * 0.55, s, s * 0.45);
      g.strokeStyle = 'rgba(255,255,255,.85)';
      g.lineWidth = 3;
      g.beginPath();
      g.ellipse(s * 0.5, s * 0.6, s * 0.45, s * 0.12, 0, 0, Math.PI);
      g.stroke();
      g.strokeRect(s * 0.38, s * 0.55, s * 0.24, s * 0.22);
      g.fillStyle = '#333';
      g.fillRect(s * 0.49, s * 0.2, s * 0.02, s * 0.36);
      g.fillStyle = '#fff';
      g.fillRect(s * 0.4, s * 0.16, s * 0.2, s * 0.12);
      break;
    case 'team':
      sky('#3d3a36', '#1d1b19');
      for (let i = 0; i < 7; i++) {
        const x = s * (0.1 + i * 0.13);
        const y = s * (0.48 + (i % 2) * 0.06);
        g.fillStyle = ['#c8102e', '#12173f', '#e8641b', '#f2f2f2'][i % 4];
        g.fillRect(x - s * 0.05, y, s * 0.1, s * 0.35);
        g.fillStyle = '#d9a37a';
        g.beginPath();
        g.arc(x, y - s * 0.05, s * 0.04, 0, 7);
        g.fill();
      }
      break;
    default:
      sky('#06070c', '#1a1d2b');
      g.fillStyle = '#c98b55';
      g.beginPath();
      g.moveTo(s * 0.15, s * 0.62);
      g.lineTo(s * 0.85, s * 0.62);
      g.lineTo(s, s);
      g.lineTo(0, s);
      g.fill();
      g.fillStyle = '#12173f';
      g.fillRect(s * 0.38, s * 0.36, s * 0.24, s * 0.12);
      g.fillStyle = '#f5b112';
      g.font = `bold ${s * 0.06}px Arial`;
      g.textAlign = 'center';
      g.fillText('102 - 99', s * 0.5, s * 0.445);
      break;
  }
  const vg = g.createRadialGradient(s / 2, s / 2, s * 0.3, s / 2, s / 2, s * 0.75);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,.4)');
  g.fillStyle = vg;
  g.fillRect(0, 0, s, s);
}

function drawCoverImage(g, img, dx, dy, dw, dh) {
  const ir = img.width / img.height;
  const dr = dw / dh;
  let sx = 0, sy = 0, sw = img.width, sh = img.height;
  if (ir > dr) {
    sw = img.height * dr;
    sx = (img.width - sw) / 2;
  } else {
    sh = img.width / dr;
    sy = (img.height - sh) / 2;
  }
  g.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
}

export function polaroidMat(photo) {
  const scale = defaultScale;
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(512 * scale));
  c.height = Math.max(1, Math.round(600 * scale));
  const g = c.getContext('2d', { willReadFrequently: true });
  if (scale !== 1) g.scale(scale, scale);
  const render = (img) => withCanvasScale(scale, () => {
    g.fillStyle = '#f5f1e6';
    g.fillRect(0, 0, 512, 600);
    noise(g, 512, 600, 1800, 0.04);
    if (img) {
      drawCoverImage(g, img, 30, 30, 452, 452);
    } else {
      g.save();
      g.translate(30, 30);
      drawFallbackPhoto(g, 452, photo.fallbackKind);
      g.restore();
    }
    g.fillStyle = '#1a1512';
    g.font = 'bold 56px "Segoe Print","Bradley Hand","Comic Sans MS",cursive';
    g.textAlign = 'center';
    g.fillText(photo.caption || '', 256, 560, 440);
  });
  render(null);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = defaultAnisotropy;
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55 });
  if (photo.src) {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      render(img);
      tex.needsUpdate = true;
    };
    img.src = photo.src;
  }
  return mat;
}

export function framedPhotoMat(photo) {
  const scale = defaultScale;
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(512 * scale));
  c.height = Math.max(1, Math.round(512 * scale));
  const g = c.getContext('2d');
  if (scale !== 1) g.scale(scale, scale);
  drawFallbackPhoto(g, 512, photo.fallbackKind);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = defaultAnisotropy;
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.5 });
  if (photo.src) {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      drawCoverImage(g, img, 0, 0, 512, 512);
      tex.needsUpdate = true;
    };
    img.src = photo.src;
  }
  return mat;
}

const shade = (g, w, h) => {
  const s = g.createLinearGradient(0, 0, w, 0);
  s.addColorStop(0, 'rgba(0,0,0,.35)');
  s.addColorStop(0.2, 'rgba(0,0,0,0)');
  s.addColorStop(0.8, 'rgba(0,0,0,0)');
  s.addColorStop(1, 'rgba(0,0,0,.35)');
  g.fillStyle = s;
  g.fillRect(0, 0, w, h);
  noise(g, w, h, 8000, 0.06);
};

function arcText(g, t, cx, cy, r, size, fill, stroke, sw) {
  g.font = `900 ${size}px "Arial Black",Impact,sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const spread = (t.length * size * 0.62) / r;
  [...t].forEach((ch, i) => {
    const a = -Math.PI / 2 - spread / 2 + (spread * (i + 0.5)) / t.length;
    g.save();
    g.translate(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    g.rotate(a + Math.PI / 2);
    if (stroke) {
      g.lineWidth = sw;
      g.strokeStyle = stroke;
      g.strokeText(ch, 0, 0);
    }
    g.fillStyle = fill;
    g.fillText(ch, 0, 0);
    g.restore();
  });
}

export function createRoomTextures(opts = {}) {
  if (opts && (opts.anisotropy !== undefined || opts.scale !== undefined)) {
    setTextureDefaults(opts);
  }
  const woodTex = canvasTex(1024, 1024, (g, w, h) => grain(g, w, h, '#7b4a24'));
  const doorTex = canvasTex(1024, 1536, (g, w, h) => {
    grain(g, w, h, '#6f4120');
    g.strokeStyle = 'rgba(0,0,0,.4)';
    g.lineWidth = 10;
    g.strokeRect(64, 64, w - 128, h - 128);
    g.strokeStyle = 'rgba(255,210,160,.14)';
    g.lineWidth = 3;
    g.strokeRect(76, 76, w - 152, h - 152);
    for (let y = 140; y < 450; y += 44) {
      g.fillStyle = 'rgba(0,0,0,.72)';
      g.fillRect(160, y, w - 320, 19);
      g.fillStyle = 'rgba(255,220,180,.16)';
      g.fillRect(160, y + 19, w - 320, 3);
    }
  });
  const wallTex = canvasTex(2048, 680, (g, w, h) => {
    g.fillStyle = '#1a2331';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 60; i++) {
      g.fillStyle = `rgba(${Math.random() < 0.5 ? '255,255,255' : '0,0,0'},${Math.random() * 0.03})`;
      g.beginPath();
      g.arc(Math.random() * w, Math.random() * h, 40 + Math.random() * 150, 0, 7);
      g.fill();
    }
    noise(g, w, h, 35000, 0.1);
    noise(g, w, h, 9000, 0.04, '255,255,255');
    g.fillStyle = '#c8551b';
    g.fillRect(0, 256, w, 18);
    g.fillStyle = '#d9a748';
    g.fillRect(0, 280, w, 5);
  });
  const wainTex = canvasTex(1400, 140, (g, w, h) => {
    grain(g, w, h, '#5a361b', false);
    for (let x = 0; x < w; x += 50) {
      g.fillStyle = 'rgba(0,0,0,.35)';
      g.fillRect(x, 0, 3, h);
      g.fillStyle = 'rgba(255,200,150,.08)';
      g.fillRect(x + 3, 0, 2, h);
    }
    g.fillStyle = '#2a180c';
    g.fillRect(0, 0, w, 10);
  });
  const floorTex = repeatTex(
    canvasTex(512, 512, (g, w, h) => {
      g.fillStyle = '#232326';
      g.fillRect(0, 0, w, h);
      noise(g, w, h, 20000, 0.12);
      noise(g, w, h, 6000, 0.06, '255,255,255');
    }),
    6,
    4
  );
  const fabricTex = repeatTex(
    canvasTex(64, 64, (g) => {
      g.fillStyle = '#888';
      g.fillRect(0, 0, 64, 64);
      g.fillStyle = '#555';
      for (let y = 0; y < 64; y += 8) {
        for (let x = ((y / 8) % 2) * 4; x < 64; x += 8) {
          g.beginPath();
          g.arc(x, y, 2.2, 0, 7);
          g.fill();
        }
      }
    }),
    40,
    40
  );
  const plateTex = (t) =>
    canvasTex(1024, 240, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, '#f6d98a');
      gr.addColorStop(0.5, '#c9a24a');
      gr.addColorStop(1, '#8e6b25');
      g.fillStyle = gr;
      g.fillRect(0, 0, w, h);
      noise(g, w, h, 4000, 0.1);
      g.strokeStyle = '#5a4310';
      g.lineWidth = 10;
      g.strokeRect(18, 18, w - 36, h - 36);
      g.font = 'bold 120px Georgia';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillStyle = 'rgba(255,255,255,.35)';
      g.fillText(t, w / 2, h / 2 + 10);
      g.fillStyle = '#1b1208';
      g.fillText(t, w / 2, h / 2 + 6);
    });
  const aoTex = canvasTex(128, 128, (g) => {
    const r = g.createRadialGradient(64, 64, 4, 64, 64, 64);
    r.addColorStop(0, 'rgba(0,0,0,1)');
    r.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = r;
    g.fillRect(0, 0, 128, 128);
  });

  // Memphis Grizzlies Beale Street light-blue tank (#8)
  const grizTex = canvasTex(1024, 1300, (g) => {
    g.scale(2, 2);
    const W0 = 512, H0 = 650;
    const out = new Path2D('M150 20 L205 20 Q256 62 307 20 L362 20 Q378 185 482 225 L470 630 Q256 652 42 630 L30 225 Q134 185 150 20 Z');
    g.save();
    g.clip(out);
    g.fillStyle = '#6792C4';
    g.fillRect(0, 0, W0, H0);
    g.fillStyle = '#12173F';
    g.fillRect(0, 230, 42, 420);
    g.fillRect(W0 - 42, 230, 42, 420);
    g.fillStyle = '#F5B112';
    g.fillRect(42, 230, 6, 420);
    g.fillRect(W0 - 48, 230, 6, 420);
    const trim = new Path2D('M205 20 Q256 62 307 20 M362 20 Q378 185 482 225 M150 20 Q134 185 30 225');
    g.lineCap = 'round';
    g.lineWidth = 40;
    g.strokeStyle = '#12173F';
    g.stroke(trim);
    g.lineWidth = 14;
    g.strokeStyle = '#F5B112';
    g.stroke(trim);
    arcText(g, 'CEBALLOS', 256, 560, 430, 46, '#ffffff', '#12173F', 8);
    g.font = '900 270px "Arial Black",Impact,sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'alphabetic';
    g.lineJoin = 'round';
    g.lineWidth = 26;
    g.strokeStyle = '#12173F';
    g.strokeText('8', 256, 450);
    g.lineWidth = 10;
    g.strokeStyle = '#F5B112';
    g.strokeText('8', 256, 450);
    g.fillStyle = '#ffffff';
    g.fillText('8', 256, 450);
    g.fillStyle = '#12173F';
    g.fillRect(58, 560, 50, 30);
    g.fillStyle = '#F5B112';
    g.font = 'bold 14px system-ui';
    g.fillText('MEM', 83, 580);
    shade(g, W0, H0);
    g.restore();
  });

  // Atleti-colors football shirt (#8)
  const atmTex = canvasTex(1400, 1280, (g) => {
    g.scale(2, 2);
    const W0 = 700, H0 = 640;
    const out = new Path2D('M265 30 Q350 92 435 30 L520 46 L690 186 L628 272 L545 214 L552 618 Q350 642 148 618 L155 214 L72 272 L10 186 L180 46 Z');
    g.save();
    g.clip(out);
    g.fillStyle = '#f4f4f4';
    g.fillRect(0, 0, W0, H0);
    g.fillStyle = '#cb2f2a';
    for (let x = -10; x < W0; x += 112) g.fillRect(x, 0, 58, H0);
    g.lineCap = 'round';
    g.strokeStyle = '#1d2e68';
    g.lineWidth = 34;
    g.stroke(new Path2D('M265 30 Q350 92 435 30'));
    g.lineWidth = 36;
    g.stroke(new Path2D('M690 186 L628 272 M10 186 L72 272'));
    g.textAlign = 'center';
    g.textBaseline = 'alphabetic';
    g.lineJoin = 'round';
    g.font = '900 44px "Arial Black",Impact,sans-serif';
    g.lineWidth = 12;
    g.strokeStyle = '#ffffff';
    g.strokeText('CEBALLOS', 350, 180);
    g.fillStyle = '#1d2e68';
    g.fillText('CEBALLOS', 350, 180);
    g.font = '900 285px "Arial Black",Impact,sans-serif';
    g.lineWidth = 26;
    g.strokeStyle = '#ffffff';
    g.strokeText('8', 350, 468);
    g.fillStyle = '#1d2e68';
    g.fillText('8', 350, 468);
    shade(g, W0, H0);
    g.restore();
  });

  const chalkTex = canvasTex(1024, 800, (g, w, h) => {
    g.scale(1.6, 1.6);
    const W0 = 640, H0 = 500;
    g.fillStyle = '#1e2b23';
    g.fillRect(0, 0, W0, H0);
    for (let i = 0; i < 70; i++) {
      g.fillStyle = `rgba(255,255,255,${Math.random() * 0.035})`;
      g.beginPath();
      g.ellipse(Math.random() * W0, Math.random() * H0, 40 + Math.random() * 90, 15 + Math.random() * 30, Math.random() * 3, 0, 7);
      g.fill();
    }
    noise(g, W0, H0, 6000, 0.05, '255,255,255');
    g.strokeStyle = g.fillStyle = 'rgba(240,240,228,.92)';
    g.lineWidth = 4;
    g.font = '46px "Segoe Print","Comic Sans MS",cursive';
    g.fillText('AI, Data', 46, 86);
    g.fillText('& Strategy', 96, 146);
    const O = (x, y) => { g.beginPath(); g.arc(x, y, 17, 0, 7); g.stroke(); };
    const X = (x, y) => { g.beginPath(); g.moveTo(x - 14, y - 14); g.lineTo(x + 14, y + 14); g.moveTo(x + 14, y - 14); g.lineTo(x - 14, y + 14); g.stroke(); };
    O(140, 320); O(300, 380); O(470, 300); O(560, 410);
    X(210, 280); X(380, 330); X(520, 250);
    g.setLineDash([12, 9]);
    g.beginPath();
    g.moveTo(140, 340);
    g.quadraticCurveTo(230, 450, 350, 410);
    g.stroke();
    g.setLineDash([]);
    g.beginPath();
    g.moveTo(470, 318);
    g.quadraticCurveTo(450, 410, 340, 420);
    g.stroke();
    g.beginPath();
    g.moveTo(350, 410); g.lineTo(332, 398);
    g.moveTo(350, 410); g.lineTo(333, 424);
    g.stroke();
    g.font = '22px "Segoe Print","Comic Sans MS",cursive';
    g.fillText('Ship it. Learn. Repeat.', 300, 480);
  });

  const carpetTex = canvasTex(1024, 1024, (g, w, h) => {
    g.fillStyle = '#141d33';
    g.fillRect(0, 0, w, h);
    noise(g, w, h, 50000, 0.16);
    noise(g, w, h, 16000, 0.05, '255,255,255');
    g.strokeStyle = '#d9a748';
    g.lineWidth = 16;
    g.beginPath();
    g.arc(512, 512, 470, 0, 7);
    g.stroke();
    g.lineWidth = 5;
    g.beginPath();
    g.arc(512, 512, 330, 0, 7);
    g.stroke();
    const txt = 'PABLO CEBALLOS  \u2022  MADRID  \u2022  K\u00d6LN  \u2022  SINGAPORE  \u2022  ';
    g.font = 'bold 48px Georgia';
    g.fillStyle = '#d9a748';
    g.textAlign = 'center';
    const n = txt.length;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 - Math.PI / 2;
      g.save();
      g.translate(512 + Math.cos(a) * 400, 512 + Math.sin(a) * 400);
      g.rotate(a + Math.PI / 2);
      g.fillText(txt[i], 0, 16);
      g.restore();
    }
    g.font = 'bold 300px Georgia';
    g.fillStyle = '#c8551b';
    g.textBaseline = 'middle';
    g.fillText('PC', 512, 530);
    g.font = 'italic 40px Georgia';
    g.fillStyle = '#d9a748';
    g.fillText('Est. 2002 / Madrid', 512, 700);
  });

  return {
    woodTex, doorTex, wallTex, wainTex, floorTex, fabricTex,
    plateTex, aoTex, grizTex, atmTex, chalkTex, carpetTex,
    ballTexture: ballTex(),
  };
}
