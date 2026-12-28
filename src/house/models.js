// 3D model for every shop item (ids match src/catalog.ts), centred on its footprint, bottom at y=0.
import * as THREE from 'three';
import { B, C, S, G, rot, F, mat, shadowy, WOOD, DARK, METAL, WHITE, chart, chalk, english, codeBoard } from './furniture.js';

const cone = (r, h, c, y = 0, seg = 20) => { const m = shadowy(new THREE.Mesh(new THREE.ConeGeometry(r, h, seg), mat(c, { r: 0.8 }))); m.position.y = y + h / 2; return m; };
const wheel = (x, z) => { const m = C(0.33, 0.33, 0.24, '#1a1a1a'); m.rotation.z = Math.PI / 2; m.position.set(x, 0.33, z); return m; };
const standing = (board, w) => G(board, B(0.05, 2.05, 0.05, DARK, -w / 2 - 0.05, 0, -0.04), B(0.05, 2.05, 0.05, DARK, w / 2 + 0.05, 0, -0.04));
const scaled = (o, s) => { o.scale.setScalar(s); return o; };

export const MODELS = {
  // furniture
  chair: () => F.chair(),
  stool: () => F.stool(),
  desk: () => F.desk(1.6),
  setup: () => G(F.desk(1.8), rot(F.monitor(), 0, Math.PI, 0).translateY(0.77).translateZ(0.15), rot(F.monitor('#ff8a4c'), 0, Math.PI - 0.3, 0).translateY(0.77).translateX(0.58).translateZ(0.1),
    F.keyboard().translateY(0.77).translateZ(0.18), F.laptop().translateY(0.77).translateX(-0.6)),
  studyDesk: () => G(F.desk(1.4), F.books(4).translateY(0.77).translateX(0.4), F.mug().translateY(0.77).translateX(-0.4)),
  salesDesk: () => G(F.desk(1.6), F.laptop().translateY(0.77).translateX(0.3), F.deskPhone().translateY(0.77).translateX(-0.5)),
  sofa: () => F.sofa(2.3),
  armchair: () => F.armchair('#b0703f'),
  readingNook: () => G(F.armchair('#9e5a3a').translateX(-0.25), F.floorLamp().translateX(0.65)),
  coffeeTable: () => F.coffeeTable(),
  roundTable: () => F.roundTable(),
  bookshelf: () => F.bookshelf(1.3, 2),
  tv: () => F.tv(),
  bed: () => G(B(1.6, 0.35, 2.1, WOOD), B(1.5, 0.2, 2.0, WHITE, 0, 0.35, 0), B(1.6, 1.0, 0.08, WOOD, 0, 0, -1.05),
    B(0.55, 0.12, 0.35, '#ffffff', -0.38, 0.55, -0.75), B(0.55, 0.12, 0.35, '#ffffff', 0.38, 0.55, -0.75), B(1.54, 0.06, 1.25, '#4f8cff', 0, 0.55, 0.35)),
  cabinet: () => F.cabinet(),
  safe: () => F.safe(),
  // decor
  plant: () => F.plant(0.9),
  bigPlant: () => F.plant(1.4),
  floorLamp: () => F.floorLamp(),
  rug: () => F.rug(3.0, 2.0, '#c9b79c'),
  blueRug: () => F.rug(2.4, 1.8, '#3d4a63'),
  roundRug: () => F.roundRug(1.2, '#b8573a'),
  globe: () => F.globe(),
  trophy: () => G(B(0.4, 0.9, 0.4, '#e9e2d6'), F.trophy().translateY(0.9)),
  codeBoard: () => standing(F.board(1.8, 1, '#1e1e1e', codeBoard), 1.8),
  chalkboard: () => standing(F.board(1.9, 1.1, '#2f4a3a', chalk), 1.9),
  englishBoard: () => standing(F.board(1.4, 0.8, '#f5efe4', english), 1.4),
  chartBoard: () => standing(F.board(1.4, 0.9, '#ffffff', chart), 1.4),
  ringLight: () => F.ringLight(),
  camera: () => F.camera(),
  mic: () => F.mic(),
  backdrop: () => F.backdrop('#ff5c9a'),
  neon: () => G(B(1.75, 0.55, 0.04, '#15151a', 0, 1.63, -0.04), B(0.05, 1.63, 0.05, DARK, -0.6, 0, -0.04), B(0.05, 1.63, 0.05, DARK, 0.6, 0, -0.04), F.neon('CREATE', '#ff5c9a')),
  // gym
  yogaMat: () => F.yogaMat(),
  ball: () => scaled(F.ball(), 0.75),
  bench: () => F.bench(),
  dumbbells: () => F.dumbbells(),
  bag: () => F.bag(),
  bike: () => scaled(F.bike(), 0.9),
  treadmill: () => F.treadmill(),
  // outside
  tree: () => G(C(0.1, 0.14, 1.1, '#6b4a2f'), S(0.55, '#4f8a3c', 0, 0.9, 0), S(0.4, '#5a9a45', 0.25, 1.35, 0.15), S(0.36, '#467d36', -0.22, 1.3, -0.15)),
  pine: () => G(C(0.08, 0.1, 0.4, '#5b3a22'), cone(0.55, 0.9, '#2f6b3a', 0.3), cone(0.42, 0.8, '#2f6b3a', 0.85), cone(0.28, 0.7, '#2f6b3a', 1.35)),
  bush: () => G(S(0.24, '#4f8a3c'), S(0.17, '#5a9a45', 0.12, 0.08, 0.08)),
  flowers: () => G(B(1.4, 0.25, 0.45, '#7a5236'), B(1.32, 0.03, 0.38, '#4a3426', 0, 0.22, 0),
    Array.from({ length: 9 }, (_, i) => S(0.07, ['#ff5c9a', '#ffd34d', '#ffffff', '#a77bff'][i % 4], -0.56 + i * 0.14, 0.25, (i % 2) * 0.12 - 0.06))),
  fence: () => G([-0.9, -0.3, 0.3, 0.9].map((x) => B(0.08, 0.9, 0.08, WHITE, x, 0, 0)), B(1.9, 0.07, 0.04, WHITE, 0, 0.32, 0), B(1.9, 0.07, 0.04, WHITE, 0, 0.68, 0)),
  lampPost: () => G(C(0.14, 0.16, 0.1, DARK), C(0.04, 0.04, 2.6, DARK), S(0.16, '#fff3d0', 0, 2.55, 0, { e: '#ffd98a', ei: 1.2 })),
  parkBench: () => G(B(1.4, 0.06, 0.42, WOOD, 0, 0.42, 0), B(1.4, 0.4, 0.05, WOOD, 0, 0.5, 0.19), B(0.06, 0.42, 0.4, DARK, -0.6, 0, 0), B(0.06, 0.42, 0.4, DARK, 0.6, 0, 0)),
  mailbox: () => G(B(0.06, 1.0, 0.06, WOOD), B(0.3, 0.25, 0.42, '#2f5d8a', 0, 1.0, 0), B(0.04, 0.15, 0.04, '#c0392b', 0.17, 1.15, 0.1)),
  bbq: () => G(B(0.04, 0.6, 0.04, DARK, -0.25, 0, -0.25), B(0.04, 0.6, 0.04, DARK, 0.25, 0, -0.25), B(0.04, 0.6, 0.04, DARK, -0.25, 0, 0.25), B(0.04, 0.6, 0.04, DARK, 0.25, 0, 0.25),
    C(0.36, 0.26, 0.32, DARK, 0, 0.6, 0), C(0.37, 0.37, 0.03, '#555', 0, 0.92, 0), S(0.06, '#c0392b', 0.12, 0.92, 0.05), S(0.06, '#8a5a2b', -0.1, 0.92, -0.05)),
  fountain: () => G(C(0.7, 0.74, 0.4, '#cfc6b8'), C(0.62, 0.62, 0.02, '#5fb8e8', 0, 0.37, 0, { r: 0.1, m: 0.2, e: '#2a8fd0', ei: 0.2 }), C(0.1, 0.14, 0.9, '#cfc6b8'),
    C(0.32, 0.18, 0.12, '#cfc6b8', 0, 0.9, 0), C(0.27, 0.27, 0.02, '#5fb8e8', 0, 1.0, 0, { e: '#2a8fd0', ei: 0.2 })),
  pool: () => G(B(4, 0.3, 2.5, '#e9e2d6'), B(3.6, 0.02, 2.1, '#3fb0e8', 0, 0.3, 0, { r: 0.05, m: 0.1, e: '#1d7fb8', ei: 0.25 }),
    B(0.05, 0.6, 0.05, METAL, 1.5, 0.3, -1.05), B(0.05, 0.6, 0.05, METAL, 1.8, 0.3, -1.05), C(0.25, 0.25, 0.06, '#ff5c9a', -1.0, 0.32, 0.4)),
  car: () => G(B(1.8, 0.5, 3.9, '#c0392b', 0, 0.3, 0, { m: 0.4, r: 0.35 }), B(1.56, 0.48, 2.0, '#2b3440', 0, 0.8, -0.25, { m: 0.3, r: 0.1 }),
    B(1.6, 0.06, 1.8, '#c0392b', 0, 1.26, -0.25, { m: 0.4, r: 0.35 }), wheel(-0.88, 1.25), wheel(0.88, 1.25), wheel(-0.88, -1.25), wheel(0.88, -1.25),
    S(0.1, '#fff6d0', -0.6, 0.5, 1.9, { e: '#fff6d0', ei: 1 }), S(0.1, '#fff6d0', 0.6, 0.5, 1.9, { e: '#fff6d0', ei: 1 })),
  // pets & fun
  cat: () => G(S(0.16, '#d98c3f'), S(0.11, '#d98c3f', 0.17, 0.12, 0), C(0.03, 0.05, 0.08, '#d98c3f', 0.2, 0.3, 0.05), C(0.03, 0.05, 0.08, '#d98c3f', 0.2, 0.3, -0.05),
    rot(C(0.025, 0.02, 0.35, '#d98c3f', -0.2, 0.05, 0), 0, 0, 1.1)),
  dog: () => G(B(0.55, 0.26, 0.24, '#b07a45', 0, 0.22, 0), S(0.14, '#b07a45', 0.33, 0.4, 0), B(0.1, 0.08, 0.1, '#8a5a2b', 0.45, 0.42, 0),
    B(0.05, 0.12, 0.08, '#6b4a2f', 0.3, 0.6, 0.09), B(0.05, 0.12, 0.08, '#6b4a2f', 0.3, 0.6, -0.09),
    [[-0.2, -0.08], [-0.2, 0.08], [0.2, -0.08], [0.2, 0.08]].map(([x, z]) => B(0.07, 0.22, 0.07, '#b07a45', x, 0, z)), rot(B(0.04, 0.22, 0.04, '#b07a45', -0.3, 0.35, 0), 0, 0, 0.7)),
  doghouse: () => G(B(1.2, 0.8, 1.2, '#b23b3b'), rot(cone(1.0, 0.6, '#4a3426', 0.8, 4), 0, Math.PI / 4, 0), B(0.42, 0.52, 0.02, '#2b1d14', 0, 0, 0.61)),
  aquarium: () => G(B(1.3, 0.7, 0.45, DARK), B(1.3, 0.62, 0.45, '#bfe3ff', 0, 0.7, 0, { r: 0.05, t: 0.3 }), B(1.22, 0.5, 0.38, '#3fa9e0', 0, 0.72, 0, { e: '#2a8fd0', ei: 0.35, t: 0.6 }),
    S(0.05, '#ff8a4c', -0.3, 0.95, 0), S(0.05, '#ffd34d', 0.2, 0.85, 0.05), S(0.04, '#ff5c9a', 0.4, 1.0, -0.05), B(0.04, 0.3, 0.04, '#3f7d4a', -0.45, 0.72, 0), B(0.04, 0.22, 0.04, '#3f7d4a', 0.5, 0.72, 0)),
  beanbag: () => { const b = S(0.45, '#ff8a4c'); b.scale.set(1, 0.6, 1); b.position.y = 0.27; return G(b); },
  guitar: () => G(B(0.05, 0.55, 0.05, DARK, 0, 0, -0.12), rot(G((() => { const s = S(0.17, '#b5651d', 0, 0, 0); s.scale.z = 0.35; return s; })(),
    B(0.05, 0.6, 0.03, '#3a2a20', 0, 0.25, 0), B(0.08, 0.12, 0.03, '#3a2a20', 0, 0.85, 0)), -0.25, 0, 0).translateY(0.15)),
  arcade: () => G(B(0.8, 1.7, 0.7, '#3a2a6a'), rot(B(0.62, 0.45, 0.02, '#4dd2ff', 0, 1.0, 0.33, { e: '#4dd2ff', ei: 0.9 }), -0.2, 0, 0), B(0.8, 0.08, 0.28, '#222', 0, 0.85, 0.42),
    B(0.8, 0.22, 0.05, '#ff5c9a', 0, 1.5, 0.33, { e: '#ff5c9a', ei: 0.9 }), S(0.035, '#ffd34d', -0.15, 0.92, 0.45), S(0.035, '#3ccf91', 0.0, 0.92, 0.45), S(0.035, '#ff4d4d', 0.15, 0.92, 0.45)),
  piano: () => G(B(1.5, 1.2, 0.55, '#111', 0, 0, -0.2, { r: 0.2, m: 0.1 }), B(1.4, 0.04, 0.22, WHITE, 0, 0.74, 0.15), B(1.4, 0.03, 0.08, '#111', 0, 0.78, 0.08),
    B(0.8, 0.45, 0.3, '#111', 0, 0, 0.35)),
};

/** Fresh model for an item id, with its own scale cleared so pop-in animation can drive it. */
export function makeModel(id) {
  const f = MODELS[id];
  const inner = f ? f() : B(0.5, 0.5, 0.5, '#ff00ff');
  const g = new THREE.Group();
  g.add(inner);
  return g;
}

// ---------------------------------------------------------------- shop thumbnails
let thumbR = null, thumbScene = null, thumbCam = null, thumbFailed = false;
const thumbs = new Map();

/** PNG data URL of any object, rendered once per key and cached. Null when WebGL is unavailable. */
export function renderThumb(key, make, dist = 4.1, pixels = 160) {
  key += ":" + pixels;
  if (thumbs.has(key)) return thumbs.get(key);
  if (thumbFailed) return null;
  try {
    if (!thumbR) {
      thumbR = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
      thumbR.setSize(160, 160);
      thumbR.toneMapping = THREE.ACESFilmicToneMapping;
      thumbScene = new THREE.Scene();
      const sun = new THREE.DirectionalLight(0xffffff, 2.2);
      sun.position.set(3, 6, 4);
      thumbScene.add(new THREE.HemisphereLight(0xffffff, 0x8a7a66, 1.4), sun);
      thumbCam = new THREE.PerspectiveCamera(28, 1, 0.01, 100);
    }
    const m = make();
    thumbScene.add(m);
    const box = new THREE.Box3().setFromObject(m);
    const c = box.getCenter(new THREE.Vector3()), r = box.getSize(new THREE.Vector3()).length() / 2 || 0.5;
    thumbCam.position.copy(c).add(new THREE.Vector3(1, 0.8, 1.35).normalize().multiplyScalar(r * dist));
    thumbCam.lookAt(c);
    let camera = thumbCam;
    if (key.startsWith('pet:')) {
      const size = box.getSize(new THREE.Vector3());
      const half = Math.max(size.x, size.y) * 0.59;
      camera = new THREE.OrthographicCamera(-half, half, half, -half, 0.01, 20);
      camera.position.copy(c).add(new THREE.Vector3(0, .55, 6));
      camera.lookAt(c);
    }
    if (thumbR.domElement.width !== pixels) thumbR.setSize(pixels, pixels);
    thumbR.render(thumbScene, camera);
    const url = thumbR.domElement.toDataURL('image/png');
    thumbScene.remove(m);
    thumbs.set(key, url);
    return url;
  } catch {
    thumbFailed = true;
    return null;
  }
}

/** Shop picture of an item. */
export const thumb = (id) => renderThumb(id, () => makeModel(id));
