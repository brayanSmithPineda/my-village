// Procedural furniture (from mockups/house3d.js). Plain JS to keep the many small factories terse.
import * as THREE from 'three';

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
FLOORS.carpet = canvasTex(256, 256, (x, w, h) => { x.fillStyle = '#8c7fa8'; x.fillRect(0, 0, w, h); for (let i = 0; i < 4000; i++) { x.fillStyle = `rgba(255,255,255,${Math.random() * 0.06})`; x.fillRect(Math.random() * w, Math.random() * h, 2, 2); } });
FLOORS.checker = canvasTex(256, 256, (x, w, h) => { for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { x.fillStyle = (i + j) % 2 ? '#2b2b30' : '#efeae0'; x.fillRect(i * 64, j * 64, 64, 64); } });
FLOORS.marble = canvasTex(512, 512, (x, w, h) => { x.fillStyle = '#ece9e4'; x.fillRect(0, 0, w, h); x.strokeStyle = 'rgba(120,120,130,.18)'; for (let i = 0; i < 14; i++) { x.lineWidth = 1 + Math.random() * 2; x.beginPath(); let px = Math.random() * w, py = 0; x.moveTo(px, py); while (py < h) { px += (Math.random() - 0.5) * 60; py += 30; x.lineTo(px, py); } x.stroke(); } x.strokeStyle = 'rgba(0,0,0,.06)'; for (let i = 0; i <= 2; i++) { x.strokeRect(0, 0, w * i / 2, h); x.strokeRect(0, 0, w, h * i / 2); } });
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


export { mat, shadowy, B, C, S, G, rot, canvasTex, textPlane, FLOORS, F, ITEMS, WOOD, DARK, METAL, WHITE, chart, chalk, english, codeBoard };
