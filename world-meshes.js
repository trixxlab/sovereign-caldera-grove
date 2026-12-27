/*
 * Grove World — Handcrafted AAA Architectural Landmarks & 3-Tier Foliage Geometries
 * Every complex structure & species LOD is merged into vertex-colored BufferGeometries
 * so the entire 400x400 m world stays under ~70 WebGL draw calls while looking richly detailed.
 */
import * as THREE from './fieldwork/world/vendor/three.module.min.js';
import { ANCHORS, CRATER_LAKE_LEVEL, riverCenterX } from './world-terrain.js';
import { createWaterfallMaterial, createBeaconBeamMaterial } from './world-shaders.js';

// Utility: colorize & transform a BufferGeometry into non-indexed vertex-colored form
function bakePart(geo, colorHex, matrix = null, colorJitter = 0) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  if (matrix) g.applyMatrix4(matrix);
  if (!g.attributes.normal) g.computeVertexNormals();
  const count = g.attributes.position.count;
  const col = new THREE.Color(colorHex);
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const j = colorJitter ? ((Math.sin(i * 12.9898) * 43758.5453) % 1) * colorJitter : 0;
    colors[i * 3]     = Math.min(1, Math.max(0, col.r + j));
    colors[i * 3 + 1] = Math.min(1, Math.max(0, col.g + j));
    colors[i * 3 + 2] = Math.min(1, Math.max(0, col.b + j));
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return g;
}

// Merge an array of non-indexed vertex-colored BufferGeometries into 1 draw call
export function mergeBaked(parts) {
  let totalVerts = 0;
  for (const p of parts) totalVerts += p.attributes.position.count;
  const pos = new Float32Array(totalVerts * 3);
  const nrm = new Float32Array(totalVerts * 3);
  const col = new Float32Array(totalVerts * 3);
  let off = 0;
  for (const p of parts) {
    const c = p.attributes.position.count;
    pos.set(p.attributes.position.array, off * 3);
    nrm.set(p.attributes.normal.array, off * 3);
    col.set(p.attributes.color.array, off * 3);
    off += c;
    p.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  out.computeBoundingSphere();
  return out;
}

function mat4(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz));
  m.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(sx, sy, sz));
  return m;
}

// ============================================================================
// 1. 3-TIER FOLIAGE GEOMETRIES (5 Species x 3 LODs = 15 Draw Calls for 13,000+ Trees!)
// ============================================================================
export function createTreeGeometries() {
  const species = {};

  // --- A. Ancient Coastal Pine ---
  {
    const lod0 = [
      bakePart(new THREE.CylinderGeometry(0.10, 0.24, 1.5, 6), 0x4b3423, mat4(0, 0.72, 0)),
      bakePart(new THREE.ConeGeometry(1.38, 1.85, 7), 0x1d4729, mat4(0, 1.75, 0)),
      bakePart(new THREE.ConeGeometry(1.16, 1.75, 7), 0x245732, mat4(0.08, 2.75, -0.05, 0, 0.4, 0)),
      bakePart(new THREE.ConeGeometry(0.88, 1.55, 6), 0x2b663a, mat4(-0.05, 3.68, 0.06, 0, 0.9, 0)),
      bakePart(new THREE.ConeGeometry(0.54, 1.25, 6), 0x357845, mat4(0, 4.48, 0))
    ];
    const lod1 = [
      bakePart(new THREE.CylinderGeometry(0.10, 0.22, 1.4, 5), 0x4b3423, mat4(0, 0.68, 0)),
      bakePart(new THREE.ConeGeometry(1.35, 2.1, 5), 0x1f4d2c, mat4(0, 1.95, 0)),
      bakePart(new THREE.ConeGeometry(0.92, 2.0, 5), 0x2c683b, mat4(0, 3.45, 0))
    ];
    const lod2 = [
      bakePart(new THREE.ConeGeometry(1.22, 4.2, 4), 0x245731, mat4(0, 2.35, 0))
    ];
    species.pine = [mergeBaked(lod0), mergeBaked(lod1), mergeBaked(lod2)];
  }

  // --- B. Broad Deciduous Oak ---
  {
    const lod0 = [
      bakePart(new THREE.CylinderGeometry(0.15, 0.30, 1.65, 6), 0x523b28, mat4(0, 0.8, 0)),
      bakePart(new THREE.CylinderGeometry(0.07, 0.12, 1.1, 5), 0x523b28, mat4(0.32, 1.65, 0.1, 0, 0, -0.55)),
      bakePart(new THREE.CylinderGeometry(0.07, 0.12, 1.0, 5), 0x523b28, mat4(-0.28, 1.60, -0.15, 0.2, 0, 0.5)),
      bakePart(new THREE.DodecahedronGeometry(1.25, 0), 0x2f6327, mat4(0, 2.75, 0, 0, 0, 0, 1.15, 0.88, 1.12)),
      bakePart(new THREE.DodecahedronGeometry(0.92, 0), 0x3f7b2e, mat4(0.75, 2.45, 0.35)),
      bakePart(new THREE.DodecahedronGeometry(0.88, 0), 0x38702a, mat4(-0.72, 2.55, -0.32)),
      bakePart(new THREE.DodecahedronGeometry(0.82, 0), 0x4d8e35, mat4(0.15, 3.45, -0.25))
    ];
    const lod1 = [
      bakePart(new THREE.CylinderGeometry(0.14, 0.26, 1.6, 5), 0x523b28, mat4(0, 0.78, 0)),
      bakePart(new THREE.IcosahedronGeometry(1.45, 0), 0x38702a, mat4(0, 2.65, 0, 0, 0, 0, 1.12, 0.82, 1.12))
    ];
    const lod2 = [
      bakePart(new THREE.OctahedronGeometry(1.45, 0), 0x366d29, mat4(0, 2.55, 0, 0, 0.4, 0, 1.1, 0.88, 1.1))
    ];
    species.oak = [mergeBaked(lod0), mergeBaked(lod1), mergeBaked(lod2)];
  }

  // --- C. Crimson & Gold Autumn Maple ---
  {
    const lod0 = [
      bakePart(new THREE.CylinderGeometry(0.12, 0.25, 1.55, 6), 0x4e3528, mat4(0, 0.75, 0)),
      bakePart(new THREE.DodecahedronGeometry(1.18, 0), 0xb8381d, mat4(0, 2.60, 0, 0, 0, 0, 1.1, 0.92, 1.1)),
      bakePart(new THREE.DodecahedronGeometry(0.86, 0), 0xd9611e, mat4(0.68, 2.35, 0.30)),
      bakePart(new THREE.DodecahedronGeometry(0.82, 0), 0xc7451b, mat4(-0.62, 2.45, -0.35)),
      bakePart(new THREE.DodecahedronGeometry(0.75, 0), 0xe69128, mat4(0.08, 3.30, 0.15))
    ];
    const lod1 = [
      bakePart(new THREE.CylinderGeometry(0.11, 0.22, 1.5, 5), 0x4e3528, mat4(0, 0.72, 0)),
      bakePart(new THREE.IcosahedronGeometry(1.36, 0), 0xcf4d1d, mat4(0, 2.55, 0, 0, 0, 0, 1.08, 0.88, 1.08))
    ];
    const lod2 = [
      bakePart(new THREE.OctahedronGeometry(1.32, 0), 0xc94a1c, mat4(0, 2.45, 0, 0, 0.2, 0, 1.05, 0.9, 1.05))
    ];
    species.maple = [mergeBaked(lod0), mergeBaked(lod1), mergeBaked(lod2)];
  }

  // --- D. Silver Birch ---
  {
    const lod0 = [
      bakePart(new THREE.CylinderGeometry(0.07, 0.14, 2.6, 5), 0xe5dfd5, mat4(0, 1.28, 0)),
      bakePart(new THREE.DodecahedronGeometry(0.85, 0), 0x7da838, mat4(0.18, 2.65, 0.12)),
      bakePart(new THREE.DodecahedronGeometry(0.78, 0), 0x99bd3f, mat4(-0.26, 3.15, -0.15)),
      bakePart(new THREE.DodecahedronGeometry(0.68, 0), 0xb8cf4a, mat4(0.10, 3.78, 0.05))
    ];
    const lod1 = [
      bakePart(new THREE.CylinderGeometry(0.07, 0.13, 2.5, 4), 0xe5dfd5, mat4(0, 1.22, 0)),
      bakePart(new THREE.IcosahedronGeometry(0.95, 0), 0x92b83e, mat4(0, 3.05, 0, 0, 0, 0, 0.95, 1.28, 0.95))
    ];
    const lod2 = [
      bakePart(new THREE.OctahedronGeometry(0.95, 0), 0x8eb33d, mat4(0, 2.95, 0, 0, 0, 0, 0.88, 1.35, 0.88))
    ];
    species.birch = [mergeBaked(lod0), mergeBaked(lod1), mergeBaked(lod2)];
  }

  // --- E. Alpine Frost-Tipped Spruce ---
  {
    const lod0 = [
      bakePart(new THREE.CylinderGeometry(0.08, 0.20, 1.4, 5), 0x3b2a1e, mat4(0, 0.68, 0)),
      bakePart(new THREE.ConeGeometry(1.12, 1.9, 6), 0x1a3b2e, mat4(0, 1.75, 0)),
      bakePart(new THREE.ConeGeometry(0.88, 1.8, 6), 0x224c3b, mat4(0, 2.95, 0)),
      bakePart(new THREE.ConeGeometry(0.62, 1.5, 6), 0x305e4c, mat4(0, 4.05, 0)),
      bakePart(new THREE.ConeGeometry(0.36, 0.95, 5), 0xcfdce6, mat4(0, 4.85, 0))
    ];
    const lod1 = [
      bakePart(new THREE.CylinderGeometry(0.08, 0.18, 1.3, 4), 0x3b2a1e, mat4(0, 0.65, 0)),
      bakePart(new THREE.ConeGeometry(1.06, 2.5, 5), 0x1f4536, mat4(0, 2.15, 0)),
      bakePart(new THREE.ConeGeometry(0.65, 2.1, 5), 0x3b6758, mat4(0, 3.85, 0))
    ];
    const lod2 = [
      bakePart(new THREE.ConeGeometry(0.98, 4.5, 4), 0x214738, mat4(0, 2.45, 0))
    ];
    species.spruce = [mergeBaked(lod0), mergeBaked(lod1), mergeBaked(lod2)];
  }

  return species;
}

// Ground vegetation & boulders geometries
export function createGroundDetailGeometries() {
  const bush = mergeBaked([
    bakePart(new THREE.DodecahedronGeometry(0.55, 0), 0x2d5e28, mat4(0, 0.36, 0, 0, 0, 0, 1.25, 0.78, 1.15)),
    bakePart(new THREE.DodecahedronGeometry(0.42, 0), 0x3d7a32, mat4(0.35, 0.32, 0.18)),
    bakePart(new THREE.DodecahedronGeometry(0.38, 0), 0x346b2c, mat4(-0.32, 0.28, -0.18))
  ]);

  const rock = mergeBaked([
    bakePart(new THREE.DodecahedronGeometry(0.68, 0), 0x62656b, mat4(0, 0.26, 0, 0.2, 0.5, 0.1, 1.35, 0.72, 1.12), 0.04)
  ]);

  // Grass tuft (3 crossed blades)
  const blade = new THREE.ConeGeometry(0.08, 0.55, 3);
  const grass = mergeBaked([
    bakePart(blade, 0x456e28, mat4(0, 0.25, 0, 0.12, 0, 0.08)),
    bakePart(blade, 0x568230, mat4(0.10, 0.23, -0.06, -0.10, 2.1, 0.12)),
    bakePart(blade, 0x3c6323, mat4(-0.09, 0.22, 0.08, 0.08, 4.2, -0.10))
  ]);

  // Wildflower cluster
  const flower = mergeBaked([
    bakePart(new THREE.ConeGeometry(0.06, 0.42, 3), 0x3f6e27, mat4(0, 0.2, 0)),
    bakePart(new THREE.OctahedronGeometry(0.11, 0), 0xf2c94c, mat4(0.06, 0.42, 0.04)),
    bakePart(new THREE.OctahedronGeometry(0.10, 0), 0xe8735b, mat4(-0.08, 0.38, -0.05)),
    bakePart(new THREE.OctahedronGeometry(0.09, 0), 0xd8a6f2, mat4(0.02, 0.36, -0.09))
  ]);

  // Shoreline reed cluster
  const reed = mergeBaked([
    bakePart(new THREE.CylinderGeometry(0.02, 0.04, 1.05, 4), 0x5a7335, mat4(0, 0.52, 0, 0.06, 0, 0.04)),
    bakePart(new THREE.CylinderGeometry(0.02, 0.035, 0.92, 4), 0x67803d, mat4(0.10, 0.46, 0.06, -0.08, 0, -0.07)),
    bakePart(new THREE.CylinderGeometry(0.045, 0.045, 0.18, 4), 0x593a24, mat4(0.03, 0.96, 0.02))
  ]);

  return { bush, rock, grass, flower, reed };
}

// ============================================================================
// 2. MONUMENTAL HANDCRAFTED LANDMARKS
// ============================================================================

// Helper: semicircular stone arch ring built from voussoir blocks
function addStoneArch(parts, cx, baseY, cz, span, depth, archHeight, colorHex, rotY = 0) {
  const segs = 10;
  const r = span * 0.5;
  const mRot = mat4(cx, baseY, cz, 0, rotY, 0);
  for (let i = 0; i < segs; i++) {
    const a0 = (i / segs) * Math.PI;
    const a1 = ((i + 1) / segs) * Math.PI;
    const am = (a0 + a1) * 0.5;
    const vx = Math.cos(am) * r;
    const vy = Math.sin(am) * archHeight;
    const segLen = Math.hypot(
      (Math.cos(a1) - Math.cos(a0)) * r,
      (Math.sin(a1) - Math.sin(a0)) * archHeight
    ) + 0.18;
    const localM = mat4(vx, vy, 0, 0, 0, am - Math.PI * 0.5);
    const fullM = mRot.clone().multiply(localM);
    parts.push(bakePart(new THREE.BoxGeometry(segLen, 0.72, depth), colorHex, fullM, 0.02));
  }
}

// A. Hilltop Citadel / Monastery Fortress at (52, -22), y = 26.0
export function buildHilltopCitadel(world) {
  const { x: cx, z: cz, level: baseY } = ANCHORS.citadel;
  const stoneParts = [];
  const roofParts = [];
  const glowParts = [];

  const STONE = 0xa9a398;
  const STONE_DARK = 0x7e7a72;
  const STONE_TRIM = 0xc5bfb3;
  const SLATE = 0x354454;

  // Massive battered foundation terrace extending -11 m deep into the bluff (ZERO floating!)
  stoneParts.push(bakePart(new THREE.CylinderGeometry(18.5, 23.0, 12.0, 8), STONE_DARK, mat4(cx, baseY - 5.9, cz, 0, Math.PI / 8, 0), 0.025));
  stoneParts.push(bakePart(new THREE.CylinderGeometry(17.8, 18.6, 1.1, 8), STONE_TRIM, mat4(cx, baseY + 0.45, cz, 0, Math.PI / 8, 0)));

  // Curtain walls with crenellated merlons (square 22x22 m courtyard)
  const W = 11.2;
  const wallH = 5.4;
  const walls = [
    { x: 0, z: -W, sx: W * 2, sz: 1.5 },
    { x: 0, z:  W, sx: W * 2, sz: 1.5 },
    { x: -W, z: 0, sx: 1.5, sz: W * 2 },
    { x:  W, z: 0, sx: 1.5, sz: W * 2 }
  ];
  for (const w of walls) {
    stoneParts.push(bakePart(new THREE.BoxGeometry(w.sx, wallH, w.sz), STONE, mat4(cx + w.x, baseY + wallH * 0.5 + 0.8, cz + w.z), 0.02));
    // Merlons along wall top
    const isX = w.sx > w.sz;
    const len = isX ? w.sx : w.sz;
    const count = Math.floor(len / 2.2);
    for (let i = 0; i < count; i++) {
      const off = -len * 0.5 + 1.1 + i * 2.2;
      const mx = cx + w.x + (isX ? off : 0);
      const mz = cz + w.z + (isX ? 0 : off);
      stoneParts.push(bakePart(new THREE.BoxGeometry(isX ? 1.1 : 1.65, 1.05, isX ? 1.65 : 1.1), STONE_TRIM, mat4(mx, baseY + wallH + 1.3, mz)));
    }
  }

  // 4 Corner Watchtowers with corbeled parapets & pointed conical slate spires
  const corners = [[-W, -W], [W, -W], [-W, W], [W, W]];
  for (const [dx, dz] of corners) {
    const tx = cx + dx, tz = cz + dz;
    stoneParts.push(bakePart(new THREE.CylinderGeometry(2.35, 2.75, 10.5, 10), STONE, mat4(tx, baseY + 5.6, tz), 0.02));
    stoneParts.push(bakePart(new THREE.CylinderGeometry(2.75, 2.45, 1.2, 10), STONE_TRIM, mat4(tx, baseY + 11.1, tz)));
    roofParts.push(bakePart(new THREE.ConeGeometry(3.0, 6.2, 10), SLATE, mat4(tx, baseY + 14.7, tz), 0.02));
    // Glowing slit windows
    glowParts.push(bakePart(new THREE.BoxGeometry(0.45, 1.2, 4.9), 0xffd28a, mat4(tx, baseY + 8.6, tz)));
    glowParts.push(bakePart(new THREE.BoxGeometry(4.9, 1.2, 0.45), 0xffd28a, mat4(tx, baseY + 8.6, tz)));
  }

  // Grand Central Keep & Soaring Gothic Bell-Tower Spire
  stoneParts.push(bakePart(new THREE.BoxGeometry(10.5, 11.0, 9.2), STONE, mat4(cx - 0.5, baseY + 6.2, cz - 1.2), 0.02));
  roofParts.push(bakePart(new THREE.ConeGeometry(7.8, 5.4, 4), SLATE, mat4(cx - 0.5, baseY + 14.3, cz - 1.2, 0, Math.PI / 4, 0)));
  // Central Keep arched glowing windows
  for (const wx of [-3.0, 0, 3.0]) {
    glowParts.push(bakePart(new THREE.BoxGeometry(0.95, 2.1, 9.45), 0xffd488, mat4(cx - 0.5 + wx, baseY + 7.6, cz - 1.2)));
  }
  // Soaring Bell Tower rising to +25 m above citadel plateau (y ~ 51 m!)
  const bx = cx + 3.2, bz = cz - 2.2;
  stoneParts.push(bakePart(new THREE.BoxGeometry(4.6, 17.5, 4.6), STONE_TRIM, mat4(bx, baseY + 9.4, bz), 0.02));
  stoneParts.push(bakePart(new THREE.BoxGeometry(5.1, 1.0, 5.1), STONE_DARK, mat4(bx, baseY + 18.2, bz)));
  roofParts.push(bakePart(new THREE.ConeGeometry(3.5, 9.2, 4), SLATE, mat4(bx, baseY + 23.2, bz, 0, Math.PI / 4, 0)));
  glowParts.push(bakePart(new THREE.BoxGeometry(1.4, 2.6, 4.85), 0xffe09c, mat4(bx, baseY + 15.2, bz)));
  glowParts.push(bakePart(new THREE.BoxGeometry(4.85, 2.6, 1.4), 0xffe09c, mat4(bx, baseY + 15.2, bz)));

  // Southern Gatehouse & Winding Stone Stairway descending toward harbor
  stoneParts.push(bakePart(new THREE.BoxGeometry(5.8, 7.6, 3.8), STONE_TRIM, mat4(cx - 2.5, baseY + 4.4, cz + W + 0.6)));
  roofParts.push(bakePart(new THREE.ConeGeometry(4.3, 3.4, 4), SLATE, mat4(cx - 2.5, baseY + 9.8, cz + W + 0.6, 0, Math.PI / 4, 0)));
  for (let i = 0; i < 16; i++) {
    const sx = cx - 3.0 - i * 0.65;
    const sz = cz + W + 2.8 + i * 1.65;
    const sy = Math.max(world.heightAt(sx, sz), baseY - i * 1.15);
    stoneParts.push(bakePart(new THREE.BoxGeometry(3.2, 3.2, 1.9), STONE_DARK, mat4(sx, sy - 1.35, sz, 0, -0.35, 0)));
  }

  const group = new THREE.Group();
  group.name = 'HilltopCitadel';

  const stoneMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, metalness: 0.04 });
  const roofMat  = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.68, metalness: 0.12 });
  const glowMat  = new THREE.MeshStandardMaterial({ color: 0xffd282, emissive: 0xffaa38, emissiveIntensity: 1.5, roughness: 0.3 });

  const mStone = new THREE.Mesh(mergeBaked(stoneParts), stoneMat);
  const mRoof  = new THREE.Mesh(mergeBaked(roofParts), roofMat);
  const mGlow  = new THREE.Mesh(mergeBaked(glowParts), glowMat);
  mStone.castShadow = mStone.receiveShadow = true;
  mRoof.castShadow = mRoof.receiveShadow = true;

  group.add(mStone, mRoof, mGlow);
  return { group, glowMat };
}

// B. Harbor Port Town (Seawall Quays, 32 Varied Coastal Houses, 3 Timber Piers, 3-Arch Stone Bridge)
export function buildHarborTown(world) {
  const stoneParts = [];
  const wallParts  = [];
  const roofParts  = [];
  const woodParts  = [];
  const glowParts  = [];
  const chimneyTips = [];

  const QUAY_Y = 2.35;
  const QUAY_STONE = 0x8a8780;
  const QUAY_TOP   = 0xaba599;
  const WOOD_DARK  = 0x5c3e26;
  const WOOD_PLANK = 0x7a5436;

  // 1. Stone Seawall Quays (West & East harbor embankments anchored deep underwater)
  stoneParts.push(bakePart(new THREE.BoxGeometry(30, 6.4, 24), QUAY_STONE, mat4(-34, QUAY_Y - 3.15, 45), 0.02));
  stoneParts.push(bakePart(new THREE.BoxGeometry(30.6, 0.35, 24.6), QUAY_TOP, mat4(-34, QUAY_Y + 0.05, 45)));

  stoneParts.push(bakePart(new THREE.BoxGeometry(34, 6.4, 26), QUAY_STONE, mat4(35, QUAY_Y - 3.15, 47), 0.02));
  stoneParts.push(bakePart(new THREE.BoxGeometry(34.6, 0.35, 26.6), QUAY_TOP, mat4(35, QUAY_Y + 0.05, 47)));

  // 2. Three Wooden Piers with Pilings & Glowing Wrought-Iron Lantern Posts
  const piers = [
    { x: -16, z: 54, len: 18, w: 3.4, rot: -0.25 },
    { x:  16, z: 56, len: 20, w: 3.6, rot:  0.22 },
    { x:  32, z: 66, len: 15, w: 3.2, rot:  0.05 }
  ];
  for (const p of piers) {
    const pm = mat4(p.x, 0.95, p.z, 0, p.rot, 0);
    woodParts.push(bakePart(new THREE.BoxGeometry(p.w, 0.28, p.len), WOOD_PLANK, pm, 0.02));
    // Pilings
    for (let s = -p.len * 0.44; s <= p.len * 0.44; s += 3.5) {
      for (const side of [-p.w * 0.42, p.w * 0.42]) {
        const pileM = pm.clone().multiply(mat4(side, -1.5, s));
        woodParts.push(bakePart(new THREE.CylinderGeometry(0.14, 0.16, 3.8, 6), WOOD_DARK, pileM));
      }
    }
    // Pier lantern posts
    for (const lz of [-p.len * 0.38, p.len * 0.42]) {
      const postM = pm.clone().multiply(mat4(p.w * 0.38, 1.35, lz));
      woodParts.push(bakePart(new THREE.CylinderGeometry(0.06, 0.08, 2.5, 5), 0x262a2e, postM));
      const bulbM = pm.clone().multiply(mat4(p.w * 0.38, 2.65, lz));
      glowParts.push(bakePart(new THREE.OctahedronGeometry(0.24, 0), 0xffe094, bulbM));
    }
  }

  // 3. 3-Arch Stone Viaduct Bridge spanning the river mouth at z = 34 (x: -19 to +19)
  const bridgeZ = 34;
  const bridgeY = 3.8;
  const bridgeSpan = 38;
  // Road deck + parapets
  stoneParts.push(bakePart(new THREE.BoxGeometry(bridgeSpan, 0.65, 4.8), QUAY_TOP, mat4(0, bridgeY, bridgeZ)));
  stoneParts.push(bakePart(new THREE.BoxGeometry(bridgeSpan, 0.85, 0.45), QUAY_STONE, mat4(0, bridgeY + 0.68, bridgeZ - 2.2)));
  stoneParts.push(bakePart(new THREE.BoxGeometry(bridgeSpan, 0.85, 0.45), QUAY_STONE, mat4(0, bridgeY + 0.68, bridgeZ + 2.2)));
  // 4 stone cutwater piers + 3 semicircular stone arches
  for (const px of [-16.5, -5.5, 5.5, 16.5]) {
    stoneParts.push(bakePart(new THREE.BoxGeometry(2.4, 9.2, 5.4), QUAY_STONE, mat4(px, bridgeY - 4.7, bridgeZ), 0.02));
    // Lantern pillars on bridge
    stoneParts.push(bakePart(new THREE.BoxGeometry(0.65, 1.5, 0.65), QUAY_TOP, mat4(px, bridgeY + 1.3, bridgeZ + 2.2)));
    glowParts.push(bakePart(new THREE.OctahedronGeometry(0.24, 0), 0xffdc88, mat4(px, bridgeY + 2.25, bridgeZ + 2.2)));
  }
  for (const ax of [-11.0, 0.0, 11.0]) {
    addStoneArch(stoneParts, ax, bridgeY - 3.6, bridgeZ, 9.2, 4.5, 3.3, 0x999388, 0);
  }

  // 4. 32 Varied Handcrafted Coastal Houses (West Quay, East Quay, Upper Terraces)
  const wallPalette = [0xeae1cf, 0xdfd3bc, 0xe3cfb4, 0xd8d3c8, 0xead8be];
  const roofPalette = [0x9e422c, 0x3b4d5e, 0x8a3d2a, 0x4b5663, 0xa85832];

  const houseSpecs = [];
  // West Harbor Quay cluster (14 houses)
  const westCoords = [
    [-44, 38, 0.1], [-38, 37, -0.05], [-31, 38, 0.08], [-25, 39, -0.1],
    [-45, 46, 0.18], [-39, 45, 0.0], [-32, 46, -0.08], [-25, 46, 0.12],
    [-44, 53, 0.05], [-37, 53, -0.05], [-30, 52, 0.1],
    [-49, 41, 0.3], [-48, 50, 0.2], [-22, 33, -0.25]
  ];
  for (const [x, z, rot] of westCoords) houseSpecs.push({ x, z, rot, quay: true });

  // East Harbor Quay cluster (18 houses)
  const eastCoords = [
    [23, 38, -0.1], [29, 38, 0.06], [36, 38, -0.04], [43, 39, 0.12], [49, 41, -0.18],
    [24, 46, 0.08], [31, 46, -0.05], [38, 46, 0.04], [45, 47, -0.1], [51, 49, 0.15],
    [25, 54, -0.08], [33, 55, 0.05], [41, 55, -0.06], [48, 56, 0.12],
    [21, 32, 0.2], [35, 31, -0.1], [44, 32, 0.08], [53, 36, -0.2]
  ];
  for (const [x, z, rot] of eastCoords) houseSpecs.push({ x, z, rot, quay: true });

  houseSpecs.forEach((spec, idx) => {
    const hGround = Math.max(world.heightAt(spec.x, spec.z), spec.quay ? QUAY_Y : 1.5);
    const twoStory = (idx % 3 === 0);
    const w = 3.2 + (idx % 4) * 0.42;
    const d = 2.9 + ((idx * 3) % 4) * 0.38;
    const h = twoStory ? 4.4 : 2.9;
    const wallCol = wallPalette[idx % wallPalette.length];
    const roofCol = roofPalette[idx % roofPalette.length];
    const hm = mat4(spec.x, hGround, spec.z, 0, spec.rot, 0);

    // Stone foundation plinth anchored cleanly into quay/slope
    stoneParts.push(bakePart(new THREE.BoxGeometry(w + 0.35, 3.6, d + 0.35), QUAY_STONE, hm.clone().multiply(mat4(0, -1.55, 0)), 0.02));
    // Main stucco body
    wallParts.push(bakePart(new THREE.BoxGeometry(w, h, d), wallCol, hm.clone().multiply(mat4(0, h * 0.5 + 0.2, 0)), 0.015));
    // Timber framing corner posts & horizontal beam
    woodParts.push(bakePart(new THREE.BoxGeometry(w + 0.12, 0.22, d + 0.12), WOOD_DARK, hm.clone().multiply(mat4(0, h + 0.12, 0))));
    if (twoStory) {
      woodParts.push(bakePart(new THREE.BoxGeometry(w + 0.12, 0.18, d + 0.12), WOOD_DARK, hm.clone().multiply(mat4(0, h * 0.5 + 0.2, 0))));
    }
    // Pitched Gable Roof (triangular prism using 3-sided cylinder rotated) + overhang
    const roofH = 1.85 + (idx % 3) * 0.25;
    const roofPrism = new THREE.CylinderGeometry(0, 1, d + 0.65, 3);
    // Build crisp 2-slope gable roof from two tilted slabs + gable end triangles
    const slopeAngle = Math.atan2(roofH, w * 0.55);
    const slopeLen = Math.hypot(w * 0.58, roofH);
    roofParts.push(bakePart(
      new THREE.BoxGeometry(slopeLen, 0.20, d + 0.7), roofCol,
      hm.clone().multiply(mat4(-w * 0.27, h + 0.2 + roofH * 0.5, 0, 0, 0, slopeAngle)), 0.02
    ));
    roofParts.push(bakePart(
      new THREE.BoxGeometry(slopeLen, 0.20, d + 0.7), roofCol,
      hm.clone().multiply(mat4( w * 0.27, h + 0.2 + roofH * 0.5, 0, 0, 0, -slopeAngle)), 0.02
    ));
    // Ridge beam
    woodParts.push(bakePart(new THREE.BoxGeometry(0.22, 0.22, d + 0.76), WOOD_DARK, hm.clone().multiply(mat4(0, h + 0.24 + roofH, 0))));
    // Gable end fill (simple pyramid/box cap)
    wallParts.push(bakePart(new THREE.ConeGeometry(w * 0.52, roofH, 4), wallCol, hm.clone().multiply(mat4(0, h + 0.2 + roofH * 0.48, 0, 0, Math.PI / 4, 0, 0.98, 0.95, d / w * 0.96))));

    // Stone Chimney + record tip for drifting chimney smoke
    const chX = w * 0.28, chZ = -d * 0.2;
    stoneParts.push(bakePart(new THREE.BoxGeometry(0.62, roofH + 1.1, 0.62), 0x6f6b64, hm.clone().multiply(mat4(chX, h + 0.2 + roofH * 0.65, chZ))));
    if (idx % 3 === 0) {
      const tip = new THREE.Vector3(chX, h + 0.8 + roofH * 1.15, chZ).applyMatrix4(hm);
      chimneyTips.push(tip);
    }

    // Warm glowing mullioned windows (front & back, 1 or 2 floors)
    const floors = twoStory ? [1.35, 3.15] : [1.45];
    for (const fy of floors) {
      for (const wx of [-w * 0.24, w * 0.24]) {
        glowParts.push(bakePart(new THREE.BoxGeometry(0.62, 0.76, d + 0.08), 0xffd584, hm.clone().multiply(mat4(wx, fy, 0))));
      }
      glowParts.push(bakePart(new THREE.BoxGeometry(w + 0.08, 0.72, 0.62), 0xffd584, hm.clone().multiply(mat4(0, fy, 0))));
    }
    roofPrism.dispose();
  });

  // 5. Market Stalls & Cargo Barrels on the Harbor Quays
  const stalls = [
    [-24, 52, 0.1, 0xc94932], [-28, 54, -0.05, 0x2f648a],
    [25, 51, -0.1, 0xd48e2c], [29, 53, 0.08, 0xc94932], [35, 52, 0.0, 0x3b7852]
  ];
  for (const [sx, sz, rot, awningCol] of stalls) {
    const sm = mat4(sx, QUAY_Y + 0.2, sz, 0, rot, 0);
    woodParts.push(bakePart(new THREE.BoxGeometry(2.4, 0.9, 1.3), WOOD_PLANK, sm.clone().multiply(mat4(0, 0.45, 0))));
    roofParts.push(bakePart(new THREE.BoxGeometry(2.7, 0.14, 1.8), awningCol, sm.clone().multiply(mat4(0, 2.05, 0, 0.18, 0, 0))));
    woodParts.push(bakePart(new THREE.CylinderGeometry(0.06, 0.06, 2.1, 5), WOOD_DARK, sm.clone().multiply(mat4(-1.1, 1.05, -0.55))));
    woodParts.push(bakePart(new THREE.CylinderGeometry(0.06, 0.06, 2.1, 5), WOOD_DARK, sm.clone().multiply(mat4( 1.1, 1.05, -0.55))));
  }

  const group = new THREE.Group();
  group.name = 'HarborPortTown';
  const stoneMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.90, metalness: 0.03 });
  const wallMat  = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0.01 });
  const roofMat  = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, metalness: 0.06 });
  const woodMat  = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.84, metalness: 0.02 });
  const glowMat  = new THREE.MeshStandardMaterial({ color: 0xffe096, emissive: 0xffa834, emissiveIntensity: 1.55, roughness: 0.25 });

  const mStone = new THREE.Mesh(mergeBaked(stoneParts), stoneMat);
  const mWall  = new THREE.Mesh(mergeBaked(wallParts), wallMat);
  const mRoof  = new THREE.Mesh(mergeBaked(roofParts), roofMat);
  const mWood  = new THREE.Mesh(mergeBaked(woodParts), woodMat);
  const mGlow  = new THREE.Mesh(mergeBaked(glowParts), glowMat);
  for (const m of [mStone, mWall, mRoof, mWood]) { m.castShadow = true; m.receiveShadow = true; }

  group.add(mStone, mWall, mRoof, mWood, mGlow);
  return { group, glowMat, chimneyTips };
}

// C. Ancient 5-Arch Stone Aqueduct spanning the river canyon below the waterfall
export function buildStoneAqueduct(world) {
  const az = ANCHORS.aqueduct.z; // z = -4
  const topY = 12.6;
  const parts = [];
  const STONE = 0x9b9488;
  const STONE_DARK = 0x7a756c;

  // 6 tall weathered piers from x = -25 to +25
  const pierXs = [-25, -15, -5, 5, 15, 25];
  for (const px of pierXs) {
    const gH = world.heightAt(px, az);
    const pierH = Math.max(4.0, topY - gH + 4.0);
    parts.push(bakePart(new THREE.BoxGeometry(2.1, pierH, 2.8), STONE_DARK, mat4(px, topY - pierH * 0.5, az), 0.025));
    parts.push(bakePart(new THREE.BoxGeometry(2.6, 0.55, 3.2), STONE, mat4(px, topY - 4.4, az)));
  }
  // 5 tall semicircular stone arches
  for (let i = 0; i < pierXs.length - 1; i++) {
    const ax = (pierXs[i] + pierXs[i + 1]) * 0.5;
    addStoneArch(parts, ax, topY - 4.5, az, 8.2, 2.5, 3.8, STONE, 0);
  }
  // Elevated stone water channel & parapets along the crest
  parts.push(bakePart(new THREE.BoxGeometry(54, 1.35, 2.8), STONE, mat4(0, topY + 0.1, az), 0.02));
  parts.push(bakePart(new THREE.BoxGeometry(54, 0.7, 0.45), STONE_DARK, mat4(0, topY + 1.0, az - 1.15)));
  parts.push(bakePart(new THREE.BoxGeometry(54, 0.7, 0.45), STONE_DARK, mat4(0, topY + 1.0, az + 1.15)));

  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.90, metalness: 0.03 });
  const mesh = new THREE.Mesh(mergeBaked(parts), mat);
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.name = 'AncientAqueduct';
  return mesh;
}

// D. Cliffside Lighthouse with Rotating Volumetric Fresnel Beam at (-96, +76)
export function buildLighthouse(world) {
  const { x: lx, z: lz, level: baseY } = ANCHORS.lighthouse;
  const parts = [];
  const glowParts = [];

  // Massive octagonal stone plinth anchored -9 m deep into the headland
  parts.push(bakePart(new THREE.CylinderGeometry(5.2, 6.6, 10.0, 8), 0x7d7a74, mat4(0, -4.6, 0), 0.02));
  // Tapered red & white masonry bands (18 m tall tower)
  const bands = [
    { y: 1.6, h: 3.2, rTop: 2.85, rBot: 3.35, col: 0xebe6dc },
    { y: 4.8, h: 3.2, rTop: 2.48, rBot: 2.85, col: 0xb8332a },
    { y: 8.0, h: 3.2, rTop: 2.15, rBot: 2.48, col: 0xebe6dc },
    { y: 11.2, h: 3.2, rTop: 1.85, rBot: 2.15, col: 0xb8332a },
    { y: 14.2, h: 2.8, rTop: 1.65, rBot: 1.85, col: 0xebe6dc }
  ];
  for (const b of bands) {
    parts.push(bakePart(new THREE.CylinderGeometry(b.rTop, b.rBot, b.h, 14), b.col, mat4(0, b.y, 0), 0.012));
  }
  // Corbeled gallery deck & dark iron lantern roof
  parts.push(bakePart(new THREE.CylinderGeometry(2.35, 1.75, 0.75, 14), 0x353b42, mat4(0, 15.85, 0)));
  parts.push(bakePart(new THREE.ConeGeometry(2.05, 2.3, 14), 0x2c4a46, mat4(0, 19.3, 0)));
  // Keeper's cottage beside lighthouse
  parts.push(bakePart(new THREE.BoxGeometry(4.4, 2.8, 3.4), 0xe6dfd0, mat4(4.8, 1.4, 1.2)));
  parts.push(bakePart(new THREE.ConeGeometry(3.5, 2.1, 4), 0x8f3927, mat4(4.8, 3.8, 1.2, 0, Math.PI / 4, 0)));

  // Lantern glass chamber + keeper cottage glowing window
  glowParts.push(bakePart(new THREE.CylinderGeometry(1.48, 1.48, 2.1, 14), 0xfff0b3, mat4(0, 17.2, 0)));
  glowParts.push(bakePart(new THREE.BoxGeometry(0.75, 0.85, 3.55), 0xffd584, mat4(4.8, 1.5, 1.2)));

  const group = new THREE.Group();
  group.name = 'CliffsideLighthouse';
  group.position.set(lx, baseY, lz);

  const bodyMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, metalness: 0.08 });
  const glowMat = new THREE.MeshStandardMaterial({ color: 0xfff2be, emissive: 0xffc855, emissiveIntensity: 2.2, roughness: 0.15 });
  const mBody = new THREE.Mesh(mergeBaked(parts), bodyMat);
  const mGlow = new THREE.Mesh(mergeBaked(glowParts), glowMat);
  mBody.castShadow = mBody.receiveShadow = true;
  group.add(mBody, mGlow);

  // Rotating dual-cone volumetric Fresnel beam
  const beamGroup = new THREE.Group();
  beamGroup.position.set(0, 17.2, 0);
  const beamMat = createBeaconBeamMaterial();
  const coneGeo = new THREE.ConeGeometry(8.5, 68, 20, 1, true);
  coneGeo.translate(0, -34, 0);
  coneGeo.rotateX(Math.PI / 2);
  const beamA = new THREE.Mesh(coneGeo, beamMat);
  const beamB = new THREE.Mesh(coneGeo, beamMat);
  beamB.rotation.y = Math.PI;
  beamGroup.add(beamA, beamB);
  group.add(beamGroup);

  return { group, beamGroup, beamMat, glowMat };
}

// E. 12 Moored & Sailing Wooden Boats (Single InstancedMesh for hull+rigging+sails!)
export function buildFleet() {
  const hullParts = [
    bakePart(new THREE.BoxGeometry(1.45, 0.62, 3.8), 0x6b4428, mat4(0, 0.22, 0)),
    bakePart(new THREE.ConeGeometry(0.98, 1.65, 4), 0x6b4428, mat4(0, 0.24, 2.55, Math.PI / 2, Math.PI / 4, 0)),
    bakePart(new THREE.BoxGeometry(1.25, 0.12, 3.4), 0x9c744c, mat4(0, 0.56, 0)),
    bakePart(new THREE.CylinderGeometry(0.06, 0.09, 4.8, 6), 0x4d311c, mat4(0, 2.8, 0.2)),
    bakePart(new THREE.CylinderGeometry(0.04, 0.04, 2.4, 5), 0x4d311c, mat4(0, 3.8, 0.35, 0, 0, Math.PI / 2)),
    // Billowed cloth sail
    bakePart(new THREE.BoxGeometry(2.1, 2.5, 0.08), 0xf4ecdc, mat4(0, 2.85, 0.55, 0.14, 0, 0)),
    bakePart(new THREE.ConeGeometry(0.75, 2.1, 3), 0xe6dac5, mat4(0, 2.1, 1.85, 0.28, 0, 0, 0.15, 1.0, 1.0))
  ];
  const geo = mergeBaked(hullParts);
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, metalness: 0.03 });

  const boatSpecs = [
    { x:  -7, z: 58, yaw: 0.4, s: 1.05 }, { x: -22, z: 72, yaw: -0.6, s: 0.95 },
    { x:   7, z: 62, yaw: -0.3, s: 1.10 }, { x:  20, z: 74, yaw: 0.8, s: 1.0 },
    { x:  -2, z: 74, yaw: 0.15, s: 1.25 }, { x:  18, z: 86, yaw: -0.8, s: 1.15 },
    { x: -28, z: 82, yaw: 0.65, s: 1.1 },  { x:   5, z: 98, yaw: 1.1, s: 1.3 },
    { x: -46, z: 96, yaw: 0.3, s: 1.15 },  { x:  44, z: 84, yaw: -1.1, s: 1.0 },
    { x: -64, z: 112, yaw: 0.9, s: 1.2 },  { x:  62, z: 108, yaw: -0.5, s: 1.15 }
  ];

  const inst = new THREE.InstancedMesh(geo, mat, boatSpecs.length);
  inst.castShadow = true;
  inst.receiveShadow = true;
  inst.name = 'HarborFleet';

  const dummy = new THREE.Object3D();
  function update(t) {
    for (let i = 0; i < boatSpecs.length; i++) {
      const b = boatSpecs[i];
      const bob = Math.sin(t * 1.45 + i * 1.7) * 0.12;
      const roll = Math.sin(t * 1.15 + i * 2.3) * 0.055;
      const pitch = Math.cos(t * 0.95 + i * 1.3) * 0.035;
      dummy.position.set(b.x, 0.05 + bob, b.z);
      dummy.rotation.set(pitch, b.yaw + Math.sin(t * 0.3 + i) * 0.04, roll);
      dummy.scale.setScalar(b.s);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
  }
  update(0);
  return { mesh: inst, update };
}

// F. Cascading Multi-Tier Waterfall + Crater Lake + Plunge-Pool Mist
export function buildWaterfallAndCraterLake(world) {
  const group = new THREE.Group();
  group.name = 'WaterfallAndCraterLake';

  // 1. Alpine Crater Lake water disc at (-2, -68), y = 26.2
  const lakeGeo = new THREE.CircleGeometry(24.5, 48);
  lakeGeo.rotateX(-Math.PI / 2);
  const lakeMat = new THREE.MeshStandardMaterial({
    color: 0x1e8b96, roughness: 0.14, metalness: 0.18, transparent: true, opacity: 0.90
  });
  const lakeMesh = new THREE.Mesh(lakeGeo, lakeMat);
  lakeMesh.position.set(ANCHORS.craterLake.x, CRATER_LAKE_LEVEL, ANCHORS.craterLake.z);
  lakeMesh.receiveShadow = true;
  group.add(lakeMesh);

  // 2. Curved Cascading Waterfall Ribbon following terrain from z=-43 down to plunge pool z=-13
  const segsZ = 28;
  const segsX = 8;
  const wfPos = new Float32Array((segsZ + 1) * (segsX + 1) * 3);
  const wfUv  = new Float32Array((segsZ + 1) * (segsX + 1) * 2);
  const wfIdx = [];

  for (let iz = 0; iz <= segsZ; iz++) {
    const v = iz / segsZ;
    const z = -43 + v * 30.5;
    const cx = riverCenterX(z);
    const halfW = 4.2 + v * 3.8;
    for (let ix = 0; ix <= segsX; ix++) {
      const u = ix / segsX;
      const x = cx + (u - 0.5) * 2 * halfW;
      const gH = world.heightAt(x, z);
      const y = Math.max(0.18, gH + 0.45);
      const vi = iz * (segsX + 1) + ix;
      wfPos[vi * 3]     = x;
      wfPos[vi * 3 + 1] = y;
      wfPos[vi * 3 + 2] = z;
      wfUv[vi * 2]      = u;
      wfUv[vi * 2 + 1]  = v;
    }
  }
  for (let iz = 0; iz < segsZ; iz++) {
    for (let ix = 0; ix < segsX; ix++) {
      const a = iz * (segsX + 1) + ix;
      const b = a + 1, c = a + (segsX + 1), d = c + 1;
      wfIdx.push(a, c, b, b, c, d);
    }
  }
  const wfGeo = new THREE.BufferGeometry();
  wfGeo.setAttribute('position', new THREE.BufferAttribute(wfPos, 3));
  wfGeo.setAttribute('uv', new THREE.BufferAttribute(wfUv, 2));
  wfGeo.setIndex(wfIdx);
  wfGeo.computeVertexNormals();
  const wfMat = createWaterfallMaterial();
  const wfMesh = new THREE.Mesh(wfGeo, wfMat);
  group.add(wfMesh);

  // 3. Plunge-pool animated mist puffs (InstancedMesh)
  const mistGeo = new THREE.SphereGeometry(1.0, 10, 8);
  const mistMat = new THREE.MeshBasicMaterial({
    color: 0xf0f8fc, transparent: true, opacity: 0.14, depthWrite: false
  });
  const MIST_COUNT = 22;
  const mistInst = new THREE.InstancedMesh(mistGeo, mistMat, MIST_COUNT);
  const dummy = new THREE.Object3D();
  function updateMist(t) {
    for (let i = 0; i < MIST_COUNT; i++) {
      const phase = ((t * 0.35 + i / MIST_COUNT) % 1.0);
      const ang = i * 2.39996;
      const rad = 1.5 + phase * 6.5;
      dummy.position.set(
        -2.0 + Math.cos(ang) * rad,
        0.8 + phase * 5.8,
        -14.5 + Math.sin(ang) * rad * 0.7
      );
      const sc = (1.2 + phase * 2.8) * Math.sin(phase * Math.PI);
      dummy.scale.set(sc * 1.4, sc * 0.85, sc * 1.4);
      dummy.rotation.y = t * 0.2 + i;
      dummy.updateMatrix();
      mistInst.setMatrixAt(i, dummy.matrix);
    }
    mistInst.instanceMatrix.needsUpdate = true;
  }
  updateMist(0);
  group.add(mistInst);

  return { group, updateMist };
}

// G. Living Details: 40 Soaring Seabirds + Drifting Chimney Smoke Wisps + Islander Mesh
export function buildLivingDetails(chimneyTips) {
  // 1. Soaring Seabirds (40 instanced V-wing gulls)
  const birdGeo = mergeBaked([
    bakePart(new THREE.BoxGeometry(0.18, 0.12, 0.55), 0xf6f6f4, mat4(0, 0, 0)),
    bakePart(new THREE.BoxGeometry(0.95, 0.04, 0.24), 0xf0f2f5, mat4(-0.48, 0.08, 0, 0, 0, -0.22)),
    bakePart(new THREE.BoxGeometry(0.95, 0.04, 0.24), 0xf0f2f5, mat4( 0.48, 0.08, 0, 0, 0,  0.22))
  ]);
  const birdMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 });
  const BIRD_COUNT = 40;
  const birds = new THREE.InstancedMesh(birdGeo, birdMat, BIRD_COUNT);
  birds.frustumCulled = false;

  // 2. Chimney Smoke Wisps
  const smokeGeo = new THREE.IcosahedronGeometry(0.45, 0);
  const smokeMat = new THREE.MeshBasicMaterial({ color: 0xe6e9ee, transparent: true, opacity: 0.28, depthWrite: false });
  const SMOKE_PER_CHIMNEY = 4;
  const smokeCount = Math.max(1, chimneyTips.length * SMOKE_PER_CHIMNEY);
  const smoke = new THREE.InstancedMesh(smokeGeo, smokeMat, smokeCount);

  const dummy = new THREE.Object3D();
  function update(t, windDir) {
    // Update soaring seabirds circling lighthouse, harbor & citadel
    for (let i = 0; i < BIRD_COUNT; i++) {
      const hub = i < 16 ? ANCHORS.lighthouse : i < 30 ? { x: 0, z: 54 } : ANCHORS.citadel;
      const rad = 16 + (i % 7) * 5.5;
      const speed = 0.22 + (i % 5) * 0.04;
      const ang = t * speed + i * 1.37;
      const bx = hub.x + Math.cos(ang) * rad;
      const bz = hub.z + Math.sin(ang) * rad;
      const by = (i < 16 ? 26 : i < 30 ? 18 : 42) + Math.sin(t * 0.8 + i) * 3.2;
      dummy.position.set(bx, by, bz);
      dummy.rotation.set(0, -ang, Math.sin(t * 6.5 + i * 2.1) * 0.25);
      dummy.scale.setScalar(0.85 + (i % 3) * 0.18);
      dummy.updateMatrix();
      birds.setMatrixAt(i, dummy.matrix);
    }
    birds.instanceMatrix.needsUpdate = true;

    // Update chimney smoke wisps
    let idx = 0;
    for (let c = 0; c < chimneyTips.length; c++) {
      const tip = chimneyTips[c];
      for (let k = 0; k < SMOKE_PER_CHIMNEY; k++) {
        const p = (t * 0.28 + (c * 0.19) + k / SMOKE_PER_CHIMNEY) % 1.0;
        dummy.position.set(
          tip.x + windDir.x * p * 3.6 + Math.sin(t + c + k) * 0.25,
          tip.y + p * 4.8,
          tip.z + windDir.y * p * 3.6
        );
        const sc = (0.45 + p * 1.65) * Math.sin(p * Math.PI);
        dummy.scale.setScalar(Math.max(0.01, sc));
        dummy.rotation.set(p * 2, p * 3, 0);
        dummy.updateMatrix();
        smoke.setMatrixAt(idx++, dummy.matrix);
      }
    }
    smoke.instanceMatrix.needsUpdate = true;
  }
  update(0, { x: 0.8, y: 0.5 });

  // 3. Stylized Islander Geometry (for 500 instanced autonomous Grove PeopleSim citizens)
  const islanderGeo = mergeBaked([
    bakePart(new THREE.CylinderGeometry(0.14, 0.17, 0.52, 6), 0x3b424c, mat4(0, 0.26, 0)),
    bakePart(new THREE.CylinderGeometry(0.17, 0.15, 0.50, 6), 0xffffff, mat4(0, 0.76, 0)),
    bakePart(new THREE.SphereGeometry(0.15, 7, 6), 0xf0c9a4, mat4(0, 1.15, 0))
  ]);

  return { birds, smoke, islanderGeo, update };
}
