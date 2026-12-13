import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { TransformControls } from 'three/addons/controls/TransformControls.js';
import { SHAPE_TYPES, typeDef, defaultParams, voxelParams, buildGeometry, geometryKey, isSharedGeometry } from './shapes.js';
import { BLOCKS, blockIndex } from './blocks.js';
import { StampEditor, stampGeometry } from './stampEditor.js';
import { pillarTemplate, stampCells, stampFromFile, importSchematicFile, newStamp, blockCount, isDense, cropStamp, paletteFromStamp, stampToVoxels, SMALL_LIMIT } from './stampData.js';
import { idbGet, idbSet } from './store.js';
import { forEachBlock as cropForEach } from './stampData.js';
import { Preview3D } from './stampEditor.js';
import { stateColor } from './blockstates.js';
import { WallEditor } from './wallEditor.js';
import { PillarBuilder } from './pillarBuilder.js';
import { newWall, wallToStamp, PRESET_PROFILES } from './wallData.js';
import { clonePresets } from './palettes.js';
import { summarize, vaultProfile } from './voxelizer.js';
import { drawLayer, drawSection, drawIsometricStep, viewDims, LIGHT_THEME, DARK_THEME } from './layerView.js';
import { BlockView, buildBlockGroup, disposeBlockGroup } from './blockView.js';
import { ManualView } from './manualView.js';
import { MaterialsView } from './materialsView.js';
import { LitematicaView } from './litematicaView.js';
import { orderBuildParts, formatWorldCoords, applyBlockSwaps, expandFamilySwaps, getSwapCandidates, togglePanelVisibility, countLayerOutlineForms } from './manual.js';
import { computeMaterials, mcIconHTML, blockTextureInfo, prettyBlockName } from './materials.js';
import { download, toMcfunction, toSchem, toStructureNbt } from './exporters.js';
import { LayoutBrowser } from './layoutBrowser.js';
import { getStyle, getPalette, buildLayout, applyPaletteTexturing } from './layouts.js';
import { buildGothicFraming, defaultGothicFrame, GOTHIC_FRAME_PALETTES, gothicStampPriority } from './gothicDetails.js';
import { EAST_ASIAN_FRAME_PALETTES } from './eastAsianDetails.js';

const $ = (id) => document.getElementById(id);
const STORAGE_KEY = 'shape-layers:v1';
const SAVED_BUILDS_KEY = 'saved-builds';
const MAX_CELLS = 16_000_000;
const DEG = Math.PI / 180;

// ---------------------------------------------------------------- state
const defaultSettings = () => ({
  bpu: 1, stretch: [1, 1, 1], keepProp: true,
  slabs: true, topSlabs: true, stairs: true, stairCorners: true, hollow: false,
  wallTexturing: true, threshold: 0.5, quality: 'normal', auto: true,
  worldOrigin: { x: 0, y: 0, z: 0, rot: 0 },
  blockSwaps: {},
});
const defaultRepeat = () => ({ count: 1, axis: 'z', spacing: 6 });
const AXES = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] };

let shapes = [];
let settings = defaultSettings();
let built = new Set();
let gathered = new Set();
let buildName = 'Shape Layers Build';
let activeSavedBuildId = null;
let activeLayout = null;       // { layoutId, styleId, paletteId, size, opts } when loaded from Layouts
let selectedId = null;
let nextId = 1;
let view = 'design';
let rawVoxels = null, voxels = null, summary = null;
let layer = 0;
let stamps = [];          // stamp library (part of the project)
let overlayOn = false;    // show converted blocks over the shapes in Design view
let overlayGroup = null;
let palettes = clonePresets(); // block palettes with gradients (part of the project)
let profiles = [];             // saved wall styles (part of the project)
let soloGroup = null;          // show/convert only this part (not saved)
let selectedGroup = null;      // part selected for moving as a whole
const collapsed = new Set();   // collapsed parts in the list (UI only)
let palRev = 0;                // bumps when palettes change so walls regenerate
let layoutBrowser = null;      // Architectural Layouts view controller

// Stamps, walls and gothic framing are block-exact: pasted block-for-block instead of voxel-sampled.
const isExact = (s) => s.type === 'stamp' || s.type === 'wall' || s.type === 'gothic_frame';
// shape is shown and converted (visible, and in the solo part if one is soloed)
const active = (s) => s.visible && (!soloGroup || (s.group || '') === soloGroup);
const wallCache = new Map();
const gothicCache = new Map();
function exactStamp(s) {
  if (s.type === 'stamp') return stampById(s.stampId);
  if (s.type === 'gothic_frame') {
    const k = JSON.stringify(s.gothic || {});
    const c = gothicCache.get(s.id);
    if (c && c.k === k) return c.st;
    const st = buildGothicFraming(s.gothic);
    st.rev = k;
    gothicCache.set(s.id, { k, st });
    return st;
  }
  const k = JSON.stringify(s.wall) + '|' + palRev;
  const c = wallCache.get(s.id);
  if (c && c.k === k) return c.st;
  const st = wallToStamp(s.wall, palettes);
  st.rev = k;
  wallCache.set(s.id, { k, st });
  return st;
}
const exactKey = (s) => (
  s.type === 'stamp' ? `${s.stampId}|${(stampById(s.stampId) || {}).rev}`
    : s.type === 'gothic_frame' ? `gothic|${s.id}|${JSON.stringify(s.gothic || {})}`
      : `wall|${s.id}|${JSON.stringify(s.wall)}|${palRev}`
);

const stampById = (id) => stamps.find((t) => t.id === id) || null;
// design units per block (stamps are block-exact, so they need this to size their mesh)
const stampUnit = () => 1 / settings.bpu;

function makeShape(type, over = {}) {
  const def = typeDef(type);
  const realType = def.baseType || type;
  const params = { ...defaultParams(realType), ...(def.presetParams || {}), ...(over.params || {}) };
  const isGothic = realType === 'vault' && params.arch === 'gothic';
  const n = shapes.filter((s) => s.type === realType && (realType !== 'vault' || ((s.params && s.params.arch) === 'gothic') === isGothic)).length + 1;
  return {
    id: nextId++, type: realType, name: `${def.label} ${n}`, mode: 'add', material: 'stone', visible: true,
    position: [0, def.scale[1] / 2, 0], rotation: [0, 0, 0], scale: [...def.scale],
    repeat: defaultRepeat(), ...over, params,
  };
}

function defaultProject() {
  nextId = 1; shapes = [];
  shapes.push(makeShape('cylinder', { name: 'Tower', material: 'stone_bricks', position: [0, 10, 0], scale: [12, 20, 12] }));
  shapes.push(makeShape('dome', { name: 'Roof', material: 'spruce', position: [0, 25, 0], scale: [16, 10, 16] }));
  shapes.push(makeShape('torus', { name: 'Ring', material: 'smooth_stone', position: [0, 19.2, 0], scale: [15.2, 15.2, 15.2] }));
  shapes.push(makeShape('cylinder', { name: 'Hollow inside', mode: 'sub', position: [0, 11, 0], scale: [8.8, 18, 8.8] }));
  shapes.push(makeShape('box', { name: 'Door', mode: 'sub', position: [0, 3, 6], scale: [4, 6, 5] }));
  settings = defaultSettings();
  built = new Set();
  gathered = new Set();
  buildName = 'Example Tower';
}

// ---------------------------------------------------------------- three.js setup
const canvas = $('three-canvas');
const viewport = $('viewport');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 4000);
camera.position.set(20, 18, 26);
const orbit = new OrbitControls(camera, canvas);
orbit.target.set(0, 6, 0);
orbit.enableDamping = true;

scene.add(new THREE.HemisphereLight(0xffffff, 0x444455, 1.3));
const sun = new THREE.DirectionalLight(0xffffff, 1.8);
sun.position.set(12, 25, 9);
scene.add(sun);

let grid = null;
function makeGrid() {
  if (grid) { scene.remove(grid); grid.geometry.dispose(); }
  const light = document.documentElement.dataset.resolvedTheme === 'light';
  grid = new THREE.GridHelper(80, 80, light ? 0x9aa0aa : 0x3d4350, light ? 0xd0d4da : 0x262a32);
  scene.add(grid);
}

const shapeGroup = new THREE.Group();
scene.add(shapeGroup);
const boundsHelper = new THREE.Box3Helper(new THREE.Box3(), 0x5cc96b);
boundsHelper.visible = false;
scene.add(boundsHelper);

const tc = new TransformControls(camera, canvas);
tc.setTranslationSnap(0.5); tc.setRotationSnap(15 * DEG); tc.setScaleSnap(0.25);
scene.add(tc);
tc.addEventListener('dragging-changed', (e) => { orbit.enabled = !e.value; });
tc.addEventListener('objectChange', () => {
  if (selectedGroup) { moveGroupFromPivot(); return; }
  const s = selected();
  if (!s) return;
  readMesh(s);
  if (tc.mode === 'scale' && dragStart && s.rotation[0] === 0 && s.rotation[2] === 0 && !isExact(s)) {
    s.position[1] = Math.round((dragStart.base + Math.abs(s.scale[1]) / 2) * 1000) / 1000;
    meshes.get(s.id).position.y = s.position[1];
    syncMesh(s);
  }
  fillProps();
  updateDims();
});
tc.addEventListener('mouseUp', () => commit());
// Stretching keeps the bottom of an upright shape where it is, so a roof stays on its pillars.
let dragStart = null;
tc.addEventListener('mouseDown', () => {
  const s = selected();
  dragStart = s ? { base: s.position[1] - Math.abs(s.scale[1]) / 2 } : null;
});

// ---------------------------------------------------------------- Toast feedback banner
function showToast(message, { actionLabel = null, onAction = null, duration = 3400 } = {}) {
  const stack = $('toast-stack');
  if (!stack || !message) return;
  while (stack.children.length >= 3) stack.firstElementChild.remove();
  const el = document.createElement('div');
  el.className = 'toast-item';
  const msgSpan = document.createElement('span');
  msgSpan.className = 'toast-msg';
  msgSpan.textContent = message;
  el.appendChild(msgSpan);
  let dismissed = false;
  const dismiss = () => {
    if (dismissed) return;
    dismissed = true;
    clearTimeout(timer);
    el.classList.add('leaving');
    setTimeout(() => el.remove(), 180);
  };
  if (actionLabel && typeof onAction === 'function') {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'toast-act';
    btn.textContent = actionLabel;
    btn.onclick = () => {
      dismiss();
      onAction();
    };
    el.appendChild(btn);
  }
  stack.appendChild(el);
  requestAnimationFrame(() => el.classList.add('show'));
  const timer = setTimeout(dismiss, duration);
}
window.showToast = showToast;

function updateBlocksCompassUI(deg) {
  const el = $('blocks-3d-compass');
  if (!el) return;
  el.style.setProperty('--compass-deg', `${deg}deg`);
}

const blockView = new BlockView(canvas, {
  onWalkChange: (on) => syncBlocksWalkUI(on),
  onCompassHeading: (deg) => updateBlocksCompassUI(deg),
});
function syncBlockViewLayer() {
  if (!voxels) return;
  const all = $('layer-all').checked;
  blockView.setLayer(all ? voxels.H - 1 : layer, { activeLayer: layer, clipped: !all });
  syncBlocksGlowUI();
  syncFocusStepPill();
}
function toggleBlocksHighlightForm(form) {
  const next = blockView.highlightForm === form ? null : form;
  blockView.setHighlightForm(next);
  syncBlocksGlowUI();
}
function syncBlocksGlowUI() {
  const on = blockView.layerOutlines;
  const btn = $('btn-blocks-glow');
  if (btn) {
    btn.classList.toggle('active', on);
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
  }
  const comp = $('blocks-3d-compass');
  if (comp) comp.hidden = view !== 'blocks' || !voxels;
  const leg = $('blocks-glow-legend');
  if (leg) {
    const show = view === 'blocks' && (on || !!blockView.highlightForm) && !!voxels && !blockView.isWalking;
    leg.hidden = !show;
    if (show && voxels) {
      const counts = countLayerOutlineForms(voxels, layer, layer, null);
      leg.querySelectorAll('button[data-form]').forEach((b) => {
        const f = b.dataset.form;
        const n = counts[f] || 0;
        const cntEl = b.querySelector('.gl-cnt');
        if (cntEl) cntEl.textContent = n;
        b.classList.toggle('empty', n === 0);
        const act = blockView.highlightForm === f;
        b.classList.toggle('active', act);
        b.setAttribute('aria-pressed', act ? 'true' : 'false');
      });
    }
  }
}
function syncFocusStepPill() {
  const pill = $('focus-step-pill');
  if (!pill) return;
  const rightHidden = window._isRightPanelHidden ? window._isRightPanelHidden() : false;
  const zenMode = window._isFocusMode ? window._isFocusMode() : false;
  const showBlocks = view === 'blocks' && !!voxels && !blockView.isWalking && rightHidden;
  const showLayers = view === 'layers' && !!voxels && !manualView.isWalking && manualView.viewMode !== 'booklet' && manualView.footerCollapsed && zenMode;
  const show = showBlocks || showLayers;
  pill.hidden = !show;
  if (viewport) viewport.classList.toggle('has-focus-pill', show);
  if (!show) return;

  const lbl = $('fsp-label');
  const prevBtn = $('fsp-prev');
  const nextBtn = $('fsp-next');
  const builtBtn = $('fsp-built');
  const oy = settings.worldOrigin && Number.isFinite(settings.worldOrigin.y) ? Math.trunc(settings.worldOrigin.y) : 0;

  if (showBlocks) {
    const yTxt = oy !== 0 ? ` · Y=${layer + oy}` : '';
    if (lbl) lbl.textContent = `Layer ${layer + 1} / ${voxels.H}${yTxt}`;
    if (prevBtn) prevBtn.disabled = layer <= 0;
    if (nextBtn) nextBtn.disabled = layer >= voxels.H - 1;
    if (builtBtn) {
      const done = built.has(layer);
      builtBtn.disabled = false;
      builtBtn.classList.toggle('done', done);
      builtBtn.textContent = done ? '✓ Built' : 'Mark built';
    }
  } else {
    const st = manualView.currentStep;
    const total = manualView.stepPlan.steps.length;
    if (lbl) {
      lbl.textContent = st
        ? `Step ${st.stepNum}/${total} · L${st.yStart + 1}${st.count > 1 ? `–${st.yEnd + 1}` : ''}`
        : `Layer ${layer + 1} / ${voxels.H}`;
    }
    if (prevBtn) prevBtn.disabled = $('manual-prev') ? $('manual-prev').disabled : false;
    if (nextBtn) nextBtn.disabled = $('manual-next') ? $('manual-next').disabled : false;
    if (builtBtn) {
      const done = !!(st && manualView._isStepBuilt(st));
      builtBtn.disabled = !st;
      builtBtn.classList.toggle('done', done);
      builtBtn.textContent = done ? '✓ Built' : 'Mark built';
    }
  }
}
function setLayerGlow(on, { fromManual = false, silent = false } = {}) {
  const next = !!on;
  blockView.setLayerOutlines(next);
  if (!fromManual) manualView.setLayerOutlines(next, { silent: true });
  try { localStorage.setItem('shape-layers:layerGlow', next ? '1' : '0'); } catch { /* ignore */ }
  syncBlocksGlowUI();
  if (!silent) showToast(next ? '✨ Layer Glow ON' : 'Layer Glow OFF', { duration: 1800 });
}
const manualView = new ManualView({
  onLayerChange: (y) => {
    layer = y;
    syncBlockViewLayer();
    updateLayerUI();
  },
  onBuiltChange: () => {
    updateLayerUI();
    save();
  },
  onWorldOriginChange: (origin) => {
    settings.worldOrigin = { ...origin };
    blockView.setWorldRot(origin.rot || 0);
    updateLayerUI();
    save();
  },
  onLayerOutlinesChange: (on) => setLayerGlow(on, { fromManual: true }),
  onFooterCollapseChange: () => syncFocusStepPill(),
  onToast: showToast,
  getBuilt: () => built,
  getSummary: () => summary,
  onOpenSectionMaterials: (partIndex, mode = 'packer') => {
    materialsView.focusSection(partIndex, { mode });
    setView('materials');
  },
});
const materialsView = new MaterialsView({
  getSummary: () => summary,
  getVoxels: () => voxels,
  getDims: () => voxels && [voxels.W, voxels.H, voxels.D],
  getGathered: () => gathered,
  onGatheredChange: () => save(),
  onOpenTab: () => setView('materials'),
  onJumpToSection: (partIndex) => {
    setView('layers');
    if (partIndex !== null && partIndex !== undefined) {
      manualView.selectPart(partIndex, { mode: 'isolate' });
    }
  },
  onRequestSwap: (fromId) => openBlockSwapper(fromId),
  getBlockSwaps: () => settings.blockSwaps || {},
});
const litematicaView = new LitematicaView({
  getVoxels: () => voxels,
  getBuildName: () => buildName,
  ensureVoxels: () => { if (!busy) convert(); },
  onImportFile: (file) => handleSchematicFileImport(file, { fromDrop: true }),
});

const meshes = new Map();

function buildMesh(s) {
  const mesh = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ roughness: 0.85 }));
  mesh.userData.id = s.id;
  const edges = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ transparent: true, opacity: 0.5 }));
  edges.raycast = () => {};
  mesh.add(edges);
  mesh.userData.edges = edges;
  mesh.userData.copies = [];
  shapeGroup.add(mesh);
  meshes.set(s.id, mesh);
  syncMesh(s);
  return mesh;
}

function disposeMesh(mesh) {
  shapeGroup.remove(mesh);
  for (const c of mesh.userData.copies) shapeGroup.remove(c);
  if (!isSharedGeometry(mesh.geometry)) mesh.geometry.dispose();
  mesh.userData.edges.geometry.dispose();
  mesh.material.dispose();
  mesh.userData.edges.material.dispose();
}

// Offsets (world space) of each repeated copy, including the original at index 0.
function repeatOffsets(s) {
  const r = s.repeat || defaultRepeat();
  const n = Math.max(1, Math.min(200, Math.round(r.count || 1)));
  const ax = AXES[r.axis] || AXES.z;
  return Array.from({ length: n }, (_, i) => ax.map((v) => v * i * (r.spacing || 0)));
}

function syncMesh(s) {
  const mesh = meshes.get(s.id);
  if (!mesh) return;
  const stamp = isExact(s) ? exactStamp(s) : null;
  const key = isExact(s) ? `exact|${exactKey(s)}|${stampUnit()}` : geometryKey(s);
  if (mesh.userData.geoKey !== key) {
    if (mesh.userData.geoKey && !isSharedGeometry(mesh.geometry)) mesh.geometry.dispose();
    mesh.geometry = isExact(s)
      ? stampGeometry(stamp || { size: [1, 1, 1], blocks: {} }, stampUnit())
      : buildGeometry(s);
    mesh.userData.edges.geometry.dispose();
    mesh.userData.edges.geometry = new THREE.EdgesGeometry(mesh.geometry, 25);
    mesh.userData.geoKey = key;
    for (const c of mesh.userData.copies) c.geometry = mesh.geometry;
  }
  mesh.position.fromArray(s.position);
  mesh.rotation.set(s.rotation[0] * DEG, s.rotation[1] * DEG, s.rotation[2] * DEG);
  mesh.scale.fromArray(s.scale);
  mesh.visible = active(s);
  const m = mesh.material, e = mesh.userData.edges.material;
  const sel = s.id === selectedId || (!!selectedGroup && (s.group || '') === selectedGroup);
  if (s.mode === 'sub') {
    m.color.set(0xff5a5a); m.transparent = true; m.opacity = 0.28; m.depthWrite = false;
    mesh.renderOrder = 2;
    e.color.set(sel ? 0xffc94a : 0xff5a5a); e.opacity = 0.9;
  } else {
    const isStamp = isExact(s);
    if (m.vertexColors !== isStamp) { m.vertexColors = isStamp; }
    m.color.set(isStamp ? 0xffffff : BLOCKS[blockIndex(s.material)].color);
    // with the block overlay on, shapes become faint ghosts
    m.transparent = overlayOn; m.opacity = overlayOn ? 0.12 : 1; m.depthWrite = !overlayOn;
    mesh.renderOrder = 0;
    e.color.set(sel ? 0xffc94a : 0x000000); e.opacity = sel ? 1 : overlayOn ? 0.15 : isStamp ? 0.1 : 0.25;
  }
  m.emissive.set(sel ? 0x2a2000 : 0x000000);
  m.needsUpdate = true;
  syncCopies(s, mesh);
}

function syncCopies(s, mesh) {
  const offs = repeatOffsets(s).slice(1);
  const copies = mesh.userData.copies;
  while (copies.length > offs.length) shapeGroup.remove(copies.pop());
  while (copies.length < offs.length) {
    const c = new THREE.Mesh(mesh.geometry, mesh.material);
    c.userData.id = s.id;
    c.renderOrder = mesh.renderOrder;
    shapeGroup.add(c);
    copies.push(c);
  }
  offs.forEach((o, i) => {
    const c = copies[i];
    c.position.set(s.position[0] + o[0], s.position[1] + o[1], s.position[2] + o[2]);
    c.rotation.copy(mesh.rotation);
    c.scale.copy(mesh.scale);
    c.visible = active(s);
    c.renderOrder = mesh.renderOrder;
  });
}

// World matrices for the shape and all its repeated copies.
function shapeMatrices(s) {
  const mesh = meshes.get(s.id);
  mesh.updateMatrixWorld(true);
  return repeatOffsets(s).map((o) => new THREE.Matrix4().makeTranslation(o[0], o[1], o[2]).multiply(mesh.matrixWorld));
}

function shapeBoxes(s) {
  const mesh = meshes.get(s.id);
  if (isExact(s)) {
    // full stamp footprint, even where the outer blocks are thin (trapdoors, lanterns...)
    const st = exactStamp(s), u = stampUnit();
    const [W, H, D] = st ? st.size : [1, 1, 1];
    const local = new THREE.Box3(new THREE.Vector3(-W / 2 * u, 0, -D / 2 * u), new THREE.Vector3(W / 2 * u, H * u, D / 2 * u));
    return shapeMatrices(s).map((m) => local.clone().applyMatrix4(m));
  }
  if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
  return shapeMatrices(s).map((m) => {
    // precise box: transform the vertices
    const box = new THREE.Box3();
    const pos = mesh.geometry.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) box.expandByPoint(v.fromBufferAttribute(pos, i).applyMatrix4(m));
    return box;
  });
}

function readMesh(s) {
  const mesh = meshes.get(s.id);
  const r3 = (v) => Math.round(v * 1000) / 1000;
  s.position = mesh.position.toArray().map(r3);
  s.rotation = [mesh.rotation.x, mesh.rotation.y, mesh.rotation.z].map((v) => r3(v / DEG));
  s.scale = mesh.scale.toArray().map(r3);
  if (isExact(s)) normalizeStamp(s);
}

// stamps only turn in 90° steps around y and never stretch
function normalizeStamp(s) {
  s.rotation = [0, ((Math.round(s.rotation[1] / 90) * 90) % 360 + 360) % 360, 0];
  s.scale = [1, 1, 1];
}

function rebuildMeshes() {
  tc.detach();
  for (const m of meshes.values()) disposeMesh(m);
  meshes.clear();
  shapes.forEach(buildMesh);
  if (selected()) tc.attach(meshes.get(selectedId)); else selectedId = null;
}

const selected = () => shapes.find((s) => s.id === selectedId) || null;

// ---------------------------------------------------------------- bounds & size
function computeBounds() {
  const box = new THREE.Box3();
  for (const s of shapes) {
    if (!active(s) || s.mode !== 'add') continue;
    for (const b of shapeBoxes(s)) box.union(b);
  }
  return box;
}

// Convert the legacy continuous "fit" setting into the equivalent fixed scale.
function migrateFit() {
  if (!settings.sizeMode && settings.stretch) return;
  if (settings.sizeMode === 'fit' && settings.fitDims) {
    const box = computeBounds();
    if (!box.isEmpty()) {
      const sz = box.getSize(new THREE.Vector3()).toArray().map((v) => Math.max(v, 1e-6));
      if (settings.keepProp !== false) {
        const ax = settings.fitAxis ?? 1;
        settings.bpu = Math.round((settings.fitDims[ax] / sz[ax]) * 1000) / 1000;
        settings.stretch = [1, 1, 1];
      } else {
        const sc = settings.fitDims.map((d, i) => d / sz[i]);
        settings.bpu = Math.round(sc[1] * 1000) / 1000;
        settings.stretch = sc.map((v) => Math.round((v / settings.bpu) * 1000) / 1000);
      }
    }
  }
  settings.stretch = settings.stretch || [1, 1, 1];
  delete settings.sizeMode; delete settings.fitDims; delete settings.fitAxis;
}

function scaleFor(size) {
  const sz = size.toArray().map((v) => Math.max(v, 1e-6));
  // Old projects used a "fit" mode that re-fitted the whole build on every edit
  // (so a taller roof made the pillars thinner). The scale is now fixed: typing a
  // size rescales once, then edits only change the shapes you touch.
  const st = settings.stretch || [1, 1, 1];
  return st.map((k) => settings.bpu * k);
}

function dimsFor(box) {
  if (box.isEmpty()) return null;
  const size = box.getSize(new THREE.Vector3());
  const sc = scaleFor(size);
  return size.toArray().map((v, i) => Math.max(1, Math.round(v * sc[i])));
}

function updateDims() {
  const box = computeBounds();
  const dims = dimsFor(box);
  boundsHelper.box.copy(box);
  boundsHelper.visible = !!dims && $('show-bounds').checked && view === 'design';
  ['dim-w', 'dim-h', 'dim-d'].forEach((id, i) => {
    if (document.activeElement !== $(id)) $(id).value = dims ? dims[i] : '';
  });
  // fractional scales turn 1-unit pillars into a mix of 1- and 2-block columns
  const uneven = scaleFor(new THREE.Vector3(1, 1, 1)).some((v) => Math.abs(v * 2 - Math.round(v * 2)) > 1e-6);
  $('scale-warn').hidden = !uneven;
  const help = $('help');
  if (!dims) help.textContent = 'Add a solid shape to get started';
  else {
    const cells = dims[0] * dims[1] * dims[2];
    help.textContent = `Build volume ${dims[0]} × ${dims[1]} × ${dims[2]} blocks` + (cells > MAX_CELLS ? ' — too large, reduce the size' : '') +
      (view === 'design' ? '  ·  drag to orbit · right-drag pan · click to select' : view === 'blocks' ? '  ·  drag to orbit' : '  ·  drag to pan · wheel to zoom');
  }
  return dims;
}

// ---------------------------------------------------------------- conversion (Web Worker)
let worker = null, jobId = 0, busy = false, convertTimer = 0, lastDims = null;

function scheduleConvert() {
  if (!settings.auto && view === 'design') return;
  clearTimeout(convertTimer);
  convertTimer = setTimeout(convert, 200);
}

function convert() {
  clearTimeout(convertTimer);
  const box = computeBounds();
  const dims = dimsFor(box);
  if (!dims) { setVoxels(null); return; }
  if (dims[0] * dims[1] * dims[2] > MAX_CELLS) { $('help').textContent = 'Build volume too large to convert — lower the size.'; return; }
  const size = box.getSize(new THREE.Vector3()).toArray();
  const activeShapes = shapes.filter((s) => active(s));
  const parts = orderBuildParts(activeShapes.map((s) => s.group || 'Structure'));
  if (!parts.length) parts.push('Structure');
  const partMap = new Map(parts.map((name, i) => [name, i + 1]));
  const partFor = (s) => partMap.get((s.group || '').trim() || 'Structure') || 1;
  const job = {
    dims,
    origin: box.min.toArray(),
    cell: size.map((v, i) => v / dims[i]),
    parts,
    shapes: activeShapes.filter((s) => !isExact(s)).flatMap((s) => {
      const boxes = shapeBoxes(s);
      const params = voxelParams(s);
      const part = partFor(s);
      return shapeMatrices(s).map((m, i) => {
        const bb = boxes[i].expandByScalar(1e-4);
        const innerMat = (params.innerMat && params.innerMat !== s.material) ? blockIndex(params.innerMat) : -1;
        return {
          type: s.type, add: s.mode === 'add', mat: blockIndex(s.material), innerMat, part, params, join: !!params.join,
          inv: Array.from(m.clone().invert().elements),
          aabb: [...bb.min.toArray(), ...bb.max.toArray()],
        };
      });
    }),
    options: {
      slabs: settings.slabs, topSlabs: settings.topSlabs, hollow: settings.hollow,
      stairs: settings.stairs, stairCorners: settings.stairCorners, stairMats: BLOCKS.map((b) => !!b.stairs),
      wallTexturing: settings.wallTexturing !== false,
      threshold: settings.threshold, quality: settings.quality, materialCount: BLOCKS.length,
    },
  };
  addStampCells(job, partFor);
  if (busy && worker) { worker.terminate(); worker = null; }
  if (!worker) {
    worker = new Worker(new URL('./voxel-worker.js', import.meta.url), { type: 'module' });
    worker.onmessage = onWorkerMessage;
    worker.onerror = (e) => { busy = false; $('progress').hidden = true; console.error(e); $('help').textContent = 'Conversion failed: ' + (e.message || 'worker error'); };
  }
  busy = true;
  const id = ++jobId;
  jobGeom = { id, origin: job.origin, cell: job.cell };
  $('progress').hidden = false; $('progress').firstElementChild.style.width = '0%';
  worker.postMessage({ id, job });
}

let jobGeom = null;

// Stamps are pasted block-for-block into the grid after conversion.
function addStampCells(job, partFor = () => 1) {
  const custom = [], index = new Map();
  const palette = (st) => {
    let i = index.get(st);
    if (i === undefined) { i = Math.min(65535, custom.length); if (custom.length < 65536) custom.push(st); index.set(st, i); }
    return i;
  };
  const grid = { origin: job.origin, cell: job.cell, dims: job.dims };
  const cells = [];
  const stampParts = [];
  const v = new THREE.Vector3();
  const ordered = shapes
    .filter((s) => isExact(s) && active(s))
    .sort((a, b) => gothicStampPriority(a) - gothicStampPriority(b));
  for (const s of ordered) {
    const st = exactStamp(s);
    if (!st) continue;
    const pIdx = partFor(s);
    const u = stampUnit();
    // three.js +90° about y turns east toward north (counter-clockwise from above)
    const turns = ((4 - Math.round(s.rotation[1] / 90)) % 4 + 4) % 4;
    for (const M of shapeMatrices(s)) {
      const placement = {
        turns,
        toWorld: (lx, ly, lz) => { v.set((lx - st.size[0] / 2) * u, ly * u, (lz - st.size[2] / 2) * u).applyMatrix4(M); return [v.x, v.y, v.z]; },
      };
      const out = stampCells(st, placement, grid, palette);
      for (let i = 0; i < out.length; i += 2) {
        cells.push(out[i], out[i + 1]);
        stampParts.push(pIdx);
      }
    }
  }
  job.custom = custom;
  job.stampCells = cells;
  job.stampParts = stampParts;
}

function onWorkerMessage(e) {
  const d = e.data;
  if (d.id !== jobId) return;
  if (d.progress !== undefined) { $('progress').firstElementChild.style.width = (d.progress * 100).toFixed(0) + '%'; return; }
  busy = false;
  $('progress').hidden = true;
  if (d.error) { $('help').textContent = 'Conversion failed: ' + d.error; return; }
  if (jobGeom && jobGeom.id === d.id) { d.result.origin = jobGeom.origin; d.result.cell = jobGeom.cell; }
  setVoxels(d.result);
}

function setVoxels(v, { keepCamera = false } = {}) {
  rawVoxels = v;
  if (!v) {
    voxels = null;
    summary = null;
    blockView.highlightForm = null;
    if (blockView.isWalking) blockView.exitWalk({ restoreControlsEnabled: false });
    manualView.setVoxels(null);
    renderMaterials(); updateLayerUI(); updateOverlay(); syncSwapButtons(); syncBlocksGlowUI(); syncFocusStepPill();
    return;
  }
  const swaps = settings.blockSwaps && Object.keys(settings.blockSwaps).length ? settings.blockSwaps : null;
  const effective = swaps ? applyBlockSwaps(v, swaps) : v;
  voxels = effective;
  summary = summarize(effective, BLOCKS.length);
  const refit = !keepCamera && (!lastDims || lastDims.join() !== [effective.W, effective.H, effective.D].join());
  if (refit) blockView.highlightForm = null;
  lastDims = [effective.W, effective.H, effective.D];
  layer = Math.min(layer, effective.H - 1);
  $('layer-slider').max = effective.H - 1;
  blockView.setVoxels(effective, refit);
  syncBlockViewLayer();
  manualView.setVoxels(effective, refit);
  manualView.setLayer(layer, { silent: true });
  updateOverlay();
  updateLayerUI();
  renderMaterials();
  syncSwapButtons();
  syncBlocksGlowUI();
  syncFocusStepPill();
  litematicaView.onVoxelsUpdated();
}

function reapplyBlockSwaps() {
  if (!rawVoxels) { syncSwapButtons(); return; }
  setVoxels(rawVoxels, { keepCamera: true });
}

function updateOverlay() {
  disposeBlockGroup(overlayGroup);
  overlayGroup = null;
  if (!overlayOn || !voxels || !voxels.origin) return;
  overlayGroup = buildBlockGroup(voxels, { colorMode: blockView.colorMode });
  overlayGroup.position.fromArray(voxels.origin);
  overlayGroup.scale.fromArray(voxels.cell);
  scene.add(overlayGroup);
}

function setOverlay(on) {
  overlayOn = on;
  $('show-blocks').checked = on;
  shapes.forEach(syncMesh);
  if (on && !voxels) convert();
  updateOverlay();
}

// ---------------------------------------------------------------- UI: shapes
function renderShapeButtons() {
  const wrap = $('shape-buttons');
  wrap.innerHTML = '';
  for (const t of SHAPE_TYPES) {
    const b = document.createElement('button');
    b.innerHTML = `<b>${t.icon}</b>${t.label}`;
    b.title = `Add ${t.label.toLowerCase()}`;
    b.onclick = () => addShape(t.type);
    wrap.appendChild(b);
  }
}

function addShape(type) {
  const s = makeShape(type);
  // drop it near what the camera is looking at
  s.position[0] = Math.round(orbit.target.x * 2) / 2;
  s.position[2] = Math.round(orbit.target.z * 2) / 2;
  if (selected() && selected().mode === 'add') s.material = selected().material;
  shapes.push(s);
  buildMesh(s);
  select(s.id);
  commit();
}

function shapeRow(s, idx) {
  const li = document.createElement('li');
  li.className = (s.id === selectedId ? 'sel ' : '') + (s.visible ? '' : 'hidden-shape ') + (s.group ? 'in-group' : '');
  const color = s.mode === 'sub' ? 'transparent' : s.type === 'stamp' ? 'linear-gradient(135deg,#7048e8,#b197fc)'
    : s.type === 'gothic_frame' ? 'repeating-linear-gradient(45deg,#4b3727 0 3px,#252732 3px 6px)'
    : s.type === 'wall' ? 'repeating-linear-gradient(0deg,#8a8a8a 0 3px,#6b6b6b 3px 6px)' : BLOCKS[blockIndex(s.material)].color;
  const border = s.mode === 'sub' ? 'border:1px dashed var(--sub)' : '';
  li.innerHTML = `
    <span class="sw" style="background:${color};${border}"></span>
    <span class="nm"></span>
    ${s.mode === 'sub' ? '<span class="badge">carve</span>' : ''}
    <button class="icon-btn" data-act="up" title="Move up">↑</button>
    <button class="icon-btn" data-act="down" title="Move down">↓</button>
    <button class="icon-btn" data-act="vis" title="${s.visible ? 'Hide (excluded from build)' : 'Show'}">${s.visible ? '👁' : '◌'}</button>`;
  li.querySelector('.nm').textContent = s.name;
  li.onclick = (e) => {
    const act = e.target.dataset && e.target.dataset.act;
    if (act === 'vis') { s.visible = !s.visible; syncMesh(s); renderShapeList(); updateDims(); commit(); return; }
    if (act === 'up' && idx > 0) { [shapes[idx - 1], shapes[idx]] = [shapes[idx], shapes[idx - 1]]; renderShapeList(); commit(); return; }
    if (act === 'down' && idx < shapes.length - 1) { [shapes[idx + 1], shapes[idx]] = [shapes[idx], shapes[idx + 1]]; renderShapeList(); commit(); return; }
    if (!act) select(s.id);
  };
  return li;
}

// The list is grouped into parts (Pillars, Walls, Roof...). Each part can be moved,
// turned, hidden, duplicated or soloed as a whole — build pieces separately, then combine.
function renderShapeList() {
  updateGuidance();
  const ul = $('shape-list');
  ul.innerHTML = '';
  if (soloGroup) {
    const li = document.createElement('li');
    li.className = 'solo-banner';
    li.innerHTML = `◎ Showing only <b></b> <button class="icon-btn" title="Show everything">show all</button>`;
    li.querySelector('b').textContent = soloGroup || 'ungrouped';
    li.querySelector('button').onclick = () => setSolo(null);
    ul.appendChild(li);
  }
  if (!shapes.length) { ul.insertAdjacentHTML('beforeend', '<li class="empty">No shapes yet. Add one above.</li>'); return; }
  const order = [], byGroup = new Map();
  shapes.forEach((s, idx) => {
    const g = s.group || '';
    if (!byGroup.has(g)) { byGroup.set(g, []); order.push(g); }
    byGroup.get(g).push([s, idx]);
  });
  for (const g of order) {
    const members = byGroup.get(g);
    if (g) {
      const head = document.createElement('li');
      const anyVisible = members.some(([m]) => m.visible);
      head.className = 'group-head' + (selectedGroup === g ? ' sel' : '') + (soloGroup === g ? ' solo' : '');
      head.innerHTML = `<span class="caret">${collapsed.has(g) ? '▸' : '▾'}</span><span class="nm"></span><small>${members.length}</small>
        <button class="icon-btn" data-gact="move" title="Select the whole part (move it with the gizmo)">✥</button>
        <button class="icon-btn" data-gact="rot" title="Turn the part 90°">⟳</button>
        <button class="icon-btn" data-gact="dup" title="Duplicate the part">⧉</button>
        <button class="icon-btn" data-gact="solo" title="${soloGroup === g ? 'Show everything' : 'Show only this part'}">◎</button>
        <button class="icon-btn" data-gact="vis" title="${anyVisible ? 'Hide part' : 'Show part'}">${anyVisible ? '👁' : '◌'}</button>`;
      head.querySelector('.nm').textContent = g;
      head.onclick = (e) => {
        const act = e.target.dataset && e.target.dataset.gact;
        if (act === 'move') selectGroup(g);
        else if (act === 'rot') rotateGroup(g);
        else if (act === 'dup') duplicateGroup(g);
        else if (act === 'solo') setSolo(soloGroup === g ? null : g);
        else if (act === 'vis') { members.forEach(([m]) => { m.visible = !anyVisible; syncMesh(m); }); renderShapeList(); commit(); }
        else { if (collapsed.has(g)) collapsed.delete(g); else collapsed.add(g); renderShapeList(); }
      };
      ul.appendChild(head);
      if (collapsed.has(g)) continue;
    }
    for (const [m, idx] of members) ul.appendChild(shapeRow(m, idx));
  }
  const dl = $('group-list');
  if (dl) dl.innerHTML = order.filter(Boolean).map((g) => `<option value="${g.replace(/"/g, '&quot;')}"></option>`).join('');
}

// ---- parts (groups)
const groupPivot = new THREE.Object3D();
scene.add(groupPivot);
let pivotLast = new THREE.Vector3();
const groupMembers = (g) => shapes.filter((s) => (s.group || '') === g);
function groupBox(g) {
  const box = new THREE.Box3();
  for (const s of groupMembers(g)) for (const b of shapeBoxes(s)) box.union(b);
  return box;
}
function selectGroup(g) {
  selectedId = null;
  selectedGroup = g;
  shapes.forEach(syncMesh);
  const box = groupBox(g);
  if (!box.isEmpty()) box.getCenter(groupPivot.position);
  pivotLast.copy(groupPivot.position);
  setGizmo('translate');
  if (view === 'design') tc.attach(groupPivot);
  renderShapeList(); fillProps();
}
function moveGroupFromPivot() {
  const d = groupPivot.position.clone().sub(pivotLast);
  if (!d.lengthSq()) return;
  for (const s of groupMembers(selectedGroup)) {
    s.position = s.position.map((v, i) => Math.round((v + d.getComponent(i)) * 1000) / 1000);
    syncMesh(s);
  }
  pivotLast.copy(groupPivot.position);
  updateDims();
}
// Turn a part 90° clockwise (seen from above) around its center, snapped to whole blocks.
function rotateGroup(g) {
  const box = groupBox(g);
  if (box.isEmpty()) return;
  const u = 1 / settings.bpu;
  const c = box.getCenter(new THREE.Vector3());
  c.x = Math.round(c.x / u) * u; c.z = Math.round(c.z / u) * u;
  for (const s of groupMembers(g)) {
    const dx = s.position[0] - c.x, dz = s.position[2] - c.z;
    // clockwise from above: +x (east) -> +z (south)
    s.position[0] = c.x - dz; s.position[2] = c.z + dx;
    s.rotation[1] = ((s.rotation[1] - 90) % 360 + 360) % 360;
    if (s.repeat && s.repeat.axis !== 'y') {
      // keep repeat rows following the turn
      if (s.repeat.axis === 'x') s.repeat = { ...s.repeat, axis: 'z' };
      else s.repeat = { ...s.repeat, axis: 'x', spacing: -s.repeat.spacing };
    }
    syncMesh(s);
  }
  if (selectedGroup === g) selectGroup(g);
  renderShapeList(); commit();
}
function duplicateGroup(g) {
  const box = groupBox(g);
  const shift = box.isEmpty() ? 4 : Math.ceil(box.max.x - box.min.x) + 2;
  let name = g + ' copy', n = 2;
  while (shapes.some((s) => s.group === name)) name = `${g} copy ${n++}`;
  for (const s of groupMembers(g)) {
    const c = JSON.parse(JSON.stringify(s));
    c.id = nextId++; c.group = name; c.position[0] += shift;
    shapes.push(c);
    buildMesh(c);
  }
  renderShapeList(); commit();
}
function setSolo(g) {
  soloGroup = g;
  shapes.forEach(syncMesh);
  renderShapeList(); updateDims(); scheduleConvert();
}

function select(id) {
  const prev = selectedId;
  selectedId = id;
  if (selectedGroup) { selectedGroup = null; shapes.forEach(syncMesh); }
  for (const s of shapes) if (s.id === prev || s.id === id) syncMesh(s);
  const s = selected();
  if (s && view === 'design') tc.attach(meshes.get(s.id)); else tc.detach();
  const snapOn = $('snap').checked;
  tc.setRotationSnap(s && isExact(s) ? 90 * DEG : snapOn ? 15 * DEG : null);
  if (s && isExact(s)) { tc.showX = tc.mode !== 'rotate'; tc.showZ = tc.mode !== 'rotate'; if (tc.mode === 'scale') setGizmo('translate'); }
  else { tc.showX = true; tc.showZ = true; }
  renderShapeList();
  renderParams();
  fillProps();
  // bring the settings of what was just selected into view
  if (s) requestAnimationFrame(() => $('props').scrollIntoView({ block: 'nearest', behavior: 'smooth' }));
}

const paramsKey = (s) => (s ? `${s.id}|${s.type}|${s.type === 'vault' ? (s.params && s.params.arch) || 'rounded' : s.type === 'gothic_frame' ? (s.gothic && s.gothic.kind) || 'roof' : ''}` : '');

// Per-shape parameter controls (thickness, roundness, pointiness, gothic framing, ...)
function renderParams() {
  const wrap = $('p-params');
  const s = selected();
  wrap.innerHTML = '';
  wrap.dataset.for = paramsKey(s);
  if (!s) return;
  if (s.type === 'gothic_frame') {
    wrap.appendChild(gothicFrameControls(s));
    return;
  }
  if (isExact(s)) return;
  const curParams = { ...defaultParams(s.type), ...(s.params || {}) };
  if (s.type === 'vault') wrap.appendChild(vaultControls(s));
  for (const d of typeDef(s.type).params || []) {
    if (d.hidden || (d.showIf && !d.showIf(curParams))) continue;
    const row = document.createElement('div');
    row.className = 'param';
    if (d.type === 'bool') {
      row.innerHTML = `<label class="chk"><input type="checkbox" data-param="${d.key}" /> ${d.label}</label>` + (d.hint ? `<small>${d.hint}</small>` : '');
      const el = row.querySelector('input');
      el.addEventListener('change', () => {
        s.params = { ...defaultParams(s.type), ...(s.params || {}), [d.key]: el.checked };
        commit();
      });
      wrap.appendChild(row);
      continue;
    }
    const isRange = d.max - d.min <= 10;
    row.innerHTML = `<div class="top"><span>${d.label}</span><input type="number" min="${d.min}" max="${d.max}" step="${d.step}" data-param="${d.key}" /></div>` +
      (isRange ? `<input type="range" min="${d.min}" max="${d.max}" step="${d.step}" data-param="${d.key}" />` : '') +
      (d.hint ? `<small>${d.hint}</small>` : '');
    row.querySelectorAll('[data-param]').forEach((el) => {
      el.addEventListener('input', () => {
        const v = parseFloat(el.value);
        if (!Number.isFinite(v)) return;
        s.params = { ...defaultParams(s.type), ...(s.params || {}), [d.key]: Math.min(d.max, Math.max(d.min, v)) };
        row.querySelectorAll('[data-param]').forEach((o) => { if (o !== el) o.value = v; });
        syncMesh(s); updateDims();
      });
      el.addEventListener('change', () => commit());
    });
    wrap.appendChild(row);
  }
}

// Live controls for parametric architectural modules (Gothic & East Asian roofs, walls, facades, portals, torii).
function gothicFrameControls(s) {
  const g = (s.gothic = defaultGothicFrame(s.gothic || {}));
  const kind = g.kind || 'roof';
  const isEA = kind.startsWith('ea_');
  const palNames = {
    'dark-gothic': 'Dark Gothic Stone',
    'blackstone-blood': 'Blackstone & Crimson',
    'arcane-weathered': 'Weathered Dark Arcane',
    'classic-cathedral': 'Classic Cathedral Stone',
    'kyoto-crimson': 'Kyoto Vermilion & Slate',
    'imperial-jade': 'Imperial Jade & Crimson',
    'sakura-zen': 'Sakura Cedar & Ink Tile',
    'golden-temple': 'Golden Temple & Bamboo',
  };
  const palDict = isEA ? EAST_ASIAN_FRAME_PALETTES : GOTHIC_FRAME_PALETTES;
  const palOpts = Object.keys(palDict).map((id) => `<option value="${id}">${palNames[id] || id}</option>`).join('');
  const box = document.createElement('div');
  box.className = 'vault-box';

  if (kind === 'rose_window') {
    box.innerHTML = `
      <label class="row"><span>Palette</span><select data-gf="paletteId">${palOpts}</select></label>
      <div class="param"><div class="top"><span>Diameter <small>(odd blocks)</small></span><input type="number" min="5" max="13" step="2" data-gf="diameter" /></div></div>
      <small>3-block-deep circular stained-glass rose window with carved stone bevel rim and radial tracery.</small>`;
  } else if (kind === 'portal') {
    box.innerHTML = `
      <label class="row"><span>Palette</span><select data-gf="paletteId">${palOpts}</select></label>
      <label class="row"><span>Doorway style</span>
        <select data-gf="portalStyle">
          <option value="cathedral_triple">Cathedral triple portal</option>
          <option value="pointed_gable">Pointed gable hood</option>
          <option value="manor_porch">Manor portico porch</option>
          <option value="portcullis">Fortified iron portcullis</option>
        </select>
      </label>
      <div class="param"><div class="top"><span>Arch width</span><input type="number" min="3" max="9" step="2" data-gf="portalWidth" /></div></div>
      <div class="param"><div class="top"><span>Arch height</span><input type="number" min="4" max="12" step="1" data-gf="portalHeight" /></div></div>
      <label class="chk" data-gf-trif-row><input type="checkbox" data-gf="triforium" /> Triforium blind arcade gallery</label>
      <small>Deeply recessed Gothic doorway with stepped archivolts, wimperg gable hood &amp; lanterns.</small>`;
  } else if (kind === 'wall_volume') {
    box.innerHTML = `
      <label class="row"><span>Palette</span><select data-gf="paletteId">${palOpts}</select></label>
      <label class="row"><span>Windows</span>
        <select data-gf="windowStyle">
          <option value="lancet">Stained-glass lancets</option>
          <option value="arrow_slit">Iron-bar arrow slits</option>
          <option value="none">None (solid masonry)</option>
        </select>
      </label>
      <div class="param"><div class="top"><span>Stories</span><input type="number" min="1" max="2" step="1" data-gf="stories" /></div></div>
      <div class="param"><div class="top"><span>Bay spacing</span><input type="number" min="4" max="10" step="1" data-gf="baySpacing" /></div></div>
      <label class="chk"><input type="checkbox" data-gf="plinth" /> Stepped foundation plinth</label>
      <label class="chk"><input type="checkbox" data-gf="machicolations" /> Castle machicolations &amp; merlons</label>
      <label class="chk"><input type="checkbox" data-gf="gargoyles" /> Corner gargoyles</label>
      <small>Adds 3D exterior depth: corner quoins, rhythmic pilasters, stringcourses &amp; deeply recessed windows.</small>`;
  } else if (kind === 'tower_details') {
    box.innerHTML = `
      <label class="row"><span>Palette</span><select data-gf="paletteId">${palOpts}</select></label>
      <small>Adds corner buttress piers, horizontal stringcourses, recessed belfry louvre arches &amp; 4 corner pinnacle spirelets.</small>`;
  } else if (kind === 'fortified_wall' || kind === 'ea_wall') {
    box.innerHTML = `
      <label class="row"><span>Palette</span><select data-gf="paletteId">${palOpts}</select></label>
      <label class="row"><span>Wall shape</span>
        <select data-gf="wallPlan">
          <option value="straight">${isEA ? 'Flat Ishigaki Curtain Wall' : 'Flat Curtain Wall'}</option>
          <option value="l-corner">${isEA ? 'L-Corner Yagura Bastion' : 'L-Corner Bastion'}</option>
          <option value="t-junction">${isEA ? 'T-Junction Castle Hub' : 'T-Junction Hub'}</option>
          <option value="diagonal">45° Diagonal Wall</option>
          <option value="s-curve">${isEA ? 'S-Curve Masugata Chicane' : 'S-Curve Chicane'}</option>
          <option value="u-bastion">${isEA ? 'U-Salient Bastion Barbican' : 'U-Salient Bastion'}</option>
          <option value="gate-wall">${isEA ? 'Otemon Vaulted Gate Wall' : 'Portcullis Gate Wall'}</option>
          <option value="stepped">${isEA ? 'Terraced Mountain Castle Wall' : 'Terraced Hillside Wall'}</option>
        </select>
      </label>
      <div class="param"><div class="top"><span>Thickness <small>(odd)</small></span><input type="number" min="5" max="11" step="2" data-gf="thickness" /></div></div>
      <div class="param"><div class="top"><span>Segment span <small>(odd)</small></span><input type="number" min="11" max="35" step="2" data-gf="length" /></div></div>
      <div class="param"><div class="top"><span>Wall height</span><input type="number" min="6" max="34" step="1" data-gf="wallHeight" /></div></div>
      <div class="param"><div class="top"><span>${isEA ? 'Dobei & tile crest' : 'Parapet height'}</span><input type="number" min="2" max="10" step="1" data-gf="parapetHeight" /></div></div>
      <div class="param"><div class="top"><span>Gradient seed</span><input type="number" min="1" max="999999" step="1" data-gf="seed" /></div></div>
      <small>${isEA
        ? 'Thick modular Japanese ishigaki stone wall with vertical weathered stone gradient, white plaster dobei breastwork, ceramic tile coping eaves & height-adaptive vaulted galleries.'
        : 'Thick modular fortified wall with organic vertical stone gradient & height-adaptive blind arches, machicolations and vaulted patrol galleries.'}</small>`;
  } else if (kind === 'ea_roof') {
    box.innerHTML = `
      <label class="row"><span>Palette</span><select data-gf="paletteId">${palOpts}</select></label>
      <label class="row"><span>Roof silhouette</span>
        <select data-gf="roofStyle">
          <option value="irimoya">Irimoya (hip &amp; gable)</option>
          <option value="pagoda">Pagoda (4-sided curved)</option>
          <option value="gable">Kirizuma (sweeping gable)</option>
        </select>
      </label>
      <div class="param"><div class="top"><span>Eave overhang</span><input type="number" min="2" max="5" step="1" data-gf="eaveOverhang" /></div></div>
      <div class="param"><div class="top"><span>Roof rise</span><input type="number" min="3" max="16" step="1" data-gf="rise" /></div></div>
      <label class="chk"><input type="checkbox" data-gf="lanterns" /> Hanging corner lanterns</label>
      <label class="chk" data-gf-sorin-row><input type="checkbox" data-gf="sorin" /> Gilded sorin spire finial</label>
      <small>Concave sweeping tile roof with upturned flying corners, dark timber soffit &amp; dougong eave brackets.</small>`;
  } else if (kind === 'ea_facade') {
    box.innerHTML = `
      <label class="row"><span>Palette</span><select data-gf="paletteId">${palOpts}</select></label>
      <div class="param"><div class="top"><span>Bay spacing</span><input type="number" min="3" max="8" step="1" data-gf="baySpacing" /></div></div>
      <label class="chk"><input type="checkbox" data-gf="veranda" /> Wrap-around engawa veranda</label>
      <label class="chk"><input type="checkbox" data-gf="plinth" /> Ishigaki stone foundation plinth</label>
      <small>Exposed post-and-beam timber colonnade, nageshi tie-beams, recessed shoji windows &amp; engawa deck.</small>`;
  } else if (kind === 'ea_torii') {
    box.innerHTML = `
      <label class="row"><span>Palette</span><select data-gf="paletteId">${palOpts}</select></label>
      <div class="param"><div class="top"><span>Gate span <small>(odd)</small></span><input type="number" min="5" max="13" step="2" data-gf="portalWidth" /></div></div>
      <div class="param"><div class="top"><span>Gate height</span><input type="number" min="6" max="16" step="1" data-gf="portalHeight" /></div></div>
      <small>Ceremonial curved-lintel torii archway with stone kamebara bases, nuki beam, gilded plaque &amp; hanging lanterns.</small>`;
  } else {
    box.innerHTML = `
      <label class="row"><span>Palette</span><select data-gf="paletteId">${palOpts}</select></label>
      <label class="row"><span>Buttresses</span>
        <select data-gf="buttresses">
          <option value="flying">Flying buttresses (open arch)</option>
          <option value="stepped">Stepped buttresses</option>
          <option value="none">None</option>
        </select>
      </label>
      <div class="param" data-gf-gap-row><div class="top"><span>Flying arch span</span><input type="number" min="2" max="10" step="1" data-gf="buttressGap" /></div></div>
      <div class="param"><div class="top"><span>Bay spacing <small>(blocks)</small></span><input type="number" min="4" max="12" step="1" data-gf="baySpacing" /></div></div>
      <div class="sub-h">Inside the roof arch</div>
      <label class="chk"><input type="checkbox" data-gf="interiorBeams" /> Timber tie-beams &amp; fence trusses</label>
      <label class="chk"><input type="checkbox" data-gf="interiorRibs" /> Interior stone arch ribs</label>
      <label class="chk"><input type="checkbox" data-gf="lanterns" /> Hanging chains &amp; lanterns</label>
      <div class="sub-h">Outside the roof arch</div>
      <label class="chk"><input type="checkbox" data-gf="exteriorTrim" /> Stepped gable trim &amp; ridge cresting</label>
      <small>Inside beams, fence king-posts and stone ribs stay recessed under the roof, while buttresses and gable trim sit outside.</small>`;
  }

  const syncCond = () => {
    const gapRow = box.querySelector('[data-gf-gap-row]');
    if (gapRow) gapRow.hidden = s.gothic.buttresses !== 'flying';
    const trifRow = box.querySelector('[data-gf-trif-row]');
    if (trifRow) trifRow.hidden = s.gothic.portalStyle !== 'cathedral_triple';
    const sorinRow = box.querySelector('[data-gf-sorin-row]');
    if (sorinRow) sorinRow.hidden = s.gothic.roofStyle !== 'pagoda';
  };
  const update = (key, val) => {
    s.gothic = { ...defaultGothicFrame(s.gothic), [key]: val };
    syncCond();
    syncMesh(s); fillProps(); updateDims(); commit();
  };
  box.querySelectorAll('[data-gf]').forEach((el) => {
    const k = el.dataset.gf;
    if (el.type === 'checkbox') {
      el.checked = !!g[k];
      el.onchange = () => update(k, el.checked);
    } else if (el.type === 'number') {
      el.value = g[k];
      el.onchange = () => {
        let v = Math.round(parseFloat(el.value));
        if (!Number.isFinite(v)) return;
        v = Math.max(+el.min, Math.min(+el.max, v));
        if ((k === 'diameter' || k === 'portalWidth' || k === 'thickness' || ((kind === 'fortified_wall' || kind === 'ea_wall') && k === 'length')) && v % 2 === 0) {
          v = Math.min(+el.max, v + 1);
        }
        el.value = v;
        update(k, v);
      };
    } else {
      el.value = g[k];
      el.onchange = () => update(k, el.value);
    }
  });
  syncCond();
  return box;
}

// Roof controls for a vault, all in BLOCKS (the arch alone, pillars not included).
// Rise keeps the base where it is (so the roof stays on its pillars); length grows from
// the start of the roof; "keep ratio" makes the rise follow the span.
const blockScale = () => scaleFor(new THREE.Vector3(1, 1, 1)); // blocks per design unit, per axis
const roundHalf = (v) => Math.round(v * 2) / 2;

function vaultControls(s) {
  const isGothic = (s.params && s.params.arch) === 'gothic';
  const ratioButtons = isGothic
    ? '<button type="button" data-ratio="0.6667" title="Drop gothic arch (lower)">⅔</button>' +
      '<button type="button" data-ratio="0.866" title="Equilateral gothic arch (classic)">0.87</button>' +
      '<button type="button" data-ratio="1.2" title="Lancet gothic arch (tall)">1.2</button>'
    : '<button type="button" data-ratio="0.5" title="Semicircle">½</button>' +
      '<button type="button" data-ratio="0.3333" title="Squashed">⅓</button>' +
      '<button type="button" data-ratio="0.25" title="Flat">¼</button>';
  const innerOpts = '<option value="">Same as outside</option>' + BLOCKS.map((b) => `<option value="${b.id}">${b.name}</option>`).join('');
  const box = document.createElement('div');
  box.className = 'vault-box';
  box.innerHTML = `
    <div class="seg" data-vault="arch">
      <button type="button" data-arch="rounded" class="${isGothic ? '' : 'active'}" title="Rounded barrel vault">⌒ Rounded</button>
      <button type="button" data-arch="gothic" class="${isGothic ? 'active' : ''}" title="Pointed Gothic arch">⋀ Gothic</button>
    </div>
    <div class="roof-size" data-vault="summary"></div>
    <div class="param"><div class="top"><span>Span <small>(width, blocks)</small></span><input type="number" min="1" max="400" step="1" data-vault="span" /></div>
      <input type="range" min="3" max="120" step="1" data-vault="span" /></div>
    <div class="param"><div class="top"><span>Rise <small>(arch height only, blocks)</small></span><input type="number" min="0.5" max="200" step="0.5" data-vault="rise" /></div>
      <input type="range" min="1" max="120" step="0.5" data-vault="rise" /></div>
    <div class="param"><div class="top"><span>Length <small>(blocks)</small></span><input type="number" min="1" max="1000" step="1" data-vault="length" /></div>
      <input type="range" min="3" max="200" step="1" data-vault="length" /></div>
    <div class="ratio-row"><span>rise / span <b data-vault="ratio"></b></span>
      ${ratioButtons}
      <label class="chk" title="Changing the span also scales the rise"><input type="checkbox" data-vault="lock" /> keep ratio</label></div>
    <label class="row" title="Use a different block on the inside ceiling of the arch (needs shell thickness ≥ 2)"><span>Inside ceiling</span><select data-vault="innerMat">${innerOpts}</select></label>
    ${isGothic ? `<button type="button" class="wide" data-gothic-frame="1" title="Add contrasting interior fence beams, stone ribs, lanterns & exterior gable trim + flying buttresses">🏰 Add beams, fences &amp; buttresses</button>` : ''}
    <div class="sub-h">Connect another roof</div>
    <div class="btn-row">
      <button type="button" data-connect="cross" title="A second vault crossing this one at 90° (groin vault)">✚ Crossing 90°</button>
      <button type="button" data-connect="branch" title="A vault leaving this one at 90° from its center (T-junction)">⊢ Branch 90°</button>
    </div>
    <small>Roofs with "Join with other roofs" on merge automatically: change either roof's rise, span or shape and the intersection follows.</small>`;
  const base = () => s.position[1] - Math.abs(s.scale[1]) / 2;
  const setRise = (blocks) => {
    const b = base();
    s.scale[1] = Math.max(0.5, blocks) / blockScale()[1];
    s.position[1] = b + s.scale[1] / 2;
  };
  const setSpan = (blocks) => {
    const sc = blockScale();
    const ratio = (Math.abs(s.scale[1]) * sc[1]) / (Math.abs(s.scale[0]) * sc[0]);
    s.scale[0] = (Math.max(1, blocks) / sc[0]) * Math.sign(s.scale[0] || 1);
    if (s.params && s.params.lockRatio) setRise(roundHalf(blocks * ratio));
  };
  const setLength = (blocks) => {
    // keep the start of the roof fixed and grow along its own length axis
    const old = Math.abs(s.scale[2]);
    const len = Math.max(1, blocks) / blockScale()[2];
    const a = s.rotation[1] * DEG, d = (len - old) / 2;
    s.scale[2] = len * Math.sign(s.scale[2] || 1);
    s.position[0] += Math.sin(a) * d;
    s.position[2] += Math.cos(a) * d;
  };
  box.querySelectorAll('[data-arch]').forEach((b) => b.onclick = () => {
    const arch = b.dataset.arch;
    if (((s.params && s.params.arch) || 'rounded') === arch) return;
    s.params = { ...defaultParams('vault'), ...(s.params || {}), arch };
    syncMesh(s); renderParams(); fillProps(); updateDims(); commit();
  });
  const wire = (name, fn) => box.querySelectorAll(`[data-vault="${name}"]`).forEach((el) => {
    el.addEventListener('input', () => { const v = parseFloat(el.value); if (Number.isFinite(v)) { fn(v); syncMesh(s); fillProps(); updateDims(); } });
    el.addEventListener('change', () => commit());
  });
  wire('span', setSpan);
  wire('rise', setRise);
  wire('length', setLength);
  box.querySelectorAll('[data-ratio]').forEach((b) => b.onclick = () => {
    const spanBlocks = Math.abs(s.scale[0]) * blockScale()[0];
    setRise(roundHalf(spanBlocks * parseFloat(b.dataset.ratio)));
    syncMesh(s); fillProps(); commit();
  });
  box.querySelector('[data-vault="lock"]').onchange = (e) => { s.params = { ...(s.params || {}), lockRatio: e.target.checked }; commit(); };
  box.querySelector('[data-vault="innerMat"]').onchange = (e) => {
    const innerMat = e.target.value;
    const curThick = (s.params && s.params.thickness) || 0;
    const thickness = innerMat && curThick < 2 ? 2 : curThick;
    s.params = { ...defaultParams('vault'), ...(s.params || {}), innerMat, thickness };
    syncMesh(s); fillProps(); commit();
  };
  const gfBtn = box.querySelector('[data-gothic-frame]');
  if (gfBtn) gfBtn.onclick = () => addGothicFrameForVault(s);
  box.querySelectorAll('[data-connect]').forEach((b) => b.onclick = () => connectVault(s, b.dataset.connect));
  return box;
}

function addGothicFrameForVault(s) {
  const sc = blockScale();
  const span = Math.max(5, Math.round(Math.abs(s.scale[0]) * sc[0]));
  const rise = Math.max(4, Math.round(Math.abs(s.scale[1]) * sc[1]));
  const length = Math.max(4, Math.round(Math.abs(s.scale[2]) * sc[2]));
  const baseY = Math.max(0, Math.round((s.position[1] - Math.abs(s.scale[1]) / 2) * sc[1]));
  const p = { ...defaultParams('vault'), ...(s.params || {}) };
  // Give the roof a 2-block shell + dark oak interior ceiling if it was single-layer
  if (!p.innerMat) {
    s.params = { ...p, thickness: Math.max(2, p.thickness || 1), innerMat: s.material === 'dark_oak' ? 'tuff_bricks' : 'dark_oak' };
    syncMesh(s);
  }
  const rotY = ((Math.round((s.rotation[1] || 0) / 90) * 90) % 360 + 360) % 360;
  const f = {
    id: nextId++,
    type: 'gothic_frame',
    name: `${s.name} beams & buttresses`,
    mode: 'add',
    material: 'deepslate_bricks',
    visible: true,
    position: [s.position[0], 0, s.position[2]],
    rotation: [0, rotY, 0],
    scale: [1, 1, 1],
    params: {},
    repeat: defaultRepeat(),
    group: s.group || 'Gothic Framing',
    gothic: defaultGothicFrame({
      name: `${s.name} beams & buttresses`,
      span,
      rise,
      length,
      wallHeight: baseY,
      wallSpan: Math.max(3, span - 2),
      thickness: Math.max(2, p.thickness || 2),
      point: p.point ?? 1.15,
      flatten: p.flatten ?? 0,
      buttresses: baseY >= 4 ? 'flying' : 'none',
    }),
  };
  shapes.splice(shapes.indexOf(s) + 1, 0, f);
  buildMesh(f);
  select(f.id);
  commit();
}

// Fill the vault controls with the selected roof's size in blocks.
function fillVaultControls(s) {
  const sc = blockScale();
  const span = roundHalf(Math.abs(s.scale[0]) * sc[0]);
  const rise = roundHalf(Math.abs(s.scale[1]) * sc[1]);
  const length = roundHalf(Math.abs(s.scale[2]) * sc[2]);
  const set = (el, v) => {
    if (el.type === 'range' && v > parseFloat(el.max)) el.max = Math.ceil(v);
    if (document.activeElement !== el) el.value = v;
  };
  document.querySelectorAll('[data-vault="span"]').forEach((el) => set(el, span));
  document.querySelectorAll('[data-vault="rise"]').forEach((el) => set(el, rise));
  document.querySelectorAll('[data-vault="length"]').forEach((el) => set(el, length));
  const r = document.querySelector('[data-vault="ratio"]');
  if (r) r.textContent = (rise / span).toFixed(2);
  const lock = document.querySelector('[data-vault="lock"]');
  if (lock) lock.checked = !!(s.params && s.params.lockRatio);
  const innerSel = document.querySelector('[data-vault="innerMat"]');
  if (innerSel && document.activeElement !== innerSel) innerSel.value = (s.params && s.params.innerMat) || '';
  const sum = document.querySelector('[data-vault="summary"]');
  if (sum) {
    const box = computeBounds();
    const baseY = box.isEmpty() ? 0 : roundHalf((s.position[1] - Math.abs(s.scale[1]) / 2 - box.min.y) * sc[1]);
    const thick = (s.params && s.params.thickness) || 0;
    const isGothic = (s.params && s.params.arch) === 'gothic';
    sum.innerHTML = `<b>${isGothic ? 'Gothic roof' : 'Roof only'}:</b> ${span} wide × ${rise} high × ${length} long<br>` +
      `<small>arch starts at y = ${baseY}, ${isGothic ? 'peak' : 'crown'} at y = ${baseY + rise}${thick ? ` · shell ${thick} thick` : ''}</small>`;
  }
}

// Add a second vault at 90°: a full crossing through the center, or a branch from the center outward.
function connectVault(s, kind) {
  const span = Math.abs(s.scale[0]), rise = Math.abs(s.scale[1]);
  const base = s.position[1] - rise / 2;
  const rotY = s.rotation[1] * DEG;
  // this vault's local x axis (across its span) in world space
  const ax = [Math.cos(rotY), 0, -Math.sin(rotY)];
  const length = kind === 'cross' ? span * 3 : span * 1.5;
  const off = kind === 'cross' ? 0 : length / 2;
  s.params = { ...defaultParams('vault'), ...(s.params || {}), join: true };
  const c = makeShape('vault', {
    name: kind === 'cross' ? `${s.name} crossing` : `${s.name} branch`,
    material: s.material,
    position: [s.position[0] + ax[0] * off, base + rise / 2, s.position[2] + ax[2] * off],
    rotation: [0, ((s.rotation[1] + 90) % 360), 0],
    scale: [span, rise, length],
    params: { ...defaultParams('vault'), ...s.params, join: true, lockRatio: false },
  });
  shapes.splice(shapes.indexOf(s) + 1, 0, c);
  buildMesh(c);
  select(c.id);
  commit();
}

function fillProps() {
  const s = selected();
  $('props').hidden = !s;
  if (!s) return;
  if ($('p-params').dataset.for !== paramsKey(s)) renderParams();
  const set = (el, v) => { if (document.activeElement !== el) el.value = v; };
  set($('p-name'), s.name);
  $('props').classList.toggle('is-stamp', isExact(s));
  if (isExact(s)) {
    const st = exactStamp(s);
    const gfKindNames = {
      roof: 'Beams & buttresses',
      wall_volume: 'Wall volume & lancets',
      portal: 'Gothic portal',
      rose_window: 'Rose window',
      tower_details: 'Tower details',
      fortified_wall: 'Fortified wall',
      ea_roof: 'Curved eave roof',
      ea_facade: 'Timber & shoji facade',
      ea_torii: 'Torii gate',
      ea_wall: 'Ishigaki wall',
    };
    const gfKind = (s.gothic && s.gothic.kind) || 'roof';
    const gfLabel = s.type === 'gothic_frame' ? (gfKindNames[gfKind] || 'Detail stamp') : '';
    $('p-stamp-label').textContent = s.type === 'wall' ? 'Wall' : s.type === 'gothic_frame' ? (gfKind.startsWith('ea_') ? 'Japanese' : 'Gothic') : 'Stamp';
    $('p-stamp-name').textContent = s.type === 'wall'
      ? `${s.wall.length} long × ${s.wall.height} high × ${s.wall.profile.depth} deep`
      : s.type === 'gothic_frame'
        ? (st ? `${gfLabel} (${st.size.join(' × ')})` : gfLabel)
        : st ? `${st.name} (${st.size.join(' × ')})` : 'missing stamp';
    $('p-edit-stamp').hidden = s.type === 'gothic_frame';
  }
  set($('p-group'), s.group || '');
  $('p-mode').value = s.mode;
  $('p-mat').value = s.material;
  $('p-mat').disabled = s.mode === 'sub';
  document.querySelectorAll('[data-vec]').forEach((el) => set(el, s[el.dataset.vec][+el.dataset.i]));
  const p = { ...defaultParams(s.type), ...(s.params || {}) };
  document.querySelectorAll('#p-params [data-param]').forEach((el) => { if (el.type === 'checkbox') el.checked = !!p[el.dataset.param]; else set(el, p[el.dataset.param]); });
  if (s.type === 'vault') fillVaultControls(s);
  const r = s.repeat || defaultRepeat();
  set($('r-count'), r.count); $('r-axis').value = r.axis; set($('r-spacing'), r.spacing);
}

function initProps() {
  const sel = $('p-mat');
  for (const b of BLOCKS) {
    const o = document.createElement('option');
    o.value = b.id; o.textContent = b.name;
    sel.appendChild(o);
  }
  $('p-name').addEventListener('input', (e) => { const s = selected(); if (s) { s.name = e.target.value; renderShapeList(); } });
  $('p-name').addEventListener('change', () => commit());
  $('p-mode').addEventListener('change', (e) => { const s = selected(); if (!s) return; s.mode = e.target.value; syncMesh(s); renderShapeList(); fillProps(); updateDims(); commit(); });
  $('p-mat').addEventListener('change', (e) => { const s = selected(); if (!s) return; s.material = e.target.value; syncMesh(s); renderShapeList(); commit(); });
  document.querySelectorAll('[data-vec]').forEach((el) => {
    el.addEventListener('input', () => {
      const s = selected(); if (!s) return;
      const v = parseFloat(el.value);
      if (!Number.isFinite(v)) return;
      if (el.dataset.vec === 'scale' && Math.abs(v) < 0.05) return;
      s[el.dataset.vec][+el.dataset.i] = v;
      if (isExact(s)) normalizeStamp(s);
      syncMesh(s); updateDims();
    });
    el.addEventListener('change', () => commit());
  });
  const repeatInput = () => {
    const s = selected(); if (!s) return;
    const count = Math.max(1, Math.min(200, Math.round(parseFloat($('r-count').value) || 1)));
    const spacing = parseFloat($('r-spacing').value);
    s.repeat = { count, axis: $('r-axis').value, spacing: Number.isFinite(spacing) ? spacing : 0 };
    syncMesh(s); updateDims();
  };
  ['r-count', 'r-axis', 'r-spacing'].forEach((id) => {
    $(id).addEventListener('input', repeatInput);
    $(id).addEventListener('change', () => { repeatInput(); commit(); });
  });
  $('p-edit-stamp').onclick = () => {
    const s = selected(); if (!s) return;
    if (s.type === 'stamp') editStamp(s.stampId);
    if (s.type === 'wall') { wallTarget = s.id; wallEditor.open(s.wall); }
  };
  $('p-group').addEventListener('change', (e) => {
    const s = selected(); if (!s) return;
    s.group = e.target.value.trim();
    renderShapeList(); commit();
  });
  $('p-dup').onclick = () => duplicate(false);
  $('p-mirror').onclick = () => duplicate(true);
  $('p-del').onclick = deleteSelected;
}

function duplicate(mirror) {
  const s = selected(); if (!s) return;
  const c = JSON.parse(JSON.stringify(s));
  c.id = nextId++;
  if (mirror) {
    // reflect across the x = 0 plane: flip x position, x scale, and y/z rotation
    c.name = s.name + ' (mirror)';
    c.position[0] = -c.position[0];
    c.scale[0] = -c.scale[0];
    c.rotation[1] = -c.rotation[1];
    c.rotation[2] = -c.rotation[2];
    if (c.repeat && c.repeat.axis === 'x') c.repeat.spacing = -c.repeat.spacing;
  } else {
    c.name = s.name + ' copy';
    c.position[0] += 1; c.position[2] += 1;
  }
  shapes.splice(shapes.indexOf(s) + 1, 0, c);
  buildMesh(c);
  select(c.id);
  commit();
}

function deleteSelected() {
  const s = selected(); if (!s) return;
  tc.detach();
  disposeMesh(meshes.get(s.id));
  meshes.delete(s.id);
  shapes = shapes.filter((x) => x !== s);
  selectedId = null;
  renderShapeList(); fillProps(); updateDims();
  commit();
}

// ---------------------------------------------------------------- UI: settings
function initSettings() {
  $('bpu').addEventListener('change', (e) => {
    const v = parseFloat(e.target.value);
    if (v > 0) { settings.bpu = v; updateDims(); commit(); }
  });
  $('scale-fix').onclick = () => {
    settings.bpu = Math.max(1, Math.round(settings.bpu));
    settings.stretch = [1, 1, 1];
    applySettingsUI(); updateDims(); commit();
  };
  // typing a size rescales ONCE (sets blocks-per-unit); later edits don't re-fit
  ['dim-w', 'dim-h', 'dim-d'].forEach((id, axis) => $(id).addEventListener('change', (e) => {
    const v = Math.max(1, Math.round(parseFloat(e.target.value) || 1));
    const box = computeBounds();
    if (box.isEmpty()) return;
    const size = Math.max(1e-6, box.getSize(new THREE.Vector3()).getComponent(axis));
    if (settings.keepProp) {
      settings.bpu = Math.round((v / size) * 1000) / 1000;
      settings.stretch = [1, 1, 1];
    } else {
      settings.stretch = [...(settings.stretch || [1, 1, 1])];
      settings.stretch[axis] = Math.round((v / size / settings.bpu) * 1000) / 1000;
    }
    applySettingsUI(); updateDims(); commit();
  }));
  $('keep-prop').onchange = (e) => {
    settings.keepProp = e.target.checked;
    if (settings.keepProp) settings.stretch = [1, 1, 1];
    updateDims(); commit();
  };
  document.querySelectorAll('.presets [data-mult]').forEach((b) => b.onclick = () => {
    const k = parseFloat(b.dataset.mult);
    settings.bpu = Math.round(settings.bpu * k * 1000) / 1000;
    applySettingsUI(); updateDims(); commit();
  });
  const bind = (id, key, conv = (el) => el.checked) => $(id).addEventListener('change', (e) => { settings[key] = conv(e.target); applySettingsUI(); commit(); });
  bind('opt-slabs', 'slabs');
  bind('opt-topslabs', 'topSlabs');
  bind('opt-stairs', 'stairs');
  bind('opt-corners', 'stairCorners');
  bind('opt-hollow', 'hollow');
  bind('opt-wall-texturing', 'wallTexturing');
  if ($('opt-wall-texturing-panel')) bind('opt-wall-texturing-panel', 'wallTexturing');
  bind('opt-quality', 'quality', (el) => el.value);
  bind('opt-auto', 'auto');
  $('opt-threshold').addEventListener('input', (e) => { $('out-threshold').textContent = Math.round(e.target.value * 100) + '%'; });
  bind('opt-threshold', 'threshold', (el) => parseFloat(el.value));
  if ($('live-palette')) $('live-palette').addEventListener('change', (e) => switchLivePalette(e.target.value));
  $('btn-convert').onclick = convert;
}

function applySettingsUI() {
  $('bpu').value = settings.bpu;
  if ($('snap').checked) tc.setTranslationSnap(1 / settings.bpu);
  $('keep-prop').checked = settings.keepProp;
  $('opt-slabs').checked = settings.slabs;
  $('opt-topslabs').checked = settings.topSlabs;
  $('opt-topslabs').disabled = !settings.slabs && !settings.stairs;
  $('opt-stairs').checked = settings.stairs;
  $('opt-corners').checked = settings.stairCorners;
  $('opt-corners').disabled = !settings.stairs;
  $('opt-hollow').checked = settings.hollow;
  const texOn = settings.wallTexturing !== false;
  if ($('opt-wall-texturing')) $('opt-wall-texturing').checked = texOn;
  if ($('opt-wall-texturing-panel')) $('opt-wall-texturing-panel').checked = texOn;
  $('opt-quality').value = settings.quality;
  $('opt-auto').checked = settings.auto;
  $('opt-threshold').value = settings.threshold;
  $('out-threshold').textContent = Math.round(settings.threshold * 100) + '%';
  const wo = settings.worldOrigin || { x: 0, y: 0, z: 0, rot: 0 };
  manualView.setWorldOrigin(wo, { silent: true });
  blockView.setWorldRot(wo.rot || 0);
  syncLivePaletteUI();
}

// Detect which architectural style & palette the active scene belongs to (for live palette switching).
function detectScenePalette() {
  if (activeLayout && activeLayout.styleId && activeLayout.paletteId) {
    return { styleId: activeLayout.styleId, paletteId: activeLayout.paletteId };
  }
  for (const s of shapes) {
    const pid = (s.gothic && s.gothic.paletteId) || (s.params && s.params.texPalette);
    if (!pid) continue;
    for (const styleId of ['gothic', 'japanese']) {
      const st = getStyle(styleId);
      if ((st.palettes || []).some((p) => p.id === pid)) return { styleId, paletteId: pid };
    }
  }
  return null;
}

function syncLivePaletteUI() {
  const wrap = $('live-palette-wrap');
  const sel = $('live-palette');
  if (!wrap || !sel) return;
  const info = detectScenePalette();
  if (!info) { wrap.hidden = true; return; }
  const st = getStyle(info.styleId);
  const pals = st.palettes || [];
  if (sel.dataset.style !== info.styleId || sel.options.length !== pals.length) {
    sel.innerHTML = pals.map((p) => `<option value="${p.id}">${p.name}</option>`).join('');
    sel.dataset.style = info.styleId;
  }
  sel.value = info.paletteId;
  wrap.hidden = false;
}

function shapeSpecToItem(spec, { offsetX = 0, wallSuffix = '', fallbackGroup = 'Structure' } = {}) {
  const baseGroup = spec.group || fallbackGroup;
  const item = {
    id: nextId++,
    type: spec.type,
    name: wallSuffix ? `${spec.name}${wallSuffix}` : spec.name,
    mode: spec.mode || 'add',
    material: spec.material || 'stone',
    visible: spec.visible !== false,
    position: [spec.position[0] + offsetX, spec.position[1], spec.position[2]],
    rotation: [...(spec.rotation || [0, 0, 0])],
    scale: [...spec.scale],
    params: { ...defaultParams(spec.type), ...(spec.params || {}) },
    repeat: { ...defaultRepeat(), ...(spec.repeat || {}) },
    group: wallSuffix ? `${baseGroup}${wallSuffix}` : baseGroup,
  };
  if (spec.gothic) item.gothic = { ...spec.gothic };
  return item;
}

// Live-switch the architectural stone palette while preserving camera angle and progress.
function switchLivePalette(newPaletteId) {
  const info = detectScenePalette();
  if (!info || !newPaletteId || info.paletteId === newPaletteId) return;
  if (activeLayout) {
    const plan = buildLayout(activeLayout.layoutId, activeLayout.size, newPaletteId, activeLayout.opts || {});
    shapes = [];
    nextId = 1;
    selectedId = null;
    selectedGroup = null;
    gothicCache.clear();
    for (const spec of plan.shapes) shapes.push(shapeSpecToItem(spec, { fallbackGroup: plan.layout.name }));
    activeLayout = { ...activeLayout, paletteId: plan.palette.id };
  } else {
    const oldPal = getPalette(info.styleId, info.paletteId);
    const newPal = getPalette(info.styleId, newPaletteId);
    const matMap = new Map();
    for (const k of ['wall', 'infill', 'trim', 'roof', 'wood']) {
      if (oldPal.mats[k] && newPal.mats[k] && !matMap.has(oldPal.mats[k])) matMap.set(oldPal.mats[k], newPal.mats[k]);
    }
    gothicCache.clear();
    for (const s of shapes) {
      if (s.gothic && s.gothic.paletteId) s.gothic = { ...s.gothic, paletteId: newPal.id };
      if (s.material && matMap.has(s.material)) s.material = matMap.get(s.material);
      if (s.params && s.params.innerMat && matMap.has(s.params.innerMat)) s.params.innerMat = matMap.get(s.params.innerMat);
      if (s.params && s.params.texPalette) s.params = { ...s.params, texPalette: newPal.id };
    }
    applyPaletteTexturing(shapes, newPal, buildName || info.styleId);
  }
  rebuildMeshes();
  renderShapeList();
  fillProps();
  syncLivePaletteUI();
  commit();
  if (view === 'blocks' || view === 'layers' || view === 'materials') convert();
}

// ---------------------------------------------------------------- UI: layers & materials
function setLayer(y, fromSlider = false) {
  if (!voxels) return;
  layer = Math.max(0, Math.min(voxels.H - 1, y));
  if (fromSlider && view === 'blocks') $('layer-all').checked = false;
  syncBlockViewLayer();
  manualView.setLayer(layer, { silent: true });
  updateLayerUI();
}

function updateLayerUI() {
  const v = voxels;
  $('layer-slider').disabled = !v;
  if (!v) {
    $('layer-info').textContent = 'Convert to see layers.';
    $('layer-y').textContent = '';
    syncBlocksGlowUI();
    syncFocusStepPill();
    return;
  }
  $('layer-slider').value = layer;
  const pl = summary.perLayer[layer];
  $('layer-y').textContent = `${layer + 1} / ${v.H}`;
  const doneCount = [...built].filter((y) => y < v.H).length;
  const oy = settings.worldOrigin && Number.isFinite(settings.worldOrigin.y) ? Math.trunc(settings.worldOrigin.y) : 0;
  const yTxt = oy !== 0 ? `Y=${layer + oy}` : `y +${layer}`;
  $('layer-info').innerHTML = `Layer <b>${layer + 1}</b> (${yTxt}) · <b>${pl.full}</b> blocks · <b>${pl.slab}</b> slabs · <b>${pl.stair}</b> stairs` + (pl.custom ? ` · <b>${pl.custom}</b> stamp blocks` : '') +
    (built.has(layer) ? ' · ✅ built' : '') + `<br><small>${doneCount} of ${v.H} layers marked built</small>`;
  $('layer-built').checked = built.has(layer);
  syncFocusStepPill();
}

function toggleActiveLayerBuilt(forceState = null) {
  if (!voxels) return;
  const y = layer;
  const had = built.has(y);
  const next = forceState === null ? !had : !!forceState;
  if (next) built.add(y); else built.delete(y);
  updateLayerUI();
  manualView.syncBuiltUI();
  save();
  showToast(
    next ? `✓ Marked Layer ${y + 1} built` : `Unmarked Layer ${y + 1}`,
    {
      actionLabel: 'Undo',
      onAction: () => {
        if (had) built.add(y); else built.delete(y);
        updateLayerUI();
        manualView.syncBuiltUI();
        save();
      },
    },
  );
}

function renderMaterials() {
  materialsView.refresh();
}

function initLayers() {
  $('layer-slider').addEventListener('input', (e) => setLayer(+e.target.value, true));
  $('layer-up').onclick = () => setLayer(layer + 1, true);
  $('layer-down').onclick = () => setLayer(layer - 1, true);
  $('layer-built').onchange = (e) => toggleActiveLayerBuilt(e.target.checked);
  $('layer-ghost').onchange = (e) => { manualView.setGhost(e.target.checked); };
  $('layer-all').onchange = () => syncBlockViewLayer();
  $('layer-all').checked = true;
}

// ---------------------------------------------------------------- views
function syncBlocksWalkUI(on) {
  const btn = $('btn-blocks-walk');
  if (btn) {
    btn.classList.toggle('active', !!on);
    btn.textContent = on ? '✕ Exit Walk' : '🚶 Walk';
  }
  const hud = $('blocks-walk-hud');
  if (hud) hud.hidden = !on || view !== 'blocks';
  if (on) {
    $('block-tip').hidden = true;
    blockView.clearPick();
  }
  syncBlocksGlowUI();
  syncFocusStepPill();
}

function setView(v) {
  const wasFullTab = view === 'layouts' || view === 'materials';
  if (v !== 'blocks' && blockView.isWalking) {
    blockView.exitWalk({ restoreControlsEnabled: false });
  }
  view = v;
  document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('active', t.dataset.view === v));
  $('workspace').hidden = v === 'layouts' || v === 'materials';
  if ($('btn-focus')) $('btn-focus').hidden = v === 'layouts' || v === 'materials';
  if ($('tb-panel-toggles')) $('tb-panel-toggles').hidden = v === 'layouts' || v === 'materials';
  if ((v === 'layouts' || v === 'materials') && window._closeCompactDrawers) window._closeCompactDrawers();
  $('layouts-view').hidden = v !== 'layouts';
  $('materials-view').hidden = v !== 'materials';
  if ($('blocks-walk-hud')) $('blocks-walk-hud').hidden = v !== 'blocks' || !blockView.isWalking;
  if (v === 'layouts' || v === 'materials') {
    $('block-tip').hidden = true;
    blockView.clearPick();
    syncBlocksGlowUI();
    syncFocusStepPill();
    manualView.setActive(false);
    orbit.enabled = false;
    blockView.controls.enabled = false;
    tc.enabled = false;
    tc.detach();
    if (v === 'layouts') {
      requestAnimationFrame(() => layoutBrowser && layoutBrowser.refresh());
    } else {
      if (!voxels || !settings.auto) convert();
      materialsView.refresh();
    }
    return;
  }
  if (wasFullTab) resize();
  $('layer-wrap').hidden = v !== 'layers';
  $('gizmo-bar').hidden = v !== 'design';
  $('blocks-bar').hidden = v !== 'blocks';
  $('block-tip').hidden = true;
  blockView.clearPick();
  if (overlayGroup) overlayGroup.visible = v === 'design';
  orbit.enabled = v === 'design';
  blockView.controls.enabled = v === 'blocks' && !blockView.isWalking;
  tc.enabled = v === 'design';
  if (v === 'design' && selected()) tc.attach(meshes.get(selectedId)); else tc.detach();
  if (v !== 'design' && (!voxels || !settings.auto)) convert();
  manualView.setActive(v === 'layers');
  syncLivePaletteUI();
  syncBlocksGlowUI();
  syncFocusStepPill();
  updateGuidance();
  updateDims();
}

function loadArchitecturalLayout(plan, { targetView = 'layers', replace = true, openLitematica = false } = {}) {
  let offsetX = 0;
  const isWallLayout = plan.layout?.category === 'wall';
  let wallSuffix = '';
  if (replace) {
    shapes = [];
    nextId = 1;
    built = new Set();
    gathered = new Set();
    settings.blockSwaps = {};
    activeSavedBuildId = null;
    buildName = (plan.meta && plan.meta.planName) ? `${plan.layout.name} (${plan.meta.planName})` : plan.layout.name;
    activeLayout = {
      layoutId: plan.layout.id,
      styleId: plan.style.id,
      paletteId: plan.palette.id,
      size: { ...plan.size },
      opts: { ...(plan.opts || {}) },
    };
    soloGroup = null;
    selectedGroup = null;
    selectedId = null;
  } else {
    activeLayout = null;
    const existing = computeBounds();
    if (!existing.isEmpty()) {
      const gap = isWallLayout ? 0 : 6;
      offsetX = Math.round(existing.max.x + gap - plan.bounds.min[0]);
    }
    if (isWallLayout) {
      const existingWallCount = shapes.filter((s) => s.type === 'gothic_frame' && (s.gothic?.kind === 'fortified_wall' || s.gothic?.kind === 'ea_wall')).length;
      wallSuffix = ` #${existingWallCount + 1}`;
    }
  }
  for (const spec of plan.shapes) {
    shapes.push(shapeSpecToItem(spec, { offsetX, wallSuffix, fallbackGroup: plan.layout.name }));
  }
  settings.bpu = 1;
  settings.stretch = [1, 1, 1];
  settings.stairs = true;
  settings.slabs = true;
  lastDims = null;
  layer = 0;
  setVoxels(null);
  rebuildMeshes();
  applySettingsUI();
  renderShapeList();
  fillProps();
  commit();
  if (openLitematica) litematicaView.pendingOpen = true;
  setView(targetView);
  if (targetView === 'design') frameDesign();
}

function initViews() {
  document.querySelectorAll('.tab').forEach((t) => t.onclick = () => setView(t.dataset.view));
  document.querySelectorAll('[data-gizmo]').forEach((b) => b.onclick = () => setGizmo(b.dataset.gizmo));
  $('snap').onchange = (e) => {
    const on = e.target.checked;
    tc.setTranslationSnap(on ? 1 / settings.bpu : null); tc.setRotationSnap(on ? 15 * DEG : null); tc.setScaleSnap(on ? 0.25 : null);
  };
  $('show-bounds').onchange = updateDims;
  $('show-blocks').onchange = (e) => setOverlay(e.target.checked);
  const setColorMode = (m) => {
    blockView.setColorMode(m);
    manualView.setColorMode(m);
    document.querySelectorAll('#color-mode button').forEach((b) => b.classList.toggle('active', b.dataset.color === m));
    $('shape-legend').hidden = m !== 'shape';
    try { localStorage.setItem('shape-layers:colorMode', m); } catch { /* ignore */ }
    updateOverlay();
  };
  document.querySelectorAll('#color-mode button').forEach((b) => b.onclick = () => setColorMode(b.dataset.color));
  let savedMode = 'material';
  try { savedMode = localStorage.getItem('shape-layers:colorMode') || 'material'; } catch { /* ignore */ }
  setColorMode(savedMode);

  if ($('btn-blocks-glow')) {
    $('btn-blocks-glow').onclick = () => setLayerGlow(!blockView.layerOutlines);
  }
  document.querySelectorAll('#blocks-glow-legend button[data-form]').forEach((b) => {
    b.onclick = () => toggleBlocksHighlightForm(b.dataset.form);
  });
  document.querySelectorAll('#blocks-3d-compass button[data-dir]').forEach((b) => {
    b.onclick = () => blockView.setCardinalView(b.dataset.dir);
  });
  setLayerGlow(manualView.layerOutlines, { fromManual: true, silent: true });

  if ($('fsp-prev')) {
    $('fsp-prev').onclick = () => {
      if (view === 'layers') manualView.stepBy(-1);
      else setLayer(layer - 1, true);
    };
  }
  if ($('fsp-next')) {
    $('fsp-next').onclick = () => {
      if (view === 'layers') manualView.stepBy(1);
      else setLayer(layer + 1, true);
    };
  }
  if ($('fsp-built')) {
    $('fsp-built').onclick = () => {
      if (view === 'layers') manualView.toggleCurrentStepBuilt();
      else toggleActiveLayerBuilt();
    };
  }
  if ($('fsp-panels')) {
    $('fsp-panels').onclick = () => { if (window._toggleFocusMode) window._toggleFocusMode(); };
  }

  if ($('btn-blocks-walk')) {
    $('btn-blocks-walk').onclick = () => {
      if (!voxels) { convert(); return; }
      blockView.toggleWalk();
    };
  }
  if ($('blocks-walk-reset')) $('blocks-walk-reset').onclick = () => blockView.resetWalkSpawn();
  if ($('blocks-walk-exit')) $('blocks-walk-exit').onclick = () => blockView.exitWalk();
  if ($('btn-blocks-swap')) $('btn-blocks-swap').onclick = () => openBlockSwapper();

  // hover a block in the Blocks view to see exactly what it is
  canvas.addEventListener('pointermove', (e) => {
    if (view !== 'blocks' || e.buttons || blockView.isWalking) { $('block-tip').hidden = true; return; }
    const r = canvas.getBoundingClientRect();
    const hit = blockView.pick(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1));
    const tip = $('block-tip');
    if (!hit) { tip.hidden = true; return; }
    const wc = formatWorldCoords(hit.x, hit.y, hit.z, settings.worldOrigin);
    tip.textContent = `${hit.label}  ·  ${wc.text}`;
    tip.hidden = false;
    tip.style.left = (e.clientX - r.left + 14) + 'px';
    tip.style.top = (e.clientY - r.top + 14) + 'px';
  });
  canvas.addEventListener('dblclick', (e) => {
    if (view !== 'blocks' || blockView.isWalking) return;
    const r = canvas.getBoundingClientRect();
    const hit = blockView.pick(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1));
    if (hit) blockView.focusOnCell(hit);
  });
  canvas.addEventListener('pointerleave', () => { $('block-tip').hidden = true; blockView.clearPick(); });

  // Collapsible sidebars, compact overlay drawers (<= 1320px) & Focus / Zen mode
  const ws = $('workspace');
  const btnFocus = $('btn-focus');
  const btnLeft = $('toggle-left-panel');
  const btnRight = $('toggle-right-panel');
  const tbToggles = $('tb-panel-toggles');
  const tbBtnLeft = $('btn-toggle-left');
  const tbBtnRight = $('btn-toggle-right');
  const closeLeft = $('close-left-panel');
  const closeRight = $('close-right-panel');
  const panelBackdrop = $('panel-backdrop');
  const compactMq = window.matchMedia('(max-width: 1320px)');

  let desktopPanels = { left: false, right: false };
  try {
    const raw = JSON.parse(localStorage.getItem('shape-layers:panels') || 'null');
    if (raw && typeof raw === 'object') desktopPanels = { left: !!raw.left, right: !!raw.right };
  } catch { /* ignore */ }

  let isCompactLayout = compactMq.matches;
  let panelState = isCompactLayout ? { left: true, right: true } : { ...desktopPanels };

  const applyPanelState = (next, { persist = true, triggerResize = true } = {}) => {
    if (!ws) return;
    panelState = { left: !!next.left, right: !!next.right };
    const { left, right } = panelState;
    ws.classList.toggle('compact-layout', isCompactLayout);
    ws.classList.toggle('hide-left', left);
    ws.classList.toggle('hide-right', right);
    const drawerOpen = isCompactLayout && (!left || !right);
    if (panelBackdrop) panelBackdrop.hidden = !drawerOpen;
    if (tbToggles) tbToggles.classList.toggle('visible', isCompactLayout || left || right);
    if (tbBtnLeft) {
      tbBtnLeft.classList.toggle('active', !left);
      tbBtnLeft.title = left ? 'Open left panel (Build tools & shapes)' : 'Hide left panel';
    }
    if (tbBtnRight) {
      tbBtnRight.classList.toggle('active', !right);
      tbBtnRight.title = right ? 'Open right panel (Size, layers & materials)' : 'Hide right panel';
    }
    const zen = left && right;
    if (btnFocus) {
      btnFocus.classList.toggle('active', zen);
      btnFocus.textContent = zen ? '⤡ Panels' : '⛶ Focus';
    }
    if (btnLeft) {
      btnLeft.textContent = left ? '›' : '‹';
      btnLeft.title = left ? 'Expand left panel' : 'Collapse left panel';
    }
    if (btnRight) {
      btnRight.textContent = right ? '‹' : '›';
      btnRight.title = right ? 'Expand right panel' : 'Collapse right panel';
    }
    if (persist && !isCompactLayout) {
      desktopPanels = { left, right };
      try { localStorage.setItem('shape-layers:panels', JSON.stringify(desktopPanels)); } catch { /* ignore */ }
    }
    syncFocusStepPill();
    if (triggerResize) {
      requestAnimationFrame(() => {
        resize();
        if (view === 'layers') {
          manualView.layerView.resize();
          manualView.view3d.resize();
        }
      });
    }
  };

  const toggleSide = (side) => {
    const next = togglePanelVisibility(panelState, side, { compact: isCompactLayout });
    applyPanelState(next, { persist: !isCompactLayout, triggerResize: !isCompactLayout });
  };

  const syncCompactBreakpoint = () => {
    const nextCompact = compactMq.matches;
    if (nextCompact === isCompactLayout) return;
    isCompactLayout = nextCompact;
    if (isCompactLayout) {
      applyPanelState({ left: true, right: true }, { persist: false, triggerResize: true });
    } else {
      applyPanelState(desktopPanels, { persist: false, triggerResize: true });
    }
  };
  if (typeof compactMq.addEventListener === 'function') compactMq.addEventListener('change', syncCompactBreakpoint);
  else if (typeof compactMq.addListener === 'function') compactMq.addListener(syncCompactBreakpoint);

  window._isRightPanelHidden = () => !!panelState.right;
  window._isFocusMode = () => !!(panelState.left && panelState.right);
  applyPanelState(panelState, { persist: false, triggerResize: false });

  let preFocusPanels = { left: false, right: false };
  window._closeCompactDrawers = () => {
    if (isCompactLayout && (!panelState.left || !panelState.right)) {
      applyPanelState({ left: true, right: true }, { persist: false, triggerResize: false });
    }
  };
  window._hasOpenCompactDrawer = () => isCompactLayout && (!panelState.left || !panelState.right);
  window._toggleFocusMode = () => {
    if (!ws || ws.hidden) return;
    if (isCompactLayout) {
      if (!panelState.left || !panelState.right) {
        applyPanelState({ left: true, right: true }, { persist: false, triggerResize: false });
      } else {
        applyPanelState({ left: true, right: false }, { persist: false, triggerResize: false });
      }
      return;
    }
    const isLeft = panelState.left;
    const isRight = panelState.right;
    if (isLeft && isRight) {
      applyPanelState(preFocusPanels.left && preFocusPanels.right ? { left: false, right: false } : preFocusPanels);
      showToast('⤡ Panels restored', { duration: 1800 });
    } else {
      preFocusPanels = { left: isLeft, right: isRight };
      applyPanelState({ left: true, right: true });
      showToast('⛶ Focus mode — press Tab to restore panels', { duration: 2200 });
    }
  };
  if (btnFocus) btnFocus.onclick = () => window._toggleFocusMode();
  if (btnLeft) btnLeft.onclick = () => toggleSide('left');
  if (btnRight) btnRight.onclick = () => toggleSide('right');
  if (tbBtnLeft) tbBtnLeft.onclick = () => toggleSide('left');
  if (tbBtnRight) tbBtnRight.onclick = () => toggleSide('right');
  if (closeLeft) closeLeft.onclick = () => applyPanelState({ ...panelState, left: true }, { persist: !isCompactLayout, triggerResize: !isCompactLayout });
  if (closeRight) closeRight.onclick = () => applyPanelState({ ...panelState, right: true }, { persist: !isCompactLayout, triggerResize: !isCompactLayout });
  if (panelBackdrop) panelBackdrop.onclick = () => window._closeCompactDrawers();

  $('btn-undo').onclick = undo;
  $('btn-redo').onclick = redo;
  $('btn-frame').onclick = frameDesign;

  // click-to-select
  const ray = new THREE.Raycaster();
  let down = null;
  canvas.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY }; });
  canvas.addEventListener('pointerup', (e) => {
    if (view !== 'design' || !down || e.button !== 0) return;
    if (Math.hypot(e.clientX - down.x, e.clientY - down.y) > 4 || tc.dragging || tc.axis) return;
    const r = canvas.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera);
    const hits = ray.intersectObjects([...meshes.values()].filter((m) => m.visible), false);
    select(hits.length ? hits[0].object.userData.id : null);
  });

  new ResizeObserver(resize).observe(viewport);
}

function setGizmo(mode) {
  const s = selected();
  if (s && isExact(s) && mode === 'scale') mode = 'translate';
  tc.setMode(mode);
  tc.showX = tc.showZ = !(s && isExact(s) && mode === 'rotate');
  tc.setSpace(mode === 'translate' ? 'world' : 'local');
  document.querySelectorAll('[data-gizmo]').forEach((b) => b.classList.toggle('active', b.dataset.gizmo === mode));
}

function frameDesign() {
  const s = selected();
  const box = s ? new THREE.Box3().setFromObject(meshes.get(s.id), true) : computeBounds();
  if (box.isEmpty()) return;
  const c = box.getCenter(new THREE.Vector3()), r = box.getSize(new THREE.Vector3()).length();
  const dir = camera.position.clone().sub(orbit.target).normalize();
  orbit.target.copy(c);
  camera.position.copy(c).addScaledVector(dir, Math.max(4, r * 1.4));
}

function resize() {
  const w = viewport.clientWidth, h = viewport.clientHeight;
  if (!w || !h) return;
  renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.updateProjectionMatrix();
  blockView.resize(w, h);
}

function loop() {
  requestAnimationFrame(loop);
  if (view === 'design') { orbit.update(); renderer.render(scene, camera); }
  else if (view === 'blocks') { blockView.update(); renderer.render(blockView.scene, blockView.camera); }
}

// ---------------------------------------------------------------- history & storage
let history = [], hIndex = -1;
const snapshot = () => JSON.stringify({ shapes, settings, activeLayout, palettes, profiles, stampRevs: stamps.map((t) => t.id + ':' + (t.rev || 0)) });

function commit() {
  const s = snapshot();
  if (history[hIndex] !== s) {
    history = history.slice(0, hIndex + 1);
    history.push(s);
    if (history.length > 150) history.shift();
    hIndex = history.length - 1;
  }
  save();
  updateDims();
  scheduleConvert();
}

function restore(json) {
  const d = JSON.parse(json);
  shapes = d.shapes; settings = { ...defaultSettings(), ...d.settings, blockSwaps: { ...(d.settings?.blockSwaps || {}) } };
  activeLayout = d.activeLayout || null;
  if (d.stamps) stamps = d.stamps;
  palettes = d.palettes || clonePresets(); profiles = d.profiles || []; palRev++;
  gothicCache.clear();
  renderStampList();
  nextId = shapes.reduce((m, s) => Math.max(m, s.id), 0) + 1;
  rebuildMeshes(); migrateFit(); applySettingsUI(); renderShapeList(); fillProps(); updateDims(); syncSwapButtons();
  save(); scheduleConvert();
}
function undo() { if (hIndex > 0) { hIndex--; restore(history[hIndex]); } }
function redo() { if (hIndex < history.length - 1) { hIndex++; restore(history[hIndex]); } }

let saveTimer = 0;
function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    const json = JSON.stringify({ version: 3, buildName, activeLayout, shapes, settings, stamps, palettes, profiles, built: [...built], gathered: [...gathered] });
    idbSet('project', json);
    try { if (json.length < 2_000_000) localStorage.setItem(STORAGE_KEY, json); else localStorage.removeItem(STORAGE_KEY); } catch { /* storage full or unavailable */ }
  }, 300);
}

function loadProject(d) {
  if (!d || !Array.isArray(d.shapes)) throw new Error('Not a Shape Layers project');
  shapes = d.shapes.map((s) => ({ visible: true, mode: 'add', material: 'stone', rotation: [0, 0, 0], repeat: defaultRepeat(), ...s, params: { ...defaultParams(s.type), ...(s.params || {}) } }));
  settings = { ...defaultSettings(), ...(d.settings || {}), blockSwaps: { ...(d.settings?.blockSwaps || {}) } };
  built = new Set(d.built || []);
  gathered = new Set(d.gathered || []);
  buildName = (typeof d.buildName === 'string' && d.buildName.trim()) ? d.buildName.trim() : 'Shape Layers Build';
  activeLayout = d.activeLayout || null;
  stamps = Array.isArray(d.stamps) ? d.stamps : [];
  palettes = Array.isArray(d.palettes) ? d.palettes : clonePresets();
  profiles = Array.isArray(d.profiles) ? d.profiles : [];
  palRev++;
  gothicCache.clear();
  nextId = shapes.reduce((m, s) => Math.max(m, s.id || 0), 0) + 1;
  shapes.forEach((s) => { if (!s.id) s.id = nextId++; });
  // Upgrade previously saved Gothic/Japanese architectural builds that predate multi-stone wall texturing
  if (!shapes.some((s) => s.params && s.params.texPalette)) {
    const info = detectScenePalette();
    if (info) applyPaletteTexturing(shapes, getPalette(info.styleId, info.paletteId), buildName);
  }
  selectedId = null;
  lastDims = null;
}

function initFile() {
  $('btn-new').onclick = () => {
    if (!confirm('Start a new project? Unsaved changes in this one will be replaced.')) return;
    shapes = []; settings = defaultSettings(); built = new Set(); gathered = new Set(); buildName = 'Shape Layers Build'; activeLayout = null; activeSavedBuildId = null; selectedId = null; nextId = 1; lastDims = null;
    rebuildMeshes(); applySettingsUI(); renderShapeList(); fillProps(); setVoxels(null); commit();
  };
  $('btn-save').onclick = () => {
    download('shape-layers-project.json', JSON.stringify({ version: 3, buildName, activeLayout, shapes, settings, stamps, palettes, profiles, built: [...built], gathered: [...gathered] }, null, 2), 'application/json');
    showToast('Saved shape-layers-project.json');
  };
  $('btn-open').onclick = () => $('file-input').click();
  $('file-input').onchange = async (e) => {
    const f = e.target.files[0]; if (!f) return;
    try {
      activeSavedBuildId = null;
      loadProject(JSON.parse(await f.text()));
      rebuildMeshes(); migrateFit(); applySettingsUI(); renderShapeList(); renderStampList(); fillProps(); syncSwapButtons(); commit(); frameDesign();
      showToast(`Opened ${f.name}`);
    } catch (err) { alert('Could not open file: ' + err.message); }
    e.target.value = '';
  };

  const menu = $('export-menu');
  $('btn-export').onclick = (e) => { e.stopPropagation(); menu.hidden = !menu.hidden; $('file-menu').hidden = true; if ($('more-menu')) $('more-menu').hidden = true; };
  document.addEventListener('click', () => { menu.hidden = true; });
  menu.querySelectorAll('[data-export]').forEach((b) => b.onclick = () => doExport(b.dataset.export));

  if ($('btn-litematica')) $('btn-litematica').onclick = () => litematicaView.open();
  if ($('mat-litematica-btn')) $('mat-litematica-btn').onclick = () => litematicaView.open();

  $('btn-theme').onclick = () => {
    const next = document.documentElement.dataset.resolvedTheme === 'light' ? 'dark' : 'light';
    try { localStorage.setItem('shape-layers:theme', next); } catch { /* ignore */ }
    applyTheme(next);
  };
}

async function doExport(kind) {
  $('export-menu').hidden = true;
  if (kind === 'litematic') { litematicaView.open(); return; }
  if (!voxels) { convert(); alert('Converting first — try the export again in a moment.'); return; }
  const v = voxels, base = `shape-layers-${v.W}x${v.H}x${v.D}`;
  if (kind === 'mcfunction') { download(base + '.mcfunction', toMcfunction(v), 'text/plain'); showToast(`Exported ${base}.mcfunction`); }
  if (kind === 'schem') { download(base + '.schem', await toSchem(v)); showToast(`Exported ${base}.schem`); }
  if (kind === 'nbt') { download(base + '.nbt', await toStructureNbt(v)); showToast(`Exported ${base}.nbt`); }
  if (kind === 'materials') materialsView.exportCSV();
  if (kind === 'layer-png') {
    const m = manualView.mode2D;
    if (m === 'top') {
      const fn = `${base}-layer-${layer + 1}.png`;
      renderLayerImage(layer).toBlob((b) => { download(fn, b); showToast(`Saved ${fn}`); });
    } else {
      const fn = `${base}-${m}-${m === 'front' ? 'z' : 'x'}${manualView.slice2D[m]}.png`;
      renderSectionImage(m, manualView.slice2D[m]).toBlob((b) => { download(fn, b); showToast(`Saved ${fn}`); });
    }
  }
  if (kind === 'sheet') manualView.printManual();
}

function renderLayerImage(y, maxPx = 1600) {
  const v = voxels;
  const cs = Math.max(6, Math.min(28, Math.floor(maxPx / Math.max(v.W, v.D))));
  const pad = 30;
  const c = document.createElement('canvas');
  c.width = v.W * cs + pad * 2; c.height = v.D * cs + pad * 2 + 18;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
  drawLayer(ctx, v, y, { cs, ox: pad, oy: pad + 18, ghost: true, theme: LIGHT_THEME, filter: manualView.filter, showCounts: manualView.showCounts });
  ctx.fillStyle = '#222'; ctx.font = 'bold 14px system-ui, sans-serif'; ctx.textBaseline = 'top';
  const pl = summary.perLayer[y];
  ctx.fillText(`Layer ${y + 1} / ${v.H}  (y +${y})   ${pl.full} blocks, ${pl.slab} slabs, ${pl.stair} stairs` + (pl.custom ? `, ${pl.custom} stamps` : '') + '   N ↑', pad, 8);
  return c;
}

function renderSectionImage(mode, k, maxPx = 1600) {
  const v = voxels;
  const { U, V } = viewDims(v, mode);
  const cs = Math.max(6, Math.min(28, Math.floor(maxPx / Math.max(U, V))));
  const pad = 30;
  const c = document.createElement('canvas');
  c.width = U * cs + pad * 2; c.height = V * cs + pad * 2 + 18;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
  drawSection(ctx, v, mode, k, { cs, ox: pad, oy: pad + 18, ghost: true, theme: LIGHT_THEME, filter: manualView.filter });
  ctx.fillStyle = '#222'; ctx.font = 'bold 14px system-ui, sans-serif'; ctx.textBaseline = 'top';
  ctx.fillText(mode === 'front' ? `Front section at z = ${k}  (x →, y ↑)` : `Side section at x = ${k}  (z →, y ↑)`, pad, 8);
  return c;
}

// ---------------------------------------------------------------- stamps
let stampEditor = null;

function renderStampList() {
  const ul = $('stamp-list');
  if (!ul) return;
  ul.innerHTML = '';
  if (!stamps.length) { ul.innerHTML = '<li class="empty">No stamps yet. Start from the pillar template or a blank grid.</li>'; }
  for (const st of stamps) {
    const li = document.createElement('li');
    li.innerHTML = `<span class="nm"></span><small>${st.size.join('×')}</small>
      <button class="icon-btn" data-act="place" title="Place in the scene">＋</button>
      ${st.gen ? '<button class="icon-btn" data-act="gen" title="Change settings in the pillar builder (replaces hand edits)">⚙</button>' : ''}
      <button class="icon-btn" data-act="edit" title="Edit blocks">✎</button>
      <button class="icon-btn" data-act="crop" title="Cut out a piece / learn a palette from it">✂</button>
      <button class="icon-btn" data-act="star" title="Keep in your library (available in every project)">★</button>
      <button class="icon-btn" data-act="del" title="Delete stamp">✕</button>`;
    li.querySelector('.nm').textContent = st.name;
    li.onclick = (e) => {
      const act = e.target.dataset && e.target.dataset.act;
      if (act === 'place') placeStamp(st.id);
      else if (act === 'edit') editStamp(st.id);
      else if (act === 'gen') pillarBuilder.open(st);
      else if (act === 'del') deleteStamp(st.id);
      else if (act === 'crop') openCrop(st);
      else if (act === 'star') addToLibrary(st);
    };
    if (blockCount(st) > SMALL_LIMIT) li.querySelector('small').textContent = `${st.size.join('×')} · ${Math.round(blockCount(st) / 1000)}k`;
    ul.appendChild(li);
  }
  renderLibrary();
  // keep the hall builder's pillar choice in sync
  const sel = $('hall-form') && $('hall-form').elements.pillarStyle;
  if (sel) {
    const cur = sel.value;
    sel.innerHTML = '<option value="box">Simple box</option>' + stamps.map((t) => `<option value="${t.id}"></option>`).join('');
    stamps.forEach((t, i) => { sel.options[i + 1].textContent = `Stamp: ${t.name}`; });
    sel.value = [...sel.options].some((o) => o.value === cur) ? cur : 'box';
  }
}

function placeStamp(stampId, over = {}) {
  const st = stampById(stampId);
  if (!st) return null;
  const s = {
    id: nextId++, type: 'stamp', stampId, name: st.name, mode: 'add', material: 'stone', visible: true,
    position: [Math.round(orbit.target.x), 0, Math.round(orbit.target.z)], rotation: [0, 0, 0], scale: [1, 1, 1],
    params: {}, repeat: defaultRepeat(), ...over,
  };
  shapes.push(s);
  buildMesh(s);
  if (!over.silent) { select(s.id); commit(); }
  return s;
}

function editStamp(stampId) {
  stampEditor.open(stampById(stampId) || newStamp());
}

function deleteStamp(stampId) {
  const used = shapes.filter((s) => s.stampId === stampId).length;
  if (!confirm(used ? `Delete this stamp and its ${used} placement(s)?` : 'Delete this stamp?')) return;
  stamps = stamps.filter((t) => t.id !== stampId);
  shapes = shapes.filter((s) => s.stampId !== stampId);
  rebuildMeshes(); renderShapeList(); renderStampList(); fillProps(); commit();
}

function onStampSaved(st) {
  const i = stamps.findIndex((t) => t.id === st.id);
  if (i >= 0) stamps[i] = st; else stamps.push(st);
  for (const s of shapes) if (s.stampId === st.id) { s.name = st.name; syncMesh(s); }
  renderStampList(); renderShapeList(); fillProps(); commit();
}

let wallEditor = null, pillarBuilder = null, wallTarget = null;

function wallStyles() { return [...PRESET_PROFILES, ...profiles]; }

function onWallSaved(w) {
  const existing = shapes.find((s) => s.id === wallTarget && s.type === 'wall');
  if (existing) {
    existing.wall = w; existing.name = w.name || existing.name;
    syncMesh(existing); select(existing.id);
  } else {
    const s = {
      id: nextId++, type: 'wall', name: w.name || 'Wall', wall: w, mode: 'add', material: 'stone', visible: true,
      position: [Math.round(orbit.target.x), 0, Math.round(orbit.target.z)], rotation: [0, 0, 0], scale: [1, 1, 1],
      params: {}, repeat: defaultRepeat(), group: 'Walls',
    };
    shapes.push(s); buildMesh(s); select(s.id);
  }
  wallTarget = null;
  commit();
}

function initStamps() {
  stampEditor = new StampEditor(onStampSaved);
  wallEditor = new WallEditor({
    onSave: onWallSaved,
    onSaveStyle: (p) => { profiles.push(p); renderStampList(); commit(); },
    onPalettes: () => { palRev++; shapes.forEach((s) => { if (s.type === 'wall') syncMesh(s); }); save(); scheduleConvert(); },
    getPalettes: () => palettes,
    getProfiles: wallStyles,
  });
  pillarBuilder = new PillarBuilder((st, openEditor) => {
    onStampSaved(st);
    if (openEditor) stampEditor.open(st);
  });
  $('btn-wall').onclick = () => { wallTarget = null; wallEditor.open({ ...newWall(PRESET_PROFILES[0], 12, 9), name: 'Wall' }); };
  $('btn-pillar').onclick = () => pillarBuilder.open(null);
  $('btn-stamp-new').onclick = () => stampEditor.open(newStamp('New stamp', [3, 6, 3]));
  $('btn-stamp-pillar').onclick = () => stampEditor.open(pillarTemplate(9, 'spruce'));
  let importPreferStamp = false;
  $('btn-stamp-import').onclick = () => { importPreferStamp = true; $('stamp-file').click(); };
  $('stamp-file').onchange = async (e) => {
    const f = e.target.files[0]; if (!f) return;
    e.target.value = '';
    await handleSchematicFileImport(f, { fromDrop: false, preferStamp: importPreferStamp });
    importPreferStamp = false;
  };
  $('btn-import-build').onclick = () => { importPreferStamp = false; $('stamp-file').click(); };

  if ($('import-go-layers')) $('import-go-layers').onclick = () => { hideImportToast(); setView('layers'); };
  if ($('import-go-materials')) $('import-go-materials').onclick = () => { hideImportToast(); setView('materials'); };
  if ($('import-toast-close')) $('import-toast-close').onclick = hideImportToast;

  initCrop();
  renderStampList();
}

// ---------------------------------------------------------------- imports, cut-outs, library
let importToastTimer = 0;
function showImportToast(msg) {
  const el = $('import-toast');
  const txt = $('import-toast-msg');
  if (!el || !txt) return;
  txt.textContent = msg;
  el.hidden = false;
  clearTimeout(importToastTimer);
  importToastTimer = setTimeout(() => { el.hidden = true; }, 14000);
}
function hideImportToast() {
  clearTimeout(importToastTimer);
  const el = $('import-toast');
  if (el) el.hidden = true;
}

// Import .litematic (preserving named Sub-Regions as Build Parts!), .schem, or .nbt.
async function handleSchematicFileImport(file, { fromDrop = false, preferStamp = false } = {}) {
  $('help').textContent = `Reading ${file.name}…`;
  try {
    const imp = await importSchematicFile(file);
    if (!imp.regions.length || !imp.totalBlocks) {
      alert('That schematic appears to be empty.');
      return;
    }
    if (preferStamp && imp.regions.length === 1 && imp.totalBlocks <= 400 && !isDense(imp.regions[0].stamp)) {
      stampEditor.open(imp.regions[0].stamp);
      return;
    }

    const replacing = fromDrop || shapes.length === 0;
    if (replacing) {
      shapes = [];
      nextId = 1;
      built = new Set();
      gathered = new Set();
      settings.blockSwaps = {};
      activeSavedBuildId = null;
      soloGroup = null;
      selectedGroup = null;
      selectedId = null;
      activeLayout = null;
      lastDims = null;
      settings.bpu = 1;
      settings.stretch = [1, 1, 1];
      buildName = imp.name || 'Imported Schematic';
      rebuildMeshes();
    }

    const u = stampUnit();
    const [TW, , TD] = imp.size;
    const baseX = replacing ? 0 : Math.round(orbit.target.x);
    const baseZ = replacing ? 0 : Math.round(orbit.target.z);

    let firstPlaced = null;
    for (const reg of imp.regions) {
      stamps.push(reg.stamp);
      const [rw, , rd] = reg.stamp.size;
      const [ox, oy, oz] = reg.offset;
      const pos = [
        Math.round((baseX + (ox + rw / 2 - TW / 2) * u) * 1000) / 1000,
        Math.round(oy * u * 1000) / 1000,
        Math.round((baseZ + (oz + rd / 2 - TD / 2) * u) * 1000) / 1000,
      ];
      const grp = imp.regions.length > 1 ? reg.name : 'Imported';
      const placed = placeStamp(reg.stamp.id, { silent: true, group: grp, name: reg.name, position: pos });
      if (!firstPlaced) firstPlaced = placed;
    }

    applySettingsUI();
    renderStampList();
    renderShapeList();
    if (imp.totalBlocks > SMALL_LIMIT) setOverlay(true);
    setView('design');
    if (firstPlaced) select(firstPlaced.id);
    commit();
    convert();
    frameDesign();

    const subNote = imp.regions.length > 1 ? ` · ${imp.regions.length} sub-regions preserved` : '';
    const summaryMsg = `Imported "${imp.name}" (${imp.totalBlocks.toLocaleString()} blocks · ${imp.size.join(' × ')}${subNote})`;
    $('help').textContent = summaryMsg + '. Use ✂ in Stamps to cut pieces out of it.';
    showImportToast(summaryMsg);
  } catch (err) {
    alert('Could not import schematic: ' + (err?.message || err));
  }
}

// Small pieces open in the stamp editor; whole builds are placed in the scene as an
// "Imported" part, so new parts (roofs, wings...) can be designed to fit them exactly.
function importBuild(st) {
  const n = blockCount(st);
  if (n <= 400 && !isDense(st)) { stampEditor.open(st); return; }
  stamps.push(st);
  const s = placeStamp(st.id, { silent: true, group: 'Imported', name: st.name, position: [Math.round(orbit.target.x), 0, Math.round(orbit.target.z)] });
  renderStampList();
  if (n > SMALL_LIMIT) setOverlay(true); // big imports show as a box until blocks are shown
  setView('design');
  select(s.id);
  commit();
  frameDesign();
  $('help').textContent = `Imported "${st.name}": ${n.toLocaleString()} blocks, ${st.size.join(' × ')}. Use ✂ in Stamps to cut pieces out of it.`;
}

let library = { stamps: [], palettes: [] };
async function loadLibrary() {
  const lib = await idbGet('library');
  if (lib) library = { stamps: lib.stamps || [], palettes: lib.palettes || [] };
  // library palettes are available in every project
  for (const p of library.palettes) if (!palettes.some((q) => q.id === p.id)) palettes.push(JSON.parse(JSON.stringify(p)));
}
function saveLibrary() { idbSet('library', JSON.parse(JSON.stringify(library))); }
function addToLibrary(st) {
  const copy = JSON.parse(JSON.stringify(st));
  copy.libId = 'lib' + Date.now().toString(36);
  library.stamps = library.stamps.filter((t) => !(t.name === st.name && t.rev === st.rev));
  library.stamps.push(copy);
  saveLibrary(); renderLibrary();
  $('help').textContent = `"${st.name}" is now in your library, available in every project.`;
}
function addPaletteToLibrary(p) {
  library.palettes = library.palettes.filter((q) => q.id !== p.id);
  library.palettes.push(JSON.parse(JSON.stringify(p)));
  saveLibrary();
}
function renderLibrary() {
  const ul = $('library-list');
  if (!ul) return;
  ul.innerHTML = '';
  if (!library.stamps.length) { ul.innerHTML = '<li class="empty">Press ★ on a stamp to keep it here for every project.</li>'; return; }
  library.stamps.forEach((t, i) => {
    const li = document.createElement('li');
    li.innerHTML = `<span class="nm"></span><small>${t.size.join('×')}</small>
      <button class="icon-btn" data-act="use" title="Add to this project and place it">＋</button>
      <button class="icon-btn" data-act="del" title="Remove from library">✕</button>`;
    li.querySelector('.nm').textContent = t.name;
    li.onclick = (e) => {
      const act = e.target.dataset && e.target.dataset.act;
      if (act === 'use') {
        const st = JSON.parse(JSON.stringify(t));
        st.id = 'st' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
        delete st.libId;
        stamps.push(st);
        renderStampList();
        placeStamp(st.id);
      } else if (act === 'del') {
        library.stamps.splice(i, 1); saveLibrary(); renderLibrary();
      }
    };
    ul.appendChild(li);
  });
}

// ---- cut out a piece of a stamp / import, or learn a palette from it
let crop = null;
function initCrop() {
  crop = { dlg: $('crop-dialog'), preview: new Preview3D($('crop-3d')), stamp: null, box: null };
  const ids = ['x0', 'x1', 'y0', 'y1', 'z0', 'z1'];
  for (const id of ids) $('crop-' + id).addEventListener('input', () => updateCrop());
  crop.dlg.addEventListener('close', () => crop.preview.stop());
  $('crop-cancel').onclick = () => crop.dlg.close();
  $('crop-save').onclick = () => {
    const b = cropBox();
    const piece = cropStamp(crop.stamp, b, $('crop-name').value.trim() || crop.stamp.name + ' piece');
    if (!blockCount(piece)) { alert('The selected box is empty.'); return; }
    stamps.push(piece);
    crop.dlg.close();
    renderStampList(); commit();
    if (!isDense(piece)) stampEditor.open(piece);
    $('help').textContent = `Saved "${piece.name}" (${blockCount(piece)} blocks) as a stamp.`;
  };
  $('crop-palette').onclick = () => {
    const p = paletteFromStamp(crop.stamp, cropBox(), { name: $('crop-name').value.trim() || crop.stamp.name + ' palette', fullOnly: $('crop-full').checked });
    if (!p.entries.length) { alert('No full blocks in the selected box.'); return; }
    palettes.push(p);
    addPaletteToLibrary(p);
    palRev++;
    commit();
    $('crop-msg').textContent = `Palette "${p.name}" created from ${p.entries.length} block types. Use it in the 🧱 Wall builder (it's in your library too).`;
  };
}
function cropBox() {
  const v = (id) => Math.round(+$('crop-' + id).value || 0);
  const [W, H, D] = crop.stamp.size;
  const c = (a, max) => Math.max(0, Math.min(max - 1, a));
  const x0 = c(Math.min(v('x0'), v('x1')), W), x1 = c(Math.max(v('x0'), v('x1')), W);
  const y0 = c(Math.min(v('y0'), v('y1')), H), y1 = c(Math.max(v('y0'), v('y1')), H);
  const z0 = c(Math.min(v('z0'), v('z1')), D), z1 = c(Math.max(v('z0'), v('z1')), D);
  return [x0, y0, z0, x1, y1, z1];
}
function openCrop(st) {
  crop.stamp = st;
  const [W, H, D] = st.size;
  const set = (id, max, val) => { const el = $('crop-' + id); el.max = max - 1; el.value = val; };
  set('x0', W, 0); set('x1', W, W - 1); set('y0', H, 0); set('y1', H, H - 1); set('z0', D, 0); set('z1', D, D - 1);
  $('crop-name').value = st.name + ' piece';
  $('crop-msg').textContent = '';
  $('crop-title').textContent = `✂ Cut out of "${st.name}" (${W} × ${H} × ${D})`;
  crop.dlg.showModal();
  crop.preview.show(stampToVoxels(st), true);
  if (!crop.box) {
    crop.box = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)), new THREE.LineBasicMaterial({ color: 0xffd43b }));
    crop.preview.scene.add(crop.box);
  }
  crop.preview.start();
  updateCrop();
}
function updateCrop() {
  const [x0, y0, z0, x1, y1, z1] = cropBox();
  const [W, , D] = crop.stamp.size;
  crop.box.scale.set(x1 - x0 + 1.04, y1 - y0 + 1.04, z1 - z0 + 1.04);
  crop.box.position.set((x0 + x1 + 1) / 2 - W / 2, (y0 + y1 + 1) / 2, (z0 + z1 + 1) / 2 - D / 2);
  ['x0', 'x1', 'y0', 'y1', 'z0', 'z1'].forEach((id) => { $('crop-' + id + '-out').textContent = $('crop-' + id).value; });
  let n = 0;
  forEachInBox(crop.stamp, [x0, y0, z0, x1, y1, z1], () => n++);
  $('crop-count').textContent = `Selection: ${x1 - x0 + 1} × ${y1 - y0 + 1} × ${z1 - z0 + 1} · ${n.toLocaleString()} blocks`;
}
function forEachInBox(st, [x0, y0, z0, x1, y1, z1], fn) {
  // count with the stamp's own iterator (fast enough even for big imports)
  const voxBox = (x, y, z) => x >= x0 && x <= x1 && y >= y0 && y <= y1 && z >= z0 && z <= z1;
  cropForEach(st, (x, y, z, s) => { if (voxBox(x, y, z)) fn(x, y, z, s); });
}

// ---------------------------------------------------------------- hall builder
// Pillars across the hall (repeated along its length) + a vaulted or gothic roof sitting on top.
function initHall() {
  const dlg = $('hall-dialog'), form = $('hall-form');
  for (const name of ['pillarMat', 'roofMat']) {
    const sel = form.elements[name];
    for (const b of BLOCKS) { const o = document.createElement('option'); o.value = b.id; o.textContent = b.name; sel.appendChild(o); }
  }
  const innerSel = form.elements.innerMat;
  if (innerSel) {
    innerSel.innerHTML = '<option value="">Same as outside</option>';
    for (const b of BLOCKS) { const o = document.createElement('option'); o.value = b.id; o.textContent = b.name; innerSel.appendChild(o); }
    innerSel.value = 'dark_oak';
  }
  form.elements.pillarMat.value = 'spruce';
  form.elements.roofMat.value = 'deepslate_tiles';
  const num = (n) => parseFloat(form.elements[n].value) || 0;
  let riseTouched = false;

  const metrics = () => {
    const across = Math.max(2, Math.round(num('across'))), w = Math.max(1, num('width')), gap = Math.max(0, num('gap'));
    const height = Math.max(1, num('height')), length = Math.max(1, num('hallLength')), every = Math.max(1, num('every'));
    const span = (across - 1) * (w + gap) + w;
    const along = Math.max(1, Math.floor((length - w) / every) + 1);
    const style = wallStyles().find((p) => p.id === form.elements.wallStyle.value) || null;
    const wallDepth = style ? style.depth : 0;
    const roofW = Math.max(1, span + 2 * num('overhang'));
    const roofSpan = form.elements.roofOn.value === 'walls' && wallDepth ? roofW + 2 * wallDepth : roofW;
    const rise = Math.max(0.5, num('rise'));
    const arch = form.elements.arch.value || 'rounded';
    const innerMat = arch === 'gothic' && form.elements.innerMat ? form.elements.innerMat.value : '';
    const gothicDepth = arch === 'gothic' && !!(form.elements.gothicDepth && form.elements.gothicDepth.checked);
    const rawThick = Math.max(0, num('thickness'));
    const thickness = (arch === 'gothic' && (innerMat || gothicDepth) && rawThick > 0) ? Math.max(2, rawThick) : rawThick;
    return {
      across, w, gap, height, length, every, span, along, style, wallDepth, roofW, roofSpan, rise, arch,
      innerMat, gothicDepth, thickness, roundness: num('roundness'), point: num('point'), flatten: num('flatten'),
    };
  };

  const drawPreview = (m) => {
    const cv = $('hall-preview');
    if (!cv) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const cw = cv.clientWidth || 580, ch = cv.clientHeight || 136;
    if (cv.width !== Math.round(cw * dpr) || cv.height !== Math.round(ch * dpr)) {
      cv.width = Math.round(cw * dpr); cv.height = Math.round(ch * dpr);
    }
    const ctx = cv.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cw, ch);
    const light = document.documentElement.dataset.resolvedTheme === 'light';
    const buttressExtra = m.gothicDepth && m.height >= 4 ? 10 : 0;
    const totalW = Math.max(m.span + 2 * m.wallDepth, m.roofSpan) + buttressExtra;
    const totalH = m.height + m.rise + (m.gothicDepth ? 3 : 0);
    const padX = 24, padTop = 18, padBot = 16;
    const sc = Math.min((cw - padX * 2) / Math.max(1, totalW), (ch - padTop - padBot) / Math.max(1, totalH));
    const toX = (x) => cw / 2 + x * sc;
    const toY = (y) => ch - padBot - y * sc;

    // ground line
    ctx.strokeStyle = light ? '#c7ccd6' : '#323846';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(10, toY(0) + 0.5); ctx.lineTo(cw - 10, toY(0) + 0.5); ctx.stroke();

    // exterior flying buttresses (outside the walls, distinct from interior beams)
    if (m.gothicDepth && m.height >= 4) {
      const wallOut = m.span / 2 + m.wallDepth;
      const bFill = light ? '#4a4f5c' : '#596173';
      ctx.fillStyle = bFill;
      ctx.strokeStyle = light ? 'rgba(0,0,0,0.4)' : 'rgba(255,255,255,0.28)';
      ctx.lineWidth = 0.8;
      for (const side of [-1, 1]) {
        const pIn = side * (wallOut + 2.5);
        const pOut = side * (wallOut + 4.5);
        const pxL = Math.min(pIn, pOut), pxW = Math.abs(pOut - pIn);
        const pierTop = m.height + 1;
        ctx.fillRect(toX(pxL), toY(pierTop), Math.max(2, pxW * sc), pierTop * sc);
        ctx.strokeRect(toX(pxL), toY(pierTop), Math.max(2, pxW * sc), pierTop * sc);
        // pinnacle
        ctx.beginPath();
        ctx.moveTo(toX(pxL), toY(pierTop));
        ctx.lineTo(toX(pxL + pxW / 2), toY(pierTop + 2.5));
        ctx.lineTo(toX(pxL + pxW), toY(pierTop));
        ctx.closePath(); ctx.fill(); ctx.stroke();
        // flying arch strut
        ctx.beginPath();
        ctx.moveTo(toX(pIn), toY(m.height * 0.65));
        ctx.lineTo(toX(side * wallOut), toY(m.height + Math.min(2, m.rise * 0.18)));
        ctx.lineTo(toX(side * wallOut), toY(m.height + Math.min(2, m.rise * 0.18) - 1.3));
        ctx.lineTo(toX(pIn), toY(m.height * 0.65 - 1.3));
        ctx.closePath(); ctx.fill(); ctx.stroke();
      }
    }

    // side walls
    if (m.wallDepth) {
      ctx.fillStyle = light ? 'rgba(110,120,136,0.45)' : 'rgba(140,152,172,0.35)';
      ctx.strokeStyle = light ? '#646e80' : '#7b8599';
      for (const side of [-1, 1]) {
        const x0 = side < 0 ? -(m.span / 2 + m.wallDepth) : m.span / 2;
        ctx.fillRect(toX(x0), toY(m.height), m.wallDepth * sc, m.height * sc);
        ctx.strokeRect(toX(x0), toY(m.height), m.wallDepth * sc, m.height * sc);
      }
    }

    // pillars
    ctx.fillStyle = BLOCKS[blockIndex(form.elements.pillarMat.value)].color;
    for (let i = 0; i < m.across; i++) {
      const x0 = -m.span / 2 + i * (m.w + m.gap);
      ctx.fillRect(toX(x0), toY(m.height), Math.max(1.5, m.w * sc), m.height * sc);
    }

    // roof cross-section from the exact vaultProfile used by the 3D mesh and voxelizer
    const v = vaultProfile({ arch: m.arch, thickness: m.thickness, roundness: m.roundness, point: m.point, flatten: m.flatten, sx: m.roofSpan, sy: m.rise });
    const ptX = (ux) => toX(ux * m.roofSpan);
    const ptY = (uy) => toY(m.height + (uy + 0.5) * m.rise);
    ctx.beginPath();
    if (v.arch === 'gothic') {
      const N = 32;
      const th0 = Math.asin(Math.min(1, v.q / v.b)), th1 = Math.acos(Math.min(1, v.cx / v.a));
      for (let i = 0; i <= N; i++) {
        const th = th0 + (th1 - th0) * (i / N);
        const ux = i === 0 ? 0.5 : i === N ? 0 : -v.cx + v.a * Math.cos(th);
        const uy = i === 0 ? -0.5 : i === N ? 0.5 : v.yc + v.b * Math.sin(th);
        if (i === 0) ctx.moveTo(ptX(ux), ptY(uy)); else ctx.lineTo(ptX(ux), ptY(uy));
      }
      for (let i = 1; i <= N; i++) {
        const th = th1 - (th1 - th0) * (i / N);
        const ux = i === N ? -0.5 : -(-v.cx + v.a * Math.cos(th));
        const uy = i === N ? -0.5 : v.yc + v.b * Math.sin(th);
        ctx.lineTo(ptX(ux), ptY(uy));
      }
      if (v.hollow) {
        const thi0 = Math.asin(Math.min(1, v.q / v.bi)), thi1 = Math.acos(Math.min(1, v.cx / v.ai));
        const ix0 = -v.cx + v.ai * Math.cos(thi0), iyApex = v.yc + v.bi * Math.sin(thi1);
        for (let i = 0; i <= N; i++) {
          const th = thi0 + (thi1 - thi0) * (i / N);
          const ux = i === 0 ? -ix0 : i === N ? 0 : -(-v.cx + v.ai * Math.cos(th));
          const uy = i === 0 ? -0.5 : i === N ? iyApex : v.yc + v.bi * Math.sin(th);
          ctx.lineTo(ptX(ux), ptY(uy));
        }
        for (let i = 1; i <= N; i++) {
          const th = thi1 - (thi1 - thi0) * (i / N);
          const ux = i === N ? ix0 : -v.cx + v.ai * Math.cos(th);
          const uy = i === N ? -0.5 : v.yc + v.bi * Math.sin(th);
          ctx.lineTo(ptX(ux), ptY(uy));
        }
      }
    } else {
      const N = 64, e = 2 / v.n;
      const se = (a, b, th) => [a * Math.sign(Math.cos(th)) * Math.abs(Math.cos(th)) ** e, v.yc + b * Math.sign(Math.sin(th)) * Math.abs(Math.sin(th)) ** e];
      const th0 = Math.asin(Math.min(1, v.d ** (v.n / 2)));
      for (let i = 0; i <= N; i++) {
        const [ux, uy] = se(v.a, v.b, th0 + (Math.PI - 2 * th0) * (i / N));
        if (i === 0) ctx.moveTo(ptX(ux), ptY(-0.5)); else ctx.lineTo(ptX(ux), ptY(i === N ? -0.5 : uy));
      }
      const reach = v.hollow ? (v.d * v.b) / v.bi : 2;
      if (v.hollow && reach < 1) {
        const thi = Math.asin(Math.min(1, reach ** (v.n / 2)));
        for (let i = 0; i <= N; i++) {
          const [ux, uy] = se(v.ai, v.bi, Math.PI - thi - (Math.PI - 2 * thi) * (i / N));
          ctx.lineTo(ptX(ux), ptY(i === 0 || i === N ? -0.5 : uy));
        }
      }
    }
    ctx.closePath();
    ctx.fillStyle = BLOCKS[blockIndex(form.elements.roofMat.value)].color;
    ctx.fill();
    ctx.strokeStyle = light ? 'rgba(0,0,0,0.45)' : 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Contrasting inside ceiling lining + interior timber tie-beam & fence king-post truss
    if (v.arch === 'gothic' && v.hollow) {
      const thi0 = Math.asin(Math.min(1, v.q / v.bi)), thi1 = Math.acos(Math.min(1, v.cx / v.ai));
      const iyApex = v.yc + v.bi * Math.sin(thi1);
      if (m.innerMat) {
        ctx.beginPath();
        const N = 24;
        for (let i = 0; i <= N; i++) {
          const th = thi0 + (thi1 - thi0) * (i / N);
          const ux = i === 0 ? -(-v.cx + v.ai * Math.cos(thi0)) : i === N ? 0 : -(-v.cx + v.ai * Math.cos(th));
          const uy = i === 0 ? -0.5 : i === N ? iyApex : v.yc + v.bi * Math.sin(th);
          if (i === 0) ctx.moveTo(ptX(ux), ptY(uy)); else ctx.lineTo(ptX(ux), ptY(uy));
        }
        for (let i = 1; i <= N; i++) {
          const th = thi1 - (thi1 - thi0) * (i / N);
          const ux = i === N ? (-v.cx + v.ai * Math.cos(thi0)) : -v.cx + v.ai * Math.cos(th);
          const uy = i === N ? -0.5 : v.yc + v.bi * Math.sin(th);
          ctx.lineTo(ptX(ux), ptY(uy));
        }
        ctx.strokeStyle = BLOCKS[blockIndex(m.innerMat)].color;
        ctx.lineWidth = Math.max(2, sc * 0.75);
        ctx.stroke();
      }
      if (m.gothicDepth) {
        const innerAt = (uy) => {
          const t = (uy - v.yc) / v.bi;
          return Math.abs(t) >= 1 ? 0 : Math.max(0, -v.cx + v.ai * Math.sqrt(1 - t * t));
        };
        const uCollar = -0.5 + (iyApex + 0.5) * 0.28;
        const collarX = innerAt(uCollar);
        const beamCol = '#6b472a';
        const fenceCol = '#8a5d38';
        // horizontal timber tie-beam
        if (collarX > 0.05) {
          ctx.strokeStyle = beamCol;
          ctx.lineWidth = Math.max(2.2, sc * 0.75);
          ctx.beginPath();
          ctx.moveTo(ptX(-collarX), ptY(uCollar));
          ctx.lineTo(ptX(collarX), ptY(uCollar));
          ctx.stroke();
          // vertical fence king-post + queen-posts
          ctx.strokeStyle = fenceCol;
          ctx.lineWidth = Math.max(1.2, sc * 0.32);
          ctx.beginPath();
          ctx.moveTo(ptX(0), ptY(uCollar));
          ctx.lineTo(ptX(0), ptY(iyApex));
          if (collarX > 0.16) {
            const qx = collarX * 0.5;
            const qt = (qx + v.cx) / v.ai;
            const qy = Math.abs(qt) < 1 ? v.yc + v.bi * Math.sqrt(1 - qt * qt) : iyApex;
            ctx.moveTo(ptX(-qx), ptY(uCollar)); ctx.lineTo(ptX(-qx), ptY(qy));
            ctx.moveTo(ptX(qx), ptY(uCollar)); ctx.lineTo(ptX(qx), ptY(qy));
          }
          ctx.stroke();
          // hanging chain + lantern below tie-beam
          ctx.strokeStyle = '#9aa3b5';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(ptX(0), ptY(uCollar));
          ctx.lineTo(ptX(0), ptY(uCollar) + Math.min(12, sc * 2.5));
          ctx.stroke();
          ctx.fillStyle = '#f5b841';
          ctx.fillRect(ptX(0) - 2, ptY(uCollar) + Math.min(12, sc * 2.5), 4, 4);
        }
        // exterior apex finial
        ctx.strokeStyle = light ? '#383d4a' : '#cfd5e2';
        ctx.lineWidth = Math.max(1.4, sc * 0.45);
        ctx.beginPath();
        ctx.moveTo(ptX(0), ptY(0.5));
        ctx.lineTo(ptX(0), toY(m.height + m.rise + 2.5));
        ctx.stroke();
      }
    }

    // subtle labels
    ctx.fillStyle = light ? '#555d6e' : '#9aa3b5';
    ctx.font = '11px system-ui, sans-serif';
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';
    ctx.fillText(`Front profile (${m.arch === 'gothic' ? (m.gothicDepth ? 'gothic · inside beams + outside buttresses' : 'gothic') : 'rounded'})`, 10, 6);
    ctx.textAlign = 'right';
    ctx.fillText(`${m.roofSpan}w × ${m.rise}h · peak y ${m.height + m.rise}`, cw - 10, 6);
  };

  const renderRisePresets = () => {
    const wrap = $('hall-rise-presets');
    const isGothic = form.elements.arch.value === 'gothic';
    const items = isGothic
      ? [['Drop', 0.6667], ['Classic', 0.866], ['Lancet', 1.2]]
      : [['Flat', 0.25], ['Medium', 0.3333], ['Round', 0.5]];
    wrap.innerHTML = '<span>Quick height:</span>' + items.map(([lbl, r]) => `<button type="button" data-hratio="${r}">${lbl}</button>`).join('');
    wrap.querySelectorAll('[data-hratio]').forEach((b) => b.onclick = () => {
      const m = metrics();
      form.elements.rise.value = Math.max(1, Math.round(m.roofSpan * parseFloat(b.dataset.hratio)));
      riseTouched = true;
      summary();
    });
  };

  const syncArchUI = () => {
    const isGothic = form.elements.arch.value === 'gothic';
    $('hall-round-row').hidden = isGothic;
    $('hall-point-row').hidden = !isGothic;
    if ($('hall-inner-row')) $('hall-inner-row').hidden = !isGothic;
    if ($('hall-depth-row')) $('hall-depth-row').hidden = !isGothic;
    renderRisePresets();
  };

  const summary = () => {
    form.elements.roundOut.value = form.elements.roundness.value;
    form.elements.pointOut.value = form.elements.point.value;
    form.elements.flatOut.value = form.elements.flatten.value;
    const m = metrics();
    $('hall-summary').textContent = `Outer pillars: ${m.span} wide · ${m.across} × ${m.along} pillars · ` +
      `${m.arch === 'gothic' ? 'gothic' : 'rounded'} roof ${m.roofSpan} wide × ${m.rise} high (ratio ${(m.rise / m.roofSpan).toFixed(2)}), peak at y ${m.height + m.rise}` +
      (m.gothicDepth ? ' · + interior fence beams & exterior flying buttresses' : '');
    drawPreview(m);
  };

  form.elements.rise.addEventListener('input', () => { riseTouched = true; });
  form.elements.arch.addEventListener('change', () => {
    const isGothic = form.elements.arch.value === 'gothic';
    if (!riseTouched) {
      const m = metrics();
      form.elements.rise.value = Math.max(2, Math.round(m.roofSpan * (isGothic ? 0.866 : 0.35)));
    }
    syncArchUI();
    summary();
  });
  form.addEventListener('input', summary);
  form.addEventListener('change', summary);
  form.elements.pillarStyle.addEventListener('change', () => {
    const st = stampById(form.elements.pillarStyle.value);
    if (st) { form.elements.height.value = st.size[1]; form.elements.width.value = 1; summary(); }
  });
  $('btn-hall').onclick = () => {
    const ws = form.elements.wallStyle, cur = ws.value;
    ws.innerHTML = '<option value="">No walls</option>' + wallStyles().map((p) => `<option value="${p.id}"></option>`).join('');
    wallStyles().forEach((p, i) => { ws.options[i + 1].textContent = p.name; });
    // first time: default to the hall wall; afterwards keep the user's choice
    ws.value = ws.dataset.init && [...ws.options].some((o) => o.value === cur) ? cur : 'hall';
    ws.dataset.init = '1';
    riseTouched = false;
    syncArchUI();
    dlg.showModal();
    summary();
  };
  dlg.addEventListener('close', () => {
    if (dlg.returnValue !== 'ok') return;
    const m = metrics();
    if (form.elements.replace.checked) { shapes = []; nextId = 1; }
    for (let i = 0; i < m.across; i++) {
      const x = -m.span / 2 + i * (m.w + m.gap) + m.w / 2;
      const stampId = form.elements.pillarStyle.value;
      if (stampById(stampId)) {
        // stamp centered on the pillar's column
        placeStamp(stampId, { silent: true, group: 'Pillars', name: `Pillar row ${i + 1}`, position: [x, 0, m.w / 2], repeat: { count: m.along, axis: 'z', spacing: m.every } });
        continue;
      }
      shapes.push(makeShape('box', {
        name: `Pillar row ${i + 1}`, material: form.elements.pillarMat.value,
        position: [x, m.height / 2, m.w / 2], scale: [m.w, m.height, m.w], group: 'Pillars',
        repeat: { count: m.along, axis: 'z', spacing: m.every },
      }));
    }
    // side walls behind the outer pillars (front face flush with the outer column faces)
    if (m.style) {
      for (const side of [-1, 1]) {
        const w0 = newWall(m.style, Math.round(m.length), Math.round(m.height));
        w0.name = side < 0 ? 'Left wall' : 'Right wall';
        shapes.push({
          id: nextId++, type: 'wall', name: w0.name, wall: w0, mode: 'add', material: 'stone', visible: true,
          position: [side * (m.span / 2 + m.wallDepth / 2), 0, m.length / 2], rotation: [0, side < 0 ? 90 : 270, 0], scale: [1, 1, 1],
          params: {}, repeat: defaultRepeat(), group: 'Walls',
        });
      }
    }
    const roof = makeShape('vault', {
      name: m.arch === 'gothic' ? 'Gothic roof' : 'Vault roof', material: form.elements.roofMat.value, group: 'Roof',
      position: [0, m.height + m.rise / 2, m.length / 2], scale: [m.roofSpan, m.rise, m.length],
      params: { ...defaultParams('vault'), arch: m.arch, thickness: m.thickness, roundness: m.roundness, point: m.point, flatten: m.flatten, innerMat: m.innerMat },
    });
    shapes.push(roof);
    if (m.gothicDepth) {
      shapes.push({
        id: nextId++,
        type: 'gothic_frame',
        name: 'Gothic beams & flying buttresses',
        mode: 'add',
        material: 'deepslate_bricks',
        visible: true,
        position: [0, 0, m.length / 2],
        rotation: [0, 0, 0],
        scale: [1, 1, 1],
        params: {},
        repeat: defaultRepeat(),
        group: 'Gothic Framing',
        gothic: defaultGothicFrame({
          name: 'Gothic beams & flying buttresses',
          span: m.roofSpan,
          rise: m.rise,
          length: m.length,
          wallHeight: m.height,
          wallSpan: Math.max(3, m.span + 2 * m.wallDepth),
          thickness: Math.max(2, m.thickness),
          point: m.point,
          flatten: m.flatten,
          baySpacing: Math.max(4, Math.min(10, Math.round(m.every))),
          buttresses: m.height >= 4 ? 'flying' : 'none',
          buttressGap: 2,
          gableEnds: 'both',
          lanterns: true,
        }),
      });
    }
    // 1 unit = 1 block so the pillar spacing is exact
    if (form.elements.replace.checked) buildName = m.arch === 'gothic' ? 'Gothic Hall' : 'Vaulted Hall';
    settings.bpu = 1; settings.stretch = [1, 1, 1]; settings.stairs = true;
    lastDims = null;
    rebuildMeshes(); applySettingsUI();
    select(roof.id);
    commit();
    frameDesign();
  });
}

// ---------------------------------------------------------------- newcomer guidance
// The right panel's "next step" card, the empty-build hint and which panels show per step.
function updateGuidance() {
  if (!$('next-step')) return;
  const empty = !shapes.length;
  $('empty-hint').hidden = !empty || view !== 'design';
  $('layer-section').hidden = view === 'design';
  const card = $('next-step'), btn = $('go-blocks'), p = card.querySelector('p');
  card.hidden = empty || view === 'layers';
  if (view === 'design') { p.textContent = 'When the shape looks right, check it as real Minecraft blocks.'; btn.textContent = 'See it as blocks ›'; btn.dataset.go = 'blocks'; }
  else if (view === 'blocks') { p.textContent = 'Happy with the blocks? Follow the plan one layer at a time.'; btn.textContent = 'Build it layer by layer ›'; btn.dataset.go = 'layers'; }
}

function loadFresh(withExample) {
  shapes = []; settings = defaultSettings(); built = new Set(); gathered = new Set(); buildName = 'Shape Layers Build'; activeLayout = null; activeSavedBuildId = null; selectedId = null; selectedGroup = null; soloGroup = null; nextId = 1; lastDims = null;
  if (withExample) defaultProject();
  rebuildMeshes(); applySettingsUI(); renderShapeList(); fillProps();
  if (!withExample) setVoxels(null);
  setView('design');
  commit();
  if (withExample) frameDesign();
}

function openWelcome() {
  $('w-close').textContent = shapes.length ? 'Continue my build' : 'Close';
  $('welcome').showModal();
}

function openShortcuts() {
  const dlg = $('shortcuts-dialog');
  if (dlg && !dlg.open) dlg.showModal();
}

function initUX() {
  // File menu
  const fm = $('file-menu');
  const mm = $('more-menu');
  $('btn-file').onclick = (e) => { e.stopPropagation(); fm.hidden = !fm.hidden; $('export-menu').hidden = true; if (mm) mm.hidden = true; };
  document.addEventListener('click', () => { fm.hidden = true; if (mm) mm.hidden = true; });
  fm.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => { fm.hidden = true; }));

  // Compact topbar overflow menu (⋯)
  if ($('btn-more') && mm) {
    $('btn-more').onclick = (e) => {
      e.stopPropagation();
      mm.hidden = !mm.hidden;
      fm.hidden = true;
      $('export-menu').hidden = true;
      if ($('more-focus')) $('more-focus').hidden = view === 'layouts' || view === 'materials';
    };
    mm.addEventListener('click', (e) => e.stopPropagation());
    const closeMore = () => { mm.hidden = true; };
    if ($('more-new')) $('more-new').onclick = () => { closeMore(); $('btn-new').click(); };
    if ($('more-open')) $('more-open').onclick = () => { closeMore(); $('btn-open').click(); };
    if ($('more-save')) $('more-save').onclick = () => { closeMore(); $('btn-save').click(); };
    mm.querySelectorAll('[data-export]').forEach((b) => {
      b.onclick = () => { closeMore(); doExport(b.dataset.export); };
    });
    if ($('more-focus')) $('more-focus').onclick = () => { closeMore(); if (window._toggleFocusMode) window._toggleFocusMode(); };
    if ($('more-shortcuts')) $('more-shortcuts').onclick = () => { closeMore(); openShortcuts(); };
    if ($('more-help')) $('more-help').onclick = () => { closeMore(); openWelcome(); };
    if ($('more-theme')) $('more-theme').onclick = () => { closeMore(); $('btn-theme').click(); };
  }

  // Compact Layouts inspector slide-over drawer (<= 980px)
  const lv = $('layouts-view');
  const lbToggle = $('lb-insp-toggle');
  const lbClose = $('lb-insp-close');
  const lbBackdrop = $('lb-insp-backdrop');
  const lbGrid = $('lb-grid');
  const lbCompactMq = window.matchMedia('(max-width: 980px)');
  const setLbInspOpen = (open) => {
    if (!lv) return;
    const on = !!open && lbCompactMq.matches;
    lv.classList.toggle('insp-open', on);
    if (lbToggle) lbToggle.classList.toggle('active', on);
    if (lbBackdrop) lbBackdrop.hidden = !on;
    if (on && layoutBrowser) requestAnimationFrame(() => layoutBrowser.refresh());
  };
  window._closeLbInspector = () => setLbInspOpen(false);
  window._isLbInspectorOpen = () => !!(lv && lv.classList.contains('insp-open'));
  if (lbToggle) lbToggle.onclick = () => setLbInspOpen(!lv.classList.contains('insp-open'));
  if (lbClose) lbClose.onclick = () => setLbInspOpen(false);
  if (lbBackdrop) lbBackdrop.onclick = () => setLbInspOpen(false);
  if (lbGrid) {
    lbGrid.addEventListener('click', (e) => {
      if (lbCompactMq.matches && e.target.closest('.lb-card')) setLbInspOpen(true);
    });
  }
  const syncLbCompact = () => { if (!lbCompactMq.matches) setLbInspOpen(false); };
  if (typeof lbCompactMq.addEventListener === 'function') lbCompactMq.addEventListener('change', syncLbCompact);
  else if (typeof lbCompactMq.addListener === 'function') lbCompactMq.addListener(syncLbCompact);

  // Advanced switch: fine-tuning settings stay out of the way until asked for
  const setAdv = (on) => {
    document.body.classList.toggle('show-adv', on);
    $('adv-toggle').checked = on;
    if ($('more-adv-toggle')) $('more-adv-toggle').checked = on;
    try { localStorage.setItem('shape-layers:advanced', on ? '1' : '0'); } catch { /* ignore */ }
  };
  let adv = false;
  try { adv = localStorage.getItem('shape-layers:advanced') === '1'; } catch { /* ignore */ }
  setAdv(adv);
  $('adv-toggle').onchange = (e) => setAdv(e.target.checked);
  if ($('more-adv-toggle')) $('more-adv-toggle').onchange = (e) => setAdv(e.target.checked);

  // Add tabs (Builders / Shapes / Stamps)
  const setAdd = (k) => {
    document.querySelectorAll('#add-tabs button').forEach((b) => b.classList.toggle('active', b.dataset.add === k));
    document.querySelectorAll('[data-addpane]').forEach((p) => { p.hidden = p.dataset.addpane !== k; });
    try { localStorage.setItem('shape-layers:addTab', k); } catch { /* ignore */ }
  };
  document.querySelectorAll('#add-tabs button').forEach((b) => b.onclick = () => setAdd(b.dataset.add));
  let tab = 'builders';
  try { tab = localStorage.getItem('shape-layers:addTab') || 'builders'; } catch { /* ignore */ }
  setAdd(tab);

  $('p-close').onclick = () => select(null);
  $('go-blocks').onclick = () => setView($('go-blocks').dataset.go || 'blocks');
  $('empty-hall').onclick = () => $('btn-hall').click();
  $('btn-layouts').onclick = () => setView('layouts');

  // Keyboard shortcuts modal
  const scDlg = $('shortcuts-dialog');
  if ($('btn-shortcuts')) $('btn-shortcuts').onclick = openShortcuts;
  if ($('shortcuts-close') && scDlg) $('shortcuts-close').onclick = () => scDlg.close();
  if (scDlg) {
    scDlg.addEventListener('click', (e) => {
      if (e.target === scDlg) scDlg.close();
    });
  }

  // Welcome / help
  const w = $('welcome');
  const done = () => { try { localStorage.setItem('shape-layers:welcomed', '1'); } catch { /* ignore */ } w.close(); };
  $('btn-help').onclick = openWelcome;
  $('w-close').onclick = done;
  $('w-layouts').onclick = () => { done(); setView('layouts'); };
  $('w-hall').onclick = () => { done(); $('btn-hall').click(); };
  $('w-example').onclick = () => {
    if (shapes.length && !confirm('Replace your current build with the example tower?')) return;
    done(); loadFresh(true);
  };
  $('w-empty').onclick = () => {
    if (shapes.length && !confirm('Start empty? Your current build will be replaced (save it first from File if you want to keep it).')) return;
    done(); loadFresh(false);
  };
  window.addEventListener('keydown', (e) => {
    const typing = /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName);
    if (e.key === '?' && !typing && !document.querySelector('dialog[open]')) {
      e.preventDefault();
      openShortcuts();
    }
  });
  let seen = false;
  try { seen = localStorage.getItem('shape-layers:welcomed') === '1'; } catch { /* ignore */ }
  if (!seen) openWelcome();
  updateGuidance();
}

// ---------------------------------------------------------------- One-Click Block Swapper
const cleanSwapId = (raw) => String(raw || '').replace(/^minecraft:/, '').split('[')[0].trim().toLowerCase();
const escHtmlMain = (s) => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function syncSwapButtons() {
  const n = Object.keys(settings.blockSwaps || {}).length;
  const bBtn = $('btn-blocks-swap');
  if (bBtn) {
    bBtn.classList.toggle('active', n > 0);
    bBtn.textContent = n ? `⇄ Swaps (${n})` : '⇄ Swap blocks';
  }
}

let swapCtrl = null;
function openBlockSwapper(preselectId = null) {
  if (!voxels) {
    convert();
    alert('Converting build to blocks first — click Swap again in a moment.');
    return;
  }
  if (swapCtrl) swapCtrl.open(preselectId);
}

function initBlockSwapper() {
  const dlg = $('swap-dialog');
  if (!dlg) return;
  const srcSel = $('swap-source');
  const famChk = $('swap-family');
  const searchIn = $('swap-search');
  const candWrap = $('swap-candidates');
  const customIn = $('swap-custom-id');
  const customBtn = $('swap-apply-custom');
  const activeSec = $('swap-active-sec');
  const activeTitle = $('swap-active-title');
  const activeList = $('swap-active-list');
  const clearAllBtn = $('swap-clear-all');

  const rawBlockSet = () => {
    if (!rawVoxels) return new Set();
    const rawSum = summarize(rawVoxels, BLOCKS.length);
    const mats = computeMaterials(rawSum);
    return new Set(mats.placedItems.map((it) => cleanSwapId(it.id)));
  };

  const applySwapPairs = (pairs) => {
    const next = { ...(settings.blockSwaps || {}) };
    const origSet = rawBlockSet();
    for (const [rawFrom, rawTo] of Object.entries(pairs)) {
      const from = cleanSwapId(rawFrom);
      const to = cleanSwapId(rawTo);
      if (!from || !to || from === to) continue;
      let chained = false;
      for (const [k, v] of Object.entries(next)) {
        if (cleanSwapId(v) === from) {
          chained = true;
          if (k === to) delete next[k];
          else next[k] = to;
        }
      }
      if (!chained || origSet.has(from)) {
        next[from] = to;
      }
    }
    settings.blockSwaps = next;
    reapplyBlockSwaps();
    save();
  };

  const populateSource = (preferredId = null) => {
    const mats = computeMaterials(summary);
    const items = mats.placedItems || [];
    const prev = cleanSwapId(preferredId || srcSel.value);
    srcSel.innerHTML = '';
    for (const it of items) {
      const cid = cleanSwapId(it.id);
      const opt = document.createElement('option');
      opt.value = cid;
      opt.textContent = `${it.name}  (×${it.count.toLocaleString()})`;
      srcSel.appendChild(opt);
    }
    if (prev && [...srcSel.options].some((o) => o.value === prev)) {
      srcSel.value = prev;
    }
  };

  const renderCandidates = () => {
    const fromId = cleanSwapId(srcSel.value);
    const q = (searchIn.value || '').trim().toLowerCase();
    candWrap.innerHTML = '';
    if (!fromId) {
      candWrap.innerHTML = '<div class="muted" style="padding:10px;font-size:12px;">No blocks in build yet.</div>';
      return;
    }
    const cands = getSwapCandidates(fromId).filter((cid) => {
      if (!q) return true;
      return cid.includes(q) || prettyBlockName(cid).toLowerCase().includes(q);
    });
    if (!cands.length) {
      candWrap.innerHTML = '<div class="muted" style="padding:10px;font-size:12px;">No preset matches — type any vanilla block ID below.</div>';
      return;
    }
    for (const cid of cands) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'swap-cand';
      const name = prettyBlockName(cid);
      btn.title = `Replace ${prettyBlockName(fromId)} with ${name} (${cid})`;
      btn.innerHTML = `${mcIconHTML(blockTextureInfo(cid), 22)}<span>${escHtmlMain(name)}</span>`;
      btn.onclick = () => performSwap(fromId, cid);
      candWrap.appendChild(btn);
    }
  };

  const renderActive = () => {
    const entries = Object.entries(settings.blockSwaps || {});
    activeSec.hidden = entries.length === 0;
    if (!entries.length) return;
    activeTitle.textContent = `Active swaps (${entries.length})`;
    activeList.innerHTML = '';
    for (const [fromId, toId] of entries) {
      const pill = document.createElement('span');
      pill.className = 'swap-pill';
      pill.innerHTML = `${mcIconHTML(blockTextureInfo(fromId), 15)}<span>${escHtmlMain(prettyBlockName(fromId))}</span>` +
        `<span class="sp-arrow">→</span>${mcIconHTML(blockTextureInfo(toId), 15)}<span>${escHtmlMain(prettyBlockName(toId))}</span>` +
        `<button type="button" title="Undo this swap">✕</button>`;
      pill.querySelector('button').onclick = () => {
        const next = { ...(settings.blockSwaps || {}) };
        delete next[fromId];
        settings.blockSwaps = next;
        reapplyBlockSwaps();
        save();
        populateSource(fromId);
        renderCandidates();
        renderActive();
      };
      activeList.appendChild(pill);
    }
  };

  const performSwap = (fromId, toId) => {
    const f = cleanSwapId(fromId);
    const t = cleanSwapId(toId);
    if (!f || !t || f === t) return;
    const prevSwaps = { ...(settings.blockSwaps || {}) };
    const pairs = famChk.checked ? expandFamilySwaps(f, t) : { [f]: t };
    const nPairs = Object.keys(pairs).length;
    applySwapPairs(pairs);
    populateSource(t);
    searchIn.value = '';
    customIn.value = '';
    renderCandidates();
    renderActive();
    showToast(
      `Swapped ${prettyBlockName(f)} → ${prettyBlockName(t)}${nPairs > 1 ? ` (${nPairs} variants)` : ''}`,
      {
        actionLabel: 'Undo',
        onAction: () => {
          settings.blockSwaps = prevSwaps;
          reapplyBlockSwaps();
          save();
          populateSource(f);
          renderCandidates();
          renderActive();
        },
      }
    );
  };

  srcSel.onchange = () => {
    searchIn.value = '';
    renderCandidates();
  };
  searchIn.oninput = renderCandidates;
  customBtn.onclick = () => {
    const t = cleanSwapId(customIn.value);
    if (t) performSwap(srcSel.value, t);
  };
  customIn.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      customBtn.click();
    }
  });
  clearAllBtn.onclick = () => {
    const prevSwaps = { ...(settings.blockSwaps || {}) };
    const count = Object.keys(prevSwaps).length;
    if (!count) return;
    settings.blockSwaps = {};
    reapplyBlockSwaps();
    save();
    populateSource();
    renderCandidates();
    renderActive();
    showToast(`Cleared ${count} block swap${count === 1 ? '' : 's'}`, {
      actionLabel: 'Undo',
      onAction: () => {
        settings.blockSwaps = prevSwaps;
        reapplyBlockSwaps();
        save();
        populateSource();
        renderCandidates();
        renderActive();
      },
    });
  };
  $('swap-close').onclick = () => dlg.close();
  dlg.addEventListener('click', (e) => {
    if (e.target === dlg) dlg.close();
  });

  swapCtrl = {
    open(preselectId = null) {
      populateSource(preselectId);
      searchIn.value = '';
      customIn.value = '';
      renderCandidates();
      renderActive();
      if (!dlg.open) dlg.showModal();
    },
  };
  syncSwapButtons();
}

// ---------------------------------------------------------------- Saved Builds Drawer (IndexedDB)
function serializeCurrentProject(nameOverride = null) {
  return JSON.parse(JSON.stringify({
    version: 3,
    buildName: nameOverride || buildName,
    activeLayout,
    shapes,
    settings,
    stamps,
    palettes,
    profiles,
    built: [...built],
    gathered: [...gathered],
  }));
}

function generateBuildThumbnail(v) {
  if (!v || !v.W || !v.H || !v.D) return '';
  try {
    const c = document.createElement('canvas');
    c.width = 192;
    c.height = 128;
    const ctx = c.getContext('2d');
    const light = document.documentElement.dataset.resolvedTheme === 'light';
    drawIsometricStep(ctx, v, {
      width: 192,
      height: 128,
      yStart: 0,
      yEnd: v.H - 1,
      rot: 0,
      theme: light ? LIGHT_THEME : DARK_THEME,
    });
    return c.toDataURL('image/png');
  } catch {
    return '';
  }
}

let buildsCtrl = null;
function closeBuildsDrawer() {
  if (buildsCtrl) buildsCtrl.close();
}

function initSavedBuilds() {
  const drawer = $('builds-drawer');
  const backdrop = $('builds-backdrop');
  const nameIn = $('builds-name-input');
  const saveNewBtn = $('builds-save-new');
  const saveUpdateBtn = $('builds-save-update');
  const listEl = $('builds-list');
  if (!drawer || !backdrop || !listEl) return;

  let savedBuilds = [];

  const loadList = async () => {
    try {
      const raw = await idbGet(SAVED_BUILDS_KEY);
      savedBuilds = Array.isArray(raw) ? raw : [];
    } catch {
      savedBuilds = [];
    }
  };
  const persistList = async () => {
    try { await idbSet(SAVED_BUILDS_KEY, savedBuilds); } catch { /* ignore */ }
  };

  const makeEntry = (id, name) => {
    const v = voxels;
    const totalBlocks = summary ? (summary.full + summary.slab + summary.stair + summary.custom) : 0;
    const totalLayers = v ? v.H : 0;
    const builtLayers = v ? [...built].filter((y) => y >= 0 && y < v.H).length : built.size;
    return {
      id,
      name,
      updatedAt: Date.now(),
      dims: v ? [v.W, v.H, v.D] : null,
      blockCount: totalBlocks,
      builtLayers,
      totalLayers,
      thumb: generateBuildThumbnail(v),
      data: serializeCurrentProject(name),
    };
  };

  const formatRelTime = (ts) => {
    const diff = Math.max(0, Date.now() - (ts || 0));
    const min = Math.floor(diff / 60000);
    if (min < 1) return 'just now';
    if (min < 60) return `${min}m ago`;
    const hr = Math.floor(min / 60);
    if (hr < 24) return `${hr}h ago`;
    const d = Math.floor(hr / 24);
    if (d < 30) return `${d}d ago`;
    return new Date(ts).toLocaleDateString();
  };

  const renderList = () => {
    const hasActive = !!activeSavedBuildId && savedBuilds.some((b) => b.id === activeSavedBuildId);
    saveUpdateBtn.hidden = !hasActive;
    listEl.innerHTML = '';
    if (!savedBuilds.length) {
      listEl.innerHTML = '<div class="bd-empty">No saved builds yet.<br>Type a name above and click <b>＋ Save as new</b> to keep this build in your browser library.</div>';
      return;
    }
    for (const entry of savedBuilds) {
      const isAct = entry.id === activeSavedBuildId;
      const card = document.createElement('div');
      card.className = 'bd-card' + (isAct ? ' active' : '');
      const dimsTxt = entry.dims ? `${entry.dims.join('×')}` : `${(entry.data?.shapes || []).length} shapes`;
      const blkTxt = entry.blockCount ? ` · ${entry.blockCount.toLocaleString()} blocks` : '';
      const pct = entry.totalLayers ? Math.min(100, Math.round((entry.builtLayers / entry.totalLayers) * 100)) : 0;
      const progTxt = entry.totalLayers ? ` · ${pct}% built` : '';
      const thumbHtml = entry.thumb
        ? `<img class="bd-thumb" src="${entry.thumb}" alt="" />`
        : `<div class="bd-thumb"></div>`;
      card.innerHTML = `
        <div class="bd-card-top">
          ${thumbHtml}
          <div class="bd-info">
            <b title="${escHtmlMain(entry.name)}">${escHtmlMain(entry.name)}</b>
            <small>${dimsTxt}${blkTxt}</small>
            <small>Saved ${formatRelTime(entry.updatedAt)}${progTxt}</small>
            ${entry.totalLayers ? `<div class="bd-prog"><span style="width:${pct}%"></span></div>` : ''}
          </div>
        </div>
        <div class="bd-card-actions">
          <button type="button" class="bd-load primary" data-act="load">${isAct ? '↺ Reload' : 'Open build'}</button>
          <button type="button" data-act="rename" title="Rename">✎</button>
          <button type="button" data-act="dup" title="Duplicate">⧉</button>
          <button type="button" class="danger" data-act="del" title="Delete">✕</button>
        </div>`;
      card.onclick = async (e) => {
        const act = e.target.dataset && e.target.dataset.act;
        if (!act) return;
        if (act === 'load') {
          try {
            loadProject(JSON.parse(JSON.stringify(entry.data)));
            activeSavedBuildId = entry.id;
            rebuildMeshes(); migrateFit(); applySettingsUI(); renderShapeList(); renderStampList(); fillProps(); syncSwapButtons();
            commit();
            convert();
            frameDesign();
            close();
            showToast(`Loaded "${entry.name}"`);
          } catch (err) {
            alert('Could not open saved build: ' + (err?.message || err));
          }
        } else if (act === 'rename') {
          const next = prompt('Rename saved build:', entry.name);
          if (!next || !next.trim()) return;
          entry.name = next.trim();
          if (entry.data) entry.data.buildName = entry.name;
          if (isAct) {
            buildName = entry.name;
            nameIn.value = entry.name;
            save();
          }
          await persistList();
          renderList();
          showToast(`Renamed to "${entry.name}"`);
        } else if (act === 'dup') {
          const copy = JSON.parse(JSON.stringify(entry));
          copy.id = 'bld_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
          copy.name = entry.name + ' (Copy)';
          copy.updatedAt = Date.now();
          if (copy.data) copy.data.buildName = copy.name;
          const idx = savedBuilds.indexOf(entry);
          savedBuilds.splice(idx + 1, 0, copy);
          await persistList();
          renderList();
          showToast(`Duplicated "${entry.name}"`);
        } else if (act === 'del') {
          if (!confirm(`Delete saved build "${entry.name}"?`)) return;
          savedBuilds = savedBuilds.filter((b) => b.id !== entry.id);
          if (activeSavedBuildId === entry.id) activeSavedBuildId = null;
          await persistList();
          renderList();
          showToast(`Deleted "${entry.name}"`);
        }
      };
      listEl.appendChild(card);
    }
  };

  const open = async () => {
    await loadList();
    nameIn.value = buildName || 'Shape Layers Build';
    renderList();
    backdrop.hidden = false;
    drawer.hidden = false;
  };
  const close = () => {
    backdrop.hidden = true;
    drawer.hidden = true;
  };

  if ($('btn-builds')) $('btn-builds').onclick = open;
  if ($('builds-close')) $('builds-close').onclick = close;
  backdrop.onclick = close;

  saveNewBtn.onclick = async () => {
    const name = (nameIn.value || '').trim() || buildName || 'Untitled Build';
    buildName = name;
    const id = 'bld_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
    const entry = makeEntry(id, name);
    savedBuilds.unshift(entry);
    activeSavedBuildId = id;
    await persistList();
    save();
    renderList();
    showToast(`Saved "${name}"`);
  };

  saveUpdateBtn.onclick = async () => {
    const idx = savedBuilds.findIndex((b) => b.id === activeSavedBuildId);
    if (idx < 0) return;
    const name = (nameIn.value || '').trim() || savedBuilds[idx].name;
    buildName = name;
    const updated = makeEntry(activeSavedBuildId, name);
    savedBuilds.splice(idx, 1);
    savedBuilds.unshift(updated);
    await persistList();
    save();
    renderList();
    showToast(`Updated "${name}"`);
  };

  buildsCtrl = { open, close, isOpen: () => !drawer.hidden };
}

// ---------------------------------------------------------------- theme & keys
function applyTheme(t) {
  document.documentElement.dataset.resolvedTheme = t;
  const bg = t === 'light' ? 0xeef0f3 : 0x121418;
  scene.background = new THREE.Color(bg);
  blockView.applyTheme(t === 'light');
  makeGrid();
  manualView.applyTheme(t === 'light');
  if (layoutBrowser && view === 'layouts') layoutBrowser.refresh();
}

function initKeys() {
  window.addEventListener('keydown', (e) => {
    const typing = /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName) && document.activeElement.type !== 'range' && document.activeElement.type !== 'checkbox';
    if (e.key === 'Escape' && buildsCtrl && buildsCtrl.isOpen()) {
      e.preventDefault();
      closeBuildsDrawer();
      return;
    }
    if (e.key === 'Escape') {
      if ($('more-menu') && !$('more-menu').hidden) {
        e.preventDefault();
        $('more-menu').hidden = true;
        return;
      }
      if (window._hasOpenCompactDrawer && window._hasOpenCompactDrawer()) {
        e.preventDefault();
        window._closeCompactDrawers();
        return;
      }
      if (window._isLbInspectorOpen && window._isLbInspectorOpen()) {
        e.preventDefault();
        window._closeLbInspector();
        return;
      }
    }
    if (document.querySelector('dialog[open]')) return;
    const mod = e.ctrlKey || e.metaKey;
    if (mod && e.key.toLowerCase() === 'z' && !typing) { e.preventDefault(); e.shiftKey ? redo() : undo(); return; }
    if (mod && e.key.toLowerCase() === 'y' && !typing) { e.preventDefault(); redo(); return; }
    if (mod && e.key.toLowerCase() === 'd' && !typing) { e.preventDefault(); duplicate(false); return; }
    if (typing || mod) return;
    const k = e.key.toLowerCase();

    // While in First-Person Walkthrough mode, only Esc / V (exit) and R (reset spawn) are handled here;
    // WASD, Space, Shift, and arrow keys belong exclusively to FirstPersonWalk movement.
    const walkingBlocks = view === 'blocks' && blockView.isWalking;
    const walkingLayers = view === 'layers' && manualView.isWalking;
    if (walkingBlocks || walkingLayers) {
      if (k === 'escape' || k === 'v') {
        e.preventDefault();
        if (walkingBlocks) blockView.exitWalk();
        else manualView.exitWalk();
      } else if (k === 'r') {
        e.preventDefault();
        if (walkingBlocks) blockView.resetWalkSpawn();
        else manualView.view3d.resetWalkSpawn();
      }
      return;
    }

    if (k === 'l') setView('layouts');
    else if (k === '1') setView('design');
    else if (k === '2') setView('blocks');
    else if (k === '3') setView('layers');
    else if (k === '4' || k === 'm') setView('materials');
    else if (k === 'v' && view === 'blocks') { if (voxels) blockView.toggleWalk(); }
    else if (k === 'v' && view === 'layers') { if (voxels) manualView.toggleWalk(); }
    else if (view === 'design' && k === 'w') setGizmo('translate');
    else if (view === 'design' && k === 'e') setGizmo('rotate');
    else if (view === 'design' && k === 'r') setGizmo('scale');
    else if (view === 'design' && k === 'f') frameDesign();
    else if (view === 'blocks' && k === 'f') blockView.frame();
    else if (view === 'blocks' && k === 'b') toggleActiveLayerBuilt();
    else if (view === 'layers' && k === 'f') manualView.fitViews();
    else if (view === 'layers' && k === 'b') manualView.toggleCurrentStepBuilt();
    else if (view === 'layers' && (e.key === '[' || e.key === ']')) manualView.cyclePart(e.key === '[' ? -1 : 1);
    else if (view === 'layers' && k === 'g') manualView.toggleGhostContext();
    else if ((view === 'layers' || view === 'blocks') && k === 'o') setLayerGlow(!blockView.layerOutlines);
    else if (view === 'design' && (k === 'delete' || k === 'backspace')) deleteSelected();
    else if (view === 'design' && k === 'escape') select(null);
    else if (view === 'blocks' && k === 'escape') {
      if (blockView.highlightForm) {
        blockView.setHighlightForm(null);
        syncBlocksGlowUI();
      }
    }
    else if (view === 'layers' && k === 'escape') {
      manualView.clearMeasure();
      manualView.closePopovers();
      manualView.clearHighlight();
    }
    else if (e.key === 'Tab' && !e.shiftKey && view !== 'layouts' && view !== 'materials') {
      e.preventDefault();
      if (window._toggleFocusMode) window._toggleFocusMode();
    }
    else if (view === 'layers' && e.key === ' ') { e.preventDefault(); manualView.togglePlay(); }
    else if (view === 'layers' && manualView.viewMode === '2d' && manualView.mode2D !== 'top' && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
      e.preventDefault();
      manualView.setSlice(manualView.slice2D[manualView.mode2D] + (e.key === 'ArrowRight' ? 1 : -1));
    }
    else if (view === 'layers' && (e.key === 'ArrowRight' || e.key === 'ArrowUp' || e.key === 'PageUp')) { e.preventDefault(); manualView.stepBy(1); }
    else if (view === 'layers' && (e.key === 'ArrowLeft' || e.key === 'ArrowDown' || e.key === 'PageDown')) { e.preventDefault(); manualView.stepBy(-1); }
    else if (view !== 'layouts' && view !== 'materials' && e.key === 'PageUp') { e.preventDefault(); setLayer(layer + 1, true); }
    else if (view !== 'layouts' && view !== 'materials' && e.key === 'PageDown') { e.preventDefault(); setLayer(layer - 1, true); }
  });
}

// ---------------------------------------------------------------- boot
(async function boot() {
  let theme = null;
  try { theme = localStorage.getItem('shape-layers:theme'); } catch { /* ignore */ }
  applyTheme(theme || (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark'));

  let loaded = false;
  try {
    const raw = (await idbGet('project')) || localStorage.getItem(STORAGE_KEY);
    if (raw) { loadProject(JSON.parse(raw)); loaded = true; }
  } catch { /* fall back to default */ }
  if (!loaded) defaultProject();
  await loadLibrary();

  renderShapeButtons();
  initProps(); initSettings(); initLayers(); initViews(); initFile(); initKeys(); initHall(); initStamps();
  initBlockSwapper(); initSavedBuilds();
  layoutBrowser = new LayoutBrowser({ onLoad: loadArchitecturalLayout });
  initUX();
  rebuildMeshes(); migrateFit(); applySettingsUI(); renderShapeList(); fillProps();
  resize();
  commit();
  convert();
  loop();
})();
