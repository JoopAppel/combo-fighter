import * as THREE from 'three';

/**
 * Real-time 3D Collision, Swept-Sphere Guard Blocking, Depenetration & Grounding Engine (v3).
 *
 * Guarantees:
 * 1. Exact Y = 0 floor contact so feet never sink through the ring canvas.
 * 2. Swept-Sphere strike path resolution: if a punch aimed at the face encounters the
 *    defender's boxing glove or forearm first, the punch physically stops flush leather-on-leather
 *    against the guard instead of sliding through!
 * 3. Post-IK multi-iteration glove-vs-glove, glove-vs-forearm, and glove-vs-head depenetration
 *    so gloves NEVER pass through each other or through arms during any pose or transition.
 * 4. Fighter-vs-fighter torso separation preventing body overlap.
 */

export const GLOVE_RADIUS = 0.072;
export const FOREARM_RADIUS = 0.048;

const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _vD = new THREE.Vector3();
const _closest = new THREE.Vector3();
const _ab = new THREE.Vector3();
const _ap = new THREE.Vector3();
const _segDir = new THREE.Vector3();
const _samplePt = new THREE.Vector3();

function closestPointOnSegment(p, a, b, out) {
  _ab.subVectors(b, a);
  const lenSq = _ab.lengthSq();
  if (lenSq < 1e-8) return out.copy(a);
  _ap.subVectors(p, a);
  const t = Math.max(0, Math.min(1, _ap.dot(_ab) / lenSq));
  return out.copy(a).addScaledVector(_ab, t);
}

export function testSphereSphere(centerA, rA, centerB, rB) {
  const dist = centerA.distanceTo(centerB);
  const sumR = rA + rB;
  if (dist <= sumR) {
    const penetration = sumR - dist;
    const normal = _vD.subVectors(centerA, centerB);
    if (normal.lengthSq() < 1e-8) normal.set(0, 1, 0);
    else normal.normalize();
    const contactPoint = centerB.clone().addScaledVector(normal, rB - penetration * 0.5);
    return { hit: true, distance: dist, penetration, contactPoint, normal: normal.clone() };
  }
  return { hit: false, distance: dist, penetration: 0 };
}

export function testSphereCapsule(centerS, rS, capA, capB, rCap) {
  closestPointOnSegment(centerS, capA, capB, _closest);
  return testSphereSphere(centerS, rS, _closest, rCap);
}

/**
 * Exact earliest intersection parameter t in [0, 1] of a moving sphere (start -> end, radius rMoving)
 * against a stationary sphere (center, rStatic). Returns null if no hit along the forward sweep.
 */
function sweepSphereVsSphere(start, end, rMoving, center, rStatic) {
  const R = rMoving + rStatic;
  _segDir.subVectors(end, start);
  const a = _segDir.dot(_segDir);
  if (a < 1e-8) return null;

  _ap.subVectors(start, center);
  const c = _ap.dot(_ap) - R * R;
  if (c <= 0) {
    // Already touching at start
    return 0;
  }
  const b = 2 * _ap.dot(_segDir);
  const disc = b * b - 4 * a * c;
  if (disc < 0) return null;

  const t = (-b - Math.sqrt(disc)) / (2 * a);
  if (t >= 0 && t <= 1) return t;
  return null;
}

/**
 * Sweeps a moving sphere (start -> end, rMoving) against a forearm/limb capsule (capA -> capB, rCap).
 * Samples dense spheres along the capsule segment for rock-solid earliest t in [0, 1].
 */
function sweepSphereVsCapsule(start, end, rMoving, capA, capB, rCap) {
  let bestT = null;
  const steps = 6;
  for (let i = 0; i <= steps; i++) {
    _samplePt.lerpVectors(capA, capB, i / steps);
    const t = sweepSphereVsSphere(start, end, rMoving, _samplePt, rCap);
    if (t !== null && (bestT === null || t < bestT)) {
      bestT = t;
    }
  }
  return bestT;
}

const _footYAxis = new THREE.Vector3(0, 1, 0);
const _footXAxis = new THREE.Vector3(1, 0, 0);
const _qFootYaw = new THREE.Quaternion();
const _qFootPitch = new THREE.Quaternion();
const _qFootWorld = new THREE.Quaternion();
const _qParentInv = new THREE.Quaternion();
const _ballLocalVec = new THREE.Vector3();
const _footFwdVec = new THREE.Vector3();
const _hipWorldVec = new THREE.Vector3();
const _pelvisCorrWorld = new THREE.Vector3();
const _invRootQ = new THREE.Quaternion();

function wrapAngleRad(a) {
  let r = a;
  while (r > Math.PI) r -= Math.PI * 2;
  while (r < -Math.PI) r += Math.PI * 2;
  return r;
}

/**
 * 2-Point Ground Plane & Anti-Moonwalk Foot-Locking Solver (Y = 0 ring canvas):
 *
 * Enforces authentic martial arts footwork physics on every frame:
 * 1. Each foot has 2 explicit ground contact points: BALL OF FOOT and HEEL.
 * 2. When BOTH ball and heel touch the mat, the foot CANNOT rotate (yaw is strictly locked)
 *    and CANNOT slide ("moonwalk") across the floor.
 * 3. Rotation (pivoting on hooks, crosses, and kicks) is ONLY allowed when 1 of the contact points
 *    lifts off the ground (e.g., heel lifts so the foot pivots cleanly around the pinned ball of the foot).
 * 4. 2-Bone Analytical Leg IK solves hip & knee angles so planted feet stay glued to their exact
 *    world (X, Z) spot on the canvas.
 */
export function solveGroundContact(fighter, allowAirborne = false, dt = 0.016) {
  fighter.root.updateMatrixWorld(true);
  const sensors = fighter.footSensors;
  if (!sensors || sensors.length === 0) return 0;

  const floorY = 0.003;

  // Step 1: Baseline vertical grounding from FK sensors so we know true heights above canvas
  let minY = Infinity;
  for (let i = 0; i < sensors.length; i++) {
    sensors[i].getWorldPosition(_vA);
    if (_vA.y < minY) minY = _vA.y;
  }

  let liftY = 0;
  if (minY < floorY) {
    liftY = floorY - minY;
  } else if (!allowAirborne && minY > floorY && minY < 0.28) {
    liftY = floorY - minY;
  }
  if (Math.abs(liftY) > 1e-5) {
    fighter.joints.pelvis.position.y += liftY;
    fighter.root.updateMatrixWorld(true);
  }

  const contacts = fighter.footContacts;
  const states = fighter.footState;
  if (!contacts || !contacts.L || !contacts.R || !states) return liftY;

  const sides = ['L', 'R'];
  const fkData = {};

  // Step 2: Sample FK heel, ball, and desired foot yaw for both feet
  for (const side of sides) {
    const c = contacts[side];
    const heelPos = new THREE.Vector3();
    const ballPos = new THREE.Vector3();
    c.heel.getWorldPosition(heelPos);
    c.ball.getWorldPosition(ballPos);

    const dx = ballPos.x - heelPos.x;
    const dz = ballPos.z - heelPos.z;
    const fkYaw = (dx * dx + dz * dz) > 1e-6 ? Math.atan2(dx, dz) : states[side].yaw;
    const fkMinY = Math.min(heelPos.y, ballPos.y);
    const fkHeelLift = heelPos.y - ballPos.y;
    const isAirborne = allowAirborne || fkMinY > 0.105;

    fkData[side] = { heelPos, ballPos, fkYaw, fkMinY, fkHeelLift, isAirborne };
  }

  const maxLegReach = ((fighter.metrics.thighLen || 0.45) + (fighter.metrics.shinLen || 0.43)) * 0.985;
  const smoothRate = Math.min(1, Math.max(0.15, dt * 16));

  const leadSide = fighter.config.stance === 'southpaw' ? 'R' : 'L';

  // Step 3: Update 2-point contact lock state (flat-locked vs single-point pivot vs airborne)
  const solvedTargets = {};
  for (const side of sides) {
    const otherSide = side === 'L' ? 'R' : 'L';
    const isLead = side === leadSide;
    const c = contacts[side];
    const st = states[side];
    const fk = fkData[side];

    // Capture initial planted fighting stance on first frame or after resetFootLocks()
    if (!st.initialized) {
      st.ballWorld.set(fk.ballPos.x, floorY, fk.ballPos.z);
      st.heelWorld.set(fk.heelPos.x, floorY, fk.heelPos.z);
      st.homeBallWorld.copy(st.ballWorld);
      st.homeHeelWorld.copy(st.heelWorld);
      st.homeYaw = fk.fkYaw;
      st.yaw = fk.fkYaw;
      st.pitchRad = 0;
      st.heelGrounded = true;
      st.ballGrounded = true;
      st.wasAirborne = false;
      st.initialized = true;
    }

    if (fk.isAirborne) {
      // Both contact points off the ground (kick / knee / jump) -> free movement in air!
      st.heelGrounded = false;
      st.ballGrounded = false;
      st.pitchRad = 0;
      st.wasAirborne = true;
      st.yaw = fk.fkYaw;
      st.ballWorld.copy(fk.ballPos);
      st.heelWorld.copy(fk.heelPos);
      continue;
    }

    // Just landed after being airborne (e.g. kicking leg returning to mat or post-lowkick buckle):
    // Touch down smoothly at actual landing XZ (NO abrupt 1-frame teleport!) and gently settle back to home stance!
    if (st.wasAirborne) {
      st.ballWorld.set(fk.ballPos.x, floorY, fk.ballPos.z);
      st.heelWorld.set(fk.heelPos.x, floorY, fk.heelPos.z);
      st.yaw = fk.fkYaw;
      st.pitchRad = isLead ? 0.06 : 0.10;
      st.heelGrounded = false;
      st.ballGrounded = true;
      st.wasAirborne = false;
      st.settlingHome = true;
    }

    if (st.settlingHome) {
      const distHome = st.ballWorld.distanceTo(st.homeBallWorld);
      if (distHome > 0.012 && distHome < 0.75) {
        st.ballWorld.lerp(st.homeBallWorld, Math.min(1, Math.max(0.08, dt * 8.5)));
        st.ballWorld.y = floorY;
      } else {
        st.ballWorld.copy(st.homeBallWorld);
        st.settlingHome = false;
      }
    }

    // Measure hip distance to the pinned ball of foot to see if heel naturally lifts under reach
    fighter.joints[`hip${side}`].getWorldPosition(_hipWorldVec);
    const hipToBall = _hipWorldVec.distanceTo(st.ballWorld);
    const stretchRatio = hipToBall / maxLegReach;

    const fkToHomeYaw = wrapAngleRad(fk.fkYaw - st.homeYaw);
    const yawToHome = wrapAngleRad(st.homeYaw - st.yaw);
    const returningToGuard = Math.abs(fkToHomeYaw) < 0.28 && !fkData[otherSide].isAirborne;
    // Target yaw snaps cleanly back to canonical homeYaw whenever the pose returns to guard
    const targetYaw = returningToGuard ? st.homeYaw : fk.fkYaw;
    const yawDelta = wrapAngleRad(targetYaw - st.yaw);
    const otherAirborne = fkData[otherSide].isAirborne;
    const needsHomeUnwind = returningToGuard && Math.abs(yawToHome) > 0.035;

    // Does the strike/pose request pivoting or heel raise?
    // Lead foot stays FLAT (or nearly flat) during stance/strikes and only micro-lifts when genuinely pivoting!
    const wantsPivot = isLead
      ? (Math.abs(yawDelta) > 0.18 || (otherAirborne && Math.abs(yawDelta) > 0.07) || needsHomeUnwind)
      : (fk.fkHeelLift > 0.025 || Math.abs(yawDelta) > 0.15 || (otherAirborne && Math.abs(yawDelta) > 0.06) || stretchRatio > 0.965 || needsHomeUnwind);

    if (wantsPivot) {
      // SINGLE-POINT CONTACT (BALL OF FOOT ON FLOOR, HEEL LIFTED):
      // Foot IS allowed to rotate around the exact pinned ball-of-foot world XZ!
      st.ballGrounded = true;
      st.heelGrounded = false;

      let desiredPitch;
      if (isLead) {
        // Keep lead foot nearly flat (~3.5°–7.5° max) even on full hip-turn hooks and kicks
        desiredPitch = THREE.MathUtils.clamp(
          Math.max(0.06, Math.abs(yawDelta) * 0.18),
          0.06,
          0.13
        );
      } else {
        // Rear foot lifts naturally on cross/kick pivot (~7°–15° max, no steep tip-toe)
        desiredPitch = THREE.MathUtils.clamp(
          Math.max(0.12, Math.abs(yawDelta) * 0.30, fk.fkHeelLift * 2.4, (stretchRatio - 0.94) * 2.2),
          0.12,
          0.26
        );
      }
      st.pitchRad += (desiredPitch - st.pitchRad) * smoothRate;

      // Only rotate yaw once heel has actually cleared the ground!
      const minPivotPitch = isLead ? 0.045 : 0.08;
      if (st.pitchRad >= minPivotPitch) {
        const yawStepRate = needsHomeUnwind ? Math.min(1, Math.max(0.24, dt * 20)) : smoothRate;
        st.yaw = wrapAngleRad(st.yaw + yawDelta * yawStepRate);
      }
    } else {
      // TWO-POINT CONTACT (BOTH BALL AND HEEL ON FLOOR):
      // Strict Rule: foot CANNOT rotate and CANNOT slide across the canvas!
      st.ballGrounded = true;
      st.heelGrounded = true;
      st.pitchRad += (0 - st.pitchRad) * smoothRate;
      if (Math.abs(st.pitchRad) < 0.012) st.pitchRad = 0;
    }

    // Build exact world foot quaternion = rotY(st.yaw) * rotX(st.pitchRad)
    _qFootYaw.setFromAxisAngle(_footYAxis, st.yaw);
    _qFootPitch.setFromAxisAngle(_footXAxis, st.pitchRad);
    _qFootWorld.copy(_qFootYaw).multiply(_qFootPitch);

    // Compute exact ankle world position so ballSensor lands on pinned st.ballWorld (Y = floorY)!
    _ballLocalVec.set(0, c.soleY, c.ballZ).applyQuaternion(_qFootWorld);
    const targetAnkle = new THREE.Vector3().subVectors(st.ballWorld, _ballLocalVec);

    // Update heel world position for reference
    const heelLocal = new THREE.Vector3(0, c.soleY, c.heelZ).applyQuaternion(_qFootWorld);
    st.heelWorld.copy(targetAnkle).add(heelLocal);

    const fwdDir = new THREE.Vector3(0, 0, 1).applyQuaternion(_qFootYaw).normalize();
    solvedTargets[side] = {
      targetAnkle,
      footWorldQuat: _qFootWorld.clone(),
      fwdDir
    };
  }

  // Step 4: Pelvis reach clamp so planted feet NEVER detach or stretch awkwardly during big lunges
  _pelvisCorrWorld.set(0, 0, 0);
  let corrCount = 0;
  for (const side of sides) {
    const tgt = solvedTargets[side];
    if (!tgt) continue;
    fighter.joints[`hip${side}`].getWorldPosition(_hipWorldVec);
    const toAnkle = _vB.subVectors(tgt.targetAnkle, _hipWorldVec);
    const dist = toAnkle.length();
    if (dist > maxLegReach && dist > 1e-5) {
      const excess = dist - maxLegReach;
      _pelvisCorrWorld.addScaledVector(toAnkle, excess / dist);
      corrCount++;
    }
  }
  if (corrCount > 0) {
    _pelvisCorrWorld.divideScalar(corrCount);
    _invRootQ.copy(fighter.root.getWorldQuaternion(_qParentInv)).invert();
    _pelvisCorrWorld.applyQuaternion(_invRootQ);
    fighter.joints.pelvis.position.add(_pelvisCorrWorld);
    fighter.root.updateMatrixWorld(true);
  }

  // Step 5: Solve 2-Bone Analytical Leg IK & lock foot world orientation for every grounded foot!
  for (const side of sides) {
    const tgt = solvedTargets[side];
    if (!tgt) continue;
    fighter.solveLegIK(side, tgt.targetAnkle, tgt.fwdDir);

    const footJoint = fighter.joints[`foot${side}`];
    if (footJoint && footJoint.parent) {
      footJoint.parent.updateMatrixWorld(true);
      _qParentInv.copy(footJoint.parent.getWorldQuaternion(_qFootYaw)).invert();
      footJoint.quaternion.copy(_qParentInv).multiply(tgt.footWorldQuat);
      footJoint.updateMatrixWorld(true);
    }
  }

  // Final safety check so no airborne or stance toe ever dips below Y = 0
  fighter.root.updateMatrixWorld(true);
  let postMinY = Infinity;
  for (let i = 0; i < sensors.length; i++) {
    sensors[i].getWorldPosition(_vA);
    if (_vA.y < postMinY) postMinY = _vA.y;
  }
  if (postMinY < floorY - 0.002) {
    fighter.joints.pelvis.position.y += (floorY - postMinY);
    fighter.root.updateMatrixWorld(true);
  }

  return liftY;
}

/**
 * Builds live world-space hurtboxes & guard colliders for a fighter on the current frame.
 * Uses exact `gloveCenterL/R` sphere centers matching the rendered boxing gloves!
 */
export function extractFighterColliders(fighter) {
  fighter.root.updateMatrixWorld(true);
  const rScale = fighter.metrics.limbR || 1.0;

  const getP = (key, out) => {
    const obj = fighter.markers[key];
    if (obj) obj.getWorldPosition(out);
    else fighter.root.getWorldPosition(out);
    return out;
  };

  const lead = fighter.config.stance === 'southpaw' ? 'R' : 'L';
  const rear = fighter.config.stance === 'southpaw' ? 'L' : 'R';

  const headCenter = new THREE.Vector3();
  getP('headCenter', headCenter);
  const headR = fighter.metrics.headR * 0.90;

  const torsoBot = new THREE.Vector3();
  const torsoTop = new THREE.Vector3();
  fighter.joints.pelvis.getWorldPosition(torsoBot);
  fighter.joints.neck.getWorldPosition(torsoTop);
  torsoTop.y -= 0.06;
  const torsoR = 0.132 * (fighter.metrics.torsoW || 1.0);

  const liverCenter = new THREE.Vector3();
  getP('liver', liverCenter);

  const solarCenter = new THREE.Vector3();
  getP('body', solarCenter);

  const leadHip = new THREE.Vector3();
  const leadKnee = new THREE.Vector3();
  fighter.joints[`hip${lead}`].getWorldPosition(leadHip);
  fighter.joints[`knee${lead}`].getWorldPosition(leadKnee);

  const rearHip = new THREE.Vector3();
  const rearKnee = new THREE.Vector3();
  fighter.joints[`hip${rear}`].getWorldPosition(rearHip);
  fighter.joints[`knee${rear}`].getWorldPosition(rearKnee);

  const leadGlove = new THREE.Vector3();
  const leadElbow = new THREE.Vector3();
  getP(`gloveCenter${lead}`, leadGlove);
  fighter.joints[`elbow${lead}`].getWorldPosition(leadElbow);

  const rearGlove = new THREE.Vector3();
  const rearElbow = new THREE.Vector3();
  getP(`gloveCenter${rear}`, rearGlove);
  fighter.joints[`elbow${rear}`].getWorldPosition(rearElbow);

  return {
    head: { center: headCenter, radius: headR },
    torso: { a: torsoBot, b: torsoTop, radius: torsoR },
    liver: { center: liverCenter, radius: 0.092 * rScale },
    body: { center: solarCenter, radius: 0.105 * rScale },
    leadThigh: { a: leadHip, b: leadKnee, radius: 0.078 * rScale },
    rearThigh: { a: rearHip, b: rearKnee, radius: 0.078 * rScale },
    guardGloves: [
      { side: lead, center: leadGlove, radius: GLOVE_RADIUS },
      { side: rear, center: rearGlove, radius: GLOVE_RADIUS }
    ],
    guardForearms: [
      { side: lead, a: leadElbow, b: leadGlove, radius: FOREARM_RADIUS * rScale },
      { side: rear, a: rearElbow, b: rearGlove, radius: FOREARM_RADIUS * rScale }
    ]
  };
}

/**
 * Extracts the attacker's active weapon collider.
 */
export function extractWeaponCollider(attacker, limbKey) {
  attacker.root.updateMatrixWorld(true);
  const mirror = attacker.config.stance === 'southpaw';
  const lead = mirror ? 'R' : 'L';
  const rear = mirror ? 'L' : 'R';

  if (limbKey === 'leadGlove' || limbKey === 'rearGlove') {
    const side = limbKey === 'leadGlove' ? lead : rear;
    const center = new THREE.Vector3();
    const marker = attacker.markers[`gloveCenter${side}`] || attacker.markers[`glove${side}`];
    marker.getWorldPosition(center);
    return { type: 'sphere', center, radius: GLOVE_RADIUS };
  }

  if (limbKey === 'leadKnee' || limbKey === 'rearKnee') {
    const side = limbKey === 'leadKnee' ? lead : rear;
    const center = new THREE.Vector3();
    attacker.markers[`knee${side}`].getWorldPosition(center);
    return { type: 'sphere', center, radius: 0.085 };
  }

  const side = limbKey === 'leadShin' ? lead : rear;
  const center = new THREE.Vector3();
  attacker.markers[`shin${side}`].getWorldPosition(center);
  const kneePos = new THREE.Vector3();
  attacker.joints[`knee${side}`].getWorldPosition(kneePos);
  return { type: 'capsule', a: kneePos, b: center, center, radius: 0.075 };
}

/**
 * SWEPT-SPHERE PHYSICAL STRIKE TARGET RESOLVER (v3):
 *
 * Traces the attacking boxing glove (sphere of radius GLOVE_RADIUS) along the straight
 * trajectory from the attacker's shoulder toward the defender's anatomical target.
 *
 * - If the defender's boxing glove or forearm is in the way (e.g., high guard vs face jab!),
 *   the strike target is PHYSICALLY STOPPED right on the outer leather surface of the defender's
 *   glove or forearm! The red glove will visibly collide with the blue glove and NEVER slide through it.
 * - If the path to the anatomical target is open, the strike stops cleanly on the outer surface
 *   of the defender's face/jaw/liver/torso without sinking inside the head or body!
 *
 * Returns: { targetPos: THREE.Vector3, blockedBy: 'guard' | 'head' | 'body' | null }
 */
export function resolvePhysicalStrikeTarget(attacker, defender, step, opts = {}) {
  const ignoreArms = !!opts.ignoreDefenderArms;
  attacker.root.updateMatrixWorld(true);
  defender.root.updateMatrixWorld(true);

  const mirror = attacker.config.stance === 'southpaw';
  const side = step.limb === 'leadGlove' ? (mirror ? 'R' : 'L') : (mirror ? 'L' : 'R');

  const start = new THREE.Vector3();
  attacker.joints[`shoulder${side}`].getWorldPosition(start);

  // Intended anatomical target on defender (e.g. face/chin, jaw, liver, solar plexus)
  const rawEnd = defender.getWorldMarker(step.target);

  // For hooks, approach from the striker's outside hip/side in world space
  // (Attacker faces +X: Orthodox left side is -Z, right side is +Z!)
  const sweepStart = start.clone();
  if (step.strike === 'lead_hook' || step.strike === 'gazelle_hook') {
    sweepStart.z += mirror ? 0.34 : -0.34;
  } else if (step.strike === 'liver_hook') {
    sweepStart.z += mirror ? 0.36 : -0.36;
    sweepStart.y -= 0.24; // true shovel hook scoops upward from hip height under the raised elbow!
  } else if (step.strike === 'rear_body_hook') {
    sweepStart.z += mirror ? -0.36 : 0.36;
    sweepStart.y -= 0.24;
  }

  const def = extractFighterColliders(defender);

  let earliestT = 1.0;
  let blockedBy = null;

  // 1. Check defender's boxing gloves & forearms along the strike path (skipped when ghost arms pass-through is ON!)
  if (!ignoreArms) {
    for (const g of def.guardGloves) {
      const t = sweepSphereVsSphere(sweepStart, rawEnd, GLOVE_RADIUS, g.center, g.radius);
      if (t !== null && t < earliestT) {
        earliestT = t;
        blockedBy = 'guard';
      }
    }
    for (const fa of def.guardForearms) {
      const t = sweepSphereVsCapsule(sweepStart, rawEnd, GLOVE_RADIUS, fa.a, fa.b, fa.radius);
      if (t !== null && t < earliestT) {
        earliestT = t;
        blockedBy = 'guard';
      }
    }
  }

  // 2. Check defender's head sphere (allow ~1.6cm leather-padding press so knuckles visibly land on jaw/face!)
  const cleanHitR = Math.max(0.045, GLOVE_RADIUS - 0.016);
  const tHead = sweepSphereVsSphere(sweepStart, rawEnd, cleanHitR, def.head.center, def.head.radius);
  if (tHead !== null && tHead < earliestT) {
    earliestT = tHead;
    blockedBy = 'head';
  }

  // 3. Check defender's torso capsule for body/liver shots (allow snug leather contact on ribs/solar plexus)
  if (step.target === 'liver' || step.target === 'body') {
    const tTorso = sweepSphereVsCapsule(sweepStart, rawEnd, cleanHitR, def.torso.a, def.torso.b, def.torso.radius);
    if (tTorso !== null && tTorso < earliestT) {
      earliestT = tTorso;
      blockedBy = step.target;
    }
  }

  // Compute exact physical glove CENTER position along the sweep line!
  const targetPos = new THREE.Vector3().lerpVectors(sweepStart, rawEnd, earliestT);

  // Only add tiny 2mm leather clearance on GUARD blocks; clean hits press flush against target!
  if (blockedBy === 'guard') {
    const backDir = new THREE.Vector3().subVectors(sweepStart, rawEnd);
    if (backDir.lengthSq() > 1e-6) {
      backDir.normalize();
      targetPos.addScaledVector(backDir, 0.002);
    }
  }

  return { targetPos, blockedBy };
}

/**
 * POST-IK PHYSICAL GLOVE DEPENETRATION (v4):
 * Checks BOTH of the attacker's boxing gloves against BOTH of the defender's boxing gloves,
 * forearms, and head. Guard blocks stay flush leather-on-leather; clean head/body hits allow
 * realistic glove padding compression without sinking through the skull or chest.
 */
export function resolveGloveDepenetration(attacker, defender, poleHintForLead = 'straight', poleHintForRear = 'straight', opts = {}) {
  const ignoreArms = !!opts.ignoreDefenderArms;
  const def = extractFighterColliders(defender);
  const mirror = attacker.config.stance === 'southpaw';
  const leadSide = mirror ? 'R' : 'L';
  const rearSide = mirror ? 'L' : 'R';

  const glovesToCheck = [
    { limbKey: 'leadGlove', side: leadSide, pole: poleHintForLead },
    { limbKey: 'rearGlove', side: rearSide, pole: poleHintForRear }
  ];

  const cleanDepenR = Math.max(0.045, GLOVE_RADIUS - 0.016);

  for (let iter = 0; iter < 3; iter++) {
    let anyAdjusted = false;
    attacker.root.updateMatrixWorld(true);

    for (const gInfo of glovesToCheck) {
      const centerMarker = attacker.markers[`gloveCenter${gInfo.side}`];
      if (!centerMarker) continue;

      const gPos = new THREE.Vector3();
      centerMarker.getWorldPosition(gPos);

      const totalPush = new THREE.Vector3();
      let maxPen = 0;

      // Direction from defender back toward attacker (world -X)
      const attackerRootPos = attacker.root.position;
      const defenderRootPos = defender.root.position;
      const backToAttacker = new THREE.Vector3().subVectors(attackerRootPos, defenderRootPos);
      backToAttacker.y = 0;
      if (backToAttacker.lengthSq() > 1e-6) backToAttacker.normalize();
      else backToAttacker.set(-1, 0, 0);

      const accumulatePush = (res, extraMargin) => {
        if (!res.hit || res.penetration <= 0.002) return;
        const pushDir = res.normal.clone();
        // Never allow depenetration to push an attacking glove deeper INTO the defender's guard!
        if (pushDir.dot(backToAttacker) < 0.15) {
          pushDir.addScaledVector(backToAttacker, 0.85).normalize();
        }
        totalPush.addScaledVector(pushDir, res.penetration + extraMargin);
        if (res.penetration > maxPen) maxPen = res.penetration;
      };

      if (!ignoreArms) {
        for (const g of def.guardGloves) {
          accumulatePush(testSphereSphere(gPos, GLOVE_RADIUS, g.center, g.radius), 0.003);
        }
        for (const fa of def.guardForearms) {
          accumulatePush(testSphereCapsule(gPos, GLOVE_RADIUS, fa.a, fa.b, fa.radius), 0.003);
        }
      }

      // Head & torso use compressed padding radius so gloves physically kiss/press skin without clipping inside
      accumulatePush(testSphereSphere(gPos, cleanDepenR, def.head.center, def.head.radius), 0.0);
      accumulatePush(testSphereCapsule(gPos, cleanDepenR, def.torso.a, def.torso.b, def.torso.radius), 0.0);

      if (maxPen > 0.002) {
        const resolvedCenter = gPos.add(totalPush);
        attacker.solveArmIK(gInfo.limbKey, resolvedCenter, 1.0, gInfo.pole);
        anyAdjusted = true;
      }
    }

    if (!anyAdjusted) break;
  }
}

/**
 * Runs real 3D collision detection between the attacker's active striking limb
 * and the defender's guard & anatomical hurtboxes.
 * Uses tight real-mesh contact margins so defender ONLY reacts on genuine physical contact!
 */
export function detectStrikeCollision(attacker, defender, step, opts = {}) {
  if (!step || step.impact === 'evade') {
    return { hit: false, zone: null, contactPoint: null, penetration: 0, minDistance: 99 };
  }

  const ignoreArms = !!opts.ignoreDefenderArms;
  const weapon = extractWeaponCollider(attacker, step.limb);
  const def = extractFighterColliders(defender);
  const wR = weapon.radius + 0.008; // tight 8mm leather-to-surface kiss margin!

  // For shin kicks (capsule), sample 3 points along the striking shin so mid/lower shin & instep all register accurately
  const samplePoints = weapon.type === 'capsule'
    ? [
      weapon.center,
      new THREE.Vector3().lerpVectors(weapon.a, weapon.b, 0.72),
      new THREE.Vector3().lerpVectors(weapon.a, weapon.b, 0.48)
    ]
    : [weapon.center];

  const candidates = [];

  for (const wPos of samplePoints) {
    // Guard gloves & forearms checked first unless defender ghost-arms pass-through is active
    if (!ignoreArms && (step.target === 'head' || step.target === 'jawRight' || step.target === 'jawLeft' || step.target === 'body' || step.target === 'liver')) {
      for (const g of def.guardGloves) {
        const res = testSphereSphere(wPos, wR, g.center, g.radius);
        if (res.hit) {
          candidates.push({ zone: 'guard', guardSide: g.side, priority: 0, ...res });
        }
      }
      for (const fa of def.guardForearms) {
        const res = testSphereCapsule(wPos, wR, fa.a, fa.b, fa.radius);
        if (res.hit) {
          candidates.push({ zone: 'guard', guardSide: fa.side, priority: 0, ...res });
        }
      }
    }

    const headRes = testSphereSphere(wPos, wR, def.head.center, def.head.radius);
    if (headRes.hit) {
      candidates.push({ zone: 'head', priority: 1, ...headRes });
    }

    const liverRes = testSphereSphere(wPos, wR, def.liver.center, def.liver.radius);
    if (liverRes.hit) {
      candidates.push({ zone: 'liver', priority: 1, ...liverRes });
    }

    const bodyRes = testSphereSphere(wPos, wR, def.body.center, def.body.radius);
    if (bodyRes.hit) {
      candidates.push({ zone: 'body', priority: 1, ...bodyRes });
    }

    const thighRes = testSphereCapsule(wPos, wR, def.leadThigh.a, def.leadThigh.b, def.leadThigh.radius);
    if (thighRes.hit) {
      candidates.push({ zone: 'leadThigh', priority: 1, ...thighRes });
    }

    const torsoRes = testSphereCapsule(wPos, wR, def.torso.a, def.torso.b, def.torso.radius);
    if (torsoRes.hit) {
      candidates.push({ zone: 'torso', priority: 2, ...torsoRes });
    }
  }

  if (candidates.length > 0) {
    candidates.sort((a, b) => (a.priority - b.priority) || (b.penetration - a.penetration));
    const best = candidates[0];
    return {
      hit: true,
      zone: best.zone,
      guardSide: best.guardSide || null,
      contactPoint: best.contactPoint,
      penetration: best.penetration,
      minDistance: best.distance
    };
  }

  const targetPos = defender.getWorldMarker(step.target);
  const minDist = Math.min(...samplePoints.map((p) => p.distanceTo(targetPos)));
  return {
    hit: false,
    zone: null,
    contactPoint: null,
    penetration: 0,
    minDistance: minDist
  };
}

/**
 * Prevents the two fighters' torsos from clipping through each other.
 */
export function resolveBodySeparation(attacker, defender) {
  attacker.root.updateMatrixWorld(true);
  defender.root.updateMatrixWorld(true);

  attacker.joints.pelvis.getWorldPosition(_vA);
  defender.joints.pelvis.getWorldPosition(_vB);

  const dx = _vB.x - _vA.x;
  const dz = _vB.z - _vA.z;
  const horizDist = Math.hypot(dx, dz);

  const minSep = (0.20 * (attacker.metrics.torsoW || 1)) + (0.20 * (defender.metrics.torsoW || 1)) + 0.16;
  if (horizDist < minSep && horizDist > 1e-4) {
    const push = minSep - horizDist;
    defender.joints.pelvis.position.z -= push * 0.75;
    attacker.joints.pelvis.position.z -= push * 0.25;
    attacker.root.updateMatrixWorld(true);
    defender.root.updateMatrixWorld(true);
    return push;
  }
  return 0;
}
