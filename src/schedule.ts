import { dateKey, type State, type District } from './store';
import { dailyFocus, monday } from './together';

export const schedules = {
  daily: 'Every day',
  weekdays: 'Weekdays',
  days: 'Specific days',
  weekly: 'Days per week',
  minutes: 'Weekly focus target',
  once: 'One time',
};
export type Schedule = { kind: keyof typeof schedules; target?: number; days?: number[]; since?: string };
export const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export function status(s: State, d: District, now = new Date()) {
  const day = dateKey(now),
    start = monday(now),
    rule = d.schedule ?? { kind: 'daily' };
  const checked = s.checkins[day]?.includes(d.id) ?? false;
  const previous = Object.keys(s.checkins).filter((k) => k < day && k >= (rule.since ?? '') && s.checkins[k].includes(d.id));
  let due = true,
    label: string = schedules[rule.kind],
    met = false;
  if (rule.kind === 'once') {
    met = previous.length > 0 || checked;
    due = !met;
    label = met ? 'Completed' : 'One time';
  }
  if (rule.kind === 'weekdays') due = now.getDay() > 0 && now.getDay() < 6;
  if (rule.kind === 'days') {
    due = !!rule.days?.includes(now.getDay());
    label = rule.days?.map((i) => weekdays[i]).join(' · ') ?? '';
  }
  if (rule.kind === 'weekly') {
    const count = previous.filter((k) => k >= start).length + Number(checked),
      target = rule.target ?? 3;
    met = count >= target;
    due = !met;
    label = count + ' / ' + target + ' days this week';
  }
  if (rule.kind === 'minutes') {
    const target = rule.target ?? 60;
    const times = dailyFocus({ ...s, sessions: s.sessions.filter((x) => x.goal === d.id) });
    const min = Math.floor([...times].reduce((n, [k, v]) => (k >= start && k <= day ? n + v : n), 0) / 60);
    met = min >= target;
    due = !met;
    label = min + ' / ' + target + ' min this week';
  }
  return { d, checked, due: due || checked, met, label };
}
export function weekStats(s: State, now = new Date()) {
  const start = monday(now),
    end = dateKey(now);
  const within = (k: string) => k >= start && k <= end;
  const times = dailyFocus(s);
  let before = 0,
    seconds = 0;
  const days = new Set(Object.keys(s.checkins).filter((k) => within(k) && s.checkins[k].length));
  for (const [k, n] of times) {
    if (k < start) before += n;
    if (within(k)) {
      seconds += n;
      if (n >= 60) days.add(k);
    }
  }
  const bars = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(start + 'T12:00:00');
    d.setDate(d.getDate() + i);
    const k = dateKey(d);
    return { day: weekdays[d.getDay()], minutes: Math.floor((times.get(k) ?? 0) / 60), active: days.has(k) };
  });
  return {
    start,
    bars,
    minutes: Math.floor(seconds / 60),
    days: days.size,
    trees: Math.floor((seconds + before) / 3600) - Math.floor(before / 3600),
    builds: s.builds?.filter((x) => x.village && within(x.day)).length ?? 0,
    achievements: s.achievements?.filter((x) => within(x.day)).length ?? 0,
  };
}
