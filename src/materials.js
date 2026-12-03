// Authentic Minecraft 1.21.4 block textures + Survival gathering & crafting calculator.
// Pure JS (no DOM / Three.js) so it works in Node tests and the browser.

import { BLOCKS } from './blocks.js';
import { parseState, stateColor } from './blockstates.js';

export const MC_TEXTURE_VERSION = '1.21.4';
export const MC_TEXTURE_BASE = `https://assets.mcasset.cloud/${MC_TEXTURE_VERSION}/assets/minecraft/textures`;

const WOOD_TYPES = [
  'oak', 'spruce', 'birch', 'jungle', 'acacia', 'dark_oak',
  'mangrove', 'cherry', 'bamboo', 'crimson', 'warped', 'pale_oak',
];

const WOOD_LOG_ID = {
  oak: 'minecraft:oak_log',
  spruce: 'minecraft:spruce_log',
  birch: 'minecraft:birch_log',
  jungle: 'minecraft:jungle_log',
  acacia: 'minecraft:acacia_log',
  dark_oak: 'minecraft:dark_oak_log',
  mangrove: 'minecraft:mangrove_log',
  cherry: 'minecraft:cherry_log',
  bamboo: 'minecraft:bamboo_block',
  crimson: 'minecraft:crimson_stem',
  warped: 'minecraft:warped_stem',
  pale_oak: 'minecraft:pale_oak_log',
};

const ITEM_TEXTURES = new Set([
  'lantern', 'soul_lantern', 'chain', 'iron_ingot', 'iron_nugget', 'stick',
  'coal', 'charcoal', 'brick', 'nether_brick', 'quartz', 'copper_ingot',
  'prismarine_shard', 'clay_ball',
]);

const TEXTURE_OVERRIDES = {
  quartz_block: 'block/quartz_block_side',
  smooth_quartz: 'block/quartz_block_bottom',
  smooth_sandstone: 'block/sandstone_top',
  smooth_red_sandstone: 'block/red_sandstone_top',
  iron_bars: 'block/iron_bars',
  torch: 'block/torch',
  soul_torch: 'block/soul_torch',
};

export function cleanBlockId(raw) {
  const id = parseState(raw || 'minecraft:stone').id;
  return id;
}

export function prettyBlockName(id) {
  const clean = cleanBlockId(id);
  const found = BLOCKS.find((b) => b.full === clean);
  if (found) return found.name;
  const name = clean.split(':')[1] || clean;
  return name.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

// Resolve a derived block name (stairs, slab, wall, fence) to its full-block texture stem.
function baseStemFromDerived(stem) {
  if (stem === 'brick') return 'bricks';
  if (stem.endsWith('_brick')) return stem + 's';
  if (stem.endsWith('_tile')) return stem + 's';
  if (stem === 'purpur') return 'purpur_block';
  if (stem === 'quartz') return 'quartz_block';
  if (WOOD_TYPES.includes(stem)) return `${stem}_planks`;
  return stem;
}

// Map any Minecraft block/item ID to its vanilla 1.21.4 PNG texture URL + silhouette shape.
export function blockTextureInfo(rawId) {
  const id = cleanBlockId(rawId);
  const name = id.split(':')[1] || 'stone';
  const color = stateColor(id);

  // Explicit item textures
  if (name === 'iron_chain') {
    return { id, name, url: `${MC_TEXTURE_BASE}/item/chain.png`, shape: 'item', color };
  }
  if (ITEM_TEXTURES.has(name)) {
    return { id, name, url: `${MC_TEXTURE_BASE}/item/${name}.png`, shape: 'item', color };
  }
  if (name === 'iron_bars' || name === 'torch' || name === 'soul_torch') {
    return { id, name, url: `${MC_TEXTURE_BASE}/block/${name}.png`, shape: 'item', color };
  }

  let shape = 'full';
  let stem = name.replace(/^waxed_/, '');

  if (stem.endsWith('_stairs')) {
    shape = 'stair';
    stem = baseStemFromDerived(stem.slice(0, -'_stairs'.length));
  } else if (stem.endsWith('_slab')) {
    shape = 'slab';
    stem = baseStemFromDerived(stem.slice(0, -'_slab'.length));
  } else if (stem.endsWith('_wall')) {
    shape = 'wall';
    stem = baseStemFromDerived(stem.slice(0, -'_wall'.length));
  } else if (stem.endsWith('_fence_gate')) {
    shape = 'fence';
    stem = baseStemFromDerived(stem.slice(0, -'_fence_gate'.length));
  } else if (stem.endsWith('_fence')) {
    shape = 'fence';
    stem = baseStemFromDerived(stem.slice(0, -'_fence'.length));
  } else if (stem.endsWith('_trapdoor')) {
    shape = 'trapdoor';
  } else if (stem.endsWith('_pane')) {
    shape = 'pane';
    stem = stem.slice(0, -'_pane'.length);
  } else if (stem.endsWith('_wood')) {
    stem = stem.slice(0, -'_wood'.length) + '_log';
  } else if (stem.endsWith('_hyphae')) {
    stem = stem.slice(0, -'_hyphae'.length) + '_stem';
  }

  const texPath = TEXTURE_OVERRIDES[stem] || `block/${stem}`;
  return {
    id,
    name,
    url: `${MC_TEXTURE_BASE}/${texPath}.png`,
    shape,
    color,
  };
}

// Multi-face vanilla 1.21.4 block textures (side / top / bottom) for 3D rendering.
const MULTI_FACE_3D = {
  quartz_block: { side: 'block/quartz_block_side', top: 'block/quartz_block_top', bottom: 'block/quartz_block_bottom' },
  quartz_pillar: { side: 'block/quartz_pillar', top: 'block/quartz_pillar_top', bottom: 'block/quartz_pillar_top' },
  chiseled_quartz_block: { side: 'block/chiseled_quartz_block', top: 'block/chiseled_quartz_block_top', bottom: 'block/chiseled_quartz_block_top' },
  purpur_pillar: { side: 'block/purpur_pillar', top: 'block/purpur_pillar_top', bottom: 'block/purpur_pillar_top' },
  sandstone: { side: 'block/sandstone', top: 'block/sandstone_top', bottom: 'block/sandstone_bottom' },
  cut_sandstone: { side: 'block/cut_sandstone', top: 'block/sandstone_top', bottom: 'block/sandstone_top' },
  chiseled_sandstone: { side: 'block/chiseled_sandstone', top: 'block/sandstone_top', bottom: 'block/sandstone_top' },
  red_sandstone: { side: 'block/red_sandstone', top: 'block/red_sandstone_top', bottom: 'block/red_sandstone_bottom' },
  cut_red_sandstone: { side: 'block/cut_red_sandstone', top: 'block/red_sandstone_top', bottom: 'block/red_sandstone_top' },
  chiseled_red_sandstone: { side: 'block/chiseled_red_sandstone', top: 'block/red_sandstone_top', bottom: 'block/red_sandstone_top' },
  blackstone: { side: 'block/blackstone', top: 'block/blackstone_top', bottom: 'block/blackstone_top' },
  deepslate: { side: 'block/deepslate', top: 'block/deepslate_top', bottom: 'block/deepslate_top' },
  basalt: { side: 'block/basalt_side', top: 'block/basalt_top', bottom: 'block/basalt_top' },
  polished_basalt: { side: 'block/polished_basalt_side', top: 'block/polished_basalt_top', bottom: 'block/polished_basalt_top' },
  chiseled_tuff: { side: 'block/chiseled_tuff', top: 'block/chiseled_tuff_top', bottom: 'block/chiseled_tuff_top' },
  chiseled_tuff_bricks: { side: 'block/chiseled_tuff_bricks', top: 'block/chiseled_tuff_bricks_top', bottom: 'block/chiseled_tuff_bricks_top' },
  bookshelf: { side: 'block/bookshelf', top: 'block/oak_planks', bottom: 'block/oak_planks' },
  barrel: { side: 'block/barrel_side', top: 'block/barrel_top', bottom: 'block/barrel_bottom' },
  hay_block: { side: 'block/hay_block_side', top: 'block/hay_block_top', bottom: 'block/hay_block_top' },
  bone_block: { side: 'block/bone_block_side', top: 'block/bone_block_top', bottom: 'block/bone_block_top' },
  grass_block: { side: 'block/grass_block_side', top: 'block/grass_block_top', bottom: 'block/dirt', topTint: '#7cbd6b' },
  podzol: { side: 'block/podzol_side', top: 'block/podzol_top', bottom: 'block/dirt' },
  mycelium: { side: 'block/mycelium_side', top: 'block/mycelium_top', bottom: 'block/dirt' },
  muddy_mangrove_roots: { side: 'block/muddy_mangrove_roots_side', top: 'block/muddy_mangrove_roots_top', bottom: 'block/muddy_mangrove_roots_top' },
  ochre_froglight: { side: 'block/ochre_froglight_side', top: 'block/ochre_froglight_top', bottom: 'block/ochre_froglight_top' },
  verdant_froglight: { side: 'block/verdant_froglight_side', top: 'block/verdant_froglight_top', bottom: 'block/verdant_froglight_top' },
  pearlescent_froglight: { side: 'block/pearlescent_froglight_side', top: 'block/pearlescent_froglight_top', bottom: 'block/pearlescent_froglight_top' },
};

const SINGLE_FACE_3D = {
  smooth_quartz: 'block/quartz_block_bottom',
  smooth_sandstone: 'block/sandstone_top',
  smooth_red_sandstone: 'block/red_sandstone_top',
  snow_block: 'block/snow',
  moss_carpet: 'block/moss_block',
  pale_moss_carpet: 'block/pale_moss_block',
  bell: 'block/gold_block',
  wall_torch: 'block/torch',
  soul_wall_torch: 'block/soul_torch',
  iron_chain: 'block/chain',
};

const UNTINTED_LEAVES = new Set([
  'cherry_leaves', 'azalea_leaves', 'flowering_azalea_leaves', 'pale_oak_leaves',
]);

/**
 * Pure 3D texture descriptor for any Minecraft block state or ID.
 * Returns URLs into vanilla 1.21.4 block textures (side/top/bottom when multi-face),
 * alpha transparency mode ('opaque' | 'cutout' | 'translucent'), optional biome tint,
 * and fallback hex color for instant rendering while textures stream in.
 */
export function block3DTextureSpec(rawState) {
  const id = cleanBlockId(rawState);
  const name = id.split(':')[1] || 'stone';
  const fallbackColor = stateColor(id);

  let stem = name.replace(/^waxed_/, '');
  let alphaMode = 'opaque';
  let doubleSide = false;
  let tint = null;
  let topTint = null;

  // Determine transparency & cutout behavior from the actual block type
  if (stem === 'tinted_glass' || stem.endsWith('_stained_glass') || stem.endsWith('_stained_glass_pane') ||
      stem === 'ice' || stem === 'slime_block' || stem === 'honey_block') {
    alphaMode = 'translucent';
  } else if (
    stem === 'glass' || stem === 'glass_pane' || stem === 'iron_bars' ||
    stem === 'chain' || stem === 'iron_chain' ||
    stem === 'lantern' || stem === 'soul_lantern' ||
    stem === 'torch' || stem === 'wall_torch' || stem === 'soul_torch' || stem === 'soul_wall_torch' ||
    stem.endsWith('_trapdoor') || stem.endsWith('_leaves') || stem.endsWith('_grate') ||
    stem === 'vine' || stem === 'ladder' || stem === 'scaffolding' || stem === 'glow_lichen'
  ) {
    alphaMode = 'cutout';
    doubleSide = true;
  }

  // Biome foliage tinting for grayscale vanilla foliage textures
  if ((stem.endsWith('_leaves') && !UNTINTED_LEAVES.has(stem)) || stem === 'vine') {
    tint = '#5e9d34';
  }

  // Special smooth stone slab has its own classic banded side texture
  if (stem === 'smooth_stone_slab') {
    const faces = {
      side: `${MC_TEXTURE_BASE}/block/smooth_stone_slab_side.png`,
      top: `${MC_TEXTURE_BASE}/block/smooth_stone.png`,
      bottom: `${MC_TEXTURE_BASE}/block/smooth_stone.png`,
    };
    return {
      key: 'multi:smooth_stone_slab|opaque',
      faces,
      alphaMode: 'opaque',
      doubleSide: false,
      tint: null,
      topTint: null,
      fallbackColor,
    };
  }

  // Resolve derived block families (stairs, slabs, walls, fences, panes, carpets, banners, wood)
  if (stem.endsWith('_stairs')) {
    stem = baseStemFromDerived(stem.slice(0, -'_stairs'.length));
  } else if (stem.endsWith('_slab')) {
    stem = baseStemFromDerived(stem.slice(0, -'_slab'.length));
  } else if (stem.endsWith('_wall')) {
    stem = baseStemFromDerived(stem.slice(0, -'_wall'.length));
  } else if (stem.endsWith('_fence_gate')) {
    stem = baseStemFromDerived(stem.slice(0, -'_fence_gate'.length));
  } else if (stem.endsWith('_fence')) {
    stem = baseStemFromDerived(stem.slice(0, -'_fence'.length));
  } else if (stem.endsWith('_pane')) {
    stem = stem.slice(0, -'_pane'.length);
  } else if (stem.endsWith('_wood')) {
    stem = stem.slice(0, -'_wood'.length) + '_log';
  } else if (stem.endsWith('_hyphae')) {
    stem = stem.slice(0, -'_hyphae'.length) + '_stem';
  } else if (stem.endsWith('_wall_banner')) {
    stem = stem.slice(0, -'_wall_banner'.length) + '_wool';
  } else if (stem.endsWith('_banner')) {
    stem = stem.slice(0, -'_banner'.length) + '_wool';
  } else if (stem.endsWith('_carpet') && !SINGLE_FACE_3D[stem]) {
    stem = stem.slice(0, -'_carpet'.length) + '_wool';
  }

  // Logs, stems, and bamboo blocks (except _wood/_hyphae which have bark on all 6 faces)
  const isAllBark = name.endsWith('_wood') || name.endsWith('_hyphae');
  if (!isAllBark && (stem.endsWith('_log') || stem.endsWith('_stem') || stem === 'bamboo_block' || stem === 'stripped_bamboo_block')) {
    const faces = {
      side: `${MC_TEXTURE_BASE}/block/${stem}.png`,
      top: `${MC_TEXTURE_BASE}/block/${stem}_top.png`,
      bottom: `${MC_TEXTURE_BASE}/block/${stem}_top.png`,
    };
    return {
      key: `multi:${stem}|${alphaMode}`,
      faces,
      alphaMode,
      doubleSide,
      tint,
      topTint: null,
      fallbackColor,
    };
  }

  // Multi-face table (sandstone, quartz, blackstone, deepslate, pillars, bookshelf, barrel, etc.)
  const multi = MULTI_FACE_3D[stem];
  if (multi) {
    topTint = multi.topTint || null;
    const faces = {
      side: `${MC_TEXTURE_BASE}/${multi.side}.png`,
      top: `${MC_TEXTURE_BASE}/${multi.top}.png`,
      bottom: `${MC_TEXTURE_BASE}/${multi.bottom}.png`,
    };
    return {
      key: `multi:${stem}|${alphaMode}|${topTint || ''}`,
      faces,
      alphaMode,
      doubleSide,
      tint,
      topTint,
      fallbackColor,
    };
  }

  const singlePath = SINGLE_FACE_3D[stem] || TEXTURE_OVERRIDES[stem] || `block/${stem}`;
  const url = `${MC_TEXTURE_BASE}/${singlePath}.png`;
  return {
    key: `${singlePath}|${alphaMode}|${doubleSide ? 1 : 0}|${tint || ''}`,
    faces: url,
    alphaMode,
    doubleSide,
    tint,
    topTint: null,
    fallbackColor,
  };
}


export function blockCategory(rawId) {
  const name = cleanBlockId(rawId).split(':')[1] || '';
  if (/(glass|pane|lantern|torch|candle|lamp|glowstone|sea_lantern)/.test(name)) return 'Glass & Lighting';
  if (/(iron|chain|copper|gold|anvil|hopper|bars|nugget|ingot)/.test(name)) return 'Metal & Hardware';
  if (WOOD_TYPES.some((w) => name.includes(w)) || /(plank|log|wood|stem|stick|trapdoor|fence|bookshelf|barrel)/.test(name)) {
    if (!name.includes('nether_brick')) return 'Wood & Timber';
  }
  return 'Stone & Masonry';
}

export function formatStacks(n) {
  if (n <= 0) return '0';
  const s = Math.floor(n / 64), r = n % 64;
  if (!s) return `${r}`;
  return r ? `${s}×64 + ${r}` : `${s}×64`;
}

export function formatShulkers(n) {
  if (n <= 0) return '0';
  const sh = n / 1728;
  return sh < 0.01 ? '<0.01' : sh.toFixed(2);
}

// Helper: does this base block support the Stonecutter in Survival Minecraft?
export function supportsStonecutter(baseBlockName) {
  const n = baseBlockName.replace(/^minecraft:/, '').replace(/^waxed_/, '');
  if (WOOD_TYPES.some((w) => n === `${w}_planks` || n === w)) return false;
  if (/planks|glass|iron|gold|wool|terracotta/.test(n)) return false;
  return true;
}

// Compute both the exact Placed Blocks inventory AND the Survival Gathering & Crafting plan.
export function computeMaterials(summary, { useStonecutter = true } = {}) {
  if (!summary) {
    return {
      totals: { placed: 0, rawBlocks: 0, stonecutterSavings: 0, uniquePlaced: 0, uniqueRaw: 0 },
      placedItems: [],
      survivalItems: [],
    };
  }

  // 1. Merge perMat (voxelized primitives) + perCustom (stamps & Gothic detail modules) by canonical block ID.
  const placedMap = new Map();
  const addPlaced = (id, count) => {
    if (!count) return;
    const clean = cleanBlockId(id);
    placedMap.set(clean, (placedMap.get(clean) || 0) + count);
  };

  summary.perMat.forEach((m, i) => {
    const b = BLOCKS[i];
    if (!b) return;
    if (m.full) addPlaced(b.full, m.full);
    if (m.slab) addPlaced(b.slab, m.slab);
    if (m.stair && b.stairs) addPlaced(b.stairs, m.stair);
  });
  for (const [id, n] of summary.perCustom || []) addPlaced(id, n);

  const placedItems = [...placedMap.entries()]
    .map(([id, count]) => {
      const tex = blockTextureInfo(id);
      return {
        id,
        name: prettyBlockName(id),
        category: blockCategory(id),
        count,
        stacksText: formatStacks(count),
        shape: tex.shape,
        url: tex.url,
        color: tex.color,
      };
    })
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));

  // 2. Survival raw resource & crafting breakdown calculator.
  //    Each raw material bucket tracks total items to collect + every crafted output made from it.
  const rawBuckets = new Map(); // rawId -> { id, name, category, unit, totalRaw, stonecutterSaved, usedFor: [] }
  const ensureBucket = (rawId, unit = 'blocks') => {
    const clean = cleanBlockId(rawId);
    let b = rawBuckets.get(clean);
    if (!b) {
      const tex = blockTextureInfo(clean);
      b = {
        id: clean,
        name: prettyBlockName(clean),
        category: blockCategory(clean),
        unit,
        totalRaw: 0,
        stonecutterSaved: 0,
        url: tex.url,
        shape: tex.shape,
        color: tex.color,
        usedFor: [],
      };
      rawBuckets.set(clean, b);
    }
    return b;
  };

  // Accumulate planks needed per wood species, so planks -> logs rolls up accurately at the end!
  const woodPlanks = new Map(); // woodType -> { totalPlanks, lines: [] }
  const woodLogsDirect = new Map(); // woodType -> { totalLogs, lines: [] }
  const addWoodPlanks = (wood, planksUsed, line) => {
    let entry = woodPlanks.get(wood);
    if (!entry) { entry = { totalPlanks: 0, lines: [] }; woodPlanks.set(wood, entry); }
    entry.totalPlanks += planksUsed;
    entry.lines.push(line);
  };
  const addWoodLogDirect = (wood, logsUsed, line) => {
    let entry = woodLogsDirect.get(wood);
    if (!entry) { entry = { totalLogs: 0, lines: [] }; woodLogsDirect.set(wood, entry); }
    entry.totalLogs += logsUsed;
    entry.lines.push(line);
  };

  // Track iron nuggets separately so chains + lanterns combine cleanly into whole iron ingots!
  let ironNuggetsTotal = 0;
  const ironNuggetLines = [];
  let totalSticks = 0;
  const stickLines = [];

  for (const item of placedItems) {
    const { id, name, count } = item;
    const short = id.split(':')[1] || '';

    // Check wood species first
    const wood = WOOD_TYPES.find((w) =>
      short === `${w}_planks` || short === `${w}_stairs` || short === `${w}_slab` ||
      short === `${w}_fence` || short === `${w}_fence_gate` || short === `${w}_trapdoor` ||
      short === `${w}_log` || short === `stripped_${w}_log` || short === `${w}_wood` || short === `stripped_${w}_wood` ||
      short === `${w}_stem` || short === `stripped_${w}_stem` || short === `${w}_hyphae` || short === `stripped_${w}_hyphae` ||
      short === `${w}_block` || short === `stripped_${w}_block`
    );

    if (wood) {
      if (short === `${wood}_planks`) {
        addWoodPlanks(wood, count, { id, label: name, placedCount: count, rawUsed: count, produced: count, leftover: 0, unit: 'planks', method: 'Direct planks' });
      } else if (short === `${wood}_stairs`) {
        const batches = Math.ceil(count / 4);
        const planks = batches * 6;
        const produced = batches * 4;
        addWoodPlanks(wood, planks, { id, label: name, placedCount: count, rawUsed: planks, produced, leftover: produced - count, unit: 'planks', method: 'Crafting Table (6→4)' });
      } else if (short === `${wood}_slab`) {
        const batches = Math.ceil(count / 6);
        const planks = batches * 3;
        const produced = batches * 6;
        addWoodPlanks(wood, planks, { id, label: name, placedCount: count, rawUsed: planks, produced, leftover: produced - count, unit: 'planks', method: 'Crafting Table (3→6)' });
      } else if (short === `${wood}_fence`) {
        const batches = Math.ceil(count / 3);
        const planks = batches * 4;
        const sticks = batches * 2;
        const produced = batches * 3;
        addWoodPlanks(wood, planks, { id, label: name, placedCount: count, rawUsed: planks, produced, leftover: produced - count, unit: 'planks', method: `Crafting Table (4 planks + 2 sticks→3)` });
        totalSticks += sticks;
        stickLines.push({ id, label: name, placedCount: count, rawUsed: sticks, produced, leftover: produced - count, unit: 'sticks', method: '2 sticks per 3 fences' });
      } else if (short === `${wood}_fence_gate`) {
        const planks = count * 2;
        const sticks = count * 4;
        addWoodPlanks(wood, planks, { id, label: name, placedCount: count, rawUsed: planks, produced: count, leftover: 0, unit: 'planks', method: 'Crafting Table (2 planks + 4 sticks→1)' });
        totalSticks += sticks;
        stickLines.push({ id, label: name, placedCount: count, rawUsed: sticks, produced: count, leftover: 0, unit: 'sticks', method: '4 sticks per gate' });
      } else if (short === `${wood}_trapdoor`) {
        const batches = Math.ceil(count / 2);
        const planks = batches * 6;
        const produced = batches * 2;
        addWoodPlanks(wood, planks, { id, label: name, placedCount: count, rawUsed: planks, produced, leftover: produced - count, unit: 'planks', method: 'Crafting Table (6→2)' });
      } else if (short.endsWith('_wood') || short.endsWith('_hyphae')) {
        const batches = Math.ceil(count / 3);
        const logs = batches * 4;
        const produced = batches * 3;
        addWoodLogDirect(wood, logs, { id, label: name, placedCount: count, rawUsed: logs, produced, leftover: produced - count, unit: 'logs', method: 'Crafting Table (4 logs→3 wood)' });
      } else {
        const method = short.startsWith('stripped_') ? 'Strip log with axe (1→1)' : 'Direct log';
        addWoodLogDirect(wood, count, { id, label: name, placedCount: count, rawUsed: count, produced: count, leftover: 0, unit: 'logs', method });
      }
      continue;
    }

    // Special metal & lighting recipes
    if (short === 'iron_bars') {
      const batches = Math.ceil(count / 16);
      const ingots = batches * 6;
      const produced = batches * 16;
      const b = ensureBucket('minecraft:iron_ingot', 'ingots');
      b.totalRaw += ingots;
      b.usedFor.push({ id, label: name, placedCount: count, rawUsed: ingots, produced, leftover: produced - count, unit: 'ingots', method: 'Crafting Table (6→16)' });
      continue;
    }
    if (short === 'chain' || short === 'iron_chain') {
      const b = ensureBucket('minecraft:iron_ingot', 'ingots');
      b.totalRaw += count;
      b.usedFor.push({ id, label: `${name} (ingot part)`, placedCount: count, rawUsed: count, produced: count, leftover: 0, unit: 'ingots', method: '1 ingot + 2 nuggets→1 chain' });
      ironNuggetsTotal += count * 2;
      ironNuggetLines.push({ id, label: `${name} (nuggets)`, placedCount: count, nuggets: count * 2 });
      continue;
    }
    if (short === 'lantern' || short === 'soul_lantern') {
      ironNuggetsTotal += count * 8;
      ironNuggetLines.push({ id, label: name, placedCount: count, nuggets: count * 8 });
      const torchId = short === 'soul_lantern' ? 'minecraft:soul_torch' : 'minecraft:torch';
      const tb = ensureBucket(torchId, 'items');
      tb.totalRaw += count;
      tb.usedFor.push({ id, label: name, placedCount: count, rawUsed: count, produced: count, leftover: 0, unit: 'torches', method: '1 torch + 8 nuggets→1 lantern' });
      continue;
    }

    // Stained glass panes & regular glass panes: 6 glass blocks -> 16 panes
    if (short.endsWith('_pane')) {
      const baseGlass = 'minecraft:' + short.slice(0, -'_pane'.length);
      const batches = Math.ceil(count / 16);
      const blocks = batches * 6;
      const produced = batches * 16;
      const b = ensureBucket(baseGlass, 'blocks');
      b.totalRaw += blocks;
      b.usedFor.push({ id, label: name, placedCount: count, rawUsed: blocks, produced, leftover: produced - count, unit: 'blocks', method: 'Crafting Table (6→16)' });
      continue;
    }

    // Nether brick fence: 4 nether bricks + 2 nether brick items -> 6 fences
    if (short === 'nether_brick_fence') {
      const batches = Math.ceil(count / 6);
      const blocks = batches * 4;
      const items = batches * 2;
      const produced = batches * 6;
      const b = ensureBucket('minecraft:nether_bricks', 'blocks');
      b.totalRaw += blocks;
      b.usedFor.push({ id, label: name, placedCount: count, rawUsed: blocks, produced, leftover: produced - count, unit: 'blocks', method: 'Crafting Table (4 blocks + 2 items→6)' });
      const nb = ensureBucket('minecraft:nether_brick', 'items');
      nb.totalRaw += items;
      nb.usedFor.push({ id, label: name, placedCount: count, rawUsed: items, produced, leftover: produced - count, unit: 'items', method: '2 nether brick items per 6 fences' });
      continue;
    }

    // Stone / Masonry / Copper / Prismarine / Sandstone / Brick stairs, slabs, walls
    if (short.endsWith('_stairs')) {
      const waxed = short.startsWith('waxed_') ? 'waxed_' : '';
      const rawStem = short.replace(/^waxed_/, '').slice(0, -'_stairs'.length);
      const baseId = 'minecraft:' + waxed + baseStemFromDerived(rawStem);
      const canCut = supportsStonecutter(baseId);
      const craftBatches = Math.ceil(count / 4);
      const craftRaw = craftBatches * 6;
      const craftProduced = craftBatches * 4;
      const useCut = canCut && useStonecutter;
      const rawUsed = useCut ? count : craftRaw;
      const produced = useCut ? count : craftProduced;
      const b = ensureBucket(baseId, 'blocks');
      b.totalRaw += rawUsed;
      if (canCut) b.stonecutterSaved += (craftRaw - count);
      b.usedFor.push({
        id,
        label: name,
        placedCount: count,
        rawUsed,
        produced,
        leftover: produced - count,
        unit: 'blocks',
        method: useCut ? 'Stonecutter (1→1)' : 'Crafting Table (6→4)',
        craftTableRaw: craftRaw,
        stonecutterRaw: canCut ? count : null,
      });
      continue;
    }

    if (short.endsWith('_slab')) {
      const waxed = short.startsWith('waxed_') ? 'waxed_' : '';
      const rawStem = short.replace(/^waxed_/, '').slice(0, -'_slab'.length);
      const baseId = 'minecraft:' + waxed + baseStemFromDerived(rawStem);
      const canCut = supportsStonecutter(baseId);
      const craftBatches = Math.ceil(count / 6);
      const craftRaw = craftBatches * 3;
      const craftProduced = craftBatches * 6;
      const cutRaw = Math.ceil(count / 2);
      const cutProduced = cutRaw * 2;
      const useCut = canCut && useStonecutter;
      const rawUsed = useCut ? cutRaw : craftRaw;
      const produced = useCut ? cutProduced : craftProduced;
      const b = ensureBucket(baseId, 'blocks');
      b.totalRaw += rawUsed;
      if (canCut) b.stonecutterSaved += (craftRaw - cutRaw);
      b.usedFor.push({
        id,
        label: name,
        placedCount: count,
        rawUsed,
        produced,
        leftover: produced - count,
        unit: 'blocks',
        method: useCut ? 'Stonecutter (1→2)' : 'Crafting Table (3→6)',
        craftTableRaw: craftRaw,
        stonecutterRaw: canCut ? cutRaw : null,
      });
      continue;
    }

    if (short.endsWith('_wall')) {
      const rawStem = short.slice(0, -'_wall'.length);
      const baseId = 'minecraft:' + baseStemFromDerived(rawStem);
      const canCut = supportsStonecutter(baseId);
      const craftBatches = Math.ceil(count / 6);
      const craftRaw = craftBatches * 6;
      const craftProduced = craftBatches * 6;
      const useCut = canCut && useStonecutter;
      const rawUsed = useCut ? count : craftRaw;
      const produced = useCut ? count : craftProduced;
      const b = ensureBucket(baseId, 'blocks');
      b.totalRaw += rawUsed;
      if (canCut) b.stonecutterSaved += (craftRaw - count);
      b.usedFor.push({
        id,
        label: name,
        placedCount: count,
        rawUsed,
        produced,
        leftover: produced - count,
        unit: 'blocks',
        method: useCut ? 'Stonecutter (1→1)' : 'Crafting Table (6→6)',
        craftTableRaw: craftRaw,
        stonecutterRaw: canCut ? count : null,
      });
      continue;
    }

    // Direct full block (or specialty block like chiseled_deepslate, stained_glass, etc.)
    const b = ensureBucket(id, 'blocks');
    b.totalRaw += count;
    b.usedFor.push({ id, label: name, placedCount: count, rawUsed: count, produced: count, leftover: 0, unit: 'blocks', method: 'Placed directly' });
  }

  // Finalize wood species -> Logs to chop (1 log -> 4 planks, or 1 bamboo block -> 2 planks)
  const allWoods = new Set([...woodPlanks.keys(), ...woodLogsDirect.keys()]);
  for (const wood of allWoods) {
    const logId = WOOD_LOG_ID[wood] || `minecraft:${wood}_log`;
    const planksPerLog = wood === 'bamboo' ? 2 : 4;
    const pEntry = woodPlanks.get(wood);
    const lEntry = woodLogsDirect.get(wood);
    const logsForPlanks = pEntry ? Math.ceil(pEntry.totalPlanks / planksPerLog) : 0;
    const directLogs = lEntry ? lEntry.totalLogs : 0;
    const b = ensureBucket(logId, 'logs');
    b.totalRaw += logsForPlanks + directLogs;
    if (pEntry) {
      b.planksNote = `${logsForPlanks} logs → ${logsForPlanks * planksPerLog} planks (${pEntry.totalPlanks} needed)`;
      for (const line of pEntry.lines) b.usedFor.push(line);
    }
    if (lEntry) {
      for (const line of lEntry.lines) b.usedFor.push(line);
    }
  }

  // Finalize Iron Nuggets -> whole Iron Ingots (9 nuggets per ingot)
  if (ironNuggetsTotal > 0) {
    const ingotsFromNuggets = Math.ceil(ironNuggetsTotal / 9);
    const b = ensureBucket('minecraft:iron_ingot', 'ingots');
    b.totalRaw += ingotsFromNuggets;
    const partsTxt = ironNuggetLines.map((l) => `${l.nuggets} for ${l.placedCount} ${l.label}`).join(', ');
    b.usedFor.push({
      id: 'minecraft:iron_nugget',
      label: `Iron Nuggets (${ironNuggetsTotal} total)`,
      placedCount: ironNuggetsTotal,
      rawUsed: ingotsFromNuggets,
      produced: ingotsFromNuggets * 9,
      leftover: ingotsFromNuggets * 9 - ironNuggetsTotal,
      unit: 'ingots',
      method: `1 ingot→9 nuggets (${partsTxt})`,
    });
  }

  // Finalize Sticks (2 planks -> 4 sticks)
  if (totalSticks > 0) {
    const b = ensureBucket('minecraft:stick', 'items');
    b.totalRaw += totalSticks;
    const planksForSticks = Math.ceil(totalSticks / 4) * 2;
    b.planksNote = `Craft from ${planksForSticks} planks (${Math.ceil(planksForSticks / 4)} logs)`;
    for (const line of stickLines) b.usedFor.push(line);
  }

  const survivalItems = [...rawBuckets.values()]
    .map((b) => ({
      ...b,
      stacksText: formatStacks(b.totalRaw),
      usedFor: b.usedFor.sort((a, c) => c.rawUsed - a.rawUsed),
    }))
    .sort((a, b) => b.totalRaw - a.totalRaw || a.name.localeCompare(b.name));

  const placedTotal = placedItems.reduce((s, x) => s + x.count, 0);
  const rawTotal = survivalItems.reduce((s, x) => s + x.totalRaw, 0);
  const stonecutterSavings = survivalItems.reduce((s, x) => s + x.stonecutterSaved, 0);

  return {
    totals: {
      placed: placedTotal,
      rawBlocks: rawTotal,
      stonecutterSavings,
      uniquePlaced: placedItems.length,
      uniqueRaw: survivalItems.length,
    },
    placedItems,
    survivalItems,
  };
}

// HTML helper for an authentic vanilla Minecraft block icon with graceful color fallback.
export function mcIconHTML(info, size = 28) {
  const safeUrl = String(info.url || '').replace(/"/g, '&quot;');
  const safeCol = String(info.color || '#7f7f7f').replace(/"/g, '&quot;');
  const shape = info.shape || 'full';
  return `<span class="mc-icon shape-${shape}" style="width:${size}px;height:${size}px;--mc-col:${safeCol}"><img src="${safeUrl}" alt="" loading="lazy" decoding="async" onerror="this.style.display='none'" /></span>`;
}
