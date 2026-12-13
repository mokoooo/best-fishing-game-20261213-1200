// rng.js — deterministic seeded random numbers for Lanternmere.
// Every random choice in the game flows through one of these generators,
// so a seed always replays the same day: same bites, same fish, same luck.

export function hashSeed(text) {
  // FNV-1a over the seed string, folded to an unsigned 32-bit integer.
  let h = 0x811c9dc5;
  const s = String(text);
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

export function makeRng(seedText) {
  // mulberry32: tiny, fast, and good enough for fish.
  let state = hashSeed(seedText) || 0x9e3779b9;
  function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  return {
    next,
    range(lo, hi) { return lo + next() * (hi - lo); },
    int(lo, hi) { return lo + Math.floor(next() * (hi - lo + 1)); },
    chance(p) { return next() < p; },
    pick(list) { return list[Math.floor(next() * list.length)]; },
    // Weighted choice over [{weight, ...}] rows; returns the chosen row.
    weighted(rows) {
      let total = 0;
      for (const row of rows) total += Math.max(0, row.weight);
      if (total <= 0) return null;
      let roll = next() * total;
      for (const row of rows) {
        roll -= Math.max(0, row.weight);
        if (roll <= 0) return row;
      }
      return rows[rows.length - 1];
    },
    shuffle(list) {
      const out = list.slice();
      for (let i = out.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        [out[i], out[j]] = [out[j], out[i]];
      }
      return out;
    },
  };
}
