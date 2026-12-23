import * as T from 'three';
import { B, C, G, rot } from './furniture.js';
import { makeModel } from './models.js';
import { center, footprint } from '../grid';

// A cyan drawing on the floor, followed by timber and then the real model,
// assembled from the lowest parts up. Never modify the shared model materials.
function makeSite({ spot, phase }) {
  const { x, z } = center(spot);
  const [w, d] = footprint(spot).map((n) => n * 0.5);
  const group = G(B(w, 0.015, d, '#1766a3', 0, 0.01));
  group.position.set(x, 0, z);
  for (let i = 0; i <= 4; i++) {
    group.add(
      B(0.009, 0.004, d * 0.9, '#89cce9', w * 0.22 * (i - 2), 0.026),
      B(w * 0.9, 0.004, 0.009, '#89cce9', 0, 0.026, d * 0.22 * (i - 2)),
    );
  }
  const item = makeModel(spot.id);
  item.position.y = 0.035;
  group.add(item);
  item.updateMatrixWorld(true);
  const parts = [];
  item.traverse((m) => {
    if (m.isMesh) parts.push({ m, y: new T.Box3().setFromObject(m).getCenter(new T.Vector3()).y });
  });
  parts.sort((a, b) => a.y - b.y);
  const ghost = new T.MeshBasicMaterial({ color: '#a6f6ff', transparent: true, opacity: 0.27, depthWrite: false });
  const built = phase < 2 ? 0 : phase === 2 ? Math.ceil(parts.length * 0.48) : parts.length;
  parts.forEach(({ m }, i) => {
    if (i >= built) m.material = ghost;
    m.castShadow = i < built;
  });
  if (phase === 1)
    for (let i = 0; i < 3; i++)
      group.add(B(w * 0.92, 0.086, 0.17, i === 1 ? '#a76b40' : '#edb677', 0, 0.04 + i * 0.087, 0.08));
  if (phase === 3)
    group.add(
      C(0.12, 0.12, 0.21, '#e4e5ed', -0.22, 0.034, d * 0.33),
      C(0.11, 0.11, 0.02, '#2bcba3', -0.22, 0.246, d * 0.33),
    );
  const tools = G(
    B(0.43, 0.21, 0.24, '#d54532', 0, 0.03),
    B(0.46, 0.04, 0.26, '#ffab4d', 0, 0.22),
    B(0.21, 0.055, 0.07, '#343848', 0, 0.26),
    B(0.08, 0.07, 0.022, '#ffe4a2', 0, 0.16, 0.128),
  );
  tools.position.set(-w * 0.37, 0, d * 0.49);
  group.add(tools);
  return { group, ghost };
}
export class Construction {
  constructor(scene) {
    this.scene = scene;
    this.root = G();
    scene.add(this.root);
    this.hammer = G(
      B(0.075, 0.56, 0.075, '#ce8341'),
      B(0.32, 0.16, 0.17, '#39445a', 0, 0.48),
      B(0.08, 0.19, 0.2, '#abbacb', 0.16, 0.47),
    );
    this.chips = Array.from({ length: 7 }, (_, i) => B(0.056, 0.047, 0.04, i % 2 ? '#ffce66' : '#fff6b9'));
    this.fx = G(this.hammer, ...this.chips);
    scene.add(this.fx);
    this.fx.visible = false;
  }
  clear() {
    this.root.traverse((o) => o.geometry?.dispose());
    this.ghosts?.forEach((m) => m.dispose());
    this.ghosts = [];
    this.root.clear();
  }
  sync(sites = []) {
    const key = JSON.stringify(sites);
    if (key === this.key) return;
    this.key = key;
    this.clear();
    this.active = sites.find((s) => s.active)?.spot;
    for (const site of sites) {
      const { group, ghost } = makeSite(site);
      this.root.add(group);
      this.ghosts.push(ghost);
    }
    this.fx.visible = false;
  }
  tick(pet, working, t) {
    this.fx.visible = !!this.active && working;
    if (!this.fx.visible) return;
    const target = this.active.x!==undefined?this.active:center(this.active),
      dx = target.x - pet.position.x,
      dz = target.z - pet.position.z;
    this.fx.position.copy(pet.position);
    this.fx.rotation.y = -Math.atan2(dz, dx);
    const swing = (t * 1.24) % 1;
    this.hammer.position.set(0.63, 0.69, -0.23);
    this.hammer.rotation.z = 0.4 - 1.85 * Math.pow(Math.sin(Math.PI * swing), 4);
    const u = (swing + 0.5) % 1;
    this.chips.forEach((m, i) => {
      m.visible = u < 0.57;
      m.position.set(1.15 + Math.sin(i * 3) * u, 0.61 + u * (3 + i * 0.13) - 7 * u * u, Math.cos(i * 4) * u - 0.23);
      m.rotation.x = t * 9 + i;
      m.scale.setScalar(Math.max(0, 1 - u * 1.7));
    });
  }
  dispose() {
    this.clear();
    this.fx.traverse((o) => o.geometry?.dispose());
  }
}
