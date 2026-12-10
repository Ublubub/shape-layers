import test from 'node:test';
import assert from 'node:assert/strict';
import { voxelize } from '../src/voxelizer.js';
import { FULL, BOTTOM, TOP, STAIR, CUSTOM } from '../src/blocks.js';
import {
  orderBuildParts,
  cellRole,
  cellBlockKey,
  computePartStats,
  layerBlockPalette,
  buildManualSteps,
  findStepAtLayer,
  findAdjacentStepIndex,
  findNearestStepIndex,
  computeRunLengths,
  presetCameraOffset,
  formatWorldCoords,
  computeMeasureStats,
} from '../src/manual.js';

function invBox(cx, cy, cz, sx, sy, sz) {
  // Column-major inverse of Translation(cx,cy,cz) * Scale(sx,sy,sz)
  return [
    1 / sx, 0, 0, 0,
    0, 1 / sy, 0, 0,
    0, 0, 1 / sz, 0,
    -cx / sx, -cy / sy, -cz / sz, 1,
  ];
}

function makeMultiPartTower() {
  // 10x12x10 grid with 3 parts:
  //   Part 1: Foundation (y=0..1, solid 10x2x10)
  //   Part 2: Walls      (y=2..7, 6 identical hollow 8x6x8 wall layers)
  //   Part 3: Spire      (y=8..11, custom stamp cells on top)
  const parts = orderBuildParts(['Spire', 'Walls', 'Foundation']);
  assert.deepEqual(parts, ['Foundation', 'Walls', 'Spire']);

  const W = 10, H = 12, D = 10;
  const WD = W * D;
  const custom = ['minecraft:deepslate_brick_wall[up=true]', 'minecraft:air'];
  const stampCells = [];
  const stampParts = [];
  // Spire custom blocks on layers y=8..11 at center (5,y,5)
  for (let y = 8; y < 12; y++) {
    stampCells.push(5 + 5 * W + y * WD, 0);
    stampParts.push(3);
  }
  // Carve an air doorway at (5, 2, 1) using minecraft:air stamp
  stampCells.push(5 + 1 * W + 2 * WD, 1);
  stampParts.push(2);

  return voxelize({
    dims: [W, H, D],
    origin: [0, 0, 0],
    cell: [1, 1, 1],
    parts,
    shapes: [
      { type: 'box', add: true, mat: 1, part: 1, inv: invBox(5, 1, 5, 10, 2, 10), aabb: [0, 0, 0, 10, 2, 10] },
      { type: 'box', add: true, mat: 2, part: 2, inv: invBox(5, 5, 5, 8, 6, 8), aabb: [1, 2, 1, 9, 8, 9] },
      { type: 'box', add: false, mat: 0, part: 2, inv: invBox(5, 5, 5, 6, 6, 6), aabb: [2, 2, 2, 8, 8, 8] },
    ],
    custom,
    stampCells,
    stampParts,
    options: { slabs: false, stairs: false, hollow: false, threshold: 0.5, quality: 'fast', materialCount: 20 },
  });
}

test('orderBuildParts sorts architectural parts in ground-up build order', () => {
  const ordered = orderBuildParts(['Bell Spire', 'Gothic Roof', 'Foundation', 'Gothic Framing', 'Nave Walls', 'West Towers', 'Foundation']);
  assert.deepEqual(ordered, [
    'Foundation',
    'Nave Walls',
    'Gothic Roof',
    'Gothic Framing',
    'West Towers',
    'Bell Spire',
  ]);
});

test('voxelize tags primitives and stamps with per-voxel part IDs and clears carved air', () => {
  const v = makeMultiPartTower();
  assert.deepEqual(v.parts, ['Foundation', 'Walls', 'Spire']);
  const WD = v.W * v.D;

  // Foundation voxel at (0, 0, 0)
  assert.equal(v.part[0], 1);
  // Wall voxel at (1, 3, 1)
  assert.equal(v.part[1 + 1 * v.W + 3 * WD], 2);
  // Carved air doorway at (5, 2, 1)
  const doorIdx = 5 + 1 * v.W + 2 * WD;
  assert.equal(v.kind[doorIdx], 0);
  assert.equal(v.part[doorIdx], 0);
  // Spire custom stamp voxel at (5, 10, 5)
  const spireIdx = 5 + 5 * v.W + 10 * WD;
  assert.equal(v.kind[spireIdx], CUSTOM);
  assert.equal(v.part[spireIdx], 3);
});

test('computePartStats calculates counts and bounding boxes per part', () => {
  const v = makeMultiPartTower();
  const stats = computePartStats(v);
  assert.equal(stats.length, 3);
  assert.equal(stats[0].name, 'Foundation');
  assert.equal(stats[0].yMin, 0);
  assert.equal(stats[0].yMax, 1);
  assert.equal(stats[0].count, 200);

  assert.equal(stats[1].name, 'Walls');
  assert.equal(stats[1].yMin, 2);
  assert.equal(stats[1].yMax, 7);
  assert.equal(stats[1].xMin, 1);
  assert.equal(stats[1].xMax, 8);

  assert.equal(stats[2].name, 'Spire');
  assert.equal(stats[2].yMin, 8);
  assert.equal(stats[2].yMax, 11);
  assert.equal(stats[2].count, 4);
});

test('cellRole handles Whole Build, Build Order phases, and Isolate Part with/without context', () => {
  const v = makeMultiPartTower();
  const WD = v.W * v.D;
  const fIdx = 0; // part 1
  const wIdx = 1 + 1 * v.W + 3 * WD; // part 2
  const sIdx = 5 + 5 * v.W + 9 * WD; // part 3

  // Whole build
  assert.equal(cellRole(v, fIdx, { mode: 'all' }), 'active');
  assert.equal(cellRole(v, sIdx, { mode: 'all' }), 'active');

  // Phase 2 (Walls): Foundation = context, Walls = active, Spire = hidden
  const phase2 = { mode: 'phase', partIndex: 2 };
  assert.equal(cellRole(v, fIdx, phase2), 'context');
  assert.equal(cellRole(v, wIdx, phase2), 'active');
  assert.equal(cellRole(v, sIdx, phase2), 'hidden');

  // Isolate Part 2 with ghost context
  const isoCtx = { mode: 'isolate', partIndex: 2, showContext: true };
  assert.equal(cellRole(v, fIdx, isoCtx), 'context');
  assert.equal(cellRole(v, wIdx, isoCtx), 'active');
  assert.equal(cellRole(v, sIdx, isoCtx), 'context');

  // Isolate Part 2 without ghost context
  const isoPure = { mode: 'isolate', partIndex: 2, showContext: false };
  assert.equal(cellRole(v, fIdx, isoPure), 'hidden');
  assert.equal(cellRole(v, wIdx, isoPure), 'active');
  assert.equal(cellRole(v, sIdx, isoPure), 'hidden');
});

test('buildManualSteps collapses identical consecutive layers into Repeat xN and includes stamp-only layers', () => {
  const v = makeMultiPartTower();

  const grouped = buildManualSteps(v, { filter: null, groupIdentical: true });
  // y=0..1 identical (x2), y=2 has doorway (x1), y=3..7 identical hollow walls (x5), y=8..11 identical spire (x4)
  assert.equal(grouped.steps.length, 4);
  assert.deepEqual(grouped.steps.map((s) => [s.yStart, s.yEnd, s.count]), [
    [0, 1, 2],
    [2, 2, 1],
    [3, 7, 5],
    [8, 11, 4],
  ]);

  const ungrouped = buildManualSteps(v, { filter: null, groupIdentical: false });
  assert.equal(ungrouped.steps.length, 12);

  // Isolated Spire phase skips empty layers y=0..7 and starts right at y=8..11!
  const spireOnly = buildManualSteps(v, { filter: { mode: 'isolate', partIndex: 3, showContext: true }, groupIdentical: true });
  assert.equal(spireOnly.steps.length, 1);
  assert.equal(spireOnly.steps[0].yStart, 8);
  assert.equal(spireOnly.steps[0].yEnd, 11);
  assert.equal(spireOnly.steps[0].count, 4);
  assert.equal(spireOnly.steps[0].palette[0].label, 'Deepslate Brick Wall');
});

test('cellBlockKey and layerBlockPalette merge slab halves and stair orientations', () => {
  const v = {
    W: 4, H: 1, D: 1,
    kind: new Uint8Array([BOTTOM, TOP, STAIR, STAIR]),
    mat: new Uint8Array([1, 1, 1, 1]),
    meta: new Uint8Array([0, 0, 0x3f, 0x5f]),
    custom: [],
    part: new Uint8Array([1, 1, 1, 1]),
    parts: ['Roof'],
  };
  assert.equal(cellBlockKey(v, 0), cellBlockKey(v, 1));
  assert.equal(cellBlockKey(v, 2), cellBlockKey(v, 3));
  const pal = layerBlockPalette(v, 0, 0);
  assert.equal(pal.length, 2);
  assert.equal(pal[0].count, 2);
  assert.equal(pal[1].count, 2);
});

test('computeRunLengths finds straight exposed wall lengths on hollow layers', () => {
  const v = makeMultiPartTower();
  // Layer y=3 is an 8x8 hollow square wall (x=1..8, z=1..8)
  const runs = computeRunLengths(v, 3);
  assert.ok(runs.length >= 4, `expected at least 4 wall runs, got ${runs.length}`);
  assert.ok(runs.some((r) => r.axis === 'x' && r.len === 8), 'expected horizontal wall run of length 8');
  assert.ok(runs.some((r) => r.axis === 'z' && r.len === 8), 'expected vertical wall run of length 8');
});

test('findStepAtLayer, findAdjacentStepIndex, and findNearestStepIndex preserve current Y across part/mode switches', () => {
  const v = makeMultiPartTower();
  const whole = buildManualSteps(v, { filter: null, groupIdentical: true }).steps;
  const walls = buildManualSteps(v, { filter: { mode: 'isolate', partIndex: 2, showContext: true }, groupIdentical: true }).steps;
  const spire = buildManualSteps(v, { filter: { mode: 'isolate', partIndex: 3, showContext: true }, groupIdentical: true }).steps;

  // Staying at y=5 (Layer 6): covered in Whole Build (step 2: y=3..7) and Walls (step 1: y=3..7), not in Spire (y=8..11)
  assert.equal(findStepAtLayer(whole, 5), 2);
  assert.equal(findStepAtLayer(walls, 5), 1);
  assert.equal(findStepAtLayer(spire, 5), -1);

  // Adjacent stepping from y=5 while isolating Spire (y=8..11): Prev disabled (-1), Next jumps to Spire step 0 (y=8)
  assert.equal(findAdjacentStepIndex(spire, 5, -1), -1);
  assert.equal(findAdjacentStepIndex(spire, 5, 1), 0);
  assert.equal(findNearestStepIndex(spire, 5), 0);

  // Staying at y=10 (Layer 11) while isolating Walls (y=2..7): Prev jumps down to last Wall step (y=3..7), Next disabled (-1)
  assert.equal(findStepAtLayer(walls, 10), -1);
  assert.equal(findAdjacentStepIndex(walls, 10, -1), walls.length - 1);
  assert.equal(findAdjacentStepIndex(walls, 10, 1), -1);
  assert.equal(findNearestStepIndex(walls, 10), walls.length - 1);

  // Gap between two disjoint steps: y=6 between [2..4] and [9..10]
  const gapped = [
    { stepNum: 1, yStart: 2, yEnd: 4 },
    { stepNum: 2, yStart: 9, yEnd: 10 },
  ];
  assert.equal(findStepAtLayer(gapped, 6), -1);
  assert.equal(findAdjacentStepIndex(gapped, 6, -1), 0);
  assert.equal(findAdjacentStepIndex(gapped, 6, 1), 1);
  assert.equal(findNearestStepIndex(gapped, 6), 0);
  assert.equal(findNearestStepIndex(gapped, 8), 1);
});

test('presetCameraOffset preserves exact zoom distance across all compass presets', () => {
  const dist = 17.5;
  for (const preset of ['se', 'sw', 'nw', 'ne', 'top']) {
    const off = presetCameraOffset(preset, dist);
    const actual = Math.hypot(off.x, off.y, off.z);
    assert.ok(Math.abs(actual - dist) < 1e-9, `expected distance ${dist} for ${preset}, got ${actual}`);
    assert.ok(off.y > 0, `expected camera above target for ${preset}`);
  }
  const se = presetCameraOffset('se', 10);
  const sw = presetCameraOffset('sw', 10);
  const nw = presetCameraOffset('nw', 10);
  const ne = presetCameraOffset('ne', 10);
  const top = presetCameraOffset('top', 10);
  assert.ok(se.x > 0 && se.z > 0);
  assert.ok(sw.x < 0 && sw.z > 0);
  assert.ok(nw.x < 0 && nw.z < 0);
  assert.ok(ne.x > 0 && ne.z < 0);
  assert.equal(top.x, 0);
  assert.ok(top.y > top.z && top.z > 0);
});

test('formatWorldCoords converts local build coordinates to Minecraft F3 world coordinates', () => {
  const local = formatWorldCoords(5, 3, 9);
  assert.equal(local.isOffset, false);
  assert.equal(local.text, 'x 5, y 3, z 9');

  const f3 = formatWorldCoords(5, 3, 9, { x: -420, y: 68, z: 1350 });
  assert.equal(f3.isOffset, true);
  assert.equal(f3.x, -415);
  assert.equal(f3.y, 71);
  assert.equal(f3.z, 1359);
  assert.equal(f3.text, 'X -415, Y 71, Z 1359');
});

test('computeMeasureStats calculates inclusive block counts, axis deltas, and diagonal distances', () => {
  const horiz = computeMeasureStats({ u: 2, v: 4 }, { u: 6, v: 4 }, 'top');
  assert.equal(horiz.spanU, 5);
  assert.equal(horiz.du, 4);
  assert.equal(horiz.label, '5 blocks (Δx 4)');

  const rect = computeMeasureStats({ u: 1, v: 2 }, { u: 4, v: 6 }, 'top');
  assert.equal(rect.spanU, 4);
  assert.equal(rect.spanV, 5);
  assert.equal(rect.blocks, 20);
  assert.equal(rect.diag, 5);
  assert.equal(rect.label, '4 × 5 blocks (Δx 3, Δz 4 · diag 5.0)');

  const side = computeMeasureStats({ u: 0, v: 1 }, { u: 0, v: 8 }, 'side');
  assert.equal(side.spanV, 8);
  assert.equal(side.label, '8 blocks (Δy 7)');
});



