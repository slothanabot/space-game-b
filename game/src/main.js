'use strict';
/* Dust of the Titans — game loop and state controller.
   Owns the canvas, the keyboard and mouse, the camera, the storm and
   daylight clocks, the scan / drill / launch actions, and the deterministic
   ?shot= staging used for screenshots. Rendering and rules live in the
   other modules; this file wires them together. */

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const state = createGameState();
let terrain = generatePlanet(0);
const rover = createRover();
const sfx = createSfx();

const input = { left: false, right: false, fwd: false, back: false };
let camX = 0;
let lastTs = 0;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot') || '';

function stageShot() {
  if (!shot) return;
  state.phase = 'playing';
  if (shot === 'cover') {
    // Rover drilling a monolith under a red sunset, HUD full of life.
    const relicSite = terrain.sites.find(function (s) { return s.relic; });
    rover.x = relicSite.x - 70;
    rover.vx = 0;
    state.dayTime = 200;              // low sun, dramatic dusk
    state.battery = 62;
    state.integrity = 88;
    state.dataPoints = 740;
    state.relicsFound = ['Titan Relic I — The Ember Eye'];
    state.artifactsFound = ['Shard of Titan Alloy', 'Star-Chart Tablet'];
    state.sitesCleared = 2;
    state.storm.nextIn = 41;
    state.time = 372;
    logLine(state, 'Drop pod down on VESKAR — Rust Wastes.');
    logLine(state, 'Seismic ping: TITAN-GRADE signature 70 m east.');
    logLine(state, 'Drill deployed on the monolith face.');
    logLine(state, 'Artifact unearthed: Star-Chart Tablet (+260 data)');
    state.drill.active = true;
    state.drill.target = relicSite;
    state.drill.progress = 0.62;
  } else if (shot === 'map') {
    rover.x = 2600;
    state.dayTime = 90;
    state.battery = 74;
    state.integrity = 91;
    state.dataPoints = 1180;
    state.relicsFound = ['Titan Relic I — The Ember Eye'];
    state.artifactsFound = ['Shard of Titan Alloy', 'Fossilised Servo Spine', 'Star-Chart Tablet'];
    state.sitesCleared = 3;
    state.storm.nextIn = 63;
    state.time = 640;
    logLine(state, 'Relic I secured. Two anomalies still ping on the map.');
    state.phase = 'map';
  } else if (shot === 'scanner') {
    const site = terrain.sites.find(function (s) { return !s.relic && !s.found; });
    rover.x = site.x - 420;
    state.dayTime = 120;
    state.battery = 81;
    state.integrity = 95;
    state.dataPoints = 460;
    state.time = 255;
    state.storm.nextIn = 88;
    logLine(state, 'Scanner sweep running — anomaly inside 900 m.');
    doScan();
  }
}

function cameraTarget() {
  return Math.max(0, Math.min(WORLD_W - VIEW_W, rover.x - VIEW_W / 2));
}

function updateStorm(dt) {
  const s = state.storm;
  const p = statePlanet(state);
  if (s.inStorm) {
    s.left -= dt;
    if (s.left <= 0) {
      s.inStorm = false;
      s.nextIn = p.stormEvery;
      s.warned = false;
      logLine(state, 'Dust storm passed. Skies clearing — solar climbing.');
    }
  } else {
    s.nextIn -= dt;
    if (s.nextIn <= 30 && !s.warned) {
      s.warned = true;
      logLine(state, 'WARNING: dust storm front approaching in 30 s. Find a crater.');
      sfxAlarm(sfx);
    }
    if (s.nextIn <= 0) {
      s.inStorm = true;
      s.left = p.stormLen;
      logLine(state, 'DUST STORM HIT — shelter in a crater or lose power fast.');
      sfxAlarm(sfx);
    }
  }
}

function updateBattery(dt) {
  const driving = rover.driving;
  let drain = ROVER.idleDrain;
  if (driving) drain += ROVER.driveDrain;
  if (state.drill.active) drain += ROVER.drillDrain;
  const sheltered = isSheltered(terrain, rover.x);
  if (state.storm.inStorm && !sheltered) drain += ROVER.stormDrain;
  state.battery -= drain * dt;

  // Solar recharge: strong by day, a trickle of reserve charge at night.
  const solar = solarEfficiency(state);
  if (solar > 0.02) state.battery += ROVER.solarRate * solar * dt;
  else state.battery += 0.08 * dt;
  if (state.battery > ROVER.maxBattery) state.battery = ROVER.maxBattery;

  // Storm damage to the hull when caught in the open.
  if (state.storm.inStorm && !sheltered) {
    state.integrity -= 1.4 * dt;
  }
  if (state.battery <= 0) {
    state.battery = 0;
    if (state.storm.inStorm && !sheltered) {
      endGame(false, 'Battery flat in the open during a dust storm. The Scarab-IV went dark.');
    } else {
      // Stranded but alive: reserve cells trickle back, then driving resumes.
      state.battery = 0.5;
      logLine(state, 'Battery critical — reserve cells trickling. Hold still, let the sun work.');
    }
  }
  if (state.integrity <= 0) {
    state.integrity = 0;
    endGame(false, 'Hull integrity zero — storm grit tore the Scarab-IV apart.');
  }
}

function doScan() {
  const near = nearestSite(terrain, rover.x, ROVER.scanRange);
  state.scan.active = true;
  state.scan.until = 6;
  state.stats.scans++;
  if (near) {
    state.scan.nearest = near.site;
    state.scan.dist = near.dist;
    state.scan.depth = near.site.depth;
    logLine(state, 'Scanner ping: anomaly ' + Math.round(near.dist) + ' m ' + (near.site.x > rover.x ? 'east' : 'west') + ', ' + near.site.depth + ' m deep.');
  } else {
    state.scan.nearest = null;
    state.scan.dist = 0;
    state.scan.depth = 0;
    logLine(state, 'Scanner ping: nothing in ' + ROVER.scanRange + ' m. Drive further.');
  }
  sfxPing(sfx);
}

function doAction() {
  // At the launch pad with all relics: hop to the next planet.
  if (state.launchReady && Math.abs(rover.x - LAUNCH_PAD_X) < 160) {
    launchToNextPlanet();
    return;
  }
  // Close to a dig site: start drilling it.
  const near = nearestSite(terrain, rover.x, ROVER.digRange);
  if (near) {
    if (state.drill.active && state.drill.target === near.site) return;
    rover.vx = 0; // parking brake: the drill only bites from a standstill
    state.drill.active = true;
    state.drill.target = near.site;
    state.drill.progress = 0;
    state.stats.drills++;
    logLine(state, 'Drill down on ' + (near.site.relic ? 'TITAN MONOLITH' : near.site.name) + ' — hold position.');
    sfxDrill(sfx, true);
    return;
  }
  // Otherwise: a seismic scan ping.
  doScan();
}

function finishDrill() {
  const site = state.drill.target;
  state.drill.active = false;
  state.drill.target = null;
  state.drill.progress = 0;
  sfxDrill(sfx, false);
  if (!site) return;
  site.found = true;
  addArtifact(state, site);
  sfxChime(sfx);
  checkLaunchReady(state);
  if (state.relicsFound.length >= TOTAL_RELICS) {
    endGame(true, '');
  }
}

function launchToNextPlanet() {
  if (state.planetIndex + 1 >= PLANETS.length) {
    endGame(true, '');
    return;
  }
  state.planetIndex++;
  state.launched++;
  terrain = generatePlanet(state.planetIndex);
  rover.x = 320;
  rover.vx = 0;
  resetForPlanet(state);
  logLine(state, 'Hop complete. ' + (TOTAL_RELICS - state.relicsFound.length) + ' relic(s) still out there.');
  sfxChime(sfx);
}

function endGame(won, reason) {
  if (state.phase === 'won' || state.phase === 'lost') return;
  sfxDrill(sfx, false);
  state.phase = won ? 'won' : 'lost';
  state.loseReason = reason;
  if (won) logLine(state, 'ALL TITAN RELICS RECOVERED. Expedition complete.');
}

function resetGame() {
  const fresh = createGameState();
  for (const k in fresh) state[k] = fresh[k];
  terrain = generatePlanet(0);
  rover.x = 320;
  rover.vx = 0;
  rover.drillArm = 0;
  rover.dust.length = 0;
  state.phase = 'playing';
  resetForPlanet(state);
}

function update(dt) {
  if (state.phase !== 'playing') return;
  state.time += dt;
  state.dayTime += dt;
  if (state.dayTime >= DAY_LENGTH) state.dayTime -= DAY_LENGTH;

  updateStorm(dt);
  updateRoverPhysics(rover, input, terrain, state, dt);
  updateBattery(dt);

  // Scanner panel auto-closes after its window.
  if (state.scan.active) {
    state.scan.until -= dt;
    if (state.scan.until <= 0) state.scan.active = false;
  }
  // Drilling progresses only while the rover stays on the site.
  if (state.drill.active && state.drill.target) {
    const d = Math.abs(rover.x - state.drill.target.x);
    if (d > ROVER.digRange + 40 || Math.abs(rover.vx) > 30) {
      state.drill.active = false;
      state.drill.target = null;
      state.drill.progress = 0;
      sfxDrill(sfx, false);
      logLine(state, 'Drill aborted — rover moved off the site.');
    } else {
      state.drill.progress += dt / ROVER.drillTime;
      if (state.drill.progress >= 1) finishDrill();
    }
  }

  camX += (cameraTarget() - camX) * Math.min(1, dt * 5);
  sfxEngine(sfx, rover.vx, rover.driving);
}

function render() {
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  renderSky(ctx, state);
  renderTerrain(ctx, terrain, camX);
  renderRover(ctx, rover, terrain, state, camX);
  renderStormDust(ctx, state, state.time);

  if (state.phase === 'title') {
    renderTitle(ctx, state);
  } else if (state.phase === 'map') {
    renderMap(ctx, state, rover, terrain);
  } else if (state.phase === 'won' || state.phase === 'lost') {
    renderHUD(ctx, state, rover, terrain);
    renderEnd(ctx, state, state.phase === 'won');
  } else {
    renderHUD(ctx, state, rover, terrain);
    renderScannerPanel(ctx, state, rover);
  }
}

function loop(ts) {
  const dt = Math.min(0.05, (ts - lastTs) / 1000 || 0.016);
  lastTs = ts;
  // The cover shot is a staged frame: hold it still for the screenshot.
  if (shot !== 'cover') update(dt);
  render();
  requestAnimationFrame(loop);
}

function keyMatches(code, list) {
  return list.indexOf(code) >= 0;
}

window.addEventListener('keydown', function (e) {
  sfxResume(sfx);
  if (keyMatches(e.code, KEYS.left)) input.left = true;
  if (keyMatches(e.code, KEYS.right)) input.right = true;
  if (keyMatches(e.code, KEYS.fwd)) input.fwd = true;
  if (keyMatches(e.code, KEYS.back)) input.back = true;
  if (e.code === 'Enter' && state.phase === 'title') {
    state.phase = 'playing';
    resetForPlanet(state);
  }
  if (e.code === 'KeyR' && (state.phase === 'won' || state.phase === 'lost')) resetGame();
  if (e.code === 'KeyM') {
    if (state.phase === 'playing') state.phase = 'map';
    else if (state.phase === 'map') state.phase = 'playing';
  }
  if (keyMatches(e.code, KEYS.action)) {
    if (state.phase === 'playing') doAction();
  }
  if (keyMatches(e.code, KEYS.mute)) {
    const m = sfxToggleMute(sfx);
    logLine(state, m ? 'Audio muted.' : 'Audio on.');
  }
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].indexOf(e.code) >= 0) e.preventDefault();
});

window.addEventListener('keyup', function (e) {
  if (keyMatches(e.code, KEYS.left)) input.left = false;
  if (keyMatches(e.code, KEYS.right)) input.right = false;
  if (keyMatches(e.code, KEYS.fwd)) input.fwd = false;
  if (keyMatches(e.code, KEYS.back)) input.back = false;
});

canvas.addEventListener('click', function () {
  sfxResume(sfx);
  if (state.phase === 'title') {
    state.phase = 'playing';
    resetForPlanet(state);
  } else if (state.phase === 'playing') {
    doAction();
  }
});

// Expose a tiny probe hook for play-testing: window.__probe() reports live state.
window.__probe = function () {
  return {
    phase: state.phase,
    planet: statePlanet(state).name,
    x: Math.round(rover.x),
    vx: Math.round(rover.vx),
    battery: Math.round(state.battery),
    integrity: Math.round(state.integrity),
    relics: state.relicsFound.length,
    artifacts: state.artifactsFound.length,
    data: state.dataPoints,
    log: state.log.slice(-3).map(function (l) { return l.text; }),
    storm: state.storm.inStorm,
    stormIn: Math.round(state.storm.nextIn),
    drill: state.drill.active ? Math.round(state.drill.progress * 100) : -1,
    sites: terrain.sites.length,
    nearest: (function () {
      const n = nearestSite(terrain, rover.x, 5000);
      return n ? { x: Math.round(n.site.x), dist: Math.round(n.dist), relic: n.site.relic, name: n.site.name } : null;
    })(),
    launchReady: state.launchReady
  };
};

stageShot();
camX = cameraTarget();
requestAnimationFrame(loop);
