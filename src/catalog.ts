// Everything you can buy. 3D models live in house/models.js under the same ids.
// size is the footprint in grid cells (0.5 m), [width, depth] before rotation.

export type Cat = 'furniture' | 'decor' | 'gym' | 'outside' | 'pets';
export type Where = 'in' | 'out' | 'any';

export type CatalogItem = {
  id: string;
  name: string;
  emoji: string;
  cat: Cat;
  price: number;
  size: [number, number];
  where: Where;
  layer?: 'floor'; // rugs and mats: other things can stand on them
};

const I = (id: string, name: string, emoji: string, cat: Cat, price: number, size: [number, number], where: Where = 'in', layer?: 'floor'): CatalogItem =>
  ({ id, name, emoji, cat, price, size, where, layer });

export const CATALOG: CatalogItem[] = [
  // furniture
  I('chair', 'Office chair', '🪑', 'furniture', 20, [1, 1]),
  I('stool', 'Pink stool', '🪑', 'furniture', 15, [1, 1], 'any'),
  I('desk', 'Desk', '🗄️', 'furniture', 40, [4, 2]),
  I('setup', 'Coding setup', '💻', 'furniture', 120, [4, 2]),
  I('studyDesk', 'Study desk', '📚', 'furniture', 70, [3, 2]),
  I('salesDesk', 'Sales desk', '📞', 'furniture', 90, [4, 2]),
  I('sofa', 'Sofa', '🛋️', 'furniture', 90, [5, 2]),
  I('armchair', 'Armchair', '🛋️', 'furniture', 50, [3, 2]),
  I('readingNook', 'Reading nook', '📖', 'furniture', 70, [4, 2]),
  I('coffeeTable', 'Coffee table', '☕', 'furniture', 35, [3, 2]),
  I('roundTable', 'Round table', '🍽️', 'furniture', 45, [3, 3]),
  I('bookshelf', 'Bookshelf', '📚', 'furniture', 60, [3, 1]),
  I('tv', 'TV', '📺', 'furniture', 80, [4, 1]),
  I('bed', 'Bed', '🛏️', 'furniture', 120, [4, 5]),
  I('cabinet', 'File cabinet', '🗃️', 'furniture', 30, [1, 2]),
  I('safe', 'Money safe', '💰', 'furniture', 100, [2, 2]),
  // decor
  I('plant', 'Plant', '🪴', 'decor', 15, [1, 1], 'any'),
  I('bigPlant', 'Big plant', '🌿', 'decor', 30, [2, 2], 'any'),
  I('floorLamp', 'Floor lamp', '💡', 'decor', 25, [1, 1]),
  I('rug', 'Rug', '🟫', 'decor', 40, [6, 4], 'in', 'floor'),
  I('blueRug', 'Blue rug', '🟦', 'decor', 40, [5, 4], 'in', 'floor'),
  I('roundRug', 'Round rug', '🟠', 'decor', 35, [5, 5], 'in', 'floor'),
  I('globe', 'Globe', '🌎', 'decor', 20, [1, 1]),
  I('trophy', 'Trophy stand', '🏆', 'decor', 60, [1, 1]),
  I('codeBoard', 'Code board', '⌨️', 'decor', 50, [4, 1]),
  I('chalkboard', 'Math chalkboard', '📐', 'decor', 50, [4, 1]),
  I('englishBoard', 'English board', '🗣️', 'decor', 50, [3, 1]),
  I('chartBoard', 'Sales chart', '📈', 'decor', 50, [3, 1]),
  I('ringLight', 'Ring light', '⭕', 'decor', 40, [1, 1]),
  I('camera', 'Camera', '🎥', 'decor', 70, [2, 2]),
  I('mic', 'Podcast mic', '🎙️', 'decor', 30, [1, 1]),
  I('backdrop', 'Video backdrop', '🎬', 'decor', 50, [5, 1]),
  I('neon', 'Neon sign', '✨', 'decor', 80, [4, 1]),
  // gym
  I('yogaMat', 'Yoga mat', '🧘', 'gym', 20, [2, 4], 'any', 'floor'),
  I('ball', 'Ball', '⚽', 'gym', 10, [1, 1], 'any'),
  I('bench', 'Bench press', '🏋️', 'gym', 40, [3, 1]),
  I('dumbbells', 'Dumbbell rack', '💪', 'gym', 60, [3, 1]),
  I('bag', 'Punching bag', '🥊', 'gym', 50, [1, 1], 'any'),
  I('bike', 'Exercise bike', '🚲', 'gym', 90, [2, 3]),
  I('treadmill', 'Treadmill', '🏃', 'gym', 120, [2, 4]),
  // outside
  I('tree', 'Tree', '🌳', 'outside', 30, [2, 2], 'out'),
  I('pine', 'Pine tree', '🌲', 'outside', 35, [2, 2], 'out'),
  I('bush', 'Bush', '🌱', 'outside', 10, [1, 1], 'out'),
  I('flowers', 'Flower bed', '🌷', 'outside', 25, [3, 1], 'out'),
  I('fence', 'Fence', '🚧', 'outside', 15, [4, 1], 'out'),
  I('lampPost', 'Street lamp', '🏮', 'outside', 30, [1, 1], 'out'),
  I('parkBench', 'Park bench', '🪵', 'outside', 40, [3, 1], 'out'),
  I('mailbox', 'Mailbox', '📫', 'outside', 15, [1, 1], 'out'),
  I('bbq', 'BBQ grill', '🍖', 'outside', 60, [2, 2], 'out'),
  I('fountain', 'Fountain', '⛲', 'outside', 150, [3, 3], 'out'),
  I('pool', 'Pool', '🏊', 'outside', 300, [8, 5], 'out'),
  I('car', 'Car', '🚗', 'outside', 500, [4, 8], 'out'),
  // pets & fun
  I('cat', 'Cat', '🐈', 'pets', 50, [1, 1], 'any'),
  I('dog', 'Dog', '🐕', 'pets', 80, [2, 1], 'any'),
  I('doghouse', 'Dog house', '🏠', 'pets', 60, [3, 3], 'out'),
  I('aquarium', 'Aquarium', '🐠', 'pets', 120, [3, 1]),
  I('beanbag', 'Beanbag', '🫘', 'pets', 35, [2, 2]),
  I('guitar', 'Guitar', '🎸', 'pets', 70, [1, 1]),
  I('arcade', 'Arcade machine', '🕹️', 'pets', 150, [2, 2]),
  I('piano', 'Piano', '🎹', 'pets', 250, [4, 2]),
];

export const ITEM: Record<string, CatalogItem> = Object.fromEntries(CATALOG.map((c) => [c.id, c]));

export const CATS: { id: Cat | 'all'; label: string }[] = [
  { id: 'all', label: 'All' }, { id: 'furniture', label: '🛋️ Furniture' }, { id: 'decor', label: '🪴 Decor' },
  { id: 'gym', label: '🏋️ Gym' }, { id: 'outside', label: '🌳 Outside' }, { id: 'pets', label: '🐈 Pets & fun' },
];

// Room upgrades: buy a style once, use it in any room.
export type DecorKind = 'floor' | 'paint' | 'light';
export type DecorOption = { id: string; name: string; price: number; color: string };

export const DECOR: Record<DecorKind, DecorOption[]> = {
  floor: [
    { id: 'oak', name: 'Oak', price: 0, color: '#c8a27a' },
    { id: 'walnut', name: 'Walnut', price: 60, color: '#6e4a33' },
    { id: 'concrete', name: 'Concrete', price: 40, color: '#7d7a76' },
    { id: 'rubber', name: 'Gym rubber', price: 50, color: '#3d4249' },
    { id: 'carpet', name: 'Soft carpet', price: 80, color: '#8c7fa8' },
    { id: 'checker', name: 'Checker tiles', price: 100, color: '#e9e4da' },
    { id: 'marble', name: 'Marble', price: 150, color: '#ece9e4' },
  ],
  paint: [
    { id: 'white', name: 'White', price: 0, color: '#f3eee6' },
    { id: 'sage', name: 'Sage', price: 50, color: '#b7c7ad' },
    { id: 'sky', name: 'Sky', price: 50, color: '#b9d3ea' },
    { id: 'blush', name: 'Blush', price: 50, color: '#efc6c0' },
    { id: 'sand', name: 'Sand', price: 50, color: '#e6d3b0' },
    { id: 'navy', name: 'Navy', price: 80, color: '#34466b' },
    { id: 'terracotta', name: 'Terracotta', price: 80, color: '#c47a5a' },
    { id: 'charcoal', name: 'Charcoal', price: 100, color: '#3c3f45' },
  ],
  light: [
    { id: 'warm', name: 'Warm', price: 0, color: '#ffc47a' },
    { id: 'daylight', name: 'Daylight', price: 40, color: '#eaf2ff' },
    { id: 'pink', name: 'Pink neon', price: 120, color: '#ff5c9a' },
    { id: 'purple', name: 'Purple', price: 120, color: '#9b6bff' },
    { id: 'green', name: 'Matrix green', price: 120, color: '#3ccf91' },
  ],
};

export const YARD_GROUND: DecorOption[] = [
  { id: 'dirt', name: 'Plain', price: 0, color: '#ddd5c9' },
  { id: 'lawn', name: 'Lawn', price: 80, color: '#9cc27a' },
  { id: 'paving', name: 'Stone paving', price: 120, color: '#c3bdb2' },
  { id: 'sand', name: 'Beach sand', price: 100, color: '#ecdcb3' },
];
