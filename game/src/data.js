// data.js — the lake's cast of characters: species, spots, times of day,
// lures, gear tiers and daily goals. Pure data; engine.js does the maths.

// Times of day. A day is 12 casts; the light moves every three casts and
// each species has hours it loves and hours it sleeps through.
export const TIMES = [
  { id: 'dawn', name: 'Dawn', icon: '🌅' },
  { id: 'morning', name: 'Morning', icon: '☀️' },
  { id: 'dusk', name: 'Dusk', icon: '🌇' },
  { id: 'night', name: 'Night', icon: '🌙' },
];
export const CASTS_PER_DAY = 12;
export function timeForCast(castNumber) {
  // castNumber is 1-based: 1-3 dawn, 4-6 morning, 7-9 dusk, 10-12 night.
  return TIMES[Math.min(3, Math.floor((castNumber - 1) / 3))];
}

// Four places to stand. `depth` says which distance zones hold fish there:
// near / mid / far casts reach different water.
export const SPOTS = [
  {
    id: 'reeds', name: 'Reed Shallows', icon: '🌾',
    blurb: 'Warm, weedy, small brave fish.',
    zones: { near: 1.5, mid: 1.0, far: 0.45 },
  },
  {
    id: 'channel', name: 'Deep Channel', icon: '🌊',
    blurb: 'Cold, dark. Big things cruise far out.',
    zones: { near: 0.4, mid: 1.0, far: 1.6 },
  },
  {
    id: 'pier', name: 'Old Pier', icon: '🪵',
    blurb: 'Planks and shadows. Everything passes.',
    zones: { near: 1.0, mid: 1.15, far: 1.0 },
  },
  {
    id: 'cove', name: 'Lantern Cove', icon: '🏮',
    blurb: 'Lanterns on still water. Wakes at night.',
    zones: { near: 1.1, mid: 1.1, far: 0.7 },
  },
];

// Baits and lures. Worms are endless; the rest are bought in the shop and
// spent one per cast. `likes` names the species families they tempt.
export const LURES = [
  { id: 'worm', name: 'Worm', icon: '🪱', price: 0, stock: Infinity,
    blurb: 'Honest bait. Everything nibbles, nothing rushes.',
    likes: { panfish: 1.3, bottom: 1.2 } },
  { id: 'corn', name: 'Sweet Corn', icon: '🌽', price: 6, stock: 0,
    blurb: 'Golden kernels. Shallows fish lose their manners.',
    likes: { panfish: 2.2, carp: 1.8 } },
  { id: 'spinner', name: 'Brass Spinner', icon: '✨', price: 14, stock: 0,
    blurb: 'Flash and thump. Hunters cannot leave it alone.',
    likes: { hunter: 2.4, trout: 1.6 } },
  { id: 'moth', name: 'Glow Moth', icon: '🦋', price: 18, stock: 0,
    blurb: 'A pale lure that shines after dark.',
    likes: { night: 2.6, hunter: 1.4 } },
];

// Gear tiers. Rod widens the cast sweet-spot and reach, reel pulls faster
// and steadies tension, line raises the breaking strain.
export const GEAR = {
  rod: {
    name: 'Rod', icon: '🎣',
    tiers: [
      { name: 'Hazel Stick', price: 0, reach: 0.82, sweet: 0.16 },
      { name: 'Split-Cane Rod', price: 120, reach: 0.94, sweet: 0.22 },
      { name: 'Lanternmere Carbon', price: 320, reach: 1.0, sweet: 0.3 },
    ],
  },
  reel: {
    name: 'Reel', icon: '🧵',
    tiers: [
      { name: 'Wooden Spool', price: 0, pull: 0.8, steady: 0.8 },
      { name: 'Brass Clicker', price: 110, pull: 1.0, steady: 1.0 },
      { name: 'Moonphase Reel', price: 300, pull: 1.25, steady: 1.3 },
    ],
  },
  line: {
    name: 'Line', icon: '〰️',
    tiers: [
      { name: 'Twine', price: 0, strain: 78 },
      { name: 'Silk Line', price: 90, strain: 92 },
      { name: 'Spider-Silk Line', price: 260, strain: 108 },
    ],
  },
};

// Twelve species of Lanternmere. `spots`/`times` are multipliers (missing
// means rare there), `zone` is the cast distance they favour, `fight` is
// how hard they pull, and body/fin/pattern drive the drawing in art.js.
export const SPECIES = [
  { id: 'sunperch', name: 'Sun Perch', family: 'panfish', rarity: 1,
    spots: { reeds: 3, pier: 2, cove: 1.2 }, times: { dawn: 1.4, morning: 1.6, dusk: 1.2, night: 0.2 },
    zone: 'near', size: [12, 24], value: 9, fight: 0.35,
    body: '#f2a541', belly: '#ffe3ae', fin: '#d97b2f', pattern: 'bars', shape: 'round' },
  { id: 'reeddace', name: 'Reed Dace', family: 'panfish', rarity: 1,
    spots: { reeds: 3.2, cove: 1.6, pier: 1 }, times: { dawn: 1.5, morning: 1.4, dusk: 1.3, night: 0.3 },
    zone: 'near', size: [10, 20], value: 7, fight: 0.3,
    body: '#9fc98f', belly: '#eef3d8', fin: '#6f9e5f', pattern: 'stripe', shape: 'slim' },
  { id: 'mudcat', name: 'Mud Catfish', family: 'bottom', rarity: 2,
    spots: { channel: 2.2, pier: 1.6, reeds: 0.8 }, times: { dawn: 0.8, morning: 0.6, dusk: 1.5, night: 2 },
    zone: 'mid', size: [28, 55], value: 26, fight: 0.8,
    body: '#6b5b73', belly: '#b8a6c2', fin: '#4c3f55', pattern: 'mottle', shape: 'long' },
  { id: 'goldcarp', name: 'Golden Carp', family: 'carp', rarity: 3,
    spots: { reeds: 1.6, cove: 1.8, pier: 1 }, times: { dawn: 1.6, morning: 1, dusk: 1.6, night: 0.5 },
    zone: 'mid', size: [30, 58], value: 64, fight: 0.95,
    body: '#e8b93c', belly: '#fff0c0', fin: '#c78f1e', pattern: 'scales', shape: 'round' },
  { id: 'misttrout', name: 'Mist Trout', family: 'trout', rarity: 2,
    spots: { channel: 2.4, pier: 1.4, cove: 0.8 }, times: { dawn: 1.8, morning: 1.2, dusk: 1.5, night: 0.4 },
    zone: 'far', size: [24, 46], value: 38, fight: 0.9,
    body: '#7fb3c8', belly: '#e8f4f8', fin: '#4f8299', pattern: 'spots', shape: 'slim' },
  { id: 'pike', name: 'Reed Pike', family: 'hunter', rarity: 3,
    spots: { reeds: 2, channel: 1.6, pier: 1.2 }, times: { dawn: 1.5, morning: 1, dusk: 1.7, night: 0.6 },
    zone: 'mid', size: [40, 78], value: 72, fight: 1.25,
    body: '#5d7d4a', belly: '#dfe8c8', fin: '#3f5a30', pattern: 'mottle', shape: 'long' },
  { id: 'lanterneel', name: 'Lantern Eel', family: 'night', rarity: 3,
    spots: { cove: 2.6, channel: 1.4, pier: 1 }, times: { dawn: 0.2, morning: 0.1, dusk: 1.2, night: 2.6 },
    zone: 'mid', size: [45, 85], value: 88, fight: 1.1,
    body: '#3d4a7a', belly: '#9fb4e8', fin: '#ffd76a', pattern: 'glowdots', shape: 'eel' },
  { id: 'moonkoi', name: 'Moon Koi', family: 'carp', rarity: 4,
    spots: { cove: 2.2, reeds: 1 }, times: { dawn: 0.7, morning: 0.4, dusk: 1.4, night: 2 },
    zone: 'near', size: [32, 60], value: 150, fight: 1.05,
    body: '#f4f1e6', belly: '#ffffff', fin: '#e86a5a', pattern: 'patches', shape: 'round' },
  { id: 'deepsturgeon', name: 'Deep Sturgeon', family: 'bottom', rarity: 4,
    spots: { channel: 2.8, pier: 0.7 }, times: { dawn: 1, morning: 0.8, dusk: 1.2, night: 1.4 },
    zone: 'far', size: [70, 130], value: 210, fight: 1.6,
    body: '#5a6a72', belly: '#c8d4d8', fin: '#39464c', pattern: 'plates', shape: 'long' },
  { id: 'emberbass', name: 'Ember Bass', family: 'hunter', rarity: 3,
    spots: { pier: 2.2, channel: 1.6, cove: 1.2 }, times: { dawn: 1.3, morning: 1.1, dusk: 1.8, night: 0.8 },
    zone: 'mid', size: [30, 52], value: 80, fight: 1.3,
    body: '#b85c38', belly: '#f4d8b8', fin: '#7e3a20', pattern: 'bars', shape: 'round' },
  { id: 'glassminnow', name: 'Glass Minnow', family: 'panfish', rarity: 2,
    spots: { pier: 2, cove: 1.8, reeds: 1.4 }, times: { dawn: 1.2, morning: 1.5, dusk: 1.1, night: 0.7 },
    zone: 'near', size: [8, 15], value: 16, fight: 0.25,
    body: '#cfe8ec', belly: '#ffffff', fin: '#8fc4cc', pattern: 'stripe', shape: 'slim' },
  { id: 'oldlantern', name: 'Old Lantern', family: 'night', rarity: 5,
    spots: { cove: 1.6, channel: 1 }, times: { dawn: 0.15, morning: 0.05, dusk: 0.8, night: 2.2 },
    zone: 'far', size: [55, 95], value: 420, fight: 1.85,
    body: '#2e3a5c', belly: '#ffd76a', fin: '#ffb84d', pattern: 'glowdots', shape: 'round' },
];

export const RARITY_NAMES = ['', 'Common', 'Uncommon', 'Rare', 'Epic', 'Legendary'];
export const RARITY_COLORS = ['', '#b8c4c8', '#7fd08a', '#5ab0e8', '#c07fe8', '#ffb84d'];

// One goal per day, drawn from the seed. Bonus coins if met by day's end.
export const GOALS = [
  { id: 'species4', text: 'Catch 4 different species', bonus: 60,
    check: (day) => new Set(day.catches.map((c) => c.speciesId)).size >= 4 },
  { id: 'value300', text: 'Land 300 coins of fish', bonus: 70,
    check: (day) => day.value >= 300 },
  { id: 'rare', text: 'Catch a Rare (★★★) or better fish', bonus: 80,
    check: (day) => day.catches.some((c) => c.rarity >= 3) },
  { id: 'six', text: 'Land 6 fish in the day', bonus: 55,
    check: (day) => day.catches.length >= 6 },
  { id: 'big', text: 'Catch a fish over 50 cm', bonus: 75,
    check: (day) => day.catches.some((c) => c.sizeCm >= 50) },
  { id: 'night', text: 'Catch 2 fish after dark', bonus: 65,
    check: (day) => day.catches.filter((c) => c.timeId === 'night').length >= 2 },
];

export function speciesById(id) { return SPECIES.find((s) => s.id === id); }
export function spotById(id) { return SPOTS.find((s) => s.id === id); }
export function lureById(id) { return LURES.find((l) => l.id === id); }
