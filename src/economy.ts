import { taskCount } from './tasks';
import { status } from './schedule';
// Coins: earned from check-ins, spent in the shop. Earnings are derived from check-in history,
// so un-ticking a check-in takes its coins back and two synced devices always agree.
import { DECOR, ITEM, YARD_GROUND, type DecorKind } from './catalog';
import { dateKey, type State } from './store';

export const COINS = { start: 50, checkin: 10, perfectDay: 20, cleanPerSlip: 15, focusPer5Min: 1 } as const;

/** Bonus for a finished focus session, on top of the check-in it completes. */
export const focusBonus = (minutes: number) => Math.floor(minutes / 5) * COINS.focusPer5Min;

// Capture the goal list used for each bonus so editing the week cannot reprice the past.
export function preserveBonuses(s: State) {
  const ids = s.districts.map((d) => d.id);
  const history = (s.dailyGoals ??= {});
  for (const day of Object.keys(s.checkins)) history[day] ??= ids;
}
function perfect(ids: string[], goalIds: string[]) {
  return goalIds.length > 0 && goalIds.every((id) => ids.includes(id));
}
export function earned(s: State) {
  let c = COINS.start + 2 * taskCount(s) + (s.social?.coins ?? 0);
  const goals = s.districts.map((d) => d.id);
  const known = new Set([...goals, ...(s.archived ?? []).map((d) => d.id)]);
  for (const [day, ids] of Object.entries(s.checkins)) {
    c += ids.filter((id) => known.has(id)).length * COINS.checkin;
    if (perfect(ids, s.dailyGoals?.[day] ?? goals)) c += COINS.perfectDay;
  }
  for (const x of s.sessions ?? []) if (x.done) c += focusBonus(x.minutes);
  return c;
}
export const coins = (s: State) => earned(s) - (s.spent ?? 0);

export function checkinReward(s: State, id: string, day = dateKey()) {
  const ids = s.checkins[day] ?? [];
  if (ids.includes(id)) return 0;
  const today = new Date(day + 'T12:00:00');
  const goals = ((s.dailyGoals ??= {})[day] ??= ids.length
    ? s.districts.map((d) => d.id)
    : s.districts.filter((d) => status(s, d, today).due).map((d) => d.id));
  return COINS.checkin + (!perfect(ids, goals) && perfect([...ids, id], goals) ? COINS.perfectDay : 0);
}

/** Recent slips that still leave mess, as `${dateKey}:${stopId}` keys. */
export function messKeys(s: State, now = new Date()) {
  const out: string[] = [];
  for (const [k, ids] of Object.entries(s.slips)) {
    const [y, m, d] = k.split('-').map(Number);
    const days = (now.getTime() - new Date(y, m - 1, d).getTime()) / 864e5;
    if (days < 0 || days > 7) continue;
    for (const id of ids) if (!s.cleaned?.includes(`${k}:${id}`)) out.push(`${k}:${id}`);
  }
  return out;
}

export const cleanCost = (s: State) => messKeys(s).length * COINS.cleanPerSlip;
export const sellPrice = (id: string) => Math.floor((ITEM[id]?.price ?? 0) / 2);

export function decorOptions(kind: DecorKind | 'ground') {
  return kind === 'ground' ? YARD_GROUND : DECOR[kind];
}
