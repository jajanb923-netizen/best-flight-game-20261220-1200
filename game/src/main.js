// main.js — Aurora Fjord Rescue: 12 sorties, 4 airframes, 18 refits, 3 storm
// fronts. Hangar → sortie (rings, flare rescue, crate drops, storm decision,
// PAPI ice landing) → graded score card → career log, medals and refits.
// Screenshot presets (?shot=cover|storm|landing|aurora) stage real game state
// so every screenshot is an unedited render of this code.

import { buildRingCourse, buildFlareSite, fjordCentreX, RUNWAYS } from './world-fjord.js';
import { AIRFRAMES, SORTIES, REFITS, loadCareer, saveCareer, awardMedals, logSortie } from './missions-career.js';
import { newFlight, stepFlight, gradeLanding, damageTotal, hurt } from './flight-physics.js';
import { LIGHTS, drawSky, drawPrecipitation, drawFjordMist } from './render-sky-aurora.js';
import { makeCamera, drawTerrain, drawRings, drawFlare } from './render-terrain-water.js';
import { drawAircraftChase, drawCockpitPanel } from './render-aircraft-cockpit.js';
import { drawHud, drawHangar, drawRefitShop, drawScoreCard, drawToast, nearestRunway } from './hud-instruments.js';
import { createInput, CONTROL_HELP } from './input-controls.js';
import { createAudio } from './audio-procedural.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const input = createInput(canvas);
const audio = createAudio();
const params = new URLSearchParams(location.search);

const state = {
  mode: 'hangar', sortieIndex: 4, refitIndex: 0,
  airframe: AIRFRAMES[1], career: loadCareer(),
  flight: null, rings: [], nextRing: 0, flare: null, crates: 0,
  score: 0, objective: '', target: null, decision: '', stormCell: null,
  cockpit: false, paused: false, toast: '', toastT: 0, result: null,
  phase: 'rings', time: 0, cam: null, decided: false, diverted: false,
};
if (!state.career.ownedAirframes.includes(state.airframe.id)) state.airframe = AIRFRAMES[0];

Object.defineProperty(state, 'sortie', { get: () => SORTIES[state.sortieIndex] });

function startSortie(index) {
  state.sortieIndex = index;
  const s = state.sortie;
  state.flight = newFlight(state.airframe, s, state.career.ownedRefits);
  state.flight.x = fjordCentreX(1500);
  state.rings = buildRingCourse(index * 17 + 3, s.rings, 620, 880);
  const lastZ = 620 - s.rings * 880;
  state.flare = (s.goal === 'rescue' || s.goal === 'grand' || s.goal === 'storm')
    ? buildFlareSite(index * 7 + 1, lastZ - 500) : null;
  state.crates = s.goal === 'drop' ? 3 : 1;
  state.nextRing = 0;
  state.phase = 'rings';
  state.score = 0;
  state.decided = s.goal !== 'storm';
  state.diverted = false;
  state.decision = '';
  state.stormCell = s.light === 'storm' ? { x: fjordCentreX(-2600), z: -2600 } : null;
  state.cockpit = false;
  state.paused = false;
  state.result = null;
  state.mode = 'flying';
  updateObjective();
  toast(`${s.name} — ${s.brief}`);
  audio.start(); audio.radio();
  announce(`${s.name}. ${s.brief}`);
}

function updateObjective() {
  const s = state.sortie;
  if (state.phase === 'rings') {
    state.objective = `Thread ring ${state.nextRing + 1} of ${state.rings.length} up the fjord.`;
    const ring = state.rings[state.nextRing];
    state.target = ring ? { x: ring.x, y: ring.y, z: ring.z, label: `RING ${state.nextRing + 1}` } : null;
  } else if (state.phase === 'rescue') {
    state.objective = state.flare && !state.flare.rescued
      ? 'Spot the red flare. SPACE drops the rescue sled over it.'
      : 'Casualty aboard. Bring her home to the ice runway.';
    state.target = state.flare && !state.flare.rescued
      ? { x: state.flare.x, y: 60, z: state.flare.z, label: 'FLARE' } : homeTarget();
  } else if (state.phase === 'drop') {
    state.objective = `Drop ${state.crates} crate${state.crates === 1 ? '' : 's'} on the village beacon (SPACE), then land.`;
    const ring = state.rings[state.rings.length - 1];
    state.target = { x: ring.x, y: 40, z: ring.z - 700, label: 'DROP ZONE' };
  } else {
    state.objective = 'Land on the ploughed ice runway. PAPI: two white, two red.';
    state.target = homeTarget();
  }
}
function homeTarget() {
  const r = RUNWAYS[0];
  return { x: r.x, y: 30, z: r.z, label: r.name.toUpperCase() };
}
function toast(msg) { state.toast = msg; state.toastT = 4.2; }
function announce(msg) { if (statusEl) statusEl.textContent = msg; }

function finishSortie(crashed) {
  const f = state.flight, s = state.sortie, c = state.career;
  const runway = nearestRunway(f);
  const landing = crashed ? { score: 0, grade: '—' } : gradeLanding(f, runway);
  const ringsDone = state.rings.filter((r) => r.taken).length;
  const rescued = state.flare && state.flare.rescued;
  let pay = crashed ? 0 : Math.round(s.pay * (0.35 + 0.65 * ringsDone / Math.max(1, state.rings.length)));
  if (rescued) pay += Math.round(240 * (c.ownedRefits.includes('radio') ? 1.25 : 1));
  if (state.diverted) pay = Math.round(pay * 0.55);
  if (!crashed && f.fuel / f.fuelCap > 0.3) { pay += 90; c.frugal += 1; }
  if (c.ownedRefits.includes('paint') && !crashed) state.score += 150;
  state.score += landing.score + pay;
  c.credits += pay;
  c.sortiesDone += crashed ? 0 : 1;
  c.rings += ringsDone;
  if (rescued) c.rescues += 1;
  if (s.light === 'storm' && !crashed && !state.diverted) c.storms += 1;
  if (s.light === 'night' && !crashed) c.nightSorties += 1;
  c.bestLanding = Math.max(c.bestLanding, landing.score);
  c.bestScore = Math.max(c.bestScore, state.score);
  const medals = awardMedals(c);
  logSortie(c, `${s.name}: ${crashed ? 'crashed' : `grade ${landing.grade} (${landing.score})`}, +${pay} cr`);
  saveCareer(c);
  state.result = {
    title: crashed ? 'DOWN IN THE FJORD' : `LANDING GRADE ${landing.grade}`,
    colour: crashed ? '#ff8a7e' : landing.grade === 'S' ? '#ffd166' : '#7dffb8',
    medal: medals[0] || '',
    lines: [
      ['Rings threaded', `${ringsDone}/${state.rings.length}`],
      ['Rescue', rescued ? 'casualty aboard' : state.flare ? 'not reached' : '—'],
      ['Landing score', crashed ? '—' : `${landing.score} / 1000`],
      ['Fuel remaining', `${Math.round(f.fuel / f.fuelCap * 100)}%`],
      ['Damage', `${damageTotal(f)}%`],
      ['Pay', `${pay} credits`],
      ['Sortie score', state.score.toLocaleString('en-US')],
    ],
  };
  state.mode = 'done';
  if (medals.length) audio.medal();
  announce(state.result.title);
}

function updateFlight(dt) {
  const f = state.flight, s = state.sortie;
  if (input.take('KeyC')) state.cockpit = !state.cockpit;
  if (input.take('KeyP')) state.paused = !state.paused;
  if (input.take('KeyM')) toast(audio.toggleMute() ? 'Sound off' : 'Sound on');
  if (input.take('KeyR')) { startSortie(state.sortieIndex); return; }
  if (input.take('Escape')) { state.mode = 'hangar'; return; }
  if (state.paused) return;

  // The storm-front decision: push through for full pay and icing/gusts,
  // or divert home safe for 55% — asked once, mid-sortie, on the radio.
  if (!state.decided && state.nextRing >= 3) {
    state.decision = 'STORM FRONT AHEAD — Y push through · N divert home';
    if (input.take('KeyY')) {
      state.decided = true; state.decision = 'Pushing through the front.';
      state.score += 300; audio.radio(); toast('Pushing through — watch icing and gusts');
    } else if (input.take('KeyN')) {
      state.decided = true; state.diverted = true; state.phase = 'land';
      state.decision = 'Diverting home. Safe call, 55% pay.';
      updateObjective(); audio.radio();
    }
  }

  const axes = input.axes();
  const events = stepFlight(f, axes, dt);
  for (const e of events) {
    if (e === 'stall' && Math.random() < 0.3) audio.stall();
    if (e === 'scrape') { audio.scrape(); toast('Skis scraped — hull damage'); }
    if (e === 'flameout') toast('FLAMEOUT — glide to the ice');
    if (e === 'touchdown') { audio.touchdown(); finishSortie(false); return; }
    if (e === 'crash') { audio.crash(); finishSortie(true); return; }
  }
  audio.update(f.throttle, f.speed, true);

  // Ring gates, in order.
  if (state.phase === 'rings') {
    const ring = state.rings[state.nextRing];
    if (ring) {
      const d = Math.hypot(f.x - ring.x, f.z - ring.z);
      if (d < ring.r + 26 && Math.abs(f.y - ring.y) < 78) {
        ring.taken = true;
        state.nextRing += 1;
        state.score += 260;
        audio.ring();
        toast(`Ring ${state.nextRing}/${state.rings.length} — +260`);
        if (state.nextRing >= state.rings.length) {
          state.phase = state.flare ? 'rescue' : s.goal === 'drop' ? 'drop' : 'land';
          if (state.phase === 'land') toast('Course complete — land on the ice');
        }
        updateObjective();
      }
    }
  }

  // Rescue sled / crate drops.
  if ((input.take('Space') || input.take('MouseDrop')) && state.crates > 0) {
    state.crates -= 1;
    audio.drop();
    if (state.phase === 'rescue' && state.flare && !state.flare.rescued) {
      const d = Math.hypot(f.x - state.flare.x, f.z - state.flare.z);
      if (d < 300 && f.y < 360) {
        state.flare.rescued = true;
        state.score += 900;
        audio.rescue();
        toast('RESCUE SLED AWAY — casualty secured +900');
        state.phase = 'land';
      } else toast('Sled dropped wide of the flare');
      updateObjective();
    } else if (state.phase === 'drop') {
      const t = state.target;
      const d = Math.hypot(f.x - t.x, f.z - t.z);
      if (d < 320) { state.score += 420; toast('Crate on the beacon +420'); }
      else toast('Crate drifted off the beacon');
      if (state.crates <= 0) { state.phase = 'land'; updateObjective(); }
    } else toast('Dropped');
  }
  if (state.toastT > 0) state.toastT -= dt;
}

function updateHangar() {
  if (input.take('ArrowDown')) state.sortieIndex = Math.min(SORTIES.length - 1, state.sortieIndex + 1);
  if (input.take('ArrowUp')) state.sortieIndex = Math.max(0, state.sortieIndex - 1);
  for (let i = 0; i < AIRFRAMES.length; i++) {
    if (input.take(`Digit${i + 1}`)) {
      const a = AIRFRAMES[i], c = state.career;
      if (c.ownedAirframes.includes(a.id)) state.airframe = a;
      else if (c.credits >= a.price) {
        c.credits -= a.price; c.ownedAirframes.push(a.id); state.airframe = a;
        saveCareer(c); toast(`${a.name} bought`);
      } else toast(`Need ${a.price} credits for the ${a.name}`);
    }
  }
  if (input.take('KeyB')) state.mode = 'shop';
  if (input.take('Enter')) startSortie(state.sortieIndex);
  if (state.toastT > 0) state.toastT -= 1 / 60;
}

function updateShop() {
  if (input.take('ArrowDown')) state.refitIndex = Math.min(REFITS.length - 1, state.refitIndex + 1);
  if (input.take('ArrowUp')) state.refitIndex = Math.max(0, state.refitIndex - 1);
  if (input.take('Enter')) {
    const r = REFITS[state.refitIndex], c = state.career;
    if (c.ownedRefits.includes(r.id)) toast(`${r.name} already fitted`);
    else if (c.credits >= r.price) {
      c.credits -= r.price; c.ownedRefits.push(r.id); saveCareer(c);
      toast(`${r.name} fitted`);
    } else toast(`Need ${r.price} credits`);
  }
  if (input.take('Escape') || input.take('KeyB')) state.mode = 'hangar';
  if (state.toastT > 0) state.toastT -= 1 / 60;
}

function render() {
  const W = canvas.width, H = canvas.height;
  const s = state.sortie;
  const light = LIGHTS[s.light];
  const f = state.flight;
  drawSky(ctx, W, H, light, f ? f.heading : Math.PI, state.time, s.light === 'storm');
  if (f) {
    state.cam = makeCamera(f, W, H, state.cockpit && state.mode === 'flying');
    drawTerrain(ctx, W, H, state.cam, f, light, state.time);
    drawRings(ctx, state.cam, state.rings, state.nextRing, state.time);
    drawFlare(ctx, state.cam, state.flare, state.time);
    drawFjordMist(ctx, W, H, state.time, light);
    if (s.light === 'storm') drawPrecipitation(ctx, W, H, state.time, s.wind, 1);
    if (state.mode === 'flying' || state.mode === 'done') {
      if (!state.cockpit) drawAircraftChase(ctx, W, H, f, state.time);
      drawCockpitPanel(ctx, W, H, f, { cockpit: state.cockpit });
      drawHud(ctx, W, H, state);
      if (state.paused) drawToast(ctx, W, H, 'PAUSED — P to resume', 1);
      else drawToast(ctx, W, H, state.toast, Math.min(1, state.toastT));
    }
  }
  if (state.mode === 'hangar') drawHangar(ctx, W, H, state, SORTIES, AIRFRAMES, CONTROL_HELP);
  if (state.mode === 'shop') drawRefitShop(ctx, W, H, state, REFITS);
  if (state.mode === 'done' && state.result) drawScoreCard(ctx, W, H, state, state.result);
}

// Screenshot staging: real state, posed mid-sortie. Cover = dusk aurora,
// big aircraft, ring ahead, ice runway and village lights below, full HUD.
function stageShot(name) {
  const setups = {
    cover: { sortie: 6, cockpit: false, y: 218, z: 1380, speed: 57, throttle: 0.82, roll: -0.14, score: 3420, ringsDone: 3, fuel: 0.68 },
    storm: { sortie: 8, cockpit: true, y: 310, z: -1500, speed: 63, throttle: 0.9, roll: 0.22, score: 5180, ringsDone: 5, fuel: 0.52 },
    landing: { sortie: 5, cockpit: false, y: 44, z: 1180, speed: 36, throttle: 0.34, roll: 0.1, score: 2890, ringsDone: 3, fuel: 0.44 },
    aurora: { sortie: 11, cockpit: true, y: 285, z: -4200, speed: 59, throttle: 0.78, roll: -0.08, score: 7640, ringsDone: 7, fuel: 0.58 },
  };
  const cfg = setups[name] || setups.cover;
  state.airframe = AIRFRAMES[1];
  startSortie(cfg.sortie);
  const f = state.flight;
  f.z = cfg.z; f.y = cfg.y; f.x = fjordCentreX(cfg.z) + 30;
  f.heading = Math.PI; f.speed = cfg.speed; f.throttle = cfg.throttle;
  f.roll = cfg.roll; f.rollVisual = cfg.roll; f.pitch = name === 'landing' ? -0.06 : 0.03;
  f.fuel = f.fuelCap * cfg.fuel;
  f.damage = { engine: 6, wing: 11, skis: 4, avionics: 0, hull: 9 };
  if (name === 'storm') f.icing = 0.42;
  state.cockpit = cfg.cockpit;
  state.score = cfg.score;
  state.time = 14.6;
  // Pose the next ring big and ahead, the rest trailing up the fjord.
  state.rings.forEach((ring, i) => {
    ring.taken = i < cfg.ringsDone;
    const ahead = 400 + (i - cfg.ringsDone) * 760;
    ring.z = f.z - ahead;
    ring.x = i === cfg.ringsDone ? f.x - 55 : fjordCentreX(ring.z) + (i % 2 ? -120 : 90);
    ring.y = f.y + (i === cfg.ringsDone ? 58 : (i % 3 - 1) * 70);
    ring.r = 48;
  });
  state.nextRing = cfg.ringsDone;
  state.phase = cfg.ringsDone >= state.rings.length ? 'land' : 'rings';
  if (state.flare) { state.flare.z = f.z - 2100; state.flare.x = fjordCentreX(state.flare.z) + 150; }
  state.decision = name === 'storm' ? 'STORM FRONT AHEAD — Y push through · N divert home' : '';
  state.toast = '';
  state.toastT = 0;
  updateObjective();
  state.mode = 'flying';
}

function resize() {
  canvas.width = Math.min(1600, window.innerWidth);
  canvas.height = Math.min(1000, window.innerHeight);
}
window.addEventListener('resize', resize);
resize();

const shot = params.get('shot');
if (shot) {
  canvas.width = 1280; canvas.height = 720;
  stageShot(shot);
  render();
  document.title = `shot-${shot}-ready`;
} else {
  // Hangar backdrop: a parked dawn flight state so the fjord shows behind it.
  startSortie(4);
  state.mode = 'hangar';
  state.flight.y = 300; state.flight.z = 900;
  let last = performance.now();
  const frame = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    state.time += dt;
    if (state.mode === 'flying') updateFlight(dt);
    else if (state.mode === 'hangar') updateHangar();
    else if (state.mode === 'shop') updateShop();
    else if (state.mode === 'done') {
      if (input.take('Enter')) state.mode = 'hangar';
      if (input.take('KeyR')) startSortie(state.sortieIndex);
    }
    input.clearPressed();
    render();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
