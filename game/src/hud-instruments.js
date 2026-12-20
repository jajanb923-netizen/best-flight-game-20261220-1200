// hud-instruments.js — ALT/SPD/HDG tapes and compass ribbon, mission card,
// fuel + five-subsystem damage bars, score, target marker, PAPI readout,
// hangar menu, refit shop, pause and the graded-landing score card.

import { fjordCentreX, VILLAGES, RUNWAYS } from './world-fjord.js';
import { damageTotal, papiState } from './flight-physics.js';

function panel(ctx, x, y, w, h, alpha) {
  ctx.fillStyle = `rgba(8,16,28,${alpha ?? 0.62})`;
  ctx.strokeStyle = 'rgba(140,200,240,0.45)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill(); ctx.stroke();
}
function text(ctx, str, x, y, size, colour, align, weight) {
  ctx.fillStyle = colour;
  ctx.font = `${weight || 'bold'} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

export function drawHud(ctx, W, H, state) {
  const f = state.flight;
  const hdg = ((180 - f.heading * 180 / Math.PI) % 360 + 360) % 360;
  drawCompassRibbon(ctx, W, hdg, state);
  drawTape(ctx, 26, H * (state.cockpit ? 0.2 : 0.27), 'SPD', Math.round(f.speed * 1.944), 'kt', f.speed * 1.944, 10);
  drawTape(ctx, W - 118, H * (state.cockpit ? 0.2 : 0.27), 'ALT', Math.round(Math.max(0, f.y)), 'm', Math.max(0, f.y), 50);
  drawMissionCard(ctx, W, state);
  drawSystemsCard(ctx, W, H, state);
  drawMfdMap(ctx, W, H, state);
  if (state.target) drawTargetMarker(ctx, W, H, state);
  drawWarnings(ctx, W, H, state);
  text(ctx, `SCORE ${state.score.toLocaleString('en-US')}`, W / 2, 64, 21, '#ffe9b0', 'center');
  text(ctx, `${state.sortie.name} · ${state.airframe.name}`, W / 2, 88, 14, 'rgba(220,238,255,0.92)', 'center');
}

function drawCompassRibbon(ctx, W, hdg, state) {
  const w = Math.min(560, W * 0.46), x = W / 2 - w / 2;
  panel(ctx, x, 12, w, 38, 0.58);
  ctx.save();
  ctx.beginPath(); ctx.rect(x + 4, 14, w - 8, 34); ctx.clip();
  for (let d = -60; d <= 60; d += 5) {
    const deg = ((Math.round(hdg / 5) * 5 + d) % 360 + 360) % 360;
    const px = W / 2 + d * (w / 130);
    const cardinal = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' }[deg];
    ctx.strokeStyle = 'rgba(200,228,255,0.8)';
    ctx.lineWidth = cardinal ? 2.4 : 1.2;
    ctx.beginPath(); ctx.moveTo(px, 38); ctx.lineTo(px, cardinal ? 26 : 32); ctx.stroke();
    if (cardinal || deg % 30 === 0) {
      text(ctx, cardinal || String(deg / 10).padStart(2, '0'), px, 21, cardinal ? 16 : 12,
        cardinal === 'N' ? '#ffd166' : '#dbeeff', 'center');
    }
  }
  ctx.restore();
  ctx.fillStyle = '#7dffb8';
  ctx.beginPath();
  ctx.moveTo(W / 2 - 8, 12); ctx.lineTo(W / 2 + 8, 12); ctx.lineTo(W / 2, 22);
  ctx.closePath(); ctx.fill();
  panel(ctx, W / 2 + w / 2 + 10, 12, 104, 38, 0.58);
  text(ctx, `HDG ${String(Math.round(hdg)).padStart(3, '0')}°`, W / 2 + w / 2 + 62, 31, 16, '#7dffb8', 'center');
}

function drawTape(ctx, x, y, label, value, unit, raw, step) {
  panel(ctx, x, y, 92, 168, 0.58);
  text(ctx, label, x + 46, y + 18, 14, '#9fc3e8', 'center');
  ctx.save();
  ctx.beginPath(); ctx.rect(x + 4, y + 30, 84, 104); ctx.clip();
  const base = Math.round(raw / step) * step;
  for (let i = -3; i <= 3; i++) {
    const v = base + i * step;
    if (v < 0 || Math.abs(v - raw) < step * 0.45) continue;
    const py = y + 82 - (v - raw) * (34 / step);
    text(ctx, String(v), x + 46, py, 14, 'rgba(205,230,255,0.75)', 'center', '600');
    ctx.strokeStyle = 'rgba(160,205,245,0.55)';
    ctx.beginPath(); ctx.moveTo(x + 8, py); ctx.lineTo(x + 22, py); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + 70, py); ctx.lineTo(x + 84, py); ctx.stroke();
  }
  ctx.restore();
  ctx.fillStyle = 'rgba(125,255,184,0.18)';
  ctx.fillRect(x + 4, y + 68, 84, 28);
  text(ctx, `${value} ${unit}`, x + 46, y + 82, 19, '#7dffb8', 'center');
  text(ctx, label === 'SPD' ? 'AIRSPEED' : 'ALTITUDE', x + 46, y + 152, 10, 'rgba(180,210,240,0.8)', 'center');
}

function drawMissionCard(ctx, W, state) {
  const x = 22, y = 66, w = 308;
  panel(ctx, x, y, w, 118, 0.66);
  text(ctx, `SORTIE ${state.sortieIndex + 1}/12 — ${state.sortie.goal.toUpperCase()}`, x + 14, y + 20, 13, '#ffd166');
  wrapText(ctx, state.objective, x + 14, y + 44, w - 28, 16, '#eaf4ff');
  const done = state.rings.filter((r) => r.taken).length;
  text(ctx, `RINGS ${done}/${state.rings.length}`, x + 14, y + 94, 15, '#7dffb8');
  text(ctx, `PAY ${state.sortie.pay} cr`, x + w - 14, y + 94, 15, '#ffe9b0', 'right');
  if (state.decision) {
    text(ctx, state.decision, x + 14, y + 112, 12, '#ffb3a0');
  }
}

function drawSystemsCard(ctx, W, H, state) {
  const f = state.flight;
  const w = 252, h = 150, x = 22, y = H - h - (state.cockpit ? 216 : 158);
  panel(ctx, x, y, w, h, 0.66);
  text(ctx, 'FUEL', x + 14, y + 18, 13, '#9fc3e8');
  const fuelPct = f.fuelCap ? f.fuel / f.fuelCap : 0;
  bar(ctx, x + 62, y + 11, w - 118, 13, fuelPct, fuelPct < 0.22 ? '#ff5a4e' : '#ffd166');
  text(ctx, `${Math.round(fuelPct * 100)}%`, x + w - 12, y + 18, 14, fuelPct < 0.22 ? '#ff8a7e' : '#ffe9b0', 'right');
  const parts = [['ENGINE', f.damage.engine], ['WING', f.damage.wing], ['SKIS', f.damage.skis],
    ['AVIONICS', f.damage.avionics], ['HULL', f.damage.hull]];
  parts.forEach(([name, dmg], i) => {
    const py = y + 44 + i * 20;
    text(ctx, name, x + 14, py, 11, 'rgba(200,226,255,0.9)');
    bar(ctx, x + 92, py - 6, w - 148, 11, 1 - dmg / 100, dmg > 55 ? '#ff5a4e' : dmg > 25 ? '#ffb35c' : '#7dffb8');
    text(ctx, `${Math.round(100 - dmg)}`, x + w - 12, py, 12, '#dbeeff', 'right');
  });
  text(ctx, `DAMAGE ${damageTotal(f)}% · WIND ${state.sortie.wind} m/s`, x + 14, y + h - 13, 12, '#ffb3a0');
}

function bar(ctx, x, y, w, h, frac, colour) {
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 4); ctx.fill();
  ctx.fillStyle = colour;
  ctx.beginPath(); ctx.roundRect(x, y, Math.max(3, w * Math.max(0, Math.min(1, frac))), h, 4); ctx.fill();
}

// MFD moving map: the fjord ribbon, villages, runways, rings, flare, storm
// cell (with weather radar) and the aircraft triangle.
function drawMfdMap(ctx, W, H, state) {
  const w = 196, h = 196, x = W - w - 22, y = H - h - (state.cockpit ? 216 : 150);
  panel(ctx, x, y, w, h, 0.7);
  text(ctx, 'MFD · NORDLYS FJORD', x + 12, y + 17, 12, '#9fc3e8');
  const mapX = (wx) => x + w / 2 + (wx - state.flight.x) * 0.016;
  const mapY = (wz) => y + h * 0.62 + (wz - state.flight.z) * 0.016;
  ctx.save();
  ctx.beginPath(); ctx.rect(x + 6, y + 28, w - 12, h - 40); ctx.clip();
  ctx.fillStyle = '#12283c';
  ctx.fillRect(x + 6, y + 28, w - 12, h - 40);
  ctx.strokeStyle = '#2e6ea8';
  ctx.lineWidth = 17;
  ctx.beginPath();
  for (let z = state.flight.z + 5200; z >= state.flight.z - 8200; z -= 420) {
    const px = mapX(fjordCentreX(z)), py = mapY(z);
    if (z === state.flight.z + 5200) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.stroke();
  if (state.stormCell && state.career.ownedRefits.includes('radar')) {
    const sx = mapX(state.stormCell.x), sy = mapY(state.stormCell.z);
    const g = ctx.createRadialGradient(sx, sy, 2, sx, sy, 44);
    g.addColorStop(0, 'rgba(255,80,60,0.75)');
    g.addColorStop(0.6, 'rgba(255,180,60,0.45)');
    g.addColorStop(1, 'rgba(255,180,60,0)');
    ctx.fillStyle = g;
    ctx.fillRect(sx - 44, sy - 44, 88, 88);
  }
  for (const v of VILLAGES) {
    ctx.fillStyle = '#ffd166';
    ctx.beginPath(); ctx.arc(mapX(v.x), mapY(v.z), 3.2, 0, 6.29); ctx.fill();
  }
  for (const r of RUNWAYS) {
    ctx.fillStyle = '#bfe3ff';
    ctx.fillRect(mapX(r.x) - 2, mapY(r.z) - 8, 4, 16);
  }
  state.rings.forEach((ring, i) => {
    if (ring.taken) return;
    ctx.strokeStyle = i === state.nextRing ? '#7dffb8' : 'rgba(160,215,255,0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(mapX(ring.x), mapY(ring.z), 5, 0, 6.29); ctx.stroke();
  });
  if (state.flare && !state.flare.rescued) {
    ctx.fillStyle = '#ff5a4e';
    ctx.beginPath(); ctx.arc(mapX(state.flare.x), mapY(state.flare.z), 4.6, 0, 6.29); ctx.fill();
  }
  ctx.translate(mapX(state.flight.x), mapY(state.flight.z));
  ctx.rotate(state.flight.heading + Math.PI);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(0, -9); ctx.lineTo(6, 7); ctx.lineTo(0, 3); ctx.lineTo(-6, 7);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  text(ctx, 'N ↑', x + w - 14, y + 17, 12, '#7dffb8', 'right');
}

function drawTargetMarker(ctx, W, H, state) {
  const t = state.target;
  const p = state.cam.project(t.x, t.y, t.z);
  const dist = Math.round(Math.hypot(t.x - state.flight.x, t.z - state.flight.z));
  let mx = W / 2, my = H * 0.4;
  if (p) {
    mx = Math.max(70, Math.min(W - 70, p.x));
    my = Math.max(120, Math.min(H - 260, p.y));
  }
  ctx.strokeStyle = '#7dffb8';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(mx, my - 17); ctx.lineTo(mx + 17, my); ctx.lineTo(mx, my + 17); ctx.lineTo(mx - 17, my);
  ctx.closePath(); ctx.stroke();
  text(ctx, `${t.label} ${dist} m`, mx, my - 30, 15, '#b9ffd9', 'center');
}

function drawWarnings(ctx, W, H, state) {
  const f = state.flight;
  const warns = [];
  if (f.stallWarn > 0.25) warns.push(['STALL — NOSE DOWN', '#ff5a4e']);
  if (f.fuelCap && f.fuel / f.fuelCap < 0.16) warns.push(['LOW FUEL', '#ffb35c']);
  if (f.icing > 0.35) warns.push([`ICING ${Math.round(f.icing * 100)}%`, '#a8dcff']);
  if (state.sortie.wind >= 11) warns.push([`CROSSWIND ${state.sortie.wind} m/s`, '#ffd166']);
  warns.forEach(([msg, colour], i) => {
    const y = H * 0.2 + i * 34;
    panel(ctx, W / 2 - 150, y - 15, 300, 30, 0.55);
    text(ctx, msg, W / 2, y, 17, colour, 'center');
  });
  // PAPI readout on final approach to the nearest ice runway.
  const runway = nearestRunway(f);
  if (runway) {
    const dist = Math.hypot(f.x - runway.x, f.z - runway.z);
    if (dist < 2200 && f.y < 190) {
      const lit = papiState(f, runway);
      const x = W / 2 - 346, y = H - 212;
      panel(ctx, x - 14, y - 20, 160, 44, 0.66);
      text(ctx, 'PAPI', x + 2, y + 2, 13, '#9fc3e8');
      for (let i = 0; i < 4; i++) {
        ctx.fillStyle = i < lit ? '#ffffff' : '#ff4438';
        ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 9;
        ctx.beginPath(); ctx.arc(x + 52 + i * 22, y + 2, 7, 0, 6.29); ctx.fill();
        ctx.shadowBlur = 0;
      }
    }
  }
}
export function nearestRunway(f) {
  let best = null, bestD = 1e9;
  for (const r of RUNWAYS) {
    const d = Math.hypot(f.x - r.x, f.z - r.z);
    if (d < bestD) { bestD = d; best = r; }
  }
  return best;
}

export function wrapText(ctx, str, x, y, maxW, size, colour) {
  ctx.fillStyle = colour;
  ctx.font = `600 ${size}px system-ui, sans-serif`;
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  const words = str.split(' ');
  let line = '', ly = y;
  for (const word of words) {
    if (ctx.measureText(line + word).width > maxW && line) {
      ctx.fillText(line, x, ly); ly += size + 5; line = '';
    }
    line += word + ' ';
  }
  if (line) ctx.fillText(line, x, ly);
  return ly;
}

// Hangar: title with the counted depth, sortie list, airframes, career log.
export function drawHangar(ctx, W, H, state, sorties, airframes, help) {
  ctx.fillStyle = 'rgba(4,10,20,0.55)';
  ctx.fillRect(0, 0, W, H);
  text(ctx, 'AURORA FJORD RESCUE', W / 2, 58, 46, '#eaf6ff', 'center');
  text(ctx, '12 sorties · 4 airframes · 18 refits · 3 storm fronts · 8-gauge cockpit', W / 2, 96, 19, '#7dffb8', 'center');
  text(ctx, 'Ski-plane rescue over the Nordlys fjord — rings, flares, crosswinds and PAPI ice landings.', W / 2, 122, 15, 'rgba(215,235,255,0.92)', 'center', '600');
  const c = state.career;
  text(ctx, `Credits ${c.credits} · Rescues ${c.rescues} · Rings ${c.rings} · Best landing ${c.bestLanding} · Medals ${c.medals.length}/8`,
    W / 2, 150, 15, '#ffe9b0', 'center');

  const listX = W * 0.06, listY = 182, rowH = Math.min(31, (H - 330) / 12);
  panel(ctx, listX, listY - 14, W * 0.52, rowH * 12 + 30, 0.72);
  sorties.forEach((s, i) => {
    const y = listY + 12 + i * rowH;
    const selected = i === state.sortieIndex;
    if (selected) { ctx.fillStyle = 'rgba(125,255,184,0.16)'; ctx.fillRect(listX + 8, y - rowH / 2 + 2, W * 0.52 - 16, rowH - 3); }
    text(ctx, `${String(i + 1).padStart(2, '0')} ${s.name}`, listX + 18, y, 15, selected ? '#7dffb8' : '#dbeeff');
    text(ctx, `${s.goal} · wind ${s.wind} · ${s.pay} cr`, listX + W * 0.52 - 16, y, 13, 'rgba(190,218,245,0.9)', 'right', '600');
  });

  const ax = W * 0.62, aw = W * 0.32;
  panel(ctx, ax, listY - 14, aw, 196, 0.72);
  text(ctx, 'AIRFRAMES (1-4)', ax + 16, listY + 8, 14, '#ffd166');
  airframes.forEach((a, i) => {
    const y = listY + 38 + i * 40;
    const owned = c.ownedAirframes.includes(a.id);
    const selected = state.airframe.id === a.id;
    ctx.fillStyle = a.colour;
    ctx.fillRect(ax + 16, y - 9, 18, 18);
    text(ctx, `${a.name} — ${a.role}`, ax + 44, y - 6, 15, selected ? '#7dffb8' : '#eaf4ff');
    text(ctx, owned ? `top ${Math.round(a.topSpeed * 1.944)} kt · fuel ${a.fuel} · hull ${a.hull}` : `BUY ${a.price} cr (press ${i + 1})`,
      ax + 44, y + 13, 12, 'rgba(190,218,245,0.9)', 'left', '600');
  });
  panel(ctx, ax, listY + 196, aw, 128, 0.72);
  text(ctx, 'CAREER LOG', ax + 16, listY + 216, 14, '#ffd166');
  (c.log.length ? c.log.slice(0, 4) : ['No sorties flown yet. The fjord is waiting.']).forEach((line, i) => {
    text(ctx, line.slice(0, 52), ax + 16, listY + 242 + i * 21, 12.5, 'rgba(215,235,255,0.92)', 'left', '600');
  });
  help.forEach((line, i) => text(ctx, line, W / 2, H - 86 + i * 22, 15, 'rgba(225,242,255,0.95)', 'center', '600'));
  text(ctx, 'ENTER — FLY', W / 2, H - 128, 24, '#7dffb8', 'center');
}

export function drawRefitShop(ctx, W, H, state, refits) {
  ctx.fillStyle = 'rgba(4,10,20,0.72)';
  ctx.fillRect(0, 0, W, H);
  text(ctx, 'REFIT HANGAR — 18 UPGRADES', W / 2, 56, 32, '#eaf6ff', 'center');
  text(ctx, `Credits ${state.career.credits} · ↑↓ choose · ENTER buy · ESC back`, W / 2, 90, 16, '#ffe9b0', 'center');
  const cols = 2, rows = 9, cw = W * 0.42, ch = Math.min(52, (H - 170) / rows);
  refits.forEach((r, i) => {
    const x = W * 0.06 + (i % cols) * (cw + 24);
    const y = 122 + Math.floor(i / cols) * ch;
    const owned = state.career.ownedRefits.includes(r.id);
    const selected = i === state.refitIndex;
    panel(ctx, x, y, cw, ch - 8, selected ? 0.9 : 0.66);
    if (selected) { ctx.strokeStyle = '#7dffb8'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.roundRect(x, y, cw, ch - 8, 10); ctx.stroke(); }
    text(ctx, r.name, x + 16, y + (ch - 8) / 2 - 9, 16, owned ? '#7dffb8' : '#eaf4ff');
    text(ctx, r.desc, x + 16, y + (ch - 8) / 2 + 12, 12.5, 'rgba(190,218,245,0.9)', 'left', '600');
    text(ctx, owned ? 'FITTED' : `${r.price} cr`, x + cw - 16, y + (ch - 8) / 2, 15, owned ? '#7dffb8' : '#ffd166', 'right');
  });
}

export function drawScoreCard(ctx, W, H, state, result) {
  ctx.fillStyle = 'rgba(4,10,20,0.62)';
  ctx.fillRect(0, 0, W, H);
  const w = 560, h = 430, x = W / 2 - w / 2, y = H / 2 - h / 2;
  panel(ctx, x, y, w, h, 0.92);
  text(ctx, result.title, W / 2, y + 48, 34, result.colour, 'center');
  text(ctx, state.sortie.name, W / 2, y + 86, 17, '#dbeeff', 'center', '600');
  result.lines.forEach((line, i) => {
    text(ctx, line[0], x + 52, y + 132 + i * 34, 16, 'rgba(200,226,255,0.95)');
    text(ctx, line[1], x + w - 52, y + 132 + i * 34, 16, '#ffe9b0', 'right');
  });
  if (result.medal) text(ctx, `MEDAL — ${result.medal}`, W / 2, y + h - 78, 19, '#ffd166', 'center');
  text(ctx, 'ENTER hangar · R refly sortie', W / 2, y + h - 38, 15, '#7dffb8', 'center', '600');
}

export function drawToast(ctx, W, H, message, alpha) {
  if (!message || alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha = Math.min(1, alpha);
  panel(ctx, W / 2 - 260, H * 0.3, 520, 46, 0.8);
  text(ctx, message, W / 2, H * 0.3 + 23, 19, '#b9ffd9', 'center');
  ctx.restore();
}
