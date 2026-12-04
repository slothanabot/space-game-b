'use strict';
/* Dust of the Titans — mission state.
   One object holds everything that changes while playing: the rover's
   condition, the dig inventory, the planetary clock, the storm, and the
   mission log the HUD prints. Nothing here draws or listens to keys. */

function createGameState() {
  return {
    phase: 'title',            // title | playing | map | won | lost
    planetIndex: 0,
    time: 0,                   // mission clock, seconds
    dayTime: 30,               // seconds into the current daylight cycle
    battery: 100,
    integrity: 100,
    dataPoints: 0,
    relicsFound: [],           // names of Titan Relics recovered
    artifactsFound: [],        // names of ordinary artifacts recovered
    sitesCleared: 0,           // anomalies fully excavated
    log: [],                   // { t, text } newest last, HUD shows last 6
    storm: { inStorm: false, nextIn: 55, left: 0, warned: false },
    scan: { active: false, until: 0, nearest: null, dist: 0, depth: 0 },
    drill: { active: false, target: null, progress: 0 },
    launchReady: false,
    launched: 0,               // how many interplanetary hops made
    loseReason: '',
    stats: { distance: 0, scans: 0, drills: 0 }
  };
}

function statePlanet(state) {
  return PLANETS[state.planetIndex];
}

function daylightFactor(state) {
  // 0 at night, 1 at noon; smooth sine over the daylight cycle.
  const f = (state.dayTime % DAY_LENGTH) / DAY_LENGTH;
  return Math.max(0, Math.sin(f * Math.PI));
}

function solarEfficiency(state) {
  const p = statePlanet(state);
  return p.solarBase * daylightFactor(state);
}

function isDay(state) {
  return daylightFactor(state) > 0.15;
}

function logLine(state, text) {
  state.log.push({ t: state.time, text: text });
  if (state.log.length > 40) state.log.shift();
}

function missionClock(state) {
  const total = Math.floor(state.time);
  const mm = String(Math.floor(total / 60)).padStart(2, '0');
  const ss = String(total % 60).padStart(2, '0');
  return 'T+' + mm + ':' + ss;
}

function addArtifact(state, site) {
  if (site.relic) {
    state.relicsFound.push(site.name);
    state.dataPoints += 1000;
    logLine(state, 'TITAN RELIC RECOVERED — ' + site.name);
    logLine(state, 'Uplink burst sent to orbit. ' + state.relicsFound.length + ' / ' + TOTAL_RELICS + ' relics secured.');
  } else {
    state.artifactsFound.push(site.name);
    state.dataPoints += site.value;
    logLine(state, 'Artifact unearthed: ' + site.name + ' (+' + site.value + ' data)');
  }
  state.sitesCleared++;
}

function planetRelicsDone(state) {
  const p = statePlanet(state);
  let have = 0;
  for (const r of p.relics) if (state.relicsFound.indexOf(r) >= 0) have++;
  return have >= p.relicCount;
}

function checkLaunchReady(state) {
  if (planetRelicsDone(state) && !state.launchReady) {
    state.launchReady = true;
    logLine(state, 'All relics on ' + statePlanet(state).name + ' secured. Launch pad beacon is live — drive east to depart.');
  }
}

function resetForPlanet(state) {
  state.dayTime = 30;
  state.storm = { inStorm: false, nextIn: statePlanet(state).stormEvery, left: 0, warned: false };
  state.scan = { active: false, until: 0, nearest: null, dist: 0, depth: 0 };
  state.drill = { active: false, target: null, progress: 0 };
  state.launchReady = planetRelicsDone(state);
  state.battery = Math.min(ROVER.maxBattery, state.battery + 40);
  logLine(state, 'Drop pod down on ' + statePlanet(state).name + ' — ' + statePlanet(state).subtitle + '.');
  logLine(state, statePlanet(state).flavor);
  logLine(state, 'Relics here: ' + statePlanet(state).relics.join(' · '));
}
