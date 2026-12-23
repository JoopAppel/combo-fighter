import * as THREE from 'three';
import { WEIGHT_CLASSES } from './i18n.js';

/**
 * Stylized Anatomical 3D Fighter Rig with:
 * - Real height (cm), weight class (muscle/width mass & physics), gender, hair, gear colors
 * - Orthodox / Southpaw stance mirroring
 * - Foot sole sensors (heel + toe on both feet) for exact Y=0 floor collision
 * - Anatomical target markers + glowing yellow "Aim Spot" ("gele mikvlek") indicator meshes
 *   mounted directly onto the defender's animated skeleton!
 * - Real 3D Analytical 2-Bone IK arm/leg aim helpers so strikes accurately target exact body parts!
 */

const _tmpV1 = new THREE.Vector3();
const _tmpV2 = new THREE.Vector3();
const _tmpV3 = new THREE.Vector3();
const _tmpV4 = new THREE.Vector3();
const _tmpDir = new THREE.Vector3();
const _tmpUp = new THREE.Vector3(0, 1, 0);
const _tmpDown = new THREE.Vector3(0, -1, 0);
const _tmpQ1 = new THREE.Quaternion();
const _tmpQ2 = new THREE.Quaternion();
const _tmpMat = new THREE.Matrix4();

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
    this.footSensors = [];
    this.aimSpots = {};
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
      this.root.remove(this.root.children[0]);
    }
    this.joints = {};
    this.markers = {};
    this.footSensors = [];
    this.aimSpots = {};
  }

  build() {
    this.clearRoot();

    const cfg = this.config;
    const wSpec = this.getWeightSpec();
    const isFemale = cfg.gender === 'female';

    // Real height ratio relative to 180 cm baseline
    const hScale = cfg.heightCm / 180;
    const torsoW = wSpec.widthScale * (isFemale ? 0.87 : 1.04);
    const hipW = wSpec.widthScale * (isFemale ? 1.03 : 0.94);
    const torsoD = wSpec.depthScale * (isFemale ? 0.90 : 1.02);
    const limbR = wSpec.limbScale * (isFemale ? 0.88 : 1.0);

    // Base segment lengths (scaled by height)
    const footH = 0.08 * hScale;
    const shinLen = 0.43 * hScale;
    const thighLen = 0.45 * hScale;
    const pelvisY = footH + shinLen + thighLen;
    const torsoLen = 0.48 * hScale;
    const neckLen = 0.08 * hScale;
    const headR = 0.105 * (0.65 + 0.35 * hScale);
    const upperArmLen = 0.29 * hScale;
    const forearmLen = 0.26 * hScale;
    const shoulderX = 0.195 * torsoW * (0.75 + 0.25 * hScale);
    const hipX = 0.105 * hipW * (0.78 + 0.22 * hScale);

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

    const pelvisMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.138 * hipW, 0.155 * hipW, 0.18 * hScale, 18),
      shortsMat
    );
    pelvisMesh.scale.set(1.12, 1, 0.78 * torsoD / torsoW);
    pelvisMesh.position.y = -0.02 * hScale;
    pelvisMesh.castShadow = true;
    pelvis.add(pelvisMesh);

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

    const upperChest = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.088 * torsoW, shoulderX * 1.48, 8, 16),
      isFemale ? shortsMat : skinMat
    );
    upperChest.rotation.z = Math.PI / 2;
    upperChest.scale.set(1, 1, 0.85 * torsoD / torsoW);
    upperChest.position.set(0, torsoLen * 0.79, 0.008);
    upperChest.castShadow = true;
    spine.add(upperChest);

    if (isFemale) {
      const topMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(chestRadiusTop * 1.03, waistRadiusBottom * 1.03, torsoLen * 0.46, 20),
        shortsMat
      );
      topMesh.scale.set(1.17, 1, 0.77 * torsoD / torsoW);
      topMesh.position.set(0, torsoLen * 0.62, 0.004);
      topMesh.castShadow = true;
      spine.add(topMesh);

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
      [-0.072 * torsoW, 0.072 * torsoW].forEach((px) => {
        const pec = new THREE.Mesh(new THREE.SphereGeometry(0.062 * torsoW, 12, 10), skinMat);
        pec.scale.set(1.12, 0.68, 0.30);
        pec.position.set(px, torsoLen * 0.68, 0.068 * torsoD);
        spine.add(pec);
      });
    }

    // Target marker + Glowing Yellow Aim Spot: Liver (right lower ribs = -X in fighter local space)
    const liverMarker = new THREE.Object3D();
    liverMarker.position.set(-0.115 * torsoW, torsoLen * 0.28, 0.11 * torsoD);
    spine.add(liverMarker);
    this.markers.liver = liverMarker;
    this.attachAimSpot('liver', liverMarker, 0.095, new THREE.Vector3(-0.7, 0, 0.75).normalize());

    // Target marker + Glowing Yellow Aim Spot: Solar Plexus / Body center
    const solarMarker = new THREE.Object3D();
    solarMarker.position.set(0, torsoLen * 0.36, 0.128 * torsoD);
    spine.add(solarMarker);
    this.markers.body = solarMarker;
    this.attachAimSpot('body', solarMarker, 0.10, new THREE.Vector3(0, 0, 1));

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

    const nose = new THREE.Mesh(new THREE.ConeGeometry(headR * 0.15, headR * 0.34, 8), skinMat);
    nose.rotation.x = Math.PI * 0.42;
    nose.position.set(0, headR * 0.72, headR * 0.92);
    headGroup.add(nose);

    const eyeMat = new THREE.MeshStandardMaterial({ color: 0x16181e, roughness: 0.25 });
    [-1, 1].forEach((side) => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(headR * 0.085, 8, 8), eyeMat);
      eye.position.set(side * headR * 0.31, headR * 0.86, headR * 0.83);
      headGroup.add(eye);

      const brow = new THREE.Mesh(new THREE.BoxGeometry(headR * 0.28, headR * 0.06, headR * 0.07), hairMat);
      brow.position.set(side * headR * 0.31, headR * 0.99, headR * 0.85);
      brow.rotation.z = side * -0.14;
      headGroup.add(brow);

      const ear = new THREE.Mesh(new THREE.SphereGeometry(headR * 0.15, 8, 8), skinMat);
      ear.scale.set(0.42, 1.1, 0.72);
      ear.position.set(side * headR * 0.86, headR * 0.76, -headR * 0.04);
      headGroup.add(ear);
    });

    this.buildHair(headGroup, cfg.hairStyle, headR, hairMat);

    // Head collision center
    const headCenter = new THREE.Object3D();
    headCenter.position.set(0, headR * 0.76, 0.01);
    headGroup.add(headCenter);
    this.markers.headCenter = headCenter;

    // Target marker + Glowing Yellow Aim Spot: Face / Chin (front of face!)
    const headMarker = new THREE.Object3D();
    headMarker.position.set(0, headR * 0.64, headR * 1.02);
    headGroup.add(headMarker);
    this.markers.head = headMarker;
    this.attachAimSpot('head', headMarker, 0.082, new THREE.Vector3(0, 0, 1));

    // Side Jaw / Temple target (for hooks & high kicks)
    const jawRightMarker = new THREE.Object3D();
    jawRightMarker.position.set(-headR * 0.88, headR * 0.62, headR * 0.32);
    headGroup.add(jawRightMarker);
    this.markers.jawRight = jawRightMarker;
    this.attachAimSpot('jawRight', jawRightMarker, 0.078, new THREE.Vector3(-0.92, 0, 0.38).normalize());

    const jawLeftMarker = new THREE.Object3D();
    jawLeftMarker.position.set(headR * 0.88, headR * 0.62, headR * 0.32);
    headGroup.add(jawLeftMarker);
    this.markers.jawLeft = jawLeftMarker;
    this.attachAimSpot('jawLeft', jawLeftMarker, 0.078, new THREE.Vector3(0.92, 0, 0.38).normalize());

    // --- Arms (Left = +X, Right = -X) ---
    this.buildArm(spine, 'L', 1, shoulderX, torsoLen * 0.82, upperArmLen, forearmLen, limbR, skinMat, gloveMat, gloveTrimMat, wrapMat);
    this.buildArm(spine, 'R', -1, shoulderX, torsoLen * 0.82, upperArmLen, forearmLen, limbR, skinMat, gloveMat, gloveTrimMat, wrapMat);

    // --- Legs (Left = +X, Right = -X) ---
    this.buildLeg(pelvis, 'L', 1, hipX, thighLen, shinLen, footH, limbR, skinMat, shortsMat, shortsStripeMat, wrapMat, darkMat);
    this.buildLeg(pelvis, 'R', -1, hipX, thighLen, shinLen, footH, limbR, skinMat, shortsMat, shortsStripeMat, wrapMat, darkMat);
  }

  /**
   * Attaches a glowing, pulsing yellow anatomical aim spot ("gele vlek") directly onto a target marker.
   * Uses a soft radial-glow canvas texture + inner bullseye ring, rendered with slight depth bias so it
   * visibly hugs the fighter's face, ribs, or thigh without clipping.
   */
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

    // Outer translucent yellow glow patch
    const disc = new THREE.Mesh(new THREE.CircleGeometry(radius * 1.25, 24), glowMat);
    // Tiny offset along outward surface normal so it sits cleanly on top of the skin/shorts
    disc.position.copy(normalDir).multiplyScalar(0.018);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), normalDir);
    disc.quaternion.copy(q);
    group.add(disc);

    // Secondary 3D glowing aura sphere (ensures high visibility even from oblique / side angles!)
    const auraMat = new THREE.MeshBasicMaterial({
      color: 0xffe126,
      transparent: true,
      opacity: 0.36,
      depthWrite: false
    });
    const aura = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.78, 14, 12), auraMat);
    aura.position.copy(normalDir).multiplyScalar(0.008);
    group.add(aura);

    // Crisp golden outer ring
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
    this.aimSpots[key] = { group, glowMat, auraMat, ringMat, disc, ring };
  }

  /**
   * Shows a glowing pulsing yellow spot on a specific anatomical target on this fighter.
   * Pass null to hide all aim spots.
   */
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
  }

  buildArm(spine, sideKey, sign, shoulderX, shoulderY, upperLen, foreLen, limbR, skinMat, gloveMat, gloveTrimMat, wrapMat) {
    const shoulder = new THREE.Group();
    shoulder.position.set(sign * shoulderX, shoulderY, 0);
    spine.add(shoulder);
    this.joints[`shoulder${sideKey}`] = shoulder;

    const delt = new THREE.Mesh(new THREE.SphereGeometry(0.062 * limbR, 14, 12), skinMat);
    delt.scale.set(1.0, 1.05, 0.95);
    delt.castShadow = true;
    shoulder.add(delt);

    const upperArm = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.044 * limbR, upperLen - 0.06, 8, 12),
      skinMat
    );
    upperArm.position.y = -upperLen * 0.5;
    upperArm.castShadow = true;
    shoulder.add(upperArm);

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

    const gloveGroup = new THREE.Group();
    gloveGroup.position.set(0, -foreLen, 0);
    elbow.add(gloveGroup);
    this.joints[`glove${sideKey}`] = gloveGroup;

    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.044, 0.085, 14), gloveTrimMat);
    cuff.position.y = 0.01;
    cuff.castShadow = true;
    gloveGroup.add(cuff);

    const strap = new THREE.Mesh(new THREE.CylinderGeometry(0.050, 0.048, 0.032, 14), wrapMat);
    strap.position.y = 0.025;
    gloveGroup.add(strap);

    const gloveMain = new THREE.Mesh(new THREE.SphereGeometry(0.084, 16, 14), gloveMat);
    gloveMain.scale.set(0.92, 1.18, 0.98);
    gloveMain.position.set(0, -0.082, 0.008);
    gloveMain.castShadow = true;
    gloveGroup.add(gloveMain);

    const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.026, 0.052, 6, 10), gloveMat);
    thumb.position.set(-sign * 0.056, -0.072, 0.046);
    thumb.rotation.z = sign * 0.35;
    thumb.rotation.x = 0.25;
    gloveGroup.add(thumb);

    const tipMarker = new THREE.Object3D();
    tipMarker.position.set(0, -0.155, 0.02);
    gloveGroup.add(tipMarker);
    this.markers[`glove${sideKey}`] = tipMarker;
  }

  buildLeg(pelvis, sideKey, sign, hipX, thighLen, shinLen, footH, limbR, skinMat, shortsMat, shortsStripeMat, wrapMat, darkMat) {
    const hip = new THREE.Group();
    hip.position.set(sign * hipX, -0.04, 0);
    pelvis.add(hip);
    this.joints[`hip${sideKey}`] = hip;

    const shortsLeg = new THREE.Mesh(
      new THREE.CylinderGeometry(0.086 * limbR, 0.094 * limbR, thighLen * 0.56, 16),
      shortsMat
    );
    shortsLeg.position.y = -thighLen * 0.28;
    shortsLeg.castShadow = true;
    hip.add(shortsLeg);

    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.018, thighLen * 0.52, 0.036),
      shortsStripeMat
    );
    stripe.position.set(sign * 0.086 * limbR, -thighLen * 0.28, 0);
    hip.add(stripe);

    const thigh = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.066 * limbR, thighLen * 0.55, 8, 14),
      skinMat
    );
    thigh.position.y = -thighLen * 0.62;
    thigh.castShadow = true;
    hip.add(thigh);

    // Outer thigh target marker + Yellow Aim Spot (for low kicks!)
    const thighMarker = new THREE.Object3D();
    thighMarker.position.set(sign * 0.075 * limbR, -thighLen * 0.62, 0.045);
    hip.add(thighMarker);
    this.markers[`thigh${sideKey}`] = thighMarker;
    this.attachAimSpot(`thigh${sideKey}`, thighMarker, 0.095, new THREE.Vector3(sign * 0.85, 0, 0.52).normalize());

    const knee = new THREE.Group();
    knee.position.set(0, -thighLen, 0);
    hip.add(knee);
    this.joints[`knee${sideKey}`] = knee;

    const kneeCap = new THREE.Mesh(new THREE.SphereGeometry(0.056 * limbR, 12, 10), skinMat);
    knee.add(kneeCap);

    const kneeMarker = new THREE.Object3D();
    kneeMarker.position.set(0, 0, 0.075);
    knee.add(kneeMarker);
    this.markers[`knee${sideKey}`] = kneeMarker;

    const shin = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.048 * limbR, shinLen - 0.08, 8, 14),
      skinMat
    );
    shin.position.y = -shinLen * 0.48;
    shin.castShadow = true;
    knee.add(shin);

    const ankleWrap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.046 * limbR, 0.043 * limbR, 0.11, 14),
      wrapMat
    );
    ankleWrap.position.y = -shinLen * 0.88;
    knee.add(ankleWrap);

    const foot = new THREE.Group();
    foot.position.set(0, -shinLen, 0);
    knee.add(foot);
    this.joints[`foot${sideKey}`] = foot;

    const footLen = 0.22 * (0.7 + 0.3 * (this.config.heightCm / 180));
    const footMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.088 * limbR, footH, footLen),
      skinMat
    );
    footMesh.position.set(0, -footH * 0.45, 0.055);
    footMesh.castShadow = true;
    foot.add(footMesh);

    const sole = new THREE.Mesh(
      new THREE.BoxGeometry(0.084 * limbR, 0.012, footLen * 0.96),
      darkMat
    );
    sole.position.set(0, -footH * 0.92, 0.055);
    foot.add(sole);

    // 4 exact bottom-of-sole ground collision sensors (heel + toe on both feet)
    const heelSensor = new THREE.Object3D();
    heelSensor.position.set(0, -footH * 0.98, 0.055 - footLen * 0.45);
    foot.add(heelSensor);

    const toeSensor = new THREE.Object3D();
    toeSensor.position.set(0, -footH * 0.98, 0.055 + footLen * 0.45);
    foot.add(toeSensor);

    this.footSensors.push(heelSensor, toeSensor);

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
   * Blends the striking arm's shoulder & elbow smoothly toward the exact 3D world-space
   * anatomical target point on the defender (face, jaw, liver, solar plexus), using a pole
   * direction appropriate for the strike style (straight, hook, uppercut, overhand).
   *
   * This guarantees that a jab aimed at the face genuinely travels straight into the defender's
   * face/guard — regardless of height differences, crouch, or stance!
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

    // Save current animated pose quaternions so we can blend cleanly by blendWeight
    const origShoulderQ = shoulder.quaternion.clone();
    const origElbowQ = elbow.quaternion.clone();

    const L1 = this.metrics.upperArmLen;
    const L2 = this.metrics.forearmLen + 0.14; // forearm + glove knuckle reach

    // Convert world target into shoulder parent (spine) local space
    const spine = this.joints.spine;
    spine.updateMatrixWorld(true);
    const invSpineMat = _tmpMat.copy(spine.matrixWorld).invert();
    const targetInSpine = _tmpV1.copy(worldTargetPos).applyMatrix4(invSpineMat);
    const shoulderPos = shoulder.position;

    // Vector from shoulder to target in spine-local space
    const toTarget = _tmpV2.subVectors(targetInSpine, shoulderPos);
    const distRaw = toTarget.length();
    if (distRaw < 0.05) return;

    const maxReach = (L1 + L2) * 0.992;
    const minReach = Math.abs(L1 - L2) + 0.04;
    const dist = Math.max(minReach, Math.min(maxReach, distRaw));

    const dir = _tmpDir.copy(toTarget).divideScalar(distRaw);

    // Law of cosines for shoulder angle alpha & elbow bend beta
    const cosAlpha = THREE.MathUtils.clamp((L1 * L1 + dist * dist - L2 * L2) / (2 * L1 * dist), -1, 1);
    const alpha = Math.acos(cosAlpha);

    const cosInterior = THREE.MathUtils.clamp((L1 * L1 + L2 * L2 - dist * dist) / (2 * L1 * L2), -1, 1);
    const elbowBend = Math.PI - Math.acos(cosInterior); // 0 = straight, PI/2 = 90deg bend

    // Pole vector determines elbow plane (down for straight/uppercut, outward for hooks, high-out for overhand)
    const pole = _tmpV3;
    if (poleHint === 'hook') {
      pole.set(sign * 0.92, -0.15, 0.15).normalize();
    } else if (poleHint === 'uppercut') {
      pole.set(sign * 0.25, -0.96, 0.10).normalize();
    } else if (poleHint === 'overhand') {
      pole.set(sign * 0.72, 0.68, -0.10).normalize();
    } else {
      // Straight jab / cross: elbow stays tucked down and slightly out
      pole.set(sign * 0.32, -0.94, 0.05).normalize();
    }

    // Orthonormal basis in the IK plane:
    // dir = shoulder -> target
    // bendAxis = normal to plane (dir x pole)
    // perp = in-plane direction toward pole (bendAxis x dir)
    const bendAxis = _tmpV4.crossVectors(dir, pole);
    if (bendAxis.lengthSq() < 1e-5) bendAxis.set(1, 0, 0);
    else bendAxis.normalize();

    const perp = new THREE.Vector3().crossVectors(bendAxis, dir).normalize();

    // Exact upper-arm direction (from shoulder to elbow) in spine space
    const upperDir = new THREE.Vector3()
      .addScaledVector(dir, Math.cos(alpha))
      .addScaledVector(perp, Math.sin(alpha))
      .normalize();

    // Exact forearm direction (from elbow to target) in spine space
    const elbowLocalPos = new THREE.Vector3().copy(shoulderPos).addScaledVector(upperDir, L1);
    const clampedTarget = new THREE.Vector3().copy(shoulderPos).addScaledVector(dir, dist);
    const foreDir = new THREE.Vector3().subVectors(clampedTarget, elbowLocalPos).normalize();

    // Build shoulder orientation quaternion aligning local -Y to upperDir and local +X to bendAxis
    const yAxisS = upperDir.clone().negate();
    const xAxisS = bendAxis.clone();
    const zAxisS = new THREE.Vector3().crossVectors(xAxisS, yAxisS).normalize();
    xAxisS.crossVectors(yAxisS, zAxisS).normalize();

    const rotMatS = new THREE.Matrix4().makeBasis(xAxisS, yAxisS, zAxisS);
    const ikShoulderQ = _tmpQ1.setFromRotationMatrix(rotMatS);

    // Elbow local rotation: since +X of shoulder is aligned with bendAxis,
    // rotating forearm around local X bends it straight onto foreDir!
    // Check which sign matches foreDir in shoulder-local space:
    const foreInShoulder = foreDir.clone().applyQuaternion(ikShoulderQ.clone().invert()).normalize();
    const ikElbowQ = _tmpQ2.setFromUnitVectors(_tmpDown, foreInShoulder);

    // Smooth slerp from animated pose to exact IK solution!
    shoulder.quaternion.copy(origShoulderQ).slerp(ikShoulderQ, blendWeight);
    elbow.quaternion.copy(origElbowQ).slerp(ikElbowQ, blendWeight);
    this.root.updateMatrixWorld(true);
  }

  /**
   * Subtle vertical pitch adjustment on kicking hip so low/body/high kicks align accurately
   * with the defender's exact target height (even with 40cm height differences!).
   */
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
    // Clamp elevation correction so kick remains anatomically graceful
    const angleDelta = THREE.MathUtils.clamp(dy * 1.15, -0.38, 0.42) * blendWeight;
    // For roundhouse kicks abducted along +/-Z, increasing abduction lifts shin higher
    if (Math.abs(hip.rotation.z) > 0.55) {
      hip.rotation.z += sign * angleDelta;
    } else {
      // Straight teep / knee: more negative X lifts leg higher
      hip.rotation.x -= angleDelta;
    }
    this.root.updateMatrixWorld(true);
  }

  /**
   * Returns the world position of a logical marker (taking stance mirroring into account).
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
}

// Cached radial glow texture for the yellow aim target spot ("gele vlek")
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

  // Subtle crisp crosshair dots inside the yellow spot
  ctx.strokeStyle = 'rgba(40, 26, 0, 0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cx, 16, 0, Math.PI * 2);
  ctx.stroke();

  _cachedAimTex = new THREE.CanvasTexture(c);
  return _cachedAimTex;
}
