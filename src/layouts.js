// Parametric architectural layouts grouped by style.
// Pure JS (no Three.js dependency) so layouts can be tested in Node and previewed in 2D canvases.
import { defaultGothicFrame, gothicFrameSize } from './gothicDetails.js';
import { WALL_PLANS, fortifiedWallSpec, wallHeightTier } from './fortifiedWalls.js';
import { EAST_ASIAN_PALETTES } from './eastAsianDetails.js';
import { EAST_ASIAN_LAYOUTS, EA_ESTATE_PLANS, EA_FUSION_PLANS } from './eastAsianLayouts.js';
export { WALL_PLANS, EAST_ASIAN_PALETTES, EA_ESTATE_PLANS, EA_FUSION_PLANS };

export const GOTHIC_PALETTES = [
  {
    id: 'dark-gothic',
    name: 'Dark Gothic Stone',
    preferred: true,
    desc: 'Blackstone & cobbled deepslate base fading through deepslate bricks & tuff into stone brick highlights, dark slate roofs & dark oak',
    mats: {
      wall: 'deepslate_bricks',
      infill: 'tuff_bricks',
      trim: 'polished_blackstone_bricks',
      roof: 'deepslate_tiles',
      wood: 'dark_oak',
    },
  },
  {
    id: 'classic-cathedral',
    name: 'Grand Limestone Cathedral',
    desc: 'Mossy tuff base climbing through cracked stone bricks & andesite into bright polished andesite & calcite, dark deepslate roofs',
    mats: {
      wall: 'stone_bricks',
      infill: 'andesite',
      trim: 'cobbled_deepslate',
      roof: 'deepslate_tiles',
      wood: 'spruce',
    },
  },
  {
    id: 'arcane-weathered',
    name: 'Weathered Moss & Patina',
    desc: 'Mossy cobble & cobbled deepslate fading into tuff bricks & aged stone with oxidized copper & dark prismarine roofs',
    mats: {
      wall: 'cobbled_deepslate',
      infill: 'polished_tuff',
      trim: 'polished_deepslate',
      roof: 'dark_prismarine',
      wood: 'spruce',
    },
  },
  {
    id: 'blackstone-blood',
    name: 'Obsidian & Crimson Citadel',
    desc: 'Blackstone & smooth basalt base blending through cracked blackstone & deepslate bricks under crimson nether brick roofs',
    mats: {
      wall: 'polished_blackstone_bricks',
      infill: 'deepslate_bricks',
      trim: 'blackstone',
      roof: 'red_nether_bricks',
      wood: 'nether_bricks',
    },
  },
  {
    id: 'pale-limestone',
    name: 'Ivory Calcite & Sandstone',
    desc: 'Monumental stone & diorite rising into glowing ivory calcite walls with polished andesite trim & verdigris copper roofs',
    mats: {
      wall: 'calcite',
      infill: 'smooth_sandstone',
      trim: 'polished_andesite',
      roof: 'weathered_cut_copper',
      wood: 'spruce',
    },
  },
  {
    id: 'warm-abbey',
    name: 'Warm Brick & Granite Abbey',
    desc: 'Backsteingotik red brick, granite & mud brick walls grounded on deepslate plinths with crisp stone brick trim & slate roofs',
    mats: {
      wall: 'bricks',
      infill: 'mud_bricks',
      trim: 'stone_bricks',
      roof: 'deepslate_tiles',
      wood: 'dark_oak',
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
      { id: 'wall', label: 'Fortified Walls' },
      { id: 'fusion', label: 'Fusions & Hybrids' },
      { id: 'church', label: 'Churches' },
      { id: 'house', label: 'Houses' },
      { id: 'castle', label: 'Castles' },
      { id: 'inn', label: 'Inns & Taprooms' },
      { id: 'observatory', label: 'Astrology & Towers' },
      { id: 'guild', label: 'Guilds & Civic' },
    ],
  },
  {
    id: 'japanese',
    name: 'Japanese',
    icon: '⛩',
    tagline: 'Sweeping curved eaves, tiered pagodas, ishigaki castle walls, engawa verandas & torii gates',
    defaultPalette: 'kyoto-crimson',
    palettes: EAST_ASIAN_PALETTES,
    categories: [
      { id: 'all', label: 'All' },
      { id: 'wall', label: 'Fortified Walls' },
      { id: 'fusion', label: 'Fusions & Hybrids' },
      { id: 'church', label: 'Temples & Shrines' },
      { id: 'house', label: 'Houses & Estates' },
      { id: 'castle', label: 'Castles & Keeps' },
      { id: 'inn', label: 'Inns & Teahouses' },
      { id: 'observatory', label: 'Astrology & Towers' },
      { id: 'guild', label: 'Guilds & Civic' },
    ],
  },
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

export const FUSION_PLANS = [
  { id: 'random',        label: '🎲 Any',       title: 'Random Gothic Fusion' },
  { id: 'citadel-abbey', label: '⚔⛪ Abbey',    title: 'Fortified Abbey-Citadel' },
  { id: 'manor-taproom', label: '🍺🏛 Taproom',  title: 'Gothic Manor Taproom & Inn' },
  { id: 'observatory',   label: '🔭📖 Astral',   title: 'Astral Scriptorium & Observatory' },
  { id: 'guild-clock',   label: '🕰🏛 Guild',    title: 'Gothic Guildhall & Clocktower' },
  { id: 'canal-gate',    label: '🌉🏰 Gate',     title: 'Fortified Canal Gatehouse' },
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

// Stepped stone approach staircase leading from y=0 up to an elevated plinth top (y=topY) on a +z/-z/+x/-x face
const addSteps = (out, name, mat, cx, zFace, topY, width, dir = '+z', group = 'Foundation') => {
  const h = Math.round(topY);
  if (h < 2) return;
  const w = Math.max(3, odd(width, 3));
  const sign = (dir === '-z' || dir === '-x') ? -1 : 1;
  const alongX = dir === '+x' || dir === '-x';
  for (let step = 1; step < h; step++) {
    const dist = h - step; // step=h-1 is closest to face (dist=1), step=1 is farthest (dist=h-1)
    const pos = alongX ? [cx + sign * (dist - 0.5), step / 2, zFace] : [cx, step / 2, zFace + sign * (dist - 0.5)];
    const scl = alongX ? [1.2, step, w] : [w, step, 1.2];
    out.push(box(`${name} step ${step}`, mat, pos, scl, group));
  }
};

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

const dome = (name, mat, pos, scale, thickness, group, extra = {}) => ({
  type: 'dome', name, mode: 'add', material: mat, visible: true,
  position: pos.map(rnd), rotation: [0, 0, 0], scale: scale.map(rnd),
  params: { thickness: thickness ?? 1.5, join: true }, repeat: { count: 1, axis: 'z', spacing: 6 }, group, ...extra,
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
  const aisleRoofH = 2.5;
  const transL = odd(W + 2 * aisleW + 6, W + 10);
  const transW = odd(Math.max(7, Math.round(W * 0.85)), 7);
  const transZ = Math.round(-L * 0.08);
  const towerW = Math.max(5, odd(W * 0.44, 5));
  const towerH = Math.round(H + R * 0.85);
  const spireH = Math.round(R * 1.15);
  const towerX = Math.max(W / 2 - t + towerW / 2 + 0.5, W / 2 + aisleW - towerW / 2 + 0.5);
  const westZ = L / 2;
  const eastZ = -L / 2;
  const apseR = Math.max(4, Math.round(W * 0.42));
  const baySpacing = Math.max(5, Math.round(W * 0.42));
  const transSkipZ = [transZ - transW / 2 - 0.5, transZ + transW / 2 + 0.5];
  const towerSkipZ = [westZ - towerW - 0.5, L];
  const out = [];

  // 1. Foundation plinths (nave, transept & east apse floor)
  out.push(box('Nave plinth', m.trim, [0, 0.5, 0], [W + 2 * aisleW + 2, 1, L + 2], 'Foundation'));
  out.push(box('Transept plinth', m.trim, [0, 0.5, transZ], [transL + 2, 1, transW + 2], 'Foundation'));
  out.push(cyl('Apse plinth', m.trim, [0, 0.5, eastZ], [W + 1, 1, apseR * 2 + 2], 'Foundation'));

  // 2. Main nave, side aisles, transept, east apse + split aisle roofs & hollow apse roof (solids -> cavities)
  out.push(box('Main nave walls', m.wall, [0, 1 + H / 2, 0], [W, H, L], 'Nave'));
  out.push(box('Side aisles', m.infill, [0, 1 + aisleH / 2, 0], [W + 2 * aisleW, aisleH, L - 2], 'Nave'));
  out.push(box('Transept hall', m.wall, [0, 1 + H / 2, transZ], [transL, H, transW], 'Transept'));
  out.push(tube('East apse wall', m.wall, [0, 1 + (H * 0.82) / 2, eastZ], [W - 1, H * 0.82, apseR * 2], t, 'Nave'));

  // Lean-to aisle roofs split cleanly around the transept so wedges never poke into the transept hall
  const aisleSegs = [
    ['East', -L / 2 + 1, transZ - transW / 2],
    ['West', transZ + transW / 2, L / 2 - 1],
  ];
  for (const [segLbl, z0, z1] of aisleSegs) {
    const segLen = z1 - z0;
    if (segLen < 1.5) continue;
    const zc = (z0 + z1) / 2;
    for (const side of [-1, 1]) {
      out.push(wedge(`${side < 0 ? 'Left' : 'Right'} ${segLbl.toLowerCase()} aisle roof`, m.roof,
        [side * (W / 2 + aisleW / 2), 1 + aisleH + aisleRoofH / 2 - 0.25, zc],
        [aisleW + 1, aisleRoofH, segLen], side < 0 ? 180 : 0, 'Roof'));
    }
  }

  // East apse half-cone roof (hollowed & cleared on nave side before Nave gothic roof)
  out.push(cone('Apse roof', m.roof, [0, 1 + H * 0.82 + R * 0.42, eastZ], [W, R * 0.84, apseR * 2 + 1], 'Roof'));
  out.push(carve('cone', 'Apse roof interior', [0, 1 + H * 0.82 + R * 0.34, eastZ],
    [Math.max(3, W - 2 * t), R * 0.72, Math.max(3, apseR * 2 + 1 - 2 * t)], 'Roof'));
  out.push(carve('box', 'Apse nave clearing', [0, 1 + H * 0.82 + R * 0.42, eastZ + apseR / 2 + 1.5],
    [Math.max(3, W - 2 * t), R * 0.9, apseR + 1], 'Roof'));

  // Carve completely hollow, unobstructed interior: nave, side aisles, transept, apse & sanctuary archway
  out.push(carve('box', 'Nave interior', [0, 1 + H / 2, 0], [W - 2 * t, H + 0.5, L - 2 * t], 'Nave'));
  out.push(carve('box', 'Aisles interior', [0, 1 + (aisleH - 1.5) / 2, 0], [W + 2 * aisleW - 2 * t, aisleH - 1.5, L - 2 * t - 2], 'Nave'));
  out.push(carve('box', 'Transept interior', [0, 1 + H / 2, transZ], [transL - 2 * t, H + 0.5, transW - 2 * t], 'Transept'));
  out.push(carve('cylinder', 'Apse interior', [0, 1 + (H * 0.8) / 2, eastZ], [W - 1 - 2 * t, H * 0.8, apseR * 2 - 2 * t], 'Nave'));
  out.push(carve('box', 'Apse sanctuary archway', [0, 1 + (H * 0.78) / 2, eastZ + 1], [W - 1 - 2 * t, H * 0.78, t * 2 + 1], 'Nave'));

  // 3. Multi-layer Exterior Wall Volume (strictly on exposed exterior faces; never crossing aisles, transept, apse, or towers)
  out.push(wallVolume('Aisle wall volume & lancets', [0, 1, 0], {
    span: W + 2 * aisleW, length: L - 2, wallHeight: aisleH,
    stories: 1, baySpacing, recessDepth: 2, windowStyle: 'lancet',
    sides: { front: false, back: true, left: true, right: true },
    skipRanges: {
      back: [[-W / 2, W / 2]],
      left: [transSkipZ, towerSkipZ],
      right: [transSkipZ, towerSkipZ],
    },
    gargoyles: true, paletteId: palId,
  }, 'Exterior Detail'));
  out.push(wallVolume('West facade volume & lancets', [0, 1, 0], {
    span: W, length: L, wallHeight: H,
    stories: 2, baySpacing, recessDepth: 2, windowStyle: 'lancet',
    sides: { front: true, back: false, left: false, right: false },
    skipCenterFront: true, gargoyles: false, paletteId: palId,
  }, 'Exterior Detail'));
  const clereBaseY = 1 + aisleH + 1;
  const clereH = H - aisleH - 1;
  if (clereH >= 4) {
    out.push(wallVolume('Nave clerestory volume & lancets', [0, clereBaseY, 0], {
      span: W, length: L, wallHeight: clereH,
      stories: 1, baySpacing, recessDepth: 2, windowStyle: 'lancet', plinth: false,
      sides: { front: false, back: false, left: true, right: true },
      skipRanges: {
        left: [transSkipZ, towerSkipZ],
        right: [transSkipZ, towerSkipZ],
      },
      gargoyles: true, paletteId: palId,
    }, 'Exterior Detail'));
  }
  const transFrontBackSkip = [
    [-W / 2 - 0.5, W / 2 + 0.5],
    { min: -(W / 2 + aisleW + 0.5), max: W / 2 + aisleW + 0.5, maxY: aisleH + 2 },
  ];
  out.push(wallVolume('Transept wall volume & lancets', [0, 1, transZ], {
    span: transL, length: transW, wallHeight: H,
    stories: 2, baySpacing, recessDepth: 2, windowStyle: 'lancet',
    sides: { front: true, back: true, left: true, right: true },
    skipCenterLeft: true, skipCenterRight: true,
    skipRanges: { front: transFrontBackSkip, back: transFrontBackSkip },
    gargoyles: true, paletteId: palId,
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
  out.push(gothicRoof('Nave gothic roof', m.roof, [0, 1 + H + R / 2, 0], [W + 2, R, L + 2], 'Roof',
    { params: { point: 1.15, thickness: 2, join: true, innerMat: m.infill } }));
  out.push(gothicRoof('Transept gothic roof', m.roof, [0, 1 + H + R / 2, transZ], [transW + 2, R, transL + 2], 'Roof',
    { rotation: [0, 90, 0], params: { point: 1.15, thickness: 2, join: true, innerMat: m.infill } }));

  // 6. Block-exact Gothic Framing: high vaulted ribs/trusses (corbeled at eaves, clear of crossing) + exterior flying buttresses above aisle roofs
  out.push(gothicFrame('Nave ribs, trusses & flying buttresses', [0, 1, 0], {
    span: W + 2, rise: R, length: L + 2, wallHeight: H, wallSpan: W,
    thickness: 2, point: 1.15, baySpacing, paletteId: palId,
    interiorBeams: true, interiorRibs: true, exteriorTrim: true, gableEnds: 'both',
    buttresses: 'flying', buttressGap: Math.max(2, aisleW), buttressMinY: aisleH + 2,
    pilasterMinY: H - 1, skipZRanges: [transSkipZ], skipButtressZRanges: [towerSkipZ],
    lanterns: true,
  }, 'Gothic Framing'));
  out.push(gothicFrame('Transept ribs & gable trim', [0, 1, transZ], {
    span: transW + 2, rise: R, length: transL + 2, wallHeight: H, wallSpan: transW,
    thickness: 2, point: 1.15, baySpacing, paletteId: palId,
    interiorBeams: true, interiorRibs: true, exteriorTrim: true, gableEnds: 'both',
    buttresses: 'none', pilasterMinY: H - 1, skipZRanges: [[-W / 2 - 0.5, W / 2 + 0.5]],
    lanterns: true,
  }, 'Gothic Framing', { rotation: [0, 90, 0] }));

  // 7. Twin West Front Bell Towers + Block-exact Belfry Louvres, Corner Buttresses, Pinnacles & Spires
  const towerDoorH = Math.max(3, Math.min(5, aisleH - 1.5));
  for (const side of [-1, 1]) {
    const lbl = side < 0 ? 'Left' : 'Right';
    const tz = westZ - towerW / 2 + 1;
    out.push(box(`${lbl} bell tower`, m.wall, [side * towerX, 1 + towerH / 2, tz], [towerW, towerH, towerW], 'Towers'));
    out.push(carve('box', `${lbl} tower hollow`, [side * towerX, 1 + towerH / 2, tz], [towerW - 2.5, towerH - 2, towerW - 2.5], 'Towers'));
    out.push(carve('box', `${lbl} tower-to-aisle archway`, [side * towerX, 1 + towerDoorH / 2, tz - towerW / 2], [Math.max(3, towerW - 3), towerDoorH, 4], 'Towers'));
    out.push(towerDetails(`${lbl} bell tower details`, [side * towerX, 1, tz], {
      span: towerW, wallHeight: towerH, paletteId: palId,
      faceMinY: { back: aisleH + 2, [side < 0 ? 'right' : 'left']: H },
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
    faceMinY: { back: H },
  }, 'Tower'));
  out.push(gothicPortal('West abbey portal', [0, 1, towerZ + towerW / 2], '+z', {
    portalStyle: 'pointed_gable', portalWidth: doorW, portalHeight: doorH, paletteId: palId,
  }, 'Openings'));

  // East altar stained-glass rose window
  const eastRoseD = odd(Math.min(7, Math.max(5, chancelW - 2)), 5);
  out.push(roseWindow('East altar rose window', [0, 1 + Math.round(chancelH * 0.56), chancelZ - chancelL / 2], '-z', eastRoseD, palId, 'Openings'));

  // Gothic pointed roofs (exterior tiles + distinct interior timber ceiling)
  out.push(gothicRoof('Nave gothic roof', m.roof, [0, 1 + H + R / 2, 0], [W + 2, R, L + 2], 'Roof',
    { params: { point: 1.25, thickness: 2, join: true, innerMat: m.wood } }));
  out.push(gothicRoof('Chancel gothic roof', m.roof, [0, 1 + chancelH + chancelR / 2, chancelZ], [chancelW + 2, chancelR, chancelL + 2], 'Roof',
    { params: { point: 1.25, thickness: 2, join: true, innerMat: m.wood } }));

  // Interior timber/fence trusses, stone ribs & lanterns + exterior flying buttresses & ridge cresting
  out.push(gothicFrame('Abbey trusses & flying buttresses', [0, 1, 0], {
    span: W + 2, rise: R, length: L + 2, wallHeight: H, wallSpan: W,
    thickness: 2, point: 1.25, baySpacing, paletteId: palId,
    interiorBeams: true, interiorRibs: true, exteriorTrim: true, gableEnds: 'both',
    buttresses: 'flying', buttressGap: 2, pilasterMinY: H - 1, lanterns: true,
  }, 'Gothic Framing'));
  out.push(gothicFrame('Chancel gable & trusses', [0, 1, chancelZ], {
    span: chancelW + 2, rise: chancelR, length: chancelL + 2, wallHeight: chancelH, wallSpan: chancelW,
    thickness: 2, point: 1.25, baySpacing: Math.max(4, baySpacing - 1), paletteId: palId,
    interiorBeams: true, interiorRibs: false, exteriorTrim: true, gableEnds: 'back',
    buttresses: 'none', lanterns: false,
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
  out.push(box('Chapel walls', m.wall, [0, 1 + H / 2, 0], [W, H, L], 'Walls'));
  out.push(box('Entrance porch walls', m.infill, [0, 1 + porchH / 2, porchZ], [porchW, porchH, porchD + 1], 'Porch'));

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
  out.push(gothicRoof('Porch gothic roof', m.roof, [0, 1 + porchH + porchR / 2, porchZ], [porchW + 2, porchR, porchD + 2], 'Roof',
    { params: { point: 1.3, thickness: 1, join: true } }));

  // Interior timber & fence king-post trusses, stone arch ribs, lanterns + exterior stepped buttresses & gable crockets
  out.push(gothicFrame('Chapel beams, ribs & stepped buttresses', [0, 1, 0], {
    span: W + 2, rise: R, length: L + 2, wallHeight: H, wallSpan: W,
    thickness: 2, point: 1.4, flatten: 0.1, baySpacing, paletteId: palId,
    interiorBeams: true, interiorRibs: true, exteriorTrim: true, gableEnds: 'both',
    buttresses: 'stepped', lanterns: true,
  }, 'Gothic Framing'));
  out.push(gothicFrame('Porch gable & trim', [0, 1, porchZ], {
    span: porchW + 2, rise: Math.round(porchR), length: porchD + 2, wallHeight: porchH, wallSpan: porchW,
    thickness: 1, point: 1.3, baySpacing: 4, paletteId: palId,
    interiorBeams: false, interiorRibs: false, exteriorTrim: true, gableEnds: 'front',
    buttresses: 'none', lanterns: false,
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
    sides = null, skipCenter = {}, skipRanges = null, skipButtressZRanges = null, lanterns = true,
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
      ...(skipRanges ? { skipRanges } : {}),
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
      buttresses, ...(skipButtressZRanges ? { skipButtressZRanges } : {}), lanterns,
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
      rotation: [0, rotY, 0], params: { point: 1.32, thickness: 0, join: true },
    }));
  };

  const addChimney = (name, x, z, height) => {
    out.push(box(name, m.trim, [x, 1 + height / 2, z], [2, height, 2], 'Details'));
    out.push(box(`${name} cap`, m.wall, [x, 1 + height + 0.5, z], [2.6, 1, 2.6], 'Details'));
  };

  const addBayWindow = (name, x, z, bw, bh, bd, openSide = null) => {
    out.push(box(`${name} base`, m.trim, [x, 0.5, z], [bw + 1, 1, bd + 1], 'Details'));
    out.push(box(`${name} walls`, m.infill, [x, 1 + bh / 2, z], [bw, bh, bd], 'Details'));
    out.push(carve('box', `${name} interior`, [x, 1 + bh / 2, z], [Math.max(2, bw - 2), bh, Math.max(2, bd - 2)], 'Details'));
    const baySides = { front: true, back: true, left: openSide !== 'left', right: openSide !== 'right' };
    out.push(wallVolume(`${name} lancets`, [x, 1, z], {
      span: bw, length: bd, wallHeight: bh, stories: 1, baySpacing: 4, recessDepth: 1, windowStyle: 'lancet',
      sides: baySides, paletteId: palId,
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
    const wingSkip = [wingZ - wingW / 2 - 0.5, wingZ + wingW / 2 + 0.5];

    addWing({
      name: 'Main wing', cx: 0, cz: 0, span: W, length: L, axis: 'z', mat: m.wall,
      gableEnds: 'both', buttresses: 'stepped', skipCenter: { skipCenterFront: true },
      skipRanges: { [mirror > 0 ? 'right' : 'left']: [wingSkip] },
      skipButtressZRanges: [wingSkip],
    });
    addWing({
      name: 'Cross wing', cx: wingX, cz: wingZ, span: wingW, length: wingLen + 2, axis: 'x', mat: m.infill,
      gableEnds: mirror > 0 ? 'front' : 'back', buttresses: 'none',
      sides: { front: true, back: true, left: mirror < 0, right: mirror > 0 },
      lanterns: false,
    });
    // Open interior doorway connecting main wing into cross wing
    out.push(carve('box', 'Wing connecting passage', [mirror * (W / 2), 1 + Math.min(doorH, H - 1) / 2, wingZ], [5, Math.min(doorH, H - 1), Math.max(3, wingW - 3)], 'Walls'));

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
    const wingSpan = odd(Math.max(7, Math.round(W * 0.58)), 7);
    const hallLen = odd(Math.max(wingSpan * 2 + 7, Math.round(W * 1.45)), 15);
    const wingLen = odd(Math.max(9, Math.round(L * 0.62)), 9);
    const hallZ = -L * 0.22;
    const wingZ = hallZ + hallSpan / 2 + wingLen / 2 - 1.5;
    const wingOffX = hallLen / 2 - wingSpan / 2;
    const wingSkipsX = [
      [-wingOffX - wingSpan / 2 - 0.5, -wingOffX + wingSpan / 2 + 0.5],
      [wingOffX - wingSpan / 2 - 0.5, wingOffX + wingSpan / 2 + 0.5],
    ];

    addWing({
      name: 'Central great hall', cx: 0, cz: hallZ, span: hallSpan, length: hallLen, axis: 'x', mat: m.wall,
      gableEnds: 'both', buttresses: 'stepped', skipCenter: { skipCenterFront: true },
      skipRanges: { front: wingSkipsX },
      skipButtressZRanges: wingSkipsX,
    });
    for (const s of [-1, 1]) {
      const lbl = s < 0 ? 'West' : 'East';
      addWing({
        name: `${lbl} courtyard wing`, cx: s * wingOffX, cz: wingZ, span: wingSpan, length: wingLen, axis: 'z', mat: m.infill,
        gableEnds: 'front', buttresses: 'none',
        sides: { front: true, back: false, left: true, right: true }, lanterns: false,
      });
      out.push(carve('box', `${lbl} wing junction`, [s * wingOffX, 1 + Math.min(doorH, H - 1) / 2, hallZ + hallSpan / 2], [Math.max(3, wingSpan - 3), Math.min(doorH, H - 1), 5], 'Walls'));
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
      // Only place turrets at inner courtyard corners when forecourt gap is wide enough not to block the central portal!
      const innerClear = (wingOffX - wingSpan / 2) >= 5;
      const innerCorner = innerClear && rng() < 0.5;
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
    const bridgeLen = odd(Math.max(wingSpan * 2 + 7, Math.round(W * 1.55)), 15);
    const wingOffX = bridgeLen / 2 - wingSpan / 2;
    const bridgeSkipZ = [-bridgeSpan / 2 - 0.5, bridgeSpan / 2 + 0.5];

    addWing({
      name: 'Central great hall', cx: 0, cz: 0, span: bridgeSpan, length: odd(Math.max(7, bridgeLen - wingSpan), 7), axis: 'x', mat: m.wall,
      gableEnds: 'none', buttresses: 'none',
      sides: { front: true, back: true, left: false, right: false },
      skipCenter: { skipCenterFront: true },
    });
    for (const s of [-1, 1]) {
      const lbl = s < 0 ? 'West' : 'East';
      addWing({
        name: `${lbl} grand wing`, cx: s * wingOffX, cz: 0, span: wingSpan, length: L, axis: 'z', mat: m.infill,
        gableEnds: 'both', buttresses: 'stepped',
        sides: { front: true, back: true, left: true, right: true },
        skipRanges: { [s < 0 ? 'right' : 'left']: [bridgeSkipZ] },
        skipButtressZRanges: [bridgeSkipZ],
        lanterns: true,
      });
      out.push(carve('box', `${lbl} bridge opening`, [s * (wingOffX - wingSpan / 2), 1 + Math.min(doorH, H - 1) / 2, 0], [5, Math.min(doorH, H - 1), Math.max(3, bridgeSpan - 3)], 'Walls'));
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
    const rearSkipX = [-rearSpan / 2 - 0.5, rearSpan / 2 + 0.5];

    addWing({
      name: 'Front cross-hall', cx: 0, cz: frontZ, span: frontSpan, length: frontLen, axis: 'x', mat: m.wall,
      gableEnds: 'both', buttresses: 'stepped', skipCenter: { skipCenterFront: true, skipCenterBack: true },
      skipRanges: { back: [rearSkipX] },
      skipButtressZRanges: [rearSkipX],
    });
    addWing({
      name: 'Rear garden wing', cx: 0, cz: rearZ, span: rearSpan, length: rearLen, axis: 'z', mat: m.infill,
      gableEnds: 'back', buttresses: 'stepped',
      sides: { front: false, back: true, left: true, right: true },
      skipCenter: { skipCenterBack: true }, lanterns: true,
    });
    out.push(carve('box', 'T-junction passage', [0, 1 + Math.min(doorH, H - 1) / 2, frontZ - frontSpan / 2], [Math.max(3, rearSpan - 3), Math.min(doorH, H - 1), 5], 'Walls'));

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

    // Optional third offset library / study annex on the opposite rear corner!
    const hasAnnex = rng() < 0.78;
    const anW = odd(Math.max(5, Math.round(W * 0.56)), 5);
    const anL = odd(Math.max(7, Math.round(L * 0.4)), 7);
    const anH = Math.max(6, H - 2);
    const anR = Math.max(5, Math.round(R * 0.75));
    const anX = -mirror * (W / 2 + anW / 2 - 1.5);
    const anZ = -L * 0.24;

    const sideSkip = [sideZ - sideSpan / 2 - 0.5, sideZ + sideSpan / 2 + 0.5];
    const mainSkipRanges = { [mirror > 0 ? 'right' : 'left']: [sideSkip] };
    const mainButtressSkips = [sideSkip];
    if (hasAnnex) {
      const anSkip = [anZ - anL / 2 - 0.5, anZ + anL / 2 + 0.5];
      mainSkipRanges[mirror > 0 ? 'left' : 'right'] = [anSkip];
      mainButtressSkips.push(anSkip);
    }

    addWing({
      name: 'Main manor hall', cx: 0, cz: 0, span: W, length: L, wingH: H, wingR: R, axis: 'z', mat: m.wall,
      gableEnds: 'both', buttresses: 'stepped', skipCenter: { skipCenterFront: true },
      skipRanges: mainSkipRanges,
      skipButtressZRanges: mainButtressSkips,
    });
    addWing({
      name: 'Drawing room wing', cx: sideX, cz: sideZ, span: sideSpan, length: sideLen + 2, wingH: sideH, wingR: sideR, axis: 'x', mat: m.infill,
      gableEnds: mirror > 0 ? 'front' : 'back', buttresses: 'none',
      sides: { front: true, back: true, left: mirror < 0, right: mirror > 0 },
      skipRanges: { [mirror > 0 ? 'right' : 'left']: [[-2.5, 2.5]] },
      lanterns: false,
    });
    out.push(carve('box', 'Main-to-drawing passage', [mirror * (W / 2), 1 + Math.min(doorH, sideH - 1) / 2, sideZ], [5, Math.min(doorH, sideH - 1), Math.max(3, sideSpan - 3)], 'Walls'));

    if (hasAnnex) {
      addWing({
        name: 'Library annex', cx: anX, cz: anZ, span: anW, length: anL, wingH: anH, wingR: anR, axis: 'z', mat: m.infill,
        gableEnds: 'both', buttresses: 'none',
        sides: { front: true, back: true, left: mirror > 0, right: mirror < 0 }, lanterns: false,
      });
      out.push(carve('box', 'Library passage', [-mirror * (W / 2), 1 + Math.min(doorH, anH - 1) / 2, anZ], [5, Math.min(doorH, anH - 1), Math.max(3, anL - 3)], 'Walls'));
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
    const bayH = Math.max(4, sideH - 2);
    addBayWindow('Conservatory bay', bayX, sideZ, 5, bayH, 5, mirror > 0 ? 'left' : 'right');
    out.push(carve('box', 'Conservatory bay opening', [sideX + mirror * (sideLen / 2 + 0.5), 1 + Math.min(4, bayH - 1) / 2, sideZ], [5, Math.min(4, bayH - 1), 3], 'Details'));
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
  out.push(gothicRoof('Steep townhouse roof', m.roof, [0, 1 + H + R / 2, 0], [uW + 2, R, uL + 2], 'Roof',
    { params: { point: 1.4, flatten: 0.2, thickness: 2, join: true, innerMat: m.wood } }));
  const dormW = Math.max(3.5, odd(L * 0.36, 3));
  const dormR = Math.max(3, Math.round(R * 0.55));
  out.push(gothicRoof('Roof dormer gable', m.roof, [uW * 0.28, 1 + H + dormR / 2 + 0.5, 0], [dormW, dormR, uW * 0.65], 'Roof',
    { rotation: [0, 90, 0], params: { point: 1.3, thickness: 0, join: true } }));

  // Interior attic timber & fence beams + exterior stone gable bargeboards & cresting
  out.push(gothicFrame('Townhouse roof trusses & gable trim', [0, 1, 0], {
    span: Math.round(uW + 2), rise: R, length: Math.round(uL + 2), wallHeight: H, wallSpan: Math.round(uW),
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
  out.push(box('Keep base plinth', m.trim, [0, 0.5, keepZ], [keepW + 2, 1, keepD + 2], 'Keep'));
  out.push(box('Great keep walls', m.infill, [0, keepH / 2, keepZ], [keepW, keepH, keepD], 'Keep'));
  out.push(carve('box', 'Keep interior hall', [0, 1 + (keepH - 1) / 2, keepZ], [keepW - 3, keepH, keepD - 3], 'Keep'));
  out.push(wallVolume('Keep wall volume & lancets', [0, 1, keepZ], {
    span: keepW, length: keepD, wallHeight: keepH - 1, stories: 2, baySpacing: 5, recessDepth: 2,
    windowStyle: 'lancet', gargoyles: true, skipCenterFront: true, paletteId: palId,
  }, 'Keep'));
  out.push(gothicPortal('Keep entrance portal', [0, 1, keepZ + keepD / 2], '+z', {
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

  // 1. Stepped dark stone fortress base + grand front approach staircase up to the portcullis gate
  const frontEdgeZ = Math.max(L / 2, hallZ + hallL / 2 + 2);
  out.push(box('Lower citadel terrace', m.trim, [0, baseH / 2, 0], [W, baseH, L], 'Base'));
  out.push(box('Throne hall terrace landing', m.trim, [0, baseH / 2, (frontEdgeZ + keepL / 2 - 2) / 2], [hallW + 2, baseH, Math.max(4, frontEdgeZ - (keepL / 2 - 2))], 'Base'));
  addSteps(out, 'Citadel approach', m.trim, 0, frontEdgeZ, baseH, Math.max(5, hallW - 2), '+z', 'Base');
  out.push(box('Upper battered plinth', m.wall, [0, baseH + 1, 0], [keepW + 4, 2, keepL + 4], 'Base'));

  // 2. Soaring central citadel keep + machicolations, pilasters, arrow slits & gargoyles!
  out.push(box('Citadel keep tower', m.wall, [0, baseH + (H - baseH) / 2, 0], [keepW, H - baseH, keepL], 'Keep'));
  out.push(carve('box', 'Citadel interior', [0, baseH + (H - baseH) / 2, 0], [keepW - 3.5, H - baseH + 1, keepL - 3.5], 'Keep'));
  out.push(wallVolume('Citadel keep wall volume & machicolations', [0, baseH, 0], {
    span: keepW, length: keepL, wallHeight: H - baseH, stories: 2, baySpacing: 5, recessDepth: 2,
    windowStyle: 'arrow_slit', machicolations: true, gargoyles: true,
    skipCenterFront: true,
    skipRanges: { front: [[-hallW / 2 - 0.5, hallW / 2 + 0.5]] },
    paletteId: palId,
  }, 'Keep'));

  // 3. Projecting Gothic Throne Hall Wing (+Z) with wall volume & recessed stained-glass lancets
  out.push(box('Throne hall walls', m.infill, [0, baseH + hallH / 2, hallZ], [hallW, hallH, hallL], 'Throne Hall'));
  out.push(carve('box', 'Throne hall interior', [0, baseH + hallH / 2, hallZ - 1], [hallW - 2.5, hallH + 0.5, hallL + 2], 'Throne Hall'));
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

// ---------------------------------------------------------------- Gothic Fusion 1: Fortified Abbey-Citadel (Castle × Cathedral)
function buildCathedralCastleFusion(sz, m, palId = 'dark-gothic', opts = {}) {
  const rng = mulberry32(opts?.seed ?? 3011);
  const W = odd(sz.width, 19);
  const L = odd(sz.length, 23);
  const H = Math.max(9, Math.round(sz.wallHeight));
  const R = Math.max(7, Math.round(sz.roofRise));
  const t = 2;

  const naveW = odd(Math.max(9, Math.round(W * 0.44)), 9);
  const naveL = odd(Math.max(15, Math.round(L * 0.84)), 15);
  const naveH = Math.round(H * 1.38);
  const bastH = Math.max(6, Math.round(H * 0.72));
  const transL = odd(Math.max(naveW + 6, Math.round(W * 0.82)), naveW + 6);
  const transW = odd(Math.max(7, Math.round(naveW * 0.74)), 7);
  const transZ = Math.round(-L * 0.1);
  const towerW = odd(Math.max(5, Math.round(naveW * 0.5)), 5);
  const towerH = Math.round(naveH + R * 0.72);
  const spireH = Math.round(R * 1.15);
  const cornerD = odd(Math.max(5, Math.round(W * 0.2)), 5);
  const cornerH = Math.round(bastH + 4);
  const hasApse = opts?.seed ? rng() < 0.65 : true;
  const fourBastions = opts?.seed ? rng() < 0.72 : true;
  const roofPt = opts?.seed ? 1.15 + rng() * 0.25 : 1.25;
  const out = [];
  const features = ['Machicolated bastion', 'Twin bell towers', 'Portcullis gate', 'Flying buttresses'];

  // 1. Battered Citadel Plinth & Fortified Curtain Bastion Perimeter
  const gateW = Math.max(3, odd(naveW * 0.42, 3));
  const gateH = Math.max(4, Math.min(6, Math.round(bastH * 0.72)));
  out.push(box('Citadel terrace plinth', m.trim, [0, 1, 0], [W + 2, 2, L + 2], 'Bastion'));
  out.push(box('Gatehouse entry threshold', m.trim, [0, 1, L / 2 + 1.5], [gateW + 2, 2, 2], 'Bastion'));
  out.push(box('Gatehouse approach step', m.trim, [0, 0.5, L / 2 + 3], [gateW + 2, 1, 3], 'Bastion'));
  out.push(box('Curtain bastion walls', m.wall, [0, 2 + bastH / 2, 0], [W, bastH, L], 'Bastion'));
  out.push(carve('box', 'Bastion courtyard interior', [0, 2 + bastH / 2 + 0.5, 0], [W - 2 * t, bastH + 1.5, L - 2 * t], 'Bastion'));
  out.push(wallVolume('Bastion machicolations & arrow slits', [0, 2, 0], {
    span: W, length: L, wallHeight: bastH, stories: 1, baySpacing: 5, recessDepth: 1,
    windowStyle: 'arrow_slit', machicolations: true, gargoyles: true,
    sides: { front: true, back: true, left: true, right: true },
    skipCenterFront: true, paletteId: palId,
  }, 'Bastion'));

  // Corner fortified watch turrets (4 corners or 2 front bastions)
  const zCorners = fourBastions ? [-1, 1] : [1];
  for (const sx of [-1, 1]) for (const szSide of zCorners) {
    const cx = sx * (W / 2 - 0.5), cz = szSide * (L / 2 - 0.5);
    out.push(tube('Bastion corner turret', m.wall, [cx, 2 + cornerH / 2, cz], [cornerD, cornerH, cornerD], 1.2, 'Turrets'));
    out.push(cyl('Bastion turret collar', m.trim, [cx, 2 + cornerH, cz], [cornerD + 1.2, 1.2, cornerD + 1.2], 'Turrets'));
    out.push(cone('Bastion turret spire', m.roof, [cx, 2 + cornerH + 0.6 + R * 0.42, cz], [cornerD + 1.4, R * 0.84, cornerD + 1.4], 'Turrets'));
  }
  features.push(fourBastions ? '4 bastion turrets' : '2 front bastions');

  // 2. Cruciform Cathedral Nave & Transept Rising Above the Bastion
  const transSkipZ = [transZ - transW / 2 - 0.5, transZ + transW / 2 + 0.5];
  const twX = naveW / 2 + towerW / 2 - 1;
  const twZ = L / 2 - towerW / 2 + 0.5;
  const towerSkipZ = [twZ - towerW / 2 - 0.5, L];

  out.push(box('Abbey nave walls', m.wall, [0, 2 + naveH / 2, 0], [naveW, naveH, naveL], 'Nave'));
  out.push(box('Abbey transept walls', m.infill, [0, 2 + (naveH - 1) / 2, transZ], [transL, naveH - 1, transW], 'Transept'));

  // Optional rounded east sanctuary apse (hollowed & cleared on nave side before nave/apse interior carves)
  if (hasApse) {
    const apseR = Math.max(4, Math.round(naveW * 0.44));
    out.push(tube('Sanctuary apse', m.wall, [0, 2 + (naveH * 0.8) / 2, -naveL / 2], [naveW - 1, naveH * 0.8, apseR * 2], t, 'Nave'));
    out.push(cone('Apse conical roof', m.roof, [0, 2 + naveH * 0.8 + R * 0.35, -naveL / 2], [naveW + 0.5, R * 0.7, apseR * 2 + 0.5], 'Roof'));
    out.push(carve('cone', 'Apse roof hollow', [0, 2 + naveH * 0.8 + R * 0.28, -naveL / 2],
      [Math.max(3, naveW + 0.5 - 2 * t), R * 0.58, Math.max(3, apseR * 2 + 0.5 - 2 * t)], 'Roof'));
    out.push(carve('box', 'Apse nave clearing', [0, 2 + naveH * 0.8 + R * 0.35, -naveL / 2 + apseR / 2 + 1.5],
      [Math.max(3, naveW - 2 * t), R * 0.8, apseR + 1], 'Roof'));
    out.push(carve('cylinder', 'Apse interior', [0, 2 + (naveH * 0.76) / 2, -naveL / 2], [Math.max(3, naveW - 1 - 2 * t), naveH * 0.76, Math.max(3, apseR * 2 - 2 * t)], 'Nave'));
    out.push(carve('box', 'Apse sanctuary archway', [0, 2 + (naveH * 0.74) / 2, -naveL / 2 + 1], [Math.max(3, naveW - 1 - 2 * t), naveH * 0.74, t * 2 + 1], 'Nave'));
    features.push('Sanctuary apse');
  }

  out.push(carve('box', 'Abbey nave interior', [0, 2 + naveH / 2, 0], [naveW - 2 * t, naveH + 0.5, naveL - 2 * t], 'Nave'));
  out.push(carve('box', 'Abbey transept interior', [0, 2 + (naveH - 1) / 2, transZ], [transL - 2 * t, naveH - 0.5, transW - 2 * t], 'Transept'));
  // Cloister sally doorways connecting both transept arms to all 4 bastion courtyard quadrants
  const cloisterX = (naveW / 2 + (W / 2 - t)) / 2;
  for (const sx of [-1, 1]) {
    for (const szS of [-1, 1]) {
      out.push(carve('box', 'Transept cloister doorway', [sx * cloisterX, 2 + 2, transZ + szS * (transW / 2)], [3, 4, 4], 'Transept'));
    }
  }

  // Cathedral lancets & wall volume on upper nave and transept gables (clear of crossing & towers)
  out.push(wallVolume('Nave lancet clerestory', [0, 2, 0], {
    span: naveW, length: naveL, wallHeight: naveH, stories: 2, baySpacing: 5, recessDepth: 2,
    windowStyle: 'lancet', gargoyles: true,
    sides: { front: true, back: !hasApse, left: true, right: true },
    skipCenterFront: true,
    skipRanges: { left: [transSkipZ, towerSkipZ], right: [transSkipZ, towerSkipZ] },
    paletteId: palId,
  }, 'Nave'));
  out.push(wallVolume('Transept gable detail', [0, 2, transZ], {
    span: transL, length: transW, wallHeight: naveH - 1, stories: 2, baySpacing: 5, recessDepth: 1,
    windowStyle: 'lancet', sides: { front: false, back: false, left: true, right: true }, paletteId: palId,
  }, 'Transept'));

  // 3. Twin Cathedral Bell Towers Flanking the Fortified Front Gatehouse (+Z)
  for (const s of [-1, 1]) {
    const lbl = s < 0 ? 'West' : 'East';
    out.push(box(`${lbl} abbey tower`, m.wall, [s * twX, 2 + towerH / 2, twZ], [towerW, towerH, towerW], 'Towers'));
    out.push(carve('box', `${lbl} tower shaft`, [s * twX, 2 + towerH / 2, twZ], [Math.max(2, towerW - 2), towerH - 1, Math.max(2, towerW - 2)], 'Towers'));
    out.push(carve('box', `${lbl} tower courtyard doorway`, [s * twX, 2 + 2, twZ - towerW / 2], [Math.max(2, towerW - 2.5), 4, 4], 'Towers'));
    out.push(towerDetails(`${lbl} tower belfry & pinnacles`, [s * twX, 2, twZ], {
      span: towerW, wallHeight: towerH, paletteId: palId,
      faceMinY: { back: 6, [s < 0 ? 'right' : 'left']: naveH },
    }, 'Towers'));
    out.push(pyr(`${lbl} tower spire`, m.roof, [s * twX, 2 + towerH + spireH / 2, twZ], [towerW + 1, spireH, towerW + 1], 'Towers'));
  }

  // 4. Fortified Portcullis Gate (through outer wall + nave front) + High Cathedral Rose Window
  out.push(gothicPortal('Abbey-citadel portcullis gate', [0, 2, L / 2], '+z', {
    portalStyle: 'portcullis', portalWidth: gateW, portalHeight: gateH, paletteId: palId,
  }, 'Openings'));
  out.push(carve('vault', 'Inner nave archway', [0, 2 + gateH / 2, (L / 2 + naveL / 2) / 2], [gateW, gateH, Math.max(5, L / 2 - naveL / 2 + 4)], 'Openings'));
  const roseD = odd(Math.min(9, Math.max(5, naveW - 4)), 5);
  out.push(roseWindow('Citadel abbey rose window', [0, 2 + Math.round(naveH * 0.72), naveL / 2], '+z', roseD, palId, 'Openings'));
  features.push('Cathedral rose window');

  // 5. Dual-Layer Pointed Vault Roofs, Flying Buttresses & Crossing Flèche
  out.push(gothicRoof('Abbey nave roof', m.roof, [0, 2 + naveH + R / 2, 0], [naveW + 2, R, naveL + 2], 'Roof',
    { params: { point: roofPt, thickness: 2, join: true, innerMat: m.wood } }));
  out.push(gothicRoof('Abbey transept roof', m.roof, [0, 2 + (naveH - 1) + (R - 1) / 2, transZ], [transW + 2, R - 1, transL + 2], 'Roof',
    { rotation: [0, 90, 0], params: { point: roofPt, thickness: 2, join: true, innerMat: m.wood } }));
  out.push(gothicFrame('Nave trusses & flying buttresses', [0, 2, 0], {
    span: naveW + 2, rise: R, length: naveL + 2, wallHeight: naveH, wallSpan: naveW,
    thickness: 2, point: roofPt, baySpacing: 5, paletteId: palId,
    interiorBeams: true, interiorRibs: true, exteriorTrim: true, gableEnds: 'both',
    buttresses: 'flying', buttressGap: Math.max(2, Math.round((W - naveW) * 0.25)),
    pilasterMinY: naveH - 1, skipZRanges: [transSkipZ], skipButtressZRanges: [towerSkipZ],
    lanterns: true,
  }, 'Gothic Framing'));
  out.push(gothicFrame('Transept trusses & gables', [0, 2, transZ], {
    span: transW + 2, rise: R - 1, length: transL + 2, wallHeight: naveH - 1, wallSpan: transW,
    thickness: 2, point: roofPt, baySpacing: 5, paletteId: palId,
    interiorBeams: true, interiorRibs: true, exteriorTrim: true, gableEnds: 'both',
    buttresses: 'none', pilasterMinY: naveH - 2, skipZRanges: [[-naveW / 2 - 0.5, naveW / 2 + 0.5]],
    lanterns: false,
  }, 'Gothic Framing', { rotation: [0, 90, 0] }));
  out.push(pyr('Crossing flèche spire', m.trim, [0, 2 + naveH + R * 0.75 + R * 0.55, transZ], [3, R * 1.1, 3], 'Roof'));

  return opts?.returnMeta ? { shapes: out, features } : out;
}

// ---------------------------------------------------------------- Gothic Fusion 2: Gothic Manor Taproom & Coaching Inn (Manor × Taproom)
function buildManorTaproomFusion(sz, m, palId = 'dark-gothic', opts = {}) {
  const rng = mulberry32(opts?.seed ?? 3023);
  const mirror = opts?.seed ? (rng() < 0.5 ? 1 : -1) : 1;
  const W = odd(sz.width, 13);
  const L = odd(sz.length, 19);
  const H = Math.max(8, Math.round(sz.wallHeight));
  const R = Math.max(6, Math.round(sz.roofRise));
  const t = 1.5;

  // Main Taproom Manor hall (2-story: dark stone taproom ground + jettied timbered upper inn gallery)
  const gH = Math.max(4, Math.round(H * 0.48));
  const uH = Math.max(4, H - gH);
  const upperW = W + 2;
  const upperL = L + 2;

  // Carriage archway wing projecting to one side (+X * mirror)
  const archWingW = odd(Math.max(7, Math.round(W * 0.68)), 7);
  const archWingL = odd(Math.max(9, Math.round(L * 0.58)), 9);
  const archX = mirror * (W / 2 + archWingW / 2 - 1);
  const archZ = Math.round(L * 0.08);
  const carriageW = odd(Math.max(3, Math.round(archWingW * 0.48)), 3);
  const carriageH = Math.max(4, gH);

  // Brewhouse & cellar wing extending out the opposite rear side (-X * mirror)
  const brewW = odd(Math.max(7, Math.round(W * 0.64)), 7);
  const brewL = odd(Math.max(9, Math.round(L * 0.48)), 9);
  const brewH = Math.max(6, H - 2);
  const brewR = Math.max(5, Math.round(R * 0.8));
  const brewX = -mirror * (W / 2 + brewL / 2 - 1);
  const brewZ = Math.round(-L * 0.22);

  // Round conical-spire Oast / Hop-Kiln Turret
  const oastD = odd(Math.max(5, Math.round(W * 0.42)), 5);
  const oastH = Math.round(H + R * 0.42);
  const oastSpireH = Math.round(R * 1.12);
  const oastX = -mirror * (W / 2 + 0.5);
  const oastZ = brewZ + brewW / 2 + 0.5;
  const hasRose = opts?.seed ? rng() < 0.82 : true;
  const out = [];
  const features = ['Jettied inn upper story', 'Vaulted carriage archway', 'Brewhouse wing', 'Oast hop-kiln turret'];

  // 1. Stone Foundation Plinths
  out.push(box('Taproom foundation', m.trim, [0, 0.5, 0], [W + 2, 1, L + 2], 'Foundation'));
  out.push(box('Carriage wing foundation', m.trim, [archX, 0.5, archZ], [archWingW + 2, 1, archWingL + 2], 'Foundation'));
  out.push(box('Brewhouse foundation', m.trim, [brewX, 0.5, brewZ], [brewL + 2, 1, brewW + 2], 'Foundation'));

  // 2. Main Taproom Ground Floor + Jettied Overhanging Upper Inn Gallery
  out.push(box('Taproom stone ground floor', m.wall, [0, 1 + gH / 2, 0], [W, gH, L], 'Taproom Hall'));
  out.push(carve('box', 'Taproom tavern interior', [0, 1 + gH / 2, 0], [W - 2 * t, gH + 0.5, L - 2 * t], 'Taproom Hall'));
  out.push(box('Jettied timber beam collar', m.wood, [0, 1 + gH + 0.4, 0], [upperW + 0.6, 0.8, upperL + 0.6], 'Taproom Hall'));
  out.push(box('Upper inn guest story', m.infill, [0, 1 + gH + uH / 2, 0], [upperW, uH, upperL], 'Taproom Hall'));
  out.push(carve('box', 'Upper inn interior', [0, 1 + gH + uH / 2, 0], [upperW - 2 * t, uH + 0.5, upperL - 2 * t], 'Taproom Hall'));
  out.push(wallVolume('Taproom lower lancets', [0, 1, 0], {
    span: W, length: L, wallHeight: gH, stories: 1, baySpacing: 4, recessDepth: 1,
    windowStyle: 'lancet', sides: { front: true, back: true, left: true, right: true },
    skipCenterFront: true, paletteId: palId,
  }, 'Taproom Hall'));
  out.push(wallVolume('Upper inn gallery windows', [0, 1 + gH, 0], {
    span: upperW, length: upperL, wallHeight: uH, stories: 1, baySpacing: 4, recessDepth: 1,
    windowStyle: 'lancet', sides: { front: true, back: true, left: true, right: true },
    paletteId: palId,
  }, 'Taproom Hall'));

  // 3. Vaulted Carriage Archway Wing (drive-through coaching breezeway + upper bridge chambers)
  out.push(box('Carriage wing stone piers', m.wall, [archX, 1 + gH / 2, archZ], [archWingW, gH, archWingL], 'Carriage Wing'));
  out.push(box('Carriage wing upper gallery', m.infill, [archX, 1 + gH + uH / 2, archZ], [archWingW + 1, uH, archWingL + 1], 'Carriage Wing'));
  out.push(carve('box', 'Carriage upper interior', [archX, 1 + gH + uH / 2, archZ], [Math.max(3, archWingW - 2), uH + 0.5, Math.max(3, archWingL - 2)], 'Carriage Wing'));
  // Carve dramatic open vaulted carriage tunnel straight through (+Z to -Z) at ground level!
  out.push(carve('vault', 'Carriage breezeway arch', [archX, 1 + carriageH / 2, archZ], [carriageW, carriageH, archWingL + 4], 'Carriage Wing',
    { params: { arch: 'gothic', thickness: 0, point: 1.05, flatten: 0, join: false } }));
  out.push(carve('box', 'Upper inn-to-carriage passage', [mirror * (W / 2), 1 + gH + uH / 2, archZ], [4, uH - 1, Math.max(3, archWingL - 4)], 'Carriage Wing'));
  out.push(wallVolume('Carriage gallery trim', [archX, 1 + gH, archZ], {
    span: archWingW + 1, length: archWingL + 1, wallHeight: uH, stories: 1, baySpacing: 4, recessDepth: 1,
    windowStyle: 'lancet', sides: { front: true, back: true, left: mirror < 0, right: mirror > 0 }, paletteId: palId,
  }, 'Carriage Wing'));

  // 4. L-Wing Brewhouse & Cellar
  out.push(box('Brewhouse walls', m.wall, [brewX, 1 + brewH / 2, brewZ], [brewL, brewH, brewW], 'Brewhouse'));
  out.push(carve('box', 'Brewhouse cellar interior', [brewX, 1 + brewH / 2, brewZ], [Math.max(3, brewL - 2 * t), brewH + 0.5, Math.max(3, brewW - 2 * t)], 'Brewhouse'));
  out.push(carve('box', 'Taproom-to-brewhouse doorway', [-mirror * (W / 2), 1 + gH / 2, brewZ], [4, gH - 1, Math.max(3, brewW - 3)], 'Brewhouse'));
  out.push(wallVolume('Brewhouse lancets', [brewX, 1, brewZ], {
    span: brewL, length: brewW, wallHeight: brewH, stories: 1, baySpacing: 4, recessDepth: 1,
    windowStyle: 'lancet', sides: { front: true, back: true, left: mirror > 0, right: mirror < 0 }, paletteId: palId,
  }, 'Brewhouse'));

  // 5. Round Conical-Spire Oast / Hop-Kiln Turret + Massive Taproom Hearth Chimney
  out.push(tube('Oast kiln tower', m.wall, [oastX, 1 + oastH / 2, oastZ], [oastD, oastH, oastD], 1.2, 'Oast Turret'));
  out.push(cyl('Oast collar cornice', m.trim, [oastX, 1 + oastH, oastZ], [oastD + 1.2, 1.2, oastD + 1.2], 'Oast Turret'));
  out.push(cone('Oast conical roof', m.roof, [oastX, 1 + oastH + 0.6 + oastSpireH / 2, oastZ], [oastD + 1.6, oastSpireH, oastD + 1.6], 'Oast Turret'));
  // Tall stepped tavern fireplace chimney
  const chimX = -mirror * (W / 2 - 0.6), chimZ = -L / 2 + 2;
  const chimH = H + R + 5;
  out.push(box('Taproom hearth stack', m.trim, [chimX, 1 + chimH / 2, chimZ], [3, chimH, 3], 'Details'));
  out.push(box('Chimney crown cap', m.wall, [chimX, 1 + chimH + 0.6, chimZ], [4, 1.2, 4], 'Details'));
  features.push('Hearth chimney');

  // 6. Manor Portico Entrance Porch + Tavern Crest Rose Window
  out.push(gothicPortal('Taproom manor portico', [0, 1, L / 2], '+z', {
    portalStyle: 'manor_porch', portalWidth: 3, portalHeight: Math.max(4, Math.min(5, gH)), paletteId: palId,
  }, 'Openings'));
  if (hasRose) {
    const roseD = odd(Math.min(7, Math.max(5, W - 4)), 5);
    out.push(roseWindow('Tavern crest rose window', [0, 1 + H + Math.round(R * 0.28), upperL / 2], '+z', roseD, palId, 'Openings'));
    features.push('Tavern crest rose');
  }

  // 7. Steep Dual-Layer Gothic Roofs, Dormers & Interior Timber Trusses
  out.push(gothicRoof('Main taproom roof', m.roof, [0, 1 + H + R / 2, 0], [upperW + 2, R, upperL + 2], 'Roof',
    { params: { point: 1.2, thickness: 2, join: true, innerMat: m.wood } }));
  out.push(gothicRoof('Carriage wing roof', m.roof, [archX, 1 + H + (R - 1) / 2, archZ], [archWingW + 3, Math.max(5, R - 1), archWingL + 3], 'Roof',
    { params: { point: 1.15, thickness: 2, join: true, innerMat: m.wood } }));
  out.push(gothicRoof('Brewhouse roof', m.roof, [brewX, 1 + brewH + brewR / 2, brewZ], [brewW + 2, brewR, brewL + 2], 'Roof',
    { rotation: [0, 90, 0], params: { point: 1.1, thickness: 2, join: true, innerMat: m.wood } }));

  out.push(gothicFrame('Taproom timber trusses & gables', [0, 1, 0], {
    span: upperW + 2, rise: R, length: upperL + 2, wallHeight: H, wallSpan: upperW,
    thickness: 2, point: 1.2, baySpacing: 5, paletteId: palId,
    interiorBeams: true, interiorRibs: true, exteriorTrim: true, gableEnds: 'both',
    buttresses: 'stepped', lanterns: true,
  }, 'Gothic Framing'));
  out.push(gothicFrame('Carriage wing gables & trusses', [archX, 1, archZ], {
    span: archWingW + 3, rise: Math.max(5, R - 1), length: archWingL + 3, wallHeight: H, wallSpan: archWingW + 1,
    thickness: 2, point: 1.15, baySpacing: 4, paletteId: palId,
    interiorBeams: true, interiorRibs: false, exteriorTrim: true, gableEnds: 'both',
    buttresses: 'none', lanterns: true,
  }, 'Gothic Framing'));
  out.push(gothicFrame('Brewhouse trusses', [brewX, 1, brewZ], {
    span: brewW + 2, rise: brewR, length: brewL + 2, wallHeight: brewH, wallSpan: brewW,
    thickness: 2, point: 1.1, baySpacing: 4, paletteId: palId,
    interiorBeams: true, interiorRibs: false, exteriorTrim: true, gableEnds: mirror > 0 ? 'back' : 'front',
    buttresses: 'stepped', lanterns: false,
  }, 'Gothic Framing', { rotation: [0, 90, 0] }));

  // Roof Dormer on main inn roof
  out.push(gothicRoof('Inn attic dormer', m.roof, [-mirror * (upperW * 0.28), 1 + H + R * 0.25, L * 0.16], [3, Math.max(3, Math.round(R * 0.5)), upperW * 0.6], 'Roof',
    { rotation: [0, 90, 0], params: { point: 1.25, thickness: 0, join: true } }));

  return opts?.returnMeta ? { shapes: out, features } : out;
}

// ---------------------------------------------------------------- Gothic Fusion 3: Astral Scriptorium & Observatory (Observatory × Gothic Abbey)
function buildObservatoryAbbeyFusion(sz, m, palId = 'dark-gothic', opts = {}) {
  const rng = mulberry32(opts?.seed ?? 3037);
  const mirror = opts?.seed ? (rng() < 0.5 ? 1 : -1) : 1;
  const W = odd(sz.width, 13);
  const L = odd(sz.length, 19);
  const H = Math.max(9, Math.round(sz.wallHeight));
  const R = Math.max(6, Math.round(sz.roofRise));
  const t = 1.5;

  // Grand Cylindrical Observatory Drum Tower + Hemispherical Dome
  const drumD = odd(Math.max(9, Math.round(W * 0.88)), 9);
  const drumH = Math.round(H * 1.48);
  const domeH = Math.max(5, Math.round(R * 0.92));
  const drumX = mirror * Math.round(L * 0.24);
  const drumZ = -Math.round(W * 0.12);

  // 2-Story Gothic Scriptorium Library Wing extending horizontally from the Observatory Drum
  const libSpan = odd(Math.max(9, Math.round(W * 0.78)), 9);
  const libLen = odd(Math.max(13, Math.round(L * 0.86)), 13);
  const libX = -mirror * Math.round(libLen * 0.22);
  const libZ = drumZ + Math.round(W * 0.1);
  const hasSecondarySpire = opts?.seed ? rng() < 0.75 : true;
  const out = [];
  const features = ['Observatory dome', 'Corbelled star-deck', 'Flying-buttress scriptorium', 'Celestial rose window'];

  // 1. Stone Plinths
  out.push(cyl('Observatory base plinth', m.trim, [drumX, 0.5, drumZ], [drumD + 3, 1, drumD + 3], 'Foundation'));
  out.push(box('Scriptorium plinth', m.trim, [libX, 0.5, libZ], [libLen + 2, 1, libSpan + 2], 'Foundation'));

  // 2. Cylindrical Observatory Drum + Corbelled Observation Deck + Hollow Observatory Dome
  out.push(tube('Observatory drum walls', m.wall, [drumX, 1 + drumH / 2, drumZ], [drumD, drumH, drumD], 1.5, 'Observatory'));
  // Mid-height stone stringcourse ring & corbelled star-gazing gallery deck
  out.push(cyl('Observatory belt ring', m.trim, [drumX, 1 + drumH * 0.52, drumZ], [drumD + 1.2, 1, drumD + 1.2], 'Observatory'));
  out.push(cyl('Observation deck slab', m.trim, [drumX, 1 + drumH + 0.5, drumZ], [drumD + 2.6, 1.2, drumD + 2.6], 'Observatory'));
  out.push(tube('Observation parapet wall', m.trim, [drumX, 1 + drumH + 1.8, drumZ], [drumD + 2.6, 1.6, drumD + 2.6], 1, 'Observatory'));
  // Hemispherical hollow dome crowning the observatory!
  out.push(dome('Astral observatory dome', m.roof, [drumX, 1 + drumH + 1 + domeH / 2, drumZ], [drumD + 0.8, domeH, drumD + 0.8], 1.5, 'Dome'));
  // Zenith finial / astrolabe spire atop the dome
  out.push(cyl('Dome lantern drum', m.trim, [drumX, 1 + drumH + 1 + domeH + 0.6, drumZ], [3, 1.8, 3], 'Dome'));
  out.push(cone('Astrolabe zenith finial', m.trim, [drumX, 1 + drumH + 1 + domeH + 3.2, drumZ], [2.4, 3.8, 2.4], 'Dome'));
  // Tall arched lancet openings carved into upper observatory drum
  out.push(carve('vault', 'Observatory viewing arch', [drumX, 1 + drumH * 0.68, drumZ + drumD / 2], [3, Math.max(4, Math.round(drumH * 0.28)), 4], 'Observatory'));

  // 3. 2-Story Vaulted Gothic Scriptorium Library Wing
  out.push(box('Scriptorium walls', m.wall, [libX, 1 + H / 2, libZ], [libLen, H, libSpan], 'Scriptorium'));
  out.push(carve('box', 'Scriptorium reading hall', [libX, 1 + H / 2, libZ], [libLen - 2 * t, H + 0.5, libSpan - 2 * t], 'Scriptorium'));
  // Keep observatory drum interior clear where the scriptorium overlaps it, and carve floor-level connecting archway
  out.push(carve('cylinder', 'Observatory drum interior clearing', [drumX, 1 + drumH / 2, drumZ], [Math.max(3, drumD - 3), drumH - 1, Math.max(3, drumD - 3)], 'Observatory'));
  const passH = Math.max(4, Math.min(H - 1, Math.round(H * 0.65)));
  const joinX = (libX + mirror * (libLen / 2 - t) + drumX) / 2;
  const joinW = Math.max(5, Math.abs(drumX - (libX + mirror * (libLen / 2 - t))) + 3);
  out.push(carve('box', 'Observatory-library passage', [joinX, 1 + passH / 2, (drumZ + libZ) / 2], [joinW, passH, Math.max(3, Math.min(libSpan - 4, drumD - 4))], 'Scriptorium'));
  out.push(wallVolume('Scriptorium stained-glass lancets', [libX, 1, libZ], {
    span: libLen, length: libSpan, wallHeight: H, stories: H >= 10 ? 2 : 1, baySpacing: 4, recessDepth: 2,
    windowStyle: 'lancet', gargoyles: true,
    sides: { front: true, back: true, left: mirror > 0, right: mirror < 0 },
    skipCenterFront: true, paletteId: palId,
  }, 'Scriptorium'));

  // 4. Steep Pointed Scriptorium Roof, Flying Buttresses & Interior Timber Trusses
  out.push(gothicRoof('Scriptorium vaulted roof', m.roof, [libX, 1 + H + R / 2, libZ], [libSpan + 2, R, libLen + 2], 'Roof',
    { rotation: [0, 90, 0], params: { point: 1.25, thickness: 2, join: true, innerMat: m.wood } }));
  out.push(gothicFrame('Scriptorium trusses & flying buttresses', [libX, 1, libZ], {
    span: libSpan + 2, rise: R, length: libLen + 2, wallHeight: H, wallSpan: libSpan,
    thickness: 2, point: 1.25, baySpacing: 5, paletteId: palId,
    interiorBeams: true, interiorRibs: true, exteriorTrim: true, gableEnds: 'both',
    buttresses: 'flying', buttressGap: 2, skipButtressZRanges: [[-2.5, 2.5]], lanterns: true,
  }, 'Gothic Framing', { rotation: [0, 90, 0] }));

  // 5. Cloister Entrance Portal + Celestial Rose Window + Slender Spiral Stair Turret
  out.push(gothicPortal('Scriptorium cloister portal', [libX, 1, libZ + libSpan / 2], '+z', {
    portalStyle: 'pointed_gable', portalWidth: 3, portalHeight: Math.max(4, Math.min(6, Math.round(H * 0.56))), paletteId: palId,
  }, 'Openings'));
  const roseD = odd(Math.min(7, Math.max(5, libSpan - 4)), 5);
  const roseFaceX = libX - mirror * (libLen / 2);
  out.push(roseWindow('Celestial scriptorium rose', [roseFaceX, 1 + Math.round(H * 0.62), libZ], mirror > 0 ? '-x' : '+x', roseD, palId, 'Openings'));
  // Front-facing rose window on the observatory drum's entrance vestibule
  out.push(roseWindow('Astral oculus window', [drumX, 1 + Math.round(drumH * 0.34), drumZ + drumD / 2], '+z', 5, palId, 'Openings'));

  if (hasSecondarySpire) {
    const stD = odd(Math.max(5, Math.round(drumD * 0.42)), 5);
    const stH = Math.round(drumH * 0.88);
    // Anchor stair turret on the outer side of the observatory drum so it never crowds the front cloister portal
    const stX = drumX + mirror * (drumD / 2 - 0.2);
    const stZ = drumZ + drumD / 2 - 1.2;
    out.push(tube('Spiral stair turret', m.infill, [stX, 1 + stH / 2, stZ], [stD, stH, stD], 1.1, 'Turrets'));
    out.push(carve('box', 'Observatory-to-stair passage', [(drumX + stX) / 2, 1 + 2.5, (drumZ + stZ) / 2], [4, 5, 3], 'Turrets'));
    out.push(cyl('Stair turret ring', m.trim, [stX, 1 + stH, stZ], [stD + 1, 1, stD + 1], 'Turrets'));
    out.push(cone('Stair turret spire', m.roof, [stX, 1 + stH + 0.5 + R * 0.48, stZ], [stD + 1.2, R * 0.96, stD + 1.2], 'Turrets'));
    features.push('Spiral stair turret');
  }

  return opts?.returnMeta ? { shapes: out, features } : out;
}

// ---------------------------------------------------------------- Gothic Fusion 4: Gothic Guildhall & Grand Clocktower (Guildhall × Clocktower)
function buildGuildhallClocktowerFusion(sz, m, palId = 'dark-gothic', opts = {}) {
  const rng = mulberry32(opts?.seed ?? 3049);
  const W = odd(sz.width, 19); // wide civic hall facade
  const L = odd(sz.length, 13); // hall depth
  const H = Math.max(9, Math.round(sz.wallHeight));
  const R = Math.max(6, Math.round(sz.roofRise));
  const t = 1.5;

  const loggiaH = Math.max(4, Math.round(H * 0.44));
  const pavW = odd(Math.max(7, Math.round(W * 0.28)), 7);
  const pavL = odd(Math.max(L + 2, Math.round(L * 1.18)), L + 2);
  const pavX = W / 2 - pavW / 2 + 1;
  const towerW = odd(Math.max(5, Math.round(L * 0.56)), 5);
  const towerH = Math.round(H + R * 1.18 + 3);
  const spireH = Math.round(R * 1.35);
  const hasTieredLantern = opts?.seed ? rng() < 0.72 : true;
  const out = [];
  const features = ['Vaulted market loggia', 'Central grand clocktower', 'Clock-face rose windows', 'Twin gabled pavilions'];

  // 1. Civic Plinth
  out.push(box('Guildhall terrace plinth', m.trim, [0, 0.5, 0], [W + 4, 1, pavL + 2], 'Foundation'));

  // 2. Central Symmetrical Guildhall with Open Ground-Floor Vaulted Market Loggia
  out.push(box('Guildhall main hall', m.wall, [0, 1 + H / 2, 0], [W, H, L], 'Guildhall'));
  out.push(carve('box', 'Guildhall grand interior', [0, 1 + H / 2, 0], [W - 2 * t, H + 0.5, L - 2 * t], 'Guildhall'));
  // Carve rhythmic vaulted market arcade bays along front & back of ground floor
  const baySpan = Math.max(4, Math.round((W - 2 * pavW) / 3));
  const arcadeW = Math.max(2.5, Math.min(3.5, baySpan - 1.5));
  for (const s of [-1, 1]) {
    const ax = s * Math.max(towerW / 2 + 2.5, Math.round((W - pavW) * 0.22));
    out.push(carve('vault', s < 0 ? 'West market loggia arch' : 'East market loggia arch',
      [ax, 1 + loggiaH / 2, L / 2], [arcadeW, loggiaH, 5], 'Market Loggia'));
    out.push(carve('vault', s < 0 ? 'West rear loggia arch' : 'East rear loggia arch',
      [ax, 1 + loggiaH / 2, -L / 2], [arcadeW, loggiaH, 5], 'Market Loggia'));
  }
  out.push(wallVolume('Guildhall upper lancet facade', [0, 1 + loggiaH, 0], {
    span: W, length: L, wallHeight: H - loggiaH, stories: 1, baySpacing: 4, recessDepth: 1,
    windowStyle: 'lancet', gargoyles: true,
    sides: { front: true, back: true, left: false, right: false },
    skipCenterFront: true, paletteId: palId,
  }, 'Guildhall'));

  // 3. Twin Projecting Gabled Corner Pavilions
  for (const s of [-1, 1]) {
    const lbl = s < 0 ? 'West' : 'East';
    out.push(box(`${lbl} guild pavilion`, m.infill, [s * pavX, 1 + (H + 1) / 2, 0], [pavW, H + 1, pavL], 'Pavilions'));
    out.push(carve('box', `${lbl} pavilion interior`, [s * pavX, 1 + (H + 1) / 2, 0], [Math.max(3, pavW - 2 * t), H + 1.5, Math.max(3, pavL - 2 * t)], 'Pavilions'));
    out.push(carve('box', `${lbl} pavilion archway`, [s * (pavX - pavW / 2), 1 + Math.max(4, loggiaH) / 2, 0], [6, Math.max(4, loggiaH), Math.max(3, L - 4)], 'Pavilions'));
    out.push(wallVolume(`${lbl} pavilion lancets`, [s * pavX, 1, 0], {
      span: pavW, length: pavL, wallHeight: H + 1, stories: 2, baySpacing: 4, recessDepth: 1,
      windowStyle: 'lancet', sides: { front: true, back: true, left: s < 0, right: s > 0 }, paletteId: palId,
    }, 'Pavilions'));
    out.push(gothicRoof(`${lbl} pavilion roof`, m.roof, [s * pavX, 1 + H + 1 + R / 2, 0], [pavW + 2, R, pavL + 2], 'Roof',
      { params: { point: 1.25, thickness: 2, join: true, innerMat: m.wood } }));
    out.push(gothicFrame(`${lbl} pavilion gables & trusses`, [s * pavX, 1, 0], {
      span: pavW + 2, rise: R, length: pavL + 2, wallHeight: H + 1, wallSpan: pavW,
      thickness: 2, point: 1.25, baySpacing: 4, paletteId: palId,
      interiorBeams: true, interiorRibs: false, exteriorTrim: true, gableEnds: 'both',
      buttresses: 'stepped', skipButtressZRanges: [[-L / 2 + 1.5, L / 2 - 1.5]], lanterns: false,
    }, 'Gothic Framing'));
  }

  // 4. Main Guildhall Vaulted Roof & Interior Timber Trusses (terminated cleanly inside the twin side pavilions)
  const mainRoofLen = Math.max(5, Math.round(2 * pavX));
  out.push(gothicRoof('Guildhall main roof', m.roof, [0, 1 + H + R / 2, 0], [L + 2, R, mainRoofLen], 'Roof',
    { rotation: [0, 90, 0], params: { point: 1.2, thickness: 2, join: true, innerMat: m.wood } }));
  out.push(gothicFrame('Guildhall hall trusses', [0, 1, 0], {
    span: L + 2, rise: R, length: mainRoofLen, wallHeight: H, wallSpan: L,
    thickness: 2, point: 1.2, baySpacing: 5, paletteId: palId,
    interiorBeams: true, interiorRibs: true, exteriorTrim: true, gableEnds: 'none',
    buttresses: 'none', lanterns: true,
  }, 'Gothic Framing', { rotation: [0, 90, 0] }));

  // 5. Soaring Central Civic Clocktower with Circular Clock-Face Rose Windows & Spire
  const clockZ = Math.round(L * 0.14);
  const lobbyH = Math.max(4, loggiaH + 1);
  out.push(box('Grand clocktower shaft', m.wall, [0, 1 + towerH / 2, clockZ], [towerW, towerH, towerW], 'Clocktower'));
  out.push(carve('box', 'Clocktower stair well', [0, 1 + towerH / 2, clockZ], [Math.max(2, towerW - 2.4), towerH - 1, Math.max(2, towerW - 2.4)], 'Clocktower'));
  // Open 4-way ground-floor lobby arches through the clocktower base so the main portal walks cleanly into the entire guildhall!
  out.push(carve('box', 'Clocktower NS lobby passage', [0, 1 + lobbyH / 2, clockZ], [Math.max(3, towerW - 2), lobbyH, towerW + 4], 'Clocktower'));
  out.push(carve('box', 'Clocktower EW lobby passage', [0, 1 + lobbyH / 2, clockZ], [towerW + 4, lobbyH, Math.max(3, towerW - 2)], 'Clocktower'));
  out.push(towerDetails('Clocktower belfry & pinnacles', [0, 1, clockZ], {
    span: towerW, wallHeight: towerH, paletteId: palId,
    faceMinY: { front: H, back: H, left: H, right: H },
  }, 'Clocktower'));
  // Circular stained-glass clock-face rose windows on front (+Z) and back (-Z) of the clocktower!
  const clockDiam = odd(Math.min(7, Math.max(5, towerW - 1)), 5);
  const clockY = 1 + Math.round(H + R * 0.62);
  out.push(roseWindow('Front clock-face rose', [0, clockY, clockZ + towerW / 2], '+z', clockDiam, palId, 'Openings'));
  out.push(roseWindow('Rear clock-face rose', [0, clockY, clockZ - towerW / 2], '-z', clockDiam, palId, 'Openings'));
  if (hasTieredLantern) {
    const lantW = Math.max(3, towerW - 2);
    out.push(box('Clocktower lantern tier', m.trim, [0, 1 + towerH + 2, clockZ], [lantW, 4, lantW], 'Clocktower'));
    out.push(pyr('Clocktower spire', m.roof, [0, 1 + towerH + 4 + spireH / 2, clockZ], [lantW + 1, spireH, lantW + 1], 'Clocktower'));
    features.push('Tiered lantern spire');
  } else {
    out.push(pyr('Clocktower spire', m.roof, [0, 1 + towerH + spireH / 2, clockZ], [towerW + 1, spireH, towerW + 1], 'Clocktower'));
  }

  // 6. Grand Civic Entrance Portal centered beneath the Clocktower
  out.push(gothicPortal('Guildhall main portal', [0, 1, L / 2], '+z', {
    portalStyle: 'pointed_gable', portalWidth: 3, portalHeight: Math.max(4, Math.min(6, loggiaH + 1)), paletteId: palId,
  }, 'Openings'));

  return opts?.returnMeta ? { shapes: out, features } : out;
}

// ---------------------------------------------------------------- Gothic Fusion 5: Fortified Canal Gatehouse & Barbican (Bridge Gatehouse × Fortress)
function buildGatehouseBridgeFusion(sz, m, palId = 'dark-gothic', opts = {}) {
  const rng = mulberry32(opts?.seed ?? 3061);
  const W = odd(sz.width, 19); // total width across canal/road + twin towers
  const L = odd(sz.length, 13); // passage tunnel depth
  const H = Math.max(9, Math.round(sz.wallHeight));
  const R = Math.max(6, Math.round(sz.roofRise));

  const archW = odd(Math.max(5, Math.round(W * 0.32)), 5);
  const archH = Math.max(5, Math.round(H * 0.56));
  const towerW = odd(Math.max(5, Math.round(W * 0.28)), 5);
  const towerX = archW / 2 + towerW / 2 + 0.5;
  const towerH = Math.round(H + R * 0.82);
  const spireH = Math.round(R * 1.15);
  const roundTowers = opts?.seed ? rng() < 0.45 : false;
  const bridgeSpan = Math.round(towerX * 2 - towerW + 4);
  const guardH = Math.max(5, H - archH + 2);
  const stubW = Math.max(4, Math.round(W * 0.2));
  const stubH = Math.max(6, Math.round(H * 0.72));
  const out = [];
  const features = ['Vaulted canal/road arch', 'Dual iron portcullis', 'Machicolated barbican', 'Curtain wall stubs'];

  // 1. Battered Bridge Piers & Water-Cut Foundations
  for (const s of [-1, 1]) {
    const lbl = s < 0 ? 'West' : 'East';
    out.push(box(`${lbl} bridge pier plinth`, m.trim, [s * towerX, 1, 0], [towerW + 2, 2, L + 3], 'Bridge Piers'));
  }

  // 2. Central Gatehouse Arch Bridge + Overhanging Machicolated Guard Gallery
  out.push(box('Gatehouse bridge masonry', m.wall, [0, 1 + H / 2, 0], [bridgeSpan, H, L], 'Gatehouse'));
  // Carve wide Gothic vaulted canal / road archway cleanly straight through (+Z to -Z)!
  out.push(carve('vault', 'Vaulted canal passage', [0, 1 + archH / 2, 0], [archW, archH, L + 6], 'Gatehouse',
    { params: { arch: 'gothic', thickness: 0, point: 1.05, flatten: 0, join: false } }));
  // Hollow upper guard chamber above the archway
  out.push(carve('box', 'Upper guard room', [0, 1 + archH + guardH / 2, 0], [Math.max(3, bridgeSpan - 4), Math.max(3, guardH - 1), Math.max(3, L - 3)], 'Gatehouse'));
  out.push(wallVolume('Barbican machicolations & gallery', [0, 1 + archH - 1, 0], {
    span: bridgeSpan, length: L, wallHeight: guardH + 1, stories: 1, baySpacing: 4, recessDepth: 1,
    windowStyle: 'arrow_slit', machicolations: true, gargoyles: true,
    sides: { front: true, back: true, left: false, right: false },
    skipCenterFront: true, skipCenterBack: true, paletteId: palId,
  }, 'Gatehouse'));

  // Dual front & back iron-bar portcullis gates guarding the passage + Barbican Rose Window
  out.push(gothicPortal('Front canal portcullis', [0, 1, L / 2], '+z', {
    portalStyle: 'portcullis', portalWidth: Math.min(7, archW), portalHeight: Math.min(6, archH), paletteId: palId,
  }, 'Openings'));
  out.push(gothicPortal('Rear canal portcullis', [0, 1, -L / 2], '-z', {
    portalStyle: 'portcullis', portalWidth: Math.min(7, archW), portalHeight: Math.min(6, archH), paletteId: palId,
  }, 'Openings'));
  const roseD = odd(Math.min(7, Math.max(5, bridgeSpan - 4)), 5);
  out.push(roseWindow('Barbican heraldic rose', [0, 1 + archH + Math.round(guardH * 0.65), L / 2], '+z', roseD, palId, 'Openings'));

  // 3. Steep Pointed Barbican Guard Hall Roof & Framing
  out.push(gothicRoof('Barbican gallery roof', m.roof, [0, 1 + H + R / 2, 0], [L + 2, R, bridgeSpan + 2], 'Roof',
    { rotation: [0, 90, 0], params: { point: 1.25, thickness: 2, join: true, innerMat: m.wood } }));
  out.push(gothicFrame('Barbican roof trusses & gables', [0, 1 + archH, 0], {
    span: L + 2, rise: R, length: bridgeSpan + 2, wallHeight: Math.max(3, H - archH), wallSpan: L,
    thickness: 2, point: 1.25, baySpacing: 4, paletteId: palId,
    interiorBeams: true, interiorRibs: true, exteriorTrim: true, gableEnds: 'both',
    buttresses: 'none', lanterns: true,
  }, 'Gothic Framing', { rotation: [0, 90, 0] }));

  // 4. Twin Massive Bastion Gate Towers (Square pinnacled OR Cylindrical conical-spire)
  for (const s of [-1, 1]) {
    const lbl = s < 0 ? 'West' : 'East';
    if (roundTowers) {
      out.push(tube(`${lbl} bastion tower`, m.wall, [s * towerX, 2 + towerH / 2, 0], [towerW + 1, towerH, towerW + 1], 1.5, 'Bastion Towers'));
      out.push(cyl(`${lbl} bastion collar`, m.trim, [s * towerX, 2 + towerH, 0], [towerW + 2.4, 1.4, towerW + 2.4], 'Bastion Towers'));
      out.push(cone(`${lbl} bastion spire`, m.roof, [s * towerX, 2 + towerH + 0.7 + spireH / 2, 0], [towerW + 2.6, spireH, towerW + 2.6], 'Bastion Towers'));
    } else {
      out.push(box(`${lbl} bastion tower`, m.wall, [s * towerX, 2 + towerH / 2, 0], [towerW, towerH, towerW], 'Bastion Towers'));
      out.push(carve('box', `${lbl} tower interior`, [s * towerX, 2 + towerH / 2, 0], [Math.max(2, towerW - 2.4), towerH - 1, Math.max(2, towerW - 2.4)], 'Bastion Towers'));
      out.push(towerDetails(`${lbl} bastion belfry & pinnacles`, [s * towerX, 2, 0], {
        span: towerW, wallHeight: towerH, paletteId: palId,
        faceMinY: { front: 6, [s < 0 ? 'right' : 'left']: archH + 1 },
      }, 'Bastion Towers'));
      out.push(pyr(`${lbl} bastion spire`, m.roof, [s * towerX, 2 + towerH + spireH / 2, 0], [towerW + 1, spireH, towerW + 1], 'Bastion Towers'));
    }
    // Walkable guardhouse doorway + entry step on the front face of each bastion tower pier
    out.push(carve('box', `${lbl} bastion doorway`, [s * towerX, 2 + 2, towerW / 2], [3, 4, 4], 'Bastion Towers'));
    out.push(box(`${lbl} pier front step`, m.trim, [s * towerX, 0.5, L / 2 + 2], [3, 1, 2], 'Bridge Piers'));
    // Flanking curtain wall stubs connecting outward to city walls / riverbanks
    const stubX = s * (towerX + towerW / 2 + stubW / 2 - 0.5);
    out.push(box(`${lbl} curtain wall stub`, m.infill, [stubX, 1 + stubH / 2, 0], [stubW, stubH, Math.max(4, Math.round(L * 0.48))], 'Curtain Stubs'));
    out.push(wallVolume(`${lbl} curtain machicolations`, [stubX, 1, 0], {
      span: stubW, length: Math.max(4, Math.round(L * 0.48)), wallHeight: stubH, stories: 1, baySpacing: 4, recessDepth: 1,
      windowStyle: 'arrow_slit', machicolations: true,
      sides: { front: true, back: true, left: false, right: false }, paletteId: palId,
    }, 'Curtain Stubs'));
  }
  features.push(roundTowers ? 'Round bastion towers' : 'Pinnacled square towers');

  return opts?.returnMeta ? { shapes: out, features } : out;
}

// ---------------------------------------------------------------- Procedural Gothic Fusion Generator (randomizes across all 5 fusion hybrids!)
function buildProceduralGothicFusion(sz, m, palId = 'dark-gothic', opts = {}) {
  const seed = Math.max(1, Math.floor(Number(opts?.seed) || 3071));
  const rng = mulberry32(seed);
  const planChoices = ['citadel-abbey', 'manor-taproom', 'observatory', 'guild-clock', 'canal-gate'];
  const requested = opts?.plan && opts.plan !== 'random' ? opts.plan : null;
  const plan = requested && planChoices.includes(requested)
    ? requested
    : planChoices[Math.floor(rng() * planChoices.length)];

  const builderMap = {
    'citadel-abbey': buildCathedralCastleFusion,
    'manor-taproom': buildManorTaproomFusion,
    'observatory': buildObservatoryAbbeyFusion,
    'guild-clock': buildGuildhallClocktowerFusion,
    'canal-gate': buildGatehouseBridgeFusion,
  };
  const res = builderMap[plan](sz, m, palId, { seed, returnMeta: true });
  const planMeta = FUSION_PLANS.find((p) => p.id === plan) || FUSION_PLANS[1];
  return {
    shapes: res.shapes,
    meta: { plan, planLabel: planMeta.title, seed, features: res.features || [] },
  };
}

// ---------------------------------------------------------------- Modular Fortified Wall Segments (connectable thick walls with vertical block gradients & height-adaptive detail!)
function buildFortifiedWallLayout(sz, m, palId = 'dark-gothic', opts = {}) {
  const seed = Math.max(1, Math.floor(Number(opts?.seed) || 4011));
  const requestedPlan = opts?.plan || 'straight';
  const wallCfg = {
    kind: 'fortified_wall',
    wallPlan: requestedPlan,
    thickness: odd(clamp(sz.width ?? 7, 5, 11), 5),
    length: odd(clamp(sz.length ?? 19, 11, 35), 11),
    wallHeight: clamp(Math.round(sz.wallHeight ?? 15), 6, 34),
    parapetHeight: clamp(Math.round(sz.roofRise ?? 4), 2, 10),
    seed,
    paletteId: palId,
  };
  const sp = fortifiedWallSpec(wallCfg);
  const planMeta = WALL_PLANS.find((p) => p.id === sp.plan) || WALL_PLANS[1];
  const tier = wallHeightTier(sp.H, sp.T);
  const groupName = planMeta.title;
  const shape = gothicFrame(planMeta.title, [0, 0, 0], {
    ...wallCfg,
    wallPlan: sp.plan,
    name: planMeta.title,
  }, groupName);

  const features = [
    tier.label,
    `${sp.T}-block thick volume`,
    'Vertical block gradient',
  ];
  if (tier.galleries >= 1) features.push(tier.galleries >= 2 ? '2 vaulted patrol galleries' : 'Vaulted patrol gallery');
  if (tier.blindArches) features.push('Recessed blind arches');
  if (tier.pinnacles) features.push('Buttress spire pinnacles');
  if (sp.bastions.length) features.push(`${sp.bastions.length} flanking bastion${sp.bastions.length > 1 ? 's' : ''}`);
  if (sp.gate) features.push('Iron-bar portcullis gate');
  if (sp.plan === 'stepped') features.push('Terraced hillside stairs');
  features.push(`${sp.connectors.length} flush connectors`);

  return {
    shapes: [shape],
    meta: { plan: sp.plan, planLabel: planMeta.title, seed: sp.seed, features },
  };
}

// ---------------------------------------------------------------- Standalone Inn 1: Gothic Roadside Taproom
function buildGothicTaproom(sz, m, palId = 'dark-gothic') {
  const W = odd(sz.width, 11);
  const L = odd(sz.length, 15);
  const H = Math.max(8, Math.round(sz.wallHeight));
  const R = Math.max(6, Math.round(sz.roofRise));
  const t = 1.5;

  const gH = Math.max(4, Math.round(H * 0.5));
  const uH = Math.max(4, H - gH);
  const upperW = W + 2;
  const upperL = L + 2;
  const cellarW = odd(Math.max(5, Math.round(W * 0.52)), 5);
  const cellarL = odd(Math.max(7, Math.round(L * 0.46)), 7);
  const cellarH = Math.max(5, gH + 1);
  const cellarR = Math.max(4, Math.round(R * 0.62));
  const cellarX = -(W / 2 + cellarL / 2 - 1);
  const cellarZ = Math.round(-L * 0.16);
  const out = [];

  // 1. Foundation Plinths
  out.push(box('Taproom foundation', m.trim, [0, 0.5, 0], [W + 2, 1, L + 2], 'Foundation'));
  out.push(box('Cellar annex foundation', m.trim, [cellarX, 0.5, cellarZ], [cellarL + 2, 1, cellarW + 2], 'Foundation'));

  // 2. Dark Stone Ground Taproom + Timber-Collared Jettied Upper Loft
  out.push(box('Taproom stone ground walls', m.wall, [0, 1 + gH / 2, 0], [W, gH, L], 'Taproom Hall'));
  out.push(carve('box', 'Taproom tavern hall interior', [0, 1 + gH / 2, 0], [W - 2 * t, gH + 0.5, L - 2 * t], 'Taproom Hall'));
  out.push(box('Jettied oak timber collar', m.wood, [0, 1 + gH + 0.4, 0], [upperW + 0.6, 0.8, upperL + 0.6], 'Taproom Hall'));
  out.push(box('Upper inn guest loft', m.infill, [0, 1 + gH + uH / 2, 0], [upperW, uH, upperL], 'Taproom Hall'));
  out.push(carve('box', 'Upper guest loft interior', [0, 1 + gH + uH / 2, 0], [upperW - 2 * t, uH + 0.5, upperL - 2 * t], 'Taproom Hall'));
  out.push(wallVolume('Taproom lower lancet windows', [0, 1, 0], {
    span: W, length: L, wallHeight: gH, stories: 1, baySpacing: 4, recessDepth: 1,
    windowStyle: 'lancet', sides: { front: true, back: true, left: true, right: true },
    skipCenterFront: true, paletteId: palId,
  }, 'Taproom Hall'));
  out.push(wallVolume('Upper loft timbered windows', [0, 1 + gH, 0], {
    span: upperW, length: upperL, wallHeight: uH, stories: 1, baySpacing: 4, recessDepth: 1,
    windowStyle: 'lancet', sides: { front: true, back: true, left: true, right: true },
    paletteId: palId,
  }, 'Taproom Hall'));

  // 3. Side Cask-Cellar Annex
  out.push(box('Cask cellar walls', m.wall, [cellarX, 1 + cellarH / 2, cellarZ], [cellarL, cellarH, cellarW], 'Cellar Annex'));
  out.push(carve('box', 'Cask cellar interior', [cellarX, 1 + cellarH / 2, cellarZ], [Math.max(3, cellarL - 2 * t), cellarH + 0.5, Math.max(3, cellarW - 2 * t)], 'Cellar Annex'));
  out.push(carve('box', 'Taproom-to-cellar doorway', [-(W / 2), 1 + gH / 2, cellarZ], [4, Math.max(3, gH - 1), Math.max(3, cellarW - 3)], 'Cellar Annex'));
  out.push(gothicRoof('Cellar annex roof', m.roof, [cellarX, 1 + cellarH + cellarR / 2, cellarZ], [cellarW + 2, cellarR, cellarL + 2], 'Roof',
    { rotation: [0, 90, 0], params: { point: 1.15, thickness: 2, join: true, innerMat: m.wood } }));
  out.push(gothicFrame('Cellar annex gable & trusses', [cellarX, 1, cellarZ], {
    span: cellarW + 2, rise: cellarR, length: cellarL + 2, wallHeight: cellarH, wallSpan: cellarW,
    thickness: 2, point: 1.15, baySpacing: 4, paletteId: palId,
    interiorBeams: true, interiorRibs: false, exteriorTrim: true, gableEnds: 'back',
    buttresses: 'stepped', lanterns: false,
  }, 'Gothic Framing', { rotation: [0, 90, 0] }));

  // 4. Steep Pointed Taproom Roof, Enclosed Gables, Attic Dormer & Hearth Chimney
  out.push(gothicRoof('Taproom main roof', m.roof, [0, 1 + H + R / 2, 0], [upperW + 2, R, upperL + 2], 'Roof',
    { params: { point: 1.22, thickness: 2, join: true, innerMat: m.wood } }));
  out.push(gothicFrame('Taproom interior beams, gables & buttresses', [0, 1, 0], {
    span: upperW + 2, rise: R, length: upperL + 2, wallHeight: H, wallSpan: upperW,
    thickness: 2, point: 1.22, baySpacing: 4, paletteId: palId,
    interiorBeams: true, interiorRibs: true, exteriorTrim: true, gableEnds: 'both',
    buttresses: 'stepped', lanterns: true,
  }, 'Gothic Framing'));
  out.push(gothicRoof('Taproom attic dormer', m.roof, [upperW * 0.28, 1 + H + R * 0.26, L * 0.14], [3, Math.max(3, Math.round(R * 0.48)), upperW * 0.6], 'Roof',
    { rotation: [0, 90, 0], params: { point: 1.25, thickness: 0, join: true } }));

  // Tall tavern hearth chimney + projecting tavern porch & crest oculus
  const chimH = H + R + 4;
  out.push(box('Tavern hearth chimney', m.trim, [W / 2 - 0.5, 1 + chimH / 2, -L * 0.2], [3, chimH, 3], 'Details'));
  out.push(box('Chimney stone cap', m.wall, [W / 2 - 0.5, 1 + chimH + 0.6, -L * 0.2], [4, 1.2, 4], 'Details'));
  out.push(gothicPortal('Taproom porch entrance', [0, 1, L / 2], '+z', {
    portalStyle: 'manor_porch', portalWidth: 3, portalHeight: Math.max(4, Math.min(5, gH)), paletteId: palId,
  }, 'Openings'));
  const roseD = odd(Math.min(5, Math.max(5, W - 4)), 5);
  out.push(roseWindow('Taproom gable crest oculus', [0, 1 + H + Math.round(R * 0.30), upperL / 2], '+z', roseD, palId, 'Openings'));

  return out;
}

// ---------------------------------------------------------------- Standalone Inn 2: Grand Coaching Inn & Stables
function buildGothicCoachingInn(sz, m, palId = 'dark-gothic') {
  const W = odd(sz.width, 19); // total width across twin wings + central carriage arch
  const L = odd(sz.length, 15);
  const H = Math.max(8, Math.round(sz.wallHeight));
  const R = Math.max(6, Math.round(sz.roofRise));
  const t = 1.5;

  const gH = Math.max(4, Math.round(H * 0.48));
  const uH = Math.max(4, H - gH);
  const wingW = odd(Math.max(7, Math.round(W * 0.34)), 7);
  const bridgeW = odd(Math.max(5, W - 2 * wingW + 2), 5);
  const wingX = bridgeW / 2 + wingW / 2 - 1;
  const archW = odd(Math.max(3, Math.min(5, bridgeW - 2)), 3);
  const oastD = odd(Math.max(5, Math.round(wingW * 0.55)), 5);
  const oastH = Math.round(H + R * 0.4);
  const out = [];

  // 1. Courtyard Foundation Plinth
  out.push(box('Coaching inn plinth', m.trim, [0, 0.5, 0], [W + 2, 1, L + 2], 'Foundation'));

  // 2. Central Drive-Through Vaulted Carriage Archway & Upper Bridge Gallery
  const bridgeL = odd(Math.max(9, Math.round(L * 0.72)), 9);
  out.push(box('Carriage archway piers', m.wall, [0, 1 + gH / 2, 0], [bridgeW, gH, bridgeL], 'Carriage Arch'));
  out.push(box('Upper inn bridge gallery', m.infill, [0, 1 + gH + uH / 2, 0], [bridgeW + 2, uH, bridgeL + 2], 'Carriage Arch'));
  out.push(carve('box', 'Upper bridge interior', [0, 1 + gH + uH / 2, 0], [bridgeW + 1, uH + 0.5, Math.max(3, bridgeL - 1)], 'Carriage Arch'));
  out.push(carve('vault', 'Vaulted coach passage', [0, 1 + gH / 2, 0], [archW, gH, bridgeL + 6], 'Carriage Arch',
    { params: { arch: 'gothic', thickness: 0, point: 1.05, flatten: 0, join: false } }));
  out.push(wallVolume('Bridge gallery windows', [0, 1 + gH, 0], {
    span: bridgeW + 2, length: bridgeL + 2, wallHeight: uH, stories: 1, baySpacing: 4, recessDepth: 1,
    windowStyle: 'lancet', sides: { front: true, back: true, left: false, right: false }, paletteId: palId,
  }, 'Carriage Arch'));
  out.push(gothicRoof('Bridge gallery roof', m.roof, [0, 1 + H + (R - 1) / 2, 0], [bridgeL + 4, Math.max(5, R - 1), bridgeW + 4], 'Roof',
    { rotation: [0, 90, 0], params: { point: 1.18, thickness: 2, join: true, innerMat: m.wood } }));
  out.push(gothicFrame('Bridge roof trusses', [0, 1, 0], {
    span: bridgeL + 4, rise: Math.max(5, R - 1), length: bridgeW + 4, wallHeight: H, wallSpan: bridgeL + 2,
    thickness: 2, point: 1.18, baySpacing: 4, paletteId: palId,
    interiorBeams: true, interiorRibs: false, exteriorTrim: true, gableEnds: 'none',
    buttresses: 'none', lanterns: true,
  }, 'Gothic Framing', { rotation: [0, 90, 0] }));

  // 3. Twin Flanking Wings: West Guest-Hall Wing + East Stables & Brewhouse Wing
  for (const s of [-1, 1]) {
    const lbl = s < 0 ? 'Guest Hall' : 'Stables Wing';
    out.push(box(`${lbl} ground floor`, m.wall, [s * wingX, 1 + gH / 2, 0], [wingW, gH, L], lbl));
    out.push(carve('box', `${lbl} ground interior`, [s * wingX, 1 + gH / 2, 0], [Math.max(3, wingW - 2 * t), gH + 0.5, L - 2 * t], lbl));
    out.push(box(`${lbl} timber collar`, m.wood, [s * wingX, 1 + gH + 0.4, 0], [wingW + 2.4, 0.8, L + 2.4], lbl));
    out.push(box(`${lbl} jettied upper floor`, m.infill, [s * wingX, 1 + gH + uH / 2, 0], [wingW + 2, uH, L + 2], lbl));
    out.push(carve('box', `${lbl} upper interior`, [s * wingX, 1 + gH + uH / 2, 0], [Math.max(3, wingW + 2 - 2 * t), uH + 0.5, L + 2 - 2 * t], lbl));
    out.push(wallVolume(`${lbl} windows`, [s * wingX, 1, 0], {
      span: wingW, length: L, wallHeight: gH, stories: 1, baySpacing: 4, recessDepth: 1,
      windowStyle: 'lancet', sides: { front: true, back: true, left: s < 0, right: s > 0 },
      skipCenterFront: true, paletteId: palId,
    }, lbl));
    out.push(wallVolume(`${lbl} upper gallery windows`, [s * wingX, 1 + gH, 0], {
      span: wingW + 2, length: L + 2, wallHeight: uH, stories: 1, baySpacing: 4, recessDepth: 1,
      windowStyle: 'lancet', sides: { front: true, back: true, left: s < 0, right: s > 0 },
      paletteId: palId,
    }, lbl));
    out.push(gothicRoof(`${lbl} roof`, m.roof, [s * wingX, 1 + H + R / 2, 0], [wingW + 4, R, L + 4], 'Roof',
      { params: { point: 1.22, thickness: 2, join: true, innerMat: m.wood } }));
    out.push(gothicFrame(`${lbl} gables & trusses`, [s * wingX, 1, 0], {
      span: wingW + 4, rise: R, length: L + 4, wallHeight: H, wallSpan: wingW + 2,
      thickness: 2, point: 1.22, baySpacing: 4, paletteId: palId,
      interiorBeams: true, interiorRibs: true, exteriorTrim: true, gableEnds: 'both',
      buttresses: 'stepped', lanterns: true,
    }, 'Gothic Framing'));
  }

  // 4. Conical Oast Brewhouse Turret, Guest Portal, Stables Portal, Bridge Crest Rose & Hearth Chimney
  const oastX = wingX + wingW / 2 + 0.5;
  const oastZ = -L / 2 + 2;
  out.push(tube('Inn oast turret', m.wall, [oastX, 1 + oastH / 2, oastZ], [oastD, oastH, oastD], 1.2, 'Oast Turret'));
  out.push(carve('box', 'Stables-to-oast doorway', [wingX + wingW / 2, 1 + 2, oastZ], [4, 4, 3], 'Oast Turret'));
  out.push(cyl('Oast collar', m.trim, [oastX, 1 + oastH, oastZ], [oastD + 1.2, 1.2, oastD + 1.2], 'Oast Turret'));
  out.push(cone('Oast conical roof', m.roof, [oastX, 1 + oastH + 0.6 + R * 0.55, oastZ], [oastD + 1.5, R * 1.1, oastD + 1.5], 'Oast Turret'));
  out.push(box('Guest wing hearth chimney', m.trim, [-(wingX + wingW / 2), 1 + (H + R + 4) / 2, -L * 0.18], [3, H + R + 4, 3], 'Details'));
  out.push(gothicPortal('Inn main entrance porch', [-wingX, 1, L / 2], '+z', {
    portalStyle: 'manor_porch', portalWidth: 3, portalHeight: Math.max(4, Math.min(5, gH)), paletteId: palId,
  }, 'Openings'));
  out.push(gothicPortal('Stables wing entrance portal', [wingX, 1, L / 2], '+z', {
    portalStyle: 'pointed_gable', portalWidth: 3, portalHeight: Math.max(4, Math.min(5, gH)), paletteId: palId,
  }, 'Openings'));
  out.push(roseWindow('Coaching inn crest rose', [0, 1 + gH + Math.max(2, Math.round(uH * 0.55)), (bridgeL + 2) / 2], '+z', 5, palId, 'Openings'));

  return out;
}

// ---------------------------------------------------------------- Standalone Tower 1: Grand Astrology Observatory Tower
function buildGothicAstrologyTower(sz, m, palId = 'dark-gothic') {
  const drumD = odd(sz.width, 11);
  const deckSpan = odd(Math.max(drumD + 4, Math.round(sz.length)), drumD + 4);
  const drumH = Math.max(14, Math.round(sz.wallHeight));
  const domeH = Math.max(6, Math.round(sz.roofRise));
  const baseH = Math.max(3, Math.round(drumH * 0.18));
  const stD = odd(Math.max(5, Math.round(drumD * 0.44)), 5);
  const stH = Math.round(drumH * 0.88);
  const stX = drumD / 2 + stD / 2 - 1.5;
  const stZ = -Math.round(drumD * 0.22);
  const vestW = odd(Math.max(5, Math.round(drumD * 0.56)), 5);
  const vestL = odd(Math.max(5, Math.round((deckSpan - drumD) * 0.72 + 3)), 5);
  const vestH = Math.max(6, Math.round(drumH * 0.36));
  const vestR = Math.max(4, Math.round(domeH * 0.62));
  const vestZ = drumD / 2 + vestL / 2 - 1.5;
  const out = [];

  // 1. Tiered Circular Stone Base Terrace, Battered Plinth & Approach Staircase
  const vestFrontZ = vestZ + vestL / 2 + 2;
  out.push(cyl('Astrology terrace plinth', m.trim, [0, baseH / 2, 0], [drumD + 4, baseH, drumD + 4], 'Foundation'));
  out.push(box('Vestibule terrace landing', m.trim, [0, baseH / 2, (vestFrontZ + drumD / 2 - 2) / 2], [vestW + 2, baseH, Math.max(4, vestFrontZ - (drumD / 2 - 2))], 'Foundation'));
  addSteps(out, 'Observatory approach', m.trim, 0, vestFrontZ, baseH, Math.max(5, vestW), '+z', 'Foundation');
  out.push(cyl('Upper battered base ring', m.wall, [0, baseH + 1, 0], [drumD + 2, 2, drumD + 2], 'Foundation'));

  // 2. Soaring Cylindrical Observatory Drum with Belt Stringcourses & Stargazing Windows
  out.push(tube('Observatory main drum', m.wall, [0, baseH + (drumH - baseH) / 2, 0], [drumD, drumH - baseH, drumD], 1.6, 'Observatory Tower'));
  out.push(carve('cylinder', 'Observatory drum floor clearing', [0, baseH + (drumH - baseH) / 2, 0], [Math.max(3, drumD - 3.2), drumH - baseH - 1, Math.max(3, drumD - 3.2)], 'Observatory Tower'));
  out.push(cyl('Lower astral belt ring', m.trim, [0, Math.round(drumH * 0.42), 0], [drumD + 1.4, 1, drumD + 1.4], 'Observatory Tower'));
  out.push(cyl('Upper astral belt ring', m.trim, [0, Math.round(drumH * 0.72), 0], [drumD + 1.4, 1, drumD + 1.4], 'Observatory Tower'));
  // Carve cardinal arched star-viewing windows in upper drum
  const winH = Math.max(4, Math.round(drumH * 0.22));
  const winY = Math.round(drumH * 0.78);
  out.push(carve('vault', 'South viewing lancet', [0, winY, drumD / 2], [3, winH, 4], 'Observatory Tower'));
  out.push(carve('vault', 'North viewing lancet', [0, winY, -drumD / 2], [3, winH, 4], 'Observatory Tower'));
  out.push(carve('vault', 'West viewing lancet', [-drumD / 2, winY, 0], [3, winH, 4], 'Observatory Tower', { rotation: [0, 90, 0] }));

  // 3. Corbelled Wide Star-Gazing Observation Deck, Parapet & Hollow Hemispherical Dome
  out.push(cyl('Corbelled deck bracket', m.trim, [0, drumH - 0.5, 0], [drumD + 2, 1.2, drumD + 2], 'Observation Deck'));
  out.push(cyl('Star-gazing deck platform', m.trim, [0, drumH + 0.6, 0], [drumD + 3.6, 1.2, drumD + 3.6], 'Observation Deck'));
  out.push(tube('Star-deck parapet wall', m.trim, [0, drumH + 2.0, 0], [drumD + 3.6, 1.8, drumD + 3.6], 1, 'Observation Deck'));
  out.push(dome('Celestial observatory dome', m.roof, [0, drumH + 1.2 + domeH / 2, 0], [drumD + 1, domeH, drumD + 1], 1.5, 'Dome'));
  out.push(cyl('Zenith astrolabe lantern', m.trim, [0, drumH + 1.2 + domeH + 0.8, 0], [3, 2, 3], 'Dome'));
  out.push(cone('Astrolabe zenith finial', m.trim, [0, drumH + 1.2 + domeH + 3.8, 0], [2.4, 4.4, 2.4], 'Dome'));

  // 4. Attached Slender Spiral Stair Turret (+X)
  out.push(tube('Spiral stair turret', m.infill, [stX, baseH + (stH - baseH) / 2, stZ], [stD, stH - baseH, stD], 1.1, 'Stair Turret'));
  out.push(cyl('Stair turret cornice', m.trim, [stX, stH, stZ], [stD + 1.2, 1.2, stD + 1.2], 'Stair Turret'));
  out.push(cone('Stair turret spire', m.roof, [stX, stH + 0.6 + domeH * 0.52, stZ], [stD + 1.4, domeH * 1.04, stD + 1.4], 'Stair Turret'));
  out.push(carve('box', 'Tower-to-stair passage', [drumD / 2 - 0.5, baseH + 2.5, stZ], [5, 5, Math.max(2, stD - 2)], 'Stair Turret'));

  // 5. Projecting Entrance Vestibule (+Z) with Pointed Portal & Celestial Rose Window
  out.push(box('Observatory entrance vestibule', m.infill, [0, baseH + vestH / 2, vestZ], [vestW, vestH, vestL], 'Entrance'));
  out.push(carve('box', 'Vestibule interior', [0, baseH + vestH / 2, vestZ - 1.5], [Math.max(3, vestW - 2.4), vestH + 0.5, vestL + 3], 'Entrance'));
  out.push(gothicRoof('Vestibule gable roof', m.roof, [0, baseH + vestH + vestR / 2, vestZ], [vestW + 2, vestR, vestL + 2], 'Roof',
    { params: { point: 1.25, thickness: 2, join: true, innerMat: m.wood } }));
  out.push(gothicFrame('Vestibule gable framing', [0, baseH, vestZ], {
    span: vestW + 2, rise: vestR, length: vestL + 2, wallHeight: vestH, wallSpan: vestW,
    thickness: 2, point: 1.25, baySpacing: 4, paletteId: palId,
    interiorBeams: true, interiorRibs: false, exteriorTrim: true, gableEnds: 'front',
    buttresses: 'stepped', lanterns: true,
  }, 'Gothic Framing'));
  out.push(gothicPortal('Observatory star portal', [0, baseH, vestZ + vestL / 2], '+z', {
    portalStyle: 'pointed_gable', portalWidth: 3, portalHeight: Math.max(4, Math.min(5, vestH - 1)), paletteId: palId,
  }, 'Openings'));
  out.push(roseWindow('Celestial rose oculus', [0, Math.round(drumH * 0.54), drumD / 2], '+z', odd(Math.min(7, Math.max(5, drumD - 4)), 5), palId, 'Openings'));

  return out;
}

// ---------------------------------------------------------------- Standalone Tower 2: Grand Gothic Clocktower Belfry
function buildGothicClocktower(sz, m, palId = 'dark-gothic') {
  const baseW = odd(sz.width, 9);
  const baseL = odd(sz.length, 9);
  const towerW = odd(Math.max(7, Math.min(baseW, baseL) - 2), 7);
  const H = Math.max(16, Math.round(sz.wallHeight));
  const spireH = Math.max(8, Math.round(sz.roofRise));
  const baseH = Math.max(4, Math.round(H * 0.24));
  const lantW = odd(Math.max(5, towerW - 2), 5);
  const lantH = Math.max(4, Math.round(H * 0.16));
  const out = [];

  // 1. Battered Civic Plinth & Lower Porch Base
  out.push(box('Clocktower terrace plinth', m.trim, [0, 1, 0], [baseW + 2, 2, baseL + 2], 'Base'));
  out.push(box('Clocktower lower base hall', m.wall, [0, 2 + baseH / 2, 0], [baseW, baseH, baseL], 'Base'));
  out.push(carve('box', 'Clocktower lower foyer', [0, 2 + baseH / 2, 0], [baseW - 3, baseH, baseL - 3], 'Base'));
  out.push(wallVolume('Base buttresses & lancets', [0, 2, 0], {
    span: baseW, length: baseL, wallHeight: baseH, stories: 1, baySpacing: 4, recessDepth: 1,
    windowStyle: 'lancet', skipCenterFront: true, paletteId: palId,
  }, 'Base'));

  // 2. Soaring Square Belfry & Clock Shaft with Corner Buttresses & Pinnacles
  out.push(box('Clocktower main shaft', m.wall, [0, 2 + H / 2, 0], [towerW, H, towerW], 'Clock Shaft'));
  out.push(carve('box', 'Clocktower stair core', [0, 2 + H / 2, 0], [Math.max(3, towerW - 2.8), H - 1, Math.max(3, towerW - 2.8)], 'Clock Shaft'));
  out.push(towerDetails('Clocktower corner buttresses & pinnacles', [0, 2, 0], {
    span: towerW, wallHeight: H, paletteId: palId,
  }, 'Clock Shaft'));

  // 3. Four-Sided Stained-Glass Clock-Face Rose Windows (+Z, -Z, +X, -X)
  const clockDiam = odd(Math.min(7, Math.max(5, towerW - 2)), 5);
  const clockY = 2 + Math.round(H * 0.66);
  out.push(roseWindow('South clock face', [0, clockY, towerW / 2], '+z', clockDiam, palId, 'Clock Faces'));
  out.push(roseWindow('North clock face', [0, clockY, -towerW / 2], '-z', clockDiam, palId, 'Clock Faces'));
  out.push(roseWindow('East clock face', [towerW / 2, clockY, 0], '+x', clockDiam, palId, 'Clock Faces'));
  out.push(roseWindow('West clock face', [-towerW / 2, clockY, 0], '-x', clockDiam, palId, 'Clock Faces'));

  // 4. Overhanging Corbelled Belfry Collar, Tiered Lantern & Soaring Needle Spire
  out.push(box('Belfry overhang gallery', m.trim, [0, 2 + H + 0.8, 0], [towerW + 2, 1.6, towerW + 2], 'Spire'));
  out.push(box('Belfry lantern stage', m.infill, [0, 2 + H + 1.6 + lantH / 2, 0], [lantW, lantH, lantW], 'Spire'));
  out.push(carve('vault', 'Lantern bell arch NS', [0, 2 + H + 1.6 + lantH / 2, 0], [Math.max(2, lantW - 2), Math.max(3, lantH - 1), lantW + 2], 'Spire'));
  out.push(carve('vault', 'Lantern bell arch EW', [0, 2 + H + 1.6 + lantH / 2, 0], [Math.max(2, lantW - 2), Math.max(3, lantH - 1), lantW + 2], 'Spire', { rotation: [0, 90, 0] }));
  out.push(pyr('Clocktower main needle spire', m.roof, [0, 2 + H + 1.6 + lantH + spireH / 2, 0], [lantW + 1.2, spireH, lantW + 1.2], 'Spire'));

  // 5. Pointed Entrance Portal
  out.push(gothicPortal('Clocktower entrance portal', [0, 2, baseL / 2], '+z', {
    portalStyle: 'pointed_gable', portalWidth: 3, portalHeight: Math.max(4, Math.min(5, baseH)), paletteId: palId,
  }, 'Openings'));

  return out;
}

// ---------------------------------------------------------------- Standalone Guild 1: Gothic Merchant Guildhall
function buildGothicGuildhall(sz, m, palId = 'dark-gothic') {
  const W = odd(sz.width, 19);
  const L = odd(sz.length, 13);
  const H = Math.max(9, Math.round(sz.wallHeight));
  const R = Math.max(6, Math.round(sz.roofRise));
  const t = 1.5;

  const loggiaH = Math.max(4, Math.round(H * 0.44));
  const pavW = odd(Math.max(7, Math.round(W * 0.28)), 7);
  const pavL = odd(Math.max(L + 2, Math.round(L * 1.18)), L + 2);
  const pavX = W / 2 - pavW / 2 + 1;
  const out = [];

  // 1. Civic Plinth
  out.push(box('Guildhall terrace plinth', m.trim, [0, 0.5, 0], [W + 4, 1, pavL + 2], 'Foundation'));

  // 2. Central Symmetrical Guildhall with Open Vaulted Market Loggia
  out.push(box('Guildhall main hall', m.wall, [0, 1 + H / 2, 0], [W, H, L], 'Guildhall'));
  out.push(carve('box', 'Guildhall grand hall interior', [0, 1 + H / 2, 0], [W - 2 * t, H + 0.5, L - 2 * t], 'Guildhall'));
  const arcadeW = Math.max(2.5, Math.min(3.5, Math.round((W - 2 * pavW) / 4)));
  for (const s of [-1, 1]) {
    const ax = s * Math.max(4, Math.round((W - pavW) * 0.22));
    out.push(carve('vault', s < 0 ? 'West front loggia arch' : 'East front loggia arch', [ax, 1 + loggiaH / 2, L / 2], [arcadeW, loggiaH, 5], 'Market Loggia'));
    out.push(carve('vault', s < 0 ? 'West rear loggia arch' : 'East rear loggia arch', [ax, 1 + loggiaH / 2, -L / 2], [arcadeW, loggiaH, 5], 'Market Loggia'));
  }
  out.push(wallVolume('Guildhall council lancet facade', [0, 1 + loggiaH, 0], {
    span: W, length: L, wallHeight: H - loggiaH, stories: 1, baySpacing: 4, recessDepth: 1,
    windowStyle: 'lancet', gargoyles: true,
    sides: { front: true, back: true, left: false, right: false },
    skipCenterFront: true, paletteId: palId,
  }, 'Guildhall'));

  // 3. Twin Projecting Gabled Corner Guild Pavilions
  for (const s of [-1, 1]) {
    const lbl = s < 0 ? 'West' : 'East';
    out.push(box(`${lbl} guild pavilion`, m.infill, [s * pavX, 1 + (H + 1) / 2, 0], [pavW, H + 1, pavL], 'Pavilions'));
    out.push(carve('box', `${lbl} pavilion interior`, [s * pavX, 1 + (H + 1) / 2, 0], [Math.max(3, pavW - 2 * t), H + 1.5, Math.max(3, pavL - 2 * t)], 'Pavilions'));
    out.push(carve('box', `${lbl} pavilion archway`, [s * (pavX - pavW / 2), 1 + H / 2, 0], [4, H - 1, Math.max(3, L - 4)], 'Pavilions'));
    out.push(wallVolume(`${lbl} pavilion lancets`, [s * pavX, 1, 0], {
      span: pavW, length: pavL, wallHeight: H + 1, stories: 2, baySpacing: 4, recessDepth: 1,
      windowStyle: 'lancet', sides: { front: true, back: true, left: s < 0, right: s > 0 }, paletteId: palId,
    }, 'Pavilions'));
    out.push(gothicRoof(`${lbl} pavilion roof`, m.roof, [s * pavX, 1 + H + 1 + R / 2, 0], [pavW + 2, R, pavL + 2], 'Roof',
      { params: { point: 1.25, thickness: 2, join: true, innerMat: m.wood } }));
    out.push(gothicFrame(`${lbl} pavilion gables & trusses`, [s * pavX, 1, 0], {
      span: pavW + 2, rise: R, length: pavL + 2, wallHeight: H + 1, wallSpan: pavW,
      thickness: 2, point: 1.25, baySpacing: 4, paletteId: palId,
      interiorBeams: true, interiorRibs: false, exteriorTrim: true, gableEnds: 'both',
      buttresses: 'stepped', lanterns: false,
    }, 'Gothic Framing'));
  }

  // 4. Main Guildhall Vaulted Roof, Interior Timber Trusses & Slender Civic Flèche
  const mainRoofLen = Math.max(5, Math.round(2 * pavX));
  out.push(gothicRoof('Guildhall vaulted roof', m.roof, [0, 1 + H + R / 2, 0], [L + 2, R, mainRoofLen], 'Roof',
    { rotation: [0, 90, 0], params: { point: 1.22, thickness: 2, join: true, innerMat: m.wood } }));
  out.push(gothicFrame('Guildhall interior trusses', [0, 1, 0], {
    span: L + 2, rise: R, length: mainRoofLen, wallHeight: H, wallSpan: L,
    thickness: 2, point: 1.22, baySpacing: 5, paletteId: palId,
    interiorBeams: true, interiorRibs: true, exteriorTrim: true, gableEnds: 'none',
    buttresses: 'none', lanterns: true,
  }, 'Gothic Framing', { rotation: [0, 90, 0] }));
  out.push(pyr('Guildhall civic flèche', m.trim, [0, 1 + H + R * 0.78 + R * 0.52, 0], [3, R * 1.05, 3], 'Roof'));

  // 5. Grand Central Civic Portal & Heraldic Guild Rose Window
  out.push(gothicPortal('Guildhall civic portal', [0, 1, L / 2], '+z', {
    portalStyle: 'pointed_gable', portalWidth: 3, portalHeight: Math.max(4, Math.min(6, loggiaH + 1)), paletteId: palId,
  }, 'Openings'));
  out.push(roseWindow('Guild heraldic rose', [0, 1 + Math.round(loggiaH + (H - loggiaH) * 0.55), L / 2], '+z', 5, palId, 'Openings'));

  return out;
}

// ---------------------------------------------------------------- Standalone Guild 2: Gothic Vaulted Scriptorium Library
function buildGothicScriptorium(sz, m, palId = 'dark-gothic') {
  const W = odd(sz.width, 13);
  const L = odd(sz.length, 21);
  const H = Math.max(10, Math.round(sz.wallHeight));
  const R = Math.max(7, Math.round(sz.roofRise));
  const t = 1.5;

  const alcoveW = odd(Math.max(5, Math.round(L * 0.34)), 5);
  const alcoveD = odd(Math.max(5, Math.round(W * 0.38)), 5);
  const alcoveH = Math.max(6, Math.round(H * 0.68));
  const alcoveR = Math.max(5, Math.round(R * 0.56));
  const alcoveX = W / 2 + alcoveD / 2 - 1;
  const out = [];

  // 1. Elevated Scholars' Terrace Plinth
  out.push(box('Scriptorium terrace plinth', m.trim, [0, 1, 0], [W + 6, 2, L + 4], 'Foundation'));

  // 2. Tall Double-Story Vaulted Reading Hall Nave
  out.push(box('Scriptorium reading hall walls', m.wall, [0, 2 + H / 2, 0], [W, H, L], 'Reading Hall'));
  out.push(carve('box', 'Scriptorium reading interior', [0, 2 + H / 2, 0], [W - 2 * t, H + 0.5, L - 2 * t], 'Reading Hall'));
  const alcoveSkipZ = [-alcoveW / 2 - 0.5, alcoveW / 2 + 0.5];
  out.push(wallVolume('Scriptorium 2-tier lancets', [0, 2, 0], {
    span: W, length: L, wallHeight: H, stories: 2, baySpacing: 4, recessDepth: 2,
    windowStyle: 'lancet', gargoyles: true,
    sides: { front: true, back: true, left: true, right: true },
    skipCenterFront: true, skipCenterBack: true,
    skipRanges: {
      left: [{ min: alcoveSkipZ[0], max: alcoveSkipZ[1], maxY: alcoveH + 2 }],
      right: [{ min: alcoveSkipZ[0], max: alcoveSkipZ[1], maxY: alcoveH + 2 }],
    },
    paletteId: palId,
  }, 'Reading Hall'));

  // 3. Twin Flanking Archive Study Alcoves (East & West)
  for (const s of [-1, 1]) {
    const lbl = s < 0 ? 'West' : 'East';
    out.push(box(`${lbl} archive alcove`, m.infill, [s * alcoveX, 2 + alcoveH / 2, 0], [alcoveD, alcoveH, alcoveW], 'Archive Alcoves'));
    out.push(carve('box', `${lbl} archive interior`, [s * alcoveX, 2 + alcoveH / 2, 0], [Math.max(2.5, alcoveD - 2), alcoveH + 0.5, Math.max(3, alcoveW - 2.5)], 'Archive Alcoves'));
    out.push(carve('box', `${lbl} archive doorway`, [s * (W / 2), 2 + alcoveH / 2, 0], [4, alcoveH - 1, Math.max(3, alcoveW - 3)], 'Archive Alcoves'));
    out.push(gothicRoof(`${lbl} archive roof`, m.roof, [s * alcoveX, 2 + alcoveH + alcoveR / 2, 0], [alcoveW + 2, alcoveR, alcoveD + 2], 'Roof',
      { rotation: [0, 90, 0], params: { point: 1.2, thickness: 2, join: true, innerMat: m.wood } }));
    out.push(gothicFrame(`${lbl} archive gable & trusses`, [s * alcoveX, 2, 0], {
      span: alcoveW + 2, rise: alcoveR, length: alcoveD + 2, wallHeight: alcoveH, wallSpan: alcoveW,
      thickness: 2, point: 1.2, baySpacing: 4, paletteId: palId,
      interiorBeams: true, interiorRibs: false, exteriorTrim: true, gableEnds: s < 0 ? 'back' : 'front',
      buttresses: 'stepped', lanterns: false,
    }, 'Gothic Framing', { rotation: [0, 90, 0] }));
  }

  // 4. Soaring Dual-Layer Vaulted Roof, Flying Buttresses & Central Scholars' Flèche
  out.push(gothicRoof('Scriptorium vaulted roof', m.roof, [0, 2 + H + R / 2, 0], [W + 2, R, L + 2], 'Roof',
    { params: { point: 1.28, thickness: 2, join: true, innerMat: m.wood } }));
  out.push(gothicFrame('Scriptorium trusses & flying buttresses', [0, 2, 0], {
    span: W + 2, rise: R, length: L + 2, wallHeight: H, wallSpan: W,
    thickness: 2, point: 1.28, baySpacing: 5, paletteId: palId,
    interiorBeams: true, interiorRibs: true, exteriorTrim: true, gableEnds: 'both',
    buttresses: 'flying', buttressGap: 2, pilasterMinY: H - 1, skipButtressZRanges: [alcoveSkipZ],
    lanterns: true,
  }, 'Gothic Framing'));
  out.push(pyr('Scriptorium lantern flèche', m.trim, [0, 2 + H + R * 0.78 + R * 0.55, 0], [3, R * 1.1, 3], 'Roof'));

  // 5. Cloister Entrance Portal & Twin Reading-Hall Rose Windows (Front + Rear)
  out.push(gothicPortal('Scriptorium grand portal', [0, 2, L / 2], '+z', {
    portalStyle: 'pointed_gable', portalWidth: 3, portalHeight: Math.max(4, Math.min(6, Math.round(H * 0.5))), paletteId: palId,
  }, 'Openings'));
  const roseD = odd(Math.min(7, Math.max(5, W - 4)), 5);
  out.push(roseWindow('Front reading hall rose', [0, 2 + Math.round(H * 0.68), L / 2], '+z', roseD, palId, 'Openings'));
  out.push(roseWindow('Rear archive rose', [0, 2 + Math.round(H * 0.64), -L / 2], '-z', roseD, palId, 'Openings'));

  return out;
}

const WALL_SLIDERS = {
  defaults: { width: 7, length: 19, wallHeight: 15, roofRise: 4 },
  limits: { width: [5, 11], length: [11, 35], wallHeight: [6, 34], roofRise: [2, 10] },
  labels: { width: 'Wall thickness', length: 'Segment span', wallHeight: 'Wall height', roofRise: 'Parapet / bastion height' },
};

export const LAYOUTS = [
  {
    id: 'gothic-wall-kit',
    style: 'gothic',
    category: 'wall',
    name: 'Fortified Wall Generator',
    subtitle: 'Connectable Flat, L, T, 45° Diag, S-Chicane, U-Bastion, Gate & Stepped walls',
    desc: 'Modular thick fortified wall kit with organic vertical stone gradients, battered plinths, recessed blind arches, machicolations, walkable wall-walks and height-adaptive vaulted patrol galleries. Uncheck "Replace current build" to snap segments flush together.',
    ...WALL_SLIDERS,
    randomizable: true,
    defaultSeed: 4011,
    defaultPlan: 'random',
    plans: WALL_PLANS,
    randomTitle: 'Wall segment shape',
    build: (sz, m, palId, opts) => buildFortifiedWallLayout(sz, m, palId, {
      seed: opts?.seed ?? 4011,
      plan: opts?.plan ?? 'random',
    }),
  },
  {
    id: 'gothic-wall-straight',
    style: 'gothic',
    category: 'wall',
    name: 'Flat Curtain Wall',
    subtitle: 'Thick straight rampart · battered plinth, blind arches & vertical gradient',
    desc: 'Thick straight fortified curtain wall with smooth bottom-to-top weathered stone gradient, rhythmic stepped buttresses, deep Gothic blind arches, inner relieving arches and flush open connectors on both ends.',
    ...WALL_SLIDERS,
    build: (sz, m, palId) => buildFortifiedWallLayout(sz, m, palId, { seed: 4101, plan: 'straight' }),
  },
  {
    id: 'gothic-wall-l-corner',
    style: 'gothic',
    category: 'wall',
    name: 'L-Corner Bastion Wall',
    subtitle: '90° fortified corner · projecting round drum bastion & open walk',
    desc: 'Right-angle fortified wall corner anchored by a projecting cylindrical corner bastion drum, wrap-around machicolations, vertical stone gradient and open West & South connectors.',
    ...WALL_SLIDERS,
    defaults: { width: 7, length: 19, wallHeight: 16, roofRise: 4 },
    build: (sz, m, palId) => buildFortifiedWallLayout(sz, m, palId, { seed: 4111, plan: 'l-corner' }),
  },
  {
    id: 'gothic-wall-t-junction',
    style: 'gothic',
    category: 'wall',
    name: 'T-Junction Fortified Hub',
    subtitle: '3-way curtain wall junction · forward bastion drum & intersecting walks',
    desc: 'Three-way fortified wall hub linking East–West outer curtain walls with a perpendicular inner bailey divider wall, crowned by a forward bastion drum and 3 flush open connectors.',
    ...WALL_SLIDERS,
    defaults: { width: 7, length: 21, wallHeight: 16, roofRise: 4 },
    build: (sz, m, palId) => buildFortifiedWallLayout(sz, m, palId, { seed: 4127, plan: 't-junction' }),
  },
  {
    id: 'gothic-wall-diagonal',
    style: 'gothic',
    category: 'wall',
    name: '45° Angled Curtain Wall',
    subtitle: 'Diagonal chamfered curtain · mitered battlements & flush axis stubs',
    desc: '45-degree angled curtain wall segment with short orthogonal end stubs so diagonal castle perimeters still snap cleanly onto straight, corner, or gatehouse wall runs.',
    ...WALL_SLIDERS,
    defaults: { width: 7, length: 21, wallHeight: 15, roofRise: 4 },
    build: (sz, m, palId) => buildFortifiedWallLayout(sz, m, palId, { seed: 4139, plan: 'diagonal' }),
  },
  {
    id: 'gothic-wall-chicane',
    style: 'gothic',
    category: 'wall',
    name: 'S-Curve Chicane Wall',
    subtitle: 'Offset S-jog defensive wall · flanking shoulder bastion & enfilade fire',
    desc: 'Dynamic S-shaped chicane curtain wall that jogs laterally across uneven terrain with a projecting shoulder bastion to cover the angled flank with arrow slits and machicolations.',
    ...WALL_SLIDERS,
    defaults: { width: 7, length: 21, wallHeight: 16, roofRise: 4 },
    build: (sz, m, palId) => buildFortifiedWallLayout(sz, m, palId, { seed: 4153, plan: 's-curve' }),
  },
  {
    id: 'gothic-wall-bastion',
    style: 'gothic',
    category: 'wall',
    name: 'U-Salient Artillery Bastion',
    subtitle: 'Projecting trapezoid bastion · twin corner drums & crossfire flanks',
    desc: 'Bold forward-projecting U-salient wall bastion with beveled enfilade flanks, twin corner turret drums and an extra-deep defensive wall-walk — connects cleanly inline with flat curtain walls.',
    ...WALL_SLIDERS,
    defaults: { width: 7, length: 23, wallHeight: 18, roofRise: 5 },
    build: (sz, m, palId) => buildFortifiedWallLayout(sz, m, palId, { seed: 4177, plan: 'u-bastion' }),
  },
  {
    id: 'gothic-wall-gate',
    style: 'gothic',
    category: 'wall',
    name: 'Portcullis Gate Wall',
    subtitle: 'Inline vaulted road arch · iron-bar portcullis & projecting cheek piers',
    desc: 'Thick curtain wall pierced by a vaulted Gothic archway, iron-bar portcullis grille, chiseled archivolts and heavy projecting gate cheek-piers — snaps seamlessly into any wall perimeter.',
    ...WALL_SLIDERS,
    defaults: { width: 7, length: 21, wallHeight: 16, roofRise: 4 },
    build: (sz, m, palId) => buildFortifiedWallLayout(sz, m, palId, { seed: 4201, plan: 'gate-wall' }),
  },
  {
    id: 'gothic-wall-stepped',
    style: 'gothic',
    category: 'wall',
    name: 'Terraced Hillside Wall',
    subtitle: '3-tier ascending rampart · walkable wall-walk stairs & height gradient',
    desc: 'Stepped mountain-ridge curtain wall rising cleanly across three fortified terraces with built-in stone wall-walk staircases, weathered vertical block gradient and height-adaptive masonry.',
    ...WALL_SLIDERS,
    defaults: { width: 7, length: 23, wallHeight: 14, roofRise: 5 },
    build: (sz, m, palId) => buildFortifiedWallLayout(sz, m, palId, { seed: 4219, plan: 'stepped' }),
  },
  {
    id: 'gothic-fusion-generator',
    style: 'gothic',
    category: 'fusion',
    name: 'Gothic Fusion Generator',
    subtitle: 'Randomizable Castle×Cathedral, Manor×Taproom, Observatory, Guildhall & Gatehouse',
    desc: 'Procedural architectural fusion generator that blends classic Gothic archetypes into unique hybrid landmarks — shuffle between Fortified Abbey-Citadels, Manor Taprooms, Astral Observatories, Guildhall Clocktowers & Canal Gatehouses.',
    defaults: { width: 21, length: 21, wallHeight: 11, roofRise: 9 },
    limits: { width: [15, 41], length: [15, 45], wallHeight: [9, 24], roofRise: [6, 22] },
    labels: { width: 'Build width', length: 'Build depth', wallHeight: 'Wall height', roofRise: 'Roof arch rise' },
    randomizable: true,
    defaultSeed: 3071,
    defaultPlan: 'random',
    plans: FUSION_PLANS,
    randomTitle: 'Fusion archetype',
    build: (sz, m, palId, opts) => buildProceduralGothicFusion(sz, m, palId, {
      seed: opts?.seed ?? 3071,
      plan: opts?.plan ?? 'random',
    }),
  },
  {
    id: 'gothic-cathedral-castle',
    style: 'gothic',
    category: 'fusion',
    name: 'Fortified Abbey-Citadel',
    subtitle: 'Castle × Cathedral · machicolated bastion, twin bell towers & flying buttresses',
    desc: 'Warrior-monk fortress abbey fusing a machicolated dark-stone curtain bastion and iron-bar portcullis gate with a soaring cruciform Gothic cathedral nave, flying buttresses, rose window & twin pinnacled bell towers.',
    defaults: { width: 25, length: 29, wallHeight: 11, roofRise: 10 },
    limits: { width: [19, 49], length: [23, 59], wallHeight: [9, 26], roofRise: [7, 24] },
    labels: { width: 'Bastion width', length: 'Bastion length', wallHeight: 'Wall scale height', roofRise: 'Nave roof rise' },
    build: buildCathedralCastleFusion,
  },
  {
    id: 'gothic-manor-taproom',
    style: 'gothic',
    category: 'fusion',
    name: 'Gothic Manor Taproom & Inn',
    subtitle: 'Manor × Coaching Inn · vaulted carriage arch, jettied story & oast turret',
    desc: 'Atmospheric Gothic nobleman’s tavern & coaching inn combining a stone taproom ground floor, overhanging jettied upper guest gallery, drive-through vaulted carriage archway, L-wing brewhouse, conical oast turret & massive hearth chimney.',
    defaults: { width: 15, length: 21, wallHeight: 10, roofRise: 9 },
    limits: { width: [13, 31], length: [19, 43], wallHeight: [8, 20], roofRise: [6, 20] },
    labels: { width: 'Taproom width', length: 'Taproom length', wallHeight: 'Wall height', roofRise: 'Roof arch rise' },
    build: buildManorTaproomFusion,
  },
  {
    id: 'gothic-observatory-abbey',
    style: 'gothic',
    category: 'fusion',
    name: 'Astral Scriptorium & Observatory',
    subtitle: 'Observatory × Abbey · hemispherical star-dome, viewing deck & library nave',
    desc: 'Scholar’s dark-stone Gothic observatory fusing a tall cylindrical drum tower, corbelled star-gazing parapet and hollow hemispherical dome with a 2-story flying-buttress scriptorium library, spiral stair turret & celestial rose windows.',
    defaults: { width: 15, length: 23, wallHeight: 11, roofRise: 9 },
    limits: { width: [13, 29], length: [19, 47], wallHeight: [9, 24], roofRise: [6, 20] },
    labels: { width: 'Wing / drum scale', length: 'Scriptorium length', wallHeight: 'Library height', roofRise: 'Dome & roof rise' },
    build: buildObservatoryAbbeyFusion,
  },
  {
    id: 'gothic-guildhall-clocktower',
    style: 'gothic',
    category: 'fusion',
    name: 'Gothic Guildhall & Clocktower',
    subtitle: 'Civic Guildhall × Belfry · open market loggia, twin pavilions & clock roses',
    desc: 'Grand medieval Flemish-Gothic merchant guildhall featuring vaulted ground-floor market loggia arches, twin projecting gabled corner pavilions and a soaring central clocktower with circular stained-glass clock-face rose windows.',
    defaults: { width: 25, length: 15, wallHeight: 11, roofRise: 9 },
    limits: { width: [19, 51], length: [13, 31], wallHeight: [9, 24], roofRise: [6, 20] },
    labels: { width: 'Guildhall span', length: 'Hall depth', wallHeight: 'Hall wall height', roofRise: 'Roof & spire scale' },
    build: buildGuildhallClocktowerFusion,
  },
  {
    id: 'gothic-gatehouse-bridge',
    style: 'gothic',
    category: 'fusion',
    name: 'Fortified Canal Gatehouse',
    subtitle: 'Bridge Gatehouse × Fortress · vaulted waterway arch, dual portcullis & towers',
    desc: 'Monumental fortified bridge gatehouse spanning a wide carved Gothic road or canal archway, guarded by front & rear iron-bar portcullis gates, twin pinnacled bastion towers, machicolated barbican gallery & curtain wall stubs.',
    defaults: { width: 25, length: 15, wallHeight: 11, roofRise: 9 },
    limits: { width: [19, 49], length: [13, 31], wallHeight: [9, 24], roofRise: [6, 20] },
    labels: { width: 'Gatehouse span', length: 'Passage depth', wallHeight: 'Bridge wall height', roofRise: 'Tower & roof rise' },
    build: buildGatehouseBridgeFusion,
  },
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
    defaultPlan: 'random',
    plans: MANOR_PLANS,
    randomTitle: 'Manor layout',
    build: (sz, m, palId, opts) => buildProceduralGothicManor(sz, m, palId, {
      seed: opts?.seed ?? 1042,
      plan: opts?.plan ?? 'random',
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
  {
    id: 'gothic-taproom',
    style: 'gothic',
    category: 'inn',
    name: 'Gothic Roadside Taproom',
    subtitle: 'Stone tavern · jettied timber loft, cask cellar annex & hearth chimney',
    desc: 'Standalone atmospheric medieval Gothic taproom and tavern with a dark stone ground floor, timber-collared jettied upper guest loft, projecting entrance porch, side cask-cellar annex, attic dormer & tall fireplace chimney.',
    defaults: { width: 13, length: 17, wallHeight: 9, roofRise: 8 },
    limits: { width: [11, 25], length: [15, 35], wallHeight: [8, 18], roofRise: [6, 18] },
    labels: { width: 'Taproom width', length: 'Taproom length', wallHeight: 'Wall height', roofRise: 'Roof arch rise' },
    build: buildGothicTaproom,
  },
  {
    id: 'gothic-coaching-inn',
    style: 'gothic',
    category: 'inn',
    name: 'Grand Coaching Inn & Stables',
    subtitle: 'Vaulted carriage arch · twin jettied guest & stable wings + oast turret',
    desc: 'Standalone roadside travelers’ coaching inn spanning a drive-through Gothic vaulted carriage breezeway, flanked by twin jettied guest-room and stable wings, a conical brewhouse oast turret & massive hearth chimney.',
    defaults: { width: 23, length: 17, wallHeight: 10, roofRise: 8 },
    limits: { width: [19, 43], length: [15, 33], wallHeight: [8, 20], roofRise: [6, 18] },
    labels: { width: 'Inn total width', length: 'Wing depth', wallHeight: 'Wall height', roofRise: 'Roof arch rise' },
    build: buildGothicCoachingInn,
  },
  {
    id: 'gothic-astrology-tower',
    style: 'gothic',
    category: 'observatory',
    name: 'Grand Astrology Tower',
    subtitle: 'Cylindrical observatory · star-gazing deck, hollow dome & stair turret',
    desc: 'Standalone stargazer’s Gothic observatory tower rising from a battered circular terrace to a wide corbelled observation deck and hollow hemispherical celestial dome, complete with astrolabe zenith finial, spiral stair turret & rose oculus.',
    defaults: { width: 13, length: 19, wallHeight: 20, roofRise: 9 },
    limits: { width: [11, 27], length: [15, 35], wallHeight: [14, 40], roofRise: [6, 20] },
    labels: { width: 'Drum diameter', length: 'Total depth', wallHeight: 'Tower height', roofRise: 'Dome rise' },
    build: buildGothicAstrologyTower,
  },
  {
    id: 'gothic-clocktower',
    style: 'gothic',
    category: 'observatory',
    name: 'Grand Gothic Clocktower',
    subtitle: 'Standalone belfry · 4 stained-glass clock roses, lantern & needle spire',
    desc: 'Standalone soaring medieval square belfry clocktower featuring a battered stone entrance foyer, corner buttresses & pinnacles, four circular stained-glass clock-face rose windows, open arched bell lantern & needle spire.',
    defaults: { width: 11, length: 11, wallHeight: 24, roofRise: 14 },
    limits: { width: [9, 23], length: [9, 23], wallHeight: [16, 46], roofRise: [8, 28] },
    labels: { width: 'Base width', length: 'Base depth', wallHeight: 'Shaft height', roofRise: 'Spire height' },
    build: buildGothicClocktower,
  },
  {
    id: 'gothic-guildhall',
    style: 'gothic',
    category: 'guild',
    name: 'Gothic Merchant Guildhall',
    subtitle: 'Open vaulted market loggia · twin gabled pavilions & heraldic rose',
    desc: 'Standalone medieval Flemish-Gothic merchant guildhall featuring vaulted ground-floor market arcade bays, a grand upper council hall with stained-glass lancets, twin gabled corner pavilions, central civic portal & slender flèche.',
    defaults: { width: 25, length: 15, wallHeight: 11, roofRise: 9 },
    limits: { width: [19, 49], length: [13, 31], wallHeight: [9, 22], roofRise: [6, 20] },
    labels: { width: 'Guildhall span', length: 'Hall depth', wallHeight: 'Hall height', roofRise: 'Roof arch rise' },
    build: buildGothicGuildhall,
  },
  {
    id: 'gothic-scriptorium',
    style: 'gothic',
    category: 'guild',
    name: 'Gothic Vaulted Scriptorium',
    subtitle: 'Scholars’ library hall · flying buttresses, twin rose windows & alcoves',
    desc: 'Standalone grand vaulted scholars’ scriptorium and archive hall with double-story stained-glass lancets, flanking flying buttresses, twin side archive study alcoves, front & rear circular rose windows and interior timber roof trusses.',
    defaults: { width: 13, length: 23, wallHeight: 12, roofRise: 10 },
    limits: { width: [11, 25], length: [19, 49], wallHeight: [10, 26], roofRise: [7, 22] },
    labels: { width: 'Reading hall width', length: 'Library length', wallHeight: 'Wall height', roofRise: 'Roof arch rise' },
    build: buildGothicScriptorium,
  },
  ...EAST_ASIAN_LAYOUTS,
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

// Deterministic small integer seed from a string so each layout has consistent stone weathering.
function strSeed(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619) >>> 0;
  return (h % 90000) + 1000;
}

// Attach organic multi-stone gradient texturing metadata to every architectural primitive in a built layout.
export function applyPaletteTexturing(shapes, palette, layoutId, seedExtra = 0) {
  const m = palette.mats || {};
  const seed = strSeed(`${layoutId}:${palette.id}`) + (Number(seedExtra) || 0);
  // Find lowest non-sub wall floor height so walls resting on a plinth still start near t=0 at the plinth top
  let floorY = Infinity;
  for (const s of shapes) {
    if (s.mode === 'sub' || s.type === 'gothic_frame' || s.type === 'stamp') continue;
    if (s.material === m.wall) {
      const y0 = s.position[1] - Math.abs(s.scale[1]) / 2;
      if (y0 < floorY) floorY = y0;
    }
  }
  if (!Number.isFinite(floorY)) floorY = 0;

  for (const s of shapes) {
    if (s.mode === 'sub' || s.type === 'gothic_frame' || s.type === 'stamp') continue;
    if (s.params && s.params.texRole) continue;
    const tag = `${s.group || ''} ${s.name || ''}`;
    let texRole = null;
    if (s.type === 'vault' || s.type === 'cone' || s.type === 'pyramid' || s.type === 'dome' || s.material === m.roof) {
      texRole = 'roof';
    } else if (/(foundation|plinth|base|step|terrace|ishigaki|podium)/i.test(tag)) {
      texRole = 'plinth';
    } else if (s.material === m.wall) {
      texRole = 'wall';
    } else if (s.material === m.infill && s.material !== m.wood) {
      texRole = 'infill';
    } else if (s.material === m.trim && s.material !== m.wood) {
      texRole = 'trim';
    }
    if (!texRole) continue;

    const y0 = s.position[1] - Math.abs(s.scale[1]) / 2;
    const y1 = s.position[1] + Math.abs(s.scale[1]) / 2;
    const spanMin = texRole === 'wall' ? Math.min(y0, floorY) : y0;
    const spanMax = Math.max(spanMin + (texRole === 'wall' ? 6 : 3), y1);
    s.params = {
      ...(s.params || {}),
      texPalette: palette.id,
      texRole,
      texSpan: [spanMin, spanMax],
      texSeed: seed,
    };
  }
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
  applyPaletteTexturing(shapes, palette, layout.id, opts.seed || 0);
  const bounds = estimateBounds(shapes);
  return { layout, style, palette, size, opts: { ...opts }, shapes, bounds, meta };
}
