// Parametric East Asian Architectural Layouts across all 8 general-purpose categories
// (Fortified Walls, Fusions & Hybrids, Temples & Shrines, Houses & Estates, Castles & Keeps,
// Inns & Teahouses, Astrology & Towers, Guilds & Civic).
// Pure JS (no Three.js) so layouts can be tested in Node and previewed in 2D canvases.

import { defaultGothicFrame } from './gothicDetails.js';
import { WALL_PLANS, eastAsianWallSpec, eastAsianWallTier } from './eastAsianWalls.js';

export const EA_ESTATE_PLANS = [
  { id: 'random',      label: '🎲 Any',       title: 'Random Japanese Estate' },
  { id: 'siheyuan',    label: '▢ Yashiki',    title: 'Yashiki 4-Wing Courtyard' },
  { id: 'l-shoin',     label: '┗ L-Shoin',    title: 'L-Shoin Garden Villa' },
  { id: 'u-pavilion',  label: '⊓ U-Court',    title: 'U-Pavilion Garden Estate' },
  { id: 'h-compound',  label: 'H-Grand',      title: 'H-Plan Daikoku Compound' },
  { id: 'asymmetric',  label: '⛰ Mountain',   title: 'Asymmetric Mountain Villa' },
];

export const EA_FUSION_PLANS = [
  { id: 'random',            label: '🎲 Any',        title: 'Random Japanese Fusion' },
  { id: 'fortress-pagoda',   label: '🏯 Pagoda',     title: 'Citadel Pagoda Keep' },
  { id: 'bathhouse-inn',     label: '♨ Bathhouse',  title: 'Grand Spirited Bathhouse & Ryokan' },
  { id: 'astral-monastery',  label: '🔭⛩ Astral',    title: 'Celestial Mountain Monastery' },
  { id: 'market-drumtower',  label: '🥁🏛 Bazaar',   title: 'Imperial Market & Drumtower' },
  { id: 'canal-watergate',   label: '🌉🏯 Gate',     title: 'Fortified Canal Watergate' },
];

function mulberry32(seed) {
  let a = (Math.floor(Number(seed) || 1) >>> 0) || 1;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rnd = (v) => Math.round(v * 2) / 2;
const odd = (v, min = 3) => { const n = Math.max(min, Math.round(v)); return n % 2 === 0 ? n + 1 : n; };
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

const box = (name, mat, pos, scale, group, extra = {}) => ({
  type: 'box', name, mode: 'add', material: mat, visible: true,
  position: pos.map(rnd), rotation: [0, 0, 0], scale: scale.map(rnd),
  params: {}, repeat: { count: 1, axis: 'z', spacing: 6 }, group, ...extra,
});
const cyl = (name, mat, pos, scale, group, extra = {}) => ({
  type: 'cylinder', name, mode: 'add', material: mat, visible: true,
  position: pos.map(rnd), rotation: [0, 0, 0], scale: scale.map(rnd),
  params: {}, repeat: { count: 1, axis: 'z', spacing: 6 }, group, ...extra,
});
const tube = (name, mat, pos, scale, thickness, group, extra = {}) => ({
  type: 'tube', name, mode: 'add', material: mat, visible: true,
  position: pos.map(rnd), rotation: [0, 0, 0], scale: scale.map(rnd),
  params: { thickness, join: false }, repeat: { count: 1, axis: 'z', spacing: 6 }, group, ...extra,
});
const dome = (name, mat, pos, scale, thickness, group, extra = {}) => ({
  type: 'dome', name, mode: 'add', material: mat, visible: true,
  position: pos.map(rnd), rotation: [0, 0, 0], scale: scale.map(rnd),
  params: { thickness }, repeat: { count: 1, axis: 'z', spacing: 6 }, group, ...extra,
});
const carve = (type, name, pos, scale, group, extra = {}) => ({
  type, name, mode: 'sub', material: 'stone', visible: true,
  position: pos.map(rnd), rotation: [0, 0, 0], scale: scale.map(rnd),
  params: type === 'vault' ? { arch: 'rounded', thickness: 0, flatten: 0, join: false } : {},
  repeat: { count: 1, axis: 'z', spacing: 6 }, group, ...extra,
});

const eaFrame = (name, pos, cfg, group, extra = {}) => ({
  type: 'gothic_frame', name, mode: 'add', material: 'deepslate_tiles', visible: true,
  position: pos.map(rnd), rotation: [0, 0, 0], scale: [1, 1, 1],
  params: {}, repeat: { count: 1, axis: 'z', spacing: 6 }, group,
  gothic: defaultGothicFrame({ name, ...cfg }),
  ...extra,
});

// Concave curved-eave East Asian roof seated flush onto wallTopY (y=0..1 are dougong brackets overlapping top 2 wall rows)
const eaRoof = (name, pos, cfg, group, extra = {}) => eaFrame(name, [pos[0], pos[1] - 2, pos[2]], {
  kind: 'ea_roof', ...cfg,
}, group, extra);

// Exposed post-and-beam timber colonnade, shoji panels & optional engawa veranda
const eaFacade = (name, pos, cfg, group, extra = {}) => eaFrame(name, pos, {
  kind: 'ea_facade', ...cfg,
}, group, extra);

// Curved-lintel ceremonial Torii / Pailou gate
const eaTorii = (name, pos, cfg, group, extra = {}) => eaFrame(name, pos, {
  kind: 'ea_torii', ...cfg,
}, group, extra);

// Helper: hollow plastered timber hall with post-and-beam facade + sweeping curved-eave roof!
function addHall(out, {
  name, cx, cz, baseY, w, l, h, rise, m, palId, group,
  roofStyle = 'irimoya', eave = 3, veranda = false, plinth = true,
  rotY = 0, skipCenterFront, skipCenterBack, skipCenterLeft, skipCenterRight, skipRanges = null,
  doorFront = true, doorBack = false, doorLeft = false, doorRight = false,
  sides = null, sorin = false, sorinHeight = 6,
  gableEnds = 'both', wallMat = null,
}) {
  const W = odd(w, 5);
  const L = odd(l, 5);
  const H = Math.max(4, Math.round(h));
  const t = 1.5;
  const mat = wallMat || m.wall;
  const rot = [0, rotY, 0];
  const rotated = Math.round(rotY / 90) % 2 !== 0;
  const bxW = rotated ? L : W;
  const bxL = rotated ? W : L;

  const skFront = skipCenterFront !== undefined ? skipCenterFront : doorFront;
  const skBack = skipCenterBack !== undefined ? skipCenterBack : doorBack;
  const skLeft = skipCenterLeft !== undefined ? skipCenterLeft : doorLeft;
  const skRight = skipCenterRight !== undefined ? skipCenterRight : doorRight;

  // Hollow plaster walls
  out.push(box(`${name} walls`, mat, [cx, baseY + H / 2, cz], [bxW, H, bxL], group));
  out.push(carve('box', `${name} interior`, [cx, baseY + H / 2, cz], [Math.max(3, bxW - 2 * t), H + 0.5, Math.max(3, bxL - 2 * t)], group));

  // Optional open doorway cutouts (local front=+Z, back=-Z, left=-X, right=+X; when rotY=90: front=+X, back=-X, left=+Z, right=-Z)
  const dw = Math.min(3, Math.max(3, odd(Math.min(W, L) * 0.25, 3)));
  const dh = Math.max(3, Math.min(4, H - 1));
  if (doorFront) {
    if (!rotated) {
      out.push(carve('box', `${name} front doorway`, [cx, baseY + dh / 2, cz + L / 2], [dw, dh, 4], group));
    } else {
      out.push(carve('box', `${name} east doorway`, [cx + L / 2, baseY + dh / 2, cz], [4, dh, dw], group));
    }
  }
  if (doorBack) {
    if (!rotated) {
      out.push(carve('box', `${name} rear doorway`, [cx, baseY + dh / 2, cz - L / 2], [dw, dh, 4], group));
    } else {
      out.push(carve('box', `${name} west doorway`, [cx - L / 2, baseY + dh / 2, cz], [4, dh, dw], group));
    }
  }
  if (doorLeft) {
    if (!rotated) {
      out.push(carve('box', `${name} west doorway`, [cx - W / 2, baseY + dh / 2, cz], [4, dh, dw], group));
    } else {
      out.push(carve('box', `${name} front doorway`, [cx, baseY + dh / 2, cz + W / 2], [dw, dh, 4], group));
    }
  }
  if (doorRight) {
    if (!rotated) {
      out.push(carve('box', `${name} east doorway`, [cx + W / 2, baseY + dh / 2, cz], [4, dh, dw], group));
    } else {
      out.push(carve('box', `${name} rear doorway`, [cx, baseY + dh / 2, cz - W / 2], [dw, dh, 4], group));
    }
  }

  // Post-and-beam timber framing, shoji screens & optional engawa veranda
  out.push(eaFacade(`${name} timber facade`, [cx, baseY, cz], {
    span: W, length: L, wallHeight: H, veranda, plinth,
    skipCenterFront: skFront, skipCenterBack: skBack,
    skipCenterLeft: skLeft, skipCenterRight: skRight,
    skipRanges, sides, paletteId: palId,
  }, group, { rotation: rot }));

  // Sweeping concave curved-eave roof seated flush on wall top!
  out.push(eaRoof(`${name} curved roof`, [cx, baseY + H, cz], {
    wallSpan: W, wallLen: L, rise: Math.max(3, Math.round(rise)),
    eaveOverhang: eave, roofStyle, gableEnds, sorin, sorinHeight,
    lanterns: true, paletteId: palId,
  }, 'Roof', { rotation: rot }));
}

// Stepped stone approach staircase climbing 1 block per step from y=startY up to y=topY on a +z/-z/+x/-x face
function addSteps(out, name, mat, cx, zFace, topY, width, dir = '+z', group = 'Foundation', startY = 0) {
  const h = Math.round(topY);
  const s0 = Math.round(startY);
  if (h - s0 < 2) return;
  const w = Math.max(3, odd(width, 3));
  const sign = (dir === '-z' || dir === '-x') ? -1 : 1;
  const alongX = dir === '+x' || dir === '-x';
  for (let step = s0 + 1; step < h; step++) {
    const dist = h - step; // step=h-1 is closest to face (dist=1), step=s0+1 is farthest
    const pos = alongX ? [cx + sign * (dist - 0.5), step / 2, zFace] : [cx, step / 2, zFace + sign * (dist - 0.5)];
    const scl = alongX ? [1.2, step, w] : [w, step, 1.2];
    out.push(box(`${name} step ${step}`, mat, pos, scl, group));
  }
}

// Helper: stepped battered ishigaki stone terrace base
function addIshigakiBase(out, name, cx, cz, w, l, h, m, group = 'Foundation') {
  const H = Math.max(1, Math.round(h));
  if (H <= 2) {
    out.push(box(name, m.infill === 'sandstone' ? 'sandstone' : 'stone_bricks', [cx, H / 2, cz], [w, H, l], group));
    return;
  }
  const steps = Math.min(3, Math.max(2, Math.round(H / 2)));
  const stepH = H / steps;
  for (let i = 0; i < steps; i++) {
    const flare = (steps - 1 - i) * 2;
    const mat = i === 0 ? 'cobbled_deepslate' : (m.infill === 'sandstone' ? 'sandstone' : 'stone_bricks');
    out.push(box(`${name} tier ${i + 1}`, mat, [cx, i * stepH + stepH / 2, cz], [w + flare, stepH + 0.1, l + flare], group));
  }
}

// ============================================================================
// 1. MODULAR EAST ASIAN FORTIFIED WALL SEGMENTS (category: 'wall')
// ============================================================================
function buildEastAsianWallLayout(sz, m, palId = 'kyoto-crimson', opts = {}) {
  const seed = Math.max(1, Math.floor(Number(opts?.seed) || 5011));
  const requestedPlan = opts?.plan || 'straight';
  const wallCfg = {
    kind: 'ea_wall',
    wallPlan: requestedPlan,
    thickness: odd(clamp(sz.width ?? 7, 5, 11), 5),
    length: odd(clamp(sz.length ?? 19, 11, 35), 11),
    wallHeight: clamp(Math.round(sz.wallHeight ?? 15), 6, 34),
    parapetHeight: clamp(Math.round(sz.roofRise ?? 4), 2, 10),
    seed,
    paletteId: palId,
  };
  const sp = eastAsianWallSpec(wallCfg);
  const planMeta = WALL_PLANS.find((p) => p.id === sp.plan) || WALL_PLANS[1];
  const tier = eastAsianWallTier(sp.H, sp.T);
  const shape = eaFrame(planMeta.title, [0, 0, 0], {
    ...wallCfg,
    wallPlan: sp.plan,
    name: planMeta.title,
  }, planMeta.title);

  const features = [
    tier.label,
    `${sp.T}-block thick ishigaki`,
    'Vertical stone gradient',
    'Ceramic-tile dobei coping',
  ];
  if (tier.galleries >= 1) features.push(tier.galleries >= 2 ? '2 vaulted patrol galleries' : 'Vaulted garrison corridor');
  if (sp.bastions.length) features.push(`${sp.bastions.length} yagura bastion${sp.bastions.length > 1 ? 's' : ''}`);
  if (sp.gate) features.push('Otemon vaulted gatehouse');
  if (sp.plan === 'stepped') features.push('Terraced Great Wall stairs');
  features.push(`${sp.connectors.length} flush connectors`);

  return {
    shapes: [shape],
    meta: { plan: sp.plan, planLabel: planMeta.title, seed: sp.seed, features },
  };
}

// ============================================================================
// 2. TEMPLES & SHRINES (category: 'church')
// ============================================================================

// 2A. Grand Five-Tier Pagoda
function buildGrandPagoda(sz, m, palId = 'kyoto-crimson') {
  const baseW = odd(sz.width, 13);
  const baseL = odd(sz.length, 13);
  const tiers = 5;
  const totalWallH = Math.max(18, Math.round(sz.wallHeight));
  const topRoofRise = Math.max(4, Math.round(sz.roofRise));
  const baseH = Math.max(2, Math.round(totalWallH * 0.14));
  const tierH = Math.max(4, Math.round((totalWallH - baseH) / tiers));
  const out = [];

  // Stepped stone sanctuary terrace
  addIshigakiBase(out, 'Pagoda stone terrace', 0, 0, baseW + 4, baseL + 4, baseH, m, 'Foundation');

  let curY = baseH;
  for (let i = 0; i < tiers; i++) {
    const shrink = i * 2;
    const tw = odd(Math.max(5, baseW - shrink), 5);
    const tl = odd(Math.max(5, baseL - shrink), 5);
    const th = Math.max(4, i === 0 ? tierH + 1 : tierH);
    const tr = i === tiers - 1 ? Math.max(5, topRoofRise) : Math.max(3, Math.round(topRoofRise * 0.58));
    const isTop = i === tiers - 1;
    const grp = `Tier ${i + 1}`;
    addHall(out, {
      name: `Pagoda tier ${i + 1}`,
      cx: 0, cz: 0, baseY: curY, w: tw, l: tl, h: th, rise: tr,
      m, palId, group: grp,
      roofStyle: 'pagoda', eave: isTop ? 4 : 3,
      veranda: i === 0, plinth: false,
      doorFront: i === 0, doorBack: i === 0,
      skipCenterFront: i === 0, skipCenterBack: i === 0,
      sorin: isTop, sorinHeight: Math.max(6, Math.round(topRoofRise * 1.1)),
    });
    curY += th + 1;
  }

  // Ceremonial entry Torii gate in front of the pagoda terrace!
  out.push(eaTorii('Pagoda approach torii', [0, 0, baseL / 2 + 5], {
    portalWidth: Math.min(9, odd(baseW * 0.52, 5)),
    portalHeight: Math.max(7, Math.min(10, baseH + tierH + 2)),
    paletteId: palId,
  }, 'Torii Gate'));

  return out;
}

// 2B. Kyoto Shrine & Torii Sanctuary Complex
function buildKyotoShrine(sz, m, palId = 'kyoto-crimson') {
  const W = odd(sz.width, 15);
  const L = odd(sz.length, 19);
  const H = Math.max(7, Math.round(sz.wallHeight));
  const R = Math.max(6, Math.round(sz.roofRise));
  const baseH = 2;
  const wingW = odd(Math.max(7, Math.round(W * 0.48)), 7);
  const wingL = odd(Math.max(7, Math.round(L * 0.44)), 7);
  const wingH = Math.max(5, Math.round(H * 0.78));
  const wingR = Math.max(4, Math.round(R * 0.65));
  const wingX = W / 2 + wingW / 2 + 2;
  const wingZ = Math.round(L * 0.14);
  const out = [];

  addIshigakiBase(out, 'Shrine main terrace', 0, -2, W + 6, L + 6, baseH, m, 'Foundation');
  addHall(out, {
    name: 'Honden main sanctuary',
    cx: 0, cz: -2, baseY: baseH, w: W, l: L, h: H, rise: R,
    m, palId, group: 'Main Sanctuary',
    roofStyle: 'irimoya', eave: 4, veranda: true, plinth: false,
    doorFront: true, doorBack: false, skipCenterFront: true,
  });

  // Twin flanking prayer pavilions (West Kagura dance pavilion & East Bell pavilion)
  for (const s of [-1, 1]) {
    const lbl = s < 0 ? 'Kagura Pavilion' : 'Bell Pavilion';
    addIshigakiBase(out, `${lbl} base`, s * wingX, wingZ, wingW + 2, wingL + 2, 1, m, 'Foundation');
    addHall(out, {
      name: lbl, cx: s * wingX, cz: wingZ, baseY: 1,
      w: wingW, l: wingL, h: wingH, rise: wingR,
      m, palId, group: lbl,
      roofStyle: 'pagoda', eave: 3, veranda: false, plinth: true,
      doorFront: true, skipCenterFront: true,
    });
  }

  // Grand Approach Torii Gate centered in the forecourt (+Z)
  out.push(eaTorii('Grand shrine torii', [0, 0, L / 2 + 6], {
    portalWidth: odd(Math.min(11, Math.max(7, Math.round(W * 0.52))), 7),
    portalHeight: Math.max(8, Math.min(12, H + 2)),
    paletteId: palId,
  }, 'Torii Gate'));

  return out;
}

// 2C. Mountain Zen Monastery
function buildZenMonastery(sz, m, palId = 'kyoto-crimson') {
  const W = odd(sz.width, 13);
  const L = odd(sz.length, 21);
  const H = Math.max(8, Math.round(sz.wallHeight));
  const R = Math.max(6, Math.round(sz.roofRise));
  const baseH = 3;
  const lowH = Math.max(5, Math.round(H * 0.56));
  const upH = Math.max(4, H - lowH);
  const upW = odd(Math.max(7, W - 4), 7);
  const upL = odd(Math.max(11, L - 4), 11);
  const out = [];

  addIshigakiBase(out, 'Monastery mountain terrace', 0, 0, W + 6, L + 6, baseH, m, 'Foundation');

  // Lower meditation hall + sweeping skirt roof
  addHall(out, {
    name: 'Lower meditation hall',
    cx: 0, cz: 0, baseY: baseH, w: W, l: L, h: lowH, rise: Math.max(4, Math.round(R * 0.55)),
    m, palId, group: 'Meditation Hall',
    roofStyle: 'irimoya', eave: 4, veranda: true, plinth: false,
    doorFront: true, doorBack: true, skipCenterFront: true, skipCenterBack: true,
  });

  // Upper clerestory sutra hall crowned with dramatic double-tier irimoya roof!
  addHall(out, {
    name: 'Upper sutra clerestory',
    cx: 0, cz: 0, baseY: baseH + lowH, w: upW, l: upL, h: upH, rise: R,
    m, palId, group: 'Sutra Hall',
    roofStyle: 'irimoya', eave: 3, veranda: false, plinth: false,
    doorFront: false, skipCenterFront: false,
  });

  // Entry ceremonial Torii Gate
  out.push(eaTorii('Monastery mountain gate', [0, 0, L / 2 + 6], {
    portalWidth: 7, portalHeight: Math.max(8, Math.min(11, H + 1)), paletteId: palId,
  }, 'Torii Gate'));

  return out;
}

// ============================================================================
// 3. HOUSES & ESTATES (category: 'house') — including Procedural Estate Generator!
// ============================================================================
function buildProceduralEastAsianEstate(sz, m, palId = 'kyoto-crimson', opts = {}) {
  const seed = Math.max(1, Math.floor(Number(opts?.seed) || 5101));
  const rng = mulberry32(seed);
  const planChoices = ['siheyuan', 'l-shoin', 'u-pavilion', 'h-compound', 'asymmetric'];
  const requested = opts?.plan && opts.plan !== 'random' ? opts.plan : null;
  const plan = requested && planChoices.includes(requested)
    ? requested
    : planChoices[Math.floor(rng() * planChoices.length)];
  const mirror = rng() < 0.5 ? 1 : -1;

  const W = odd(sz.width, 13);
  const L = odd(sz.length, 17);
  const H = Math.max(6, Math.round(sz.wallHeight));
  const R = Math.max(5, Math.round(sz.roofRise));
  const baseH = 1;
  const out = [];
  const features = [];

  const mainW = odd(Math.max(9, Math.round(W * 0.88)), 9);
  const mainL = odd(Math.max(9, Math.round(L * 0.46)), 9);
  const wingW = odd(Math.max(7, Math.round(W * 0.46)), 7);
  const wingL = odd(Math.max(9, Math.round(L * 0.58)), 9);
  const wingH = Math.max(5, H - 1);
  const wingR = Math.max(4, Math.round(R * 0.78));

  if (plan === 'siheyuan') {
    // Classic 4-wing walled courtyard estate (North main hall, East & West wings, South gate pavilion!)
    const courtZ = Math.round(L * 0.42);
    const sideX = Math.round(mainW / 2 + wingW / 2 - 1);
    addIshigakiBase(out, 'Courtyard stone paving', 0, 0, sideX * 2 + wingW + 2, courtZ * 2 + mainL + 2, baseH, m, 'Foundation');
    addHall(out, {
      name: 'North main hall', cx: 0, cz: -courtZ, baseY: baseH, w: mainW + 2, l: mainL, h: H + 1, rise: R,
      m, palId, group: 'Main Hall', roofStyle: 'irimoya', eave: 3, veranda: true, plinth: false,
      rotY: 90, doorFront: false, doorLeft: true, doorRight: true,
      skipCenterFront: false, skipCenterLeft: true, skipCenterRight: true,
    });
    for (const s of [-1, 1]) {
      const lbl = s < 0 ? 'West Wing' : 'East Wing';
      addHall(out, {
        name: lbl, cx: s * sideX, cz: 0, baseY: baseH, w: wingW, l: wingL, h: wingH, rise: wingR,
        m, palId, group: lbl, roofStyle: 'gable', eave: 2, veranda: false, plinth: false,
        doorFront: false, doorLeft: s > 0, doorRight: s < 0,
        skipCenterFront: false, skipCenterLeft: s > 0, skipCenterRight: s < 0,
      });
    }
    // South entry gate pavilion with carved courtyard passage
    const gateW = odd(Math.max(7, Math.round(mainW * 0.72)), 7);
    const gateL = odd(Math.max(5, Math.round(wingW * 0.78)), 5);
    addHall(out, {
      name: 'South gate pavilion', cx: 0, cz: courtZ, baseY: baseH, w: gateW, l: gateL, h: wingH, rise: wingR,
      m, palId, group: 'Gate Pavilion', roofStyle: 'irimoya', eave: 3, veranda: false, plinth: false,
      doorFront: true, doorBack: true, skipCenterFront: true, skipCenterBack: true,
    });
    features.push('4-wing Siheyuan courtyard', 'South gate pavilion', 'North veranda main hall');
  } else if (plan === 'l-shoin') {
    // Classic Japanese L-Shoin garden villa with corner viewing pavilion
    const wx = mirror * (mainW / 2 + wingL / 2 - 1);
    const wz = Math.round(-L * 0.2);
    addIshigakiBase(out, 'Main wing foundation', 0, 0, mainW + 4, L + 4, baseH, m, 'Foundation');
    addHall(out, {
      name: 'Shoin main residence', cx: 0, cz: 0, baseY: baseH, w: mainW, l: L, h: H, rise: R,
      m, palId, group: 'Main Residence', roofStyle: 'irimoya', eave: 3, veranda: true, plinth: false,
      doorFront: true, skipCenterFront: true,
      skipRanges: { [mirror > 0 ? 'right' : 'left']: [[wz - wingW / 2 - 0.5, wz + wingW / 2 + 0.5]] },
    });
    addIshigakiBase(out, 'Garden wing foundation', wx, wz, wingL + 2, wingW + 2, baseH, m, 'Foundation');
    addHall(out, {
      name: 'Garden guest wing', cx: wx, cz: wz, baseY: baseH, w: wingW, l: wingL, h: wingH, rise: wingR,
      m, palId, group: 'Garden Wing', roofStyle: 'irimoya', eave: 3, veranda: false, plinth: false,
      rotY: 90, doorFront: mirror < 0, doorBack: mirror > 0, doorLeft: true,
      skipCenterFront: mirror < 0, skipCenterBack: mirror > 0, skipCenterLeft: true,
    });
    out.push(carve('box', 'Shoin-to-wing doorway', [mirror * (mainW / 2), baseH + 2, wz], [5, 4, Math.max(3, wingW - 3)], 'Garden Wing'));
    const pavX = mirror * (mainW / 2 + wingL - 2);
    const pavZ = Math.round(L * 0.25);
    addHall(out, {
      name: 'Tea garden pavilion', cx: pavX, cz: pavZ, baseY: baseH, w: 7, l: 7, h: Math.max(5, wingH - 1), rise: 4,
      m, palId, group: 'Garden Pavilion', roofStyle: 'pagoda', eave: 3, veranda: false, plinth: true,
      doorFront: true, skipCenterFront: true,
    });
    features.push('L-Shoin estate wing', 'Wrap-around engawa', 'Tea garden pavilion');
  } else if (plan === 'u-pavilion') {
    const spanW = odd(Math.max(wingW * 2 + 7, Math.round(W * 1.15)), 15);
    const sideX = spanW / 2 - wingW / 2 + 1;
    const rearZ = -Math.round(wingL * 0.36);
    addIshigakiBase(out, 'Estate forecourt terrace', 0, 0, spanW + 4, wingL + mainL, baseH, m, 'Foundation');
    addHall(out, {
      name: 'Central reception hall', cx: 0, cz: rearZ, baseY: baseH, w: mainL, l: spanW, h: H + 1, rise: R,
      m, palId, group: 'Main Hall', roofStyle: 'irimoya', eave: 3, veranda: true, plinth: false,
      rotY: 90, doorFront: false, doorLeft: true, doorRight: true,
      skipCenterFront: false, skipCenterLeft: true, skipCenterRight: true,
    });
    for (const s of [-1, 1]) {
      const lbl = s < 0 ? 'West Pavilion Wing' : 'East Pavilion Wing';
      addHall(out, {
        name: lbl, cx: s * sideX, cz: Math.round(wingL * 0.24), baseY: baseH,
        w: wingW, l: wingL, h: wingH, rise: wingR,
        m, palId, group: lbl, roofStyle: 'irimoya', eave: 3, veranda: false, plinth: false,
        doorFront: true, skipCenterFront: true,
      });
    }
    out.push(eaTorii('Forecourt garden gate', [0, 0, Math.round(wingL * 0.72) + 2], {
      portalWidth: 7, portalHeight: 8, paletteId: palId,
    }, 'Torii Gate'));
    features.push('Formal U-courtyard', 'Twin projecting wings', 'Ceremonial entry gate');
  } else if (plan === 'h-compound') {
    const bridgeL = odd(Math.max(11, Math.round(W * 0.92)), 11);
    const sideX = bridgeL / 2 + wingW / 2 - 1;
    addIshigakiBase(out, 'Daikoku terrace', 0, 0, sideX * 2 + wingW + 2, L + 4, baseH, m, 'Foundation');
    addHall(out, {
      name: 'Central banquet hall', cx: 0, cz: 0, baseY: baseH, w: mainL, l: bridgeL, h: H + 1, rise: R,
      m, palId, group: 'Banquet Hall', roofStyle: 'irimoya', eave: 3, veranda: false, plinth: false,
      rotY: 90, doorFront: true, doorBack: true, doorLeft: true, doorRight: true,
      skipCenterFront: true, skipCenterBack: true, skipCenterLeft: true, skipCenterRight: true,
    });
    for (const s of [-1, 1]) {
      const lbl = s < 0 ? 'West Residence' : 'East Residence';
      addHall(out, {
        name: lbl, cx: s * sideX, cz: 0, baseY: baseH, w: wingW, l: L, h: wingH, rise: wingR,
        m, palId, group: lbl, roofStyle: 'irimoya', eave: 3, veranda: false, plinth: false,
        doorFront: true, doorLeft: s > 0, doorRight: s < 0,
        skipCenterFront: true, skipCenterLeft: s > 0, skipCenterRight: s < 0,
      });
      out.push(carve('box', `${lbl} banquet passage`, [s * (bridgeL / 2), baseH + 2, 0], [5, 4, 3], lbl));
    }
    features.push('H-Plan grand compound', 'Central banquet hall', 'Twin residence wings');
  } else {
    // Asymmetric stepped cliffside mountain villa with 2-tier watch pavilion!
    const lowBase = 1, hiBase = 3;
    const ux = mirror * (mainW / 2 + 2);
    const uz = -Math.round(L * 0.22);
    const tx = ux + mirror * Math.round(wingL * 0.35);
    const tz = uz + Math.round(wingW * 0.55);
    addIshigakiBase(out, 'Lower hillside terrace', -mirror * 3, 2, mainW + 4, L + 2, lowBase, m, 'Foundation');
    addIshigakiBase(out, 'Upper cliff terrace', ux, uz, wingL + 4, wingW + 4, hiBase, m, 'Foundation');
    addIshigakiBase(out, 'Viewing tower cliff base', tx, tz, 9, 9, hiBase, m, 'Foundation');
    addSteps(out, 'Upper cliff approach', 'stone_bricks', ux, uz + (wingW + 4) / 2, hiBase, 5, '+z', 'Foundation');
    addSteps(out, 'Tower cliff steps', 'stone_bricks', tx, tz + 4.5, hiBase, 3, '+z', 'Foundation');
    addHall(out, {
      name: 'Lower cedar hall', cx: -mirror * 3, cz: 2, baseY: lowBase, w: mainW, l: L, h: H, rise: R,
      m, palId, group: 'Lower Hall', roofStyle: 'irimoya', eave: 3, veranda: true, plinth: false,
      doorFront: true, skipCenterFront: true,
    });
    addHall(out, {
      name: 'Upper cliff pavilion', cx: ux, cz: uz, baseY: hiBase, w: wingW, l: wingL, h: H, rise: R,
      m, palId, group: 'Upper Pavilion', roofStyle: 'irimoya', eave: 3, veranda: false, plinth: false,
      rotY: 90, doorFront: false, doorLeft: true, skipCenterFront: false, skipCenterLeft: true,
    });
    // Tall 2-story corner moon-viewing tower!
    addHall(out, {
      name: 'Moon-viewing tower', cx: tx, cz: tz, baseY: hiBase, w: 7, l: 7, h: H + 3, rise: Math.max(5, wingR),
      m, palId, group: 'Viewing Tower', roofStyle: 'pagoda', eave: 3, veranda: false, plinth: false,
      doorFront: true, skipCenterFront: true, sorin: true, sorinHeight: 4,
    });
    features.push('Stepped mountain terraces', 'Moon-viewing tower', 'Asymmetric hillside wings');
  }

  // Optional garden lantern torii accent on larger random estates
  if (plan !== 'u-pavilion' && rng() < 0.6) {
    out.push(eaTorii('Garden entry torii', [0, 0, Math.round(L / 2) + 5], {
      portalWidth: 5, portalHeight: 7, paletteId: palId,
    }, 'Torii Gate'));
    features.push('Garden torii entry');
  }

  const planMeta = EA_ESTATE_PLANS.find((p) => p.id === plan) || EA_ESTATE_PLANS[1];
  return {
    shapes: out,
    meta: { plan, planLabel: planMeta.title, seed, features },
  };
}

// 3D. Traditional Machiya Townhouse
function buildMachiyaTownhouse(sz, m, palId = 'kyoto-crimson') {
  const W = odd(sz.width, 9);
  const L = odd(sz.length, 13);
  const H = Math.max(8, Math.round(sz.wallHeight));
  const R = Math.max(5, Math.round(sz.roofRise));
  const gH = Math.max(4, Math.round(H * 0.48));
  const uH = Math.max(4, H - gH);
  const out = [];

  addIshigakiBase(out, 'Machiya stone plinth', 0, 0, W + 2, L + 2, 1, m, 'Foundation');
  // Ground merchant shop floor + projecting front curved rain awning eave (hisashi)
  addHall(out, {
    name: 'Ground shop floor', cx: 0, cz: 0, baseY: 1, w: W, l: L, h: gH, rise: 3,
    m, palId, group: 'Shop Floor', roofStyle: 'irimoya', eave: 2, veranda: false, plinth: false,
    doorFront: true, doorBack: true, skipCenterFront: true, skipCenterBack: true,
  });
  // Slightly inset traditional upper residence story crowned with sweeping kirizuma gable roof!
  addHall(out, {
    name: 'Upper residence floor', cx: 0, cz: 0, baseY: 1 + gH, w: W, l: odd(Math.max(9, L - 2), 9), h: uH, rise: R,
    m, palId, group: 'Upper Floor', roofStyle: 'gable', eave: 3, veranda: false, plinth: false,
    doorFront: false, skipCenterFront: false,
  });

  return out;
}

// ============================================================================
// 4. CASTLES & KEEPS (category: 'castle')
// ============================================================================

// 4A. Grand Tenshu Castle Fortress (Japanese Ishigaki Castle + Corner Yagura + 3-Tier Tenshu Keep!)
function buildTenshuCastle(sz, m, palId = 'kyoto-crimson') {
  const W = odd(sz.width, 25);
  const L = odd(sz.length, 27);
  const curtainH = Math.max(7, Math.round(sz.wallHeight));
  const keepRise = Math.max(6, Math.round(sz.roofRise));
  const wallT = 3;
  const out = [];

  // 1. Battered Ishigaki Curtain Walls framing the castle bailey
  addIshigakiBase(out, 'Castle outer ishigaki', 0, 0, W, L, curtainH, m, 'Curtain Walls');
  out.push(carve('box', 'Castle bailey courtyard', [0, 2 + curtainH / 2, 0], [W - wallT * 2, curtainH + 1, L - wallT * 2], 'Curtain Walls'));

  // 2. Four Corner Yagura Watch-Turrets with Sweeping Curved Pagoda Roofs!
  const yagW = odd(Math.max(5, Math.round(W * 0.22)), 5);
  const yagH = Math.max(5, Math.round(curtainH * 0.72));
  for (const sx of [-1, 1]) for (const szSide of [-1, 1]) {
    const cx = sx * (W / 2 - yagW / 2 + 1);
    const cz = szSide * (L / 2 - yagW / 2 + 1);
    addHall(out, {
      name: 'Corner yagura turret', cx, cz, baseY: curtainH, w: yagW, l: yagW, h: yagH, rise: 4,
      m, palId, group: 'Yagura Turrets', roofStyle: 'pagoda', eave: 3, veranda: false, plinth: false,
      doorFront: false, skipCenterFront: false,
    });
  }

  // 3. Otemon Castle Gatehouse on the front (+Z) curtain wall
  const gateW = odd(Math.max(9, Math.round(W * 0.34)), 9);
  const gateL = odd(Math.max(5, wallT + 2), 5);
  const archW = odd(Math.max(3, Math.round(gateW * 0.34)), 3);
  const archH = Math.max(4, Math.min(6, curtainH - 1));
  out.push(carve('vault', 'Otemon vaulted gate passage', [0, archH / 2, L / 2], [archW, archH, wallT + 6], 'Gatehouse'));
  addHall(out, {
    name: 'Otemon gatehouse bridge', cx: 0, cz: L / 2, baseY: curtainH, w: gateW, l: gateL, h: 5, rise: 4,
    m, palId, group: 'Gatehouse', roofStyle: 'irimoya', eave: 3, veranda: false, plinth: false,
    rotY: 90, doorFront: false, skipCenterFront: false,
  });

  // 4. Soaring 3-Tier Central Tenshu Main Keep on High Stone Plinth!
  const kBaseH = Math.max(4, Math.round(curtainH * 0.75));
  const kW1 = odd(Math.max(11, Math.round(W * 0.48)), 11);
  const kL1 = odd(Math.max(11, Math.round(L * 0.44)), 11);
  const keepZ = -Math.round(L * 0.12);
  addIshigakiBase(out, 'Tenshu stone tenshudai', 0, keepZ, kW1 + 4, kL1 + 4, kBaseH, m, 'Main Keep');

  let ky = kBaseH;
  for (let i = 0; i < 3; i++) {
    const tw = odd(Math.max(5, kW1 - i * 2), 5);
    const tl = odd(Math.max(5, kL1 - i * 2), 5);
    const th = i === 0 ? 6 : 5;
    const isTop = i === 2;
    addHall(out, {
      name: `Tenshu keep tier ${i + 1}`, cx: 0, cz: keepZ, baseY: ky, w: tw, l: tl, h: th,
      rise: isTop ? keepRise : Math.max(4, Math.round(keepRise * 0.62)),
      m, palId, group: 'Main Keep',
      roofStyle: isTop ? 'irimoya' : 'pagoda', eave: isTop ? 4 : 3,
      veranda: i === 2, plinth: false,
      doorFront: i === 0, skipCenterFront: i === 0,
      sorin: false,
    });
    ky += th + 1;
  }

  return out;
}

// 4B. Imperial Palace Citadel Keep
function buildImperialCitadel(sz, m, palId = 'kyoto-crimson') {
  const W = odd(sz.width, 19);
  const L = odd(sz.length, 23);
  const H = Math.max(12, Math.round(sz.wallHeight));
  const R = Math.max(7, Math.round(sz.roofRise));
  const baseH = Math.max(4, Math.round(H * 0.28));
  const lowerH = Math.max(6, Math.round((H - baseH) * 0.56));
  const upperH = Math.max(5, H - baseH - lowerH);
  const hallW = odd(Math.max(13, Math.round(W * 0.72)), 13);
  const hallL = odd(Math.max(15, Math.round(L * 0.68)), 15);
  const out = [];

  // Monumental 3-tier imperial palace stone terrace + grand front imperial approach staircase
  addIshigakiBase(out, 'Imperial palace terrace', 0, 0, W, L, baseH, m, 'Base Terrace');
  addSteps(out, 'Imperial approach', 'stone_bricks', 0, L / 2, baseH, 7, '+z', 'Base Terrace');

  // Double-eave Imperial Hall of Supreme Harmony rising from the terrace
  addHall(out, {
    name: 'Imperial throne hall lower', cx: 0, cz: 0, baseY: baseH, w: hallW, l: hallL, h: lowerH,
    rise: Math.max(4, Math.round(R * 0.58)), m, palId, group: 'Throne Hall',
    roofStyle: 'irimoya', eave: 4, veranda: true, plinth: false,
    doorFront: true, doorBack: true, doorLeft: true, doorRight: true,
    skipCenterFront: true, skipCenterBack: true, skipCenterLeft: true, skipCenterRight: true,
  });
  addHall(out, {
    name: 'Imperial throne hall crown', cx: 0, cz: 0, baseY: baseH + lowerH,
    w: odd(Math.max(7, hallW - 4), 7), l: odd(Math.max(9, hallL - 4), 9), h: upperH, rise: R,
    m, palId, group: 'Throne Hall', roofStyle: 'irimoya', eave: 4, veranda: false, plinth: false,
    doorFront: false, skipCenterFront: false,
  });

  // Four corner imperial watch pavilions anchored on the stone terrace corners!
  const pavW = odd(Math.max(5, Math.round(W * 0.24)), 5);
  for (const sx of [-1, 1]) for (const szSide of [-1, 1]) {
    addHall(out, {
      name: 'Corner watch pavilion',
      cx: sx * (W / 2 - pavW / 2), cz: szSide * (L / 2 - pavW / 2),
      baseY: baseH, w: pavW, l: pavW, h: Math.max(5, lowerH), rise: Math.max(4, Math.round(R * 0.55)),
      m, palId, group: 'Corner Pavilions', roofStyle: 'pagoda', eave: 3, veranda: false, plinth: false,
      doorFront: szSide < 0, doorBack: szSide > 0,
      skipCenterFront: szSide < 0, skipCenterBack: szSide > 0,
      sorin: true, sorinHeight: 4,
    });
  }

  return out;
}

// ============================================================================
// 5. INNS & TEAHOUSES (category: 'inn') — Standalone!
// ============================================================================

// 5A. Bamboo Teahouse & Noodle Tavern
function buildTeahouseTavern(sz, m, palId = 'kyoto-crimson') {
  const W = odd(sz.width, 11);
  const L = odd(sz.length, 15);
  const H = Math.max(8, Math.round(sz.wallHeight));
  const R = Math.max(5, Math.round(sz.roofRise));
  const gH = Math.max(4, Math.round(H * 0.5));
  const uH = Math.max(4, H - gH);
  const annexW = odd(Math.max(5, Math.round(W * 0.52)), 5);
  const annexL = odd(Math.max(7, Math.round(L * 0.46)), 7);
  const annexX = -(W / 2 + annexL / 2 - 1);
  const annexZ = -Math.round(L * 0.16);
  const out = [];

  addIshigakiBase(out, 'Teahouse stone terrace', 0, 0, W + 4, L + 4, 1, m, 'Foundation');
  addIshigakiBase(out, 'Kitchen annex base', annexX, annexZ, annexL + 2, annexW + 2, 1, m, 'Foundation');

  // Ground teahouse lounge with wrap-around engawa deck + sweeping intermediate eave
  addHall(out, {
    name: 'Teahouse dining hall', cx: 0, cz: 0, baseY: 1, w: W, l: L, h: gH, rise: 3,
    m, palId, group: 'Teahouse Hall', roofStyle: 'irimoya', eave: 3, veranda: true, plinth: false,
    doorFront: true, skipCenterFront: true,
    skipRanges: { left: [[annexZ - annexW / 2 - 0.5, annexZ + annexW / 2 + 0.5]] },
  });
  // Upper lantern-lit lantern guest loft with sweeping irimoya roof
  addHall(out, {
    name: 'Upper teahouse loft', cx: 0, cz: 0, baseY: 1 + gH, w: odd(Math.max(7, W - 2), 7), l: odd(Math.max(11, L - 2), 11),
    h: uH, rise: R, m, palId, group: 'Upper Loft', roofStyle: 'irimoya', eave: 3, veranda: false, plinth: false,
    doorFront: false, skipCenterFront: false,
  });
  // Cozy side noodle-kitchen & tea-storage annex with direct entry & dining-hall passage
  addHall(out, {
    name: 'Tea kitchen annex', cx: annexX, cz: annexZ, baseY: 1, w: annexW, l: annexL, h: gH + 1, rise: Math.max(4, Math.round(R * 0.65)),
    m, palId, group: 'Kitchen Annex', roofStyle: 'gable', eave: 2, veranda: false, plinth: false,
    rotY: 90, doorFront: true, doorLeft: true, skipCenterFront: true, skipCenterLeft: true,
  });
  out.push(carve('box', 'Teahouse-to-kitchen passage', [-W / 2, 1 + Math.min(4, gH - 1) / 2, annexZ], [5, Math.min(4, gH - 1), Math.max(3, annexW - 2)], 'Kitchen Annex'));
  // Warm stone hearth chimney
  const chimH = H + R + 3;
  out.push(box('Teahouse hearth stack', 'stone_bricks', [W / 2 - 0.5, 1 + chimH / 2, -L * 0.18], [2.5, chimH, 2.5], 'Details'));

  return out;
}

// 5B. Grand Riverside Ryokan & Coaching Inn
function buildRiversideRyokan(sz, m, palId = 'kyoto-crimson') {
  const W = odd(sz.width, 19);
  const L = odd(sz.length, 15);
  const H = Math.max(8, Math.round(sz.wallHeight));
  const R = Math.max(6, Math.round(sz.roofRise));
  const gH = Math.max(4, Math.round(H * 0.48));
  const uH = Math.max(4, H - gH);
  const wingW = odd(Math.max(7, Math.round(W * 0.34)), 7);
  const bridgeW = odd(Math.max(5, W - 2 * wingW + 2), 5);
  const bridgeL = odd(Math.max(9, Math.round(L * 0.72)), 9);
  const wingX = bridgeW / 2 + wingW / 2 - 1;
  const archW = odd(Math.max(3, Math.min(5, bridgeW - 2)), 3);
  const out = [];

  addIshigakiBase(out, 'Ryokan courtyard terrace', 0, 0, W + 4, L + 4, 1, m, 'Foundation');

  // Central drive-through vaulted carriage / palanquin archway + upper bridge gallery!
  out.push(box('Ryokan gate archway piers', m.wall, [0, 1 + gH / 2, 0], [bridgeW, gH, bridgeL], 'Carriage Arch'));
  out.push(carve('vault', 'Vaulted coach passage', [0, 1 + gH / 2, 0], [archW, gH, bridgeL + 6], 'Carriage Arch'));
  addHall(out, {
    name: 'Upper bridge gallery', cx: 0, cz: 0, baseY: 1 + gH, w: bridgeL, l: bridgeW + 2, h: uH, rise: Math.max(4, R - 1),
    m, palId, group: 'Carriage Arch', roofStyle: 'irimoya', eave: 3, veranda: true, plinth: false,
    rotY: 90, doorFront: false, skipCenterFront: false,
  });

  // Twin flanking ryokan guest-suite & hot-spring bath wings
  for (const s of [-1, 1]) {
    const lbl = s < 0 ? 'Guest Suites' : 'Onsen Bath Wing';
    addHall(out, {
      name: `${lbl} lower`, cx: s * wingX, cz: 0, baseY: 1, w: wingW, l: L, h: gH, rise: 3,
      m, palId, group: lbl, roofStyle: 'irimoya', eave: 2, veranda: false, plinth: false,
      doorFront: true, skipCenterFront: true,
    });
    addHall(out, {
      name: `${lbl} upper`, cx: s * wingX, cz: 0, baseY: 1 + gH, w: wingW, l: L, h: uH, rise: R,
      m, palId, group: lbl, roofStyle: 'irimoya', eave: 3, veranda: false, plinth: false,
      doorFront: false, skipCenterFront: false,
    });
  }

  // Steaming Onsen bath pavilion turret in the back corner
  const bathX = wingX + wingW / 2 + 1;
  const bathZ = -L / 2 + 2;
  addIshigakiBase(out, 'Onsen pavilion base', bathX, bathZ, 9, 9, 1, m, 'Foundation');
  addHall(out, {
    name: 'Onsen bath pavilion', cx: bathX, cz: bathZ, baseY: 1, w: 7, l: 7, h: H + 2, rise: Math.max(4, Math.round(R * 0.72)),
    m, palId, group: 'Onsen Pavilion', roofStyle: 'pagoda', eave: 3, veranda: false, plinth: true,
    doorFront: true, skipCenterFront: true, sorin: true, sorinHeight: 4,
  });

  return out;
}

// ============================================================================
// 6. ASTROLOGY & TOWERS (category: 'observatory') — Standalone!
// ============================================================================

// 6A. Imperial Celestial Observatory Tower
function buildCelestialObservatory(sz, m, palId = 'kyoto-crimson') {
  const drumD = odd(sz.width, 11);
  const totalL = odd(Math.max(drumD + 4, Math.round(sz.length)), drumD + 4);
  const drumH = Math.max(14, Math.round(sz.wallHeight));
  const domeH = Math.max(6, Math.round(sz.roofRise));
  const baseH = Math.max(3, Math.round(drumH * 0.2));
  const vestW = odd(Math.max(5, Math.round(drumD * 0.56)), 5);
  const vestL = odd(Math.max(5, Math.round((totalL - drumD) * 0.72 + 3)), 5);
  const vestH = Math.max(5, Math.round(drumH * 0.32));
  const vestZ = drumD / 2 + vestL / 2 - 1.5;
  const out = [];

  // Stepped circular imperial stone terrace
  out.push(cyl('Celestial base terrace', 'stone_bricks', [0, baseH / 2, 0], [drumD + 4, baseH, drumD + 4], 'Foundation'));
  out.push(cyl('Upper battered stone ring', 'cobbled_deepslate', [0, baseH + 1, 0], [drumD + 2, 2, drumD + 2], 'Foundation'));

  // Tall circular white-plaster observatory drum with crimson belt rings & sweeping mid-level pagoda skirt!
  out.push(tube('Observatory main drum', m.wall, [0, baseH + (drumH - baseH) / 2, 0], [drumD, drumH - baseH, drumD], 1.6, 'Observatory Tower'));
  out.push(cyl('Lower crimson belt', m.trim, [0, Math.round(drumH * 0.45), 0], [drumD + 1.4, 1, drumD + 1.4], 'Observatory Tower'));
  out.push(eaRoof('Mid-tower flying skirt', [0, Math.round(drumH * 0.52), 0], {
    wallSpan: drumD, wallLen: drumD, rise: 3, eaveOverhang: 3, roofStyle: 'pagoda', lanterns: true, paletteId: palId,
  }, 'Roof'));

  // Wide corbelled armillary star-gazing deck & hollow celestial dome!
  out.push(cyl('Armillary viewing deck', m.trim, [0, drumH + 0.6, 0], [drumD + 3.6, 1.2, drumD + 3.6], 'Observation Deck'));
  out.push(tube('Armillary parapet', m.trim, [0, drumH + 2.0, 0], [drumD + 3.6, 1.8, drumD + 3.6], 1, 'Observation Deck'));
  out.push(dome('Celestial observatory dome', m.roof, [0, drumH + 1.2 + domeH / 2, 0], [drumD + 1, domeH, drumD + 1], 1.5, 'Dome'));
  out.push(cyl('Armillary zenith lantern', m.trim, [0, drumH + 1.2 + domeH + 0.8, 0], [3, 2, 3], 'Dome'));

  // Attached spiral stair tower (+X)
  const stD = odd(Math.max(5, Math.round(drumD * 0.44)), 5);
  const stH = Math.round(drumH * 0.82);
  const stX = drumD / 2 + stD / 2 - 1.5;
  addHall(out, {
    name: 'Spiral stair tower', cx: stX, cz: -2, baseY: baseH, w: stD, l: stD, h: stH - baseH, rise: 4,
    m, palId, group: 'Stair Turret', roofStyle: 'pagoda', eave: 2, veranda: false, plinth: false,
    doorFront: false, skipCenterFront: false, sorin: true, sorinHeight: 4,
  });

  // Projecting curved-eave Entrance Vestibule (+Z)
  addHall(out, {
    name: 'Observatory entry pavilion', cx: 0, cz: vestZ, baseY: baseH, w: vestW, l: vestL, h: vestH, rise: 4,
    m, palId, group: 'Entrance', roofStyle: 'irimoya', eave: 3, veranda: false, plinth: false,
    doorFront: true, skipCenterFront: true,
  });

  return out;
}

// 6B. Grand Drum & Bell Tower (Gulou / Zhonglou)
function buildDrumBellTower(sz, m, palId = 'kyoto-crimson') {
  const baseW = odd(sz.width, 13);
  const baseL = odd(sz.length, 13);
  const H = Math.max(16, Math.round(sz.wallHeight));
  const R = Math.max(6, Math.round(sz.roofRise));
  const baseH = Math.max(6, Math.round(H * 0.36));
  const tier1H = Math.max(5, Math.round((H - baseH) * 0.52));
  const tier2H = Math.max(5, H - baseH - tier1H);
  const t1W = odd(Math.max(7, baseW - 2), 7);
  const t1L = odd(Math.max(7, baseL - 2), 7);
  const t2W = odd(Math.max(5, t1W - 2), 5);
  const t2L = odd(Math.max(5, t1L - 2), 5);
  const out = [];

  // Battered stone fortress pedestal pierced by 4-way vaulted city cross-archways!
  addIshigakiBase(out, 'Drumtower battered base', 0, 0, baseW, baseL, baseH, m, 'Stone Base');
  const archW = odd(Math.max(3, Math.round(Math.min(baseW, baseL) * 0.3)), 3);
  const archH = Math.max(4, baseH - 2);
  out.push(carve('vault', 'North-South city arch', [0, archH / 2, 0], [archW, archH, baseL + 6], 'Stone Base'));
  out.push(carve('vault', 'East-West city arch', [0, archH / 2, 0], [archW, archH, baseW + 6], 'Stone Base', { rotation: [0, 90, 0] }));
  // Twin ceremonial flanking staircases climbing either side of the South arch up to the drum chamber terrace
  const stairX = Math.max(Math.ceil(archW / 2) + 2, Math.floor(baseW / 2) - 1);
  const landFrontZ = baseL / 2 + 3;
  out.push(box('Drumtower stair terrace bridge', 'stone_bricks', [0, baseH - 0.5, baseL / 2 + 1.5], [stairX * 2 + 3, 1, 3], 'Stone Base'));
  for (const s of [-1, 1]) {
    addSteps(out, s < 0 ? 'West drumtower stair' : 'East drumtower stair', 'stone_bricks', s * stairX, landFrontZ, baseH, 3, '+z', 'Stone Base');
  }

  // Lower crimson Drum Chamber with wrap-around balcony veranda + curved skirt roof
  addHall(out, {
    name: 'Lower drum chamber', cx: 0, cz: 0, baseY: baseH, w: t1W, l: t1L, h: tier1H,
    rise: Math.max(4, Math.round(R * 0.58)), m, palId, group: 'Drum Chamber',
    roofStyle: 'pagoda', eave: 3, veranda: true, plinth: false,
    doorFront: true, doorBack: true, skipCenterFront: true, skipCenterBack: true,
    wallMat: m.trim,
  });

  // Upper Bell Belfry crowned with soaring sweeping pagoda roof & bronze sorin finial!
  addHall(out, {
    name: 'Upper bell chamber', cx: 0, cz: 0, baseY: baseH + tier1H, w: t2W, l: t2L, h: tier2H,
    rise: R, m, palId, group: 'Bell Belfry',
    roofStyle: 'pagoda', eave: 4, veranda: false, plinth: false,
    doorFront: false, skipCenterFront: false, sorin: true, sorinHeight: Math.max(6, Math.round(R * 0.9)),
  });

  return out;
}

// ============================================================================
// 7. GUILDS & CIVIC (category: 'guild') — Standalone!
// ============================================================================

// 7A. Grand Silk & Tea Merchant Guildhall
function buildTeaGuildhall(sz, m, palId = 'kyoto-crimson') {
  const W = odd(sz.width, 19);
  const L = odd(sz.length, 13);
  const H = Math.max(9, Math.round(sz.wallHeight));
  const R = Math.max(6, Math.round(sz.roofRise));
  const loggiaH = Math.max(4, Math.round(H * 0.46));
  const pavW = odd(Math.max(7, Math.round(W * 0.28)), 7);
  const pavL = odd(Math.max(L + 2, Math.round(L * 1.18)), L + 2);
  const pavX = W / 2 - pavW / 2 + 1;
  const archOff = Math.max(4, Math.round((W - pavW) * 0.22));
  const hallSkipX = [
    [-W / 2 - 1, -pavX + pavW / 2 + 1],
    [-archOff - 2, -archOff + 2],
    [archOff - 2, archOff + 2],
    [pavX - pavW / 2 - 1, W / 2 + 1],
  ];
  const out = [];

  addIshigakiBase(out, 'Guildhall civic terrace', 0, 0, W + 4, pavL + 4, 1, m, 'Foundation');

  // Central Bazaar Guildhall with open vaulted ground-floor trading arcade
  addHall(out, {
    name: 'Central guild hall', cx: 0, cz: 0, baseY: 1, w: L, l: W, h: H, rise: R,
    m, palId, group: 'Guildhall', roofStyle: 'irimoya', eave: 3, veranda: false, plinth: false,
    rotY: 90, doorFront: false, doorLeft: true, doorRight: true,
    skipCenterFront: false, skipCenterLeft: true, skipCenterRight: true,
    sides: { front: false, back: false, left: true, right: true },
    skipRanges: { left: hallSkipX, right: hallSkipX },
  });
  for (const s of [-1, 1]) {
    const ax = s * archOff;
    out.push(carve('vault', s < 0 ? 'West market arch' : 'East market arch', [ax, 1 + loggiaH / 2, L / 2], [3, loggiaH, 5], 'Market Loggia'));
    out.push(carve('vault', s < 0 ? 'West rear arch' : 'East rear arch', [ax, 1 + loggiaH / 2, -L / 2], [3, loggiaH, 5], 'Market Loggia'));
  }

  // Twin projecting flanking merchant pavilions with sweeping irimoya roofs!
  for (const s of [-1, 1]) {
    const lbl = s < 0 ? 'West Trading Pavilion' : 'East Trading Pavilion';
    addHall(out, {
      name: lbl, cx: s * pavX, cz: 0, baseY: 1, w: pavW, l: pavL, h: H + 1, rise: R,
      m, palId, group: 'Pavilions', roofStyle: 'irimoya', eave: 3, veranda: false, plinth: false,
      doorFront: true, skipCenterFront: true,
      skipRanges: { [s < 0 ? 'right' : 'left']: [[-L / 2 + 1.5, L / 2 - 1.5]] },
    });
    out.push(carve('box', `${lbl} hall passage`, [s * (pavX - pavW / 2), 1 + loggiaH / 2, 0], [5, loggiaH, Math.max(3, L - 4)], 'Pavilions'));
  }

  // Ceremonial Guild Entrance Torii in front of the central hall
  out.push(eaTorii('Guildhall entrance pailou', [0, 0, L / 2 + 5], {
    portalWidth: 7, portalHeight: Math.max(8, Math.min(11, H)), paletteId: palId,
  }, 'Torii Gate'));

  return out;
}

// 7B. Imperial Scroll Archive & Academy
function buildScrollArchive(sz, m, palId = 'kyoto-crimson') {
  const W = odd(sz.width, 13);
  const L = odd(sz.length, 21);
  const H = Math.max(10, Math.round(sz.wallHeight));
  const R = Math.max(6, Math.round(sz.roofRise));
  const baseH = 2;
  const gH = Math.max(5, Math.round(H * 0.52));
  const uH = Math.max(4, H - gH);
  const alcW = odd(Math.max(5, Math.round(L * 0.34)), 5);
  const alcD = odd(Math.max(5, Math.round(W * 0.38)), 5);
  const alcX = W / 2 + alcD / 2 - 1;
  const out = [];

  addIshigakiBase(out, 'Archive scholar terrace', 0, 0, W + 6, L + 6, baseH, m, 'Foundation');
  addSteps(out, 'Archive approach', 'stone_bricks', 0, (L + 6) / 2, baseH, 5, '+z', 'Foundation');

  // Double-eave Reading & Scroll Archive Hall with wrap-around engawa cloister veranda
  addHall(out, {
    name: 'Lower reading hall', cx: 0, cz: 0, baseY: baseH, w: W, l: L, h: gH,
    rise: Math.max(4, Math.round(R * 0.55)), m, palId, group: 'Reading Hall',
    roofStyle: 'irimoya', eave: 4, veranda: true, plinth: false,
    doorFront: true, doorBack: true, skipCenterFront: true, skipCenterBack: true,
    skipRanges: { left: [[-alcW / 2 - 1, alcW / 2 + 1]], right: [[-alcW / 2 - 1, alcW / 2 + 1]] },
  });
  addHall(out, {
    name: 'Upper scroll vault', cx: 0, cz: 0, baseY: baseH + gH,
    w: odd(Math.max(7, W - 2), 7), l: odd(Math.max(13, L - 4), 13), h: uH, rise: R,
    m, palId, group: 'Scroll Vault', roofStyle: 'irimoya', eave: 3, veranda: false, plinth: false,
    doorFront: false, skipCenterFront: false,
  });

  // Twin side Calligraphy & Map Study Alcoves connected straight into the lower reading hall
  for (const s of [-1, 1]) {
    const lbl = s < 0 ? 'West Study Alcove' : 'East Study Alcove';
    addHall(out, {
      name: lbl, cx: s * alcX, cz: 0, baseY: baseH, w: alcW, l: alcD, h: gH + 1, rise: Math.max(4, Math.round(R * 0.58)),
      m, palId, group: 'Study Alcoves', roofStyle: 'gable', eave: 2, veranda: false, plinth: false,
      rotY: 90, doorFront: false, skipCenterFront: false,
      sides: { front: s > 0, back: s < 0, left: true, right: true },
    });
    out.push(carve('box', `${lbl} reading passage`, [s * (W / 2), baseH + Math.min(4, gH - 1) / 2, 0], [5, Math.min(4, gH - 1), Math.max(3, alcW - 2)], 'Study Alcoves'));
  }

  out.push(eaTorii('Academy ceremonial gate', [0, 0, L / 2 + 6], {
    portalWidth: 7, portalHeight: 9, paletteId: palId,
  }, 'Torii Gate'));

  return out;
}

// ============================================================================
// 8. EAST ASIAN FUSIONS & HYBRIDS (category: 'fusion')
// ============================================================================

// 8A. Citadel Pagoda Keep (Castle × Five-Tier Pagoda)
function buildFortressPagodaFusion(sz, m, palId = 'kyoto-crimson', opts = {}) {
  const rng = mulberry32(opts?.seed ?? 5201);
  const W = odd(sz.width, 21);
  const L = odd(sz.length, 23);
  const H = Math.max(9, Math.round(sz.wallHeight));
  const R = Math.max(6, Math.round(sz.roofRise));
  const bastH = Math.max(5, Math.round(H * 0.58));
  const yagW = odd(Math.max(5, Math.round(W * 0.24)), 5);
  const fourYaguras = opts?.seed ? rng() < 0.72 : true;
  const out = [];
  const features = ['Battered ishigaki bastion', '4-tier soaring pagoda keep', 'Otemon vaulted gate', 'Gilded sorin spire'];

  // Fortified ishigaki bastion curtain perimeter
  addIshigakiBase(out, 'Citadel ishigaki bastion', 0, 0, W, L, bastH, m, 'Bastion');
  out.push(carve('box', 'Bastion courtyard', [0, 2 + bastH / 2, 0], [W - 6, bastH + 1, L - 6], 'Bastion'));
  out.push(carve('vault', 'Bastion otemon arch', [0, Math.min(5, bastH) / 2, L / 2], [3, Math.min(5, bastH), 7], 'Gatehouse'));

  // Corner Yagura Watch-Turrets
  const zList = fourYaguras ? [-1, 1] : [1];
  for (const sx of [-1, 1]) for (const szSide of zList) {
    addHall(out, {
      name: 'Bastion yagura turret',
      cx: sx * (W / 2 - yagW / 2 + 1), cz: szSide * (L / 2 - yagW / 2 + 1),
      baseY: bastH, w: yagW, l: yagW, h: 5, rise: 4,
      m, palId, group: 'Yagura Turrets', roofStyle: 'pagoda', eave: 3, veranda: false, plinth: false,
      doorFront: false, skipCenterFront: false,
    });
  }
  features.push(fourYaguras ? '4 corner yaguras' : '2 front yaguras');

  // Rising 4-tier central Pagoda Sanctuary Keep inside the fortress!
  const pBaseW = odd(Math.max(9, Math.round(W * 0.48)), 9);
  const pBaseL = odd(Math.max(9, Math.round(L * 0.48)), 9);
  let py = 2;
  for (let i = 0; i < 4; i++) {
    const tw = odd(Math.max(5, pBaseW - i * 2), 5);
    const tl = odd(Math.max(5, pBaseL - i * 2), 5);
    const th = i === 0 ? bastH + 2 : 5;
    const isTop = i === 3;
    addHall(out, {
      name: `Pagoda citadel tier ${i + 1}`, cx: 0, cz: 0, baseY: py, w: tw, l: tl, h: th,
      rise: isTop ? R : Math.max(4, Math.round(R * 0.58)), m, palId, group: 'Pagoda Keep',
      roofStyle: 'pagoda', eave: isTop ? 4 : 3, veranda: i === 1, plinth: false,
      doorFront: i === 0, skipCenterFront: i === 0, sorin: isTop, sorinHeight: Math.max(6, Math.round(R * 0.9)),
    });
    py += th + 1;
  }

  out.push(eaTorii('Fortress approach torii', [0, 0, L / 2 + 5], {
    portalWidth: 7, portalHeight: 9, paletteId: palId,
  }, 'Torii Gate'));

  return opts?.returnMeta ? { shapes: out, features } : out;
}

// 8B. Grand Spirited Bathhouse & Ryokan (Palace Manor × Onsen Inn)
function buildBathhouseInnFusion(sz, m, palId = 'kyoto-crimson', opts = {}) {
  const rng = mulberry32(opts?.seed ?? 5213);
  const mirror = opts?.seed ? (rng() < 0.5 ? 1 : -1) : 1;
  const W = odd(sz.width, 15);
  const L = odd(sz.length, 19);
  const H = Math.max(12, Math.round(sz.wallHeight));
  const R = Math.max(6, Math.round(sz.roofRise));
  const baseH = 3;
  const t1H = Math.max(5, Math.round(H * 0.4));
  const t2H = Math.max(4, Math.round(H * 0.32));
  const t3H = Math.max(4, H - t1H - t2H);
  const out = [];
  const features = ['3-tier cascading bathhouse', 'Cantilevered red verandas', 'Boiler steam chimney', 'Arched bridge entry'];

  // Stone canal foundation + arched crimson bridge entry (+Z)
  addIshigakiBase(out, 'Bathhouse riverside stone base', 0, 0, W + 4, L + 4, baseH, m, 'Foundation');
  out.push(box('Arched crimson footbridge', m.trim, [0, baseH - 0.5, L / 2 + 5], [5, 1.5, 8], 'Bridge Entry'));
  out.push(eaTorii('Bathhouse bridge portal', [0, baseH, L / 2 + 6], {
    portalWidth: 5, portalHeight: 7, paletteId: palId,
  }, 'Bridge Entry'));

  // Cascading 3-story Spirited Bathhouse tower with projecting wrap-around verandas & crimson facades!
  addHall(out, {
    name: 'Grand public bath hall', cx: 0, cz: 0, baseY: baseH, w: W, l: L, h: t1H, rise: 4,
    m, palId, group: 'Bath Hall', roofStyle: 'irimoya', eave: 4, veranda: true, plinth: false,
    doorFront: true, skipCenterFront: true,
  });
  addHall(out, {
    name: 'Banquet & guest gallery', cx: 0, cz: 0, baseY: baseH + t1H,
    w: odd(Math.max(9, W - 2), 9), l: odd(Math.max(13, L - 4), 13), h: t2H, rise: 4,
    m, palId, group: 'Guest Gallery', roofStyle: 'irimoya', eave: 4, veranda: true, plinth: false,
    doorFront: false, skipCenterFront: false, wallMat: m.trim,
  });
  addHall(out, {
    name: 'Penthouse master suite', cx: 0, cz: 0, baseY: baseH + t1H + t2H,
    w: odd(Math.max(7, W - 6), 7), l: odd(Math.max(9, L - 8), 9), h: t3H, rise: R,
    m, palId, group: 'Penthouse', roofStyle: 'irimoya', eave: 4, veranda: false, plinth: false,
    doorFront: false, skipCenterFront: false,
  });

  // Tall boiler-room steam chimney tower rising beside the bathhouse!
  const chimX = mirror * (W / 2 + 2.5);
  const chimZ = -Math.round(L * 0.25);
  const chimH = baseH + H + R + 5;
  out.push(box('Boiler steam chimney', 'bricks', [chimX, chimH / 2, chimZ], [3.5, chimH, 3.5], 'Boiler Tower'));
  out.push(box('Chimney crown collar', m.trim, [chimX, chimH + 0.6, chimZ], [4.5, 1.2, 4.5], 'Boiler Tower'));

  return opts?.returnMeta ? { shapes: out, features } : out;
}

// 8C. Celestial Mountain Monastery (Observatory × Zen Temple)
function buildAstralMonasteryFusion(sz, m, palId = 'kyoto-crimson', opts = {}) {
  const rng = mulberry32(opts?.seed ?? 5227);
  const mirror = opts?.seed ? (rng() < 0.5 ? 1 : -1) : 1;
  const W = odd(sz.width, 13);
  const L = odd(sz.length, 21);
  const H = Math.max(9, Math.round(sz.wallHeight));
  const R = Math.max(6, Math.round(sz.roofRise));
  const baseH = 2;

  const drumD = odd(Math.max(9, Math.round(W * 0.84)), 9);
  const drumH = Math.round(H * 1.48);
  const domeH = Math.max(5, Math.round(R * 0.88));
  const drumX = mirror * Math.round(L * 0.28);
  const drumZ = -Math.round(W * 0.1);

  const hallSpan = odd(Math.max(9, Math.round(W * 0.78)), 9);
  const hallLen = odd(Math.max(13, Math.round(L * 0.82)), 13);
  const hallX = -mirror * Math.round(hallLen * 0.22);
  const hallZ = drumZ + Math.round(W * 0.1);
  const out = [];
  const features = ['Celestial star dome', 'Corbelled viewing deck', 'Irimoya zen sanctuary', 'Ceremonial torii'];

  out.push(cyl('Observatory stone base', 'stone_bricks', [drumX, baseH / 2, drumZ], [drumD + 3, baseH, drumD + 3], 'Foundation'));
  addIshigakiBase(out, 'Monastery terrace', hallX, hallZ, hallLen + 4, hallSpan + 4, baseH, m, 'Foundation');
  addSteps(out, 'Monastery approach', 'stone_bricks', hallX, hallZ + (hallSpan + 4) / 2, baseH, 5, '+z', 'Foundation');

  // Cylindrical Star-Gazing Observatory Tower with flying mid-eave & hollow celestial dome!
  out.push(tube('Astral drum tower', m.wall, [drumX, baseH + drumH / 2, drumZ], [drumD, drumH, drumD], 1.5, 'Observatory'));
  out.push(eaRoof('Drum mid-tier eave', [drumX, baseH + Math.round(drumH * 0.52), drumZ], {
    wallSpan: drumD, wallLen: drumD, rise: 3, eaveOverhang: 3, roofStyle: 'pagoda', lanterns: true, paletteId: palId,
  }, 'Roof'));
  out.push(cyl('Star-gazing deck', m.trim, [drumX, baseH + drumH + 0.5, drumZ], [drumD + 2.8, 1.2, drumD + 2.8], 'Observatory'));
  out.push(tube('Star-deck railing', m.trim, [drumX, baseH + drumH + 1.8, drumZ], [drumD + 2.8, 1.6, drumD + 2.8], 1, 'Observatory'));
  out.push(dome('Celestial dome', m.roof, [drumX, baseH + drumH + 1 + domeH / 2, drumZ], [drumD + 0.8, domeH, drumD + 0.8], 1.5, 'Dome'));
  out.push(cyl('Zenith astrolabe crown', m.trim, [drumX, baseH + drumH + 1 + domeH + 0.8, drumZ], [3, 2, 3], 'Dome'));

  // Connected Zen Meditation Hall Wing with sweeping irimoya roof & wrap-around engawa
  addHall(out, {
    name: 'Zen monastery wing', cx: hallX, cz: hallZ, baseY: baseH, w: hallSpan, l: hallLen, h: H, rise: R,
    m, palId, group: 'Monastery Hall', roofStyle: 'irimoya', eave: 3, veranda: true, plinth: false,
    rotY: 90, doorFront: false, doorLeft: true, skipCenterFront: false, skipCenterLeft: true,
    sides: { front: mirror < 0, back: mirror > 0, left: true, right: true },
    skipRanges: { [mirror > 0 ? 'front' : 'back']: [[-hallSpan / 2, hallSpan / 2]] },
  });
  // Keep observatory drum interior clear and connect it flush at floor level to the Zen hall
  out.push(carve('cylinder', 'Observatory drum interior clearing', [drumX, baseH + drumH / 2, drumZ], [Math.max(3, drumD - 3.2), drumH - 1, Math.max(3, drumD - 3.2)], 'Observatory'));
  const passH = Math.max(4, Math.min(H - 1, Math.round(H * 0.65)));
  const joinX = (hallX + mirror * (hallLen / 2 - 1.5) + drumX) / 2;
  const joinW = Math.max(5, Math.abs(drumX - (hallX + mirror * (hallLen / 2 - 1.5))) + 3);
  out.push(carve('box', 'Hall-to-observatory passage', [joinX, baseH + passH / 2, (drumZ + hallZ) / 2], [joinW, passH, Math.max(3, Math.min(hallSpan - 4, drumD - 4))], 'Monastery Hall'));
  out.push(eaTorii('Monastery astral torii', [hallX, 0, hallZ + hallSpan / 2 + 5], {
    portalWidth: 7, portalHeight: 8, paletteId: palId,
  }, 'Torii Gate'));

  return opts?.returnMeta ? { shapes: out, features } : out;
}

// 8D. Imperial Market & Drumtower (Merchant Guildhall × Drum/Bell Tower)
function buildMarketDrumtowerFusion(sz, m, palId = 'kyoto-crimson', opts = {}) {
  const W = odd(sz.width, 21);
  const L = odd(sz.length, 13);
  const H = Math.max(9, Math.round(sz.wallHeight));
  const R = Math.max(6, Math.round(sz.roofRise));
  const loggiaH = Math.max(4, Math.round(H * 0.46));
  const pavW = odd(Math.max(7, Math.round(W * 0.28)), 7);
  const pavL = odd(Math.max(L + 2, Math.round(L * 1.18)), L + 2);
  const pavX = W / 2 - pavW / 2 + 1;
  const towW = odd(Math.max(7, Math.round(L * 0.62)), 7);
  const archOff = Math.max(4, Math.round((W - pavW) * 0.24));
  const hallSkipX = [
    [-W / 2 - 1, -pavX + pavW / 2 + 1],
    [-archOff - 2, -archOff + 2],
    [archOff - 2, archOff + 2],
    [pavX - pavW / 2 - 1, W / 2 + 1],
  ];
  const out = [];
  const features = ['Arched bazaar loggia', 'Soaring central drumtower', 'Twin trading pavilions', 'Double flying eaves'];

  addIshigakiBase(out, 'Bazaar civic terrace', 0, 0, W + 4, pavL + 4, 1, m, 'Foundation');

  // Wide central bazaar hall with arched ground-floor silk-road market arcade
  addHall(out, {
    name: 'Bazaar main hall', cx: 0, cz: 0, baseY: 1, w: L, l: W, h: H, rise: Math.max(5, R - 1),
    m, palId, group: 'Market Hall', roofStyle: 'irimoya', eave: 3, veranda: false, plinth: false,
    rotY: 90, doorFront: false, doorLeft: true, doorRight: true,
    skipCenterFront: false, skipCenterLeft: true, skipCenterRight: true,
    sides: { front: false, back: false, left: true, right: true },
    skipRanges: { left: hallSkipX, right: hallSkipX },
  });
  for (const s of [-1, 1]) {
    const ax = s * archOff;
    out.push(carve('vault', s < 0 ? 'West bazaar arch' : 'East bazaar arch', [ax, 1 + loggiaH / 2, L / 2], [3, loggiaH, 5], 'Market Loggia'));
    out.push(carve('vault', s < 0 ? 'West rear bazaar arch' : 'East rear bazaar arch', [ax, 1 + loggiaH / 2, -L / 2], [3, loggiaH, 5], 'Market Loggia'));
  }

  // Twin flanking merchant pavilions
  for (const s of [-1, 1]) {
    const lbl = s < 0 ? 'West Bazaar Pavilion' : 'East Bazaar Pavilion';
    addHall(out, {
      name: lbl, cx: s * pavX, cz: 0, baseY: 1, w: pavW, l: pavL, h: H + 1, rise: R,
      m, palId, group: 'Pavilions', roofStyle: 'irimoya', eave: 3, veranda: false, plinth: false,
      doorFront: true, skipCenterFront: true,
      skipRanges: { [s < 0 ? 'right' : 'left']: [[-L / 2 + 1.5, L / 2 - 1.5]] },
    });
    out.push(carve('box', `${lbl} bazaar passage`, [s * (pavX - pavW / 2), 1 + loggiaH / 2, 0], [5, loggiaH, Math.max(3, L - 4)], 'Pavilions'));
  }

  // Soaring 2-tier crimson Drumtower rising straight out of the center!
  const dBaseY = 1 + H;
  addHall(out, {
    name: 'Central drumtower tier 1', cx: 0, cz: 0, baseY: dBaseY, w: towW, l: towW, h: 6, rise: 4,
    m, palId, group: 'Drumtower', roofStyle: 'pagoda', eave: 3, veranda: true, plinth: false,
    doorFront: false, skipCenterFront: false, wallMat: m.trim,
  });
  addHall(out, {
    name: 'Central drumtower belfry', cx: 0, cz: 0, baseY: dBaseY + 7, w: odd(Math.max(5, towW - 2), 5), l: odd(Math.max(5, towW - 2), 5),
    h: 5, rise: R, m, palId, group: 'Drumtower', roofStyle: 'pagoda', eave: 4, veranda: false, plinth: false,
    doorFront: false, skipCenterFront: false, sorin: true, sorinHeight: 6,
  });

  return opts?.returnMeta ? { shapes: out, features } : out;
}

// 8E. Fortified Canal Watergate & Covered Bridge (Covered Bridge × Castle Gatehouse)
function buildCanalWatergateFusion(sz, m, palId = 'kyoto-crimson', opts = {}) {
  const W = odd(sz.width, 21);
  const L = odd(sz.length, 13);
  const H = Math.max(9, Math.round(sz.wallHeight));
  const R = Math.max(6, Math.round(sz.roofRise));
  const archW = odd(Math.max(5, Math.round(W * 0.32)), 5);
  const archH = Math.max(5, Math.round(H * 0.54));
  const towW = odd(Math.max(7, Math.round(W * 0.28)), 7);
  const towX = archW / 2 + towW / 2 + 0.5;
  const bridgeSpan = odd(Math.round(towX * 2 - towW + 4), 7);
  const guardH = Math.max(5, H - archH + 2);
  const stubW = Math.max(4, Math.round(W * 0.18));
  const stubH = Math.max(6, Math.round(H * 0.72));
  const out = [];
  const features = ['Vaulted canal watergate', 'Covered curved bridge hall', 'Twin yagura towers', 'Ishigaki curtain stubs'];

  // Battered stone bridge piers with approach staircases & central vaulted waterway bridge!
  for (const s of [-1, 1]) {
    const lbl = s < 0 ? 'West' : 'East';
    addIshigakiBase(out, `${lbl} water pier`, s * towX, 0, towW + 2, L + 2, archH + 1, m, 'Bridge Piers');
    addSteps(out, `${lbl} pier stair`, 'stone_bricks', s * towX, (L + 2) / 2, archH + 1, 3, '+z', 'Bridge Piers');
  }
  out.push(box('Watergate stone bridge', 'stone_bricks', [0, (archH + 2) / 2, 0], [bridgeSpan, archH + 2, L], 'Watergate'));
  out.push(carve('vault', 'Vaulted canal passage', [0, archH / 2, 0], [archW, archH, L + 6], 'Watergate'));

  // Covered curved-eave guard pavilion spanning above the canal archway (connected to both Yagura towers)!
  addHall(out, {
    name: 'Covered bridge guard hall', cx: 0, cz: 0, baseY: archH + 2, w: L, l: bridgeSpan, h: guardH, rise: R,
    m, palId, group: 'Watergate', roofStyle: 'irimoya', eave: 3, veranda: false, plinth: false,
    rotY: 90, doorFront: false, skipCenterFront: false,
    sides: { front: false, back: false, left: true, right: true },
  });

  // Twin flanking 2-tier Yagura Gatehouse Watchtowers + curtain wall stubs!
  for (const s of [-1, 1]) {
    const lbl = s < 0 ? 'West Yagura' : 'East Yagura';
    addHall(out, {
      name: `${lbl} lower`, cx: s * towX, cz: 0, baseY: archH + 1, w: towW, l: towW, h: guardH, rise: 4,
      m, palId, group: 'Yagura Towers', roofStyle: 'pagoda', eave: 3, veranda: false, plinth: false,
      doorFront: true, skipCenterFront: true,
      sides: { front: true, back: true, left: s < 0, right: s > 0 },
    });
    out.push(carve('box', `${lbl} bridge passage`, [s * (towX - towW / 2), archH + 2 + Math.min(4, guardH - 1) / 2, 0], [6, Math.min(4, guardH - 1), 3], 'Yagura Towers'));
    addHall(out, {
      name: `${lbl} crown`, cx: s * towX, cz: 0, baseY: archH + 1 + guardH + 1,
      w: odd(Math.max(5, towW - 2), 5), l: odd(Math.max(5, towW - 2), 5), h: 5, rise: Math.max(5, R),
      m, palId, group: 'Yagura Towers', roofStyle: 'pagoda', eave: 4, veranda: false, plinth: false,
      doorFront: false, skipCenterFront: false, sorin: true, sorinHeight: 4,
    });
    const stubX = s * (towX + towW / 2 + stubW / 2 - 0.5);
    addIshigakiBase(out, `${lbl} curtain stub`, stubX, 0, stubW, Math.max(5, Math.round(L * 0.5)), stubH, m, 'Curtain Stubs');
  }

  return opts?.returnMeta ? { shapes: out, features } : out;
}

// Procedural East Asian Fusion Generator
function buildProceduralEastAsianFusion(sz, m, palId = 'kyoto-crimson', opts = {}) {
  const seed = Math.max(1, Math.floor(Number(opts?.seed) || 5301));
  const rng = mulberry32(seed);
  const planChoices = ['fortress-pagoda', 'bathhouse-inn', 'astral-monastery', 'market-drumtower', 'canal-watergate'];
  const requested = opts?.plan && opts.plan !== 'random' ? opts.plan : null;
  const plan = requested && planChoices.includes(requested)
    ? requested
    : planChoices[Math.floor(rng() * planChoices.length)];
  const builderMap = {
    'fortress-pagoda': buildFortressPagodaFusion,
    'bathhouse-inn': buildBathhouseInnFusion,
    'astral-monastery': buildAstralMonasteryFusion,
    'market-drumtower': buildMarketDrumtowerFusion,
    'canal-watergate': buildCanalWatergateFusion,
  };
  const res = builderMap[plan](sz, m, palId, { seed, returnMeta: true });
  const planMeta = EA_FUSION_PLANS.find((p) => p.id === plan) || EA_FUSION_PLANS[1];
  return {
    shapes: res.shapes,
    meta: { plan, planLabel: planMeta.title, seed, features: res.features || [] },
  };
}

// ============================================================================
// CATALOG OF ALL 30 EAST ASIAN ARCHITECTURAL LAYOUTS
// ============================================================================
const EA_WALL_SLIDERS = {
  defaults: { width: 7, length: 19, wallHeight: 15, roofRise: 4 },
  limits: { width: [5, 11], length: [11, 35], wallHeight: [6, 34], roofRise: [2, 10] },
  labels: { width: 'Wall thickness', length: 'Segment span', wallHeight: 'Wall height', roofRise: 'Dobei / coping height' },
};

export const EAST_ASIAN_LAYOUTS = [
  // ---- Fortified Walls (9) ----
  {
    id: 'ea-wall-kit',
    style: 'japanese',
    category: 'wall',
    name: 'Ishigaki Wall Generator',
    subtitle: 'Connectable Flat, L, T, 45° Diag, S-Chicane, U-Bastion, Otemon Gate & Stepped walls',
    desc: 'Modular thick Japanese castle wall kit featuring weathered vertical ishigaki stone gradients, white shikkui plaster dobei breastwork, sama loopholes, continuous curved ceramic-tile coping and height-adaptive vaulted garrison corridors.',
    ...EA_WALL_SLIDERS,
    randomizable: true,
    defaultSeed: 5011,
    defaultPlan: 'random',
    plans: WALL_PLANS,
    randomTitle: 'Wall segment shape',
    build: (sz, m, palId, opts) => buildEastAsianWallLayout(sz, m, palId, {
      seed: opts?.seed ?? 5011,
      plan: opts?.plan ?? 'random',
    }),
  },
  {
    id: 'ea-wall-straight',
    style: 'japanese',
    category: 'wall',
    name: 'Flat Ishigaki Curtain Wall',
    subtitle: 'Thick battered stone rampart · white dobei plaster & ceramic tile coping',
    desc: 'Thick straight Japanese fortified curtain wall transitioning organically from dark mossy river-stone up to pale weathered ashlar, topped by a white-plaster dobei parapet, crimson pilasters and curved tile coping.',
    ...EA_WALL_SLIDERS,
    build: (sz, m, palId) => buildEastAsianWallLayout(sz, m, palId, { seed: 5101, plan: 'straight' }),
  },
  {
    id: 'ea-wall-l-corner',
    style: 'japanese',
    category: 'wall',
    name: 'L-Corner Yagura Wall',
    subtitle: '90° battered castle corner · projecting yagura bastion drum & open walk',
    desc: 'Right-angle Japanese castle wall corner anchored by a projecting corner bastion drum, continuous ceramic-tile parapet coping and flush open West & South connectors.',
    ...EA_WALL_SLIDERS,
    defaults: { width: 7, length: 19, wallHeight: 16, roofRise: 4 },
    build: (sz, m, palId) => buildEastAsianWallLayout(sz, m, palId, { seed: 5111, plan: 'l-corner' }),
  },
  {
    id: 'ea-wall-t-junction',
    style: 'japanese',
    category: 'wall',
    name: 'T-Junction Bailey Hub',
    subtitle: '3-way castle wall junction · forward yagura drum & intersecting walks',
    desc: 'Three-way fortified Japanese wall hub uniting outer curtain ramparts with an inner bailey divider wall, crowned by a projecting forward bastion and 3 flush open connectors.',
    ...EA_WALL_SLIDERS,
    defaults: { width: 7, length: 21, wallHeight: 16, roofRise: 4 },
    build: (sz, m, palId) => buildEastAsianWallLayout(sz, m, palId, { seed: 5127, plan: 't-junction' }),
  },
  {
    id: 'ea-wall-diagonal',
    style: 'japanese',
    category: 'wall',
    name: '45° Angled Ishigaki Wall',
    subtitle: 'Diagonal castle curtain · curved tile coping & flush axis end stubs',
    desc: '45-degree angled Japanese castle wall segment with orthogonal end stubs so sweeping diagonal fortress perimeters snap cleanly onto straight, corner, or gatehouse runs.',
    ...EA_WALL_SLIDERS,
    defaults: { width: 7, length: 21, wallHeight: 15, roofRise: 4 },
    build: (sz, m, palId) => buildEastAsianWallLayout(sz, m, palId, { seed: 5139, plan: 'diagonal' }),
  },
  {
    id: 'ea-wall-chicane',
    style: 'japanese',
    category: 'wall',
    name: 'S-Curve Masugata Chicane',
    subtitle: 'Offset S-jog defensive wall · flanking shoulder bastion & enfilade fire',
    desc: 'Classic masugata-inspired S-curve chicane rampart that jogs laterally across terrain with a projecting shoulder bastion defending the angled approach with sama loopholes.',
    ...EA_WALL_SLIDERS,
    defaults: { width: 7, length: 21, wallHeight: 16, roofRise: 4 },
    build: (sz, m, palId) => buildEastAsianWallLayout(sz, m, palId, { seed: 5153, plan: 's-curve' }),
  },
  {
    id: 'ea-wall-bastion',
    style: 'japanese',
    category: 'wall',
    name: 'U-Salient Yagura Bastion',
    subtitle: 'Projecting fortress salient · twin corner drums & deep rampart platform',
    desc: 'Forward-projecting U-salient castle bastion with beveled crossfire flanks, twin corner drums and a spacious elevated rampart platform connecting inline with flat curtain walls.',
    ...EA_WALL_SLIDERS,
    defaults: { width: 7, length: 23, wallHeight: 18, roofRise: 5 },
    build: (sz, m, palId) => buildEastAsianWallLayout(sz, m, palId, { seed: 5177, plan: 'u-bastion' }),
  },
  {
    id: 'ea-wall-gate',
    style: 'japanese',
    category: 'wall',
    name: 'Otemon Gatehouse Wall',
    subtitle: 'Vaulted castle road arch · crimson timber frame, iron grille & tile brow',
    desc: 'Thick ishigaki curtain wall pierced by a vaulted castle road archway framed by heavy vermilion timber gate piers, iron gate teeth and ceramic-tile parapet brow.',
    ...EA_WALL_SLIDERS,
    defaults: { width: 7, length: 21, wallHeight: 16, roofRise: 4 },
    build: (sz, m, palId) => buildEastAsianWallLayout(sz, m, palId, { seed: 5201, plan: 'gate-wall' }),
  },
  {
    id: 'ea-wall-stepped',
    style: 'japanese',
    category: 'wall',
    name: 'Terraced Mountain Castle Wall',
    subtitle: '3-tier ascending mountain wall · built-in stone stairs & stone gradient',
    desc: 'Stepped mountain-ridge castle wall rising cleanly across three fortified terraces with ascending stone rampart stairs, vertical ishigaki gradients and ceramic-tile coping.',
    ...EA_WALL_SLIDERS,
    defaults: { width: 7, length: 23, wallHeight: 14, roofRise: 5 },
    build: (sz, m, palId) => buildEastAsianWallLayout(sz, m, palId, { seed: 5219, plan: 'stepped' }),
  },

  // ---- Fusions & Hybrids (6) ----
  {
    id: 'ea-fusion-generator',
    style: 'japanese',
    category: 'fusion',
    name: 'Japanese Fusion Generator',
    subtitle: 'Randomizable Pagoda Citadel, Bathhouse Inn, Astral Monastery, Bazaar & Watergate',
    desc: 'Procedural Japanese architectural fusion generator blending classic temple, fortress, bathhouse, observatory and civic archetypes into dramatic multi-eave landmarks.',
    defaults: { width: 21, length: 21, wallHeight: 11, roofRise: 7 },
    limits: { width: [15, 39], length: [15, 41], wallHeight: [9, 22], roofRise: [5, 16] },
    labels: { width: 'Build width', length: 'Build depth', wallHeight: 'Wall scale height', roofRise: 'Curved roof rise' },
    randomizable: true,
    defaultSeed: 5301,
    defaultPlan: 'random',
    plans: EA_FUSION_PLANS,
    randomTitle: 'Fusion archetype',
    build: (sz, m, palId, opts) => buildProceduralEastAsianFusion(sz, m, palId, {
      seed: opts?.seed ?? 5301,
      plan: opts?.plan ?? 'random',
    }),
  },
  {
    id: 'ea-fortress-pagoda',
    style: 'japanese',
    category: 'fusion',
    name: 'Citadel Pagoda Keep',
    subtitle: 'Castle × Pagoda · ishigaki bastion, corner yaguras & 4-tier flying pagoda',
    desc: 'Fortified temple-citadel fusing a battered ishigaki stone curtain wall and corner yagura turrets with a soaring 4-tier curved-eave pagoda keep, gilded sorin spire and approach torii.',
    defaults: { width: 23, length: 25, wallHeight: 11, roofRise: 7 },
    limits: { width: [19, 41], length: [21, 45], wallHeight: [9, 22], roofRise: [5, 14] },
    labels: { width: 'Bastion width', length: 'Bastion depth', wallHeight: 'Wall scale height', roofRise: 'Top pagoda rise' },
    build: buildFortressPagodaFusion,
  },
  {
    id: 'ea-bathhouse-inn',
    style: 'japanese',
    category: 'fusion',
    name: 'Grand Spirited Bathhouse & Ryokan',
    subtitle: 'Palace Manor × Onsen Inn · 3-tier cascading roofs, red bridge & boiler stack',
    desc: 'Iconic towering 3-story crimson-and-plaster onsen bathhouse and inn with cantilevered wrap-around verandas, cascading curved eaves, arched red entrance footbridge and tall brick steam chimney.',
    defaults: { width: 17, length: 21, wallHeight: 14, roofRise: 7 },
    limits: { width: [13, 29], length: [17, 37], wallHeight: [12, 26], roofRise: [5, 14] },
    labels: { width: 'Bathhouse width', length: 'Bathhouse depth', wallHeight: 'Total wall height', roofRise: 'Top roof rise' },
    build: buildBathhouseInnFusion,
  },
  {
    id: 'ea-astral-monastery',
    style: 'japanese',
    category: 'fusion',
    name: 'Celestial Mountain Monastery',
    subtitle: 'Observatory × Zen Temple · star-gazing dome, flying eave & engawa hall',
    desc: 'Scholar-monk mountain observatory fusing a tall cylindrical star-gazing drum tower and hollow celestial dome with a wrap-around engawa Zen meditation hall and ceremonial torii gate.',
    defaults: { width: 15, length: 23, wallHeight: 10, roofRise: 7 },
    limits: { width: [13, 27], length: [19, 41], wallHeight: [9, 20], roofRise: [5, 14] },
    labels: { width: 'Wing / drum scale', length: 'Compound span', wallHeight: 'Hall height', roofRise: 'Dome & roof rise' },
    build: buildAstralMonasteryFusion,
  },
  {
    id: 'ea-market-drumtower',
    style: 'japanese',
    category: 'fusion',
    name: 'Imperial Market & Drumtower',
    subtitle: 'Guildhall × Drumtower · vaulted bazaar arcade, twin pavilions & 2-tier belfry',
    desc: 'Grand silk-road civic market hall featuring vaulted ground-floor trading arches, twin flanking irimoya merchant pavilions and a soaring central 2-tier crimson drumtower with sorin finial.',
    defaults: { width: 23, length: 15, wallHeight: 10, roofRise: 7 },
    limits: { width: [19, 43], length: [13, 27], wallHeight: [9, 20], roofRise: [5, 14] },
    labels: { width: 'Bazaar span', length: 'Hall depth', wallHeight: 'Hall height', roofRise: 'Roof & belfry rise' },
    build: buildMarketDrumtowerFusion,
  },
  {
    id: 'ea-canal-watergate',
    style: 'japanese',
    category: 'fusion',
    name: 'Fortified Canal Watergate',
    subtitle: 'Covered Bridge × Gatehouse · vaulted waterway arch & twin 2-tier yaguras',
    desc: 'Monumental fortified river-canal bridge gatehouse spanning a wide carved waterway archway beneath a covered curved-eave guard pavilion flanked by twin 2-tier yagura watchtowers.',
    defaults: { width: 23, length: 15, wallHeight: 10, roofRise: 7 },
    limits: { width: [19, 41], length: [13, 27], wallHeight: [9, 20], roofRise: [5, 14] },
    labels: { width: 'Watergate span', length: 'Passage depth', wallHeight: 'Bridge wall height', roofRise: 'Roof rise' },
    build: buildCanalWatergateFusion,
  },

  // ---- Temples & Shrines (3, category: 'church') ----
  {
    id: 'ea-grand-pagoda',
    style: 'japanese',
    category: 'church',
    name: 'Grand Five-Tier Pagoda',
    subtitle: '5 tapering curved-eave tiers · gilded sorin spire, engawa & approach torii',
    desc: 'Iconic five-story Japanese temple pagoda tapering cleanly upward with sweeping concave upturned eaves, dougong bracket clusters, corner hanging lanterns, gilded sorin finial spire and front torii gate.',
    defaults: { width: 15, length: 15, wallHeight: 24, roofRise: 6 },
    limits: { width: [13, 27], length: [13, 27], wallHeight: [18, 40], roofRise: [4, 12] },
    labels: { width: 'Base tier width', length: 'Base tier depth', wallHeight: 'Total tier height', roofRise: 'Top roof rise' },
    build: buildGrandPagoda,
  },
  {
    id: 'ea-kyoto-shrine',
    style: 'japanese',
    category: 'church',
    name: 'Kyoto Shrine & Torii Complex',
    subtitle: 'Irimoya sanctuary hall · twin flanking pavilions, engawa & grand torii',
    desc: 'Traditional vermilion-and-plaster sanctuary compound featuring an elevated main honden hall with sweeping hip-and-gable roof, wrap-around engawa deck, twin side pavilions and grand curved torii gate.',
    defaults: { width: 17, length: 21, wallHeight: 8, roofRise: 7 },
    limits: { width: [13, 31], length: [17, 39], wallHeight: [7, 18], roofRise: [5, 14] },
    labels: { width: 'Sanctuary width', length: 'Sanctuary length', wallHeight: 'Wall height', roofRise: 'Curved roof rise' },
    build: buildKyotoShrine,
  },
  {
    id: 'ea-zen-monastery',
    style: 'japanese',
    category: 'church',
    name: 'Mountain Zen Monastery',
    subtitle: 'Double-eave meditation hall · stone terrace, shoji cloister & torii gate',
    desc: 'Serene elevated mountain Zen temple with a battered stone terrace, wrap-around engawa veranda, double-tiered curved irimoya roofs, glowing shoji screens and ceremonial approach torii.',
    defaults: { width: 15, length: 23, wallHeight: 10, roofRise: 7 },
    limits: { width: [11, 27], length: [17, 43], wallHeight: [8, 20], roofRise: [5, 14] },
    labels: { width: 'Hall width', length: 'Hall length', wallHeight: 'Total wall height', roofRise: 'Upper roof rise' },
    build: buildZenMonastery,
  },

  // ---- Houses & Estates (4, category: 'house') ----
  {
    id: 'ea-estate-generator',
    style: 'japanese',
    category: 'house',
    name: 'Japanese Estate Generator',
    subtitle: 'Randomizable Yashiki, L-Shoin, U-Court, H-Compound & Mountain Villas',
    desc: 'Procedural Japanese residential estate generator across 5 classic courtyard & garden floorplans — shuffle unique estates with sweeping irimoya roofs, engawa verandas, moon-viewing towers & garden torii gates.',
    defaults: { width: 15, length: 19, wallHeight: 7, roofRise: 6 },
    limits: { width: [11, 27], length: [15, 35], wallHeight: [6, 16], roofRise: [4, 14] },
    labels: { width: 'Main wing width', length: 'Estate depth', wallHeight: 'Wall height', roofRise: 'Curved roof rise' },
    randomizable: true,
    defaultSeed: 5101,
    defaultPlan: 'random',
    plans: EA_ESTATE_PLANS,
    randomTitle: 'Estate floorplan',
    build: (sz, m, palId, opts) => buildProceduralEastAsianEstate(sz, m, palId, {
      seed: opts?.seed ?? 5101,
      plan: opts?.plan ?? 'random',
    }),
  },
  {
    id: 'ea-siheyuan-manor',
    style: 'japanese',
    category: 'house',
    name: 'Grand Yashiki Courtyard Manor',
    subtitle: 'Formal 4-wing courtyard · south gate pavilion & veranda main hall',
    desc: 'Traditional four-sided courtyard compound enclosing a tranquil stone garden court with a formal raised north main hall, twin east-west gable wings and a south entry gatehouse pavilion.',
    defaults: { width: 15, length: 21, wallHeight: 7, roofRise: 6 },
    limits: { width: [13, 27], length: [17, 37], wallHeight: [6, 16], roofRise: [4, 14] },
    labels: { width: 'Wing width', length: 'Courtyard depth', wallHeight: 'Wall height', roofRise: 'Curved roof rise' },
    build: (sz, m, palId) => buildProceduralEastAsianEstate(sz, m, palId, { seed: 5407, plan: 'siheyuan' }),
  },
  {
    id: 'ea-mountain-villa',
    style: 'japanese',
    category: 'house',
    name: 'Asymmetric Mountain Cedar Villa',
    subtitle: 'Stepped hillside terraces · engawa cedar hall & moon-viewing tower',
    desc: 'Picturesque tiered hillside estate stepping cleanly across lower and upper stone terraces with staggered sweeping irimoya roofs, wrap-around veranda and a corner pagoda moon-viewing tower.',
    defaults: { width: 15, length: 19, wallHeight: 7, roofRise: 6 },
    limits: { width: [13, 27], length: [15, 35], wallHeight: [6, 16], roofRise: [4, 14] },
    labels: { width: 'Main hall width', length: 'Villa depth', wallHeight: 'Wall height', roofRise: 'Curved roof rise' },
    build: (sz, m, palId) => buildProceduralEastAsianEstate(sz, m, palId, { seed: 5419, plan: 'asymmetric' }),
  },
  {
    id: 'ea-machiya-townhouse',
    style: 'japanese',
    category: 'house',
    name: 'Traditional Machiya Townhouse',
    subtitle: 'Compact 2-story street merchant house · shoji lattice & curved awning',
    desc: 'Survival-friendly Kyoto-style narrow merchant townhouse with a ground-floor shoji storefront, projecting curved rain-awning eave and sweeping upper kirizuma gable roof.',
    defaults: { width: 9, length: 15, wallHeight: 9, roofRise: 6 },
    limits: { width: [7, 17], length: [11, 29], wallHeight: [8, 18], roofRise: [4, 12] },
    labels: { width: 'House width', length: 'House depth', wallHeight: 'Total wall height', roofRise: 'Roof rise' },
    build: buildMachiyaTownhouse,
  },

  // ---- Castles & Keeps (2, category: 'castle') ----
  {
    id: 'ea-tenshu-castle',
    style: 'japanese',
    category: 'castle',
    name: 'Grand Tenshu Castle Fortress',
    subtitle: 'Ishigaki bailey walls · 4 corner yaguras, otemon gate & 3-tier tenshu keep',
    desc: 'Full Japanese-style hilltop fortress surrounded by battered ishigaki stone curtain walls, four corner yagura watch-turrets, an otemon bridge gatehouse and a soaring 3-tier curved-eave tenshu keep.',
    defaults: { width: 29, length: 31, wallHeight: 9, roofRise: 7 },
    limits: { width: [23, 51], length: [25, 55], wallHeight: [7, 18], roofRise: [5, 16] },
    labels: { width: 'Castle width', length: 'Castle depth', wallHeight: 'Ishigaki wall height', roofRise: 'Tenshu top roof rise' },
    build: buildTenshuCastle,
  },
  {
    id: 'ea-imperial-citadel',
    style: 'japanese',
    category: 'castle',
    name: 'Imperial Palace Citadel Keep',
    subtitle: 'Stepped palace terrace · double-eave throne hall & 4 corner pavilions',
    desc: 'Monumental Forbidden-City-inspired citadel rising from a 3-tier battered stone terrace to a grand double-eave irimoya throne hall flanked by four corner pagoda watch pavilions.',
    defaults: { width: 23, length: 27, wallHeight: 16, roofRise: 8 },
    limits: { width: [19, 43], length: [21, 47], wallHeight: [12, 30], roofRise: [6, 16] },
    labels: { width: 'Terrace width', length: 'Terrace depth', wallHeight: 'Palace height', roofRise: 'Upper roof rise' },
    build: buildImperialCitadel,
  },

  // ---- Inns & Teahouses (2, category: 'inn') ----
  {
    id: 'ea-teahouse-tavern',
    style: 'japanese',
    category: 'inn',
    name: 'Bamboo Teahouse & Noodle Tavern',
    subtitle: '2-story timber tavern · wrap-around engawa, kitchen annex & hearth stack',
    desc: 'Cozy standalone Japanese roadside teahouse and noodle tavern with a ground-floor veranda dining lounge, lantern-lit upper guest loft, side kitchen annex, stone hearth chimney and double curved eaves.',
    defaults: { width: 13, length: 17, wallHeight: 9, roofRise: 6 },
    limits: { width: [11, 25], length: [15, 33], wallHeight: [8, 18], roofRise: [5, 14] },
    labels: { width: 'Teahouse width', length: 'Teahouse length', wallHeight: 'Wall height', roofRise: 'Curved roof rise' },
    build: buildTeahouseTavern,
  },
  {
    id: 'ea-riverside-ryokan',
    style: 'japanese',
    category: 'inn',
    name: 'Grand Riverside Ryokan & Coaching Inn',
    subtitle: 'Vaulted carriage arch · twin guest & onsen bath wings + steaming pavilion',
    desc: 'Standalone travelers’ coaching ryokan spanning a vaulted carriage archway beneath a bridge gallery, flanked by twin 2-story guest and hot-spring wings plus a corner pagoda bath pavilion.',
    defaults: { width: 23, length: 17, wallHeight: 9, roofRise: 6 },
    limits: { width: [19, 41], length: [15, 31], wallHeight: [8, 18], roofRise: [5, 14] },
    labels: { width: 'Ryokan total width', length: 'Wing depth', wallHeight: 'Wall height', roofRise: 'Curved roof rise' },
    build: buildRiversideRyokan,
  },

  // ---- Astrology & Towers (2, category: 'observatory') ----
  {
    id: 'ea-celestial-observatory',
    style: 'japanese',
    category: 'observatory',
    name: 'Imperial Celestial Observatory',
    subtitle: 'Cylindrical star drum · flying mid-eave, armillary deck & celestial dome',
    desc: 'Standalone Imperial stargazer’s tower rising from a circular stone terrace with a flying pagoda mid-skirt, wide corbelled armillary observation deck, hollow celestial dome, stair turret & entry pavilion.',
    defaults: { width: 13, length: 19, wallHeight: 18, roofRise: 8 },
    limits: { width: [11, 25], length: [15, 33], wallHeight: [14, 34], roofRise: [6, 16] },
    labels: { width: 'Drum diameter', length: 'Total depth', wallHeight: 'Tower height', roofRise: 'Dome rise' },
    build: buildCelestialObservatory,
  },
  {
    id: 'ea-drum-bell-tower',
    style: 'japanese',
    category: 'observatory',
    name: 'Grand Drum & Bell Tower',
    subtitle: '4-way arched stone base · 2-tier crimson belfry, flying eaves & sorin spire',
    desc: 'Standalone soaring imperial Drum & Bell Tower (Gulou) perched atop a battered stone pedestal pierced by 4-way vaulted city cross-archways, crowned by double curved flying pagoda roofs & gilded sorin.',
    defaults: { width: 15, length: 15, wallHeight: 20, roofRise: 7 },
    limits: { width: [13, 27], length: [13, 27], wallHeight: [16, 36], roofRise: [5, 16] },
    labels: { width: 'Base width', length: 'Base depth', wallHeight: 'Tower height', roofRise: 'Top roof rise' },
    build: buildDrumBellTower,
  },

  // ---- Guilds & Civic (2, category: 'guild') ----
  {
    id: 'ea-tea-guildhall',
    style: 'japanese',
    category: 'guild',
    name: 'Grand Silk & Tea Merchant Guildhall',
    subtitle: 'Open vaulted bazaar loggia · twin gabled pavilions & ceremonial pailou',
    desc: 'Standalone civic trade guildhall featuring vaulted ground-floor bazaar arcade bays, a grand upper council hall under a sweeping irimoya roof, twin projecting merchant pavilions and entry pailou gate.',
    defaults: { width: 23, length: 15, wallHeight: 10, roofRise: 7 },
    limits: { width: [19, 43], length: [13, 27], wallHeight: [9, 20], roofRise: [5, 14] },
    labels: { width: 'Guildhall span', length: 'Hall depth', wallHeight: 'Hall height', roofRise: 'Curved roof rise' },
    build: buildTeaGuildhall,
  },
  {
    id: 'ea-scroll-archive',
    style: 'japanese',
    category: 'guild',
    name: 'Imperial Scroll Archive & Academy',
    subtitle: 'Double-eave scholars’ library · engawa cloister, study alcoves & torii',
    desc: 'Standalone grand vaulted Imperial library and academy featuring a wrap-around engawa veranda, double-tiered curved irimoya roofs, twin flanking calligraphy study alcoves and ceremonial approach torii.',
    defaults: { width: 15, length: 23, wallHeight: 11, roofRise: 7 },
    limits: { width: [11, 25], length: [19, 43], wallHeight: [9, 22], roofRise: [5, 14] },
    labels: { width: 'Reading hall width', length: 'Archive length', wallHeight: 'Total wall height', roofRise: 'Upper roof rise' },
    build: buildScrollArchive,
  },
];
