import * as THREE from 'three';
import { WEIGHT_CLASSES } from './i18n.js';
import { getLeatherTextures, getFabricTextures, getWrapTexture, getSkinRoughnessMap } from './textures.js';
import { VerletChain, ActiveRagdollBody } from './verlet.js';
import { createSkinnedAvatar, loadGlovesAsset } from './avatar.js';

/**
 * Anatomy v2 Stylized 3D Fighter Rig + Microsoft Rocketbox SkinnedMesh Retargeter (v7):
 * - Supports photorealistic MIT-licensed Rocketbox Sports SkinnedMesh avatars (male & female)
 *   driven live by the exact procedural skeleton (2-bone Arm IK, 2-Point Ball+Heel Foot Grounding
 *   with Anti-Moonwalk Leg IK, swept-sphere glove blocking, pass-through ghost arms, yellow aim spots,
 *   and Verlet Active Ragdoll).
 * - Uses shared CC-BY-4.0 3D sculpted boxing gloves on both realistic avatars and Custom Builder.
 */

const _tmpV1 = new THREE.Vector3();
const _tmpV2 = new THREE.Vector3();
const _tmpV3 = new THREE.Vector3();
const _tmpV4 = new THREE.Vector3();
const _tmpDir = new THREE.Vector3();
const _tmpDown = new THREE.Vector3(0, -1, 0);
const _tmpUp = new THREE.Vector3(0, 1, 0);
const _tmpQ1 = new THREE.Quaternion();
const _tmpQ2 = new THREE.Quaternion();
const _tmpMat = new THREE.Matrix4();

/**
 * Helper to create a smooth anatomical LatheGeometry from [radius, y] profile pairs.
 * Guarantees ascending Y order so Three.js always generates outward-facing front normals!
 */
function buildLatheProfile(profilePairs, radialSegments = 22) {
  const ordered = profilePairs[0][1] > profilePairs[profilePairs.length - 1][1]
    ? [...profilePairs].reverse()
    : profilePairs;
  const pts = ordered.map(([r, y]) => new THREE.Vector2(Math.max(0.0005, r), y));
  const geo = new THREE.LatheGeometry(pts, radialSegments);
  geo.computeVertexNormals();
  return geo;
}

function makeDefaultFootState() {
  return {
    initialized: false,
    ballWorld: new THREE.Vector3(),
    heelWorld: new THREE.Vector3(),
    homeBallWorld: new THREE.Vector3(),
    homeHeelWorld: new THREE.Vector3(),
    homeYaw: 0,
    yaw: 0,
    pitchRad: 0,
    heelGrounded: true,
    ballGrounded: true,
    wasAirborne: false,
    settlingHome: false
  };
}

export class FighterRig {
  constructor(config) {
    this.config = {
      name: 'Fighter',
      avatarId: 'muaythai_m',
      gender: 'male',
      heightCm: 180,
      weightClass: 'welterweight',
      stance: 'orthodox',
      hairStyle: 'short',
      hairColor: '#241811',
      skinTone: '#d9a482',
      gloveColor: '#c92a2a',
      shortsColor: '#8c1d1d',
      ...config
    };

    this.root = new THREE.Group();
    this.joints = {};
    this.markers = {};
    this.footSensors = [];
    this.footContacts = { L: null, R: null };
    this.footState = { L: makeDefaultFootState(), R: makeDefaultFootState() };
    this.aimSpots = {};
    this.metrics = {};
    this.ragdoll = new ActiveRagdollBody();
    this.ponytailChain = null;
    this.ponytailMeshes = [];
    this.ponytailAnchor = null;
    this.ponytailGroup = null;
    this.skinnedAvatar = null;
    this._avatarLoadToken = 0;
    this._gloveLoadToken = 0;
    this.armsOpacity = 1.0;
    this.proceduralArmMats = [];
    this.proceduralArmMeshes = [];

    this.build();
  }

  getWeightSpec() {
    return WEIGHT_CLASSES.find((w) => w.id === this.config.weightClass) || WEIGHT_CLASSES[3];
  }

  resetFootLocks() {
    this.footState.L = makeDefaultFootState();
    this.footState.R = makeDefaultFootState();
  }

  setArmsOpacity(alpha) {
    const a = THREE.MathUtils.clamp(alpha, 0.05, 1.0);
    this.armsOpacity = a;
    const isTrans = a < 0.99;

    for (const m of this.proceduralArmMats) {
      if (!m) continue;
      m.transparent = isTrans;
      m.opacity = a;
      m.depthWrite = !isTrans;
      m.needsUpdate = true;
    }
    for (const mesh of this.proceduralArmMeshes) {
      if (mesh) mesh.castShadow = !isTrans;
    }

    if (this.skinnedAvatar) {
      this.skinnedAvatar.setArmsOpacity(a);
    }
  }

  updateConfig(partial) {
    const prevAvatar = this.config.avatarId;
    this.config = { ...this.config, ...partial };

    // Fast path: if only gloveColor or shortsColor changed on an already-loaded realistic avatar, recolor instantly!
    const keys = Object.keys(partial);
    if (this.skinnedAvatar && keys.length === 1) {
      if (keys[0] === 'gloveColor') {
        this.skinnedAvatar.setGloveColor(partial.gloveColor);
        return;
      }
      if (keys[0] === 'shortsColor') {
        this.skinnedAvatar.setShortsColor(partial.shortsColor);
        return;
      }
    }

    this.build(prevAvatar === this.config.avatarId && this.skinnedAvatar ? this.skinnedAvatar : null);
    this.resetFootLocks();
  }

  clearRoot(keepAvatar = null) {
    while (this.root.children.length > 0) {
      this.root.remove(this.root.children[0]);
    }
    this.joints = {};
    this.markers = {};
    this.footSensors = [];
    this.footContacts = { L: null, R: null };
    this.aimSpots = {};
    this.ponytailChain = null;
    this.ponytailMeshes = [];
    this.ponytailAnchor = null;
    this.ponytailGroup = null;
    this.proceduralArmMats = [];
    this.proceduralArmMeshes = [];
    this.skinnedAvatar = keepAvatar;
    this.ragdoll.reset();
    this.resetFootLocks();
  }

  /**
   * Hides or shows all procedural body/glove meshes while keeping yellow aim-spot discs visible!
   */
  setProceduralMeshesVisible(visible) {
    const aimSet = new Set();
    for (const spot of Object.values(this.aimSpots)) {
      spot.group.traverse((o) => aimSet.add(o));
    }
    if (this.joints.pelvis) {
      this.joints.pelvis.traverse((obj) => {
        if (obj.isMesh && !aimSet.has(obj)) {
          obj.visible = visible;
        }
      });
    }
    if (this.ponytailGroup) {
      this.ponytailGroup.visible = visible;
    }
  }

  async loadAvatarMesh(avatarId) {
    const token = ++this._avatarLoadToken;
    if (!avatarId || avatarId === 'procedural') {
      if (this.skinnedAvatar && this.skinnedAvatar.wrapper.parent) {
        this.skinnedAvatar.wrapper.parent.remove(this.skinnedAvatar.wrapper);
      }
      this.skinnedAvatar = null;
      this.setProceduralMeshesVisible(true);
      this.setArmsOpacity(this.armsOpacity);
      return;
    }

    try {
      const inst = await createSkinnedAvatar(avatarId, this.config.gloveColor, this.config.shortsColor, this.armsOpacity);
      if (token !== this._avatarLoadToken || !inst) return;

      if (this.skinnedAvatar && this.skinnedAvatar.wrapper.parent) {
        this.skinnedAvatar.wrapper.parent.remove(this.skinnedAvatar.wrapper);
      }
      this.skinnedAvatar = inst;
      this.root.add(inst.wrapper);
      this.setProceduralMeshesVisible(false);
      inst.setArmsOpacity(this.armsOpacity);
      inst.syncFromRig(this);
    } catch (err) {
      console.warn('Could not load SkinnedMesh avatar, using procedural fallback:', err);
      this.setProceduralMeshesVisible(true);
    }
  }

  syncSkinnedAvatar() {
    if (this.skinnedAvatar) {
      this.skinnedAvatar.syncFromRig(this);
      this.syncAimSpotsToSkinnedAvatar();
    }
  }

  /**
   * Aligns any visible yellow aim-spot disc directly onto the live Rocketbox Bip01 bone surface
   * (especially outer thigh / buitenkant bovenbeen and right/left jaw), so MoCap & paired combos
   * never have floating or inward-offset target discs!
   */
  syncAimSpotsToSkinnedAvatar() {
    const b = this.skinnedAvatar?.bones;
    if (!b || !this.aimSpots) return;
    this.root.updateMatrixWorld(true);
    const rootQ = this.root.getWorldQuaternion(_tmpQ1);

    const placeSpotWorld = (key, worldPos, worldNormal) => {
      const spot = this.aimSpots[key];
      if (!spot || !spot.group.visible || !spot.group.parent) return;
      const parent = spot.group.parent;
      parent.updateMatrixWorld(true);
      const localPos = parent.worldToLocal(_tmpV3.copy(worldPos));
      spot.group.position.copy(localPos);

      const parentQInv = parent.getWorldQuaternion(_tmpQ2).invert();
      const localNorm = _tmpV4.copy(worldNormal).normalize().applyQuaternion(parentQInv).normalize();
      spot.group.quaternion.setFromUnitVectors(spot.normalDir, localNorm);
    };

    // 1. Lead/Left Thigh OUTSIDE (buitenkant bovenbeen = +X local outward + slight +Z front)
    if (this.aimSpots.thighL?.group.visible && b['Bip01 L Thigh'] && b['Bip01 L Calf']) {
      b['Bip01 L Thigh'].getWorldPosition(_tmpV1);
      b['Bip01 L Calf'].getWorldPosition(_tmpV2);
      const mid = _tmpV1.lerp(_tmpV2, 0.56);
      const outDir = _tmpDir.set(0.94, 0.0, 0.34).normalize().applyQuaternion(rootQ);
      placeSpotWorld('thighL', mid.addScaledVector(outDir, 0.088), outDir);
    }

    // 2. Rear/Right Thigh OUTSIDE (buitenkant rechter bovenbeen = -X local outward + slight +Z front)
    if (this.aimSpots.thighR?.group.visible && b['Bip01 R Thigh'] && b['Bip01 R Calf']) {
      b['Bip01 R Thigh'].getWorldPosition(_tmpV1);
      b['Bip01 R Calf'].getWorldPosition(_tmpV2);
      const mid = _tmpV1.lerp(_tmpV2, 0.56);
      const outDir = _tmpDir.set(-0.94, 0.0, 0.34).normalize().applyQuaternion(rootQ);
      placeSpotWorld('thighR', mid.addScaledVector(outDir, 0.088), outDir);
    }

    // 3. Head / Jaw aim spots locked cleanly to live Bip01 Head face center (+8cm above neck base)
    if (b['Bip01 Head']) {
      b['Bip01 Head'].getWorldPosition(_tmpV1);
      _tmpV1.y += 0.08;
      if (this.aimSpots.head?.group.visible) {
        const fwd = _tmpDir.set(0, 0, 1).applyQuaternion(rootQ);
        placeSpotWorld('head', _tmpV2.copy(_tmpV1).addScaledVector(fwd, 0.095), fwd);
      }
      if (this.aimSpots.jawRight?.group.visible) {
        const jawR = _tmpDir.set(-0.90, 0, 0.42).normalize().applyQuaternion(rootQ);
        placeSpotWorld('jawRight', _tmpV2.copy(_tmpV1).addScaledVector(jawR, 0.092), jawR);
      }
      if (this.aimSpots.jawLeft?.group.visible) {
        const jawL = _tmpDir.set(0.90, 0, 0.42).normalize().applyQuaternion(rootQ);
        placeSpotWorld('jawLeft', _tmpV2.copy(_tmpV1).addScaledVector(jawL, 0.092), jawL);
      }
    }
  }

  build(reusedAvatar = null) {
    this.clearRoot(reusedAvatar);

    const cfg = this.config;
    const wSpec = this.getWeightSpec();
    const isFemale = cfg.gender === 'female';

    const hScale = cfg.heightCm / 180;
    const torsoW = wSpec.widthScale * (isFemale ? 0.87 : 1.05);
    const hipW = wSpec.widthScale * (isFemale ? 1.04 : 0.94);
    const torsoD = wSpec.depthScale * (isFemale ? 0.90 : 1.02);
    const limbR = wSpec.limbScale * (isFemale ? 0.88 : 1.0);

    // Segment lengths scaled cleanly by height
    const footH = 0.078 * hScale;
    const shinLen = 0.43 * hScale;
    const thighLen = 0.45 * hScale;
    const pelvisY = footH + shinLen + thighLen;
    const torsoLen = 0.485 * hScale;
    const neckLen = 0.082 * hScale;
    const headR = 0.105 * (0.65 + 0.35 * hScale);
    const upperArmLen = 0.29 * hScale;
    const forearmLen = 0.26 * hScale;
    const shoulderX = 0.195 * torsoW * (0.75 + 0.25 * hScale);
    const hipX = 0.104 * hipW * (0.78 + 0.22 * hScale);

    this.metrics = {
      heightM: cfg.heightCm / 100,
      massKg: wSpec.massKg,
      speedMul: wSpec.speedMul,
      torsoW,
      limbR,
      headR,
      upperArmLen,
      forearmLen,
      thighLen,
      shinLen,
      pelvisY,
      shoulderY: pelvisY + torsoLen,
      chinY: pelvisY + torsoLen + neckLen + headR * 0.5,
      liverY: pelvisY + torsoLen * 0.38,
      thighY: footH + shinLen + thighLen * 0.55,
      reachM: upperArmLen + forearmLen + 0.165
    };

    // --- PBR Materials (Arena HDRI responsive!) ---
    const leather = getLeatherTextures();
    const fabric = getFabricTextures();
    const wrapTex = getWrapTexture();
    const skinRough = getSkinRoughnessMap();

    const skinMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(cfg.skinTone),
      roughness: 0.56,
      roughnessMap: skinRough,
      metalness: 0.04,
      envMapIntensity: 0.65
    });

    const hairMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(cfg.hairColor),
      roughness: 0.62,
      metalness: 0.08,
      envMapIntensity: 0.55
    });

    const gloveMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(cfg.gloveColor),
      roughness: 0.36,
      roughnessMap: leather.roughnessMap,
      bumpMap: leather.bumpMap,
      bumpScale: 0.005,
      metalness: 0.12,
      envMapIntensity: 1.15
    });

    const glovePalmMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(cfg.gloveColor).multiplyScalar(0.76),
      roughness: 0.46,
      bumpMap: leather.bumpMap,
      bumpScale: 0.004,
      metalness: 0.08,
      envMapIntensity: 0.9
    });

    const gloveTrimMat = new THREE.MeshStandardMaterial({
      color: 0xf0f2f6,
      roughness: 0.42,
      bumpMap: leather.bumpMap,
      bumpScale: 0.003,
      metalness: 0.08,
      envMapIntensity: 0.95
    });

    const shortsMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(cfg.shortsColor),
      roughness: 0.52,
      bumpMap: fabric.bumpMap,
      bumpScale: 0.0035,
      metalness: 0.08,
      envMapIntensity: 0.85
    });

    const shortsStripeMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(cfg.gloveColor),
      roughness: 0.44,
      bumpMap: fabric.bumpMap,
      bumpScale: 0.0025,
      metalness: 0.10,
      envMapIntensity: 0.95
    });

    const goldPatchMat = new THREE.MeshStandardMaterial({
      color: 0xe5a238,
      roughness: 0.34,
      metalness: 0.45,
      envMapIntensity: 1.1
    });

    const wrapMat = new THREE.MeshStandardMaterial({
      map: wrapTex,
      color: 0xf4f6f9,
      roughness: 0.78,
      metalness: 0.02
    });

    const darkMat = new THREE.MeshStandardMaterial({
      color: 0x161920,
      roughness: 0.55,
      metalness: 0.1
    });

    // --- Pelvis / Athletic Muay Thai Shorts Core ---
    const pelvis = new THREE.Group();
    pelvis.position.set(0, pelvisY, 0);
    this.root.add(pelvis);
    this.joints.pelvis = pelvis;

    const pelvisGeo = buildLatheProfile([
      [0.08 * hipW, -0.115 * hScale],
      [0.156 * hipW, -0.095 * hScale],
      [0.162 * hipW, -0.025 * hScale],
      [0.152 * hipW, 0.040 * hScale],
      [0.144 * hipW, 0.082 * hScale],
      [0.110 * hipW, 0.092 * hScale]
    ], 24);
    const pelvisMesh = new THREE.Mesh(pelvisGeo, shortsMat);
    pelvisMesh.scale.set(1.10, 1, 0.78 * torsoD / torsoW);
    pelvisMesh.castShadow = true;
    pelvis.add(pelvisMesh);

    // Multi-ribbed Muay Thai elastic waistband + front woven patch
    const waistband = new THREE.Mesh(
      new THREE.CylinderGeometry(0.146 * hipW, 0.149 * hipW, 0.056 * hScale, 24),
      shortsStripeMat
    );
    waistband.scale.set(1.11, 1, 0.80 * torsoD / torsoW);
    waistband.position.y = 0.062 * hScale;
    pelvis.add(waistband);

    const frontPatch = new THREE.Mesh(
      new THREE.BoxGeometry(0.075 * hipW, 0.036 * hScale, 0.014),
      goldPatchMat
    );
    frontPatch.position.set(0, 0.062 * hScale, 0.120 * torsoD);
    pelvis.add(frontPatch);

    // --- Spine / Sculpted Athletic Torso (LatheGeometry) ---
    const spine = new THREE.Group();
    spine.position.set(0, 0.072 * hScale, 0);
    pelvis.add(spine);
    this.joints.spine = spine;

    const waistR = isFemale ? 0.110 * hipW : 0.126 * torsoW;
    const ribR = isFemale ? 0.132 * torsoW : 0.148 * torsoW;
    const chestR = isFemale ? 0.148 * torsoW : 0.172 * torsoW;
    const topR = isFemale ? 0.124 * torsoW : 0.148 * torsoW;

    const torsoGeo = buildLatheProfile([
      [0.128 * hipW, 0.00],
      [waistR, torsoLen * 0.16],       // athletic waist taper
      [waistR * 1.03, torsoLen * 0.30], // obliques
      [ribR, torsoLen * 0.48],          // lower lats / ribs
      [chestR, torsoLen * 0.70],        // broad chest / lats peak
      [chestR * 0.98, torsoLen * 0.82], // upper pectorals / collar
      [topR * 0.72, torsoLen * 0.92],   // sloped trapezius
      [0.055 * limbR, torsoLen * 0.98]  // smooth neck base merge
    ], 26);

    const torsoMesh = new THREE.Mesh(torsoGeo, skinMat);
    torsoMesh.scale.set(1.14, 1, 0.72 * torsoD / torsoW);
    torsoMesh.castShadow = true;
    spine.add(torsoMesh);

    // Smooth shoulder girdle & trapezius bridge (eliminates detached-shoulder look)
    const shoulderGirdle = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.076 * torsoW, shoulderX * 1.46, 10, 18),
      skinMat
    );
    shoulderGirdle.rotation.z = Math.PI / 2;
    shoulderGirdle.scale.set(1, 0.92, 0.84 * torsoD / torsoW);
    shoulderGirdle.position.set(0, torsoLen * 0.81, 0.004);
    shoulderGirdle.castShadow = true;
    spine.add(shoulderGirdle);

    if (isFemale) {
      // Sleek athletic sports top following the exact sculpted rib/chest profile
      const topGeo = buildLatheProfile([
        [ribR * 1.01, torsoLen * 0.41],
        [chestR * 1.04, torsoLen * 0.62],
        [chestR * 1.01, torsoLen * 0.76],
        [topR * 0.90, torsoLen * 0.84]
      ], 24);
      const topMesh = new THREE.Mesh(topGeo, shortsMat);
      topMesh.scale.set(1.15, 1, 0.76 * torsoD / torsoW);
      topMesh.castShadow = true;
      spine.add(topMesh);

      // Subtle anatomical bust contour blended cleanly into sports top
      [-0.062 * torsoW, 0.062 * torsoW].forEach((bx) => {
        const contour = new THREE.Mesh(new THREE.SphereGeometry(0.060 * torsoW, 14, 12), shortsMat);
        contour.scale.set(1.02, 0.88, 0.64);
        contour.position.set(bx, torsoLen * 0.62, 0.076 * torsoD);
        spine.add(contour);
      });

      // Elastic sports-top underband + shoulder straps
      const topBand = new THREE.Mesh(
        new THREE.CylinderGeometry(ribR * 1.02, ribR * 1.02, 0.032 * hScale, 24),
        shortsStripeMat
      );
      topBand.scale.set(1.15, 1, 0.76 * torsoD / torsoW);
      topBand.position.y = torsoLen * 0.415;
      spine.add(topBand);

      [-0.088 * torsoW, 0.088 * torsoW].forEach((sx) => {
        const strap = new THREE.Mesh(new THREE.BoxGeometry(0.024, torsoLen * 0.24, 0.14 * torsoD), shortsMat);
        strap.position.set(sx, torsoLen * 0.80, 0.0);
        spine.add(strap);
      });
    } else {
      // Subtle sculpted pectoral & abdominal shadow planes for athletic male torso
      [-0.072 * torsoW, 0.072 * torsoW].forEach((px) => {
        const pec = new THREE.Mesh(new THREE.SphereGeometry(0.062 * torsoW, 14, 12), skinMat);
        pec.scale.set(1.14, 0.68, 0.28);
        pec.position.set(px, torsoLen * 0.69, 0.086 * torsoD);
        spine.add(pec);
      });
    }

    // Anatomical Target Markers + Glowing Yellow Aim Spots
    const liverMarker = new THREE.Object3D();
    liverMarker.position.set(-0.122 * torsoW, torsoLen * 0.30, 0.108 * torsoD);
    spine.add(liverMarker);
    this.markers.liver = liverMarker;
    this.attachAimSpot('liver', liverMarker, 0.095, new THREE.Vector3(-0.72, 0, 0.70).normalize());

    const solarMarker = new THREE.Object3D();
    solarMarker.position.set(0, torsoLen * 0.38, 0.125 * torsoD);
    spine.add(solarMarker);
    this.markers.body = solarMarker;
    this.attachAimSpot('body', solarMarker, 0.10, new THREE.Vector3(0, 0, 1));

    // --- Neck & Sculpted Head ---
    const neck = new THREE.Group();
    neck.position.set(0, torsoLen * 0.90, 0.01);
    spine.add(neck);
    this.joints.neck = neck;

    const neckGeo = buildLatheProfile([
      [0.064 * limbR, -0.01],
      [0.052 * limbR, neckLen * 0.45],
      [0.050 * limbR, neckLen * 1.05]
    ], 16);
    const neckMesh = new THREE.Mesh(neckGeo, skinMat);
    neckMesh.castShadow = true;
    neck.add(neckMesh);

    const headGroup = new THREE.Group();
    headGroup.position.set(0, neckLen * 1.02, 0.015);
    neck.add(headGroup);
    this.joints.head = headGroup;

    // Sculpted head profile (chin -> jaw -> cheeks -> cranium)
    const headGeo = buildLatheProfile([
      [0.001, headR * 0.04],
      [headR * 0.42, headR * 0.16],  // chin
      [headR * 0.68, headR * 0.38],  // jawline
      [headR * 0.85, headR * 0.72],  // cheekbones
      [headR * 0.92, headR * 1.08],  // temples / forehead
      [headR * 0.84, headR * 1.48],  // upper skull
      [headR * 0.46, headR * 1.76],  // crown
      [0.001, headR * 1.84]
    ], 24);
    const headMesh = new THREE.Mesh(headGeo, skinMat);
    headMesh.scale.set(0.90, 1.0, 1.02);
    headMesh.castShadow = true;
    headGroup.add(headMesh);

    // Sculpted nose bridge
    const nose = new THREE.Mesh(new THREE.ConeGeometry(headR * 0.14, headR * 0.34, 10), skinMat);
    nose.rotation.x = Math.PI * 0.40;
    nose.position.set(0, headR * 0.74, headR * 0.93);
    headGroup.add(nose);

    // Subtle mouth / lip shadow line
    const mouth = new THREE.Mesh(
      new THREE.CapsuleGeometry(headR * 0.032, headR * 0.22, 4, 8),
      new THREE.MeshStandardMaterial({ color: new THREE.Color(cfg.skinTone).multiplyScalar(0.68), roughness: 0.6 })
    );
    mouth.rotation.z = Math.PI / 2;
    mouth.position.set(0, headR * 0.42, headR * 0.76);
    headGroup.add(mouth);

    // Expressive eyes with white sclera, dark iris, and brow ridge
    const scleraMat = new THREE.MeshStandardMaterial({ color: 0xf4f5f8, roughness: 0.2 });
    const irisMat = new THREE.MeshStandardMaterial({ color: 0x161a24, roughness: 0.12, metalness: 0.15 });
    [-1, 1].forEach((side) => {
      const sclera = new THREE.Mesh(new THREE.SphereGeometry(headR * 0.095, 10, 8), scleraMat);
      sclera.scale.set(1.1, 0.75, 0.65);
      sclera.position.set(side * headR * 0.30, headR * 0.90, headR * 0.82);
      headGroup.add(sclera);

      const iris = new THREE.Mesh(new THREE.SphereGeometry(headR * 0.056, 10, 8), irisMat);
      iris.position.set(side * headR * 0.30, headR * 0.90, headR * 0.865);
      headGroup.add(iris);

      const brow = new THREE.Mesh(new THREE.BoxGeometry(headR * 0.29, headR * 0.058, headR * 0.08), hairMat);
      brow.position.set(side * headR * 0.30, headR * 1.04, headR * 0.85);
      brow.rotation.z = side * -0.15;
      headGroup.add(brow);

      const ear = new THREE.Mesh(new THREE.SphereGeometry(headR * 0.15, 10, 8), skinMat);
      ear.scale.set(0.40, 1.12, 0.72);
      ear.position.set(side * headR * 0.84, headR * 0.80, -headR * 0.04);
      headGroup.add(ear);
    });

    this.buildHair(headGroup, cfg.hairStyle, headR, hairMat);

    const headCenter = new THREE.Object3D();
    headCenter.position.set(0, headR * 0.84, 0.02);
    headGroup.add(headCenter);
    this.markers.headCenter = headCenter;

    const headMarker = new THREE.Object3D();
    headMarker.position.set(0, headR * 0.68, headR * 1.02);
    headGroup.add(headMarker);
    this.markers.head = headMarker;
    this.attachAimSpot('head', headMarker, 0.082, new THREE.Vector3(0, 0, 1));

    const jawRightMarker = new THREE.Object3D();
    jawRightMarker.position.set(-headR * 0.86, headR * 0.64, headR * 0.34);
    headGroup.add(jawRightMarker);
    this.markers.jawRight = jawRightMarker;
    this.attachAimSpot('jawRight', jawRightMarker, 0.078, new THREE.Vector3(-0.92, 0, 0.38).normalize());

    const jawLeftMarker = new THREE.Object3D();
    jawLeftMarker.position.set(headR * 0.86, headR * 0.64, headR * 0.34);
    headGroup.add(jawLeftMarker);
    this.markers.jawLeft = jawLeftMarker;
    this.attachAimSpot('jawLeft', jawLeftMarker, 0.078, new THREE.Vector3(0.92, 0, 0.38).normalize());

    // --- Sculpted Arms & Pro 3D Boxing Gloves (separate arm materials for clean 80% transparency!) ---
    const armSkinMat = skinMat.clone();
    const armWrapMat = wrapMat.clone();
    const armGoldMat = goldPatchMat.clone();
    this.proceduralArmMats.push(armSkinMat, gloveMat, glovePalmMat, gloveTrimMat, armWrapMat, armGoldMat);

    this.buildArm(spine, 'L', 1, shoulderX, torsoLen * 0.82, upperArmLen, forearmLen, limbR, armSkinMat, gloveMat, glovePalmMat, gloveTrimMat, armWrapMat, armGoldMat);
    this.buildArm(spine, 'R', -1, shoulderX, torsoLen * 0.82, upperArmLen, forearmLen, limbR, armSkinMat, gloveMat, glovePalmMat, gloveTrimMat, armWrapMat, armGoldMat);
    this.upgradeProceduralGlovesTo3D(cfg.gloveColor);

    // --- Sculpted Legs & Kickboxing Shorts/Wraps ---
    this.buildLeg(pelvis, 'L', 1, hipX, thighLen, shinLen, footH, limbR, skinMat, shortsMat, shortsStripeMat, wrapMat, darkMat);
    this.buildLeg(pelvis, 'R', -1, hipX, thighLen, shinLen, footH, limbR, skinMat, shortsMat, shortsStripeMat, wrapMat, darkMat);

    this.setArmsOpacity(this.armsOpacity);

    // --- Attach or load realistic Microsoft Rocketbox SkinnedMesh avatar (v7) ---
    if (reusedAvatar) {
      this.skinnedAvatar = reusedAvatar;
      this.root.add(reusedAvatar.wrapper);
      this.setProceduralMeshesVisible(false);
      reusedAvatar.setGloveColor(cfg.gloveColor);
      reusedAvatar.setShortsColor(cfg.shortsColor);
      reusedAvatar.setArmsOpacity(this.armsOpacity);
    } else if (cfg.avatarId && cfg.avatarId !== 'procedural') {
      this.loadAvatarMesh(cfg.avatarId);
    }
  }

  /**
   * Asynchronously upgrades Custom Builder's procedural gloves to the shared CC-BY-4.0 3D boxing glove GLB!
   */
  async upgradeProceduralGlovesTo3D(gloveColorHex) {
    const token = ++this._gloveLoadToken;
    const asset = await loadGlovesAsset();
    if (!asset || !asset.geoL || !asset.geoR || token !== this._gloveLoadToken) return;

    const leather = getLeatherTextures();
    const mat3D = new THREE.MeshStandardMaterial({
      map: asset.baseMap,
      color: new THREE.Color(gloveColorHex),
      roughness: 0.34,
      roughnessMap: leather.roughnessMap,
      bumpMap: leather.bumpMap,
      bumpScale: 0.0035,
      metalness: 0.10,
      envMapIntensity: 1.15,
      side: THREE.DoubleSide
    });
    this.proceduralArmMats.push(mat3D);

    // Right-handed basis aligning GloveL/GloveR (+X knuckles, +Y palm, -Z/+Z thumb)
    // to Custom Builder gloveGroup (-Y knuckles, -Z palm, -X/+X thumb)!
    const rotBasis = new THREE.Matrix4().makeBasis(
      new THREE.Vector3(0, -1, 0),
      new THREE.Vector3(0, 0, -1),
      new THREE.Vector3(1, 0, 0)
    );
    const rotQ = new THREE.Quaternion().setFromRotationMatrix(rotBasis);
    const showProcedural = !this.skinnedAvatar;

    for (const sideKey of ['L', 'R']) {
      const gloveGroup = this.joints[`glove${sideKey}`];
      if (!gloveGroup) continue;
      // Hide fallback procedural primitive glove parts (keep wrist wrap & markers!)
      gloveGroup.children.forEach((ch) => {
        if (ch.isMesh && ch.userData.isFallbackGlovePart) {
          ch.visible = false;
        }
      });

      const mesh = new THREE.Mesh(sideKey === 'L' ? asset.geoL : asset.geoR, mat3D);
      mesh.quaternion.copy(rotQ);
      mesh.scale.setScalar(this.config.gender === 'female' ? 0.92 : 1.0);
      mesh.castShadow = this.armsOpacity >= 0.99;
      mesh.receiveShadow = true;
      mesh.visible = showProcedural;
      gloveGroup.add(mesh);
      this.proceduralArmMeshes.push(mesh);
    }

    this.setArmsOpacity(this.armsOpacity);
  }

  attachAimSpot(key, parentMarker, radius, normalDir) {
    const group = new THREE.Group();
    group.visible = false;

    const spotTex = getAimSpotTexture();
    const glowMat = new THREE.MeshBasicMaterial({
      map: spotTex,
      color: 0xffe63b,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
      depthWrite: false
    });

    const disc = new THREE.Mesh(new THREE.CircleGeometry(radius * 1.25, 24), glowMat);
    disc.position.copy(normalDir).multiplyScalar(0.018);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), normalDir);
    disc.quaternion.copy(q);
    group.add(disc);

    const auraMat = new THREE.MeshBasicMaterial({
      color: 0xffe126,
      transparent: true,
      opacity: 0.36,
      depthWrite: false
    });
    const aura = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.78, 14, 12), auraMat);
    aura.position.copy(normalDir).multiplyScalar(0.008);
    group.add(aura);

    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xfff275,
      transparent: true,
      opacity: 0.95,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(radius * 0.76, radius * 0.96, 24), ringMat);
    ring.position.copy(normalDir).multiplyScalar(0.022);
    ring.quaternion.copy(q);
    group.add(ring);

    parentMarker.add(group);
    this.aimSpots[key] = { group, glowMat, auraMat, ringMat, disc, ring, normalDir: normalDir.clone() };
  }

  setActiveAimSpot(logicalTarget, pulseT = 0, impactFlash = 0) {
    const mirror = this.config.stance === 'southpaw';
    const lead = mirror ? 'R' : 'L';
    const rear = mirror ? 'L' : 'R';

    const keyMap = {
      head: 'head',
      jawRight: mirror ? 'jawLeft' : 'jawRight',
      jawLeft: mirror ? 'jawRight' : 'jawLeft',
      liver: 'liver',
      body: 'body',
      leadThigh: `thigh${lead}`,
      rearThigh: `thigh${rear}`
    };
    const activeKey = logicalTarget ? (keyMap[logicalTarget] || logicalTarget) : null;

    for (const [k, spot] of Object.entries(this.aimSpots)) {
      const show = k === activeKey;
      spot.group.visible = show;
      if (show) {
        const pulse = 1.0 + Math.sin(pulseT * 10) * 0.12 + impactFlash * 0.35;
        spot.group.scale.setScalar(pulse);
        const flashColor = impactFlash > 0.25 ? 0xffffff : 0xffe63b;
        spot.glowMat.color.setHex(flashColor);
        spot.glowMat.opacity = Math.min(1, 0.85 + impactFlash * 0.15);
        spot.auraMat.opacity = Math.min(0.7, 0.34 + Math.sin(pulseT * 10) * 0.08 + impactFlash * 0.35);
      }
    }
  }

  buildHair(headGroup, style, headR, hairMat) {
    if (style === 'bald') return;

    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(headR * 1.04, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.54),
      hairMat
    );
    cap.scale.set(0.90, 0.96, 1.02);
    cap.position.set(0, headR * 0.96, -headR * 0.06);
    cap.rotation.x = -0.26;
    cap.castShadow = true;
    headGroup.add(cap);

    if (style === 'short') {
      const topVol = new THREE.Mesh(new THREE.CapsuleGeometry(headR * 0.42, headR * 0.46, 8, 12), hairMat);
      topVol.rotation.x = Math.PI / 2 - 0.14;
      topVol.scale.set(1.45, 1.0, 0.58);
      topVol.position.set(0, headR * 1.72, headR * 0.02);
      headGroup.add(topVol);
    } else if (style === 'spiky') {
      for (let i = -2; i <= 2; i++) {
        const spike = new THREE.Mesh(new THREE.ConeGeometry(headR * 0.22, headR * 0.60, 7), hairMat);
        spike.position.set(i * headR * 0.22, headR * 1.90, (Math.abs(i) % 2) * headR * 0.20);
        spike.rotation.z = -i * 0.14;
        spike.rotation.x = 0.12;
        headGroup.add(spike);
      }
    } else if (style === 'ponytail') {
      const tie = new THREE.Mesh(
        new THREE.TorusGeometry(headR * 0.22, headR * 0.055, 8, 14),
        new THREE.MeshStandardMaterial({ color: 0x161920, roughness: 0.5 })
      );
      tie.position.set(0, headR * 1.18, -headR * 1.02);
      tie.rotation.x = 0.4;
      headGroup.add(tie);

      // Anchor point on back of skull for the 5-point Verlet ponytail ("dots connected by strings")
      const anchor = new THREE.Object3D();
      anchor.position.set(0, headR * 1.18, -headR * 1.05);
      headGroup.add(anchor);
      this.ponytailAnchor = anchor;

      const segLen = headR * 0.56;
      this.ponytailChain = new VerletChain(5, segLen, { gravity: -11.5, damping: 0.93, iterations: 6 });

      // Container attached to fighter root so segments orient freely in world/root space
      this.ponytailGroup = new THREE.Group();
      this.root.add(this.ponytailGroup);
      this.ponytailMeshes = [];

      const radii = [
        [headR * 0.24, headR * 0.30],
        [headR * 0.29, headR * 0.26],
        [headR * 0.25, headR * 0.17],
        [headR * 0.16, headR * 0.03]
      ];
      for (let i = 0; i < 4; i++) {
        const [rTop, rBot] = radii[i];
        const segGeo = new THREE.CylinderGeometry(rTop, rBot, segLen * 1.14, 12);
        const segMesh = new THREE.Mesh(segGeo, hairMat);
        segMesh.castShadow = true;
        this.ponytailGroup.add(segMesh);
        this.ponytailMeshes.push(segMesh);
      }
    } else if (style === 'bun') {
      const bun = new THREE.Mesh(new THREE.SphereGeometry(headR * 0.42, 16, 12), hairMat);
      bun.position.set(0, headR * 1.74, -headR * 0.70);
      bun.castShadow = true;
      headGroup.add(bun);
    }
  }

  buildArm(spine, sideKey, sign, shoulderX, shoulderY, upperLen, foreLen, limbR, skinMat, gloveMat, glovePalmMat, gloveTrimMat, wrapMat, goldPatchMat) {
    const shoulder = new THREE.Group();
    shoulder.position.set(sign * shoulderX, shoulderY, 0);
    spine.add(shoulder);
    this.joints[`shoulder${sideKey}`] = shoulder;

    // Seamless anatomical deltoid -> bicep/tricep -> elbow profile (LatheGeometry)
    const upperGeo = buildLatheProfile([
      [0.002, 0.056 * limbR],
      [0.064 * limbR, 0.015 * limbR],         // rounded deltoid cap
      [0.060 * limbR, -upperLen * 0.16],      // lower deltoid
      [0.052 * limbR, -upperLen * 0.46],      // bicep / tricep peak
      [0.044 * limbR, -upperLen * 0.78],      // taper toward elbow
      [0.040 * limbR, -upperLen * 0.98],      // elbow joint
      [0.025 * limbR, -upperLen - 0.022]
    ], 18);
    const upperArm = new THREE.Mesh(upperGeo, skinMat);
    upperArm.castShadow = true;
    shoulder.add(upperArm);
    this.proceduralArmMeshes.push(upperArm);

    const elbow = new THREE.Group();
    elbow.position.set(0, -upperLen, 0);
    shoulder.add(elbow);
    this.joints[`elbow${sideKey}`] = elbow;

    // Seamless spherical elbow cap so bent elbows never show a step seam
    const elbowCap = new THREE.Mesh(new THREE.SphereGeometry(0.043 * limbR, 14, 12), skinMat);
    elbow.add(elbowCap);
    this.proceduralArmMeshes.push(elbowCap);

    // Smooth tapered muscular forearm (brachioradialis bulge -> slender wrist)
    const foreGeo = buildLatheProfile([
      [0.028 * limbR, 0.024],
      [0.043 * limbR, -foreLen * 0.06],       // elbow overlap cap
      [0.045 * limbR, -foreLen * 0.25],       // forearm muscle peak
      [0.036 * limbR, -foreLen * 0.62],       // mid forearm taper
      [0.030 * limbR, -foreLen * 0.95],       // wrist
      [0.026 * limbR, -foreLen - 0.01]
    ], 18);
    const forearm = new THREE.Mesh(foreGeo, skinMat);
    forearm.castShadow = true;
    elbow.add(forearm);
    this.proceduralArmMeshes.push(forearm);

    // --- Pro Sculpted Leather Boxing Glove ---
    const gloveGroup = new THREE.Group();
    gloveGroup.position.set(0, -foreLen, 0);
    elbow.add(gloveGroup);
    this.joints[`glove${sideKey}`] = gloveGroup;

    // Padded leather wrist cuff (fallback until shared 3D GLB glove attaches)
    const cuffGeo = buildLatheProfile([
      [0.044, 0.055],
      [0.050, 0.038],
      [0.053, -0.025],
      [0.056, -0.045]
    ], 18);
    const cuff = new THREE.Mesh(cuffGeo, gloveMat);
    cuff.castShadow = true;
    cuff.userData.isFallbackGlovePart = true;
    gloveGroup.add(cuff);

    // Wide Velcro wrist strap + embossed label patch
    const strap = new THREE.Mesh(new THREE.CylinderGeometry(0.0545, 0.0525, 0.048, 18), gloveTrimMat);
    strap.position.y = 0.014;
    strap.userData.isFallbackGlovePart = true;
    gloveGroup.add(strap);

    const cuffWrap = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.046, 0.024, 16), wrapMat);
    cuffWrap.position.y = 0.052;
    gloveGroup.add(cuffWrap);

    const wristBadge = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.024, 0.012), goldPatchMat);
    wristBadge.position.set(0, 0.014, 0.050);
    wristBadge.userData.isFallbackGlovePart = true;
    gloveGroup.add(wristBadge);

    // Anatomically curved padded knuckle dome
    const gloveMain = new THREE.Mesh(new THREE.SphereGeometry(0.088, 20, 16), gloveMat);
    gloveMain.scale.set(0.95, 1.14, 0.96);
    gloveMain.position.set(0, -0.092, 0.008);
    gloveMain.castShadow = true;
    gloveMain.userData.isFallbackGlovePart = true;
    gloveGroup.add(gloveMain);

    // Subtle inner palm cushion (darker leather contrast)
    const palmPad = new THREE.Mesh(new THREE.SphereGeometry(0.068, 14, 12), glovePalmMat);
    palmPad.scale.set(0.85, 0.95, 0.65);
    palmPad.position.set(-sign * 0.018, -0.072, -0.038);
    palmPad.userData.isFallbackGlovePart = true;
    gloveGroup.add(palmPad);

    // Sculpted tucked thumb lock
    const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.027, 0.056, 8, 12), gloveMat);
    thumb.position.set(-sign * 0.060, -0.078, 0.044);
    thumb.rotation.z = sign * 0.36;
    thumb.rotation.x = 0.26;
    thumb.castShadow = true;
    thumb.userData.isFallbackGlovePart = true;
    gloveGroup.add(thumb);

    this.proceduralArmMeshes.push(cuff, strap, cuffWrap, wristBadge, gloveMain, palmPad, thumb);

    // Center-of-glove collision marker (exact sphere center for leather-on-leather physics!)
    const centerMarker = new THREE.Object3D();
    centerMarker.position.set(0, -0.092, 0.008);
    gloveGroup.add(centerMarker);
    this.markers[`gloveCenter${sideKey}`] = centerMarker;

    // Knuckle front-surface impact marker
    const tipMarker = new THREE.Object3D();
    tipMarker.position.set(0, -0.168, 0.016);
    gloveGroup.add(tipMarker);
    this.markers[`glove${sideKey}`] = tipMarker;
  }

  buildLeg(pelvis, sideKey, sign, hipX, thighLen, shinLen, footH, limbR, skinMat, shortsMat, shortsStripeMat, wrapMat, darkMat) {
    const hip = new THREE.Group();
    hip.position.set(sign * hipX, -0.04, 0);
    pelvis.add(hip);
    this.joints[`hip${sideKey}`] = hip;

    // Flared Muay Thai / Kickboxing shorts leg with snug bottom hem trim
    const shortsLegGeo = buildLatheProfile([
      [0.092 * limbR, 0.02],
      [0.096 * limbR, -thighLen * 0.18],
      [0.101 * limbR, -thighLen * 0.48],
      [0.103 * limbR, -thighLen * 0.54]
    ], 22);
    const shortsLeg = new THREE.Mesh(shortsLegGeo, shortsMat);
    shortsLeg.castShadow = true;
    hip.add(shortsLeg);

    // Snug hem trim ring seated directly on the shorts bottom cuff
    const hemTrim = new THREE.Mesh(
      new THREE.TorusGeometry(0.102 * limbR, 0.0065, 8, 22),
      shortsStripeMat
    );
    hemTrim.rotation.x = Math.PI / 2;
    hemTrim.position.y = -thighLen * 0.538;
    hip.add(hemTrim);

    // Side stripe on shorts leg (ends neatly at the hem!)
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.016, thighLen * 0.48, 0.032),
      shortsStripeMat
    );
    stripe.position.set(sign * 0.094 * limbR, -thighLen * 0.28, 0);
    hip.add(stripe);

    // Sculpted muscular thigh (LatheGeometry quads tapering cleanly into knee)
    const thighGeo = buildLatheProfile([
      [0.082 * limbR, -thighLen * 0.12],
      [0.080 * limbR, -thighLen * 0.42],
      [0.072 * limbR, -thighLen * 0.68],
      [0.059 * limbR, -thighLen * 0.94],
      [0.052 * limbR, -thighLen - 0.01]
    ], 20);
    const thigh = new THREE.Mesh(thighGeo, skinMat);
    thigh.scale.set(0.96, 1, 1.06);
    thigh.castShadow = true;
    hip.add(thigh);

    // Outer thigh target marker + Yellow Aim Spot (for low kicks!)
    const thighMarker = new THREE.Object3D();
    thighMarker.position.set(sign * 0.078 * limbR, -thighLen * 0.62, 0.045);
    hip.add(thighMarker);
    this.markers[`thigh${sideKey}`] = thighMarker;
    this.attachAimSpot(`thigh${sideKey}`, thighMarker, 0.095, new THREE.Vector3(sign * 0.85, 0, 0.52).normalize());

    const knee = new THREE.Group();
    knee.position.set(0, -thighLen, 0);
    hip.add(knee);
    this.joints[`knee${sideKey}`] = knee;

    // Seamless anatomical knee sphere so deep bends look organic
    const kneeCap = new THREE.Mesh(new THREE.SphereGeometry(0.056 * limbR, 14, 12), skinMat);
    knee.add(kneeCap);

    const kneeMarker = new THREE.Object3D();
    kneeMarker.position.set(0, 0, 0.075);
    knee.add(kneeMarker);
    this.markers[`knee${sideKey}`] = kneeMarker;

    // Sculpted anatomical calf & shin (patella cap -> gastrocnemius bulge -> slender ankle!)
    const shinGeo = buildLatheProfile([
      [0.044 * limbR, 0.036],
      [0.057 * limbR, 0.0],              // smooth knee cap blend
      [0.055 * limbR, -shinLen * 0.14],
      [0.062 * limbR, -shinLen * 0.30],  // athletic calf muscle bulge
      [0.051 * limbR, -shinLen * 0.56],  // lower calf taper
      [0.039 * limbR, -shinLen * 0.82],  // Achilles / ankle taper
      [0.038 * limbR, -shinLen]
    ], 20);
    const shin = new THREE.Mesh(shinGeo, skinMat);
    shin.scale.set(0.94, 1, 1.06);
    shin.castShadow = true;
    knee.add(shin);

    // Ribbed cotton kickboxing ankle support wrap
    const ankleWrap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045 * limbR, 0.042 * limbR, 0.115, 18),
      wrapMat
    );
    ankleWrap.position.y = -shinLen * 0.88;
    knee.add(ankleWrap);

    // Sculpted foot
    const foot = new THREE.Group();
    foot.position.set(0, -shinLen, 0);
    knee.add(foot);
    this.joints[`foot${sideKey}`] = foot;

    const footLen = 0.225 * (0.7 + 0.3 * (this.config.heightCm / 180));
    const footMesh = new THREE.Mesh(
      new THREE.CapsuleGeometry(footH * 0.48, footLen - footH, 8, 12),
      skinMat
    );
    footMesh.rotation.x = Math.PI / 2;
    footMesh.scale.set(1.12, 1.0, 0.96);
    footMesh.position.set(0, -footH * 0.48, 0.055);
    footMesh.castShadow = true;
    foot.add(footMesh);

    const sole = new THREE.Mesh(
      new THREE.BoxGeometry(0.078 * limbR, 0.012, footLen * 0.82),
      darkMat
    );
    sole.position.set(0, -footH * 0.90, 0.055);
    foot.add(sole);

    // Exact 2-point ground-contact sensors in skeleton: HEEL (hak) & BALL OF FOOT (bal van de voet)
    const soleY = -footH * 0.96;
    const heelZ = 0.055 - footLen * 0.42;
    const ballZ = 0.055 + footLen * 0.34;

    const heelSensor = new THREE.Object3D();
    heelSensor.position.set(0, soleY, heelZ);
    foot.add(heelSensor);

    const ballSensor = new THREE.Object3D();
    ballSensor.position.set(0, soleY, ballZ);
    foot.add(ballSensor);

    this.footSensors.push(heelSensor, ballSensor);
    this.footContacts[sideKey] = {
      heel: heelSensor,
      ball: ballSensor,
      joint: foot,
      soleY,
      heelZ,
      ballZ
    };

    const shinMarker = new THREE.Object3D();
    shinMarker.position.set(0, -shinLen * 0.78, 0.065);
    knee.add(shinMarker);
    this.markers[`shin${sideKey}`] = shinMarker;
  }

  applyPose(pose) {
    const mirror = this.config.stance === 'southpaw' ? -1 : 1;
    const j = this.joints;
    if (!j.pelvis) return;

    const mX = (v) => (v || 0);
    const mY = (v) => (v || 0) * mirror;
    const mZ = (v) => (v || 0) * mirror;

    const baseY = this.metrics.pelvisY;
    j.pelvis.position.set(
      (pose.pelvisPos?.[0] || 0) * mirror,
      baseY + (pose.pelvisPos?.[1] || 0),
      pose.pelvisPos?.[2] || 0
    );
    j.pelvis.rotation.set(
      mX(pose.pelvisRot?.[0]),
      mY(pose.pelvisRot?.[1]),
      mZ(pose.pelvisRot?.[2])
    );

    j.spine.rotation.set(
      mX(pose.spineRot?.[0]),
      mY(pose.spineRot?.[1]),
      mZ(pose.spineRot?.[2])
    );

    j.head.rotation.set(
      mX(pose.headRot?.[0]),
      mY(pose.headRot?.[1]),
      mZ(pose.headRot?.[2])
    );

    const leadKey = mirror === 1 ? 'L' : 'R';
    const rearKey = mirror === 1 ? 'R' : 'L';

    const setJoint = (key, rot) => {
      const target = j[key];
      if (!target || !rot) return;
      target.rotation.set(rot[0] || 0, (rot[1] || 0) * mirror, (rot[2] || 0) * mirror);
    };

    setJoint(`shoulder${leadKey}`, pose.leadShoulder);
    setJoint(`elbow${leadKey}`, pose.leadElbow);
    setJoint(`shoulder${rearKey}`, pose.rearShoulder);
    setJoint(`elbow${rearKey}`, pose.rearElbow);

    setJoint(`hip${leadKey}`, pose.leadHip);
    setJoint(`knee${leadKey}`, pose.leadKnee);
    setJoint(`foot${leadKey}`, pose.leadFoot);

    setJoint(`hip${rearKey}`, pose.rearHip);
    setJoint(`knee${rearKey}`, pose.rearKnee);
    setJoint(`foot${rearKey}`, pose.rearFoot);
  }

  /**
   * Real 3D Analytical 2-Bone IK Solver for Arm Strikes!
   * Targets the glove CENTER cleanly onto worldTargetPos so leather-on-leather
   * collision stops sit flush without overlapping.
   */
  solveArmIK(limbKey, worldTargetPos, blendWeight, poleHint = 'down') {
    if (blendWeight <= 0.001) return;
    const mirror = this.config.stance === 'southpaw';
    const side = limbKey === 'leadGlove' ? (mirror ? 'R' : 'L') : (mirror ? 'L' : 'R');
    const sign = side === 'L' ? 1 : -1;

    const shoulder = this.joints[`shoulder${side}`];
    const elbow = this.joints[`elbow${side}`];
    if (!shoulder || !elbow) return;

    this.root.updateMatrixWorld(true);

    const origShoulderQ = shoulder.quaternion.clone();
    const origElbowQ = elbow.quaternion.clone();

    const L1 = this.metrics.upperArmLen;
    // Distance from elbow to glove CENTER (0.092m past wrist) so glove center lands on worldTargetPos!
    const L2 = this.metrics.forearmLen + 0.092;

    const spine = this.joints.spine;
    spine.updateMatrixWorld(true);
    const invSpineMat = _tmpMat.copy(spine.matrixWorld).invert();
    const targetInSpine = _tmpV1.copy(worldTargetPos).applyMatrix4(invSpineMat);
    const shoulderPos = shoulder.position;

    const toTarget = _tmpV2.subVectors(targetInSpine, shoulderPos);
    const distRaw = toTarget.length();
    if (distRaw < 0.05) return;

    const maxReach = (L1 + L2) * 0.992;
    const minReach = Math.abs(L1 - L2) + 0.04;
    const dist = Math.max(minReach, Math.min(maxReach, distRaw));

    const dir = _tmpDir.copy(toTarget).divideScalar(distRaw);

    const cosAlpha = THREE.MathUtils.clamp((L1 * L1 + dist * dist - L2 * L2) / (2 * L1 * dist), -1, 1);
    const alpha = Math.acos(cosAlpha);

    const pole = _tmpV3;
    if (poleHint === 'hook') {
      // Textbook horizontal head hook: elbow lifted level with shoulder/fist parallel to ring floor!
      pole.set(sign * 0.97, 0.24, -0.06).normalize();
    } else if (poleHint === 'body_hook') {
      // Horizontal liver / body hook: elbow stays wide & level with ribcage instead of dropping!
      pole.set(sign * 0.96, 0.10, -0.08).normalize();
    } else if (poleHint === 'uppercut') {
      pole.set(sign * 0.25, -0.96, 0.10).normalize();
    } else if (poleHint === 'overhand') {
      pole.set(sign * 0.72, 0.68, -0.10).normalize();
    } else {
      pole.set(sign * 0.32, -0.94, 0.05).normalize();
    }

    const bendAxis = _tmpV4.crossVectors(dir, pole);
    if (bendAxis.lengthSq() < 1e-5) bendAxis.set(1, 0, 0);
    else bendAxis.normalize();

    const perp = new THREE.Vector3().crossVectors(bendAxis, dir).normalize();

    const upperDir = new THREE.Vector3()
      .addScaledVector(dir, Math.cos(alpha))
      .addScaledVector(perp, Math.sin(alpha))
      .normalize();

    const elbowLocalPos = new THREE.Vector3().copy(shoulderPos).addScaledVector(upperDir, L1);
    const clampedTarget = new THREE.Vector3().copy(shoulderPos).addScaledVector(dir, dist);
    const foreDir = new THREE.Vector3().subVectors(clampedTarget, elbowLocalPos).normalize();

    const yAxisS = upperDir.clone().negate();
    const xAxisS = bendAxis.clone();
    const zAxisS = new THREE.Vector3().crossVectors(xAxisS, yAxisS).normalize();
    xAxisS.crossVectors(yAxisS, zAxisS).normalize();

    const rotMatS = new THREE.Matrix4().makeBasis(xAxisS, yAxisS, zAxisS);
    const ikShoulderQ = _tmpQ1.setFromRotationMatrix(rotMatS);

    const foreInShoulder = foreDir.clone().applyQuaternion(ikShoulderQ.clone().invert()).normalize();
    const ikElbowQ = _tmpQ2.setFromUnitVectors(_tmpDown, foreInShoulder);

    shoulder.quaternion.copy(origShoulderQ).slerp(ikShoulderQ, blendWeight);
    elbow.quaternion.copy(origElbowQ).slerp(ikElbowQ, blendWeight);
    this.root.updateMatrixWorld(true);
  }

  /**
   * Real 3D Analytical 2-Bone Leg IK Solver!
   * Locks a grounded foot's ankle onto `targetAnkleWorldPos` while bending the knee cleanly
   * forward along `footForwardWorldDir`, eliminating foot sliding ("moonwalking") completely.
   */
  solveLegIK(side, targetAnkleWorldPos, footForwardWorldDir) {
    const hip = this.joints[`hip${side}`];
    const knee = this.joints[`knee${side}`];
    const pelvis = this.joints.pelvis;
    if (!hip || !knee || !pelvis) return;

    this.root.updateMatrixWorld(true);
    const L1 = this.metrics.thighLen;
    const L2 = this.metrics.shinLen;

    const invPelvisMat = _tmpMat.copy(pelvis.matrixWorld).invert();
    const targetInPelvis = _tmpV1.copy(targetAnkleWorldPos).applyMatrix4(invPelvisMat);
    const hipPos = hip.position;

    const toTarget = _tmpV2.subVectors(targetInPelvis, hipPos);
    const distRaw = toTarget.length();
    if (distRaw < 0.08) return;

    const maxReach = (L1 + L2) * 0.994;
    const minReach = Math.abs(L1 - L2) + 0.06;
    const dist = Math.max(minReach, Math.min(maxReach, distRaw));

    const dir = _tmpDir.copy(toTarget).divideScalar(distRaw);
    const cosAlpha = THREE.MathUtils.clamp((L1 * L1 + dist * dist - L2 * L2) / (2 * L1 * dist), -1, 1);
    const alpha = Math.acos(cosAlpha);

    // Transform desired foot forward direction into pelvis local space so knee ALWAYS bends forward!
    const pelvisWorldQInv = pelvis.getWorldQuaternion(_tmpQ1).invert();
    const pole = _tmpV3.copy(footForwardWorldDir).applyQuaternion(pelvisWorldQInv);
    // Add slight outward natural athletic knee tracking (avoids knock-knees)
    pole.x += (side === 'L' ? 0.14 : -0.14);
    if (pole.lengthSq() < 1e-5) pole.set(0, 0, 1);
    else pole.normalize();

    const bendAxis = _tmpV4.crossVectors(dir, pole);
    if (bendAxis.lengthSq() < 1e-5) bendAxis.set(1, 0, 0);
    else bendAxis.normalize();

    const perp = new THREE.Vector3().crossVectors(bendAxis, dir).normalize();
    const thighDir = new THREE.Vector3()
      .addScaledVector(dir, Math.cos(alpha))
      .addScaledVector(perp, Math.sin(alpha))
      .normalize();

    const kneeLocalPos = new THREE.Vector3().copy(hipPos).addScaledVector(thighDir, L1);
    const clampedTarget = new THREE.Vector3().copy(hipPos).addScaledVector(dir, dist);
    const shinDir = new THREE.Vector3().subVectors(clampedTarget, kneeLocalPos).normalize();

    // Build hip basis where local -Y points along thighDir and +X is knee hinge axis
    const yAxisH = thighDir.clone().negate();
    const xAxisH = bendAxis.clone();
    const zAxisH = new THREE.Vector3().crossVectors(xAxisH, yAxisH).normalize();
    xAxisH.crossVectors(yAxisH, zAxisH).normalize();

    const rotMatH = new THREE.Matrix4().makeBasis(xAxisH, yAxisH, zAxisH);
    const ikHipQ = _tmpQ1.setFromRotationMatrix(rotMatH);

    const shinInHip = shinDir.clone().applyQuaternion(ikHipQ.clone().invert()).normalize();
    const ikKneeQ = _tmpQ2.setFromUnitVectors(_tmpDown, shinInHip);

    hip.quaternion.copy(ikHipQ);
    knee.quaternion.copy(ikKneeQ);
    this.root.updateMatrixWorld(true);
  }

  /**
   * Injects a directional 3D strike velocity impulse into this fighter's Active Ragdoll springs!
   * Transforms worldStrikeVel into this fighter's local space so hooks whip sideways,
   * crosses snap straight back, uppercuts lift upward, and blocked strikes kick only the hit arm.
   */
  applyVerletImpact(zone, worldStrikeDir, power) {
    this.root.updateMatrixWorld(true);
    const invQuat = this.root.getWorldQuaternion(_tmpQ1).invert();
    const localDir = _tmpV1.copy(worldStrikeDir).applyQuaternion(invQuat).normalize();
    this.ragdoll.applyHitImpulse(zone, localDir, power);
  }

  /**
   * Layers live Verlet Active Ragdoll spring offsets cleanly ON TOP of the animated skeleton pose!
   */
  applyActiveRagdollOffsets() {
    const j = this.joints;
    const r = this.ragdoll;
    if (!j.pelvis) return;

    // Pelvis linear knockback / stagger
    j.pelvis.position.x += r.pelvisShift.val.x;
    j.pelvis.position.y += r.pelvisShift.val.y;
    j.pelvis.position.z += r.pelvisShift.val.z;

    // Spine directional twist / crunch
    j.spine.rotation.x += r.spineRot.val.x;
    j.spine.rotation.y += r.spineRot.val.y;
    j.spine.rotation.z += r.spineRot.val.z;

    // Head directional whiplash (yaw/pitch/roll in exact strike direction!)
    j.head.rotation.x += r.headRot.val.x;
    j.head.rotation.y += r.headRot.val.y;
    j.head.rotation.z += r.headRot.val.z;

    // Independent Left & Right blocking arm physical spring recoil!
    j.shoulderL.rotation.x += r.armRecoilL.val.x * 0.45;
    j.shoulderL.rotation.y += r.armRecoilL.val.y * 0.35;
    j.shoulderL.rotation.z += r.armRecoilL.val.z * 0.35;
    j.elbowL.rotation.x -= Math.abs(r.armRecoilL.val.x) * 0.55;

    j.shoulderR.rotation.x += r.armRecoilR.val.x * 0.45;
    j.shoulderR.rotation.y += r.armRecoilR.val.y * 0.35;
    j.shoulderR.rotation.z += r.armRecoilR.val.z * 0.35;
    j.elbowR.rotation.x -= Math.abs(r.armRecoilR.val.x) * 0.55;

    // Lead leg directional low-kick buckle spring
    const leadKey = this.config.stance === 'southpaw' ? 'R' : 'L';
    const leadHip = j[`hip${leadKey}`];
    const leadKnee = j[`knee${leadKey}`];
    if (leadHip && leadKnee) {
      const mirror = this.config.stance === 'southpaw' ? -1 : 1;
      leadHip.rotation.x += r.legBuckle.val.x * 0.35;
      leadHip.rotation.y += r.legBuckle.val.y * 0.45 * mirror;
      leadHip.rotation.z += r.legBuckle.val.z * 0.35 * mirror;
      leadKnee.rotation.x += Math.abs(r.legBuckle.val.y) * 0.45;
    }

    this.root.updateMatrixWorld(true);
  }

  /**
   * Advances Verlet Active Ragdoll springs + dynamic 5-point Verlet ponytail mesh!
   */
  updateVerlet(dt) {
    this.ragdoll.step(dt);

    if (!this.ponytailChain || !this.ponytailAnchor || !this.ponytailGroup) return;

    this.root.updateMatrixWorld(true);
    const anchorWorld = this.ponytailAnchor.getWorldPosition(_tmpV1);

    // Compute world-space backward direction of the head so ponytail arches naturally off the tie
    const headQuat = this.joints.head.getWorldQuaternion(_tmpQ1);
    const backDir = _tmpV2.set(0, 0.15, -1).applyQuaternion(headQuat).normalize();

    // Analytical Sphere SDF colliders (skull & upper back) so ponytail never clips through head or neck!
    const headColCenter = this.markers.headCenter.getWorldPosition(_tmpV3);
    const torsoColCenter = this.joints.neck.getWorldPosition(_tmpV4);
    torsoColCenter.y -= 0.14;
    const colliders = [
      { center: headColCenter, radius: this.metrics.headR * 1.05 },
      { center: torsoColCenter, radius: 0.135 * (this.metrics.torsoW || 1) }
    ];

    this.ponytailChain.step(dt, anchorWorld, backDir, colliders);

    // Position and orient each tapered ponytail cylinder mesh along Verlet segment p[i] -> p[i+1]
    const invRoot = _tmpMat.copy(this.root.matrixWorld).invert();
    const pA = new THREE.Vector3();
    const pB = new THREE.Vector3();
    const segVec = new THREE.Vector3();

    for (let i = 0; i < this.ponytailMeshes.length; i++) {
      pA.copy(this.ponytailChain.pos[i]).applyMatrix4(invRoot);
      pB.copy(this.ponytailChain.pos[i + 1]).applyMatrix4(invRoot);

      const mesh = this.ponytailMeshes[i];
      mesh.position.addVectors(pA, pB).multiplyScalar(0.5);

      segVec.subVectors(pA, pB); // Cylinder +Y points from pB (bottom) to pA (top)
      const len = segVec.length();
      if (len > 1e-5) {
        segVec.divideScalar(len);
        mesh.quaternion.setFromUnitVectors(_tmpUp, segVec);
      }
    }
  }

  adjustKickElevation(limbKey, worldTargetPos, blendWeight) {
    if (blendWeight <= 0.01) return;
    const mirror = this.config.stance === 'southpaw';
    const side = limbKey === 'leadShin' ? (mirror ? 'R' : 'L') : (mirror ? 'L' : 'R');
    const sign = side === 'L' ? 1 : -1;
    const hip = this.joints[`hip${side}`];
    const shinM = this.markers[`shin${side}`];
    if (!hip || !shinM) return;

    this.root.updateMatrixWorld(true);
    const shinPos = shinM.getWorldPosition(_tmpV1);
    const dy = worldTargetPos.y - shinPos.y;
    const angleDelta = THREE.MathUtils.clamp(dy * 1.15, -0.38, 0.42) * blendWeight;
    if (Math.abs(hip.rotation.z) > 0.55) {
      hip.rotation.z += sign * angleDelta;
    } else {
      hip.rotation.x -= angleDelta;
    }
    this.root.updateMatrixWorld(true);
  }

  getWorldMarker(logicalKey) {
    const mirror = this.config.stance === 'southpaw';
    const lead = mirror ? 'R' : 'L';
    const rear = mirror ? 'L' : 'R';
    const map = {
      leadGlove: `glove${lead}`,
      rearGlove: `glove${rear}`,
      leadGloveCenter: `gloveCenter${lead}`,
      rearGloveCenter: `gloveCenter${rear}`,
      leadShin: `shin${lead}`,
      rearShin: `shin${rear}`,
      leadKnee: `knee${lead}`,
      rearKnee: `knee${rear}`,
      leadThigh: `thigh${lead}`,
      rearThigh: `thigh${rear}`,
      head: 'head',
      jawRight: mirror ? 'jawLeft' : 'jawRight',
      jawLeft: mirror ? 'jawRight' : 'jawLeft',
      liver: 'liver',
      body: 'body'
    };
    const obj = this.markers[map[logicalKey] || logicalKey];
    const v = new THREE.Vector3();
    if (obj) {
      obj.getWorldPosition(v);
    } else {
      this.root.getWorldPosition(v);
      v.y += 1.2;
    }
    return v;
  }

  playMocapClip(clip, opts) {
    if (this.skinnedAvatar) this.skinnedAvatar.playMocapClip(clip, opts);
  }

  setScrubbedMocapClip(clip, normalizedTime, blendWeight) {
    if (this.skinnedAvatar) this.skinnedAvatar.setScrubbedMocapClip(clip, normalizedTime, blendWeight);
  }

  stopMocapClip(fadeOut = 0.25) {
    if (this.skinnedAvatar) this.skinnedAvatar.stopMocapClip(fadeOut);
  }

  updateMocap(dt) {
    if (this.skinnedAvatar) this.skinnedAvatar.updateMocap(dt);
  }

  isMocapActive() {
    return !!(this.skinnedAvatar && (this.skinnedAvatar.mocapBlend > 0.01 || this.skinnedAvatar.mocapTargetBlend > 0.01));
  }

  isMocapFinished() {
    return !!(this.skinnedAvatar && this.skinnedAvatar.mocapDone);
  }
}

let _cachedAimTex = null;
function getAimSpotTexture() {
  if (_cachedAimTex) return _cachedAimTex;
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  const cx = size / 2;
  const grad = ctx.createRadialGradient(cx, cx, 4, cx, cx, cx);
  grad.addColorStop(0.0, 'rgba(255, 245, 110, 1.0)');
  grad.addColorStop(0.38, 'rgba(255, 224, 38, 0.85)');
  grad.addColorStop(0.72, 'rgba(255, 198, 20, 0.35)');
  grad.addColorStop(1.0, 'rgba(255, 190, 0, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = 'rgba(40, 26, 0, 0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cx, 16, 0, Math.PI * 2);
  ctx.stroke();

  _cachedAimTex = new THREE.CanvasTexture(c);
  return _cachedAimTex;
}
