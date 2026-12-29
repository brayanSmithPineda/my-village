import * as THREE from 'three';

// One grid square is one tuft of fur. Bake exposed faces into one mesh per
// moving part so the pup costs the same number of draws at every zoom level.
const unit = 0.032;
const furMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
const sides = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
  [-1, 0, 0],
  [0, -1, 0],
  [0, 0, -1],
];
const key = (x, y, z) => x + 64 * y + 4096 * z;
function grid() {
  const cells = new Map();
  function fill(x0, x1, y0, y1, z0, z1, color, cut = 0) {
    for (let x = x0; x <= x1; x++)
      for (let y = y0; y <= y1; y++)
        for (let z = z0; z <= z1; z++) {
          if (Math.min(x - x0, x1 - x) + Math.min(z - z0, z1 - z) < cut) continue;
          cells.set(key(x, y, z), { x, y, z, color });
        }
  }
  function mesh() {
    const positions = [],
      colors = [],
      normals = [],
      indices = [];
    for (const { x, y, z, color } of cells.values()) {
      const seed = Math.sin(17 * x + 137 * y + 59 * z) * 43758.5453;
      const shade = 0.86 + 0.28 * (seed - Math.floor(seed));
      for (const [i, n] of sides.entries()) {
        const a = x + n[0],
          b = y + n[1],
          c = z + n[2];
        if (cells.has(key(a, b, c))) continue;
        const u = sides[(i + 1) % 3],
          v = sides[(i + 2) % 3];
        const start = positions.length / 3;
        for (const [du, dv] of [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
        ]) {
          let occ = 0;
          for (const [j, k] of [
            [du, 0],
            [0, dv],
            [du, dv],
          ]) {
            if (cells.has(key(a + j * u[0] + k * v[0], b + j * u[1] + k * v[1], c + j * u[2] + k * v[2]))) occ++;
          }
          const light = shade * (1 - occ * 0.135);
          positions.push(
            x + (n[0] + du * u[0] + dv * v[0]) / 2,
            y + 0.5 + (n[1] + du * u[1] + dv * v[1]) / 2,
            z + (n[2] + du * u[2] + dv * v[2]) / 2
          );
          colors.push(color.r * light, color.g * light, color.b * light);
          normals.push(...n);
        }
        if (i < 3) indices.push(start, start + 1, start + 2, start, start + 2, start + 3);
        else indices.push(start, start + 2, start + 1, start, start + 3, start + 2);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geo.setIndex(indices);
    geo.scale(unit, unit, unit);
    const m = new THREE.Mesh(geo, furMaterial);
    m.castShadow = m.receiveShadow = true;
    return m;
  }
  return { fill, mesh };
}

export function goldenRetriever(coat) {
  const gold = new THREE.Color(coat).multiplyScalar(1.12);
  const mix = (hex, t) => gold.clone().lerp(new THREE.Color(hex), t);
  const honey = gold.clone().multiplyScalar(0.74);
  const ear = mix('#9f460d', 0.51);
  const pale = mix('#ffe1a0', 0.56);
  const cream = mix('#fff2cf', 0.76);
  const dark = new THREE.Color('#2a1716');
  const body = grid(),
    box = body.fill;
  // Seated rump, sloping back and thick bib.
  box(-5, 5, 1, 4, -10, -4, honey, 2);
  box(-5, 5, 5, 6, -10, -1, gold, 3);
  box(-5, 5, 7, 8, -10, 2, gold, 3);
  box(-5, 5, 9, 10, -9, 3, gold, 3);
  box(-5, 5, 11, 12, -7, 4, gold, 3);
  box(-5, 5, 13, 14, -5, 4, gold, 2);
  box(-4, 4, 15, 17, -4, 4, gold, 2);
  box(-4, 4, 8, 12, 1, 4, pale, 1);
  box(-3, 3, 9, 13, 3, 5, pale, 1);
  box(-2, 2, 10, 12, 5, 5, cream);
  box(-1, 1, 8, 10, 4, 5, cream);
  // Broad forehead and tapered cheeks.
  box(-5, 5, 15, 16, -2, 6, gold, 2);
  box(-6, 6, 17, 22, -3, 7, gold, 2);
  box(-6, 6, 23, 23, -3, 7, gold, 3);
  box(-5, 5, 24, 24, -2, 6, gold, 2);
  box(-4, 4, 25, 25, -1, 5, gold, 2);
  for (const s of [-1, 1]) {
    const pair = (x, X, ...rest) => box(s < 0 ? -X : x, s < 0 ? -x : X, ...rest);
    // Haunch, rear paw and two straight front legs.
    pair(4, 7, 1, 6, -8, -2, honey, 1);
    pair(4, 6, 7, 8, -7, -3, gold, 1);
    pair(5, 7, 0, 1, -5, 0, pale, 1);
    pair(2, 5, 1, 10, 0, 3, gold, 1);
    pair(3, 4, 2, 8, 3, 3, pale);
    pair(2, 5, 0, 1, 1, 6, pale, 1);
    pair(2, 5, 2, 2, 2, 5, gold, 1);
    for (const toe of [2, 3, 4, 5]) pair(toe, toe, 0, 1, 6, 6, toe % 2 ? cream : pale);
    // The ears fold over high on the skull and hang below the jaw.
    pair(5, 7, 21, 23, -1, 5, honey, 1);
    pair(6, 8, 18, 22, -1, 5, ear, 1);
    pair(7, 9, 18, 20, 0, 4, ear, 1);
    pair(7, 8, 17, 19, 1, 5, ear);
    pair(6, 8, 16, 19, 1, 6, ear, 1);
    pair(6, 7, 15, 16, 3, 6, ear, 1);
    pair(6, 6, 19, 22, 5, 6, honey);
    pair(2, 4, 22, 22, 7, 7, pale);
  }
  // Open jaw, smile, pale muzzle, graphite nose and a pink tongue.
  box(-2, 2, 14, 15, 5, 9, honey, 1);
  box(-3, 3, 16, 16, 6, 9, dark, 1);
  box(-2, 2, 15, 15, 7, 9, dark);
  box(-4, 4, 16, 16, 6, 7, dark);
  box(-3, 3, 17, 18, 6, 10, pale, 1);
  box(-2, 2, 19, 19, 6, 9, gold, 1);
  box(-2, 2, 17, 18, 10, 10, cream);
  box(0, 0, 17, 18, 10, 10, honey);
  box(-1, 1, 18, 19, 10, 11, new THREE.Color('#231e21'));
  box(-1, 1, 15, 15, 9, 11, new THREE.Color('#e65770'));
  box(-1, 1, 14, 14, 11, 11, new THREE.Color('#ff8591'));
  const tailGrid = grid();
  for (let i = 0; i < 10; i++) {
    const y = Math.round(0.01 * i * i * i),
      z = -Math.round(i * 0.4);
    const width = i < 7 ? 2 : 1;
    tailGrid.fill(i, i, y - width, y + 1, z - width, z + width, gold);
    if (i > 2 && i < 9) tailGrid.fill(i, i, y - width - 1, y - width - 1, z - 1, z + 1, pale);
  }
  const tail = tailGrid.mesh();
  tail.name = 'golden-tail';
  tail.position.set(2 * unit, 4 * unit, -9 * unit);
  const eyeMeshes = [-1, 1].map((side) => {
    const eye = new THREE.Group();
    eye.position.set(side * 3 * unit, 20.3 * unit, 7.6 * unit);
    for (const [size, color, x, y, z] of [
      [2.28, '#1c1313', 0, 0, 0],
      [0.68, '#fffefa', -0.33, 0.39, 0.52],
    ]) {
      const m = new THREE.Mesh(
        new THREE.BoxGeometry(size * unit, size * unit, 0.65 * unit),
        new THREE.MeshStandardMaterial({ color, roughness: 0.3 })
      );
      m.position.set(x * unit, y * unit, z * unit);
      eye.add(m);
    }
    return eye;
  });
  return { parts: [body.mesh(), tail], eyeMeshes, voxel: true };
}

// A matching stepped silhouette when WebGL is unavailable.
export function goldenIcon(color) {
  const fur = '#' + new THREE.Color(color).getHexString();
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" fill="${fur}" shape-rendering="crispEdges">
 <path d="M6 5h3V3h11v2h3v9h-3v4h3v3h4v-3h2v-3h2v6h-2v2h-6v4h-4v2h-5v-6h-2v6H7v-7H6z"/>
 <path fill="#c87c30" d="M6 6h2v10H4v-2H2V8h2V6zm15 0h4v2h2v6h-2v2h-4z"/>
 <path fill="#ffe4b1" d="M10 11h9v4h-9zm0 7h8v3h-8zM7 27h5v2H7zm7 0h5v2h-5z"/>
 <path fill="#21191a" d="M9 8h3v3H9zm8 0h3v3h-3zm-4 3h3v2h-3zm-2 4h7v1h-7z"/>
 <path fill="#ff8591" d="M13 15h3v3h-3z"/></svg>`;
  return 'data:image/svg+xml,' + encodeURIComponent(svg);
}
