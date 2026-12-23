import { taskCount } from './tasks';
import { dateKey, type State } from './store';
import type { Session } from './pet';

export const stages = ['Seed', 'Sprout', 'Leaves', 'Flower', 'Young tree', 'Fruit tree'];
export const steps = [0, 5, 15, 25, 45, 60];
export const actions = { feed: '🍓 Feed', pet: '💛 Pet', play: '🎾 Play' };
export type Care = keyof typeof actions;
export const outfits = {
  none: 'No accessory',
  leaf: 'Leaf pin',
  flower: 'Wildflower',
  crown: 'Sun crown',
  star: 'Star halo',
  ribbon: 'Friendship bow',
  heart: 'Heart crown',
};
export type Outfit = keyof typeof outfits;
export const milestones = [
  [1, 'Little buddy'],
  [7, 'First trail adventure'],
  [14, 'Leaf pin'],
  [30, 'Grown companion'],
  [60, 'Personality revealed'],
  [100, 'Star halo'],
  [365, 'Anniversary picnic'],
] as const;

export type Together = {
  care?: Record<string, Care[]>;
  outfit?: Outfit;
  sharing?: boolean;
  challengeWeeks?: string[];
};
export type Trip = {
  place: string;
  title: string;
  symbol: string;
  item?: string;
  outfit?: Outfit;
  palette: string;
  story: string;
};
export const trips: Trip[] = [
  {
    place: 'Bellflower meadow',
    title: 'Wildflower',
    symbol: '🌸',
    outfit: 'flower',
    palette: '#ffbcbd',
    story: 'A pink blossom landed on my nose. I brought it home to wear.',
  },
  {
    place: 'Driftwood beach',
    title: 'Park bench',
    symbol: '🪵',
    item: 'parkBench',
    palette: '#9bded5',
    story: 'I found a bench plan in a bottle. I built one for our garden.',
  },
  {
    place: 'Firefly pond',
    title: 'Fireflies',
    symbol: '✨',
    palette: '#d9e779',
    story: 'Tiny lights followed me all the way back. Look for them in the garden!',
  },
  {
    place: 'Honey hill',
    title: 'Sun crown',
    symbol: '👑',
    outfit: 'crown',
    palette: '#ffc761',
    story: 'We climbed above the clouds. I saved a little sunshine for my crown.',
  },
  {
    place: 'Fern valley',
    title: 'Blue butterflies',
    symbol: '🦋',
    palette: '#95beff',
    story: 'A family of blue butterflies has moved into our garden.',
  },
  {
    place: 'Moonstone trail',
    title: 'Fountain',
    item: 'fountain',
    symbol: '⛲',
    palette: '#bdabe9',
    story: 'I followed the sound of water and made a fountain for our yard.',
  },
];
export const secondsOf = (s: Session) => s.seconds ?? s.minutes * 60;
export function elapsed(f: NonNullable<State['focus']>, now = Date.now()) {
  return Math.max(0, Math.min(f.minutes * 60 - (f.offset ?? 0), Math.floor((now - f.start) / 1000)));
}
export function plant(seconds: number) {
  const trees = Math.floor(seconds / 3600);
  const minute = trees > 0 && seconds % 3600 < 60 ? 60 : Math.floor((seconds % 3600) / 60);
  const stage = steps.filter((n) => n <= minute).length - 1;
  return { stage, minute, trees, minutes: Math.floor(seconds / 60) };
}
export function garden(s: State, now = Date.now()) {
  const seconds = s.sessions.reduce((n, x) => n + secondsOf(x), 0) + (s.focus ? elapsed(s.focus, now) : 0);
  return plant(seconds + taskCount(s) * 60 + (s.social?.water ?? 0));
}
export function duration(seconds: number) {
  const min = Math.floor(seconds / 60),
    sec = seconds % 60;
  return [min ? min + ' min' : '', sec || !min ? sec + ' sec' : ''].filter(Boolean).join(' ');
}
export function pausedFor(s: State, goal: string, taskId?: string) {
  return s.sessions.find((x) => x.goal === goal && x.taskId === taskId && x.pausedMinutes);
}
export function resumeFocus(s: State, goal: string, now = Date.now(), taskId?: string) {
  const paused = pausedFor(s, goal, taskId);
  if (s.focus || !paused?.pausedMinutes || !s.districts.some((d) => d.id === goal)) return false;
  s.focus = {
    goal,
    ...(taskId ? { taskId } : {}),
    start: now,
    task: paused.task,
    minutes: paused.pausedMinutes,
    offset: secondsOf(paused),
  };
  return true;
}
// Split active time across local days, including saved sessions from before pausing.
export function sessionDays(x: Session): Record<string, number> {
  if (x.byDay) return x.byDay;
  const days = { [x.day]: secondsOf(x) - (x.spill?.seconds ?? 0) };
  if (x.spill) days[x.spill.day] = x.spill.seconds;
  return days;
}
export function dailyFocus(s: State, goal?: string) {
  const daily = new Map<string, number>();
  for (const x of s.sessions) {
    if (goal && (x.goal !== goal || x.unlinked)) continue;
    for (const [day, seconds] of Object.entries(sessionDays(x))) daily.set(day, (daily.get(day) ?? 0) + seconds);
  }
  return daily;
}
export function bond(s: State) {
  const days = new Set<string>();
  const born = s.pet?.born ?? dateKey();
  days.add(born);
  for (const item of s.tasks ?? []) if (item.done && item.done >= born) days.add(item.done);
  for (const [day, ids] of Object.entries(s.checkins)) if (ids.length && day >= born) days.add(day);
  for (const [day, seconds] of dailyFocus(s)) if (day >= born && seconds >= 60) days.add(day);
  const care = Object.entries(s.together?.care ?? {});
  for (const [day, list] of care) if (list.length && day >= born) days.add(day);
  const finished = s.sessions.filter((x) => x.done).length;
  const total = s.sessions.reduce((n, x) => n + secondsOf(x), 0);
  const points =
    taskCount(s) +
    (s.social?.hearts ?? 0) +
    Math.floor(total / 60) +
    care.reduce((n, [, list]) => n + list.length * 2, 0) +
    5 * (days.size - 1);
  const unlocked = new Set<Outfit>(['none']);
  if (s.social?.charm) unlocked.add('heart');
  if (s.social?.ribbon) unlocked.add('ribbon');
  if (days.size >= 14) unlocked.add('leaf');
  if (days.size >= 100) unlocked.add('star');
  for (const x of s.sessions) if (x.trip !== undefined && trips[x.trip]?.outfit) unlocked.add(trips[x.trip].outfit!);
  const outfit = unlocked.has(s.together?.outfit ?? 'none') ? (s.together?.outfit ?? 'none') : 'none';
  const personality =
    days.size < 60
      ? ''
      : finished >= days.size / 2
        ? 'Trailblazer'
        : care.length >= days.size / 2
          ? 'Affectionate'
          : 'Curious';
  return {
    days: days.size,
    dates: [...days].sort(),
    points,
    level: 1 + Math.floor(points / 60),
    finished,
    unlocked,
    outfit,
    personality,
    stage: days.size >= 30 ? 'Companion' : days.size >= 7 ? 'Explorer' : 'Little buddy',
    size: days.size >= 30 ? 1 : days.size >= 7 ? 0.94 : 0.85,
  };
}
export function careFor(s: State, action: Care, day = dateKey()) {
  const t = (s.together ??= {});
  const log = (t.care ??= {});
  const list = (log[day] ??= []);
  if (list.includes(action)) return false;
  list.push(action);
  return true;
}

// One entry per stopped timer. Existing saves with minute-only history remain valid.
export function recordFocus(s: State, now = Date.now(), pause = false) {
  const f = s.focus;
  if (!f) return;
  // Previous intervals already count toward the garden and buildings.
  const segment = elapsed(f, now);
  const prior = f.offset !== undefined ? pausedFor(s, f.goal, f.taskId) : undefined;
  const seconds = segment + (f.offset ?? 0);
  s.focus = null;
  if (prior) s.sessions.splice(s.sessions.indexOf(prior), 1);
  if (!seconds && !pause) return;
  const done = seconds === f.minutes * 60;
  const goal = s.districts.find((d) => d.id === f.goal);
  const session: Session = {
    goal: f.goal,
    ...(f.taskId ? { taskId: f.taskId, unlinked: s.tasks?.find((x) => x.id === f.taskId)?.goal !== f.goal } : {}),
    ...(pause && !done ? { pausedMinutes: f.minutes } : {}),
    ...(f.task ? { task: f.task } : {}),
    day: dateKey(new Date(f.start)),
    minutes: Math.floor(seconds / 60),
    seconds,
    done,
    goalName: goal?.name,
    buddy: s.pet ? { ...s.pet } : undefined,
  };
  const midnight = new Date(f.start);
  midnight.setHours(24, 0, 0, 0);
  const after = segment - Math.ceil((midnight.getTime() - f.start) / 1000);
  if (after > 0) session.spill = { day: dateKey(midnight), seconds: after };
  if (prior) {
    const days = { ...sessionDays(prior) };
    for (const [day, value] of Object.entries(sessionDays({ ...session, seconds: segment }))) {
      if (value) days[day] = (days[day] ?? 0) + value;
    }
    session.byDay = days;
    delete session.spill;
  }
  if (done) {
    const index = s.sessions.filter((x) => x.trip !== undefined).length % trips.length;
    session.trip = index;
    const item = trips[index].item;
    if (item) s.inventory[item] = (s.inventory[item] ?? 0) + 1;
  }
  s.sessions.push(session);
  return session;
}

export function monday(date = new Date()) {
  const d = new Date(date);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return dateKey(d);
}
export type SharedGarden = {
  week: string;
  minutes: number;
  trees: number;
  stage: number;
  fireflies: boolean;
  butterflies: boolean;
  trophies: number;
};
export function snapshot(s: State, now = new Date()): SharedGarden {
  const week = monday(now);
  const today = dateKey(now);
  let seconds = 0;
  for (const [day, duration] of dailyFocus(s)) if (day >= week && day <= today) seconds += duration;
  const minutes = Math.floor(seconds / 60);
  const { trees, stage } = garden(s, now.getTime());
  return {
    week,
    minutes,
    trees,
    stage,
    fireflies: s.sessions.some((x) => x.trip === 2),
    butterflies: s.sessions.some((x) => x.trip === 4),
    trophies: s.together?.challengeWeeks?.length ?? 0,
  };
}
export function challenge(me: SharedGarden, other?: SharedGarden) {
  const theirs = other?.week === me.week ? Math.max(0, Math.floor(other.minutes) || 0) : 0;
  const total = me.minutes + theirs;
  return { theirs, total, won: total >= 120 && me.minutes > 0 && theirs > 0 };
}
export function collectChallenge(s: State, other?: SharedGarden) {
  const me = snapshot(s);
  if (!s.together?.sharing || !challenge(me, other).won) return false;
  const wins = (s.together.challengeWeeks ??= []);
  if (wins.includes(me.week)) return false;
  wins.push(me.week);
  s.inventory.trophy = (s.inventory.trophy ?? 0) + 1;
  return true;
}
