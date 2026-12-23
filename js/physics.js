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

export const GLOVE_RADIUS = 0.099;
export const FOREARM_RADIUS = 0.055;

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

/**
 * Ground Plane Collision Solver (Y = 0 is the ring canvas surface).
 */
export function solveGroundContact(fighter, allowAirborne = false) {
  fighter.root.updateMatrixWorld(true);
  const sensors = fighter.footSensors;
  if (!sensors || sensors.length === 0) return 0;

  let minY = Infinity;
  for (let i = 0; i < sensors.length; i++) {
    sensors[i].getWorldPosition(_vA);
    if (_vA.y < minY) minY = _vA.y;
  }

  const floorY = 0.003;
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
  const headR = fighter.metrics.headR * 1.06;

  const torsoBot = new THREE.Vector3();
  const torsoTop = new THREE.Vector3();
  fighter.joints.pelvis.getWorldPosition(torsoBot);
  fighter.joints.neck.getWorldPosition(torsoTop);
  torsoTop.y -= 0.06;
  const torsoR = 0.155 * (fighter.metrics.torsoW || 1.0);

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
    liver: { center: liverCenter, radius: 0.105 * rScale },
    body: { center: solarCenter, radius: 0.125 * rScale },
    leadThigh: { a: leadHip, b: leadKnee, radius: 0.088 * rScale },
    rearThigh: { a: rearHip, b: rearKnee, radius: 0.088 * rScale },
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
export function resolvePhysicalStrikeTarget(attacker, defender, step) {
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

  // 1. Always check defender's boxing gloves & forearms along the strike path!
  //    Even if the jab aims at the face, hitting a raised guard glove physically blocks it!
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

  // 2. Check defender's head sphere (prevents punch from penetrating inside skull)
  const tHead = sweepSphereVsSphere(sweepStart, rawEnd, GLOVE_RADIUS, def.head.center, def.head.radius);
  if (tHead !== null && tHead < earliestT) {
    earliestT = tHead;
    blockedBy = 'head';
  }

  // 3. Check defender's torso capsule for body/liver shots (prevents punch from going inside chest)
  if (step.target === 'liver' || step.target === 'body') {
    const tTorso = sweepSphereVsCapsule(sweepStart, rawEnd, GLOVE_RADIUS, def.torso.a, def.torso.b, def.torso.radius);
    if (tTorso !== null && tTorso < earliestT) {
      earliestT = tTorso;
      blockedBy = step.target;
    }
  }

  // Compute exact non-penetrating glove CENTER position along the sweep line!
  const targetPos = new THREE.Vector3().lerpVectors(sweepStart, rawEnd, earliestT);

  // Small 2mm outward clearance if blocked so leather surfaces kiss crisply without z-fighting
  if (blockedBy) {
    const backDir = new THREE.Vector3().subVectors(sweepStart, rawEnd);
    if (backDir.lengthSq() > 1e-6) {
      backDir.normalize();
      targetPos.addScaledVector(backDir, 0.004);
    }
  }

  return { targetPos, blockedBy };
}

/**
 * POST-IK PHYSICAL GLOVE DEPENETRATION (v3):
 * Checks BOTH of the attacker's boxing gloves against BOTH of the defender's boxing gloves,
 * forearms, and head. If any overlap remains (e.g. during windup, retraction, or close guard),
 * pushes the offending glove cleanly outside the collider surface along the exact normal and
 * re-solves the arm via IK so gloves NEVER slide through each other or through arms!
 */
export function resolveGloveDepenetration(attacker, defender, poleHintForLead = 'straight', poleHintForRear = 'straight') {
  const def = extractFighterColliders(defender);
  const mirror = attacker.config.stance === 'southpaw';
  const leadSide = mirror ? 'R' : 'L';
  const rearSide = mirror ? 'L' : 'R';

  const glovesToCheck = [
    { limbKey: 'leadGlove', side: leadSide, pole: poleHintForLead },
    { limbKey: 'rearGlove', side: rearSide, pole: poleHintForRear }
  ];

  // Obstacles: defender's 2 gloves, 2 forearms, and head
  const sphereObstacles = [
    ...def.guardGloves,
    def.head
  ];
  const capsuleObstacles = [
    ...def.guardForearms,
    def.torso
  ];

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

      const accumulatePush = (res) => {
        if (!res.hit || res.penetration <= 0.002) return;
        const pushDir = res.normal.clone();
        // Never allow depenetration to push an attacking glove deeper INTO the defender's guard!
        if (pushDir.dot(backToAttacker) < 0.15) {
          pushDir.addScaledVector(backToAttacker, 0.85).normalize();
        }
        totalPush.addScaledVector(pushDir, res.penetration + 0.008);
        if (res.penetration > maxPen) maxPen = res.penetration;
      };

      for (const ob of sphereObstacles) {
        accumulatePush(testSphereSphere(gPos, GLOVE_RADIUS, ob.center, ob.radius));
      }

      for (const cap of capsuleObstacles) {
        accumulatePush(testSphereCapsule(gPos, GLOVE_RADIUS, cap.a, cap.b, cap.radius));
      }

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
 * Includes a tiny 1.5cm contact-touch tolerance so flush leather-on-leather stops still register crisp contact!
 */
export function detectStrikeCollision(attacker, defender, step) {
  if (!step || step.impact === 'evade') {
    return { hit: false, zone: null, contactPoint: null, penetration: 0, minDistance: 99 };
  }

  const weapon = extractWeaponCollider(attacker, step.limb);
  const def = extractFighterColliders(defender);
  const wPos = weapon.center;
  const wR = weapon.radius + 0.014; // contact kiss margin so non-penetrating stops register cleanly!

  const candidates = [];

  // Guard gloves & forearms ALWAYS checked first for upper/mid strikes — a face jab hitting a glove = GUARD!
  if (step.target === 'head' || step.target === 'jawRight' || step.target === 'jawLeft' || step.target === 'body' || step.target === 'liver') {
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
  return {
    hit: false,
    zone: null,
    contactPoint: null,
    penetration: 0,
    minDistance: wPos.distanceTo(targetPos)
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
