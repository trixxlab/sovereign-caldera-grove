/*
 * Grove World — "Sovereign Caldera Island" (400x400 m)
 * High-resolution procedural volcanic archipelago heightfield with:
 *   - Twin alpine caldera peaks (~55 m) & crater lake (26.5 m)
 *   - Carved river canyon & 25 m multi-tier cascading waterfall
 *   - Terraced hilltop citadel promontory & carved harbor seawall quays
 *   - 5x5 = 25 multi-LOD terrain super-tiles (80x80 m each) with vertical skirt edges (0 seams)
 * Built cleanly on Grove's deterministic hashing primitives.
 */
import * as THREE from './fieldwork/world/vendor/three.module.min.js';
import { hashCell } from './fieldwork/grove/world.js';

export const WORLD_SIZE = 400;
export const HALF_WORLD = WORLD_SIZE / 2; // 200 m
export const WATER_LEVEL = 0.0;
export const CRATER_LAKE_LEVEL = 26.2;
export const GRID_RES = 513; // 512x512 cells -> 0.78125 m sample spacing

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const smoothstep = (e0, e1, x) => {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};
const lerp = (a, b, t) => a + (b - a) * t;

// Fast deterministic 2D value noise using Grove's hashCell
function valNoise(x, z, seed) {
  const ix = Math.floor(x), iz = Math.floor(z);
  const fx = x - ix, fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hashCell(ix, iz, seed, 11);
  const b = hashCell(ix + 1, iz, seed, 11);
  const c = hashCell(ix, iz + 1, seed, 11);
  const d = hashCell(ix + 1, iz + 1, seed, 11);
  return lerp(lerp(a, b, ux), lerp(c, d, ux), uz);
}

function fbm(x, z, seed, octaves = 5) {
  let v = 0, amp = 0.5, freq = 1.0, norm = 0;
  for (let i = 0; i < octaves; i++) {
    v += amp * valNoise(x * freq, z * freq, seed + i * 37);
    norm += amp;
    amp *= 0.5;
    freq *= 2.03;
  }
  return v / norm;
}

// Sharp ridged multifractal noise for dramatic volcanic alpine ridges
function ridgedFbm(x, z, seed, octaves = 5) {
  let v = 0, amp = 0.55, freq = 1.0, weight = 1.0, norm = 0;
  for (let i = 0; i < octaves; i++) {
    let n = valNoise(x * freq, z * freq, seed + i * 53);
    n = 1.0 - Math.abs(n * 2.0 - 1.0);
    n = n * n * weight;
    weight = clamp(n * 1.85, 0.25, 1.0);
    v += n * amp;
    norm += amp;
    amp *= 0.48;
    freq *= 2.07;
  }
  return v / norm;
}

// Key geographic anchors (shared with landmarks & cameras)
export const ANCHORS = Object.freeze({
  westPeak:      { x: -56, z: -92 },
  eastPeak:      { x:  48, z: -98 },
  northRidge:    { x:  -4, z: -124 },
  craterLake:    { x:  -2, z: -68, r: 22, level: CRATER_LAKE_LEVEL },
  waterfallTop:  { x:  -2, z: -42 },
  waterfallBase: { x:  -2, z: -16 },
  aqueduct:      { x:  -2, z:  -4 },
  bridge:        { x:   0, z:  34 },
  citadel:       { x:  52, z: -22, r: 20, level: 26.0 },
  harborWest:    { x: -34, z:  46, level: 2.35 },
  harborEast:    { x:  36, z:  48, level: 2.35 },
  lighthouse:    { x: -96, z:  76, level: 13.5 }
});

// River centerline X for a given Z from crater outlet (-46) to bay mouth (+52)
export function riverCenterX(z) {
  const t = clamp((z + 46) / 98, 0, 1);
  return -2.0 + Math.sin(t * Math.PI * 1.65) * 7.5 * smoothstep(0.15, 0.85, t);
}

// Evaluate raw terrain height & river mask at any world (x, z)
function evaluateRaw(x, z, seed = 409) {
  // Domain warp for organic island coastline
  const wx = x + (fbm(x * 0.011 + 13.1, z * 0.011 - 7.4, seed + 1, 3) - 0.5) * 34;
  const wz = z + (fbm(x * 0.011 - 5.2, z * 0.011 + 19.3, seed + 2, 3) - 0.5) * 34;

  // Main island silhouette: horseshoe/crescent opening to the southern harbor bay
  const rMain = Math.hypot(wx * 0.94, (wz + 12) * 1.02);
  let islandMask = 1.0 - smoothstep(115, 178, rMain);

  // Eastern & western coastal peninsulas embracing the harbor fjord
  const rEastPen = Math.hypot((wx - 72) * 0.9, (wz - 48) * 0.85);
  const rWestPen = Math.hypot((wx + 78) * 0.85, (wz - 56) * 0.9);
  islandMask = Math.max(islandMask, (1.0 - smoothstep(32, 74, rEastPen)) * 0.92);
  islandMask = Math.max(islandMask, (1.0 - smoothstep(28, 68, rWestPen)) * 0.92);

  // Carve sheltered southern turquoise bay/fjord
  const bayDx = (x - 2) * 0.95;
  const bayDz = (z - 94) * 0.82;
  const bayDist = Math.hypot(bayDx, bayDz);
  const bayCarve = 1.0 - smoothstep(28, 66, bayDist);
  // Inner harbor basin extending up to z = +34
  const innerBay = (1.0 - smoothstep(16, 44, Math.hypot((x - 1) * 1.15, (z - 58) * 0.92)));
  const totalBayCarve = Math.max(bayCarve, innerBay * 0.96);

  // Base rolling elevation
  const baseNoise = fbm(x * 0.014, z * 0.014, seed + 10, 4);
  const detailNoise = fbm(x * 0.048, z * 0.048, seed + 20, 3) - 0.5;
  let h = -8.5 + islandMask * (13.5 + baseNoise * 14.0) + detailNoise * 1.9;
  h -= totalBayCarve * 14.5;

  // Dramatic volcanic alpine peaks in the North (ridged multifractal)
  const ridge = ridgedFbm(x * 0.013 + 2.3, z * 0.013 - 1.7, seed + 30, 5);
  const microRidge = ridgedFbm(x * 0.036, z * 0.036, seed + 40, 3);

  const dWestPeak = Math.hypot((x - ANCHORS.westPeak.x) * 0.95, (z - ANCHORS.westPeak.z) * 1.05);
  const westPeakH = Math.pow(Math.max(0, 1.0 - dWestPeak / 88), 1.65) * (34.0 + ridge * 24.0 + microRidge * 4.5);

  const dEastPeak = Math.hypot((x - ANCHORS.eastPeak.x) * 1.0, (z - ANCHORS.eastPeak.z) * 1.05);
  const eastPeakH = Math.pow(Math.max(0, 1.0 - dEastPeak / 82), 1.65) * (30.0 + ridge * 21.0 + microRidge * 4.0);

  const dNorthRidge = Math.hypot((x - ANCHORS.northRidge.x) * 0.65, (z - ANCHORS.northRidge.z) * 1.25);
  const northRidgeH = Math.pow(Math.max(0, 1.0 - dNorthRidge / 78), 1.5) * (25.0 + ridge * 19.0);

  // Secondary western & eastern forested highland ridges
  const dWestHigh = Math.hypot((x + 88) * 1.05, (z + 6) * 0.85);
  const westHighH = Math.pow(Math.max(0, 1.0 - dWestHigh / 62), 1.7) * (14.0 + ridge * 10.0);

  const dEastHigh = Math.hypot((x - 94) * 1.0, (z - 12) * 0.88);
  const eastHighH = Math.pow(Math.max(0, 1.0 - dEastHigh / 64), 1.7) * (15.5 + ridge * 11.0);

  h += Math.max(westPeakH, eastPeakH, northRidgeH) + westHighH * 0.65 + eastHighH * 0.65;

  // High Caldera Plateau & Alpine Crater Lake around (-2, -68)
  const dLake = Math.hypot((x - ANCHORS.craterLake.x) * 0.92, (z - ANCHORS.craterLake.z) * 1.08);
  const calderaRim = smoothstep(14, 34, dLake) * (1.0 - smoothstep(34, 62, dLake));
  h += calderaRim * (6.5 + microRidge * 4.5);

  let riverMask = 0.0;
  if (dLake < 34) {
    const basinT = 1.0 - smoothstep(11, 29, dLake);
    const lakeBed = CRATER_LAKE_LEVEL - 4.2 + detailNoise * 0.6;
    h = lerp(h, lakeBed, basinT);
    if (dLake < 25) riverMask = Math.max(riverMask, 1.0 - smoothstep(16, 25, dLake));
  }

  // Carved River Gorge & 25 m Multi-Tier Waterfall Cliff (z from -46 to +54)
  if (z >= -52 && z <= 64) {
    const rx = riverCenterX(z);
    const distR = Math.abs(x - rx);
    const widthFactor = z < -18 ? 6.5 : lerp(6.5, 13.5, smoothstep(-18, 46, z));
    const gorgeWidth = widthFactor * 2.4;

    if (distR < gorgeWidth) {
      const channelT = 1.0 - smoothstep(widthFactor * 0.45, gorgeWidth, distR);
      // Desired river bed profile: stays near crater lake level until z=-33,
      // then plunges down a dramatic cliff between z=-33 and z=-15 into the plunge pool at y=-1.8!
      let targetBed;
      if (z < -33) {
        targetBed = CRATER_LAKE_LEVEL - 1.3 - smoothstep(-48, -33, z) * 1.2;
      } else if (z < -15) {
        const dropT = smoothstep(-33, -15, z);
        // Two dramatic waterfall ledges
        const stair = dropT + Math.sin(dropT * Math.PI * 2) * 0.05;
        targetBed = lerp(CRATER_LAKE_LEVEL - 2.5, -2.0, stair);
      } else {
        targetBed = lerp(-1.8, -4.5, smoothstep(-15, 58, z));
      }
      h = lerp(h, targetBed, channelT * 0.96);
      const wetT = 1.0 - smoothstep(widthFactor * 0.6, widthFactor * 1.55, distR);
      riverMask = Math.max(riverMask, wetT);
    }

    // Plunge pool basin right below the waterfall at (-2, -14)
    const dPool = Math.hypot((x + 2) * 0.85, (z + 14) * 1.05);
    if (dPool < 18) {
      const poolT = 1.0 - smoothstep(6, 18, dPool);
      h = lerp(h, -2.6, poolT * 0.92);
      riverMask = Math.max(riverMask, poolT);
    }
  }

  // Hilltop Citadel Promontory (52, -22): bold rocky bluff with flat stone crown at y = 26.0
  const dCit = Math.hypot(x - ANCHORS.citadel.x, z - ANCHORS.citadel.z);
  if (dCit < 42) {
    const bluffRaise = (1.0 - smoothstep(17, 42, dCit));
    h = Math.max(h, lerp(h, ANCHORS.citadel.level - 2.0, bluffRaise * 0.85));
    const flatT = 1.0 - smoothstep(13.5, 22.5, dCit);
    h = lerp(h, ANCHORS.citadel.level, flatT);
  }

  // Carved Flat Harbor Town Terraces (West Quay & East Quay) so houses sit cleanly on stone!
  const dHarborW = Math.hypot((x - ANCHORS.harborWest.x) * 0.78, (z - ANCHORS.harborWest.z) * 1.05);
  if (dHarborW < 28) {
    const t = 1.0 - smoothstep(14, 26, dHarborW);
    h = lerp(h, ANCHORS.harborWest.level, t);
  }
  const dHarborE = Math.hypot((x - ANCHORS.harborEast.x) * 0.72, (z - ANCHORS.harborEast.z) * 0.98);
  if (dHarborE < 32) {
    const t = 1.0 - smoothstep(16, 30, dHarborE);
    h = lerp(h, ANCHORS.harborEast.level, t);
  }

  // Cliffside Lighthouse Headland (-96, +76): proud rocky promontory at y = 13.5
  const dLight = Math.hypot(x - ANCHORS.lighthouse.x, z - ANCHORS.lighthouse.z);
  if (dLight < 26) {
    const t = 1.0 - smoothstep(7.5, 24, dLight);
    h = lerp(h, ANCHORS.lighthouse.level, t);
  }

  // Dramatic Outer Coastal Sea Stacks rising from the ocean
  const stacks = [
    { x:  114, z:  94, r: 16, peak: 22 },
    { x:  132, z:  76, r: 11, peak: 14 },
    { x: -136, z:  34, r: 17, peak: 24 },
    { x:  134, z: -38, r: 15, peak: 21 },
    { x:  -98, z: 116, r: 12, peak: 15 }
  ];
  for (const s of stacks) {
    const d = Math.hypot(x - s.x, z - s.z);
    if (d < s.r * 1.45) {
      const st = Math.pow(Math.max(0, 1.0 - d / (s.r * 1.45)), 1.55);
      h = Math.max(h, -6.5 + st * (s.peak + 6.5 + microRidge * 4.0));
    }
  }

  return { h, riverMask: clamp(riverMask, 0, 1) };
}

export class SovereignWorld {
  constructor(seed = 409) {
    this.seed = seed;
    this.size = WORLD_SIZE;
    this.half = HALF_WORLD;
    this.res = GRID_RES;
    this.heights = new Float32Array(GRID_RES * GRID_RES);
    this.riverMask = new Float32Array(GRID_RES * GRID_RES);
    this.waterLevel = WATER_LEVEL;
    this.people = [];
    this.maxHeight = 0;

    const t0 = performance.now();
    for (let iz = 0; iz < GRID_RES; iz++) {
      const z = -HALF_WORLD + (iz / (GRID_RES - 1)) * WORLD_SIZE;
      for (let ix = 0; ix < GRID_RES; ix++) {
        const x = -HALF_WORLD + (ix / (GRID_RES - 1)) * WORLD_SIZE;
        const { h, riverMask } = evaluateRaw(x, z, seed);
        const idx = iz * GRID_RES + ix;
        this.heights[idx] = h;
        this.riverMask[idx] = riverMask;
        if (h > this.maxHeight) this.maxHeight = h;
      }
    }
    this.buildMs = performance.now() - t0;
  }

  // Grove-compatible API: fast bilinear heightAt(x, z)
  heightAt(x, z) {
    const gx = clamp(((x + HALF_WORLD) / WORLD_SIZE) * (GRID_RES - 1), 0, GRID_RES - 1.0001);
    const gz = clamp(((z + HALF_WORLD) / WORLD_SIZE) * (GRID_RES - 1), 0, GRID_RES - 1.0001);
    const x0 = Math.floor(gx), z0 = Math.floor(gz);
    const fx = gx - x0, fz = gz - z0;
    const i00 = z0 * GRID_RES + x0;
    const h00 = this.heights[i00];
    const h10 = this.heights[i00 + 1];
    const h01 = this.heights[i00 + GRID_RES];
    const h11 = this.heights[i00 + GRID_RES + 1];
    return lerp(lerp(h00, h10, fx), lerp(h01, h11, fx), fz);
  }

  riverMaskAt(x, z) {
    const gx = clamp(((x + HALF_WORLD) / WORLD_SIZE) * (GRID_RES - 1), 0, GRID_RES - 1.0001);
    const gz = clamp(((z + HALF_WORLD) / WORLD_SIZE) * (GRID_RES - 1), 0, GRID_RES - 1.0001);
    const x0 = Math.floor(gx), z0 = Math.floor(gz);
    const fx = gx - x0, fz = gz - z0;
    const i00 = z0 * GRID_RES + x0;
    return lerp(
      lerp(this.riverMask[i00], this.riverMask[i00 + 1], fx),
      lerp(this.riverMask[i00 + GRID_RES], this.riverMask[i00 + GRID_RES + 1], fx),
      fz
    );
  }

  // Grove PeopleSim expects world.inBounds(x, z)
  inBounds(x, z) {
    return x > -HALF_WORLD + 6 && x < HALF_WORLD - 6 && z > -HALF_WORLD + 6 && z < HALF_WORLD - 6;
  }

  normalAt(x, z, eps = 0.8) {
    const hl = this.heightAt(x - eps, z);
    const hr = this.heightAt(x + eps, z);
    const hd = this.heightAt(x, z - eps);
    const hu = this.heightAt(x, z + eps);
    const nx = hl - hr;
    const ny = 2 * eps;
    const nz = hd - hu;
    const inv = 1 / Math.hypot(nx, ny, nz);
    return { x: nx * inv, y: ny * inv, z: nz * inv };
  }

  slopeAt(x, z) {
    const n = this.normalAt(x, z, 0.9);
    return 1.0 - n.y;
  }

  // Pack 512x512 Float/Uint8 height texture for depth-aware ocean GLSL shader
  createDepthDataTexture(texRes = 512) {
    const data = new Uint8Array(texRes * texRes * 4);
    for (let iz = 0; iz < texRes; iz++) {
      const z = -HALF_WORLD + (iz / (texRes - 1)) * WORLD_SIZE;
      for (let ix = 0; ix < texRes; ix++) {
        const x = -HALF_WORLD + (ix / (texRes - 1)) * WORLD_SIZE;
        const h = this.heightAt(x, z);
        const rm = this.riverMaskAt(x, z);
        // Encode height [-14..+60] -> [0..255]
        const hNorm = clamp((h + 14.0) / 74.0, 0, 1);
        const idx = (iz * texRes + ix) * 4;
        data[idx]     = Math.round(hNorm * 255);
        data[idx + 1] = Math.round(clamp(rm, 0, 1) * 255);
        data[idx + 2] = 0;
        data[idx + 3] = 255;
      }
    }
    const tex = new THREE.DataTexture(data, texRes, texRes, THREE.RGBAFormat);
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearFilter;
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.needsUpdate = true;
    return tex;
  }
}

// Build a single terrain super-tile geometry at resolution (segs x segs) WITH vertical skirt edges (0 cracks!)
function buildTileGeometry(world, minX, minZ, tileSize, segs) {
  const cols = segs + 1;
  const topVerts = cols * cols;
  const skirtVerts = cols * 4; // 4 edges
  const totalVerts = topVerts + skirtVerts;

  const positions = new Float32Array(totalVerts * 3);
  const normals   = new Float32Array(totalVerts * 3);
  const colors    = new Float32Array(totalVerts * 3); // R=riverMask, G=ao, B=elevationNorm

  const step = tileSize / segs;

  for (let iz = 0; iz <= segs; iz++) {
    const z = minZ + iz * step;
    for (let ix = 0; ix <= segs; ix++) {
      const x = minX + ix * step;
      const vi = iz * cols + ix;
      const h = world.heightAt(x, z);
      const n = world.normalAt(x, z, Math.max(0.75, step * 0.65));
      const rm = world.riverMaskAt(x, z);

      // Cheap concavity AO from 4-neighbor average
      const avgN = 0.25 * (
        world.heightAt(x - step, z) + world.heightAt(x + step, z) +
        world.heightAt(x, z - step) + world.heightAt(x, z + step)
      );
      const ao = clamp(1.0 - Math.max(0, avgN - h) * 0.28, 0.58, 1.0);

      positions[vi * 3]     = x;
      positions[vi * 3 + 1] = h;
      positions[vi * 3 + 2] = z;

      normals[vi * 3]     = n.x;
      normals[vi * 3 + 1] = n.y;
      normals[vi * 3 + 2] = n.z;

      colors[vi * 3]     = rm;
      colors[vi * 3 + 1] = ao;
      colors[vi * 3 + 2] = clamp((h + 10) / 70, 0, 1);
    }
  }

  // Indices for top grid
  const topQuadCount = segs * segs;
  const skirtQuadCount = segs * 4;
  const indices = new Uint32Array((topQuadCount + skirtQuadCount) * 6);
  let ptr = 0;
  for (let iz = 0; iz < segs; iz++) {
    for (let ix = 0; ix < segs; ix++) {
      const a = iz * cols + ix;
      const b = a + 1;
      const c = a + cols;
      const d = c + 1;
      indices[ptr++] = a; indices[ptr++] = c; indices[ptr++] = b;
      indices[ptr++] = b; indices[ptr++] = c; indices[ptr++] = d;
    }
  }

  // Add 4 vertical skirt strips dropping 3.2 m below border vertices so LOD seams are invisible
  const SKIRT_DROP = 3.2;
  let sv = topVerts;
  function addSkirtEdge(edgeIndices, flip) {
    const startSv = sv;
    for (let i = 0; i < edgeIndices.length; i++) {
      const src = edgeIndices[i];
      positions[sv * 3]     = positions[src * 3];
      positions[sv * 3 + 1] = positions[src * 3 + 1] - SKIRT_DROP;
      positions[sv * 3 + 2] = positions[src * 3 + 2];
      normals[sv * 3]       = normals[src * 3];
      normals[sv * 3 + 1]   = normals[src * 3 + 1];
      normals[sv * 3 + 2]   = normals[src * 3 + 2];
      colors[sv * 3]        = colors[src * 3];
      colors[sv * 3 + 1]    = colors[src * 3 + 1] * 0.85;
      colors[sv * 3 + 2]    = colors[src * 3 + 2];
      sv++;
    }
    for (let i = 0; i < edgeIndices.length - 1; i++) {
      const t0 = edgeIndices[i], t1 = edgeIndices[i + 1];
      const b0 = startSv + i, b1 = startSv + i + 1;
      if (!flip) {
        indices[ptr++] = t0; indices[ptr++] = b0; indices[ptr++] = t1;
        indices[ptr++] = t1; indices[ptr++] = b0; indices[ptr++] = b1;
      } else {
        indices[ptr++] = t0; indices[ptr++] = t1; indices[ptr++] = b0;
        indices[ptr++] = t1; indices[ptr++] = b1; indices[ptr++] = b0;
      }
    }
  }

  const north = [], south = [], west = [], east = [];
  for (let i = 0; i < cols; i++) {
    north.push(i);
    south.push(segs * cols + i);
    west.push(i * cols);
    east.push(i * cols + segs);
  }
  addSkirtEdge(north, true);
  addSkirtEdge(south, false);
  addSkirtEdge(west, false);
  addSkirtEdge(east, true);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.setIndex(new THREE.BufferAttribute(indices, 1));
  geo.computeBoundingSphere();
  return geo;
}

// Build 5x5 = 25 multi-LOD super-tiles (80x80 m each, covering 400x400 m)
export function buildMultiLodTerrain(world, material) {
  const t0 = performance.now();
  const group = new THREE.Group();
  group.name = 'SovereignTerrainMultiLOD';

  const GRID = 5;
  const tileSize = WORLD_SIZE / GRID; // 80 m
  const tiles = [];

  for (let tz = 0; tz < GRID; tz++) {
    for (let tx = 0; tx < GRID; tx++) {
      const minX = -HALF_WORLD + tx * tileSize;
      const minZ = -HALF_WORLD + tz * tileSize;
      const cx = minX + tileSize * 0.5;
      const cz = minZ + tileSize * 0.5;

      const lod0 = buildTileGeometry(world, minX, minZ, tileSize, 64); // 1.25 m
      const lod1 = buildTileGeometry(world, minX, minZ, tileSize, 32); // 2.50 m
      const lod2 = buildTileGeometry(world, minX, minZ, tileSize, 16); // 5.00 m

      const mesh = new THREE.Mesh(lod1, material);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.frustumCulled = true;
      group.add(mesh);

      tiles.push({ mesh, cx, cz, lods: [lod0, lod1, lod2], currentLod: 1 });
    }
  }

  function updateLOD(cameraPos) {
    let counts = [0, 0, 0];
    for (const tile of tiles) {
      const dist = Math.hypot(cameraPos.x - tile.cx, cameraPos.z - tile.cz);
      const nextLod = dist < 155 ? 0 : dist < 275 ? 1 : 2;
      if (nextLod !== tile.currentLod) {
        tile.mesh.geometry = tile.lods[nextLod];
        tile.currentLod = nextLod;
      }
      counts[nextLod]++;
    }
    return counts;
  }

  return { group, tiles, updateLOD, buildMs: performance.now() - t0 };
}
