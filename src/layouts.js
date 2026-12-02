// Parametric architectural layouts grouped by style.
// Pure JS (no Three.js dependency) so layouts can be tested in Node and previewed in 2D canvases.
import { defaultGothicFrame, gothicFrameSize } from './gothicDetails.js';

export const GOTHIC_PALETTES = [
  {
    id: 'dark-gothic',
    name: 'Dark Gothic Stone',
    preferred: true,
    desc: 'Deepslate brick walls, tuff infill, polished blackstone trim, deepslate tile roofs & dark oak',
    mats: {
      wall: 'deepslate_bricks',
      infill: 'tuff_bricks',
      trim: 'polished_blackstone_bricks',
      roof: 'deepslate_tiles',
      wood: 'dark_oak',
    },
  },
  {
    id: 'blackstone-blood',
    name: 'Blackstone & Crimson',
    desc: 'Polished blackstone walls, obsidian-dark trim & red nether brick Gothic roofs',
    mats: {
      wall: 'polished_blackstone_bricks',
      infill: 'deepslate_bricks',
      trim: 'blackstone',
      roof: 'red_nether_bricks',
      wood: 'nether_bricks',
    },
  },
  {
    id: 'arcane-weathered',
    name: 'Weathered Dark Arcane',
    desc: 'Cobbled deepslate masonry, tuff infill & oxidized dark prismarine roofs',
    mats: {
      wall: 'cobbled_deepslate',
      infill: 'polished_tuff',
      trim: 'polished_deepslate',
      roof: 'dark_prismarine',
      wood: 'spruce',
    },
  },
  {
    id: 'classic-cathedral',
    name: 'Classic Cathedral Stone',
    desc: 'Stone brick masonry, andesite infill, dark deepslate roofs & spruce accents',
    mats: {
      wall: 'stone_bricks',
      infill: 'andesite',
      trim: 'cobbled_deepslate',
      roof: 'deepslate_tiles',
      wood: 'spruce',
    },
  },
];

export const STYLES = [
  {
    id: 'gothic',
    name: 'Gothic',
    icon: '🏰',
    tagline: 'Pointed arches, soaring spires, ribbed groin vaults, flying buttresses & dark stone',
    defaultPalette: 'dark-gothic',
    palettes: GOTHIC_PALETTES,
    categories: [
      { id: 'all', label: 'All' },
      { id: 'church', label: 'Churches' },
      { id: 'house', label: 'Houses' },
      { id: 'castle', label: 'Castles' },
    ],
  },
  { id: 'east-asian',     name: 'East Asian',     icon: '⛩', tagline: 'Sweeping curved eaves, tiered pagodas, courtyards & timber brackets', comingSoon: true },
  { id: 'middle-eastern', name: 'Middle Eastern', icon: '🕌', tagline: 'Pointed domes, iwans, minarets, courtyards & carved sandstone', comingSoon: true },
  { id: 'ancient-greece', name: 'Ancient Greece', icon: '🏛', tagline: 'Peristyle colonnades, triangular pediments, temples & marble', comingSoon: true },
  { id: 'ancient-rome',   name: 'Ancient Rome',   icon: '🏟', tagline: 'Round arches, basilicas, coffered domes & colonnaded forums', comingSoon: true },
];

// Helpers to build shape specs cleanly (same schema as main.js shapes[])
const rnd = (v) => Math.round(v * 2) / 2;
const odd = (v, min = 3) => { const n = Math.max(min, Math.round(v)); return n % 2 === 0 ? n + 1 : n; };
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

const box = (name, mat, pos, scale, group, extra = {}) => ({
  type: 'box', name, mode: 'add', material: mat, visible: true,
  position: pos.map(rnd), rotation: [0, 0, 0], scale: scale.map(rnd),
  params: {}, repeat: { count: 1, axis: 'z', spacing: 6 }, group, ...extra,
});

const carve = (type, name, pos, scale, group, extra = {}) => ({
  type, name, mode: 'sub', material: 'stone', visible: true,
  position: pos.map(rnd), rotation: [0, 0, 0], scale: scale.map(rnd),
  params: type === 'vault' ? { arch: 'gothic', thickness: 0, point: 1.1, flatten: 0, join: false } : {},
  repeat: { count: 1, axis: 'z', spacing: 6 }, group, ...extra,
});

const gothicRoof = (name, mat, pos, scale, group, extra = {}) => {
  const { params, ...rest } = extra;
  return {
    type: 'vault', name, mode: 'add', material: mat, visible: true,
    position: pos.map(rnd), rotation: [0, 0, 0], scale: scale.map(rnd),
    repeat: { count: 1, axis: 'z', spacing: 6 }, group, ...rest,
    params: { arch: 'gothic', thickness: 2, roundness: 2, point: 1.15, flatten: 0, join: true, innerMat: '', ...(params || {}) },
  };
};

const gothicFrame = (name, pos, gothicCfg, group, extra = {}) => ({
  type: 'gothic_frame', name, mode: 'add', material: 'deepslate_bricks', visible: true,
  position: pos.map(rnd), rotation: [0, 0, 0], scale: [1, 1, 1],
  params: {}, repeat: { count: 1, axis: 'z', spacing: 6 }, group,
  gothic: defaultGothicFrame({ name, ...gothicCfg }),
  ...extra,
});

const pyr = (name, mat, pos, scale, group, extra = {}) => ({
  type: 'pyramid', name, mode: 'add', material: mat, visible: true,
  position: pos.map(rnd), rotation: [0, 0, 0], scale: scale.map(rnd),
  params: {}, repeat: { count: 1, axis: 'z', spacing: 6 }, group, ...extra,
});

const cone = (name, mat, pos, scale, group, extra = {}) => ({
  type: 'cone', name, mode: 'add', material: mat, visible: true,
  position: pos.map(rnd), rotation: [0, 0, 0], scale: scale.map(rnd),
  params: {}, repeat: { count: 1, axis: 'z', spacing: 6 }, group, ...extra,
});

const tube = (name, mat, pos, scale, thickness, group, extra = {}) => ({
  type: 'tube', name, mode: 'add', material: mat, visible: true,
  position: pos.map(rnd), rotation: [0, 0, 0], scale: scale.map(rnd),
  params: { thickness, join: false }, repeat: { count: 1, axis: 'z', spacing: 6 }, group, ...extra,
});

const cyl = (name, mat, pos, scale, group, extra = {}) => ({
  type: 'cylinder', name, mode: 'add', material: mat, visible: true,
  position: pos.map(rnd), rotation: [0, 0, 0], scale: scale.map(rnd),
  params: {}, repeat: { count: 1, axis: 'z', spacing: 6 }, group, ...extra,
});

const wedge = (name, mat, pos, scale, rotY, group, extra = {}) => ({
  type: 'wedge', name, mode: 'add', material: mat, visible: true,
  position: pos.map(rnd), rotation: [0, rotY, 0], scale: scale.map(rnd),
  params: {}, repeat: { count: 1, axis: 'z', spacing: 6 }, group, ...extra,
});

// ---------------------------------------------------------------- Gothic Church 1: Grand Cathedral
function buildGrandCathedral(sz, m, palId = 'dark-gothic') {
  const W = odd(sz.width, 9);
  const L = odd(sz.length, 21);
  const H = Math.max(8, Math.round(sz.wallHeight));
  const R = Math.max(6, Math.round(sz.roofRise));
  const t = 2; // masonry wall thickness
  const aisleW = Math.max(3, Math.round(W * 0.42));
  const aisleH = Math.max(5, Math.round(H * 0.56));
  const transL = odd(W + 2 * aisleW + 6, W + 10);
  const transW = odd(Math.max(7, Math.round(W * 0.85)), 7);
  const transZ = Math.round(-L * 0.08);
  const towerW = Math.max(5, odd(W * 0.44, 5));
  const towerH = Math.round(H + R * 0.85);
  const spireH = Math.round(R * 1.15);
  const towerX = W / 2 + aisleW - towerW / 2 + 0.5;
  const westZ = L / 2;
  const eastZ = -L / 2;
  const apseR = Math.max(4, Math.round(W * 0.42));
  const out = [];

  // 1. Foundation plinth
  out.push(box('Nave plinth', m.trim, [0, 0.5, 0], [W + 2 * aisleW + 2, 1, L + 2], 'Foundation'));
  out.push(box('Transept plinth', m.trim, [0, 0.5, transZ], [transL + 2, 1, transW + 2], 'Foundation'));

  // 2. Main nave, side aisles, transept, east apse (solids -> cavities)
  out.push(box('Main nave walls', m.wall, [0, 1 + H / 2, 0], [W, H, L], 'Nave'));
  out.push(box('Side aisles', m.infill, [0, 1 + aisleH / 2, 0], [W + 2 * aisleW, aisleH, L - 2], 'Nave'));
  out.push(box('Transept hall', m.wall, [0, 1 + H / 2, transZ], [transL, H, transW], 'Transept'));
  out.push(tube('East apse wall', m.wall, [0, 1 + (H * 0.82) / 2, eastZ], [W - 1, H * 0.82, apseR * 2], t, 'Nave'));

  // Carve hollow interior: nave, aisles, transept, apse
  out.push(carve('box', 'Nave interior', [0, 1 + H / 2, 0], [W - 2 * t, H + 0.5, L - 2 * t], 'Nave'));
  out.push(carve('box', 'Aisles interior', [0, 1 + (aisleH - 1.5) / 2, 0], [W + 2 * aisleW - 2 * t, aisleH - 1.5, L - 2 * t - 2], 'Nave'));
  out.push(carve('box', 'Transept interior', [0, 1 + H / 2, transZ], [transL - 2 * t, H + 0.5, transW - 2 * t], 'Transept'));
  out.push(carve('cylinder', 'Apse interior', [0, 1 + (H * 0.78) / 2, eastZ], [W - 1 - 2 * t, H * 0.78, apseR * 2 - 2 * t], 'Nave'));

  // Interior arcade pillars separating nave & side aisles
  const baySpacing = Math.max(5, Math.round(W * 0.42));
  const bayCount = Math.max(3, Math.floor((L - 8) / baySpacing));
  const bayStart = -((bayCount - 1) * baySpacing) / 2;
  for (const side of [-1, 1]) {
    out.push(box(side < 0 ? 'Left arcade piers' : 'Right arcade piers', m.trim,
      [side * (W / 2 - 0.5), 1 + aisleH / 2, bayStart], [1.5, aisleH, 1.5], 'Nave',
      { repeat: { count: bayCount, axis: 'z', spacing: baySpacing } }));
  }

  // 3. Pointed portal, rose windows, and lancet windows (carved through walls)
  const doorW = Math.max(3, odd(W * 0.36, 3));
  const doorH = Math.max(5, Math.round(H * 0.55));
  out.push(carve('vault', 'West pointed portal', [0, 1 + doorH / 2, westZ], [doorW, doorH, t + 4], 'Openings'));
  const roseD = Math.max(3, Math.min(W - 4, Math.round(H * 0.42)));
  out.push(carve('cylinder', 'West rose window', [0, 1 + H * 0.74, westZ], [roseD, t + 4, roseD], 'Openings', { rotation: [90, 0, 0] }));
  for (const side of [-1, 1]) {
    out.push(carve('cylinder', side < 0 ? 'Left transept rose' : 'Right transept rose',
      [side * (transL / 2), 1 + H * 0.68, transZ], [roseD, t + 4, roseD], 'Openings', { rotation: [0, 0, 90] }));
  }
  // Clerestory lancets along nave & aisle windows
  const winW = Math.max(2, Math.round(baySpacing * 0.36));
  const winH = Math.max(3, Math.round(H * 0.34));
  const winZ0 = bayStart + baySpacing / 2;
  const winCount = Math.max(2, bayCount - 1);
  out.push(carve('vault', 'Clerestory lancet windows', [0, 1 + H * 0.72, winZ0], [winW, winH, W + 2], 'Openings',
    { rotation: [0, 90, 0], repeat: { count: winCount, axis: 'z', spacing: baySpacing } }));
  out.push(carve('vault', 'Aisle lancet windows', [0, 1 + aisleH * 0.52, winZ0], [winW, Math.max(3, aisleH * 0.52), W + 2 * aisleW + 2], 'Openings',
    { rotation: [0, 90, 0], repeat: { count: winCount, axis: 'z', spacing: baySpacing } }));

  // 4. Pointed Gothic Groin Vault Roofs (exterior tiles + contrasting interior stone vault lining!)
  out.push(gothicRoof('Nave gothic roof', m.roof, [0, 1 + H + R / 2, 0], [W + 2, R, L + 1], 'Roof',
    { params: { point: 1.15, thickness: 2, join: true, innerMat: m.infill } }));
  out.push(gothicRoof('Transept gothic roof', m.roof, [0, 1 + H + R / 2, transZ], [transW + 2, R, transL + 1], 'Roof',
    { rotation: [0, 90, 0], params: { point: 1.15, thickness: 2, join: true, innerMat: m.infill } }));
  // Lean-to aisle roofs
  for (const side of [-1, 1]) {
    out.push(wedge(side < 0 ? 'Left aisle roof' : 'Right aisle roof', m.roof,
      [side * (W / 2 + aisleW / 2), 1 + aisleH + 1.5, 0], [aisleW + 1, 3, L - 1], side < 0 ? 180 : 0, 'Roof'));
  }
  // East apse half-cone roof
  out.push(cone('Apse roof', m.roof, [0, 1 + H * 0.82 + R * 0.42, eastZ], [W, R * 0.84, apseR * 2 + 1], 'Roof'));

  // 5. Block-exact Gothic Framing: interior fence trusses, stone ribs & lanterns + exterior flying buttresses over aisles & ridge cresting
  out.push(gothicFrame('Nave ribs, trusses & flying buttresses', [0, 1, 0], {
    span: W + 2, rise: R, length: L + 1, wallHeight: H, wallSpan: W,
    thickness: 2, point: 1.15, baySpacing, paletteId: palId,
    interiorBeams: true, interiorRibs: true, exteriorTrim: true, gableEnds: 'back',
    buttresses: 'flying', buttressGap: Math.max(2, aisleW), lanterns: true,
  }, 'Gothic Framing'));
  out.push(gothicFrame('Transept ribs & gable trim', [0, 1, transZ], {
    span: transW + 2, rise: R, length: transL + 1, wallHeight: H, wallSpan: transW,
    thickness: 2, point: 1.15, baySpacing, paletteId: palId,
    interiorBeams: true, interiorRibs: true, exteriorTrim: true, gableEnds: 'both',
    buttresses: 'none', lanterns: true,
  }, 'Gothic Framing', { rotation: [0, 90, 0] }));

  // 6. Twin West Front Bell Towers + Spires
  for (const side of [-1, 1]) {
    const lbl = side < 0 ? 'Left' : 'Right';
    out.push(box(`${lbl} bell tower`, m.wall, [side * towerX, 1 + towerH / 2, westZ - towerW / 2 + 1], [towerW, towerH, towerW], 'Towers'));
    out.push(carve('box', `${lbl} tower hollow`, [side * towerX, 1 + towerH / 2, westZ - towerW / 2 + 1], [towerW - 2.5, towerH - 2, towerW - 2.5], 'Towers'));
    // Belfry arches near top of each tower
    const belfryY = 1 + towerH - Math.max(4, towerW * 0.7);
    out.push(carve('vault', `${lbl} belfry N/S`, [side * towerX, belfryY, westZ - towerW / 2 + 1], [Math.max(2, towerW * 0.42), Math.max(3.5, towerW * 0.75), towerW + 2], 'Towers'));
    out.push(carve('vault', `${lbl} belfry E/W`, [side * towerX, belfryY, westZ - towerW / 2 + 1], [Math.max(2, towerW * 0.42), Math.max(3.5, towerW * 0.75), towerW + 2], 'Towers', { rotation: [0, 90, 0] }));
    // Cornice band + spire
    out.push(box(`${lbl} tower cornice`, m.trim, [side * towerX, 1 + towerH, westZ - towerW / 2 + 1], [towerW + 1, 1.5, towerW + 1], 'Towers'));
    out.push(pyr(`${lbl} tower spire`, m.roof, [side * towerX, 1 + towerH + 0.75 + spireH / 2, westZ - towerW / 2 + 1], [towerW + 0.5, spireH, towerW + 0.5], 'Spires'));
  }

  // 7. Central Crossing Flèche / Spire
  const crossW = Math.max(3.5, odd(W * 0.28, 3));
  const crossBaseY = 1 + H + R * 0.72;
  out.push(box('Crossing lantern', m.trim, [0, crossBaseY + 2.5, transZ], [crossW, 5, crossW], 'Spires'));
  out.push(pyr('Crossing spire', m.roof, [0, crossBaseY + 5 + spireH * 0.55, transZ], [crossW + 0.5, spireH * 1.1, crossW + 0.5], 'Spires'));

  return out;
}

// ---------------------------------------------------------------- Gothic Church 2: Abbey / Parish Church
function buildGothicAbbey(sz, m, palId = 'dark-gothic') {
  const W = odd(sz.width, 9);
  const L = odd(sz.length, 19);
  const H = Math.max(7, Math.round(sz.wallHeight));
  const R = Math.max(6, Math.round(sz.roofRise));
  const t = 1.5;
  const towerW = odd(Math.max(5, W * 0.62), 5);
  const towerH = Math.round(H + R * 0.95 + 3);
  const spireH = Math.round(R * 1.25);
  const chancelW = odd(Math.max(7, W * 0.72), 7);
  const chancelL = Math.max(6, Math.round(L * 0.26));
  const chancelH = Math.max(6, Math.round(H * 0.85));
  const chancelR = Math.max(5, Math.round(R * 0.78));
  const towerZ = L / 2 + towerW / 2 - 1;
  const chancelZ = -L / 2 - chancelL / 2 + 1;
  const out = [];

  // Foundation
  out.push(box('Church plinth', m.trim, [0, 0.5, 0], [W + 2, 1, L + 2], 'Foundation'));
  out.push(box('Tower plinth', m.trim, [0, 0.5, towerZ], [towerW + 2, 1, towerW + 2], 'Foundation'));
  out.push(box('Chancel plinth', m.trim, [0, 0.5, chancelZ], [chancelW + 2, 1, chancelL + 2], 'Foundation'));

  // Main nave, chancel & west bell tower
  out.push(box('Nave walls', m.wall, [0, 1 + H / 2, 0], [W, H, L], 'Nave'));
  out.push(box('Chancel walls', m.infill, [0, 1 + chancelH / 2, chancelZ], [chancelW, chancelH, chancelL], 'Chancel'));
  out.push(box('West bell tower', m.wall, [0, 1 + towerH / 2, towerZ], [towerW, towerH, towerW], 'Tower'));

  // Hollow interiors
  out.push(carve('box', 'Nave interior', [0, 1 + H / 2, 0], [W - 2 * t, H + 0.5, L - 2 * t], 'Nave'));
  out.push(carve('box', 'Chancel interior', [0, 1 + chancelH / 2, chancelZ + 1], [chancelW - 2 * t, chancelH + 0.5, chancelL], 'Chancel'));
  out.push(carve('box', 'Tower interior', [0, 1 + towerH / 2, towerZ], [towerW - 2 * t, towerH - 2, towerW - 2 * t], 'Tower'));

  // Pointed entrance through tower base + doorway into nave
  const doorW = Math.max(3, odd(towerW * 0.45, 3));
  const doorH = Math.max(5, Math.round(H * 0.58));
  out.push(carve('vault', 'Tower entrance arch', [0, 1 + doorH / 2, towerZ], [doorW, doorH, towerW + 4], 'Openings'));
  // Belfry arched openings near top of tower
  const belfryY = 1 + towerH - Math.max(3.5, towerW * 0.58);
  out.push(carve('vault', 'Belfry arch N/S', [0, belfryY, towerZ], [Math.max(2, towerW * 0.38), Math.max(3.5, towerW * 0.65), towerW + 2], 'Tower'));
  out.push(carve('vault', 'Belfry arch E/W', [0, belfryY, towerZ], [Math.max(2, towerW * 0.38), Math.max(3.5, towerW * 0.65), towerW + 2], 'Tower', { rotation: [0, 90, 0] }));

  // Tall lancet windows aligned between buttress bays
  const baySpacing = Math.max(5, Math.round(W * 0.45));
  const bayCount = Math.max(3, Math.floor((L - 4) / baySpacing));
  const bayStart = -((bayCount - 1) * baySpacing) / 2;
  const winW = Math.max(2, Math.round(baySpacing * 0.38));
  const winH = Math.max(4, Math.round(H * 0.56));
  out.push(carve('vault', 'Nave lancet windows', [0, 1 + H * 0.52, bayStart + baySpacing / 2], [winW, winH, W + 2], 'Openings',
    { rotation: [0, 90, 0], repeat: { count: Math.max(2, bayCount - 1), axis: 'z', spacing: baySpacing } }));
  // East altar lancet window
  out.push(carve('vault', 'East altar lancet', [0, 1 + chancelH * 0.54, chancelZ - chancelL / 2], [Math.max(2.5, chancelW * 0.32), Math.max(4, chancelH * 0.62), 4], 'Openings'));

  // Gothic pointed roofs (exterior tiles + distinct interior timber ceiling!)
  out.push(gothicRoof('Nave gothic roof', m.roof, [0, 1 + H + R / 2, 0], [W + 2, R, L + 1], 'Roof',
    { params: { point: 1.25, thickness: 2, join: true, innerMat: m.wood } }));
  out.push(gothicRoof('Chancel gothic roof', m.roof, [0, 1 + chancelH + chancelR / 2, chancelZ], [chancelW + 2, chancelR, chancelL + 1.5], 'Roof',
    { params: { point: 1.25, thickness: 2, join: true, innerMat: m.wood } }));

  // Interior timber/fence trusses, stone ribs & lanterns + exterior flying buttresses & ridge cresting
  out.push(gothicFrame('Abbey trusses & flying buttresses', [0, 1, 0], {
    span: W + 2, rise: R, length: L + 1, wallHeight: H, wallSpan: W,
    thickness: 2, point: 1.25, baySpacing, paletteId: palId,
    interiorBeams: true, interiorRibs: true, exteriorTrim: true, gableEnds: 'both',
    buttresses: 'flying', buttressGap: 2, lanterns: true,
  }, 'Gothic Framing'));

  // Tower cornice + corner pinnacles + soaring spire
  out.push(box('Tower cornice', m.trim, [0, 1 + towerH, towerZ], [towerW + 1.2, 1.5, towerW + 1.2], 'Tower'));
  out.push(pyr('Bell tower spire', m.roof, [0, 1 + towerH + 0.75 + spireH / 2, towerZ], [towerW + 0.4, spireH, towerW + 0.4], 'Tower'));

  return out;
}

// ---------------------------------------------------------------- Gothic Church 3: Sanctuary Chapel
function buildGothicChapel(sz, m, palId = 'dark-gothic') {
  const W = odd(sz.width, 7);
  const L = odd(sz.length, 13);
  const H = Math.max(6, Math.round(sz.wallHeight));
  const R = Math.max(6, Math.round(sz.roofRise));
  const t = 1.5;
  const porchW = odd(Math.max(5, W * 0.55), 5);
  const porchD = Math.max(3, Math.round(L * 0.2));
  const porchH = Math.max(4, Math.round(H * 0.68));
  const porchR = Math.max(3.5, Math.round(R * 0.45));
  const porchZ = L / 2 + porchD / 2 - 0.5;
  const out = [];

  // Foundation & hall
  out.push(box('Chapel plinth', m.trim, [0, 0.5, 0], [W + 2, 1, L + 2], 'Foundation'));
  out.push(box('Chapel walls', m.infill, [0, 1 + H / 2, 0], [W, H, L], 'Walls'));
  out.push(box('Entrance porch walls', m.wall, [0, 1 + porchH / 2, porchZ], [porchW, porchH, porchD + 1], 'Porch'));

  // Hollow interiors
  out.push(carve('box', 'Chapel interior', [0, 1 + H / 2, 0], [W - 2 * t, H + 0.5, L - 2 * t], 'Walls'));
  out.push(carve('box', 'Porch interior', [0, 1 + porchH / 2, porchZ - 0.5], [porchW - 2, porchH + 0.5, porchD + 2], 'Porch'));

  // Side lancet windows aligned between stepped buttresses
  const baySpacing = Math.max(4, Math.round(L / 4));
  const bayCount = Math.max(3, Math.floor((L - 1) / baySpacing) + 1);
  const bayStart = -((bayCount - 1) * baySpacing) / 2;

  // Pointed porch entrance, side lancet windows, and rose oculus
  out.push(carve('vault', 'Porch pointed entrance', [0, 1 + (porchH - 0.5) / 2, porchZ + porchD / 2], [Math.max(2.5, porchW - 2), porchH - 0.5, 3], 'Openings'));
  out.push(carve('vault', 'Side lancet windows', [0, 1 + H * 0.54, bayStart + baySpacing / 2], [Math.max(1.8, baySpacing * 0.4), Math.max(3.5, H * 0.58), W + 3], 'Openings',
    { rotation: [0, 90, 0], repeat: { count: Math.max(2, bayCount - 1), axis: 'z', spacing: baySpacing } }));
  const oculusD = Math.max(2.5, Math.min(W - 4, Math.round(R * 0.38)));
  out.push(carve('cylinder', 'Front oculus', [0, 1 + H + R * 0.25, L / 2], [oculusD, 3, oculusD], 'Openings', { rotation: [90, 0, 0] }));

  // Steep lancet gothic roof (exterior tiles + interior dark wood lining) + porch gothic roof
  out.push(gothicRoof('Chapel steep gothic roof', m.roof, [0, 1 + H + R / 2, 0], [W + 2, R, L + 2], 'Roof',
    { params: { point: 1.4, flatten: 0.1, thickness: 2, join: true, innerMat: m.wood } }));
  out.push(gothicRoof('Porch gothic roof', m.roof, [0, 1 + porchH + porchR / 2, porchZ], [porchW + 1.5, porchR, porchD + 2], 'Roof',
    { params: { point: 1.3, thickness: 1, join: true } }));

  // Interior timber & fence king-post trusses, stone arch ribs, lanterns + exterior stepped buttresses & gable bargeboards
  out.push(gothicFrame('Chapel beams, ribs & stepped buttresses', [0, 1, 0], {
    span: W + 2, rise: R, length: L + 2, wallHeight: H, wallSpan: W,
    thickness: 2, point: 1.4, flatten: 0.1, baySpacing, paletteId: palId,
    interiorBeams: true, interiorRibs: true, exteriorTrim: true, gableEnds: 'both',
    buttresses: 'stepped', lanterns: true,
  }, 'Gothic Framing'));

  // Central roof flèche (slender bell turret)
  const flW = Math.max(2.5, Math.round(W * 0.24));
  const flH = Math.max(5, Math.round(R * 0.85));
  out.push(box('Flèche base', m.trim, [0, 1 + H + R * 0.78 + 1.5, 0], [flW, 3, flW], 'Spire'));
  out.push(pyr('Flèche spire', m.roof, [0, 1 + H + R * 0.78 + 3 + flH / 2, 0], [flW + 0.4, flH, flW + 0.4], 'Spire'));

  return out;
}

// ---------------------------------------------------------------- Gothic House 1: Gothic Manor House
function buildGothicManor(sz, m, palId = 'dark-gothic') {
  const W = odd(sz.width, 9);
  const L = odd(sz.length, 15);
  const H = Math.max(7, Math.round(sz.wallHeight));
  const R = Math.max(6, Math.round(sz.roofRise));
  const t = 1.5;
  const wingW = odd(Math.max(7, W * 0.82), 7);
  const wingLen = Math.max(7, Math.round(L * 0.48));
  const wingX = W / 2 + wingLen / 2 - 1;
  const wingZ = -L / 2 + wingW / 2 + 1;
  const turretD = Math.max(4.5, odd(W * 0.42, 5));
  const turretH = Math.round(H + R * 0.55);
  const turretSpireH = Math.round(R * 0.95);
  const turretX = W / 2 + 0.5;
  const turretZ = wingZ + wingW / 2 + 0.5;
  const out = [];

  // Foundation plinth across L-plan
  out.push(box('Main plinth', m.trim, [0, 0.5, 0], [W + 1.5, 1, L + 1.5], 'Foundation'));
  out.push(box('Wing plinth', m.trim, [wingX, 0.5, wingZ], [wingLen + 2, 1, wingW + 1.5], 'Foundation'));

  // Main house body + perpendicular cross-gable wing
  out.push(box('Main wing walls', m.wall, [0, 1 + H / 2, 0], [W, H, L], 'Walls'));
  out.push(box('Cross wing walls', m.infill, [wingX, 1 + H / 2, wingZ], [wingLen + 1, H, wingW], 'Walls'));
  // Hollow L-shaped interior
  out.push(carve('box', 'Main interior', [0, 1 + H / 2, 0], [W - 2 * t, H + 0.5, L - 2 * t], 'Walls'));
  out.push(carve('box', 'Cross wing interior', [wingX - 1, 1 + H / 2, wingZ], [wingLen + 1 - t, H + 0.5, wingW - 2 * t], 'Walls'));

  // Second story wooden floor deck + exterior trim belt course
  const midY = 1 + Math.round(H * 0.5);
  out.push(box('Upper floor deck', m.wood, [0, midY, 0], [W - 2 * t, 1, L - 2 * t], 'Interior'));
  out.push(box('Wing upper deck', m.wood, [wingX - 0.5, midY, wingZ], [wingLen - t, 1, wingW - 2 * t], 'Interior'));
  out.push(box('Main string-course', m.trim, [0, midY, 0], [W + 0.8, 1, L + 0.8], 'Walls'));
  out.push(box('Wing string-course', m.trim, [wingX, midY, wingZ], [wingLen + 1.8, 1, wingW + 0.8], 'Walls'));

  // Corner cylindrical stair turret + spire (anchored in the inner corner of the L)
  out.push(tube('Corner stair turret', m.wall, [turretX, 1 + turretH / 2, turretZ], [turretD, turretH, turretD], 1.2, 'Tower'));
  out.push(cyl('Turret cornice', m.trim, [turretX, 1 + turretH, turretZ], [turretD + 1, 1.2, turretD + 1], 'Tower'));
  out.push(cone('Turret spire', m.roof, [turretX, 1 + turretH + 0.6 + turretSpireH / 2, turretZ], [turretD + 1.2, turretSpireH, turretD + 1.2], 'Tower'));

  // Carved pointed front doorway & tall windows (lower + upper story)
  out.push(carve('vault', 'Front gothic door', [0, 1 + 2.5, L / 2], [3, 4.5, 3], 'Openings'));
  out.push(carve('vault', 'Front gable window', [0, midY + 2.5, L / 2], [2.5, 3.5, 3], 'Openings'));
  out.push(carve('vault', 'Side windows', [-W / 2, 1 + 2.5, -L / 4], [2, 3.2, 3], 'Openings',
    { rotation: [0, 90, 0], repeat: { count: 3, axis: 'z', spacing: Math.max(4, Math.round(L / 4)) } }));
  out.push(carve('vault', 'Side upper windows', [-W / 2, midY + 2.4, -L / 4], [2, 3.2, 3], 'Openings',
    { rotation: [0, 90, 0], repeat: { count: 3, axis: 'z', spacing: Math.max(4, Math.round(L / 4)) } }));
  out.push(carve('vault', 'Wing gable window', [wingX + wingLen / 2, midY + 2.4, wingZ], [2.5, 3.5, 3], 'Openings', { rotation: [0, 90, 0] }));

  // Joined steep Gothic roofs (exterior dark tiles + interior dark wood ceiling!)
  out.push(gothicRoof('Main gothic roof', m.roof, [0, 1 + H + R / 2, 0], [W + 2, R, L + 2], 'Roof',
    { params: { point: 1.2, flatten: 0.15, thickness: 2, join: true, innerMat: m.wood } }));
  out.push(gothicRoof('Cross-gable gothic roof', m.roof, [wingX - 1, 1 + H + R / 2, wingZ], [wingW + 2, R, wingLen + 4], 'Roof',
    { rotation: [0, 90, 0], params: { point: 1.2, flatten: 0.15, thickness: 2, join: true, innerMat: m.wood } }));

  // Interior attic timber & fence trusses + exterior gable bargeboards & ridge cresting
  out.push(gothicFrame('Main roof trusses & gable trim', [0, 1, 0], {
    span: W + 2, rise: R, length: L + 2, wallHeight: H, wallSpan: W,
    thickness: 2, point: 1.2, flatten: 0.15, baySpacing: 5, paletteId: palId,
    interiorBeams: true, interiorRibs: false, exteriorTrim: true, gableEnds: 'both',
    buttresses: 'stepped', lanterns: true,
  }, 'Gothic Framing'));
  out.push(gothicFrame('Wing roof trusses & gable trim', [wingX - 1, 1, wingZ], {
    span: wingW + 2, rise: R, length: wingLen + 4, wallHeight: H, wallSpan: wingW,
    thickness: 2, point: 1.2, flatten: 0.15, baySpacing: 5, paletteId: palId,
    interiorBeams: true, interiorRibs: false, exteriorTrim: true, gableEnds: 'front',
    buttresses: 'none', lanterns: false,
  }, 'Gothic Framing', { rotation: [0, 90, 0] }));

  // Tall gothic chimney on the back-left gable
  const chimH = H + R + 4;
  out.push(box('Stone chimney', m.trim, [-W / 2 + 0.5, 1 + chimH / 2, -L / 2 + 2], [2.2, chimH, 2.2], 'Details'));
  out.push(box('Chimney cap', m.wall, [-W / 2 + 0.5, 1 + chimH + 0.5, -L / 2 + 2], [2.8, 1, 2.8], 'Details'));

  return out;
}

// ---------------------------------------------------------------- Gothic House 2: Gothic Townhouse
function buildGothicTownhouse(sz, m, palId = 'dark-gothic') {
  const W = odd(sz.width, 7);
  const L = odd(sz.length, 9);
  const H = Math.max(8, Math.round(sz.wallHeight));
  const R = Math.max(6, Math.round(sz.roofRise));
  const h1 = Math.max(4, Math.round(H * 0.48));
  const h2 = Math.max(4, H - h1);
  const t = 1.2;
  const out = [];

  // Ground floor (dark stone)
  out.push(box('Ground plinth', m.trim, [0, 0.5, 0], [W + 1, 1, L + 1], 'Ground floor'));
  out.push(box('Ground floor walls', m.wall, [0, 1 + h1 / 2, 0], [W, h1, L], 'Ground floor'));
  out.push(carve('box', 'Ground interior', [0, 1 + h1 / 2, 0], [W - 2 * t, h1 + 0.5, L - 2 * t], 'Ground floor'));

  // Jettied (overhanging) upper story with timber framing band
  const uW = W + 1.5, uL = L + 1.5;
  out.push(box('Timber overhang beam', m.wood, [0, 1 + h1, 0], [uW + 0.5, 1, uL + 0.5], 'Upper floor'));
  out.push(box('Upper floor walls', m.infill, [0, 1 + h1 + h2 / 2, 0], [uW, h2, uL], 'Upper floor'));
  out.push(carve('box', 'Upper interior', [0, 1 + h1 + h2 / 2, 0], [uW - 2 * t, h2 + 0.5, uL - 2 * t], 'Upper floor'));

  // Corner timber posts on upper story
  for (const sx of [-1, 1]) for (const szSide of [-1, 1]) {
    out.push(box('Corner post', m.wood, [sx * (uW / 2 - 0.25), 1 + h1 + h2 / 2, szSide * (uL / 2 - 0.25)], [1, h2, 1], 'Upper floor'));
  }

  // Pointed street doorway & stacked gothic windows
  out.push(carve('vault', 'Street gothic door', [0, 1 + Math.min(3.5, h1 - 0.8) / 2, L / 2], [2.5, Math.min(3.5, h1 - 0.8), 3], 'Openings'));
  out.push(carve('vault', 'Upper front window', [0, 1 + h1 + h2 * 0.55, uL / 2], [Math.max(2.5, uW * 0.34), Math.max(2.5, h2 * 0.62), 3], 'Openings'));
  out.push(carve('vault', 'Upper back window', [0, 1 + h1 + h2 * 0.55, -uL / 2], [Math.max(2.5, uW * 0.34), Math.max(2.5, h2 * 0.62), 3], 'Openings'));

  // Steep pitched Gothic roof (dark tiles outside + dark wood lining inside) + side dormer gable
  out.push(gothicRoof('Steep townhouse roof', m.roof, [0, 1 + H + R / 2, 0], [uW + 1.5, R, uL + 1.5], 'Roof',
    { params: { point: 1.4, flatten: 0.2, thickness: 2, join: true, innerMat: m.wood } }));
  const dormW = Math.max(3.5, odd(L * 0.36, 3));
  const dormR = Math.max(3, Math.round(R * 0.55));
  out.push(gothicRoof('Roof dormer gable', m.roof, [uW * 0.28, 1 + H + dormR / 2 + 0.5, 0], [dormW, dormR, uW * 0.65], 'Roof',
    { rotation: [0, 90, 0], params: { point: 1.3, thickness: 1, join: true } }));

  // Interior attic timber & fence beams + exterior stone gable bargeboards & cresting
  out.push(gothicFrame('Townhouse roof trusses & gable trim', [0, 1, 0], {
    span: Math.round(uW + 1.5), rise: R, length: Math.round(uL + 1.5), wallHeight: H, wallSpan: Math.round(uW),
    thickness: 2, point: 1.4, flatten: 0.2, baySpacing: 5, paletteId: palId,
    interiorBeams: true, interiorRibs: false, exteriorTrim: true, gableEnds: 'both',
    buttresses: 'none', lanterns: true,
  }, 'Gothic Framing'));

  // Front-left corner spirelet + back-right chimney
  const turW = Math.max(2.5, Math.round(W * 0.3));
  out.push(box('Corner bay turret', m.trim, [-uW / 2 + 0.4, 1 + h1 + h2 * 0.7, uL / 2 - 0.4], [turW, h2 * 0.9, turW], 'Details'));
  out.push(pyr('Turret spirelet', m.roof, [-uW / 2 + 0.4, 1 + H + R * 0.55, uL / 2 - 0.4], [turW + 0.5, R * 0.85, turW + 0.5], 'Details'));
  const chimH = H + R + 3;
  out.push(box('Townhouse chimney', m.trim, [uW / 2 - 0.8, 1 + chimH / 2, -uL / 2 + 1.5], [2, chimH, 2], 'Details'));

  return out;
}

// ---------------------------------------------------------------- Gothic Castle 1: Curtain-Wall Castle
function buildGothicCastle(sz, m, palId = 'dark-gothic') {
  const W = odd(sz.width, 19);
  const L = odd(sz.length, 21);
  const H = Math.max(7, Math.round(sz.wallHeight));
  const R = Math.max(7, Math.round(sz.roofRise));
  const wallT = 2.5;
  const towerD = odd(Math.max(5, Math.round(W * 0.24)), 5);
  const towerH = Math.round(H + 5);
  const spireH = Math.round(R * 0.95);
  const out = [];

  // 1. Curtain walls perimeter (hollow courtyard) + battlements
  out.push(box('Curtain walls', m.wall, [0, H / 2, 0], [W, H, L], 'Curtain Walls'));
  out.push(carve('box', 'Courtyard open space', [0, H / 2 + 0.5, 0], [W - 2 * wallT, H + 1, L - 2 * wallT], 'Curtain Walls'));
  // Parapet walkway trim + merlons
  const merlonCountX = Math.max(5, Math.floor((W - towerD) / 3));
  const merlonCountZ = Math.max(5, Math.floor((L - towerD) / 3));
  const mStartX = -((merlonCountX - 1) * 3) / 2;
  const mStartZ = -((merlonCountZ - 1) * 3) / 2;
  for (const s of [-1, 1]) {
    out.push(box(s < 0 ? 'North merlons' : 'South merlons', m.trim, [mStartX, H + 0.75, s * (L / 2 - 0.5)], [1.5, 1.5, 1], 'Curtain Walls',
      { repeat: { count: merlonCountX, axis: 'x', spacing: 3 } }));
    out.push(box(s < 0 ? 'West merlons' : 'East merlons', m.trim, [s * (W / 2 - 0.5), H + 0.75, mStartZ], [1, 1.5, 1.5], 'Curtain Walls',
      { repeat: { count: merlonCountZ, axis: 'z', spacing: 3 } }));
  }

  // 2. Twin-towered Gothic Gatehouse on the front (+Z) wall
  const gateW = Math.max(4, odd(W * 0.16, 3));
  const gateH = Math.max(5, Math.round(H * 0.68));
  const gtW = Math.max(4, odd(towerD * 0.72, 3));
  const gtH = H + 4;
  out.push(box('Gatehouse bridge', m.trim, [0, (H + 2) / 2, L / 2], [gateW + gtW * 2, H + 2, wallT + 2.5], 'Gatehouse'));
  out.push(carve('vault', 'Portcullis gothic arch', [0, gateH / 2, L / 2], [gateW, gateH, wallT + 6], 'Gatehouse'));
  for (const side of [-1, 1]) {
    const gx = side * (gateW / 2 + gtW / 2);
    out.push(box(side < 0 ? 'Left gate tower' : 'Right gate tower', m.wall, [gx, gtH / 2, L / 2 + 0.5], [gtW, gtH, gtW], 'Gatehouse'));
    out.push(pyr(side < 0 ? 'Left gate spire' : 'Right gate spire', m.roof, [gx, gtH + (spireH * 0.55) / 2, L / 2 + 0.5], [gtW + 0.8, spireH * 0.55, gtW + 0.8], 'Gatehouse'));
  }

  // 3. Four Corner Cylindrical Spire Towers
  for (const sx of [-1, 1]) for (const szSide of [-1, 1]) {
    const cx = sx * (W / 2 - 0.5), cz = szSide * (L / 2 - 0.5);
    out.push(tube('Corner tower', m.wall, [cx, towerH / 2, cz], [towerD, towerH, towerD], 1.5, 'Towers'));
    out.push(cyl('Tower machicolation', m.trim, [cx, towerH, cz], [towerD + 1.2, 1.5, towerD + 1.2], 'Towers'));
    out.push(cone('Tower spire', m.roof, [cx, towerH + 0.75 + spireH / 2, cz], [towerD + 1.5, spireH, towerD + 1.5], 'Towers'));
  }

  // 4. Central Gothic Great Keep (back half of courtyard)
  const keepW = odd(Math.max(9, Math.round(W * 0.46)), 9);
  const keepD = odd(Math.max(9, Math.round(L * 0.4)), 9);
  const keepH = H + 7;
  const keepZ = -L * 0.14;
  out.push(box('Keep base plinth', m.trim, [0, 1, keepZ], [keepW + 2, 2, keepD + 2], 'Keep'));
  out.push(box('Great keep walls', m.infill, [0, keepH / 2, keepZ], [keepW, keepH, keepD], 'Keep'));
  out.push(carve('box', 'Keep interior hall', [0, 1 + keepH / 2, keepZ], [keepW - 3, keepH, keepD - 3], 'Keep'));
  // Keep corner piers
  for (const sx of [-1, 1]) for (const szSide of [-1, 1]) {
    out.push(box('Keep corner pier', m.wall, [sx * (keepW / 2), keepH / 2, keepZ + szSide * (keepD / 2)], [2, keepH + 1, 2], 'Keep'));
  }
  // Keep pointed doorway & tall lancet windows
  out.push(carve('vault', 'Keep entrance arch', [0, 1 + 2.8, keepZ + keepD / 2], [3.5, 5, 4], 'Keep'));
  out.push(carve('vault', 'Keep upper lancets', [0, keepH * 0.68, keepZ + keepD / 2], [2.5, 4.5, 4], 'Keep'));
  out.push(gothicRoof('Keep gothic roof', m.roof, [0, keepH + R / 2, keepZ], [keepW + 2, R, keepD + 2], 'Keep',
    { params: { point: 1.25, thickness: 2, join: true, innerMat: m.wood } }));
  out.push(gothicFrame('Keep interior trusses, ribs & gable trim', [0, 0, keepZ], {
    span: keepW + 2, rise: R, length: keepD + 2, wallHeight: keepH, wallSpan: keepW,
    thickness: 2, point: 1.25, baySpacing: 5, paletteId: palId,
    interiorBeams: true, interiorRibs: true, exteriorTrim: true, gableEnds: 'both',
    buttresses: 'stepped', lanterns: true,
  }, 'Gothic Framing'));

  return out;
}

// ---------------------------------------------------------------- Gothic Castle 2: Gothic Citadel Keep
function buildGothicCitadel(sz, m, palId = 'dark-gothic') {
  const W = odd(sz.width, 13);
  const L = odd(sz.length, 15);
  const H = Math.max(12, Math.round(sz.wallHeight));
  const R = Math.max(8, Math.round(sz.roofRise));
  const keepW = odd(Math.max(9, Math.round(W * 0.66)), 9);
  const keepL = odd(Math.max(9, Math.round(L * 0.58)), 9);
  const baseH = Math.max(3, Math.round(H * 0.22));
  const turretD = odd(Math.max(4, Math.round(keepW * 0.34)), 5);
  const turretH = Math.round(H + R * 0.45);
  const spireH = Math.round(R * 1.1);
  const hallW = odd(Math.max(7, Math.round(keepW * 0.72)), 7);
  const hallL = Math.max(7, Math.round(L * 0.44));
  const hallH = Math.max(6, Math.round(H * 0.48));
  const hallR = Math.max(5, Math.round(R * 0.62));
  const hallZ = keepL / 2 + hallL / 2 - 1;
  const out = [];

  // 1. Stepped dark stone fortress base
  out.push(box('Lower citadel terrace', m.trim, [0, baseH / 2, 0], [W, baseH, L], 'Base'));
  out.push(box('Upper battered plinth', m.wall, [0, baseH + 1, 0], [keepW + 4, 2, keepL + 4], 'Base'));

  // 2. Soaring central citadel keep
  out.push(box('Citadel keep tower', m.wall, [0, baseH + (H - baseH) / 2, 0], [keepW, H - baseH, keepL], 'Keep'));
  out.push(carve('box', 'Citadel interior', [0, baseH + (H - baseH) / 2, 0], [keepW - 3.5, H - baseH + 1, keepL - 3.5], 'Keep'));
  // Horizontal dark trim belt courses
  out.push(box('Keep mid cornice', m.trim, [0, baseH + (H - baseH) * 0.55, 0], [keepW + 1, 1.2, keepL + 1], 'Keep'));
  out.push(box('Keep crown cornice', m.trim, [0, H, 0], [keepW + 1.4, 1.5, keepL + 1.4], 'Keep'));

  // 3. Projecting Gothic Throne Hall Wing (+Z)
  out.push(box('Throne hall walls', m.infill, [0, baseH + hallH / 2, hallZ], [hallW, hallH, hallL], 'Throne Hall'));
  out.push(carve('box', 'Throne hall interior', [0, baseH + hallH / 2, hallZ - 1], [hallW - 2.5, hallH + 0.5, hallL], 'Throne Hall'));

  // 4. Carved grand pointed gate + high defensive lancets
  out.push(carve('vault', 'Citadel grand gate', [0, baseH + Math.min(5, hallH * 0.7) / 2, hallZ + hallL / 2], [Math.max(3, hallW * 0.42), Math.min(5, hallH * 0.7), 4], 'Openings'));
  out.push(carve('vault', 'Keep front lancet', [0, baseH + (H - baseH) * 0.75, keepL / 2], [2.5, Math.max(4, (H - baseH) * 0.3), 4], 'Openings'));
  out.push(carve('vault', 'Keep side lancets', [0, baseH + (H - baseH) * 0.75, 0], [2.5, Math.max(4, (H - baseH) * 0.3), keepW + 3], 'Openings', { rotation: [0, 90, 0] }));

  // 5. Steep Gothic Keep Roof + Throne Hall Gothic Roof (dual-layer exterior tiles / interior wood) + Central Spire
  out.push(gothicRoof('Citadel keep roof', m.roof, [0, H + R / 2, 0], [keepW + 2, R, keepL + 2], 'Roof',
    { params: { point: 1.35, thickness: 2, join: true, innerMat: m.wood } }));
  out.push(gothicRoof('Throne hall roof', m.roof, [0, baseH + hallH + hallR / 2, hallZ], [hallW + 2, hallR, hallL + 2], 'Roof',
    { params: { point: 1.25, thickness: 2, join: true, innerMat: m.wood } }));
  out.push(gothicFrame('Citadel keep trusses & gable trim', [0, baseH, 0], {
    span: keepW + 2, rise: R, length: keepL + 2, wallHeight: H - baseH, wallSpan: keepW,
    thickness: 2, point: 1.35, baySpacing: 5, paletteId: palId,
    interiorBeams: true, interiorRibs: true, exteriorTrim: true, gableEnds: 'both',
    buttresses: 'none', lanterns: true,
  }, 'Gothic Framing'));
  out.push(gothicFrame('Throne hall trusses & stepped buttresses', [0, baseH, hallZ], {
    span: hallW + 2, rise: hallR, length: hallL + 2, wallHeight: hallH, wallSpan: hallW,
    thickness: 2, point: 1.25, baySpacing: 4, paletteId: palId,
    interiorBeams: true, interiorRibs: true, exteriorTrim: true, gableEnds: 'front',
    buttresses: 'stepped', lanterns: true,
  }, 'Gothic Framing'));
  const crownW = Math.max(3, Math.round(keepW * 0.25));
  out.push(pyr('Citadel crown spire', m.roof, [0, H + R * 0.8 + spireH * 0.45, 0], [crownW, spireH * 0.9, crownW], 'Spires'));

  // 6. Four Corner Flanking Spire Turrets
  for (const sx of [-1, 1]) for (const szSide of [-1, 1]) {
    const tx = sx * (keepW / 2 + 0.3), tz = szSide * (keepL / 2 + 0.3);
    out.push(tube('Flanking turret', m.wall, [tx, baseH + (turretH - baseH) / 2, tz], [turretD, turretH - baseH, turretD], 1.2, 'Turrets'));
    out.push(cyl('Turret ring', m.trim, [tx, turretH, tz], [turretD + 1, 1.2, turretD + 1], 'Turrets'));
    out.push(cone('Turret spire', m.roof, [tx, turretH + 0.6 + spireH / 2, tz], [turretD + 1.2, spireH, turretD + 1.2], 'Turrets'));
  }

  return out;
}

export const LAYOUTS = [
  {
    id: 'gothic-cathedral',
    style: 'gothic',
    category: 'church',
    name: 'Grand Gothic Cathedral',
    subtitle: 'Cruciform Latin-cross plan · twin spires & flying buttresses',
    desc: 'Classic cathedral layout with twin west bell towers, rose windows, side aisles, flying buttresses, a 90° crossing groin vault, central spire and eastern apse.',
    defaults: { width: 15, length: 39, wallHeight: 14, roofRise: 13 },
    limits: { width: [9, 31], length: [23, 81], wallHeight: [8, 36], roofRise: [6, 36] },
    labels: { width: 'Nave width', length: 'Nave length', wallHeight: 'Wall height', roofRise: 'Roof arch rise' },
    build: buildGrandCathedral,
  },
  {
    id: 'gothic-abbey',
    style: 'gothic',
    category: 'church',
    name: 'Gothic Abbey Church',
    subtitle: 'Single-nave parish church · central west bell tower',
    desc: 'Tall central bell tower with belfry arches and soaring spire leading into a buttressed Gothic-vaulted nave, lancet windows and projecting eastern chancel.',
    defaults: { width: 13, length: 27, wallHeight: 11, roofRise: 11 },
    limits: { width: [9, 27], length: [19, 65], wallHeight: [7, 28], roofRise: [6, 28] },
    labels: { width: 'Nave width', length: 'Nave length', wallHeight: 'Wall height', roofRise: 'Roof arch rise' },
    build: buildGothicAbbey,
  },
  {
    id: 'gothic-chapel',
    style: 'gothic',
    category: 'church',
    name: 'Gothic Sanctuary Chapel',
    subtitle: 'Compact survival chapel · steep lancet roof & flèche',
    desc: 'Survival-friendly dark stone chapel with a steep lancet Gothic vault, exterior buttresses, pointed entrance porch, front oculus and roof ridge spire.',
    defaults: { width: 11, length: 19, wallHeight: 8, roofRise: 10 },
    limits: { width: [7, 23], length: [13, 45], wallHeight: [6, 20], roofRise: [6, 24] },
    labels: { width: 'Chapel width', length: 'Chapel length', wallHeight: 'Wall height', roofRise: 'Roof arch rise' },
    build: buildGothicChapel,
  },
  {
    id: 'gothic-manor',
    style: 'gothic',
    category: 'house',
    name: 'Gothic Manor House',
    subtitle: 'L-shaped revival manor · corner stair turret & cross-gable',
    desc: 'Two-story asymmetrical L-plan Gothic manor with joined pointed cross-gable roofs, cylindrical corner stair spire, arched entrance, tall windows and chimney.',
    defaults: { width: 13, length: 21, wallHeight: 9, roofRise: 9 },
    limits: { width: [9, 25], length: [15, 45], wallHeight: [7, 20], roofRise: [6, 22] },
    labels: { width: 'Main wing width', length: 'Main wing length', wallHeight: 'Wall height', roofRise: 'Roof arch rise' },
    build: buildGothicManor,
  },
  {
    id: 'gothic-townhouse',
    style: 'gothic',
    category: 'house',
    name: 'Gothic Townhouse',
    subtitle: 'Tall narrow street house · timber overhang & roof dormer',
    desc: 'Compact medieval gothic townhouse with a dark stone ground floor, overhanging upper story, steep pointed roof with dormer gable, corner spirelet and chimney.',
    defaults: { width: 9, length: 13, wallHeight: 10, roofRise: 8 },
    limits: { width: [7, 19], length: [9, 31], wallHeight: [8, 22], roofRise: [5, 20] },
    labels: { width: 'House width', length: 'House depth', wallHeight: 'Wall height', roofRise: 'Roof arch rise' },
    build: buildGothicTownhouse,
  },
  {
    id: 'gothic-castle',
    style: 'gothic',
    category: 'castle',
    name: 'Gothic Curtain-Wall Castle',
    subtitle: 'Fortified courtyard · 4 corner spires, gatehouse & keep',
    desc: 'Full fortified Gothic castle with crenelated curtain walls, four corner cylindrical spire towers, a twin-towered pointed-arch gatehouse and a central vaulted keep.',
    defaults: { width: 31, length: 33, wallHeight: 9, roofRise: 10 },
    limits: { width: [19, 65], length: [21, 69], wallHeight: [7, 22], roofRise: [7, 26] },
    labels: { width: 'Castle width', length: 'Castle depth', wallHeight: 'Curtain wall height', roofRise: 'Keep roof rise' },
    build: buildGothicCastle,
  },
  {
    id: 'gothic-citadel',
    style: 'gothic',
    category: 'castle',
    name: 'Gothic Citadel Keep',
    subtitle: 'Vertical dark-fantasy fortress · 4 turrets & throne wing',
    desc: 'Monumental vertical citadel rising from a battered stone terrace with four flanking spire turrets, a soaring pointed-roof keep and a projecting vaulted throne wing.',
    defaults: { width: 21, length: 25, wallHeight: 18, roofRise: 13 },
    limits: { width: [13, 45], length: [15, 51], wallHeight: [12, 40], roofRise: [8, 30] },
    labels: { width: 'Base width', length: 'Base depth', wallHeight: 'Keep height', roofRise: 'Roof arch rise' },
    build: buildGothicCitadel,
  },
];

export const getStyle = (id) => STYLES.find((s) => s.id === id) || STYLES[0];
export const getLayout = (id) => LAYOUTS.find((l) => l.id === id) || LAYOUTS[0];
export const getPalette = (styleId, palId) => {
  const st = getStyle(styleId);
  const list = st.palettes || GOTHIC_PALETTES;
  return list.find((p) => p.id === palId) || list[0];
};

// Pure bounding box estimate for generated shape specs (handles 90° Y rotations, repeat & gothic_frame stamps).
export function estimateBounds(shapes) {
  let minX = Infinity, minY = Infinity, minZ = Infinity;
  let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
  const AX = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] };
  for (const s of shapes) {
    if (s.mode === 'sub' || s.visible === false) continue;
    const rotY = Math.round(((s.rotation && s.rotation[1]) || 0) / 90) % 2 !== 0;
    const isFrame = s.type === 'gothic_frame';
    const raw = isFrame ? gothicFrameSize(s.gothic) : s.scale;
    const sx = rotY ? Math.abs(raw[2]) : Math.abs(raw[0]);
    const sy = Math.abs(raw[1]);
    const sz = rotY ? Math.abs(raw[0]) : Math.abs(raw[2]);
    const r = s.repeat || { count: 1, axis: 'z', spacing: 0 };
    const n = Math.max(1, Math.round(r.count || 1));
    const ax = AX[r.axis] || AX.z;
    for (let i = 0; i < n; i++) {
      const cx = s.position[0] + ax[0] * i * (r.spacing || 0);
      const cy = s.position[1] + ax[1] * i * (r.spacing || 0);
      const cz = s.position[2] + ax[2] * i * (r.spacing || 0);
      if (cx - sx / 2 < minX) minX = cx - sx / 2;
      if (cx + sx / 2 > maxX) maxX = cx + sx / 2;
      const y0 = isFrame ? cy : cy - sy / 2;
      const y1 = isFrame ? cy + sy : cy + sy / 2;
      if (y0 < minY) minY = y0;
      if (y1 > maxY) maxY = y1;
      if (cz - sz / 2 < minZ) minZ = cz - sz / 2;
      if (cz + sz / 2 > maxZ) maxZ = cz + sz / 2;
    }
  }
  if (!Number.isFinite(minX)) return { min: [0, 0, 0], max: [0, 0, 0], size: [0, 0, 0] };
  return {
    min: [minX, minY, minZ],
    max: [maxX, maxY, maxZ],
    size: [Math.round(maxX - minX), Math.round(maxY - minY), Math.round(maxZ - minZ)],
  };
}

export function buildLayout(layoutId, sizeOver = {}, paletteId = null) {
  const layout = getLayout(layoutId);
  const style = getStyle(layout.style);
  const palette = getPalette(layout.style, paletteId || style.defaultPalette);
  const size = {};
  for (const k of ['width', 'length', 'wallHeight', 'roofRise']) {
    const [lo, hi] = layout.limits[k];
    size[k] = clamp(sizeOver[k] ?? layout.defaults[k], lo, hi);
  }
  const shapes = layout.build(size, palette.mats, palette.id);
  const bounds = estimateBounds(shapes);
  return { layout, style, palette, size, shapes, bounds };
}
