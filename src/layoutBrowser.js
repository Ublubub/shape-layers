// Architectural Layouts browser view (grouped by style, size-adjustable, palette-selectable).
import { STYLES, LAYOUTS, getStyle, getLayout, getPalette, buildLayout } from './layouts.js';
import { BLOCKS, blockIndex } from './blocks.js';
import { vaultProfile } from './voxelizer.js';

const $ = (id) => document.getElementById(id);
const AX = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] };

function blockColor(id) {
  return BLOCKS[blockIndex(id)].color;
}
function blockName(id) {
  return BLOCKS[blockIndex(id)].name;
}

// Expand shape repeats into flat drawable instances.
function expandInstances(shapes) {
  const out = [];
  for (const s of shapes) {
    if (s.visible === false) continue;
    const r = s.repeat || { count: 1, axis: 'z', spacing: 0 };
    const n = Math.max(1, Math.round(r.count || 1));
    const ax = AX[r.axis] || AX.z;
    for (let i = 0; i < n; i++) {
      out.push({
        ...s,
        position: [
          s.position[0] + ax[0] * i * (r.spacing || 0),
          s.position[1] + ax[1] * i * (r.spacing || 0),
          s.position[2] + ax[2] * i * (r.spacing || 0),
        ],
      });
    }
  }
  return out;
}

// Draw a crisp 2D Front Elevation (X vs Y) of a layout onto a canvas.
export function drawElevation(cv, built, { showFloorPlan = false } = {}) {
  if (!cv) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const cw = cv.clientWidth || cv.width || 280;
  const ch = cv.clientHeight || cv.height || 140;
  if (cv.width !== Math.round(cw * dpr) || cv.height !== Math.round(ch * dpr)) {
    cv.width = Math.round(cw * dpr); cv.height = Math.round(ch * dpr);
  }
  const ctx = cv.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, cw, ch);

  const light = document.documentElement.dataset.resolvedTheme === 'light';
  const { bounds, shapes } = built;
  const W = Math.max(1, bounds.size[0]), H = Math.max(1, bounds.size[1]);
  const midX = (bounds.min[0] + bounds.max[0]) / 2;
  const padX = showFloorPlan ? 14 : 16, padTop = 14, padBot = 14;
  const availW = showFloorPlan ? cw * 0.64 - padX : cw - padX * 2;
  const sc = Math.min(availW / W, (ch - padTop - padBot) / H);
  const cx = showFloorPlan ? padX + availW / 2 : cw / 2;
  const toX = (x) => cx + (x - midX) * sc;
  const toY = (y) => ch - padBot - (y - bounds.min[1]) * sc;

  // Ground line
  ctx.strokeStyle = light ? '#c7ccd6' : '#323846';
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(8, toY(bounds.min[1]) + 0.5); ctx.lineTo((showFloorPlan ? cw * 0.66 : cw - 8), toY(bounds.min[1]) + 0.5); ctx.stroke();

  const items = expandInstances(shapes);
  // Painter's order: draw back (-Z) to front (+Z); solids before front openings
  const solids = items.filter((s) => s.mode !== 'sub').sort((a, b) => a.position[2] - b.position[2]);
  const openings = items.filter((s) => s.mode === 'sub' && (s.type === 'vault' || s.type === 'cylinder'));

  const strokeCol = light ? 'rgba(0,0,0,0.38)' : 'rgba(255,255,255,0.22)';
  const drawGothicFrameElev = (s) => {
    const g = s.gothic || {};
    const rotY = Math.round(((s.rotation && s.rotation[1]) || 0) / 90) % 2 !== 0;
    const x0 = s.position[0], y0 = s.position[1];
    const span = g.span || 12, rise = g.rise || 10, wallH = g.wallHeight || 0, len = g.length || 16;
    const wallHalf = (g.wallSpan ?? (span - 2)) / 2;
    const mode = wallH >= 3 ? (g.buttresses || 'none') : 'none';
    const gap = Math.max(2, g.buttressGap || 2);
    const fill = blockColor(built.palette.mats.trim || 'polished_blackstone_bricks');
    ctx.fillStyle = fill;
    ctx.strokeStyle = strokeCol;
    ctx.lineWidth = 0.7;
    if (!rotY) {
      if (mode === 'flying') {
        for (const side of [-1, 1]) {
          const pierIn = x0 + side * (wallHalf + gap);
          const pierOut = x0 + side * (wallHalf + gap + 2);
          const pxL = Math.min(pierIn, pierOut), pxW = Math.abs(pierOut - pierIn);
          const pierTop = y0 + wallH + 1;
          ctx.fillRect(toX(pxL), toY(pierTop), Math.max(1.5, pxW * sc), (pierTop - y0) * sc);
          ctx.strokeRect(toX(pxL), toY(pierTop), Math.max(1.5, pxW * sc), (pierTop - y0) * sc);
          // Pinnacle on outer pier
          ctx.beginPath();
          ctx.moveTo(toX(pxL), toY(pierTop));
          ctx.lineTo(toX(pxL + pxW / 2), toY(pierTop + 3));
          ctx.lineTo(toX(pxL + pxW), toY(pierTop));
          ctx.closePath(); ctx.fill(); ctx.stroke();
          // Flying arch strut from outer pier to nave wall/roof springing
          ctx.beginPath();
          ctx.moveTo(toX(pierIn), toY(y0 + wallH * 0.65));
          ctx.lineTo(toX(x0 + side * wallHalf), toY(y0 + wallH + Math.min(2, rise * 0.2)));
          ctx.lineTo(toX(x0 + side * wallHalf), toY(y0 + wallH + Math.min(2, rise * 0.2) - 1.4));
          ctx.lineTo(toX(pierIn), toY(y0 + wallH * 0.65 - 1.4));
          ctx.closePath(); ctx.fill(); ctx.stroke();
        }
      } else if (mode === 'stepped') {
        for (const side of [-1, 1]) {
          const xIn = x0 + side * wallHalf;
          const xOut = x0 + side * (wallHalf + 2);
          const pxL = Math.min(xIn, xOut), pxW = Math.abs(xOut - xIn);
          ctx.fillRect(toX(pxL), toY(y0 + wallH * 0.65), Math.max(1.5, pxW * sc), wallH * 0.65 * sc);
          ctx.strokeRect(toX(pxL), toY(y0 + wallH * 0.65), Math.max(1.5, pxW * sc), wallH * 0.65 * sc);
          const xMid = x0 + side * (wallHalf + 1);
          const mL = Math.min(xIn, xMid), mW = Math.abs(xMid - xIn);
          ctx.fillRect(toX(mL), toY(y0 + wallH + 1), Math.max(1.2, mW * sc), (wallH + 1) * sc);
          ctx.strokeRect(toX(mL), toY(y0 + wallH + 1), Math.max(1.2, mW * sc), (wallH + 1) * sc);
        }
      }
      if (g.exteriorTrim) {
        const apexY = y0 + wallH + rise;
        ctx.beginPath();
        ctx.moveTo(toX(x0), toY(apexY));
        ctx.lineTo(toX(x0), toY(apexY + 3));
        ctx.strokeStyle = fill; ctx.lineWidth = Math.max(1.2, sc * 0.65); ctx.stroke();
      }
    } else if (g.exteriorTrim) {
      const apexY = y0 + wallH + rise;
      ctx.strokeStyle = fill;
      ctx.lineWidth = Math.max(1, sc * 0.55);
      ctx.beginPath();
      ctx.moveTo(toX(x0 - len / 2), toY(apexY + 0.8));
      ctx.lineTo(toX(x0 + len / 2), toY(apexY + 0.8));
      ctx.stroke();
    }
  };
  const drawShape = (s, isOpening) => {
    if (s.type === 'gothic_frame') { drawGothicFrameElev(s); return; }
    const rotY = Math.round(((s.rotation && s.rotation[1]) || 0) / 90) % 2 !== 0;
    const rotX = Math.round(((s.rotation && s.rotation[0]) || 0) / 90) % 2 !== 0;
    const rotZ = Math.round(((s.rotation && s.rotation[2]) || 0) / 90) % 2 !== 0;
    // Skip side-facing openings in front view
    if (isOpening && (rotY || rotZ)) return;
    const sx = rotY ? Math.abs(s.scale[2]) : Math.abs(s.scale[0]);
    const sy = Math.abs(s.scale[1]);
    const x0 = s.position[0], y0 = s.position[1];
    ctx.beginPath();
    if (s.type === 'pyramid' || s.type === 'cone') {
      ctx.moveTo(toX(x0 - sx / 2), toY(y0 - sy / 2));
      ctx.lineTo(toX(x0), toY(y0 + sy / 2));
      ctx.lineTo(toX(x0 + sx / 2), toY(y0 - sy / 2));
      ctx.closePath();
    } else if (s.type === 'vault' && !rotY) {
      const v = vaultProfile({ ...(s.params || {}), sx, sy });
      const px = (ux) => toX(x0 + ux * sx);
      const py = (uy) => toY(y0 + uy * sy);
      if (v.arch === 'gothic') {
        const N = 16;
        const th0 = Math.asin(Math.min(1, v.q / v.b)), th1 = Math.acos(Math.min(1, v.cx / v.a));
        for (let i = 0; i <= N; i++) {
          const th = th0 + (th1 - th0) * (i / N);
          const ux = i === 0 ? 0.5 : i === N ? 0 : -v.cx + v.a * Math.cos(th);
          const uy = i === 0 ? -0.5 : i === N ? 0.5 : v.yc + v.b * Math.sin(th);
          if (i === 0) ctx.moveTo(px(ux), py(uy)); else ctx.lineTo(px(ux), py(uy));
        }
        for (let i = 1; i <= N; i++) {
          const th = th1 - (th1 - th0) * (i / N);
          const ux = i === N ? -0.5 : -(-v.cx + v.a * Math.cos(th));
          const uy = i === N ? -0.5 : v.yc + v.b * Math.sin(th);
          ctx.lineTo(px(ux), py(uy));
        }
        ctx.closePath();
      } else {
        ctx.rect(toX(x0 - sx / 2), toY(y0 + sy / 2), sx * sc, sy * sc);
      }
    } else if (s.type === 'wedge' && !rotY) {
      const flip = Math.round(((s.rotation && s.rotation[1]) || 0) / 180) % 2 !== 0;
      const hi = flip ? x0 + sx / 2 : x0 - sx / 2;
      const lo = flip ? x0 - sx / 2 : x0 + sx / 2;
      ctx.moveTo(toX(hi), toY(y0 - sy / 2));
      ctx.lineTo(toX(hi), toY(y0 + sy / 2));
      ctx.lineTo(toX(lo), toY(y0 - sy / 2));
      ctx.closePath();
    } else if (s.type === 'cylinder' && rotX) {
      const r = (sx / 2) * sc;
      ctx.arc(toX(x0), toY(y0), Math.max(1.5, r), 0, Math.PI * 2);
    } else {
      ctx.rect(toX(x0 - sx / 2), toY(y0 + sy / 2), sx * sc, sy * sc);
    }
    ctx.fillStyle = isOpening ? (light ? '#282d38' : '#0b0d12') : blockColor(s.material);
    ctx.fill();
    ctx.strokeStyle = isOpening ? (light ? 'rgba(0,0,0,0.45)' : 'rgba(255,255,255,0.35)') : strokeCol;
    ctx.lineWidth = isOpening ? 0.9 : 0.7;
    ctx.stroke();
  };

  for (const s of solids) drawShape(s, false);
  for (const s of openings) drawShape(s, true);

  // Optional top-down floor plan inset on the right 32% of the canvas
  if (showFloorPlan) {
    const px0 = cw * 0.67, pw = cw * 0.30, py0 = 12, ph = ch - 24;
    ctx.strokeStyle = light ? '#d5dae2' : '#2c3240';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(px0 - 4, 10); ctx.lineTo(px0 - 4, ch - 10); ctx.stroke();
    drawPlanInto(ctx, built, px0, py0, pw, ph, light);
  }
}

export function drawFloorPlan(cv, built) {
  if (!cv) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const cw = cv.clientWidth || cv.width || 200;
  const ch = cv.clientHeight || cv.height || 140;
  if (cv.width !== Math.round(cw * dpr) || cv.height !== Math.round(ch * dpr)) {
    cv.width = Math.round(cw * dpr); cv.height = Math.round(ch * dpr);
  }
  const ctx = cv.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, cw, ch);
  const light = document.documentElement.dataset.resolvedTheme === 'light';
  drawPlanInto(ctx, built, 12, 12, cw - 24, ch - 24, light);
}

function drawPlanInto(ctx, built, x0, y0, w, h, light) {
  const { bounds, shapes } = built;
  const W = Math.max(1, bounds.size[0]), D = Math.max(1, bounds.size[2]);
  const midX = (bounds.min[0] + bounds.max[0]) / 2;
  const midZ = (bounds.min[2] + bounds.max[2]) / 2;
  const sc = Math.min(w / W, h / D);
  const cx = x0 + w / 2, cy = y0 + h / 2;
  const tx = (x) => cx + (x - midX) * sc;
  const tz = (z) => cy + (z - midZ) * sc;

  const items = expandInstances(shapes).filter((s) => s.mode !== 'sub');
  // Draw lower structural footprint first, roofs/spires on top slightly translucent
  items.sort((a, b) => (a.position[1] - a.scale[1] / 2) - (b.position[1] - b.scale[1] / 2));
  for (const s of items) {
    if (s.type === 'gothic_frame') {
      const g = s.gothic || {};
      const mode = (g.wallHeight || 0) >= 3 ? (g.buttresses || 'none') : 'none';
      if (mode === 'none') continue;
      const rotY = Math.round(((s.rotation && s.rotation[1]) || 0) / 90) % 2 !== 0;
      const len = g.length || 16, baySp = Math.max(4, g.baySpacing || 6);
      const wallHalf = (g.wallSpan ?? ((g.span || 12) - 2)) / 2;
      const off = wallHalf + (mode === 'flying' ? (g.buttressGap || 2) + 1 : 1);
      const usable = Math.max(2, len - 4);
      const n = Math.max(1, Math.round(usable / baySp));
      ctx.fillStyle = blockColor(built.palette.mats.trim || 'polished_blackstone_bricks');
      for (let i = 0; i <= n; i++) {
        const u = -usable / 2 + (usable * i) / n;
        for (const side of [-1, 1]) {
          const px = s.position[0] + (rotY ? u : side * off);
          const pz = s.position[2] + (rotY ? side * off : u);
          const sz = Math.max(2, 1.8 * sc);
          ctx.fillRect(tx(px) - sz / 2, tz(pz) - sz / 2, sz, sz);
        }
      }
      continue;
    }
    const rotY = Math.round(((s.rotation && s.rotation[1]) || 0) / 90) % 2 !== 0;
    const sx = rotY ? Math.abs(s.scale[2]) : Math.abs(s.scale[0]);
    const sz = rotY ? Math.abs(s.scale[0]) : Math.abs(s.scale[2]);
    ctx.beginPath();
    if (s.type === 'cylinder' || s.type === 'tube' || s.type === 'cone') {
      ctx.ellipse(tx(s.position[0]), tz(s.position[2]), Math.max(1, (sx / 2) * sc), Math.max(1, (sz / 2) * sc), 0, 0, Math.PI * 2);
    } else {
      ctx.rect(tx(s.position[0] - sx / 2), tz(s.position[2] - sz / 2), sx * sc, sz * sc);
    }
    ctx.fillStyle = blockColor(s.material);
    ctx.fill();
    ctx.strokeStyle = light ? 'rgba(0,0,0,0.35)' : 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 0.65;
    ctx.stroke();
  }
}

export class LayoutBrowser {
  constructor({ onLoad }) {
    this.onLoad = onLoad;
    this.styleId = 'gothic';
    this.category = 'all';
    this.layoutId = 'gothic-cathedral';
    this.paletteId = getStyle('gothic').defaultPalette;
    this.sizes = new Map(); // layoutId -> { width, length, wallHeight, roofRise }
    this.init();
  }

  currentSize(id = this.layoutId) {
    const l = getLayout(id);
    if (!this.sizes.has(id)) this.sizes.set(id, { ...l.defaults });
    return this.sizes.get(id);
  }

  init() {
    this.renderStyles();
    this.renderCategories();
    this.renderGrid();
    this.renderInspector();

    const load = (targetView) => {
      const built = buildLayout(this.layoutId, this.currentSize(), this.paletteId);
      const replace = $('lb-replace').checked;
      this.onLoad(built, { targetView, replace });
    };
    $('lb-build-layers').onclick = () => load('layers');
    $('lb-build-blocks').onclick = () => load('blocks');
    $('lb-build-design').onclick = () => load('design');
  }

  refresh() {
    this.renderGrid();
    this.renderInspector();
  }

  renderStyles() {
    const wrap = $('lb-styles');
    wrap.innerHTML = '';
    for (const st of STYLES) {
      const count = LAYOUTS.filter((l) => l.style === st.id).length;
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'lb-style-btn' + (st.id === this.styleId ? ' active' : '') + (st.comingSoon ? ' soon' : '');
      b.innerHTML = `<span class="ico">${st.icon}</span><span><b>${st.name}</b><small>${st.comingSoon ? 'coming soon' : `${count} layouts`}</small></span>`;
      b.onclick = () => {
        this.styleId = st.id;
        this.category = 'all';
        if (!st.comingSoon) {
          this.paletteId = st.defaultPalette;
          const first = LAYOUTS.find((l) => l.style === st.id);
          if (first) this.layoutId = first.id;
        }
        this.renderStyles();
        this.renderCategories();
        this.renderGrid();
        this.renderInspector();
      };
      wrap.appendChild(b);
    }
  }

  renderCategories() {
    const st = getStyle(this.styleId);
    $('lb-style-title').textContent = `${st.icon} ${st.name} Architecture`;
    $('lb-style-tagline').textContent = st.tagline;
    const wrap = $('lb-cats');
    wrap.innerHTML = '';
    if (st.comingSoon) return;
    for (const c of st.categories || []) {
      const count = LAYOUTS.filter((l) => l.style === st.id && (c.id === 'all' || l.category === c.id)).length;
      const b = document.createElement('button');
      b.type = 'button';
      b.className = c.id === this.category ? 'active' : '';
      b.textContent = `${c.label} (${count})`;
      b.onclick = () => {
        this.category = c.id;
        const vis = this.visibleLayouts();
        if (vis.length && !vis.some((l) => l.id === this.layoutId)) this.layoutId = vis[0].id;
        this.renderCategories();
        this.renderGrid();
        this.renderInspector();
      };
      wrap.appendChild(b);
    }
  }

  visibleLayouts() {
    return LAYOUTS.filter((l) => l.style === this.styleId && (this.category === 'all' || l.category === this.category));
  }

  renderGrid() {
    const st = getStyle(this.styleId);
    const grid = $('lb-grid');
    const insp = $('lb-inspector');
    grid.innerHTML = '';
    if (st.comingSoon) {
      insp.hidden = true;
      grid.innerHTML = `<div class="lb-soon">
        <div class="lb-soon-ico">${st.icon}</div>
        <h3>${st.name} layouts are coming next</h3>
        <p class="muted">${st.tagline}.</p>
        <p class="muted">We're building out one architectural style at a time with full size controls and curated block palettes. Switch back to <b>🏰 Gothic</b> to explore churches, houses and castles right now.</p>
        <button type="button" class="primary" id="lb-back-gothic">Explore Gothic layouts</button>
      </div>`;
      $('lb-back-gothic').onclick = () => {
        this.styleId = 'gothic'; this.category = 'all';
        this.renderStyles(); this.renderCategories(); this.renderGrid(); this.renderInspector();
      };
      return;
    }
    insp.hidden = false;
    const catLabels = { church: 'Church', house: 'House', castle: 'Castle' };
    for (const l of this.visibleLayouts()) {
      const built = buildLayout(l.id, this.currentSize(l.id), this.paletteId);
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'lb-card' + (l.id === this.layoutId ? ' sel' : '');
      card.innerHTML = `
        <canvas class="lb-card-cv" width="280" height="128"></canvas>
        <div class="lb-card-body">
          <div class="lb-card-head"><b>${l.name}</b><span class="lb-cat">${catLabels[l.category] || l.category}</span></div>
          <small class="muted">${l.subtitle}</small>
          <div class="lb-dims">${built.bounds.size[0]} × ${built.bounds.size[1]} × ${built.bounds.size[2]} blocks</div>
        </div>`;
      card.onclick = () => {
        this.layoutId = l.id;
        this.renderGrid();
        this.renderInspector();
      };
      grid.appendChild(card);
      drawElevation(card.querySelector('canvas'), built, { showFloorPlan: true });
    }
  }

  renderInspector() {
    const st = getStyle(this.styleId);
    if (st.comingSoon) return;
    const l = getLayout(this.layoutId);
    const sz = this.currentSize(l.id);
    const built = buildLayout(l.id, sz, this.paletteId);

    $('lb-name').textContent = l.name;
    $('lb-desc').textContent = l.desc;

    // Quick scale presets
    const scaleWrap = $('lb-scale-presets');
    scaleWrap.innerHTML = '';
    for (const [label, k] of [['Compact ¾×', 0.75], ['Standard 1×', 1], ['Grand 1⅓×', 1.35]]) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = label;
      b.onclick = () => {
        for (const key of ['width', 'length', 'wallHeight', 'roofRise']) {
          const [lo, hi] = l.limits[key];
          sz[key] = Math.max(lo, Math.min(hi, Math.round(l.defaults[key] * k)));
        }
        this.renderInspector();
        this.renderGrid();
      };
      scaleWrap.appendChild(b);
    }

    // Individual dimension sliders
    const sizeWrap = $('lb-size-controls');
    sizeWrap.innerHTML = '';
    for (const key of ['width', 'length', 'wallHeight', 'roofRise']) {
      const [lo, hi] = l.limits[key];
      const row = document.createElement('div');
      row.className = 'param';
      row.innerHTML = `<div class="top"><span>${l.labels[key]}</span><input type="number" min="${lo}" max="${hi}" step="1" value="${sz[key]}" /></div>
        <input type="range" min="${lo}" max="${hi}" step="1" value="${sz[key]}" />`;
      const inputs = row.querySelectorAll('input');
      inputs.forEach((el) => {
        el.addEventListener('input', () => {
          const v = Math.round(parseFloat(el.value));
          if (!Number.isFinite(v)) return;
          sz[key] = Math.max(lo, Math.min(hi, v));
          inputs.forEach((o) => { if (o !== el) o.value = sz[key]; });
          this.updateInspectorPreview();
        });
        el.addEventListener('change', () => this.renderGrid());
      });
      sizeWrap.appendChild(row);
    }

    // Palette picker (preferred dark stone first)
    const palWrap = $('lb-palettes');
    palWrap.innerHTML = '';
    for (const p of st.palettes || []) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'lb-pal' + (p.id === this.paletteId ? ' sel' : '');
      const roles = [['wall', 'Walls'], ['infill', 'Infill'], ['trim', 'Trim'], ['roof', 'Roof'], ['wood', 'Wood']];
      const swatches = roles.map(([k, lbl]) => `<i style="background:${blockColor(p.mats[k])}" title="${lbl}: ${blockName(p.mats[k])}"></i>`).join('');
      const names = [...new Set(roles.map(([k]) => blockName(p.mats[k])))].join(' · ');
      b.innerHTML = `<div class="lb-pal-top"><b>${p.name}</b>${p.preferred ? '<span class="lb-pref">★ Preferred</span>' : ''}<span class="lb-swatches">${swatches}</span></div><small>${names}</small>`;
      b.onclick = () => {
        this.paletteId = p.id;
        this.renderInspector();
        this.renderGrid();
      };
      palWrap.appendChild(b);
    }

    this.updateInspectorPreview(built);
  }

  updateInspectorPreview(built = null) {
    const b = built || buildLayout(this.layoutId, this.currentSize(), this.paletteId);
    const [W, H, D] = b.bounds.size;
    const cells = W * H * D;
    $('lb-total-dims').innerHTML = `<b>${W} × ${H} × ${D}</b> blocks` +
      (cells > 1_200_000 ? ' <span class="muted">(large build — takes a few seconds to convert)</span>' : '');
    requestAnimationFrame(() => {
      drawElevation($('lb-preview-front'), b, { showFloorPlan: false });
      drawFloorPlan($('lb-preview-plan'), b);
    });
  }
}
