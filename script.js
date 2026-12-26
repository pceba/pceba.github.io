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
      try { localStorage.setItem('pca-art-theme-v3', next); } catch (e) {}
      drawGlobe();
    });
  }

  /* ------------------------------------------------------------------
   * 2. Expandable Story Chapters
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
   * 4. INTERACTIVE 3D GLOBE WITH CONTINENTS (Madrid, Cologne & Singapore)
   * ------------------------------------------------------------------ */
  var canvas = document.getElementById('art-canvas');
  var resetBtn = document.getElementById('art-reset');
  var cityPills = document.querySelectorAll('.city-pill[data-focus-city]');

  var ctx = canvas && canvas.getContext ? canvas.getContext('2d') : null;
  var W = 600;
  var H = 400;
  var dpr = Math.min(window.devicePixelRatio || 1, 2);
  var pointer = { down: false, lastX: 0, lastY: 0 };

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

  var CONTINENTS = [
    // Europe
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
    // Asia & Middle East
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

  var DEFAULT_LON = 0.78;
  var DEFAULT_LAT = 0.16;
  var rotLon = DEFAULT_LON;
  var rotLat = DEFAULT_LAT;
  var velLon = 0.002;
  var targetLon = null;
  var targetLat = null;
  var activeCityKey = null;

  var cityViews = {
    madrid: { lon: 0.10, lat: 0.34 },
    cologne: { lon: 0.24, lat: 0.48 },
    singapore: { lon: 1.56, lat: 0.06 }
  };

  var cities = [
    { key: 'madrid', name: 'Madrid', lat: 40.42, lon: -3.70, tone: 'accent', dx: -10, dy: 12, align: 'right' },
    { key: 'cologne', name: 'Cologne', lat: 50.94, lon: 6.96, tone: 'gold', dx: 10, dy: -8, align: 'left' },
    { key: 'singapore', name: 'Singapore', lat: 1.35, lon: 103.82, tone: 'teal', dx: -10, dy: 14, align: 'right' }
  ];

  function focusCity(cityKey) {
    if (!cityViews[cityKey]) return;
    activeCityKey = cityKey;
    targetLon = cityViews[cityKey].lon;
    targetLat = cityViews[cityKey].lat;
    velLon = 0;
    for (var i = 0; i < cityPills.length; i++) {
      cityPills[i].classList.toggle('is-active', cityPills[i].getAttribute('data-focus-city') === cityKey);
    }
    if (reducedMotion) {
      rotLon = targetLon;
      rotLat = targetLat;
      targetLon = null;
      targetLat = null;
      drawGlobe();
    }
  }

  for (var cp = 0; cp < cityPills.length; cp++) {
    cityPills[cp].addEventListener('click', function () {
      focusCity(this.getAttribute('data-focus-city'));
    });
  }

  if (resetBtn) {
    resetBtn.addEventListener('click', function () {
      activeCityKey = null;
      for (var i = 0; i < cityPills.length; i++) cityPills[i].classList.remove('is-active');
      targetLon = DEFAULT_LON;
      targetLat = DEFAULT_LAT;
      velLon = 0.002;
      if (reducedMotion) {
        rotLon = DEFAULT_LON;
        rotLat = DEFAULT_LAT;
        targetLon = null;
        targetLat = null;
        drawGlobe();
      }
    });
  }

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
    if (!ctx) return;
    var p = palette();
    ctx.fillStyle = p.bg;
    ctx.fillRect(0, 0, W, H);

    var cx = W * 0.5;
    var cy = H * 0.53;
    var R = Math.min(W, H) * 0.38;

    if (!pointer.down && targetLon === null && !reducedMotion) {
      rotLon += velLon;
      velLon = velLon * 0.96 + 0.002 * 0.04;
    }

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.fillStyle = p.ocean;
    ctx.fill();
    ctx.clip();

    // Graticule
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

    // Continents
    for (var cIdx = 0; cIdx < CONTINENTS.length; cIdx++) {
      var poly = CONTINENTS[cIdx];
      var projected = [];
      var visibleCount = 0;

      for (var s = 0; s < poly.length - 1; s++) {
        var a = poly[s];
        var b = poly[s + 1];
        for (var st = 0; st < 4; st++) {
          var u = st / 4;
          var pt3 = project3D(latLonTo3D(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u), R, cx, cy);
          if (pt3.z > 0) visibleCount++;
          projected.push(pt3);
        }
      }

      if (visibleCount < 2) continue;

      ctx.beginPath();
      for (var k = 0; k < projected.length; k++) {
        var q = projected[k];
        var px = q.x;
        var py = q.y;
        if (q.z < 0) {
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

    // Sphere rim
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.strokeStyle = p.rim;
    ctx.lineWidth = 1.1;
    ctx.stroke();

    // Geodesic arcs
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
      var isFocused = activeCityKey === cities[c].key;

      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, isFocused ? 10 : 7.5, 0, Math.PI * 2);
      ctx.strokeStyle = col;
      ctx.lineWidth = isFocused ? 1.8 : 1.25;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 3.8, 0, Math.PI * 2);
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

  function resize() {
    if (!canvas || !ctx) return;
    var rect = canvas.getBoundingClientRect();
    if (rect.width < 10) return;
    W = rect.width;
    H = rect.height;
    canvas.width = Math.floor(W * dpr);
    canvas.height = Math.floor(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawGlobe();
  }

  if (canvas) {
    canvas.addEventListener('pointerdown', function (e) {
      var rect = canvas.getBoundingClientRect();
      pointer.down = true;
      pointer.lastX = e.clientX - rect.left;
      pointer.lastY = e.clientY - rect.top;
      targetLon = null;
      targetLat = null;
    });

    canvas.addEventListener('pointermove', function (e) {
      if (!pointer.down) return;
      var rect = canvas.getBoundingClientRect();
      var x = e.clientX - rect.left;
      var y = e.clientY - rect.top;
      var dx = x - pointer.lastX;
      var dy = y - pointer.lastY;
      rotLon += dx * 0.008;
      rotLat = Math.max(-1.05, Math.min(1.05, rotLat + dy * 0.008));
      velLon = dx * 0.003;
      pointer.lastX = x;
      pointer.lastY = y;
      drawGlobe();
    });

    window.addEventListener('pointerup', function () {
      pointer.down = false;
    });

    canvas.addEventListener('pointerleave', function () {
      pointer.down = false;
    });
  }

  /* ------------------------------------------------------------------
   * 5. ALIVE TIMELINE: Progress Beam, Spotlight, Play Journey & Globe Sync
   * ------------------------------------------------------------------ */
  var tlNodes = document.querySelectorAll('.tl-node[data-tl-index]');
  var tlProgress = document.getElementById('tl-progress');
  var tlSpotlight = document.getElementById('tl-spotlight');
  var tlScroll = document.getElementById('timeline-scroll');
  var playBtn = document.getElementById('tl-play');
  var playLabel = document.getElementById('tl-play-label');
  var playTimer = null;
  var playIndex = 0;

  function setActiveMilestone(node, shouldOpenDrawer) {
    if (!node) return;
    for (var k = 0; k < tlNodes.length; k++) {
      tlNodes[k].classList.toggle('is-active', tlNodes[k] === node);
    }

    var x = node.getAttribute('data-tl-x');
    if (tlProgress && x) {
      tlProgress.setAttribute('x2', x);
    }

    var note = node.getAttribute('data-tl-note');
    if (tlSpotlight && note) {
      tlSpotlight.textContent = note;
    }

    var city = node.getAttribute('data-tl-city');
    if (city) {
      focusCity(city);
    }

    // Keep active node nicely scrolled in view on mobile
    if (tlScroll && x && tlScroll.scrollWidth > tlScroll.clientWidth) {
      var ratio = parseFloat(x) / 920;
      var targetScroll = Math.max(0, ratio * tlScroll.scrollWidth - tlScroll.clientWidth * 0.5);
      tlScroll.scrollTo({ left: targetScroll, behavior: 'smooth' });
    }

    if (shouldOpenDrawer) {
      var drawerId = node.getAttribute('data-tl-drawer');
      if (drawerId) {
        openDrawerById(drawerId);
      }
    }
  }

  function stopJourney() {
    if (playTimer) {
      clearInterval(playTimer);
      playTimer = null;
    }
    if (playBtn) playBtn.setAttribute('aria-pressed', 'false');
    if (playLabel) playLabel.textContent = 'Play journey';
  }

  if (playBtn && tlNodes.length > 0) {
    playBtn.addEventListener('click', function () {
      if (playTimer) {
        stopJourney();
        return;
      }
      playIndex = 0;
      playBtn.setAttribute('aria-pressed', 'true');
      if (playLabel) playLabel.textContent = 'Playing';
      setActiveMilestone(tlNodes[0], false);

      playTimer = setInterval(function () {
        playIndex++;
        if (playIndex >= tlNodes.length) {
          stopJourney();
          return;
        }
        setActiveMilestone(tlNodes[playIndex], false);
      }, 2200);
    });
  }

  for (var tn = 0; tn < tlNodes.length; tn++) {
    (function (node) {
      node.addEventListener('click', function () {
        stopJourney();
        setActiveMilestone(node, true);
      });
      node.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          stopJourney();
          setActiveMilestone(node, true);
        }
      });
    })(tlNodes[tn]);
  }

  // On narrow screens, start the horizontal timeline scrolled to the active right end (2025-2027)
  if (tlScroll && tlScroll.scrollWidth > tlScroll.clientWidth) {
    tlScroll.scrollLeft = tlScroll.scrollWidth - tlScroll.clientWidth;
  }

  function loop() {
    if (!reducedMotion && ctx) {
      if (targetLon !== null && !pointer.down) {
        rotLon += (targetLon - rotLon) * 0.08;
        rotLat += (targetLat - rotLat) * 0.08;
        if (Math.abs(targetLon - rotLon) < 0.008 && Math.abs(targetLat - rotLat) < 0.008) {
          targetLon = null;
          targetLat = null;
        }
      }
      drawGlobe();
    }
    requestAnimationFrame(loop);
  }

  window.addEventListener('resize', resize);
  resize();
  loop();
})();
