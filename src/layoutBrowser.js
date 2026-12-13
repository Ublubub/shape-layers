// Architectural Layouts browser view (grouped by style, size-adjustable, palette-selectable, with Gothic manor generator).
import { STYLES, LAYOUTS, MANOR_PLANS, getStyle, getLayout, buildLayout } from './layouts.js';
import { gothicFramePalette } from './gothicDetails.js';
import { fortifiedWallSpec, WALL_GRADIENTS } from './fortifiedWalls.js';
import { eastAsianFramePalette } from './eastAsianDetails.js';
import { eastAsianWallSpec, EA_WALL_GRADIENTS } from './eastAsianWalls.js';
import { BLOCKS, blockIndex } from './blocks.js';
import { stateColor } from './blockstates.js';
import { vaultProfile } from './voxelizer.js';
import { paletteGradientSwatches } from './wallTextures.js';
import { blockTextureInfo, mcIconHTML } from './materials.js';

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
  const isDetailOverlay = (s) => s.type === 'gothic_frame' && (s.gothic?.kind === 'portal' || s.gothic?.kind === 'rose_window');
  // Painter's order: draw back (-Z) to front (+Z); solids before front openings & sculpted portals/rose windows
  const solids = items.filter((s) => s.mode !== 'sub' && !isDetailOverlay(s)).sort((a, b) => a.position[2] - b.position[2]);
  const openings = items.filter((s) => s.mode === 'sub' && (s.type === 'vault' || s.type === 'cylinder'));
  const overlays = items.filter(isDetailOverlay).sort((a, b) => a.position[2] - b.position[2]);

  const strokeCol = light ? 'rgba(0,0,0,0.38)' : 'rgba(255,255,255,0.22)';
  const darkVoid = light ? '#232732' : '#0b0d12';
  const gPal = gothicFramePalette(built.palette.id);
  const glassMainCol = stateColor(`minecraft:${gPal.glassPrimary}`);
  const glassAccCol = stateColor(`minecraft:${gPal.glassAccent}`);
  const glassCenterCol = stateColor(`minecraft:${gPal.glassCenter}`);

  const drawPointedArch = (ax, ay, aw, ah, fillStyle, borderStyle) => {
    const springY = ay + ah * 0.55;
    ctx.beginPath();
    ctx.moveTo(toX(ax - aw / 2), toY(ay));
    ctx.lineTo(toX(ax - aw / 2), toY(springY));
    ctx.quadraticCurveTo(toX(ax - aw * 0.42), toY(ay + ah * 0.88), toX(ax), toY(ay + ah));
    ctx.quadraticCurveTo(toX(ax + aw * 0.42), toY(ay + ah * 0.88), toX(ax + aw / 2), toY(springY));
    ctx.lineTo(toX(ax + aw / 2), toY(ay));
    ctx.closePath();
    ctx.fillStyle = fillStyle;
    ctx.fill();
    if (borderStyle) {
      ctx.strokeStyle = borderStyle;
      ctx.lineWidth = Math.max(0.9, sc * 0.35);
      ctx.stroke();
    }
  };

  const drawGothicFrameElev = (s) => {
    const g = s.gothic || {};
    const kind = g.kind || 'roof';
    const rotDeg = ((Math.round(((s.rotation && s.rotation[1]) || 0) / 90) * 90) % 360 + 360) % 360;
    const rotY = rotDeg === 90 || rotDeg === 270;
    const x0 = s.position[0], y0 = s.position[1];
    const fill = blockColor(built.palette.mats.trim || 'polished_blackstone_bricks');

    if (kind === 'rose_window') {
      // Only draw front-facing (+Z) rose windows in front elevation
      if (rotDeg !== 0) return;
      const diam = Math.max(5, Math.round(g.diameter || 7));
      const r = (diam / 2) * sc;
      const cy = y0 + (diam - 1) / 2 + 1;
      const px = toX(x0), py = toY(cy);
      // Outer stone sculpted ring
      ctx.beginPath(); ctx.arc(px, py, Math.max(2.6, r + sc * 0.65), 0, Math.PI * 2);
      ctx.fillStyle = fill; ctx.fill(); ctx.strokeStyle = strokeCol; ctx.lineWidth = 0.8; ctx.stroke();
      // Outer stained-glass ring
      ctx.beginPath(); ctx.arc(px, py, Math.max(1.8, r), 0, Math.PI * 2);
      ctx.fillStyle = glassMainCol; ctx.fill();
      // Accent inner petal ring + golden center oculus
      ctx.beginPath(); ctx.arc(px, py, Math.max(1.1, r * 0.52), 0, Math.PI * 2);
      ctx.fillStyle = glassAccCol; ctx.fill();
      ctx.beginPath(); ctx.arc(px, py, Math.max(0.8, r * 0.24), 0, Math.PI * 2);
      ctx.fillStyle = glassCenterCol; ctx.fill();
      // Radial stone/iron tracery spokes
      ctx.strokeStyle = fill; ctx.lineWidth = Math.max(0.7, sc * 0.25);
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 4;
        ctx.beginPath();
        ctx.moveTo(px - Math.cos(a) * r, py - Math.sin(a) * r);
        ctx.lineTo(px + Math.cos(a) * r, py + Math.sin(a) * r);
        ctx.stroke();
      }
      return;
    }

    if (kind === 'portal') {
      if (rotDeg !== 0) return;
      const style = g.portalStyle || 'pointed_gable';
      const pw = Math.max(3, g.portalWidth || 3);
      const ph = Math.max(4, g.portalHeight || 5);
      // Wimperg triangular gable hood
      const hoodW = style === 'cathedral_triple' ? pw + 4 : pw + 3;
      ctx.beginPath();
      ctx.moveTo(toX(x0 - hoodW / 2), toY(y0 + ph * 0.55));
      ctx.lineTo(toX(x0), toY(y0 + ph + 3));
      ctx.lineTo(toX(x0 + hoodW / 2), toY(y0 + ph * 0.55));
      ctx.closePath();
      ctx.fillStyle = fill; ctx.fill(); ctx.strokeStyle = strokeCol; ctx.lineWidth = 0.7; ctx.stroke();
      // Recessed main pointed arch
      drawPointedArch(x0, y0, pw, ph, darkVoid, fill);
      if (style === 'cathedral_triple') {
        // Flanking side portals + triforium band
        const span = Math.max(11, g.span || 15);
        if (span >= 15) {
          const off = Math.floor(pw / 2) + 4;
          drawPointedArch(x0 - off, y0, 2.4, Math.max(3, ph - 2), darkVoid, fill);
          drawPointedArch(x0 + off, y0, 2.4, Math.max(3, ph - 2), darkVoid, fill);
        }
        if (g.triforium) {
          const ty = y0 + ph + 3;
          ctx.fillStyle = fill;
          ctx.fillRect(toX(x0 - span / 2 + 1), toY(ty + 1.6), (span - 2) * sc, 1.4 * sc);
        }
      } else if (style === 'portcullis') {
        // Iron-bar portcullis grille + machicolation brow
        ctx.strokeStyle = light ? '#4a5260' : '#8a94a8';
        ctx.lineWidth = Math.max(0.7, sc * 0.25);
        for (let dx = -pw / 2 + 0.6; dx <= pw / 2 - 0.5; dx += 0.9) {
          ctx.beginPath();
          ctx.moveTo(toX(x0 + dx), toY(y0 + ph * 0.48));
          ctx.lineTo(toX(x0 + dx), toY(y0 + ph * 0.92));
          ctx.stroke();
        }
        ctx.fillStyle = fill;
        ctx.fillRect(toX(x0 - (pw + 4) / 2), toY(y0 + ph + 3.2), (pw + 4) * sc, 1.4 * sc);
      } else if (style === 'manor_porch') {
        // Projecting portico columns & warm lantern dot
        ctx.fillStyle = '#f5c26b';
        ctx.beginPath(); ctx.arc(toX(x0), toY(y0 + ph - 0.8), Math.max(1.2, sc * 0.4), 0, Math.PI * 2); ctx.fill();
      }
      return;
    }

    if (kind === 'tower_details') {
      const tw = g.span || 5, th = g.wallHeight || 12;
      ctx.fillStyle = fill;
      ctx.strokeStyle = strokeCol;
      ctx.lineWidth = 0.7;
      // Corner buttress strips & tall corner pinnacle spirelets
      for (const side of [-1, 1]) {
        const px = x0 + side * (tw / 2 + 0.4);
        ctx.fillRect(toX(px - 0.45), toY(y0 + th + 0.4), Math.max(1.2, 0.9 * sc), (th + 0.4) * sc);
        // Corner pinnacle needle
        ctx.beginPath();
        ctx.moveTo(toX(px - 0.5), toY(y0 + th + 0.4));
        ctx.lineTo(toX(px), toY(y0 + th + 3.4));
        ctx.lineTo(toX(px + 0.5), toY(y0 + th + 0.4));
        ctx.closePath(); ctx.fill();
      }
      // Horizontal stringcourses + dark belfry louvre arch
      for (const frac of [0.35, 0.6]) {
        ctx.fillRect(toX(x0 - tw / 2 - 0.5), toY(y0 + th * frac), (tw + 1) * sc, Math.max(1, 0.65 * sc));
      }
      const belfryH = Math.min(4.5, Math.max(2.5, th * 0.25));
      drawPointedArch(x0, y0 + th - belfryH - 1.5, Math.max(1.6, tw * 0.36), belfryH, darkVoid, fill);
      return;
    }

    if (kind === 'wall_volume') {
      const sides = { front: true, back: true, left: true, right: true, ...(g.sides || {}) };
      if (!sides.front) return;
      const bw = g.span || 10, bh = g.wallHeight || 8;
      const stories = g.stories || (bh >= 9 ? 2 : 1);
      const baySp = Math.max(4, g.baySpacing || 5);
      ctx.fillStyle = fill;
      // Molded horizontal stringcourse
      if (stories >= 2) {
        ctx.fillRect(toX(x0 - bw / 2 - 0.4), toY(y0 + bh * 0.5 + 0.4), (bw + 0.8) * sc, Math.max(1, 0.7 * sc));
      }
      // Castle machicolation merlons along wall top
      if (g.machicolations) {
        for (let u = -bw / 2; u <= bw / 2; u += 2) {
          ctx.fillRect(toX(x0 + u - 0.5), toY(y0 + bh + 2), Math.max(1.2, sc), Math.max(1.5, 1.8 * sc));
        }
      }
      // Rhythmic vertical pilasters & recessed stained-glass lancets
      const bays = Math.max(1, Math.round(bw / baySp));
      for (let i = 0; i <= bays; i++) {
        const px = x0 - bw / 2 + (bw * i) / bays;
        if (g.skipCenterFront && Math.abs(px - x0) <= 2.5) continue;
        ctx.fillStyle = fill;
        ctx.fillRect(toX(px - 0.35), toY(y0 + bh), Math.max(1, 0.7 * sc), bh * sc);
      }
      if ((g.windowStyle || 'lancet') !== 'none') {
        const winCol = g.windowStyle === 'arrow_slit' ? darkVoid : glassMainCol;
        const tiers = stories >= 2 ? [[y0 + 1.6, bh * 0.3], [y0 + bh * 0.54, bh * 0.32]] : [[y0 + 1.8, bh * 0.54]];
        for (let i = 0; i < bays; i++) {
          const wx = x0 - bw / 2 + (bw * (i + 0.5)) / bays;
          if (g.skipCenterFront && Math.abs(wx - x0) <= 3.2) continue;
          const ww = g.windowStyle === 'arrow_slit' ? 0.9 : Math.min(2.2, (bw / bays) * 0.38);
          for (const [wy, wh] of tiers) {
            if (wh < 1.5) continue;
            drawPointedArch(wx, wy, ww, wh, winCol, null);
          }
        }
      }
      return;
    }

    if (kind === 'fortified_wall') {
      const sp = fortifiedWallSpec(g);
      const xMin = x0 - sp.W / 2;
      const yBase = y0;
      const bands = WALL_GRADIENTS[sp.paletteId] || WALL_GRADIENTS['dark-gothic'];
      const makeGrad = (topY) => {
        const gr = ctx.createLinearGradient(0, toY(yBase), 0, toY(topY));
        for (const [stop, entries] of bands) {
          gr.addColorStop(stop, stateColor(`minecraft:${entries[0][0]}`));
        }
        return gr;
      };
      const drawWallSpan = (sx0, sw, wallH) => {
        const wallTop = yBase + wallH;
        const grad = makeGrad(wallTop + sp.parapetH);
        // Main wall body with vertical block gradient
        ctx.fillStyle = grad;
        ctx.fillRect(toX(sx0), toY(wallTop), sw * sc, wallH * sc);
        ctx.strokeStyle = strokeCol;
        ctx.lineWidth = 0.7;
        ctx.strokeRect(toX(sx0), toY(wallTop), sw * sc, wallH * sc);

        // Battered dark plinth base
        ctx.fillStyle = fill;
        ctx.fillRect(toX(sx0), toY(yBase + sp.tier.plinthH), sw * sc, sp.tier.plinthH * sc);

        // Horizontal stringcourses on multi-story walls
        if (sp.tier.stories >= 2) {
          const fracs = sp.tier.stories >= 3 ? [0.34, 0.66] : [0.5];
          for (const fr of fracs) {
            ctx.fillStyle = fill;
            ctx.fillRect(toX(sx0), toY(yBase + wallH * fr + 0.5), sw * sc, Math.max(1, 0.7 * sc));
          }
        }

        // Rhythmic buttress piers, blind Gothic arches & arrow slits
        const bay = sp.baySpacing || 5;
        const nBays = Math.max(1, Math.round(sw / bay));
        for (let i = 0; i <= nBays; i++) {
          const bx = sx0 + (sw * i) / nBays;
          if (sp.gate && Math.abs(bx - (xMin + sp.gate.cx)) <= sp.gate.archW / 2 + 1) continue;
          ctx.fillStyle = fill;
          ctx.fillRect(toX(bx - 0.45), toY(wallTop), Math.max(1.2, 0.9 * sc), wallH * sc);
          // Monumental Tier 4 buttress pinnacle needles
          if (sp.tier.pinnacles) {
            const pTop = wallTop + sp.parapetH;
            ctx.beginPath();
            ctx.moveTo(toX(bx - 0.55), toY(pTop));
            ctx.lineTo(toX(bx), toY(pTop + 3.4));
            ctx.lineTo(toX(bx + 0.55), toY(pTop));
            ctx.closePath();
            ctx.fill();
          }
        }
        if (sp.tier.blindArches) {
          const tiers = sp.tier.stories >= 3
            ? [[sp.tier.plinthH, wallH * 0.32], [wallH * 0.36, wallH * 0.64], [wallH * 0.68, wallH - 2]]
            : sp.tier.stories === 2
              ? [[sp.tier.plinthH, wallH * 0.48], [wallH * 0.52, wallH - 2]]
              : [[sp.tier.plinthH, wallH - 2]];
          for (let i = 0; i < nBays; i++) {
            const ax = sx0 + (sw * (i + 0.5)) / nBays;
            if (sp.gate && Math.abs(ax - (xMin + sp.gate.cx)) <= sp.gate.archW / 2 + 2) continue;
            const aw = Math.min(2.6, (sw / nBays) * 0.52);
            for (const [y0t, y1t] of tiers) {
              const ah = y1t - y0t;
              if (ah < 2.2) continue;
              drawPointedArch(ax, yBase + y0t, aw, ah, light ? 'rgba(0,0,0,0.22)' : 'rgba(0,0,0,0.42)', fill);
              // Inner narrow arrow slit
              ctx.fillStyle = darkVoid;
              ctx.fillRect(toX(ax - 0.28), toY(yBase + y1t - 0.8), Math.max(1, 0.56 * sc), Math.max(1.5, (ah - 1.4) * sc));
            }
          }
        }

        // Overhanging machicolation band & crenellated merlons
        if (sp.tier.machicolations) {
          ctx.fillStyle = fill;
          ctx.fillRect(toX(sx0 - 0.3), toY(wallTop + 0.6), (sw + 0.6) * sc, Math.max(1.5, 1.8 * sc));
        }
        const mW = sp.merlonWidth || 1;
        const period = mW + 1;
        const mH = Math.max(1.4, sp.parapetH - 0.5);
        ctx.fillStyle = grad;
        for (let u = 0; u < sw; u += period) {
          const wDraw = Math.min(mW, sw - u);
          ctx.fillRect(toX(sx0 + u), toY(wallTop + mH), Math.max(1.2, wDraw * sc), mH * sc);
          ctx.strokeStyle = strokeCol;
          ctx.lineWidth = 0.55;
          ctx.strokeRect(toX(sx0 + u), toY(wallTop + mH), Math.max(1.2, wDraw * sc), mH * sc);
        }
      };

      if (sp.plan === 'stepped') {
        const stages = 3;
        const stageW = sp.W / stages;
        for (let i = 0; i < stages; i++) {
          const sh = sp.H + Math.round((sp.stepRise * i) / (stages - 1));
          drawWallSpan(xMin + i * stageW, stageW, sh);
        }
      } else {
        drawWallSpan(xMin, sp.W, sp.H);
      }

      // Projecting bastion drums in elevation
      for (const bn of sp.bastions) {
        const bx = xMin + bn.cx;
        const bW = bn.radius * 2;
        const bTop = yBase + sp.H + sp.parapetH + (bn.crownBonus || 0);
        const grad = makeGrad(bTop);
        ctx.fillStyle = grad;
        ctx.fillRect(toX(bx - bW / 2), toY(bTop - 1.5), bW * sc, (bTop - 1.5 - yBase) * sc);
        ctx.strokeStyle = strokeCol;
        ctx.lineWidth = 0.8;
        ctx.strokeRect(toX(bx - bW / 2), toY(bTop - 1.5), bW * sc, (bTop - 1.5 - yBase) * sc);
        ctx.fillStyle = fill;
        ctx.fillRect(toX(bx - bW / 2 - 0.3), toY(yBase + sp.tier.plinthH), (bW + 0.6) * sc, sp.tier.plinthH * sc);
        for (let u = -bW / 2; u < bW / 2; u += 2) {
          ctx.fillStyle = grad;
          ctx.fillRect(toX(bx + u), toY(bTop), Math.max(1.2, sc), 1.8 * sc);
        }
      }

      // Portcullis archway cutout & iron bars for 'gate-wall'
      if (sp.gate) {
        const gx = xMin + sp.gate.cx;
        const aw = sp.gate.archW;
        const ah = sp.gate.archH;
        // Heavy flanking cheek-piers
        ctx.fillStyle = fill;
        for (const side of [-1, 1]) {
          ctx.fillRect(toX(gx + side * (aw / 2 + 1) - 0.8), toY(yBase + sp.H), Math.max(1.8, 1.6 * sc), sp.H * sc);
        }
        drawPointedArch(gx, yBase, aw, ah, darkVoid, fill);
        ctx.strokeStyle = light ? '#4a5260' : '#8a94a8';
        ctx.lineWidth = Math.max(0.7, sc * 0.25);
        for (let dx = -aw / 2 + 0.6; dx <= aw / 2 - 0.5; dx += 0.9) {
          ctx.beginPath();
          ctx.moveTo(toX(gx + dx), toY(yBase + ah * 0.52));
          ctx.lineTo(toX(gx + dx), toY(yBase + ah * 0.92));
          ctx.stroke();
        }
      }
      return;
    }

    if (kind === 'ea_roof') {
      const ep = eastAsianFramePalette(g.paletteId || built.palette.id);
      const roofCol = stateColor(`minecraft:${ep.roofBlock}`);
      const ridgeCol = stateColor(`minecraft:${ep.ridgeBlock}`);
      const finCol = stateColor(`minecraft:${ep.finialBlock}`);
      const woodCol = stateColor(`minecraft:${ep.beamPlanks}`);
      const pillarCol = stateColor(`minecraft:${ep.pillarPlanks}`);
      const plasterCol = stateColor(`minecraft:${ep.plasterBlock}`);
      const style = g.roofStyle || 'irimoya';
      const eave = Math.max(2, Math.round(g.eaveOverhang ?? 3));
      const wSpan = Math.max(5, Math.round(g.wallSpan || 11));
      const wLen = Math.max(5, Math.round(g.wallLen || 13));
      const visWallW = rotY ? wLen : wSpan;
      const totalW = visWallW + eave * 2;
      const rise = Math.max(3, Math.round(g.rise || 6));
      const baseY = y0 + 2;
      const tipLift = Math.min(2.2, 1.0 + eave * 0.35);

      // Dougong timber bracket strip right under the eaves
      ctx.fillStyle = pillarCol;
      ctx.fillRect(toX(x0 - visWallW / 2 - 0.6), toY(baseY), (visWallW + 1.2) * sc, Math.max(1.2, 1.8 * sc));

      // Sweeping concave roof silhouette with flying upturned corners!
      const isSideRidge = style !== 'pagoda' && rotY;
      const ridgeHalfW = isSideRidge
        ? Math.max(2, (style === 'irimoya' ? Math.max(2, wLen * 0.56) : wLen) / 2)
        : 0.4;
      const apexY = baseY + rise;

      ctx.beginPath();
      // Left upturned flying eave tip -> concave swoop up to left ridge end
      ctx.moveTo(toX(x0 - totalW / 2), toY(baseY + tipLift));
      ctx.quadraticCurveTo(toX(x0 - totalW * 0.34), toY(baseY - 0.1), toX(x0 - ridgeHalfW), toY(apexY));
      if (isSideRidge) {
        ctx.lineTo(toX(x0 + ridgeHalfW), toY(apexY));
      } else {
        ctx.lineTo(toX(x0), toY(apexY + 0.5));
      }
      // Concave swoop down to right upturned flying eave tip
      ctx.quadraticCurveTo(toX(x0 + totalW * 0.34), toY(baseY - 0.1), toX(x0 + totalW / 2), toY(baseY + tipLift));
      // Lower dark soffit lip
      ctx.lineTo(toX(x0 + totalW / 2 - 0.8), toY(baseY + tipLift - 1.1));
      ctx.lineTo(toX(x0 - totalW / 2 + 0.8), toY(baseY + tipLift - 1.1));
      ctx.closePath();
      ctx.fillStyle = roofCol;
      ctx.fill();
      ctx.strokeStyle = strokeCol;
      ctx.lineWidth = 0.75;
      ctx.stroke();

      // Irimoya upper plaster gable triangle when viewing gable end (!rotY)
      if (!rotY && style === 'irimoya' && rise >= 4) {
        const gW = visWallW * 0.52;
        const gBase = baseY + rise * 0.35;
        ctx.beginPath();
        ctx.moveTo(toX(x0 - gW / 2), toY(gBase));
        ctx.lineTo(toX(x0), toY(apexY - 0.6));
        ctx.lineTo(toX(x0 + gW / 2), toY(gBase));
        ctx.closePath();
        ctx.fillStyle = plasterCol;
        ctx.fill();
        ctx.strokeStyle = woodCol;
        ctx.lineWidth = Math.max(0.8, 0.4 * sc);
        ctx.stroke();
      }

      // Ridge crest beam & gilded shachihoko finials
      ctx.strokeStyle = ridgeCol;
      ctx.lineWidth = Math.max(1.2, 0.7 * sc);
      ctx.beginPath();
      ctx.moveTo(toX(x0 - ridgeHalfW), toY(apexY + 0.35));
      ctx.lineTo(toX(x0 + ridgeHalfW), toY(apexY + 0.35));
      ctx.stroke();

      ctx.fillStyle = finCol;
      if (isSideRidge) {
        for (const side of [-1, 1]) {
          ctx.fillRect(toX(x0 + side * ridgeHalfW - 0.5), toY(apexY + 1.8), Math.max(1.5, 1.0 * sc), Math.max(1.8, 1.6 * sc));
        }
      } else if (style === 'pagoda' && g.sorin) {
        const sh = Math.max(4, Math.round(g.sorinHeight || 6));
        ctx.strokeStyle = finCol;
        ctx.lineWidth = Math.max(1.3, 0.65 * sc);
        ctx.beginPath();
        ctx.moveTo(toX(x0), toY(apexY + 0.4));
        ctx.lineTo(toX(x0), toY(apexY + 1 + sh));
        ctx.stroke();
        // Sorin jewel rings
        ctx.fillStyle = finCol;
        ctx.beginPath();
        ctx.arc(toX(x0), toY(apexY + 1 + sh), Math.max(1.5, 0.55 * sc), 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillRect(toX(x0 - 0.5), toY(apexY + 1.8), Math.max(1.5, 1.0 * sc), Math.max(1.6, 1.5 * sc));
      }

      // Hanging glowing corner lanterns beneath flying eaves
      if (g.lanterns !== false) {
        ctx.fillStyle = '#f5c26b';
        for (const side of [-1, 1]) {
          ctx.beginPath();
          ctx.arc(toX(x0 + side * (totalW / 2 - 0.8)), toY(baseY + tipLift - 1.8), Math.max(1.2, sc * 0.35), 0, Math.PI * 2);
          ctx.fill();
        }
      }
      return;
    }

    if (kind === 'ea_facade') {
      const sides = { front: true, back: true, left: true, right: true, ...(g.sides || {}) };
      if (!sides.front && !rotY) return;
      const ep = eastAsianFramePalette(g.paletteId || built.palette.id);
      const pillarCol = stateColor(`minecraft:${ep.pillarPlanks}`);
      const beamCol = stateColor(`minecraft:${ep.beamPlanks}`);
      const shojiCol = stateColor(`minecraft:${ep.shojiGlass}`);
      const bw = rotY ? (g.length || 11) : (g.span || 11);
      const bh = Math.max(4, g.wallHeight || 6);
      const baySp = Math.max(3, g.baySpacing || 4);

      // Horizontal nageshi tie-beams
      ctx.fillStyle = pillarCol;
      ctx.fillRect(toX(x0 - bw / 2 - 0.3), toY(y0 + bh), (bw + 0.6) * sc, Math.max(1, 0.7 * sc));
      if (bh >= 8) {
        ctx.fillRect(toX(x0 - bw / 2 - 0.3), toY(y0 + bh * 0.52), (bw + 0.6) * sc, Math.max(1, 0.6 * sc));
      }

      // Exposed vertical crimson/timber posts & glowing shoji lattice panes
      const nBays = Math.max(1, Math.round(bw / baySp));
      for (let i = 0; i <= nBays; i++) {
        const px = x0 - bw / 2 + (bw * i) / nBays;
        if (g.skipCenterFront && Math.abs(px - x0) <= 1.6) continue;
        ctx.fillStyle = pillarCol;
        ctx.fillRect(toX(px - 0.35), toY(y0 + bh), Math.max(1.1, 0.75 * sc), bh * sc);
      }
      for (let i = 0; i < nBays; i++) {
        const wx = x0 - bw / 2 + (bw * (i + 0.5)) / nBays;
        if (g.skipCenterFront && Math.abs(wx - x0) <= 2.2) continue;
        const ww = Math.min(2.2, (bw / nBays) * 0.52);
        const wh = Math.min(2.6, bh * 0.44);
        ctx.fillStyle = shojiCol;
        ctx.fillRect(toX(wx - ww / 2), toY(y0 + bh * 0.25 + wh), ww * sc, wh * sc);
        ctx.strokeStyle = beamCol;
        ctx.lineWidth = 0.65;
        ctx.strokeRect(toX(wx - ww / 2), toY(y0 + bh * 0.25 + wh), ww * sc, wh * sc);
      }

      // Raised wrap-around wooden engawa veranda & balustrade
      if (g.veranda) {
        const vw = bw + 4;
        ctx.fillStyle = beamCol;
        ctx.fillRect(toX(x0 - vw / 2), toY(y0 + 1.1), vw * sc, Math.max(1.3, 1.1 * sc));
        ctx.strokeStyle = pillarCol;
        ctx.lineWidth = Math.max(0.9, 0.45 * sc);
        ctx.beginPath();
        ctx.moveTo(toX(x0 - vw / 2), toY(y0 + 2.0));
        ctx.lineTo(toX(x0 + vw / 2), toY(y0 + 2.0));
        ctx.stroke();
      }
      return;
    }

    if (kind === 'ea_torii') {
      const ep = eastAsianFramePalette(g.paletteId || built.palette.id);
      const pillarCol = stateColor(`minecraft:${ep.pillarPlanks}`);
      const roofCol = stateColor(`minecraft:${ep.roofBlock}`);
      const stoneCol = stateColor(`minecraft:${ep.stoneDark}`);
      const finCol = stateColor(`minecraft:${ep.finialBlock}`);
      const span = Math.max(5, g.portalWidth || 7);
      const th = Math.max(6, g.portalHeight || 9);
      const half = span / 2;
      const nukiY = y0 + th - 3;
      const kasagiY = y0 + th - 1;

      // Twin stone kamebara pedestals + vermilion pillars
      for (const side of [-1, 1]) {
        const px = x0 + side * half;
        ctx.fillStyle = stoneCol;
        ctx.fillRect(toX(px - 0.8), toY(y0 + 2), Math.max(1.8, 1.6 * sc), 2 * sc);
        ctx.fillStyle = pillarCol;
        ctx.fillRect(toX(px - 0.5), toY(kasagiY), Math.max(1.5, 1.0 * sc), (th - 3) * sc);
      }
      // Lower nuki horizontal tie-beam + central golden plaque
      ctx.fillStyle = pillarCol;
      ctx.fillRect(toX(x0 - half - 2), toY(nukiY + 0.9), (span + 4) * sc, Math.max(1.4, 0.9 * sc));
      ctx.fillStyle = finCol;
      ctx.fillRect(toX(x0 - 0.6), toY(kasagiY), Math.max(1.4, 1.2 * sc), Math.max(1.6, 1.6 * sc));

      // Sweeping upturned curved kasagi lintel + dark ceramic roof tile cap
      ctx.beginPath();
      ctx.moveTo(toX(x0 - half - 3.2), toY(kasagiY + 2.2));
      ctx.quadraticCurveTo(toX(x0), toY(kasagiY + 0.6), toX(x0 + half + 3.2), toY(kasagiY + 2.2));
      ctx.lineTo(toX(x0 + half + 2.8), toY(kasagiY + 0.7));
      ctx.quadraticCurveTo(toX(x0), toY(kasagiY - 0.3), toX(x0 - half - 2.8), toY(kasagiY + 0.7));
      ctx.closePath();
      ctx.fillStyle = roofCol;
      ctx.fill();
      ctx.strokeStyle = pillarCol;
      ctx.lineWidth = Math.max(1, 0.55 * sc);
      ctx.stroke();

      // Twin hanging ceremonial lanterns
      ctx.fillStyle = '#f5c26b';
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(toX(x0 + side * (half + 2)), toY(nukiY - 0.8), Math.max(1.2, 0.4 * sc), 0, Math.PI * 2);
        ctx.fill();
      }
      return;
    }

    if (kind === 'ea_wall') {
      const sp = eastAsianWallSpec(g);
      const ep = eastAsianFramePalette(sp.paletteId);
      const xMin = x0 - sp.W / 2;
      const yBase = y0;
      const bands = EA_WALL_GRADIENTS[sp.paletteId] || EA_WALL_GRADIENTS['kyoto-crimson'];
      const plasterCol = stateColor(`minecraft:${ep.plasterBlock}`);
      const roofCol = stateColor(`minecraft:${ep.roofBlock}`);
      const pillarCol = stateColor(`minecraft:${ep.pillarPlanks}`);
      const makeGrad = (topY) => {
        const gr = ctx.createLinearGradient(0, toY(yBase), 0, toY(topY));
        for (const [stop, entries] of bands) {
          gr.addColorStop(stop, stateColor(`minecraft:${entries[0][0]}`));
        }
        return gr;
      };

      const drawEaSpan = (sx0, sw, wallH) => {
        const wallTop = yBase + wallH;
        const dobeiH = Math.max(2, sp.parapetH - 1);
        const roofTop = wallTop + sp.parapetH + 1;
        const grad = makeGrad(wallTop);
        // 1. Weathered ishigaki battered stone wall body
        ctx.fillStyle = grad;
        ctx.fillRect(toX(sx0), toY(wallTop), sw * sc, wallH * sc);
        ctx.strokeStyle = strokeCol;
        ctx.lineWidth = 0.7;
        ctx.strokeRect(toX(sx0), toY(wallTop), sw * sc, wallH * sc);

        // Dark mossy stone plinth foot
        ctx.fillStyle = stateColor(`minecraft:${ep.stoneDark}`);
        ctx.fillRect(toX(sx0), toY(yBase + sp.tier.plinthH), sw * sc, sp.tier.plinthH * sc);

        // Rhythmic crimson/stone pilasters
        const bay = sp.baySpacing || 5;
        const nBays = Math.max(1, Math.round(sw / bay));
        for (let i = 0; i <= nBays; i++) {
          const bx = sx0 + (sw * i) / nBays;
          if (sp.gate && Math.abs(bx - (xMin + sp.gate.cx)) <= sp.gate.archW / 2 + 1) continue;
          ctx.fillStyle = pillarCol;
          ctx.fillRect(toX(bx - 0.35), toY(wallTop + dobeiH), Math.max(1.1, 0.7 * sc), (wallH + dobeiH) * sc);
        }

        // 2. Crisp white shikkui plaster upper dobei breastwork with dark sama arrow loopholes
        ctx.fillStyle = plasterCol;
        ctx.fillRect(toX(sx0), toY(wallTop + dobeiH), sw * sc, dobeiH * sc);
        ctx.strokeStyle = strokeCol;
        ctx.lineWidth = 0.6;
        ctx.strokeRect(toX(sx0), toY(wallTop + dobeiH), sw * sc, dobeiH * sc);
        ctx.fillStyle = darkVoid;
        for (let u = 1.5; u < sw - 1; u += 3) {
          if (sp.gate && Math.abs((sx0 + u) - (xMin + sp.gate.cx)) <= sp.gate.archW / 2 + 1) continue;
          ctx.fillRect(toX(sx0 + u - 0.3), toY(wallTop + dobeiH * 0.75), Math.max(1.1, 0.6 * sc), Math.max(1.2, 0.8 * sc));
        }

        // 3. Overhanging dark ceramic-tile coping eave crowning the wall!
        ctx.fillStyle = roofCol;
        ctx.beginPath();
        ctx.moveTo(toX(sx0 - 0.8), toY(wallTop + dobeiH + 0.2));
        ctx.lineTo(toX(sx0 + 0.4), toY(roofTop));
        ctx.lineTo(toX(sx0 + sw - 0.4), toY(roofTop));
        ctx.lineTo(toX(sx0 + sw + 0.8), toY(wallTop + dobeiH + 0.2));
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = strokeCol;
        ctx.lineWidth = 0.7;
        ctx.stroke();
      };

      if (sp.plan === 'stepped') {
        const stages = 3;
        const stageW = sp.W / stages;
        for (let i = 0; i < stages; i++) {
          const sh = sp.H + Math.round((sp.stepRise * i) / (stages - 1));
          drawEaSpan(xMin + i * stageW, stageW, sh);
        }
      } else {
        drawEaSpan(xMin, sp.W, sp.H);
      }

      // Projecting square bastion yagura turrets in elevation
      for (const bn of sp.bastions) {
        const bx = xMin + bn.cx;
        const bW = bn.radius * 2;
        const bTop = yBase + sp.H + sp.parapetH + (bn.crownBonus || 2);
        const grad = makeGrad(yBase + sp.H);
        ctx.fillStyle = grad;
        ctx.fillRect(toX(bx - bW / 2), toY(yBase + sp.H), bW * sc, sp.H * sc);
        ctx.fillStyle = plasterCol;
        ctx.fillRect(toX(bx - bW / 2), toY(bTop - 2), bW * sc, (bTop - 2 - (yBase + sp.H)) * sc);
        // Sweeping upturned yagura watchtower roof cap!
        ctx.fillStyle = roofCol;
        ctx.beginPath();
        ctx.moveTo(toX(bx - bW / 2 - 1.6), toY(bTop - 1.6));
        ctx.lineTo(toX(bx), toY(bTop + 2.4));
        ctx.lineTo(toX(bx + bW / 2 + 1.6), toY(bTop - 1.6));
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = strokeCol;
        ctx.lineWidth = 0.7;
        ctx.stroke();
      }

      // Otemon vaulted gatehouse archway & crimson timber lintel for 'gate-wall'
      if (sp.gate) {
        const gx = xMin + sp.gate.cx;
        const aw = sp.gate.archW;
        const ah = sp.gate.archH;
        ctx.fillStyle = pillarCol;
        for (const side of [-1, 1]) {
          ctx.fillRect(toX(gx + side * (aw / 2 + 0.9) - 0.6), toY(yBase + ah + 1.5), Math.max(1.5, 1.2 * sc), (ah + 1.5) * sc);
        }
        ctx.fillRect(toX(gx - aw / 2 - 1.5), toY(yBase + ah + 1.5), (aw + 3) * sc, Math.max(1.5, 1.2 * sc));
        ctx.fillStyle = darkVoid;
        ctx.fillRect(toX(gx - aw / 2), toY(yBase + ah), aw * sc, ah * sc);
      }
      return;
    }

    // Default: kind === 'roof'
    const span = g.span || 12, rise = g.rise || 10, wallH = g.wallHeight || 0, len = g.length || 16;
    const wallHalf = (g.wallSpan ?? (span - 2)) / 2;
    const mode = wallH >= 3 ? (g.buttresses || 'none') : 'none';
    const gap = Math.max(2, g.buttressGap || 2);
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
          ctx.beginPath();
          ctx.moveTo(toX(pxL), toY(pierTop));
          ctx.lineTo(toX(pxL + pxW / 2), toY(pierTop + 3));
          ctx.lineTo(toX(pxL + pxW), toY(pierTop));
          ctx.closePath(); ctx.fill(); ctx.stroke();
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
    } else if (s.type === 'dome') {
      ctx.ellipse(toX(x0), toY(y0 - sy / 2), Math.max(1.5, (sx / 2) * sc), Math.max(1.5, sy * sc), 0, Math.PI, 0, false);
      ctx.closePath();
    } else if (s.type === 'cylinder' && rotX) {
      const r = (sx / 2) * sc;
      ctx.arc(toX(x0), toY(y0), Math.max(1.5, r), 0, Math.PI * 2);
    } else {
      ctx.rect(toX(x0 - sx / 2), toY(y0 + sy / 2), sx * sc, sy * sc);
    }
    ctx.fillStyle = isOpening ? darkVoid : blockColor(s.material);
    ctx.fill();
    ctx.strokeStyle = isOpening ? (light ? 'rgba(0,0,0,0.45)' : 'rgba(255,255,255,0.35)') : strokeCol;
    ctx.lineWidth = isOpening ? 0.9 : 0.7;
    ctx.stroke();
  };

  for (const s of solids) drawShape(s, false);
  for (const s of openings) drawShape(s, true);
  for (const s of overlays) drawGothicFrameElev(s);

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
  items.sort((a, b) => (a.position[1] - a.scale[1] / 2) - (b.position[1] - b.scale[1] / 2));
  const trimCol = blockColor(built.palette.mats.trim || 'polished_blackstone_bricks');

  for (const s of items) {
    if (s.type === 'gothic_frame') {
      const g = s.gothic || {};
      const kind = g.kind || 'roof';
      if (kind === 'portal') {
        const pw = Math.max(5, (g.portalWidth || 3) + 2);
        const pd = g.portalStyle === 'manor_porch' ? 4 : 3;
        ctx.fillStyle = trimCol;
        ctx.fillRect(tx(s.position[0] - pw / 2), tz(s.position[2]), pw * sc, pd * sc);
        continue;
      }
      if (kind === 'fortified_wall') {
        const sp = fortifiedWallSpec(g);
        const ox = s.position[0] - sp.W / 2;
        const oz = s.position[2] - sp.D / 2;
        const wallCol = blockColor(built.palette.mats.wall || 'deepslate_bricks');
        const walkCol = blockColor(built.palette.mats.infill || 'tuff_bricks');
        ctx.save();
        ctx.lineCap = 'butt';
        ctx.lineJoin = 'round';
        // Outer battered & machicolated envelope
        for (const e of sp.edges) {
          ctx.strokeStyle = trimCol;
          ctx.lineWidth = Math.max(4, (sp.T + 1.4) * sc);
          ctx.beginPath();
          ctx.moveTo(tx(ox + e.ax), tz(oz + e.az));
          ctx.lineTo(tx(ox + e.bx), tz(oz + e.bz));
          ctx.stroke();
        }
        // Main thick masonry body
        for (const e of sp.edges) {
          ctx.strokeStyle = wallCol;
          ctx.lineWidth = Math.max(3, sp.T * sc);
          ctx.beginPath();
          ctx.moveTo(tx(ox + e.ax), tz(oz + e.az));
          ctx.lineTo(tx(ox + e.bx), tz(oz + e.bz));
          ctx.stroke();
        }
        // Projecting bastion drums
        for (const bn of sp.bastions) {
          ctx.beginPath();
          ctx.arc(tx(ox + bn.cx), tz(oz + bn.cz), Math.max(2.5, (bn.radius + 0.6) * sc), 0, Math.PI * 2);
          ctx.fillStyle = trimCol;
          ctx.fill();
          ctx.beginPath();
          ctx.arc(tx(ox + bn.cx), tz(oz + bn.cz), Math.max(2, bn.radius * sc), 0, Math.PI * 2);
          ctx.fillStyle = wallCol;
          ctx.fill();
          ctx.beginPath();
          ctx.arc(tx(ox + bn.cx), tz(oz + bn.cz), Math.max(1.2, Math.max(1, bn.radius - 1.5) * sc), 0, Math.PI * 2);
          ctx.fillStyle = walkCol;
          ctx.fill();
        }
        // Walkable central wall-walk allure strip
        for (const e of sp.edges) {
          ctx.strokeStyle = walkCol;
          ctx.lineWidth = Math.max(1.5, Math.max(1.4, sp.T - 3) * sc);
          ctx.beginPath();
          ctx.moveTo(tx(ox + e.ax), tz(oz + e.az));
          ctx.lineTo(tx(ox + e.bx), tz(oz + e.bz));
          ctx.stroke();
        }
        // Gate archway passage cutout marker
        if (sp.gate) {
          const gx = ox + sp.gate.cx;
          const gz = oz + sp.gate.cz;
          ctx.fillStyle = light ? '#232732' : '#0b0d12';
          ctx.fillRect(tx(gx - sp.gate.archW / 2), tz(gz - sp.halfT - 1.2), sp.gate.archW * sc, (sp.T + 2.4) * sc);
        }
        // Flush open connector ticks (show where segments snap together)
        ctx.fillStyle = '#53c8ff';
        for (const c of sp.connectors) {
          const cxp = tx(ox + c.x);
          const czp = tz(oz + c.z);
          const horiz = c.edge === 'west' || c.edge === 'east';
          const cw = horiz ? Math.max(2, 1.1 * sc) : Math.max(4, (sp.T - 1) * sc);
          const ch = horiz ? Math.max(4, (sp.T - 1) * sc) : Math.max(2, 1.1 * sc);
          ctx.fillRect(cxp - cw / 2, czp - ch / 2, cw, ch);
        }
        ctx.restore();
        continue;
      }
      if (kind === 'ea_wall') {
        const sp = eastAsianWallSpec(g);
        const ep = eastAsianFramePalette(sp.paletteId);
        const ox = s.position[0] - sp.W / 2;
        const oz = s.position[2] - sp.D / 2;
        const stoneCol = stateColor(`minecraft:${ep.stoneBlock}`);
        const plasterCol = stateColor(`minecraft:${ep.plasterBlock}`);
        const roofCol = stateColor(`minecraft:${ep.roofBlock}`);
        ctx.save();
        ctx.lineCap = 'butt';
        ctx.lineJoin = 'round';
        // Outer battered ishigaki stone envelope
        for (const e of sp.edges) {
          ctx.strokeStyle = stoneCol;
          ctx.lineWidth = Math.max(4, (sp.T + 1.8) * sc);
          ctx.beginPath();
          ctx.moveTo(tx(ox + e.ax), tz(oz + e.az));
          ctx.lineTo(tx(ox + e.bx), tz(oz + e.bz));
          ctx.stroke();
        }
        // Dark ceramic tile coping roof eave band
        for (const e of sp.edges) {
          ctx.strokeStyle = roofCol;
          ctx.lineWidth = Math.max(3, (sp.T - 0.6) * sc);
          ctx.beginPath();
          ctx.moveTo(tx(ox + e.ax), tz(oz + e.az));
          ctx.lineTo(tx(ox + e.bx), tz(oz + e.bz));
          ctx.stroke();
        }
        // Central white plaster / ridge walk strip
        for (const e of sp.edges) {
          ctx.strokeStyle = plasterCol;
          ctx.lineWidth = Math.max(1.4, Math.max(1.2, sp.T - 3.6) * sc);
          ctx.beginPath();
          ctx.moveTo(tx(ox + e.ax), tz(oz + e.az));
          ctx.lineTo(tx(ox + e.bx), tz(oz + e.bz));
          ctx.stroke();
        }
        // Projecting square bastion yagura corners
        for (const bn of sp.bastions) {
          const r = bn.radius;
          ctx.fillStyle = roofCol;
          ctx.fillRect(tx(ox + bn.cx - r - 0.8), tz(oz + bn.cz - r - 0.8), (r * 2 + 1.6) * sc, (r * 2 + 1.6) * sc);
          ctx.strokeStyle = plasterCol;
          ctx.lineWidth = 0.8;
          ctx.strokeRect(tx(ox + bn.cx - r), tz(oz + bn.cz - r), r * 2 * sc, r * 2 * sc);
        }
        // Otemon gatehouse passage cutout
        if (sp.gate) {
          const gx = ox + sp.gate.cx;
          const gz = oz + sp.gate.cz;
          ctx.fillStyle = light ? '#232732' : '#0b0d12';
          ctx.fillRect(tx(gx - sp.gate.archW / 2), tz(gz - sp.halfT - 1.2), sp.gate.archW * sc, (sp.T + 2.4) * sc);
        }
        // Flush open connector ticks (snap-append faces)
        ctx.fillStyle = '#53c8ff';
        for (const c of sp.connectors) {
          const cxp = tx(ox + c.x);
          const czp = tz(oz + c.z);
          const horiz = c.edge === 'west' || c.edge === 'east';
          const cw = horiz ? Math.max(2, 1.1 * sc) : Math.max(4, (sp.T - 1) * sc);
          const ch = horiz ? Math.max(4, (sp.T - 1) * sc) : Math.max(2, 1.1 * sc);
          ctx.fillRect(cxp - cw / 2, czp - ch / 2, cw, ch);
        }
        ctx.restore();
        continue;
      }
      if (kind === 'ea_roof') {
        const ep = eastAsianFramePalette(g.paletteId || built.palette.id);
        const roofCol = stateColor(`minecraft:${ep.roofBlock}`);
        const ridgeCol = stateColor(`minecraft:${ep.ridgeBlock}`);
        const rotY = Math.round(((s.rotation && s.rotation[1]) || 0) / 90) % 2 !== 0;
        const eave = Math.max(2, Math.round(g.eaveOverhang ?? 3));
        const rawW = (g.wallSpan || 11) + eave * 2;
        const rawD = (g.wallLen || 13) + eave * 2;
        const rw = rotY ? rawD : rawW;
        const rd = rotY ? rawW : rawD;
        const xL = tx(s.position[0] - rw / 2);
        const zT = tz(s.position[2] - rd / 2);
        ctx.fillStyle = roofCol;
        ctx.fillRect(xL, zT, rw * sc, rd * sc);
        ctx.strokeStyle = light ? 'rgba(0,0,0,0.4)' : 'rgba(255,255,255,0.28)';
        ctx.lineWidth = 0.7;
        ctx.strokeRect(xL, zT, rw * sc, rd * sc);
        // Subtle hip diagonals & central ridge line
        ctx.strokeStyle = ridgeCol;
        ctx.lineWidth = Math.max(0.9, 0.45 * sc);
        ctx.beginPath();
        if ((g.roofStyle || 'irimoya') === 'pagoda') {
          ctx.moveTo(xL, zT); ctx.lineTo(xL + rw * sc, zT + rd * sc);
          ctx.moveTo(xL + rw * sc, zT); ctx.lineTo(xL, zT + rd * sc);
        } else if (rotY) {
          const inset = rw * 0.22 * sc;
          ctx.moveTo(xL + inset, zT + (rd * sc) / 2);
          ctx.lineTo(xL + rw * sc - inset, zT + (rd * sc) / 2);
        } else {
          const inset = rd * 0.22 * sc;
          ctx.moveTo(xL + (rw * sc) / 2, zT + inset);
          ctx.lineTo(xL + (rw * sc) / 2, zT + rd * sc - inset);
        }
        ctx.stroke();
        continue;
      }
      if (kind === 'ea_facade') {
        if (!g.veranda) continue;
        const ep = eastAsianFramePalette(g.paletteId || built.palette.id);
        const rotY = Math.round(((s.rotation && s.rotation[1]) || 0) / 90) % 2 !== 0;
        const rawW = (g.span || 11) + 4;
        const rawD = (g.length || 13) + 4;
        const vw = rotY ? rawD : rawW;
        const vd = rotY ? rawW : rawD;
        ctx.strokeStyle = stateColor(`minecraft:${ep.beamPlanks}`);
        ctx.lineWidth = Math.max(1.6, 1.4 * sc);
        ctx.strokeRect(tx(s.position[0] - vw / 2), tz(s.position[2] - vd / 2), vw * sc, vd * sc);
        continue;
      }
      if (kind === 'ea_torii') {
        const ep = eastAsianFramePalette(g.paletteId || built.palette.id);
        const rotY = Math.round(((s.rotation && s.rotation[1]) || 0) / 90) % 2 !== 0;
        const span = (g.portalWidth || 7) + 6;
        const rw = rotY ? 2.6 : span;
        const rd = rotY ? span : 2.6;
        ctx.fillStyle = stateColor(`minecraft:${ep.pillarPlanks}`);
        ctx.fillRect(tx(s.position[0] - rw / 2), tz(s.position[2] - rd / 2), Math.max(2, rw * sc), Math.max(2, rd * sc));
        continue;
      }
      if (kind !== 'roof') continue;
      const mode = (g.wallHeight || 0) >= 3 ? (g.buttresses || 'none') : 'none';
      if (mode === 'none') continue;
      const rotY = Math.round(((s.rotation && s.rotation[1]) || 0) / 90) % 2 !== 0;
      const len = g.length || 16, baySp = Math.max(4, g.baySpacing || 6);
      const wallHalf = (g.wallSpan ?? ((g.span || 12) - 2)) / 2;
      const off = wallHalf + (mode === 'flying' ? (g.buttressGap || 2) + 1 : 1);
      const usable = Math.max(2, len - 4);
      const n = Math.max(1, Math.round(usable / baySp));
      ctx.fillStyle = trimCol;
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
    if (s.type === 'cylinder' || s.type === 'tube' || s.type === 'cone' || s.type === 'dome') {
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

function layoutVisualSignature(built) {
  const plan = built.meta?.plan || '';
  const feats = (built.meta?.features || []).join('|');
  const dims = built.bounds.size.join('x');
  const coords = built.shapes.slice(0, 6).map((s) => `${s.position[0]},${s.position[2]}`).join(';');
  return `${plan}|${dims}|${feats}|${coords}`;
}

export class LayoutBrowser {
  constructor({ onLoad }) {
    this.onLoad = onLoad;
    this.styleId = 'gothic';
    this.category = 'all';
    this.layoutId = 'gothic-fusion-generator';
    this.paletteId = getStyle('gothic').defaultPalette;
    this.sizes = new Map(); // layoutId -> { width, length, wallHeight, roofRise }
    this.genOpts = new Map(); // layoutId -> { seed, plan }
    this.init();
  }

  currentSize(id = this.layoutId) {
    const l = getLayout(id);
    if (!this.sizes.has(id)) this.sizes.set(id, { ...l.defaults });
    return this.sizes.get(id);
  }

  currentOpts(id = this.layoutId) {
    const l = getLayout(id);
    if (!l.randomizable) return {};
    if (!this.genOpts.has(id)) {
      this.genOpts.set(id, { seed: l.defaultSeed || 1042, plan: l.defaultPlan || 'random' });
    }
    return this.genOpts.get(id);
  }

  // Roll a new seed that guarantees a visibly distinct variation (and a new plan when in 'random' mode).
  rollDistinctSeed(id = this.layoutId) {
    const l = getLayout(id);
    if (!l.randomizable) return;
    const sz = this.currentSize(id);
    const opts = this.currentOpts(id);
    const prev = buildLayout(id, sz, this.paletteId, opts);
    const prevPlan = prev.meta?.plan || '';
    const prevSig = layoutVisualSignature(prev);

    let bestSeed = Math.floor(1000 + Math.random() * 899999);
    for (let i = 0; i < 18; i++) {
      const cand = Math.floor(1000 + Math.random() * 899999);
      if (cand === opts.seed) continue;
      const testBuilt = buildLayout(id, sz, this.paletteId, { ...opts, seed: cand });
      const testPlan = testBuilt.meta?.plan || '';
      const testSig = layoutVisualSignature(testBuilt);
      if (opts.plan === 'random') {
        if (testPlan && testPlan !== prevPlan) { bestSeed = cand; break; }
      } else if (testSig !== prevSig) {
        bestSeed = cand; break;
      }
      bestSeed = cand;
    }
    opts.seed = bestSeed;
  }

  init() {
    this.renderStyles();
    this.renderCategories();
    this.renderGrid();
    this.renderInspector();

    const load = (targetView, extra = {}) => {
      const built = buildLayout(this.layoutId, this.currentSize(), this.paletteId, this.currentOpts());
      const replace = $('lb-replace').checked;
      this.onLoad(built, { targetView, replace, ...extra });
    };
    $('lb-build-layers').onclick = () => load('layers');
    $('lb-build-blocks').onclick = () => load('blocks');
    $('lb-build-design').onclick = () => load('design');
    const litBtn = $('lb-build-litematica');
    if (litBtn) litBtn.onclick = () => load('blocks', { openLitematica: true });

    const randBtn = $('lb-rand-btn');
    if (randBtn) {
      randBtn.onclick = () => {
        this.rollDistinctSeed(this.layoutId);
        this.renderInspector();
        this.renderGrid();
      };
    }
    const surpriseBtn = $('lb-surprise-btn');
    if (surpriseBtn) {
      surpriseBtn.onclick = () => {
        const pool = this.visibleLayouts();
        if (!pool.length) return;
        const others = pool.length > 1 ? pool.filter((l) => l.id !== this.layoutId) : pool;
        const pick = others[Math.floor(Math.random() * others.length)];
        this.layoutId = pick.id;
        if (pick.randomizable) {
          this.currentOpts(pick.id).plan = 'random';
          this.rollDistinctSeed(pick.id);
        }
        this.renderGrid();
        this.renderInspector();
        const selCard = $('lb-grid')?.querySelector('.lb-card.sel');
        if (selCard) selCard.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      };
    }
    const seedIn = $('lb-seed');
    if (seedIn) {
      seedIn.addEventListener('change', () => {
        const v = Math.round(parseFloat(seedIn.value));
        if (!Number.isFinite(v) || v < 1) return;
        this.currentOpts().seed = Math.max(1, Math.min(999999, v));
        this.renderInspector();
        this.renderGrid();
      });
    }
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
    const surpriseBtn = $('lb-surprise-btn');
    if (surpriseBtn) surpriseBtn.hidden = !!st.comingSoon;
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
        <p class="muted">We're building out one architectural style at a time with full size controls and curated block palettes. Explore <b>🏰 Gothic</b> or <b>⛩ Japanese</b> right now.</p>
        <div class="btn-row" style="justify-content:center;gap:8px">
          <button type="button" class="primary" id="lb-back-gothic">Explore Gothic</button>
          <button type="button" id="lb-back-ea">Explore Japanese</button>
        </div>
      </div>`;
      $('lb-back-gothic').onclick = () => {
        this.styleId = 'gothic'; this.category = 'all';
        this.paletteId = getStyle('gothic').defaultPalette;
        const first = LAYOUTS.find((l) => l.style === 'gothic');
        if (first) this.layoutId = first.id;
        this.renderStyles(); this.renderCategories(); this.renderGrid(); this.renderInspector();
      };
      $('lb-back-ea').onclick = () => {
        this.styleId = 'japanese'; this.category = 'all';
        this.paletteId = getStyle('japanese').defaultPalette;
        const first = LAYOUTS.find((l) => l.style === 'japanese');
        if (first) this.layoutId = first.id;
        this.renderStyles(); this.renderCategories(); this.renderGrid(); this.renderInspector();
      };
      return;
    }
    insp.hidden = false;
    const isEA = st.id === 'japanese';
    const catLabels = {
      wall: 'Walls',
      fusion: 'Fusion',
      church: isEA ? 'Temple' : 'Church',
      house: isEA ? 'Estate' : 'House',
      castle: 'Castle',
      inn: isEA ? 'Ryokan' : 'Inn',
      observatory: 'Tower',
      guild: 'Guild',
    };
    for (const l of this.visibleLayouts()) {
      const built = buildLayout(l.id, this.currentSize(l.id), this.paletteId, this.currentOpts(l.id));
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'lb-card' + (l.id === this.layoutId ? ' sel' : '');
      const sub = l.randomizable && built.meta ? `${built.meta.planLabel} · Seed #${built.meta.seed}` : l.subtitle;
      card.innerHTML = `
        <canvas class="lb-card-cv" width="280" height="128"></canvas>
        <div class="lb-card-body">
          <div class="lb-card-head"><b>${l.name}</b><span class="lb-cat${l.category === 'fusion' ? ' fusion' : ''}">${l.randomizable ? '🎲 ' : ''}${catLabels[l.category] || l.category}</span></div>
          <small class="muted">${sub}</small>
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
    const opts = this.currentOpts(l.id);
    const built = buildLayout(l.id, sz, this.paletteId, opts);

    $('lb-name').textContent = l.name;
    $('lb-desc').textContent = l.desc;

    // Randomizable Plan & Seed Generator section (works for Walls, Manor/Estate & Fusion Generators!)
    const randSec = $('lb-random-sec');
    if (randSec) {
      randSec.hidden = !l.randomizable;
      if (l.randomizable) {
        const plans = l.plans || MANOR_PLANS;
        const randTitle = $('lb-rand-title');
        if (randTitle) randTitle.textContent = l.randomTitle || 'Layout';
        $('lb-seed').value = opts.seed;
        $('lb-rand-plan-name').textContent = built.meta ? built.meta.planLabel : '';
        const planWrap = $('lb-plan-btns');
        planWrap.innerHTML = '';
        for (const p of plans) {
          const b = document.createElement('button');
          b.type = 'button';
          b.textContent = p.label;
          b.title = p.title;
          b.className = opts.plan === p.id ? 'active' : '';
          b.onclick = () => {
            opts.plan = p.id;
            if (p.id === 'random') this.rollDistinctSeed(l.id);
            this.renderInspector();
            this.renderGrid();
          };
          planWrap.appendChild(b);
        }
        const randBtn = $('lb-rand-btn');
        if (randBtn) {
          const activePlan = plans.find((p) => p.id === opts.plan);
          if (opts.plan === 'random') {
            const styleName = st.name;
            randBtn.textContent = l.category === 'wall'
              ? '🎲 Generate random wall segment'
              : l.category === 'fusion'
                ? `🎲 Generate random ${styleName} fusion`
                : l.style === 'japanese'
                  ? '🎲 Generate random Japanese estate'
                  : '🎲 Generate random Gothic manor';
          } else {
            randBtn.textContent = `🎲 Shuffle ${activePlan ? activePlan.title : 'layout'} variations`;
          }
        }
        const featWrap = $('lb-features');
        featWrap.innerHTML = (built.meta?.features || []).map((f) => `<span>${f}</span>`).join('');
      }
    }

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

    // Palette picker (preferred dark stone first, showing real Minecraft block texture gradient strips)
    const palWrap = $('lb-palettes');
    palWrap.innerHTML = '';
    for (const p of st.palettes || []) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'lb-pal' + (p.id === this.paletteId ? ' sel' : '');
      const gradIds = paletteGradientSwatches(p.id, p.mats);
      const texStrip = gradIds.map((id) => {
        const info = blockTextureInfo(id);
        return `<span class="lb-tex-tile" title="${blockName(id)}">${mcIconHTML(info, 20)}</span>`;
      }).join('');
      const subtitle = p.desc || [...new Set(gradIds.map((id) => blockName(id)))].join(' · ');
      b.innerHTML = `<div class="lb-pal-top"><b>${p.name}</b>${p.preferred ? '<span class="lb-pref">★ Preferred</span>' : ''}</div><div class="lb-tex-strip">${texStrip}</div><small>${subtitle}</small>`;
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
    const b = built || buildLayout(this.layoutId, this.currentSize(), this.paletteId, this.currentOpts());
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
