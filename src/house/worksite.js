import * as T from 'three';
import { B, C, S, G, rot } from './furniture.js';
import { siteKind } from '../workshop';

const oak = '#81442c',
  pine = '#d68c45',
  light = '#f7c779',
  steel = '#536172',
  clay = '#b56742';
const many = (n, make) => Array.from({ length: n }, (_, i) => make(i));
const sides = [-1, 1];

// Everything on the base is owned and disposed by the village terrain.
export function dressSite(base, id, step, level) {
  const kind = siteKind(id),
    green = kind === 'garden',
    wet = kind === 'pond';
  const add = (at, ...parts) => {
    if (at > step) return;
    for (const part of parts) {
      part.userData.placedAt = at;
      base.add(part);
    }
  };
  if (!level) {
    add(0, B(1.95, 0.045, 1.75, green ? '#815632' : '#b6865b'));
    if (step < 5)
      for (const x of sides)
        for (const z of sides) {
          add(
            0,
            B(0.065, 0.38, 0.065, oak, x * 0.91, 0, z * 0.81),
            B(0.09, 0.07, 0.09, '#ffaf30', x * 0.91, 0.34, z * 0.81),
          );
        }
    if (green) {
      for (let j = 0; j < 3; j++) add(2 + j, B(0.45, 0.085, 1.48, '#553529', (j - 1) * 0.55, 0.04));
    } else if (wet) {
      for (let j = 0; j < 12; j++) {
        const a = (j * Math.PI) / 6;
        add(
          2 + Math.floor(j / 2),
          rot(B(0.45, 0.18, 0.17, j % 2 ? '#b8aca1' : '#d5cabc', 0.92 * Math.sin(a), 0.04, 0.92 * Math.cos(a)), 0, a),
        );
      }
      if (step < 13) add(5, C(0.78, 0.78, 0.03, '#6e625b', 0, step < 9 ? 0.06 : 0.2));
    } else {
      for (let j = 0; j < 5; j++)
        for (const side of sides) {
          add(2 + Math.floor(j / 2), B(0.37, 0.15, 0.23, j % 2 ? '#ad9483' : '#c6af92', (j - 2) * 0.38, 0.045, side * 0.73));
        }
      if (kind === 'house' && step >= 8 && step < 13) {
        for (const side of sides) {
          add(8, B(1.8, 0.13, 0.12, pine, 0, 1.15, side * 0.65));
          if (step < 9) add(8, rot(B(0.08, 1.89, 0.09, pine, 0, 0.04, side * 0.68), 0, 0, side * 0.99));
        }
      }
    }
  }
  if (step < 8 || level) {
    // The supply stacks shrink as the posts go up.
    for (let j = 0; j < Math.max(1, 4 - Math.floor(step / 2)); j++)
      add(0, B(0.88, 0.105, 0.17, j % 2 ? pine : light, -0.45, 0.05 + j * 0.106, 0.97));
    for (let j = 0; j < (step < 4 ? 5 : 2); j++)
      add(0, B(0.24, 0.12, 0.21, clay, -1.04, 0.02 + 0.123 * Math.floor(j / 2), 0.31 * (j % 2)));
  }
  if (step < 3 && !level) {
    for (let j = 0; j < 3; j++) add(1, B(0.84, 0.07, 0.16, light, -0.3, 0.05, -0.37 + j * 0.23));
  }
  if (!green && !wet && step >= 4) {
    const height = ['bike', 'safe'].includes(id) ? 2.46 : 1.64;
    // Narrow scaffold along one side leaves the front of the building visible.
    for (const z of sides) for (const x of [-1.18, -0.91]) add(4, B(0.075, height, 0.075, oak, x, 0, z * 0.68));
    for (let i = 0; i < 2; i++) add(5, B(0.42, 0.08, 1.62, pine, -1.045, height * (i ? 0.87 : 0.44)));
    for (const z of sides) add(6, B(0.075, 0.21, 0.075, light, -1.18, height, z * 0.68));
    const ladder = G();
    for (const side of sides) ladder.add(B(0.044, 1.49, 0.055, pine, side * 0.17));
    for (let i = 0; i < 6; i++) ladder.add(B(0.36, 0.05, 0.05, light, 0, 0.11 + i * 0.23));
    ladder.rotation.x = -0.29;
    ladder.position.set(-0.99, 0.04, 1.15);
    add(7, ladder);
  }
  if (step >= 17) {
    add(
      17,
      C(0.16, 0.14, 0.26, '#ede0c2', -0.67, 0.04, 1.06),
      C(0.14, 0.14, 0.022, green ? '#4aab6b' : '#4196bc', -0.67, 0.3, 1.06),
    );
  }
  if (level) {
    for (let i = 0; i < 4; i++) add(3 + i * 4, B(0.32, 0.11, 0.25, '#e7c287', -0.52 + i * 0.36, 0.04, 1.35));
  }
  const box = G(
    B(0.46, 0.23, 0.27, '#bb432e'),
    B(0.48, 0.048, 0.3, '#ffb33b', 0, 0.21),
    B(0.19, 0.062, 0.06, steel, 0, 0.25),
    B(0.066, 0.075, 0.03, '#fff9d2', 0, 0.15, 0.15),
  );
  box.position.set(0.81, 0.05, id === 'chair' ? 1.4 : 0.98);
  add(0, box);
  const arrivals = [];
  base.traverseVisible((part) => {
    if (part.userData.placedAt === step) arrivals.push({ part, y: part.position.y });
  });
  return { kind, arrivals, upgrade: level > 0 };
}

// Tools face the current work surface. Only the active plot gets an animated crew.
export function siteCrew(land, site) {
  if (!site) return;
  const { kind, id, step, scale, side, arrivals, upgrade } = site;
  const garden = kind === 'garden',
    pond = kind === 'pond';
  const job = upgrade
    ? 'paint'
    : step < 2
      ? 'dig'
      : garden
        ? step < 9
          ? 'dig'
          : 'water'
        : pond
          ? step < 5
            ? 'dig'
            : step >= 13
              ? 'water'
              : 'lay'
          : id === 'chair' && step >= 16
            ? 'wheel'
            : id === 'studyDesk' && step >= 15
              ? 'scope'
              : id === 'cabinet' && step >= 17
                ? 'stock'
                : kind === 'tower' && step >= 10
                  ? 'wrench'
                  : step < 5
                    ? 'lay'
                    : step >= 17
                      ? 'paint'
                      : 'hammer';
  const tools = {
    hammer: () =>
      G(B(0.075, 0.56, 0.075, pine), B(0.34, 0.18, 0.18, steel, 0, 0.46), B(0.08, 0.2, 0.2, '#b4c4cd', 0.15, 0.45)),
    dig: () =>
      G(B(0.06, 0.74, 0.06, pine, 0, -0.51), B(0.09, 0.29, 0.24, steel, 0, -0.71), B(0.09, 0.06, 0.24, oak, 0, 0.21)),
    water: () =>
      G(C(0.16, 0.16, 0.28, '#3897b9'), B(0.31, 0.06, 0.08, '#6fc2cd', 0.21, 0.16), B(0.08, 0.24, 0.1, steel, -0.2, 0.1)),
    paint: () => G(B(0.055, 0.54, 0.055, pine), B(0.13, 0.17, 0.24, '#4dbec6', 0, 0.47)),
    lay: () => G(B(0.34, 0.19, 0.28, '#b8997e')),
    wheel: () => G(B(0.39, 0.14, 0.22, pine), B(0.085, 0.35, 0.1, oak, 0, -0.27)),
    scope: () => G(rot(C(0.12, 0.15, 0.54, steel), 0, 0, Math.PI / 2), S(0.11, '#72ccfe', 0.24, 0.16)),
    stock: () => G(B(0.43, 0.22, 0.32, pine), S(0.11, '#ff643c', -0.1, 0.19), S(0.11, '#bfdb55', 0.11, 0.19)),
    wrench: () => G(B(0.07, 0.55, 0.07, steel), ...sides.map((s) => B(0.07, 0.16, 0.08, '#b3c2c5', s * 0.08, 0.48))),
  };
  const tool = tools[job]();
  const load = garden
    ? G(C(0.16, 0.12, 0.22, clay), S(0.15, '#6caf42', 0, 0.21))
    : pond || job === 'lay'
      ? G(B(0.4, 0.2, 0.24, '#b99980'))
      : G(
          ...many(3, (i) =>
            rot(
              C(0.078, 0.078, 0.91, i === 2 ? light : pine, i === 2 ? 0 : i * 0.16 - 0.08, i === 2 ? 0.15 : 0),
              Math.PI / 2,
            ),
          ),
        );
  const dust = many(8, (i) => S(0.04, job === 'water' ? '#60dafa' : i % 2 ? '#ffcc76' : '#f6e3c1'));
  const rig = G(load, tool, ...dust);
  land.add(rig);
  return (pet, t, dt, working) => {
    rig.visible = working;
    if (!working) return;
    if (site.snap !== undefined) {
      site.snap = Math.min(0.64, site.snap + dt);
      const u = site.snap / 0.64;
      for (const { part, y } of arrivals)
        part.position.y = y + 0.58 * (1 - u) ** 3 + 0.07 * Math.abs(Math.sin(u * Math.PI * 2)) * (1 - u);
      if (u === 1) site.snap = undefined;
    }
    const cycle = t % 14;
    const walk = T.MathUtils.smoothstep(cycle, 3, 6) - T.MathUtils.smoothstep(cycle, 10, 13);
    const moving = (cycle > 3 && cycle < 6) || (cycle > 10 && cycle < 13);
    const angle = site.back ? -0.48 + walk * 0.98 : 0.18 + walk * 1.16;
    const radius = 1.43 * scale + 0.14;
    const dx = side * Math.cos(angle) * radius,
      dz = Math.sin(angle) * radius;
    pet.position.set(site.x + dx, 0.24 + (moving ? 0.11 : 0.027) * Math.abs(Math.sin(t * 6)), site.z + dz);
    pet.rotation.y = Math.atan2(-dx, 0.9 - dz * 0.2);
    pet.rotation.x = -0.12 + 0.13 * Math.sin(t * 6);
    rig.position.copy(pet.position);
    rig.rotation.y = Math.atan2(dz, -dx);
    load.visible = moving;
    load.position.set(0.45, 0.46, 0);
    tool.visible = !moving;
    const u = (t * 1.12) % 1;
    const strike = Math.sin(Math.PI * u) ** 4;
    const reach = scale * 0.48 + 0.12;
    tool.position.set(reach, 0.58, 0.16);
    if (job === 'hammer' || job === 'paint' || job === 'wrench') {
      tool.rotation.z = 0.35 - strike * 1.84;
      tool.position.y += Math.min(0.53, step * 0.032);
    } else if (job === 'dig') {
      tool.rotation.z = 0.58 * strike;
      tool.position.y = 0.87 - 0.21 * strike;
    } else if (job === 'water') {
      tool.rotation.z = -0.62 * strike;
    } else {
      tool.position.x += strike * 0.32;
      tool.position.y += strike * (job === 'lay' ? -0.45 : job === 'scope' ? 0.77 : 0.32);
      tool.rotation.z = job === 'wheel' ? t : 0;
    }
    dust.forEach((part, i) => {
      const v = (u + 0.5 + i * 0.024) % 1;
      part.visible = !moving && v < 0.52;
      const water = job === 'water';
      part.position.set(
        reach + (water ? 0.36 : 0.22) + v * 0.36,
        water ? 0.49 - v * v * 2 : 0.17 + v * (2.75 + i * 0.08) - 5 * v * v,
        0.16 + Math.cos(i * 4) * v * 0.67,
      );
      part.scale.setScalar(1 - v * 1.65);
    });
    return moving ? 'carry' : job;
  };
}
