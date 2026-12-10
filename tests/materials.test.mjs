import test from 'node:test';
import assert from 'node:assert/strict';
import { BLOCKS, blockIndex, FULL, BOTTOM, STAIR, CUSTOM } from '../src/blocks.js';
import {
  blockTextureInfo,
  block3DTextureSpec,
  blockForm,
  blockFormLabel,
  summarizeBlockForms,
  computeMaterials,
  computeSectionMaterials,
  packContainers,
  packSectionsIntoContainers,
  computeSurvivalPrep,
  mcIconHTML,
  MC_TEXTURE_BASE,
} from '../src/materials.js';
import { summarize, summarizeFiltered } from '../src/voxelizer.js';
import { materialList, survivalMaterialList } from '../src/exporters.js';

function makeSummary({ perMatMap = {}, perCustom = [] } = {}) {
  const perMat = Array.from({ length: BLOCKS.length }, () => ({ full: 0, slab: 0, stair: 0 }));
  let full = 0, slab = 0, stair = 0, custom = 0;
  for (const [id, counts] of Object.entries(perMatMap)) {
    const idx = blockIndex(id);
    perMat[idx] = { full: counts.full || 0, slab: counts.slab || 0, stair: counts.stair || 0 };
    full += perMat[idx].full;
    slab += perMat[idx].slab;
    stair += perMat[idx].stair;
  }
  const customMap = new Map(perCustom);
  for (const n of customMap.values()) custom += n;
  return { full, slab, stair, custom, perMat, perCustom: customMap, perLayer: [] };
}

test('blockTextureInfo resolves vanilla 1.21.4 textures & shapes accurately', () => {
  const full = blockTextureInfo('minecraft:deepslate_bricks');
  assert.equal(full.shape, 'full');
  assert.equal(full.url, `${MC_TEXTURE_BASE}/block/deepslate_bricks.png`);

  const stair = blockTextureInfo('minecraft:deepslate_brick_stairs[facing=north,half=top]');
  assert.equal(stair.id, 'minecraft:deepslate_brick_stairs');
  assert.equal(stair.shape, 'stair');
  assert.equal(stair.url, `${MC_TEXTURE_BASE}/block/deepslate_bricks.png`);

  const tileSlab = blockTextureInfo('minecraft:deepslate_tile_slab');
  assert.equal(tileSlab.shape, 'slab');
  assert.equal(tileSlab.url, `${MC_TEXTURE_BASE}/block/deepslate_tiles.png`);

  const wall = blockTextureInfo('minecraft:tuff_brick_wall');
  assert.equal(wall.shape, 'wall');
  assert.equal(wall.url, `${MC_TEXTURE_BASE}/block/tuff_bricks.png`);

  const fence = blockTextureInfo('minecraft:dark_oak_fence');
  assert.equal(fence.shape, 'fence');
  assert.equal(fence.url, `${MC_TEXTURE_BASE}/block/dark_oak_planks.png`);

  const pane = blockTextureInfo('minecraft:purple_stained_glass_pane');
  assert.equal(pane.shape, 'pane');
  assert.equal(pane.url, `${MC_TEXTURE_BASE}/block/purple_stained_glass.png`);

  const trapdoor = blockTextureInfo('minecraft:spruce_trapdoor');
  assert.equal(trapdoor.shape, 'trapdoor');
  assert.equal(trapdoor.url, `${MC_TEXTURE_BASE}/block/spruce_trapdoor.png`);

  const waxed = blockTextureInfo('minecraft:waxed_oxidized_cut_copper_stairs');
  assert.equal(waxed.shape, 'stair');
  assert.equal(waxed.url, `${MC_TEXTURE_BASE}/block/oxidized_cut_copper.png`);

  const quartz = blockTextureInfo('minecraft:quartz_stairs');
  assert.equal(quartz.url, `${MC_TEXTURE_BASE}/block/quartz_block_side.png`);

  const lantern = blockTextureInfo('minecraft:soul_lantern[hanging=true]');
  assert.equal(lantern.shape, 'item');
  assert.equal(lantern.url, `${MC_TEXTURE_BASE}/item/soul_lantern.png`);

  const bars = blockTextureInfo('minecraft:iron_bars');
  assert.equal(bars.shape, 'item');
  assert.equal(bars.url, `${MC_TEXTURE_BASE}/block/iron_bars.png`);

  const html = mcIconHTML(stair, 32);
  assert.match(html, /class="mc-icon shape-stair"/);
  assert.match(html, /width:32px;height:32px/);
  assert.match(html, /onerror="this\.style\.display='none'"/);
});

test('computeMaterials merges perMat and perCustom duplicates cleanly', () => {
  const sum = makeSummary({
    perMatMap: { deepslate_bricks: { full: 40, slab: 6, stair: 10 } },
    perCustom: [
      ['minecraft:deepslate_bricks', 24],
      ['minecraft:deepslate_brick_stairs', 6],
    ],
  });
  const res = computeMaterials(sum, { useStonecutter: true });
  const fullEntry = res.placedItems.find((x) => x.id === 'minecraft:deepslate_bricks');
  const stairEntry = res.placedItems.find((x) => x.id === 'minecraft:deepslate_brick_stairs');
  assert.equal(fullEntry.count, 64);
  assert.equal(stairEntry.count, 16);
  assert.equal(res.totals.placed, 64 + 6 + 16);
});

test('Stonecutter ON vs OFF math & savings for stone stairs, slabs, and walls', () => {
  const sum = makeSummary({
    perMatMap: {
      deepslate_bricks: { full: 20, slab: 5, stair: 12 },
    },
    perCustom: [
      ['minecraft:deepslate_brick_wall', 7],
    ],
  });

  const withCut = computeMaterials(sum, { useStonecutter: true });
  const dsCut = withCut.survivalItems.find((x) => x.id === 'minecraft:deepslate_bricks');
  // 20 full + 12 stairs (1:1) + ceil(5/2)=3 slabs (1:2) + 7 walls (1:1) = 42
  assert.equal(dsCut.totalRaw, 42);

  const noCut = computeMaterials(sum, { useStonecutter: false });
  const dsNoCut = noCut.survivalItems.find((x) => x.id === 'minecraft:deepslate_bricks');
  // 20 full + ceil(12/4)*6=18 stairs + ceil(5/6)*3=3 slabs + ceil(7/6)*6=12 walls = 53
  assert.equal(dsNoCut.totalRaw, 53);

  // Savings = (18-12) + (3-3) + (12-7) = 6 + 0 + 5 = 11 blocks
  assert.equal(withCut.totals.stonecutterSavings, 11);
  assert.equal(noCut.totals.stonecutterSavings, 11);
  assert.equal(dsNoCut.totalRaw - dsCut.totalRaw, 11);
});

test('Wood species roll up planks, stairs, slabs, fences, trapdoors & stripped logs into logs + sticks', () => {
  const sum = makeSummary({
    perMatMap: {
      dark_oak: { full: 10, slab: 4, stair: 5 },
    },
    perCustom: [
      ['minecraft:dark_oak_fence', 7],        // ceil(7/3)=3 batches -> 12 planks + 6 sticks (2 spare)
      ['minecraft:dark_oak_trapdoor', 3],     // ceil(3/2)=2 batches -> 12 planks (1 spare)
      ['minecraft:stripped_dark_oak_log', 8], // 8 direct logs
    ],
  });
  // Planks needed:
  // 10 full + ceil(4/6)*3=3 slabs + ceil(5/4)*6=12 stairs + 12 fences + 12 trapdoors = 49 planks
  // Logs for planks: ceil(49/4) = 13 logs + 8 direct logs = 21 dark oak logs
  const res = computeMaterials(sum, { useStonecutter: true });
  const logs = res.survivalItems.find((x) => x.id === 'minecraft:dark_oak_log');
  assert.equal(logs.totalRaw, 21);
  assert.match(logs.planksNote, /13 logs → 52 planks \(49 needed\)/);

  const sticks = res.survivalItems.find((x) => x.id === 'minecraft:stick');
  assert.equal(sticks.totalRaw, 6);
});

test('Metal, chains, lanterns, stained glass panes & nether brick fences roll up accurately', () => {
  const sum = makeSummary({
    perCustom: [
      ['minecraft:iron_bars', 20],          // ceil(20/16)=2 -> 12 ingots
      ['minecraft:chain', 4],               // 4 ingots + 8 nuggets
      ['minecraft:lantern', 2],             // 16 nuggets + 2 torches
      ['minecraft:soul_lantern', 1],        // 8 nuggets + 1 soul torch
      ['minecraft:purple_stained_glass_pane', 17], // ceil(17/16)=2 -> 12 purple stained glass
      ['minecraft:purple_stained_glass', 4],       // + 4 direct = 16 purple stained glass
      ['minecraft:nether_brick_fence', 7],  // ceil(7/6)=2 -> 8 nether bricks + 4 nether brick items
    ],
  });
  const res = computeMaterials(sum, { useStonecutter: true });

  // Iron nuggets total = 8 + 16 + 8 = 32 -> ceil(32/9) = 4 ingots
  // Iron ingots total = 12 (bars) + 4 (chains) + 4 (nuggets) = 20 ingots
  const iron = res.survivalItems.find((x) => x.id === 'minecraft:iron_ingot');
  assert.equal(iron.totalRaw, 20);

  const torch = res.survivalItems.find((x) => x.id === 'minecraft:torch');
  assert.equal(torch.totalRaw, 2);

  const soulTorch = res.survivalItems.find((x) => x.id === 'minecraft:soul_torch');
  assert.equal(soulTorch.totalRaw, 1);

  const glass = res.survivalItems.find((x) => x.id === 'minecraft:purple_stained_glass');
  assert.equal(glass.totalRaw, 16);

  const nb = res.survivalItems.find((x) => x.id === 'minecraft:nether_bricks');
  assert.equal(nb.totalRaw, 8);
  const nbItem = res.survivalItems.find((x) => x.id === 'minecraft:nether_brick');
  assert.equal(nbItem.totalRaw, 4);
});

test('survivalMaterialList and legacy materialList CSV exporters produce valid CSV', () => {
  const sum = makeSummary({
    perMatMap: { deepslate_bricks: { full: 10, slab: 4, stair: 8 } },
    perCustom: [['minecraft:lantern', 2]],
  });
  const matData = computeMaterials(sum, { useStonecutter: true });
  const csv = survivalMaterialList(matData, true);
  assert.match(csv, /Raw Material,Category,Total To Gather,Stacks \(64\),Shulkers \(1728\),Crafts Into/);
  assert.match(csv, /"Deepslate Bricks","Stone & Masonry",20/);
  assert.match(csv, /Stonecutter \(1→1\)/);

  const legacyCsv = materialList(sum);
  assert.match(legacyCsv, /Block,Count,Stacks \(64\),Shulker boxes \(1728\)/);
  assert.match(legacyCsv, /Deepslate Bricks,10,/);
  assert.match(legacyCsv, /Deepslate Bricks Stairs,8,/);
});

test('block3DTextureSpec resolves multi-face, cutout, translucent, and derived vanilla block textures', () => {
  // Every entry in BLOCKS (full, slab, stairs) resolves cleanly to block/ PNGs
  for (const b of BLOCKS) {
    for (const id of [b.full, b.slab, b.stairs].filter(Boolean)) {
      const spec = block3DTextureSpec(id);
      assert.ok(spec.key.length > 0, `missing key for ${id}`);
      assert.ok(spec.fallbackColor.startsWith('#'), `missing fallback color for ${id}`);
      const urls = typeof spec.faces === 'string' ? [spec.faces] : [spec.faces.side, spec.faces.top, spec.faces.bottom];
      for (const u of urls) {
        assert.ok(u.startsWith(`${MC_TEXTURE_BASE}/block/`), `expected block texture URL for ${id}, got ${u}`);
        assert.ok(u.endsWith('.png'), `expected .png for ${id}, got ${u}`);
      }
    }
  }

  // Smooth stone slab gets its authentic banded side + smooth top
  const sss = block3DTextureSpec('minecraft:smooth_stone_slab[type=bottom]');
  assert.equal(typeof sss.faces, 'object');
  assert.equal(sss.faces.side, `${MC_TEXTURE_BASE}/block/smooth_stone_slab_side.png`);
  assert.equal(sss.faces.top, `${MC_TEXTURE_BASE}/block/smooth_stone.png`);

  // Logs & stripped logs get side + top rings, whereas _wood uses bark on all 6 faces
  const log = block3DTextureSpec('minecraft:stripped_spruce_log[axis=x]');
  assert.equal(typeof log.faces, 'object');
  assert.equal(log.faces.side, `${MC_TEXTURE_BASE}/block/stripped_spruce_log.png`);
  assert.equal(log.faces.top, `${MC_TEXTURE_BASE}/block/stripped_spruce_log_top.png`);

  const wood = block3DTextureSpec('minecraft:stripped_spruce_wood');
  assert.equal(wood.faces, `${MC_TEXTURE_BASE}/block/stripped_spruce_log.png`);

  // Multi-face masonry (quartz, sandstone, blackstone)
  const quartz = block3DTextureSpec('minecraft:quartz_stairs[facing=east]');
  assert.equal(quartz.faces.side, `${MC_TEXTURE_BASE}/block/quartz_block_side.png`);
  assert.equal(quartz.faces.top, `${MC_TEXTURE_BASE}/block/quartz_block_top.png`);
  assert.equal(quartz.faces.bottom, `${MC_TEXTURE_BASE}/block/quartz_block_bottom.png`);

  const sandstone = block3DTextureSpec('minecraft:sandstone_slab');
  assert.equal(sandstone.faces.side, `${MC_TEXTURE_BASE}/block/sandstone.png`);
  assert.equal(sandstone.faces.top, `${MC_TEXTURE_BASE}/block/sandstone_top.png`);
  assert.equal(sandstone.faces.bottom, `${MC_TEXTURE_BASE}/block/sandstone_bottom.png`);

  // Cutout 3D blocks use block/ textures (never item/ icons) with DoubleSide cutout
  for (const [state, expectedPath] of [
    ['minecraft:lantern[hanging=true]', 'block/lantern.png'],
    ['minecraft:soul_lantern', 'block/soul_lantern.png'],
    ['minecraft:chain[axis=y]', 'block/chain.png'],
    ['minecraft:iron_chain[axis=x]', 'block/chain.png'],
    ['minecraft:iron_bars[north=true]', 'block/iron_bars.png'],
    ['minecraft:glass', 'block/glass.png'],
    ['minecraft:glass_pane', 'block/glass.png'],
    ['minecraft:oak_trapdoor[open=true]', 'block/oak_trapdoor.png'],
  ]) {
    const spec = block3DTextureSpec(state);
    assert.equal(spec.faces, `${MC_TEXTURE_BASE}/${expectedPath}`);
    assert.equal(spec.alphaMode, 'cutout');
    assert.equal(spec.doubleSide, true);
  }

  // Translucent stained glass & panes
  const pane = block3DTextureSpec('minecraft:purple_stained_glass_pane[north=true,south=true]');
  assert.equal(pane.faces, `${MC_TEXTURE_BASE}/block/purple_stained_glass.png`);
  assert.equal(pane.alphaMode, 'translucent');

  // Foliage tinting: oak leaves tinted green, cherry leaves untinted
  assert.equal(block3DTextureSpec('minecraft:oak_leaves').tint, '#5e9d34');
  assert.equal(block3DTextureSpec('minecraft:cherry_leaves').tint, null);

  // Banners & carpets map to wool
  assert.equal(block3DTextureSpec('minecraft:white_wall_banner[facing=north]').faces, `${MC_TEXTURE_BASE}/block/white_wool.png`);
  assert.equal(block3DTextureSpec('minecraft:red_carpet').faces, `${MC_TEXTURE_BASE}/block/red_wool.png`);
});

function makeMultiSectionVoxels() {
  // 4x4x4 grid with 3 subsections: Foundation (y=0), Nave (y=1..2), Roof (y=3)
  const W = 4, H = 4, D = 4, N = W * H * D;
  const kind = new Uint8Array(N);
  const mat = new Uint8Array(N);
  const meta = new Uint16Array(N);
  const part = new Uint8Array(N);
  const custom = ['minecraft:lantern[hanging=true]', 'minecraft:purple_stained_glass_pane[north=true]'];
  const parts = ['Foundation', 'Nave', 'Roof'];
  const at = (x, y, z) => (y * D + z) * W + x;

  const dsIdx = blockIndex('deepslate_bricks');
  const sbIdx = blockIndex('stone_bricks');
  const spIdx = blockIndex('spruce');

  // Foundation: 16 deepslate bricks at y=0
  for (let z = 0; z < 4; z++) {
    for (let x = 0; x < 4; x++) {
      const i = at(x, 0, z);
      kind[i] = FULL; mat[i] = dsIdx; part[i] = 1;
    }
  }
  // Nave: y=1 has 8 stone_bricks + 2 stained glass panes; y=2 has 4 stone_brick_stairs + 2 lanterns
  for (let x = 0; x < 4; x++) {
    for (const z of [0, 3]) {
      const i = at(x, 1, z);
      kind[i] = FULL; mat[i] = sbIdx; part[i] = 2;
    }
    const i2 = at(x, 2, 0);
    kind[i2] = STAIR; mat[i2] = sbIdx; part[i2] = 2;
  }
  for (const x of [1, 2]) {
    const ig = at(x, 1, 1);
    kind[ig] = CUSTOM; meta[ig] = 1; part[ig] = 2;
    const il = at(x, 2, 2);
    kind[il] = CUSTOM; meta[il] = 0; part[il] = 2;
  }
  // Roof: y=3 has 6 spruce slabs
  for (let x = 0; x < 3; x++) {
    for (let z = 0; z < 2; z++) {
      const i = at(x, 3, z);
      kind[i] = BOTTOM; mat[i] = spIdx; part[i] = 3;
    }
  }
  return { W, H, D, kind, mat, meta, part, custom, parts };
}

test('summarizeFiltered & computeSectionMaterials aggregate all unique blocks per subsection across all levels', () => {
  const v = makeMultiSectionVoxels();
  const whole = summarize(v, BLOCKS.length);
  const wholeMats = computeMaterials(whole, { useStonecutter: true });

  // Filtered summary for Nave (partIndex=2) spans y=1..2 (8 full + 4 stair + 4 custom = 16 blocks)
  const naveSum = summarizeFiltered(v, BLOCKS.length, { partIndex: 2 });
  assert.equal(naveSum.full, 8);
  assert.equal(naveSum.stair, 4);
  assert.equal(naveSum.custom, 4);

  // Filtered summary for Nave layer y=1 only has 8 full + 2 custom
  const naveY1 = summarizeFiltered(v, BLOCKS.length, { partIndex: 2, yStart: 1, yEnd: 1 });
  assert.equal(naveY1.full, 8);
  assert.equal(naveY1.stair, 0);
  assert.equal(naveY1.custom, 2);

  // computeSectionMaterials returns all 3 subsections with exact layer spans, dyes, hotbar, and conserved block totals
  const sections = computeSectionMaterials(v, { useStonecutter: true });
  assert.equal(sections.length, 3);
  assert.deepEqual(sections.map((s) => s.name), ['Foundation', 'Nave', 'Roof']);

  const [found, nave, roof] = sections;
  assert.equal(found.yMin, 0);
  assert.equal(found.yMax, 0);
  assert.equal(found.materials.totals.placed, 16);
  assert.equal(found.materials.totals.uniquePlaced, 1);

  // Nave spans y=1..2 and contains ALL 4 unique blocks across both levels
  assert.equal(nave.yMin, 1);
  assert.equal(nave.yMax, 2);
  assert.equal(nave.activeLayers, 2);
  assert.equal(nave.materials.totals.placed, 16);
  assert.equal(nave.materials.totals.uniquePlaced, 4);
  assert.ok(nave.hotbar.length === 4 && nave.hotbar[0].id === 'minecraft:stone_bricks');
  assert.ok(nave.dye && nave.dye.hex.startsWith('#'));

  assert.equal(roof.yMin, 3);
  assert.equal(roof.yMax, 3);
  assert.equal(roof.materials.totals.placed, 6);

  const sumPlaced = sections.reduce((s, sec) => s + sec.materials.totals.placed, 0);
  assert.equal(sumPlaced, wholeMats.totals.placed);
});

test('Real slot-accurate Shulker Box (27-slot) & Double Chest (54-slot) packing never merges distinct blocks', () => {
  // 28 distinct block types with just 1 item each -> MUST occupy 28 slots -> 2 Shulker Boxes, 1 Double Chest!
  const distinctCustom = Array.from({ length: 28 }, (_, i) => [`minecraft:test_block_${i}`, 1]);
  const sum = makeSummary({ perCustom: distinctCustom });
  const mat = computeMaterials(sum, { useStonecutter: true });
  assert.equal(mat.totals.slotsPlaced, 28);
  assert.equal(mat.totals.shulkersPlaced, 2);
  assert.equal(mat.totals.doubleChestsPlaced, 1);

  const shulkPlan = packContainers(mat.placedItems, { container: 'shulker', mode: 'placed', label: 'Nave' });
  assert.equal(shulkPlan.totalContainers, 2);
  assert.equal(shulkPlan.totalSlots, 28);
  assert.equal(shulkPlan.containers[0].usedSlots, 27);
  assert.equal(shulkPlan.containers[1].usedSlots, 1);
  assert.ok(shulkPlan.containers[0].anvilName.length <= 35);

  const dcPlan = packContainers(mat.placedItems, { container: 'double_chest', mode: 'placed', label: 'Nave' });
  assert.equal(dcPlan.totalContainers, 1);
  assert.equal(dcPlan.containers[0].usedSlots, 28);

  // Per-section vs combined packing on multi-section build
  const v = makeMultiSectionVoxels();
  const sections = computeSectionMaterials(v, { useStonecutter: true });
  const whole = computeMaterials(summarize(v, BLOCKS.length), { useStonecutter: true });

  const perSec = packSectionsIntoContainers(sections, whole, { container: 'shulker', mode: 'placed', strategy: 'per-section' });
  assert.equal(perSec.groups.length, 3);
  assert.equal(perSec.totalContainers, 3);
  assert.equal(perSec.totalItems, whole.totals.placed);

  const combined = packSectionsIntoContainers(sections, whole, { container: 'shulker', mode: 'placed', strategy: 'combined' });
  assert.equal(combined.groups.length, 1);
  assert.equal(combined.totalContainers, 1);
  assert.equal(combined.totalItems, whole.totals.placed);
});

test('computeSurvivalPrep calculates Furnace fuel, Silk Touch alerts, Scaffolding, and Workstations', () => {
  const sum = makeSummary({
    perMatMap: {
      smooth_stone: { full: 40, slab: 0, stair: 0 }, // 80 smelt ops (Cobble->Stone->Smooth)
      deepslate_bricks: { full: 20, slab: 0, stair: 16 }, // Stonecutter savings
    },
    perCustom: [
      ['minecraft:purple_stained_glass', 24], // 24 smelt ops + Silk Touch
      ['minecraft:deepslate', 10],            // Silk Touch
    ],
  });
  const mat = computeMaterials(sum, { useStonecutter: true });
  const prep = computeSurvivalPrep(mat, { useStonecutter: true, maxHeight: 32, sectionName: 'Towers' });

  assert.equal(prep.smeltTotal, 104);
  assert.equal(prep.coalNeeded, Math.ceil(104 / 8));
  assert.equal(prep.blazeRodsNeeded, Math.ceil(104 / 12));
  assert.equal(prep.lavaBucketsNeeded, Math.ceil(104 / 100));
  assert.equal(prep.needsSilkTouch, true);
  assert.ok(prep.silkTouchBlocks.includes('Deepslate'));
  assert.ok(prep.silkTouchBlocks.includes('Purple Stained Glass'));
  assert.equal(prep.highAltitude, true);
  assert.ok(prep.scaffoldingBlocks >= 64);
  assert.ok(prep.workstations.includes('Stonecutter'));
  assert.ok(prep.workstations.includes('Furnace'));
});

test('blockForm & summarizeBlockForms classify slabs, stairs, walls, fences, and details through placed materials and Shulker packing', () => {
  assert.equal(blockForm('minecraft:deepslate_bricks'), 'full');
  assert.equal(blockForm('minecraft:deepslate_brick_slab[type=top]'), 'slab');
  assert.equal(blockForm('minecraft:deepslate_brick_stairs[facing=east,half=top]'), 'stair');
  assert.equal(blockForm('minecraft:tuff_brick_wall'), 'wall');
  assert.equal(blockForm('minecraft:dark_oak_fence'), 'fence');
  assert.equal(blockForm('minecraft:spruce_fence_gate[open=true]'), 'fence');
  assert.equal(blockForm('minecraft:purple_stained_glass_pane'), 'detail');
  assert.equal(blockForm('minecraft:iron_bars'), 'detail');
  assert.equal(blockForm('minecraft:spruce_trapdoor'), 'detail');
  assert.equal(blockForm('minecraft:chain[axis=y]'), 'detail');
  assert.equal(blockForm('minecraft:soul_lantern[hanging=true]'), 'detail');

  assert.equal(blockFormLabel('slab'), 'Slab');
  assert.equal(blockFormLabel('stair'), 'Stairs');
  assert.equal(blockFormLabel('wall'), 'Wall');
  assert.equal(blockFormLabel('fence'), 'Fence');
  assert.equal(blockFormLabel('detail'), 'Detail');

  const sum = makeSummary({
    perMatMap: {
      deepslate_bricks: { full: 40, slab: 12, stair: 18 },
    },
    perCustom: [
      ['minecraft:tuff_brick_wall', 14],
      ['minecraft:dark_oak_fence', 8],
      ['minecraft:iron_bars', 6],
      ['minecraft:lantern', 4],
    ],
  });

  const mat = computeMaterials(sum, { useStonecutter: true });
  assert.equal(mat.totals.uniquePlaced, 7);
  assert.deepEqual(mat.totals.forms, {
    types: { full: 1, slab: 1, stair: 1, wall: 1, fence: 1, detail: 2 },
    pieces: { full: 40, slab: 12, stair: 18, wall: 14, fence: 8, detail: 10 },
    derivedTypes: 6,
  });
  assert.deepEqual(summarizeBlockForms(mat.placedItems), mat.totals.forms);

  // Placed-mode Shulker packing keeps every slab, stair, wall, fence, and detail as distinct items with form preserved
  const plan = packContainers(mat.placedItems, { container: 'shulker', mode: 'placed', label: 'Gothic Framing' });
  assert.equal(plan.totalContainers, 1);
  const packedForms = new Map(plan.containers[0].itemTotals.map((it) => [it.id, it.form]));
  assert.equal(packedForms.get('minecraft:deepslate_bricks'), 'full');
  assert.equal(packedForms.get('minecraft:deepslate_brick_slab'), 'slab');
  assert.equal(packedForms.get('minecraft:deepslate_brick_stairs'), 'stair');
  assert.equal(packedForms.get('minecraft:tuff_brick_wall'), 'wall');
  assert.equal(packedForms.get('minecraft:dark_oak_fence'), 'fence');
  assert.equal(packedForms.get('minecraft:iron_bars'), 'detail');
  assert.equal(packedForms.get('minecraft:lantern'), 'detail');
});
