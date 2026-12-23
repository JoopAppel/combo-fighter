import * as THREE from 'three';

/**
 * Real-time 3D Collision & Grounding Physics Engine for Combo Fighter.
 *
 * Provides:
 * 1. Exact 3D Ground Plane (Y = 0) foot collision & grounding so feet never sink through the ring mat.
 * 2. Anatomical 3D Sphere / Capsule colliders for both fighters (gloves, forearms, head, torso, liver, thighs, shins).
 * 3. Strike-vs-Guard and Strike-vs-Body 3D intersection tests returning exact world contact points & penetration depth.
 * 4. Fighter-vs-Fighter torso separation to prevent body overlap / clipping.
 */

const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _vC = new THREE.Vector3();
const _vD = new THREE.Vector3();
const _closest = new THREE.Vector3();
const _ab = new THREE.Vector3();
const _ap = new THREE.Vector3();

/**
 * Closest point on segment AB to point P.
 */
function closestPointOnSegment(p, a, b, out) {
  _ab.subVectors(b, a);
  const lenSq = _ab.lengthSq();
  if (lenSq < 1e-8) return out.copy(a);
  _ap.subVectors(p, a);
  const t = Math.max(0, Math.min(1, _ap.dot(_ab) / lenSq));
  return out.copy(a).addScaledVector(_ab, t);
}

/**
 * Sphere vs Sphere intersection test.
 */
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

/**
 * Sphere vs Capsule (segment AB with radius rCap) intersection test.
 */
export function testSphereCapsule(centerS, rS, capA, capB, rCap) {
  closestPointOnSegment(centerS, capA, capB, _closest);
  return testSphereSphere(centerS, rS, _closest, rCap);
}

/**
 * Ground Plane Collision Solver (Y = 0 is the ring canvas surface).
 * Measures the exact lowest world-space Y across all heel/toe/sole sensors of BOTH feet.
 * - Never lets feet penetrate below Y = 0.002.
 * - Keeps standing foot flush on the canvas unless the fighter is explicitly airborne (e.g. Gazelle leap).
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

  const floorY = 0.003; // tiny epsilon above canvas prevents z-fighting with mat
  let liftY = 0;

  if (minY < floorY) {
    // Hard floor collision: push pelvis straight up so foot rests cleanly ON top of the mat
    liftY = floorY - minY;
  } else if (!allowAirborne && minY > floorY && minY < 0.28) {
    // Grounding snap: keep planted foot solidly on the floor instead of hovering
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

  // Head collider
  const headCenter = new THREE.Vector3();
  getP('headCenter', headCenter);
  const headR = fighter.metrics.headR * 1.12;

  // Torso capsule (pelvis to upper chest)
  const torsoBot = new THREE.Vector3();
  const torsoTop = new THREE.Vector3();
  fighter.joints.pelvis.getWorldPosition(torsoBot);
  fighter.joints.neck.getWorldPosition(torsoTop);
  torsoTop.y -= 0.06;
  const torsoR = 0.165 * (fighter.metrics.torsoW || 1.0);

  // Specific anatomical target spheres
  const liverCenter = new THREE.Vector3();
  getP('liver', liverCenter);

  const solarCenter = new THREE.Vector3();
  getP('body', solarCenter);

  // Lead & Rear Thigh capsules
  const leadHip = new THREE.Vector3();
  const leadKnee = new THREE.Vector3();
  fighter.joints[`hip${lead}`].getWorldPosition(leadHip);
  fighter.joints[`knee${lead}`].getWorldPosition(leadKnee);

  const rearHip = new THREE.Vector3();
  const rearKnee = new THREE.Vector3();
  fighter.joints[`hip${rear}`].getWorldPosition(rearHip);
  fighter.joints[`knee${rear}`].getWorldPosition(rearKnee);

  // Guard colliders (both boxing gloves + forearms)
  const leadGlove = new THREE.Vector3();
  const leadElbow = new THREE.Vector3();
  getP(`glove${lead}`, leadGlove);
  fighter.joints[`elbow${lead}`].getWorldPosition(leadElbow);

  const rearGlove = new THREE.Vector3();
  const rearElbow = new THREE.Vector3();
  getP(`glove${rear}`, rearGlove);
  fighter.joints[`elbow${rear}`].getWorldPosition(rearElbow);

  return {
    head: { center: headCenter, radius: headR },
    torso: { a: torsoBot, b: torsoTop, radius: torsoR },
    liver: { center: liverCenter, radius: 0.105 * rScale },
    body: { center: solarCenter, radius: 0.125 * rScale },
    leadThigh: { a: leadHip, b: leadKnee, radius: 0.088 * rScale },
    rearThigh: { a: rearHip, b: rearKnee, radius: 0.088 * rScale },
    guardGloves: [
      { center: leadGlove, radius: 0.105 },
      { center: rearGlove, radius: 0.105 }
    ],
    guardForearms: [
      { a: leadElbow, b: leadGlove, radius: 0.056 * rScale },
      { a: rearElbow, b: rearGlove, radius: 0.056 * rScale }
    ]
  };
}

/**
 * Extracts the attacker's active weapon collider (glove sphere, shin capsule, or knee sphere).
 */
export function extractWeaponCollider(attacker, limbKey) {
  attacker.root.updateMatrixWorld(true);
  const mirror = attacker.config.stance === 'southpaw';
  const lead = mirror ? 'R' : 'L';
  const rear = mirror ? 'L' : 'R';

  if (limbKey === 'leadGlove' || limbKey === 'rearGlove') {
    const side = limbKey === 'leadGlove' ? lead : rear;
    const center = new THREE.Vector3();
    attacker.markers[`glove${side}`].getWorldPosition(center);
    return { type: 'sphere', center, radius: 0.095 };
  }

  if (limbKey === 'leadKnee' || limbKey === 'rearKnee') {
    const side = limbKey === 'leadKnee' ? lead : rear;
    const center = new THREE.Vector3();
    attacker.markers[`knee${side}`].getWorldPosition(center);
    return { type: 'sphere', center, radius: 0.085 };
  }

  // Kicks: shin/foot sphere centered at shin impact marker + capsule from knee to shin
  const side = limbKey === 'leadShin' ? lead : rear;
  const center = new THREE.Vector3();
  attacker.markers[`shin${side}`].getWorldPosition(center);
  const kneePos = new THREE.Vector3();
  attacker.joints[`knee${side}`].getWorldPosition(kneePos);
  return { type: 'capsule', a: kneePos, b: center, center, radius: 0.075 };
}

/**
 * Runs real 3D collision detection between the attacker's active striking limb
 * and the defender's guard & anatomical hurtboxes.
 *
 * Returns:
 * {
 *   hit: boolean,
 *   zone: 'guard' | 'head' | 'liver' | 'body' | 'leadThigh' | 'torso' | null,
 *   contactPoint: THREE.Vector3 | null,
 *   penetration: number,
 *   minDistance: number
 * }
 */
export function detectStrikeCollision(attacker, defender, step) {
  if (!step || step.impact === 'evade') {
    return { hit: false, zone: null, contactPoint: null, penetration: 0, minDistance: 99 };
  }

  const weapon = extractWeaponCollider(attacker, step.limb);
  const def = extractFighterColliders(defender);
  const wPos = weapon.center;
  const wR = weapon.radius;

  // 1. Check defender's target hurtbox directly first or guard depending on strike geometry
  const candidates = [];

  // Test Guard (gloves & forearms) — only intercepts upper/mid strikes if actually in the way!
  if (step.target === 'head' || step.target === 'body' || step.target === 'liver') {
    for (const g of def.guardGloves) {
      const res = testSphereSphere(wPos, wR, g.center, g.radius);
      if (res.hit) {
        candidates.push({ zone: 'guard', priority: step.impact === 'block' ? 0 : 2, ...res });
      }
    }
    for (const fa of def.guardForearms) {
      const res = testSphereCapsule(wPos, wR, fa.a, fa.b, fa.radius);
      if (res.hit) {
        candidates.push({ zone: 'guard', priority: step.impact === 'block' ? 0 : 3, ...res });
      }
    }
  }

  // Test Head
  const headRes = testSphereSphere(wPos, wR, def.head.center, def.head.radius);
  if (headRes.hit) {
    candidates.push({ zone: 'head', priority: step.target === 'head' ? 1 : 4, ...headRes });
  }

  // Test Liver
  const liverRes = testSphereSphere(wPos, wR, def.liver.center, def.liver.radius);
  if (liverRes.hit) {
    candidates.push({ zone: 'liver', priority: step.target === 'liver' ? 1 : 4, ...liverRes });
  }

  // Test Solar Plexus / Body
  const bodyRes = testSphereSphere(wPos, wR, def.body.center, def.body.radius);
  if (bodyRes.hit) {
    candidates.push({ zone: 'body', priority: step.target === 'body' ? 1 : 4, ...bodyRes });
  }

  // Test Lead Thigh (Low kicks)
  const thighRes = testSphereCapsule(wPos, wR, def.leadThigh.a, def.leadThigh.b, def.leadThigh.radius);
  if (thighRes.hit) {
    candidates.push({ zone: 'leadThigh', priority: step.target === 'leadThigh' ? 1 : 4, ...thighRes });
  }

  // Fallback general torso capsule
  const torsoRes = testSphereCapsule(wPos, wR, def.torso.a, def.torso.b, def.torso.radius);
  if (torsoRes.hit) {
    candidates.push({ zone: 'torso', priority: 5, ...torsoRes });
  }

  if (candidates.length > 0) {
    // Pick highest-priority / deepest real collision
    candidates.sort((a, b) => (a.priority - b.priority) || (b.penetration - a.penetration));
    const best = candidates[0];
    return {
      hit: true,
      zone: best.zone,
      contactPoint: best.contactPoint,
      penetration: best.penetration,
      minDistance: best.distance
    };
  }

  // Return closest distance to intended target for telemetry/debugging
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
 * If their torso centers come closer than combined torso radii + clearance,
 * smoothly pushes the defender slightly back along X.
 */
export function resolveBodySeparation(attacker, defender) {
  attacker.root.updateMatrixWorld(true);
  defender.root.updateMatrixWorld(true);

  attacker.joints.pelvis.getWorldPosition(_vA);
  defender.joints.pelvis.getWorldPosition(_vB);

  const dx = _vB.x - _vA.x;
  const dz = _vB.z - _vA.z;
  const horizDist = Math.hypot(dx, dz);

  const minSep = (0.20 * (attacker.metrics.torsoW || 1)) + (0.20 * (defender.metrics.torsoW || 1)) + 0.14;
  if (horizDist < minSep && horizDist > 1e-4) {
    const push = minSep - horizDist;
    // Push defender backward in local -Z (which is +X in world)
    defender.joints.pelvis.position.z -= push * 0.75;
    attacker.joints.pelvis.position.z -= push * 0.25;
    attacker.root.updateMatrixWorld(true);
    defender.root.updateMatrixWorld(true);
    return push;
  }
  return 0;
}
