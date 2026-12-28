import type { Goal } from './goals';
import type { State } from './store';
import { t } from './i18n';
// @ts-ignore WebGL models shared with the village.
import { goalThumb } from './house/monuments.js';
// @ts-ignore Shared buddy renderer.
import { petThumb } from './house/pet3d.js';

const skies = {
  academy: ['#4774be', '#ffce9b', '#967cac', '#545793', '#283466'],
  tree: ['#369eaa', '#ffe999', '#7fb797', '#29877b', '#145361'],
  castle: ['#7448aa', '#ffad94', '#bc7093', '#834689', '#422965'],
  theater: ['#b04373', '#ffcc8b', '#c45866', '#803453', '#4a203d'],
  airport: ['#2083c4', '#ffdfba', '#80b3c8', '#5276ac', '#2b457f'],
  stadium: ['#15718d', '#fff2a5', '#7ca89b', '#297781', '#15455d'],
  tower: ['#323885', '#fd9992', '#8e669b', '#55448a', '#282353'],
};
const cache = new Map<string, string>();
export function scene(type: Goal['monument']) {
  if (cache.has(type)) return cache.get(type)!;
  const c = document.createElement('canvas');
  c.width = 960;
  c.height = 500;
  const x = c.getContext('2d')!;
  const [top, horizon, far, near, ink] = skies[type];
  const grad = x.createLinearGradient(0, 0, 0, 350);
  grad.addColorStop(0, top);
  grad.addColorStop(1, horizon);
  x.fillStyle = grad;
  x.fillRect(0, 0, 960, 500);
  function disc(a: number, b: number, r: number, color: string) {
    x.fillStyle = color;
    x.beginPath();
    x.arc(a, b, r, 0, 7);
    x.fill();
  }
  for (let i = 1; i <= 60; i++) disc((i * 173) % 960, (i * i * 19) % 215, i % 4 === 0 ? 2 : 1, '#fff9');
  for (const r of [134, 105, 77]) disc(211, 174, r, r === 77 ? '#fff1bd' : '#ffe3b426');
  function shape(color: string, ...points: number[]) {
    x.fillStyle = color;
    x.beginPath();
    for (let j = 0; j < points.length; j += 2) x.lineTo(points[j], points[j + 1]);
    x.closePath();
    x.fill();
  }
  for (const [a, b] of [
    [48, 155],
    [340, 110],
    [719, 142],
    [870, 78],
  ]) {
    for (let j = 0; j < 4; j++) disc(a + j * 23, b, 15 + (j % 3) * 6, '#fff5');
    shape('#fffcdf88', a - 85, b + 10, a + 40, b - 6, a + 134, b + 10);
  }
  for (const [a, b] of [
    [0, 177],
    [210, 224],
    [363, 134],
    [620, 173],
    [875, 126],
  ]) {
    shape(far, a - 248, 357, a, b, a + 237, 357);
    shape('#3b326c44', a, b, a + 237, 357, a + 60, 357);
    shape(
      '#fff6dcaa',
      a - 58,
      b + ((357 - b) * 58) / 248,
      a,
      b,
      a + 49,
      b + ((357 - b) * 49) / 237,
      a + 10,
      b + 20,
      a - 6,
      b + 34,
      a - 22,
      b + 26
    );
  }
  shape(near, 0, 198, 239, 315, 423, 237, 657, 323, 960, 185, 960, 500, 0, 500);
  x.fillStyle = horizon;
  x.fillRect(0, 326, 960, 174);
  for (let i = 0; i < 40; i++)
    shape(
      i % 3 ? '#fff6' : near,
      180 + ((i * 137) % 740),
      330 + i * 4,
      262 + ((i * 137) % 740),
      330 + i * 4,
      191 + ((i * 137) % 740),
      333 + i * 4
    );
  for (const dir of [-1, 1]) {
    x.save();
    if (dir === 1) {
      x.translate(960, 0);
      x.scale(-1, 1);
    }
    shape(ink, 0, 281, 500, 466, 502, 500, 0, 500);
    for (let i = 0; i < 15; i++) {
      const a = i * 26,
        b = 295 + i * 10,
        h = 190 - i * 12 + ((i * 23) % 55);
      for (let j = 0; j < 3; j++) {
        const w = h * (0.21 - 0.04 * j);
        shape(ink, a - w, b - j * h * 0.21, a, b - h * (0.61 + j * 0.21), a + w, b - j * h * 0.21);
      }
    }
    x.restore();
  }
  const src = c.toDataURL('image/jpeg', 0.9);
  cache.set(type, src);
  return src;
}
export const buddy = (s: State) => (s.pet ? petThumb(s.pet.species, s.pet.color) || '' : '');
export function landscape(type: Goal['monument'], stage = 4, photo?: string) {
  return `<div class="vista"><img alt="" src="${photo || scene(type)}">${
    photo ? '' : `<img class="model" alt="" src="${goalThumb(type, stage) || ''}">`
  }</div>`;
}
// Resize user photos locally. Only store an opaque media ID in synced state.
export async function photo(id: string, value?: string): Promise<string | undefined> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('village-vision', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('photos');
    req.onerror = () => reject(req.error);
    req.onsuccess = () => {
      const db = req.result,
        tx = db.transaction('photos', value ? 'readwrite' : 'readonly'),
        store = tx.objectStore('photos');
      const op = value ? store.put(value, id) : store.get(id);
      tx.oncomplete = () => resolve(op.result);
      tx.onabort = () => reject(tx.error);
      db.close();
    };
  });
}
export async function resize(file: File) {
  const img = await createImageBitmap(file);
  const c = document.createElement('canvas');
  c.width = 960;
  c.height = 500;
  const scale = Math.max(960 / img.width, 500 / img.height),
    w = img.width * scale,
    h = img.height * scale;
  c.getContext('2d')!.drawImage(img, (960 - w) / 2, (500 - h) / 2, w, h);
  img.close();
  return c.toDataURL('image/jpeg', 0.85);
}
export async function poster(s: State, title: string, goals: Goal[]) {
  const c = document.createElement('canvas');
  c.width = 1080;
  c.height = 1920;
  const x = c.getContext('2d')!;
  const draw = async (src: string, a: number, b: number, w: number, h: number) => {
    if (!src) return;
    const img = new Image();
    img.src = src;
    await img.decode();
    x.drawImage(img, a, b, w, h);
  };
  x.fillStyle = '#111931';
  x.fillRect(0, 0, 1080, 1920);
  await draw(scene('castle'), 0, 0, 1080, 562);
  const fade = x.createLinearGradient(0, 70, 0, 555);
  fade.addColorStop(0, '#11193175');
  fade.addColorStop(1, '#111931');
  x.fillStyle = fade;
  x.fillRect(0, 0, 1080, 565);
  await draw(buddy(s), 735, 60, 275, 275);
  x.fillStyle = '#fff';
  x.font = 'bold 90px system-ui';
  x.fillText(title, 64, 210, 650);
  x.font = '42px system-ui';
  x.fillText(t('The life I’m building'), 68, 293);
  const rows = goals.length <= 2 ? goals.length : Math.ceil(goals.length / 2);
  const h = 1360 / rows - 24;
  for (const [i, g] of goals.entries()) {
    const wide = goals.length <= 2 || (i === goals.length - 1 && i % 2 === 0);
    const a = wide ? 60 : 60 + (i % 2) * 492,
      b = 405 + (goals.length <= 2 ? i : Math.floor(i / 2)) * (h + 24),
      w = wide ? 960 : 468;
    x.save();
    x.beginPath();
    x.roundRect(a, b, w, h, 36);
    x.clip();
    const backdropW = Math.max(w, h * 1.92);
    await draw(scene(g.monument), a + (w - backdropW) / 2, b, backdropW, h);
    const size = Math.min(h * 0.74, w * 0.88);
    await draw(goalThumb(g.monument, 4, 864) || '', a + (w - size) / 2, b + (h - size) * 0.34, size, size);
    const shadow = x.createLinearGradient(0, b + h - 180, 0, b + h);
    shadow.addColorStop(0, '#11193100');
    shadow.addColorStop(1, '#0a102bf5');
    x.fillStyle = shadow;
    x.fillRect(a, b + h - 180, w, 180);
    x.fillStyle = 'white';
    x.font = wide ? 'bold 58px system-ui' : 'bold 39px system-ui';
    x.textAlign = 'center';
    const text = Array.from(g.title);
    if (text.length > 20) {
      const center = Math.ceil(text.length / 2);
      const mid =
        text.reduce((best, ch, i) => (ch === ' ' && Math.abs(center - i) < Math.abs(center - best) ? i : best), 0) ||
        center;
      x.fillText(text.slice(0, mid).join(''), a + w / 2, b + h - (wide ? 118 : 79), w - 44);
      x.fillText(text.slice(mid).join('').trimStart(), a + w / 2, b + h - (wide ? 46 : 32), w - 44);
    } else x.fillText(g.title, a + w / 2, b + h - (wide ? 66 : 46), w - 44);
    x.restore();
  }
  x.font = 'bold 36px system-ui';
  x.fillStyle = '#ffce62';
  x.textAlign = 'center';
  x.fillText('✦   My Village   ✦', 540, 1830);
  return c.toDataURL('image/png');
}
