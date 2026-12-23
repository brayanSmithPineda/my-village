import { dateKey, floorsByDistrict, type State } from '../store';
import { assignThemes, UNLOCK, type ThemeId } from './themes';

export const HOMES = {
  cabin: 'Forest cabin',
  cottage: 'Medieval cottage',
  japan: 'Japanese farmhouse',
  modern: 'Modern villa',
  tower: 'City apartment',
  neon: 'Cyberpunk loft',
  island: 'Floating island',
};
export type Home = keyof typeof HOMES;
export const milestones = [
  [3, 'Flower borders'],
  [7, 'Front fence & mailbox'],
  [14, 'Lily pond'],
  [30, 'Sunroom'],
  [90, 'Upper floor'],
  [180, 'Orchard terrace'],
  [365, 'Estate pavilion'],
] as const;

export const zones: Record<ThemeId, string> = {
  code: 'Solar workshop',
  english: 'Little library',
  math: 'Telescope deck',
  health: 'Kitchen garden',
  creator: 'Painting studio',
  money: 'Golden lanterns',
};
// Check-ins grow each plot. Only outdoor keepsakes go into storage.
export const prizes = (_theme: ThemeId) => [
  'flowers',
  'bush',
  'lampPost',
  'pine',
  'parkBench',
  'tree',
  'mailbox',
  'fountain',
  'doghouse',
  'trophy',
];
export function grantFurniture(s: State) {
  const counts = floorsByDistrict(s),
    claimed = new Set(s.furnitureAwards),
    earned: string[] = [];
  assignThemes(s.districts).forEach((theme, i) => {
    const goal = s.districts[i].id;
    prizes(theme).forEach((id, j) => {
      const key = 'award-' + goal + '-' + UNLOCK[j];
      if ((counts[goal] ?? 0) < UNLOCK[j] || claimed.has(key)) return;
      s.inventory[id] = (s.inventory[id] ?? 0) + 1;
      claimed.add(key);
      earned.push(id);
    });
  });
  s.furnitureAwards = [...claimed];
  return earned;
}
export const charms = ['Winter crystal', 'Spring blossom', 'Summer sun', 'Autumn ember'];
export type Growth = { best: number; days: number; level: number; charms: number[] };
export const levelFor = (best: number, days: number) => Math.max(best, Math.floor(days / 2));
export function historyOf(checkins: State['checkins'], today = dateKey()) {
  let previous = -Infinity,
    run = 0,
    best = 0;
  const counts: Record<string, number> = {};
  const seasonDays = [0, 0, 0, 0];
  return Object.keys(checkins)
    .filter((k) => k <= today && checkins[k].length)
    .sort()
    .map((day, i) => {
      const stamp = Date.parse(day + 'T00:00:00Z');
      run = stamp - previous === 86400000 ? run + 1 : 1;
      previous = stamp;
      best = Math.max(best, run);
      for (const id of new Set(checkins[day])) counts[id] = (counts[id] ?? 0) + 1;
      seasonDays[Math.floor((Number(day.slice(5, 7)) % 12) / 3)]++;
      const charms = seasonDays.flatMap((n, i) => (n >= 3 ? [i] : []));
      return { day, best, charms, days: i + 1, level: levelFor(best, i + 1), counts: { ...counts }, lit: checkins[day] };
    });
}
export function growthOf(checkins: State['checkins'], history = historyOf(checkins)): Growth {
  const { best = 0, days = 0, level = 0, charms = [] } = history.at(-1) ?? {};
  return { best, days, level, charms };
}

// A habit can occupy any of the six rooms, while its garden gets a fruit tree.
export const isHabit = (name: string) => /\b(habits?|routine|meditat\w*|mindful\w*|journaling)\b/i.test(name);
export const zoneLabel = (name: string, theme: ThemeId) => (isHabit(name) ? 'Habit grove' : zones[theme]);

export function nextPrize(s: State, index: number) {
  const d = s.districts[index];
  const theme = assignThemes(s.districts)[index];
  const count = floorsByDistrict(s)[d.id] ?? 0;
  const i = UNLOCK.findIndex((n) => n > count && !s.furnitureAwards?.includes(`award-${d.id}-${n}`));
  return { zone: zoneLabel(d.name, theme), count, target: UNLOCK[i], item: prizes(theme)[i] };
}
