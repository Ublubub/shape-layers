// Pure building-manual engine: part phase ordering, identical-layer collapsing (Repeat ×N),
// per-step block callout palettes, and straight wall-length run detection for 2D blueprints.
// No DOM / Three.js dependency so it can be unit-tested in Node.

import { BLOCKS, FULL, BOTTOM, TOP, STAIR, CUSTOM } from './blocks.js';
import { stateColor } from './blockstates.js';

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

// Unit-direction camera offset for 3D compass presets at an exact orbit distance.
// Preserving `distance` lets compass buttons (NW/NE/SE/SW/Top) swing cleanly without losing zoom.
export function presetCameraOffset(preset = 'se', distance = 20) {
  const d = Math.max(0.001, Number.isFinite(distance) ? distance : 20);
  let dx, dy, dz;
  if (preset === 'top') {
    // Nearly straight down from above (slight south tilt so north stays up)
    dx = 0; dy = 1.45; dz = 0.08;
  } else {
    const dirs = {
      se: [1, 1],
      sw: [-1, 1],
      nw: [-1, -1],
      ne: [1, -1],
    };
    const [sx, sz] = dirs[preset] || dirs.se;
    dx = sx * 0.78;
    dy = 0.92;
    dz = sz * 0.78;
  }
  const len = Math.hypot(dx, dy, dz);
  return { x: (dx / len) * d, y: (dy / len) * d, z: (dz / len) * d };
}

// Convert build-local (x, y, z) into real Minecraft F3 coordinates using an optional world origin offset.
export function formatWorldCoords(x, y, z, origin = null) {
  const ox = origin && Number.isFinite(origin.x) ? Math.trunc(origin.x) : 0;
  const oy = origin && Number.isFinite(origin.y) ? Math.trunc(origin.y) : 0;
  const oz = origin && Number.isFinite(origin.z) ? Math.trunc(origin.z) : 0;
  const wx = x + ox;
  const wy = y + oy;
  const wz = z + oz;
  const isOffset = ox !== 0 || oy !== 0 || oz !== 0;
  const text = isOffset ? `X ${wx}, Y ${wy}, Z ${wz}` : `x ${wx}, y ${wy}, z ${wz}`;
  return { x: wx, y: wy, z: wz, isOffset, text };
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


