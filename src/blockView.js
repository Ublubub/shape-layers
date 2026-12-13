import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { BLOCKS, FULL, BOTTOM, TOP, STAIR, CUSTOM, blockLabel } from './blocks.js';
import { maskGeometry, stateGeometry } from './blockShapes.js';
import { stateColor, stateLabel, shapeFamily, parseState } from './blockstates.js';
import { cellRole, cellBlockKey, presetCameraOffset, findWalkSpawn, OUTLINE_FORMS, classifyOutlineForm, computeCompassHeadingDeg, normalizeWorldRot } from './manual.js';
import { fallbackTexture, getBlockMaterial } from './blockTextures.js';

export class FirstPersonWalk {
  constructor(camera, controls, domElement, { onStateChange = null } = {}) {
    this.camera = camera;
    this.controls = controls;
    this.domElement = domElement;
    this.onStateChange = onStateChange;

    this.active = false;
    this.v = null;
    this.yaw = 0;
    this.pitch = 0;
    this.speed = 7.0;
    this.keys = new Set();
    this.savedOrbit = null;
    this._drag = null;
    this._lastTime = 0;

    this._onKeyDown = (e) => {
      if (!this.active) return;
      const tag = document.activeElement && document.activeElement.tagName;
      if (/INPUT|SELECT|TEXTAREA/.test(tag) || document.querySelector('dialog[open]')) return;
      const code = e.code;
      if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'ShiftLeft', 'ShiftRight', 'KeyQ', 'KeyE', 'KeyC'].includes(code)) {
        this.keys.add(code);
        if (code === 'Space' || code.startsWith('Arrow')) e.preventDefault();
      } else if (code === 'KeyR' && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        this.resetSpawn();
      }
    };
    this._onKeyUp = (e) => { this.keys.delete(e.code); };
    this._onBlur = () => { this.keys.clear(); this._drag = null; };
    this._onPointerDown = (e) => {
      if (!this.active || (e.button !== 0 && e.button !== 2)) return;
      this._drag = { id: e.pointerId, x: e.clientX, y: e.clientY, yaw: this.yaw, pitch: this.pitch };
      try { this.domElement.setPointerCapture(e.pointerId); } catch { /* ignore */ }
    };
    this._onPointerMove = (e) => {
      if (!this.active || !this._drag || e.pointerId !== this._drag.id) return;
      const dx = e.clientX - this._drag.x;
      const dy = e.clientY - this._drag.y;
      this.yaw = this._drag.yaw - dx * 0.0046;
      this.pitch = Math.max(-1.45, Math.min(1.45, this._drag.pitch - dy * 0.0042));
      this._applyLook();
    };
    this._onPointerUp = (e) => {
      if (this._drag && e.pointerId === this._drag.id) this._drag = null;
    };
    this._onWheel = (e) => {
      if (!this.active) return;
      e.preventDefault();
      const step = e.deltaY < 0 ? 1.1 : -1.1;
      this.camera.position.x += -Math.sin(this.yaw) * step;
      this.camera.position.z += -Math.cos(this.yaw) * step;
    };
  }

  _applyLook() {
    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.set(this.pitch, this.yaw, 0);
  }

  resetSpawn(v = this.v) {
    if (v) this.v = v;
    const sp = findWalkSpawn(this.v);
    this.camera.position.set(sp.x, sp.y, sp.z);
    this.yaw = sp.yaw;
    this.pitch = sp.pitch;
    this._applyLook();
  }

  enter(v) {
    if (v) this.v = v;
    if (this.active) { this.resetSpawn(this.v); return; }
    this.savedOrbit = {
      pos: this.camera.position.clone(),
      target: this.controls.target.clone(),
      fov: this.camera.fov,
      near: this.camera.near,
      controlsEnabled: this.controls.enabled,
    };
    this.controls.enabled = false;
    this.camera.fov = 68;
    this.camera.near = 0.08;
    this.camera.updateProjectionMatrix();
    this.resetSpawn(this.v);
    this.active = true;
    this._lastTime = performance.now();
    this.keys.clear();
    this._drag = null;

    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('blur', this._onBlur);
    this.domElement.addEventListener('pointerdown', this._onPointerDown);
    this.domElement.addEventListener('pointermove', this._onPointerMove);
    this.domElement.addEventListener('pointerup', this._onPointerUp);
    this.domElement.addEventListener('pointercancel', this._onPointerUp);
    this.domElement.addEventListener('wheel', this._onWheel, { passive: false });
    if (this.onStateChange) this.onStateChange(true);
  }

  exit({ restoreControlsEnabled = null } = {}) {
    if (!this.active) return;
    this.active = false;
    this.keys.clear();
    this._drag = null;

    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    window.removeEventListener('blur', this._onBlur);
    this.domElement.removeEventListener('pointerdown', this._onPointerDown);
    this.domElement.removeEventListener('pointermove', this._onPointerMove);
    this.domElement.removeEventListener('pointerup', this._onPointerUp);
    this.domElement.removeEventListener('pointercancel', this._onPointerUp);
    this.domElement.removeEventListener('wheel', this._onWheel);

    if (this.savedOrbit) {
      this.camera.fov = this.savedOrbit.fov;
      this.camera.near = this.savedOrbit.near;
      this.camera.updateProjectionMatrix();
      this.camera.position.copy(this.savedOrbit.pos);
      this.controls.target.copy(this.savedOrbit.target);
      this.controls.enabled = restoreControlsEnabled !== null ? restoreControlsEnabled : this.savedOrbit.controlsEnabled;
      this.controls.update();
      this.savedOrbit = null;
    }
    if (this.onStateChange) this.onStateChange(false);
  }

  tick() {
    if (!this.active) return false;
    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - this._lastTime) / 1000));
    this._lastTime = now;

    const k = this.keys;
    let fwd = 0, strafe = 0, vert = 0;
    if (k.has('KeyW') || k.has('ArrowUp')) fwd += 1;
    if (k.has('KeyS') || k.has('ArrowDown')) fwd -= 1;
    if (k.has('KeyD') || k.has('ArrowRight')) strafe += 1;
    if (k.has('KeyA') || k.has('ArrowLeft')) strafe -= 1;
    if (k.has('Space') || k.has('KeyE')) vert += 1;
    if (k.has('ShiftLeft') || k.has('ShiftRight') || k.has('KeyQ') || k.has('KeyC')) vert -= 1;

    if (fwd || strafe || vert) {
      const lenH = Math.hypot(fwd, strafe) || 1;
      const fn = fwd / lenH, sn = strafe / lenH;
      const sinY = Math.sin(this.yaw), cosY = Math.cos(this.yaw);
      const vx = (-sinY * fn + cosY * sn) * this.speed * dt;
      const vz = (-cosY * fn - sinY * sn) * this.speed * dt;
      const vy = vert * (this.speed * 0.72) * dt;
      this.camera.position.x += vx;
      this.camera.position.z += vz;
      this.camera.position.y = Math.max(0.5, this.camera.position.y + vy);
    }
    this._applyLook();
    return true;
  }
}

// "Color by shape" palette: each kind of piece gets its own clearly different color.
export const SHAPE_COLORS = {
  full: '#9aa3ad', bottom: '#38bdf8', top: '#1d4ed8', stair: '#f59e0b', stairTop: '#dc2626', stamp: null,
};
const shapeKey = (kind, meta) => kind === FULL ? 'full' : kind === BOTTOM ? 'bottom' : kind === TOP ? 'top'
  : kind === STAIR ? ((meta & 0x0f) === 0x0f ? 'stair' : 'stairTop') : 'stamp';

// Human-readable name of the block at grid index i.
export function cellLabel(v, i) {
  const k = v.kind[i];
  if (!k) return 'air';
  if (k === CUSTOM) return stateLabel(v.custom[v.meta[i]]) + ' (stamp)';
  return blockLabel(v.mat[i], k, v.meta[i]);
}

export const blockMaterial = new THREE.MeshLambertMaterial({ map: fallbackTexture });
export const ghostMaterial = new THREE.MeshLambertMaterial({
  color: 0x9aa4b8,
  transparent: true,
  opacity: 0.14,
  depthWrite: false,
});

// ---------------------------------------------------------------- Active-layer glowing outlines
const outlinePulseUniform = { value: 1.0 };
export function tickOutlinePulse(now = performance.now()) {
  outlinePulseUniform.value = 0.88 + 0.12 * Math.sin(now * 0.0032);
}

const edgePositionsCache = new Map();
function getEdgePositions(geoKey, geo) {
  if (edgePositionsCache.has(geoKey)) return edgePositionsCache.get(geoKey);
  if (!geo || !geo.attributes || !geo.attributes.position || geo.attributes.position.count === 0) {
    edgePositionsCache.set(geoKey, null);
    return null;
  }
  const edges = new THREE.EdgesGeometry(geo, 22);
  const posAttr = edges.getAttribute('position');
  const arr = posAttr && posAttr.count ? new Float32Array(posAttr.array) : null;
  edges.dispose();
  edgePositionsCache.set(geoKey, arr);
  return arr;
}

const haloGeoCache = new Map();
function getHaloGeometry(geoKey, geo) {
  if (haloGeoCache.has(geoKey)) return haloGeoCache.get(geoKey);
  const pos = geo && geo.attributes && geo.attributes.position;
  const norm = geo && geo.attributes && geo.attributes.normal;
  if (!pos || !norm || pos.count === 0) {
    haloGeoCache.set(geoKey, null);
    return null;
  }
  // Average face normals per quantized vertex position so extruded BackSide hulls form a seamless glowing halo.
  const accum = new Map();
  const keys = new Array(pos.count);
  for (let i = 0; i < pos.count; i++) {
    const k = `${Math.round(pos.getX(i) * 1000)},${Math.round(pos.getY(i) * 1000)},${Math.round(pos.getZ(i) * 1000)}`;
    keys[i] = k;
    let sum = accum.get(k);
    if (!sum) { sum = [0, 0, 0]; accum.set(k, sum); }
    sum[0] += norm.getX(i);
    sum[1] += norm.getY(i);
    sum[2] += norm.getZ(i);
  }
  const smooth = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const sum = accum.get(keys[i]);
    const len = Math.hypot(sum[0], sum[1], sum[2]);
    if (len > 1e-4) {
      // Scale slightly so mitered cube corners don't over-expand relative to flat faces
      smooth[i * 3] = sum[0] / len;
      smooth[i * 3 + 1] = sum[1] / len;
      smooth[i * 3 + 2] = sum[2] / len;
    } else {
      smooth[i * 3] = norm.getX(i);
      smooth[i * 3 + 1] = norm.getY(i);
      smooth[i * 3 + 2] = norm.getZ(i);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', pos);
  g.setAttribute('smoothNormal', new THREE.BufferAttribute(smooth, 3));
  if (geo.index) g.setIndex(geo.index);
  haloGeoCache.set(geoKey, g);
  return g;
}

const outlineMatCache = new Map();
function getOutlineMaterials(form, lightTheme) {
  const key = `${form}|${lightTheme ? 'L' : 'D'}`;
  if (outlineMatCache.has(key)) return outlineMatCache.get(key);
  const spec = OUTLINE_FORMS[form] || OUTLINE_FORMS.block;
  const baseColor = new THREE.Color(lightTheme ? spec.light : spec.dark);
  const lineColor = lightTheme ? baseColor.clone() : baseColor.clone().lerp(new THREE.Color(0xffffff), 0.14);

  // 1) Crisp neon edge wireframe pulled slightly along camera ray in view space (zero z-fighting, zero screen drift).
  const lineMat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: lineColor },
      uOpacity: { value: lightTheme ? 0.96 : 0.98 },
      uPulse: outlinePulseUniform,
    },
    vertexShader: `
      void main() {
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        float dist = length(mvPosition.xyz);
        if (dist > 0.15) {
          float bias = clamp(dist * 0.0008, 0.016, 0.075);
          mvPosition.xyz *= (dist - bias) / dist;
        }
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uOpacity;
      uniform float uPulse;
      void main() {
        float a = uOpacity * (0.90 + 0.10 * uPulse);
        gl_FragColor = vec4(uColor, a);
      }
    `,
    transparent: true,
    depthTest: true,
    depthWrite: false,
  });

  // 2) Soft volumetric outer silhouette halo (extruded BackSide shell around each active block/slab/stair/wall).
  const haloMat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: baseColor },
      uExpand: { value: 0.036 },
      uOpacity: { value: lightTheme ? 0.30 : 0.36 },
      uPulse: outlinePulseUniform,
    },
    vertexShader: `
      attribute vec3 smoothNormal;
      uniform float uExpand;
      void main() {
        vec3 transformed = position + smoothNormal * uExpand;
        vec4 mvPosition = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          mvPosition = instanceMatrix * mvPosition;
        #endif
        mvPosition = modelViewMatrix * mvPosition;
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uOpacity;
      uniform float uPulse;
      void main() {
        gl_FragColor = vec4(uColor, uOpacity * uPulse);
      }
    `,
    side: THREE.BackSide,
    transparent: true,
    depthTest: true,
    depthWrite: false,
    blending: lightTheme ? THREE.NormalBlending : THREE.AdditiveBlending,
  });

  // 3) Subtle FrontSide Fresnel rim glow so textures stay crisp while angled faces glow with their form color.
  const rimMat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: baseColor },
      uBaseAlpha: { value: lightTheme ? 0.075 : 0.065 },
      uRimAlpha: { value: lightTheme ? 0.24 : 0.22 },
      uPulse: outlinePulseUniform,
    },
    vertexShader: `
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        vec3 transformedNormal = normal;
        vec4 mvPosition = vec4(position, 1.0);
        #ifdef USE_INSTANCING
          mvPosition = instanceMatrix * mvPosition;
          transformedNormal = mat3(instanceMatrix) * transformedNormal;
        #endif
        mvPosition = modelViewMatrix * mvPosition;
        vNormalView = normalize(normalMatrix * transformedNormal);
        vViewPos = -mvPosition.xyz;
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uBaseAlpha;
      uniform float uRimAlpha;
      uniform float uPulse;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        vec3 N = normalize(vNormalView);
        vec3 V = normalize(vViewPos);
        float ndotv = clamp(abs(dot(N, V)), 0.0, 1.0);
        float rim = pow(1.0 - ndotv, 1.65);
        float alpha = (uBaseAlpha + uRimAlpha * rim) * uPulse;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
    side: THREE.FrontSide,
    transparent: true,
    depthTest: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -2,
    blending: lightTheme ? THREE.NormalBlending : THREE.AdditiveBlending,
  });

  const entry = { lineMat, haloMat, rimMat };
  outlineMatCache.set(key, entry);
  return entry;
}

function buildNorthMarker(W, D, lightTheme, worldRot = 0) {
  if (typeof document === 'undefined') return null;
  const cvs = document.createElement('canvas');
  cvs.width = 256;
  cvs.height = 320;
  const ctx = cvs.getContext('2d');
  if (!ctx) return null;

  const accent = lightTheme ? '#d6334c' : '#ff6b7a';
  const stroke = lightTheme ? 'rgba(255,255,255,0.92)' : 'rgba(15,18,24,0.9)';
  const pillBg = lightTheme ? 'rgba(255,255,255,0.88)' : 'rgba(18,22,28,0.86)';
  const textCol = lightTheme ? '#b82138' : '#ff8a96';

  ctx.clearRect(0, 0, cvs.width, cvs.height);
  const cx = 128;

  // Arrowhead pointing toward -Z in unrotated space (top of canvas = -Z after rotation.x = -PI/2)
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(cx, 18);
  ctx.lineTo(cx + 62, 134);
  ctx.lineTo(cx + 22, 114);
  ctx.lineTo(cx + 22, 168);
  ctx.lineTo(cx - 22, 168);
  ctx.lineTo(cx - 22, 114);
  ctx.lineTo(cx - 62, 134);
  ctx.closePath();
  ctx.fillStyle = accent;
  ctx.fill();
  ctx.lineWidth = 8;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = stroke;
  ctx.stroke();

  // Circular badge with bold "N"
  ctx.beginPath();
  ctx.arc(cx, 240, 54, 0, Math.PI * 2);
  ctx.fillStyle = pillBg;
  ctx.fill();
  ctx.lineWidth = 7;
  ctx.strokeStyle = accent;
  ctx.stroke();

  ctx.font = '800 68px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = textCol;
  ctx.fillText('N', cx, 244);
  ctx.restore();

  const tex = new THREE.CanvasTexture(cvs);
  tex.anisotropy = 4;
  tex.needsUpdate = true;

  const scale = Math.max(1.8, Math.min(3.8, Math.max(W, D) * 0.065));
  const geo = new THREE.PlaneGeometry(scale, scale * (320 / 256));
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(geo, mat);
  const r = normalizeWorldRot(worldRot);
  const pad = Math.max(1.8, Math.min(3.4, scale * 0.78));
  mesh.rotation.order = 'YXZ';
  mesh.rotation.x = -Math.PI / 2;
  mesh.rotation.y = (r * Math.PI) / 2;
  if (r === 1) mesh.position.set(-W / 2 - pad, 0.03, 0);
  else if (r === 2) mesh.position.set(0, 0.03, D / 2 + pad);
  else if (r === 3) mesh.position.set(W / 2 + pad, 0.03, 0);
  else mesh.position.set(0, 0.03, -D / 2 - pad);
  mesh.renderOrder = 2;
  mesh.raycast = () => {};
  mesh.userData = { northMarker: true, tex };
  return mesh;
}

function disposeNorthMarker(marker) {
  if (!marker) return;
  if (marker.parent) marker.parent.remove(marker);
  if (marker.userData && marker.userData.tex) marker.userData.tex.dispose();
  if (marker.material) marker.material.dispose();
  if (marker.geometry) marker.geometry.dispose();
}

/**
 * Build instanced meshes for a voxel grid. Block (x, y, z) occupies [x, x+1] x [y, y+1] x [z, z+1]
 * in the returned group's space. Layers above `maxLayer` are skipped; layers below `dimBelow`
 * (or outside `[activeYMin..activeYMax]`) are darkened so the active build step pops clearly.
 * Optional `partFilter` supports whole/phase/isolate building instructions with ghost context.
 * `colorMode`: 'material' (vanilla Minecraft textures), 'flat' (solid material colors), or 'shape'.
 * `layerOutlines`: when true, renders glowing form-coded outlines (block/slab/stair/wall/detail)
 * around every active block in `[activeYMin..activeYMax]`.
 */
export function buildBlockGroup(v, {
  maxLayer = v.H - 1,
  dimBelow = -1,
  activeYMin = -1,
  activeYMax = -1,
  belowMode = 'dim',
  partFilter = null,
  highlightKey = null,
  highlightForm = null,
  material = blockMaterial,
  colorMode = 'material',
  layerOutlines = false,
  lightTheme = false,
} = {}) {
  const group = new THREE.Group();
  const { W, D, kind, mat, meta } = v;
  const WD = W * D, top = Math.min(v.H - 1, Math.max(0, maxLayer));
  const useStepRange = activeYMin >= 0;
  const effActiveMax = useStepRange ? (activeYMax >= 0 ? Math.min(top, activeYMax) : top) : -1;
  const effDimBelow = dimBelow >= 0 ? dimBelow : (useStepRange ? activeYMin : -1);
  const yStartLoop = (belowMode === 'hide' && effDimBelow > 0) ? Math.min(top, effDimBelow) : 0;
  const isIsolate = !!(partFilter && partFilter.mode === 'isolate');
  const useTextures = colorMode === 'material' && material === blockMaterial;
  const wantOutlines = !!(layerOutlines && useStepRange);
  const hasSpotlight = !!(highlightKey || highlightForm);

  // Only true full-cube, non-see-through custom blocks hide what is behind them.
  const seeThrough = /glass|leaves|ice|bars|_pane|scaffolding|grate|slime|honey/;
  const solidCustom = (v.custom || []).map((st) => {
    const p = parseState(st);
    const fam = shapeFamily(p.name);
    const isDoubleSlab = fam === 'slab' && p.props.type === 'double';
    return (fam === 'full' || isDoubleSlab) && !seeThrough.test(p.name);
  });
  const isOpaqueSolid = (i) => {
    const k = kind[i];
    if (!k) return false;
    if (partFilter) {
      const r = cellRole(v, i, partFilter);
      if (r === 'hidden' || (isIsolate && r === 'context')) return false;
    }
    return k === FULL || (k === CUSTOM && solidCustom[meta[i]]);
  };

  // Pre-resolve vanilla textured materials once per palette entry (O(1) lookup inside voxel loop).
  let fullMats = null, slabMats = null, stairMats = null, customMats = null;
  if (useTextures) {
    fullMats = BLOCKS.map((b) => getBlockMaterial(b.full));
    slabMats = BLOCKS.map((b) => getBlockMaterial(b.slab || b.full));
    stairMats = BLOCKS.map((b) => getBlockMaterial(b.stairs || b.full));
    customMats = (v.custom || []).map((st) => getBlockMaterial(st));
  }

  const buckets = new Map(); // bucket key -> { geo, mat, translucent, list }
  const ghostBuckets = new Map();
  const outlineInstBuckets = wantOutlines ? new Map() : null; // `${form}|${geoKey}` -> { form, geoKey, geo, list }
  const outlineLinesByForm = wantOutlines ? new Map() : null; // form -> [{ i, geoKey, geo }]
  const addTo = (map, key, geoFn, matObj, translucent, i) => {
    let b = map.get(key);
    if (!b) { b = { geo: geoFn(), mat: matObj, translucent, list: [] }; map.set(key, b); }
    b.list.push(i);
    return b.geo;
  };

  for (let y = yStartLoop; y <= top; y++) {
    for (let z = 0; z < D; z++) {
      for (let x = 0; x < W; x++) {
        const i = x + z * W + y * WD;
        const k = kind[i];
        if (!k) continue;
        const role = partFilter ? cellRole(v, i, partFilter) : 'active';
        if (role === 'hidden') continue;
        const isGhost = isIsolate && role === 'context';

        if (!isGhost) {
          const hideable = k === FULL || (k === CUSTOM && solidCustom[meta[i]]);
          if (hideable && x > 0 && x < W - 1 && z > 0 && z < D - 1 && y > yStartLoop && y < top &&
              isOpaqueSolid(i - 1) && isOpaqueSolid(i + 1) && isOpaqueSolid(i - W) && isOpaqueSolid(i + W) &&
              isOpaqueSolid(i - WD) && isOpaqueSolid(i + WD)) continue;
        } else {
          // For translucent ghost context, skip blocks completely surrounded by other non-air cells to keep it crisp
          if (x > 0 && x < W - 1 && z > 0 && z < D - 1 && y > yStartLoop && y < top &&
              kind[i - 1] && kind[i + 1] && kind[i - W] && kind[i + W] && kind[i - WD] && kind[i + WD]) continue;
        }

        let geoKey, geoFn;
        if (k === FULL) { geoKey = 'full'; geoFn = () => maskGeometry(0xff); }
        else if (k === BOTTOM) { geoKey = 'bottom'; geoFn = () => maskGeometry(0x0f); }
        else if (k === TOP) { geoKey = 'top'; geoFn = () => maskGeometry(0xf0); }
        else if (k === STAIR) { const mm = meta[i]; geoKey = 'm' + mm; geoFn = () => maskGeometry(mm); }
        else { const st = v.custom[meta[i]]; geoKey = 's' + st; geoFn = () => stateGeometry(st); }

        let geo;
        if (isGhost) {
          geo = addTo(ghostBuckets, geoKey, geoFn, ghostMaterial, true, i);
        } else if (useTextures) {
          const mEntry = k === FULL ? fullMats[mat[i]]
            : (k === BOTTOM || k === TOP) ? slabMats[mat[i]]
            : k === STAIR ? stairMats[mat[i]]
            : customMats[meta[i]];
          geo = addTo(buckets, `${geoKey}|${mEntry.key}`, geoFn, mEntry.material, mEntry.translucent, i);
        } else {
          geo = addTo(buckets, geoKey, geoFn, material, false, i);
        }

        // Collect active-layer cells for glowing form-coded outlines (respects partFilter, highlightKey, highlightForm).
        if (wantOutlines && !isGhost && role === 'active' && y >= activeYMin && y <= effActiveMax) {
          const form = classifyOutlineForm(v, i);
          const matchKey = !highlightKey || cellBlockKey(v, i) === highlightKey;
          const matchForm = !highlightForm || form === highlightForm;
          if (form && matchKey && matchForm) {
            const ok = `${form}|${geoKey}`;
            let ob = outlineInstBuckets.get(ok);
            if (!ob) { ob = { form, geoKey, geo, list: [] }; outlineInstBuckets.set(ok, ob); }
            ob.list.push(i);
            let lf = outlineLinesByForm.get(form);
            if (!lf) { lf = []; outlineLinesByForm.set(form, lf); }
            lf.push({ i, geoKey, geo });
          }
        }
      }
    }
  }

  const m4 = new THREE.Matrix4();
  const col = new THREE.Color();
  const white = new THREE.Color(0xffffff);
  const colors = useTextures ? null : BLOCKS.map((b) => new THREE.Color(b.color));
  const customColors = useTextures ? null : (v.custom || []).map((st) => new THREE.Color(stateColor(st)));
  const shapeColors = useTextures ? null : Object.fromEntries(Object.entries(SHAPE_COLORS).filter(([, c]) => c).map(([k, c]) => [k, new THREE.Color(c)]));

  for (const { geo, mat: meshMat, translucent, list } of buckets.values()) {
    const mesh = new THREE.InstancedMesh(geo, meshMat, list.length);
    list.forEach((i, n) => {
      const y = Math.floor(i / WD), r = i - y * WD, z = Math.floor(r / W), x = r - z * W;
      m4.makeTranslation(x + 0.5, y + 0.5, z + 0.5);
      mesh.setMatrixAt(n, m4);

      if (useTextures) {
        col.copy(white);
      } else if (colorMode === 'shape' && kind[i] !== CUSTOM) {
        col.copy(shapeColors[shapeKey(kind[i], meta[i])]);
      } else {
        col.copy(kind[i] === CUSTOM ? customColors[meta[i]] : colors[mat[i]]);
      }

      const role = partFilter ? cellRole(v, i, partFilter) : 'active';
      const inActiveBand = role === 'active' && (!useStepRange || (y >= activeYMin && y <= effActiveMax));

      if (role === 'context' || (belowMode === 'dim' && effDimBelow >= 0 && y < effDimBelow)) {
        col.multiplyScalar(0.46);
      } else if (hasSpotlight && inActiveBand) {
        const matchKey = !highlightKey || cellBlockKey(v, i) === highlightKey;
        const matchForm = !highlightForm || classifyOutlineForm(v, i) === highlightForm;
        if (matchKey && matchForm) {
          if (useTextures) col.setRGB(1.18, 1.18, 1.14);
          else col.lerp(white, 0.22);
        } else {
          col.multiplyScalar(useTextures ? 0.28 : 0.32);
        }
      }
      mesh.setColorAt(n, col);
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    if (translucent) mesh.renderOrder = 1;
    mesh.userData.cells = list; // instanceId -> grid index (for hover info)
    group.add(mesh);
  }

  for (const { geo, list } of ghostBuckets.values()) {
    const mesh = new THREE.InstancedMesh(geo, ghostMaterial, list.length);
    list.forEach((i, n) => {
      const y = Math.floor(i / WD), r = i - y * WD, z = Math.floor(r / W), x = r - z * W;
      m4.makeTranslation(x + 0.5, y + 0.5, z + 0.5);
      mesh.setMatrixAt(n, m4);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.renderOrder = 2;
    mesh.userData.ghost = true;
    mesh.userData.cells = list;
    group.add(mesh);
  }

  // Build glowing form-coded outlines (volumetric halo + Fresnel rim + crisp shape edges) for active-layer blocks.
  if (wantOutlines && outlineInstBuckets && outlineInstBuckets.size) {
    for (const { form, geoKey, geo, list } of outlineInstBuckets.values()) {
      const mats = getOutlineMaterials(form, lightTheme);
      const haloGeo = getHaloGeometry(geoKey, geo);
      if (haloGeo) {
        const haloMesh = new THREE.InstancedMesh(haloGeo, mats.haloMat, list.length);
        list.forEach((i, n) => {
          const y = Math.floor(i / WD), r = i - y * WD, z = Math.floor(r / W), x = r - z * W;
          m4.makeTranslation(x + 0.5, y + 0.5, z + 0.5);
          haloMesh.setMatrixAt(n, m4);
        });
        haloMesh.instanceMatrix.needsUpdate = true;
        haloMesh.renderOrder = 3;
        haloMesh.userData.outline = true;
        haloMesh.raycast = () => {};
        group.add(haloMesh);
      }
      if (geo && geo.attributes && geo.attributes.position && geo.attributes.position.count > 0) {
        const rimMesh = new THREE.InstancedMesh(geo, mats.rimMat, list.length);
        list.forEach((i, n) => {
          const y = Math.floor(i / WD), r = i - y * WD, z = Math.floor(r / W), x = r - z * W;
          m4.makeTranslation(x + 0.5, y + 0.5, z + 0.5);
          rimMesh.setMatrixAt(n, m4);
        });
        rimMesh.instanceMatrix.needsUpdate = true;
        rimMesh.renderOrder = 4;
        rimMesh.userData.outline = true;
        rimMesh.raycast = () => {};
        group.add(rimMesh);
      }
    }

    for (const [form, entries] of outlineLinesByForm.entries()) {
      let totalFloats = 0;
      for (const e of entries) {
        const ep = getEdgePositions(e.geoKey, e.geo);
        if (ep) totalFloats += ep.length;
      }
      if (!totalFloats) continue;
      const merged = new Float32Array(totalFloats);
      let off = 0;
      for (const e of entries) {
        const ep = getEdgePositions(e.geoKey, e.geo);
        if (!ep) continue;
        const y = Math.floor(e.i / WD), r = e.i - y * WD, z = Math.floor(r / W), x = r - z * W;
        const tx = x + 0.5, ty = y + 0.5, tz = z + 0.5;
        for (let p = 0; p < ep.length; p += 3) {
          merged[off++] = ep[p] + tx;
          merged[off++] = ep[p + 1] + ty;
          merged[off++] = ep[p + 2] + tz;
        }
      }
      const lineGeo = new THREE.BufferGeometry();
      lineGeo.setAttribute('position', new THREE.BufferAttribute(merged, 3));
      const mats = getOutlineMaterials(form, lightTheme);
      const lines = new THREE.LineSegments(lineGeo, mats.lineMat);
      lines.renderOrder = 5;
      lines.userData.outline = true;
      lines.userData.ownedGeo = true;
      lines.raycast = () => {};
      group.add(lines);
    }
  }

  return group;
}

export function disposeBlockGroup(group) {
  if (!group) return;
  group.parent && group.parent.remove(group);
  for (const m of group.children) {
    if (m.userData && m.userData.ownedGeo && m.geometry) m.geometry.dispose();
    if (m.userData && m.userData.ownedMat && m.material) m.material.dispose();
    if (typeof m.dispose === 'function') m.dispose();
  }
}

// 3D preview of the voxelized result, in block units (1 unit = 1 block).
export class BlockView {
  constructor(domElement, { onWalkChange = null, onCompassHeading = null } = {}) {
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(50, 1, 0.1, 5000);
    this.camera.position.set(30, 30, 30);
    this.controls = new OrbitControls(this.camera, domElement);
    this.controls.enableDamping = true;
    this.controls.minDistance = 2;
    this.controls.maxDistance = 1200;
    this.controls.enabled = false;
    this.onWalkChange = onWalkChange;
    this.onCompassHeading = onCompassHeading;
    this.walk = new FirstPersonWalk(this.camera, this.controls, domElement, {
      onStateChange: (on) => {
        if (on) { this._focusAnim = null; this._orbitAnim = null; this.clearPick(); }
        if (this.onWalkChange) this.onWalkChange(on);
      },
    });

    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x445566, 1.6));
    const sun = new THREE.DirectionalLight(0xffffff, 1.6);
    sun.position.set(0.6, 1, 0.35);
    this.scene.add(sun);

    this.group = null;
    this.grid = null;
    this.northMarker = null;
    this.layerFrame = null;
    this.v = null;
    this.maxLayer = 0;
    this.activeLayer = -1;
    this.clipped = false;
    this.layerOutlines = true;
    this.highlightForm = null;
    this.lightTheme = document.documentElement.dataset.resolvedTheme === 'light';
    this.worldRot = 0;
    this.colorMode = 'material';
    this.ray = new THREE.Raycaster();
    this._focusAnim = null;
    this._orbitAnim = null;
    this._lastHeading = NaN;
    this.controls.addEventListener('start', () => { this._focusAnim = null; this._orbitAnim = null; });
    // outline of the hovered block
    this.hoverBox = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1.02, 1.02, 1.02)), new THREE.LineBasicMaterial({ color: 0xffd43b }));
    this.hoverBox.visible = false;
    this.scene.add(this.hoverBox);
  }

  get isWalking() { return this.walk.active; }
  enterWalk() { if (this.v) this.walk.enter(this.v); }
  exitWalk(opts) { this.walk.exit(opts); }
  toggleWalk() { if (this.walk.active) this.exitWalk(); else this.enterWalk(); }
  resetWalkSpawn() { if (this.walk.active) this.walk.resetSpawn(this.v); }

  setColorMode(m) { this.colorMode = m; this.rebuild(); }
  setLayerOutlines(on) { this.layerOutlines = !!on; this.rebuild(); }
  setHighlightForm(form) { this.highlightForm = form || null; this.rebuild(); }
  setWorldRot(rot) {
    const next = normalizeWorldRot(rot);
    if (this.worldRot === next) return;
    this.worldRot = next;
    this._lastHeading = NaN;
    if (this.v) this._rebuildNorthMarker();
    this._emitCompassHeading();
  }
  applyTheme(light) {
    this.lightTheme = !!light;
    this.scene.background = new THREE.Color(light ? 0xdfe8ef : 0x15181d);
    if (this.v) {
      this._rebuildNorthMarker();
      this.rebuild();
    }
  }

  _rebuildNorthMarker() {
    disposeNorthMarker(this.northMarker);
    this.northMarker = null;
    if (!this.v) return;
    this.northMarker = buildNorthMarker(this.v.W, this.v.D, this.lightTheme, this.worldRot);
    if (this.northMarker) this.scene.add(this.northMarker);
  }

  setCardinalView(dir = 'n') {
    if (!this.v) return;
    if (this.walk.active) this.walk.exit();
    this._focusAnim = null;
    const t = this.controls.target;
    const curDist = this.camera.position.distanceTo(t);
    const dist = Math.min(this.controls.maxDistance, Math.max(this.controls.minDistance, curDist));
    const off = presetCameraOffset(dir, dist, this.worldRot);
    const endPos = new THREE.Vector3(t.x + off.x, t.y + off.y, t.z + off.z);
    this._orbitAnim = {
      startPos: this.camera.position.clone(),
      endPos,
      t0: performance.now(),
      duration: 210,
    };
  }

  _tickOrbitAnim() {
    const a = this._orbitAnim;
    if (!a) return;
    const p = Math.min(1, (performance.now() - a.t0) / a.duration);
    const k = 1 - Math.pow(1 - p, 3);
    this.camera.position.lerpVectors(a.startPos, a.endPos, k);
    if (p >= 1) this._orbitAnim = null;
  }

  _emitCompassHeading() {
    if (!this.onCompassHeading) return;
    let deg;
    if (this.walk.active) {
      deg = (this.walk.yaw * 180) / Math.PI - this.worldRot * 90;
      while (deg <= -180) deg += 360;
      while (deg > 180) deg -= 360;
    } else {
      deg = computeCompassHeadingDeg(
        this.camera.position.x,
        this.camera.position.z,
        this.controls.target.x,
        this.controls.target.z,
        this.worldRot,
      );
    }
    if (!Number.isFinite(deg)) return;
    const rounded = Math.round(deg * 2) / 2;
    if (rounded !== this._lastHeading) {
      this._lastHeading = rounded;
      this.onCompassHeading(rounded);
    }
  }

  // ndc: THREE.Vector2 in [-1, 1]. Returns { label, x, y, z } or null.
  pick(ndc) {
    if (!this.group || this.walk.active) return null;
    this.ray.setFromCamera(ndc, this.camera);
    const pickable = this.group.children.filter((c) => !c.userData.ghost && !c.userData.outline);
    const hit = this.ray.intersectObjects(pickable, false)[0];
    if (!hit || hit.instanceId === undefined) { this.hoverBox.visible = false; return null; }
    const i = hit.object.userData.cells[hit.instanceId];
    const { W, D } = this.v, WD = W * D;
    const y = Math.floor(i / WD), r = i - y * WD, z = Math.floor(r / W), x = r - z * W;
    this.hoverBox.position.set(x - W / 2 + 0.5, y + 0.5, z - D / 2 + 0.5);
    this.hoverBox.visible = true;
    return { label: cellLabel(this.v, i), x, y, z };
  }
  clearPick() { this.hoverBox.visible = false; }

  focusOnCell(cell, { animate = true } = {}) {
    if (!cell || !this.v || this.walk.active) return;
    const { W, D } = this.v;
    const endTarget = new THREE.Vector3(cell.x - W / 2 + 0.5, cell.y + 0.5, cell.z - D / 2 + 0.5);
    const offset = this.camera.position.clone().sub(this.controls.target);
    this._orbitAnim = null;
    if (!animate) {
      this._focusAnim = null;
      this.controls.target.copy(endTarget);
      this.camera.position.copy(endTarget).add(offset);
      this.controls.update();
      return;
    }
    this._focusAnim = {
      startTarget: this.controls.target.clone(),
      endTarget,
      offset,
      t0: performance.now(),
      duration: 220,
    };
    this.hoverBox.position.copy(endTarget);
    this.hoverBox.visible = true;
  }

  _tickFocus() {
    const a = this._focusAnim;
    if (!a) return;
    const p = Math.min(1, (performance.now() - a.t0) / a.duration);
    const k = 1 - Math.pow(1 - p, 3);
    this.controls.target.lerpVectors(a.startTarget, a.endTarget, k);
    this.camera.position.copy(this.controls.target).add(a.offset);
    if (p >= 1) this._focusAnim = null;
  }

  setVoxels(v, refit) {
    this.v = v;
    this.walk.v = v;
    this.maxLayer = v.H - 1;
    if (this.activeLayer < 0 || this.activeLayer >= v.H) this.activeLayer = 0;
    if (this.grid) { this.scene.remove(this.grid); this.grid.geometry.dispose(); }
    const size = Math.max(v.W, v.D) + 8;
    this.grid = new THREE.GridHelper(size, size, 0x557755, 0x334433);
    // line up grid lines with block edges (block edges sit at x - W/2)
    this.grid.position.set(((v.W + size) % 2) * 0.5, -0.001, ((v.D + size) % 2) * 0.5);
    this.scene.add(this.grid);
    this._rebuildNorthMarker();
    this.rebuild();
    if (refit && !this.walk.active) this.frame();
  }

  setLayer(y, opts = null) {
    this.maxLayer = y;
    if (opts && typeof opts === 'object') {
      this.activeLayer = opts.activeLayer !== undefined ? opts.activeLayer : y;
      this.clipped = !!opts.clipped;
    } else {
      this.clipped = this.v ? y < this.v.H - 1 : false;
      this.activeLayer = y;
    }
    this.rebuild();
  }

  frame() {
    if (!this.v) return;
    if (this.walk.active) { this.walk.resetSpawn(this.v); return; }
    this._focusAnim = null;
    this._orbitAnim = null;
    const { W, H, D } = this.v;
    const r = Math.max(W, H, D);
    this.controls.target.set(0, H / 2, 0);
    this.camera.position.set(r * 1.1, H / 2 + r * 0.8, r * 1.3);
    this.controls.update();
  }

  rebuild() {
    disposeBlockGroup(this.group);
    this.group = null;
    if (this.layerFrame) {
      this.scene.remove(this.layerFrame);
      this.layerFrame.geometry.dispose();
      this.layerFrame.material.dispose();
      this.layerFrame = null;
    }
    const v = this.v;
    if (!v) return;
    const { W, H, D } = v;
    const top = Math.max(0, Math.min(H - 1, this.maxLayer));
    const clipped = this.clipped || top < H - 1;
    const activeY = Math.max(0, Math.min(top, this.activeLayer >= 0 ? this.activeLayer : top));
    const wantStepBand = !!(this.layerOutlines || this.highlightForm);
    this.group = buildBlockGroup(v, {
      maxLayer: top,
      dimBelow: clipped ? activeY : -1,
      activeYMin: wantStepBand ? activeY : -1,
      activeYMax: wantStepBand ? activeY : -1,
      belowMode: clipped ? 'dim' : 'solid',
      highlightForm: this.highlightForm,
      colorMode: this.colorMode,
      layerOutlines: this.layerOutlines,
      lightTheme: this.lightTheme,
    });
    this.group.position.set(-W / 2, 0, -D / 2);
    this.scene.add(this.group);
    if (clipped) {
      const g = new THREE.EdgesGeometry(new THREE.BoxGeometry(W, 1, D));
      this.layerFrame = new THREE.LineSegments(g, new THREE.LineBasicMaterial({
        color: this.layerOutlines ? 0x5cc96b : 0xff6b9a,
        transparent: true,
        opacity: this.layerOutlines ? 0.36 : 0.78,
      }));
      this.layerFrame.position.set(0, activeY + 0.5, 0);
      this.scene.add(this.layerFrame);
    }
  }

  resize(w, h) { this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); }
  update() {
    if (this.layerOutlines) tickOutlinePulse();
    if (this.walk.active) {
      this.walk.tick();
      this._emitCompassHeading();
      return;
    }
    this._tickFocus();
    this._tickOrbitAnim();
    this.controls.update();
    this._emitCompassHeading();
  }
}

// Dedicated elevated 3D ground-up build-up viewer for the 3 · Layers Building Manual.
export class Manual3DView {
  constructor(canvas, { onHoverCell = null, onFocusCell = null, onWalkChange = null, onCompassHeading = null } = {}) {
    this.canvas = canvas;
    this.onHoverCell = onHoverCell;
    this.onFocusCell = onFocusCell;
    this.onWalkChange = onWalkChange;
    this.onCompassHeading = onCompassHeading;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(44, 1, 0.1, 5000);
    this.camera.position.set(28, 30, 28);
    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = true;
    this.controls.minDistance = 2;
    this.controls.maxDistance = 1200;
    this.walk = new FirstPersonWalk(this.camera, this.controls, canvas, {
      onStateChange: (on) => {
        if (on) {
          this._focusAnim = null;
          this._orbitAnim = null;
          this.hoverBox.visible = false;
          if (this.onHoverCell) this.onHoverCell(null, null);
        }
        if (this.onWalkChange) this.onWalkChange(on);
      },
    });

    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x48566a, 1.55));
    const sun = new THREE.DirectionalLight(0xffffff, 1.5);
    sun.position.set(0.65, 1.1, 0.45);
    this.scene.add(sun);
    const fill = new THREE.DirectionalLight(0xcfe0ff, 0.45);
    fill.position.set(-0.7, 0.6, -0.6);
    this.scene.add(fill);

    this.v = null;
    this.group = null;
    this.grid = null;
    this.northMarker = null;
    this.stepFrame = null;
    this.lightTheme = document.documentElement.dataset.resolvedTheme === 'light';
    this.worldRot = 0;
    this.stepOpts = { yStart: 0, yEnd: 0, filter: null, highlightKey: null, highlightForm: null, colorMode: 'material', focusBox: null, belowMode: 'dim', layerOutlines: true };
    this.preset = 'se';
    this.hasFramed = false;
    this._focusAnim = null;
    this._orbitAnim = null;
    this._lastHeading = NaN;
    this.controls.addEventListener('start', () => { this._focusAnim = null; this._orbitAnim = null; });
    this.running = false;
    this.raf = 0;

    this.ray = new THREE.Raycaster();
    this.hoverBox = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(1.04, 1.04, 1.04)),
      new THREE.LineBasicMaterial({ color: 0xffd43b }),
    );
    this.hoverBox.visible = false;
    this.scene.add(this.hoverBox);

    this.applyTheme(document.documentElement.dataset.resolvedTheme === 'light');
    new ResizeObserver(() => this.resize()).observe(canvas.parentElement);

    canvas.addEventListener('pointermove', (e) => {
      if (this.walk.active || e.buttons || !this.v || !this.group) return;
      const r = canvas.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const ndc = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      const hit = this.pick(ndc);
      if (this.onHoverCell) this.onHoverCell(hit, e);
    });
    canvas.addEventListener('dblclick', (e) => {
      if (this.walk.active || !this.v || !this.group) return;
      const r = canvas.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const ndc = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      const hit = this.pick(ndc);
      if (hit) {
        this.focusOnCell(hit);
        if (this.onFocusCell) this.onFocusCell(hit);
      }
    });
    canvas.addEventListener('pointerleave', () => {
      this.hoverBox.visible = false;
      if (this.onHoverCell) this.onHoverCell(null, null);
    });
  }

  get isWalking() { return this.walk.active; }
  enterWalk() { if (this.v) this.walk.enter(this.v); }
  exitWalk(opts) { this.walk.exit(opts); }
  toggleWalk() { if (this.walk.active) this.exitWalk(); else this.enterWalk(); }
  resetWalkSpawn() { if (this.walk.active) this.walk.resetSpawn(this.v); }

  setWorldRot(rot) {
    const next = normalizeWorldRot(rot);
    if (this.worldRot === next) return;
    this.worldRot = next;
    this._lastHeading = NaN;
    if (this.v) this._rebuildGrid(this.lightTheme);
    this._emitCompassHeading();
  }

  applyTheme(light) {
    this.lightTheme = !!light;
    this.scene.background = new THREE.Color(light ? 0xe7edf3 : 0x15181e);
    if (this.v) {
      this._rebuildGrid(light);
      this.rebuild();
    }
  }

  _rebuildGrid(light = document.documentElement.dataset.resolvedTheme === 'light') {
    if (this.grid) { this.scene.remove(this.grid); this.grid.geometry.dispose(); this.grid = null; }
    disposeNorthMarker(this.northMarker);
    this.northMarker = null;
    if (!this.v) return;
    const size = Math.max(this.v.W, this.v.D) + 10;
    this.grid = new THREE.GridHelper(size, size, light ? 0x8ea0b2 : 0x3b4d45, light ? 0xcfd7e0 : 0x242a33);
    this.grid.position.set(((this.v.W + size) % 2) * 0.5, -0.002, ((this.v.D + size) % 2) * 0.5);
    this.scene.add(this.grid);
    this.northMarker = buildNorthMarker(this.v.W, this.v.D, light, this.worldRot);
    if (this.northMarker) this.scene.add(this.northMarker);
  }

  setVoxels(v, refit = true) {
    this.v = v;
    this.walk.v = v;
    if (!v) {
      if (this.walk.active) this.walk.exit();
      this.hasFramed = false;
      this._focusAnim = null;
      this._orbitAnim = null;
      disposeBlockGroup(this.group);
      this.group = null;
      disposeNorthMarker(this.northMarker);
      this.northMarker = null;
      if (this.stepFrame) {
        this.scene.remove(this.stepFrame);
        this.stepFrame.geometry.dispose();
        this.stepFrame.material.dispose();
        this.stepFrame = null;
      }
      return;
    }
    this._rebuildGrid(this.lightTheme);
    this.rebuild();
    if (!this.walk.active && (refit || !this.hasFramed)) this.setCameraPreset(this.preset, this.stepOpts.focusBox, { preserveView: false });
  }

  setStep(opts) {
    this.stepOpts = { ...this.stepOpts, ...opts };
    this.rebuild();
  }

  setCardinalView(dir = 'n') {
    if (!this.v) return;
    this.preset = dir;
    if (this.walk.active) this.walk.exit();
    this._focusAnim = null;
    if (!this.hasFramed) {
      this.setCameraPreset(dir, this.stepOpts.focusBox, { preserveView: false });
      return;
    }
    const t = this.controls.target;
    const curDist = this.camera.position.distanceTo(t);
    const dist = Math.min(this.controls.maxDistance, Math.max(this.controls.minDistance, curDist));
    const off = presetCameraOffset(dir, dist, this.worldRot);
    const endPos = new THREE.Vector3(t.x + off.x, t.y + off.y, t.z + off.z);
    this._orbitAnim = {
      startPos: this.camera.position.clone(),
      endPos,
      t0: performance.now(),
      duration: 210,
    };
  }

  _tickOrbitAnim() {
    const a = this._orbitAnim;
    if (!a) return;
    const p = Math.min(1, (performance.now() - a.t0) / a.duration);
    const k = 1 - Math.pow(1 - p, 3);
    this.camera.position.lerpVectors(a.startPos, a.endPos, k);
    if (p >= 1) this._orbitAnim = null;
  }

  _emitCompassHeading() {
    if (!this.onCompassHeading) return;
    let deg;
    if (this.walk.active) {
      deg = (this.walk.yaw * 180) / Math.PI - this.worldRot * 90;
      while (deg <= -180) deg += 360;
      while (deg > 180) deg -= 360;
    } else {
      deg = computeCompassHeadingDeg(
        this.camera.position.x,
        this.camera.position.z,
        this.controls.target.x,
        this.controls.target.z,
        this.worldRot,
      );
    }
    if (!Number.isFinite(deg)) return;
    const rounded = Math.round(deg * 2) / 2;
    if (rounded !== this._lastHeading) {
      this._lastHeading = rounded;
      this.onCompassHeading(rounded);
    }
  }

  focusOnCell(cell, { animate = true } = {}) {
    if (!cell || !this.v || this.walk.active) return;
    const { W, D } = this.v;
    const endTarget = new THREE.Vector3(cell.x - W / 2 + 0.5, cell.y + 0.5, cell.z - D / 2 + 0.5);
    const offset = this.camera.position.clone().sub(this.controls.target);
    this.hasFramed = true;
    this._orbitAnim = null;
    if (!animate) {
      this._focusAnim = null;
      this.controls.target.copy(endTarget);
      this.camera.position.copy(endTarget).add(offset);
      this.controls.update();
      return;
    }
    this._focusAnim = {
      startTarget: this.controls.target.clone(),
      endTarget,
      offset,
      t0: performance.now(),
      duration: 220,
    };
    this.hoverBox.position.copy(endTarget);
    this.hoverBox.visible = true;
  }

  _tickFocus() {
    const a = this._focusAnim;
    if (!a) return;
    const p = Math.min(1, (performance.now() - a.t0) / a.duration);
    const k = 1 - Math.pow(1 - p, 3);
    this.controls.target.lerpVectors(a.startTarget, a.endTarget, k);
    this.camera.position.copy(this.controls.target).add(a.offset);
    if (p >= 1) this._focusAnim = null;
  }

  setCameraPreset(preset = 'se', focusBox = this.stepOpts.focusBox, { preserveView = false } = {}) {
    this.preset = preset;
    if (!this.v) return;
    if (this.walk.active) this.walk.exit();
    this._focusAnim = null;
    this._orbitAnim = null;
    if (preserveView && this.hasFramed) {
      const t = this.controls.target;
      const curDist = this.camera.position.distanceTo(t);
      const dist = Math.min(this.controls.maxDistance, Math.max(this.controls.minDistance, curDist));
      const off = presetCameraOffset(preset, dist, this.worldRot);
      this.camera.position.set(t.x + off.x, t.y + off.y, t.z + off.z);
      this.controls.update();
      return;
    }
    const { W, H, D } = this.v;
    const box = focusBox || { xMin: 0, xMax: W - 1, zMin: 0, zMax: D - 1, yMin: 0, yMax: H - 1 };
    const bw = Math.max(4, box.xMax - box.xMin + 1);
    const bd = Math.max(4, box.zMax - box.zMin + 1);
    const bh = Math.max(4, (this.stepOpts.yEnd ?? H - 1) + 1);
    const cx = (box.xMin + box.xMax + 1) / 2 - W / 2;
    const cz = (box.zMin + box.zMax + 1) / 2 - D / 2;
    const cy = Math.min(H * 0.6, Math.max(1, bh * 0.45));
    const span = Math.max(bw, bd, bh * 0.9);
    const dist = Math.min(this.controls.maxDistance, Math.max(this.controls.minDistance, Math.max(12, span * 1.35) * 1.44));
    const off = presetCameraOffset(preset, dist, this.worldRot);

    this.controls.target.set(cx, cy, cz);
    this.camera.position.set(cx + off.x, cy + off.y, cz + off.z);
    this.hasFramed = true;
    this.controls.update();
  }

  setHoverCell(cell) {
    if (!cell || !this.v) { this.hoverBox.visible = false; return; }
    const { W, D } = this.v;
    this.hoverBox.position.set(cell.x - W / 2 + 0.5, cell.y + 0.5, cell.z - D / 2 + 0.5);
    this.hoverBox.visible = true;
  }

  pick(ndc) {
    if (!this.group || !this.v) return null;
    this.ray.setFromCamera(ndc, this.camera);
    const pickable = this.group.children.filter((c) => !c.userData.ghost && !c.userData.outline);
    const hit = this.ray.intersectObjects(pickable, false)[0];
    if (!hit || hit.instanceId === undefined) { this.hoverBox.visible = false; return null; }
    const i = hit.object.userData.cells[hit.instanceId];
    const { W, D } = this.v, WD = W * D;
    const y = Math.floor(i / WD), r = i - y * WD, z = Math.floor(r / W), x = r - z * W;
    this.hoverBox.position.set(x - W / 2 + 0.5, y + 0.5, z - D / 2 + 0.5);
    this.hoverBox.visible = true;
    const partName = this.v.part && this.v.parts && this.v.part[i] ? this.v.parts[this.v.part[i] - 1] : '';
    return { label: cellLabel(this.v, i), partName, x, y, z };
  }

  rebuild() {
    disposeBlockGroup(this.group);
    this.group = null;
    if (this.stepFrame) {
      this.scene.remove(this.stepFrame);
      this.stepFrame.geometry.dispose();
      this.stepFrame.material.dispose();
      this.stepFrame = null;
    }
    const v = this.v;
    if (!v) return;
    const { W, D, H } = v;
    const yStart = Math.max(0, Math.min(H - 1, this.stepOpts.yStart ?? 0));
    const yEnd = Math.max(yStart, Math.min(H - 1, this.stepOpts.yEnd ?? yStart));
    const outlinesOn = this.stepOpts.layerOutlines !== false;

    this.group = buildBlockGroup(v, {
      maxLayer: yEnd,
      activeYMin: yStart,
      activeYMax: yEnd,
      belowMode: this.stepOpts.belowMode || 'dim',
      partFilter: this.stepOpts.filter,
      highlightKey: this.stepOpts.highlightKey,
      highlightForm: this.stepOpts.highlightForm,
      colorMode: this.stepOpts.colorMode || 'material',
      layerOutlines: outlinesOn,
      lightTheme: this.lightTheme,
    });
    this.group.position.set(-W / 2, 0, -D / 2);
    this.scene.add(this.group);

    // Subtle band outlining the vertical step [yStart..yEnd] (softened when per-block glow is active)
    const fb = this.stepOpts.focusBox;
    const fw = fb ? (fb.xMax - fb.xMin + 1) : W;
    const fd = fb ? (fb.zMax - fb.zMin + 1) : D;
    const fx = fb ? ((fb.xMin + fb.xMax + 1) / 2 - W / 2) : 0;
    const fz = fb ? ((fb.zMin + fb.zMax + 1) / 2 - D / 2) : 0;
    const fh = yEnd - yStart + 1;
    const g = new THREE.EdgesGeometry(new THREE.BoxGeometry(fw + 0.08, fh + 0.04, fd + 0.08));
    this.stepFrame = new THREE.LineSegments(g, new THREE.LineBasicMaterial({
      color: 0x5cc96b,
      transparent: true,
      opacity: outlinesOn ? 0.34 : 0.72,
    }));
    this.stepFrame.position.set(fx, yStart + fh / 2, fz);
    this.scene.add(this.stepFrame);
  }

  resize() {
    const p = this.canvas.parentElement;
    if (!p) return;
    const w = p.clientWidth, h = p.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.resize();
    const tick = () => {
      if (!this.running) return;
      this.raf = requestAnimationFrame(tick);
      if (this.stepOpts.layerOutlines !== false) tickOutlinePulse();
      if (this.walk.active) {
        this.walk.tick();
      } else {
        this._tickFocus();
        this._tickOrbitAnim();
        this.controls.update();
      }
      this._emitCompassHeading();
      this.renderer.render(this.scene, this.camera);
    };
    tick();
  }

  stop() {
    this.running = false;
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0;
  }
}

