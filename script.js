/* ============================================================
   КУСТОВЫЕ РОЗЫ — 3D ASCII (17 стеблей, ~70+ цветков)
   Сетка 120×86 — символы крупнее и читаемее.
   Бокаловидные бутоны, разного размера, наклонены по-разному.
   Внизу модели меньше листьев.
   ============================================================ */

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

/* ============================================================
   ФОНОВАЯ МУЗЫКА — всегда 50% громкости
   ============================================================ */

const bgMusic  = document.getElementById('bgMusic');
const musicBtn = document.getElementById('musicBtn');
let musicStarted = false;

const MUSIC_VOLUME = 0.5;

function enforceVolume() {
  if (!bgMusic) return;
  if (Math.abs(bgMusic.volume - MUSIC_VOLUME) > 0.001) {
    bgMusic.volume = MUSIC_VOLUME;
  }
}

function startMusic() {
  if (!bgMusic || musicStarted) return;
  bgMusic.volume = MUSIC_VOLUME;
  bgMusic.play().then(() => {
    musicStarted = true;
    enforceVolume();
    if (musicBtn) musicBtn.classList.add('playing');
  }).catch(() => {});
}

function toggleMusic() {
  if (!bgMusic) return;
  if (bgMusic.paused) {
    bgMusic.volume = MUSIC_VOLUME;
    bgMusic.play().then(() => {
      musicStarted = true;
      enforceVolume();
      if (musicBtn) musicBtn.classList.add('playing');
    }).catch(() => {});
  } else {
    bgMusic.pause();
    if (musicBtn) musicBtn.classList.remove('playing');
  }
}

// Пытаемся удержать громкость на 50% при каждом изменении
if (bgMusic) {
  bgMusic.addEventListener('volumechange', enforceVolume);
  bgMusic.addEventListener('play', () => { enforceVolume(); musicStarted = true; if (musicBtn) musicBtn.classList.add('playing'); });
  bgMusic.addEventListener('pause', () => { if (musicBtn) musicBtn.classList.remove('playing'); });
}

/* Автозапуск при первом действии пользователя */
['pointerdown', 'keydown', 'touchstart'].forEach(ev => {
  window.addEventListener(ev, startMusic, { once: true, passive: true });
});

if (musicBtn) {
  musicBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    toggleMusic();
  });
}
/* ---------- Константы ---------- */
const GRID_W = 96;    // чуть крупнее символы
const GRID_H = 72;
const RAMP   = ".:-=+*#%@";

/* ---------- Настройки (фиксированные) ---------- */
const settings = {
  petalColor: '#c01030',
  petals: 7,
  thorns: true,
  twinkle: 60,
  autoRotate: true,
};

/* ---------- DOM ---------- */
const sceneCanvas = document.getElementById('scene');
const loadingEl   = document.getElementById('loading');

/* ============================================================
   THREE.JS SETUP
   ============================================================ */

const glCanvas = document.createElement('canvas');
glCanvas.width = GRID_W;
glCanvas.height = GRID_H;

let renderer;
try {
  renderer = new THREE.WebGLRenderer({
    canvas: glCanvas,
    antialias: false,
    preserveDrawingBuffer: false,
    powerPreference: 'high-performance',
  });
} catch (e) {
  loadingEl.textContent = 'WebGL не поддерживается :(';
  throw e;
}
renderer.setPixelRatio(1);
renderer.setSize(GRID_W, GRID_H, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;
renderer.setClearAlpha(1);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x000000);

const camera = new THREE.PerspectiveCamera(42, GRID_W / GRID_H, 0.1, 100);
camera.position.set(0, 0.38, 3.1);

const controls = new OrbitControls(camera, sceneCanvas);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.rotateSpeed = 0.85;
controls.zoomSpeed = 0.8;
controls.enablePan = false;
controls.minDistance = 1.4;
controls.maxDistance = 8.0;
controls.target.set(0, 0.20, 0);
controls.autoRotate = settings.autoRotate;
controls.autoRotateSpeed = 1.0;
controls.touches = {
  ONE: THREE.TOUCH.ROTATE,
  TWO: THREE.TOUCH.DOLLY_ROTATE,
};

/* ---------- Свет ---------- */
const keyLight = new THREE.DirectionalLight(0xffffff, 4.2);
keyLight.position.set(-2.5, 3.5, 3.0);
scene.add(keyLight);

const fillLight = new THREE.DirectionalLight(0x9db4ff, 1.6);
fillLight.position.set(3.0, 1.5, 2.0);
scene.add(fillLight);

const rimLight = new THREE.DirectionalLight(0xffcf9a, 2.2);
rimLight.position.set(0.5, 2.0, -3.5);
scene.add(rimLight);

const bottomLight = new THREE.DirectionalLight(0xffe0b0, 2.6);
bottomLight.position.set(0.0, -3.0, 1.5);
scene.add(bottomLight);

const bottomFront = new THREE.PointLight(0xffd9a0, 1.2, 6, 2);
bottomFront.position.set(0, -0.9, 1.2);
scene.add(bottomFront);

const ambient = new THREE.AmbientLight(0x556688, 0.9);
scene.add(ambient);

const hemi = new THREE.HemisphereLight(0x99bbff, 0x664422, 0.85);
scene.add(hemi);

/* ---------- Render target ---------- */
const renderTarget = new THREE.WebGLRenderTarget(GRID_W, GRID_H, {
  minFilter: THREE.NearestFilter,
  magFilter: THREE.NearestFilter,
  format: THREE.RGBAFormat,
  type: THREE.UnsignedByteType,
  depthBuffer: true,
  stencilBuffer: false,
});
const pixelBuffer = new Uint8Array(GRID_W * GRID_H * 4);

/* ============================================================
   МАТЕРИАЛЫ
   ============================================================ */

let petalMats = null;
let stemColorHex = 0x3f7f3f;

function createMaterials() {
  const base = new THREE.Color(settings.petalColor);

  petalMats = {
    mid:    new THREE.MeshStandardMaterial({
      color: base.clone(),
      roughness: 0.55, metalness: 0.0,
      emissive: base.clone().multiplyScalar(0.18),
    }),
    light:  new THREE.MeshStandardMaterial({
      color: base.clone().offsetHSL(0, 0, 0.18),
      roughness: 0.50, metalness: 0.0,
      emissive: base.clone().multiplyScalar(0.22),
    }),
    hi:     new THREE.MeshStandardMaterial({
      color: base.clone().offsetHSL(0, 0, 0.36),
      roughness: 0.45, metalness: 0.0,
      emissive: base.clone().multiplyScalar(0.28),
    }),
    center: new THREE.MeshStandardMaterial({
      color: base.clone().offsetHSL(0, 0, -0.28),
      roughness: 0.72, metalness: 0.0,
    }),
  };

  const stemMat = new THREE.MeshStandardMaterial({
    color: stemColorHex, roughness: 0.8, metalness: 0,
    emissive: 0x0e2410, emissiveIntensity: 0.7,
  });

  return {
    ...petalMats,
    stem:      stemMat,
    leaf:      new THREE.MeshStandardMaterial({
      color: 0x4f9f4f, roughness: 0.65, metalness: 0,
      side: THREE.DoubleSide,
      emissive: 0x103010, emissiveIntensity: 0.6,
    }),
    leafLight: new THREE.MeshStandardMaterial({
      color: 0x76c476, roughness: 0.65, metalness: 0,
      side: THREE.DoubleSide,
      emissive: 0x183a18, emissiveIntensity: 0.6,
    }),
    thorn:     new THREE.MeshStandardMaterial({
      color: stemColorHex, roughness: 0.75, metalness: 0,
      emissive: 0x0e2410, emissiveIntensity: 0.7,
    }),
  };
}

function updatePetalColor() {
  if (!petalMats) return;
  const base = new THREE.Color(settings.petalColor);
  petalMats.mid.color.copy(base);
  petalMats.mid.emissive.copy(base).multiplyScalar(0.18);

  petalMats.light.color.copy(base).offsetHSL(0, 0, 0.18);
  petalMats.light.emissive.copy(base).multiplyScalar(0.22);

  petalMats.hi.color.copy(base).offsetHSL(0, 0, 0.36);
  petalMats.hi.emissive.copy(base).multiplyScalar(0.28);

  petalMats.center.color.copy(base).offsetHSL(0, 0, -0.28);
}

/* ============================================================
   ГЕНЕРАЦИЯ КУСТА
   ============================================================ */

function mulberry32(seed) {
  return function () {
    let t = (seed += 0x6D2B79F5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const GEO = {
  sphere: new THREE.SphereGeometry(1, 12, 8),
  petal:  new THREE.SphereGeometry(1, 12, 7),
  leaf:   new THREE.SphereGeometry(1, 12, 6),
  thorn:  new THREE.ConeGeometry(1, 1, 6),
  sepal:  new THREE.ConeGeometry(1, 1, 4),
};

/* ============================================================
   17 ОСНОВНЫХ СТЕБЛЕЙ: центр + 6 средних + 10 внешних
   ============================================================ */

function generateMainStems() {
  const rnd = mulberry32(0xC0FFEE);
  const stems = [];

  stems.push({
    x: 0.00, z: 0.00,
    h: 0.88,
    tilt: 0.00,
    tiltDir: 0.0,
    seed: 1,
    clusterCount: 4,
  });

  const midN = 6;
  for (let i = 0; i < midN; i++) {
    const a = (i / midN) * Math.PI * 2 + 0.25 + rnd() * 0.10;
    const r = 0.22 + rnd() * 0.05;
    stems.push({
      x: Math.cos(a) * r,
      z: Math.sin(a) * r,
      h: 0.66 + rnd() * 0.08,
      tilt: 0.26 + rnd() * 0.08,
      tiltDir: a + (rnd() - 0.5) * 0.4,
      seed: 10 + i,
      clusterCount: 3,
    });
  }

  const outN = 10;
  for (let i = 0; i < outN; i++) {
    const a = (i / outN) * Math.PI * 2 + 0.15 + rnd() * 0.06;
    const r = 0.42 + (i % 2) * 0.07 + rnd() * 0.04;
    stems.push({
      x: Math.cos(a) * r,
      z: Math.sin(a) * r,
      h: 0.42 + rnd() * 0.10,
      tilt: 0.42 + rnd() * 0.14,
      tiltDir: a + (rnd() - 0.5) * 0.3,
      seed: 30 + i,
      clusterCount: 3,
    });
  }

  return stems;
}

const MAIN_STEMS = generateMainStems();

function buildBouquet() {
  const group = new THREE.Group();
  const mats = createMaterials();

  MAIN_STEMS.forEach(st => {
    group.add(buildSprayBranch(st, mats, settings.petals, settings.thorns));
  });

  return group;
}

/* ============================================================
   ВЕТКА-КУСТ
   ============================================================ */

function buildSprayBranch(st, mats, petalCount, withThorns) {
  const g = new THREE.Group();
  const rnd = mulberry32(st.seed * 7919 + 13);

  const baseY = -0.42;
  const stemLen = st.h * 1.6;

  const sinT = Math.sin(st.tilt);
  const cosT = Math.cos(st.tilt);
  const tdx = sinT * Math.cos(st.tiltDir);
  const tdz = sinT * Math.sin(st.tiltDir);

  const p0 = new THREE.Vector3(st.x * 0.18, baseY, st.z * 0.18);
  const dirVec = new THREE.Vector3(tdx, cosT, tdz);

  const p1 = p0.clone().add(dirVec.clone().multiplyScalar(stemLen * 0.38));
  const radial = new THREE.Vector3(st.x, 0, st.z);
  if (radial.lengthSq() > 0.0001) radial.normalize();
  p1.add(radial.clone().multiplyScalar(0.04));

  const p2 = p0.clone().add(dirVec.clone().multiplyScalar(stemLen * 0.76))
                       .add(radial.clone().multiplyScalar(0.08));
  const p3 = p0.clone().add(dirVec.clone().multiplyScalar(stemLen));

  const main = buildStemTube([p0, p1, p2, p3], 0.0115, mats.stem, 30, 6);
  g.add(main.mesh);
  const curve = main.curve;

  /* ----- шипы ----- */
  if (withThorns) {
    [0.18, 0.34, 0.50, 0.66, 0.82].forEach(t => {
      const p = curve.getPoint(t);
      const tangent = curve.getTangent(t).normalize();
      const a = rnd() * Math.PI * 2;
      const side = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
      side.sub(tangent.clone().multiplyScalar(side.dot(tangent))).normalize();

      const thorn = new THREE.Mesh(GEO.thorn, mats.thorn);
      const len = 0.070 + rnd() * 0.020;
      thorn.scale.set(0.020, len, 0.020);
      thorn.position.copy(p).add(side.clone().multiplyScalar(len * 0.42));
      thorn.quaternion.copy(
        new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), side)
      );
      g.add(thorn);
    });
  }

  /* ----- листья: только в средней/верхней части стебля ----- */
  const leafTs = [0.56, 0.72];
  leafTs.forEach((t, i) => {
    const p = curve.getPoint(t);
    const tangent = curve.getTangent(t).normalize();
    const sideA = (i % 2 === 0) ? 1 : -1;

    const outward = new THREE.Vector3(
      (rnd() - 0.5) * 1.2 + sideA * 0.9,
      0.35 + (rnd() - 0.5) * 0.3,
      (rnd() - 0.5) * 1.2
    ).normalize();
    outward.sub(tangent.clone().multiplyScalar(outward.dot(tangent))).normalize();

    const leafMat = (i % 2 === 0) ? mats.leaf : mats.leafLight;
    addLeafWithPetiole(g, p, outward, 0.088, 0.045, 0.011, 0.042, leafMat, mats.stem);
  });

  /* ----- боковые цветоносы ----- */
  const clusterCount = st.clusterCount;
  for (let c = 0; c < clusterCount; c++) {
    const t = 0.52 + (c / Math.max(1, clusterCount)) * 0.40 + rnd() * 0.03;
    const tClamped = Math.min(0.97, t);
    const origin = curve.getPoint(tClamped);
    const tangent = curve.getTangent(tClamped).normalize();

    const a = (c / clusterCount) * Math.PI * 2 + rnd() * 1.2 + st.seed * 0.5;
    const sideDir = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
    sideDir.sub(tangent.clone().multiplyScalar(sideDir.dot(tangent))).normalize();
    const radial2 = new THREE.Vector3(st.x, 0, st.z);
    if (radial2.lengthSq() > 0.0001) {
      radial2.normalize();
      sideDir.add(radial2.multiplyScalar(0.35)).normalize();
    }

    const branchLen = 0.16 + rnd() * 0.07;
    const branchMid = origin.clone().add(sideDir.clone().multiplyScalar(branchLen * 0.55))
                              .add(new THREE.Vector3(0, 0.03, 0));
    const branchTip = origin.clone().add(sideDir.clone().multiplyScalar(branchLen))
                              .add(tangent.clone().multiplyScalar(0.05));

    const sideBranch = buildStemTube([origin.clone(), branchMid, branchTip], 0.0075, mats.stem, 14, 5);
    g.add(sideBranch.mesh);

    if (withThorns) {
      [0.35, 0.7].forEach(tt => {
        const bp = sideBranch.curve.getPoint(tt);
        const bt = sideBranch.curve.getTangent(tt).normalize();
        const ba = rnd() * Math.PI * 2;
        const bs = new THREE.Vector3(Math.cos(ba), 0, Math.sin(ba));
        bs.sub(bt.clone().multiplyScalar(bs.dot(bt))).normalize();
        const th = new THREE.Mesh(GEO.thorn, mats.thorn);
        th.scale.set(0.014, 0.045, 0.014);
        th.position.copy(bp).add(bs.clone().multiplyScalar(0.016));
        th.quaternion.copy(
          new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), bs)
        );
        g.add(th);
      });
    }

    addLeafWithPetiole(g, origin, sideDir.clone(), 0.064, 0.034, 0.009, 0.030, mats.leafLight, mats.stem);

    const budBase = 0.072 + rnd() * 0.022;
    const budSize = budBase * (st.h > 0.6 ? 1.0 : 0.9) * (0.9 + rnd() * 0.25);
    const headPos = branchTip.clone().add(new THREE.Vector3(0, budSize * 0.45, 0));

    const budUp = V_norm(
      sideBranch.curve.getTangent(1).clone()
        .add(radial2.clone().multiplyScalar(0.25))
        .add(new THREE.Vector3(0, 0.45, 0))
    );

    addSepals(g, headPos, budSize, mats, rnd, budUp);
    g.add(buildBudHead(headPos, budSize, mats, rnd, budUp));
  }

  /* ----- главный цветок на верхушке ----- */
  const topPoint = curve.getPoint(1);
  const topTangent = curve.getTangent(1).normalize();

  const headUp = V_norm(
    topTangent.clone().multiplyScalar(0.75).add(new THREE.Vector3(0, 0.65, 0))
  );

  const headTopPos = topPoint.clone().add(headUp.clone().multiplyScalar(0.05));

  const baseMain = st.h > 0.7 ? 0.150 : (st.h > 0.55 ? 0.125 : 0.108);
  const mainSize = baseMain * (0.88 + rnd() * 0.32);

  addSepals(g, headTopPos, mainSize, mats, rnd, headUp);
  g.add(buildRoseHead(headTopPos, mainSize, mats, petalCount, 'full', rnd, headUp));

  return g;
}

function V_norm(v) {
  const l = Math.hypot(v.x, v.y, v.z);
  if (l < 1e-6) return new THREE.Vector3(0, 1, 0);
  return new THREE.Vector3(v.x / l, v.y / l, v.z / l);
}

/* Лист с черешком */
function addLeafWithPetiole(g, origin, dir, leafLen, petioleLen, petioleR, leafW, leafMat, stemMat) {
  const petioleEnd = origin.clone().add(dir.clone().multiplyScalar(petioleLen));
  g.add(buildStemTube([origin.clone(), petioleEnd.clone()], petioleR, stemMat, 6, 4).mesh);

  const leaf = new THREE.Mesh(GEO.leaf, leafMat);
  leaf.scale.set(leafLen, 0.011, leafW);
  leaf.position.copy(petioleEnd);
  leaf.quaternion.copy(
    new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), dir)
  );
  g.add(leaf);
}

/* ============================================================
   ЧАШЕЛИСТИКИ
   ============================================================ */

function addSepals(g, pos, size, mats, rnd, upDir) {
  const up = upDir ? upDir.clone() : new THREE.Vector3(0, 1, 0);
  let ref = new THREE.Vector3(0, 0, 1);
  if (Math.abs(up.z) > 0.95) ref = new THREE.Vector3(1, 0, 0);
  const right = V_norm(new THREE.Vector3().crossVectors(up, ref));
  const fwd   = V_norm(new THREE.Vector3().crossVectors(right, up));

  const sepalN = 5;
  for (let i = 0; i < sepalN; i++) {
    const a = (i / sepalN) * Math.PI * 2 + rnd() * 0.4;
    const ca = Math.cos(a), sa = Math.sin(a);

    const dirSide = new THREE.Vector3()
      .addScaledVector(right, ca)
      .addScaledVector(fwd, sa);

    const sepal = new THREE.Mesh(GEO.sepal, mats.leaf);
    sepal.scale.set(size * 0.14, size * 0.45, size * 0.14);

    const posOffset = new THREE.Vector3()
      .addScaledVector(up, -size * 0.34)
      .addScaledVector(dirSide, size * 0.20);
    sepal.position.copy(pos).add(posOffset);

    const sepalUp = V_norm(
      up.clone().multiplyScalar(0.7).add(dirSide.clone().multiplyScalar(0.55))
    );
    sepal.quaternion.copy(
      new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), sepalUp)
    );

    g.add(sepal);
  }
}

/* ============================================================
   СТЕБЕЛЬ (кривая)
   ============================================================ */

function buildStemTube(points, radius, mat, segments = 24, radial = 5) {
  const curve = new THREE.CatmullRomCurve3(points);
  const geo = new THREE.TubeGeometry(curve, segments, radius, radial, false);
  return { mesh: new THREE.Mesh(geo, mat), curve };
}

/* ============================================================
   БУТОН — БОКАЛОВИДНЫЙ
   ============================================================ */

function buildBudHead(pos, size, mats, rnd, upDir) {
  const g = new THREE.Group();
  g.position.copy(pos);

  const up = upDir ? upDir.clone() : new THREE.Vector3(0, 1, 0);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), up);
  g.quaternion.copy(q);

  const core = new THREE.Mesh(GEO.sphere, mats.center);
  core.scale.setScalar(size * 0.28);
  core.position.y = -size * 0.10;
  g.add(core);

  const nOuter = 6;
  for (let i = 0; i < nOuter; i++) {
    const a = (i / nOuter) * Math.PI * 2 + rnd() * 0.30;
    const tilt = 0.55 + (rnd() - 0.5) * 0.15;
    addBudPetal(g, size, a, 0.55, 0.50, tilt, mats.mid, rnd, 0.75);
  }

  const nTop = 4;
  for (let i = 0; i < nTop; i++) {
    const a = (i / nTop) * Math.PI * 2 + 0.5 + rnd() * 0.25;
    const tilt = 0.90 + (rnd() - 0.5) * 0.15;
    addBudPetal(g, size, a, 0.32, 0.40, tilt, mats.light, rnd, 0.92);
  }

  const nInner = 3;
  for (let i = 0; i < nInner; i++) {
    const a = (i / nInner) * Math.PI * 2 + 1.1;
    const tilt = 1.20 + (rnd() - 0.5) * 0.10;
    addBudPetal(g, size, a, 0.16, 0.30, tilt, mats.hi, rnd, 0.80);
  }

  return g;
}

function addBudPetal(g, size, angle, radiusFactor, scaleX, tilt, mat, rnd, yScale = 0.8) {
  const petal = new THREE.Mesh(GEO.petal, mat);
  petal.scale.set(
    scaleX * size * (0.85 + rnd() * 0.20),
    yScale * size * 0.20,
    scaleX * 0.85 * size * (0.85 + rnd() * 0.15)
  );
  petal.rotation.order = 'YXZ';
  petal.rotation.y = -angle;
  petal.rotation.z = tilt + (rnd() - 0.5) * 0.06;
  petal.rotation.x = (rnd() - 0.5) * 0.06;
  petal.position.set(
    Math.cos(angle) * radiusFactor * size * 0.55,
    0.10 * size,
    Math.sin(angle) * radiusFactor * size * 0.55
  );
  g.add(petal);
}

/* ============================================================
   ПОЛНОЦЕННАЯ КУСТОВАЯ РОЗА
   ============================================================ */

function buildRoseHead(pos, size, mats, petalCount, kind, rnd, upDir) {
  const g = new THREE.Group();
  g.position.copy(pos);

  if (upDir) {
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), upDir.clone().normalize());
    g.quaternion.copy(q);
  }

  const core = new THREE.Mesh(GEO.sphere, mats.center);
  core.scale.setScalar(size * 0.34);
  core.position.y = -size * 0.02;
  g.add(core);

  const rings = [
    { n: petalCount + 2,             radius: 0.98, tilt: 0.30, y: 0.00, scale: [0.62, 0.20, 0.46], mat: mats.mid,   yawJitter: 0.25 },
    { n: petalCount,                  radius: 0.70, tilt: 0.62, y: 0.10, scale: [0.48, 0.19, 0.36], mat: mats.light, yawJitter: 0.22 },
    { n: Math.max(4, petalCount - 2), radius: 0.44, tilt: 0.92, y: 0.18, scale: [0.36, 0.16, 0.28], mat: mats.hi,    yawJitter: 0.20 },
    { n: Math.max(4, petalCount - 4), radius: 0.22, tilt: 1.15, y: 0.22, scale: [0.26, 0.13, 0.20], mat: mats.hi,    yawJitter: 0.15 },
  ];

  rings.forEach((ring, ri) => {
    for (let i = 0; i < ring.n; i++) {
      const a = (i / ring.n) * Math.PI * 2 + ri * 0.37 + (rnd() - 0.5) * ring.yawJitter;
      addRosePetal(g, size, a, ring.radius, ring.scale[0], ring.tilt,
                   ring.mat, rnd,
                   { scaleY: ring.scale[1], scaleZ: ring.scale[2], y: ring.y });
    }
  });

  return g;
}

function addRosePetal(g, size, angle, radiusFactor, scaleX, tilt, mat, rnd, opts = {}) {
  const scaleY = (opts.scaleY ?? 0.18);
  const scaleZ = (opts.scaleZ ?? 0.40);
  const yOff   = (opts.y ?? 0);

  const petal = new THREE.Mesh(GEO.petal, mat);

  petal.scale.set(
    scaleX * size * (0.9 + rnd() * 0.15),
    scaleY * size,
    scaleZ * size * (0.9 + rnd() * 0.15)
  );

  petal.rotation.order = 'YXZ';
  petal.rotation.y = -angle;
  petal.rotation.z = tilt + (rnd() - 0.5) * 0.08;
  petal.rotation.x = (rnd() - 0.5) * 0.10;

  petal.position.set(
    Math.cos(angle) * radiusFactor * size * 0.9,
    yOff * size,
    Math.sin(angle) * radiusFactor * size * 0.9
  );

  g.add(petal);
}

/* ============================================================
   ASCII-РЕНДЕР
   ============================================================ */

let currentBouquet = null;
let bouquetDirty = true;
let frame = 0;

function rebuildBouquetIfNeeded() {
  if (!bouquetDirty) return;
  if (currentBouquet) {
    scene.remove(currentBouquet);
    disposeGroup(currentBouquet);
  }
  currentBouquet = buildBouquet();
  scene.add(currentBouquet);
  bouquetDirty = false;
}

function disposeGroup(group) {
  group.traverse(obj => {
    if (obj.geometry && !Object.values(GEO).includes(obj.geometry)) {
      obj.geometry.dispose();
    }
  });
}

function drawASCII(canvas, pixels) {
  const c = canvas.getContext('2d');
  if (!c) return;

  const w = canvas.width, h = canvas.height;
  if (!w || !h) return;

  c.fillStyle = '#000';
  c.fillRect(0, 0, w, h);

  // Вписываем сетку 96×72 в реальный прямоугольник канваса без искажения
  const scale = Math.min(w / GRID_W, h / GRID_H);
  const cw = scale;            // ширина ячейки
  const ch = scale;            // высота ячейки (квадратные клетки!)
  const gridPxW = GRID_W * cw;
  const gridPxH = GRID_H * ch;
  const offX = (w - gridPxW) / 2;
  const offY = (h - gridPxH) / 2;

  const fontSize = scale * 1.02;
  c.font = `${fontSize}px "Cascadia Code", Consolas, "Courier New", monospace`;
  c.textBaseline = 'middle';
  c.textAlign = 'center';

  const ramp = RAMP;
  const rampLen = ramp.length;
  const glowCells = [];

  for (let gy = 0; gy < GRID_H; gy++) {
    const row = GRID_H - 1 - gy;
    for (let gx = 0; gx < GRID_W; gx++) {
      const idx = (row * GRID_W + gx) * 4;
      const r = pixels[idx];
      const g = pixels[idx + 1];
      const b = pixels[idx + 2];
      const a = pixels[idx + 3];

      if (a < 10) continue;

      let lum = (r * 0.299 + g * 0.587 + b * 0.114) / 255;
      // На мобиле/узком экране делаем гамму мягче, чтобы не тонуло в чёрном
      const gamma = (w < 500) ? 0.62 : 0.78;
      lum = Math.pow(lum, gamma);
      if (lum < 0.012) continue;

      let ci = Math.floor(lum * rampLen);
      if (ci >= rampLen) ci = rampLen - 1;
      const ch2 = ramp[ci];
      if (ch2 === ' ') continue;

      const px = offX + (gx + 0.5) * cw;
      const py = offY + (gy + 0.5) * ch;

      // Небольшая яркостная подтяжка на мобиле
      const boost = (w < 500) ? 1.18 : 1.0;
      const rr = Math.min(255, Math.round(r * boost));
      const gg = Math.min(255, Math.round(g * boost));
      const bb = Math.min(255, Math.round(b * boost));

      c.fillStyle = `rgb(${rr},${gg},${bb})`;
      c.fillText(ch2, px, py);

      if (lum > 0.72 && glowCells.length < 120) {
        glowCells.push({ x: px, y: py, ch: ch2, color: `rgb(${rr},${gg},${bb})` });
      }
    }
  }

  if (glowCells.length) {
    c.globalCompositeOperation = 'lighter';
    const lim = Math.min(glowCells.length, 100);
    for (let i = 0; i < lim; i++) {
      const gc = glowCells[i];
      c.shadowColor = gc.color;
      c.shadowBlur = fontSize * 0.8;
      c.fillStyle = gc.color;
      c.fillText(gc.ch, gc.x, gc.y);
    }
    c.shadowBlur = 0;
    c.globalCompositeOperation = 'source-over';
  }

  // Сердечки рисуем в той же системе координат
  drawSparkles(c, w, h, cw, ch, fontSize, offX, offY);
}

/* ---------- Летящие сердечки ♡ ---------- */
function drawSparkles(c, w, h, cw, ch, fontSize, offX, offY) {
  const amount = settings.twinkle / 100;
  if (amount <= 0) return;

  const count = Math.max(18, Math.floor(48 * amount));
  const heartSize = fontSize * 1.15;

  c.save();
  c.textBaseline = 'middle';
  c.textAlign = 'center';

  const palette = ['#ff5c7a', '#ff7fa8', '#ffb3c6', '#ffd1dc', '#ff3b6b', '#ff9ebb'];

  for (let i = 0; i < count; i++) {
    const speed = 0.012 + ((i * 37) % 11) * 0.0014;
    const t = ((frame * speed + i * 0.37) % 1);

    const baseX = ((i * 73) % 100) / 100;
    const gx = baseX * (GRID_W - 4) + 2 + Math.sin(i * 1.7 + frame * 0.02) * 2.2;
    const gy = (GRID_H - 2) - t * (GRID_H - 4);

    const alpha = Math.sin(t * Math.PI) * amount * (0.55 + ((i * 13) % 6) * 0.08);
    const scale = 0.8 + 0.4 * Math.sin(i * 2.1 + frame * 0.03);

    const col = palette[i % palette.length];
    c.globalAlpha = Math.min(1, alpha);
    c.fillStyle = col;
    c.shadowColor = col;
    c.shadowBlur = 8;
    c.font = `${heartSize * scale}px "Segoe UI Symbol", "Apple Symbols", "DejaVu Sans", sans-serif`;
    c.fillText('♡', offX + (gx + 0.5) * cw, offY + (gy + 0.5) * ch);
  }

  c.restore();
  c.globalAlpha = 1;
  c.shadowBlur = 0;
}
/* ============================================================
   РАЗМЕРЫ И ВПИСЫВАНИЕ
   ============================================================ */

function fitCanvas() {
  const wrap = sceneCanvas.parentElement;
  if (!wrap) return;
  const w = wrap.clientWidth;
  const h = wrap.clientHeight;
  if (w > 0 && h > 0) {
    sceneCanvas.width = Math.floor(w);
    sceneCanvas.height = Math.floor(h);
  }
}

function fitCameraToModel() {
  if (!currentBouquet) return;

  const box = new THREE.Box3().setFromObject(currentBouquet);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());

  controls.target.copy(center);

  // На вертикальном телефоне букет шире, чем высок, поэтому вписываем
  // по наибольшему из (ширина / аспект, высота) с запасом
  const radiusX = size.x * 0.55;
  const radiusY = size.y * 0.55;
  const radiusZ = size.z * 0.55;

  const vFov = THREE.MathUtils.degToRad(camera.fov);
  const hFov = 2 * Math.atan(Math.tan(vFov / 2) * camera.aspect);

  // расстояние, чтобы модель влезла по высоте
  const distV = radiusY / Math.sin(vFov / 2);
  // расстояние, чтобы модель влезла по ширине
  const distH = radiusX / Math.sin(hFov / 2);
  // расстояние, чтобы модель влезла по глубине (на всякий случай)
  const distZ = radiusZ / Math.sin(Math.min(vFov, hFov) / 2);

  const dist = Math.max(distV, distH, distZ) * 1.12;

  const dir = camera.position.clone().sub(controls.target).normalize();
  camera.position.copy(center).add(dir.multiplyScalar(dist));

  controls.minDistance = dist * 0.6;
  controls.maxDistance = dist * 1.6;
  controls.update();
}

/* ============================================================
   ГЛАВНЫЙ ЦИКЛ
   ============================================================ */

function renderFrame() {
  rebuildBouquetIfNeeded();

  renderer.setRenderTarget(renderTarget);
  renderer.render(scene, camera);
  renderer.setRenderTarget(null);

  renderer.readRenderTargetPixels(renderTarget, 0, 0, GRID_W, GRID_H, pixelBuffer);

  drawASCII(sceneCanvas, pixelBuffer);
}

function animate() {
  requestAnimationFrame(animate);
  frame++;
  controls.autoRotate = settings.autoRotate;
  controls.update();
  renderFrame();
}

/* ============================================================
   СТАРТ
   ============================================================ */

function init() {
  fitCanvas();
  bouquetDirty = true;
  rebuildBouquetIfNeeded();
  fitCameraToModel();

  renderFrame();

  if (loadingEl) {
    loadingEl.classList.add('hidden');
    setTimeout(() => loadingEl.remove(), 600);
  }

  animate();
}

window.addEventListener('resize', () => {
  fitCanvas();
  fitCameraToModel();
});

let lastTap = 0;
sceneCanvas.addEventListener('pointerup', () => {
  const now = performance.now();
  if (now - lastTap < 300) {
    fitCameraToModel();
  }
  lastTap = now;
});

init();

/* ============================================================
   ФОНОВЫЙ КОД ПО БОКАМ — с подсветкой синтаксиса
   ============================================================ */

const SYN_KW = /\b(import|from|export|const|let|var|function|return|if|else|for|while|switch|case|break|continue|new|class|extends|try|catch|finally|throw|async|await|of|in|typeof|instanceof|default|this)\b/;
const SYN_LIT = /\b(true|false|null|undefined|NaN|Infinity)\b/;

function escapeHtml(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function highlightLine(raw) {
  const out = [];
  let i = 0;
  const n = raw.length;

  while (i < n) {
    const ch = raw[i];

    // комментарий //
    if (ch === '/' && raw[i + 1] === '/') {
      out.push(`<span class="tok-com">${escapeHtml(raw.slice(i))}</span>`);
      break;
    }
    // комментарий /* ... */
    if (ch === '/' && raw[i + 1] === '*') {
      const end = raw.indexOf('*/', i + 2);
      if (end !== -1) {
        out.push(`<span class="tok-com">${escapeHtml(raw.slice(i, end + 2))}</span>`);
        i = end + 2; continue;
      }
    }
    // строки
    if (ch === '"' || ch === "'" || ch === '`') {
      const q = ch;
      let j = i + 1;
      while (j < n) {
        if (raw[j] === '\\') { j += 2; continue; }
        if (raw[j] === q) { j++; break; }
        j++;
      }
      out.push(`<span class="tok-str">${escapeHtml(raw.slice(i, j))}</span>`);
      i = j; continue;
    }
    // числа
    if (/[0-9]/.test(ch) && (i === 0 || !/[A-Za-z_$]/.test(raw[i - 1]))) {
      let j = i;
      while (j < n && /[0-9a-fA-FxX._]/.test(raw[j])) j++;
      out.push(`<span class="tok-num">${escapeHtml(raw.slice(i, j))}</span>`);
      i = j; continue;
    }
    // идентификаторы / ключевые слова
    if (/[A-Za-z_$]/.test(ch)) {
      let j = i;
      while (j < n && /[A-Za-z0-9_$]/.test(raw[j])) j++;
      const word = raw.slice(i, j);
      const rest = raw.slice(j);
      let cls = 'tok-id';
      if (SYN_LIT.test(word)) cls = 'tok-bool';
      else if (SYN_KW.test(word)) cls = 'tok-kw';
      else if (/^\s*\(/.test(rest)) cls = 'tok-fn';
      out.push(`<span class="${cls}">${escapeHtml(word)}</span>`);
      i = j; continue;
    }
    // пунктуация
    if (/[{}()\[\];,.]/.test(ch)) {
      out.push(`<span class="tok-punc">${escapeHtml(ch)}</span>`);
      i++; continue;
    }
    // операторы
    if (/[+\-*/%=<>!&|^~?:]/.test(ch)) {
      out.push(`<span class="tok-op">${escapeHtml(ch)}</span>`);
      i++; continue;
    }

    out.push(escapeHtml(ch));
    i++;
  }
  return out.join('');
}

async function setupBgCode() {
  const left  = document.getElementById('bgCodeLeft');
  const right = document.getElementById('bgCodeRight');
  if (!left || !right) return;

  let src = '';
  try {
    const res = await fetch('script.js', { cache: 'force-cache' });
    if (res.ok) src = await res.text();
  } catch (_) {}

  if (!src || src.length < 50) {
    src = `import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const GRID_W = 120, GRID_H = 86;
const RAMP = ".:-=+*#%@";

function buildBouquet() {
  const group = new THREE.Group();
  MAIN_STEMS.forEach(st => {
    group.add(buildSprayBranch(st, mats, settings.petals, settings.thorns));
  });
  return group;
}

function drawASCII(canvas, pixels) {
  const c = canvas.getContext('2d');
  const w = canvas.width, h = canvas.height;
  c.fillStyle = '#000';
  c.fillRect(0, 0, w, h);
  for (let gy = 0; gy < GRID_H; gy++) {
    const row = GRID_H - 1 - gy;
    for (let gx = 0; gx < GRID_W; gx++) {
      const idx = (row * GRID_W + gx) * 4;
      const r = pixels[idx], g = pixels[idx+1], b = pixels[idx+2];
      let lum = (r*0.299 + g*0.587 + b*0.114) / 255;
      lum = Math.pow(lum, 0.78);
      if (lum < 0.015) continue;
      const ch2 = RAMP[Math.min(RAMP.length-1, Math.floor(lum*RAMP.length))];
      c.fillStyle = \`rgb(\${r},\${g},\${b})\`;
      c.fillText(ch2, (gx+0.5)*cw, (gy+0.5)*ch);
    }
  }
}

init();`;
  }

    const rawLines = src.replace(/\t/g, '  ').split(/\r?\n/);
  const lines = [];
  let inBlockComment = false;

  for (const ln of rawLines) {
    let t = ln;

    // многострочный комментарий /* ... */
    if (inBlockComment) {
      const end = t.indexOf('*/');
      if (end === -1) continue;
      t = t.slice(end + 2);
      inBlockComment = false;
      if (!t.trim()) continue;
    }

    // начало многострочного комментария
    const startBlock = t.indexOf('/*');
    if (startBlock !== -1) {
      const end = t.indexOf('*/', startBlock + 2);
      if (end === -1) {
        t = t.slice(0, startBlock);
        inBlockComment = true;
      } else {
        t = t.slice(0, startBlock) + t.slice(end + 2);
      }
      if (!t.trim()) continue;
    }

    // однострочный комментарий //
    const lineComment = t.indexOf('//');
    if (lineComment !== -1) {
      t = t.slice(0, lineComment);
    }

    t = t.replace(/\s+$/g, '');
    if (!t.trim()) continue;

    lines.push(t.length > 78 ? t.slice(0, 78) + '…' : t);
  }
  if (!lines.length) return;

  const highlighted = lines.map(highlightLine);

  // сколько строк влезает в высоту + запас
  const lineH = 18;
  const needRows = Math.ceil(window.innerHeight / lineH) + 40;

  const buildBlock = (offset) => {
    let html = '';
    for (let i = 0; i < needRows; i++) {
      html += highlighted[(i + offset) % highlighted.length] + '\n';
    }
    return `<pre>${html}</pre>`;
  };

  left.innerHTML  = buildBlock(0);
  right.innerHTML = buildBlock(Math.floor(lines.length / 2));

  const preL = left.firstChild;
  const preR = right.firstChild;
  const loopH = needRows * lineH;

  let yL = 0, yR = 0;
  const speedL = 0.12;
  const speedR = -0.12;

  function animateBg() {
    yL = (yL + speedL) % loopH;
    yR = (yR + speedR) % loopH;
    if (yL < 0) yL += loopH;
    if (yR < 0) yR += loopH;
    preL.style.transform = `translateY(${-yL}px)`;
    preR.style.transform = `translateY(${-yR}px)`;
    requestAnimationFrame(animateBg);
  }
  animateBg();
}

setupBgCode();