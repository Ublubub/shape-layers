import test from 'node:test';
import assert from 'node:assert/strict';
import { BLOCKS, blockIndex } from '../src/blocks.js';
import { blockTextureInfo, block3DTextureSpec, computeMaterials, mcIconHTML, MC_TEXTURE_BASE } from '../src/materials.js';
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

