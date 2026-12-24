import { landmarks, villageCounts, type DistrictView } from './village';

import { assignThemes, MAX_ROOMS, type ThemeId } from './house/themes';
import { dateKey, uid, type State } from './store';
import { elapsed } from './together';
import type { Pet } from './pet';

const plans: Record<ThemeId | 'care', [string, number][]> = {
  code: [
    ['desk', 45],
    ['chair', 30],
    ['setup', 90],
    ['arcade', 150],
  ],
  math: [
    ['studyDesk', 45],
    ['chalkboard', 60],
    ['globe', 30],
  ],
  english: [
    ['bookshelf', 45],
    ['readingNook', 75],
    ['englishBoard', 60],
  ],
  health: [
    ['dumbbells', 30],
    ['bench', 45],
    ['bike', 75],
    ['treadmill', 120],
  ],
  creator: [
    ['mic', 30],
    ['camera', 60],
    ['piano', 120],
  ],
  money: [
    ['cabinet', 30],
    ['salesDesk', 60],
    ['safe', 90],
  ],
  care: [
    ['bigPlant', 30],
    ['beanbag', 45],
    ['aquarium', 90],
  ],
};
export const crafted = new Set(
  Object.values(plans)
    .flat()
    .map(([id]) => id),
);
// Each step is five percent of the saved construction time. Completion is handled by advance.
export const phaseStarts = [0, 2, 5, 9, 13, 17];
export function constructionStep(seconds: number, minutes: number) {
  return Math.min(19, Math.floor(seconds / (minutes * 3)));
}
export function siteKind(id: string) {
  if (['bigPlant', 'readingNook', 'dumbbells'].includes(id)) return 'garden';
  if (['aquarium', 'treadmill'].includes(id)) return 'pond';
  if (['setup', 'globe'].includes(id)) return 'tower';
  if (['cabinet', 'arcade', 'piano'].includes(id)) return 'stall';
  return 'house';
}
const stages = {
  house: ['Clearing ground', 'Laying stone', 'Raising the frame', 'Fitting walls', 'Roofing', 'Finishing touches'],
  garden: ['Clearing weeds', 'Turning soil', 'Preparing beds', 'Planting', 'Watering', 'Growing'],
  pond: ['Marking the edge', 'Digging', 'Laying stones', 'Sealing the basin', 'Filling with water', 'Planting lilies'],
  tower: ['Clearing ground', 'Laying stone', 'Raising the tower', 'Fitting supports', 'Installing the core', 'Calibrating'],
  stall: ['Clearing ground', 'Laying the floor', 'Raising posts', 'Fitting the counter', 'Hanging the canopy', 'Setting up'],
};
export function siteTask(id: string, phase: number) {
  if (phase === 5) {
    if (id === 'chair') return 'Fitting paddles';
    if (id === 'bike') return 'Mounting sails';
    if (id === 'studyDesk') return 'Aligning the telescope';
    if (id === 'cabinet') return 'Stocking produce';
  }
  return stages[siteKind(id)][phase];
}
export type Work = { selected: string; seconds: Record<string, number>; counts: Record<string, number> };
export type Keepsake = {
  goalId?: string;
  photoId?: string;
  day: string;
  id: string;
  buddy?: Pet;
  goal: string;
  village?: boolean;
  stored: boolean;
};
export function blueprints(s: State, index: number) {
  const d = s.districts[index];
  const start = index - (index % MAX_ROOMS);
  const theme = /self[ -]?care|meditat|mindful|journal|wellness|relax|routine/i.test(d.name)
    ? 'care'
    : (assignThemes(s.districts.slice(start, start + MAX_ROOMS))[index % MAX_ROOMS] ?? 'english');
  const items = plans[theme].slice();
  // Keep existing work accessible even if the goal is renamed.
  const work = s.workshop?.[d.id];
  for (const id of Object.keys(work?.seconds ?? {})) {
    const old = Object.values(plans)
      .flat()
      .find(([key]) => key === id);
    if (old && !items.some(([key]) => key === id)) items.push(old);
  }
  return items;
}
export function project(s: State, index: number) {
  const d = s.districts[index],
    work = s.workshop?.[d.id],
    list = blueprints(s, index);
  const [id, minutes] = list.find(([key]) => key === work?.selected) ?? list[0];
  const seconds = work?.seconds[id] ?? 0;
  const step = constructionStep(seconds, minutes);
  const phase = phaseStarts.filter((n) => step >= n).length - 1;
  return { id, minutes, seconds, step, phase, name: landmarks[id][1] };
}
export function selectPlan(s: State, index: number, id: string) {
  if (!s.districts[index] || s.focus || !blueprints(s, index).some(([key]) => key === id)) return false;
  const work = ((s.workshop ??= {})[s.districts[index].id] ??= { selected: id, seconds: {}, counts: {} });
  work.selected = id;
  work.seconds[id] ??= 0;
  return true;
}
export function plots(s: State, highlight?: string, preview = false): DistrictView[] {
  const counts = villageCounts(s);
  const visible: DistrictView[] = s.districts.map((d, i) => {
    const { id, phase, seconds } = project(s, i);
    if (preview) return { completed: Object.fromEntries(blueprints(s, i).map(([key]) => [key, 3])) };
    const active = s.focus?.goal === d.id;
    const browsing = !s.focus && String(i) === highlight;
    const sites: Record<string, number> = {};
    for (const [key, minutes] of blueprints(s, i)) {
      const saved = s.workshop?.[d.id]?.seconds[key] ?? 0;
      if (saved > 0 || (active && key === id)) sites[key] = constructionStep(saved, minutes);
    }
    return {
      completed: counts[i],
      sites,
      active,
      project: browsing || active || seconds ? id : undefined,
      phase,
      highlight: browsing,
    };
  });
  // Only the first rooms have visible plots. Archived work still counts for home upgrades.
  if (!preview) for (const d of s.archived ?? []) visible.push({ completed: s.workshop?.[d.id]?.counts ?? {} });
  return visible;
}
// The timer owns its checkpoint. Reloading or stopping cannot credit the same seconds twice.
export function advance(s: State, now = Date.now()) {
  const finished: Keepsake[] = [];
  const f = s.focus;
  if (!f) return finished;
  const i = s.districts.findIndex((d) => d.id === f.goal);
  if (i < 0) return finished;
  let delta = elapsed(f, now) - (f.credited ?? 0);
  if (delta <= 0) return finished;
  const work = ((s.workshop ??= {})[f.goal] ??= { selected: project(s, i).id, seconds: {}, counts: {} });
  while (delta > 0) {
    const { id, minutes, seconds } = project(s, i);
    const amount = Math.min(delta, minutes * 60 - seconds);
    f.credited = (f.credited ?? 0) + amount;
    work.seconds[id] = seconds + amount;
    delta -= amount;
    if (work.seconds[id] < minutes * 60) break;
    const card = {
      day: dateKey(new Date(f.start + f.credited * 1000)),
      id,
      goal: s.districts[i].name,
      goalId: f.goal,
      photoId: uid(),
      buddy: s.pet ? { ...s.pet } : undefined,
      stored: false,
      village: true,
    };
    (s.builds ??= []).push(card);
    finished.push(card);
    (f.completed ??= []).push(card.photoId);
    work.seconds[id] = 0;
    work.counts[id] = (work.counts[id] ?? 0) + 1;
    const list = blueprints(s, i);
    work.selected = (list.find(([key]) => !work.counts[key]) ??
      list[(list.findIndex(([key]) => key === id) + 1) % list.length])[0];
  }
  return finished;
}
export function projectCard(s: State, index: number) {
  const p = project(s, index);
  return `<div class="work-progress" data-project="${p.id}" data-phase="${p.phase}" data-step="${p.step}"><span>${landmarks[p.id][0]}</span><div><b>${p.name}</b> · ${Math.floor(p.seconds / 60)} / ${p.minutes} min<progress max="${p.minutes * 60}" value="${p.seconds}"></progress><small>${s.workshop?.[s.districts[index].id]?.counts[p.id] ? 'Upgrading' : siteTask(p.id, p.phase)} · ${Math.ceil(p.minutes - p.seconds / 60)} min left</small></div></div>`;
}

export const finishes = [
  { id: 'natural', name: 'Original', color: '#c79664', price: 0 },
  { id: 'walnut', name: 'Walnut', color: '#794128', price: 15 },
  { id: 'mint', name: 'Mint', color: '#4bcab2', price: 20 },
  { id: 'lilac', name: 'Lilac', color: '#a977f4', price: 25 },
];
export function craftedItems(s: State) {
  return [...new Set(villageCounts(s).flatMap((c) => Object.keys(c)))].filter((id) => crafted.has(id));
}
