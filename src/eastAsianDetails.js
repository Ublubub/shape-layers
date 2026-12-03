// Parametric Block-Exact East Asian Architectural Detail Engine:
// Generates sweeping concave curved-eave roofs (irimoya hip-and-gable, pagoda tiers with flying corners,
// kirizuma gables), exposed post-and-beam facades with shoji lattices & engawa verandas,
// and curved-lintel ceremonial torii/pailou archways.
// Pure JS (no Three.js) so it works in the browser, Web Worker, and Node tests.

import { newStamp, key } from './stampData.js';

export const EAST_ASIAN_PALETTES = [
  {
    id: 'kyoto-crimson',
    name: 'Kyoto Vermilion & Slate',
    preferred: true,
    desc: 'White shikkui plaster, vermilion mangrove pillars, charcoal deepslate tile roofs & dark cedar',
    mats: {
      wall: 'quartz',
      infill: 'birch',
      trim: 'mangrove',
      roof: 'deepslate_tiles',
      wood: 'dark_oak',
    },
  },
  {
    id: 'imperial-jade',
    name: 'Imperial Jade & Crimson',
    desc: 'White palace plaster, sandstone terraces, vermilion columns & glazed dark prismarine imperial roofs',
    mats: {
      wall: 'quartz',
      infill: 'sandstone',
      trim: 'mangrove',
      roof: 'dark_prismarine',
      wood: 'spruce',
    },
  },
  {
    id: 'sakura-zen',
    name: 'Sakura Cedar & Ink Tile',
    desc: 'Crisp plaster walls, soft cherry woodwork, charred dark oak beams & blackstone ceramic roofs',
    mats: {
      wall: 'quartz',
      infill: 'cherry',
      trim: 'dark_oak',
      roof: 'polished_blackstone_bricks',
      wood: 'cherry',
    },
  },
  {
    id: 'golden-temple',
    name: 'Golden Temple & Bamboo',
    desc: 'Warm sandstone masonry, golden bamboo panels, waxed copper accents & crimson-glazed roofs',
    mats: {
      wall: 'sandstone',
      infill: 'bamboo',
      trim: 'cut_copper',
      roof: 'red_nether_bricks',
      wood: 'spruce',
    },
  },
];

export const EAST_ASIAN_FRAME_PALETTES = {
  'kyoto-crimson': {
    roofBlock: 'deepslate_tiles',
    roofStairs: 'deepslate_tile_stairs',
    roofSlab: 'deepslate_tile_slab',
    ridgeBlock: 'polished_deepslate',
    ridgeSlab: 'polished_deepslate_slab',
    ridgeWall: 'deepslate_tile_wall',
    pillarLog: 'stripped_mangrove_log',
    pillarPlanks: 'mangrove_planks',
    pillarStairs: 'mangrove_stairs',
    pillarSlab: 'mangrove_slab',
    pillarFence: 'mangrove_fence',
    pillarTrapdoor: 'mangrove_trapdoor',
    beamLog: 'stripped_dark_oak_log',
    beamPlanks: 'dark_oak_planks',
    beamStairs: 'dark_oak_stairs',
    beamSlab: 'dark_oak_slab',
    beamFence: 'dark_oak_fence',
    beamTrapdoor: 'dark_oak_trapdoor',
    plasterBlock: 'quartz_block',
    plasterSlab: 'quartz_slab',
    shojiPane: 'white_stained_glass_pane',
    shojiGlass: 'white_stained_glass',
    shojiTrapdoor: 'birch_trapdoor',
    stoneBlock: 'stone_bricks',
    stoneDark: 'cobbled_deepslate',
    stoneStairs: 'stone_brick_stairs',
    stoneSlab: 'stone_brick_slab',
    stoneWall: 'stone_brick_wall',
    chiseled: 'chiseled_stone_bricks',
    finialBlock: 'waxed_cut_copper',
    finialSlab: 'waxed_cut_copper_slab',
    iron: 'iron_bars',
    chain: 'chain',
    lantern: 'lantern',
  },
  'imperial-jade': {
    roofBlock: 'dark_prismarine',
    roofStairs: 'dark_prismarine_stairs',
    roofSlab: 'dark_prismarine_slab',
    ridgeBlock: 'prismarine_bricks',
    ridgeSlab: 'prismarine_brick_slab',
    ridgeWall: 'prismarine_wall',
    pillarLog: 'stripped_mangrove_log',
    pillarPlanks: 'mangrove_planks',
    pillarStairs: 'mangrove_stairs',
    pillarSlab: 'mangrove_slab',
    pillarFence: 'mangrove_fence',
    pillarTrapdoor: 'mangrove_trapdoor',
    beamLog: 'stripped_spruce_log',
    beamPlanks: 'spruce_planks',
    beamStairs: 'spruce_stairs',
    beamSlab: 'spruce_slab',
    beamFence: 'spruce_fence',
    beamTrapdoor: 'spruce_trapdoor',
    plasterBlock: 'quartz_block',
    plasterSlab: 'quartz_slab',
    shojiPane: 'yellow_stained_glass_pane',
    shojiGlass: 'yellow_stained_glass',
    shojiTrapdoor: 'bamboo_trapdoor',
    stoneBlock: 'smooth_sandstone',
    stoneDark: 'stone_bricks',
    stoneStairs: 'sandstone_stairs',
    stoneSlab: 'sandstone_slab',
    stoneWall: 'sandstone_wall',
    chiseled: 'chiseled_sandstone',
    finialBlock: 'waxed_cut_copper',
    finialSlab: 'waxed_cut_copper_slab',
    iron: 'iron_bars',
    chain: 'chain',
    lantern: 'lantern',
  },
  'sakura-zen': {
    roofBlock: 'polished_blackstone_bricks',
    roofStairs: 'polished_blackstone_brick_stairs',
    roofSlab: 'polished_blackstone_brick_slab',
    ridgeBlock: 'blackstone',
    ridgeSlab: 'blackstone_slab',
    ridgeWall: 'polished_blackstone_brick_wall',
    pillarLog: 'stripped_dark_oak_log',
    pillarPlanks: 'dark_oak_planks',
    pillarStairs: 'dark_oak_stairs',
    pillarSlab: 'dark_oak_slab',
    pillarFence: 'dark_oak_fence',
    pillarTrapdoor: 'dark_oak_trapdoor',
    beamLog: 'stripped_cherry_log',
    beamPlanks: 'cherry_planks',
    beamStairs: 'cherry_stairs',
    beamSlab: 'cherry_slab',
    beamFence: 'cherry_fence',
    beamTrapdoor: 'cherry_trapdoor',
    plasterBlock: 'quartz_block',
    plasterSlab: 'quartz_slab',
    shojiPane: 'pink_stained_glass_pane',
    shojiGlass: 'pink_stained_glass',
    shojiTrapdoor: 'cherry_trapdoor',
    stoneBlock: 'tuff_bricks',
    stoneDark: 'cobbled_deepslate',
    stoneStairs: 'tuff_brick_stairs',
    stoneSlab: 'tuff_brick_slab',
    stoneWall: 'tuff_brick_wall',
    chiseled: 'chiseled_tuff_bricks',
    finialBlock: 'cherry_planks',
    finialSlab: 'cherry_slab',
    iron: 'iron_bars',
    chain: 'chain',
    lantern: 'lantern',
  },
  'golden-temple': {
    roofBlock: 'red_nether_bricks',
    roofStairs: 'red_nether_brick_stairs',
    roofSlab: 'red_nether_brick_slab',
    ridgeBlock: 'nether_bricks',
    ridgeSlab: 'nether_brick_slab',
    ridgeWall: 'red_nether_brick_wall',
    pillarLog: 'stripped_acacia_log',
    pillarPlanks: 'acacia_planks',
    pillarStairs: 'acacia_stairs',
    pillarSlab: 'acacia_slab',
    pillarFence: 'acacia_fence',
    pillarTrapdoor: 'acacia_trapdoor',
    beamLog: 'stripped_spruce_log',
    beamPlanks: 'spruce_planks',
    beamStairs: 'spruce_stairs',
    beamSlab: 'spruce_slab',
    beamFence: 'spruce_fence',
    beamTrapdoor: 'spruce_trapdoor',
    plasterBlock: 'sandstone',
    plasterSlab: 'sandstone_slab',
    shojiPane: 'orange_stained_glass_pane',
    shojiGlass: 'orange_stained_glass',
    shojiTrapdoor: 'bamboo_trapdoor',
    stoneBlock: 'mud_bricks',
    stoneDark: 'stone_bricks',
    stoneStairs: 'mud_brick_stairs',
    stoneSlab: 'mud_brick_slab',
    stoneWall: 'mud_brick_wall',
    chiseled: 'chiseled_sandstone',
    finialBlock: 'waxed_cut_copper',
    finialSlab: 'waxed_cut_copper_slab',
    iron: 'iron_bars',
    chain: 'chain',
    lantern: 'lantern',
  },
};

export function eastAsianFramePalette(paletteId = 'kyoto-crimson') {
  return EAST_ASIAN_FRAME_PALETTES[paletteId] || EAST_ASIAN_FRAME_PALETTES['kyoto-crimson'];
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const oddInt = (v, min = 3) => { const n = Math.max(min, Math.round(v)); return n % 2 === 0 ? n + 1 : n; };
const mc = (id, props = '') => `minecraft:${id}${props ? `[${props}]` : ''}`;
const stair = (id, facing, half = 'bottom') => mc(id, `facing=${facing},half=${half},shape=straight`);
const slab = (id, type = 'bottom') => mc(id, `type=${type}`);
const logAxis = (id, axis = 'y') => (id.endsWith('_log') || id.endsWith('_wood') || id.endsWith('_stem') ? mc(id, `axis=${axis}`) : mc(id));

function isFence(st) { return /_fence(\[|$)/.test(st); }
function isWall(st) { return /_wall(\[|$)/.test(st); }
function isPane(st) { return /(_pane|iron_bars)(\[|$)/.test(st); }
function isSolid(st) {
  if (!st || st === 'minecraft:air') return false;
  return !/(fence|wall|_pane|iron_bars|chain|lantern|trapdoor|slab)/.test(st);
}

export function autoConnectEastAsianStamp(b) {
  const DIRS = [['north', 0, -1], ['south', 0, 1], ['east', 1, 0], ['west', -1, 0]];
  for (const [k, st] of Object.entries(b)) {
    if (!st || st === 'minecraft:air') continue;
    const f = isFence(st), w = isWall(st), p = isPane(st);
    if (!f && !w && !p) continue;
    const [x, y, z] = k.split(',').map(Number);
    const props = [];
    if (w) props.push('up=true');
    const above = b[key(x, y + 1, z)];
    const hasAbove = !!(above && above !== 'minecraft:air');
    for (const [dir, dx, dz] of DIRS) {
      const nb = b[key(x + dx, y, z + dz)];
      if (!nb || nb === 'minecraft:air') continue;
      const connects =
        (f && (isFence(nb) || isSolid(nb))) ||
        (w && (isWall(nb) || isSolid(nb))) ||
        (p && (isPane(nb) || isSolid(nb)));
      if (connects) props.push(`${dir}=${w ? (hasAbove ? 'tall' : 'low') : 'true'}`);
    }
    const base = st.split('[')[0];
    b[k] = props.length ? `${base}[${props.join(',')}]` : base;
  }
}

// Pure size helper for all East Asian stamp kinds (used by estimateBounds & voxelizer placement)
export function eastAsianFrameSize(rawCfg = {}) {
  const kind = rawCfg.kind;
  if (kind === 'ea_roof') {
    const wallSpan = oddInt(rawCfg.wallSpan ?? rawCfg.span ?? 11, 5);
    const wallLen = oddInt(rawCfg.wallLen ?? rawCfg.length ?? 15, 5);
    const eave = clamp(Math.round(rawCfg.eaveOverhang ?? 3), 2, 5);
    const rise = clamp(Math.round(rawCfg.rise ?? 7), 3, 18);
    const sorinH = rawCfg.sorin ? Math.max(4, Math.round(rawCfg.sorinHeight ?? 6)) : 0;
    // y=0..1 is the dougong bracket & fascia collar directly under the eave; roof climbs to 2 + rise + ridge/sorin
    const totalW = wallSpan + eave * 2;
    const totalD = wallLen + eave * 2;
    const totalH = 2 + rise + 2 + sorinH;
    return [totalW, totalH, totalD];
  }
  if (kind === 'ea_facade') {
    const bw = oddInt(rawCfg.span ?? 11, 5);
    const bl = oddInt(rawCfg.length ?? 15, 5);
    const bh = Math.max(4, Math.round(rawCfg.wallHeight ?? 7));
    const pad = rawCfg.veranda ? 3 : 1;
    return [bw + pad * 2, bh + 1, bl + pad * 2];
  }
  if (kind === 'ea_torii') {
    const span = oddInt(rawCfg.portalWidth ?? rawCfg.span ?? 7, 5);
    const h = clamp(Math.round(rawCfg.portalHeight ?? rawCfg.wallHeight ?? 8), 6, 16);
    // Wide sweeping kasagi beam extends 3 blocks beyond each pillar
    return [span + 6, h + 3, 5];
  }
  return [7, 7, 7];
}

// ---------------------------------------------------------------- 1. Sweeping Concave Curved-Eave East Asian Roof
// Supports 'irimoya' (hip-and-gable), 'pagoda' (4-sided curved pyramid with dramatic upturned flying corners),
// and 'gable' (concave kirizuma gable roof). Always seats flush on walls via dougong bracket clusters.
export function buildEastAsianRoof(rawCfg = {}) {
  const pal = eastAsianFramePalette(rawCfg.paletteId);
  const style = rawCfg.roofStyle || 'irimoya'; // 'irimoya' | 'pagoda' | 'gable'
  const wallSpan = oddInt(rawCfg.wallSpan ?? rawCfg.span ?? 11, 5);
  const wallLen = oddInt(rawCfg.wallLen ?? rawCfg.length ?? 15, 5);
  const eave = clamp(Math.round(rawCfg.eaveOverhang ?? 3), 2, 5);
  const rise = clamp(Math.round(rawCfg.rise ?? 7), 3, 18);
  const sorin = !!rawCfg.sorin;
  const sorinH = sorin ? Math.max(4, Math.round(rawCfg.sorinHeight ?? 6)) : 0;
  const lanterns = rawCfg.lanterns !== false;
  const gableEnds = rawCfg.gableEnds || 'both'; // 'both' | 'front' | 'back' | 'none'

  const [W, H, D] = eastAsianFrameSize(rawCfg);
  const stamp = newStamp(rawCfg.name || `Japanese ${style} roof`, [W, H, D]);
  const b = stamp.blocks;
  const set = (x, y, z, st, overwrite = true) => {
    const xi = Math.round(x), yi = Math.round(y), zi = Math.round(z);
    if (xi < 0 || yi < 0 || zi < 0 || xi >= W || yi >= H || zi >= D) return;
    const k = key(xi, yi, zi);
    if (!overwrite && b[k] !== undefined) return;
    b[k] = st;
  };

  const cx = (W - 1) / 2;
  const cz = (D - 1) / 2;
  const halfW = (W - 1) / 2;
  const halfD = (D - 1) / 2;
  const wallHalfW = (wallSpan - 1) / 2;
  const wallHalfD = (wallLen - 1) / 2;

  // Concave East Asian slope curve: steeply drops near ridge, flattens toward eaves!
  // t in [0, 1] where 0 = ridge/apex, 1 = eave tip. Returns height in [0, rise].
  const curveExp = style === 'pagoda' ? 1.85 : 1.72;
  const baseY = 2; // y=0..1 reserved for dougong bracket clusters under the overhanging eaves

  // For irimoya, upper gable sits back from the hip ends so both the front/back lower hip skirt
  // AND the crisp triangular upper plaster gable are unmistakably visible!
  const hipInset = style === 'irimoya'
    ? Math.max(eave + 1, Math.min(Math.floor(halfD * 0.42), eave + 3))
    : 0;
  const gableHalfZ = Math.max(1, halfD - hipInset);

  // Compute exact continuous roof surface height ySurf(x, z) for every (x, z) column
  const surfY = new Float32Array(W * D);
  const surfActive = new Uint8Array(W * D);
  const cornerCurl = style === 'pagoda' ? 1.85 : 1.35;

  for (let z = 0; z < D; z++) {
    for (let x = 0; x < W; x++) {
      const dx = Math.abs(x - cx);
      const dz = Math.abs(z - cz);
      const nx = dx / Math.max(1, halfW);
      const nz = dz / Math.max(1, halfD);

      let u = 0;
      let isCornerFlare = false;
      if (style === 'pagoda') {
        u = Math.max(nx, nz);
        isCornerFlare = nx > 0.62 && nz > 0.62;
      } else if (style === 'gable') {
        u = nx;
        isCornerFlare = nx > 0.72 && nz > 0.76;
      } else {
        // Irimoya (hip-and-gable): straight ridge along Z for |z-cz| <= gableHalfZ, hipped beyond!
        const hipDz = Math.max(0, dz - gableHalfZ);
        const hipU = hipInset > 0 ? hipDz / hipInset : 0;
        // Upper 55% of height is gabled across Z, lower skirt wraps as a 4-sided hip!
        const gableU = nx;
        const skirtBlend = clamp(hipU, 0, 1);
        u = Math.max(gableU, skirtBlend * 0.56 + 0.44 * Math.min(1, hipU));
        if (dz <= gableHalfZ) u = gableU;
        else u = Math.max(gableU, 0.38 + 0.62 * hipU);
        isCornerFlare = nx > 0.66 && nz > 0.66;
      }
      u = clamp(u, 0, 1);

      // Concave swoop + upward upturned flying-corner lift (sori)!
      let h = rise * Math.pow(1 - u, curveExp);
      if (isCornerFlare) {
        const cornerFactor = Math.pow(Math.min(nx, nz), 2.4);
        h += cornerCurl * cornerFactor * (0.4 + 0.6 * u);
      }
      // Subtle upturned ridge ends (chiwen / shachihoko upward sweep on gable/irimoya ridge)
      if (style !== 'pagoda' && dx <= 1.2 && dz >= gableHalfZ - 1.5 && dz <= gableHalfZ + 0.6) {
        const endT = clamp((dz - (gableHalfZ - 1.5)) / 2.1, 0, 1);
        h += 1.25 * endT * endT;
      }

      const idx = z * W + x;
      surfY[idx] = baseY + h;
      surfActive[idx] = 1;
    }
  }

  // Pass 1: Place sculpted concave tile shell (stairs + slabs + full tiles) and contrasting dark cedar ceiling soffit
  for (let z = 0; z < D; z++) {
    for (let x = 0; x < W; x++) {
      const idx = z * W + x;
      if (!surfActive[idx]) continue;
      const sy = surfY[idx];
      const yi = Math.floor(sy);
      const frac = sy - yi;
      const dx = Math.abs(x - cx);
      const dz = Math.abs(z - cz);
      const onOuterEdge = x === 0 || x === W - 1 || z === 0 || z === D - 1;
      const onCornerTip = (x <= 1 || x >= W - 2) && (z <= 1 || z >= D - 2);

      // Determine steepest uphill neighbor to orient roof tile stairs cleanly!
      const hL = x > 0 ? surfY[idx - 1] : sy - 0.5;
      const hR = x < W - 1 ? surfY[idx + 1] : sy - 0.5;
      const hN = z > 0 ? surfY[idx - W] : sy - 0.5;
      const hS = z < D - 1 ? surfY[idx + W] : sy - 0.5;
      const gx = hR - hL;
      const gz = hS - hN;
      const slope = Math.hypot(gx, gz);

      // Solid contrasting wood soffit directly beneath the roof shell (only where overhanging or inside)
      if (yi >= baseY && !onOuterEdge) {
        set(x, yi - 1, z, mc(pal.beamPlanks));
      }

      // Main tile surface block
      if (onCornerTip) {
        // Dramatic upturned flying eave corner tip!
        set(x, yi, z, mc(pal.ridgeBlock));
        if ((x === 0 || x === W - 1) && (z === 0 || z === D - 1)) {
          set(x, yi + 1, z, slab(pal.ridgeSlab, 'bottom'));
        }
      } else if (style !== 'pagoda' && dx < 0.6 && dz <= gableHalfZ + 0.5) {
        // Ornate main roof ridge beam running along the spine!
        set(x, yi, z, mc(pal.ridgeBlock));
        set(x, yi + 1, z, slab(pal.ridgeSlab, 'bottom'));
        // Upturned ornamental shachihoko / dragon-tail finials at ridge ends!
        if (Math.abs(dz - gableHalfZ) <= 0.6) {
          set(x, yi + 1, z, mc(pal.finialBlock));
          set(x, yi + 2, z, slab(pal.finialSlab, 'bottom'));
        }
      } else if (style === 'pagoda' && dx < 0.6 && dz < 0.6) {
        // Pagoda apex crown
        set(x, yi, z, mc(pal.ridgeBlock));
        set(x, yi + 1, z, mc(pal.finialBlock));
      } else if (onOuterEdge) {
        // Crisp upturned eave lip with alternating dark tile slab & stair fascia
        const faceDir = x === 0 ? 'east' : x === W - 1 ? 'west' : z === 0 ? 'south' : 'north';
        set(x, yi, z, frac >= 0.45 ? stair(pal.roofStairs, faceDir, 'bottom') : slab(pal.roofSlab, 'top'));
      } else if (slope >= 0.55 && frac >= 0.25 && frac <= 0.85) {
        const upDir = Math.abs(gx) >= Math.abs(gz)
          ? (gx >= 0 ? 'east' : 'west')
          : (gz >= 0 ? 'south' : 'north');
        set(x, yi, z, stair(pal.roofStairs, upDir, 'bottom'));
      } else if (frac < 0.35) {
        set(x, yi, z, slab(pal.roofSlab, 'bottom'));
        set(x, yi - 1, z, mc(pal.roofBlock));
      } else {
        set(x, yi, z, mc(pal.roofBlock));
      }

      // Seal any vertical step gaps between steep adjacent tile columns so roof has ZERO daylight holes!
      const minNb = Math.floor(Math.min(
        x > 0 ? surfY[idx - 1] : sy,
        x < W - 1 ? surfY[idx + 1] : sy,
        z > 0 ? surfY[idx - W] : sy,
        z < D - 1 ? surfY[idx + W] : sy,
      ));
      for (let fy = minNb; fy < yi; fy++) {
        if (fy >= baseY) set(x, fy, z, mc(pal.roofBlock), false);
      }
    }
  }

  // Pass 2: Close upper gable tympanum walls solidly (for irimoya & gable roofs!) so ZERO open gaps exist under the arch!
  if (style !== 'pagoda' && gableEnds !== 'none') {
    const gableZs = [];
    if (style === 'irimoya') {
      if (gableEnds === 'both' || gableEnds === 'back') gableZs.push(Math.round(cz - gableHalfZ));
      if (gableEnds === 'both' || gableEnds === 'front') gableZs.push(Math.round(cz + gableHalfZ));
    } else {
      if (gableEnds === 'both' || gableEnds === 'back') gableZs.push(Math.round(cz - wallHalfD));
      if (gableEnds === 'both' || gableEnds === 'front') gableZs.push(Math.round(cz + wallHalfD));
    }
    const gHalfX = style === 'irimoya' ? Math.max(2, Math.floor(wallHalfW * 0.72)) : wallHalfW;
    for (const gz of gableZs) {
      if (gz < 1 || gz >= D - 1) continue;
      for (let x = Math.round(cx - gHalfX); x <= Math.round(cx + gHalfX); x++) {
        const idx = gz * W + x;
        const topY = Math.floor(surfY[idx]) - 1;
        const botY = style === 'irimoya' ? Math.max(baseY, Math.floor(surfY[gz * W + Math.round(cx - gHalfX)]) - 1) : baseY;
        const dx = Math.abs(x - cx);
        for (let y = botY; y <= topY; y++) {
          // Decorative timber king-post & collar-beam inset inside the crisp white plaster gable!
          const isTimber = dx < 0.6 || y === botY || (y === Math.floor((botY + topY) / 2) && dx <= gHalfX - 1);
          set(x, y, gz, isTimber ? mc(pal.pillarPlanks) : mc(pal.plasterBlock));
        }
      }
    }
  }

  // Pass 3: Authentic Dougong (tiered overhanging eave bracket clusters!) seated along the wall perimeter at y=0..1
  const baySp = 4;
  const xMinW = Math.round(cx - wallHalfW);
  const xMaxW = Math.round(cx + wallHalfW);
  const zMinW = Math.round(cz - wallHalfD);
  const zMaxW = Math.round(cz + wallHalfD);

  const placeDougong = (wx, wz, outDx, outDz) => {
    const toward = outDx > 0 ? 'west' : outDx < 0 ? 'east' : outDz > 0 ? 'north' : 'south';
    // Base tie-beam block on wall top + projecting upside-down crimson bracket stairs!
    set(wx, 0, wz, mc(pal.pillarPlanks));
    set(wx, 1, wz, mc(pal.beamPlanks));
    set(wx + outDx, 0, wz + outDz, stair(pal.pillarStairs, toward, 'top'));
    set(wx + outDx, 1, wz + outDz, mc(pal.pillarPlanks));
    if (eave >= 3) {
      set(wx + outDx * 2, 1, wz + outDz * 2, stair(pal.beamStairs, toward, 'top'));
    }
  };

  for (let x = xMinW; x <= xMaxW; x++) {
    const onBay = x === xMinW || x === xMaxW || ((x - xMinW) % baySp === 0);
    // Continuous timber wall-plate collar beam wrapping the wall top
    set(x, 1, zMinW, logAxis(pal.beamLog, 'x'), false);
    set(x, 1, zMaxW, logAxis(pal.beamLog, 'x'), false);
    if (onBay) {
      placeDougong(x, zMinW, 0, -1);
      placeDougong(x, zMaxW, 0, 1);
    }
  }
  for (let z = zMinW; z <= zMaxW; z++) {
    const onBay = z === zMinW || z === zMaxW || ((z - zMinW) % baySp === 0);
    set(xMinW, 1, z, logAxis(pal.beamLog, 'z'), false);
    set(xMaxW, 1, z, logAxis(pal.beamLog, 'z'), false);
    if (onBay) {
      placeDougong(xMinW, z, -1, 0);
      placeDougong(xMaxW, z, 1, 0);
    }
  }

  // Pass 4: Hanging warm paper-style lanterns suspended beneath all 4 flying roof corners!
  if (lanterns) {
    const cornerCoords = [
      [1, 1],
      [W - 2, 1],
      [1, D - 2],
      [W - 2, D - 2],
    ];
    for (const [lx, lz] of cornerCoords) {
      const ly = Math.floor(surfY[lz * W + lx]);
      if (ly >= 2) {
        set(lx, ly - 1, lz, mc(pal.chain));
        set(lx, ly - 2, lz, mc(pal.lantern, 'hanging=true'));
      }
    }
  }

  // Pass 5: Optional gilded Sorin pagoda spire finial crowning top pagoda roofs!
  if (sorin) {
    const apexIdx = Math.round(cz) * W + Math.round(cx);
    const startY = Math.floor(surfY[apexIdx]) + 1;
    const ix = Math.round(cx), iz = Math.round(cz);
    set(ix, startY, iz, mc(pal.finialBlock));
    for (let k = 1; k < sorinH; k++) {
      const st = k === sorinH - 1 ? mc(pal.iron) : (k % 2 === 1 ? mc(pal.ridgeWall) : mc(pal.finialBlock));
      set(ix, startY + k, iz, st);
    }
  }

  autoConnectEastAsianStamp(b);
  return stamp;
}

// ---------------------------------------------------------------- 2. East Asian Timber Post-and-Beam Facade, Shoji & Engawa Veranda
export function buildEastAsianFacade(rawCfg = {}) {
  const pal = eastAsianFramePalette(rawCfg.paletteId);
  const bw = oddInt(rawCfg.span ?? 11, 5);
  const bl = oddInt(rawCfg.length ?? 15, 5);
  const bh = Math.max(4, Math.round(rawCfg.wallHeight ?? 7));
  const veranda = !!rawCfg.veranda;
  const pad = veranda ? 3 : 1;
  const baySp = clamp(Math.round(rawCfg.baySpacing ?? 4), 3, 6);
  const sides = { front: true, back: true, left: true, right: true, ...(rawCfg.sides || {}) };
  const skipCenterFront = !!rawCfg.skipCenterFront;
  const skipCenterBack = !!rawCfg.skipCenterBack;
  const skipCenterLeft = !!rawCfg.skipCenterLeft;
  const skipCenterRight = !!rawCfg.skipCenterRight;
  const skipRanges = rawCfg.skipRanges || {};
  const inSkipRange = (sideKey, offset) => {
    const list = skipRanges[sideKey];
    if (!Array.isArray(list)) return false;
    for (const r of list) {
      if (Array.isArray(r) && offset >= r[0] && offset <= r[1]) return true;
    }
    return false;
  };
  const ishigakiPlinth = !!rawCfg.plinth;

  const [W, H, D] = eastAsianFrameSize(rawCfg);
  const stamp = newStamp(rawCfg.name || 'Japanese timber facade', [W, H, D]);
  const b = stamp.blocks;
  const set = (x, y, z, st, overwrite = true) => {
    const xi = Math.round(x), yi = Math.round(y), zi = Math.round(z);
    if (xi < 0 || yi < 0 || zi < 0 || xi >= W || yi >= H || zi >= D) return;
    const k = key(xi, yi, zi);
    if (!overwrite && b[k] !== undefined) return;
    b[k] = st;
  };

  const x0 = pad, x1 = pad + bw - 1;
  const z0 = pad, z1 = pad + bl - 1;
  const cx = Math.floor(W / 2);
  const cz = Math.floor(D / 2);

  // 1. Optional Wrap-Around Wooden Engawa Veranda Deck with Crimson Railings!
  if (veranda) {
    const vx0 = x0 - 2, vx1 = x1 + 2;
    const vz0 = z0 - 2, vz1 = z1 + 2;
    const hasExplicitSkip = skipCenterFront || skipCenterBack || skipCenterLeft || skipCenterRight;
    for (let x = vx0; x <= vx1; x++) {
      for (let z = vz0; z <= vz1; z++) {
        const insideBuilding = x >= x0 && x <= x1 && z >= z0 && z <= z1;
        if (insideBuilding) continue;
        // Skip veranda deck/railings inside side-join skipRanges so adjoining wings connect seamlessly
        if ((z > z1 && inSkipRange('front', x - cx)) || (z < z0 && inSkipRange('back', x - cx))
          || (x < x0 && inSkipRange('left', z - cz)) || (x > x1 && inSkipRange('right', z - cz))) continue;
        // Raised stone footing + timber veranda plank deck
        set(x, 0, z, mc(pal.beamPlanks));
        const onRim = x === vx0 || x === vx1 || z === vz0 || z === vz1;
        const onCorner = (x === vx0 || x === vx1) && (z === vz0 || z === vz1);
        const frontStepGap = (skipCenterFront || !hasExplicitSkip) && z === vz1 && Math.abs(x - cx) <= 1;
        const backStepGap = skipCenterBack && z === vz0 && Math.abs(x - cx) <= 1;
        const leftStepGap = skipCenterLeft && x === vx0 && Math.abs(z - cz) <= 1;
        const rightStepGap = skipCenterRight && x === vx1 && Math.abs(z - cz) <= 1;
        const anyGap = frontStepGap || backStepGap || leftStepGap || rightStepGap;
        if (onRim && !anyGap) {
          if (onCorner) {
            // Corner vermilion veranda posts + glowing lantern caps!
            set(x, 1, z, logAxis(pal.pillarLog, 'y'));
            set(x, 2, z, mc(pal.lantern));
          } else {
            set(x, 1, z, mc(pal.pillarFence));
          }
        }
        // Entry stone steps on every open doorway side
        if (frontStepGap) set(x, 0, z + 1, stair(pal.stoneStairs, 'north', 'bottom'));
        if (backStepGap) set(x, 0, z - 1, stair(pal.stoneStairs, 'south', 'bottom'));
        if (leftStepGap) set(x - 1, 0, z, stair(pal.stoneStairs, 'east', 'bottom'));
        if (rightStepGap) set(x + 1, 0, z, stair(pal.stoneStairs, 'west', 'bottom'));
      }
    }
  } else if (ishigakiPlinth) {
    // Sloped stone foundation skirt wrapping wall perimeter (skip doorway openings)
    for (let x = x0 - 1; x <= x1 + 1; x++) {
      if (!(skipCenterFront && Math.abs(x - cx) <= 2) && !inSkipRange('front', x - cx)) set(x, 0, z1 + 1, stair(pal.stoneStairs, 'north', 'bottom'));
      if (!(skipCenterBack && Math.abs(x - cx) <= 2) && !inSkipRange('back', x - cx)) set(x, 0, z0 - 1, stair(pal.stoneStairs, 'south', 'bottom'));
    }
    for (let z = z0; z <= z1; z++) {
      if (!(skipCenterLeft && Math.abs(z - cz) <= 2) && !inSkipRange('left', z - cz)) set(x0 - 1, 0, z, stair(pal.stoneStairs, 'east', 'bottom'));
      if (!(skipCenterRight && Math.abs(z - cz) <= 2) && !inSkipRange('right', z - cz)) set(x1 + 1, 0, z, stair(pal.stoneStairs, 'west', 'bottom'));
    }
  }

  // 2. Exposed Post-and-Beam Timber Columns + Horizontal Nageshi Crossbeams + Recessed Shoji Lattice Screens!
  const drawWallRun = (sideKey, isZWall, fixedCoord, start, end, outStep, skipCenter) => {
    const len = end - start;
    const bays = Math.max(1, Math.round(len / baySp));
    const pillarCoords = [];
    for (let i = 0; i <= bays; i++) pillarCoords.push(Math.round(start + (len * i) / bays));
    const pillarSet = new Set(pillarCoords);
    const midCoord = Math.round((start + end) / 2);
    const logDir = isZWall ? 'x' : 'z';

    for (let u = start; u <= end; u++) {
      const wx = isZWall ? u : fixedCoord;
      const wz = isZWall ? fixedCoord : u;
      const ox = isZWall ? u : fixedCoord + outStep;
      const oz = isZWall ? fixedCoord + outStep : u;
      const inCenterSkip = (skipCenter && Math.abs(u - midCoord) <= 2) || inSkipRange(sideKey, u - midCoord);

      // Top horizontal tie-beam (nageshi) & bottom sill beam along entire facade
      set(wx, bh - 1, wz, logAxis(pal.pillarLog, logDir));
      if (!inCenterSkip) set(wx, 0, wz, mc(pal.stoneBlock));

      if (pillarSet.has(u) && !inCenterSkip) {
        // Bold vertical vermilion/cedar structural pillar!
        for (let y = 0; y < bh; y++) set(wx, y, wz, logAxis(pal.pillarLog, 'y'));
        // Projecting timber corbel bracket at column top
        const toward = isZWall ? (outStep > 0 ? 'north' : 'south') : (outStep > 0 ? 'west' : 'east');
        set(ox, bh - 1, oz, stair(pal.pillarStairs, toward, 'top'));
      } else if (!inCenterSkip && bh >= 5) {
        // Mid-height timber crossbeam + recessed shoji paper-lattice window!
        const winBot = 2;
        const winTop = bh - 2;
        if (winTop >= winBot) {
          // Check if centered inside a bay (away from pillar neighbors)
          const nearPillar = pillarSet.has(u - 1) && pillarSet.has(u + 1);
          if (!nearPillar) {
            set(wx, 1, wz, mc(pal.beamPlanks));
            for (let y = winBot; y <= winTop; y++) {
              set(wx, y, wz, mc(pal.shojiPane));
            }
          }
        }
      }
    }
  };

  if (sides.front) drawWallRun('front', true, z1, x0, x1, 1, skipCenterFront);
  if (sides.back) drawWallRun('back', true, z0, x0, x1, -1, skipCenterBack);
  if (sides.left) drawWallRun('left', false, x0, z0, z1, -1, skipCenterLeft);
  if (sides.right) drawWallRun('right', false, x1, z0, z1, 1, skipCenterRight);

  autoConnectEastAsianStamp(b);
  return stamp;
}

// ---------------------------------------------------------------- 3. Authentic Curved-Lintel Ceremonial Torii / Pailou Gate
export function buildEastAsianTorii(rawCfg = {}) {
  const pal = eastAsianFramePalette(rawCfg.paletteId);
  const span = oddInt(rawCfg.portalWidth ?? rawCfg.span ?? 7, 5);
  const h = clamp(Math.round(rawCfg.portalHeight ?? rawCfg.wallHeight ?? 8), 6, 16);
  const [W, H, D] = eastAsianFrameSize(rawCfg);
  const stamp = newStamp(rawCfg.name || 'Japanese Torii Gate', [W, H, D]);
  const b = stamp.blocks;
  const set = (x, y, z, st) => {
    const xi = Math.round(x), yi = Math.round(y), zi = Math.round(z);
    if (xi < 0 || yi < 0 || zi < 0 || xi >= W || yi >= H || zi >= D) return;
    b[key(xi, yi, zi)] = st;
  };

  const cx = Math.floor(W / 2);
  const cz = Math.floor(D / 2);
  const halfSpan = Math.floor(span / 2);
  const lx = cx - halfSpan;
  const rx = cx + halfSpan;
  const nukiY = h - 3;
  const kasagiY = h - 1;

  // 1. Twin vermilion pillars rising from dark stone kamebara pedestals
  for (const px of [lx, rx]) {
    set(px, 0, cz, mc(pal.stoneDark));
    set(px, 0, cz - 1, stair(pal.stoneStairs, 'south', 'bottom'));
    set(px, 0, cz + 1, stair(pal.stoneStairs, 'north', 'bottom'));
    set(px - 1, 0, cz, stair(pal.stoneStairs, 'east', 'bottom'));
    set(px + 1, 0, cz, stair(pal.stoneStairs, 'west', 'bottom'));
    set(px, 1, cz, mc(pal.stoneDark));
    for (let y = 2; y <= kasagiY; y++) {
      set(px, y, cz, logAxis(pal.pillarLog, 'y'));
    }
    // Secondary support struts (ryobu-torii style flanking posts on tall gates)
    if (h >= 9) {
      for (const dz of [-1, 1]) {
        set(px, 1, cz + dz, mc(pal.pillarFence));
        set(px, 2, cz + dz, mc(pal.pillarFence));
        set(px, 3, cz + dz, slab(pal.roofSlab, 'bottom'));
      }
    }
  }

  // 2. Lower nuki horizontal tie-beam protruding past both pillars + central gakuzuka nameplate
  for (let x = lx - 2; x <= rx + 2; x++) {
    set(x, nukiY, cz, logAxis(pal.pillarLog, 'x'));
  }
  set(cx, nukiY + 1, cz, mc(pal.finialBlock));
  set(cx, nukiY, cz + 1, mc(pal.beamTrapdoor, 'facing=south,half=top,open=true'));
  set(cx, nukiY, cz - 1, mc(pal.beamTrapdoor, 'facing=north,half=top,open=true'));

  // 3. Sweeping upturned curved kasagi top lintel + dark ceramic tile coping cap!
  for (let x = lx - 3; x <= rx + 3; x++) {
    const beyond = Math.max(0, Math.abs(x - cx) - halfSpan);
    const lift = beyond >= 3 ? 2 : beyond >= 2 ? 1 : 0;
    const yBeam = kasagiY + Math.min(1, lift);
    set(x, yBeam, cz, logAxis(pal.pillarLog, 'x'));
    // Dark ceramic roof tile cap running along the top of the curved lintel
    set(x, yBeam + 1, cz, beyond >= 3 ? slab(pal.roofSlab, 'bottom') : mc(pal.roofBlock));
    if (beyond <= 2) {
      set(x, yBeam + 1, cz - 1, stair(pal.roofStairs, 'south', 'bottom'));
      set(x, yBeam + 1, cz + 1, stair(pal.roofStairs, 'north', 'bottom'));
    }
  }

  // Hanging ceremonial lanterns beneath both outer lintel tips!
  set(lx - 2, nukiY - 1, cz, mc(pal.lantern, 'hanging=true'));
  set(rx + 2, nukiY - 1, cz, mc(pal.lantern, 'hanging=true'));

  autoConnectEastAsianStamp(b);
  return stamp;
}
