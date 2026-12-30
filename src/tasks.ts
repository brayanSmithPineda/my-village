import { dateKey, type State } from './store';

export type Task = {
  id: string;
  title: string;
  due: string;
  notes?: string;
  goal?: string;
  minutes?: number;
  priority?: boolean;
  done?: string;
};

export function agenda(s: State, today = dateKey()) {
  const tasks = s.tasks ?? [];
  const open = tasks
    .filter((x) => !x.done)
    .sort((a, b) => Number(!!b.priority) - Number(!!a.priority) || a.due.localeCompare(b.due));
  const pending = open.filter((x) => x.due === today);
  const done = tasks.filter((x) => x.done === today);
  return {
    pending,
    done,
    total: pending.length + done.length,
    overdue: open.filter((x) => x.due < today),
    upcoming: open.filter((x) => x.due > today).sort((a, b) => a.due.localeCompare(b.due)),
  };
}

export function taskCount(s: State) {
  return s.tasks?.filter((x) => x.done).length ?? 0;
}

// Only the timer that owns this task may finish it. A quick check never awards focus minutes.
export function finishTask(s: State, id: string, day = dateKey(), timed = false) {
  const item = s.tasks?.find((x) => x.id === id);
  if (!item || item.done || !!item.minutes !== timed || item.due > day) return false;
  item.done = day;
  const list = agenda(s, day);
  if (list.pending.length || list.overdue.length || s.taskNights?.some((x) => x.day === day)) return false;
  (s.taskNights ??= []).push({ day, buddy: s.pet ? { ...s.pet } : undefined });
  return true;
}
