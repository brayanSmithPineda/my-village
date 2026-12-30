import type {Work,Keepsake} from './workshop';
import type { Together } from './together';
import type { Home } from './house/growth';
// State lives in localStorage and syncs to Supabase as one JSON blob when signed in.
import { at, type Placed } from './grid';
import type { Focus, Pet, Session } from './pet';

export type District = {
  schedule?:import("./schedule").Schedule;
  id: string;
  emoji: string;
  name: string;
  color: string;
  vision: string; // Q1: what is true by the future
  daily: string; // Q2: what I do every day
  midyear: string; // Q4: how I know it's working by the next review
};

export type Stop = {
  id: string;
  text: string; // Q3: what I stop doing
  gift: string; // what stopping gives me / someone else
  private: boolean; // hidden from friends (once friends exist)
};

export type State = {
  yearLetters?: Record<number,{body:string;sealed:boolean}>;
  visionYear?:number;
  goals?: import("./goals").Goal[];
  scratchpad?: string;
  weeklyNotes?: Record<string,string>;
  tasks?: import('./tasks').Task[];
  taskNights?: { day: string; buddy?: Pet }[];
  version: 1;
  reflectionSeen?:number;
  archived?:District[];
  dailyGoals?:Record<string,string[]>;
  onboarded: boolean;
  home?: Home;
  sharedBuddy?: Pet; // locally earned until the account confirms the unlock
  social?:import('./community').SocialSave;
  together?: Together;
  finishes?:Record<string,string>;
  workshop?:Record<string,Work>;
  achievements?: import("./memories").Achievement[];
  builds?:Keepsake[];
  furnitureAwards?: string[];
  districts: District[];
  stops: Stop[];
  firstBuild: string; // Q5
  letter: string; // sealed gift to future me
  checkins: Record<string, string[]>; // dateKey -> district ids built that day
  slips: Record<string, string[]>; // dateKey -> stop ids slipped that day
  placed: Placed[]; // furniture in the house and yard
  inventory: Record<string, number>; // bought but not placed
  spent: number; // net coins spent (sales refund into this)
  owned: string[]; // room upgrade styles bought, e.g. 'paint:navy'
  decor: Record<string, Decor>; // zone -> chosen styles
  cleaned: string[]; // `${dateKey}:${stopId}` slips already cleaned up
  pet: Pet | null; // your buddy
  sessions: Session[]; // focus sessions, finished or cut short
  focus: Focus | null; // session running right now
  updatedAt: number; // ms, for picking the newer copy when syncing devices
};

export type Decor = { floor?: string; paint?: string; light?: string };

const KEY = 'city2027:v1';

/** The living room you move into: free, and every piece can be moved or sold. */
export function starterHouse(): Placed[] {
  return [
    at(uid(), 'rug', 'living', -0.6, 3.7), at(uid(), 'sofa', 'living', -0.6, 5.3, 2), at(uid(), 'coffeeTable', 'living', -0.6, 3.7),
    at(uid(), 'tv', 'living', -0.6, 0.4), at(uid(), 'armchair', 'living', -2.9, 3.7, 3), at(uid(), 'floorLamp', 'living', -3.4, 6.4),
    at(uid(), 'plant', 'living', -3.4, 0.5), at(uid(), 'cat', 'living', 1.4, 5.4, 3),
  ];
}

export const PALETTE = ['#4f8cff', '#a77bff', '#3ccf91', '#ff8a4c', '#ff5c9a', '#ffc23d', '#2ec5d3', '#9aa5b8'];

export const uid = () => Math.random().toString(36).slice(2, 9);

export function defaultState(): State {
  const d = (emoji: string, name: string, color: string, vision: string, daily: string, midyear: string): District => ({
    id: uid(), emoji, name, color, vision, daily, midyear,
  });
  return {
    version: 1,
    onboarded: false,
    districts: [
      d('💻', 'Code & Build', PALETTE[0], 'I am a freak at coding: I ship real projects that people use.', 'Build for 1 focused hour', '3 projects shipped publicly'),
      d('📐', 'Math', PALETTE[1], 'I started learning math and I am not afraid of it anymore.', '20 minutes of math', 'Finished one full course'),
      d('💪', 'Health', PALETTE[2], 'I feel strong, rested and healthy.', 'Move 30 minutes', 'Trained 4x/week for 3 months'),
      d('🗣️', 'English', PALETTE[3], 'I speak English with confidence.', '15 minutes speaking or listening', 'A 10-minute call in English without freezing'),
      d('🎬', 'Creator', PALETTE[4], 'I upload personal content and AI videos, and a community grew around it.', 'Make or post one thing', '50 posts published'),
      d('💰', 'Money & Sales', PALETTE[5], 'I can sell, and I live off tech: my AI videos make money.', 'One sales action (pitch, DM, offer)', 'First money earned from AI videos'),
    ],
    stops: [],
    firstBuild: '',
    letter: '',
    checkins: {},
    slips: {},
    placed: starterHouse(),
    inventory: {},
    spent: 0,
    owned: [],
    decor: {},
    cleaned: [],
    pet: null,
    sessions: [],
    focus: null,
    updatedAt: 0,
  };
}

export function load(): State {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { ...defaultState(), ...JSON.parse(raw) };
  } catch {
    /* corrupted storage: start fresh */
  }
  return defaultState();
}

export function save(s: State) {
  s.updatedAt = Date.now();
  localStorage.setItem(KEY, JSON.stringify(s));
}

export function dateKey(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function parseKey(k: string) {
  const [y, m, d] = k.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function daysUntil(y: number, m: number, d: number, from = new Date()) {
  const start = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  return Math.ceil((new Date(y, m - 1, d).getTime() - start.getTime()) / 864e5);
}

export function floorsByDistrict(s: State): Record<string, number> {
  const out: Record<string, number> = {};
  for (const ids of Object.values(s.checkins)) for (const id of ids) out[id] = (out[id] ?? 0) + 1;
  return out;
}

/** 0 = clear sky, 1 = heavy smog. Slips fade over ~a week, so one bad day never ruins the city. */
export function smogLevel(s: State, now = new Date()) {
  let x = 0;
  for (const [k, ids] of Object.entries(s.slips)) {
    const days = (now.getTime() - parseKey(k).getTime()) / 864e5;
    const live = ids.filter((id) => !s.cleaned?.includes(`${k}:${id}`));
    if (days < 0 || !live.length) continue;
    x += live.length * Math.exp(-days / 6);
  }
  return 1 - Math.exp(-x * 0.5);
}

function rng(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}

/** What a year looks like if you show up on roughly 6 of every 10 days. */
export function simulateYear(s: State): State {
  const r = rng(2027);
  const sim: State = structuredClone(s);
  for (let d = new Date(new Date().getFullYear(), 0, 1); d <= new Date(new Date().getFullYear(), 11, 25); d.setDate(d.getDate() + 1)) {
    const k = dateKey(d);
    const ids = s.districts.filter(() => r() < 0.6).map((x) => x.id);
    if (ids.length) sim.checkins[k] = [...new Set([...(sim.checkins[k] ?? []), ...ids])];
    const sl = s.stops.filter(() => r() < 0.03).map((x) => x.id);
    if (sl.length) sim.slips[k] = sl;
  }
  return sim;
}

export function esc(v: string) {
  return v.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

// Existing crew databases enforce a minimum date on gift inserts.
export function giftYear(now=new Date()){
 return Math.max(2027,now.getFullYear()+Number(now>=new Date(now.getFullYear(),11,25)));
}
