'use strict';
/* Dust of the Titans — shared tuning tables.
   Everything the other modules need to agree on lives here: the three
   dig planets, the Scarab-IV rover's specs, and the resource economy. */

const VIEW_W = 1280;
const VIEW_H = 720;
const WORLD_W = 6400;          // px of traversable surface per planet
const GROUND_Y = 520;          // nominal surface line on screen

/* The three dig sites. Each planet is one long surface strip with its own
   palette, weather and relic count. Four Titan Relics in total. */
const PLANETS = [
  {
    name: 'VESKAR',
    subtitle: 'Rust Wastes',
    skyTop: '#2a0e2e', skyMid: '#8a2f1d', skyLow: '#e8703a',
    ground: '#6e3520', groundDark: '#472312', rock: '#8a4a2c',
    sun: '#ffb347', sunSize: 64,
    tempC: 41, tempLabel: '41 C',
    solarBase: 0.9, stormEvery: 95, stormLen: 26,
    gravity: 1.0, hillAmp: 95, seed: 4107,
    relics: ['Titan Relic I — The Ember Eye', 'Titan Relic II — The Dust Crown'],
    relicCount: 2,
    flavor: 'Iron-oxide dunes under a bruised red sky.'
  },
  {
    name: 'THALEA',
    subtitle: 'Glass Ice Fields',
    skyTop: '#06182e', skyMid: '#144a6b', skyLow: '#7fc4d8',
    ground: '#9fc4d4', groundDark: '#5f8296', rock: '#c8e2ea',
    sun: '#eaf7ff', sunSize: 46,
    tempC: -38, tempLabel: '-38 C',
    solarBase: 0.55, stormEvery: 80, stormLen: 30,
    gravity: 0.85, hillAmp: 70, seed: 9021,
    relics: ['Titan Relic III — The Frozen Choir'],
    relicCount: 1,
    flavor: 'Frozen methane glass. Solar panels run cold and slow.'
  },
  {
    name: 'ORROK',
    subtitle: 'The Violet Canyons',
    skyTop: '#160a33', skyMid: '#4b1d6e', skyLow: '#c65f9e',
    ground: '#4a2a5e', groundDark: '#2c1838', rock: '#6e3f8a',
    sun: '#ff9de2', sunSize: 54,
    tempC: 12, tempLabel: '12 C',
    solarBase: 0.75, stormEvery: 70, stormLen: 34,
    gravity: 1.15, hillAmp: 130, seed: 5150,
    relics: ['Titan Relic IV — The Hollow Titan'],
    relicCount: 1,
    flavor: 'Deep canyons, violet dust, the oldest ruins of all.'
  }
];

const TOTAL_RELICS = 4;

/* Scarab-IV Automated Rover — the machine the player drives. */
const ROVER = {
  accel: 340,          // px/s^2 while driving
  reverseAccel: 220,
  maxSpeed: 260,
  brake: 420,
  width: 92,
  height: 46,
  wheelR: 15,
  maxBattery: 100,
  maxIntegrity: 100,
  driveDrain: 0.55,    // battery / s while the treads turn
  idleDrain: 0.12,     // battery / s just staying alive
  drillDrain: 2.4,     // battery / s while the drill bites
  stormDrain: 0.9,     // extra battery / s in a dust storm, unsheltered
  solarRate: 1.6,      // battery / s at full sun, scaled by daylight
  drillTime: 3.0,      // seconds of drilling to free one artifact
  scanRange: 900,      // px: scanner can sense anomalies this far
  digRange: 110        // px: must be this close to drill an anomaly
};

/* Dig-site economy: ordinary artifacts are worth data points, relics win. */
const ARTIFACTS = [
  { name: 'Shard of Titan Alloy', value: 120, depth: 2 },
  { name: 'Fossilised Servo Spine', value: 180, depth: 3 },
  { name: 'Star-Chart Tablet', value: 260, depth: 4 },
  { name: 'Titan Gear Core', value: 340, depth: 5 },
  { name: 'Ancient Power Cell', value: 420, depth: 6 }
];

const DAY_LENGTH = 240;      // seconds of daylight cycle per planet
const SHELTER_DEPTH = 26;    // px a crater must dip to count as shelter
const LAUNCH_PAD_X = 6080;   // pad sits near the far end of each planet
const KEYS = {
  left: ['ArrowLeft', 'KeyA'],
  right: ['ArrowRight', 'KeyD'],
  fwd: ['ArrowUp', 'KeyW'],
  back: ['ArrowDown', 'KeyS'],
  action: ['KeyE'],
  map: ['KeyM'],
  mute: ['KeyN']
};
