import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import {
  rng, canvasTex, noise, createRoomTextures, polaroidMat, framedPhotoMat,
} from './textures.js';

export const LOCKERS = [
  { id: 'github', label: 'GITHUB', hint: 'Repositories and open-source code', x: -2.65 },
  { id: 'projects', label: 'PROJECTS', hint: 'Path, Daimiel, Beacon, Consulting Club', x: 0 },
  { id: 'story', label: 'MY STORY', hint: 'Madrid, Cologne, Singapore', x: 2.65 },
];

/** Seconds the opening sequence takes, from dark room to fully lit. */
const INTRO_SECONDS = 2.6;
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const easeOut = (v) => 1 - (1 - clamp01(v)) ** 3;

export function createLockerRoom(stage, {
  photos, frames, onSelectChange, onOpenLocker, onOpenPhoto,
}) {
  const W = () => Math.max(stage.clientWidth, 1);
  const H = () => Math.max(stage.clientHeight, 1);

  // Quality tier: `?quality=low|high` overrides; otherwise detect mobile / very low-end devices.
  // Desktop stays on the full high-quality pipeline.
  const qualityOverride = new URLSearchParams(window.location.search).get('quality');
  const isMobileDevice =
    !!window.matchMedia?.('(pointer: coarse)').matches
    || /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '')
    || window.innerWidth < 768;
  const lowTier = qualityOverride === 'low' || (qualityOverride !== 'high' && (
    isMobileDevice
    || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 2)
    || (navigator.deviceMemory && navigator.deviceMemory <= 2)
  ));
  const dpr = () => Math.min(window.devicePixelRatio || 1, lowTier ? 1.25 : 2.5);

  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  const maxAnisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), lowTier ? 4 : 16);
  renderer.setPixelRatio(dpr());
  renderer.setSize(W(), H());
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = lowTier ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
  if (lowTier) {
    // Shadow map is only refreshed when a locker door actually moves (see tick()).
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;
  }
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  stage.prepend(renderer.domElement);

  if (!lowTier) RectAreaLightUniformsLib.init();
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0b0907);
  scene.fog = new THREE.Fog(0x0b0907, 9, 18);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const roomEnv = new RoomEnvironment();
  scene.environment = pmrem.fromScene(roomEnv, 0.04).texture;
  roomEnv.dispose();
  pmrem.dispose();

  const camera = new THREE.PerspectiveCamera(52, W() / H(), 0.05, 60);
  const T = createRoomTextures({ anisotropy: maxAnisotropy, scale: lowTier ? 0.5 : 1 });

  const woodMat = new THREE.MeshStandardMaterial({ map: T.woodTex, bumpMap: T.woodTex, bumpScale: 1.5, roughness: 0.55 });
  const darkWood = new THREE.MeshStandardMaterial({ color: 0x2a1a10, roughness: 0.7, bumpMap: T.woodTex, bumpScale: 1 });
  const doorMat = new THREE.MeshStandardMaterial({ map: T.doorTex, bumpMap: T.doorTex, bumpScale: 2, roughness: 0.5 });
  const brass = new THREE.MeshStandardMaterial({ color: 0xd9b25a, metalness: 1, roughness: 0.28 });
  const steel = new THREE.MeshStandardMaterial({ color: 0x9aa0a8, metalness: 1, roughness: 0.35 });

  // Room surfaces receive shadows; only real 3D objects cast them (pass `cast = true`).
  const mk = (geo, mat, x, y, z, parent = scene, cast = false) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = cast;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  };
  const ao = (w, d, x, z, op = 0.6, y = 0.003) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, d),
      new THREE.MeshBasicMaterial({ map: T.aoTex, transparent: true, opacity: op, depthWrite: false })
    );
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, y, z);
    scene.add(m);
    return m;
  };

  // Lighting rig: every fixture registers here so the opening sequence can bring them up
  // one after another instead of showing a room that is simply already on.
  const rig = [];
  const addToRig = (light, at) => {
    rig.push({ light, full: light.intensity, at });
    light.intensity = 0;
    return light;
  };
  const glowRig = [];
  const addGlow = (material, at) => glowRig.push({ material, full: material.color.clone(), at });

  // Loose objects that react to the pointer (swinging photos and jerseys, the ball).
  const props = [];
  const addProp = (meshes, prop) => {
    [].concat(meshes).forEach((m) => { m.userData.prop = prop; props.push(m); });
    return prop;
  };

  // ---- room ----
  const ZW = -3.05;
  mk(new THREE.PlaneGeometry(14, 10), new THREE.MeshStandardMaterial({ map: T.floorTex, bumpMap: T.floorTex, bumpScale: 0.6, roughness: 0.92 }), 0, 0, 0).rotation.x = -Math.PI / 2;
  mk(new THREE.PlaneGeometry(14, 4.6), new THREE.MeshStandardMaterial({ map: T.wallTex, bumpMap: T.wallTex, bumpScale: 0.8, roughness: 0.9 }), 0, 2.3, ZW);
  mk(new THREE.PlaneGeometry(14, 1), new THREE.MeshStandardMaterial({ map: T.wainTex, bumpMap: T.wainTex, bumpScale: 1.2, roughness: 0.6 }), 0, 0.5, ZW + 0.01);
  mk(new THREE.BoxGeometry(14, 0.05, 0.05), darkWood, 0, 1.02, ZW + 0.03);
  [-1, 1].forEach((s) => {
    const w = mk(new THREE.PlaneGeometry(10, 4.6), new THREE.MeshStandardMaterial({ map: T.wallTex, roughness: 0.9 }), s * 6.5, 2.3, 1.5);
    w.rotation.y = (-s * Math.PI) / 2;
  });
  mk(new THREE.PlaneGeometry(14, 10), new THREE.MeshStandardMaterial({ color: 0x0d0d10, roughness: 1 }), 0, 4.6, 0).rotation.x = Math.PI / 2;

  const ceilingPanels = [];
  [-2.8, 0, 2.8].forEach((x, i) => {
    const p = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.04, 0.35), new THREE.MeshBasicMaterial({ color: 0xfff1dc }));
    ceilingPanels.push(p);
    addGlow(p.material, 0.15 + i * 0.32);
    p.position.set(x, 4.58, -1.2);
    scene.add(p);
    if (!lowTier) {
      const ra = new THREE.RectAreaLight(0xffe6c4, 5, 1.6, 0.35);
      ra.position.set(x, 4.55, -1.2);
      ra.lookAt(x, 0, -1.4);
      scene.add(addToRig(ra, 0.15 + i * 0.32));
    }
  });
  if (lowTier) {
    // Warm overhead fill instead of three RectAreaLights (LTC shader is the costliest light on mobile GPUs).
    const ceilFill = new THREE.DirectionalLight(0xffe6c4, 1.15);
    ceilFill.position.set(0, 4.4, 0.8);
    ceilFill.target.position.set(0, 1.4, -3.0);
    scene.add(addToRig(ceilFill, 0.3), ceilFill.target);
  }

  const carpet = mk(new THREE.CircleGeometry(1.55, 64), new THREE.MeshStandardMaterial({ map: T.carpetTex, bumpMap: T.carpetTex, bumpScale: 0.5, roughness: 1 }), 0, 0.004, -0.15);
  carpet.rotation.x = -Math.PI / 2;

  // ---- lockers ----
  const LK = LOCKERS.map((l) => ({ ...l, ang: 0 }));
  const BW = 1.2, BH = 2.3, BD = 0.6, Z0 = -3.02;
  const clickables = [];

  LK.forEach((L, i) => {
    const g = new THREE.Group();
    g.position.set(L.x, 0, Z0);
    scene.add(g);
    L.g = g;
    const box = (w, h, d, x, y, z, m = woodMat, cast = true) => {
      const me = mk(new THREE.BoxGeometry(w, h, d), m, x, y, z, g, cast);
      me.userData.i = i;
      clickables.push(me);
      return me;
    };
    // Back and plinth sit just inside the side walls: flush faces flicker against each other.
    box(BW - 0.02, BH, 0.04, 0, BH / 2, 0.02, darkWood, false);
    box(0.06, BH, BD, -BW / 2 + 0.03, BH / 2, BD / 2);
    box(0.06, BH, BD, BW / 2 - 0.03, BH / 2, BD / 2);
    box(BW, 0.06, BD, 0, BH - 0.03, BD / 2);
    box(BW - 0.12, 0.12, BD - 0.01, 0, 0.06, BD / 2, darkWood);
    box(BW - 0.12, 0.03, BD - 0.06, 0, 1.78, BD / 2);
    box(BW + 0.06, 0.36, 0.1, 0, BH + 0.18, BD - 0.05, darkWood);

    const pt = T.plateTex(L.label);
    L.plate = new THREE.Mesh(
      new THREE.PlaneGeometry(0.98, 0.23),
      new THREE.MeshStandardMaterial({ map: pt, emissiveMap: pt, emissive: 0xffffff, emissiveIntensity: 0.05, metalness: 0.6, roughness: 0.3 })
    );
    L.plate.position.set(0, BH + 0.18, BD + 0.002);
    g.add(L.plate);
    [-0.42, 0.42].forEach((x) => mk(new THREE.SphereGeometry(0.012, 8, 8), brass, x, BH + 0.18, BD + 0.005, g));

    const pivot = new THREE.Group();
    pivot.position.set(-BW / 2 + 0.01, 0, BD);
    g.add(pivot);
    L.pivot = pivot;
    const door = mk(
      new RoundedBoxGeometry(BW - 0.03, BH - 0.05, 0.04, 2, 0.012),
      [woodMat, woodMat, woodMat, woodMat, doorMat, woodMat],
      (BW - 0.03) / 2, BH / 2, 0.02, pivot, true
    );
    door.userData.i = i;
    clickables.push(door);
    mk(new RoundedBoxGeometry(0.035, 0.24, 0.035, 2, 0.012), brass, BW - 0.13, 1.15, 0.065, pivot, true);
    [0.35, 1.95].forEach((y) => mk(new THREE.BoxGeometry(0.02, 0.12, 0.02), brass, 0.005, y, 0.01, pivot));

    L.light = new THREE.PointLight(0xffc27a, 0, 2.2, 2);
    L.light.position.set(0, 1.62, 0.42);
    g.add(L.light);
    L.inner = new THREE.Group();
    g.add(L.inner);
    mk(new THREE.CylinderGeometry(0.008, 0.008, BW - 0.12, 8), steel, 0, 1.62, 0.32, g).rotation.z = Math.PI / 2;
    ao(1.6, 1.1, L.x, -2.6, 0.75);
  });

  // GitHub locker interior (tablet + basketball)
  {
    const L = LK[0];
    const scr = canvasTex(512, 340, (g, w, h) => {
      g.fillStyle = '#0d1117'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#e6edf3'; g.font = 'bold 26px system-ui'; g.fillText('github.com/pceba', 24, 44);
      g.fillStyle = '#7d8590'; g.font = '18px system-ui'; g.fillText('Open on GitHub \u2197', 24, 74);
      const lv = ['#161b22', '#0e4429', '#006d32', '#26a641', '#39d353'];
      const rr = rng(12);
      for (let x = 0; x < 30; x++) {
        for (let y = 0; y < 7; y++) {
          g.fillStyle = lv[Math.floor(rr() ** 1.6 * 5)];
          g.fillRect(24 + x * 15.5, 100 + y * 15.5, 12, 12);
        }
      }
      [['pathcareers', 'TypeScript'], ['nba-agent', 'Python']].forEach(([n, l], k) => {
        g.strokeStyle = '#30363d'; g.lineWidth = 2; g.strokeRect(24 + k * 236, 232, 220, 84);
        g.fillStyle = '#4493f8'; g.font = 'bold 20px system-ui'; g.fillText(n, 40 + k * 236, 266);
        g.fillStyle = '#7d8590'; g.font = '16px system-ui'; g.fillText('\u25cf ' + l, 40 + k * 236, 296);
      });
    });
    const tab = new THREE.Group();
    tab.position.set(0, 1.05, 0.24);
    tab.rotation.x = -0.22;
    L.inner.add(tab);
    mk(new RoundedBoxGeometry(0.56, 0.39, 0.02, 2, 0.01), new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.3, metalness: 0.4 }), 0, 0, 0, tab, true);
    const s = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.345), new THREE.MeshBasicMaterial({ map: scr, toneMapped: false }));
    s.position.z = 0.011;
    tab.add(s);
    mk(new THREE.BoxGeometry(0.4, 0.02, 0.12), darkWood, 0, 0.82, 0.3, L.inner, true);
    mk(new THREE.SphereGeometry(0.12, 32, 20), new THREE.MeshStandardMaterial({ map: T.ballTexture, bumpMap: T.ballTexture, bumpScale: 0.5, roughness: 0.65 }), 0.3, 0.24, 0.3, L.inner, true);
  }

  // Projects locker interior (4 sneaker boxes: Path, Daimiel, Beacon, Consulting Club)
  {
    const L = LK[1];
    ['PATH', 'DAIMIEL', 'BEACON', 'CONSULTING'].forEach((t, k) => {
      const ft = canvasTex(512, 176, (g, w, h) => {
        g.fillStyle = k % 2 ? '#f2f2f2' : '#e8641b';
        g.fillRect(0, 0, w, h);
        noise(g, w, h, 1000, 0.07);
        g.fillStyle = k % 2 ? '#e8641b' : '#fff';
        g.fillRect(0, 0, w, 18);
        g.font = `bold ${t.length > 8 ? 56 : 76}px Impact,"Arial Black",sans-serif`;
        g.fillText(t, 30, 126);
        g.font = '24px system-ui';
        g.fillStyle = k % 2 ? '#555' : '#ffe1cc';
        g.fillText('PROJECT 0' + (k + 1), 356, 56);
      });
      const side = new THREE.MeshStandardMaterial({ color: k % 2 ? 0xf2f2f2 : 0xe8641b, roughness: 0.75 });
      const b = mk(
        new THREE.BoxGeometry(0.52, 0.17, 0.36),
        [side, side, side, side, new THREE.MeshStandardMaterial({ map: ft, roughness: 0.75 }), side],
        k % 2 ? 0.02 : -0.02, 0.12 + 0.085 + k * 0.172, 0.3, L.inner, true
      );
      b.rotation.y = k % 2 ? 0.05 : -0.04;
    });
  }

  // Story locker interior (polaroids on door + trophy)
  {
    const L = LK[2];
    photos.slice(0, 3).forEach((p, k) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.36), polaroidMat(p));
      m.position.set(0.3 + (k % 2) * 0.5, 1.55 - k * 0.42, -0.004);
      m.rotation.set(0, Math.PI, k % 2 ? 0.08 : -0.06);
      L.pivot.add(m);
    });
    const gold = new THREE.MeshStandardMaterial({ color: 0xe8b64a, metalness: 1, roughness: 0.22 });
    mk(new THREE.CylinderGeometry(0.09, 0.11, 0.08, 24), darkWood, 0, 1.84, 0.3, L.inner, true);
    mk(new THREE.CylinderGeometry(0.02, 0.03, 0.12, 12), gold, 0, 1.94, 0.3, L.inner, true);
    mk(
      new THREE.LatheGeometry([[0.02, 0], [0.05, 0.03], [0.1, 0.12], [0.11, 0.18]].map(([x, y]) => new THREE.Vector2(x, y)), 32),
      gold, 0, 2.0, 0.3, L.inner, true
    );
  }

  // ---- cloth jerseys ----
  function cloth(tex, w, h, seed, x, y, z) {
    const geo = new THREE.PlaneGeometry(w, h, lowTier ? 28 : 48, lowTier ? 36 : 60);
    const p = geo.attributes.position;
    const r = rng(seed);
    const folds = [...Array(6)].map(() => ({ k: 6 + r() * 16, ph: r() * 6, a: 0.004 + r() * 0.009, tilt: (r() - 0.5) * 3 }));
    for (let i = 0; i < p.count; i++) {
      const px = p.getX(i), py = p.getY(i), v = 0.5 - py / h, u = px / w;
      let zz = 0;
      folds.forEach((o) => (zz += Math.sin(px * o.k + o.ph + py * o.tilt) * o.a * (0.25 + v * 1.1)));
      zz += Math.cos(u * Math.PI) * 0.035 * Math.sin(Math.min(1, v * 1.4) * Math.PI * 0.9);
      zz += Math.sin(u * Math.PI * 2 + seed) * 0.006 * v;
      p.setZ(i, zz + 0.02);
    }
    geo.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({ map: tex, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.82, bumpMap: T.fabricTex, bumpScale: 0.35 });
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = m.receiveShadow = true;
    m.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: tex, alphaTest: 0.5 });
    // The jersey hangs from its hook, so the pivot sits there and not at the cloth's centre.
    const hang = new THREE.Group();
    hang.position.set(x, y + h / 2 + 0.1, z);
    scene.add(hang);
    const grp = new THREE.Group();
    grp.position.y = -(h / 2 + 0.1);
    grp.add(m);
    hang.add(grp);
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.25, h / 2 - 0.05, 0.035),
      new THREE.Vector3(-0.1, h / 2 + 0.005, 0.035),
      new THREE.Vector3(0, h / 2 + 0.02, 0.035),
      new THREE.Vector3(0.1, h / 2 + 0.005, 0.035),
      new THREE.Vector3(0.25, h / 2 - 0.05, 0.035),
    ]);
    mk(new THREE.TubeGeometry(curve, 32, 0.011, 8), new THREE.MeshStandardMaterial({ color: 0x8a5a30, roughness: 0.4 }), 0, 0, 0, grp);
    const hook = mk(new THREE.TorusGeometry(0.035, 0.004, 8, 24, Math.PI * 1.3), steel, 0, h / 2 + 0.07, 0.035, grp);
    hook.rotation.z = -0.4;
    mk(new THREE.CylinderGeometry(0.003, 0.003, 0.04, 6), steel, 0, h / 2 + 0.035, 0.035, grp);
    mk(new THREE.CylinderGeometry(0.012, 0.012, 0.06, 12), brass, 0, h / 2 + 0.1, 0, grp).rotation.x = Math.PI / 2;
    return addProp(m, { kind: 'swing', group: hang, base: 0, angle: 0, speed: 0, stiffness: 26, damping: 1.5, kick: 0.55 });
  }
  const grizzly = cloth(T.grizTex, 0.64, 0.82, 3, -1.32, 1.68, ZW + 0.01);
  const atleti = cloth(T.atmTex, 0.96, 0.88, 11, 1.32, 1.66, ZW + 0.01);

  // ---- chalkboard (left) ----
  {
    const X0 = -4.26, Y0 = 1.75;
    mk(new THREE.BoxGeometry(1.16, 0.9, 0.04), darkWood, X0, Y0, ZW + 0.02);
    mk(new THREE.PlaneGeometry(1.06, 0.8), new THREE.MeshStandardMaterial({ map: T.chalkTex, roughness: 0.95 }), X0, Y0, ZW + 0.042);
    mk(new THREE.BoxGeometry(1.1, 0.03, 0.07), darkWood, X0, Y0 - 0.45, ZW + 0.06);
    [[-0.3, 0xffffff], [-0.22, 0xffe08a], [0.35, 0x333333]].forEach(([dx, c], k) => {
      const m = k < 2
        ? mk(new THREE.CylinderGeometry(0.008, 0.008, 0.07, 8), new THREE.MeshStandardMaterial({ color: c, roughness: 1 }), X0 + dx, Y0 - 0.43, ZW + 0.06)
        : mk(new THREE.BoxGeometry(0.12, 0.035, 0.05), new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 1 }), X0 + dx, Y0 - 0.42, ZW + 0.06);
      if (k < 2) m.rotation.z = Math.PI / 2;
    });
  }

  // ---- hanging photos (5-8 larger polaroids + framed photos on right) ----
  {
    const scallops = 2, x0 = -4.65, x1 = 4.65, yTop = 3.74, sag = 0.14, zs = ZW + 0.03;
    const yAt = (x) => {
      const f = (((x - x0) / (x1 - x0)) * scallops) % 1;
      return yTop - sag * Math.sin(Math.PI * f);
    };
    const pts = [];
    for (let i = 0; i <= 120; i++) {
      const x = x0 + ((x1 - x0) * i) / 120;
      pts.push(new THREE.Vector3(x, yAt(x), zs));
    }
    mk(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), lowTier ? 64 : 96, 0.005, 6), new THREE.MeshStandardMaterial({ color: 0xe9dcc2, roughness: 1 }), 0, 0, 0);
    for (let s = 0; s <= scallops; s++) mk(new THREE.SphereGeometry(0.022, 10, 10), brass, x0 + ((x1 - x0) * s) / scallops, yTop, zs - 0.01);
    const bulbMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffc56b).multiplyScalar(lowTier ? 1 : 2.6) });
    addGlow(bulbMat, 1.25);
    for (let i = 1; i < 22; i++) {
      const x = x0 + ((x1 - x0) * i) / 22;
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.014, 10, 10), bulbMat);
      b.position.set(x, yAt(x) - 0.008, zs + 0.01);
      scene.add(b);
    }
    const r = rng(5);
    const count = Math.max(photos.length, 1);
    photos.forEach((p, i) => {
      const x = count === 1 ? 0 : x0 + 0.58 + (i * (x1 - x0 - 1.16)) / (count - 1);
      const y = yAt(x);
      const grp = new THREE.Group();
      grp.position.set(x, y, zs + 0.006);
      grp.rotation.z = (r() - 0.5) * 0.14;
      scene.add(grp);
      const print = mk(new THREE.PlaneGeometry(0.52, 0.61), polaroidMat(p), 0, -0.33, 0, grp);
      addProp(print, { kind: 'swing', photo: p, group: grp, base: grp.rotation.z, angle: 0, speed: 0, stiffness: 42, damping: 1.9, kick: 1.5 });
      mk(new THREE.BoxGeometry(0.024, 0.08, 0.016), new THREE.MeshStandardMaterial({ color: 0xc69c6d, roughness: 0.8 }), 0, -0.03, 0.01, grp);
    });
  }
  {
    const layout = frames.length === 1
      ? [[4.05, 1.78, 0.88, 0.64]]
      : [[4.05, 2.08, 0.82, 0.6], [4.05, 1.38, 0.74, 0.52]];
    layout.forEach(([x, y, w, h], i) => {
      if (!frames[i]) return;
      mk(new THREE.BoxGeometry(w, h, 0.035), new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.35, metalness: 0.3 }), x, y, ZW + 0.02);
      mk(new THREE.PlaneGeometry(w - 0.05, h - 0.05), new THREE.MeshStandardMaterial({ color: 0xf1ece0, roughness: 0.9 }), x, y, ZW + 0.039);
      mk(new THREE.PlaneGeometry(w - 0.12, h - 0.12), framedPhotoMat(frames[i]), x, y, ZW + 0.04);
      const glass = mk(new THREE.PlaneGeometry(w - 0.05, h - 0.05), new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.06, roughness: 0.05 }), x, y, ZW + 0.045);
      addProp(glass, { kind: 'photo', photo: frames[i] });
    });
  }

  // ---- bench & props ----
  mk(new RoundedBoxGeometry(7.4, 0.07, 0.42, 2, 0.02), woodMat, 0, 0.46, -1.75, scene, true);
  mk(new THREE.BoxGeometry(7.4, 0.05, 0.05), darkWood, 0, 0.4, -1.58, scene, true);
  [-3.4, -1.2, 1.2, 3.4].forEach((x) => mk(new THREE.BoxGeometry(0.05, 0.42, 0.36), new THREE.MeshStandardMaterial({ color: 0x1d1d1f, metalness: 0.8, roughness: 0.35 }), x, 0.21, -1.75, scene, true));
  ao(8, 1.0, 0, -1.75, 0.7);
  ao(14, 0.5, 0, -2.95, 0.5);

  {
    const bt = canvasTex(256, 256, (g, w, h) => {
      g.fillStyle = '#191a1d'; g.fillRect(0, 0, w, h);
      noise(g, w, h, 5000, 0.1, '255,255,255');
      g.fillStyle = '#2a2c32'; g.fillRect(0, 118, w, 20);
    });
    const bag = mk(new THREE.CapsuleGeometry(0.16, 0.52, 8, 24), new THREE.MeshStandardMaterial({ map: bt, roughness: 0.75, bumpMap: T.fabricTex, bumpScale: 0.3 }), -0.85, 0.66, -1.75, scene, true);
    bag.rotation.set(0, 0, Math.PI / 2);
    mk(new THREE.TorusGeometry(0.12, 0.012, 8, 24, Math.PI), new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.6 }), -0.85, 0.8, -1.75, scene, true);
    [['MADRID', '#c2410c', -1.05, 0.67, -0.08], ['K\u00d6LN', '#1d4ed8', -0.85, 0.68, 0.06], ['SINGAPORE', '#dc2626', -0.65, 0.66, -0.05]].forEach(([t, c, x, y, rz]) => {
      const st = canvasTex(128, 128, (g) => {
        g.fillStyle = c; g.beginPath(); g.arc(64, 64, 58, 0, 7); g.fill();
        g.strokeStyle = '#f5f1e6'; g.lineWidth = 6; g.stroke();
        g.fillStyle = '#fff'; g.font = 'bold 22px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, 64, 65);
      });
      const p = new THREE.Mesh(new THREE.CircleGeometry(0.058, 24), new THREE.MeshStandardMaterial({ map: st, roughness: 0.55 }));
      p.position.set(x, y, -1.586);
      p.rotation.z = rz;
      scene.add(p);
    });
  }
  {
    const tw = canvasTex(256, 256, (g, w, h) => {
      g.fillStyle = '#f3f0ea'; g.fillRect(0, 0, w, h); noise(g, w, h, 9000, 0.12);
      g.fillStyle = '#c8551b'; g.fillRect(0, 200, w, 18); g.fillStyle = '#d9a748'; g.fillRect(0, 222, w, 5);
    });
    mk(new RoundedBoxGeometry(0.42, 0.06, 0.3, 3, 0.025), new THREE.MeshStandardMaterial({ map: tw, roughness: 1, bumpMap: tw, bumpScale: 2 }), 1.05, 0.525, -1.72, scene, true).rotation.y = 0.12;
    mk(new RoundedBoxGeometry(0.42, 0.05, 0.3, 3, 0.022), new THREE.MeshStandardMaterial({ map: tw, roughness: 1, bumpMap: tw, bumpScale: 2 }), 1.05, 0.58, -1.72, scene, true).rotation.y = 0.05;
  }
  {
    // Translucent standard material instead of MeshPhysicalMaterial transmission: a single
    // transmission > 0 mesh forces Three.js to render the whole opaque scene a second time per frame.
    const bm = new THREE.MeshStandardMaterial({ color: 0x2b6cb0, roughness: 0.12, metalness: 0.15, transparent: true, opacity: 0.72 });
    mk(new THREE.CylinderGeometry(0.035, 0.035, 0.2, 24), bm, 1.75, 0.6, -1.7, scene, true);
    mk(new THREE.CylinderGeometry(0.025, 0.03, 0.035, 24), new THREE.MeshStandardMaterial({ color: 0x111111 }), 1.75, 0.715, -1.7, scene, true);
  }
  const sneaker = (x, z, ry, col) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = ry;
    scene.add(g);
    mk(new RoundedBoxGeometry(0.3, 0.04, 0.11, 2, 0.015), new THREE.MeshStandardMaterial({ color: 0xf2f2f2, roughness: 0.6 }), 0, 0.02, 0, g, true);
    const up = mk(new THREE.SphereGeometry(0.07, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: col, roughness: 0.55 }), 0.02, 0.035, 0, g, true);
    up.scale.set(2, 1.2, 0.78);
    mk(new THREE.CylinderGeometry(0.045, 0.05, 0.08, 16), new THREE.MeshStandardMaterial({ color: col, roughness: 0.55 }), -0.07, 0.09, 0, g, true);
  };
  sneaker(2.3, -1.85, 0.3, 0x12173f);
  sneaker(2.55, -1.72, 0.1, 0x12173f);
  sneaker(-2.4, -1.8, -0.2, 0xcb2f2a);
  sneaker(-2.15, -1.9, -0.4, 0xcb2f2a);
  ao(0.9, 0.6, 2.42, -1.78, 0.5, 0.004);
  ao(0.9, 0.6, -2.28, -1.84, 0.5, 0.004);
  const BALL_R = 0.12;
  const ballMesh = mk(new THREE.SphereGeometry(BALL_R, 32, 20), new THREE.MeshStandardMaterial({ map: T.ballTexture, bumpMap: T.ballTexture, bumpScale: 0.5, roughness: 0.65 }), 1.6, BALL_R, -0.9, scene, true);
  const ball = addProp(ballMesh, { kind: 'ball', mesh: ballMesh, shadow: ao(0.4, 0.4, 1.6, -0.9, 0.7, 0.005), speed: 0, spin: 0 });

  // Dust in the light. Barely there, but it is what makes the air feel like air.
  const DUST = lowTier ? 0 : 80;
  const dustGeo = new THREE.BufferGeometry();
  const dustMat = new THREE.PointsMaterial({
    map: canvasTex(32, 32, (g) => {
      const r = g.createRadialGradient(16, 16, 0, 16, 16, 16);
      r.addColorStop(0, 'rgba(255,255,255,1)');
      r.addColorStop(1, 'rgba(255,255,255,0)');
      g.clearRect(0, 0, 32, 32);
      g.fillStyle = r;
      g.fillRect(0, 0, 32, 32);
    }),
    color: 0xffd9a0, size: 0.015, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const dustSeeds = [];
  if (DUST) {
    const r = rng(77);
    const pos = new Float32Array(DUST * 3);
    for (let i = 0; i < DUST; i++) {
      pos[i * 3] = (r() - 0.5) * 8.5;
      pos[i * 3 + 1] = 0.3 + r() * 3.6;
      pos[i * 3 + 2] = -2.2 + r() * 4;
      dustSeeds.push({ x: pos[i * 3], ph: r() * 6.28, up: 0.012 + r() * 0.03 });
    }
    dustGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const dust = new THREE.Points(dustGeo, dustMat);
    dust.frustumCulled = false;
    scene.add(dust);
  }

  // ---- lights ----
  scene.add(new THREE.AmbientLight(0xffe2c0, 0.12), new THREE.HemisphereLight(0xffd9a8, 0x1a120a, 0.25));
  const key = new THREE.SpotLight(0xffe0b8, lowTier ? 90 : 58, 0, 0.9, 0.75, 2);
  key.position.set(0.5, 4.4, 1.8);
  key.target.position.set(0, 1, -3);
  key.castShadow = true;
  key.shadow.mapSize.set(lowTier ? 1024 : 2048, lowTier ? 1024 : 2048);
  key.shadow.bias = -0.0004;
  key.shadow.radius = lowTier ? 2 : 4;
  scene.add(addToRig(key, 0.55), key.target);

  // Follow spot: slides to whichever locker is selected, so the choice reads across the room.
  const follow = lowTier ? null : new THREE.SpotLight(0xffd6a0, 92, 0, 0.27, 0.9, 2);
  if (follow) {
    follow.position.set(0, 4.4, 0.6);
    follow.target.position.set(0, 1.25, -2.6);
    scene.add(addToRig(follow, 1.35), follow.target);
  }
  [-1.32, 1.32].forEach((x) => {
    const s = new THREE.SpotLight(0xffd29a, 14, 0, 0.32, 0.75, 2);
    s.position.set(x, 4.3, -1.6);
    s.target.position.set(x, 1.6, -3.05);
    scene.add(addToRig(s, 1.0), s.target);
  });
  [-4.0, 4.0].forEach((x) => {
    const s = new THREE.SpotLight(0xffe6c8, 15, 0, 0.48, 0.7, 2);
    s.position.set(x, 4.3, -1.4);
    s.target.position.set(x, 1.8, -3.05);
    scene.add(addToRig(s, 1.15), s.target);
  });
  scene.traverse((o) => {
    if (o.material) {
      [].concat(o.material).forEach((m) => {
        if ('envMapIntensity' in m) m.envMapIntensity = 0.25;
      });
    }
  });

  // ---- MSAA post-processing (desktop only; low tier renders straight to the canvas) ----
  let composer = null;
  if (!lowTier) {
    const rt = new THREE.WebGLRenderTarget(W() * dpr(), H() * dpr(), { samples: 4, type: THREE.HalfFloatType });
    composer = new EffectComposer(renderer, rt);
    composer.setPixelRatio(dpr());
    composer.setSize(W(), H());
    composer.addPass(new RenderPass(scene, camera));
    composer.addPass(new UnrealBloomPass(new THREE.Vector2(W(), H()), 0.14, 0.45, 0.97));
    composer.addPass(new OutputPass());
  }

  // ---- interaction ----
  let sel = 1;
  let mode = 'browse'; // 'browse' | 'opening' | 'open'
  let paused = false;

  const select = (i) => {
    if (mode !== 'browse') return;
    sel = (i + LK.length) % LK.length;
    onSelectChange?.(LK[sel]);
  };
  const openCurrent = () => {
    if (mode !== 'browse') return;
    mode = 'opening';
    const current = LK[sel];
    onOpenLocker?.(current, () => {
      mode = 'browse';
    }, () => {
      mode = 'open';
    });
  };
  const resetToBrowse = () => {
    mode = 'browse';
  };

  const reducedMotion = !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const canvas = renderer.domElement;
  const ray = new THREE.Raycaster();
  const m2 = new THREE.Vector2();
  const targets = [...clickables, ...props];
  /** Nearest interactive thing under the pointer: `{ locker }`, `{ prop }` or null. */
  const hit = (e) => {
    const r = canvas.getBoundingClientRect();
    m2.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(m2, camera);
    const found = ray.intersectObjects(targets, false)[0];
    if (!found) return null;
    const { prop, i } = found.object.userData;
    return prop ? { prop } : { locker: i };
  };

  // Pointer moves only record the latest event; the raycast runs once per frame in tick().
  let pendingMove = null;
  let hovered = null;
  let lastX = 0;
  const parallax = { x: 0, y: 0, tx: 0, ty: 0 };

  const handleMove = (e) => {
    if (mode !== 'browse') return;
    const h = hit(e);
    canvas.style.cursor = !h ? '' : h.prop?.photo ? 'zoom-in' : h.prop?.kind === 'swing' ? '' : 'pointer';
    if (h?.prop !== hovered) {
      hovered = h?.prop ?? null;
      // Brushing past something hanging pushes it the way the pointer was travelling.
      if (hovered?.kind === 'swing') hovered.speed += Math.sign(e.clientX - lastX || 1) * hovered.kick;
    }
    if (h && 'locker' in h && h.locker !== sel) select(h.locker);
    lastX = e.clientX;
  };

  canvas.addEventListener('pointermove', (e) => {
    pendingMove = e;
    if (e.pointerType === 'mouse' && !reducedMotion) {
      parallax.tx = (e.clientX / W() - 0.5) * 2;
      parallax.ty = (e.clientY / H() - 0.5) * 2;
    }
  });
  canvas.addEventListener('pointerleave', () => {
    pendingMove = null;
    hovered = null;
    parallax.tx = 0;
    parallax.ty = 0;
  });
  canvas.addEventListener('click', (e) => {
    if (mode !== 'browse') return;
    const h = hit(e);
    if (!h) return;
    if (h.prop?.kind === 'ball') {
      ball.speed = Math.min(ball.speed + 3.7, 5);
      ball.spin = -5;
    } else if (h.prop?.photo) {
      onOpenPhoto?.(h.prop.photo, { x: e.clientX, y: e.clientY });
    } else if (h.prop) {
      h.prop.speed += h.prop.kick * 2;
    } else if (h.locker === sel) openCurrent();
    else select(h.locker);
  });

  // touch swipe support
  let touchX = null;
  renderer.domElement.addEventListener('touchstart', (e) => {
    touchX = e.touches[0]?.clientX ?? null;
  }, { passive: true });
  renderer.domElement.addEventListener('touchend', (e) => {
    if (touchX === null) return;
    const dx = (e.changedTouches[0]?.clientX ?? touchX) - touchX;
    if (Math.abs(dx) > 45) select(sel + (dx < 0 ? 1 : -1));
    touchX = null;
  }, { passive: true });

  const resize = () => {
    const w = W(), h = H();
    renderer.setPixelRatio(dpr());
    renderer.setSize(w, h);
    if (composer) {
      composer.setPixelRatio(dpr());
      composer.setSize(w, h);
    }
    camera.aspect = w / h;
    camera.fov = w < 640 ? 64 : 52;
    camera.updateProjectionMatrix();
    // On tall screens the fixtures would hang right behind the name, so only their light stays.
    ceilingPanels.forEach((p) => { p.visible = camera.aspect >= 1; });
    // Resizing clears the canvas. While paused nothing would redraw it, so do it here.
    if (paused) renderFrame();
  };
  new ResizeObserver(resize).observe(stage);
  resize();

  const camT = (L, inside, t) => {
    const aspectBoost = camera.aspect < 1.15 ? 0.8 : 0;
    return inside
      ? new THREE.Vector3(L.x + 0.25, 1.4, -1.1)
      : new THREE.Vector3(L.x * (camera.aspect < 1 ? 0.5 : 0.3) + Math.sin(t * 0.3) * 0.08, 1.72, 3.65 + aspectBoost);
  };
  const lookT = (L, inside) =>
    inside ? new THREE.Vector3(L.x - 0.05, 1.25, -3) : new THREE.Vector3(L.x * (camera.aspect < 1 ? 0.9 : 0.46), camera.aspect < 1 ? 1.32 : 1.55, -3);

  let intro = 0;
  /** Bring each fixture up at its own time; `s` is seconds since the room woke. */
  const applyRig = (s) => {
    rig.forEach((r) => { r.light.intensity = r.full * easeOut((s - r.at) / 0.9); });
    glowRig.forEach((r) => { r.material.color.copy(r.full).multiplyScalar(0.04 + 0.96 * easeOut((s - r.at) / 0.5)); });
    const all = easeOut(s / INTRO_SECONDS);
    renderer.toneMappingExposure = 1.08 * (0.45 + 0.55 * all);
    dustMat.opacity = 0.34 * all;
    renderer.shadowMap.needsUpdate = true;
  };
  const finishIntro = () => {
    intro = INTRO_SECONDS;
    applyRig(INTRO_SECONDS);
  };

  const cam = camT(LK[sel], false, 0);
  const look = lookT(LK[sel], false);
  const clock = new THREE.Clock();
  function renderFrame() {
    if (composer) composer.render();
    else renderer.render(scene, camera);
  }

  // True pause/resume: stop scheduling rAF while paused or hidden so nothing burns CPU/battery.
  let rafId = 0;
  const shouldRun = () => !paused && !document.hidden;

  function tick() {
    rafId = 0;
    if (!shouldRun()) return;
    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;
    const L = LK[sel];
    const inside = mode !== 'browse';
    const k = 1 - Math.exp(-dt * 3);
    const camK = 1 - Math.exp(-dt * (inside ? 4.4 : 3.2));

    if (intro < INTRO_SECONDS) {
      intro = Math.min(INTRO_SECONDS, intro + dt);
      applyRig(intro);
    }
    if (pendingMove) {
      handleMove(pendingMove);
      pendingMove = null;
    }

    cam.lerp(camT(L, inside, reducedMotion ? 0 : t), camK);
    look.lerp(lookT(L, inside), camK);
    const depth = inside ? 0 : 1;
    parallax.x += (parallax.tx * depth - parallax.x) * k;
    parallax.y += (parallax.ty * depth - parallax.y) * k;
    const back = 1 - easeOut(intro / INTRO_SECONDS);
    camera.position.set(cam.x + parallax.x * 0.22, cam.y - parallax.y * 0.09 - back * 0.3, cam.z + back * 1.3);
    camera.lookAt(look);

    if (follow) {
      follow.position.x += (L.x * 0.9 - follow.position.x) * k;
      follow.target.position.x += (L.x - follow.target.position.x) * k;
    }

    let doorMoving = false;
    LK.forEach((l, i) => {
      const on = i === sel;
      const target = on ? (inside ? 1.95 : 0.36 + Math.sin(t * 2) * 0.03) : 0;
      // Threshold 0.025 avoids re-rendering the shadow map every frame for the subtle idle sway,
      // while still updating smoothly during locker selection and door opening/closing.
      if (Math.abs(target - l.ang) > 0.025) doorMoving = true;
      l.ang += (target - l.ang) * k * 1.4;
      l.pivot.rotation.y = -l.ang;
      l.light.intensity += ((on ? (inside ? 6 : 2.5) : 0) - l.light.intensity) * k;
      l.plate.material.emissiveIntensity += ((on ? 0.45 : 0.04) - l.plate.material.emissiveIntensity) * k;
    });
    // Low tier: shadow map is static unless a locker door is actually swinging.
    if (lowTier && doorMoving) renderer.shadowMap.needsUpdate = true;

    // Hanging things are damped springs around their resting angle.
    props.forEach(({ userData: { prop } }) => {
      if (prop.kind !== 'swing') return;
      prop.speed += (-prop.stiffness * prop.angle - prop.damping * prop.speed) * dt;
      prop.angle += prop.speed * dt;
      prop.group.rotation.z = prop.base + prop.angle;
    });
    grizzly.base = 0.012 + Math.sin(t * 0.7) * 0.01;
    atleti.base = -0.01 + Math.sin(t * 0.6 + 1) * 0.008;

    if (ball.speed !== 0 || ball.mesh.position.y > BALL_R) {
      ball.speed -= 9.8 * dt;
      let y = ball.mesh.position.y + ball.speed * dt;
      if (y <= BALL_R) {
        y = BALL_R;
        ball.speed = Math.abs(ball.speed) > 0.5 ? -ball.speed * 0.76 : 0;
        ball.spin *= 0.7;
      }
      ball.mesh.position.y = y;
      ball.mesh.rotation.x += ball.spin * dt;
      const lift = clamp01((y - BALL_R) / 0.9);
      ball.shadow.material.opacity = 0.7 * (1 - lift * 0.75);
      ball.shadow.scale.setScalar(1 + lift * 0.6);
      if (lowTier) renderer.shadowMap.needsUpdate = true;
    }

    if (DUST) {
      const p = dustGeo.attributes.position;
      dustSeeds.forEach((d, i) => {
        const y = p.getY(i) + d.up * dt;
        p.setXY(i, d.x + Math.sin(t * 0.2 + d.ph) * 0.18, y > 3.9 ? 0.3 : y);
      });
      p.needsUpdate = true;
    }

    renderFrame();

    rafId = requestAnimationFrame(tick);
  }

  const startLoop = () => {
    if (rafId || !shouldRun()) return;
    clock.getDelta(); // discard time spent paused/hidden
    rafId = requestAnimationFrame(tick);
  };
  const stopLoop = () => {
    if (!rafId) return;
    cancelAnimationFrame(rafId);
    rafId = 0;
  };

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopLoop();
    else if (!paused) startLoop();
  });

  startLoop();
  onSelectChange?.(LK[sel]);

  return {
    select,
    prev: () => select(sel - 1),
    next: () => select(sel + 1),
    openCurrent,
    resetToBrowse,
    setPaused: (v) => {
      paused = !!v;
      if (shouldRun()) {
        startLoop();
        return;
      }
      stopLoop();
      // Paused before the first frame (deep link): skip the opening and show a lit room behind the panel.
      if (paused && intro === 0) {
        finishIntro();
        camera.position.copy(cam);
        camera.lookAt(look);
        renderFrame();
      }
    },
    getSelected: () => LK[sel],
  };
}
