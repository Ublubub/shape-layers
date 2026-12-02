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

export const MANOR_PLANS = [
  { id: 'random',      label: '🎲 Any',     title: 'Random Gothic Manor' },
  { id: 'l-shape',     label: 'L-Shape',    title: 'L-Shape Revival Manor' },
  { id: 'u-courtyard', label: 'U-Court',    title: 'U-Courtyard Manor' },
  { id: 'h-grand',     label: 'H-Grand',    title: 'H-Plan Grand Manor' },
  { id: 't-wing',      label: 'T-Wing',     title: 'T-Wing Cross-Hall Manor' },
  { id: 'asymmetric',  label: 'Asym',       title: 'Asymmetric Victorian-Gothic Estate' },
];

// Deterministic seeded PRNG (Mulberry32) for reproducible random manor layouts.
function mulberry32(seed) {
  let a = (Math.floor(Number(seed) || 1) >>> 0) || 1;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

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

// Multi-layer exterior wall relief (stepped plinth, corner quoins, pilasters, stringcourse, recessed lancets)
const wallVolume = (name, pos, cfg, group, extra = {}) => gothicFrame(name, pos, {
  kind: 'wall_volume', ...cfg,
}, group, extra);

// Deeply recessed Gothic arch portal placed flush on an exterior wall face (dir: '+z' | '-z' | '+x' | '-x')
const gothicPortal = (name, facePos, dir, cfg, group, extra = {}) => {
  const style = cfg.portalStyle || 'pointed_gable';
  const offset = style === 'manor_porch' ? 0.5 : style === 'portcullis' ? -1 : -0.5;
  const [fx, fy, fz] = facePos;
  const map = {
    '+z': { pos: [fx, fy, fz + offset], rotY: 0 },
    '-z': { pos: [fx, fy, fz - offset], rotY: 180 },
    '+x': { pos: [fx + offset, fy, fz], rotY: 90 },
    '-x': { pos: [fx - offset, fy, fz], rotY: 270 },
  }[dir || '+z'];
  return gothicFrame(name, map.pos, { kind: 'portal', ...cfg }, group, { rotation: [0, map.rotY, 0], ...extra });
};

// 3-block-deep circular stained-glass Gothic rose window with radial tracery
const roseWindow = (name, faceCenter, dir, diameter, paletteId, group, extra = {}) => {
  const diam = odd(Math.min(13, Math.max(5, diameter || 7)), 5);
  const R = (diam - 1) / 2;
  const [fx, cy, fz] = faceCenter;
  const baseY = Math.round(cy - (R + 1));
  const offset = -1;
  const map = {
    '+z': { pos: [fx, baseY, fz + offset], rotY: 0 },
    '-z': { pos: [fx, baseY, fz - offset], rotY: 180 },
    '+x': { pos: [fx + offset, baseY, fz], rotY: 90 },
    '-x': { pos: [fx - offset, baseY, fz], rotY: 270 },
  }[dir || '+z'];
  return gothicFrame(name, map.pos, { kind: 'rose_window', diameter: diam, paletteId }, group, { rotation: [0, map.rotY, 0], ...extra });
};

// Square bell-tower / clock-tower corner buttresses, belfry louvres, stringcourses & corner pinnacles
const towerDetails = (name, pos, cfg, group, extra = {}) => gothicFrame(name, pos, {
  kind: 'tower_details', ...cfg,
}, group, extra);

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

  // 3. Multi-layer Exterior Wall Volume (pilasters, plinths, stringcourses, deeply recessed stained-glass lancets & gargoyles)
  out.push(wallVolume('Aisle wall volume & lancets', [0, 1, 0], {
    span: W + 2 * aisleW, length: L - 2, wallHeight: aisleH,
    stories: 1, baySpacing, recessDepth: 2, windowStyle: 'lancet',
    sides: { front: false, back: true, left: true, right: true },
    gargoyles: true, paletteId: palId,
  }, 'Exterior Detail'));
  out.push(wallVolume('Nave clerestory volume & lancets', [0, 1, 0], {
    span: W, length: L, wallHeight: H,
    stories: 2, baySpacing, recessDepth: 2, windowStyle: 'lancet',
    sides: { front: true, back: false, left: true, right: true },
    skipCenterFront: true, gargoyles: true, paletteId: palId,
  }, 'Exterior Detail'));
  out.push(wallVolume('Transept wall volume & lancets', [0, 1, transZ], {
    span: transL, length: transW, wallHeight: H,
    stories: 2, baySpacing, recessDepth: 2, windowStyle: 'lancet',
    sides: { front: true, back: true, left: true, right: true },
    skipCenterLeft: true, skipCenterRight: true, gargoyles: true, paletteId: palId,
  }, 'Exterior Detail'));

  // 4. Grand West Triple Portal + Triforium Gallery, Transept Portals & Circular Stained-Glass Rose Windows
  const doorW = Math.max(5, odd(W * 0.34, 5));
  const doorH = Math.max(5, Math.min(H - 4, Math.round(H * 0.44)));
  out.push(gothicPortal('West triple portal & triforium', [0, 1, westZ], '+z', {
    portalStyle: 'cathedral_triple', span: Math.max(11, W), wallHeight: H,
    portalWidth: doorW, portalHeight: doorH, triforium: H >= 12, paletteId: palId,
  }, 'Openings'));

  const westRoseD = odd(Math.min(11, Math.max(5, Math.min(W - 4, Math.round(H * 0.42)))), 5);
  const westRoseY = 1 + Math.max(doorH + 3, Math.round(H * 0.78));
  out.push(roseWindow('West grand rose window', [0, westRoseY, westZ], '+z', westRoseD, palId, 'Openings'));

  const transRoseD = odd(Math.min(9, Math.max(5, Math.min(transW - 2, Math.round(H * 0.38)))), 5);
  for (const side of [-1, 1]) {
    const lbl = side < 0 ? 'Left' : 'Right';
    const dir = side < 0 ? '-x' : '+x';
    out.push(gothicPortal(`${lbl} transept portal`, [side * (transL / 2), 1, transZ], dir, {
      portalStyle: 'pointed_gable', portalWidth: 3, portalHeight: Math.max(4, Math.min(5, Math.round(H * 0.38))), paletteId: palId,
    }, 'Openings'));
    out.push(roseWindow(`${lbl} transept rose window`, [side * (transL / 2), 1 + Math.round(H * 0.72), transZ], dir, transRoseD, palId, 'Openings'));
  }

  // 5. Pointed Gothic Groin Vault Roofs (exterior tiles + contrasting interior stone vault lining)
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

  // 6. Block-exact Gothic Framing: interior fence trusses, stone ribs & lanterns + exterior flying buttresses & gable crockets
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

  // 7. Twin West Front Bell Towers + Block-exact Belfry Louvres, Corner Buttresses, Pinnacles & Spires
  for (const side of [-1, 1]) {
    const lbl = side < 0 ? 'Left' : 'Right';
    const tz = westZ - towerW / 2 + 1;
    out.push(box(`${lbl} bell tower`, m.wall, [side * towerX, 1 + towerH / 2, tz], [towerW, towerH, towerW], 'Towers'));
    out.push(carve('box', `${lbl} tower hollow`, [side * towerX, 1 + towerH / 2, tz], [towerW - 2.5, towerH - 2, towerW - 2.5], 'Towers'));
    out.push(towerDetails(`${lbl} bell tower details`, [side * towerX, 1, tz], {
      span: towerW, wallHeight: towerH, paletteId: palId,
    }, 'Towers'));
    out.push(pyr(`${lbl} tower spire`, m.roof, [side * towerX, 1 + towerH + 0.5 + spireH / 2, tz], [towerW + 0.5, spireH, towerW + 0.5], 'Spires'));
  }

  // 8. Central Crossing Flèche / Spire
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
  const baySpacing = Math.max(5, Math.round(W * 0.45));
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

  // Interior pointed archway connecting tower lobby into nave
  const doorW = Math.max(3, odd(towerW * 0.45, 3));
  const doorH = Math.max(4, Math.min(6, Math.round(H * 0.55)));
  out.push(carve('vault', 'Tower-to-nave passage', [0, 1 + doorH / 2, L / 2], [doorW, doorH, 4], 'Openings'));

  // Multi-layer exterior wall relief & recessed stained-glass lancets on Nave and Chancel
  out.push(wallVolume('Nave wall volume & lancets', [0, 1, 0], {
    span: W, length: L, wallHeight: H,
    stories: H >= 10 ? 2 : 1, baySpacing, recessDepth: 2, windowStyle: 'lancet',
    sides: { front: false, back: false, left: true, right: true },
    gargoyles: true, paletteId: palId,
  }, 'Exterior Detail'));
  out.push(wallVolume('Chancel wall volume & lancets', [0, 1, chancelZ], {
    span: chancelW, length: chancelL, wallHeight: chancelH,
    stories: 1, baySpacing: Math.max(4, baySpacing - 1), recessDepth: 2, windowStyle: 'lancet',
    sides: { front: false, back: true, left: true, right: true },
    skipCenterBack: true, gargoyles: false, paletteId: palId,
  }, 'Exterior Detail'));

  // West bell tower detailing (corner buttresses, belfry louvres, stringcourse, 4 pinnacles) + pointed portal
  out.push(towerDetails('Bell tower buttresses & belfry', [0, 1, towerZ], {
    span: towerW, wallHeight: towerH, paletteId: palId,
  }, 'Tower'));
  out.push(gothicPortal('West abbey portal', [0, 1, towerZ + towerW / 2], '+z', {
    portalStyle: 'pointed_gable', portalWidth: doorW, portalHeight: doorH, paletteId: palId,
  }, 'Openings'));

  // East altar stained-glass rose window
  const eastRoseD = odd(Math.min(7, Math.max(5, chancelW - 2)), 5);
  out.push(roseWindow('East altar rose window', [0, 1 + Math.round(chancelH * 0.56), chancelZ - chancelL / 2], '-z', eastRoseD, palId, 'Openings'));

  // Gothic pointed roofs (exterior tiles + distinct interior timber ceiling)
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

  // Soaring bell tower spire
  out.push(pyr('Bell tower spire', m.roof, [0, 1 + towerH + 0.5 + spireH / 2, towerZ], [towerW + 0.4, spireH, towerW + 0.4], 'Tower'));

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
  const baySpacing = Math.max(4, Math.round(L / 4));
  const out = [];

  // Foundation & hall
  out.push(box('Chapel plinth', m.trim, [0, 0.5, 0], [W + 2, 1, L + 2], 'Foundation'));
  out.push(box('Chapel walls', m.infill, [0, 1 + H / 2, 0], [W, H, L], 'Walls'));
  out.push(box('Entrance porch walls', m.wall, [0, 1 + porchH / 2, porchZ], [porchW, porchH, porchD + 1], 'Porch'));

  // Hollow interiors
  out.push(carve('box', 'Chapel interior', [0, 1 + H / 2, 0], [W - 2 * t, H + 0.5, L - 2 * t], 'Walls'));
  out.push(carve('box', 'Porch interior', [0, 1 + porchH / 2, porchZ - 0.5], [porchW - 2, porchH + 0.5, porchD + 2], 'Porch'));

  // Multi-layer exterior wall volume & recessed stained-glass lancets
  out.push(wallVolume('Chapel wall volume & lancets', [0, 1, 0], {
    span: W, length: L, wallHeight: H,
    stories: 1, baySpacing, recessDepth: 2, windowStyle: 'lancet',
    sides: { front: true, back: true, left: true, right: true },
    skipCenterFront: true, skipCenterBack: true, gargoyles: H >= 8, paletteId: palId,
  }, 'Exterior Detail'));

  // Deeply recessed pointed gable entrance portal + circular rose oculus (front & altar)
  out.push(gothicPortal('Chapel pointed gable portal', [0, 1, porchZ + porchD / 2], '+z', {
    portalStyle: 'pointed_gable', portalWidth: 3, portalHeight: Math.max(4, Math.min(5, porchH)), paletteId: palId,
  }, 'Openings'));
  const oculusD = odd(Math.min(7, Math.max(5, W - 4)), 5);
  out.push(roseWindow('Front gable rose oculus', [0, 1 + H + Math.round(R * 0.24), L / 2], '+z', oculusD, palId, 'Openings'));
  out.push(roseWindow('Altar stained-glass rose', [0, 1 + Math.round(H * 0.56), -L / 2], '-z', oculusD, palId, 'Openings'));

  // Steep lancet gothic roof (exterior tiles + interior dark wood lining) + porch gothic roof
  out.push(gothicRoof('Chapel steep gothic roof', m.roof, [0, 1 + H + R / 2, 0], [W + 2, R, L + 2], 'Roof',
    { params: { point: 1.4, flatten: 0.1, thickness: 2, join: true, innerMat: m.wood } }));
  out.push(gothicRoof('Porch gothic roof', m.roof, [0, 1 + porchH + porchR / 2, porchZ], [porchW + 1.5, porchR, porchD + 2], 'Roof',
    { params: { point: 1.3, thickness: 1, join: true } }));

  // Interior timber & fence king-post trusses, stone arch ribs, lanterns + exterior stepped buttresses & gable crockets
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

// ---------------------------------------------------------------- Procedural Multi-Shape Gothic Manor Generator
// Generates cohesive Gothic manors across 5 architectural floorplans (L-shape, U-courtyard, H-grand, T-wing, Asymmetric)
// with deterministic seeded variations in turrets, bell towers, portals, rose windows, dormers, bay windows & chimneys.
function buildProceduralGothicManor(sz, m, palId = 'dark-gothic', opts = {}) {
  const seed = Math.max(1, Math.round(Number(opts.seed) || 1042));
  const rng = mulberry32(seed);
  const pick = (arr) => arr[Math.floor(rng() * arr.length)];
  const rRange = (lo, hi) => lo + rng() * (hi - lo);

  const validPlans = ['l-shape', 'u-courtyard', 'h-grand', 't-wing', 'asymmetric'];
  const requestedPlan = opts.plan || 'random';
  const plan = validPlans.includes(requestedPlan) ? requestedPlan : pick(validPlans);
  const mirror = rng() < 0.5 ? 1 : -1;

  const W = odd(sz.width, 9);
  const L = odd(sz.length, 15);
  const H = Math.max(7, Math.round(sz.wallHeight));
  const R = Math.max(6, Math.round(sz.roofRise));
  const t = 1.5;

  const roofPoint = Math.round(rRange(1.18, 1.42) * 20) / 20;
  const roofFlatten = Math.round(rRange(0.06, 0.18) * 20) / 20;
  const portalStyle = rng() < 0.65 ? 'manor_porch' : 'pointed_gable';
  const stories = H >= 9 ? 2 : 1;
  const baySpacing = Math.max(4, Math.min(6, Math.round(W * 0.42)));
  const useGargoyles = H >= 9 && rng() < 0.65;
  const useRose = rng() < 0.82;
  const turretStyle = rng() < 0.55 ? 'round' : 'square';

  const out = [];
  const features = [];

  // Modular wing builder (axis 'z' = ridge along Z; axis 'x' = ridge along X)
  const addWing = ({
    name, cx, cz, span, length, wingH = H, wingR = R, axis = 'z',
    mat = m.wall, gableEnds = 'both', buttresses = 'stepped',
    sides = null, skipCenter = {}, lanterns = true,
  }) => {
    const rotY = axis === 'x' ? 90 : 0;
    const boxW = axis === 'x' ? length : span;
    const boxD = axis === 'x' ? span : length;

    out.push(box(`${name} plinth`, m.trim, [cx, 0.5, cz], [boxW + 1.5, 1, boxD + 1.5], 'Foundation'));
    out.push(box(`${name} walls`, mat, [cx, 1 + wingH / 2, cz], [boxW, wingH, boxD], 'Walls'));
    out.push(carve('box', `${name} interior`, [cx, 1 + wingH / 2, cz], [Math.max(3, boxW - 2 * t), wingH + 0.5, Math.max(3, boxD - 2 * t)], 'Walls'));

    if (wingH >= 8) {
      const midY = 1 + Math.round(wingH * 0.5);
      out.push(box(`${name} upper deck`, m.wood, [cx, midY, cz], [Math.max(2.5, boxW - 2 * t), 1, Math.max(2.5, boxD - 2 * t)], 'Interior'));
    }

    // Multi-layer exterior wall relief: stepped plinth, corner quoins, pilasters, stringcourses & recessed stained-glass lancets
    out.push(wallVolume(`${name} wall volume`, [cx, 1, cz], {
      span: boxW, length: boxD, wallHeight: wingH,
      stories: wingH >= 9 ? 2 : 1, baySpacing, recessDepth: 2, windowStyle: 'lancet',
      sides: sides || { front: true, back: true, left: true, right: true },
      gargoyles: useGargoyles && wingH >= 8, paletteId: palId,
      ...skipCenter,
    }, 'Exterior Detail'));

    // Steep dual-layer Gothic roof (dark tiles exterior + contrasting dark wood ceiling inside)
    out.push(gothicRoof(`${name} gothic roof`, m.roof, [cx, 1 + wingH + wingR / 2, cz], [span + 2, wingR, length + 2], 'Roof', {
      rotation: [0, rotY, 0],
      params: { point: roofPoint, flatten: roofFlatten, thickness: 2, join: true, innerMat: m.wood },
    }));

    // Interior attic timber & fence trusses + exterior bargeboards with crockets, ridge cresting & buttresses
    out.push(gothicFrame(`${name} trusses & trim`, [cx, 1, cz], {
      span: span + 2, rise: wingR, length: length + 2, wallHeight: wingH, wallSpan: span,
      thickness: 2, point: roofPoint, flatten: roofFlatten, baySpacing, paletteId: palId,
      interiorBeams: true, interiorRibs: false, exteriorTrim: true, gableEnds,
      buttresses, lanterns,
    }, 'Gothic Framing', { rotation: [0, rotY, 0] }));
  };

  const addRoundTurret = (name, x, z, diam, height, spireH) => {
    out.push(tube(name, m.wall, [x, 1 + height / 2, z], [diam, height, diam], 1.2, 'Towers'));
    out.push(cyl(`${name} cornice`, m.trim, [x, 1 + height, z], [diam + 1, 1.2, diam + 1], 'Towers'));
    out.push(cone(`${name} spire`, m.roof, [x, 1 + height + 0.6 + spireH / 2, z], [diam + 1.2, spireH, diam + 1.2], 'Towers'));
  };

  const addSquareTower = (name, x, z, width, height, spireH) => {
    const tw = odd(Math.max(5, width), 5);
    out.push(box(name, m.wall, [x, 1 + height / 2, z], [tw, height, tw], 'Towers'));
    out.push(carve('box', `${name} hollow`, [x, 1 + height / 2, z], [tw - 2.5, height - 2, tw - 2.5], 'Towers'));
    out.push(towerDetails(`${name} details`, [x, 1, z], { span: tw, wallHeight: height, paletteId: palId }, 'Towers'));
    out.push(pyr(`${name} spire`, m.roof, [x, 1 + height + 0.5 + spireH / 2, z], [tw + 0.5, spireH, tw + 0.5], 'Towers'));
  };

  const addDormer = (name, x, wallTopY, z, dormW, dormR, depth, rotY) => {
    out.push(gothicRoof(name, m.roof, [x, wallTopY + dormR / 2 + 0.5, z], [dormW, dormR, depth], 'Details', {
      rotation: [0, rotY, 0], params: { point: 1.32, thickness: 1, join: true },
    }));
  };

  const addChimney = (name, x, z, height) => {
    out.push(box(name, m.trim, [x, 1 + height / 2, z], [2, height, 2], 'Details'));
    out.push(box(`${name} cap`, m.wall, [x, 1 + height + 0.5, z], [2.6, 1, 2.6], 'Details'));
  };

  const addBayWindow = (name, x, z, bw, bh, bd) => {
    out.push(box(`${name} base`, m.trim, [x, 0.5, z], [bw + 1, 1, bd + 1], 'Details'));
    out.push(box(`${name} walls`, m.infill, [x, 1 + bh / 2, z], [bw, bh, bd], 'Details'));
    out.push(carve('box', `${name} interior`, [x, 1 + bh / 2, z], [Math.max(2, bw - 2), bh, Math.max(2, bd - 2)], 'Details'));
    out.push(wallVolume(`${name} lancets`, [x, 1, z], {
      span: bw, length: bd, wallHeight: bh, stories: 1, baySpacing: 4, recessDepth: 1, windowStyle: 'lancet',
      sides: { front: true, back: true, left: true, right: true }, paletteId: palId,
    }, 'Exterior Detail'));
    out.push(pyr(`${name} roof`, m.roof, [x, 1 + bh + 1.5, z], [bw + 1, 3, bd + 1], 'Details'));
  };

  const doorH = Math.max(4, Math.min(5, Math.round(H * 0.48)));
  const turretD = odd(Math.max(5, Math.round(W * 0.4)), 5);
  const turretH = Math.round(H + R * rRange(0.45, 0.65));
  const turretSpireH = Math.round(R * rRange(0.9, 1.15));

  if (plan === 'l-shape') {
    // Classic L-Shape Gothic Revival Manor (left or right mirrored)
    const wingW = odd(Math.max(7, Math.round(W * rRange(0.76, 0.88))), 7);
    const wingLen = Math.max(7, Math.round(L * rRange(0.45, 0.58)));
    const wingX = mirror * (W / 2 + wingLen / 2 - 1);
    const wingZ = -L / 2 + wingW / 2 + 1;

    addWing({
      name: 'Main wing', cx: 0, cz: 0, span: W, length: L, axis: 'z', mat: m.wall,
      gableEnds: 'both', buttresses: 'stepped', skipCenter: { skipCenterFront: true },
    });
    addWing({
      name: 'Cross wing', cx: wingX, cz: wingZ, span: wingW, length: wingLen + 2, axis: 'x', mat: m.infill,
      gableEnds: mirror > 0 ? 'front' : 'back', buttresses: 'none',
      sides: { front: true, back: true, left: mirror < 0, right: mirror > 0 },
      lanterns: false,
    });
    // Open interior doorway connecting main wing into cross wing
    out.push(carve('box', 'Wing connecting passage', [mirror * (W / 2), 1 + H / 2, wingZ], [4, H - 1, wingW - 3], 'Walls'));

    // Entrance portal on main front (+Z)
    out.push(gothicPortal('Manor front portal', [0, 1, L / 2], '+z', {
      portalStyle, portalWidth: 3, portalHeight: doorH, paletteId: palId,
    }, 'Openings'));

    // Circular rose window on main gable or cross gable
    if (useRose) {
      const rDiam = odd(Math.min(7, Math.max(5, W - 4)), 5);
      out.push(roseWindow('Main gable rose window', [0, 1 + H + Math.round(R * 0.28), L / 2], '+z', rDiam, palId, 'Openings'));
      features.push('Rose window');
    }

    // Inner elbow turret (round stair turret or square clock tower)
    const tx = mirror * (W / 2 + 0.5), tz = wingZ + wingW / 2 + 0.5;
    if (turretStyle === 'square' && W >= 11) {
      addSquareTower('Corner clock tower', tx, tz, Math.max(5, turretD), turretH + 2, turretSpireH);
      features.push('Clock tower');
    } else {
      addRoundTurret('Corner stair turret', tx, tz, turretD, turretH, turretSpireH);
      features.push('Stair turret');
    }

    // Dormer on main roof opposite the wing + tall chimney
    const dormW = odd(Math.max(3, Math.round(L * 0.2)), 3);
    addDormer('Roof dormer', -mirror * (W * 0.28), 1 + H, 1, dormW, Math.max(3, Math.round(R * 0.5)), W * 0.6, 90);
    addChimney('Stone chimney', -mirror * (W / 2 - 0.5), -L / 2 + 2, H + R + 4);
    features.push(portalStyle === 'manor_porch' ? 'Portico porch' : 'Pointed gable portal');
    features.push('1 dormer');
  } else if (plan === 'u-courtyard') {
    // Formal symmetrical U-Courtyard Manor with wide central Great Hall & twin forward wings!
    const hallSpan = odd(Math.max(7, Math.round(W * 0.68)), 7);
    const hallLen = odd(Math.max(15, Math.round(W * 1.45)), 15);
    const wingSpan = odd(Math.max(7, Math.round(W * 0.58)), 7);
    const wingLen = odd(Math.max(9, Math.round(L * 0.62)), 9);
    const hallZ = -L * 0.22;
    const wingZ = hallZ + hallSpan / 2 + wingLen / 2 - 1.5;
    const wingOffX = hallLen / 2 - wingSpan / 2;

    addWing({
      name: 'Central great hall', cx: 0, cz: hallZ, span: hallSpan, length: hallLen, axis: 'x', mat: m.wall,
      gableEnds: 'both', buttresses: 'stepped', skipCenter: { skipCenterFront: true },
    });
    for (const s of [-1, 1]) {
      const lbl = s < 0 ? 'West' : 'East';
      addWing({
        name: `${lbl} courtyard wing`, cx: s * wingOffX, cz: wingZ, span: wingSpan, length: wingLen, axis: 'z', mat: m.infill,
        gableEnds: 'front', buttresses: 'none',
        sides: { front: true, back: false, left: true, right: true }, lanterns: false,
      });
      out.push(carve('box', `${lbl} wing junction`, [s * wingOffX, 1 + H / 2, hallZ + hallSpan / 2], [wingSpan - 3, H - 1, 4], 'Walls'));
    }

    // Courtyard main portal centered in the forecourt (+Z face of central hall)
    out.push(gothicPortal('Courtyard manor portal', [0, 1, hallZ + hallSpan / 2], '+z', {
      portalStyle, portalWidth: 3, portalHeight: doorH, paletteId: palId,
    }, 'Openings'));

    if (useRose) {
      const rDiam = odd(Math.min(7, Math.max(5, hallSpan - 2)), 5);
      out.push(roseWindow('Forecourt rose window', [0, 1 + Math.max(doorH + 2, Math.round(H * 0.72)), hallZ + hallSpan / 2], '+z', rDiam, palId, 'Openings'));
      features.push('Rose window');
    }

    // Twin turrets framing the forecourt OR a central clock tower behind the hall
    const twinTurrets = rng() < 0.72;
    if (twinTurrets) {
      const innerCorner = rng() < 0.5;
      const tx = innerCorner ? wingOffX - wingSpan / 2 - 0.5 : wingOffX + wingSpan / 2 + 0.2;
      const tz = innerCorner ? hallZ + hallSpan / 2 + 0.5 : wingZ + wingLen / 2 - 0.2;
      for (const s of [-1, 1]) {
        addRoundTurret(s < 0 ? 'West turret' : 'East turret', s * tx, tz, Math.max(5, turretD - 2), turretH, turretSpireH);
      }
      features.push('Twin turrets');
    } else {
      addSquareTower('Central clock tower', 0, hallZ - hallSpan / 2 + 0.5, Math.max(5, turretD), turretH + 3, turretSpireH + 2);
      features.push('Central bell tower');
    }

    // Symmetrical twin chimneys & front dormers
    for (const s of [-1, 1]) {
      addChimney(s < 0 ? 'West chimney' : 'East chimney', s * (hallLen / 2 - 1), hallZ - hallSpan / 2 + 1, H + R + 3);
      addDormer(s < 0 ? 'West dormer' : 'East dormer', s * (hallLen * 0.2), 1 + H, hallZ + hallSpan * 0.26, 3, Math.max(3, Math.round(R * 0.48)), hallSpan * 0.6, 0);
    }
    features.push(portalStyle === 'manor_porch' ? 'Forecourt porch' : 'Forecourt gable portal');
    features.push('2 dormers');
  } else if (plan === 'h-grand') {
    // Formal H-Plan Grand Manor: central bridging hall + two full-length parallel side wings!
    const bridgeSpan = odd(Math.max(7, Math.round(W * 0.64)), 7);
    const wingSpan = odd(Math.max(7, Math.round(W * 0.58)), 7);
    const bridgeLen = odd(Math.max(15, Math.round(W * 1.55)), 15);
    const wingOffX = bridgeLen / 2 - wingSpan / 2;

    addWing({
      name: 'Central great hall', cx: 0, cz: 0, span: bridgeSpan, length: bridgeLen, axis: 'x', mat: m.wall,
      gableEnds: 'none', buttresses: 'none',
      sides: { front: true, back: true, left: false, right: false },
      skipCenter: { skipCenterFront: true },
    });
    for (const s of [-1, 1]) {
      const lbl = s < 0 ? 'West' : 'East';
      addWing({
        name: `${lbl} grand wing`, cx: s * wingOffX, cz: 0, span: wingSpan, length: L, axis: 'z', mat: m.infill,
        gableEnds: 'both', buttresses: 'stepped',
        sides: { front: true, back: true, left: true, right: true }, lanterns: true,
      });
      out.push(carve('box', `${lbl} bridge opening`, [s * (wingOffX - wingSpan / 2), 1 + H / 2, 0], [4, H - 1, bridgeSpan - 3], 'Walls'));
    }

    // Grand entrance portal on front court + optional rear garden portal
    out.push(gothicPortal('Grand hall front portal', [0, 1, bridgeSpan / 2], '+z', {
      portalStyle, portalWidth: 3, portalHeight: doorH, paletteId: palId,
    }, 'Openings'));

    if (useRose) {
      const rDiam = odd(Math.min(7, Math.max(5, wingSpan - 2)), 5);
      for (const s of [-1, 1]) {
        out.push(roseWindow(s < 0 ? 'West gable rose' : 'East gable rose', [s * wingOffX, 1 + H + Math.round(R * 0.25), L / 2], '+z', rDiam, palId, 'Openings'));
      }
      features.push('Twin gable roses');
    }

    // 2 or 4 corner stair turrets
    const fourTurrets = rng() < 0.45;
    const zSides = fourTurrets ? [-1, 1] : [1];
    for (const sx of [-1, 1]) {
      for (const szS of zSides) {
        addRoundTurret('Estate corner turret', sx * (wingOffX + wingSpan / 2 + 0.2), szS * (L / 2 - 0.5),
          Math.max(5, turretD - 2), turretH, turretSpireH);
      }
    }
    features.push(fourTurrets ? '4 corner turrets' : '2 front turrets');
    for (const s of [-1, 1]) {
      addChimney(s < 0 ? 'West stack' : 'East stack', s * (wingOffX + wingSpan / 2 - 1), 0, H + R + 4);
    }
    features.push(portalStyle === 'manor_porch' ? 'Arrival portico' : 'Pointed portal');
  } else if (plan === 't-wing') {
    // T-Shape Cross-Hall Manor: prominent wide front facade block + deep central rear hall!
    const frontSpan = odd(Math.max(7, Math.round(W * 0.68)), 7);
    const frontLen = odd(Math.max(15, Math.round(W * 1.48)), 15);
    const rearSpan = odd(Math.max(7, Math.round(W * 0.72)), 7);
    const rearLen = odd(Math.max(9, Math.round(L * 0.64)), 9);
    const frontZ = L * 0.22;
    const rearZ = frontZ - frontSpan / 2 - rearLen / 2 + 1.5;

    addWing({
      name: 'Front cross-hall', cx: 0, cz: frontZ, span: frontSpan, length: frontLen, axis: 'x', mat: m.wall,
      gableEnds: 'both', buttresses: 'stepped', skipCenter: { skipCenterFront: true },
    });
    addWing({
      name: 'Rear garden wing', cx: 0, cz: rearZ, span: rearSpan, length: rearLen, axis: 'z', mat: m.infill,
      gableEnds: 'back', buttresses: 'stepped',
      sides: { front: false, back: true, left: true, right: true },
      skipCenter: { skipCenterBack: true }, lanterns: true,
    });
    out.push(carve('box', 'T-junction passage', [0, 1 + H / 2, frontZ - frontSpan / 2], [rearSpan - 3, H - 1, 4], 'Walls'));

    // Central front portal + rose window on rear garden gable
    out.push(gothicPortal('Front T-hall portal', [0, 1, frontZ + frontSpan / 2], '+z', {
      portalStyle, portalWidth: 3, portalHeight: doorH, paletteId: palId,
    }, 'Openings'));
    if (useRose) {
      const rDiam = odd(Math.min(7, Math.max(5, rearSpan - 2)), 5);
      out.push(roseWindow('Garden gable rose', [0, 1 + H + Math.round(R * 0.25), rearZ - rearLen / 2], '-z', rDiam, palId, 'Openings'));
      features.push('Garden rose window');
    }

    // Flanking twin turrets at the T-junction OR single offset clock tower
    if (rng() < 0.55) {
      for (const s of [-1, 1]) {
        addRoundTurret(s < 0 ? 'Left junction turret' : 'Right junction turret',
          s * (rearSpan / 2 + 0.5), frontZ - frontSpan / 2 - 0.5, Math.max(5, turretD - 2), turretH, turretSpireH);
      }
      features.push('Flanking turrets');
    } else {
      addSquareTower('Junction bell tower', mirror * (rearSpan / 2 + 0.8), frontZ - frontSpan / 2 - 0.8,
        Math.max(5, turretD), turretH + 3, turretSpireH + 1);
      features.push('Bell tower');
    }

    // Front gable dormers + chimney
    for (const s of [-1, 1]) {
      addDormer(s < 0 ? 'Left front dormer' : 'Right front dormer', s * (frontLen * 0.27), 1 + H, frontZ + frontSpan * 0.28,
        3, Math.max(3, Math.round(R * 0.5)), frontSpan * 0.6, 0);
    }
    addChimney('Rear hall chimney', mirror * (rearSpan / 2 - 0.5), rearZ - rearLen / 2 + 2, H + R + 4);
    features.push(portalStyle === 'manor_porch' ? 'Portico porch' : 'Pointed gable portal');
    features.push('2 front dormers');
  } else {
    // 'asymmetric': Rambling Victorian-Gothic Estate with staggered wing heights, soaring clock tower, bay window & annex!
    const sideSpan = odd(Math.max(7, Math.round(W * rRange(0.68, 0.82))), 7);
    const sideLen = odd(Math.max(9, Math.round(L * rRange(0.48, 0.62))), 9);
    const sideH = Math.max(7, H - Math.round(rRange(1, 2)));
    const sideR = Math.max(5, R - 1);
    const sideX = mirror * (W / 2 + sideLen / 2 - 1);
    const sideZ = Math.round(rRange(-L * 0.18, L * 0.12));

    addWing({
      name: 'Main manor hall', cx: 0, cz: 0, span: W, length: L, wingH: H, wingR: R, axis: 'z', mat: m.wall,
      gableEnds: 'both', buttresses: 'stepped', skipCenter: { skipCenterFront: true },
    });
    addWing({
      name: 'Drawing room wing', cx: sideX, cz: sideZ, span: sideSpan, length: sideLen + 2, wingH: sideH, wingR: sideR, axis: 'x', mat: m.infill,
      gableEnds: mirror > 0 ? 'front' : 'back', buttresses: 'none',
      sides: { front: true, back: true, left: mirror < 0, right: mirror > 0 }, lanterns: false,
    });
    out.push(carve('box', 'Main-to-drawing passage', [mirror * (W / 2), 1 + sideH / 2, sideZ], [4, sideH - 1, sideSpan - 3], 'Walls'));

    // Optional third offset library / study annex on the opposite rear corner!
    const hasAnnex = rng() < 0.78;
    if (hasAnnex) {
      const anW = odd(Math.max(5, Math.round(W * 0.56)), 5);
      const anL = odd(Math.max(7, Math.round(L * 0.4)), 7);
      const anH = Math.max(6, H - 2);
      const anR = Math.max(5, Math.round(R * 0.75));
      const anX = -mirror * (W / 2 + anW / 2 - 1.5);
      const anZ = -L * 0.24;
      addWing({
        name: 'Library annex', cx: anX, cz: anZ, span: anW, length: anL, wingH: anH, wingR: anR, axis: 'z', mat: m.infill,
        gableEnds: 'both', buttresses: 'none',
        sides: { front: true, back: true, left: mirror > 0, right: mirror < 0 }, lanterns: false,
      });
      out.push(carve('box', 'Library passage', [-mirror * (W / 2), 1 + anH / 2, anZ], [4, anH - 1, anL - 3], 'Walls'));
      features.push('Library annex');
    }

    // Soaring square Gothic clock/bell tower with corner pinnacles + secondary slender round stair turret!
    const bellW = odd(Math.max(5, Math.round(W * 0.44)), 5);
    const bellH = Math.round(H + R * 0.72 + 2);
    const bellX = mirror * (W / 2 + 0.5);
    const bellZ = sideZ + sideSpan / 2 + 0.5;
    addSquareTower('Estate clock tower', bellX, bellZ, bellW, bellH, Math.round(R * 1.15));
    addRoundTurret('Rear stair turret', -mirror * (W / 2 + 0.3), L / 2 - 1, Math.max(5, bellW - 2), turretH - 1, Math.round(R * 0.85));
    features.push('Clock tower & stair turret');

    // Projecting Gothic portico porch + circular rose window
    out.push(gothicPortal('Estate main portal', [0, 1, L / 2], '+z', {
      portalStyle, portalWidth: 3, portalHeight: doorH, paletteId: palId,
    }, 'Openings'));
    if (useRose) {
      const rDiam = odd(Math.min(7, Math.max(5, W - 4)), 5);
      out.push(roseWindow('Estate gable rose', [0, 1 + H + Math.round(R * 0.28), L / 2], '+z', rDiam, palId, 'Openings'));
      features.push('Rose window');
    }

    // Projecting Gothic bay window on the drawing room gable end!
    const bayX = sideX + mirror * (sideLen / 2 + 2);
    addBayWindow('Conservatory bay', bayX, sideZ, 5, Math.max(4, sideH - 2), 5);
    features.push('Bay window');

    // Staggered roof dormers & dual chimneys
    addDormer('Main roof dormer', -mirror * (W * 0.28), 1 + H, 2, 3, Math.max(3, Math.round(R * 0.48)), W * 0.6, 90);
    addDormer('Wing dormer', sideX, 1 + sideH, sideZ + sideSpan * 0.28, 3, Math.max(3, Math.round(sideR * 0.48)), sideSpan * 0.6, 0);
    addChimney('Great chimney', -mirror * (W / 2 - 0.5), -L / 2 + 2, H + R + 5);
    addChimney('Drawing room chimney', sideX + mirror * (sideLen * 0.25), sideZ - sideSpan / 2 + 1, sideH + sideR + 4);
    features.push(portalStyle === 'manor_porch' ? 'Portico porch' : 'Pointed portal');
  }

  const planMeta = MANOR_PLANS.find((p) => p.id === plan) || MANOR_PLANS[1];
  return {
    shapes: out,
    meta: { plan, planLabel: planMeta.title, seed, features },
  };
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
  const uW = Math.round(W + 2), uL = Math.round(L + 2);
  out.push(box('Timber overhang beam', m.wood, [0, 1 + h1, 0], [uW + 0.5, 1, uL + 0.5], 'Upper floor'));
  out.push(box('Upper floor walls', m.infill, [0, 1 + h1 + h2 / 2, 0], [uW, h2, uL], 'Upper floor'));
  out.push(carve('box', 'Upper interior', [0, 1 + h1 + h2 / 2, 0], [uW - 2 * t, h2 + 0.5, uL - 2 * t], 'Upper floor'));

  // Multi-layer exterior wall volume on both stories (recessed lancets, quoins, pilasters & corbels)
  out.push(wallVolume('Ground floor relief', [0, 1, 0], {
    span: W, length: L, wallHeight: h1, stories: 1, baySpacing: 4, recessDepth: 1,
    windowStyle: 'lancet', sides: { front: true, back: true, left: true, right: true },
    skipCenterFront: true, paletteId: palId,
  }, 'Exterior Detail'));
  out.push(wallVolume('Upper floor relief', [0, 1 + h1, 0], {
    span: uW, length: uL, wallHeight: h2, stories: 1, baySpacing: 4, recessDepth: 1,
    plinth: false, windowStyle: 'lancet', sides: { front: true, back: true, left: true, right: true },
    paletteId: palId,
  }, 'Exterior Detail'));

  // Pointed street gable portal
  out.push(gothicPortal('Street gothic portal', [0, 1, L / 2], '+z', {
    portalStyle: 'pointed_gable', portalWidth: 3, portalHeight: Math.max(4, Math.min(4, h1)), paletteId: palId,
  }, 'Openings'));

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

  // Front-left corner bay spirelet + back-right chimney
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

  // 1. Curtain walls perimeter (hollow courtyard) + block-exact machicolations, pilasters & arrow slits!
  out.push(box('Curtain walls', m.wall, [0, H / 2, 0], [W, H, L], 'Curtain Walls'));
  out.push(carve('box', 'Courtyard open space', [0, H / 2 + 0.5, 0], [W - 2 * wallT, H + 1, L - 2 * wallT], 'Curtain Walls'));
  out.push(wallVolume('Curtain wall machicolations & arrow slits', [0, 0, 0], {
    span: W, length: L, wallHeight: H, stories: 1, baySpacing: 6, recessDepth: 2,
    windowStyle: 'arrow_slit', machicolations: true, gargoyles: true,
    skipCenterFront: true, paletteId: palId,
  }, 'Curtain Walls'));

  // 2. Twin-towered Gothic Gatehouse with iron-bar portcullis & murder-hole brow on front (+Z) wall
  const gateW = Math.max(3, odd(W * 0.16, 3));
  const gateH = Math.max(5, Math.round(H * 0.68));
  const gtW = Math.max(5, odd(towerD * 0.72, 5));
  const gtH = H + 4;
  out.push(box('Gatehouse bridge', m.trim, [0, (H + 2) / 2, L / 2], [gateW + gtW * 2, H + 2, wallT + 2.5], 'Gatehouse'));
  out.push(carve('vault', 'Gatehouse inner passage', [0, gateH / 2, L / 2 - 1], [gateW, gateH, wallT + 2], 'Gatehouse'));
  out.push(gothicPortal('Gatehouse iron portcullis', [0, 0, L / 2 + (wallT + 2.5) / 2], '+z', {
    portalStyle: 'portcullis', portalWidth: gateW, portalHeight: gateH, paletteId: palId,
  }, 'Gatehouse'));
  for (const side of [-1, 1]) {
    const gx = side * (gateW / 2 + gtW / 2);
    out.push(box(side < 0 ? 'Left gate tower' : 'Right gate tower', m.wall, [gx, gtH / 2, L / 2 + 0.5], [gtW, gtH, gtW], 'Gatehouse'));
    out.push(towerDetails(side < 0 ? 'Left gate tower details' : 'Right gate tower details', [gx, 0, L / 2 + 0.5], {
      span: gtW, wallHeight: gtH, paletteId: palId,
    }, 'Gatehouse'));
    out.push(pyr(side < 0 ? 'Left gate spire' : 'Right gate spire', m.roof, [gx, gtH + 0.5 + (spireH * 0.55) / 2, L / 2 + 0.5], [gtW + 0.8, spireH * 0.55, gtW + 0.8], 'Gatehouse'));
  }

  // 3. Four Corner Cylindrical Spire Towers
  for (const sx of [-1, 1]) for (const szSide of [-1, 1]) {
    const cx = sx * (W / 2 - 0.5), cz = szSide * (L / 2 - 0.5);
    out.push(tube('Corner tower', m.wall, [cx, towerH / 2, cz], [towerD, towerH, towerD], 1.5, 'Towers'));
    out.push(cyl('Tower machicolation', m.trim, [cx, towerH, cz], [towerD + 1.2, 1.5, towerD + 1.2], 'Towers'));
    out.push(cone('Tower spire', m.roof, [cx, towerH + 0.75 + spireH / 2, cz], [towerD + 1.5, spireH, towerD + 1.5], 'Towers'));
  }

  // 4. Central Gothic Great Keep (back half of courtyard) with multi-layer wall volume, portal & rose window!
  const keepW = odd(Math.max(9, Math.round(W * 0.46)), 9);
  const keepD = odd(Math.max(9, Math.round(L * 0.4)), 9);
  const keepH = H + 7;
  const keepZ = -L * 0.14;
  out.push(box('Keep base plinth', m.trim, [0, 1, keepZ], [keepW + 2, 2, keepD + 2], 'Keep'));
  out.push(box('Great keep walls', m.infill, [0, keepH / 2, keepZ], [keepW, keepH, keepD], 'Keep'));
  out.push(carve('box', 'Keep interior hall', [0, 1 + keepH / 2, keepZ], [keepW - 3, keepH, keepD - 3], 'Keep'));
  out.push(wallVolume('Keep wall volume & lancets', [0, 1, keepZ], {
    span: keepW, length: keepD, wallHeight: keepH - 1, stories: 2, baySpacing: 5, recessDepth: 2,
    windowStyle: 'lancet', gargoyles: true, skipCenterFront: true, paletteId: palId,
  }, 'Keep'));
  out.push(gothicPortal('Keep entrance portal', [0, 2, keepZ + keepD / 2], '+z', {
    portalStyle: 'pointed_gable', portalWidth: 3, portalHeight: 5, paletteId: palId,
  }, 'Keep'));
  const keepRoseD = odd(Math.min(7, Math.max(5, keepW - 4)), 5);
  out.push(roseWindow('Keep great hall rose', [0, Math.round(keepH * 0.72), keepZ + keepD / 2], '+z', keepRoseD, palId, 'Keep'));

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

  // 2. Soaring central citadel keep + machicolations, pilasters, arrow slits & gargoyles!
  out.push(box('Citadel keep tower', m.wall, [0, baseH + (H - baseH) / 2, 0], [keepW, H - baseH, keepL], 'Keep'));
  out.push(carve('box', 'Citadel interior', [0, baseH + (H - baseH) / 2, 0], [keepW - 3.5, H - baseH + 1, keepL - 3.5], 'Keep'));
  out.push(wallVolume('Citadel keep wall volume & machicolations', [0, baseH, 0], {
    span: keepW, length: keepL, wallHeight: H - baseH, stories: 2, baySpacing: 5, recessDepth: 2,
    windowStyle: 'arrow_slit', machicolations: true, gargoyles: true,
    skipCenterFront: true, paletteId: palId,
  }, 'Keep'));

  // 3. Projecting Gothic Throne Hall Wing (+Z) with wall volume & recessed stained-glass lancets
  out.push(box('Throne hall walls', m.infill, [0, baseH + hallH / 2, hallZ], [hallW, hallH, hallL], 'Throne Hall'));
  out.push(carve('box', 'Throne hall interior', [0, baseH + hallH / 2, hallZ - 1], [hallW - 2.5, hallH + 0.5, hallL], 'Throne Hall'));
  out.push(wallVolume('Throne hall wall volume & lancets', [0, baseH, hallZ], {
    span: hallW, length: hallL, wallHeight: hallH, stories: 1, baySpacing: 4, recessDepth: 2,
    windowStyle: 'lancet', gargoyles: true,
    sides: { front: true, back: false, left: true, right: true },
    skipCenterFront: true, paletteId: palId,
  }, 'Throne Hall'));

  // 4. Fortified Iron-Bar Portcullis Gate + High Citadel Rose Window
  out.push(gothicPortal('Citadel portcullis gate', [0, baseH, hallZ + hallL / 2], '+z', {
    portalStyle: 'portcullis', portalWidth: Math.max(3, odd(hallW * 0.42, 3)),
    portalHeight: Math.max(4, Math.min(6, Math.round(hallH * 0.72))), paletteId: palId,
  }, 'Openings'));
  const keepRoseD = odd(Math.min(7, Math.max(5, keepW - 4)), 5);
  out.push(roseWindow('Citadel keep rose window', [0, baseH + Math.round((H - baseH) * 0.74), keepL / 2], '+z', keepRoseD, palId, 'Openings'));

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
    subtitle: 'Triple portal, rose windows, flying buttresses & twin spires',
    desc: 'Cruciform Gothic cathedral with a triple-arched west portal & triforium gallery, 3 circular stained-glass rose windows, multi-layer wall volume, flying buttresses, belfry louvres and a 90° crossing groin vault.',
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
    subtitle: 'Pinnacled bell tower, altar rose window & flying buttresses',
    desc: 'Tall central west bell tower with belfry louvres, corner pinnacles & pointed portal leading into a deeply textured nave with stained-glass lancets, flying buttresses and an eastern rose-window chancel.',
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
    subtitle: 'Steep lancet roof, rose oculus, gabled portal & flèche',
    desc: 'Survival-friendly dark stone chapel with recessed stained-glass lancets, pilasters, pointed gable entrance porch, front & altar circular rose windows, stepped buttresses and interior fence trusses.',
    defaults: { width: 11, length: 19, wallHeight: 8, roofRise: 10 },
    limits: { width: [7, 23], length: [13, 45], wallHeight: [6, 20], roofRise: [6, 24] },
    labels: { width: 'Chapel width', length: 'Chapel length', wallHeight: 'Wall height', roofRise: 'Roof arch rise' },
    build: buildGothicChapel,
  },
  {
    id: 'gothic-manor',
    style: 'gothic',
    category: 'house',
    name: 'Gothic Manor Generator',
    subtitle: 'Randomizable L, U, H, T & Asymmetric Gothic manors',
    desc: 'Procedural Gothic manor generator across 5 classic estate floorplans (L-Shape, U-Courtyard, H-Grand, T-Wing & Asymmetric) — shuffle endless unique manors with wall volume, portico porches, rose windows, turrets & dormers.',
    defaults: { width: 13, length: 21, wallHeight: 9, roofRise: 9 },
    limits: { width: [9, 25], length: [15, 45], wallHeight: [7, 20], roofRise: [6, 22] },
    labels: { width: 'Main wing width', length: 'Main wing length', wallHeight: 'Wall height', roofRise: 'Roof arch rise' },
    randomizable: true,
    defaultSeed: 1042,
    defaultPlan: 'l-shape',
    build: (sz, m, palId, opts) => buildProceduralGothicManor(sz, m, palId, {
      seed: opts?.seed ?? 1042,
      plan: opts?.plan ?? 'l-shape',
    }),
  },
  {
    id: 'gothic-courtyard-manor',
    style: 'gothic',
    category: 'house',
    name: 'Grand U-Courtyard Manor',
    subtitle: 'Formal 3-wing forecourt · twin turrets, portico & rose window',
    desc: 'Stately symmetrical U-shaped Gothic manor framing a formal arrival forecourt, with twin stair turrets, projecting portico porch, circular rose window, recessed stained-glass lancets & dual chimneys.',
    defaults: { width: 15, length: 23, wallHeight: 10, roofRise: 9 },
    limits: { width: [11, 27], length: [17, 45], wallHeight: [7, 20], roofRise: [6, 22] },
    labels: { width: 'Wing scale width', length: 'Estate depth', wallHeight: 'Wall height', roofRise: 'Roof arch rise' },
    build: (sz, m, palId) => buildProceduralGothicManor(sz, m, palId, { seed: 2027, plan: 'u-courtyard' }),
  },
  {
    id: 'gothic-victorian-estate',
    style: 'gothic',
    category: 'house',
    name: 'Asymmetric Gothic Estate',
    subtitle: 'Rambling multi-wing manor · clock tower, bay window & annex',
    desc: 'Dramatic Victorian-Gothic manor with staggered roof heights, a soaring pinnacled clock tower, stair turret, projecting conservatory bay window, library annex, rose window and twin chimneys.',
    defaults: { width: 15, length: 23, wallHeight: 10, roofRise: 10 },
    limits: { width: [11, 27], length: [17, 45], wallHeight: [8, 20], roofRise: [6, 22] },
    labels: { width: 'Main wing width', length: 'Estate depth', wallHeight: 'Wall height', roofRise: 'Roof arch rise' },
    build: (sz, m, palId) => buildProceduralGothicManor(sz, m, palId, { seed: 7741, plan: 'asymmetric' }),
  },
  {
    id: 'gothic-townhouse',
    style: 'gothic',
    category: 'house',
    name: 'Gothic Townhouse',
    subtitle: 'Tall narrow street house · jettied upper floor & gable portal',
    desc: 'Compact medieval Gothic townhouse with a dark stone ground floor, recessed lancet windows, pointed gable entrance, overhanging upper story, steep pointed roof with dormer, corner spirelet and chimney.',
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
    subtitle: 'Machicolated walls, iron portcullis gatehouse & vaulted keep',
    desc: 'Full fortified Gothic castle with overhanging machicolations & arrow slits, four corner cylindrical spire towers, a twin-towered iron-bar portcullis gatehouse and a central rose-windowed vaulted keep.',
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
    subtitle: 'Machicolated dark fortress · portcullis throne wing & 4 turrets',
    desc: 'Monumental vertical citadel rising from a battered stone terrace with four flanking spire turrets, machicolated keep walls, high rose window, and a projecting iron-portcullis throne wing.',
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

export function buildLayout(layoutId, sizeOver = {}, paletteId = null, opts = {}) {
  const layout = getLayout(layoutId);
  const style = getStyle(layout.style);
  const palette = getPalette(layout.style, paletteId || style.defaultPalette);
  const size = {};
  for (const k of ['width', 'length', 'wallHeight', 'roofRise']) {
    const [lo, hi] = layout.limits[k];
    size[k] = clamp(sizeOver[k] ?? layout.defaults[k], lo, hi);
  }
  const built = layout.build(size, palette.mats, palette.id, opts);
  const shapes = Array.isArray(built) ? built : built.shapes;
  const meta = Array.isArray(built) ? null : (built.meta || null);
  const bounds = estimateBounds(shapes);
  return { layout, style, palette, size, shapes, bounds, meta };
}
