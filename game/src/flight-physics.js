// flight-physics.js — throttle/turn discipline: lift, stall buffet, crosswind
// crab, storm gusts, icing, fuel burn, five damageable subsystems and the
// PAPI landing judge that grades every touchdown S/A/B/C/D.

import { terrainHeight } from './world-fjord.js';

export function newFlight(airframe, sortie, refits) {
  const has = (id) => refits.includes(id);
  const fuelCap = airframe.fuel * (has('tank1') ? 1.35 : 1) * (has('tank2') ? 1.2 : 1);
  return {
    x: 0, y: 260, z: 1500, heading: Math.PI, pitch: 0, roll: 0,
    speed: 46, vspeed: 0, throttle: 0.72,
    fuel: fuelCap * sortie.fuelPct, fuelCap,
    damage: { engine: 0, wing: 0, skis: 0, avionics: 0, hull: 0 },
    icing: 0, stallWarn: 0, landed: false, crashed: false,
    airframe, refits, wind: sortie.wind, gust: sortie.gust,
    storm: sortie.light === 'storm', time: 0,
  };
}

export function stallSpeed(f) {
  let s = f.airframe.stall;
  if (f.refits.includes('flaps')) s *= 0.85;
  s *= 1 + f.icing * 0.35 + f.damage.wing * 0.004;
  return s / Math.sqrt(Math.max(0.35, Math.cos(f.roll)));
}

// One physics step. Input: pitchInput/rollInput in -1..1, throttleDelta.
// Returns event strings ('stall', 'terrain', 'touchdown') for audio/HUD.
export function stepFlight(f, input, dt) {
  const events = [];
  if (f.landed || f.crashed) return events;
  f.time += dt;
  const has = (id) => f.refits.includes(id);
  const engineHealth = 1 - f.damage.engine / 140;
  const icingLoss = has('engine2') ? 0 : f.icing * (has('deice') ? 0.18 : 0.38);

  f.throttle = Math.max(0, Math.min(1, f.throttle + input.throttleDelta * dt * 0.55));
  const thrust = f.throttle * (has('prop') ? 1.08 : 1) * engineHealth * (1 - icingLoss);
  const drag = 0.16 + Math.abs(f.roll) * 0.1 + (input.flaps ? 0.1 : 0);
  const targetSpeed = f.airframe.topSpeed * (has('skis2') ? 1.06 : 1) * Math.sqrt(Math.max(thrust, 0.02));
  f.speed += ((targetSpeed - f.speed) * 0.35 - Math.sin(f.pitch) * 9.8 * 0.55 - drag * 2.2) * dt;
  f.speed = Math.max(8, Math.min(f.airframe.topSpeed * 1.22, f.speed));

  const authority = Math.min(1, f.speed / (f.airframe.stall * 1.7)) * f.airframe.agility;
  f.roll += (input.rollInput * 0.95 * authority - f.roll) * Math.min(1, dt * 3.2);
  f.pitch += (input.pitchInput * 0.42 * authority - f.pitch) * Math.min(1, dt * 2.4);
  f.heading += Math.tan(f.roll) * 9.8 / Math.max(f.speed, 16) * dt * 0.92;

  // Lift vs gravity, with the stall dropping the nose and shaking the frame.
  const stall = stallSpeed(f);
  const liftRatio = Math.min(1.25, (f.speed / stall) ** 2 * 0.62);
  const climbCap = f.airframe.climb * (has('engine1') ? 1.12 : 1) * engineHealth;
  let vs = Math.sin(f.pitch) * f.speed * 0.82 + (liftRatio - 0.72) * climbCap;
  if (f.speed < stall) {
    f.stallWarn = Math.min(1, f.stallWarn + dt * 3);
    vs -= (stall - f.speed) * 0.85;
    if (f.stallWarn > 0.4) events.push('stall');
  } else f.stallWarn = Math.max(0, f.stallWarn - dt * 2);
  f.vspeed += (vs - f.vspeed) * Math.min(1, dt * 2.6);

  // Crosswind pushes the ground track sideways; gusts roll the wings.
  const gustPhase = Math.sin(f.time * 1.7) + Math.sin(f.time * 2.9 + 1.3) * 0.6;
  const gustRoll = gustPhase * f.gust * 0.14;
  const windX = f.wind * (0.7 + gustPhase * 0.22 * f.gust);
  f.x += (Math.sin(f.heading) * f.speed + windX) * dt;
  f.z += Math.cos(f.heading) * f.speed * dt;
  f.y += f.vspeed * dt;
  f.rollVisual = f.roll + gustRoll;

  // Fuel burn and storm icing: the two clocks every sortie races.
  const burn = (0.55 + f.throttle * 2.5) * dt;
  f.fuel = Math.max(0, f.fuel - burn);
  if (f.fuel <= 0) { f.throttle = 0; events.push('flameout'); }
  if (f.storm && f.y > 180) f.icing = Math.min(1, f.icing + dt * 0.012);
  else f.icing = Math.max(0, f.icing - dt * 0.02);

  // Terrain contact: a gentle ski touchdown on ice/water is a landing,
  // anything steep, fast or into a mountainside is damage or a crash.
  const ground = Math.max(terrainHeight(f.x, f.z), 0);
  if (f.y <= ground + 3) {
    const sink = -f.vspeed;
    const onIce = ground < 6;
    if (onIce && sink < 7.5 && Math.abs(f.roll) < 0.5 && f.speed < f.airframe.topSpeed * 0.92) {
      f.y = ground + 3;
      f.landed = true;
      f.touchdown = { sink, speed: f.speed, roll: f.roll, heading: f.heading };
      events.push('touchdown');
    } else if (sink < 4 && f.speed < 34 && ground < 60) {
      f.y = ground + 3; f.speed *= 0.6; f.vspeed = Math.abs(f.vspeed) * 0.3;
      hurt(f, 'skis', 9); hurt(f, 'hull', 6);
      events.push('scrape');
    } else {
      f.crashed = true;
      hurt(f, 'hull', 70); hurt(f, 'wing', 45); hurt(f, 'engine', 40);
      events.push('crash');
    }
  }
  if (f.y > 1500) { f.y = 1500; f.vspeed = Math.min(f.vspeed, 0); }
  return events;
}

export function hurt(f, part, amount) {
  f.damage[part] = Math.min(100, f.damage[part] + amount);
}
export function damageTotal(f) {
  const d = f.damage;
  return Math.round((d.engine + d.wing + d.skis + d.avionics + d.hull) / 5);
}

// PAPI grade: sink rate, speed discipline, wings level and centreline offset
// against the nearest ice runway. 1000 is a greased S landing.
export function gradeLanding(f, runway) {
  const t = f.touchdown || { sink: 9, speed: f.speed, roll: f.roll, heading: f.heading };
  let score = 1000;
  score -= Math.max(0, t.sink - 1.2) * 95;
  score -= Math.max(0, t.speed - 34) * 9;
  score -= Math.abs(t.roll) * 420;
  if (runway) {
    const lateral = Math.abs(f.x - runway.x);
    score -= Math.max(0, lateral - 26) * 1.6;
    let dh = Math.abs(((t.heading - runway.heading) % (Math.PI * 2) + Math.PI * 3) % (Math.PI * 2) - Math.PI);
    score -= Math.max(0, dh - 0.08) * 520;
  }
  score -= damageTotal(f) * 2.4;
  score = Math.max(0, Math.round(score));
  const grade = score >= 920 ? 'S' : score >= 800 ? 'A' : score >= 620 ? 'B' : score >= 420 ? 'C' : 'D';
  return { score, grade };
}

// PAPI light state for the approach: two white two red is on glidepath.
export function papiState(f, runway) {
  if (!runway) return 2;
  const dist = Math.hypot(f.x - runway.x, f.z - runway.z);
  const ideal = Math.max(6, dist * 0.052);
  const err = (f.y - ideal) / Math.max(18, dist * 0.03);
  if (err > 1.4) return 4;
  if (err > 0.45) return 3;
  if (err > -0.45) return 2;
  if (err > -1.4) return 1;
  return 0;
}
