import * as THREE from 'three';

/**
 * Procedural PBR Texture & Environment Generator for Combo Fighter v3.
 * Generates leather grain bump/roughness maps, woven athletic fabric maps,
 * ribbed hand-wrap textures, subtle skin micro-roughness, and an Arena PMREM
 * environment map so gloves, skin, and ring metal catch realistic studio reflections.
 */

const _cache = {};

function seededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Leather grain bump & roughness texture for boxing gloves and heavy bags.
 */
export function getLeatherTextures() {
  if (_cache.leather) return _cache.leather;
  const size = 256;
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d');

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d');

  const rand = seededRandom(1984);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#5c5c5c'; // satin leather base roughness (~0.36)
  rCtx.fillRect(0, 0, size, size);

  // Organic pebbled leather cells
  for (let i = 0; i < 1800; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const rad = 1.5 + rand() * 3.4;
    const v = Math.floor(110 + rand() * 48);
    bCtx.fillStyle = `rgb(${v},${v},${v})`;
    bCtx.beginPath();
    bCtx.arc(x, y, rad, 0, Math.PI * 2);
    bCtx.fill();

    const rv = Math.floor(72 + rand() * 48);
    rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
    rCtx.beginPath();
    rCtx.arc(x, y, rad, 0, Math.PI * 2);
    rCtx.fill();
  }

  // Subtle stitched seam line across equator
  bCtx.strokeStyle = '#383838';
  bCtx.lineWidth = 2;
  bCtx.setLineDash([5, 4]);
  bCtx.beginPath();
  bCtx.moveTo(0, size * 0.5);
  bCtx.lineTo(size, size * 0.5);
  bCtx.stroke();

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(2, 2);

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(2, 2);

  _cache.leather = { bumpMap, roughnessMap };
  return _cache.leather;
}

/**
 * Woven satin/polyester athletic shorts & sports-top micro-weave bump map.
 */
export function getFabricTextures() {
  if (_cache.fabric) return _cache.fabric;
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 2) {
    for (let x = 0; x < size; x += 2) {
      const bright = ((x + y) % 4 === 0) ? 148 : 108;
      ctx.fillStyle = `rgb(${bright},${bright},${bright})`;
      ctx.fillRect(x, y, 2, 1);
    }
  }

  const bumpMap = new THREE.CanvasTexture(c);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(6, 6);

  _cache.fabric = { bumpMap };
  return _cache.fabric;
}

/**
 * Ribbed cotton bandage texture for wrist cuffs & kickboxing ankle wraps.
 */
export function getWrapTexture() {
  if (_cache.wrap) return _cache.wrap;
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#e7eaef';
  ctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 8) {
    ctx.fillStyle = 'rgba(0,0,0,0.09)';
    ctx.fillRect(0, y, size, 2);
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(0, y + 2, size, 2);
  }
  const map = new THREE.CanvasTexture(c);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(1, 2);
  _cache.wrap = map;
  return map;
}

/**
 * Subtle organic skin roughness variation so skin has warm athletic sheen
 * under overhead ring spotlights without looking glossy plastic.
 */
export function getSkinRoughnessMap() {
  if (_cache.skin) return _cache.skin;
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  const rand = seededRandom(4242);

  ctx.fillStyle = '#929292'; // ~0.57 roughness
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 900; i++) {
    const v = Math.floor(126 + rand() * 36);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(rand() * size, rand() * size, 3, 3);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  _cache.skin = tex;
  return tex;
}

/**
 * Creates a procedural Boxing Arena Studio Environment Map via PMREMGenerator.
 * Gives PBR materials (leather gloves, skin highlights, metallic ring posts)
 * rich overhead spotlight and red/blue corner reflections.
 */
export function buildArenaEnvironmentMap(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x0d1016);

  // Overhead warm arena softbox lights
  const panelGeo = new THREE.PlaneGeometry(6, 3);
  const topLightMat = new THREE.MeshBasicMaterial({ color: 0xfff3de, side: THREE.DoubleSide });
  [-4, 0, 4].forEach((x) => {
    const p = new THREE.Mesh(panelGeo, topLightMat);
    p.position.set(x, 8, 0);
    p.rotation.x = Math.PI / 2;
    envScene.add(p);
  });

  // Warm red-corner side bounce
  const redPanel = new THREE.Mesh(
    new THREE.PlaneGeometry(8, 5),
    new THREE.MeshBasicMaterial({ color: 0x6e251d, side: THREE.DoubleSide })
  );
  redPanel.position.set(-10, 3, 2);
  redPanel.rotation.y = Math.PI / 2;
  envScene.add(redPanel);

  // Cool blue-corner side bounce
  const bluePanel = new THREE.Mesh(
    new THREE.PlaneGeometry(8, 5),
    new THREE.MeshBasicMaterial({ color: 0x1e406e, side: THREE.DoubleSide })
  );
  bluePanel.position.set(10, 3, 2);
  bluePanel.rotation.y = -Math.PI / 2;
  envScene.add(bluePanel);

  // Subtle front fill strip so glove fronts & faces catch crisp highlights
  const frontPanel = new THREE.Mesh(
    new THREE.PlaneGeometry(10, 3),
    new THREE.MeshBasicMaterial({ color: 0x565d6e, side: THREE.DoubleSide })
  );
  frontPanel.position.set(0, 4, 11);
  frontPanel.rotation.y = Math.PI;
  envScene.add(frontPanel);

  const envRT = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();
  return envRT.texture;
}
