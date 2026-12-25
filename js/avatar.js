import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { getLeatherTextures, getWrapTexture } from './textures.js';

/**
 * Microsoft Rocketbox SkinnedMesh Avatar Loader, Boxing Glove Mounter & Real-Time Retargeter (v6).
 *
 * Loads compact MIT-licensed Rocketbox Sports avatars (.glb + WebP color/normal maps),
 * mounts our sculpted PBR leather boxing gloves onto Bip01 L/R Hand (with curled fists inside),
 * and retargets our procedural FighterRig skeleton (including 2-bone IK, swept-sphere glove blocking,
 * Y=0 floor grounding, height/weight scaling, and Verlet Active Ragdoll) directly onto the real
 * 80-bone human SkinnedMesh every frame!
 */

export const AVATAR_CATALOG = [
  {
    id: 'muaythai_m',
    nl: 'Realistisch: Muay Thai Vechter (Man)',
    en: 'Realistic: Muay Thai Fighter (Male)',
    defaultGender: 'male',
    nativeHeightCm: 180,
    hasHairOpacity: false,
    glbBase: 'kickboxer_m',
    normalBase: 'kickboxer_m',
    isMuayThai: true,
    counterpart: 'muaythai_w'
  },
  {
    id: 'kickboxer_m',
    nl: 'Realistisch: Kickbokser (Man)',
    en: 'Realistic: Kickboxer (Male)',
    defaultGender: 'male',
    nativeHeightCm: 180,
    hasHairOpacity: false,
    counterpart: 'kickboxer_w'
  },
  {
    id: 'boxer_m',
    nl: 'Realistisch: Bokser (Man)',
    en: 'Realistic: Boxer (Male)',
    defaultGender: 'male',
    nativeHeightCm: 180,
    hasHairOpacity: false,
    counterpart: 'boxer_w'
  },
  {
    id: 'muaythai_w',
    nl: 'Realistisch: Muay Thai Vechter (Vrouw)',
    en: 'Realistic: Muay Thai Fighter (Female)',
    defaultGender: 'female',
    nativeHeightCm: 170,
    hasHairOpacity: false,
    glbBase: 'athlete_w',
    normalBase: 'athlete_w',
    headBase: 'athlete_w',
    isFemaleFit: true,
    counterpart: 'muaythai_m'
  },
  {
    id: 'kickboxer_w',
    nl: 'Realistisch: Kickbokser (Vrouw)',
    en: 'Realistic: Kickboxer (Female)',
    defaultGender: 'female',
    nativeHeightCm: 170,
    hasHairOpacity: false,
    glbBase: 'athlete_w',
    normalBase: 'athlete_w',
    headBase: 'athlete_w',
    isFemaleFit: true,
    counterpart: 'kickboxer_m'
  },
  {
    id: 'boxer_w',
    nl: 'Realistisch: Bokser (Vrouw)',
    en: 'Realistic: Boxer (Female)',
    defaultGender: 'female',
    nativeHeightCm: 170,
    hasHairOpacity: false,
    glbBase: 'athlete_w',
    normalBase: 'athlete_w',
    headBase: 'athlete_w',
    isFemaleFit: true,
    counterpart: 'boxer_m'
  },
  {
    id: 'fighter_w',
    nl: 'Realistisch: Gym Vechter (Vrouw)',
    en: 'Realistic: Gym Fighter (Female)',
    defaultGender: 'female',
    nativeHeightCm: 170,
    hasHairOpacity: true,
    hiddenInUI: true,
    counterpart: 'kickboxer_m'
  },
  {
    id: 'procedural',
    nl: 'Vrij aanpasbaar (Anatomie v2)',
    en: 'Custom Builder (Anatomy v2)',
    defaultGender: 'male',
    nativeHeightCm: 180,
    hasHairOpacity: false,
    hiddenInUI: true
  }
];

const gltfLoader = new GLTFLoader();
const texLoader = new THREE.TextureLoader();
const _assetCache = new Map();
let _glovesAssetPromise = null;

function loadWebpTex(url, isColor = true) {
  return texLoader.loadAsync(url).then((tex) => {
    tex.flipY = false;
    tex.anisotropy = 4;
    if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  });
}

/**
 * Loads and caches the shared CC-BY-4.0 3D Boxing Gloves GLB (GloveL & GloveR) + neutral tintable base texture.
 */
export function loadGlovesAsset() {
  if (_glovesAssetPromise) return _glovesAssetPromise;
  _glovesAssetPromise = Promise.all([
    gltfLoader.loadAsync('./art/gloves/boxing_gloves.glb'),
    loadWebpTex('./art/gloves/boxing_glove_base.webp', true)
  ]).then(([gltf, baseMap]) => {
    const gloveL = gltf.scene.getObjectByName('GloveL');
    const gloveR = gltf.scene.getObjectByName('GloveR');
    return {
      geoL: gloveL?.geometry || null,
      geoR: gloveR?.geometry || null,
      baseMap
    };
  }).catch((err) => {
    console.warn('Could not load 3D boxing gloves GLB, falling back to procedural gloves:', err);
    _glovesAssetPromise = null;
    return null;
  });
  return _glovesAssetPromise;
}

async function loadAvatarAsset(avatarId) {
  if (_assetCache.has(avatarId)) return _assetCache.get(avatarId);

  const meta = AVATAR_CATALOG.find((a) => a.id === avatarId);
  if (!meta || avatarId === 'procedural') return null;

  const colorBase = `./art/fighters/${avatarId}`;
  const glbBase = `./art/fighters/${meta.glbBase || avatarId}`;
  const normBase = `./art/fighters/${meta.normalBase || avatarId}`;
  const headBase = `./art/fighters/${meta.headBase || avatarId}`;
  const hairBase = `./art/fighters/${meta.hairBase || avatarId}`;

  const p = (async () => {
    const tasks = [
      gltfLoader.loadAsync(`${glbBase}.glb`),
      loadWebpTex(`${colorBase}_body.webp`, true),
      loadWebpTex(`${normBase}_body_n.webp`, false),
      loadWebpTex(`${headBase}_head.webp`, true),
      loadWebpTex(`${normBase}_head_n.webp`, false),
      loadGlovesAsset()
    ];
    if (meta.hasHairOpacity) {
      tasks.push(loadWebpTex(`${hairBase}_hair.webp`, true));
    }

    const [gltf, bodyMap, bodyNorm, headMap, headNorm, glovesAsset, hairMap] = await Promise.all(tasks);
    return { meta, gltf, bodyMap, bodyNorm, headMap, headNorm, glovesAsset, hairMap };
  })();

  _assetCache.set(avatarId, p);
  p.catch(() => _assetCache.delete(avatarId));
  return p;
}

// Reusable scratch math objects (zero per-frame GC allocation)
const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _vC = new THREE.Vector3();
const _vD = new THREE.Vector3();
const _vUp = new THREE.Vector3(0, 1, 0);
const _qA = new THREE.Quaternion();
const _qB = new THREE.Quaternion();
const _qC = new THREE.Quaternion();
const _qId = new THREE.Quaternion();
const _mInv = new THREE.Matrix4();

// Cached procedural Muay Thai satin & waistband textures (keyed by hex color)
const _mtTexCache = new Map();

function getMuayThaiTextures(hexColor) {
  const key = (hexColor || '#9e1920').toLowerCase();
  if (_mtTexCache.has(key)) return _mtTexCache.get(key);

  const base = new THREE.Color(key);
  // If user selected very dark charcoal/black, keep rich obsidian satin; otherwise vibrant Thai satin!
  const lum = 0.299 * base.r + 0.587 * base.g + 0.114 * base.b;
  const isLight = lum > 0.62;
  const darkHex = `#${base.clone().multiplyScalar(0.52).getHexString()}`;
  const midHex = `#${base.getHexString()}`;
  const hiHex = `#${base.clone().lerp(new THREE.Color(0xffffff), 0.24).getHexString()}`;
  const goldHex = '#e8b938';
  const goldHiHex = '#ffdf78';
  const accentHex = isLight ? '#b01e24' : '#11141c';

  // --- 1. Flared Muay Thai Short Leg Satin Texture (512x512) ---
  // Cylinder UV wraps u=0..1 around the leg; v=0 is bottom hem (follows the V-slit!), v=1 is top waist
  const legCanvas = document.createElement('canvas');
  legCanvas.width = 512;
  legCanvas.height = 512;
  const ctx = legCanvas.getContext('2d');

  // Rich glossy satin gradient with vertical silk sheen bands
  const bgGrad = ctx.createLinearGradient(0, 0, 512, 0);
  bgGrad.addColorStop(0.0, darkHex);
  bgGrad.addColorStop(0.22, midHex);
  bgGrad.addColorStop(0.35, hiHex);
  bgGrad.addColorStop(0.50, midHex);
  bgGrad.addColorStop(0.72, darkHex);
  bgGrad.addColorStop(0.86, hiHex);
  bgGrad.addColorStop(1.0, darkHex);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle vertical satin weave & soft fold shading
  for (let x = 0; x < 512; x += 2) {
    const a = 0.035 + 0.03 * Math.sin(x * 0.25);
    ctx.fillStyle = x % 4 === 0 ? `rgba(255,255,255,${a})` : `rgba(0,0,0,${a * 0.9})`;
    ctx.fillRect(x, 0, 1, 512);
  }

  // Traditional contrasting Thai side-panel stripes (placed around u=0.25 & u=0.75 = outer/inner sides)
  for (const cx of [128, 384]) {
    ctx.fillStyle = accentHex;
    ctx.fillRect(cx - 34, 0, 68, 512);
    // Double gold piping bordering the side panel
    ctx.fillStyle = goldHex;
    ctx.fillRect(cx - 38, 0, 5, 512);
    ctx.fillRect(cx + 33, 0, 5, 512);
    // Stylized Thai Kanok flame / diamond motif down the side stripe
    ctx.strokeStyle = goldHiHex;
    ctx.lineWidth = 3;
    for (let y = 36; y < 410; y += 54) {
      ctx.beginPath();
      ctx.moveTo(cx, y - 16);
      ctx.lineTo(cx + 16, y);
      ctx.lineTo(cx, y + 18);
      ctx.lineTo(cx - 16, y);
      ctx.closePath();
      ctx.stroke();
      ctx.fillStyle = goldHex;
      ctx.beginPath();
      ctx.arc(cx, y, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Embroidered golden Muay Thai hem border (bottom of canvas = bottom hem & curves smoothly up the V-slit!)
  ctx.fillStyle = accentHex;
  ctx.fillRect(0, 444, 512, 68);
  ctx.fillStyle = goldHex;
  ctx.fillRect(0, 440, 512, 8);
  ctx.fillStyle = goldHiHex;
  ctx.fillRect(0, 456, 512, 12);
  ctx.fillStyle = goldHex;
  ctx.fillRect(0, 494, 512, 18);

  const legTex = new THREE.CanvasTexture(legCanvas);
  legTex.colorSpace = THREE.SRGBColorSpace;
  legTex.wrapS = THREE.RepeatWrapping;
  legTex.anisotropy = 4;

  // --- 2. Ribbed Elastic Muay Thai Waistband + Front Thai Script Patch (512x256) ---
  // Note: Three.js CylinderGeometry places u=0.5 at +Z (exact front of the pelvis!)
  const wbCanvas = document.createElement('canvas');
  wbCanvas.width = 512;
  wbCanvas.height = 256;
  const wctx = wbCanvas.getContext('2d');

  wctx.fillStyle = accentHex;
  wctx.fillRect(0, 0, 512, 256);

  // 7 horizontal stitched elastic waistband ribs (signature Muay Thai wide waistband!)
  for (let i = 0; i < 7; i++) {
    const ry = i * (256 / 7);
    const rh = 256 / 7;
    const g = wctx.createLinearGradient(0, ry, 0, ry + rh);
    g.addColorStop(0.0, 'rgba(0,0,0,0.45)');
    g.addColorStop(0.35, midHex);
    g.addColorStop(0.55, hiHex);
    g.addColorStop(1.0, 'rgba(0,0,0,0.48)');
    wctx.fillStyle = g;
    wctx.fillRect(0, ry + 2, 512, rh - 4);
  }
  // Vertical elastic gathering crinkles
  for (let x = 0; x < 512; x += 6) {
    wctx.fillStyle = x % 12 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.16)';
    wctx.fillRect(x, 0, 2, 256);
  }
  // Top & bottom gold waistband trim lines
  wctx.fillStyle = goldHex;
  wctx.fillRect(0, 0, 512, 10);
  wctx.fillRect(0, 244, 512, 12);

  // Iconic centered front Muay Thai woven patch at u = 0.5 (x = 256)
  const px = 256 - 72;
  const py = 36;
  const pw = 144;
  const ph = 184;
  wctx.fillStyle = '#141720';
  wctx.fillRect(px, py, pw, ph);
  wctx.strokeStyle = goldHiHex;
  wctx.lineWidth = 6;
  wctx.strokeRect(px + 4, py + 4, pw - 8, ph - 8);
  wctx.strokeStyle = '#c92a2a';
  wctx.lineWidth = 3;
  wctx.strokeRect(px + 12, py + 12, pw - 24, ph - 24);

  // Golden embroidered lettering on the front patch
  wctx.fillStyle = goldHiHex;
  wctx.textAlign = 'center';
  wctx.textBaseline = 'middle';
  wctx.font = 'bold 34px Georgia, serif';
  wctx.fillText('มวยไทย', 256, 98);
  wctx.fillStyle = '#ffffff';
  wctx.font = 'bold 21px sans-serif';
  wctx.fillText('MUAY THAI', 256, 146);
  wctx.fillStyle = goldHex;
  wctx.font = 'bold 14px sans-serif';
  wctx.fillText('★ LUMPINEE ★', 256, 182);

  const wbTex = new THREE.CanvasTexture(wbCanvas);
  wbTex.colorSpace = THREE.SRGBColorSpace;
  wbTex.wrapS = THREE.RepeatWrapping;
  wbTex.anisotropy = 4;

  const pack = { legTex, wbTex, baseColor: base, accentHex, goldHex };
  _mtTexCache.set(key, pack);
  return pack;
}

/**
 * Builds a flared Muay Thai short leg mesh with an authentic curved outer V side-slit
 * and soft satin drapery folds along the hem.
 */
function buildMuayThaiLegGeometry(sideKey) {
  const rTop = 0.106;
  const rBot = 0.138;
  const height = 0.245;
  const geo = new THREE.CylinderGeometry(rTop, rBot, height, 36, 10, true);
  // Shift so y=0 is at hip joint and leg extends down to y = -0.225 (slight +0.02 overlap at top)
  geo.translate(0, -height / 2 + 0.02, 0);

  const pos = geo.attributes.position;
  const outerSign = sideKey === 'L' ? 1 : -1;
  const yBot = -height + 0.02;
  const yTop = 0.02;

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    const v = THREE.MathUtils.clamp((y - yBot) / (yTop - yBot), 0, 1);
    const rad = Math.hypot(x, z) || 1e-4;
    const angle = Math.atan2(x, z);

    // Subtle satin fold ripples near the flared hem
    const pleat = 1.0 + 0.032 * (1 - v) * Math.sin(angle * 7 + (sideKey === 'L' ? 0 : 1.7));
    x *= pleat;
    z *= pleat;

    // Iconic outer Muay Thai curved V side-slit (lifts hem cleanly on outer thigh!)
    const cosOuter = (x * outerSign) / (Math.hypot(x, z) || 1e-4);
    if (cosOuter > 0.50) {
      const slitT = (cosOuter - 0.50) / 0.50;
      const slitLift = 0.072 * Math.pow(slitT, 1.45) * Math.pow(1 - v, 1.3);
      y += slitLift;
      // Flare slightly outward right above the slit for authentic Thai fight-short drape
      x += outerSign * 0.010 * slitT * (1 - v);
    }

    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Wraps a cloned Rocketbox SkinnedMesh instance + mounted PBR boxing gloves (+ optional 3D Muay Thai gear)
 * and exposes `syncFromRig(rig)` to drive all real human bones every frame.
 */
export class SkinnedAvatarInstance {
  constructor(asset, gloveColorHex, shortsColorHex = '#8c1d1d', armsOpacity = 1.0) {
    this.meta = asset.meta;
    this.wrapper = new THREE.Group();
    this.modelRoot = SkeletonUtils.clone(asset.gltf.scene);

    // Rocketbox FBX->GLB coordinates are in centimeters (180 cm -> 1.80 m)
    this.modelRoot.scale.setScalar(0.01);
    this.wrapper.add(this.modelRoot);

    this.bones = {};
    this.bindRootQuat = {};
    this.bindRootPos = {};
    this.gloves = { L: null, R: null };
    this.gloveMat = null;
    this.glovePalmMat = null;
    this.gloveExtraMats = [];
    this.gloveMeshes = [];
    this.bodyMat = null;
    this.bodyArmMat = null;
    this.armBandMats = [];
    this.armBandMeshes = [];
    this.mtShortsLegMat = null;
    this.mtWaistMat = null;
    this.mtAnkletMat = null;
    this.armsOpacity = 1.0;

    // Mixamo -> Bip01 Three.js AnimationMixer state (for MoCap strikes, Intro & Boring Mode!)
    this.mixer = new THREE.AnimationMixer(this.modelRoot);
    this.activeAction = null;
    this.activeClipId = null;
    this.mocapMode = 'none'; // 'none' | 'free' | 'scrub'
    this.mocapBlend = 0;
    this.mocapTargetBlend = 0;
    this.mocapFadeSpeed = 4.5;
    this.mocapTimeScale = 1.0;
    this.mocapDone = false;
    this._restPelvisPos = new THREE.Vector3();
    this._procQuatCache = {};
    this._mocapQuatTmp = new THREE.Quaternion();
    this._mocapPelvisTmp = new THREE.Vector3();

    this.setupMaterials(asset);
    this.indexBonesAndCaptureBindPose();
    if (this.bones['Bip01 Pelvis']) {
      this._restPelvisPos.copy(this.bones['Bip01 Pelvis'].position);
    }
    this.curlFingersForGloves();
    this.mountBoxingGloves(gloveColorHex, asset.glovesAsset);
    if (this.meta.isMuayThai) {
      this.mountMuayThaiGear(shortsColorHex);
    }
    this.setArmsOpacity(armsOpacity);

    this.mixer.addEventListener('finished', () => {
      this.mocapDone = true;
    });
  }

  /**
   * Splits a body SkinnedMesh primitive's index buffer into two material groups:
   * group 0 = opaque torso/head/legs (bodyMat), group 1 = full arms (bodyArmMat).
   * That way enabling 80% transparent arms causes ZERO depth-sorting artifacts on the torso/legs!
   */
  splitBodyArmTriangles(skinnedMesh, bodyMat, bodyArmMat) {
    if (!skinnedMesh.isSkinnedMesh || !skinnedMesh.skeleton || !skinnedMesh.geometry) return false;
    const geom = skinnedMesh.geometry;
    const skinIdx = geom.attributes.skinIndex;
    const skinW = geom.attributes.skinWeight;
    const indexAttr = geom.index;
    if (!skinIdx || !skinW || !indexAttr) return false;

    const armBoneSet = new Set();
    skinnedMesh.skeleton.bones.forEach((bone, bi) => {
      if (/(UpperArm|Forearm|Hand|Finger)/i.test(bone.name)) {
        armBoneSet.add(bi);
      }
    });
    if (armBoneSet.size === 0) return false;

    const isArmVertex = new Uint8Array(skinIdx.count);
    for (let v = 0; v < skinIdx.count; v++) {
      let armW = 0;
      const i0 = skinIdx.getX(v), i1 = skinIdx.getY(v), i2 = skinIdx.getZ(v), i3 = skinIdx.getW(v);
      const w0 = skinW.getX(v), w1 = skinW.getY(v), w2 = skinW.getZ(v), w3 = skinW.getW(v);
      if (armBoneSet.has(i0)) armW += w0;
      if (armBoneSet.has(i1)) armW += w1;
      if (armBoneSet.has(i2)) armW += w2;
      if (armBoneSet.has(i3)) armW += w3;
      if (armW >= 0.48) isArmVertex[v] = 1;
    }

    const clonedGeo = geom.clone();
    const srcIdx = indexAttr.array;
    const IndexCtor = srcIdx instanceof Uint32Array ? Uint32Array : Uint16Array;

    const origGroups = clonedGeo.groups && clonedGeo.groups.length > 0
      ? clonedGeo.groups.map((g) => ({ ...g }))
      : [{ start: 0, count: srcIdx.length, materialIndex: 0 }];

    const mats = Array.isArray(skinnedMesh.material) ? [...skinnedMesh.material] : [skinnedMesh.material];
    const armMatIdx = mats.length;
    mats.push(bodyArmMat);

    const newIndices = [];
    const newGroups = [];

    for (const grp of origGroups) {
      const m = mats[grp.materialIndex];
      if (m !== bodyMat) {
        const start = newIndices.length;
        for (let k = grp.start; k < grp.start + grp.count; k++) {
          newIndices.push(srcIdx[k]);
        }
        newGroups.push({ start, count: grp.count, materialIndex: grp.materialIndex });
      } else {
        const opaqueTris = [];
        const armTris = [];
        for (let k = grp.start; k < grp.start + grp.count; k += 3) {
          const a = srcIdx[k], b = srcIdx[k + 1], c = srcIdx[k + 2];
          if (isArmVertex[a] + isArmVertex[b] + isArmVertex[c] >= 2) {
            armTris.push(a, b, c);
          } else {
            opaqueTris.push(a, b, c);
          }
        }
        if (opaqueTris.length > 0) {
          const start = newIndices.length;
          for (let j = 0; j < opaqueTris.length; j++) newIndices.push(opaqueTris[j]);
          newGroups.push({ start, count: opaqueTris.length, materialIndex: grp.materialIndex });
        }
        if (armTris.length > 0) {
          const start = newIndices.length;
          for (let j = 0; j < armTris.length; j++) newIndices.push(armTris[j]);
          newGroups.push({ start, count: armTris.length, materialIndex: armMatIdx });
        }
      }
    }

    clonedGeo.setIndex(new THREE.BufferAttribute(new IndexCtor(newIndices), 1));
    clonedGeo.clearGroups();
    for (const ng of newGroups) {
      clonedGeo.addGroup(ng.start, ng.count, ng.materialIndex);
    }

    skinnedMesh.geometry = clonedGeo;
    skinnedMesh.material = mats;
    return true;
  }

  setupMaterials(asset) {
    const bodyMat = new THREE.MeshStandardMaterial({
      map: asset.bodyMap,
      normalMap: asset.bodyNorm,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughness: 0.68,
      metalness: 0.04,
      envMapIntensity: 0.55
    });
    const bodyArmMat = bodyMat.clone();
    this.bodyMat = bodyMat;
    this.bodyArmMat = bodyArmMat;

    const headMat = new THREE.MeshStandardMaterial({
      map: asset.headMap,
      normalMap: asset.headNorm,
      normalScale: new THREE.Vector2(0.45, 0.45),
      roughness: 0.62,
      metalness: 0.03,
      envMapIntensity: 0.55
    });

    const hairMat = asset.hairMap
      ? new THREE.MeshStandardMaterial({
          map: asset.hairMap,
          alphaTest: 0.35,
          side: THREE.DoubleSide,
          roughness: 0.72,
          metalness: 0.05,
          envMapIntensity: 0.45
        })
      : null;

    this.modelRoot.traverse((obj) => {
      if (!obj.isMesh) return;
      obj.castShadow = true;
      obj.receiveShadow = true;
      obj.frustumCulled = false;

      const assignOne = (m) => {
        const n = (m?.name || '').toLowerCase();
        if (n.includes('opacity') && hairMat) return hairMat;
        if (n.includes('head')) return headMat;
        return bodyMat;
      };

      if (Array.isArray(obj.material)) {
        obj.material = obj.material.map(assignOne);
      } else {
        obj.material = assignOne(obj.material);
      }

      // Split arm triangles so defender arms can turn 80% transparent independently of torso/legs
      if (obj.isSkinnedMesh) {
        const usesBody = Array.isArray(obj.material)
          ? obj.material.includes(bodyMat)
          : obj.material === bodyMat;
        if (usesBody) {
          this.splitBodyArmTriangles(obj, bodyMat, bodyArmMat);
        }
      }
    });
  }

  indexBonesAndCaptureBindPose() {
    this.wrapper.updateMatrixWorld(true);
    const invWrapper = _mInv.copy(this.wrapper.matrixWorld).invert();
    const wrapperQInv = this.wrapper.getWorldQuaternion(_qA).invert();

    const boneNames = [
      'Bip01', 'Bip01 Pelvis', 'Bip01 Spine', 'Bip01 Spine1', 'Bip01 Spine2',
      'Bip01 Neck', 'Bip01 Head',
      'Bip01 L Clavicle', 'Bip01 L UpperArm', 'Bip01 L Forearm', 'Bip01 L Hand',
      'Bip01 R Clavicle', 'Bip01 R UpperArm', 'Bip01 R Forearm', 'Bip01 R Hand',
      'Bip01 L Thigh', 'Bip01 L Calf', 'Bip01 L Foot', 'Bip01 L Toe0',
      'Bip01 R Thigh', 'Bip01 R Calf', 'Bip01 R Foot', 'Bip01 R Toe0'
    ];

    for (const name of boneNames) {
      const sanitized = name.replace(/ /g, '_');
      const b = this.modelRoot.getObjectByName(name) || this.modelRoot.getObjectByName(sanitized);
      if (b) {
        this.bones[name] = b;
        const wq = b.getWorldQuaternion(new THREE.Quaternion());
        this.bindRootQuat[name] = wrapperQInv.clone().multiply(wq);
        const wp = b.getWorldPosition(new THREE.Vector3()).applyMatrix4(invWrapper);
        this.bindRootPos[name] = wp;
      }
    }

    // Measure native height & exact bind-pose ankle/toe sole offsets directly from the GLB skeleton!
    const headPos = this.bindRootPos['Bip01 Head'];
    const footL = this.bindRootPos['Bip01 L Foot'];
    const toeL = this.bindRootPos['Bip01 L Toe0'];
    const footMinY = toeL ? toeL.y : 0;
    this.nativeHeightM = headPos ? (headPos.y + 0.18 - footMinY) : (this.meta.nativeHeightCm / 100);
    this.nativePelvisY = this.bindRootPos['Bip01 Pelvis']?.y || 0.90;
    this.ankleSoleOffset = footL ? Math.max(0.088, footL.y) : 0.102;
    this.toeSoleOffset = toeL ? Math.max(0.012, toeL.y + 0.006) : 0.014;

    // Save rest local quaternions for resetting before each frame's retarget pass
    this.restLocalQuat = {};
    for (const [name, b] of Object.entries(this.bones)) {
      this.restLocalQuat[name] = b.quaternion.clone();
    }
  }

  /**
   * Scales finger bones slightly inward so bare fingers stay neatly tucked inside the boxing gloves!
   */
  curlFingersForGloves() {
    this.modelRoot.traverse((obj) => {
      if (obj.isBone && /Finger/i.test(obj.name)) {
        obj.scale.setScalar(0.45);
      }
    });
  }

  /**
   * Mounts our CC-BY-4.0 sculpted 3D leather boxing gloves (art/gloves/boxing_gloves.glb)
   * directly onto Bip01 L Hand & Bip01 R Hand, with full dynamic color tinting & opacity support.
   */
  mountBoxingGloves(gloveColorHex, glovesAsset = null) {
    const leather = getLeatherTextures();
    const wrapTex = getWrapTexture();
    this.gloveExtraMats = [];
    this.gloveMeshes = [];

    if (glovesAsset && glovesAsset.geoL && glovesAsset.geoR) {
      this.gloveMat = new THREE.MeshStandardMaterial({
        map: glovesAsset.baseMap,
        color: new THREE.Color(gloveColorHex),
        roughness: 0.34,
        roughnessMap: leather.roughnessMap,
        bumpMap: leather.bumpMap,
        bumpScale: 0.0035,
        metalness: 0.10,
        envMapIntensity: 1.15,
        side: THREE.DoubleSide
      });
      this.glovePalmMat = null;

      const wrapMat = new THREE.MeshStandardMaterial({
        map: wrapTex,
        color: 0xf2f4f8,
        roughness: 0.78
      });
      this.gloveExtraMats.push(wrapMat);

      for (const sideKey of ['L', 'R']) {
        const handBone = this.bones[`Bip01 ${sideKey} Hand`];
        if (!handBone) continue;

        const gloveRoot = new THREE.Group();
        // Convert meter-scale 3D glove to cm-scale inside Bip01 bone space (female gloves slightly trimmer!)
        const fitScale = this.meta.isFemaleFit ? 92 : 100;
        gloveRoot.scale.setScalar(fitScale);

        const geo = sideKey === 'L' ? glovesAsset.geoL : glovesAsset.geoR;
        const mesh = new THREE.Mesh(geo, this.gloveMat);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        gloveRoot.add(mesh);
        this.gloveMeshes.push(mesh);

        // Subtle cotton hand-wrap peaking right out of the leather cuff at the wrist
        const cuffWrap = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.042, 0.032, 16), wrapMat);
        cuffWrap.rotation.z = Math.PI / 2;
        cuffWrap.position.set(-0.045, 0.004, 0);
        gloveRoot.add(cuffWrap);
        this.gloveMeshes.push(cuffWrap);

        handBone.add(gloveRoot);
        this.gloves[sideKey] = gloveRoot;
      }
      return;
    }

    // Fallback procedural sculpted boxing gloves if GLB unavailable
    this.gloveMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(gloveColorHex),
      roughness: 0.34,
      roughnessMap: leather.roughnessMap,
      bumpMap: leather.bumpMap,
      bumpScale: 0.005,
      metalness: 0.12,
      envMapIntensity: 1.15
    });
    this.glovePalmMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(gloveColorHex).multiplyScalar(0.75),
      roughness: 0.45,
      bumpMap: leather.bumpMap,
      bumpScale: 0.004,
      metalness: 0.08,
      envMapIntensity: 0.9
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: 0xf0f2f6,
      roughness: 0.42,
      bumpMap: leather.bumpMap,
      bumpScale: 0.003,
      metalness: 0.08,
      envMapIntensity: 0.95
    });
    const wrapMat = new THREE.MeshStandardMaterial({
      map: wrapTex,
      color: 0xf4f6f9,
      roughness: 0.78
    });
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xe5a238,
      roughness: 0.34,
      metalness: 0.45
    });
    this.gloveExtraMats.push(trimMat, wrapMat, goldMat);

    const buildGloveForSide = (sideKey) => {
      const handBone = this.bones[`Bip01 ${sideKey} Hand`];
      const foreBone = this.bones[`Bip01 ${sideKey} Forearm`];
      if (!handBone || !foreBone) return null;

      const gloveRoot = new THREE.Group();
      gloveRoot.scale.setScalar(this.meta.isFemaleFit ? 92 : 100);
      gloveRoot.rotation.z = Math.PI / 2;

      const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.044, 0.105, 18), this.gloveMat);
      cuff.position.y = 0.022;
      cuff.castShadow = true;
      gloveRoot.add(cuff);

      const strap = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.053, 0.048, 18), trimMat);
      strap.position.y = 0.024;
      gloveRoot.add(strap);

      const cuffWrap = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.046, 0.026, 16), wrapMat);
      cuffWrap.position.y = 0.064;
      gloveRoot.add(cuffWrap);

      const badge = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.022, 0.012), goldMat);
      badge.position.set(0, 0.024, 0.052);
      gloveRoot.add(badge);

      const mainDome = new THREE.Mesh(new THREE.SphereGeometry(0.092, 20, 16), this.gloveMat);
      mainDome.scale.set(0.95, 1.20, 0.96);
      mainDome.position.set(0, -0.088, 0);
      mainDome.castShadow = true;
      gloveRoot.add(mainDome);

      const palm = new THREE.Mesh(new THREE.SphereGeometry(0.068, 14, 12), this.glovePalmMat);
      palm.scale.set(0.70, 0.96, 0.84);
      palm.position.set(0.036, -0.072, 0);
      gloveRoot.add(palm);

      const sign = sideKey === 'L' ? -1 : 1;
      const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.028, 0.058, 8, 12), this.gloveMat);
      thumb.position.set(0.024, -0.074, sign * 0.058);
      thumb.rotation.x = sign * -0.32;
      thumb.castShadow = true;
      gloveRoot.add(thumb);

      gloveRoot.traverse((o) => { if (o.isMesh) this.gloveMeshes.push(o); });
      handBone.add(gloveRoot);
      return gloveRoot;
    };

    this.gloves.L = buildGloveForSide('L');
    this.gloves.R = buildGloveForSide('R');
  }

  setGloveColor(hex) {
    if (this.gloveMat) this.gloveMat.color.set(hex);
    if (this.glovePalmMat) this.glovePalmMat.color.set(hex).multiplyScalar(0.75);
  }

  /**
   * Sets opacity of the fighter's FULL arms (upper arm, forearm, hand, boxing gloves, and Muay Thai armbands).
   * Setting alpha = 0.20 makes defender arms 80% transparent while keeping torso/head/legs 100% opaque!
   */
  setArmsOpacity(alpha) {
    const a = THREE.MathUtils.clamp(alpha, 0.05, 1.0);
    this.armsOpacity = a;
    const isTrans = a < 0.99;

    const applyMat = (m) => {
      if (!m) return;
      m.transparent = isTrans;
      m.opacity = a;
      m.depthWrite = !isTrans;
      m.needsUpdate = true;
    };

    applyMat(this.bodyArmMat);
    applyMat(this.gloveMat);
    applyMat(this.glovePalmMat);
    for (const m of this.gloveExtraMats) applyMat(m);
    for (const m of this.armBandMats) applyMat(m);

    for (const mesh of this.gloveMeshes) mesh.castShadow = !isTrans;
    for (const mesh of this.armBandMeshes) mesh.castShadow = !isTrans;
  }

  /**
   * Mounts authentic 3D Wide-Cut Satin Muay Thai Shorts (ribbed elastic waistband + Thai script patch,
   * flared V-slit satin legs with gold piping), cotton Muay Thai ankle guards, and Pra Jiad bicep bands!
   * Supports both male and female (`isFemaleFit`) proportions.
   */
  mountMuayThaiGear(shortsColorHex) {
    const pel = this.bones['Bip01 Pelvis'];
    const thL = this.bones['Bip01 L Thigh'];
    const thR = this.bones['Bip01 R Thigh'];
    const caL = this.bones['Bip01 L Calf'];
    const caR = this.bones['Bip01 R Calf'];
    const upL = this.bones['Bip01 L UpperArm'];
    const upR = this.bones['Bip01 R UpperArm'];
    if (!pel || !thL || !thR) return;

    const mtPack = getMuayThaiTextures(shortsColorHex);
    const wrapTex = getWrapTexture();
    const isFem = !!this.meta.isFemaleFit;
    const wFit = isFem ? 0.90 : 1.0;
    const legFit = isFem ? 0.92 : 1.0;
    const armFit = isFem ? 0.80 : 1.0;

    this.mtShortsLegMat = new THREE.MeshStandardMaterial({
      map: mtPack.legTex,
      roughness: 0.34,
      metalness: 0.16,
      envMapIntensity: 1.05,
      side: THREE.DoubleSide
    });
    this.mtWaistMat = new THREE.MeshStandardMaterial({
      map: mtPack.wbTex,
      roughness: 0.42,
      metalness: 0.12,
      envMapIntensity: 0.9
    });
    const hipSatinMat = new THREE.MeshStandardMaterial({
      color: mtPack.baseColor.clone(),
      roughness: 0.36,
      metalness: 0.14,
      envMapIntensity: 0.95,
      side: THREE.DoubleSide
    });
    this.mtHipMat = hipSatinMat;

    const goldTrimMat = new THREE.MeshStandardMaterial({
      color: 0xf2c544,
      roughness: 0.28,
      metalness: 0.58,
      envMapIntensity: 1.2
    });
    const armGoldMat = goldTrimMat.clone();
    this.mtAnkletMat = new THREE.MeshStandardMaterial({
      map: wrapTex,
      color: mtPack.baseColor.clone().lerp(new THREE.Color(0x181c24), 0.25),
      roughness: 0.82,
      metalness: 0.04,
      side: THREE.DoubleSide
    });

    // --- 1. Wide Ribbed Elastic Waistband + Satin Pelvis Shell on Bip01_Pelvis ---
    const pelBasis = new THREE.Matrix4().makeBasis(
      new THREE.Vector3(0, 0, 1),
      new THREE.Vector3(1, 0, 0),
      new THREE.Vector3(0, 1, 0)
    );
    const pelRoot = new THREE.Group();
    pelRoot.scale.setScalar(100);
    pelRoot.quaternion.setFromRotationMatrix(pelBasis);

    const wbGeo = new THREE.CylinderGeometry(0.175 * wFit, 0.184 * wFit, 0.090, 36, 1, true);
    const wbMesh = new THREE.Mesh(wbGeo, this.mtWaistMat);
    wbMesh.rotation.y = Math.PI;
    wbMesh.scale.set(1.0, 1.0, 0.72);
    wbMesh.position.set(0, 0.072, 0.015);
    wbMesh.castShadow = true;
    wbMesh.receiveShadow = true;
    pelRoot.add(wbMesh);

    const skirtGeo = new THREE.CylinderGeometry(0.182 * wFit, 0.202 * wFit, 0.118, 32, 1, false);
    const skirtMesh = new THREE.Mesh(skirtGeo, hipSatinMat);
    skirtMesh.scale.set(1.0, 1.0, 0.70);
    skirtMesh.position.set(0, -0.022, 0.015);
    skirtMesh.castShadow = true;
    skirtMesh.receiveShadow = true;
    pelRoot.add(skirtMesh);

    const knot = new THREE.Mesh(new THREE.TorusGeometry(0.013, 0.0045, 8, 16), goldTrimMat);
    knot.position.set(0, 0.030, 0.145 * wFit);
    pelRoot.add(knot);

    pel.add(pelRoot);

    // --- 2. Flared Wide-Cut Muay Thai Short Legs with Outer V Side-Slit on L/R Thigh ---
    const legBasis = new THREE.Matrix4().makeBasis(
      new THREE.Vector3(0, 0, -1),
      new THREE.Vector3(-1, 0, 0),
      new THREE.Vector3(0, 1, 0)
    );
    for (const [sideKey, thighBone] of [['L', thL], ['R', thR]]) {
      const legRoot = new THREE.Group();
      legRoot.scale.setScalar(100);
      legRoot.quaternion.setFromRotationMatrix(legBasis);

      const legGeo = buildMuayThaiLegGeometry(sideKey);
      const legMesh = new THREE.Mesh(legGeo, this.mtShortsLegMat);
      legMesh.scale.set(1.04 * legFit, isFem ? 0.94 : 1.0, 1.08 * legFit);
      legMesh.position.set(sideKey === 'L' ? 0.008 * legFit : -0.008 * legFit, 0.010, 0.012);
      legMesh.castShadow = true;
      legMesh.receiveShadow = true;
      legRoot.add(legMesh);

      thighBone.add(legRoot);
    }

    // --- 3. Traditional Cotton Muay Thai Ankle Guards (Anklets) on L/R Calf ---
    const ankFit = isFem ? 0.88 : 1.0;
    for (const calfBone of [caL, caR]) {
      if (!calfBone) continue;
      const ankRoot = new THREE.Group();
      ankRoot.scale.setScalar(100);
      ankRoot.quaternion.setFromRotationMatrix(legBasis);

      const sleeve = new THREE.Mesh(
        new THREE.CylinderGeometry(0.056 * ankFit, 0.048 * ankFit, 0.135, 22, 1, true),
        this.mtAnkletMat
      );
      sleeve.scale.set(0.88, 1.0, 1.08);
      sleeve.position.set(0, isFem ? -0.305 : -0.322, -0.008);
      sleeve.castShadow = true;
      ankRoot.add(sleeve);

      const topTrim = new THREE.Mesh(new THREE.TorusGeometry(0.055 * ankFit, 0.0035, 8, 22), goldTrimMat);
      topTrim.rotation.x = Math.PI / 2;
      topTrim.scale.set(0.88, 1.08, 1.0);
      topTrim.position.set(0, isFem ? -0.240 : -0.257, -0.008);
      ankRoot.add(topTrim);

      const botTrim = new THREE.Mesh(new THREE.TorusGeometry(0.048 * ankFit, 0.0035, 8, 22), goldTrimMat);
      botTrim.rotation.x = Math.PI / 2;
      botTrim.scale.set(0.88, 1.08, 1.0);
      botTrim.position.set(0, isFem ? -0.370 : -0.388, -0.008);
      ankRoot.add(botTrim);

      calfBone.add(ankRoot);
    }

    // --- 4. Woven Pra Jiad Traditional Thai Bicep Armbands on L/R UpperArm ---
    const cordRedMat = new THREE.MeshStandardMaterial({ color: 0xb81d24, roughness: 0.65, metalness: 0.1 });
    this.armBandMats.push(armGoldMat, cordRedMat);
    for (const armBone of [upL, upR]) {
      if (!armBone) continue;
      const bandRoot = new THREE.Group();
      bandRoot.scale.setScalar(100);
      const ring1 = new THREE.Mesh(new THREE.TorusGeometry(0.062 * armFit, 0.0075, 10, 24), armGoldMat);
      ring1.rotation.y = Math.PI / 2;
      ring1.position.set(isFem ? 0.112 : 0.125, 0, 0);
      bandRoot.add(ring1);

      const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.063 * armFit, 0.006, 10, 24), cordRedMat);
      ring2.rotation.y = Math.PI / 2;
      ring2.position.set(isFem ? 0.122 : 0.136, 0, 0);
      bandRoot.add(ring2);

      this.armBandMeshes.push(ring1, ring2);
      armBone.add(bandRoot);
    }
  }

  setShortsColor(hex) {
    if (!this.meta.isMuayThai || !this.mtShortsLegMat) return;
    const mtPack = getMuayThaiTextures(hex);
    this.mtShortsLegMat.map = mtPack.legTex;
    this.mtShortsLegMat.needsUpdate = true;
    if (this.mtWaistMat) {
      this.mtWaistMat.map = mtPack.wbTex;
      this.mtWaistMat.needsUpdate = true;
    }
    if (this.mtHipMat) {
      this.mtHipMat.color.copy(mtPack.baseColor);
    }
    if (this.mtAnkletMat) {
      this.mtAnkletMat.color.copy(mtPack.baseColor).lerp(new THREE.Color(0x181c24), 0.25);
    }
  }

  setBoneRootQuat(bone, targetRootQ) {
    if (!bone || !bone.parent) return;
    this.wrapper.updateMatrixWorld(true);
    const wrapQInv = this.wrapper.getWorldQuaternion(_qA).invert();
    const parentRootQ = wrapQInv.clone().multiply(bone.parent.getWorldQuaternion(_qB));
    bone.quaternion.copy(parentRootQ.invert().multiply(targetRootQ));
    bone.updateMatrixWorld(true);
  }

  aimBoneToDirection(bone, childBone, desiredDirInRoot) {
    if (!bone || !childBone) return;
    this.wrapper.updateMatrixWorld(true);
    const invWrap = _mInv.copy(this.wrapper.matrixWorld).invert();
    const pA = bone.getWorldPosition(_vA).applyMatrix4(invWrap);
    const pB = childBone.getWorldPosition(_vB).applyMatrix4(invWrap);
    const curDir = _vC.subVectors(pB, pA);
    if (curDir.lengthSq() < 1e-8) return;
    curDir.normalize();

    const tgtDir = _vD.copy(desiredDirInRoot);
    if (tgtDir.lengthSq() < 1e-8) return;
    tgtDir.normalize();

    const deltaQ = _qC.setFromUnitVectors(curDir, tgtDir);
    const wrapQInv = this.wrapper.getWorldQuaternion(_qA).invert();
    const curRootQ = wrapQInv.clone().multiply(bone.getWorldQuaternion(_qB));
    this.setBoneRootQuat(bone, deltaQ.multiply(curRootQ));
  }

  /**
   * Retargets EVERY bone of the realistic Rocketbox SkinnedMesh directly from our
   * procedural FighterRig (which has already solved Pose, Verlet Active Ragdoll,
   * 2-Point Foot Grounding & Anti-Moonwalk Leg IK, 2-Bone Arm IK Aiming, and Guard Collisions!).
   */
  syncFromRig(rig) {
    const b = this.bones;
    const rj = rig.joints;
    if (!b['Bip01 Pelvis'] || !rj.pelvis) return;

    // 1. Scale & translate avatar cleanly in rig.root Y-up meter space!
    const wSpec = rig.getWeightSpec();
    const hScale = (rig.config.heightCm / 100) / this.nativeHeightM;
    const wMul = 0.55 + 0.45 * wSpec.widthScale;
    const dMul = 0.55 + 0.45 * wSpec.depthScale;
    this.wrapper.scale.set(hScale * wMul, hScale, hScale * dMul);
    this.wrapper.position.set(
      rj.pelvis.position.x,
      rj.pelvis.position.y - rig.metrics.pelvisY,
      rj.pelvis.position.z
    );

    // 2. Reset local quaternions to bind pose before applying clean frame deltas
    for (const [name, bone] of Object.entries(this.bones)) {
      bone.quaternion.copy(this.restLocalQuat[name]);
    }

    // 3. Pelvis rotation
    const pelvisQ = rj.pelvis.quaternion.clone();
    this.setBoneRootQuat(b['Bip01 Pelvis'], pelvisQ.clone().multiply(this.bindRootQuat['Bip01 Pelvis']));

    // 4. Spine rotation distributed organically across all 3 real human vertebrae (Spine, Spine1, Spine2)
    const spineQ = rj.spine.quaternion.clone();
    const s1Q = _qId.clone().slerp(spineQ, 0.30);
    const s2Q = _qId.clone().slerp(spineQ, 0.65);
    const s3Q = spineQ.clone();
    const totalTorsoQ = pelvisQ.clone().multiply(s3Q);

    if (b['Bip01 Spine']) {
      this.setBoneRootQuat(b['Bip01 Spine'], pelvisQ.clone().multiply(s1Q).multiply(this.bindRootQuat['Bip01 Spine']));
    }
    if (b['Bip01 Spine1']) {
      this.setBoneRootQuat(b['Bip01 Spine1'], pelvisQ.clone().multiply(s2Q).multiply(this.bindRootQuat['Bip01 Spine1']));
    }
    if (b['Bip01 Spine2']) {
      this.setBoneRootQuat(b['Bip01 Spine2'], totalTorsoQ.clone().multiply(this.bindRootQuat['Bip01 Spine2']));
    }

    // 5. Neck & Head rotation (35% neck + 65% head)
    const headQ = rj.head.quaternion.clone();
    const neckPartQ = _qId.clone().slerp(headQ, 0.35);
    if (b['Bip01 Neck']) {
      this.setBoneRootQuat(b['Bip01 Neck'], totalTorsoQ.clone().multiply(neckPartQ).multiply(this.bindRootQuat['Bip01 Neck']));
    }
    if (b['Bip01 Head']) {
      this.setBoneRootQuat(b['Bip01 Head'], totalTorsoQ.clone().multiply(headQ).multiply(this.bindRootQuat['Bip01 Head']));
    }

    // Helper: read exact direction vector between two procedural joints inside rig.root local space
    rig.root.updateMatrixWorld(true);
    const invRigRoot = new THREE.Matrix4().copy(rig.root.matrixWorld).invert();
    const rigRootQInv = rig.root.getWorldQuaternion(new THREE.Quaternion()).invert();
    const getRigDir = (objA, objB) => {
      const a = objA.getWorldPosition(new THREE.Vector3()).applyMatrix4(invRigRoot);
      const bPt = objB.getWorldPosition(new THREE.Vector3()).applyMatrix4(invRigRoot);
      const d = bPt.sub(a);
      d.x /= wMul;
      d.z /= dMul;
      return d.normalize();
    };

    // 6. Left & Right Arms (UpperArm -> Forearm -> Hand)
    for (const side of ['L', 'R']) {
      const sh = rj[`shoulder${side}`];
      const el = rj[`elbow${side}`];
      const gl = rj[`glove${side}`];
      const bUp = b[`Bip01 ${side} UpperArm`];
      const bFo = b[`Bip01 ${side} Forearm`];
      const bHa = b[`Bip01 ${side} Hand`];

      if (sh && el && gl && bUp && bFo && bHa) {
        const upperDir = getRigDir(sh, el);
        const foreDir = getRigDir(el, gl);
        this.aimBoneToDirection(bUp, bFo, upperDir);
        this.aimBoneToDirection(bFo, bHa, foreDir);
      }
    }

    // 7. Left & Right Legs (Thigh -> Calf -> Foot + Toe0) with exact 2-point heel-lift & anti-moonwalk!
    for (const side of ['L', 'R']) {
      const hi = rj[`hip${side}`];
      const kn = rj[`knee${side}`];
      const fo = rj[`foot${side}`];
      const bTh = b[`Bip01 ${side} Thigh`];
      const bCa = b[`Bip01 ${side} Calf`];
      const bFo = b[`Bip01 ${side} Foot`];
      const bTo = b[`Bip01 ${side} Toe0`];
      const footBindQ = this.bindRootQuat[`Bip01 ${side} Foot`];
      const toeBindQ = this.bindRootQuat[`Bip01 ${side} Toe0`];

      if (hi && kn && fo && bTh && bCa && bFo) {
        const thighDir = getRigDir(hi, kn);
        const shinDir = getRigDir(kn, fo);
        this.aimBoneToDirection(bTh, bCa, thighDir);
        this.aimBoneToDirection(bCa, bFo, shinDir);

        if (footBindQ) {
          const rigFootRootQ = rigRootQInv.clone().multiply(fo.getWorldQuaternion(_qB));
          const footPosRoot = fo.getWorldPosition(_vA).applyMatrix4(invRigRoot);
          const fState = rig.footState?.[side];

          // Horizontal yaw of the foot (strictly locked when both ball & heel touch the ground!)
          const footFwdXZ = _vB.set(0, 0, 1).applyQuaternion(rigFootRootQ);
          footFwdXZ.y = 0;
          if (footFwdXZ.lengthSq() < 1e-4) {
            footFwdXZ.set(0, 0, 1).applyQuaternion(pelvisQ);
            footFwdXZ.y = 0;
          }
          footFwdXZ.normalize();
          const footYaw = Math.atan2(footFwdXZ.x, footFwdXZ.z);
          const yawQ = new THREE.Quaternion().setFromAxisAngle(_vUp, footYaw);

          // Heel-lift pitch (positive = heel lifted, pivoting on ball of foot; negative = toes lifted on heel)
          const pitchRad = fState ? (fState.pitchRad || 0) : 0;
          const pitchQ = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), pitchRad);
          const groundedFootQ = yawQ.clone().multiply(pitchQ);

          const airBlend = fState && !fState.heelGrounded && !fState.ballGrounded
            ? THREE.MathUtils.clamp((footPosRoot.y - 0.14) / 0.12, 0, 1)
            : 0;
          const targetFootDeltaQ = groundedFootQ.clone().slerp(rigFootRootQ, airBlend);
          this.setBoneRootQuat(bFo, targetFootDeltaQ.multiply(footBindQ));

          // When heel lifts on the ball of the foot, keep Toe0 flat on the ring canvas!
          if (bTo && toeBindQ && airBlend < 0.25 && pitchRad > 0.04) {
            this.setBoneRootQuat(bTo, yawQ.clone().multiply(toeBindQ));
          }
        }
      }
    }

    // 8. Pin planted Rocketbox foot XZ & Y = 0 so SkinnedMesh feet NEVER slide/moonwalk relative to the rig!
    this.wrapper.updateMatrixWorld(true);
    let anchorDx = 0;
    let anchorDz = 0;
    let anchorCount = 0;
    for (const side of ['L', 'R']) {
      const fState = rig.footState?.[side];
      if (!fState || (!fState.ballGrounded && !fState.heelGrounded)) continue;
      const toeBone = b[`Bip01 ${side} Toe0`];
      const footBone = b[`Bip01 ${side} Foot`];
      const contact = rig.footContacts?.[side];
      if (!contact || !toeBone || !footBone) continue;

      const useBall = fState.ballGrounded;
      const rigPt = (useBall ? contact.ball : contact.heel).getWorldPosition(_vA).applyMatrix4(invRigRoot);
      const avPt = (useBall ? toeBone : footBone).getWorldPosition(_vB).applyMatrix4(invRigRoot);
      anchorDx += (rigPt.x - avPt.x);
      anchorDz += (rigPt.z - avPt.z);
      anchorCount++;
    }
    if (anchorCount > 0 && this.mocapBlend < 0.99) {
      // Smoothly clamp tiny skeleton proportion difference so planted foot stays glued to the mat
      const procW = 1 - this.mocapBlend;
      const dx = THREE.MathUtils.clamp(anchorDx / anchorCount, -0.18, 0.18) * procW;
      const dz = THREE.MathUtils.clamp(anchorDz / anchorCount, -0.18, 0.18) * procW;
      this.wrapper.position.x += dx;
      this.wrapper.position.z += dz;
      this.wrapper.updateMatrixWorld(true);
    }

    // 9. Hybrid MoCap Blend (Three.js AnimationMixer snapshot <-> Procedural Fighting Rig)
    if (this.mocapBlend > 0.001 && this.activeAction && this._hasMocapSnapshot) {
      const mW = THREE.MathUtils.clamp(this.mocapBlend, 0, 1);
      // Scale back procedural pelvis offset as mocap takes over so fighter stays centered on mark
      this.wrapper.position.multiplyScalar(1 - mW);

      const pelBone = b['Bip01 Pelvis'];
      for (const bn of SkinnedAvatarInstance.CORE_BONE_NAMES) {
        const bone = b[bn];
        const snapQ = this._mocapQuatSnapshot[bn];
        if (!bone || !snapQ) continue;
        bone.quaternion.slerp(snapQ, mW);
      }
      if (pelBone && this._mocapPelvisSnapshot) {
        pelBone.position.copy(this._restPelvisPos).lerp(this._mocapPelvisSnapshot, mW);
      }
      this.wrapper.updateMatrixWorld(true);
    } else if (b['Bip01 Pelvis']) {
      b['Bip01 Pelvis'].position.copy(this._restPelvisPos);
    }

    // Exact Y = 0 Floor Grounding using each GLB's own measured bind-pose ankle & toe sole heights!
    let minFootY = Infinity;
    for (const fName of ['Bip01 L Foot', 'Bip01 L Toe0', 'Bip01 R Foot', 'Bip01 R Toe0']) {
      const fb = b[fName];
      if (!fb) continue;
      fb.getWorldPosition(_vA);
      const soleOffset = fName.includes('Toe')
        ? this.toeSoleOffset * hScale
        : this.ankleSoleOffset * hScale;
      const soleY = _vA.y - soleOffset;
      if (soleY < minFootY) minFootY = soleY;
    }
    if (isFinite(minFootY) && minFootY < 0.35) {
      this.wrapper.position.y += (0.002 - minFootY);
      this.wrapper.updateMatrixWorld(true);
    }
  }

  _captureMocapSnapshot() {
    if (!this._mocapQuatSnapshot) this._mocapQuatSnapshot = {};
    for (const bn of SkinnedAvatarInstance.CORE_BONE_NAMES) {
      const bone = this.bones[bn];
      if (!bone) continue;
      if (!this._mocapQuatSnapshot[bn]) this._mocapQuatSnapshot[bn] = new THREE.Quaternion();
      this._mocapQuatSnapshot[bn].copy(bone.quaternion);
    }
    const pelBone = this.bones['Bip01 Pelvis'];
    if (pelBone) {
      if (!this._mocapPelvisSnapshot) this._mocapPelvisSnapshot = new THREE.Vector3();
      this._mocapPelvisSnapshot.copy(pelBone.position);
    }
    this._hasMocapSnapshot = true;
  }

  /**
   * Plays a real-time looping or one-shot MoCap AnimationClip (Intro Entry / Boring Mode Idle, Taunt, Dance).
   */
  playMocapClip(clip, { loop = true, timeScale = 1.0, fadeIn = 0.30, startTime = 0 } = {}) {
    if (!clip) return;
    const prevAction = this.activeAction;
    const nextAction = this.mixer.clipAction(clip);
    nextAction.enabled = true;
    nextAction.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, loop ? Infinity : 1);
    nextAction.clampWhenFinished = !loop;
    nextAction.timeScale = 1.0;
    nextAction.reset();
    if (startTime > 0) nextAction.time = Math.min(startTime, Math.max(0, clip.duration - 0.02));
    nextAction.setEffectiveWeight(1.0);
    nextAction.play();

    if (prevAction && prevAction !== nextAction) {
      prevAction.crossFadeTo(nextAction, Math.max(0.08, fadeIn), false);
    }

    this.activeAction = nextAction;
    this.activeClipId = clip.name;
    this.mocapMode = 'free';
    this.mocapTimeScale = timeScale;
    this.mocapTargetBlend = 1.0;
    this.mocapFadeSpeed = 1 / Math.max(0.08, fadeIn);
    this.mocapDone = false;

    // Immediately evaluate first frame so snapshot is populated right away
    this.mixer.update(1e-4);
    this._captureMocapSnapshot();
  }

  /**
   * Scrubs a MoCap combat clip cleanly to normalized progress [0..1] (synced to slow-mo & pause!).
   */
  setScrubbedMocapClip(clip, normalizedTime, blendWeight = 1.0) {
    if (!clip || blendWeight <= 0.001) {
      if (this.mocapMode === 'scrub') {
        this.mocapBlend = 0;
        this.mocapTargetBlend = 0;
        this.mocapMode = 'none';
        this._hasMocapSnapshot = false;
      }
      return;
    }
    if (this.activeClipId !== clip.name || this.mocapMode !== 'scrub') {
      this.mixer.stopAllAction();
      const action = this.mixer.clipAction(clip);
      action.enabled = true;
      action.setLoop(THREE.LoopOnce, 1);
      action.clampWhenFinished = true;
      action.setEffectiveWeight(1.0);
      action.play();
      this.activeAction = action;
      this.activeClipId = clip.name;
      this.mocapMode = 'scrub';
      this.mocapDone = false;
    }
    const targetSec = THREE.MathUtils.clamp(normalizedTime, 0, 0.998) * clip.duration;
    this.activeAction.paused = false;
    this.activeAction.time = targetSec;
    // Non-zero tiny epsilon forces Three.js AnimationMixer to actually evaluate & write bone tracks!
    this.mixer.update(1e-5);
    this._captureMocapSnapshot();
    this.mocapBlend = THREE.MathUtils.clamp(blendWeight, 0, 1);
    this.mocapTargetBlend = this.mocapBlend;
  }

  stopMocapClip(fadeOut = 0.22) {
    if (this.mocapMode === 'scrub') {
      if (fadeOut <= 0.04 || this.mocapBlend <= 0.02 || !this._hasMocapSnapshot) {
        this.mixer.stopAllAction();
        this.activeAction = null;
        this.activeClipId = null;
        this.mocapMode = 'none';
        this.mocapBlend = 0;
        this.mocapTargetBlend = 0;
        this._hasMocapSnapshot = false;
        return;
      }
      // Smoothly dissolve from last evaluated MoCap pose back into guard (ZERO 1-frame snap!)
      this.mocapMode = 'fadeout';
      this.mocapTargetBlend = 0;
      this.mocapFadeSpeed = 1 / Math.max(0.08, fadeOut);
      return;
    }
    this.mocapTargetBlend = 0;
    this.mocapFadeSpeed = 1 / Math.max(0.05, fadeOut);
  }

  updateMocap(dt) {
    if (this.mocapMode === 'scrub') return;
    if (this.mocapBlend < this.mocapTargetBlend) {
      this.mocapBlend = Math.min(this.mocapTargetBlend, this.mocapBlend + dt * this.mocapFadeSpeed);
    } else if (this.mocapBlend > this.mocapTargetBlend) {
      this.mocapBlend = Math.max(this.mocapTargetBlend, this.mocapBlend - dt * this.mocapFadeSpeed);
    }

    if (this.mocapBlend > 0.001 && this.activeAction) {
      if (this.mocapMode === 'free') {
        this.mixer.update(Math.max(1e-5, dt * this.mocapTimeScale));
        this._captureMocapSnapshot();
      }
    } else if (this.mocapTargetBlend === 0 && (this.activeAction || this.mocapMode !== 'none')) {
      this.mixer.stopAllAction();
      this.activeAction = null;
      this.activeClipId = null;
      this.mocapMode = 'none';
      this.mocapDone = false;
      this._hasMocapSnapshot = false;
      if (this.bones['Bip01 Pelvis']) {
        this.bones['Bip01 Pelvis'].position.copy(this._restPelvisPos);
      }
    }
  }

  getWorldHandPosition(side, out = new THREE.Vector3()) {
    const hand = this.bones[`Bip01 ${side} Hand`];
    if (hand) return hand.getWorldPosition(out);
    return this.wrapper.getWorldPosition(out);
  }
}

SkinnedAvatarInstance.CORE_BONE_NAMES = [
  'Bip01 Pelvis', 'Bip01 Spine', 'Bip01 Spine1', 'Bip01 Spine2', 'Bip01 Neck', 'Bip01 Head',
  'Bip01 L Clavicle', 'Bip01 L UpperArm', 'Bip01 L Forearm', 'Bip01 L Hand',
  'Bip01 R Clavicle', 'Bip01 R UpperArm', 'Bip01 R Forearm', 'Bip01 R Hand',
  'Bip01 L Thigh', 'Bip01 L Calf', 'Bip01 L Foot', 'Bip01 L Toe0',
  'Bip01 R Thigh', 'Bip01 R Calf', 'Bip01 R Foot', 'Bip01 R Toe0'
];

export async function createSkinnedAvatar(avatarId, gloveColorHex, shortsColorHex = '#8c1d1d', armsOpacity = 1.0) {
  const asset = await loadAvatarAsset(avatarId);
  if (!asset) return null;
  return new SkinnedAvatarInstance(asset, gloveColorHex, shortsColorHex, armsOpacity);
}
