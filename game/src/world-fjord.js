// world-fjord.js — the Nordlys fjord: a winding water channel between snow peaks,
// four lit villages, three ice runways, rescue flare sites and the ring courses.
// Everything is a deterministic function of position, so the fjord is identical
// on every load and every screenshot is a real render of the same world.

// Small deterministic hash noise, no Math.random anywhere in the world build.
export function hashNoise(x, z) {
  let n = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return n - Math.floor(n);
}
function smoothNoise(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z);
  const xf = x - xi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  const a = hashNoise(xi, zi), b = hashNoise(xi + 1, zi);
  const c = hashNoise(xi, zi + 1), d = hashNoise(xi + 1, zi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export function fbm(x, z) {
  return smoothNoise(x, z) * 0.55 + smoothNoise(x * 2.13 + 7, z * 2.13 + 3) * 0.3
    + smoothNoise(x * 4.7 + 13, z * 4.7 + 9) * 0.15;
}

// The fjord centreline meanders east-west as it runs north (negative z is north).
export function fjordCentreX(z) {
  return Math.sin(z * 0.00042) * 620 + Math.sin(z * 0.00113 + 1.7) * 240;
}
export function fjordHalfWidth(z) {
  return 300 + Math.sin(z * 0.00071 + 0.6) * 90;
}

// Terrain height in metres. Water sits at y=0 inside the channel; the walls
// climb to 700-1100 m snow peaks, with pine shelves and rock bands between.
export function terrainHeight(x, z) {
  const d = Math.abs(x - fjordCentreX(z));
  const half = fjordHalfWidth(z);
  if (d < half * 0.82) return -14 + fbm(x * 0.004, z * 0.004) * 6; // fjord bed
  const t = (d - half * 0.82) / 1500;
  const wall = Math.pow(Math.min(t, 1.6), 1.55) * 640;
  const ridge = fbm(x * 0.0016 + 4, z * 0.0016) * 270 * Math.min(t * 1.6, 1);
  const detail = fbm(x * 0.012, z * 0.012) * 26 * Math.min(t * 3, 1);
  let h = wall + ridge + detail - 6;
  // Flatten shelves where the villages and ice runways sit.
  for (const site of FLAT_SITES) {
    const dx = x - site.x, dz = z - site.z;
    const dist = Math.hypot(dx, dz);
    if (dist < site.r) {
      const k = Math.max(0, (dist - site.r * 0.45) / (site.r * 0.55));
      h = site.h + (h - site.h) * k * k;
    }
  }
  return h;
}

// Villages with warm windows, a church spire and a harbour — the lights the
// pilot navigates by at night. Runways are ploughed ice strips on the water.
export const VILLAGES = [
  { name: 'Nordlys Havn', z: 0, side: 1, houses: 46 },
  { name: 'Isbrevik', z: -3400, side: -1, houses: 34 },
  { name: 'Fjellheim', z: -6900, side: 1, houses: 28 },
  { name: 'Aurora Lodge', z: -10400, side: -1, houses: 18 },
];
export const RUNWAYS = [
  { name: 'Nordlys Ice 18/36', z: 420, heading: 0, length: 980 },
  { name: 'Isbrevik Ice 17/35', z: -3050, heading: 0.12, length: 860 },
  { name: 'Fjellheim Ice 19/01', z: -6550, heading: -0.1, length: 780 },
];
for (const v of VILLAGES) {
  v.x = fjordCentreX(v.z) + v.side * (fjordHalfWidth(v.z) + 130);
  v.y = Math.max(6, terrainHeightRaw(v.x, v.z));
}
for (const r of RUNWAYS) { r.x = fjordCentreX(r.z); r.y = 1.2; }
function terrainHeightRaw(x, z) {
  const d = Math.abs(x - fjordCentreX(z));
  const t = Math.max(0, (d - fjordHalfWidth(z) * 0.82) / 1500);
  return Math.pow(Math.min(t, 1.6), 1.55) * 640 + fbm(x * 0.0016 + 4, z * 0.0016) * 140;
}
export const FLAT_SITES = [
  ...VILLAGES.map((v) => ({ x: v.x, z: v.z, r: 420, h: Math.max(7, v.y) })),
  ...RUNWAYS.map((r) => ({ x: r.x, z: r.z, r: 620, h: 0.5 })),
];

// House positions per village, generated once from the hash so windows and
// chimneys never move between frames.
export const HOUSES = [];
for (const v of VILLAGES) {
  for (let i = 0; i < v.houses; i++) {
    const a = hashNoise(i * 3.1, v.z) * Math.PI * 2;
    const rad = 40 + hashNoise(i * 7.7, v.z + 1) * 300;
    const x = v.x + Math.cos(a) * rad * 0.8;
    const z = v.z + Math.sin(a) * rad;
    HOUSES.push({
      x, z, y: Math.max(4, terrainHeight(x, z)),
      w: 14 + hashNoise(i, 5) * 16, h: 10 + hashNoise(i, 9) * 14,
      warm: 0.55 + hashNoise(i, 13) * 0.45, village: v.name,
    });
  }
}

// Pine forest points on the lower shelves; drawn as dark cones with snow caps.
export const PINES = [];
for (let i = 0; i < 900; i++) {
  const z = 1600 - hashNoise(i, 21) * 15000;
  const side = hashNoise(i, 22) > 0.5 ? 1 : -1;
  const x = fjordCentreX(z) + side * (fjordHalfWidth(z) + 60 + hashNoise(i, 23) * 780);
  const y = terrainHeight(x, z);
  if (y > 8 && y < 330) PINES.push({ x, y, z, s: 0.7 + hashNoise(i, 24) * 0.9 });
}

// A ring course up the fjord: sequential gates the rescue pilot threads to
// reach a casualty, each ring offset from the centreline and at a set height.
export function buildRingCourse(seed, count, startZ, spacing) {
  const rings = [];
  for (let i = 0; i < count; i++) {
    const z = startZ - i * spacing;
    const off = (hashNoise(seed + i * 3, 31) - 0.5) * 520;
    rings.push({
      x: fjordCentreX(z) + off, z,
      y: 130 + hashNoise(seed + i * 5, 32) * 260,
      r: 46 - Math.min(i, 6) * 2.2, taken: false,
    });
  }
  return rings;
}

// Rescue flare sites: a stranded skier, a fishing boat, a crashed snowmobile —
// marked by a red flare column and a smoke plume the pilot must spot.
export function buildFlareSite(seed, z) {
  const side = hashNoise(seed, 41) > 0.5 ? 1 : -1;
  const x = fjordCentreX(z) + side * (fjordHalfWidth(z) * 0.55);
  return { x, z, y: 2, rescued: false, pulse: hashNoise(seed, 42) * 6.28 };
}

// Surface colour by height, slope and the sortie's light. Snow, rock, pine
// shelf, shore ice and open water each read at a glance from the cockpit.
export function surfaceColour(h, slope, light) {
  let r, g, b;
  if (h < 1.5) { r = 16; g = 42; b = 66; }                    // fjord water
  else if (h < 9) { r = 196; g = 216; b = 228; }              // shore ice
  else if (h < 200) { r = 36; g = 78; b = 70; }               // pine shelf
  else if (h < 320) { r = 96; g = 104; b = 118; }              // rock band
  else { r = 238; g = 246; b = 252; }                         // snow peak
  const shade = Math.max(0.35, Math.min(1.25, 1.06 - slope * 0.55));
  const warm = light.warm, dim = light.dim;
  return `rgb(${Math.min(255, r * shade * dim + warm * 26) | 0},${Math.min(255, g * shade * dim + warm * 12) | 0},${Math.min(255, b * shade * dim + warm * 2) | 0})`;
}
