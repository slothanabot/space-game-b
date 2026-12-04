'use strict';
/* Dust of the Titans — interface.
   Everything the player reads: the sky and sun, the HUD (environment
   status, battery + integrity, inventory, mission log), the surface
   navigation map, the seismic scanner readout, and the title / win /
   game-over screens. Drawing only; no game rules live here. */

function renderSky(ctx, state) {
  const p = statePlanet(state);
  const day = daylightFactor(state);
  const dusk = 1 - Math.abs(day - 0.45) * 2.2; // warmest near low sun
  const grad = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
  grad.addColorStop(0, p.skyTop);
  grad.addColorStop(0.55, p.skyMid);
  grad.addColorStop(1, p.skyLow);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, GROUND_Y + 30);

  // Stars fade in as the sun drops.
  const starAlpha = Math.max(0, 0.9 - day * 1.4);
  if (starAlpha > 0.03) {
    const rand = mulberry32(99);
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 110; i++) {
      const sx = rand() * VIEW_W;
      const sy = rand() * (GROUND_Y - 120);
      ctx.globalAlpha = starAlpha * (0.3 + rand() * 0.7);
      ctx.fillRect(sx, sy, 2, 2);
    }
    ctx.globalAlpha = 1;
  }

  // The sun, low and huge near dusk.
  const sunX = 980;
  const sunY = 120 + (1 - day) * 170;
  const glow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, p.sunSize * 3);
  glow.addColorStop(0, p.sun);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - p.sunSize * 3, sunY - p.sunSize * 3, p.sunSize * 6, p.sunSize * 6);
  ctx.fillStyle = p.sun;
  ctx.beginPath();
  ctx.arc(sunX, sunY, p.sunSize * 0.55, 0, Math.PI * 2);
  ctx.fill();

  // A ringed sister planet hangs in the sky.
  ctx.save();
  ctx.translate(210, 110);
  ctx.fillStyle = '#c9a3d8';
  ctx.beginPath();
  ctx.arc(0, 0, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(220,190,240,0.7)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(0, 0, 58, 14, -0.35, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Dusk tint wash.
  if (dusk > 0) {
    ctx.fillStyle = 'rgba(255,110,40,' + (dusk * 0.10).toFixed(3) + ')';
    ctx.fillRect(0, 0, VIEW_W, GROUND_Y + 30);
  }
}

function bar(ctx, x, y, w, h, frac, fill, label) {
  ctx.fillStyle = 'rgba(8,10,16,0.72)';
  roundRect(ctx, x, y, w, h, 5);
  ctx.fill();
  ctx.fillStyle = fill;
  const inner = Math.max(0, Math.min(1, frac)) * (w - 4);
  if (inner > 2) {
    roundRect(ctx, x + 2, y + 2, inner, h - 4, 3);
    ctx.fill();
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 12px monospace';
  ctx.textAlign = 'left';
  ctx.fillText(label, x + 6, y + h - 5);
}

function renderHUD(ctx, state, rover, terrain) {
  const p = statePlanet(state);
  ctx.textBaseline = 'middle';

  // Top-left: battery + structural integrity.
  ctx.fillStyle = 'rgba(8,10,16,0.55)';
  roundRect(ctx, 14, 12, 250, 64, 8);
  ctx.fill();
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 13px monospace';
  ctx.fillText('SCARAB-IV', 24, 26);
  const battCol = state.battery > 35 ? '#7dd77a' : (state.battery > 15 ? '#ffb347' : '#ff5a4e');
  bar(ctx, 24, 34, 150, 14, state.battery / 100, battCol, 'BAT ' + Math.round(state.battery) + '%');
  bar(ctx, 24, 52, 150, 14, state.integrity / 100, '#7dd7ff', 'HULL ' + Math.round(state.integrity) + '%');
  ctx.fillStyle = '#c9c9c9';
  ctx.font = '11px monospace';
  ctx.fillText(solarEfficiency(state).toFixed(2) + ' SOLAR', 182, 41);
  ctx.fillText(isDay(state) ? 'DAY' : 'NIGHT', 182, 59);

  // Top-center: planetary environment status.
  ctx.fillStyle = 'rgba(8,10,16,0.55)';
  roundRect(ctx, VIEW_W / 2 - 210, 12, 420, 64, 8);
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 15px monospace';
  ctx.fillText(p.name + ' — ' + p.subtitle.toUpperCase(), VIEW_W / 2, 28);
  ctx.font = '12px monospace';
  ctx.fillStyle = '#e8e8e8';
  const stormTxt = state.storm.inStorm
    ? 'DUST STORM — ' + Math.ceil(state.storm.left) + 's LEFT — SEEK CRATER SHELTER'
    : 'STORM IN ' + Math.ceil(state.storm.nextIn) + 's';
  ctx.fillText('TEMP ' + p.tempLabel + '   ·   ' + stormTxt, VIEW_W / 2, 48);
  ctx.fillStyle = state.storm.inStorm ? '#ff8a7a' : '#ffd76a';
  ctx.fillText('SOLAR ' + Math.round(solarEfficiency(state) * 100) + '%   ·   ' + missionClock(state), VIEW_W / 2, 64);
  ctx.textAlign = 'left';

  // Bottom-right: inventory + excavated artifact counter.
  ctx.fillStyle = 'rgba(8,10,16,0.55)';
  roundRect(ctx, VIEW_W - 264, VIEW_H - 92, 250, 78, 8);
  ctx.fill();
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 13px monospace';
  ctx.fillText('CARGO', VIEW_W - 254, VIEW_H - 78);
  ctx.fillStyle = '#ffffff';
  ctx.font = '12px monospace';
  ctx.fillText('TITAN RELICS  ' + state.relicsFound.length + ' / ' + TOTAL_RELICS, VIEW_W - 254, VIEW_H - 58);
  ctx.fillText('ARTIFACTS  ' + state.artifactsFound.length + '   ·   DATA ' + state.dataPoints, VIEW_W - 254, VIEW_H - 40);
  ctx.fillStyle = '#7dd7ff';
  ctx.fillText('SITES CLEARED ' + state.sitesCleared + '   ·   ' + state.launched + ' HOP' + (state.launched === 1 ? '' : 'S'), VIEW_W - 254, VIEW_H - 22);

  // Bottom-left: real-time mission log + scanner output.
  ctx.fillStyle = 'rgba(8,10,16,0.55)';
  roundRect(ctx, 14, VIEW_H - 132, 460, 118, 8);
  ctx.fill();
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 12px monospace';
  ctx.fillText('MISSION LOG', 24, VIEW_H - 118);
  ctx.font = '12px monospace';
  const lines = state.log.slice(-5);
  for (let i = 0; i < lines.length; i++) {
    ctx.fillStyle = i === lines.length - 1 ? '#ffffff' : '#b8b8b8';
    ctx.fillText('> ' + lines[i].text, 24, VIEW_H - 100 + i * 17);
  }

  // Drill progress ring over the dig site.
  if (state.drill.active && state.drill.target) {
    const tx = state.drill.target.x - (rover.x - VIEW_W / 2);
    ctx.save();
    ctx.translate(tx, heightAt(terrain, state.drill.target.x) - 60);
    ctx.strokeStyle = 'rgba(255,215,106,0.9)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(0, 0, 22, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * state.drill.progress);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(Math.round(state.drill.progress * 100) + '%', 0, 1);
    ctx.restore();
    ctx.textAlign = 'left';
  }

  // Controls hint, top-right.
  ctx.fillStyle = 'rgba(8,10,16,0.45)';
  roundRect(ctx, VIEW_W - 264, 12, 250, 64, 8);
  ctx.fill();
  ctx.fillStyle = '#d8d8d8';
  ctx.font = '11px monospace';
  ctx.fillText('W/S drive · A/D steer', VIEW_W - 254, 26);
  ctx.fillText('E scan / drill · M map', VIEW_W - 254, 42);
  ctx.fillText('N mute · reach the pad to hop', VIEW_W - 254, 58);

  // Launch pad prompt when in range and ready.
  if (state.launchReady && Math.abs(rover.x - LAUNCH_PAD_X) < 160) {
    ctx.fillStyle = '#ffd76a';
    ctx.font = 'bold 16px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('PRESS E — LAUNCH TO ' + (PLANETS[state.planetIndex + 1] ? PLANETS[state.planetIndex + 1].name : 'ORBIT'), VIEW_W / 2, 120);
    ctx.textAlign = 'left';
  }

  // Storm warning banner.
  if (state.storm.inStorm) {
    ctx.fillStyle = 'rgba(255,90,78,0.85)';
    ctx.font = 'bold 15px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('⚠ DUST STORM — SHELTER IN A CRATER ⚠', VIEW_W / 2, 96);
    ctx.textAlign = 'left';
  }
}

function renderScannerPanel(ctx, state, rover) {
  if (!state.scan.active) return;
  const s = state.scan;
  ctx.fillStyle = 'rgba(8,14,20,0.88)';
  roundRect(ctx, VIEW_W / 2 - 190, VIEW_H / 2 - 110, 380, 200, 10);
  ctx.fill();
  ctx.strokeStyle = '#7dd7ff';
  ctx.lineWidth = 2;
  roundRect(ctx, VIEW_W / 2 - 190, VIEW_H / 2 - 110, 380, 200, 10);
  ctx.stroke();
  ctx.fillStyle = '#7dd7ff';
  ctx.font = 'bold 15px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('SEISMIC SCANNER', VIEW_W / 2, VIEW_H / 2 - 88);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = '13px monospace';
  if (s.nearest) {
    const dir = s.nearest.x > rover.x ? 'EAST' : 'WEST';
    ctx.fillText('ANOMALY DETECTED — ' + Math.round(s.dist) + ' m ' + dir, VIEW_W / 2 - 170, VIEW_H / 2 - 58);
    ctx.fillText('BURIAL DEPTH  ' + s.depth + ' m', VIEW_W / 2 - 170, VIEW_H / 2 - 34);
    ctx.fillText(s.nearest.relic ? 'SIGNATURE: TITAN-GRADE MONOLITH' : 'SIGNATURE: ' + s.nearest.name.toUpperCase(), VIEW_W / 2 - 170, VIEW_H / 2 - 10);
    ctx.fillText('DRIVE WITHIN 110 m AND PRESS E TO DRILL', VIEW_W / 2 - 170, VIEW_H / 2 + 14);
    // Depth bars.
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = i < s.depth ? '#ffd76a' : '#2c313d';
      ctx.fillRect(VIEW_W / 2 - 170 + i * 42, VIEW_H / 2 + 30, 36, 14);
    }
  } else {
    ctx.fillText('NO ANOMALY IN RANGE — DRIVE FURTHER', VIEW_W / 2 - 170, VIEW_H / 2 - 58);
    ctx.fillText('SCANNER REACH: ' + ROVER.scanRange + ' m', VIEW_W / 2 - 170, VIEW_H / 2 - 34);
  }
  ctx.fillStyle = '#8a8f9a';
  ctx.font = '11px monospace';
  ctx.fillText('E closes · ping ' + Math.max(0, s.until - 0).toFixed(0) + 's', VIEW_W / 2 - 170, VIEW_H / 2 + 66);
}

function renderMap(ctx, state, rover, terrain) {
  ctx.fillStyle = 'rgba(4,6,12,0.82)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const p = statePlanet(state);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('SURFACE NAVIGATION — ' + p.name, VIEW_W / 2, 56);
  ctx.font = '13px monospace';
  ctx.fillStyle = '#b8b8b8';
  ctx.fillText('M closes · craters are storm shelter · ? marks unexplored anomalies', VIEW_W / 2, 80);
  ctx.textAlign = 'left';

  const mapX = 90, mapW = VIEW_W - 180, mapY = 150, mapH = 300;
  const scaleX = mapW / WORLD_W;
  // Terrain profile strip.
  ctx.beginPath();
  ctx.moveTo(mapX, mapY + mapH);
  for (let x = 0; x <= WORLD_W; x += 40) {
    const y = heightAt(terrain, x);
    ctx.lineTo(mapX + x * scaleX, mapY + mapH - (y - 380) * 0.55);
  }
  ctx.lineTo(mapX + mapW, mapY + mapH);
  ctx.closePath();
  ctx.fillStyle = p.ground;
  ctx.fill();
  ctx.strokeStyle = p.rock;
  ctx.lineWidth = 2;
  ctx.stroke();

  // Craters.
  for (const c of terrain.craters) {
    ctx.fillStyle = 'rgba(125,215,255,0.25)';
    ctx.beginPath();
    ctx.ellipse(mapX + c.x * scaleX, mapY + mapH - 30, c.r * scaleX, 16, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Storm front position.
  if (state.storm.inStorm) {
    ctx.fillStyle = 'rgba(255,90,78,0.35)';
    ctx.fillRect(mapX, mapY, mapW, mapH);
    ctx.fillStyle = '#ff8a7a';
    ctx.font = 'bold 14px monospace';
    ctx.fillText('STORM ACTIVE — WHOLE SURFACE', mapX + 12, mapY + 22);
  } else {
    ctx.fillStyle = '#ffd76a';
    ctx.font = '13px monospace';
    ctx.fillText('NEXT STORM IN ' + Math.ceil(state.storm.nextIn) + 's', mapX + 12, mapY + 22);
  }
  // Anomaly waypoints.
  for (const s of terrain.sites) {
    const sx = mapX + s.x * scaleX;
    const sy = mapY + mapH - (heightAt(terrain, s.x) - 380) * 0.55 - 18;
    ctx.fillStyle = s.found ? '#7dd77a' : (s.relic ? '#ffd76a' : '#7dd7ff');
    ctx.font = 'bold 16px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(s.found ? '✓' : (s.relic ? '◆' : '?'), sx, sy);
    ctx.textAlign = 'left';
  }
  // Launch pad.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 14px monospace';
  ctx.fillText('▲ PAD', mapX + LAUNCH_PAD_X * scaleX - 20, mapY + mapH + 24);
  // Rover marker.
  const rx = mapX + rover.x * scaleX;
  ctx.fillStyle = '#ff5a4e';
  ctx.beginPath();
  ctx.moveTo(rx, mapY + mapH - (heightAt(terrain, rover.x) - 380) * 0.55 - 46);
  ctx.lineTo(rx - 9, mapY + mapH - (heightAt(terrain, rover.x) - 380) * 0.55 - 26);
  ctx.lineTo(rx + 9, mapY + mapH - (heightAt(terrain, rover.x) - 380) * 0.55 - 26);
  ctx.closePath();
  ctx.fill();
  ctx.font = 'bold 12px monospace';
  ctx.fillText('SCARAB-IV', rx + 14, mapY + mapH - (heightAt(terrain, rover.x) - 380) * 0.55 - 34);

  // Legend.
  ctx.fillStyle = '#d8d8d8';
  ctx.font = '13px monospace';
  ctx.fillText('◆ Titan Relic site    ? Unexplored anomaly    ✓ Excavated    ○ Crater shelter    ▲ Launch pad', 90, mapY + mapH + 58);
  ctx.fillText('Relics: ' + state.relicsFound.length + ' / ' + TOTAL_RELICS + '   ·   Data: ' + state.dataPoints + '   ·   Battery: ' + Math.round(state.battery) + '%', 90, mapY + mapH + 82);
}

function renderTitle(ctx, state) {
  ctx.fillStyle = 'rgba(4,6,12,0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 44px monospace';
  ctx.fillText('DUST OF THE TITANS', VIEW_W / 2, 190);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 18px monospace';
  ctx.fillText('ASTRO-ARCHAEOLOGIST · SCARAB-IV ROVER EXPEDITION', VIEW_W / 2, 232);
  ctx.font = '15px monospace';
  ctx.fillStyle = '#d8d8d8';
  ctx.fillText('Drive the Scarab-IV across three alien dig sites. Scan for buried', VIEW_W / 2, 300);
  ctx.fillText('anomalies, drill out ancient artifacts, and recover all 4 Titan Relics', VIEW_W / 2, 324);
  ctx.fillText('before your battery dies in a dust storm.', VIEW_W / 2, 348);
  ctx.fillStyle = '#7dd7ff';
  ctx.fillText('W/S drive · A/D steer · E scan & drill · M surface map', VIEW_W / 2, 400);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 18px monospace';
  ctx.fillText('PRESS ENTER OR CLICK TO LAND THE DROP POD', VIEW_W / 2, 470);
  ctx.font = '13px monospace';
  ctx.fillStyle = '#8a8f9a';
  ctx.fillText('VESKAR → THALEA → ORROK · 4 relics · solar recharge by day · craters shelter you from storms', VIEW_W / 2, 520);
  ctx.textAlign = 'left';
}

function renderEnd(ctx, state, won) {
  ctx.fillStyle = 'rgba(4,6,12,0.78)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? '#7dd77a' : '#ff5a4e';
  ctx.font = 'bold 40px monospace';
  ctx.fillText(won ? 'ALL TITAN RELICS RECOVERED' : 'EXPEDITION LOST', VIEW_W / 2, 220);
  ctx.fillStyle = '#ffffff';
  ctx.font = '16px monospace';
  if (won) {
    ctx.fillText('The Scarab-IV beams four Titan Relics to orbit.', VIEW_W / 2, 270);
    ctx.fillText('The Titans finally answer back.', VIEW_W / 2, 296);
  } else {
    ctx.fillText(state.loseReason || 'The rover went dark.', VIEW_W / 2, 270);
  }
  ctx.fillStyle = '#d8d8d8';
  ctx.font = '14px monospace';
  ctx.fillText('Relics ' + state.relicsFound.length + ' / ' + TOTAL_RELICS + '   ·   Artifacts ' + state.artifactsFound.length + '   ·   Data ' + state.dataPoints, VIEW_W / 2, 350);
  ctx.fillText('Distance driven ' + Math.round(state.stats.distance) + ' km   ·   Scans ' + state.stats.scans + '   ·   Drills ' + state.stats.drills, VIEW_W / 2, 376);
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 16px monospace';
  ctx.fillText('PRESS R TO RUN THE EXPEDITION AGAIN', VIEW_W / 2, 440);
  ctx.textAlign = 'left';
}

function renderStormDust(ctx, state, t) {
  if (!state.storm.inStorm) return;
  const rand = mulberry32(Math.floor(t * 24));
  ctx.save();
  ctx.fillStyle = '#c98a5a';
  for (let i = 0; i < 90; i++) {
    const x = (rand() * VIEW_W + t * 260) % VIEW_W;
    const y = rand() * VIEW_H;
    ctx.globalAlpha = 0.08 + rand() * 0.16;
    ctx.fillRect(x, y, 26 + rand() * 40, 3);
  }
  ctx.restore();
  ctx.fillStyle = 'rgba(160,90,40,0.12)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}
