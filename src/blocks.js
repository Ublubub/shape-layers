// Block palette. Each entry has a full block, its matching slab and stairs (null = none exists).
// Colors are rough averages of the vanilla textures, good enough for previews.
const B = (id, name, full, slab, stairs, color) => ({ id, name, full: 'minecraft:' + full, slab: 'minecraft:' + slab, stairs: stairs && 'minecraft:' + stairs, color });

export const BLOCKS = [
  B('stone', 'Stone', 'stone', 'stone_slab', 'stone_stairs', '#7f7f7f'),
  B('cobblestone', 'Cobblestone', 'cobblestone', 'cobblestone_slab', 'cobblestone_stairs', '#6b6b6b'),
  B('stone_bricks', 'Stone Bricks', 'stone_bricks', 'stone_brick_slab', 'stone_brick_stairs', '#7a7a7a'),
  B('mossy_stone_bricks', 'Mossy Stone Bricks', 'mossy_stone_bricks', 'mossy_stone_brick_slab', 'mossy_stone_brick_stairs', '#6f7a63'),
  B('smooth_stone', 'Smooth Stone', 'smooth_stone', 'smooth_stone_slab', null, '#a3a3a3'),
  B('andesite', 'Andesite', 'andesite', 'andesite_slab', 'andesite_stairs', '#888a8a'),
  B('tuff_bricks', 'Tuff Bricks', 'tuff_bricks', 'tuff_brick_slab', 'tuff_brick_stairs', '#62675f'),
  B('polished_tuff', 'Polished Tuff', 'polished_tuff', 'polished_tuff_slab', 'polished_tuff_stairs', '#636a64'),
  B('cobbled_deepslate', 'Cobbled Deepslate', 'cobbled_deepslate', 'cobbled_deepslate_slab', 'cobbled_deepslate_stairs', '#4d4d50'),
  B('polished_deepslate', 'Polished Deepslate', 'polished_deepslate', 'polished_deepslate_slab', 'polished_deepslate_stairs', '#48484a'),
  B('deepslate_bricks', 'Deepslate Bricks', 'deepslate_bricks', 'deepslate_brick_slab', 'deepslate_brick_stairs', '#47474a'),
  B('deepslate_tiles', 'Deepslate Tiles', 'deepslate_tiles', 'deepslate_tile_slab', 'deepslate_tile_stairs', '#363638'),
  B('blackstone', 'Blackstone', 'blackstone', 'blackstone_slab', 'blackstone_stairs', '#2b2429'),
  B('polished_blackstone_bricks', 'Polished Blackstone Bricks', 'polished_blackstone_bricks', 'polished_blackstone_brick_slab', 'polished_blackstone_brick_stairs', '#302a32'),
  B('bricks', 'Bricks', 'bricks', 'brick_slab', 'brick_stairs', '#976253'),
  B('mud_bricks', 'Mud Bricks', 'mud_bricks', 'mud_brick_slab', 'mud_brick_stairs', '#8a6a50'),
  B('sandstone', 'Sandstone', 'sandstone', 'sandstone_slab', 'sandstone_stairs', '#d8cb9b'),
  B('red_sandstone', 'Red Sandstone', 'red_sandstone', 'red_sandstone_slab', 'red_sandstone_stairs', '#b5621f'),
  B('quartz', 'Quartz', 'quartz_block', 'quartz_slab', 'quartz_stairs', '#ebe5de'),
  B('prismarine', 'Prismarine', 'prismarine', 'prismarine_slab', 'prismarine_stairs', '#63a597'),
  B('dark_prismarine', 'Dark Prismarine', 'dark_prismarine', 'dark_prismarine_slab', 'dark_prismarine_stairs', '#335b4e'),
  B('oak', 'Oak Planks', 'oak_planks', 'oak_slab', 'oak_stairs', '#a2834f'),
  B('spruce', 'Spruce Planks', 'spruce_planks', 'spruce_slab', 'spruce_stairs', '#735532'),
  B('birch', 'Birch Planks', 'birch_planks', 'birch_slab', 'birch_stairs', '#c4b27c'),
  B('jungle', 'Jungle Planks', 'jungle_planks', 'jungle_slab', 'jungle_stairs', '#a07351'),
  B('acacia', 'Acacia Planks', 'acacia_planks', 'acacia_slab', 'acacia_stairs', '#a85a32'),
  B('dark_oak', 'Dark Oak Planks', 'dark_oak_planks', 'dark_oak_slab', 'dark_oak_stairs', '#432b1a'),
  B('mangrove', 'Mangrove Planks', 'mangrove_planks', 'mangrove_slab', 'mangrove_stairs', '#763631'),
  B('cherry', 'Cherry Planks', 'cherry_planks', 'cherry_slab', 'cherry_stairs', '#e2b3ac'),
  B('bamboo', 'Bamboo Planks', 'bamboo_planks', 'bamboo_slab', 'bamboo_stairs', '#c3ad53'),
  B('cut_copper', 'Waxed Cut Copper', 'waxed_cut_copper', 'waxed_cut_copper_slab', 'waxed_cut_copper_stairs', '#bf6b51'),
  B('purpur', 'Purpur', 'purpur_block', 'purpur_slab', 'purpur_stairs', '#a97ea9'),
  B('end_stone_bricks', 'End Stone Bricks', 'end_stone_bricks', 'end_stone_brick_slab', 'end_stone_brick_stairs', '#dbe0a2'),
  B('nether_bricks', 'Nether Bricks', 'nether_bricks', 'nether_brick_slab', 'nether_brick_stairs', '#2e161a'),
  B('red_nether_bricks', 'Red Nether Bricks', 'red_nether_bricks', 'red_nether_brick_slab', 'red_nether_brick_stairs', '#4c0f15'),
  // Curated stone texturing & weathering variants (cracked bricks, raw stone, basalt, calcite, granite, copper patina)
  B('cracked_stone_bricks', 'Cracked Stone Bricks', 'cracked_stone_bricks', 'stone_brick_slab', null, '#727272'),
  B('polished_andesite', 'Polished Andesite', 'polished_andesite', 'polished_andesite_slab', 'polished_andesite_stairs', '#848687'),
  B('mossy_cobblestone', 'Mossy Cobblestone', 'mossy_cobblestone', 'mossy_cobblestone_slab', 'mossy_cobblestone_stairs', '#647458'),
  B('tuff', 'Tuff', 'tuff', 'tuff_slab', 'tuff_stairs', '#6c6d66'),
  B('deepslate', 'Deepslate', 'deepslate', 'cobbled_deepslate_slab', null, '#505053'),
  B('cracked_deepslate_bricks', 'Cracked Deepslate Bricks', 'cracked_deepslate_bricks', 'deepslate_brick_slab', null, '#404043'),
  B('cracked_deepslate_tiles', 'Cracked Deepslate Tiles', 'cracked_deepslate_tiles', 'deepslate_tile_slab', null, '#313133'),
  B('polished_blackstone', 'Polished Blackstone', 'polished_blackstone', 'polished_blackstone_slab', 'polished_blackstone_stairs', '#353038'),
  B('cracked_polished_blackstone_bricks', 'Cracked Blackstone Bricks', 'cracked_polished_blackstone_bricks', 'polished_blackstone_brick_slab', null, '#2a242c'),
  B('smooth_basalt', 'Smooth Basalt', 'smooth_basalt', 'polished_deepslate_slab', null, '#48484e'),
  B('diorite', 'Diorite', 'diorite', 'diorite_slab', 'diorite_stairs', '#bdbdbd'),
  B('polished_diorite', 'Polished Diorite', 'polished_diorite', 'polished_diorite_slab', 'polished_diorite_stairs', '#c4c4c6'),
  B('calcite', 'Calcite', 'calcite', 'smooth_quartz_slab', null, '#dfe0dc'),
  B('granite', 'Granite', 'granite', 'granite_slab', 'granite_stairs', '#956755'),
  B('polished_granite', 'Polished Granite', 'polished_granite', 'polished_granite_slab', 'polished_granite_stairs', '#9c6d5a'),
  B('packed_mud', 'Packed Mud', 'packed_mud', 'mud_brick_slab', null, '#8e6a4f'),
  B('smooth_sandstone', 'Smooth Sandstone', 'smooth_sandstone', 'smooth_sandstone_slab', 'smooth_sandstone_stairs', '#dfd4a6'),
  B('cut_sandstone', 'Cut Sandstone', 'cut_sandstone', 'cut_sandstone_slab', null, '#d9cc9e'),
  B('prismarine_bricks', 'Prismarine Bricks', 'prismarine_bricks', 'prismarine_brick_slab', 'prismarine_brick_stairs', '#63a89a'),
  B('weathered_cut_copper', 'Waxed Weathered Cut Copper', 'waxed_weathered_cut_copper', 'waxed_weathered_cut_copper_slab', 'waxed_weathered_cut_copper_stairs', '#6c986e'),
  B('oxidized_cut_copper', 'Waxed Oxidized Cut Copper', 'waxed_oxidized_cut_copper', 'waxed_oxidized_cut_copper_slab', 'waxed_oxidized_cut_copper_stairs', '#4f9f82'),
  B('chiseled_stone_bricks', 'Chiseled Stone Bricks', 'chiseled_stone_bricks', 'stone_brick_slab', null, '#777777'),
  B('chiseled_deepslate', 'Chiseled Deepslate', 'chiseled_deepslate', 'deepslate_brick_slab', null, '#3d3d40'),
  B('chiseled_tuff_bricks', 'Chiseled Tuff Bricks', 'chiseled_tuff_bricks', 'tuff_brick_slab', null, '#62675f'),
];

export function blockIndex(id) {
  const i = BLOCKS.findIndex((b) => b.id === id);
  return i < 0 ? 0 : i;
}

// Voxel kinds stored in the grid
// CUSTOM = an exact block state placed by a stamp; meta indexes the grid's `custom` palette.
export const AIR = 0, FULL = 1, BOTTOM = 2, TOP = 3, STAIR = 4, CUSTOM = 5;

/**
 * Turn an octant mask (bit = x + 2*z + 4*y; x+ = east, z+ = south, y+ = up)
 * into Minecraft stair properties. "facing" is the side the tall back of the stair is on.
 */
export function stairInfo(mask) {
  const low = mask & 0xf, high = (mask >> 4) & 0xf;
  const half = low === 0xf && high !== 0xf ? 'bottom' : 'top';
  const part = half === 'bottom' ? high : low; // quarter bits: 0 NW, 1 NE, 2 SW, 3 SE
  const n = (part & 1) + ((part >> 1) & 1) + ((part >> 2) & 1) + ((part >> 3) & 1);
  if (n === 2) {
    const facing = part === 0b0011 ? 'north' : part === 0b1100 ? 'south' : part === 0b0101 ? 'west' : 'east';
    return { facing, half, shape: 'straight' };
  }
  if (n === 1) {
    const qi = Math.log2(part);
    const north = qi < 2, east = (qi & 1) === 1;
    const facing = north ? 'north' : 'south';
    // looking toward `facing`: north -> right is east, south -> right is west
    const right = north ? east : !east;
    return { facing, half, shape: right ? 'outer_right' : 'outer_left' };
  }
  // 3 quarters: inner corner, find the missing quarter
  const qi = Math.log2(~part & 0xf);
  const missingSouth = qi >= 2, missingEast = (qi & 1) === 1;
  const facing = missingSouth ? 'north' : 'south';
  const sideEast = !missingEast;
  const right = facing === 'north' ? sideEast : !sideEast;
  return { facing, half, shape: right ? 'inner_right' : 'inner_left' };
}

export function blockState(matIdx, kind, meta = 0, custom = null) {
  if (kind === CUSTOM) return custom[meta];
  const b = BLOCKS[matIdx] || BLOCKS[0];
  if (kind === FULL) return b.full;
  if (kind === STAIR && b.stairs) {
    const s = stairInfo(meta);
    return `${b.stairs}[facing=${s.facing},half=${s.half},shape=${s.shape}]`;
  }
  return `${b.slab}[type=${kind === BOTTOM ? 'bottom' : 'top'}]`;
}

export function blockLabel(matIdx, kind, meta = 0) {
  const b = BLOCKS[matIdx] || BLOCKS[0];
  if (kind === FULL) return b.name;
  if (kind === STAIR) {
    const s = stairInfo(meta);
    const shape = s.shape === 'straight' ? '' : ', ' + s.shape.replace('_', ' ');
    return `${b.name} stairs (facing ${s.facing}${s.half === 'top' ? ', upside-down' : ''}${shape})`;
  }
  return `${b.name} slab (${kind === BOTTOM ? 'bottom' : 'top'})`;
}
