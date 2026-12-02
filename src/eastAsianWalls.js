// Parametric Modular East Asian Fortified Wall & Ishigaki Rampart Engine:
// Generates thick, height-adaptive East Asian castle walls (battered ishigaki stone talus with
// organic vertical weathered stone gradients, white shikkui plaster dobei breastwork, crimson/cedar
// pilasters, sama arrow loopholes, sweeping ceramic-tile coping eaves, carved vaulted internal
// patrol corridors on tall walls, otemon gate archways, and terraced mountain Great Wall steps).
// Shares the standardized flush connector spec with fortifiedWalls.js so all 8 shapes snap cleanly!

import { newStamp, key } from './stampData.js';
import { hash01 } from './palettes.js';
import { WALL_PLANS, fortifiedWallSpec, wallHeightTier } from './fortifiedWalls.js';
import { eastAsianFramePalette, autoConnectEastAsianStamp } from './eastAsianDetails.js';

export { WALL_PLANS };

// Vertical weathered ishigaki stone gradients for each East Asian palette (all valid vanilla 1.21.4 - 26.3 blocks).
export const EA_WALL_GRADIENTS = {
  'kyoto-crimson': [
    [0.00, [['cobbled_deepslate', 42], ['mossy_cobblestone', 34], ['deepslate_bricks', 24]]],
    [0.34, [['mossy_stone_bricks', 34], ['cobblestone', 30], ['stone_bricks', 36]]],
    [0.70, [['stone_bricks', 46], ['cracked_stone_bricks', 20], ['andesite', 34]]],
    [1.00, [['polished_andesite', 42], ['andesite', 30], ['tuff_bricks', 28]]],
  ],
  'imperial-jade': [
    [0.00, [['mossy_stone_bricks', 38], ['stone_bricks', 34], ['cobbled_deepslate', 28]]],
    [0.34, [['stone_bricks', 42], ['andesite', 32], ['sandstone', 26]]],
    [0.70, [['sandstone', 48], ['smooth_sandstone', 32], ['stone_bricks', 20]]],
    [1.00, [['smooth_sandstone', 50], ['cut_sandstone', 30], ['quartz_block', 20]]],
  ],
  'sakura-zen': [
    [0.00, [['blackstone', 40], ['cobbled_deepslate', 36], ['mossy_cobblestone', 24]]],
    [0.34, [['cobbled_deepslate', 36], ['tuff_bricks', 36], ['deepslate_bricks', 28]]],
    [0.70, [['tuff_bricks', 44], ['polished_tuff', 34], ['andesite', 22]]],
    [1.00, [['polished_tuff', 42], ['andesite', 34], ['polished_andesite', 24]]],
  ],
  'golden-temple': [
    [0.00, [['cobbled_deepslate', 34], ['mud_bricks', 38], ['mossy_cobblestone', 28]]],
    [0.34, [['mud_bricks', 48], ['packed_mud', 26], ['bricks', 26]]],
    [0.70, [['mud_bricks', 34], ['sandstone', 40], ['smooth_sandstone', 26]]],
    [1.00, [['smooth_sandstone', 48], ['sandstone', 32], ['cut_sandstone', 20]]],
  ],
};

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const mc = (id, props = '') => `minecraft:${id}${props ? `[${props}]` : ''}`;
const stair = (id, facing, half = 'bottom') => mc(id, `facing=${facing},half=${half},shape=straight`);
const slab = (id, type = 'bottom') => mc(id, `type=${type}`);
const logY = (id) => (id.endsWith('_log') || id.endsWith('_wood') || id.endsWith('_stem') ? mc(id, 'axis=y') : mc(id));

function smoothNoise3D(x, y, z, seed) {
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

export function pickEastAsianWallGradient(paletteId, x, y, z, wallH, seed = 5011, heightBias = 0) {
  const bands = EA_WALL_GRADIENTS[paletteId] || EA_WALL_GRADIENTS['kyoto-crimson'];
  const baseT = clamp(y / Math.max(1, wallH), 0, 1);
  const patch = smoothNoise3D(x / 4.0, y / 2.6, z / 4.0, seed + 29);
  const fine = hash01(x, y, z, seed + 107);
  const t = clamp(baseT + (patch - 0.5) * 0.28 + (fine - 0.5) * 0.10 + heightBias, 0, 1);

  let lo = bands[0], hi = bands[bands.length - 1];
  for (let i = 0; i < bands.length - 1; i++) {
    if (t >= bands[i][0] && t <= bands[i + 1][0]) { lo = bands[i]; hi = bands[i + 1]; break; }
  }
  const f = clamp((t - lo[0]) / Math.max(1e-5, hi[0] - lo[0]), 0, 1);
  const weights = new Map();
  for (const [id, w] of lo[1]) weights.set(id, (weights.get(id) || 0) + w * (1 - f));
  for (const [id, w] of hi[1]) weights.set(id, (weights.get(id) || 0) + w * f);

  let total = 0;
  for (const w of weights.values()) total += w;
  let r = hash01(x, y, z, seed + 353) * total;
  let picked = 'stone_bricks';
  for (const [id, w] of weights.entries()) {
    picked = id;
    r -= w;
    if (r <= 0) break;
  }
  return mc(picked);
}

export function eastAsianWallTier(wallH, thickness) {
  const base = wallHeightTier(wallH, thickness);
  const labels = {
    1: 'Tsukiji-bei courtyard wall',
    2: 'Ishigaki & white dobei rampart',
    3: '2-tier vaulted ishigaki garrison',
    4: 'Monumental Great Wall citadel',
  };
  return { ...base, label: labels[base.tier] || base.label };
}

export function eastAsianWallSpec(rawCfg = {}) {
  const sp = fortifiedWallSpec({
    ...rawCfg,
    paletteId: rawCfg.paletteId || 'kyoto-crimson',
  });
  return { ...sp, tier: eastAsianWallTier(sp.H, sp.T) };
}

export function eastAsianWallSize(rawCfg = {}) {
  const sp = eastAsianWallSpec(rawCfg);
  return [sp.W, sp.totalH, sp.D];
}

function cardinalDirs(nx, nz) {
  if (Math.abs(nx) >= Math.abs(nz)) {
    return nx >= 0 ? { away: 'east', toward: 'west' } : { away: 'west', toward: 'east' };
  }
  return nz >= 0 ? { away: 'south', toward: 'north' } : { away: 'north', toward: 'south' };
}

// Build the full block-exact East Asian fortified wall segment stamp!
export function buildEastAsianWall(rawCfg = {}) {
  const sp = eastAsianWallSpec(rawCfg);
  const pal = eastAsianFramePalette(sp.paletteId);
  const { W, totalH, D, H, T, halfT, parapetH, stepRise, tier, edges, connectors, bastions, gate, baySpacing, seed, paletteId } = sp;

  const stamp = newStamp(rawCfg.name || `East Asian ${sp.plan} wall`, [W, totalH, D]);
  const b = stamp.blocks;
  const set = (x, y, z, st, overwrite = true) => {
    const xi = Math.round(x), yi = Math.round(y), zi = Math.round(z);
    if (xi < 0 || yi < 0 || zi < 0 || xi >= W || yi >= totalH || zi >= D) return;
    const k = key(xi, yi, zi);
    if (!overwrite && b[k] !== undefined) return;
    b[k] = st;
  };

  // Query centerline field (matching fortifiedWalls.js exact connector & junction geometry)
  const sampleField = (x, z) => {
    let bestD = Infinity, bestSigned = 0, bestNx = 0, bestNz = -1, bestU = 0, bestDoubleOuter = false;
    let onJunction = false, hitsInsideCore = 0;

    for (const e of edges) {
      const px = x - e.ax, pz = z - e.az;
      const proj = clamp((px * e.dx + pz * e.dz) / (e.len * e.len), 0, 1);
      const qx = e.ax + proj * e.dx, qz = e.az + proj * e.dz;
      const vx = x - qx, vz = z - qz;
      const d = Math.hypot(vx, vz);
      const s = vx * e.nx + vz * e.nz;
      if (d <= halfT - 0.65) hitsInsideCore++;
      if (d < bestD - 1e-4 || (Math.abs(d - bestD) <= 1e-4 && s > bestSigned)) {
        bestD = d; bestSigned = s;
        if (d > 0.25) {
          const sign = s >= 0 ? 1 : -1;
          bestNx = (vx / d) * sign; bestNz = (vz / d) * sign;
        } else { bestNx = e.nx; bestNz = e.nz; }
        bestU = e.uStart + proj * e.len;
        bestDoubleOuter = !!e.doubleOuter;
      }
    }
    if (hitsInsideCore >= 1 && bestD >= halfT - 0.65) onJunction = true;
    else if (hitsInsideCore >= 2) onJunction = true;

    let inBastion = false, bastionDist = Infinity, bastionCrown = 0, bastionNx = 0, bastionNz = -1;
    for (const bn of bastions) {
      const vx = x - bn.cx, vz = z - bn.cz;
      const bd = Math.hypot(vx, vz);
      if (bd <= bn.radius + 1.05 && bd < bastionDist) {
        bastionDist = bd; bastionCrown = bn.crownBonus || 0;
        if (bd > 0.1) { bastionNx = vx / bd; bastionNz = vz / bd; }
        if (bd <= bn.radius + 0.25) inBastion = true;
      }
    }

    let nearConnector = false;
    for (const c of connectors) {
      if ((c.edge === 'west' && x <= 1) || (c.edge === 'east' && x >= W - 2) ||
          (c.edge === 'north' && z <= 1) || (c.edge === 'south' && z >= D - 2)) {
        if (Math.hypot(x - c.x, z - c.z) <= halfT + 2.2) { nearConnector = true; break; }
      }
    }

    let localH = H;
    let stepStairRise = 0;
    if (sp.plan === 'stepped') {
      const stages = 3;
      const stageW = W / stages;
      const stIdx = Math.min(stages - 1, Math.floor(x / stageW));
      const stepDelta = Math.round((stepRise * stIdx) / (stages - 1));
      localH = H + stepDelta;
      if (stIdx < stages - 1) {
        const nextDelta = Math.round((stepRise * (stIdx + 1)) / (stages - 1));
        const dH = Math.max(1, nextDelta - stepDelta);
        const nextEdgeX = Math.floor((stIdx + 1) * stageW);
        const distToEdge = nextEdgeX - x;
        if (distToEdge >= 1 && distToEdge <= dH) stepStairRise = dH - distToEdge + 1;
      }
    }

    return {
      d: bestD, signed: bestSigned,
      isOuter: bestDoubleOuter ? bestD >= halfT - 0.55 : bestSigned >= 0,
      nx: bestNx, nz: bestNz, u: bestU, doubleOuter: bestDoubleOuter,
      onJunction, inBastion, bastionDist, bastionCrown, bastionNx, bastionNz,
      nearConnector, localH, stepStairRise,
    };
  };

  // Carved vaulted internal garrison patrol galleries on tall thick walls!
  const galHalf = T >= 9 ? 1.55 : 1.15;
  const galleries = [];
  if (tier.galleries >= 1) {
    const g1Floor = Math.max(tier.plinthH + 1, Math.round(H * 0.42));
    if (g1Floor + 5 < H) galleries.push({ floorY: g1Floor, ceilY: g1Floor + 3 });
  }
  if (tier.galleries >= 2) {
    const g2Floor = Math.max((galleries[0]?.ceilY || 10) + 3, Math.round(H * 0.70));
    if (g2Floor + 4 < H) galleries.push({ floorY: g2Floor, ceilY: g2Floor + 3 });
  }

  for (let x = 0; x < W; x++) {
    for (let z = 0; z < D; z++) {
      const f = sampleField(x, z);
      const lh = f.localH;
      const outerBoundary = halfT + 0.35;
      const reliefBoundary = halfT + 1.35;
      const inWallCore = f.d <= outerBoundary;
      const inOuterRelief = !inWallCore && f.d <= reliefBoundary && (f.isOuter || f.doubleOuter);
      const inBastionCore = f.inBastion;
      const inBastionRelief = !inBastionCore && f.bastionDist <= halfT + 2.25;
      if (!inWallCore && !inOuterRelief && !inBastionCore && !inBastionRelief) continue;

      const useBastionDir = (inBastionCore || inBastionRelief) && !inWallCore;
      const dir = cardinalDirs(useBastionDir ? f.bastionNx : f.nx, useBastionDir ? f.bastionNz : f.nz);

      const uRound = Math.round(f.u);
      const bayMod = ((uRound % baySpacing) + baySpacing) % baySpacing;
      const isPillar = !f.nearConnector && !f.onJunction && bayMod === 0;
      const bayCenter = Math.floor(baySpacing / 2);
      const isLoophole = !f.nearConnector && !f.onJunction && bayMod === bayCenter;
      const isNiche = !f.nearConnector && !f.onJunction && Math.abs(bayMod - bayCenter) <= 1;

      // Height where battered stone ishigaki transitions into white shikkui plaster dobei breastwork!
      const ishigakiTop = tier.tier === 1
        ? Math.max(2, Math.round(lh * 0.36))
        : Math.max(4, lh - 3);
      const batterH = Math.min(ishigakiTop, tier.plinthH + (tier.tier >= 3 ? 2 : 1));

      let inGateOpening = false, isGateCheekPier = false, isGateArchFrame = false;
      if (gate) {
        const gdx = Math.abs(x - gate.cx);
        const halfArch = gate.archW / 2;
        if (gdx <= halfArch + 0.1) inGateOpening = true;
        else if (gdx <= halfArch + 1.1) isGateArchFrame = true;
        else if (gdx <= halfArch + 2.1 && Math.abs(z - gate.cz) <= halfT + 1.5) isGateCheekPier = true;
      }

      // ------------------------------------------------------------------
      // A. OUTER RELIEF LAYER: battered ishigaki talus, crimson pilasters, dougong brackets & sweeping ceramic tile eave!
      // ------------------------------------------------------------------
      if (inOuterRelief || (inBastionRelief && !inWallCore)) {
        // 1. Battered sloped ishigaki stone talus skirt (keep gate archway ground clear!)
        if (!inGateOpening) {
          for (let y = 0; y < batterH; y++) {
            if (y === batterH - 1) {
              set(x, y, z, stair(pal.stoneStairs, dir.toward, 'bottom'));
            } else {
              const st = y === 0 ? mc(pal.stoneDark) : pickEastAsianWallGradient(paletteId, x, y, z, lh, seed, -0.2);
              set(x, y, z, st);
            }
          }
        }

        // 2. Heavy crimson-trimmed Otemon gate cheek-piers
        if (isGateCheekPier && f.isOuter) {
          for (let y = batterH; y < lh; y++) {
            set(x, y, z, y >= ishigakiTop ? logY(pal.pillarLog) : pickEastAsianWallGradient(paletteId, x, y, z, lh, seed, 0));
          }
        }

        // 3. Rhythmic stepped stone buttresses + vermilion upper pilasters
        if (isPillar && !inGateOpening) {
          for (let y = batterH; y < lh - 1; y++) {
            if (y < ishigakiTop) {
              set(x, y, z, pickEastAsianWallGradient(paletteId, x, y, z, lh, seed, -0.05));
            } else {
              set(x, y, z, logY(pal.pillarLog));
            }
          }
        }

        // 4. Overhanging Dougong Bracket Course + White-Plaster Dobei Breastwork + Sweeping Curved Ceramic Tile Eave!
        const eaveY = lh + Math.max(1, parapetH - 1);
        if (tier.tier >= 2) {
          // Tiered crimson dougong corbel brackets at y = lh - 1
          if (uRound % 2 === 0 || isPillar || f.nearConnector) {
            set(x, lh - 1, z, stair(pal.pillarStairs, dir.toward, 'top'));
          }
          // Projecting timber fascia + curved tile eave overhanging the outer plaster wall!
          set(x, lh, z, mc(pal.beamPlanks));
          // Sloped ceramic roof tile eave lip capping the dobei parapet!
          set(x, eaveY, z, stair(pal.roofStairs, dir.toward, 'bottom'));
          // Hanging warm crimson lantern under every pillar bay!
          if (isPillar && !inGateOpening && lh >= 10) {
            set(x, lh - 2, z, mc(pal.lantern, 'hanging=true'));
          }
          // Monumental Tier 4: raised ceramic-tiled yagura turret pinnacles crowning every buttress pillar!
          if (tier.pinnacles && isPillar) {
            set(x, eaveY + 1, z, mc(pal.ridgeBlock));
            set(x, eaveY + 2, z, mc(pal.finialBlock));
            set(x, eaveY + 3, z, slab(pal.finialSlab, 'bottom'));
          }
        } else {
          // Tier 1 tsukiji-bei courtyard wall: projecting ceramic tile eave drip-edge flush with parapet roof!
          set(x, eaveY, z, stair(pal.roofStairs, dir.toward, 'bottom'));
        }
        continue;
      }

      // ------------------------------------------------------------------
      // B. MAIN THICK WALL CORE & BASTION BODY (ishigaki gradient, internal vaulted patrol corridor & wall-walk)
      // ------------------------------------------------------------------
      const isOuterSkin = f.d >= halfT - 0.55 && (f.isOuter || f.doubleOuter) && !inBastionCore;
      const isOuterDeep = f.d >= halfT - 1.55 && f.d < halfT - 0.55 && (f.isOuter || f.doubleOuter) && !inBastionCore;
      const isInnerSkin = f.d >= halfT - 0.55 && !f.isOuter && !f.doubleOuter && !inBastionCore;
      const isBastionRim = inBastionCore && f.bastionDist >= halfT + 0.1;

      for (let y = 0; y < lh; y++) {
        // 1. Otemon Castle Gatehouse vaulted archway cutout
        if (gate && inGateOpening) {
          const gdx = Math.abs(x - gate.cx);
          const halfW = gate.archW / 2;
          const springY = Math.round(gate.archH * 0.62);
          const archCutY = y <= springY
            ? true
            : ((gdx / Math.max(0.5, halfW)) ** 2 + ((y - springY) / Math.max(1, gate.archH - springY)) ** 2) < 0.94;
          if (y < gate.archH && archCutY) {
            const atGatePlane = Math.abs(Math.abs(z - gate.cz) - (halfT - 0.5)) <= 0.65;
            if (atGatePlane && y >= Math.max(3, gate.archH - 2)) {
              set(x, y, z, y === gate.archH - 1 ? mc(pal.pillarPlanks) : mc(pal.iron));
            }
            continue;
          }
          if (y === gate.archH && Math.abs(z - gate.cz) >= halfT - 1) {
            set(x, y, z, mc(pal.pillarPlanks));
            continue;
          }
        }
        if (gate && isGateArchFrame && y < gate.archH && Math.abs(z - gate.cz) >= halfT - 0.5) {
          set(x, y, z, logY(pal.pillarLog));
          continue;
        }

        // 2. Carved INTERNAL VAULTED GARRISON PATROL GALLERY (H >= 16, T >= 7!)
        let inGallery = false;
        if (!inBastionCore && !inGateOpening && f.d <= galHalf) {
          for (const g of galleries) {
            if (y > g.floorY && y <= g.ceilY) {
              if (y === g.ceilY && f.d > 0.65) {
                set(x, y, z, stair(pal.beamStairs, dir.away, 'top'));
                inGallery = true;
              } else {
                if (y === g.ceilY && f.d <= 0.55 && bayMod === bayCenter) {
                  set(x, y, z, mc(pal.lantern, 'hanging=true'));
                }
                inGallery = true;
              }
              break;
            }
            if (y === g.floorY) {
              set(x, y, z, mc(pal.stoneDark));
              inGallery = true;
              break;
            }
          }
        }
        if (inGallery) continue;

        // 3. Outer Face Architectural Relief: White Shikkui Plaster Upper Band + Timber Framing + Recessed Stone Niches!
        if (isOuterSkin && !inGateOpening && !isGateArchFrame && !isGateCheekPier && y >= batterH) {
          if (y >= ishigakiTop) {
            // Crisp white shikkui plaster gallery band with vermilion timber pillars & dark sama arrow slits!
            if (isPillar) {
              set(x, y, z, logY(pal.pillarLog));
            } else if (isLoophole && y === ishigakiTop + 1) {
              set(x, y, z, mc(pal.iron));
            } else {
              set(x, y, z, mc(pal.plasterBlock));
            }
            continue;
          } else if (tier.blindArches && isNiche && y >= batterH + 1 && y <= ishigakiTop - 2) {
            // Recessed stone relief bays inside the tall ishigaki face for rich 3D shadow volume!
            if (y === ishigakiTop - 2) {
              set(x, y, z, isLoophole ? slab(pal.stoneSlab, 'top') : stair(pal.stoneStairs, dir.toward, 'top'));
            } else if (y === batterH + 1) {
              set(x, y, z, stair(pal.stoneStairs, dir.toward, 'bottom'));
            } else if (isLoophole) {
              set(x, y, z, mc(pal.iron));
            }
            continue;
          }
        }

        // 4. Inner Courtyard Face: Timber-Framed Relieving Bays!
        if (isInnerSkin && tier.innerArches && !inGateOpening && !isGateArchFrame && !f.nearConnector && !f.onJunction) {
          const innerTop = galleries.length ? galleries[0].floorY - 1 : lh - 3;
          if (innerTop >= 5 && isNiche && y >= 1 && y <= innerTop) {
            if (y === innerTop) {
              set(x, y, z, isLoophole ? slab(pal.beamSlab, 'top') : stair(pal.beamStairs, dir.toward, 'top'));
              continue;
            }
            continue;
          }
        }

        // 5. Standard Solid Weathered Ishigaki Gradient Masonry + Paved Stone Wall-Walk
        if (y === lh - 1) {
          const walkMat = f.d <= 0.65 && (uRound % 2 === 0)
            ? mc(pal.chiseled)
            : pickEastAsianWallGradient(paletteId, x, y, z, lh, seed, 0.16);
          set(x, y, z, walkMat);
        } else {
          const recessBias = isOuterDeep ? -0.15 : 0;
          set(x, y, z, pickEastAsianWallGradient(paletteId, x, y, z, lh, seed, recessBias));
        }
      }

      // ------------------------------------------------------------------
      // C. UPPER WHITE-PLASTER DOBEI PARAPET, CURVED CERAMIC TILE COPING ROOF, BASTIONS & STEPPED STAIRS (y >= lh)
      // ------------------------------------------------------------------
      if (sp.plan === 'stepped' && f.stepStairRise > 0 && f.d <= halfT - 1.0) {
        for (let k = 0; k < f.stepStairRise - 1; k++) {
          set(x, lh + k, z, pickEastAsianWallGradient(paletteId, x, lh + k, z, lh, seed, 0.14));
        }
        set(x, lh + f.stepStairRise - 1, z, stair(pal.stoneStairs, 'east', 'bottom'));
      }

      // Outer white-plaster dobei parapet wall crowned with a continuous ceramic-tile ridge roof!
      if (isOuterSkin) {
        const topP = lh + Math.max(1, parapetH - 1);
        for (let y = lh; y <= topP; y++) {
          if (y === topP) {
            set(x, y, z, mc(pal.roofBlock));
            set(x, y + 1, z, isPillar ? mc(pal.ridgeBlock) : slab(pal.ridgeSlab, 'bottom'));
          } else if (isPillar || f.nearConnector) {
            set(x, y, z, logY(pal.pillarLog));
          } else if (isLoophole && y === lh + 1) {
            // Iconic castle sama arrow/musket loophole pierced cleanly through the white plaster parapet!
            set(x, y, z, mc(pal.iron));
          } else {
            set(x, y, z, mc(pal.plasterBlock));
          }
        }
      }

      // Inner overhanging tile coping drip-edge just inside the outer dobei breastwork
      if (isOuterDeep) {
        const topP = lh + Math.max(1, parapetH - 1);
        set(x, topP, z, stair(pal.roofStairs, dir.away, 'bottom'));
      }

      // Projecting Corner / Salient Yagura Bastion Drum with Plaster Parapet & Tile Crown
      if (isBastionRim && !inWallCore) {
        const bTop = lh + Math.max(1, parapetH - 1) + f.bastionCrown;
        const ang = Math.round((Math.atan2(f.bastionNz, f.bastionNx) * 180) / Math.PI / 22.5);
        const isBastPillar = ((ang % 3) + 3) % 3 === 0;
        for (let y = lh; y <= bTop; y++) {
          if (y === bTop) {
            set(x, y, z, mc(pal.roofBlock));
            set(x, y + 1, z, isBastPillar ? mc(pal.finialBlock) : slab(pal.ridgeSlab, 'bottom'));
          } else {
            set(x, y, z, isBastPillar ? logY(pal.pillarLog) : mc(pal.plasterBlock));
          }
        }
      }

      // Inner Courtyard Safety Timber Railing & Warm Lantern Posts along the wall-walk
      if (isInnerSkin && !f.onJunction) {
        set(x, lh, z, mc(pal.beamPlanks));
        set(x, lh + 1, z, isPillar ? logY(pal.pillarLog) : mc(pal.pillarFence));
        if (sp.hasLanterns && isPillar) {
          set(x, lh + 2, z, mc(pal.lantern));
        }
      }
    }
  }

  autoConnectEastAsianStamp(b);
  return stamp;
}
