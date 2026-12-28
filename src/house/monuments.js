import { B, C, G, S } from './furniture.js';
import { renderThumb } from './models.js';

const gold = '#ffb848',
  sand = '#ffdea6',
  blue = '#315482',
  teal = '#279c9b',
  rose = '#c84456',
  stone = '#8189a1';
export function monument(type, stage) {
  const m = G(C(1.78, 1.9, 0.24, stone, 0, 0, 0, {}, 12), C(1.68, 1.78, 0.1, sand, 0, 0.24, 0, {}, 12));
  const box = (x, y, z, w, h, d, c) => m.add(B(w, h, d, c, x, y + 0.34, z));
  const roof = (x, y, z, r, h, c, n = 8) => m.add(C(0, r, h, c, x, y + 0.34, z, {}, n));
  if (!stage) {
    for (const x of [-1, 1]) for (const z of [-0.8, 0.8]) box(x, 0, z, 0.14, 0.55, 0.14, blue);
    box(0, 0, 0, 0.12, 1.38, 0.12, blue);
    box(0.4, 0.84, 0, 0.82, 0.55, 0.1, gold);
    return m;
  }
  if (type === 'tree') {
    m.add(C(0.19, 0.41, stage * 0.53, '#8f5132', 0, 0.34, 0));
    for (let i = 0; i < stage * 2; i++) {
      const a = i * 2.4;
      m.add(
        S(0.64, i % 2 ? '#53ba80' : '#258479', 0.68 * Math.cos(a), stage * 0.42 + 0.15 + i * 0.07, 0.68 * Math.sin(a))
      );
    }
    if (stage === 4) m.add(S(0.86, '#96cd51', 0, 2.22, 0));
  } else if (type === 'stadium') {
    box(0, 0, 0, 2.35, 0.12, 1.6, '#359566');
    box(0, 0.12, 0, 0.045, 0.02, 1.55, '#ffffff');
    for (let i = 0; i < stage * 5; i++) {
      const a = (i * Math.PI) / 10;
      const block = B(
        0.49,
        0.66 - 0.26 * Math.cos(a),
        0.38,
        i % 2 ? teal : blue,
        1.48 * Math.sin(a),
        0.34,
        1.16 * Math.cos(a)
      );
      block.rotation.y = a;
      m.add(block);
    }
  } else if (type === 'airport') {
    box(0, 0, 0, 1, 0.12, 3, blue);
    for (let i = -2; i <= 2; i++) box(0, 0.12, i * 0.53, 0.05, 0.02, 0.25, sand);
    if (stage >= 2) {
      box(-1, 0, -0.42, 0.53, 1.44, 0.53, sand);
      box(-1, 1.44, -0.42, 0.84, 0.48, 0.84, teal);
      roof(-1, 1.92, -0.42, 0.65, 0.29, rose, 4);
    }
    if (stage >= 3) {
      box(0.23, 0.34, 0, 0.28, 0.26, 2.12, '#fffaf2');
      box(0.23, 0.38, 0, 2.36, 0.12, 0.48, '#e3ecfa');
      box(0.23, 0.6, -0.85, 0.12, 0.45, 0.36, rose);
    }
  } else if (type === 'tower') {
    for (let j = 0; j < stage * 2; j++) {
      const w = 1.64 - j * 0.09;
      box(0, j * 0.46, 0, w, 0.46, w, blue);
      box(0, j * 0.46 + 0.11, 0, w + 0.04, 0.22, w + 0.04, teal);
    }
    if (stage === 4) box(0, 3.68, 0, 0.09, 0.75, 0.09, gold);
  } else if (type === 'castle') {
    box(0, 0, 0, 2.12, 0.65 + stage * 0.23, 1.45, sand);
    for (const x of [-1, 1])
      for (const z of [-0.67, 0.67]) {
        const h = 0.86 + stage * 0.32;
        m.add(C(0.4, 0.45, h, '#c5c4da', x, 0.34, z));
        if (stage >= 3) roof(x, h, z, 0.56, 0.92, blue);
      }
    if (stage >= 2) box(0, 0, 0.75, 0.59, 1, 0.1, blue);
  } else if (type === 'theater') {
    m.add(C(1.5, 1.55, 0.34, rose, 0, 0.34, 0, {}, 12));
    if (stage >= 2) {
      m.add(C(1.36, 1.36, 1.4, sand, 0, 0.68, 0, {}, 12));
      for (const x of [-0.82, 0, 0.82]) box(x, 0.34, x === 0 ? 1.34 : 1.08, 0.43, 1.1, 0.15, blue);
    }
    if (stage >= 3) {
      m.add(C(1.5, 1.54, 0.23, gold, 0, 2.08, 0, {}, 12));
      roof(0, 1.97, 0, 1.5, 0.82, rose, 12);
    }
    if (stage === 4) {
      box(0, 1.2, 1.44, 1.95, 0.46, 0.35, rose);
      for (let i = -3; i <= 3; i++) m.add(S(0.1, gold, i * 0.25, 1.77, 1.64));
    }
  } else {
    const color = teal;
    box(0, 0, 0, 2.55, 0.27, 1.86, color);
    if (stage >= 2) {
      box(0, 0.27, -0.26, 2, 1.35, 1.05, blue);
      for (const x of [-1, -0.36, 0.36, 1]) m.add(C(0.13, 0.16, 1.42, sand, x, 0.61, 0.7));
    }
    if (stage >= 3) {
      box(0, 1.65, 0, 2.62, 0.23, 1.9, sand);
      const gable = C(0, 1.95, 0.94, color, 0, 2.22, 0, {}, 4);
      gable.rotation.y = Math.PI / 4;
      gable.scale.z = 0.76;
      m.add(gable);
    }
    if (stage === 4) m.add(S(0.24, gold, 0, 2.59, 0));
  }
  if (stage === 4)
    for (let i = 0; i < 10; i++) m.add(S(0.1, gold, 1.63 * Math.sin(i * 0.628), 0.35, 1.63 * Math.cos(i * 0.628)));
  return m;
}
export const goalThumb = (type, stage = 4, pixels = 256) => renderThumb('goal:' + type + stage, () => monument(type, stage), 3.25, pixels);
