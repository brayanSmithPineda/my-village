import { monument } from './monuments.js';
import * as T from 'three';
import { B, C, G, S, mat, rot } from './furniture.js';

export const territories = [
  [7, 'Riverside'],
  [14, 'Wildflower meadow'],
  [30, 'Mountain trail'],
  [60, 'Waterfall'],
  [100, 'Shell beach'],
  [365, 'Full island'],
];
const tau = Math.PI * 2,
  wood = '#965538',
  cream = '#fff2cf';
const many = (n, f) => Array.from({ length: n }, (_, i) => f(i));
function shelf(w, d, y, h, color, round = 0.5) {
  const curve = (a) => Math.sign(a) * Math.abs(a) ** round;
  const shape = new T.Shape(
    many(96, (i) => {
      const a = (tau * i) / 96,
        r = 1 + 0.037 * Math.sin(7 * a) + 0.021 * Math.cos(13 * a);
      return new T.Vector2(w * r * curve(Math.cos(a)), d * r * curve(Math.sin(a)));
    }),
  );
  const mesh = new T.Mesh(new T.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false }).rotateX(-Math.PI / 2), mat(color));
  mesh.position.y = y - h;
  mesh.receiveShadow = true;
  return mesh;
}
function critter(deer) {
  const fur = deer ? '#c97b43' : '#eee2cb';
  const body = G(S(0.26, fur, 0, 0.03, 0), S(0.19, fur, 0, 0.25, 0.19), S(0.1, cream, 0, 0.2, -0.25));
  for (const s of [-1, 1]) {
    const ear = S(0.067, fur, s * 0.094, 0.56, 0.19);
    ear.scale.y = deer ? 1.4 : 2.8;
    ear.rotation.z = -s * 0.21;
    body.add(ear, S(0.029, '#231d20', s * 0.09, 0.45, 0.35));
    if (deer) {
      body.add(
        B(0.034, 0.28, 0.04, wood, s * 0.15, 0.59, 0.15),
        rot(B(0.03, 0.17, 0.03, wood, s * 0.19, 0.68, 0.15), 0, 0, -s * 0.6),
      );
      for (const z of [-0.12, 0.14]) body.add(C(0.05, 0.03, 0.26, fur, s * 0.13, -0.16, z));
    }
  }
  if (deer) body.scale.setScalar(1.65);
  return body;
}
export function landscape(v, ground) {
  const days = v.showcase ? 365 : (v.growth?.days ?? 0),
    awards = v.achievements ?? [];
  const land = G(shelf(11.93, 10.65, -0.28, 1.06, '#805645', 0.34), shelf(12.12, 10.83, 0.01, 0.31, ground, 0.34));
  const add = (o, x, y, z) => {
    land.add(o);
    o.position.set(x, y + o.position.y, z);
    return o;
  };
  const isle = (x, z, w, d, c = ground) => {
    add(shelf(w, d, 0, 1.02, '#967152', 0.75), x, -0.26, z);
    add(shelf(w + 0.05, d + 0.05, 0, 0.3, c, 0.75), x, 0.04, z);
  };
  function bridge(x, z, angle = 0) {
    const group = add(G(), x, 0.06, z);
    group.rotation.y = angle;
    for (let i = -5; i <= 5; i++) group.add(B(1.6, 0.13, 0.39, i % 2 ? wood : '#ce9059', 0, 0.22 - 0.008 * i * i, i * 0.41));
    for (const side of [-1, 1])
      for (const end of [-1, 1]) group.add(C(0.09, 0.1, 0.94, wood, side * 0.72, -0.12, end * 1.74));
  }
  const ripples = [],
    spray = [];
  if (days >= 7) {
    add(shelf(11.1, 2.8, 0, 0.62, '#359fb8'), 0, -0.3, -11.96);
    isle(0, -15.2, 10.1, 2.36);
    bridge(0, -11.84);
    for (let i = 0; i < 23; i++)
      ripples.push(
        B(0.22 + 0.48 * Math.abs(Math.sin(i)), 0.022, 0.08, '#a4f3ed', 0, -0.292, -11.82 + 0.73 * Math.sin(i * 4)),
      );
    land.add(...ripples);
    for (let i = 0; i < 10; i++)
      land.add(C(0.03, 0.66, 1.3 + (i % 3) * 0.48, '#318260', i * 1.84 - 8.4, 0.04, -15.9, {}, 7));
  }
  if (days >= 14) {
    isle(-16.2, 0, 3.65, 6.8, v.snow ? ground : '#a0c661');
    bridge(-12.43, 0, Math.PI / 2);
    for (let i = 0; i < 42; i++) {
      const x = -16.4 + Math.cos(i * 4.1) * (1 + (i % 3) * 0.55),
        z = 4.75 * Math.sin(i * 1.73);
      land.add(C(0.028, 0.041, 0.34, '#44774c', x, 0.04, z), S(0.14, ['#ff8fbf', cream, '#ffbf39'][i % 3], x, 0.32, z));
    }
  }
  if (days >= 30) {
    isle(11, -14, 6, 4);
    for (const [x, h] of [
      [9, 4],
      [12, 6],
      [14, 3.5],
    ])
      land.add(
        C(0, 2.74, h, '#737888', x, 0.05, -14.9, {}, 7),
        C(0, 1.04, h * 0.38, '#fffafa', x, 0.05 + h * 0.62, -14.9, {}, 7),
      );
    for (let i = 0; i < 16; i++) land.add(C(0.36, 0.36, 0.08, '#d9bc92', 5 + i * 0.64, 0.04, -12.4 + 0.57 * Math.cos(i)));
  }
  if (days >= 60) {
    land.add(B(1.85, 3.54, 0.39, '#53bbe3', 8, -0.28, -12.44), B(1.84, 0.16, 1.9, '#67cbe1', 8, 3.12, -13.27));
    for (let i = 0; i < 16; i++) spray.push(B(0.077, 0.52, 0.06, '#c0f8ff', 7.19 + i * 0.108, 0, -12.22));
    land.add(...spray);
    for (let i = 0; i < 8; i++) land.add(S(0.27, cream, 7.07 + i * 0.25, -0.39, -12 + 0.15 * Math.sin(i)));
  }
  if (days >= 100) {
    isle(15.8, 1, 4.2, 7, '#efc383');
    bridge(12.1, 1, Math.PI / 2);
    for (const z of [-2, 4]) {
      land.add(C(0.15, 0.26, 2.5, wood, 15, 0, z));
      for (let i = 0; i < 6; i++) {
        const leaf = S(0.32, '#388054', 15 + Math.sin(i * 1.047) * 0.88, 2.15, z + Math.cos(i * 1.047) * 0.88);
        leaf.scale.set(1, 0.6, 3.7);
        leaf.rotation.y = i * 1.047;
        land.add(leaf);
      }
    }
    for (let i = 0; i < 10; i++)
      land.add(C(0.05, 0.19, 0.15, i % 2 ? cream : '#ed9476', 18 + Math.sin(i) * 0.4, 0.05, -2 + i * 0.6, {}, 6));
  }
  if (days >= 365) {
    land.add(shelf(22.6, 20.2, -0.53, 0.96, '#2886a7', 0.66), shelf(21.8, 19.5, -0.47, 0.09, '#4bc0c9', 0.66));
    isle(0, 13.8, 8, 3.14, '#ffe0a3');
    bridge(0, 10.81);
    land.add(
      C(0.64, 1.07, 4, '#eb6546', 3, 0, 14),
      C(0.73, 0.86, 1, cream, 3, 2, 14),
      C(0.65, 0.65, 1, '#ffdc77', 3, 4, 14, { e: '#ffe7ab' }),
      C(0, 1, 0.77, '#803536', 3, 5, 14),
    );
  }
  const blossoms = awards.filter((a) => a.kind === 'personal').length;
  if (blossoms) {
    isle(-9, 12.3, 3.5, 2.73);
    bridge(-8, 10.1);
    land.add(C(0.18, 0.32, 2, wood, -9, 0, 12), S(1.28, '#ef88ae', -9, 1.37, 12), S(0.88, '#ffbbcf', -10, 1.36, 12));
    for (let i = 0; i < Math.min(24, blossoms); i++)
      land.add(S(0.18, '#ffdae6', -9 + 1.7 * Math.cos(i * 2.4), 0.04, 12 + 1.7 * Math.sin(i * 2.4)));
  }
  for (const [kind, side] of [
    ['course', -1],
    ['project', 1],
  ]) {
    const n = awards.filter((a) => a.kind === kind).length;
    if (!n) continue;
    const x = side * 8.9,
      z = 6.34;
    land.add(C(0.76, 0.94, 0.35, '#57556c', x, 0, z), C(0.48, 0.65, 0.46, '#e6d6b5', x, 0.35, z));
    if (side === 1) land.add(C(0.15, 0.28, 0.48, '#eb8c24', x, 0.81, z), C(0.69, 0.21, 0.83, '#ffbf26', x, 1.28, z));
    else land.add(C(0.34, 0.5, 1.35, '#afbcca', x, 0.81, z, {}, 5), C(0, 0.41, 0.61, '#89dcee', x, 2.16, z, {}, 5));
    for (let i = 0; i < Math.min(n, 12); i++)
      land.add(S(0.095, '#ffdb58', x + 0.71 * Math.sin(i * 0.524), 0.36, z + 0.71 * Math.cos(i * 0.524)));
  }
  const goalSites = (v.goalSites ?? []).map(({id,type,stage},i) => {
    const x = [1.8, 6.9, -3.3][i], z = days >= 365 ? 19.8 : 14.5;
    isle(x,z,2.38,2.35);
    bridge(x,z-3.54);
    const model = add(monument(type,stage),x,.04,z);
    model.userData.goalId = id;
    return model;
  });
  const rabbit = add(critter(false), 0, 0, 0),
    deer = add(critter(true), 0, 0, 0);
  const birds = many(3, () =>
    add(G(B(0.43, 0.055, 0.13, '#494555', -0.2, 0, 0), B(0.43, 0.055, 0.13, '#494555', 0.2, 0, 0)), 0, 0, 0),
  );
  const clouds = many(2, () => G(S(1.25, '#f9fbff'), S(0.92, '#fffdf8', 1.13, 0, 0), S(0.8, '#fffdf8', -1.13, 0, 0)));
  for (const cloud of clouds) {
    cloud.scale.set(1.65, 0.55, 1);
    land.add(cloud);
  }
  if (!v.snow) {
    const grass = new T.InstancedMesh(new T.ConeGeometry(0.063, 0.34, 3), mat('#548539'), 264),
      o = new T.Object3D();
    for (let i = 0; i < 264; i++) {
      o.position.set((i % 2 ? 1 : -1) * (3.8 + 1.68 * Math.sin(i * 74)), 0.13, 4.75 * Math.cos(i * 65));
      o.rotation.z = Math.sin(i) * 0.55;
      o.updateMatrix();
      grass.setMatrixAt(i, o.matrix);
    }
    land.add(grass);
  }
  return {
    land,
    days,
    goalSites,
    span: days >= 365 ? 51 : days >= 14 ? 45 : goalSites.length ? 37 : days >= 7 || blossoms ? 35 : 30,
    tick(t) {
      ripples.forEach((o, i) => (o.position.x = ((i * 3.17 + t * 1.63) % 17) - 8.5));
      spray.forEach((o, i) => (o.position.y = 2.96 - ((i * 0.83 + t * 4.6) % 3)));
      rabbit.position.set(-4.66 + 1.17 * Math.sin(t * 0.74), 0.04 + 0.32 * Math.max(0, Math.sin(t * 5)), 4.16);
      deer.position.set(days >= 14 ? -16.8 : 6.52, 0.32, days >= 14 ? 2 * Math.sin(t * 0.32) : -7.36 + 0.48 * Math.cos(t));
      deer.rotation.y = Math.sin(t * 0.4) * 0.75;
      birds.forEach((b, i) => {
        b.position.set(Math.cos(t * 0.22) * 10 + i, 5.92 + i * 0.48, Math.sin(t * 0.22) * 6 - i);
        b.rotation.y = -t * 0.22;
        b.children.forEach((wing, j) => (wing.rotation.z = (j ? 1 : -1) * Math.cos(t * 7 + i) * 0.56));
      });
      clouds.forEach((o, i) => o.position.set(((t * 0.56 + 22 * i) % 44) - 22, 10.4 + i, -3 - i * 5));
    },
  };
}

// Waypoints include pauses for each activity. The campsite moves when a foundation goes up.
export function routines(v, land, stage, work) {
  const umbrella = G(
    C(0.03, 0.03, 1.12, wood, 0.39, 0.31, 0),
    C(0.04, 0.86, 0.35, '#ffb12d', 0.24, 1.38, 0, {}, 10),
    S(0.063, wood, 0.24, 1.73, 0),
  );
  const logs = G(
    ...many(3, (i) =>
      rot(C(0.104, 0.104, 0.93, i === 2 ? '#aa6434' : wood, 0, i === 2 ? 0.64 : 0.48, 0.27 + i * 0.12), 0, 0, 1.57),
    ),
  );
  const stick = G(B(0.045, 0.045, 1.14, wood, 0, 0, -0.57), C(0.095, 0.095, 0.2, cream, 0, -0.08, -1.13));
  const flower = G(C(0.022, 0.022, 0.47, '#528344', -0.35, 0.25, 0.31), S(0.14, '#ff7192', -0.35, 0.65, 0.31));
  const prints = many(v.snow ? 12 : 0, () => C(0.095, 0.095, 0.014, '#abc3db', 0, -1, 0));
  const party = many(38, (i) => B(0.08, 0.16, 0.045, ['#ffd351', '#ff688e', '#63ecd5', cream][i % 4]));
  land.add(umbrella, logs, stick, flower, ...prints, ...party);
  const bed = stage === 0 ? [0, 0.51] : stage < 3 ? [-3.46, -0.61] : [0, 2.65];
  const trail = v.personality === 'Trailblazer',
    friendly = v.personality === 'Affectionate';
  const path = [
    [0, 0, 3.35, 'stretch'],
    [2, 0, friendly ? 5 : 4.49, 'greet'],
    [friendly ? 7 : 4, 0, 4.49, 'greet'],
    [8, 2.87, 4.45, 'water'],
    [12, 2.87, 4.45, 'water'],
    [15, 3.61, stage < 3 ? 2 : 3, 'logs'],
    [20, 1.54, 3.4, 'logs'],
    [25, 1.54, 3.4, stage < 3 ? 'roast' : 'stretch'],
    [30, -2.2, 4.77, 'pick'],
    [34, trail ? -4 : -2.33, 4.58, 'flowers'],
    [38, -1, 3.57, 'walk'],
  ];
  if (v.night)
    path.push([40, bed[0], 3.51, 'walk'], [44, ...bed, 'sleep'], [55, ...bed, 'sleep'], [59, bed[0], 3.51, 'walk']);
  path.push([v.night ? 62 : 41, 0, 3.35, 'walk']);
  let footprint = 0,
    step = -1;
  return function act(b, t, age, shot) {
    const u = age % path.at(-1)[0],
      i = path.findIndex((p) => p[0] > u),
      [start, x, z] = path[i - 1],
      [end, ex, ez, action] = path[i];
    const f = T.MathUtils.smoothstep(u, start, end),
      rest = action === 'sleep' && u >= 44;
    let task = work ? 'build' : rest ? 'sleep' : age < 1 ? 'stretch' : action;
    if (shot) task = 'celebrate';
    if (!work && !shot) {
      b.position.x = x + (ex - x) * f;
      b.position.z = z + (ez - z) * f;
      if (rest) {
        b.rotation.z = 1.3;
        b.position.y = 0.27 + 0.02 * Math.sin(t * 2);
      }
      if (task === 'stretch' || task === 'greet') b.scale.y *= 1 + 0.15 * Math.sin(7 * t);
      if (task === 'pick' || task === 'water') b.rotation.x += 0.37 * Math.abs(Math.sin(t * 3));
      if (prints.length && step !== Math.floor(age * 4) && !rest && (x !== ex || z !== ez)) {
        step = Math.floor(age * 4);
        const foot = prints[footprint++ % prints.length];
        foot.position.set(b.position.x + (footprint % 2 ? 0.12 : -0.12), stage === 3 ? 0.107 : 0.024, b.position.z);
      }
    }
    if (shot) {
      const [cx, cz] = shot.center;
      b.position.set(cx + (cx > 0 ? -1 : 1) * 1.24, 0.27 + Math.max(0, Math.sin(shot.time * 6)) * 0.87, cz + 1.24);
    }
    for (const [j, o] of party.entries()) {
      o.visible = !!shot;
      if (!shot) continue;
      const p = (shot.time * 0.82 + j * 0.037) % 1;
      o.position.set(
        shot.center[0] + 2.5 * Math.cos(j * 2.4) * p,
        0.64 + 4 * Math.sin(p * Math.PI),
        shot.center[1] + 2 * Math.sin(j * 2.4) * p,
      );
      o.rotation.set(j + t * 6, t * 4, j);
    }
    umbrella.visible = v.rain && !work && !shot && !rest;
    logs.visible = task === 'logs';
    stick.visible = task === 'roast';
    flower.visible = task === 'flowers';
    for (const o of [umbrella, logs, flower]) o.position.copy(b.position);
    stick.position.copy(b.position).add(new T.Vector3(0.12, 0.55, 0));
    stick.rotation.x = 0.31 + 0.14 * Math.sin(t * 2);
    return task;
  };
}
