// Placement grid shared by the 3D engine, the 2D fallback and the build controller.
// Zones: six goal rooms ('0'..'5'), the living room and the yard around the house.
import { ITEM, type CatalogItem } from './catalog';

export const CELL = 0.5;
export const WALL_M = 0.15; // keep furniture off the walls

export type Rect = { x0: number; x1: number; z0: number; z1: number };
export type Placed = { uid: string; id: string; zone: string; gx: number; gz: number; r: number };

export const SLOT_RECTS: Rect[] = [
  { x0: -10, x1: -5, z0: -7, z1: 0 }, { x0: -5, x1: 0, z0: -7, z1: 0 }, { x0: 0, x1: 5, z0: -7, z1: 0 }, { x0: 5, x1: 10, z0: -7, z1: 0 },
  { x0: -10, x1: -4, z0: 0, z1: 7 }, { x0: 4, x1: 10, z0: 0, z1: 7 },
];
export const LIVING_RECT: Rect = { x0: -4, x1: 4, z0: 0, z1: 7 };
export const YARD_RECT: Rect = { x0: -18, x1: 18, z0: -14, z1: 15 };
const HOUSE: Rect = { x0: -10.4, x1: 10.4, z0: -7.4, z1: 7.4 };
// Christmas tree and its gifts, plus the front path from the door.
const RESERVED: Record<string, Rect[]> = {
  living: [{ x0: 1.6, x1: 4, z0: 0, z1: 2.4 }],
  yard: [{ x0: -1.1, x1: 1.1, z0: 7.4, z1: 15 }],
};

export const ZONE_KEYS = ['0', '1', '2', '3', '4', '5', 'living', 'yard'];

export function zoneRect(zone: string): Rect {
  if (zone === 'living') return LIVING_RECT;
  if (zone === 'yard') return YARD_RECT;
  return SLOT_RECTS[+zone];
}

const margin = (zone: string) => (zone === 'yard' ? 0 : WALL_M);
export function dims(zone: string) {
  const r = zoneRect(zone), m = margin(zone);
  return { cols: Math.floor((r.x1 - r.x0 - 2 * m) / CELL), rows: Math.floor((r.z1 - r.z0 - 2 * m) / CELL) };
}

export function footprint(p: Pick<Placed, 'id' | 'r'>): [number, number] {
  const [w, d] = ITEM[p.id]?.size ?? [1, 1];
  return p.r % 2 ? [d, w] : [w, d];
}

export function rectOf(p: Placed): Rect {
  const z = zoneRect(p.zone), m = margin(p.zone), [w, d] = footprint(p);
  const x0 = z.x0 + m + p.gx * CELL, z0 = z.z0 + m + p.gz * CELL;
  return { x0, x1: x0 + w * CELL, z0, z1: z0 + d * CELL };
}

export function center(p: Placed) {
  const r = rectOf(p);
  return { x: (r.x0 + r.x1) / 2, z: (r.z0 + r.z1) / 2 };
}

const overlap = (a: Rect, b: Rect) => a.x0 < b.x1 - 1e-6 && b.x0 < a.x1 - 1e-6 && a.z0 < b.z1 - 1e-6 && b.z0 < a.z1 - 1e-6;

export function allowedIn(item: CatalogItem | undefined, zone: string) {
  if (!item) return false;
  if (item.where === 'any') return true;
  return item.where === 'out' ? zone === 'yard' : zone !== 'yard';
}

/** Zones an item may go in, in display order. */
export function zonesFor(id: string, roomCount: number) {
  return ZONE_KEYS.filter((z) => (z === 'living' || z === 'yard' || +z < roomCount) && allowedIn(ITEM[id], z));
}

export function canPlace(list: Placed[], p: Placed): boolean {
  if (!allowedIn(ITEM[p.id], p.zone)) return false;
  const { cols, rows } = dims(p.zone), [w, d] = footprint(p);
  if (p.gx < 0 || p.gz < 0 || p.gx + w > cols || p.gz + d > rows) return false;
  const r = rectOf(p);
  if (p.zone === 'yard' && overlap(r, HOUSE)) return false;
  if ((RESERVED[p.zone] ?? []).some((q) => overlap(r, q))) return false;
  const layer = ITEM[p.id].layer ?? 'obj';
  return !list.some((o) => o.uid !== p.uid && o.zone === p.zone && (ITEM[o.id]?.layer ?? 'obj') === layer && overlap(rectOf(o), r));
}

/** The zone a world point is in. */
export function zoneAt(x: number, z: number): string | null {
  const inside = (r: Rect) => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1;
  const i = SLOT_RECTS.findIndex(inside);
  if (i >= 0) return String(i);
  if (inside(LIVING_RECT)) return 'living';
  if (inside(YARD_RECT)) return 'yard';
  return null;
}

/** Grid cell that centres the item on a world point, clamped to the zone. */
export function cellAt(p: Pick<Placed, 'id' | 'r'>, zone: string, x: number, z: number) {
  const zr = zoneRect(zone), m = margin(zone), [w, d] = footprint(p), { cols, rows } = dims(zone);
  const gx = Math.round((x - zr.x0 - m) / CELL - w / 2), gz = Math.round((z - zr.z0 - m) / CELL - d / 2);
  return { gx: Math.max(0, Math.min(cols - w, gx)), gz: Math.max(0, Math.min(rows - d, gz)) };
}

/** First free spot, searching outward from the middle of the zone (front of the house for the yard). */
export function firstFree(list: Placed[], p: Omit<Placed, 'gx' | 'gz' | 'zone'>, zone: string): Placed | null {
  const { cols, rows } = dims(zone), [w, d] = footprint(p);
  // the yard fills up from just outside the front door
  const zr = zoneRect(zone);
  const cx = zone === 'yard' ? (-4 - zr.x0) / CELL - w / 2 : (cols - w) / 2;
  const cz = zone === 'yard' ? (9.5 - zr.z0) / CELL - d / 2 : (rows - d) / 2;
  const cells: [number, number][] = [];
  for (let gz = 0; gz <= rows - d; gz++) for (let gx = 0; gx <= cols - w; gx++) cells.push([gx, gz]);
  cells.sort((a, b) => Math.hypot(a[0] - cx, a[1] - cz) - Math.hypot(b[0] - cx, b[1] - cz));
  for (const [gx, gz] of cells) {
    const c = { ...p, zone, gx, gz };
    if (canPlace(list, c)) return c;
  }
  return null;
}

/** Place at a world position (used for the starter living room). */
export function at(uid: string, id: string, zone: string, x: number, z: number, r = 0): Placed {
  return { uid, id, zone, r, ...cellAt({ id, r }, zone, x, z) };
}
