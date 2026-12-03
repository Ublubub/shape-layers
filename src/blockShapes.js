import * as THREE from 'three';
import { parseState, shapeFamily, stairMaskFromProps } from './blockstates.js';

// All geometries live in a unit cell centered on the origin: [-0.5, 0.5]^3.
// Every geometry has 6 material groups matching BoxGeometry face order:
//   0: +x (east), 1: -x (west), 2: +y (top), 3: -y (bottom), 4: +z (south), 5: -z (north)
// This allows both single-material and 6-material arrays (side/top/bottom) on every block shape,
// with world-proportional UVs so vanilla 16×16 Minecraft textures never stretch or squish.

function pushQuad(bucket, p0, p1, p2, p3, n, u0, v0, u1, v1) {
  const base = bucket.pos.length / 3;
  bucket.pos.push(
    p0[0], p0[1], p0[2],
    p1[0], p1[1], p1[2],
    p2[0], p2[1], p2[2],
    p3[0], p3[1], p3[2],
  );
  for (let k = 0; k < 4; k++) bucket.norm.push(n[0], n[1], n[2]);
  bucket.uv.push(u0, v0, u1, v0, u1, v1, u0, v1);
  bucket.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
}

// Convert vanilla Minecraft JSON UV [u0, v0, u1, v1] (0..16, top-down V) to Three.js UV (0..1, bottom-up V).
function mcUV(uv) {
  return [uv[0] / 16, 1 - uv[3] / 16, uv[2] / 16, 1 - uv[1] / 16];
}

// Build an indexed BufferGeometry with 6 face material groups from boxes in [0, 1]^3 block coordinates.
// Each item can be [x0, y0, z0, x1, y1, z1] or { box: [...], uvs?: { px, nx, py, ny, pz, nz } }.
function buildBoxesGeometry(items, extraQuads = null) {
  const buckets = Array.from({ length: 6 }, () => ({ pos: [], norm: [], uv: [], idx: [] }));

  for (const item of items) {
    const b = Array.isArray(item) ? item : item.box;
    const customUV = Array.isArray(item) ? null : item.uvs;
    const [x0, y0, z0, x1, y1, z1] = b;
    const X0 = x0 - 0.5, X1 = x1 - 0.5;
    const Y0 = y0 - 0.5, Y1 = y1 - 0.5;
    const Z0 = z0 - 0.5, Z1 = z1 - 0.5;

    // 0: +x (east), looking toward origin: right = -z, up = +y
    if (!customUV || customUV.px !== null) {
      const [u0, v0, u1, v1] = customUV?.px ? mcUV(customUV.px) : [1 - z1, y0, 1 - z0, y1];
      pushQuad(buckets[0], [X1, Y0, Z1], [X1, Y0, Z0], [X1, Y1, Z0], [X1, Y1, Z1], [1, 0, 0], u0, v0, u1, v1);
    }
    // 1: -x (west), right = +z, up = +y
    if (!customUV || customUV.nx !== null) {
      const [u0, v0, u1, v1] = customUV?.nx ? mcUV(customUV.nx) : [z0, y0, z1, y1];
      pushQuad(buckets[1], [X0, Y0, Z0], [X0, Y0, Z1], [X0, Y1, Z1], [X0, Y1, Z0], [-1, 0, 0], u0, v0, u1, v1);
    }
    // 2: +y (top), looking down: right = +x, up = -z (north)
    if (!customUV || customUV.py !== null) {
      const [u0, v0, u1, v1] = customUV?.py ? mcUV(customUV.py) : [x0, 1 - z1, x1, 1 - z0];
      pushQuad(buckets[2], [X0, Y1, Z1], [X1, Y1, Z1], [X1, Y1, Z0], [X0, Y1, Z0], [0, 1, 0], u0, v0, u1, v1);
    }
    // 3: -y (bottom), looking up: right = +x, up = +z
    if (!customUV || customUV.ny !== null) {
      const [u0, v0, u1, v1] = customUV?.ny ? mcUV(customUV.ny) : [x0, z0, x1, z1];
      pushQuad(buckets[3], [X0, Y0, Z0], [X1, Y0, Z0], [X1, Y0, Z1], [X0, Y0, Z1], [0, -1, 0], u0, v0, u1, v1);
    }
    // 4: +z (south), right = +x, up = +y
    if (!customUV || customUV.pz !== null) {
      const [u0, v0, u1, v1] = customUV?.pz ? mcUV(customUV.pz) : [x0, y0, x1, y1];
      pushQuad(buckets[4], [X0, Y0, Z1], [X1, Y0, Z1], [X1, Y1, Z1], [X0, Y1, Z1], [0, 0, 1], u0, v0, u1, v1);
    }
    // 5: -z (north), right = -x, up = +y
    if (!customUV || customUV.nz !== null) {
      const [u0, v0, u1, v1] = customUV?.nz ? mcUV(customUV.nz) : [1 - x1, y0, 1 - x0, y1];
      pushQuad(buckets[5], [X1, Y0, Z0], [X0, Y0, Z0], [X0, Y1, Z0], [X1, Y1, Z0], [0, 0, -1], u0, v0, u1, v1);
    }
  }

  // Optional crossed/angled vertical quads (for chains, hanging lantern links, etc.)
  if (extraQuads) {
    for (const q of extraQuads) {
      const hw = q.w * 0.5;
      const c = Math.cos(q.angle), s = Math.sin(q.angle);
      const y0 = q.y0 - 0.5, y1 = q.y1 - 0.5;
      const p0 = [-hw * c, y0, -hw * s];
      const p1 = [hw * c, y0, hw * s];
      const p2 = [hw * c, y1, hw * s];
      const p3 = [-hw * c, y1, -hw * s];
      const [u0, v0, u1, v1] = mcUV(q.uv);
      pushQuad(buckets[0], p0, p1, p2, p3, [-s, 0, c], u0, v0, u1, v1);
    }
  }

  const pos = [], norm = [], uv = [], idx = [];
  const g = new THREE.BufferGeometry();
  let vertOffset = 0;
  for (let f = 0; f < 6; f++) {
    const bk = buckets[f];
    if (!bk.idx.length) continue;
    const start = idx.length;
    for (let i = 0; i < bk.pos.length; i++) pos.push(bk.pos[i]);
    for (let i = 0; i < bk.norm.length; i++) norm.push(bk.norm[i]);
    for (let i = 0; i < bk.uv.length; i++) uv.push(bk.uv[i]);
    for (let i = 0; i < bk.idx.length; i++) idx.push(bk.idx[i] + vertOffset);
    g.addGroup(start, bk.idx.length, f);
    vertOffset += bk.pos.length / 3;
  }

  if (!pos.length) return g;
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

const maskCache = new Map();
// Geometry from an octant mask (bit = x + 2*z + 4*y). Full halves and straight stair steps are merged cleanly.
export function maskGeometry(mask) {
  if (maskCache.has(mask)) return maskCache.get(mask);
  const boxes = [];
  const low = mask & 0xf, high = (mask >> 4) & 0xf;
  if (mask === 0xff) {
    boxes.push([0, 0, 0, 1, 1, 1]);
  } else {
    for (const [bits, y0, y1] of [[low, 0, 0.5], [high, 0.5, 1]]) {
      if (!bits) continue;
      if (bits === 0xf) { boxes.push([0, y0, 0, 1, y1, 1]); continue; }
      if (bits === 0b0011) { boxes.push([0, y0, 0, 1, y1, 0.5]); continue; }
      if (bits === 0b1100) { boxes.push([0, y0, 0.5, 1, y1, 1]); continue; }
      if (bits === 0b0101) { boxes.push([0, y0, 0, 0.5, y1, 1]); continue; }
      if (bits === 0b1010) { boxes.push([0.5, y0, 0, 1, y1, 1]); continue; }
      for (let q = 0; q < 4; q++) {
        if ((bits >> q) & 1) {
          const x0 = (q & 1) ? 0.5 : 0;
          const z0 = (q >> 1) ? 0.5 : 0;
          boxes.push([x0, y0, z0, x0 + 0.5, y1, z0 + 0.5]);
        }
      }
    }
  }
  const g = boxes.length ? buildBoxesGeometry(boxes) : new THREE.BufferGeometry();
  maskCache.set(mask, g);
  return g;
}

function lanternGeometry(hanging) {
  const dy = hanging ? 1 / 16 : 0;
  const body = {
    box: [5 / 16, dy, 5 / 16, 11 / 16, 7 / 16 + dy, 11 / 16],
    uvs: {
      px: [0, 2, 6, 9], nx: [0, 2, 6, 9], pz: [0, 2, 6, 9], nz: [0, 2, 6, 9],
      py: [0, 9, 6, 15], ny: [0, 9, 6, 15],
    },
  };
  const cap = {
    box: [6 / 16, 7 / 16 + dy, 6 / 16, 10 / 16, 9 / 16 + dy, 10 / 16],
    uvs: {
      px: [1, 0, 5, 2], nx: [1, 0, 5, 2], pz: [1, 0, 5, 2], nz: [1, 0, 5, 2],
      py: [1, 10, 5, 14], ny: hanging ? [1, 10, 5, 14] : null,
    },
  };
  const links = hanging
    ? [
        { w: 3 / 16, y0: 11 / 16, y1: 15 / 16, angle: Math.PI / 4, uv: [11, 1, 14, 5] },
        { w: 3 / 16, y0: 10 / 16, y1: 16 / 16, angle: -Math.PI / 4, uv: [11, 6, 14, 12] },
      ]
    : [
        { w: 3 / 16, y0: 9 / 16, y1: 11 / 16, angle: Math.PI / 4, uv: [11, 1, 14, 3] },
        { w: 3 / 16, y0: 9 / 16, y1: 11 / 16, angle: -Math.PI / 4, uv: [11, 10, 14, 12] },
      ];
  return buildBoxesGeometry([body, cap], links);
}

function chainGeometry(axis) {
  const g = buildBoxesGeometry([], [
    { w: 3 / 16, y0: 0, y1: 1, angle: Math.PI / 4, uv: [0, 0, 3, 16] },
    { w: 3 / 16, y0: 0, y1: 1, angle: -Math.PI / 4, uv: [3, 0, 6, 16] },
  ]);
  if (axis === 'x') g.rotateZ(Math.PI / 2);
  else if (axis === 'z') g.rotateX(Math.PI / 2);
  return g;
}

function torchGeometry() {
  return buildBoxesGeometry([{
    box: [7 / 16, 0, 7 / 16, 9 / 16, 10 / 16, 9 / 16],
    uvs: {
      px: [7, 6, 9, 16], nx: [7, 6, 9, 16], pz: [7, 6, 9, 16], nz: [7, 6, 9, 16],
      py: [7, 6, 9, 8], ny: [7, 14, 9, 16],
    },
  }]);
}

const stateCache = new Map();
// Vanilla-proportioned geometry for any block state with world-aligned UVs and 6 face material groups.
export function stateGeometry(state) {
  if (stateCache.has(state)) return stateCache.get(state);
  const st = parseState(state);
  const p = st.props;
  const T = 3 / 16;
  let g;
  switch (shapeFamily(st.name)) {
    case 'stairs': g = maskGeometry(stairMaskFromProps(p)); break;
    case 'slab': g = maskGeometry(p.type === 'top' ? 0xf0 : p.type === 'double' ? 0xff : 0x0f); break;
    case 'trapdoor': {
      if (p.open === 'true') {
        const f = p.facing || 'north';
        const box = f === 'north' ? [0, 0, 1 - T, 1, 1, 1]
          : f === 'south' ? [0, 0, 0, 1, 1, T]
          : f === 'east' ? [0, 0, 0, T, 1, 1]
          : [1 - T, 0, 0, 1, 1, 1];
        g = buildBoxesGeometry([box]);
      } else {
        const box = p.half === 'top' ? [0, 1 - T, 0, 1, 1, 1] : [0, 0, 0, 1, T, 1];
        g = buildBoxesGeometry([box]);
      }
      break;
    }
    case 'carpet': g = buildBoxesGeometry([[0, 0, 0, 1, 1 / 16, 1]]); break;
    case 'post': {
      const isChain = st.name === 'chain' || st.name.endsWith('_chain');
      if (isChain) {
        g = chainGeometry(p.axis || 'y');
        break;
      }
      const isWall = st.name.endsWith('_wall');
      const isFence = st.name.endsWith('_fence') || st.name.endsWith('_fence_gate');
      const isBar = /iron_bars|_pane/.test(st.name);
      const boxes = [];
      const hasPost = !isWall || p.up !== 'false';

      if (isWall) {
        if (hasPost) boxes.push([4 / 16, 0, 4 / 16, 12 / 16, 1, 12 / 16]);
        const c0 = hasPost ? 4 / 16 : 8 / 16;
        const c1 = hasPost ? 12 / 16 : 8 / 16;
        for (const side of ['north', 'south', 'east', 'west']) {
          const val = p[side];
          if (val !== 'low' && val !== 'tall' && val !== 'true') continue;
          const h = val === 'tall' ? 1 : 14 / 16;
          if (side === 'north') boxes.push([5 / 16, 0, 0, 11 / 16, h, c0]);
          else if (side === 'south') boxes.push([5 / 16, 0, c1, 11 / 16, h, 1]);
          else if (side === 'west') boxes.push([0, 0, 5 / 16, c0, h, 11 / 16]);
          else if (side === 'east') boxes.push([c1, 0, 5 / 16, 1, h, 11 / 16]);
        }
        if (!boxes.length) boxes.push([4 / 16, 0, 4 / 16, 12 / 16, 1, 12 / 16]);
      } else if (isFence) {
        boxes.push([6 / 16, 0, 6 / 16, 10 / 16, 1, 10 / 16]);
        for (const side of ['north', 'south', 'east', 'west']) {
          if (p[side] !== 'true') continue;
          for (const [y0, y1] of [[12 / 16, 15 / 16], [6 / 16, 9 / 16]]) {
            if (side === 'north') boxes.push([7 / 16, y0, 0, 9 / 16, y1, 6 / 16]);
            else if (side === 'south') boxes.push([7 / 16, y0, 10 / 16, 9 / 16, y1, 1]);
            else if (side === 'west') boxes.push([0, y0, 7 / 16, 6 / 16, y1, 9 / 16]);
            else if (side === 'east') boxes.push([10 / 16, y0, 7 / 16, 1, y1, 9 / 16]);
          }
        }
      } else if (isBar) {
        boxes.push([7 / 16, 0, 7 / 16, 9 / 16, 1, 9 / 16]);
        for (const side of ['north', 'south', 'east', 'west']) {
          if (p[side] !== 'true') continue;
          if (side === 'north') boxes.push([7 / 16, 0, 0, 9 / 16, 1, 7 / 16]);
          else if (side === 'south') boxes.push([7 / 16, 0, 9 / 16, 9 / 16, 1, 1]);
          else if (side === 'west') boxes.push([0, 0, 7 / 16, 7 / 16, 1, 9 / 16]);
          else if (side === 'east') boxes.push([9 / 16, 0, 7 / 16, 1, 1, 9 / 16]);
        }
      } else {
        // Rods (end_rod, lightning_rod)
        boxes.push([6 / 16, 0, 6 / 16, 10 / 16, 1, 10 / 16]);
      }

      g = buildBoxesGeometry(boxes);
      if (p.axis === 'x') g.rotateZ(Math.PI / 2);
      else if (p.axis === 'z') g.rotateX(Math.PI / 2);
      break;
    }
    case 'small': {
      if (st.name.includes('lantern')) {
        g = lanternGeometry(p.hanging === 'true');
      } else if (st.name.includes('torch')) {
        g = torchGeometry();
      } else if (st.name.endsWith('_banner')) {
        const f = p.facing || 'north';
        const box = f === 'south' ? [1 / 16, 0, 0, 15 / 16, 1, 2 / 16]
          : f === 'north' ? [1 / 16, 0, 14 / 16, 15 / 16, 1, 1]
          : f === 'east' ? [0, 0, 1 / 16, 2 / 16, 1, 15 / 16]
          : [14 / 16, 0, 1 / 16, 1, 1, 15 / 16];
        g = buildBoxesGeometry([box]);
      } else {
        const hanging = p.hanging === 'true';
        const y0 = hanging ? 0.4 : 0;
        g = buildBoxesGeometry([[5 / 16, y0, 5 / 16, 11 / 16, y0 + 0.5, 11 / 16]]);
      }
      break;
    }
    case 'air': g = new THREE.BufferGeometry(); break;
    default: {
      g = buildBoxesGeometry([[0, 0, 0, 1, 1, 1]]);
      if (p.axis === 'x') g.rotateZ(Math.PI / 2);
      else if (p.axis === 'z') g.rotateX(Math.PI / 2);
    }
  }
  stateCache.set(state, g);
  return g;
}
