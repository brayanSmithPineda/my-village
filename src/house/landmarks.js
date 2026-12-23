import * as T from 'three';
import { B, C, S, G, rot, mat, shadowy, canvasTex } from './furniture.js';
import { plotCenters, gardenSlots, landmarks } from '../village';
import { dressSite } from './worksite.js';
import { finishes } from '../workshop';
import { makeModel, renderThumb } from './models.js';
const oak = '#764431',
  ivory = '#ffefc8',
  gold = '#ffc35a',
  slate = '#354662';
const place = (m, x, y, z) => {
  m.position.set(x, y, z);
  return m;
};
const cone = (r, h, c, x, y, z, n = 8) => place(shadowy(new T.Mesh(new T.ConeGeometry(r, h, n), mat(c))), x, y + h / 2, z);
const tree = (x, z, h, c) =>
  G(C(0.07, 0.12, h * 0.7, oak, x, 0, z), S(h * 0.36, c, x, h * 0.38, z), S(h * 0.25, c, x + 0.18, h * 0.68, z));
const hues = {
  desk: '#328e91',
  chair: '#9e4836',
  setup: '#326792',
  arcade: '#ca546e',
  studyDesk: '#5773b1',
  chalkboard: '#c65e48',
  globe: '#e79051',
  bookshelf: '#935999',
  readingNook: '#76ad54',
  englishBoard: '#db5653',
  dumbbells: '#79ac50',
  bench: '#61bc99',
  bike: '#be6044',
  treadmill: '#4bb6d7',
  mic: '#d56c83',
  camera: '#844778',
  piano: '#aa64a0',
  cabinet: '#ce5f40',
  salesDesk: '#398773',
  safe: '#388087',
  bigPlant: '#ff9cb7',
  beanbag: '#5a9a81',
  aquarium: '#4cbbcf',
};
export function structure(id, finish, level = 1, lit = true, step = 20) {
  const roof = finishes.find((f) => f.price && f.id === finish)?.color ?? hues[id] ?? '#a34d47';
  const g = G(),
    window = lit ? { e: '#ffb730', ei: 1.6 } : {};
  // The completed design and the construction site use the same pieces.
  const put = (at, ...pieces) => {
    for (const piece of pieces) {
      piece.visible = step >= at;
      piece.userData.placedAt = at;
      g.add(piece);
    }
  };
  const wheel = (x, y, z, r, blades) => {
    const rotor = G();
    for (let k = 0; k < blades; k++)
      rotor.add(rot(G(B(r * 0.17, r, 0.07, ivory), B(0.03, r, 0.09, oak, -0.07)), 0, 0, (k * 2 * Math.PI) / blades));
    rotor.add(C(0.11, 0.11, 0.16, gold, 0, 0, 0).rotateX(Math.PI / 2));
    rotor.userData.spin = 0.65;
    rotor.children.forEach((part, i) => {
      part.visible = i === blades || i <= step - 16;
    });
    put(16, place(rotor, x, y, z));
  };
  if (['bigPlant', 'readingNook'].includes(id)) {
    for (const [i, sapling] of [
      tree(0, 0, 1.9, roof),
      tree(0, 0, 1.25, id === 'bigPlant' ? '#f4b2cb' : '#8bb152'),
    ].entries()) {
      const start = 9 + i * 2;
      sapling.position.set(i ? 0.44 : -0.25, 0, i ? -0.36 : -0.13);
      sapling.scale.setScalar(T.MathUtils.clamp(0.16 + (0.84 * (step - start)) / (20 - start), 0.16, 1));
      put(start, sapling);
    }
    for (const x of [-0.44, 0.44]) put(15, B(0.12, 0.28, 0.24, oak, x, 0, 0.56));
    put(16, B(1.2, 0.11, 0.38, oak, 0, 0.27, 0.56));
  } else if (['aquarium', 'treadmill'].includes(id)) {
    put(9, C(0.94, 1, 0.2, ivory));
    const pool = C(0.83, 0.83, 0.06, roof, 0, 0.2);
    pool.scale.x = pool.scale.z = T.MathUtils.clamp((step - 12) / 4, 0.1, 1);
    put(13, pool);
    for (let j = 0; j < 4; j++)
      put(
        16 + j,
        C(0.14, 0.14, 0.03, '#899d39', Math.sin(j * 2) * 0.48, 0.27, Math.cos(j * 2) * 0.48),
        S(0.08, '#ffa8af', Math.sin(j * 2) * 0.48, 0.29, Math.cos(j * 2) * 0.48),
      );
    if (id === 'treadmill') put(18, B(0.48, 0.08, 0.8, ivory, 0, 0.47, -0.54), B(0.14, 0.5, 0.14, oak, 0, 0, -0.77));
  } else if (id === 'dumbbells') {
    for (let i = 0; i < 3; i++) {
      const x = (i - 1) * 0.55;
      put(5 + i, B(0.51, 0.21, 1.62, oak, x), B(0.43, 0.05, 1.5, '#503622', x, 0.21));
      for (let j = 0; j < 4; j++) {
        const z = j * 0.36 - 0.54,
          start = 9 + i + j;
        const crop = G(S(0.15, x === 0 ? '#f79131' : '#75b440'), S(0.09, '#508537', 0, 0.16));
        crop.scale.setScalar(T.MathUtils.clamp(0.2 + (0.8 * (step - start)) / (20 - start), 0.2, 1));
        put(start, place(crop, x, 0.26, z));
      }
    }
  } else if (id === 'globe' || id === 'setup') {
    const h = 1.22 * T.MathUtils.clamp((step - 4) / 6, 0.1, 1);
    put(5, C(0.23, 0.64, h, slate));
    put(10, C(0.41, 0.41, 0.14, gold, 0, 1));
    put(13, S(0.32, roof, 0, 1.24, 0, step === 20 ? { e: roof, ei: 0.56 } : {}));
    const ring = new T.Mesh(new T.TorusGeometry(0.65, 0.046, 8, 24), mat(gold));
    ring.rotation.x = 1.14;
    ring.position.y = 1.56;
    ring.userData.spin = 0.85;
    put(18, ring);
  } else if (['cabinet', 'arcade', 'piano'].includes(id)) {
    for (const x of [-0.69, 0.69])
      for (const z of [-0.5, 0.5]) put(5 + Number(x > 0) + 2 * Number(z > 0), B(0.1, 1.2, 0.1, oak, x, 0, z));
    if (id === 'cabinet') {
      for (let i = 0; i < 7; i++)
        put(13 + Math.floor(i / 2), rot(B(0.26, 0.12, 1.52, i % 2 ? ivory : roof, (i - 3) * 0.26, 1.15), 0.14));
      put(9, B(1.6, 0.6, 0.54, oak, 0, 0, 0.35));
      for (let i = 0; i < 6; i++)
        put(17 + Math.floor(i / 2), S(0.136, i % 2 ? '#f75e42' : '#bad642', i * 0.25 - 0.64, 0.6, 0.35));
    } else {
      put(2, C(0.9, 0.94, 0.17, oak));
      put(13, cone(1.17, 1, roof, 0, 1.04, 0));
      put(15, cone(0.81, 0.82, ivory, 0, 1.38, 0));
      put(19, S(0.11, gold, 0, 2.15, 0));
    }
  } else {
    const tower = ['bike', 'safe'].includes(id),
      dome = id === 'studyDesk';
    const h = tower ? 2.15 : 1.27,
      w = tower ? 1.04 : 1.6;
    put(4, B(w + 0.1, 0.21, 1.4, oak));
    for (const x of [-1, 1])
      for (const z of [-1, 1])
        put(5 + Number(x > 0) + 2 * Number(z > 0), B(0.11, h, 0.11, oak, x * w * 0.48, 0, z * 0.48 * 1.31));
    const plaster = id === 'bench' ? '#98dddb' : ivory;
    if (step < 13) {
      for (let i = 0; i < 4; i++) put(9 + i, B(w, h / 4, 1.31, plaster, 0, (i * h) / 4));
    } else put(9, B(w, h, 1.31, plaster));
    put(11, B(0.4, 0.82, 0.09, oak, 0, 0.01, 0.68), S(0.042, gold, 0.12, 0.38, 0.74));
    if (!tower)
      for (const x of [-0.51, 0.51])
        put(
          x < 0 ? 11 : 12,
          B(0.35, 0.51, 0.09, oak, x, 0.45, 0.68),
          B(0.26, 0.41, 0.1, lit ? '#ffe593' : '#6ca6ba', x, 0.5, 0.69, window),
          B(0.04, 0.46, 0.12, oak, x, 0.47, 0.69),
        );
    put(13, B(w + 0.26, 0.16, 1.65, roof, 0, h));
    if (dome) {
      put(15, S(0.83, roof, 0, h - 0.67, 0));
      put(18, rot(C(0.16, 0.23, 1.24, slate, 0.28, h + 0.03, 0.59), 1.08, 0, -0.4));
    } else {
      const rise = 0.85 * T.MathUtils.clamp((step - 13) / 3, 0.1, 1);
      put(14, cone(w * 0.83, rise, roof, 0, h + 0.13, 0, 4).rotateY(Math.PI / 4));
      put(19, S(0.093, gold, 0, h + 0.92, 0));
    }
    if (id === 'bike') wheel(0, 1.6, 0.93, 1.06, 4);
    if (id === 'chair') {
      // Two timber rims and paddles dipping into a narrow millrace.
      const rotor = G();
      rotor.userData.spin = -0.53;
      for (const z of [-0.12, 0.12]) {
        const rim = shadowy(new T.Mesh(new T.TorusGeometry(0.63, 0.058, 6, 24), mat('#623320')));
        rim.position.z = z;
        rotor.add(rim);
      }
      for (let i = 0; i < 12; i++) {
        const paddle = G(B(0.18, 0.13, 0.38, '#b76b35', 0, 0.61));
        if (i % 2 === 0) paddle.add(B(0.083, 0.64, 0.1, '#e59a4a'));
        paddle.userData.placedAt = 16 + Math.floor(i / 3);
        paddle.visible = step >= paddle.userData.placedAt;
        rotor.add(rot(paddle, 0, 0, (i * Math.PI) / 6));
      }
      rotor.add(place(C(0.14, 0.14, 0.56, gold).rotateX(Math.PI / 2), 0, 0, 0));
      put(16, place(rotor, 0, 0.79, 0.99));
      put(20, B(1.98, 0.12, 0.61, '#37a8cd', 0, 0, 1.01));
      for (const x of [-0.78, 0.78]) put(20, B(0.26, 0.02, 0.07, '#bdf7ff', x, 0.12, 1.15));
    }
    if (id === 'safe')
      put(
        18,
        place(C(0.43, 0.43, 0.11, slate).rotateX(Math.PI / 2), 0, 1.54, 0.71),
        place(C(0.35, 0.35, 0.12, ivory).rotateX(Math.PI / 2), 0, 1.54, 0.74),
        B(0.055, 0.27, 0.05, oak, 0, 1.52, 0.82),
        B(0.21, 0.05, 0.05, oak, 0.08, 1.5, 0.82),
      );
    if (id === 'desk')
      put(
        18,
        B(0.35, 1.03, 0.36, oak, 0.48, 1.22, -0.26),
        B(0.45, 0.17, 0.44, slate, 0.48, 2.13, -0.26),
        B(0.52, 0.2, 0.54, slate, -0.55, 1.62, 0.15),
      );
    if (id === 'camera')
      put(18, B(1.5, 0.56, 0.09, slate, 0, 0.81, 0.79), B(1.31, 0.39, 0.1, '#fff1cb', 0, 0.89, 0.81, window));
    if (id === 'mic')
      for (let i = 0; i < 5; i++)
        put(18, B(0.29, 0.1, 0.51, ['#ff7565', gold, '#8cc457', '#74b9ea', '#d489da'][i], (i - 2) * 0.29, 0.97, 0.86));
    if (id === 'salesDesk') for (const x of [-0.65, -0.31, 0.31, 0.65]) put(18, C(0.066, 0.08, 1.31, ivory, x, 0, 0.87));
  }
  if (level > 1) {
    put(
      18,
      B(2, 0.09, 1.82, '#ad885a', 0, 0.01),
      B(0.06, 1, 0.06, oak, 0.82, 0.1, 0.72),
      B(0.39, 0.28, 0.05, gold, 0.64, 0.85, 0.72),
    );
    for (let i = 0; i < Math.min(level, 6); i++) put(18, S(0.1, i % 2 ? '#ff797c' : '#ffbf38', -0.8 + i * 0.22, 0.1, 0.82));
  }
  return g;
}
export const landmarkThumb = (id) => renderThumb('village:' + id, () => structure(id));
export function village(land, v, ground, stage) {
  const plots = [],
    rotors = [];
  const path = (x, z, w, d) => land.add(B(w, 0.044, d, '#d3b78d', x, 0.016, z));
  if (stage === 3) {
    path(0, 6.45, 1.06, 6.3);
    path(0, 5.9, 13.1, 0.82);
    for (let i = 0; i < 11; i++)
      land.add(B(0.84, 0.034, 0.44, i % 2 ? '#e9d1af' : '#c6ad91', Math.sin(i) * 0.035, 0.06, 4.2 + i * 0.49));
    for (const side of [-1, 1])
      for (let i = 0; i < 5; i++) {
        const x = side * (1.04 + 0.86 * i),
          z = 6.15;
        land.add(B(0.71, 0.02, 0.52, i % 2 ? '#e6c69d' : '#d9b492', x, 0.051, z));
      }
    for (const side of [-1, 1])
      for (const z of [5.91, 9.13]) {
        const x = side * 1.06;
        land.add(
          C(0.05, 0.081, 1.08, oak, x, 0.02, z),
          C(0.144, 0.144, 0.28, '#ffe19a', x, 1.1, z, v.night ? { e: '#ffb041', ei: 2 } : {}),
          cone(0.26, 0.25, slate, x, 1.38, z, 6),
        );
      }
  }
  for (const side of [-1, 1]) {
    if (stage === 3) {
      path(side * 6.23, 0.35, 0.82, 11.25);
      for (const z of [-3.05, 3.25]) path(side * 7, z, 2.2, 0.7);
    }
    for (let j = 0; j < 9; j++) {
      const h = 1.25 + 1.57 * Math.abs(Math.sin(j * 4.3 + side));
      const x = side * (10.64 + 0.25 * Math.sin(j * 2.2)),
        z = j * 1.97 - 8.2 + 0.4 * Math.cos(j * 3 + side);
      land.add(
        C(0.1, 0.15, 0.85, oak, x, 0, z),
        cone(0.76, h, '#317155', x, 0.46, z),
        cone(0.58, h * 0.72, v.snow ? '#eef9ff' : '#599156', x, 1.12, z),
      );
    }
  }
  for (let i = 0; i < 14; i++)
    land.add(tree(-9.6 + 1.47 * i, -9 + 0.55 * Math.sin(i * 2.6), 1.5 + Math.sin(i) ** 2, '#507e4f'));
  v.rooms.forEach((r, i) => {
    const [x, z] = plotCenters[i],
      state = v.plots?.[i] ?? { completed: {} };
    const group = place(G(), x, 0, z);
    group.userData.plot = i;
    plots.push(group);
    land.add(group);
    const color = state.highlight || state.active ? '#ffcd59' : '#b69169';

    // Isolate the selected design in Build. Never add a preview to completed work.
    const preview = state.highlight && state.project;
    const ids = preview
      ? [state.project]
      : [...new Set([...Object.keys(state.completed), ...Object.keys(state.sites ?? {})])].filter((k) =>
          Object.hasOwn(landmarks, k),
        );
    if (state.project && !ids.includes(state.project)) ids.push(state.project);
    if (ids.length || state.highlight || stage === 3) {
      group.add(B(4.17, 0.13, 4.07, color), B(4, 0.06, 3.9, ground, 0, 0.13));
    } else {
      // A buried hit surface keeps undeveloped plots easy to tap.
      group.add(B(4, 0.02, 4, ground, 0, -0.08));
      for (let j = 0; j < 5; j++) {
        const clump = S(
          0.12 + j * 0.019,
          j % 2 ? '#718b34' : '#5d7c45',
          1.15 * Math.cos(j * 2 + i),
          0.01,
          1.15 * Math.sin(j * 2 + i),
        );
        clump.scale.y = 0.76;
        group.add(clump);
      }
    }
    if (!ids.length) {
      group.add(
        tree(-1.11, -0.85, 1.44, '#87ad45'),
        tree(1, -0.96, 1.08, '#579769'),
        B(0.12, 1, 0.12, oak, 0, 0.19, 0.2),
        B(1.32, 0.72, 0.14, '#995330', 0, 0.77, 0.2),
      );
      const tex = canvasTex(128, 96, (ctx, w, h) => {
        ctx.font = '64px system-ui';
        ctx.textAlign = 'center';
        ctx.fillText(
          Array.from(r.emoji || '🌿')
            .slice(0, 3)
            .join(''),
          w * 0.5,
          72,
        );
      });
      const sign = new T.Mesh(new T.PlaneGeometry(1.05, 0.78), new T.MeshBasicMaterial({ map: tex, transparent: true }));
      sign.userData.ownMaterial = true;
      group.add(place(sign, 0, 1.14, 0.28));
    }
    // A renamed goal may have legacy landmarks. Keep the selected build on screen.
    if (state.project && ids.indexOf(state.project) > 3) ids[3] = state.project;
    ids.slice(0, 4).forEach((id, j) => {
      const count = state.completed[id] ?? 0;
      const step = preview ? undefined : state.sites?.[id];
      const px = ids.length === 1 ? 0 : (j % 2 ? 1 : -1) * 0.94,
        pz = ids.length <= 2 ? 0 : j < 2 ? -0.81 : 0.86;
      const base = place(G(), px, 0.195, pz);
      base.scale.setScalar(ids.length === 1 ? 1.16 : 0.78);
      group.add(base);
      const model = structure(
        id,
        v.finishes?.[id],
        preview ? count + 1 : count,
        !!(r.lit || v.night) && (step === undefined || count > 0),
        count ? 20 : step,
      );
      base.add(model);
      if (preview) group.userData.preview = id;
      if (step !== undefined) {
        (group.userData.sites ??= []).push(id + ':' + step);
        const active = state.active && state.project === id;
        const site = dressSite(base, id, step, count);
        if (active)
          group.userData.work = {
            ...site,
            id,
            step,
            goal: r.id,
            x: x + px,
            z: z + pz,
            side: px < 0 ? -1 : 1,
            back: pz < 0,
            scale: base.scale.x,
          };
        if (!count)
          model.traverse((o) => {
            if (o.userData.spin) o.userData.spin = 0;
          });
      }
    });
    for (let j = 0; j < Math.min(r.checkins, 9); j++)
      group.add(S(0.104, j % 2 ? '#ff9669' : '#fedd55', -1.65 + 0.39 * j, 0.2, 1.84));
    if (stage === 3 || r.lit || ids.length)
      for (const side of [-1, 1])
        group.add(
          C(0.062, 0.08, 0.78, oak, side * 1.84, 0.2, 1.79),
          S(0.156, r.lit ? '#ffdc69' : ivory, side * 1.84, 0.94, 1.79, r.lit ? { e: '#ffbc47', ei: 2 } : {}),
        );
  });
  land.traverse((m) => {
    if (m.userData.spin) rotors.push(m);
  });
  v.placed
    .filter((p) => p.zone === 'yard')
    .slice(0, gardenSlots.length)
    .forEach((p, i) => {
      const [x, z] = gardenSlots[i],
        o = makeModel(p.id);
      const size = new T.Box3().setFromObject(o).getSize(new T.Vector3());
      o.scale.setScalar(Math.min(1.5, 1.73 / Math.max(size.x, size.z)));
      land.add(place(o, x, 0.05, z));
    });
  return { plots, rotors, work: plots.find((g) => g.userData.work)?.userData.work };
}
