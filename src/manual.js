// Pure building-manual engine: part phase ordering, identical-layer collapsing (Repeat ×N),
// per-step block callout palettes, and straight wall-length run detection for 2D blueprints.
// No DOM / Three.js dependency so it can be unit-tested in Node.

import { BLOCKS, FULL, BOTTOM, TOP, STAIR, CUSTOM, stairInfo } from './blocks.js';
import { stateColor, parseState, shapeFamily } from './blockstates.js';

// Natural ground-up construction phase ordering for architectural part names.
const PHASE_RANK = [
  [/foundation|plinth|terrace|base/i, 10],
  [/ground\s*floor|curtain\s*wall|walls|nave|hall/i, 20],
  [/transept|chancel|keep|throne|upper\s*floor/i, 30],
  [/interior|porch|gatehouse/i, 40],
  [/exterior|detail|opening|portal|window/i, 50],
  [/roof/i, 60],
  [/framing|truss|buttress/i, 70],
  [/tower|turret/i, 80],
  [/spire|fl[eè]che|crown/i, 90],
];

export function partPhaseRank(name = '') {
  for (const [re, rank] of PHASE_RANK) if (re.test(name)) return rank;
  return 55;
}

// Sort unique non-empty group names into logical ground-up construction phases (stable within equal rank).
export function orderBuildParts(names) {
  const uniq = [];
  const seen = new Set();
  for (const raw of names || []) {
    const n = (raw || '').trim() || 'Structure';
    if (!seen.has(n)) { seen.add(n); uniq.push(n); }
  }
  return uniq
    .map((name, idx) => ({ name, idx, rank: partPhaseRank(name) }))
    .sort((a, b) => a.rank - b.rank || a.idx - b.idx)
    .map((x) => x.name);
}

// Visibility role of cell `idx` under a manual part filter:
//   'active'  -> currently being built in this phase/selection
//   'context' -> already built earlier (or rest of building ghost in isolate mode)
//   'hidden'  -> not shown
export function cellRole(v, idx, filter) {
  if (!v || !v.kind[idx]) return 'hidden';
  if (!filter || filter.mode === 'all' || !v.part) return 'active';
  const p = v.part[idx] || 1;
  const target = filter.partIndex || 1;
  if (filter.mode === 'phase') {
    if (p === target) return 'active';
    if (p < target) return 'context';
    return 'hidden';
  }
  if (filter.mode === 'isolate') {
    if (p === target) return 'active';
    return filter.showContext ? 'context' : 'hidden';
  }
  return 'active';
}

// Canonical grouping key for a voxel's block type (merges bottom & top slabs into one slab item,
// merges different stair rotations into one stair item, and merges blockstate variants by base ID).
export function cellBlockKey(v, i) {
  const k = v.kind[i];
  if (!k) return '';
  if (k === CUSTOM) {
    const base = String(v.custom[v.meta[i]] || '').split('[')[0];
    return `c:${base}`;
  }
  const kg = k === FULL ? 'full' : k === STAIR ? 'stair' : 'slab';
  return `m:${v.mat[i]}:${kg}`;
}

export function cellBlockInfo(v, i) {
  const k = v.kind[i];
  if (!k) return null;
  if (k === CUSTOM) {
    const raw = String(v.custom[v.meta[i]] || '');
    const base = raw.split('[')[0];
    const clean = base.replace(/^minecraft:/, '').replace(/_/g, ' ');
    const label = clean.replace(/\b\w/g, (c) => c.toUpperCase());
    return { key: `c:${base}`, blockId: base, label, color: stateColor(raw), custom: true };
  }
  const b = BLOCKS[v.mat[i]] || BLOCKS[0];
  if (k === FULL) return { key: `m:${v.mat[i]}:full`, blockId: b.full, label: b.name, color: b.color, custom: false };
  if (k === STAIR) return { key: `m:${v.mat[i]}:stair`, blockId: b.stairs || b.full, label: `${b.name} Stairs`, color: b.color, custom: false };
  return { key: `m:${v.mat[i]}:slab`, blockId: b.slab || b.full, label: `${b.name} Slab`, color: b.color, custom: false };
}

// Per-part statistics (voxel counts, vertical Y range, and XZ footprint).
export function computePartStats(v) {
  const names = (v && Array.isArray(v.parts) && v.parts.length) ? v.parts : ['Structure'];
  const stats = names.map((name, i) => ({
    partIndex: i + 1,
    name,
    count: 0,
    yMin: Infinity,
    yMax: -1,
    xMin: Infinity,
    xMax: -1,
    zMin: Infinity,
    zMax: -1,
  }));
  if (!v) return stats;
  const { W, H, D, kind, part } = v;
  const WD = W * D;
  for (let y = 0; y < H; y++) {
    const yBase = y * WD;
    for (let z = 0; z < D; z++) {
      const zBase = yBase + z * W;
      for (let x = 0; x < W; x++) {
        const idx = zBase + x;
        if (!kind[idx]) continue;
        const pi = Math.max(1, Math.min(stats.length, (part ? part[idx] : 1) || 1)) - 1;
        const st = stats[pi];
        st.count++;
        if (y < st.yMin) st.yMin = y;
        if (y > st.yMax) st.yMax = y;
        if (x < st.xMin) st.xMin = x;
        if (x > st.xMax) st.xMax = x;
        if (z < st.zMin) st.zMin = z;
        if (z > st.zMax) st.zMax = z;
      }
    }
  }
  return stats.filter((s) => s.count > 0);
}

// Sorted list of active block types used across layers [yStart..yEnd] under `filter`.
export function layerBlockPalette(v, yStart, yEnd = yStart, filter = null) {
  if (!v) return [];
  const { W, H, D, kind } = v;
  const WD = W * D;
  const y0 = Math.max(0, Math.min(H - 1, yStart));
  const y1 = Math.max(y0, Math.min(H - 1, yEnd));
  const map = new Map();
  for (let y = y0; y <= y1; y++) {
    const start = y * WD;
    const end = start + WD;
    for (let i = start; i < end; i++) {
      if (!kind[i] || cellRole(v, i, filter) !== 'active') continue;
      const key = cellBlockKey(v, i);
      let entry = map.get(key);
      if (!entry) {
        const info = cellBlockInfo(v, i);
        entry = { ...info, count: 0 };
        map.set(key, entry);
      }
      entry.count++;
    }
  }
  const layers = y1 - y0 + 1;
  return [...map.values()]
    .map((e) => ({ ...e, perLayer: Math.round(e.count / layers) }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
}

// Compare two layers for exact active-cell equality (used to collapse repeated wall layers into "×N tall").
function layersEqual(v, yA, yB, filter) {
  const { W, D, kind, mat, meta } = v;
  const WD = W * D;
  const offA = yA * WD;
  const offB = yB * WD;
  for (let i = 0; i < WD; i++) {
    const a = offA + i;
    const b = offB + i;
    const aAct = kind[a] && cellRole(v, a, filter) === 'active';
    const bAct = kind[b] && cellRole(v, b, filter) === 'active';
    if (aAct !== bAct) return false;
    if (!aAct) continue;
    if (kind[a] !== kind[b] || mat[a] !== mat[b] || meta[a] !== meta[b]) return false;
  }
  return true;
}

// Build the ordered list of manual steps for the current filter.
// When `groupIdentical` is true, consecutive identical active layers collapse into one step with `count > 1`.
export function buildManualSteps(v, { filter = null, groupIdentical = true } = {}) {
  if (!v) return { steps: [], totalActiveBlocks: 0, yMin: 0, yMax: 0 };
  const { W, H, D, kind } = v;
  const WD = W * D;
  const activeYs = [];
  const layerCounts = new Int32Array(H);
  let totalActiveBlocks = 0;

  for (let y = 0; y < H; y++) {
    let n = 0;
    const start = y * WD;
    const end = start + WD;
    for (let i = start; i < end; i++) {
      if (kind[i] && cellRole(v, i, filter) === 'active') n++;
    }
    layerCounts[y] = n;
    totalActiveBlocks += n;
    if (n > 0) activeYs.push(y);
  }

  const steps = [];
  for (let idx = 0; idx < activeYs.length; idx++) {
    const yStart = activeYs[idx];
    let yEnd = yStart;
    if (groupIdentical) {
      while (idx + 1 < activeYs.length && activeYs[idx + 1] === yEnd + 1 && layersEqual(v, yStart, activeYs[idx + 1], filter)) {
        yEnd = activeYs[++idx];
      }
    }
    const count = yEnd - yStart + 1;
    const perLayerBlocks = layerCounts[yStart];
    steps.push({
      stepNum: steps.length + 1,
      yStart,
      yEnd,
      count,
      perLayerBlocks,
      blocks: perLayerBlocks * count,
      palette: layerBlockPalette(v, yStart, yEnd, filter),
    });
  }

  return {
    steps,
    totalActiveBlocks,
    yMin: activeYs.length ? activeYs[0] : 0,
    yMax: activeYs.length ? activeYs[activeYs.length - 1] : 0,
  };
}

// Find the step covering layer `y` exactly, or -1 if `y` has no active blocks in `steps`.
export function findStepAtLayer(steps, y) {
  if (!steps || !steps.length) return -1;
  return steps.findIndex((s) => y >= s.yStart && y <= s.yEnd);
}

// Find the next/previous step index relative to layer `y`, even when `y` is outside
// or between the active layers of an isolated part.
export function findAdjacentStepIndex(steps, y, delta) {
  if (!steps || !steps.length) return -1;
  const cur = findStepAtLayer(steps, y);
  if (cur >= 0) {
    const next = cur + (delta >= 0 ? 1 : -1);
    return (next >= 0 && next < steps.length) ? next : -1;
  }
  if (delta >= 0) {
    return steps.findIndex((s) => s.yStart > y);
  }
  for (let i = steps.length - 1; i >= 0; i--) {
    if (steps[i].yEnd < y) return i;
  }
  return -1;
}

// Find the nearest step index to layer `y` (exact match if covered, else closest boundary).
export function findNearestStepIndex(steps, y) {
  if (!steps || !steps.length) return -1;
  const exact = findStepAtLayer(steps, y);
  if (exact >= 0) return exact;
  let bestIdx = 0;
  let bestDist = Infinity;
  for (let i = 0; i < steps.length; i++) {
    const s = steps[i];
    const dist = y < s.yStart ? (s.yStart - y) : (y - s.yEnd);
    if (dist < bestDist) {
      bestDist = dist;
      bestIdx = i;
    }
  }
  return bestIdx;
}

// Find straight outer/wall block runs of length >= minLen on layer `y` to draw helpful
// numeric dimension callouts (like "15", "7", "5") directly on the 2D top-down blueprint.
export function computeRunLengths(v, y, filter = null, { minLen = 3, maxLabels = 36 } = {}) {
  if (!v || y < 0 || y >= v.H) return [];
  const { W, D, kind } = v;
  const WD = W * D;
  const base = y * WD;
  const activeAt = (x, z) => {
    if (x < 0 || z < 0 || x >= W || z >= D) return false;
    const idx = base + x + z * W;
    return !!kind[idx] && cellRole(v, idx, filter) === 'active';
  };

  const candidates = [];

  // Horizontal runs along X that form an exposed North or South edge (so solid floor slabs don't spam every row)
  for (let z = 0; z < D; z++) {
    let x = 0;
    while (x < W) {
      if (!activeAt(x, z)) { x++; continue; }
      const x0 = x;
      let openN = 0, openS = 0;
      while (x < W && activeAt(x, z)) {
        if (!activeAt(x, z - 1)) openN++;
        if (!activeAt(x, z + 1)) openS++;
        x++;
      }
      const len = x - x0;
      if (len >= minLen && (openN >= Math.ceil(len * 0.7) || openS >= Math.ceil(len * 0.7))) {
        const side = openN >= openS ? 'n' : 's';
        candidates.push({
          axis: 'x',
          x0,
          x1: x - 1,
          z0: z,
          z1: z,
          midX: (x0 + x) / 2,
          midZ: z + (side === 'n' ? -0.35 : 1.35),
          len,
          side,
        });
      }
    }
  }

  // Vertical runs along Z that form an exposed West or East edge
  for (let x = 0; x < W; x++) {
    let z = 0;
    while (z < D) {
      if (!activeAt(x, z)) { z++; continue; }
      const z0 = z;
      let openW = 0, openE = 0;
      while (z < D && activeAt(x, z)) {
        if (!activeAt(x - 1, z)) openW++;
        if (!activeAt(x + 1, z)) openE++;
        z++;
      }
      const len = z - z0;
      if (len >= minLen && (openW >= Math.ceil(len * 0.7) || openE >= Math.ceil(len * 0.7))) {
        const side = openW >= openE ? 'w' : 'e';
        candidates.push({
          axis: 'z',
          x0: x,
          x1: x,
          z0,
          z1: z - 1,
          midX: x + (side === 'w' ? -0.35 : 1.35),
          midZ: (z0 + z) / 2,
          len,
          side,
        });
      }
    }
  }

  // Prefer longest runs first and suppress labels that would overlap each other
  candidates.sort((a, b) => b.len - a.len);
  const picked = [];
  for (const c of candidates) {
    if (picked.length >= maxLabels) break;
    const tooClose = picked.some((p) => Math.hypot(p.midX - c.midX, p.midZ - c.midZ) < 2.3);
    if (!tooClose) picked.push(c);
  }
  return picked;
}

// Normalize world orientation quarter-turns (clockwise viewed from above: 0=N, 1=E, 2=S, 3=W for blueprint top -z).
export function normalizeWorldRot(rot = 0) {
  const n = Number.isFinite(rot) ? Math.round(rot) : 0;
  return ((n % 4) + 4) % 4;
}

const CARDINAL_ORDER = ['n', 'e', 's', 'w'];
const DIAGONAL_ORDER = ['nw', 'ne', 'se', 'sw'];

// 2D blueprint axis metadata for a given world orientation (`rot` = 0..3).
export function worldAxisInfo(rot = 0) {
  const r = normalizeWorldRot(rot);
  if (r === 1) return { rot: 1, topDir: 'E', topLabel: 'East (+X)', northArrow: '←', uAxis: 'Z', uSign: 1, vAxis: 'X', vSign: -1, header: 'N ←  Z →  X ↑' };
  if (r === 2) return { rot: 2, topDir: 'S', topLabel: 'South (+Z)', northArrow: '↓', uAxis: 'X', uSign: -1, vAxis: 'Z', vSign: -1, header: 'N ↓  X ←  Z ↑' };
  if (r === 3) return { rot: 3, topDir: 'W', topLabel: 'West (−X)', northArrow: '→', uAxis: 'Z', uSign: -1, vAxis: 'X', vSign: 1, header: 'N →  Z ←  X ↓' };
  return { rot: 0, topDir: 'N', topLabel: 'North (−Z)', northArrow: '↑', uAxis: 'X', uSign: 1, vAxis: 'Z', vSign: 1, header: 'N ↑  X →  Z ↓' };
}

// Unit-direction camera offset for 3D compass presets at an exact orbit distance.
// Preserving `distance` lets compass buttons (N/E/S/W/NW/NE/SE/SW/Top) swing cleanly without losing zoom.
// `worldRot` (0..3) maps world compass directions onto the local voxel scene axes.
export function presetCameraOffset(preset = 'se', distance = 20, worldRot = 0) {
  const d = Math.max(0.001, Number.isFinite(distance) ? distance : 20);
  const r = normalizeWorldRot(worldRot);
  const cardinals = {
    n: [0, -1],
    s: [0, 1],
    e: [1, 0],
    w: [-1, 0],
  };
  let dx, dy, dz;
  if (preset === 'top') {
    // Nearly straight down from above with a slight World-South tilt so World North stays at screen top
    const localSouth = CARDINAL_ORDER[(2 - r + 4) % 4];
    const [sx, sz] = cardinals[localSouth];
    dx = sx * 0.08; dy = 1.45; dz = sz * 0.08;
  } else if (preset === 'n' || preset === 's' || preset === 'e' || preset === 'w') {
    // Cardinal face-on elevated view looking from that World compass side toward the center
    const localDir = CARDINAL_ORDER[(CARDINAL_ORDER.indexOf(preset) - r + 4) % 4];
    const [cx, cz] = cardinals[localDir];
    dx = cx * 1.05;
    dy = 0.78;
    dz = cz * 1.05;
  } else {
    const dirs = {
      se: [1, 1],
      sw: [-1, 1],
      nw: [-1, -1],
      ne: [1, -1],
    };
    const diagIdx = DIAGONAL_ORDER.indexOf(preset);
    const localDiag = diagIdx >= 0 ? DIAGONAL_ORDER[(diagIdx - r + 4) % 4] : 'se';
    const [sx, sz] = dirs[localDiag] || dirs.se;
    dx = sx * 0.78;
    dy = 0.92;
    dz = sz * 0.78;
  }
  const len = Math.hypot(dx, dy, dz);
  return { x: (dx / len) * d, y: (dy / len) * d, z: (dz / len) * d };
}

// Compute CSS rotation degrees for a 2D HUD compass ring so its North (12 o'clock) marker
// points in the exact screen direction of World North from the current 3D camera orbit.
export function computeCompassHeadingDeg(camX, camZ, targetX = 0, targetZ = 0, worldRot = 0) {
  const vx = (Number.isFinite(camX) ? camX : 0) - (Number.isFinite(targetX) ? targetX : 0);
  const vz = (Number.isFinite(camZ) ? camZ : 0) - (Number.isFinite(targetZ) ? targetZ : 0);
  const r = normalizeWorldRot(worldRot);
  const baseDeg = Math.hypot(vx, vz) < 1e-6 ? 0 : (Math.atan2(vx, vz) * 180) / Math.PI;
  let deg = baseDeg - r * 90;
  while (deg <= -180) deg += 360;
  while (deg > 180) deg -= 360;
  return deg;
}

// Convert build-local (x, y, z) into real Minecraft F3 coordinates using an optional world origin offset + rotation.
export function formatWorldCoords(x, y, z, origin = null) {
  const ox = origin && Number.isFinite(origin.x) ? Math.trunc(origin.x) : 0;
  const oy = origin && Number.isFinite(origin.y) ? Math.trunc(origin.y) : 0;
  const oz = origin && Number.isFinite(origin.z) ? Math.trunc(origin.z) : 0;
  const rot = normalizeWorldRot(origin && origin.rot);
  let dx = x, dz = z;
  if (rot === 1) { dx = -z; dz = x; }
  else if (rot === 2) { dx = -x; dz = -z; }
  else if (rot === 3) { dx = z; dz = -x; }
  const wx = dx + ox;
  const wy = y + oy;
  const wz = dz + oz;
  const isOffset = ox !== 0 || oy !== 0 || oz !== 0 || rot !== 0;
  const text = isOffset ? `X ${wx}, Y ${wy}, Z ${wz}` : `x ${wx}, y ${wy}, z ${wz}`;
  return { x: wx, y: wy, z: wz, rot, isOffset, text };
}

// Compute inclusive block span, axis deltas, and diagonal length for the 2D Shift+Drag measure tool.
export function computeMeasureStats(a, b, mode = 'top') {
  const du = Math.abs(b.u - a.u);
  const dv = Math.abs(b.v - a.v);
  const spanU = du + 1;
  const spanV = dv + 1;
  const diag = Math.hypot(du, dv);
  const axisU = mode === 'side' ? 'z' : 'x';
  const axisV = mode === 'top' ? 'z' : 'y';
  let label;
  if (du === 0 && dv === 0) {
    label = '1 block';
  } else if (dv === 0) {
    label = `${spanU} blocks (Δ${axisU} ${du})`;
  } else if (du === 0) {
    label = `${spanV} blocks (Δ${axisV} ${dv})`;
  } else {
    label = `${spanU} × ${spanV} blocks (Δ${axisU} ${du}, Δ${axisV} ${dv} · diag ${diag.toFixed(1)})`;
  }
  return { du, dv, spanU, spanV, diag, blocks: spanU * spanV, axisU, axisV, label };
}

// Clamp the Split-mode 2D/3D divider ratio to a safe usable range [0.22, 0.78].
export function clampSplitRatio(ratio) {
  const n = Number(ratio);
  if (!Number.isFinite(n)) return 0.5;
  return Math.max(0.22, Math.min(0.78, n));
}

// Find a walkable ground-floor eye-height (1.62m) spawn point for First-Person Walkthrough mode.
// Prefers a hollow ground-floor interior spot near the entrance looking toward the center of the build.
export function findWalkSpawn(v) {
  if (!v || !v.W || !v.H || !v.D) return { x: 0, y: 2.62, z: 12, yaw: 0, pitch: 0 };
  const { W, H, D, kind } = v;
  const WD = W * D;
  const at = (x, y, z) => {
    if (x < 0 || x >= W || y < 0 || y >= H || z < 0 || z >= D) return 0;
    return kind[x + z * W + y * WD];
  };
  const cx = Math.floor(W / 2);
  const cz = Math.floor(D / 2);

  // Search from south-center inward, then radially around center, for a solid floor at y in [0..4]
  // with at least 2 air blocks above it.
  const isStandable = (x, y, z) => at(x, y, z) && !at(x, y + 1, z) && !at(x, y + 2, z);

  // 1) Try near the southern interior / entrance corridor (facing north toward center)
  for (let z = Math.min(D - 2, cz + Math.ceil(D * 0.35)); z >= 1; z--) {
    for (let dx = 0; dx <= Math.min(6, Math.floor(W / 2)); dx++) {
      for (const sx of dx === 0 ? [0] : [-dx, dx]) {
        const x = cx + sx;
        if (x < 1 || x >= W - 1) continue;
        for (let y = 0; y <= Math.min(3, H - 3); y++) {
          if (isStandable(x, y, z)) {
            const wx = x - W / 2 + 0.5;
            const wy = y + 1 + 1.62;
            const wz = z - D / 2 + 0.5;
            const yaw = Math.atan2(-(0 - wx), -(0 - wz));
            return { x: wx, y: wy, z: wz, yaw, pitch: 0.04, cell: { x, y: y + 1, z } };
          }
        }
      }
    }
  }

  // 2) Fallback: just outside the south front looking directly at the center
  return {
    x: 0,
    y: 2.62,
    z: D / 2 + 4,
    yaw: 0,
    pitch: 0.08,
    cell: { x: cx, y: 1, z: D - 1 },
  };
}

function cleanIdSimple(raw) {
  return String(raw || '').replace(/^minecraft:/, '').split('[')[0].trim();
}

const WOOD_STEMS = ['oak', 'spruce', 'birch', 'jungle', 'acacia', 'dark_oak', 'mangrove', 'cherry', 'bamboo', 'crimson', 'warped', 'pale_oak'];
const STONE_FAMILY_STEMS = [
  ['stone_bricks', 'stone_brick'],
  ['mossy_stone_bricks', 'mossy_stone_brick'],
  ['deepslate_bricks', 'deepslate_brick'],
  ['deepslate_tiles', 'deepslate_tile'],
  ['cobbled_deepslate', 'cobbled_deepslate'],
  ['polished_deepslate', 'polished_deepslate'],
  ['polished_blackstone_bricks', 'polished_blackstone_brick'],
  ['polished_blackstone', 'polished_blackstone'],
  ['blackstone', 'blackstone'],
  ['tuff_bricks', 'tuff_brick'],
  ['polished_tuff', 'polished_tuff'],
  ['tuff', 'tuff'],
  ['cobblestone', 'cobblestone'],
  ['mossy_cobblestone', 'mossy_cobblestone'],
  ['andesite', 'andesite'],
  ['polished_andesite', 'polished_andesite'],
  ['diorite', 'diorite'],
  ['polished_diorite', 'polished_diorite'],
  ['granite', 'granite'],
  ['polished_granite', 'polished_granite'],
  ['sandstone', 'sandstone'],
  ['smooth_sandstone', 'smooth_sandstone'],
  ['red_sandstone', 'red_sandstone'],
  ['bricks', 'brick'],
  ['mud_bricks', 'mud_brick'],
  ['nether_bricks', 'nether_brick'],
  ['red_nether_bricks', 'red_nether_brick'],
  ['end_stone_bricks', 'end_stone_brick'],
  ['prismarine_bricks', 'prismarine_brick'],
  ['prismarine', 'prismarine'],
  ['quartz_block', 'quartz'],
  ['purpur_block', 'purpur'],
  ['waxed_cut_copper', 'waxed_cut_copper'],
  ['waxed_exposed_cut_copper', 'waxed_exposed_cut_copper'],
  ['waxed_weathered_cut_copper', 'waxed_weathered_cut_copper'],
  ['waxed_oxidized_cut_copper', 'waxed_oxidized_cut_copper'],
];

const GLASS_COLORS = [
  'white', 'light_gray', 'gray', 'black', 'brown', 'red', 'orange', 'yellow',
  'lime', 'green', 'cyan', 'light_blue', 'blue', 'purple', 'magenta', 'pink',
];

function familyForBlock(id) {
  const cid = cleanIdSimple(id);
  for (const [full, stem] of STONE_FAMILY_STEMS) {
    if (cid === full || cid === `${stem}_stairs` || cid === `${stem}_slab` || cid === `${stem}_wall`) {
      return { kind: 'stone', full, stem };
    }
  }
  for (const w of WOOD_STEMS) {
    if (
      cid === `${w}_planks` || cid === `${w}_stairs` || cid === `${w}_slab` ||
      cid === `${w}_fence` || cid === `${w}_fence_gate` || cid === `${w}_trapdoor` || cid === `${w}_door`
    ) {
      return { kind: 'wood', full: `${w}_planks`, stem: w };
    }
  }
  const glassMatch = cid.match(/^([a-z_]+)_stained_glass(_pane)?$/);
  if (glassMatch) {
    return { kind: 'glass', color: glassMatch[1], full: `${glassMatch[1]}_stained_glass`, stem: `${glassMatch[1]}_stained_glass` };
  }
  return null;
}

// Expand a single swap (fromId -> toId) into matching family variants (full, stairs, slab, wall / fence / pane)
// when both blocks belong to compatible architectural families.
export function expandFamilySwaps(fromId, toId) {
  const f = cleanIdSimple(fromId);
  const t = cleanIdSimple(toId);
  const out = {};
  if (!f || !t || f === t) return out;
  out[f] = t;

  const ff = familyForBlock(f);
  const tf = familyForBlock(t);
  if (!ff || !tf || ff.kind !== tf.kind) return out;

  if (ff.kind === 'stone') {
    out[ff.full] = tf.full;
    out[`${ff.stem}_stairs`] = `${tf.stem}_stairs`;
    out[`${ff.stem}_slab`] = `${tf.stem}_slab`;
    // Only map walls when target stem is a wall-bearing stone family
    const noWall = new Set(['polished_andesite', 'polished_diorite', 'polished_granite', 'smooth_sandstone', 'quartz', 'purpur', 'prismarine_brick', 'waxed_cut_copper', 'waxed_exposed_cut_copper', 'waxed_weathered_cut_copper', 'waxed_oxidized_cut_copper']);
    if (!noWall.has(ff.stem) && !noWall.has(tf.stem)) {
      out[`${ff.stem}_wall`] = `${tf.stem}_wall`;
    }
  } else if (ff.kind === 'wood') {
    out[`${ff.stem}_planks`] = `${tf.stem}_planks`;
    out[`${ff.stem}_stairs`] = `${tf.stem}_stairs`;
    out[`${ff.stem}_slab`] = `${tf.stem}_slab`;
    out[`${ff.stem}_fence`] = `${tf.stem}_fence`;
    out[`${ff.stem}_fence_gate`] = `${tf.stem}_fence_gate`;
    out[`${ff.stem}_trapdoor`] = `${tf.stem}_trapdoor`;
    out[`${ff.stem}_door`] = `${tf.stem}_door`;
  } else if (ff.kind === 'glass') {
    out[`${ff.color}_stained_glass`] = `${tf.color}_stained_glass`;
    out[`${ff.color}_stained_glass_pane`] = `${tf.color}_stained_glass_pane`;
  }
  return out;
}

// Return curated replacement block IDs matching a source block's form (full, stair, slab, wall, fence, glass, etc.).
export function getSwapCandidates(fromId) {
  const cid = cleanIdSimple(fromId);
  const seen = new Set();
  const list = [];
  const add = (id) => {
    const c = cleanIdSimple(id);
    if (!c || c === cid || seen.has(c)) return;
    seen.add(c);
    list.push(c);
  };

  if (cid.endsWith('_stained_glass_pane') || cid === 'glass_pane') {
    add('glass_pane');
    for (const c of GLASS_COLORS) add(`${c}_stained_glass_pane`);
    add('iron_bars');
    return list;
  }
  if (cid.endsWith('_stained_glass') || cid === 'glass' || cid === 'tinted_glass') {
    add('glass'); add('tinted_glass');
    for (const c of GLASS_COLORS) add(`${c}_stained_glass`);
    return list;
  }
  if (cid.endsWith('_stairs')) {
    for (const b of BLOCKS) if (b.stairs) add(b.stairs);
    for (const [, stem] of STONE_FAMILY_STEMS) add(`${stem}_stairs`);
    for (const w of WOOD_STEMS) add(`${w}_stairs`);
    return list;
  }
  if (cid.endsWith('_slab')) {
    for (const b of BLOCKS) if (b.slab) add(b.slab);
    for (const [, stem] of STONE_FAMILY_STEMS) add(`${stem}_slab`);
    for (const w of WOOD_STEMS) add(`${w}_slab`);
    return list;
  }
  if (cid.endsWith('_wall')) {
    const noWall = new Set(['polished_andesite', 'polished_diorite', 'polished_granite', 'smooth_sandstone', 'quartz', 'purpur', 'prismarine_brick', 'waxed_cut_copper', 'waxed_exposed_cut_copper', 'waxed_weathered_cut_copper', 'waxed_oxidized_cut_copper']);
    for (const [, stem] of STONE_FAMILY_STEMS) if (!noWall.has(stem)) add(`${stem}_wall`);
    return list;
  }
  if (cid.endsWith('_fence_gate')) {
    for (const w of WOOD_STEMS) add(`${w}_fence_gate`);
    return list;
  }
  if (cid.endsWith('_fence')) {
    for (const w of WOOD_STEMS) add(`${w}_fence`);
    add('nether_brick_fence');
    return list;
  }
  if (cid.endsWith('_trapdoor')) {
    for (const w of WOOD_STEMS) add(`${w}_trapdoor`);
    add('iron_trapdoor'); add('copper_trapdoor');
    return list;
  }
  if (cid.endsWith('_door')) {
    for (const w of WOOD_STEMS) add(`${w}_door`);
    add('iron_door');
    return list;
  }
  if (cid.includes('lantern')) {
    add('lantern'); add('soul_lantern'); add('sea_lantern'); add('shroomlight'); add('glowstone');
    return list;
  }

  // Full blocks: all BLOCKS + extra popular stone/wood/building blocks
  for (const b of BLOCKS) add(b.full);
  for (const [full] of STONE_FAMILY_STEMS) add(full);
  for (const w of WOOD_STEMS) {
    add(`${w}_planks`);
    add(`stripped_${w}_log`);
  }
  for (const extra of ['calcite', 'basalt', 'polished_basalt', 'smooth_basalt', 'dripstone_block', 'amethyst_block', 'white_concrete', 'light_gray_concrete', 'gray_concrete', 'black_concrete', 'white_terracotta', 'gray_terracotta', 'cyan_terracotta', 'obsidian', 'crying_obsidian', 'gilded_blackstone', 'cracked_stone_bricks', 'cracked_deepslate_bricks', 'cracked_deepslate_tiles', 'cracked_polished_blackstone_bricks', 'chiseled_polished_blackstone', 'chiseled_nether_bricks']) {
    add(extra);
  }
  return list;
}

// Apply a `{ [fromBlockId]: toBlockId }` swap map to a voxel grid without mutating the source grid.
// Preserves all block orientations, slab halves, stair shapes, wall connections, and architectural part IDs.
export function applyBlockSwaps(v, swaps) {
  if (!v || !swaps || typeof swaps !== 'object') return v;
  const entries = Object.entries(swaps)
    .map(([from, to]) => [cleanIdSimple(from), cleanIdSimple(to)])
    .filter(([from, to]) => from && to && from !== to);
  if (!entries.length) return v;

  const swapMap = new Map(entries);
  const fullToMat = new Map();
  const slabToMat = new Map();
  const stairToMat = new Map();
  BLOCKS.forEach((b, idx) => {
    const fId = cleanIdSimple(b.full);
    const sId = cleanIdSimple(b.slab);
    const stId = cleanIdSimple(b.stairs);
    if (fId && !fullToMat.has(fId)) fullToMat.set(fId, idx);
    if (sId && !slabToMat.has(sId)) slabToMat.set(sId, idx);
    if (stId && !stairToMat.has(stId)) stairToMat.set(stId, idx);
  });

  const kind = new Uint8Array(v.kind);
  const mat = new Uint8Array(v.mat);
  const meta = new Uint16Array(v.meta);
  const custom = (v.custom || []).slice();
  const customIndex = new Map();
  custom.forEach((st, i) => customIndex.set(st, i));
  const ensureCustom = (st) => {
    let idx = customIndex.get(st);
    if (idx === undefined) {
      idx = custom.length;
      custom.push(st);
      customIndex.set(st, idx);
    }
    return idx;
  };

  // Remap existing custom palette entries directly when their base block ID is swapped
  let customChanged = false;
  for (let i = 0; i < custom.length; i++) {
    const raw = custom[i];
    const br = raw.indexOf('[');
    const name = cleanIdSimple(br < 0 ? raw : raw.slice(0, br));
    const target = swapMap.get(name);
    if (target) {
      const props = br < 0 ? '' : raw.slice(br);
      custom[i] = target + props;
      customChanged = true;
    }
  }
  if (customChanged) {
    customIndex.clear();
    custom.forEach((st, i) => { if (!customIndex.has(st)) customIndex.set(st, i); });
  }

  // Remap standard voxel cells (FULL / BOTTOM / TOP / STAIR)
  let anyChanged = customChanged;
  for (let i = 0; i < kind.length; i++) {
    const k = kind[i];
    if (!k || k === CUSTOM) continue;
    const b = BLOCKS[mat[i]] || BLOCKS[0];
    if (k === FULL) {
      const target = swapMap.get(cleanIdSimple(b.full));
      if (!target) continue;
      anyChanged = true;
      const newMat = fullToMat.get(target);
      if (newMat !== undefined) {
        mat[i] = newMat;
      } else {
        kind[i] = CUSTOM;
        meta[i] = ensureCustom(target);
      }
    } else if (k === BOTTOM || k === TOP) {
      const slabId = cleanIdSimple(b.slab || b.full);
      const target = swapMap.get(slabId);
      if (!target) continue;
      anyChanged = true;
      const newMat = slabToMat.get(target);
      if (newMat !== undefined) {
        mat[i] = newMat;
      } else {
        kind[i] = CUSTOM;
        meta[i] = ensureCustom(target.endsWith('_slab') ? `${target}[type=${k === BOTTOM ? 'bottom' : 'top'}]` : target);
      }
    } else if (k === STAIR) {
      const stairId = cleanIdSimple(b.stairs || b.full);
      const target = swapMap.get(stairId);
      if (!target) continue;
      anyChanged = true;
      const newMat = stairToMat.get(target);
      if (newMat !== undefined) {
        mat[i] = newMat;
      } else {
        const s = stairInfo(meta[i]);
        kind[i] = CUSTOM;
        meta[i] = ensureCustom(target.endsWith('_stairs') ? `${target}[facing=${s.facing},half=${s.half},shape=${s.shape}]` : target);
      }
    }
  }

  if (!anyChanged) return v;
  return { ...v, kind, mat, meta, custom };
}

// Determine effective Split-pane orientation ('horizontal' side-by-side vs 'vertical' stacked)
// based on user preference ('auto' | 'horizontal' | 'vertical') and available container width.
export function resolveSplitOrientation(pref = 'auto', containerWidth = 960, stackBelowPx = 700) {
  if (pref === 'horizontal' || pref === 'vertical') return pref;
  const w = Number.isFinite(containerWidth) ? containerWidth : 960;
  return w < stackBelowPx ? 'vertical' : 'horizontal';
}

// Compute next left/right hidden state when toggling a sidebar in docked vs compact overlay-drawer mode.
// In compact mode (<= 1320px), at most one overlay drawer is open at a time so the Building Guide stays clear.
export function togglePanelVisibility(current, side, { compact = false } = {}) {
  const cur = { left: !!(current && current.left), right: !!(current && current.right) };
  if (side === 'left') {
    const nextLeftHidden = !cur.left;
    if (compact && !nextLeftHidden) return { left: false, right: true };
    return { left: nextLeftHidden, right: cur.right };
  }
  if (side === 'right') {
    const nextRightHidden = !cur.right;
    if (compact && !nextRightHidden) return { left: true, right: false };
    return { left: cur.left, right: nextRightHidden };
  }
  return cur;
}

// Form-coded glowing outline palette for active-layer blocks in 3D viewers.
// Distinguishes full blocks, slabs, stairs, walls, and decorative details at a glance.
export const OUTLINE_FORM_ORDER = ['block', 'slab', 'stair', 'wall', 'detail'];

export const OUTLINE_FORMS = {
  block:  { label: 'Block',  dark: '#4dff88', light: '#16a34a' },
  slab:   { label: 'Slab',   dark: '#38e8ff', light: '#0284c7' },
  stair:  { label: 'Stair',  dark: '#ffb830', light: '#d97706' },
  wall:   { label: 'Wall',   dark: '#f472ff', light: '#c026d3' },
  detail: { label: 'Detail', dark: '#ff6b8b', light: '#e11d48' },
};

// Classify a voxel cell into its 3D glowing outline form ('block' | 'slab' | 'stair' | 'wall' | 'detail' | null).
export function classifyOutlineForm(v, idx) {
  if (!v || !v.kind) return null;
  const k = v.kind[idx];
  if (!k) return null;
  if (k === FULL) return 'block';
  if (k === BOTTOM || k === TOP) return 'slab';
  if (k === STAIR) return 'stair';
  if (k === CUSTOM) {
    const raw = String((v.custom && v.custom[v.meta[idx]]) || '');
    const st = parseState(raw);
    const fam = shapeFamily(st.name);
    if (fam === 'air') return null;
    if (fam === 'full') return 'block';
    if (fam === 'slab') return st.props.type === 'double' ? 'block' : 'slab';
    if (fam === 'stairs') return 'stair';
    if (st.name.endsWith('_wall')) return 'wall';
    return 'detail';
  }
  return 'block';
}

// Count active cells in layers [yStart..yEnd] broken down by 3D glowing outline form.
export function countLayerOutlineForms(v, yStart, yEnd = yStart, filter = null) {
  const counts = { block: 0, slab: 0, stair: 0, wall: 0, detail: 0, total: 0 };
  if (!v || !v.kind || !v.H) return counts;
  const { W, H, D, kind } = v;
  const WD = W * D;
  const y0 = Math.max(0, Math.min(H - 1, yStart));
  const y1 = Math.max(y0, Math.min(H - 1, yEnd));
  for (let y = y0; y <= y1; y++) {
    const start = y * WD;
    const end = start + WD;
    for (let i = start; i < end; i++) {
      if (!kind[i] || cellRole(v, i, filter) !== 'active') continue;
      const form = classifyOutlineForm(v, i);
      if (form && counts[form] !== undefined) {
        counts[form]++;
        counts.total++;
      }
    }
  }
  return counts;
}



