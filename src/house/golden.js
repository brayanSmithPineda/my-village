import * as THREE from 'three';
import { G, mat, shadowy } from './furniture.js';

// Front faces +Z. Keep the eyes and tail as direct children for village animation.
export function goldenRetriever(coat) {
  const mix = (hex, amount) => '#' + new THREE.Color(coat).lerp(new THREE.Color(hex), amount).getHexString();
  const ear = mix('#8f360e', 0.53);
  const ruff = mix('#fff0bc', 0.64);
  const cream = mix('#fff5d7', 0.84);
  const black = '#271919';
  const sphere = new THREE.SphereGeometry(1, 20, 16);
  function oval(color, x, y, z, w, h, d, roll = 0, outline = false) {
    const m = shadowy(new THREE.Mesh(sphere, mat(color)));
    m.position.set(x, y, z);
    m.scale.set(w, h, d);
    m.rotation.z = roll;
    m.userData.noOutline = !outline;
    return m;
  }

  // Vary the breadth of each ear along its length, rounding out the hanging tips.
  function floppyEar(side) {
    const geo = sphere.clone();
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i);
      p.setXYZ(
        i,
        side * (-0.046 * y - 0.022 * y * y) + p.getX(i) * (0.091 - 0.023 * y),
        0.184 * y,
        0.099 * p.getZ(i) - 0.018 * y
      );
    }
    geo.computeVertexNormals();
    const m = shadowy(new THREE.Mesh(geo, mat(ear)));
    m.position.set(side * 0.257, 0.506, 0.061);
    return m;
  }
  const parts = [
    oval(coat, 0, 0.205, -0.064, 0.191, 0.195, 0.203, 0, true),
    oval(ruff, 0, 0.211, 0.094, 0.148, 0.139, 0.068),
    oval('#158a91', 0, 0.307, 0.005, 0.194, 0.054, 0.183),
    oval('#ffae1b', 0, 0.264, 0.189, 0.041, 0.044, 0.017),
    oval('#fff1a2', -0.009, 0.277, 0.205, 0.016, 0.014, 0.005),
    oval(coat, 0, 0.535, 0.008, 0.267, 0.231, 0.221, 0, true),
    oval(coat, 0, 0.46, 0.063, 0.247, 0.152, 0.179),
    oval(coat, -0.041, 0.736, 0.017, 0.044, 0.065, 0.052, 0.72),
    oval(coat, 0.018, 0.739, 0.017, 0.036, 0.048, 0.041, 0.51),
    oval(black, 0, 0.407, 0.251, 0.091, 0.061, 0.034),
    oval('#fa7380', 0, 0.373, 0.281, 0.046, 0.046, 0.022),
    oval('#b73e4c', 0, 0.389, 0.302, 0.004, 0.017, 0.003),
  ];
  const eyeMeshes = [];
  for (const s of [-1, 1]) {
    parts.push(
      oval(coat, s * 0.166, 0.113, -0.094, 0.096, 0.106, 0.127, 0, true),
      oval(coat, s * 0.106, 0.136, 0.114, 0.071, 0.113, 0.075, -s * 0.11),
      oval(ruff, s * 0.111, 0.056, 0.158, 0.082, 0.056, 0.098, 0, true),
      oval(ruff, s * 0.137, 0.233, 0.078, 0.045, 0.09, 0.046, s * 0.57),
      floppyEar(s),
      oval(cream, s * 0.049, 0.449, 0.239, 0.083, 0.057, 0.065, s * 0.12),
      oval(ruff, s * 0.126, 0.605, 0.197, 0.038, 0.014, 0.012, -s * 0.23)
    );
    const eye = G(
      oval(black, 0, 0, 0, 0.036, 0.041, 0.022),
      oval('#fff9e9', -0.009, 0.012, 0.021, 0.011, 0.011, 0.005)
    );
    eye.position.set(s * 0.122, 0.537, 0.21);
    eyeMeshes.push(eye);
  }
  parts.push(
    oval(black, 0, 0.495, 0.305, 0.051, 0.036, 0.024),
    oval('#85625a', -0.012, 0.511, 0.325, 0.018, 0.006, 0.004)
  );
  const tail = G(
    oval(coat, 0.098, 0.004, 0, 0.124, 0.05, 0.051, 0.19),
    oval(coat, 0.235, 0.075, 0, 0.153, 0.068, 0.065, 0.74),
    oval(ruff, 0.313, 0.155, 0, 0.093, 0.046, 0.045, 0.94),
    oval(ruff, 0.23, 0.026, 0, 0.094, 0.035, 0.035, 0.48),
    oval(ruff, 0.289, 0.064, 0, 0.085, 0.032, 0.036, 0.55),
    oval(ruff, 0.332, 0.11, 0, 0.061, 0.025, 0.029, 0.55)
  );
  tail.name = 'golden-tail';
  tail.position.set(0.103, 0.121, -0.19);
  parts.push(tail);
  return { parts, eyeMeshes };
}

// The picker is also available on devices that cannot start WebGL.
export function goldenIcon(color) {
  const fur = '#' + new THREE.Color(color).getHexString();
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" fill="${fur}" stroke="#563421" stroke-width="2">
    <path d="M61 76 Q88 74 90 50 Q102 83 62 84Z"/>
    <ellipse cx="48" cy="70" rx="22" ry="20"/>
    <ellipse cx="48" cy="73" rx="13" ry="16" fill="#ffe6b6" stroke="none"/>
    <ellipse cx="37" cy="85" rx="10" ry="7"/><ellipse cx="59" cy="85" rx="10" ry="7"/>
    <path stroke="#128893" stroke-width="6" d="M29 58 Q48 67 67 58"/>
    <circle cx="48" cy="65" r="4" fill="#ffb931"/>
    <ellipse cx="48" cy="35" rx="29" ry="26"/>
    <path fill="#bf702a" d="M25 19 Q10 16 8 45 Q11 62 23 53Z M71 19 Q86 16 88 45 Q85 62 73 53Z"/>
    <g fill="#241816" stroke="none"><circle cx="35" cy="35" r="4"/><circle cx="61" cy="35" r="4"/>
    <ellipse cx="48" cy="50" rx="10" ry="7"/><ellipse cx="48" cy="55" rx="5" ry="6" fill="#ff7681"/>
    <ellipse cx="48" cy="45" rx="14" ry="7" fill="#fff1d3"/><ellipse cx="48" cy="42" rx="6" ry="4"/></g>
  </svg>`;
  return 'data:image/svg+xml,' + encodeURIComponent(svg);
}
