import { landmarkThumb } from './house/landmarks.js';
import { landmarks, decorations, gardenSlots, outdoorRewards } from './village';
import { finishes, craftedItems, blueprints, project } from './workshop';
// Project selection, garden storage and landmark colors.
import { ITEM } from './catalog';
import { coins } from './economy';

import { thumb } from './house/models.js';

import { esc, type State } from './store';

export type TimerDraft = { task?: string; custom?: string; fromPicker?: boolean };
export type BuildUI =
  { tab: 'plans'; zone: string; choice: string; draft: TimerDraft; msg: string } | { tab: 'rooms' | 'colors'; msg: string };

const pic = (id: string) => `<span class="th" data-th="${id}">${ITEM[id]?.emoji ?? '📦'}</span>`;

/** Swap emoji for rendered thumbnails a few at a time, so opening the shop stays snappy. */
export function fillThumbs(root: HTMLElement) {
  const todo = [...root.querySelectorAll<HTMLElement>('[data-th],[data-landmark]')];
  const step = () => {
    const t0 = performance.now();
    while (todo.length && performance.now() - t0 < 12) {
      const el = todo.shift()!;
      if (!el.isConnected) continue;
      const url = el.dataset.landmark ? landmarkThumb(el.dataset.landmark) : thumb(el.dataset.th!);
      if (url) el.innerHTML = `<img src="${url}" alt="">`;
      delete el.dataset.th;
    }
    if (todo.length) requestAnimationFrame(step);
  };
  step();
}

export function buildPanel(s: State, ui: BuildUI, _valid: boolean) {
  const c = coins(s);
  if (ui.tab === 'plans') {
    const i = Number(ui.zone),
      d = s.districts[i],
      current = project(s, i),
      work = s.workshop?.[d.id];
    return `<section class="panel build picker" data-tab="plans" data-zone="${i}">
      <div class="route-head"><button class="back-btn" data-b="done">← Back to timer</button><span>${esc(d.emoji)} ${esc(d.name)}</span></div>
      <h3>Choose a building</h3>
      <p class="hint">Tap to preview. Your progress stays saved.</p>
      <div class="cards plans">${blueprints(s, i)
        .map(([id, min]) => {
          const left = Math.ceil(min - (work?.seconds[id] ?? 0) / 60);
          return `<button class="card" data-b="plan" data-arg="${id}" aria-pressed="${ui.choice === id}">
          <span class="th" data-landmark="${id}">${landmarks[id][0]}</span>
          <b>${landmarks[id][1]}</b><small>${current.id === id ? 'Current · ' : work?.counts[id] ? 'Upgrade · ' : ''}${left} min${work?.seconds[id] ? ' left' : ''}</small></button>`;
        })
        .join('')}</div>
      <div class="pick-action"><button class="primary wide" data-b="confirm">${ui.choice === current.id ? 'Keep' : 'Choose'} ${landmarks[ui.choice][1]}</button></div>
    </section>`;
  }
  const head = `<div class="route-head"><button class="back-btn" data-b="done">← Back to menu</button><span class="coins">🪙 ${c}</span></div>
 <h3>Village shop</h3>
 <div class="tabs">${[
   ['rooms', 'Decorations'],
   ['colors', 'Building colors'],
 ]
   .map(([key, label]) => `<button class="${ui.tab === key ? 'on' : ''}" data-b="tab" data-arg="${key}">${label}</button>`)
   .join('')}</div>
 ${ui.msg ? `<p class="build-msg" role="status">${esc(ui.msg)}</p>` : ''}`;
  let body = '';
  if (ui.tab === 'colors') {
    body = `${!craftedItems(s).length ? '<p class="muted">Finish your first building to unlock colors.</p>' : ''}
 ${craftedItems(s)
   .map(
     (id) => `<details data-section="color-${id}"><summary>${landmarks[id][0]} ${landmarks[id][1]} · Change color</summary>
 <p class="muted small">Buy a color once to use it on any building.</p><div class="swatches">${finishes
   .map((f) => {
     const on = (s.finishes?.[id] ?? 'natural') === f.id;
     return `<button class="swatch ${on ? 'on' : ''}" data-b="finish" data-arg="${id}:${f.id}" style="--sw:${f.color}"><i></i><span>${f.name}</span><small>${on ? 'In use' : !f.price || s.owned.includes('finish:' + f.id) ? 'Owned' : '🪙 ' + f.price}</small></button>`;
   })
   .join('')}</div></details>`,
   )
   .join('')}`;
  } else {
    const placed = outdoorRewards(s);
    const owned = Object.keys(s.inventory).filter(
      (id) => s.inventory[id] > 0 && (decorations.includes(id) || ITEM[id]?.where === 'out'),
    );
    const card = (id: string, action: string, label: string, arg = id) =>
      `<button class="card" data-b="${action}" data-arg="${esc(arg)}">${pic(id)}<b>${esc(ITEM[id].name)}</b><span class="price">${label}</span></button>`;
    body = `<p class="muted small">${placed.length} of ${gardenSlots.length} garden spots filled. You keep items you put away.</p>
 ${placed.length ? '<h4>In your garden</h4><div class="cards">' + placed.map((x) => card(x.id, 'store', 'Put away', x.uid)).join('') + '</div>' : ''}
 ${owned.length ? '<h4>Ready to place</h4><div class="cards">' + owned.map((id) => card(id, 'take', 'Place · ×' + s.inventory[id])).join('') + '</div>' : ''}
 <h4>Garden shop</h4><p class="muted small">Buy to place immediately. Finish focus timers to earn coins.</p><div class="cards">${decorations
   .filter((id) => id !== 'trophy')
   .map((id) => card(id, 'buy', '🪙 ' + ITEM[id].price))
   .join('')}</div>`;
  }
  return `<div class="panel build" data-tab="${ui.tab}">${head}${body}</div>`;
}
