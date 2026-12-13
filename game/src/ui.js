// ui.js — Lanternmere's DOM interface: top HUD (coins, catches, day value,
// goal), the right-hand catch log strip, spot tabs and lure picker along
// the bottom, and the overlay sheets (title, catch card, shop, species
// log, day summary, help). The canvas lake stays visible behind it all.

import { SPOTS, LURES, GEAR, SPECIES, RARITY_NAMES, RARITY_COLORS, speciesById, spotById } from './data.js';
import { drawFish } from './art.js';

const $ = (id) => document.getElementById(id);
export function el(tag, cls, html) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (html !== undefined) node.innerHTML = html;
  return node;
}
export function stars(rarity) { return '★'.repeat(rarity) + '☆'.repeat(5 - rarity); }

export function createUi(handlers) {
  const hud = $('hud');
  const logstrip = $('logstrip');
  const bottom = $('bottombar');
  const overlay = $('overlay');
  const toastNode = $('toast');
  let toastTimer = 0;

  function toast(text, ms = 2400) {
    toastNode.textContent = text;
    toastNode.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastNode.classList.remove('show'), ms);
  }

  // --- HUD ---------------------------------------------------------------
  function renderHud(state, view) {
    const time = view.time;
    const goalDone = view.goalMet;
    hud.innerHTML = '';
    const title = el('div', 'panel hud-title',
      `<div class="name">🏮 Lanternmere</div>
       <div class="sub">Day ${state.day} · ${time.icon} ${time.name} · Cast ${Math.min(state.cast, 12)}/12 · ${spotById(state.spotId).name}</div>`);
    const stats = el('div', 'panel hud-stats');
    stats.innerHTML = `
      <div class="stat"><div class="v coins">🪙 ${state.coins}</div><div class="k">Coins</div></div>
      <div class="stat"><div class="v">🐟 ${state.catchesToday.length}</div><div class="k">Caught today</div></div>
      <div class="stat"><div class="v">${state.dayValue}c</div><div class="k">Day's worth</div></div>`;
    const goal = el('div', `panel hud-goal${goalDone ? ' done' : ''}`,
      `<div class="k">🎯 Today's goal · +${state.goal.bonus}c</div>
       <div class="goal-text">${goalDone ? '✓ ' : ''}${state.goal.text}</div>`);
    const spacer = el('div', 'hud-spacer');
    const buttons = el('div', 'panel hud-buttons');
    for (const [label, fn] of [
      ['🛒 Shop', handlers.onShop],
      ['📖 Log', handlers.onLog],
      ['? Help', handlers.onHelp],
      [view.muted ? '🔇' : '🔊', handlers.onMute],
    ]) {
      const b = el('button', '', label);
      b.addEventListener('click', fn);
      buttons.appendChild(b);
    }
    hud.append(title, stats, goal, spacer, buttons);
  }

  // --- Catch log strip -----------------------------------------------------
  function renderLogStrip(state) {
    logstrip.className = 'panel';
    const rows = state.catchesToday.slice(-7).reverse();
    let html = `<h3>🎣 Today's catch</h3>`;
    if (!rows.length) {
      html += `<div class="log-empty">Nothing in the basket yet.<br>The lake is patient. Are you?</div>`;
    }
    for (const c of rows) {
      const sp = speciesById(c.speciesId);
      html += `<div class="log-row">
        <span class="dot" style="background:${sp.body}"></span>
        <span class="nm">${sp.name}</span>
        <span class="ct">${c.sizeCm}cm</span>
        <span class="val">+${c.value}c</span></div>`;
    }
    const speciesCount = new Set(state.catchesToday.map((c) => c.speciesId)).size;
    html += `<div class="log-total"><span>${state.catchesToday.length} fish · ${speciesCount} species</span>
      <span class="sum">${state.dayValue}c</span></div>`;
    logstrip.innerHTML = html;
  }

  // --- Bottom bar ----------------------------------------------------------
  function renderBottom(state, view) {
    bottom.innerHTML = '';
    const tabs = el('div', 'panel spot-tabs');
    SPOTS.forEach((spot, i) => {
      const b = el('button', `spot-tab${spot.id === state.spotId ? ' active' : ''}`,
        `<span class="nm">${spot.icon} ${spot.name}</span><span class="bl">${i + 1} · ${spot.blurb}</span>`);
      b.disabled = !view.canChangeSpot;
      b.addEventListener('click', () => handlers.onSpot(spot.id));
      tabs.appendChild(b);
    });

    const action = el('div', 'panel action-box');
    action.innerHTML = `<div class="action-hint">${view.hint}</div>`;
    if (view.meter) {
      const m = view.meter;
      const meter = el('div', 'meter');
      if (m.zoneBand) {
        const band = el('div', 'zone-band');
        band.style.left = `${m.zoneBand[0] * 100}%`;
        band.style.width = `${(m.zoneBand[1] - m.zoneBand[0]) * 100}%`;
        meter.appendChild(band);
      }
      if (m.dangerFrom !== undefined) {
        const danger = el('div', 'danger-band');
        danger.style.left = `${m.dangerFrom * 100}%`;
        meter.appendChild(danger);
      }
      const fill = el('div', 'fill');
      fill.style.width = `${Math.max(0, Math.min(1, m.value)) * 100}%`;
      fill.style.background = m.color;
      meter.appendChild(fill);
      const labels = el('div', 'meter-label', `<span>${m.leftLabel}</span><span>${m.rightLabel}</span>`);
      action.append(meter, labels);
    }

    const lureBox = el('div', 'panel lure-box');
    lureBox.appendChild(el('div', 'k', 'Bait & lures'));
    const row = el('div', 'lure-row');
    for (const lure of LURES) {
      const stock = lure.id === 'worm' ? '∞' : `×${state.lureStock[lure.id] || 0}`;
      const b = el('button', `lure-btn${lure.id === state.lureId ? ' active' : ''}`,
        `${lure.icon} ${lure.name.split(' ').pop()}<span class="stock">${stock}</span>`);
      b.title = `${lure.name} — ${lure.blurb}`;
      b.disabled = !view.canChangeSpot || (lure.id !== 'worm' && !(state.lureStock[lure.id] > 0));
      b.addEventListener('click', () => handlers.onLure(lure.id));
      row.appendChild(b);
    }
    lureBox.appendChild(row);
    bottom.append(tabs, action, lureBox);
  }

  // --- Overlays --------------------------------------------------------------
  function openSheet(node) {
    overlay.innerHTML = '';
    overlay.appendChild(node);
    overlay.classList.add('open');
  }
  function closeSheet() {
    overlay.classList.remove('open');
    overlay.innerHTML = '';
  }
  function isOpen() { return overlay.classList.contains('open'); }

  function showTitle(state) {
    const sheet = el('div', 'panel sheet title-sheet');
    sheet.innerHTML = `
      <div class="big">🏮 Lanternmere</div>
      <div class="tag">One lake, twelve casts a day, and whatever the light brings.</div>
      <div class="howto">
        🎣 <b>Cast:</b> hold <kbd>Space</kbd> (or mouse) to charge, release to throw.
        Land in the green sweet-spot and rare fish take notice.<br>
        👀 <b>Read the bite:</b> nibbles dip the bobber — striking then scares the fish.
        When it plunges with a <b>!</b>, strike fast.<br>
        🧵 <b>Fight:</b> hold to reel, ease off when it surges. Keep tension in the
        green; red snaps the line, slack lets it run.<br>
        🌅 <b>Spots & hours matter:</b> 4 spots, dawn to night, 12 species.
        Sell your catch, meet the day's goal, upgrade rod, reel and line.
      </div>`;
    const start = el('button', 'primary', `Start Day ${state.day} — ${state.goal.text} (+${state.goal.bonus}c)`);
    start.addEventListener('click', handlers.onStart);
    sheet.appendChild(start);
    sheet.appendChild(el('div', '', '<div style="margin-top:12px;opacity:.8;font-size:13.5px">Keys: <kbd>1–4</kbd> spots · <kbd>B</kbd> shop · <kbd>L</kbd> log · <kbd>H</kbd> help · <kbd>M</kbd> mute</div>'));
    openSheet(sheet);
  }

  function showCatch(state, fish, isNew, grade) {
    const sp = speciesById(fish.speciesId);
    const sheet = el('div', 'panel sheet catch-sheet');
    const gradeText = grade === 'perfect' ? '✦ Perfect strike ✦' : 'Caught!';
    sheet.innerHTML = `
      <div class="grade">${gradeText}</div>`;
    const cv = document.createElement('canvas');
    cv.width = 380; cv.height = 170;
    const c = cv.getContext('2d');
    if (fish.rarity >= 3) {
      const glow = c.createRadialGradient(190, 85, 10, 190, 85, 170);
      glow.addColorStop(0, `${RARITY_COLORS[fish.rarity]}55`);
      glow.addColorStop(1, `${RARITY_COLORS[fish.rarity]}00`);
      c.fillStyle = glow;
      c.fillRect(0, 0, 380, 170);
    }
    drawFish(c, sp, 190, 88, 300, -0.06, false);
    sheet.appendChild(cv);
    sheet.insertAdjacentHTML('beforeend', `
      ${isNew ? '<span class="new-badge">NEW SPECIES!</span>' : ''}
      <div class="fish-name">${sp.name}</div>
      <div class="rarity" style="color:${RARITY_COLORS[fish.rarity]}">${stars(fish.rarity)} ${RARITY_NAMES[fish.rarity]}</div>
      <div class="catch-stats">
        <div class="stat"><div class="v">${fish.sizeCm} cm</div><div class="k">Length</div></div>
        <div class="stat"><div class="v">${fish.weightKg} kg</div><div class="k">Weight</div></div>
        <div class="stat"><div class="v coins">+${fish.value}c</div><div class="k">Sold for</div></div>
      </div>
      <div style="opacity:.85;font-size:14px">Basket: ${state.catchesToday.length} fish · day's worth ${state.dayValue}c · purse 🪙 ${state.coins}</div>`);
    const row = el('div', 'close-row');
    row.style.justifyContent = 'center';
    const keep = el('button', 'primary', state.cast >= 12 ? 'See the day out →' : 'Keep fishing 🎣');
    keep.addEventListener('click', handlers.onCloseOverlay);
    const shop = el('button', '', '🛒 Shop');
    shop.addEventListener('click', handlers.onShop);
    row.append(shop, keep);
    sheet.appendChild(row);
    openSheet(sheet);
  }

  function showShop(state) {
    const sheet = el('div', 'panel sheet');
    sheet.innerHTML = `
      <div class="shop-head"><h2>🛒 Tackle shop</h2><div class="shop-coins">🪙 ${state.coins}</div></div>
      <div class="lede">Gear changes the fishing itself: rods reach farther and forgive the cast,
      reels pull harder and steady the tension, line holds a bigger surge.</div>`;
    const grid = el('div', 'shop-grid');
    const gearBlurb = {
      rod: 'Reach + cast sweet-spot. Far water holds the deep species.',
      reel: 'Pull speed + tension control during the fight.',
      line: 'Breaking strain. Surges you can hold through.',
    };
    for (const kind of ['rod', 'reel', 'line']) {
      const gear = GEAR[kind];
      const owned = state.gear[kind];
      const card = el('div', 'shop-card');
      let tiers = '';
      gear.tiers.forEach((tier, i) => {
        const cls = i <= owned ? 'owned' : i === owned + 1 ? 'next' : 'locked';
        const mark = i <= owned ? '✓' : i === owned + 1 ? '→' : '·';
        const price = i === 0 ? 'starting gear' : `${tier.price}c`;
        tiers += `<div class="${cls}">${mark} ${tier.name} <span style="opacity:.75">(${price})</span></div>`;
      });
      card.innerHTML = `<h4>${gear.icon} ${gear.name}</h4>
        <div class="desc">${gearBlurb[kind]}</div><div class="tiers">${tiers}</div>`;
      const next = gear.tiers[owned + 1];
      const buy = el('button', next && state.coins >= next.price ? 'primary' : '',
        next ? `Buy ${next.name} — ${next.price}c` : 'Best in the shop ✓');
      buy.disabled = !next || state.coins < next.price;
      buy.addEventListener('click', () => handlers.onBuyGear(kind));
      card.appendChild(buy);
      grid.appendChild(card);
    }
    // Lures card.
    const lureCard = el('div', 'shop-card');
    lureCard.innerHTML = `<h4>🪱 Bait & lures</h4>
      <div class="desc">Spent one per cast. The right lure in the right hour is half the game.</div>`;
    const tiers = el('div', 'tiers');
    for (const lure of LURES.slice(1)) {
      const row = el('div', '', `${lure.icon} <b>${lure.name}</b> ×${state.lureStock[lure.id] || 0}
        <span style="opacity:.75">— ${lure.blurb}</span> `);
      const buy = el('button', '', `Buy 5 · ${lure.price * 5}c`);
      buy.disabled = state.coins < lure.price * 5;
      buy.addEventListener('click', () => handlers.onBuyLure(lure.id));
      row.appendChild(buy);
      tiers.appendChild(row);
    }
    lureCard.appendChild(tiers);
    grid.appendChild(lureCard);
    sheet.appendChild(grid);
    const row = el('div', 'close-row');
    const close = el('button', 'primary', 'Back to the water');
    close.addEventListener('click', handlers.onCloseOverlay);
    row.appendChild(close);
    sheet.appendChild(row);
    openSheet(sheet);
  }

  function showLog(state) {
    const sheet = el('div', 'panel sheet wide');
    const found = Object.keys(state.log).length;
    sheet.innerHTML = `
      <div class="shop-head"><h2>📖 Species log</h2>
      <div class="shop-coins">${found}/${SPECIES.length} species</div></div>
      <div class="lede">Every species of Lanternmere, where it lives and when it feeds.
      All-time: ${state.totalCatches} fish landed, ${state.totalValue}c earned${state.bestFish ? `, best ${speciesById(state.bestFish.speciesId).name} (${state.bestFish.value}c)` : ''}.</div>`;
    const grid = el('div', 'log-grid');
    for (const sp of SPECIES) {
      const slot = state.log[sp.id];
      const card = el('div', `log-card${slot ? '' : ' unknown'}`);
      const cv = document.createElement('canvas');
      cv.width = 180; cv.height = 58;
      const c = cv.getContext('2d');
      if (slot) drawFish(c, sp, 90, 30, 142, 0, false);
      else {
        drawFish(c, { ...sp, body: '#22384a', belly: '#22384a', fin: '#1a2c3c', silhouette: true }, 90, 30, 142, 0, false);
      }
      card.appendChild(cv);
      const bestSpots = Object.entries(sp.spots).sort((a, b) => b[1] - a[1]).slice(0, 2)
        .map(([id]) => spotById(id).name).join(' · ');
      const bestTimes = Object.entries(sp.times).sort((a, b) => b[1] - a[1]).slice(0, 2)
        .map(([id]) => id).join(' · ');
      card.insertAdjacentHTML('beforeend', `
        <div class="nm">${slot ? sp.name : '? ? ?'}</div>
        <div class="meta" style="color:${RARITY_COLORS[sp.rarity]}">${stars(sp.rarity)} ${RARITY_NAMES[sp.rarity]}</div>
        <div class="meta">${slot ? `caught ×${slot.count} · best ${slot.bestCm}cm` : 'not caught yet'}<br>
        ${bestSpots}<br>feeds: ${bestTimes} · ${sp.zone} cast</div>`);
      grid.appendChild(card);
    }
    sheet.appendChild(grid);
    const row = el('div', 'close-row');
    const close = el('button', 'primary', 'Back to the water');
    close.addEventListener('click', handlers.onCloseOverlay);
    row.appendChild(close);
    sheet.appendChild(row);
    openSheet(sheet);
  }

  function showSummary(state, summary) {
    const sheet = el('div', 'panel sheet');
    const speciesCount = new Set(summary.catches.map((c) => c.speciesId)).size;
    sheet.innerHTML = `
      <h2>🌙 Day ${summary.day} on Lanternmere</h2>
      <div class="lede">The lanterns are lit and the basket is counted. This is what the day was worth.</div>
      <div class="summary-rows">
        <div class="row"><span>Fish landed</span><span>${summary.catches.length} (${speciesCount} species)</span></div>
        <div class="row"><span>Best fish</span><span>${summary.best ? `${speciesById(summary.best.speciesId).name} · ${summary.best.sizeCm}cm · ${summary.best.value}c` : '—'}</span></div>
        <div class="row"><span>Catch value</span><span class="sum">${summary.value}c</span></div>
        <div class="row"><span>🎯 Goal: ${summary.goalText}</span><span class="${summary.goalMet ? 'sum' : ''}">${summary.goalMet ? `✓ +${summary.bonus}c bonus` : 'not met'}</span></div>
        <div class="row"><span>Purse</span><span class="sum">🪙 ${state.coins}</span></div>
      </div>`;
    const row = el('div', 'close-row');
    const shop = el('button', '', '🛒 Spend it in the shop');
    shop.addEventListener('click', handlers.onShop);
    const next = el('button', 'primary', `Start Day ${state.day + 1} 🌅`);
    next.addEventListener('click', handlers.onNextDay);
    row.append(shop, next);
    sheet.appendChild(row);
    openSheet(sheet);
  }

  function showHelp() {
    const sheet = el('div', 'panel sheet');
    sheet.innerHTML = `
      <h2>🎣 How to fish Lanternmere</h2>
      <div class="lede">Twelve casts a day, dawn to night. Each cast is a small story:
      choose the water, throw well, read the bobber, win the fight.</div>
      <div class="howto" style="max-width:none">
        <b>1 · Choose:</b> spot (<kbd>1–4</kbd>) and bait. Species favour certain spots,
        hours, cast distances and lures — the 📖 log remembers what you learn.<br>
        <b>2 · Cast:</b> hold <kbd>Space</kbd>/mouse to charge power, release to throw.
        Near / mid / far water holds different fish; the green band is the sweet-spot.<br>
        <b>3 · Read:</b> nibbles dip the bobber gently — striking then scares the fish and
        wastes the cast. The real bite plunges it with a <b>!</b> and a ding: strike inside
        the window, early in it for a <b>perfect strike</b> that tires the fish.<br>
        <b>4 · Fight:</b> hold to reel. Tension climbs as you pull; keep it in the green.
        When the rod shakes, a surge is coming — ease off or the line snaps in the red.
        Slack line lets the fish run and escape.<br>
        <b>5 · Spend:</b> fish sell on landing. Meet the day's goal for a bonus, then
        upgrade rod / reel / line and stock lures in the shop (<kbd>B</kbd>).
      </div>`;
    const row = el('div', 'close-row');
    const close = el('button', 'primary', 'Back to the water');
    close.addEventListener('click', handlers.onCloseOverlay);
    row.appendChild(close);
    sheet.appendChild(row);
    openSheet(sheet);
  }

  return {
    toast, renderHud, renderLogStrip, renderBottom,
    showTitle, showCatch, showShop, showLog, showSummary, showHelp,
    closeSheet, isOpen,
  };
}
