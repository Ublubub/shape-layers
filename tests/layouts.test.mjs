// Run with: node --test tests/
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  STYLES, LAYOUTS, GOTHIC_PALETTES, MANOR_PLANS, FUSION_PLANS, WALL_PLANS,
  EAST_ASIAN_PALETTES, EA_ESTATE_PLANS, EA_FUSION_PLANS, getLayout, buildLayout,
} from '../src/layouts.js';
import { fortifiedWallSpec, wallHeightTier, WALL_GRADIENTS } from '../src/fortifiedWalls.js';
import { eastAsianWallSpec, eastAsianWallTier } from '../src/eastAsianWalls.js';
import { BLOCKS, blockIndex, AIR, BOTTOM, TOP, STAIR, CUSTOM } from '../src/blocks.js';
import { stateColor } from '../src/blockstates.js';
import { voxelize, summarize } from '../src/voxelizer.js';
import { buildGothicFraming, defaultGothicFrame, gothicStampPriority, GOTHIC_FRAME_PALETTES } from '../src/gothicDetails.js';
import { BUILDING_TEXTURES, paletteGradientSwatches, getCompiledTexture, pickBuildingBlock } from '../src/wallTextures.js';
import { stampCells } from '../src/stampData.js';

const DEG = Math.PI / 180;
const AXES = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] };

// Build inverse TRS matrix (column-major) matching Three.js Euler XYZ order
function invTRS(pos, rotDeg, scale) {
  const [rx, ry, rz] = rotDeg.map((d) => d * DEG);
  const cx = Math.cos(rx), sx = Math.sin(rx);
  const cy = Math.cos(ry), sy = Math.sin(ry);
  const cz = Math.cos(rz), sz = Math.sin(rz);
  // R = Rx * Ry * Rz (Three.js default XYZ Euler)
  const r00 = cy * cz,                 r01 = -cy * sz,                r02 = sy;
  const r10 = cx * sz + sx * sy * cz,  r11 = cx * cz - sx * sy * sz,  r12 = -sx * cy;
  const r20 = sx * sz - cx * sy * cz,  r21 = sx * cz + cx * sy * sz,  r22 = cx * cy;
  // M^-1 = S^-1 * R^T * T^-1
  const ix = 1 / scale[0], iy = 1 / scale[1], iz = 1 / scale[2];
  const a00 = r00 * ix, a01 = r10 * ix, a02 = r20 * ix;
  const a10 = r01 * iy, a11 = r11 * iy, a12 = r21 * iy;
  const a20 = r02 * iz, a21 = r12 * iz, a22 = r22 * iz;
  const [tx, ty, tz] = pos;
  return [
    a00, a10, a20, 0,
    a01, a11, a21, 0,
    a02, a12, a22, 0,
    -(a00 * tx + a01 * ty + a02 * tz),
    -(a10 * tx + a11 * ty + a12 * tz),
    -(a20 * tx + a21 * ty + a22 * tz),
    1,
  ];
}

function shapeToVoxelEntries(s) {
  if (s.type === 'gothic_frame') return [];
  const r = s.repeat || { count: 1, axis: 'z', spacing: 0 };
  const n = Math.max(1, Math.round(r.count || 1));
  const ax = AXES[r.axis] || AXES.z;
  const rot = s.rotation || [0, 0, 0];
  const rotY = Math.round((rot[1] || 0) / 90) % 2 !== 0;
  const rotX = Math.round((rot[0] || 0) / 90) % 2 !== 0;
  const bx = rotY ? Math.abs(s.scale[2]) : Math.abs(s.scale[0]);
  const by = rotX ? Math.abs(s.scale[2]) : Math.abs(s.scale[1]);
  const bz = rotY ? Math.abs(s.scale[0]) : (rotX ? Math.abs(s.scale[1]) : Math.abs(s.scale[2]));
  const params = { ...(s.params || {}), sx: Math.abs(s.scale[0]), sy: Math.abs(s.scale[1]), sz: Math.abs(s.scale[2]) };
  const innerMat = (params.innerMat && params.innerMat !== s.material) ? blockIndex(params.innerMat) : -1;
  const out = [];
  for (let i = 0; i < n; i++) {
    const pos = [
      s.position[0] + ax[0] * i * (r.spacing || 0),
      s.position[1] + ax[1] * i * (r.spacing || 0),
      s.position[2] + ax[2] * i * (r.spacing || 0),
    ];
    const pad = 0.05;
    out.push({
      type: s.type,
      add: s.mode !== 'sub',
      mat: blockIndex(s.material),
      innerMat,
      params,
      join: !!params.join,
      inv: invTRS(pos, rot, s.scale),
      aabb: [pos[0] - bx / 2 - pad, pos[1] - by / 2 - pad, pos[2] - bz / 2 - pad, pos[0] + bx / 2 + pad, pos[1] + by / 2 + pad, pos[2] + bz / 2 + pad],
    });
  }
  return out;
}

function voxelizeLayout(plan, optOver = {}) {
  const [W, H, D] = plan.bounds.size.map((v) => Math.max(1, Math.round(v)));
  const origin = [...plan.bounds.min];
  const grid = { origin, cell: [1, 1, 1], dims: [W, H, D] };
  const custom = [], index = new Map(), cells = [];
  const palette = (st) => {
    let i = index.get(st);
    if (i === undefined) { i = custom.length; custom.push(st); index.set(st, i); }
    return i;
  };
  const orderedStamps = plan.shapes
    .filter((s) => s.type === 'gothic_frame' && s.visible !== false)
    .sort((a, b) => gothicStampPriority(a) - gothicStampPriority(b));
  for (const s of orderedStamps) {
    const st = buildGothicFraming(s.gothic);
    const rotY = ((s.rotation && s.rotation[1]) || 0) * DEG;
    const cy = Math.cos(rotY), sy = Math.sin(rotY);
    const turns = ((4 - Math.round(((s.rotation && s.rotation[1]) || 0) / 90)) % 4 + 4) % 4;
    const placement = {
      turns,
      toWorld: (lx, ly, lz) => {
        const dx = lx - st.size[0] / 2, dz = lz - st.size[2] / 2;
        return [s.position[0] + dx * cy + dz * sy, s.position[1] + ly, s.position[2] - dx * sy + dz * cy];
      },
    };
    for (const c of stampCells(st, placement, grid, palette)) cells.push(c);
  }
  return voxelize({
    dims: [W, H, D],
    origin,
    cell: [1, 1, 1],
    shapes: plan.shapes.flatMap(shapeToVoxelEntries),
    custom,
    stampCells: cells,
    options: {
      slabs: true, topSlabs: true, stairs: true, stairCorners: true,
      stairMats: BLOCKS.map((b) => !!b.stairs),
      hollow: false, threshold: 0.5, quality: 'fast', materialCount: BLOCKS.length,
      ...optOver,
    },
  });
}

test('architectural styles include active Gothic and planned world styles', () => {
  const ids = STYLES.map((s) => s.id);
  assert.ok(ids.includes('gothic'));
  assert.ok(ids.includes('japanese'));
  assert.ok(ids.includes('middle-eastern'));
  assert.ok(ids.includes('ancient-greece'));
  assert.ok(ids.includes('ancient-rome'));
  const gothic = STYLES.find((s) => s.id === 'gothic');
  assert.ok(!gothic.comingSoon);
  assert.equal(gothic.defaultPalette, 'dark-gothic');
});

test('Gothic palettes include preferred dark stone aesthetic with valid block IDs', () => {
  const validIds = new Set(BLOCKS.map((b) => b.id));
  const preferred = GOTHIC_PALETTES.find((p) => p.preferred);
  assert.ok(preferred, 'expected a preferred Gothic palette');
  assert.equal(preferred.id, 'dark-gothic');
  assert.equal(preferred.mats.wall, 'deepslate_bricks');
  assert.equal(preferred.mats.roof, 'deepslate_tiles');
  assert.equal(preferred.mats.trim, 'polished_blackstone_bricks');
  for (const p of GOTHIC_PALETTES) {
    for (const [role, id] of Object.entries(p.mats)) {
      assert.ok(validIds.has(id), `palette ${p.id} role ${role} has unknown block "${id}"`);
    }
  }
});

test('Gothic style covers multiple churches, houses, and castles', () => {
  const gothic = LAYOUTS.filter((l) => l.style === 'gothic');
  const churches = gothic.filter((l) => l.category === 'church');
  const houses = gothic.filter((l) => l.category === 'house');
  const castles = gothic.filter((l) => l.category === 'castle');
  assert.ok(churches.length >= 3, 'expected at least 3 Gothic church styles');
  assert.ok(houses.length >= 2, 'expected at least 2 Gothic house styles');
  assert.ok(castles.length >= 2, 'expected at least 2 Gothic castle styles');
});

test('dual-layer Gothic vault splits exterior roof tiles from contrasting interior ceiling', () => {
  const W = 19, H = 14, D = 7;
  const v = voxelize({
    dims: [W, H, D],
    origin: [-W / 2, 0, -D / 2],
    cell: [1, 1, 1],
    shapes: [{
      type: 'vault', add: true,
      mat: blockIndex('deepslate_tiles'),
      innerMat: blockIndex('dark_oak'),
      params: { arch: 'gothic', thickness: 2, point: 1.15, flatten: 0, sx: W, sy: H, sz: D },
      join: true,
      inv: invTRS([0, H / 2, 0], [0, 0, 0], [W, H, D]),
      aabb: [-W / 2 - 0.1, -0.1, -D / 2 - 0.1, W / 2 + 0.1, H + 0.1, D / 2 + 0.1],
    }],
    options: {
      slabs: true, topSlabs: true, stairs: true, stairCorners: true,
      stairMats: BLOCKS.map((b) => !!b.stairs),
      hollow: false, threshold: 0.5, quality: 'fast', materialCount: BLOCKS.length,
    },
  });
  const s = summarize(v, BLOCKS.length);
  const outIdx = blockIndex('deepslate_tiles');
  const inIdx = blockIndex('dark_oak');
  const outTotal = s.perMat[outIdx].full + s.perMat[outIdx].stair + s.perMat[outIdx].slab;
  const inTotal = s.perMat[inIdx].full + s.perMat[inIdx].stair + s.perMat[inIdx].slab;
  assert.ok(outTotal > 50, 'outer roof shell should use deepslate_tiles');
  assert.ok(inTotal > 30, 'inner ceiling shell should use contrasting dark_oak');
  // Center bottom cavity must remain open air
  assert.equal(v.kind[(2 * D + Math.floor(D / 2)) * W + Math.floor(W / 2)], AIR);
});

test('buildGothicFraming generates distinct interior fence trusses/beams and exterior flying buttresses', () => {
  const st = buildGothicFraming(defaultGothicFrame({
    span: 15, rise: 13, length: 23, wallHeight: 10, wallSpan: 13,
    thickness: 2, point: 1.15, baySpacing: 6, buttresses: 'flying', buttressGap: 3,
    interiorBeams: true, interiorRibs: true, exteriorTrim: true, lanterns: true,
  }));
  const [W, H, D] = st.size;
  const entries = Object.entries(st.blocks);
  assert.ok(entries.length > 200, 'framing should populate interior and exterior details');
  const states = Object.values(st.blocks);

  // Interior timber beams, fences, stone ribs, chains & lanterns
  assert.ok(states.some((s) => s.includes('dark_oak_fence')), 'should use fences for interior trusses/posts');
  assert.ok(states.some((s) => s.includes('dark_oak_fence[') && (s.includes('east=true') || s.includes('west=true'))), 'fences should auto-connect');
  assert.ok(states.some((s) => s.includes('stripped_dark_oak_log')), 'should include timber tie-beams');
  assert.ok(states.some((s) => s.includes('dark_oak_trapdoor')), 'should include open trapdoor corbels');
  assert.ok(states.some((s) => s.includes('lantern[hanging=true]')), 'should include hanging lanterns');
  assert.ok(states.some((s) => s.includes('chain')), 'should include hanging chains');

  // Exterior gable bargeboards, ridge cresting & flying buttress walls/piers
  assert.ok(states.some((s) => s.includes('deepslate_brick_wall[') && s.includes('up=true')), 'buttresses should include connected stone walls');
  assert.ok(states.some((s) => s.includes('polished_blackstone_brick_stairs')), 'should include stepped gable bargeboard & rib stairs');

  // Verify interior vs exterior separation: fences/timber beams stay inside the roof span while buttresses extend outside!
  const midX = (W - 1) / 2;
  const wallOutHalf = 13 / 2;
  let maxBeamDx = 0, maxButtressDx = 0;
  for (const [k, state] of entries) {
    const [x, y] = k.split(',').map(Number);
    const dx = Math.abs(x - midX);
    if (state.includes('dark_oak_fence') || state.includes('stripped_dark_oak_log')) {
      if (dx > maxBeamDx) maxBeamDx = dx;
    }
    if (state.includes('deepslate_bricks') && y < 10) {
      if (dx > maxButtressDx) maxButtressDx = dx;
    }
  }
  assert.ok(maxBeamDx < wallOutHalf, `interior beams/fences (max dx=${maxBeamDx}) must stay inside walls (${wallOutHalf})`);
  assert.ok(maxButtressDx > wallOutHalf + 2, `flying buttresses (max dx=${maxButtressDx}) must stand outside walls (${wallOutHalf})`);
});

test('every Gothic layout builds cleanly across compact, standard, and grand scales', () => {
  const validIds = new Set(BLOCKS.map((b) => b.id));
  for (const l of LAYOUTS.filter((x) => x.style === 'gothic')) {
    const small = buildLayout(l.id, {
      width: l.limits.width[0], length: l.limits.length[0],
      wallHeight: l.limits.wallHeight[0], roofRise: l.limits.roofRise[0],
    });
    const std = buildLayout(l.id);
    const big = buildLayout(l.id, {
      width: l.limits.width[1], length: l.limits.length[1],
      wallHeight: l.limits.wallHeight[1], roofRise: l.limits.roofRise[1],
    });
    assert.equal(std.palette.id, 'dark-gothic');
    assert.ok(std.shapes.some((s) => s.type === 'gothic_frame'), `${l.id} should include Gothic interior framing & buttresses`);
    const minParts = l.category === 'wall' ? 1 : 8;
    for (const plan of [small, std, big]) {
      assert.ok(plan.shapes.length >= minParts, `${l.id} should contain at least ${minParts} architectural part(s)`);
      for (const dim of plan.bounds.size) assert.ok(Number.isFinite(dim) && dim > 0, `${l.id} bounds must be positive`);
      for (const s of plan.shapes) {
        assert.ok(validIds.has(s.material), `${l.id} shape "${s.name}" uses invalid material "${s.material}"`);
        for (const v of [...s.position, ...s.scale]) assert.ok(Number.isFinite(v), `${l.id} shape "${s.name}" has non-finite transform`);
      }
    }
    // Resizing should strictly grow bounding dimensions from min -> max
    assert.ok(big.bounds.size[0] > small.bounds.size[0], `${l.id} width should scale`);
    assert.ok(big.bounds.size[1] > small.bounds.size[1], `${l.id} height should scale`);
    assert.ok(big.bounds.size[2] > small.bounds.size[2], `${l.id} depth should scale`);
  }
});

test('Gothic layouts voxelize with hollow interiors, dual-layer roofs, fences, buttresses, and dark stone blocks', () => {
  for (const [id, over] of [
    ['gothic-chapel', { width: 9, length: 13, wallHeight: 7, roofRise: 7 }],
    ['gothic-townhouse', { width: 9, length: 11, wallHeight: 10, roofRise: 8 }],
    ['gothic-citadel', { width: 15, length: 17, wallHeight: 12, roofRise: 9 }],
  ]) {
    const plan = buildLayout(id, over, 'dark-gothic');
    const v = voxelizeLayout(plan);
    const s = summarize(v, BLOCKS.length);
    assert.ok(s.full > 200, `${id} should produce solid masonry`);
    assert.ok(s.stair > 20, `${id} pointed Gothic roofs should generate stairs`);
    assert.ok(s.slab > 0, `${id} curves should generate slabs`);
    assert.ok(s.custom > 40, `${id} should paste block-exact Gothic beams, fences & buttresses`);

    // Check dark stone palette blocks + contrasting dark oak interior ceiling appear in the voxelized result
    const wallIdx = blockIndex('deepslate_bricks');
    const roofIdx = blockIndex('deepslate_tiles');
    const woodIdx = blockIndex('dark_oak');
    assert.ok(s.perMat[wallIdx].full > 0, `${id} should include deepslate_bricks`);
    assert.ok(s.perMat[roofIdx].full + s.perMat[roofIdx].stair + s.perMat[roofIdx].slab > 0, `${id} should include deepslate_tiles`);
    assert.ok(s.perMat[woodIdx].full + s.perMat[woodIdx].stair + s.perMat[woodIdx].slab > 0, `${id} should include contrasting dark_oak ceiling`);

    // Check fence beams & stone buttress walls appear in custom blocks
    const customKeys = [...s.perCustom.keys()];
    assert.ok(customKeys.some((k) => k.includes('fence')), `${id} should include fence beams/trusses`);
    assert.ok(customKeys.some((k) => k.includes('_wall')), `${id} should include stone walls for buttresses/finials`);

    // Interior chamber center (y=3 above ground floor) must be hollow AIR
    const cx = Math.floor(v.W / 2);
    const cz = Math.floor(v.D / 2);
    const cy = Math.min(3, v.H - 1);
    assert.equal(v.kind[(cy * v.D + cz) * v.W + cx], AIR, `${id} interior chamber should be hollow`);
  }
});

test('stained glass colors resolve to distinct jewel tones rather than plain glass cyan', () => {
  const plain = stateColor('minecraft:glass');
  const purple = stateColor('minecraft:purple_stained_glass');
  const red = stateColor('minecraft:red_stained_glass');
  const blue = stateColor('minecraft:blue_stained_glass');
  const yellow = stateColor('minecraft:yellow_stained_glass');
  assert.notEqual(purple, plain);
  assert.notEqual(red, plain);
  assert.notEqual(blue, plain);
  assert.notEqual(yellow, plain);
  assert.equal(new Set([plain, purple, red, blue, yellow]).size, 5);
});

test('Gothic exterior modules generate multi-layer wall volume, 4 portal styles, rose windows, and tower details', () => {
  // 1. Wall volume with recessed stained-glass lancets, corner quoins, stringcourse & gargoyles
  const wv = buildGothicFraming(defaultGothicFrame({
    kind: 'wall_volume', span: 13, length: 19, wallHeight: 12,
    stories: 2, baySpacing: 5, recessDepth: 2, windowStyle: 'lancet', gargoyles: true,
  }));
  const wvStates = Object.values(wv.blocks);
  assert.ok(wvStates.some((s) => s.includes('stained_glass_pane')), 'wall_volume should glaze lancets with stained-glass panes');
  assert.ok(wvStates.some((s) => s === 'minecraft:air'), 'wall_volume should carve recessed window shadow reveals');
  assert.ok(wvStates.some((s) => s.includes('chiseled_')), 'wall_volume should include chiseled quoin accents');
  assert.ok(wvStates.some((s) => s.includes('_wall[')), 'wall_volume should include connected pilaster stone walls');

  // Castle machicolation & arrow-slit mode
  const castleWv = buildGothicFraming(defaultGothicFrame({
    kind: 'wall_volume', span: 15, length: 15, wallHeight: 9,
    windowStyle: 'arrow_slit', machicolations: true,
  }));
  assert.ok(Object.values(castleWv.blocks).some((s) => s.includes('iron_bars')), 'castle wall_volume should include iron-bar arrow slits');

  // 2. All 4 portal styles
  for (const style of ['cathedral_triple', 'pointed_gable', 'manor_porch', 'portcullis']) {
    const p = buildGothicFraming(defaultGothicFrame({
      kind: 'portal', portalStyle: style, span: 15, wallHeight: 14,
      portalWidth: style === 'cathedral_triple' ? 5 : 3, portalHeight: 6, triforium: true,
    }));
    const pStates = Object.values(p.blocks);
    assert.ok(pStates.includes('minecraft:air'), `${style} portal should carve walkable arch passage`);
    assert.ok(pStates.some((s) => s.includes('lantern')), `${style} portal should include lanterns`);
    if (style === 'cathedral_triple') {
      assert.ok(pStates.some((s) => s.includes('stained_glass')), 'cathedral_triple should include stained-glass tympanum');
    }
    if (style === 'manor_porch') {
      assert.ok(pStates.some((s) => s.includes('_fence')), 'manor_porch should include fence balustrades');
    }
    if (style === 'portcullis') {
      assert.ok(pStates.some((s) => s.includes('iron_bars')), 'portcullis should include iron-bar grille teeth');
    }
  }

  // 3. Circular stained-glass rose window with radial tracery
  const rw = buildGothicFraming(defaultGothicFrame({ kind: 'rose_window', diameter: 9 }));
  const rwStates = Object.values(rw.blocks);
  assert.ok(rwStates.includes('minecraft:air'), 'rose_window should carve circular opening through wall');
  assert.ok(rwStates.some((s) => s.includes('purple_stained_glass')), 'rose_window should include primary stained glass');
  assert.ok(rwStates.some((s) => s.includes('blue_stained_glass')), 'rose_window should include accent stained glass');
  assert.ok(rwStates.some((s) => s.includes('yellow_stained_glass')), 'rose_window should include center stained glass');
  assert.ok(rwStates.some((s) => s.includes('iron_bars')), 'rose_window should include radial iron-bar tracery');

  // 4. Bell tower details (belfry louvre trapdoors + corner pinnacles)
  const td = buildGothicFraming(defaultGothicFrame({ kind: 'tower_details', span: 7, wallHeight: 14 }));
  const tdStates = Object.values(td.blocks);
  assert.ok(tdStates.some((s) => s.includes('trapdoor')), 'tower_details should include belfry louvre trapdoors');
  assert.ok(tdStates.some((s) => s.includes('iron_bars')), 'tower_details should include corner pinnacle finials');
});

test('procedural Gothic Manor Generator builds all 5 floorplans deterministically and diversely', () => {
  const validIds = new Set(BLOCKS.map((b) => b.id));
  const footprints = new Set();

  for (const planObj of MANOR_PLANS.filter((p) => p.id !== 'random')) {
    const a = buildLayout('gothic-manor', { width: 13, length: 19, wallHeight: 9, roofRise: 8 }, 'dark-gothic', { seed: 4242, plan: planObj.id });
    const b = buildLayout('gothic-manor', { width: 13, length: 19, wallHeight: 9, roofRise: 8 }, 'dark-gothic', { seed: 4242, plan: planObj.id });
    assert.equal(a.meta.plan, planObj.id);
    assert.deepEqual(a.bounds, b.bounds, `${planObj.id} should be deterministic for the same seed`);
    assert.equal(a.shapes.length, b.shapes.length);
    assert.ok(a.shapes.some((s) => s.type === 'gothic_frame' && s.gothic.kind === 'wall_volume'), `${planObj.id} should include wall_volume`);
    assert.ok(a.shapes.some((s) => s.type === 'gothic_frame' && s.gothic.kind === 'portal'), `${planObj.id} should include a Gothic portal`);
    for (const s of a.shapes) {
      assert.ok(validIds.has(s.material), `${planObj.id} shape "${s.name}" invalid material ${s.material}`);
    }
    footprints.add(a.bounds.size.join('x'));
  }
  assert.ok(footprints.size >= 3, 'different manor floorplans should produce distinct footprints');

  // Random mode across multiple seeds should produce varied Gothic manors
  const randomPlans = new Set();
  for (const seed of [101, 202, 303, 404, 505, 606, 707, 808, 909, 1010]) {
    const r = buildLayout('gothic-manor', {}, 'dark-gothic', { seed, plan: 'random' });
    randomPlans.add(r.meta.plan);
  }
  assert.ok(randomPlans.size >= 3, 'random mode across seeds should cover multiple manor floorplans');

  // Voxelize a compact cathedral & U-courtyard manor to confirm stained glass, portals & wall volume paste cleanly
  const cath = buildLayout('gothic-cathedral', { width: 11, length: 23, wallHeight: 10, roofRise: 9 }, 'dark-gothic');
  const vc = voxelizeLayout(cath);
  const sc = summarize(vc, BLOCKS.length);
  const cKeys = [...sc.perCustom.keys()];
  assert.ok(cKeys.some((k) => k.includes('stained_glass')), 'Cathedral should voxelize circular stained-glass rose windows');
  assert.ok(cKeys.some((k) => k.includes('stained_glass_pane')), 'Cathedral should voxelize recessed stained-glass lancets');
  assert.ok(cKeys.some((k) => k.includes('trapdoor')), 'Cathedral should voxelize belfry louvres & timber corbels');
  assert.ok(cKeys.some((k) => k.includes('fence')), 'Cathedral should voxelize interior fence trusses');

  const manor = buildLayout('gothic-courtyard-manor', { width: 11, length: 17, wallHeight: 9, roofRise: 7 }, 'blackstone-blood');
  const vm = voxelizeLayout(manor);
  const sm = summarize(vm, BLOCKS.length);
  const mKeys = [...sm.perCustom.keys()];
  assert.ok(mKeys.some((k) => k.includes('red_stained_glass')), 'Blackstone & Crimson manor should use crimson stained glass');
  assert.ok(mKeys.some((k) => k.includes('soul_lantern')), 'Blackstone & Crimson manor should use soul lanterns');
});

test('gothic-manor defaults to random plan so shuffling seeds changes floorplans out of the box', () => {
  const manorDef = getLayout('gothic-manor');
  assert.equal(manorDef.defaultPlan, 'random', 'gothic-manor should default to random plan, not stay locked to l-shape');
  assert.ok(Array.isArray(manorDef.plans) && manorDef.plans.length === MANOR_PLANS.length);

  // Calling buildLayout with only { seed } (default plan omitted) should vary across multiple floorplans!
  const seenPlans = new Set();
  for (const seed of [1042, 2211, 3389, 4512, 5678, 6789, 7890, 8901, 9012, 11223]) {
    const built = buildLayout('gothic-manor', {}, 'dark-gothic', { seed });
    seenPlans.add(built.meta.plan);
  }
  assert.ok(seenPlans.size >= 3, `expected >= 3 distinct manor floorplans across default-plan seeds, got: ${[...seenPlans].join(', ')}`);
});

test('Gothic Fusion category provides 5 handcrafted hybrids and procedural Gothic Fusion Generator', () => {
  const gothic = STYLES.find((s) => s.id === 'gothic');
  assert.ok(gothic.categories.some((c) => c.id === 'fusion'), 'Gothic style should expose Fusions & Hybrids category');

  const fusions = LAYOUTS.filter((l) => l.style === 'gothic' && l.category === 'fusion');
  assert.equal(fusions.length, 6, 'expected 5 handcrafted fusions + 1 procedural Gothic Fusion Generator');
  const ids = new Set(fusions.map((l) => l.id));
  for (const expected of [
    'gothic-fusion-generator',
    'gothic-cathedral-castle',
    'gothic-manor-taproom',
    'gothic-observatory-abbey',
    'gothic-guildhall-clocktower',
    'gothic-gatehouse-bridge',
  ]) {
    assert.ok(ids.has(expected), `missing fusion layout ${expected}`);
  }

  // Verify every fusion layout has clean architectural part groups for Litematica Sub-Regions
  for (const f of fusions) {
    const built = buildLayout(f.id);
    const groups = new Set(built.shapes.map((s) => s.group).filter(Boolean));
    assert.ok(groups.size >= 4, `${f.id} should define >= 4 architectural part groups (got ${groups.size})`);
  }

  // Procedural Gothic Fusion Generator covers all 5 archetypes deterministically & diversely
  const genDef = getLayout('gothic-fusion-generator');
  assert.equal(genDef.randomizable, true);
  assert.equal(genDef.defaultPlan, 'random');
  assert.equal(genDef.plans, FUSION_PLANS);

  const footprints = new Set();
  for (const p of FUSION_PLANS.filter((x) => x.id !== 'random')) {
    const a = buildLayout('gothic-fusion-generator', {}, 'dark-gothic', { seed: 5151, plan: p.id });
    const b = buildLayout('gothic-fusion-generator', {}, 'dark-gothic', { seed: 5151, plan: p.id });
    assert.equal(a.meta.plan, p.id);
    assert.deepEqual(a.bounds, b.bounds, `fusion ${p.id} must be deterministic`);
    assert.ok(a.meta.features.length >= 3, `fusion ${p.id} should report feature chips`);
    footprints.add(a.bounds.size.join('x'));
  }
  assert.ok(footprints.size >= 3, 'different fusion archetypes should yield distinct bounding silhouettes');

  const rolledPlans = new Set();
  for (const seed of [1001, 2002, 3003, 4004, 5005, 6006, 7007, 8008, 9009, 10010, 12345, 54321]) {
    rolledPlans.add(buildLayout('gothic-fusion-generator', {}, 'dark-gothic', { seed }).meta.plan);
  }
  assert.ok(rolledPlans.size >= 4, `random Gothic Fusion Generator should cover >= 4 archetypes across seeds, got: ${[...rolledPlans].join(', ')}`);
});

test('Gothic Fusion layouts voxelize cleanly with domes, vaulted passages, stained glass & iron portcullises', () => {
  // 1. Astral Scriptorium & Observatory (tests dome + flying buttress scriptorium + rose windows)
  const obs = buildLayout('gothic-observatory-abbey', { width: 13, length: 19, wallHeight: 9, roofRise: 7 }, 'arcane-weathered');
  assert.ok(obs.shapes.some((s) => s.type === 'dome'), 'Observatory should include a dome primitive');
  const vObs = voxelizeLayout(obs);
  const sObs = summarize(vObs, BLOCKS.length);
  assert.ok(sObs.full > 300, 'Observatory should produce solid masonry');
  assert.ok(sObs.slab > 10, 'Observatory dome & arches should produce smooth slabs');
  assert.ok(sObs.custom > 80, 'Observatory should paste stained-glass lancets, rose windows & flying buttresses');
  const obsCustom = [...sObs.perCustom.keys()];
  assert.ok(obsCustom.some((k) => k.includes('stained_glass')), 'Observatory should include celestial stained glass');

  // 2. Gothic Manor Taproom & Inn (tests vaulted carriage archway + jettied upper story + oast turret)
  const tap = buildLayout('gothic-manor-taproom', { width: 13, length: 19, wallHeight: 8, roofRise: 7 }, 'dark-gothic');
  const vTap = voxelizeLayout(tap);
  const sTap = summarize(vTap, BLOCKS.length);
  assert.ok(sTap.full > 350 && sTap.stair > 30 && sTap.custom > 80, 'Manor Taproom should voxelize richly');

  // 3. Fortified Canal Gatehouse (tests wide carved canal passage + dual iron-bar portcullises)
  const gate = buildLayout('gothic-gatehouse-bridge', { width: 19, length: 13, wallHeight: 9, roofRise: 7 }, 'dark-gothic');
  const vGate = voxelizeLayout(gate);
  const sGate = summarize(vGate, BLOCKS.length);
  const gateCustom = [...sGate.perCustom.keys()];
  assert.ok(gateCustom.some((k) => k.includes('iron_bars')), 'Canal Gatehouse should include iron-bar portcullis teeth');
  // Center ground-level canal archway must be open navigable AIR
  const cx = Math.floor(vGate.W / 2), cz = Math.floor(vGate.D / 2);
  assert.equal(vGate.kind[(2 * vGate.D + cz) * vGate.W + cx], AIR, 'Canal Gatehouse vaulted passage should be open air');
});

test('Gothic roofs enclose gable ends solidly into the arch shell while preserving gable rose windows', () => {
  const isOccupied = (v, x, y, z) => {
    if (x < 0 || y < 0 || z < 0 || x >= v.W || y >= v.H || z >= v.D) return false;
    return v.kind[(y * v.D + z) * v.W + x] !== AIR;
  };
  const cellState = (v, x, y, z) => {
    if (x < 0 || y < 0 || z < 0 || x >= v.W || y >= v.H || z >= v.D) return '';
    const idx = (y * v.D + z) * v.W + x;
    if (v.kind[idx] === CUSTOM) return v.custom[v.meta[idx]] || '';
    return v.kind[idx] === AIR ? '' : (BLOCKS[v.mat[idx]]?.id || '');
  };

  for (const [id, over, opts] of [
    ['gothic-chapel', { width: 9, length: 13, wallHeight: 7, roofRise: 7 }, {}],
    ['gothic-cathedral', { width: 15, length: 27, wallHeight: 11, roofRise: 11 }, {}],
    ['gothic-abbey', { width: 11, length: 19, wallHeight: 9, roofRise: 8 }, {}],
    ['gothic-manor', { width: 11, length: 17, wallHeight: 9, roofRise: 8 }, { plan: 'l-shape', seed: 1042 }],
    ['gothic-manor-taproom', { width: 13, length: 19, wallHeight: 8, roofRise: 7 }, {}],
  ]) {
    const plan = buildLayout(id, over, 'dark-gothic', opts);
    const v = voxelizeLayout(plan);
    const origin = plan.bounds.min;
    const roofFrame = plan.shapes.find((s) => s.type === 'gothic_frame' && (s.gothic?.kind || 'roof') === 'roof' && Math.round(s.rotation?.[1] || 0) === 0);
    assert.ok(roofFrame, `${id} should have a Z-aligned roof gothicFrame`);
    const g = roofFrame.gothic;
    const wallTopY = Math.round(roofFrame.position[1] + g.wallHeight - origin[1]);
    const halfLen = Math.round(g.length) / 2;
    const centerX = Math.round(roofFrame.position[0] - origin[0]);

    if (g.gableEnds === 'both' || g.gableEnds === 'back') {
      const zBack = Math.round(roofFrame.position[2] - halfLen + 1.5 - origin[2]);
      let filled = 0;
      const checkRows = Math.max(3, Math.round(g.rise * 0.65));
      for (let r = 1; r <= checkRows; r++) {
        if (isOccupied(v, centerX, wallTopY + r, zBack) || isOccupied(v, centerX, wallTopY + r, zBack + 1)) filled++;
      }
      assert.equal(filled, checkRows, `${id} back gable should be solidly enclosed across all ${checkRows} rows above wallH`);
    }

    if (g.gableEnds === 'both' || g.gableEnds === 'front') {
      const zFront = Math.round(roofFrame.position[2] + halfLen - 1.5 - origin[2]);
      let sealedOrGlass = 0;
      const checkRows = Math.max(3, Math.round(g.rise * 0.65));
      for (let r = 1; r <= checkRows; r++) {
        const y = wallTopY + r;
        const hit = isOccupied(v, centerX, y, zFront) ||
          isOccupied(v, centerX, y, zFront - 1) ||
          isOccupied(v, centerX, y, zFront + 1);
        if (hit) sealedOrGlass++;
      }
      assert.equal(sealedOrGlass, checkRows, `${id} front gable should be enclosed (or filled with stained-glass rose) across all ${checkRows} rows`);
    }
  }

  // Chapel front gable rose window must carve cleanly through the solid gable wall with stained glass intact
  const chapel = buildLayout('gothic-chapel', { width: 9, length: 13, wallHeight: 7, roofRise: 7 }, 'dark-gothic');
  const vCh = voxelizeLayout(chapel);
  const oCh = chapel.bounds.min;
  const zRoseMin = Math.round(6.5 - 2 - oCh[2]);
  const zRoseMax = Math.round(6.5 + 1 - oCh[2]);
  let gableGlassCount = 0;
  for (let y = Math.round(8 - oCh[1]); y < vCh.H; y++) {
    for (let z = zRoseMin; z <= zRoseMax; z++) {
      for (let x = 0; x < vCh.W; x++) {
        if (cellState(vCh, x, y, z).includes('stained_glass')) gableGlassCount++;
      }
    }
  }
  assert.ok(gableGlassCount >= 5, `Chapel front gable rose window must preserve stained glass after stamp priority sorting (got ${gableGlassCount})`);
});

test('Interior Gothic beams, queen posts, and king posts connect solidly to the arch ceiling with zero floating endpoints', () => {
  const isOccupied = (v, x, y, z) => {
    if (x < 0 || y < 0 || z < 0 || x >= v.W || y >= v.H || z >= v.D) return false;
    return v.kind[(y * v.D + z) * v.W + x] !== AIR;
  };
  const customState = (v, x, y, z) => {
    if (x < 0 || y < 0 || z < 0 || x >= v.W || y >= v.H || z >= v.D) return '';
    const idx = (y * v.D + z) * v.W + x;
    return v.kind[idx] === CUSTOM ? (v.custom[v.meta[idx]] || '') : '';
  };

  for (const [id, over, opts] of [
    ['gothic-chapel', { width: 9, length: 13, wallHeight: 7, roofRise: 7 }, {}],
    ['gothic-cathedral', { width: 15, length: 27, wallHeight: 11, roofRise: 11 }, {}],
    ['gothic-manor', { width: 11, length: 17, wallHeight: 9, roofRise: 8 }, { plan: 'l-shape', seed: 1042 }],
    ['gothic-manor-taproom', { width: 13, length: 19, wallHeight: 8, roofRise: 7 }, {}],
  ]) {
    const plan = buildLayout(id, over, 'dark-gothic', opts);
    const v = voxelizeLayout(plan);

    let beamRunsChecked = 0;
    for (let y = 0; y < v.H; y++) {
      for (let z = 0; z < v.D; z++) {
        let x = 0;
        while (x < v.W) {
          if (customState(v, x, y, z).includes('_log[axis=x]')) {
            const x0 = x;
            while (x < v.W && customState(v, x, y, z).includes('_log[axis=x]')) x++;
            const x1 = x - 1;
            if (x1 - x0 >= 3) {
              beamRunsChecked++;
              const leftAnchored = isOccupied(v, x0 - 1, y, z) || isOccupied(v, x0, y + 1, z);
              const rightAnchored = isOccupied(v, x1 + 1, y, z) || isOccupied(v, x1, y + 1, z);
              assert.ok(leftAnchored, `${id} collar beam at y=${y}, z=${z} left end x=${x0} must anchor into arch/rib/roof`);
              assert.ok(rightAnchored, `${id} collar beam at y=${y}, z=${z} right end x=${x1} must anchor into arch/rib/roof`);

              for (let px = x0; px <= x1; px++) {
                if (!customState(v, px, y + 1, z).includes('fence')) continue;
                let py = y + 1;
                while (py < v.H && customState(v, px, py, z).includes('fence')) py++;
                const topConnected = isOccupied(v, px, py, z) ||
                  isOccupied(v, px - 1, py - 1, z) || isOccupied(v, px + 1, py - 1, z);
                assert.ok(topConnected, `${id} vertical truss post at x=${px}, z=${z} stopping at y=${py - 1} must touch the arch ceiling`);
              }
            }
          } else {
            x++;
          }
        }
      }
    }
    assert.ok(beamRunsChecked >= 1, `${id} should have at least one interior collar beam checked`);
  }
});

test('Fortified Walls category provides all 8 connectable wall shapes, vertical block gradients, and height-adaptive architecture', () => {
  const gothic = STYLES.find((s) => s.id === 'gothic');
  assert.ok(gothic.categories.some((c) => c.id === 'wall'), 'Gothic style should expose Fortified Walls category');
  const wallLayouts = LAYOUTS.filter((l) => l.style === 'gothic' && l.category === 'wall');
  assert.equal(wallLayouts.length, 9, 'Expected 1 generator + 8 standalone modular wall layouts');

  const kit = getLayout('gothic-wall-kit');
  assert.equal(kit.randomizable, true);
  assert.equal(kit.defaultPlan, 'random');
  assert.equal(WALL_PLANS.length, 9, 'WALL_PLANS should include random + 8 wall shapes');

  // Every wall shape builds cleanly with positive stamp blocks and expected connector counts
  const shapePlans = WALL_PLANS.filter((p) => p.id !== 'random').map((p) => p.id);
  for (const planId of shapePlans) {
    const built = buildLayout('gothic-wall-kit', { width: 7, length: 19, wallHeight: 16, roofRise: 4 }, 'dark-gothic', { plan: planId, seed: 4201 });
    assert.equal(built.meta.plan, planId);
    const g = built.shapes[0].gothic;
    const sp = fortifiedWallSpec(g);
    const st = buildGothicFraming(g);
    const count = Object.keys(st.blocks).length;
    assert.ok(count > 800, `Fortified wall ${planId} should generate substantial thick 3D masonry (got ${count})`);
    assert.equal(sp.connectors.length, planId === 't-junction' ? 3 : 2, `${planId} connector count`);
  }

  // Random mode across multiple seeds hits diverse wall shapes
  const hitPlans = new Set();
  for (let seed = 4001; seed < 4045; seed++) {
    const b = buildLayout('gothic-wall-kit', {}, 'dark-gothic', { plan: 'random', seed });
    hitPlans.add(b.meta.plan);
  }
  assert.ok(hitPlans.size >= 5, `Random wall generator should hit diverse shapes (got ${[...hitPlans].join(', ')})`);

  // Vertical block gradient shifts organically from darker base blocks to lighter upper stone across all 4 palettes
  for (const pal of GOTHIC_PALETTES) {
    const b = buildLayout('gothic-wall-straight', { width: 7, length: 19, wallHeight: 18, roofRise: 4 }, pal.id);
    const st = buildGothicFraming(b.shapes[0].gothic);
    const uniqueMats = new Set(Object.values(st.blocks).map((s) => s.split('[')[0]));
    assert.ok(uniqueMats.size >= 8, `${pal.id} fortified wall should blend rich vertical gradient blocks (got ${uniqueMats.size})`);
  }

  // Dark-gothic specific vertical gradient direction check: blackstone/cobbled at bottom, tuff at top
  const darkWall = buildGothicFraming(buildLayout('gothic-wall-straight', { width: 7, length: 21, wallHeight: 20, roofRise: 4 }, 'dark-gothic').shapes[0].gothic);
  let botDark = 0, botLight = 0, topDark = 0, topLight = 0;
  for (const [k, st] of Object.entries(darkWall.blocks)) {
    const y = Number(k.split(',')[1]);
    if (y <= 2) {
      if (st.includes('blackstone') || st.includes('cobbled_deepslate')) botDark++;
      if (st.includes('tuff')) botLight++;
    } else if (y >= 16 && y <= 19) {
      if (st.includes('blackstone') || st.includes('cobbled_deepslate')) topDark++;
      if (st.includes('tuff')) topLight++;
    }
  }
  assert.ok(botDark > botLight * 3, `Base layers should favor darker stone (dark=${botDark}, light=${botLight})`);
  assert.ok(topLight > topDark * 2, `Upper layers should transition toward lighter tuff stone (light=${topLight}, dark=${topDark})`);

  // Height-adaptive tiers evolve across H=7, 14, 20, 28
  assert.equal(wallHeightTier(7, 7).tier, 1);
  assert.equal(wallHeightTier(14, 7).tier, 2);
  assert.equal(wallHeightTier(20, 7).tier, 3);
  assert.equal(wallHeightTier(28, 7).tier, 4);

  // Tier 3 (H=20, T=7) carves a vaulted internal patrol gallery with hanging lanterns
  const midX = Math.floor(darkWall.size[0] / 2);
  const centerZ = 4; // halfT (3) + outerPad (1)
  let galleryAir = 0;
  for (let y = 8; y <= 12; y++) {
    if (!darkWall.blocks[`${midX},${y},${centerZ}`]) galleryAir++;
  }
  assert.ok(galleryAir >= 2, `Tall thick wall (H=20, T=7) should carve an open vaulted internal patrol gallery (got ${galleryAir} air cells)`);

  // Monumental Tier 4 (H=28, T=7) carves TWO stacked vaulted patrol galleries and crowns buttresses with iron pinnacles
  const tallWall = buildGothicFraming(buildLayout('gothic-wall-straight', { width: 7, length: 19, wallHeight: 28, roofRise: 4 }, 'dark-gothic').shapes[0].gothic);
  let lowGalAir = 0, highGalAir = 0, highPinnacleIron = 0;
  for (let y = 12; y <= 16; y++) if (!tallWall.blocks[`${midX},${y},${centerZ}`]) lowGalAir++;
  for (let y = 20; y <= 24; y++) if (!tallWall.blocks[`${midX},${y},${centerZ}`]) highGalAir++;
  for (const [k, st] of Object.entries(tallWall.blocks)) {
    if (Number(k.split(',')[1]) >= 32 && st.includes('iron_bars')) highPinnacleIron++;
  }
  assert.ok(lowGalAir >= 2 && highGalAir >= 2, `Monumental wall should carve dual stacked patrol galleries (low=${lowGalAir}, high=${highGalAir})`);
  assert.ok(highPinnacleIron >= 2, `Monumental wall should crown buttresses with high pinnacle spires (got ${highPinnacleIron})`);

  // Flush open connectors: x=0 and x=W-1 must have open walkable wall-walk above y=H
  const [dW, , dD] = darkWall.size;
  for (const endX of [0, dW - 1]) {
    assert.ok(darkWall.blocks[`${endX},19,${centerZ}`], `Connector x=${endX} must have solid wall-walk paving at y=19`);
    assert.equal(darkWall.blocks[`${endX},20,${centerZ}`], undefined, `Connector x=${endX} must stay open at y=20 for seamless walking`);
    assert.equal(darkWall.blocks[`${endX},21,${centerZ}`], undefined, `Connector x=${endX} must stay open at y=21 for seamless walking`);
  }

  // Gate Wall archway must be completely open through entire wall depth from ground y=0..5 with overhead portcullis bars
  const gateWall = buildGothicFraming(buildLayout('gothic-wall-gate', { width: 7, length: 21, wallHeight: 16, roofRise: 4 }, 'dark-gothic').shapes[0].gothic);
  const gCx = Math.floor(gateWall.size[0] / 2);
  for (let z = 0; z < gateWall.size[2]; z++) {
    for (let y = 0; y <= 5; y++) {
      assert.equal(gateWall.blocks[`${gCx},${y},${z}`], undefined, `Gate archway must be clear air at (${gCx},${y},${z})`);
    }
  }
  const hasPortcullis = Object.values(gateWall.blocks).some((s) => s.includes('iron_bars'));
  assert.ok(hasPortcullis, 'Portcullis Gate Wall should include overhead iron-bar portcullis teeth');
});

test('Independent categories expose standalone Inns & Taprooms, Astrology & Towers, and Guilds & Civic buildings', () => {
  const gothic = STYLES.find((s) => s.id === 'gothic');
  const catIds = new Set(gothic.categories.map((c) => c.id));
  for (const required of ['wall', 'fusion', 'church', 'house', 'castle', 'inn', 'observatory', 'guild']) {
    assert.ok(catIds.has(required), `Gothic style should expose independent category "${required}"`);
  }

  for (const [cat, expectedIds] of [
    ['inn', ['gothic-taproom', 'gothic-coaching-inn']],
    ['observatory', ['gothic-astrology-tower', 'gothic-clocktower']],
    ['guild', ['gothic-guildhall', 'gothic-scriptorium']],
  ]) {
    const items = LAYOUTS.filter((l) => l.style === 'gothic' && l.category === cat);
    assert.ok(items.length >= 2, `Category "${cat}" should have at least 2 standalone layouts`);
    for (const id of expectedIds) {
      assert.ok(items.some((l) => l.id === id), `Category "${cat}" should contain ${id}`);
    }
  }

  // Voxelize a representative standalone building from each new category and verify architecture & Litematica groups
  const checks = [
    ['gothic-taproom', { width: 11, length: 15, wallHeight: 8, roofRise: 7 }, ['stained_glass', 'fence']],
    ['gothic-coaching-inn', { width: 19, length: 15, wallHeight: 9, roofRise: 7 }, ['stained_glass', 'fence']],
    ['gothic-astrology-tower', { width: 11, length: 15, wallHeight: 16, roofRise: 7 }, ['stained_glass', 'deepslate_tiles']],
    ['gothic-clocktower', { width: 9, length: 9, wallHeight: 18, roofRise: 10 }, ['stained_glass', 'stairs']],
    ['gothic-guildhall', { width: 19, length: 13, wallHeight: 9, roofRise: 7 }, ['stained_glass', 'fence']],
    ['gothic-scriptorium', { width: 11, length: 19, wallHeight: 10, roofRise: 8 }, ['stained_glass', 'fence']],
  ];
  for (const [id, over, tokens] of checks) {
    const plan = buildLayout(id, over, 'dark-gothic');
    const groups = new Set(plan.shapes.map((s) => s.group));
    assert.ok(groups.size >= 4, `${id} should organize into >= 4 Litematica groups (got ${groups.size})`);
    const v = voxelizeLayout(plan);
    const s = summarize(v, BLOCKS.length);
    assert.ok(s.full + s.slab + s.stair + s.custom > 1500, `${id} should voxelize into a substantial structure`);
    const allBlockKeys = [
      ...s.perCustom.keys(),
      ...BLOCKS.filter((_, i) => s.perMat[i].full + s.perMat[i].slab + s.perMat[i].stair > 0).map((b) => b.id),
    ];
    for (const tok of tokens) {
      assert.ok(allBlockKeys.some((k) => k.includes(tok)), `${id} should include "${tok}" details`);
    }
  }

  // Coaching Inn drive-through carriage arch must be open air at ground level
  const innPlan = buildLayout('gothic-coaching-inn', { width: 19, length: 15, wallHeight: 9, roofRise: 7 }, 'dark-gothic');
  const vInn = voxelizeLayout(innPlan);
  const cx = Math.floor(vInn.W / 2), cz = Math.floor(vInn.D / 2);
  assert.equal(vInn.kind[(2 * vInn.D + cz) * vInn.W + cx], AIR, 'Coaching Inn central vaulted carriage archway should be open air');

  // Clocktower must have 4-sided clock-face rose windows (+Z, -Z, +X, -X)
  const clkPlan = buildLayout('gothic-clocktower', {}, 'dark-gothic');
  const roses = clkPlan.shapes.filter((s) => s.type === 'gothic_frame' && s.gothic?.kind === 'rose_window');
  assert.equal(roses.length, 4, 'Standalone Clocktower should have 4 circular clock-face rose windows');
});

test('Japanese style is active with matching 8 general-purpose categories and 4 valid palettes', () => {
  const gothic = STYLES.find((s) => s.id === 'gothic');
  const ea = STYLES.find((s) => s.id === 'japanese');
  assert.ok(ea && !ea.comingSoon, 'Japanese style must be active');

  // Exact same category IDs as Gothic so general-use buildings repeat cleanly across styles
  const gothicCats = gothic.categories.map((c) => c.id);
  const eaCats = ea.categories.map((c) => c.id);
  assert.deepEqual(eaCats, gothicCats, 'Japanese categories must match Gothic category IDs');

  assert.equal(EAST_ASIAN_PALETTES.length, 4);
  const validBlocks = new Set(BLOCKS.map((b) => b.id));
  for (const pal of EAST_ASIAN_PALETTES) {
    for (const [role, matId] of Object.entries(pal.mats)) {
      assert.ok(validBlocks.has(matId), `Japanese palette ${pal.id}.${role} uses valid block ${matId}`);
    }
  }

  // Every one of the 8 functional categories must have populated Japanese layouts
  const eaLayouts = LAYOUTS.filter((l) => l.style === 'japanese');
  assert.ok(eaLayouts.length >= 28, `Expected >= 28 Japanese layouts (got ${eaLayouts.length})`);
  for (const catId of ['wall', 'fusion', 'church', 'house', 'castle', 'inn', 'observatory', 'guild']) {
    const inCat = eaLayouts.filter((l) => l.category === catId);
    assert.ok(inCat.length >= 2, `Japanese category "${catId}" must have at least 2 layouts (got ${inCat.length})`);
  }
});

test('every Japanese layout builds cleanly across compact, standard, and grand scales', () => {
  const eaLayouts = LAYOUTS.filter((l) => l.style === 'japanese');
  for (const l of eaLayouts) {
    for (const mode of ['min', 'std', 'max']) {
      const sz = {};
      for (const k of ['width', 'length', 'wallHeight', 'roofRise']) {
        sz[k] = mode === 'min' ? l.limits[k][0] : mode === 'max' ? l.limits[k][1] : l.defaults[k];
      }
      const built = buildLayout(l.id, sz, 'kyoto-crimson');
      assert.ok(built.shapes.length >= 1, `${l.id} (${mode}) must produce shapes`);
      const [W, H, D] = built.bounds.size;
      assert.ok(W > 0 && H > 0 && D > 0, `${l.id} (${mode}) must have positive bounds (${W}x${H}x${D})`);
    }
  }
});

test('Japanese parametric stamps build concave curved eaves, upturned corners, shoji facades, and torii gates', () => {
  // 1. Irimoya sweeping curved roof: upturned corner tips rise higher than center of front eave edge
  const iri = buildGothicFraming({
    kind: 'ea_roof', roofStyle: 'irimoya', wallSpan: 11, wallLen: 15, rise: 7, eaveOverhang: 3, paletteId: 'kyoto-crimson',
  });
  const [iW, iH, iD] = iri.size;
  let cornerMaxY = -1, edgeMidMaxY = -1;
  for (let y = 0; y < iH; y++) {
    if (iri.blocks[`0,${y},0`]) cornerMaxY = y;
    if (iri.blocks[`${Math.floor(iW / 2)},${y},0`]) edgeMidMaxY = y;
  }
  assert.ok(cornerMaxY > edgeMidMaxY, `Flying corner tip (${cornerMaxY}) must curve upward above eave midpoint (${edgeMidMaxY})`);
  assert.ok(Object.values(iri.blocks).some((s) => s.includes('lantern')), 'Japanese roof should hang corner lanterns');

  // 2. Pagoda roof with gilded sorin spire finial
  const pag = buildGothicFraming({
    kind: 'ea_roof', roofStyle: 'pagoda', wallSpan: 9, wallLen: 9, rise: 6, eaveOverhang: 3, sorin: true, sorinHeight: 6, paletteId: 'imperial-jade',
  });
  const [pW, pH, pD] = pag.size;
  assert.ok(Object.values(pag.blocks).some((s) => s.includes('copper') || s.includes('gold')), 'Pagoda sorin spire should include gilded finial blocks');
  assert.ok(pag.blocks[`${Math.floor(pW / 2)},${pH - 2},${Math.floor(pD / 2)}`], 'Sorin spire should reach near the top of the stamp');

  // 3. Post-and-beam facade with shoji windows & wrap-around engawa veranda
  const fac = buildGothicFraming({
    kind: 'ea_facade', span: 13, length: 13, wallHeight: 6, veranda: true, plinth: true, paletteId: 'sakura-zen',
  });
  assert.ok(Object.values(fac.blocks).some((s) => s.includes('stained_glass')), 'Japanese facade should include glowing shoji glass');
  assert.ok(Object.values(fac.blocks).some((s) => s.includes('fence')), 'Engawa veranda should include wooden railings');

  // 4. Curved-lintel Torii gate with open walkthrough center and upturned kasagi tips
  const torii = buildGothicFraming({
    kind: 'ea_torii', portalWidth: 7, portalHeight: 9, paletteId: 'kyoto-crimson',
  });
  const tCx = Math.floor(torii.size[0] / 2);
  const tCz = Math.floor(torii.size[2] / 2);
  for (let y = 0; y <= 4; y++) {
    assert.equal(torii.blocks[`${tCx},${y},${tCz}`], undefined, `Torii center walkthrough must be open air at y=${y}`);
  }
  assert.ok(torii.blocks[`0,${torii.size[1] - 2},${tCz}`], 'Torii upturned outer kasagi lintel tip should exist at x=0');
  assert.ok(Object.values(torii.blocks).some((s) => s.includes('lantern')), 'Torii gate should include hanging lanterns');
});

test('Japanese Fortified Walls provide all 8 connectable shapes, vertical stone gradients, white plaster dobei, and 4 height tiers', () => {
  const eaWallIds = LAYOUTS.filter((l) => l.style === 'japanese' && l.category === 'wall').map((l) => l.id);
  assert.ok(eaWallIds.includes('ea-wall-kit'));
  assert.equal(eaWallIds.length, 9, 'Japanese Wall category should expose kit generator + 8 shapes');

  // All 8 shapes generate substantial thick ishigaki walls with white plaster breastworks & ceramic tile eaves
  for (const plan of WALL_PLANS.filter((p) => p.id !== 'random')) {
    const built = buildLayout('ea-wall-kit', { width: 7, length: 19, wallHeight: 15, roofRise: 4 }, 'kyoto-crimson', { plan: plan.id, seed: 6011 });
    const st = buildGothicFraming(built.shapes[0].gothic);
    const vals = Object.values(st.blocks);
    assert.ok(vals.length > 900, `EA wall "${plan.id}" should be a thick volumetric structure (got ${vals.length} blocks)`);
    assert.ok(vals.some((s) => s.includes('quartz')), `EA wall "${plan.id}" should include white shikkui plaster dobei`);
    assert.ok(vals.some((s) => s.includes('deepslate_tile')), `EA wall "${plan.id}" should include dark ceramic-tile coping eaves`);
  }

  // Vertical weathered ishigaki stone gradient (mossy/cobble heavier at bottom, stone_bricks/andesite heavier at top)
  const spSpec = eastAsianWallSpec({ wallPlan: 'straight', thickness: 9, length: 19, wallHeight: 20, parapetHeight: 4, paletteId: 'kyoto-crimson' });
  const gradWall = buildGothicFraming(buildLayout('ea-wall-straight', { width: 9, length: 19, wallHeight: 20, roofRise: 4 }, 'kyoto-crimson').shapes[0].gothic);
  let botDark = 0, topLight = 0;
  for (const [k, st] of Object.entries(gradWall.blocks)) {
    const y = Number(k.split(',')[1]);
    if (y <= 5 && (st.includes('cobbled') || st.includes('mossy'))) botDark++;
    if (y >= 11 && y <= 17 && (st.includes('stone_bricks') || st.includes('andesite') || st.includes('tuff'))) topLight++;
  }
  assert.ok(botDark > 25 && topLight > 25, `Ishigaki wall should transition vertically from dark/mossy base (${botDark}) to lighter upper stone (${topLight})`);

  // Height-adaptive 4 tiers: H=7 (Tier 1), H=14 (Tier 2), H=20 (Tier 3 gallery), H=28 (Tier 4 dual galleries + finials)
  assert.equal(eastAsianWallTier(7, 7).tier, 1);
  assert.equal(eastAsianWallTier(14, 7).tier, 2);
  assert.equal(eastAsianWallTier(20, 7).tier, 3);
  assert.equal(eastAsianWallTier(28, 9).tier, 4);

  const citadelWall = buildGothicFraming(buildLayout('ea-wall-straight', { width: 9, length: 19, wallHeight: 28, roofRise: 5 }, 'kyoto-crimson').shapes[0].gothic);
  const midX = Math.floor(citadelWall.size[0] / 2);
  const centerZ = Math.round(spSpec.edges[0].az);
  let lowAir = 0, highAir = 0;
  for (let y = 12; y <= 16; y++) if (!citadelWall.blocks[`${midX},${y},${centerZ}`]) lowAir++;
  for (let y = 20; y <= 25; y++) if (!citadelWall.blocks[`${midX},${y},${centerZ}`]) highAir++;
  assert.ok(lowAir >= 2 && highAir >= 2, `Tier 4 Japanese Great Wall should carve dual stacked patrol galleries (low=${lowAir}, high=${highAir})`);

  // Flush open connectors at west/east ends
  const [gW] = gradWall.size;
  for (const endX of [0, gW - 1]) {
    assert.ok(gradWall.blocks[`${endX},19,${centerZ}`], `EA wall connector x=${endX} must have solid wall-walk at y=19`);
    assert.equal(gradWall.blocks[`${endX},20,${centerZ}`], undefined, `EA wall connector x=${endX} must stay open above wall-walk at y=20`);
  }

  // Otemon vaulted gate wall must be clear air through the entire wall depth
  const gateWall = buildGothicFraming(buildLayout('ea-wall-gate', { width: 7, length: 21, wallHeight: 16, roofRise: 4 }, 'kyoto-crimson').shapes[0].gothic);
  const gCx = Math.floor(gateWall.size[0] / 2);
  for (let z = 0; z < gateWall.size[2]; z++) {
    for (let y = 0; y <= 5; y++) {
      assert.equal(gateWall.blocks[`${gCx},${y},${z}`], undefined, `Otemon gate passage must be open air at (${gCx},${y},${z})`);
    }
  }
});

test('Japanese Estate & Fusion generators and standalone category buildings voxelize cleanly', () => {
  // All 5 Japanese Estate plans & all 5 Japanese Fusion plans build deterministically
  for (const p of EA_ESTATE_PLANS.filter((x) => x.id !== 'random')) {
    const a = buildLayout('ea-estate-generator', {}, 'kyoto-crimson', { plan: p.id, seed: 5111 });
    const b = buildLayout('ea-estate-generator', {}, 'kyoto-crimson', { plan: p.id, seed: 5111 });
    assert.equal(a.meta.plan, p.id);
    assert.deepEqual(a.bounds, b.bounds);
  }
  for (const p of EA_FUSION_PLANS.filter((x) => x.id !== 'random')) {
    const a = buildLayout('ea-fusion-generator', {}, 'imperial-jade', { plan: p.id, seed: 5222 });
    const b = buildLayout('ea-fusion-generator', {}, 'imperial-jade', { plan: p.id, seed: 5222 });
    assert.equal(a.meta.plan, p.id);
    assert.deepEqual(a.bounds, b.bounds);
  }

  // Voxelize representative buildings across all standalone & fusion categories
  const checks = [
    ['ea-grand-pagoda', 'kyoto-crimson', ['deepslate_tile', 'copper', 'lantern']],
    ['ea-kyoto-shrine', 'kyoto-crimson', ['mangrove', 'deepslate_tile', 'lantern']],
    ['ea-siheyuan-manor', 'sakura-zen', ['blackstone', 'stained_glass', 'fence']],
    ['ea-tenshu-castle', 'kyoto-crimson', ['stone_bricks', 'deepslate_tile', 'copper']],
    ['ea-teahouse-tavern', 'golden-temple', ['red_nether_brick', 'lantern', 'fence']],
    ['ea-riverside-ryokan', 'kyoto-crimson', ['deepslate_tile', 'stained_glass', 'fence']],
    ['ea-celestial-observatory', 'imperial-jade', ['prismarine', 'mangrove']],
    ['ea-drum-bell-tower', 'kyoto-crimson', ['deepslate_tile', 'mangrove', 'copper']],
    ['ea-tea-guildhall', 'sakura-zen', ['blackstone', 'stained_glass']],
    ['ea-scroll-archive', 'golden-temple', ['red_nether_brick', 'stained_glass']],
    ['ea-bathhouse-inn', 'kyoto-crimson', ['deepslate_tile', 'mangrove', 'bricks']],
    ['ea-canal-watergate', 'imperial-jade', ['prismarine', 'stone_bricks']],
  ];
  for (const [id, pal, tokens] of checks) {
    const plan = buildLayout(id, {}, pal);
    const groups = new Set(plan.shapes.map((s) => s.group));
    assert.ok(groups.size >= 3, `${id} should organize into >= 3 Litematica build groups (got ${groups.size})`);
    const v = voxelizeLayout(plan);
    const s = summarize(v, BLOCKS.length);
    assert.ok(s.full + s.slab + s.stair + s.custom > 1500, `${id} should voxelize into a substantial structure`);
    const allKeys = [
      ...s.perCustom.keys(),
      ...BLOCKS.filter((_, i) => s.perMat[i].full + s.perMat[i].slab + s.perMat[i].stair > 0).map((b) => b.id),
    ];
    for (const tok of tokens) {
      assert.ok(allKeys.some((k) => k.includes(tok)), `${id} (${pal}) should contain "${tok}" architectural blocks`);
    }
  }

  // Canal Watergate central waterway arch must stay open air at water level
  const wgPlan = buildLayout('ea-canal-watergate', {}, 'kyoto-crimson');
  const vWg = voxelizeLayout(wgPlan);
  const cx = Math.floor(vWg.W / 2), cz = Math.floor(vWg.D / 2);
  assert.equal(vWg.kind[(2 * vWg.D + cz) * vWg.W + cx], AIR, 'Japanese Canal Watergate central waterway archway must be open air');
});

test('Gothic Grand Cathedral keeps nave, side aisles, transept crossing, and east apse completely hollow and walkable', () => {
  const scales = [
    { label: 'compact', over: { width: 11, length: 23, wallHeight: 10, roofRise: 8 } },
    { label: 'standard', over: {} },
    { label: 'grand', over: { width: 19, length: 45, wallHeight: 18, roofRise: 15 } },
  ];

  for (const { label, over } of scales) {
    const plan = buildLayout('gothic-cathedral', over, 'dark-gothic');
    const v = voxelizeLayout(plan);
    const [ox, oy, oz] = plan.bounds.min;
    const cellAt = (wx, wy, wz) => {
      const i = Math.floor(wx - ox), j = Math.floor(wy - oy), k = Math.floor(wz - oz);
      if (i < 0 || j < 0 || k < 0 || i >= v.W || j >= v.H || k >= v.D) return -1;
      return v.kind[i + k * v.W + j * v.W * v.D];
    };

    const W = plan.size.width % 2 === 0 ? plan.size.width + 1 : plan.size.width;
    const L = plan.size.length % 2 === 0 ? plan.size.length + 1 : plan.size.length;
    const H = Math.max(8, Math.round(plan.size.wallHeight));
    const aisleW = Math.max(3, Math.round(W * 0.42));
    const aisleH = Math.max(5, Math.round(H * 0.56));
    const transL = ((W + 2 * aisleW + 6) % 2 === 0) ? W + 2 * aisleW + 7 : W + 2 * aisleW + 6;
    const transZ = Math.round(-L * 0.08);
    const towerW = Math.max(5, Math.round(W * 0.44) | 1);

    // 1. Center nave + crossing + sanctuary apse archway must be 100% open air from east apse to west interior
    for (let wy = 2; wy <= Math.min(6, aisleH - 2); wy++) {
      for (let wz = Math.ceil(-L / 2 - 1); wz <= Math.floor(L / 2 - 3); wz++) {
        assert.equal(
          cellAt(0, wy, wz), AIR,
          `gothic-cathedral (${label}) nave centerline must be hollow at (0, ${wy}, ${wz})`,
        );
      }
    }

    // 2. Full transept arm-to-arm passage through the crossing must be 100% open air (no buttresses/walls cutting across!)
    for (let wy = 2; wy <= Math.min(6, aisleH - 2); wy++) {
      for (let wx = Math.ceil(-transL / 2 + 3); wx <= Math.floor(transL / 2 - 3); wx++) {
        assert.equal(
          cellAt(wx, wy, transZ), AIR,
          `gothic-cathedral (${label}) transept must be hollow at (${wx}, ${wy}, ${transZ})`,
        );
      }
    }

    // 3. Both side aisles (between nave wall and outer aisle wall) must be 100% open air with zero lower flyers or divider walls!
    const aisleMidX = Math.round(W / 2 + aisleW / 2 - 1);
    const maxAisleZ = Math.floor(L / 2 - towerW - 2);
    for (const side of [-1, 1]) {
      for (let wy = 2; wy <= Math.min(5, aisleH - 2); wy++) {
        for (let wz = Math.ceil(-L / 2 + 4); wz <= maxAisleZ; wz++) {
          assert.equal(
            cellAt(side * aisleMidX, wy, wz), AIR,
            `gothic-cathedral (${label}) ${side < 0 ? 'left' : 'right'} side aisle must be hollow at (${side * aisleMidX}, ${wy}, ${wz})`,
          );
        }
      }
    }

    // 4. Exterior flying buttress piers must still stand cleanly outside the outer aisle walls
    const buttressX = Math.floor(W / 2 + aisleW + 1);
    let buttressBlocks = 0;
    for (let wy = 2; wy <= H + 2; wy++) {
      for (let wz = Math.ceil(-L / 2 + 2); wz <= maxAisleZ; wz++) {
        if (cellAt(buttressX, wy, wz) !== AIR) buttressBlocks++;
        if (cellAt(-buttressX, wy, wz) !== AIR) buttressBlocks++;
      }
    }
    assert.ok(buttressBlocks >= 20, `gothic-cathedral (${label}) should retain exterior flying buttress piers`);
  }

  // Sibling cruciform / winged Gothic builds: Cathedral-Castle fusion & Scriptorium must keep crossings & alcoves clear
  const ccPlan = buildLayout('gothic-cathedral-castle', {}, 'dark-gothic');
  const vCc = voxelizeLayout(ccPlan);
  const [ccOx, ccOy, ccOz] = ccPlan.bounds.min;
  const ccAt = (wx, wy, wz) => vCc.kind[Math.floor(wx - ccOx) + Math.floor(wz - ccOz) * vCc.W + Math.floor(wy - ccOy) * vCc.W * vCc.D];
  const ccTransZ = Math.round(-ccPlan.size.length * 0.1);
  for (let wx = -8; wx <= 8; wx++) {
    assert.equal(ccAt(wx, 4, ccTransZ), AIR, `gothic-cathedral-castle crossing must be hollow at (${wx}, 4, ${ccTransZ})`);
  }

  const scPlan = buildLayout('gothic-scriptorium', {}, 'dark-gothic');
  const vSc = voxelizeLayout(scPlan);
  const [scOx, scOy, scOz] = scPlan.bounds.min;
  const scAt = (wx, wy, wz) => vSc.kind[Math.floor(wx - scOx) + Math.floor(wz - scOz) * vSc.W + Math.floor(wy - scOy) * vSc.W * vSc.D];
  for (let wx = -7; wx <= 7; wx++) {
    assert.equal(scAt(wx, 4, 0), AIR, `gothic-scriptorium alcove passage must be open air at (${wx}, 4, 0)`);
  }
});

test('Universal Minecraft Survival walkability: every non-wall Gothic & Japanese layout and generator plan has zero sealed ground-floor rooms', () => {
  const isPassable = (kd, st) => kd === AIR || (kd === CUSTOM && (st.includes('banner') || st.includes('carpet') || st.includes('torch') || st.includes('lantern') || st.includes('sign')));
  const isStep = (kd, st) => kd === BOTTOM || kd === STAIR || (kd === CUSTOM && ((st.includes('stairs') && !st.includes('half=top')) || (st.includes('slab') && st.includes('type=bottom'))));
  const isSolid = (kd, st) => !isPassable(kd, st);
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];

  const findUnreachableGroundRooms = (plan) => {
    const v = voxelizeLayout(plan);
    const { W, H, D, kind, meta, custom } = v;
    const idx = (i, j, k) => i + k * W + j * W * D;
    const inB = (i, j, k) => i >= 0 && i < W && j >= 0 && j < H && k >= 0 && k < D;
    const stateAt = (i, j, k) => (kind[idx(i, j, k)] === CUSTOM ? (custom[meta[idx(i, j, k)]] || '') : '');
    const pass = (i, j, k) => !inB(i, j, k) || isPassable(kind[idx(i, j, k)], stateAt(i, j, k));
    const step = (i, j, k) => inB(i, j, k) && isStep(kind[idx(i, j, k)], stateAt(i, j, k));
    const solid = (i, j, k) => inB(i, j, k) && isSolid(kind[idx(i, j, k)], stateAt(i, j, k));

    // A player (2 blocks tall) can stand on full floor blocks (standKind=1) or bottom slabs/stairs (standKind=2)
    const canStand = new Uint8Array(W * H * D);
    const standKind = new Uint8Array(W * H * D);
    for (let j = 0; j < H - 1; j++) {
      for (let k = 0; k < D; k++) {
        for (let i = 0; i < W; i++) {
          if (pass(i, j, k) && pass(i, j + 1, k)) {
            if (j === 0 || solid(i, j - 1, k)) { canStand[idx(i, j, k)] = 1; standKind[idx(i, j, k)] = 1; }
          } else if (step(i, j, k) && j + 2 < H && pass(i, j + 1, k) && pass(i, j + 2, k)) {
            canStand[idx(i, j, k)] = 1; standKind[idx(i, j, k)] = 2;
          }
        }
      }
    }

    // Flood-fill from outside perimeter using Minecraft Survival step rules (<=1 block up with headroom, <=3 blocks down)
    const vis = new Uint8Array(W * H * D);
    const queue = [];
    for (let j = 0; j <= Math.min(4, H - 2); j++) {
      for (let k = 0; k < D; k++) for (const i of [0, W - 1]) { const id = idx(i, j, k); if (canStand[id] && !vis[id]) { vis[id] = 1; queue.push(i, j, k); } }
      for (let i = 0; i < W; i++) for (const k of [0, D - 1]) { const id = idx(i, j, k); if (canStand[id] && !vis[id]) { vis[id] = 1; queue.push(i, j, k); } }
    }
    let head = 0;
    while (head < queue.length) {
      const ci = queue[head++], cj = queue[head++], ck = queue[head++];
      const cKind = standKind[idx(ci, cj, ck)];
      const cTop = cKind === 2 ? cj + 2 : cj + 1;
      for (const [di, dk] of dirs) {
        const ni = ci + di, nk = ck + dk;
        if (ni < 0 || ni >= W || nk < 0 || nk >= D) continue;
        for (let nj = Math.min(H - 2, cj + 1); nj >= Math.max(0, cj - 3); nj--) {
          const nid = idx(ni, nj, nk);
          if (!canStand[nid] || vis[nid]) continue;
          if (nj === cj + 1 && cKind === 1 && !pass(ci, cj + 2, ck)) continue;
          if (nj < cj) {
            let clear = true;
            for (let y = nj + 1; y <= cTop; y++) if (!pass(ni, y, nk)) { clear = false; break; }
            if (!clear) continue;
          }
          vis[nid] = 1;
          queue.push(ni, nj, nk);
        }
      }
    }

    // Identify enclosed ground-floor cells (lowest enclosed floor + 2 blocks tolerance for verandas/stepped landings)
    let minFloorJ = 999;
    const enclosed = [];
    for (let j = 1; j <= Math.min(7, H - 3); j++) {
      for (let k = 1; k < D - 1; k++) {
        for (let i = 1; i < W - 1; i++) {
          const id = idx(i, j, k);
          if (standKind[id] !== 1) continue;
          let isEnc = true;
          for (const [di, dk] of dirs) {
            let hit = false;
            for (let s = 1; s < Math.max(W, D); s++) {
              const ni = i + di * s, nk = k + dk * s;
              if (ni < 0 || ni >= W || nk < 0 || nk >= D) break;
              if (solid(ni, j, nk) || solid(ni, j + 1, nk)) { hit = true; break; }
            }
            if (!hit) { isEnc = false; break; }
          }
          if (isEnc) {
            if (j < minFloorJ) minFloorJ = j;
            if (!vis[id]) enclosed.push([i, j, k]);
          }
        }
      }
    }

    const maxGroundJ = minFloorJ < 999 ? minFloorJ + 2 : 4;
    const unreachSet = new Uint8Array(W * H * D);
    const unreach = [];
    for (const [i, j, k] of enclosed) {
      if (j <= maxGroundJ) { unreachSet[idx(i, j, k)] = 1; unreach.push([i, j, k]); }
    }

    // Group unreachable cells into connected room pockets (>= 9 cells and >= 2x2 interior span)
    const seen = new Uint8Array(W * H * D);
    const rooms = [];
    for (const [si, sj, sk] of unreach) {
      const sid = idx(si, sj, sk);
      if (seen[sid]) continue;
      const comp = [];
      const stack = [[si, sj, sk]];
      seen[sid] = 1;
      while (stack.length) {
        const [ci, cj, ck] = stack.pop();
        comp.push([ci, cj, ck]);
        for (const [di, dk] of dirs) {
          const ni = ci + di, nk = ck + dk;
          if (!inB(ni, cj, nk)) continue;
          const nid = idx(ni, cj, nk);
          if (unreachSet[nid] && !seen[nid]) { seen[nid] = 1; stack.push([ni, cj, nk]); }
        }
      }
      let minI = 999, maxI = -999, minK = 999, maxK = -999;
      for (const [ci, , ck] of comp) {
        if (ci < minI) minI = ci; if (ci > maxI) maxI = ci;
        if (ck < minK) minK = ck; if (ck > maxK) maxK = ck;
      }
      if (comp.length >= 9 && (maxI - minI + 1) >= 2 && (maxK - minK + 1) >= 2) {
        rooms.push({ cells: comp.length, y: sj + plan.bounds.min[1] });
      }
    }
    return rooms;
  };

  const targets = [];
  for (const l of LAYOUTS) {
    if (l.category === 'wall' || l.id.includes('-wall-')) continue;
    if (l.id === 'gothic-manor') {
      for (const p of MANOR_PLANS) if (p.id !== 'random') targets.push([`${l.id}[${p.id}]`, buildLayout(l.id, {}, null, { plan: p.id, seed: 1042 })]);
    } else if (l.id === 'gothic-fusion-generator') {
      for (const p of FUSION_PLANS) if (p.id !== 'random') targets.push([`${l.id}[${p.id}]`, buildLayout(l.id, {}, null, { plan: p.id, seed: 1042 })]);
    } else if (l.id === 'ea-estate-generator') {
      for (const p of EA_ESTATE_PLANS) if (p.id !== 'random') targets.push([`${l.id}[${p.id}]`, buildLayout(l.id, {}, null, { plan: p.id, seed: 1042 })]);
    } else if (l.id === 'ea-fusion-generator') {
      for (const p of EA_FUSION_PLANS) if (p.id !== 'random') targets.push([`${l.id}[${p.id}]`, buildLayout(l.id, {}, null, { plan: p.id, seed: 1042 })]);
    } else {
      targets.push([l.id, buildLayout(l.id)]);
    }
  }

  assert.equal(targets.length, 58, 'Should audit all 58 non-wall Gothic and Japanese layouts & generator plans');
  const failures = [];
  for (const [label, plan] of targets) {
    const rooms = findUnreachableGroundRooms(plan);
    if (rooms.length > 0) failures.push(`${label}: ${JSON.stringify(rooms)}`);
  }
  assert.deepEqual(failures, [], `All ground-floor interiors must be walkable in Survival:\n${failures.join('\n')}`);
});

test('multi-stone palette overhaul: all 6 Gothic and 4 Japanese palettes have valid textures, frame palettes, and wall gradients', () => {
  assert.equal(GOTHIC_PALETTES.length, 6, 'Gothic should expose 6 curated stone palettes');
  assert.ok(GOTHIC_PALETTES.some((p) => p.id === 'pale-limestone'), 'Should include pale-limestone palette');
  assert.ok(GOTHIC_PALETTES.some((p) => p.id === 'warm-abbey'), 'Should include warm-abbey palette');

  const validIds = new Set(BLOCKS.map((b) => b.id));
  for (const p of [...GOTHIC_PALETTES, ...EAST_ASIAN_PALETTES]) {
    const tex = BUILDING_TEXTURES[p.id];
    assert.ok(tex, `BUILDING_TEXTURES should define ${p.id}`);
    const reqRoles = GOTHIC_PALETTES.includes(p) ? ['wall', 'plinth', 'infill', 'trim', 'roof'] : ['wall', 'plinth', 'roof'];
    for (const role of reqRoles) {
      assert.ok(Array.isArray(tex[role]) && tex[role].length > 0, `${p.id} should define ${role} gradient bands`);
      for (const [t, entries] of tex[role]) {
        assert.ok(t >= 0 && t <= 1, `${p.id}.${role} band stop ${t} must be in [0, 1]`);
        for (const [id, w] of entries) {
          assert.ok(validIds.has(id), `${p.id}.${role} references unknown block "${id}"`);
          assert.ok(w > 0, `${p.id}.${role} weight for "${id}" must be positive`);
        }
      }
      const compiled = getCompiledTexture(p.id, role);
      assert.ok(Array.isArray(compiled) && compiled.length > 0, `${p.id}.${role} should compile`);
    }
    const swatches = paletteGradientSwatches(p.id, p.mats);
    assert.ok(swatches.length >= 4, `${p.id} should expose at least 4 gradient swatches`);
    for (const sid of swatches) assert.ok(validIds.has(sid), `Swatch "${sid}" must exist in BLOCKS`);
  }

  for (const p of GOTHIC_PALETTES) {
    assert.ok(GOTHIC_FRAME_PALETTES[p.id], `GOTHIC_FRAME_PALETTES should define ${p.id}`);
    assert.ok(WALL_GRADIENTS[p.id], `WALL_GRADIENTS should define ${p.id}`);
  }
});

test('multi-stone wall texturing creates clustered stone variety on Gothic Cathedral with valid stairs/slabs and toggles cleanly', () => {
  for (const palId of ['dark-gothic', 'classic-cathedral', 'pale-limestone', 'warm-abbey']) {
    const plan = buildLayout('gothic-cathedral', {}, palId);
    const vOn = voxelizeLayout(plan, { wallTexturing: true });
    const vOff = voxelizeLayout(plan, { wallTexturing: false });

    const matsOn = new Set();
    const matsOff = new Set();
    let badStairs = 0;
    let badSlabs = 0;
    for (let i = 0; i < vOn.kind.length; i++) {
      const k = vOn.kind[i];
      if (!k || k === CUSTOM) continue;
      const blk = BLOCKS[vOn.mat[i]];
      matsOn.add(blk.id);
      if (k === STAIR && !blk.stairs) badStairs++;
      if ((k === BOTTOM || k === TOP) && !blk.slab) badSlabs++;
    }
    for (let i = 0; i < vOff.kind.length; i++) {
      const k = vOff.kind[i];
      if (!k || k === CUSTOM) continue;
      matsOff.add(BLOCKS[vOff.mat[i]].id);
    }

    assert.equal(badStairs, 0, `${palId}: every textured stair voxel must use a block with vanilla stairs`);
    assert.equal(badSlabs, 0, `${palId}: every textured slab voxel must use a block with vanilla slabs`);
    assert.ok(matsOn.size >= 10, `${palId}: expected >= 10 distinct stone/masonry blocks with wallTexturing ON, got ${matsOn.size}`);
    assert.ok(matsOn.size > matsOff.size * 2, `${palId}: wallTexturing ON (${matsOn.size}) should add substantial variety over OFF (${matsOff.size})`);
  }
});

test('pickBuildingBlock transitions vertically from darker weathered base stones to lighter upper masonry deterministically', () => {
  const tex = getCompiledTexture('classic-cathedral', 'wall');
  const fallback = blockIndex('stone_bricks');
  let lowDark = 0, highDark = 0;
  let lowLight = 0, highLight = 0;
  const darkSet = new Set([blockIndex('mossy_cobblestone'), blockIndex('cobbled_deepslate'), blockIndex('tuff'), blockIndex('mossy_stone_bricks')]);
  const lightSet = new Set([blockIndex('andesite'), blockIndex('polished_andesite'), blockIndex('diorite'), blockIndex('stone')]);

  for (let x = 0; x < 30; x++) {
    for (let z = 0; z < 10; z++) {
      const bLow = pickBuildingBlock(tex, x, 1, z, 0, 20, fallback, 'full', 42);
      const bHigh = pickBuildingBlock(tex, x, 19, z, 0, 20, fallback, 'full', 42);
      const bLowAgain = pickBuildingBlock(tex, x, 1, z, 0, 20, fallback, 'full', 42);
      assert.equal(bLow, bLowAgain, 'pickBuildingBlock must be deterministic');
      if (darkSet.has(bLow)) lowDark++;
      if (darkSet.has(bHigh)) highDark++;
      if (lightSet.has(bLow)) lowLight++;
      if (lightSet.has(bHigh)) highLight++;
    }
  }
  assert.ok(lowDark > highDark * 2, `Base should have far more dark/mossy stone (${lowDark}) than upper wall (${highDark})`);
  assert.ok(highLight > lowLight * 2, `Upper wall should have far more light stone (${highLight}) than base (${lowLight})`);
});





