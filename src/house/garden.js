import { landscape, routines } from './life.js';
import { buildTotal, homeStage } from '../village';
import { isHabit } from './growth';
import * as T from 'three';
import { B, C, G, mat, canvasTex, shadowy } from './furniture.js';
import { village } from './landmarks.js';
import { siteCrew } from './worksite.js';

const timber = '#573427',
  cedar = '#a45b37',
  stone = '#948578',
  gold = '#edb35a';
const palettes = {
  cabin: ['#ebc28c', '#914237', timber],
  cottage: ['#f5d4a4', '#b43e32', '#49291e'],
  japan: ['#ffebc8', '#354157', '#873b27'],
  modern: ['#f3ecdd', '#414650', '#865239'],
  tower: ['#b97257', '#323c49', '#473333'],
  neon: ['#433b60', '#251e42', '#ce458b'],
  island: ['#ffdfbc', '#328785', '#583d42'],
};
let halo;
function glow(color, size) {
  halo ??= canvasTex(64, 64, (ctx) => {
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'white');
    g.addColorStop(1, 'transparent');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
  });
  const sprite = new T.Sprite(
    new T.SpriteMaterial({
      map: halo,
      color,
      transparent: true,
      opacity: 0.44,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  );
  sprite.scale.setScalar(size);
  return sprite;
}
const rock = (r, c) => shadowy(new T.Mesh(new T.DodecahedronGeometry(r), mat(c)));
const at = (o, x, y, z) => {
  o.position.set(x, y, z);
  return o;
};
const pane = (c, on) => (on ? { e: c, ei: 1.85 } : { m: 0.1, r: 0.22 });
const cone = (r, h, c, n = 8) => shadowy(new T.Mesh(new T.ConeGeometry(r, h, n), mat(c)));
const seed = (n) => Math.abs(Math.sin(n * 75.431 + 3.2) * 357.137) % 1;

function windowFrame(lit, neon) {
  const light = neon ? '#52edff' : '#ffbc4c';
  const w = G(
    B(1.25, 1.48, 0.14, timber),
    B(1.05, 1.25, 0.07, lit ? light : '#517084', 0, 0.11, 0.09, pane(light, lit)),
    B(0.075, 1.3, 0.09, timber, 0, 0.1, 0.15),
    B(1.18, 0.085, 0.09, timber, 0, 0.77, 0.15),
    B(1.44, 0.13, 0.36, cedar, 0, -0.05, 0.1),
  );
  if (lit) w.add(at(glow(light, 2.9), 0, 0.75, 0.32));
  return w;
}

function shell(home, level, lit, projects) {
  const [wall, roof, frame] = Object.hasOwn(palettes, home) ? palettes[home] : palettes.cabin;
  const flat = ['modern', 'tower', 'neon'].includes(home),
    japan = home === 'japan',
    neon = home === 'neon';
  const floors = (home === 'tower' ? 3 : flat ? 2 : 1) + (level >= 90 || projects >= 12 ? 1 : 0);
  const h = 3.25 + (floors - 1) * 2.12;
  const house = G(B(5.9, 0.46, 4.7, stone), B(5.65, h - 0.4, 4.45, wall, 0, 0.4, 0));
  const cap = G();
  house.add(cap);
  for (const s of [-1, 1]) {
    for (const z of [-2.21, 2.21]) house.add(B(0.26, h, 0.26, frame, s * 2.78, 0, z));
    for (const x of [-1.55, 1.55])
      house.add(at(windowFrame(lit.has(x < 0 ? 'english' : 'health'), neon), x, 0.95, s * 2.26));
    for (const z of [-1.06, 1.06]) {
      const win = at(windowFrame(lit.has(z < 0 ? 'code' : 'creator'), neon), s * 2.83, 0.96, z);
      win.rotation.y = (s * Math.PI) / 2;
      house.add(win);
    }
    for (let i = 0; i < 10; i++)
      house.add(
        B(
          0.46,
          0.27,
          0.18,
          i % 2 ? '#b89676' : '#cda985',
          s * (0.56 + (i % 5) * 0.5),
          0.17 + Math.floor(i / 5) * 0.31,
          2.31,
        ),
      );
  }
  for (let f = 1; f < floors; f++) {
    const y = 3.1 + (f - 1) * 2.12;
    house.add(B(6.18, 0.21, 4.92, neon ? '#41deff' : roof, 0, y, 0, pane('#27dbff', neon)));
    for (const x of [-1.85, 0, 1.85]) house.add(at(windowFrame(lit.size > 0 || neon, neon), x, y + 0.32, 2.25));
    for (const s of [-1, 1])
      for (const z of [-1, 1]) {
        const win = at(windowFrame(lit.size > 0, neon), s * 2.84, y + 0.32, z);
        win.rotation.y = (s * Math.PI) / 2;
        house.add(win);
      }
    if (flat)
      house.add(B(4.7, 0.14, 1, wall, 0.3, y + 0.05, 2.68), B(4.7, 0.55, 0.09, '#649bae', 0.3, y + 0.2, 3.13, { t: 0.7 }));
  }
  house.add(B(1.52, 2.4, 0.25, frame, 0, 0.28, 2.29));
  for (let i = -2; i <= 2; i++) house.add(B(0.23, 2.13, 0.09, cedar, 0.245 * i, 0.32, 2.46));
  for (const y of [0.6, 1.9]) house.add(B(1.23, 0.09, 0.12, frame, 0, y, 2.51));
  house.add(
    at(rock(0.096, gold), 0.43, 1.27, 2.6),
    B(2.1, 0.17, 1.1, stone, 0, 0, 2.8),
    B(1.85, 0.17, 0.68, '#c1ab93', 0, 0.17, 2.62),
  );
  for (const s of [-1, 1]) house.add(B(0.16, 2.76, 0.17, frame, s * 0.81, 0.15, 2.39));
  house.add(B(2.18, 0.17, 1.05, roof, 0, 2.75, 2.62), B(5.98, 0.21, 4.8, frame, 0, 3.01, 0));
  let peak = h;
  if (flat)
    cap.add(
      B(6.5, 0.32, 5.1, roof, 0, h, 0),
      B(6.54, 0.08, 5.15, neon ? '#f965f9' : wall, 0, h + 0.26, 0, pane('#ed66ff', neon)),
    );
  else if (japan) {
    for (let i = 0; i < 2; i++) cap.add(C(0.9, 5.35 - i * 1.18, 1.56, roof, 0, h + i * 1.04, 0, {}, 4).rotateY(Math.PI / 4));
    peak += 2.6;
    for (const s of [-1, 1]) house.add(at(rock(0.27, '#e94831'), s * 0.86, 2.27, 2.8));
  } else {
    const rise = home === 'cottage' ? 3.42 : 2.53;
    peak += rise;
    const triangle = new T.Shape();
    triangle.moveTo(-2.82, 0);
    triangle.lineTo(0, rise);
    triangle.lineTo(2.82, 0);
    cap.add(
      at(
        shadowy(new T.Mesh(new T.ExtrudeGeometry(triangle, { depth: 4.45, bevelEnabled: false }), mat(wall))),
        0,
        h,
        -2.225,
      ),
    );
    const angle = Math.atan(rise / 2.82);
    for (const s of [-1, 1]) {
      const wing = G();
      wing.rotation.z = -s * angle;
      const len = 3.35 / Math.cos(angle);
      wing.add(B(len, 0.19, 5.67, frame, (s * len) / 2, 0, 0));
      for (let i = 0; i < 8; i++) {
        const tile = B(
          len / 8 + 0.045,
          0.135,
          5.6,
          i % 2 ? roof : new T.Color(roof).multiplyScalar(0.86).getStyle(),
          (s * len * (i + 0.5)) / 8,
          0.186,
          0,
        );
        tile.rotation.z = s * 0.09;
        wing.add(tile);
      }
      for (const z of [-2.82, 2.82]) wing.add(B(len, 0.3, 0.16, frame, (s * len) / 2, 0.03, z));
      cap.add(at(wing, 0, peak, 0));
    }
    cap.add(B(0.32, 0.29, 5.93, frame, 0, peak + 0.13, 0));
    for (const s of [-1, 1]) cap.add(B(0.15, rise * 0.49, 0.14, frame, s * 1.43, h, 2.27));
    const round = (r, c, z, on = false) => at(C(r, r, 0.15, c, 0, 0, 0, pane(c, on), 24).rotateX(Math.PI / 2), 0, h + 1, z);
    cap.add(
      round(0.75, frame, 2.29),
      round(0.61, '#ffba42', 2.37, true),
      B(0.095, 1.31, 0.11, frame, 0, h + 0.35, 2.46),
      B(1.32, 0.105, 0.11, frame, 0, h + 0.95, 2.46),
      at(glow('#ffb63c', 2.9), 0, h + 1, 2.65),
    );
  }
  const chimney = flat ? h + 0.93 : peak + 0.44;
  house.add(
    B(0.72, chimney - h + 0.1, 0.72, '#826859', 1.24, h - 0.1, -0.87),
    B(0.93, 0.23, 0.94, stone, 1.24, chimney, -0.87),
  );
  if (projects >= 4) {
    for (const side of [-1, 1]) {
      house.add(
        B(0.08, 0.48, 0.08, frame, side * 1.02, 1.86, 2.62),
        B(0.22, 0.34, 0.22, '#ffcd72', side * 1.02, 1.67, 2.62, pane('#ffb437', true)),
        B(0.29, 0.07, 0.29, frame, side * 1.02, 2.01, 2.62),
        at(glow('#ffc45a', 1.2), side * 1.02, 1.83, 2.78),
      );
    }
  }
  if (projects >= 5) {
    house.add(B(6.4, 0.19, 1.3, cedar, 0, 0, 2.86), B(6.43, 0.18, 1.43, roof, 0, 2.67, 2.91));
    for (const side of [-1, 1]) {
      house.add(B(0.16, 2.7, 0.16, frame, side * 3, 0.12, 3.39), B(2, 0.12, 0.14, frame, side * 2, 0.8, 3.4));
      for (let j = 0; j < 6; j++) house.add(B(0.09, 0.65, 0.1, wall, side * (1.1 + j * 0.33), 0.19, 3.4));
    }
  }
  if (projects >= 20) {
    house.add(
      C(0.045, 0.057, 2, gold, 0, peak - 0.18, 0),
      B(1.13, 0.66, 0.06, '#ed4857', 0.56, peak + 1.08, 0),
      B(0.34, 0.3, 0.07, gold, 0.52, peak + 1.25, 0),
    );
  }
  if (level >= 30 || projects >= 6) {
    house.add(B(2.24, 2.45, 3.23, wall, 3.88, 0, 0.38), B(2.5, 0.23, 3.65, roof, 3.94, 2.4, 0.38));
    house.add(at(windowFrame(true, neon), 3.88, 0.53, 2.04));
  }
  house.position.z = -1;
  return { house, cap, chimney };
}

function pine(x, z, h, winter) {
  const p = G(C(0.125, 0.21, h * 0.56, timber));
  for (let i = 0; i < 3; i++) {
    const r = h * (0.29 - i * 0.048),
      y = h * (0.4 + i * 0.19);
    p.add(at(cone(r, h * 0.49, ['#1c584b', '#317057', '#548451'][i]), 0, y, 0));
    if (winter) p.add(at(cone(r * 0.84, h * 0.41, '#ecf6ff'), 0, y + 0.065 * h, 0));
  }
  return at(p, x, 0, z);
}
function flower(x, z, color) {
  return G(
    C(0.019, 0.025, 0.33, '#548243', x, 0, z),
    at(rock(0.105, color), x, 0.36, z),
    at(rock(0.067, '#ffce43'), x, 0.4, z + 0.06),
  );
}

function landmark(theme, count, lit, habit) {
  const g = G();
  if (!count) return g;
  const post = (x, z, h = 1) => C(0.055, 0.065, h, timber, x, 0, z);
  if (habit) {
    const h = 1 + Math.min(1.1, count * 0.05);
    g.add(post(0, 0, h), at(rock(0.68, '#76a63a'), 0, h, 0));
    for (let i = 0; i < Math.min(8, count); i++)
      g.add(at(rock(0.115, '#e94532'), 0.56 * Math.cos(i * 0.8), h + 0.16 * Math.sin(i * 3), 0.56 * Math.sin(i * 0.8)));
  } else if (theme === 'code') {
    const solar = G(B(1.95, 0.1, 1.15, '#23395e'));
    for (let x = -2; x <= 2; x++) solar.add(B(0.027, 0.04, 1.1, '#9bdfff', x * 0.38, 0.1, 0));
    solar.rotation.x = 0.4;
    g.add(post(-0.66, 0), post(0.66, 0), at(solar, 0, 0.95, 0), B(0.57, 0.51, 0.66, '#778994'));
  } else if (theme === 'math') {
    for (let i = 0; i < 3; i++) g.add(post(Math.cos(i * 2.1) * 0.19, Math.sin(i * 2.1) * 0.19, 1.1));
    const tube = G(
      C(0.16, 0.12, 1.33, cedar),
      C(0.2, 0.2, 0.21, gold, 0, 1.23, 0),
      C(0.156, 0.156, 0.02, '#22416b', 0, 1.45, 0),
    );
    tube.rotation.z = 1.06;
    tube.rotation.x = 0.5;
    g.add(at(tube, 0.47, 0.86, 0));
  } else if (theme === 'health') {
    g.add(B(2.3, 0.23, 1.25, cedar), B(2.14, 0.08, 1.1, timber, 0, 0.22, 0));
    for (let i = 0; i < 8; i++)
      g.add(at(rock(0.245, i % 2 ? '#86aa37' : '#56873a'), (i % 4) * 0.51 - 0.75, 0.41, i < 4 ? -0.26 : 0.26));
  } else if (theme === 'creator') {
    g.add(
      post(-0.38, 0, 1.6),
      post(0.38, 0, 1.6),
      B(1.12, 0.94, 0.1, cream, 0, 0.58, 0.04),
      B(1.34, 0.08, 0.28, cedar, 0, 0.52, 0.09),
    );
    for (let i = 0; i < 3; i++)
      g.add(at(rock(0.19, ['#ef7662', '#f4bd4d', '#498daa'][i]), i * 0.28 - 0.28, 0.86 + i * 0.16, 0.09));
  } else if (theme === 'english') {
    g.add(post(0, 0), B(1.42, 0.92, 0.56, cedar, 0, 0.78, 0), B(1.61, 0.14, 0.78, '#ae3f33', 0, 1.69, 0));
    for (let i = 0; i < 6; i++)
      g.add(B(0.15, 0.46 + seed(i) * 0.23, 0.28, ['#357e84', cream, '#dd7548'][i % 3], i * 0.185 - 0.47, 0.91, 0.23));
  } else {
    for (const s of [-1, 1])
      g.add(
        post(s * 0.63, 0, 1.4),
        B(0.34, 0.47, 0.34, '#ffc654', s * 0.63, 1.39, 0, pane('#ffb532', true)),
        B(0.52, 0.12, 0.52, timber, s * 0.63, 1.86, 0),
        at(glow('#ffba42', 1.4), s * 0.63, 1.6, 0.21),
      );
  }
  for (let i = 0; i < Math.min(7, Math.floor(count / 3)); i++) g.add(flower(i * 0.28 - 0.87, 0.84, '#ffc956'));
  if (lit) for (let i = 0; i < 4; i++) g.add(flower(-0.6 + i * 0.39, 0.63, '#ff7899'));
  return g;
}
const cream = '#ffebc1';
const sites = {
  code: [-5.47, -0.53],
  math: [-5.2, 1.52],
  english: [-2.38, 3.15],
  creator: [2.32, 3.19],
  health: [5.09, 3.52],
  money: [-3.8, 4.83],
};

// Poles and guy lines use endpoints so their feet stay planted on sloped pieces.
function beam(a, b, width, color) {
  const p = new T.Vector3(...a),
    q = new T.Vector3(...b),
    dir = q.clone().sub(p);
  const pole = B(width, dir.length(), width, color);
  pole.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), dir.normalize());
  pole.position.copy(p.lerp(q, 0.5));
  return pole;
}
function campsite(stage, home) {
  const house = G(),
    tent = G();
  const accent =
    { island: '#16877f', japan: '#bf4935', modern: '#738c9c', neon: '#b54e8c', tower: '#4860ad', cottage: '#bb5e33' }[
      home
    ] ?? '#e58826';
  const fabric = (w, h, z, c) => {
    const shape = new T.Shape();
    shape.moveTo(-w, 0);
    shape.lineTo(w, 0);
    shape.lineTo(0, h);
    shape.closePath();
    const flap = shadowy(new T.Mesh(new T.ExtrudeGeometry(shape, { depth: 0.04, bevelEnabled: false }), mat(c)));
    flap.position.z = z;
    return flap;
  };
  tent.add(
    fabric(1.91, 2.58, 1.51, '#ffbd60'),
    fabric(1.91, 2.58, -1.6, accent),
    fabric(1.13, 2.1, 1.56, '#7f4328'),
    fabric(0.94, 1.91, 1.61, '#ff9235'),
    B(3.9, 0.11, 3.24, timber),
    B(1.4, 0.08, 0.75, '#ac5638', 0, 0.02, 1.94),
  );
  for (const side of [-1, 1]) {
    const x = side * 1.91;
    for (const z of [-1.3, 1.3]) {
      tent.add(
        beam([0, 2.59, z], [x, 0.08, z], 0.09, cream),
        beam([x * 0.53, 1.34, z], [x * 1.39, 0.1, z * 1.14], 0.034, cream),
        B(0.1, 0.32, 0.11, timber, x * 1.39, 0, z * 1.14),
      );
    }
    const panel = B(3.24, 0.095, 3.41, accent);
    panel.rotation.z = -side * 0.922;
    panel.position.set(x / 2, 1.32, 0);
    tent.add(panel, beam([0, 2.69, 1.74], [x * 1.04, 0.04, 1.74], 0.11, '#ffe4ad'));
  }
  tent.add(
    beam([0, 2.68, -1.89], [0, 2.68, 1.93], 0.14, timber),
    B(0.055, 0.42, 0.055, timber, 0, 2.25, 1.87),
    C(0.156, 0.156, 0.26, gold, 0, 2.01, 1.87, pane('#ffcc57', true)),
    at(glow('#ffac53', 1.4), 0, 2.15, 1.96),
  );
  tent.position.set(stage ? -3.78 : -0.55, 0.035, stage ? -1.8 : -1.43);
  tent.rotation.y = 0.26;
  if (stage) tent.scale.setScalar(0.57);
  house.add(tent);
  const fire = G();
  for (let i = 0; i < 10; i++)
    fire.add(at(rock(0.175, i % 2 ? stone : '#75635c'), 0.69 * Math.cos(i * 0.628), 0.13, 0.69 * Math.sin(i * 0.628)));
  for (const side of [-1, 1]) fire.add(beam([side * 0.41, 0.18, -0.34], [-side * 0.41, 0.24, 0.34], 0.19, timber));
  const flame = G();
  for (let i = 0; i < 3; i++) {
    const tip = cone(0.25, i === 1 ? 1.08 : 0.69, '#ff9140', 6);
    tip.material = mat(i === 1 ? '#ffd34c' : '#fa6224', { e: i === 1 ? '#ffcb32' : '#ff5811', ei: 1.5 });
    flame.add(at(tip, (i - 1) * 0.2, i === 1 ? 0.63 : 0.51, i === 1 ? 0.08 : 0));
  }
  flame.add(at(glow('#ff7827', 2.5), 0, 0.54, 0.1));
  fire.add(flame);
  fire.position.set(1.54, 0.04, 2.11);
  house.add(fire);
  for (let i = 0; i < 5; i++) {
    const log = C(0.16, 0.16, 1.47, cedar);
    log.rotation.x = Math.PI / 2;
    house.add(at(log, 3.4 + (i % 3) * 0.32, i > 2 ? 0.49 : 0.18, 1.02));
  }
  if (stage) {
    house.add(B(5.4, 0.18, 4.28, stone, 0.53, 0.015, -1.05));
    for (let i = 0; i < 13; i++)
      house.add(B(0.39, 0.08, 4.14, i % 2 ? '#c7915a' : '#dba870', 0.53 + (i - 6) * 0.4, 0.2, -1.05));
    for (const z of [-3.11, 1]) {
      house.add(B(5.42, 0.2, 0.21, timber, 0.53, 0.28, z));
      for (const x of [-2.03, 3.09]) house.add(B(0.22, stage === 2 ? 2.9 : 0.57, 0.22, cedar, x, 0.3, z));
      if (stage === 2) {
        house.add(B(5.5, 0.22, 0.22, timber, 0.53, 3, z));
        for (const x of [-2.03, 3.09]) {
          house.add(
            beam([x, 3.14, z], [0.53, 4.93, z], 0.2, cedar),
            beam([x, 0.46, z], [x * 0.44 + 0.29, 2.94, z], 0.13, '#cd9358'),
          );
        }
      }
    }
    if (stage === 2) {
      for (const x of [-2.03, 3.09, 0.53]) house.add(B(0.19, 0.2, 4.55, timber, x, x === 0.53 ? 4.8 : 3, -1.05));
      for (let j = 0; j < 6; j++) house.add(B(0.16, 0.23, 4.13, '#b97541', 3.08, 0.47 + j * 0.245, -1.05));
    }
  }
  return { house, flame, fire, chimney: 1.1 };
}

export function makeGarden(v) {
  const scene = new T.Scene();
  const level = v.showcase ? 365 : (v.growth?.level ?? 0);
  const night = v.night,
    winter = v.snow,
    expanded = level >= 180;
  const lit = new Set(v.rooms.filter((r) => r.lit).map((r) => r.theme));
  const perfect = v.rooms.length > 0 && v.rooms.every((r) => r.lit);
  const projects = buildTotal(v.plots);
  const stage = v.showcase ? 3 : homeStage(projects, v.growth?.days ?? 0);
  const built = stage === 3;
  const { house, cap, chimney, flame, fire } = built ? shell(v.home, level, lit, projects) : campsite(stage, v.home);

  const ground = winter ? '#d5e9ef' : ['#88a679', '#9ec957', '#739746', '#bf883c'][v.season ?? 2];
  const terrain = landscape(v, ground),
    { land } = terrain;
  if (v.home === 'island') land.add(at(cone(6.32, 3.4, '#6a5861').rotateX(Math.PI), 0, -2.66, 0));
  for (const [x, z, h] of [
    [-4.8, -4.8, 4.3],
    [-3.6, -4.86, 4],
    [0.63, -4.7, 5.22],
    [4.7, -4.11, 6.05],
    [5.36, -2.8, 2.9],
    [-5.2, -2.03, 2.3],
    [5.4, 0.3, 2.1],
  ])
    land.add(pine(x, z, h, winter));
  for (let i = 0; i < 38; i++) {
    const x = (seed(i + 28) - 0.5) * 13,
      z = (seed(i + 82) - 0.5) * 11;
    if (Math.abs(x) > 5.7 || (Math.abs(x) < 3.5 && z < 3.6) || Math.abs(x) < 1.4) continue;
    const bush = at(
      rock(0.15 + seed(i) * 0.3, i % 4 ? (v.season === 3 ? '#c05c28' : v.season === 1 ? '#e595ac' : '#3c7045') : stone),
      x,
      0.1,
      z,
    );
    bush.scale.y = 0.79;
    land.add(bush);
  }
  for (let i = 0; i < 4; i++) land.add(flower(-2.56 + i * 0.2, 4.5, i % 2 ? '#ffa8c1' : cream));
  if (built)
    for (let i = 0; i < 7; i++) {
      const path = C(
        0.46,
        0.49,
        0.09,
        i % 2 ? '#c7ad8c' : '#dfc5a0',
        Math.sin(i * 1.41) * 0.24,
        0.01,
        2.48 + i * 0.52,
        {},
        7,
      );
      path.scale.x = 1.54;
      land.add(path);
    }
  for (const s of [-1, 1]) {
    if (built) {
      land.add(B(1.66, 0.4, 0.51, cedar, s * 1.81, 0, 1.64));
      for (let i = 0; i < 5; i++) land.add(at(rock(0.21, '#538344'), s * 1.81 + i * 0.27 - 0.54, 0.42, 1.62));
      if (lit.size || level >= 3)
        for (let i = 0; i < 7; i++)
          land.add(flower(s * 1.81 + i * 0.212 - 0.65, 1.61, i % 2 ? '#ff7073' : cream).translateY(0.36));
    }
    if (level >= 3)
      for (let i = 0; i < 9; i++)
        land.add(flower(s * (1.18 + i * 0.18), 5.03 + seed(i) * 0.52, i % 2 ? '#e86e91' : '#ffc334'));
    if (level >= 7) {
      land.add(B(5.48, 0.15, 0.12, cedar, s * 3.83, 0.49, 5.72));
      for (let i = 0; i < 10; i++) land.add(B(0.25, 0.8, 0.15, '#efe0bf', s * (1.25 + i * 0.58), 0, 5.74));
    }
    if (expanded)
      for (let i = 0; i < 3; i++) {
        const x = s * (1.2 + i * 1.25),
          z = -6.6;
        land.add(C(0.14, 0.19, 1.66, timber, x, 0, z), at(rock(1, '#70a64a'), x, 2, z));
        for (let j = 0; j < 6; j++) land.add(at(rock(0.13, '#ff6542'), x + Math.sin(j) * 0.88, 2, z + Math.cos(j) * 0.88));
      }
    if (built)
      for (let i = 0; i < 3; i++) {
        const w = at(
          windowFrame(lit.has(['code', 'english', 'math', 'health', 'creator', 'money'][i + (s > 0 ? 3 : 0)]), false),
          s * (1.73 + i * 0.46),
          2.55,
          1.33,
        );
        w.scale.setScalar(0.26);
        land.add(w);
      }
  }
  if (level >= 7)
    land.add(
      C(0.09, 0.095, 1.1, timber, 1.37, 0, 5.31),
      B(0.72, 0.49, 0.57, '#c74935', 1.37, 1.03, 5.31),
      B(0.35, 0.06, 0.04, cream, 1.37, 1.31, 5.6),
    );
  if (level >= 14) {
    const pond = C(1.1, 1.21, 0.09, '#429aa4', -5.44, 0.025, 3.77, {}, 16);
    pond.scale.z = 0.76;
    land.add(pond);
    for (let i = 0; i < 11; i++)
      land.add(at(rock(0.22, stone), -5.44 + Math.sin(i * 0.572) * 1.1, 0.11, 3.77 + 0.83 * Math.cos(i * 0.572)));
    land.add(C(0.3, 0.31, 0.05, '#7fb749', -5.27, 0.12, 3.9), at(rock(0.13, '#ffa4ba'), -5.27, 0.24, 3.9));
  }
  if (level >= 365) {
    for (const x of [-1, 1]) for (const z of [-1, 1]) land.add(B(0.13, 2, 0.13, cedar, x * 0.99 - 3.83, 0, z * 0.84 - 0.32));
    land.add(at(cone(1.91, 1.37, '#3a7776', 4).rotateY(0.785), -3.83, 2.65, -0.32));
  }
  for (const r of v.rooms) {
    const [x, z] = sites[r.theme];
    land.add(at(landmark(r.theme, v.showcase ? 40 : r.checkins, r.lit, isHabit(r.name)), x, 0, z));
  }
  if (v.garden) {
    const { stage, trees } = v.garden;
    const planter = G(
      C(0.49, 0.36, 0.44, cedar),
      C(0.51, 0.51, 0.11, '#d99063', 0, 0.38, 0),
      C(0.43, 0.43, 0.09, timber, 0, 0.41, 0),
    );
    if (stage === 0) planter.add(at(rock(0.105, cream), 0, 0.55, 0));
    else {
      const h = [0, 0.32, 0.51, 0.68, 0.99, 1.19][stage] ?? 0.35;
      planter.add(C(stage >= 4 ? 0.075 : 0.03, 0.08, h, stage >= 4 ? timber : '#41864c', 0, 0.45, 0));
      for (const side of [-1, 1]) {
        const leaf = at(rock(0.23, '#70b93f'), side * 0.17, h + 0.37, 0);
        leaf.scale.y = 0.45;
        leaf.rotation.z = side * 0.55;
        planter.add(leaf);
        if (stage === 2) planter.add(at(rock(0.12, '#468d33'), side * 0.11, h + 0.54, 0));
      }
      if (stage === 3) {
        for (let i = 0; i < 6; i++)
          planter.add(at(rock(0.15, '#ff75a7'), Math.sin(i * 1.047) * 0.21, 1.22 + Math.cos(i * 1.047) * 0.21, 0));
        planter.add(at(rock(0.17, gold), 0, 1.22, 0.13));
      }
      if (stage >= 4) {
        planter.add(at(rock(0.61, '#579b42'), 0, h + 0.68, 0));
        if (stage === 5)
          for (let i = 0; i < 6; i++)
            planter.add(
              at(
                rock(0.13, '#ff5436'),
                0.54 * Math.sin(i * 1.047),
                h + 0.63 + 0.13 * Math.cos(i * 3),
                0.54 * Math.cos(i * 1.047),
              ),
            );
      }
    }
    land.add(at(planter, 3.62, 0.02, 4.45));
    // A border of miniature fruit trees records completed hours.
    for (let i = 0; i < Math.min(6, trees); i++) {
      const tree = G(
        C(0.06, 0.09, 0.68, timber),
        at(rock(0.43, '#679b32'), 0, 0.84, 0),
        at(rock(0.105, '#ff5532'), 0.2, 0.88, 0.34),
      );
      land.add(at(tree, -2.6 + i * 1.03, 0, -5.47));
    }
  }
  // Seasonal keepsakes hang under the door canopy.
  const charms = (!built ? [] : v.showcase ? [0, 1, 2, 3] : (v.growth?.charms ?? [])).map((i) => {
    const color = ['#7bddff', '#ff80ba', '#ffc136', '#ff642d'][i];
    const gem = shadowy(new T.Mesh(new T.OctahedronGeometry(0.13), mat(color, pane(color, true))));
    land.add(C(0.012, 0.012, 0.24, gold, i * 0.36 - 0.54, 2.52, 2.13));
    return at(gem, i * 0.36 - 0.54, 2.48, 2.13);
  });
  for (const charm of charms) land.add(charm);
  const { plots, rotors, work: plotWork } = village(land, v, ground, stage);
  const active = terrain.goalSites.find(m=>m.userData.goalId===v.workingGoal);
  const work = active ? {id:v.workingGoal, goal:v.workingGoal, x:active.position.x, z:active.position.z, scale:1.22, side:1,
    arrivals:[], step: v.goalSites.find(site=>site.id===v.workingGoal).stage * 4 } : plotWork;
  const crew = siteCrew(land, work);
  if (v.mess) for (let i = 0; i < 5; i++) land.add(B(0.39, 0.37, 0.36, cedar, -1.4 - 0.37 * i, 0, 4.1));
  const light = new T.DirectionalLight(night ? '#bdccff' : '#ffe4bf', night ? 1.07 : v.rain ? 1.03 : v.sunset ? 1.61 : 2.12);
  light.position.set(-8, v.sunset ? 6 : 14, 8);
  if (v.sunset) light.color.set('#ff9452');
  light.castShadow = true;
  Object.assign(light.shadow.camera, { left: -17, right: 17, top: 17, bottom: -17, near: 0.1, far: 48 });
  light.shadow.camera.updateProjectionMatrix();
  light.shadow.mapSize.set(1024, 1024);
  light.shadow.normalBias = 0.025;
  const porch = new T.PointLight('#ffad4c', night ? 12 : 3, 6);
  if (fire) porch.position.set(fire.position.x, 1.04, fire.position.z);
  else porch.position.set(0, 2.1, 2.53);
  scene.add(
    land,
    house,

    light,
    porch,
    new T.HemisphereLight(night ? '#c0c8ff' : '#fff7e6', '#c89882', night ? 0.86 : 1.46),
  );
  const smoke = Array.from({ length: perfect ? 6 : 3 }, () => at(rock(0.25, '#d2cad2'), 1.24, chimney, -1.87));
  const flies = Array.from({ length: v.garden?.fireflies ? 9 : night ? 5 : 0 }, () => at(glow('#fff561', 0.54), 0, 0, 0));
  for (const fly of flies) land.add(fly);
  const butterflies = Array.from({ length: lit.size + 1 + (v.garden?.butterflies ? 3 : 0) }, (_, i) =>
    G(...[-1, 1].map((s) => at(rock(0.115, i > lit.size ? '#48beff' : i % 2 ? '#ffa241' : '#ff829b'), s * 0.107, 0, 0))),
  );
  const particles = new T.BufferGeometry();
  const rain = !winter && v.rain;
  const points = new Float32Array((winter || rain ? 245 : 26) * 3);
  for (let i = 0; i < points.length; i++) points[i] = (seed(i) - 0.5) * 16;
  particles.setAttribute('position', new T.BufferAttribute(points, 3));
  const streaks = rain ? new Float32Array(points.length * 2) : null;
  if (streaks) particles.setAttribute('position', new T.BufferAttribute(streaks, 3));
  const motes = rain
    ? new T.LineSegments(particles, new T.LineBasicMaterial({ color: '#badeff', transparent: true, opacity: 0.64 }))
    : new T.Points(
        particles,
        new T.PointsMaterial({
          color: winter ? '#ffffff' : '#ffe987',
          size: 0.064,
          transparent: true,
          opacity: 0.82,
        }),
      );
  scene.add(...smoke, ...butterflies, motes);
  const can = G(C(0.14, 0.14, 0.23, '#4091a4'), B(0.27, 0.06, 0.08, '#4091a4', 0.22, 0.11, 0));
  const drops = Array.from({ length: 4 }, () => rock(0.042, '#80ddff'));
  scene.add(can, ...drops);
  const owned = [house, land, can, ...drops, motes, ...smoke, ...butterflies];
  return {
    goalSites: terrain.goalSites,
    span: terrain.span,
    days: terrain.days,
    act: routines(v, land, stage, work),
    scene,
    stage,
    house,
    cap,
    plots,
    work,
    perfect,
    level,
    tick(t, dt) {
      terrain.tick(t);
      if (flame) {
        flame.scale.y = 0.94 + 0.12 * Math.sin(t * 9) + 0.07 * Math.cos(t * 17);
        porch.intensity = (night ? 16 : 5) * flame.scale.y;
      }
      for (const r of rotors) r.rotation.z = t * r.userData.spin;
      if (this.buddy && crew) this.job = crew(this.buddy, t, dt, this.task === 'build');
      flies.forEach((o, i) =>
        o.position.set(3.8 + Math.cos(i * 3 + t), 1.4 + 0.45 * Math.sin(i + t * 2), 4.25 + 0.87 * Math.cos(t + i)),
      );
      charms.forEach((g) => (g.rotation.y = t));
      const watering = this.task === 'water';
      can.visible = watering;
      if (watering) {
        can.position.copy(this.buddy.position).add(new T.Vector3(0.34, 0.41, 0.12));
        can.rotation.z = -0.32;
      }
      drops.forEach((drop, i) => {
        drop.visible = watering;
        if (watering) {
          const u = (t * 1.8 + i / 4) % 1;
          drop.position.copy(can.position).add(new T.Vector3(0.33 + u * 0.14, -u * u * 0.38, -u * 0.32));
        }
      });
      smoke.forEach((o, i) => {
        const u = (t * 0.33 + i / 6) % 1;
        o.position.set((fire?.position.x ?? 1.24) - u * u, chimney + 0.23 + u * 2.64, fire?.position.z ?? -1.87);
        o.scale.setScalar(Math.sin(u * Math.PI) * 1.4);
      });
      butterflies.forEach((o, i) => {
        o.position.set(4.3 * Math.sin(t * 0.38 + i * 4), 0.88 + 0.24 * Math.cos(3 * t + i), 3.81 + 0.61 * Math.sin(t + i));
        o.scale.y = 0.19 + 0.81 * Math.abs(Math.sin(t * 11 + i));
        o.rotation.z = Math.sin(t * 3) * 0.35;
      });
      for (let i = 1; i < points.length; i += 3) {
        points[i] -= dt * (winter ? 0.71 : rain ? 6 : -0.29);
        if (points[i] < 0) points[i] += 8;
        if (points[i] > 8) points[i] -= 8;
        if (streaks) {
          const j = (i - 1) * 2;
          streaks[j] = points[i - 1];
          streaks[j + 1] = points[i];
          streaks[j + 2] = points[i + 1];
          streaks[j + 3] = points[i - 1] + 0.062;
          streaks[j + 4] = points[i] + 0.44;
          streaks[j + 5] = points[i + 1];
        }
      }
      particles.attributes.position.needsUpdate = true;
    },
    dispose() {
      for (const root of owned)
        root.traverse((o) => {
          if (o.userData.ownMaterial) {
            o.material.map.dispose();
            o.material.dispose();
          }
          if (o.isInstancedMesh) o.dispose();
          if (!o.isSprite) o.geometry?.dispose();
          else o.material.dispose();
        });
      light.shadow.dispose();
      motes.material.dispose();
    },
  };
}
