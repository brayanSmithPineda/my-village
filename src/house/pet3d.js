import { goldenRetriever, goldenIcon } from './golden.js';
import { buddyIcon } from './buddies';
// Original buddy creatures, built from simple shapes: big eyes, blush, round bodies. Front faces +z.
import * as THREE from 'three';
import { B, C, S, G, mat, canvasTex, shadowy } from './furniture.js';
import { renderThumb } from './models.js';

const cone = (r, h, c, o) => shadowy(new THREE.Mesh(new THREE.ConeGeometry(r, h, 18), mat(c, o)));
const squash = (m, x, y, z) => { m.scale.set(x, y, z); return m; };
const at = (m, x, y, z, rx = 0, ry = 0, rz = 0) => { m.position.set(x, y, z); m.rotation.set(rx, ry, rz); return m; };
/** Mix a colour toward white (k > 0) or black (k < 0). */
const tint = (c, k) => '#' + new THREE.Color(c).lerp(new THREE.Color(k > 0 ? '#ffffff' : '#000000'), Math.abs(k)).getHexString();
const ball = (r, c, o) => shadowy(new THREE.Mesh(new THREE.SphereGeometry(r, 20, 14), mat(c, o)));

// Rounded sticker animals with a shared seated pose and individual ears and markings.
function plush(kind, c) {
  const ink = '#282033', cream = '#fff6df', pink = '#ff92a7';
  const dark = tint(c, -.62);
  const oval = (color, x, y, z, w, h, d, roll = 0) =>
    at(squash(ball(1, color), w, h, d), x, y, z, 0, 0, roll);
  const detail = (...args) => noOutline(oval(...args));
  const parts = [
    oval(c, 0,.19,-.035, .19,.17,.16),
    detail(cream, 0,.16,.103, .115,.12,.042),
    oval(c, 0,.49,.01, .295,.245,.226),
  ];
  for (const s of [-1,1]) {
    parts.push(oval(cream, s*.115,.059,.09, .081,.059,.098),
      oval(c, s*.176,.20,.048, .054,.089,.066,s*.47));
    if (kind === 'cat' || kind === 'dog' || kind === 'fox') {
      parts.push(at(squash(cone(.123,.254,c),1,1,.8), s*.187,.711,0,0,0,-s*.31),
        noOutline(at(squash(cone(.072,.16,kind === 'fox' ? ink : pink),1,1,.42), s*.195,.71,.062,0,0,-s*.31)));
    }
    if (kind === 'cat') {
      for (const i of [-1,1]) parts.push(detail(ink,s*.236,.45+i*.025,.169,.088,.008,.009,s*i*.21));
      parts.push(detail(dark,s*.071,.661,.165,.018,.055,.012,-s*.21));
    }
    if (kind === 'fox') parts.push(detail(cream,s*.17,.412,.164,.108,.052,.043,s*.47));
    if (kind === 'dog') parts.push(detail(cream,s*.117,.582,.205,.044,.021,.016,s*.16));
    if (kind === 'puppy') parts.push(oval(dark,s*.288,.49,.042,.096,.192,.099,s*.29));
    if (kind === 'koala') parts.push(oval(c,s*.267,.638,-.04,.148,.146,.085),
      detail(cream,s*.267,.638,.018,.101,.098,.042));
    if (kind === 'bunny') {
      const roll = s === 1 ? -.23 : .09;
      parts.push(oval(c,s*.12,.792,0,.083,.213,.063,roll),
        detail('#fff0e5',s*.12,.792,.046,.042,.155,.023,roll));
    }
    if (kind === 'alpaca') {
      parts.push(oval(c,s*.205,.704,0,.05,.128,.047,-s*.46));
      for (let i=0;i<4;i++) {
        const a = .28+i*.49;
        parts.push(oval(c,s*.255*Math.sin(a),.5+.215*Math.cos(a),.016,.091,.093,.09));
      }
    }
  }
  if (kind === 'cat') {
    const path = new THREE.CatmullRomCurve3([[.08,.12,-.13],[.34,.13,-.15],[.365,.32,-.16],[.31,.32,-.16]].map(p => new THREE.Vector3(...p)));
    parts.push(new THREE.Mesh(new THREE.TubeGeometry(path,24,.04,10,false),mat(c)),oval(dark,.31,.32,-.16,.044,.044,.044));
  }
  if (kind === 'fox') parts.push(oval(c,.28,.224,-.12,.103,.21,.104,-.63),
    oval(cream,.391,.383,-.12,.082,.101,.081,-.63));
  if (kind === 'koala') {
    parts.push(oval('#453661',0,.477,.239,.047,.068,.026));
  } else {
    const dog = kind === 'dog' || kind === 'puppy';
    if (dog) parts.push(detail(pink,0,.369,.238,.035,.048,.019));
    for (const s of [-1,1]) parts.push(detail(cream,s*.042,.439,.223,.076,.057,.041));
    parts.push(detail(kind === 'cat' ? pink : ink,0,.469,.267,.033,.022,.014),
      noOutline(at(mouth(),0,.445,.266)));
  }
  for (const s of [-1,1]) parts.push(detail(pink,s*.173,.445,.192,.039,.018,.011));
  return { parts, eyeMeshes: [-1,1].map(s => at(dotEye(),s*.117,.513,.221)) };
}

/** Each species: the body parts plus where the face goes (eye height, depth, spacing, size). */
const BODIES = {
  blob: (c) => ({ parts: [squash(S(0.3, c, 0, 0, 0, { r: 0.35 }), 1, 0.85, 1)], eye: [0.3, 0.255, 0.1, 1] }),
  slime: (c) => {
    const tip = cone(0.11, 0.2, c, { r: 0.2, t: 0.85 }); tip.position.y = 0.52;
    return { parts: [squash(S(0.3, c, 0, 0, 0, { r: 0.2, t: 0.85 }), 1.1, 0.8, 1.1), tip], eye: [0.26, 0.29, 0.11, 1] };
  },
  fox: (c) => plush('fox', c),
  robot: (c) => ({
    parts: [B(0.34, 0.26, 0.28, '#cfd3da', 0, 0.08, 0, { m: 0.5, r: 0.35 }), B(0.42, 0.32, 0.34, c, 0, 0.32, 0, { m: 0.3, r: 0.35 }),
      B(0.34, 0.22, 0.01, '#15181f', 0, 0.37, 0.172), C(0.012, 0.012, 0.12, '#555', 0, 0.64, 0), S(0.04, '#ff5c9a', 0, 0.74, 0, { e: '#ff5c9a', ei: 1 }),
      C(0.06, 0.06, 0.05, '#333', -0.13, 0, 0.12), C(0.06, 0.06, 0.05, '#333', 0.13, 0, 0.12)],
    eye: [0.48, 0.18, 0.08, 0.8], glow: true,
  }),
  ghost: (c) => ({ parts: [S(0.27, c, 0, 0.18, 0, { r: 0.6 }), C(0.27, 0.31, 0.26, c, 0, 0.05, 0, { r: 0.6 })], eye: [0.48, 0.25, 0.1, 1], float: true }),
  sprout: (c) => {
    const leafL = squash(S(0.1, '#3f9a4a', 0, 0, 0), 1.6, 0.3, 0.8); leafL.position.set(-0.1, 0.66, 0); leafL.rotation.z = 0.5;
    const leafR = squash(S(0.1, '#4fb05a', 0, 0, 0), 1.6, 0.3, 0.8); leafR.position.set(0.1, 0.68, 0); leafR.rotation.z = -0.5;
    return { parts: [squash(S(0.28, c, 0, 0, 0), 1, 0.95, 1), C(0.015, 0.015, 0.12, '#3f7d4a', 0, 0.5, 0), leafL, leafR], eye: [0.3, 0.25, 0.1, 1] };
  },
  orca: (c) => {
    const patch = (side) => at(squash(ball(0.07, '#ffffff'), 1.3, 0.8, 0.5), side * 0.13, 0.33, 0.3);
    const fluke = (side) => at(squash(ball(0.09, c), 1.7, 0.3, 0.8), side * 0.1, 0.2, -0.42, 0, 0, side * 0.35);
    const flipper = (side) => at(squash(ball(0.07, c), 1.6, 0.3, 0.9), side * 0.28, 0.12, 0.05, 0, 0, side * -0.5);
    return {
      parts: [at(squash(ball(0.28, c), 1.05, 0.85, 1.3), 0, 0.27, 0), at(squash(ball(0.2, '#ffffff'), 1.05, 0.7, 1.1), 0, 0.2, 0.12),
        patch(-1), patch(1), at(cone(0.07, 0.26, c), 0, 0.6, -0.06, -0.35), fluke(-1), fluke(1), flipper(-1), flipper(1)],
      eye: [0.3, 0.34, 0.11, 0.75],
    };
  },
  burst: (c) => {
    const rays = new THREE.Group();
    rays.position.y = 0.3;
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + 0.31;
      const r = shadowy(new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.14, 4, 10), mat(c, { r: 0.4 })));
      r.position.set(Math.cos(a) * 0.27, Math.sin(a) * 0.27, -0.04);
      r.rotation.z = a - Math.PI / 2;
      rays.add(r);
    }
    rays.userData.orbit = true;
    return { parts: [at(ball(0.21, c, { r: 0.4 }), 0, 0.3, 0), rays], eye: [0.31, 0.19, 0.075, 0.8], float: true, spin: 0.25 };
  },
  twins: (c) => {
    const c2 = tint(c, 0.35);
    const star = (x, y) => at(ball(0.035, '#ffe27a', { e: '#ffe27a', ei: 1 }), x, y, 0);
    return {
      parts: [at(squash(ball(0.17, c), 1, 0.92, 1), -0.15, 0.16, 0), at(squash(ball(0.15, c2), 1, 0.92, 1), 0.15, 0.14, 0.02),
        C(0.01, 0.01, 0.1, '#888', -0.15, 0.31, 0), C(0.01, 0.01, 0.1, '#888', 0.15, 0.28, 0.02), star(-0.15, 0.43), star(0.15, 0.4),
        at(squash(ball(0.05, tint(c, 0.15)), 1.6, 0.6, 0.8), 0, 0.12, 0.1)],
      faces: [[0.18, 0.15, 0.055, 0.62, -0.15], [0.16, 0.15, 0.05, 0.58, 0.15]],
    };
  },
  visor: (c) => {
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.265, 0.03, 8, 28, 1.7), mat('#7df9ff', { e: '#7df9ff', ei: 1.3 }));
    band.rotation.z = Math.PI / 2 - 0.85;
    const wrap = new THREE.Group();
    wrap.add(band);
    wrap.rotation.x = Math.PI / 2;
    wrap.position.y = 0.33;
    const ear = (side) => at(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.05, 16), mat('#5a5f6b', { m: 0.6 })), side * 0.27, 0.3, 0, 0, 0, Math.PI / 2);
    return {
      parts: [at(ball(0.28, c, { m: 0.4, r: 0.3 }), 0, 0.3, 0), wrap, ear(-1), ear(1), C(0.008, 0.008, 0.12, '#888', 0.1, 0.55, 0), at(ball(0.025, '#7df9ff', { e: '#7df9ff', ei: 1.2 }), 0.1, 0.68, 0)],
      faces: [],
    };
  },
  koala: (c) => plush('koala', c),
  alpaca: (c) => plush('alpaca', c),
  bunny: (c) => plush('bunny', c),
  puppy: (c) => plush('puppy', c),
  cat: (c) => plush('cat', c),
  dog: (c) => plush('dog', c),
  golden: goldenRetriever,
  cookie: (c) => {
    const disc = at(shadowy(new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.12, 28), mat(c, { r: 0.8 }))), 0, 0.33, 0, Math.PI / 2);
    const chips = [[-0.16, 0.48], [0.17, 0.46], [-0.18, 0.22], [0.14, 0.18], [0.02, 0.12], [0.2, 0.32]]
      .map(([x, y]) => at(squash(ball(0.03, '#5a3a22'), 1, 1, 0.5), x, y, 0.062));
    const foot = (side) => at(squash(ball(0.05, tint(c, -0.2)), 1.2, 0.6, 1.3), side * 0.1, 0.03, 0.02);
    return { parts: [disc, ...chips, foot(-1), foot(1), at(squash(ball(0.04, tint(c, -0.35)), 1.6, 0.5, 0.4), 0, 0.27, 0.06)], eye: [0.38, 0.07, 0.085, 0.8] };
  },
  spark: (c) => {
    const orbit = new THREE.Group();
    orbit.position.y = 0.32;
    [0, 2.1, 4.2].forEach((a) => orbit.add(S(0.035, '#ffffff', Math.cos(a) * 0.36, -0.035, Math.sin(a) * 0.36, { e: c, ei: 1.2 })));
    orbit.userData.orbit = true;
    return { parts: [S(0.22, c, 0, 0.1, 0, { e: c, ei: 0.55, r: 0.3 }), orbit], eye: [0.34, 0.19, 0.08, 0.9], float: true };
  },
};

/** Toon shading: three flat tones, like a sticker. */
let toonRamp = null;
function toonify(root) {
  toonRamp ??= (() => { const tex = new THREE.DataTexture(new Uint8Array([90, 90, 90, 255, 185, 185, 185, 255, 255, 255, 255, 255]), 3, 1); tex.minFilter = tex.magFilter = THREE.NearestFilter; tex.needsUpdate = true; return tex; })();
  const outline = new THREE.MeshBasicMaterial({ color: '#2a2230', side: THREE.BackSide });
  const meshes = [];
  root.traverse((o) => { if (o.isMesh) meshes.push(o); });
  for (const m of meshes) {
    const old = m.material;
    m.material = new THREE.MeshToonMaterial({ color: old.color, gradientMap: toonRamp, transparent: old.transparent, opacity: old.opacity, emissive: old.emissive, emissiveIntensity: old.emissiveIntensity });
    if (m.userData.noOutline || old.transparent) continue;
    m.geometry.computeBoundingSphere();
    const r = m.geometry.boundingSphere.radius * Math.max(m.scale.x, m.scale.y, m.scale.z);
    if (r < 0.03) continue;
    const hull = new THREE.Mesh(m.geometry, outline);
    hull.scale.setScalar(Math.min(1.35, 1 + 0.016 / r));
    hull.userData.noOutline = true;
    m.add(hull);
  }
}
const noOutline = (o) => { o.traverse((c) => (c.userData.noOutline = true)); return o; };

/** Kawaii face: a small dark dot eye. */
function dotEye() {
  return G(squash(ball(0.042, '#1a1a22'), 0.70, 0.82, 0.5));
}
/** A tiny ω mouth. */
function mouth() {
  const arc = () => new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.009, 6, 12, Math.PI), mat('#2a2230'));
  const a = arc(), b = arc();
  a.rotation.z = b.rotation.z = Math.PI;
  a.position.x = -0.027; b.position.x = 0.027;
  return G(a, b);
}

function eye(glow) {
  if (glow) return S(0.035, '#7df9ff', 0, -0.035, 0, { e: '#7df9ff', ei: 1.4 });
  const g = G(S(0.055, '#ffffff', 0, -0.055, 0, { r: 0.2 }), S(0.033, '#1a1a22', 0, -0.033, 0.03, { r: 0.1 }), S(0.012, '#ffffff', 0.012, -0.005, 0.058, { e: '#ffffff', ei: 1 }));
  return g;
}

let zTex = null;

/** A buddy you can drop into a scene. userData has the parts the engine animates. */
function accessory(body,id) {
  const h=new THREE.Box3().setFromObject(body).max.y;
  const gold='#ffbf39';
  if(id==='helmet'){
    body.add(at(squash(ball(.24,gold),1,.62,1),0,h-.04,0),
      C(.28,.28,.037,gold,0,h-.093,.04),
      at(squash(ball(.055,'#ffe06a'),.68,.58,3.3),0,h+.088,0));
  }else if(id==='heart'){
    body.add(C(.178,.164,.063,gold,0,h-.05,0));
    for(const side of [-1,1]){
      body.add(at(squash(ball(.083,'#ff4174'),.82,1.34,.58),side*.043,h+.05,.14,0,0,-side*.61));
      body.add(at(ball(.037,'#ffeb93'),side*.15,h+.015,.045));
    }
  }else if(id==='ribbon'){
    for(const side of [-1,1]) body.add(at(squash(ball(.097,'#ff5283'),1.25,.87,.51),side*.104,h,.13,0,0,side*.32));
    body.add(at(ball(.066,gold),0,h,.17));
  }else if(id==='flower'){
    const petals=Array.from({length:6},(_,i)=>at(ball(.048,'#ff6499'),.068*Math.sin(i*Math.PI/3),.068*Math.cos(i*Math.PI/3),0));
    body.add(at(G(...petals,at(ball(.054,gold),0,0,.04)),.17,h-.079,.19));
  }else if(id==='leaf'){
    body.add(at(squash(ball(.095,'#80cc46'),1.15,.54,.3),.14,h-.045,.14,0,0,.63));
  }else if(id==='crown'){
    const crown=C(.18,.16,.09,gold,0,h-.05,0);
    body.add(crown);
    for(let i=0;i<6;i++)body.add(at(cone(.064,.14,gold),.145*Math.sin(i*Math.PI/3),h+.09,.145*Math.cos(i*Math.PI/3)));
  }else if(id==='star'){
    const halo=new THREE.Mesh(new THREE.TorusGeometry(.24,.018,8,28),mat(gold,{e:gold,ei:.9}));
    body.add(at(halo,0,h+.1,0,1.4));
    for(const side of [-1,1]) body.add(at(new THREE.Mesh(new THREE.OctahedronGeometry(.063),halo.material),side*.24,h+.1,0));
  }
}

export function makePet(species, color, outfit) {
  const def = (BODIES[species] ?? BODIES.blob)(color);
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  def.parts.forEach((p) => body.add(p));
  const eyes = [];
  for (const e of def.eyeMeshes ?? []) { noOutline(e); body.add(e); eyes.push(e); }
  for (const [ey, ez, ex, es, cx = 0] of def.eyeMeshes ? [] : def.faces ?? [def.eye]) {
    [-1, 1].forEach((side) => { const e = noOutline(eye(def.glow)); e.position.set(cx + side * ex, ey, ez); e.scale.setScalar(es); body.add(e); eyes.push(e); });
    if (!def.glow) [-1, 1].forEach((side) => { const b = noOutline(squash(ball(0.035 * es, '#ff8fb1', { t: 0.7 }), 1.4, 0.6, 0.4)); b.position.set(cx + side * (ex + 0.07 * es), ey - 0.07 * es, ez - 0.02); body.add(b); });
  }
  if (!def.illustrated && !def.voxel) toonify(body);
  if(outfit && outfit!=="none")accessory(body,outfit);
  zTex ??= canvasTex(64, 64, (x, w, h) => { x.clearRect(0, 0, w, h); x.fillStyle = '#ffffff'; x.font = 'bold 52px system-ui'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('z', w / 2, h / 2); });
  const zzz = new THREE.Group();
  for (let i = 0; i < 3; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: zTex, transparent: true, depthWrite: false })); sp.scale.setScalar(0.14 + i * 0.05); zzz.add(sp); }
  zzz.visible = false;
  root.add(zzz);
  root.scale.setScalar(2);
  root.userData = { body, eyes, zzz, illustrated: !!def.illustrated, float: !!def.float, orbit: body.children.find((c) => c.userData.orbit) ?? null, spin: def.spin ?? 1.8, height: 0.8 };
  return root;
}

/** Picture of a buddy for the picker. */
export function petThumb(species, color) {
  if (species === 'golden') {
    return renderThumb(`pet:golden:${color}`, () => {
      const pup = makePet(species, color);
      pup.rotation.set(.17, -.49, 0);
      return pup;
    }, 3, 384) ?? goldenIcon(color);
  }
  return renderThumb(`pet:${species}:${color}`, () => makePet(species, color), 3.0) ?? buddyIcon(species, color);
}
