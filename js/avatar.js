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
    id: 'kickboxer_m',
    nl: 'Realistisch: Kickbokser (Man)',
    en: 'Realistic: Kickboxer (Male)',
    defaultGender: 'male',
    nativeHeightCm: 180,
    hasHairOpacity: false
  },
  {
    id: 'boxer_m',
    nl: 'Realistisch: Bokser (Man)',
    en: 'Realistic: Boxer (Male)',
    defaultGender: 'male',
    nativeHeightCm: 180,
    hasHairOpacity: false
  },
  {
    id: 'fighter_w',
    nl: 'Realistisch: Vechter (Vrouw)',
    en: 'Realistic: Fighter (Female)',
    defaultGender: 'female',
    nativeHeightCm: 170,
    hasHairOpacity: true
  },
  {
    id: 'procedural',
    nl: 'Vrij aanpasbaar (Anatomie v2)',
    en: 'Custom Builder (Anatomy v2)',
    defaultGender: 'male',
    nativeHeightCm: 180,
    hasHairOpacity: false
  }
];

const gltfLoader = new GLTFLoader();
const texLoader = new THREE.TextureLoader();
const _assetCache = new Map();

function loadWebpTex(url, isColor = true) {
  return texLoader.loadAsync(url).then((tex) => {
    tex.flipY = false;
    tex.anisotropy = 4;
    if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  });
}

async function loadAvatarAsset(avatarId) {
  if (_assetCache.has(avatarId)) return _assetCache.get(avatarId);

  const meta = AVATAR_CATALOG.find((a) => a.id === avatarId);
  if (!meta || avatarId === 'procedural') return null;

  const base = `./art/fighters/${avatarId}`;
  const p = (async () => {
    const tasks = [
      gltfLoader.loadAsync(`${base}.glb`),
      loadWebpTex(`${base}_body.webp`, true),
      loadWebpTex(`${base}_body_n.webp`, false),
      loadWebpTex(`${base}_head.webp`, true),
      loadWebpTex(`${base}_head_n.webp`, false)
    ];
    if (meta.hasHairOpacity) {
      tasks.push(loadWebpTex(`${base}_hair.webp`, true));
    }

    const [gltf, bodyMap, bodyNorm, headMap, headNorm, hairMap] = await Promise.all(tasks);
    return { meta, gltf, bodyMap, bodyNorm, headMap, headNorm, hairMap };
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
const _qA = new THREE.Quaternion();
const _qB = new THREE.Quaternion();
const _qC = new THREE.Quaternion();
const _qId = new THREE.Quaternion();
const _mInv = new THREE.Matrix4();

/**
 * Wraps a cloned Rocketbox SkinnedMesh instance + mounted PBR boxing gloves
 * and exposes `syncFromRig(rig)` to drive all real human bones every frame.
 */
export class SkinnedAvatarInstance {
  constructor(asset, gloveColorHex) {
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

    this.setupMaterials(asset);
    this.indexBonesAndCaptureBindPose();
    this.curlFingersForGloves();
    this.mountBoxingGloves(gloveColorHex);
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

    // Measure native height from lowest toe to top of head (head joint + ~18cm)
    const headPos = this.bindRootPos['Bip01 Head'];
    const toeL = this.bindRootPos['Bip01 L Toe0'];
    const footMinY = toeL ? toeL.y : 0;
    this.nativeHeightM = headPos ? (headPos.y + 0.18 - footMinY) : (this.meta.nativeHeightCm / 100);
    this.nativePelvisY = this.bindRootPos['Bip01 Pelvis']?.y || 0.90;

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
   * Mounts our sculpted PBR leather boxing gloves directly onto Bip01 L Hand & Bip01 R Hand.
   * Note: because modelRoot has scale 0.01 (cm -> m), meshes parented to Bip01 Hand use cm units (×100)!
   */
  mountBoxingGloves(gloveColorHex) {
    const leather = getLeatherTextures();
    const wrapTex = getWrapTexture();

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

    const buildGloveForSide = (sideKey) => {
      const handBone = this.bones[`Bip01 ${sideKey} Hand`];
      const foreBone = this.bones[`Bip01 ${sideKey} Forearm`];
      if (!handBone || !foreBone) return null;

      // Verified in Bip01 local space: +X runs from wrist -> knuckles, -X toward forearm!
      // Left thumb sits at -Z, Right thumb sits at +Z.
      const gloveRoot = new THREE.Group();
      // Convert meter-scale sculpted glove to cm-scale inside Bip01 bone space
      gloveRoot.scale.setScalar(100);
      // Orient our glove (built pointing along -Y) so -Y aligns with Bip01 +X (wrist -> knuckles)
      gloveRoot.rotation.z = Math.PI / 2;

      // Padded wrist cuff (extends back over wrist joint)
      const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.044, 0.105, 18), this.gloveMat);
      cuff.position.y = 0.022;
      cuff.castShadow = true;
      gloveRoot.add(cuff);

      // Velcro strap + gold wrist badge + cotton wrap edge
      const strap = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.053, 0.048, 18), trimMat);
      strap.position.y = 0.024;
      gloveRoot.add(strap);

      const cuffWrap = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.046, 0.026, 16), wrapMat);
      cuffWrap.position.y = 0.064;
      gloveRoot.add(cuffWrap);

      const badge = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.022, 0.012), goldMat);
      badge.position.set(0, 0.024, 0.052);
      gloveRoot.add(badge);

      // Main padded knuckle dome covering fingers completely
      const mainDome = new THREE.Mesh(new THREE.SphereGeometry(0.092, 20, 16), this.gloveMat);
      mainDome.scale.set(0.95, 1.20, 0.96);
      mainDome.position.set(0, -0.088, 0);
      mainDome.castShadow = true;
      gloveRoot.add(mainDome);

      // Darker inner palm pad
      const palm = new THREE.Mesh(new THREE.SphereGeometry(0.068, 14, 12), this.glovePalmMat);
      palm.scale.set(0.70, 0.96, 0.84);
      palm.position.set(0.036, -0.072, 0);
      gloveRoot.add(palm);

      // Sculpted thumb lock (L thumb at -Z, R thumb at +Z)
      const sign = sideKey === 'L' ? -1 : 1;
      const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.028, 0.058, 8, 12), this.gloveMat);
      thumb.position.set(0.024, -0.074, sign * 0.058);
      thumb.rotation.x = sign * -0.32;
      thumb.castShadow = true;
      gloveRoot.add(thumb);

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
   * Helper: sets a bone's orientation in `this.wrapper` local space (exact Checkers `zetQ` pattern).
   */
  setBoneRootQuat(bone, targetRootQ) {
    if (!bone || !bone.parent) return;
    this.wrapper.updateMatrixWorld(true);
    const wrapQInv = this.wrapper.getWorldQuaternion(_qA).invert();
    const parentRootQ = wrapQInv.clone().multiply(bone.parent.getWorldQuaternion(_qB));
    bone.quaternion.copy(parentRootQ.invert().multiply(targetRootQ));
    bone.updateMatrixWorld(true);
  }

  /**
   * Helper: rotates `bone` so the vector from `bone` to `childBone` aligns cleanly with `desiredDirInRoot`!
   * (Same exact world-direction alignment technique as Checkers `draai()`.)
   */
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
   * 2-Bone IK Aiming, Swept-Sphere Guard Blocking, and Glove Depenetration!).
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
    const getRigDir = (objA, objB) => {
      const a = objA.getWorldPosition(new THREE.Vector3()).applyMatrix4(invRigRoot);
      const bPt = objB.getWorldPosition(new THREE.Vector3()).applyMatrix4(invRigRoot);
      // Unscale by wrapper X/Y/Z aspect ratio so angles stay identical on heavy/light classes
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

    // 7. Left & Right Legs (Thigh -> Calf -> Foot)
    for (const side of ['L', 'R']) {
      const hi = rj[`hip${side}`];
      const kn = rj[`knee${side}`];
      const fo = rj[`foot${side}`];
      const bTh = b[`Bip01 ${side} Thigh`];
      const bCa = b[`Bip01 ${side} Calf`];
      const bFo = b[`Bip01 ${side} Foot`];
      const bTo = b[`Bip01 ${side} Toe0`];

      if (hi && kn && fo && bTh && bCa && bFo) {
        const thighDir = getRigDir(hi, kn);
        const shinDir = getRigDir(kn, fo);
        this.aimBoneToDirection(bTh, bCa, thighDir);
        this.aimBoneToDirection(bCa, bFo, shinDir);
        // Orient foot naturally from our procedural foot joint (flat on floor when planted, pointed when kicking!)
        if (bTo) {
          const rigRootQInv = rig.root.getWorldQuaternion(_qA).invert();
          const rigFootRootQ = rigRootQInv.clone().multiply(fo.getWorldQuaternion(_qB));
          const footFwd = new THREE.Vector3(0, 0, 1).applyQuaternion(rigFootRootQ).normalize();
          this.aimBoneToDirection(bFo, bTo, footFwd);
        }
      }
    }

    // 8. Exact Y = 0 Floor Grounding for the real Rocketbox feet!
    this.wrapper.updateMatrixWorld(true);
    let minFootY = Infinity;
    for (const fName of ['Bip01 L Foot', 'Bip01 L Toe0', 'Bip01 R Foot', 'Bip01 R Toe0']) {
      const fb = b[fName];
      if (!fb) continue;
      fb.getWorldPosition(_vA);
      // Toe bone sits ~1.5cm above sole; foot ankle bone sits ~7cm above heel sole
      const soleOffset = fName.includes('Toe') ? 0.015 * hScale : 0.072 * hScale;
      const soleY = _vA.y - soleOffset;
      if (soleY < minFootY) minFootY = soleY;
    }
    if (isFinite(minFootY) && minFootY < 0.25) {
      this.wrapper.position.y += (0.002 - minFootY);
      this.wrapper.updateMatrixWorld(true);
    }
  }
}

export async function createSkinnedAvatar(avatarId, gloveColorHex) {
  const asset = await loadAvatarAsset(avatarId);
  if (!asset) return null;
  return new SkinnedAvatarInstance(asset, gloveColorHex);
}
