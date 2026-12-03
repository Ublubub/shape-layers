// Three.js vanilla Minecraft 1.21.4 block texture loader & material cache.
// Streams crisp 16×16 pixel-art PNGs from assets.mcasset.cloud with CORS enabled,
// crops animated vertical strips to frame 0, and keeps instant flat-color fallbacks
// while textures load or when offline.

import * as THREE from 'three';
import { block3DTextureSpec } from './materials.js';

function createFallbackTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 16;
  const g = c.getContext('2d');
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, 16, 16);
  // subtle noise so fallback / flat / shape modes still read as blocky
  for (let i = 0; i < 40; i++) {
    const v = 225 + Math.floor(Math.random() * 30);
    g.fillStyle = `rgb(${v},${v},${v})`;
    g.fillRect(Math.floor(Math.random() * 16), Math.floor(Math.random() * 16), 1, 1);
  }
  g.strokeStyle = 'rgba(0,0,0,0.35)';
  g.lineWidth = 1;
  g.strokeRect(0.5, 0.5, 15, 15);
  const t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.NearestFilter;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export const fallbackTexture = createFallbackTexture();

const imgLoader = new THREE.ImageLoader();
imgLoader.setCrossOrigin('anonymous');

// url|cutout -> { status: 'loading' | 'ready' | 'error', tex: THREE.Texture | null, waiters: Array<(tex) => void> }
const textureCache = new Map();
// spec.key -> { material: THREE.Material | THREE.Material[], key: string, translucent: boolean }
const materialCache = new Map();

function buildTextureFromImage(img, cutout) {
  let tex;
  if (img && img.width > 0 && img.height > img.width) {
    // Vanilla animated texture strip (e.g. prismarine 16×64, lantern 16×48, sea_lantern 16×80):
    // crop cleanly to frame 0 (top square) so mipmaps never bleed adjacent frames.
    const c = document.createElement('canvas');
    c.width = img.width;
    c.height = img.width;
    const ctx = c.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(img, 0, 0, img.width, img.width, 0, 0, img.width, img.width);
    tex = new THREE.CanvasTexture(c);
  } else {
    tex = new THREE.Texture(img);
  }
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  if (cutout) {
    tex.minFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
  } else {
    tex.minFilter = THREE.NearestMipmapLinearFilter;
    tex.generateMipmaps = true;
  }
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

function requestTexture(url, cutout, onReady) {
  const cacheKey = `${url}|${cutout ? 1 : 0}`;
  let entry = textureCache.get(cacheKey);
  if (entry) {
    if (entry.status === 'ready') onReady(entry.tex);
    else if (entry.status === 'loading') entry.waiters.push(onReady);
    return;
  }
  entry = { status: 'loading', tex: null, waiters: [onReady] };
  textureCache.set(cacheKey, entry);

  imgLoader.load(
    url,
    (img) => {
      const tex = buildTextureFromImage(img, cutout);
      entry.tex = tex;
      entry.status = 'ready';
      const list = entry.waiters;
      entry.waiters = [];
      for (const fn of list) fn(tex);
    },
    undefined,
    () => {
      entry.status = 'error';
      entry.waiters = [];
    },
  );
}

function createFaceMaterial(url, { alphaMode, doubleSide, tint, fallbackColor }) {
  const isCutout = alphaMode === 'cutout';
  const isTranslucent = alphaMode === 'translucent';

  const opts = {
    map: fallbackTexture,
    color: new THREE.Color(fallbackColor || '#888888'),
    side: doubleSide ? THREE.DoubleSide : THREE.FrontSide,
  };
  if (isCutout) {
    opts.alphaTest = 0.45;
  } else if (isTranslucent) {
    opts.transparent = true;
    opts.opacity = 0.72; // gentle fallback translucency while PNG loads
    opts.depthWrite = false;
  }

  const mat = new THREE.MeshLambertMaterial(opts);
  const loadedColor = new THREE.Color(tint || 0xffffff);

  requestTexture(url, isCutout, (tex) => {
    mat.map = tex;
    mat.color.copy(loadedColor);
    if (isTranslucent) mat.opacity = 1.0; // use PNG's authentic alpha channel
    mat.needsUpdate = true;
  });

  return mat;
}

/**
 * Get (or create and cache) the textured Three.js material (single or 6-face array)
 * for any Minecraft block state or ID.
 */
export function getBlockMaterial(rawState) {
  const spec = block3DTextureSpec(rawState);
  let cached = materialCache.get(spec.key);
  if (cached) return cached;

  const translucent = spec.alphaMode === 'translucent';
  let material;
  if (typeof spec.faces === 'string') {
    material = createFaceMaterial(spec.faces, {
      alphaMode: spec.alphaMode,
      doubleSide: spec.doubleSide,
      tint: spec.tint,
      fallbackColor: spec.fallbackColor,
    });
  } else {
    const { side, top, bottom } = spec.faces;
    const sideMat = createFaceMaterial(side, {
      alphaMode: spec.alphaMode,
      doubleSide: spec.doubleSide,
      tint: spec.tint,
      fallbackColor: spec.fallbackColor,
    });
    const topMat = (top === side && !spec.topTint)
      ? sideMat
      : createFaceMaterial(top, {
          alphaMode: spec.alphaMode,
          doubleSide: spec.doubleSide,
          tint: spec.topTint || spec.tint,
          fallbackColor: spec.fallbackColor,
        });
    const bottomMat = bottom === top && !spec.topTint
      ? topMat
      : bottom === side
        ? sideMat
        : createFaceMaterial(bottom, {
            alphaMode: spec.alphaMode,
            doubleSide: spec.doubleSide,
            tint: spec.tint,
            fallbackColor: spec.fallbackColor,
          });
    // BoxGeometry / blockShapes face group order: +x, -x, +y (top), -y (bottom), +z, -z
    material = [sideMat, sideMat, topMat, bottomMat, sideMat, sideMat];
  }

  cached = { material, key: spec.key, translucent };
  materialCache.set(spec.key, cached);
  return cached;
}
