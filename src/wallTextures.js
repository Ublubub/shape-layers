// Organic clustered multi-stone wall, plinth, and roof texturing recipes for all architectural palettes.
// Inspired by Minecraft Gothic cathedral, castle, and Japanese ishigaki texturing techniques:
//   - Vertical weathering gradients (dark/damp/rough base -> textured mid-masonry -> lighter upper stone)
//   - Smooth 3D value-noise clusters (2-4 block pockets instead of hard stripes or noisy confetti)
//   - Automatic full-block vs slab/stair safety so cracked/basalt/calcite only appear on full blocks.
// Pure JS (no Three.js) so it works in the browser, Web Worker, and Node tests.

import { BLOCKS, blockIndex } from './blocks.js';
import { hash01 } from './palettes.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// Blocks whose BLOCKS entry has its own genuine matching slab (not borrowing another block's slab).
const OWN_SLAB_IDS = new Set(
  BLOCKS.filter((b) => {
    const base = b.full.replace(/^minecraft:/, '').replace(/^waxed_/, '');
    const slab = (b.slab || '').replace(/^minecraft:/, '').replace(/^waxed_/, '').replace(/_slab$/, '');
    return slab === base || slab + 's' === base || slab + '_block' === base || slab + '_planks' === base;
  }).map((b) => b.id),
);

// Smooth trilinear value noise in [0, 1] for organic weathered stone patches.
export function smoothNoise3D(x, y, z, seed = 1042) {
  const x0 = Math.floor(x), y0 = Math.floor(y), z0 = Math.floor(z);
  const fx = x - x0, fy = y - y0, fz = z - z0;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const uz = fz * fz * (3 - 2 * fz);
  const c000 = hash01(x0, y0, z0, seed);
  const c100 = hash01(x0 + 1, y0, z0, seed);
  const c010 = hash01(x0, y0 + 1, z0, seed);
  const c110 = hash01(x0 + 1, y0 + 1, z0, seed);
  const c001 = hash01(x0, y0, z0 + 1, seed);
  const c101 = hash01(x0 + 1, y0, z0 + 1, seed);
  const c011 = hash01(x0, y0 + 1, z0 + 1, seed);
  const c111 = hash01(x0 + 1, y0 + 1, z0 + 1, seed);
  const x00 = c000 + (c100 - c000) * ux;
  const x10 = c010 + (c110 - c010) * ux;
  const x01 = c001 + (c101 - c001) * ux;
  const x11 = c011 + (c111 - c011) * ux;
  const y0v = x00 + (x10 - x00) * uy;
  const y1v = x01 + (x11 - x01) * uy;
  return y0v + (y1v - y0v) * uz;
}

// Each role is either a flat list of [blockId, weight] OR a multi-stop vertical gradient [[t, [[blockId, weight], ...]], ...].
export const BUILDING_TEXTURES = {
  // ── GOTHIC PALETTES ────────────────────────────────────────────────────────
  'dark-gothic': {
    // Classic Pinterest dark cathedral: blackstone/deepslate base -> deepslate & cracked bricks -> tuff bricks -> weathered stone/andesite highlights
    wall: [
      [0.00, [['polished_blackstone_bricks', 28], ['cobbled_deepslate', 32], ['deepslate', 18], ['deepslate_bricks', 22]]],
      [0.28, [['deepslate_bricks', 44], ['cracked_deepslate_bricks', 20], ['cobbled_deepslate', 16], ['polished_deepslate', 10], ['tuff_bricks', 10]]],
      [0.64, [['tuff_bricks', 42], ['deepslate_bricks', 22], ['tuff', 18], ['polished_tuff', 12], ['cracked_deepslate_bricks', 6]]],
      [1.00, [['tuff_bricks', 36], ['polished_tuff', 20], ['stone_bricks', 24], ['cracked_stone_bricks', 10], ['andesite', 10]]],
    ],
    plinth: [
      [0.00, [['blackstone', 38], ['polished_blackstone_bricks', 32], ['cobbled_deepslate', 18], ['cracked_polished_blackstone_bricks', 12]]],
      [1.00, [['polished_blackstone_bricks', 40], ['cobbled_deepslate', 28], ['deepslate_bricks', 20], ['cracked_polished_blackstone_bricks', 12]]],
    ],
    infill: [
      [0.00, [['tuff_bricks', 44], ['tuff', 24], ['polished_tuff', 18], ['deepslate_bricks', 14]]],
      [1.00, [['tuff_bricks', 40], ['polished_tuff', 24], ['stone_bricks', 22], ['andesite', 14]]],
    ],
    trim: [
      [0.00, [['polished_blackstone_bricks', 74], ['cracked_polished_blackstone_bricks', 16], ['polished_blackstone', 10]]],
    ],
    roof: [
      [0.00, [['deepslate_tiles', 58], ['cracked_deepslate_tiles', 14], ['deepslate_bricks', 18], ['polished_blackstone_bricks', 10]]],
    ],
  },

  'classic-cathedral': {
    // High-Gothic European limestone cathedral: mossy cobble/tuff base -> stone brick masonry -> bright andesite & calcite clerestory
    wall: [
      [0.00, [['cobbled_deepslate', 20], ['mossy_cobblestone', 24], ['tuff', 26], ['mossy_stone_bricks', 30]]],
      [0.28, [['stone_bricks', 44], ['mossy_stone_bricks', 16], ['cracked_stone_bricks', 16], ['cobblestone', 12], ['tuff_bricks', 12]]],
      [0.64, [['stone_bricks', 44], ['andesite', 22], ['stone', 16], ['cracked_stone_bricks', 10], ['polished_andesite', 8]]],
      [1.00, [['polished_andesite', 30], ['stone_bricks', 30], ['andesite', 20], ['diorite', 12], ['calcite', 8]]],
    ],
    plinth: [
      [0.00, [['cobbled_deepslate', 30], ['mossy_cobblestone', 28], ['tuff_bricks', 24], ['mossy_stone_bricks', 18]]],
      [1.00, [['tuff_bricks', 36], ['mossy_stone_bricks', 26], ['cobblestone', 20], ['stone_bricks', 18]]],
    ],
    infill: [
      [0.00, [['andesite', 40], ['stone', 26], ['polished_andesite', 22], ['stone_bricks', 12]]],
    ],
    trim: [
      [0.00, [['cobbled_deepslate', 56], ['deepslate_bricks', 26], ['polished_deepslate', 18]]],
    ],
    roof: [
      [0.00, [['deepslate_tiles', 60], ['cracked_deepslate_tiles', 12], ['deepslate_bricks', 20], ['cobbled_deepslate', 8]]],
    ],
  },

  'arcane-weathered': {
    // Overgrown mossy abbey & copper patina cathedral: damp mossy cobble -> weathered tuff & moss -> aged stone + verdigris roofs
    wall: [
      [0.00, [['cobbled_deepslate', 32], ['mossy_cobblestone', 34], ['deepslate', 16], ['mossy_stone_bricks', 18]]],
      [0.32, [['mossy_stone_bricks', 28], ['tuff', 26], ['cobbled_deepslate', 22], ['tuff_bricks', 24]]],
      [0.68, [['tuff_bricks', 38], ['polished_tuff', 24], ['mossy_stone_bricks', 18], ['stone_bricks', 20]]],
      [1.00, [['stone_bricks', 38], ['tuff_bricks', 28], ['cracked_stone_bricks', 16], ['andesite', 18]]],
    ],
    plinth: [
      [0.00, [['cobbled_deepslate', 38], ['mossy_cobblestone', 36], ['deepslate', 14], ['polished_deepslate', 12]]],
      [1.00, [['cobbled_deepslate', 36], ['mossy_stone_bricks', 32], ['polished_deepslate', 32]]],
    ],
    infill: [
      [0.00, [['polished_tuff', 40], ['tuff', 28], ['tuff_bricks', 20], ['mossy_stone_bricks', 12]]],
    ],
    trim: [
      [0.00, [['polished_deepslate', 70], ['deepslate_bricks', 20], ['cracked_deepslate_bricks', 10]]],
    ],
    roof: [
      [0.00, [['dark_prismarine', 52], ['oxidized_cut_copper', 24], ['prismarine_bricks', 14], ['weathered_cut_copper', 10]]],
    ],
  },

  'blackstone-blood': {
    // Dark fantasy obsidian & crimson citadel: deep blackstone/basalt -> cracked blackstone -> deepslate masonry -> smoky basalt
    wall: [
      [0.00, [['blackstone', 40], ['polished_blackstone', 24], ['smooth_basalt', 18], ['polished_blackstone_bricks', 18]]],
      [0.34, [['polished_blackstone_bricks', 46], ['cracked_polished_blackstone_bricks', 22], ['blackstone', 18], ['deepslate_tiles', 14]]],
      [0.70, [['deepslate_bricks', 38], ['polished_blackstone_bricks', 26], ['cracked_deepslate_bricks', 18], ['deepslate_tiles', 18]]],
      [1.00, [['deepslate_bricks', 40], ['polished_deepslate', 24], ['smooth_basalt', 20], ['tuff_bricks', 16]]],
    ],
    plinth: [
      [0.00, [['blackstone', 48], ['polished_blackstone', 28], ['smooth_basalt', 24]]],
    ],
    infill: [
      [0.00, [['deepslate_bricks', 46], ['cracked_deepslate_bricks', 22], ['deepslate_tiles', 20], ['smooth_basalt', 12]]],
    ],
    trim: [
      [0.00, [['blackstone', 64], ['polished_blackstone', 22], ['cracked_polished_blackstone_bricks', 14]]],
    ],
    roof: [
      [0.00, [['red_nether_bricks', 60], ['nether_bricks', 28], ['polished_blackstone_bricks', 12]]],
    ],
  },

  'pale-limestone': {
    // Bright European marble & calcite cathedral (Milan Duomo / Anor Londo): tuff/stone base -> andesite/diorite -> ivory calcite + verdigris copper roof
    wall: [
      [0.00, [['tuff_bricks', 24], ['stone_bricks', 34], ['andesite', 26], ['mud_bricks', 16]]],
      [0.30, [['stone_bricks', 26], ['andesite', 24], ['polished_andesite', 26], ['diorite', 24]]],
      [0.64, [['diorite', 34], ['polished_diorite', 30], ['calcite', 26], ['smooth_sandstone', 10]]],
      [1.00, [['calcite', 50], ['polished_diorite', 24], ['diorite', 14], ['quartz', 12]]],
    ],
    plinth: [
      [0.00, [['tuff_bricks', 32], ['stone_bricks', 36], ['andesite', 20], ['polished_andesite', 12]]],
    ],
    infill: [
      [0.00, [['smooth_sandstone', 38], ['cut_sandstone', 24], ['sandstone', 20], ['calcite', 18]]],
    ],
    trim: [
      [0.00, [['polished_andesite', 60], ['stone_bricks', 26], ['cracked_stone_bricks', 14]]],
    ],
    roof: [
      [0.00, [['weathered_cut_copper', 48], ['oxidized_cut_copper', 34], ['dark_prismarine', 18]]],
    ],
  },

  'warm-abbey': {
    // Northern European Brick Gothic (Backsteingotik): dark deepslate/mud foundation -> warm red brick & granite walls -> crisp stone trim
    wall: [
      [0.00, [['cobbled_deepslate', 28], ['deepslate_bricks', 22], ['mud_bricks', 30], ['granite', 20]]],
      [0.28, [['bricks', 42], ['granite', 26], ['polished_granite', 18], ['mud_bricks', 14]]],
      [0.66, [['bricks', 46], ['polished_granite', 22], ['granite', 18], ['packed_mud', 14]]],
      [1.00, [['bricks', 38], ['mud_bricks', 24], ['polished_granite', 22], ['sandstone', 16]]],
    ],
    plinth: [
      [0.00, [['cobbled_deepslate', 38], ['deepslate_bricks', 32], ['mud_bricks', 30]]],
    ],
    infill: [
      [0.00, [['mud_bricks', 44], ['packed_mud', 24], ['granite', 18], ['sandstone', 14]]],
    ],
    trim: [
      [0.00, [['stone_bricks', 60], ['polished_andesite', 24], ['cracked_stone_bricks', 16]]],
    ],
    roof: [
      [0.00, [['deepslate_tiles', 60], ['cracked_deepslate_tiles', 12], ['deepslate_bricks', 18], ['polished_blackstone_bricks', 10]]],
    ],
  },

  // ── JAPANESE PALETTES ──────────────────────────────────────────────────────
  'kyoto-crimson': {
    // Aged white shikkui plaster walls + rich mossy ishigaki stone foundations + kawara slate roofs
    wall: [
      [0.00, [['diorite', 22], ['polished_diorite', 26], ['calcite', 32], ['quartz', 20]]],
      [0.45, [['calcite', 44], ['quartz', 36], ['polished_diorite', 14], ['diorite', 6]]],
      [1.00, [['quartz', 50], ['calcite', 38], ['polished_diorite', 12]]],
    ],
    plinth: [
      [0.00, [['cobbled_deepslate', 36], ['mossy_cobblestone', 30], ['deepslate_bricks', 18], ['cobblestone', 16]]],
      [0.50, [['mossy_stone_bricks', 28], ['cobblestone', 26], ['stone_bricks', 30], ['cracked_stone_bricks', 16]]],
      [1.00, [['stone_bricks', 36], ['andesite', 30], ['polished_andesite', 22], ['tuff_bricks', 12]]],
    ],
    roof: [
      [0.00, [['deepslate_tiles', 62], ['cracked_deepslate_tiles', 12], ['deepslate_bricks', 16], ['polished_deepslate', 10]]],
    ],
  },

  'imperial-jade': {
    wall: [
      [0.00, [['smooth_sandstone', 16], ['diorite', 18], ['calcite', 36], ['quartz', 30]]],
      [0.50, [['calcite', 44], ['quartz', 40], ['polished_diorite', 16]]],
      [1.00, [['quartz', 52], ['calcite', 36], ['polished_diorite', 12]]],
    ],
    plinth: [
      [0.00, [['mossy_stone_bricks', 32], ['stone_bricks', 34], ['cobbled_deepslate', 18], ['tuff_bricks', 16]]],
      [0.55, [['stone_bricks', 36], ['andesite', 26], ['sandstone', 24], ['smooth_sandstone', 14]]],
      [1.00, [['smooth_sandstone', 44], ['cut_sandstone', 28], ['sandstone', 28]]],
    ],
    roof: [
      [0.00, [['dark_prismarine', 54], ['prismarine_bricks', 22], ['oxidized_cut_copper', 14], ['weathered_cut_copper', 10]]],
    ],
  },

  'sakura-zen': {
    wall: [
      [0.00, [['polished_diorite', 26], ['diorite', 16], ['calcite', 36], ['quartz', 22]]],
      [0.55, [['calcite', 46], ['quartz', 38], ['polished_diorite', 16]]],
      [1.00, [['quartz', 52], ['calcite', 38], ['polished_diorite', 10]]],
    ],
    plinth: [
      [0.00, [['blackstone', 28], ['cobbled_deepslate', 36], ['mossy_cobblestone', 20], ['deepslate', 16]]],
      [0.55, [['cobbled_deepslate', 28], ['tuff_bricks', 36], ['tuff', 20], ['deepslate_bricks', 16]]],
      [1.00, [['tuff_bricks', 38], ['polished_tuff', 32], ['andesite', 30]]],
    ],
    roof: [
      [0.00, [['polished_blackstone_bricks', 58], ['cracked_polished_blackstone_bricks', 14], ['blackstone', 14], ['deepslate_tiles', 14]]],
    ],
  },

  'golden-temple': {
    wall: [
      [0.00, [['mud_bricks', 24], ['sandstone', 38], ['smooth_sandstone', 24], ['cut_sandstone', 14]]],
      [0.55, [['smooth_sandstone', 42], ['sandstone', 32], ['cut_sandstone', 18], ['end_stone_bricks', 8]]],
      [1.00, [['smooth_sandstone', 46], ['cut_sandstone', 26], ['sandstone', 18], ['end_stone_bricks', 10]]],
    ],
    plinth: [
      [0.00, [['cobbled_deepslate', 28], ['mud_bricks', 38], ['mossy_cobblestone', 20], ['packed_mud', 14]]],
      [0.55, [['mud_bricks', 42], ['packed_mud', 22], ['bricks', 18], ['sandstone', 18]]],
      [1.00, [['sandstone', 42], ['smooth_sandstone', 36], ['cut_sandstone', 22]]],
    ],
    roof: [
      [0.00, [['red_nether_bricks', 60], ['nether_bricks', 28], ['bricks', 12]]],
    ],
  },
};

// Precompiled numeric index tables so the voxelizer hot loop does zero string lookups!
const compiledCache = new Map();

function compileBands(bands) {
  return bands.map(([t, entries]) => [
    t,
    entries.map(([id, w]) => {
      const idx = blockIndex(id);
      const b = BLOCKS[idx];
      return {
        idx,
        w,
        canStair: !!(b && b.stairs),
        canSlab: OWN_SLAB_IDS.has(id),
      };
    }),
  ]);
}

export function getCompiledTexture(paletteId, role) {
  const key = `${paletteId}|${role}`;
  if (compiledCache.has(key)) return compiledCache.get(key);
  const pal = BUILDING_TEXTURES[paletteId];
  const raw = pal && pal[role];
  const compiled = raw ? compileBands(raw) : null;
  compiledCache.set(key, compiled);
  return compiled;
}

// Summary swatch list (bottom -> top representative stone IDs) for palette picker UI chips.
export function paletteGradientSwatches(paletteId, fallbackMats = null) {
  const pal = BUILDING_TEXTURES[paletteId];
  if (pal && pal.wall) {
    const picked = [];
    for (const [, entries] of pal.wall) {
      for (const [id] of entries) {
        if (!picked.includes(id)) { picked.push(id); break; }
      }
    }
    if (pal.roof && pal.roof[0] && pal.roof[0][1][0]) {
      const roofId = pal.roof[0][1][0][0];
      if (!picked.includes(roofId)) picked.push(roofId);
    }
    if (fallbackMats && fallbackMats.trim && !picked.includes(fallbackMats.trim)) picked.push(fallbackMats.trim);
    return picked.slice(0, 6);
  }
  if (!fallbackMats) return ['deepslate_bricks', 'tuff_bricks', 'stone_bricks'];
  return [...new Set([fallbackMats.wall, fallbackMats.infill, fallbackMats.trim, fallbackMats.roof, fallbackMats.wood].filter(Boolean))];
}

/**
 * Pick a block index in BLOCKS for voxel (x, y, z) using vertical weathering + clustered 3D patch noise.
 * `mode`: 'full' | 'slab' | 'stair' (ensures non-full blocks only pick materials with real matching slabs/stairs).
 */
export function pickBuildingBlock(compiledBands, x, y, z, yMin, yMax, fallbackMat, mode = 'full', seed = 1337) {
  if (!compiledBands || !compiledBands.length) return fallbackMat;

  const span = Math.max(4, yMax - yMin);
  const baseT = clamp((y - yMin) / span, 0, 1);

  // Horizontal course-stretched 3D patch noise waves vertical transition zones naturally (no flat horizontal stripes!)
  const warp = smoothNoise3D(x / 4.2, y / 2.8, z / 4.2, seed + 17);
  const micro = hash01(x, y, z, seed + 91);
  const t = clamp(baseT + (warp - 0.5) * 0.30 + (micro - 0.5) * 0.08, 0, 1);

  // Locate surrounding gradient stops and interpolate weights
  let lo = compiledBands[0], hi = compiledBands[compiledBands.length - 1];
  for (let i = 0; i < compiledBands.length - 1; i++) {
    if (t >= compiledBands[i][0] && t <= compiledBands[i + 1][0]) {
      lo = compiledBands[i];
      hi = compiledBands[i + 1];
      break;
    }
  }
  const denom = hi[0] - lo[0];
  const f = denom > 1e-5 ? clamp((t - lo[0]) / denom, 0, 1) : 0;

  // Accumulate eligible candidate weights (small fixed arrays, zero Map allocations in hot loop)
  const candIdx = [];
  const candW = [];
  const addEntry = (e, scale) => {
    if (scale <= 0) return;
    if (mode === 'stair' && !e.canStair) return;
    if (mode === 'slab' && !e.canSlab) return;
    const w = e.w * scale;
    const pos = candIdx.indexOf(e.idx);
    if (pos >= 0) candW[pos] += w;
    else { candIdx.push(e.idx); candW.push(w); }
  };

  for (const e of lo[1]) addEntry(e, 1 - f);
  if (hi !== lo) for (const e of hi[1]) addEntry(e, f);

  if (!candIdx.length) return fallbackMat;

  let total = 0;
  for (let i = 0; i < candW.length; i++) total += candW[i];
  if (total <= 0) return fallbackMat;

  // Clustered patch selector: 72% smooth 3D patch noise (forms natural 2-4 block stone pockets) + 28% fine brick wear
  const cluster = smoothNoise3D(x / 2.7, y / 2.2, z / 2.7, seed + 211);
  const grain = hash01(x, y, z, seed + 353);
  const roll = clamp(cluster * 0.72 + grain * 0.28, 0, 0.999999) * total;

  let acc = 0;
  for (let i = 0; i < candIdx.length; i++) {
    acc += candW[i];
    if (roll < acc) return candIdx[i];
  }
  return candIdx[candIdx.length - 1];
}
