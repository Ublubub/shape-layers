// Materials Tab + Upgraded Sidebar Materials Panel controller:
// - Displays authentic vanilla Minecraft 1.21.4 block/item textures (with shape clipping & color fallback)
// - Per-subsection material totals across ALL levels (Foundation, Nave, Transept, Roof, Towers, Spires, ...)
// - 4 full-tab modes:
//     1. ⛏ Survival Gathering (raw materials + Stonecutter vs Crafting Table math)
//     2. 🧱 Placed Blocks (exact placed blocks, stairs, slabs, details)
//     3. 🧰 Shulker & Chest Packer (exact 27-slot Shulker / 54-slot Double Chest grids, dye kits, Anvil labels, packed checklist)
//     4. 📊 By Section (all subsections side-by-side with every unique block across all layers)
// - Survival Prep Kit (furnace fuel in Coal / Blaze Rods / Lava Buckets, Silk Touch alerts, Scaffolding height, 9-slot Hotbar)

import {
  computeMaterials,
  computeSectionMaterials,
  packSectionsIntoContainers,
  computeSurvivalPrep,
  mcIconHTML,
  blockTextureInfo,
  blockForm,
  blockFormLabel,
  formatStacks,
  formatShulkers,
} from './materials.js';
import { download, materialList, survivalMaterialList } from './exporters.js';

const $ = (id) => document.getElementById(id);

function escHtml(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function plural(n, singular, pluralWord = `${singular}s`) {
  return `${n.toLocaleString()} ${n === 1 ? singular : pluralWord}`;
}

function formatFormBreakdown(forms) {
  if (!forms) return '';
  const ft = forms.types || forms;
  const parts = [];
  if (ft.full) parts.push(`${ft.full} full`);
  if (ft.slab) parts.push(`${ft.slab} slab${ft.slab === 1 ? '' : 's'}`);
  if (ft.stair) parts.push(`${ft.stair} stair${ft.stair === 1 ? '' : 's'}`);
  const wf = (ft.wall || 0) + (ft.fence || 0);
  if (wf) parts.push(`${wf} wall/fence`);
  if (ft.detail) parts.push(`${ft.detail} detail${ft.detail === 1 ? '' : 's'}`);
  return parts.join(' · ');
}

function formTagHtml(form) {
  if (!form || form === 'full') return '';
  return `<em class="pal-form-tag form-${form}">${blockFormLabel(form)}</em>`;
}

export class MaterialsView {
  constructor({
    getSummary = () => null,
    getVoxels = () => null,
    getDims = () => null,
    getGathered = () => new Set(),
    onGatheredChange = null,
    onOpenTab = null,
    onJumpToSection = null,
    onRequestSwap = null,
    getBlockSwaps = () => ({}),
  } = {}) {
    this.getSummary = getSummary;
    this.getVoxels = getVoxels;
    this.getDims = getDims;
    this.getGathered = getGathered;
    this.onGatheredChange = onGatheredChange;
    this.onOpenTab = onOpenTab;
    this.onJumpToSection = onJumpToSection;
    this.onRequestSwap = onRequestSwap;
    this.getBlockSwaps = getBlockSwaps;

    this.mode = 'placed';            // 'placed' | 'survival' | 'packer' | 'sections'
    this.sidebarMode = 'placed';     // 'placed' | 'survival'
    this.useStonecutter = true;
    this.selectedPartIndex = null;   // null = All Sections, or 1-based partIndex
    this.category = 'all';
    this.formFilter = 'all';         // 'all' | 'full' | 'slab' | 'stair' | 'wall' | 'detail'
    this.query = '';
    this.hideGathered = false;

    // Shulker / Chest Packer options
    this.packerContainer = 'shulker';     // 'shulker' | 'double_chest' | 'chest'
    this.packerStrategy = 'per-section';  // 'per-section' | 'combined'
    this.packerItemMode = 'placed';       // 'placed' | 'survival'

    this.data = null;
    this.sections = [];

    this._loadPrefs();
    this._bindUI();
  }

  _matchesFormFilter(form) {
    if (this.formFilter === 'all') return true;
    if (this.formFilter === 'wall') return form === 'wall' || form === 'fence';
    return form === this.formFilter;
  }

  _loadPrefs() {
    try {
      const m = localStorage.getItem('shape-layers:matModeV2');
      if (m === 'survival' || m === 'placed' || m === 'packer' || m === 'sections') {
        this.mode = m;
        if (m === 'survival' || m === 'placed') this.sidebarMode = m;
      }
      const sc = localStorage.getItem('shape-layers:stonecutter');
      if (sc !== null) this.useStonecutter = sc === '1';
      const pc = localStorage.getItem('shape-layers:packerContainer');
      if (pc === 'shulker' || pc === 'double_chest' || pc === 'chest') this.packerContainer = pc;
      const ps = localStorage.getItem('shape-layers:packerStrategy');
      if (ps === 'per-section' || ps === 'combined') this.packerStrategy = ps;
      const pi = localStorage.getItem('shape-layers:packerItemModeV2');
      if (pi === 'survival' || pi === 'placed') this.packerItemMode = pi;
    } catch { /* ignore */ }
  }

  _savePrefs() {
    try {
      localStorage.setItem('shape-layers:matModeV2', this.mode);
      localStorage.setItem('shape-layers:stonecutter', this.useStonecutter ? '1' : '0');
      localStorage.setItem('shape-layers:packerContainer', this.packerContainer);
      localStorage.setItem('shape-layers:packerStrategy', this.packerStrategy);
      localStorage.setItem('shape-layers:packerItemModeV2', this.packerItemMode);
    } catch { /* ignore */ }
  }

  _bindUI() {
    // Sidebar mode switcher + section dropdown + stonecutter toggle + expand button
    document.querySelectorAll('#sb-mat-mode button').forEach((b) => {
      b.onclick = () => this.setMode(b.dataset.mmode, { fromSidebar: true });
    });
    const sbSec = $('sb-mat-section');
    if (sbSec) {
      sbSec.onchange = (e) => {
        const val = e.target.value;
        this.setSelectedSection(val === 'all' ? null : Number(val));
      };
    }
    const sbSc = $('sb-mat-stonecutter');
    if (sbSc) sbSc.onchange = (e) => this.setStonecutter(e.target.checked);
    const expandBtn = $('btn-expand-materials');
    if (expandBtn) expandBtn.onclick = () => this.onOpenTab && this.onOpenTab();

    // Full Materials Tab mode switcher
    document.querySelectorAll('#mat-tab-mode button').forEach((b) => {
      b.onclick = () => this.setMode(b.dataset.mmode);
    });
    const tabSc = $('mat-tab-stonecutter');
    if (tabSc) tabSc.onchange = (e) => this.setStonecutter(e.target.checked);

    // Packer options
    document.querySelectorAll('#mat-packer-container button').forEach((b) => {
      b.onclick = () => {
        this.packerContainer = b.dataset.pcont;
        this._savePrefs();
        this.renderTab();
      };
    });
    document.querySelectorAll('#mat-packer-strategy button').forEach((b) => {
      b.onclick = () => {
        this.packerStrategy = b.dataset.pstrat;
        this._savePrefs();
        this.renderTab();
      };
    });
    document.querySelectorAll('#mat-packer-items button').forEach((b) => {
      b.onclick = () => {
        this.packerItemMode = b.dataset.pitems;
        this._savePrefs();
        this._syncControls();
        this.renderTab();
      };
    });

    const search = $('mat-search');
    if (search) {
      search.addEventListener('input', (e) => {
        this.query = e.target.value.trim().toLowerCase();
        this.renderTab();
      });
    }
    const hideChk = $('mat-hide-gathered');
    if (hideChk) {
      hideChk.onchange = (e) => {
        this.hideGathered = e.target.checked;
        this.renderTab();
      };
    }
    const resetBtn = $('mat-reset-checks');
    if (resetBtn) {
      resetBtn.onclick = () => {
        const g = this.getGathered();
        if (!g.size) return;
        g.clear();
        this.render();
        if (this.onGatheredChange) this.onGatheredChange();
      };
    }
    const copyBtn = $('mat-copy-btn');
    if (copyBtn) copyBtn.onclick = () => this.copyChecklist(copyBtn);
    const csvBtn = $('mat-csv-btn');
    if (csvBtn) csvBtn.onclick = () => this.exportCSV();
    const swapBtn = $('mat-swap-btn');
    if (swapBtn) swapBtn.onclick = () => this.onRequestSwap && this.onRequestSwap(null);
  }

  focusSection(partIndex, { mode = 'packer' } = {}) {
    if (mode === 'survival' || mode === 'placed' || mode === 'packer' || mode === 'sections') {
      this.mode = mode;
      if (mode === 'survival' || mode === 'placed') this.sidebarMode = mode;
    }
    this.selectedPartIndex = (partIndex !== null && partIndex !== undefined) ? Number(partIndex) : null;
    if (this.selectedPartIndex !== null && !this.sections.some((s) => s.partIndex === this.selectedPartIndex)) {
      this.selectedPartIndex = null;
    }
    this._savePrefs();
    this.render();
  }

  setSelectedSection(partIndex) {
    this.selectedPartIndex = (partIndex !== null && partIndex !== undefined && !Number.isNaN(partIndex))
      ? Number(partIndex)
      : null;
    this.render();
  }

  setMode(mode, { fromSidebar = false } = {}) {
    if (!['survival', 'placed', 'packer', 'sections'].includes(mode)) return;
    if (fromSidebar) {
      this.sidebarMode = mode;
      if (this.mode === 'survival' || this.mode === 'placed') this.mode = mode;
    } else {
      this.mode = mode;
      if (mode === 'survival' || mode === 'placed') this.sidebarMode = mode;
    }
    this._savePrefs();
    this.render();
  }

  setStonecutter(on) {
    this.useStonecutter = !!on;
    this._savePrefs();
    this.refresh();
  }

  toggleGathered(key) {
    const g = this.getGathered();
    if (g.has(key)) g.delete(key); else g.add(key);
    this.render();
    if (this.onGatheredChange) this.onGatheredChange();
  }

  refresh() {
    const sum = this.getSummary();
    const v = this.getVoxels ? this.getVoxels() : null;
    this.data = computeMaterials(sum, { useStonecutter: this.useStonecutter });
    this.sections = v ? computeSectionMaterials(v, { useStonecutter: this.useStonecutter }) : [];
    if (this.selectedPartIndex !== null && !this.sections.some((s) => s.partIndex === this.selectedPartIndex)) {
      this.selectedPartIndex = null;
    }
    this.render();
  }

  _activeSection() {
    if (this.selectedPartIndex === null || this.sections.length <= 1) return null;
    return this.sections.find((s) => s.partIndex === this.selectedPartIndex) || null;
  }

  _activeMatData() {
    const sec = this._activeSection();
    return sec ? sec.materials : this.data;
  }

  _checkKey(item, modeOverride = null) {
    const m = modeOverride || this.mode;
    const prefix = this.selectedPartIndex !== null && this.sections.length > 1
      ? `p${this.selectedPartIndex}:${m}`
      : m;
    return `${prefix}:${item.id}`;
  }

  _packCheckKey(box) {
    return `packed:${box.id}`;
  }

  render() {
    this._syncControls();
    this.renderSidebar();
    this.renderTab();
  }

  _syncControls() {
    document.querySelectorAll('#sb-mat-mode button').forEach((b) => {
      b.classList.toggle('active', b.dataset.mmode === this.sidebarMode);
    });
    document.querySelectorAll('#mat-tab-mode button').forEach((b) => {
      b.classList.toggle('active', b.dataset.mmode === this.mode);
    });

    const sbSc = $('sb-mat-stonecutter');
    if (sbSc) sbSc.checked = this.useStonecutter;
    const sbScWrap = $('sb-mat-sc-wrap');
    if (sbScWrap) sbScWrap.hidden = this.sidebarMode !== 'survival';

    const showTabSc = this.mode === 'survival' || this.mode === 'sections' || (this.mode === 'packer' && this.packerItemMode === 'survival');
    const tabSc = $('mat-tab-stonecutter');
    if (tabSc) tabSc.checked = this.useStonecutter;
    const tabScWrap = $('mat-tab-sc-wrap');
    if (tabScWrap) tabScWrap.hidden = !showTabSc;

    const packerBar = $('mat-packer-controls');
    if (packerBar) packerBar.hidden = this.mode !== 'packer';
    const stratWrap = $('mat-packer-strat-wrap');
    if (stratWrap) stratWrap.hidden = this.selectedPartIndex !== null || this.sections.length <= 1;

    document.querySelectorAll('#mat-packer-container button').forEach((b) => {
      b.classList.toggle('active', b.dataset.pcont === this.packerContainer);
    });
    document.querySelectorAll('#mat-packer-strategy button').forEach((b) => {
      b.classList.toggle('active', b.dataset.pstrat === this.packerStrategy);
    });
    document.querySelectorAll('#mat-packer-items button').forEach((b) => {
      b.classList.toggle('active', b.dataset.pitems === this.packerItemMode);
    });

    const copyBtn = $('mat-copy-btn');
    if (copyBtn && !copyBtn.dataset.flash) {
      copyBtn.textContent = this.mode === 'packer' ? '📋 Copy Shulker plan' : '📋 Copy checklist';
    }
    const swapBtn = $('mat-swap-btn');
    if (swapBtn) {
      const swaps = this.getBlockSwaps ? this.getBlockSwaps() : null;
      const n = swaps ? Object.keys(swaps).length : 0;
      swapBtn.classList.toggle('active', n > 0);
      swapBtn.textContent = n > 0 ? `⇄ Swap blocks (${n})` : '⇄ Swap blocks';
    }
  }

  renderSidebar() {
    const statsEl = $('stats');
    const ul = $('materials');
    const secWrap = $('sb-mat-sec-wrap');
    const secSel = $('sb-mat-section');
    if (!statsEl || !ul) return;
    ul.innerHTML = '';

    // Populate compact section dropdown when build has multiple architectural sections
    if (secWrap && secSel) {
      const multi = this.sections.length > 1;
      secWrap.hidden = !multi;
      if (multi) {
        const curVal = this.selectedPartIndex === null ? 'all' : String(this.selectedPartIndex);
        secSel.innerHTML = `<option value="all">All Sections (${this.data ? this.data.totals.placed.toLocaleString() : 0})</option>` +
          this.sections.map((s) =>
            `<option value="${s.partIndex}">${s.orderIndex}. ${escHtml(s.name)} (${s.materials.totals.uniquePlaced} types · ${s.materials.totals.placed.toLocaleString()})</option>`
          ).join('');
        secSel.value = curVal;
      }
    }

    const activeSec = this._activeSection();
    const d = activeSec ? activeSec.materials : this.data;
    if (!d || !d.totals.placed) {
      statsEl.textContent = 'Convert your build to see materials.';
      return;
    }

    const { placed, rawBlocks, stonecutterSavings, shulkersSurvival, shulkersPlaced, slotsSurvival, slotsPlaced } = d.totals;
    const gathered = this.getGathered();
    const m = this.sidebarMode;
    const list = m === 'survival' ? d.survivalItems : d.placedItems;
    const doneCount = list.filter((it) => gathered.has(this._checkKey(it, m))).length;
    const secTag = activeSec
      ? `<span class="sb-sec-tag"><i class="pc-dye" style="background:${activeSec.dye.hex}"></i>${escHtml(activeSec.name)} (y${activeSec.yMin + 1}–${activeSec.yMax + 1})</span>`
      : '';

    if (m === 'survival') {
      statsEl.innerHTML = `
        ${secTag}
        <b>${rawBlocks.toLocaleString()}</b> raw items to gather
        <small>${plural(shulkersSurvival, 'shulker')} (${slotsSurvival} slots) · builds ${placed.toLocaleString()} pieces` +
        (stonecutterSavings > 0
          ? (this.useStonecutter
            ? ` · <span class="mat-save">Stonecutter saves ${stonecutterSavings.toLocaleString()}</span>`
            : ` · <span class="mat-warn">+${stonecutterSavings.toLocaleString()} without Stonecutter</span>`)
          : '') +
        `</small>
        <div class="mat-prog-bar"><span style="width:${list.length ? Math.round((doneCount / list.length) * 100) : 0}%"></span></div>`;
    } else {
      const formSummary = formatFormBreakdown(d.totals.forms);
      statsEl.innerHTML = `
        ${secTag}
        <b>${placed.toLocaleString()}</b> placed blocks
        <small>${plural(shulkersPlaced, 'shulker')} (${slotsPlaced} slots) · ${d.totals.uniquePlaced} unique${formSummary ? ` (${formSummary})` : ''}</small>
        <div class="mat-prog-bar"><span style="width:${list.length ? Math.round((doneCount / list.length) * 100) : 0}%"></span></div>`;
    }

    for (const item of list) {
      const ck = this._checkKey(item, m);
      const checked = gathered.has(ck);
      const li = document.createElement('li');
      li.className = 'mat-row' + (checked ? ' gathered' : '');

      const countVal = m === 'survival' ? item.totalRaw : item.count;
      const form = m === 'placed' ? (item.form || blockForm(item.id)) : 'full';
      let subHtml = `<small>${item.stacksText}`;
      if (m === 'survival') {
        const crafted = item.usedFor.filter((u) => u.id !== item.id || u.method !== 'Placed directly');
        if (item.planksNote) subHtml += ` · ${escHtml(item.planksNote)}`;
        else if (crafted.length) {
          const shortUses = crafted.slice(0, 2).map((u) => `${u.placedCount} ${u.label.replace(item.name, '').trim() || u.label}`).join(', ');
          subHtml += ` · crafts ${escHtml(shortUses)}` + (crafted.length > 2 ? ` +${crafted.length - 2}` : '');
        }
      }
      subHtml += '</small>';

      li.innerHTML = `
        <input type="checkbox" class="mat-chk" ${checked ? 'checked' : ''} title="Mark as gathered" />
        ${mcIconHTML(item, 24)}
        <div class="mat-row-body">
          <div class="mat-row-top"><b>${escHtml(item.name)}</b>${formTagHtml(form)}<span class="mat-qty">${countVal.toLocaleString()}</span></div>
          ${subHtml}
        </div>`;

      li.onclick = (e) => {
        if (e.target.tagName !== 'INPUT') {
          const box = li.querySelector('.mat-chk');
          box.checked = !box.checked;
        }
        this.toggleGathered(ck);
      };
      ul.appendChild(li);
    }
  }

  renderTab() {
    const view = $('materials-view');
    if (!view) return;
    const grid = $('mat-tab-grid');
    const kpi = $('mat-tab-kpis');
    const filtersRow = $('mat-filters-row');
    const catsEl = $('mat-tab-cats');
    const formsEl = $('mat-tab-forms');
    const scHint = $('mat-sc-hint');
    const secBar = $('mat-sections-bar');
    const prepBar = $('mat-prep-bar');
    if (!grid || !kpi) return;

    const whole = this.data;
    if (!whole || !whole.totals.placed) {
      kpi.innerHTML = '';
      if (catsEl) catsEl.innerHTML = '';
      if (formsEl) { formsEl.innerHTML = ''; formsEl.hidden = true; }
      if (filtersRow) filtersRow.hidden = true;
      if (secBar) { secBar.innerHTML = ''; secBar.hidden = true; }
      if (prepBar) { prepBar.innerHTML = ''; prepBar.hidden = true; }
      if (scHint) scHint.textContent = '';
      grid.className = 'mat-grid';
      grid.innerHTML = '<div class="mat-empty">No blocks converted yet. Pick a layout or shape a build to generate its material list.</div>';
      return;
    }

    // 1. Subsection selector strip
    this._renderSectionsBar(secBar);

    const activeSec = this._activeSection();
    const d = activeSec ? activeSec.materials : whole;
    const { stonecutterSavings } = d.totals;

    // 2. Stonecutter badge
    if (scHint) {
      if (stonecutterSavings > 0) {
        scHint.textContent = this.useStonecutter
          ? `Saves ${stonecutterSavings.toLocaleString()} blocks vs Crafting Table`
          : `Turning Stonecutter on saves ${stonecutterSavings.toLocaleString()} blocks!`;
        scHint.className = 'mat-sc-badge ' + (this.useStonecutter ? 'saved' : 'warn');
      } else {
        scHint.textContent = '1:1 stone stairs, walls & 1:2 slabs';
        scHint.className = 'mat-sc-badge';
      }
    }

    // 3. KPIs (slot-accurate Shulker & Chest counts!)
    this._renderKPIs(kpi, activeSec, d);

    // 4. Survival Prep Kit + 9-Slot Hotbar banner
    this._renderPrepBar(prepBar, activeSec, d);

    // 5. Mode-specific content
    if (this.mode === 'packer') {
      if (filtersRow) filtersRow.hidden = true;
      if (catsEl) { catsEl.innerHTML = ''; catsEl.hidden = true; }
      if (formsEl) { formsEl.innerHTML = ''; formsEl.hidden = true; }
      this._renderPackerView(grid);
    } else if (this.mode === 'sections') {
      if (filtersRow) filtersRow.hidden = true;
      if (catsEl) { catsEl.innerHTML = ''; catsEl.hidden = true; }
      if (formsEl) { formsEl.innerHTML = ''; formsEl.hidden = true; }
      this._renderSectionsOverview(grid);
    } else {
      if (filtersRow) filtersRow.hidden = false;
      if (catsEl) catsEl.hidden = false;
      this._renderItemCardsView(grid, catsEl, formsEl, d);
    }
  }

  _renderSectionsBar(secBar) {
    if (!secBar) return;
    if (this.sections.length <= 1) {
      secBar.hidden = true;
      secBar.innerHTML = '';
      return;
    }
    secBar.hidden = false;
    secBar.innerHTML = '';

    const lbl = document.createElement('span');
    lbl.className = 'ms-label';
    lbl.textContent = 'Section:';
    secBar.appendChild(lbl);

    const useRaw = this.mode === 'survival' || (this.mode === 'packer' && this.packerItemMode === 'survival');

    const allBtn = document.createElement('button');
    allBtn.type = 'button';
    allBtn.className = 'ms-pill' + (this.selectedPartIndex === null ? ' active' : '');
    const wt = this.data.totals;
    const allSh = useRaw ? wt.shulkersSurvival : wt.shulkersPlaced;
    allBtn.innerHTML = `<span>All Sections</span><small>${wt.uniquePlaced} types · ${allSh} shulk</small>`;
    allBtn.title = `Whole build across all ${this.sections.length} sections (${wt.placed.toLocaleString()} placed blocks, ${wt.uniquePlaced} unique incl. slabs/stairs/walls)`;
    allBtn.onclick = () => this.setSelectedSection(null);
    secBar.appendChild(allBtn);

    for (const sec of this.sections) {
      const btn = document.createElement('button');
      btn.type = 'button';
      const isSel = this.selectedPartIndex === sec.partIndex;
      btn.className = 'ms-pill' + (isSel ? ' active' : '');
      const t = sec.materials.totals;
      const sh = useRaw ? t.shulkersSurvival : t.shulkersPlaced;
      const yTxt = sec.yMin === sec.yMax ? `y${sec.yMin + 1}` : `y${sec.yMin + 1}–${sec.yMax + 1}`;
      const formTxt = formatFormBreakdown(t.forms);
      btn.innerHTML = `<i class="pc-dye" style="background:${sec.dye.hex}"></i><span>${escHtml(sec.name)}</span><small>${t.uniquePlaced} types · ${sh} shulk</small>`;
      btn.title = `${sec.name} (${yTxt}): ${t.placed.toLocaleString()} placed blocks, ${t.uniquePlaced} unique (${formTxt || 'blocks'}), ${plural(sh, 'shulker')}.`;
      btn.onclick = () => this.setSelectedSection(sec.partIndex);
      secBar.appendChild(btn);
    }
  }

  _renderKPIs(kpi, activeSec, d) {
    const gathered = this.getGathered();
    const t = d.totals;
    const isPlaced = this.mode === 'placed' || this.mode === 'sections' || (this.mode === 'packer' && this.packerItemMode === 'placed');
    const primaryCount = isPlaced ? t.placed : t.rawBlocks;
    const primarySlots = isPlaced ? t.slotsPlaced : t.slotsSurvival;
    const primaryShulkers = isPlaced ? t.shulkersPlaced : t.shulkersSurvival;
    const primaryDoubleChests = isPlaced ? t.doubleChestsPlaced : t.doubleChestsSurvival;
    const scopeName = activeSec ? activeSec.name : 'Whole Build';
    const dims = this.getDims();
    const dimsTxt = activeSec
      ? `y${activeSec.yMin + 1}–${activeSec.yMax + 1} (${activeSec.activeLayers} active layers)`
      : (dims ? `${dims[0]} × ${dims[1]} × ${dims[2]} build` : '');
    const formTxt = formatFormBreakdown(t.forms);

    // 4th KPI adapts cleanly to the active tab mode
    let kpi4Html = '';
    if (this.mode === 'packer') {
      const plan = packSectionsIntoContainers(this.sections, this.data, {
        container: this.packerContainer,
        mode: this.packerItemMode,
        strategy: this.packerStrategy,
        selectedPartIndex: this.selectedPartIndex,
      });
      const allBoxes = plan.groups.flatMap((g) => g.containers);
      const packedCount = allBoxes.filter((b) => gathered.has(this._packCheckKey(b))).length;
      const pct = allBoxes.length ? Math.round((packedCount / allBoxes.length) * 100) : 0;
      const cName = this.packerContainer === 'double_chest' ? 'Double Chests' : this.packerContainer === 'chest' ? 'Chests' : 'Shulker Boxes';
      kpi4Html = `
        <div class="mat-kpi mat-kpi-prog">
          <span class="mk-lbl">${cName} packed</span>
          <b class="mk-val">${packedCount} / ${allBoxes.length} <small>(${pct}%)</small></b>
          <div class="mat-prog-bar lg"><span style="width:${pct}%"></span></div>
          <small>${plan.utilizationPct}% slot fill across ${plan.totalSlots} stacks</small>
        </div>`;
    } else {
      const checkMode = this.mode === 'survival' ? 'survival' : 'placed';
      const allItems = checkMode === 'survival' ? d.survivalItems : d.placedItems;
      const doneItems = allItems.filter((it) => gathered.has(this._checkKey(it, checkMode))).length;
      const pct = allItems.length ? Math.round((doneItems / allItems.length) * 100) : 0;
      kpi4Html = `
        <div class="mat-kpi mat-kpi-prog">
          <span class="mk-lbl">${escHtml(scopeName)} progress</span>
          <b class="mk-val">${doneItems} / ${allItems.length} <small>(${pct}%)</small></b>
          <div class="mat-prog-bar lg"><span style="width:${pct}%"></span></div>
        </div>`;
    }

    const uniqueSub = isPlaced
      ? (formTxt ? `${formTxt} · ${t.uniqueRaw} raw` : `${t.uniqueRaw} raw resource types in Survival`)
      : `Crafts into ${t.uniquePlaced} placed${formTxt ? ` (${formTxt})` : ''}`;

    kpi.innerHTML = `
      <div class="mat-kpi">
        <span class="mk-lbl">${isPlaced ? 'Placed blocks' : 'Raw resources'} · ${escHtml(scopeName)}</span>
        <b class="mk-val">${primaryCount.toLocaleString()}</b>
        <small>${plural(primarySlots, 'inventory slot')} · ${dimsTxt}</small>
      </div>
      <div class="mat-kpi">
        <span class="mk-lbl">Exact Containers Needed</span>
        <b class="mk-val">${primaryShulkers} <small>shulker${primaryShulkers === 1 ? '' : 's'}</small></b>
        <small>or ${plural(primaryDoubleChests, 'Double Chest')} · ${primarySlots} real slots (${formatShulkers(primaryCount)} vol.)</small>
      </div>
      <div class="mat-kpi">
        <span class="mk-lbl">${isPlaced ? 'Unique Placed Blocks' : 'Unique Raw Resources'}</span>
        <b class="mk-val">${isPlaced ? t.uniquePlaced : t.uniqueRaw}</b>
        <small>${uniqueSub}</small>
      </div>
      ${kpi4Html}`;
  }

  _renderPrepBar(prepBar, activeSec, d) {
    if (!prepBar) return;
    const v = this.getVoxels ? this.getVoxels() : null;
    const maxHeight = activeSec ? (activeSec.yMax + 1) : (v ? v.H : 0);
    const scopeName = activeSec ? activeSec.name : 'Whole Build';
    const prep = computeSurvivalPrep(d, {
      useStonecutter: this.useStonecutter,
      maxHeight,
      sectionName: scopeName,
    });
    const hotbar = activeSec ? activeSec.hotbar : d.placedItems.slice(0, 9);

    prepBar.hidden = false;

    const badges = [];
    if (prep.smeltTotal > 0) {
      const topSmelt = prep.smeltItems.slice(0, 2).map((s) => `${s.name} (${s.smeltOps})`).join(', ');
      badges.push(`<span class="prep-chip smelt" title="Furnace smelting needed for: ${escHtml(topSmelt)}">🔥 Smelt ${prep.smeltTotal.toLocaleString()}: <b>${prep.coalNeeded}</b> Coal · <b>${prep.blazeRodsNeeded}</b> Blaze Rods · <b>${prep.lavaBucketsNeeded}</b> Lava</span>`);
    }
    if (prep.needsSilkTouch) {
      badges.push(`<span class="prep-chip silk" title="Blocks benefiting from Silk Touch: ${escHtml(prep.silkTouchBlocks.join(', '))}">✨ Silk Touch (${prep.silkTouchBlocks.slice(0, 3).join(', ')}${prep.silkTouchBlocks.length > 3 ? ` +${prep.silkTouchBlocks.length - 3}` : ''})</span>`);
    }
    if (prep.scaffoldingBlocks > 0) {
      badges.push(`<span class="prep-chip scaff" title="Build reaches y +${maxHeight}">🪜 ~${formatStacks(prep.scaffoldingBlocks)} Scaffolding (y +${maxHeight})${prep.highAltitude ? ' + Water Bucket' : ''}</span>`);
    }
    if (prep.workstations.length) {
      badges.push(`<span class="prep-chip stations" title="Recommended workstations to place at your build site">🛠 ${escHtml(prep.workstations.join(' · '))}</span>`);
    }

    // Build authentic 9-slot Minecraft Hotbar quick-load strip
    const slotsHtml = Array.from({ length: 9 }, (_, i) => {
      const it = hotbar[i];
      if (!it) {
        return `<div class="hb-slot empty" title="Slot ${i + 1}: Empty (tools / scaffolding / food)"><span class="hb-num">${i + 1}</span></div>`;
      }
      const stackNum = it.count >= 64 ? '64' : String(it.count);
      return `<div class="hb-slot" title="Hotbar ${i + 1}: ${escHtml(it.name)} — ${it.count.toLocaleString()} total (${formatStacks(it.count)}) in ${escHtml(scopeName)}">
        <span class="hb-num">${i + 1}</span>
        ${mcIconHTML(it, 26)}
        <span class="hb-qty">${stackNum}</span>
      </div>`;
    }).join('');

    prepBar.innerHTML = `
      <div class="prep-kit-col">
        <div class="prep-title">🧭 Survival Prep Kit <small>for ${escHtml(scopeName)}</small></div>
        <div class="prep-chips">${badges.join('') || '<span class="prep-chip">Ready to build — no smelting or special tools required.</span>'}</div>
      </div>
      <div class="prep-hotbar-col">
        <div class="prep-title">🎮 Recommended Hotbar <small>Top ${hotbar.length} blocks in ${escHtml(scopeName)}</small></div>
        <div class="mc-hotbar">${slotsHtml}</div>
      </div>`;
  }

  _renderItemCardsView(grid, catsEl, formsEl, d) {
    grid.className = 'mat-grid';
    const gathered = this.getGathered();
    const allItems = this.mode === 'survival' ? d.survivalItems : d.placedItems;

    // Category filter pills
    if (catsEl) {
      const catCounts = new Map();
      for (const it of allItems) catCounts.set(it.category, (catCounts.get(it.category) || 0) + 1);
      const cats = ['all', 'Stone & Masonry', 'Wood & Timber', 'Glass & Lighting', 'Metal & Hardware']
        .filter((c) => c === 'all' || catCounts.has(c));
      if (!cats.includes(this.category)) this.category = 'all';
      catsEl.innerHTML = '';
      for (const c of cats) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'mat-cat-btn' + (this.category === c ? ' active' : '');
        const n = c === 'all' ? allItems.length : catCounts.get(c);
        b.innerHTML = `${escHtml(c === 'all' ? 'All' : c)} <small>${n}</small>`;
        b.onclick = () => { this.category = c; this.renderTab(); };
        catsEl.appendChild(b);
      }
    }

    // Block Form filter pills (Full, Slabs, Stairs, Walls & Fences, Details) in Placed Blocks mode
    if (formsEl) {
      if (this.mode !== 'placed') {
        formsEl.hidden = true;
        formsEl.innerHTML = '';
      } else {
        const ft = (d.totals.forms && d.totals.forms.types) || { full: 0, slab: 0, stair: 0, wall: 0, fence: 0, detail: 0 };
        const defs = [
          ['all', 'All Forms', allItems.length],
          ['full', 'Full', ft.full || 0],
          ['slab', 'Slabs', ft.slab || 0],
          ['stair', 'Stairs', ft.stair || 0],
          ['wall', 'Walls & Fences', (ft.wall || 0) + (ft.fence || 0)],
          ['detail', 'Details', ft.detail || 0],
        ].filter(([key, , count]) => key === 'all' || count > 0);
        if (defs.length <= 2) {
          this.formFilter = 'all';
          formsEl.hidden = true;
          formsEl.innerHTML = '';
        } else {
          if (!defs.some(([k]) => k === this.formFilter)) this.formFilter = 'all';
          formsEl.hidden = false;
          formsEl.innerHTML = '';
          const lbl = document.createElement('span');
          lbl.className = 'mat-forms-lbl';
          lbl.textContent = 'Form:';
          formsEl.appendChild(lbl);
          for (const [key, label, count] of defs) {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'pal-form-btn' + (this.formFilter === key ? ' active' : '');
            b.innerHTML = `${escHtml(label)} <small>${count}</small>`;
            b.onclick = () => { this.formFilter = key; this.renderTab(); };
            formsEl.appendChild(b);
          }
        }
      }
    }

    // Filter items
    const filtered = allItems.filter((it) => {
      if (this.category !== 'all' && it.category !== this.category) return false;
      if (this.mode === 'placed') {
        const form = it.form || blockForm(it.id);
        if (!this._matchesFormFilter(form)) return false;
      }
      if (this.hideGathered && gathered.has(this._checkKey(it))) return false;
      if (this.query) {
        const formLbl = this.mode === 'placed' ? blockFormLabel(it.form || blockForm(it.id)).toLowerCase() : '';
        const inName = it.name.toLowerCase().includes(this.query) || it.id.toLowerCase().includes(this.query) || formLbl.includes(this.query);
        const inUses = this.mode === 'survival' && it.usedFor.some((u) => u.label.toLowerCase().includes(this.query));
        if (!inName && !inUses) return false;
      }
      return true;
    });

    grid.innerHTML = '';
    if (!filtered.length) {
      grid.innerHTML = '<div class="mat-empty">No matching materials.</div>';
      return;
    }

    for (const item of filtered) {
      const ck = this._checkKey(item);
      const checked = gathered.has(ck);
      const card = document.createElement('article');
      card.className = 'mat-card' + (checked ? ' gathered' : '') + (this.mode === 'placed' ? ' placed-card' : '');

      if (this.mode === 'survival') {
        const slots = Math.ceil(item.totalRaw / 64);
        const usesHtml = item.usedFor.map((u) => {
          const uIcon = mcIconHTML(blockTextureInfo(u.id), 20);
          const extra = u.leftover > 0 ? ` <span class="mc-extra">(+${u.leftover} spare)</span>` : '';
          const altHint = (u.craftTableRaw && u.stonecutterRaw && u.craftTableRaw > u.stonecutterRaw)
            ? (this.useStonecutter
              ? ` · <span class="mc-alt">Table: ${u.craftTableRaw}</span>`
              : ` · <span class="mc-alt">Stonecutter: ${u.stonecutterRaw}</span>`)
            : '';
          return `
            <div class="mc-recipe-row">
              ${uIcon}
              <div class="mc-recipe-main">
                <div class="mc-recipe-top">
                  <span class="mc-out"><b>${u.placedCount.toLocaleString()}</b> ${escHtml(u.label)}</span>
                  <span class="mc-arrow">←</span>
                  <span class="mc-in"><b>${u.rawUsed.toLocaleString()}</b> ${escHtml(u.unit)}</span>
                </div>
                <div class="mc-recipe-sub">${escHtml(u.method)}${extra}${altHint}</div>
              </div>
            </div>`;
        }).join('');

        card.innerHTML = `
          <div class="mat-card-head">
            <label class="mat-card-chk" title="Mark as gathered"><input type="checkbox" ${checked ? 'checked' : ''} /></label>
            ${mcIconHTML(item, 44)}
            <div class="mat-card-title">
              <div class="mat-card-name"><b>${escHtml(item.name)}</b><span class="mat-cat-tag">${escHtml(item.category)}</span></div>
              <div class="mat-card-nums">
                <span class="mat-big">${item.totalRaw.toLocaleString()}</span>
                <span class="mat-unit">${escHtml(item.unit)}</span>
                <span class="mat-stacks">${item.stacksText}</span>
                <span class="mat-shulk">${plural(slots, 'slot')}</span>
              </div>
            </div>
          </div>
          ${item.planksNote ? `<div class="mat-planks-note">🪵 ${escHtml(item.planksNote)}</div>` : ''}
          <div class="mc-recipes">${usesHtml}</div>`;
      } else {
        const slots = Math.ceil(item.count / 64);
        const form = item.form || blockForm(item.id);
        card.innerHTML = `
          <div class="mat-card-head">
            <label class="mat-card-chk" title="Mark as gathered"><input type="checkbox" ${checked ? 'checked' : ''} /></label>
            ${mcIconHTML(item, 44)}
            <div class="mat-card-title">
              <div class="mat-card-name">
                <b>${escHtml(item.name)}</b>
                <span class="mat-card-tags">${formTagHtml(form)}<span class="mat-cat-tag">${escHtml(item.category)}</span></span>
              </div>
              <div class="mat-card-nums">
                <span class="mat-big">${item.count.toLocaleString()}</span>
                <span class="mat-stacks">${item.stacksText}</span>
                <span class="mat-shulk">${plural(slots, 'slot')}</span>
                ${this.onRequestSwap ? '<button type="button" class="mat-card-swap" title="Swap this block across the entire build">⇄ Swap</button>' : ''}
              </div>
            </div>
          </div>`;
        const swBtn = card.querySelector('.mat-card-swap');
        if (swBtn) {
          swBtn.onclick = (e) => {
            e.stopPropagation();
            this.onRequestSwap(item.id);
          };
        }
      }

      const chk = card.querySelector('input[type="checkbox"]');
      chk.onchange = () => this.toggleGathered(ck);
      card.querySelector('.mat-card-head').onclick = (e) => {
        if (e.target.tagName === 'INPUT' || e.target.closest('label') || e.target.closest('button')) return;
        chk.checked = !chk.checked;
        this.toggleGathered(ck);
      };
      grid.appendChild(card);
    }
  }

  _renderPackerView(grid) {
    grid.className = 'mat-packer-wrap';
    grid.innerHTML = '';

    const plan = packSectionsIntoContainers(this.sections, this.data, {
      container: this.packerContainer,
      mode: this.packerItemMode,
      strategy: this.packerStrategy,
      selectedPartIndex: this.selectedPartIndex,
    });

    if (!plan.groups.length) {
      grid.innerHTML = '<div class="mat-empty">No containers needed for this selection.</div>';
      return;
    }

    const gathered = this.getGathered();
    const contWord = this.packerContainer === 'double_chest' ? 'Double Chest' : this.packerContainer === 'chest' ? 'Chest' : 'Shulker Box';
    const showForms = this.packerItemMode === 'placed';
    let shownBoxes = 0;

    for (const group of plan.groups) {
      const visibleBoxes = group.containers.filter((box) => {
        if (this.hideGathered && gathered.has(this._packCheckKey(box))) return false;
        if (this.query) {
          const hitSec = group.name.toLowerCase().includes(this.query) || box.anvilName.toLowerCase().includes(this.query);
          const hitItem = box.itemTotals.some((it) => it.name.toLowerCase().includes(this.query) || it.id.toLowerCase().includes(this.query));
          if (!hitSec && !hitItem) return false;
        }
        return true;
      });
      if (!visibleBoxes.length) continue;
      shownBoxes += visibleBoxes.length;

      const secEl = document.createElement('section');
      secEl.className = 'packer-group';
      const yTxt = group.yMax >= group.yMin && group.partIndex !== null
        ? (group.yMin === group.yMax ? `y${group.yMin + 1}` : `y${group.yMin + 1}–${group.yMax + 1}`)
        : '';

      const gHead = document.createElement('div');
      gHead.className = 'pg-head';
      gHead.innerHTML = `
        <div class="pg-title">
          <span class="pg-dye" style="background:${group.dye.hex}" title="${escHtml(group.dye.name)} Dye"></span>
          <h3>${escHtml(group.name)}</h3>
          ${yTxt ? `<span class="pg-tag">${yTxt}</span>` : ''}
          <span class="pg-meta">${plural(group.totalContainers, contWord)} · ${group.uniqueTypes} unique blocks · ${group.totalSlots} slots (${group.totalItems.toLocaleString()} items) · <b>${escHtml(group.dye.name)}</b> Dye</span>
        </div>
        <div class="pg-actions">
          ${group.partIndex !== null && this.onJumpToSection ? '<button type="button" class="pg-jump-btn" title="Isolate this section in 3 · Layers">🧱 View in Layers</button>' : ''}
        </div>`;

      const jumpBtn = gHead.querySelector('.pg-jump-btn');
      if (jumpBtn) {
        jumpBtn.onclick = () => this.onJumpToSection(group.partIndex);
      }
      secEl.appendChild(gHead);

      const boxGrid = document.createElement('div');
      boxGrid.className = 'packer-boxes' + (this.packerContainer === 'double_chest' ? ' double-chest-grid' : '');

      for (const box of visibleBoxes) {
        const pk = this._packCheckKey(box);
        const isPacked = gathered.has(pk);
        const boxEl = document.createElement('article');
        boxEl.className = 'shulker-card' + (isPacked ? ' packed' : '');
        boxEl.style.setProperty('--shulk-hex', box.dye.hex);

        // Build exact 9×3 (27) or 9×6 (54) Minecraft inventory slot grid!
        const slotsHtml = Array.from({ length: box.capacity }, (_, idx) => {
          const s = box.slots[idx];
          if (!s) return `<div class="mc-slot empty" title="Empty slot (${idx + 1}/${box.capacity})"></div>`;
          const sForm = showForms ? (s.form || blockForm(s.id)) : 'full';
          const sFormTip = sForm !== 'full' ? ` [${blockFormLabel(sForm)}]` : '';
          return `<div class="mc-slot filled" title="Slot ${idx + 1}/${box.capacity}: ${escHtml(s.name)}${sFormTip} ×${s.qty}">
            ${mcIconHTML(s, 26)}
            <span class="mc-slot-qty">${s.qty}</span>
          </div>`;
        }).join('');

        // Compact unique-item breakdown inside this exact box
        const contentsHtml = box.itemTotals.map((it) => {
          const itForm = showForms ? (it.form || blockForm(it.id)) : 'full';
          return `
            <span class="sh-item" title="${escHtml(it.name)}: ${it.qty.toLocaleString()} (${formatStacks(it.qty)}) across ${plural(it.slots, 'slot')}">
              ${mcIconHTML(it, 15)}
              <span>${escHtml(it.name)}</span>
              ${formTagHtml(itForm)}
              <b>×${it.qty.toLocaleString()}</b>
            </span>`;
        }).join('');

        boxEl.innerHTML = `
          <div class="sh-head">
            <label class="sh-pack-chk" title="Mark this ${contWord} as packed in Survival">
              <input type="checkbox" ${isPacked ? 'checked' : ''} />
              <span class="sh-pack-lbl">${isPacked ? '✓ Packed' : 'Pack'}</span>
            </label>
            <div class="sh-title">
              <b>${escHtml(box.label)}</b>
              <small>${box.usedSlots} / ${box.capacity} slots · ${box.uniqueTypes} type${box.uniqueTypes === 1 ? '' : 's'} · ${box.totalItems.toLocaleString()} items</small>
            </div>
            <button type="button" class="sh-anvil-btn" title="Click to copy Anvil name for Minecraft">🏷 ${escHtml(box.anvilName)}</button>
          </div>
          <div class="mc-inv-grid ${this.packerContainer === 'double_chest' ? 'rows-6' : 'rows-3'}">${slotsHtml}</div>
          <div class="sh-contents">${contentsHtml}</div>`;

        const chk = boxEl.querySelector('.sh-pack-chk input');
        chk.onchange = () => this.toggleGathered(pk);

        const anvilBtn = boxEl.querySelector('.sh-anvil-btn');
        anvilBtn.onclick = async () => {
          try {
            await navigator.clipboard.writeText(box.anvilName);
            const orig = anvilBtn.textContent;
            anvilBtn.textContent = '✓ Copied Anvil name!';
            setTimeout(() => { anvilBtn.textContent = orig; }, 1200);
          } catch { /* ignore */ }
        };

        boxGrid.appendChild(boxEl);
      }

      secEl.appendChild(boxGrid);
      grid.appendChild(secEl);
    }

    if (!shownBoxes) {
      grid.innerHTML = '<div class="mat-empty">No matching containers (or all containers are marked Packed!).</div>';
    }
  }

  _renderSectionsOverview(grid) {
    grid.className = 'mat-sections-grid';
    grid.innerHTML = '';

    const list = this.selectedPartIndex !== null
      ? this.sections.filter((s) => s.partIndex === this.selectedPartIndex)
      : this.sections;

    const totalBuildPlaced = this.data ? this.data.totals.placed : 1;

    const filtered = list.filter((sec) => {
      if (!this.query) return true;
      if (sec.name.toLowerCase().includes(this.query)) return true;
      return sec.materials.placedItems.some((it) => it.name.toLowerCase().includes(this.query));
    });

    if (!filtered.length) {
      grid.innerHTML = '<div class="mat-empty">No matching sections.</div>';
      return;
    }

    for (const sec of filtered) {
      const t = sec.materials.totals;
      const pct = Math.max(1, Math.round((t.placed / Math.max(1, totalBuildPlaced)) * 100));
      const yTxt = sec.yMin === sec.yMax ? `Layer ${sec.yMin + 1}` : `Layers ${sec.yMin + 1}–${sec.yMax + 1} (${sec.activeLayers} active)`;
      const formTxt = formatFormBreakdown(t.forms);

      const card = document.createElement('article');
      card.className = 'sec-overview-card';
      card.style.setProperty('--shulk-hex', sec.dye.hex);

      // Show ALL unique blocks (full, slabs, stairs, walls, fences, details) used across all levels of this subsection!
      const uniqueBlocksHtml = sec.materials.placedItems.map((it) => {
        const form = it.form || blockForm(it.id);
        return `
          <span class="sec-blk-chip" title="${escHtml(it.name)} (${blockFormLabel(form)}): ${it.count.toLocaleString()} placed (${formatStacks(it.count)})">
            ${mcIconHTML(it, 16)}
            <span>${escHtml(it.name)}</span>
            ${formTagHtml(form)}
            <b>×${it.count.toLocaleString()}</b>
            ${it.count >= 64 ? `<small>${formatStacks(it.count)}</small>` : ''}
          </span>`;
      }).join('');

      card.innerHTML = `
        <div class="soc-head">
          <div class="soc-title">
            <span class="soc-num">${sec.orderIndex}</span>
            <span class="pg-dye" style="background:${sec.dye.hex}" title="${escHtml(sec.dye.name)} Shulker Kit"></span>
            <div>
              <h3>${escHtml(sec.name)}</h3>
              <small>${yTxt} · ${pct}% of build · <b>${escHtml(sec.dye.name)}</b> Shulker kit</small>
            </div>
          </div>
          <div class="soc-share-bar" title="${pct}% of total blocks"><span style="width:${pct}%"></span></div>
        </div>
        <div class="soc-stats">
          <div><span>Placed blocks</span><b>${t.placed.toLocaleString()}</b></div>
          <div><span>Unique types</span><b>${t.uniquePlaced}</b></div>
          <div><span>Raw Survival</span><b>${t.rawBlocks.toLocaleString()}</b></div>
          <div><span>Shulker boxes</span><b>${t.shulkersPlaced} <small>(${t.slotsPlaced} slots)</small></b></div>
        </div>
        <div class="soc-blocks-label">All ${t.uniquePlaced} unique blocks across all levels of ${escHtml(sec.name)}${formTxt ? ` (${formTxt})` : ''}:</div>
        <div class="soc-blocks">${uniqueBlocksHtml}</div>
        <div class="soc-actions">
          <button type="button" class="primary soc-pack">🧰 Pack ${t.shulkersPlaced} Shulker${t.shulkersPlaced === 1 ? '' : 's'}</button>
          <button type="button" class="soc-placed">🧱 Placed List</button>
          <button type="button" class="soc-gather">⛏ Raw Gather</button>
          ${this.onJumpToSection ? '<button type="button" class="soc-layers">📐 Build in Layers</button>' : ''}
        </div>`;

      card.querySelector('.soc-pack').onclick = () => this.focusSection(sec.partIndex, { mode: 'packer' });
      card.querySelector('.soc-placed').onclick = () => this.focusSection(sec.partIndex, { mode: 'placed' });
      card.querySelector('.soc-gather').onclick = () => this.focusSection(sec.partIndex, { mode: 'survival' });
      const layersBtn = card.querySelector('.soc-layers');
      if (layersBtn) layersBtn.onclick = () => this.onJumpToSection(sec.partIndex);

      grid.appendChild(card);
    }
  }

  async copyChecklist(btn) {
    if (!this.data || !this.data.totals.placed) return;
    const gathered = this.getGathered();
    const activeSec = this._activeSection();
    const d = activeSec ? activeSec.materials : this.data;
    const scopeLabel = activeSec ? ` — ${activeSec.name} (y${activeSec.yMin + 1}–${activeSec.yMax + 1})` : '';
    const lines = [];

    if (this.mode === 'packer') {
      const plan = packSectionsIntoContainers(this.sections, this.data, {
        container: this.packerContainer,
        mode: this.packerItemMode,
        strategy: this.packerStrategy,
        selectedPartIndex: this.selectedPartIndex,
      });
      const contWord = this.packerContainer === 'double_chest' ? 'Double Chest' : this.packerContainer === 'chest' ? 'Chest' : 'Shulker Box';
      lines.push(`# ${contWord} Packing Plan${scopeLabel} (${plan.totalContainers} containers · ${plan.totalSlots} slots)`);
      for (const g of plan.groups) {
        lines.push(`\n## ${g.name} [${g.dye.name} Dye — ${g.totalContainers} ${contWord}(s)]`);
        for (const box of g.containers) {
          const mark = gathered.has(this._packCheckKey(box)) ? '[x]' : '[ ]';
          const itemsStr = box.itemTotals.map((it) => `${it.name} x${it.qty} (${formatStacks(it.qty)})`).join(', ');
          lines.push(`${mark} ${box.anvilName} (${box.usedSlots}/${box.capacity} slots): ${itemsStr}`);
        }
      }
    } else if (this.mode === 'sections') {
      lines.push('# Materials By Section (All Layers)');
      const list = activeSec ? [activeSec] : this.sections;
      for (const sec of list) {
        const t = sec.materials.totals;
        lines.push(`\n## ${sec.orderIndex}. ${sec.name} (y${sec.yMin + 1}–${sec.yMax + 1} · ${t.placed} blocks · ${t.uniquePlaced} unique · ${t.shulkersPlaced} shulkers)`);
        for (const it of sec.materials.placedItems) {
          lines.push(`- ${it.name}: ${it.count} (${it.stacksText})`);
        }
      }
    } else if (this.mode === 'survival') {
      lines.push(`# Survival Gathering List${scopeLabel} (${this.useStonecutter ? 'Stonecutter ON' : 'Crafting Table only'})`);
      for (const it of d.survivalItems) {
        const mark = gathered.has(this._checkKey(it, 'survival')) ? '[x]' : '[ ]';
        const uses = it.usedFor.map((u) => `${u.rawUsed} ${u.unit} -> ${u.placedCount} ${u.label}`).join('; ');
        lines.push(`${mark} ${it.name}: ${it.totalRaw} (${it.stacksText}) — ${uses}`);
      }
    } else {
      lines.push(`# Placed Blocks List${scopeLabel}`);
      for (const it of d.placedItems) {
        const mark = gathered.has(this._checkKey(it, 'placed')) ? '[x]' : '[ ]';
        lines.push(`${mark} ${it.name}: ${it.count} (${it.stacksText})`);
      }
    }

    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      const orig = btn.textContent;
      btn.dataset.flash = '1';
      btn.textContent = '✓ Copied!';
      if (window.showToast) window.showToast('✓ Checklist copied to clipboard');
      setTimeout(() => {
        delete btn.dataset.flash;
        btn.textContent = orig;
      }, 1600);
    } catch {
      alert('Could not copy to clipboard.');
    }
  }

  exportCSV() {
    const activeSec = this._activeSection();
    const summary = activeSec ? activeSec.summary : this.getSummary();
    const matData = activeSec ? activeSec.materials : this.data;
    if (!summary || !matData) return;
    const dims = this.getDims();
    const secSlug = activeSec ? `-${activeSec.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}` : '';
    const base = (dims ? `shape-layers-${dims.join('x')}` : 'shape-layers') + secSlug;
    const usePlaced = this.mode === 'placed' || this.mode === 'sections' || (this.mode === 'packer' && this.packerItemMode === 'placed');
    if (usePlaced) {
      download(`${base}-materials.csv`, materialList(summary), 'text/csv');
    } else {
      download(`${base}-survival-materials.csv`, survivalMaterialList(matData, this.useStonecutter), 'text/csv');
    }
    if (window.showToast) window.showToast(`⬇ Exported ${base}${usePlaced ? '-materials.csv' : '-survival-materials.csv'}`);
  }
}
