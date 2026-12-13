// Dedicated Litematica Export Studio + Direct `.minecraft/schematics` Folder Sync
// + Global Drag-and-Drop Schematic Importer (.litematic / .schem / .nbt).

import {
  MC_VERSIONS,
  DEFAULT_MC_VERSION,
  checkVersionCompatibility,
  toLitematic,
  toStructureNbt,
  toSchem,
  download,
} from './exporters.js';
import { computePartStats } from './manual.js';
import { idbGet, idbSet } from './store.js';

const $ = (id) => document.getElementById(id);

function escHtml(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function sanitizeFilename(name) {
  const clean = String(name || 'shape-layers-build')
    .trim()
    .replace(/[<>:"/\\|?*\x00-\x1f]+/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .toLowerCase();
  return clean || 'shape-layers-build';
}

function defaultSchematicsPath() {
  const ua = (typeof navigator !== 'undefined' && (navigator.userAgentData?.platform || navigator.platform || navigator.userAgent)) || '';
  if (/mac/i.test(ua)) return '~/Library/Application Support/minecraft/schematics';
  if (/linux/i.test(ua)) return '~/.minecraft/schematics';
  return '%appdata%\\.minecraft\\schematics';
}

const ORIGIN_HINTS = {
  corner: 'Spawns with the building\'s min corner (0, 0, 0) at your feet in Minecraft.',
  center: 'Stand in the center of your plot — the entire building centers around your feet!',
  front: 'Stand at the front doorway threshold — the building extends behind the front center.',
};

export class LitematicaView {
  constructor({
    getVoxels = () => null,
    getBuildName = () => 'Shape Layers Build',
    ensureVoxels = null,
    onImportFile = null,
  } = {}) {
    this.getVoxels = getVoxels;
    this.getBuildName = getBuildName;
    this.ensureVoxels = ensureVoxels;
    this.onImportFile = onImportFile;

    this.canPickFolder = typeof window !== 'undefined' && typeof window.showDirectoryPicker === 'function';
    this.dirHandle = null;
    this.dataVersion = DEFAULT_MC_VERSION.dataVersion;
    this.splitParts = true;
    this.originMode = 'center';
    this.rotateTurns = 0;
    this.selectedParts = new Set();
    this.partStats = [];
    this.lastVoxelsRef = null;
    this.pendingOpen = false;

    this._loadPrefs();
    this._bindUI();
    this._bindDragDrop();
    this._restoreDirHandle();
  }

  _loadPrefs() {
    try {
      const dv = parseInt(localStorage.getItem('shape-layers:mcDataVersion') || '', 10);
      if (MC_VERSIONS.some((v) => v.dataVersion === dv)) this.dataVersion = dv;
      const om = localStorage.getItem('shape-layers:litematicOrigin');
      if (om === 'corner' || om === 'center' || om === 'front') this.originMode = om;
      const sp = localStorage.getItem('shape-layers:litematicSplit');
      if (sp !== null) this.splitParts = sp === '1';
    } catch { /* ignore */ }
  }

  _savePrefs() {
    try {
      localStorage.setItem('shape-layers:mcDataVersion', String(this.dataVersion));
      localStorage.setItem('shape-layers:litematicOrigin', this.originMode);
      localStorage.setItem('shape-layers:litematicSplit', this.splitParts ? '1' : '0');
    } catch { /* ignore */ }
  }

  async _restoreDirHandle() {
    if (!this.canPickFolder) return;
    try {
      const saved = await idbGet('schematicsDir');
      if (saved && typeof saved.getFileHandle === 'function') {
        this.dirHandle = saved;
        this._renderFolderStatus();
      }
    } catch { /* ignore */ }
  }

  _bindUI() {
    const dlg = $('litematica-dialog');
    if (!dlg) return;

    // Populate Minecraft version dropdown
    const verSel = $('lit-mc-ver');
    if (verSel) {
      verSel.innerHTML = MC_VERSIONS.map((v) => `<option value="${v.dataVersion}">${escHtml(v.label)}</option>`).join('');
      verSel.value = String(this.dataVersion);
      verSel.onchange = () => {
        this.dataVersion = parseInt(verSel.value, 10) || DEFAULT_MC_VERSION.dataVersion;
        this._savePrefs();
        this._refreshSummary();
      };
    }

    // Populate OS schematics path helper
    const pathEl = $('lit-os-path');
    if (pathEl) pathEl.textContent = defaultSchematicsPath();
    const copyPathBtn = $('lit-copy-path');
    if (copyPathBtn) {
      copyPathBtn.onclick = async () => {
        try {
          await navigator.clipboard.writeText(defaultSchematicsPath());
          const orig = copyPathBtn.textContent;
          copyPathBtn.textContent = '✓ Copied';
          setTimeout(() => { copyPathBtn.textContent = orig; }, 1500);
        } catch { /* ignore */ }
      };
    }

    const splitChk = $('lit-split-parts');
    if (splitChk) {
      splitChk.checked = this.splitParts;
      splitChk.onchange = () => {
        this.splitParts = splitChk.checked;
        this._savePrefs();
        this._refreshSummary();
      };
    }

    const partsAll = $('lit-parts-all');
    if (partsAll) {
      partsAll.onclick = () => {
        this.selectedParts = new Set(this.partStats.map((p) => p.partIndex));
        this._renderPartsList();
        this._refreshSummary();
      };
    }
    const partsNone = $('lit-parts-none');
    if (partsNone) {
      partsNone.onclick = () => {
        this.selectedParts.clear();
        this._renderPartsList();
        this._refreshSummary();
      };
    }

    document.querySelectorAll('#lit-origin button').forEach((b) => {
      b.onclick = () => {
        this.originMode = b.dataset.origin;
        this._savePrefs();
        this._syncSegs();
      };
    });

    document.querySelectorAll('#lit-rotate button').forEach((b) => {
      b.onclick = () => {
        this.rotateTurns = parseInt(b.dataset.rot, 10) || 0;
        this._syncSegs();
        this._refreshSummary();
      };
    });

    const linkBtn = $('lit-link-folder');
    if (linkBtn) {
      linkBtn.onclick = () => this.linkFolder();
      if (!this.canPickFolder) linkBtn.hidden = true;
    }
    const unlinkBtn = $('lit-unlink-folder');
    if (unlinkBtn) {
      unlinkBtn.onclick = async () => {
        this.dirHandle = null;
        await idbSet('schematicsDir', null);
        this._renderFolderStatus();
      };
    }

    const saveDirectBtn = $('lit-save-direct');
    if (saveDirectBtn) saveDirectBtn.onclick = () => this.exportLitematic({ direct: true });
    const dlLitBtn = $('lit-download');
    if (dlLitBtn) dlLitBtn.onclick = () => this.exportLitematic({ direct: false });
    const dlSchemBtn = $('lit-dl-schem');
    if (dlSchemBtn) dlSchemBtn.onclick = () => this.exportOther('schem');
    const dlNbtBtn = $('lit-dl-nbt');
    if (dlNbtBtn) dlNbtBtn.onclick = () => this.exportOther('nbt');

    const closeBtn = $('lit-close');
    if (closeBtn) closeBtn.onclick = () => dlg.close();
  }

  _bindDragDrop() {
    const overlay = $('drop-overlay');
    if (!overlay || typeof window === 'undefined') return;
    let depth = 0;
    const isFileDrag = (e) => e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files');

    window.addEventListener('dragenter', (e) => {
      if (!isFileDrag(e)) return;
      e.preventDefault();
      depth++;
      overlay.hidden = false;
    });
    window.addEventListener('dragover', (e) => {
      if (!isFileDrag(e)) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'copy';
    });
    window.addEventListener('dragleave', () => {
      depth = Math.max(0, depth - 1);
      if (depth === 0) overlay.hidden = true;
    });
    window.addEventListener('drop', (e) => {
      depth = 0;
      overlay.hidden = true;
      if (!e.dataTransfer || !e.dataTransfer.files || !e.dataTransfer.files.length) return;
      const file = [...e.dataTransfer.files].find((f) => /\.(litematic|schem|schematic|nbt)$/i.test(f.name));
      if (!file) return;
      e.preventDefault();
      if (this.onImportFile) this.onImportFile(file);
    });
  }

  // Called by main.js whenever new voxels finish converting
  onVoxelsUpdated() {
    if (this.pendingOpen) {
      this.pendingOpen = false;
      this.open();
      return;
    }
    const dlg = $('litematica-dialog');
    if (dlg && dlg.open) this._populate();
  }

  open() {
    const v = this.getVoxels();
    if (!v) {
      if (this.ensureVoxels) {
        this.pendingOpen = true;
        this.ensureVoxels();
      }
      return;
    }
    this._populate();
    const dlg = $('litematica-dialog');
    if (dlg && !dlg.open) dlg.showModal();
  }

  _populate() {
    const v = this.getVoxels();
    if (!v) return;
    this.partStats = computePartStats(v).filter((p) => p.count > 0);
    if (this.lastVoxelsRef !== v) {
      this.lastVoxelsRef = v;
      this.selectedParts = new Set(this.partStats.map((p) => p.partIndex));
      const nameInput = $('lit-name');
      if (nameInput) nameInput.value = this.getBuildName() || 'Shape Layers Build';
    }
    const status = $('lit-status');
    if (status) { status.hidden = true; status.textContent = ''; }

    const verSel = $('lit-mc-ver');
    if (verSel) verSel.value = String(this.dataVersion);
    const splitChk = $('lit-split-parts');
    if (splitChk) {
      splitChk.checked = this.splitParts;
      splitChk.disabled = this.partStats.length <= 1;
    }

    this._syncSegs();
    this._renderPartsList();
    this._renderFolderStatus();
    this._refreshSummary();
  }

  _syncSegs() {
    document.querySelectorAll('#lit-origin button').forEach((b) => {
      b.classList.toggle('active', b.dataset.origin === this.originMode);
    });
    const hint = $('lit-origin-hint');
    if (hint) hint.textContent = ORIGIN_HINTS[this.originMode] || '';

    document.querySelectorAll('#lit-rotate button').forEach((b) => {
      b.classList.toggle('active', parseInt(b.dataset.rot, 10) === this.rotateTurns);
    });
  }

  _renderPartsList() {
    const wrap = $('lit-parts-wrap');
    const list = $('lit-parts-list');
    if (!wrap || !list) return;
    wrap.hidden = this.partStats.length <= 1;
    list.innerHTML = '';
    for (const p of this.partStats) {
      const checked = this.selectedParts.has(p.partIndex);
      const lbl = document.createElement('label');
      lbl.className = 'lit-part-chip' + (checked ? ' checked' : '');
      lbl.innerHTML = `<input type="checkbox" ${checked ? 'checked' : ''} /><span>${escHtml(p.name)}</span><small>${p.count.toLocaleString()}</small>`;
      const chk = lbl.querySelector('input');
      chk.onchange = () => {
        if (chk.checked) this.selectedParts.add(p.partIndex);
        else this.selectedParts.delete(p.partIndex);
        lbl.classList.toggle('checked', chk.checked);
        this._refreshSummary();
      };
      list.appendChild(lbl);
    }
  }

  _renderFolderStatus() {
    const pill = $('lit-folder-status');
    const linkBtn = $('lit-link-folder');
    const unlinkBtn = $('lit-unlink-folder');
    const directBtn = $('lit-save-direct');
    const dlBtn = $('lit-download');
    if (!pill) return;

    if (!this.canPickFolder) {
      pill.innerHTML = 'Browser download mode <small>(Chrome/Edge supports direct save to <code>schematics/</code>)</small>';
      pill.className = 'lit-folder-pill';
      if (unlinkBtn) unlinkBtn.hidden = true;
      if (directBtn) directBtn.hidden = true;
      if (dlBtn) dlBtn.classList.add('primary');
      return;
    }

    if (this.dirHandle) {
      pill.innerHTML = `✅ Linked folder: <b>${escHtml(this.dirHandle.name)}/</b>`;
      pill.className = 'lit-folder-pill linked';
      if (linkBtn) linkBtn.textContent = 'Change folder';
      if (unlinkBtn) unlinkBtn.hidden = false;
      if (directBtn) { directBtn.hidden = false; directBtn.textContent = `⚡ Save directly to ${this.dirHandle.name}/`; }
      if (dlBtn) dlBtn.classList.remove('primary');
    } else {
      pill.innerHTML = 'Not linked yet — link your Minecraft <code>schematics</code> folder once for 1-click saving.';
      pill.className = 'lit-folder-pill';
      if (linkBtn) linkBtn.textContent = '📁 Link schematics folder';
      if (unlinkBtn) unlinkBtn.hidden = true;
      if (directBtn) directBtn.hidden = true;
      if (dlBtn) dlBtn.classList.add('primary');
    }
  }

  _refreshSummary() {
    const v = this.getVoxels();
    const sumEl = $('lit-summary');
    const warnEl = $('lit-ver-warn');
    if (!v || !sumEl) return;

    const activeParts = this.partStats.filter((p) => this.selectedParts.has(p.partIndex));
    const blocks = activeParts.reduce((s, p) => s + p.count, 0);
    const regions = this.splitParts && this.partStats.length > 1 ? activeParts.length : (activeParts.length ? 1 : 0);
    const dims = (this.rotateTurns & 1) ? [v.D, v.H, v.W] : [v.W, v.H, v.D];
    const verInfo = MC_VERSIONS.find((x) => x.dataVersion === this.dataVersion) || DEFAULT_MC_VERSION;

    sumEl.innerHTML = `<b>${dims.join(' × ')}</b> blocks · <b>${blocks.toLocaleString()}</b> placed · ` +
      `<b>${regions}</b> ${regions === 1 ? 'region' : 'toggleable sub-regions'} · Format v${verInfo.litematicVersion} (MC ${verInfo.id})`;

    if (warnEl) {
      const compat = checkVersionCompatibility(v, this.dataVersion);
      warnEl.hidden = compat.ok;
      warnEl.textContent = compat.warnings.join(' ');
    }

    const disableExport = blocks === 0;
    const directBtn = $('lit-save-direct');
    const dlBtn = $('lit-download');
    if (directBtn) directBtn.disabled = disableExport;
    if (dlBtn) dlBtn.disabled = disableExport;
  }

  async linkFolder() {
    if (!this.canPickFolder) return;
    try {
      const handle = await window.showDirectoryPicker({ id: 'litematica-schematics', mode: 'readwrite' });
      this.dirHandle = handle;
      await idbSet('schematicsDir', handle);
      this._renderFolderStatus();
      this._showStatus(`Linked "${handle.name}/" — click Save directly to drop .litematic files straight into Minecraft!`, 'ok');
    } catch (err) {
      if (err && err.name === 'AbortError') return;
      this._showStatus('Could not link folder: ' + (err?.message || err), 'err');
    }
  }

  _showStatus(msg, kind = 'ok') {
    const el = $('lit-status');
    if (!el) return;
    el.textContent = msg;
    el.className = 'lit-status ' + kind;
    el.hidden = false;
  }

  _currentOptions() {
    const nameInput = $('lit-name');
    const name = (nameInput && nameInput.value.trim()) || this.getBuildName() || 'Shape Layers Build';
    return {
      name,
      author: 'Shape Layers',
      dataVersion: this.dataVersion,
      splitParts: this.splitParts && this.partStats.length > 1,
      includeParts: this.partStats.length > 1 ? [...this.selectedParts] : null,
      originMode: this.originMode,
      rotateTurns: this.rotateTurns,
    };
  }

  async exportLitematic({ direct = false } = {}) {
    const v = this.getVoxels();
    if (!v) return;
    const opts = this._currentOptions();
    const filename = `${sanitizeFilename(opts.name)}.litematic`;

    try {
      const blob = await toLitematic(v, opts);
      if (direct && this.dirHandle) {
        let perm = await this.dirHandle.queryPermission({ mode: 'readwrite' });
        if (perm !== 'granted') perm = await this.dirHandle.requestPermission({ mode: 'readwrite' });
        if (perm !== 'granted') {
          download(filename, blob);
          this._showStatus(`Folder permission declined — downloaded "${filename}" instead.`, 'warn');
          return;
        }
        const fh = await this.dirHandle.getFileHandle(filename, { create: true });
        const writable = await fh.createWritable();
        await writable.write(blob);
        await writable.close();
        this._showStatus(`✅ Saved "${filename}" directly into ${this.dirHandle.name}/ — in Minecraft press M → Load Schematics!`, 'ok');
        if (window.showToast) window.showToast(`✓ Saved "${filename}" to ${this.dirHandle.name}/`);
      } else {
        download(filename, blob);
        this._showStatus(`⬇ Downloaded "${filename}" (${(blob.size / 1024).toFixed(1)} KB). Drop it into ${defaultSchematicsPath()} and press M in Minecraft.`, 'ok');
        if (window.showToast) window.showToast(`⬇ Downloaded ${filename}`);
      }
    } catch (err) {
      this._showStatus('Export failed: ' + (err?.message || err), 'err');
    }
  }

  async exportOther(format) {
    const v = this.getVoxels();
    if (!v) return;
    const opts = this._currentOptions();
    const base = sanitizeFilename(opts.name);
    try {
      if (format === 'nbt') {
        const blob = await toStructureNbt(v, opts);
        download(`${base}.nbt`, blob);
        this._showStatus(`⬇ Downloaded "${base}.nbt" for Create Mod / Structure Blocks / Litematica.`, 'ok');
        if (window.showToast) window.showToast(`⬇ Downloaded ${base}.nbt`);
      } else {
        const blob = await toSchem(v, opts.dataVersion);
        download(`${base}.schem`, blob);
        this._showStatus(`⬇ Downloaded "${base}.schem" for WorldEdit / Litematica.`, 'ok');
        if (window.showToast) window.showToast(`⬇ Downloaded ${base}.schem`);
      }
    } catch (err) {
      this._showStatus('Export failed: ' + (err?.message || err), 'err');
    }
  }
}
