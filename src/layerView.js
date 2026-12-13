import { BLOCKS, FULL, BOTTOM, TOP, STAIR, CUSTOM, stairInfo, blockLabel } from './blocks.js';
import { parseState, shapeFamily, stateMask, stateColor, stateLabel } from './blockstates.js';
import { cellRole, cellBlockKey, computeRunLengths, formatWorldCoords, computeMeasureStats, OUTLINE_FORMS, classifyOutlineForm, normalizeWorldRot, worldAxisInfo } from './manual.js';
import { blockTextureInfo } from './materials.js';

const tex2DCache = new Map();
function get2DTexture(url, onLoad) {
  if (!url || typeof Image === 'undefined') return null;
  let entry = tex2DCache.get(url);
  if (entry) {
    if (entry.state === 'ready') return entry.img;
    if (entry.state === 'loading' && onLoad) entry.waiters.add(onLoad);
    return null;
  }
  const img = new Image();
  img.crossOrigin = 'anonymous';
  entry = { img, state: 'loading', waiters: new Set(onLoad ? [onLoad] : []) };
  tex2DCache.set(url, entry);
  img.onload = () => {
    entry.state = 'ready';
    for (const fn of entry.waiters) fn();
    entry.waiters.clear();
  };
  img.onerror = () => {
    entry.state = 'err';
    entry.waiters.clear();
  };
  img.src = url;
  return null;
}

function drawBlockTex(ctx, blockId, dx, dy, dw, dh, onTexLoad, sub = null) {
  const info = blockTextureInfo(blockId);
  const img = info && info.texUrl ? get2DTexture(info.texUrl, onTexLoad) : null;
  if (!img || !img.naturalWidth) return false;
  const swFull = img.naturalWidth;
  const shFull = img.naturalHeight > img.naturalWidth ? img.naturalWidth : img.naturalHeight;
  const prev = ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled = false;
  if (sub) {
    ctx.drawImage(
      img,
      sub.sx * swFull, sub.sy * shFull, sub.sw * swFull, sub.sh * shFull,
      dx, dy, dw, dh,
    );
  } else {
    ctx.drawImage(img, 0, 0, swFull, shFull, dx, dy, dw, dh);
  }
  ctx.imageSmoothingEnabled = prev;
  return true;
}

const DIRS = { north: [0, -1], south: [0, 1], east: [1, 0], west: [-1, 0] };
function drawArrow(ctx, x, y, r, facing, color, outline = false) {
  const [dx, dy] = DIRS[facing];
  ctx.beginPath();
  ctx.moveTo(x + dx * r, y + dy * r);
  ctx.lineTo(x - dx * r * 0.6 - dy * r * 0.7, y - dy * r * 0.6 + dx * r * 0.7);
  ctx.lineTo(x - dx * r * 0.6 + dy * r * 0.7, y - dy * r * 0.6 - dx * r * 0.7);
  ctx.closePath();
  if (outline) {
    ctx.strokeStyle = 'rgba(0,0,0,0.72)';
    ctx.lineWidth = Math.max(1.5, r * 0.45);
    ctx.lineJoin = 'round';
    ctx.stroke();
  }
  ctx.fillStyle = color;
  ctx.fill();
}

// Shade a hex color by factor `f` (e.g. 1.12 for top face, 0.76 for right shadow face)
const shadeCache = new Map();
function shadeHex(hex, f) {
  const key = hex + '|' + f;
  let res = shadeCache.get(key);
  if (res) return res;
  const h = hex.startsWith('#') ? hex.slice(1) : hex;
  const n = parseInt(h.length === 3 ? h.replace(/./g, '$&$&') : h, 16);
  const r = Math.max(0, Math.min(255, Math.round(((n >> 16) & 255) * f)));
  const g = Math.max(0, Math.min(255, Math.round(((n >> 8) & 255) * f)));
  const b = Math.max(0, Math.min(255, Math.round((n & 255) * f)));
  res = `rgb(${r},${g},${b})`;
  if (shadeCache.size < 2048) shadeCache.set(key, res);
  return res;
}

// Draw one layer (top-down, north = up, x to the right, z downward) into a 2D context.
export function drawLayer(ctx, v, y, opts) {
  const {
    cs, ox = 0, oy = 0, ghost = true, grid = true, theme,
    filter = null, highlightKey = null, highlightForm = null,
    showCounts = false, hoverCell = null,
    showTextures = false, showFormBorders = false, onTexLoad = null,
  } = opts;
  const { W, D, kind, mat } = v;
  const WD = W * D;
  const base = y * WD;
  const useTex = showTextures && cs >= 8;
  const isLightTheme = theme === LIGHT_THEME;
  const hasSpotlight = !!(highlightKey || highlightForm);

  ctx.fillStyle = theme.bg;
  ctx.fillRect(ox, oy, W * cs, D * cs);

  // ghost of the layer below
  if (ghost && y > 0) {
    ctx.fillStyle = theme.ghost;
    const b = base - WD;
    for (let z = 0; z < D; z++) {
      for (let x = 0; x < W; x++) {
        const idx = b + x + z * W;
        if (!kind[idx]) continue;
        if (cellRole(v, idx, filter) === 'hidden') continue;
        ctx.fillRect(ox + x * cs, oy + z * cs, cs, cs);
      }
    }
  }

  for (let z = 0; z < D; z++) {
    for (let x = 0; x < W; x++) {
      const i = base + x + z * W;
      const k = kind[i];
      if (!k) continue;
      const role = cellRole(v, i, filter);
      if (role === 'hidden') continue;
      const px = ox + x * cs, py = oy + z * cs;

      // Context cells (already-built earlier phases or rest of building in isolate mode)
      if (role === 'context') {
        ctx.save();
        ctx.globalAlpha = 0.24;
        ctx.fillStyle = k === CUSTOM ? stateColor(v.custom[v.meta[i]]) : BLOCKS[mat[i]].color;
        ctx.fillRect(px, py, cs, cs);
        ctx.restore();
        continue;
      }

      const form = (showFormBorders || highlightForm) ? classifyOutlineForm(v, i) : null;
      const matchKey = !highlightKey || cellBlockKey(v, i) === highlightKey;
      const matchForm = !highlightForm || form === highlightForm;
      const isDimmed = hasSpotlight && !(matchKey && matchForm);
      const isSpotlight = hasSpotlight && !isDimmed;
      const col = k === CUSTOM ? stateColor(v.custom[v.meta[i]]) : BLOCKS[mat[i]].color;
      ctx.save();
      if (isDimmed) ctx.globalAlpha = 0.18;
      ctx.fillStyle = col;
      if (k === CUSTOM) {
        const st = parseState(v.custom[v.meta[i]]);
        const fam = shapeFamily(st.name);
        const h = cs / 2;
        if (fam === 'post') {
          const pw = st.name.endsWith('_wall') ? cs * 0.5 : st.name.endsWith('_fence') ? cs * 0.3 : cs * 0.2;
          const armW = st.name.endsWith('_wall') ? cs * 0.36 : cs * 0.16;
          const drawPart = (rx, ry, rw, rh) => {
            if (!useTex || !drawBlockTex(ctx, st.name, rx, ry, rw, rh, onTexLoad)) {
              ctx.fillRect(rx, ry, rw, rh);
            }
          };
          drawPart(px + h - pw / 2, py + h - pw / 2, pw, pw);
          if (st.props.north && st.props.north !== 'none' && st.props.north !== 'false') drawPart(px + h - armW / 2, py, armW, h);
          if (st.props.south && st.props.south !== 'none' && st.props.south !== 'false') drawPart(px + h - armW / 2, py + h, armW, h);
          if (st.props.west && st.props.west !== 'none' && st.props.west !== 'false') drawPart(px, py + h - armW / 2, h, armW);
          if (st.props.east && st.props.east !== 'none' && st.props.east !== 'false') drawPart(px + h, py + h - armW / 2, h, armW);
        } else if (fam === 'small') {
          const r = cs * 0.26;
          if (!useTex || !drawBlockTex(ctx, st.name, px + h - r, py + h - r, r * 2, r * 2, onTexLoad)) {
            ctx.beginPath(); ctx.arc(px + h, py + h, r, 0, Math.PI * 2); ctx.fill();
          }
        } else {
          const m = stateMask(v.custom[v.meta[i]]);
          ctx.globalAlpha = isDimmed ? 0.08 : 0.42;
          if (!useTex || !drawBlockTex(ctx, st.name, px, py, cs, cs, onTexLoad)) ctx.fillRect(px, py, cs, cs);
          ctx.globalAlpha = isDimmed ? 0.18 : 1;
          for (let qi = 0; qi < 4; qi++) {
            if ((m >> qi) & 1 && (m >> (qi + 4)) & 1) {
              const qx = px + (qi & 1) * h, qy = py + (qi >> 1) * h;
              if (!useTex || !drawBlockTex(ctx, st.name, qx, qy, h, h, onTexLoad, { sx: (qi & 1) * 0.5, sy: (qi >> 1) * 0.5, sw: 0.5, sh: 0.5 })) {
                ctx.fillRect(qx, qy, h, h);
              }
            }
          }
        }
        if (cs >= 12 && !isDimmed) {
          ctx.font = `bold ${Math.floor(cs * 0.36)}px system-ui, sans-serif`;
          ctx.textAlign = 'left'; ctx.textBaseline = 'top';
          const tag = st.name.endsWith('_fence') ? 'F' : st.name.endsWith('_wall') ? 'W' : (st.name === 'chain' || st.name.endsWith('_chain')) ? 'C' : st.name.includes('glass') ? 'G' : st.name.replace('stripped_', '')[0].toUpperCase();
          if (useTex) {
            ctx.strokeStyle = 'rgba(0,0,0,0.75)';
            ctx.lineWidth = 2.4;
            ctx.strokeText(tag, px + 2, py + 1);
            ctx.fillStyle = '#ffffff';
          } else {
            ctx.fillStyle = theme.slabText;
          }
          ctx.fillText(tag, px + 2, py + 1);
          if (st.props.facing && DIRS[st.props.facing]) drawArrow(ctx, px + h, py + h, cs * 0.25, st.props.facing, theme.slabMark, useTex);
        }
        ctx.strokeStyle = theme.custom; ctx.lineWidth = 1;
        ctx.strokeRect(px + 0.5, py + 0.5, cs - 1, cs - 1);
      } else if (k === FULL) {
        if (!useTex || !drawBlockTex(ctx, BLOCKS[mat[i]].full, px, py, cs, cs, onTexLoad)) {
          ctx.fillRect(px, py, cs, cs);
        }
      } else if (k === STAIR) {
        const m = v.meta[i];
        const stairId = BLOCKS[mat[i]].stairs || BLOCKS[mat[i]].full;
        ctx.globalAlpha = isDimmed ? 0.08 : 0.42;
        if (!useTex || !drawBlockTex(ctx, stairId, px, py, cs, cs, onTexLoad)) ctx.fillRect(px, py, cs, cs);
        ctx.globalAlpha = isDimmed ? 0.18 : 1;
        const h = cs / 2;
        for (let qi = 0; qi < 4; qi++) {
          if ((m >> qi) & 1 && (m >> (qi + 4)) & 1) {
            const qx = px + (qi & 1) * h, qy = py + (qi >> 1) * h;
            if (!useTex || !drawBlockTex(ctx, stairId, qx, qy, h, h, onTexLoad, { sx: (qi & 1) * 0.5, sy: (qi >> 1) * 0.5, sw: 0.5, sh: 0.5 })) {
              ctx.fillRect(qx, qy, h, h);
            }
          }
        }
        const s = stairInfo(m);
        if (s.half === 'top' && cs >= 6 && !isDimmed) {
          ctx.strokeStyle = theme.center; ctx.lineWidth = Math.max(1, cs / 12);
          ctx.strokeRect(px + ctx.lineWidth / 2, py + ctx.lineWidth / 2, cs - ctx.lineWidth, cs - ctx.lineWidth);
        }
        if (cs >= 12 && !isDimmed) drawArrow(ctx, px + h, py + h, cs * 0.3, s.facing, theme.slabMark, useTex);
      } else {
        const slabId = BLOCKS[mat[i]].slab || BLOCKS[mat[i]].full;
        ctx.globalAlpha = (k === BOTTOM ? (useTex ? 0.62 : 0.45) : (useTex ? 0.88 : 0.7)) * (isDimmed ? 0.25 : 1);
        if (!useTex || !drawBlockTex(ctx, slabId, px, py, cs, cs, onTexLoad)) {
          ctx.fillRect(px, py, cs, cs);
        }
        ctx.globalAlpha = isDimmed ? 0.18 : 1;
        if (cs >= 10) {
          ctx.font = `bold ${Math.floor(cs * 0.5)}px system-ui, sans-serif`;
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          const ch = k === BOTTOM ? 'b' : 't';
          if (useTex) {
            ctx.strokeStyle = 'rgba(0,0,0,0.78)';
            ctx.lineWidth = Math.max(2, cs * 0.14);
            ctx.lineJoin = 'round';
            ctx.strokeText(ch, px + cs / 2, py + cs / 2 + 1);
            ctx.fillStyle = '#ffffff';
          } else {
            ctx.fillStyle = theme.slabText;
          }
          ctx.fillText(ch, px + cs / 2, py + cs / 2 + 1);
        } else {
          ctx.fillStyle = useTex ? '#ffffff' : theme.slabText;
          ctx.fillRect(px + cs * 0.3, py + (k === BOTTOM ? cs * 0.6 : cs * 0.2), cs * 0.4, cs * 0.2);
        }
      }
      // Form-coded neon cell border matching 3D active-layer outlines
      if (showFormBorders && form && !isDimmed && cs >= 6) {
        const spec = OUTLINE_FORMS[form] || OUTLINE_FORMS.block;
        const bw = Math.max(1.25, Math.min(2.6, cs * 0.11));
        ctx.globalAlpha = highlightForm ? 0.96 : 0.85;
        ctx.strokeStyle = isLightTheme ? spec.light : spec.dark;
        ctx.lineWidth = bw;
        ctx.strokeRect(px + bw / 2 + 0.25, py + bw / 2 + 0.25, cs - bw - 0.5, cs - bw - 0.5);
      }
      if (isSpotlight) {
        ctx.globalAlpha = 1;
        const spec = highlightForm ? (OUTLINE_FORMS[highlightForm] || null) : null;
        ctx.strokeStyle = highlightKey ? '#ffd43b' : (spec ? (isLightTheme ? spec.light : spec.dark) : '#ffd43b');
        ctx.lineWidth = Math.max(1.5, cs * 0.13);
        ctx.strokeRect(px + ctx.lineWidth / 2, py + ctx.lineWidth / 2, cs - ctx.lineWidth, cs - ctx.lineWidth);
      }
      ctx.restore();
    }
  }

  if (grid && cs >= 5) {
    ctx.lineWidth = 1;
    for (let x = 0; x <= W; x++) {
      ctx.strokeStyle = x % 10 === 0 ? theme.grid10 : x % 5 === 0 ? theme.grid5 : theme.grid;
      ctx.beginPath(); ctx.moveTo(Math.round(ox + x * cs) + 0.5, oy); ctx.lineTo(Math.round(ox + x * cs) + 0.5, oy + D * cs); ctx.stroke();
    }
    for (let z = 0; z <= D; z++) {
      ctx.strokeStyle = z % 10 === 0 ? theme.grid10 : z % 5 === 0 ? theme.grid5 : theme.grid;
      ctx.beginPath(); ctx.moveTo(ox, Math.round(oy + z * cs) + 0.5); ctx.lineTo(ox + W * cs, Math.round(oy + z * cs) + 0.5); ctx.stroke();
    }
  }

  // Hover sync highlight (e.g. from hovering in 3D or 2D)
  if (hoverCell && hoverCell.x >= 0 && hoverCell.x < W && hoverCell.z >= 0 && hoverCell.z < D) {
    ctx.strokeStyle = '#ffd43b';
    ctx.lineWidth = 2;
    ctx.strokeRect(ox + hoverCell.x * cs + 1, oy + hoverCell.z * cs + 1, cs - 2, cs - 2);
  }

  // Straight wall-length callout badges (e.g. "15", "7", "5")
  if (showCounts && cs >= 7) {
    const runs = computeRunLengths(v, y, filter, { minLen: 3, maxLabels: 32 });
    const fontSz = Math.max(9, Math.min(13, Math.round(cs * 0.62)));
    ctx.save();
    ctx.font = `700 ${fontSz}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const r of runs) {
      const tx = ox + r.midX * cs;
      const ty = oy + r.midZ * cs;
      const txt = String(r.len);
      const tw = ctx.measureText(txt).width + 6;
      const th = fontSz + 4;
      ctx.fillStyle = theme.countBg || 'rgba(18,22,30,0.88)';
      ctx.strokeStyle = theme.countBorder || '#5cc96b';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(tx - tw / 2, ty - th / 2, tw, th, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = theme.countText || '#ffffff';
      ctx.fillText(txt, tx, ty + 0.5);
    }
    ctx.restore();
  }

  // center marks
  ctx.strokeStyle = theme.center;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(ox + (W / 2) * cs, oy - 6); ctx.lineTo(ox + (W / 2) * cs, oy);
  ctx.moveTo(ox + (W / 2) * cs, oy + D * cs); ctx.lineTo(ox + (W / 2) * cs, oy + D * cs + 6);
  ctx.moveTo(ox - 6, oy + (D / 2) * cs); ctx.lineTo(ox, oy + (D / 2) * cs);
  ctx.moveTo(ox + W * cs, oy + (D / 2) * cs); ctx.lineTo(ox + W * cs + 6, oy + (D / 2) * cs);
  ctx.stroke();
}

/**
 * Fast Canvas 2D elevated isometric 3D build-up view (looking down from above!).
 * Used in LEGO Step Booklet cards and the Printable Building Manual.
 * Layers 0..(yStart-1) render muted as already-built structure; [yStart..yEnd] pop vividly!
 */
export function drawIsometricStep(ctx, v, opts = {}) {
  const {
    width = 240, height = 160, yStart = 0, yEnd = v.H - 1,
    rot = 0, filter = null, highlightKey = null, theme = DARK_THEME,
  } = opts;
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = theme.bg;
  ctx.fillRect(0, 0, width, height);
  if (!v) return;

  const { W, H, D, kind, mat, meta } = v;
  const WD = W * D;
  const topY = Math.max(0, Math.min(H - 1, yEnd));
  const actY0 = Math.max(0, Math.min(topY, yStart));

  // Rotated grid dimensions (rot: 0=SE, 1=SW, 2=NW, 3=NE looking toward center from above)
  const rW = (rot % 2 === 0) ? W : D;
  const rD = (rot % 2 === 0) ? D : W;
  const mapCoord = (rx, rz) => {
    if (rot === 1) return [W - 1 - rz, rx];
    if (rot === 2) return [W - 1 - rx, D - 1 - rz];
    if (rot === 3) return [rz, D - 1 - rx];
    return [rx, rz];
  };

  // Isometric tile projection:
  //   sx = cx + (rx - rz) * tw
  //   sy = baseY + (rx + rz) * th - y * vh
  // Solve scale to fit full building height (so the building grows smoothly from the ground up!)
  const spanX = rW + rD;
  const spanY = (rW + rD) * 0.5 + Math.max(H, topY + 1) * 0.95;
  const pad = 10;
  const unit = Math.max(1.2, Math.min((width - pad * 2) / Math.max(1, spanX), (height - pad * 2) / Math.max(1, spanY)));
  const tw = unit;
  const th = unit * 0.5;
  const vh = unit * 0.95;
  const ox = width / 2 + (rD - rW) * tw * 0.5;
  const oy = height - pad - (rW + rD) * th;

  // Ground footprint diamond outline
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(ox, oy);
  ctx.lineTo(ox + rW * tw, oy + rW * th);
  ctx.lineTo(ox + (rW - rD) * tw, oy + (rW + rD) * th);
  ctx.lineTo(ox - rD * tw, oy + rD * th);
  ctx.closePath();
  ctx.fillStyle = theme.ghost;
  ctx.fill();
  ctx.strokeStyle = theme.grid5;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();

  const visibleRole = (x, y, z) => {
    if (x < 0 || z < 0 || y < 0 || x >= W || z >= D || y > topY) return 'hidden';
    const idx = x + z * W + y * WD;
    if (!kind[idx]) return 'hidden';
    return cellRole(v, idx, filter);
  };
  const isOpaqueSolid = (x, y, z) => {
    const r = visibleRole(x, y, z);
    if (r === 'hidden') return false;
    if (filter && filter.mode === 'isolate' && r === 'context') return false;
    const idx = x + z * W + y * WD;
    const k = kind[idx];
    if (k === FULL) return true;
    if (k === CUSTOM) {
      const st = String(v.custom[meta[idx]] || '');
      return stateMask(st) === 0xff && !/glass|bars|_pane|fence|wall|chain|lantern|trapdoor/.test(st);
    }
    return false;
  };

  // Neighbor step directions toward the camera (+rx, +rz, +y in rotated space)
  const [nRxX, nRxZ] = rot === 0 ? [1, 0] : rot === 1 ? [0, 1] : rot === 2 ? [-1, 0] : [0, -1];
  const [nRzX, nRzZ] = rot === 0 ? [0, 1] : rot === 1 ? [-1, 0] : rot === 2 ? [0, -1] : [1, 0];

  // Painter's order: ground up (y = 0..topY), back to front (rx = 0..rW-1, rz = 0..rD-1)
  for (let y = 0; y <= topY; y++) {
    const isActLayer = y >= actY0;
    for (let rz = 0; rz < rD; rz++) {
      for (let rx = 0; rx < rW; rx++) {
        const [x, z] = mapCoord(rx, rz);
        const idx = x + z * W + y * WD;
        const k = kind[idx];
        if (!k) continue;
        const role = cellRole(v, idx, filter);
        if (role === 'hidden') continue;
        // Skip fully occluded interior blocks
        if (y < topY && isOpaqueSolid(x, y + 1, z) && isOpaqueSolid(x + nRxX, y, z + nRxZ) && isOpaqueSolid(x + nRzX, y, z + nRzZ)) {
          continue;
        }

        const isGhostContext = filter && filter.mode === 'isolate' && role === 'context';
        const isBuiltBelow = !isActLayer || role === 'context';
        const isDimmed = isActLayer && role === 'active' && highlightKey && cellBlockKey(v, idx) !== highlightKey;

        const baseHex = k === CUSTOM ? stateColor(v.custom[meta[idx]]) : BLOCKS[mat[idx]].color;
        const hFrac = k === BOTTOM ? 0.52 : k === TOP ? 0.52 : 1;
        const yOff = k === TOP ? 0.48 : 0;

        const sx = ox + (rx - rz) * tw;
        const syBot = oy + (rx + rz + 1) * th - (y + yOff) * vh;
        const syTop = syBot - hFrac * vh;

        const mul = isBuiltBelow ? 0.62 : isDimmed ? 0.45 : 1.0;
        const alpha = isGhostContext ? 0.14 : isDimmed ? 0.35 : 1.0;

        ctx.globalAlpha = alpha;
        // Top diamond face
        ctx.fillStyle = shadeHex(baseHex, 1.12 * mul);
        ctx.beginPath();
        ctx.moveTo(sx, syTop - th);
        ctx.lineTo(sx + tw, syTop);
        ctx.lineTo(sx, syTop + th);
        ctx.lineTo(sx - tw, syTop);
        ctx.closePath();
        ctx.fill();

        // Left face
        ctx.fillStyle = shadeHex(baseHex, 0.88 * mul);
        ctx.beginPath();
        ctx.moveTo(sx - tw, syTop);
        ctx.lineTo(sx, syTop + th);
        ctx.lineTo(sx, syBot + th);
        ctx.lineTo(sx - tw, syBot);
        ctx.closePath();
        ctx.fill();

        // Right face
        ctx.fillStyle = shadeHex(baseHex, 0.72 * mul);
        ctx.beginPath();
        ctx.moveTo(sx + tw, syTop);
        ctx.lineTo(sx, syTop + th);
        ctx.lineTo(sx, syBot + th);
        ctx.lineTo(sx + tw, syBot);
        ctx.closePath();
        ctx.fill();

        // Crisp accent top edge for spotlighted blocks
        if (isActLayer && role === 'active' && highlightKey && !isDimmed && tw >= 2.2) {
          ctx.strokeStyle = '#ffd43b';
          ctx.lineWidth = 0.9;
          ctx.beginPath();
          ctx.moveTo(sx, syTop - th);
          ctx.lineTo(sx + tw, syTop);
          ctx.lineTo(sx, syTop + th);
          ctx.lineTo(sx - tw, syTop);
          ctx.closePath();
          ctx.stroke();
        }
      }
    }
  }
  ctx.globalAlpha = 1;
}

export const LIGHT_THEME = {
  bg: '#ffffff', ghost: 'rgba(0,0,0,0.10)', grid: 'rgba(0,0,0,0.12)', grid5: 'rgba(0,0,0,0.3)',
  grid10: 'rgba(0,0,0,0.6)', center: '#e0457b', slabMark: 'rgba(255,255,255,0.95)', slabText: 'rgba(0,0,0,0.7)', custom: '#7048e8',
  countBg: 'rgba(255,255,255,0.92)', countBorder: '#2f9e44', countText: '#141820',
};
export const DARK_THEME = {
  bg: '#1b1d22', ghost: 'rgba(255,255,255,0.10)', grid: 'rgba(255,255,255,0.08)', grid5: 'rgba(255,255,255,0.22)',
  grid10: 'rgba(255,255,255,0.45)', center: '#ff6b9a', slabMark: 'rgba(255,255,255,0.95)', slabText: 'rgba(255,255,255,0.85)', custom: '#b197fc',
  countBg: 'rgba(18,22,30,0.92)', countBorder: '#5cc96b', countText: '#f0f4f8',
};

// Octant mask (bit = x + 2*z + 4*y) for any voxel kind.
export function octMask(kind, meta, v) {
  if (kind === CUSTOM) return stateMask(v.custom[meta]);
  if (kind === FULL) return 0xff;
  if (kind === BOTTOM) return 0x0f;
  if (kind === TOP) return 0xf0;
  if (kind === STAIR) return meta;
  return 0;
}

// Sizes of a view: horizontal cells (U), vertical cells (V), number of slices (N).
export function viewDims(v, mode) {
  if (mode === 'front') return { U: v.W, V: v.H, N: v.D }; // looking along z: x right, y up
  if (mode === 'side') return { U: v.D, V: v.H, N: v.W };  // looking along x: z right, y up
  return { U: v.W, V: v.D, N: v.H };                         // top: x right, z down
}

// Grid index of the cell at (u, row) in a section view. Row 0 is the TOP row on screen.
export function sectionIndex(v, mode, u, row, k) {
  const y = v.H - 1 - row;
  return mode === 'front' ? u + k * v.W + y * v.W * v.D : k + u * v.W + y * v.W * v.D;
}

const projCache = new WeakMap();
function projection(v, mode) {
  let c = projCache.get(v);
  if (!c) { c = {}; projCache.set(v, c); }
  if (c[mode]) return c[mode];
  const { U, V, N } = viewDims(v, mode);
  const p = new Uint8Array(U * V);
  for (let row = 0; row < V; row++)
    for (let u = 0; u < U; u++)
      for (let k = 0; k < N; k++) if (v.kind[sectionIndex(v, mode, u, row, k)]) { p[u + row * U] = 1; break; }
  return (c[mode] = p);
}

function drawGrid(ctx, U, V, cs, ox, oy, theme, fromBottom) {
  ctx.lineWidth = 1;
  for (let x = 0; x <= U; x++) {
    ctx.strokeStyle = x % 10 === 0 ? theme.grid10 : x % 5 === 0 ? theme.grid5 : theme.grid;
    ctx.beginPath(); ctx.moveTo(Math.round(ox + x * cs) + 0.5, oy); ctx.lineTo(Math.round(ox + x * cs) + 0.5, oy + V * cs); ctx.stroke();
  }
  for (let r = 0; r <= V; r++) {
    const n = fromBottom ? V - r : r;
    ctx.strokeStyle = n % 10 === 0 ? theme.grid10 : n % 5 === 0 ? theme.grid5 : theme.grid;
    ctx.beginPath(); ctx.moveTo(ox, Math.round(oy + r * cs) + 0.5); ctx.lineTo(ox + U * cs, Math.round(oy + r * cs) + 0.5); ctx.stroke();
  }
}

/**
 * Vertical cross-section. mode 'front' = slice at z = k (x right, y up);
 * 'side' = slice at x = k (z right, y up). Each block is drawn as 2 x 2 quarters
 * from its octants, so slabs and stairs show their real profile.
 */
export function drawSection(ctx, v, mode, k, opts) {
  const { cs, ox = 0, oy = 0, ghost = true, grid = true, theme, highlightY = -1, filter = null } = opts;
  const { U, V } = viewDims(v, mode);
  const { kind, mat, meta } = v;
  ctx.fillStyle = theme.bg;
  ctx.fillRect(ox, oy, U * cs, V * cs);

  if (ghost) {
    const p = projection(v, mode);
    ctx.fillStyle = theme.ghost;
    for (let row = 0; row < V; row++)
      for (let u = 0; u < U; u++) if (p[u + row * U]) ctx.fillRect(ox + u * cs, oy + row * cs, cs, cs);
  }

  const h = cs / 2;
  for (let row = 0; row < V; row++) {
    for (let u = 0; u < U; u++) {
      const i = sectionIndex(v, mode, u, row, k);
      const kd = kind[i];
      if (!kd) continue;
      const role = cellRole(v, i, filter);
      if (role === 'hidden') continue;
      const px = ox + u * cs, py = oy + row * cs;
      ctx.save();
      if (role === 'context') ctx.globalAlpha = 0.28;
      ctx.fillStyle = kd === CUSTOM ? stateColor(v.custom[meta[i]]) : BLOCKS[mat[i]].color;
      if (kd === CUSTOM) {
        const st = parseState(v.custom[meta[i]]);
        const fam = shapeFamily(st.name);
        if (fam === 'post') {
          const isWall = st.name.endsWith('_wall');
          const isFence = st.name.endsWith('_fence') || st.name.endsWith('_fence_gate');
          const pw = isWall ? cs * 0.5 : isFence ? cs * 0.26 : cs * 0.16;
          ctx.fillRect(px + h - pw / 2, py, pw, cs);
          const leftSide = mode === 'front' ? 'west' : 'north';
          const rightSide = mode === 'front' ? 'east' : 'south';
          const hasL = st.props[leftSide] && st.props[leftSide] !== 'none' && st.props[leftSide] !== 'false';
          const hasR = st.props[rightSide] && st.props[rightSide] !== 'none' && st.props[rightSide] !== 'false';
          if (isFence) {
            for (const ry of [0.22, 0.58]) {
              if (hasL) ctx.fillRect(px, py + cs * ry, h, cs * 0.16);
              if (hasR) ctx.fillRect(px + h, py + cs * ry, h, cs * 0.16);
            }
          } else if (isWall) {
            if (hasL) ctx.fillRect(px, py + cs * 0.18, h, cs * 0.82);
            if (hasR) ctx.fillRect(px + h, py + cs * 0.18, h, cs * 0.82);
          } else {
            if (hasL) ctx.fillRect(px, py, h, cs);
            if (hasR) ctx.fillRect(px + h, py, h, cs);
          }
          ctx.restore();
          continue;
        }
        if (fam === 'small') {
          const hanging = st.props.hanging === 'true';
          if (hanging) ctx.fillRect(px + h - cs * 0.07, py, cs * 0.14, cs * 0.35);
          ctx.fillRect(px + h - cs * 0.2, py + (hanging ? cs * 0.32 : cs * 0.45), cs * 0.4, cs * 0.48);
          ctx.restore();
          continue;
        }
      }
      const m = octMask(kd, meta[i], v);
      const baseAlpha = role === 'context' ? 0.28 : 1;
      for (let hv = 0; hv < 2; hv++) {
        for (let hu = 0; hu < 2; hu++) {
          const a = mode === 'front' ? hu + 4 * hv : 2 * hu + 4 * hv;
          const b = mode === 'front' ? a + 2 : a + 1;
          const n = ((m >> a) & 1) + ((m >> b) & 1);
          if (!n) continue;
          ctx.globalAlpha = baseAlpha * (n === 2 ? 1 : 0.45);
          ctx.fillRect(px + hu * h, py + (1 - hv) * h, h, h);
        }
      }
      ctx.restore();
    }
  }

  if (grid && cs >= 5) drawGrid(ctx, U, V, cs, ox, oy, theme, true);
  if (highlightY >= 0 && highlightY < V) {
    ctx.strokeStyle = theme.center; ctx.lineWidth = 1.5;
    ctx.strokeRect(ox - 4, oy + (V - 1 - highlightY) * cs, U * cs + 8, cs);
  }
  ctx.strokeStyle = theme.center; ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(ox + (U / 2) * cs, oy + V * cs); ctx.lineTo(ox + (U / 2) * cs, oy + V * cs + 6);
  ctx.moveTo(ox + (U / 2) * cs, oy - 6); ctx.lineTo(ox + (U / 2) * cs, oy);
  ctx.stroke();
}

// Inner clear height and span measured on a section slice (for the info line).
export function sectionStats(v, mode, k) {
  const { U, V } = viewDims(v, mode);
  const mid = Math.floor(U / 2);
  let clear = 0;
  for (let row = V - 1; row >= 0; row--) {
    if (v.kind[sectionIndex(v, mode, mid, row, k)]) break;
    clear++;
  }
  let lo = -1, hi = -1;
  for (let u = 0; u < U; u++) {
    for (let row = 0; row < V; row++) if (v.kind[sectionIndex(v, mode, u, row, k)]) { if (lo < 0) lo = u; hi = u; break; }
  }
  return { clear: clear === V ? null : clear, width: lo < 0 ? 0 : hi - lo + 1, mid };
}

export class LayerView {
  constructor(canvas, tooltip, { onHoverCell = null, onDoubleClickCell = null } = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.tooltip = tooltip;
    this.onHoverCell = onHoverCell;
    this.onDoubleClickCell = onDoubleClickCell;
    this.v = null; this.layer = 0;
    this.mode = 'top';                  // 'top' | 'front' | 'side'
    this.slice = { front: 0, side: 0 }; // z index for front, x index for side
    this.zoom = 0; this.pan = { x: 0, y: 0 };
    this.ghost = true;
    this.showCounts = true;
    this.showTextures = true;
    this.showFormBorders = true;
    this._texRaf = 0;
    this._onTexLoad = () => {
      if (this._texRaf) return;
      this._texRaf = requestAnimationFrame(() => { this._texRaf = 0; this.draw(); });
    };
    this.filter = null;
    this.highlightKey = null;
    this.highlightForm = null;
    this.hoverCell = null;
    this.worldOrigin = { x: 0, y: 0, z: 0 };
    this.measure = null;
    this.needsFit = true;
    new ResizeObserver(() => this.resize()).observe(canvas.parentElement);

    const gridCellAt = (e) => {
      if (!this.v || !this.zoom) return null;
      const r = canvas.getBoundingClientRect();
      const { U, V } = viewDims(this.v, this.mode);
      const u = Math.max(0, Math.min(U - 1, Math.floor((e.clientX - r.left - this.pan.x) / this.zoom)));
      const row = Math.max(0, Math.min(V - 1, Math.floor((e.clientY - r.top - this.pan.y) / this.zoom)));
      const vCoord = this.mode === 'top' ? row : (V - 1 - row);
      return { u, row, v: vCoord };
    };

    let drag = null;
    let measuring = false;
    canvas.addEventListener('pointerdown', (e) => {
      if (e.shiftKey && e.button === 0 && this.v) {
        const pt = gridCellAt(e);
        if (pt) {
          measuring = true;
          this.measure = { a: pt, b: pt };
          canvas.setPointerCapture(e.pointerId);
          this.draw();
          return;
        }
      }
      if (this.measure) { this.measure = null; this.draw(); }
      drag = { x: e.clientX, y: e.clientY, px: this.pan.x, py: this.pan.y };
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointermove', (e) => {
      if (measuring) {
        const pt = gridCellAt(e);
        if (pt && this.measure) { this.measure.b = pt; this.draw(); }
        return;
      }
      if (drag) { this.pan.x = drag.px + e.clientX - drag.x; this.pan.y = drag.py + e.clientY - drag.y; this.draw(); }
      this.hover(e);
    });
    canvas.addEventListener('pointerup', () => {
      if (measuring) {
        measuring = false;
        if (this.measure && this.measure.a.u === this.measure.b.u && this.measure.a.row === this.measure.b.row) {
          this.measure = null;
          this.draw();
        }
      }
      drag = null;
    });
    canvas.addEventListener('dblclick', (e) => {
      if (!this.v || !this.onDoubleClickCell || e.shiftKey) return;
      const r = canvas.getBoundingClientRect();
      const u = Math.floor((e.clientX - r.left - this.pan.x) / this.zoom);
      const row = Math.floor((e.clientY - r.top - this.pan.y) / this.zoom);
      const { U, V } = viewDims(this.v, this.mode);
      if (u < 0 || row < 0 || u >= U || row >= V) return;
      let cell;
      if (this.mode === 'top') {
        cell = { x: u, y: this.layer, z: row };
      } else if (this.mode === 'front') {
        cell = { x: u, y: V - 1 - row, z: this.slice.front };
      } else {
        cell = { x: this.slice.side, y: V - 1 - row, z: u };
      }
      this.onDoubleClickCell(cell);
    });
    canvas.addEventListener('pointerleave', () => {
      this.tooltip.hidden = true;
      this.hoverCell = null;
      if (this.onHoverCell) this.onHoverCell(null);
      this.draw();
    });
    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      const r = canvas.getBoundingClientRect();
      const mx = e.clientX - r.left, my = e.clientY - r.top;
      const old = this.zoom;
      this.zoom = Math.min(80, Math.max(1, this.zoom * (e.deltaY < 0 ? 1.15 : 1 / 1.15)));
      const f = this.zoom / old;
      this.pan.x = mx - (mx - this.pan.x) * f;
      this.pan.y = my - (my - this.pan.y) * f;
      this.draw();
    }, { passive: false });
  }

  get theme() { return document.documentElement.dataset.resolvedTheme === 'light' ? LIGHT_THEME : DARK_THEME; }

  setWorldOrigin(origin) {
    this.worldOrigin = {
      x: origin && Number.isFinite(origin.x) ? Math.trunc(origin.x) : 0,
      y: origin && Number.isFinite(origin.y) ? Math.trunc(origin.y) : 0,
      z: origin && Number.isFinite(origin.z) ? Math.trunc(origin.z) : 0,
      rot: normalizeWorldRot(origin && origin.rot),
    };
    this.draw();
  }

  clearMeasure() {
    if (!this.measure) return;
    this.measure = null;
    this.draw();
  }

  resize() {
    const p = this.canvas.parentElement;
    const dpr = window.devicePixelRatio || 1;
    this.w = p.clientWidth; this.h = p.clientHeight;
    if (!this.w || !this.h) return;
    this.canvas.width = this.w * dpr; this.canvas.height = this.h * dpr;
    this.canvas.style.width = this.w + 'px'; this.canvas.style.height = this.h + 'px';
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (this.needsFit) this.fit(); else this.draw();
  }

  setVoxels(v) {
    const changed = !this.v || this.v.W !== v.W || this.v.D !== v.D || this.v.H !== v.H;
    if (changed) {
      this.slice.front = this.v ? Math.min(this.slice.front, v.D - 1) : Math.floor(v.D / 2);
      this.slice.side = this.v ? Math.min(this.slice.side, v.W - 1) : Math.floor(v.W / 2);
      this.measure = null;
      this.needsFit = true;
    }
    this.v = v;
    if (this.needsFit && this.w) this.fit(); else this.draw();
  }
  setLayer(y) { this.layer = y; this.draw(); }
  setMode(mode) { this.mode = mode; this.measure = null; this.needsFit = true; this.fit(); }
  setFilter(filter) { this.filter = filter; this.draw(); }
  setHighlightKey(key) { this.highlightKey = key; this.draw(); }
  setHighlightForm(form) { this.highlightForm = form || null; this.draw(); }
  setShowCounts(on) { this.showCounts = on; this.draw(); }
  setShowTextures(on) { this.showTextures = !!on; this.draw(); }
  setShowFormBorders(on) { this.showFormBorders = !!on; this.draw(); }
  setHoverCell(cell) { this.hoverCell = cell; this.draw(); }
  setSlice(k) {
    if (this.mode === 'top' || !this.v) return;
    const { N } = viewDims(this.v, this.mode);
    this.slice[this.mode] = Math.max(0, Math.min(N - 1, k));
    this.draw();
  }

  fit(focusBox = null) {
    if (!this.v || !this.w) return;
    this.needsFit = false;
    const pad = 42;
    const { U, V } = viewDims(this.v, this.mode);
    if (focusBox && this.mode === 'top') {
      const bw = Math.max(4, focusBox.xMax - focusBox.xMin + 5);
      const bd = Math.max(4, focusBox.zMax - focusBox.zMin + 5);
      const midX = (focusBox.xMin + focusBox.xMax + 1) / 2;
      const midZ = (focusBox.zMin + focusBox.zMax + 1) / 2;
      this.zoom = Math.max(1, Math.min((this.w - pad * 2) / bw, (this.h - pad * 2 - 20) / bd, 60));
      this.pan.x = this.w / 2 - midX * this.zoom;
      this.pan.y = this.h / 2 - midZ * this.zoom + 8;
    } else {
      this.zoom = Math.max(1, Math.min((this.w - pad * 2) / U, (this.h - pad * 2 - 20) / V, 60));
      this.pan.x = (this.w - U * this.zoom) / 2;
      this.pan.y = (this.h - V * this.zoom) / 2 + 8;
    }
    this.draw();
  }

  _drawMeasure(ctx, ox, oy, cs) {
    const m = this.measure;
    if (!m) return;
    const u0 = Math.min(m.a.u, m.b.u), u1 = Math.max(m.a.u, m.b.u);
    const r0 = Math.min(m.a.row, m.b.row), r1 = Math.max(m.a.row, m.b.row);
    const rx = ox + u0 * cs, ry = oy + r0 * cs;
    const rw = (u1 - u0 + 1) * cs, rh = (r1 - r0 + 1) * cs;

    ctx.save();
    ctx.fillStyle = 'rgba(92, 201, 107, 0.16)';
    ctx.fillRect(rx, ry, rw, rh);
    ctx.strokeStyle = '#5cc96b';
    ctx.lineWidth = 1.75;
    ctx.setLineDash([5, 3]);
    ctx.strokeRect(rx + 0.5, ry + 0.5, rw - 1, rh - 1);
    ctx.setLineDash([]);

    const ax = ox + (m.a.u + 0.5) * cs, ay = oy + (m.a.row + 0.5) * cs;
    const bx = ox + (m.b.u + 0.5) * cs, by = oy + (m.b.row + 0.5) * cs;
    ctx.strokeStyle = '#ffd43b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.stroke();

    ctx.fillStyle = '#ffd43b';
    for (const [px, py] of [[ax, ay], [bx, by]]) {
      ctx.beginPath();
      ctx.arc(px, py, Math.max(3, Math.min(5, cs * 0.22)), 0, Math.PI * 2);
      ctx.fill();
    }

    const stats = computeMeasureStats(m.a, m.b, this.mode);
    ctx.font = 'bold 11.5px system-ui, sans-serif';
    const textW = ctx.measureText(stats.label).width;
    const pw = textW + 14, ph = 22;
    const midX = (ax + bx) / 2;
    const midY = Math.min(ay, by) - 16;
    const lx = Math.max(8, Math.min(this.w - pw - 8, midX - pw / 2));
    const ly = Math.max(28, Math.min(this.h - ph - 34, midY - ph / 2));

    ctx.fillStyle = 'rgba(18, 22, 28, 0.92)';
    ctx.strokeStyle = '#5cc96b';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.roundRect(lx, ly, pw, ph, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#f3f6fa';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(stats.label, lx + pw / 2, ly + ph / 2 + 0.5);
    ctx.restore();
  }

  draw() {
    const ctx = this.ctx, t = this.theme;
    if (!this.w) return;
    ctx.clearRect(0, 0, this.w, this.h);
    if (!this.v) return;
    const { U, V } = viewDims(this.v, this.mode);
    const cs = this.zoom, ox = this.pan.x, oy = this.pan.y;
    const wo = this.worldOrigin;
    const wRot = normalizeWorldRot(wo.rot);
    const hasOrigin = wo.x !== 0 || wo.y !== 0 || wo.z !== 0 || wRot !== 0;
    const axisInfo = worldAxisInfo(wRot);

    if (this.mode === 'top') {
      drawLayer(ctx, this.v, this.layer, {
        cs, ox, oy, ghost: this.ghost, theme: t,
        filter: this.filter, highlightKey: this.highlightKey, highlightForm: this.highlightForm,
        showCounts: this.showCounts, hoverCell: this.hoverCell,
        showTextures: this.showTextures, showFormBorders: this.showFormBorders, onTexLoad: this._onTexLoad,
      });
      ctx.save();
      ctx.setLineDash([6, 4]); ctx.strokeStyle = t.center; ctx.lineWidth = 1.2;
      ctx.globalAlpha = 0.55;
      ctx.beginPath();
      const zf = oy + (this.slice.front + 0.5) * cs, xs = ox + (this.slice.side + 0.5) * cs;
      ctx.moveTo(ox - 10, zf); ctx.lineTo(ox + U * cs + 10, zf);
      ctx.moveTo(xs, oy - 10); ctx.lineTo(xs, oy + V * cs + 10);
      ctx.stroke();
      ctx.restore();
    } else {
      drawSection(ctx, this.v, this.mode, this.slice[this.mode], {
        cs, ox, oy, ghost: this.ghost, theme: t, highlightY: this.layer, filter: this.filter,
      });
    }

    if (this.measure) this._drawMeasure(ctx, ox, oy, cs);

    // rulers (respecting Minecraft F3 world origin + orientation rotation when set)
    ctx.fillStyle = t.grid10;
    ctx.font = '11px system-ui, sans-serif';
    const step = this.zoom >= 14 ? 5 : this.zoom >= 5 ? 10 : 50;
    const hAxis = this.mode === 'side' ? axisInfo.vAxis : axisInfo.uAxis;
    const hSign = this.mode === 'side' ? axisInfo.vSign : axisInfo.uSign;
    const hOffset = hAxis === 'X' ? wo.x : wo.z;
    ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
    for (let u = 0; u <= U; u += step) ctx.fillText(String(hOffset + hSign * u), ox + u * cs, oy - 6);
    ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    if (this.mode === 'top') {
      const vOffset = axisInfo.vAxis === 'X' ? wo.x : wo.z;
      for (let r = 0; r <= V; r += step) ctx.fillText(String(vOffset + axisInfo.vSign * r), ox - 6, oy + r * cs);
    } else {
      for (let y = 0; y <= V; y += step) ctx.fillText(String(y + wo.y), ox - 6, oy + (V - y) * cs);
    }
    ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    let label;
    if (this.mode === 'top') {
      const yDisp = hasOrigin ? `Y=${this.layer + wo.y}` : `y=${this.layer}`;
      const axTxt = hasOrigin ? axisInfo.header : 'N ↑  x →  z ↓';
      label = `Top blueprint · Layer ${this.layer + 1} (${yDisp})   ${axTxt}   ·   Shift+drag measure · Dbl-click focus 3D`;
    } else {
      const st = sectionStats(this.v, this.mode, this.slice[this.mode]);
      const sliceAxis = this.mode === 'front' ? axisInfo.vAxis : axisInfo.uAxis;
      const sliceSign = this.mode === 'front' ? axisInfo.vSign : axisInfo.uSign;
      const sliceBase = sliceAxis === 'X' ? wo.x : wo.z;
      const sliceDisp = sliceBase + sliceSign * this.slice[this.mode];
      const midDisp = hOffset + hSign * st.mid;
      const hDirArrow = hSign > 0 ? '→' : '←';
      const hAxisDisp = hasOrigin ? hAxis : hAxis.toLowerCase();
      const sAxisDisp = hasOrigin ? sliceAxis : sliceAxis.toLowerCase();
      label = `${this.mode === 'front' ? 'Front' : 'Side'} section ${sAxisDisp} = ${sliceDisp}  (${hAxisDisp} ${hDirArrow}  y ↑)` +
        `   ·   width ${st.width}` + (st.clear !== null ? `   ·   clear at ${hAxisDisp}=${midDisp}: ${st.clear}` : '') +
        '   ·   Shift+drag measure';
    }
    ctx.fillText(label, 10, 8);
  }

  hover(e) {
    if (!this.v) return;
    const r = this.canvas.getBoundingClientRect();
    const u = Math.floor((e.clientX - r.left - this.pan.x) / this.zoom);
    const row = Math.floor((e.clientY - r.top - this.pan.y) / this.zoom);
    const { U, V } = viewDims(this.v, this.mode);
    if (u < 0 || row < 0 || u >= U || row >= V) {
      this.tooltip.hidden = true;
      if (this.hoverCell) { this.hoverCell = null; if (this.onHoverCell) this.onHoverCell(null); this.draw(); }
      return;
    }
    const wo = this.worldOrigin;
    const hasOrigin = wo.x !== 0 || wo.y !== 0 || wo.z !== 0 || normalizeWorldRot(wo.rot) !== 0;
    let i, where, cell = null;
    if (this.mode === 'top') {
      i = u + row * this.v.W + this.layer * this.v.W * this.v.D;
      const wc = formatWorldCoords(u, this.layer, row, wo);
      where = hasOrigin ? `X ${wc.x}, Y ${wc.y}, Z ${wc.z}` : `x ${u}, z ${row}`;
      cell = { x: u, y: this.layer, z: row };
    } else {
      i = sectionIndex(this.v, this.mode, u, row, this.slice[this.mode]);
      const y = V - 1 - row;
      const cx = this.mode === 'front' ? u : this.slice.side;
      const cz = this.mode === 'front' ? this.slice.front : u;
      const wc = formatWorldCoords(cx, y, cz, wo);
      where = hasOrigin
        ? `X ${wc.x}, Y ${wc.y}, Z ${wc.z}`
        : (this.mode === 'front' ? `x ${u}, y ${y}` : `z ${u}, y ${y}`);
    }
    if (this.onHoverCell && (!this.hoverCell || !cell || this.hoverCell.x !== cell.x || this.hoverCell.z !== cell.z)) {
      this.hoverCell = cell;
      this.onHoverCell(cell);
    }
    const k = this.v.kind[i];
    const role = cellRole(this.v, i, this.filter);
    const pName = this.v.part && this.v.parts && this.v.part[i] ? this.v.parts[this.v.part[i] - 1] : '';
    const name = (!k || role === 'hidden') ? 'air'
      : k === CUSTOM ? stateLabel(this.v.custom[this.v.meta[i]])
      : blockLabel(this.v.mat[i], k, this.v.meta[i]);
    this.tooltip.textContent = `${where} — ${name}` + (pName && k && role !== 'hidden' ? `  [${pName}]` : '');
    this.tooltip.hidden = false;
    this.tooltip.style.left = (e.clientX - r.left + 14) + 'px';
    this.tooltip.style.top = (e.clientY - r.top + 14) + 'px';
  }
}
