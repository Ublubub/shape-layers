// Interactive 3 · Layers Build Manual controller:
//   - 4 instruction styles: Split (2D + 3D), 2D Blueprint (+ sections), 3D Build-Up, LEGO Step Booklet
//   - Part & Phase workflow: Whole Build, Build Order (cumulative phases), Isolate Part (+ ghost context)
//   - Auto-grouped repeated layers (Repeat ×N), ground-up timelapse Play, clickable block spotlighting
//   - Printable Building Manual with isometric ground-up illustrations + top-down blueprints + parts boxes

import { BLOCKS } from './blocks.js';
import { stateColor } from './blockstates.js';
import { LayerView, drawLayer, drawIsometricStep, viewDims, LIGHT_THEME, DARK_THEME } from './layerView.js';
import { Manual3DView } from './blockView.js';
import { computePartStats, buildManualSteps, findStepAtLayer, findAdjacentStepIndex, findNearestStepIndex, formatWorldCoords, clampSplitRatio, resolveSplitOrientation, countLayerOutlineForms, normalizeWorldRot, worldAxisInfo } from './manual.js';
import { blockTextureInfo, blockForm, blockFormLabel, mcIconHTML, computeMaterials, computeSectionMaterials, formatStacks, cleanBlockId } from './materials.js';
import { stacks } from './exporters.js';

const $ = (id) => document.getElementById(id);

const PRESET_TO_ROT = { se: 0, sw: 1, nw: 2, ne: 3, top: 0 };

function escHtml(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export class ManualView {
  constructor({ onLayerChange = null, onBuiltChange = null, onWorldOriginChange = null, onLayerOutlinesChange = null, onFooterCollapseChange = null, onToast = null, getBuilt = () => new Set(), getSummary = () => null, onOpenSectionMaterials = null } = {}) {
    this.onLayerChange = onLayerChange;
    this.onBuiltChange = onBuiltChange;
    this.onWorldOriginChange = onWorldOriginChange;
    this.onLayerOutlinesChange = onLayerOutlinesChange;
    this.onFooterCollapseChange = onFooterCollapseChange;
    this.onToast = onToast;
    this.getBuilt = getBuilt;
    this.getSummary = getSummary;
    this.onOpenSectionMaterials = onOpenSectionMaterials;

    this.v = null;
    this.active = false;
    this.viewMode = 'split'; // 'split' | '2d' | '3d' | 'booklet'
    this.partMode = 'all';   // 'all' | 'phase' | 'isolate'
    this.partIndex = 1;      // 1-indexed part ID when partMode !== 'all'
    this.showContext = true;
    this.groupIdentical = true;
    this.showCounts = true;
    this.showTextures2D = true;
    this.showFormBorders2D = true;
    this.layerOutlines = true;
    this.footerCollapsed = false;
    this.splitRatio = 0.5;
    this.splitOrientPref = 'auto'; // 'auto' | 'horizontal' | 'vertical'
    this.splitDir = 'horizontal';
    this.partsCollapsed = null;    // null = auto (collapsed in compact width)
    this.optsInlineCollapsed = false;
    this.optsPopoverOpen = false;
    this.legendCollapsed = null;   // null = auto (collapsed in compact width)
    this.isCompactGuide = false;
    this.paletteScope = 'step'; // 'step' | 'section'
    this.paletteForm = 'all';   // 'all' | 'full' | 'slab' | 'stair' | 'wall_fence' | 'detail'
    this.highlightKey = null;
    this.highlightForm = null;
    this.cameraPreset = 'se';
    this.colorMode = 'material';
    this.belowMode = 'dim'; // 'dim' | 'solid' | 'hide'
    this.worldOrigin = { x: 0, y: 0, z: 0, rot: 0 };
    try {
      const savedBelow = localStorage.getItem('shape-layers:belowMode');
      if (savedBelow === 'dim' || savedBelow === 'solid' || savedBelow === 'hide') this.belowMode = savedBelow;
      const savedGlow = localStorage.getItem('shape-layers:layerGlow');
      if (savedGlow !== null) this.layerOutlines = savedGlow === '1';
      const savedTex2D = localStorage.getItem('shape-layers:tex2d');
      if (savedTex2D !== null) this.showTextures2D = savedTex2D === '1';
      const savedForm2D = localStorage.getItem('shape-layers:form2d');
      if (savedForm2D !== null) this.showFormBorders2D = savedForm2D === '1';
      const savedFooter = localStorage.getItem('shape-layers:footerCollapsed');
      if (savedFooter !== null) this.footerCollapsed = savedFooter === '1';
      const savedSplit = localStorage.getItem('shape-layers:splitRatio');
      if (savedSplit !== null) this.splitRatio = clampSplitRatio(parseFloat(savedSplit));
      const savedOrient = localStorage.getItem('shape-layers:splitOrient');
      if (savedOrient === 'auto' || savedOrient === 'horizontal' || savedOrient === 'vertical') this.splitOrientPref = savedOrient;
      const savedParts = localStorage.getItem('shape-layers:partsCollapsed');
      if (savedParts !== null) this.partsCollapsed = savedParts === '1';
      const savedOpts = localStorage.getItem('shape-layers:optsCollapsed');
      if (savedOpts !== null) this.optsInlineCollapsed = savedOpts === '1';
      const savedLegend = localStorage.getItem('shape-layers:legendCollapsed');
      if (savedLegend !== null) this.legendCollapsed = savedLegend === '1';
    } catch { /* ignore */ }

    this.partStats = [];
    this.sectionMats = [];
    this.wholeMats = null;
    this.stepPlan = { steps: [], totalActiveBlocks: 0, yMin: 0, yMax: 0 };
    this.stepIdx = 0;
    this.layer = 0;
    this.playTimer = 0;
    this.bookletObserver = null;

    this.layerView = new LayerView($('layer-canvas'), $('tooltip'), {
      onHoverCell: (cell) => {
        if (this.viewMode === 'split' && this.view3d) this.view3d.setHoverCell(cell);
      },
      onDoubleClickCell: (cell) => {
        if (this.view3d && (this.viewMode === 'split' || this.viewMode === '3d')) {
          this.view3d.focusOnCell(cell);
        }
      },
    });
    this.layerView.setShowTextures(this.showTextures2D);
    this.layerView.setShowFormBorders(this.showFormBorders2D);
    this.view3d = new Manual3DView($('manual-3d-canvas'), {
      onHoverCell: (hit, e) => this._on3DHover(hit, e),
      onWalkChange: (on) => this._syncWalkUI(on),
      onCompassHeading: (deg) => this._updateCompassUI(deg),
    });

    this._bindUI();
    this._applySplitRatio(this.splitRatio, false);
    this._applyFooterCollapsed(this.footerCollapsed, false);
    this._applyViewModeUI();
    this._syncResponsiveGuide();
  }

  get filter() {
    if (!this.v || this.partMode === 'all' || this.partStats.length <= 1) return null;
    return { mode: this.partMode, partIndex: this.partIndex, showContext: this.showContext };
  }

  get currentStep() {
    if (!this.stepPlan.steps.length) return null;
    if (this.stepIdx < 0 || this.stepIdx >= this.stepPlan.steps.length) return null;
    return this.stepPlan.steps[this.stepIdx];
  }

  get focusBox() {
    if (this.partMode === 'isolate' && this.partStats.length > 1) {
      return this.partStats.find((p) => p.partIndex === this.partIndex) || null;
    }
    return null;
  }

  get mode2D() { return this.layerView.mode; }
  get slice2D() { return this.layerView.slice; }

  _bindUI() {
    // 4 instruction modes
    document.querySelectorAll('#manual-modes button').forEach((b) => {
      b.onclick = () => this.setViewMode(b.dataset.mview);
    });

    // Part / phase mode selector
    document.querySelectorAll('#manual-part-mode button').forEach((b) => {
      b.onclick = () => this.setPartMode(b.dataset.pmode);
    });

    const ghostCtx = $('manual-ghost-ctx');
    if (ghostCtx) {
      ghostCtx.onchange = (e) => {
        this.showContext = e.target.checked;
        this._refreshVisuals();
      };
    }

    // 2D section mode (Top / Front / Side)
    document.querySelectorAll('#section-mode button').forEach((b) => {
      b.onclick = () => this.setSectionMode(b.dataset.mode);
    });
    $('slice-slider').addEventListener('input', (e) => this.setSlice(+e.target.value));
    $('slice-down').onclick = () => this.setSlice(this.layerView.slice[this.layerView.mode] - 1);
    $('slice-up').onclick = () => this.setSlice(this.layerView.slice[this.layerView.mode] + 1);

    // Camera angle presets (rotate both live 3D and booklet isometric views)
    document.querySelectorAll('#manual-angles button').forEach((b) => {
      b.onclick = () => this.setCameraPreset(b.dataset.angle);
    });

    // 3D below-layer visibility toggle (Dim below / Solid / Layer only)
    document.querySelectorAll('#manual-3d-below button').forEach((b) => {
      b.classList.toggle('active', b.dataset.below === this.belowMode);
      b.onclick = () => this.setBelowMode(b.dataset.below);
    });
    const glowBtn = $('manual-glow-btn');
    if (glowBtn) {
      glowBtn.onclick = () => this.setLayerOutlines(!this.layerOutlines);
    }
    document.querySelectorAll('#manual-3d-glow-legend button[data-form]').forEach((b) => {
      b.onclick = () => this.toggleHighlightForm(b.dataset.form);
    });
    document.querySelectorAll('#manual-3d-compass button[data-dir]').forEach((b) => {
      b.onclick = () => this.setCardinalView(b.dataset.dir);
    });
    this._syncGlowUI();

    // Minecraft F3 World Origin popover
    const f3Btn = $('manual-f3-btn');
    const f3Pop = $('manual-f3-pop');
    if (f3Btn && f3Pop) {
      f3Btn.onclick = (e) => {
        e.stopPropagation();
        f3Pop.hidden = !f3Pop.hidden;
      };
      f3Pop.addEventListener('click', (e) => e.stopPropagation());
      document.addEventListener('click', () => { f3Pop.hidden = true; });
      const readF3 = () => {
        const parse = (id) => {
          const val = parseInt($(id)?.value, 10);
          return Number.isFinite(val) ? val : 0;
        };
        this.setWorldOrigin({ x: parse('f3-x'), y: parse('f3-y'), z: parse('f3-z'), rot: this.worldOrigin.rot || 0 });
      };
      ['f3-x', 'f3-y', 'f3-z'].forEach((id) => {
        const el = $(id);
        if (el) el.addEventListener('input', readF3);
      });
      document.querySelectorAll('#f3-rot button[data-rot]').forEach((b) => {
        b.onclick = () => {
          const rot = normalizeWorldRot(parseInt(b.dataset.rot, 10));
          this.setWorldOrigin({ ...this.worldOrigin, rot });
          const info = worldAxisInfo(rot);
          if (this.onToast) this.onToast(`Compass aligned: blueprint top → ${info.topLabel}`, { duration: 2400 });
        };
      });
      const resetBtn = $('manual-f3-reset');
      if (resetBtn) resetBtn.onclick = () => this.setWorldOrigin({ x: 0, y: 0, z: 0, rot: 0 });
    }

    // Toggles
    $('manual-group-chk').onchange = (e) => {
      this.groupIdentical = e.target.checked;
      this._rebuildSteps(this.layer);
      this._refreshAll();
    };
    $('manual-counts-chk').onchange = (e) => {
      this.showCounts = e.target.checked;
      this.layerView.setShowCounts(this.showCounts);
      if (this.viewMode === 'booklet') this._renderBooklet();
    };
    const tex2dChk = $('manual-tex2d-chk');
    if (tex2dChk) {
      tex2dChk.checked = this.showTextures2D;
      tex2dChk.onchange = (e) => {
        this.showTextures2D = e.target.checked;
        this.layerView.setShowTextures(this.showTextures2D);
        try { localStorage.setItem('shape-layers:tex2d', this.showTextures2D ? '1' : '0'); } catch { /* ignore */ }
      };
    }
    const form2dChk = $('manual-form2d-chk');
    if (form2dChk) {
      form2dChk.checked = this.showFormBorders2D;
      form2dChk.onchange = (e) => {
        this.showFormBorders2D = e.target.checked;
        this.layerView.setShowFormBorders(this.showFormBorders2D);
        try { localStorage.setItem('shape-layers:form2d', this.showFormBorders2D ? '1' : '0'); } catch { /* ignore */ }
      };
    }
    $('manual-fit-btn').onclick = () => this.fitViews();
    $('manual-print-btn').onclick = () => this.printManual();

    // Resizable Split-Pane Divider (drag left/right or top/bottom, double-click resets 50/50)
    const splitter = $('manual-splitter');
    const body = $('manual-body');
    if (splitter && body) {
      let dragging = false;
      splitter.addEventListener('pointerdown', (e) => {
        if (e.button !== 0 || this.viewMode !== 'split') return;
        e.preventDefault();
        dragging = true;
        splitter.classList.add('dragging');
        splitter.setPointerCapture(e.pointerId);
      });
      splitter.addEventListener('pointermove', (e) => {
        if (!dragging) return;
        const rect = body.getBoundingClientRect();
        const vert = this.splitDir === 'vertical';
        const span = vert ? rect.height : rect.width;
        if (!span) return;
        const pos = vert ? (e.clientY - rect.top) : (e.clientX - rect.left);
        const ratio = clampSplitRatio(pos / span);
        this._applySplitRatio(ratio, false);
        this.layerView.resize();
        this.view3d.resize();
      });
      const endDrag = () => {
        if (!dragging) return;
        dragging = false;
        splitter.classList.remove('dragging');
        this._applySplitRatio(this.splitRatio, true);
        this.layerView.resize();
        this.view3d.resize();
      };
      splitter.addEventListener('pointerup', endDrag);
      splitter.addEventListener('pointercancel', endDrag);
      splitter.addEventListener('dblclick', () => {
        this._applySplitRatio(0.5, true);
        requestAnimationFrame(() => { this.layerView.resize(); this.view3d.resize(); });
      });
    }

    // Split orientation toggle (Side-by-Side ⬌ vs Top-Bottom ⬍)
    const orientBtn = $('manual-split-orient');
    if (orientBtn) {
      orientBtn.onclick = () => {
        this.splitOrientPref = this.splitDir === 'vertical' ? 'horizontal' : 'vertical';
        try { localStorage.setItem('shape-layers:splitOrient', this.splitOrientPref); } catch { /* ignore */ }
        this._syncSplitOrientation(true);
      };
    }

    // Collapsible Architectural Parts bar toggle
    const partsToggle = $('manual-parts-toggle');
    if (partsToggle) {
      partsToggle.onclick = () => {
        const nextCollapsed = !this._isPartsBarCollapsed();
        this.partsCollapsed = nextCollapsed;
        try { localStorage.setItem('shape-layers:partsCollapsed', nextCollapsed ? '1' : '0'); } catch { /* ignore */ }
        this._renderPartsBar();
        this._resizeActiveCanvases();
      };
    }

    // Collapsible Guide Options tray (inline collapse on wide screens, popover tray on compact screens)
    const optsToggle = $('manual-opts-toggle');
    const optsTray = $('manual-opts-tray');
    if (optsToggle && optsTray) {
      optsToggle.onclick = (e) => {
        e.stopPropagation();
        if (this.isCompactGuide) {
          this.optsPopoverOpen = !this.optsPopoverOpen;
          this._syncOptionsTrayUI();
        } else {
          this.optsInlineCollapsed = !this.optsInlineCollapsed;
          try { localStorage.setItem('shape-layers:optsCollapsed', this.optsInlineCollapsed ? '1' : '0'); } catch { /* ignore */ }
          this._syncOptionsTrayUI();
        }
      };
      optsTray.addEventListener('click', (e) => e.stopPropagation());
      document.addEventListener('click', () => {
        if (this.optsPopoverOpen) {
          this.optsPopoverOpen = false;
          this._syncOptionsTrayUI();
        }
      });
    }

    // Collapsible 2D Blueprint Legend
    const legendToggle = $('manual-legend-toggle');
    if (legendToggle) {
      legendToggle.onclick = () => {
        const nextCollapsed = !this._isLegendCollapsed();
        this.legendCollapsed = nextCollapsed;
        try { localStorage.setItem('shape-layers:legendCollapsed', nextCollapsed ? '1' : '0'); } catch { /* ignore */ }
        this._syncLegendUI();
      };
    }

    // Container-aware responsive observer for the Building Guide
    const wrap = $('layer-wrap');
    if (wrap && typeof ResizeObserver !== 'undefined') {
      new ResizeObserver(() => this._syncResponsiveGuide()).observe(wrap);
    }

    // First-Person Walkthrough controls inside 3D pane
    const walkBtn = $('manual-walk-btn');
    if (walkBtn) walkBtn.onclick = () => this.toggleWalk();
    const walkExit = $('manual-walk-exit');
    if (walkExit) walkExit.onclick = () => this.exitWalk();
    const walkReset = $('manual-walk-reset');
    if (walkReset) walkReset.onclick = () => this.view3d.resetWalkSpawn();

    // Step navigation & timelapse play
    $('manual-prev').onclick = () => this.stepBy(-1);
    $('manual-next').onclick = () => this.stepBy(1);
    $('manual-play').onclick = () => this.togglePlay();
    $('manual-step-built').onclick = () => this.toggleCurrentStepBuilt();

    // Collapsible bottom block-chip drawer
    const footerToggle = $('manual-footer-toggle');
    if (footerToggle) {
      footerToggle.onclick = () => this._applyFooterCollapsed(!this.footerCollapsed, true);
    }

    // Palette scope toggle (This Layer vs Entire Section across all layers)
    document.querySelectorAll('#manual-pal-scope button').forEach((b) => {
      b.onclick = () => this.setPaletteScope(b.dataset.pscope);
    });
    const shulkerBtn = $('manual-open-shulkers');
    if (shulkerBtn) {
      shulkerBtn.onclick = () => {
        if (!this.onOpenSectionMaterials) return;
        const activePart = (this.partMode !== 'all' && this.partStats.length > 1) ? this.partIndex : null;
        this.onOpenSectionMaterials(activePart, 'packer');
      };
    }
  }

  get isWalking() { return this.view3d.isWalking; }

  closePopovers() {
    const f3Pop = $('manual-f3-pop');
    if (f3Pop) f3Pop.hidden = true;
    if (this.optsPopoverOpen) {
      this.optsPopoverOpen = false;
      this._syncOptionsTrayUI();
    }
  }

  _resizeActiveCanvases() {
    requestAnimationFrame(() => {
      if (this.active && (this.viewMode === 'split' || this.viewMode === '2d')) this.layerView.resize();
      if (this.active && (this.viewMode === 'split' || this.viewMode === '3d')) this.view3d.resize();
    });
  }

  _guideWidth() {
    const wrap = $('layer-wrap');
    return (wrap && wrap.clientWidth) || window.innerWidth || 960;
  }

  _isPartsBarCollapsed() {
    if (this.partsCollapsed !== null) return this.partsCollapsed;
    return this._guideWidth() < 1120;
  }

  _isLegendCollapsed() {
    if (this.legendCollapsed !== null) return this.legendCollapsed;
    return this._guideWidth() < 1120;
  }

  _syncOptionsTrayUI() {
    const topbar = document.querySelector('#layer-wrap .manual-topbar');
    const toggle = $('manual-opts-toggle');
    if (!topbar || !toggle) return;
    if (this.isCompactGuide) {
      topbar.classList.remove('opts-collapsed');
      topbar.classList.toggle('opts-open', this.optsPopoverOpen);
      toggle.classList.toggle('active', this.optsPopoverOpen);
      toggle.textContent = this.optsPopoverOpen ? '⚙ Options ▴' : '⚙ Options ▾';
      toggle.title = 'Open / close camera angles, F3 origin, runs & print options';
    } else {
      topbar.classList.remove('opts-open');
      this.optsPopoverOpen = false;
      topbar.classList.toggle('opts-collapsed', this.optsInlineCollapsed);
      toggle.classList.toggle('active', !this.optsInlineCollapsed);
      toggle.textContent = this.optsInlineCollapsed ? '⚙ ▸' : '⚙ ▾';
      toggle.title = this.optsInlineCollapsed ? 'Expand camera angles & guide tools' : 'Collapse camera angles & guide tools';
    }
  }

  _syncLegendUI() {
    const wrap = $('manual-legend-wrap');
    const btn = $('manual-legend-toggle');
    if (!wrap) return;
    const collapsed = this._isLegendCollapsed();
    wrap.classList.toggle('collapsed', collapsed);
    if (btn) {
      btn.title = collapsed ? 'Show 2D blueprint symbol legend' : 'Hide 2D blueprint symbol legend';
    }
  }

  _syncSplitOrientation(triggerResize = false) {
    const body = $('manual-body');
    const splitter = $('manual-splitter');
    const btn = $('manual-split-orient');
    const dir = resolveSplitOrientation(this.splitOrientPref, this._guideWidth(), 700);
    const changed = dir !== this.splitDir;
    this.splitDir = dir;
    if (body) body.dataset.splitDir = dir;
    if (splitter) splitter.setAttribute('aria-orientation', dir === 'vertical' ? 'horizontal' : 'vertical');
    if (btn) {
      btn.hidden = this.viewMode !== 'split';
      btn.textContent = dir === 'vertical' ? '⬍' : '⬌';
      btn.title = dir === 'vertical'
        ? 'Split layout: Top-Bottom (click to switch Side-by-Side)'
        : 'Split layout: Side-by-Side (click to switch Top-Bottom)';
    }
    this._applySplitRatio(this.splitRatio, false);
    if (triggerResize || changed) this._resizeActiveCanvases();
  }

  _syncResponsiveGuide() {
    const wrap = $('layer-wrap');
    const w = this._guideWidth();
    const compact = w < 1180;
    this.isCompactGuide = compact;
    if (wrap) wrap.classList.toggle('manual-compact', compact);
    this._syncOptionsTrayUI();
    this._syncLegendUI();
    this._syncSplitOrientation(false);
    this._renderPartsBar();
    if (this.active) this._resizeActiveCanvases();
  }

  toggleWalk() {
    if (!this.v) return;
    if (this.viewMode !== 'split' && this.viewMode !== '3d') {
      this.setViewMode('3d');
    }
    this.stopPlay();
    this.view3d.toggleWalk();
  }

  exitWalk() {
    this.view3d.exitWalk();
  }

  _syncWalkUI(on) {
    const btn = $('manual-walk-btn');
    if (btn) {
      btn.classList.toggle('active', !!on);
      btn.textContent = on ? '✕ Exit Walk' : '🚶 Walk';
    }
    const hud = $('manual-walk-hud');
    if (hud) hud.hidden = !on;
    const hint = $('manual-3d-hint');
    if (hint) hint.hidden = !!on;
    this._syncGlowUI();
    if (this.onFooterCollapseChange) this.onFooterCollapseChange(this.footerCollapsed);
  }

  _syncGlowUI() {
    const btn = $('manual-glow-btn');
    if (btn) {
      btn.classList.toggle('active', this.layerOutlines);
      btn.setAttribute('aria-pressed', this.layerOutlines ? 'true' : 'false');
    }
    const leg = $('manual-3d-glow-legend');
    if (leg) {
      leg.hidden = (!this.layerOutlines && !this.highlightForm) || this.view3d.isWalking;
      leg.querySelectorAll('button[data-form]').forEach((b) => {
        const active = this.highlightForm === b.dataset.form;
        b.classList.toggle('active', active);
        b.setAttribute('aria-pressed', active ? 'true' : 'false');
      });
    }
  }

  _updateCompassUI(deg) {
    const el = $('manual-3d-compass');
    if (!el) return;
    el.style.setProperty('--compass-deg', `${deg}deg`);
  }

  _updateGlowLegendCounts(yStart, yEnd) {
    const leg = $('manual-3d-glow-legend');
    if (!leg) return;
    const counts = this.v
      ? countLayerOutlineForms(this.v, yStart, yEnd, this.filter)
      : { block: 0, slab: 0, stair: 0, wall: 0, detail: 0, total: 0 };
    leg.querySelectorAll('button[data-form]').forEach((b) => {
      const form = b.dataset.form;
      const n = counts[form] || 0;
      const cntEl = b.querySelector('.gl-cnt');
      if (cntEl) cntEl.textContent = n;
      b.classList.toggle('empty', n === 0);
      b.classList.toggle('active', this.highlightForm === form);
      b.setAttribute('aria-pressed', this.highlightForm === form ? 'true' : 'false');
    });
  }

  setLayerOutlines(on, { silent = false } = {}) {
    this.layerOutlines = !!on;
    this._syncGlowUI();
    try { localStorage.setItem('shape-layers:layerGlow', this.layerOutlines ? '1' : '0'); } catch { /* ignore */ }
    this._sync3DStep();
    if (!silent && this.onLayerOutlinesChange) this.onLayerOutlinesChange(this.layerOutlines);
  }

  _applySplitRatio(ratio, persist = false) {
    this.splitRatio = clampSplitRatio(ratio);
    const body = $('manual-body');
    if (body) {
      const pct = (this.splitRatio * 100).toFixed(2) + '%';
      body.style.setProperty('--split-left', pct);
      body.style.setProperty('--split-top', pct);
    }
    if (persist) {
      try { localStorage.setItem('shape-layers:splitRatio', String(this.splitRatio)); } catch { /* ignore */ }
    }
  }

  _applyFooterCollapsed(collapsed, persist = false) {
    this.footerCollapsed = !!collapsed;
    const footer = $('manual-footer');
    if (footer) footer.classList.toggle('collapsed', this.footerCollapsed);
    this._updateFooterToggleLabel();
    if (persist) {
      try { localStorage.setItem('shape-layers:footerCollapsed', this.footerCollapsed ? '1' : '0'); } catch { /* ignore */ }
    }
    if (this.onFooterCollapseChange) this.onFooterCollapseChange(this.footerCollapsed);
    this._resizeActiveCanvases();
  }

  _updateFooterToggleLabel() {
    const btn = $('manual-footer-toggle');
    if (!btn) return;
    const st = this.currentStep;
    const n = st && st.palette ? st.palette.length : 0;
    btn.textContent = this.footerCollapsed ? (n ? `▸ Blocks (${n})` : '▸ Blocks') : '▾ Blocks';
    btn.title = this.footerCollapsed ? 'Expand block chips & section palette drawer' : 'Collapse block chips for more canvas space';
  }

  fitViews() {
    this.layerView.fit(this.focusBox);
    if (this.view3d.isWalking) this.view3d.resetWalkSpawn();
    else this.view3d.setCameraPreset(this.cameraPreset, this.focusBox, { preserveView: false });
  }

  cyclePart(delta) {
    if (!this.partStats || this.partStats.length <= 1) return;
    const list = this.partStats;
    if (this.partMode === 'all') {
      const target = delta > 0 ? list[0] : list[list.length - 1];
      this.selectPart(target.partIndex, { mode: 'phase' });
      return;
    }
    const idx = list.findIndex((p) => p.partIndex === this.partIndex);
    const next = ((idx < 0 ? 0 : idx) + delta + list.length) % list.length;
    this.selectPart(list[next].partIndex);
  }

  toggleGhostContext() {
    if (this.partMode === 'isolate' && this.partStats.length > 1) {
      this.showContext = !this.showContext;
      const chk = $('manual-ghost-ctx');
      if (chk) chk.checked = this.showContext;
      this._refreshVisuals();
      return;
    }
    const next = !this.layerView.ghost;
    this.setGhost(next);
    const lg = $('layer-ghost');
    if (lg) lg.checked = next;
  }

  setBelowMode(mode) {
    if (mode !== 'dim' && mode !== 'solid' && mode !== 'hide') return;
    this.belowMode = mode;
    document.querySelectorAll('#manual-3d-below button').forEach((b) => b.classList.toggle('active', b.dataset.below === mode));
    try { localStorage.setItem('shape-layers:belowMode', mode); } catch { /* ignore */ }
    this._sync3DStep();
  }

  setWorldOrigin(origin, { silent = false } = {}) {
    const next = {
      x: origin && Number.isFinite(origin.x) ? Math.trunc(origin.x) : 0,
      y: origin && Number.isFinite(origin.y) ? Math.trunc(origin.y) : 0,
      z: origin && Number.isFinite(origin.z) ? Math.trunc(origin.z) : 0,
      rot: normalizeWorldRot(origin && origin.rot),
    };
    this.worldOrigin = next;
    const hasCoords = next.x !== 0 || next.y !== 0 || next.z !== 0;
    const isOffset = hasCoords || next.rot !== 0;
    const info = worldAxisInfo(next.rot);
    const fx = $('f3-x'), fy = $('f3-y'), fz = $('f3-z');
    if (fx && document.activeElement !== fx) fx.value = String(next.x);
    if (fy && document.activeElement !== fy) fy.value = String(next.y);
    if (fz && document.activeElement !== fz) fz.value = String(next.z);
    document.querySelectorAll('#f3-rot button[data-rot]').forEach((b) => {
      const act = parseInt(b.dataset.rot, 10) === next.rot;
      b.classList.toggle('active', act);
      b.setAttribute('aria-pressed', act ? 'true' : 'false');
    });
    const rotHint = $('f3-rot-hint');
    if (rotHint) {
      rotHint.textContent = next.rot === 0
        ? `${info.header} (default −Z = North)`
        : `${info.header} (top → ${info.topLabel})`;
    }
    const btn = $('manual-f3-btn');
    if (btn) {
      btn.classList.toggle('active', isOffset);
      if (hasCoords && next.rot !== 0) btn.textContent = `🧭 F3 ${next.x},${next.y},${next.z} · ${info.topDir}`;
      else if (hasCoords) btn.textContent = `🧭 F3 ${next.x},${next.y},${next.z}`;
      else if (next.rot !== 0) btn.textContent = `🧭 F3 · ${info.topDir}`;
      else btn.textContent = '🧭 F3';
    }
    this.layerView.setWorldOrigin(next);
    this.view3d.setWorldRot(next.rot);
    this._sync3DStep();
    this._renderFooter();
    if (!silent && this.onWorldOriginChange) this.onWorldOriginChange(next);
  }

  clearMeasure() {
    this.layerView.clearMeasure();
  }

  setPaletteScope(scope) {
    if (scope !== 'step' && scope !== 'section') return;
    this.paletteScope = scope;
    this._renderFooter();
  }

  _on3DHover(hit, e) {
    const tip = $('manual-3d-tip');
    if (!hit || !e) {
      if (tip) tip.hidden = true;
      if (this.viewMode === 'split') this.layerView.setHoverCell(null);
      return;
    }
    if (tip) {
      const r = $('manual-3d-pane').getBoundingClientRect();
      const wc = formatWorldCoords(hit.x, hit.y, hit.z, this.worldOrigin);
      tip.textContent = `${hit.label}  ·  ${wc.text}` + (hit.partName ? `  [${hit.partName}]` : '');
      tip.hidden = false;
      tip.style.left = Math.min(r.width - 180, Math.max(8, e.clientX - r.left + 14)) + 'px';
      tip.style.top = Math.min(r.height - 32, Math.max(8, e.clientY - r.top + 14)) + 'px';
    }
    if (this.viewMode === 'split') {
      this.layerView.setHoverCell({ x: hit.x, y: hit.y, z: hit.z });
    }
  }

  setActive(on) {
    this.active = on;
    if (!on) {
      this.stopPlay();
      this.exitWalk();
      this.closePopovers();
      this.view3d.stop();
      return;
    }
    this._sync3DLoop();
    requestAnimationFrame(() => {
      this._syncResponsiveGuide();
      this.layerView.resize();
      this.view3d.resize();
      if (this.viewMode === 'booklet') this._renderBooklet();
    });
  }

  _sync3DLoop() {
    if (this.active && (this.viewMode === 'split' || this.viewMode === '3d')) {
      this.view3d.start();
    } else {
      this.exitWalk();
      this.view3d.stop();
    }
  }

  applyTheme(light) {
    this.view3d.applyTheme(light);
    this.layerView.draw();
    if (this.active && this.viewMode === 'booklet') this._renderBooklet();
  }

  setColorMode(m) {
    this.colorMode = m;
    this._sync3DStep();
  }

  setGhost(on) {
    this.layerView.ghost = on;
    this.layerView.draw();
  }

  setVoxels(v, refit = true) {
    this.stopPlay();
    this.v = v;
    this.highlightKey = null;
    this.highlightForm = null;
    if (!v) {
      this.partStats = [];
      this.sectionMats = [];
      this.wholeMats = null;
      this.stepPlan = { steps: [], totalActiveBlocks: 0, yMin: 0, yMax: 0 };
      this.stepIdx = 0;
      this.view3d.setVoxels(null);
      this._updateGlowLegendCounts(0, -1);
      this._renderPartsBar();
      this._renderFooter();
      if ($('manual-booklet')) $('manual-booklet').innerHTML = '';
      return;
    }
    this.partStats = computePartStats(v);
    this.sectionMats = computeSectionMaterials(v);
    const sum = this.getSummary();
    this.wholeMats = sum ? computeMaterials(sum) : (this.sectionMats.length === 1 ? this.sectionMats[0].materials : null);
    if (this.partIndex > this.partStats.length || !this.partStats.some((p) => p.partIndex === this.partIndex)) {
      this.partIndex = this.partStats.length ? this.partStats[0].partIndex : 1;
    }
    if (this.partStats.length <= 1 && this.partMode !== 'all') this.partMode = 'all';

    this.layer = Math.max(0, Math.min(v.H - 1, this.layer));
    this.layerView.setVoxels(v);
    this.view3d.setVoxels(v, refit);
    this._rebuildSteps(this.layer);
    this._renderPartsBar();
    this._refreshAll(refit);
    this.updateSliceUI();
  }

  setLayer(y, { silent = false } = {}) {
    if (!this.v) return;
    this.layer = Math.max(0, Math.min(this.v.H - 1, y));
    this.stepIdx = findStepAtLayer(this.stepPlan.steps, this.layer);
    this._refreshVisuals();
    this._renderFooter();
    if (!silent && this.onLayerChange) this.onLayerChange(this.layer);
  }

  setStepIndex(idx) {
    const steps = this.stepPlan.steps;
    if (!steps.length) return;
    this.stepIdx = Math.max(0, Math.min(steps.length - 1, idx));
    const st = steps[this.stepIdx];
    this.layer = st.yStart;
    this.highlightKey = null;
    this._refreshVisuals();
    this._renderFooter();
    if (this.onLayerChange) this.onLayerChange(this.layer);
  }

  stepBy(delta) {
    const steps = this.stepPlan.steps;
    if (!steps.length) return;
    const nextIdx = findAdjacentStepIndex(steps, this.layer, delta);
    if (nextIdx >= 0) this.setStepIndex(nextIdx);
  }

  setViewMode(m) {
    if (this.viewMode === m) return;
    this.stopPlay();
    this.viewMode = m;
    if (m === 'split' && this.layerView.mode !== 'top') this.setSectionMode('top');
    this._applyViewModeUI();
    this._sync3DLoop();
    if (this.onFooterCollapseChange) this.onFooterCollapseChange(this.footerCollapsed);
    requestAnimationFrame(() => {
      if (m === 'split' || m === '2d') {
        this.layerView.resize();
        if (this.layerView.needsFit) this.layerView.fit(this.focusBox);
      }
      if (m === 'split' || m === '3d') {
        this.view3d.resize();
        if (!this.view3d.hasFramed) this.view3d.setCameraPreset(this.cameraPreset, this.focusBox, { preserveView: false });
      }
      if (m === 'booklet') this._renderBooklet();
    });
  }

  _applyViewModeUI() {
    document.querySelectorAll('#manual-modes button').forEach((b) => b.classList.toggle('active', b.dataset.mview === this.viewMode));
    const body = $('manual-body');
    if (body) body.dataset.layout = this.viewMode;
    $('manual-2d-pane').hidden = !(this.viewMode === 'split' || this.viewMode === '2d');
    const splitter = $('manual-splitter');
    if (splitter) splitter.hidden = this.viewMode !== 'split';
    const orientBtn = $('manual-split-orient');
    if (orientBtn) orientBtn.hidden = this.viewMode !== 'split';
    $('manual-3d-pane').hidden = !(this.viewMode === 'split' || this.viewMode === '3d');
    $('manual-booklet').hidden = this.viewMode !== 'booklet';
    $('manual-footer').hidden = this.viewMode === 'booklet';
    // Show 2D front/side section switcher in 2D mode; keep Split clean and focused on Top Blueprint
    const secBar = $('section-bar');
    if (secBar) secBar.hidden = this.viewMode !== '2d';
    const angles = $('manual-angles');
    if (angles) angles.hidden = this.viewMode === '2d';
  }

  setPartMode(mode) {
    this.stopPlay();
    this.partMode = mode;
    if (mode !== 'all' && this.partStats.length && !this.partStats.some((p) => p.partIndex === this.partIndex)) {
      this.partIndex = this.partStats[0].partIndex;
    }
    this.highlightKey = null;
    this._rebuildSteps(this.layer);
    this._renderPartsBar();
    this._refreshAll(false);
  }

  selectPart(partIndex, { mode = null } = {}) {
    this.stopPlay();
    this.partIndex = partIndex;
    if (mode === 'all' || mode === 'phase' || mode === 'isolate') {
      this.partMode = mode;
    } else if (this.partMode === 'all') {
      this.partMode = 'phase';
    }
    this.highlightKey = null;
    this._rebuildSteps(this.layer);
    this._renderPartsBar();
    this._refreshAll(false);
  }

  setCameraPreset(preset) {
    this.cameraPreset = preset;
    document.querySelectorAll('#manual-angles button').forEach((b) => b.classList.toggle('active', b.dataset.angle === preset));
    this.view3d.setCameraPreset(preset, this.focusBox, { preserveView: true });
    if (this.viewMode === 'booklet') this._renderBooklet();
  }

  setCardinalView(dir) {
    this.cameraPreset = dir;
    document.querySelectorAll('#manual-angles button').forEach((b) => b.classList.toggle('active', b.dataset.angle === dir));
    this.view3d.setCardinalView(dir);
  }

  setSectionMode(mode) {
    this.layerView.setMode(mode);
    document.querySelectorAll('#section-mode button').forEach((b) => b.classList.toggle('active', b.dataset.mode === mode));
    this.updateSliceUI();
  }

  updateSliceUI() {
    const mode = this.layerView.mode;
    $('slice-wrap').hidden = mode === 'top';
    if (mode === 'top' || !this.v) return;
    const { N } = viewDims(this.v, mode);
    const k = this.layerView.slice[mode];
    $('slice-slider').max = N - 1;
    $('slice-slider').value = k;
    $('slice-label').textContent = mode === 'front' ? 'Slice z' : 'Slice x';
    $('slice-out').textContent = `${k} / ${N - 1}`;
  }

  setSlice(k) {
    this.layerView.setSlice(k);
    this.updateSliceUI();
  }

  toggleHighlight(key) {
    this.highlightKey = this.highlightKey === key ? null : key;
    this._refreshVisuals();
    this._renderFooter();
  }

  toggleHighlightForm(form) {
    this.highlightForm = this.highlightForm === form ? null : form;
    this._syncGlowUI();
    this._refreshVisuals();
  }

  clearHighlight() {
    if (!this.highlightKey && !this.highlightForm) return false;
    this.highlightKey = null;
    this.highlightForm = null;
    this._syncGlowUI();
    this._refreshVisuals();
    this._renderFooter();
    return true;
  }

  toggleCurrentStepBuilt() {
    const st = this.currentStep;
    if (!st) return;
    const built = this.getBuilt();
    const prevSnapshot = [];
    for (let y = st.yStart; y <= st.yEnd; y++) prevSnapshot.push([y, built.has(y)]);
    const allBuilt = this._isStepBuilt(st, built);
    for (let y = st.yStart; y <= st.yEnd; y++) {
      if (allBuilt) built.delete(y); else built.add(y);
    }
    this._renderFooter();
    this._renderPartsBar();
    if (this.onBuiltChange) this.onBuiltChange();
    if (this.onToast) {
      const span = st.count > 1 ? `Layers ${st.yStart + 1}–${st.yEnd + 1}` : `Layer ${st.yStart + 1}`;
      this.onToast(
        allBuilt ? `Unmarked ${span}` : `✓ Marked ${span} built`,
        {
          actionLabel: 'Undo',
          onAction: () => {
            const b = this.getBuilt();
            for (const [y, had] of prevSnapshot) {
              if (had) b.add(y); else b.delete(y);
            }
            this._renderFooter();
            this._renderPartsBar();
            if (this.onBuiltChange) this.onBuiltChange();
          },
        },
      );
    }
  }

  _isStepBuilt(st, built = this.getBuilt()) {
    for (let y = st.yStart; y <= st.yEnd; y++) if (!built.has(y)) return false;
    return true;
  }

  syncBuiltUI() {
    this._renderFooter();
    this._renderPartsBar();
    if (this.viewMode === 'booklet') {
      const built = this.getBuilt();
      document.querySelectorAll('#manual-booklet .step-card').forEach((card) => {
        const y0 = +card.dataset.y0, y1 = +card.dataset.y1;
        let done = true;
        for (let y = y0; y <= y1; y++) if (!built.has(y)) { done = false; break; }
        card.classList.toggle('done', done);
        const chk = card.querySelector('.sc-built');
        if (chk) chk.checked = done;
      });
    }
  }

  togglePlay() {
    if (this.playTimer) { this.stopPlay(); return; }
    const steps = this.stepPlan.steps;
    if (!steps.length) return;
    if (this.stepIdx < 0) {
      const next = findAdjacentStepIndex(steps, this.layer, 1);
      this.setStepIndex(next >= 0 ? next : 0);
    } else if (this.stepIdx >= steps.length - 1) {
      this.setStepIndex(0);
    }
    const btn = $('manual-play');
    if (btn) { btn.textContent = '⏸ Pause'; btn.classList.add('active'); }
    this.playTimer = setInterval(() => {
      if (this.stepIdx < 0 || this.stepIdx >= this.stepPlan.steps.length - 1) { this.stopPlay(); return; }
      this.setStepIndex(this.stepIdx + 1);
    }, 700);
  }

  stopPlay() {
    if (this.playTimer) { clearInterval(this.playTimer); this.playTimer = 0; }
    const btn = $('manual-play');
    if (btn) { btn.textContent = '▶ Play'; btn.classList.remove('active'); }
  }

  _rebuildSteps(preferY = this.layer) {
    if (!this.v) return;
    this.stepPlan = buildManualSteps(this.v, { filter: this.filter, groupIdentical: this.groupIdentical });
    this.stepIdx = findStepAtLayer(this.stepPlan.steps, preferY);
  }

  _refreshAll(refit = false) {
    this._refreshVisuals();
    if (refit) {
      this.layerView.fit(this.focusBox);
      this.view3d.setCameraPreset(this.cameraPreset, this.focusBox, { preserveView: false });
    }
    this._renderFooter();
    if (this.viewMode === 'booklet') this._renderBooklet();
  }

  _refreshVisuals() {
    if (!this.v) return;
    this.layerView.setFilter(this.filter);
    this.layerView.setHighlightKey(this.highlightKey);
    this.layerView.setHighlightForm(this.highlightForm);
    this.layerView.setShowCounts(this.showCounts);
    this.layerView.setLayer(this.layer);
    this._sync3DStep();
  }

  _sync3DStep() {
    if (!this.v) return;
    const st = this.currentStep;
    const yStart = st ? st.yStart : this.layer;
    const yEnd = st ? st.yEnd : this.layer;
    this.view3d.setStep({
      yStart,
      yEnd,
      belowMode: this.belowMode,
      layerOutlines: this.layerOutlines,
      filter: this.filter,
      highlightKey: this.highlightKey,
      highlightForm: this.highlightForm,
      colorMode: this.colorMode,
      focusBox: this.focusBox,
    });
    this._updateGlowLegendCounts(yStart, yEnd);
    const badge = $('manual-3d-badge');
    if (badge) {
      const partTxt = this.partMode !== 'all' && this.partStats.length > 1
        ? ` · ${(this.partStats.find((p) => p.partIndex === this.partIndex) || {}).name || ''}`
        : '';
      const oy = this.worldOrigin.y;
      if (st) {
        const yRangeTxt = oy !== 0
          ? (st.count > 1 ? ` · Y=${st.yStart + oy}–${st.yEnd + oy}` : ` · Y=${st.yStart + oy}`)
          : '';
        badge.textContent = (st.count > 1 ? `Layers ${st.yStart + 1}–${st.yEnd + 1} (×${st.count})` : `Layer ${st.yStart + 1}`) + yRangeTxt + partTxt;
      } else {
        const yTxt = oy !== 0 ? ` · Y=${this.layer + oy}` : '';
        badge.textContent = `Layer ${this.layer + 1}${yTxt}${partTxt} (no blocks here)`;
      }
    }
  }

  _activeSectionMat() {
    if (this.partMode !== 'all' && this.sectionMats.length > 1) {
      return this.sectionMats.find((s) => s.partIndex === this.partIndex) || null;
    }
    return null;
  }

  _renderPartsBar() {
    const bar = $('manual-parts-bar');
    const toggle = $('manual-parts-toggle');
    if (!bar) return;
    const multi = this.partStats.length > 1;
    const collapsed = this._isPartsBarCollapsed();
    if (toggle) {
      toggle.hidden = !multi;
      if (multi) {
        const activePart = this.partMode !== 'all'
          ? this.partStats.find((p) => p.partIndex === this.partIndex)
          : null;
        const arrow = collapsed ? '▸' : '▾';
        toggle.textContent = activePart
          ? `🧱 ${activePart.name} ${arrow}`
          : `🧱 Parts (${this.partStats.length}) ${arrow}`;
        toggle.classList.toggle('active', !!activePart || !collapsed);
        toggle.title = collapsed
          ? 'Expand architectural parts & build phases bar'
          : 'Collapse architectural parts bar for more canvas space';
      }
    }
    bar.hidden = !multi || collapsed;
    if (!multi) return;

    document.querySelectorAll('#manual-part-mode button').forEach((b) => b.classList.toggle('active', b.dataset.pmode === this.partMode));
    const ghostWrap = $('manual-ghost-wrap');
    if (ghostWrap) ghostWrap.hidden = this.partMode !== 'isolate';
    const ghostChk = $('manual-ghost-ctx');
    if (ghostChk) ghostChk.checked = this.showContext;

    const chips = $('manual-part-chips');
    chips.innerHTML = '';
    const built = this.getBuilt();
    const secByPart = new Map(this.sectionMats.map((s) => [s.partIndex, s]));
    this.partStats.forEach((p, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      const isSelected = this.partMode !== 'all' && this.partIndex === p.partIndex;
      const isDone = p.yMax >= p.yMin && Array.from({ length: p.yMax - p.yMin + 1 }, (_, k) => p.yMin + k).every((y) => built.has(y));
      btn.className = 'part-chip' + (isSelected ? ' active' : '') + (isDone ? ' done' : '');
      const yTxt = p.yMin === p.yMax ? `y${p.yMin + 1}` : `y${p.yMin + 1}–${p.yMax + 1}`;
      const sm = secByPart.get(p.partIndex);
      const dyeDot = sm ? `<i class="pc-dye" style="background:${sm.dye.hex}" title="${escHtml(sm.dye.name)} Shulker kit"></i>` : '';
      const typesTxt = sm ? ` · ${sm.materials.totals.uniquePlaced} types` : '';
      const shulkTxt = sm ? ` · ${sm.materials.totals.shulkersPlaced} shulker${sm.materials.totals.shulkersPlaced === 1 ? '' : 's'}` : '';
      btn.innerHTML = `<span class="pc-num">${idx + 1}</span>${dyeDot}<span>${escHtml(p.name)}</span><small>${yTxt}</small>`;
      btn.title = `${p.name}: ${p.count.toLocaleString()} blocks across ${yTxt}${typesTxt}${shulkTxt}. Click to focus this section.`;
      btn.onclick = () => this.selectPart(p.partIndex);
      chips.appendChild(btn);
    });
  }

  _matchesFormFilter(form) {
    if (this.paletteForm === 'all') return true;
    if (this.paletteForm === 'wall_fence') return form === 'wall' || form === 'fence';
    return form === this.paletteForm;
  }

  _renderProgressBar() {
    const bar = $('manual-progress-bar');
    const fill = $('manual-progress-fill');
    const txt = $('manual-progress-text');
    if (!bar || !fill || !txt) return;
    if (!this.v) {
      bar.hidden = true;
      return;
    }
    bar.hidden = false;
    const built = this.getBuilt();
    const activeSec = this._activeSectionMat();
    let totalLayers = this.v.H;
    let builtLayers = 0;
    let scopeLabel = 'Build';
    if (activeSec && this.partMode !== 'all') {
      scopeLabel = activeSec.name;
      const ys = new Set();
      for (const st of this.stepPlan.steps) {
        for (let y = st.yStart; y <= st.yEnd; y++) ys.add(y);
      }
      totalLayers = ys.size || Math.max(1, activeSec.yMax - activeSec.yMin + 1);
      if (ys.size) {
        for (const y of ys) if (built.has(y)) builtLayers++;
      } else {
        for (let y = activeSec.yMin; y <= activeSec.yMax; y++) if (built.has(y)) builtLayers++;
      }
    } else {
      for (let y = 0; y < this.v.H; y++) if (built.has(y)) builtLayers++;
    }
    const pct = totalLayers ? Math.round((builtLayers / totalLayers) * 100) : 0;
    fill.style.width = `${pct}%`;
    bar.classList.toggle('complete', totalLayers > 0 && builtLayers >= totalLayers);
    txt.textContent = `${scopeLabel}: ${builtLayers} / ${totalLayers} layers built · ${pct}%`;
  }

  _renderFooter() {
    this._renderProgressBar();
    this._updateFooterToggleLabel();
    const st = this.currentStep;
    const steps = this.stepPlan.steps;
    const total = steps.length;
    const titleEl = $('manual-step-title');
    const subEl = $('manual-step-sub');
    const jumpBtn = $('manual-jump-part');
    const palEl = $('manual-step-palette');
    const formsEl = $('manual-pal-forms');
    const metaEl = $('manual-pal-meta');
    const shulkerBtn = $('manual-open-shulkers');
    const builtBtn = $('manual-step-built');
    const prevBtn = $('manual-prev');
    const nextBtn = $('manual-next');

    if (prevBtn) prevBtn.disabled = !total || findAdjacentStepIndex(steps, this.layer, -1) < 0;
    if (nextBtn) nextBtn.disabled = !total || findAdjacentStepIndex(steps, this.layer, 1) < 0;

    const activeSec = this._activeSectionMat();
    const scopeName = activeSec ? activeSec.name : 'Whole Build';
    const scopeMats = activeSec ? activeSec.materials : this.wholeMats;

    document.querySelectorAll('#manual-pal-scope button').forEach((b) => {
      b.classList.toggle('active', b.dataset.pscope === this.paletteScope);
      if (b.dataset.pscope === 'section') {
        b.textContent = activeSec ? `Entire ${activeSec.name} (All Layers)` : 'Whole Build (All Layers)';
      }
    });
    if (shulkerBtn) {
      shulkerBtn.disabled = !this.v;
      shulkerBtn.textContent = activeSec ? `🧰 Prep ${activeSec.name} Shulkers` : '🧰 Prep Shulkers';
    }

    if (!total) {
      if (titleEl) titleEl.textContent = 'No blocks in this view';
      if (subEl) subEl.textContent = '';
      if (jumpBtn) jumpBtn.hidden = true;
      if (metaEl) metaEl.textContent = '';
      if (formsEl) { formsEl.innerHTML = ''; formsEl.hidden = true; }
      if (palEl) { palEl.classList.remove('scope-section'); palEl.innerHTML = ''; }
      if (builtBtn) builtBtn.disabled = true;
      return;
    }

    const oy = this.worldOrigin.y;
    const yLabel = (y) => (oy !== 0 ? `Y=${y + oy}` : `y +${y}`);

    if (st) {
      const layerTxt = st.count > 1
        ? `Layers ${st.yStart + 1}–${st.yEnd + 1}` + (oy !== 0 ? ` (Y=${st.yStart + oy}–${st.yEnd + oy})` : '') + ` · Repeat ×${st.count} tall`
        : `Layer ${st.yStart + 1} (${yLabel(st.yStart)})`;
      if (titleEl) titleEl.textContent = `Step ${st.stepNum} / ${total}`;
      if (subEl) {
        subEl.textContent = `${layerTxt} · ${st.blocks.toLocaleString()} blocks` + (st.count > 1 ? ` (${st.perLayerBlocks}/layer)` : '');
      }
      if (jumpBtn) jumpBtn.hidden = true;
      if (builtBtn) {
        const done = this._isStepBuilt(st);
        builtBtn.disabled = false;
        builtBtn.classList.toggle('done', done);
        builtBtn.textContent = done ? '✓ Step built' : 'Mark built';
      }
    } else {
      const spanTxt = this.stepPlan.yMin === this.stepPlan.yMax
        ? `Layer ${this.stepPlan.yMin + 1}`
        : `Layers ${this.stepPlan.yMin + 1}–${this.stepPlan.yMax + 1}`;
      if (titleEl) titleEl.textContent = `Layer ${this.layer + 1} (${yLabel(this.layer)})`;
      if (subEl) subEl.textContent = `No ${scopeName} blocks on this layer · ${scopeName} spans ${spanTxt}`;
      if (jumpBtn) {
        const nearestIdx = findNearestStepIndex(steps, this.layer);
        if (nearestIdx >= 0) {
          const target = steps[nearestIdx];
          jumpBtn.hidden = false;
          jumpBtn.textContent = oy !== 0
            ? `Jump to Layer ${target.yStart + 1} (Y=${target.yStart + oy}) ↗`
            : `Jump to Layer ${target.yStart + 1} ↗`;
          jumpBtn.onclick = () => this.setStepIndex(nearestIdx);
        } else {
          jumpBtn.hidden = true;
        }
      }
      if (builtBtn) {
        builtBtn.disabled = true;
        builtBtn.classList.remove('done');
        builtBtn.textContent = 'Mark built';
      }
    }

    const isSectionScope = this.paletteScope === 'section' && scopeMats && scopeMats.placedItems.length > 0;
    const stepPalette = st ? st.palette : [];

    // Render compact Block Form filter pills in Entire Section mode so slabs, stairs, walls & details are 1 click away
    if (formsEl) {
      if (isSectionScope) {
        const ft = scopeMats.totals.forms.types;
        const wfCount = ft.wall + ft.fence;
        const defs = [
          { key: 'all', label: 'All', count: scopeMats.totals.uniquePlaced },
          { key: 'full', label: 'Full', count: ft.full },
          { key: 'slab', label: 'Slabs', count: ft.slab },
          { key: 'stair', label: 'Stairs', count: ft.stair },
          { key: 'wall_fence', label: 'Walls/Fences', count: wfCount },
          { key: 'detail', label: 'Details', count: ft.detail },
        ].filter((d) => d.key === 'all' || d.count > 0);
        if (!defs.some((d) => d.key === this.paletteForm)) this.paletteForm = 'all';
        formsEl.hidden = defs.length <= 2;
        formsEl.innerHTML = '';
        if (!formsEl.hidden) {
          for (const d of defs) {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'pal-form-btn' + (this.paletteForm === d.key ? ' active' : '');
            btn.innerHTML = `${d.label} <small>${d.count}</small>`;
            btn.onclick = () => { this.paletteForm = d.key; this._renderFooter(); };
            formsEl.appendChild(btn);
          }
        }
      } else {
        formsEl.hidden = true;
        formsEl.innerHTML = '';
      }
    }

    if (metaEl) {
      if (isSectionScope) {
        const t = scopeMats.totals;
        const ft = t.forms.types;
        const ySpan = activeSec
          ? ` (y${activeSec.yMin + 1}–${activeSec.yMax + 1})`
          : (this.v ? ` (${this.v.H} layers)` : '');
        const dyeDot = activeSec ? `<i class="pc-dye" style="background:${activeSec.dye.hex}"></i>` : '';
        const parts = [];
        if (ft.full) parts.push(`${ft.full} full`);
        if (ft.slab) parts.push(`${ft.slab} slab${ft.slab === 1 ? '' : 's'}`);
        if (ft.stair) parts.push(`${ft.stair} stair${ft.stair === 1 ? '' : 's'}`);
        if (ft.wall + ft.fence) parts.push(`${ft.wall + ft.fence} wall/fence`);
        if (ft.detail) parts.push(`${ft.detail} detail${ft.detail === 1 ? '' : 's'}`);
        const breakdown = parts.length > 1 ? ` (${parts.join(' · ')})` : '';
        metaEl.innerHTML = `${dyeDot}<b>${escHtml(scopeName)}</b>${ySpan}: <b>${t.uniquePlaced}</b> unique${breakdown} · <b>${t.placed.toLocaleString()}</b> total · <b>${t.shulkersPlaced}</b> shulker${t.shulkersPlaced === 1 ? '' : 's'}`;
      } else {
        const secHint = (scopeMats && scopeMats.totals.placed)
          ? ` · ${escHtml(scopeName)} total: ${scopeMats.totals.uniquePlaced} unique (${scopeMats.totals.placed.toLocaleString()} blocks)`
          : '';
        metaEl.innerHTML = `<b>${stepPalette.length}</b> block type${stepPalette.length === 1 ? '' : 's'} on Layer ${this.layer + 1}${secHint}`;
      }
    }

    if (palEl) {
      palEl.classList.toggle('scope-section', isSectionScope);
      palEl.innerHTML = '';
      if (this.highlightKey) {
        const clr = document.createElement('button');
        clr.type = 'button';
        clr.className = 'pal-chip pal-clear';
        clr.textContent = '✕ Show all';
        clr.title = 'Clear block spotlight';
        clr.onclick = () => this.toggleHighlight(null);
        palEl.appendChild(clr);
      }

      if (isSectionScope) {
        const stepByBlockId = new Map();
        for (const sp of stepPalette) {
          if (!sp.blockId) continue;
          const cid = cleanBlockId(sp.blockId);
          const prev = stepByBlockId.get(cid);
          if (!prev) {
            stepByBlockId.set(cid, { key: sp.key, count: sp.count, keys: [sp.key] });
          } else {
            prev.count += sp.count;
            prev.keys.push(sp.key);
          }
        }
        for (const item of scopeMats.placedItems) {
          const form = item.form || blockForm(item.id);
          if (!this._matchesFormFilter(form)) continue;
          const onStep = stepByBlockId.get(item.id) || null;
          const b = document.createElement('button');
          b.type = 'button';
          const isSpot = onStep && onStep.keys.includes(this.highlightKey);
          b.className = 'pal-chip pal-section-chip' + (isSpot ? ' active' : '') + (onStep ? ' on-layer' : ' off-layer');
          const icon = mcIconHTML(item, 16);
          const formTag = form !== 'full' ? `<em class="pal-form-tag form-${form}">${blockFormLabel(form)}</em>` : '';
          const stacksSub = item.count >= 64 ? `<small class="pal-stacks">${formatStacks(item.count)}</small>` : '';
          const hereBadge = onStep ? `<small class="pal-here" title="${onStep.count} on this layer">●${onStep.count}</small>` : '';
          b.innerHTML = `${icon}<span>${escHtml(item.name)}</span>${formTag}<b>×${item.count.toLocaleString()}</b>${stacksSub}${hereBadge}`;
          if (onStep) {
            b.title = `${item.name} (${blockFormLabel(form)}): ${item.count.toLocaleString()} total in ${scopeName} (${formatStacks(item.count)}). ${onStep.count} on this layer — click to spotlight.`;
            b.onclick = () => this.toggleHighlight(onStep.key);
          } else {
            b.title = `${item.name} (${blockFormLabel(form)}): ${item.count.toLocaleString()} total in ${scopeName} (${formatStacks(item.count)}). Used on other layers of ${scopeName}.`;
            b.disabled = true;
          }
          palEl.appendChild(b);
        }
      } else if (st) {
        for (const item of stepPalette) {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'pal-chip' + (this.highlightKey === item.key ? ' active' : '');
          const icon = mcIconHTML(blockTextureInfo(item.blockId || item.label), 16);
          const form = blockForm(item.blockId || '');
          const formTag = form !== 'full' ? `<em class="pal-form-tag form-${form}">${blockFormLabel(form)}</em>` : '';
          b.innerHTML = `${icon}<span>${escHtml(item.label)}</span>${formTag}<b>×${item.count}</b>`;
          b.title = `Click to spotlight only ${item.label} on this step` + (st.count > 1 ? ` (${item.perLayer} per layer × ${st.count} layers)` : '');
          b.onclick = () => this.toggleHighlight(item.key);
          palEl.appendChild(b);
        }
      } else {
        const nearIdx = findNearestStepIndex(steps, this.layer);
        if (nearIdx >= 0) {
          const nearStep = steps[nearIdx];
          const nearY = this.layer > nearStep.yEnd ? nearStep.yEnd : nearStep.yStart;
          const jump = document.createElement('button');
          jump.type = 'button';
          jump.className = 'pal-chip pal-jump';
          jump.textContent = `↳ Jump to ${scopeName} (Layer ${nearY + 1})`;
          jump.title = `Stay on Layer ${this.layer + 1}, or click to jump to ${scopeName}'s nearest active layer (Layer ${nearY + 1})`;
          jump.onclick = () => this.setLayer(nearY);
          palEl.appendChild(jump);
        }
      }
    }
  }

  _renderBooklet() {
    const wrap = $('manual-booklet');
    if (!wrap) return;
    if (this.bookletObserver) { this.bookletObserver.disconnect(); this.bookletObserver = null; }
    wrap.innerHTML = '';
    if (!this.v || !this.stepPlan.steps.length) {
      wrap.innerHTML = '<div class="booklet-empty">No steps to show yet.</div>';
      return;
    }

    const built = this.getBuilt();
    const rot = PRESET_TO_ROT[this.cameraPreset] ?? 0;
    const filter = this.filter;
    const showCounts = this.showCounts;
    const theme = document.documentElement.dataset.resolvedTheme === 'light' ? LIGHT_THEME : DARK_THEME;

    // Header summary strip inside the booklet
    const head = document.createElement('div');
    head.className = 'booklet-head';
    const activeSec = this._activeSectionMat();
    const scopeMats = activeSec ? activeSec.materials : this.wholeMats;
    const partName = activeSec ? activeSec.name : 'Whole Building';
    head.innerHTML = `
      <div>
        <b>📖 ${escHtml(partName)} — ${this.stepPlan.steps.length} Visual Steps</b>
        <small>${this.stepPlan.totalActiveBlocks.toLocaleString()} blocks${scopeMats ? ` · ${scopeMats.totals.uniquePlaced} unique block types · ${scopeMats.totals.shulkersPlaced} shulker${scopeMats.totals.shulkersPlaced === 1 ? '' : 's'}` : ''} · Ground-up from above + 2D blueprint</small>
      </div>
      <div class="booklet-actions">
        <button type="button" id="bk-shulkers">🧰 Prep Shulkers</button>
        <button type="button" class="primary" id="bk-print">🖨 Print booklet</button>
      </div>`;
    head.querySelector('#bk-print').onclick = () => this.printManual();
    head.querySelector('#bk-shulkers').onclick = () => {
      if (this.onOpenSectionMaterials) {
        this.onOpenSectionMaterials(activeSec ? activeSec.partIndex : null, 'packer');
      }
    };
    wrap.appendChild(head);

    // Full unique-blocks preparation box across ALL layers of this section
    if (scopeMats && scopeMats.placedItems.length) {
      const secBox = document.createElement('div');
      secBox.className = 'booklet-sec-mats';
      const dyeDot = activeSec ? `<i class="pc-dye" style="background:${activeSec.dye.hex}"></i>` : '';
      const chipsHtml = scopeMats.placedItems.map((it) => {
        const form = it.form || blockForm(it.id);
        const fTag = form !== 'full' ? ` <em class="pal-form-tag form-${form}">${blockFormLabel(form)}</em>` : '';
        return `<span class="sc-part">${mcIconHTML(it, 16)}${escHtml(it.name)}${fTag} <b>×${it.count.toLocaleString()}</b>${it.count >= 64 ? ` <small>(${formatStacks(it.count)})</small>` : ''}</span>`;
      }).join('');
      secBox.innerHTML = `
        <div class="bsm-head">
          <span>${dyeDot}<b>All Unique Blocks Needed for ${escHtml(partName)}</b> <small>(${scopeMats.totals.uniquePlaced} types · ${scopeMats.totals.placed.toLocaleString()} total · ${scopeMats.totals.slotsPlaced} slots / ${scopeMats.totals.shulkersPlaced} shulker${scopeMats.totals.shulkersPlaced === 1 ? '' : 's'})</small></span>
        </div>
        <div class="sc-parts">${chipsHtml}</div>`;
      wrap.appendChild(secBox);
    }

    const grid = document.createElement('div');
    grid.className = 'booklet-grid';
    wrap.appendChild(grid);

    const drawCardCanvases = (card, st) => {
      if (card.dataset.drawn === '1') return;
      card.dataset.drawn = '1';
      const isoC = card.querySelector('.sc-iso');
      const topC = card.querySelector('.sc-top');
      if (isoC) {
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        const w = 260, h = 180;
        isoC.width = w * dpr; isoC.height = h * dpr;
        const ctx = isoC.getContext('2d');
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        drawIsometricStep(ctx, this.v, { width: w, height: h, yStart: st.yStart, yEnd: st.yEnd, rot, filter, theme });
      }
      if (topC) {
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        const w = 220, h = 180;
        topC.width = w * dpr; topC.height = h * dpr;
        const ctx = topC.getContext('2d');
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.fillStyle = theme.bg;
        ctx.fillRect(0, 0, w, h);
        const pad = 16;
        const cs = Math.max(2, Math.min((w - pad * 2) / this.v.W, (h - pad * 2) / this.v.D, 22));
        const ox = (w - this.v.W * cs) / 2;
        const oy = (h - this.v.D * cs) / 2;
        drawLayer(ctx, this.v, st.yStart, { cs, ox, oy, ghost: true, grid: cs >= 5, theme, filter, showCounts: showCounts && cs >= 7 });
      }
    };

    const cardsByEl = new WeakMap();
    this.bookletObserver = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          const st = cardsByEl.get(entry.target);
          if (st) drawCardCanvases(entry.target, st);
          this.bookletObserver.unobserve(entry.target);
        }
      }
    }, { root: wrap, rootMargin: '250px' });

    this.stepPlan.steps.forEach((st, idx) => {
      const done = this._isStepBuilt(st, built);
      const card = document.createElement('article');
      card.className = 'step-card' + (done ? ' done' : '') + (idx === this.stepIdx ? ' current' : '');
      card.dataset.y0 = st.yStart;
      card.dataset.y1 = st.yEnd;
      const layerRange = st.count > 1 ? `Layers ${st.yStart + 1}–${st.yEnd + 1}` : `Layer ${st.yStart + 1}`;
      const repeatBadge = st.count > 1 ? `<span class="sc-repeat">×${st.count} tall</span>` : '';
      const palHtml = st.palette.slice(0, 8).map((p) =>
        `<span class="sc-part">${mcIconHTML(blockTextureInfo(p.blockId || p.label), 15)}${escHtml(p.label)} <b>×${p.count}</b></span>`
      ).join('') + (st.palette.length > 8 ? `<span class="sc-part muted">+${st.palette.length - 8} more</span>` : '');

      card.innerHTML = `
        <div class="sc-head">
          <div class="sc-title">
            <span class="sc-num">${st.stepNum}</span>
            <b>${layerRange}</b>
            ${repeatBadge}
            <small>${st.blocks.toLocaleString()} blocks</small>
          </div>
          <label class="sc-chk" title="Mark step built"><input type="checkbox" class="sc-built" ${done ? 'checked' : ''} /> Built</label>
        </div>
        <div class="sc-visuals">
          <figure><canvas class="sc-iso"></canvas><figcaption>Ground-up 3D</figcaption></figure>
          <figure><canvas class="sc-top"></canvas><figcaption>Top-down plan</figcaption></figure>
        </div>
        <div class="sc-parts">${palHtml}</div>`;

      const chk = card.querySelector('.sc-built');
      chk.onclick = (e) => e.stopPropagation();
      chk.onchange = () => {
        const b = this.getBuilt();
        for (let y = st.yStart; y <= st.yEnd; y++) {
          if (chk.checked) b.add(y); else b.delete(y);
        }
        card.classList.toggle('done', chk.checked);
        this._renderPartsBar();
        if (this.onBuiltChange) this.onBuiltChange();
      };

      card.onclick = () => {
        this.setStepIndex(idx);
        this.setViewMode('split');
      };

      cardsByEl.set(card, st);
      grid.appendChild(card);
      this.bookletObserver.observe(card);
    });
  }

  // Generate a clean, LEGO-style printable building manual in a new browser tab.
  // Supports Whole Build Ground-Up and Phase-by-Phase chapters, with isometric + 2D blueprint + parts boxes.
  printManual() {
    if (!this.v) { alert('Convert your build first to print the manual.'); return; }
    const w = window.open('', '_blank');
    if (!w) { alert('Allow pop-ups to open the printable building manual.'); return; }

    const v = this.v;
    const summary = this.getSummary();
    const rot = PRESET_TO_ROT[this.cameraPreset] ?? 0;

    // Build chapters: if in Build Order with multiple parts, print all phases in construction order!
    const secByPart = new Map(this.sectionMats.map((s) => [s.partIndex, s]));
    const chapters = [];
    if (this.partMode === 'phase' && this.partStats.length > 1) {
      this.partStats.forEach((p, idx) => {
        const filter = { mode: 'phase', partIndex: p.partIndex, showContext: true };
        const plan = buildManualSteps(v, { filter, groupIdentical: this.groupIdentical });
        if (plan.steps.length) chapters.push({ title: `Phase ${idx + 1}: ${p.name}`, filter, plan, secMat: secByPart.get(p.partIndex) || null });
      });
    } else if (this.partMode === 'isolate' && this.partStats.length > 1) {
      const p = this.partStats.find((x) => x.partIndex === this.partIndex);
      const filter = this.filter;
      const plan = buildManualSteps(v, { filter, groupIdentical: this.groupIdentical });
      chapters.push({ title: `Part: ${p ? p.name : 'Selected'}`, filter, plan, secMat: p ? (secByPart.get(p.partIndex) || null) : null });
    } else {
      const plan = buildManualSteps(v, { filter: null, groupIdentical: this.groupIdentical });
      chapters.push({ title: 'Ground-Up Build Steps', filter: null, plan, secMat: null });
    }

    const renderIsoUrl = (st, filter) => {
      const c = document.createElement('canvas');
      c.width = 420; c.height = 300;
      const ctx = c.getContext('2d');
      drawIsometricStep(ctx, v, { width: 420, height: 300, yStart: st.yStart, yEnd: st.yEnd, rot, filter, theme: LIGHT_THEME });
      return c.toDataURL('image/png');
    };

    const renderTopUrl = (st, filter) => {
      const maxPx = 420;
      const cs = Math.max(5, Math.min(20, Math.floor(maxPx / Math.max(v.W, v.D))));
      const pad = 22;
      const c = document.createElement('canvas');
      c.width = v.W * cs + pad * 2;
      c.height = v.D * cs + pad * 2;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, c.width, c.height);
      drawLayer(ctx, v, st.yStart, { cs, ox: pad, oy: pad, ghost: true, grid: cs >= 5, theme: LIGHT_THEME, filter, showCounts: cs >= 7 });
      return c.toDataURL('image/png');
    };

    const matsHtml = [];
    if (summary) {
      summary.perMat.forEach((m, i) => {
        if (!m.full && !m.slab && !m.stair) return;
        const b = BLOCKS[i];
        const parts = [];
        if (m.full) parts.push(`${m.full} blocks (${stacks(m.full)})`);
        if (m.slab) parts.push(`${m.slab} slabs`);
        if (m.stair) parts.push(`${m.stair} stairs`);
        matsHtml.push(`<li><i style="background:${b.color}"></i><b>${escHtml(b.name)}:</b> ${parts.join(', ')}</li>`);
      });
      for (const [id, n] of [...(summary.perCustom || new Map())].sort((a, b) => b[1] - a[1])) {
        const clean = id.replace(/^minecraft:/, '').replace(/_/g, ' ');
        matsHtml.push(`<li><i style="background:${stateColor(id)}"></i><b>${escHtml(clean)}:</b> ${n} (${stacks(n)})</li>`);
      }
    }

    let globalStep = 0;
    const chaptersHtml = chapters.map((ch) => {
      const secMatsHtml = ch.secMat
        ? `<div class="parts" style="margin-bottom:10px"><b>Section blocks (${ch.secMat.materials.totals.uniquePlaced} unique · ${ch.secMat.materials.totals.placed.toLocaleString()} total · ${ch.secMat.materials.totals.shulkersPlaced} shulker${ch.secMat.materials.totals.shulkersPlaced === 1 ? '' : 's'}):</b> ${ch.secMat.materials.placedItems.map((it) => `<span class="part"><i style="background:${it.color}"></i>${escHtml(it.name)} <b>×${it.count.toLocaleString()}</b>${it.count >= 64 ? ` <small>(${formatStacks(it.count)})</small>` : ''}</span>`).join('')}</div>`
        : '';
      const cards = ch.plan.steps.map((st) => {
        globalStep++;
        const layerTxt = st.count > 1 ? `Layers ${st.yStart + 1}–${st.yEnd + 1} (Repeat ×${st.count} tall)` : `Layer ${st.yStart + 1} (y +${st.yStart})`;
        const partsHtml = st.palette.map((p) =>
          `<span class="part"><i style="background:${p.color}"></i>${escHtml(p.label)} <b>×${p.count}</b>${st.count > 1 ? ` <small>(${p.perLayer}/layer)</small>` : ''}</span>`
        ).join('');
        return `
          <article class="step">
            <div class="step-head">
              <span class="num">${globalStep}</span>
              <div><b>${layerTxt}</b><small>${st.blocks.toLocaleString()} blocks</small></div>
              <span class="box-chk">☐ Built</span>
            </div>
            <div class="imgs">
              <figure><img src="${renderIsoUrl(st, ch.filter)}" alt="3D step ${globalStep}"><figcaption>Ground-up 3D view</figcaption></figure>
              <figure><img src="${renderTopUrl(st, ch.filter)}" alt="Top plan ${globalStep}"><figcaption>Top-down blueprint (N ↑)</figcaption></figure>
            </div>
            <div class="parts">${partsHtml}</div>
          </article>`;
      }).join('');
      return `<section class="chapter"><h2>${escHtml(ch.title)}</h2>${secMatsHtml}<div class="grid">${cards}</div></section>`;
    }).join('');

    w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Shape Layers Building Manual — ${v.W}×${v.H}×${v.D}</title>
<style>
  *{box-sizing:border-box}
  body{font:13px/1.45 system-ui,-apple-system,sans-serif;margin:24px;color:#1b1f27;background:#fff}
  header{display:flex;justify-content:space-between;align-items:flex-start;gap:16px;border-bottom:2px solid #1b1f27;padding-bottom:12px;margin-bottom:16px}
  h1{margin:0 0 4px;font-size:22px}
  h2{font-size:16px;margin:20px 0 10px;padding:6px 10px;background:#f1f4f8;border-left:4px solid #2f9e44;border-radius:4px}
  .meta{color:#556070;font-size:12px}
  .mats{columns:3;column-gap:20px;list-style:none;padding:0;margin:0 0 16px;font-size:12px}
  .mats li{break-inside:avoid;margin:2px 0;display:flex;align-items:center;gap:6px}
  .mats i,.part i{width:11px;height:11px;border-radius:2px;border:1px solid rgba(0,0,0,.25);display:inline-block;flex:none}
  .grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}
  .step{border:1px solid #d5dbe3;border-radius:8px;padding:10px;break-inside:avoid;background:#fff}
  .step-head{display:flex;align-items:center;gap:10px;margin-bottom:8px}
  .num{width:26px;height:26px;border-radius:50%;background:#2f9e44;color:#fff;font-weight:700;display:grid;place-items:center;flex:none}
  .step-head b{display:block;font-size:13px}
  .step-head small{color:#5d6676;font-size:11px}
  .box-chk{margin-left:auto;font-size:12px;color:#5d6676}
  .imgs{display:grid;grid-template-columns:1.15fr 1fr;gap:8px;margin-bottom:8px}
  figure{margin:0;text-align:center}
  figure img{width:100%;height:auto;border:1px solid #e2e6ec;border-radius:5px;display:block}
  figcaption{font-size:10px;color:#687284;margin-top:3px}
  .parts{display:flex;flex-wrap:wrap;gap:5px;background:#f7f8fa;border:1px solid #e5e9f0;border-radius:6px;padding:6px}
  .part{display:inline-flex;align-items:center;gap:4px;font-size:11px;background:#fff;border:1px solid #dfe4ec;border-radius:4px;padding:2px 6px}
  .part small{color:#667084}
  .print-btn{background:#2f9e44;color:#fff;border:none;border-radius:6px;padding:8px 16px;font-weight:600;cursor:pointer}
  @media print{body{margin:10mm}.print-btn{display:none}.grid{gap:10px}}
</style></head><body>
  <header>
    <div>
      <h1>Building Manual — ${v.W} × ${v.H} × ${v.D} blocks</h1>
      <div class="meta">Muted lower blocks = already built · Bright top blocks = place on this step · Numbers on 2D grid = straight wall run lengths · North ↑</div>
    </div>
    <button class="print-btn" onclick="window.print()">🖨 Print / Save PDF</button>
  </header>
  <ul class="mats">${matsHtml.join('')}</ul>
  ${chaptersHtml}
</body></html>`);
    w.document.close();
  }
}
