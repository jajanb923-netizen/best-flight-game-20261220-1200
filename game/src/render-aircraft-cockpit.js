// render-aircraft-cockpit.js — the rescue ski-plane in chase view (high wing,
// struts, skis, prop disc, nav lights, exhaust, rescue livery) and the lit
// eight-gauge cockpit panel: ASI, attitude, altimeter, compass, VSI, RPM,
// fuel and turn coordinator, plus the MFD moving map.

function poly(ctx, pts, fill) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

// Chase view: the aircraft fills the lower centre, banking with the roll and
// bobbing with gusts, so every screenshot shows a built machine, not a sprite.
export function drawAircraftChase(ctx, W, H, f, time) {
  const cx = W / 2, cy = H * 0.615 + Math.sin(time * 2.1) * 3 - f.pitch * 60;
  const s = Math.min(W, H) / 430; // wingspan ≈ 350 px at 1280x720
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-(f.rollVisual ?? f.roll) * 0.85);
  ctx.scale(s, s);
  const body = f.airframe.colour;
  const dark = 'rgba(24,30,42,0.92)';

  // Tailplane and fin behind the fuselage.
  poly(ctx, [[-86, 26], [86, 26], [64, 40], [-64, 40]], body);
  poly(ctx, [[-7, 30], [0, -34], [16, 30]], body);
  poly(ctx, [[0, -34], [16, 30], [4, 30]], 'rgba(255,255,255,0.85)');
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('LN-AUR', 2, 18);

  // High wing with dihedral, aileron lines and rescue-orange tips.
  poly(ctx, [[-196, -38], [-30, -58], [30, -58], [196, -38], [188, -22], [30, -40], [-30, -40], [-188, -22]], '#eef2f6');
  poly(ctx, [[-196, -38], [-158, -44], [-152, -27], [-188, -22]], body);
  poly(ctx, [[196, -38], [158, -44], [152, -27], [188, -22]], body);
  ctx.strokeStyle = 'rgba(90,110,135,0.55)';
  ctx.lineWidth = 2;
  for (const x of [-150, -105, -60, 60, 105, 150]) {
    ctx.beginPath(); ctx.moveTo(x, -52 + Math.abs(x) * 0.07); ctx.lineTo(x, -34 + Math.abs(x) * 0.07); ctx.stroke();
  }
  // Wing struts down to the fuselage.
  ctx.strokeStyle = dark; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(-118, -34); ctx.lineTo(-24, 22); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(118, -34); ctx.lineTo(24, 22); ctx.stroke();

  // Fuselage: tapered body, cheatline, cabin windows glowing warm.
  const fus = ctx.createLinearGradient(-34, 0, 34, 0);
  fus.addColorStop(0, '#c8d2dc'); fus.addColorStop(0.5, '#ffffff'); fus.addColorStop(1, '#aebac6');
  poly(ctx, [[-26, -46], [26, -46], [32, 6], [18, 44], [-18, 44], [-32, 6]], fus);
  poly(ctx, [[-31, 2], [31, 2], [29, 16], [-29, 16]], body);
  ctx.fillStyle = 'rgba(255,205,130,0.95)';
  for (const x of [-19, -7, 7, 19]) ctx.fillRect(x - 4.5, -34, 9, 13);
  ctx.strokeStyle = 'rgba(40,55,75,0.8)'; ctx.lineWidth = 1.6;
  for (const x of [-19, -7, 7, 19]) ctx.strokeRect(x - 4.5, -34, 9, 13);
  ctx.fillStyle = '#22303f';
  ctx.font = 'bold 10px system-ui, sans-serif';
  ctx.fillText('RESCUE', 0, 34);

  // Engine cowling, spinner and the blurred prop disc ahead of the nose.
  poly(ctx, [[-24, -46], [24, -46], [20, -66], [-20, -66]], body);
  ctx.save();
  ctx.globalAlpha = 0.16 + f.throttle * 0.1;
  ctx.fillStyle = '#dfe9f4';
  ctx.beginPath(); ctx.ellipse(0, -72, 74, 13, 0, 0, 6.29); ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(230,240,250,0.5)';
  ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.ellipse(0, -72, 74, 13, 0, 0, 6.29); ctx.stroke();
  const bladeA = time * (14 + f.throttle * 30);
  ctx.strokeStyle = 'rgba(30,38,50,0.85)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(Math.cos(bladeA) * 70, -72 + Math.sin(bladeA) * 11);
  ctx.lineTo(-Math.cos(bladeA) * 70, -72 - Math.sin(bladeA) * 11);
  ctx.stroke();
  ctx.fillStyle = '#f4f7fa';
  ctx.beginPath(); ctx.ellipse(0, -72, 9, 6, 0, 0, 6.29); ctx.fill();

  // Ski undercarriage: legs, spreader bars and long powder skis.
  ctx.strokeStyle = dark; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(-20, 30); ctx.lineTo(-46, 78); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(20, 30); ctx.lineTo(46, 78); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-46, 78); ctx.lineTo(46, 78); ctx.stroke();
  for (const sx of [-46, 46]) {
    poly(ctx, [[sx - 9, 92], [sx - 9, 78], [sx + 9, 78], [sx + 9, 92], [sx + 16, 84], [sx + 9, 96], [sx - 9, 96]], body);
  }
  poly(ctx, [[-8, 44], [8, 44], [6, 72], [-6, 72]], dark);

  // Nav lights: red port, green starboard, white tail strobe, red beacon.
  const strobe = (time * 1.4) % 1 < 0.07;
  lightDot(ctx, -194, -30, 'rgba(255,60,50,', 9);
  lightDot(ctx, 194, -30, 'rgba(60,255,130,', 9);
  if (strobe) lightDot(ctx, 0, 42, 'rgba(255,255,255,', 13);
  lightDot(ctx, 0, -60, `rgba(255,70,60,${0.4 + 0.6 * Math.abs(Math.sin(time * 3.2))})`, 8);

  // Exhaust puffs in the cold air.
  for (let i = 0; i < 5; i++) {
    const t = ((time * 1.6 + i / 5) % 1);
    ctx.fillStyle = `rgba(225,233,242,${0.34 * (1 - t)})`;
    ctx.beginPath();
    ctx.arc(26 + t * 34, -52 + t * 66, 5 + t * 15, 0, 6.29);
    ctx.fill();
  }
  ctx.restore();
}

function lightDot(ctx, x, y, colour, r) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r * 2.6);
  g.addColorStop(0, colour + '1)');
  g.addColorStop(1, colour + '0)');
  ctx.fillStyle = g;
  ctx.fillRect(x - r * 2.6, y - r * 2.6, r * 5.2, r * 5.2);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(x, y, 2.6, 0, 6.29); ctx.fill();
}

// Cockpit view: glareshield, window pillars and the eight lit gauges. The
// panel is drawn in both views (smaller in chase) so instruments always show.
export function drawCockpitPanel(ctx, W, H, f, opts) {
  const panelH = opts.cockpit ? H * 0.32 : H * 0.165;
  const y0 = H - panelH;
  ctx.save();
  // Panel body with a curved glareshield lip.
  const grad = ctx.createLinearGradient(0, y0, 0, H);
  grad.addColorStop(0, '#2b3442'); grad.addColorStop(0.18, '#1b222e'); grad.addColorStop(1, '#10151f');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(0, H); ctx.lineTo(0, y0 + 26);
  ctx.quadraticCurveTo(W / 2, y0 - 30, W, y0 + 26);
  ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(140,170,205,0.35)';
  ctx.lineWidth = 2; ctx.stroke();
  // Warm panel floodlight wash.
  const wash = ctx.createRadialGradient(W / 2, y0 + panelH * 0.4, 40, W / 2, y0 + panelH * 0.4, W * 0.55);
  wash.addColorStop(0, 'rgba(255,190,110,0.13)');
  wash.addColorStop(1, 'rgba(255,190,110,0)');
  ctx.fillStyle = wash;
  ctx.fillRect(0, y0 - 30, W, panelH + 30);

  const cy = y0 + panelH * 0.54;
  const r = Math.min(panelH * 0.335, W / 19.4);
  const spacing = r * 2.28;
  const startX = W / 2 - spacing * 3.5;
  const hdgDeg = ((180 - f.heading * 180 / Math.PI) % 360 + 360) % 360;
  const gauges = [
    { label: 'ASI kt', value: f.speed * 1.944, min: 0, max: 200, ticks: 10 },
    { label: 'ALT m', value: Math.max(0, f.y), min: 0, max: 1500, ticks: 15 },
    { label: 'HDG', value: hdgDeg, min: 0, max: 360, ticks: 12, compass: true },
    { label: 'VSI m/s', value: f.vspeed, min: -15, max: 15, ticks: 6 },
    { label: 'RPM x100', value: 6 + f.throttle * 19, min: 0, max: 30, ticks: 10 },
    { label: 'FUEL', value: f.fuelCap ? f.fuel / f.fuelCap * 100 : 0, min: 0, max: 100, ticks: 5, warnBelow: 22 },
    { label: 'OIL °C', value: 62 + f.throttle * 34 + f.damage.engine * 0.3, min: 0, max: 140, ticks: 7 },
    { label: 'TURN', value: (f.rollVisual ?? f.roll) * 30, min: -45, max: 45, ticks: 6 },
  ];
  gauges.forEach((g, i) => drawGauge(ctx, startX + i * spacing, cy, r, g));
  drawAttitudeBall(ctx, W / 2, y0 + panelH * 0.16, panelH * 0.13, f);
  ctx.restore();
}

function drawGauge(ctx, cx, cy, r, g) {
  ctx.save();
  const face = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.35, r * 0.2, cx, cy, r);
  face.addColorStop(0, '#232e3d'); face.addColorStop(1, '#0c1119');
  ctx.fillStyle = face;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 6.29); ctx.fill();
  ctx.strokeStyle = 'rgba(170,200,230,0.75)';
  ctx.lineWidth = Math.max(1.6, r * 0.05); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,190,110,0.5)';
  ctx.lineWidth = Math.max(1, r * 0.025);
  ctx.beginPath(); ctx.arc(cx, cy, r * 0.9, 0, 6.29); ctx.stroke();

  const a0 = Math.PI * 0.75, a1 = Math.PI * 2.25;
  ctx.fillStyle = '#dbe7f4';
  ctx.font = `bold ${Math.max(8, r * 0.24)}px system-ui, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (let i = 0; i <= g.ticks; i++) {
    const a = a0 + (a1 - a0) * i / g.ticks;
    const major = i % Math.ceil(g.ticks / 5) === 0;
    ctx.strokeStyle = 'rgba(220,235,250,0.9)';
    ctx.lineWidth = major ? 2.4 : 1.2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r * 0.78, cy + Math.sin(a) * r * 0.78);
    ctx.lineTo(cx + Math.cos(a) * r * 0.92, cy + Math.sin(a) * r * 0.92);
    ctx.stroke();
    if (major && !g.compass) {
      const v = g.min + (g.max - g.min) * i / g.ticks;
      ctx.fillText(String(Math.round(v)), cx + Math.cos(a) * r * 0.6, cy + Math.sin(a) * r * 0.6);
    }
  }
  if (g.compass) {
    for (const [txt, deg] of [['N', 0], ['E', 90], ['S', 180], ['W', 270]]) {
      const a = a0 + (a1 - a0) * deg / 360;
      ctx.fillStyle = txt === 'N' ? '#ffd166' : '#dbe7f4';
      ctx.fillText(txt, cx + Math.cos(a) * r * 0.6, cy + Math.sin(a) * r * 0.6);
    }
  }
  const frac = Math.max(0, Math.min(1, (g.value - g.min) / (g.max - g.min)));
  const na = a0 + (a1 - a0) * frac;
  const warn = g.warnBelow !== undefined && g.value < g.warnBelow;
  ctx.strokeStyle = warn ? '#ff5a4e' : '#ffd166';
  ctx.lineWidth = Math.max(2, r * 0.07);
  ctx.beginPath();
  ctx.moveTo(cx - Math.cos(na) * r * 0.18, cy - Math.sin(na) * r * 0.18);
  ctx.lineTo(cx + Math.cos(na) * r * 0.82, cy + Math.sin(na) * r * 0.82);
  ctx.stroke();
  ctx.fillStyle = '#e8eef6';
  ctx.beginPath(); ctx.arc(cx, cy, r * 0.1, 0, 6.29); ctx.fill();
  ctx.fillStyle = warn ? '#ff8a7e' : '#9fc3e8';
  ctx.font = `bold ${Math.max(8, r * 0.26)}px system-ui, sans-serif`;
  ctx.fillText(g.label, cx, cy + r * 0.58);
  ctx.restore();
}

function drawAttitudeBall(ctx, cx, cy, r, f) {
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 6.29); ctx.clip();
  ctx.translate(cx, cy);
  ctx.rotate(-(f.rollVisual ?? f.roll));
  ctx.translate(0, f.pitch * r * 1.6);
  ctx.fillStyle = '#3d6ea5'; ctx.fillRect(-r * 1.6, -r * 1.8, r * 3.2, r * 1.8);
  ctx.fillStyle = '#6b4a2f'; ctx.fillRect(-r * 1.6, 0, r * 3.2, r * 1.8);
  ctx.fillStyle = '#ffffff'; ctx.fillRect(-r * 1.6, -1.2, r * 3.2, 2.4);
  ctx.restore();
  ctx.strokeStyle = 'rgba(170,200,230,0.8)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 6.29); ctx.stroke();
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.62, cy); ctx.lineTo(cx - r * 0.18, cy); ctx.lineTo(cx, cy + r * 0.16);
  ctx.lineTo(cx + r * 0.18, cy); ctx.lineTo(cx + r * 0.62, cy);
  ctx.stroke();
}
