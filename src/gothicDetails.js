// Parametric block-exact Gothic architecture engine:
//  - kind: 'roof'          -> interior timber/fence trusses, stone ribs, lanterns + exterior gable bargeboards, crockets, ridge cresting & flying/stepped buttresses
//  - kind: 'wall_volume'   -> multi-layer 3D wall relief: stepped plinths, corner quoins, rhythmic pilasters, molded stringcourses, recessed stained-glass lancets, machicolations & gargoyles
//  - kind: 'portal'        -> 4 deeply recessed Gothic arch doorways (cathedral_triple w/ triforium, pointed_gable, manor_porch, portcullis)
//  - kind: 'rose_window'   -> 3-block-deep circular stained-glass rose window with radial stone/iron tracery
//  - kind: 'tower_details' -> bell-tower corner buttresses, belfry louvre arches, stringcourses, corner pinnacles & gargoyles
// Pure JS (no Three.js) so it works in the browser, Web Worker, and Node tests.

import { vaultProfile } from './voxelizer.js';
import { newStamp, key } from './stampData.js';
import { buildFortifiedWall, fortifiedWallSize } from './fortifiedWalls.js';
import { buildEastAsianRoof, buildEastAsianFacade, buildEastAsianTorii, eastAsianFrameSize } from './eastAsianDetails.js';
import { buildEastAsianWall, eastAsianWallSize } from './eastAsianWalls.js';

export const GOTHIC_FRAME_PALETTES = {
  'dark-gothic': {
    trimBlock: 'polished_blackstone_bricks',
    crackedTrim: 'cracked_polished_blackstone_bricks',
    trimStairs: 'polished_blackstone_brick_stairs',
    trimSlab: 'polished_blackstone_brick_slab',
    trimWall: 'polished_blackstone_brick_wall',
    chiseled: 'chiseled_deepslate',
    buttressBlock: 'deepslate_bricks',
    quoinAlt: 'tuff_bricks',
    plinthMix: ['polished_blackstone_bricks', 'blackstone', 'cobbled_deepslate', 'cracked_polished_blackstone_bricks'],
    buttressStairs: 'deepslate_brick_stairs',
    buttressSlab: 'deepslate_brick_slab',
    buttressWall: 'deepslate_brick_wall',
    beamLog: 'stripped_dark_oak_log',
    beamPlanks: 'dark_oak_planks',
    beamStairs: 'dark_oak_stairs',
    beamSlab: 'dark_oak_slab',
    beamFence: 'dark_oak_fence',
    beamTrapdoor: 'dark_oak_trapdoor',
    glassPrimary: 'purple_stained_glass',
    glassAccent: 'blue_stained_glass',
    glassCenter: 'yellow_stained_glass',
    panePrimary: 'purple_stained_glass_pane',
    paneLead: 'gray_stained_glass_pane',
    iron: 'iron_bars',
    chain: 'chain',
    lantern: 'lantern',
  },
  'blackstone-blood': {
    trimBlock: 'blackstone',
    crackedTrim: 'cracked_polished_blackstone_bricks',
    trimStairs: 'blackstone_stairs',
    trimSlab: 'blackstone_slab',
    trimWall: 'blackstone_wall',
    chiseled: 'chiseled_polished_blackstone',
    buttressBlock: 'polished_blackstone_bricks',
    quoinAlt: 'deepslate_bricks',
    plinthMix: ['blackstone', 'polished_blackstone', 'smooth_basalt', 'cracked_polished_blackstone_bricks'],
    buttressStairs: 'polished_blackstone_brick_stairs',
    buttressSlab: 'polished_blackstone_brick_slab',
    buttressWall: 'polished_blackstone_brick_wall',
    beamLog: 'nether_bricks',
    beamPlanks: 'nether_bricks',
    beamStairs: 'nether_brick_stairs',
    beamSlab: 'nether_brick_slab',
    beamFence: 'nether_brick_fence',
    beamTrapdoor: 'crimson_trapdoor',
    glassPrimary: 'red_stained_glass',
    glassAccent: 'black_stained_glass',
    glassCenter: 'orange_stained_glass',
    panePrimary: 'red_stained_glass_pane',
    paneLead: 'black_stained_glass_pane',
    iron: 'iron_bars',
    chain: 'chain',
    lantern: 'soul_lantern',
  },
  'arcane-weathered': {
    trimBlock: 'polished_deepslate',
    crackedTrim: 'cracked_deepslate_bricks',
    trimStairs: 'polished_deepslate_stairs',
    trimSlab: 'polished_deepslate_slab',
    trimWall: 'polished_deepslate_wall',
    chiseled: 'chiseled_tuff_bricks',
    buttressBlock: 'cobbled_deepslate',
    quoinAlt: 'tuff_bricks',
    plinthMix: ['cobbled_deepslate', 'mossy_cobblestone', 'polished_deepslate', 'mossy_stone_bricks'],
    buttressStairs: 'cobbled_deepslate_stairs',
    buttressSlab: 'cobbled_deepslate_slab',
    buttressWall: 'cobbled_deepslate_wall',
    beamLog: 'stripped_spruce_log',
    beamPlanks: 'spruce_planks',
    beamStairs: 'spruce_stairs',
    beamSlab: 'spruce_slab',
    beamFence: 'spruce_fence',
    beamTrapdoor: 'spruce_trapdoor',
    glassPrimary: 'cyan_stained_glass',
    glassAccent: 'light_blue_stained_glass',
    glassCenter: 'magenta_stained_glass',
    panePrimary: 'cyan_stained_glass_pane',
    paneLead: 'gray_stained_glass_pane',
    iron: 'iron_bars',
    chain: 'chain',
    lantern: 'soul_lantern',
  },
  'classic-cathedral': {
    trimBlock: 'cobbled_deepslate',
    crackedTrim: 'cracked_deepslate_bricks',
    trimStairs: 'cobbled_deepslate_stairs',
    trimSlab: 'cobbled_deepslate_slab',
    trimWall: 'cobbled_deepslate_wall',
    chiseled: 'chiseled_stone_bricks',
    buttressBlock: 'stone_bricks',
    quoinAlt: 'polished_andesite',
    plinthMix: ['cobbled_deepslate', 'tuff_bricks', 'mossy_cobblestone', 'mossy_stone_bricks'],
    buttressStairs: 'stone_brick_stairs',
    buttressSlab: 'stone_brick_slab',
    buttressWall: 'stone_brick_wall',
    beamLog: 'stripped_spruce_log',
    beamPlanks: 'spruce_planks',
    beamStairs: 'spruce_stairs',
    beamSlab: 'spruce_slab',
    beamFence: 'spruce_fence',
    beamTrapdoor: 'spruce_trapdoor',
    glassPrimary: 'blue_stained_glass',
    glassAccent: 'red_stained_glass',
    glassCenter: 'yellow_stained_glass',
    panePrimary: 'light_blue_stained_glass_pane',
    paneLead: 'gray_stained_glass_pane',
    iron: 'iron_bars',
    chain: 'chain',
    lantern: 'lantern',
  },
  'pale-limestone': {
    trimBlock: 'polished_andesite',
    crackedTrim: 'cracked_stone_bricks',
    trimStairs: 'polished_andesite_stairs',
    trimSlab: 'polished_andesite_slab',
    trimWall: 'andesite_wall',
    chiseled: 'chiseled_stone_bricks',
    buttressBlock: 'stone_bricks',
    quoinAlt: 'polished_diorite',
    plinthMix: ['tuff_bricks', 'stone_bricks', 'andesite', 'polished_andesite'],
    buttressStairs: 'stone_brick_stairs',
    buttressSlab: 'stone_brick_slab',
    buttressWall: 'stone_brick_wall',
    beamLog: 'stripped_spruce_log',
    beamPlanks: 'spruce_planks',
    beamStairs: 'spruce_stairs',
    beamSlab: 'spruce_slab',
    beamFence: 'spruce_fence',
    beamTrapdoor: 'spruce_trapdoor',
    glassPrimary: 'light_blue_stained_glass',
    glassAccent: 'yellow_stained_glass',
    glassCenter: 'white_stained_glass',
    panePrimary: 'light_blue_stained_glass_pane',
    paneLead: 'white_stained_glass_pane',
    iron: 'iron_bars',
    chain: 'chain',
    lantern: 'lantern',
  },
  'warm-abbey': {
    trimBlock: 'stone_bricks',
    crackedTrim: 'cracked_stone_bricks',
    trimStairs: 'stone_brick_stairs',
    trimSlab: 'stone_brick_slab',
    trimWall: 'stone_brick_wall',
    chiseled: 'chiseled_stone_bricks',
    buttressBlock: 'mud_bricks',
    quoinAlt: 'polished_granite',
    plinthMix: ['cobbled_deepslate', 'deepslate_bricks', 'mud_bricks', 'granite'],
    buttressStairs: 'mud_brick_stairs',
    buttressSlab: 'mud_brick_slab',
    buttressWall: 'mud_brick_wall',
    beamLog: 'stripped_dark_oak_log',
    beamPlanks: 'dark_oak_planks',
    beamStairs: 'dark_oak_stairs',
    beamSlab: 'dark_oak_slab',
    beamFence: 'dark_oak_fence',
    beamTrapdoor: 'dark_oak_trapdoor',
    glassPrimary: 'orange_stained_glass',
    glassAccent: 'red_stained_glass',
    glassCenter: 'yellow_stained_glass',
    panePrimary: 'yellow_stained_glass_pane',
    paneLead: 'gray_stained_glass_pane',
    iron: 'iron_bars',
    chain: 'chain',
    lantern: 'lantern',
  },
};

export function gothicFramePalette(paletteId = 'dark-gothic') {
  return GOTHIC_FRAME_PALETTES[paletteId] || GOTHIC_FRAME_PALETTES['dark-gothic'];
}

export function defaultGothicFrame(over = {}) {
  return {
    kind: 'roof',          // 'roof' | 'wall_volume' | 'portal' | 'rose_window' | 'tower_details'
    name: 'Gothic framing & buttresses',
    span: 15,
    rise: 12,
    length: 25,
    wallHeight: 10,
    wallSpan: 13,
    thickness: 2,
    point: 1.15,
    flatten: 0,
    baySpacing: 6,
    paletteId: 'dark-gothic',
    interiorBeams: true,
    interiorRibs: true,
    exteriorTrim: true,
    gableEnds: 'both',    // 'both' | 'front' | 'back' | 'none'
    gableWalls: true,     // solid masonry tympanum walls closing active gable ends flush with walls below
    buttresses: 'flying', // 'flying' | 'stepped' | 'none'
    buttressGap: 2,       // open-air gap between outer pier and wall (wider for cathedral aisles)
    buttressMinY: 0,      // minimum local Y for flying buttress arches/soffits (keeps side-aisle interiors clear)
    pilasterMinY: 0,      // minimum local Y for interior vertical pilasters (e.g. spring from arcade top)
    skipZRanges: null,    // optional [[minOff, maxOff], ...] along local Z to skip crossing bays/purlins/buttresses
    skipButtressZRanges: null, // optional [[minOff, maxOff], ...] along local Z to skip exterior buttresses only
    lanterns: true,
    // Wall volume options
    sides: null,          // { front, back, left, right } booleans (null = all 4)
    stories: 1,
    windowStyle: 'lancet', // 'lancet' | 'arrow_slit' | 'none'
    recessDepth: 2,       // 2 for thick walls (air outer + pane inner), 1 for thin walls
    plinth: true,
    machicolations: false,
    gargoyles: false,
    skipCenterFront: false,
    skipCenterBack: false,
    skipCenterLeft: false,
    skipCenterRight: false,
    skipRanges: null,     // optional { front?, back?, left?, right? } exclusion ranges along face center-offset
    // Tower options
    faceMinY: null,       // optional { front?, back?, left?, right? } minimum local Y for embedded tower faces
    // Portal options
    portalStyle: 'pointed_gable', // 'cathedral_triple' | 'pointed_gable' | 'manor_porch' | 'portcullis'
    portalWidth: 3,
    portalHeight: 5,
    triforium: false,
    // Rose window options
    diameter: 7,
    // Modular fortified wall options
    wallPlan: 'straight',
    parapetHeight: 4,
    seed: 4011,
    ...over,
  };
}

const AIR_ST = 'minecraft:air';
const mc = (id, props = '') => `minecraft:${id}${props ? `[${props}]` : ''}`;
const stair = (id, facing, half = 'bottom') => mc(id, `facing=${facing},half=${half},shape=straight`);
const slab = (id, type = 'bottom') => mc(id, `type=${type}`);
const logX = (id) => (id.endsWith('_log') || id.endsWith('_wood') || id.endsWith('_stem') ? mc(id, 'axis=x') : mc(id));
const oddInt = (v, min = 3) => { const n = Math.max(min, Math.round(v)); return n % 2 === 0 ? n + 1 : n; };

function isFence(st) { return /_fence(\[|$)/.test(st); }
function isWall(st) { return /_wall(\[|$)/.test(st); }
function isBarsOrPane(st) { return /(iron_bars|_pane)(\[|$)/.test(st); }
function isSolidConnectable(st) {
  if (!st || st === AIR_ST) return false;
  return !/(fence|wall|iron_bars|_pane|chain|lantern|trapdoor|slab)/.test(st);
}

// Auto-connect fences, stone walls, iron bars & stained glass panes to neighbors.
function autoConnectStamp(b) {
  const DIRS = [
    ['north', 0, -1],
    ['south', 0, 1],
    ['east', 1, 0],
    ['west', -1, 0],
  ];
  const entries = Object.entries(b);
  for (const [k, st] of entries) {
    if (st === AIR_ST) continue;
    const fence = isFence(st), wall = isWall(st), bar = isBarsOrPane(st);
    if (!fence && !wall && !bar) continue;
    const [x, y, z] = k.split(',').map(Number);
    const props = [];
    if (wall) props.push('up=true');
    const above = b[key(x, y + 1, z)];
    const hasAbove = !!(above && above !== AIR_ST);
    for (const [dir, dx, dz] of DIRS) {
      const nb = b[key(x + dx, y, z + dz)];
      if (!nb || nb === AIR_ST) continue;
      const connects =
        (fence && (isFence(nb) || isSolidConnectable(nb))) ||
        (wall && (isWall(nb) || isSolidConnectable(nb))) ||
        (bar && (isBarsOrPane(nb) || isSolidConnectable(nb)));
      if (connects) props.push(`${dir}=${wall ? (hasAbove ? 'tall' : 'low') : 'true'}`);
    }
    const baseId = st.split('[')[0];
    b[k] = props.length ? `${baseId}[${props.join(',')}]` : baseId;
  }
}

// Paste priority for exact stamps so portals and rose windows cleanly carve through walls & solid gable walls.
export function gothicStampPriority(shape) {
  if (!shape || shape.type !== 'gothic_frame') return 30;
  const k = shape.gothic?.kind || 'roof';
  if (k === 'wall_volume' || k === 'ea_facade') return 0;
  if (k === 'fortified_wall' || k === 'ea_wall') return 4;
  if (k === 'tower_details') return 5;
  if (k === 'roof' || k === 'ea_roof') return 10;
  if (k === 'portal' || k === 'ea_torii') return 20;
  if (k === 'rose_window') return 25;
  return 30;
}

export function gothicFrameSize(rawCfg = {}) {
  const cfg = defaultGothicFrame(rawCfg);
  const kind = cfg.kind || 'roof';

  if (kind === 'fortified_wall') {
    return fortifiedWallSize(cfg);
  }
  if (kind === 'ea_wall') {
    return eastAsianWallSize(cfg);
  }
  if (kind === 'ea_roof' || kind === 'ea_facade' || kind === 'ea_torii') {
    return eastAsianFrameSize(cfg);
  }
  if (kind === 'wall_volume') {
    const W = Math.max(5, Math.round(cfg.span)) + 2;
    const D = Math.max(5, Math.round(cfg.length)) + 2;
    const H = Math.max(4, Math.round(cfg.wallHeight)) + (cfg.machicolations ? 3 : 1);
    return [W, H, D];
  }
  if (kind === 'portal') {
    const style = cfg.portalStyle || 'pointed_gable';
    const pw = oddInt(cfg.portalWidth || 3, 3);
    const ph = Math.max(4, Math.round(cfg.portalHeight || 5));
    if (style === 'cathedral_triple') {
      const W = oddInt(Math.max(11, cfg.span || 15), 11);
      const H = Math.max(ph + 5, Math.round(cfg.wallHeight || ph + 6));
      return [W, H, 7];
    }
    if (style === 'manor_porch') return [oddInt(Math.max(7, pw + 4), 7), ph + 4, 7];
    if (style === 'portcullis') return [oddInt(Math.max(7, pw + 4), 7), ph + 5, 6];
    return [oddInt(Math.max(7, pw + 4), 7), ph + 5, 5];
  }
  if (kind === 'rose_window') {
    const diam = oddInt(Math.min(13, Math.max(5, cfg.diameter || 7)), 5);
    return [diam + 2, diam + 3, 5];
  }
  if (kind === 'tower_details') {
    const W = Math.max(5, Math.round(cfg.span)) + 2;
    const H = Math.max(7, Math.round(cfg.wallHeight)) + 4;
    return [W, H, W];
  }

  // Default: kind === 'roof' (flush along Z with the vaulted roof so gable trim & gable walls connect cleanly)
  const span = Math.max(5, Math.round(cfg.span));
  const rise = Math.max(4, Math.round(cfg.rise));
  const length = Math.max(4, Math.round(cfg.length));
  const wallH = Math.max(0, Math.round(cfg.wallHeight));
  const buttressMode = wallH >= 3 ? (cfg.buttresses || 'none') : 'none';
  const gap = Math.max(2, Math.min(10, Math.round(cfg.buttressGap || 2)));
  const padX = buttressMode === 'flying' ? gap + 3 : buttressMode === 'stepped' ? 3 : (cfg.exteriorTrim ? 1 : 0);
  return [span + padX * 2, wallH + rise + (cfg.exteriorTrim ? 4 : 1), length];
}

// ============================================================================
// 1. MULTI-LAYER EXTERIOR WALL VOLUME & RECESSED STAINED-GLASS LANCETS
// ============================================================================
function buildWallVolume(cfg, pal) {
  const [W, H, D] = gothicFrameSize(cfg);
  const wallH = Math.max(4, Math.round(cfg.wallHeight));
  const sides = { front: true, back: true, left: true, right: true, ...(cfg.sides || {}) };
  const baySpacing = Math.max(4, Math.min(10, Math.round(cfg.baySpacing || 5)));
  const stories = Math.max(1, Math.min(2, Math.round(cfg.stories || (wallH >= 9 ? 2 : 1))));
  const recess = Math.max(1, Math.min(2, Math.round(cfg.recessDepth ?? 2)));
  const winStyle = cfg.windowStyle || 'lancet';

  const stamp = newStamp(cfg.name || 'Gothic wall volume', [W, H, D]);
  const b = stamp.blocks;
  const set = (x, y, z, st, overwrite = true) => {
    const xi = Math.round(x), yi = Math.round(y), zi = Math.round(z);
    if (xi < 0 || yi < 0 || zi < 0 || xi >= W || yi >= H || zi >= D) return;
    const k = key(xi, yi, zi);
    if (!overwrite && b[k] !== undefined) return;
    b[k] = st;
  };

  const skipRanges = cfg.skipRanges || {};
  const normSkip = (list) => (Array.isArray(list) ? list : []).map((r) => (
    Array.isArray(r) ? { min: r[0], max: r[1] } : r
  ));
  const checkSkip = (u, y, faceLen, list) => {
    if (!list.length) return false;
    const uo = u - (faceLen - 1) / 2;
    for (const r of list) {
      if (uo >= r.min && uo <= r.max && (r.minY === undefined || y >= r.minY) && (r.maxY === undefined || y <= r.maxY)) {
        return true;
      }
    }
    return false;
  };
  const faceSkips = {
    front: normSkip(skipRanges.front),
    back: normSkip(skipRanges.back),
    left: normSkip(skipRanges.left),
    right: normSkip(skipRanges.right),
  };

  // Helper to decorate one exterior wall face in local (u = along wall, depth = 0 outside, 1 wall skin, 2 inner wall)
  const decorateFace = (faceLen, mapCoord, towardWall, awayWall, skipCenter, skipList = []) => {
    const isSkipped = (u, y) => checkSkip(u, y, faceLen, skipList);
    const setF = (u, d, y, st, overwrite = true) => {
      if (isSkipped(u, y)) return;
      const [x, z] = mapCoord(u, d);
      set(x, y, z, st, overwrite);
    };

    const pickPlinth = (u, y) => {
      const mix = pal.plinthMix;
      if (!mix || !mix.length) return mc(pal.trimBlock);
      const h = ((Math.imul(u * 73 + y * 19, 2654435761) >>> 0) % 100);
      return mc(mix[h < 42 ? 0 : h < 68 ? 1 : h < 86 ? 2 : (mix.length - 1)]);
    };
    const pickTrimWeathered = (u, y) => {
      if (!pal.crackedTrim) return mc(pal.trimBlock);
      const h = ((Math.imul(u * 41 + y * 97, 1597334677) >>> 0) % 100);
      return mc(h < 18 ? pal.crackedTrim : pal.trimBlock);
    };

    // 1. Stepped foundation plinth along base (y = 0..1)
    const centerUPlinth = Math.floor(faceLen / 2);
    if (cfg.plinth !== false) {
      for (let u = 1; u < faceLen - 1; u++) {
        if (skipCenter && Math.abs(u - centerUPlinth) <= 1) continue;
        setF(u, 0, 0, pickPlinth(u, 0));
        setF(u, 0, 1, stair(pal.trimStairs, towardWall, 'bottom'));
      }
    }

    // 2. Rhythmic vertical pilaster positions along the wall face (excluding endpoints 1 and faceLen-2)
    const innerStart = 2, innerEnd = faceLen - 3;
    const pilUs = [1, faceLen - 2];
    const usable = innerEnd - innerStart;
    if (usable >= baySpacing) {
      const bays = Math.max(2, Math.round(usable / baySpacing));
      for (let i = 1; i < bays; i++) {
        const u = Math.round(innerStart + (usable * i) / bays);
        if (!pilUs.includes(u)) pilUs.push(u);
      }
    }
    pilUs.sort((a, c) => a - c);

    // Draw pilasters (protruding 1 block out from the flat wall face!)
    const midY = stories >= 2 ? Math.round(wallH * 0.5) : -1;
    const centerU = Math.floor(faceLen / 2);
    for (const u of pilUs) {
      if (skipCenter && Math.abs(u - centerU) <= 2) continue;
      const isCorner = u === 1 || u === faceLen - 2;
      setF(u, 0, 0, pickPlinth(u, 0));
      setF(u, 0, 1, isCorner ? pickTrimWeathered(u, 1) : stair(pal.trimStairs, towardWall, 'bottom'));
      for (let y = 2; y <= wallH - 2; y++) {
        const isBelt = y === midY;
        const cornerBlock = y % 4 === 0
          ? pal.chiseled
          : (pal.quoinAlt && y > wallH * 0.45 && y % 2 === 1 ? pal.quoinAlt : pal.buttressBlock);
        const st = isCorner
          ? mc(cornerBlock)
          : (isBelt ? pickTrimWeathered(u, y) : mc(pal.buttressWall));
        setF(u, 0, y, st);
      }
      setF(u, 0, wallH - 1, stair(pal.trimStairs, towardWall, 'top'));
    }

    // 3. Horizontal molded stringcourse between stories
    if (midY > 2 && midY < wallH - 2) {
      for (let u = 1; u < faceLen - 1; u++) {
        if (skipCenter && Math.abs(u - centerU) <= 2) continue;
        const st = u % 2 === 0 ? stair(pal.trimStairs, towardWall, 'top') : slab(pal.trimSlab, 'top');
        setF(u, 0, midY, st, false);
      }
    }

    // 4. Upper eave corbel table OR castle machicolations
    if (cfg.machicolations) {
      for (let u = 1; u < faceLen - 1; u++) {
        // Corbel brackets at wallH - 1
        setF(u, 0, wallH - 1, u % 2 === 0 ? stair(pal.trimStairs, towardWall, 'top') : mc(pal.trimWall));
        // Overhanging parapet breastwork at wallH
        setF(u, 0, wallH, u % 2 === 0 ? mc(pal.quoinAlt || pal.buttressBlock) : pickTrimWeathered(u, wallH));
        // Crenellated merlons + embrasures at wallH + 1
        if (u % 2 === 0 || u === 1 || u === faceLen - 2) {
          setF(u, 0, wallH + 1, pickTrimWeathered(u, wallH + 1));
          setF(u, 0, wallH + 2, slab(pal.trimSlab, 'bottom'));
        }
      }
    } else {
      for (let u = 1; u < faceLen - 1; u++) {
        const st = u % 2 === 0 ? stair(pal.trimStairs, towardWall, 'top') : slab(pal.trimSlab, 'top');
        setF(u, 0, wallH - 1, st, false);
      }
    }

    // 5. Deeply recessed Gothic lancet windows with stained glass panes & mullions between pilasters!
    if (winStyle !== 'none') {
      const yBase = cfg.plinth === false ? 1 : 2;
      const tiers = stories >= 2
        ? [[yBase, midY - 1], [midY + 1, wallH - 2]]
        : [[yBase, wallH - 2]];
      for (let bi = 0; bi < pilUs.length - 1; bi++) {
        const u0 = pilUs[bi], u1 = pilUs[bi + 1];
        const bayW = u1 - u0 - 1;
        if (bayW < 2) continue;
        const uc = Math.floor((u0 + u1) / 2);
        if (skipCenter && Math.abs(uc - centerU) <= 3) continue;
        const wideWin = winStyle === 'lancet' && bayW >= 5;
        const halfW = wideWin ? 1 : 0; // 3-wide double lancet or 1-wide slim lancet

        for (const [yBot, yTop] of tiers) {
          const wh = yTop - yBot + 1;
          if (wh < 3) continue;
          const sillY = yBot;
          const archY = yTop;
          // Skip entire lancet if any part overlaps an excluded opening/intersection zone
          let blocked = false;
          for (let du = -halfW; du <= halfW && !blocked; du++) {
            for (const ty of [sillY, Math.floor((sillY + archY) / 2), archY]) {
              if (isSkipped(uc + du, ty)) { blocked = true; break; }
            }
          }
          if (blocked) continue;

          // Sloped stone window sill protruding on depth=0
          for (let du = -halfW; du <= halfW; du++) {
            setF(uc + du, 0, sillY, stair(pal.trimStairs, towardWall, 'top'));
          }
          // Flanking outer stone wall jambs for wide windows
          if (wideWin && bayW >= 5) {
            for (let y = sillY + 1; y <= archY - 1; y++) {
              setF(uc - halfW - 1, 0, y, mc(pal.trimWall), false);
              setF(uc + halfW + 1, 0, y, mc(pal.trimWall), false);
            }
          }

          // Outer pointed hood-molding & shadowed recessed reveal (depth=1) + stained glass panes (depth=recess)
          for (let y = sillY + 1; y <= archY; y++) {
            const isApex = y === archY;
            for (let du = -halfW; du <= halfW; du++) {
              if (isApex) {
                // Pointed stone arch head on outer layer & recessed reveal
                if (halfW === 0) {
                  setF(uc + du, 0, y, stair(pal.trimStairs, towardWall, 'top'));
                  setF(uc + du, 1, y, stair(pal.trimStairs, towardWall, 'top'));
                } else if (du === 0) {
                  setF(uc + du, 0, y, slab(pal.trimSlab, 'top'));
                  setF(uc + du, 1, y, AIR_ST);
                  setF(uc + du, recess, y, mc(pal.panePrimary));
                } else {
                  // Inward-pointing gable arch stairs on left & right shoulders
                  setF(uc + du, 0, y, stair(pal.trimStairs, towardWall, 'top'));
                  setF(uc + du, 1, y, stair(pal.trimStairs, awayWall, 'top'));
                }
              } else {
                // Clear outer reveal for deep shadow pocket
                if (recess >= 2) setF(uc + du, 1, y, AIR_ST);
                // Luminous stained-glass pane or fortified iron-bar arrow slit!
                if (winStyle === 'arrow_slit') {
                  setF(uc + du, recess, y, mc(pal.iron));
                } else if (halfW === 1 && du === 0) {
                  // Central vertical Gothic mullion dividing double lancet!
                  setF(uc + du, recess, y, y === archY - 1 ? mc(pal.iron) : mc(pal.trimWall));
                } else {
                  const pane = (y - sillY) % 2 === 1 ? mc(pal.panePrimary) : mc(pal.paneLead);
                  setF(uc + du, recess, y, pane);
                }
              }
            }
          }
        }
      }
    }
  };

  if (sides.front) {
    decorateFace(W, (u, d) => [u, D - 1 - d], 'north', 'south', !!cfg.skipCenterFront, faceSkips.front);
  }
  if (sides.back) {
    decorateFace(W, (u, d) => [u, d], 'south', 'north', !!cfg.skipCenterBack, faceSkips.back);
  }
  if (sides.left) {
    decorateFace(D, (u, d) => [d, u], 'east', 'west', !!cfg.skipCenterLeft, faceSkips.left);
  }
  if (sides.right) {
    decorateFace(D, (u, d) => [W - 1 - d, u], 'west', 'east', !!cfg.skipCenterRight, faceSkips.right);
  }

  // Protruding corner gargoyles / grotesques near the eaves on high corners!
  if (cfg.gargoyles && wallH >= 7) {
    const gy = wallH - 1;
    const corners = [
      [0, 0, 'north', sides.back && !checkSkip(1, gy, W, faceSkips.back), sides.left && !checkSkip(1, gy, D, faceSkips.left)],
      [W - 1, 0, 'north', sides.back && !checkSkip(W - 2, gy, W, faceSkips.back), sides.right && !checkSkip(1, gy, D, faceSkips.right)],
      [0, D - 1, 'south', sides.front && !checkSkip(1, gy, W, faceSkips.front), sides.left && !checkSkip(D - 2, gy, D, faceSkips.left)],
      [W - 1, D - 1, 'south', sides.front && !checkSkip(W - 2, gy, W, faceSkips.front), sides.right && !checkSkip(D - 2, gy, D, faceSkips.right)],
    ];
    for (const [cx, cz, dir, onA, onB] of corners) {
      if (!onA && !onB) continue;
      set(cx, gy, cz, stair(pal.trimStairs, dir === 'south' ? 'north' : 'south', 'top'));
      set(cx, gy + 1, cz, mc(pal.trimWall), false);
    }
  }

  autoConnectStamp(b);
  return stamp;
}

// ============================================================================
// 2. DEEPLY RECESSED GOTHIC ARCH PORTALS (4 STYLES)
// ============================================================================
function buildPortal(cfg, pal) {
  const [W, H, D] = gothicFrameSize(cfg);
  const style = cfg.portalStyle || 'pointed_gable';
  const pw = oddInt(cfg.portalWidth || 3, 3);
  const ph = Math.max(4, Math.round(cfg.portalHeight || 5));
  const cx = Math.floor(W / 2);

  const stamp = newStamp(cfg.name || 'Gothic portal', [W, H, D]);
  const b = stamp.blocks;
  const set = (x, y, z, st, overwrite = true) => {
    const xi = Math.round(x), yi = Math.round(y), zi = Math.round(z);
    if (xi < 0 || yi < 0 || zi < 0 || xi >= W || yi >= H || zi >= D) return;
    const k = key(xi, yi, zi);
    if (!overwrite && b[k] !== undefined) return;
    b[k] = st;
  };

  // Helper: draw one pointed Gothic arch ring at depth `z` with inner opening half-width `hw` and height `ah`
  const drawArchRing = (centerX, z, hw, ah, blockId, stairId, carveInside = true) => {
    const springY = Math.max(2, Math.round(ah * 0.55));
    for (let y = 0; y <= ah; y++) {
      const t = y <= springY ? 0 : (y - springY) / Math.max(1, ah - springY);
      const curHalf = Math.round(hw * Math.sqrt(Math.max(0, 1 - t * t)));
      if (carveInside) {
        for (let dx = -curHalf; dx <= curHalf; dx++) set(centerX + dx, y, z, AIR_ST);
      }
      // Arch jambs & pointed archivolts hugging outside curHalf
      const jL = centerX - curHalf - 1;
      const jR = centerX + curHalf + 1;
      if (y <= springY) {
        set(jL, y, z, mc(blockId));
        set(jR, y, z, mc(blockId));
      } else {
        set(jL, y, z, stair(stairId, 'east', 'top'));
        set(jR, y, z, stair(stairId, 'west', 'top'));
        set(jL - 1, y, z, mc(blockId), false);
        set(jR + 1, y, z, mc(blockId), false);
      }
    }
    // Pointed apex keystone
    set(centerX, ah + 1, z, mc(pal.chiseled));
    set(centerX - 1, ah + 1, z, stair(stairId, 'east', 'bottom'), false);
    set(centerX + 1, ah + 1, z, stair(stairId, 'west', 'bottom'), false);
  };

  // Helper: draw triangular Gothic wimperg gable hood with crockets & apex finial over an arch
  const drawWimperg = (centerX, z, hw, baseY, peakY) => {
    const spanH = Math.max(2, peakY - baseY);
    for (let i = 0; i <= spanH; i++) {
      const y = baseY + i;
      const dx = Math.max(0, Math.round((hw + 2) * (1 - i / spanH)));
      if (dx === 0) {
        set(centerX, y, z, mc(pal.trimBlock));
        set(centerX, y + 1, z, mc(pal.trimWall));
        set(centerX, y + 2, z, mc(pal.iron));
      } else {
        set(centerX - dx, y, z, stair(pal.trimStairs, 'east', 'bottom'));
        set(centerX + dx, y, z, stair(pal.trimStairs, 'west', 'bottom'));
        // Stone crocket accent every 2 steps
        if (i % 2 === 1 && y + 1 < H) {
          set(centerX - dx, y + 1, z, slab(pal.trimSlab, 'bottom'), false);
          set(centerX + dx, y + 1, z, slab(pal.trimSlab, 'bottom'), false);
        }
      }
    }
  };

  if (style === 'cathedral_triple') {
    const hw = Math.max(2, Math.floor(pw / 2));
    // Carve deep walkable passage straight through back wall layers (z = 0..2)
    for (let z = 0; z <= 3; z++) {
      const shrink = z <= 1 ? 0 : 0;
      drawArchRing(cx, z, hw - shrink, ph, pal.buttressBlock, pal.buttressStairs, true);
    }
    // Telescoping outer archivolts stepping outward (z = 4, 5, 6)
    drawArchRing(cx, 4, hw, ph, pal.trimBlock, pal.trimStairs, true);
    drawArchRing(cx, 5, hw + 1, ph + 1, pal.buttressBlock, pal.buttressStairs, true);
    // Outermost wimperg gable hood & flanking pinnacle shafts (z = 6)
    const outerJ = hw + 2;
    for (let y = 0; y <= ph + 1; y++) {
      set(cx - outerJ, y, 6, y === 0 ? mc(pal.trimBlock) : mc(pal.trimWall));
      set(cx + outerJ, y, 6, y === 0 ? mc(pal.trimBlock) : mc(pal.trimWall));
    }
    set(cx - outerJ, ph + 2, 6, mc(pal.iron));
    set(cx + outerJ, ph + 2, 6, mc(pal.iron));
    drawWimperg(cx, 6, hw + 1, Math.round(ph * 0.6), ph + 4);

    // Central trumeau column + carved tympanum with stained glass trefoil (at z = 3)
    const lintelY = Math.max(3, Math.round(ph * 0.62));
    if (hw >= 2) {
      for (let y = 0; y < lintelY; y++) set(cx, y, 3, mc(pal.trimWall));
      set(cx, lintelY, 3, mc(pal.chiseled));
      for (let dx = -hw + 1; dx <= hw - 1; dx++) {
        set(cx + dx, lintelY, 3, dx === 0 ? mc(pal.chiseled) : slab(pal.trimSlab, 'top'));
      }
      if (lintelY + 1 < ph) {
        set(cx, lintelY + 1, 3, mc(pal.glassCenter));
        set(cx - 1, lintelY + 1, 3, mc(pal.glassPrimary));
        set(cx + 1, lintelY + 1, 3, mc(pal.glassPrimary));
      }
    }
    // Flanking entrance lanterns & stone entry stairs
    set(cx - hw - 1, Math.min(3, ph - 1), 6, mc(pal.lantern, 'hanging=true'));
    set(cx + hw + 1, Math.min(3, ph - 1), 6, mc(pal.lantern, 'hanging=true'));
    for (let dx = -hw - 1; dx <= hw + 1; dx++) {
      set(cx + dx, 0, 6, stair(pal.trimStairs, 'north', 'bottom'), false);
    }

    // Two smaller flanking side portals when facade is wide enough!
    if (W >= 15) {
      const sideOff = hw + 4;
      const sideH = Math.max(3, ph - 2);
      for (const s of [-1, 1]) {
        const sx = cx + s * sideOff;
        if (sx < 2 || sx > W - 3) continue;
        for (let z = 0; z <= 3; z++) drawArchRing(sx, z, 1, sideH, pal.buttressBlock, pal.buttressStairs, true);
        drawArchRing(sx, 4, 1, sideH, pal.trimBlock, pal.trimStairs, true);
        drawWimperg(sx, 5, 1, Math.round(sideH * 0.6), sideH + 3);
      }
    }

    // Horizontal Gothic Triforium blind arcade gallery above the portals!
    const trifY = ph + 3;
    if (cfg.triforium && trifY + 2 < H) {
      for (let x = 1; x < W - 1; x++) {
        set(x, trifY, 4, slab(pal.trimSlab, 'top'));
        set(x, trifY + 1, 4, x % 2 === 0 ? mc(pal.trimWall) : AIR_ST);
        set(x, trifY + 1, 3, x % 2 === 0 ? mc(pal.buttressBlock) : mc(pal.chiseled));
        set(x, trifY + 2, 4, x % 2 === 0 ? mc(pal.trimBlock) : stair(pal.trimStairs, 'north', 'top'));
      }
    }
  } else if (style === 'manor_porch') {
    const hw = Math.max(1, Math.floor(pw / 2));
    // Inner doorway cut through wall (z = 0..2)
    for (let z = 0; z <= 2; z++) drawArchRing(cx, z, hw, ph, pal.buttressBlock, pal.buttressStairs, true);
    // Projecting 4-block Gothic portico porch (z = 3..6)
    const pW = hw + 2;
    for (let z = 3; z <= 5; z++) {
      // Clear porch walk space
      for (let y = 0; y < ph; y++) for (let dx = -hw; dx <= hw; dx++) set(cx + dx, y, z, AIR_ST);
      // Side stone knee-wall + open Gothic fence balustrades!
      for (const s of [-1, 1]) {
        const sx = cx + s * pW;
        set(sx, 0, z, mc(pal.trimBlock));
        set(sx, 1, z, z === 5 ? mc(pal.buttressBlock) : mc(pal.beamFence));
        if (z === 5) {
          for (let y = 2; y <= ph; y++) set(sx, y, z, y === ph ? mc(pal.trimBlock) : mc(pal.trimWall));
        }
      }
      // Pitched porch roof hood
      for (let dx = -pW; dx <= pW; dx++) {
        const adx = Math.abs(dx);
        const ry = ph + Math.max(0, pW - adx);
        if (adx === 0) set(cx, ry, z, slab(pal.trimSlab, 'bottom'));
        else set(cx + dx, ry, z, stair(pal.trimStairs, dx < 0 ? 'east' : 'west', 'bottom'));
      }
    }
    // Front pointed porch arch + gable finial (z = 5)
    drawArchRing(cx, 5, hw, ph - 1, pal.trimBlock, pal.trimStairs, true);
    drawWimperg(cx, 6, hw, Math.max(2, ph - 2), ph + 2);
    // Hanging chain + lantern inside porch ceiling + stone front steps
    set(cx, ph, 4, mc(pal.chain, 'axis=y'));
    set(cx, ph - 1, 4, mc(pal.lantern, 'hanging=true'));
    for (let dx = -hw - 1; dx <= hw + 1; dx++) {
      set(cx + dx, 0, 6, stair(pal.trimStairs, 'north', 'bottom'));
    }
  } else if (style === 'portcullis') {
    const hw = Math.max(1, Math.floor(pw / 2));
    // Deep fortified passage (z = 0..4)
    for (let z = 0; z <= 3; z++) drawArchRing(cx, z, hw, ph, pal.buttressBlock, pal.buttressStairs, true);
    drawArchRing(cx, 4, hw + 1, ph + 1, pal.trimBlock, pal.trimStairs, true);
    // Hanging iron-bar portcullis teeth (z = 3, upper half of opening)
    const portBot = Math.max(2, Math.round(ph * 0.52));
    for (let dx = -hw; dx <= hw; dx++) {
      set(cx + dx, ph - 1, 3, logX(pal.beamLog));
      for (let y = portBot; y < ph - 1; y++) {
        set(cx + dx, y, 3, mc(pal.iron));
      }
    }
    // Overhanging machicolation murder-hole brow at top (z = 5)
    const browY = ph + 2;
    for (let dx = -hw - 2; dx <= hw + 2; dx++) {
      set(cx + dx, browY, 5, dx % 2 === 0 ? stair(pal.trimStairs, 'north', 'top') : mc(pal.trimWall));
      set(cx + dx, browY + 1, 5, mc(pal.buttressBlock));
      if (Math.abs(dx) % 2 === 0 && browY + 2 < H) set(cx + dx, browY + 2, 5, slab(pal.trimSlab, 'bottom'));
    }
    // Flanking iron-bar sconces + lanterns
    for (const s of [-1, 1]) {
      set(cx + s * (hw + 2), 2, 5, mc(pal.trimWall));
      set(cx + s * (hw + 2), 3, 5, mc(pal.lantern, 'hanging=false'));
    }
  } else {
    // 'pointed_gable': Deep 2-order stepped Gothic arch doorway with wimperg hood & finial
    const hw = Math.max(1, Math.floor(pw / 2));
    for (let z = 0; z <= 2; z++) drawArchRing(cx, z, hw, ph, pal.buttressBlock, pal.buttressStairs, true);
    drawArchRing(cx, 3, hw, ph, pal.trimBlock, pal.trimStairs, true);
    drawWimperg(cx, 4, hw, Math.max(2, Math.round(ph * 0.55)), ph + 3);
    // Carved tympanum & stained glass accent above door lintel (z = 2)
    const lintelY = Math.max(3, ph - 1);
    if (hw >= 1 && lintelY < ph) {
      set(cx, lintelY, 2, mc(pal.glassPrimary));
    }
    // Flanking colonnettes, hanging lanterns & entry steps
    for (const s of [-1, 1]) {
      for (let y = 0; y <= Math.max(2, ph - 1); y++) {
        set(cx + s * (hw + 2), y, 4, y === 0 ? mc(pal.trimBlock) : mc(pal.trimWall));
      }
      set(cx + s * (hw + 2), Math.max(3, ph), 4, mc(pal.lantern, 'hanging=false'));
    }
    for (let dx = -hw; dx <= hw; dx++) {
      set(cx + dx, 0, 4, stair(pal.trimStairs, 'north', 'bottom'));
    }
  }

  autoConnectStamp(b);
  return stamp;
}

// ============================================================================
// 3. 3-BLOCK-DEEP CIRCULAR GOTHIC ROSE WINDOW (STAINED GLASS + TRACERY)
// ============================================================================
function buildRoseWindow(cfg, pal) {
  const [W, H, D] = gothicFrameSize(cfg);
  const diam = oddInt(Math.min(13, Math.max(5, cfg.diameter || 7)), 5);
  const R = (diam - 1) / 2;
  const cx = Math.floor(W / 2);
  const cy = R + 1;

  const stamp = newStamp(cfg.name || 'Gothic rose window', [W, H, D]);
  const b = stamp.blocks;
  const set = (x, y, z, st, overwrite = true) => {
    const xi = Math.round(x), yi = Math.round(y), zi = Math.round(z);
    if (xi < 0 || yi < 0 || zi < 0 || xi >= W || yi >= H || zi >= D) return;
    const k = key(xi, yi, zi);
    if (!overwrite && b[k] !== undefined) return;
    b[k] = st;
  };

  for (let dy = -(R + 1); dy <= R + 1; dy++) {
    for (let dx = -(R + 1); dx <= R + 1; dx++) {
      const r = Math.hypot(dx, dy);
      const x = cx + dx, y = cy + dy;

      if (r <= R - 0.15) {
        // Interior circular glass opening: carve air across z = 0..4 first!
        for (let z = 0; z < D; z++) set(x, y, z, AIR_ST);

        // Middle stained-glass floral wheel (z = 2)
        let glass;
        if (r < 0.7) {
          glass = mc(pal.glassCenter);
        } else if (r < R * 0.56) {
          const isCardinal = dx === 0 || dy === 0;
          glass = isCardinal ? mc(pal.glassCenter) : mc(pal.glassPrimary);
        } else {
          const isSpoke = dx === 0 || dy === 0 || Math.abs(dx) === Math.abs(dy);
          glass = isSpoke ? mc(pal.glassAccent) : mc(pal.glassPrimary);
        }
        set(x, y, 2, glass);

        // Front (z = 3) & Back (z = 1) radial stone & iron-bar Gothic tracery!
        const isHub = dx === 0 && dy === 0;
        const isCardinal = dx === 0 || dy === 0;
        const isDiag = Math.abs(dx) === Math.abs(dy);
        if (isHub) {
          set(x, y, 3, mc(pal.chiseled));
          set(x, y, 1, mc(pal.chiseled));
        } else if (isCardinal && r <= R - 0.5) {
          const spoke = diam >= 9 ? mc(pal.trimWall) : mc(pal.iron);
          set(x, y, 3, spoke);
          set(x, y, 1, spoke);
        } else if (diam >= 9 && isDiag && r <= R - 0.6) {
          set(x, y, 3, mc(pal.iron));
          set(x, y, 1, mc(pal.iron));
        }
      } else if (r <= R + 1.05) {
        // Outer circular carved stone bevel frame (z = 1..4, proud 1 block out!)
        const towardX = dx < 0 ? 'east' : 'west';
        const half = dy > 0 ? 'top' : 'bottom';
        const isDiagBevel = Math.abs(dx) >= 1 && Math.abs(dy) >= 1 && r > R + 0.35;
        for (let z = 1; z <= 3; z++) {
          set(x, y, z, isDiagBevel ? stair(pal.trimStairs, towardX, half) : mc(pal.trimBlock));
        }
        // Proud outer sculpted rim at z = 4
        if (r <= R + 0.85) {
          set(x, y, 4, (dx === 0 || dy === 0) ? mc(pal.chiseled) : stair(pal.trimStairs, towardX, half));
        }
      }
    }
  }
  // Crown finial accent atop the circular rose frame
  set(cx, cy + R + 2, 4, mc(pal.trimWall));
  if (cy + R + 3 < H) set(cx, cy + R + 3, 4, mc(pal.iron));

  autoConnectStamp(b);
  return stamp;
}

// ============================================================================
// 4. GOTHIC BELL TOWER & TURRET DETAILING (BELFRY LOUVRES, PINNACLES, GARGOYLES)
// ============================================================================
function buildTowerDetails(cfg, pal) {
  const [W, H, D] = gothicFrameSize(cfg);
  const wallH = Math.max(7, Math.round(cfg.wallHeight));
  const mid = Math.floor(W / 2);

  const stamp = newStamp(cfg.name || 'Gothic tower details', [W, H, D]);
  const b = stamp.blocks;
  const set = (x, y, z, st, overwrite = true) => {
    const xi = Math.round(x), yi = Math.round(y), zi = Math.round(z);
    if (xi < 0 || yi < 0 || zi < 0 || xi >= W || yi >= H || zi >= D) return;
    const k = key(xi, yi, zi);
    if (!overwrite && b[k] !== undefined) return;
    b[k] = st;
  };

  // 1. Protruding corner buttress piers + tall corner pinnacle spirelets + gargoyles!
  const faceMinY = { front: 0, back: 0, left: 0, right: 0, ...(cfg.faceMinY || {}) };
  const stepY = Math.round(wallH * 0.45);
  const corners = [
    [0, 0, 'east', 'south', 'left', 'back'],
    [W - 1, 0, 'west', 'south', 'right', 'back'],
    [0, D - 1, 'east', 'north', 'left', 'front'],
    [W - 1, D - 1, 'west', 'north', 'right', 'front'],
  ];
  for (const [cx, cz, inX, inZ, fX, fZ] of corners) {
    const cMinY = Math.max(0, Math.round(Math.max(faceMinY[fX] || 0, faceMinY[fZ] || 0)));
    for (let y = cMinY; y < wallH; y++) {
      if (y === 0) set(cx, y, cz, mc(pal.trimBlock));
      else if (y < stepY) set(cx, y, cz, y % 3 === 0 ? mc(pal.chiseled) : mc(pal.buttressBlock));
      else if (y === stepY) set(cx, y, cz, stair(pal.trimStairs, inZ, 'bottom'));
      else if (y < wallH - 1) set(cx, y, cz, mc(pal.trimWall));
      else set(cx, y, cz, mc(pal.trimBlock));
    }
    // Corner pinnacle spirelet crowning the tower cornice!
    set(cx, wallH, cz, mc(pal.trimBlock));
    set(cx, wallH + 1, cz, mc(pal.buttressWall));
    set(cx, wallH + 2, cz, mc(pal.trimWall));
    set(cx, wallH + 3, cz, mc(pal.iron));
    // Flanking buttress cheeks at base (only on exposed ground-level faces)
    const dx = cx === 0 ? 1 : -1;
    const dz = cz === 0 ? 1 : -1;
    if ((faceMinY[fZ] || 0) <= 0) {
      set(cx + dx, 0, cz, mc(pal.trimBlock));
      set(cx + dx, 1, cz, stair(pal.trimStairs, inZ, 'bottom'));
    }
    if ((faceMinY[fX] || 0) <= 0) {
      set(cx, 0, cz + dz, mc(pal.trimBlock));
      set(cx, 1, cz + dz, stair(pal.trimStairs, inX, 'bottom'));
    }
  }

  // 2. All 4 faces: plinth, horizontal stringcourses, stained-glass slit, belfry louvres, corbeled cornice
  const belfryTop = wallH - 2;
  const belfryBot = Math.max(Math.round(wallH * 0.62), belfryTop - 4);
  const stringYs = [Math.round(wallH * 0.35), Math.max(4, belfryBot - 1)];

  const dressTowerFace = (mapCoord, towardWall, awayWall, minY = 0) => {
    const floorY = Math.max(0, Math.round(minY || 0));
    // Base plinth
    if (floorY <= 0) {
      for (let u = 2; u < W - 2; u++) {
        const [x, z] = mapCoord(u, 0);
        set(x, 0, z, mc(pal.trimBlock));
        set(x, 1, z, stair(pal.trimStairs, towardWall, 'bottom'));
      }
    }
    // Horizontal stringcourses
    for (const sy of stringYs) {
      if (sy < floorY) continue;
      for (let u = 1; u < W - 1; u++) {
        const [x, z] = mapCoord(u, 0);
        set(x, sy, z, u % 2 === 0 ? stair(pal.trimStairs, towardWall, 'top') : slab(pal.trimSlab, 'top'), false);
      }
    }
    // Corbeled cornice + parapet at top
    if (wallH - 1 >= floorY) {
      for (let u = 1; u < W - 1; u++) {
        const [x, z] = mapCoord(u, 0);
        set(x, wallH - 1, z, u % 2 === 0 ? stair(pal.trimStairs, towardWall, 'top') : mc(pal.trimWall));
        set(x, wallH, z, u % 2 === 0 ? mc(pal.trimBlock) : slab(pal.trimSlab, 'bottom'));
      }
    }
    // Tall belfry louvre arch (recessed opening with dark wooden acoustic louvres!)
    if (belfryBot >= floorY) {
      const bHalf = W >= 9 ? 1 : 0;
      for (let y = belfryBot; y <= belfryTop; y++) {
        const isTop = y === belfryTop;
        for (let du = -bHalf; du <= bHalf; du++) {
          const [ox, oz] = mapCoord(mid + du, 0);
          const [sx, sz] = mapCoord(mid + du, 1);
          const [ix, iz] = mapCoord(mid + du, 2);
          if (isTop) {
            set(ox, y, oz, stair(pal.trimStairs, towardWall, 'top'));
            set(sx, y, sz, stair(pal.trimStairs, awayWall, 'top'));
          } else {
            set(sx, y, sz, AIR_ST);
            // Louvred dark timber shutters / central stone mullion
            if (bHalf === 1 && du === 0) {
              set(ix, y, iz, mc(pal.trimWall));
            } else {
              set(ix, y, iz, mc(pal.beamTrapdoor, `facing=${awayWall},half=top,open=false`));
            }
          }
        }
      }
    }
    // Lower vertical stained-glass lancet slit on shaft
    const slitBot = 3, slitTop = Math.min(stringYs[0] - 1, Math.max(5, stringYs[1] - 2));
    if (slitTop - slitBot >= 2 && slitBot - 1 >= floorY) {
      const [ox, oz] = mapCoord(mid, 0);
      set(ox, slitBot - 1, oz, stair(pal.trimStairs, towardWall, 'top'));
      for (let y = slitBot; y <= slitTop; y++) {
        const [sx, sz] = mapCoord(mid, 1);
        set(sx, y, sz, y === slitTop ? stair(pal.trimStairs, awayWall, 'top') : mc(pal.panePrimary));
      }
    }
  };

  dressTowerFace((u, d) => [u, D - 1 - d], 'north', 'south', faceMinY.front);
  dressTowerFace((u, d) => [u, d], 'south', 'north', faceMinY.back);
  dressTowerFace((u, d) => [d, u], 'east', 'west', faceMinY.left);
  dressTowerFace((u, d) => [W - 1 - d, u], 'west', 'east', faceMinY.right);

  autoConnectStamp(b);
  return stamp;
}

// ============================================================================
// 5. ROOF FRAMING: INTERIOR FENCE BEAMS & RIBS + EXTERIOR GABLE TRIM & BUTTRESSES
// ============================================================================
function buildRoofFraming(cfg, pal) {
  const span = Math.max(5, Math.round(cfg.span));
  const rise = Math.max(4, Math.round(cfg.rise));
  const length = Math.max(4, Math.round(cfg.length));
  const wallH = Math.max(0, Math.round(cfg.wallHeight));
  const wallSpan = Math.max(3, Math.min(span, Math.round(cfg.wallSpan ?? (span - 2))));
  const thickness = Math.max(1, Number(cfg.thickness) || 2);
  const point = Math.min(4, Math.max(0, cfg.point ?? 1.15));
  const flatten = Math.min(0.9, Math.max(0, cfg.flatten ?? 0));
  const buttressMode = wallH >= 3 ? (cfg.buttresses || 'none') : 'none';
  const gap = Math.max(2, Math.min(10, Math.round(cfg.buttressGap || 2)));
  const gableEnds = cfg.gableEnds || 'both';
  const hasBackGable = gableEnds === 'both' || gableEnds === 'back';
  const hasFrontGable = gableEnds === 'both' || gableEnds === 'front';
  const buildGableWalls = cfg.gableWalls !== false && (hasBackGable || hasFrontGable);

  const [W, H, D] = gothicFrameSize(cfg);

  const prof = vaultProfile({ arch: 'gothic', sx: span, sy: rise, thickness, point, flatten });
  const outerHalf = (ry) => {
    const uy = ry / rise - 0.5;
    const t = (uy - prof.yc) / prof.b;
    if (Math.abs(t) >= 1) return 0;
    return Math.max(0, span * (-prof.cx + prof.a * Math.sqrt(1 - t * t)));
  };
  const innerHalf = (ry) => {
    if (!prof.hollow) return Math.max(0, outerHalf(ry) - Math.max(1, thickness));
    const uy = ry / rise - 0.5;
    const t = (uy - prof.yc) / prof.bi;
    if (Math.abs(t) >= 1) return 0;
    return Math.max(0, span * (-prof.cx + prof.ai * Math.sqrt(1 - t * t)));
  };

  let innerRise = 0;
  for (let r = 0; r < rise; r++) {
    if (innerHalf(r + 0.5) >= 0.45) innerRise = r + 1;
  }

  const stamp = newStamp(cfg.name || 'Gothic framing', [W, H, D]);
  const b = stamp.blocks;
  const set = (x, y, z, st, overwrite = true) => {
    const xi = Math.round(x), yi = Math.round(y), zi = Math.round(z);
    if (xi < 0 || yi < 0 || zi < 0 || xi >= W || yi >= H || zi >= D) return;
    const k = key(xi, yi, zi);
    if (!overwrite && b[k]) return;
    b[k] = st;
  };
  const toX = (dx) => Math.round(dx + W / 2 - 0.5);
  const centerXs = W % 2 === 1 ? [(W - 1) / 2] : [W / 2 - 1, W / 2];

  // Solid gable wall Z slices (aligned flush with the rectangular end walls directly inside the 1-block roof eave overhang)
  const gableWallDepth = D >= 8 ? 2 : 1;
  const backWallZs = [];
  const frontWallZs = [];
  if (buildGableWalls) {
    if (hasBackGable) {
      const z0 = D >= 5 ? 1 : 0;
      for (let i = 0; i < gableWallDepth && z0 + i < D; i++) backWallZs.push(z0 + i);
    }
    if (hasFrontGable) {
      const z0 = D >= 5 ? D - 2 : D - 1;
      for (let i = 0; i < gableWallDepth && z0 - i >= 0; i++) frontWallZs.push(z0 - i);
    }
  }

  // Compute interior truss bay positions clear of the enclosed gable walls
  const baySpacing = Math.max(4, Math.min(12, Math.round(cfg.baySpacing || 6)));
  const bayZs = [];
  const zInsetBack = backWallZs.length ? Math.max(...backWallZs) + 1 : Math.min(2, Math.floor((D - 1) / 2));
  const zInsetFront = frontWallZs.length ? Math.min(...frontWallZs) - 1 : D - 1 - Math.min(2, Math.floor((D - 1) / 2));
  const zMin = Math.min(Math.floor(D / 2), zInsetBack);
  const zMax = Math.max(Math.floor(D / 2), zInsetFront);
  if (zMax <= zMin || D <= 7) {
    const midZ = Math.floor(D / 2);
    if (!backWallZs.includes(midZ) && !frontWallZs.includes(midZ)) bayZs.push(midZ);
  } else {
    const usable = zMax - zMin;
    const intervals = Math.max(1, Math.round(usable / baySpacing));
    for (let i = 0; i <= intervals; i++) {
      const z = Math.round(zMin + (usable * i) / intervals);
      if (!bayZs.includes(z) && !backWallZs.includes(z) && !frontWallZs.includes(z)) bayZs.push(z);
    }
  }

  const wallInHalf = Math.max(1.5, wallSpan / 2 - 1.5);
  const wallOutHalf = wallSpan / 2;
  const skipZRanges = Array.isArray(cfg.skipZRanges) ? cfg.skipZRanges : [];
  const skipButtressZRanges = Array.isArray(cfg.skipButtressZRanges) ? cfg.skipButtressZRanges : [];
  const halfD = (D - 1) / 2;
  const inRanges = (z, ranges) => {
    if (!ranges.length) return false;
    const zo = z - halfD;
    for (const r of ranges) {
      if (zo >= r[0] && zo <= r[1]) return true;
    }
    return false;
  };
  const buttressMinY = Math.max(0, Math.round(cfg.buttressMinY || 0));
  const pilasterMinY = Math.max(0, Math.round(cfg.pilasterMinY || 0));

  // 0. SOLID ENCLOSED GABLE TYMPANUM WALLS (seal open pointed-arch roof ends airtight into the roof shell)
  if (buildGableWalls) {
    const allWallZs = [...new Set([...backWallZs, ...frontWallZs])];
    const outerSkinZs = new Set([
      ...(backWallZs.length ? [backWallZs[0]] : []),
      ...(frontWallZs.length ? [frontWallZs[0]] : []),
    ]);
    for (const zw of allWallZs) {
      const isOuterSkin = outerSkinZs.has(zw);
      const outerPad = thickness >= 2 ? 0.85 : 0.55;
      for (let r = 0; r < rise; r++) {
        const y = wallH + r;
        const oh = outerHalf(r + 0.5);
        const ih = innerHalf(r + 0.5);
        if (oh < 0.75) break;
        // Extend into the inner roof shell for an airtight seal with zero diagonal cracks,
        // while staying strictly inside oh - outerPad so masonry never pokes through exterior roof tiles.
        let gHalf = Math.min(oh - outerPad, Math.max(ih + 0.65, oh - outerPad - 0.25));
        if (r === 0) gHalf = Math.max(gHalf, Math.min(wallOutHalf - 0.25, oh - 0.55));
        if (gHalf < 0.2) {
          for (const cx of centerXs) set(cx, y, zw, mc(pal.buttressBlock));
          continue;
        }
        const xL = toX(-gHalf);
        const xR = toX(gHalf);
        const mat = r === 0 && isOuterSkin ? mc(pal.trimBlock) : mc(pal.buttressBlock);
        for (let x = xL; x <= xR; x++) set(x, y, zw, mat);
      }
    }
  }

  // 1. INTERIOR DETAILS (continuous stone arch ribs + arch-connected beams, posts, purlins & lanterns)
  if ((cfg.interiorRibs || cfg.interiorBeams) && innerRise >= 3) {
    const yCollar = wallH + Math.max(1, Math.min(innerRise - 2, Math.round(innerRise * 0.28)));
    const rCollar = yCollar - wallH;
    const collarHalf = innerHalf(rCollar + 0.5);
    const yUpper = innerRise >= 9 ? wallH + Math.round(innerRise * 0.58) : -1;
    const rUpper = yUpper - wallH;
    const upperHalf = yUpper > 0 ? innerHalf(rUpper + 0.5) : 0;
    const yApex = wallH + innerRise - 1;
    const ribOffAt = (r) => {
      const ih = innerHalf(r + 0.5);
      const oh = outerHalf(r + 0.5);
      return Math.min(ih - 0.05, oh - Math.max(1.05, thickness * 0.75));
    };

    for (const zb of bayZs) {
      if (inRanges(zb, skipZRanges)) continue;
      if (cfg.interiorRibs) {
        let prevXL = null;
        let prevXR = null;
        for (let r = 0; r < innerRise; r++) {
          const y = wallH + r;
          const ih = innerHalf(r + 0.5);
          if (ih < 0.4) break;
          const ribOff = ribOffAt(r);
          if (ribOff < 0.2) {
            for (const cx of centerXs) set(cx, y, zb, mc(pal.trimBlock));
            if (prevXL !== null) {
              for (let bx = prevXL + 1; bx < centerXs[0]; bx++) set(bx, y, zb, mc(pal.trimBlock), false);
              for (let bx = centerXs[centerXs.length - 1] + 1; bx < prevXR; bx++) set(bx, y, zb, mc(pal.trimBlock), false);
            }
            prevXL = centerXs[0];
            prevXR = centerXs[centerXs.length - 1];
            break;
          }
          const xL = toX(-ribOff);
          const xR = toX(ribOff);
          if (xL >= xR) {
            for (const cx of centerXs) set(cx, y, zb, mc(pal.trimBlock));
            if (prevXL !== null) {
              for (let bx = prevXL + 1; bx < centerXs[0]; bx++) set(bx, y, zb, mc(pal.trimBlock), false);
              for (let bx = centerXs[centerXs.length - 1] + 1; bx < prevXR; bx++) set(bx, y, zb, mc(pal.trimBlock), false);
            }
            prevXL = centerXs[0];
            prevXR = centerXs[centerXs.length - 1];
            break;
          }
          set(xL, y, zb, mc(pal.trimBlock));
          set(xR, y, zb, mc(pal.trimBlock));
          // Bridge any horizontal step >= 2 blocks so the arch rib has zero diagonal disconnects
          if (prevXL !== null && xL > prevXL) {
            for (let bx = prevXL + 1; bx < xL; bx++) set(bx, y, zb, mc(pal.trimBlock), false);
            for (let bx = xR + 1; bx < prevXR; bx++) set(bx, y, zb, mc(pal.trimBlock), false);
            if (xR - xL >= 2) {
              set(xL, y - 1, zb, stair(pal.trimStairs, 'west', 'top'), false);
              set(xR, y - 1, zb, stair(pal.trimStairs, 'east', 'top'), false);
            }
          }
          prevXL = xL;
          prevXR = xR;
        }
        // Close the rib apex cleanly across centerXs with zero flanking air gaps
        for (const cx of centerXs) set(cx, yApex, zb, slab(pal.trimSlab, 'top'), false);
        if (prevXL !== null && prevXR !== null && prevXR - prevXL >= 2) {
          for (let bx = prevXL + 1; bx < centerXs[0]; bx++) set(bx, yApex, zb, stair(pal.trimStairs, 'west', 'top'), false);
          for (let bx = centerXs[centerXs.length - 1] + 1; bx < prevXR; bx++) set(bx, yApex, zb, stair(pal.trimStairs, 'east', 'top'), false);
        }
        // Vertical interior wall pilasters smoothly joining into the rib springing at y = wallH
        if (wallH >= 4) {
          const ribStart = Math.max(1.5, ribOffAt(0));
          const pOff = Math.min(wallInHalf, ribStart);
          const pL = toX(-pOff);
          const pR = toX(pOff);
          const rL = toX(-ribStart);
          const rR = toX(ribStart);
          if (pL + 2 < pR) {
            for (let y = pilasterMinY; y < wallH - 1; y++) {
              set(pL, y, zb, y === pilasterMinY ? mc(pal.trimBlock) : mc(pal.trimWall), false);
              set(pR, y, zb, y === pilasterMinY ? mc(pal.trimBlock) : mc(pal.trimWall), false);
            }
            set(pL, wallH - 1, zb, stair(pal.trimStairs, 'west', 'top'));
            set(pR, wallH - 1, zb, stair(pal.trimStairs, 'east', 'top'));
            // Bridge horizontally between pilaster and rib spring if wall & arch offset differ
            for (let bx = Math.min(pL, rL); bx <= Math.max(pL, rL); bx++) set(bx, wallH - 1, zb, mc(pal.trimBlock), false);
            for (let bx = Math.min(pR, rR); bx <= Math.max(pR, rR); bx++) set(bx, wallH - 1, zb, mc(pal.trimBlock), false);
          }
        }
      }

      if (cfg.interiorBeams && collarHalf >= 2.0) {
        // Extend collar tie-beam into the stone rib (when present) or inner ceiling shell, never poking through outer roof tiles!
        const reachPad = Math.max(0.95, thickness * 0.6);
        const beamReach = cfg.interiorRibs
          ? Math.min(outerHalf(rCollar + 0.5) - reachPad, Math.max(ribOffAt(rCollar), collarHalf - 0.05))
          : Math.min(outerHalf(rCollar + 0.5) - reachPad, collarHalf + 0.35);
        const xMinB = toX(-beamReach);
        const xMaxB = toX(beamReach);
        if (xMaxB - xMinB >= 2) {
          for (let x = xMinB; x <= xMaxB; x++) {
            const isOuterEnd = x === xMinB || x === xMaxB;
            set(x, yCollar, zb, logX(pal.beamLog), !isOuterEnd || !cfg.interiorRibs);
          }
          // Connected knee-brace corbels tucked directly under the collar beam & flush against the arch wall below
          const rBelow = rCollar - 1;
          const ihBelow = rBelow >= 0 ? innerHalf(rBelow + 0.5) : wallInHalf;
          const ohBelow = rBelow >= 0 ? outerHalf(rBelow + 0.5) : wallOutHalf;
          const braceReach = Math.min(ohBelow - reachPad, Math.min(ihBelow - 0.1, beamReach));
          const bL = Math.max(xMinB, toX(-braceReach));
          const bR = Math.min(xMaxB, toX(braceReach));
          if (bR - bL >= 2) {
            // Solidly anchor brace against arch/rib at (bL, yCollar - 1) and (bR, yCollar - 1)
            set(bL, yCollar - 1, zb, stair(pal.beamStairs, 'west', 'top'), false);
            set(bR, yCollar - 1, zb, stair(pal.beamStairs, 'east', 'top'), false);
            if (bR - bL >= 4) {
              set(bL + 1, yCollar - 1, zb, mc(pal.beamTrapdoor, 'facing=east,half=top,open=true'), false);
              set(bR - 1, yCollar - 1, zb, mc(pal.beamTrapdoor, 'facing=west,half=top,open=true'), false);
            }
          }

          // Central king post extending ALL THE WAY up into the pointed roof peak!
          const peakReachY = outerHalf(innerRise + 0.5) >= 0.45 ? yApex + 1 : yApex;
          for (const cx of centerXs) {
            for (let y = yCollar + 1; y <= yApex; y++) {
              set(cx, y, zb, mc(pal.beamFence), y < yApex);
            }
            if (peakReachY > yApex) {
              set(cx, peakReachY, zb, mc(pal.beamPlanks), false);
            } else if (!cfg.interiorRibs) {
              set(cx, yApex, zb, slab(pal.beamSlab, 'top'), false);
            }
          }

          // Flanking queen posts: only when wide enough & tall enough (>= 2 blocks), extending cleanly to touch the rib or arch ceiling!
          const innerSpanBlocks = toX(collarHalf - 0.1) - toX(-(collarHalf - 0.1));
          if (innerSpanBlocks >= 8) {
            const qOff = Math.max(2, Math.round(innerSpanBlocks * 0.24));
            const qL = centerXs[0] - qOff;
            const qR = centerXs[centerXs.length - 1] + qOff;
            for (const qx of [qL, qR]) {
              const dx = Math.abs(qx - (W - 1) / 2);
              let topHitY = -1;
              for (let y = yCollar + 1; y <= yApex; y++) {
                const ry = y - wallH + 0.5;
                if (dx < innerHalf(ry) - 0.05) {
                  topHitY = y;
                } else {
                  // When no stone rib sits here, extend 1 block into the inner ceiling so it connects cleanly without overshooting
                  if (!cfg.interiorRibs && dx <= outerHalf(ry) - reachPad) topHitY = y;
                  break;
                }
              }
              if (topHitY >= yCollar + 2) {
                for (let y = yCollar + 1; y <= topHitY; y++) {
                  set(qx, y, zb, mc(pal.beamFence), false);
                }
              }
            }
          }

          // Upper collar beam terminating cleanly at the stone rib or inner ceiling (never poking behind the rib or out the roof!)
          if (yUpper > yCollar + 1 && upperHalf >= 1.6) {
            const upperReach = cfg.interiorRibs
              ? Math.min(outerHalf(rUpper + 0.5) - reachPad, Math.max(ribOffAt(rUpper), upperHalf - 0.05))
              : Math.min(outerHalf(rUpper + 0.5) - reachPad, upperHalf + 0.35);
            const ux0 = toX(-upperReach);
            const ux1 = toX(upperReach);
            for (let x = ux0; x <= ux1; x++) {
              set(x, yUpper, zb, centerXs.includes(x) ? mc(pal.beamPlanks) : slab(pal.beamSlab, 'top'), false);
            }
          }

          // Hanging chain + lantern suspended from the center of the collar tie-beam
          if (cfg.lanterns && yCollar >= 4) {
            const cx = centerXs[0];
            const chainLen = Math.min(3, Math.max(1, Math.floor((yCollar - 2) * 0.3)));
            for (let c = 1; c <= chainLen; c++) set(cx, yCollar - c, zb, mc(pal.chain, 'axis=y'));
            set(cx, yCollar - chainLen - 1, zb, mc(pal.lantern, 'hanging=true'));
          }
        }
      }
    }

    // Longitudinal ridge & side purlins hugging the inner arch ceiling cleanly between bays
    if (cfg.interiorBeams && bayZs.length >= 2) {
      const z0 = bayZs[0], z1 = bayZs[bayZs.length - 1];
      const purlinY = wallH + Math.max(1, Math.round(innerRise * 0.45));
      const rPurlin = purlinY - wallH;
      const pHalf = Math.min(outerHalf(rPurlin + 0.5) - 0.65, innerHalf(rPurlin + 0.5) - 0.05);
      for (let z = z0; z <= z1; z++) {
        if (inRanges(z, skipZRanges)) continue;
        for (const cx of centerXs) set(cx, yApex, z, mc(pal.beamFence), false);
        if (pHalf >= 2.2) {
          set(toX(-pHalf), purlinY, z, mc(pal.beamFence), false);
          set(toX(pHalf), purlinY, z, mc(pal.beamFence), false);
        }
      }
    }
  }

  // 2. EXTERIOR ROOF TRIM (flush gable bargeboards on the roof overhang edge, crockets, ridge cresting, eave corbels)
  if (cfg.exteriorTrim) {
    const gableZs = [];
    if (hasBackGable) gableZs.push(0);
    if (hasFrontGable) gableZs.push(D - 1);
    for (const zg of gableZs) {
      let prevXL = null;
      let prevXR = null;
      for (let r = 0; r < rise; r++) {
        const y = wallH + r;
        const oh = outerHalf(r + 0.5);
        const xL = toX(-oh);
        const xR = toX(oh);
        if (xL >= xR) {
          for (const cx of centerXs) set(cx, y, zg, mc(pal.trimBlock));
          if (prevXL !== null) {
            for (let bx = prevXL + 1; bx < centerXs[0]; bx++) set(bx, y, zg, mc(pal.trimBlock), false);
            for (let bx = centerXs[centerXs.length - 1] + 1; bx < prevXR; bx++) set(bx, y, zg, mc(pal.trimBlock), false);
          }
          break;
        }
        set(xL, y, zg, stair(pal.trimStairs, 'east', 'bottom'));
        set(xR, y, zg, stair(pal.trimStairs, 'west', 'bottom'));
        // Subtle gothic stone crockets every 3rd step up the gable slope!
        if (r > 1 && r % 3 === 1 && y + 1 < H) {
          set(xL, y + 1, zg, slab(pal.trimSlab, 'bottom'), false);
          set(xR, y + 1, zg, slab(pal.trimSlab, 'bottom'), false);
        }
        if (prevXL !== null && xL > prevXL && xR - xL >= 2) {
          for (let bx = prevXL + 1; bx < xL; bx++) set(bx, y, zg, mc(pal.trimBlock), false);
          for (let bx = xR + 1; bx < prevXR; bx++) set(bx, y, zg, mc(pal.trimBlock), false);
          set(xL, y - 1, zg, stair(pal.trimStairs, 'west', 'top'), false);
          set(xR, y - 1, zg, stair(pal.trimStairs, 'east', 'top'), false);
        }
        prevXL = xL;
        prevXR = xR;
      }
      const cx = centerXs[0];
      set(cx, wallH + rise, zg, mc(pal.trimWall));
      set(cx, wallH + rise + 1, zg, mc(pal.trimWall));
      set(cx, wallH + rise + 2, zg, mc(pal.iron));
      if (W >= 9 && cx > 0 && cx < W - 1) {
        set(cx - 1, wallH + rise, zg, slab(pal.trimSlab, 'bottom'), false);
        set(cx + 1, wallH + rise, zg, slab(pal.trimSlab, 'bottom'), false);
      }
    }

    const cx = centerXs[0];
    for (let z = 0; z < D; z++) {
      const crest = z % 2 === 0 ? mc(pal.trimWall) : slab(pal.trimSlab, 'bottom');
      set(cx, wallH + rise, z, crest);
      if (z % 4 === 0) set(cx, wallH + rise + 1, z, mc(pal.iron), false);
    }

    if (wallH >= 3) {
      const eL = toX(-(wallOutHalf + 0.5));
      const eR = toX(wallOutHalf + 0.5);
      for (let z = 0; z < D; z += 2) {
        if (inRanges(z, skipZRanges)) continue;
        set(eL, wallH - 1, z, stair(pal.trimStairs, 'east', 'top'), false);
        set(eR, wallH - 1, z, stair(pal.trimStairs, 'west', 'top'), false);
      }
    }
  }

  // 3. EXTERIOR BUTTRESSES (flying or stepped, aligned with interior bays!)
  if (buttressMode === 'flying' || buttressMode === 'stepped') {
    for (const zb of bayZs) {
      if (inRanges(zb, skipZRanges) || inRanges(zb, skipButtressZRanges)) continue;
      for (const side of [-1, 1]) {
        const towardWall = side < 0 ? 'east' : 'west';
        const awayWall = side < 0 ? 'west' : 'east';
        if (buttressMode === 'stepped') {
          const d1 = toX(side * (wallOutHalf + 0.5));
          const d2 = toX(side * (wallOutHalf + 1.5));
          const midH = Math.max(2, Math.round(wallH * 0.45));
          for (let y = 0; y < midH; y++) set(d2, y, zb, mc(pal.buttressBlock));
          set(d2, midH, zb, stair(pal.buttressStairs, towardWall, 'bottom'));
          for (let y = 0; y < wallH; y++) set(d1, y, zb, mc(pal.buttressBlock));
          set(d1, wallH, zb, mc(pal.buttressWall));
          set(d1, wallH + 1, zb, mc(pal.trimWall));
          set(d1, wallH + 2, zb, mc(pal.iron));
        } else {
          const pIn = toX(side * (wallOutHalf + gap + 0.5));
          const pOut = toX(side * (wallOutHalf + gap + 1.5));
          const stepH = Math.max(2, Math.round(wallH * 0.48));
          for (let y = 0; y < stepH; y++) set(pOut, y, zb, mc(pal.buttressBlock));
          set(pOut, stepH, zb, stair(pal.buttressStairs, towardWall, 'bottom'));
          set(pIn, 0, zb, mc(pal.trimBlock));
          set(pOut, 0, zb, mc(pal.trimBlock));
          for (let y = 1; y <= wallH + 1; y++) set(pIn, y, zb, mc(pal.buttressBlock));

          set(pIn, wallH + 2, zb, mc(pal.buttressWall));
          set(pIn, wallH + 3, zb, mc(pal.trimWall));
          set(pIn, wallH + 4, zb, mc(pal.iron));

          const drawFlyer = (wallLandingY, withTracery) => {
            const maxDrop = Math.min(gap - 1, Math.max(1, Math.round(gap * 0.6)));
            const availDrop = wallLandingY - 1 - buttressMinY;
            if (availDrop < 0) return;
            const drop = Math.max(0, Math.min(maxDrop, availDrop));
            for (let g = 0; g < gap; g++) {
              const gx = toX(side * (wallOutHalf + 0.5 + g));
              const fy = wallLandingY - Math.round((g / Math.max(1, gap - 1)) * drop);
              set(gx, fy, zb, stair(pal.buttressStairs, towardWall, 'bottom'));
              const soffit = g === 0
                ? stair(pal.trimStairs, towardWall, 'top')
                : g === gap - 1
                  ? stair(pal.trimStairs, awayWall, 'top')
                  : slab(pal.trimSlab, 'top');
              if (fy - 1 >= buttressMinY) set(gx, fy - 1, zb, soffit);
              if (withTracery && fy >= 4 && fy - 2 >= buttressMinY) {
                set(gx, fy - 2, zb, g % 2 === 0 ? mc(pal.iron) : mc(pal.buttressWall), false);
              }
            }
          };
          drawFlyer(wallH, true);
          const lowerY = Math.round(wallH * 0.66);
          if (wallH >= 11 && lowerY - 2 >= buttressMinY) drawFlyer(lowerY, false);
        }
      }
    }
  }

  autoConnectStamp(b);
  return stamp;
}

export function buildGothicFraming(rawCfg = {}) {
  const cfg = defaultGothicFrame(rawCfg);
  const pal = gothicFramePalette(cfg.paletteId);
  switch (cfg.kind || 'roof') {
    case 'fortified_wall': return buildFortifiedWall(cfg, pal);
    case 'ea_wall': return buildEastAsianWall(cfg);
    case 'ea_roof': return buildEastAsianRoof(cfg);
    case 'ea_facade': return buildEastAsianFacade(cfg);
    case 'ea_torii': return buildEastAsianTorii(cfg);
    case 'wall_volume': return buildWallVolume(cfg, pal);
    case 'portal': return buildPortal(cfg, pal);
    case 'rose_window': return buildRoseWindow(cfg, pal);
    case 'tower_details': return buildTowerDetails(cfg, pal);
    default: return buildRoofFraming(cfg, pal);
  }
}
