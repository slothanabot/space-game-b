'use strict';
/* Dust of the Titans — procedural terrain.
   Each planet's surface is a seeded heightfield: rolling value-noise hills
   plus impact craters (the only shelter from dust storms), colossal
   monoliths marking Titan Relic sites, and buried anomaly sites the
   seismic scanner can find. Generation is deterministic per planet seed,
   so a screenshot staged at a fixed spot always shows the same ground. */

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeValueNoise(seed) {
  const rand = mulberry32(seed);
  const table = [];
  for (let i = 0; i < 128; i++) table.push(rand() * 2 - 1);
  function sample(x) {
    const xi = Math.floor(x);
    const f = x - xi;
    const a = table[((xi % 128) + 128) % 128];
    const b = table[(((xi + 1) % 128) + 128) % 128];
    const u = f * f * (3 - 2 * f);
    return a + (b - a) * u;
  }
  return sample;
}

/* One crater: a bowl in the surface. Deep ones are storm shelter. */
function craterDepthAt(craters, x) {
  let d = 0;
  for (const c of craters) {
    const dx = Math.abs(x - c.x);
    if (dx < c.r) d += c.depth * (0.5 + 0.5 * Math.cos(Math.PI * dx / c.r));
  }
  return d;
}

function generatePlanet(planetIndex) {
  const p = PLANETS[planetIndex];
  const rand = mulberry32(p.seed);
  const hills = makeValueNoise(p.seed + 11);
  const ridges = makeValueNoise(p.seed + 77);

  const craters = [];
  const nCraters = 7;
  for (let i = 0; i < nCraters; i++) {
    const cx = 500 + rand() * (WORLD_W - 1100);
    craters.push({ x: cx, r: 90 + rand() * 130, depth: 22 + rand() * 38 });
  }

  // Anomaly dig sites: relic sites first (one per relic, on a monolith),
  // then ordinary artifact sites scattered between them.
  const sites = [];
  const relicSpots = [1500, 3300, 4900];
  for (let i = 0; i < p.relicCount; i++) {
    const x = relicSpots[i] + (rand() - 0.5) * 300;
    sites.push({
      x: x, relic: true, name: p.relics[i], value: 1000,
      depth: 8 + Math.floor(rand() * 4), found: false,
      monolith: true, monolithH: 150 + rand() * 60
    });
  }
  for (let i = 0; i < 5; i++) {
    const art = ARTIFACTS[Math.floor(rand() * ARTIFACTS.length)];
    const x = 700 + rand() * (WORLD_W - 1500);
    if (sites.some(s => Math.abs(s.x - x) < 320)) continue;
    sites.push({
      x: x, relic: false, name: art.name, value: art.value,
      depth: art.depth, found: false, monolith: false, monolithH: 0
    });
  }
  sites.sort((a, b) => a.x - b.x);

  // Pre-sample the surface every 8 px for fast lookup and rendering.
  const step = 8;
  const heights = [];
  for (let x = 0; x <= WORLD_W; x += step) {
    let y = GROUND_Y
      + hills(x * 0.004) * p.hillAmp
      + ridges(x * 0.0012) * p.hillAmp * 1.4
      + craterDepthAt(craters, x);
    heights.push(y);
  }

  return { planetIndex: planetIndex, step: step, heights: heights, craters: craters, sites: sites };
}

function heightAt(terrain, x) {
  const cx = Math.max(0, Math.min(WORLD_W, x));
  const i = cx / terrain.step;
  const i0 = Math.floor(i);
  const i1 = Math.min(terrain.heights.length - 1, i0 + 1);
  const f = i - i0;
  return terrain.heights[i0] * (1 - f) + terrain.heights[i1] * f;
}

function slopeAt(terrain, x) {
  return (heightAt(terrain, x + 12) - heightAt(terrain, x - 12)) / 24;
}

function craterShelterAt(terrain, x) {
  // How deep a crater bowl the rover sits in right now.
  return craterDepthAt(terrain.craters, x);
}

function isSheltered(terrain, x) {
  return craterShelterAt(terrain, x) >= SHELTER_DEPTH;
}

function nearestSite(terrain, x, maxDist) {
  let best = null;
  let bestD = maxDist;
  for (const s of terrain.sites) {
    if (s.found) continue;
    const d = Math.abs(s.x - x);
    if (d < bestD) { bestD = d; best = s; }
  }
  return best ? { site: best, dist: bestD } : null;
}

function renderTerrain(ctx, terrain, camX) {
  const p = PLANETS[terrain.planetIndex];
  const x0 = Math.max(0, camX - 40);
  const x1 = Math.min(WORLD_W, camX + VIEW_W + 40);

  // Distant mesas, parallax.
  ctx.save();
  ctx.fillStyle = p.groundDark;
  ctx.globalAlpha = 0.55;
  for (let i = 0; i < 14; i++) {
    const mx = ((i * 977 + 300) % (WORLD_W + 600)) - 300;
    const mw = 260 + ((i * 137) % 220);
    const mh = 90 + ((i * 61) % 130);
    const sx = mx - camX * 0.35;
    if (sx < -400 || sx > VIEW_W + 400) continue;
    ctx.beginPath();
    ctx.moveTo(sx, GROUND_Y + 40);
    ctx.lineTo(sx + mw * 0.18, GROUND_Y + 40 - mh);
    ctx.lineTo(sx + mw * 0.82, GROUND_Y + 40 - mh);
    ctx.lineTo(sx + mw, GROUND_Y + 40);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Surface body.
  ctx.beginPath();
  ctx.moveTo(x0 - camX, VIEW_H + 40);
  for (let x = x0; x <= x1; x += terrain.step) {
    ctx.lineTo(x - camX, heightAt(terrain, x));
  }
  ctx.lineTo(x1 - camX, VIEW_H + 40);
  ctx.closePath();
  const grad = ctx.createLinearGradient(0, GROUND_Y - 160, 0, VIEW_H);
  grad.addColorStop(0, p.ground);
  grad.addColorStop(1, p.groundDark);
  ctx.fillStyle = grad;
  ctx.fill();

  // Crater rims: a darker lip on the near edge of each bowl.
  ctx.strokeStyle = p.groundDark;
  ctx.lineWidth = 5;
  for (const c of terrain.craters) {
    if (c.x < x0 - c.r || c.x > x1 + c.r) continue;
    ctx.beginPath();
    ctx.moveTo(c.x - c.r - camX, heightAt(terrain, c.x - c.r));
    ctx.quadraticCurveTo(c.x - camX, heightAt(terrain, c.x) + 14, c.x + c.r - camX, heightAt(terrain, c.x + c.r));
    ctx.stroke();
  }

  // Scattered rocks.
  const rand = mulberry32(p.seed + 5);
  ctx.fillStyle = p.rock;
  for (let i = 0; i < 90; i++) {
    const rx = rand() * WORLD_W;
    if (rx < x0 - 20 || rx > x1 + 20) continue;
    const ry = heightAt(terrain, rx);
    const rr = 3 + rand() * 9;
    ctx.beginPath();
    ctx.ellipse(rx - camX, ry - rr * 0.4, rr, rr * 0.62, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Monoliths at relic sites: colossal dark slabs, half-buried.
  for (const s of terrain.sites) {
    if (!s.monolith || s.found) continue;
    if (s.x < x0 - 120 || s.x > x1 + 120) continue;
    const sy = heightAt(terrain, s.x);
    const w = 54, h = s.monolithH;
    ctx.save();
    ctx.translate(s.x - camX, sy);
    ctx.fillStyle = '#1c1420';
    ctx.beginPath();
    ctx.moveTo(-w / 2, 6);
    ctx.lineTo(-w / 2 + 8, -h);
    ctx.lineTo(w / 2 - 6, -h - 14);
    ctx.lineTo(w / 2, 6);
    ctx.closePath();
    ctx.fill();
    // Glowing Titan glyphs down the slab face.
    ctx.fillStyle = '#ffd76a';
    ctx.globalAlpha = 0.9;
    for (let g = 0; g < 4; g++) {
      ctx.fillRect(-7, -h + 22 + g * 26, 14, 4);
    }
    ctx.restore();
  }

  // Launch pad near the far east end.
  const padY = heightAt(terrain, LAUNCH_PAD_X);
  ctx.save();
  ctx.translate(LAUNCH_PAD_X - camX, padY);
  ctx.fillStyle = '#20242e';
  ctx.fillRect(-70, -8, 140, 10);
  ctx.fillStyle = '#ffd76a';
  ctx.fillRect(-70, -10, 140, 3);
  ctx.fillStyle = '#7dd7ff';
  ctx.beginPath();
  ctx.arc(0, -26, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
