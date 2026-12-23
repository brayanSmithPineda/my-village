import { finishes } from '../workshop';
import { Construction } from './construction.js';
import { walkRoute, thumbstick } from './navigation.js';
import { Outside } from './outside.js';
import { WorldStyle } from './worldStyle.js';
// 3D house renderer: overview (dollhouse), walk (first person) and plan views.
// Goals are rooms; you buy furniture with coins and place it on a grid (build mode).
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { B, C, S, G, rot, F, ITEMS, FLOORS, mat, shadowy, DARK, WHITE } from './furniture.js';
import { makeModel } from './models.js';
import { center, firstFree, rectOf, zoneRect, dims, canPlace } from '../grid';
import { makePet } from './pet3d.js';
import { DECOR, YARD_GROUND } from '../catalog';

const WINDOWS = [[-7.5, -7], [-2.5, -7], [2.5, -7], [7.5, -7], [-7, 7], [-2.2, 7], [2.2, 7], [7, 7]];
// Doorways the buddy walks through. ax 'x' = gap in a wall that runs along x (cross it in z).
const DOORS = [
  { a: '0', b: '1', x: -5, z: -1.2, ax: 'z' }, { a: '1', b: '2', x: 0, z: -1.2, ax: 'z' }, { a: '2', b: '3', x: 5, z: -1.2, ax: 'z' },
  { a: '0', b: '4', x: -7.5, z: 0, ax: 'x' }, { a: '1', b: 'living', x: -2.5, z: 0, ax: 'x' }, { a: '2', b: 'living', x: 2.5, z: 0, ax: 'x' },
  { a: '3', b: '5', x: 7.5, z: 0, ax: 'x' }, { a: '4', b: 'living', x: -4, z: 3.5, ax: 'z' }, { a: '5', b: 'living', x: 4, z: 3.5, ax: 'z' },
];
const zoneCenter = (z) => { const r = zoneRect(z); return { x: (r.x0 + r.x1) / 2, z: (r.z0 + r.z1) / 2 }; };
function zoneOf(x, z) {
  const keys = ['0', '1', '2', '3', '4', '5', 'living'];
  return keys.find((k) => { const r = zoneRect(k); return x >= r.x0 - 0.05 && x <= r.x1 + 0.05 && z >= r.z0 - 0.05 && z <= r.z1 + 0.05; }) ?? 'living';
}
/** Waypoints from one zone to another, stepping through each doorway. */
function doorPath(from, to) {
  const prev = { [from]: null }, q = [from];
  while (q.length) {
    const cur = q.shift();
    if (cur === to) break;
    for (const d of DOORS) {
      const nxt = d.a === cur ? d.b : d.b === cur ? d.a : null;
      if (nxt && !(nxt in prev)) { prev[nxt] = { zone: cur, door: d }; q.push(nxt); }
    }
  }
  if (!(to in prev)) return [];
  const steps = [];
  for (let z = to; prev[z]; z = prev[z].zone) steps.unshift({ door: prev[z].door, from: prev[z].zone, to: z });
  const pts = [];
  for (const { door: d, from: a, to: b } of steps) {
    const ca = zoneCenter(a), cb = zoneCenter(b);
    if (d.ax === 'x') { pts.push({ x: d.x, z: d.z + Math.sign(ca.z - d.z) * 0.55 }, { x: d.x, z: d.z + Math.sign(cb.z - d.z) * 0.55 }); }
    else { pts.push({ x: d.x + Math.sign(ca.x - d.x) * 0.55, z: d.z }, { x: d.x + Math.sign(cb.x - d.x) * 0.55, z: d.z }); }
  }
  return pts;
}
const pick = (list, id) => list.find((o) => o.id === id) ?? list[0];

const H = 2.7; // wall height
// Six goal rooms + the living room. Back row is 5 wide, front corners 6 wide, all 7 deep.
const SLOTS = [
  { x0: -10, x1: -5, z0: -7, z1: 0 }, { x0: -5, x1: 0, z0: -7, z1: 0 }, { x0: 0, x1: 5, z0: -7, z1: 0 }, { x0: 5, x1: 10, z0: -7, z1: 0 },
  { x0: -10, x1: -4, z0: 0, z1: 7 }, { x0: 4, x1: 10, z0: 0, z1: 7 },
].map((s) => ({ ...s, cx: (s.x0 + s.x1) / 2, cz: (s.z0 + s.z1) / 2, w: s.x1 - s.x0, d: s.z1 - s.z0 }));
const LIVING = { x0: -4, x1: 4, z0: 0, z1: 7, cx: 0, cz: 3.5, w: 8, d: 7 };
const AUTHORED_W = { code: 5, english: 5, math: 5, creator: 5, health: 6, money: 6 };
const FLOOR_OF = { code: 'oak', english: 'walnut', math: 'oak', creator: 'concrete', health: 'rubber', money: 'walnut' };

export class House3D {
  constructor(el) {
    this.el = el;
    this.view = null;
    this.mode = 'outside';
    this.sel = 'living';
    this.signature = '';
    this.walk = { x: 0, z: 6, yaw: 0, pitch: -0.12, route: [] };
    this.keys = new Set();
    this.build = null;
    this.onBuildTap = null;
    this.placedMap = new Map(); // uid -> { obj, key, id }
    this.placedList = [];
    this.zoneCounts = {};
    this.firstPlaced = true;
    this.onPetTap = null;
    this.pet = null;
    this.petKey = '';
    this.petInfo = null;
    this.petAI = { path: [], wait: 1.5, goalKey: '', act: 'idle', jump: 0, blink: 2, turn: 0 };

    // throws if WebGL is unavailable: caller falls back to 2D
    const r = (this.renderer = new THREE.WebGLRenderer({ antialias: true }));
    r.setPixelRatio(Math.min(2, devicePixelRatio));
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.05;
    r.domElement.style.touchAction = 'none';
    el.appendChild(r.domElement);

    this.scene = new THREE.Scene();
    this.pmrem = new THREE.PMREMGenerator(r);
    this.scene.environment = this.pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

    this.persp = new THREE.PerspectiveCamera(38, 1, 0.05, 300);
    this.ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 200);
    this.ortho.position.set(0, 40, 0.001);
    this.ortho.lookAt(0, 0, 0);
    this.camera = this.persp;
    this.orbit = new OrbitControls(this.persp, r.domElement);
    Object.assign(this.orbit, { enableDamping: true, maxPolarAngle: 1.15, minDistance: 6, maxDistance: 70 });
    this.persp.position.set(3, 22, 17);
    this.planCtl = new OrbitControls(this.ortho, r.domElement);
    Object.assign(this.planCtl, { enableRotate: false, screenSpacePanning: true, enabled: false });

    this.hemi = new THREE.HemisphereLight(0xfff6ea, 0x8a7a66, 0.5);
    this.sun = new THREE.DirectionalLight(0xfff1dc, 2.4);
    this.sun.position.set(-12, 22, 10);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    Object.assign(this.sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 70 });
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.02;
    this.scene.add(this.hemi, this.sun);

    this.buildStatic();
    this.buildOverlay();
    this.worldStyle = new WorldStyle(this.overlay.querySelector('.render-style'));
    this.outside = new Outside(this);
    this.orbit.enabled = false;
    this.camera = this.outside.camera;
    this.overlay.classList.add('outside');
    this.bindInput();
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(el);
    this.resize();
    this.flyTo(null);
    this.construction=new Construction(this.scene);
    this.clock = new THREE.Timer();
    this.loop();
  }

  // ------------------------------------------------------------ public API
  update(view) {
    const moved = !!this.view?.visiting !== !!view.visiting;
    this.view = view;
    this.roomShown = false;
    const sig = JSON.stringify(view.rooms.map(r=>[r.id,r.name,r.emoji,r.theme]));
    if (sig !== this.signature) { this.signature = sig; this.buildRooms(); }

    const night = view.night;
    this.scene.background = new THREE.Color(night ? '#22233c' : '#96b9bb');
    this.scene.fog = night ? new THREE.Fog('#0d1530', 30, 80) : null;
    this.hemi.intensity = night ? 0.34 : 0.62;
    this.sun.intensity = night ? 0.25 : 2.4;
    this.sun.color.set(night ? '#8fa8ff' : '#fff1dc');
    this.scene.environmentIntensity = night ? 0.28 : 0.58;
    this.snow.visible = view.snow;
    this.mess.visible = view.mess;
    this.gifts.forEach((g, i) => (g.visible = i < Math.min(view.gifts, this.gifts.length)));
    this.syncPlaced(view.placed ?? [], view.showcase);
    const before=this.construction.active;
    this.construction.sync(view.sites);
    const changed=before&&this.construction.active&&before.id!==this.construction.active.id;
    if(changed){this.petAI.goalKey='';if(this.mode==='overview')this.flyTo(view.pet.focusZone);}
    const startingFocus = view.pet?.focusZone && !this.petInfo?.focusZone;
    this.updatePet(view.pet ?? null);
    this.applyDecor(view.decor ?? {}, night);

    this.slotRooms.forEach((s, i) => {
      const room = view.rooms[i];
      const on = room ? room.lit : false;
      s.light.intensity = on ? (night ? 14 : 5) : 0;
      s.pendant.children[1].material = mat('#f3e3c3', { e: '#ffcf80', ei: on ? 1.2 : 0 });
      // the authored, fully furnished room is only shown in the Dec 2027 preview
      s.items.forEach((o) => {
        if (view.showcase && !o.visible) { o.visible = true; o.userData.s = 0.01; }
        else if (!view.showcase) o.visible = false;
      });
    });
    this.living.light.intensity = night ? 14 : 5;
    this.outside.update(view);
    const trim = {neon:'#9b51be',modern:'#384153',japan:'#982f24',island:'#297978',tower:'#583930'}[view.home] ?? '#78432d';
    for(const mesh of this.wallsGroup.children) if(mesh.userData.trim) mesh.material=mat(trim);
    if (moved) this.setMode('outside');
    if (startingFocus && this.mode !== 'overview') {
      this.setMode('overview'); this.flyTo(view.pet.focusZone);
    }
    requestAnimationFrame(() => { if(this.overlay.isConnected) this.outside.fit(); });
    this.updateLabels(true);
  }

  dispose() {
    cancelAnimationFrame(this.raf);
    this.ro.disconnect();
    removeEventListener('blur', this.resetWalk);
    removeEventListener('keydown', this.onKeyDown);
    removeEventListener('keyup', this.onKeyUp);
    removeEventListener('pointerup', this.onPointerUp);
    removeEventListener('pointermove', this.onPointerMove);
    this.construction.dispose();
    this.clock.dispose();
    this.orbit.dispose();
    this.planCtl.dispose();
    this.outside.dispose();
    this.worldStyle.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
    this.overlay.remove();
  }

  // ------------------------------------------------------------ static house
  buildStatic() {
    const scene = this.scene;
    const house = (this.house = new THREE.Group());
    scene.add(house);
    this.wallsGroup = new THREE.Group();
    house.add(this.wallsGroup);

    this.ground = new THREE.Mesh(new THREE.PlaneGeometry(36, 29), new THREE.MeshStandardMaterial({ color: '#ddd5c9', roughness: 1 }));
    this.ground.rotation.x = -Math.PI / 2;
    this.ground.position.set(0,-.02,.5);
    this.yardBase=B(36,.55,29,'#745442',0,-.56,.5);
    scene.add(this.yardBase);
    this.ground.receiveShadow = true;
    scene.add(this.ground);
    house.add(B(20.6, 0.2, 14.6, '#cfc6b8', 0, -0.2, 0));

    // Dark cut edges and a timber plinth frame the dollhouse.
    house.add(B(21,.44,15,'#6d402d',0,-.64,0));
    for (const z of [-7,0,7]) this.wallsGroup.add(B(20.28,.13,.23,'#78432d',0,H,z));
    for (const x of [-10,10]) this.wallsGroup.add(B(.23,.13,14,'#78432d',x,H,0));
    for (const x of [-5,0,5]) this.wallsGroup.add(B(.23,.13,7,'#78432d',x,H,-3.5));
    for (const x of [-4,4]) this.wallsGroup.add(B(.23,.13,7,'#78432d',x,H,3.5));
    this.wallsGroup.children.forEach(o=>o.userData.trim=true);
    // walls with door gaps; solid segments are kept for walk collisions
    this.solid = [];
    const wall = (ax, fixed, from, to, gaps = [], t = 0.14) => {
      const color = '#f3eee6';
      const cuts = [from, ...gaps.flatMap(([c, w]) => [c - w / 2, c + w / 2]), to];
      for (let i = 0; i < cuts.length; i += 2) {
        const a = cuts[i], b = cuts[i + 1], len = b - a, mid = (a + b) / 2;
        if (len <= 0.01) continue;
        this.wallsGroup.add(ax === 'x' ? B(len + t, H, t, color, mid, 0, fixed) : B(t, H, len + t, color, fixed, 0, mid));
        this.solid.push(ax === 'x' ? { x1: a, z1: fixed, x2: b, z2: fixed } : { x1: fixed, z1: a, x2: fixed, z2: b });
      }
      for (const [c, w] of gaps) this.wallsGroup.add(ax === 'x' ? B(w, H - 2.1, t, color, c, 2.1, fixed) : B(t, H - 2.1, w, color, fixed, 2.1, c));
    };
    wall('x', -7, -10, 10);
    wall('x', 7, -10, 10, [[0, 1.6]]);
    wall('z', -10, -7, 7);
    wall('z', 10, -7, 7);
    wall('x', 0, -10, 10, [[-7.5, 1.1], [-2.5, 1.1], [2.5, 1.1], [7.5, 1.1]]);
    wall('z', -5, -7, 0, [[-1.2, 1]]);
    wall('z', 0, -7, 0, [[-1.2, 1]]);
    wall('z', 5, -7, 0, [[-1.2, 1]]);
    wall('z', -4, 0, 7, [[3.5, 1.2]]);
    wall('z', 4, 0, 7, [[3.5, 1.2]]);
    const glass = mat('#bfe3ff', { r: 0.05, m: 0.1, t: 0.55, e: '#9fd3ff', ei: 0.15 });
    [[-7.5, -7], [-2.5, -7], [2.5, -7], [7.5, -7], [-7, 7], [-2.2, 7], [2.2, 7], [7, 7]].forEach(([x, z]) => {
      const g = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.2, 0.17), glass);
      g.position.set(x, 1.5, z);
      this.wallsGroup.add(g, B(2,.12,.42,'#a6673c',x,.84,z),
        B(1.87,.1,.24,'#6e432a',x,2.1,z),B(1.72,.07,.23,'#6e432a',x,1.51,z));
      for(const dx of [-.84,0,.84]) this.wallsGroup.add(B(.09,1.24,.25,'#6e432a',x+dx,.9,z));
    });
    this.placedGroup = new THREE.Group();
    scene.add(this.placedGroup);
    this.paintMats = {};
    for (const x of [-10,-5,0,5,10]) this.wallsGroup.add(B(.26,H,.29,'#6a4129',x,0,-6.94));
    SLOTS.forEach((s, i) => this.paintPanels(String(i), s));
    this.paintPanels('living', LIVING);

    // per-slot light, pendant, ceiling, floor
    this.floorMeshes = [];
    this.pendants = [];
    this.ceilings = [];
    const roomShell = (s, slotIndex) => {
      const light = new THREE.PointLight(0xffc47a, 0, Math.max(s.w, s.d) * 1.3, 1.6);
      light.position.set(s.cx, 2.35, s.cz);
      const pendant = G(C(0.01, 0.01, 0.35, DARK, 0, H - 0.35, 0), C(0.08, 0.22, 0.2, '#f3e3c3', 0, H - 0.55, 0, { e: '#ffcf80', ei: 0 }));
      pendant.position.set(s.cx, 0, s.cz);
      const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(s.w, s.d), mat('#f7f3ec', { r: 1 }));
      ceiling.rotation.x = Math.PI / 2;
      ceiling.position.set(s.cx, H, s.cz);
      ceiling.visible = false;
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(s.w, s.d), new THREE.MeshStandardMaterial({ roughness: 0.55 }));
      floor.rotation.x = -Math.PI / 2;
      floor.position.set(s.cx, 0.001, s.cz);
      floor.receiveShadow = true;
      floor.userData.slot = slotIndex;
      house.add(light, pendant, floor);
      scene.add(ceiling);
      this.pendants.push(pendant);
      this.ceilings.push(ceiling);
      this.floorMeshes.push(floor);
      return { ...s, light, pendant, floor, items: [], group: new THREE.Group() };
    };
    this.slotRooms = SLOTS.map((s, i) => { const r = roomShell(s, i); house.add(r.group); return r; });
    this.living = roomShell(LIVING, 'living');
    this.setFloor(this.living.floor, 'oak', LIVING);

    // living room: always furnished
    const L = LIVING;
    const at = (o, x, z, ry = 0) => { o.position.x += L.cx + x; o.position.z += L.cz + z; o.rotation.y = ry; house.add(o); return o; };

    const tree = new THREE.Group();
    tree.add(C(0.08, 0.1, 0.4, '#5b3a22'));
    [[1.0, 1.0, 0.35], [0.8, 0.9, 0.95], [0.58, 0.8, 1.45], [0.36, 0.65, 1.9]].forEach(([r, h, y]) => {
      const cone = shadowy(new THREE.Mesh(new THREE.ConeGeometry(r, h, 24), mat('#2f6b3a', { r: 0.8 })));
      cone.position.y = y + h / 2;
      tree.add(cone);
    });
    this.star = new THREE.Mesh(new THREE.OctahedronGeometry(0.13), mat('#ffd34d', { e: '#ffd34d', ei: 1.5, m: 0.5 }));
    this.star.position.y = 2.75;
    tree.add(this.star);
    this.ornaments = [];
    for (let i = 0; i < 26; i++) {
      const y = 0.5 + Math.random() * 1.8, rr = (1 - (y - 0.35) / 2.3) * 0.95 + 0.05, a = Math.random() * Math.PI * 2;
      const c = ['#ff4d4d', '#ffd34d', '#4dd2ff', '#ffffff'][i % 4];
      const o = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.3, roughness: 0.3 }));
      o.position.set(Math.cos(a) * rr, y, Math.sin(a) * rr);
      tree.add(o);
      this.ornaments.push(o);
    }
    at(tree, 2.9, -2.5);
    this.gifts = [];
    for (let i = 0; i < 16; i++) {
      const s = 0.22 + ((i * 37) % 10) / 70, c = ['#c0392b', '#2f6b3a', '#d4a017', '#3a5ba0', '#f4f1ec'][i % 5];
      const g = G(B(s, s * 0.8, s, c), B(s + 0.01, s * 0.8 + 0.01, 0.05, '#ffd34d'), B(0.05, s * 0.8 + 0.01, s + 0.01, '#ffd34d'));
      const a = (i / 16) * Math.PI * 2 + 0.3, rr = 0.75 + (i % 3) * 0.22;
      g.position.set(L.cx + 2.9 + Math.cos(a) * rr, i >= 12 ? s * 0.8 : 0, L.cz - 2.5 + Math.sin(a) * rr);
      g.rotation.y = a;
      g.visible = false;
      house.add(g);
      this.gifts.push(g);
    }
    this.mess = G(B(0.5, 0.35, 0.4, '#b48a5a', L.cx - 2.2, 0, L.cz + 1.2), B(0.4, 0.3, 0.35, '#a37a4c', L.cx - 2.0, 0.35, L.cz + 1.25),
      rot(B(0.42, 0.04, 0.42, '#e0c9a6', L.cx + 0.6, 0, L.cz - 0.9), 0, 0.5),
      B(0.18, 0.04, 0.08, '#8a5fbf', L.cx - 1.4, 0, L.cz - 1.2), B(0.15, 0.04, 0.08, '#4f8cff', L.cx + 1.2, 0, L.cz + 0.4), B(0.08, 0.01, 0.15, '#111', L.cx - 0.3, 0.43, L.cz + 0.2));
    this.mess.visible = false;
    house.add(this.mess);

    const pos = new Float32Array(2500 * 3);
    for (let i = 0; i < 2500; i++) { pos[i * 3] = (Math.random() - 0.5) * 60; pos[i * 3 + 1] = Math.random() * 25; pos[i * 3 + 2] = (Math.random() - 0.5) * 60; }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.snow = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.09, transparent: true, opacity: 0.9, depthWrite: false }));
    this.snow.visible = false;
    scene.add(this.snow);
  }

  /** Thin paintable panels on the inside of a room's walls, with holes for doors and windows. */
  paintPanels(key, s) {
    // one merged mesh per room with a cheap material: keeps phones fast
    const m = (this.paintMats[key] = new THREE.MeshLambertMaterial({ color: '#f3eee6' }));
    const geos = [];
    const off = 0.075;
    const sides = [
      { ax: 'x', fixed: s.z0, dir: 1, a: s.x0, b: s.x1 }, { ax: 'x', fixed: s.z1, dir: -1, a: s.x0, b: s.x1 },
      { ax: 'z', fixed: s.x0, dir: 1, a: s.z0, b: s.z1 }, { ax: 'z', fixed: s.x1, dir: -1, a: s.z0, b: s.z1 },
    ];
    for (const sd of sides) {
      const segs = this.solid.filter((q) => (sd.ax === 'x' ? q.z1 === sd.fixed && q.z2 === sd.fixed && q.x1 !== q.x2 : q.x1 === sd.fixed && q.x2 === sd.fixed && q.z1 !== q.z2));
      for (const q of segs) {
        const lo = sd.ax === 'x' ? Math.min(q.x1, q.x2) : Math.min(q.z1, q.z2), hi = sd.ax === 'x' ? Math.max(q.x1, q.x2) : Math.max(q.z1, q.z2);
        const a = Math.max(lo, sd.a + off), b = Math.min(hi, sd.b - off);
        if (b - a < 0.05) continue;
        const holes = sd.ax === 'x' ? WINDOWS.filter(([wx, wz]) => wz === sd.fixed && wx > a && wx < b).map(([wx]) => [wx - 0.8, wx + 0.8]).sort((u, v) => u[0] - v[0]) : [];
        const pieces = [];
        let cur = a;
        for (const [h0, h1] of holes) { pieces.push([cur, h0, 0, H], [h0, h1, 0, 0.88], [h0, h1, 2.1, H]); cur = h1; }
        pieces.push([cur, b, 0, H]);
        for (const [p0, p1, y0, y1] of pieces) {
          if (p1 - p0 < 0.02) continue;
          const len = p1 - p0, mid = (p0 + p1) / 2, h = y1 - y0;
          const geo = new THREE.PlaneGeometry(len, h);
          // face into the room
          if (sd.ax === 'x') { if (sd.dir < 0) geo.rotateY(Math.PI); }
          else geo.rotateY(sd.dir > 0 ? Math.PI / 2 : -Math.PI / 2);
          geo.translate(sd.ax === 'x' ? mid : sd.fixed + sd.dir * off, y0 + h / 2, sd.ax === 'x' ? sd.fixed + sd.dir * off : mid);
          geos.push(geo);
        }
      }
    }
    if (geos.length) this.wallsGroup.add(new THREE.Mesh(mergeGeometries(geos), m));
  }

  /** Floors, wall paint, light colour per room, and the yard ground. */
  applyDecor(decor, night) {
    const zones = [...this.slotRooms.map((s, i) => [String(i), s, this.view.rooms[i]]), ['living', this.living, null]];
    for (const [key, s, room] of zones) {
      const d = decor[key] ?? {};
      const isRoom = key === 'living' || room;
      const floor = isRoom ? d.floor ?? (key === 'living' ? 'oak' : FLOOR_OF[room.theme]) : null;
      if (floor && s.floorKind !== floor) { s.floorKind = floor; this.setFloor(s.floor, floor, s); }
      this.paintMats[key].color.set(pick(DECOR.paint, d.paint).color);
      s.light.color.set(pick(DECOR.light, d.light).color);
    }
    const g = new THREE.Color(pick(YARD_GROUND, decor.yard?.floor).color);
    if(!decor.yard?.floor) g.set(this.view.snow?'#a8b8ce':'#7a9959');
    this.ground.material.color.copy(night ? g.lerp(new THREE.Color('#4a5570'), 0.55) : g);
  }

  /** Create, move or remove meshes so they match the placed list. */
  syncPlaced(list, showcase) {
    this.placedList = list;
    const tall = ['bookshelf','cabinet','codeBoard','chalkboard','englishBoard','chartBoard','backdrop','arcade','bigPlant'];
    this.obstacles = list.filter(p=>tall.includes(p.id) && (!showcase || p.zone==='living')).map(rectOf);
    this.obstacles.push({x0:2.23,x1:3.57,z0:.33,z1:1.67});
    this.showcase = showcase;
    const seen = new Set();
    this.zoneCounts = {};
    for (const p of list) {
      this.zoneCounts[p.zone] = (this.zoneCounts[p.zone] ?? 0) + 1;
      const key = `${p.zone}:${p.gx}:${p.gz}:${p.r}`;
      let e = this.placedMap.get(p.uid);
      if (e && e.id !== p.id) { this.placedGroup.remove(e.obj); e = null; }
      if (!e) {
        const obj = makeModel(p.id);
        obj.userData.uid = p.uid;
        obj.userData.s = this.firstPlaced ? 1 : 0.01;
        this.placedGroup.add(obj);
        e = { obj, key: '', id: p.id, zone: p.zone };
        this.placedMap.set(p.uid, e);
      }
      const finish=this.view.finishes?.[p.id]??'natural';
      if(e.finish!==finish){
        e.finish=finish;
        const paint=finishes.find(f=>f.id===finish&&f.price);
        e.obj.traverse(m=>{
          if(!m.isMesh||!m.material.color)return;
          const base=m.userData.base??=m.material;
          m.material=paint&&!base.map&&!base.transparent&&!base.emissive?.getHex()&&base.color.getHSL({}).l>.06?mat(paint.color):base;
        });
      }
      if (e.key !== key) {
        const c = center(p);
        e.obj.position.set(c.x, 0, c.z);
        e.obj.rotation.y = p.r * Math.PI / 2;
        e.key = key;
        e.zone = p.zone;
      }
      seen.add(p.uid);
    }
    for (const [uid, e] of this.placedMap) if (!seen.has(uid)) { this.placedGroup.remove(e.obj); this.placedMap.delete(uid); }
    this.firstPlaced = false;
    this.setBuild(this.build);
  }

  setBuild(b) {
    if (b && (this.mode === 'outside' || this.mode === 'walk')) this.setMode('overview');
    this.overlay.querySelector('[data-hmode=walk]').disabled = !!b;
    this.overlay.querySelector('[data-hmode="outside"]').disabled=!!b;
    if (this.build && !b && this.mode === 'overview') this.flyTo(null); // leaving build mode: back to the whole house
    this.build = b;
    this.construction.root.visible=!b?.ghost;
    this.overlay.classList.toggle('building',!!b);
    this.ground.visible = this.yardBase.visible = !!b || this.placedList.some(p=>p.zone==='yard');
    const g = b?.ghost;
    if (!g || (this.ghost && this.ghost.userData.id !== g.id)) {
      if (this.ghost) { this.scene.remove(this.ghost, this.ghostPad); this.ghost = this.ghostPad = null; }
    }
    if (g) {
      if (!this.ghost) {
        this.ghost = makeModel(g.id);
        this.ghost.userData.id = g.id;
        this.ghostPad = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.4, depthWrite: false }));
        this.ghostPad.rotation.x = -Math.PI / 2;
        this.scene.add(this.ghost, this.ghostPad);
      }
      const r = rectOf(g), c = center(g);
      this.ghost.position.set(c.x, 0, c.z);
      this.ghost.rotation.y = g.r * Math.PI / 2;
      this.ghostPad.scale.set(r.x1 - r.x0, r.z1 - r.z0, 1);
      this.ghostPad.position.set(c.x, 0.03, c.z);
      this.ghostPad.material.color.set(g.valid ? '#3ccf91' : '#ff4d4d');
    }
    if (!this.selPad) {
      this.selPad = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: '#ffc23d', transparent: true, opacity: 0.45, depthWrite: false }));
      this.selPad.rotation.x = -Math.PI / 2;
      this.scene.add(this.selPad);
    }
    const sel = b?.selected ? this.placedList.find((p) => p.uid === b.selected) : null;
    this.selPad.visible = !!sel;
    if (sel) {
      const r = rectOf(sel), c = center(sel);
      this.selPad.scale.set(r.x1 - r.x0 + 0.1, r.z1 - r.z0 + 0.1, 1);
      this.selPad.position.set(c.x, 0.035, c.z);
    }
    // the Dec 2027 preview swaps goal-room furniture for the dream layout; living room and yard stay yours
    for (const [uid, e] of this.placedMap) e.obj.visible = !(g && g.uid === uid) && !(this.showcase && /^\d$/.test(e.zone));
    // follow the item being placed so it isn't hidden off screen or under a label
    if (g && g.zone !== this.ghostZone && this.mode === 'overview') this.flyTo(g.zone);
    this.ghostZone = g?.zone ?? null;
  }

  // ------------------------------------------------------------ buddy
  updatePet(p) {
    const prevFocus = this.petInfo?.focusZone, prevMood = this.petInfo?.mood;
    this.petInfo = p;
    if (!p) { if (this.pet) this.scene.remove(this.pet); this.pet = null; this.petKey = ''; this.petTag.hidden = true; return; }
    const outfit=p.focusZone?"helmet":p.outfit;
    const key = `${p.species}:${p.color}:${outfit}`;
    if (key !== this.petKey) {
      if (this.pet) this.scene.remove(this.pet);
      const old=this.pet?.position;
      this.pet = makePet(p.species, p.color,outfit);
      const c = this.spotIn('living', false, { x: 1.4, z: 5.2 });
      this.pet.position.set(c.x, 0, c.z);
      if(old)this.pet.position.copy(old);
      this.scene.add(this.pet);
      this.petKey = key;
      this.petAI.path = [];
      this.petAI.goalKey = '';
    }
    this.petTag.hidden = false;
    this.petTag.textContent = `${p.name} ${p.moodEmoji}`;
    if (this.petCelebrate !== undefined && p.celebrate !== this.petCelebrate) this.petAI.jump = 1;
    this.petCelebrate = p.celebrate;
    if (prevFocus !== p.focusZone || prevMood !== p.mood) this.petAI.goalKey = '';
    // follow your buddy into the room when a focus session starts, and back out when it ends
    if (prevFocus !== p.focusZone && this.mode === 'overview' && !this.build) this.flyTo(p.focusZone ?? null);
  }

  petTapped() {
    if (!this.pet) return;
    this.petAI.jump = 1;
    this.onPetTap?.();
  }

  /** A free floor spot in a zone: nearest a point (default the middle), or random. */
  spotIn(zone, random = false, near = null) {
    const probe = { uid: '__pet', id: 'plant', r: 0 };
    if (near) {
      const { cols, rows } = dims(zone);
      const cells = [];
      for (let gz = 0; gz < rows; gz++) for (let gx = 0; gx < cols; gx++) cells.push({ ...probe, zone, gx, gz });
      const best = cells.map((c) => ({ c, p: center(c) })).filter(({ c }) => canPlace(this.placedList, c))
        .sort((a, b) => Math.hypot(a.p.x - near.x, a.p.z - near.z) - Math.hypot(b.p.x - near.x, b.p.z - near.z))[0];
      if (best) return best.p;
    }
    if (random) {
      const { cols, rows } = dims(zone);
      for (let i = 0; i < 25; i++) {
        const c = { ...probe, zone, gx: Math.floor(Math.random() * cols), gz: Math.floor(Math.random() * rows) };
        if (canPlace(this.placedList, c)) return center(c);
      }
    }
    const f = firstFree(this.placedList, probe, zone);
    return f ? center(f) : zoneCenter(zone);
  }

  stepPet(dt, t) {
    const o = this.pet, p = this.petInfo, ai = this.petAI;
    if (!o || !p) return;
    const u = o.userData;
    const sleepy = p.mood === 'sleepy' || p.mood === 'missing';
    const here = zoneOf(o.position.x, o.position.z);
    // decide where to be
    const want = p.focusZone ? { key: `work:${p.focusZone}`, zone: p.focusZone, act: 'work' } : sleepy ? { key: 'sleep', zone: 'living', act: 'sleep' } : null;
    if (want && ai.goalKey !== want.key) {
      const site=this.construction.active;
      const anchor=site&&center(site);
      const spot = anchor ? this.spotIn(want.zone,false,{x:anchor.x+1.52,z:anchor.z-.36}) : want.act === 'sleep' ? this.spotIn('living', false, { x: 1.4, z: 5.6 }) : this.spotIn(want.zone, false, { x: zoneCenter(want.zone).x + 0.8, z: zoneCenter(want.zone).z - 0.6 });
      ai.path = [...doorPath(here, want.zone), spot];
      ai.goalKey = want.key;
      ai.act = want.act;
    } else if (!want) {
      if (ai.goalKey !== 'wander') { ai.goalKey = 'wander'; ai.act = 'idle'; ai.wait = 1; }
      if (!ai.path.length && (ai.wait -= dt) <= 0) {
        const rooms = ['living', ...(this.view?.rooms ?? []).map((_, i) => String(i))];
        const z = Math.random() < 0.45 ? here : rooms[Math.floor(Math.random() * rooms.length)];
        ai.path = [...doorPath(here, z), this.spotIn(z, true)];
        ai.wait = 4 + Math.random() * 6;
      }
    }
    // move
    let hop = 0;
    if (ai.path.length) {
      const tgt = ai.path[0], dx = tgt.x - o.position.x, dz = tgt.z - o.position.z, d = Math.hypot(dx, dz);
      const speed = p.focusZone ? 3.4 : sleepy ? 0.8 : 1.4;
      if (d < 0.06) ai.path.shift();
      else {
        const step = Math.min(d, speed * dt);
        o.position.x += (dx / d) * step;
        o.position.z += (dz / d) * step;
        let diff = Math.atan2(dx, dz) - o.rotation.y;
        diff = Math.atan2(Math.sin(diff), Math.cos(diff));
        if (!u.illustrated && this.petInfo.species !== 'voxel') o.rotation.y += diff * Math.min(1, dt * 8);
        hop = Math.abs(Math.sin(t * (sleepy ? 7 : 11))) * (u.float ? 0.04 : 0.1);
      }
    }
    // Keep the illustrated faces readable while they move across the room.
    if (!ai.path.length || u.illustrated || this.petInfo.species === 'voxel') {
      const cam = this.camera.position;
      const facing = this.mode === 'plan' ? 0 : Math.atan2(cam.x - o.position.x, cam.z - o.position.z);
      let diff = facing - o.rotation.y;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      o.rotation.y += diff * Math.min(1, dt * (u.illustrated ? 10 : 3));
    }
    const resting = !ai.path.length;
    const sleeping = resting && ai.act === 'sleep';
    const working = resting && ai.act === 'work';
    this.construction.tick(o,working,t);
    // body animation
    const b = u.body;
    let y = hop + (u.float ? 0.14 + Math.sin(t * 2) * 0.04 : 0);
    if (ai.jump > 0) {
      ai.jump = Math.max(0, ai.jump - dt * 1.1);
      const k = 1 - ai.jump;
      y += Math.sin(k * Math.PI) * 0.55;
      b.rotation.y = k * Math.PI * 2;
    } else b.rotation.y = 0;
    // Angle the illustrated faces up toward the overhead camera.
    if (u.illustrated) {
      const cam = this.camera.position;
      const elevation = this.mode === 'plan' ? Math.PI / 2 : Math.atan2(
        cam.y - o.position.y, Math.hypot(cam.x - o.position.x, cam.z - o.position.z)
      );
      const tilt = this.mode === 'walk' ? 0 : Math.max(0, elevation * .62);
      b.rotation.x += (-tilt - b.rotation.x) * Math.min(1, dt * 8);
      b.position.z = -.32 * Math.sin(b.rotation.x);
      y -= .07 * Math.sin(b.rotation.x);
    }
    b.position.y = y;
    const breathe = sleeping ? 1 + Math.sin(t * 1.6) * 0.04 : working ? 1 + Math.abs(Math.sin(t * 6)) * 0.03 : 1 + Math.sin(t * 2.4) * 0.015;
    b.scale.set(1, breathe, 1);
    b.rotation.z = working ? Math.sin(t * 3) * 0.08 : 0;
    if (u.orbit) { if (u.spin === 1.8) u.orbit.rotation.y = t * 1.8; else u.orbit.rotation.z = t * u.spin; }
    // eyes: blink, or closed while sleeping
    ai.blink -= dt;
    if (ai.blink < -0.12) ai.blink = 2 + Math.random() * 3;
    const lid = sleeping ? 0.12 : ai.blink < 0 ? 0.1 : 1;
    u.eyes.forEach((e) => (e.scale.y = e.scale.x * lid));
    u.zzz.visible = sleeping;
    if (sleeping) u.zzz.children.forEach((z, i) => { const k = (t * 0.5 + i / 3) % 1; z.position.set(0.25 + k * 0.2, 0.75 + k * 0.6, 0); z.material.opacity = 1 - k; });
    // Keep the buddy below eye level in first person, even in a narrow doorway.
    const walkDistance=Math.hypot(o.position.x-this.walk.x,o.position.z-this.walk.z);
    o.scale.setScalar((this.mode==='walk' ? Math.min(1.08,walkDistance*.95) : 2)*(p.size??1));
    // name tag
    const head = o.position.clone().add(new THREE.Vector3(0, (u.height + y) * o.scale.y + 0.35, 0)).project(this.camera);
    const rect = this.el.getBoundingClientRect();
    const showTag = this.mode !== 'walk' && head.z < 1 && !this.build?.ghost;
    this.petTag.style.display = showTag ? '' : 'none';
    if (showTag) {
      this.petTag.style.left = `${((head.x + 1) / 2) * rect.width}px`;
      this.petTag.style.top = `${((1 - head.y) / 2) * rect.height}px`;
    }
  }

  setFloor(mesh, kind, s) {
    const t = FLOORS[kind].clone();
    t.needsUpdate = true;
    t.repeat.set(s.w / 3, s.d / 3);
    mesh.material.map?.dispose();
    mesh.material.map = t;
    mesh.material.roughness = kind === 'concrete' ? 0.9 : 0.55;
    mesh.material.color.set(kind ? '#ffffff' : '#d8d2c8');
    mesh.material.needsUpdate = true;
  }

  /** (Re)furnish goal rooms when goals or their themes change. */
  buildRooms() {
    this.slotRooms.forEach((s, i) => {
      s.group.clear();
      s.items = [];
      const room = this.view.rooms[i];
      s.floorKind = null;
      if (!room) { this.setFloor(s.floor, 'concrete', s); s.floor.material.color.set('#b9b3aa'); return; }
      this.setFloor(s.floor, FLOOR_OF[room.theme], s);
      const scaleX = s.w / AUTHORED_W[room.theme];
      s.items = ITEMS[room.theme].map(([make, x, z, ry]) => {
        const o = make();
        o.position.x += s.cx + x * scaleX;
        o.position.z += s.cz + z;
        o.rotation.y = ry;
        o.visible = false;
        o.userData.s = 1;
        s.group.add(o);
        return o;
      });
    });
    this.buildLabels();
  }

  // ------------------------------------------------------------ overlay UI (modes, labels, minimap)
  buildOverlay() {
    const o = (this.overlay = document.createElement('div'));
    o.className = 'house-ui';
    o.innerHTML = `
      <div class="house-modes">
        <button data-hmode="outside" class="on">Outside</button><button data-hmode="overview">Inside</button><button data-hmode="walk">🚶 Walk</button><button data-hmode="plan">▦ Plan</button>
        <select class="home-type world-style" aria-label="House type" title="House type"></select>
        <select class="render-style world-style" aria-label="World style" title="World style">
          <option value="classic">Classic</option><option value="toon">Cartoon</option><option value="mini">Miniature</option><option value="voxel">Voxel</option>
          <option value="90s">’90s</option><option value="retro">Retro</option>
        </select>
        <button data-growth>Growth</button>
      </div>
      <div class="growth-player" hidden><button data-play>Pause</button><output></output><input type="range" aria-label="Garden history" min="0" step="1"><button data-stop>Done</button></div>
      <div class="house-labels"></div>
      <canvas class="house-mini" aria-label="Tap a room to walk there"></canvas>
      <div class="walk-stick" aria-label="Drag to walk"><span></span></div>
      <button class="walk-panel" aria-expanded="false">Show panel</button>
      <div class="house-hint">Drag to look · WASD / arrows to move · Tap a room on the map</div>
      <div class="house-room"></div>
      <button class="pet-tag" hidden></button>`;
    this.el.appendChild(o);
    this.labelsEl = o.querySelector('.house-labels');
    this.mini = o.querySelector('.house-mini');
    this.petTag = o.querySelector('.pet-tag');
    this.stick = thumbstick(o.querySelector('.walk-stick'));
    this.panelToggle = o.querySelector('.walk-panel');
    this.panelToggle.onclick = () => this.showPanel(!o.classList.contains('panel-open'));
    this.mini.onclick = e => {
      const r = this.mini.getBoundingClientRect();
      const k = Math.min(r.width / 21, r.height / 15);
      const x = (e.clientX-r.left-r.width/2)/k, z = (e.clientY-r.top-r.height/2)/k;
      if(Math.abs(x)<=10 && Math.abs(z)<=7) this.walkTo(zoneCenter(zoneOf(x,z)));
    };
    o.addEventListener('click', (e) => {
      const m = e.target.closest('[data-hmode]');
      if (m) return this.setMode(m.dataset.hmode);
      if (e.target.closest('.pet-tag')) return this.petTapped();
      const l = e.target.closest('[data-hroom]');
      if (l) this.goTo(l.dataset.hroom);
    });
  }

  buildLabels() {
    const rooms = this.view?.rooms ?? [];
    this.labelsEl.innerHTML = [
      ...rooms.slice(0, 6).map((r, i) => `<button class="house-lbl" data-hroom="${i}"><span class="dot"></span>${esc(r.emoji)} <span class="nm">${esc(r.name)}</span><small></small></button>`),
      `<button class="house-lbl" data-hroom="living"><span class="dot lit"></span>🎄 <span class="nm">Living room</span><small></small></button>`,
    ].join('');
  }

  updateLabels(force = false) {
    if (!this.view) return;
    const show = !(this.mode==='overview' && this.petInfo?.focusZone) && this.mode !== 'outside' && this.mode !== 'walk' && !this.build?.ghost;
    this.labelsEl.style.display = show ? '' : 'none';
    if (!show) return;
    const rect = this.el.getBoundingClientRect();
    this.labelsEl.querySelectorAll('.house-lbl').forEach((el) => {
      const key = el.dataset.hroom;
      const s = key === 'living' ? LIVING : SLOTS[+key];
      const p = new THREE.Vector3(s.cx, 0.3, s.cz).project(this.camera);
      el.style.left = `${((p.x + 1) / 2) * rect.width}px`;
      el.style.top = `${((1 - p.y) / 2) * rect.height}px`;
      if (force) {
        const room = key === 'living' ? null : this.view.rooms[+key];
        const n = this.zoneCounts[key] ?? 0;
        el.querySelector('small').textContent = room ? (this.view.showcase ? '' : `${n} item${n === 1 ? '' : 's'}`) : `${this.view.gifts} 🎁`;
        if (room) el.querySelector('.dot').className = `dot ${room.lit ? 'lit' : ''}`;
      }
    });
  }

  roomName(key) {
    if (key === 'living') return '🎄 Living room';
    const r = this.view?.rooms[+key];
    return r ? `${r.emoji} ${r.name}` : 'Empty room';
  }

  showPanel(open) {
    this.overlay.classList.toggle('panel-open',open);
    this.panelToggle.textContent=open?'Hide panel':'Show panel';
    this.panelToggle.setAttribute('aria-expanded',String(open));
    this.resetWalk();
  }

  setMode(m) {
    this.showPanel(false);
    if ((m === 'outside' || m === 'walk') && this.build) return;
    this.outside.opening = 0;
    if (this.outside.garden) this.outside.garden.cap.position.y = 0;
    if (!this.outside.player.hidden) this.outside.stop();
    this.outside.controls.enabled = m === 'outside';
    this.overlay.classList.toggle('outside',m === 'outside');
    if(m === 'outside' && this.view) this.outside.build(this.view);
    this.mode = m;
    this.overlay.classList.toggle('walking', m === 'walk');
    this.overlay.querySelectorAll('[data-hmode]').forEach((b) => b.classList.toggle('on', b.dataset.hmode === m));
    this.orbit.enabled = m === 'overview';
    this.planCtl.enabled = m === 'plan';
    this.camera = m === 'outside' ? this.outside.camera : m === 'plan' ? this.ortho : this.persp;
    this.persp.fov = m === 'walk' ? 70 : 38;
    this.persp.updateProjectionMatrix();
    if (m === 'overview') this.flyTo(null);
    if (m === 'walk') this.enterRoom(this.sel);
    this.resize();
    this.updateLabels(true);
  }

  goTo(key) {
    this.sel = key;
    if (this.mode === 'walk') this.enterRoom(key);
    else if (this.mode === 'overview') this.flyTo(key);
  }

  enterRoom(key) {
    const s = key === 'living' ? LIVING : SLOTS[+key];
    Object.assign(this.walk, { x: s.cx, z: s.cz + s.d / 2 - 0.9, yaw: 0, pitch: -0.12, route: [] });
    if (key === 'living') Object.assign(this.walk, { x: 2.5, z: 6.4, yaw: .48, pitch: -.24 });
    if(this.blocked(this.walk.x,this.walk.z)){
      const spot=this.spotIn(key,false,this.walk);
      this.walk.x=spot.x;this.walk.z=spot.z;
    }
  }

  flyTo(key) {
    const site=this.construction?.active;
    if(site && key===site.zone){
      const c=center(site);
      const target=new THREE.Vector3(c.x+.45,.52,c.z+.13);
      this.fly={t:0,fromP:this.persp.position.clone(),fromT:this.orbit.target.clone(),toP:target.clone().add(new THREE.Vector3(1.2,4.55,4.65)),toT:target};
      return;
    }
    if (key === 'yard') {
      const portrait = this.el.clientWidth < this.el.clientHeight;
      const target = new THREE.Vector3(0, 0, 6);
      this.fly = { t: 0, fromP: this.persp.position.clone(), fromT: this.orbit.target.clone(), toP: target.clone().add(portrait ? new THREE.Vector3(30, 38, 2) : new THREE.Vector3(3, 26, 24)), toT: target };
      return;
    }
    const s = key === null ? null : key === 'living' ? LIVING : SLOTS[+key];
    const portrait = this.el.clientWidth < this.el.clientHeight;

    const target = s ? new THREE.Vector3(s.cx, 0, s.cz) : new THREE.Vector3(0,.6,0);
    const off = s ? (portrait ? new THREE.Vector3(9, 13, 1.5) : new THREE.Vector3(1.5, 10, 8)) : new THREE.Vector3(14, 23, 22);

    this.fly = { t: 0, fromP: this.persp.position.clone(), fromT: this.orbit.target.clone(), toP: target.clone().add(off), toT: target };
  }

  // ------------------------------------------------------------ input
  bindInput() {
    const dom = this.renderer.domElement;
    this.resetWalk = () => {
      this.keys.clear();
      this.stick.reset();
      this.walk.route=[];
      this.drag=null;
    };
    addEventListener('blur',this.resetWalk);
    this.onKeyDown = e => {
      if(this.mode!=='walk' || e.metaKey || e.ctrlKey || e.altKey || document.querySelector('#modals .modal'))return;
      if(e.key==='Escape') {this.setMode('overview');return;}
      if(/input|textarea|select/i.test(e.target.tagName))return;
      const key=e.key.toLowerCase();
      if(['a','s','w','d','arrowup','arrowdown','arrowleft','arrowright'].includes(key)) {
        e.preventDefault();
        this.keys.add(key);
      }
    };
    this.onKeyUp = (e) => this.keys.delete(e.key.toLowerCase());
    addEventListener('keydown', this.onKeyDown);
    addEventListener('keyup', this.onKeyUp);
    dom.addEventListener('pointerdown', (e) => {
      if((!e.isPrimary && this.mode!=='walk') || e.button!==0) {this.drag=null;return;}
      if(this.mode==='walk') dom.setPointerCapture(e.pointerId);
      this.drag = { pointer:e.pointerId, x:e.clientX, y:e.clientY, moved:0 };
    });
    dom.addEventListener('pointercancel',()=>this.drag=null);
    this.onPointerUp = (e) => {
      if(this.drag?.pointer!==e.pointerId)return;
      if(this.drag.moved < 6)this.tap(e);
      this.drag=null;
    };
    this.onPointerMove = (e) => {
      const d = this.drag;
      if (!d || d.pointer!==e.pointerId) return;
      const dx = e.clientX - d.x, dy = e.clientY - d.y;
      d.moved += Math.abs(dx) + Math.abs(dy);
      d.x = e.clientX; d.y = e.clientY;
      // "grab the world" like Street View: drag down to look up, drag left to turn right
      if (this.mode === 'walk') { if(d.moved>=6)this.walk.route=[]; this.walk.yaw += dx * 0.004; this.walk.pitch = Math.max(-1.1, Math.min(0.6, this.walk.pitch + dy * 0.003)); }
    };
    addEventListener('pointerup', this.onPointerUp);
    addEventListener('pointermove', this.onPointerMove);
    this.ray = new THREE.Raycaster();
  }

  tap(e) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.ray.setFromCamera(new THREE.Vector2(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1), this.camera);
    if (this.mode === 'outside') return this.outside.tap(this.ray);
    if (this.build && this.onBuildTap) {
      if (!this.build.ghost) {
        for (const h of this.ray.intersectObjects(this.placedGroup.children, true)) {
          let o = h.object;
          while (o && !o.userData.uid) o = o.parent;
          if (o) return this.onBuildTap({ uid: o.userData.uid });
        }
      }
      const fh = this.ray.intersectObjects([...this.floorMeshes, this.ground])[0];
      if (fh) this.onBuildTap({ x: fh.point.x, z: fh.point.z });
      return;
    }
    if (this.pet?.visible && this.ray.intersectObject(this.pet, true).length) return this.petTapped();
    const hit = this.ray.intersectObjects(this.floorMeshes)[0];
    if (!hit) return;
    if (this.mode === 'walk') this.walkTo(hit.point);
    else { this.sel = String(hit.object.userData.slot); if (this.mode === 'overview') this.flyTo(this.sel); }
  }

  walkTo(point) {
    this.walk.route=walkRoute(this.walk,point,(x,z)=>this.blocked(x,z));
  }

  blocked(x, z) {
    if(this.obstacles?.some(r=>x>r.x0-.15 && x<r.x1+.15 && z>r.z0-.15 && z<r.z1+.15))return true;
    if (Math.abs(x) > 9.7 || Math.abs(z) > 6.7) return true;
    for (const s of this.solid) {
      const vx = s.x2 - s.x1, vz = s.z2 - s.z1, len = vx * vx + vz * vz;
      const t = Math.max(0, Math.min(1, ((x - s.x1) * vx + (z - s.z1) * vz) / len));
      const dx = x - (s.x1 + t * vx), dz = z - (s.z1 + t * vz);
      if (dx * dx + dz * dz < 0.0625) return true;
    }
    return false;
  }

  stepWalk(dt) {
    const w = this.walk, k = this.keys;
    if(document.querySelector('#modals .modal'))this.resetWalk();
    const f = Number(k.has('w') || k.has('arrowup')) - Number(k.has('s') || k.has('arrowdown')) - this.stick.y;
    const side = Number(k.has('d') || k.has('arrowright')) - Number(k.has('a') || k.has('arrowleft')) + this.stick.x;
    const mag=Math.hypot(f,side);
    let dx=0,dz=0;
    const step=dt*3;
    if(mag>.08) {
      w.route=[];
      const speed=step/Math.max(1,mag);
      dx=(-Math.sin(w.yaw)*f+Math.cos(w.yaw)*side)*speed;
      dz=(-Math.cos(w.yaw)*f-Math.sin(w.yaw)*side)*speed;
    } else if(w.route.length) {
      const goal=w.route[0],x=goal.x-w.x,z=goal.z-w.z;
      const d=Math.hypot(x,z);
      if(d<.001) w.route.shift();
      else {
        const speed=Math.min(1,step/d);
        dx=x*speed; dz=z*speed;
        if(speed===1) w.route.shift();
        const diff=Math.atan2(-x,-z)-w.yaw;
        w.yaw+=Math.atan2(Math.sin(diff),Math.cos(diff))*Math.min(1,dt*6);
      }
    }
    const nx=w.x+dx,nz=w.z+dz;
    if(!this.blocked(nx,nz)) {w.x=nx;w.z=nz;}
    else if(dx && !this.blocked(nx,w.z))w.x=nx;
    else if(dz && !this.blocked(w.x,nz))w.z=nz;
    else w.route=[];
    const cam = this.persp;
    cam.position.set(w.x, 1.6, w.z);
    cam.rotation.order = 'YXZ';
    cam.rotation.set(w.pitch, w.yaw, 0);
    // which room am I in?
    const i = SLOTS.findIndex((s) => w.x >= s.x0 && w.x <= s.x1 && w.z >= s.z0 && w.z <= s.z1);
    const key = i >= 0 ? String(i) : 'living';
    if (key !== this.sel || !this.roomShown) {
      this.sel = key;
      this.roomShown = true;
      const room = key === 'living' ? null : this.view?.rooms[+key];
      this.overlay.querySelector('.house-room').innerHTML = `<small>${room ? `${this.zoneCounts[key] ?? 0} items · ${room.lit ? '💡 built today' : 'not built today'}` : 'Home'}</small>${esc(this.roomName(key))}`;
    }
  }

  drawMini() {
    const m = this.mini, c = m.getContext('2d');
    const w=m.clientWidth*2,h=m.clientHeight*2;
    if(m.width!==w || m.height!==h){m.width=w;m.height=h;}
    const k = Math.min(w / 21, h / 15), ox = w / 2, oz = h / 2;
    c.clearRect(0, 0, w, h);
    [...SLOTS.map((s, i) => [s, String(i)]), [LIVING, 'living']].forEach(([s, key]) => {
      c.fillStyle = key === this.sel ? 'rgba(47,74,58,.3)' : 'rgba(0,0,0,.06)';
      c.fillRect(ox + s.x0 * k, oz + s.z0 * k, s.w * k, s.d * k);
      c.strokeStyle = 'rgba(43,38,32,.5)';
      c.lineWidth = 2;
      c.strokeRect(ox + s.x0 * k, oz + s.z0 * k, s.w * k, s.d * k);
      c.textAlign='center';
      c.textBaseline='middle';
      c.font= Math.round(k*2.2)+'px system-ui';
      c.fillStyle='#212e3f';
      c.fillText(key==='living'?'🏠':this.view.rooms[+key]?.emoji ?? '',ox+s.cx*k,oz+s.cz*k,k*3.5);
    });
    if(this.walk.route.length) {
      c.strokeStyle='#136a61'; c.lineWidth=4;
      c.beginPath();c.moveTo(ox+this.walk.x*k,oz+this.walk.z*k);
      for(const p of this.walk.route)c.lineTo(ox+p.x*k,oz+p.z*k);
      c.stroke();
    }
    const moving=String(this.walk.route.length>0);
    if(m.getAttribute('aria-busy')!==moving)m.setAttribute('aria-busy',moving);
    const px = ox + this.walk.x * k, pz = oz + this.walk.z * k, yaw = this.walk.yaw;
    c.fillStyle = 'rgba(192,57,43,.25)';
    c.beginPath(); c.moveTo(px, pz); c.arc(px, pz, 28, -yaw - Math.PI / 2 - 0.6, -yaw - Math.PI / 2 + 0.6); c.fill();
    c.fillStyle = '#c0392b';
    c.beginPath(); c.arc(px, pz, 6, 0, Math.PI * 2); c.fill();
  }

  // ------------------------------------------------------------ loop
  resize() {
    const w = this.el.clientWidth, h = this.el.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h);
    this.outside.fit();
    this.persp.aspect = w / h;
    this.persp.updateProjectionMatrix();
    const a = w / h, span = 12.5;
    if (a > 21 / 15) Object.assign(this.ortho, { top: span * 0.62, bottom: -span * 0.62, left: -span * 0.62 * a, right: span * 0.62 * a });
    else Object.assign(this.ortho, { left: -11.5, right: 11.5, top: 11.5 / a, bottom: -11.5 / a });
    this.ortho.updateProjectionMatrix();
  }

  // Centre the room in the space left by the HUD, including the slide-up phone panel.
  updateInset() {
    const w=this.el.clientWidth,h=this.el.clientHeight;
    if(!w || !h) return;
    if(this.mode==='walk') {
      if(this.persp.view?.enabled) this.persp.clearViewOffset();
      this.persp.aspect=w/h;
      this.persp.updateProjectionMatrix();
      return;
    }
    const panel=document.querySelector('#hud .panel')?.getBoundingClientRect();
    const side=w>640||!!document.querySelector('.panel.focus')&&w>h;
    const left=side?Math.min(panel?.right??0,w*.5):0;
    const top=this.overlay.querySelector('.house-modes').getBoundingClientRect().bottom+8;
    const bottom=side?h:Math.max(top+110,panel?.top??h);
    const width=w-left, height=bottom-top;
    if(this.mode==='plan') {
      const span=Math.max(23/width,16/height);
      Object.assign(this.ortho,{left:-(left+width/2)*span,right:width/2*span,top:(top+height/2)*span,bottom:-(h-top-height/2)*span});
      this.ortho.updateProjectionMatrix();
      return;
    }
    const frame=Math.min(height,width/1.18);
    this.persp.setViewOffset(width,frame,-left,-top-(height-frame)/2,w,h);
  }

  loop = () => {
    this.raf = requestAnimationFrame(this.loop);
    this.clock.update();
    const elapsed = Math.min(.25, this.clock.getDelta()), dt = Math.min(.05, elapsed), t = this.clock.getElapsed();
    if (this.mode === 'outside') { this.outside.draw(t,dt); return; }
    this.updateInset();
    const wallTarget = this.mode === 'walk' ? 1 : this.mode === 'plan' ? 0.12 : this.build ? 0.3 : 0.62;
    this.wallsGroup.scale.y += (wallTarget - this.wallsGroup.scale.y) * Math.min(1, dt * 6);
    const walking = this.mode === 'walk';
    this.pendants.forEach((p) => (p.visible = walking));
    this.ceilings.forEach((c) => (c.visible = walking && this.wallsGroup.scale.y > 0.97));
    for (const s of this.slotRooms) for (const o of s.items) if (o.visible && o.userData.s < 1) {
      o.userData.s = Math.min(1, o.userData.s + dt * 2.5);
      const v = o.userData.s;
      o.scale.setScalar(v < 0.7 ? (v / 0.7) * 1.12 : 1.12 - ((v - 0.7) / 0.3) * 0.12);
    }
    this.stepPet(dt, t);
    if (walking) {
      // Preserve movement speed on slow frames without stepping through walls.
      const steps=Math.max(1,Math.ceil(elapsed/.04));
      for(let i=0;i<steps;i++)this.stepWalk(elapsed/steps);
      this.drawMini();
    }
    else if (this.mode === 'overview') {
      if (this.fly) {
        this.fly.t = Math.min(1, this.fly.t + dt * 1.4);
        const e = 1 - Math.pow(1 - this.fly.t, 3);
        this.persp.position.lerpVectors(this.fly.fromP, this.fly.toP, e);
        this.orbit.target.lerpVectors(this.fly.fromT, this.fly.toT, e);
        if (this.fly.t >= 1) this.fly = null;
      }
      this.orbit.update();
    } else this.planCtl.update();
    if (this.snow.visible) {
      const a = this.snow.geometry.attributes.position;
      for (let i = 0; i < a.count; i++) { let y = a.getY(i) - dt * 1.2; if (y < 0) y = 25; a.setY(i, y); }
      a.needsUpdate = true;
    }
    const night = !!this.view?.night;
    this.ornaments.forEach((o, i) => (o.material.emissiveIntensity = night ? 0.6 + Math.sin(t * 3 + i) * 0.6 : 0.25));
    this.star.rotation.y = t;
    for (const e of this.placedMap.values()) {
      const o = e.obj;
      if (o.userData.s < 1) {
        o.userData.s = Math.min(1, o.userData.s + dt * 2.5);
        const v = o.userData.s;
        o.scale.setScalar(v < 0.7 ? (v / 0.7) * 1.12 : 1.12 - ((v - 0.7) / 0.3) * 0.12);
      }
      if (e.id === 'cat' || e.id === 'dog') o.children[0].rotation.y = Math.sin(t * 0.6 + o.position.x) * 0.25;
    }
    if (this.ghostPad) this.ghostPad.material.opacity = 0.35 + Math.sin(t * 5) * 0.12;
    if (!walking) { this.roomShown = false; this.updateLabels(); }
    this.worldStyle.render(this.renderer, this.scene, this.camera, this.pet);
  };
}

function esc(v) {
  return String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}
