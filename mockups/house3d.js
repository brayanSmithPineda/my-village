// Mockup: 3D house. Rooms are goals; furniture unlocks with check-ins. Views: 3D overview, Walk, Plan.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

// ---------------------------------------------------------------- sample data
const UNLOCK = [1, 3, 7, 14, 30, 50, 80, 120, 170, 230];
const DATES = [
  { label: 'Jan 1', f: 1 / 365 }, { label: 'Mar 1', f: 59 / 365 }, { label: 'Jun 30', f: 181 / 365 }, { label: '🎄 Dec 25', f: 359 / 365, xmas: true },
];
const CONSISTENCY = { code: 0.82, english: 0.55, math: 0.5, creator: 0.72, health: 0.66, money: 0.45, living: 1 };
const GIFTS_BY_DATE = [0, 2, 4, 9];
const GIFT_MSGS = [
  ['💌', 'You, Dec 2026', 'If you are reading this, you did it. Remember how scared you were to start?'],
  ['🚀', 'Sam', 'Watching your code studio fill up all year was the best part of my feed.'],
  ['🔥', 'Alex', 'You posted even on the days nobody watched. That is why people watch now.'],
];

const H = 2.7; // wall height
const ROOMS = [
  { id: 'code', name: 'Code studio', emoji: '💻', x0: -10, x1: -5, z0: -7, z1: 0, wall: '#e3e8f0', floor: 'oak', color: '#4f8cff' },
  { id: 'english', name: 'English library', emoji: '🗣️', x0: -5, x1: 0, z0: -7, z1: 0, wall: '#efe4d6', floor: 'walnut', color: '#ff8a4c' },
  { id: 'math', name: 'Math room', emoji: '📐', x0: 0, x1: 5, z0: -7, z1: 0, wall: '#e8e3ef', floor: 'oak', color: '#a77bff' },
  { id: 'creator', name: 'Creator studio', emoji: '🎬', x0: 5, x1: 10, z0: -7, z1: 0, wall: '#2e2f36', floor: 'concrete', color: '#ff5c9a' },
  { id: 'health', name: 'Home gym', emoji: '💪', x0: -10, x1: -4, z0: 0, z1: 7, wall: '#e3efe8', floor: 'rubber', color: '#3ccf91' },
  { id: 'living', name: 'Living room', emoji: '🎄', x0: -4, x1: 4, z0: 0, z1: 7, wall: '#f1e9de', floor: 'oak', color: '#c0392b' },
  { id: 'money', name: 'Sales office', emoji: '💰', x0: 4, x1: 10, z0: 0, z1: 7, wall: '#f2ecdc', floor: 'walnut', color: '#d4a017' },
];
ROOMS.forEach((r) => { r.cx = (r.x0 + r.x1) / 2; r.cz = (r.z0 + r.z1) / 2; r.w = r.x1 - r.x0; r.d = r.z1 - r.z0; });

let st = { mode: 'overview', date: 3, slip: false, lights: true, sel: 'code' };
const checkins = (id) => {
  if (id === 'living') return 999;
  const n = Math.round(DATES[st.date].f * 365 * CONSISTENCY[id]);
  return st.date === 0 ? (CONSISTENCY[id] >= 0.5 ? 1 : 0) : n;
};
const unlocked = (id) => UNLOCK.filter((u) => checkins(id) >= u).length;
const litToday = (id) => {
  if (id === 'living') return true;
  if (st.date === 0) return checkins(id) > 0;
  const h = Math.sin((st.date + 1) * 12.9898 + id.length * 78.233) * 43758.5453;
  return h - Math.floor(h) < CONSISTENCY[id] + 0.1;
};

// ---------------------------------------------------------------- renderer
const host = document.getElementById('scene');
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ antialias: true });
} catch {
  document.getElementById('nogl').style.display = 'grid';
  throw new Error('WebGL unavailable');
}
renderer.setPixelRatio(Math.min(2, devicePixelRatio));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
host.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

const persp = new THREE.PerspectiveCamera(38, 1, 0.05, 300);
const ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 200);
let camera = persp;
const orbit = new OrbitControls(persp, renderer.domElement);
orbit.enableDamping = true;
orbit.maxPolarAngle = 1.15;
orbit.minDistance = 6;
orbit.maxDistance = 70;
orbit.target.set(0, 0, 0);
persp.position.set(3, 22, 17);
const planCtl = new OrbitControls(ortho, renderer.domElement);
planCtl.enableRotate = false;
planCtl.screenSpacePanning = true;
planCtl.enabled = false;
ortho.position.set(0, 40, 0.001);
ortho.lookAt(0, 0, 0);

const hemi = new THREE.HemisphereLight(0xfff6ea, 0x8a7a66, 0.5);
const sun = new THREE.DirectionalLight(0xfff1dc, 2.4);
sun.position.set(-12, 22, 10);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 70 });
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.02;
scene.add(hemi, sun);

// ---------------------------------------------------------------- materials & primitives
const mats = new Map();
function mat(color, o = {}) {
  const key = color + JSON.stringify(o);
  if (!mats.has(key)) mats.set(key, new THREE.MeshStandardMaterial({ color, roughness: o.r ?? 0.7, metalness: o.m ?? 0, emissive: o.e ?? 0x000000, emissiveIntensity: o.ei ?? 1, map: o.map ?? null, transparent: !!o.t, opacity: o.t ?? 1 }));
  return mats.get(key);
}
const shadowy = (m) => { m.castShadow = m.receiveShadow = true; return m; };
// All helpers take the BOTTOM y, so furniture sits on surfaces naturally.
const B = (w, h, d, c, x = 0, y = 0, z = 0, o) => { const m = shadowy(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(c, o))); m.position.set(x, y + h / 2, z); return m; };
const C = (rt, rb, h, c, x = 0, y = 0, z = 0, o, seg = 20) => { const m = shadowy(new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat(c, o))); m.position.set(x, y + h / 2, z); return m; };
const S = (r, c, x = 0, y = 0, z = 0, o) => { const m = shadowy(new THREE.Mesh(new THREE.SphereGeometry(r, 20, 14), mat(c, o))); m.position.set(x, y + r, z); return m; };
const G = (...kids) => { const g = new THREE.Group(); kids.flat().forEach((k) => g.add(k)); return g; };
const rot = (o, x = 0, y = 0, z = 0) => { o.rotation.set(x, y, z); return o; };

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
const FLOORS = {
  oak: canvasTex(512, 512, (x, w, h) => { for (let i = 0; i < 16; i++) { x.fillStyle = `hsl(30, ${38 + (i % 3) * 4}%, ${56 + ((i * 7) % 5) * 2}%)`; x.fillRect(0, i * 32, w, 32); x.fillStyle = 'rgba(0,0,0,.12)'; x.fillRect(0, i * 32, w, 1.5); x.fillRect(((i * 137) % w), i * 32, 1.5, 32); } }),
  walnut: canvasTex(512, 512, (x, w, h) => { for (let i = 0; i < 16; i++) { x.fillStyle = `hsl(24, ${35 + (i % 3) * 4}%, ${33 + ((i * 7) % 5) * 2}%)`; x.fillRect(0, i * 32, w, 32); x.fillStyle = 'rgba(0,0,0,.18)'; x.fillRect(0, i * 32, w, 1.5); x.fillRect(((i * 211) % w), i * 32, 1.5, 32); } }),
  concrete: canvasTex(256, 256, (x, w, h) => { x.fillStyle = '#7d7a76'; x.fillRect(0, 0, w, h); for (let i = 0; i < 1800; i++) { x.fillStyle = `rgba(${Math.random() < .5 ? 0 : 255},${Math.random() < .5 ? 0 : 255},${Math.random() < .5 ? 0 : 255},.04)`; x.fillRect(Math.random() * w, Math.random() * h, 2, 2); } }),
  rubber: canvasTex(256, 256, (x, w, h) => { x.fillStyle = '#3d4249'; x.fillRect(0, 0, w, h); x.strokeStyle = 'rgba(255,255,255,.07)'; for (let i = 0; i <= 4; i++) { x.beginPath(); x.moveTo(i * 64, 0); x.lineTo(i * 64, h); x.moveTo(0, i * 64); x.lineTo(w, i * 64); x.stroke(); } }),
};
Object.values(FLOORS).forEach((t) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; });
const textPlane = (w, h, draw) => new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: canvasTex(Math.round(w * 200), Math.round(h * 200), draw), roughness: 0.8 }));

// ---------------------------------------------------------------- furniture
const WOOD = '#9b6b45', DARK = '#2b2b30', METAL = '#9aa0a8', WHITE = '#f4f1ec';
const legs4 = (w, d, hgt, c = DARK, t = 0.05) => [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => B(t, hgt, t, c, a * (w / 2 - t), 0, b * (d / 2 - t)));
const F = {
  desk: (w = 1.6, d = 0.75, c = WOOD) => G(B(w, 0.05, d, c, 0, 0.72, 0), legs4(w, d, 0.72)),
  chair: (c = DARK) => G(B(0.5, 0.08, 0.5, c, 0, 0.45, 0), B(0.48, 0.55, 0.06, c, 0, 0.53, 0.22), C(0.03, 0.03, 0.45, METAL), C(0.25, 0.25, 0.03, METAL)),
  monitor: (glow = '#4f8cff') => G(C(0.12, 0.14, 0.02, DARK), B(0.04, 0.32, 0.04, DARK, 0, 0, 0), B(0.72, 0.42, 0.03, DARK, 0, 0.3, 0), B(0.66, 0.36, 0.005, glow, 0, 0.33, -0.017, { e: glow, ei: 0.7 })),
  laptop: () => G(B(0.36, 0.02, 0.25, '#c7cad0', 0, 0, 0, { m: 0.6, r: 0.3 }), rot(B(0.36, 0.24, 0.012, '#c7cad0', 0, 0.01, -0.13, { m: 0.6, r: 0.3 }), -0.25), rot(B(0.32, 0.2, 0.002, '#7fb3ff', 0, 0.03, -0.122, { e: '#7fb3ff', ei: 0.5 }), -0.25)),
  keyboard: () => B(0.45, 0.02, 0.15, '#e5e5e5'),
  books: (n = 5) => G(Array.from({ length: n }, (_, i) => rot(B(0.05, 0.22 + (i % 3) * 0.03, 0.16, ['#b23b3b', '#2f5d8a', '#d9a441', '#3f7d55', '#6b4c8a'][i % 5], i * 0.055 - n * 0.027, 0, 0), 0, 0, (i === n - 1 ? 0.25 : 0)))),
  bookshelf: (w = 1.3, h = 2, c = WOOD) => G(
    B(w, h, 0.04, c, 0, 0, -0.17), B(0.04, h, 0.38, c, -w / 2, 0, 0), B(0.04, h, 0.38, c, w / 2, 0, 0),
    [0, 0.5, 1, 1.5, 1.96].map((y) => B(w, 0.04, 0.38, c, 0, y, 0)),
    [0.04, 0.54, 1.04, 1.54].map((y, j) => F.books(6 + (j % 3)).translateY(y).translateX(-0.2 + (j % 2) * 0.3))),
  plant: (s = 1) => { const g = G(C(0.17, 0.13, 0.32, '#c9b8a3'), S(0.3, '#3f7d4a', 0, 0.3, 0), S(0.22, '#4f9a5a', 0.12, 0.55, 0.05), S(0.18, '#3a7044', -0.1, 0.62, -0.05)); g.scale.setScalar(s); return g; },
  rug: (w, d, c) => B(w, 0.012, d, c, 0, 0, 0, { r: 1 }),
  roundRug: (r, c) => C(r, r, 0.012, c, 0, 0, 0, { r: 1 }, 40),
  floorLamp: () => G(C(0.16, 0.16, 0.03, DARK), C(0.02, 0.02, 1.5, DARK), C(0.14, 0.24, 0.3, '#f3e3c3', 0, 1.45, 0, { e: '#ffcf80', ei: 0.6 })),
  sofa: (w = 2.3, c = '#6f7d6a') => G(B(w, 0.42, 0.95, c, 0, 0.05, 0), B(w, 0.5, 0.22, c, 0, 0.42, 0.37), B(0.2, 0.62, 0.95, c, -w / 2 + 0.1, 0.05, 0), B(0.2, 0.62, 0.95, c, w / 2 - 0.1, 0.05, 0),
    B(w / 2 - 0.25, 0.12, 0.7, '#7f8d78', -w / 4 + 0.03, 0.47, -0.08), B(w / 2 - 0.25, 0.12, 0.7, '#7f8d78', w / 4 - 0.03, 0.47, -0.08), legs4(w, 0.9, 0.05, '#3a2a20')),
  armchair: (c = '#b0703f') => F.sofa(1.05, c),
  coffeeTable: () => G(B(1.1, 0.05, 0.6, '#7a5236', 0, 0.38, 0), legs4(1.1, 0.6, 0.38, '#7a5236')),
  tv: () => G(B(1.8, 0.45, 0.42, '#3b2a20'), B(1.5, 0.86, 0.05, '#111', 0, 0.5, 0.1), B(1.42, 0.78, 0.005, '#24324d', 0, 0.54, 0.072, { e: '#3c5a8f', ei: 0.35 })),
  board: (w, h, bg, draw) => { const p = textPlane(w, h, (x, cw, ch) => { x.fillStyle = bg; x.fillRect(0, 0, cw, ch); draw(x, cw, ch); }); p.position.y = 1.5; return G(p, B(w + 0.06, 0.04, 0.06, '#7a5236', 0, 1.5 - h / 2 - 0.04, 0.02)); },
  globe: () => G(C(0.1, 0.13, 0.04, '#7a5236'), C(0.015, 0.015, 0.25, '#b08d57', 0, 0.04, 0), S(0.17, '#3a7bd5', 0, 0.2, 0, { r: 0.4 })),
  trophy: () => G(B(0.14, 0.06, 0.14, DARK), C(0.025, 0.025, 0.1, '#e8b923', 0, 0.06, 0, { m: 0.9, r: 0.25 }), C(0.09, 0.04, 0.13, '#e8b923', 0, 0.15, 0, { m: 0.9, r: 0.25 })),
  mug: (c = '#f4f1ec') => C(0.045, 0.04, 0.1, c),
  armchairReading: () => G(F.armchair('#9e5a3a'), F.floorLamp().translateX(0.8)),
  // gym
  yogaMat: () => B(0.7, 0.012, 1.8, '#7ad3a8', 0, 0, 0, { r: 1 }),
  dumbbells: () => G(B(1.1, 0.5, 0.35, DARK), [-0.35, 0, 0.35].map((x) => G(C(0.07, 0.07, 0.08, '#555', x - 0.1, 0.5, 0), C(0.07, 0.07, 0.08, '#555', x + 0.1, 0.5, 0), rot(C(0.018, 0.018, 0.26, METAL, x, 0.58, 0), 0, 0, Math.PI / 2)))),
  bench: () => G(B(1.2, 0.1, 0.32, '#222', 0, 0.42, 0), B(0.08, 0.42, 0.25, METAL, -0.45, 0, 0), B(0.08, 0.42, 0.25, METAL, 0.45, 0, 0)),
  bike: () => G(rot(new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.035, 10, 30), mat('#222')), 0, Math.PI / 2, 0).translateY(0.34).translateZ(0.5),
    rot(new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.035, 10, 30), mat('#222')), 0, Math.PI / 2, 0).translateY(0.34).translateZ(-0.5),
    rot(B(0.05, 0.05, 1.05, '#3ccf91', 0, 0.55, 0), 0.15), B(0.05, 0.5, 0.05, '#3ccf91', 0, 0.35, -0.2), B(0.22, 0.05, 0.1, '#222', 0, 0.85, -0.2), B(0.4, 0.04, 0.04, '#222', 0, 0.9, 0.45)),
  bag: () => G(C(0.2, 0.2, 1, '#b33a3a', 0, 0.8, 0), C(0.01, 0.01, 0.6, METAL, 0, 1.8, 0), B(0.4, 0.03, 0.03, DARK, 0, 2.4, 0)),
  treadmill: () => G(B(0.8, 0.15, 1.8, '#222'), B(0.66, 0.02, 1.5, '#444', 0, 0.15, 0.05), B(0.05, 1.1, 0.05, METAL, -0.35, 0.15, -0.8), B(0.05, 1.1, 0.05, METAL, 0.35, 0.15, -0.8), B(0.8, 0.25, 0.08, '#333', 0, 1.2, -0.8)),
  bottle: () => C(0.04, 0.04, 0.24, '#36a3e0', 0, 0, 0, { r: 0.2 }),
  ball: () => S(0.3, '#d9a441'),
  medal: () => G(C(0.1, 0.1, 0.02, '#e8b923', 0, 1.6, 0, { m: 0.9, r: 0.25 }).rotateX(Math.PI / 2)),
  // creator
  ringLight: () => G(C(0.02, 0.02, 1.5, DARK), rot(new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.03, 12, 40), mat('#fff', { e: '#fff6e0', ei: 1.4 })), 0, 0, 0).translateY(1.75)),
  camera: () => G([0, 2.1, 4.2].map((a) => rot(C(0.012, 0.012, 1.3, DARK, Math.sin(a) * 0.2, 0, Math.cos(a) * 0.2), Math.cos(a) * 0.15, 0, -Math.sin(a) * 0.15)), B(0.22, 0.16, 0.14, '#222', 0, 1.3, 0), rot(C(0.06, 0.06, 0.12, '#111', 0, 1.32, -0.12), Math.PI / 2)),
  mic: () => G(C(0.1, 0.1, 0.02, DARK), C(0.012, 0.012, 1.2, DARK), C(0.045, 0.045, 0.16, '#555', 0, 1.2, 0, { m: 0.5 })),
  backdrop: (c) => G(B(2.4, 2.3, 0.03, c, 0, 0, 0)),
  neon: (text, c) => { const p = textPlane(1.6, 0.4, (x, w, h) => { x.fillStyle = 'rgba(0,0,0,0)'; x.clearRect(0, 0, w, h); x.font = `bold ${h * 0.6}px system-ui`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.shadowColor = c; x.shadowBlur = 25; x.fillStyle = c; x.fillText(text, w / 2, h / 2); }); p.material.transparent = true; p.material.emissive = new THREE.Color(c); p.material.emissiveMap = p.material.map; p.material.emissiveIntensity = 1.4; p.position.y = 1.9; return G(p); },
  stool: () => G(C(0.2, 0.2, 0.05, '#ff5c9a', 0, 0.62, 0), C(0.02, 0.02, 0.62, METAL)),
  phoneTripod: () => G(C(0.01, 0.01, 1.1, DARK), B(0.09, 0.17, 0.01, '#111', 0, 1.1, 0)),
  // office
  cabinet: () => G(B(0.5, 1.1, 0.6, '#8c939e', 0, 0, 0, { m: 0.4, r: 0.4 }), [0.2, 0.55, 0.9].map((y) => B(0.2, 0.03, 0.02, '#ddd', 0, y, -0.31))),
  deskPhone: () => G(B(0.22, 0.06, 0.18, DARK), B(0.2, 0.05, 0.06, DARK, 0, 0.06, 0.05)),
  safe: () => G(B(0.6, 0.7, 0.55, '#3b3f45', 0, 0, 0, { m: 0.5, r: 0.4 }), rot(C(0.07, 0.07, 0.03, '#c9a227', 0, 0.35, -0.29, { m: 0.9, r: 0.3 }), Math.PI / 2)),
  roundTable: () => G(C(0.6, 0.6, 0.05, '#e9e2d6', 0, 0.72, 0, undefined, 40), C(0.05, 0.05, 0.72, '#7a5236'), C(0.3, 0.3, 0.03, '#7a5236')),
};

// Boards with content
const chart = (x, w, h) => { x.strokeStyle = '#2e7d32'; x.lineWidth = h * 0.04; x.beginPath(); [0.1, 0.25, 0.2, 0.45, 0.4, 0.7, 0.85].forEach((v, i) => x.lineTo(w * (0.08 + i * 0.14), h * (0.9 - v * 0.8))); x.stroke(); x.fillStyle = '#333'; x.font = `bold ${h * 0.14}px system-ui`; x.fillText('Sales 2027', w * 0.06, h * 0.18); };
const chalk = (x, w, h) => { x.fillStyle = 'rgba(255,255,255,.85)'; x.font = `${h * 0.16}px Georgia`; x.fillText('e^(iπ) + 1 = 0', w * 0.08, h * 0.3); x.fillText('∫ x² dx = x³/3', w * 0.08, h * 0.55); x.fillText('a² + b² = c²', w * 0.08, h * 0.8); };
const english = (x, w, h) => { x.fillStyle = '#c0392b'; x.font = `bold ${h * 0.22}px Georgia`; x.fillText('Speak.', w * 0.1, h * 0.4); x.fillStyle = '#2f4a3a'; x.fillText('Every day.', w * 0.1, h * 0.75); };
const codeBoard = (x, w, h) => { x.fillStyle = '#9cdcfe'; x.font = `${h * 0.11}px Menlo, monospace`; ['const goal = "ship";', 'while (2027) {', '  build();', '  learn();', '}'].forEach((l, i) => x.fillText(l, w * 0.06, h * (0.2 + i * 0.17))); };

// Each room: 10 items in unlock order. [factory, x, z, rotY, y?] in room-local coords (z- is back wall).
const ITEMS = {
  code: [[() => G(F.desk(1.8), F.laptop().translateY(0.77).translateX(-0.5)), 0, -2.9, 0], [() => F.chair(), 0, -2.2, Math.PI], [() => F.monitor().translateY(0.77), 0.2, -3.05, 0], [() => F.keyboard().translateY(0.77), 0.2, -2.75, 0],
    [() => F.bookshelf(1.2, 2), -2.25, -1.5, Math.PI / 2], [() => F.plant(0.9), 2.05, -3.1, 0], [() => F.board(1.8, 1, '#1e1e1e', codeBoard), 2.43, -1, -Math.PI / 2], [() => F.rug(2.4, 1.8, '#3d4a63'), 0, -2.3, 0],
    [() => F.monitor('#ff8a4c').translateY(0.77), -0.55, -3.0, 0.25], [() => F.trophy().translateY(2.0), -2.25, -1.5, Math.PI / 2]],
  english: [[() => F.armchairReading(), 0.5, -2.6, 0], [() => F.bookshelf(1.6, 2.2, '#6b4a33'), -2.25, -1.8, Math.PI / 2], [() => F.roundRug(1.2, '#b8573a'), 0.4, -1.8, 0], [() => F.globe().translateY(0), 1.7, -0.6, 0],
    [() => F.bookshelf(1.6, 2.2, '#6b4a33'), -2.25, 0.2, Math.PI / 2], [() => F.coffeeTable(), 0.4, -1.3, 0], [() => F.board(1.4, 0.8, '#f5efe4', english), 2.43, -1.8, -Math.PI / 2], [() => F.mug('#c0392b').translateY(0.43), 0.6, -1.3, 0],
    [() => F.plant(1.1), 1.9, 2.8, 0], [() => F.trophy().translateY(2.2), -2.25, 0.2, Math.PI / 2]],
  math: [[() => G(F.desk(1.4), F.books(4).translateY(0.77).translateX(0.4)), -0.6, -2.9, 0], [() => F.chair('#5b4b8a'), -0.6, -2.2, Math.PI], [() => F.board(2.2, 1.2, '#2f4a3a', chalk), 0.5, -3.43, 0], [() => F.mug().translateY(0.77), -1.0, -2.85, 0],
    [() => F.bookshelf(1, 1.6, '#cfc6b8'), 2.25, -2.3, -Math.PI / 2], [() => F.roundRug(1, '#7c6aa8'), 0, -0.5, 0], [() => F.plant(0.8), -2.0, 2.9, 0], [() => F.roundTable(), 0.6, 0.8, 0],
    [() => F.globe().translateY(0.77), 0.9, 0.8, 0], [() => F.trophy().translateY(1.65), 2.25, -2.3, -Math.PI / 2]],
  creator: [[() => F.camera(), 0, 0.6, Math.PI], [() => F.backdrop('#ff5c9a'), 0, -3.35, 0], [() => F.ringLight(), 0.9, -0.2, 0], [() => F.stool(), 0, -2.2, 0],
    [() => F.mic(), -0.5, -2.0, 0], [() => F.neon('CREATE', '#ff5c9a'), 0, -3.3, 0], [() => G(F.desk(1.4, 0.7, '#222'), F.monitor('#ff5c9a').translateY(0.77)), 2.05, 1.6, -Math.PI / 2], [() => F.phoneTripod(), -1.1, 0.2, 0],
    [() => F.plant(0.9), -2.1, -3.0, 0], [() => F.trophy().translateY(0.77), 2.05, 2.1, -Math.PI / 2]],
  health: [[() => F.yogaMat(), -1.5, -1.2, 0], [() => F.dumbbells(), 0.6, -3.1, 0], [() => F.bench(), 0.6, -1.6, 0], [() => F.bottle(), -0.9, -2.0, 0],
    [() => F.bike(), 2.3, 0.6, 0], [() => F.bag(), -2.2, 2.2, 0], [() => F.treadmill(), 0.3, 1.6, 0], [() => F.ball(), -0.6, 0.0, 0],
    [() => F.plant(1), -2.5, -3.0, 0], [() => G(F.medal(), F.trophy().translateY(1.2)), -2.95, -0.5, Math.PI / 2]],
  money: [[() => G(F.desk(1.6), F.laptop().translateY(0.77).translateX(0.3)), 0, -2.9, 0], [() => F.chair('#7a5236'), 0, -2.2, Math.PI], [() => F.deskPhone().translateY(0.77), -0.5, -2.85, 0], [() => F.cabinet(), -2.6, -3.0, 0],
    [() => F.board(1.6, 1, '#ffffff', chart), 2.93, -1.5, -Math.PI / 2], [() => G(F.armchair('#4d5b6b')), -1.2, 1.5, Math.PI], [() => F.plant(1.1), 2.5, 3.0, 0], [() => F.safe(), 2.55, 1.0, -Math.PI / 2],
    [() => F.roundTable(), 0.5, 1.3, 0], [() => F.trophy().translateY(1.1), -2.6, -3.0, 0]],
};

// ---------------------------------------------------------------- build the house
const house = new THREE.Group();
scene.add(house);
const wallsGroup = new THREE.Group();
house.add(wallsGroup);

// ground
const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), mat('#ddd5c9', { r: 1 }));
ground.rotation.x = -Math.PI / 2;
ground.position.y = -0.02;
ground.receiveShadow = true;
scene.add(ground);
const slab = B(20.6, 0.2, 14.6, '#cfc6b8', 0, -0.2, 0);
house.add(slab);

const floorMeshes = [];
for (const r of ROOMS) {
  const t = FLOORS[r.floor].clone();
  t.needsUpdate = true;
  t.repeat.set(r.w / 3, r.d / 3);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(r.w, r.d), new THREE.MeshStandardMaterial({ map: t, roughness: r.floor === 'concrete' ? 0.9 : 0.55 }));
  m.rotation.x = -Math.PI / 2;
  m.position.set(r.cx, 0.001, r.cz);
  m.receiveShadow = true;
  m.userData.room = r.id;
  house.add(m);
  floorMeshes.push(m);
}

// walls: segments along an axis with door gaps. Also used for walk collision.
const solid = []; // 2D segments {x1,z1,x2,z2}
function wall(ax, fixed, from, to, gaps = [], color = '#f3eee6', t = 0.14) {
  const cuts = [from, ...gaps.flatMap(([c, w]) => [c - w / 2, c + w / 2]), to];
  for (let i = 0; i < cuts.length; i += 2) {
    const a = cuts[i], b = cuts[i + 1], len = b - a, mid = (a + b) / 2;
    if (len <= 0.01) continue;
    const m = ax === 'x' ? B(len + t, H, t, color, mid, 0, fixed) : B(t, H, len + t, color, fixed, 0, mid);
    wallsGroup.add(m);
    solid.push(ax === 'x' ? { x1: a, z1: fixed, x2: b, z2: fixed } : { x1: fixed, z1: a, x2: fixed, z2: b });
  }
  // door headers above gaps
  for (const [c, w] of gaps) {
    const m = ax === 'x' ? B(w, H - 2.1, t, color, c, 2.1, fixed) : B(t, H - 2.1, w, color, fixed, 2.1, c);
    wallsGroup.add(m);
  }
}
wall('x', -7, -10, 10); // back
wall('x', 7, -10, 10, [[0, 1.6]]); // front with entrance
wall('z', -10, -7, 7); // left
wall('z', 10, -7, 7); // right
wall('x', 0, -10, 10, [[-7.5, 1.1], [-2.5, 1.1], [2.5, 1.1], [7.5, 1.1]]); // middle with doors into back rooms
wall('z', -5, -7, 0, [[-1.2, 1]]);
wall('z', 0, -7, 0, [[-1.2, 1]]);
wall('z', 5, -7, 0, [[-1.2, 1]]);
wall('z', -4, 0, 7, [[3.5, 1.2]]);
wall('z', 4, 0, 7, [[3.5, 1.2]]);

// windows (glass panes on outer walls)
const glass = mat('#bfe3ff', { r: 0.05, m: 0.1, t: 0.55, e: '#9fd3ff', ei: 0.15 });
[[-7.5, -7], [-2.5, -7], [2.5, -7], [7.5, -7], [-7, 7], [-2.2, 7], [2.2, 7], [7, 7]].forEach(([x, z]) => {
  const g = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.2, 0.17), glass);
  g.position.set(x, 1.5, z);
  wallsGroup.add(g, B(1.75, 0.06, 0.24, WHITE, x, 0.88, z));
});

// ceilings: only shown in Walk mode, and they never block the sun's shadows
const ceilings = ROOMS.map((r) => {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(r.w, r.d), mat(r.wall === '#2e2f36' ? '#3a3b42' : '#f7f3ec', { r: 1 }));
  m.rotation.x = Math.PI / 2;
  m.position.set(r.cx, H, r.cz);
  m.visible = false;
  scene.add(m);
  return m;
});

// room lights + items
const roomState = {};
const pendants = [];
for (const r of ROOMS) {
  const light = new THREE.PointLight(0xffc47a, 0, Math.max(r.w, r.d) * 1.3, 1.6);
  light.position.set(r.cx, 2.35, r.cz);
  const pendant = G(C(0.01, 0.01, 0.35, DARK, 0, H - 0.35, 0), C(0.08, 0.22, 0.2, '#f3e3c3', 0, H - 0.55, 0, { e: '#ffcf80', ei: 0 }));
  pendant.position.set(r.cx, 0, r.cz);
  house.add(light, pendant);
  pendants.push(pendant);
  const items = (ITEMS[r.id] ?? []).map(([make, x, z, ry]) => {
    const o = make();
    o.position.x += r.cx + x;
    o.position.z += r.cz + z;
    o.rotation.y = ry;
    o.visible = false;
    o.userData.s = 0;
    house.add(o);
    return o;
  });
  roomState[r.id] = { light, pendant, items };
}

// living room: always furnished, plus Christmas tree, gifts, mess
const L = ROOMS.find((r) => r.id === 'living');
const at = (o, x, z, ry = 0) => { o.position.x += L.cx + x; o.position.z += L.cz + z; o.rotation.y = ry; house.add(o); return o; };
at(F.rug(3.4, 2.4, '#c9b79c'), -0.6, 0.2);
at(F.sofa(2.6), -0.6, 1.6, Math.PI);
at(F.coffeeTable(), -0.6, 0.2);
at(F.tv(), -0.6, -3.2);
at(F.armchair('#b0703f'), -2.9, 0.2, -Math.PI / 2);
at(F.floorLamp(), -3.4, 2.9);
at(F.plant(1.2), -3.4, -3.0);
at(F.board(1.4, 0.9, '#efe6d8', (x, w, h) => { x.fillStyle = '#c0392b'; x.font = `${h * 0.2}px Georgia`; x.fillText('2027', w * 0.3, h * 0.6); }), -3.93, -0.8, Math.PI / 2);
// cat
const cat = at(G(S(0.16, '#d98c3f', 0, 0, 0), S(0.11, '#d98c3f', 0.17, 0.12, 0), C(0.03, 0.05, 0.08, '#d98c3f', 0.2, 0.3, 0.05), C(0.03, 0.05, 0.08, '#d98c3f', 0.2, 0.3, -0.05), rot(C(0.025, 0.02, 0.35, '#d98c3f', -0.2, 0.05, 0), 0, 0, 1.1)), 0.3, 1.5, -0.4);
cat.position.y = 0.6;

const tree = new THREE.Group();
tree.add(C(0.08, 0.1, 0.4, '#5b3a22'));
[[1.0, 1.0, 0.35], [0.8, 0.9, 0.95], [0.58, 0.8, 1.45], [0.36, 0.65, 1.9]].forEach(([r, h, y]) => {
  const cone = shadowy(new THREE.Mesh(new THREE.ConeGeometry(r, h, 24), mat('#2f6b3a', { r: 0.8 })));
  cone.position.y = y + h / 2;
  tree.add(cone);
});
const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.13), mat('#ffd34d', { e: '#ffd34d', ei: 1.5, m: 0.5 }));
star.position.y = 2.75;
tree.add(star);
const ornaments = [];
for (let i = 0; i < 26; i++) {
  const y = 0.5 + Math.random() * 1.8, r = (1 - (y - 0.35) / 2.3) * 0.95 + 0.05, a = Math.random() * Math.PI * 2;
  const c = ['#ff4d4d', '#ffd34d', '#4dd2ff', '#ffffff'][i % 4];
  const o = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.3, roughness: 0.3 }));
  o.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
  tree.add(o);
  ornaments.push(o);
}
at(tree, 2.9, -2.5);
const gifts = [];
for (let i = 0; i < 12; i++) {
  const s = 0.22 + Math.random() * 0.15, c = ['#c0392b', '#2f6b3a', '#d4a017', '#3a5ba0', '#f4f1ec'][i % 5];
  const g = G(B(s, s * 0.8, s, c), B(s + 0.01, s * 0.8 + 0.01, 0.05, '#ffd34d'), B(0.05, s * 0.8 + 0.01, s + 0.01, '#ffd34d'));
  const a = (i / 12) * Math.PI * 2 + 0.3, rr = 0.75 + (i % 3) * 0.22;
  g.position.set(L.cx + 2.9 + Math.cos(a) * rr, 0, L.cz - 2.5 + Math.sin(a) * rr);
  g.rotation.y = a;
  g.visible = false;
  house.add(g);
  gifts.push(g);
}
// clutter from a stop-doing slip: boxes, pizza box, socks, phone left on the table
const mess = G(B(0.5, 0.35, 0.4, '#b48a5a', L.cx - 2.2, 0, L.cz + 1.2), B(0.4, 0.3, 0.35, '#a37a4c', L.cx - 2.0, 0.35, L.cz + 1.25),
  rot(B(0.42, 0.04, 0.42, '#e0c9a6', L.cx + 0.6, 0, L.cz - 0.9), 0, 0.5),
  B(0.18, 0.04, 0.08, '#8a5fbf', L.cx - 1.4, 0, L.cz - 1.2), B(0.15, 0.04, 0.08, '#4f8cff', L.cx + 1.2, 0, L.cz + 0.4), B(0.08, 0.01, 0.15, '#111', L.cx - 0.3, 0.43, L.cz + 0.2));
house.add(mess);

// snow outside
const snowGeo = new THREE.BufferGeometry();
const snowPos = new Float32Array(2500 * 3);
for (let i = 0; i < 2500; i++) { snowPos[i * 3] = (Math.random() - 0.5) * 60; snowPos[i * 3 + 1] = Math.random() * 25; snowPos[i * 3 + 2] = (Math.random() - 0.5) * 60; }
snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
const snow = new THREE.Points(snowGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.09, transparent: true, opacity: 0.9, depthWrite: false }));
scene.add(snow);

// ---------------------------------------------------------------- apply state
const roomAt = (x, z) => ROOMS.find((r) => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1);
function apply() {
  const xmas = !!DATES[st.date].xmas;
  document.body.classList.toggle('night', xmas);
  scene.background = new THREE.Color(xmas ? '#0d1530' : '#ece6dd');
  scene.fog = xmas ? new THREE.Fog('#0d1530', 30, 80) : null;
  ground.material.color.set(xmas ? '#7d889e' : '#ddd5c9');
  hemi.intensity = xmas ? 0.08 : 0.5;
  sun.intensity = xmas ? 0.25 : 2.4;
  sun.color.set(xmas ? '#8fa8ff' : '#fff1dc');
  scene.environmentIntensity = xmas ? 0.12 : 0.9;
  snow.visible = xmas;
  for (const r of ROOMS) {
    const s = roomState[r.id], on = st.lights && litToday(r.id);
    s.light.intensity = on ? (xmas ? 14 : 5) : 0;
    s.pendant.children[1].material = mat('#f3e3c3', { e: '#ffcf80', ei: on ? 1.2 : 0 });
    const k = unlocked(r.id);
    s.items.forEach((o, i) => { const vis = i < k; if (vis && !o.visible) { o.visible = true; o.userData.s = 0.01; } else if (!vis) o.visible = false; });
  }
  const g = GIFTS_BY_DATE[st.date];
  gifts.forEach((o, i) => (o.visible = i < g));
  mess.visible = st.slip;
  renderUI();
}

// ---------------------------------------------------------------- modes & camera
let walk = { x: -7.5, z: -1.5, yaw: 0, pitch: -0.08, tx: null, tz: null };
let fly = null; // overview camera tween
function setMode(m) {
  st.mode = m;
  document.body.classList.toggle('walk', m === 'walk');
  orbit.enabled = m === 'overview';
  planCtl.enabled = m === 'plan';
  camera = m === 'plan' ? ortho : persp;
  if (m === 'overview') { persp.fov = 38; persp.updateProjectionMatrix(); flyTo(st.sel, true); }
  if (m === 'walk') { const r = ROOMS.find((x) => x.id === st.sel) ?? ROOMS[0]; enterRoom(r); persp.fov = 70; persp.updateProjectionMatrix(); }
  resize();
  renderUI();
}
function enterRoom(r) {
  walk.x = r.cx; walk.z = r.cz + r.d / 2 - 0.9;
  walk.yaw = 0; walk.pitch = -0.12; walk.tx = walk.tz = null;
  if (r.id === 'living') { walk.x = r.cx + 1.6; walk.z = r.cz + 3.0; walk.yaw = 0.25; }
}
function flyTo(id, whole = false) {
  const r = ROOMS.find((x) => x.id === id);
  const target = whole || !r ? new THREE.Vector3(0, 0, 0) : new THREE.Vector3(r.cx, 0, r.cz);
  const off = whole || !r ? new THREE.Vector3(3, 22, 17) : new THREE.Vector3(1.5, 10, 8);
  if (innerWidth < innerHeight) { // portrait phones: look along the short side so the long house fills the screen
    if (whole || !r) off.set(24, 30, 1.5); else off.set(9, 13, 1.5);
  }
  fly = { t: 0, fromP: persp.position.clone(), fromT: orbit.target.clone(), toP: target.clone().add(off), toT: target };
}

// walk input
const keys = new Set();
addEventListener('keydown', (e) => keys.add(e.key.toLowerCase()));
addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
let drag = null;
renderer.domElement.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY, moved: 0 }; });
addEventListener('pointerup', (e) => {
  if (drag && drag.moved < 6) onTap(e);
  drag = null;
});
addEventListener('pointermove', (e) => {
  if (!drag) return;
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  drag.moved += Math.abs(dx) + Math.abs(dy);
  drag.x = e.clientX; drag.y = e.clientY;
  // "Grab the world" like Google Street View: drag down to look up, drag left to turn right.
  if (st.mode === 'walk') { walk.yaw += dx * 0.004; walk.pitch = Math.max(-1.1, Math.min(0.6, walk.pitch + dy * 0.003)); }
});
const ray = new THREE.Raycaster();
function onTap(e) {
  const rect = renderer.domElement.getBoundingClientRect();
  ray.setFromCamera(new THREE.Vector2(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1), camera);
  const hit = ray.intersectObjects(floorMeshes)[0];
  if (!hit) return;
  if (st.mode === 'walk') { walk.tx = hit.point.x; walk.tz = hit.point.z; }
  else { st.sel = hit.object.userData.room; if (st.mode === 'overview') flyTo(st.sel); renderUI(); }
}
function blocked(x1, z1, x2, z2) {
  const R = 0.25;
  if (Math.abs(x2) > 9.7 || Math.abs(z2) > 6.7) return true;
  for (const s of solid) {
    // distance from new point to segment
    const vx = s.x2 - s.x1, vz = s.z2 - s.z1, len = vx * vx + vz * vz;
    const t = Math.max(0, Math.min(1, ((x2 - s.x1) * vx + (z2 - s.z1) * vz) / len));
    const dx = x2 - (s.x1 + t * vx), dz = z2 - (s.z1 + t * vz);
    if (dx * dx + dz * dz < R * R) return true;
  }
  return false;
}
function stepWalk(dt) {
  let fx = 0, fz = 0;
  const f = (keys.has('w') || keys.has('arrowup')) - (keys.has('s') || keys.has('arrowdown'));
  const sd = (keys.has('d') || keys.has('arrowright')) - (keys.has('a') || keys.has('arrowleft'));
  if (f || sd) { walk.tx = null; fx = -Math.sin(walk.yaw) * f + Math.cos(walk.yaw) * sd; fz = -Math.cos(walk.yaw) * f - Math.sin(walk.yaw) * sd; }
  else if (walk.tx !== null) {
    const dx = walk.tx - walk.x, dz = walk.tz - walk.z, d = Math.hypot(dx, dz);
    if (d < 0.1) walk.tx = null; else { fx = dx / d; fz = dz / d; const want = Math.atan2(-dx, -dz); let diff = want - walk.yaw; diff = Math.atan2(Math.sin(diff), Math.cos(diff)); walk.yaw += diff * Math.min(1, dt * 4); }
  }
  const sp = 2.4 * dt, nx = walk.x + fx * sp, nz = walk.z + fz * sp;
  if (fx || fz) {
    if (!blocked(walk.x, walk.z, nx, nz)) { walk.x = nx; walk.z = nz; }
    else if (!blocked(walk.x, walk.z, nx, walk.z)) walk.x = nx;
    else if (!blocked(walk.x, walk.z, walk.x, nz)) walk.z = nz;
    else walk.tx = null;
  }
  persp.position.set(walk.x, 1.6, walk.z);
  persp.rotation.set(0, 0, 0);
  persp.rotation.order = 'YXZ';
  persp.rotation.y = walk.yaw;
  persp.rotation.x = walk.pitch;
  const r = roomAt(walk.x, walk.z);
  if (r && r.id !== st.sel) { st.sel = r.id; renderUI(); }
}

// ---------------------------------------------------------------- UI
const $ = (id) => document.getElementById(id);
function renderUI() {
  const r = ROOMS.find((x) => x.id === st.sel) ?? ROOMS[0];
  const xmas = !!DATES[st.date].xmas;
  const items = ROOMS.filter((x) => x.id !== 'living').reduce((a, x) => a + unlocked(x.id), 0);
  $('brand').innerHTML = `<div class="pill logo">🏠 My 2027 House</div>
    <div class="k">${st.mode === 'walk' ? `Walk · ${r.id === 'living' ? 'home' : `${unlocked(r.id)}/10 items`}` : xmas ? 'Christmas night 2027' : `${DATES[st.date].label}, 2027`}</div>
    <h1>${st.mode === 'walk' ? r.name : st.mode === 'plan' ? 'Floor plan' : 'Overview'}</h1>
    <div class="sub">${st.mode === 'walk' ? (litToday(r.id) ? '💡 Lights on: built today' : 'Lights off: not built yet today') : `${items}/60 items earned · ${GIFTS_BY_DATE[st.date]} gifts under the tree`}</div>`;
  $('modes').innerHTML = [['overview', '◎ 3D view'], ['walk', '🚶 Walk'], ['plan', '▦ Plan']].map(([m, l]) => `<button class="${st.mode === m ? 'on' : ''}" data-mode="${m}">${l}</button>`).join('');
  $('dates').innerHTML = DATES.map((d, i) => `<button class="${st.date === i ? 'on' : ''}" data-date="${i}">${d.label}</button>`).join('');
  $('toggles').innerHTML = [
    ['lights', '💡', 'Room lights'], ['slip', '💨', 'Slipped yesterday'], ['xmas', '🎄', 'Christmas night'],
  ].map(([k, e, t]) => `<button class="${(k === 'xmas' ? xmas : st[k]) ? 'on' : ''}" data-toggle="${k}">${e} <span class="t">${t}</span></button>`).join('');
  $('rooms').innerHTML = ROOMS.map((x) => `<button class="${st.sel === x.id ? 'on' : ''}" data-room="${x.id}">${x.emoji} ${x.name}</button>`).join('');
  if (r.id === 'living') {
    $('info').innerHTML = `<div class="k">Living room</div><h3>🎄 Tree & gifts</h3>
      <p>Friends' gifts pile up under the tree all year, wrapped until Christmas. <b>${GIFTS_BY_DATE[st.date]}</b> so far.</p>
      <p>The cat on the sofa is the future pet.</p>${xmas ? '<button class="open" data-open>🎁 Open your gifts</button>' : ''}`;
  } else {
    const n = checkins(r.id), k = unlocked(r.id), next = UNLOCK[k];
    $('info').innerHTML = `<div class="k">${r.emoji} ${r.name}</div><h3>${k}/10 items</h3>
      <div class="bar" style="--c:${r.color}"><i style="width:${k * 10}%"></i></div>
      <p><b>${n}</b> check-in${n === 1 ? '' : 's'} so far. ${next ? `Next piece of furniture in <b>${next - n}</b> more.` : 'Room complete 🏆'}</p>
      <p>${litToday(r.id) ? '💡 Lights on: you did it today.' : 'Lights off: not done today yet.'}</p>`;
  }
}
document.body.addEventListener('click', (e) => {
  const t = e.target.closest('[data-mode],[data-date],[data-toggle],[data-room],[data-open],.modal,.lbl');
  if (!t) return;
  if (t.classList.contains('modal')) { $('modal').innerHTML = ''; return; }
  if (t.dataset.mode) return setMode(t.dataset.mode);
  if (t.dataset.date) { st.date = +t.dataset.date; return apply(); }
  if (t.dataset.toggle) {
    const k = t.dataset.toggle;
    if (k === 'xmas') st.date = DATES[st.date].xmas ? 2 : 3; else st[k] = !st[k];
    return apply();
  }
  const room = t.dataset.room;
  if (room) {
    st.sel = room;
    if (st.mode === 'walk') enterRoom(ROOMS.find((x) => x.id === room));
    else if (st.mode === 'overview') flyTo(room);
    return renderUI();
  }
  if (t.dataset.open !== undefined) {
    $('modal').innerHTML = `<div class="modal"><div class="sheet"><div style="font-size:11px;letter-spacing:.1em;text-transform:uppercase;color:#8a8174">Christmas 2027</div>
      <h3>Your gifts are open</h3>${GIFT_MSGS.map(([e, f, m]) => `<div class="gift"><b>${e} From ${f}</b><span>${m}</span></div>`).join('')}</div></div>`;
  }
});

// floating room labels (overview + plan)
const labels = $('labels');
labels.innerHTML = ROOMS.map((r) => `<div class="lbl" data-room="${r.id}" id="lbl-${r.id}"><span class="dot"></span>${r.emoji} <span class="nm">${r.name}</span><small></small></div>`).join('');
function placeLabels() {
  const show = st.mode !== 'walk';
  for (const r of ROOMS) {
    const el = $(`lbl-${r.id}`);
    if (!show) { el.style.display = 'none'; continue; }
    const p = new THREE.Vector3(r.cx, 0.3, r.cz).project(camera);
    el.style.display = p.z < 1 ? 'flex' : 'none';
    el.style.left = `${((p.x + 1) / 2) * innerWidth}px`;
    el.style.top = `${((1 - p.y) / 2) * innerHeight}px`;
    el.querySelector('.dot').className = `dot ${st.lights && litToday(r.id) ? 'lit' : ''}`;
    el.querySelector('small').textContent = r.id === 'living' ? `${GIFTS_BY_DATE[st.date]} 🎁` : `${unlocked(r.id)}/10`;
  }
}

// minimap for walk mode
const mini = $('mini'), mctx = mini.getContext('2d');
function drawMini() {
  const w = (mini.width = mini.clientWidth * 2), h = (mini.height = mini.clientHeight * 2);
  const k = Math.min(w / 21, h / 15), ox = w / 2, oz = h / 2;
  mctx.clearRect(0, 0, w, h);
  for (const r of ROOMS) {
    mctx.fillStyle = r.id === st.sel ? 'rgba(47,74,58,.25)' : 'rgba(0,0,0,.06)';
    mctx.fillRect(ox + r.x0 * k, oz + r.z0 * k, r.w * k, r.d * k);
    mctx.strokeStyle = 'rgba(43,38,32,.5)';
    mctx.lineWidth = 2;
    mctx.strokeRect(ox + r.x0 * k, oz + r.z0 * k, r.w * k, r.d * k);
  }
  const px = ox + walk.x * k, pz = oz + walk.z * k;
  mctx.fillStyle = 'rgba(192,57,43,.25)';
  mctx.beginPath(); mctx.moveTo(px, pz); mctx.arc(px, pz, 28, -walk.yaw - Math.PI / 2 - 0.6, -walk.yaw - Math.PI / 2 + 0.6); mctx.fill();
  mctx.fillStyle = '#c0392b';
  mctx.beginPath(); mctx.arc(px, pz, 6, 0, Math.PI * 2); mctx.fill();
}

// ---------------------------------------------------------------- loop
function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h);
  persp.aspect = w / h;
  persp.updateProjectionMatrix();
  const span = 12.5, a = w / h;
  if (a > 21 / 15) { ortho.top = span * 0.62; ortho.bottom = -span * 0.62; ortho.left = -span * 0.62 * a; ortho.right = span * 0.62 * a; }
  else { ortho.left = -11.5; ortho.right = 11.5; ortho.top = 11.5 / a; ortho.bottom = -11.5 / a; }
  ortho.updateProjectionMatrix();
}
addEventListener('resize', resize);

const clock = new THREE.Clock();
function loop() {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, clock.getDelta()), t = clock.elapsedTime;
  // walls: dollhouse cutaway from above, full height when walking
  const wallTarget = st.mode === 'walk' ? 1 : st.mode === 'plan' ? 0.12 : 0.62;
  wallsGroup.scale.y += (wallTarget - wallsGroup.scale.y) * Math.min(1, dt * 6);
  pendants.forEach((p) => (p.visible = st.mode === 'walk'));
  ceilings.forEach((c) => (c.visible = st.mode === 'walk' && wallsGroup.scale.y > 0.97));
  // pop-in for newly unlocked furniture
  for (const r of ROOMS) for (const o of roomState[r.id].items) if (o.visible && o.userData.s < 1) { o.userData.s = Math.min(1, o.userData.s + dt * 2.5); const s = o.userData.s; o.scale.setScalar(s < 0.7 ? s / 0.7 * 1.12 : 1.12 - (s - 0.7) / 0.3 * 0.12); }
  if (st.mode === 'walk') stepWalk(dt);
  else if (st.mode === 'overview') {
    if (fly) {
      fly.t = Math.min(1, fly.t + dt * 1.4);
      const e = 1 - Math.pow(1 - fly.t, 3);
      persp.position.lerpVectors(fly.fromP, fly.toP, e);
      orbit.target.lerpVectors(fly.fromT, fly.toT, e);
      if (fly.t >= 1) fly = null;
    }
    orbit.update();
  } else planCtl.update();
  if (snow.visible) {
    const a = snowGeo.attributes.position;
    for (let i = 0; i < a.count; i++) { let y = a.getY(i) - dt * 1.2; if (y < 0) y = 25; a.setY(i, y); }
    a.needsUpdate = true;
  }
  const xmas = !!DATES[st.date].xmas;
  ornaments.forEach((o, i) => (o.material.emissiveIntensity = xmas ? 0.6 + Math.sin(t * 3 + i) * 0.6 : 0.25));
  star.rotation.y = t;
  cat.rotation.y = -0.4 + Math.sin(t * 0.5) * 0.1;
  placeLabels();
  if (st.mode === 'walk') drawMini();
  renderer.render(scene, camera);
}

resize();
apply();
setMode('overview');
loop();
