import test from 'node:test';
import assert from 'node:assert/strict';
import { voxelize } from '../src/voxelizer.js';
import { FULL, BOTTOM, TOP, STAIR, CUSTOM, BLOCKS, blockIndex } from '../src/blocks.js';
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
  computeCompassHeadingDeg,
  normalizeWorldRot,
  worldAxisInfo,
  formatWorldCoords,
  computeMeasureStats,
  clampSplitRatio,
  findWalkSpawn,
  expandFamilySwaps,
  getSwapCandidates,
  applyBlockSwaps,
  resolveSplitOrientation,
  togglePanelVisibility,
  OUTLINE_FORM_ORDER,
  OUTLINE_FORMS,
  classifyOutlineForm,
  countLayerOutlineForms,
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

test('clampSplitRatio constrains pane ratio safely and handles invalid input', () => {
  assert.equal(clampSplitRatio(0.5), 0.5);
  assert.equal(clampSplitRatio(0.05), 0.22);
  assert.equal(clampSplitRatio(0.95), 0.78);
  assert.equal(clampSplitRatio(NaN), 0.5);
});

test('findWalkSpawn places player at eye-height on a walkable interior floor and falls back outside solid volumes', () => {
  const tower = makeMultiPartTower();
  const sp = findWalkSpawn(tower);
  // Tower has solid foundation y=0..1 and hollow interior at y=2..7 -> stands on y=1 with eye height 2 + 1.62 = 3.62
  assert.ok(sp.cell && sp.cell.y >= 2 && sp.cell.y <= 4, `expected interior floor spawn, got ${JSON.stringify(sp)}`);
  assert.ok(Math.abs(sp.y - (sp.cell.y + 1.62)) < 1e-6);

  // Completely solid 4x4x4 cube has no interior standable floor -> falls back outside south face
  const solid = {
    W: 4, H: 4, D: 4,
    kind: new Uint8Array(64).fill(FULL),
    mat: new Uint8Array(64).fill(1),
    meta: new Uint16Array(64),
    custom: [],
  };
  const fallback = findWalkSpawn(solid);
  assert.ok(fallback.z > solid.D / 2, 'expected fallback spawn outside south face');
});

test('expandFamilySwaps maps matching architectural families and respects wall-less stone families', () => {
  const stone = expandFamilySwaps('stone_bricks', 'deepslate_bricks');
  assert.equal(stone.stone_bricks, 'deepslate_bricks');
  assert.equal(stone.stone_brick_stairs, 'deepslate_brick_stairs');
  assert.equal(stone.stone_brick_slab, 'deepslate_brick_slab');
  assert.equal(stone.stone_brick_wall, 'deepslate_brick_wall');

  // Smooth sandstone has no wall block, so stone_brick_wall should not be mapped to a non-existent smooth_sandstone_wall
  const noWall = expandFamilySwaps('stone_bricks', 'smooth_sandstone');
  assert.equal(noWall.stone_bricks, 'smooth_sandstone');
  assert.equal(noWall.stone_brick_stairs, 'smooth_sandstone_stairs');
  assert.equal(noWall.stone_brick_wall, undefined);

  const wood = expandFamilySwaps('spruce_stairs', 'dark_oak_stairs');
  assert.equal(wood.spruce_planks, 'dark_oak_planks');
  assert.equal(wood.spruce_fence, 'dark_oak_fence');
  assert.equal(wood.spruce_trapdoor, 'dark_oak_trapdoor');

  const glass = expandFamilySwaps('blue_stained_glass_pane', 'purple_stained_glass_pane');
  assert.equal(glass.blue_stained_glass, 'purple_stained_glass');
  assert.equal(glass.blue_stained_glass_pane, 'purple_stained_glass_pane');
});

test('getSwapCandidates returns form-appropriate replacement blocks excluding the source block', () => {
  const stairs = getSwapCandidates('stone_brick_stairs');
  assert.ok(stairs.length > 10 && stairs.every((id) => id.endsWith('_stairs')));
  assert.ok(!stairs.includes('stone_brick_stairs'));

  const slabs = getSwapCandidates('spruce_slab');
  assert.ok(slabs.length > 10 && slabs.every((id) => id.endsWith('_slab')));

  const walls = getSwapCandidates('deepslate_brick_wall');
  assert.ok(walls.length > 5 && walls.every((id) => id.endsWith('_wall')));

  const panes = getSwapCandidates('blue_stained_glass_pane');
  assert.ok(panes.includes('purple_stained_glass_pane') && panes.includes('iron_bars'));

  const full = getSwapCandidates('stone_bricks');
  assert.ok(full.includes('deepslate_bricks') && full.includes('tuff_bricks'));
});

test('applyBlockSwaps remaps standard & custom blocks without mutating source and preserves orientations & parts', () => {
  const sbIdx = blockIndex('stone_bricks');
  const dbIdx = blockIndex('deepslate_bricks');
  const src = {
    W: 5, H: 1, D: 1,
    kind: new Uint8Array([FULL, BOTTOM, TOP, STAIR, CUSTOM]),
    mat: new Uint8Array([sbIdx, sbIdx, sbIdx, sbIdx, 0]),
    meta: new Uint16Array([0, 0, 0, 0x3f, 0]),
    custom: ['minecraft:stone_brick_wall[east=low,up=true,waterlogged=false]'],
    part: new Uint8Array([1, 1, 2, 2, 3]),
    parts: ['Foundation', 'Walls', 'Trim'],
  };

  const swaps = expandFamilySwaps('stone_bricks', 'deepslate_bricks');
  const out = applyBlockSwaps(src, swaps);

  // Source grid must remain untouched
  assert.equal(src.mat[0], sbIdx);
  assert.equal(src.custom[0], 'minecraft:stone_brick_wall[east=low,up=true,waterlogged=false]');

  // Standard full/slab/stair remapped cleanly to deepslate_bricks material index while preserving kind & stair meta
  assert.equal(out.kind[0], FULL);
  assert.equal(out.mat[0], dbIdx);
  assert.equal(out.kind[1], BOTTOM);
  assert.equal(out.mat[1], dbIdx);
  assert.equal(out.kind[2], TOP);
  assert.equal(out.mat[2], dbIdx);
  assert.equal(out.kind[3], STAIR);
  assert.equal(out.mat[3], dbIdx);
  assert.equal(out.meta[3], 0x3f);

  // Custom block remapped while keeping all blockstate properties intact
  assert.equal(out.kind[4], CUSTOM);
  assert.equal(out.custom[out.meta[4]], 'deepslate_brick_wall[east=low,up=true,waterlogged=false]');

  // Architectural parts preserved
  assert.deepEqual(Array.from(out.part), [1, 1, 2, 2, 3]);
  assert.deepEqual(out.parts, ['Foundation', 'Walls', 'Trim']);

  // Swapping a standard stair to a non-BLOCKS stair converts cleanly to CUSTOM preserving facing/half/shape
  const customOut = applyBlockSwaps(src, { stone_brick_stairs: 'bamboo_mosaic_stairs' });
  assert.equal(customOut.kind[3], CUSTOM);
  assert.ok(customOut.custom[customOut.meta[3]].startsWith('bamboo_mosaic_stairs[facing='));
});

test('resolveSplitOrientation keeps half-1080p (~960px) side-by-side and stacks automatically below 700px unless overridden', () => {
  assert.equal(resolveSplitOrientation('auto', 1920), 'horizontal');
  assert.equal(resolveSplitOrientation('auto', 960), 'horizontal');
  assert.equal(resolveSplitOrientation('auto', 700), 'horizontal');
  assert.equal(resolveSplitOrientation('auto', 640), 'vertical');
  // Explicit user preferences override auto breakpoint
  assert.equal(resolveSplitOrientation('vertical', 1920), 'vertical');
  assert.equal(resolveSplitOrientation('horizontal', 500), 'horizontal');
});

test('togglePanelVisibility allows dual docked panels on fullscreen and enforces single overlay drawer in compact mode', () => {
  // Desktop docked mode: toggling left does not touch right
  assert.deepEqual(togglePanelVisibility({ left: true, right: false }, 'left', { compact: false }), { left: false, right: false });
  assert.deepEqual(togglePanelVisibility({ left: false, right: false }, 'right', { compact: false }), { left: false, right: true });

  // Compact half-screen drawer mode: opening one drawer auto-closes the opposite drawer
  assert.deepEqual(togglePanelVisibility({ left: true, right: true }, 'left', { compact: true }), { left: false, right: true });
  assert.deepEqual(togglePanelVisibility({ left: false, right: true }, 'right', { compact: true }), { left: true, right: false });
  assert.deepEqual(togglePanelVisibility({ left: true, right: false }, 'right', { compact: true }), { left: true, right: true });
});

test('classifyOutlineForm distinguishes full blocks, slabs, stairs, walls, details, and air', () => {
  const custom = [
    'minecraft:stone_brick_wall[up=true,east=low]',
    'minecraft:deepslate_tile_slab[type=top]',
    'minecraft:deepslate_tile_slab[type=double]',
    'minecraft:spruce_stairs[facing=north,half=top]',
    'minecraft:spruce_fence[north=true]',
    'minecraft:lantern[hanging=true]',
    'minecraft:cracked_stone_bricks',
    'minecraft:air',
  ];
  const v = {
    W: 12, H: 1, D: 1,
    kind: new Uint8Array([0, FULL, BOTTOM, TOP, STAIR, CUSTOM, CUSTOM, CUSTOM, CUSTOM, CUSTOM, CUSTOM, CUSTOM]),
    mat: new Uint8Array(12),
    meta: new Uint16Array([0, 0, 0, 0, 0x0f | (0b0011 << 4), 0, 1, 2, 3, 4, 5, 6]),
    custom,
  };
  assert.equal(classifyOutlineForm(v, 0), null);       // empty
  assert.equal(classifyOutlineForm(v, 1), 'block');    // FULL
  assert.equal(classifyOutlineForm(v, 2), 'slab');     // BOTTOM slab
  assert.equal(classifyOutlineForm(v, 3), 'slab');     // TOP slab
  assert.equal(classifyOutlineForm(v, 4), 'stair');    // STAIR
  assert.equal(classifyOutlineForm(v, 5), 'wall');     // custom *_wall
  assert.equal(classifyOutlineForm(v, 6), 'slab');     // custom top slab
  assert.equal(classifyOutlineForm(v, 7), 'block');    // custom double slab -> full block
  assert.equal(classifyOutlineForm(v, 8), 'stair');    // custom stairs
  assert.equal(classifyOutlineForm(v, 9), 'detail');   // custom fence
  assert.equal(classifyOutlineForm(v, 10), 'detail');  // custom lantern
  assert.equal(classifyOutlineForm(v, 11), 'block');   // custom full block

  // Custom air returns null
  const vAir = { W: 1, H: 1, D: 1, kind: new Uint8Array([CUSTOM]), mat: new Uint8Array([0]), meta: new Uint16Array([7]), custom };
  assert.equal(classifyOutlineForm(vAir, 0), null);
});

test('OUTLINE_FORMS defines distinct dark and light theme glow colors for every ordered form', () => {
  assert.deepEqual(OUTLINE_FORM_ORDER, ['block', 'slab', 'stair', 'wall', 'detail']);
  const darkSet = new Set();
  const lightSet = new Set();
  for (const form of OUTLINE_FORM_ORDER) {
    const spec = OUTLINE_FORMS[form];
    assert.ok(spec && spec.label, `missing spec for ${form}`);
    assert.match(spec.dark, /^#[0-9a-f]{6}$/i);
    assert.match(spec.light, /^#[0-9a-f]{6}$/i);
    darkSet.add(spec.dark.toLowerCase());
    lightSet.add(spec.light.toLowerCase());
  }
  assert.equal(darkSet.size, OUTLINE_FORM_ORDER.length);
  assert.equal(lightSet.size, OUTLINE_FORM_ORDER.length);
});

test('presetCameraOffset supports cardinal N/E/S/W presets with exact distance preservation', () => {
  const dist = 24;
  for (const preset of ['n', 'e', 's', 'w']) {
    const off = presetCameraOffset(preset, dist);
    const actual = Math.hypot(off.x, off.y, off.z);
    assert.ok(Math.abs(actual - dist) < 1e-9, `expected distance ${dist} for ${preset}, got ${actual}`);
    assert.ok(off.y > 0, `expected camera above target for ${preset}`);
  }
  const n = presetCameraOffset('n', 10);
  const s = presetCameraOffset('s', 10);
  const e = presetCameraOffset('e', 10);
  const w = presetCameraOffset('w', 10);
  assert.ok(Math.abs(n.x) < 1e-9 && n.z < 0, 'N preset looks from -Z');
  assert.ok(Math.abs(s.x) < 1e-9 && s.z > 0, 'S preset looks from +Z');
  assert.ok(e.x > 0 && Math.abs(e.z) < 1e-9, 'E preset looks from +X');
  assert.ok(w.x < 0 && Math.abs(w.z) < 1e-9, 'W preset looks from -X');
});

test('computeCompassHeadingDeg maps camera orbit azimuth to compass ring rotation degrees', () => {
  assert.ok(Math.abs(computeCompassHeadingDeg(0, 10, 0, 0) - 0) < 1e-9);
  assert.ok(Math.abs(computeCompassHeadingDeg(10, 0, 0, 0) - 90) < 1e-9);
  assert.ok(Math.abs(computeCompassHeadingDeg(-10, 0, 0, 0) - (-90)) < 1e-9);
  assert.ok(Math.abs(Math.abs(computeCompassHeadingDeg(0, -10, 0, 0)) - 180) < 1e-9);
  assert.ok(Math.abs(computeCompassHeadingDeg(5, 5, 0, 0) - 45) < 1e-9);
  // Offset target preserves relative direction
  assert.ok(Math.abs(computeCompassHeadingDeg(20, 10, 10, 10) - 90) < 1e-9);
  // Degenerate top-down (zero horizontal offset) safely returns 0
  assert.equal(computeCompassHeadingDeg(5, 5, 5, 5), 0);
});

test('countLayerOutlineForms tallies blocks, slabs, stairs, walls, and details per layer and respects part filter', () => {
  const custom = [
    'minecraft:stone_brick_wall[up=true]',
    'minecraft:lantern[hanging=false]',
    'minecraft:air',
  ];
  // 2 layers (H=2), W=4, D=2 => WD=8 cells per layer
  // Layer 0 (part 1): 2 FULL, 1 BOTTOM slab, 1 STAIR, 1 wall, 1 lantern, 1 custom air, 1 empty => 6 active
  // Layer 1 (part 2): 1 FULL, 1 TOP slab, 6 empty => 2 active
  const kind = new Uint8Array(16);
  const mat = new Uint8Array(16);
  const meta = new Uint16Array(16);
  const part = new Uint8Array(16);

  // Layer 0
  kind[0] = FULL; part[0] = 1;
  kind[1] = FULL; part[1] = 1;
  kind[2] = BOTTOM; part[2] = 1;
  kind[3] = STAIR; meta[3] = 0x3f; part[3] = 1;
  kind[4] = CUSTOM; meta[4] = 0; part[4] = 1; // wall
  kind[5] = CUSTOM; meta[5] = 1; part[5] = 1; // lantern (detail)
  kind[6] = CUSTOM; meta[6] = 2; part[6] = 1; // air (ignored)
  // Layer 1
  kind[8] = FULL; part[8] = 2;
  kind[9] = TOP; part[9] = 2;

  const v = { W: 4, H: 2, D: 2, kind, mat, meta, custom, part, parts: ['Base', 'Roof'] };

  assert.deepEqual(countLayerOutlineForms(v, 0, 0), {
    block: 2, slab: 1, stair: 1, wall: 1, detail: 1, total: 6,
  });
  assert.deepEqual(countLayerOutlineForms(v, 1, 1), {
    block: 1, slab: 1, stair: 0, wall: 0, detail: 0, total: 2,
  });
  // Multi-layer span
  assert.deepEqual(countLayerOutlineForms(v, 0, 1), {
    block: 3, slab: 2, stair: 1, wall: 1, detail: 1, total: 8,
  });
  // Part filter isolating Roof on Layer 0 returns zeros
  assert.deepEqual(countLayerOutlineForms(v, 0, 0, { mode: 'isolate', partIndex: 2, showContext: true }), {
    block: 0, slab: 0, stair: 0, wall: 0, detail: 0, total: 0,
  });
  // Null voxels safely returns zeros
  assert.deepEqual(countLayerOutlineForms(null, 0, 0), {
    block: 0, slab: 0, stair: 0, wall: 0, detail: 0, total: 0,
  });
});

test('world orientation rotation aligns F3 coordinates, compass heading, and cardinal presets across all 4 facings', () => {
  assert.equal(normalizeWorldRot(0), 0);
  assert.equal(normalizeWorldRot(3), 3);
  assert.equal(normalizeWorldRot(-1), 3);
  assert.equal(normalizeWorldRot(5), 1);

  // rot=3: blueprint top (-z) faces World West (-X), blueprint right (+x) faces World North (-Z)
  const originW = { x: 100, y: 64, z: 200, rot: 3 };
  // Moving +5 along local +x (right) decreases World Z by 5 (North!)
  const rightCell = formatWorldCoords(5, 2, 0, originW);
  assert.deepEqual({ x: rightCell.x, y: rightCell.y, z: rightCell.z }, { x: 100, y: 66, z: 195 });
  // Moving +4 along local +z (down/back from blueprint top) increases World X by 4 (East!), so local -z is West (-X)
  const downCell = formatWorldCoords(0, 0, 4, originW);
  assert.deepEqual({ x: downCell.x, y: downCell.y, z: downCell.z }, { x: 104, y: 64, z: 200 });

  // rot=1: blueprint top (-z) faces World East (+X), blueprint right (+x) faces World South (+Z)
  const originE = { x: -10, y: 70, z: -20, rot: 1 };
  const eCell = formatWorldCoords(3, 1, 2, originE);
  assert.deepEqual({ x: eCell.x, y: eCell.y, z: eCell.z }, { x: -12, y: 71, z: -17 });

  // rot=2: blueprint top (-z) faces World South (+Z)
  const originS = { x: 10, y: 64, z: 10, rot: 2 };
  const sCell = formatWorldCoords(2, 0, 3, originS);
  assert.deepEqual({ x: sCell.x, y: sCell.y, z: sCell.z }, { x: 8, y: 64, z: 7 });

  // 2D axis metadata for rot=3 matches N -> right, Z <- left, X down
  const infoW = worldAxisInfo(3);
  assert.equal(infoW.topDir, 'W');
  assert.equal(infoW.uAxis, 'Z');
  assert.equal(infoW.uSign, -1);
  assert.equal(infoW.vAxis, 'X');
  assert.equal(infoW.vSign, 1);

  // Compass heading with rot=3: camera at local South (0, +10) looking toward local -z (World West)
  // puts West at top (12 o'clock) and North at right (3 o'clock = +90 deg)
  assert.ok(Math.abs(computeCompassHeadingDeg(0, 10, 0, 0, 3) - 90) < 1e-9);
  // Camera at local West (-10, 0) looking toward local +x (World North) puts North at top (0 deg)
  assert.ok(Math.abs(computeCompassHeadingDeg(-10, 0, 0, 0, 3) - 0) < 1e-9);

  // Clicking World 'n' preset with rot=3 moves camera to local +x (World North edge)
  const nOffW = presetCameraOffset('n', 10, 3);
  assert.ok(nOffW.x > 0 && Math.abs(nOffW.z) < 1e-9);
  // Clicking World 'w' preset with rot=3 moves camera to local -z (World West edge)
  const wOffW = presetCameraOffset('w', 10, 3);
  assert.ok(Math.abs(wOffW.x) < 1e-9 && wOffW.z < 0);
  // Clicking 'top' preset with rot=3 tilts slightly toward World South (local -x) so World North stays screen-up
  const topOffW = presetCameraOffset('top', 10, 3);
  assert.ok(topOffW.x < 0 && Math.abs(topOffW.z) < 1e-9);
});






