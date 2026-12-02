// Parametric block-exact Gothic roof framing, interior timber/fence trusses,
// interior stone ribs, exterior gable bargeboards, ridge cresting & flying buttresses.
// Pure JS (no Three.js) so it works in the browser, Web Worker, and Node tests.

import { vaultProfile } from './voxelizer.js';
import { newStamp, key } from './stampData.js';

export const GOTHIC_FRAME_PALETTES = {
  'dark-gothic': {
    trimBlock: 'polished_blackstone_bricks',
    trimStairs: 'polished_blackstone_brick_stairs',
    trimSlab: 'polished_blackstone_brick_slab',
    trimWall: 'polished_blackstone_brick_wall',
    buttressBlock: 'deepslate_bricks',
    buttressStairs: 'deepslate_brick_stairs',
    buttressSlab: 'deepslate_brick_slab',
    buttressWall: 'deepslate_brick_wall',
    beamLog: 'stripped_dark_oak_log',
    beamPlanks: 'dark_oak_planks',
    beamStairs: 'dark_oak_stairs',
    beamSlab: 'dark_oak_slab',
    beamFence: 'dark_oak_fence',
    beamTrapdoor: 'dark_oak_trapdoor',
    iron: 'iron_bars',
    chain: 'chain',
    lantern: 'lantern',
  },
  'blackstone-blood': {
    trimBlock: 'blackstone',
    trimStairs: 'blackstone_stairs',
    trimSlab: 'blackstone_slab',
    trimWall: 'blackstone_wall',
    buttressBlock: 'polished_blackstone_bricks',
    buttressStairs: 'polished_blackstone_brick_stairs',
    buttressSlab: 'polished_blackstone_brick_slab',
    buttressWall: 'polished_blackstone_brick_wall',
    beamLog: 'nether_bricks',
    beamPlanks: 'nether_bricks',
    beamStairs: 'nether_brick_stairs',
    beamSlab: 'nether_brick_slab',
    beamFence: 'nether_brick_fence',
    beamTrapdoor: 'crimson_trapdoor',
    iron: 'iron_bars',
    chain: 'chain',
    lantern: 'soul_lantern',
  },
  'arcane-weathered': {
    trimBlock: 'polished_deepslate',
    trimStairs: 'polished_deepslate_stairs',
    trimSlab: 'polished_deepslate_slab',
    trimWall: 'polished_deepslate_wall',
    buttressBlock: 'cobbled_deepslate',
    buttressStairs: 'cobbled_deepslate_stairs',
    buttressSlab: 'cobbled_deepslate_slab',
    buttressWall: 'cobbled_deepslate_wall',
    beamLog: 'stripped_spruce_log',
    beamPlanks: 'spruce_planks',
    beamStairs: 'spruce_stairs',
    beamSlab: 'spruce_slab',
    beamFence: 'spruce_fence',
    beamTrapdoor: 'spruce_trapdoor',
    iron: 'iron_bars',
    chain: 'chain',
    lantern: 'soul_lantern',
  },
  'classic-cathedral': {
    trimBlock: 'cobbled_deepslate',
    trimStairs: 'cobbled_deepslate_stairs',
    trimSlab: 'cobbled_deepslate_slab',
    trimWall: 'cobbled_deepslate_wall',
    buttressBlock: 'stone_bricks',
    buttressStairs: 'stone_brick_stairs',
    buttressSlab: 'stone_brick_slab',
    buttressWall: 'stone_brick_wall',
    beamLog: 'stripped_spruce_log',
    beamPlanks: 'spruce_planks',
    beamStairs: 'spruce_stairs',
    beamSlab: 'spruce_slab',
    beamFence: 'spruce_fence',
    beamTrapdoor: 'spruce_trapdoor',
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
    buttresses: 'flying', // 'flying' | 'stepped' | 'none'
    buttressGap: 2,       // open-air gap between outer pier and wall (wider for cathedral aisles)
    lanterns: true,
    ...over,
  };
}

const mc = (id, props = '') => `minecraft:${id}${props ? `[${props}]` : ''}`;
const stair = (id, facing, half = 'bottom') => mc(id, `facing=${facing},half=${half},shape=straight`);
const slab = (id, type = 'bottom') => mc(id, `type=${type}`);
const logX = (id) => id.endsWith('_log') || id.endsWith('_wood') || id.endsWith('_stem') ? mc(id, 'axis=x') : mc(id);

function isFence(st) { return /_fence(\[|$)/.test(st); }
function isWall(st) { return /_wall(\[|$)/.test(st); }
function isBars(st) { return /iron_bars(\[|$)/.test(st); }
function isSolidConnectable(st) {
  if (!st) return false;
  return !/(fence|wall|iron_bars|chain|lantern|trapdoor|slab)/.test(st);
}

/**
 * Generate a block-exact stamp containing:
 *  - INSIDE the Gothic arch: stone transverse arch ribs, horizontal timber tie/collar beams,
 *    vertical fence king-posts & queen-posts, fence cross-bracing, open trapdoor corbels,
 *    longitudinal ridge beam & side purlins, and hanging chains + lanterns.
 *  - OUTSIDE the Gothic arch: proud stepped gable bargeboard stairs & apex finials,
 *    jagged ridge cresting, eave corbels, and stepped or flying buttresses with pinnacles.
 */
export function gothicFrameSize(rawCfg = {}) {
  const cfg = defaultGothicFrame(rawCfg);
  const span = Math.max(5, Math.round(cfg.span));
  const rise = Math.max(4, Math.round(cfg.rise));
  const length = Math.max(4, Math.round(cfg.length));
  const wallH = Math.max(0, Math.round(cfg.wallHeight));
  const buttressMode = wallH >= 3 ? (cfg.buttresses || 'none') : 'none';
  const gap = Math.max(2, Math.min(10, Math.round(cfg.buttressGap || 2)));
  const padX = buttressMode === 'flying' ? gap + 3 : buttressMode === 'stepped' ? 3 : (cfg.exteriorTrim ? 1 : 0);
  const padZ = cfg.exteriorTrim ? 1 : 0;
  return [span + padX * 2, wallH + rise + (cfg.exteriorTrim ? 4 : 1), length + padZ * 2];
}

export function buildGothicFraming(rawCfg = {}) {
  const cfg = defaultGothicFrame(rawCfg);
  const pal = gothicFramePalette(cfg.paletteId);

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

  const padX = buttressMode === 'flying' ? gap + 3 : buttressMode === 'stepped' ? 3 : (cfg.exteriorTrim ? 1 : 0);
  const padZ = cfg.exteriorTrim ? 1 : 0;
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

  // Compute actual clear height inside the pointed arch cavity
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
  // Convert signed X offset from center into integer stamp X
  const toX = (dx) => Math.round(dx + W / 2 - 0.5);
  const centerXs = W % 2 === 1 ? [(W - 1) / 2] : [W / 2 - 1, W / 2];

  // Symmetric interior bay Z coordinates (staying clear of gable end walls)
  const baySpacing = Math.max(4, Math.min(12, Math.round(cfg.baySpacing || 6)));
  const bayZs = [];
  const zMin = padZ + Math.min(2, Math.floor((length - 1) / 2));
  const zMax = padZ + length - 1 - Math.min(2, Math.floor((length - 1) / 2));
  if (zMax <= zMin || length <= 7) {
    bayZs.push(Math.floor(D / 2));
  } else {
    const usable = zMax - zMin;
    const intervals = Math.max(1, Math.round(usable / baySpacing));
    for (let i = 0; i <= intervals; i++) {
      const z = Math.round(zMin + (usable * i) / intervals);
      if (!bayZs.includes(z)) bayZs.push(z);
    }
  }

  const wallInHalf = Math.max(1.5, wallSpan / 2 - 1.5);
  const wallOutHalf = wallSpan / 2;

  // ---------------------------------------------------------------- 1. INTERIOR DETAILS (beams, fences, ribs, lanterns)
  if ((cfg.interiorRibs || cfg.interiorBeams) && innerRise >= 3) {
    const yCollar = wallH + Math.max(1, Math.min(innerRise - 2, Math.round(innerRise * 0.28)));
    const collarHalf = innerHalf(yCollar - wallH + 0.5);
    const yUpper = innerRise >= 9 ? wallH + Math.round(innerRise * 0.58) : -1;
    const upperHalf = yUpper > 0 ? innerHalf(yUpper - wallH + 0.5) : 0;
    const yApex = wallH + innerRise - 1;

    for (const zb of bayZs) {
      // A. Interior transverse Gothic stone arch rib (proud 1 block inside the ceiling!)
      if (cfg.interiorRibs) {
        let prevXL = null;
        for (let r = 0; r < innerRise; r++) {
          const y = wallH + r;
          const ih = innerHalf(r + 0.5);
          const oh = outerHalf(r + 0.5);
          if (ih < 0.4) break;
          // Keep rib strictly inside the outer roof shell so it never pokes through exterior tiles
          const ribOff = Math.min(ih - 0.15, oh - Math.max(1.2, thickness * 0.85));
          if (ribOff < 0.2) continue;
          const xL = toX(-ribOff);
          const xR = toX(ribOff);
          if (xL >= xR) {
            for (const cx of centerXs) set(cx, y, zb, slab(pal.trimSlab, 'top'));
            break;
          }
          // Stone rib block against inner curve + smooth upside-down arch stair inside it
          set(xL, y, zb, mc(pal.trimBlock));
          set(xR, y, zb, mc(pal.trimBlock));
          if (prevXL !== null && xL > prevXL && xR - xL >= 3) {
            // Smooth stepped Gothic soffit underneath the arch step
            set(xL, y - 1, zb, stair(pal.trimStairs, 'west', 'top'), false);
            set(xR, y - 1, zb, stair(pal.trimStairs, 'east', 'top'), false);
          } else if (r === 0 && xR - xL >= 3) {
            set(xL + 1, y, zb, stair(pal.trimStairs, 'west', 'top'), false);
            set(xR - 1, y, zb, stair(pal.trimStairs, 'east', 'top'), false);
          }
          prevXL = xL;
        }
        // Keystone at interior apex
        for (const cx of centerXs) set(cx, yApex, zb, mc(pal.trimBlock));

        // Slim stone pilaster wall-shafts descending down the inner wall faces below each rib
        if (wallH >= 4) {
          const shaftOff = Math.max(1, Math.min(wallInHalf, innerHalf(0.5) - 0.35));
          const sxL = toX(-shaftOff), sxR = toX(shaftOff);
          const shaftBot = Math.max(1, wallH - Math.min(wallH - 1, 5));
          for (let y = shaftBot; y < wallH; y++) {
            set(sxL, y, zb, mc(pal.trimWall), false);
            set(sxR, y, zb, mc(pal.trimWall), false);
          }
          // Corbel stair at top of wall shaft supporting the arch springing
          if (sxR - sxL >= 3) {
            set(sxL + 1, wallH - 1, zb, stair(pal.trimStairs, 'west', 'top'), false);
            set(sxR - 1, wallH - 1, zb, stair(pal.trimStairs, 'east', 'top'), false);
          }
        }
      }

      // B. Interior timber tie-beams, fence king-posts / queen-posts, trapdoor brackets & lanterns
      if (cfg.interiorBeams && collarHalf >= 2.0) {
        const bxL = toX(-(collarHalf - 0.75));
        const bxR = toX(collarHalf - 0.75);
        if (bxR - bxL >= 2) {
          // Horizontal timber tie-beam across the pointed arch
          for (let x = bxL; x <= bxR; x++) set(x, yCollar, zb, logX(pal.beamLog));

          // Decorative hammerbeam corbels & open trapdoors bracing the beam ends
          if (yCollar > 1 && bxR - bxL >= 4) {
            set(bxL, yCollar - 1, zb, stair(pal.beamStairs, 'west', 'top'), false);
            set(bxR, yCollar - 1, zb, stair(pal.beamStairs, 'east', 'top'), false);
            // Diagonal fence knee-brace under the tie-beam
            set(bxL + 1, yCollar - 1, zb, mc(pal.beamFence), false);
            set(bxR - 1, yCollar - 1, zb, mc(pal.beamFence), false);
            if (yCollar > 2) {
              set(bxL, yCollar - 2, zb, mc(pal.beamTrapdoor, 'facing=east,half=top,open=true'), false);
              set(bxR, yCollar - 2, zb, mc(pal.beamTrapdoor, 'facing=west,half=top,open=true'), false);
            }
          }

          // Vertical FENCE king-post rising from tie-beam all the way to the pointed peak!
          for (let y = yCollar + 1; y < yApex; y++) {
            for (const cx of centerXs) set(cx, y, zb, mc(pal.beamFence));
          }

          // Flanking FENCE queen-posts + horizontal fence struts on wider pointed arches
          if (collarHalf >= 4.0) {
            const qOff = Math.max(2, Math.round(collarHalf * 0.45));
            const qL = toX(-qOff), qR = toX(qOff);
            for (let y = yCollar + 1; y < yApex; y++) {
              const ih = innerHalf(y - wallH + 0.5);
              if (qOff < ih - 0.9) {
                set(qL, y, zb, mc(pal.beamFence));
                set(qR, y, zb, mc(pal.beamFence));
              }
            }
            // Mid-height fence cross-brace linking king-post & queen-posts
            const yBrace = Math.round((yCollar + yApex) * 0.5);
            const braceHalf = innerHalf(yBrace - wallH + 0.5);
            if (yBrace > yCollar + 1 && yBrace < yApex - 1 && braceHalf >= qOff + 0.6) {
              for (let x = qL; x <= qR; x++) set(x, yBrace, zb, mc(pal.beamFence), false);
            }
          }

          // Upper collar beam on tall Gothic roofs (classic double-collar truss)
          if (yUpper > yCollar + 2 && upperHalf >= 2.0) {
            const uxL = toX(-(upperHalf - 0.8));
            const uxR = toX(upperHalf - 0.8);
            if (uxR - uxL >= 2) {
              for (let x = uxL; x <= uxR; x++) {
                // Keep fence king-post running cleanly through the center or tie into slab collar
                set(x, yUpper, zb, centerXs.includes(x) ? mc(pal.beamPlanks) : slab(pal.beamSlab, 'top'));
              }
            }
          }

          // Hanging chain & lantern from center of tie-beam into the hall
          if (cfg.lanterns && yCollar >= 4) {
            const drop = Math.min(3, Math.max(1, Math.floor((yCollar - 2) * 0.35)));
            const cx = centerXs[0];
            for (let d = 1; d < drop; d++) set(cx, yCollar - d, zb, mc(pal.chain, 'axis=y'), false);
            set(cx, yCollar - drop, zb, mc(pal.lantern, 'hanging=true'), false);
          }
        }
      }
    }

    // C. Longitudinal interior ridge beam & side fence purlins linking bays inside the roof
    if (cfg.interiorBeams && bayZs.length >= 2) {
      const zA = bayZs[0], zB = bayZs[bayZs.length - 1];
      const ridgeY = Math.max(wallH + 1, yApex - 1);
      for (let z = zA; z <= zB; z++) {
        // Interior timber ridge beam tucked under the pointed peak
        for (const cx of centerXs) {
          set(cx, ridgeY, z, z % 2 === 0 ? slab(pal.beamSlab, 'top') : mc(pal.beamFence), false);
        }
        // Longitudinal side fence purlins connecting bays at collar height
        if (collarHalf >= 3.2) {
          const pL = toX(-(collarHalf - 0.85));
          const pR = toX(collarHalf - 0.85);
          set(pL, yCollar, z, mc(pal.beamFence), false);
          set(pR, yCollar, z, mc(pal.beamFence), false);
        }
      }
    }
  }

  // ---------------------------------------------------------------- 2. EXTERIOR ROOF TRIM (gable bargeboards, finials, ridge cresting)
  if (cfg.exteriorTrim) {
    // A. Proud stepped gable bargeboards on front (+Z = D-1) and/or back (-Z = 0)
    const gableZs = [];
    if (cfg.gableEnds === 'both' || cfg.gableEnds === 'back') gableZs.push(0);
    if (cfg.gableEnds === 'both' || cfg.gableEnds === 'front') gableZs.push(D - 1);
    for (const zg of gableZs) {
      let prevXL = null;
      for (let r = 0; r < rise; r++) {
        const y = wallH + r;
        const oh = outerHalf(r + 0.5);
        const xL = toX(-oh);
        const xR = toX(oh);
        if (xL >= xR) {
          for (const cx of centerXs) set(cx, y, zg, mc(pal.trimBlock));
          break;
        }
        set(xL, y, zg, stair(pal.trimStairs, 'east', 'bottom'));
        set(xR, y, zg, stair(pal.trimStairs, 'west', 'bottom'));
        // Inverted gable overhang stair underneath each inward step
        if (prevXL !== null && xL > prevXL && xR - xL >= 2) {
          set(xL, y - 1, zg, stair(pal.trimStairs, 'west', 'top'), false);
          set(xR, y - 1, zg, stair(pal.trimStairs, 'east', 'top'), false);
        }
        prevXL = xL;
      }
      // Pointed gable apex finial / Gothic spire cross
      const cx = centerXs[0];
      set(cx, wallH + rise, zg, mc(pal.trimWall));
      set(cx, wallH + rise + 1, zg, mc(pal.trimWall));
      set(cx, wallH + rise + 2, zg, mc(pal.iron));
      if (W >= 9 && cx > 0 && cx < W - 1) {
        set(cx - 1, wallH + rise, zg, slab(pal.trimSlab, 'bottom'), false);
        set(cx + 1, wallH + rise, zg, slab(pal.trimSlab, 'bottom'), false);
      }
    }

    // B. Exterior ridge cresting along the top spine (visible silhouette from outside!)
    const cx = centerXs[0];
    for (let z = padZ; z < padZ + length; z++) {
      const crest = (z - padZ) % 2 === 0 ? mc(pal.trimWall) : slab(pal.trimSlab, 'bottom');
      set(cx, wallH + rise, z, crest);
      if ((z - padZ) % 4 === 0) set(cx, wallH + rise + 1, z, mc(pal.iron), false);
    }

    // C. Exterior eave corbel brackets tucked beneath the roof overhang
    if (wallH >= 3) {
      const eL = toX(-(wallOutHalf + 0.5));
      const eR = toX(wallOutHalf + 0.5);
      for (let z = padZ; z < padZ + length; z += 2) {
        set(eL, wallH - 1, z, stair(pal.trimStairs, 'east', 'top'), false);
        set(eR, wallH - 1, z, stair(pal.trimStairs, 'west', 'top'), false);
      }
    }
  }

  // ---------------------------------------------------------------- 3. EXTERIOR BUTTRESSES (flying or stepped, aligned with interior bays!)
  if (buttressMode === 'flying' || buttressMode === 'stepped') {
    for (const zb of bayZs) {
      for (const side of [-1, 1]) {
        const towardWall = side < 0 ? 'east' : 'west';
        const awayWall = side < 0 ? 'west' : 'east';
        if (buttressMode === 'stepped') {
          // Compact stepped stone buttress hugging the exterior wall
          const d1 = toX(side * (wallOutHalf + 0.5));
          const d2 = toX(side * (wallOutHalf + 1.5));
          const midH = Math.max(2, Math.round(wallH * 0.45));
          // Outer lower tier
          for (let y = 0; y < midH; y++) set(d2, y, zb, mc(pal.buttressBlock));
          set(d2, midH, zb, stair(pal.buttressStairs, towardWall, 'bottom'));
          // Inner full-height pier + pinnacle wall
          for (let y = 0; y < wallH; y++) set(d1, y, zb, mc(pal.buttressBlock));
          set(d1, wallH, zb, mc(pal.buttressWall));
          set(d1, wallH + 1, zb, mc(pal.trimWall));
          set(d1, wallH + 2, zb, mc(pal.iron));
        } else {
          // Classic High Gothic FLYING BUTTRESS with open air under the flyer arch + tall pinnacle!
          const pIn = toX(side * (wallOutHalf + gap + 0.5));  // outer pier inner column
          const pOut = toX(side * (wallOutHalf + gap + 1.5)); // outer pier outer step

          // 1. Stepped outer buttress pier (free-standing outside the side wall or aisle!)
          const stepH = Math.max(2, Math.round(wallH * 0.48));
          for (let y = 0; y < stepH; y++) set(pOut, y, zb, mc(pal.buttressBlock));
          set(pOut, stepH, zb, stair(pal.buttressStairs, towardWall, 'bottom'));
          // Plinth trim at ground
          set(pIn, 0, zb, mc(pal.trimBlock));
          set(pOut, 0, zb, mc(pal.trimBlock));
          for (let y = 1; y <= wallH + 1; y++) set(pIn, y, zb, mc(pal.buttressBlock));

          // 2. Tall Gothic pinnacle crowning the outer pier
          set(pIn, wallH + 2, zb, mc(pal.buttressWall));
          set(pIn, wallH + 3, zb, mc(pal.trimWall));
          set(pIn, wallH + 4, zb, mc(pal.iron));

          // Helper to draw one flying arch bridging from outer pier -> upper wall
          const drawFlyer = (wallLandingY, withTracery) => {
            const drop = Math.min(gap - 1, Math.max(1, Math.round(gap * 0.6)));
            for (let g = 0; g < gap; g++) {
              const gx = toX(side * (wallOutHalf + 0.5 + g));
              const fy = wallLandingY - Math.round((g / Math.max(1, gap - 1)) * drop);
              // Top sloped arch course climbing toward the wall
              set(gx, fy, zb, stair(pal.buttressStairs, towardWall, 'bottom'));
              // Arch soffit underneath (upside-down stairs at ends, slab in middle)
              const soffit = g === 0
                ? stair(pal.trimStairs, towardWall, 'top')
                : g === gap - 1
                  ? stair(pal.trimStairs, awayWall, 'top')
                  : slab(pal.trimSlab, 'top');
              set(gx, fy - 1, zb, soffit);
              // Slim openwork stone wall & iron bar tracery under the flyer (leaving open air beneath!)
              if (withTracery && fy >= 4) {
                set(gx, fy - 2, zb, g % 2 === 0 ? mc(pal.iron) : mc(pal.buttressWall), false);
              }
            }
          };

          // 3. Upper flying arch into the roof springing / clerestory
          drawFlyer(wallH, true);

          // 4. Second lower flying arch on tall cathedral walls
          if (wallH >= 11) {
            drawFlyer(Math.round(wallH * 0.66), false);
          }
        }
      }
    }
  }

  // ---------------------------------------------------------------- 4. Auto-connect fences, stone walls & iron bars
  const DIRS = [
    ['north', 0, -1],
    ['south', 0, 1],
    ['east', 1, 0],
    ['west', -1, 0],
  ];
  const entries = Object.entries(b);
  for (const [k, st] of entries) {
    const fence = isFence(st), wall = isWall(st), bars = isBars(st);
    if (!fence && !wall && !bars) continue;
    const [x, y, z] = k.split(',').map(Number);
    const props = [];
    if (wall) props.push('up=true');
    const hasAbove = !!b[key(x, y + 1, z)];
    for (const [dir, dx, dz] of DIRS) {
      const nb = b[key(x + dx, y, z + dz)];
      if (!nb) continue;
      const connects =
        (fence && (isFence(nb) || isSolidConnectable(nb))) ||
        (wall && (isWall(nb) || isSolidConnectable(nb))) ||
        (bars && (isBars(nb) || isSolidConnectable(nb)));
      if (connects) props.push(`${dir}=${wall ? (hasAbove ? 'tall' : 'low') : 'true'}`);
    }
    const baseId = st.split('[')[0];
    b[k] = props.length ? `${baseId}[${props.join(',')}]` : baseId;
  }

  return stamp;
}
