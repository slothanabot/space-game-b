'use strict';
/* Dust of the Titans — synthesised sound.
   All audio is Web Audio oscillators and filtered noise, generated at
   run time: no sound files, no network. Engine hum follows rover speed,
   the drill grinds, the scanner pings, discoveries chime. */

function createSfx() {
  return {
    ctx: null, master: null, engineOsc: null, engineGain: null,
    muted: false, started: false
  };
}

function sfxEnsure(sfx) {
  if (sfx.ctx) return true;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    sfx.ctx = new AC();
    sfx.master = sfx.ctx.createGain();
    sfx.master.gain.value = 0.32;
    sfx.master.connect(sfx.ctx.destination);
    // Engine hum: a low sawtooth through a low-pass, gain follows speed.
    sfx.engineOsc = sfx.ctx.createOscillator();
    sfx.engineOsc.type = 'sawtooth';
    sfx.engineOsc.frequency.value = 52;
    const filt = sfx.ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.value = 320;
    sfx.engineGain = sfx.ctx.createGain();
    sfx.engineGain.gain.value = 0;
    sfx.engineOsc.connect(filt);
    filt.connect(sfx.engineGain);
    sfx.engineGain.connect(sfx.master);
    sfx.engineOsc.start();
    sfx.started = true;
    return true;
  } catch (e) {
    return false;
  }
}

function sfxResume(sfx) {
  if (sfxEnsure(sfx) && sfx.ctx.state === 'suspended') sfx.ctx.resume();
}

function sfxEngine(sfx, speed, driving) {
  if (!sfx.ctx || sfx.muted) return;
  const target = driving ? 0.05 + Math.min(0.16, Math.abs(speed) / 260 * 0.14) : 0.02;
  sfx.engineGain.gain.setTargetAtTime(target, sfx.ctx.currentTime, 0.12);
  sfx.engineOsc.frequency.setTargetAtTime(48 + Math.abs(speed) * 0.22, sfx.ctx.currentTime, 0.1);
}

function sfxBlip(sfx, freq, dur, type, vol) {
  if (!sfxEnsure(sfx) || sfx.muted) return;
  const t = sfx.ctx.currentTime;
  const o = sfx.ctx.createOscillator();
  o.type = type || 'sine';
  o.frequency.value = freq;
  const g = sfx.ctx.createGain();
  g.gain.setValueAtTime(vol || 0.25, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g);
  g.connect(sfx.master);
  o.start(t);
  o.stop(t + dur);
}

function sfxPing(sfx) {
  sfxBlip(sfx, 1180, 0.5, 'sine', 0.22);
  setTimeout(function () { sfxBlip(sfx, 880, 0.6, 'sine', 0.14); }, 130);
}

function sfxDrill(sfx, on) {
  if (!sfxEnsure(sfx)) return;
  if (!sfx.drillSrc) {
    const len = sfx.ctx.sampleRate * 0.4;
    const buf = sfx.ctx.createBuffer(1, len, sfx.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    sfx.drillBuf = buf;
  }
  if (on && !sfx.drillSrc) {
    const src = sfx.ctx.createBufferSource();
    src.buffer = sfx.drillBuf;
    src.loop = true;
    const filt = sfx.ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.value = 420;
    const g = sfx.ctx.createGain();
    g.gain.value = sfx.muted ? 0 : 0.2;
    src.connect(filt);
    filt.connect(g);
    g.connect(sfx.master);
    src.start();
    sfx.drillSrc = src;
    sfx.drillGain = g;
  } else if (!on && sfx.drillSrc) {
    try { sfx.drillSrc.stop(); } catch (e) {}
    sfx.drillSrc = null;
  }
}

function sfxChime(sfx) {
  sfxBlip(sfx, 523, 0.35, 'triangle', 0.25);
  setTimeout(function () { sfxBlip(sfx, 659, 0.35, 'triangle', 0.25); }, 120);
  setTimeout(function () { sfxBlip(sfx, 784, 0.55, 'triangle', 0.28); }, 240);
}

function sfxAlarm(sfx) {
  sfxBlip(sfx, 196, 0.4, 'square', 0.16);
  setTimeout(function () { sfxBlip(sfx, 147, 0.5, 'square', 0.16); }, 180);
}

function sfxToggleMute(sfx) {
  sfx.muted = !sfx.muted;
  if (sfx.master) sfx.master.gain.value = sfx.muted ? 0 : 0.32;
  return sfx.muted;
}
