import { t as translate, goalText } from './i18n';
import { status } from './schedule';
// Your buddy: an original little creature that lives in the village. Its mood comes from the last
// three days, Finch style: it gets sleepy and misses you, but it never dies and you never lose progress.
import { dailyFocus } from './together';
import { dateKey, type State } from './store';

export type Species =
  | 'blob'
  | 'slime'
  | 'fox'
  | 'robot'
  | 'ghost'
  | 'sprout'
  | 'spark'
  | 'orca'
  | 'burst'
  | 'visor'
  | 'twins'
  | 'koala'
  | 'alpaca'
  | 'bunny'
  | 'puppy'
  | 'cookie'
  | 'cat'
  | 'dog'
  | 'golden';
export type Mood = 'thriving' | 'happy' | 'okay' | 'sleepy' | 'missing';
export type Pet = { species: Species; color: string; name: string; born: string };
export type Session = {
  finishedTask?: boolean;
  unlinked?: boolean;
  pausedMinutes?: number;
  byDay?: Record<string, number>;
  taskId?: string;
  task?: string;
  goal: string;
  day: string;
  minutes: number;
  seconds?: number;
  spill?: { day: string; seconds: number };
  trip?: number;
  buddy?: Pet;
  goalName?: string;
  done: boolean;
};
export type Focus = {
  socialOwner?: string;
  completed?: string[];
  offset?: number;
  taskId?: string;
  task?: string;
  credited?: number;
  goal: string;
  start: number;
  minutes: number;
};

export const SPECIES: { id: Species; label: string; emoji: string; names: string[] }[] = [
  { id: 'cat', label: 'Cat', emoji: '🐱', names: ['Miso', 'Luna', 'Tofu'] },
  { id: 'dog', label: 'Dog', emoji: '🐕', names: ['Max', 'Coco', 'Shiba'] },
  { id: 'golden', label: 'Golden Retriever', emoji: '🐶', names: ['Sunny', 'Honey', 'Maple'] },
  { id: 'burst', label: 'Burst', emoji: '🌟', names: ['Sunny', 'Coral', 'Bloom'] },
  { id: 'koala', label: 'Koala', emoji: '🐨', names: ['Kobi', 'Gumtree', 'Snooze'] },
  { id: 'alpaca', label: 'Alpaca', emoji: '🦙', names: ['Fluff', 'Paca', 'Cloud'] },
  { id: 'bunny', label: 'Bunny', emoji: '🐰', names: ['Hop', 'Mallow', 'Clover'] },
  { id: 'puppy', label: 'Puppy', emoji: '🐶', names: ['Biscuit', 'Waffles', 'Toby'] },
  { id: 'fox', label: 'Fox', emoji: '🦊', names: ['Kit', 'Ember', 'Rusty'] },
  { id: 'orca', label: 'Orca', emoji: '🐋', names: ['Orca', 'Splash', 'Tux'] },
  { id: 'cookie', label: 'Cookie', emoji: '🍪', names: ['Chip', 'Crumbs', 'Snickers'] },
  { id: 'twins', label: 'Twins', emoji: '💫', names: ['Duo', 'Pip & Pop', 'Gem'] },
  { id: 'blob', label: 'Blob', emoji: '🫧', names: ['Mochi', 'Bao', 'Dumpling'] },
  { id: 'slime', label: 'Slime', emoji: '💧', names: ['Gloop', 'Jelly', 'Puddle'] },
  { id: 'robot', label: 'Robot', emoji: '🤖', names: ['Bolt', 'Byte', 'Pixel'] },
  { id: 'ghost', label: 'Ghost', emoji: '👻', names: ['Boo', 'Casper', 'Wisp'] },
  { id: 'sprout', label: 'Sprout', emoji: '🌱', names: ['Sprig', 'Basil', 'Clover'] },
  { id: 'spark', label: 'Spark', emoji: '✨', names: ['Nova', 'Zap', 'Lumi'] },
  { id: 'visor', label: 'Visor', emoji: '🛸', names: ['Vex', 'Echo', 'Orbit'] },
];
export const PET_COLORS = [
  '#7ad3a8',
  '#ff8fb1',
  '#8fb8ff',
  '#ffc23d',
  '#b48cff',
  '#ff8a4c',
  '#d97757',
  '#c89a6a',
  '#d9a066',
  '#9aa3ad',
  '#f4f1ec',
  '#5a5f6b',
  '#23272f',
];
export const DEFAULT_COLOR: Record<Species, string> = {
  blob: '#8fb8ff',
  slime: '#7ad3a8',
  fox: '#ff8a4c',
  robot: '#8fb8ff',
  ghost: '#f4f1ec',
  sprout: '#7ad3a8',
  spark: '#ffc23d',
  orca: '#23272f',
  burst: '#d97757',
  visor: '#23272f',
  twins: '#8fb8ff',
  koala: '#8fb8ff',
  alpaca: '#f4f1ec',
  bunny: '#ff8fb1',
  puppy: '#c89a6a',
  cookie: '#d9a066',
  cat: '#9aa3ad',
  dog: '#d9a066',
  golden: '#efad4f',
};

export const MOOD: Record<Mood, { emoji: string; label: string }> = {
  thriving: { emoji: '🤩', label: 'Thriving' },
  happy: { emoji: '😊', label: 'Happy' },
  okay: { emoji: '🙂', label: 'Okay' },
  sleepy: { emoji: '😴', label: 'Sleepy' },
  missing: { emoji: '🥺', label: 'Missed you' },
};

export const FOCUS_MINUTES = [5, 15, 25, 45, 60];

const keyDaysAgo = (n: number, now = new Date()) => {
  const d = new Date(now);
  d.setDate(d.getDate() - n);
  return dateKey(d);
};

/** 0..1 for one day: share of goals done, plus a little for focused minutes. */
function dayScore(s: State, k: string, daily: Map<string, number>) {
  const goals = new Set(s.districts.map((d) => d.id));
  const done = (s.checkins[k] ?? []).filter((id) => goals.has(id)).length;
  const mins = Math.floor((daily.get(k) ?? 0) / 60);
  return Math.min(1, done / Math.max(1, goals.size) + Math.min(0.3, mins / 200));
}

/** Days since you last did anything (0 = today). */
export function daysAway(s: State, now = new Date()) {
  const daily = dailyFocus(s);
  for (let i = 0; i < 60; i++) {
    const day = keyDaysAgo(i, now);
    if (s.together?.care?.[day]?.length || dayScore(s, day, daily) > 0) return i;
  }
  return 60;
}

export function energy(s: State, now = new Date()) {
  const born = s.pet?.born ?? dateKey(now);
  const daily = dailyFocus(s);
  // days before your buddy arrived count as a decent day, so a new buddy starts happy
  const sc = (i: number) => {
    const k = keyDaysAgo(i, now);
    return k < born ? 0.7 : dayScore(s, k, daily);
  };
  return Math.round(100 * Math.min(1, 0.2 + 0.55 * sc(0) + 0.3 * sc(1) + 0.15 * sc(2)));
}

export function mood(s: State, now = new Date()): Mood {
  const e = energy(s, now);
  const born = s.pet?.born ?? dateKey(now);
  if (daysAway(s, now) >= 2 && keyDaysAgo(2, now) >= born) return 'missing';
  return e >= 80 ? 'thriving' : e >= 50 ? 'happy' : e >= 28 ? 'okay' : 'sleepy';
}

const VERB: Record<string, string> = {
  code: 'coding',
  math: 'solving problems',
  health: 'stretching',
  english: 'practicing English',
  creator: 'filming',
  money: 'making calls',
};
export const focusVerb = (theme: string) => VERB[theme] ?? 'working';

/** What your buddy says right now. `nudge` changes the line when you tap it. */
export function petLine(s: State, nudge = 0, now = new Date()): string {
  const name = s.pet?.name ?? 'Buddy';
  const goals = s.districts.filter((d) => status(s, d, now).due);
  const today = new Set(s.checkins[dateKey(now)] ?? []);
  const left = goals.filter((d) => !today.has(d.id));
  const next = left[(now.getDate() + nudge) % Math.max(1, left.length)];
  const h = now.getHours();
  const m = mood(s, now);
  if (m === 'missing') return 'Welcome back! I kept our village cozy. Want to spend five minutes together?';
  if (!goals.length) return 'A quiet day in the village. We can rest or explore.';
  const fill = (t: string) =>
    translate(t)
      .replace('{name}', name)
      .replace('{goal}', goalText(next?.name ?? 'something'))
      .replace('{daily}', goalText(next?.daily || 'show up').toLowerCase())
      .replace('{n}', String(today.size))
      .replace('{left}', String(left.length));
  const pick = (lines: string[]) => fill(lines[(now.getDate() * 7 + h + nudge) % lines.length]);

  if (nudge && nudge % 3 === 0)
    return pick([
      'Boop.',
      'I believe in you.',
      'We make a great team.',
      'Hehe, that tickles.',
      "I'm proud of you, you know.",
      'Small steps. Every day.',
    ]);
  if (s.pet && s.pet.born === dateKey(now) && !today.size)
    return pick([
      "Hi! I'm {name}. This village is ours now. What should we build first?",
      "Nice to meet you! Let's start small: {goal}?",
    ]);
  if (!left.length && goals.length)
    return pick([
      'PERFECT DAY! I am doing a little dance.',
      'All {n} done. You are unstoppable today.',
      'Every plot is lit. Best. Day. Ever.',
    ]);
  if (m === 'sleepy' && !today.size)
    return pick([
      "*yawn* I'm a bit sleepy… a focus session would wake me up.",
      "I'm low on energy. Even 15 minutes of {goal} would help.",
      'Zzz… oh! Hi. Shall we do {goal} together?',
    ]);
  if (today.size)
    return pick([
      '{n} down, {left} to go! {goal} next?',
      "Nice! That's {n} today. Want to do {goal} with me?",
      "We're on a roll. {goal} next?",
    ]);
  if (h < 12)
    return pick([
      'Good morning! What are we building first today?',
      'Morning! I saved you a spot in {goal}.',
      'New day. {goal}? Just {daily}.',
    ]);
  if (h < 18)
    return pick([
      "Afternoon! Let's knock out {goal}.",
      'Hey! {goal} together? I will keep you company.',
      'Ready when you are: {daily}.',
    ]);
  return pick([
    'Long day? Even 10 minutes of {goal} counts.',
    "Evening! There's still time for {daily}.",
    "Let's do one small thing before bed: {goal}.",
  ]);
}

export function newPet(species: Species, color: string, name: string): Pet {
  return {
    species,
    color,
    name: name.trim().slice(0, 16) || SPECIES.find((x) => x.id === species)!.names[0],
    born: dateKey(),
  };
}
