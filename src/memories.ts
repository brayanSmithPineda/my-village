import { islandReplay } from './goals';
import { dateKey, type State } from './store';
import { bond, dailyFocus, plant } from './together';
import type { historyOf } from './house/growth';

export const honors = {
  course: ['🎓', 'Course completed', 'Stone monument'],
  project: ['🏆', 'Project shipped', 'Golden trophy'],
  personal: ['🌸', 'Personal milestone', 'Blossom islet'],
} as const;
export type Achievement = { day: string; kind: keyof typeof honors; title: string; goalId: string; goal: string };

export function timeline(s: State, history: ReturnType<typeof historyOf>, goalPage=0) {
  const replay=islandReplay(s,goalPage);
  const growth = new Map(history.map((x) => [x.day, x]));
  const focus = dailyFocus(s),
    dates = bond(s).dates;
  const builds = s.builds?.filter((x) => x.village) ?? [];
  const events = new Set([
    ...growth.keys(),
    ...replay.dates,
    ...focus.keys(),
    ...Object.keys(s.together?.care ?? {}),
    ...builds.map((x) => x.day),
    ...(s.achievements ?? []).map((x) => x.day),
  ]);
  let days = 0,
    seconds = 0,
    care = 0,
    buddy = s.sessions.find((x) => x.buddy)?.buddy ?? s.pet;
  let last: (typeof history)[number] | undefined;
  const districts = [...s.districts, ...(s.archived ?? [])];
  const counts = districts.map((): Record<string, number> => ({}));
  return [...events]
    .filter((day) => day <= dateKey())
    .sort()
    .map((day) => {
      last = growth.get(day) ?? last;
      seconds += focus.get(day) ?? 0;
      care += s.together?.care?.[day]?.length ?? 0;
      while (days < dates.length && dates[days] <= day) days++;
      for (const x of s.sessions) if (x.day === day && x.buddy) buddy = x.buddy;
      for (const x of builds)
        if (x.day === day) {
          const i = districts.findIndex((d) => (x.goalId ? d.id === x.goalId : d.name === x.goal));
          if (i >= 0) counts[i][x.id] = (counts[i][x.id] ?? 0) + 1;
          if (x.buddy) buddy = x.buddy;
        }
      return {
        ...last,
        goalSites: replay.advance(day),
        day,
        counts: last?.counts ?? {},
        lit: growth.get(day)?.lit ?? [],
        days: last?.days ?? 0,
        level: last?.level ?? 0,
        plots: counts.map((c) => ({ completed: { ...c } })),
        garden: plant(seconds),
        achievements: s.achievements?.filter((a) => a.day <= day),
        buddy,
        size: days >= 30 ? 1 : days >= 7 ? 0.94 : 0.85,
        buddyLevel: 1 + Math.floor((Math.floor(seconds / 60) + care * 2 + 5 * Math.max(0, days - 1)) / 60),
      };
    });
}

// Device-only thumbnails, separate from the synced save. A full cache must never block progress.
export function photos(): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem('village:photos') ?? '{}') ?? {};
  } catch {
    return {};
  }
}
export function savePhoto(id: string, src: string) {
  const cache = Object.entries(photos()).slice(-39);
  cache.push([id, src]);
  try {
    localStorage.setItem('village:photos', JSON.stringify(Object.fromEntries(cache)));
  } catch {
    localStorage.removeItem('village:photos');
  }
}
