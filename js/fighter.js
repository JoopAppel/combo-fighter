import * as THREE from 'three';
import { WEIGHT_CLASSES } from './i18n.js';

/**
 * Stylized Anatomical 3D Fighter Rig.
 * Supports dynamic height (cm), weight class (muscle/width mass & physics),
 * gender proportions & gear, hair style/color, skin tone, glove & shorts color,
 * and Orthodox / Southpaw stance mirroring.
 *
 * Coordinate convention inside fighter local space:
 *  +Z = forward (toward opponent)
 *  +Y = up
 *  +X = fighter's LEFT side (when facing +Z)
 *  -X = fighter's RIGHT side (when facing +Z)
 */
export class FighterRig {
  constructor(config) {
    this.config = {
      name: 'Fighter',
      gender: 'male',
      heightCm: 180,
      weightClass: 'welterweight',
      stance: 'orthodox',
      hairStyle: 'short',
      hairColor: '#241811',
      skinTone: '#d9a482',
      gloveColor: '#c92a2a',
      shortsColor: '#1d222b',
      ...config
    };

    this.root = new THREE.Group();
    this.joints = {};
    this.markers = {};
    this.metrics = {};

    this.build();
  }

  getWeightSpec() {
    return WEIGHT_CLASSES.find((w) => w.id === this.config.weightClass) || WEIGHT_CLASSES[3];
  }

  updateConfig(partial) {
    this.config = { ...this.config, ...partial };
    this.build();
  }

  clearRoot() {
    while (this.root.children.length > 0) {
      const child = this.root.children[0];
      this.root.remove(child);
    }
    this.joints = {};
    this.markers = {};
  }

  build() {
    this.clearRoot();

    const cfg = this.config;
    const wSpec = this.getWeightSpec();
    const isFemale = cfg.gender === 'female';

    // Real height ratio relative to 180 cm baseline
    const hScale = cfg.heightCm / 180;
    // Muscle & build scales from weight class + gender anatomy
    const torsoW = wSpec.widthScale * (isFemale ? 0.87 : 1.04);
    const hipW = wSpec.widthScale * (isFemale ? 1.03 : 0.94);
    const torsoD = wSpec.depthScale * (isFemale ? 0.90 : 1.02);
    const limbR = wSpec.limbScale * (isFemale ? 0.88 : 1.0);

    // Base segment lengths (scaled by height)
    const footH = 0.08 * hScale;
    const shinLen = 0.43 * hScale;
    const thighLen = 0.45 * hScale;
    const pelvisY = footH + shinLen + thighLen; // ~0.96m at 180cm
    const torsoLen = 0.48 * hScale;
    const neckLen = 0.08 * hScale;
    const headR = 0.105 * (0.65 + 0.35 * hScale); // heads scale slightly less than limbs
    const upperArmLen = 0.29 * hScale;
    const forearmLen = 0.26 * hScale;
    const shoulderX = 0.195 * torsoW * (0.75 + 0.25 * hScale);
    const hipX = 0.105 * hipW * (0.78 + 0.22 * hScale);

    this.metrics = {
      heightM: cfg.heightCm / 100,
      massKg: wSpec.massKg,
      speedMul: wSpec.speedMul,
      pelvisY,
      shoulderY: pelvisY + torsoLen,
      chinY: pelvisY + torsoLen + neckLen + headR * 0.5,
      liverY: pelvisY + torsoLen * 0.38,
      thighY: footH + shinLen + thighLen * 0.55,
      reachM: (upperArmLen + forearmLen + 0.15)
    };

    // Materials
    const skinMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(cfg.skinTone),
      roughness: 0.62,
      metalness: 0.03
    });
    const hairMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(cfg.hairColor),
      roughness: 0.72,
      metalness: 0.06
    });
    const gloveMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(cfg.gloveColor),
      roughness: 0.34,
      metalness: 0.12
    });
    const gloveTrimMat = new THREE.MeshStandardMaterial({
      color: 0xf0f2f6,
      roughness: 0.5,
      metalness: 0.05
    });
    const shortsMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(cfg.shortsColor),
      roughness: 0.65,
      metalness: 0.06
    });
    const shortsStripeMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(cfg.gloveColor),
      roughness: 0.55
    });
    const wrapMat = new THREE.MeshStandardMaterial({
      color: 0xebeef2,
      roughness: 0.8
    });
    const darkMat = new THREE.MeshStandardMaterial({
      color: 0x1a1c22,
      roughness: 0.6
    });

    // --- Pelvis / Root Body Pivot ---
    const pelvis = new THREE.Group();
    pelvis.position.set(0, pelvisY, 0);
    this.root.add(pelvis);
    this.joints.pelvis = pelvis;

    // Athletic shorts waist & hip block
    const pelvisMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.138 * hipW, 0.155 * hipW, 0.18 * hScale, 18),
      shortsMat
    );
    pelvisMesh.scale.set(1.12, 1, 0.78 * torsoD / torsoW);
    pelvisMesh.position.y = -0.02 * hScale;
    pelvisMesh.castShadow = true;
    pelvis.add(pelvisMesh);

    // Waistband stripe
    const waistband = new THREE.Mesh(
      new THREE.CylinderGeometry(0.142 * hipW, 0.142 * hipW, 0.045 * hScale, 18),
      shortsStripeMat
    );
    waistband.scale.set(1.12, 1, 0.80 * torsoD / torsoW);
    waistband.position.y = 0.065 * hScale;
    pelvis.add(waistband);

    // --- Spine / Torso ---
    const spine = new THREE.Group();
    spine.position.set(0, 0.07 * hScale, 0);
    pelvis.add(spine);
    this.joints.spine = spine;

    // Lower abdomen / core
    const waistRadiusBottom = 0.125 * (isFemale ? hipW * 0.84 : torsoW * 0.90);
    const chestRadiusTop = 0.165 * torsoW;
    const torsoMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(chestRadiusTop, waistRadiusBottom, torsoLen * 0.84, 20),
      skinMat
    );
    torsoMesh.scale.set(1.16, 1, 0.72 * torsoD / torsoW);
    torsoMesh.position.y = torsoLen * 0.44;
    torsoMesh.castShadow = true;
    spine.add(torsoMesh);

    // Sculpted shoulders / collarbone cap
    const upperChest = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.088 * torsoW, shoulderX * 1.48, 8, 16),
      isFemale ? shortsMat : skinMat
    );
    upperChest.rotation.z = Math.PI / 2;
    upperChest.scale.set(1, 1, 0.85 * torsoD / torsoW);
    upperChest.position.set(0, torsoLen * 0.79, 0.008);
    upperChest.castShadow = true;
    spine.add(upperChest);

    // Female athletic sports top / Male sculpted chest detail
    if (isFemale) {
      const topMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(chestRadiusTop * 1.03, waistRadiusBottom * 1.03, torsoLen * 0.46, 20),
        shortsMat
      );
      topMesh.scale.set(1.17, 1, 0.77 * torsoD / torsoW);
      topMesh.position.set(0, torsoLen * 0.62, 0.004);
      topMesh.castShadow = true;
      spine.add(topMesh);

      // Subtle bust contour
      [-0.065 * torsoW, 0.065 * torsoW].forEach((bx) => {
        const contour = new THREE.Mesh(
          new THREE.SphereGeometry(0.064 * torsoW, 14, 12),
          shortsMat
        );
        contour.scale.set(1.0, 0.92, 0.82);
        contour.position.set(bx, torsoLen * 0.61, 0.075 * torsoD);
        spine.add(contour);
      });

      const topBand = new THREE.Mesh(
        new THREE.CylinderGeometry(waistRadiusBottom * 1.045, waistRadiusBottom * 1.045, 0.032 * hScale, 20),
        shortsStripeMat
      );
      topBand.scale.set(1.17, 1, 0.77 * torsoD / torsoW);
      topBand.position.y = torsoLen * 0.40;
      spine.add(topBand);
    } else {
      // Subtle sculpted pectoral contour for male athletic silhouette
      [-0.072 * torsoW, 0.072 * torsoW].forEach((px) => {
        const pec = new THREE.Mesh(new THREE.SphereGeometry(0.062 * torsoW, 12, 10), skinMat);
        pec.scale.set(1.12, 0.68, 0.30);
        pec.position.set(px, torsoLen * 0.68, 0.068 * torsoD);
        spine.add(pec);
      });
    }

    // Target marker: Liver (right side of defender's torso = -X in fighter local space)
    const liverMarker = new THREE.Object3D();
    liverMarker.position.set(-0.11 * torsoW, torsoLen * 0.28, 0.11 * torsoD);
    spine.add(liverMarker);
    this.markers.liver = liverMarker;

    const solarMarker = new THREE.Object3D();
    solarMarker.position.set(0, torsoLen * 0.34, 0.13 * torsoD);
    spine.add(solarMarker);
    this.markers.body = solarMarker;

    // --- Neck & Head ---
    const neck = new THREE.Group();
    neck.position.set(0, torsoLen * 0.90, 0.01);
    spine.add(neck);
    this.joints.neck = neck;

    const neckMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.048 * limbR, 0.056 * limbR, neckLen * 1.25, 14),
      skinMat
    );
    neckMesh.position.y = neckLen * 0.45;
    neckMesh.castShadow = true;
    neck.add(neckMesh);

    const headGroup = new THREE.Group();
    headGroup.position.set(0, neckLen * 1.05, 0.015);
    neck.add(headGroup);
    this.joints.head = headGroup;

    // Cranium + tapered jaw
    const cranium = new THREE.Mesh(new THREE.SphereGeometry(headR, 20, 16), skinMat);
    cranium.scale.set(0.88, 1.06, 0.96);
    cranium.position.y = headR * 0.82;
    cranium.castShadow = true;
    headGroup.add(cranium);

    const jaw = new THREE.Mesh(
      new THREE.CylinderGeometry(headR * 0.68, headR * 0.46, headR * 0.62, 14),
      skinMat
    );
    jaw.position.set(0, headR * 0.34, headR * 0.16);
    jaw.scale.set(0.95, 1, 0.95);
    headGroup.add(jaw);

    // Nose
    const nose = new THREE.Mesh(new THREE.ConeGeometry(headR * 0.15, headR * 0.34, 8), skinMat);
    nose.rotation.x = Math.PI * 0.42;
    nose.position.set(0, headR * 0.72, headR * 0.92);
    headGroup.add(nose);

    // Eyes & eyebrows (focused fighting expression!)
    const eyeMat = new THREE.MeshStandardMaterial({ color: 0x16181e, roughness: 0.25 });
    [-1, 1].forEach((side) => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(headR * 0.085, 8, 8), eyeMat);
      eye.position.set(side * headR * 0.31, headR * 0.86, headR * 0.83);
      headGroup.add(eye);

      const brow = new THREE.Mesh(new THREE.BoxGeometry(headR * 0.28, headR * 0.06, headR * 0.07), hairMat);
      brow.position.set(side * headR * 0.31, headR * 0.99, headR * 0.85);
      brow.rotation.z = side * -0.14;
      headGroup.add(brow);

      // Ears
      const ear = new THREE.Mesh(new THREE.SphereGeometry(headR * 0.15, 8, 8), skinMat);
      ear.scale.set(0.42, 1.1, 0.72);
      ear.position.set(side * headR * 0.86, headR * 0.76, -headR * 0.04);
      headGroup.add(ear);
    });

    // Hair style builder
    this.buildHair(headGroup, cfg.hairStyle, headR, hairMat);

    // Target marker: Chin/Head
    const headMarker = new THREE.Object3D();
    headMarker.position.set(0, headR * 0.56, headR * 0.95);
    headGroup.add(headMarker);
    this.markers.head = headMarker;

    // --- Arms (Left = +X, Right = -X) ---
    this.buildArm(spine, 'L', 1, shoulderX, torsoLen * 0.82, upperArmLen, forearmLen, limbR, skinMat, gloveMat, gloveTrimMat, wrapMat);
    this.buildArm(spine, 'R', -1, shoulderX, torsoLen * 0.82, upperArmLen, forearmLen, limbR, skinMat, gloveMat, gloveTrimMat, wrapMat);

    // --- Legs (Left = +X, Right = -X) ---
    this.buildLeg(pelvis, 'L', 1, hipX, thighLen, shinLen, footH, limbR, skinMat, shortsMat, shortsStripeMat, wrapMat, darkMat);
    this.buildLeg(pelvis, 'R', -1, hipX, thighLen, shinLen, footH, limbR, skinMat, shortsMat, shortsStripeMat, wrapMat, darkMat);
  }

  buildHair(headGroup, style, headR, hairMat) {
    if (style === 'bald') return;

    // Base scalp cap tilted backward (-X rotates +Y toward -Z) so hairline sits cleanly above eyebrows
    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(headR * 1.07, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.56),
      hairMat
    );
    cap.scale.set(0.90, 1.05, 0.99);
    cap.position.set(0, headR * 0.89, -headR * 0.06);
    cap.rotation.x = -0.26;
    cap.castShadow = true;
    headGroup.add(cap);

    if (style === 'short') {
      const topVol = new THREE.Mesh(new THREE.BoxGeometry(headR * 1.25, headR * 0.34, headR * 1.35), hairMat);
      topVol.position.set(0, headR * 1.66, headR * 0.04);
      topVol.rotation.x = -0.08;
      headGroup.add(topVol);
    } else if (style === 'spiky') {
      for (let i = -2; i <= 2; i++) {
        const spike = new THREE.Mesh(new THREE.ConeGeometry(headR * 0.24, headR * 0.62, 6), hairMat);
        spike.position.set(i * headR * 0.24, headR * 1.82, (Math.abs(i) % 2) * headR * 0.22);
        spike.rotation.z = -i * 0.14;
        spike.rotation.x = 0.12;
        headGroup.add(spike);
      }
    } else if (style === 'ponytail') {
      const tail = new THREE.Mesh(new THREE.CapsuleGeometry(headR * 0.26, headR * 1.25, 8, 12), hairMat);
      tail.position.set(0, headR * 0.68, -headR * 1.22);
      tail.rotation.x = 0.42;
      tail.castShadow = true;
      headGroup.add(tail);
    } else if (style === 'bun') {
      const bun = new THREE.Mesh(new THREE.SphereGeometry(headR * 0.44, 14, 12), hairMat);
      bun.position.set(0, headR * 1.68, -headR * 0.72);
      bun.castShadow = true;
      headGroup.add(bun);
    }
    // 'buzz' uses just the tight cap
  }

  buildArm(spine, sideKey, sign, shoulderX, shoulderY, upperLen, foreLen, limbR, skinMat, gloveMat, gloveTrimMat, wrapMat) {
    const shoulder = new THREE.Group();
    shoulder.position.set(sign * shoulderX, shoulderY, 0);
    spine.add(shoulder);
    this.joints[`shoulder${sideKey}`] = shoulder;

    // Deltoid sphere
    const delt = new THREE.Mesh(new THREE.SphereGeometry(0.062 * limbR, 14, 12), skinMat);
    delt.scale.set(1.0, 1.05, 0.95);
    delt.castShadow = true;
    shoulder.add(delt);

    // Upper arm (extends downward along -Y in rest pose)
    const upperArm = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.044 * limbR, upperLen - 0.06, 8, 12),
      skinMat
    );
    upperArm.position.y = -upperLen * 0.5;
    upperArm.castShadow = true;
    shoulder.add(upperArm);

    // Elbow pivot
    const elbow = new THREE.Group();
    elbow.position.set(0, -upperLen, 0);
    shoulder.add(elbow);
    this.joints[`elbow${sideKey}`] = elbow;

    const forearm = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.037 * limbR, foreLen - 0.05, 8, 12),
      skinMat
    );
    forearm.position.y = -foreLen * 0.46;
    forearm.castShadow = true;
    elbow.add(forearm);

    // Wrist cuff / Boxing Glove Group
    const gloveGroup = new THREE.Group();
    gloveGroup.position.set(0, -foreLen, 0);
    elbow.add(gloveGroup);
    this.joints[`glove${sideKey}`] = gloveGroup;

    // Wrist strap / cuff
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.044, 0.085, 14), gloveTrimMat);
    cuff.position.y = 0.01;
    cuff.castShadow = true;
    gloveGroup.add(cuff);

    const strap = new THREE.Mesh(new THREE.CylinderGeometry(0.050, 0.048, 0.032, 14), wrapMat);
    strap.position.y = 0.025;
    gloveGroup.add(strap);

    // Main padded boxing glove dome
    const gloveMain = new THREE.Mesh(new THREE.SphereGeometry(0.084, 16, 14), gloveMat);
    gloveMain.scale.set(0.92, 1.18, 0.98);
    gloveMain.position.set(0, -0.082, 0.008);
    gloveMain.castShadow = true;
    gloveGroup.add(gloveMain);

    // Sculpted thumb lock
    const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.026, 0.052, 6, 10), gloveMat);
    thumb.position.set(-sign * 0.056, -0.072, 0.046);
    thumb.rotation.z = sign * 0.35;
    thumb.rotation.x = 0.25;
    gloveGroup.add(thumb);

    // Knuckle impact marker (used for VFX & motion trails)
    const tipMarker = new THREE.Object3D();
    tipMarker.position.set(0, -0.165, 0.02);
    gloveGroup.add(tipMarker);
    this.markers[`glove${sideKey}`] = tipMarker;
  }

  buildLeg(pelvis, sideKey, sign, hipX, thighLen, shinLen, footH, limbR, skinMat, shortsMat, shortsStripeMat, wrapMat, darkMat) {
    const hip = new THREE.Group();
    hip.position.set(sign * hipX, -0.04, 0);
    pelvis.add(hip);
    this.joints[`hip${sideKey}`] = hip;

    // Shorts leg sleeve (upper half of thigh)
    const shortsLeg = new THREE.Mesh(
      new THREE.CylinderGeometry(0.086 * limbR, 0.094 * limbR, thighLen * 0.56, 16),
      shortsMat
    );
    shortsLeg.position.y = -thighLen * 0.28;
    shortsLeg.castShadow = true;
    hip.add(shortsLeg);

    // Side athletic stripe on shorts
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.018, thighLen * 0.52, 0.036),
      shortsStripeMat
    );
    stripe.position.set(sign * 0.086 * limbR, -thighLen * 0.28, 0);
    hip.add(stripe);

    // Exposed lower thigh
    const thigh = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.066 * limbR, thighLen * 0.55, 8, 14),
      skinMat
    );
    thigh.position.y = -thighLen * 0.62;
    thigh.castShadow = true;
    hip.add(thigh);

    // Thigh target marker (for low kicks)
    const thighMarker = new THREE.Object3D();
    thighMarker.position.set(sign * 0.05 * limbR, -thighLen * 0.62, 0.04);
    hip.add(thighMarker);
    this.markers[`thigh${sideKey}`] = thighMarker;

    // Knee pivot
    const knee = new THREE.Group();
    knee.position.set(0, -thighLen, 0);
    hip.add(knee);
    this.joints[`knee${sideKey}`] = knee;

    const kneeCap = new THREE.Mesh(new THREE.SphereGeometry(0.056 * limbR, 12, 10), skinMat);
    knee.add(kneeCap);

    // Knee strike marker
    const kneeMarker = new THREE.Object3D();
    kneeMarker.position.set(0, 0, 0.075);
    knee.add(kneeMarker);
    this.markers[`knee${sideKey}`] = kneeMarker;

    // Shin & calf
    const shin = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.048 * limbR, shinLen - 0.08, 8, 14),
      skinMat
    );
    shin.position.y = -shinLen * 0.48;
    shin.castShadow = true;
    knee.add(shin);

    // Kickboxing ankle support wrap
    const ankleWrap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.046 * limbR, 0.043 * limbR, 0.11, 14),
      wrapMat
    );
    ankleWrap.position.y = -shinLen * 0.88;
    knee.add(ankleWrap);

    // Foot
    const foot = new THREE.Group();
    foot.position.set(0, -shinLen, 0);
    knee.add(foot);
    this.joints[`foot${sideKey}`] = foot;

    const footMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.088 * limbR, footH, 0.22 * (0.7 + 0.3 * (this.config.heightCm / 180))),
      skinMat
    );
    footMesh.position.set(0, -footH * 0.45, 0.055);
    footMesh.castShadow = true;
    foot.add(footMesh);

    // Foot sole pad (subtle dark grip)
    const sole = new THREE.Mesh(
      new THREE.BoxGeometry(0.084 * limbR, 0.012, 0.21),
      darkMat
    );
    sole.position.set(0, -footH * 0.92, 0.055);
    foot.add(sole);

    // Shin/Instep impact marker (used for kicks & trails)
    const shinMarker = new THREE.Object3D();
    shinMarker.position.set(0, -shinLen * 0.78, 0.065);
    knee.add(shinMarker);
    this.markers[`shin${sideKey}`] = shinMarker;
  }

  /**
   * Apply a pose dictionary of joint rotations and root offsets.
   * Automatically mirrors left/right when fighter stance is 'southpaw'.
   */
  applyPose(pose) {
    const mirror = this.config.stance === 'southpaw' ? -1 : 1;
    const j = this.joints;
    if (!j.pelvis) return;

    const mX = (v) => (v || 0);
    const mY = (v) => (v || 0) * mirror;
    const mZ = (v) => (v || 0) * mirror;

    // Pelvis position offset (bounce, step-in, crouch, knockback)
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

    // When mirrored (southpaw), lead (L in canonical pose) maps to right limb (R) and rear (R) maps to left limb (L)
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
   * Returns the world position of a logical marker (taking stance mirroring into account).
   * Logical keys: 'leadGlove', 'rearGlove', 'leadShin', 'rearShin', 'rearKnee', 'head', 'liver', 'body', 'leadThigh'
   */
  getWorldMarker(logicalKey) {
    const mirror = this.config.stance === 'southpaw';
    const lead = mirror ? 'R' : 'L';
    const rear = mirror ? 'L' : 'R';
    const map = {
      leadGlove: `glove${lead}`,
      rearGlove: `glove${rear}`,
      leadShin: `shin${lead}`,
      rearShin: `shin${rear}`,
      leadKnee: `knee${lead}`,
      rearKnee: `knee${rear}`,
      leadThigh: `thigh${lead}`,
      rearThigh: `thigh${rear}`,
      head: 'head',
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
}
