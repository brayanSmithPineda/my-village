import type { State } from './store';

// The keys stay stable for saves made before the village update.
export const landmarks: Record<string, [string, string]> = {
  desk: ['🛠️', 'Workshop'],
  chair: ['⚙️', 'Waterwheel'],
  setup: ['⚡', 'Power tower'],
  arcade: ['🎪', 'Arcade tent'],
  studyDesk: ['🔭', 'Observatory'],
  chalkboard: ['🏫', 'Schoolhouse'],
  globe: ['🪐', 'Orrery'],
  bookshelf: ['📚', 'Library'],
  readingNook: ['🌳', 'Reading grove'],
  englishBoard: ['📮', 'Post office'],
  dumbbells: ['🥕', 'Garden beds'],
  bench: ['🌿', 'Greenhouse'],
  bike: ['🌬️', 'Windmill'],
  treadmill: ['🏊', 'Spring pool'],
  mic: ['🎨', 'Art studio'],
  camera: ['🎬', 'Cinema'],
  piano: ['🎼', 'Bandstand'],
  cabinet: ['🍎', 'Market stall'],
  salesDesk: ['🏦', 'Town hall'],
  safe: ['🕰️', 'Clock tower'],
  bigPlant: ['🌸', 'Blossom tree'],
  beanbag: ['🍵', 'Tea house'],
  aquarium: ['🪷', 'Lily pond'],
};
export const plotCenters = [
  [-8, -4],
  [8, -4],
  [-8, 2],
  [8, 2],
  [-4.5, 7.6],
  [4.5, 7.6],
];
export const gardenSlots = [
  [-2.4, 7.6],
  [2.4, 7.6],
  [-8.3, 7.3],
  [8.3, 7.3],
  [-6, -7.4],
  [6, -7.4],
  [-3, -7.4],
  [3, -7.4],
];
export const decorations = [
  'tree',
  'pine',
  'bush',
  'flowers',
  'fence',
  'lampPost',
  'parkBench',
  'mailbox',
  'bbq',
  'fountain',
  'doghouse',
  'trophy',
  'plant',
  'cat',
  'dog',
];
export type DistrictView = {
  completed: Record<string, number>;
  project?: string;
  phase?: number;
  sites?: Record<string, number>;
  active?: boolean;
  highlight?: boolean;
};
export function villageCounts(s: State) {
  return s.districts.map((d) => s.workshop?.[d.id]?.counts ?? {});
}
export function outdoorRewards(s: State) {
  return s.placed.filter((p) => p.zone === 'yard');
}

export const homeUpgrades = [
  [1, 'Foundation'],
  [2, 'Timber frame'],
  [3, 'Finished home'],
  [4, 'Porch lanterns'],
  [5, 'Covered veranda'],
  [6, 'Sunroom'],
  [12, 'Upper floor'],
  [20, 'Village flag'],
] as const;
export function buildTotal(plots: DistrictView[] = []) {
  return plots.reduce((n, p) => n + Object.values(p.completed).reduce((sum, count) => sum + Number(count), 0), 0);
}
export const stageNames = ['Campsite', 'Foundation', 'Timber frame', 'Finished home'];
export const stageDays = [0, 3, 7, 14];
export function homeStage(total: number, days = 0) {
  return Math.min(3, Math.max(total, stageDays.filter((d) => days >= d).length - 1));
}
export function houseProgress(plots: DistrictView[] = [], days = 0) {
  const total = buildTotal(plots);
  const next = homeUpgrades.find(([n]) => n > Math.max(total, homeStage(total, days)));
  return { total, next };
}
