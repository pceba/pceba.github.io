/**
 * Journey globe for My Story.
 *
 * A dark sphere with dotted continents. Moving between cities rotates the globe,
 * draws the flight arc in the direction of travel and sends a ripple out from the
 * destination. The frame loop only runs while the canvas is on screen.
 *
 * Exports:
 *   mountGlobe(canvas, { initialCity }) -> { focusCity(cityKey), dispose() }
 */

import * as THREE from 'three';
import { isLand } from './landmask.js';

const TWO_PI = Math.PI * 2;
const FOV = 30;

const CITIES = {
  madrid: { lat: 40.4168, lon: -3.7038 },
  cologne: { lat: 50.9375, lon: 6.9603 },
  singapore: { lat: 1.3521, lon: 103.8198 },
};

const ROUTES = [
  { from: 'madrid', to: 'cologne', peak: 0.045, radius: 0.0055 },
  { from: 'cologne', to: 'singapore', peak: 0.26, radius: 0.0065 },
  { from: 'madrid', to: 'singapore', peak: 0.3, radius: 0.0065 },
];

const COLOR = {
  sphere: 0x17110c,
  land: 0xcbb592,
  glow: 0xff8a3d,
  arc: 0xe0ac62,
  live: 0xff7a2f,
};

/** Latitude/longitude in degrees to a point on the sphere. lat 0, lon 0 faces +Z. */
function toVec3(lat, lon, radius = 1) {
  const la = THREE.MathUtils.degToRad(lat);
  const lo = THREE.MathUtils.degToRad(lon);
  return new THREE.Vector3(
    radius * Math.cos(la) * Math.sin(lo),
    radius * Math.sin(la),
    radius * Math.cos(la) * Math.cos(lo),
  );
}

function shortestDelta(from, to) {
  return ((((to - from) % TWO_PI) + Math.PI * 3) % TWO_PI) - Math.PI;
}

function anglesFor(cityKey) {
  const { lat, lon } = CITIES[cityKey];
  return { x: THREE.MathUtils.degToRad(lat) * 0.86, y: -THREE.MathUtils.degToRad(lon) };
}

/** Touch-first, small or modest devices get fewer dots and a lower pixel ratio. */
function detectLowTier() {
  return (
    !!window.matchMedia?.('(pointer: coarse)').matches
    || window.innerWidth < 768
    || (navigator.hardwareConcurrency || 8) <= 2
  );
}

/** Continents as evenly spaced discs, each lying flat on the surface. */
function buildLand(step) {
  const spots = [];
  for (let lat = -58; lat <= 82; lat += step) {
    // Widen the spacing toward the poles so density stays even over the sphere.
    const lonStep = step / Math.max(0.12, Math.cos(THREE.MathUtils.degToRad(lat)));
    for (let lon = -180; lon < 180; lon += lonStep) {
      if (isLand(lat, lon)) spots.push(toVec3(lat, lon, 1.002));
    }
  }

  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uLand: { value: new THREE.Color(COLOR.land) },
      uGlow: { value: new THREE.Color(COLOR.glow) },
      uFocus: { value: new THREE.Vector3(0, 0, 1) },
      uRipple: { value: 9 },
    },
    vertexShader: `
      uniform vec3 uFocus;
      uniform float uRipple;
      varying float vFacing;
      varying float vHeat;
      void main() {
        vec3 dir = normalize(instanceMatrix[3].xyz);
        float away = acos(clamp(dot(dir, uFocus), -1.0, 1.0));
        float ring = 1.0 - smoothstep(0.0, 0.11, abs(away - uRipple));
        ring *= 1.0 - smoothstep(0.15, 1.1, uRipple);
        float home = 1.0 - smoothstep(0.03, 0.2, away);
        vHeat = clamp(home * 0.75 + ring, 0.0, 1.0);
        vec4 mv = modelViewMatrix * instanceMatrix * vec4(position * (1.0 + vHeat * 0.55), 1.0);
        vec3 n = normalize(normalMatrix * dir);
        vFacing = dot(n, normalize(-mv.xyz));
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform vec3 uLand;
      uniform vec3 uGlow;
      varying float vFacing;
      varying float vHeat;
      void main() {
        float a = smoothstep(0.02, 0.55, vFacing) * mix(0.62, 1.0, vHeat);
        gl_FragColor = vec4(mix(uLand, uGlow, vHeat), a);
        #include <colorspace_fragment>
      }
    `,
  });

  const mesh = new THREE.InstancedMesh(
    new THREE.CircleGeometry(THREE.MathUtils.degToRad(step) * 0.33, step > 2 ? 8 : 12),
    material,
    spots.length,
  );
  const dummy = new THREE.Object3D();
  spots.forEach((p, i) => {
    dummy.position.copy(p);
    dummy.lookAt(p.clone().multiplyScalar(2));
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  });
  mesh.frustumCulled = false;
  return { mesh, material };
}

/** Warm rim light so the globe separates from the background. */
function buildAtmosphere() {
  return new THREE.Mesh(
    new THREE.SphereGeometry(1.16, 48, 36),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.BackSide,
      blending: THREE.AdditiveBlending,
      uniforms: { uColor: { value: new THREE.Color(0xd98a44) } },
      vertexShader: `
        varying float vEdge;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vEdge = dot(-normalize(normalMatrix * normal), normalize(-mv.xyz));
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        varying float vEdge;
        void main() {
          gl_FragColor = vec4(uColor, pow(clamp(vEdge, 0.0, 1.0), 2.4) * 0.85);
          #include <colorspace_fragment>
        }
      `,
    }),
  );
}

function buildRoute({ from, to, peak, radius }) {
  const a = toVec3(CITIES[from].lat, CITIES[from].lon);
  const b = toVec3(CITIES[to].lat, CITIES[to].lon);
  const omega = Math.acos(THREE.MathUtils.clamp(a.dot(b), -1, 1));
  const points = [];
  for (let i = 0; i <= 64; i += 1) {
    const t = i / 64;
    const p = a.clone().multiplyScalar(Math.sin((1 - t) * omega) / Math.sin(omega))
      .addScaledVector(b, Math.sin(t * omega) / Math.sin(omega))
      .normalize();
    points.push(p.multiplyScalar(1.006 + Math.sin(Math.PI * t) * peak));
  }
  const curve = new THREE.CatmullRomCurve3(points);
  const tube = (color, opacity, r) => new THREE.Mesh(
    new THREE.TubeGeometry(curve, 96, r, 8, false),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false }),
  );
  const trace = tube(COLOR.arc, 0.22, radius * 0.6);
  const live = tube(COLOR.live, 1, radius);
  live.visible = false;
  return { from, to, curve, trace, live, count: live.geometry.index.count };
}

function buildMarker(cityKey) {
  const { lat, lon } = CITIES[cityKey];
  const group = new THREE.Group();
  group.position.copy(toVec3(lat, lon, 1.012));
  group.lookAt(group.position.clone().multiplyScalar(2));
  const core = new THREE.Mesh(
    new THREE.CircleGeometry(0.017, 24),
    new THREE.MeshBasicMaterial({ color: 0xfff4e2 }),
  );
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.03, 0.036, 40),
    new THREE.MeshBasicMaterial({ color: COLOR.live, transparent: true, depthWrite: false }),
  );
  group.add(core, ring);
  return { group, core, ring };
}

/**
 * @param {HTMLCanvasElement} canvas
 * @param {{ initialCity?: string }} [options]
 */
export function mountGlobe(canvas, { initialCity = 'madrid' } = {}) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  } catch {
    // No WebGL: the story still reads perfectly well without the globe.
    return { focusCity() {}, dispose() {} };
  }

  const lowTier = detectLowTier();
  const dpr = () => Math.min(window.devicePixelRatio || 1, lowTier ? 1.5 : 2);
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 40);
  scene.add(new THREE.AmbientLight(0xffe8cf, 0.7));
  const keyLight = new THREE.DirectionalLight(0xffdcb0, 2.4);
  keyLight.position.set(-2.6, 3, 3.4);
  scene.add(keyLight, buildAtmosphere());

  const globe = new THREE.Group();
  scene.add(globe);
  globe.add(new THREE.Mesh(
    new THREE.SphereGeometry(1, 64, 48),
    new THREE.MeshStandardMaterial({ color: COLOR.sphere, roughness: 0.82, metalness: 0.1 }),
  ));
  const land = buildLand(lowTier ? 2.7 : 2);
  globe.add(land.mesh);
  const routes = ROUTES.map(buildRoute);
  routes.forEach((r) => globe.add(r.trace, r.live));
  const comet = new THREE.Mesh(
    new THREE.SphereGeometry(0.016, 16, 12),
    new THREE.MeshBasicMaterial({ color: 0xfff0d8 }),
  );
  comet.visible = false;
  globe.add(comet);
  const markers = {};
  Object.keys(CITIES).forEach((key) => {
    markers[key] = buildMarker(key);
    globe.add(markers[key].group);
  });

  const motionQuery = window.matchMedia?.('(prefers-reduced-motion: reduce)');
  let reduced = !!motionQuery?.matches;
  let city = CITIES[initialCity] ? initialCity : 'madrid';
  let target = anglesFor(city);
  let rotX = target.x;
  let rotY = target.y;
  /** The leg being flown: which route, which way, how far along (0 to 1). */
  let flight = null;
  let ripple = 0;
  let dragging = false;
  let steering = true;
  let lastX = 0;
  let lastY = 0;
  let onScreen = true;
  let disposed = false;
  let rafId = 0;
  let last = 0;

  function drawFlight() {
    routes.forEach((r) => { r.live.visible = flight?.route === r; });
    comet.visible = !!flight && flight.t < 1;
    if (!flight) return;
    const { route, reverse, t } = flight;
    const eased = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
    // Index counts must stay on whole rings, or the tube's tip shows a torn edge.
    const n = Math.round((route.count / 48) * eased) * 48;
    route.live.geometry.setDrawRange(reverse ? route.count - n : 0, n);
    comet.position.copy(route.curve.getPoint(reverse ? 1 - eased : eased));
  }

  function draw(seconds) {
    globe.rotation.set(rotX, rotY, 0);
    const { lat, lon } = CITIES[city];
    land.material.uniforms.uFocus.value.copy(toVec3(lat, lon));
    land.material.uniforms.uRipple.value = reduced ? 9 : ripple;
    Object.entries(markers).forEach(([key, m]) => {
      const active = key === city;
      m.core.scale.setScalar(active ? 1.15 : 0.7);
      m.ring.visible = active;
      const beat = reduced ? 0.3 : (seconds * 0.6) % 1;
      m.ring.scale.setScalar(1 + beat * 1.3);
      m.ring.material.opacity = 1 - beat;
    });
    drawFlight();
    renderer.render(scene, camera);
  }

  function frame(now) {
    rafId = 0;
    if (disposed || reduced || !onScreen || document.hidden) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (flight && flight.t < 1) {
      flight.t = Math.min(1, flight.t + dt / flight.duration);
      if (flight.t === 1) ripple = 0;
    } else {
      ripple += dt * 0.55;
    }
    if (!dragging) {
      if (steering) {
        const k = 1 - Math.exp(-2.9 * dt);
        rotX += (target.x - rotX) * k;
        rotY += shortestDelta(rotY, target.y) * k;
      } else {
        rotY += dt * 0.08;
      }
    }
    draw(now / 1000);
    rafId = requestAnimationFrame(frame);
  }

  function wake() {
    if (disposed) return;
    if (reduced) {
      draw(0);
      return;
    }
    if (rafId) return;
    last = performance.now();
    rafId = requestAnimationFrame(frame);
  }

  function resize() {
    const box = canvas.parentElement;
    const w = Math.max(1, box.clientWidth);
    const h = Math.max(1, box.clientHeight);
    renderer.setPixelRatio(dpr());
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    // Pick the camera distance that gives the sphere the radius (in px) this box wants:
    // tall stages show it whole, wide phone strips crop it like a horizon.
    const radius = h > w ? Math.min(h * 0.44, w * 0.56) : Math.max(h * 0.46, w * 0.4);
    const spread = (radius / (h / 2)) * Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    camera.position.z = 1 / Math.sin(Math.atan(spread));
    draw(performance.now() / 1000);
  }

  function focusCity(key) {
    if (disposed || !CITIES[key]) return;
    steering = true;
    if (key !== city) {
      const route = routes.find((r) => (r.from === city && r.to === key) || (r.to === city && r.from === key));
      flight = { route, reverse: route.to === city, t: reduced ? 1 : 0, duration: route.from === 'madrid' && route.to === 'cologne' ? 0.9 : 1.6 };
      city = key;
      ripple = 9;
      target = anglesFor(key);
    }
    if (reduced) {
      rotX = target.x;
      rotY = target.y;
    }
    wake();
  }

  function onDown(e) {
    dragging = true;
    steering = false;
    lastX = e.clientX;
    lastY = e.clientY;
    canvas.setPointerCapture?.(e.pointerId);
  }
  function onMove(e) {
    if (!dragging) return;
    rotY += (e.clientX - lastX) * 0.006;
    rotX = THREE.MathUtils.clamp(rotX + (e.clientY - lastY) * 0.005, -1.15, 1.15);
    lastX = e.clientX;
    lastY = e.clientY;
    if (reduced) draw(0);
  }
  function onUp() {
    dragging = false;
  }
  function onMotionChange(e) {
    reduced = e.matches;
    wake();
  }

  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', onUp);
  document.addEventListener('visibilitychange', wake);
  motionQuery?.addEventListener?.('change', onMotionChange);
  const sizeObserver = new ResizeObserver(resize);
  sizeObserver.observe(canvas.parentElement);
  const viewObserver = new IntersectionObserver((entries) => {
    onScreen = entries[entries.length - 1].isIntersecting;
    if (onScreen) wake();
  });
  viewObserver.observe(canvas);

  resize();
  wake();

  return {
    focusCity,
    dispose() {
      if (disposed) return;
      disposed = true;
      cancelAnimationFrame(rafId);
      sizeObserver.disconnect();
      viewObserver.disconnect();
      document.removeEventListener('visibilitychange', wake);
      motionQuery?.removeEventListener?.('change', onMotionChange);
      scene.traverse((o) => {
        o.geometry?.dispose();
        o.material?.dispose();
        if (o.isInstancedMesh) o.dispose();
      });
      renderer.dispose();
      // Mobile browsers cap live WebGL contexts, so give this one back right away.
      renderer.forceContextLoss();
    },
  };
}
