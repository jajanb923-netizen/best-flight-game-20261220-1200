// render-terrain-water.js — software-projected fjord: heightfield mesh with
// snow/rock/pine/ice shading, aurora-lit water, lit villages, pine forest,
// ploughed ice runways with edge lights and PAPI, glowing ring gates and
// rescue flare columns. Painter's algorithm, far to near, no libraries.

import { terrainHeight, surfaceColour, HOUSES, PINES, RUNWAYS, hashNoise } from './world-fjord.js';

// Chase/cockpit camera: eye behind and above the aircraft, looking along its
// heading with a hint of pitch; roll tilts the horizon like a real bank.
export function makeCamera(f, W, H, cockpit) {
  const back = cockpit ? 2 : 30;
  const up = cockpit ? 2.2 : 10.5;
  const fx = Math.sin(f.heading), fz = Math.cos(f.heading);
  const eye = { x: f.x - fx * back, y: f.y + up, z: f.z - fz * back };
  const pitch = f.pitch * 0.55 + 0.015;
  const fwd = { x: fx * Math.cos(pitch), y: Math.sin(pitch), z: fz * Math.cos(pitch) };
  const right = { x: -fz, y: 0, z: fx };
  const upv = {
    x: right.y * fwd.z - right.z * fwd.y,
    y: right.z * fwd.x - right.x * fwd.z,
    z: right.x * fwd.y - right.y * fwd.x,
  };
  const focal = H * 1.02;
  const roll = -(f.rollVisual ?? f.roll) * 0.72;
  const cosR = Math.cos(roll), sinR = Math.sin(roll);
  return {
    eye, focal, heading: f.heading,
    project(x, y, z) {
      const dx = x - eye.x, dy = y - eye.y, dz = z - eye.z;
      const depth = dx * fwd.x + dy * fwd.y + dz * fwd.z;
      if (depth < 6) return null;
      let sx = (dx * right.x + dy * right.y + dz * right.z) * focal / depth;
      let sy = -(dx * upv.x + dy * upv.y + dz * upv.z) * focal / depth;
      const rx = sx * cosR - sy * sinR, ry = sx * sinR + sy * cosR;
      return { x: W / 2 + rx, y: H * 0.52 + ry, depth, scale: focal / depth };
    },
  };
}

const ROWS = [-160, -70, 10, 80, 160, 260, 380, 530, 710, 930, 1200, 1530, 1940, 2450, 3080, 3860, 4820, 6000, 7450];
const COLS = [-2900, -2200, -1680, -1280, -960, -700, -500, -350, -230, -130, -55, 0, 55, 130, 230, 350, 500, 700, 960, 1280, 1680, 2200, 2900];

export function drawTerrain(ctx, W, H, cam, f, light, time) {
  const fx = Math.sin(f.heading), fz = Math.cos(f.heading);
  const rx = -fz, rz = fx;
  const grid = ROWS.map((d) => COLS.map((lat) => {
    const x = f.x + fx * d + rx * lat;
    const z = f.z + fz * d + rz * lat;
    const h = terrainHeight(x, z);
    return { x, z, h, p: cam.project(x, Math.max(h, 0), z) };
  }));
  for (let r = ROWS.length - 2; r >= 0; r--) {
    for (let c = 0; c < COLS.length - 1; c++) {
      const a = grid[r][c], b = grid[r][c + 1], d2 = grid[r + 1][c + 1], e = grid[r + 1][c];
      if (!a.p || !b.p || !d2.p || !e.p) continue;
      if (Math.max(a.p.x, b.p.x, d2.p.x, e.p.x) < -80 || Math.min(a.p.x, b.p.x, d2.p.x, e.p.x) > W + 80) continue;
      const hAvg = (a.h + b.h + d2.h + e.h) / 4;
      const slope = Math.abs(a.h - d2.h) / Math.max(60, ROWS[r + 1] - ROWS[r])
        + Math.abs(a.h - b.h) / Math.max(60, COLS[c + 1] - COLS[c]);
      ctx.beginPath();
      ctx.moveTo(a.p.x, a.p.y); ctx.lineTo(b.p.x, b.p.y);
      ctx.lineTo(d2.p.x, d2.p.y); ctx.lineTo(e.p.x, e.p.y);
      ctx.closePath();
      if (hAvg < 1.5) {
        // Water: deep teal with aurora/moon glitter streaks running north.
        const glint = 0.5 + 0.5 * Math.sin(a.x * 0.05 + a.z * 0.011 + time * 1.4);
        const aur = light.aurora * (0.35 + glint * 0.5);
        ctx.fillStyle = `rgb(${14 + aur * 26 + light.warm * 16 | 0},${40 + aur * 78 + light.warm * 14 | 0},${68 + aur * 44 | 0})`;
      } else {
        ctx.fillStyle = surfaceColour(hAvg, slope, light);
      }
      ctx.fill();
      // Distance fog melts the far fjord into the horizon colour.
      const fogK = Math.min(0.86, Math.max(0, (ROWS[r] - 1100) / 5200));
      if (fogK > 0.02) { ctx.fillStyle = light.fog + fogK.toFixed(3) + ')'; ctx.fill(); }
    }
  }
  drawPines(ctx, cam, f);
  drawVillages(ctx, cam, f, time);
  for (const runway of RUNWAYS) drawRunway(ctx, cam, runway, f, time);
}

function drawPines(ctx, cam, f) {
  const near = PINES.filter((p) => Math.hypot(p.x - f.x, p.z - f.z) < 2400);
  near.sort((a, b) => Math.hypot(b.x - f.x, b.z - f.z) - Math.hypot(a.x - f.x, a.z - f.z));
  for (const p of near.slice(0, 260)) {
    const base = cam.project(p.x, p.y, p.z);
    if (!base) continue;
    const h = 26 * p.s * base.scale;
    if (h < 3) continue;
    const w = h * 0.34;
    ctx.fillStyle = '#17352e';
    ctx.beginPath();
    ctx.moveTo(base.x - w, base.y); ctx.lineTo(base.x, base.y - h); ctx.lineTo(base.x + w, base.y);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(232,240,248,0.85)';
    ctx.beginPath();
    ctx.moveTo(base.x - w * 0.36, base.y - h * 0.68); ctx.lineTo(base.x, base.y - h);
    ctx.lineTo(base.x + w * 0.36, base.y - h * 0.68);
    ctx.closePath(); ctx.fill();
  }
}

function drawVillages(ctx, cam, f, time) {
  const near = HOUSES.filter((h) => Math.hypot(h.x - f.x, h.z - f.z) < 5200);
  near.sort((a, b) => Math.hypot(b.x - f.x, b.z - f.z) - Math.hypot(a.x - f.x, a.z - f.z));
  for (const h of near) {
    const p = cam.project(h.x, h.y, h.z);
    if (!p) continue;
    const w = Math.max(2, h.w * p.scale), hh = Math.max(2, h.h * p.scale);
    // Warm window glow first, so villages read as light clusters from afar.
    const glowR = Math.max(3, w * 1.15);
    const g = ctx.createRadialGradient(p.x, p.y - hh * 0.5, 1, p.x, p.y - hh * 0.5, glowR);
    g.addColorStop(0, `rgba(255,196,110,${0.5 * h.warm})`);
    g.addColorStop(1, 'rgba(255,196,110,0)');
    ctx.fillStyle = g;
    ctx.fillRect(p.x - glowR, p.y - hh * 0.5 - glowR, glowR * 2, glowR * 2);
    if (w > 5) {
      ctx.fillStyle = '#3a2f33';
      ctx.fillRect(p.x - w / 2, p.y - hh, w, hh);
      ctx.fillStyle = '#e8eef4';
      ctx.beginPath();
      ctx.moveTo(p.x - w * 0.62, p.y - hh); ctx.lineTo(p.x, p.y - hh * 1.5); ctx.lineTo(p.x + w * 0.62, p.y - hh);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = `rgba(255,214,140,${0.85 * h.warm})`;
      const cols = Math.max(1, Math.floor(w / 7));
      for (let i = 0; i < cols; i++) {
        if (hashNoise(h.x + i, h.z) > 0.35) ctx.fillRect(p.x - w / 2 + 2 + i * 7, p.y - hh * 0.62, 3, 4);
      }
    }
  }
}

// Ploughed ice runway: pale strip, threshold bars, blue edge lights, green
// threshold, red end, and the four PAPI boxes beside the touchdown zone.
export function drawRunway(ctx, cam, runway, f, time) {
  const dirX = Math.sin(runway.heading), dirZ = Math.cos(runway.heading);
  const sideX = dirZ, sideZ = -dirX;
  const halfL = runway.length / 2, halfW = 26;
  const corner = (along, side) => cam.project(
    runway.x + dirX * along + sideX * side, runway.y,
    runway.z + dirZ * along + sideZ * side);
  const c1 = corner(-halfL, -halfW), c2 = corner(-halfL, halfW);
  const c3 = corner(halfL, halfW), c4 = corner(halfL, -halfW);
  if (!c1 || !c2 || !c3 || !c4) return;
  ctx.beginPath();
  ctx.moveTo(c1.x, c1.y); ctx.lineTo(c2.x, c2.y); ctx.lineTo(c3.x, c3.y); ctx.lineTo(c4.x, c4.y);
  ctx.closePath();
  ctx.fillStyle = 'rgba(206,224,236,0.92)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(120,150,175,0.8)';
  ctx.lineWidth = 1.5; ctx.stroke();
  // Centreline dashes and threshold piano keys.
  ctx.strokeStyle = 'rgba(250,252,255,0.9)';
  for (let a = -halfL + 40; a < halfL - 30; a += 90) {
    const p1 = corner(a, 0), p2 = corner(a + 44, 0);
    if (p1 && p2) { ctx.lineWidth = Math.max(1, 3.2 * p1.scale); ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.stroke(); }
  }
  for (let s = -18; s <= 18; s += 9) {
    const p1 = corner(-halfL + 14, s), p2 = corner(-halfL + 74, s);
    if (p1 && p2) { ctx.lineWidth = Math.max(1, 4.4 * p1.scale); ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.stroke(); }
  }
  // Edge lights: blue along the sides, green at threshold, red at the far end.
  for (let a = -halfL; a <= halfL; a += 82) {
    for (const side of [-halfW - 4, halfW + 4]) {
      const p = corner(a, side);
      if (!p) continue;
      const r = Math.max(1.6, 3.4 * p.scale);
      const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 3.4);
      g.addColorStop(0, 'rgba(120,190,255,0.95)');
      g.addColorStop(1, 'rgba(120,190,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(p.x - r * 3.4, p.y - r * 3.4, r * 6.8, r * 6.8);
    }
  }
  const thr = corner(-halfL, 0), end = corner(halfL, 0);
  if (thr) beacon(ctx, thr, 'rgba(80,255,150,');
  if (end) beacon(ctx, end, 'rgba(255,90,80,');
}

function beacon(ctx, p, colour) {
  const r = Math.max(3, 7 * p.scale);
  const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 3);
  g.addColorStop(0, colour + '0.95)');
  g.addColorStop(1, colour + '0)');
  ctx.fillStyle = g;
  ctx.fillRect(p.x - r * 3, p.y - r * 3, r * 6, r * 6);
}

// Ring gates: the next ring burns aurora-green with a beacon pillar to the
// water; later rings are pale previews so the course reads ahead.
export function drawRings(ctx, cam, rings, nextIndex, time) {
  for (let i = rings.length - 1; i >= 0; i--) {
    const ring = rings[i];
    if (ring.taken) continue;
    const p = cam.project(ring.x, ring.y, ring.z);
    if (!p) continue;
    const r = Math.max(4, ring.r * p.scale);
    const isNext = i === nextIndex;
    if (isNext) {
      const ground = cam.project(ring.x, 0, ring.z);
      if (ground) {
        const g = ctx.createLinearGradient(0, p.y, 0, ground.y);
        g.addColorStop(0, 'rgba(110,255,180,0.5)');
        g.addColorStop(1, 'rgba(110,255,180,0)');
        ctx.fillStyle = g;
        ctx.fillRect(p.x - Math.max(2, r * 0.05), p.y, Math.max(4, r * 0.1), ground.y - p.y);
      }
    }
    ctx.save();
    ctx.shadowColor = isNext ? 'rgba(110,255,180,0.95)' : 'rgba(160,210,255,0.6)';
    ctx.shadowBlur = isNext ? 26 : 10;
    ctx.strokeStyle = isNext ? '#7dffb8' : 'rgba(170,215,255,0.75)';
    ctx.lineWidth = Math.max(2, r * (isNext ? 0.085 : 0.05));
    ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 6.29); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = Math.max(1, r * 0.028);
    ctx.beginPath(); ctx.arc(p.x, p.y, r * 0.93, 0, 6.29); ctx.stroke();
    ctx.restore();
    if (isNext) {
      // Chevrons pulsing toward the ring centre.
      const pulse = 0.5 + 0.5 * Math.sin(time * 4);
      ctx.fillStyle = `rgba(190,255,220,${0.55 + pulse * 0.45})`;
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(p.x + s * r * 1.28, p.y - r * 0.16);
        ctx.lineTo(p.x + s * r * 1.06, p.y);
        ctx.lineTo(p.x + s * r * 1.28, p.y + r * 0.16);
        ctx.closePath(); ctx.fill();
      }
    }
  }
}

// Rescue flare: red column, drifting smoke, pulsing ground glow and a tiny
// waving figure beside a sled — the thing the whole sortie is about.
export function drawFlare(ctx, cam, flare, time) {
  if (!flare || flare.rescued) return;
  const base = cam.project(flare.x, flare.y, flare.z);
  if (!base) return;
  const top = cam.project(flare.x, flare.y + 95, flare.z);
  const pulse = 0.65 + 0.35 * Math.sin(time * 5 + flare.pulse);
  if (top) {
    const g = ctx.createLinearGradient(0, top.y, 0, base.y);
    g.addColorStop(0, 'rgba(255,70,50,0)');
    g.addColorStop(1, `rgba(255,80,55,${0.75 * pulse})`);
    ctx.fillStyle = g;
    const w = Math.max(3, 9 * base.scale);
    ctx.fillRect(base.x - w / 2, top.y, w, base.y - top.y);
  }
  const r = Math.max(6, 60 * base.scale) * pulse;
  const glow = ctx.createRadialGradient(base.x, base.y, 1, base.x, base.y, r);
  glow.addColorStop(0, 'rgba(255,110,70,0.85)');
  glow.addColorStop(1, 'rgba(255,110,70,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(base.x - r, base.y - r, r * 2, r * 2);
  // Smoke puffs leaning with the wind.
  for (let i = 0; i < 6; i++) {
    const t = ((time * 0.24 + i / 6) % 1);
    const sx = base.x + t * 46 * base.scale * 8;
    const sy = base.y - t * 130 * base.scale * 4;
    ctx.fillStyle = `rgba(200,205,215,${0.3 * (1 - t)})`;
    ctx.beginPath(); ctx.arc(sx, sy, Math.max(2, (6 + t * 22) * base.scale * 2.2), 0, 6.29); ctx.fill();
  }
}
