/**
 * Matte Obsidian 3D Route Globe for the Story Timeline.
 *
 * Renders a transparent Three.js globe with a dark charcoal matte sphere,
 * subtle graticule lines, outer atmosphere rim, glowing city markers
 * (Madrid, Cologne, Singapore), and curved great-circle flight arcs.
 *
 * Exports:
 *   mountTimelineGlobe(canvas, { initialCity = 'singapore' } = {})
 *     -> { focusCity(cityKey), dispose() }
 */

import * as THREE from 'three';

const TWO_PI = Math.PI * 2;
const THREE_PI = Math.PI * 3;
const GLOBE_RADIUS = 1;

const CITIES = {
  madrid: { lat: 40.4168, lon: -3.7038 },
  cologne: { lat: 50.9375, lon: 6.9603 },
  singapore: { lat: 1.3521, lon: 103.8198 },
};

const ROUTES = [
  { from: 'madrid', to: 'cologne', color: 0x2dd4bf, peak: 0.16, opacity: 0.85, radius: 0.0085 },
  { from: 'cologne', to: 'singapore', color: 0xe65c14, peak: 0.34, opacity: 0.92, radius: 0.0095 },
  { from: 'singapore', to: 'madrid', color: 0x2dd4bf, peak: 0.36, opacity: 0.42, radius: 0.0065 },
];

/**
 * Convert geographic latitude/longitude (degrees) to a 3D point on a sphere.
 * lat=0, lon=0 sits at (0, 0, +R); East is +X; North is +Y.
 */
function latLonToVec3(lat, lon, radius = GLOBE_RADIUS) {
  const latRad = THREE.MathUtils.degToRad(lat);
  const lonRad = THREE.MathUtils.degToRad(lon);
  const cosLat = Math.cos(latRad);
  return new THREE.Vector3(
    radius * cosLat * Math.sin(lonRad),
    radius * Math.sin(latRad),
    radius * cosLat * Math.cos(lonRad),
  );
}

/** Normalize a city key to one of the supported globe anchors. */
function resolveCityKey(cityKey) {
  const key = String(cityKey ?? '').trim().toLowerCase();
  if (Object.prototype.hasOwnProperty.call(CITIES, key)) return key;
  if (key.includes('koln') || key.includes('köln') || key.includes('cologne')) return 'cologne';
  if (key.includes('singapore') || key.includes('smu')) return 'singapore';
  return 'madrid';
}

/** Shortest signed angular delta in [-PI, PI]. */
function shortestAngleDelta(from, to) {
  return ((((to - from) % TWO_PI) + THREE_PI) % TWO_PI) - Math.PI;
}

/** Compute target globe Euler angles so the given city faces the camera. */
function targetAnglesForCity(cityKey) {
  const city = CITIES[resolveCityKey(cityKey)];
  const latRad = THREE.MathUtils.degToRad(city.lat);
  const lonRad = THREE.MathUtils.degToRad(city.lon);
  return {
    x: THREE.MathUtils.clamp(latRad * 0.82, -1.05, 1.05),
    y: -lonRad,
  };
}

/** Build latitude and longitude graticule lines slightly above the sphere surface. */
function buildGraticule() {
  const group = new THREE.Group();
  const radius = GLOBE_RADIUS * 1.004;
  const lineMat = new THREE.LineBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.09,
    depthWrite: false,
  });
  const equatorMat = new THREE.LineBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.16,
    depthWrite: false,
  });

  // Latitude rings
  const latitudes = [-60, -30, 0, 30, 60];
  const latSegments = 72;
  for (const lat of latitudes) {
    const pts = [];
    for (let i = 0; i <= latSegments; i += 1) {
      const lon = -180 + (i / latSegments) * 360;
      pts.push(latLonToVec3(lat, lon, radius));
    }
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    group.add(new THREE.Line(geo, lat === 0 ? equatorMat : lineMat));
  }

  // Longitude meridians
  const lonStep = 30;
  const lonSegments = 56;
  for (let lon = -180; lon < 180; lon += lonStep) {
    const pts = [];
    for (let i = 0; i <= lonSegments; i += 1) {
      const lat = -90 + (i / lonSegments) * 180;
      pts.push(latLonToVec3(lat, lon, radius));
    }
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    group.add(new THREE.Line(geo, lineMat));
  }

  return group;
}

/** Build a crisp Fresnel outer atmosphere rim around the globe. */
function buildAtmosphere() {
  const geo = new THREE.SphereGeometry(GLOBE_RADIUS * 1.11, 48, 36);
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.BackSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uRimColor: { value: new THREE.Color(0x7fd8d0) },
      uWarmColor: { value: new THREE.Color(0xe65c14) },
    },
    vertexShader: `
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uRimColor;
      uniform vec3 uWarmColor;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        float fresnel = clamp(1.0 - dot(-vNormal, vViewDir), 0.0, 1.0);
        float rim = pow(fresnel, 3.2);
        vec3 col = mix(uRimColor, uWarmColor, 0.22);
        gl_FragColor = vec4(col, rim * 0.48);
      }
    `,
  });
  return new THREE.Mesh(geo, mat);
}

/** Build a curved 3D great-circle flight arc between two cities. */
function buildFlightArc(route) {
  const start = latLonToVec3(CITIES[route.from].lat, CITIES[route.from].lon, 1).normalize();
  const end = latLonToVec3(CITIES[route.to].lat, CITIES[route.to].lon, 1).normalize();
  const omega = Math.acos(THREE.MathUtils.clamp(start.dot(end), -1, 1));
  const sinOmega = Math.sin(omega);
  const steps = 64;
  const points = [];

  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    let dir;
    if (sinOmega < 1e-4) {
      dir = start.clone().lerp(end, t).normalize();
    } else {
      const a = Math.sin((1 - t) * omega) / sinOmega;
      const b = Math.sin(t * omega) / sinOmega;
      dir = start.clone().multiplyScalar(a).addScaledVector(end, b).normalize();
    }
    const altitude = GLOBE_RADIUS + 0.008 + Math.sin(Math.PI * t) * route.peak;
    points.push(dir.multiplyScalar(altitude));
  }

  const curve = new THREE.CatmullRomCurve3(points);
  const tubeGeo = new THREE.TubeGeometry(curve, 64, route.radius, 8, false);
  const tubeMat = new THREE.MeshBasicMaterial({
    color: route.color,
    transparent: true,
    opacity: route.opacity,
    depthWrite: false,
  });

  return new THREE.Mesh(tubeGeo, tubeMat);
}

/** Build a glowing city marker with a pulsing active halo ring. */
function buildCityMarker(cityKey) {
  const city = CITIES[cityKey];
  const group = new THREE.Group();
  const surfacePos = latLonToVec3(city.lat, city.lon, GLOBE_RADIUS * 1.014);
  group.position.copy(surfacePos);
  group.lookAt(surfacePos.clone().multiplyScalar(2));

  const coreMat = new THREE.MeshBasicMaterial({ color: 0x2dd4bf });
  const coreMesh = new THREE.Mesh(new THREE.SphereGeometry(0.025, 16, 16), coreMat);

  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.45,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const ringMesh = new THREE.Mesh(new THREE.RingGeometry(0.036, 0.047, 32), ringMat);
  ringMesh.position.z = 0.004;

  const haloMat = new THREE.MeshBasicMaterial({
    color: 0xe65c14,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const haloMesh = new THREE.Mesh(new THREE.RingGeometry(0.048, 0.068, 32), haloMat);
  haloMesh.position.z = 0.006;

  group.add(coreMesh, ringMesh, haloMesh);

  return {
    key: cityKey,
    group,
    coreMesh,
    coreMat,
    ringMat,
    haloMesh,
    haloMat,
  };
}

/**
 * Heuristic for low-end mobile hardware: touch-first devices, small screens,
 * or modest CPU/RAM. Used only to cap the render pixel ratio.
 */
function detectLowTier() {
  const coarsePointer =
    typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
  const mobileUA = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '');
  const narrowViewport = (window.innerWidth || 0) > 0 && window.innerWidth < 768;
  const cores = Number(navigator.hardwareConcurrency) || 0;
  const memory = Number(navigator.deviceMemory) || 0;
  return Boolean(
    coarsePointer || mobileUA || narrowViewport || (cores > 0 && cores <= 2) || (memory > 0 && memory <= 2),
  );
}

/**
 * Mount the interactive 3D route globe onto `canvas`.
 *
 * @param {HTMLCanvasElement} canvas
 * @param {{ initialCity?: string }} [options]
 * @returns {{ focusCity(cityKey: string): void, dispose(): void }}
 */
export function mountTimelineGlobe(canvas, { initialCity = 'singapore' } = {}) {
  const noop = {
    focusCity() {},
    dispose() {},
  };
  if (!canvas || !(canvas instanceof HTMLCanvasElement)) return noop;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
  } catch {
    return noop;
  }

  const isLowTier = detectLowTier();
  const getDpr = () => Math.min(window.devicePixelRatio || 1, isLowTier ? 1.25 : 2);
  renderer.setPixelRatio(getDpr());
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 20);
  camera.position.set(0, 0, 3.15);

  // Lighting tuned for Matte Obsidian charcoal surface
  const ambient = new THREE.AmbientLight(0xdce4f2, 0.85);
  const keyLight = new THREE.DirectionalLight(0xfff4e8, 1.5);
  keyLight.position.set(3.2, 2.5, 4.2);
  const tealRim = new THREE.DirectionalLight(0x2dd4bf, 0.8);
  tealRim.position.set(-3.4, -1.2, -2.4);
  const warmFill = new THREE.PointLight(0xe65c14, 0.55, 10);
  warmFill.position.set(2.2, -2.0, 2.6);
  scene.add(ambient, keyLight, tealRim, warmFill);

  // Outer atmosphere sits around the globe in world space
  const atmosphere = buildAtmosphere();
  scene.add(atmosphere);

  // Rotatable globe assembly
  const globeGroup = new THREE.Group();
  scene.add(globeGroup);

  const sphereGeo = new THREE.SphereGeometry(GLOBE_RADIUS, 56, 40);
  const sphereMat = new THREE.MeshStandardMaterial({
    color: 0x14171f,
    roughness: 0.88,
    metalness: 0.14,
  });
  const sphereMesh = new THREE.Mesh(sphereGeo, sphereMat);
  globeGroup.add(sphereMesh);

  const graticule = buildGraticule();
  globeGroup.add(graticule);

  for (const route of ROUTES) {
    globeGroup.add(buildFlightArc(route));
  }

  const markers = {};
  for (const cityKey of Object.keys(CITIES)) {
    const marker = buildCityMarker(cityKey);
    markers[cityKey] = marker;
    globeGroup.add(marker.group);
  }

  const reducedMotionQuery =
    typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-reduced-motion: reduce)')
      : null;
  let reducedMotion = Boolean(reducedMotionQuery?.matches);

  let activeCity = resolveCityKey(initialCity);
  const initialAngles = targetAnglesForCity(activeCity);
  let currentRotX = initialAngles.x;
  let currentRotY = initialAngles.y;
  let targetRotX = initialAngles.x;
  let targetRotY = initialAngles.y;
  let autoFocus = true;

  let isDragging = false;
  let lastPointerX = 0;
  let lastPointerY = 0;
  let dragResumeTimer = 0;
  let driftPhase = 0;
  let disposed = false;
  let rafId = 0;
  let lastFrameTime = performance.now();
  // The frame loop only runs while the page is visible and the canvas is on screen.
  let pageVisible = !document.hidden;
  let inViewport = true;

  function applyMarkerStyles(elapsedSec) {
    const pulse = (elapsedSec * 0.9) % 1;
    const pulseScale = 1 + pulse * 1.45;
    const pulseOpacity = (1 - pulse) * 0.85;

    for (const key of Object.keys(markers)) {
      const m = markers[key];
      const isActive = key === activeCity;
      if (isActive) {
        m.coreMat.color.setHex(0xffffff);
        m.coreMesh.scale.setScalar(1.28);
        m.ringMat.color.setHex(0xe65c14);
        m.ringMat.opacity = 0.92;
        if (reducedMotion) {
          m.haloMesh.scale.setScalar(1.35);
          m.haloMat.opacity = 0.55;
        } else {
          m.haloMesh.scale.setScalar(pulseScale);
          m.haloMat.opacity = pulseOpacity;
        }
      } else {
        m.coreMat.color.setHex(0x2dd4bf);
        m.coreMesh.scale.setScalar(0.88);
        m.ringMat.color.setHex(0xffffff);
        m.ringMat.opacity = 0.32;
        m.haloMesh.scale.setScalar(1);
        m.haloMat.opacity = 0;
      }
    }
  }

  function resize() {
    if (disposed) return;
    const parent = canvas.parentElement;
    const width = Math.max(1, Math.round(parent?.clientWidth || canvas.clientWidth || 260));
    const height = Math.max(1, Math.round(parent?.clientHeight || canvas.clientHeight || 260));
    const dpr = getDpr();
    if (renderer.getPixelRatio() !== dpr) renderer.setPixelRatio(dpr);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    if (reducedMotion) renderStaticFrame();
  }

  function renderStaticFrame() {
    if (disposed) return;
    globeGroup.rotation.set(currentRotX, currentRotY, 0);
    applyMarkerStyles(0);
    renderer.render(scene, camera);
  }

  function canAnimate() {
    return !disposed && !reducedMotion && pageVisible && inViewport;
  }

  function stopLoop() {
    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }
  }

  function startLoop() {
    if (!canAnimate() || rafId) return;
    // Reset the clock on every (re)start so the first frame never sees a pause-sized delta.
    lastFrameTime = performance.now();
    rafId = window.requestAnimationFrame(animate);
  }

  function syncLoop() {
    if (canAnimate()) startLoop();
    else stopLoop();
  }

  function animate(now) {
    rafId = 0;
    if (!canAnimate()) return;
    rafId = window.requestAnimationFrame(animate);

    const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameTime) / 1000));
    lastFrameTime = now;
    const elapsedSec = now * 0.001;

    if (!isDragging) {
      if (autoFocus) {
        const damp = 1 - Math.exp(-5.4 * dt);
        currentRotX += (targetRotX - currentRotX) * damp;
        currentRotY += shortestAngleDelta(currentRotY, targetRotY) * damp;
      } else {
        // Gentle idle drift after user releases a manual drag
        driftPhase += dt;
        currentRotY += dt * 0.14;
      }
    }

    globeGroup.rotation.set(currentRotX, currentRotY, 0);
    applyMarkerStyles(elapsedSec);
    renderer.render(scene, camera);
  }

  function focusCity(cityKey) {
    if (disposed) return;
    activeCity = resolveCityKey(cityKey);
    const angles = targetAnglesForCity(activeCity);
    targetRotX = angles.x;
    targetRotY = angles.y;
    autoFocus = true;

    if (reducedMotion) {
      currentRotX = targetRotX;
      currentRotY = targetRotY;
      renderStaticFrame();
    }
  }

  /* --------------------------- Pointer drag --------------------------- */

  function onPointerDown(event) {
    if (disposed) return;
    isDragging = true;
    autoFocus = false;
    lastPointerX = event.clientX;
    lastPointerY = event.clientY;
    canvas.classList.add('is-dragging');
    if (dragResumeTimer) {
      window.clearTimeout(dragResumeTimer);
      dragResumeTimer = 0;
    }
    try {
      canvas.setPointerCapture(event.pointerId);
    } catch {
      // Ignore pointer capture failures on synthetic events.
    }
  }

  function onPointerMove(event) {
    if (!isDragging || disposed) return;
    const dx = event.clientX - lastPointerX;
    const dy = event.clientY - lastPointerY;
    lastPointerX = event.clientX;
    lastPointerY = event.clientY;

    currentRotY += dx * 0.0075;
    currentRotX = THREE.MathUtils.clamp(currentRotX + dy * 0.0065, -1.15, 1.15);

    if (reducedMotion) {
      renderStaticFrame();
    }
  }

  function onPointerUp(event) {
    if (!isDragging) return;
    isDragging = false;
    canvas.classList.remove('is-dragging');
    try {
      if (canvas.hasPointerCapture && canvas.hasPointerCapture(event.pointerId)) {
        canvas.releasePointerCapture(event.pointerId);
      }
    } catch {
      // Ignore release failures.
    }
  }

  function onMotionChange(event) {
    reducedMotion = Boolean(event.matches);
    if (reducedMotion) {
      stopLoop();
      currentRotX = targetRotX;
      currentRotY = targetRotY;
      renderStaticFrame();
    } else {
      startLoop();
    }
  }

  function onVisibilityChange() {
    pageVisible = !document.hidden;
    syncLoop();
  }

  function onIntersectionChange(entries) {
    const entry = entries[entries.length - 1];
    if (!entry) return;
    inViewport = entry.isIntersecting;
    syncLoop();
  }

  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerUp);
  window.addEventListener('resize', resize);
  document.addEventListener('visibilitychange', onVisibilityChange);

  if (reducedMotionQuery && typeof reducedMotionQuery.addEventListener === 'function') {
    reducedMotionQuery.addEventListener('change', onMotionChange);
  }

  let resizeObserver = null;
  if (typeof ResizeObserver === 'function') {
    resizeObserver = new ResizeObserver(() => resize());
    resizeObserver.observe(canvas.parentElement || canvas);
  }

  let intersectionObserver = null;
  if (typeof IntersectionObserver === 'function') {
    intersectionObserver = new IntersectionObserver(onIntersectionChange, { threshold: 0 });
    intersectionObserver.observe(canvas);
  }

  resize();

  if (reducedMotion) {
    renderStaticFrame();
  } else {
    startLoop();
  }

  function dispose() {
    if (disposed) return;
    disposed = true;

    stopLoop();
    if (dragResumeTimer) {
      window.clearTimeout(dragResumeTimer);
      dragResumeTimer = 0;
    }

    canvas.removeEventListener('pointerdown', onPointerDown);
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerup', onPointerUp);
    window.removeEventListener('pointercancel', onPointerUp);
    window.removeEventListener('resize', resize);
    document.removeEventListener('visibilitychange', onVisibilityChange);

    if (reducedMotionQuery && typeof reducedMotionQuery.removeEventListener === 'function') {
      reducedMotionQuery.removeEventListener('change', onMotionChange);
    }
    if (resizeObserver) {
      resizeObserver.disconnect();
      resizeObserver = null;
    }
    if (intersectionObserver) {
      intersectionObserver.disconnect();
      intersectionObserver = null;
    }
    if (isDragging) {
      isDragging = false;
      canvas.classList.remove('is-dragging');
    }

    const disposedMaterials = new Set();
    scene.traverse((obj) => {
      if (obj.geometry && typeof obj.geometry.dispose === 'function') {
        obj.geometry.dispose();
      }
      if (obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const mat of mats) {
          if (mat && !disposedMaterials.has(mat) && typeof mat.dispose === 'function') {
            disposedMaterials.add(mat);
            mat.dispose();
          }
        }
      }
    });

    // Release GPU programs/buffers, then drop the WebGL context itself: Android
    // browsers cap live contexts, so repeated Story open/close must free it.
    renderer.dispose();
    try {
      renderer.forceContextLoss();
    } catch {
      // Best-effort cleanup; the context will be GC'd with the canvas otherwise.
    }
  }

  return { focusCity, dispose };
}
