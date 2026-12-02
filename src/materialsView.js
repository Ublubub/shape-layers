// Materials Tab + Upgraded Sidebar Materials Panel controller:
// - Displays authentic vanilla Minecraft 1.21.4 block/item textures (with shape clipping & color fallback)
// - Two synchronized modes: "Placed Blocks" & "⛏ Survival Gathering" (with Stonecutter vs Crafting Table math)
// - Interactive gathered checklist persisted via callbacks, search, category filters, Copy & CSV export

import { computeMaterials, mcIconHTML, blockTextureInfo, formatShulkers } from './materials.js';
import { download, materialList, survivalMaterialList } from './exporters.js';

const $ = (id) => document.getElementById(id);

function escHtml(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export class MaterialsView {
  constructor({ getSummary = () => null, getDims = () => null, getGathered = () => new Set(), onGatheredChange = null, onOpenTab = null } = {}) {
    this.getSummary = getSummary;
    this.getDims = getDims;
    this.getGathered = getGathered;
    this.onGatheredChange = onGatheredChange;
    this.onOpenTab = onOpenTab;

    this.mode = 'survival'; // 'survival' | 'placed'
    this.useStonecutter = true;
    this.category = 'all';
    this.query = '';
    this.hideGathered = false;
    this.data = null;

    this._loadPrefs();
    this._bindUI();
  }

  _loadPrefs() {
    try {
      const m = localStorage.getItem('shape-layers:matMode');
      if (m === 'survival' || m === 'placed') this.mode = m;
      const sc = localStorage.getItem('shape-layers:stonecutter');
      if (sc !== null) this.useStonecutter = sc === '1';
    } catch { /* ignore */ }
  }

  _savePrefs() {
    try {
      localStorage.setItem('shape-layers:matMode', this.mode);
      localStorage.setItem('shape-layers:stonecutter', this.useStonecutter ? '1' : '0');
    } catch { /* ignore */ }
  }

  _bindUI() {
    // Sidebar mode switcher + stonecutter toggle + expand button
    document.querySelectorAll('#sb-mat-mode button').forEach((b) => {
      b.onclick = () => this.setMode(b.dataset.mmode);
    });
    const sbSc = $('sb-mat-stonecutter');
    if (sbSc) sbSc.onchange = (e) => this.setStonecutter(e.target.checked);
    const expandBtn = $('btn-expand-materials');
    if (expandBtn) expandBtn.onclick = () => this.onOpenTab && this.onOpenTab();

    // Full Materials Tab controls
    document.querySelectorAll('#mat-tab-mode button').forEach((b) => {
      b.onclick = () => this.setMode(b.dataset.mmode);
    });
    const tabSc = $('mat-tab-stonecutter');
    if (tabSc) tabSc.onchange = (e) => this.setStonecutter(e.target.checked);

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
  }

  setMode(mode) {
    if (mode !== 'survival' && mode !== 'placed') return;
    this.mode = mode;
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
    this.data = computeMaterials(this.getSummary(), { useStonecutter: this.useStonecutter });
    this.render();
  }

  render() {
    this._syncControls();
    this.renderSidebar();
    this.renderTab();
  }

  _syncControls() {
    document.querySelectorAll('#sb-mat-mode button, #mat-tab-mode button').forEach((b) => {
      b.classList.toggle('active', b.dataset.mmode === this.mode);
    });
    const sbSc = $('sb-mat-stonecutter');
    if (sbSc) sbSc.checked = this.useStonecutter;
    const sbScWrap = $('sb-mat-sc-wrap');
    if (sbScWrap) sbScWrap.hidden = this.mode !== 'survival';

    const tabSc = $('mat-tab-stonecutter');
    if (tabSc) tabSc.checked = this.useStonecutter;
    const tabScWrap = $('mat-tab-sc-wrap');
    if (tabScWrap) tabScWrap.hidden = this.mode !== 'survival';
  }

  _checkKey(item) {
    return `${this.mode}:${item.id}`;
  }

  renderSidebar() {
    const statsEl = $('stats');
    const ul = $('materials');
    if (!statsEl || !ul) return;
    ul.innerHTML = '';

    const d = this.data;
    if (!d || !d.totals.placed) {
      statsEl.textContent = 'Convert your build to see materials.';
      return;
    }

    const { placed, rawBlocks, stonecutterSavings } = d.totals;
    const gathered = this.getGathered();
    const list = this.mode === 'survival' ? d.survivalItems : d.placedItems;
    const doneCount = list.filter((it) => gathered.has(this._checkKey(it))).length;

    if (this.mode === 'survival') {
      statsEl.innerHTML = `
        <b>${rawBlocks.toLocaleString()}</b> raw items to gather
        <small>≈ ${formatShulkers(rawBlocks)} shulkers · builds ${placed.toLocaleString()} placed pieces` +
        (stonecutterSavings > 0
          ? (this.useStonecutter
            ? ` · <span class="mat-save">Stonecutter saves ${stonecutterSavings.toLocaleString()}</span>`
            : ` · <span class="mat-warn">+${stonecutterSavings.toLocaleString()} without Stonecutter</span>`)
          : '') +
        `</small>
        <div class="mat-prog-bar"><span style="width:${list.length ? Math.round((doneCount / list.length) * 100) : 0}%"></span></div>`;
    } else {
      statsEl.innerHTML = `
        <b>${placed.toLocaleString()}</b> placed blocks
        <small>≈ ${formatShulkers(placed)} shulkers · ${d.totals.uniquePlaced} block types</small>
        <div class="mat-prog-bar"><span style="width:${list.length ? Math.round((doneCount / list.length) * 100) : 0}%"></span></div>`;
    }

    for (const item of list) {
      const ck = this._checkKey(item);
      const checked = gathered.has(ck);
      const li = document.createElement('li');
      li.className = 'mat-row' + (checked ? ' gathered' : '');

      const countVal = this.mode === 'survival' ? item.totalRaw : item.count;
      let subHtml = `<small>${item.stacksText}`;
      if (this.mode === 'survival') {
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
          <div class="mat-row-top"><b>${escHtml(item.name)}</b><span class="mat-qty">${countVal.toLocaleString()}</span></div>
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
    const catsEl = $('mat-tab-cats');
    const scHint = $('mat-sc-hint');
    if (!grid || !kpi) return;

    const d = this.data;
    if (!d || !d.totals.placed) {
      kpi.innerHTML = '';
      if (catsEl) catsEl.innerHTML = '';
      if (scHint) scHint.textContent = '';
      grid.innerHTML = '<div class="mat-empty">No blocks converted yet. Pick a layout or shape a build to generate its material list.</div>';
      return;
    }

    const { placed, rawBlocks, stonecutterSavings, uniquePlaced, uniqueRaw } = d.totals;
    const gathered = this.getGathered();
    const allItems = this.mode === 'survival' ? d.survivalItems : d.placedItems;
    const doneItems = allItems.filter((it) => gathered.has(this._checkKey(it))).length;
    const pct = allItems.length ? Math.round((doneItems / allItems.length) * 100) : 0;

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

    const primaryCount = this.mode === 'survival' ? rawBlocks : placed;
    const primaryLabel = this.mode === 'survival' ? 'Total raw resources to gather' : 'Total placed blocks';
    const dims = this.getDims();
    const dimsTxt = dims ? `${dims[0]} × ${dims[1]} × ${dims[2]} build` : '';

    kpi.innerHTML = `
      <div class="mat-kpi">
        <span class="mk-lbl">${primaryLabel}</span>
        <b class="mk-val">${primaryCount.toLocaleString()}</b>
        <small>${Math.ceil(primaryCount / 64).toLocaleString()} stacks · ${dimsTxt}</small>
      </div>
      <div class="mat-kpi">
        <span class="mk-lbl">Shulker boxes</span>
        <b class="mk-val">${formatShulkers(primaryCount)}</b>
        <small>1 shulker = 27 stacks (1,728)</small>
      </div>
      <div class="mat-kpi">
        <span class="mk-lbl">${this.mode === 'survival' ? 'Resources to collect' : 'Distinct block types'}</span>
        <b class="mk-val">${this.mode === 'survival' ? uniqueRaw : uniquePlaced}</b>
        <small>${this.mode === 'survival' ? `Crafts into ${placed.toLocaleString()} placed pieces` : `${uniqueRaw} raw resource types in Survival`}</small>
      </div>
      <div class="mat-kpi mat-kpi-prog">
        <span class="mk-lbl">Collection progress</span>
        <b class="mk-val">${doneItems} / ${allItems.length} <small>(${pct}%)</small></b>
        <div class="mat-prog-bar lg"><span style="width:${pct}%"></span></div>
      </div>`;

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

    // Filter items
    const filtered = allItems.filter((it) => {
      if (this.category !== 'all' && it.category !== this.category) return false;
      if (this.hideGathered && gathered.has(this._checkKey(it))) return false;
      if (this.query) {
        const inName = it.name.toLowerCase().includes(this.query) || it.id.toLowerCase().includes(this.query);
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
                <span class="mat-shulk">${formatShulkers(item.totalRaw)} shulk</span>
              </div>
            </div>
          </div>
          ${item.planksNote ? `<div class="mat-planks-note">🪵 ${escHtml(item.planksNote)}</div>` : ''}
          <div class="mc-recipes">${usesHtml}</div>`;
      } else {
        card.innerHTML = `
          <div class="mat-card-head">
            <label class="mat-card-chk" title="Mark as gathered"><input type="checkbox" ${checked ? 'checked' : ''} /></label>
            ${mcIconHTML(item, 44)}
            <div class="mat-card-title">
              <div class="mat-card-name"><b>${escHtml(item.name)}</b><span class="mat-cat-tag">${escHtml(item.category)}</span></div>
              <div class="mat-card-nums">
                <span class="mat-big">${item.count.toLocaleString()}</span>
                <span class="mat-stacks">${item.stacksText}</span>
                <span class="mat-shulk">${formatShulkers(item.count)} shulk</span>
              </div>
            </div>
          </div>`;
      }

      const chk = card.querySelector('input[type="checkbox"]');
      chk.onchange = () => this.toggleGathered(ck);
      card.querySelector('.mat-card-head').onclick = (e) => {
        if (e.target.tagName === 'INPUT' || e.target.closest('label')) return;
        chk.checked = !chk.checked;
        this.toggleGathered(ck);
      };
      grid.appendChild(card);
    }
  }

  async copyChecklist(btn) {
    if (!this.data || !this.data.totals.placed) return;
    const gathered = this.getGathered();
    const lines = [];
    if (this.mode === 'survival') {
      lines.push(`# Survival Gathering List (${this.useStonecutter ? 'Stonecutter ON' : 'Crafting Table only'})`);
      for (const it of this.data.survivalItems) {
        const mark = gathered.has(this._checkKey(it)) ? '[x]' : '[ ]';
        const uses = it.usedFor.map((u) => `${u.rawUsed} ${u.unit} -> ${u.placedCount} ${u.label}`).join('; ');
        lines.push(`${mark} ${it.name}: ${it.totalRaw} (${it.stacksText}) — ${uses}`);
      }
    } else {
      lines.push('# Placed Blocks List');
      for (const it of this.data.placedItems) {
        const mark = gathered.has(this._checkKey(it)) ? '[x]' : '[ ]';
        lines.push(`${mark} ${it.name}: ${it.count} (${it.stacksText})`);
      }
    }
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      const orig = btn.textContent;
      btn.textContent = '✓ Copied!';
      setTimeout(() => { btn.textContent = orig; }, 1600);
    } catch {
      alert('Could not copy to clipboard.');
    }
  }

  exportCSV() {
    const summary = this.getSummary();
    if (!summary || !this.data) return;
    const dims = this.getDims();
    const base = dims ? `shape-layers-${dims.join('x')}` : 'shape-layers';
    if (this.mode === 'survival') {
      download(`${base}-survival-materials.csv`, survivalMaterialList(this.data, this.useStonecutter), 'text/csv');
    } else {
      download(`${base}-materials.csv`, materialList(summary), 'text/csv');
    }
  }
}
