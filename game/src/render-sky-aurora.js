// render-sky-aurora.js — polar night sky: gradient dusk, star field, three
// aurora ribbons with curtains, a low moon, storm cloud deck and rain/snow
// streaks. One art style with the fjord: deep teal, aurora green, warm light.

import { hashNoise } from './world-fjord.js';

export const LIGHTS = {
  dawn:  { top: '#1c2f52', mid: '#4a5f8a', horizon: '#e8a06a', dim: 0.92, warm: 0.85, aurora: 0.35, stars: 0.35, fog: 'rgba(232,170,120,', label: 'DAWN' },
  dusk:  { top: '#101c3d', mid: '#2c4470', horizon: '#d97b4f', dim: 0.8, warm: 1, aurora: 0.75, stars: 0.7, fog: 'rgba(120,110,140,', label: 'DUSK' },
  night: { top: '#050a1e', mid: '#0d1b3a', horizon: '#2e5a74', dim: 0.76, warm: 0.55, aurora: 1, stars: 1, fog: 'rgba(40,70,100,', label: 'AURORA NIGHT' },
  storm: { top: '#232a33', mid: '#3d4754', horizon: '#6b7684', dim: 0.72, warm: 0.15, aurora: 0.08, stars: 0, fog: 'rgba(110,120,132,', label: 'STORM FRONT' },
};

export function drawSky(ctx, W, H, light, heading, time, storm) {
  const grad = ctx.createLinearGradient(0, 0, 0, H * 0.72);
  grad.addColorStop(0, light.top);
  grad.addColorStop(0.55, light.mid);
  grad.addColorStop(1, light.horizon);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Stars, parallaxed slowly against heading so turns feel real.
  if (light.stars > 0) {
    for (let i = 0; i < 240; i++) {
      const sx = ((hashNoise(i, 61) * 1.6 - heading * 0.06) % 1 + 1) % 1 * W;
      const sy = hashNoise(i, 62) * H * 0.52;
      const tw = 0.55 + 0.45 * Math.sin(time * 2 + i * 1.7);
      ctx.fillStyle = `rgba(235,242,255,${(0.25 + hashNoise(i, 63) * 0.75) * light.stars * tw})`;
      const s = hashNoise(i, 64) > 0.92 ? 2.2 : 1.2;
      ctx.fillRect(sx, sy, s, s);
    }
  }

  drawAurora(ctx, W, H, light, heading, time);
  drawMoon(ctx, W, H, light, heading);

  if (storm) drawStormDeck(ctx, W, H, time);
}

function drawAurora(ctx, W, H, light, heading, time) {
  if (light.aurora <= 0.02) return;
  const ribbons = [
    { base: 0.10, amp: 46, hue: '80,255,170', width: 120, speed: 0.11, alpha: 0.5 },
    { base: 0.20, amp: 62, hue: '64,224,208', width: 150, speed: 0.07, alpha: 0.38 },
    { base: 0.05, amp: 34, hue: '150,110,255', width: 84, speed: 0.15, alpha: 0.3 },
  ];
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const r of ribbons) {
    const a = r.alpha * light.aurora;
    for (let pass = 0; pass < 3; pass++) {
      ctx.beginPath();
      const shrink = pass * 26;
      for (let x = -40; x <= W + 40; x += 26) {
        const u = x / W;
        const y = H * r.base
          + Math.sin(u * 5.2 + time * r.speed + heading * 0.8) * r.amp
          + Math.sin(u * 11.7 - time * r.speed * 1.6) * r.amp * 0.32
          + shrink;
        if (x === -40) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      for (let x = W + 40; x >= -40; x -= 26) {
        const u = x / W;
        const y = H * r.base + r.width - shrink * 1.4
          + Math.sin(u * 5.2 + time * r.speed + heading * 0.8) * r.amp
          + Math.sin(u * 13.1 - time * r.speed * 2.1) * r.amp * 0.4;
        ctx.lineTo(x, y);
      }
      ctx.closePath();
      const g = ctx.createLinearGradient(0, H * r.base - 30, 0, H * r.base + r.width + 60);
      g.addColorStop(0, `rgba(${r.hue},0)`);
      g.addColorStop(0.35, `rgba(${r.hue},${a * (1 - pass * 0.28)})`);
      g.addColorStop(1, `rgba(${r.hue},0)`);
      ctx.fillStyle = g;
      ctx.fill();
    }
    // Curtain rays hanging from the bright lower edge.
    ctx.strokeStyle = `rgba(${r.hue},${a * 0.35})`;
    ctx.lineWidth = 2;
    for (let i = 0; i < 46; i++) {
      const u = i / 46;
      const x = u * W + Math.sin(time * 0.2 + i) * 6;
      const top = H * r.base + Math.sin(u * 5.2 + time * r.speed + heading * 0.8) * r.amp + r.width * 0.55;
      ctx.beginPath();
      ctx.moveTo(x, top);
      ctx.lineTo(x + 10, top + 52 + hashNoise(i, 71) * 66);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawMoon(ctx, W, H, light, heading) {
  if (light.label === 'STORM FRONT') return;
  const mx = W * (0.78 - Math.sin(heading) * 0.05), my = H * 0.16;
  const glow = ctx.createRadialGradient(mx, my, 8, mx, my, 120);
  glow.addColorStop(0, 'rgba(240,246,255,0.5)');
  glow.addColorStop(1, 'rgba(240,246,255,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(mx - 120, my - 120, 240, 240);
  ctx.fillStyle = '#eef3fb';
  ctx.beginPath(); ctx.arc(mx, my, 26, 0, 6.29); ctx.fill();
  ctx.fillStyle = 'rgba(180,196,220,0.55)';
  ctx.beginPath(); ctx.arc(mx - 8, my - 5, 5, 0, 6.29); ctx.fill();
  ctx.beginPath(); ctx.arc(mx + 9, my + 8, 4, 0, 6.29); ctx.fill();
  ctx.beginPath(); ctx.arc(mx + 3, my - 12, 3, 0, 6.29); ctx.fill();
}

function drawStormDeck(ctx, W, H, time) {
  for (let i = 0; i < 26; i++) {
    const cx = ((hashNoise(i, 81) * 1.3 + time * 0.006 * (1 + hashNoise(i, 82))) % 1.3 - 0.15) * W;
    const cy = hashNoise(i, 83) * H * 0.3;
    const rx = 130 + hashNoise(i, 84) * 260, ry = 30 + hashNoise(i, 85) * 46;
    const g = ctx.createRadialGradient(cx, cy, 8, cx, cy, rx);
    g.addColorStop(0, 'rgba(38,44,54,0.72)');
    g.addColorStop(1, 'rgba(38,44,54,0)');
    ctx.fillStyle = g;
    ctx.save();
    ctx.translate(cx, cy); ctx.scale(1, ry / rx); ctx.translate(-cx, -cy);
    ctx.beginPath(); ctx.arc(cx, cy, rx, 0, 6.29); ctx.fill();
    ctx.restore();
  }
}

// Wind-driven snow/rain streaks across the canopy in storm sorties.
export function drawPrecipitation(ctx, W, H, time, wind, intensity) {
  if (intensity <= 0) return;
  ctx.strokeStyle = `rgba(225,236,248,${0.34 * intensity})`;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  for (let i = 0; i < 170; i++) {
    const speed = 620 + hashNoise(i, 91) * 420;
    const x = ((hashNoise(i, 92) * W + time * wind * 26) % (W + 120)) - 60;
    const y = ((hashNoise(i, 93) * H + time * speed) % (H + 80)) - 40;
    ctx.moveTo(x, y);
    ctx.lineTo(x - wind * 2.4, y + 17);
  }
  ctx.stroke();
}

// Low cloud wisps drifting through the fjord at ridge height.
export function drawFjordMist(ctx, W, H, time, light) {
  for (let i = 0; i < 9; i++) {
    const cx = ((hashNoise(i, 95) + time * 0.004) % 1.2 - 0.1) * W;
    const cy = H * (0.52 + hashNoise(i, 96) * 0.16);
    const rx = 220 + hashNoise(i, 97) * 320;
    const g = ctx.createRadialGradient(cx, cy, 6, cx, cy, rx);
    g.addColorStop(0, light.fog + '0.20)');
    g.addColorStop(1, light.fog + '0)');
    ctx.fillStyle = g;
    ctx.save();
    ctx.translate(cx, cy); ctx.scale(1, 0.16); ctx.translate(-cx, -cy);
    ctx.beginPath(); ctx.arc(cx, cy, rx, 0, 6.29); ctx.fill();
    ctx.restore();
  }
}
