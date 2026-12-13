// art.js — all of Lanternmere's drawing: sky and water by time of day,
// parallax hills, spot dressing (reeds, pier, lanterns), the angler and
// her bending rod, the line, ripples, splashes, and every species of fish
// drawn from its shape/pattern data. Canvas only, no image assets.

export const W = 1280;
export const H = 720;
export const HORIZON = 428;

const PALETTES = {
  dawn: {
    skyTop: '#7fb2d9', skyMid: '#f6c99b', skyLow: '#ffe3c2',
    sun: '#fff3c4', sunX: 980, sunY: 330, sunR: 44,
    hillFar: '#8aa8b8', hillNear: '#5d8272',
    waterTop: '#7fb8c9', waterLow: '#3d7a94', sparkle: 'rgba(255,240,200,',
    bank: '#6d8f5f', bankDark: '#4e6d45', cloud: 'rgba(255,244,230,0.85)',
  },
  morning: {
    skyTop: '#4f9fd8', skyMid: '#9fd4ee', skyLow: '#e8f7fd',
    sun: '#fff8d6', sunX: 1050, sunY: 120, sunR: 40,
    hillFar: '#7ba7a0', hillNear: '#4e7d5a',
    waterTop: '#5fb3cc', waterLow: '#2b6f8f', sparkle: 'rgba(255,255,255,',
    bank: '#74a35e', bankDark: '#527a42', cloud: 'rgba(255,255,255,0.92)',
  },
  dusk: {
    skyTop: '#4a4a8a', skyMid: '#c96a7a', skyLow: '#ffb37a',
    sun: '#ffd9a0', sunX: 900, sunY: 372, sunR: 56,
    hillFar: '#6a5a7d', hillNear: '#453a5c',
    waterTop: '#7a6a9a', waterLow: '#33406e', sparkle: 'rgba(255,190,130,',
    bank: '#4a5d4a', bankDark: '#33402f', cloud: 'rgba(255,190,170,0.7)',
  },
  night: {
    skyTop: '#0d1836', skyMid: '#1c2f57', skyLow: '#33507a',
    sun: '#f4f1de', sunX: 1020, sunY: 118, sunR: 34,
    hillFar: '#22354f', hillNear: '#16263a',
    waterTop: '#274a6e', waterLow: '#12283f', sparkle: 'rgba(200,225,255,',
    bank: '#2c4034', bankDark: '#1d2c23', cloud: 'rgba(160,190,230,0.25)',
  },
};

// Tiny deterministic hash so decor (stars, reeds, sparkles) is stable.
function hash(n) {
  let x = Math.imul(n + 1, 2654435761) >>> 0;
  x ^= x >> 15;
  return (x >>> 0) / 4294967296;
}

export function drawScene(ctx, view) {
  const pal = PALETTES[view.timeId] || PALETTES.morning;
  drawSky(ctx, pal, view);
  drawHills(ctx, pal, view);
  drawWater(ctx, pal, view);
  drawSpotDressing(ctx, pal, view);
  drawRipples(ctx, view);
  if (view.fishInWater) drawFishShadow(ctx, view);
  drawBankAndAngler(ctx, pal, view);
  drawLineAndBobber(ctx, view);
  if (view.leapingFish) drawLeapingFish(ctx, view);
  drawSplashes(ctx, view);
  if (view.timeId === 'night') drawFireflies(ctx, view);
}

function drawSky(ctx, pal, view) {
  const g = ctx.createLinearGradient(0, 0, 0, HORIZON);
  g.addColorStop(0, pal.skyTop);
  g.addColorStop(0.62, pal.skyMid);
  g.addColorStop(1, pal.skyLow);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, HORIZON + 2);

  if (view.timeId === 'night') {
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    for (let i = 0; i < 130; i++) {
      const x = hash(i * 3) * W;
      const y = hash(i * 3 + 1) * 330;
      const tw = 0.5 + 0.5 * Math.sin(view.t * 1.7 + i);
      ctx.globalAlpha = 0.35 + 0.6 * tw * hash(i * 3 + 2);
      ctx.fillRect(x, y, 2, 2);
    }
    ctx.globalAlpha = 1;
  }

  // Sun or moon with a soft halo.
  const halo = ctx.createRadialGradient(pal.sunX, pal.sunY, pal.sunR * 0.4, pal.sunX, pal.sunY, pal.sunR * 4.2);
  halo.addColorStop(0, view.timeId === 'night' ? 'rgba(220,230,255,0.35)' : 'rgba(255,230,170,0.55)');
  halo.addColorStop(1, 'rgba(255,230,170,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(pal.sunX - pal.sunR * 4.2, pal.sunY - pal.sunR * 4.2, pal.sunR * 8.4, pal.sunR * 8.4);
  ctx.fillStyle = pal.sun;
  ctx.beginPath();
  ctx.arc(pal.sunX, pal.sunY, pal.sunR, 0, Math.PI * 2);
  ctx.fill();
  if (view.timeId === 'night') {
    ctx.fillStyle = 'rgba(180,190,210,0.5)';
    for (const [dx, dy, r] of [[-10, -6, 7], [12, 8, 5], [4, -16, 4]]) {
      ctx.beginPath(); ctx.arc(pal.sunX + dx, pal.sunY + dy, r, 0, Math.PI * 2); ctx.fill();
    }
  }

  // Drifting clouds: three overlapping ellipses each.
  ctx.fillStyle = pal.cloud;
  for (let i = 0; i < 6; i++) {
    const speed = 4 + hash(i * 7) * 6;
    const cx = ((hash(i * 7 + 1) * (W + 360) + view.t * speed) % (W + 360)) - 180;
    const cy = 46 + hash(i * 7 + 2) * 190;
    const s = 0.7 + hash(i * 7 + 3) * 0.9;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 62 * s, 21 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(cx - 38 * s, cy + 8 * s, 42 * s, 16 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 42 * s, cy + 9 * s, 46 * s, 17 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(cx - 6 * s, cy - 13 * s, 38 * s, 18 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Distant birds by day.
  if (view.timeId === 'dawn' || view.timeId === 'morning') {
    ctx.strokeStyle = 'rgba(40,60,80,0.55)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 5; i++) {
      const bx = ((hash(i * 11) * W + view.t * (14 + i * 3)) % (W + 120)) - 60;
      const by = 90 + hash(i * 11 + 1) * 130 + Math.sin(view.t * 2 + i * 2) * 5;
      const flap = Math.sin(view.t * 7 + i * 1.7) * 5;
      ctx.beginPath();
      ctx.moveTo(bx - 11, by - flap);
      ctx.quadraticCurveTo(bx - 4, by + 3, bx, by);
      ctx.quadraticCurveTo(bx + 4, by + 3, bx + 11, by - flap);
      ctx.stroke();
    }
  }
}

function drawHills(ctx, pal, view) {
  // Two parallax ridges; the near one carries pine silhouettes.
  ridge(ctx, pal.hillFar, HORIZON - 96, 46, 3.1);
  ridge(ctx, pal.hillNear, HORIZON - 34, 34, 7.7);
  ctx.fillStyle = pal.hillNear;
  for (let i = 0; i < 26; i++) {
    const x = hash(i * 13 + 40) * W;
    if (x < 330) continue; // keep the angler's shore clear
    const baseY = HORIZON - 26 - hash(i * 13 + 41) * 40;
    const h = 30 + hash(i * 13 + 42) * 34;
    pine(ctx, x, baseY, h);
  }
  if (view.spotId === 'cove') {
    // A tiny shrine silhouette on the far shore, lanterns lit.
    ctx.fillStyle = pal.hillNear;
    ctx.fillRect(1120, HORIZON - 74, 54, 40);
    ctx.beginPath();
    ctx.moveTo(1110, HORIZON - 74); ctx.lineTo(1147, HORIZON - 100); ctx.lineTo(1184, HORIZON - 74);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffd76a';
    ctx.fillRect(1141, HORIZON - 62, 12, 16);
  }
}

function ridge(ctx, color, baseY, amp, seed) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, HORIZON + 2);
  for (let x = 0; x <= W; x += 32) {
    const y = baseY - Math.abs(Math.sin(x * 0.0021 + seed)) * amp
      - Math.sin(x * 0.006 + seed * 2) * amp * 0.3;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(W, HORIZON + 2);
  ctx.closePath();
  ctx.fill();
}

function pine(ctx, x, baseY, h) {
  ctx.beginPath();
  ctx.moveTo(x, baseY - h);
  ctx.lineTo(x - h * 0.22, baseY - h * 0.45);
  ctx.lineTo(x - h * 0.1, baseY - h * 0.45);
  ctx.lineTo(x - h * 0.3, baseY);
  ctx.lineTo(x + h * 0.3, baseY);
  ctx.lineTo(x + h * 0.1, baseY - h * 0.45);
  ctx.lineTo(x + h * 0.22, baseY - h * 0.45);
  ctx.closePath();
  ctx.fill();
}

function drawWater(ctx, pal, view) {
  const g = ctx.createLinearGradient(0, HORIZON, 0, H);
  g.addColorStop(0, pal.waterTop);
  g.addColorStop(1, pal.waterLow);
  ctx.fillStyle = g;
  ctx.fillRect(0, HORIZON, W, H - HORIZON);

  // Sun/moon glitter path.
  for (let i = 0; i < 90; i++) {
    const row = hash(i * 17);
    const y = HORIZON + 8 + row * (H - HORIZON - 30);
    const spread = 26 + row * 190;
    const x = pal.sunX + (hash(i * 17 + 1) - 0.5) * 2 * spread
      + Math.sin(view.t * 1.4 + i * 2.3) * 7;
    const len = 12 + hash(i * 17 + 2) * (20 + row * 46);
    ctx.strokeStyle = `${pal.sparkle}${0.12 + 0.4 * hash(i * 17 + 3) * (0.6 + 0.4 * Math.sin(view.t * 2.2 + i))})`;
    ctx.lineWidth = 1.6 + row * 1.8;
    ctx.beginPath();
    ctx.moveTo(x - len / 2, y);
    ctx.lineTo(x + len / 2, y);
    ctx.stroke();
  }

  // Slow wavelets across the whole surface.
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 46; i++) {
    const y = HORIZON + 14 + hash(i * 19) * (H - HORIZON - 40);
    const x = (hash(i * 19 + 1) * W + view.t * (6 + hash(i * 19 + 2) * 9)) % W;
    const len = 26 + hash(i * 19 + 3) * 60;
    ctx.strokeStyle = `rgba(255,255,255,${0.05 + hash(i * 19 + 4) * 0.1})`;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + len / 2, y - 2.4, x + len, y);
    ctx.stroke();
  }
}

function drawSpotDressing(ctx, pal, view) {
  if (view.spotId === 'reeds') {
    for (let i = 0; i < 15; i++) reedCluster(ctx, 360 + hash(i * 23) * 860, HORIZON + 26 + hash(i * 23 + 1) * 150, view.t, i);
    lilyPad(ctx, 640, 585, 34); lilyPad(ctx, 760, 625, 26); lilyPad(ctx, 520, 645, 22);
  } else if (view.spotId === 'channel') {
    // Channel buoys marking the deep water.
    for (const [x, y, c] of [[700, 500, '#d94f3d'], [980, 468, '#e8a13c'], [1150, 520, '#d94f3d']]) {
      const bob = Math.sin(view.t * 1.6 + x) * 3;
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.moveTo(x - 13, y + bob); ctx.lineTo(x + 13, y + bob); ctx.lineTo(x + 6, y - 20 + bob); ctx.lineTo(x - 6, y - 20 + bob);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.fillRect(x - 9, y - 9 + bob, 18, 5);
      rippleRing(ctx, x, y + 4 + bob, 26 + Math.sin(view.t * 2 + x) * 5, 0.25);
    }
  } else if (view.spotId === 'pier') {
    drawPier(ctx, pal, view);
  } else if (view.spotId === 'cove') {
    for (let i = 0; i < 7; i++) {
      const x = 470 + hash(i * 29) * 720;
      const y = HORIZON + 44 + hash(i * 29 + 1) * 170;
      floatingLantern(ctx, x, y + Math.sin(view.t * 1.3 + i * 2) * 3, view.timeId === 'night' || view.timeId === 'dusk');
    }
    for (let i = 0; i < 6; i++) reedCluster(ctx, 1080 + hash(i * 31) * 180, HORIZON + 30 + hash(i * 31 + 1) * 120, view.t, i + 40);
  }
}

function reedCluster(ctx, x, y, t, seed) {
  ctx.lineWidth = 3;
  for (let i = 0; i < 6; i++) {
    const bx = x + (hash(seed * 10 + i) - 0.5) * 34;
    const h = 52 + hash(seed * 10 + i + 50) * 58;
    const sway = Math.sin(t * 1.2 + seed + i) * 5;
    ctx.strokeStyle = i % 2 ? '#4e7d4a' : '#67955a';
    ctx.beginPath();
    ctx.moveTo(bx, y);
    ctx.quadraticCurveTo(bx + sway * 0.4, y - h * 0.6, bx + sway, y - h);
    ctx.stroke();
    if (i % 3 === 0) { // cattail head
      ctx.fillStyle = '#7a4a2b';
      ctx.beginPath();
      ctx.ellipse(bx + sway, y - h + 8, 4.5, 13, sway * 0.02, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function lilyPad(ctx, x, y, r) {
  ctx.fillStyle = '#4e8d5a';
  ctx.beginPath();
  ctx.ellipse(x, y, r, r * 0.36, 0, 0.5, Math.PI * 2 - 0.5);
  ctx.lineTo(x, y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f2a7c3';
  ctx.beginPath();
  ctx.ellipse(x + r * 0.4, y - 5, 7, 5, 0, 0, Math.PI * 2);
  ctx.fill();
}

function floatingLantern(ctx, x, y, lit) {
  if (lit) {
    const glow = ctx.createRadialGradient(x, y - 12, 4, x, y - 12, 74);
    glow.addColorStop(0, 'rgba(255,190,90,0.5)');
    glow.addColorStop(1, 'rgba(255,190,90,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(x - 74, y - 86, 148, 148);
  }
  ctx.fillStyle = '#5a4230';
  ctx.fillRect(x - 17, y - 2, 34, 5);
  ctx.fillStyle = lit ? '#ffd98a' : '#e8dcc0';
  ctx.beginPath();
  ctx.ellipse(x, y - 15, 14, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(150,90,40,0.65)';
  ctx.lineWidth = 1.4;
  for (const dx of [-8, 0, 8]) {
    ctx.beginPath();
    ctx.ellipse(x + dx * 0.4, y - 15, Math.abs(dx) + 3, 13, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = '#8a3b2e';
  ctx.fillRect(x - 8, y - 31, 16, 5);
}

function drawPier(ctx, pal, view) {
  // Weathered planks reaching from the bank into the water.
  const deckY = 512;
  ctx.fillStyle = 'rgba(30,40,50,0.35)';
  ctx.fillRect(120, deckY + 16, 430, 10);
  for (let i = 0; i < 11; i++) {
    const x = 118 + i * 40;
    ctx.fillStyle = i % 2 ? '#8a6a4a' : '#7a5c3e';
    ctx.fillRect(x, deckY, 37, 13);
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.fillRect(x, deckY + 10, 37, 3);
  }
  ctx.fillStyle = '#5f4630';
  for (const x of [170, 310, 450, 532]) {
    ctx.fillRect(x, deckY + 8, 13, 86);
    rippleRing(ctx, x + 6, deckY + 92, 30 + Math.sin(view.t * 1.8 + x) * 6, 0.22);
  }
  // A bucket and a coiled rope at the end of the pier.
  ctx.fillStyle = '#b8503c';
  ctx.beginPath();
  ctx.moveTo(486, deckY - 24); ctx.lineTo(516, deckY - 24); ctx.lineTo(511, deckY); ctx.lineTo(491, deckY);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#c9a86a';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.ellipse(440, deckY - 3, 24, 7, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(440, deckY - 8, 17, 5.5, 0, 0, Math.PI * 2); ctx.stroke();
  void pal;
}

export function rippleRing(ctx, x, y, r, alpha) {
  ctx.strokeStyle = `rgba(255,255,255,${alpha})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(x, y, r, r * 0.3, 0, 0, Math.PI * 2);
  ctx.stroke();
}

function drawRipples(ctx, view) {
  for (const r of view.ripples || []) {
    const p = r.age / r.life;
    rippleRing(ctx, r.x, r.y, 8 + p * r.maxR, 0.55 * (1 - p));
    rippleRing(ctx, r.x, r.y, 4 + p * r.maxR * 0.62, 0.4 * (1 - p));
  }
}

function drawFishShadow(ctx, view) {
  // A dark shape circling under the bobber while you wait.
  const { x, y } = view.fishInWater;
  ctx.save();
  ctx.translate(x, y + 14);
  ctx.rotate(Math.sin(view.t * 0.9) * 0.24);
  ctx.fillStyle = 'rgba(10,30,45,0.4)';
  ctx.beginPath();
  ctx.ellipse(0, 0, 44, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-40, 0); ctx.lineTo(-62, -13); ctx.lineTo(-62, 13);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

// The angler stands at a fixed anchor; the rod tip moves with pose/tension.
export const ANGLER = { x: 196, groundY: 566 };
export function anglerGroundY(view) {
  return view.spotId === 'pier' ? 512 : ANGLER.groundY; // stand on the deck
}
export function rodTip(view) {
  const bend = Math.min(1, (view.tension || 0) / 100);
  const lift = view.rodLift || 0; // -1 cast back, +1 strike up
  return {
    x: ANGLER.x + 238 - bend * 52 - lift * 26,
    y: anglerGroundY(view) - 252 + bend * 64 - lift * 58,
  };
}

function drawBankAndAngler(ctx, pal, view) {
  const onPier = view.spotId === 'pier';
  if (!onPier) {
    // Grassy bank sloping into the water on the left.
    ctx.fillStyle = pal.bank;
    ctx.beginPath();
    ctx.moveTo(0, H);
    ctx.lineTo(0, 492);
    ctx.quadraticCurveTo(180, 522, 330, 606);
    ctx.quadraticCurveTo(420, 656, 470, H);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = pal.bankDark;
    ctx.beginPath();
    ctx.moveTo(0, H);
    ctx.lineTo(0, 560);
    ctx.quadraticCurveTo(200, 590, 360, 672);
    ctx.quadraticCurveTo(420, 700, 452, H);
    ctx.closePath();
    ctx.fill();
    // Grass tufts and flowers.
    for (let i = 0; i < 34; i++) {
      const x = hash(i * 37) * 360;
      const y = 520 + hash(i * 37 + 1) * 180;
      ctx.strokeStyle = pal.bankDark;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - 4, y - 13 - hash(i * 37 + 2) * 9);
      ctx.moveTo(x + 5, y);
      ctx.lineTo(x + 9, y - 11 - hash(i * 37 + 3) * 8);
      ctx.stroke();
      if (i % 6 === 0) {
        ctx.fillStyle = ['#f2a7c3', '#ffd76a', '#ffffff'][i % 3];
        ctx.beginPath(); ctx.arc(x + 2, y - 15, 3.4, 0, Math.PI * 2); ctx.fill();
      }
    }
    // A smooth sitting rock and her tackle box.
    ctx.fillStyle = '#8d99a2';
    ctx.beginPath(); ctx.ellipse(96, 590, 52, 26, 0, Math.PI, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#a7b3ba';
    ctx.beginPath(); ctx.ellipse(88, 578, 34, 15, -0.2, Math.PI, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#3e7d6b';
    ctx.fillRect(268, 556, 52, 30);
    ctx.fillStyle = '#2f5f51';
    ctx.fillRect(268, 556, 52, 9);
    ctx.strokeStyle = '#d9c9a0'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(294, 556, 12, Math.PI, Math.PI * 2); ctx.stroke();
  }

  drawAngler(ctx, view);
}

function drawAngler(ctx, view) {
  const x = ANGLER.x;
  const groundY = anglerGroundY(view);
  const bob = Math.sin(view.t * 1.8) * 1.6;
  const lean = (view.tension || 0) > 55 ? -7 : (view.rodLift || 0) * -4;
  ctx.save();
  ctx.translate(x + lean, groundY + bob * 0.3);

  // Legs and boots.
  ctx.fillStyle = '#4a5a78';
  ctx.fillRect(-17, -74, 15, 62);
  ctx.fillRect(5, -74, 15, 62);
  ctx.fillStyle = '#5a3d28';
  ctx.fillRect(-21, -14, 23, 14);
  ctx.fillRect(3, -14, 25, 14);

  // Coat with a belt and pocket.
  ctx.fillStyle = '#e0a83c';
  ctx.beginPath();
  ctx.moveTo(-26, -76);
  ctx.quadraticCurveTo(-30, -138, -16, -152);
  ctx.lineTo(18, -152);
  ctx.quadraticCurveTo(30, -136, 27, -76);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#c78f2a';
  ctx.fillRect(-27, -104, 55, 9);
  ctx.fillStyle = '#8a5f1a';
  ctx.fillRect(-4, -104, 10, 9);
  ctx.fillStyle = 'rgba(120,75,20,0.55)';
  ctx.fillRect(8, -92, 15, 14);

  // Scarf.
  ctx.fillStyle = '#c2504a';
  ctx.beginPath(); ctx.ellipse(1, -152, 17, 8, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-13, -150);
  ctx.quadraticCurveTo(-26, -122 + Math.sin(view.t * 2.4) * 3, -19, -104);
  ctx.lineTo(-6, -110);
  ctx.quadraticCurveTo(-9, -130, -4, -148);
  ctx.closePath(); ctx.fill();

  // Head, hair, wide-brim hat.
  ctx.fillStyle = '#f2c49b';
  ctx.beginPath(); ctx.arc(2, -172, 19, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#5a3a28';
  ctx.beginPath(); ctx.arc(-4, -176, 18, Math.PI * 0.55, Math.PI * 1.45); ctx.fill();
  ctx.fillRect(-20, -182, 9, 34);
  ctx.fillStyle = '#3e2a20';
  ctx.beginPath(); ctx.arc(13, -171, 2.6, 0, Math.PI * 2); ctx.fill(); // eye
  ctx.strokeStyle = '#b87a52'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(11, -163, 6, 0.2, 1.7); ctx.stroke(); // smile
  ctx.fillStyle = 'rgba(240,140,120,0.55)';
  ctx.beginPath(); ctx.arc(7, -164, 4.6, 0, Math.PI * 2); ctx.fill(); // cheek
  ctx.fillStyle = '#7a9a52';
  ctx.beginPath(); ctx.ellipse(1, -188, 33, 8, -0.06, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(0, -193, 19, 12, 0, Math.PI, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#c2504a';
  ctx.fillRect(-19, -194, 38, 6);

  // Arms reaching to the rod grip.
  const gripX = 44, gripY = -118;
  ctx.strokeStyle = '#e0a83c';
  ctx.lineWidth = 13;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(14, -140); ctx.quadraticCurveTo(34, -128, gripX, gripY); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(10, -132); ctx.quadraticCurveTo(28, -112, gripX - 9, gripY + 7); ctx.stroke();
  ctx.fillStyle = '#f2c49b';
  ctx.beginPath(); ctx.arc(gripX, gripY, 7, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(gripX - 10, gripY + 8, 6.4, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  drawRod(ctx, view, gripX, gripY);
}

function drawRod(ctx, view, gripDX, gripDY) {
  const grip = { x: ANGLER.x + gripDX, y: anglerGroundY(view) + gripDY };
  const tip = rodTip(view);
  const bend = Math.min(1, (view.tension || 0) / 100);
  const ctrl = {
    x: grip.x + (tip.x - grip.x) * 0.55,
    y: grip.y + (tip.y - grip.y) * 0.55 - 26 + bend * 58,
  };
  ctx.strokeStyle = '#6b4a2e';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(grip.x - 26, grip.y + 16);
  ctx.quadraticCurveTo(ctrl.x, ctrl.y, tip.x, tip.y);
  ctx.stroke();
  ctx.strokeStyle = '#8a653e';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(grip.x + 30, grip.y - 34);
  ctx.quadraticCurveTo(ctrl.x, ctrl.y, tip.x, tip.y);
  ctx.stroke();
  // Reel under the grip.
  ctx.fillStyle = '#39424e';
  ctx.beginPath(); ctx.arc(grip.x - 2, grip.y + 17, 11, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#c9d4dc';
  ctx.beginPath(); ctx.arc(grip.x - 2, grip.y + 17, 6, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#39424e'; ctx.lineWidth = 3;
  const crank = view.reelCrank || 0;
  ctx.beginPath();
  ctx.moveTo(grip.x - 2, grip.y + 17);
  ctx.lineTo(grip.x - 2 + Math.cos(crank) * 14, grip.y + 17 + Math.sin(crank) * 14);
  ctx.stroke();
  // Guide rings.
  ctx.strokeStyle = '#d9e2e8'; ctx.lineWidth = 1.8;
  for (const p of [0.42, 0.68, 0.88]) {
    const q = quadPoint(grip, ctrl, tip, p);
    ctx.beginPath(); ctx.arc(q.x, q.y + 4, 4, 0, Math.PI * 2); ctx.stroke();
  }
}

export function quadPoint(a, c, b, t) {
  const u = 1 - t;
  return {
    x: u * u * a.x + 2 * u * t * c.x + t * t * b.x,
    y: u * u * a.y + 2 * u * t * c.y + t * t * b.y,
  };
}

function drawLineAndBobber(ctx, view) {
  if (!view.lineTo) return;
  const tip = rodTip(view);
  const to = view.lineTo;
  const tension = view.tension || 0;
  const sag = Math.max(0, 64 - tension * 0.72);
  const ctrl = { x: (tip.x + to.x) / 2, y: Math.max(tip.y, to.y) + sag * 0.4 };
  // Line colour warms as tension approaches the breaking strain.
  const strain = view.strain || 100;
  const heat = Math.min(1, tension / strain);
  ctx.strokeStyle = heat > 0.82 ? 'rgba(255,90,70,0.95)'
    : heat > 0.55 ? 'rgba(255,190,90,0.9)' : 'rgba(240,248,255,0.85)';
  ctx.lineWidth = 1.8 + heat * 1.1;
  ctx.beginPath();
  ctx.moveTo(tip.x, tip.y);
  ctx.quadraticCurveTo(ctrl.x, ctrl.y, to.x, to.y);
  ctx.stroke();

  if (view.bobber) {
    const b = view.bobber;
    const dip = b.dip || 0;
    ctx.save();
    ctx.translate(b.x, b.y + dip);
    ctx.rotate(b.tilt || 0);
    ctx.fillStyle = '#e8e2d4';
    ctx.beginPath(); ctx.arc(0, 0, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#d94f3d';
    ctx.beginPath(); ctx.arc(0, -2, 9, Math.PI, Math.PI * 2); ctx.fill();
    ctx.fillRect(-1.6, -20, 3.2, 12);
    ctx.fillStyle = '#ffd76a';
    ctx.beginPath(); ctx.arc(0, -21, 3.4, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    if (b.exclaim) {
      ctx.font = '900 44px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 7;
      ctx.strokeStyle = 'rgba(90,40,10,0.9)';
      ctx.strokeText('!', b.x, b.y - 44);
      ctx.fillStyle = '#ffd76a';
      ctx.fillText('!', b.x, b.y - 44);
    }
  }
}

function drawLeapingFish(ctx, view) {
  const lf = view.leapingFish;
  drawFish(ctx, lf.species, lf.x, lf.y, lf.len, lf.angle, false);
  // Droplets trailing the leap.
  ctx.fillStyle = 'rgba(220,242,255,0.85)';
  for (let i = 0; i < 12; i++) {
    const dx = (hash(i * 41) - 0.5) * lf.len * 1.1;
    const dy = hash(i * 41 + 1) * 46;
    ctx.beginPath();
    ctx.arc(lf.x + dx, lf.y + 14 + dy, 2 + hash(i * 41 + 2) * 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawSplashes(ctx, view) {
  for (const s of view.splashes || []) {
    const p = s.age / s.life;
    ctx.fillStyle = `rgba(225,245,255,${0.9 * (1 - p)})`;
    for (let i = 0; i < s.drops; i++) {
      const ang = -Math.PI * (0.15 + 0.7 * hash(s.seed + i));
      const speed = (90 + hash(s.seed + i + 90) * 190) * s.power;
      const x = s.x + Math.cos(ang) * speed * s.age;
      const y = s.y + Math.sin(ang) * speed * s.age + 340 * s.age * s.age;
      ctx.beginPath();
      ctx.arc(x, y, 2.4 + hash(s.seed + i + 7) * 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
    rippleRing(ctx, s.x, s.y + 3, 14 + p * 74 * s.power, 0.6 * (1 - p));
  }
}

function drawFireflies(ctx, view) {
  for (let i = 0; i < 26; i++) {
    const x = 80 + hash(i * 43) * 1120 + Math.sin(view.t * 0.6 + i * 2.1) * 26;
    const y = 380 + hash(i * 43 + 1) * 260 + Math.cos(view.t * 0.8 + i * 1.4) * 16;
    const glow = 0.35 + 0.65 * Math.abs(Math.sin(view.t * 1.3 + i * 2.7));
    ctx.fillStyle = `rgba(255,230,140,${0.75 * glow})`;
    ctx.beginPath(); ctx.arc(x, y, 2.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = `rgba(255,220,120,${0.16 * glow})`;
    ctx.beginPath(); ctx.arc(x, y, 9, 0, Math.PI * 2); ctx.fill();
  }
}

// --- Fish ---------------------------------------------------------------
// Drawn facing right, centred at (x, y), `len` pixels nose to tail.
// Shape and pattern come from the species data so each fish reads as itself.
export function drawFish(ctx, sp, x, y, len, angle = 0, flip = false) {
  const depthRatio = { round: 0.46, slim: 0.3, long: 0.26, eel: 0.17 }[sp.shape] || 0.34;
  const h = len * depthRatio;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  if (flip) ctx.scale(-1, 1);

  // Tail fin.
  ctx.fillStyle = sp.fin;
  ctx.beginPath();
  ctx.moveTo(-len * 0.36, 0);
  ctx.quadraticCurveTo(-len * 0.56, -h * 0.72, -len * 0.6, -h * 0.78);
  ctx.quadraticCurveTo(-len * 0.5, 0, -len * 0.6, h * 0.78);
  ctx.quadraticCurveTo(-len * 0.56, h * 0.72, -len * 0.36, 0);
  ctx.fill();
  // Dorsal fin.
  ctx.beginPath();
  ctx.moveTo(-len * 0.18, -h * 0.42);
  ctx.quadraticCurveTo(len * 0.02, -h * 0.86, len * 0.2, -h * 0.4);
  ctx.quadraticCurveTo(0, -h * 0.3, -len * 0.18, -h * 0.42);
  ctx.fill();

  // Body silhouette, reused as the pattern clip.
  const bodyPath = () => {
    ctx.beginPath();
    ctx.moveTo(len * 0.5, 0);
    ctx.quadraticCurveTo(len * 0.34, -h * 0.52, len * 0.05, -h * 0.5);
    ctx.quadraticCurveTo(-len * 0.3, -h * 0.42, -len * 0.42, 0);
    ctx.quadraticCurveTo(-len * 0.3, h * 0.42, len * 0.05, h * 0.5);
    ctx.quadraticCurveTo(len * 0.34, h * 0.52, len * 0.5, 0);
    ctx.closePath();
  };
  const grad = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
  grad.addColorStop(0, sp.body);
  grad.addColorStop(0.55, sp.body);
  grad.addColorStop(1, sp.belly);
  bodyPath();
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.save();
  bodyPath();
  ctx.clip();
  if (!sp.silhouette) drawPattern(ctx, sp, len, h);
  // Sheen along the flank.
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.beginPath();
  ctx.ellipse(len * 0.08, -h * 0.22, len * 0.3, h * 0.13, -0.12, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  bodyPath();
  ctx.strokeStyle = 'rgba(30,40,50,0.35)';
  ctx.lineWidth = Math.max(1.2, len * 0.012);
  ctx.stroke();

  // Pectoral fin, gill curve, eye, mouth. Catfish/eel get whiskers.
  ctx.fillStyle = sp.fin;
  ctx.beginPath();
  ctx.moveTo(len * 0.16, h * 0.12);
  ctx.quadraticCurveTo(len * 0.02, h * 0.52, -len * 0.06, h * 0.5);
  ctx.quadraticCurveTo(len * 0.02, h * 0.2, len * 0.16, h * 0.12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(30,40,50,0.4)';
  ctx.lineWidth = Math.max(1.2, len * 0.014);
  ctx.beginPath();
  ctx.arc(len * 0.3, 0, h * 0.34, -1.15, 1.15);
  ctx.stroke();
  if (sp.silhouette) { ctx.restore(); return; }
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(len * 0.36, -h * 0.14, Math.max(2.6, len * 0.035), 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#1c2733';
  ctx.beginPath(); ctx.arc(len * 0.375, -h * 0.14, Math.max(1.5, len * 0.02), 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(30,40,50,0.55)';
  ctx.beginPath();
  ctx.arc(len * 0.47, h * 0.08, len * 0.045, 2.6, 4.4);
  ctx.stroke();
  if (sp.id === 'mudcat' || sp.id === 'lanterneel' || sp.id === 'oldlantern') {
    ctx.strokeStyle = sp.belly;
    ctx.lineWidth = Math.max(1.4, len * 0.016);
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(len * 0.46, h * 0.1 * s);
      ctx.quadraticCurveTo(len * 0.62, h * 0.3 * s, len * 0.72, h * 0.16 * s);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawPattern(ctx, sp, len, h) {
  ctx.fillStyle = sp.fin;
  if (sp.pattern === 'bars') {
    ctx.globalAlpha = 0.4;
    for (let i = 0; i < 5; i++) {
      const x = -len * 0.3 + i * len * 0.16;
      ctx.fillRect(x, -h * 0.55, len * 0.055, h * 1.1);
    }
  } else if (sp.pattern === 'stripe') {
    ctx.globalAlpha = 0.55;
    ctx.fillRect(-len * 0.44, -h * 0.09, len * 0.94, h * 0.18);
  } else if (sp.pattern === 'spots') {
    ctx.globalAlpha = 0.6;
    for (let i = 0; i < 26; i++) {
      const x = -len * 0.4 + hash(i * 3 + 7) * len * 0.82;
      const yy = (hash(i * 3 + 8) - 0.5) * h * 0.8;
      ctx.beginPath(); ctx.arc(x, yy, len * 0.018 + hash(i) * len * 0.014, 0, Math.PI * 2); ctx.fill();
    }
  } else if (sp.pattern === 'mottle') {
    ctx.globalAlpha = 0.35;
    for (let i = 0; i < 14; i++) {
      const x = -len * 0.42 + hash(i * 5 + 3) * len * 0.88;
      const yy = (hash(i * 5 + 4) - 0.5) * h * 0.75;
      ctx.beginPath();
      ctx.ellipse(x, yy, len * (0.05 + hash(i) * 0.06), h * 0.16, hash(i * 2) * 1.2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (sp.pattern === 'scales') {
    ctx.globalAlpha = 0.35;
    ctx.strokeStyle = sp.fin;
    ctx.lineWidth = Math.max(1.2, len * 0.012);
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 9; col++) {
        const x = -len * 0.36 + col * len * 0.095 + (row % 2) * len * 0.045;
        const yy = -h * 0.32 + row * h * 0.21;
        ctx.beginPath(); ctx.arc(x, yy, len * 0.05, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
      }
    }
  } else if (sp.pattern === 'patches') {
    ctx.fillStyle = sp.fin;
    ctx.globalAlpha = 0.85;
    for (const [fx, fy, r] of [[-0.22, -0.16, 0.13], [0.08, 0.14, 0.11], [0.3, -0.2, 0.08], [-0.38, 0.12, 0.09]]) {
      ctx.beginPath();
      ctx.ellipse(fx * len, fy * h, r * len, r * len * 0.72, fx * 2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (sp.pattern === 'plates') {
    ctx.globalAlpha = 0.5;
    for (let i = 0; i < 7; i++) {
      const x = -len * 0.34 + i * len * 0.12;
      ctx.beginPath();
      ctx.moveTo(x, -h * 0.3); ctx.lineTo(x + len * 0.045, -h * 0.52); ctx.lineTo(x + len * 0.09, -h * 0.3);
      ctx.closePath(); ctx.fill();
    }
  } else if (sp.pattern === 'glowdots') {
    ctx.fillStyle = '#ffd76a';
    for (let i = 0; i < 9; i++) {
      const x = -len * 0.38 + i * len * 0.1;
      const yy = Math.sin(i * 1.1) * h * 0.14;
      ctx.globalAlpha = 0.35;
      ctx.beginPath(); ctx.arc(x, yy, len * 0.045, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
      ctx.beginPath(); ctx.arc(x, yy, len * 0.02, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}
