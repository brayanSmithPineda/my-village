import * as api from './supa';
import { save, type State } from './store';
import { messKeys } from './economy';
import { landmarks } from './village';
import { DEFAULT_COLOR, newPet, type Pet, type Focus } from './pet';
export type Neighbor = api.Friend & {
  expedition?: number;
  status: 'request' | 'sent' | 'friends';
  points: number;
  seconds: number;
  helped: boolean;
  until?: string;
  paired: boolean;
  trail: boolean;
};
export type News = { id: string; actor: string; name: string; kind: string; note: string; stamp: string; reaction?: string };
export type Town = {
  id: string;
  code: string;
  companion?: boolean;
  charm?: boolean;
  connections?: number;
  canEarn?: boolean;
  waitingForFriend?: boolean;
  presence: boolean;
  goals: boolean;
  unread: boolean;
  partner?: string;
  bonus: number;
  hearts: number;
  water: number;
  friends: Neighbor[];
  events: News[];
  trail?: { host: string; count: number; seconds: number; week: string };
};
export type SocialSave = {
  owner: string;
  coins: number;
  companion?: Pet;
  charm?: boolean;
  ribbon: boolean;
  water: number;
  hearts: number;
  received: string[];
  queue: Command[];
};
export type Command = { op: string; args: Record<string, unknown> };
export const levels = ['Neighbors', 'Friends', 'Close friends', 'Best friends', 'Soul buddies'];
export const thresholds = [0, 5, 15, 35, 75];
export const rank = (f: Neighbor) => thresholds.filter((n) => n <= f.points).length - 1;
export const squares = [
  ['🔥', 'Campfire', 30],
  ['🌷', 'Friendship garden', 120],
  ['🌉', 'Wooden bridge', 300],
  ['☕', 'Café', 600],
  ['🗼', 'Lighthouse', 1200],
  ['🏰', 'Castle', 3000],
] as const;
export const online = () => !!api.sb?.rpc;
export let town: Town | undefined;
let paint = () => {},
  current: State | undefined,
  active = false;
export async function rpc(op: string, args: Record<string, unknown> = {}) {
  const { data, error } = await api.sb!.rpc('neighborhood', { op, args });
  if (error) throw new Error(error.message);
  return data;
}
export function clearTown() {
  town = undefined;
  if (online()) api.setShareNames(false);
  active = false;
  paint();
}
export function rewardPet(s: State) {
  const species = s.pet?.species === 'dog' ? 'cat' : 'dog';
  return newPet(species, DEFAULT_COLOR[species], '');
}
export function acceptTown(s: State, t: Town) {
  const previous = town;
  if (api.shareNames !== t.goals) {
    api.setShareNames(t.goals);
    api.pushCity(s);
  }
  town = t;
  const profile =
    s.social?.owner === t.id
      ? s.social
      : (s.social = { owner: t.id, coins: 0, water: 0, hearts: 0, ribbon: false, received: [], queue: [] } as SocialSave);
  const before = JSON.stringify(profile);
  if (t.companion) {
    profile.companion ??= s.sharedBuddy ?? rewardPet(s);
    delete s.sharedBuddy;
  }
  profile.charm ||= t.charm;
  if (previous?.id === t.id && (t.connections ?? 0) > (previous.connections ?? 0))
    document.dispatchEvent(new CustomEvent('friend-coins'));
  if (previous?.id === t.id && !previous.charm && t.charm)
    document.dispatchEvent(new CustomEvent('friend-charm'));
  profile.coins = t.bonus;
  profile.water = t.water;
  profile.hearts = t.hearts;
  profile.ribbon ||= t.friends.some((f) => rank(f) >= 2);
  for (const e of t.events) {
    if (e.kind !== 'tidy' || profile.received.includes(e.id)) continue;
    profile.received.push(e.id);
    s.cleaned.push(...messKeys(s));
  }
  if (before !== JSON.stringify(profile)) {
    save(s);
    api.pushCity(s);
  }
  if (
    previous?.unread !== t.unread ||
    previous?.partner !== t.partner ||
    before !== JSON.stringify(profile) ||
    previous?.events[0]?.id !== t.events[0]?.id
  )
    paint();
}
let running: Promise<void> | undefined;
export function poll() {
  if (!online() || !current || !active) return Promise.resolve();
  const s = current;
  if (running) return running;
  running = (async () => {
    const id = await api.userId();
    if (!id || !active) return;
    if (s.sharedBuddy) await rpc('share');
    const profile = s.social;
    if (profile?.owner === id) {
      while (profile.queue.length) {
        const item = profile.queue[0];
        await rpc(item.op, item.args);
        profile.queue.shift();
        save(s);
      }
    }
    const t = await rpc('read');
    if (active && id === t.id) acceptTown(s, t);
  })()
    .catch(() => {})
    .finally(() => {
      running = undefined;
    });
  return running;
}
export function connect(s: State, refresh: () => void) {
  current = s;
  paint = refresh;
  active = true;
  void poll();
}
setInterval(() => {
  if (!document.hidden) void poll();
}, 10000);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) void poll();
});
export function partner() {
  return town?.friends.find((f) => f.id === town?.partner && f.until && Date.parse(f.until) > Date.now());
}
export function beginSocial(f: Focus, friend?: Neighbor) {
  if (!town) return;
  f.socialOwner = town.id;
  const until = new Date(f.start + (f.minutes * 60 - (f.offset ?? 0)) * 1000).toISOString();
  const join = friend?.until && Date.parse(friend.until) > Date.now();
  if (!friend && !town.presence) return;
  void rpc(join ? 'join' : 'start', { peer: friend?.id, until })
    .then(() => {
      if (friend && !join) document.dispatchEvent(new CustomEvent('social-invite', { detail: friend.name }));
      return poll();
    })
    .catch(() => document.dispatchEvent(new CustomEvent('social-error')));
}
export function creditSocial(s: State, f: Focus, seconds: number, done: boolean) {
  if (!s.social || s.social.owner !== f.socialOwner || (town && s.social.owner !== town.id)) return;
  const token = f.start + '-' + (f.offset ?? 0);
  s.social.queue.push({ op: 'credit', args: { token, seconds, done } });
  for (const x of s.builds ?? [])
    if (x.photoId && f.completed?.includes(x.photoId))
      s.social.queue.push({ op: 'built', args: { note: landmarks[x.id][1], token: x.photoId } });
  void poll();
}
