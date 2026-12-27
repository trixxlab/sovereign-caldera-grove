/*
 * Grove World — "Sovereign Caldera Island" (400x400 m Open-World Engine Showcase)
 * Built on Grove's deterministic hashing, PeopleSim & AllWeatherJS modules.
 */
import * as THREE from './fieldwork/world/vendor/three.module.min.js';
import { hashCell } from './fieldwork/grove/world.js';
import { PeopleSim, OUTFITS } from './fieldwork/grove/people.js';
import { SovereignWorld, buildMultiLodTerrain, WORLD_SIZE, HALF_WORLD, ANCHORS, riverCenterX } from './world-terrain.js';
import {
  SHARED_UNIFORMS,
  createTerrainMaterial,
  createOceanMaterial,
  createWindFoliageMaterial,
  createSkyDome
} from './world-shaders.js';
import {
  createTreeGeometries,
  createGroundDetailGeometries,
  buildHilltopCitadel,
  buildHarborTown,
  buildStoneAqueduct,
  buildLighthouse,
  buildFleet,
  buildWaterfallAndCraterLake,
  buildLivingDetails
} from './world-meshes.js';

const params = new URLSearchParams(location.search);
const isCinematic = params.get('cinematic') === '1';
const isManual    = params.get('manual') === '1';
const initialShot = params.get('shot') || 'hero';
const initialMood = params.get('mood') || (initialShot === 'storm' ? 'storm' : 'golden');

if (isCinematic) document.body.classList.add('is-cinematic');

// Unlocked PeopleSim subclass: pushes Grove's vanilla 220 cap to 500 autonomous islanders!
class WorldPeopleSim extends PeopleSim {
  constructor(world, maxPop = 500) {
    super(world);
    this.maxPop = maxPop;
  }
  spawnUnlocked(x, z, searchRadius = 4.0) {
    if (this.people.length >= this.maxPop) return null;
    const spot = this.findDrySpot(x, z, searchRadius);
    if (!spot) return null;
    const id = this.nextId++;
    const seed = this.world.seed;
    const group = this.nextGroup++;
    const shirt = Math.floor(hashCell(id, seed, 51, 1) * OUTFITS.length);
    const pants = Math.floor(hashCell(id, seed, 51, 2) * OUTFITS.length);
    const person = {
      id, x: spot.x, z: spot.z,
      yaw: hashCell(id, seed, 51, 5) * Math.PI * 2,
      group, look: [shirt, pants, 0, 0],
      scale: 0.9 + hashCell(id, seed, 51, 6) * 0.22,
      state: 'walk', timer: 1.5 + hashCell(id, seed, 51, 7) * 3.0,
      tx: spot.x + (hashCell(id, seed, 52, 1) - 0.5) * 14,
      tz: spot.z + (hashCell(id, seed, 52, 2) - 0.5) * 14,
      phase: hashCell(id, seed, 51, 8) * Math.PI * 2,
      speed: 0.42 + hashCell(id, seed, 51, 9) * 0.35,
      rng: (id * 2654435761) >>> 0,
      age: 0
    };
    this.people.push(person);
    return person;
  }
}

// ============================================================================
// 1. RENDERER, SCENE, CAMERA & LIGHTING
// ============================================================================
const canvas = document.getElementById('view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false; // Manual shadow cadence (every 8 frames)

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 0.5, 2200);

// Sky dome
const skyDome = createSkyDome();
scene.add(skyDome);

// Lights
const hemiLight = new THREE.HemisphereLight(0xa4c8f0, 0x5c4a36, 0.72);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight(0xffe1b0, 2.55);
sunLight.position.set(165, 92, 140);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(4096, 4096);
sunLight.shadow.camera.near = 20;
sunLight.shadow.camera.far = 520;
const S_EXT = 158;
sunLight.shadow.camera.left = -S_EXT;
sunLight.shadow.camera.right = S_EXT;
sunLight.shadow.camera.top = S_EXT;
sunLight.shadow.camera.bottom = -S_EXT;
sunLight.shadow.bias = -0.00045;
sunLight.shadow.normalBias = 0.035;
scene.add(sunLight);

// Subtle warm harbor fill light for nightfall/storm mood
const harborGlowLight = new THREE.PointLight(0xffae4a, 0.0, 95, 1.5);
harborGlowLight.position.set(8, 12, 48);
scene.add(harborGlowLight);

// ============================================================================
// 2. BUILD 400x400 m SOVEREIGN CALDERA WORLD & MULTI-LOD TERRAIN
// ============================================================================
const tBuildStart = performance.now();
const world = new SovereignWorld(409);

const terrainMat = createTerrainMaterial();
const terrain = buildMultiLodTerrain(world, terrainMat);
scene.add(terrain.group);

// Depth-aware 1600x1600 m Ocean extending cleanly to horizon
const depthTex = world.createDepthDataTexture(512);
const oceanMat = createOceanMaterial(depthTex, WORLD_SIZE);
const oceanGeo = new THREE.PlaneGeometry(1600, 1600, 128, 128);
oceanGeo.rotateX(-Math.PI / 2);
const oceanMesh = new THREE.Mesh(oceanGeo, oceanMat);
oceanMesh.position.y = 0.0;
oceanMesh.receiveShadow = true;
scene.add(oceanMesh);

// ============================================================================
// 3. MONUMENTAL HANDCRAFTED LANDMARKS
// ============================================================================
const tLandStart = performance.now();
const citadel   = buildHilltopCitadel(world);
const harbor    = buildHarborTown(world);
const aqueduct  = buildStoneAqueduct(world);
const lighthouse = buildLighthouse(world);
const fleet     = buildFleet();
const waterfall = buildWaterfallAndCraterLake(world);
const living    = buildLivingDetails(harbor.chimneyTips);

scene.add(citadel.group, harbor.group, aqueduct, lighthouse.group, fleet.mesh, waterfall.group, living.birds, living.smoke);
const landmarksBuildMs = performance.now() - tLandStart;

// ============================================================================
// 4. 3-TIER FOLIAGE LOD ECOSYSTEM (12,500+ Trees + 26,000+ Ground Veg!)
// ============================================================================
const tEcoStart = performance.now();
const treeGeos = createTreeGeometries();
const detailGeos = createGroundDetailGeometries();

const foliageMat = createWindFoliageMaterial({ swayAmp: 0.22, roughness: 0.80, flatShading: true });
const lod2Mat    = createWindFoliageMaterial({ swayAmp: 0.14, roughness: 0.86, flatShading: true });
const rockMat    = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.90, metalness: 0.04, flatShading: true });
const grassMat   = createWindFoliageMaterial({ swayAmp: 0.32, roughness: 0.78, flatShading: true });

// Exclusion zones around landmarks, bridge, river mouth, citadel & lighthouse
function isClearedForLandmark(x, z) {
  // Citadel courtyard & bluff crown
  if (Math.hypot(x - ANCHORS.citadel.x, z - ANCHORS.citadel.z) < 23.5) return true;
  // Harbor West & East quays
  if (x > -54 && x < -17 && z > 30 && z < 60) return true;
  if (x > 17 && x < 58 && z > 29 && z < 63) return true;
  // Viaduct Bridge corridor
  if (Math.abs(z - 34) < 7.5 && Math.abs(x) < 24) return true;
  // Aqueduct corridor
  if (Math.abs(z - ANCHORS.aqueduct.z) < 5.5 && Math.abs(x) < 28) return true;
  // Lighthouse headland
  if (Math.hypot(x - ANCHORS.lighthouse.x, z - ANCHORS.lighthouse.z) < 13.5) return true;
  // Crater lake & waterfall channel
  if (Math.hypot(x - ANCHORS.craterLake.x, z - ANCHORS.craterLake.z) < 25.5) return true;
  if (z > -46 && z < 46 && Math.abs(x - riverCenterX(z)) < 9.5) return true;
  return false;
}

const speciesNames = ['pine', 'oak', 'maple', 'birch', 'spruce'];
const treeBuckets = {};
for (const sp of speciesNames) treeBuckets[sp] = [[], [], []]; // [LOD0, LOD1, LOD2]

const bushList = [], rockList = [], grassList = [], flowerList = [], reedList = [];

// Focal hub for spatial LOD tiers (Harbor + Aqueduct + Waterfall + Citadel vista corridor)
const LOD_HUB_X = 6, LOD_HUB_Z = 18;

// Stratified jittered grid placement across 400x400 m (fast, zero overlaps, dense lush forests!)
const TREE_CELL = 1.68;
for (let gz = -114; gz <= 114; gz++) {
  for (let gx = -114; gx <= 114; gx++) {
    const jx = (hashCell(gx, gz, 409, 1) - 0.5) * TREE_CELL * 0.85;
    const jz = (hashCell(gx, gz, 409, 2) - 0.5) * TREE_CELL * 0.85;
    const x = gx * TREE_CELL + jx;
    const z = gz * TREE_CELL + jz;
    if (Math.abs(x) > HALF_WORLD - 8 || Math.abs(z) > HALF_WORLD - 8) continue;

    const h = world.heightAt(x, z);
    if (h < 1.65 || h > 36.5) continue;
    if (isClearedForLandmark(x, z)) continue;

    const slope = world.slopeAt(x, z);
    if (slope > 0.34) continue;

    // Clumped organic forest density via multi-scale hash
    const densityRoll = hashCell(gx, gz, 409, 3);
    const patch = Math.sin(x * 0.045) * Math.cos(z * 0.045) * 0.16 + 0.72;
    if (densityRoll > patch) continue;

    // Biome species selection
    const spRoll = hashCell(gx, gz, 409, 4);
    let sp = 'pine';
    if (h > 25.5) {
      sp = spRoll < 0.78 ? 'spruce' : 'pine';
    } else if (h > 13.5) {
      sp = spRoll < 0.52 ? 'pine' : spRoll < 0.78 ? 'maple' : spRoll < 0.90 ? 'spruce' : 'birch';
    } else {
      // Lush lower valleys & autumn maple groves
      const autumnZone = (Math.sin(x * 0.032 + 1.2) + Math.cos(z * 0.038 - 0.5)) * 0.5;
      if (autumnZone > 0.25 && spRoll < 0.45) sp = 'maple';
      else if (spRoll < 0.36) sp = 'pine';
      else if (spRoll < 0.62) sp = 'oak';
      else if (spRoll < 0.82) sp = 'maple';
      else sp = 'birch';
    }

    // Spatial 3-tier LOD classification
    const distHub = Math.hypot(x - LOD_HUB_X, z - LOD_HUB_Z);
    const lod = distHub < 76 ? 0 : distHub < 168 ? 1 : 2;

    const scale = (0.78 + hashCell(gx, gz, 409, 5) * 0.68) * (h > 27 ? 0.82 : 1.0);
    const yaw = hashCell(gx, gz, 409, 6) * Math.PI * 2;
    treeBuckets[sp][lod].push({ x, y: h - 0.14, z, scale, yaw });
  }
}

// Ground vegetation & boulders across the island
const VEG_CELL = 1.48;
for (let gz = -126; gz <= 126; gz++) {
  for (let gx = -126; gx <= 126; gx++) {
    const x = gx * VEG_CELL + (hashCell(gx, gz, 777, 1) - 0.5) * VEG_CELL * 0.9;
    const z = gz * VEG_CELL + (hashCell(gx, gz, 777, 2) - 0.5) * VEG_CELL * 0.9;
    if (Math.abs(x) > HALF_WORLD - 6 || Math.abs(z) > HALF_WORLD - 6) continue;

    const h = world.heightAt(x, z);
    if (h < 0.15 || h > 42.0) continue;
    const slope = world.slopeAt(x, z);
    const r = hashCell(gx, gz, 777, 3);
    const yaw = hashCell(gx, gz, 777, 4) * Math.PI * 2;

    // Shoreline reeds near water & river banks
    if (h >= 0.15 && h <= 1.35 && r < 0.24 && !isClearedForLandmark(x, z)) {
      reedList.push({ x, y: h - 0.05, z, scale: 0.8 + r * 2.2, yaw });
      continue;
    }
    // Granite boulders on cliffs, beaches & alpine scree
    if ((slope > 0.25 || h > 23.0 || h < 2.2) && r < 0.11 && !isClearedForLandmark(x, z)) {
      rockList.push({ x, y: h - 0.12, z, scale: 0.65 + hashCell(gx, gz, 777, 5) * 1.45, yaw });
      continue;
    }
    if (h < 1.8 || h > 26.0 || slope > 0.30 || isClearedForLandmark(x, z)) continue;

    const distHub = Math.hypot(x - LOD_HUB_X, z - LOD_HUB_Z);
    // Concentrate micro grass & flowers within 155 m of hero vistas + bushes across island
    if (r < 0.065) {
      bushList.push({ x, y: h - 0.06, z, scale: 0.75 + hashCell(gx, gz, 777, 5) * 0.65, yaw });
    } else if (distHub < 155 && r < 0.72) {
      grassList.push({ x, y: h - 0.04, z, scale: 0.85 + hashCell(gx, gz, 777, 5) * 0.85, yaw });
    } else if (distHub < 130 && r < 0.84) {
      flowerList.push({ x, y: h - 0.03, z, scale: 0.8 + hashCell(gx, gz, 777, 5) * 0.6, yaw });
    }
  }
}

// Helper: populate an InstancedMesh with StaticDrawUsage + frustumCulled = true
function buildInstancedPool(geo, mat, list, castShadow, receiveShadow) {
  if (!list.length) return null;
  const inst = new THREE.InstancedMesh(geo, mat, list.length);
  inst.instanceMatrix.setUsage(THREE.StaticDrawUsage);
  inst.castShadow = castShadow;
  inst.receiveShadow = receiveShadow;
  inst.frustumCulled = true;

  const dummy = new THREE.Object3D();
  for (let i = 0; i < list.length; i++) {
    const it = list[i];
    dummy.position.set(it.x, it.y, it.z);
    dummy.rotation.set(0, it.yaw, 0);
    dummy.scale.setScalar(it.scale);
    dummy.updateMatrix();
    inst.setMatrixAt(i, dummy.matrix);
  }
  inst.instanceMatrix.needsUpdate = true;
  inst.computeBoundingSphere();
  scene.add(inst);
  return inst;
}

let treeTotals = { lod0: 0, lod1: 0, lod2: 0, bySpecies: {} };
for (const sp of speciesNames) {
  treeTotals.bySpecies[sp] = 0;
  for (let lod = 0; lod < 3; lod++) {
    const bucket = treeBuckets[sp][lod];
    const castSh = lod < 2; // LOD2 far silhouettes skip shadow pass for blazing perf!
    const mat = lod < 2 ? foliageMat : lod2Mat;
    buildInstancedPool(treeGeos[sp][lod], mat, bucket, castSh, true);
    treeTotals['lod' + lod] += bucket.length;
    treeTotals.bySpecies[sp] += bucket.length;
  }
}
const totalTrees = treeTotals.lod0 + treeTotals.lod1 + treeTotals.lod2;

buildInstancedPool(detailGeos.bush,   foliageMat, bushList,   true,  true);
buildInstancedPool(detailGeos.rock,   rockMat,    rockList,   true,  true);
buildInstancedPool(detailGeos.grass,  grassMat,   grassList,  false, true);
buildInstancedPool(detailGeos.flower, grassMat,   flowerList, false, true);
buildInstancedPool(detailGeos.reed,   grassMat,   reedList,   false, true);

const totalVeg = totalTrees + bushList.length + rockList.length + grassList.length + flowerList.length + reedList.length;
const ecoBuildMs = performance.now() - tEcoStart;

// ============================================================================
// 5. UNLOCKED LIVING POPULATION (500 Autonomous Grove PeopleSim Islanders!)
// ============================================================================
const tPopStart = performance.now();
const peopleSim = new WorldPeopleSim(world, 500);
const popHubs = [
  { x: -34, z: 46, r: 16, n: 150 }, // West Harbor Quay & Market
  { x:  36, z: 47, r: 18, n: 180 }, // East Harbor Quay & Town
  { x:   0, z: 34, r: 12, n:  35 }, // Stone Viaduct Bridge approaches
  { x:  52, z:-22, r: 14, n:  85 }, // Hilltop Citadel Courtyard & Terraces
  { x: -94, z: 76, r:  9, n:  25 }, // Cliffside Lighthouse Headland
  { x: -16, z: 12, r: 16, n:  25 }  // River Valley & Aqueduct paths
];
for (const hub of popHubs) {
  for (let i = 0; i < hub.n; i++) {
    const ang = hashCell(i, Math.round(hub.x), 991, 1) * Math.PI * 2;
    const rad = Math.sqrt(hashCell(i, Math.round(hub.z), 991, 2)) * hub.r;
    peopleSim.spawnUnlocked(hub.x + Math.cos(ang) * rad, hub.z + Math.sin(ang) * rad, 5.0);
  }
}

const islanderMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78 });
const islanderInst = new THREE.InstancedMesh(living.islanderGeo, islanderMat, Math.max(1, peopleSim.people.length));
islanderInst.castShadow = true;
islanderInst.receiveShadow = true;
const tmpCol = new THREE.Color();
for (let i = 0; i < peopleSim.people.length; i++) {
  const p = peopleSim.people[i];
  const outfit = OUTFITS[p.look[0] % OUTFITS.length];
  tmpCol.setHex(outfit.shirt);
  islanderInst.setColorAt(i, tmpCol);
}
if (islanderInst.instanceColor) islanderInst.instanceColor.needsUpdate = true;
scene.add(islanderInst);

const pDummy = new THREE.Object3D();
function syncIslanders(t) {
  const list = peopleSim.people;
  for (let i = 0; i < list.length; i++) {
    const p = list[i];
    const y = world.heightAt(p.x, p.z);
    const bob = p.state === 'walk' ? Math.abs(Math.sin(t * 7.5 + p.phase)) * 0.08 : 0;
    pDummy.position.set(p.x, Math.max(0.25, y) + bob, p.z);
    pDummy.rotation.set(0, p.yaw, 0);
    pDummy.scale.setScalar(p.scale * 1.15);
    pDummy.updateMatrix();
    islanderInst.setMatrixAt(i, pDummy.matrix);
  }
  islanderInst.instanceMatrix.needsUpdate = true;
}
syncIslanders(0);
const popBuildMs = performance.now() - tPopStart;

// ============================================================================
// 6. SLANTED STORM RAIN (5,000 Streaks in 1 Draw Call)
// ============================================================================
const RAIN_COUNT = 5000;
const rainPositions = new Float32Array(RAIN_COUNT * 6);
for (let i = 0; i < RAIN_COUNT; i++) {
  const rx = (Math.random() - 0.5) * 320;
  const ry = Math.random() * 110;
  const rz = (Math.random() - 0.5) * 320;
  rainPositions[i * 6]     = rx;
  rainPositions[i * 6 + 1] = ry;
  rainPositions[i * 6 + 2] = rz;
  rainPositions[i * 6 + 3] = rx - 0.85;
  rainPositions[i * 6 + 4] = ry - 3.6;
  rainPositions[i * 6 + 5] = rz - 0.55;
}
const rainGeo = new THREE.BufferGeometry();
rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
const rainMat = new THREE.LineBasicMaterial({ color: 0xc2d8ee, transparent: true, opacity: 0.48, depthWrite: false });
const rainLines = new THREE.LineSegments(rainGeo, rainMat);
rainLines.visible = false;
rainLines.frustumCulled = false;
scene.add(rainLines);

const totalBuildMs = performance.now() - tBuildStart;

// ============================================================================
// 7. WEATHER PRESETS (AllWeatherJS-Synchronized) & CAMERA PRESETS
// ============================================================================
const MOODS = {
  golden: {
    sunDir: [0.68, 0.34, 0.65], sunColor: 0xffdfaa, sunInt: 2.65,
    hemiSky: 0x8fb8e6, hemiGnd: 0x5c4734, hemiInt: 0.74,
    horizon: 0xf0c294, zenith: 0x1d4f8f, fog: 0.0019,
    wind: 0.55, rain: 0.0, snow: 0.0, night: 0.0,
    glow: 1.35, beam: 0.28, harborPt: 0.0, exposure: 1.08
  },
  overcast: {
    sunDir: [0.35, 0.58, 0.73], sunColor: 0xd8e2ec, sunInt: 1.55,
    hemiSky: 0x9aa9b8, hemiGnd: 0x464a46, hemiInt: 0.92,
    horizon: 0xaab6c2, zenith: 0x596a7c, fog: 0.0028,
    wind: 0.75, rain: 0.15, snow: 0.0, night: 0.0,
    glow: 1.4, beam: 0.35, harborPt: 0.0, exposure: 1.0
  },
  rain: {
    sunDir: [0.25, 0.45, 0.85], sunColor: 0xadc2d8, sunInt: 1.15,
    hemiSky: 0x6f8396, hemiGnd: 0x333c3a, hemiInt: 0.78,
    horizon: 0x7a8d9e, zenith: 0x344659, fog: 0.0033,
    wind: 1.15, rain: 0.72, snow: 0.0, night: 0.15,
    glow: 2.0, beam: 0.55, harborPt: 1.2, exposure: 0.98
  },
  storm: {
    sunDir: [-0.45, 0.24, -0.86], sunColor: 0xb6d0ee, sunInt: 1.35,
    hemiSky: 0x527094, hemiGnd: 0x24303d, hemiInt: 1.08,
    horizon: 0x3f546d, zenith: 0x131f30, fog: 0.0030,
    wind: 1.85, rain: 1.0, snow: 0.0, night: 0.72,
    glow: 3.6, beam: 0.85, harborPt: 4.5, exposure: 1.12
  },
  snow: {
    sunDir: [0.55, 0.42, 0.72], sunColor: 0xeef5ff, sunInt: 1.95,
    hemiSky: 0xc2d8ee, hemiGnd: 0x6e7884, hemiInt: 0.92,
    horizon: 0xd0deec, zenith: 0x567ba6, fog: 0.0025,
    wind: 0.85, rain: 0.0, snow: 1.0, night: 0.0,
    glow: 1.8, beam: 0.35, harborPt: 0.4, exposure: 1.06
  }
};

let currentMood = 'golden';
function applyMood(name) {
  const m = MOODS[name] || MOODS.golden;
  currentMood = name;
  SHARED_UNIFORMS.uSunDir.value.set(m.sunDir[0], m.sunDir[1], m.sunDir[2]).normalize();
  SHARED_UNIFORMS.uSunColor.value.setHex(m.sunColor);
  SHARED_UNIFORMS.uHorizonColor.value.setHex(m.horizon);
  SHARED_UNIFORMS.uZenithColor.value.setHex(m.zenith);
  SHARED_UNIFORMS.uFogDensity.value = m.fog;
  SHARED_UNIFORMS.uWindStrength.value = m.wind;
  SHARED_UNIFORMS.uRainAmount.value = m.rain;
  SHARED_UNIFORMS.uSnowAmount.value = m.snow;
  SHARED_UNIFORMS.uNightFactor.value = m.night;

  sunLight.position.copy(SHARED_UNIFORMS.uSunDir.value).multiplyScalar(220);
  sunLight.color.setHex(m.sunColor);
  sunLight.intensity = m.sunInt;
  hemiLight.color.setHex(m.hemiSky);
  hemiLight.groundColor.setHex(m.hemiGnd);
  hemiLight.intensity = m.hemiInt;
  harborGlowLight.intensity = m.harborPt;
  renderer.toneMappingExposure = m.exposure;

  citadel.glowMat.emissiveIntensity = m.glow;
  harbor.glowMat.emissiveIntensity  = m.glow;
  lighthouse.glowMat.emissiveIntensity = m.glow * 1.4;
  lighthouse.beamMat.uniforms.uIntensity.value = m.beam;

  rainLines.visible = m.rain > 0.35;
  renderer.shadowMap.needsUpdate = true;

  document.querySelectorAll('[data-mood]').forEach(b => b.classList.toggle('active', b.dataset.mood === name));
}

// 5 Curated Cinema Camera Shots
const SHOTS = {
  // 1. Epic golden-hour wide hero framing harbor, lagoon, aqueduct, waterfall, citadel & snow-capped peaks!
  hero:    { pos: [-56, 48, 168], target: [8, 16, -24], mood: 'golden' },
  // 2. Dramatic mid-elevation cinema shot framing Citadel, 5-arch Aqueduct & Cascading Waterfall
  citadel: { pos: [-38, 34, 48],  target: [18, 22, -26], mood: 'golden' },
  // 3. Rich street/waterfront close-up of Harbor Piers, Sailboats, Cottages, Stone Bridge & Islanders
  harbor:  { pos: [-16, 11.5, 84], target: [16, 5.5, 40], mood: 'golden' },
  // 4. High aerial showcase of the full 400x400 m island scale, crater lake, fjord & 12,500+ trees
  aerial:  { pos: [-135, 195, 185], target: [0, 8, -14], mood: 'golden' },
  // 5. Moody stormy twilight framing the Cliffside Lighthouse Fresnel beam, Harbor glow & Citadel
  storm:   { pos: [-148, 30, 132], target: [-28, 16, 36], mood: 'storm' }
};

let camTarget = new THREE.Vector3(8, 16, -24);
let camYaw = 0, camPitch = 0.25, camDist = 180;

function syncOrbitFromCamera() {
  const off = camera.position.clone().sub(camTarget);
  camDist = off.length();
  camYaw = Math.atan2(off.x, off.z);
  camPitch = Math.asin(Math.max(-0.98, Math.min(0.98, off.y / Math.max(1, camDist))));
}

function applyShot(name) {
  const s = SHOTS[name] || SHOTS.hero;
  camera.position.set(s.pos[0], s.pos[1], s.pos[2]);
  camTarget.set(s.target[0], s.target[1], s.target[2]);
  camera.lookAt(camTarget);
  syncOrbitFromCamera();
  if (s.mood) applyMood(s.mood);
  terrain.updateLOD(camera.position);
  document.querySelectorAll('[data-shot]').forEach(b => b.classList.toggle('active', b.dataset.shot === name));
}

// Smooth Catmull-Rom Cinematic Flythrough Spline (Harbor -> Viaduct -> Aqueduct/Waterfall -> Citadel -> Peaks)
const flyPosSpline = new THREE.CatmullRomCurve3([
  new THREE.Vector3(-22, 14, 96),
  new THREE.Vector3(  6, 19, 64),
  new THREE.Vector3(-28, 30, 26),
  new THREE.Vector3( 12, 42, 34),
  new THREE.Vector3( 76, 52, 48),
  new THREE.Vector3(-48, 56, 152)
]);
const flyTargetSpline = new THREE.CatmullRomCurve3([
  new THREE.Vector3( 12,  6, 44),
  new THREE.Vector3(  4, 12, 10),
  new THREE.Vector3(  2, 18,-22),
  new THREE.Vector3( 36, 26,-24),
  new THREE.Vector3( 18, 22,-30),
  new THREE.Vector3(  6, 18,-28)
]);

function setFlythroughProgress(t) {
  const u = Math.max(0, Math.min(1, t));
  camera.position.copy(flyPosSpline.getPoint(u));
  camTarget.copy(flyTargetSpline.getPoint(u));
  camera.lookAt(camTarget);
  terrain.updateLOD(camera.position);
}

// Simple interactive orbit controls
let dragging = false, lastX = 0, lastY = 0;
canvas.addEventListener('pointerdown', (e) => { dragging = true; lastX = e.clientX; lastY = e.clientY; });
window.addEventListener('pointerup', () => { dragging = false; });
window.addEventListener('pointermove', (e) => {
  if (!dragging) return;
  const dx = e.clientX - lastX, dy = e.clientY - lastY;
  lastX = e.clientX; lastY = e.clientY;
  camYaw -= dx * 0.0055;
  camPitch = Math.max(0.05, Math.min(1.42, camPitch + dy * 0.0045));
  camera.position.set(
    camTarget.x + Math.sin(camYaw) * Math.cos(camPitch) * camDist,
    camTarget.y + Math.sin(camPitch) * camDist,
    camTarget.z + Math.cos(camYaw) * Math.cos(camPitch) * camDist
  );
  camera.lookAt(camTarget);
  terrain.updateLOD(camera.position);
});
canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  camDist = Math.max(18, Math.min(480, camDist * (1 + e.deltaY * 0.001)));
  camera.position.set(
    camTarget.x + Math.sin(camYaw) * Math.cos(camPitch) * camDist,
    camTarget.y + Math.sin(camPitch) * camDist,
    camTarget.z + Math.cos(camYaw) * Math.cos(camPitch) * camDist
  );
  camera.lookAt(camTarget);
  terrain.updateLOD(camera.position);
}, { passive: false });

window.addEventListener('keydown', (e) => {
  if (e.key === 'h' || e.key === 'H') document.body.classList.toggle('is-cinematic');
});
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight, false);
});

document.querySelectorAll('[data-shot]').forEach(btn => btn.addEventListener('click', () => applyShot(btn.dataset.shot)));
document.querySelectorAll('[data-mood]').forEach(btn => btn.addEventListener('click', () => applyMood(btn.dataset.mood)));

// ============================================================================
// 8. SIMULATION LOOP & HEADLESS BENCHMARK / CAPTURE API
// ============================================================================
let simTime = 0;
let frameNum = 0;
let lastTerrainLods = [0, 25, 0];

function stepAndRender(dt = 1 / 30) {
  simTime += dt;
  frameNum++;
  SHARED_UNIFORMS.uTime.value = simTime;

  // Update living world: boats, waterfall mist, lighthouse beam, seabirds, smoke, 500 islanders, storm rain
  fleet.update(simTime);
  waterfall.updateMist(simTime);
  lighthouse.beamGroup.rotation.y = simTime * 0.52 + 0.65;
  living.update(simTime, SHARED_UNIFORMS.uWindDir.value);
  peopleSim.step(dt);
  syncIslanders(simTime);

  if (rainLines.visible) {
    rainLines.position.y = -((simTime * 52) % 36);
    rainLines.position.x = -((simTime * 11) % 18);
  }

  lastTerrainLods = terrain.updateLOD(camera.position);
  if (frameNum === 1 || frameNum % 8 === 0) renderer.shadowMap.needsUpdate = true;

  renderer.render(scene, camera);
}

applyShot(initialShot);
if (params.get('mood')) applyMood(initialMood);
stepAndRender(0.016);

const hudEl = document.getElementById('hudStats');
function updateHud() {
  if (!hudEl) return;
  const info = renderer.info.render;
  hudEl.textContent = `Sovereign Caldera 400×400m · ${info.calls} draw calls · ${(info.triangles / 1e6).toFixed(2)}M tris · ${totalTrees.toLocaleString()} trees (${totalVeg.toLocaleString()} veg) · ${peopleSim.people.length} islanders`;
}
updateHud();

// Expose deterministic benchmark & capture API
window.__GROVE_WORLD__ = {
  ready: true,
  applyShot(name) { applyShot(name); stepAndRender(0.016); updateHud(); },
  applyMood(name) { applyMood(name); stepAndRender(0.016); updateHud(); },
  setFlythroughProgress(t) { setFlythroughProgress(t); },
  stepAndRender(dt) { stepAndRender(dt); updateHud(); },
  metrics() {
    const info = renderer.info;
    const gl = renderer.getContext();
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    return {
      worldMeters: WORLD_SIZE,
      areaM2: WORLD_SIZE * WORLD_SIZE,
      maxHeightM: Number(world.maxHeight.toFixed(1)),
      terrainTiles: terrain.tiles.length,
      terrainLodDistribution: { lod0: lastTerrainLods[0], lod1: lastTerrainLods[1], lod2: lastTerrainLods[2] },
      trees: { total: totalTrees, lod0: treeTotals.lod0, lod1: treeTotals.lod1, lod2: treeTotals.lod2, bySpecies: treeTotals.bySpecies },
      vegetation: {
        total: totalVeg,
        bushes: bushList.length,
        rocks: rockList.length,
        grass: grassList.length,
        flowers: flowerList.length,
        reeds: reedList.length
      },
      islanders: peopleSim.people.length,
      seabirds: 40,
      boats: 12,
      houses: 32,
      drawCalls: info.render.calls,
      triangles: info.render.triangles,
      geometries: info.memory.geometries,
      textures: info.memory.textures,
      timingsMs: {
        heightfield: Number(world.buildMs.toFixed(1)),
        terrainMultiLod: Number(terrain.buildMs.toFixed(1)),
        landmarks: Number(landmarksBuildMs.toFixed(1)),
        ecosystem: Number(ecoBuildMs.toFixed(1)),
        population: Number(popBuildMs.toFixed(1)),
        totalBuild: Number(totalBuildMs.toFixed(1))
      },
      glRenderer: dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)
    };
  }
};

if (!isManual) {
  let prev = performance.now();
  function animate(now) {
    requestAnimationFrame(animate);
    const dt = Math.min(0.05, (now - prev) / 1000);
    prev = now;
    stepAndRender(dt);
    if (frameNum % 15 === 0) updateHud();
  }
  requestAnimationFrame(animate);
}
