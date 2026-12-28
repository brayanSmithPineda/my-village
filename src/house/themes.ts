import type { Weather } from '../weather';
import type { DistrictView } from '../village';
import type { SharedGarden, Outfit } from '../together';
import type { Growth, Home } from './growth';
// Goals become rooms. Each room gets a furniture theme picked from the goal's name.
import type { Placed } from '../grid';
import type { Decor, District } from '../store';

export type ThemeId = 'code' | 'english' | 'math' | 'creator' | 'health' | 'money';

export const MAX_ROOMS = 6;

/** A new piece of furniture unlocks at each of these check-in counts: fast at first, harder later. */
export const UNLOCK = [1, 3, 7, 14, 30, 50, 80, 120, 170, 230];
export const itemsFor = (checkins: number) => UNLOCK.filter((u) => checkins >= u).length;
export const nextUnlock = (checkins: number) => UNLOCK.find((u) => u > checkins) ?? null;

export const THEMES: Record<ThemeId, { match: RegExp; emoji: string[] }> = {
  code: {
    match: /código|code|coding|build|program|\bdev\b|software|\bapps?\b|tech|💻|🖥/i,
    emoji: ['💻', '🪑', '🖥️', '⌨️', '🎧', '📚', '🪴', '💡', '🚀', '🏆'],
  },
  english: {
    match: /ingl[eé]s|idioma|leer|lectura|libro|escribir|english|language|speak|spanish|french|read|book|writ|🗣|📚/i,
    emoji: ['📚', '🛋️', '🎧', '📖', '☕', '🌎', '🗺️', '✈️', '🎙️', '🏅'],
  },
  math: {
    match: /matem|estudio|estudiar|aprender|math|study|learn|school|science|physics|📐|🧮/i,
    emoji: ['📓', '✏️', '📐', '🧮', '📏', '🔢', '📊', '🧠', '🎓', '🏆'],
  },
  creator: {
    match: /crear|contenido|diseño|dibuj|creat|content|video|youtube|tiktok|post|film|music|\bart\b|design|community|🎬|🎥/i,
    emoji: ['🎥', '💡', '🎙️', '📱', '🖼️', '🎬', '📺', '⭐', '🎞️', '🏆'],
  },
  health: {
    match: /salud|correr|ejercicio|deporte|entren|health|gym|fit|run|workout|sport|sleep|diet|weight|💪|🏃/i,
    emoji: ['👟', '🧘', '🏋️', '💧', '🥗', '🚲', '🥊', '🛌', '🍎', '🥇'],
  },
  money: {
    match: /ventas|dinero|finanzas|ahorro|money|sales|sell|business|income|finance|work|\bjob\b|invest|\bsav(e|ing)|💰|💼/i,
    emoji: ['💼', '📞', '🗂️', '📈', '🤝', '🪴', '💰', '🖨️', '🏅', '🏆'],
  },
};
const ORDER: ThemeId[] = ['code', 'english', 'math', 'creator', 'health', 'money'];

// Put the visible area first. Keep every other plot in the totals for home upgrades.
export function areaFirst<T>(plots: T[], area: number): T[] {
  const offset = area * MAX_ROOMS;
  return offset ? [...plots.slice(offset), ...plots.slice(0, offset)] : plots;
}

/** Each area has its own set of six plot themes. */
export function assignThemes(districts: Pick<District, 'name' | 'emoji'>[]): ThemeId[] {
  const result: ThemeId[] = [];
  for (let i = 0; i < districts.length; i += MAX_ROOMS) {
    result.push(...areaThemes(districts.slice(i, i + MAX_ROOMS)));
  }
  return result;
}

function areaThemes(list: Pick<District, 'name' | 'emoji'>[]): ThemeId[] {
  const out: (ThemeId | null)[] = list.map(() => null);
  const used = new Set<ThemeId>();
  list.forEach((d, i) => {
    const t = ORDER.find((id) => !used.has(id) && THEMES[id].match.test(`${d.emoji} ${d.name}`));
    if (t) {
      out[i] = t;
      used.add(t);
    }
  });
  return out.map((t) => t ?? ORDER.find((id) => !used.has(id) && (used.add(id), true))!);
}

export type HouseRoom = {
  id: string;
  name: string;
  emoji: string;
  color: string;
  theme: ThemeId;
  checkins: number;
  lit: boolean; // did the daily action today
};

export type HouseView = {
  weather?: Weather;
  changeWeather?: (value: string) => void;
  plots?: DistrictView[];
  workingGoal?:string;
  goalSites?: ReturnType<typeof import("../goals").goalIslands>;
  openLongGoal?(id: string): void;
  openPlot?: (i: number) => void;
  finishes?: Record<string, string>;
  home?: Home;
  growth?: Growth;
  garden?: SharedGarden;
  history?: ReturnType<typeof import('../memories').timeline>;
  achievements?: import('../memories').Achievement[];
  personality?: string;
  latest?: import('../workshop').Keepsake;
  buildCount?: number;
  delivery?: { species: string; color: string; name: string };
  guest?: { species: string; color: string; name: string };
  visiting?: boolean;
  changeHome?: (home: Home) => void;
  rooms: HouseRoom[];
  placed: Placed[]; // furniture you bought and placed
  decor: Record<string, Decor>; // zone -> floor / paint / light styles
  showcase: boolean; // preview: show the fully furnished dream house instead
  pet: PetView | null;
  companion?: import('../pet').Pet;
  gifts: number; // wrapped boxes under the tree
  mess: boolean; // a recent stop-doing slip
  night: boolean;
  snow: boolean;
  rain?: boolean;
};

/** The buddy as the renderer needs it. `celebrate` changes to trigger a happy jump. */
export type PetView = {
  size?: number;
  outfit?: Outfit;
  species: string;
  color: string;
  name: string;
  mood: string;
  moodEmoji: string;
  focusZone: string | null;
  celebrate: number;
};

/** Build mode: a ghost item being placed, or a placed item that is selected. */
export type BuildView = { ghost: (Placed & { valid: boolean }) | null; selected: string | null };
export type BuildTap = { uid: string } | { x: number; z: number };

export interface HouseRenderer {
  replay?():void;
  showLandmark?(id:string):void;
  shareWeek?(since: string, stats: string, signal: AbortSignal): Promise<File>;
  sharePhoto?(): Promise<HTMLCanvasElement>;
  update(v: HouseView): void;
  setBuild(b: BuildView | null): void;
  onBuildTap: ((t: BuildTap) => void) | null;
  onPetTap: (() => void) | null;
  dispose(): void;
}
