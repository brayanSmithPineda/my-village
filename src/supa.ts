import { giftYear } from './store';
import { villageCounts } from './village';
import { snapshot, type SharedGarden } from './together';
import { growthOf, type Home, type Growth } from './house/growth';
// Supabase: sign-in, sync and friends. Without env vars the app stays local-only.
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Placed } from './grid';
import { mood, type Mood, type Pet } from './pet';
import { dateKey, floorsByDistrict, smogLevel, type Decor, type District, type State } from './store';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
export const sb: SupabaseClient | null = url && key ? createClient(url, key) : null;

export type PublicCity = {
  home?: Home;
  village?: Record<string, number>[];
  finishes?: Record<string, string>;
  growth?: Growth;
  garden?: SharedGarden;
  districts: Pick<District, 'id' | 'emoji' | 'name' | 'color' | 'vision'>[];
  floors: Record<string, number>;
  smog: number;
  today: number;
  lit: string[]; // district ids built on `day`
  day: string; // date `today` was counted on
  stops: string[]; // Kept for older village snapshots. New snapshots omit stop text.
  placed?: Placed[]; // their furniture, so friends can visit the real house
  decor?: Record<string, Decor>;
  pet?: { species: Pet['species']; color: string; name: string; mood: Mood };
};
export type Friend = { id: string; name: string; city: PublicCity | null; updatedAt: string | null };
export type Crew = { id: string; name: string; invite_code: string };
export type GiftBox = { id: string; from_name: string; emoji: string; created_at: string; opens_at: string };
export type OpenedGift = { id: string; from_name: string; emoji: string; body: string };

/** Midnight on the next eligible Christmas in the user's own time zone. */
export const nextChristmas = () => new Date(giftYear(), 11, 25).toISOString();

function must<T>(r: { data: T; error: { message: string } | null }): T {
  if (r.error) throw new Error(r.error.message);
  return r.data;
}

export async function userId(): Promise<string | null> {
  if (!sb) return null;
  const { data } = await sb.auth.getSession();
  return data.session?.user.id ?? null;
}

// This public capability flag lets the UI follow the project's Auth configuration.
export async function phoneEnabled() {
  if (!sb || !key || !url) return false;
  try {
    const response = await fetch(url + '/auth/v1/settings', { headers: { apikey: key }, signal: AbortSignal.timeout(4000) });
    if (!response.ok) return false;
    const settings = await response.json();
    return settings.external?.phone === true && settings.phone_autoconfirm !== true;
  } catch {
    return false;
  }
}
export async function sendSms(phone: string) {
  const { error } = await sb!.auth.signInWithOtp({ phone, options: { channel: 'sms' } });
  if (error) throw new Error(error.message);
}
export async function verifySms(phone: string, token: string) {
  const { error } = await sb!.auth.verifyOtp({ phone, token, type: 'sms' });
  if (error) throw new Error(error.message);
}

export async function sendCode(email: string) {
  const { error } = await sb!.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: location.origin + location.pathname },
  });
  if (error) throw new Error(error.message);
}

export async function verifyCode(email: string, token: string) {
  const { error } = await sb!.auth.verifyOtp({ email, token, type: 'email' });
  if (error) throw new Error(error.message);
}

export async function signOut() {
  await sb?.auth.signOut();
}

export async function getProfileName(): Promise<string | null> {
  const id = await userId();
  if (!id) return null;
  const rows = must(await sb!.from('profiles').select('display_name').eq('id', id));
  return rows?.[0]?.display_name ?? null;
}

export async function setProfileName(name: string) {
  const id = await userId();
  must(await sb!.from('profiles').upsert({ id, display_name: name.trim().slice(0, 40) }));
}

// ---------- City sync ----------

export async function pullCity(): Promise<State | null> {
  const id = await userId();
  if (!id) return null;
  const rows = must(await sb!.from('cities_private').select('data').eq('user_id', id));
  return (rows?.[0]?.data as State) ?? null;
}

let pushTimer = 0;
/** Debounced: saves my full city privately and a public snapshot for my crew. */
export let shareNames = false;
export function setShareNames(value: boolean) {
  shareNames = value;
}
export function pushCity(s: State) {
  if (!sb) return;
  clearTimeout(pushTimer);
  pushTimer = window.setTimeout(async () => {
    const id = await userId();
    if (!id) return;
    const { letter: _sealedLocally, ...priv } = s;
    const pub: PublicCity = {
      districts: s.districts.map(({ id, emoji, name, color }) => ({
        id,
        emoji: shareNames ? emoji : '🌿',
        name: shareNames ? name : 'Plot',
        color,
        vision: '',
      })),
      garden: s.together?.sharing ? snapshot(s) : undefined,
      village: villageCounts(s),
      finishes: s.finishes,
      home: s.home,
      growth: growthOf(s.checkins),
      floors: floorsByDistrict(s),
      smog: smogLevel(s),
      today: (s.checkins[dateKey()] ?? []).length,
      lit: s.checkins[dateKey()] ?? [],
      day: dateKey(),
      stops: [],
      placed: s.placed,
      decor: s.decor,
      pet: s.pet ? { species: s.pet.species, color: s.pet.color, name: s.pet.name, mood: mood(s) } : undefined,
    };
    const now = new Date().toISOString();
    await Promise.all([
      sb!.from('cities_private').upsert({ user_id: id, data: priv, updated_at: now }),
      sb!.from('cities_public').upsert({ user_id: id, data: pub, updated_at: now }),
    ]);
  }, 800);
}

// ---------- Letters & gifts ----------

export async function sealLetter(body: string) {
  must(await sb!.from('letters').insert({ body, opens_at: nextChristmas() }));
}

export async function letterCount(): Promise<number> {
  return must(await sb!.rpc('my_letter_count')) as number;
}

export async function sendGift(to: string, emoji: string, body: string) {
  must(await sb!.from('gifts').insert({ to_id: to, emoji, body, opens_at: nextChristmas() }));
}

export async function giftBoxes(): Promise<GiftBox[]> {
  return must(await sb!.rpc('my_gift_boxes')) as GiftBox[];
}

// ---------- Crews ----------

export async function myCrews(): Promise<Crew[]> {
  return must(await sb!.from('crews').select('id,name,invite_code').order('created_at')) as Crew[];
}

export async function createCrew(name: string): Promise<Crew> {
  return must(await sb!.rpc('create_crew', { crew_name: name })) as Crew;
}

export async function joinCrew(code: string): Promise<Crew> {
  return must(await sb!.rpc('join_crew', { code })) as Crew;
}

export async function crewFriends(): Promise<Friend[]> {
  const me = await userId();
  const members = must(await sb!.from('crew_members').select('user_id')) as { user_id: string }[];
  const ids = [...new Set(members.map((m) => m.user_id))].filter((id) => id !== me);
  if (!ids.length) return [];
  const [profiles, cities] = await Promise.all([
    sb!.from('profiles').select('id,display_name').in('id', ids).then(must),
    sb!.from('cities_public').select('user_id,data,updated_at').in('user_id', ids).then(must),
  ]);
  return ids.map((id) => {
    const c = (cities as { user_id: string; data: PublicCity; updated_at: string }[]).find((x) => x.user_id === id);
    const p = (profiles as { id: string; display_name: string }[]).find((x) => x.id === id);
    return { id, name: p?.display_name ?? 'Friend', city: c?.data ?? null, updatedAt: c?.updated_at ?? null };
  });
}

export const inviteLink = (code: string) => `${location.origin}${location.pathname}?join=${code}`;
