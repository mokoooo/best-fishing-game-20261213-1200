// main.js — Lanternmere's game loop and input: charge and cast, read the
// bobber, strike, fight the fish on tension, land it, and move through
// the day from dawn to night. Rules live in engine.js, drawing in art.js,
// panels in ui.js; this file wires them together frame by frame.

import {
  newGame, currentTime, castLanding, rollBite, gradeStrike, startFight,
  stepFight, recordCatch, spendLure, buyGear, buyLure, advanceCast,
  goalMet, endDay, startNextDay, gearTier,
} from './engine.js';
import { speciesById } from './data.js';
import { drawScene, rodTip, W, H } from './art.js';
import { createUi } from './ui.js';
import { ensureAudio, toggleMute, isMuted, sfx } from './audio.js';

const params = new URLSearchParams(location.search);
const seed = params.get('seed') || 'lanternmere-1';
const scene = params.get('scene') || '';
const state = newGame(seed);

const canvas = document.getElementById('lake');
const ctx = canvas.getContext('2d');

// Phase machine: title -> ready -> casting -> waiting -> bite -> fight
// -> resolved -> (ready | summary). Overlays pause the water.
let phase = 'title';
let phaseT = 0;
let charge = 0; // cast power 0..1 while holding
let charging = false;
let chargeDir = 1;
let held = false; // mouse/space currently down (reeling)
let landing = null; // {reach, zone, sweet}
let bobberPos = null; // {x, y}
let biteRoll = null; // rollBite result for this cast
let nibblesFired = 0;
let biteFiredAt = 0;
let fight = null;
let strikeGrade = null;
let lastCatch = null;
let summary = null;
let overlayReturn = null; // phase to resume after an overlay closes
let reelClickT = 0;
let surgeWarned = false;
let stagedLeap = null;

const view = {
  t: 0,
  timeId: 'dawn',
  spotId: state.spotId,
  tension: 0,
  strain: 78,
  rodLift: 0,
  reelCrank: 0,
  lineTo: null,
  bobber: null,
  fishInWater: null,
  leapingFish: null,
  ripples: [],
  splashes: [],
};

const ui = createUi({
  onSpot(id) {
    if (phase !== 'ready') return;
    state.spotId = id;
    view.spotId = id;
    refreshPanels();
  },
  onLure(id) {
    if (phase !== 'ready') return;
    state.lureId = id;
    refreshPanels();
  },
  onShop() { openOverlay('shop'); },
  onLog() { openOverlay('log'); },
  onHelp() { openOverlay('help'); },
  onMute() { ensureAudio(); toggleMute(); refreshPanels(); },
  onStart() {
    ensureAudio();
    ui.closeSheet();
    phase = 'ready';
    phaseT = 0;
    refreshPanels();
  },
  onCloseOverlay() { closeOverlay(); },
  onBuyGear(kind) {
    const result = buyGear(state, kind);
    if (result.ok) { sfx.buy(); ui.toast(`✨ ${result.tier.name} — yours!`); }
    ui.showShop(state);
    refreshPanels();
  },
  onBuyLure(id) {
    const result = buyLure(state, id, 5);
    if (result.ok) sfx.buy();
    ui.showShop(state);
    refreshPanels();
  },
  onNextDay() {
    startNextDay(state);
    summary = null;
    ui.closeSheet();
    phase = 'ready';
    phaseT = 0;
    ui.toast(`🌅 Day ${state.day} — ${state.goal.text} (+${state.goal.bonus}c)`, 3400);
    refreshPanels();
  },
});

function openOverlay(kind) {
  if (phase === 'title' || phase === 'summary') {
    // Shop from the summary sheet keeps the summary underneath.
    if (kind === 'shop' && phase === 'summary') { ui.showShop(state); overlayReturn = 'summary-shop'; }
    return;
  }
  if (ui.isOpen()) return;
  overlayReturn = phase;
  if (kind === 'shop') ui.showShop(state);
  else if (kind === 'log') ui.showLog(state);
  else if (kind === 'help') ui.showHelp();
}

function closeOverlay() {
  ui.closeSheet();
  if (overlayReturn === 'summary-shop' && summary) {
    ui.showSummary(state, summary);
    overlayReturn = null;
    return;
  }
  if (phase === 'caught-card') {
    finishCast();
  }
  overlayReturn = null;
  refreshPanels();
}

// --- Geometry -------------------------------------------------------------
function landingPoint(reach) {
  return { x: 540 + reach * 560, y: 604 - reach * 128 };
}
function fightFishPoint(distance) {
  const p = Math.max(0, Math.min(1, (distance - 1.2) / 20));
  return { x: 452 + p * 580, y: 612 - p * 128 };
}

function addRipple(x, y, maxR = 54, life = 1.6) {
  view.ripples.push({ x, y, maxR, life, age: 0 });
}
function addSplash(x, y, power = 1) {
  view.splashes.push({ x, y, power, drops: 26, life: 0.85, age: 0, seed: Math.floor(view.t * 997) + view.splashes.length * 131 });
}

// --- Cast flow --------------------------------------------------------------
function beginCharge() {
  if (phase !== 'ready' || ui.isOpen()) return;
  ensureAudio();
  charging = true;
  charge = 0;
  chargeDir = 1;
}

function releaseCast() {
  if (!charging) return;
  charging = false;
  if (phase !== 'ready') return;
  spendLure(state);
  landing = castLanding(state, charge);
  bobberPos = landingPoint(landing.reach);
  phase = 'casting';
  phaseT = 0;
  sfx.cast();
  refreshPanels();
}

function landBobber() {
  phase = 'waiting';
  phaseT = 0;
  nibblesFired = 0;
  biteRoll = rollBite(state, landing);
  sfx.plip();
  addRipple(bobberPos.x, bobberPos.y + 4, 62, 1.8);
  addSplash(bobberPos.x, bobberPos.y, 0.45);
  if (landing.sweet) ui.toast('🎯 Sweet-spot cast — rare fish notice!', 1800);
  refreshPanels();
}

function strike() {
  if (phase === 'waiting') {
    // Striking at a nibble (or at nothing) scares whatever was coming.
    view.rodLift = 1;
    sfx.strike();
    resolveCast(biteRoll && biteRoll.fish
      ? '💨 Too eager — you struck at a nibble and scared it off.'
      : '💨 You struck at empty water. Nothing was there.');
  } else if (phase === 'bite') {
    const dt = phaseT;
    strikeGrade = gradeStrike(dt, biteRoll.window);
    view.rodLift = 1;
    sfx.strike();
    if (strikeGrade === 'late') {
      resolveCast('🐟 Too late — it spat the hook and slipped away.');
      return;
    }
    fight = startFight(state, biteRoll.fish, landing.zone, strikeGrade);
    phase = 'fight';
    phaseT = 0;
    surgeWarned = false;
    const sp = speciesById(fight.fish.speciesId);
    addSplash(bobberPos.x, bobberPos.y, 1.1);
    sfx.splash();
    ui.toast(strikeGrade === 'perfect'
      ? `✦ Perfect strike! A ${sp.name} is on!`
      : `🎣 Hooked! A ${sp.name} is on the line!`, 2200);
    refreshPanels();
  }
}

function resolveCast(message) {
  phase = 'resolved';
  phaseT = 0;
  fight = null;
  if (message) ui.toast(message, 2600);
  refreshPanels();
}

function finishCast() {
  // Move to the next cast, or close the day.
  view.lineTo = null;
  view.bobber = null;
  view.fishInWater = null;
  view.leapingFish = null;
  view.tension = 0;
  stagedLeap = null;
  if (advanceCast(state) === 'day-over') {
    summary = endDay(state);
    phase = 'summary';
    phaseT = 0;
    sfx.dayEnd();
    ui.showSummary(state, summary);
  } else {
    phase = 'ready';
    phaseT = 0;
  }
  refreshPanels();
}

function landFish() {
  const fish = fight.fish;
  const { isNew } = recordCatch(state, fish);
  lastCatch = { fish, isNew };
  const p = fightFishPoint(1.2);
  addSplash(p.x, p.y, 1.5);
  sfx.splash();
  sfx.catchChime(fish.rarity);
  setTimeout(() => sfx.coin(), 350);
  phase = 'caught-card';
  phaseT = 0;
  fight = null;
  view.leapingFish = {
    species: speciesById(fish.speciesId),
    x: 560, y: 452, len: 210, angle: -0.42,
  };
  view.lineTo = { x: 640, y: 428 };
  view.bobber = null;
  view.tension = 30;
  ui.showCatch(state, fish, isNew, strikeGrade);
  refreshPanels();
}

// --- Panels -----------------------------------------------------------------
function hintAndMeter() {
  const strain = gearTier(state, 'line').strain;
  switch (phase) {
    case 'title':
      return { hint: '🏮 Welcome to Lanternmere', meter: null };
    case 'ready': {
      const rod = gearTier(state, 'rod');
      const sweetCentre = 0.55;
      return {
        hint: charging
          ? 'Release to cast — land in the <span class="good">green sweet-spot</span>!'
          : 'Hold <kbd>Space</kbd> / mouse to charge your cast · pick a spot & bait',
        meter: {
          value: charge,
          color: charging ? 'linear-gradient(90deg,#7fd08a,#ffb84d,#ff7a5a)' : 'rgba(246,239,221,0.35)',
          zoneBand: [sweetCentre - rod.sweet / 2, sweetCentre + rod.sweet / 2],
          leftLabel: 'Near · shallows fish',
          rightLabel: 'Far · deep fish',
        },
      };
    }
    case 'casting':
      return { hint: `Casting to ${landing.zone} water…`, meter: null };
    case 'waiting':
      return { hint: '👀 Watch the bobber… nibbles dip it. Wait for the plunge!', meter: null };
    case 'bite':
      return { hint: '<span class="warn">❗ STRIKE! Press Space / click NOW!</span>', meter: null };
    case 'fight': {
      const f = fight;
      const warn = f.surgePhase === 'warning'
        ? '<span class="warn">⚠️ Rod shaking — surge coming! Ease off!</span>'
        : f.surgePhase === 'surging'
          ? '<span class="warn">🌊 It surges! Let it run — don\'t reel!</span>'
          : f.tension > strain * 0.85
            ? '<span class="warn">🧵 Line screaming — ease off!</span>'
            : 'Hold to reel · tension in the <span class="good">green</span>';
      return {
        hint: `${warn} · ${f.distance.toFixed(1)}m · stamina ${Math.round(f.stamina)}%`,
        meter: {
          value: f.tension / 115,
          color: f.tension > strain ? '#ff5a46' : f.tension > strain * 0.8 ? '#ffb84d' : '#7fd08a',
          zoneBand: [28 / 115, (strain * 0.85) / 115],
          dangerFrom: strain / 115,
          leftLabel: 'Slack — it escapes',
          rightLabel: `Snap at ${strain}`,
        },
      };
    }
    case 'caught-card':
      return { hint: '🐟 Landed!', meter: null };
    case 'summary':
      return { hint: '🌙 The day is counted.', meter: null };
    default:
      return { hint: '…', meter: null };
  }
}

let lastPanelKey = '';
function refreshPanels(force = false) {
  const { hint, meter } = hintAndMeter();
  const key = [phase, state.coins, state.cast, state.spotId, state.lureId,
    state.catchesToday.length, state.dayValue, charging, isMuted(),
    meter ? Math.round(meter.value * 60) : -1,
    fight ? `${Math.round(fight.distance * 2)}:${Math.round(fight.stamina)}:${fight.surgePhase}` : '',
  ].join('|');
  if (!force && key === lastPanelKey) return;
  lastPanelKey = key;
  ui.renderHud(state, { time: currentTime(state), goalMet: goalMet(state), muted: isMuted() });
  ui.renderLogStrip(state);
  ui.renderBottom(state, { hint, meter, canChangeSpot: phase === 'ready' && !ui.isOpen() });
}

// --- Per-frame update ---------------------------------------------------------
function update(dt) {
  view.t += dt;
  view.timeId = currentTime(state).id;
  view.spotId = state.spotId;
  view.strain = gearTier(state, 'line').strain;
  view.rodLift *= Math.pow(0.02, dt); // ease back to rest
  if (Math.abs(view.rodLift) < 0.01) view.rodLift = 0;

  for (const r of view.ripples) r.age += dt;
  view.ripples = view.ripples.filter((r) => r.age < r.life);
  for (const s of view.splashes) s.age += dt;
  view.splashes = view.splashes.filter((s) => s.age < s.life);

  if (ui.isOpen() && phase !== 'caught-card' && phase !== 'summary' && phase !== 'title') {
    return; // overlays pause the water
  }
  phaseT += dt;

  if (phase === 'ready' && charging) {
    charge += chargeDir * dt / 1.05;
    if (charge >= 1) { charge = 1; chargeDir = -1; }
    if (charge <= 0) { charge = 0; chargeDir = 1; }
  }

  if (phase === 'casting') {
    const p = Math.min(1, phaseT / 0.72);
    const tip = rodTip(view);
    const x = tip.x + (bobberPos.x - tip.x) * p;
    const y = tip.y + (bobberPos.y - tip.y) * p - Math.sin(p * Math.PI) * 150;
    view.lineTo = { x, y };
    view.bobber = { x, y, dip: 0, tilt: p * 2 };
    view.rodLift = Math.sin(p * Math.PI) * 0.7;
    if (p >= 1) landBobber();
  }

  if (phase === 'waiting' || phase === 'bite') {
    const bob = Math.sin(view.t * 2.1) * 2.4;
    let dip = 0;
    let exclaim = false;
    if (phase === 'waiting') {
      while (nibblesFired < biteRoll.nibbles.length && phaseT >= biteRoll.nibbles[nibblesFired]) {
        nibblesFired += 1;
        sfx.nibble();
        addRipple(bobberPos.x, bobberPos.y + 4, 34, 1.1);
      }
      const lastNibble = biteRoll.nibbles[nibblesFired - 1];
      if (lastNibble !== undefined && phaseT - lastNibble < 0.34) {
        dip = Math.sin((phaseT - lastNibble) / 0.34 * Math.PI) * 7;
      }
      if (phaseT >= biteRoll.biteAt) {
        if (biteRoll.fish) {
          phase = 'bite';
          phaseT = 0;
          biteFiredAt = view.t;
          sfx.bite();
          addRipple(bobberPos.x, bobberPos.y + 4, 72, 1.4);
          refreshPanels(true);
        } else {
          resolveCast('🌫️ Nothing stirred. The lake keeps its secrets this cast.');
        }
      }
    }
    if (phase === 'bite') {
      dip = 13 + Math.sin(view.t * 26) * 2;
      exclaim = true;
      if (phaseT > biteRoll.window + 0.55) {
        resolveCast('🐟 Too slow — it felt the hook and was gone.');
      }
    }
    view.bobber = { x: bobberPos.x, y: bobberPos.y + bob, dip, tilt: Math.sin(view.t * 1.7) * 0.14, exclaim };
    view.lineTo = { x: bobberPos.x, y: bobberPos.y + bob + dip - 18 };
    view.fishInWater = biteRoll && biteRoll.fish
      ? { x: bobberPos.x + Math.sin(view.t * 0.8) * 46, y: bobberPos.y }
      : null;
    view.tension = 4;
  }

  if (phase === 'fight' && fight) {
    const before = fight.surgePhase;
    stepFight(state, fight, held, dt);
    if (fight.surgePhase === 'warning' && before !== 'warning' && !surgeWarned) {
      sfx.surgeWarn();
      surgeWarned = true;
    }
    if (fight.surgePhase === 'calm') surgeWarned = false;
    if (held) {
      view.reelCrank += dt * 14;
      reelClickT += dt;
      if (reelClickT > 0.09) { reelClickT = 0; sfx.reelClick(); }
    }
    view.tension = fight.tension;
    const p = fightFishPoint(fight.distance);
    const surging = fight.surgePhase === 'surging';
    if (stagedLeap) {
      view.leapingFish = stagedLeap;
      view.lineTo = { x: stagedLeap.x + stagedLeap.len * 0.42, y: stagedLeap.y - 6 };
    } else if (surging && fight.fish.rarity >= 2) {
      // The fish breaks the surface on its run.
      const leapP = Math.min(1, fight.surgeT / 1.6);
      view.leapingFish = {
        species: speciesById(fight.fish.speciesId),
        x: p.x, y: p.y - Math.sin(leapP * Math.PI) * 96,
        len: 120 + fight.fish.sizeCm * 1.5,
        angle: -0.55 + leapP * 1.0,
      };
      view.lineTo = { x: p.x + 40, y: view.leapingFish.y };
      if (leapP < 0.12 || leapP > 0.88) addSplash(p.x, p.y, 0.8);
    } else {
      view.leapingFish = null;
      view.lineTo = { x: p.x + 30, y: p.y - 4 };
      if (fight.tension > 40 && view.splashes.length < 3 && Math.floor(view.t * 3) !== Math.floor((view.t - dt) * 3)) {
        addSplash(p.x, p.y, 0.55);
        addRipple(p.x, p.y + 4, 58, 1.2);
      }
    }
    view.bobber = null;
    view.fishInWater = view.leapingFish ? null : { x: p.x, y: p.y - 6 };

    if (fight.outcome === 'caught') landFish();
    else if (fight.outcome === 'broke') {
      sfx.snap();
      addSplash(p.x, p.y, 1.2);
      resolveCast('💥 SNAP! The line parted — too much tension on the surge.');
    } else if (fight.outcome === 'escaped') {
      sfx.escape();
      resolveCast('🌊 It ran the line out and was gone. Keep some tension on!');
    }
  }

  if (phase === 'resolved' && phaseT > 1.5) finishCast();
  refreshPanels();
}

function frame(now) {
  const dt = Math.min(0.05, (now - frame.last) / 1000 || 0.016);
  frame.last = now;
  update(dt);
  ctx.clearRect(0, 0, W, H);
  drawScene(ctx, view);
  requestAnimationFrame(frame);
}
frame.last = 0;

// --- Input ------------------------------------------------------------------
function pressDown() {
  ensureAudio();
  held = true;
  if (ui.isOpen()) return;
  if (phase === 'ready') beginCharge();
  else if (phase === 'waiting' || phase === 'bite') strike();
}
function pressUp() {
  held = false;
  if (charging) releaseCast();
}
canvas.addEventListener('pointerdown', (e) => { e.preventDefault(); pressDown(); });
window.addEventListener('pointerup', pressUp);
window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  const key = e.key.toLowerCase();
  if (key === ' ' || key === 'enter') {
    e.preventDefault();
    if (phase === 'title' && ui.isOpen()) { ui.closeSheet(); phase = 'ready'; refreshPanels(true); return; }
    if (phase === 'caught-card') { closeOverlay(); return; }
    pressDown();
  } else if (key >= '1' && key <= '4' && phase === 'ready' && !ui.isOpen()) {
    state.spotId = ['reeds', 'channel', 'pier', 'cove'][Number(key) - 1];
    refreshPanels(true);
  } else if (key === 'b') openOverlay('shop');
  else if (key === 'l') openOverlay('log');
  else if (key === 'h') openOverlay('help');
  else if (key === 'm') { ensureAudio(); toggleMute(); refreshPanels(true); }
  else if (key === 'escape' && ui.isOpen() && phase !== 'title' && phase !== 'summary') closeOverlay();
});
window.addEventListener('keyup', (e) => {
  if (e.key === ' ' || e.key === 'Enter') pressUp();
});

// Fit the 1280x720 stage into the window.
function fitStage() {
  const scale = Math.min(window.innerWidth / W, window.innerHeight / H);
  document.getElementById('stage').style.transform = `scale(${scale})`;
}
window.addEventListener('resize', fitStage);
fitStage();

// --- Staged scenes for screenshots (?scene=...) -------------------------------
// Deterministic mid-game states so the maker can photograph the game at
// its most complete. Normal play (no ?scene=) is unaffected.
function seedCatch(speciesId, sizeCm, value, timeId) {
  const sp = speciesById(speciesId);
  const entry = {
    speciesId, rarity: sp.rarity, sizeCm, weightKg: 1, value,
    spotId: state.spotId, timeId, day: state.day,
  };
  state.catchesToday.push(entry);
  state.dayValue += value;
  state.coins += value;
  state.totalCatches += 1;
  state.totalValue += value;
  const slot = state.log[speciesId] || { count: 0, bestCm: 0 };
  slot.count += 1;
  slot.bestCm = Math.max(slot.bestCm, sizeCm);
  state.log[speciesId] = slot;
  return entry;
}

function stageScene(name) {
  if (name === 'cover') {
    // Dusk at the pier, five fish in the basket, an Ember Bass leaping
    // on a taut line — water, line, fish, count and log in one frame.
    state.spotId = 'pier';
    state.cast = 8; // dusk
    state.coins = 96;
    seedCatch('sunperch', 21.5, 14, 'dawn');
    seedCatch('misttrout', 38.2, 52, 'morning');
    seedCatch('goldcarp', 44.0, 88, 'morning');
    seedCatch('reeddace', 17.8, 10, 'dusk');
    seedCatch('emberbass', 36.4, 74, 'dusk');
    state.gear = { rod: 1, reel: 1, line: 1 };
    state.lureId = 'spinner';
    landing = { reach: 0.62, zone: 'mid', sweet: true };
    bobberPos = landingPoint(0.62);
    fight = startFight(state,
      { speciesId: 'emberbass', rarity: 3, sizeCm: 47.6, weightKg: 1.9, value: 104, fight: 1.3 },
      'mid', 'perfect');
    fight.distance = 9.4;
    fight.tension = 63;
    fight.stamina = 58;
    phase = 'fight';
    stagedLeap = {
      species: speciesById('emberbass'),
      x: 806, y: 438, len: 252, angle: -0.48,
    };
    view.tension = 63;
    addRipple(806, 540, 90, 99);
    addSplash(760, 545, 1.2);
    view.splashes[0].age = 0.32;
  } else if (name === 'bite') {
    // Night in Lantern Cove: the bobber plunges, lanterns lit.
    state.spotId = 'cove';
    state.cast = 11; // night
    state.coins = 214;
    state.lureId = 'moth';
    seedCatch('sunperch', 19.2, 12, 'dawn');
    seedCatch('pike', 58.0, 96, 'dusk');
    seedCatch('lanterneel', 66.5, 112, 'night');
    landing = { reach: 0.34, zone: 'near', sweet: false };
    bobberPos = landingPoint(0.34);
    biteRoll = {
      fish: { speciesId: 'lanterneel', rarity: 3, sizeCm: 61, weightKg: 1.4, value: 98, fight: 1.1 },
      nibbles: [], biteAt: 0, window: 0.78,
    };
    phase = 'bite';
    phaseT = 0.12;
    // Keep the bite moment frozen for the photograph.
    biteRoll.window = 999;
  } else if (name === 'log') {
    state.spotId = 'reeds';
    state.cast = 5; // morning
    state.coins = 187;
    seedCatch('sunperch', 22.1, 15, 'dawn');
    seedCatch('sunperch', 18.4, 11, 'dawn');
    seedCatch('reeddace', 16.9, 9, 'morning');
    seedCatch('misttrout', 41.3, 58, 'morning');
    seedCatch('goldcarp', 49.7, 102, 'morning');
    seedCatch('glassminnow', 13.2, 19, 'morning');
    seedCatch('pike', 63.5, 118, 'dawn');
    phase = 'ready';
    ui.showLog(state);
  } else if (name === 'shop') {
    state.spotId = 'channel';
    state.cast = 7; // dusk
    state.coins = 342;
    state.gear = { rod: 1, reel: 0, line: 1 };
    state.lureStock = { corn: 8, spinner: 3, moth: 2 };
    seedCatch('mudcat', 44.8, 34, 'dusk');
    seedCatch('deepsturgeon', 96.0, 268, 'dusk');
    phase = 'ready';
    ui.showShop(state);
  }
  view.spotId = state.spotId;
  view.timeId = currentTime(state).id;
  refreshPanels(true);
}

if (scene) stageScene(scene);
else ui.showTitle(state);
refreshPanels(true);
requestAnimationFrame(frame);

// Small handle for automated play-testing in a headless browser.
window.__lanternmere = {
  state,
  get phase() { return phase; },
  get fight() { return fight; },
  pressDown, pressUp,
};
