import { dateKey, type State } from './store';
import { dailyFocus, sessionDays } from './together';

export const measures = {
  hours: 'Focus hours',
  days: 'Habit days',
  tasks: 'Completed tasks',
  steps: 'Milestones',
  amount: 'Quantity',
  money: 'Money',
};
export const monuments = {
  academy: 'Academy',
  castle: 'Castle',
  stadium: 'Stadium',
  theater: 'Theater',
  tree: 'Great tree',
  airport: 'Airport',
  tower: 'Skyscraper',
};
export type Goal = {
  id: string;
  year?: number;
  cover?: string;
  title: string;
  why: string;
  due: string;
  created: string;
  kind: keyof typeof measures;
  target: number;
  unit: string;
  monument: keyof typeof monuments;
  priority: boolean;
  archived?: boolean;
  habits: string[];
  tasks: string[];
  steps: { title: string; done?: string; note?: string; photo?: string }[];
  entries: { day: string; value: number }[];
};
export const manual = (g: Goal) => g.kind === 'money' || g.kind === 'amount';
export function ordered(s: State) {
  return (s.goals ?? []).filter((g) => !g.archived).sort((a, b) => Number(b.priority) - Number(a.priority));
}

export function creditsGoal(g: Goal, session: State['sessions'][number]) {
  return !!(session.taskId && g.tasks.includes(session.taskId)) ||
    (!session.unlinked && g.habits.includes(session.goal));
}

// A directly linked task can also belong to a linked habit. Count its work only once.
export function progress(s: State, g: Goal) {
  const byDay = new Map<string, number>();
  function add(day: string, amount: number) {
    byDay.set(day, (byDay.get(day) ?? 0) + amount);
  }
  const linked = (id?: string) => !!id && g.habits.includes(id);
  const tasks = (s.tasks ?? []).filter((t) => g.tasks.includes(t.id) || linked(t.goal));
  let seconds = 0;
  for (const session of s.sessions) {
    if (!creditsGoal(g, session)) continue;
    for (const [day, time] of Object.entries(sessionDays(session))) {
      seconds += time;
      if (g.kind === 'hours') add(day, time);
    }
  }
  if (g.kind === 'days') {
    for (const [day, ids] of Object.entries(s.checkins)) if (ids.some(linked)) add(day, 1);
  } else if (g.kind === 'tasks') {
    for (const task of tasks) if (task.done) add(task.done, 1);
  } else if (g.kind === 'steps') {
    for (const step of g.steps) if (step.done) add(step.done, 1);
  } else if (manual(g)) {
    let last = 0;
    for (const entry of g.entries) {
      add(entry.day, entry.value - last);
      last = entry.value;
    }
  }
  const target = g.kind === 'steps' ? g.steps.length : g.target;
  const total = [...byDay.values()].reduce((a, b) => a + b, 0);
  const value = manual(g) ? g.entries.at(-1)?.value ?? 0 : g.kind === 'hours' ? total / 3600 : total;
  const percent = percentage(value, target);
  return { tasks, seconds, target, value, percent, byDay };
}
function percentage(value: number, target: number) {
  return target > 0 ? Math.min(100, Math.floor((100 * value) / target + 1e-9)) : 0;
}

// Reconstruct stages from dated progress using today's target and links.
// The renderer receives no goal names, notes, or amounts.
export function islandReplay(s: State, page: number) {
  const dates = new Set<string>();
  const tracks = ordered(s)
    .slice(page * 3, page * 3 + 3)
    .map((g) => {
      const { byDay, target } = progress(s, g);
      dates.add(g.created);
      const changes = [...byDay].sort(([a], [b]) => a.localeCompare(b));
      for (const [day] of changes) if (day >= g.created) dates.add(day);
      let index = 0,
        total = 0;
      return (day: string) => {
        if (day < g.created) return [];
        while (index < changes.length && changes[index][0] <= day) total += changes[index++][1];
        const value = g.kind === 'hours' ? total / 3600 : total;
        return [{ id: g.id, type: g.monument, stage: Math.floor(percentage(value, target) / 25) }];
      };
    });
  return { dates, advance: (day: string) => tracks.flatMap((track) => track(day)) };
}
export function goalIslands(s: State, page = 0) {
  return ordered(s)
    .slice(page * 3, page * 3 + 3)
    .map((g) => ({
      id: g.id,
      type: g.monument,
      stage: Math.floor(progress(s, g).percent / 25),
    }));
}

export function focusLandmark(s: State, preferred?: string) {
  const f = s.focus;
  if (!f) return;
  const task = f.taskId ? s.tasks?.find((t) => t.id === f.taskId) : undefined;
  const habit = f.taskId ? task?.goal : f.goal;
  const candidates = ordered(s).filter(
    (g) =>
      ((habit && g.habits.includes(habit)) || (f.taskId && g.tasks.includes(f.taskId))) && progress(s, g).percent < 100
  );
  if (preferred && candidates.some((g) => g.id === preferred)) return preferred;
  return (
    candidates.find((g) => f.taskId && g.tasks.includes(f.taskId)) ??
    candidates.find((g) => habit && g.habits.includes(habit))
  )?.id;
}
export function weekStart(now = new Date()) {
  const from = new Date(now);
  from.setDate(from.getDate() - ((from.getDay() + 6) % 7));
  return dateKey(from);
}
export function week(s: State, now = new Date()) {
  const start = weekStart(now),
    today = dateKey(now);
  const recent = (d?: string) => !!d && d >= start && d <= today;
  let seconds = 0;
  for (const [day, time] of dailyFocus(s)) if (recent(day)) seconds += time;
  const advanced = ordered(s).filter((g) => [...progress(s, g).byDay].some(([day, n]) => recent(day) && n > 0));
  return {
    start,
    minutes: Math.floor(seconds / 60),
    advanced,
    tasks: s.tasks?.filter((x) => recent(x.done)).length ?? 0,
    buildings: s.builds?.filter((x) => x.village && recent(x.day)).length ?? 0,
  };
}
