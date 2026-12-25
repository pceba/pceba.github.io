(function () {
  var html = document.documentElement;
  var reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ------------------------------------------------------------------
   * 1. Theme Toggle
   * ------------------------------------------------------------------ */
  var themeBtn = document.getElementById('theme-toggle');
  var themeLabel = document.getElementById('theme-label');

  function syncThemeUI() {
    if (!themeLabel) return;
    themeLabel.textContent = html.getAttribute('data-theme') === 'dark' ? 'Light' : 'Dark';
  }
  syncThemeUI();

  if (themeBtn) {
    themeBtn.addEventListener('click', function () {
      var next = html.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      html.setAttribute('data-theme', next);
      syncThemeUI();
      try { localStorage.setItem('pca-art-theme-v2', next); } catch (e) {}
      redrawCurrent();
    });
  }

  /* ------------------------------------------------------------------
   * 2. Expandable Index Drawers + Timeline Interactivity
   * ------------------------------------------------------------------ */
  var triggers = document.querySelectorAll('.index-trigger');

  function openDrawerById(articleId) {
    var targetArticle = document.getElementById(articleId);
    if (!targetArticle) return;
    var trigger = targetArticle.querySelector('.index-trigger');
    if (!trigger) return;

    for (var j = 0; j < triggers.length; j++) {
      triggers[j].setAttribute('aria-expanded', 'false');
      var sib = triggers[j].nextElementSibling;
      if (sib) sib.hidden = true;
    }
    trigger.setAttribute('aria-expanded', 'true');
    var drawer = trigger.nextElementSibling;
    if (drawer) drawer.hidden = false;
  }

  for (var i = 0; i < triggers.length; i++) {
    triggers[i].addEventListener('click', function () {
      var isOpen = this.getAttribute('aria-expanded') === 'true';
      for (var j = 0; j < triggers.length; j++) {
        triggers[j].setAttribute('aria-expanded', 'false');
        var sib = triggers[j].nextElementSibling;
        if (sib) sib.hidden = true;
      }
      if (!isOpen) {
        this.setAttribute('aria-expanded', 'true');
        var drawer = this.nextElementSibling;
        if (drawer) drawer.hidden = false;
      }
    });
  }

  /* ------------------------------------------------------------------
   * 3. Copy Email
   * ------------------------------------------------------------------ */
  var copyBtn = document.getElementById('copy-email');
  var copyStatus = document.getElementById('copy-status');
  var copyTimer = null;

  if (copyBtn && copyStatus) {
    copyBtn.addEventListener('click', function () {
      var email = this.getAttribute('data-email') || '';
      function flash(msg) {
        copyStatus.textContent = msg;
        if (copyTimer) clearTimeout(copyTimer);
        copyTimer = setTimeout(function () {
          copyStatus.textContent = 'Tap to copy';
        }, 2200);
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(email).then(function () {
          flash('Copied to clipboard');
        }).catch(function () {
          flash(email);
        });
      } else {
        flash(email);
      }
    });
  }

  /* ------------------------------------------------------------------
   * 4. INTERACTIVE 2-MODE CANVAS (3D Globe with Continents + Latent Field)
   * ------------------------------------------------------------------ */
  var canvas = document.getElementById('art-canvas');
  var artTabs = document.querySelectorAll('.art-tab[data-mode]');
  var captionEl = document.getElementById('art-caption');
  var resetBtn = document.getElementById('art-reset');

  if (!canvas || !canvas.getContext) return;
  var ctx = canvas.getContext('2d');
  var W = 600;
  var H = 400;
  var dpr = Math.min(window.devicePixelRatio || 1, 2);

  var mode = 'globe';
  var pointer = { x: 0, y: 0, down: false, active: false, lastX: 0, lastY: 0 };

  function palette() {
    var dark = html.getAttribute('data-theme') !== 'light';
    return dark
      ? {
          bg: '#121418',
          ocean: '#161920',
          landFill: 'rgba(243, 241, 236, 0.13)',
          landStroke: 'rgba(243, 241, 236, 0.34)',
          grid: 'rgba(243, 241, 236, 0.065)',
          rim: 'rgba(243, 241, 236, 0.2)',
          ink: '#f3f1ec',
          accent: '#eb5e38',
          gold: '#dfb86c',
          teal: '#57c7ba'
        }
      : {
          bg: '#ffffff',
          ocean: '#f4f2ec',
          landFill: 'rgba(20, 20, 18, 0.11)',
          landStroke: 'rgba(20, 20, 18, 0.36)',
          grid: 'rgba(20, 20, 18, 0.075)',
          rim: 'rgba(20, 20, 18, 0.22)',
          ink: '#141412',
          accent: '#d14521',
          gold: '#a6781f',
          teal: '#117a6f'
        };
  }

  /* ---- Approximate real-world continent & region outlines [lat, lon] ---- */
  var CONTINENTS = [
    // Western, Central & Southern Europe (Iberia, France, Italy, Germany, Balkans)
    [
      [36, -9], [43, -9], [43, -2], [48, -5], [51, 2], [54, 9], [55, 14], [54, 20],
      [60, 29], [66, 38], [60, 44], [50, 42], [45, 38], [41, 29], [37, 23], [40, 19],
      [45, 13], [41, 16], [38, 15], [44, 9], [43, 3], [36, -5], [36, -9]
    ],
    // UK & Ireland
    [
      [50, -5], [55, -5], [58, -4], [57, -2], [53, 1], [51, 1], [50, -5]
    ],
    // Scandinavia
    [
      [56, 8], [60, 5], [64, 10], [70, 20], [70, 30], [65, 25], [60, 21], [56, 13], [56, 8]
    ],
    // Africa
    [
      [35, -6], [37, 10], [31, 32], [22, 37], [11, 43], [11, 51], [2, 45], [-10, 40],
      [-26, 33], [-35, 20], [-28, 15], [-16, 12], [-5, 12], [4, 9], [5, -4], [15, -17],
      [28, -13], [35, -6]
    ],
    // Madagascar
    [
      [-12, 49], [-16, 50], [-25, 47], [-25, 44], [-16, 45], [-12, 49]
    ],
    // Middle East, Russia, India, China & Mainland SE Asia (incl. Malay Peninsula)
    [
      [41, 29], [42, 41], [47, 45], [56, 46], [66, 44], [71, 70], [73, 105], [69, 142],
      [64, 174], [55, 160], [50, 141], [41, 130], [35, 129], [38, 121], [31, 122],
      [22, 114], [16, 108], [10, 106], [13, 101], [7, 101], [1.3, 103.8], [6, 99],
      [16, 97], [22, 91], [20, 86], [8, 77], [22, 69], [25, 62], [26, 56], [22, 59],
      [13, 44], [28, 35], [36, 36], [41, 29]
    ],
    // Japan
    [
      [31, 131], [35, 140], [41, 141], [44, 145], [42, 140], [35, 136], [31, 131]
    ],
    // Sumatra & Java
    [
      [5, 95], [1, 102], [-6, 106], [-8, 114], [-7, 105], [0, 99], [5, 95]
    ],
    // Borneo
    [
      [7, 117], [1, 118], [-3, 116], [-3, 111], [2, 109], [7, 117]
    ],
    // Australia
    [
      [-12, 131], [-12, 142], [-20, 149], [-28, 153], [-38, 147], [-35, 137],
      [-32, 128], [-34, 115], [-22, 114], [-15, 124], [-12, 131]
    ],
    // North & Central America
    [
      [60, -165], [70, -156], [69, -133], [64, -90], [58, -63], [46, -59], [41, -70],
      [30, -81], [25, -80], [29, -90], [21, -97], [15, -84], [8, -78], [9, -83],
      [18, -104], [24, -110], [33, -118], [48, -124], [58, -136], [60, -165]
    ],
    // Greenland
    [
      [60, -44], [69, -53], [78, -68], [82, -32], [72, -21], [60, -44]
    ],
    // South America
    [
      [11, -75], [10, -62], [2, -50], [-5, -35], [-16, -39], [-24, -46], [-35, -55],
      [-46, -66], [-55, -68], [-48, -75], [-34, -72], [-18, -71], [-5, -81], [7, -78], [11, -75]
    ]
  ];

  // Rotate defaults so Europe, Middle East & Asia (Madrid, Cologne & Singapore) face the viewer cleanly
  var DEFAULT_LON = 0.78;
  var DEFAULT_LAT = 0.16;
  var rotLon = DEFAULT_LON;
  var rotLat = DEFAULT_LAT;
  var velLon = 0.0022;

  var cities = [
    { name: 'Madrid', lat: 40.42, lon: -3.70, tone: 'accent', dx: -10, dy: 12, align: 'right' },
    { name: 'Cologne', lat: 50.94, lon: 6.96, tone: 'gold', dx: 10, dy: -8, align: 'left' },
    { name: 'Singapore', lat: 1.35, lon: 103.82, tone: 'teal', dx: -10, dy: 14, align: 'right' }
  ];

  function latLonTo3D(latDeg, lonDeg) {
    var lat = (latDeg * Math.PI) / 180;
    var lon = (lonDeg * Math.PI) / 180;
    return {
      x: Math.cos(lat) * Math.sin(lon),
      y: -Math.sin(lat),
      z: Math.cos(lat) * Math.cos(lon)
    };
  }

  function project3D(v, R, cx, cy) {
    var cosY = Math.cos(rotLon), sinY = Math.sin(rotLon);
    var x1 = v.x * cosY - v.z * sinY;
    var z1 = v.x * sinY + v.z * cosY;
    var cosX = Math.cos(rotLat), sinX = Math.sin(rotLat);
    var y2 = v.y * cosX - z1 * sinX;
    var z2 = v.y * sinX + z1 * cosX;
    return { x: cx + x1 * R, y: cy + y2 * R, z: z2 };
  }

  function drawGlobe() {
    var p = palette();
    ctx.fillStyle = p.bg;
    ctx.fillRect(0, 0, W, H);

    var cx = W * 0.5;
    var cy = H * 0.53;
    var R = Math.min(W, H) * 0.38;

    if (!pointer.down && !reducedMotion) {
      rotLon += velLon;
      velLon = velLon * 0.96 + 0.0024 * 0.04;
    }

    // Crisp sphere clip + subtle monochrome shading (no muddy colored glow)
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.fillStyle = p.ocean;
    ctx.fill();
    ctx.clip();

    // Graticule (meridians & parallels)
    ctx.strokeStyle = p.grid;
    ctx.lineWidth = 0.8;
    for (var lon = -180; lon < 180; lon += 30) {
      ctx.beginPath();
      var openM = false;
      for (var lat = -84; lat <= 84; lat += 6) {
        var pr = project3D(latLonTo3D(lat, lon), R, cx, cy);
        if (pr.z > 0) {
          if (!openM) { ctx.moveTo(pr.x, pr.y); openM = true; }
          else ctx.lineTo(pr.x, pr.y);
        } else {
          openM = false;
        }
      }
      ctx.stroke();
    }

    for (var plat = -60; plat <= 60; plat += 30) {
      ctx.beginPath();
      var openP = false;
      for (var plon = -180; plon <= 180; plon += 6) {
        var pr2 = project3D(latLonTo3D(plat, plon), R, cx, cy);
        if (pr2.z > 0) {
          if (!openP) { ctx.moveTo(pr2.x, pr2.y); openP = true; }
          else ctx.lineTo(pr2.x, pr2.y);
        } else {
          openP = false;
        }
      }
      ctx.stroke();
    }

    // Draw continents with densified edges for smooth spherical projection
    for (var cIdx = 0; cIdx < CONTINENTS.length; cIdx++) {
      var poly = CONTINENTS[cIdx];
      var projected = [];
      var visibleCount = 0;

      for (var s = 0; s < poly.length - 1; s++) {
        var a = poly[s];
        var b = poly[s + 1];
        var steps = 4;
        for (var st = 0; st < steps; st++) {
          var u = st / steps;
          var latI = a[0] + (b[0] - a[0]) * u;
          var lonI = a[1] + (b[1] - a[1]) * u;
          var pt3 = project3D(latLonTo3D(latI, lonI), R, cx, cy);
          if (pt3.z > 0) visibleCount++;
          projected.push(pt3);
        }
      }

      if (visibleCount < 2) continue;

      // Fill visible front-facing polygon smoothly clamped to horizon
      ctx.beginPath();
      for (var k = 0; k < projected.length; k++) {
        var q = projected[k];
        var px = q.x;
        var py = q.y;
        if (q.z < 0) {
          // Project back-side vertex onto the sphere horizon edge to keep fill clean
          var vx = px - cx;
          var vy = py - cy;
          var len = Math.sqrt(vx * vx + vy * vy) || 1;
          px = cx + (vx / len) * R;
          py = cy + (vy / len) * R;
        }
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fillStyle = p.landFill;
      ctx.fill();

      // Stroke only front-facing coastline segments
      ctx.beginPath();
      var penDown = false;
      for (var k2 = 0; k2 < projected.length; k2++) {
        var q2 = projected[k2];
        if (q2.z > 0.02) {
          if (!penDown) { ctx.moveTo(q2.x, q2.y); penDown = true; }
          else ctx.lineTo(q2.x, q2.y);
        } else {
          penDown = false;
        }
      }
      ctx.strokeStyle = p.landStroke;
      ctx.lineWidth = 1.05;
      ctx.stroke();
    }

    ctx.restore();

    // Clean outer rim
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.strokeStyle = p.rim;
    ctx.lineWidth = 1.1;
    ctx.stroke();

    // Geodesic arcs from Madrid to Cologne & Singapore
    function drawArc(from, to, color) {
      var vA = latLonTo3D(from.lat, from.lon);
      var vB = latLonTo3D(to.lat, to.lon);
      ctx.beginPath();
      var open = false;
      for (var s = 0; s <= 44; s++) {
        var u = s / 44;
        var vx = vA.x * (1 - u) + vB.x * u;
        var vy = vA.y * (1 - u) + vB.y * u;
        var vz = vA.z * (1 - u) + vB.z * u;
        var len = Math.sqrt(vx * vx + vy * vy + vz * vz) || 1;
        var lift = 1 + Math.sin(u * Math.PI) * 0.14;
        var pr = project3D({ x: (vx / len) * lift, y: (vy / len) * lift, z: (vz / len) * lift }, R, cx, cy);
        if (pr.z > -0.05) {
          if (!open) { ctx.moveTo(pr.x, pr.y); open = true; }
          else ctx.lineTo(pr.x, pr.y);
        } else {
          open = false;
        }
      }
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.85;
      ctx.stroke();
    }

    drawArc(cities[0], cities[1], p.gold);
    drawArc(cities[0], cities[2], p.accent);

    // City markers
    for (var c = 0; c < cities.length; c++) {
      var pt = project3D(latLonTo3D(cities[c].lat, cities[c].lon), R, cx, cy);
      if (pt.z < 0.02) continue;
      var alpha = Math.min(1, Math.max(0.35, pt.z * 1.4));
      var col = p[cities[c].tone];

      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 7.5, 0, Math.PI * 2);
      ctx.strokeStyle = col;
      ctx.lineWidth = 1.25;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 3.6, 0, Math.PI * 2);
      ctx.fillStyle = col;
      ctx.fill();

      ctx.font = '500 12px "Syne", sans-serif';
      ctx.fillStyle = p.ink;
      ctx.textAlign = cities[c].align || 'left';
      ctx.fillText(cities[c].name, pt.x + (cities[c].dx || 11), pt.y + (cities[c].dy || 4));
      ctx.textAlign = 'left';
      ctx.globalAlpha = 1;
    }
  }

  /* ---- MODE B: LATENT FLOW FIELD (Crisp ribbon curves, no muddy backdrop glow) ---- */
  var particles = [];
  var flowTime = 0;

  function spawnRibbon() {
    var x = Math.random() * W;
    var y = Math.random() * H;
    return {
      x: x,
      y: y,
      vx: 0,
      vy: 0,
      trail: [{ x: x, y: y }],
      maxLen: 22 + Math.floor(Math.random() * 22),
      life: 90 + Math.random() * 140,
      tone: Math.random() < 0.18 ? 'accent' : (Math.random() < 0.25 ? 'gold' : (Math.random() < 0.26 ? 'teal' : 'ink'))
    };
  }

  function advanceRibbon(pt) {
    var angle =
      Math.sin(pt.x * 0.0052 + flowTime) * Math.PI * 1.15 +
      Math.cos(pt.y * 0.0058 - flowTime * 0.65) * Math.PI * 0.85;

    pt.vx = pt.vx * 0.72 + Math.cos(angle) * 2.15;
    pt.vy = pt.vy * 0.72 + Math.sin(angle) * 2.15;

    if (pointer.active) {
      var dx = pointer.x - pt.x;
      var dy = pointer.y - pt.y;
      var dist = Math.sqrt(dx * dx + dy * dy) + 1;
      if (dist < 175) {
        var swirl = (1 - dist / 175) * 2.9;
        pt.vx += (-dy / dist) * swirl + (dx / dist) * swirl * 0.25;
        pt.vy += (dx / dist) * swirl + (dy / dist) * swirl * 0.25;
      }
    }

    pt.x += pt.vx;
    pt.y += pt.vy;
    pt.life--;
    pt.trail.push({ x: pt.x, y: pt.y });
    if (pt.trail.length > pt.maxLen) pt.trail.shift();
  }

  function initLatent(paintNow) {
    particles = [];
    var count = W < 500 ? 90 : 150;
    for (var i = 0; i < count; i++) {
      var r = spawnRibbon();
      for (var w = 0; w < 26; w++) advanceRibbon(r);
      particles.push(r);
    }
    if (paintNow) stepLatent();
  }

  function stepLatent() {
    var p = palette();
    ctx.fillStyle = p.bg;
    ctx.fillRect(0, 0, W, H);
    flowTime += 0.007;

    for (var i = 0; i < particles.length; i++) {
      var pt = particles[i];
      advanceRibbon(pt);

      if (pt.trail.length > 2) {
        var stroke = p.ink;
        var alpha = 0.22;
        if (pt.tone === 'accent') { stroke = p.accent; alpha = 0.88; }
        else if (pt.tone === 'gold') { stroke = p.gold; alpha = 0.64; }
        else if (pt.tone === 'teal') { stroke = p.teal; alpha = 0.66; }

        ctx.beginPath();
        ctx.moveTo(pt.trail[0].x, pt.trail[0].y);
        for (var s = 1; s < pt.trail.length; s++) {
          ctx.lineTo(pt.trail[s].x, pt.trail[s].y);
        }
        ctx.strokeStyle = stroke;
        ctx.globalAlpha = alpha;
        ctx.lineCap = 'round';
        ctx.lineWidth = pt.tone === 'accent' ? 1.85 : 1.15;
        ctx.stroke();
      }

      if (pt.life <= 0 || pt.x < -30 || pt.x > W + 30 || pt.y < -30 || pt.y > H + 30) {
        particles[i] = spawnRibbon();
      }
    }
    ctx.globalAlpha = 1;
  }

  /* ---- MODE SWITCHING & RESIZE ---- */
  function redrawCurrent() {
    if (mode === 'globe') drawGlobe();
    else stepLatent();
  }

  function resize() {
    var rect = canvas.getBoundingClientRect();
    if (rect.width < 10) return;
    W = rect.width;
    H = rect.height;
    canvas.width = Math.floor(W * dpr);
    canvas.height = Math.floor(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (mode === 'latent') initLatent(true);
    else drawGlobe();
  }

  function setMode(nextMode) {
    mode = nextMode;
    for (var i = 0; i < artTabs.length; i++) {
      var on = artTabs[i].getAttribute('data-mode') === nextMode;
      artTabs[i].classList.toggle('is-active', on);
      artTabs[i].setAttribute('aria-selected', String(on));
    }
    if (captionEl) {
      captionEl.textContent = nextMode === 'globe'
        ? 'Drag to spin \u2014 Madrid, Cologne & Singapore'
        : 'Drag to bend the flow field';
    }
    if (nextMode === 'latent') initLatent(true);
    else drawGlobe();
  }

  for (var m = 0; m < artTabs.length; m++) {
    artTabs[m].addEventListener('click', function () {
      setMode(this.getAttribute('data-mode'));
    });
  }

  if (resetBtn) {
    resetBtn.addEventListener('click', function () {
      if (mode === 'globe') {
        rotLon = DEFAULT_LON;
        rotLat = DEFAULT_LAT;
        velLon = 0.0024;
        drawGlobe();
      } else {
        initLatent(true);
      }
    });
  }

  /* ---- POINTER / TOUCH INTERACTION ---- */
  function getPos(e) {
    var rect = canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  canvas.addEventListener('pointerdown', function (e) {
    var pos = getPos(e);
    pointer.down = true;
    pointer.active = true;
    pointer.x = pos.x;
    pointer.y = pos.y;
    pointer.lastX = pos.x;
    pointer.lastY = pos.y;
  });

  canvas.addEventListener('pointermove', function (e) {
    var pos = getPos(e);
    pointer.active = true;
    if (mode === 'globe' && pointer.down) {
      var dx = pos.x - pointer.lastX;
      var dy = pos.y - pointer.lastY;
      rotLon += dx * 0.008;
      rotLat = Math.max(-1.05, Math.min(1.05, rotLat + dy * 0.008));
      velLon = dx * 0.003;
      drawGlobe();
    }
    pointer.x = pos.x;
    pointer.y = pos.y;
    pointer.lastX = pos.x;
    pointer.lastY = pos.y;
  });

  window.addEventListener('pointerup', function () {
    pointer.down = false;
  });

  canvas.addEventListener('pointerleave', function () {
    pointer.active = false;
    pointer.down = false;
  });

  // Smooth globe focus target when clicking a timeline milestone
  var targetLon = null;
  var targetLat = null;
  var cityViews = {
    madrid: { lon: 0.12, lat: 0.42 },
    cologne: { lon: 0.24, lat: 0.56 },
    singapore: { lon: 1.62, lat: 0.08 }
  };

  var tlNodes = document.querySelectorAll('.tl-node[data-tl-drawer]');
  for (var tn = 0; tn < tlNodes.length; tn++) {
    (function (node) {
      function activateMilestone() {
        var drawerId = node.getAttribute('data-tl-drawer');
        var cityKey = node.getAttribute('data-tl-city');
        if (drawerId) {
          openDrawerById(drawerId);
          var el = document.getElementById(drawerId);
          if (el && el.scrollIntoView) {
            el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          }
        }
        if (cityKey && cityViews[cityKey] && mode === 'globe') {
          targetLon = cityViews[cityKey].lon;
          targetLat = cityViews[cityKey].lat;
          velLon = 0;
        }
      }
      node.addEventListener('click', activateMilestone);
      node.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          activateMilestone();
        }
      });
    })(tlNodes[tn]);
  }

  function loop() {
    if (!reducedMotion) {
      if (mode === 'globe') {
        if (targetLon !== null && !pointer.down) {
          rotLon += (targetLon - rotLon) * 0.08;
          rotLat += (targetLat - rotLat) * 0.08;
          if (Math.abs(targetLon - rotLon) < 0.01 && Math.abs(targetLat - rotLat) < 0.01) {
            targetLon = null;
            targetLat = null;
          }
        }
        drawGlobe();
      } else {
        stepLatent();
      }
    }
    requestAnimationFrame(loop);
  }

  // On narrow screens, start the horizontal timeline scrolled to the active right end (2025-2027)
  var tlScroll = document.querySelector('.timeline-scroll');
  if (tlScroll && tlScroll.scrollWidth > tlScroll.clientWidth) {
    tlScroll.scrollLeft = tlScroll.scrollWidth - tlScroll.clientWidth;
  }

  window.addEventListener('resize', resize);
  resize();
  loop();
})();
