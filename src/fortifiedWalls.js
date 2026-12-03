// Parametric Modular Fortified Wall Segment Engine:
// Generates thick, deeply detailed, height-adaptive Gothic fortified wall segments
// with smooth per-voxel vertical weathered block gradients and standardized open
// connectors so Flat, L-Corner, T-Junction, 45° Diagonal, S-Chicane, U-Bastion,
// Portcullis Gate, and Terraced Hillside segments snap seamlessly together.
// Pure JS (no Three.js) so it works in the browser, Web Worker, and Node tests.

import { newStamp, key } from './stampData.js';
import { hash01 } from './palettes.js';

export const WALL_PLANS = [
  { id: 'random',     label: '🎲 Any',       title: 'Random Fortified Wall' },
  { id: 'straight',   label: '━ Flat',       title: 'Flat Curtain Wall' },
  { id: 'l-corner',   label: '┗ L-Corner',   title: 'L-Shape Bastion Corner' },
  { id: 't-junction', label: '┳ T-Hub',      title: 'T-Junction Fortified Hub' },
  { id: 'diagonal',   label: '╱ 45° Diag',   title: '45° Angled Curtain Wall' },
  { id: 's-curve',    label: '∿ S-Chicane',  title: 'S-Curve Chicane Wall' },
  { id: 'u-bastion',  label: '⊓ U-Bastion',  title: 'U-Salient Artillery Bastion' },
  { id: 'gate-wall',  label: '⛩ Gate Wall',  title: 'Portcullis Gate Wall' },
  { id: 'stepped',    label: '▁▃▆ Stepped',  title: 'Terraced Hillside Wall' },
];

const VALID_WALL_PLANS = WALL_PLANS.map((p) => p.id).filter((id) => id !== 'random');

// Multi-band vertical block gradients per Gothic palette (all valid vanilla 1.21.4 - 26.3 blocks).
// Each band has [heightStop 0..1, [[blockId, weight], ...]].
export const WALL_GRADIENTS = {
  'dark-gothic': [
    [0.00, [['blackstone', 32], ['polished_blackstone_bricks', 32], ['cobbled_deepslate', 22], ['deepslate', 14]]],
    [0.30, [['deepslate_bricks', 42], ['cracked_deepslate_bricks', 20], ['cobbled_deepslate', 22], ['polished_deepslate', 16]]],
    [0.66, [['tuff_bricks', 38], ['deepslate_bricks', 28], ['tuff', 20], ['polished_tuff', 14]]],
    [1.00, [['tuff_bricks', 38], ['polished_tuff', 22], ['stone_bricks', 24], ['andesite', 16]]],
  ],
  'blackstone-blood': [
    [0.00, [['blackstone', 44], ['polished_blackstone', 22], ['smooth_basalt', 18], ['cracked_polished_blackstone_bricks', 16]]],
    [0.35, [['polished_blackstone_bricks', 48], ['cracked_polished_blackstone_bricks', 24], ['deepslate_bricks', 16], ['deepslate_tiles', 12]]],
    [0.70, [['deepslate_bricks', 36], ['polished_blackstone_bricks', 28], ['nether_bricks', 24], ['smooth_basalt', 12]]],
    [1.00, [['red_nether_bricks', 36], ['nether_bricks', 36], ['deepslate_tiles', 28]]],
  ],
  'arcane-weathered': [
    [0.00, [['cobbled_deepslate', 38], ['mossy_cobblestone', 34], ['deepslate', 14], ['polished_deepslate', 14]]],
    [0.35, [['mossy_stone_bricks', 28], ['tuff', 26], ['cobbled_deepslate', 24], ['tuff_bricks', 22]]],
    [0.70, [['tuff_bricks', 38], ['polished_tuff', 28], ['mossy_stone_bricks', 18], ['stone_bricks', 16]]],
    [1.00, [['stone_bricks', 36], ['tuff_bricks', 30], ['cracked_stone_bricks', 16], ['dark_prismarine', 18]]],
  ],
  'classic-cathedral': [
    [0.00, [['cobbled_deepslate', 24], ['mossy_cobblestone', 28], ['tuff', 22], ['mossy_stone_bricks', 26]]],
    [0.32, [['stone_bricks', 42], ['mossy_stone_bricks', 18], ['cobblestone', 18], ['cracked_stone_bricks', 14], ['tuff_bricks', 8]]],
    [0.68, [['stone_bricks', 44], ['andesite', 24], ['stone', 18], ['cracked_stone_bricks', 14]]],
    [1.00, [['polished_andesite', 34], ['stone_bricks', 30], ['andesite', 20], ['diorite', 16]]],
  ],
  'pale-limestone': [
    [0.00, [['tuff_bricks', 28], ['stone_bricks', 34], ['andesite', 24], ['mud_bricks', 14]]],
    [0.32, [['stone_bricks', 28], ['andesite', 24], ['polished_andesite', 24], ['diorite', 24]]],
    [0.68, [['diorite', 34], ['polished_diorite', 30], ['calcite', 26], ['smooth_sandstone', 10]]],
    [1.00, [['calcite', 50], ['polished_diorite', 26], ['diorite', 14], ['quartz_block', 10]]],
  ],
  'warm-abbey': [
    [0.00, [['cobbled_deepslate', 30], ['deepslate_bricks', 24], ['mud_bricks', 28], ['granite', 18]]],
    [0.32, [['bricks', 42], ['granite', 26], ['polished_granite', 18], ['mud_bricks', 14]]],
    [0.68, [['bricks', 46], ['polished_granite', 22], ['granite', 18], ['packed_mud', 14]]],
    [1.00, [['bricks', 38], ['mud_bricks', 24], ['polished_granite', 22], ['sandstone', 16]]],
  ],
};

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const oddInt = (v, min = 5) => { const n = Math.max(min, Math.round(v)); return n % 2 === 0 ? n + 1 : n; };
const mc = (id, props = '') => `minecraft:${id}${props ? `[${props}]` : ''}`;
const stair = (id, facing, half = 'bottom') => mc(id, `facing=${facing},half=${half},shape=straight`);
const slab = (id, type = 'bottom') => mc(id, `type=${type}`);

function mulberry32(seed) {
  let a = (Math.floor(Number(seed) || 1) >>> 0) || 1;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Smooth trilinear value noise in [0, 1] for organic weathered stone patches instead of noisy confetti.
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

// Pick a block state along the 4-band vertical gradient with smooth organic patch drift.
export function pickWallGradient(paletteId, x, y, z, wallH, seed = 1042, heightBias = 0) {
  const bands = WALL_GRADIENTS[paletteId] || WALL_GRADIENTS['dark-gothic'];
  const baseT = clamp(y / Math.max(1, wallH), 0, 1);
  // Horizontal course-stretched coarse patch noise + subtle micro jitter
  const patch = smoothNoise3D(x / 4.2, y / 2.8, z / 4.2, seed + 17);
  const fine = hash01(x, y, z, seed + 91);
  const t = clamp(baseT + (patch - 0.5) * 0.30 + (fine - 0.5) * 0.10 + heightBias, 0, 1);

  // Interpolate weights between adjacent height bands
  let lo = bands[0], hi = bands[bands.length - 1];
  for (let i = 0; i < bands.length - 1; i++) {
    if (t >= bands[i][0] && t <= bands[i + 1][0]) {
      lo = bands[i];
      hi = bands[i + 1];
      break;
    }
  }
  const span = Math.max(1e-5, hi[0] - lo[0]);
  const f = clamp((t - lo[0]) / span, 0, 1);

  const weights = new Map();
  for (const [id, w] of lo[1]) weights.set(id, (weights.get(id) || 0) + w * (1 - f));
  for (const [id, w] of hi[1]) weights.set(id, (weights.get(id) || 0) + w * f);

  let total = 0;
  for (const w of weights.values()) total += w;
  let r = hash01(x, y, z, seed + 307) * total;
  let picked = 'deepslate_bricks';
  for (const [id, w] of weights.entries()) {
    picked = id;
    r -= w;
    if (r <= 0) break;
  }
  return mc(picked);
}

// Resolve plan id (handles 'random' deterministically from seed)
export function resolveWallPlan(planId, seed = 4011) {
  if (VALID_WALL_PLANS.includes(planId)) return planId;
  const rng = mulberry32(seed);
  return VALID_WALL_PLANS[Math.floor(rng() * VALID_WALL_PLANS.length)];
}

// Height-adaptive architectural tier metadata for inspector chips & builder rules.
export function wallHeightTier(wallH, thickness) {
  const H = Math.max(6, Math.round(wallH || 14));
  const T = oddInt(thickness || 7, 5);
  if (H >= 23) {
    return {
      tier: 4,
      label: 'Monumental 3-tier citadel',
      plinthH: 4,
      stories: 3,
      machicolations: true,
      blindArches: true,
      innerArches: true,
      galleries: T >= 7 ? 2 : 1,
      pinnacles: true,
      gargoyles: true,
    };
  }
  if (H >= 16) {
    return {
      tier: 3,
      label: '2-tier vaulted gallery wall',
      plinthH: 3,
      stories: 2,
      machicolations: true,
      blindArches: true,
      innerArches: true,
      galleries: T >= 7 ? 1 : 0,
      pinnacles: false,
      gargoyles: true,
    };
  }
  if (H >= 10) {
    return {
      tier: 2,
      label: 'Machicolated Gothic curtain',
      plinthH: 3,
      stories: 1,
      machicolations: true,
      blindArches: true,
      innerArches: true,
      galleries: 0,
      pinnacles: false,
      gargoyles: false,
    };
  }
  return {
    tier: 1,
    label: 'Stout rampart wall',
    plinthH: 2,
    stories: 1,
    machicolations: false,
    blindArches: false,
    innerArches: false,
    galleries: 0,
    pinnacles: false,
    gargoyles: false,
  };
}

// Pure geometric spec for any modular fortified wall segment.
// Standardized connector cross-section:
//   - Core spans halfT = (T - 1) / 2 on each side of centerline
//   - Outer relief/plinth/machicolation extends +1 block beyond halfT on outer face
//   - Connectors sit flush on bounding planes (x=0, x=W-1, z=D-1) with open walkable wall-walk!
export function fortifiedWallSpec(rawCfg = {}) {
  const seed = Math.max(1, Math.round(Number(rawCfg.seed) || 4011));
  const plan = resolveWallPlan(rawCfg.wallPlan || 'straight', seed);
  const T = oddInt(clamp(rawCfg.thickness ?? rawCfg.span ?? 7, 5, 11), 5);
  const L = oddInt(clamp(rawCfg.length ?? 19, 11, 37), 11);
  const H = clamp(Math.round(rawCfg.wallHeight ?? 15), 6, 34);
  const parapetH = clamp(Math.round(rawCfg.parapetHeight ?? rawCfg.rise ?? 4), 2, 10);
  const halfT = (T - 1) / 2;
  const outerPad = 1; // battered base + machicolations protrude 1 block outward
  const rng = mulberry32(seed + 53);
  const tier = wallHeightTier(H, T);

  // Height margin for parapet, pinnacles, stepped climb, or corner bastion crown
  const stepRise = plan === 'stepped' ? Math.max(4, Math.min(8, Math.round(parapetH * 1.4))) : 0;
  const crownExtra = parapetH + (tier.pinnacles ? 4 : 2) + (plan === 'gate-wall' ? 2 : 0) + stepRise;
  const totalH = H + crownExtra;

  // Centerline polylines: each edge = { ax, az, bx, bz, doubleOuter? }
  // Connectors: { edge: 'west'|'east'|'south'|'north', x, z }
  // Bastions: { cx, cz, radius, crownBonus }
  const edges = [];
  const connectors = [];
  const bastions = [];
  let W = L;
  let D = T + outerPad;
  let gate = null;

  if (plan === 'straight') {
    const cz = halfT + outerPad; // outer face toward -Z (z=0), inner face toward +Z (z=D-1)
    W = L;
    D = T + outerPad;
    edges.push({ ax: 0, az: cz, bx: W - 1, bz: cz });
    connectors.push({ edge: 'west', x: 0, z: cz }, { edge: 'east', x: W - 1, z: cz });
  } else if (plan === 'l-corner') {
    const arm = Math.max(11, oddInt(Math.round(L * 0.78), 11));
    const bastionR = halfT + 1.5;
    const cornerOff = Math.ceil(bastionR) + 1;
    W = arm + halfT + outerPad + 1;
    D = arm + halfT + outerPad + 1;
    const cx = W - 1 - halfT - outerPad;
    const cz = halfT + outerPad;
    edges.push({ ax: 0, az: cz, bx: cx, bz: cz });
    edges.push({ ax: cx, az: cz, bx: cx, bz: D - 1 });
    connectors.push({ edge: 'west', x: 0, z: cz }, { edge: 'south', x: cx, z: D - 1 });
    if (cornerOff >= 3) {
      bastions.push({ cx: cx + 0.5, cz: cz - 0.5, radius: halfT + 1.2, crownBonus: Math.min(3, Math.max(1, Math.round(parapetH * 0.5))) });
    }
  } else if (plan === 't-junction') {
    const branchLen = Math.max(9, oddInt(Math.round(L * 0.55), 9));
    W = Math.max(15, L);
    const cz = halfT + outerPad + 2; // room for projecting front bastion drum on -Z!
    D = cz + branchLen;
    const cx = Math.floor(W / 2);
    edges.push({ ax: 0, az: cz, bx: W - 1, bz: cz });
    edges.push({ ax: cx, az: cz, bx: cx, bz: D - 1, doubleOuter: true });
    connectors.push(
      { edge: 'west', x: 0, z: cz },
      { edge: 'east', x: W - 1, z: cz },
      { edge: 'south', x: cx, z: D - 1 },
    );
    bastions.push({ cx, cz: cz - 1.5, radius: halfT + 1.4, crownBonus: Math.min(3, Math.max(1, Math.round(parapetH * 0.5))) });
  } else if (plan === 'diagonal') {
    const stub = Math.max(4, Math.round(L * 0.22));
    const diagSpan = Math.max(6, L - stub * 2);
    W = stub * 2 + diagSpan;
    const z0 = halfT + outerPad;
    const z1 = z0 + diagSpan;
    D = z1 + halfT + 1;
    edges.push({ ax: 0, az: z0, bx: stub, bz: z0 });
    edges.push({ ax: stub, az: z0, bx: stub + diagSpan, bz: z1 });
    edges.push({ ax: stub + diagSpan, az: z1, bx: W - 1, bz: z1 });
    connectors.push({ edge: 'west', x: 0, z: z0 }, { edge: 'east', x: W - 1, z: z1 });
  } else if (plan === 's-curve') {
    const stub = Math.max(5, Math.round(L * 0.28));
    const jog = Math.max(5, Math.round(L * 0.34));
    W = stub * 2 + jog;
    const zTop = halfT + outerPad + 2; // room for flank bastion bulge on outer shoulder
    const zBot = zTop + jog;
    D = zBot + halfT + 1;
    edges.push({ ax: 0, az: zTop, bx: stub, bz: zTop });
    edges.push({ ax: stub, az: zTop, bx: stub + jog, bz: zBot });
    edges.push({ ax: stub + jog, az: zBot, bx: W - 1, bz: zBot });
    connectors.push({ edge: 'west', x: 0, z: zTop }, { edge: 'east', x: W - 1, z: zBot });
    // Projecting outer shoulder bastion defending the chicane dogleg!
    bastions.push({ cx: stub + 0.5, cz: zTop - 1.2, radius: halfT + 1.2, crownBonus: Math.min(3, Math.max(1, Math.round(parapetH * 0.45))) });
  } else if (plan === 'u-bastion') {
    W = Math.max(17, L + 2);
    const jut = Math.max(5, Math.round(L * 0.28));
    const bevel = Math.max(3, Math.round(jut * 0.7));
    const zFront = halfT + outerPad + 1;
    const zBase = zFront + jut;
    D = zBase + halfT + 1;
    const stub = Math.max(4, Math.floor((W - (bevel * 2 + Math.max(5, Math.round(W * 0.28)))) / 2));
    const xL = stub;
    const xR = W - 1 - stub;
    const xFL = xL + bevel;
    const xFR = xR - bevel;
    edges.push({ ax: 0, az: zBase, bx: xL, bz: zBase });
    edges.push({ ax: xL, az: zBase, bx: xFL, bz: zFront });
    edges.push({ ax: xFL, az: zFront, bx: xFR, bz: zFront });
    edges.push({ ax: xFR, az: zFront, bx: xR, bz: zBase });
    edges.push({ ax: xR, az: zBase, bx: W - 1, bz: zBase });
    connectors.push({ edge: 'west', x: 0, z: zBase }, { edge: 'east', x: W - 1, z: zBase });
    bastions.push(
      { cx: xFL, cz: zFront, radius: halfT + 0.8, crownBonus: 1 },
      { cx: xFR, cz: zFront, radius: halfT + 0.8, crownBonus: 1 },
    );
  } else if (plan === 'gate-wall') {
    W = Math.max(15, L);
    const cz = halfT + outerPad + 1; // +1 for bold projecting gatehouse cheek-piers & machicolation brow
    D = T + outerPad + 2;
    edges.push({ ax: 0, az: cz, bx: W - 1, bz: cz });
    connectors.push({ edge: 'west', x: 0, z: cz }, { edge: 'east', x: W - 1, z: cz });
    const archW = oddInt(clamp(Math.round(W * 0.28), 3, 7), 3);
    const archH = clamp(Math.round(H * 0.56), 5, Math.max(5, H - 4));
    gate = { cx: Math.floor(W / 2), cz, archW, archH };
  } else {
    // 'stepped': terraced hillside wall rising cleanly in 2-3 fortified levels from -X to +X
    W = Math.max(15, L);
    D = T + outerPad;
    const cz = halfT + outerPad;
    edges.push({ ax: 0, az: cz, bx: W - 1, bz: cz });
    connectors.push({ edge: 'west', x: 0, z: cz }, { edge: 'east', x: W - 1, z: cz });
  }

  // Precompute normalized edge tangents, outward left-hand normals, lengths & cumulative arc offset
  let accumU = 0;
  const compiledEdges = edges.map((e) => {
    const dx = e.bx - e.ax;
    const dz = e.bz - e.az;
    const len = Math.max(1e-5, Math.hypot(dx, dz));
    const tx = dx / len, tz = dz / len;
    // Left-hand outward normal: (+1, 0) -> (0, -1) [-Z]; (0, +1) -> (+1, 0) [+X]
    const nx = tz, nz = -tx;
    const uStart = accumU;
    accumU += len;
    return { ...e, dx, dz, len, tx, tz, nx, nz, uStart };
  });

  // Variation flags driven by seed so shuffling yields rich organic differences
  const baySpacing = clamp(Math.round(5 + (rng() < 0.5 ? 0 : 1)), 5, 7);
  const hasLanterns = H >= 8;
  const merlonWidth = rng() < 0.45 ? 2 : 1;

  return {
    plan, seed, T, L, H, parapetH, halfT, outerPad, stepRise,
    W, totalH, D, tier,
    edges: compiledEdges,
    connectors,
    bastions,
    gate,
    baySpacing,
    hasLanterns,
    merlonWidth,
    paletteId: rawCfg.paletteId || 'dark-gothic',
  };
}

export function fortifiedWallSize(rawCfg = {}) {
  const sp = fortifiedWallSpec(rawCfg);
  return [sp.W, sp.totalH, sp.D];
}

// Compute nearest cardinal direction from 2D outward vector (nx, nz)
function cardinalDirs(nx, nz) {
  if (Math.abs(nx) >= Math.abs(nz)) {
    return nx >= 0
      ? { away: 'east', toward: 'west' }
      : { away: 'west', toward: 'east' };
  }
  return nz >= 0
    ? { away: 'south', toward: 'north' }
    : { away: 'north', toward: 'south' };
}

function isWallBlock(st) { return /_wall(\[|$)/.test(st); }
function isBarsBlock(st) { return /(iron_bars|_pane)(\[|$)/.test(st); }
function isSolidBlock(st) {
  if (!st || st === 'minecraft:air') return false;
  return !/(fence|wall|iron_bars|_pane|chain|lantern|trapdoor|slab)/.test(st);
}

// Connect walls & iron bars to adjacent neighbors inside the stamp.
function autoConnectWallStamp(b) {
  const DIRS = [['north', 0, -1], ['south', 0, 1], ['east', 1, 0], ['west', -1, 0]];
  for (const [k, st] of Object.entries(b)) {
    if (!st || st === 'minecraft:air') continue;
    const wall = isWallBlock(st), bar = isBarsBlock(st);
    if (!wall && !bar) continue;
    const [x, y, z] = k.split(',').map(Number);
    const props = [];
    if (wall) props.push('up=true');
    const above = b[key(x, y + 1, z)];
    const hasAbove = !!(above && above !== 'minecraft:air');
    for (const [dir, dx, dz] of DIRS) {
      const nb = b[key(x + dx, y, z + dz)];
      if (!nb || nb === 'minecraft:air') continue;
      const connects =
        (wall && (isWallBlock(nb) || isSolidBlock(nb))) ||
        (bar && (isBarsBlock(nb) || isSolidBlock(nb)));
      if (connects) props.push(`${dir}=${wall ? (hasAbove ? 'tall' : 'low') : 'true'}`);
    }
    const baseId = st.split('[')[0];
    b[k] = props.length ? `${baseId}[${props.join(',')}]` : baseId;
  }
}

// Build the full block-exact fortified wall segment stamp!
export function buildFortifiedWall(rawCfg, pal) {
  const sp = fortifiedWallSpec(rawCfg);
  const { W, totalH, D, H, T, halfT, parapetH, stepRise, tier, edges, connectors, bastions, gate, baySpacing, merlonWidth, seed, paletteId } = sp;

  const stamp = newStamp(rawCfg.name || `Fortified ${sp.plan} wall`, [W, totalH, D]);
  const b = stamp.blocks;
  const set = (x, y, z, st, overwrite = true) => {
    const xi = Math.round(x), yi = Math.round(y), zi = Math.round(z);
    if (xi < 0 || yi < 0 || zi < 0 || xi >= W || yi >= totalH || zi >= D) return;
    const k = key(xi, yi, zi);
    if (!overwrite && b[k] !== undefined) return;
    b[k] = st;
  };

  // Query wall centerline field at integer column (x, z)
  const sampleField = (x, z) => {
    let bestD = Infinity;
    let bestSigned = 0;
    let bestNx = 0, bestNz = -1;
    let bestU = 0;
    let bestDoubleOuter = false;
    let onJunction = false;
    let hitsInsideCore = 0;

    for (const e of edges) {
      const px = x - e.ax, pz = z - e.az;
      const proj = clamp((px * e.dx + pz * e.dz) / (e.len * e.len), 0, 1);
      const qx = e.ax + proj * e.dx;
      const qz = e.az + proj * e.dz;
      const vx = x - qx, vz = z - qz;
      const d = Math.hypot(vx, vz);
      const s = vx * e.nx + vz * e.nz;
      if (d <= halfT - 0.65) hitsInsideCore++;

      if (d < bestD - 1e-4 || (Math.abs(d - bestD) <= 1e-4 && s > bestSigned)) {
        bestD = d;
        bestSigned = s;
        if (d > 0.25) {
          // Use true radial outward direction around convex corners for clean mitered stairs!
          const sign = s >= 0 ? 1 : -1;
          bestNx = (vx / d) * sign;
          bestNz = (vz / d) * sign;
        } else {
          bestNx = e.nx;
          bestNz = e.nz;
        }
        bestU = e.uStart + proj * e.len;
        bestDoubleOuter = !!e.doubleOuter;
      }
    }
    if (hitsInsideCore >= 1 && bestD >= halfT - 0.65) onJunction = true;
    else if (hitsInsideCore >= 2) onJunction = true;

    // Include projecting bastion drums (merged smoothly into the outer wall silhouette)
    let inBastion = false;
    let bastionDist = Infinity;
    let bastionCrown = 0;
    let bastionNx = 0, bastionNz = -1;
    for (const bn of bastions) {
      const vx = x - bn.cx, vz = z - bn.cz;
      const bd = Math.hypot(vx, vz);
      if (bd <= bn.radius + 1.05 && bd < bastionDist) {
        bastionDist = bd;
        bastionCrown = bn.crownBonus || 0;
        if (bd > 0.1) { bastionNx = vx / bd; bastionNz = vz / bd; }
        if (bd <= bn.radius + 0.25) inBastion = true;
      }
    }

    // Distance to nearest open connector plane (keep connectors flush & open for seamless snapping!)
    let nearConnector = false;
    for (const c of connectors) {
      if ((c.edge === 'west' && x <= 1) || (c.edge === 'east' && x >= W - 2) ||
          (c.edge === 'north' && z <= 1) || (c.edge === 'south' && z >= D - 2)) {
        if (Math.hypot(x - c.x, z - c.z) <= halfT + 2.2) {
          nearConnector = true;
          break;
        }
      }
    }

    // Local wall height (steps cleanly upward along X for terraced 'stepped' hillside walls)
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
        if (distToEdge >= 1 && distToEdge <= dH) {
          stepStairRise = dH - distToEdge + 1;
        }
      }
    }

    return {
      d: bestD,
      signed: bestSigned,
      isOuter: bestDoubleOuter ? bestD >= halfT - 0.55 : bestSigned >= 0,
      nx: bestNx,
      nz: bestNz,
      u: bestU,
      doubleOuter: bestDoubleOuter,
      onJunction,
      inBastion,
      bastionDist,
      bastionCrown,
      bastionNx,
      bastionNz,
      nearConnector,
      localH,
      stepStairRise,
    };
  };

  // Precompute internal gallery vertical ranges (only when wall is tall & thick enough!)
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

  // Horizontal molded stringcourse heights based on height tier
  const stringYs = [];
  if (tier.stories === 2) {
    stringYs.push(Math.round(H * 0.50));
  } else if (tier.stories >= 3) {
    stringYs.push(Math.round(H * 0.34), Math.round(H * 0.66));
  } else if (H >= 11) {
    stringYs.push(Math.round(H * 0.54));
  }

  // Main 3D fortified wall generation pass
  for (let x = 0; x < W; x++) {
    for (let z = 0; z < D; z++) {
      const f = sampleField(x, z);
      const lh = f.localH;
      const outerBoundary = halfT + 0.35;
      const reliefBoundary = halfT + 1.35;

      // Skip columns completely outside both wall envelope and bastion drums
      const inWallCore = f.d <= outerBoundary;
      const inOuterRelief = !inWallCore && f.d <= reliefBoundary && (f.isOuter || f.doubleOuter);
      const inBastionCore = f.inBastion;
      const inBastionRelief = !inBastionCore && f.bastionDist <= halfT + 2.25;
      if (!inWallCore && !inOuterRelief && !inBastionCore && !inBastionRelief) continue;

      const useBastionDir = (inBastionCore || inBastionRelief) && !inWallCore;
      const dir = cardinalDirs(useBastionDir ? f.bastionNx : f.nx, useBastionDir ? f.bastionNz : f.nz);

      // Rhythmic architectural bay coordinate along the wall centerline
      const uRound = Math.round(f.u);
      const bayMod = ((uRound % baySpacing) + baySpacing) % baySpacing;
      const isButtress = !f.nearConnector && !f.onJunction && bayMod === 0;
      const bayCenter = Math.floor(baySpacing / 2);
      const distFromBayMid = Math.abs(bayMod - bayCenter);
      const isArrowSlitCol = !f.nearConnector && !f.onJunction && bayMod === bayCenter;
      const isNicheCol = !f.nearConnector && !f.onJunction && bayMod >= 1 && bayMod <= baySpacing - 1 && distFromBayMid <= 1;

      // Gate archway check (for 'gate-wall' plan): carved pointed Gothic passage + cheek-piers + portcullis!
      let inGateOpening = false;
      let isGateCheekPier = false;
      let isGateArchFrame = false;
      if (gate) {
        const gdx = Math.abs(x - gate.cx);
        const halfArch = gate.archW / 2;
        if (gdx <= halfArch + 0.1) inGateOpening = true;
        else if (gdx <= halfArch + 1.1) isGateArchFrame = true;
        else if (gdx <= halfArch + 2.1 && Math.abs(z - gate.cz) <= halfT + 1.5) isGateCheekPier = true;
      }

      // ------------------------------------------------------------------
      // A. OUTER RELIEF LAYER (battered plinth, buttress piers, stringcourse, machicolations, pinnacles)
      // ------------------------------------------------------------------
      if (inOuterRelief || (inBastionRelief && !inWallCore)) {
        // 1. Battered foundation plinth skirt + sloped stair apron (keep gate archway ground clear!)
        if (!inGateOpening) {
          for (let y = 0; y < tier.plinthH; y++) {
            if (y === tier.plinthH - 1) {
              set(x, y, z, stair(pal.trimStairs, dir.toward, 'bottom'));
            } else {
              const st = y === 0 ? mc(pal.trimBlock) : pickWallGradient(paletteId, x, y, z, lh, seed, -0.22);
              set(x, y, z, st);
            }
          }
        }

        // 2. Heavy projecting gatehouse cheek-piers flanking the portcullis portal
        if (isGateCheekPier && f.isOuter) {
          for (let y = tier.plinthH; y < lh; y++) {
            const st = y % 4 === 0 ? mc(pal.chiseled) : pickWallGradient(paletteId, x, y, z, lh, seed, -0.05);
            set(x, y, z, st);
          }
        }

        // 3. Rhythmic stepped vertical buttress piers climbing the outer face (depth & silhouette!)
        if (isButtress && !inGateOpening) {
          const stepY = tier.stories >= 2 ? Math.round(lh * 0.56) : lh - 2;
          for (let y = tier.plinthH; y < lh - 1; y++) {
            if (y < stepY) {
              const st = y % 4 === 0 ? mc(pal.chiseled) : pickWallGradient(paletteId, x, y, z, lh, seed, -0.06);
              set(x, y, z, st);
            } else if (y === stepY) {
              set(x, y, z, stair(pal.trimStairs, dir.toward, 'bottom'));
            } else if (y < lh - 2) {
              set(x, y, z, mc(pal.buttressWall));
            }
          }
          // Protruding gothic gargoyle drain spout on tall/monumental walls!
          if (tier.gargoyles && lh >= 16) {
            set(x, lh - 2, z, stair(pal.trimStairs, dir.toward, 'top'));
          }
        }

        // 4. Horizontal molded stringcourses wrapping the outer wall between stories
        if (!inGateOpening) {
          for (const sy of stringYs) {
            if (sy >= tier.plinthH && sy < lh - 2) {
              const st = (uRound % 2 === 0)
                ? stair(pal.trimStairs, dir.toward, 'top')
                : slab(pal.trimSlab, 'top');
              set(x, sy, z, st, false);
            }
          }
        }

        // 5. Overhanging corbeled machicolations & crenellated outer parapet breastwork!
        if (tier.machicolations) {
          // Corbel brackets at y = lh - 2 (alternating brackets + dark murder-hole drops!)
          if (uRound % 2 === 0 || isButtress || f.nearConnector) {
            set(x, lh - 2, z, stair(pal.trimStairs, dir.toward, 'top'));
          }
          // Continuous overhanging machicolation breastwork at y = lh - 1 & y = lh
          set(x, lh - 1, z, uRound % 2 === 0 ? mc(pal.trimBlock) : pickWallGradient(paletteId, x, lh - 1, z, lh, seed, 0.08));
          set(x, lh, z, pickWallGradient(paletteId, x, lh, z, lh, seed, 0.12));

          // Crenellated merlons + embrasures climbing to y = lh + parapetH
          const period = merlonWidth + 1;
          const isMerlon = isButtress || f.nearConnector || (((uRound % period) + period) % period) < merlonWidth;
          const topP = lh + Math.max(1, parapetH - 1);
          if (isMerlon) {
            for (let y = lh + 1; y <= topP; y++) {
              set(x, y, z, y === topP ? slab(pal.trimSlab, 'bottom') : pickWallGradient(paletteId, x, y, z, lh, seed, 0.16));
            }
          } else {
            // Embrasure sill (sloped stone stair or slab)
            set(x, lh + 1, z, slab(pal.trimSlab, 'bottom'));
          }

          // Monumental Tier 4: tall Gothic buttress pinnacle spires crowning every buttress!
          if (tier.pinnacles && isButtress) {
            set(x, topP, z, mc(pal.trimBlock));
            set(x, topP + 1, z, mc(pal.buttressWall));
            set(x, topP + 2, z, mc(pal.trimWall));
            set(x, topP + 3, z, mc(pal.iron));
          }
        }
        continue;
      }

      // ------------------------------------------------------------------
      // B. MAIN THICK WALL CORE & BASTION BODY (multi-layer recesses, vaulted galleries & wall-walk)
      // ------------------------------------------------------------------
      const isOuterSkin = f.d >= halfT - 0.55 && (f.isOuter || f.doubleOuter) && !inBastionCore;
      const isOuterDeep = f.d >= halfT - 1.55 && f.d < halfT - 0.55 && (f.isOuter || f.doubleOuter) && !inBastionCore;
      const isInnerSkin = f.d >= halfT - 0.55 && !f.isOuter && !f.doubleOuter && !inBastionCore;
      const isBastionRim = inBastionCore && f.bastionDist >= halfT + 0.1;

      // Compute architectural facade story ranges for blind arches & arrow slits
      const facadeTiers = [];
      if (tier.stories >= 3) {
        facadeTiers.push([tier.plinthH, stringYs[0] - 1], [stringYs[0] + 1, stringYs[1] - 1], [stringYs[1] + 1, lh - 3]);
      } else if (tier.stories === 2) {
        facadeTiers.push([tier.plinthH, stringYs[0] - 1], [stringYs[0] + 1, lh - 3]);
      } else {
        facadeTiers.push([tier.plinthH, lh - 2]);
      }

      // Fill solid wall masonry from y = 0 up to wall-walk floor y = lh - 1
      for (let y = 0; y < lh; y++) {
        // 1. Check Gatehouse vaulted Gothic archway cutout
        if (gate && inGateOpening) {
          const gdx = Math.abs(x - gate.cx);
          const halfW = gate.archW / 2;
          const springY = Math.round(gate.archH * 0.56);
          const archCutY = y <= springY
            ? true
            : ((gdx / Math.max(0.5, halfW)) ** 2 + ((y - springY) / Math.max(1, gate.archH - springY)) ** 2) < 0.92;
          if (y < gate.archH && archCutY) {
            // Iron-bar portcullis grille hanging in upper third on outer & inner arch planes!
            const atPortcullisPlane = Math.abs(Math.abs(z - gate.cz) - (halfT - 0.5)) <= 0.65;
            if (atPortcullisPlane && y >= Math.max(3, gate.archH - 2)) {
              set(x, y, z, mc(pal.iron));
            }
            continue;
          }
          // Molded stone arch voussoir ring directly crowning the gate opening
          if (y === gate.archH && Math.abs(z - gate.cz) >= halfT - 1) {
            set(x, y, z, mc(pal.trimBlock));
            continue;
          }
        }
        if (gate && isGateArchFrame && y < gate.archH && Math.abs(z - gate.cz) >= halfT - 0.5) {
          set(x, y, z, y % 2 === 0 ? mc(pal.trimBlock) : mc(pal.chiseled));
          continue;
        }

        // 2. Check carved INTERNAL VAULTED PATROL GALLERY (on tall thick walls, H >= 16, T >= 7!)
        let inGallery = false;
        if (!inBastionCore && !inGateOpening && f.d <= galHalf) {
          for (const g of galleries) {
            if (y > g.floorY && y <= g.ceilY) {
              // Pointed/chamfered gallery vault ceiling at y === g.ceilY
              if (y === g.ceilY && f.d > 0.65) {
                set(x, y, z, stair(pal.trimStairs, dir.away, 'top'));
                inGallery = true;
              } else {
                // Hanging warm lantern every bay along the gallery ceiling!
                if (y === g.ceilY && f.d <= 0.55 && bayMod === bayCenter && tier.galleries >= 1) {
                  set(x, y, z, mc(pal.lantern, 'hanging=true'));
                }
                inGallery = true;
              }
              break;
            }
            // Crisp dark-stone paved gallery floor
            if (y === g.floorY) {
              set(x, y, z, mc(pal.trimBlock));
              inGallery = true;
              break;
            }
          }
        }
        if (inGallery) continue;

        // 3. Outer Face Architectural Relief: Deeply Recessed Pointed Gothic Blind Arcades & Arrow Slits!
        let carvedOuter = false;
        if (isOuterSkin && !inGateOpening && !isGateArchFrame && !isGateCheekPier && y >= tier.plinthH && y <= lh - 2) {
          for (const [yBot, yTop] of facadeTiers) {
            const th = yTop - yBot + 1;
            if (y < yBot || y > yTop || th < 3) continue;
            if (tier.blindArches && isNicheCol) {
              // Pointed Gothic blind arch head at top of bay!
              if (y === yTop) {
                if (isArrowSlitCol) {
                  set(x, y, z, slab(pal.trimSlab, 'top'));
                } else {
                  set(x, y, z, stair(pal.trimStairs, dir.toward, 'top'));
                }
                carvedOuter = true;
              } else if (y === yBot) {
                // Sloped stone sill at base of recessed niche
                set(x, y, z, stair(pal.trimStairs, dir.toward, 'bottom'));
                carvedOuter = true;
              } else if (isArrowSlitCol || th >= 5) {
                // Carve open shadow reveal 1 block deep!
                carvedOuter = true;
              }
            } else if (isArrowSlitCol && y > yBot && y < yTop) {
              // Low wall (Tier 1): crisp arrow-slit iron bar embrasure
              set(x, y, z, mc(pal.iron));
              carvedOuter = true;
            }
            break;
          }
        }
        if (carvedOuter) continue;

        // 4. Deep shadow backplate & arrow slits behind the outer blind arches (2-block-deep volume!)
        if (isOuterDeep && tier.blindArches && !inGateOpening && isArrowSlitCol) {
          let isSlit = false;
          for (const [yBot, yTop] of facadeTiers) {
            if (y >= yBot + 1 && y <= yTop - 1 && (yTop - yBot) >= 3) {
              set(x, y, z, mc(pal.iron));
              isSlit = true;
              break;
            }
          }
          if (isSlit) continue;
        }

        // 5. Inner Courtyard Face: Recessed Gothic Relieving Arches (so the back wall ALSO has rich volume!)
        if (isInnerSkin && tier.innerArches && !inGateOpening && !isGateArchFrame && !f.nearConnector && !f.onJunction) {
          const innerArchTop = galleries.length ? galleries[0].floorY - 1 : lh - 3;
          const innerArchBot = 1;
          if (innerArchTop - innerArchBot >= 4 && isNicheCol && y >= innerArchBot && y <= innerArchTop) {
            if (y === innerArchTop) {
              set(x, y, z, isArrowSlitCol ? slab(pal.trimSlab, 'top') : stair(pal.trimStairs, dir.toward, 'top'));
              continue;
            }
            if (y === innerArchTop - 1 && !isArrowSlitCol) {
              set(x, y, z, stair(pal.trimStairs, dir.toward, 'top'));
              continue;
            }
            // Carve open inner vaulted alcove!
            continue;
          }
        }

        // 6. Standard Solid Gradient Masonry (wall-walk paving at y === lh - 1, rich vertical gradient below!)
        if (y === lh - 1) {
          // Walkable paved stone wall-walk (allure) with chiseled center course
          const walkMat = f.d <= 0.65 && (uRound % 2 === 0)
            ? mc(pal.chiseled)
            : pickWallGradient(paletteId, x, y, z, lh, seed, 0.14);
          set(x, y, z, walkMat);
        } else {
          const recessBias = isOuterDeep ? -0.18 : 0;
          set(x, y, z, pickWallGradient(paletteId, x, y, z, lh, seed, recessBias));
        }
      }

      // ------------------------------------------------------------------
      // C. WALL-WALK PARAPETS, MERLONS, BASTION CROWNS & STEPPED STAIRS (y >= lh)
      // ------------------------------------------------------------------
      // 1. Stepped hillside wall-walk stairs bridging terrace heights
      if (sp.plan === 'stepped' && f.stepStairRise > 0 && f.d <= halfT - 1.0) {
        for (let k = 0; k < f.stepStairRise - 1; k++) {
          set(x, lh + k, z, pickWallGradient(paletteId, x, lh + k, z, lh, seed, 0.14));
        }
        set(x, lh + f.stepStairRise - 1, z, stair(pal.trimStairs, 'east', 'bottom'));
      }

      // 2. Non-machicolated outer parapet (Tier 1 low walls) & bastion drum battlements
      if (!tier.machicolations && isOuterSkin) {
        set(x, lh, z, pickWallGradient(paletteId, x, lh, z, lh, seed, 0.12));
        const period = merlonWidth + 1;
        const isMerlon = isButtress || f.nearConnector || (((uRound % period) + period) % period) < merlonWidth;
        const topP = lh + Math.max(1, Math.min(2, parapetH - 1));
        if (isMerlon) {
          for (let y = lh + 1; y <= topP; y++) {
            set(x, y, z, y === topP ? slab(pal.trimSlab, 'bottom') : pickWallGradient(paletteId, x, y, z, lh, seed, 0.16));
          }
        } else {
          set(x, lh + 1, z, slab(pal.trimSlab, 'bottom'));
        }
      }

      // 3. Projecting corner/salient Bastion drum raised parapet rim (keeps wall-walk open inside!)
      if (isBastionRim && !inWallCore) {
        const bTop = lh + Math.max(1, parapetH - 1) + f.bastionCrown;
        const ang = Math.round((Math.atan2(f.bastionNz, f.bastionNx) * 180) / Math.PI / 22.5);
        const isBastMerlon = ((ang % 2) + 2) % 2 === 0;
        set(x, lh, z, mc(pal.trimBlock));
        if (isBastMerlon) {
          for (let y = lh + 1; y <= bTop; y++) {
            set(x, y, z, y === bTop ? slab(pal.trimSlab, 'bottom') : pickWallGradient(paletteId, x, y, z, lh, seed, 0.18));
          }
        } else {
          set(x, lh + 1, z, slab(pal.trimSlab, 'bottom'));
        }
      }

      // 4. Inner Courtyard Safety Parapet along the rear edge of the wall-walk
      if (isInnerSkin && !f.onJunction) {
        set(x, lh, z, uRound % 2 === 0 ? mc(pal.trimBlock) : pickWallGradient(paletteId, x, lh, z, lh, seed, 0.14));
        set(x, lh + 1, z, slab(pal.trimSlab, 'bottom'));
        // Warm lantern posts along the inner wall-walk every bay!
        if (sp.hasLanterns && isButtress) {
          set(x, lh + 1, z, mc(pal.trimWall));
          set(x, lh + 2, z, mc(pal.lantern));
        }
      }

      // 5. Gatehouse crowning parapet brow above the archway!
      if (gate && isGateCheekPier && f.isOuter && !tier.machicolations) {
        set(x, lh + 1, z, mc(pal.trimBlock));
        set(x, lh + 2, z, slab(pal.trimSlab, 'bottom'));
      }
    }
  }

  autoConnectWallStamp(b);
  return stamp;
}
