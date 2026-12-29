import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const unit = 0.032;
const fur = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.84 });

// One softly bevelled block per feature. Merge static parts so the body, each
// blinking eye and the wagging tail need just one draw each.
function blocks() {
  const pieces = [];
  function add(color, x, y, z, w, h, d, radius, roll = 0) {
    const geo = new RoundedBoxGeometry(w, h, d, 1, radius);
    geo.rotateZ(roll);
    geo.translate(x, y, z);
    const colors = new Float32Array(geo.attributes.position.count * 3);
    for (let i = 0; i < colors.length; i += 3) color.toArray(colors, i);
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    pieces.push(geo);
  }
  function mesh() {
    const geometry = mergeGeometries(pieces);
    geometry.scale(unit, unit, unit);
    const part = new THREE.Mesh(geometry, fur);
    part.castShadow = part.receiveShadow = true;
    return part;
  }
  return { add, mesh };
}

export function goldenRetriever(coat) {
  const gold = new THREE.Color(coat).multiplyScalar(1.13);
  const mix = (hex, amount) => gold.clone().lerp(new THREE.Color(hex), amount);
  const honey = gold.clone().multiplyScalar(0.77);
  const ear = mix('#9a4209', 0.55);
  const pale = mix('#ffe4aa', 0.63);
  const cream = mix('#fff2d7', 0.82);
  const ink = new THREE.Color('#241619');
  const body = blocks(),
    box = body.add;
  // Seated pose with a light bib and broad front paws.
  box(gold, 0, 9, -2, 11.8, 13, 13, 2.8);
  box(pale, 0, 10, 3.7, 9, 9, 3, 1.45);
  for (const s of [-1, 1]) {
    box(honey, s * 5.2, 4.7, -4.3, 5.4, 8, 9, 2.3);
    box(pale, s * 5.5, 1.5, -1.4, 4.6, 3, 7, 1);
    box(gold, s * 3.4, 5.7, 3.5, 4.1, 9, 4.6, 1);
    box(pale, s * 3.4, 1.65, 5, 5, 3.3, 6.1, 1);
  }
  box(gold, 0, 19.6, 1, 14.4, 12.4, 11.8, 3.1);
  for (const s of [-1, 1]) {
    box(ear, s * 7.8, 19.1, 2, 4.4, 10.3, 6.7, 1.65, s * 0.14);
    box(pale, s * 3.3, 22.45, 6.88, 2.5, 0.65, 0.48, 0.24, s * 0.08);
  }
  // Open smile under the two halves of the muzzle.
  box(ink, 0, 15.7, 8, 5.95, 2.9, 3.4, 1.5);
  box(new THREE.Color('#ff7585'), 0, 14.42, 9.48, 2.88, 2.32, 1.45, 0.69);
  for (const s of [-1, 1]) box(cream, s * 1.76, 17.52, 8, 4.1, 3.72, 4.6, 1.52, s * 0.075);
  box(ink, 0, 18.66, 10.5, 3.2, 2.32, 1.65, 0.69);
  const eyes = [-1, 1].map((s) => {
    const eye = blocks();
    eye.add(ink, 0, 0, 0, 2.38, 2.52, 0.95, 0.47);
    eye.add(new THREE.Color('#fffdf6'), -0.4, 0.52, 0.5, 0.74, 0.74, 0.23, 0.1);
    const m = eye.mesh();
    m.position.set(s * 3.42 * unit, 20.34 * unit, 6.99 * unit);
    return m;
  });
  const plume = blocks();
  plume.add(gold, 4.2, 1, 0, 10.2, 3.35, 3.8, 1.4, 0.32);
  plume.add(gold, 9.18, 4, 0, 3.02, 6.45, 3.35, 1.35, -0.46);
  const tail = plume.mesh();
  tail.name = 'golden-tail';
  tail.position.set(2 * unit, 3 * unit, -6 * unit);
  return { parts: [body.mesh(), tail], eyeMeshes: eyes, voxel: true };
}

// Keep the same front-facing pose without WebGL.
export function goldenIcon(color) {
  const coat = '#' + new THREE.Color(color).getHexString();
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-16 0 32 32" fill="${coat}">
 <path stroke="${coat}" stroke-width="3" stroke-linecap="round" d="M5 25L11 23L13 19"/>
 <rect x="-7" y="12" width="14" height="15" rx="3"/>
 <rect x="-4" y="15" width="8" height="9" rx="2" fill="#ffe0a9"/>
 <rect x="-8" y="2" width="16" height="14" rx="3"/>
 ${[-1, 1]
   .map(
     (s) => `<g transform="scale(${s} 1)"><rect x="6" y="4" width="5" height="11" rx="2" fill="#c4782c"/>
 <rect x="2" y="7" width="2.6" height="3" rx=".7" fill="#25191a"/>
 <rect x="2" y="19" width="4" height="9" rx="1"/>
 <rect x="1" y="26" width="6" height="4" rx="1" fill="#ffe0a9"/></g>`
   )
   .join('')}
 <rect x="-3" y="12" width="6" height="4" rx="1" fill="#25191a"/>
 <rect x="-1.5" y="14" width="3" height="3" rx="1" fill="#ff7585"/>
 <rect x="-4" y="10" width="8" height="4" rx="1.5" fill="#fff0d0"/>
 <rect x="-1.6" y="9.5" width="3.2" height="2.5" rx=".6" fill="#25191a"/></svg>`;
  return 'data:image/svg+xml,' + encodeURIComponent(svg);
}
