// engine.js — Lanternmere's rules: cast zones, bite odds, strike grades,
// the tension fight, the shop and the day cycle. Pure logic, no DOM, so
// the same code the player feels can be simulated headlessly in tests.

import { makeRng } from './rng.js';
import {
  SPECIES, SPOTS, LURES, GEAR, GOALS, CASTS_PER_DAY,
  timeForCast, speciesById, lureById,
} from './data.js';

export const ZONES = ['near', 'mid', 'far'];
export const ZONE_DISTANCE = { near: 8, mid: 14, far: 21 }; // metres of line out

export function newGame(seedText) {
  const rng = makeRng(seedText);
  const state = {
    seed: String(seedText),
    rng,
    coins: 40,
    day: 1,
    cast: 1, // 1..CASTS_PER_DAY, then the day ends
    spotId: 'reeds',
    lureId: 'worm',
    gear: { rod: 0, reel: 0, line: 0 },
    lureStock: { corn: 3, spinner: 2, moth: 1 },
    catchesToday: [],
    dayValue: 0,
    goal: null,
    goalPaid: false,
    log: {}, // speciesId -> {count, bestCm}
    totalCatches: 0,
    totalValue: 0,
    bestFish: null,
  };
  state.goal = drawGoal(state);
  return state;
}

export function drawGoal(state) {
  return state.rng.pick(GOALS);
}

export function currentTime(state) { return timeForCast(state.cast); }
export function gearTier(state, kind) { return GEAR[kind].tiers[state.gear[kind]]; }

// Cast power 0..1 (after rod reach) lands in a distance zone. The sweet
// spot is a band around the zone centre: land in it and rare fish notice.
export function castLanding(state, power) {
  const rod = gearTier(state, 'rod');
  const reach = Math.min(1, Math.max(0, power)) * rod.reach;
  const zone = reach < 0.38 ? 'near' : reach < 0.72 ? 'mid' : 'far';
  const centre = { near: 0.24, mid: 0.55, far: 0.86 }[zone];
  const sweet = Math.abs(reach - centre) <= rod.sweet / 2;
  return { reach, zone, sweet };
}

const RARITY_BASE = { 1: 100, 2: 46, 3: 19, 4: 6.5, 5: 1.7 };

export function speciesWeights(state, zone, sweet) {
  const time = currentTime(state);
  const lure = lureById(state.lureId);
  return SPECIES.map((sp) => {
    let w = RARITY_BASE[sp.rarity];
    w *= sp.spots[state.spotId] ?? 0.22;
    w *= sp.times[time.id] ?? 0.3;
    const zoneGap = Math.abs(ZONES.indexOf(sp.zone) - ZONES.indexOf(zone));
    w *= zoneGap === 0 ? 1.7 : zoneGap === 1 ? 0.8 : 0.32;
    w *= lure.likes[sp.family] ?? 1;
    if (sweet && sp.rarity >= 3) w *= 1.6;
    return { species: sp, weight: w };
  });
}

// Roll what (if anything) takes the bait this cast, and the rhythm of
// nibbles before the real bite. Returns null fish for a quiet cast.
export function rollBite(state, landing) {
  const rng = state.rng;
  const lure = lureById(state.lureId);
  const quietChance = lure.id === 'worm' ? 0.16 : 0.08;
  const nibbleCount = rng.int(0, 3);
  const nibbles = [];
  let t = rng.range(0.9, 1.8);
  for (let i = 0; i < nibbleCount; i++) {
    nibbles.push(t);
    t += rng.range(0.8, 1.9);
  }
  const biteAt = t + rng.range(0.7, 2.2);
  if (rng.chance(quietChance)) {
    return { fish: null, nibbles, biteAt: biteAt + 2.5, window: 0 };
  }
  const chosen = rng.weighted(speciesWeights(state, landing.zone, landing.sweet));
  const sp = chosen.species;
  const sizeFrac = Math.pow(rng.next(), 1.5); // big ones are rare
  const sizeCm = Math.round((sp.size[0] + (sp.size[1] - sp.size[0]) * sizeFrac) * 10) / 10;
  const plump = sp.shape === 'round' ? 1.25 : sp.shape === 'eel' ? 0.55 : 0.9;
  const weightKg = Math.round((Math.pow(sizeCm, 3) / 95000) * plump * 100) / 100;
  const value = Math.max(2, Math.round(sp.value * (0.55 + sizeFrac * 1.15)));
  const window = Math.max(0.55, 1.05 - sp.rarity * 0.09);
  return {
    fish: { speciesId: sp.id, rarity: sp.rarity, sizeCm, weightKg, value, fight: sp.fight },
    nibbles, biteAt, window,
  };
}

// Strike timing: dt seconds after the bite moment. Before the bite the
// strike scares the fish off; inside the window it hooks.
export function gradeStrike(dt, window) {
  if (dt < 0) return 'early';
  if (dt <= window * 0.35) return 'perfect';
  if (dt <= window) return 'good';
  return 'late';
}

// --- The fight -----------------------------------------------------------
// Distance, tension and stamina. Reel to pull the fish in but tension
// climbs; ease off and tension falls while the fish takes line back.
// Surges are telegraphed: reeling through one spikes tension hard.

export function startFight(state, fish, zone, strikeGrade) {
  return {
    fish,
    distance: ZONE_DISTANCE[zone],
    tension: 34,
    stamina: strikeGrade === 'perfect' ? 72 : 100,
    surgeIn: state.rng.range(2.2, 4.2),
    surgePhase: 'calm', // calm -> warning -> surging -> calm
    surgeT: 0,
    overStrainT: 0,
    elapsed: 0,
    outcome: null, // 'caught' | 'broke' | 'escaped'
  };
}

export function stepFight(state, fight, reeling, dt) {
  if (fight.outcome) return fight;
  const reel = gearTier(state, 'reel');
  const line = gearTier(state, 'line');
  const f = fight.fish.fight;
  fight.elapsed += dt;

  // Surge cycle: warning (rod tip shakes) then the run itself.
  fight.surgeT += dt;
  if (fight.surgePhase === 'calm' && fight.surgeT >= fight.surgeIn) {
    fight.surgePhase = 'warning'; fight.surgeT = 0;
  } else if (fight.surgePhase === 'warning' && fight.surgeT >= 0.75) {
    fight.surgePhase = 'surging'; fight.surgeT = 0;
  } else if (fight.surgePhase === 'surging' && fight.surgeT >= 1.6) {
    fight.surgePhase = 'calm'; fight.surgeT = 0;
    fight.surgeIn = state.rng.range(2.6, 5.0) / (0.55 + f * 0.38);
  }
  const surging = fight.surgePhase === 'surging';

  if (reeling) {
    fight.tension += (24 + f * 13) / reel.steady * dt;
    if (surging) fight.tension += 42 * dt;
    const tired = fight.stamina < 40 ? 1.6 : 1;
    fight.distance -= 2.45 * reel.pull * tired * dt;
    if (surging) fight.distance += 0.8 * f * dt; // it still takes line
  } else {
    fight.tension -= 36 * dt;
    if (surging) fight.distance += (1.5 + f * 1.1) * dt;
    else if (fight.tension < 14) fight.distance += 1.05 * dt; // slack line, fish wanders off
  }
  fight.tension = Math.max(0, Math.min(130, fight.tension));
  fight.distance = Math.max(0, fight.distance);

  // Keeping the line taut but safe wears the fish down.
  if (fight.tension >= 28 && fight.tension <= line.strain * 0.85) {
    fight.stamina = Math.max(0, fight.stamina - (6 + f * 1.7) * dt);
  }

  if (fight.tension > line.strain) {
    fight.overStrainT += dt;
    if (fight.overStrainT >= 0.45) fight.outcome = 'broke';
  } else {
    fight.overStrainT = Math.max(0, fight.overStrainT - dt * 2);
  }
  if (!fight.outcome && fight.distance > 27) fight.outcome = 'escaped';
  if (!fight.outcome && fight.distance <= 1.2) fight.outcome = 'caught';
  return fight;
}

// --- Catch, shop, day cycle ---------------------------------------------

export function recordCatch(state, fish) {
  const entry = {
    speciesId: fish.speciesId, rarity: fish.rarity, sizeCm: fish.sizeCm,
    weightKg: fish.weightKg, value: fish.value,
    spotId: state.spotId, timeId: currentTime(state).id, day: state.day,
  };
  const isNew = !state.log[fish.speciesId];
  state.catchesToday.push(entry);
  state.dayValue += fish.value;
  state.coins += fish.value;
  state.totalCatches += 1;
  state.totalValue += fish.value;
  const slot = state.log[fish.speciesId] || { count: 0, bestCm: 0 };
  slot.count += 1;
  slot.bestCm = Math.max(slot.bestCm, fish.sizeCm);
  state.log[fish.speciesId] = slot;
  if (!state.bestFish || fish.value > state.bestFish.value) state.bestFish = entry;
  return { entry, isNew };
}

export function spendLure(state) {
  if (state.lureId === 'worm') return true;
  if ((state.lureStock[state.lureId] || 0) <= 0) {
    state.lureId = 'worm';
    return false;
  }
  state.lureStock[state.lureId] -= 1;
  return true;
}

export function buyGear(state, kind) {
  const next = state.gear[kind] + 1;
  if (next >= GEAR[kind].tiers.length) return { ok: false, why: 'maxed' };
  const tier = GEAR[kind].tiers[next];
  if (state.coins < tier.price) return { ok: false, why: 'coins' };
  state.coins -= tier.price;
  state.gear[kind] = next;
  return { ok: true, tier };
}

export function buyLure(state, lureId, count = 5) {
  const lure = lureById(lureId);
  if (!lure || lure.id === 'worm') return { ok: false, why: 'n/a' };
  const cost = lure.price * count;
  if (state.coins < cost) return { ok: false, why: 'coins' };
  state.coins -= cost;
  state.lureStock[lureId] = (state.lureStock[lureId] || 0) + count;
  return { ok: true, cost };
}

// Advance after a resolved cast. Returns 'day-over' when the light is gone.
export function advanceCast(state) {
  if (state.cast >= CASTS_PER_DAY) return 'day-over';
  state.cast += 1;
  return 'next';
}

export function goalMet(state) {
  return state.goal.check({ catches: state.catchesToday, value: state.dayValue });
}

export function endDay(state) {
  const met = goalMet(state);
  let bonus = 0;
  if (met && !state.goalPaid) {
    bonus = state.goal.bonus;
    state.coins += bonus;
    state.goalPaid = true;
  }
  return {
    day: state.day,
    catches: state.catchesToday.slice(),
    value: state.dayValue,
    goalText: state.goal.text,
    goalMet: met,
    bonus,
    best: state.catchesToday.reduce((a, c) => (!a || c.value > a.value ? c : a), null),
  };
}

export function startNextDay(state) {
  state.day += 1;
  state.cast = 1;
  state.catchesToday = [];
  state.dayValue = 0;
  state.goalPaid = false;
  state.goal = drawGoal(state);
}

export function speciesName(id) { return speciesById(id).name; }
export { SPECIES, SPOTS, LURES, GEAR, CASTS_PER_DAY };
