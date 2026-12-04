'use strict';
/* Dust of the Titans — the Scarab-IV rover.
   Tread physics on the procedural surface: accelerate, brake and steer
   with the slope, suspension bounce over bumps, drill arm that swings
   down while excavating, and the visible dust kicked up behind the wheels. */

function createRover() {
  return {
    x: 320, vx: 0, tilt: 0,
    bounce: 0, bounceV: 0,
    drillArm: 0,          // 0 stowed .. 1 fully lowered
    dust: [],             // { x, y, vx, vy, life, size }
    driving: false
  };
}

function updateRoverPhysics(rover, input, terrain, state, dt) {
  const p = statePlanet(state);
  const slope = slopeAt(terrain, rover.x);
  let accel = 0;
  rover.driving = false;

  // Drilling parks the rover: the brake locks the treads while the bit bites.
  if (state.drill.active) {
    rover.vx *= Math.max(0, 1 - dt * 8);
    if (Math.abs(rover.vx) < 2) rover.vx = 0;
    rover.x += rover.vx * dt;
    rover.tilt += (Math.atan(slope) * 0.85 - rover.tilt) * Math.min(1, dt * 6);
    rover.drillArm += (1 - rover.drillArm) * Math.min(1, dt * 5);
    return;
  }

  const fwd = input.fwd, back = input.back;
  const steer = (input.right ? 1 : 0) - (input.left ? 1 : 0);

  if (fwd) {
    accel += ROVER.accel * p.gravity;
    rover.driving = true;
  }
  if (back) {
    accel -= ROVER.reverseAccel * p.gravity;
    rover.driving = true;
  }
  // Steering tilts the chassis and adds a little lateral push on slopes.
  if (steer !== 0) {
    accel += steer * 26;
    rover.driving = rover.driving || Math.abs(rover.vx) > 12;
  }
  // Gravity pulls the rover down the slope it sits on.
  accel -= slope * 520 * p.gravity;
  // Rolling resistance.
  accel -= rover.vx * 0.55;

  const prevX = rover.x;
  rover.vx += accel * dt;
  if (rover.vx > ROVER.maxSpeed) rover.vx = ROVER.maxSpeed;
  if (rover.vx < -ROVER.maxSpeed * 0.7) rover.vx = -ROVER.maxSpeed * 0.7;
  if (!fwd && !back && Math.abs(rover.vx) < 6) rover.vx = 0;
  rover.x += rover.vx * dt;
  if (rover.x < 60) { rover.x = 60; rover.vx = Math.max(0, rover.vx); }
  if (rover.x > WORLD_W - 60) { rover.x = WORLD_W - 60; rover.vx = Math.min(0, rover.vx); }

  // Tilt follows the ground slope, smoothed; suspension bounces on bumps.
  const targetTilt = Math.atan(slope) * 0.85;
  rover.tilt += (targetTilt - rover.tilt) * Math.min(1, dt * 6);
  const bump = Math.abs(rover.vx) * Math.abs(slope) * 0.02;
  rover.bounceV += (-rover.bounce * 90 - rover.bounceV * 8) * dt + (Math.random() < 0.5 ? 0 : 0);
  rover.bounce += rover.bounceV * dt;
  rover.bounce = Math.max(-6, Math.min(6, rover.bounce + (bump - rover.bounce) * Math.min(1, dt * 4)));

  // Drill arm lowers while drilling, stows otherwise.
  const drilling = state.drill.active;
  const armTarget = drilling ? 1 : 0;
  rover.drillArm += (armTarget - rover.drillArm) * Math.min(1, dt * 5);

  // Dust kicked up by the treads, and by the drill.
  const speed = Math.abs(rover.vx);
  if (speed > 40 && Math.random() < dt * 22) {
    const gy = heightAt(terrain, rover.x);
    rover.dust.push({
      x: rover.x - Math.sign(rover.vx) * 40 + (Math.random() - 0.5) * 20,
      y: gy - 6, vx: -rover.vx * 0.12 + (Math.random() - 0.5) * 20,
      vy: -14 - Math.random() * 22, life: 0.9, size: 4 + Math.random() * 7
    });
  }
  if (drilling && Math.random() < dt * 30) {
    const gy = heightAt(terrain, rover.x);
    rover.dust.push({
      x: rover.x + 46 + (Math.random() - 0.5) * 14,
      y: gy - 10, vx: (Math.random() - 0.5) * 40,
      vy: -30 - Math.random() * 40, life: 0.7, size: 3 + Math.random() * 5
    });
  }
  for (let i = rover.dust.length - 1; i >= 0; i--) {
    const d = rover.dust[i];
    d.life -= dt;
    d.x += d.vx * dt;
    d.y += d.vy * dt;
    d.vy += 26 * dt;
    if (d.life <= 0) rover.dust.splice(i, 1);
  }

  state.stats.distance += Math.abs(rover.x - prevX) / 100;
}

function renderRover(ctx, rover, terrain, state, camX) {
  const gy = heightAt(terrain, rover.x);
  const sx = rover.x - camX;
  const sy = gy + rover.bounce;

  // Dust puffs behind the wheels.
  ctx.save();
  for (const d of rover.dust) {
    ctx.globalAlpha = Math.max(0, d.life) * 0.35;
    ctx.fillStyle = '#c9a184';
    ctx.beginPath();
    ctx.arc(d.x - camX, d.y, d.size * (1.6 - d.life), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(rover.tilt);

  // Treads.
  ctx.fillStyle = '#14161c';
  roundRect(ctx, -46, -14, 92, 16, 8);
  ctx.fill();
  ctx.fillStyle = '#2c313d';
  for (let i = -3; i <= 3; i++) {
    ctx.beginPath();
    ctx.arc(i * 13, -6, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Wheels.
  ctx.fillStyle = '#0c0e12';
  ctx.beginPath(); ctx.arc(-36, -6, ROVER.wheelR, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(36, -6, ROVER.wheelR, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#5a6272';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(-36, -6, 8, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(36, -6, 8, 0, Math.PI * 2); ctx.stroke();

  // Chassis: the Scarab's armoured hull.
  ctx.fillStyle = '#c2571e';
  roundRect(ctx, -42, -40, 84, 28, 7);
  ctx.fill();
  ctx.fillStyle = '#e8703a';
  roundRect(ctx, -30, -52, 52, 16, 6);
  ctx.fill();
  // Sensor eye.
  ctx.fillStyle = '#ffd76a';
  ctx.beginPath();
  ctx.arc(24, -44, 5, 0, Math.PI * 2);
  ctx.fill();
  // Solar panel on the roof.
  ctx.fillStyle = '#1d3a5f';
  ctx.fillRect(-24, -58, 40, 5);
  ctx.strokeStyle = '#7dd7ff';
  ctx.lineWidth = 1;
  ctx.strokeRect(-24, -58, 40, 5);
  // Antenna with blinking beacon.
  ctx.strokeStyle = '#d8d8d8';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-18, -52); ctx.lineTo(-26, -72); ctx.stroke();
  ctx.fillStyle = (Math.floor(state.time * 2) % 2 === 0) ? '#ff5a4e' : '#7a1d16';
  ctx.beginPath(); ctx.arc(-26, -73, 4, 0, Math.PI * 2); ctx.fill();

  // Drill arm: swings down from the nose while excavating.
  ctx.save();
  ctx.translate(40, -30);
  ctx.rotate(rover.drillArm * 0.9);
  ctx.strokeStyle = '#8a8f9a';
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(26, 6); ctx.stroke();
  ctx.fillStyle = '#ffd76a';
  ctx.beginPath();
  ctx.moveTo(26, 2); ctx.lineTo(38, 6); ctx.lineTo(26, 10);
  ctx.closePath(); ctx.fill();
  ctx.restore();

  ctx.restore();

  // Scanner beacon: a pulsing ring over a nearby undiscovered site.
  const near = nearestSite(terrain, rover.x, ROVER.scanRange);
  if (near && !state.scan.active) {
    const pulse = 0.5 + 0.5 * Math.sin(state.time * 4);
    ctx.save();
    ctx.globalAlpha = 0.35 + pulse * 0.4;
    ctx.strokeStyle = '#7dd7ff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(near.site.x - camX, heightAt(terrain, near.site.x) - 18, 12 + pulse * 8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
