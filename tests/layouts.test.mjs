// Run with: node --test tests/
import test from 'node:test';
import assert from 'node:assert/strict';
import { STYLES, LAYOUTS, GOTHIC_PALETTES, buildLayout } from '../src/layouts.js';
import { BLOCKS, blockIndex, AIR } from '../src/blocks.js';
import { voxelize, summarize } from '../src/voxelizer.js';

const DEG = Math.PI / 180;
const AXES = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] };

// Build inverse TRS matrix (column-major) matching Three.js Euler XYZ order
function invTRS(pos, rotDeg, scale) {
  const [rx, ry, rz] = rotDeg.map((d) => d * DEG);
  const cx = Math.cos(rx), sx = Math.sin(rx);
  const cy = Math.cos(ry), sy = Math.sin(ry);
  const cz = Math.cos(rz), sz = Math.sin(rz);
  // R = Rx * Ry * Rz (Three.js default XYZ Euler)
  const r00 = cy * cz,                 r01 = -cy * sz,                r02 = sy;
  const r10 = cx * sz + sx * sy * cz,  r11 = cx * cz - sx * sy * sz,  r12 = -sx * cy;
  const r20 = sx * sz - cx * sy * cz,  r21 = sx * cz + cx * sy * sz,  r22 = cx * cy;
  // M^-1 = S^-1 * R^T * T^-1
  const ix = 1 / scale[0], iy = 1 / scale[1], iz = 1 / scale[2];
  const a00 = r00 * ix, a01 = r10 * ix, a02 = r20 * ix;
  const a10 = r01 * iy, a11 = r11 * iy, a12 = r21 * iy;
  const a20 = r02 * iz, a21 = r12 * iz, a22 = r22 * iz;
  const [tx, ty, tz] = pos;
  return [
    a00, a10, a20, 0,
    a01, a11, a21, 0,
    a02, a12, a22, 0,
    -(a00 * tx + a01 * ty + a02 * tz),
    -(a10 * tx + a11 * ty + a12 * tz),
    -(a20 * tx + a21 * ty + a22 * tz),
    1,
  ];
}

function shapeToVoxelEntries(s) {
  const r = s.repeat || { count: 1, axis: 'z', spacing: 0 };
  const n = Math.max(1, Math.round(r.count || 1));
  const ax = AXES[r.axis] || AXES.z;
  const rot = s.rotation || [0, 0, 0];
  const rotY = Math.round((rot[1] || 0) / 90) % 2 !== 0;
  const rotX = Math.round((rot[0] || 0) / 90) % 2 !== 0;
  const bx = rotY ? Math.abs(s.scale[2]) : Math.abs(s.scale[0]);
  const by = rotX ? Math.abs(s.scale[2]) : Math.abs(s.scale[1]);
  const bz = rotY ? Math.abs(s.scale[0]) : (rotX ? Math.abs(s.scale[1]) : Math.abs(s.scale[2]));
  const params = { ...(s.params || {}), sx: Math.abs(s.scale[0]), sy: Math.abs(s.scale[1]), sz: Math.abs(s.scale[2]) };
  const out = [];
  for (let i = 0; i < n; i++) {
    const pos = [
      s.position[0] + ax[0] * i * (r.spacing || 0),
      s.position[1] + ax[1] * i * (r.spacing || 0),
      s.position[2] + ax[2] * i * (r.spacing || 0),
    ];
    const pad = 0.05;
    out.push({
      type: s.type,
      add: s.mode !== 'sub',
      mat: blockIndex(s.material),
      params,
      join: !!params.join,
      inv: invTRS(pos, rot, s.scale),
      aabb: [pos[0] - bx / 2 - pad, pos[1] - by / 2 - pad, pos[2] - bz / 2 - pad, pos[0] + bx / 2 + pad, pos[1] + by / 2 + pad, pos[2] + bz / 2 + pad],
    });
  }
  return out;
}

function voxelizeLayout(plan) {
  const [W, H, D] = plan.bounds.size.map((v) => Math.max(1, Math.round(v)));
  return voxelize({
    dims: [W, H, D],
    origin: [...plan.bounds.min],
    cell: [1, 1, 1],
    shapes: plan.shapes.flatMap(shapeToVoxelEntries),
    options: {
      slabs: true, topSlabs: true, stairs: true, stairCorners: true,
      stairMats: BLOCKS.map((b) => !!b.stairs),
      hollow: false, threshold: 0.5, quality: 'fast', materialCount: BLOCKS.length,
    },
  });
}

test('architectural styles include active Gothic and planned world styles', () => {
  const ids = STYLES.map((s) => s.id);
  assert.ok(ids.includes('gothic'));
  assert.ok(ids.includes('east-asian'));
  assert.ok(ids.includes('middle-eastern'));
  assert.ok(ids.includes('ancient-greece'));
  assert.ok(ids.includes('ancient-rome'));
  const gothic = STYLES.find((s) => s.id === 'gothic');
  assert.ok(!gothic.comingSoon);
  assert.equal(gothic.defaultPalette, 'dark-gothic');
});

test('Gothic palettes include preferred dark stone aesthetic with valid block IDs', () => {
  const validIds = new Set(BLOCKS.map((b) => b.id));
  const preferred = GOTHIC_PALETTES.find((p) => p.preferred);
  assert.ok(preferred, 'expected a preferred Gothic palette');
  assert.equal(preferred.id, 'dark-gothic');
  assert.equal(preferred.mats.wall, 'deepslate_bricks');
  assert.equal(preferred.mats.roof, 'deepslate_tiles');
  assert.equal(preferred.mats.trim, 'polished_blackstone_bricks');
  for (const p of GOTHIC_PALETTES) {
    for (const [role, id] of Object.entries(p.mats)) {
      assert.ok(validIds.has(id), `palette ${p.id} role ${role} has unknown block "${id}"`);
    }
  }
});

test('Gothic style covers multiple churches, houses, and castles', () => {
  const gothic = LAYOUTS.filter((l) => l.style === 'gothic');
  const churches = gothic.filter((l) => l.category === 'church');
  const houses = gothic.filter((l) => l.category === 'house');
  const castles = gothic.filter((l) => l.category === 'castle');
  assert.ok(churches.length >= 3, 'expected at least 3 Gothic church styles');
  assert.ok(houses.length >= 2, 'expected at least 2 Gothic house styles');
  assert.ok(castles.length >= 2, 'expected at least 2 Gothic castle styles');
});

test('every Gothic layout builds cleanly across compact, standard, and grand scales', () => {
  const validIds = new Set(BLOCKS.map((b) => b.id));
  for (const l of LAYOUTS.filter((x) => x.style === 'gothic')) {
    const small = buildLayout(l.id, {
      width: l.limits.width[0], length: l.limits.length[0],
      wallHeight: l.limits.wallHeight[0], roofRise: l.limits.roofRise[0],
    });
    const std = buildLayout(l.id);
    const big = buildLayout(l.id, {
      width: l.limits.width[1], length: l.limits.length[1],
      wallHeight: l.limits.wallHeight[1], roofRise: l.limits.roofRise[1],
    });
    assert.equal(std.palette.id, 'dark-gothic');
    for (const plan of [small, std, big]) {
      assert.ok(plan.shapes.length >= 8, `${l.id} should contain multiple architectural parts`);
      for (const dim of plan.bounds.size) assert.ok(Number.isFinite(dim) && dim > 0, `${l.id} bounds must be positive`);
      for (const s of plan.shapes) {
        assert.ok(validIds.has(s.material), `${l.id} shape "${s.name}" uses invalid material "${s.material}"`);
        for (const v of [...s.position, ...s.scale]) assert.ok(Number.isFinite(v), `${l.id} shape "${s.name}" has non-finite transform`);
      }
    }
    // Resizing should strictly grow bounding dimensions from min -> max
    assert.ok(big.bounds.size[0] > small.bounds.size[0], `${l.id} width should scale`);
    assert.ok(big.bounds.size[1] > small.bounds.size[1], `${l.id} height should scale`);
    assert.ok(big.bounds.size[2] > small.bounds.size[2], `${l.id} depth should scale`);
  }
});

test('Gothic layouts voxelize with hollow interiors, pointed roofs (stairs/slabs), and dark stone blocks', () => {
  for (const [id, over] of [
    ['gothic-chapel', { width: 9, length: 13, wallHeight: 7, roofRise: 7 }],
    ['gothic-townhouse', { width: 9, length: 11, wallHeight: 10, roofRise: 8 }],
    ['gothic-citadel', { width: 15, length: 17, wallHeight: 12, roofRise: 9 }],
  ]) {
    const plan = buildLayout(id, over, 'dark-gothic');
    const v = voxelizeLayout(plan);
    const s = summarize(v, BLOCKS.length);
    assert.ok(s.full > 200, `${id} should produce solid masonry`);
    assert.ok(s.stair > 20, `${id} pointed Gothic roofs should generate stairs`);
    assert.ok(s.slab > 0, `${id} curves should generate slabs`);

    // Check dark stone palette blocks appear in the voxelized result
    const wallIdx = blockIndex('deepslate_bricks');
    const roofIdx = blockIndex('deepslate_tiles');
    assert.ok(s.perMat[wallIdx].full > 0, `${id} should include deepslate_bricks`);
    assert.ok(s.perMat[roofIdx].full + s.perMat[roofIdx].stair + s.perMat[roofIdx].slab > 0, `${id} should include deepslate_tiles`);

    // Interior chamber center (y=3 above ground floor) must be hollow AIR
    const cx = Math.floor(v.W / 2);
    const cz = Math.floor(v.D / 2);
    const cy = Math.min(3, v.H - 1);
    assert.equal(v.kind[(cy * v.D + cz) * v.W + cx], AIR, `${id} interior chamber should be hollow`);
  }
});
