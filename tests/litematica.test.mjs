import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MC_VERSIONS,
  DEFAULT_MC_VERSION,
  packLitematicaBitArray,
  buildLitematicNBT,
  toLitematic,
  buildStructureNBT,
  toStructureNbt,
  checkVersionCompatibility,
  adaptStateForVersion,
} from '../src/exporters.js';
import { readNBT, stampFromNBT, litematicRegionsFromNBT, blockCount } from '../src/stampData.js';
import { blockIndex, blockState, FULL, BOTTOM, TOP, STAIR, CUSTOM } from '../src/blocks.js';

function makeVoxelGrid(W, H, D, parts = ['Foundation', 'Walls', 'Roof']) {
  const total = W * H * D;
  const kind = new Uint8Array(total);
  const mat = new Uint16Array(total);
  const meta = new Uint16Array(total);
  const part = new Uint16Array(total);
  const custom = [];
  const customMap = new Map();

  const set = (x, y, z, { k = FULL, m = 'stone_bricks', mt = 0, p = 1, state = null } = {}) => {
    const i = x + z * W + y * W * D;
    if (state) {
      let ci = customMap.get(state);
      if (ci === undefined) { ci = custom.length; custom.push(state); customMap.set(state, ci); }
      kind[i] = CUSTOM;
      meta[i] = ci;
      part[i] = p;
      return;
    }
    kind[i] = k;
    mat[i] = blockIndex(m);
    meta[i] = mt;
    part[i] = p;
  };

  return { v: { W, H, D, kind, mat, meta, custom, parts, part }, set };
}

test('packLitematicaBitArray packs tightly across 64-bit long boundaries for 2, 3, 5, and 7-bit palettes', () => {
  for (const paletteSize of [3, 6, 20, 90]) {
    const count = 137; // prime count that straddles multiple 64-bit long boundaries
    const indices = new Uint32Array(count);
    for (let i = 0; i < count; i++) indices[i] = (i * 7 + 3) % paletteSize;

    const { longs, bits } = packLitematicaBitArray(indices, paletteSize);
    const expectedBits = Math.max(2, 32 - Math.clz32(Math.max(1, paletteSize - 1)));
    assert.equal(bits, expectedBits);
    assert.equal(longs.length, Math.ceil((count * bits) / 64));

    // Unpack using exact Masa bit-extraction formula
    const mask = (1n << BigInt(bits)) - 1n;
    for (let i = 0; i < count; i++) {
      const startBit = i * bits;
      const startLong = Math.floor(startBit / 64);
      const off = BigInt(startBit - startLong * 64);
      let val = (longs[startLong] >> off) & mask;
      if (startBit - startLong * 64 + bits > 64) {
        val |= (longs[startLong + 1] << (64n - off)) & mask;
      }
      assert.equal(Number(val), indices[i], `mismatch at paletteSize=${paletteSize}, index=${i}`);
    }
  }
});

test('buildLitematicNBT produces spec-compliant multi-region .litematic and round-trips cleanly', () => {
  const { v, set } = makeVoxelGrid(5, 4, 5, ['Foundation', 'Walls', 'Roof']);

  // Part 1: Foundation (y=0)
  for (let x = 0; x < 5; x++) {
    for (let z = 0; z < 5; z++) {
      set(x, 0, z, { k: FULL, m: 'deepslate_bricks', p: 1 });
    }
  }
  // Part 2: Walls (y=1..2) with custom gothic block states
  set(0, 1, 0, { k: FULL, m: 'stone_bricks', p: 2 });
  set(4, 1, 0, { k: FULL, m: 'stone_bricks', p: 2 });
  set(2, 1, 0, { state: 'minecraft:spruce_trapdoor[facing=north,half=top,open=true]', p: 2 });
  set(2, 2, 2, { state: 'minecraft:lantern[hanging=true]', p: 2 });

  // Part 3: Roof (y=3) with slabs and stairs
  set(1, 3, 1, { k: BOTTOM, m: 'spruce', p: 3 });
  set(2, 3, 1, { k: TOP, m: 'spruce', p: 3 });
  // Stair mask: bottom full (0x0f) + north quarters (0x03 << 4)
  set(3, 3, 1, { k: STAIR, m: 'spruce', mt: 0x0f | (0x03 << 4), p: 3 });

  const raw = buildLitematicNBT(v, {
    name: 'Gothic Chapel',
    author: 'Builder',
    dataVersion: 4189,
    splitParts: true,
    originMode: 'corner',
    timestamp: 1700000000000,
  });

  const nbt = readNBT(raw);
  const root = nbt.value;

  // Check Litematica v7 header & metadata
  assert.equal(root.MinecraftDataVersion, 4189);
  assert.equal(root.Version, 7);
  assert.equal(root.SubVersion, 1);
  assert.equal(root.Metadata.Name, 'Gothic Chapel');
  assert.equal(root.Metadata.Author, 'Builder');
  assert.equal(root.Metadata.RegionCount, 3);
  assert.equal(root.Metadata.TotalBlocks, 25 + 4 + 3);
  assert.deepEqual(root.Metadata.EnclosingSize, { x: 5, y: 4, z: 5 });

  // Check named sub-regions & required empty lists
  assert.deepEqual(Object.keys(root.Regions), ['Foundation', 'Walls', 'Roof']);
  for (const reg of Object.values(root.Regions)) {
    assert.ok(Array.isArray(reg.BlockStatePalette));
    assert.equal(reg.BlockStatePalette[0].Name, 'minecraft:air');
    assert.ok(reg.BlockStates instanceof BigInt64Array);
    assert.deepEqual(reg.Entities, []);
    assert.deepEqual(reg.TileEntities, []);
    assert.deepEqual(reg.PendingBlockTicks, []);
    assert.deepEqual(reg.PendingFluidTicks, []);
  }

  // Round-trip via stampFromNBT: verify every single voxel matches original
  const merged = stampFromNBT(nbt, 'RoundTrip');
  assert.deepEqual(merged.size, [5, 4, 5]);
  assert.equal(blockCount(merged), 32);

  for (let y = 0; y < 4; y++) {
    for (let z = 0; z < 5; z++) {
      for (let x = 0; x < 5; x++) {
        const i = x + z * 5 + y * 25;
        const expected = v.kind[i] ? blockState(v.mat[i], v.kind[i], v.meta[i], v.custom) : undefined;
        assert.equal(merged.blocks[`${x},${y},${z}`], expected, `voxel mismatch at ${x},${y},${z}`);
      }
    }
  }

  // Round-trip via litematicRegionsFromNBT: verify all 3 sub-regions are preserved with exact offsets
  const imported = litematicRegionsFromNBT(nbt, 'Fallback');
  assert.equal(imported.format, 'litematic');
  assert.equal(imported.name, 'Gothic Chapel');
  assert.equal(imported.totalBlocks, 32);
  assert.equal(imported.regions.length, 3);
  assert.deepEqual(imported.regions.map((r) => r.name), ['Foundation', 'Walls', 'Roof']);
  assert.deepEqual(imported.regions[0].offset, [0, 0, 0]);
  assert.deepEqual(imported.regions[1].offset, [0, 1, 0]);
  assert.deepEqual(imported.regions[2].offset, [1, 3, 1]);
  assert.equal(blockCount(imported.regions[0].stamp), 25);
  assert.equal(blockCount(imported.regions[1].stamp), 4);
  assert.equal(blockCount(imported.regions[2].stamp), 3);
});

test('buildLitematicNBT respects single-region mode, includeParts filtering, and MC 1.20 v6 format', () => {
  const { v, set } = makeVoxelGrid(4, 3, 4, ['Foundation', 'Roof']);
  set(0, 0, 0, { m: 'stone', p: 1 });
  set(3, 0, 3, { m: 'stone', p: 1 });
  set(1, 2, 1, { m: 'spruce', p: 2 });

  // Single region with MC 1.20.4 (dataVersion 3700 -> Litematica v6)
  const rawSingle = buildLitematicNBT(v, {
    name: 'Merged',
    dataVersion: 3700,
    splitParts: false,
  });
  const nbtSingle = readNBT(rawSingle).value;
  assert.equal(nbtSingle.Version, 6);
  assert.equal(nbtSingle.MinecraftDataVersion, 3700);
  assert.equal(nbtSingle.Metadata.RegionCount, 1);
  assert.equal(nbtSingle.Metadata.TotalBlocks, 3);

  // Filter to include only Roof (partIndex = 2)
  const rawRoofOnly = buildLitematicNBT(v, {
    splitParts: true,
    includeParts: [2],
  });
  const nbtRoof = readNBT(rawRoofOnly).value;
  assert.equal(nbtRoof.Metadata.RegionCount, 1);
  assert.equal(nbtRoof.Metadata.TotalBlocks, 1);
  assert.deepEqual(Object.keys(nbtRoof.Regions), ['Roof']);
  assert.deepEqual(nbtRoof.Metadata.EnclosingSize, { x: 1, y: 1, z: 1 });
});

test('buildLitematicNBT originMode (corner, center, front) shifts Region positions correctly', () => {
  const { v, set } = makeVoxelGrid(7, 2, 5, ['Main']);
  set(0, 0, 0, { m: 'stone', p: 1 });
  set(6, 1, 4, { m: 'stone', p: 1 });

  const posFor = (originMode) => {
    const root = readNBT(buildLitematicNBT(v, { splitParts: false, originMode })).value;
    return Object.values(root.Regions)[0].Position;
  };

  assert.deepEqual(posFor('corner'), { x: 0, y: 0, z: 0 });
  assert.deepEqual(posFor('center'), { x: -3, y: 0, z: -2 });
  assert.deepEqual(posFor('front'), { x: -3, y: 0, z: -4 });
});

test('buildLitematicNBT rotateTurns rotates coordinates and blockstate directions clockwise', () => {
  const { v, set } = makeVoxelGrid(4, 2, 3, ['Main']);
  set(0, 0, 0, { state: 'minecraft:oak_stairs[facing=north,half=bottom,shape=straight]', p: 1 });
  set(3, 1, 2, { state: 'minecraft:spruce_log[axis=x]', p: 1 });

  // 90° CW: (x, y, z) -> (D - 1 - z, y, x) with dims (3, 2, 4)
  // (0,0,0) -> (2, 0, 0) with facing=east
  // (3,1,2) -> (0, 1, 3) with axis=z
  const raw90 = buildLitematicNBT(v, { splitParts: false, rotateTurns: 1 });
  const st90 = stampFromNBT(readNBT(raw90), 'Rot90');
  assert.deepEqual(st90.size, [3, 2, 4]);
  assert.equal(st90.blocks['2,0,0'], 'minecraft:oak_stairs[facing=east,half=bottom,shape=straight]');
  assert.equal(st90.blocks['0,1,3'], 'minecraft:spruce_log[axis=z]');

  // 180°: (0,0,0) -> (3, 0, 2) with facing=south
  const raw180 = buildLitematicNBT(v, { splitParts: false, rotateTurns: 2 });
  const st180 = stampFromNBT(readNBT(raw180), 'Rot180');
  assert.deepEqual(st180.size, [4, 2, 3]);
  assert.equal(st180.blocks['3,0,2'], 'minecraft:oak_stairs[facing=south,half=bottom,shape=straight]');
  assert.equal(st180.blocks['0,1,0'], 'minecraft:spruce_log[axis=x]');
});

test('checkVersionCompatibility flags 1.21+ and 1.21.4+ blocks on older versions', () => {
  const { v, set } = makeVoxelGrid(3, 1, 1, ['Main']);
  set(0, 0, 0, { state: 'minecraft:tuff_bricks', p: 1 });
  set(1, 0, 0, { state: 'minecraft:pale_oak_planks', p: 1 });

  const on1214 = checkVersionCompatibility(v, 4189);
  assert.equal(on1214.ok, true);
  assert.equal(on1214.warnings.length, 0);

  const on1211 = checkVersionCompatibility(v, 3955);
  assert.equal(on1211.ok, false);
  assert.equal(on1211.warnings.length, 1);
  assert.match(on1211.warnings[0], /1\.21\.4/);

  const on1204 = checkVersionCompatibility(v, 3700);
  assert.equal(on1204.ok, false);
  assert.equal(on1204.warnings.length, 2);
});

test('buildStructureNBT exports valid vanilla .nbt structure and round-trips cleanly', () => {
  const { v, set } = makeVoxelGrid(3, 2, 2, ['Main']);
  set(0, 0, 0, { k: FULL, m: 'stone_bricks', p: 1 });
  set(2, 1, 1, { state: 'minecraft:dark_oak_trapdoor[facing=west,half=bottom,open=true]', p: 1 });

  const raw = buildStructureNBT(v, { dataVersion: DEFAULT_MC_VERSION.dataVersion });
  const nbt = readNBT(raw);
  assert.equal(nbt.value.DataVersion, DEFAULT_MC_VERSION.dataVersion);
  assert.deepEqual(nbt.value.size, [3, 2, 2]);
  assert.equal(nbt.value.blocks.length, 2);

  const imported = litematicRegionsFromNBT(nbt, 'StructTest');
  assert.equal(imported.format, 'nbt');
  assert.equal(imported.totalBlocks, 2);
  assert.equal(imported.regions[0].stamp.blocks['0,0,0'], 'minecraft:stone_bricks');
  assert.equal(imported.regions[0].stamp.blocks['2,1,1'], 'minecraft:dark_oak_trapdoor[facing=west,half=bottom,open=true]');
});

test('toLitematic and toStructureNbt produce valid gzip-compressed Blobs', async () => {
  const { v, set } = makeVoxelGrid(2, 2, 2, ['Base', 'Top']);
  set(0, 0, 0, { k: FULL, m: 'stone', p: 1 });
  set(1, 1, 1, { k: FULL, m: 'spruce', p: 2 });

  const litBlob = await toLitematic(v, { name: 'GzipTest', splitParts: true });
  const litBytes = new Uint8Array(await litBlob.arrayBuffer());
  assert.equal(litBytes[0], 0x1f);
  assert.equal(litBytes[1], 0x8b);

  const nbtBlob = await toStructureNbt(v);
  const nbtBytes = new Uint8Array(await nbtBlob.arrayBuffer());
  assert.equal(nbtBytes[0], 0x1f);
  assert.equal(nbtBytes[1], 0x8b);

  // Decompress and parse the gzipped .litematic blob
  const stream = new Blob([litBytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  const gunzipped = new Uint8Array(await new Response(stream).arrayBuffer());
  const parsed = litematicRegionsFromNBT(readNBT(gunzipped), 'GzipTest');
  assert.equal(parsed.format, 'litematic');
  assert.equal(parsed.regions.length, 2);
  assert.equal(parsed.totalBlocks, 2);
});

test('supports Minecraft 1.21.11 through 26.3 with accurate DataVersions and chain -> iron_chain adaptation', () => {
  const byId = new Map(MC_VERSIONS.map((v) => [v.id, v]));
  assert.equal(byId.get('1.21.11')?.dataVersion, 4671);
  assert.equal(byId.get('26.1')?.dataVersion, 4790);
  assert.equal(byId.get('26.2')?.dataVersion, 4903);
  assert.equal(byId.get('26.3')?.dataVersion, 5023);
  assert.equal(DEFAULT_MC_VERSION.id, '26.3');

  // Direct state adaptation across DataVersion 4541 (1.21.9 The Copper Age)
  assert.equal(adaptStateForVersion('minecraft:chain[axis=y]', 5023), 'minecraft:iron_chain[axis=y]');
  assert.equal(adaptStateForVersion('minecraft:chain[axis=y]', 4671), 'minecraft:iron_chain[axis=y]');
  assert.equal(adaptStateForVersion('minecraft:chain[axis=y]', 4440), 'minecraft:chain[axis=y]');
  assert.equal(adaptStateForVersion('minecraft:iron_chain[axis=z]', 4189), 'minecraft:chain[axis=z]');

  const { v, set } = makeVoxelGrid(2, 2, 1, ['Framing']);
  set(0, 0, 0, { state: 'minecraft:chain[axis=y]', p: 1 });
  set(1, 1, 0, { state: 'minecraft:lantern[hanging=true]', p: 1 });

  // Export for 26.3 (.litematic keeps Name/Properties per malilib 26.3, while renaming chain -> iron_chain)
  const lit263 = readNBT(buildLitematicNBT(v, { dataVersion: 5023, splitParts: false }));
  assert.equal(lit263.value.MinecraftDataVersion, 5023);
  assert.equal(lit263.value.Version, 7);
  const reg263 = Object.values(lit263.value.Regions)[0];
  assert.ok(reg263.BlockStatePalette.some((e) => e.Name === 'minecraft:iron_chain' && e.Properties?.axis === 'y'));
  const st263 = stampFromNBT(lit263, '26.3');
  assert.equal(st263.blocks['0,0,0'], 'minecraft:iron_chain[axis=y]');

  // Export for 1.21.4 keeps minecraft:chain
  const lit1214 = readNBT(buildLitematicNBT(v, { dataVersion: 4189, splitParts: false }));
  const st1214 = stampFromNBT(lit1214, '1.21.4');
  assert.equal(st1214.blocks['0,0,0'], 'minecraft:chain[axis=y]');

  // Export vanilla structure .nbt for 26.3 uses {id, properties} and round-trips cleanly
  const struct263 = readNBT(buildStructureNBT(v, { dataVersion: 5023 }));
  assert.equal(struct263.value.DataVersion, 5023);
  assert.ok(struct263.value.palette.some((e) => e.id === 'minecraft:iron_chain' && e.properties?.axis === 'y'));
  assert.equal(struct263.value.palette[0].Name, undefined);
  const impStruct263 = litematicRegionsFromNBT(struct263, 'Struct263');
  assert.equal(impStruct263.regions[0].stamp.blocks['0,0,0'], 'minecraft:iron_chain[axis=y]');

  // Export vanilla structure .nbt for 26.2 uses {Name, Properties} and still renames chain -> iron_chain
  const struct262 = readNBT(buildStructureNBT(v, { dataVersion: 4903 }));
  assert.ok(struct262.value.palette.some((e) => e.Name === 'minecraft:iron_chain' && e.Properties?.axis === 'y'));
  const impStruct262 = litematicRegionsFromNBT(struct262, 'Struct262');
  assert.equal(impStruct262.regions[0].stamp.blocks['0,0,0'], 'minecraft:iron_chain[axis=y]');
});

